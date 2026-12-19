import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '../components/Button';
import { PairFlags } from '../components/CurrencyFlags';
import { MarketPairCard } from '../components/MarketPairCard';
import { LiveAnalysisCard } from '../components/LiveAnalysisCard';
import { UserProfile, DailyUsage, SignalResultStatus } from '../types';
import { dbService, sanitizeFirestoreId } from '../services/dbService';
import { getDhakaDate } from '../firebase';
import { usePageLoadingEffect } from '../context/LoadingContext';
import { usePlatform } from '../context/PlatformContext';
import {
  quantexService,
  QuantexPair,
  QuantexStrategy,
  QuantexLiveSignal,
  formatPairDisplay,
} from '../services/quantexService';
import {
  getOtcCatalogPairs,
  mergeQuantexRealPairs,
} from '../data/marketPairs';
import {
  fetchLiveTicksSmart,
  inferPriceDecimals,
} from '../services/goldvestMarketService';
import {
  ArrowLeft,
  Zap,
  Search,
  Loader2,
  Clock,
  Crown,
  AlertCircle,
  X,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';

interface LiveSignalProps {
  user: UserProfile;
  setCurrentTab: (tab: string) => void;
}

type SignalState = 'idle' | 'loading' | 'analyzing' | 'quota_blocked' | 'error';
type CategoryFilter = 'ALL' | 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'forex', label: 'Forex' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'commodities', label: 'Commodities' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'indices', label: 'Indices' },
];

export const LiveSignal: React.FC<LiveSignalProps> = ({ user, setCurrentTab }) => {
  const [marketMode, setMarketMode] = useState<'OTC' | 'REAL'>('OTC');
  const [signalMode, setSignalMode] = useState<'manual' | 'auto'>('manual');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const otcPairs = useMemo(() => getOtcCatalogPairs(), []);
  const [realPairs, setRealPairs] = useState<QuantexPair[]>(() => mergeQuantexRealPairs([]));
  const [realPairsLoading, setRealPairsLoading] = useState(true);
  const [realPairsError, setRealPairsError] = useState<string | null>(null);
  const [strategies, setStrategies] = useState<QuantexStrategy[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<string>('');
  const [selectedPair, setSelectedPair] = useState<QuantexPair | null>(null);
  const [timeframe, setTimeframe] = useState('M1');
  const [signalState, setSignalState] = useState<SignalState>('idle');
  const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
  const [bonusSignals, setBonusSignals] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLifetime = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const { platform, isGoldvest } = usePlatform();
  const activePlatform = platform || 'QUOTEX';
  const [livePairQuote, setLivePairQuote] = useState<string | null>(null);

  useEffect(() => {
    if (!isGoldvest || signalMode !== 'manual' || !selectedPair || signalState === 'analyzing') {
      setLivePairQuote(null);
      return;
    }
    let active = true;
    const targetSym = selectedPair.symbol;

    const loadQuote = async () => {
      try {
        const res = await fetchLiveTicksSmart({
          pairs: [targetSym],
          platform: 'GOLDVEST',
        });
        const found = res.ticks?.find(
          (t) => t.symbol.toUpperCase() === targetSym.toUpperCase() && t.available
        );
        if (active && found) {
          const dec = inferPriceDecimals([found.price], 2);
          setLivePairQuote(found.price.toFixed(dec));
        }
      } catch {
        // Ignore transient quote fetch errors
      }
    };

    loadQuote();
    const timer = setInterval(loadQuote, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isGoldvest, signalMode, selectedPair, signalState]);

  useEffect(() => {
    let active = true;
    Promise.all([
      dbService.getDailyUsage(user.id),
      dbService.getBonusSignalsAvailable(user.id),
    ])
      .then(([usage, bonus]) => {
        if (active) {
          setDailyUsage(usage);
          setBonusSignals(bonus);
        }
      })
      .catch((err) => console.error('Usage fetch error:', err));
    return () => {
      active = false;
    };
  }, [user.id]);

  const loadMarketData = useCallback(async () => {
    setRealPairsLoading(true);
    setRealPairsError(null);
    try {
      const [loadedPairs, loadedStrategies] = await Promise.allSettled([
        quantexService.getPairs('quotex', 'live'),
        quantexService.getStrategies(),
      ]);

      if (loadedPairs.status === 'fulfilled') {
        setRealPairs(mergeQuantexRealPairs(loadedPairs.value));
      } else {
        setRealPairs(mergeQuantexRealPairs([]));
        const msg =
          loadedPairs.reason instanceof Error
            ? loadedPairs.reason.message
            : `Failed to load ${activePlatform} live market pairs.`;
        setRealPairsError(msg);
      }

      if (loadedStrategies.status === 'fulfilled' && loadedStrategies.value.length > 0) {
        setStrategies(loadedStrategies.value);
        setSelectedStrategy((prev) => prev || loadedStrategies.value[0].key);
      }
    } finally {
      setRealPairsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMarketData();
  }, [loadMarketData]);

  usePageLoadingEffect(
    'live',
    marketMode === 'REAL' && realPairsLoading && realPairs.length === 0,
    'Connecting to Market Data...'
  );

  const modePairs = useMemo(
    () => (marketMode === 'OTC' ? otcPairs : realPairs),
    [marketMode, otcPairs, realPairs]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      ALL: modePairs.length,
      forex: 0,
      crypto: 0,
      commodities: 0,
      stocks: 0,
      indices: 0,
    };
    for (const pair of modePairs) {
      const cat = (pair.category || '').toLowerCase() as Exclude<CategoryFilter, 'ALL'>;
      if (cat in counts) {
        counts[cat] += 1;
      }
    }
    return counts;
  }, [modePairs]);

  const filteredPairs = useMemo(() => {
    const byCategory =
      selectedCategory === 'ALL'
        ? modePairs
        : modePairs.filter((p) => (p.category || '').toLowerCase() === selectedCategory);
    const q = searchQuery.trim().toLowerCase();
    const matched = !q
      ? byCategory
      : byCategory.filter(
          (p) =>
            p.displayLabel.toLowerCase().includes(q) ||
            p.symbol.toLowerCase().includes(q) ||
            (p.name && p.name.toLowerCase().includes(q)) ||
            (p.category && p.category.toLowerCase().includes(q))
        );
    // Open markets first, sorted by payout descending
    return [...matched].sort((a, b) => {
      if (a.open !== b.open) return a.open ? -1 : 1;
      return (b.payout || 0) - (a.payout || 0);
    });
  }, [modePairs, selectedCategory, searchQuery]);

  const handleSelectPair = useCallback((pair: QuantexPair) => {
    setSignalMode('manual');
    setSelectedPair(pair);
    setSignalState('idle');
    setErrorMsg(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleRequestSignal = async () => {
    if (signalMode === 'manual' && !selectedPair) return;
    const isGold247 =
      isGoldvest &&
      selectedPair &&
      (selectedPair.category === 'crypto' || /xau|gold/i.test(selectedPair.symbol));
    if (signalMode === 'manual' && selectedPair && !selectedPair.open && !isGold247) {
      setSignalState('error');
      setErrorMsg(
        `${selectedPair.displayLabel} (${selectedPair.market.toUpperCase()}) is currently closed on ${activePlatform}.`
      );
      return;
    }

    setSignalState('loading');
    setErrorMsg(null);

    try {
      const [latestUsage, latestBonus] = await Promise.all([
        dbService.getDailyUsage(user.id),
        dbService.getBonusSignalsAvailable(user.id),
      ]);
      setDailyUsage(latestUsage);
      setBonusSignals(latestBonus);

      if (!isLifetime && latestUsage.signal_count >= 4 && latestBonus <= 0) {
        setSignalState('quota_blocked');
        setErrorMsg(
          'Daily free limit (4 / 4 signals) reached for today. Resets at 00:00 Asia/Dhaka time or upgrade to Lifetime Premium.'
        );
        return;
      }

      setSignalState('analyzing');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to verify signal workspace.');
      setSignalState('error');
    }
  };

  const handleCancelAnalysis = () => {
    setSignalState('idle');
  };

  const showWorkspace = signalMode === 'auto' || selectedPair !== null;

  return (
    <div className="max-w-lg md:max-w-3xl mx-auto px-4 pt-3.5 pb-32 md:pb-12 space-y-4 animate-page-enter">
      {/* Sub-header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            aria-label="Back to Dashboard"
            className="morph-btn morph-secondary w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#E9D5FF]" />
          </button>

          <div
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 ${
              isGoldvest
                ? 'bg-gradient-to-br from-[#B45309] to-[#78350F] border-[#FEF08A]/75 text-[#FFFBEB] shadow-[0_6px_14px_rgba(146,64,14,0.3)]'
                : 'bg-[#241848] border-[#C084FC]/70 text-[#E9D5FF] shadow-[0_4px_12px_rgba(147,51,234,0.3)]'
            }`}
          >
            <Zap className="w-4 h-4" />
          </div>

          <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#F8F7FC] text-3d truncate">
            {isGoldvest ? 'GOLDVEST Live' : 'Live Signals'}
          </h1>
        </div>

        {/* Market Mode Segmented Toggle: OTC | Real */}
        <div className="glass-search-bar p-1 rounded-full flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMarketMode('OTC');
              setSelectedPair(null);
              setSignalState('idle');
            }}
            className={`morph-btn px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer text-3d ${
              marketMode === 'OTC'
                ? 'morph-explore'
                : 'morph-secondary'
            }`}
          >
            <span className="morph-btn-label">OTC</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMarketMode('REAL');
              setSelectedPair(null);
              setSignalState('idle');
            }}
            className={`morph-btn px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer text-3d ${
              marketMode === 'REAL'
                ? 'morph-explore'
                : 'morph-secondary'
            }`}
          >
            <span className="morph-btn-label">Real</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher (Manual Pair vs Auto Best Market) + Frosted Glass Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 glass-search-bar rounded-2xl transition-all">
          <Search className="w-4 h-4 text-[#9B8FC7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activePlatform} pair — e.g. EUR/USD`}
            aria-label="Search market pair"
            className="w-full bg-transparent rounded-2xl pl-10 pr-9 py-2.5 text-sm text-[#F8F7FC] placeholder-[#9B8FC7] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#B7AEDB] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setSignalMode((prev) => (prev === 'auto' ? 'manual' : 'auto'));
            setSignalState('idle');
            setErrorMsg(null);
          }}
          className={`morph-btn pl-3.5 pr-1.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 ${
            signalMode === 'auto' ? 'morph-primary' : 'morph-explore'
          }`}
        >
          <span className="morph-btn-label">
            {signalMode === 'auto' ? 'Auto: ON' : 'Auto Market'}
          </span>
          <span className="morph-orb w-6 h-6" aria-hidden="true">
            <ArrowRight className="morph-arrow w-3 h-3 text-white" />
          </span>
        </button>
      </div>

      {/* Frosted Glass Category Filter Chips */}
      {signalState !== 'analyzing' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {CATEGORY_TABS.filter((tab) => tab.id === 'ALL' || categoryCounts[tab.id] > 0).map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  isActive ? 'glass-filter-chip-active' : 'glass-filter-chip'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono-tabular text-[10px] opacity-80">
                  {categoryCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Pair / Auto Signal Workspace or Live Analysis Card */}
      {showWorkspace && (
        signalState === 'analyzing' ? (
          <LiveAnalysisCard
            mode={signalMode}
            pairSymbol={selectedPair?.symbol}
            pairDisplay={selectedPair?.displayLabel}
            pairMarket={selectedPair ? (selectedPair.market === 'otc' ? 'OTC' : 'REAL') : marketMode}
            timeframe={timeframe}
            strategy={selectedStrategy || undefined}
            platform={activePlatform}
            onCancel={handleCancelAnalysis}
            onSignalGenerated={(sig: QuantexLiveSignal) => {
              const recordId = `live_${sanitizeFirestoreId(sig.id)}`;
              const pairDisplay = sig.name
                ? formatPairDisplay(sig.pair, sig.name)
                : formatPairDisplay(sig.pair);
              const marketType =
                sig.market === 'otc' || /\botc\b/i.test(sig.pair) ? 'OTC' : 'REAL';
              let mappedResult: SignalResultStatus = 'PENDING';
              if (sig.status === 'settled' && sig.result) {
                if (sig.result === 'WIN') {
                  mappedResult = sig.mtg_level && sig.mtg_level > 0 ? 'MTG' : 'WIN';
                } else if (sig.result === 'LOSS') {
                  mappedResult = 'LOSS';
                }
              }
              const entryDate = new Date(sig.entry_at);
              const entryDisplay = Number.isNaN(entryDate.getTime())
                ? new Intl.DateTimeFormat('en-GB', {
                    timeZone: 'Asia/Dhaka',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(new Date())
                : new Intl.DateTimeFormat('en-GB', {
                    timeZone: 'Asia/Dhaka',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(entryDate);

              dbService
                .saveSignalHistoryRecord(user.id, {
                  id: recordId,
                  pair: sig.pair,
                  pair_display: pairDisplay,
                  market: marketType,
                  direction: sig.direction,
                  timeframe: sig.timeframe || timeframe,
                  source: 'LIVE',
                  result: mappedResult,
                  confidence: sig.confidence,
                  payout: sig.payout,
                  entry_time: sig.entry_at || new Date().toISOString(),
                  entry_display: entryDisplay,
                  expiry_time: sig.expiry_at,
                  usage_date: getDhakaDate(),
                  external_signal_id: sig.id,
                })
                .catch((err) => console.error('Signal history save error:', err));

              dbService
                .checkAndConsumeSignalQuota(user.id)
                .then((res) => {
                  if (!res.isPremium) {
                    setDailyUsage((prev) =>
                      prev
                        ? { ...prev, signal_count: res.count }
                        : {
                            id: `${user.id}_${getDhakaDate()}`,
                            user_id: user.id,
                            usage_date: getDhakaDate(),
                            signal_count: res.count,
                          }
                    );
                    if (typeof res.bonusRemaining === 'number') {
                      setBonusSignals(res.bonusRemaining);
                    }
                  }
                })
                .catch((err) => console.error('Quota update error:', err));

              dbService.awardSignalActivityXp(user, 15, 'live_signal');
            }}
            onSignalSettled={(settled: QuantexLiveSignal) => {
              if (!settled.result || (settled.result !== 'WIN' && settled.result !== 'LOSS')) return;
              const recordId = `live_${sanitizeFirestoreId(settled.id)}`;
              const mappedResult =
                settled.result === 'WIN' && settled.mtg_level && settled.mtg_level > 0
                  ? 'MTG'
                  : settled.result;
              dbService
                .updateSignalHistoryResult(user.id, recordId, mappedResult)
                .catch((err) => console.error('Signal settlement update error:', err));
            }}
          />
        ) : (
          <section className="surface-card-highlight rounded-2xl p-4 sm:p-5 space-y-4 animate-page-enter">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PairFlags pair={selectedPair ? selectedPair.displayLabel : 'EUR/USD'} />
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base font-bold text-[#F8F7FC] truncate">
                    {signalMode === 'auto'
                      ? marketMode === 'OTC'
                        ? 'Auto Best Market (OTC)'
                        : `Auto Best Market (${activePlatform})`
                      : `${selectedPair?.displayLabel} `}
                    {signalMode === 'manual' && selectedPair && (
                      <span className={`text-xs font-semibold ${isGoldvest ? 'text-[#FACC15]' : 'text-[#C084FC]'}`}>
                        ({selectedPair.market === 'otc' ? 'OTC' : 'REAL'}
                        {selectedPair.payout > 0 ? ` · ${selectedPair.payout}%` : ''})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#B7AEDB]">
                    {isGoldvest && livePairQuote && (
                      <span className="font-mono-tabular font-bold text-[#FDE047] mr-2">
                        Live: {livePairQuote} ·
                      </span>
                    )}
                    {isLifetime
                      ? 'Unlimited Premium Allowance'
                      : `${dailyUsage?.signal_count ?? 0} / 4 Free Signals Used Today${
                          bonusSignals > 0 ? ` · +${bonusSignals} Bonus` : ''
                        }`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPair(null);
                  setSignalMode('manual');
                  setSignalState('idle');
                }}
                aria-label="Close workspace"
                className="morph-btn morph-secondary w-8 h-8 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {strategies.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#B7AEDB] font-medium shrink-0">Strategy</span>
                <select
                  value={selectedStrategy}
                  onChange={(e) => setSelectedStrategy(e.target.value)}
                  aria-label="Signal Strategy"
                  className="surface-inset rounded-xl px-3 py-1.5 text-xs font-semibold text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                >
                  {strategies.map((st) => (
                    <option key={st.key} value={st.key} className="bg-[#1B1139] text-[#F8F7FC]">
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="grid grid-cols-5 gap-1.5 sm:w-64">
                {['M1', 'M2', 'M3', 'M5', 'M15'].map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      setTimeframe(tf);
                      if (signalState !== 'idle') setSignalState('idle');
                    }}
                    className={`morph-btn py-2 rounded-full font-mono-tabular text-xs font-bold cursor-pointer ${
                      timeframe === tf ? 'morph-primary' : 'morph-secondary opacity-80'
                    }`}
                  >
                    <span className="morph-btn-label">{tf}</span>
                  </button>
                ))}
              </div>

              <Button
                variant="purple"
                size="md"
                onClick={handleRequestSignal}
                disabled={signalState === 'loading'}
              >
                {signalState === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    {signalMode === 'auto'
                      ? 'Analyze Best Market'
                      : `Analyze ${selectedPair?.displayLabel}`}
                  </>
                )}
              </Button>
            </div>

            {signalState === 'quota_blocked' && (
              <div className="rounded-xl bg-red-500/12 border border-red-400/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-red-200">
                  <Clock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                <Button
                  variant="gold"
                  morphRole="special"
                  size="sm"
                  onClick={() => setCurrentTab('upgrade')}
                >
                  <Crown className="w-3.5 h-3.5 text-[#4ADE80]" />
                  Upgrade
                </Button>
              </div>
            )}

            {signalState === 'error' && (
              <div className="rounded-xl bg-red-500/12 border border-red-400/25 p-3.5 flex items-center gap-2 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </section>
        )
      )}

      {/* 2-Column Market Pair Grid */}
      {signalState !== 'analyzing' && (
        <>
          {marketMode === 'REAL' && realPairsError && (
            <div className="surface-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border border-amber-400/25">
              <div className="flex items-center gap-2 text-[11px] text-amber-200 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">{realPairsError}</span>
              </div>
              <button
                type="button"
                onClick={loadMarketData}
                disabled={realPairsLoading}
                className="morph-btn morph-secondary px-3 py-1 rounded-full text-[10px] font-bold text-[#E9D5FF] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${realPairsLoading ? 'animate-spin' : ''}`} />
                Retry
              </button>
            </div>
          )}

          {marketMode === 'REAL' && realPairsLoading && realPairs.length === 0 ? (
            <div className="surface-card rounded-2xl py-12 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className={`w-6 h-6 animate-spin ${isGoldvest ? 'text-[#FACC15]' : 'text-[#C084FC]'}`} />
              <div className="text-xs text-[#B7AEDB]">Loading live {activePlatform} pairs...</div>
            </div>
          ) : filteredPairs.length === 0 ? (
            <div className="surface-card rounded-2xl py-12 text-center space-y-2">
              <div className="text-sm font-semibold text-[#F8F7FC]">No matching pairs</div>
              <p className="text-xs text-[#B7AEDB]">
                Try switching OTC / Real or searching another symbol.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
              {filteredPairs.map((pair) => {
                const isSelected = signalMode === 'manual' && selectedPair?.symbol === pair.symbol;
                return (
                  <MarketPairCard
                    key={pair.symbol}
                    pair={pair}
                    isSelected={isSelected}
                    onSelect={handleSelectPair}
                    marketTag={pair.market === 'otc' ? 'OTC' : 'Real'}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
