import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  Ban,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { PairFlags } from './CurrencyFlags';
import { Button } from './Button';
import { GoldvestScannerVisual } from './GoldvestScannerVisual';
import {
  quantexService,
  QuantexApiError,
  QuantexCandle,
  QuantexFutureJob,
  QuantexFutureSignalItem,
  QuantexTick,
  formatPairDisplay,
} from '../services/quantexService';
import {
  applyLiveTick,
  attachOtcWebSocket,
  createOtcCandleSeries,
  drawOtcChart,
  generateOtcFutureJob,
  inferOtcDecimals,
  OtcCandle,
  quantexCandlesToOtc,
} from '../services/otcMarketEngine';
import {
  findOtcAssetMeta,
  getOtcCatalogAssets,
  MarketCatalogItem,
} from '../data/marketPairs';
import {
  AiSignalConfluenceResult,
  generateRealFutureJobFromQuantexData,
  requestAiSignalConfluence,
} from '../services/quantexMarketAnalyzer';
import {
  fetchLiveCandlesSmart,
  fetchLiveTicksSmart,
  inferPriceDecimals,
} from '../services/goldvestMarketService';
import { useTheme } from '../context/ThemeContext';
import { usePlatform } from '../context/PlatformContext';
import type { TradingPlatform } from '../types';

export interface FutureRequestConfig {
  mode: 'otc' | 'live';
  pairSymbol: string | null; // null = all open pairs
  pairDisplay: string;
  start: string;
  end: string;
  direction: 'both' | 'call' | 'put';
  level: 'high' | 'medium';
  filter: 'non' | 'mtg1' | 'mtg2';
  system: 'new' | 'ml';
  strategy: '' | 'turbo' | 'shadow' | 'phantom' | 'hunter';
  timeframe: 1 | 2 | 3 | 5 | 15;
  expiryMinutes?: 1 | 2 | 3 | 5 | 15;
  platform?: TradingPlatform;
}

interface FutureAnalysisCardProps {
  config: FutureRequestConfig;
  runKey?: number;
  onCancel: () => void;
  onNewSignal?: () => void;
  onJobDoneWithSignals?: (job: QuantexFutureJob) => void;
}

interface ChartCandle {
  x: number;
  wickTop: number;
  wickBottom: number;
  bodyTop: number;
  bodyHeight: number;
  bullish: boolean;
}

const SCAN_CANDLES: ChartCandle[] = [
  { x: 22, wickTop: 24, wickBottom: 76, bodyTop: 34, bodyHeight: 24, bullish: true },
  { x: 44, wickTop: 32, wickBottom: 82, bodyTop: 42, bodyHeight: 22, bullish: false },
  { x: 66, wickTop: 18, wickBottom: 70, bodyTop: 26, bodyHeight: 28, bullish: true },
  { x: 88, wickTop: 28, wickBottom: 78, bodyTop: 38, bodyHeight: 20, bullish: false },
  { x: 110, wickTop: 15, wickBottom: 68, bodyTop: 22, bodyHeight: 30, bullish: true },
  { x: 132, wickTop: 35, wickBottom: 85, bodyTop: 45, bodyHeight: 20, bullish: false },
  { x: 154, wickTop: 20, wickBottom: 72, bodyTop: 30, bodyHeight: 26, bullish: true },
  { x: 176, wickTop: 25, wickBottom: 75, bodyTop: 35, bodyHeight: 22, bullish: true },
  { x: 198, wickTop: 30, wickBottom: 80, bodyTop: 40, bodyHeight: 24, bullish: false },
  { x: 220, wickTop: 16, wickBottom: 66, bodyTop: 24, bodyHeight: 28, bullish: true },
  { x: 242, wickTop: 22, wickBottom: 74, bodyTop: 32, bodyHeight: 24, bullish: true },
  { x: 264, wickTop: 38, wickBottom: 88, bodyTop: 48, bodyHeight: 20, bullish: false },
  { x: 286, wickTop: 18, wickBottom: 70, bodyTop: 26, bodyHeight: 30, bullish: true },
  { x: 308, wickTop: 26, wickBottom: 76, bodyTop: 36, bodyHeight: 22, bullish: false },
];

const DIAL_TICK_COUNT = 52;

function addMinutesHHMM(hhmm: string, deltaMin: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const total = (Number(m[1]) * 60 + Number(m[2]) + deltaMin) % 1440;
  const wrapped = (total + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const FutureAnalysisCard: React.FC<FutureAnalysisCardProps> = ({
  config,
  runKey = 0,
  onCancel,
  onNewSignal,
  onJobDoneWithSignals,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [jobStatus, setJobStatus] = useState<'submitting' | 'queued' | 'running' | 'done' | 'failed'>('submitting');
  const [phase, setPhase] = useState<'scanning' | 'completed' | 'empty' | 'error'>('scanning');
  const [jobResult, setJobResult] = useState<QuantexFutureJob | null>(null);
  const [activeSigIdx, setActiveSigIdx] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [copied, setCopied] = useState(false);
  const [otcChartCandles, setOtcChartCandles] = useState<OtcCandle[]>([]);
  const [otcDecimals, setOtcDecimals] = useState<number>(5);
  const [liveChartCandles, setLiveChartCandles] = useState<QuantexCandle[]>([]);
  const [liveTickPrice, setLiveTickPrice] = useState<number | null>(null);
  const [lockedEntryPrice, setLockedEntryPrice] = useState<number | null>(null);
  const [liveChartNotice, setLiveChartNotice] = useState<string | null>(null);
  const [scanOtcCandles, setScanOtcCandles] = useState<OtcCandle[]>([]);
  const [scanLiveCandles, setScanLiveCandles] = useState<QuantexCandle[]>([]);

  const { theme } = useTheme();
  const { platform: ctxPlatform } = usePlatform();
  const activePlatform: TradingPlatform = config.platform ?? ctxPlatform ?? 'QUOTEX';
  const isGoldvest = activePlatform === 'GOLDVEST';
  const otcScanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const otcChartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const goldvestRealChartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const otcEntryPriceRef = useRef<number | null>(null);
  const scanOtcCandlesRef = useRef<OtcCandle[]>([]);
  const isLiveQuantexOtcRef = useRef(false);
  const liveOtcQuantexSymRef = useRef<string>('');
  const liveOtcRawCandlesRef = useRef<QuantexCandle[]>([]);
  const liveOtcDecimalsRef = useRef<number>(5);
  const reticleTrackRef = useRef<HTMLDivElement | null>(null);
  const onJobDoneRef = useRef(onJobDoneWithSignals);
  onJobDoneRef.current = onJobDoneWithSignals;
  const jobStatusRef = useRef(jobStatus);
  jobStatusRef.current = jobStatus;

  const steps =
    config.mode === 'otc'
      ? [
          { title: 'STEP 01', subtitle: 'Activating OTC Scanner', status: 'ACTIVATING OTC SCANNER' },
          { title: 'STEP 02', subtitle: 'Scanning OTC Price Action', status: 'SCANNING OTC PRICE ACTION' },
          { title: 'STEP 03', subtitle: 'Evaluating Structure & Levels', status: 'EVALUATING STRUCTURE & LEVELS' },
          { title: 'STEP 04', subtitle: 'Preparing Terminal Result', status: 'PREPARING TERMINAL RESULT' },
        ]
      : [
          { title: 'STEP 01', subtitle: 'Submitting Future Job', status: 'SUBMITTING QUANTEX FUTURE JOB' },
          { title: 'STEP 02', subtitle: 'Queued in Engine', status: 'WAITING IN QUANTEX QUEUE (UTC+6)' },
          { title: 'STEP 03', subtitle: 'Scanning Market Structure', status: 'SCANNING QUOTEX CANDLES & LEVELS' },
          { title: 'STEP 04', subtitle: 'Finalizing Future Signals', status: 'COMPILING FUTURE SIGNAL LIST' },
        ];

  // Lock background screen scroll & touch dragging while Future Signal card is active
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Real POST /v1/future + GET /v1/jobs/{id} polling tied honestly to job state
  useEffect(() => {
    let cancelled = false;
    setPhase('scanning');
    setJobStatus('submitting');
    setProgress(4);
    setStepIndex(0);
    setElapsedSec(0);
    setJobResult(null);
    setActiveSigIdx(0);
    setErrorMessage(null);
    setShowMore(false);
    setCopied(false);
    setScanOtcCandles([]);
    scanOtcCandlesRef.current = [];
    setLockedEntryPrice(null);
    otcEntryPriceRef.current = null;
    setScanLiveCandles([]);
    isLiveQuantexOtcRef.current = false;
    liveOtcQuantexSymRef.current = '';
    liveOtcRawCandlesRef.current = [];

    const EXACT_GEN_MS = 8000;

    if (config.mode === 'otc') {
      const targetOtcSym =
        config.pairSymbol || (isGoldvest ? 'GOLD OTC' : 'EUR/USD OTC');
      const otcMeta: MarketCatalogItem = findOtcAssetMeta(targetOtcSym);
      liveOtcDecimalsRef.current = otcMeta.decimals;
      setOtcDecimals(otcMeta.decimals);

      let scanTickInterval: ReturnType<typeof setInterval> | null = null;
      let simFallbackInterval: ReturnType<typeof setInterval> | null = null;

      const startSimFallback = () => {
        if (cancelled) return;
        isLiveQuantexOtcRef.current = false;
        const initialScan = createOtcCandleSeries(otcMeta.basePrice, otcMeta.decimals, 32);
        scanOtcCandlesRef.current = initialScan;
        setScanOtcCandles(initialScan);

        let scanStep = 0;
        simFallbackInterval = setInterval(() => {
          if (cancelled) return;
          scanStep += 1;
          setScanOtcCandles((prev) => {
            const updated = applyLiveTick(prev, otcMeta.decimals, scanStep % 4 === 0);
            scanOtcCandlesRef.current = updated;
            return updated;
          });
        }, 750);
      };

      const mergeTickIntoRaw = (tick: QuantexTick) => {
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
            if (next.length > 50) next.shift();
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

      let aiConfluenceTimer: ReturnType<typeof setTimeout> | null = null;
      let aiConfluencePromise: Promise<AiSignalConfluenceResult | null> | null = null;
      const otcCandlesByPair: Record<string, OtcCandle[]> = {};

      (async () => {
        try {
          const qxSym = otcMeta.quantexSymbol;
          const allOtcAssets = getOtcCatalogAssets();
          const goldOtcPriority = new Set(['GOLD OTC', 'SILVER OTC', 'CRUDE OIL OTC', 'EUR/USD OTC', 'BTC/USD OTC']);
          const orderedExtraAssets = isGoldvest
            ? [...allOtcAssets].sort((a, b) => Number(goldOtcPriority.has(b.symbol)) - Number(goldOtcPriority.has(a.symbol)))
            : allOtcAssets;
          const extraAssets = config.pairSymbol
            ? []
            : orderedExtraAssets
                .filter((a) => a.symbol !== otcMeta.symbol)
                .slice(0, 5);

          const [cResp, tResp] = await Promise.all([
            fetchLiveCandlesSmart({
              pair: qxSym,
              tf: `M${config.timeframe}`,
              limit: 55,
              platform: activePlatform,
            }),
            fetchLiveTicksSmart({
              pairs: [qxSym],
              platform: activePlatform,
            }).catch(() => ({ broker: isGoldvest ? 'goldvest' : 'quotex', server_time: '', ticks: [] as QuantexTick[] })),
            ...extraAssets.map((a) =>
              fetchLiveCandlesSmart({
                pair: a.quantexSymbol,
                tf: `M${config.timeframe}`,
                limit: 50,
                platform: activePlatform,
              })
                .then((res) => {
                  if (!cancelled && Array.isArray(res?.candles) && res.candles.length >= 6) {
                    otcCandlesByPair[a.symbol] = quantexCandlesToOtc(res.candles);
                  }
                })
                .catch(() => undefined)
            ),
          ]);
          if (cancelled) return;

          const rawCandles = Array.isArray(cResp?.candles) ? cResp.candles : [];
          if (rawCandles.length === 0) {
            startSimFallback();
            return;
          }

          const foundTick =
            tResp?.ticks?.find(
              (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
            ) ?? null;

          const allPrices = rawCandles.flatMap((c) => [c.open, c.high, c.low, c.close]);
          if (foundTick?.available) allPrices.push(foundTick.price);
          const inferredDec = isGoldvest
            ? inferPriceDecimals(allPrices, otcMeta.decimals)
            : inferOtcDecimals(allPrices, otcMeta.decimals);

          isLiveQuantexOtcRef.current = true;
          liveOtcQuantexSymRef.current = qxSym;
          liveOtcRawCandlesRef.current = rawCandles;
          liveOtcDecimalsRef.current = inferredDec;

          if (foundTick) mergeTickIntoRaw(foundTick);
          const otcSeries = quantexCandlesToOtc(liveOtcRawCandlesRef.current, foundTick);
          scanOtcCandlesRef.current = otcSeries;
          otcCandlesByPair[otcMeta.symbol] = otcSeries;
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
              mergeTickIntoRaw(tick);
              const updated = quantexCandlesToOtc(liveOtcRawCandlesRef.current, tick);
              const nextDec = isGoldvest
                ? inferPriceDecimals([tick.price], liveOtcDecimalsRef.current)
                : inferOtcDecimals([tick.price], liveOtcDecimalsRef.current);
              liveOtcDecimalsRef.current = nextDec;
              setOtcDecimals(nextDec);
              scanOtcCandlesRef.current = updated;
              otcCandlesByPair[otcMeta.symbol] = updated;
              setScanOtcCandles(updated);
            } catch {
              // Non-fatal background tick error during OTC scan
            }
          }, 1200);
        } catch {
          startSimFallback();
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
            pair: otcMeta.symbol,
            market: 'otc',
            timeframe: `M${config.timeframe}`,
            strategy: config.strategy || undefined,
            platform: activePlatform,
            candles: sourceCandles,
            timeoutMs: 4900,
          });
        }
      }, 3000);

      const startedAt = performance.now();
      let rafId = 0;
      const tickOtc = (now: number) => {
        if (cancelled) return;
        const elapsed = Math.max(0, now - startedAt);
        const ratio = Math.min(1, elapsed / EXACT_GEN_MS);
        const pct = Math.min(99, Math.round(ratio * 100));
        if (reticleTrackRef.current) {
          reticleTrackRef.current.style.transform = `translate3d(${(-35 + ratio * 70).toFixed(2)}%, 0, 0)`;
        }
        setElapsedSec(Math.min(8, Math.floor(elapsed / 1000)));
        setProgress((prev) => Math.max(prev, pct));
        const idx = Math.max(0, Math.min(3, Math.floor(elapsed / 2000)));
        setStepIndex(idx);
        setJobStatus(idx >= 2 ? 'running' : 'queued');
        if (ratio < 1) {
          rafId = requestAnimationFrame(tickOtc);
        }
      };
      rafId = requestAnimationFrame(tickOtc);

      const exactTimer = setTimeout(async () => {
        if (cancelled) return;
        cancelAnimationFrame(rafId);
        if (scanTickInterval) clearInterval(scanTickInterval);
        if (simFallbackInterval) clearInterval(simFallbackInterval);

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
        const otcJob = generateOtcFutureJob({
          pairSymbol: config.pairSymbol,
          start: config.start,
          end: config.end,
          direction: config.direction,
          level: config.level,
          filter: config.filter,
          timeframe: config.timeframe,
          platform: activePlatform,
          candlesByPair: otcCandlesByPair,
          aiPrimaryVerdict: aiVerdict
            ? { pair: otcMeta.symbol, direction: aiVerdict.direction }
            : null,
        });
        setStepIndex(3);
        setJobStatus('done');
        setElapsedSec(8);
        setProgress(100);
        setJobResult(otcJob);
        const signals = otcJob.result?.signals || [];
        if (signals.length === 0) {
          setErrorMessage(
            `No OTC future signals matched ${config.pairDisplay} between ${config.start} and ${config.end} (UTC+6).`
          );
          setPhase('empty');
        } else {
          setPhase('completed');
          onJobDoneRef.current?.(otcJob);
        }
      }, EXACT_GEN_MS);

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        if (aiConfluenceTimer) clearTimeout(aiConfluenceTimer);
        if (scanTickInterval) clearInterval(scanTickInterval);
        if (simFallbackInterval) clearInterval(simFallbackInterval);
        clearTimeout(exactTimer);
      };
    }

    const startedAt = performance.now();
    let completionTimer: ReturnType<typeof setTimeout> | null = null;
    let scanTickTimer: ReturnType<typeof setInterval> | null = null;
    let liveJobDone = false;
    let rafId = 0;

    const tickLive = (now: number) => {
      if (cancelled || liveJobDone) return;
      const elapsed = Math.max(0, now - startedAt);
      const ratio = Math.min(1, elapsed / EXACT_GEN_MS);
      const reticlePct = ratio * 0.94;
      if (reticleTrackRef.current) {
        reticleTrackRef.current.style.transform = `translate3d(${(-35 + reticlePct * 70).toFixed(2)}%, 0, 0)`;
      }
      setElapsedSec(Math.floor(elapsed / 1000));
      const targetPct = Math.min(94, Math.round(ratio * 94));
      setProgress((prev) => Math.max(prev, targetPct));
      setStepIndex(Math.max(0, Math.min(2, Math.floor(elapsed / 2500))));
      rafId = requestAnimationFrame(tickLive);
    };
    rafId = requestAnimationFrame(tickLive);

    // Immediately load selected Live market candles for the scanning chart box
    (async () => {
      try {
        let targetLivePair = config.pairSymbol || '';
        if (!targetLivePair) {
          if (isGoldvest) {
            targetLivePair = 'XAUUSD';
          } else {
            const openPairs = await quantexService.getPairs('quotex', 'live', true).catch(() => []);
            if (cancelled) return;
            targetLivePair = openPairs[0]?.symbol || 'EURUSD';
          }
        }
        const cResp = await fetchLiveCandlesSmart({
          pair: targetLivePair,
          tf: `M${config.timeframe}`,
          limit: 24,
          platform: activePlatform,
        });
        if (cancelled) return;
        if (Array.isArray(cResp?.candles) && cResp.candles.length > 0) {
          setScanLiveCandles(cResp.candles);
        }

        scanTickTimer = setInterval(async () => {
          if (cancelled || !targetLivePair) return;
          try {
            const tRes = await fetchLiveTicksSmart({
              pairs: [targetLivePair],
              platform: activePlatform,
            });
            const found = tRes.ticks?.find(
              (t) => t.symbol.toUpperCase() === targetLivePair.toUpperCase() && t.available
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
            // Non-fatal background tick error during scan
          }
        }, 1500);
      } catch {
        // Keep fallback scanning candles silently if live candles fail
      }
    })();

    (async () => {
      try {
        let currentJob: QuantexFutureJob;

        if (isGoldvest) {
          setJobStatus('running');
          currentJob = await generateRealFutureJobFromQuantexData({
            pairSymbol: config.pairSymbol,
            start: config.start,
            end: config.end,
            direction: config.direction,
            level: config.level,
            filter: config.filter,
            timeframe: config.timeframe,
            platform: activePlatform,
          });
        } else {
          try {
            const createdJob = await quantexService.createFutureJob({
              broker: 'quotex',
              mode: config.mode,
              start: config.start,
              end: config.end,
              timezone: 6, // Bangladesh UTC+6
              pairs: config.pairSymbol ? [config.pairSymbol] : [],
              ...(config.strategy
                ? {
                    system: config.system,
                    strategy: config.strategy,
                    timeframe: ([1, 2, 3, 5].includes(config.timeframe) ? config.timeframe : 1) as 1 | 2 | 3 | 5,
                  }
                : {
                    filter: config.filter,
                    direction: config.direction,
                    level: config.level,
                  }),
            });

            if (cancelled) return;

            currentJob = createdJob;
            setJobStatus(currentJob.status);

            const maxPolls = 35;
            for (let attempt = 0; attempt < maxPolls; attempt++) {
              if (cancelled) return;
              if (currentJob.status === 'done' || currentJob.status === 'failed') {
                break;
              }
              await new Promise((r) => setTimeout(r, 1800));
              if (cancelled) return;

              currentJob = await quantexService.getFutureJob(createdJob.id);
              if (cancelled) return;

              setJobStatus(currentJob.status);
            }
          } catch (futErr) {
            const isPlanBlocked =
              futErr instanceof QuantexApiError &&
              (futErr.httpStatus === 403 ||
                futErr.code === 'plan_upgrade_required' ||
                futErr.code === 'insufficient_scope');

            if (!isPlanBlocked) {
              throw futErr;
            }

            setJobStatus('running');
            currentJob = await generateRealFutureJobFromQuantexData({
              pairSymbol: config.pairSymbol,
              start: config.start,
              end: config.end,
              direction: config.direction,
              level: config.level,
              filter: config.filter,
              timeframe: config.timeframe,
              platform: activePlatform,
            });
          }
        }

        if (cancelled) return;

        if (currentJob.status === 'failed') {
          liveJobDone = true;
          cancelAnimationFrame(rafId);
          if (scanTickTimer) {
            clearInterval(scanTickTimer);
            scanTickTimer = null;
          }
          const errCode = currentJob.error?.code;
          const errMsg =
            errCode === 'ml_learning'
              ? 'QUANTEX ML engine is still learning this timeframe. Try again in a few minutes or switch to New AI system.'
              : currentJob.error?.message || 'Future Signal job failed on QUANTEX engine.';
          setErrorMessage(errMsg);
          setPhase('error');
          return;
        }

        if (currentJob.status !== 'done') {
          liveJobDone = true;
          cancelAnimationFrame(rafId);
          if (scanTickTimer) {
            clearInterval(scanTickTimer);
            scanTickTimer = null;
          }
          setErrorMessage(
            'Future job is still processing on QUANTEX. Please retry in a few moments.'
          );
          setPhase('error');
          return;
        }

        const remainingMs = Math.max(0, EXACT_GEN_MS - (performance.now() - startedAt));
        completionTimer = setTimeout(() => {
          if (cancelled) return;
          liveJobDone = true;
          cancelAnimationFrame(rafId);
          if (scanTickTimer) {
            clearInterval(scanTickTimer);
            scanTickTimer = null;
          }
          setStepIndex(3);
          setElapsedSec(8);
          setProgress(100);
          setJobResult(currentJob);
          const signals = currentJob.result?.signals || [];
          if (signals.length === 0) {
            setErrorMessage(
              currentJob.result?.reason ||
                `No future signals matched ${config.pairDisplay} between ${config.start} and ${config.end} (UTC+6).`
            );
            setPhase('empty');
          } else {
            setPhase('completed');
            onJobDoneRef.current?.(currentJob);
          }
        }, remainingMs);
      } catch (err) {
        if (cancelled) return;
        liveJobDone = true;
        cancelAnimationFrame(rafId);
        if (scanTickTimer) {
          clearInterval(scanTickTimer);
          scanTickTimer = null;
        }
        setJobStatus('failed');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to generate Future Signals from QUANTEX.'
        );
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      liveJobDone = true;
      cancelAnimationFrame(rafId);
      if (completionTimer) clearTimeout(completionTimer);
      if (scanTickTimer) clearInterval(scanTickTimer);
    };
  }, [config, runKey]);

  const dialTicks = useMemo(() => {
    return Array.from({ length: DIAL_TICK_COUNT }, (_, idx) => {
      const angleRad = ((idx * 360) / DIAL_TICK_COUNT - 90) * (Math.PI / 180);
      const rInner = 74;
      const rOuter = idx % 4 === 0 ? 86 : 82;
      return {
        x1: 100 + rInner * Math.cos(angleRad),
        y1: 100 + rInner * Math.sin(angleRad),
        x2: 100 + rOuter * Math.cos(angleRad),
        y2: 100 + rOuter * Math.sin(angleRad),
        major: idx % 4 === 0,
      };
    });
  }, []);

  const currentStep = steps[Math.max(0, Math.min(steps.length - 1, stepIndex))] ?? steps[0];
  const signalsList: QuantexFutureSignalItem[] = jobResult?.result?.signals || [];
  const activeSignal = signalsList[activeSigIdx] || signalsList[0];

  const displayPair = activeSignal
    ? formatPairDisplay(activeSignal.pair)
    : config.pairDisplay;
  const isOtc = activeSignal
    ? activeSignal.pair.toLowerCase().includes('otc')
    : config.mode === 'otc';
  const marketTag = isOtc ? 'OTC' : 'LIVE';
  const marketSourceText = isGoldvest
    ? isOtc
      ? 'OTC market / Goldvest'
      : 'Live market / Goldvest'
    : isOtc
      ? 'OTC market / Quotex'
      : 'Live market / Quotex';
  const direction = activeSignal?.direction === 'PUT' ? 'PUT' : 'CALL';
  const isCall = direction === 'CALL';

  const tfString = jobResult?.result?.timeframe || `M${config.timeframe}`;
  const tfMinutes = Number(tfString.replace(/^\D+/, '')) || config.timeframe || 1;
  const expiryMinutes = config.expiryMinutes || tfMinutes;
  const entryHHMM = activeSignal?.time || config.start;
  const expiryHHMM = addMinutesHHMM(entryHHMM, expiryMinutes);
  const mtgHHMM = addMinutesHHMM(entryHHMM, expiryMinutes * 2);

  // Feed live candlestick chart inside Future Signal Result card (OTC engine or QUANTEX live candles)
  useEffect(() => {
    if (phase !== 'completed' || !activeSignal) return;
    let active = true;

    if (isOtc) {
      const meta = findOtcAssetMeta(activeSignal.pair);
      const qxSym = meta.quantexSymbol;
      let activeRawCandles: QuantexCandle[] = [];
      let currentDec = meta.decimals;
      let entryLocked = false;
      let fallbackSimTimer: ReturnType<typeof setInterval> | null = null;
      let livePollTimer: ReturnType<typeof setInterval> | null = null;

      setOtcDecimals(meta.decimals);

      const canReuseLiveScan =
        isLiveQuantexOtcRef.current &&
        liveOtcQuantexSymRef.current === qxSym &&
        scanOtcCandlesRef.current.length >= 4;

      if (canReuseLiveScan) {
        currentDec = liveOtcDecimalsRef.current;
        activeRawCandles = liveOtcRawCandlesRef.current.map((c) => ({ ...c }));
        const seedSeries = scanOtcCandlesRef.current.slice(-40);
        const lockedVal = Number(
          (seedSeries[seedSeries.length - 1]?.close ?? meta.basePrice).toFixed(currentDec)
        );
        otcEntryPriceRef.current = lockedVal;
        setLockedEntryPrice(lockedVal);
        setOtcDecimals(currentDec);
        setOtcChartCandles(seedSeries);
        entryLocked = true;
      }

      const wsUrl = (import.meta.env.VITE_OTC_WS_URL as string | undefined) || '';
      const wsClient = wsUrl
        ? attachOtcWebSocket({
            url: wsUrl,
            symbol: activeSignal.pair,
            timeframe: tfString,
            decimals: meta.decimals,
            onTick: (tick) => {
              if (!active) return;
              setOtcChartCandles((prev) => {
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

      const startSimFallback = () => {
        if (!active || fallbackSimTimer) return;
        const simSeries = createOtcCandleSeries(meta.basePrice, meta.decimals, 40);
        if (!entryLocked) {
          const lockedVal = Number(
            (simSeries[simSeries.length - 1]?.close ?? meta.basePrice).toFixed(meta.decimals)
          );
          otcEntryPriceRef.current = lockedVal;
          setLockedEntryPrice(lockedVal);
          entryLocked = true;
        }
        setOtcChartCandles(simSeries);

        let step = 0;
        fallbackSimTimer = setInterval(() => {
          if (!active) return;
          step += 1;
          setOtcChartCandles((prev) => applyLiveTick(prev, meta.decimals, step % 10 === 0));
        }, 1200);
      };

      const mergeCompletedTick = (tick: QuantexTick) => {
        if (!activeRawCandles.length || !tick.available || !Number.isFinite(tick.price)) return;
        const next = activeRawCandles.map((c) => ({ ...c }));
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
            if (next.length > 50) next.shift();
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
        activeRawCandles = next;
      };

      (async () => {
        try {
          const [cResp, tResp] = await Promise.all([
            fetchLiveCandlesSmart({
              pair: qxSym,
              tf: tfString,
              limit: 40,
              platform: activePlatform,
            }),
            fetchLiveTicksSmart({
              pairs: [qxSym],
              platform: activePlatform,
            }).catch(() => ({ broker: isGoldvest ? 'goldvest' : 'quotex', server_time: '', ticks: [] as QuantexTick[] })),
          ]);
          if (!active) return;

          const rawCandles = Array.isArray(cResp?.candles) ? cResp.candles : [];
          if (rawCandles.length === 0) {
            if (!canReuseLiveScan) startSimFallback();
            return;
          }

          const foundTick =
            tResp?.ticks?.find(
              (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
            ) ?? null;

          const allPrices = rawCandles.flatMap((c) => [c.open, c.high, c.low, c.close]);
          if (foundTick?.available) allPrices.push(foundTick.price);
          currentDec = isGoldvest
            ? inferPriceDecimals(allPrices, meta.decimals)
            : inferOtcDecimals(allPrices, meta.decimals);
          activeRawCandles = rawCandles;
          if (foundTick) mergeCompletedTick(foundTick);

          const liveSeries = quantexCandlesToOtc(activeRawCandles, foundTick);
          setOtcDecimals(currentDec);
          setOtcChartCandles(liveSeries);

          if (!entryLocked) {
            const rawEntry = foundTick?.available
              ? foundTick.price
              : liveSeries[liveSeries.length - 1]?.close ?? meta.basePrice;
            const lockedVal = Number(rawEntry.toFixed(currentDec));
            otcEntryPriceRef.current = lockedVal;
            setLockedEntryPrice(lockedVal);
            entryLocked = true;
          }

          let pollCount = 0;
          livePollTimer = setInterval(async () => {
            if (!active) return;
            pollCount += 1;
            try {
              if (pollCount % 10 === 0) {
                const refreshC = await fetchLiveCandlesSmart({
                  pair: qxSym,
                  tf: tfString,
                  limit: 40,
                  platform: activePlatform,
                });
                if (active && Array.isArray(refreshC?.candles) && refreshC.candles.length > 0) {
                  activeRawCandles = refreshC.candles;
                }
              }

              const tRes = await fetchLiveTicksSmart({
                pairs: [qxSym],
                platform: activePlatform,
              });
              const tick = tRes?.ticks?.find(
                (t) => t.symbol.toUpperCase() === qxSym.toUpperCase() && t.available
              );
              if (!active || !tick) return;
              mergeCompletedTick(tick);
              currentDec = isGoldvest
                ? inferPriceDecimals([tick.price], currentDec)
                : inferOtcDecimals([tick.price], currentDec);
              setOtcDecimals(currentDec);
              setOtcChartCandles(quantexCandlesToOtc(activeRawCandles, tick));
            } catch {
              // Non-fatal poll error
            }
          }, 1500);
        } catch {
          if (!canReuseLiveScan) startSimFallback();
        }
      })();

      return () => {
        active = false;
        if (fallbackSimTimer) clearInterval(fallbackSimTimer);
        if (livePollTimer) clearInterval(livePollTimer);
        wsClient?.disconnect();
      };
    }

    // REAL / LIVE mode: load actual live OHLC candles + sub-second tick updates
    setLiveChartCandles([]);
    setLiveTickPrice(null);
    setLockedEntryPrice(null);
    setLiveChartNotice(null);

    let entryLockedForSignal = false;
    let pollStep = 0;
    let latestRawCandles: QuantexCandle[] = [];

    const fetchInitialLiveChart = async () => {
      const [cRes, tRes] = await Promise.allSettled([
        fetchLiveCandlesSmart({
          pair: activeSignal.pair,
          tf: tfString,
          limit: 30,
          platform: activePlatform,
        }),
        fetchLiveTicksSmart({
          pairs: [activeSignal.pair],
          platform: activePlatform,
        }),
      ]);
      if (!active) return;

      const foundTick =
        tRes.status === 'fulfilled' && Array.isArray(tRes.value?.ticks)
          ? tRes.value.ticks.find(
              (t) => t.symbol.toUpperCase() === activeSignal.pair.toUpperCase()
            ) ?? null
          : null;
      if (foundTick?.available) setLiveTickPrice(foundTick.price);

      let syncedCandles: QuantexCandle[] = [];
      if (cRes.status === 'fulfilled' && Array.isArray(cRes.value?.candles)) {
        syncedCandles = cRes.value.candles.map((c) => ({ ...c }));
        if (foundTick?.available && syncedCandles.length > 0) {
          const last = syncedCandles[syncedCandles.length - 1];
          last.close = foundTick.price;
          if (foundTick.price > last.high) last.high = foundTick.price;
          if (foundTick.price < last.low) last.low = foundTick.price;
        }
        latestRawCandles = syncedCandles;
        setLiveChartCandles(syncedCandles);
        if (syncedCandles.length === 0) {
          setLiveChartNotice('Live candles unavailable for this pair right now.');
        } else {
          setLiveChartNotice(null);
        }
      } else if (cRes.status === 'rejected') {
        const err = cRes.reason;
        setLiveChartNotice(err instanceof Error ? err.message : 'Candles unavailable.');
      }

      if (!entryLockedForSignal) {
        const lockedVal =
          foundTick?.available
            ? foundTick.price
            : syncedCandles[syncedCandles.length - 1]?.close ?? null;
        if (lockedVal !== null) {
          entryLockedForSignal = true;
          setLockedEntryPrice(lockedVal);
        }
      }
    };

    const pollLiveTickOrCandle = async () => {
      pollStep += 1;
      try {
        if (pollStep % 10 === 0 || latestRawCandles.length === 0) {
          await fetchInitialLiveChart();
          return;
        }
        const tRes = await fetchLiveTicksSmart({
          pairs: [activeSignal.pair],
          platform: activePlatform,
        });
        const foundTick = tRes.ticks?.find(
          (t) => t.symbol.toUpperCase() === activeSignal.pair.toUpperCase() && t.available
        );
        if (!active || !foundTick) return;
        setLiveTickPrice(foundTick.price);
        setLiveChartCandles((prev) => {
          if (!prev.length) return prev;
          const next = prev.map((c) => ({ ...c }));
          const last = next[next.length - 1];
          last.close = foundTick.price;
          if (foundTick.price > last.high) last.high = foundTick.price;
          if (foundTick.price < last.low) last.low = foundTick.price;
          latestRawCandles = next;
          return next;
        });
        if (!entryLockedForSignal) {
          entryLockedForSignal = true;
          setLockedEntryPrice(foundTick.price);
        }
      } catch {
        // Non-fatal background tick error
      }
    };

    fetchInitialLiveChart();
    const poll = setInterval(pollLiveTickOrCandle, isGoldvest ? 1600 : 4000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [phase, activeSignal?.pair, isOtc, isGoldvest, activePlatform, tfString, config.pairSymbol]);

  // Draw OTC live candlestick canvas in Future Scanning & Result UI
  useEffect(() => {
    if (isGoldvest || config.mode !== 'otc' || phase !== 'scanning' || !scanOtcCandles.length) return;
    drawOtcChart(otcScanCanvasRef.current, scanOtcCandles, {
      height: 110,
      visibleCount: 22,
      isDark: theme !== 'light',
      decimals: otcDecimals,
    });
  }, [isGoldvest, config.mode, phase, scanOtcCandles, otcDecimals, theme]);

  useEffect(() => {
    if (!isOtc || phase !== 'completed' || !otcChartCandles.length) return;
    drawOtcChart(otcChartCanvasRef.current, otcChartCandles, {
      height: 136,
      visibleCount: 28,
      isDark: isGoldvest ? true : theme !== 'light',
      decimals: otcDecimals,
      entryPrice: lockedEntryPrice ?? otcEntryPriceRef.current ?? undefined,
      direction,
      goldvestTheme: isGoldvest,
    });
  }, [isGoldvest, isOtc, phase, otcChartCandles, otcDecimals, lockedEntryPrice, direction, theme]);

  // Draw GOLDVEST LIVE mode live candlestick canvas chart with live tick & ENTRY badge
  useEffect(() => {
    if (!isGoldvest || isOtc || phase !== 'completed' || !liveChartCandles.length) return;
    const series = quantexCandlesToOtc(liveChartCandles);
    const dec = inferPriceDecimals(
      liveChartCandles.map((c) => c.close),
      2
    );
    drawOtcChart(goldvestRealChartCanvasRef.current, series, {
      height: 126,
      visibleCount: 28,
      isDark: true,
      decimals: dec,
      entryPrice: lockedEntryPrice ?? liveTickPrice ?? undefined,
      direction,
      goldvestTheme: true,
    });
  }, [isGoldvest, isOtc, phase, liveChartCandles, liveTickPrice, lockedEntryPrice, direction]);

  const svgLiveChartData = useMemo(() => {
    if (!liveChartCandles.length) {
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
    const slice = liveChartCandles.slice(-18);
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
    const height = 70;
    const padY = 6;
    const usableH = height - padY * 2;
    const stepX = width / Math.max(slice.length, 1);
    const toY = (price: number) => padY + ((maxBound - price) / totalSpan) * usableH;

    const items = slice.map((c, idx) => {
      const cx = stepX * idx + stepX / 2;
      const yHigh = toY(c.high);
      const yLow = toY(c.low);
      const yOpen = toY(c.open);
      const yClose = toY(c.close);
      return {
        x: cx,
        wickTop: yHigh,
        wickBottom: yLow,
        bodyTop: Math.min(yOpen, yClose),
        bodyHeight: Math.max(2.5, Math.abs(yClose - yOpen)),
        bullish: c.close >= c.open,
      };
    });

    const entryY =
      typeof lockedEntryPrice === 'number' && Number.isFinite(lockedEntryPrice)
        ? toY(lockedEntryPrice)
        : null;

    return { items, entryY };
  }, [liveChartCandles, lockedEntryPrice]);

  // Normalize selected market's live/OTC candles for the scanning chart box
  const scanningSvgCandles = useMemo<ChartCandle[]>(() => {
    const source: Array<{ open: number; high: number; low: number; close: number }> =
      config.mode === 'otc' ? scanOtcCandles : scanLiveCandles;
    if (!source.length) return SCAN_CANDLES;

    const slice = source.slice(-16);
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
      return {
        x: cx,
        wickTop: yHigh,
        wickBottom: yLow,
        bodyTop: Math.min(yOpen, yClose),
        bodyHeight: Math.max(3, Math.abs(yClose - yOpen)),
        bullish: c.close >= c.open,
      };
    });
  }, [config.mode, scanOtcCandles, scanLiveCandles]);

  const accentHex = isCall ? '#A3E635' : '#F87171';
  const accentStrong = isCall ? '#84CC16' : '#EF4444';

  const formattedEntryPrice = useMemo(() => {
    const val =
      lockedEntryPrice ??
      otcEntryPriceRef.current ??
      liveTickPrice ??
      liveChartCandles[liveChartCandles.length - 1]?.close ??
      otcChartCandles[otcChartCandles.length - 1]?.close ??
      null;
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    if (isOtc) return val.toFixed(otcDecimals);
    const dec = inferPriceDecimals(
      liveChartCandles.map((c) => c.close).concat(val),
      2
    );
    return val.toFixed(dec);
  }, [lockedEntryPrice, liveTickPrice, isOtc, otcDecimals, liveChartCandles, otcChartCandles]);

  const handleCopySignal = async () => {
    if (!activeSignal) return;
    const text = `${displayPair} ${marketTag} | ${direction} | Entry ${entryHHMM} | Expiry ${expiryHHMM} | MTG 2x ${mtgHHMM} (UTC+6)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-40 pt-[62px] pb-[100px] md:pt-[74px] md:pb-[104px] backdrop-blur-md flex items-center justify-center px-3 overflow-hidden select-none touch-none ${
        isGoldvest ? 'bg-[#78350F]/45' : 'bg-[#0B061A]/90'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Future signal analysis for ${config.pairDisplay}`}
    >
      <div className="w-full max-w-[315px] sm:max-w-[345px] max-h-full overflow-y-auto no-scrollbar scale-[0.92] sm:scale-100 origin-center animate-page-enter touch-auto">
        {phase === 'scanning' && isGoldvest && (
          <div className="gv-future-card rounded-3xl p-4 space-y-3 shadow-2xl bg-gradient-to-b from-[#FFFDF5]/98 via-[#FEF3C7]/96 to-[#FDE68A]/95 border border-[#D97706]/45 text-[#2A1602] shadow-[0_24px_56px_rgba(120,53,15,0.34),0_0_30px_rgba(250,204,21,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]">
            {/* GOLDVEST Chronos Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#78350F] truncate">
                <Sparkles className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                {currentStep.title} ·{' '}
                <span className="text-[#2A1602]">{currentStep.subtitle}</span>
              </span>

              <div className="px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-[#D97706] animate-pulse" />
                <span className="text-[10px] font-extrabold tracking-widest text-[#78350F] uppercase">
                  {jobStatus}
                </span>
              </div>
            </div>

            {/* Pair + UTC+6 Window + Progress */}
            <div className="px-3 py-2 rounded-2xl bg-[#FFFBEB]/90 border border-[#D97706]/30 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center gap-2 min-w-0">
                <PairFlags pair={config.pairSymbol ? config.pairDisplay : 'EUR/USD'} />
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#2A1602] truncate">
                  {config.pairDisplay} ({config.start}–{config.end})
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular text-sm font-black text-[#92400E]">
                  {progress}%
                </span>
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FDE047] to-[#EAB308] border border-[#B45309]/35 text-[10px] font-black text-[#2A1602]">
                  CHRONOS
                </span>
              </div>
            </div>

            {/* GOLDVEST EXTREME 60 FPS Chronos Quantum Horizon Viewport */}
            <div className="gv-future-viewport gv-future-viewport--extreme rounded-2xl p-2 relative overflow-hidden bg-gradient-to-b from-[#2A1903] via-[#170C01] to-[#0A0501] border border-[#FACC15]/60">
              <div className="relative h-[176px] sm:h-[188px] w-full overflow-hidden rounded-xl ring-1 ring-[#FEF08A]/25">
                <GoldvestScannerVisual
                  variant="future"
                  progress={progress}
                  candles={config.mode === 'otc' ? scanOtcCandles : scanLiveCandles}
                  elapsedSec={elapsedSec}
                />

                {/* Top-Left Chronos Telemetry Lock Indicator */}
                <div className="pointer-events-none absolute top-2 left-2.5 flex items-center gap-1.5 font-mono-tabular text-[9px] font-extrabold tracking-widest uppercase text-[#FEF08A]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]" />
                  <span>CHRONOS 3D · T+{config.timeframe}M</span>
                </div>

                {/* Bottom-Left Predictive Timeline Indicator */}
                <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between font-mono-tabular text-[9px] font-bold tracking-wider uppercase text-[#E0C78A]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  <span>{config.mode === 'otc' ? 'OTC HORIZON' : 'REAL HORIZON'}</span>
                  <span className="text-[#FFFBEB]">FORECAST {progress}%</span>
                </div>
              </div>

              <div className="pointer-events-none gv-future-sheen absolute inset-0" aria-hidden="true" />

              {/* Rotating Golden Chronometer Ring around Elapsed SEC */}
              <div className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center">
                <span aria-hidden="true" className="gv-future-timer-ring absolute inset-0 rounded-full" />
                <div className="relative z-10 w-9 h-9 rounded-full bg-[#1C1004]/95 border border-[#FACC15]/70 flex flex-col items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.6),0_0_12px_rgba(250,204,21,0.4)]">
                  <span className="font-mono-tabular text-[11px] font-black text-[#FFFBEB] leading-none">
                    {elapsedSec}
                  </span>
                  <span className="text-[7px] font-extrabold text-[#FDE047] uppercase tracking-tighter">
                    SEC
                  </span>
                </div>
              </div>
            </div>

            {/* 4-Stage Horizontal Chronos Stepper with Active Energy Pulse */}
            <div className="rounded-2xl bg-[#FFFBEB]/90 border border-[#D97706]/30 p-3 space-y-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#FDE047] to-[#D97706] border border-[#B45309]/40 flex items-center justify-center text-[#2A1602] font-mono-tabular text-[10px] font-black shrink-0 shadow-[0_0_10px_rgba(250,204,21,0.4)]">
                    0{stepIndex + 1}
                  </div>
                  <span className="font-mono-tabular text-[11px] font-extrabold text-[#5C3406] tracking-tight truncate">
                    {currentStep.status}
                  </span>
                </div>
                <span className="font-mono-tabular text-[10px] font-bold text-[#92400E] shrink-0">
                  0{stepIndex + 1} / 04
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full overflow-hidden transition-all duration-300 ${
                      idx <= stepIndex
                        ? idx === stepIndex
                          ? 'gv-future-step-active bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#FEF9C3]'
                          : 'bg-gradient-to-r from-[#B45309] via-[#EAB308] to-[#FDE047]'
                        : 'bg-[#FDE68A]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] inline-flex items-center justify-center gap-2 shadow-[0_6px_14px_rgba(146,64,14,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" />
              <span>Cancel Scan</span>
            </button>
          </div>
        )}

        {phase === 'scanning' && !isGoldvest && (
          <div className="surface-card-highlight rounded-3xl p-4 space-y-3.5 shadow-2xl">
            {/* Top Bar: STEP 0X & SCANNING Badge */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-[#C084FC] truncate">
                {currentStep.title} ·{' '}
                <span className="text-[#F8F7FC]">{currentStep.subtitle}</span>
              </span>

              <div className="px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/40 flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[10px] font-bold tracking-widest text-red-300 uppercase">
                  {jobStatus}
                </span>
              </div>
            </div>

            {/* Pair Row + Percentage + LIVE badge */}
            <div className="surface-inset px-3 py-2 rounded-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PairFlags pair={config.pairSymbol ? config.pairDisplay : 'EUR/USD'} />
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#F8F7FC] truncate">
                  {config.pairDisplay} ({config.start}–{config.end})
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono-tabular text-sm font-extrabold text-emerald-400">
                  {progress}%
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#0D1E14] border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
                  UTC+6
                </span>
              </div>
            </div>

            {/* Candlestick Chart Scanning Box with Reticle */}
            <div
              className="surface-inset rounded-2xl p-3 relative overflow-hidden"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(192, 132, 252, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(192, 132, 252, 0.05) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              <div className="relative h-[110px] w-full">
                {config.mode === 'otc' ? (
                  <canvas
                    ref={otcScanCanvasRef}
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full block"
                  />
                ) : (
                  <svg
                    viewBox="0 0 330 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full"
                  >
                    {scanningSvgCandles.map((c, i) => {
                      const col = c.bullish ? '#22c55e' : '#ef4444';
                      return (
                        <g key={i}>
                          <line
                            x1={c.x}
                            y1={c.wickTop}
                            x2={c.x}
                            y2={c.wickBottom}
                            stroke={col}
                            strokeWidth="1.3"
                            strokeLinecap="round"
                          />
                          <rect
                            x={c.x - 3.5}
                            y={c.bodyTop}
                            width="7"
                            height={c.bodyHeight}
                            rx="1.2"
                            fill={col}
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}

                {/* Animated Scanning Reticle / Crosshair (GPU translate3d @ 60fps) */}
                <div
                  ref={reticleTrackRef}
                  className="absolute inset-0 pointer-events-none will-change-transform"
                  style={{ transform: 'translate3d(-35%, 0, 0)' }}
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-red-400/80 bg-red-500/20 flex items-center justify-center animate-pulse">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  </div>
                </div>
              </div>

              {/* Circular Elapsed Timer Overlay */}
              <div className="absolute top-2 right-3 w-10 h-10 rounded-full bg-[#1C123A]/90 border border-purple-200/30 flex flex-col items-center justify-center shadow-md">
                <span className="font-mono-tabular text-xs font-bold text-white leading-none">
                  {elapsedSec}
                </span>
                <span className="text-[8px] text-[#B7AEDB] uppercase tracking-tighter">
                  SEC
                </span>
              </div>
            </div>

            {/* Bottom Status Box: Step Counter + Status Text */}
            <div className="surface-inset rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-[#2E1F5E] border border-purple-200/20 flex items-center justify-center text-[#C084FC] font-mono-tabular text-[10px] font-bold shrink-0">
                  0{stepIndex + 1}
                </div>
                <span className="font-mono-tabular text-[11px] font-bold text-[#E9D5FF] tracking-tight truncate">
                  {currentStep.status}
                </span>
              </div>

              <span className="font-mono-tabular text-[10px] text-[#9D93C8] shrink-0">
                0{stepIndex + 1} / 04
              </span>
            </div>

            <Button
              variant="dark"
              size="sm"
              onClick={onCancel}
              className="w-full touch-manipulation"
            >
              <X className="w-4 h-4 text-[#C4B5FD]" />
              <span>Cancel Scan</span>
            </Button>
          </div>
        )}

        {phase === 'empty' && (
          <div
            className={`rounded-3xl p-5 space-y-3.5 text-center shadow-2xl ${
              isGoldvest
                ? 'bg-gradient-to-b from-[#FFFDF5] via-[#FEF3C7] to-[#FDE68A] border border-[#D97706]/45 text-[#2A1602]'
                : 'surface-card-highlight'
            }`}
          >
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
                No Future Signals Found
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isGoldvest ? 'text-[#5C3406]' : 'text-[#B7AEDB]'
                }`}
              >
                {errorMessage}
              </p>
            </div>
            {isGoldvest ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer touch-manipulation"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={onNewSignal ?? onCancel}
                  className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#FDE047] via-[#EAB308] to-[#B45309] text-xs font-black text-[#2A1602] shadow-[0_6px_16px_rgba(180,83,9,0.28)] cursor-pointer touch-manipulation"
                >
                  Scan Again
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="dark" size="sm" onClick={onCancel} className="w-full touch-manipulation">
                  Close
                </Button>
                <Button
                  variant="purple"
                  size="sm"
                  onClick={onNewSignal ?? onCancel}
                  className="w-full touch-manipulation"
                >
                  Scan Again
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === 'error' && (
          <div
            className={`rounded-3xl p-5 space-y-3.5 text-center shadow-2xl ${
              isGoldvest
                ? 'bg-gradient-to-b from-[#FFFDF5] via-[#FEF3C7] to-[#FDE68A] border border-[#D97706]/45 text-[#2A1602]'
                : 'surface-card-highlight'
            }`}
          >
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
                Future Job Failed
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isGoldvest ? 'text-[#991B1B]' : 'text-red-200'
                }`}
              >
                {errorMessage}
              </p>
            </div>
            {isGoldvest ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2.5 rounded-full bg-[#FFFBEB] border border-[#D97706]/40 text-xs font-extrabold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer touch-manipulation"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={onNewSignal ?? onCancel}
                  className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#FDE047] via-[#EAB308] to-[#B45309] text-xs font-black text-[#2A1602] shadow-[0_6px_16px_rgba(180,83,9,0.28)] cursor-pointer touch-manipulation"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="dark" size="sm" onClick={onCancel} className="w-full touch-manipulation">
                  Close
                </Button>
                <Button
                  variant="purple"
                  size="sm"
                  onClick={onNewSignal ?? onCancel}
                  className="w-full touch-manipulation"
                >
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}

        {phase === 'completed' && activeSignal && isGoldvest && (
          /* DEDICATED SATIN CHAMPAGNE-GOLD & BRONZE FUTURE TRADE TICKET */
          <div className="space-y-2.5 sm:space-y-3 gv-bullion-unveil">
            <div className="rounded-[26px] bg-gradient-to-b from-[#FBF4E2] via-[#EED9A7] to-[#D9B873] border border-[#B88930]/55 p-3.5 sm:p-4 space-y-2.5 sm:space-y-3 text-[#261705] shadow-[0_24px_54px_rgba(38,23,5,0.46),0_0_30px_rgba(196,150,59,0.26),inset_0_1px_0_rgba(255,250,235,0.92)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PairFlags pair={displayPair} />
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-[15px] font-extrabold text-[#261705] tracking-tight truncate">
                      {displayPair}{' '}
                      <span className="text-[#7D5411] font-bold">{marketTag}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-medium text-[#5C3A0B] truncate">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: isCall ? '#0F5A45' : '#881D31' }}
                      />
                      <span className="truncate">{marketSourceText}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {signalsList.length > 1 && (
                    <div className="flex items-center gap-0.5 rounded-full bg-[#FDF8EB] border border-[#B88930]/40 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSigIdx((i) => (i - 1 + signalsList.length) % signalsList.length)
                        }
                        aria-label="Previous future signal"
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#573808] hover:bg-[#EED9A7] cursor-pointer touch-manipulation"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-tabular text-[10px] font-extrabold text-[#261705] px-0.5">
                        {activeSigIdx + 1}/{signalsList.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSigIdx((i) => (i + 1) % signalsList.length)}
                        aria-label="Next future signal"
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#573808] hover:bg-[#EED9A7] cursor-pointer touch-manipulation"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCopySignal}
                    aria-label="Copy signal details"
                    className="w-8 h-8 rounded-full bg-[#FDF8EB] border border-[#B88930]/40 flex items-center justify-center text-[#573808] hover:bg-[#EED9A7] cursor-pointer touch-manipulation"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#0F5A45]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onCancel}
                    aria-label="Close future signal"
                    className="w-8 h-8 rounded-full bg-[#FDF8EB] border border-[#B88930]/40 flex items-center justify-center text-[#573808] hover:bg-[#EED9A7] cursor-pointer touch-manipulation"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Distinct CALL (Bullish Ascent) vs PUT (Bearish Descent) Sovereign Emblem */}
              <div className="gv-direction-rise flex items-center justify-center transform scale-[0.85] origin-center select-none">
                {isCall ? (
                  <div className="w-full rounded-2xl p-3 border border-[#D4AC54]/65 relative overflow-hidden flex items-center justify-between gap-3 bg-gradient-to-br from-[#0A3529] via-[#0F4A39] to-[#06241B] text-[#FBF5E4] shadow-[0_12px_26px_rgba(6,36,27,0.4),inset_0_1px_0_rgba(242,218,160,0.3)]">
                    <div
                      aria-hidden="true"
                      className="gv-foil-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F2DAA0]/18 to-transparent"
                    />
                    <svg
                      viewBox="0 0 80 48"
                      aria-hidden="true"
                      className="pointer-events-none absolute right-24 bottom-0.5 w-20 h-12 opacity-20"
                    >
                      <path
                        d="M6 42 L24 42 L24 30 L42 30 L42 18 L60 18 L60 8 L74 8"
                        fill="none"
                        stroke="#F2DAA0"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="relative z-10 flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D4AC54]/30 to-[#8F6319]/25 border border-[#E6CA85]/55 flex items-center justify-center text-[#F2DAA0] shadow-sm">
                        <ArrowUp className="w-6 h-6 stroke-[3]" />
                      </div>
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#E6CA85]">
                          LONG · CALL FUTURE
                        </div>
                        <div className="font-display text-3xl font-black tracking-tight leading-none mt-0.5 text-[#FFF8E7]">
                          {direction}
                        </div>
                      </div>
                    </div>

                    <div className="relative z-10 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#041913]/65 border border-[#D4AC54]/45 font-mono-tabular text-[10px] font-extrabold text-[#F7ECD0]">
                        <ShieldCheck className="w-3 h-3 text-[#E6CA85]" />
                        {entryHHMM} UTC+6
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full rounded-2xl p-3 border border-[#D49454]/65 relative overflow-hidden flex items-center justify-between gap-3 bg-gradient-to-br from-[#44111B] via-[#591522] to-[#2D0910] text-[#FBF5E4] shadow-[0_12px_26px_rgba(45,9,16,0.42),inset_0_1px_0_rgba(242,218,160,0.28)]">
                    <div
                      aria-hidden="true"
                      className="gv-foil-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F2DAA0]/16 to-transparent"
                    />
                    <svg
                      viewBox="0 0 80 48"
                      aria-hidden="true"
                      className="pointer-events-none absolute right-24 bottom-0.5 w-20 h-12 opacity-20"
                    >
                      <path
                        d="M6 8 L24 8 L24 18 L42 18 L42 30 L60 30 L60 40 L74 40"
                        fill="none"
                        stroke="#F2C89B"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="relative z-10 flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D49454]/30 to-[#783A22]/30 border border-[#F2C89B]/55 flex items-center justify-center text-[#F2C89B] shadow-sm">
                        <ArrowDown className="w-6 h-6 stroke-[3]" />
                      </div>
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#F2C89B]">
                          SHORT · PUT FUTURE
                        </div>
                        <div className="font-display text-3xl font-black tracking-tight leading-none mt-0.5 text-[#FFF8E7]">
                          {direction}
                        </div>
                      </div>
                    </div>

                    <div className="relative z-10 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1E050A]/65 border border-[#D49454]/45 font-mono-tabular text-[10px] font-extrabold text-[#F7ECD0]">
                        <ShieldCheck className="w-3 h-3 text-[#F2C89B]" />
                        {entryHHMM} UTC+6
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Gilded Ivory 3-Column Execution Timeline */}
              <div className="gv-reveal-item-2 rounded-2xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-3.5 py-2.5 space-y-1.5 shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="grid grid-cols-3 text-[10px] sm:text-[11px] font-bold text-[#6B460B]">
                  <span>Entry</span>
                  <span className="text-center">Expiry</span>
                  <span className="text-right">MTG 2×</span>
                </div>

                <div className="flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: isCall ? '#0F5A45' : '#881D31' }}
                  />
                  <div
                    className="h-[2px] flex-1"
                    style={{ backgroundColor: isCall ? '#17755A' : '#A4243B' }}
                  />
                  <span className="px-2 py-0.5 rounded-full bg-[#E9D29B] border border-[#B88930]/40 font-mono-tabular text-[10px] font-extrabold text-[#573808] whitespace-nowrap shrink-0">
                    {expiryMinutes} min
                  </span>
                  <div
                    className="h-[2px] flex-1"
                    style={{ backgroundColor: isCall ? '#17755A' : '#A4243B' }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: isCall ? '#0F5A45' : '#881D31' }}
                  />
                  <div className="flex-1 border-t border-dashed border-[#8F6319]/55" />
                  <span className="w-3 h-3 rounded-full border border-dashed border-[#7D5411]/70 shrink-0" />
                </div>

                <div className="grid grid-cols-3 font-mono-tabular text-xs sm:text-[13px] font-black">
                  <span className="text-[#261705]">{entryHHMM}</span>
                  <span className="text-center text-[#261705]">{expiryHHMM}</span>
                  <span className="text-right text-[#6B460B]">{mtgHHMM}</span>
                </div>

                {formattedEntryPrice !== null && (
                  <div className="flex items-center justify-between pt-1 border-t border-[#B88930]/20 text-[10px]">
                    <span className="text-[#6B460B] font-semibold">Entry Price</span>
                    <span className="font-mono-tabular font-black text-[#261705]">
                      {formattedEntryPrice}
                    </span>
                  </div>
                )}
              </div>

              {/* GOLDVEST Alpha Insight */}
              <div className="gv-reveal-item-2 rounded-2xl bg-[#FDF8EB]/90 border border-[#B88930]/35 px-3.5 py-2.5 space-y-1.5 shadow-[inset_0_1px_0_rgba(255,252,242,0.95)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-[#7D5411]">
                    <Sparkles className="w-3.5 h-3.5 text-[#A97723]" />
                    GOLDVEST Alpha
                  </span>
                  <span className="font-mono-tabular text-[10px] font-bold text-[#6B460B]">
                    {signalsList.length} signal{signalsList.length === 1 ? '' : 's'}
                  </span>
                </div>

                <p className="text-[11px] sm:text-xs font-medium leading-snug text-[#5C3A0B]">
                  GOLDVEST Chronos Engine scheduled {displayPair} {direction} at {entryHHMM} (UTC+6).
                </p>

                {showMore && (
                  <p className="font-mono-tabular text-[10px] font-semibold text-[#6B460B] pt-0.5">
                    {jobResult?.result?.pairs_scanned
                      ? `${jobResult.result.pairs_scanned} pairs scanned · `
                      : ''}
                    Window {jobResult?.result?.start}–{jobResult?.result?.end} UTC+6 ·{' '}
                    {jobResult?.result?.level || config.level.toUpperCase()}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  className="px-3 py-1 rounded-full bg-[#E9D29B] border border-[#B88930]/40 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#573808] cursor-pointer touch-manipulation"
                >
                  <span>{showMore ? 'Less' : 'More'}</span>
                  {showMore ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>

              {/* Espresso-Bronze Candlestick Chart Viewport */}
              <div
                className="gv-reveal-item-3 rounded-2xl bg-[#1D1204] border border-[#B88930]/45 p-2 relative overflow-hidden shadow-[inset_0_2px_12px_rgba(10,5,0,0.75)]"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(226, 185, 87, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(226, 185, 87, 0.06) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              >
                <div className="relative w-full h-[126px] flex items-center justify-center">
                  {isOtc ? (
                    <canvas
                      ref={otcChartCanvasRef}
                      aria-label="GOLDVEST OTC candlestick chart"
                      className="w-full h-full block"
                    />
                  ) : liveChartCandles.length > 0 ? (
                    <canvas
                      ref={goldvestRealChartCanvasRef}
                      aria-label="GOLDVEST live candlestick chart"
                      className="w-full h-full block"
                    />
                  ) : (
                    <span className="text-[10px] text-[#E6CA85] text-center px-3">
                      {liveChartNotice || 'Loading live candlestick chart...'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onNewSignal ?? onCancel}
              className="gv-reveal-item-3 w-full rounded-full py-2.5 px-5 bg-gradient-to-r from-[#8F6319] via-[#B48126] to-[#714B0D] text-[#FFF8E7] border border-[#F2DAA0]/55 font-display text-sm sm:text-[15px] font-black inline-flex items-center justify-center gap-2 shadow-[0_10px_26px_rgba(62,38,8,0.42),inset_0_1px_0_rgba(255,245,215,0.4)] hover:brightness-110 cursor-pointer touch-manipulation"
            >
              <RefreshCw className="w-4 h-4" />
              <span>New GOLDVEST Signal</span>
            </button>
          </div>
        )}

        {phase === 'completed' && activeSignal && !isGoldvest && (
          /* FUTURE SIGNAL RESULT UI — EXACT MATCH TO UPLOADED REFERENCE SCREENSHOT */
          <div className="space-y-2.5 sm:space-y-3 animate-page-enter">
            <div className="rounded-[26px] bg-gradient-to-b from-[#17122D] via-[#120E24] to-[#0D0A1B] border border-purple-300/18 p-3.5 sm:p-4 space-y-2.5 sm:space-y-3 shadow-[0_22px_48px_rgba(4,2,14,0.85)]">
              {/* Top Pair Info + Signal Switcher / Copy / Close Actions */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PairFlags pair={displayPair} />
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-[15px] font-extrabold text-[#F8F7FC] tracking-tight truncate">
                      {displayPair}{' '}
                      <span className="text-[#C4B5FD] font-bold">{marketTag}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#948DB8] truncate">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: accentStrong }}
                      />
                      <span className="truncate">{marketSourceText}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {signalsList.length > 1 && (
                    <div className="flex items-center gap-0.5 rounded-full bg-[#1D1736] border border-purple-200/15 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSigIdx((i) => (i - 1 + signalsList.length) % signalsList.length)
                        }
                        aria-label="Previous future signal"
                        className="morph-btn morph-secondary w-6 h-6 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer touch-manipulation"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-tabular text-[10px] font-bold text-[#F8F7FC] px-0.5">
                        {activeSigIdx + 1}/{signalsList.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSigIdx((i) => (i + 1) % signalsList.length)}
                        aria-label="Next future signal"
                        className="morph-btn morph-secondary w-6 h-6 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer touch-manipulation"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCopySignal}
                    aria-label="Copy signal details"
                    className="morph-btn morph-secondary w-8 h-8 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer touch-manipulation"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#A3E635]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onCancel}
                    aria-label="Close future signal"
                    className="morph-btn morph-secondary w-8 h-8 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer touch-manipulation"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Hero Circular CALL / PUT Gauge Ring */}
              <div className="flex items-center justify-center">
                <div className="relative w-[138px] h-[138px] sm:w-[156px] sm:h-[156px] flex items-center justify-center">
                  <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <filter id="futureDialGlow" x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur stdDeviation="3.2" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    <g filter="url(#futureDialGlow)" opacity="0.9">
                      {dialTicks.map((t, idx) => (
                        <line
                          key={idx}
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={accentStrong}
                          strokeWidth={t.major ? '2' : '1.4'}
                          strokeLinecap="round"
                        />
                      ))}
                    </g>

                    <circle cx="100" cy="100" r="63" fill="#090718" />

                    <circle
                      cx="100"
                      cy="100"
                      r="64"
                      fill="none"
                      stroke={accentHex}
                      strokeWidth="3.5"
                      filter="url(#futureDialGlow)"
                    />

                    <circle
                      cx="100"
                      cy="36"
                      r="4.6"
                      fill="#ffffff"
                      stroke={accentStrong}
                      strokeWidth="2.4"
                    />
                  </svg>

                  {/* Center Direction Badge + CALL/PUT + Status */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 pointer-events-none">
                    <div
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shadow-lg"
                      style={{
                        backgroundColor: accentHex,
                        boxShadow: isCall
                          ? '0 0 18px rgba(163, 230, 53, 0.55)'
                          : '0 0 18px rgba(248, 113, 113, 0.55)',
                      }}
                    >
                      {isCall ? (
                        <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5 text-[#090718] stroke-[2.8]" />
                      ) : (
                        <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[2.8]" />
                      )}
                    </div>

                    <div
                      className="font-display text-[30px] sm:text-[34px] font-black tracking-tight leading-none"
                      style={{ color: accentHex }}
                    >
                      {direction}
                    </div>

                    <span className="px-3 py-0.5 rounded-full bg-[#151229] border border-white/10 font-mono-tabular text-[10px] font-medium text-[#9D95C0]">
                      active
                    </span>
                  </div>
                </div>
              </div>

              {/* Timeline Card: Entry -> N min -> Expiry -> MTG 2x */}
              <div className="rounded-2xl bg-[#130F26]/95 border border-white/10 px-3.5 py-2.5 space-y-1.5">
                <div className="grid grid-cols-3 text-[10px] sm:text-[11px] font-medium text-[#8E86B0]">
                  <span>Entry</span>
                  <span className="text-center">Expiry</span>
                  <span className="text-right">MTG 2×</span>
                </div>

                <div className="flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: accentHex }}
                  />
                  <div
                    className="h-[2px] flex-1"
                    style={{ backgroundColor: accentStrong }}
                  />
                  <span className="px-2 py-0.5 rounded-full bg-[#241E46] border border-purple-300/20 font-mono-tabular text-[10px] font-semibold text-[#C4B5FD] whitespace-nowrap shrink-0">
                    {expiryMinutes} min
                  </span>
                  <div
                    className="h-[2px] flex-1"
                    style={{ backgroundColor: accentStrong }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: accentHex }}
                  />
                  <div className="flex-1 border-t border-dashed border-[#4B4470]" />
                  <span className="w-3 h-3 rounded-full border border-dashed border-[#6E6696] shrink-0" />
                </div>

                <div className="grid grid-cols-3 font-mono-tabular text-xs sm:text-[13px] font-bold">
                  <span className="text-white">{entryHHMM}</span>
                  <span className="text-center text-white">{expiryHHMM}</span>
                  <span className="text-right text-[#8E86B0]">{mtgHHMM}</span>
                </div>

                {formattedEntryPrice !== null && (
                  <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px]">
                    <span className="text-[#8E86B0] font-medium">Entry Price</span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: accentHex }}
                    >
                      {formattedEntryPrice}
                    </span>
                  </div>
                )}
              </div>

              {/* SmartFlow Analysis Insight Card */}
              <div className="rounded-2xl bg-[#130F26]/95 border border-white/10 px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <svg
                      viewBox="0 0 28 12"
                      className="w-6 h-3 shrink-0"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="smartFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor={accentHex} />
                          <stop offset="100%" stopColor="#60A5FA" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M1 7 C6 2, 11 11, 17 5 C21 1, 24 6, 27 4"
                        fill="none"
                        stroke="url(#smartFlowGrad)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="font-display text-xs font-bold text-[#F8F7FC]">
                      B26 SmartFlow
                    </span>
                  </div>

                  <span className="font-mono-tabular text-[10px] text-[#9D95C0]">
                    {signalsList.length} signal{signalsList.length === 1 ? '' : 's'}
                  </span>
                </div>

                <p className="text-[11px] sm:text-xs leading-snug text-[#CBD5E1]">
                  {isOtc
                    ? isCall
                      ? `OTC Scanner confirmed ${displayPair} CALL setup at ${entryHHMM} (UTC+6).`
                      : `OTC Scanner confirmed ${displayPair} PUT setup at ${entryHHMM} (UTC+6).`
                    : isCall
                      ? `QUANTEX Future Engine queued ${displayPair} CALL at ${entryHHMM} (UTC+6).`
                      : `QUANTEX Future Engine queued ${displayPair} PUT at ${entryHHMM} (UTC+6).`}
                </p>

                {showMore && (
                  <p className="font-mono-tabular text-[10px] text-[#9D95C0] pt-0.5">
                    {jobResult?.result?.pairs_scanned
                      ? `${jobResult.result.pairs_scanned} pairs scanned · `
                      : ''}
                    Window {jobResult?.result?.start}–{jobResult?.result?.end} UTC+6 ·{' '}
                    {jobResult?.result?.level || config.level.toUpperCase()}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  className="morph-btn morph-secondary pl-3 pr-1.5 py-1 rounded-full inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E9D5FF] cursor-pointer touch-manipulation"
                >
                  <span className="morph-btn-label">{showMore ? 'Less' : 'More'}</span>
                  <span className="morph-orb w-5 h-5" aria-hidden="true">
                    {showMore ? (
                      <ChevronUp className="morph-arrow w-3 h-3 text-white" />
                    ) : (
                      <ChevronDown className="morph-arrow w-3 h-3 text-white" />
                    )}
                  </span>
                </button>
              </div>

              {/* Small Rectangular Live Candlestick Chart Box at Bottom of Future Result UI */}
              <div
                className="rounded-2xl bg-[#130F26]/95 border border-white/10 p-2 relative overflow-hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(192, 132, 252, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(192, 132, 252, 0.05) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              >
                <div
                  className={`relative w-full flex items-center justify-center ${
                    isOtc ? 'h-[136px]' : 'h-[56px] sm:h-[64px]'
                  }`}
                >
                  {isOtc ? (
                    <canvas
                      ref={otcChartCanvasRef}
                      aria-label="Live OTC candlestick chart"
                      className="w-full h-full block"
                    />
                  ) : svgLiveChartData.items.length > 0 ? (
                    <svg
                      viewBox="0 0 330 70"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full"
                    >
                      {svgLiveChartData.entryY !== null && (
                        <g>
                          <line
                            x1="6"
                            y1={svgLiveChartData.entryY}
                            x2="324"
                            y2={svgLiveChartData.entryY}
                            stroke={isCall ? '#94f024' : '#fb3c5c'}
                            strokeWidth="1.4"
                            strokeDasharray="4 4"
                          />
                          {formattedEntryPrice && (
                            <g
                              transform={`translate(6, ${Math.max(
                                2,
                                Math.min(54, svgLiveChartData.entryY - 7)
                              )})`}
                            >
                              <rect
                                width={Math.max(66, Math.ceil(formattedEntryPrice.length * 4.9 + 34))}
                                height="13"
                                rx="3"
                                fill={isCall ? 'rgba(148,240,36,0.22)' : 'rgba(251,60,92,0.22)'}
                                stroke={isCall ? '#94f024' : '#fb3c5c'}
                                strokeWidth="0.9"
                              />
                              <text
                                x="4"
                                y="9.5"
                                fill="#ffffff"
                                fontSize="7.5"
                                fontWeight="700"
                                fontFamily="monospace"
                              >
                                {`ENTRY ${formattedEntryPrice}`}
                              </text>
                            </g>
                          )}
                        </g>
                      )}

                      {svgLiveChartData.items.map((c, i) => {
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
                      {liveChartNotice || 'Loading live candlestick chart...'}
                    </span>
                  )}

                  {!isOtc && liveTickPrice !== null && (
                    <span className="absolute top-1 right-1.5 px-1.5 py-0.5 rounded bg-[#150D2D]/90 border border-purple-200/20 font-mono-tabular text-[9px] font-bold text-emerald-300">
                      {liveTickPrice}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Primary Bottom Button: New signal */}
            <button
              type="button"
              onClick={onNewSignal ?? onCancel}
              className="morph-btn morph-primary w-full rounded-full py-2 pl-5 pr-2 flex items-center justify-between gap-2 font-display text-sm sm:text-[15px] font-bold text-white cursor-pointer touch-manipulation"
            >
              <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
                <RefreshCw className="w-4 h-4 text-cyan-300" />
                <span>New signal</span>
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
