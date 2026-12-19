import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Award,
  Crown,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { db, getDhakaDate, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountCollectionState,
  AchievementId,
  SignalHistoryRecord,
  UserProfile,
} from '../types';
import {
  dbService,
  mapCollectionStateDoc,
} from '../services/dbService';
import {
  evaluateUserAchievements,
  getNextStreakMilestone,
  getStreakTier,
  STREAK_TIERS,
} from '../services/collectionService';
import { VideoNeonSwitch } from './VideoNeonSwitch';
import { LuxuryBadge3D, StreakTierMedallion3D } from './LuxuryBadges3D';
import { ActivePopoutBadge, BadgePopoutShowcase } from './BadgePopoutShowcase';
import { DynamicStreakFlame } from './DynamicStreakFlame';
import { usePlatform } from '../context/PlatformContext';

interface DigitalCollectionSectionProps {
  user: UserProfile;
}

export const DigitalCollectionSection: React.FC<DigitalCollectionSectionProps> = ({ user }) => {
  const { isGoldvest } = usePlatform();
  const [collectionState, setCollectionState] = useState<AccountCollectionState | null>(null);
  const [optimisticToggle, setOptimisticToggle] = useState<boolean | null>(null);
  const [historyRecords, setHistoryRecords] = useState<SignalHistoryRecord[]>([]);
  const [savingToggle, setSavingToggle] = useState(false);
  const [activePopout, setActivePopout] = useState<ActivePopoutBadge | null>(null);
  const badgeRefsMap = useRef<Map<AchievementId, HTMLButtonElement | null>>(new Map());
  const popoutLockRef = useRef(false);
  const syncedBatchKeyRef = useRef<string>('');

  const registerBadgeRef = useCallback((id: AchievementId, el: HTMLButtonElement | null) => {
    if (el) {
      badgeRefsMap.current.set(id, el);
    } else {
      badgeRefsMap.current.delete(id);
    }
  }, []);

  const handleBadgeActivate = useCallback((id: AchievementId, sourceEl: HTMLButtonElement) => {
    // Prevent overlapping animations from rapid or repeated taps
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

  // Live subscription to the user's isolated Digital Collection & Login Streak document
  useEffect(() => {
    if (!user.id) return;
    const profilePath = `users/${user.id}/collection_state/profile`;
    const ref = doc(db, 'users', user.id, 'collection_state', 'profile');

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setCollectionState(null);
          return;
        }
        const mapped = mapCollectionStateDoc(snap.data() as Record<string, unknown>, user.id);
        setCollectionState(mapped);
        setOptimisticToggle(null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    );

    // Ensure automatic daily login check-in is initialized if missing or day changed
    dbService.recordDailyLoginStreak(user.id).catch((err) => {
      console.warn('Collection streak check-in notice:', err);
    });

    return () => unsub();
  }, [user.id]);

  // Load verified per-user signal history for real achievement progress
  useEffect(() => {
    let active = true;
    if (!user.id) return;

    const loadHistoryForAchievements = async () => {
      try {
        const colRef = collection(db, 'users', user.id, 'signal_history');
        const q = query(colRef, orderBy('created_at', 'desc'), limit(200));
        const snap = await getDocs(q);
        if (!active) return;
        const mapped: SignalHistoryRecord[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            user_id: String(data.user_id || user.id),
            pair: String(data.pair || ''),
            pair_display: String(data.pair_display || ''),
            market:
              data.market === 'OTC' ? 'OTC' : data.market === 'REAL' ? 'REAL' : 'LIVE',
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
        });
        setHistoryRecords(mapped);
      } catch (err) {
        console.warn('Unable to evaluate achievement signal history:', err);
      }
    };

    loadHistoryForAchievements();
    return () => {
      active = false;
    };
  }, [user.id, user.lifetime_premium, user.membership_type]);

  const isExpanded =
    optimisticToggle !== null
      ? optimisticToggle
      : Boolean(collectionState?.collection_enabled);

  const evaluation = useMemo(() => {
    return evaluateUserAchievements({
      user,
      history: historyRecords,
      persistedUnlockedIds: collectionState?.unlocked_achievement_ids ?? [],
      persistedUnlockDates: collectionState?.achievement_unlock_dates ?? {},
    });
  }, [user, historyRecords, collectionState]);

  // Persist newly earned verified achievements once collectionState exists
  useEffect(() => {
    if (!collectionState || evaluation.newlyQualifiedIds.length === 0) return;
    const batchKey = `${user.id}:${evaluation.newlyQualifiedIds.join(',')}`;
    if (syncedBatchKeyRef.current === batchKey) return;
    syncedBatchKeyRef.current = batchKey;

    const unlockLabel = collectionState.last_login_date || getDhakaDate();
    dbService
      .syncVerifiedAchievements(user.id, evaluation.newlyQualifiedIds, unlockLabel)
      .catch((err) => {
        syncedBatchKeyRef.current = '';
        console.warn('Achievement sync notice:', err);
      });
  }, [collectionState, evaluation.newlyQualifiedIds, user.id]);

  const handleToggle = async (nextChecked: boolean) => {
    if (!nextChecked) {
      popoutLockRef.current = false;
      setActivePopout(null);
    }
    setOptimisticToggle(nextChecked);
    setSavingToggle(true);
    try {
      await dbService.setCollectionTogglePreference(user.id, nextChecked);
    } catch (err) {
      setOptimisticToggle(null);
      console.error('Failed to persist Digital Collection toggle preference:', err);
    } finally {
      setSavingToggle(false);
    }
  };

  const currentStreak = collectionState?.current_streak ?? 1;
  const activeTier = getStreakTier(currentStreak);
  const milestoneInfo = getNextStreakMilestone(currentStreak);

  return (
    <div className="w-full flex flex-col items-center gap-3 pt-1">
      {/* Compact Centered Physical Drag Switch directly below Signal History */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#E9D5FF]">
          <Award className="w-3.5 h-3.5 text-[#4ade80]" />
          <span>Digital Collection</span>
        </div>

        <VideoNeonSwitch
          checked={isExpanded}
          onChange={handleToggle}
          disabled={savingToggle}
          ariaLabel="Drag circular knob to toggle Digital Collection visibility"
        />
      </div>

      {/* Smooth 60 FPS GPU-Friendly Collapsible Collection Container */}
      <div
        className={`w-full grid transition-[grid-template-rows,opacity,transform] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExpanded
            ? 'grid-rows-[1fr] opacity-100 translate-y-0'
            : 'grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none'
        }`}
        aria-hidden={!isExpanded}
      >
        <div className="overflow-hidden">
          {isExpanded && (
            <div className="surface-card rounded-3xl p-4 sm:p-5 space-y-5 mt-1">
              {/* Digital Collection Header */}
              <div
                className={`flex items-center gap-2.5 border-b pb-3.5 ${
                  isGoldvest ? 'border-amber-400/20' : 'border-purple-300/15'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    isGoldvest
                      ? 'bg-amber-500/18 border-amber-400/45 text-amber-300'
                      : 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-300'
                  }`}
                >
                  <Trophy className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC] truncate">
                    Digital Collection
                  </h2>
                </div>
              </div>

              {/* CATEGORY 1: FREE COLLECTION (Freestanding 3D Collectible Badges) */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      isGoldvest ? 'text-amber-400' : 'text-fuchsia-300'
                    }`}
                  />
                  <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F8F7FC]">
                    Free Collection
                  </h3>
                </div>

                <div className="b26-drawer-shelf rounded-2xl p-3 sm:p-4">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-2 gap-y-4 sm:gap-3">
                    {evaluation.freeAchievements.map((item, idx) => (
                      <div key={item.id} className="flex flex-col items-center">
                        <LuxuryBadge3D
                          id={item.id}
                          unlocked={item.unlocked}
                          isAirborne={activePopout?.id === item.id}
                          sheenDelaySec={idx * 0.55}
                          onActivate={handleBadgeActivate}
                          registerRef={registerBadgeRef}
                        />
                        <div
                          aria-hidden="true"
                          className={`b26-drawer-plinth ${
                            item.unlocked ? 'b26-drawer-plinth--unlocked' : 'b26-drawer-plinth--locked'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* CATEGORY 2: PREMIUM COLLECTION (Freestanding 3D Collectible Badges) */}
              <div className="space-y-2.5 pt-0.5">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                  <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F8F7FC]">
                    Premium Collection
                  </h3>
                </div>

                <div className="b26-drawer-shelf rounded-2xl p-3 sm:p-4">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-2 gap-y-4 sm:gap-3">
                    {evaluation.premiumAchievements.map((item, idx) => (
                      <div key={item.id} className="flex flex-col items-center">
                        <LuxuryBadge3D
                          id={item.id}
                          unlocked={item.unlocked}
                          isAirborne={activePopout?.id === item.id}
                          sheenDelaySec={0.28 + idx * 0.55}
                          onActivate={handleBadgeActivate}
                          registerRef={registerBadgeRef}
                        />
                        <div
                          aria-hidden="true"
                          className={`b26-drawer-plinth ${
                            item.unlocked ? 'b26-drawer-plinth--unlocked' : 'b26-drawer-plinth--locked'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* SEPARATE SYSTEM: COMPACT LOGIN STREAK + PROGRESSIVE 3D TIERS */}
              <div
                className={`pt-2.5 border-t ${
                  isGoldvest ? 'border-amber-400/20' : 'border-purple-300/15'
                }`}
              >
                <div className="b26-streak-box rounded-2xl px-3.5 py-2.5 space-y-2.5 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <DynamicStreakFlame consecutiveDays={currentStreak} />

                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                      <div className="flex items-baseline gap-2 min-w-0 leading-none">
                        <span className="b26-streak-number font-mono-tabular text-[22px] sm:text-2xl font-extrabold tracking-tight leading-none shrink-0">
                          {currentStreak}
                        </span>
                        <span className="b26-streak-suffix font-display text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] leading-none truncate">
                          DAY STREAK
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

                  {/* Mini Progressive Streak Tier Medallions */}
                  <div className="grid grid-cols-6 gap-1 pt-0.5">
                    {STREAK_TIERS.map((tier) => (
                      <div
                        key={tier.level}
                        className="flex flex-col items-center gap-0.5"
                        title={`${tier.name} (${tier.minDays}d)`}
                      >
                        <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center">
                          <StreakTierMedallion3D
                            level={tier.level}
                            unlocked={currentStreak >= tier.minDays}
                            isCurrent={activeTier.level === tier.level}
                          />
                        </div>
                        <span
                          className={`font-mono-tabular text-[9px] font-bold leading-none ${
                            currentStreak >= tier.minDays
                              ? 'b26-streak-number'
                              : 'b26-streak-suffix opacity-50'
                          }`}
                        >
                          {tier.minDays}d
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Temporary FLIP Pop-out 3D Showcase Portal */}
      <BadgePopoutShowcase active={activePopout} onComplete={handlePopoutComplete} />
    </div>
  );
};
