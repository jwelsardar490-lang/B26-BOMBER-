import {
  findOtcAssetMeta,
  getOtcCatalogAssets,
  MarketCatalogItem,
} from '../data/marketPairs';
import type {
  QuantexCandle,
  QuantexFutureJob,
  QuantexLiveSignal,
  QuantexTick,
} from './quantexService';
import { analyzeMarketConfluence } from './technicalConfluenceEngine';

export type OtcCategory = 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

export interface OtcMarketInstrument {
  symbol: string;
  name: string;
  category: OtcCategory;
  isOtc: true;
  decimals: number;
  base: string;
  quote: string;
  ticker?: string;
  region?: string;
  basePrice: number;
}

export interface OtcCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface DrawOtcChartOptions {
  height?: number;
  visibleCount?: number;
  isDark?: boolean;
  decimals?: number;
  entryPrice?: number;
  direction?: 'CALL' | 'PUT';
  goldvestTheme?: boolean;
}

export interface OtcTick {
  symbol: string;
  price: number;
  timestamp: number;
}

export const OTC_MARKETS: Record<OtcCategory, OtcMarketInstrument[]> = {
  forex: [
    { symbol: 'EUR/USD OTC', name: 'Euro / US Dollar OTC', category: 'forex', isOtc: true, base: 'EUR', quote: 'USD', decimals: 5, basePrice: 1.0852 },
    { symbol: 'GBP/USD OTC', name: 'British Pound / US Dollar OTC', category: 'forex', isOtc: true, base: 'GBP', quote: 'USD', decimals: 5, basePrice: 1.2674 },
    { symbol: 'USD/JPY OTC', name: 'US Dollar / Japanese Yen OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'JPY', decimals: 3, basePrice: 151.42 },
    { symbol: 'AUD/USD OTC', name: 'Australian Dollar / US Dollar OTC', category: 'forex', isOtc: true, base: 'AUD', quote: 'USD', decimals: 5, basePrice: 0.6548 },
    { symbol: 'USD/CAD OTC', name: 'US Dollar / Canadian Dollar OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'CAD', decimals: 5, basePrice: 1.3895 },
    { symbol: 'USD/CHF OTC', name: 'US Dollar / Swiss Franc OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'CHF', decimals: 5, basePrice: 0.8812 },
    { symbol: 'NZD/USD OTC', name: 'New Zealand Dollar / US Dollar OTC', category: 'forex', isOtc: true, base: 'NZD', quote: 'USD', decimals: 5, basePrice: 0.5942 },
    { symbol: 'EUR/GBP OTC', name: 'Euro / British Pound OTC', category: 'forex', isOtc: true, base: 'EUR', quote: 'GBP', decimals: 5, basePrice: 0.8562 },
    { symbol: 'EUR/JPY OTC', name: 'Euro / Japanese Yen OTC', category: 'forex', isOtc: true, base: 'EUR', quote: 'JPY', decimals: 3, basePrice: 164.31 },
    { symbol: 'GBP/JPY OTC', name: 'British Pound / Japanese Yen OTC', category: 'forex', isOtc: true, base: 'GBP', quote: 'JPY', decimals: 3, basePrice: 191.88 },
    { symbol: 'USD/BDT OTC', name: 'US Dollar / Bangladeshi Taka OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'BDT', decimals: 3, basePrice: 131.35 },
    { symbol: 'USD/INR OTC', name: 'US Dollar / Indian Rupee OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'INR', decimals: 4, basePrice: 101.9265 },
    { symbol: 'USD/PKR OTC', name: 'US Dollar / Pakistani Rupee OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'PKR', decimals: 2, basePrice: 288.29 },
    { symbol: 'USD/BRL OTC', name: 'US Dollar / Brazilian Real OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'BRL', decimals: 5, basePrice: 0.17205 },
    { symbol: 'USD/ARS OTC', name: 'US Dollar / Argentine Peso OTC', category: 'forex', isOtc: true, base: 'USD', quote: 'ARS', decimals: 2, basePrice: 1744.6 },
  ],
  crypto: [
    { symbol: 'BTC/USD OTC', name: 'Bitcoin OTC', category: 'crypto', isOtc: true, base: 'BTC', quote: 'USD', ticker: 'BTC', decimals: 2, basePrice: 96420.5 },
    { symbol: 'ETH/USD OTC', name: 'Ethereum OTC', category: 'crypto', isOtc: true, base: 'ETH', quote: 'USD', ticker: 'ETH', decimals: 2, basePrice: 3425.8 },
    { symbol: 'SOL/USD OTC', name: 'Solana OTC', category: 'crypto', isOtc: true, base: 'SOL', quote: 'USD', ticker: 'SOL', decimals: 2, basePrice: 214.65 },
    { symbol: 'XRP/USD OTC', name: 'Ripple OTC', category: 'crypto', isOtc: true, base: 'XRP', quote: 'USD', ticker: 'XRP', decimals: 4, basePrice: 2.3845 },
  ],
  commodities: [
    { symbol: 'GOLD OTC', name: 'Gold Spot OTC', category: 'commodities', isOtc: true, base: 'XAU', quote: 'USD', ticker: 'XAU', decimals: 2, basePrice: 2654.4 },
    { symbol: 'SILVER OTC', name: 'Silver Spot OTC', category: 'commodities', isOtc: true, base: 'XAG', quote: 'USD', ticker: 'XAG', decimals: 3, basePrice: 31.245 },
    { symbol: 'CRUDE OIL OTC', name: 'Crude Oil WTI OTC', category: 'commodities', isOtc: true, base: 'WTI', quote: 'USD', ticker: 'WTI', decimals: 2, basePrice: 70.42 },
  ],
  stocks: [
    { symbol: 'AAPL OTC', name: 'Apple Inc. OTC', category: 'stocks', isOtc: true, base: 'AAPL', quote: 'USD', ticker: 'AAPL', decimals: 2, basePrice: 229.85 },
    { symbol: 'TSLA OTC', name: 'Tesla Inc. OTC', category: 'stocks', isOtc: true, base: 'TSLA', quote: 'USD', ticker: 'TSLA', decimals: 2, basePrice: 348.2 },
    { symbol: 'NVDA OTC', name: 'NVIDIA Corp. OTC', category: 'stocks', isOtc: true, base: 'NVDA', quote: 'USD', ticker: 'NVDA', decimals: 2, basePrice: 138.65 },
  ],
  indices: [
    { symbol: 'US500 OTC', name: 'S&P 500 Index OTC', category: 'indices', isOtc: true, base: 'US500', quote: 'USD', region: 'US', decimals: 1, basePrice: 6042.5 },
    { symbol: 'NAS100 OTC', name: 'Nasdaq 100 Index OTC', category: 'indices', isOtc: true, base: 'NAS100', quote: 'USD', region: 'US', decimals: 1, basePrice: 21380.4 },
  ],
};

export const ALL_OTC_INSTRUMENTS: OtcMarketInstrument[] = [
  ...OTC_MARKETS.forex,
  ...OTC_MARKETS.crypto,
  ...OTC_MARKETS.commodities,
  ...OTC_MARKETS.stocks,
  ...OTC_MARKETS.indices,
];

export const OTC_SCANNER_STAGES = [
  'Activating OTC Scanner',
  'Scanning OTC Price Action',
  'Evaluating Structure & Levels',
  'Preparing Terminal Result',
] as const;

export const OTC_SCAN_STAGES = OTC_SCANNER_STAGES;

export const otcSignalState = {
  marketType: 'OTC' as const,
  selectedPair: 'EUR/USD OTC',
  timeframe: '1M',
  entryMode: 'Next Candle Open',
  expiry: '1 Minute',
  isScanning: false,
  stageIndex: 0,
  stages: [...OTC_SCANNER_STAGES],
  result: null as QuantexLiveSignal | null,
};

export const terminalState = {
  marketMode: 'OTC' as 'REAL' | 'OTC',
  category: 'all' as 'all' | OtcCategory,
  selectedAsset: OTC_MARKETS.forex[0] as OtcMarketInstrument | null,
  timeframe: '1M',
};

export function findOtcInstrument(symbol: string): OtcMarketInstrument | undefined {
  const normalized = symbol.trim().toUpperCase();
  return ALL_OTC_INSTRUMENTS.find((item) => item.symbol.toUpperCase() === normalized);
}

export function getFilteredAssets<
  T extends { symbol: string; name?: string; category?: string; isOtc?: boolean },
>(
  assets: T[],
  marketMode: 'REAL' | 'OTC',
  category: string = 'all',
  query: string = ''
): T[] {
  const q = query.trim().toLowerCase();

  return assets.filter((asset) => {
    const isOtcAsset = Boolean(asset.isOtc) || /\bOTC\b/i.test(asset.symbol);
    const matchesMode = marketMode === 'OTC' ? isOtcAsset : !isOtcAsset;
    const matchesCategory = category === 'all' || asset.category === category;
    const matchesQuery =
      !q ||
      asset.symbol.toLowerCase().includes(q) ||
      (asset.name && asset.name.toLowerCase().includes(q));

    return matchesMode && matchesCategory && matchesQuery;
  });
}

export function setMarketMode(
  mode: 'REAL' | 'OTC',
  catalog: OtcMarketInstrument[] = ALL_OTC_INSTRUMENTS
): OtcMarketInstrument[] {
  if (mode !== 'REAL' && mode !== 'OTC') return [];
  terminalState.marketMode = mode;

  const filtered = getFilteredAssets(catalog, mode, terminalState.category);
  if (filtered.length > 0) {
    terminalState.selectedAsset = filtered[0];
  }
  return filtered;
}

export function createOtcCandleSeries(
  basePrice: number,
  decimals = 5,
  count = 40
): OtcCandle[] {
  const candles: OtcCandle[] = [];
  let current = Number(basePrice) || 1.085;
  const stepScale = Math.pow(10, -decimals);

  for (let i = 0; i < count; i++) {
    const open = current;
    const delta = (Math.random() - 0.495) * stepScale * 18;
    const close = Math.max(stepScale * 10, open + delta);
    const wickPad = (Math.random() * 10 + 2) * stepScale;
    const high = Math.max(open, close) + wickPad;
    const low = Math.max(stepScale * 5, Math.min(open, close) - wickPad);

    candles.push({
      time: Date.now() - (count - i) * 60000,
      open: Number(open.toFixed(decimals)),
      high: Number(high.toFixed(decimals)),
      low: Number(low.toFixed(decimals)),
      close: Number(close.toFixed(decimals)),
    });
    current = close;
  }
  return candles;
}

export function inferOtcDecimals(prices: number[], fallback = 5): number {
  let best = fallback;
  for (const p of prices) {
    if (!Number.isFinite(p)) continue;
    const s = String(p);
    const dot = s.indexOf('.');
    if (dot >= 0) {
      best = Math.max(best, Math.min(6, s.length - dot - 1));
    }
  }
  return best;
}

export function quantexCandlesToOtc(
  candles: QuantexCandle[],
  tick?: QuantexTick | null
): OtcCandle[] {
  const mapped: OtcCandle[] = candles.map((c) => ({
    time: c.epoch > 1e12 ? c.epoch : c.epoch * 1000,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));

  if (tick?.available && Number.isFinite(tick.price)) {
    const tickCandle = tick.candle;
    const tickTimeMs = tickCandle
      ? tickCandle.epoch > 1e12
        ? tickCandle.epoch
        : tickCandle.epoch * 1000
      : tick.epoch_ms || Date.now();

    if (mapped.length === 0) {
      if (tickCandle) {
        mapped.push({
          time: tickTimeMs,
          open: tickCandle.open,
          high: tickCandle.high,
          low: tickCandle.low,
          close: tick.price,
        });
      } else {
        mapped.push({
          time: tickTimeMs,
          open: tick.price,
          high: tick.price,
          low: tick.price,
          close: tick.price,
        });
      }
      return mapped;
    }

    const last = mapped[mapped.length - 1];
    if (tickCandle && tickTimeMs > last.time) {
      mapped.push({
        time: tickTimeMs,
        open: tickCandle.open,
        high: Math.max(tickCandle.high, tick.price),
        low: Math.min(tickCandle.low, tick.price),
        close: tick.price,
      });
    } else {
      last.close = tick.price;
      if (tick.price > last.high) last.high = tick.price;
      if (tick.price < last.low) last.low = tick.price;
    }
  }

  return mapped;
}

export function applyLiveTick(
  candles: OtcCandle[],
  decimals = 5,
  startNewCandle = false
): OtcCandle[] {
  if (!Array.isArray(candles) || candles.length === 0) return candles;
  const stepScale = Math.pow(10, -decimals);
  const next = candles.map((c) => ({ ...c }));
  const last = next[next.length - 1];

  if (startNewCandle) {
    const open = last.close;
    const delta = (Math.random() - 0.495) * stepScale * 10;
    const close = Number(Math.max(stepScale * 10, open + delta).toFixed(decimals));
    const wickPad = (Math.random() * 5 + 2) * stepScale;
    next.push({
      time: Date.now(),
      open,
      high: Number((Math.max(open, close) + wickPad).toFixed(decimals)),
      low: Number(Math.max(stepScale * 5, Math.min(open, close) - wickPad).toFixed(decimals)),
      close,
    });
    if (next.length > 80) next.shift();
    return next;
  }

  const nextClose = Number(
    Math.max(stepScale * 10, last.close + (Math.random() - 0.495) * stepScale * 9).toFixed(decimals)
  );
  last.close = nextClose;
  if (nextClose > last.high) last.high = nextClose;
  if (nextClose < last.low) last.low = Math.max(stepScale * 5, nextClose);
  return next;
}

export function drawOtcChart(
  canvas: HTMLCanvasElement | null,
  candles: OtcCandle[],
  options: DrawOtcChartOptions = {}
): void {
  if (!canvas || !Array.isArray(candles) || !candles.length) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(220, canvas.clientWidth || rect.width || 320);
  const height = options.height || canvas.clientHeight || rect.height || 220;

  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const visibleCount = Math.max(12, Math.min(candles.length, options.visibleCount || 28));
  const slice = candles.slice(-visibleCount);

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  for (const c of slice) {
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
  }
  if (typeof options.entryPrice === 'number' && Number.isFinite(options.entryPrice)) {
    if (options.entryPrice < minPrice) minPrice = options.entryPrice;
    if (options.entryPrice > maxPrice) maxPrice = options.entryPrice;
  }
  const pad = Math.max((maxPrice - minPrice) * 0.14, 1e-5);
  minPrice -= pad;
  maxPrice += pad;

  const rightPad = 62;
  const plotW = Math.max(120, width - rightPad - 12);
  const plotH = Math.max(40, height - 24);
  const stepX = plotW / slice.length;
  const candleW = Math.max(4, Math.min(14, stepX * 0.62));

  const toY = (price: number) => 12 + ((maxPrice - price) / (maxPrice - minPrice)) * plotH;

  const isGold = Boolean(options.goldvestTheme);
  const bullColor = isGold ? '#E2B957' : '#059669';
  const bearColor = isGold ? '#F43F5E' : '#ef4444';

  // Grid lines
  ctx.strokeStyle = isGold
    ? 'rgba(226, 185, 87, 0.12)'
    : options.isDark !== false
      ? 'rgba(148,163,184,0.14)'
      : 'rgba(24,33,47,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = 12 + (plotH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(width - rightPad, y);
    ctx.stroke();
  }

  const decimals = options.decimals ?? 5;

  // Candlesticks (drawn first so ENTRY line & badge render cleanly on top)
  slice.forEach((c, idx) => {
    const x = 8 + idx * stepX + stepX * 0.5;
    const isBull = c.close >= c.open;
    const color = isBull ? bullColor : bearColor;

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, toY(c.high));
    ctx.lineTo(x, toY(c.low));
    ctx.stroke();

    const openY = toY(c.open);
    const closeY = toY(c.close);
    const top = Math.min(openY, closeY);
    const bodyH = Math.max(2, Math.abs(closeY - openY));

    ctx.fillStyle = color;
    ctx.fillRect(x - candleW / 2, top, candleW, bodyH);
  });

  // Horizontal Entry Price Reference Line + Badge on top
  if (typeof options.entryPrice === 'number' && Number.isFinite(options.entryPrice)) {
    const entryY = toY(options.entryPrice);
    if (entryY >= 6 && entryY <= height - 6) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      const entryColor = isGold
        ? options.direction === 'CALL'
          ? '#4ADE80'
          : options.direction === 'PUT'
            ? '#FB7185'
            : '#E2B957'
        : options.direction === 'CALL'
          ? '#94f024'
          : options.direction === 'PUT'
            ? '#fb3c5c'
            : '#818cf8';
      ctx.strokeStyle = entryColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(8, entryY);
      ctx.lineTo(width - rightPad, entryY);
      ctx.stroke();

      ctx.setLineDash([]);
      const entryLabel = `ENTRY ${options.entryPrice.toFixed(decimals)}`;
      ctx.font = '700 8.5px monospace';
      const badgeW = Math.max(46, Math.ceil(ctx.measureText(entryLabel).width) + 10);
      const badgeY = Math.max(2, Math.min(height - 17, entryY - 8));
      ctx.fillStyle = isGold
        ? 'rgba(29, 18, 4, 0.94)'
        : options.isDark !== false
          ? 'rgba(11, 15, 29, 0.92)'
          : 'rgba(255, 255, 255, 0.94)';
      ctx.fillRect(8, badgeY, badgeW, 15);
      ctx.fillStyle = isGold
        ? 'rgba(226, 185, 87, 0.16)'
        : options.direction === 'CALL'
          ? 'rgba(148,240,36,0.22)'
          : 'rgba(251,60,92,0.22)';
      ctx.fillRect(8, badgeY, badgeW, 15);
      ctx.strokeStyle = entryColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(8, badgeY, badgeW, 15);
      ctx.fillStyle = options.isDark !== false ? '#ffffff' : '#0f172a';
      ctx.fillText(entryLabel, 13, badgeY + 10.5);
      ctx.restore();
    }
  }

  // Current price tag on right axis
  const lastCandle = slice[slice.length - 1];
  const rawLastY = toY(lastCandle.close);
  const lastY = Math.max(12, Math.min(height - 12, rawLastY));
  const lastIsBull = lastCandle.close >= lastCandle.open;
  ctx.fillStyle = isGold
    ? lastIsBull
      ? '#B48126'
      : '#BE123C'
    : lastIsBull
      ? '#059669'
      : '#ef4444';
  ctx.fillRect(width - rightPad, lastY - 10, rightPad - 4, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 10px monospace';
  ctx.fillText(lastCandle.close.toFixed(decimals), width - rightPad + 5, lastY + 3);
}

export function startOtcSignalScanner(
  onStageChange?: (stageIndex: number, stageLabel: string) => void,
  onComplete?: (payload: {
    marketType: 'OTC';
    pair: string;
    timeframe: string;
    entry: string;
    expiry: string;
  }) => void
): () => void {
  if (otcSignalState.isScanning) return () => undefined;
  otcSignalState.isScanning = true;
  otcSignalState.stageIndex = 0;

  const timer = window.setInterval(() => {
    otcSignalState.stageIndex += 1;
    if (typeof onStageChange === 'function') {
      onStageChange(
        otcSignalState.stageIndex,
        otcSignalState.stages[otcSignalState.stageIndex] ?? ''
      );
    }
    if (otcSignalState.stageIndex >= otcSignalState.stages.length - 1) {
      window.clearInterval(timer);
      otcSignalState.isScanning = false;
      if (typeof onComplete === 'function') {
        onComplete({
          marketType: otcSignalState.marketType,
          pair: otcSignalState.selectedPair,
          timeframe: otcSignalState.timeframe,
          entry: otcSignalState.entryMode,
          expiry: otcSignalState.expiry,
        });
      }
    }
  }, 550);

  return () => {
    window.clearInterval(timer);
    otcSignalState.isScanning = false;
  };
}

export function buildOtcSignalPayload(
  asset: Pick<OtcMarketInstrument, 'symbol' | 'category'>,
  timeframe: string,
  entryMode?: string,
  expiry?: string
) {
  return {
    market: 'OTC' as const,
    symbol: asset.symbol,
    category: asset.category,
    timeframe,
    entry: entryMode || 'Next Candle Open',
    expiry: expiry || '1 Minute',
    timestamp: new Date().toISOString(),
  };
}

export type OtcWsStatus =
  | 'Connecting'
  | 'Live'
  | 'Reconnecting'
  | 'Disconnected'
  | 'Unavailable';

export function attachOtcWebSocket(config: {
  url?: string;
  symbol: string;
  timeframe?: string;
  decimals?: number;
  onTick?: (tick: OtcTick) => void;
  onStatusChange?: (status: OtcWsStatus, detail?: string) => void;
}): { disconnect: () => void } | null {
  const { url, symbol, timeframe = '1M', decimals = 5, onTick, onStatusChange } = config || {};

  if (!url || typeof url !== 'string' || !url.startsWith('wss://')) {
    onStatusChange?.('Unavailable', 'No valid wss:// endpoint provided.');
    return null;
  }

  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let closedManually = false;

  const connect = () => {
    if (closedManually) return;
    onStatusChange?.('Connecting', `Connecting to ${symbol || 'OTC'} stream...`);

    try {
      socket = new WebSocket(url);
    } catch (err) {
      onStatusChange?.(
        'Unavailable',
        err instanceof Error ? err.message : 'WebSocket initialization failed.'
      );
      return;
    }

    socket.onopen = () => {
      onStatusChange?.('Live', 'Connected to OTC stream.');
      try {
        socket?.send(
          JSON.stringify({
            action: 'subscribe',
            market: 'OTC',
            symbol,
            timeframe,
          })
        );
      } catch {
        // Ignore send errors if socket closes immediately
      }
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data));
        const rawPrice = payload?.price ?? payload?.close ?? payload?.last ?? payload?.tick;
        const price = Number(rawPrice);
        if (!Number.isFinite(price) || price <= 0) return;
        onTick?.({
          symbol: payload?.symbol || symbol,
          price: Number(price.toFixed(decimals)),
          timestamp: payload?.timestamp || Date.now(),
        });
      } catch {
        // Ignore malformed non-JSON heartbeat frames
      }
    };

    socket.onerror = () => {
      onStatusChange?.('Unavailable', 'OTC WebSocket connection error.');
    };

    socket.onclose = () => {
      if (closedManually) {
        onStatusChange?.('Disconnected', 'Stream closed.');
        return;
      }
      onStatusChange?.('Reconnecting', 'Reconnecting in 3 seconds...');
      reconnectTimer = setTimeout(connect, 3000);
    };
  };

  connect();

  return {
    disconnect() {
      closedManually = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket && socket.readyState <= WebSocket.OPEN) {
        socket.close();
      }
    },
  };
}

function tfToMinutes(tf: string): number {
  const num = Number(tf.replace(/^\D+/, ''));
  return Number.isFinite(num) && num > 0 ? num : 1;
}

export function evaluateOtcLiveSignal(options: {
  mode: 'auto' | 'manual';
  pairSymbol?: string;
  timeframe: string;
  strategy?: string;
  platform?: 'QUOTEX' | 'GOLDVEST';
  seedCandles?: OtcCandle[];
  decimalsOverride?: number;
  payoutOverride?: number;
  aiOverride?: {
    direction: 'CALL' | 'PUT';
    confidence: number;
    strategyLabel?: string;
    reasoning?: string;
    aiConfirmed?: boolean;
  } | null;
}): {
  asset: MarketCatalogItem;
  candles: OtcCandle[];
  entryPrice: number;
  decimals: number;
  signal: QuantexLiveSignal;
} {
  const allOtc = getOtcCatalogAssets();
  const asset =
    options.mode === 'auto' && !options.pairSymbol
      ? allOtc[Math.floor(Math.random() * Math.min(10, allOtc.length))]
      : findOtcAssetMeta(options.pairSymbol);

  const hasValidSeed =
    Array.isArray(options.seedCandles) && options.seedCandles.length >= 4;

  const candles = hasValidSeed
    ? options.seedCandles!.slice(-50).map((c) => ({ ...c }))
    : createOtcCandleSeries(asset.basePrice, asset.decimals, 40);

  const decimals = options.decimalsOverride ?? asset.decimals;
  const confluence = analyzeMarketConfluence(candles, options.strategy, options.platform);

  const direction: 'CALL' | 'PUT' =
    options.aiOverride?.direction ?? confluence.direction;

  const entryPrice = Number(
    (candles[candles.length - 1]?.close ?? asset.basePrice).toFixed(decimals)
  );

  const tfMin = tfToMinutes(options.timeframe);
  const now = new Date();
  const nextMinute = new Date(now.getTime());
  nextMinute.setSeconds(0, 0);
  nextMinute.setMinutes(nextMinute.getMinutes() + 1);
  const expiryDate = new Date(nextMinute.getTime() + tfMin * 60_000);

  const payout = options.payoutOverride ?? asset.payout;
  const confidence = Math.min(
    97,
    Math.max(76, Math.round(options.aiOverride?.confidence ?? confluence.confidence))
  );
  const strategyLabel =
    options.aiOverride?.strategyLabel || confluence.strategySummary;
  const goldvestNote =
    options.platform === 'GOLDVEST'
      ? options.aiOverride?.reasoning ||
        `${confluence.marketStructure} · ${confluence.srContext} (RSI ${confluence.indicators.rsi14}, ${
          confluence.indicators.ema9 >= confluence.indicators.ema21 ? 'EMA9>21' : 'EMA9<21'
        })`
      : undefined;

  const signal: QuantexLiveSignal = {
    id: `otc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    broker: options.platform === 'GOLDVEST' ? 'goldvest' : 'quotex',
    pair: asset.symbol,
    name: asset.displayLabel,
    market: 'otc',
    timeframe: options.timeframe,
    direction,
    entry_at: nextMinute.toISOString(),
    expiry_at: expiryDate.toISOString(),
    entry_epoch: Math.floor(nextMinute.getTime() / 1000),
    entry_price: entryPrice,
    payout,
    confidence,
    strategy: strategyLabel,
    ...(goldvestNote
      ? {
          analysis_note: goldvestNote,
          ai_confirmed: Boolean(options.aiOverride?.aiConfirmed),
        }
      : {}),
    mode: options.mode,
    status: 'running',
    result: null,
  };

  return { asset, candles, entryPrice, decimals, signal };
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

export function generateOtcFutureJob(params: {
  pairSymbol: string | null;
  start: string;
  end: string;
  direction: 'both' | 'call' | 'put';
  level: 'high' | 'medium';
  filter: 'non' | 'mtg1' | 'mtg2';
  timeframe: number;
  platform?: 'QUOTEX' | 'GOLDVEST';
  candlesByPair?: Record<string, OtcCandle[]>;
  aiPrimaryVerdict?: { pair: string; direction: 'CALL' | 'PUT' } | null;
}): QuantexFutureJob {
  const allOtc = getOtcCatalogAssets();
  const goldPriority = new Set(['GOLD OTC', 'SILVER OTC', 'CRUDE OIL OTC', 'EUR/USD OTC', 'BTC/USD OTC']);
  const orderedOtc =
    params.platform === 'GOLDVEST'
      ? [...allOtc].sort((a, b) => Number(goldPriority.has(b.symbol)) - Number(goldPriority.has(a.symbol)))
      : allOtc;
  const baseCandidates = params.pairSymbol
    ? [findOtcAssetMeta(params.pairSymbol)]
    : orderedOtc.slice(0, 12);

  // If live OTC candles are provided, rank pairs by highest multi-strategy confluence score
  const candidates = [...baseCandidates].sort((a, b) => {
    const cA = params.candlesByPair?.[a.symbol];
    const cB = params.candlesByPair?.[b.symbol];
    const scoreA =
      cA && cA.length >= 8
        ? analyzeMarketConfluence(cA, undefined, params.platform).confluenceScore
        : 0;
    const scoreB =
      cB && cB.length >= 8
        ? analyzeMarketConfluence(cB, undefined, params.platform).confluenceScore
        : 0;
    return scoreB - scoreA;
  });

  const startMin = parseHHMMToMinutes(params.start);
  let endMin = parseHHMMToMinutes(params.end);
  if (endMin <= startMin) endMin = startMin + 90;
  const targetCount = params.pairSymbol ? 4 : 6;
  const step = Math.max(params.timeframe, 2);

  const signals: Array<{ pair: string; time: string; direction: 'CALL' | 'PUT' }> = [];

  for (let i = 0; i < targetCount; i++) {
    const asset = candidates[i % candidates.length];
    const liveSeries = params.candlesByPair?.[asset.symbol];
    const baseSeries =
      liveSeries && liveSeries.length >= 8
        ? liveSeries
        : createOtcCandleSeries(asset.basePrice, asset.decimals, 40);

    const windowOffset = Math.min(Math.max(0, baseSeries.length - 16), i * 4);
    const slice = baseSeries.slice(
      Math.max(0, baseSeries.length - 40 - windowOffset),
      baseSeries.length - windowOffset
    );
    const confluence = analyzeMarketConfluence(
      slice.length >= 8 ? slice : baseSeries,
      undefined,
      params.platform
    );

    let dir: 'CALL' | 'PUT' =
      i === 0 &&
      params.aiPrimaryVerdict &&
      params.aiPrimaryVerdict.pair === asset.symbol
        ? params.aiPrimaryVerdict.direction
        : confluence.direction;

    if (params.direction === 'call') dir = 'CALL';
    if (params.direction === 'put') dir = 'PUT';

    const entryMin = startMin + i * step;
    if (entryMin > endMin && signals.length > 0) break;

    signals.push({
      pair: asset.symbol,
      time: minutesToHHMM(entryMin),
      direction: dir,
    });
  }

  return {
    id: `otc_job_${Date.now()}`,
    type: 'future',
    status: 'done',
    created_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    result: {
      mode: 'otc',
      broker: 'quotex',
      timezone: 6,
      date: new Date().toISOString().slice(0, 10),
      timeframe: `M${params.timeframe || 1}`,
      start: params.start,
      end: params.end,
      filter: params.filter,
      direction: params.direction,
      level: params.level,
      pairs_scanned: candidates.length,
      reason: null,
      signals,
    },
  };
}
