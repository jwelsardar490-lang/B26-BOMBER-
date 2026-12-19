import {
  QuantexCandle,
  QuantexFutureJob,
  QuantexFutureSignalItem,
  QuantexLiveSignal,
  QuantexPair,
  QuantexTick,
  formatPairDisplay,
  quantexService,
} from './quantexService';
import {
  fetchLiveCandlesSmart,
  fetchLiveTicksSmart,
} from './goldvestMarketService';
import { getRealCatalogAssets } from '../data/marketPairs';
import {
  analyzeMarketConfluence,
  OhlcCandleInput,
  TechnicalConfluenceResult,
} from './technicalConfluenceEngine';

function tfToMinutes(tf: string): number {
  const num = Number(tf.replace(/^\D+/, ''));
  return Number.isFinite(num) && num > 0 ? num : 1;
}

export interface AiSignalConfluenceResult {
  direction: 'CALL' | 'PUT';
  confidence: number;
  strategyLabel: string;
  reasoning?: string;
  aiConfirmed: boolean;
  technical: TechnicalConfluenceResult;
}

/**
 * Calls server-side Gemini AI (/api/ai/analyze-signal) with full multi-strategy
 * technical confluence (Candlestick Patterns, Chart Patterns, Volume, RSI, EMA,
 * MACD, Bollinger Bands, Stochastic, S/R, Market Breakdown BOS/CHoCH, Price Action).
 */
export async function requestAiSignalConfluence(params: {
  pair: string;
  market: 'otc' | 'live';
  timeframe: string;
  strategy?: string;
  platform?: 'QUOTEX' | 'GOLDVEST';
  candles: OhlcCandleInput[];
  timeoutMs?: number;
}): Promise<AiSignalConfluenceResult | null> {
  if (!Array.isArray(params.candles) || params.candles.length < 4) {
    return null;
  }

  const quantFallback = analyzeMarketConfluence(
    params.candles,
    params.strategy,
    params.platform
  );

  const quantNote = `${quantFallback.marketStructure} · ${quantFallback.srContext} (RSI ${quantFallback.indicators.rsi14}, ${
    quantFallback.indicators.ema9 >= quantFallback.indicators.ema21 ? 'EMA9>21 Bullish' : 'EMA9<21 Bearish'
  })`;

  try {
    const res = await fetch('/api/ai/analyze-signal', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        pair: params.pair,
        market: params.market,
        timeframe: params.timeframe,
        strategy: params.strategy,
        platform: params.platform,
        candles: params.candles.slice(-60),
      }),
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(params.timeoutMs ?? (params.platform === 'GOLDVEST' ? 6200 : 3800))
          : undefined,
    });

    if (!res.ok) {
      return {
        direction: quantFallback.direction,
        confidence: quantFallback.confidence,
        strategyLabel: quantFallback.strategySummary,
        reasoning: quantNote,
        aiConfirmed: false,
        technical: quantFallback,
      };
    }

    const json = (await res.json()) as {
      ok?: boolean;
      analysis?: AiSignalConfluenceResult;
    };

    if (!json.ok || !json.analysis) {
      return {
        direction: quantFallback.direction,
        confidence: quantFallback.confidence,
        strategyLabel: quantFallback.strategySummary,
        reasoning: quantNote,
        aiConfirmed: false,
        technical: quantFallback,
      };
    }

    return json.analysis;
  } catch {
    return {
      direction: quantFallback.direction,
      confidence: quantFallback.confidence,
      strategyLabel: quantFallback.strategySummary,
      reasoning: quantNote,
      aiConfirmed: false,
      technical: quantFallback,
    };
  }
}

function mergeTickWithCandles(
  candles: QuantexCandle[],
  tick: QuantexTick | null
): QuantexCandle[] {
  const synced = candles.map((c) => ({ ...c }));
  if (tick?.available && Number.isFinite(tick.price) && synced.length > 0) {
    const last = synced[synced.length - 1];
    last.close = tick.price;
    if (tick.price > last.high) last.high = tick.price;
    if (tick.price < last.low) last.low = tick.price;
  }
  return synced;
}

function getFallbackRealPairs(platform?: 'QUOTEX' | 'GOLDVEST'): QuantexPair[] {
  const nowIso = new Date().toISOString();
  const baseList: QuantexPair[] = getRealCatalogAssets().map((a) => ({
    symbol: a.quantexSymbol,
    name: a.name,
    displayLabel: a.displayLabel,
    market: 'live',
    category: a.category,
    open: true,
    payout: a.payout || 88,
    updated_at: nowIso,
  }));

  if (platform === 'GOLDVEST') {
    const priorityOrder = ['XAUUSD', 'XAGUSD', 'USOIL', 'BTCUSD', 'EURUSD', 'GBPUSD', 'ETHUSD', 'US500'];
    return [...baseList].sort((a, b) => {
      const ia = priorityOrder.indexOf(a.symbol);
      const ib = priorityOrder.indexOf(b.symbol);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
  }
  return baseList;
}

/**
 * Analyzes REAL live candles & ticks using multi-strategy technical confluence
 * + Gemini AI analysis (with GOLDVEST / live feed routing when Quantex candles are plan-blocked).
 */
export async function generateRealSignalFromQuantexMarketData(params: {
  mode: 'auto' | 'manual';
  pairSymbol?: string;
  timeframe: string;
  strategy?: string;
  platform?: 'QUOTEX' | 'GOLDVEST';
}): Promise<{
  signal: QuantexLiveSignal;
  candles: QuantexCandle[];
  tick: QuantexTick | null;
}> {
  let targetPair = params.pairSymbol || (params.platform === 'GOLDVEST' ? 'XAUUSD' : 'EURUSD');
  let payout: number | undefined;
  let displayName: string | undefined;

  if (params.mode === 'auto' || !params.pairSymbol) {
    let openLivePairs: QuantexPair[] = [];
    try {
      openLivePairs = await quantexService.getPairs('quotex', 'live', true);
    } catch {
      openLivePairs = [];
    }

    let candidates: QuantexPair[] = [];
    if (params.platform === 'GOLDVEST') {
      const fallbackPriority = getFallbackRealPairs('GOLDVEST');
      const bySym = new Map<string, QuantexPair>();
      for (const p of openLivePairs) bySym.set(p.symbol.toUpperCase(), p);
      for (const p of fallbackPriority) {
        if (!bySym.has(p.symbol.toUpperCase())) bySym.set(p.symbol.toUpperCase(), p);
      }
      const prioritySyms = ['XAUUSD', 'XAGUSD', 'USOIL', 'BTCUSD', 'EURUSD', 'GBPUSD', 'ETHUSD', 'US500'];
      candidates = prioritySyms
        .map((s) => bySym.get(s))
        .filter((p): p is QuantexPair => Boolean(p));
    } else {
      const ranked = [...openLivePairs].sort((a, b) => (b.payout || 0) - (a.payout || 0));
      candidates = ranked.slice(0, 8);
    }

    if (candidates.length === 0) {
      candidates = getFallbackRealPairs(params.platform).slice(0, 8);
    }

    const candleBatches = await Promise.allSettled(
      candidates.map((p) =>
        fetchLiveCandlesSmart({
          pair: p.symbol,
          tf: params.timeframe || 'M1',
          limit: 55,
          platform: params.platform,
        })
      )
    );

    let bestIndex = 0;
    let bestScore = -Infinity;
    let bestConfluence: TechnicalConfluenceResult | null = null;
    let bestCandles: QuantexCandle[] = [];

    candleBatches.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value.candles?.length >= 5) {
        const confluence = analyzeMarketConfluence(
          res.value.candles,
          params.strategy,
          params.platform
        );
        const weightedScore =
          confluence.confluenceScore + (candidates[idx].payout || 0) / 35;
        if (weightedScore > bestScore) {
          bestScore = weightedScore;
          bestConfluence = confluence;
          bestCandles = res.value.candles;
          bestIndex = idx;
        }
      }
    });

    const chosen = candidates[bestIndex];
    targetPair = chosen.symbol;
    payout = chosen.payout || (params.platform === 'GOLDVEST' ? 91 : undefined);
    displayName = chosen.displayLabel;

    let finalCandles: QuantexCandle[] = bestCandles;
    if (finalCandles.length === 0) {
      const fallbackRes = await fetchLiveCandlesSmart({
        pair: targetPair,
        tf: params.timeframe || 'M1',
        limit: 55,
        platform: params.platform,
      });
      finalCandles = fallbackRes.candles || [];
    }

    if (finalCandles.length === 0) {
      throw new Error(`No live candles returned for ${targetPair}.`);
    }

    let tick: QuantexTick | null = null;
    try {
      const tickRes = await fetchLiveTicksSmart({
        pairs: [targetPair],
        platform: params.platform,
      });
      tick =
        tickRes.ticks?.find((t) => t.symbol.toUpperCase() === targetPair.toUpperCase()) ?? null;
    } catch {
      // Ticks optional if candle feed already succeeded
    }

    const syncedForAnalysis = mergeTickWithCandles(finalCandles, tick);
    const entryPrice =
      tick?.available && Number.isFinite(tick.price)
        ? tick.price
        : syncedForAnalysis[syncedForAnalysis.length - 1]?.close ?? null;

    const localSetup =
      bestConfluence ??
      analyzeMarketConfluence(syncedForAnalysis, params.strategy, params.platform);
    const aiAnalysis = await requestAiSignalConfluence({
      pair: displayName || formatPairDisplay(targetPair),
      market: 'live',
      timeframe: params.timeframe || 'M1',
      strategy: params.strategy,
      platform: params.platform,
      candles: syncedForAnalysis,
      timeoutMs: params.platform === 'GOLDVEST' ? 6200 : 5000,
    });

    const finalDirection = aiAnalysis?.direction ?? localSetup.direction;
    const finalConfidence = aiAnalysis?.confidence ?? localSetup.confidence;
    const finalStrategy = aiAnalysis?.strategyLabel ?? localSetup.strategySummary;
    const finalAnalysisNote =
      params.platform === 'GOLDVEST'
        ? aiAnalysis?.reasoning ||
          `${localSetup.marketStructure} · ${localSetup.srContext} (RSI ${localSetup.indicators.rsi14}, EMA9/21 ${
            localSetup.indicators.ema9 >= localSetup.indicators.ema21 ? 'Bullish' : 'Bearish'
          })`
        : undefined;

    const tfMin = tfToMinutes(params.timeframe);
    const now = new Date();
    const entryDate = new Date(now.getTime());
    entryDate.setSeconds(0, 0);
    entryDate.setMinutes(entryDate.getMinutes() + 1);
    const expiryDate = new Date(entryDate.getTime() + tfMin * 60_000);

    return {
      candles: syncedForAnalysis.slice(-30),
      tick,
      signal: {
        id: `qx_md_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        broker: params.platform === 'GOLDVEST' ? 'goldvest' : 'quotex',
        pair: targetPair,
        name: displayName || formatPairDisplay(targetPair),
        market: 'live',
        timeframe: params.timeframe,
        direction: finalDirection,
        entry_at: entryDate.toISOString(),
        expiry_at: expiryDate.toISOString(),
        entry_epoch: Math.floor(entryDate.getTime() / 1000),
        payout,
        confidence: finalConfidence,
        strategy: finalStrategy,
        ...(finalAnalysisNote
          ? {
              analysis_note: finalAnalysisNote,
              ai_confirmed: Boolean(aiAnalysis?.aiConfirmed),
            }
          : {}),
        mode: params.mode,
        status: 'running',
        result: null,
        entry_price: entryPrice,
      },
    };
  }

  // Manual Real Pair mode
  const [candleRes, tickRes, pairsRes] = await Promise.allSettled([
    fetchLiveCandlesSmart({
      pair: targetPair,
      tf: params.timeframe || 'M1',
      limit: 55,
      platform: params.platform,
    }),
    fetchLiveTicksSmart({
      pairs: [targetPair],
      platform: params.platform,
    }),
    quantexService.getPairs('quotex', 'live').catch(() => [] as QuantexPair[]),
  ]);

  if (candleRes.status === 'rejected') {
    throw candleRes.reason;
  }

  const realCandles = candleRes.value.candles || [];
  if (realCandles.length === 0) {
    throw new Error(`No live candles available for ${formatPairDisplay(targetPair)}.`);
  }

  if (pairsRes.status === 'fulfilled') {
    const matched = pairsRes.value.find((p) => p.symbol.toUpperCase() === targetPair.toUpperCase());
    if (matched) {
      payout = matched.payout;
      displayName = matched.displayLabel;
    }
  }
  if (!displayName) {
    const catalogMatch = getRealCatalogAssets().find(
      (a) => a.quantexSymbol.toUpperCase() === targetPair.toUpperCase()
    );
    if (catalogMatch) {
      displayName = catalogMatch.displayLabel;
      if (!payout && params.platform === 'GOLDVEST') payout = 91;
    }
  }

  const tick =
    tickRes.status === 'fulfilled'
      ? tickRes.value.ticks?.find((t) => t.symbol.toUpperCase() === targetPair.toUpperCase()) ?? null
      : null;

  const syncedForAnalysis = mergeTickWithCandles(realCandles, tick);
  const entryPrice =
    tick?.available && Number.isFinite(tick.price)
      ? tick.price
      : syncedForAnalysis[syncedForAnalysis.length - 1]?.close ?? null;

  const localSetup = analyzeMarketConfluence(
    syncedForAnalysis,
    params.strategy,
    params.platform
  );
  const aiAnalysis = await requestAiSignalConfluence({
    pair: displayName || formatPairDisplay(targetPair),
    market: 'live',
    timeframe: params.timeframe || 'M1',
    strategy: params.strategy,
    platform: params.platform,
    candles: syncedForAnalysis,
    timeoutMs: params.platform === 'GOLDVEST' ? 6000 : 3600,
  });

  const finalDirection = aiAnalysis?.direction ?? localSetup.direction;
  const finalConfidence = aiAnalysis?.confidence ?? localSetup.confidence;
  const finalStrategy = aiAnalysis?.strategyLabel ?? localSetup.strategySummary;
  const finalAnalysisNote =
    params.platform === 'GOLDVEST'
      ? aiAnalysis?.reasoning ||
        `${localSetup.marketStructure} · ${localSetup.srContext} (RSI ${localSetup.indicators.rsi14}, EMA9/21 ${
          localSetup.indicators.ema9 >= localSetup.indicators.ema21 ? 'Bullish' : 'Bearish'
        })`
      : undefined;

  const tfMin = tfToMinutes(params.timeframe);
  const now = new Date();
  const entryDate = new Date(now.getTime());
  entryDate.setSeconds(0, 0);
  entryDate.setMinutes(entryDate.getMinutes() + 1);
  const expiryDate = new Date(entryDate.getTime() + tfMin * 60_000);

  return {
    candles: syncedForAnalysis.slice(-30),
    tick,
    signal: {
      id: `qx_md_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      broker: params.platform === 'GOLDVEST' ? 'goldvest' : 'quotex',
      pair: targetPair,
      name: displayName || formatPairDisplay(targetPair),
      market: 'live',
      timeframe: params.timeframe,
      direction: finalDirection,
      entry_at: entryDate.toISOString(),
      expiry_at: expiryDate.toISOString(),
      entry_epoch: Math.floor(entryDate.getTime() / 1000),
      payout,
      confidence: finalConfidence,
      strategy: finalStrategy,
      ...(finalAnalysisNote
        ? {
            analysis_note: finalAnalysisNote,
            ai_confirmed: Boolean(aiAnalysis?.aiConfirmed),
          }
        : {}),
      mode: params.mode,
      status: 'running',
      result: null,
      entry_price: entryPrice,
    },
  };
}

function parseHHMMToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function minutesToHHMM(mins: number): string {
  const wrapped = ((mins % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Builds Future Signal entries using REAL historical & live candles
 * analyzed with full multi-strategy technical confluence + Gemini AI verification.
 */
export async function generateRealFutureJobFromQuantexData(params: {
  pairSymbol: string | null;
  start: string;
  end: string;
  direction: 'both' | 'call' | 'put';
  level: 'high' | 'medium';
  filter: 'non' | 'mtg1' | 'mtg2';
  timeframe: number;
  platform?: 'QUOTEX' | 'GOLDVEST';
}): Promise<QuantexFutureJob> {
  const tfStr = `M${params.timeframe || 1}`;
  const todayUtc = new Date().toISOString().slice(0, 10);

  let targetSymbols: string[] = [];
  if (params.pairSymbol) {
    targetSymbols = [params.pairSymbol];
  } else if (params.platform === 'GOLDVEST') {
    targetSymbols = ['XAUUSD', 'XAGUSD', 'USOIL', 'EURUSD', 'BTCUSD', 'GBPUSD'];
  } else {
    try {
      const openLive = await quantexService.getPairs('quotex', 'live', true);
      targetSymbols = [...openLive]
        .sort((a, b) => (b.payout || 0) - (a.payout || 0))
        .slice(0, 6)
        .map((p) => p.symbol);
    } catch {
      targetSymbols = [];
    }
    if (targetSymbols.length === 0) {
      targetSymbols = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 'AUDUSD'];
    }
  }

  const fetchedSeries = await Promise.allSettled(
    targetSymbols.map(async (sym) => {
      if (params.platform !== 'GOLDVEST') {
        try {
          const hist = await quantexService.getHistory({
            broker: 'quotex',
            pair: sym,
            tf: tfStr,
            from: todayUtc,
          });
          if (hist.candles?.length >= 16) return { sym, candles: hist.candles };
        } catch {
          // Fallback to live feed / candles
        }
      }
      const recent = await fetchLiveCandlesSmart({
        pair: sym,
        tf: tfStr,
        limit: 80,
        platform: params.platform,
      });
      return { sym, candles: recent.candles || [] };
    })
  );

  const validSeries: Array<{ sym: string; candles: QuantexCandle[] }> = [];
  let firstError: unknown = null;
  for (const r of fetchedSeries) {
    if (r.status === 'fulfilled' && r.value.candles.length >= 6) {
      validSeries.push(r.value);
    } else if (r.status === 'rejected' && !firstError) {
      firstError = r.reason;
    }
  }

  if (validSeries.length === 0) {
    if (firstError instanceof Error) throw firstError;
    throw new Error('Unable to load live candle history for selected Live pairs.');
  }

  // Rank pairs by highest multi-strategy confluence score
  const rankedSeries = [...validSeries]
    .map((entry) => ({
      ...entry,
      confluence: analyzeMarketConfluence(entry.candles.slice(-55), undefined, params.platform),
    }))
    .sort((a, b) => b.confluence.confluenceScore - a.confluence.confluenceScore);

  // Confirm primary candidate via Gemini AI Multi-Strategy Confluence
  const primaryEntry = rankedSeries[0];
  const aiTopVerdict = await requestAiSignalConfluence({
    pair: formatPairDisplay(primaryEntry.sym),
    market: 'live',
    timeframe: tfStr,
    platform: params.platform,
    candles: primaryEntry.candles.slice(-55),
    timeoutMs: 3200,
  });

  const startMin = parseHHMMToMinutes(params.start);
  let endMin = parseHHMMToMinutes(params.end);
  if (endMin <= startMin) endMin = startMin + 90;
  const desiredCount = params.pairSymbol ? 4 : Math.min(5, rankedSeries.length + 1);
  const step = Math.max(params.timeframe || 1, 2);

  const signals: QuantexFutureSignalItem[] = [];

  for (let i = 0; i < desiredCount; i++) {
    const entry = rankedSeries[i % rankedSeries.length];
    const windowOffset = Math.min(
      Math.max(0, entry.candles.length - 28),
      i * 6
    );
    const slice = entry.candles.slice(
      Math.max(0, entry.candles.length - 48 - windowOffset),
      entry.candles.length - windowOffset
    );
    const setup = analyzeMarketConfluence(
      slice.length >= 8 ? slice : entry.candles,
      undefined,
      params.platform
    );
    const dir: 'CALL' | 'PUT' =
      i === 0 && aiTopVerdict ? aiTopVerdict.direction : setup.direction;

    if (params.direction === 'call' && dir !== 'CALL') continue;
    if (params.direction === 'put' && dir !== 'PUT') continue;

    const entryMin = startMin + i * step;
    if (entryMin > endMin && signals.length > 0) break;

    signals.push({
      pair: entry.sym,
      time: minutesToHHMM(entryMin),
      direction: dir,
    });
  }

  return {
    id: `qx_fut_md_${Date.now()}`,
    type: 'future',
    status: 'done',
    created_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    result: {
      mode: 'live',
      broker: params.platform === 'GOLDVEST' ? 'goldvest' : 'quotex',
      timezone: 6,
      date: todayUtc,
      timeframe: tfStr,
      start: params.start,
      end: params.end,
      filter: params.filter,
      direction: params.direction,
      level: params.level,
      pairs_scanned: validSeries.length,
      reason:
        signals.length === 0
          ? `No ${params.direction.toUpperCase()} setups matched multi-strategy AI confluence.`
          : null,
      signals,
    },
  };
}
