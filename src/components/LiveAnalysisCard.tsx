import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Heart,
  Activity,
  X,
  TrendingUp,
  TrendingDown,
  Target,
  Clock,
  Calendar,
  BarChart2,
  CheckCircle2,
  AlertCircle,
  Ban,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from './Logo';
import { PairFlags } from './CurrencyFlags';
import { Button } from './Button';
import { GoldvestScannerVisual } from './GoldvestScannerVisual';
import {
  quantexService,
  QuantexCandle,
  QuantexLiveSignal,
  QuantexTick,
  QuantexApiError,
  formatPairDisplay,
} from '../services/quantexService';
import {
  applyLiveTick,
  attachOtcWebSocket,
  createOtcCandleSeries,
  drawOtcChart,
  evaluateOtcLiveSignal,
  inferOtcDecimals,
  OtcCandle,
  OTC_SCAN_STAGES,
  quantexCandlesToOtc,
} from '../services/otcMarketEngine';
import { findOtcAssetMeta, MarketCatalogItem } from '../data/marketPairs';
import {
  AiSignalConfluenceResult,
  generateRealSignalFromQuantexMarketData,
  requestAiSignalConfluence,
} from '../services/quantexMarketAnalyzer';
import {
  fetchLiveCandlesSmart,
  fetchLiveTicksSmart,
  inferPriceDecimals,
} from '../services/goldvestMarketService';
import { analyzeMarketConfluence } from '../services/technicalConfluenceEngine';
import { useTheme } from '../context/ThemeContext';
import { usePlatform } from '../context/PlatformContext';
import type { TradingPlatform } from '../types';

interface LiveAnalysisCardProps {
  mode: 'auto' | 'manual';
  pairSymbol?: string;
  pairDisplay?: string;
  pairMarket?: 'OTC' | 'REAL';
  timeframe: string;
  strategy?: string;
  platform?: TradingPlatform;
  onCancel: () => void;
  onSignalGenerated?: (signal: QuantexLiveSignal) => void;
  onSignalSettled?: (signal: QuantexLiveSignal) => void;
}

interface BgCandle {
  x: number;
  wickTop: number;
  wickBottom: number;
  bodyTop: number;
  bodyHeight: number;
  bullish: boolean;
  drift: 'up' | 'down';
  delay: string;
}

const BACKGROUND_CANDLES: BgCandle[] = [
  { x: 14, wickTop: 34, wickBottom: 76, bodyTop: 42, bodyHeight: 22, bullish: true, drift: 'up', delay: '0s' },
  { x: 34, wickTop: 40, wickBottom: 84, bodyTop: 50, bodyHeight: 20, bullish: false, drift: 'down', delay: '0.25s' },
  { x: 54, wickTop: 28, wickBottom: 72, bodyTop: 36, bodyHeight: 24, bullish: true, drift: 'up', delay: '0.5s' },
  { x: 74, wickTop: 32, wickBottom: 68, bodyTop: 40, bodyHeight: 16, bullish: true, drift: 'up', delay: '0.8s' },
  { x: 94, wickTop: 38, wickBottom: 82, bodyTop: 46, bodyHeight: 24, bullish: false, drift: 'down', delay: '0.15s' },
  { x: 114, wickTop: 44, wickBottom: 88, bodyTop: 52, bodyHeight: 22, bullish: false, drift: 'down', delay: '0.45s' },
  { x: 134, wickTop: 30, wickBottom: 76, bodyTop: 38, bodyHeight: 26, bullish: true, drift: 'up', delay: '0.7s' },
  { x: 154, wickTop: 22, wickBottom: 66, bodyTop: 30, bodyHeight: 24, bullish: true, drift: 'up', delay: '0.35s' },
  { x: 174, wickTop: 28, wickBottom: 72, bodyTop: 36, bodyHeight: 20, bullish: false, drift: 'down', delay: '0.9s' },
  { x: 194, wickTop: 24, wickBottom: 68, bodyTop: 32, bodyHeight: 22, bullish: true, drift: 'up', delay: '0.2s' },
  { x: 214, wickTop: 34, wickBottom: 80, bodyTop: 44, bodyHeight: 22, bullish: false, drift: 'down', delay: '0.6s' },
  { x: 234, wickTop: 38, wickBottom: 82, bodyTop: 48, bodyHeight: 18, bullish: false, drift: 'down', delay: '0.4s' },
  { x: 254, wickTop: 26, wickBottom: 70, bodyTop: 34, bodyHeight: 24, bullish: true, drift: 'up', delay: '0.85s' },
  { x: 274, wickTop: 20, wickBottom: 64, bodyTop: 28, bodyHeight: 24, bullish: true, drift: 'up', delay: '0.1s' },
  { x: 294, wickTop: 26, wickBottom: 72, bodyTop: 36, bodyHeight: 20, bullish: false, drift: 'down', delay: '0.55s' },
  { x: 314, wickTop: 18, wickBottom: 62, bodyTop: 26, bodyHeight: 24, bullish: true, drift: 'up', delay: '0.75s' },
];

function sampleEcgWaveform(t: number): number {
  const phase = ((t % 1) + 1) % 1;
  if (phase < 0.28) return 0;
  if (phase < 0.36) {
    const u = (phase - 0.28) / 0.08;
    return -0.14 * Math.sin(u * Math.PI);
  }
  if (phase < 0.42) return 0;
  if (phase < 0.45) {
    const u = (phase - 0.42) / 0.03;
    return 0.22 * Math.sin(u * Math.PI);
  }
  if (phase < 0.5) {
    const u = (phase - 0.45) / 0.05;
    return -0.95 * Math.sin(u * Math.PI);
  }
  if (phase < 0.54) {
    const u = (phase - 0.5) / 0.04;
    return 0.36 * Math.sin(u * Math.PI);
  }
  if (phase < 0.62) return 0;
  if (phase < 0.75) {
    const u = (phase - 0.62) / 0.13;
    return -0.22 * Math.sin(u * Math.PI);
  }
  return 0;
}

function getStageLabel(
  progress: number,
  mode: 'auto' | 'manual',
  platform: TradingPlatform = 'QUOTEX'
): string {
  if (progress < 32) {
    return mode === 'auto'
      ? `Scanning best ${platform} market...`
      : platform === 'GOLDVEST'
        ? 'Synchronizing GOLDVEST Sovereign engine...'
        : 'Connecting to QUANTEX engine...';
  }
  if (progress < 68) {
    return platform === 'GOLDVEST'
      ? 'Calibrating gold-weighted price action...'
      : 'Evaluating candlestick momentum...';
  }
  if (progress < 95) return 'Waiting for live signal confirmation...';
  return 'Signal ready';
}

function formatDhakaTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export const LiveAnalysisCard: React.FC<LiveAnalysisCardProps> = ({
  mode,
  pairSymbol,
  pairDisplay,
  pairMarket,
  timeframe,
  strategy,
  platform: platformProp,
  onCancel,
  onSignalGenerated,
  onSignalSettled,
}) => {
  const { platform: ctxPlatform } = usePlatform();
  const activePlatform: TradingPlatform = platformProp ?? ctxPlatform ?? 'QUOTEX';
  const isGoldvest = activePlatform === 'GOLDVEST';
  const isOtcMode =
    pairMarket === 'OTC' || Boolean(pairSymbol && /\botc\b/i.test(pairSymbol));

  const [progress, setProgress] = useState(0);
  const [otcStageLabel, setOtcStageLabel] = useState<string>(OTC_SCAN_STAGES[0]);
  const [phase, setPhase] = useState<'analyzing' | 'completed' | 'no_signal' | 'error'>('analyzing');
  const [signal, setSignal] = useState<QuantexLiveSignal | null>(null);
  const [candles, setCandles] = useState<QuantexCandle[]>([]);
  const [otcCandles, setOtcCandles] = useState<OtcCandle[]>([]);
  const [scanOtcCandles, setScanOtcCandles] = useState<OtcCandle[]>([]);
  const [scanLiveCandles, setScanLiveCandles] = useState<QuantexCandle[]>([]);
  const [otcDecimals, setOtcDecimals] = useState<number>(5);
  const [candleNotice, setCandleNotice] = useState<string | null>(null);
  const [liveTick, setLiveTick] = useState<QuantexTick | null>(null);
  const [lockedEntryPrice, setLockedEntryPrice] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const otcScanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const otcChartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const goldvestRealChartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const apiDoneRef = useRef(false);
  const scanOtcCandlesRef = useRef<OtcCandle[]>([]);
  const isLiveQuantexOtcRef = useRef(false);
  const liveOtcQuantexSymRef = useRef<string>('');
  const liveOtcRawCandlesRef = useRef<QuantexCandle[]>([]);
  const liveOtcDecimalsRef = useRef<number>(5);
  const liveOtcPayoutRef = useRef<number | undefined>(undefined);
  const onSignalGeneratedRef = useRef(onSignalGenerated);
  onSignalGeneratedRef.current = onSignalGenerated;
  const onSignalSettledRef = useRef(onSignalSettled);
  onSignalSettledRef.current = onSignalSettled;
  const otcEntryPriceRef = useRef<number | null>(null);

  // Lock background scroll & touch dragging while Live Signal card is active
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyTouchAction = document.body.style.touchAction;
    const prevHtmlTouchAction = document.documentElement.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    document.documentElement.style.touchAction = 'none';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.touchAction = prevBodyTouchAction;
      document.documentElement.style.touchAction = prevHtmlTouchAction;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiDoneRef.current = false;
    setPhase('analyzing');
    setProgress(0);
    setOtcStageLabel(OTC_SCAN_STAGES[0]);
    setSignal(null);
    setCandles([]);
    setOtcCandles([]);
    setScanOtcCandles([]);
    setScanLiveCandles([]);
    setCandleNotice(null);
    setLiveTick(null);
    setLockedEntryPrice(null);
    otcEntryPriceRef.current = null;
    scanOtcCandlesRef.current = [];
    setStatusMessage(null);

    isLiveQuantexOtcRef.current = false;
    liveOtcQuantexSymRef.current = '';
    liveOtcRawCandlesRef.current = [];
    liveOtcPayoutRef.current = undefined;

    const EXACT_GEN_MS = 8000;

    if (isOtcMode) {
      let activeOtcMeta: MarketCatalogItem = findOtcAssetMeta(pairSymbol || 'EUR/USD OTC');
      liveOtcDecimalsRef.current = activeOtcMeta.decimals;
      liveOtcPayoutRef.current = activeOtcMeta.payout;
      setOtcDecimals(activeOtcMeta.decimals);

      let scanTickInterval: ReturnType<typeof setInterval> | null = null;
      let simFallbackInterval: ReturnType<typeof setInterval> | null = null;
      let aiConfluenceTimer: ReturnType<typeof setTimeout> | null = null;
      let aiConfluencePromise: Promise<AiSignalConfluenceResult | null> | null = null;

      const startSimulatedFallback = (meta: MarketCatalogItem) => {
        if (cancelled) return;
        isLiveQuantexOtcRef.current = false;
        liveOtcDecimalsRef.current = meta.decimals;
        liveOtcPayoutRef.current = meta.payout;
        setOtcDecimals(meta.decimals);
        const initialScan = createOtcCandleSeries(meta.basePrice, meta.decimals, 40);
        scanOtcCandlesRef.current = initialScan;
        setScanOtcCandles(initialScan);

        let scanStep = 0;
        simFallbackInterval = setInterval(() => {
          if (cancelled) return;
          scanStep += 1;
          setScanOtcCandles((prev) => {
            const updated = applyLiveTick(prev, meta.decimals, scanStep % 4 === 0);
            scanOtcCandlesRef.current = updated;
            return updated;
          });
        }, 750);
      };

      const mergeTickIntoRawCandles = (tick: QuantexTick) => {
        const raw = liveOtcRawCandlesRef.current;
        if (!raw.length || !tick.available || !Number.isFinite(tick.price)) return;
        const next = raw.map((c) => ({ ...c }));
        const last = next[next.length - 1];
        const tc = tick.candle;
        if (tc) {
          const tcEpoch = tc.epoch > 1e12 ? Math.floor(tc.epoch / 1000) : tc.epoch;
          const lastEpoch = last.epoch > 1e12 ? Math.floor(last.epoch / 1000) : last.epoch;
          if (tcEpoch > lastEpoch) {
            next.push({
              time: tc.time,
              epoch: tc.epoch,
              open: tc.open,
              high: Math.max(tc.high, tick.price),
              low: Math.min(tc.low, tick.price),
              close: tick.price,
            });
            if (next.length > 60) next.shift();
          } else {
            last.close = tick.price;
            if (tick.price > last.high) last.high = tick.price;
            if (tick.price < last.low) last.low = tick.price;
          }
        } else {
          last.close = tick.price;
          if (tick.price > last.high) last.high = tick.price;
          if (tick.price < last.low) last.low = tick.price;
        }
        liveOtcRawCandlesRef.current = next;
      };

      (async () => {
        try {
          let preloadedRawCandles: QuantexCandle[] | null = null;

          if (mode === 'auto' && !pairSymbol) {
            try {
              const openOtcPairs = await quantexService.getPairs('quotex', 'otc', true).catch(() => []);
              if (cancelled) return;
              const sorted = [...openOtcPairs].sort((a, b) => (b.payout || 0) - (a.payout || 0));
              const matched = sorted.filter((p) => {
                const candidate = findOtcAssetMeta(p.symbol);
                return candidate.quantexSymbol.toUpperCase() === p.symbol.toUpperCase();
              });
              let pool = (matched.length > 0 ? matched : sorted).slice(0, 6);
              if (isGoldvest || pool.length === 0) {
                const goldFirstSyms = ['XAUUSD_otc', 'XAGUSD_otc', 'USCrude_otc', 'EURUSD_otc', 'BTCUSD_otc', 'GBPUSD_otc'];
                pool = goldFirstSyms.map((sym) => {
                  const m = findOtcAssetMeta(sym);
                  return {
                    symbol: m.quantexSymbol,
                    name: m.name,
                    displayLabel: m.displayLabel,
                    market: 'otc' as const,
                    category: m.category,
                    open: true,
                    payout: m.payout,
                    updated_at: new Date().toISOString(),
                  };
                });
              }
              if (pool.length > 0) {
                const batchRes = await Promise.allSettled(
                  pool.map((p) =>
                    fetchLiveCandlesSmart({
                      pair: p.symbol,
                      tf: timeframe,
                      limit: 55,
                      platform: activePlatform,
                    })
                  )
                );
                if (cancelled) return;

                let bestIdx = 0;
                let bestScore = -Infinity;
                let bestCandles: QuantexCandle[] | null = null;
                batchRes.forEach((r, idx) => {
                  if (r.status === 'fulfilled' && Array.isArray(r.value?.candles) && r.value.candles.length >= 6) {
                    const c = analyzeMarketConfluence(r.value.candles, strategy, activePlatform);
                    const weighted = c.confluenceScore + (pool[idx].payout || 0) / 35;
                    if (weighted > bestScore) {
                      bestScore = weighted;
                      bestIdx = idx;
                      bestCandles = r.value.candles;
                    }
                  }
                });

                const picked = pool[bestIdx];
                if (bestCandles) preloadedRawCandles = bestCandles;
                const candidateMeta = findOtcAssetMeta(picked.symbol);
                if (candidateMeta.quantexSymbol.toUpperCase() === picked.symbol.toUpperCase()) {
                  activeOtcMeta = {
                    ...candidateMeta,
                    payout: picked.payout || candidateMeta.payout,
                  };
                } else {
                  activeOtcMeta = {
                    ...candidateMeta,
                    symbol: picked.symbol,
                    quantexSymbol: picked.symbol,
                    displayLabel: picked.displayLabel || formatPairDisplay(picked.symbol, picked.name),
                    name: picked.name || picked.symbol,
                    payout: picked.payout || candidateMeta.payout,
                  };
                }
              }
            } catch {
              // Use default catalog selection if pairs lookup fails
            }
          }

          const qxSym = activeOtcMeta.quantexSymbol;
          const [candleResp, tickResp] = await Promise.all([
            preloadedRawCandles
              ? Promise.resolve({
                  broker: isGoldvest ? 'goldvest' : 'quotex',
                  symbol: qxSym,
                  timeframe,
                  candles: preloadedRawCandles,
                })
              : fetchLiveCandlesSmart({
                  pair: qxSym,
                  tf: timeframe,
                  limit: 55,
                  platform: activePlatform,
                }),
            fetchLiveTicksSmart({
              pairs: [qxSym],
              platform: activePlatform,
            }).catch(() => ({ broker: isGoldvest ? 'goldvest' : 'quotex', server_time: '', ticks: [] as QuantexTick[] })),
          ]);

          if (cancelled) return;

          const rawCandles = Array.isArray(candleResp?.candles) ? candleResp.candles : [];
          if (rawCandles.length === 0) {
            startSimulatedFallback(activeOtcMeta);
            return;
          }

          const foundTick =
            tickResp?.ticks?.find(
              (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
            ) ?? null;

          const allPrices = rawCandles.flatMap((c) => [c.open, c.high, c.low, c.close]);
          if (foundTick?.available) allPrices.push(foundTick.price);
          const inferredDec = isGoldvest
            ? inferPriceDecimals(allPrices, activeOtcMeta.decimals)
            : inferOtcDecimals(allPrices, activeOtcMeta.decimals);
          const livePayout =
            rawCandles[rawCandles.length - 1]?.payout ?? activeOtcMeta.payout;

          isLiveQuantexOtcRef.current = true;
          liveOtcQuantexSymRef.current = qxSym;
          liveOtcRawCandlesRef.current = rawCandles;
          liveOtcDecimalsRef.current = inferredDec;
          liveOtcPayoutRef.current = livePayout;

          if (foundTick) mergeTickIntoRawCandles(foundTick);
          const otcSeries = quantexCandlesToOtc(liveOtcRawCandlesRef.current, foundTick);
          scanOtcCandlesRef.current = otcSeries;
          setOtcDecimals(inferredDec);
          setScanOtcCandles(otcSeries);

          scanTickInterval = setInterval(async () => {
            if (cancelled) return;
            try {
              const tRes = await fetchLiveTicksSmart({
                pairs: [qxSym],
                platform: activePlatform,
              });
              const tick = tRes?.ticks?.find(
                (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
              );
              if (cancelled || !tick) return;
              mergeTickIntoRawCandles(tick);
              const updated = quantexCandlesToOtc(liveOtcRawCandlesRef.current, tick);
              const nextDec = isGoldvest
                ? inferPriceDecimals([tick.price], liveOtcDecimalsRef.current)
                : inferOtcDecimals([tick.price], liveOtcDecimalsRef.current);
              liveOtcDecimalsRef.current = nextDec;
              setOtcDecimals(nextDec);
              scanOtcCandlesRef.current = updated;
              setScanOtcCandles(updated);
            } catch {
              // Non-fatal background tick error during OTC scan
            }
          }, 1200);
        } catch {
          startSimulatedFallback(activeOtcMeta);
        }
      })();

      aiConfluenceTimer = setTimeout(() => {
        if (cancelled) return;
        const sourceCandles =
          liveOtcRawCandlesRef.current.length >= 4
            ? liveOtcRawCandlesRef.current
            : scanOtcCandlesRef.current;
        if (sourceCandles.length >= 4) {
          aiConfluencePromise = requestAiSignalConfluence({
            pair: activeOtcMeta.symbol,
            market: 'otc',
            timeframe,
            strategy,
            platform: activePlatform,
            candles: sourceCandles,
            timeoutMs: isGoldvest ? 5600 : 4900,
          });
        }
      }, isGoldvest ? 1800 : 3000);

      const startedAt = performance.now();
      let rafId = 0;

      const tickProgress = (now: number) => {
        if (cancelled) return;
        const elapsed = Math.max(0, now - startedAt);
        const ratio = Math.min(1, elapsed / EXACT_GEN_MS);
        setProgress(Math.min(100, Math.round(ratio * 100)));
        const stageIdx = Math.max(
          0,
          Math.min(OTC_SCAN_STAGES.length - 1, Math.floor(elapsed / 2000))
        );
        setOtcStageLabel(OTC_SCAN_STAGES[stageIdx] ?? OTC_SCAN_STAGES[0]);
        if (ratio < 1 && !apiDoneRef.current) {
          rafId = requestAnimationFrame(tickProgress);
        }
      };
      rafId = requestAnimationFrame(tickProgress);

      const exactTimer = setTimeout(async () => {
        if (cancelled) return;
        if (scanTickInterval) {
          clearInterval(scanTickInterval);
          scanTickInterval = null;
        }
        if (simFallbackInterval) {
          clearInterval(simFallbackInterval);
          simFallbackInterval = null;
        }

        if (isLiveQuantexOtcRef.current && liveOtcQuantexSymRef.current) {
          try {
            const qxSym = liveOtcQuantexSymRef.current;
            const fastTick = await Promise.race([
              fetchLiveTicksSmart({
                pairs: [qxSym],
                platform: activePlatform,
              }).catch(() => null),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 650)),
            ]);
            if (cancelled) return;
            const freshTick =
              fastTick?.ticks?.find(
                (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
              ) ?? null;
            if (freshTick) {
              mergeTickIntoRawCandles(freshTick);
              const synced = quantexCandlesToOtc(liveOtcRawCandlesRef.current, freshTick);
              scanOtcCandlesRef.current = synced;
              liveOtcDecimalsRef.current = isGoldvest
                ? inferPriceDecimals([freshTick.price], liveOtcDecimalsRef.current)
                : inferOtcDecimals([freshTick.price], liveOtcDecimalsRef.current);
            }
          } catch {
            // Keep latest scanned candle close as entry price
          }
        }

        if (cancelled) return;
        let aiVerdict: AiSignalConfluenceResult | null = null;
        if (aiConfluencePromise) {
          try {
            aiVerdict = await Promise.race([
              aiConfluencePromise,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 500)),
            ]);
          } catch {
            aiVerdict = null;
          }
        }

        if (cancelled) return;
        const res = evaluateOtcLiveSignal({
          mode,
          pairSymbol: activeOtcMeta.symbol,
          timeframe,
          strategy,
          platform: activePlatform,
          seedCandles: scanOtcCandlesRef.current,
          decimalsOverride: liveOtcDecimalsRef.current,
          payoutOverride: liveOtcPayoutRef.current,
          aiOverride: aiVerdict
            ? {
                direction: aiVerdict.direction,
                confidence: aiVerdict.confidence,
                strategyLabel: aiVerdict.strategyLabel,
                reasoning: aiVerdict.reasoning,
                aiConfirmed: aiVerdict.aiConfirmed,
              }
            : null,
        });
        apiDoneRef.current = true;
        setOtcStageLabel(OTC_SCAN_STAGES[3]);
        setProgress(100);
        setSignal(res.signal);
        setOtcCandles(res.candles);
        otcEntryPriceRef.current = res.entryPrice;
        setLockedEntryPrice(res.entryPrice);
        setOtcDecimals(res.decimals);
        setPhase('completed');
        onSignalGeneratedRef.current?.(res.signal);
      }, EXACT_GEN_MS);

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        clearTimeout(exactTimer);
        if (aiConfluenceTimer) clearTimeout(aiConfluenceTimer);
        if (scanTickInterval) clearInterval(scanTickInterval);
        if (simFallbackInterval) clearInterval(simFallbackInterval);
      };
    }

    const startTime = performance.now();
    let rafId = 0;
    let completionTimer: ReturnType<typeof setTimeout> | null = null;
    let scanTickTimer: ReturnType<typeof setInterval> | null = null;

    // Immediately load selected Real market candles for the analyzing heartbeat/bullion chart
    (async () => {
      try {
        let targetRealPair = mode === 'manual' && pairSymbol ? pairSymbol : '';
        if (!targetRealPair) {
          if (isGoldvest) {
            targetRealPair = 'XAUUSD';
          } else {
            const openPairs = await quantexService.getPairs('quotex', 'live', true).catch(() => []);
            if (cancelled) return;
            targetRealPair = openPairs[0]?.symbol || 'EURUSD';
          }
        }
        const cResp = await fetchLiveCandlesSmart({
          pair: targetRealPair,
          tf: timeframe,
          limit: 28,
          platform: activePlatform,
        });
        if (cancelled) return;
        if (Array.isArray(cResp?.candles) && cResp.candles.length > 0) {
          setScanLiveCandles(cResp.candles);
        }

        scanTickTimer = setInterval(async () => {
          if (cancelled || !targetRealPair) return;
          try {
            const tRes = await fetchLiveTicksSmart({
              pairs: [targetRealPair],
              platform: activePlatform,
            });
            const found = tRes.ticks?.find(
              (t) => t.symbol.toUpperCase() === targetRealPair.toUpperCase() && t.available
            );
            if (cancelled || !found) return;
            setScanLiveCandles((prev) => {
              if (!prev.length) return prev;
              const next = prev.map((c) => ({ ...c }));
              const last = next[next.length - 1];
              last.close = found.price;
              if (found.price > last.high) last.high = found.price;
              if (found.price < last.low) last.low = found.price;
              return next;
            });
          } catch {
            // Non-fatal background tick error during analysis
          }
        }, 1500);
      } catch {
        // Fallback to default chart if live candles fail
      }
    })();

    const animateProgress = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - startTime);
      if (!apiDoneRef.current) {
        const ratio = Math.min(1, elapsed / EXACT_GEN_MS);
        const eased = Math.min(96, Math.round(96 * (1 - Math.pow(1 - ratio, 1.5))));
        setProgress((prev) => Math.max(prev, eased));
        rafId = requestAnimationFrame(animateProgress);
      }
    };
    rafId = requestAnimationFrame(animateProgress);

    (async () => {
      try {
        let generated: QuantexLiveSignal | null = null;
        let preloadedCandles: QuantexCandle[] | null = null;
        let preloadedTick: QuantexTick | null = null;

        if (isGoldvest) {
          // GOLDVEST uses live upstream feeds + multi-strategy AI confluence directly
          const mdRes = await generateRealSignalFromQuantexMarketData({
            mode,
            pairSymbol,
            timeframe,
            strategy,
            platform: activePlatform,
          });
          if (cancelled) return;
          generated = mdRes.signal;
          preloadedCandles = mdRes.candles;
          preloadedTick = mdRes.tick;
        } else {
          try {
            const res = await quantexService.generateLiveSignal({
              broker: 'quotex',
              mode,
              pair: mode === 'manual' ? pairSymbol : undefined,
              timeframe,
              strategy,
              mtg: 0,
            });

            if (cancelled) return;

            if (res.status === 'no_signal') {
              apiDoneRef.current = true;
              if (scanTickTimer) {
                clearInterval(scanTickTimer);
                scanTickTimer = null;
              }
              setStatusMessage(res.message);
              setPhase('no_signal');
              return;
            }
            generated = res.signal;
          } catch (sigErr) {
            const isPlanBlocked =
              sigErr instanceof QuantexApiError &&
              (sigErr.httpStatus === 403 ||
                sigErr.code === 'plan_upgrade_required' ||
                sigErr.code === 'insufficient_scope');

            if (!isPlanBlocked) {
              throw sigErr;
            }

            // QUANTEX key is on a Market-Data / Candle plan: analyze REAL live candles & ticks
            const mdRes = await generateRealSignalFromQuantexMarketData({
              mode,
              pairSymbol,
              timeframe,
              strategy,
              platform: activePlatform,
            });
            if (cancelled) return;
            generated = mdRes.signal;
            preloadedCandles = mdRes.candles;
            preloadedTick = mdRes.tick;
          }
        }

        if (!generated || cancelled) return;
        setSignal(generated);

        if (preloadedCandles) {
          const synced = preloadedCandles.map((c) => ({ ...c }));
          if (preloadedTick?.available && synced.length > 0) {
            const last = synced[synced.length - 1];
            last.close = preloadedTick.price;
            if (preloadedTick.price > last.high) last.high = preloadedTick.price;
            if (preloadedTick.price < last.low) last.low = preloadedTick.price;
          }
          setCandles(synced);
          if (synced.length > 0 && mode === 'auto') {
            setScanLiveCandles(synced);
          }
          if (preloadedTick) setLiveTick(preloadedTick);
          const entryVal =
            generated.entry_price ??
            (preloadedTick?.available
              ? preloadedTick.price
              : synced[synced.length - 1]?.close ?? null);
          setLockedEntryPrice(entryVal);
        } else {
          const [candleResult, tickResult] = await Promise.allSettled([
            fetchLiveCandlesSmart({
              pair: generated.pair,
              tf: generated.timeframe || timeframe,
              limit: 28,
              platform: activePlatform,
            }),
            fetchLiveTicksSmart({
              pairs: [generated.pair],
              platform: activePlatform,
            }),
          ]);

          if (cancelled) return;

          const foundTick =
            tickResult.status === 'fulfilled' && Array.isArray(tickResult.value?.ticks)
              ? tickResult.value.ticks.find((t) => t.symbol.toUpperCase() === generated!.pair.toUpperCase()) ?? null
              : null;
          if (foundTick) setLiveTick(foundTick);

          let syncedCandles: QuantexCandle[] = [];
          if (candleResult.status === 'fulfilled' && Array.isArray(candleResult.value?.candles)) {
            syncedCandles = candleResult.value.candles.map((c) => ({ ...c }));
            if (foundTick?.available && syncedCandles.length > 0) {
              const last = syncedCandles[syncedCandles.length - 1];
              last.close = foundTick.price;
              if (foundTick.price > last.high) last.high = foundTick.price;
              if (foundTick.price < last.low) last.low = foundTick.price;
            }
            setCandles(syncedCandles);
            if (syncedCandles.length > 0 && mode === 'auto') {
              setScanLiveCandles(syncedCandles);
            }
          } else if (candleResult.status === 'rejected') {
            const err = candleResult.reason;
            if (err instanceof QuantexApiError && err.httpStatus === 403) {
              setCandleNotice('Live candles require a QUANTEX Candle / Pro plan.');
            } else {
              setCandleNotice(err instanceof Error ? err.message : 'Unable to load candle chart.');
            }
          }

          const entryVal =
            generated.entry_price ??
            (foundTick?.available
              ? foundTick.price
              : syncedCandles[syncedCandles.length - 1]?.close ?? null);
          setLockedEntryPrice(entryVal);
        }

        const remainingMs = Math.max(0, EXACT_GEN_MS - (performance.now() - startTime));
        completionTimer = setTimeout(() => {
          if (cancelled) return;
          apiDoneRef.current = true;
          if (scanTickTimer) {
            clearInterval(scanTickTimer);
            scanTickTimer = null;
          }
          setProgress(100);
          setPhase('completed');
          onSignalGeneratedRef.current?.(generated!);
        }, remainingMs);
      } catch (err) {
        if (cancelled) return;
        apiDoneRef.current = true;
        if (scanTickTimer) {
          clearInterval(scanTickTimer);
          scanTickTimer = null;
        }
        const msg = err instanceof Error ? err.message : 'Unable to generate live signal.';
        setStatusMessage(msg);
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (completionTimer) clearTimeout(completionTimer);
      if (scanTickTimer) clearInterval(scanTickTimer);
    };
  }, [isOtcMode, mode, pairSymbol, pairDisplay, timeframe, strategy, activePlatform, retrySeed]);

  // Live OTC tick updater + optional WebSocket stream (only when OTC completed)
  useEffect(() => {
    if (!isOtcMode || phase !== 'completed' || !signal) return;
    let active = true;

    const wsUrl = (import.meta.env.VITE_OTC_WS_URL as string | undefined) || '';
    const wsClient = wsUrl
      ? attachOtcWebSocket({
          url: wsUrl,
          symbol: signal.pair,
          timeframe,
          decimals: otcDecimals,
          onTick: (tick) => {
            if (!active) return;
            setOtcCandles((prev) => {
              if (!prev.length) return prev;
              const next = prev.map((c) => ({ ...c }));
              const last = next[next.length - 1];
              last.close = tick.price;
              if (tick.price > last.high) last.high = tick.price;
              if (tick.price < last.low) last.low = tick.price;
              return next;
            });
          },
        })
      : null;

    if (isLiveQuantexOtcRef.current && liveOtcQuantexSymRef.current) {
      const qxSym = liveOtcQuantexSymRef.current;
      let pollCount = 0;

      const pollLiveOtc = async () => {
        pollCount += 1;
        try {
          if (pollCount % 10 === 0) {
            const cResp = await fetchLiveCandlesSmart({
              pair: qxSym,
              tf: timeframe,
              limit: 40,
              platform: activePlatform,
            });
            if (active && Array.isArray(cResp?.candles) && cResp.candles.length > 0) {
              liveOtcRawCandlesRef.current = cResp.candles;
            }
          }

          const tRes = await fetchLiveTicksSmart({
            pairs: [qxSym],
            platform: activePlatform,
          });
          const foundTick = tRes?.ticks?.find(
            (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
          );
          if (!active || !foundTick) return;

          const raw = liveOtcRawCandlesRef.current;
          if (raw.length > 0) {
            const next = raw.map((c) => ({ ...c }));
            const last = next[next.length - 1];
            const tc = foundTick.candle;
            if (tc) {
              const tcEpoch = tc.epoch > 1e12 ? Math.floor(tc.epoch / 1000) : tc.epoch;
              const lastEpoch = last.epoch > 1e12 ? Math.floor(last.epoch / 1000) : last.epoch;
              if (tcEpoch > lastEpoch) {
                next.push({
                  time: tc.time,
                  epoch: tc.epoch,
                  open: tc.open,
                  high: Math.max(tc.high, foundTick.price),
                  low: Math.min(tc.low, foundTick.price),
                  close: foundTick.price,
                });
                if (next.length > 50) next.shift();
              } else {
                last.close = foundTick.price;
                if (foundTick.price > last.high) last.high = foundTick.price;
                if (foundTick.price < last.low) last.low = foundTick.price;
              }
            } else {
              last.close = foundTick.price;
              if (foundTick.price > last.high) last.high = foundTick.price;
              if (foundTick.price < last.low) last.low = foundTick.price;
            }
            liveOtcRawCandlesRef.current = next;
          }

          setOtcCandles(quantexCandlesToOtc(liveOtcRawCandlesRef.current, foundTick));
        } catch {
          // Non-fatal background poll error
        }
      };

      const interval = setInterval(pollLiveOtc, 1400);
      return () => {
        active = false;
        clearInterval(interval);
        wsClient?.disconnect();
      };
    }

    let tickStep = 0;
    const interval = setInterval(() => {
      if (!active) return;
      tickStep += 1;
      setOtcCandles((prev) => applyLiveTick(prev, otcDecimals, tickStep % 10 === 0));
    }, 1200);

    return () => {
      active = false;
      clearInterval(interval);
      wsClient?.disconnect();
    };
  }, [isOtcMode, phase, signal?.pair, timeframe, otcDecimals, activePlatform]);

  // Draw OTC live candlestick chart via drawOtcChart (scanning background + completed result)
  useEffect(() => {
    if (isGoldvest || !isOtcMode || phase !== 'analyzing' || !scanOtcCandles.length) return;
    drawOtcChart(otcScanCanvasRef.current, scanOtcCandles, {
      height: 120,
      visibleCount: 22,
      isDark: theme !== 'light',
      decimals: otcDecimals,
    });
  }, [isGoldvest, isOtcMode, phase, scanOtcCandles, otcDecimals, theme]);

  useEffect(() => {
    if (!isOtcMode || phase !== 'completed' || !otcCandles.length) return;
    drawOtcChart(otcChartCanvasRef.current, otcCandles, {
      height: 124,
      visibleCount: 28,
      isDark: isGoldvest ? true : theme !== 'light',
      decimals: otcDecimals,
      entryPrice: lockedEntryPrice ?? otcEntryPriceRef.current ?? undefined,
      direction: signal?.direction,
      goldvestTheme: isGoldvest,
    });
  }, [isGoldvest, isOtcMode, phase, otcCandles, otcDecimals, lockedEntryPrice, signal?.direction, theme]);

  // Draw GOLDVEST REAL mode live candlestick canvas chart with live tick price & ENTRY badge
  useEffect(() => {
    if (!isGoldvest || isOtcMode || phase !== 'completed' || !candles.length) return;
    const series = quantexCandlesToOtc(candles, liveTick);
    const dec = inferPriceDecimals(
      candles.map((c) => c.close),
      2
    );
    drawOtcChart(goldvestRealChartCanvasRef.current, series, {
      height: 118,
      visibleCount: 28,
      isDark: true,
      decimals: dec,
      entryPrice: lockedEntryPrice ?? signal?.entry_price ?? undefined,
      direction: signal?.direction,
      goldvestTheme: true,
    });
  }, [isGoldvest, isOtcMode, phase, candles, liveTick, lockedEntryPrice, signal?.entry_price, signal?.direction]);

  // Real-time OTC expiry verification against live chart feed when staying on result card past expiry
  useEffect(() => {
    if (!isOtcMode || phase !== 'completed' || !signal) return;
    if (signal.status === 'settled' && signal.result) return;

    const expiryMs = new Date(signal.expiry_at).getTime();
    if (!Number.isFinite(expiryMs)) return;

    const checkOtcExpiry = () => {
      if (Date.now() < expiryMs || !otcCandles.length) return;
      const entryPrice = otcEntryPriceRef.current ?? otcCandles[Math.max(0, otcCandles.length - 2)].open;
      const closePrice = otcCandles[otcCandles.length - 1].close;
      const isWin =
        signal.direction === 'CALL' ? closePrice > entryPrice : closePrice < entryPrice;
      const settled: QuantexLiveSignal = {
        ...signal,
        status: 'settled',
        result: isWin ? 'WIN' : 'LOSS',
        result_at: new Date().toISOString(),
      };
      setSignal(settled);
      onSignalSettledRef.current?.(settled);
    };

    checkOtcExpiry();
    const timer = setInterval(checkOtcExpiry, 2000);
    return () => clearInterval(timer);
  }, [isOtcMode, phase, signal, otcCandles]);

  // Poll live ticks & settle expiry for REAL signals (including GOLDVEST live market-data feed)
  useEffect(() => {
    if (isOtcMode || phase !== 'completed' || !signal?.id) return;
    if (signal.status === 'settled' && signal.result) return;

    let active = true;
    let pollCounter = 0;
    const isMarketDataSignal = signal.id.startsWith('qx_md_') || isGoldvest;
    const pollMs = isMarketDataSignal ? 1600 : 4500;

    const interval = setInterval(async () => {
      pollCounter += 1;
      try {
        if (isMarketDataSignal) {
          if (pollCounter % 12 === 0) {
            const cRes = await fetchLiveCandlesSmart({
              pair: signal.pair,
              tf: signal.timeframe || timeframe,
              limit: 30,
              platform: activePlatform,
            }).catch(() => null);
            if (active && Array.isArray(cRes?.candles) && cRes.candles.length > 0) {
              setCandles(cRes.candles);
            }
          }

          const tickRes = await fetchLiveTicksSmart({
            pairs: [signal.pair],
            platform: activePlatform,
          });
          const found = tickRes.ticks?.find(
            (t) => t.symbol.toUpperCase() === signal.pair.toUpperCase()
          );
          if (active && found) {
            setLiveTick(found);
            if (found.available) {
              setCandles((prev) => {
                if (!prev.length) return prev;
                const next = prev.map((c) => ({ ...c }));
                const last = next[next.length - 1];
                last.close = found.price;
                if (found.price > last.high) last.high = found.price;
                if (found.price < last.low) last.low = found.price;
                return next;
              });

              const expiryMs = new Date(signal.expiry_at).getTime();
              const entryRef = lockedEntryPrice ?? signal.entry_price ?? found.price;
              if (Number.isFinite(expiryMs) && Date.now() >= expiryMs && Number.isFinite(entryRef)) {
                const isWin =
                  signal.direction === 'CALL'
                    ? found.price > entryRef
                    : found.price < entryRef;
                const settled: QuantexLiveSignal = {
                  ...signal,
                  status: 'settled',
                  result: isWin ? 'WIN' : 'LOSS',
                  result_at: new Date().toISOString(),
                };
                setSignal(settled);
                onSignalSettledRef.current?.(settled);
                clearInterval(interval);
              }
            }
          }
          return;
        }
        const updated = await quantexService.getSignalById(signal.id);
        if (active && updated) {
          setSignal(updated);
          if (updated.status === 'settled' && updated.result) {
            onSignalSettledRef.current?.(updated);
            clearInterval(interval);
          }
        }
      } catch {
        // Non-fatal background polling error
      }
    }, pollMs);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isOtcMode, isGoldvest, activePlatform, timeframe, lockedEntryPrice, phase, signal]);

  // Heartbeat ECG canvas animation (60fps, cached size, zero shadowBlur stalls) — QUOTEX mode
  useEffect(() => {
    if (phase !== 'analyzing' || isGoldvest) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cachedW = canvas.clientWidth || 280;
    let cachedH = canvas.clientHeight || 120;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      cachedW = rect.width;
      cachedH = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cachedW * dpr);
      const targetH = Math.round(cachedH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncCanvasSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    ro?.observe(canvas);

    let rafId = 0;
    let offset = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      if (cachedW <= 0 || cachedH <= 0) {
        syncCanvasSize();
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReducedMotion) {
        offset += dt * 0.42;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cachedW, cachedH);

      const midY = cachedH * 0.56;
      const amplitude = cachedH * 0.38;
      const cyclesAcross = 1.65;

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= cachedW; x += 2) {
        const normX = x / cachedW;
        const val = sampleEcgWaveform(normX * cyclesAcross - offset);
        const y = midY + val * amplitude;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      // Fast GPU-friendly glow pass + crisp ECG core stroke
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.stroke();

      ctx.lineWidth = 2.3;
      ctx.strokeStyle = '#4ade80';
      ctx.stroke();

      const endVal = sampleEcgWaveform(cyclesAcross - offset);
      const endY = midY + endVal * amplitude;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
      ctx.beginPath();
      ctx.arc(cachedW - 4, endY, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#bbf7d0';
      ctx.beginPath();
      ctx.arc(cachedW - 4, endY, 3, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [phase, retrySeed, isGoldvest]);

  // Normalize real OHLC candles into SVG coordinates + synced ENTRY reference line
  const svgChartData = useMemo(() => {
    if (!candles.length) {
      return {
        items: [] as Array<{
          x: number;
          wickTop: number;
          wickBottom: number;
          bodyTop: number;
          bodyHeight: number;
          bullish: boolean;
        }>,
        entryY: null as number | null,
      };
    }
    const slice = candles.slice(-18);
    let minLow = Infinity;
    let maxHigh = -Infinity;
    for (const c of slice) {
      if (c.low < minLow) minLow = c.low;
      if (c.high > maxHigh) maxHigh = c.high;
    }
    if (typeof lockedEntryPrice === 'number' && Number.isFinite(lockedEntryPrice)) {
      if (lockedEntryPrice < minLow) minLow = lockedEntryPrice;
      if (lockedEntryPrice > maxHigh) maxHigh = lockedEntryPrice;
    }
    const span = Math.max(maxHigh - minLow, 0.0001);
    const padPrice = span * 0.12;
    const minBound = minLow - padPrice;
    const maxBound = maxHigh + padPrice;
    const totalSpan = maxBound - minBound || 0.0001;

    const width = 330;
    const height = 85;
    const padY = 8;
    const usableH = height - padY * 2;
    const stepX = width / Math.max(slice.length, 1);

    const toY = (price: number) => padY + ((maxBound - price) / totalSpan) * usableH;

    const items = slice.map((c, idx) => {
      const cx = stepX * idx + stepX / 2;
      const yHigh = toY(c.high);
      const yLow = toY(c.low);
      const yOpen = toY(c.open);
      const yClose = toY(c.close);
      const bullish = c.close >= c.open;
      const bodyTop = Math.min(yOpen, yClose);
      const bodyHeight = Math.max(2.5, Math.abs(yClose - yOpen));
      return {
        x: cx,
        wickTop: yHigh,
        wickBottom: yLow,
        bodyTop,
        bodyHeight,
        bullish,
      };
    });

    const entryY =
      typeof lockedEntryPrice === 'number' && Number.isFinite(lockedEntryPrice)
        ? toY(lockedEntryPrice)
        : null;

    return { items, entryY };
  }, [candles, lockedEntryPrice]);

  // Normalize selected market's live/OTC candles for the analyzing background chart
  const analyzingBgCandles = useMemo<BgCandle[]>(() => {
    const source: Array<{ open: number; high: number; low: number; close: number }> = isOtcMode
      ? scanOtcCandles
      : scanLiveCandles;
    if (!source.length) return BACKGROUND_CANDLES;

    const slice = source.slice(-18);
    let minLow = Infinity;
    let maxHigh = -Infinity;
    for (const c of slice) {
      if (c.low < minLow) minLow = c.low;
      if (c.high > maxHigh) maxHigh = c.high;
    }
    const span = maxHigh - minLow || 0.0001;
    const width = 330;
    const height = 100;
    const padY = 12;
    const usableH = height - padY * 2;
    const stepX = width / Math.max(slice.length, 1);
    const toY = (price: number) => padY + ((maxHigh - price) / span) * usableH;

    return slice.map((c, idx) => {
      const cx = stepX * idx + stepX / 2;
      const yHigh = toY(c.high);
      const yLow = toY(c.low);
      const yOpen = toY(c.open);
      const yClose = toY(c.close);
      const bullish = c.close >= c.open;
      return {
        x: cx,
        wickTop: yHigh,
        wickBottom: yLow,
        bodyTop: Math.min(yOpen, yClose),
        bodyHeight: Math.max(3, Math.abs(yClose - yOpen)),
        bullish,
        drift: bullish ? 'up' : 'down',
        delay: `${((idx % 5) * 0.18).toFixed(2)}s`,
      };
    });
  }, [isOtcMode, scanOtcCandles, scanLiveCandles]);

  const headerPairLabel = signal
    ? signal.name
      ? formatPairDisplay(signal.pair, signal.name)
      : formatPairDisplay(signal.pair)
    : pairDisplay || (isOtcMode ? 'AUTO OTC' : `AUTO ${activePlatform}`);

  const headerModeBadge = signal
    ? signal.market === 'otc'
      ? 'OTC'
      : 'REAL'
    : pairMarket || 'AUTO';

  const isBuy = signal?.direction === 'CALL';

  const formattedEntryPrice = useMemo(() => {
    const val =
      lockedEntryPrice ??
      signal?.entry_price ??
      otcEntryPriceRef.current ??
      (liveTick?.available ? liveTick.price : null) ??
      candles[candles.length - 1]?.close ??
      otcCandles[otcCandles.length - 1]?.close ??
      null;
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    if (isOtcMode) return val.toFixed(otcDecimals);
    const dec = inferPriceDecimals(
      candles.map((c) => c.close).concat(val),
      2
    );
    return val.toFixed(dec);
  }, [lockedEntryPrice, signal?.entry_price, liveTick, isOtcMode, otcDecimals, candles, otcCandles]);

  const goldvestConfidencePct = signal?.confidence ?? signal?.payout ?? 91;
  const goldvestRingOffset = 138.2 * (1 - Math.min(100, Math.max(0, goldvestConfidencePct)) / 100);
  const goldvestScanRingOffset = 100.5 * (1 - Math.min(100, Math.max(0, progress)) / 100);
  const goldvestActiveStage = progress < 28 ? 0 : progress < 56 ? 1 : progress < 84 ? 2 : 3;

  return createPortal(
    <div
      onTouchMove={(e) => e.preventDefault()}
      className={`fixed inset-0 z-40 pt-[56px] pb-[92px] md:pt-[70px] md:pb-[100px] backdrop-blur-md flex items-center justify-center px-3 overflow-hidden overscroll-none select-none touch-none ${
        isGoldvest ? 'bg-[#78350F]/45' : 'bg-[#0B061A]/90'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Live signal analysis for ${headerPairLabel}`}
    >
      <div
        className={`rounded-3xl p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5 animate-page-enter w-full max-w-[325px] sm:max-w-[350px] scale-[0.88] sm:scale-[0.95] origin-center overflow-hidden overscroll-none touch-none shadow-2xl ${
          isGoldvest
            ? phase === 'completed'
              ? 'bg-gradient-to-b from-[#FBF4E2]/98 via-[#F1DFB6]/97 to-[#DEC186]/96 border border-[#B88930]/55 text-[#261705] shadow-[0_26px_60px_rgba(38,23,5,0.48),0_0_32px_rgba(196,150,59,0.28),inset_0_1px_0_rgba(255,250,235,0.92)]'
              : 'bg-gradient-to-b from-[#FFFDF5]/98 via-[#FEF3C7]/96 to-[#FDE68A]/95 border border-[#D97706]/45 text-[#2A1602] shadow-[0_26px_60px_rgba(120,53,15,0.34),0_0_32px_rgba(250,204,21,0.3),inset_0_1px_0_rgba(255,255,255,0.95)]'
            : 'surface-card-highlight'
        }`}
      >
        {phase === 'analyzing' && isGoldvest && (
          <>
            {/* GOLDVEST Header: Bullion Crest + Engine Pill */}
            <div className="flex items-center justify-between gap-2 pt-0.5 px-0.5">
              <Logo size="sm" />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3C7] border border-[#D97706]/40 text-[10px] font-extrabold tracking-widest text-[#78350F] uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <Sparkles className="w-3 h-3 text-[#B45309]" />
                BULLION LIVE
              </span>
            </div>

            {/* GOLDVEST Pair Row */}
            <div className="flex items-center justify-between gap-2.5 pt-0.5 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <PairFlags pair={headerPairLabel} />
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#2A1602] truncate">
                    {headerPairLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[#FDE68A]/85 border border-[#D97706]/35 text-[10px] font-extrabold tracking-wide text-[#78350F] shrink-0">
                    {headerModeBadge}
                  </span>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-xl bg-gradient-to-br from-[#FDE047] via-[#EAB308] to-[#B45309] font-mono-tabular text-xs font-black text-[#2A1602] shrink-0 shadow-[0_4px_12px_rgba(180,83,9,0.28),inset_0_1px_0_rgba(255,255,255,0.65)]">
                {timeframe}
              </span>
            </div>

            {/* UNIQUE GOLDVEST 60 FPS EXTREME BULLION REACTOR & AI PULSE VISUALIZER */}
            <div className="gv-live-viewport rounded-2xl p-2.5 relative overflow-hidden bg-gradient-to-b from-[#231403] via-[#130A01] to-[#0A0501] border border-[#FACC15]/45">
              <div
                aria-hidden="true"
                className="gv-live-sheen pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-2xl"
              />
              <div className="relative z-20 flex items-center justify-between gap-2 mb-1.5 px-0.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-[#FDE047]" />
                  <span className="text-[10px] font-extrabold tracking-widest uppercase text-[#FEF08A]">
                    GOLDVEST AI PULSE
                  </span>
                </div>

                <span className="font-mono-tabular text-[10px] font-bold text-[#FDE68A]">
                  {isOtcMode ? 'OTC FEED' : 'REAL FEED'} · LIVE
                </span>
              </div>

              <div className="relative z-20 h-[142px] w-full overflow-hidden rounded-xl border border-[#FACC15]/20 shadow-[inset_0_0_22px_rgba(250,204,21,0.12)]">
                <GoldvestScannerVisual
                  variant="live"
                  progress={progress}
                  candles={isOtcMode ? scanOtcCandles : scanLiveCandles}
                />
              </div>
            </div>

            {/* 4-Stage Pipeline + Compact SVG Ring Gauge */}
            <div className="rounded-2xl bg-[#FFFBEB]/85 border border-[#D97706]/30 p-2.5 space-y-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              <div className="flex items-center gap-2.5">
                <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90" aria-hidden="true">
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="rgba(180,83,9,0.2)"
                      strokeWidth="3.2"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray="100.5"
                      strokeDashoffset={goldvestScanRingOffset}
                    />
                  </svg>
                  <span className="absolute font-mono-tabular text-[10px] font-black text-[#78350F]">
                    {progress}%
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#5C3406] truncate">
                    {isOtcMode ? otcStageLabel : getStageLabel(progress, mode, 'GOLDVEST')}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#FDE68A] border border-[#D97706]/25 overflow-hidden">
                    <div
                      className="h-full w-full rounded-full bg-gradient-to-r from-[#B45309] via-[#EAB308] to-[#FEF08A] origin-left will-change-transform"
                      style={{ transform: `scaleX(${progress / 100})` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {['SYNC', 'FLOW', 'CONF', 'VERDICT'].map((label, idx) => {
                  const active = idx <= goldvestActiveStage;
                  return (
                    <div
                      key={label}
                      className={`py-1 rounded-lg text-center font-mono-tabular text-[9px] font-extrabold tracking-wider border ${
                        active
                          ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-[#B45309]/40 text-[#2A1602] shadow-xs'
                          : 'bg-[#FEF3C7]/70 border-[#D97706]/20 text-[#92400E]/65'
                      }`}
                    >
                      {label}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] inline-flex items-center justify-center gap-2 shadow-[0_6px_14px_rgba(146,64,14,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" />
              <span>Cancel Analysis</span>
            </button>
          </>
        )}

        {phase === 'analyzing' && !isGoldvest && (
          <>
            {/* Card Header: Logo + B26 BOMBER */}
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <Logo size="sm" showWordmark={false} />
              <span className="font-display text-base font-extrabold tracking-tight text-[#F8F7FC] text-3d">
                B26 <span className="text-[#C084FC]">BOMBER</span>
              </span>
            </div>

            {/* Market Pair Info Row */}
            <div className="flex items-center justify-between gap-2.5 pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <PairFlags pair={headerPairLabel} />
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC] truncate">
                    {headerPairLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[#2B1D54] border border-purple-200/20 text-[10px] font-bold tracking-wide text-[#D8B4FE] shrink-0">
                    {headerModeBadge}
                  </span>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-xl bg-[#241848] border border-purple-200/20 font-mono-tabular text-xs font-bold text-[#E9D5FF] shrink-0">
                {timeframe}
              </span>
            </div>

            {/* Heartbeat Monitor Box */}
            <div
              className="surface-inset rounded-2xl p-3.5 relative overflow-hidden"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(192, 132, 252, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(192, 132, 252, 0.06) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            >
              <div className="relative z-20 flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                  <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-400">
                    MARKET HEARTBEAT
                  </span>
                </div>

                <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold text-emerald-300/90">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isOtcMode ? 'OTC' : 'QUANTEX'}</span>
                  <span aria-hidden="true">·</span>
                  <span>LIVE</span>
                </div>
              </div>

              <div className="relative h-[120px] w-full">
                {isOtcMode ? (
                  <canvas
                    ref={otcScanCanvasRef}
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full z-10 opacity-45 pointer-events-none"
                  />
                ) : (
                  <svg
                    viewBox="0 0 330 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full z-10 opacity-40 pointer-events-none"
                  >
                    {analyzingBgCandles.map((c, idx) => {
                      const color = c.bullish ? '#22c55e' : '#ef4444';
                      return (
                        <g
                          key={idx}
                          className={c.drift === 'up' ? 'candle-drift-up' : 'candle-drift-down'}
                          style={{ animationDelay: c.delay }}
                        >
                          <line
                            x1={c.x}
                            y1={c.wickTop}
                            x2={c.x}
                            y2={c.wickBottom}
                            stroke={color}
                            strokeWidth="1.4"
                            strokeLinecap="round"
                          />
                          <rect
                            x={c.x - 3.2}
                            y={c.bodyTop}
                            width="6.4"
                            height={c.bodyHeight}
                            rx="1.2"
                            fill={color}
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}

                <canvas
                  ref={canvasRef}
                  aria-label="Live market heartbeat waveform"
                  className="relative z-20 w-full h-full block"
                />
              </div>
            </div>

            {/* Status Text + Percentage + Progress Bar */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#E9D5FF] truncate">
                  {isOtcMode ? otcStageLabel : getStageLabel(progress, mode, 'QUOTEX')}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-emerald-400 shrink-0">
                  {progress}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#130C29] border border-purple-200/10 overflow-hidden">
                <div
                  className="h-full w-full rounded-full bg-gradient-to-r from-[#22C55E] via-[#34D399] to-[#C084FC] origin-left will-change-transform"
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
            </div>

            <Button
              variant="dark"
              size="md"
              onClick={onCancel}
              className="w-full touch-manipulation"
            >
              <X className="w-4 h-4 text-[#C4B5FD]" />
              <span>Cancel Analysis</span>
            </Button>
          </>
        )}

        {phase === 'no_signal' && (
          <div className="space-y-3 py-1 text-center animate-page-enter">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${
                isGoldvest
                  ? 'bg-[#FDE68A] border-[#D97706]/45 text-[#92400E]'
                  : 'bg-[#2E1F5E] border-purple-200/25 text-[#C084FC]'
              }`}
            >
              <Ban className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3
                className={`font-display text-base font-extrabold ${
                  isGoldvest ? 'text-[#2A1602]' : 'text-[#F8F7FC]'
                }`}
              >
                No Signal Available
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isGoldvest ? 'text-[#5C3406]' : 'text-[#B7AEDB]'
                }`}
              >
                {statusMessage ||
                  'No market setup met confirmation rules right now. Try again in ~30 seconds.'}
              </p>
            </div>
            {isGoldvest ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer touch-manipulation"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setRetrySeed((s) => s + 1)}
                  className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#FDE047] via-[#EAB308] to-[#B45309] text-xs font-black text-[#2A1602] shadow-[0_6px_16px_rgba(180,83,9,0.28)] cursor-pointer touch-manipulation"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                  variant="dark"
                  size="md"
                  onClick={onCancel}
                  className="w-full touch-manipulation"
                >
                  Close
                </Button>
                <Button
                  variant="purple"
                  size="md"
                  onClick={() => setRetrySeed((s) => s + 1)}
                  className="w-full touch-manipulation"
                >
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-3 py-1 text-center animate-page-enter">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${
                isGoldvest
                  ? 'bg-red-100 border-red-400/50 text-red-700'
                  : 'bg-red-500/15 border-red-400/35 text-red-400'
              }`}
            >
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3
                className={`font-display text-base font-extrabold ${
                  isGoldvest ? 'text-[#2A1602]' : 'text-[#F8F7FC]'
                }`}
              >
                Signal Request Failed
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isGoldvest ? 'text-[#991B1B]' : 'text-red-200'
                }`}
              >
                {statusMessage || 'Unable to generate a live signal from QUANTEX API.'}
              </p>
            </div>
            {isGoldvest ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer touch-manipulation"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setRetrySeed((s) => s + 1)}
                  className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#FDE047] via-[#EAB308] to-[#B45309] text-xs font-black text-[#2A1602] shadow-[0_6px_16px_rgba(180,83,9,0.28)] cursor-pointer touch-manipulation"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                  variant="dark"
                  size="md"
                  onClick={onCancel}
                  className="w-full touch-manipulation"
                >
                  Close
                </Button>
                <Button
                  variant="purple"
                  size="md"
                  onClick={() => setRetrySeed((s) => s + 1)}
                  className="w-full touch-manipulation"
                >
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === 'completed' && signal && isGoldvest && (
          /* DEDICATED SATIN CHAMPAGNE-GOLD & BRONZE SOVEREIGN TRADE TICKET */
          <div className="space-y-2.5 gv-bullion-unveil">
            {/* Satin Champagne Ticket Header */}
            <div className="px-3 py-2 rounded-2xl bg-[#FDF8EB]/92 border border-[#B88930]/40 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
              <div className="flex items-center gap-2 min-w-0">
                <PairFlags pair={headerPairLabel} />
                <span className="font-display text-sm font-extrabold text-[#261705] truncate">
                  {headerPairLabel}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#E9D29B] border border-[#B88930]/40 text-[10px] font-extrabold text-[#573808] shrink-0">
                  GOLDVEST · {headerModeBadge}
                </span>
              </div>

              <div className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#A97723] to-[#7D5411] border border-[#F2DAA0]/50 flex items-center gap-1.5 shrink-0 shadow-sm">
                <span className="text-[10px] font-black tracking-wider text-[#FFF8E7]">
                  {signal.status === 'settled' && signal.result ? signal.result : 'ACTIVE'}
                </span>
              </div>
            </div>

            {/* Hero Split: Distinct Bullish Ascent (CALL) vs Bearish Descent (PUT) Plate + Radial Gauge */}
            <div className="gv-direction-rise grid grid-cols-[1fr_auto] gap-2">
              {isBuy ? (
                /* BULLISH SOVEREIGN ASCENT PLATE (CALL) */
                <div className="rounded-2xl p-2.5 border border-[#D4AC54]/65 relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#0A3529] via-[#0F4A39] to-[#06241B] text-[#FBF5E4] shadow-[0_12px_26px_rgba(6,36,27,0.4),inset_0_1px_0_rgba(242,218,160,0.3)]">
                  <div
                    aria-hidden="true"
                    className="gv-foil-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F2DAA0]/18 to-transparent"
                  />
                  {/* Ascending Stepped Geometric Accent */}
                  <svg
                    viewBox="0 0 80 48"
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1 bottom-0.5 w-20 h-12 opacity-20"
                  >
                    <path
                      d="M6 42 L24 42 L24 30 L42 30 L42 18 L60 18 L60 8 L74 8"
                      fill="none"
                      stroke="#F2DAA0"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M66 4 L74 8 L66 12"
                      fill="none"
                      stroke="#F2DAA0"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#E6CA85]">
                      <ShieldCheck className="w-3 h-3 text-[#E6CA85]" />
                      LONG · CALL ENTRY
                    </span>
                    <span className="font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#041913]/65 border border-[#D4AC54]/35 text-[#F7ECD0]">
                      {formattedEntryPrice ?? 'LIVE'}
                    </span>
                  </div>

                  <div className="relative z-10 flex items-center gap-2.5 mt-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D4AC54]/30 to-[#8F6319]/25 border border-[#E6CA85]/55 flex items-center justify-center text-[#F2DAA0] shrink-0">
                      <TrendingUp className="w-4.5 h-4.5 stroke-[2.8]" />
                    </div>
                    <span className="font-display text-2xl font-black tracking-tight leading-none text-[#FFF8E7]">
                      BUY · CALL
                    </span>
                  </div>
                </div>
              ) : (
                /* BEARISH SOVEREIGN DESCENT PLATE (PUT) */
                <div className="rounded-2xl p-2.5 border border-[#D49454]/65 relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#44111B] via-[#591522] to-[#2D0910] text-[#FBF5E4] shadow-[0_12px_26px_rgba(45,9,16,0.42),inset_0_1px_0_rgba(242,218,160,0.28)]">
                  <div
                    aria-hidden="true"
                    className="gv-foil-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F2DAA0]/16 to-transparent"
                  />
                  {/* Descending Cascade Geometric Accent */}
                  <svg
                    viewBox="0 0 80 48"
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1 bottom-0.5 w-20 h-12 opacity-20"
                  >
                    <path
                      d="M6 8 L24 8 L24 18 L42 18 L42 30 L60 30 L60 40 L74 40"
                      fill="none"
                      stroke="#F2C89B"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M66 36 L74 40 L66 44"
                      fill="none"
                      stroke="#F2C89B"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#F2C89B]">
                      <ShieldCheck className="w-3 h-3 text-[#F2C89B]" />
                      SHORT · PUT ENTRY
                    </span>
                    <span className="font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#1E050A]/65 border border-[#D49454]/35 text-[#F7ECD0]">
                      {formattedEntryPrice ?? 'LIVE'}
                    </span>
                  </div>

                  <div className="relative z-10 flex items-center gap-2.5 mt-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D49454]/30 to-[#783A22]/30 border border-[#F2C89B]/55 flex items-center justify-center text-[#F2C89B] shrink-0">
                      <TrendingDown className="w-4.5 h-4.5 stroke-[2.8]" />
                    </div>
                    <span className="font-display text-2xl font-black tracking-tight leading-none text-[#FFF8E7]">
                      SELL · PUT
                    </span>
                  </div>
                </div>
              )}

              {/* Satin Champagne Radial Confidence / Payout Gauge */}
              <div className="w-[82px] rounded-2xl bg-[#FDF8EB]/92 border border-[#B88930]/40 p-2 flex flex-col items-center justify-center shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="relative w-12 h-12 flex items-center justify-center">
                  <svg viewBox="0 0 54 54" className="w-12 h-12 -rotate-90" aria-hidden="true">
                    <circle
                      cx="27"
                      cy="27"
                      r="22"
                      fill="none"
                      stroke="rgba(143,99,25,0.2)"
                      strokeWidth="4"
                    />
                    <circle
                      cx="27"
                      cy="27"
                      r="22"
                      fill="none"
                      stroke="#9A6D1C"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="138.2"
                      strokeDashoffset={goldvestRingOffset}
                    />
                  </svg>
                  <span className="absolute font-mono-tabular text-[11px] font-black text-[#261705]">
                    {goldvestConfidencePct}%
                  </span>
                </div>
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#573808] mt-0.5">
                  {signal.confidence != null ? 'Accuracy' : 'Payout'}
                </span>
              </div>
            </div>

            {/* 3-Column Execution Schedule Ledger */}
            <div className="gv-reveal-item-2 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-2.5 py-2 text-center shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#6B460B]">
                  Timeframe
                </div>
                <div className="font-mono-tabular text-xs font-black text-[#261705] mt-0.5">
                  {(signal.timeframe || timeframe).toUpperCase()}
                </div>
              </div>

              <div className="rounded-xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-2.5 py-2 text-center shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#6B460B]">
                  Entry UTC+6
                </div>
                <div className="font-mono-tabular text-xs font-black text-[#261705] mt-0.5">
                  {formatDhakaTime(signal.entry_at)}
                </div>
              </div>

              <div className="rounded-xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-2.5 py-2 text-center shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#6B460B]">
                  Expiry UTC+6
                </div>
                <div className="font-mono-tabular text-xs font-black text-[#261705] mt-0.5">
                  {formatDhakaTime(signal.expiry_at)}
                </div>
              </div>
            </div>

            {/* Deep Espresso-Bronze Live Candlestick Viewport */}
            <div
              className="gv-reveal-item-2 rounded-2xl bg-[#1D1204] border border-[#B88930]/45 p-2 relative overflow-hidden shadow-[inset_0_2px_12px_rgba(10,5,0,0.75)]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(226, 185, 87, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(226, 185, 87, 0.06) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              <div className="relative w-full h-[118px] flex items-center justify-center">
                {isOtcMode ? (
                  <canvas
                    ref={otcChartCanvasRef}
                    aria-label="GOLDVEST OTC candlestick chart"
                    className="w-full h-full block"
                  />
                ) : candles.length > 0 ? (
                  <canvas
                    ref={goldvestRealChartCanvasRef}
                    aria-label="GOLDVEST live candlestick chart"
                    className="w-full h-full block"
                  />
                ) : (
                  <span className="text-[10px] text-[#E6CA85] text-center px-3">
                    {candleNotice || 'Loading live candlestick chart...'}
                  </span>
                )}
              </div>
            </div>

            {/* Summary Ledger + Brushed Antique-Bronze Action CTA */}
            <div className="gv-reveal-item-3 rounded-xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-3 py-2 flex items-center gap-2.5 shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#A97723] to-[#7D5411] border border-[#F2DAA0]/45 flex items-center justify-center text-[#FFF8E7] shrink-0">
                <BarChart2 className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#261705]">
                  {signal.status === 'settled' && signal.result
                    ? `Result: ${signal.result}${signal.mtg_level ? ` (MTG ${signal.mtg_level})` : ''}`
                    : 'GOLDVEST Analysis Summary'}
                </div>
                <div className="text-[10px] font-medium text-[#5C3A0B] truncate">
                  {signal.strategy || (isOtcMode ? 'GOLDVEST OTC Alpha' : 'GOLDVEST Live Feed')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="gv-reveal-item-3 w-full rounded-full py-2.5 px-5 bg-gradient-to-r from-[#8F6319] via-[#B48126] to-[#714B0D] text-[#FFF8E7] border border-[#F2DAA0]/55 font-display text-sm font-black inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(62,38,8,0.42),inset_0_1px_0_rgba(255,245,215,0.4)] hover:brightness-110 cursor-pointer touch-manipulation"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>CONFIRM &amp; CLOSE</span>
            </button>
          </div>
        )}

        {phase === 'completed' && signal && !isGoldvest && (
          /* LIVE SIGNAL RESULT UI */
          <div className="space-y-2 sm:space-y-2.5 animate-page-enter">
            {/* Top Bar: Flags + Pair + OTC/REAL + Live badge */}
            <div className="surface-inset px-3 py-2 rounded-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PairFlags pair={headerPairLabel} />
                <span className="font-display text-sm font-extrabold text-[#F8F7FC] truncate">
                  {headerPairLabel}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#2B1D54] border border-purple-200/20 text-[10px] font-bold text-[#D8B4FE]">
                  {headerModeBadge}
                </span>
              </div>

              <div className="px-2.5 py-0.5 rounded-full bg-[#0D1E14] border border-emerald-400/40 flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[10px] font-bold tracking-wide text-emerald-300">
                  {signal.status === 'settled' && signal.result ? signal.result : 'LIVE'}
                </span>
              </div>
            </div>

            {/* Title & BUY / SELL Action Banner */}
            <div className="text-center space-y-1.5">
              <div className="flex items-center justify-center gap-2">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    isBuy
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-400'
                      : 'bg-red-500/20 border-red-400/40 text-red-400'
                  }`}
                >
                  {isBuy ? (
                    <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                  )}
                </div>
                <span className="font-display text-[11px] font-bold tracking-widest uppercase text-[#B7AEDB]">
                  SIGNAL RESULT · {signal.direction}
                </span>
              </div>

              <div className="relative flex items-center justify-center">
                <span
                  className={`absolute left-3 font-extrabold text-base animate-pulse ${
                    isBuy ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  ‹‹
                </span>
                <div
                  className={`w-full max-w-[240px] py-2.5 px-5 rounded-2xl border flex items-center justify-center gap-2.5 text-white ${
                    isBuy
                      ? isGoldvest
                        ? 'bg-emerald-600 border-emerald-400 shadow-[0_4px_16px_rgba(16,185,129,0.45)]'
                        : 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600 border-emerald-300 shadow-[0_4px_20px_rgba(34,197,94,0.5)]'
                      : isGoldvest
                        ? 'bg-red-600 border-red-400 shadow-[0_4px_16px_rgba(239,68,68,0.45)]'
                        : 'bg-gradient-to-r from-red-600 via-red-500 to-red-600 border-red-300 shadow-[0_4px_20px_rgba(239,68,68,0.5)]'
                  }`}
                >
                  {isBuy ? (
                    <TrendingUp className="w-5 h-5 stroke-[2.8]" />
                  ) : (
                    <TrendingDown className="w-5 h-5 stroke-[2.8]" />
                  )}
                  <span className="font-display text-xl sm:text-2xl font-extrabold tracking-wider text-3d">
                    {isBuy ? 'BUY' : 'SELL'}
                  </span>
                </div>
                <span
                  className={`absolute right-3 font-extrabold text-base animate-pulse ${
                    isBuy ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  ››
                </span>
              </div>
            </div>

            {/* Two Side-by-Side Stat Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="surface-inset rounded-2xl p-2.5 flex items-center justify-between gap-2">
                <div className="w-7 h-7 rounded-xl bg-[#2E1F5E] border border-purple-200/25 flex items-center justify-center text-[#C084FC] shrink-0">
                  <Target className="w-3.5 h-3.5" />
                </div>
                <div className="text-right min-w-0">
                  <div className="text-[10px] text-[#B7AEDB] font-medium">
                    {signal.confidence != null ? 'Confidence' : 'Payout'}
                  </div>
                  <div className="font-mono-tabular text-xs sm:text-sm font-extrabold text-emerald-400">
                    {signal.confidence != null
                      ? `${signal.confidence}%`
                      : signal.payout != null
                        ? `${signal.payout}%`
                        : '—'}
                  </div>
                </div>
              </div>

              <div className="surface-inset rounded-2xl p-2.5 flex items-center justify-between gap-2">
                <div className="w-7 h-7 rounded-xl bg-[#2E1F5E] border border-purple-200/25 flex items-center justify-center text-[#C084FC] shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <div className="text-right min-w-0">
                  <div className="text-[10px] text-[#B7AEDB] font-medium">Timeframe</div>
                  <div className="font-mono-tabular text-xs sm:text-sm font-extrabold text-[#F8F7FC]">
                    {(signal.timeframe || timeframe).toLowerCase()}
                  </div>
                </div>
              </div>
            </div>

            {/* Entry Time & Entry Price Synced Row */}
            <div className="surface-inset rounded-2xl px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] text-[#B7AEDB]">
                  <Calendar className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                  <span className="font-medium">Entry → Expiry</span>
                </div>
                <span className="font-mono-tabular text-[11px] font-bold text-[#F8F7FC]">
                  {formatDhakaTime(signal.entry_at)} → {formatDhakaTime(signal.expiry_at)}
                </span>
              </div>

              {formattedEntryPrice !== null && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9B8FC7]">
                    Entry Price
                  </span>
                  <span
                    className={`font-mono-tabular text-xs font-extrabold ${
                      isBuy ? 'text-[#94f024]' : 'text-[#fb3c5c]'
                    }`}
                  >
                    {formattedEntryPrice}
                  </span>
                </div>
              )}
            </div>

            {/* Live Candlestick Chart Box */}
            <div
              className="surface-inset rounded-2xl p-2 relative overflow-hidden"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(192, 132, 252, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(192, 132, 252, 0.05) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              <div
                className={`relative w-full flex items-center justify-center ${
                  isOtcMode ? 'h-[124px]' : 'h-[76px] sm:h-[82px]'
                }`}
              >
                {isOtcMode ? (
                  <canvas
                    ref={otcChartCanvasRef}
                    aria-label="Live OTC candlestick chart"
                    className="w-full h-full block"
                  />
                ) : svgChartData.items.length > 0 ? (
                  <svg
                    viewBox="0 0 330 85"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full"
                  >
                    {svgChartData.entryY !== null && (
                      <g>
                        <line
                          x1="6"
                          y1={svgChartData.entryY}
                          x2="324"
                          y2={svgChartData.entryY}
                          stroke={isBuy ? '#94f024' : '#fb3c5c'}
                          strokeWidth="1.4"
                          strokeDasharray="4 4"
                        />
                        {formattedEntryPrice && (
                          <g
                            transform={`translate(6, ${Math.max(
                              2,
                              Math.min(68, svgChartData.entryY - 8)
                            )})`}
                          >
                            <rect
                              width={Math.max(68, Math.ceil(formattedEntryPrice.length * 5.2 + 36))}
                              height="14"
                              rx="3"
                              fill={isBuy ? 'rgba(148,240,36,0.22)' : 'rgba(251,60,92,0.22)'}
                              stroke={isBuy ? '#94f024' : '#fb3c5c'}
                              strokeWidth="0.9"
                            />
                            <text
                              x="4"
                              y="10"
                              fill="#ffffff"
                              fontSize="8"
                              fontWeight="700"
                              fontFamily="monospace"
                            >
                              {`ENTRY ${formattedEntryPrice}`}
                            </text>
                          </g>
                        )}
                      </g>
                    )}

                    {svgChartData.items.map((c, i) => {
                      const col = c.bullish ? '#22c55e' : '#ef4444';
                      return (
                        <g key={i}>
                          <line
                            x1={c.x}
                            y1={c.wickTop}
                            x2={c.x}
                            y2={c.wickBottom}
                            stroke={col}
                            strokeWidth="1.2"
                            strokeLinecap="round"
                          />
                          <rect
                            x={c.x - 4}
                            y={c.bodyTop}
                            width="8"
                            height={c.bodyHeight}
                            rx="1.2"
                            fill={col}
                          />
                        </g>
                      );
                    })}
                  </svg>
                ) : (
                  <span className="text-[10px] text-[#9D93C8] text-center px-3">
                    {candleNotice || 'Live candles unavailable for this pair right now.'}
                  </span>
                )}

                {!isOtcMode && liveTick?.available && (
                  <span className="absolute top-1 right-1.5 px-1.5 py-0.5 rounded bg-[#150D2D]/90 border border-purple-200/20 font-mono-tabular text-[9px] font-bold text-emerald-300">
                    {liveTick.price}
                  </span>
                )}
              </div>
            </div>

            {/* Analysis Complete / Live Settlement Status Bar */}
            <div className="surface-inset rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-[#2E1F5E] border border-purple-200/25 flex items-center justify-center text-[#C084FC] shrink-0">
                <BarChart2 className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8F7FC]">
                  {signal.status === 'settled' && signal.result
                    ? `Result: ${signal.result}${signal.mtg_level ? ` (MTG ${signal.mtg_level})` : ''}`
                    : `Status: ${signal.status.toUpperCase()}`}
                </div>
                <div className="text-[11px] text-[#B7AEDB] truncate">
                  {signal.payout != null && signal.payout > 0 ? `Payout ${signal.payout}% · ` : ''}
                  {signal.strategy ? `Strategy: ${signal.strategy}` : isOtcMode ? 'OTC Live Engine' : 'QUOTEX Live Feed'}
                </div>
              </div>
            </div>

            {/* Bottom OK Button */}
            <button
              type="button"
              onClick={onCancel}
              className="morph-btn morph-primary w-full rounded-full py-2 pl-5 pr-2 flex items-center justify-between gap-2 font-display text-sm sm:text-base font-bold cursor-pointer touch-manipulation"
            >
              <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
                <span>OK</span>
              </span>
              <span className="morph-orb w-8 h-8" aria-hidden="true">
                <ArrowRight className="morph-arrow w-4 h-4 text-white" />
              </span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
