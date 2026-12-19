export type QuantexBrokerId =
  | 'quotex'
  | 'tradowix'
  | 'binolla'
  | 'olymptrade'
  | 'pocketoption';

export interface QuantexStatusData {
  status: string;
  api_version: string;
  server_time: string;
  components?: Record<string, string>;
  keyConfigured?: boolean;
}

export interface QuantexBrokerInfo {
  id: QuantexBrokerId;
  name: string;
  status: string;
  pairs: number;
  open_pairs: number;
  markets: ('live' | 'otc')[];
  updated_at: string;
}

export interface QuantexPair {
  symbol: string;
  name: string;
  displayLabel: string;
  market: 'otc' | 'live';
  category: string;
  open: boolean;
  payout: number;
  updated_at: string;
}

export interface QuantexPayoutItem {
  symbol: string;
  name: string;
  market: 'otc' | 'live';
  payout: number;
  open: boolean;
  updated_at: string;
}

export interface QuantexCandle {
  time: string;
  chart_open?: boolean;
  epoch: number;
  open: number;
  high: number;
  low: number;
  close: number;
  payout?: number;
  volume?: number;
}

export interface QuantexTick {
  symbol: string;
  available: boolean;
  price: number;
  bid?: number;
  ask?: number;
  time: string;
  epoch_ms: number;
  fresh: boolean;
  candle?: {
    timeframe: string;
    time: string;
    epoch: number;
    open: number;
    high: number;
    low: number;
    close: number;
    seconds_left: number;
  };
}

export interface QuantexStrategy {
  key: string;
  name: string;
}

export interface QuantexLiveSignal {
  id: string;
  broker: string;
  pair: string;
  name?: string;
  market: 'otc' | 'live' | string;
  timeframe: string;
  direction: 'CALL' | 'PUT';
  entry_at: string;
  expiry_at: string;
  entry_epoch?: number;
  payout?: number;
  confidence?: number;
  strategy?: string;
  analysis_note?: string;
  ai_confirmed?: boolean;
  mode: 'auto' | 'manual' | string;
  mtg_steps?: number;
  runner_id?: string | null;
  status: 'pending' | 'running' | 'settled' | string;
  result?: 'WIN' | 'LOSS' | 'DRAW' | 'NO_DATA' | null;
  mtg_level?: number | null;
  result_at?: string | null;
  entry_price?: number | null;
}

export interface QuantexFutureSignalItem {
  pair: string;
  time: string;
  time_utc?: string;
  direction?: 'CALL' | 'PUT';
}

export interface QuantexFutureJob {
  id: string;
  type: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  created_at: string;
  finished_at: string | null;
  params?: Record<string, unknown>;
  error?: {
    code?: string;
    message?: string;
  } | null;
  result?: {
    mode: string;
    broker: string;
    timezone: number;
    date: string;
    timeframe: string;
    start: string;
    end: string;
    filter?: string;
    direction?: string;
    level?: string;
    pairs_scanned?: number;
    reason?: string | null;
    signals: QuantexFutureSignalItem[];
  };
}

export interface QuantexKeyStatus {
  configured: boolean;
  source: 'env' | 'admin_runtime' | 'none';
  maskedPrefix: string | null;
}

export interface QuantexEndpointCheck {
  name: string;
  ok: boolean;
  httpStatus: number;
  code: string | null;
  message: string | null;
}

export class QuantexApiError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly retryAfter?: number;

  constructor(code: string, message: string, httpStatus: number, retryAfter?: number) {
    super(message);
    this.name = 'QuantexApiError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.retryAfter = retryAfter;
  }
}

export function formatPairDisplay(symbol: string, rawName?: string): string {
  if (rawName) {
    const cleaned = rawName.replace(/\s*\((?:OTC|LIVE)\)\s*$/i, '').trim();
    if (cleaned) return cleaned;
  }
  const baseSymbol = symbol.replace(/(_otc|-otc|_live|-live)$/i, '');
  if (/^[A-Za-z]{6}$/.test(baseSymbol)) {
    return `${baseSymbol.slice(0, 3).toUpperCase()}/${baseSymbol.slice(3, 6).toUpperCase()}`;
  }
  return baseSymbol.toUpperCase();
}

export function mapQuantexFriendlyError(
  code: string,
  rawMessage: string,
  httpStatus: number,
  retryAfter?: number
): string {
  switch (code) {
    case 'api_key_not_configured':
      return 'QUANTEX API key (QX_API_KEY) is not configured on the server yet. Add QX_API_KEY in server secrets or via Admin Panel → Settings.';
    case 'unauthenticated':
    case 'invalid_api_key':
      return 'Invalid QUANTEX API key (401). Verify QX_API_KEY on the server.';
    case 'key_revoked':
    case 'key_expired':
    case 'account_suspended':
      return 'Your QUANTEX API key is revoked, expired, or suspended (403).';
    case 'insufficient_scope':
      return 'API key permission scope does not allow this action (403). Enable the required scope in your QUANTEX key settings.';
    case 'plan_upgrade_required':
      return 'Your current QUANTEX API plan does not include this endpoint (403). A higher QUANTEX plan is required.';
    case 'history_limit':
      return 'Requested candle history goes beyond your QUANTEX plan limit (403).';
    case 'broker_not_in_plan':
      return 'QUOTEX is not included in your active QUANTEX plan (403).';
    case 'market_closed':
      return 'Market is currently closed or has no fresh candles right now.';
    case 'pair_not_found':
      return 'Selected pair is currently unavailable at QUOTEX.';
    case 'ticks_not_supported':
      return 'Live tick feed is not supported on this broker feed; using candle data.';
    case 'ml_learning':
      return 'QUANTEX ML future engine is still learning this timeframe. Try again in a few minutes or use New AI system.';
    case 'rate_limited':
      return `Rate limit reached (429). Please wait ${retryAfter ?? 5}s and try again.`;
    case 'quota_exceeded':
      return 'Monthly QUANTEX API quota exceeded (429).';
    case 'too_many_jobs':
      return 'Another Future Signal job is already running on your QUANTEX account. Please wait a moment and retry.';
    case 'network_timeout':
    case 'upstream_unreachable':
      return rawMessage;
    default:
      if (httpStatus === 401) return 'Authentication failed with QUANTEX API (401).';
      if (httpStatus === 403) return rawMessage || 'Permission denied by QUANTEX API plan (403).';
      if (httpStatus === 429) return rawMessage || 'Too many requests to QUANTEX API (429).';
      return rawMessage || `QUANTEX API request failed (HTTP ${httpStatus}).`;
  }
}

async function requestBackend<T>(
  path: string,
  options?: RequestInit
): Promise<{ data: T; raw: Record<string, unknown> }> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(options?.headers || {}),
      },
    });
  } catch {
    throw new QuantexApiError(
      'network_error',
      'Network error while connecting to B26 BOMBER backend.',
      0
    );
  }

  const retryHeader = res.headers.get('Retry-After');
  const retryAfter = retryHeader ? Number(retryHeader) : undefined;

  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new QuantexApiError(
      'invalid_response',
      `Unexpected server response (HTTP ${res.status}).`,
      res.status
    );
  }

  if (!res.ok || json.ok === false) {
    const errObj =
      json.error && typeof json.error === 'object'
        ? (json.error as Record<string, unknown>)
        : {};
    const code = String(errObj.code || (typeof json.code === 'string' ? json.code : `http_${res.status}`));
    const rawMessage = String(
      errObj.message || (typeof json.error === 'string' ? json.error : `HTTP ${res.status}`)
    );
    const friendly = mapQuantexFriendlyError(code, rawMessage, res.status, retryAfter);
    throw new QuantexApiError(code, friendly, res.status, retryAfter);
  }

  return { data: json.data as T, raw: json };
}

export const quantexService = {
  async getStatus(): Promise<QuantexStatusData> {
    const { data, raw } = await requestBackend<QuantexStatusData>('/api/quantex/status');
    return {
      ...data,
      keyConfigured: Boolean(raw.keyConfigured),
    };
  },

  async getBrokers(): Promise<QuantexBrokerInfo[]> {
    const { data } = await requestBackend<QuantexBrokerInfo[]>('/api/quantex/brokers');
    return Array.isArray(data) ? data : [];
  },

  async getPairs(
    broker: QuantexBrokerId = 'quotex',
    market: 'all' | 'otc' | 'live' = 'all',
    openOnly?: boolean
  ): Promise<QuantexPair[]> {
    const params = new URLSearchParams({ broker, market });
    if (openOnly !== undefined) params.set('open', String(openOnly));
    const { data } = await requestBackend<
      Array<{
        symbol: string;
        name: string;
        market: 'otc' | 'live';
        category: string;
        open: boolean;
        payout: number;
        updated_at: string;
      }>
    >(`/api/quantex/pairs?${params.toString()}`);

    if (!Array.isArray(data)) return [];
    return data.map((p) => ({
      ...p,
      displayLabel: formatPairDisplay(p.symbol, p.name),
    }));
  },

  async getPayouts(
    broker: QuantexBrokerId = 'quotex',
    market: 'all' | 'otc' | 'live' = 'all'
  ): Promise<QuantexPayoutItem[]> {
    const params = new URLSearchParams({ broker, market });
    const { data } = await requestBackend<QuantexPayoutItem[]>(`/api/quantex/payouts?${params.toString()}`);
    return Array.isArray(data) ? data : [];
  },

  async getCandles(params: {
    broker?: QuantexBrokerId;
    pair: string;
    tf?: string;
    limit?: number;
    date?: string;
  }): Promise<{ broker: string; symbol: string; timeframe: string; candles: QuantexCandle[] }> {
    const qs = new URLSearchParams({
      broker: params.broker || 'quotex',
      pair: params.pair,
      tf: params.tf || 'M1',
      limit: String(params.limit ?? 30),
    });
    if (params.date) qs.set('date', params.date);
    const { data } = await requestBackend<{
      broker: string;
      symbol: string;
      timeframe: string;
      candles: QuantexCandle[];
    }>(`/api/quantex/candles?${qs.toString()}`);
    return data;
  },

  async getHistory(params: {
    broker?: QuantexBrokerId;
    pair: string;
    tf?: string;
    from: string;
    to?: string;
  }): Promise<{ candles: QuantexCandle[]; count: number }> {
    const qs = new URLSearchParams({
      broker: params.broker || 'quotex',
      pair: params.pair,
      tf: params.tf || 'M1',
      from: params.from,
    });
    if (params.to) qs.set('to', params.to);
    const { data } = await requestBackend<{ candles: QuantexCandle[]; count: number }>(
      `/api/quantex/history?${qs.toString()}`
    );
    return data;
  },

  async getTicks(
    pairs: string[],
    broker: QuantexBrokerId = 'quotex'
  ): Promise<{ broker: string; server_time: string; ticks: QuantexTick[] }> {
    const qs = new URLSearchParams({
      broker,
      pairs: pairs.slice(0, 20).join(','),
    });
    const { data } = await requestBackend<{
      broker: string;
      server_time: string;
      ticks: QuantexTick[];
    }>(`/api/quantex/ticks?${qs.toString()}`);
    return data;
  },

  async getStrategies(): Promise<QuantexStrategy[]> {
    const { data } = await requestBackend<QuantexStrategy[]>('/api/quantex/strategies');
    return Array.isArray(data) ? data : [];
  },

  async generateLiveSignal(params: {
    broker?: QuantexBrokerId;
    mode: 'auto' | 'manual';
    pair?: string;
    timeframe: string;
    strategy?: string;
    mtg?: number;
  }): Promise<
    | { status: 'signal'; signal: QuantexLiveSignal }
    | { status: 'no_signal'; message: string }
  > {
    const { data } = await requestBackend<
      QuantexLiveSignal | { status?: string; message?: string; reason?: string }
    >('/api/quantex/signals', {
      method: 'POST',
      body: JSON.stringify({
        broker: params.broker || 'quotex',
        mode: params.mode,
        pair: params.mode === 'manual' ? params.pair : undefined,
        timeframe: params.timeframe,
        strategy: params.strategy,
        mtg: params.mtg ?? 0,
      }),
    });

    const maybeNoSig = data as { status?: string; message?: string; reason?: string; direction?: string };
    if (maybeNoSig?.status === 'no_signal' || !maybeNoSig?.direction) {
      return {
        status: 'no_signal',
        message:
          maybeNoSig?.message ||
          maybeNoSig?.reason ||
          'No high-probability setup detected right now. Try again in ~30 seconds.',
      };
    }

    return {
      status: 'signal',
      signal: data as QuantexLiveSignal,
    };
  },

  async getSignalById(signalId: string): Promise<QuantexLiveSignal> {
    const { data } = await requestBackend<QuantexLiveSignal>(
      `/api/quantex/signals/${encodeURIComponent(signalId)}`
    );
    return data;
  },

  async getLiveSignals(params?: {
    broker?: QuantexBrokerId;
    market?: 'all' | 'otc' | 'live';
    since?: number;
    limit?: number;
  }): Promise<{ active: QuantexLiveSignal[]; events: unknown[]; next_cursor: number | null }> {
    const qs = new URLSearchParams();
    if (params?.broker) qs.set('broker', params.broker);
    if (params?.market) qs.set('market', params.market);
    if (params?.since !== undefined) qs.set('since', String(params.since));
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    const { data } = await requestBackend<{
      active: QuantexLiveSignal[];
      events: unknown[];
      next_cursor: number | null;
    }>(`/api/quantex/signals/live?${qs.toString()}`);
    return data;
  },

  async createFutureJob(params: {
    broker?: QuantexBrokerId;
    mode: 'otc' | 'live' | 'blackout' | 'whiteout';
    start?: string;
    end?: string;
    timezone?: number;
    filter?: 'non' | 'mtg1' | 'mtg2';
    direction?: 'call' | 'put' | 'both';
    level?: 'high' | 'medium';
    pairs?: string[];
    system?: 'new' | 'ml';
    strategy?: 'turbo' | 'shadow' | 'phantom' | 'hunter';
    timeframe?: 1 | 2 | 3 | 5;
    model?: 'kimi' | 'deepseek' | 'luna' | 'qwen' | 'glm';
  }): Promise<QuantexFutureJob> {
    const { data } = await requestBackend<QuantexFutureJob>('/api/quantex/future', {
      method: 'POST',
      body: JSON.stringify({
        broker: params.broker || 'quotex',
        timezone: params.timezone ?? 6, // Bangladesh UTC+6
        ...params,
      }),
    });
    return data;
  },

  async getFutureJob(jobId: string): Promise<QuantexFutureJob> {
    const { data } = await requestBackend<QuantexFutureJob>(
      `/api/quantex/jobs/${encodeURIComponent(jobId)}`
    );
    return data;
  },

  // Admin-only Key Status & Endpoint Diagnostics
  async getAdminKeyStatus(): Promise<QuantexKeyStatus> {
    const { raw } = await requestBackend<unknown>('/api/admin/quantex-key/status');
    return {
      configured: Boolean(raw.configured),
      source: (raw.source as QuantexKeyStatus['source']) || 'none',
      maskedPrefix: typeof raw.maskedPrefix === 'string' ? raw.maskedPrefix : null,
    };
  },

  async saveAdminQuantexKey(apiKey: string): Promise<QuantexKeyStatus & { verified?: boolean }> {
    const { raw } = await requestBackend<unknown>('/api/admin/quantex-key', {
      method: 'POST',
      body: JSON.stringify({ apiKey }),
    });
    return {
      configured: Boolean(raw.configured),
      source: (raw.source as QuantexKeyStatus['source']) || 'none',
      maskedPrefix: typeof raw.maskedPrefix === 'string' ? raw.maskedPrefix : null,
      verified: Boolean(raw.verified),
    };
  },

  async clearAdminQuantexKey(): Promise<QuantexKeyStatus> {
    const { raw } = await requestBackend<unknown>('/api/admin/quantex-key', {
      method: 'DELETE',
    });
    return {
      configured: Boolean(raw.configured),
      source: (raw.source as QuantexKeyStatus['source']) || 'none',
      maskedPrefix: typeof raw.maskedPrefix === 'string' ? raw.maskedPrefix : null,
    };
  },

  async runAdminEndpointDiagnostics(): Promise<{
    keyStatus: QuantexKeyStatus;
    results: QuantexEndpointCheck[];
  }> {
    const { raw } = await requestBackend<unknown>('/api/admin/quantex-test');
    return {
      keyStatus: raw.keyStatus as QuantexKeyStatus,
      results: (raw.results as QuantexEndpointCheck[]) || [],
    };
  },
};
