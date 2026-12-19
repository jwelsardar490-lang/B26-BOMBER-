import {
  quantexService,
  QuantexCandle,
  QuantexTick,
} from './quantexService';
import type { TradingPlatform } from '../types';

export interface GoldvestCandlesResponse {
  broker: string;
  symbol: string;
  timeframe: string;
  source?: string;
  candles: QuantexCandle[];
}

export interface GoldvestTicksResponse {
  broker: string;
  server_time: string;
  ticks: QuantexTick[];
}

export async function getGoldvestCandles(params: {
  pair: string;
  tf?: string;
  limit?: number;
}): Promise<GoldvestCandlesResponse> {
  const qs = new URLSearchParams({
    pair: params.pair,
    tf: (params.tf || 'M1').toUpperCase(),
    limit: String(params.limit ?? 60),
  });
  const res = await fetch(`/api/goldvest/candles?${qs.toString()}`, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const json = (await res.json()) as {
    ok?: boolean;
    data?: GoldvestCandlesResponse;
    error?: { message?: string };
  };
  if (!res.ok || !json?.ok || !json.data) {
    throw new Error(json?.error?.message || 'Unable to fetch GOLDVEST live candles.');
  }
  return json.data;
}

export async function getGoldvestTicks(pairs: string[]): Promise<GoldvestTicksResponse> {
  const cleanPairs = pairs.map((p) => p.trim()).filter(Boolean);
  if (cleanPairs.length === 0) {
    return { broker: 'goldvest', server_time: new Date().toISOString(), ticks: [] };
  }
  const qs = new URLSearchParams({ pairs: cleanPairs.join(',') });
  const res = await fetch(`/api/goldvest/ticks?${qs.toString()}`, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const json = (await res.json()) as {
    ok?: boolean;
    data?: GoldvestTicksResponse;
    error?: { message?: string };
  };
  if (!res.ok || !json?.ok || !json.data) {
    throw new Error(json?.error?.message || 'Unable to fetch GOLDVEST live ticks.');
  }
  return json.data;
}

export async function fetchLiveCandlesSmart(params: {
  pair: string;
  tf: string;
  limit?: number;
  platform?: TradingPlatform;
}): Promise<{ broker: string; symbol: string; timeframe: string; candles: QuantexCandle[] }> {
  const limit = params.limit ?? 55;
  if (params.platform === 'GOLDVEST') {
    try {
      const gv = await getGoldvestCandles({ pair: params.pair, tf: params.tf, limit });
      if (Array.isArray(gv.candles) && gv.candles.length >= 4) {
        return gv;
      }
    } catch {
      // Fall through to Quantex attempt if Goldvest upstream temporarily unavailable
    }
    return quantexService.getCandles({
      broker: 'quotex',
      pair: params.pair,
      tf: params.tf,
      limit,
    });
  }

  try {
    const qx = await quantexService.getCandles({
      broker: 'quotex',
      pair: params.pair,
      tf: params.tf,
      limit,
    });
    if (Array.isArray(qx.candles) && qx.candles.length > 0) {
      return qx;
    }
  } catch {
    // Plan blocked (403) or upstream error — use live market feed fallback
  }

  return getGoldvestCandles({ pair: params.pair, tf: params.tf, limit });
}

export async function fetchLiveTicksSmart(params: {
  pairs: string[];
  platform?: TradingPlatform;
}): Promise<{ broker: string; server_time: string; ticks: QuantexTick[] }> {
  if (params.platform === 'GOLDVEST') {
    try {
      const gv = await getGoldvestTicks(params.pairs);
      if (gv.ticks.some((t) => t.available)) {
        return gv;
      }
    } catch {
      // Fallback
    }
    return quantexService.getTicks(params.pairs, 'quotex');
  }

  try {
    const qx = await quantexService.getTicks(params.pairs, 'quotex');
    if (qx.ticks?.some((t) => t.available)) {
      return qx;
    }
  } catch {
    // Plan blocked (403) or upstream error — fall back cleanly
  }

  return getGoldvestTicks(params.pairs);
}

export function inferPriceDecimals(prices: number[], fallback = 2): number {
  const valid = prices.filter((p) => Number.isFinite(p) && p > 0);
  if (valid.length === 0) return fallback;
  const sample = valid[valid.length - 1];
  if (sample >= 1000) return 2;
  if (sample >= 20) return 3;
  if (sample < 5) return 5;
  return fallback;
}
