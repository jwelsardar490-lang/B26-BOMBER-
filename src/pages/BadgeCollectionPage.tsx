import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ArrowLeft, Award, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { db } from '../firebase';
import {
  AccountCollectionState,
  AnyCollectibleBadgeId,
  CollectibleRarity,
  EngagementProfile,
  SignalHistoryRecord,
  UserProfile,
} from '../types';
import { mapCollectionStateDoc, mapEngagementProfileDoc } from '../services/dbService';
import {
  evaluateUserAchievements,
  EXCLUSIVE_BADGE_DEFINITIONS,
} from '../services/collectionService';
import { BADGE_VISUALS, LuxuryBadge3D } from '../components/LuxuryBadges3D';
import { ActivePopoutBadge, BadgePopoutShowcase } from '../components/BadgePopoutShowcase';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface BadgeCollectionPageProps {
  user: UserProfile;
  onBack: () => void;
}

interface UnifiedBadgeEntry {
  id: AnyCollectibleBadgeId;
  title: string;
  description: string;
  requirement: string;
  rarity: CollectibleRarity;
  sourceLabel: string;
  unlocked: boolean;
  unlockedAt?: string;
}

const RARITY_FILTERS: Array<'all' | CollectibleRarity> = [
  'all',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'epic',
  'legendary',
];

const RARITY_LABELS: Record<CollectibleRarity, string> = {
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  epic: 'Epic',
  legendary: 'Legendary',
};

const RARITY_TEXT_COLOR: Record<CollectibleRarity, string> = {
  silver: 'text-slate-300',
  gold: 'text-amber-300',
  platinum: 'text-sky-200',
  diamond: 'text-cyan-300',
  epic: 'text-fuchsia-300',
  legendary: 'text-yellow-300',
};

export const BadgeCollectionPage: React.FC<BadgeCollectionPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [collectionState, setCollectionState] = useState<AccountCollectionState | null>(null);
  const [engagement, setEngagement] = useState<EngagementProfile | null>(null);
  const [historyRecords, setHistoryRecords] = useState<SignalHistoryRecord[]>([]);
  const [rarityFilter, setRarityFilter] = useState<'all' | CollectibleRarity>('all');
  const [activePopout, setActivePopout] = useState<ActivePopoutBadge<AnyCollectibleBadgeId> | null>(
    null
  );

  const badgeRefsMap = useRef<Map<AnyCollectibleBadgeId, HTMLButtonElement | null>>(new Map());
  const popoutLockRef = useRef(false);

  const registerBadgeRef = useCallback(
    (id: AnyCollectibleBadgeId, el: HTMLButtonElement | null) => {
      if (el) badgeRefsMap.current.set(id, el);
      else badgeRefsMap.current.delete(id);
    },
    []
  );

  const handleBadgeActivate = useCallback(
    (id: AnyCollectibleBadgeId, sourceEl: HTMLButtonElement) => {
      if (popoutLockRef.current) return;
      popoutLockRef.current = true;
      setActivePopout({
        id,
        sourceRect: sourceEl.getBoundingClientRect(),
        getSourceRect: () => badgeRefsMap.current.get(id)?.getBoundingClientRect() ?? null,
      });
    },
    []
  );

  const handlePopoutComplete = useCallback(() => {
    popoutLockRef.current = false;
    setActivePopout(null);
  }, []);

  useEffect(() => {
    if (!user.id) return;
    const unsubCol = onSnapshot(
      doc(db, 'users', user.id, 'collection_state', 'profile'),
      (snap) => {
        if (snap.exists()) {
          setCollectionState(mapCollectionStateDoc(snap.data() as Record<string, unknown>, user.id));
        }
      }
    );
    const unsubEng = onSnapshot(
      doc(db, 'users', user.id, 'engagement_state', 'profile'),
      (snap) => {
        if (snap.exists()) {
          setEngagement(mapEngagementProfileDoc(snap.data() as Record<string, unknown>, user.id));
        }
      }
    );
    return () => {
      unsubCol();
      unsubEng();
    };
  }, [user.id]);

  useEffect(() => {
    let active = true;
    if (!user.id) return;
    getDocs(
      query(
        collection(db, 'users', user.id, 'signal_history'),
        orderBy('created_at', 'desc'),
        limit(200)
      )
    )
      .then((snap) => {
        if (!active) return;
        setHistoryRecords(
          snap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: String(data.id || d.id),
              user_id: String(data.user_id || user.id),
              pair: String(data.pair || ''),
              pair_display: String(data.pair_display || ''),
              market: data.market === 'OTC' ? 'OTC' : data.market === 'REAL' ? 'REAL' : 'LIVE',
              direction: data.direction === 'PUT' ? 'PUT' : 'CALL',
              timeframe: String(data.timeframe || 'M1'),
              source: data.source === 'FUTURE' ? 'FUTURE' : 'LIVE',
              result:
                data.result === 'WIN'
                  ? 'WIN'
                  : data.result === 'LOSS'
                    ? 'LOSS'
                    : data.result === 'MTG'
                      ? 'MTG'
                      : 'PENDING',
              entry_time: String(data.entry_time || ''),
              entry_display: String(data.entry_display || ''),
              usage_date: String(data.usage_date || ''),
              created_at: '',
            };
          })
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.id]);

  const unifiedBadges = useMemo<UnifiedBadgeEntry[]>(() => {
    const evalRes = evaluateUserAchievements({
      user,
      history: historyRecords,
      persistedUnlockedIds: collectionState?.unlocked_achievement_ids ?? [],
      persistedUnlockDates: collectionState?.achievement_unlock_dates ?? {},
    });

    const achievementEntries: UnifiedBadgeEntry[] = [
      ...evalRes.freeAchievements,
      ...evalRes.premiumAchievements,
    ].map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      requirement: a.description,
      rarity: BADGE_VISUALS[a.id].rarityTier,
      sourceLabel: a.category === 'PREMIUM' ? 'Premium Achievement' : 'Trading Achievement',
      unlocked: a.unlocked,
      unlockedAt: a.unlockedAt,
    }));

    const exclUnlockedSet = new Set(engagement?.unlocked_exclusive_badges ?? []);
    const exclDates = engagement?.exclusive_badge_dates ?? {};

    const exclusiveEntries: UnifiedBadgeEntry[] = EXCLUSIVE_BADGE_DEFINITIONS.map((b) => ({
      id: b.id,
      title: b.title,
      description: b.description,
      requirement: b.requirement,
      rarity: b.rarity,
      sourceLabel:
        b.source === 'STREAK'
          ? 'Streak Milestone'
          : b.source === 'MYSTERY'
            ? 'Mystery Vault'
            : 'Leaderboard Arena',
      unlocked: exclUnlockedSet.has(b.id),
      unlockedAt: exclDates[b.id],
    }));

    return [...exclusiveEntries, ...achievementEntries];
  }, [user, historyRecords, collectionState, engagement]);

  const filtered = useMemo(() => {
    if (rarityFilter === 'all') return unifiedBadges;
    return unifiedBadges.filter((b) => b.rarity === rarityFilter);
  }, [unifiedBadges, rarityFilter]);

  const unlockedList = filtered.filter((b) => b.unlocked);
  const lockedList = filtered.filter((b) => !b.unlocked);
  const totalUnlocked = unifiedBadges.filter((b) => b.unlocked).length;

  const renderBadgeCard = (badge: UnifiedBadgeEntry, idx: number) => (
    <div
      key={badge.id}
      className={`surface-inset rounded-2xl p-4 flex items-center gap-4 border transition-all ${
        badge.unlocked
          ? isGoldvest
            ? 'border-amber-400/35'
            : 'border-fuchsia-400/35'
          : 'border-white/5 opacity-85'
      }`}
    >
      <div className="w-[72px] h-[72px] shrink-0">
        <LuxuryBadge3D
          id={badge.id}
          unlocked={badge.unlocked}
          isAirborne={activePopout?.id === badge.id}
          sheenDelaySec={(idx % 6) * 0.25}
          sizeClassName="max-w-[72px]"
          onActivate={handleBadgeActivate}
          registerRef={registerBadgeRef}
        />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-sm font-extrabold text-[#F8F7FC] truncate">
            {badge.title}
          </span>
          <span
            className={`font-mono-tabular text-[10px] font-black uppercase tracking-wider shrink-0 ${
              RARITY_TEXT_COLOR[badge.rarity]
            }`}
          >
            {RARITY_LABELS[badge.rarity]}
          </span>
        </div>

        <p className="text-[11px] text-[#B7AEDB] line-clamp-1">{badge.description}</p>

        <div className="pt-0.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-[#9892B8]">
          <span className="truncate">{badge.requirement}</span>
          <span className="shrink-0 font-mono-tabular">
            {badge.unlocked ? (badge.unlockedAt ? badge.unlockedAt : 'Unlocked') : 'Locked'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 md:pb-12 space-y-6 animate-page-enter">
      {/* Header */}
      <div
        className={`flex items-center justify-between pb-4 border-b ${
          isGoldvest
            ? isLightSurface
              ? 'border-[#B45309]/20'
              : 'border-amber-400/20'
            : isLightSurface
              ? 'border-purple-900/12'
              : 'border-purple-300/15'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="morph-btn morph-secondary w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg ${
                isGoldvest
                  ? 'bg-gradient-to-br from-[#F59E0B] via-[#B45309] to-[#78350F] text-[#FFF8E7]'
                  : 'bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 text-white'
              }`}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Badge Collection
              </h1>
              <p className="text-[11px] font-medium text-[#B7AEDB]">
                Tap any unlocked 3D collectible to inspect · {totalUnlocked} / {unifiedBadges.length} Collected
              </p>
            </div>
          </div>
        </div>

        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#E9D5FF]">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          {totalUnlocked} / {unifiedBadges.length}
        </span>
      </div>

      {/* Rarity Selector Tabs */}
      <div className="surface-card rounded-2xl p-2 flex flex-wrap gap-1.5">
        {RARITY_FILTERS.map((r) => {
          const active = rarityFilter === r;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setRarityFilter(r)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize cursor-pointer transition-all ${
                active
                  ? isGoldvest
                    ? 'bg-amber-500 text-[#1F1203] shadow'
                    : 'bg-fuchsia-600 text-white shadow'
                  : 'text-[#B7AEDB] hover:bg-white/5'
              }`}
            >
              {r === 'all' ? 'All Rarities' : RARITY_LABELS[r]}
            </button>
          );
        })}
      </div>

      {/* Unlocked Badges Section */}
      <section className="surface-card-highlight rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Unlocked Collectibles
          </h2>
          <span className="font-mono-tabular text-xs font-bold text-emerald-300">
            {unlockedList.length} Unlocked
          </span>
        </div>

        {unlockedList.length === 0 ? (
          <div className="surface-inset rounded-2xl p-5 text-xs text-[#9892B8] text-center">
            No unlocked badges in this rarity tier yet. Keep logging in daily, opening Mystery Boxes, or generating signals to unlock collectibles.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {unlockedList.map((b, i) => renderBadgeCard(b, i))}
          </div>
        )}
      </section>

      {/* Locked Badges Section */}
      <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#9892B8]" />
            Locked Vault Showcase
          </h2>
          <span className="font-mono-tabular text-xs font-bold text-[#9892B8]">
            {lockedList.length} Remaining
          </span>
        </div>

        {lockedList.length === 0 ? (
          <div className="surface-inset rounded-2xl p-5 text-xs text-emerald-300 text-center font-semibold">
            Every collectible in this category has been unlocked!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {lockedList.map((b, i) => renderBadgeCard(b, i))}
          </div>
        )}
      </section>

      <BadgePopoutShowcase active={activePopout} onComplete={handlePopoutComplete} />
    </div>
  );
};
