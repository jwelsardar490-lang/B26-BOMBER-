import type { QuantexPair } from '../services/quantexService';

export type AssetCategory = 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

export interface MarketCatalogItem {
  symbol: string;
  quantexSymbol: string;
  displayLabel: string;
  name: string;
  market: 'otc' | 'live';
  category: AssetCategory;
  base: string;
  quote?: string;
  decimals: number;
  basePrice: number;
  payout: number;
  isOtc: boolean;
}

export const OTC_MARKETS: Record<
  AssetCategory,
  Array<{
    symbol: string;
    name: string;
    base?: string;
    quote?: string;
    ticker?: string;
    region?: string;
    decimals: number;
    basePrice: number;
    payout: number;
  }>
> = {
  forex: [
    { symbol: 'EUR/USD OTC', name: 'Euro / US Dollar OTC', base: 'EUR', quote: 'USD', decimals: 5, basePrice: 1.0852, payout: 93 },
    { symbol: 'GBP/USD OTC', name: 'British Pound / US Dollar OTC', base: 'GBP', quote: 'USD', decimals: 5, basePrice: 1.2674, payout: 92 },
    { symbol: 'USD/JPY OTC', name: 'US Dollar / Japanese Yen OTC', base: 'USD', quote: 'JPY', decimals: 3, basePrice: 151.42, payout: 91 },
    { symbol: 'AUD/USD OTC', name: 'Australian Dollar / US Dollar OTC', base: 'AUD', quote: 'USD', decimals: 5, basePrice: 0.6548, payout: 90 },
    { symbol: 'USD/CAD OTC', name: 'US Dollar / Canadian Dollar OTC', base: 'USD', quote: 'CAD', decimals: 5, basePrice: 1.3895, payout: 90 },
    { symbol: 'USD/CHF OTC', name: 'US Dollar / Swiss Franc OTC', base: 'USD', quote: 'CHF', decimals: 5, basePrice: 0.8812, payout: 89 },
    { symbol: 'NZD/USD OTC', name: 'New Zealand Dollar / US Dollar OTC', base: 'NZD', quote: 'USD', decimals: 5, basePrice: 0.5942, payout: 89 },
    { symbol: 'EUR/GBP OTC', name: 'Euro / British Pound OTC', base: 'EUR', quote: 'GBP', decimals: 5, basePrice: 0.8562, payout: 90 },
    { symbol: 'EUR/JPY OTC', name: 'Euro / Japanese Yen OTC', base: 'EUR', quote: 'JPY', decimals: 3, basePrice: 164.31, payout: 91 },
    { symbol: 'GBP/JPY OTC', name: 'British Pound / Japanese Yen OTC', base: 'GBP', quote: 'JPY', decimals: 3, basePrice: 191.88, payout: 92 },
    { symbol: 'USD/BDT OTC', name: 'US Dollar / Bangladeshi Taka OTC', base: 'USD', quote: 'BDT', decimals: 3, basePrice: 131.35, payout: 93 },
    { symbol: 'USD/INR OTC', name: 'US Dollar / Indian Rupee OTC', base: 'USD', quote: 'INR', decimals: 4, basePrice: 101.9265, payout: 91 },
    { symbol: 'USD/PKR OTC', name: 'US Dollar / Pakistani Rupee OTC', base: 'USD', quote: 'PKR', decimals: 2, basePrice: 288.29, payout: 91 },
    { symbol: 'USD/BRL OTC', name: 'US Dollar / Brazilian Real OTC', base: 'USD', quote: 'BRL', decimals: 4, basePrice: 5.7329, payout: 92 },
    { symbol: 'USD/ARS OTC', name: 'US Dollar / Argentine Peso OTC', base: 'USD', quote: 'ARS', decimals: 2, basePrice: 1744.6, payout: 92 },
  ],
  crypto: [
    { symbol: 'BTC/USD OTC', name: 'Bitcoin OTC', base: 'BTC', quote: 'USD', ticker: 'BTC', decimals: 2, basePrice: 43622.93, payout: 91 },
    { symbol: 'ETH/USD OTC', name: 'Ethereum OTC', base: 'ETH', quote: 'USD', ticker: 'ETH', decimals: 2, basePrice: 3425.8, payout: 90 },
    { symbol: 'SOL/USD OTC', name: 'Solana OTC', base: 'SOL', quote: 'USD', ticker: 'SOL', decimals: 2, basePrice: 214.65, payout: 89 },
    { symbol: 'XRP/USD OTC', name: 'Ripple OTC', base: 'XRP', quote: 'USD', ticker: 'XRP', decimals: 4, basePrice: 2.3845, payout: 88 },
  ],
  commodities: [
    { symbol: 'GOLD OTC', name: 'Gold Spot OTC', base: 'XAU', quote: 'USD', ticker: 'XAU', decimals: 3, basePrice: 3670.86, payout: 91 },
    { symbol: 'SILVER OTC', name: 'Silver Spot OTC', base: 'XAG', quote: 'USD', ticker: 'XAG', decimals: 4, basePrice: 42.67, payout: 89 },
    { symbol: 'CRUDE OIL OTC', name: 'Crude Oil WTI OTC', base: 'WTI', quote: 'USD', ticker: 'WTI', decimals: 3, basePrice: 47.755, payout: 88 },
  ],
  stocks: [
    { symbol: 'AAPL OTC', name: 'Apple Inc. OTC', base: 'AAPL', quote: 'USD', ticker: 'AAPL', decimals: 2, basePrice: 229.85, payout: 89 },
    { symbol: 'TSLA OTC', name: 'Tesla Inc. OTC', base: 'TSLA', quote: 'USD', ticker: 'TSLA', decimals: 2, basePrice: 348.2, payout: 90 },
    { symbol: 'NVDA OTC', name: 'NVIDIA Corp. OTC', base: 'NVDA', quote: 'USD', ticker: 'NVDA', decimals: 2, basePrice: 138.65, payout: 90 },
  ],
  indices: [
    { symbol: 'US500 OTC', name: 'S&P 500 Index OTC', base: 'US500', quote: 'USD', region: 'US', decimals: 1, basePrice: 6042.5, payout: 89 },
    { symbol: 'NAS100 OTC', name: 'Nasdaq 100 Index OTC', base: 'NAS100', quote: 'USD', region: 'US', decimals: 1, basePrice: 21380.4, payout: 90 },
  ],
};

export const REAL_MARKETS: Record<
  AssetCategory,
  Array<{
    symbol: string;
    quantexSymbol: string;
    name: string;
    decimals: number;
    basePrice: number;
  }>
> = {
  forex: [
    { symbol: 'EUR/USD', quantexSymbol: 'EURUSD', name: 'Euro / US Dollar', decimals: 5, basePrice: 1.0845 },
    { symbol: 'GBP/USD', quantexSymbol: 'GBPUSD', name: 'British Pound / US Dollar', decimals: 5, basePrice: 1.2684 },
    { symbol: 'USD/JPY', quantexSymbol: 'USDJPY', name: 'US Dollar / Japanese Yen', decimals: 3, basePrice: 153.42 },
    { symbol: 'AUD/USD', quantexSymbol: 'AUDUSD', name: 'Australian Dollar / US Dollar', decimals: 5, basePrice: 0.6542 },
    { symbol: 'USD/CAD', quantexSymbol: 'USDCAD', name: 'US Dollar / Canadian Dollar', decimals: 5, basePrice: 1.3892 },
    { symbol: 'USD/CHF', quantexSymbol: 'USDCHF', name: 'US Dollar / Swiss Franc', decimals: 5, basePrice: 0.8815 },
    { symbol: 'NZD/USD', quantexSymbol: 'NZDUSD', name: 'New Zealand Dollar / US Dollar', decimals: 5, basePrice: 0.5968 },
    { symbol: 'EUR/GBP', quantexSymbol: 'EURGBP', name: 'Euro / British Pound', decimals: 5, basePrice: 0.8551 },
    { symbol: 'EUR/JPY', quantexSymbol: 'EURJPY', name: 'Euro / Japanese Yen', decimals: 3, basePrice: 166.38 },
    { symbol: 'GBP/JPY', quantexSymbol: 'GBPJPY', name: 'British Pound / Japanese Yen', decimals: 3, basePrice: 194.62 },
    { symbol: 'AUD/JPY', quantexSymbol: 'AUDJPY', name: 'Australian Dollar / Japanese Yen', decimals: 3, basePrice: 100.36 },
    { symbol: 'EUR/AUD', quantexSymbol: 'EURAUD', name: 'Euro / Australian Dollar', decimals: 5, basePrice: 1.6578 },
    { symbol: 'EUR/CAD', quantexSymbol: 'EURCAD', name: 'Euro / Canadian Dollar', decimals: 5, basePrice: 1.5066 },
    { symbol: 'GBP/AUD', quantexSymbol: 'GBPAUD', name: 'British Pound / Australian Dollar', decimals: 5, basePrice: 1.9388 },
    { symbol: 'GBP/CAD', quantexSymbol: 'GBPCAD', name: 'British Pound / Canadian Dollar', decimals: 5, basePrice: 1.7621 },
  ],
  crypto: [
    { symbol: 'BTC/USD', quantexSymbol: 'BTCUSD', name: 'Bitcoin', decimals: 2, basePrice: 91450 },
    { symbol: 'ETH/USD', quantexSymbol: 'ETHUSD', name: 'Ethereum', decimals: 2, basePrice: 3180 },
    { symbol: 'SOL/USD', quantexSymbol: 'SOLUSD', name: 'Solana', decimals: 2, basePrice: 214.5 },
    { symbol: 'XRP/USD', quantexSymbol: 'XRPUSD', name: 'Ripple', decimals: 4, basePrice: 1.124 },
    { symbol: 'BNB/USD', quantexSymbol: 'BNBUSD', name: 'Binance Coin', decimals: 2, basePrice: 625.4 },
    { symbol: 'ADA/USD', quantexSymbol: 'ADAUSD', name: 'Cardano', decimals: 4, basePrice: 0.742 },
    { symbol: 'DOGE/USD', quantexSymbol: 'DOGEUSD', name: 'Dogecoin', decimals: 4, basePrice: 0.368 },
    { symbol: 'LTC/USD', quantexSymbol: 'LTCUSD', name: 'Litecoin', decimals: 2, basePrice: 88.6 },
  ],
  commodities: [
    { symbol: 'XAU/USD', quantexSymbol: 'XAUUSD', name: 'Gold', decimals: 2, basePrice: 2635.5 },
    { symbol: 'XAG/USD', quantexSymbol: 'XAGUSD', name: 'Silver', decimals: 3, basePrice: 30.84 },
    { symbol: 'WTI', quantexSymbol: 'USOIL', name: 'Crude Oil', decimals: 2, basePrice: 69.42 },
    { symbol: 'BRENT', quantexSymbol: 'UKBRENT', name: 'Brent Oil', decimals: 2, basePrice: 73.18 },
    { symbol: 'NGAS', quantexSymbol: 'NGAS', name: 'Natural Gas', decimals: 3, basePrice: 2.94 },
  ],
  stocks: [
    { symbol: 'AAPL', quantexSymbol: 'AAPL', name: 'Apple', decimals: 2, basePrice: 228.4 },
    { symbol: 'TSLA', quantexSymbol: 'TSLA', name: 'Tesla', decimals: 2, basePrice: 324.8 },
    { symbol: 'NVDA', quantexSymbol: 'NVDA', name: 'NVIDIA', decimals: 2, basePrice: 142.6 },
    { symbol: 'MSFT', quantexSymbol: 'MSFT', name: 'Microsoft', decimals: 2, basePrice: 418.2 },
    { symbol: 'AMZN', quantexSymbol: 'AMZN', name: 'Amazon', decimals: 2, basePrice: 206.5 },
    { symbol: 'GOOGL', quantexSymbol: 'GOOGL', name: 'Alphabet', decimals: 2, basePrice: 179.4 },
    { symbol: 'META', quantexSymbol: 'META', name: 'Meta', decimals: 2, basePrice: 576.3 },
  ],
  indices: [
    { symbol: 'US500', quantexSymbol: 'US500', name: 'S&P 500', decimals: 1, basePrice: 5912.4 },
    { symbol: 'NAS100', quantexSymbol: 'NAS100', name: 'Nasdaq 100', decimals: 1, basePrice: 20680.5 },
    { symbol: 'US30', quantexSymbol: 'US30', name: 'Dow Jones', decimals: 1, basePrice: 43640.2 },
    { symbol: 'GER40', quantexSymbol: 'GER40', name: 'DAX 40', decimals: 1, basePrice: 19245.8 },
    { symbol: 'UK100', quantexSymbol: 'UK100', name: 'FTSE 100', decimals: 1, basePrice: 8145.6 },
  ],
};

export const LIVE_MARKET_PAIRS = {
  REAL: {
    forex: REAL_MARKETS.forex.map((item) => item.symbol),
    crypto: REAL_MARKETS.crypto.map((item) => item.symbol),
    commodities: REAL_MARKETS.commodities.map((item) => item.symbol),
    stocks: REAL_MARKETS.stocks.map((item) => item.symbol),
    indices: REAL_MARKETS.indices.map((item) => item.symbol),
  },
  OTC: {
    forex: OTC_MARKETS.forex.map((item) => item.symbol),
    crypto: OTC_MARKETS.crypto.map((item) => item.symbol),
    commodities: OTC_MARKETS.commodities.map((item) => item.symbol),
    stocks: OTC_MARKETS.stocks.map((item) => item.symbol),
    indices: OTC_MARKETS.indices.map((item) => item.symbol),
  },
};

function stripOtcLabel(symbol: string): string {
  return symbol.replace(/\s+OTC$/i, '').trim();
}

const QUANTEX_OTC_SYMBOL_MAP: Record<string, string> = {
  'USD/BRL OTC': 'USDBRL_otc',
  'BRL/USD OTC': 'USDBRL_otc',
  'GOLD OTC': 'XAUUSD_otc',
  'XAU/USD OTC': 'XAUUSD_otc',
  'SILVER OTC': 'XAGUSD_otc',
  'XAG/USD OTC': 'XAGUSD_otc',
  'CRUDE OIL OTC': 'USCrude_otc',
  'USCRUDE OTC': 'USCrude_otc',
};

function toInternalOtcSymbol(symbol: string): string {
  const mapped = QUANTEX_OTC_SYMBOL_MAP[symbol.trim().toUpperCase()];
  if (mapped) return mapped;
  const clean = stripOtcLabel(symbol)
    .replace(/\//g, '')
    .replace(/\s+/g, '');
  return `${clean}_otc`;
}

let cachedOtcAssets: MarketCatalogItem[] | null = null;
let cachedOtcPairs: QuantexPair[] | null = null;

export function getOtcCatalogAssets(): MarketCatalogItem[] {
  if (cachedOtcAssets) return cachedOtcAssets;
  const result: MarketCatalogItem[] = [];
  (Object.keys(OTC_MARKETS) as AssetCategory[]).forEach((category) => {
    for (const item of OTC_MARKETS[category]) {
      const displayLabel = stripOtcLabel(item.symbol);
      const [parsedBase, parsedQuote] = displayLabel.includes('/')
        ? displayLabel.split('/')
        : [item.ticker || displayLabel, undefined];
      result.push({
        symbol: item.symbol,
        quantexSymbol: toInternalOtcSymbol(item.symbol),
        displayLabel,
        name: item.name,
        market: 'otc',
        category,
        base: item.base || parsedBase,
        quote: item.quote || parsedQuote,
        decimals: item.decimals,
        basePrice: item.basePrice,
        payout: item.payout,
        isOtc: true,
      });
    }
  });
  cachedOtcAssets = result;
  return result;
}

export function getRealCatalogAssets(): MarketCatalogItem[] {
  const result: MarketCatalogItem[] = [];
  (Object.keys(REAL_MARKETS) as AssetCategory[]).forEach((category) => {
    for (const item of REAL_MARKETS[category]) {
      const [parsedBase, parsedQuote] = item.symbol.includes('/')
        ? item.symbol.split('/')
        : [item.symbol, undefined];
      result.push({
        symbol: item.quantexSymbol,
        quantexSymbol: item.quantexSymbol,
        displayLabel: item.symbol,
        name: item.name,
        market: 'live',
        category,
        base: parsedBase,
        quote: parsedQuote,
        decimals: item.decimals,
        basePrice: item.basePrice,
        payout: 0,
        isOtc: false,
      });
    }
  });
  return result;
}

export function getOtcCatalogPairs(): QuantexPair[] {
  if (cachedOtcPairs) return cachedOtcPairs;
  const nowIso = new Date().toISOString();
  cachedOtcPairs = getOtcCatalogAssets().map((asset) => ({
    symbol: asset.symbol,
    name: asset.name,
    displayLabel: asset.displayLabel,
    market: 'otc',
    category: asset.category,
    open: true,
    payout: asset.payout,
    updated_at: nowIso,
  }));
  return cachedOtcPairs;
}

function normalizeLookupKey(raw: string): string {
  return raw
    .replace(/(_otc|-otc|_live|-live|\s+otc|\s+live)/gi, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
}

/**
 * Merges live pairs returned by QUANTEX API with the user's REAL market catalog.
 * QUANTEX live pairs take priority for symbols, open status, and real payouts;
 * remaining catalog assets remain selectable and send their mapped QUANTEX symbol.
 */
export function mergeQuantexRealPairs(quantexLivePairs: QuantexPair[]): QuantexPair[] {
  const nowIso = new Date().toISOString();
  const byNormKey = new Map<string, QuantexPair>();

  for (const qp of quantexLivePairs) {
    if (qp.market !== 'live') continue;
    byNormKey.set(normalizeLookupKey(qp.symbol), qp);
    if (qp.displayLabel) {
      byNormKey.set(normalizeLookupKey(qp.displayLabel), qp);
    }
  }

  const seenSymbols = new Set<string>();
  const merged: QuantexPair[] = [];

  for (const qp of quantexLivePairs) {
    if (qp.market !== 'live') continue;
    seenSymbols.add(qp.symbol);
    merged.push(qp);
  }

  for (const asset of getRealCatalogAssets()) {
    const existing =
      byNormKey.get(normalizeLookupKey(asset.quantexSymbol)) ||
      byNormKey.get(normalizeLookupKey(asset.displayLabel));

    if (existing) {
      if (!seenSymbols.has(existing.symbol)) {
        seenSymbols.add(existing.symbol);
        merged.push(existing);
      }
      continue;
    }

    if (!seenSymbols.has(asset.quantexSymbol)) {
      seenSymbols.add(asset.quantexSymbol);
      merged.push({
        symbol: asset.quantexSymbol,
        name: asset.name,
        displayLabel: asset.displayLabel,
        market: 'live',
        category: asset.category,
        open: true,
        payout: 0,
        updated_at: nowIso,
      });
    }
  }

  return merged;
}

export function findOtcAssetMeta(symbolOrDisplay?: string): MarketCatalogItem {
  const all = getOtcCatalogAssets();
  if (!symbolOrDisplay) return all[0];
  const rawUpper = symbolOrDisplay.trim().toUpperCase();
  const mappedQuantex = QUANTEX_OTC_SYMBOL_MAP[rawUpper];
  const targetKey = normalizeLookupKey(symbolOrDisplay);
  return (
    all.find(
      (a) =>
        a.symbol.toUpperCase() === rawUpper ||
        a.quantexSymbol.toUpperCase() === rawUpper ||
        (mappedQuantex && a.quantexSymbol.toUpperCase() === mappedQuantex.toUpperCase()) ||
        normalizeLookupKey(a.symbol) === targetKey ||
        normalizeLookupKey(a.quantexSymbol) === targetKey ||
        normalizeLookupKey(a.displayLabel) === targetKey
    ) || all[0]
  );
}
