import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  analyzeMarketConfluence,
  type OhlcCandleInput,
} from './src/services/technicalConfluenceEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// In-memory admin session store (invalidated immediately on logout/exit or restart)
const adminSessions = new Map<string, { createdAt: number; expiresAt: number }>();

const SESSION_COOKIE_NAME = 'b26_admin_sid';
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes max

// In-memory scrypt-hashed password fallback used only when B26_ADMIN_ACCESS_KEY is unset in env
let claimedAdminHash: { salt: string; hashHex: string } | null = null;

function getEnvAdminKey(): string {
  return (process.env.B26_ADMIN_ACCESS_KEY || '').trim();
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function timingSafeMatch(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, a);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

// Simple rate limiter for admin verification attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count += 1;
  return true;
}

function issueAdminSessionCookie(req: express.Request, res: express.Response) {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  adminSessions.set(sessionId, { createdAt: now, expiresAt: now + SESSION_TTL_MS });

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'none',
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

// Check whether an admin password is already configured (env secret or claimed hash)
app.get('/api/admin/auth-status', (_req, res) => {
  const hasEnvKey = getEnvAdminKey().length > 0;
  const setupRequired = !hasEnvKey && claimedAdminHash === null;
  res.json({ ok: true, setupRequired });
});

// One-time first-run admin password setup when B26_ADMIN_ACCESS_KEY is not set in server env
app.post('/api/admin/claim-password', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({ ok: false, error: 'Too many attempts. Please wait one minute.' });
    return;
  }

  if (getEnvAdminKey().length > 0 || claimedAdminHash !== null) {
    res.status(409).json({
      ok: false,
      error: 'Admin password is already configured. Please sign in with your password.',
    });
    return;
  }

  const newKey = typeof req.body?.accessKey === 'string' ? req.body.accessKey.trim() : '';
  if (newKey.length < 6 || newKey.length > 128) {
    res.status(400).json({
      ok: false,
      error: 'Admin password must be between 6 and 128 characters.',
    });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordScrypt(newKey, salt);
  claimedAdminHash = { salt, hashHex };

  issueAdminSessionCookie(req, res);
  res.json({ ok: true });
});

// Verify Admin Access Key strictly on backend
app.post('/api/admin/verify-key', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({ ok: false, error: 'Too many verification attempts. Please wait one minute.' });
    return;
  }

  const providedKey = typeof req.body?.accessKey === 'string' ? req.body.accessKey.trim() : '';
  if (!providedKey) {
    res.status(400).json({ ok: false, error: 'Admin password is required.' });
    return;
  }

  const envKey = getEnvAdminKey();
  if (envKey.length > 0) {
    if (!timingSafeMatch(providedKey, envKey)) {
      res.status(401).json({ ok: false, error: 'Invalid Admin password.' });
      return;
    }
  } else if (claimedAdminHash) {
    const candidateHex = hashPasswordScrypt(providedKey, claimedAdminHash.salt);
    if (!timingSafeMatch(candidateHex, claimedAdminHash.hashHex)) {
      res.status(401).json({ ok: false, error: 'Invalid Admin password.' });
      return;
    }
  } else {
    res.status(428).json({
      ok: false,
      setupRequired: true,
      error: 'Admin password has not been set up yet.',
    });
    return;
  }

  // Invalidate any prior session cookie so every unlock creates a fresh session
  const prevSid = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
  if (prevSid) adminSessions.delete(prevSid);

  issueAdminSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/admin/session', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (!sid) {
    res.json({ authenticated: false });
    return;
  }
  const session = adminSessions.get(sid);
  if (!session || Date.now() > session.expiresAt) {
    adminSessions.delete(sid);
    res.json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true });
});

app.post('/api/admin/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (sid) {
    adminSessions.delete(sid);
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'none',
    path: '/',
  });
  res.json({ ok: true });
});

// ============================================================================
// QUANTEX Developer API v1 Secure Backend Proxy
// ============================================================================

const QX_API_BASE = 'https://api.quantexbot.pro/v1';
let runtimeQuantexApiKey: string | null = null;

function getQuantexApiKey(): string {
  return (runtimeQuantexApiKey || process.env.QX_API_KEY || '').trim();
}

function getQuantexKeyStatus() {
  const activeKey = getQuantexApiKey();
  const source: 'env' | 'admin_runtime' | 'none' = runtimeQuantexApiKey
    ? 'admin_runtime'
    : process.env.QX_API_KEY?.trim()
      ? 'env'
      : 'none';
  const maskedPrefix = activeKey
    ? activeKey.length > 12
      ? `${activeKey.slice(0, 10)}••••`
      : `${activeKey.slice(0, 4)}••••`
    : null;
  return {
    configured: activeKey.length > 0,
    source,
    maskedPrefix,
  };
}

function getValidAdminSession(req: express.Request): boolean {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (!sid) return false;
  const session = adminSessions.get(sid);
  if (!session || Date.now() > session.expiresAt) {
    if (sid) adminSessions.delete(sid);
    return false;
  }
  return true;
}

function verifyAdminMutationOrigin(req: express.Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost !== host) return false;
    } catch {
      return false;
    }
  } else if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
    return false;
  }
  return true;
}

const ALLOWED_BROKERS = new Set(['quotex', 'tradowix', 'binolla', 'olymptrade', 'pocketoption']);
const ALLOWED_CANDLE_TFS = new Set([
  'M1', 'M2', 'M3', 'M4', 'M5', 'M7', 'M9', 'M10',
  'M15', 'M20', 'M22', 'M30', 'M35', 'M40', 'M50', 'H1', 'H4',
]);
const ALLOWED_SIGNAL_TFS = new Set(['M1', 'M2', 'M3', 'M5', 'M15']);
const PAIR_SYMBOL_RE = /^[A-Za-z0-9_-]{3,32}$/;
const PAIR_LIST_RE = /^[A-Za-z0-9_,-]{3,400}$/;
const DATE_YYYY_MM_DD_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ENTITY_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;

function pickBroker(val: unknown): string {
  const s = typeof val === 'string' ? val.trim().toLowerCase() : 'quotex';
  return ALLOWED_BROKERS.has(s) ? s : 'quotex';
}

interface QuantexCallResult {
  httpStatus: number;
  payload: Record<string, unknown>;
  retryAfter?: string | null;
}

async function callQuantexApi(options: {
  method: 'GET' | 'POST';
  endpoint: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: Record<string, unknown>;
  requireAuth?: boolean;
  timeoutMs?: number;
  overrideKey?: string;
}): Promise<QuantexCallResult> {
  const {
    method,
    endpoint,
    query,
    body,
    requireAuth = true,
    timeoutMs = 20_000,
    overrideKey,
  } = options;

  const apiKey = overrideKey ?? getQuantexApiKey();
  if (requireAuth && !apiKey) {
    return {
      httpStatus: 503,
      payload: {
        ok: false,
        error: {
          code: 'api_key_not_configured',
          message:
            'QUANTEX API key (QX_API_KEY) is not configured on the server. Add QX_API_KEY in server secrets or via Admin Panel → Settings.',
        },
      },
    };
  }

  const url = new URL(`${QX_API_BASE}${endpoint}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const upstream = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });

    const retryAfter = upstream.headers.get('Retry-After');
    const rawText = await upstream.text();
    let parsed: Record<string, unknown>;
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsed = {
        ok: false,
        error: {
          code: 'invalid_upstream_response',
          message: `QUANTEX API returned an unexpected non-JSON response (HTTP ${upstream.status}).`,
        },
      };
    }

    return {
      httpStatus: upstream.status,
      payload: parsed,
      retryAfter,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      httpStatus: isTimeout ? 504 : 502,
      payload: {
        ok: false,
        error: {
          code: isTimeout ? 'network_timeout' : 'upstream_unreachable',
          message: isTimeout
            ? 'QUANTEX API request timed out. Please try again.'
            : 'Unable to reach QUANTEX API servers. Check network connectivity and try again.',
        },
      },
    };
  }
}

function sendQuantexResult(res: express.Response, result: QuantexCallResult) {
  if (result.retryAfter) {
    res.setHeader('Retry-After', result.retryAfter);
  }
  res.status(result.httpStatus).json(result.payload);
}

// --- Admin-only QUANTEX Key Status & Configuration ---

app.get('/api/admin/quantex-key/status', (req, res) => {
  if (!getValidAdminSession(req)) {
    res.status(401).json({ ok: false, error: 'Admin session required.' });
    return;
  }
  res.json({ ok: true, ...getQuantexKeyStatus() });
});

app.post('/api/admin/quantex-key', async (req, res) => {
  if (!getValidAdminSession(req)) {
    res.status(401).json({ ok: false, error: 'Admin session required.' });
    return;
  }
  if (!verifyAdminMutationOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Origin verification failed.' });
    return;
  }

  const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  if (!rawKey || rawKey.length < 10 || rawKey.length > 256 || /\s/.test(rawKey)) {
    res.status(400).json({
      ok: false,
      error: 'Please enter a valid QUANTEX API key without spaces.',
    });
    return;
  }

  // Test the provided key against /v1/brokers before activating it in server memory
  const probe = await callQuantexApi({
    method: 'GET',
    endpoint: '/brokers',
    overrideKey: rawKey,
    timeoutMs: 12_000,
  });

  if (probe.httpStatus === 401 || probe.httpStatus === 403) {
    const errObj = (probe.payload.error as Record<string, unknown> | undefined) || {};
    res.status(probe.httpStatus).json({
      ok: false,
      error: String(errObj.message || 'The provided QUANTEX API key was rejected.'),
      code: String(errObj.code || 'invalid_api_key'),
    });
    return;
  }

  runtimeQuantexApiKey = rawKey;
  res.json({
    ok: true,
    verified: probe.httpStatus >= 200 && probe.httpStatus < 300,
    ...getQuantexKeyStatus(),
  });
});

app.delete('/api/admin/quantex-key', (req, res) => {
  if (!getValidAdminSession(req)) {
    res.status(401).json({ ok: false, error: 'Admin session required.' });
    return;
  }
  if (!verifyAdminMutationOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Origin verification failed.' });
    return;
  }
  runtimeQuantexApiKey = null;
  res.json({ ok: true, ...getQuantexKeyStatus() });
});

app.get('/api/admin/quantex-test', async (req, res) => {
  if (!getValidAdminSession(req)) {
    res.status(401).json({ ok: false, error: 'Admin session required.' });
    return;
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  const checks = [
    { name: 'GET /v1/status', endpoint: '/status', requireAuth: false },
    { name: 'GET /v1/brokers', endpoint: '/brokers', requireAuth: true },
    { name: 'GET /v1/pairs', endpoint: '/pairs', query: { broker: 'quotex', open: 'true' }, requireAuth: true },
    { name: 'GET /v1/payouts', endpoint: '/payouts', query: { broker: 'quotex' }, requireAuth: true },
    { name: 'GET /v1/candles', endpoint: '/candles', query: { broker: 'quotex', pair: 'EURUSD_otc', tf: 'M1', limit: 5 }, requireAuth: true },
    { name: 'GET /v1/history', endpoint: '/history', query: { broker: 'quotex', pair: 'EURUSD_otc', tf: 'M1', from: todayUtc }, requireAuth: true },
    { name: 'GET /v1/ticks', endpoint: '/ticks', query: { broker: 'quotex', pairs: 'EURUSD_otc' }, requireAuth: true },
    { name: 'GET /v1/strategies', endpoint: '/strategies', requireAuth: true },
  ];

  const results = await Promise.all(
    checks.map(async (c) => {
      const r = await callQuantexApi({
        method: 'GET',
        endpoint: c.endpoint,
        query: c.query,
        requireAuth: c.requireAuth,
        timeoutMs: 12_000,
      });
      const errObj = (r.payload.error as Record<string, unknown> | undefined) || {};
      return {
        name: c.name,
        ok: Boolean(r.payload.ok),
        httpStatus: r.httpStatus,
        code: errObj.code ? String(errObj.code) : null,
        message: errObj.message ? String(errObj.message) : null,
      };
    })
  );

  res.json({
    ok: true,
    keyStatus: getQuantexKeyStatus(),
    results,
  });
});

// --- QUANTEX Market Data Proxy Routes ---

app.get('/api/quantex/status', async (_req, res) => {
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/status',
    requireAuth: false,
    timeoutMs: 10_000,
  });
  if (result.payload && typeof result.payload === 'object') {
    result.payload.keyConfigured = getQuantexKeyStatus().configured;
  }
  sendQuantexResult(res, result);
});

app.get('/api/quantex/brokers', async (_req, res) => {
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/brokers',
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/pairs', async (req, res) => {
  const broker = pickBroker(req.query.broker);
  const marketRaw = typeof req.query.market === 'string' ? req.query.market.trim().toLowerCase() : 'all';
  const market = marketRaw === 'otc' || marketRaw === 'live' ? marketRaw : 'all';
  const open = req.query.open === 'true' ? 'true' : req.query.open === 'false' ? 'false' : undefined;

  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/pairs',
    query: { broker, market, open },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/payouts', async (req, res) => {
  const broker = pickBroker(req.query.broker);
  const marketRaw = typeof req.query.market === 'string' ? req.query.market.trim().toLowerCase() : 'all';
  const market = marketRaw === 'otc' || marketRaw === 'live' ? marketRaw : 'all';
  const minNum = Number(req.query.min);
  const min = Number.isFinite(minNum) && minNum >= 0 && minNum <= 100 ? Math.floor(minNum) : undefined;

  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/payouts',
    query: { broker, market, min },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/candles', async (req, res) => {
  const broker = pickBroker(req.query.broker);
  const pair = typeof req.query.pair === 'string' ? req.query.pair.trim() : '';
  if (!PAIR_SYMBOL_RE.test(pair)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Valid pair symbol is required.' } });
    return;
  }
  const tfRaw = typeof req.query.tf === 'string' ? req.query.tf.trim().toUpperCase() : 'M1';
  const tf = ALLOWED_CANDLE_TFS.has(tfRaw) ? tfRaw : 'M1';
  const limitNum = Number(req.query.limit);
  const limit = Number.isFinite(limitNum) ? Math.min(500, Math.max(1, Math.floor(limitNum))) : 100;
  const dateRaw = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const date = DATE_YYYY_MM_DD_RE.test(dateRaw) ? dateRaw : undefined;

  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/candles',
    query: { broker, pair, tf, limit, date },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/history', async (req, res) => {
  const broker = pickBroker(req.query.broker);
  const pair = typeof req.query.pair === 'string' ? req.query.pair.trim() : '';
  const from = typeof req.query.from === 'string' ? req.query.from.trim() : '';
  const toRaw = typeof req.query.to === 'string' ? req.query.to.trim() : '';
  if (!PAIR_SYMBOL_RE.test(pair) || !DATE_YYYY_MM_DD_RE.test(from)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Valid pair and from (YYYY-MM-DD) are required.' } });
    return;
  }
  const tfRaw = typeof req.query.tf === 'string' ? req.query.tf.trim().toUpperCase() : 'M1';
  const tf = ALLOWED_CANDLE_TFS.has(tfRaw) ? tfRaw : 'M1';
  const to = DATE_YYYY_MM_DD_RE.test(toRaw) ? toRaw : undefined;

  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/history',
    query: { broker, pair, tf, from, to },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/ticks', async (req, res) => {
  const broker = pickBroker(req.query.broker);
  const pairs = typeof req.query.pairs === 'string' ? req.query.pairs.trim() : '';
  if (!PAIR_LIST_RE.test(pairs)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Valid pairs parameter is required.' } });
    return;
  }
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/ticks',
    query: { broker, pairs },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/strategies', async (_req, res) => {
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/strategies',
  });
  sendQuantexResult(res, result);
});

// --- QUANTEX Live Signal Proxy Routes ---

app.post('/api/quantex/signals', async (req, res) => {
  const broker = pickBroker(req.body?.broker);
  const mode = req.body?.mode === 'auto' ? 'auto' : 'manual';
  const tfRaw = typeof req.body?.timeframe === 'string' ? req.body.timeframe.trim().toUpperCase() : 'M1';
  const timeframe = ALLOWED_SIGNAL_TFS.has(tfRaw) ? tfRaw : 'M1';
  const mtgNum = Number(req.body?.mtg);
  const mtg = Number.isFinite(mtgNum) && mtgNum >= 0 && mtgNum <= 3 ? Math.floor(mtgNum) : 0;

  const bodyPayload: Record<string, unknown> = {
    broker,
    mode,
    timeframe,
    mtg,
  };

  if (mode === 'manual') {
    const pair = typeof req.body?.pair === 'string' ? req.body.pair.trim() : '';
    if (!PAIR_SYMBOL_RE.test(pair)) {
      res.status(400).json({
        ok: false,
        error: { code: 'validation_failed', message: 'Valid pair symbol is required in manual mode.' },
      });
      return;
    }
    bodyPayload.pair = pair;
  }

  if (typeof req.body?.strategy === 'string' && /^[a-z0-9_-]{2,40}$/i.test(req.body.strategy.trim())) {
    bodyPayload.strategy = req.body.strategy.trim();
  }

  const result = await callQuantexApi({
    method: 'POST',
    endpoint: '/signals',
    body: bodyPayload,
    timeoutMs: 65_000, // auto mode can take up to 60s
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/signals/live', async (req, res) => {
  const broker = req.query.broker ? pickBroker(req.query.broker) : undefined;
  const marketRaw = typeof req.query.market === 'string' ? req.query.market.trim().toLowerCase() : undefined;
  const market = marketRaw === 'otc' || marketRaw === 'live' || marketRaw === 'all' ? marketRaw : undefined;
  const sinceNum = Number(req.query.since);
  const since = Number.isFinite(sinceNum) && sinceNum >= 0 ? Math.floor(sinceNum) : undefined;
  const limitNum = Number(req.query.limit);
  const limit = Number.isFinite(limitNum) ? Math.min(500, Math.max(1, Math.floor(limitNum))) : 50;

  const result = await callQuantexApi({
    method: 'GET',
    endpoint: '/signals/live',
    query: { broker, market, since, limit },
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/signals/:id', async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!ENTITY_ID_RE.test(id)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Invalid signal ID.' } });
    return;
  }
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: `/signals/${encodeURIComponent(id)}`,
  });
  sendQuantexResult(res, result);
});

// --- QUANTEX Future Signal & Job Polling Proxy Routes ---

app.post('/api/quantex/future', async (req, res) => {
  const broker = pickBroker(req.body?.broker);
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : 'otc';
  const mode = ['otc', 'live', 'blackout', 'whiteout'].includes(modeRaw) ? modeRaw : 'otc';

  const startRaw = typeof req.body?.start === 'string' ? req.body.start.trim() : '';
  const endRaw = typeof req.body?.end === 'string' ? req.body.end.trim() : '';
  const timezoneNum = Number(req.body?.timezone);
  const timezone = Number.isFinite(timezoneNum) && timezoneNum >= -12 && timezoneNum <= 14 ? timezoneNum : 6;

  const bodyPayload: Record<string, unknown> = {
    broker,
    mode,
    timezone,
  };

  if (HHMM_RE.test(startRaw)) bodyPayload.start = startRaw;
  if (HHMM_RE.test(endRaw)) bodyPayload.end = endRaw;

  if (Array.isArray(req.body?.pairs)) {
    const cleanPairs = req.body.pairs
      .filter((p: unknown): p is string => typeof p === 'string' && PAIR_SYMBOL_RE.test(p.trim()))
      .map((p: string) => p.trim())
      .slice(0, 60);
    bodyPayload.pairs = cleanPairs;
  }

  const systemRaw = typeof req.body?.system === 'string' ? req.body.system.trim().toLowerCase() : '';
  const strategyRaw = typeof req.body?.strategy === 'string' ? req.body.strategy.trim().toLowerCase() : '';

  if (['turbo', 'shadow', 'phantom', 'hunter'].includes(strategyRaw)) {
    bodyPayload.strategy = strategyRaw;
    bodyPayload.system = systemRaw === 'ml' ? 'ml' : 'new';
    const tfNum = Number(req.body?.timeframe);
    if ([1, 2, 3, 5].includes(tfNum)) {
      bodyPayload.timeframe = tfNum;
    }
    const modelRaw = typeof req.body?.model === 'string' ? req.body.model.trim().toLowerCase() : '';
    if (bodyPayload.system === 'new' && ['kimi', 'deepseek', 'luna', 'qwen', 'glm'].includes(modelRaw)) {
      bodyPayload.model = modelRaw;
    }
  } else {
    const filterRaw = typeof req.body?.filter === 'string' ? req.body.filter.trim().toLowerCase() : 'non';
    const directionRaw = typeof req.body?.direction === 'string' ? req.body.direction.trim().toLowerCase() : 'both';
    const levelRaw = typeof req.body?.level === 'string' ? req.body.level.trim().toLowerCase() : 'high';
    bodyPayload.filter = ['non', 'mtg1', 'mtg2'].includes(filterRaw) ? filterRaw : 'non';
    bodyPayload.direction = ['call', 'put', 'both'].includes(directionRaw) ? directionRaw : 'both';
    bodyPayload.level = ['high', 'medium'].includes(levelRaw) ? levelRaw : 'high';
  }

  const result = await callQuantexApi({
    method: 'POST',
    endpoint: '/future',
    body: bodyPayload,
    timeoutMs: 25_000,
  });
  sendQuantexResult(res, result);
});

app.get('/api/quantex/jobs/:id', async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!ENTITY_ID_RE.test(id)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Invalid job ID.' } });
    return;
  }
  const result = await callQuantexApi({
    method: 'GET',
    endpoint: `/jobs/${encodeURIComponent(id)}`,
  });
  sendQuantexResult(res, result);
});

// --- Server-Side Gemini AI Multi-Strategy Signal Confluence Route ---

let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

app.post('/api/ai/analyze-signal', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      ok: false,
      error: 'GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const pair = typeof req.body?.pair === 'string' ? req.body.pair.trim().slice(0, 48) : '';
  const market = req.body?.market === 'otc' ? 'OTC' : 'REAL';
  const platform: 'QUOTEX' | 'GOLDVEST' =
    req.body?.platform === 'GOLDVEST' ? 'GOLDVEST' : 'QUOTEX';
  const timeframe = typeof req.body?.timeframe === 'string' ? req.body.timeframe.trim().slice(0, 12) : 'M1';
  const preferredStrategy =
    typeof req.body?.strategy === 'string' ? req.body.strategy.trim().slice(0, 60) : '';
  const rawCandles = Array.isArray(req.body?.candles) ? req.body.candles : [];

  if (!pair || rawCandles.length < 4) {
    res.status(400).json({
      ok: false,
      error: 'Valid pair and at least 4 OHLC candles are required.',
    });
    return;
  }

  const sanitizedCandles: OhlcCandleInput[] = [];
  for (const item of rawCandles.slice(-60)) {
    const open = Number(item?.open);
    const high = Number(item?.high);
    const low = Number(item?.low);
    const close = Number(item?.close);
    const volume = item?.volume !== undefined ? Number(item.volume) : undefined;
    if (
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close)
    ) {
      sanitizedCandles.push({
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) ? volume : undefined,
      });
    }
  }

  if (sanitizedCandles.length < 4) {
    res.status(400).json({
      ok: false,
      error: 'Candle series contains invalid OHLC values.',
    });
    return;
  }

  const confluence = analyzeMarketConfluence(sanitizedCandles, preferredStrategy, platform);
  const isGoldvestPlatform = platform === 'GOLDVEST';
  const tailWindow = isGoldvestPlatform ? 20 : 14;
  const tailCandles = sanitizedCandles.slice(-tailWindow).map((c, idx) => ({
    i: idx + 1,
    o: Number(c.open.toFixed(6)),
    h: Number(c.high.toFixed(6)),
    l: Number(c.low.toFixed(6)),
    c: Number(c.close.toFixed(6)),
    v: c.volume ?? 0,
  }));

  const lastCandle = sanitizedCandles[sanitizedCandles.length - 1];
  const prevCandle = sanitizedCandles[sanitizedCandles.length - 2];
  const lastPrice = lastCandle?.close ?? 0;
  const prevPrice = prevCandle?.close ?? lastPrice;
  const microDeltaPct =
    prevPrice > 0 ? Number((((lastPrice - prevPrice) / prevPrice) * 100).toFixed(4)) : 0;

  const prompt = [
    `Analyze ${pair} (${market}, Platform: ${platform}, Timeframe ${timeframe}) for the next binary option candle direction (CALL or PUT) using ALL multi-strategy confluence factors:`,
    `1) Candlestick Patterns detected: ${confluence.candlestickPatterns.join(', ') || 'None dominant'}`,
    `2) Chart Patterns & Market Breakdown: ${confluence.chartPatterns.join(', ') || 'None'} | Structure: ${confluence.marketStructure}`,
    `3) Support & Resistance + Price Action: ${confluence.srContext} (Support=${confluence.indicators.nearestSupport.toFixed(6)}, Resistance=${confluence.indicators.nearestResistance.toFixed(6)}, LastClose=${lastPrice.toFixed(6)}, LastDelta=${microDeltaPct}%)`,
    `4) Volume & Volatility: ${confluence.volumeSignal} (VolumeRatio=${confluence.indicators.volumeRatio}, ATR14=${confluence.indicators.atr14.toFixed(6)})`,
    `5) Indicators: EMA9=${confluence.indicators.ema9.toFixed(6)}, EMA21=${confluence.indicators.ema21.toFixed(6)}, EMA50=${confluence.indicators.ema50.toFixed(6)}, RSI14=${confluence.indicators.rsi14}, MACD_Hist=${confluence.indicators.macdHist.toFixed(6)}, BB_%B=${confluence.indicators.bbPercentB}, StochK=${confluence.indicators.stochK}, StochD=${confluence.indicators.stochD}`,
    `6) Multi-Strategy Vote Tally: BullScore=${confluence.bullScore} (${confluence.bullVotes} strategies) vs BearScore=${confluence.bearScore} (${confluence.bearVotes} strategies)`,
    preferredStrategy ? `7) Active Strategy Mode: ${preferredStrategy}` : '',
    `Last ${tailWindow} OHLCV candles: ${JSON.stringify(tailCandles)}`,
    isGoldvestPlatform
      ? `Provide institutional GOLDVEST precision: confirm whether order-flow momentum, candle body/wick rejection, and S/R alignment support high-probability CALL or PUT, and explain the exact entry trigger clearly in reasoning.`
      : `Synthesize candlestick patterns, chart patterns, market breakdown, support/resistance rejections, volume, EMA, RSI, MACD, Bollinger Bands, Stochastic, and price action to return the highest-accuracy CALL or PUT signal.`,
  ]
    .filter(Boolean)
    .join('\n');

  const responseSchema = {
    type: 'object',
    properties: {
      direction: { type: 'string', enum: ['CALL', 'PUT'] },
      confidence: { type: 'number' },
      strategyLabel: { type: 'string' },
      reasoning: { type: 'string' },
    },
    required: ['direction', 'confidence', 'strategyLabel', 'reasoning'],
  };

  const runGeminiInteraction = (modelName: 'gemini-helium' | 'gemini-3.5-flash-lite', thinking: 'low' | 'minimal') =>
    ai.interactions.create({
      model: modelName,
      input: prompt,
      system_instruction: isGoldvestPlatform
        ? 'You are an institutional quantitative analyst for GOLDVEST. Evaluate all OHLCV candles, EMA alignment, RSI, MACD histogram, Bollinger %B, Stochastic, volume expansion, support/resistance rejections, and BOS/CHoCH structure. Return strictly valid JSON with direction CALL or PUT, calibrated confidence 78-97, concise strategyLabel (under 55 chars), and a crystal-clear 1-sentence analytical signal note in reasoning (90-175 chars) citing the exact confluence drivers.'
        : 'You are an institutional quantitative trading analyst. Evaluate every technical indicator, candlestick pattern, chart pattern, volume expansion, support/resistance level, market structure breakdown (BOS/CHoCH), and price action trigger together. Return strictly valid JSON matching the schema with direction CALL or PUT, calibrated confidence 76-96, a concise strategyLabel (under 55 chars), and a concise 1-sentence reasoning (under 140 chars).',
      generation_config: { thinking_level: thinking },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    });

  try {
    const interaction = await Promise.race([
      (async () => {
        if (isGoldvestPlatform) {
          try {
            return await runGeminiInteraction('gemini-helium', 'low');
          } catch {
            return await runGeminiInteraction('gemini-3.5-flash-lite', 'minimal');
          }
        }
        return await runGeminiInteraction('gemini-3.5-flash-lite', 'minimal');
      })(),
      new Promise<never>((_resolve, reject) =>
        setTimeout(() => reject(new Error('ai_analysis_timeout')), isGoldvestPlatform ? 6800 : 6000)
      ),
    ]);

    const rawText = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawText) as {
      direction?: string;
      confidence?: number;
      strategyLabel?: string;
      reasoning?: string;
    };

    const aiDir: 'CALL' | 'PUT' = parsed.direction === 'PUT' ? 'PUT' : 'CALL';
    const agreedWithQuant = aiDir === confluence.direction;
    const rawAiConf = Number(parsed.confidence);
    const boundedAiConf = Number.isFinite(rawAiConf)
      ? Math.min(97, Math.max(76, Math.round(rawAiConf)))
      : confluence.confidence;

    // Blend AI + Quantitative Multi-Strategy Confluence for peak stability & accuracy
    const strongQuantThreshold = isGoldvestPlatform ? 7.6 : 8.5;
    const finalDirection: 'CALL' | 'PUT' =
      agreedWithQuant || confluence.confluenceScore < strongQuantThreshold
        ? aiDir
        : confluence.direction;
    const finalConfidence = agreedWithQuant
      ? Math.min(97, Math.round((boundedAiConf + confluence.confidence) / 2) + 2)
      : Math.max(76, Math.min(89, Math.round((boundedAiConf + confluence.confidence) / 2) - 3));

    const fallbackReasoning = `${confluence.marketStructure} · ${confluence.srContext} (RSI ${confluence.indicators.rsi14}, EMA9/21 ${
      confluence.indicators.ema9 >= confluence.indicators.ema21 ? 'Bullish' : 'Bearish'
    })`;

    res.json({
      ok: true,
      analysis: {
        direction: finalDirection,
        confidence: finalConfidence,
        strategyLabel:
          typeof parsed.strategyLabel === 'string' && parsed.strategyLabel.trim()
            ? parsed.strategyLabel.trim().slice(0, 64)
            : confluence.strategySummary,
        reasoning:
          typeof parsed.reasoning === 'string' && parsed.reasoning.trim()
            ? parsed.reasoning.trim().slice(0, 210)
            : fallbackReasoning,
        aiConfirmed: true,
        technical: confluence,
      },
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.message === 'ai_analysis_timeout';
    res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? 'AI analysis timed out.'
        : err instanceof Error
          ? err.message
          : 'AI signal analysis failed.',
    });
  }
});

// --- Authoritative Server Clock for Asia/Dhaka Login Streak Validation ---

app.get('/api/collection/server-time', (_req, res) => {
  const nowUtcMs = Date.now();
  const dhakaOffsetMs = 6 * 60 * 60 * 1000;
  const dhakaDay = Math.floor((nowUtcMs + dhakaOffsetMs) / 86_400_000);
  const dhakaDate = new Date(nowUtcMs + dhakaOffsetMs).toISOString().slice(0, 10);
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.json({
    ok: true,
    serverUtcMs: nowUtcMs,
    dhakaDate,
    dhakaDay,
  });
});

// ============================================================================
// B26 BOMBER Daily Engagement, Mystery Box RNG & UTC+6 Cycle Authority
// ============================================================================

let cachedFirebaseProjectId: string | null = null;
function getFirebaseProjectIdServer(): string {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) {
        cachedFirebaseProjectId = parsed.projectId;
        return cachedFirebaseProjectId;
      }
    }
  } catch {
    // Fallback below
  }
  cachedFirebaseProjectId = process.env.VITE_FIREBASE_PROJECT_ID || 'starlit-team-s5wls';
  return cachedFirebaseProjectId;
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;
async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAtMs) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) }
  );
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public keys (${resp.status}).`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
  cachedGoogleCerts = { certs, expiresAtMs: Date.now() + ttlMs };
  return certs;
}

function base64UrlToBuffer(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(
  authHeader: string | undefined
): Promise<{ uid: string; email?: string }> {
  const raw = (authHeader || '').trim();
  if (!raw.startsWith('Bearer ')) {
    throw new Error('Missing Firebase authorization token.');
  }
  const token = raw.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase authorization token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    user_id?: string;
    email?: string;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signature algorithm.');
  }

  const projectId = getFirebaseProjectIdServer();
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Authorization token expired. Please refresh.');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Authorization token issued in future.');
  }
  const uid = (payload.sub || payload.user_id || '').trim();
  if (!uid) {
    throw new Error('Invalid user subject in token.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Signing certificate not found for token.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = base64UrlToBuffer(sigB64);
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error('Invalid Firebase token signature.');
  }

  return { uid, email: payload.email };
}

function getDhakaClockMeta(nowUtcMs = Date.now()) {
  const dhakaOffsetMs = 6 * 60 * 60 * 1000;
  const dhakaShiftedMs = nowUtcMs + dhakaOffsetMs;
  const dhakaDay = Math.floor(dhakaShiftedMs / 86_400_000);
  const dhakaDate = new Date(dhakaShiftedMs).toISOString().slice(0, 10);
  const prevShiftedMs = dhakaShiftedMs - 86_400_000;
  const previousDhakaDay = dhakaDay - 1;
  const previousDhakaDate = new Date(prevShiftedMs).toISOString().slice(0, 10);

  // ISO Week Key in UTC+6 (Monday-based week)
  const d = new Date(dhakaShiftedMs);
  const utcDay = d.getUTCDay() || 7;
  const thursday = new Date(dhakaShiftedMs);
  thursday.setUTCDate(d.getUTCDate() + 4 - utcDay);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const weekNo = Math.ceil(((thursday.getTime() - yearStart) / 86_400_000 + 1) / 7);
  const weekKey = `${thursday.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  const monthKey = dhakaDate.slice(0, 7);

  const nextResetDhakaMs = (dhakaDay + 1) * 86_400_000;
  const nextResetUtcMs = nextResetDhakaMs - dhakaOffsetMs;
  const msUntilReset = Math.max(0, nextResetUtcMs - nowUtcMs);

  return {
    serverUtcMs: nowUtcMs,
    dhakaDate,
    dhakaDay,
    previousDhakaDate,
    previousDhakaDay,
    weekKey,
    monthKey,
    nextResetUtcMs,
    msUntilReset,
  };
}

const ENGAGEMENT_HMAC_SECRET =
  process.env.ENGAGEMENT_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

interface MysteryRollOutcome {
  claimDate: string;
  claimDay: number;
  rewardType: 'XP' | 'POINTS' | 'BADGE' | 'JACKPOT';
  rewardLabel: string;
  rarity: 'silver' | 'gold' | 'platinum' | 'diamond' | 'epic' | 'legendary';
  xpAwarded: number;
  pointsAwarded: number;
  badgeId?: string;
  claimToken: string;
}

const mysteryRollCache = new Map<string, MysteryRollOutcome>();

app.get('/api/engagement/clock', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.json({ ok: true, ...getDhakaClockMeta() });
});

app.post('/api/engagement/mystery-roll', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  try {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    const clock = getDhakaClockMeta();
    const lockKey = `${authUser.uid}:${clock.dhakaDate}`;

    // Return identical deterministic result if user already rolled today on this instance
    const existingRoll = mysteryRollCache.get(lockKey);
    if (existingRoll) {
      res.json({ ok: true, reward: existingRoll });
      return;
    }

    const ownedBadges = Array.isArray(req.body?.ownedExclusiveBadges)
      ? (req.body.ownedExclusiveBadges as unknown[]).filter((x): x is string => typeof x === 'string')
      : [];
    const ownedSet = new Set(ownedBadges);

    const mysteryPool: Array<{
      id: string;
      rarity: 'silver' | 'gold' | 'platinum' | 'diamond' | 'epic';
      label: string;
    }> = [
      { id: 'mbox_lucky_clover', rarity: 'silver', label: 'Silver Clover Relic' },
      { id: 'mbox_astral_vault', rarity: 'gold', label: 'Golden Astral Relic' },
      { id: 'mbox_prism_core', rarity: 'platinum', label: 'Platinum Prism Core' },
      { id: 'mbox_celestial_key', rarity: 'diamond', label: 'Diamond Celestial Key' },
      { id: 'mbox_void_emblem', rarity: 'epic', label: 'Epic Void Emblem' },
    ];
    const unowned = mysteryPool.filter((b) => !ownedSet.has(b.id));

    // Cryptographically fair weighted roll (0..9999) controlled strictly on backend
    const roll = crypto.randomInt(0, 10000);
    let rewardType: MysteryRollOutcome['rewardType'] = 'XP';
    let rewardLabel = 'Silver XP Reserve';
    let rarity: MysteryRollOutcome['rarity'] = 'silver';
    let xpAwarded = 45;
    let pointsAwarded = 20;
    let badgeId: string | undefined;

    if (roll < 4200) {
      // 42% Silver XP Cache
      rewardType = 'XP';
      rarity = 'silver';
      xpAwarded = 45 + crypto.randomInt(0, 21);
      pointsAwarded = 20;
      rewardLabel = `Silver XP Reserve (+${xpAwarded} XP)`;
    } else if (roll < 6600) {
      // 24% Golden Vault Points
      rewardType = 'POINTS';
      rarity = 'gold';
      xpAwarded = 70;
      pointsAwarded = 55 + crypto.randomInt(0, 26);
      rewardLabel = `Golden Vault Cache (+${pointsAwarded} Pts)`;
    } else if (roll < 8200) {
      // 16% Platinum Surge
      rewardType = 'XP';
      rarity = 'platinum';
      xpAwarded = 115 + crypto.randomInt(0, 26);
      pointsAwarded = 80;
      rewardLabel = `Platinum Surge (+${xpAwarded} XP)`;
    } else if (roll < 9300) {
      // 11% Collectible Badge Drop
      if (unowned.length > 0) {
        const pick = unowned[crypto.randomInt(0, Math.min(3, unowned.length))];
        rewardType = 'BADGE';
        rarity = pick.rarity;
        badgeId = pick.id;
        xpAwarded = 135;
        pointsAwarded = 85;
        rewardLabel = `Exclusive Badge: ${pick.label}`;
      } else {
        rewardType = 'POINTS';
        rarity = 'platinum';
        xpAwarded = 150;
        pointsAwarded = 100;
        rewardLabel = 'Vault Duplicate Bonus (+150 XP)';
      }
    } else if (roll < 9800) {
      // 5% Diamond / Epic Vault Drop
      const rareCandidates = unowned.filter((b) => b.rarity === 'diamond' || b.rarity === 'epic');
      if (rareCandidates.length > 0) {
        const pick = rareCandidates[crypto.randomInt(0, rareCandidates.length)];
        rewardType = 'BADGE';
        rarity = pick.rarity;
        badgeId = pick.id;
        xpAwarded = 190;
        pointsAwarded = 120;
        rewardLabel = `Rare Collectible: ${pick.label}`;
      } else {
        rewardType = 'XP';
        rarity = 'diamond';
        xpAwarded = 190;
        pointsAwarded = 120;
        rewardLabel = 'Diamond Resonance (+190 XP)';
      }
    } else {
      // 2% Legendary Jackpot
      rewardType = 'JACKPOT';
      rarity = 'legendary';
      xpAwarded = 260;
      pointsAwarded = 150;
      const topRare = unowned.length > 0 ? unowned[unowned.length - 1] : null;
      if (topRare) {
        badgeId = topRare.id;
        rewardLabel = `Legendary Jackpot + ${topRare.label}`;
      } else {
        rewardLabel = 'Legendary Crown Jackpot (+260 XP)';
      }
    }

    const sigBase = `${authUser.uid}|${clock.dhakaDate}|${rewardType}|${xpAwarded}|${pointsAwarded}|${badgeId || ''}`;
    const claimToken = crypto
      .createHmac('sha256', ENGAGEMENT_HMAC_SECRET)
      .update(sigBase)
      .digest('hex');

    const outcome: MysteryRollOutcome = {
      claimDate: clock.dhakaDate,
      claimDay: clock.dhakaDay,
      rewardType,
      rewardLabel,
      rarity,
      xpAwarded,
      pointsAwarded,
      ...(badgeId ? { badgeId } : {}),
      claimToken,
    };

    mysteryRollCache.set(lockKey, outcome);
    res.json({ ok: true, reward: outcome });
  } catch (err) {
    res.status(401).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to verify Mystery Box claim.',
    });
  }
});

app.post('/api/engagement/settle-daily-winner', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  try {
    await verifyFirebaseIdToken(req.headers.authorization);
    const clock = getDhakaClockMeta();

    const entriesRaw = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const bonusSignals = Math.min(20, Math.max(1, Number(req.body?.winnerBonusSignals ?? 4) || 4));
    const winnerXpBonus = Math.min(500, Math.max(0, Number(req.body?.winnerXpBonus ?? 200) || 200));
    const rewardMode = req.body?.winnerRewardMode === 'SPECIAL_REWARD' ? 'SPECIAL_REWARD' : 'BONUS_SIGNALS';
    const specialRewardLabel =
      typeof req.body?.winnerSpecialReward === 'string' && req.body.winnerSpecialReward.trim()
        ? req.body.winnerSpecialReward.trim().slice(0, 120)
        : '';

    type Candidate = {
      user_id: string;
      display_name: string;
      avatar_url?: string;
      daily_xp: number;
      daily_date: string;
      daily_day: number;
      daily_reached_at_ms: number;
      longest_streak: number;
    };

    const validCandidates: Candidate[] = [];
    for (const item of entriesRaw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const userId = typeof obj.user_id === 'string' ? obj.user_id.trim() : '';
      const displayName = typeof obj.display_name === 'string' ? obj.display_name.trim() : 'Trader';
      const dailyXp = Number(obj.daily_xp || 0);
      const dailyDate = typeof obj.daily_date === 'string' ? obj.daily_date : '';
      const dailyDay = Number(obj.daily_day || 0);
      const reachedAt = Number(obj.daily_reached_at_ms || 0);
      const longestStreak = Number(obj.longest_streak || 0);

      if (
        userId &&
        dailyDate === clock.previousDhakaDate &&
        dailyDay === clock.previousDhakaDay &&
        Number.isFinite(dailyXp) &&
        dailyXp > 0
      ) {
        validCandidates.push({
          user_id: userId,
          display_name: displayName.slice(0, 120) || 'Trader',
          avatar_url: typeof obj.avatar_url === 'string' ? obj.avatar_url.slice(0, 50000) : '',
          daily_xp: Math.min(5000, Math.floor(dailyXp)),
          daily_date: dailyDate,
          daily_day: dailyDay,
          daily_reached_at_ms: Number.isFinite(reachedAt) && reachedAt > 0 ? reachedAt : Number.MAX_SAFE_INTEGER,
          longest_streak: Number.isFinite(longestStreak) ? Math.max(0, Math.floor(longestStreak)) : 0,
        });
      }
    }

    if (validCandidates.length === 0) {
      res.json({ ok: true, winner: null, cycleDate: clock.previousDhakaDate });
      return;
    }

    // Transparent deterministic tie-breaking:
    // 1. Highest Daily XP -> 2. Earliest timestamp reaching that XP -> 3. Longest Streak -> 4. UID lexicographical
    validCandidates.sort((a, b) => {
      if (b.daily_xp !== a.daily_xp) return b.daily_xp - a.daily_xp;
      if (a.daily_reached_at_ms !== b.daily_reached_at_ms) {
        return a.daily_reached_at_ms - b.daily_reached_at_ms;
      }
      if (b.longest_streak !== a.longest_streak) return b.longest_streak - a.longest_streak;
      return a.user_id.localeCompare(b.user_id);
    });

    const top = validCandidates[0];
    const tiedTop = validCandidates.filter((c) => c.daily_xp === top.daily_xp).length > 1;
    const rewardLabel =
      rewardMode === 'SPECIAL_REWARD' && specialRewardLabel
        ? `${specialRewardLabel} (+${bonusSignals} Bonus Signals)`
        : `+${bonusSignals} Extra Bonus Signals`;

    res.json({
      ok: true,
      winner: {
        cycle_date: clock.previousDhakaDate,
        cycle_day: clock.previousDhakaDay,
        winner_user_id: top.user_id,
        winner_name: top.display_name,
        winner_avatar: top.avatar_url || '',
        winning_xp: top.daily_xp,
        reward_mode: rewardMode,
        reward_signals: bonusSignals,
        reward_xp: winnerXpBonus,
        reward_label: rewardLabel,
        tie_breaker_note: tiedTop
          ? 'Tie resolved by earliest score timestamp & streak milestone'
          : 'Clear #1 Daily XP leader in 24h UTC+6 cycle',
      },
    });
  } catch (err) {
    res.status(401).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to verify Daily Leaderboard settlement.',
    });
  }
});

// --- Verified Economic Calendar Data Endpoint (No Fabricated Events) ---

interface NormalizedEconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  dateIso: string;
  impact: 'High' | 'Medium' | 'Low';
  previous: string;
  forecast: string;
  actual: string;
}

let cachedCalendarResult: {
  fetchedAtMs: number;
  source: string;
  events: NormalizedEconomicEvent[];
} | null = null;

function normalizeImpact(raw: unknown): 'High' | 'Medium' | 'Low' | null {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'high' || s === '3') return 'High';
  if (s === 'medium' || s === '2') return 'Medium';
  if (s === 'low' || s === '1') return 'Low';
  return null;
}

app.get('/api/economic-calendar', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const now = Date.now();

  if (cachedCalendarResult && now - cachedCalendarResult.fetchedAtMs < 15 * 60 * 1000) {
    res.json({
      ok: true,
      available: true,
      source: cachedCalendarResult.source,
      lastUpdated: new Date(cachedCalendarResult.fetchedAtMs).toISOString(),
      events: cachedCalendarResult.events,
    });
    return;
  }

  const finnhubKey = (process.env.FINNHUB_API_KEY || '').trim();
  if (finnhubKey) {
    try {
      const fromDate = new Date(now - 86_400_000).toISOString().slice(0, 10);
      const toDate = new Date(now + 7 * 86_400_000).toISOString().slice(0, 10);
      const upstream = await fetch(
        `https://finnhub.io/api/v1/calendar/economic?from=${fromDate}&to=${toDate}&token=${encodeURIComponent(finnhubKey)}`,
        { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) }
      );
      if (upstream.ok) {
        const json = (await upstream.json()) as { economicCalendar?: Array<Record<string, unknown>> };
        if (Array.isArray(json?.economicCalendar)) {
          const events: NormalizedEconomicEvent[] = json.economicCalendar
            .map((item, idx) => {
              const impact = normalizeImpact(item.impact);
              if (!impact || !item.event || !item.time) return null;
              const iso = new Date(String(item.time).replace(' ', 'T') + 'Z').toISOString();
              return {
                id: `fh_${idx}_${iso}`,
                title: String(item.event),
                country: String(item.country || ''),
                currency: String(item.country || 'USD'),
                dateIso: iso,
                impact,
                previous: item.prev != null ? `${item.prev}${item.unit || ''}` : '',
                forecast: item.estimate != null ? `${item.estimate}${item.unit || ''}` : '',
                actual: item.actual != null ? `${item.actual}${item.unit || ''}` : '',
              };
            })
            .filter((e): e is NormalizedEconomicEvent => e !== null);

          cachedCalendarResult = {
            fetchedAtMs: now,
            source: 'Finnhub Economic Calendar API',
            events,
          };
          res.json({
            ok: true,
            available: true,
            source: cachedCalendarResult.source,
            lastUpdated: new Date(now).toISOString(),
            events,
          });
          return;
        }
      }
    } catch {
      // Fall through to secondary verified feed or honest unavailable state
    }
  }

  // Try public FairEconomy weekly calendar JSON feed (strictly validated JSON array)
  try {
    const upstream = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'B26-Bomber-Calendar/1.0',
      },
      signal: AbortSignal.timeout(7000),
    });
    const contentType = upstream.headers.get('content-type') || '';
    if (upstream.ok && contentType.includes('json')) {
      const raw = await upstream.json();
      if (Array.isArray(raw)) {
        const events: NormalizedEconomicEvent[] = raw
          .map((item: Record<string, unknown>, idx) => {
            const impact = normalizeImpact(item.impact);
            const dateStr = typeof item.date === 'string' ? item.date : '';
            const parsedDate = dateStr ? new Date(dateStr) : null;
            if (!impact || !item.title || !parsedDate || Number.isNaN(parsedDate.getTime())) {
              return null;
            }
            const ccy = String(item.country || '').toUpperCase().slice(0, 6);
            return {
              id: `ff_${idx}_${parsedDate.getTime()}`,
              title: String(item.title),
              country: ccy,
              currency: ccy,
              dateIso: parsedDate.toISOString(),
              impact,
              previous: typeof item.previous === 'string' ? item.previous : '',
              forecast: typeof item.forecast === 'string' ? item.forecast : '',
              actual: typeof item.actual === 'string' ? item.actual : '',
            };
          })
          .filter((e): e is NormalizedEconomicEvent => e !== null);

        cachedCalendarResult = {
          fetchedAtMs: now,
          source: 'Forex Factory / FairEconomy Public Feed',
          events,
        };
        res.json({
          ok: true,
          available: true,
          source: cachedCalendarResult.source,
          lastUpdated: new Date(now).toISOString(),
          events,
        });
        return;
      }
    }
  } catch {
    // Upstream unreachable or rate-limited
  }

  res.json({
    ok: true,
    available: false,
    source: finnhubKey ? 'Finnhub Economic Calendar API' : 'Economic Calendar Provider',
    lastUpdated: new Date(now).toISOString(),
    message: finnhubKey
      ? 'Economic calendar API request failed or returned invalid data.'
      : 'No live economic calendar API key is configured and the public feed is currently rate-limited or unavailable.',
    events: [],
  });
});

// ============================================================================
// GOLDVEST Live Market Candles & Sub-Second Ticks Feed
// Sources: Swissquote BBO (FX/Metals), Yahoo Finance v8 Chart, Binance Spot (24/7 Gold & Crypto)
// ============================================================================

const GOLDVEST_PAIR_RE = /^[A-Za-z0-9_/\s.-]{2,48}$/;
const GOLDVEST_PAIRS_LIST_RE = /^[A-Za-z0-9_/\s.,-]{2,600}$/;

interface GoldvestNormalizedCandle {
  time: string;
  epoch: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface GoldvestNormalizedTick {
  symbol: string;
  available: boolean;
  price: number;
  bid?: number;
  ask?: number;
  time: string;
  epoch_ms: number;
  fresh: boolean;
  source: string;
}

interface MarketFeedTarget {
  canonicalKey: string;
  yahooSymbols: string[];
  swissquotePair?: [string, string];
  binanceSymbol?: string;
  decimals: number;
}

const SYMBOL_TARGET_OVERRIDES: Record<string, Omit<MarketFeedTarget, 'canonicalKey'>> = {
  GOLD: { yahooSymbols: ['GC=F', 'XAUUSD=X', 'PAXG-USD'], swissquotePair: ['XAU', 'USD'], binanceSymbol: 'PAXGUSDT', decimals: 2 },
  GOLDOTC: { yahooSymbols: ['GC=F', 'XAUUSD=X', 'PAXG-USD'], swissquotePair: ['XAU', 'USD'], binanceSymbol: 'PAXGUSDT', decimals: 2 },
  XAUUSD: { yahooSymbols: ['GC=F', 'XAUUSD=X', 'PAXG-USD'], swissquotePair: ['XAU', 'USD'], binanceSymbol: 'PAXGUSDT', decimals: 2 },
  SILVER: { yahooSymbols: ['SI=F', 'XAGUSD=X'], swissquotePair: ['XAG', 'USD'], decimals: 3 },
  SILVEROTC: { yahooSymbols: ['SI=F', 'XAGUSD=X'], swissquotePair: ['XAG', 'USD'], decimals: 3 },
  XAGUSD: { yahooSymbols: ['SI=F', 'XAGUSD=X'], swissquotePair: ['XAG', 'USD'], decimals: 3 },
  CRUDEOIL: { yahooSymbols: ['CL=F'], decimals: 2 },
  CRUDEOILOTC: { yahooSymbols: ['CL=F'], decimals: 2 },
  WTI: { yahooSymbols: ['CL=F'], decimals: 2 },
  USOIL: { yahooSymbols: ['CL=F'], decimals: 2 },
  USCRUDE: { yahooSymbols: ['CL=F'], decimals: 2 },
  BRENT: { yahooSymbols: ['BZ=F'], decimals: 2 },
  UKBRENT: { yahooSymbols: ['BZ=F'], decimals: 2 },
  NGAS: { yahooSymbols: ['NG=F'], decimals: 3 },
  NATGAS: { yahooSymbols: ['NG=F'], decimals: 3 },
  EURUSD: { yahooSymbols: ['EURUSD=X'], swissquotePair: ['EUR', 'USD'], decimals: 5 },
  GBPUSD: { yahooSymbols: ['GBPUSD=X'], swissquotePair: ['GBP', 'USD'], decimals: 5 },
  USDJPY: { yahooSymbols: ['USDJPY=X'], swissquotePair: ['USD', 'JPY'], decimals: 3 },
  AUDUSD: { yahooSymbols: ['AUDUSD=X'], swissquotePair: ['AUD', 'USD'], decimals: 5 },
  USDCAD: { yahooSymbols: ['USDCAD=X'], swissquotePair: ['USD', 'CAD'], decimals: 5 },
  USDCHF: { yahooSymbols: ['USDCHF=X'], swissquotePair: ['USD', 'CHF'], decimals: 5 },
  NZDUSD: { yahooSymbols: ['NZDUSD=X'], swissquotePair: ['NZD', 'USD'], decimals: 5 },
  EURGBP: { yahooSymbols: ['EURGBP=X'], swissquotePair: ['EUR', 'GBP'], decimals: 5 },
  EURJPY: { yahooSymbols: ['EURJPY=X'], swissquotePair: ['EUR', 'JPY'], decimals: 3 },
  GBPJPY: { yahooSymbols: ['GBPJPY=X'], swissquotePair: ['GBP', 'JPY'], decimals: 3 },
  USDBDT: { yahooSymbols: ['USDBDT=X'], decimals: 3 },
  USDINR: { yahooSymbols: ['USDINR=X'], decimals: 4 },
  USDPKR: { yahooSymbols: ['USDPKR=X'], decimals: 2 },
  USDBRL: { yahooSymbols: ['USDBRL=X'], decimals: 4 },
  USDARS: { yahooSymbols: ['USDARS=X'], decimals: 2 },
  BTCUSD: { yahooSymbols: ['BTC-USD'], swissquotePair: ['BTC', 'USD'], binanceSymbol: 'BTCUSDT', decimals: 2 },
  ETHUSD: { yahooSymbols: ['ETH-USD'], swissquotePair: ['ETH', 'USD'], binanceSymbol: 'ETHUSDT', decimals: 2 },
  SOLUSD: { yahooSymbols: ['SOL-USD'], swissquotePair: ['SOL', 'USD'], binanceSymbol: 'SOLUSDT', decimals: 2 },
  XRPUSD: { yahooSymbols: ['XRP-USD'], swissquotePair: ['XRP', 'USD'], binanceSymbol: 'XRPUSDT', decimals: 4 },
  BNBUSD: { yahooSymbols: ['BNB-USD'], binanceSymbol: 'BNBUSDT', decimals: 2 },
  ADAUSD: { yahooSymbols: ['ADA-USD'], binanceSymbol: 'ADAUSDT', decimals: 4 },
  DOGEUSD: { yahooSymbols: ['DOGE-USD'], binanceSymbol: 'DOGEUSDT', decimals: 4 },
  LTCUSD: { yahooSymbols: ['LTC-USD'], binanceSymbol: 'LTCUSDT', decimals: 2 },
  US500: { yahooSymbols: ['^GSPC', 'ES=F'], decimals: 1 },
  SP500: { yahooSymbols: ['^GSPC', 'ES=F'], decimals: 1 },
  NAS100: { yahooSymbols: ['^NDX', 'NQ=F'], decimals: 1 },
  US30: { yahooSymbols: ['^DJI', 'YM=F'], decimals: 1 },
  GER40: { yahooSymbols: ['^GDAXI'], decimals: 1 },
  UK100: { yahooSymbols: ['^FTSE'], decimals: 1 },
  AAPL: { yahooSymbols: ['AAPL'], decimals: 2 },
  TSLA: { yahooSymbols: ['TSLA'], decimals: 2 },
  NVDA: { yahooSymbols: ['NVDA'], decimals: 2 },
  MSFT: { yahooSymbols: ['MSFT'], decimals: 2 },
  AMZN: { yahooSymbols: ['AMZN'], decimals: 2 },
  GOOGL: { yahooSymbols: ['GOOGL'], decimals: 2 },
  META: { yahooSymbols: ['META'], decimals: 2 },
  BRLUSD: { yahooSymbols: ['USDBRL=X'], decimals: 4 },
};

const CRYPTO_BASES = new Set(['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'ADA', 'DOGE', 'LTC', 'TON', 'SHIB', 'AVAX', 'DOT', 'LINK', 'TRX']);

function normalizeMarketKey(rawPair: string): string {
  return rawPair
    .trim()
    .replace(/(_otc|-otc|_live|-live|\s+otc|\s+live)$/i, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
}

function resolveFeedTarget(rawPair: string): MarketFeedTarget {
  const key = normalizeMarketKey(rawPair);
  if (SYMBOL_TARGET_OVERRIDES[key]) {
    return { canonicalKey: key, ...SYMBOL_TARGET_OVERRIDES[key] };
  }
  if (/^[A-Z]{6}$/.test(key)) {
    const base = key.slice(0, 3);
    const quote = key.slice(3, 6);
    const isJpy = quote === 'JPY';
    if (CRYPTO_BASES.has(base) && quote === 'USD') {
      return {
        canonicalKey: key,
        yahooSymbols: [`${base}-USD`],
        swissquotePair: [base, quote],
        binanceSymbol: `${base}USDT`,
        decimals: base === 'XRP' || base === 'ADA' || base === 'DOGE' ? 4 : 2,
      };
    }
    return {
      canonicalKey: key,
      yahooSymbols: [`${key}=X`],
      swissquotePair: [base, quote],
      decimals: isJpy ? 3 : 5,
    };
  }
  if (CRYPTO_BASES.has(key)) {
    return {
      canonicalKey: key,
      yahooSymbols: [`${key}-USD`],
      binanceSymbol: `${key}USDT`,
      decimals: 2,
    };
  }
  return {
    canonicalKey: key,
    yahooSymbols: [key],
    decimals: 2,
  };
}

function tfToMinutesServer(tf: string): number {
  const upper = tf.trim().toUpperCase();
  if (upper.startsWith('H')) {
    const h = Number(upper.slice(1));
    return Number.isFinite(h) && h > 0 ? h * 60 : 60;
  }
  const m = Number(upper.replace(/^\D+/, ''));
  return Number.isFinite(m) && m > 0 ? m : 1;
}

const goldvestCandleCache = new Map<string, { fetchedAtMs: number; candles: GoldvestNormalizedCandle[]; source: string }>();
const goldvestTickCache = new Map<string, { fetchedAtMs: number; tick: GoldvestNormalizedTick }>();

async function fetchSwissquoteTick(base: string, quote: string, origSymbol: string): Promise<GoldvestNormalizedTick | null> {
  try {
    const url = `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${encodeURIComponent(base)}/${encodeURIComponent(quote)}`;
    const resp = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as Array<{
      ts?: number;
      spreadProfilePrices?: Array<{ spreadProfile?: string; bid?: number; ask?: number }>;
    }>;
    if (!Array.isArray(json) || json.length === 0) return null;
    const first = json[0];
    const quotes = Array.isArray(first?.spreadProfilePrices) ? first.spreadProfilePrices : [];
    const chosen = quotes.find((q) => q.spreadProfile === 'standard') || quotes[0];
    const bid = Number(chosen?.bid);
    const ask = Number(chosen?.ask);
    if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0) return null;
    const mid = Number(((bid + ask) / 2).toFixed(6));
    const tsMs = typeof first.ts === 'number' && first.ts > 0 ? first.ts : Date.now();
    const fresh = Date.now() - tsMs < 120_000;
    return {
      symbol: origSymbol,
      available: true,
      price: mid,
      bid,
      ask,
      time: new Date(tsMs).toISOString(),
      epoch_ms: tsMs,
      fresh,
      source: 'swissquote_bbo',
    };
  } catch {
    return null;
  }
}

async function fetchBinanceTick(binanceSym: string, origSymbol: string): Promise<GoldvestNormalizedTick | null> {
  try {
    const url = `https://api.binance.com/api/v3/ticker/bookTicker?symbol=${encodeURIComponent(binanceSym)}`;
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { bidPrice?: string; askPrice?: string };
    const bid = Number(data?.bidPrice);
    const ask = Number(data?.askPrice);
    if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) return null;
    const mid = Number(((bid + ask) / 2).toFixed(6));
    const nowMs = Date.now();
    return {
      symbol: origSymbol,
      available: true,
      price: mid,
      bid,
      ask,
      time: new Date(nowMs).toISOString(),
      epoch_ms: nowMs,
      fresh: true,
      source: 'binance_spot',
    };
  } catch {
    return null;
  }
}

async function fetchBinanceCandles(binanceSym: string, tf: string, limit: number): Promise<GoldvestNormalizedCandle[]> {
  try {
    const mins = tfToMinutesServer(tf);
    const interval = mins >= 60 ? '1h' : mins >= 30 ? '30m' : mins >= 15 ? '15m' : mins >= 5 ? '5m' : mins >= 3 ? '3m' : '1m';
    const fetchLimit = Math.min(300, Math.max(limit * (mins === 2 ? 2 : 1), 40));
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(binanceSym)}&interval=${interval}&limit=${fetchLimit}`;
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<[number, string, string, string, string, string]>;
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const parsed: GoldvestNormalizedCandle[] = [];
    for (const r of rows) {
      const open = Number(r[1]);
      const high = Number(r[2]);
      const low = Number(r[3]);
      const close = Number(r[4]);
      const volume = Number(r[5]);
      const epoch = Math.floor(Number(r[0]) / 1000);
      if (
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(low) &&
        Number.isFinite(close)
      ) {
        parsed.push({
          time: new Date(epoch * 1000).toISOString(),
          epoch,
          open,
          high,
          low,
          close,
          volume: Number.isFinite(volume) ? volume : undefined,
        });
      }
    }

    if (mins === 2 && parsed.length >= 4) {
      return resampleCandles(parsed, 2).slice(-limit);
    }
    return parsed.slice(-limit);
  } catch {
    return [];
  }
}

function resampleCandles(candles: GoldvestNormalizedCandle[], targetMinutes: number): GoldvestNormalizedCandle[] {
  if (targetMinutes <= 1 || candles.length === 0) return candles;
  const bucketSec = targetMinutes * 60;
  const buckets = new Map<number, GoldvestNormalizedCandle>();
  for (const c of candles) {
    const bEpoch = Math.floor(c.epoch / bucketSec) * bucketSec;
    const existing = buckets.get(bEpoch);
    if (!existing) {
      buckets.set(bEpoch, {
        time: new Date(bEpoch * 1000).toISOString(),
        epoch: bEpoch,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume ?? 0,
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume = (existing.volume ?? 0) + (c.volume ?? 0);
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.epoch - b.epoch);
}

async function fetchYahooChart(
  yahooSym: string,
  interval: string,
  range: string
): Promise<{ candles: GoldvestNormalizedCandle[]; marketPrice?: number; marketTimeMs?: number }> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=${interval}&range=${range}`;
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return { candles: [] };
    const json = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; regularMarketTime?: number };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    if (!result) return { candles: [] };
    const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
    const quote = result.indicators?.quote?.[0];
    const opens = quote?.open || [];
    const highs = quote?.high || [];
    const lows = quote?.low || [];
    const closes = quote?.close || [];
    const volumes = quote?.volume || [];

    const candles: GoldvestNormalizedCandle[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const epoch = Number(timestamps[i]);
      const open = Number(opens[i]);
      const high = Number(highs[i]);
      const low = Number(lows[i]);
      const close = Number(closes[i]);
      const vol = Number(volumes[i]);
      if (
        Number.isFinite(epoch) &&
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(low) &&
        Number.isFinite(close) &&
        open > 0 &&
        close > 0
      ) {
        candles.push({
          time: new Date(epoch * 1000).toISOString(),
          epoch,
          open,
          high,
          low,
          close,
          volume: Number.isFinite(vol) ? vol : undefined,
        });
      }
    }

    const mp = Number(result.meta?.regularMarketPrice);
    const mt = Number(result.meta?.regularMarketTime);
    return {
      candles,
      marketPrice: Number.isFinite(mp) && mp > 0 ? mp : undefined,
      marketTimeMs: Number.isFinite(mt) && mt > 0 ? mt * 1000 : undefined,
    };
  } catch {
    return { candles: [] };
  }
}

async function resolveGoldvestTick(origPair: string): Promise<GoldvestNormalizedTick> {
  const target = resolveFeedTarget(origPair);
  const cacheKey = target.canonicalKey;
  const cached = goldvestTickCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAtMs < 1000) {
    return { ...cached.tick, symbol: origPair };
  }

  let tick: GoldvestNormalizedTick | null = null;

  // Prioritize Binance 24/7 Spot / PAXGUSDT first for Gold/Crypto so live prices and streaming match exact bullion rates 24/7
  if (target.binanceSymbol && (target.canonicalKey === 'GOLD' || target.canonicalKey === 'XAUUSD' || target.canonicalKey === 'SILVER' || target.canonicalKey === 'XAGUSD' || CRYPTO_BASES.has(target.canonicalKey.replace(/USD$/, '')))) {
    const bn = await fetchBinanceTick(target.binanceSymbol, origPair);
    if (bn) {
      tick = bn;
    }
  }

  // Next check Swissquote BBO for live FX & Gold/Silver spot ticks
  if (!tick && target.swissquotePair) {
    const sq = await fetchSwissquoteTick(target.swissquotePair[0], target.swissquotePair[1], origPair);
    if (sq && sq.fresh) {
      tick = sq;
    } else if (sq) {
      tick = sq;
    }
  }

  // Fallback Binance spot if not already checked
  if (!tick && target.binanceSymbol) {
    const bn = await fetchBinanceTick(target.binanceSymbol, origPair);
    if (bn) {
      tick = bn;
    }
  }

  // Fallback to Yahoo Finance regularMarketPrice
  if (!tick) {
    for (const ySym of target.yahooSymbols) {
      const yRes = await fetchYahooChart(ySym, '5m', '5d');
      const price = yRes.marketPrice ?? yRes.candles[yRes.candles.length - 1]?.close;
      if (price && Number.isFinite(price)) {
        const epochMs = yRes.marketTimeMs ?? Date.now();
        tick = {
          symbol: origPair,
          available: true,
          price,
          time: new Date(epochMs).toISOString(),
          epoch_ms: epochMs,
          fresh: Date.now() - epochMs < 180_000,
          source: 'yahoo_finance',
        };
        break;
      }
    }
  }

  if (!tick) {
    return {
      symbol: origPair,
      available: false,
      price: 0,
      time: new Date().toISOString(),
      epoch_ms: Date.now(),
      fresh: false,
      source: 'unavailable',
    };
  }

  goldvestTickCache.set(cacheKey, { fetchedAtMs: Date.now(), tick });
  return { ...tick, symbol: origPair };
}

async function resolveGoldvestCandles(
  origPair: string,
  tf: string,
  limit: number
): Promise<{ candles: GoldvestNormalizedCandle[]; source: string }> {
  const target = resolveFeedTarget(origPair);
  const mins = tfToMinutesServer(tf);
  const cacheKey = `${target.canonicalKey}:${tf}`;
  const cached = goldvestCandleCache.get(cacheKey);

  let candles: GoldvestNormalizedCandle[] = [];
  let source = 'yahoo_finance';
  let usedFuturesContract = false;

  const isFuturesCache = cached && (cached.source.includes(':futures'));
  if (cached && Date.now() - cached.fetchedAtMs < 2500) {
    candles = cached.candles.map((c) => ({ ...c }));
    source = cached.source;
    usedFuturesContract = Boolean(isFuturesCache);
  } else {
    // 1. Prioritize Binance Spot / PAXGUSDT first for Gold/Silver/Crypto 24/7 live candles
    const isGoldOrSilverOrCrypto = target.canonicalKey === 'GOLD' || target.canonicalKey === 'XAUUSD' || target.canonicalKey === 'SILVER' || target.canonicalKey === 'XAGUSD' || CRYPTO_BASES.has(target.canonicalKey.replace(/USD$/, ''));
    if (isGoldOrSilverOrCrypto && target.binanceSymbol) {
      const bnCandles = await fetchBinanceCandles(target.binanceSymbol, tf, limit);
      if (bnCandles.length >= 6) {
        candles = bnCandles;
        source = 'binance_spot';
      }
    }

    // 2. Yahoo Finance primary intraday intervals as fallback
    if (candles.length < 6) {
      const desiredInterval = mins >= 60 ? '1h' : mins >= 30 ? '30m' : mins >= 15 ? '15m' : mins >= 5 ? '5m' : '1m';
      const fallbackAttempts: Array<[string, string]> =
        desiredInterval === '1m'
          ? [['1m', '1d'], ['5m', '5d'], ['15m', '5d'], ['1h', '1mo']]
          : [[desiredInterval, desiredInterval === '1h' ? '1mo' : '5d'], ['15m', '5d'], ['1h', '1mo']];

      for (const ySym of target.yahooSymbols) {
        for (const [iv, rng] of fallbackAttempts) {
          const yRes = await fetchYahooChart(ySym, iv, rng);
          if (yRes.candles.length >= 6) {
            candles = mins >= 2 && iv === '1m' ? resampleCandles(yRes.candles, mins) : yRes.candles;
            usedFuturesContract = ySym.endsWith('=F');
            source = usedFuturesContract ? `yahoo_${iv}:futures` : `yahoo_${iv}`;
            break;
          }
        }
        if (candles.length >= 6) break;
      }
    }

    // 3. Weekend 24/7 Gold fallback via Binance PAXGUSDT if Yahoo Futures closed/stale
    if (target.binanceSymbol && (candles.length < 6 || (candles[candles.length - 1] && Date.now() - candles[candles.length - 1].epoch * 1000 > 30 * 60_000))) {
      const bnCandles = await fetchBinanceCandles(target.binanceSymbol, tf, limit);
      if (bnCandles.length >= 6) {
        candles = bnCandles;
        usedFuturesContract = false;
        source = 'binance_247';
      }
    }

    if (candles.length > 0) {
      goldvestCandleCache.set(cacheKey, { fetchedAtMs: Date.now(), candles, source });
    }
  }

  // Merge freshest live tick into the candle series cleanly
  const roundDigits = Math.max(target.decimals, 2);
  const roundPx = (v: number) => Number(v.toFixed(roundDigits));
  const liveTick = await resolveGoldvestTick(origPair).catch(() => null);
  let sliced = candles.slice(-Math.max(10, limit)).map((c) => ({
    ...c,
    open: roundPx(c.open),
    high: roundPx(c.high),
    low: roundPx(c.low),
    close: roundPx(c.close),
  }));

  if (liveTick?.available && sliced.length > 0) {
    const last = sliced[sliced.length - 1];
    const pctDiff = Math.abs(liveTick.price - last.close) / Math.max(last.close, 1e-6);
    if (usedFuturesContract && pctDiff > 0.001 && pctDiff < 0.03) {
      // Shift futures series by spot-futures basis so EMA/RSI/chart reflect true spot price without fake crash wicks
      const basisOffset = liveTick.price - last.close;
      sliced = sliced.map((c) => ({
        ...c,
        open: roundPx(c.open + basisOffset),
        high: roundPx(c.high + basisOffset),
        low: roundPx(c.low + basisOffset),
        close: roundPx(c.close + basisOffset),
      }));
    } else if (pctDiff < 0.03) {
      last.close = roundPx(liveTick.price);
      if (last.close > last.high) last.high = last.close;
      if (last.close < last.low) last.low = last.close;
    }
  }

  return { candles: sliced, source: source.replace(/:futures$/, '') };
}

app.get('/api/goldvest/candles', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const pair = typeof req.query.pair === 'string' ? req.query.pair.trim() : '';
  if (!GOLDVEST_PAIR_RE.test(pair)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Valid pair symbol is required.' } });
    return;
  }
  const tfRaw = typeof req.query.tf === 'string' ? req.query.tf.trim().toUpperCase() : 'M1';
  const tf = ALLOWED_CANDLE_TFS.has(tfRaw) ? tfRaw : 'M1';
  const limitNum = Number(req.query.limit);
  const limit = Number.isFinite(limitNum) ? Math.min(200, Math.max(10, Math.floor(limitNum))) : 60;

  try {
    const { candles, source } = await resolveGoldvestCandles(pair, tf, limit);
    res.json({
      ok: true,
      data: {
        broker: 'goldvest',
        symbol: pair,
        timeframe: tf,
        source,
        candles,
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: {
        code: 'goldvest_feed_error',
        message: err instanceof Error ? err.message : 'Unable to fetch GOLDVEST live candles.',
      },
    });
  }
});

app.get('/api/goldvest/ticks', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const pairsRaw = typeof req.query.pairs === 'string' ? req.query.pairs.trim() : '';
  if (!GOLDVEST_PAIRS_LIST_RE.test(pairsRaw)) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'Valid pairs list is required.' } });
    return;
  }

  const pairList = pairsRaw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => GOLDVEST_PAIR_RE.test(s))
    .slice(0, 20);

  if (pairList.length === 0) {
    res.status(400).json({ ok: false, error: { code: 'validation_failed', message: 'At least one valid pair is required.' } });
    return;
  }

  try {
    const ticks = await Promise.all(pairList.map((p) => resolveGoldvestTick(p)));
    res.json({
      ok: true,
      data: {
        broker: 'goldvest',
        server_time: new Date().toISOString(),
        ticks,
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: {
        code: 'goldvest_tick_error',
        message: err instanceof Error ? err.message : 'Unable to fetch GOLDVEST live ticks.',
      },
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`B26 BOMBER server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
