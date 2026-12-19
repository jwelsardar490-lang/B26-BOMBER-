import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MarketPairCard } from '../components/MarketPairCard';
import { FutureAnalysisCard, FutureRequestConfig } from '../components/FutureAnalysisCard';
import { UserProfile, DailyUsage } from '../types';
import { dbService, sanitizeFirestoreId } from '../services/dbService';
import { getDhakaDate } from '../firebase';
import { usePageLoadingEffect } from '../context/LoadingContext';
import { usePlatform } from '../context/PlatformContext';
import {
  quantexService,
  QuantexPair,
  QuantexFutureJob,
  formatPairDisplay,
} from '../services/quantexService';
import { getOtcCatalogPairs, mergeQuantexRealPairs } from '../data/marketPairs';
import {
  fetchLiveTicksSmart,
  inferPriceDecimals,
} from '../services/goldvestMarketService';
import {
  Search,
  Calendar,
  Loader2,
  Clock,
  Crown,
  AlertCircle,
  RefreshCw,
  Zap,
  X,
} from 'lucide-react';
import { Button } from '../components/Button';

interface FutureSignalProps {
  user: UserProfile;
  setCurrentTab: (tab: string) => void;
}

type FutureState = 'idle' | 'loading' | 'scanning' | 'quota_blocked' | 'error';
type CategoryFilter = 'ALL' | 'forex' | 'crypto' | 'commodities' | 'stocks' | 'indices';

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'forex', label: 'Forex' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'commodities', label: 'Commodities' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'indices', label: 'Indices' },
];

function getDhakaHHMM(offsetMinutes = 0): string {
  const target = new Date(Date.now() + offsetMinutes * 60_000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(target);
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const mm = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hh}:${mm}`;
}

function addMinutesHHMM(hhmm: string, deltaMin: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const total = (Number(m[1]) * 60 + Number(m[2]) + deltaMin) % 1440;
  const wrapped = (total + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const FutureSignal: React.FC<FutureSignalProps> = ({ user, setCurrentTab }) => {
  const [marketMode, setMarketMode] = useState<'OTC' | 'LIVE'>('OTC');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const otcPairs = useMemo(() => getOtcCatalogPairs(), []);
  const [livePairs, setLivePairs] = useState<QuantexPair[]>(() => mergeQuantexRealPairs([]));
  const [livePairsLoading, setLivePairsLoading] = useState(true);
  const [livePairsError, setLivePairsError] = useState<string | null>(null);
  const [selectedPair, setSelectedPair] = useState<QuantexPair | null>(null);

  const [timeframe, setTimeframe] = useState<1 | 2 | 3 | 5 | 15>(1);
  const [expiryMinutes, setExpiryMinutes] = useState<1 | 2 | 3 | 5 | 15>(1);

  const [state, setState] = useState<FutureState>('idle');
  const [runKey, setRunKey] = useState(0);
  const [activeRequestConfig, setActiveRequestConfig] = useState<FutureRequestConfig | null>(null);
  const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
  const [bonusSignals, setBonusSignals] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLifetime = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const { platform, isGoldvest } = usePlatform();
  const activePlatform = platform || 'QUOTEX';
  const [livePairQuote, setLivePairQuote] = useState<string | null>(null);

  useEffect(() => {
    if (!isGoldvest || !selectedPair || state === 'scanning') {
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
  }, [isGoldvest, selectedPair, state]);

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

  const loadPairs = useCallback(async () => {
    setLivePairsLoading(true);
    setLivePairsError(null);
    try {
      const list = await quantexService.getPairs('quotex', 'live');
      setLivePairs(mergeQuantexRealPairs(list));
    } catch (err) {
      setLivePairs(mergeQuantexRealPairs([]));
      setLivePairsError(
        err instanceof Error ? err.message : `Unable to load ${activePlatform} pairs from market feed.`
      );
    } finally {
      setLivePairsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPairs();
  }, [loadPairs]);

  usePageLoadingEffect(
    'future',
    marketMode === 'LIVE' && livePairsLoading && livePairs.length === 0,
    'Loading Market Charts...'
  );

  const modeCounts = useMemo(() => {
    return {
      otc: otcPairs.length,
      live: livePairs.length,
    };
  }, [otcPairs, livePairs]);

  const modePairs = useMemo(
    () => (marketMode === 'OTC' ? otcPairs : livePairs),
    [marketMode, otcPairs, livePairs]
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
    return [...matched].sort((a, b) => {
      if (a.open !== b.open) return a.open ? -1 : 1;
      return (b.payout || 0) - (a.payout || 0);
    });
  }, [modePairs, selectedCategory, searchQuery]);

  const handleSelectPair = useCallback((pair: QuantexPair) => {
    setSelectedPair((prev) => (prev?.symbol === pair.symbol ? null : pair));
    setState('idle');
  }, []);

  const handleRequestFuture = async () => {
    const isGold247 =
      isGoldvest &&
      selectedPair &&
      (selectedPair.category === 'crypto' || /xau|gold/i.test(selectedPair.symbol));
    if (selectedPair && !selectedPair.open && !isGold247) {
      setState('error');
      setErrorMsg(`${selectedPair.displayLabel} (${selectedPair.market.toUpperCase()}) is currently closed on ${activePlatform}.`);
      return;
    }
    setState('loading');
    setErrorMsg(null);
    try {
      const [latestUsage, latestBonus] = await Promise.all([
        dbService.getDailyUsage(user.id),
        dbService.getBonusSignalsAvailable(user.id),
      ]);
      setDailyUsage(latestUsage);
      setBonusSignals(latestBonus);

      if (!isLifetime && latestUsage.signal_count >= 4 && latestBonus <= 0) {
        setState('quota_blocked');
        setErrorMsg(
          'Daily free limit (4 / 4 signals) reached. Resets at 00:00 Asia/Dhaka time or upgrade to Lifetime Premium.'
        );
        return;
      }

      const config: FutureRequestConfig = {
        mode: marketMode === 'OTC' ? 'otc' : 'live',
        pairSymbol: selectedPair ? selectedPair.symbol : null,
        pairDisplay: selectedPair ? selectedPair.displayLabel : 'All Pairs',
        start: getDhakaHHMM(1),
        end: getDhakaHHMM(60),
        direction: 'both',
        level: 'high',
        filter: 'non',
        system: 'new',
        strategy: '',
        timeframe,
        expiryMinutes,
        platform: activePlatform,
      };

      setActiveRequestConfig(config);
      setRunKey((k) => k + 1);
      setState('scanning');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate Future Signal.');
      setState('error');
    }
  };

  return (
    <div className="max-w-lg md:max-w-3xl mx-auto px-4 pt-3.5 pb-32 md:pb-12 space-y-4 animate-page-enter">
      {state === 'scanning' && activeRequestConfig && (
        <FutureAnalysisCard
          config={activeRequestConfig}
          runKey={runKey}
          onCancel={() => setState('idle')}
          onNewSignal={handleRequestFuture}
          onJobDoneWithSignals={(job: QuantexFutureJob) => {
            const jobSignals = job.result?.signals || [];
            if (jobSignals.length > 0) {
              const jobDate =
                job.result?.date && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(job.result.date)
                  ? job.result.date
                  : getDhakaDate();
              const tfLabel = job.result?.timeframe || `M${activeRequestConfig.timeframe}`;
              const expMin =
                activeRequestConfig.expiryMinutes || activeRequestConfig.timeframe || 1;
              const inputs = jobSignals.map((item, idx) => {
                const isOtcPair =
                  job.result?.mode === 'otc' || /\botc\b/i.test(item.pair);
                return {
                  id: `fut_${sanitizeFirestoreId(job.id)}_${idx}`,
                  pair: item.pair,
                  pair_display: formatPairDisplay(item.pair),
                  market: (isOtcPair ? 'OTC' : 'LIVE') as 'OTC' | 'LIVE',
                  direction: (item.direction === 'PUT' ? 'PUT' : 'CALL') as 'CALL' | 'PUT',
                  timeframe: tfLabel,
                  source: 'FUTURE' as const,
                  result: 'PENDING' as const,
                  entry_time: `${jobDate} ${item.time}`,
                  entry_display: item.time,
                  expiry_time: addMinutesHHMM(item.time, expMin),
                  usage_date: jobDate,
                  external_signal_id: job.id,
                };
              });
              dbService
                .saveSignalHistoryBatch(user.id, inputs)
                .catch((err) => console.error('Future history save error:', err));
            }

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

            dbService.awardSignalActivityXp(user, 15, 'future_signal');
          }}
        />
      )}



      {/* Top Full-Width Mode Toggle Bar */}
      <div className="glass-search-bar p-1 rounded-full grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setMarketMode('OTC');
            setSelectedPair(null);
            setState('idle');
          }}
          className={`morph-btn py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer text-3d ${
            marketMode === 'OTC'
              ? 'morph-explore'
              : 'morph-secondary'
          }`}
        >
          <span className="morph-btn-label">OTC</span>
          <span
            className={`font-mono-tabular px-1.5 py-0.5 rounded-full text-[10px] ${
              marketMode === 'OTC' ? 'bg-white/20 text-white' : 'bg-[#241848] text-[#B7AEDB]'
            }`}
          >
            {modeCounts.otc}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMarketMode('LIVE');
            setSelectedPair(null);
            setState('idle');
          }}
          className={`morph-btn py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer text-3d ${
            marketMode === 'LIVE'
              ? 'morph-explore'
              : 'morph-secondary'
          }`}
        >
          <span className="morph-btn-label">Live</span>
          <span
            className={`font-mono-tabular px-1.5 py-0.5 rounded-full text-[10px] ${
              marketMode === 'LIVE' ? 'bg-white/20 text-white' : 'bg-[#241848] text-[#B7AEDB]'
            }`}
          >
            {modeCounts.live}
          </span>
        </button>
      </div>

      {/* Frosted Glass Search Bar */}
      <div className="relative glass-search-bar rounded-2xl transition-all">
        <Search className="w-4 h-4 text-[#9B8FC7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search ${activePlatform} pair — e.g. EUR/USD`}
          aria-label="Search future pair"
          className="w-full bg-transparent rounded-2xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-[#F8F7FC] placeholder-[#9B8FC7] focus:outline-none"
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

      {/* Frosted Glass Category Filter Chips */}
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

      {/* 2-Column Market Pair Grid */}
      {marketMode === 'LIVE' && livePairsError && (
        <div className="surface-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border border-amber-400/25">
          <div className="flex items-center gap-2 text-[11px] text-amber-200 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">{livePairsError}</span>
          </div>
          <button
            type="button"
            onClick={loadPairs}
            disabled={livePairsLoading}
            className="morph-btn morph-secondary px-3 py-1 rounded-full text-[10px] font-bold text-[#E9D5FF] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${livePairsLoading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {marketMode === 'LIVE' && livePairsLoading && livePairs.length === 0 ? (
        <div className="surface-card rounded-2xl py-10 flex flex-col items-center justify-center gap-2.5 text-center">
          <Loader2 className={`w-5 h-5 animate-spin ${isGoldvest ? 'text-[#FACC15]' : 'text-[#C084FC]'}`} />
          <div className="text-xs text-[#B7AEDB]">Loading {activePlatform} pairs...</div>
        </div>
      ) : filteredPairs.length === 0 ? (
        <div className="surface-card rounded-2xl py-10 text-center space-y-1.5">
          <div className="text-sm font-semibold text-[#F8F7FC]">No matching pairs</div>
          <p className="text-xs text-[#B7AEDB]">Try another currency pair search or switch OTC / Live.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredPairs.map((pair) => {
            const isSelected = selectedPair?.symbol === pair.symbol;
            return (
              <MarketPairCard
                key={pair.symbol}
                pair={pair}
                isSelected={isSelected}
                onSelect={handleSelectPair}
                marketTag={marketMode === 'OTC' ? 'OTC' : 'Live'}
              />
            );
          })}
        </div>
      )}

      {/* Bottom Future Signal Selector Card (All Pairs + Time Frame + Expiry Time + Generate Signal) */}
      <section className="surface-card-highlight rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-[#C084FC] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold text-[#F8F7FC] truncate">
                {selectedPair ? selectedPair.displayLabel : 'All Pairs'}
              </div>
              <div className="text-[10px] text-[#B7AEDB]">
                {isGoldvest && livePairQuote && (
                  <span className="font-mono-tabular font-bold text-[#FDE047] mr-1.5">
                    Live: {livePairQuote} ·
                  </span>
                )}
                {marketMode === 'OTC' ? 'OTC Market' : 'Live Market'} · Select Time & Expiry
                {!isLifetime && bonusSignals > 0 ? ` · +${bonusSignals} Bonus` : ''}
              </div>
            </div>
          </div>

          {selectedPair && (
            <button
              type="button"
              onClick={() => {
                setSelectedPair(null);
                setState('idle');
              }}
              aria-label="Reset to All Pairs"
              className="morph-btn morph-secondary w-7 h-7 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Two Controls: Time Frame & Expiry Time */}
        <div className="grid grid-cols-2 gap-2">
          <label className="surface-inset rounded-xl px-2.5 py-1.5 block">
            <span className="block text-[9px] text-[#9B8FC7] mb-0.5">Time Frame</span>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(Number(e.target.value) as 1 | 2 | 3 | 5 | 15)}
              aria-label="Time Frame"
              className="w-full bg-transparent font-mono-tabular text-xs font-bold text-[#F8F7FC] focus:outline-none cursor-pointer"
            >
              <option value={1} className="bg-[#1B1139]">1M (M1)</option>
              <option value={2} className="bg-[#1B1139]">2M (M2)</option>
              <option value={3} className="bg-[#1B1139]">3M (M3)</option>
              <option value={5} className="bg-[#1B1139]">5M (M5)</option>
              <option value={15} className="bg-[#1B1139]">15M (M15)</option>
            </select>
          </label>

          <label className="surface-inset rounded-xl px-2.5 py-1.5 block">
            <span className="block text-[9px] text-[#9B8FC7] mb-0.5">Expiry Time</span>
            <select
              value={expiryMinutes}
              onChange={(e) => setExpiryMinutes(Number(e.target.value) as 1 | 2 | 3 | 5 | 15)}
              aria-label="Expiry Time"
              className="w-full bg-transparent font-mono-tabular text-xs font-bold text-[#F8F7FC] focus:outline-none cursor-pointer"
            >
              <option value={1} className="bg-[#1B1139]">1 Minute</option>
              <option value={2} className="bg-[#1B1139]">2 Minutes</option>
              <option value={3} className="bg-[#1B1139]">3 Minutes</option>
              <option value={5} className="bg-[#1B1139]">5 Minutes</option>
              <option value={15} className="bg-[#1B1139]">15 Minutes</option>
            </select>
          </label>
        </div>

        <Button
          variant="purple"
          size="md"
          onClick={handleRequestFuture}
          disabled={state === 'loading' || (marketMode === 'LIVE' && livePairsLoading && livePairs.length === 0)}
          className="w-full py-2.5 text-xs sm:text-sm"
        >
          {state === 'loading' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Checking...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              Generate Signal
            </>
          )}
        </Button>

        {state === 'quota_blocked' && (
          <div className="rounded-xl bg-red-500/10 border border-red-400/25 p-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-red-200">
              <Clock className="w-4 h-4 text-red-400 shrink-0" />
              <span className="text-[11px]">{errorMsg}</span>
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

        {state === 'error' && (
          <div className="rounded-xl bg-red-500/10 border border-red-400/25 p-2.5 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
      </section>
    </div>
  );
};
