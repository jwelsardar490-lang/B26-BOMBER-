import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Clock,
  Crown,
  Flame,
  History,
  Medal,
  RefreshCw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AnyCollectibleBadgeId,
  DailyWinnerRecord,
  EngagementAdminSettings,
  LeaderboardCategory,
  LeaderboardProfile,
  UserProfile,
} from '../types';
import { dbService, DEFAULT_ENGAGEMENT_ADMIN_SETTINGS } from '../services/dbService';
import { BADGE_VISUALS, LuxuryBadge3D } from '../components/LuxuryBadges3D';
import { GoldvestLeaderboardView } from '../components/GoldvestLeaderboardView';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface LeaderboardPageProps {
  user: UserProfile;
  onBack: () => void;
}

const CATEGORIES: Array<{ id: LeaderboardCategory; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'all_time', label: 'All Time' },
];

function formatCountdown(msRemaining: number): string {
  const safe = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function getScoreForCategory(entry: LeaderboardProfile, category: LeaderboardCategory): number {
  switch (category) {
    case 'daily':
      return entry.daily_xp;
    case 'weekly':
      return entry.weekly_xp;
    case 'monthly':
      return entry.monthly_xp;
    case 'all_time':
    default:
      return entry.total_xp;
  }
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [category, setCategory] = useState<LeaderboardCategory>('daily');
  const [entries, setEntries] = useState<LeaderboardProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [previousWinner, setPreviousWinner] = useState<DailyWinnerRecord | null>(null);
  const [justClaimedBonus, setJustClaimedBonus] = useState(false);
  const [winnersArchive, setWinnersArchive] = useState<DailyWinnerRecord[]>([]);
  const [showArchive, setShowArchive] = useState(false);
  const [adminSettings, setAdminSettings] = useState<EngagementAdminSettings>(
    DEFAULT_ENGAGEMENT_ADMIN_SETTINGS
  );
  const [bonusSignalsAvail, setBonusSignalsAvail] = useState(0);
  const [clockInfo, setClockInfo] = useState<{
    dhakaDate: string;
    nextResetUtcMs: number;
    serverOffsetMs: number;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadLeaderboard = useCallback(
    async (selectedCat: LeaderboardCategory) => {
      setLoading(true);
      try {
        await dbService.ensureEngagementAndLeaderboard(user);
        const [snapshot, settings, bonusAvail, settlement, archive] = await Promise.all([
          dbService.getLeaderboardSnapshot(selectedCat),
          dbService.getEngagementAdminSettings(),
          dbService.getBonusSignalsAvailable(user.id),
          dbService.settlePreviousDailyWinnerIfNeeded(user),
          dbService.getDailyWinnersArchive(10),
        ]);

        setEntries(snapshot.entries);
        setClockInfo({
          dhakaDate: snapshot.clock.dhakaDate,
          nextResetUtcMs: snapshot.clock.nextResetUtcMs,
          serverOffsetMs: snapshot.clock.serverUtcMs - Date.now(),
        });
        setAdminSettings(settings);
        setBonusSignalsAvail(bonusAvail);
        setPreviousWinner(settlement.previousWinner);
        if (settlement.justClaimedReward) {
          setJustClaimedBonus(true);
          const updatedBonus = await dbService.getBonusSignalsAvailable(user.id);
          setBonusSignalsAvail(updatedBonus);
        }
        setWinnersArchive(archive);
      } catch (err) {
        console.warn('Leaderboard load notice:', err);
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    loadLeaderboard(category);
  }, [category, loadLeaderboard]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const msUntilReset = clockInfo
    ? Math.max(0, clockInfo.nextResetUtcMs - (nowMs + clockInfo.serverOffsetMs))
    : 0;

  const userRankIdx = entries.findIndex((e) => e.user_id === user.id);
  const top1 = entries[0] ?? null;
  const top2 = entries[1] ?? null;
  const top3 = entries[2] ?? null;
  const remainingEntries = entries.slice(3);

  const dailyRewardDisplay =
    adminSettings.winner_reward_mode === 'SPECIAL_REWARD' &&
    adminSettings.winner_special_reward.trim()
      ? adminSettings.winner_special_reward.trim()
      : `+${adminSettings.winner_bonus_signals} Extra Signals`;

  const renderAvatar = (entry: LeaderboardProfile, ringColor: string, sizeClass = 'w-14 h-14') => {
    const initial = (entry.display_name || 'T').charAt(0).toUpperCase();
    if (entry.avatar_url) {
      return (
        <img
          src={entry.avatar_url}
          alt={entry.display_name}
          className={`${sizeClass} rounded-2xl object-cover border-2 ${ringColor} shadow-lg`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-2xl surface-inset border-2 ${ringColor} flex items-center justify-center font-display font-black text-lg text-[#F8F7FC] shadow-lg`}
      >
        {initial}
      </div>
    );
  };

  const renderBadgeThumbs = (ids: string[]) => {
    const valid = ids.filter((id) => Boolean(BADGE_VISUALS[id as AnyCollectibleBadgeId])).slice(0, 3);
    if (valid.length === 0) return null;
    return (
      <div className="flex items-center -space-x-1">
        {valid.map((bId) => (
          <div key={bId} className="w-6 h-6">
            <LuxuryBadge3D
              id={bId as AnyCollectibleBadgeId}
              unlocked={true}
              sizeClassName="max-w-[24px]"
            />
          </div>
        ))}
      </div>
    );
  };

  const renderPodiumSlot = (
    entry: LeaderboardProfile | null,
    rank: 1 | 2 | 3,
    orderClass: string,
    heightClass: string
  ) => {
    const medalMeta =
      rank === 1
        ? {
            ring: 'border-yellow-300',
            text: 'text-yellow-300',
            colBg: isGoldvest
              ? 'bg-gradient-to-b from-amber-400/30 via-amber-700/25 to-amber-950/35 border border-yellow-300/55'
              : 'bg-gradient-to-b from-fuchsia-500/30 via-purple-700/30 to-purple-950/45 border border-yellow-300/55',
            label: '1st Place',
          }
        : rank === 2
          ? {
              ring: 'border-slate-200',
              text: 'text-slate-200',
              colBg: 'bg-gradient-to-b from-slate-300/20 to-slate-900/35 border border-slate-300/35',
              label: '2nd Place',
            }
          : {
              ring: 'border-amber-600',
              text: 'text-amber-400',
              colBg: 'bg-gradient-to-b from-orange-400/20 to-amber-950/35 border border-amber-500/35',
              label: '3rd Place',
            };

    if (!entry) {
      return (
        <div className={`flex flex-col items-center justify-end ${orderClass}`}>
          <div
            className={`b26-podium-column w-full ${heightClass} ${medalMeta.colBg} flex flex-col items-center justify-center p-3 text-center opacity-55`}
          >
            <Medal className={`w-6 h-6 ${medalMeta.text} opacity-60`} />
            <span className="text-[11px] font-bold text-[#9892B8] mt-1">Open {medalMeta.label}</span>
          </div>
        </div>
      );
    }

    const score = getScoreForCategory(entry, category);
    return (
      <div className={`flex flex-col items-center justify-end ${orderClass}`}>
        <div className="flex flex-col items-center mb-2.5 text-center px-1">
          {rank === 1 && <Crown className="w-6 h-6 text-yellow-300 mb-1 animate-bounce" />}
          {renderAvatar(entry, medalMeta.ring, rank === 1 ? 'w-16 h-16' : 'w-13 h-13')}
          <div className="mt-1.5 font-display text-xs sm:text-sm font-extrabold text-[#F8F7FC] max-w-[115px] truncate">
            {entry.display_name}
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-0.5">
            {renderBadgeThumbs(entry.unlocked_badge_ids)}
            <span className="text-[10px] font-mono-tabular text-[#B7AEDB]">
              Lv.{entry.level}
            </span>
          </div>
        </div>

        <div
          className={`b26-podium-column w-full ${heightClass} ${medalMeta.colBg} flex flex-col items-center justify-center p-2.5 text-center shadow-xl`}
        >
          <div className={`font-mono-tabular text-lg sm:text-xl font-black ${medalMeta.text}`}>
            #{rank}
          </div>
          <div className="font-mono-tabular text-xs sm:text-sm font-extrabold text-[#F8F7FC]">
            {score.toLocaleString()} XP
          </div>
          <div className="font-mono-tabular text-[10px] text-[#C4B5FD]">
            {entry.spendable_points.toLocaleString()} pts · {entry.badge_count} badges
          </div>
        </div>
      </div>
    );
  };

  if (isGoldvest) {
    return (
      <GoldvestLeaderboardView
        user={user}
        category={category}
        onSelectCategory={setCategory}
        entries={entries}
        loading={loading}
        onRefresh={() => loadLeaderboard(category)}
        onBack={onBack}
        msUntilReset={msUntilReset}
        hasClock={Boolean(clockInfo)}
        dailyRewardDisplay={dailyRewardDisplay}
        bonusSignalsAvail={bonusSignalsAvail}
        previousWinner={previousWinner}
        justClaimedBonus={justClaimedBonus}
        winnersArchive={winnersArchive}
      />
    );
  }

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
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Daily Leaderboard
              </h1>
              <p className="text-[11px] font-medium text-[#B7AEDB]">
                Live Verified Rankings · Daily 24h Arena Winner Gets {dailyRewardDisplay}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadLeaderboard(category)}
          disabled={loading}
          className="morph-btn morph-secondary w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
          aria-label="Refresh Leaderboard"
          title="Refresh Leaderboard"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Winner Auto-Award Celebration */}
      {justClaimedBonus && (
        <div className="surface-card-highlight rounded-2xl p-4 border border-emerald-400/45 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-bold text-[#F8F7FC]">
            Congratulations! You finished #1 on the previous Daily cycle. Your winner bonus signals &amp; #1 Champion badge have been credited automatically.
          </p>
        </div>
      )}

      {/* 24h Competition & User Standing Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="surface-card-highlight rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#B7AEDB]">
              24h UTC+6 Reset Timer
            </div>
            <div className="font-mono-tabular text-lg font-black text-[#F8F7FC] mt-0.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-300" />
              <span>{clockInfo ? formatCountdown(msUntilReset) : '--h --m --s'}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#9892B8]">
              #1 Grand Prize
            </div>
            <div className="font-mono-tabular text-xs font-extrabold text-amber-300 mt-0.5">
              {dailyRewardDisplay}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#B7AEDB]">
              Your Rank ({CATEGORIES.find((c) => c.id === category)?.label})
            </div>
            <div className="font-mono-tabular text-lg font-black text-[#F8F7FC] mt-0.5">
              {userRankIdx >= 0 ? `#${userRankIdx + 1} of ${entries.length}` : 'Unranked Today'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#9892B8]">
              Bonus Signals
            </div>
            <div className="font-mono-tabular text-sm font-black text-emerald-300 mt-0.5 flex items-center justify-end gap-1">
              <Zap className="w-3.5 h-3.5" />
              {bonusSignalsAvail} Ready
            </div>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#B7AEDB]">
              Last Daily #1 Champion
            </div>
            <div className="font-display text-sm font-extrabold text-[#F8F7FC] truncate mt-0.5">
              {previousWinner
                ? `${previousWinner.winner_name} (${previousWinner.winning_xp} XP)`
                : 'First 24h Cycle Active'}
            </div>
            {previousWinner && (
              <div className="text-[10px] font-mono-tabular text-amber-300 truncate">
                {previousWinner.cycle_date} · {previousWinner.reward_label}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowArchive((v) => !v)}
            className="morph-btn morph-secondary px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* Settled Daily Winners Archive Drawer */}
      {showArchive && (
        <div className="surface-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#F8F7FC] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-300" />
              Past Daily Leaderboard Winners
            </h2>
            <span className="text-[11px] text-[#9892B8]">Verified UTC+6 Daily Champions</span>
          </div>
          {winnersArchive.length === 0 ? (
            <div className="surface-inset rounded-2xl p-4 text-xs text-[#9892B8]">
              No completed 24h daily cycles yet. The first #1 winner is crowned when today&apos;s UTC+6 countdown finishes.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {winnersArchive.map((w) => (
                <div
                  key={w.cycle_date}
                  className="surface-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#F8F7FC] truncate">
                      {w.winner_name}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#9892B8]">
                      {w.cycle_date} · {w.reward_label}
                    </div>
                  </div>
                  <div className="font-mono-tabular font-black text-yellow-300 shrink-0">
                    {w.winning_xp} XP
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Category Switcher Tabs */}
      <div className="surface-card rounded-2xl p-2 grid grid-cols-4 gap-1.5">
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`py-2.5 px-2 rounded-xl font-display text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                active
                  ? isGoldvest
                    ? 'bg-amber-500 text-[#1F1203] shadow'
                    : 'bg-fuchsia-600 text-white shadow'
                  : 'text-[#B7AEDB] hover:bg-white/5'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Top 3 3D Glassmorphism Podium */}
      {!loading && entries.length > 0 && (
        <div className="surface-card-highlight rounded-3xl p-5 sm:p-7">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-5 items-end pt-2">
            {renderPodiumSlot(top2, 2, 'order-1', 'h-28 sm:h-32')}
            {renderPodiumSlot(top1, 1, 'order-2', 'h-36 sm:h-40')}
            {renderPodiumSlot(top3, 3, 'order-3', 'h-24 sm:h-28')}
          </div>
          <div className="mt-4 pt-3 border-t border-white/10 text-center text-[10px] text-[#9892B8]">
            Tie-breaking order: Higher XP → Earlier timestamp reached → Longest verified streak
          </div>
        </div>
      )}

      {/* Ranked Leaderboard Table (#4+ and empty state) */}
      <div className="surface-card rounded-3xl p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Full Standings
          </h2>
          <span className="font-mono-tabular text-xs text-[#9892B8]">
            {entries.length} {entries.length === 1 ? 'Competitor' : 'Competitors'}
          </span>
        </div>

        {loading ? (
          <div className="surface-inset rounded-2xl p-8 text-center text-xs text-[#C4B5FD]">
            Loading real rankings...
          </div>
        ) : entries.length === 0 ? (
          <div className="surface-inset rounded-2xl p-8 text-center space-y-2">
            <Trophy className="w-8 h-8 text-[#9892B8] mx-auto opacity-75" />
            <div className="text-sm font-bold text-[#F8F7FC]">No Ranked Scores Yet</div>
            <p className="text-xs text-[#9892B8]">
              Generate signals, keep your Daily Login Streak, or open a Daily Mystery Box to earn verified XP and enter the rankings.
            </p>
          </div>
        ) : remainingEntries.length === 0 ? (
          <div className="surface-inset rounded-2xl p-4 text-center text-xs text-[#9892B8]">
            Top {entries.length} competitors are featured on the 3D podium above.
          </div>
        ) : (
          <div className="space-y-2">
            {remainingEntries.map((entry, idx) => {
              const rank = idx + 4;
              const isSelf = entry.user_id === user.id;
              const score = getScoreForCategory(entry, category);
              return (
                <div
                  key={entry.user_id}
                  className={`surface-inset rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3 ${
                    isSelf
                      ? isGoldvest
                        ? 'border border-amber-400/50'
                        : 'border border-fuchsia-400/50'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-tabular text-xs font-black text-[#C4B5FD] w-7 text-center shrink-0">
                      #{rank}
                    </span>
                    {renderAvatar(entry, 'border-white/20', 'w-10 h-10')}
                    <div className="min-w-0">
                      <div className="font-display text-xs sm:text-sm font-extrabold text-[#F8F7FC] truncate flex items-center gap-1.5">
                        <span>{entry.display_name}</span>
                        {isSelf && <span className="text-[10px] text-cyan-300">(You)</span>}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-[#9892B8]">
                        <span>Lv.{entry.level}</span>
                        <span className="flex items-center gap-0.5">
                          <Flame className="w-3 h-3 text-orange-400" />
                          {entry.current_streak}d
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Award className="w-3 h-3 text-amber-300" />
                          {entry.badge_count}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:block">{renderBadgeThumbs(entry.unlocked_badge_ids)}</div>
                    <div className="text-right">
                      <div className="font-mono-tabular text-xs sm:text-sm font-black text-[#F8F7FC]">
                        {score.toLocaleString()} XP
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#9892B8]">
                        {entry.spendable_points.toLocaleString()} pts
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
