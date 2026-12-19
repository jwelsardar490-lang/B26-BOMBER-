import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Trophy,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  Flame,
  Award,
  Crown,
} from 'lucide-react';
import { db } from '../firebase';
import { AchievementId, SignalHistoryRecord, UserProfile } from '../types';
import { mapCollectionStateDoc } from '../services/dbService';
import {
  evaluateUserAchievements,
  getNextStreakMilestone,
  getStreakTier,
  STREAK_TIERS,
} from '../services/collectionService';
import {
  BADGE_VISUALS,
  LuxuryBadge3D,
  StreakTierMedallion3D,
} from '../components/LuxuryBadges3D';
import { BadgePopoutShowcase, ActivePopoutBadge } from '../components/BadgePopoutShowcase';
import { DynamicStreakFlame } from '../components/DynamicStreakFlame';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface MyRewardsPageProps {
  user: UserProfile;
  onBack: () => void;
}

export const MyRewardsPage: React.FC<MyRewardsPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [collectionState, setCollectionState] = useState<any>(null);
  const [historyRecords, setHistoryRecords] = useState<SignalHistoryRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'unlocked' | 'locked' | 'premium'>('all');
  const [activePopout, setActivePopout] = useState<ActivePopoutBadge | null>(null);

  const badgeRefsMap = useRef<Map<AchievementId, HTMLButtonElement | null>>(new Map());
  const popoutLockRef = useRef(false);

  const registerBadgeRef = useCallback((id: AchievementId, el: HTMLButtonElement | null) => {
    if (el) {
      badgeRefsMap.current.set(id, el);
    } else {
      badgeRefsMap.current.delete(id);
    }
  }, []);

  const handleBadgeActivate = useCallback((id: AchievementId, sourceEl: HTMLButtonElement) => {
    if (popoutLockRef.current) return;
    popoutLockRef.current = true;
    const sourceRect = sourceEl.getBoundingClientRect();
    setActivePopout({
      id,
      sourceRect,
      getSourceRect: () => {
        const el = badgeRefsMap.current.get(id);
        return el ? el.getBoundingClientRect() : null;
      },
    });
  }, []);

  const handlePopoutComplete = useCallback(() => {
    popoutLockRef.current = false;
    setActivePopout(null);
  }, []);

  useEffect(() => {
    if (!user.id) return;
    const ref = doc(db, 'users', user.id, 'collection_state', 'profile');
    const unsub = onSnapshot(ref, (snap) => {
      if (!snap.exists()) {
        setCollectionState(null);
        return;
      }
      setCollectionState(mapCollectionStateDoc(snap.data() as Record<string, unknown>, user.id));
    });
    return () => unsub();
  }, [user.id]);

  useEffect(() => {
    let active = true;
    if (!user.id) return;
    const loadHist = async () => {
      try {
        const q = query(
          collection(db, 'users', user.id, 'signal_history'),
          orderBy('created_at', 'desc'),
          limit(200)
        );
        const snap = await getDocs(q);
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
      } catch (err) {
        console.warn('Rewards history load notice:', err);
      }
    };
    loadHist();
    return () => {
      active = false;
    };
  }, [user.id]);

  const evaluation = evaluateUserAchievements({
    user,
    history: historyRecords,
    persistedUnlockedIds: collectionState?.unlocked_achievement_ids ?? [],
    persistedUnlockDates: collectionState?.achievement_unlock_dates ?? {},
  });

  const allBadges = [...evaluation.freeAchievements, ...evaluation.premiumAchievements];
  const filteredBadges = allBadges.filter((b) => {
    if (activeTab === 'unlocked') return b.unlocked;
    if (activeTab === 'locked') return !b.unlocked;
    if (activeTab === 'premium') return b.category === 'PREMIUM';
    return true;
  });

  const unlockedCount = allBadges.filter((b) => b.unlocked).length;
  const completionPct = Math.round((unlockedCount / Math.max(1, allBadges.length)) * 100);
  const currentStreak = collectionState?.current_streak ?? 1;
  const activeTier = getStreakTier(currentStreak);
  const milestoneInfo = getNextStreakMilestone(currentStreak);
  const totalRewardPoints =
    unlockedCount * 250 + (collectionState?.streak_points ?? 0) * 10 + currentStreak * 50;

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - completionPct / 100);

  const plinthRingRadius = 46;
  const plinthRingCircumference = 2 * Math.PI * plinthRingRadius;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 md:pb-12 space-y-6 animate-page-enter">
      {/* Page Header */}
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
            className="morph-btn morph-secondary w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-lg ${
                isGoldvest
                  ? 'bg-gradient-to-br from-[#F59E0B] via-[#B45309] to-[#78350F] text-[#FFF8E7] shadow-[0_6px_18px_rgba(180,83,9,0.42)]'
                  : 'bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 text-white shadow-[0_6px_18px_rgba(192,38,211,0.42)]'
              }`}
            >
              <Trophy className="w-4.5 h-4.5" />
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
              My Rewards &amp; Badges
            </h1>
          </div>
        </div>

        <span
          className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold ${
            isGoldvest
              ? isLightSurface
                ? 'text-[#78350F]'
                : 'text-amber-300'
              : isLightSurface
              ? 'text-purple-700'
              : 'text-fuchsia-300'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          {unlockedCount} / {allBadges.length}
        </span>
      </div>

      {/* Vault Mastery Overview: Radial Ring + 3-Metric Ledger */}
      <div className="surface-card-highlight rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
          {/* SVG Circular Mastery Progress Ring */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 96 96" className="w-24 h-24 -rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="vaultRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={isGoldvest ? '#FDE047' : '#C084FC'} />
                  <stop offset="55%" stopColor={isGoldvest ? '#D97706' : '#E879F9'} />
                  <stop offset="100%" stopColor={isGoldvest ? '#92400E' : '#F472B6'} />
                </linearGradient>
              </defs>
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke={
                  isGoldvest
                    ? isLightSurface
                      ? 'rgba(180,83,9,0.16)'
                      : 'rgba(251,191,36,0.16)'
                    : isLightSurface
                    ? 'rgba(126,34,206,0.12)'
                    : 'rgba(232,121,249,0.14)'
                }
                strokeWidth="7"
              />
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="url(#vaultRingGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-[stroke-dashoffset] duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono-tabular text-xl font-black text-[#F8F7FC] leading-none">
                {completionPct}%
              </span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-[#B7AEDB] mt-1">
                Mastery
              </span>
            </div>
          </div>

          {/* 3-Metric Hairline Ledger */}
          <div className="flex-1 w-full">
            <div
              className={`grid grid-cols-3 divide-x ${
                isGoldvest
                  ? isLightSurface
                    ? 'divide-[#B45309]/20'
                    : 'divide-amber-300/20'
                  : isLightSurface
                  ? 'divide-purple-900/12'
                  : 'divide-white/10'
              }`}
            >
              <div className="px-2 sm:px-4 text-center space-y-1">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#B7AEDB] flex items-center justify-center gap-1">
                  <Award
                    className={`w-3.5 h-3.5 ${
                      isGoldvest ? 'text-amber-500' : 'text-fuchsia-400'
                    }`}
                  />
                  Trophies
                </div>
                <div className="font-mono-tabular text-xl sm:text-2xl font-black text-[#F8F7FC]">
                  {unlockedCount}
                  <span className="text-xs font-semibold text-[#B7AEDB]">/{allBadges.length}</span>
                </div>
              </div>

              <div className="px-2 sm:px-4 text-center space-y-1">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#B7AEDB] flex items-center justify-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Points
                </div>
                <div
                  className={`font-mono-tabular text-xl sm:text-2xl font-black ${
                    isGoldvest
                      ? isLightSurface
                        ? 'text-[#92400E]'
                        : 'text-amber-300'
                      : isLightSurface
                      ? 'text-purple-700'
                      : 'text-amber-300'
                  }`}
                >
                  {totalRewardPoints}
                </div>
              </div>

              <div className="px-2 sm:px-4 text-center space-y-1">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#B7AEDB] flex items-center justify-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  Streak
                </div>
                <div
                  className={`font-mono-tabular text-xl sm:text-2xl font-black ${
                    isLightSurface ? 'text-rose-600' : 'text-rose-300'
                  }`}
                >
                  {currentStreak}d
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progressive 3D Login Streak Tier Showcase */}
      <div className="b26-streak-box rounded-3xl px-4 py-4 sm:px-5 space-y-3.5">
        <div className="flex items-center gap-3">
          <DynamicStreakFlame consecutiveDays={currentStreak} />
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 leading-none">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="b26-streak-number font-mono-tabular text-xl sm:text-2xl font-black tracking-tight">
                  {currentStreak}
                </span>
                <span className="b26-streak-suffix font-display text-[11px] font-bold uppercase tracking-[0.14em] truncate">
                  {activeTier.name}
                </span>
              </div>
              <span className="b26-streak-suffix font-mono-tabular text-[11px] font-bold shrink-0">
                {currentStreak}/{milestoneInfo.nextTarget}d
              </span>
            </div>
            <div
              className="b26-streak-track"
              role="progressbar"
              aria-label="Streak progress toward next milestone"
              aria-valuenow={milestoneInfo.progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="b26-streak-fill"
                style={{ width: `${milestoneInfo.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 6 Progressively Sculpted Streak Tier Medallions */}
        <div className="grid grid-cols-6 gap-1.5 sm:gap-3 pt-1">
          {STREAK_TIERS.map((tier) => {
            const tierUnlocked = currentStreak >= tier.minDays;
            const isCurrent = activeTier.level === tier.level;
            return (
              <div
                key={tier.level}
                className="flex flex-col items-center gap-1"
                title={`${tier.name} (${tier.minDays}d)`}
              >
                <div className="relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center">
                  <StreakTierMedallion3D
                    level={tier.level}
                    unlocked={tierUnlocked}
                    isCurrent={isCurrent}
                  />
                </div>
                <span
                  className={`font-mono-tabular text-[10px] font-bold leading-none ${
                    tierUnlocked ? 'b26-streak-number' : 'b26-streak-suffix opacity-55'
                  }`}
                >
                  {tier.minDays}d
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Segmented Filter Bar */}
      <div className="surface-card rounded-2xl p-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'unlocked', label: 'Unlocked' },
              { key: 'locked', label: 'Locked' },
              { key: 'premium', label: 'VIP' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                  active
                    ? isGoldvest
                      ? 'bg-gradient-to-r from-[#D97706] via-[#B45309] to-[#78350F] text-[#FFF8E7] shadow-[0_6px_16px_rgba(180,83,9,0.38)] border border-amber-300/45'
                      : 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-pink-500 text-white shadow-[0_6px_16px_rgba(192,38,211,0.38)] border border-fuchsia-300/45'
                    : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Freestanding 3D Trophy Pedestal Gallery (No Ordinary Rectangular Cards) */}
      {filteredBadges.length === 0 ? (
        <div className="py-14 text-center space-y-3">
          <Trophy className="w-8 h-8 mx-auto text-[#B7AEDB] opacity-70" />
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className="morph-btn morph-secondary px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
          >
            Show All
          </button>
        </div>
      ) : (
        <div className="b26-vault-stage rounded-[2rem] px-3 py-7 sm:px-6 sm:py-9">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10">
            {filteredBadges.map((badge, idx) => {
              const isUnlocked = badge.unlocked;
              const isPremium = badge.category === 'PREMIUM';
              const visual = BADGE_VISUALS[badge.id];
              const pct = Math.min(100, (badge.current / Math.max(1, badge.target)) * 100);
              const dashOffset = plinthRingCircumference * (1 - pct / 100);

              return (
                <div
                  key={badge.id}
                  className={`b26-pedestal ${
                    isUnlocked ? 'b26-pedestal--unlocked' : 'b26-pedestal--locked'
                  }`}
                >
                  {/* Freestanding Floating 3D Trophy + Circular Progress Halo */}
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
                    {/* Soft Rarity Radial Spotlight */}
                    <div
                      aria-hidden="true"
                      className="b26-pedestal-spotlight"
                      style={{
                        background: isUnlocked
                          ? `radial-gradient(circle, ${visual.auraColor} 0%, ${visual.accentGlow} 38%, transparent 72%)`
                          : 'radial-gradient(circle, rgba(148,163,184,0.14) 0%, transparent 68%)',
                      }}
                    />

                    {/* Subtle Circular Progress Ring on Locked Pedestals Only */}
                    {!isUnlocked && (
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r={plinthRingRadius}
                          fill="none"
                          stroke={
                            isLightSurface
                              ? 'rgba(15,23,42,0.12)'
                              : 'rgba(255,255,255,0.1)'
                          }
                          strokeWidth="2.2"
                        />
                        {pct > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r={plinthRingRadius}
                            fill="none"
                            stroke={isGoldvest ? '#D97706' : '#E879F9'}
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeDasharray={plinthRingCircumference}
                            strokeDashoffset={dashOffset}
                          />
                        )}
                      </svg>
                    )}

                    {/* VIP Crown Crest */}
                    {isPremium && (
                      <div
                        aria-hidden="true"
                        className={`b26-pedestal-crown ${
                          isUnlocked ? 'opacity-100' : 'opacity-45 grayscale'
                        }`}
                      >
                        <Crown className="w-3 h-3" />
                      </div>
                    )}

                    {/* Actual Sculpted 3D Badge (Handles Locked Nudge vs Unlocked FLIP Popout) */}
                    <div className="relative z-10 w-[86%] h-[86%] flex items-center justify-center">
                      <LuxuryBadge3D
                        id={badge.id}
                        unlocked={isUnlocked}
                        isAirborne={activePopout?.id === badge.id}
                        sheenDelaySec={(idx % 6) * 0.65}
                        sizeClassName="max-w-[112px]"
                        onActivate={handleBadgeActivate}
                        registerRef={registerBadgeRef}
                      />
                    </div>
                  </div>

                  {/* Sculpted Metallic Elliptical Plinth Base */}
                  <div
                    aria-hidden="true"
                    className={`b26-pedestal-disc ${
                      isUnlocked ? 'b26-pedestal-disc--unlocked' : 'b26-pedestal-disc--locked'
                    }`}
                    style={
                      isUnlocked
                        ? ({
                            '--plinth-tint': visual.plinthTint,
                            '--plinth-ring': visual.rarityRing,
                          } as React.CSSProperties)
                        : undefined
                    }
                  />

                  {/* Visual Rarity Gem Strip + Compact Title */}
                  <div className="flex flex-col items-center gap-1 pt-2 text-center max-w-[132px]">
                    <div className="flex items-center justify-center gap-1" aria-hidden="true">
                      <span
                        className="b26-rarity-gem"
                        style={{
                          background: isUnlocked
                            ? visual.rarityHighlight
                            : 'rgba(148,163,184,0.35)',
                          boxShadow: isUnlocked ? `0 0 8px ${visual.auraColor}` : 'none',
                        }}
                      />
                      {isUnlocked &&
                        (visual.rarityTier === 'gold' ||
                          visual.rarityTier === 'platinum' ||
                          visual.rarityTier === 'diamond' ||
                          visual.rarityTier === 'legendary') && (
                          <span
                            className="b26-rarity-gem"
                            style={{
                              background: visual.rarityHighlight,
                              boxShadow: `0 0 8px ${visual.auraColor}`,
                            }}
                          />
                        )}
                      {isUnlocked &&
                        (visual.rarityTier === 'diamond' ||
                          visual.rarityTier === 'legendary') && (
                          <span
                            className="b26-rarity-gem"
                            style={{
                              background: visual.rarityHighlight,
                              boxShadow: `0 0 8px ${visual.auraColor}`,
                            }}
                          />
                        )}
                      {isUnlocked && visual.rarityTier === 'legendary' && (
                        <span
                          className="b26-rarity-gem"
                          style={{
                            background: visual.rarityHighlight,
                            boxShadow: `0 0 8px ${visual.auraColor}`,
                          }}
                        />
                      )}
                    </div>

                    <div
                      className={`font-display text-[11px] sm:text-xs font-extrabold tracking-tight leading-tight truncate max-w-full ${
                        isUnlocked
                          ? 'b26-pedestal-title--unlocked'
                          : 'b26-pedestal-title--locked'
                      }`}
                    >
                      {badge.title}
                    </div>

                    {!isUnlocked && (
                      <div className="font-mono-tabular text-[10px] font-bold b26-pedestal-progress">
                        {badge.current}/{badge.target}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive 3D FLIP Showcase Portal */}
      <BadgePopoutShowcase active={activePopout} onComplete={handlePopoutComplete} />
    </div>
  );
};
