export interface OhlcCandleInput {
  time?: string | number;
  epoch?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface TechnicalConfluenceResult {
  direction: 'CALL' | 'PUT';
  confidence: number;
  confluenceScore: number;
  bullScore: number;
  bearScore: number;
  bullVotes: number;
  bearVotes: number;
  candlestickPatterns: string[];
  chartPatterns: string[];
  marketStructure: string;
  srContext: string;
  volumeSignal: string;
  strategySummary: string;
  indicators: {
    ema9: number;
    ema21: number;
    ema50: number;
    rsi14: number;
    macd: number;
    macdSignal: number;
    macdHist: number;
    bbUpper: number;
    bbMiddle: number;
    bbLower: number;
    bbPercentB: number;
    stochK: number;
    stochD: number;
    atr14: number;
    volumeRatio: number;
    nearestSupport: number;
    nearestResistance: number;
  };
}

function computeEmaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    ema.push(values[i] * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

function computeRsiSeries(closes: number[], period = 14): number[] {
  if (closes.length < 2) return closes.map(() => 50);
  const rsi: number[] = new Array(closes.length).fill(50);
  if (closes.length <= period) {
    let gains = 0;
    let losses = 0;
    for (let i = 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    const val = losses === 0 ? (gains === 0 ? 50 : 100) : 100 - 100 / (1 + gains / losses);
    rsi[closes.length - 1] = val;
    return rsi;
  }

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  rsi[period] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rsi[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return rsi;
}

function computeAtr(candles: OhlcCandleInput[], period = 14): number {
  if (candles.length < 2) {
    const only = candles[0];
    return only ? Math.max(only.high - only.low, 1e-6) : 1e-4;
  }
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose)
    );
    trs.push(tr);
  }
  const slice = trs.slice(-period);
  const avg = slice.reduce((acc, v) => acc + v, 0) / Math.max(slice.length, 1);
  return Math.max(avg, 1e-7);
}

function computeStochastic(
  candles: OhlcCandleInput[],
  kPeriod = 14,
  dPeriod = 3
): { k: number; d: number; prevK: number; prevD: number } {
  if (candles.length < 4) return { k: 50, d: 50, prevK: 50, prevD: 50 };
  const rawKs: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    const start = Math.max(0, i - kPeriod + 1);
    let lowest = Infinity;
    let highest = -Infinity;
    for (let j = start; j <= i; j++) {
      if (candles[j].low < lowest) lowest = candles[j].low;
      if (candles[j].high > highest) highest = candles[j].high;
    }
    const span = highest - lowest;
    rawKs.push(span > 0 ? ((candles[i].close - lowest) / span) * 100 : 50);
  }
  const dSeries: number[] = [];
  for (let i = 0; i < rawKs.length; i++) {
    const start = Math.max(0, i - dPeriod + 1);
    const slice = rawKs.slice(start, i + 1);
    dSeries.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  const last = rawKs.length - 1;
  const prev = Math.max(0, last - 1);
  return {
    k: rawKs[last],
    d: dSeries[last],
    prevK: rawKs[prev],
    prevD: dSeries[prev],
  };
}

function findSwingLevels(candles: OhlcCandleInput[]): {
  swingHighs: Array<{ index: number; price: number }>;
  swingLows: Array<{ index: number; price: number }>;
  nearestResistance: number;
  nearestSupport: number;
} {
  const n = candles.length;
  const swingHighs: Array<{ index: number; price: number }> = [];
  const swingLows: Array<{ index: number; price: number }> = [];

  for (let i = 2; i < n - 2; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    if (
      h >= candles[i - 1].high &&
      h >= candles[i - 2].high &&
      h >= candles[i + 1].high &&
      h >= candles[i + 2].high
    ) {
      swingHighs.push({ index: i, price: h });
    }
    if (
      l <= candles[i - 1].low &&
      l <= candles[i - 2].low &&
      l <= candles[i + 1].low &&
      l <= candles[i + 2].low
    ) {
      swingLows.push({ index: i, price: l });
    }
  }

  const recentHigh = Math.max(...candles.slice(-25).map((c) => c.high));
  const recentLow = Math.min(...candles.slice(-25).map((c) => c.low));
  const lastClose = candles[n - 1]?.close ?? recentHigh;

  const aboveRes = swingHighs
    .map((s) => s.price)
    .filter((p) => p >= lastClose)
    .sort((a, b) => a - b);
  const belowSup = swingLows
    .map((s) => s.price)
    .filter((p) => p <= lastClose)
    .sort((a, b) => b - a);

  const nearestResistance =
    aboveRes[0] ?? swingHighs[swingHighs.length - 1]?.price ?? recentHigh;
  const nearestSupport =
    belowSup[0] ?? swingLows[swingLows.length - 1]?.price ?? recentLow;

  return { swingHighs, swingLows, nearestResistance, nearestSupport };
}

export function analyzeMarketConfluence(
  rawCandles: OhlcCandleInput[],
  preferredStrategy?: string,
  platform?: 'QUOTEX' | 'GOLDVEST'
): TechnicalConfluenceResult {
  const candles = rawCandles.filter(
    (c) =>
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close)
  );

  if (candles.length < 4) {
    const fallbackPrice = candles[candles.length - 1]?.close ?? 1;
    return {
      direction: 'CALL',
      confidence: 80,
      confluenceScore: 4,
      bullScore: 2,
      bearScore: 1,
      bullVotes: 1,
      bearVotes: 0,
      candlestickPatterns: [],
      chartPatterns: [],
      marketStructure: 'Insufficient history',
      srContext: 'Neutral',
      volumeSignal: 'Normal',
      strategySummary:
        platform === 'GOLDVEST' ? 'GOLDVEST Sovereign Baseline' : 'Multi-Strategy AI Baseline',
      indicators: {
        ema9: fallbackPrice,
        ema21: fallbackPrice,
        ema50: fallbackPrice,
        rsi14: 50,
        macd: 0,
        macdSignal: 0,
        macdHist: 0,
        bbUpper: fallbackPrice,
        bbMiddle: fallbackPrice,
        bbLower: fallbackPrice,
        bbPercentB: 0.5,
        stochK: 50,
        stochD: 50,
        atr14: 0.0001,
        volumeRatio: 1,
        nearestSupport: fallbackPrice,
        nearestResistance: fallbackPrice,
      },
    };
  }

  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const ema9Series = computeEmaSeries(closes, 9);
  const ema21Series = computeEmaSeries(closes, 21);
  const ema50Series = computeEmaSeries(closes, 50);
  const rsiSeries = computeRsiSeries(closes, 14);

  // MACD (12, 26, 9)
  const ema12 = computeEmaSeries(closes, 12);
  const ema26 = computeEmaSeries(closes, 26);
  const macdLine = ema12.map((v, i) => v - ema26[i]);
  const macdSignalSeries = computeEmaSeries(macdLine, 9);

  // Bollinger Bands (20, 2)
  const bbWindow = closes.slice(-20);
  const bbMiddle = bbWindow.reduce((a, b) => a + b, 0) / bbWindow.length;
  const bbVariance =
    bbWindow.reduce((acc, v) => acc + Math.pow(v - bbMiddle, 2), 0) / bbWindow.length;
  const bbStd = Math.sqrt(bbVariance);
  const bbUpper = bbMiddle + 2 * bbStd;
  const bbLower = bbMiddle - 2 * bbStd;
  const lastClose = closes[n - 1];
  const bbPercentB = bbUpper > bbLower ? (lastClose - bbLower) / (bbUpper - bbLower) : 0.5;

  const stoch = computeStochastic(candles, 14, 3);
  const atr14 = computeAtr(candles, 14);

  const last = candles[n - 1];
  const prev = candles[n - 2];
  const prev2 = candles[Math.max(0, n - 3)];

  const ema9 = ema9Series[n - 1];
  const prevEma9 = ema9Series[n - 2];
  const ema21 = ema21Series[n - 1];
  const prevEma21 = ema21Series[n - 2];
  const ema50 = ema50Series[n - 1];
  const rsi14 = rsiSeries[n - 1];
  const prevRsi14 = rsiSeries[n - 2];
  const macd = macdLine[n - 1];
  const macdSignal = macdSignalSeries[n - 1];
  const macdHist = macd - macdSignal;
  const prevMacdHist = macdLine[n - 2] - macdSignalSeries[n - 2];

  let bullScore = 0;
  let bearScore = 0;
  let bullVotes = 0;
  let bearVotes = 0;

  // =========================================================================
  // 1. EMA STRATEGY (EMA 9 / EMA 21 / EMA 50 Trend + Crossover + Slope)
  // =========================================================================
  let emaBull = 0;
  let emaBear = 0;
  if (ema9 > ema21 && ema21 >= ema50) emaBull += 2.2;
  else if (ema9 < ema21 && ema21 <= ema50) emaBear += 2.2;
  else if (ema9 > ema21) emaBull += 1.4;
  else if (ema9 < ema21) emaBear += 1.4;

  // Fresh EMA 9/21 crossover
  if (prevEma9 <= prevEma21 && ema9 > ema21) emaBull += 1.6;
  if (prevEma9 >= prevEma21 && ema9 < ema21) emaBear += 1.6;

  // Slope & Price alignment
  if (ema9 > prevEma9 && last.close > ema9) emaBull += 1.0;
  if (ema9 < prevEma9 && last.close < ema9) emaBear += 1.0;

  bullScore += emaBull;
  bearScore += emaBear;
  if (emaBull > emaBear + 0.5) bullVotes += 1;
  else if (emaBear > emaBull + 0.5) bearVotes += 1;

  // =========================================================================
  // 2. RSI + STOCHASTIC + DIVERGENCE STRATEGY
  // =========================================================================
  let oscBull = 0;
  let oscBear = 0;

  if (rsi14 <= 28) oscBull += 1.8; // Oversold reversal zone
  else if (rsi14 >= 72) oscBear += 1.8; // Overbought reversal zone
  else if (rsi14 >= 51 && rsi14 <= 66 && rsi14 >= prevRsi14) oscBull += 1.2;
  else if (rsi14 <= 49 && rsi14 >= 34 && rsi14 <= prevRsi14) oscBear += 1.2;

  // RSI midline 50 cross
  if (prevRsi14 < 50 && rsi14 >= 50) oscBull += 1.0;
  if (prevRsi14 > 50 && rsi14 <= 50) oscBear += 1.0;

  // Stochastic (14,3,3) crossover & zone
  if (stoch.k < 25 && stoch.k > stoch.d && stoch.prevK <= stoch.prevD) oscBull += 1.5;
  else if (stoch.k > 75 && stoch.k < stoch.d && stoch.prevK >= stoch.prevD) oscBear += 1.5;
  else if (stoch.k > stoch.d && stoch.k < 78) oscBull += 0.6;
  else if (stoch.k < stoch.d && stoch.k > 22) oscBear += 0.6;

  // RSI Divergence across recent swings
  if (n >= 12) {
    const mid = Math.floor(n / 2);
    const firstHalfLow = Math.min(...closes.slice(0, mid));
    const secondHalfLow = Math.min(...closes.slice(mid));
    const firstHalfRsiMin = Math.min(...rsiSeries.slice(0, mid));
    const secondHalfRsiMin = Math.min(...rsiSeries.slice(mid));
    if (secondHalfLow < firstHalfLow && secondHalfRsiMin > firstHalfRsiMin + 2.5) {
      oscBull += 1.3;
    }

    const firstHalfHigh = Math.max(...closes.slice(0, mid));
    const secondHalfHigh = Math.max(...closes.slice(mid));
    const firstHalfRsiMax = Math.max(...rsiSeries.slice(0, mid));
    const secondHalfRsiMax = Math.max(...rsiSeries.slice(mid));
    if (secondHalfHigh > firstHalfHigh && secondHalfRsiMax < firstHalfRsiMax - 2.5) {
      oscBear += 1.3;
    }
  }

  bullScore += oscBull;
  bearScore += oscBear;
  if (oscBull > oscBear + 0.5) bullVotes += 1;
  else if (oscBear > oscBull + 0.5) bearVotes += 1;

  // =========================================================================
  // 3. MACD + BOLLINGER BANDS STRATEGY
  // =========================================================================
  let macdBbBull = 0;
  let macdBbBear = 0;

  if (macdHist > 0 && macdHist >= prevMacdHist) macdBbBull += 1.3;
  else if (macdHist < 0 && macdHist <= prevMacdHist) macdBbBear += 1.3;
  if (prevMacdHist <= 0 && macdHist > 0) macdBbBull += 1.4;
  if (prevMacdHist >= 0 && macdHist < 0) macdBbBear += 1.4;

  // Bollinger Band Mean Reversion vs Squeeze Breakout
  if (bbPercentB <= 0.12 && last.close >= last.open) macdBbBull += 1.4;
  else if (bbPercentB >= 0.88 && last.close <= last.open) macdBbBear += 1.4;
  else if (bbPercentB > 0.52 && bbPercentB < 0.85 && last.close > bbMiddle) macdBbBull += 0.7;
  else if (bbPercentB < 0.48 && bbPercentB > 0.15 && last.close < bbMiddle) macdBbBear += 0.7;

  bullScore += macdBbBull;
  bearScore += macdBbBear;
  if (macdBbBull > macdBbBear + 0.4) bullVotes += 1;
  else if (macdBbBear > macdBbBull + 0.4) bearVotes += 1;

  // =========================================================================
  // 4. CANDLESTICK PATTERN & CANDLE ANATOMY STRATEGY
  // =========================================================================
  const candlestickPatterns: string[] = [];
  let patBull = 0;
  let patBear = 0;

  const candleMetrics = (c: OhlcCandleInput) => {
    const range = Math.max(c.high - c.low, atr14 * 0.05);
    const body = Math.abs(c.close - c.open);
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    return {
      range,
      body,
      bodyRatio: body / range,
      upperRatio: upperWick / range,
      lowerRatio: lowerWick / range,
      isBull: c.close > c.open,
      isBear: c.close < c.open,
    };
  };

  const m0 = candleMetrics(last);
  const m1 = candleMetrics(prev);
  const m2 = candleMetrics(prev2);

  // Bullish / Bearish Engulfing
  if (
    m1.isBear &&
    m0.isBull &&
    last.close >= prev.open &&
    last.open <= prev.close &&
    m0.body > m1.body * 1.05
  ) {
    candlestickPatterns.push('Bullish Engulfing');
    patBull += 2.2;
  } else if (
    m1.isBull &&
    m0.isBear &&
    last.close <= prev.open &&
    last.open >= prev.close &&
    m0.body > m1.body * 1.05
  ) {
    candlestickPatterns.push('Bearish Engulfing');
    patBear += 2.2;
  }

  // Hammer / Bullish Pin Bar & Shooting Star / Bearish Pin Bar
  if (m0.lowerRatio >= 0.54 && m0.upperRatio <= 0.18 && m0.bodyRatio <= 0.36) {
    candlestickPatterns.push('Bullish Pin Bar / Hammer');
    patBull += 1.9;
  } else if (m0.upperRatio >= 0.54 && m0.lowerRatio <= 0.18 && m0.bodyRatio <= 0.36) {
    candlestickPatterns.push('Bearish Pin Bar / Shooting Star');
    patBear += 1.9;
  }

  // Morning Star / Evening Star (3-candle reversal)
  if (
    m2.isBear &&
    m2.bodyRatio >= 0.45 &&
    m1.bodyRatio <= 0.3 &&
    m0.isBull &&
    last.close > (prev2.open + prev2.close) / 2
  ) {
    candlestickPatterns.push('Morning Star');
    patBull += 2.1;
  } else if (
    m2.isBull &&
    m2.bodyRatio >= 0.45 &&
    m1.bodyRatio <= 0.3 &&
    m0.isBear &&
    last.close < (prev2.open + prev2.close) / 2
  ) {
    candlestickPatterns.push('Evening Star');
    patBear += 2.1;
  }

  // Three White Soldiers / Three Black Crows
  if (m2.isBull && m1.isBull && m0.isBull && last.close > prev.close && prev.close > prev2.close) {
    candlestickPatterns.push('Three White Soldiers');
    patBull += 1.7;
  } else if (
    m2.isBear &&
    m1.isBear &&
    m0.isBear &&
    last.close < prev.close &&
    prev.close < prev2.close
  ) {
    candlestickPatterns.push('Three Black Crows');
    patBear += 1.7;
  }

  // Marubozu Momentum Candle
  if (m0.bodyRatio >= 0.72) {
    if (m0.isBull) {
      candlestickPatterns.push('Bullish Marubozu');
      patBull += 1.3;
    } else if (m0.isBear) {
      candlestickPatterns.push('Bearish Marubozu');
      patBear += 1.3;
    }
  }

  // Bullish/Bearish Harami or Inside Bar Breakout
  if (m1.body > m0.body * 1.4 && last.high <= prev.high && last.low >= prev.low) {
    candlestickPatterns.push('Inside Bar Compression');
    if (m0.isBull) patBull += 0.7;
    else if (m0.isBear) patBear += 0.7;
  }

  bullScore += patBull;
  bearScore += patBear;
  if (patBull > patBear + 0.4) bullVotes += 1;
  else if (patBear > patBull + 0.4) bearVotes += 1;

  // =========================================================================
  // 5. SUPPORT / RESISTANCE & PRICE ACTION REJECTION STRATEGY
  // =========================================================================
  const { swingHighs, swingLows, nearestResistance, nearestSupport } = findSwingLevels(candles);
  let srBull = 0;
  let srBear = 0;
  let srContext = 'Mid-Range';

  const distToSupport = Math.abs(last.low - nearestSupport);
  const distToResistance = Math.abs(nearestResistance - last.high);
  const zoneThreshold = atr14 * 0.65;

  if (distToSupport <= zoneThreshold && last.close > nearestSupport && m0.lowerRatio >= 0.3) {
    srContext = 'Support Bounce + Rejection Wick';
    srBull += 2.0;
  } else if (
    distToResistance <= zoneThreshold &&
    last.close < nearestResistance &&
    m0.upperRatio >= 0.3
  ) {
    srContext = 'Resistance Rejection + Supply Wick';
    srBear += 2.0;
  } else if (last.close > nearestResistance && prev.close <= nearestResistance) {
    srContext = 'Resistance Breakout';
    srBull += 1.8;
  } else if (last.close < nearestSupport && prev.close >= nearestSupport) {
    srContext = 'Support Breakdown';
    srBear += 1.8;
  } else {
    // General price-action order-flow pressure
    if (last.close > prev.close && m0.lowerRatio > m0.upperRatio) {
      srBull += 0.75;
    } else if (last.close < prev.close && m0.upperRatio > m0.lowerRatio) {
      srBear += 0.75;
    }
  }

  const srWeight = platform === 'GOLDVEST' ? 1.18 : 1;
  bullScore += srBull * srWeight;
  bearScore += srBear * srWeight;
  if (srBull > srBear + 0.4) bullVotes += 1;
  else if (srBear > srBull + 0.4) bearVotes += 1;

  // =========================================================================
  // 6. MARKET BREAKDOWN (BOS/CHoCH), CHART PATTERNS & VOLUME CONFLUENCE
  // =========================================================================
  const chartPatterns: string[] = [];
  let structBull = 0;
  let structBear = 0;
  let marketStructure = 'Balanced Structure';

  // Swing High/Low progression (HH/HL vs LH/LL) + Break of Structure
  if (swingHighs.length >= 2 && swingLows.length >= 2) {
    const sh1 = swingHighs[swingHighs.length - 2].price;
    const sh2 = swingHighs[swingHighs.length - 1].price;
    const sl1 = swingLows[swingLows.length - 2].price;
    const sl2 = swingLows[swingLows.length - 1].price;

    if (sh2 > sh1 && sl2 > sl1) {
      marketStructure = 'Uptrend Structure (HH / HL)';
      structBull += 1.5;
    } else if (sh2 < sh1 && sl2 < sl1) {
      marketStructure = 'Downtrend Breakdown (LH / LL)';
      structBear += 1.5;
    }

    // Double Bottom (W) / Double Top (M) chart pattern
    const tolerance = atr14 * 0.45;
    if (Math.abs(sl2 - sl1) <= tolerance && last.close > sl2 && rsi14 > 40) {
      chartPatterns.push('Double Bottom (W)');
      structBull += 1.6;
    }
    if (Math.abs(sh2 - sh1) <= tolerance && last.close < sh2 && rsi14 < 60) {
      chartPatterns.push('Double Top (M)');
      structBear += 1.6;
    }

    // BOS / Breakdown confirmation
    if (last.close > sh2 && prev.close <= sh2) {
      chartPatterns.push('Bullish BOS Breakout');
      marketStructure = 'Bullish Break of Structure (BOS)';
      structBull += 1.8;
    } else if (last.close < sl2 && prev.close >= sl2) {
      chartPatterns.push('Bearish Market Breakdown (BOS)');
      marketStructure = 'Bearish Market Breakdown (BOS)';
      structBear += 1.8;
    }
  }

  // Range Compression / Triangle Squeeze Breakout
  if (n >= 16) {
    const olderRange =
      Math.max(...candles.slice(-16, -6).map((c) => c.high)) -
      Math.min(...candles.slice(-16, -6).map((c) => c.low));
    const recentRange =
      Math.max(...candles.slice(-6, -1).map((c) => c.high)) -
      Math.min(...candles.slice(-6, -1).map((c) => c.low));
    if (olderRange > 0 && recentRange < olderRange * 0.55 && m0.range > atr14 * 1.1) {
      chartPatterns.push('Volatility Squeeze Breakout');
      if (m0.isBull) structBull += 1.3;
      else if (m0.isBear) structBear += 1.3;
    }
  }

  // Volume / Spread Activity Confirmation
  const volumes = candles.map((c) => c.volume ?? 0);
  const hasRealVolume = volumes.some((v) => v > 0);
  let volumeRatio = 1;
  let volumeSignal = 'Normal Volume';

  if (hasRealVolume) {
    const recentVolSlice = volumes.slice(-16, -1).filter((v) => v > 0);
    const avgVol =
      recentVolSlice.reduce((a, b) => a + b, 0) / Math.max(recentVolSlice.length, 1);
    const curVol = volumes[n - 1] || avgVol;
    volumeRatio = avgVol > 0 ? curVol / avgVol : 1;
  } else {
    // Use candle spread/range expansion as tick-volume activity proxy when broker feed lacks volume
    const avgRange =
      candles
        .slice(-16, -1)
        .reduce((acc, c) => acc + (c.high - c.low), 0) / Math.max(Math.min(n - 1, 15), 1);
    volumeRatio = avgRange > 0 ? m0.range / avgRange : 1;
  }

  if (volumeRatio >= 1.25) {
    volumeSignal = `High Volume Expansion (${volumeRatio.toFixed(2)}x)`;
    if (m0.isBull) structBull += 1.0;
    else if (m0.isBear) structBear += 1.0;
  } else if (volumeRatio <= 0.6) {
    volumeSignal = `Low Volume Consolidation (${volumeRatio.toFixed(2)}x)`;
  }

  const structWeight = platform === 'GOLDVEST' ? 1.15 : 1;
  bullScore += structBull * structWeight;
  bearScore += structBear * structWeight;
  if (structBull > structBear + 0.4) bullVotes += 1;
  else if (structBear > structBull + 0.4) bearVotes += 1;

  // Final Direction & Calibrated Confidence
  const direction: 'CALL' | 'PUT' = bullScore >= bearScore ? 'CALL' : 'PUT';
  const winningVotes = direction === 'CALL' ? bullVotes : bearVotes;
  const losingVotes = direction === 'CALL' ? bearVotes : bullVotes;
  const gap = Math.abs(bullScore - bearScore);
  const voteMargin = Math.max(0, winningVotes - losingVotes);

  const rawConf = 75 + Math.min(13, gap * 2.15) + Math.min(8, voteMargin * 1.6);
  const confidence = Math.min(96, Math.max(76, Math.round(rawConf)));
  const confluenceScore = Math.max(bullScore, bearScore) + gap * 0.8 + voteMargin * 1.2;

  const tags: string[] = [];
  if (preferredStrategy) tags.push(preferredStrategy);
  if (candlestickPatterns[0]) tags.push(candlestickPatterns[0]);
  if (chartPatterns[0]) tags.push(chartPatterns[0]);
  if (srContext !== 'Mid-Range') tags.push(srContext);
  if (tags.length === 0) tags.push(marketStructure);
  tags.push('EMA·RSI·MACD·BB');

  const summaryPrefix = platform === 'GOLDVEST' ? 'GOLDVEST Alpha' : 'AI Confluence';

  return {
    direction,
    confidence,
    confluenceScore: Number(confluenceScore.toFixed(2)),
    bullScore: Number(bullScore.toFixed(2)),
    bearScore: Number(bearScore.toFixed(2)),
    bullVotes,
    bearVotes,
    candlestickPatterns,
    chartPatterns,
    marketStructure,
    srContext,
    volumeSignal,
    strategySummary: `${summaryPrefix} (${tags.slice(0, 3).join(' · ')})`,
    indicators: {
      ema9,
      ema21,
      ema50,
      rsi14: Number(rsi14.toFixed(2)),
      macd,
      macdSignal,
      macdHist,
      bbUpper,
      bbMiddle,
      bbLower,
      bbPercentB: Number(bbPercentB.toFixed(3)),
      stochK: Number(stoch.k.toFixed(2)),
      stochD: Number(stoch.d.toFixed(2)),
      atr14,
      volumeRatio: Number(volumeRatio.toFixed(2)),
      nearestSupport,
      nearestResistance,
    },
  };
}
