import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { ArrowLeft, CalendarCheck2, Clock, Flame, Sparkles, Trophy, CheckCircle2, Lock } from 'lucide-react';
import { db } from '../firebase';
import {
  AccountCollectionState,
  AnyCollectibleBadgeId,
  EngagementProfile,
  UserProfile,
} from '../types';
import { dbService, mapCollectionStateDoc, mapEngagementProfileDoc } from '../services/dbService';
import {
  EXCLUSIVE_BADGE_DEFINITIONS,
  getLevelInfoFromXp,
  getNextStreakMilestone,
  getStreakTier,
  STREAK_MILESTONE_REWARDS,
  STREAK_TIERS,
} from '../services/collectionService';
import { DynamicStreakFlame } from '../components/DynamicStreakFlame';
import { LuxuryBadge3D, StreakTierMedallion3D } from '../components/LuxuryBadges3D';
import { ActivePopoutBadge, BadgePopoutShowcase } from '../components/BadgePopoutShowcase';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface DailyStreakPageProps {
  user: UserProfile;
  onBack: () => void;
}

function formatCountdown(msRemaining: number): string {
  const safe = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export const DailyStreakPage: React.FC<DailyStreakPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [collectionState, setCollectionState] = useState<AccountCollectionState | null>(null);
  const [engagement, setEngagement] = useState<EngagementProfile | null>(null);
  const [clockInfo, setClockInfo] = useState<{
    dhakaDate: string;
    nextResetUtcMs: number;
    serverOffsetMs: number;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activePopout, setActivePopout] = useState<ActivePopoutBadge<AnyCollectibleBadgeId> | null>(null);
  const [newlyUnlockedNotice, setNewlyUnlockedNotice] = useState<number[]>([]);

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
    const syncClockAndMilestones = async () => {
      try {
        const [clock, col] = await Promise.all([
          dbService.getEngagementClock(),
          dbService.recordDailyLoginStreak(user.id),
        ]);
        if (!active) return;
        if (col) {
          setCollectionState(col);
        }
        setClockInfo({
          dhakaDate: clock.dhakaDate,
          nextResetUtcMs: clock.nextResetUtcMs,
          serverOffsetMs: clock.serverUtcMs - Date.now(),
        });
        const milestoneRes = await dbService.syncAutomaticStreakMilestones(
          user,
          col?.current_streak ?? 1
        );
        if (!active) return;
        setEngagement(milestoneRes.engagement);
        if (milestoneRes.newlyClaimedDays.length > 0) {
          setNewlyUnlockedNotice(milestoneRes.newlyClaimedDays);
        }
      } catch (err) {
        console.warn('Daily streak sync notice:', err);
      }
    };
    syncClockAndMilestones();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentStreak = collectionState?.current_streak ?? 1;
  const longestStreak = Math.max(currentStreak, collectionState?.longest_streak ?? 1);
  const totalLoginDays = collectionState?.total_login_days ?? 1;
  const activeTier = getStreakTier(currentStreak);
  const nextStage = getNextStreakMilestone(currentStreak);
  const levelInfo = getLevelInfoFromXp(engagement?.total_xp ?? 0);

  const msUntilReset = clockInfo
    ? Math.max(0, clockInfo.nextResetUtcMs - (nowMs + clockInfo.serverOffsetMs))
    : 0;

  const badgeDefMap = new Map(EXCLUSIVE_BADGE_DEFINITIONS.map((b) => [b.id, b]));
  const nextMilestoneObj = STREAK_MILESTONE_REWARDS.find((m) => m.days > currentStreak);
  const prevMilestoneDays =
    [...STREAK_MILESTONE_REWARDS].reverse().find((m) => m.days <= currentStreak)?.days ?? 0;
  const milestonePct = nextMilestoneObj
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((currentStreak - prevMilestoneDays) /
              Math.max(1, nextMilestoneObj.days - prevMilestoneDays)) *
              100
          )
        )
      )
    : 100;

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
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Daily Login Streak
              </h1>
              <p className="text-[11px] font-medium text-[#B7AEDB]">
                UTC+6 Bangladesh Rhythm · Verified Check-In Rewards
              </p>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono-tabular text-xs font-bold text-[#E9D5FF]">
          <Clock className="w-4 h-4 opacity-80" />
          <span>{clockInfo ? `Reset in ${formatCountdown(msUntilReset)}` : 'UTC+6 Synced'}</span>
        </div>
      </div>

      {/* Newly Unlocked Banner */}
      {newlyUnlockedNotice.length > 0 && (
        <div className="surface-card-highlight rounded-2xl p-4 flex items-center gap-3 border border-emerald-400/35">
          <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-semibold text-[#F8F7FC]">
            Milestone unlocked automatically for {newlyUnlockedNotice.join(', ')}-day streak! XP and collectible badge added.
          </p>
        </div>
      )}

      {/* Hero Streak Capsule */}
      <div className="surface-card-highlight rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col md:flex-row items-center gap-6 justify-between">
          <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 rounded-3xl surface-inset flex items-center justify-center shrink-0">
              <div className="scale-125">
                <DynamicStreakFlame consecutiveDays={currentStreak} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#B7AEDB]">
                {activeTier.name} · Tier {activeTier.level}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-4xl sm:text-5xl font-black text-[#F8F7FC]">
                  {currentStreak}
                </span>
                <span className="text-sm font-bold text-[#C4B5FD]">
                  {currentStreak === 1 ? 'Day Active' : 'Consecutive Days'}
                </span>
              </div>
              <div className="text-xs text-[#9892B8] flex items-center gap-1.5">
                <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {collectionState?.last_login_date
                    ? `Checked in for ${collectionState.last_login_date} (UTC+6)`
                    : 'Today checked in'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 w-full md:w-auto">
            <div className="surface-inset rounded-2xl p-3.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[#9892B8] font-semibold">
                Longest
              </div>
              <div className="font-mono-tabular text-xl font-black text-[#F8F7FC] mt-0.5">
                {longestStreak}d
              </div>
            </div>
            <div className="surface-inset rounded-2xl p-3.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[#9892B8] font-semibold">
                Total Days
              </div>
              <div className="font-mono-tabular text-xl font-black text-[#F8F7FC] mt-0.5">
                {totalLoginDays}
              </div>
            </div>
            <div className="surface-inset rounded-2xl p-3.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[#9892B8] font-semibold">
                Level {levelInfo.level}
              </div>
              <div className="font-mono-tabular text-xl font-black text-[#F8F7FC] mt-0.5">
                {engagement?.total_xp ?? 0} XP
              </div>
            </div>
          </div>
        </div>

        {/* Next Milestone Progress Bar */}
        <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#C4B5FD]">
              {nextMilestoneObj
                ? `Next Milestone: ${nextMilestoneObj.title} (${nextMilestoneObj.days} Days)`
                : 'All Streak Milestones Mastered'}
            </span>
            <span className="font-mono-tabular text-[#F8F7FC]">
              {nextMilestoneObj
                ? `${currentStreak} / ${nextMilestoneObj.days} days (${milestonePct}%)`
                : '100% Complete'}
            </span>
          </div>
          <div className="h-3 rounded-full b26-streak-track overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isGoldvest
                  ? 'bg-gradient-to-r from-[#D97706] via-[#FACC15] to-[#FEF08A]'
                  : 'bg-gradient-to-r from-[#7C3AED] via-[#C084FC] to-[#F472B6]'
              }`}
              style={{ width: `${Math.max(4, milestonePct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#9892B8]">
            <span>
              {nextMilestoneObj
                ? `${nextStage.daysRemaining} more ${nextStage.daysRemaining === 1 ? 'day' : 'days'} to unlock ${nextMilestoneObj.title}`
                : nextStage.nextTarget > currentStreak
                  ? `${nextStage.daysRemaining} more days to next tier (${nextStage.nextTarget}d)`
                  : 'Apex tier reached — streak never resets while active daily'}
            </span>
            <span className="sm:hidden font-mono-tabular">
              {clockInfo ? `Reset: ${formatCountdown(msUntilReset)}` : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Progressive Streak Tier Medallions */}
      <div className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Streak Mastery Tiers
          </h2>
          <span className="text-[11px] text-[#9892B8]">Miss 1 full UTC+6 day resets active count</span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {STREAK_TIERS.map((tier) => {
            const unlocked = currentStreak >= tier.minDays;
            const isCurrent = activeTier.level === tier.level;
            return (
              <div
                key={tier.level}
                className={`surface-inset rounded-2xl p-3 flex flex-col items-center text-center gap-2 ${
                  isCurrent ? 'ring-1 ring-amber-400/50' : ''
                }`}
              >
                <div className="w-12 h-12">
                  <StreakTierMedallion3D
                    level={tier.level}
                    unlocked={unlocked}
                    isCurrent={isCurrent}
                  />
                </div>
                <div className="text-[11px] font-bold text-[#F8F7FC] leading-tight">
                  {tier.name}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#9892B8]">
                  {tier.minDays}+ Days
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Streak Milestone Rewards & Collectible Badges */}
      <div className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC]">
            Milestone Rewards &amp; Exclusive Badges
          </h2>
          <span className="text-xs font-mono-tabular font-semibold text-[#C4B5FD]">
            {engagement?.claimed_streak_milestones.length ?? 0} / {STREAK_MILESTONE_REWARDS.length} Claimed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {STREAK_MILESTONE_REWARDS.map((m, idx) => {
            const claimed =
              engagement?.claimed_streak_milestones.includes(m.days) ||
              engagement?.unlocked_exclusive_badges.includes(m.badgeId) ||
              false;
            const badgeDef = badgeDefMap.get(m.badgeId);
            const remaining = Math.max(0, m.days - currentStreak);

            return (
              <div
                key={m.days}
                className={`surface-inset rounded-2xl p-4 flex items-center gap-4 border ${
                  claimed
                    ? isGoldvest
                      ? 'border-amber-400/35'
                      : 'border-fuchsia-400/35'
                    : 'border-white/5'
                }`}
              >
                <div className="w-16 h-16 shrink-0">
                  <LuxuryBadge3D
                    id={m.badgeId}
                    unlocked={claimed}
                    isAirborne={activePopout?.id === m.badgeId}
                    sheenDelaySec={idx * 0.28}
                    sizeClassName="max-w-[64px]"
                    onActivate={handleBadgeActivate}
                    registerRef={registerBadgeRef}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#F8F7FC] truncate">
                      {badgeDef?.title ?? m.title}
                    </span>
                    {claimed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#9892B8] shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-[#B7AEDB]">
                    +{m.xpReward} XP · +{m.pointsReward} Points
                  </div>
                  <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#9892B8]">
                    {claimed
                      ? `Unlocked (${m.rarity})`
                      : `${remaining} more ${remaining === 1 ? 'day' : 'days'} required`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BadgePopoutShowcase active={activePopout} onComplete={handlePopoutComplete} />
    </div>
  );
};
