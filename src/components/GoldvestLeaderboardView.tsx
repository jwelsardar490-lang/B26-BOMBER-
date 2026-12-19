import React, { useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  History,
  RefreshCw,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  AnyCollectibleBadgeId,
  DailyWinnerRecord,
  LeaderboardCategory,
  LeaderboardProfile,
  UserProfile,
} from '../types';
import { BADGE_VISUALS, LuxuryBadge3D } from './LuxuryBadges3D';
import { GOLDVEST_LOGO_SRC } from './Logo';

interface GoldvestLeaderboardViewProps {
  user: UserProfile;
  category: LeaderboardCategory;
  onSelectCategory: (cat: LeaderboardCategory) => void;
  entries: LeaderboardProfile[];
  loading: boolean;
  onRefresh: () => void;
  onBack: () => void;
  msUntilReset: number;
  hasClock: boolean;
  dailyRewardDisplay: string;
  bonusSignalsAvail: number;
  previousWinner: DailyWinnerRecord | null;
  justClaimedBonus: boolean;
  winnersArchive: DailyWinnerRecord[];
}

const CATEGORIES: Array<{ id: LeaderboardCategory; label: string; subtitle: string }> = [
  { id: 'daily', label: 'Daily', subtitle: 'of the Day' },
  { id: 'weekly', label: 'Weekly', subtitle: 'of the Week' },
  { id: 'monthly', label: 'Monthly', subtitle: 'of the Month' },
  { id: 'all_time', label: 'All Time', subtitle: 'All Time' },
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

export const GoldvestLeaderboardView: React.FC<GoldvestLeaderboardViewProps> = ({
  user,
  category,
  onSelectCategory,
  entries,
  loading,
  onRefresh,
  onBack,
  msUntilReset,
  hasClock,
  dailyRewardDisplay,
  bonusSignalsAvail,
  previousWinner,
  justClaimedBonus,
  winnersArchive,
}) => {
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  const userRankIdx = entries.findIndex((e) => e.user_id === user.id);
  const userEntry = userRankIdx >= 0 ? entries[userRankIdx] : null;
  const userScore = userEntry ? getScoreForCategory(userEntry, category) : 0;
  const activeCategoryMeta = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];

  const renderRankMarker = (rank: number) => {
    if (rank === 1) {
      return (
        <span
          className="w-7 h-7 rounded-full inline-flex items-center justify-center font-mono-tabular text-[13px] font-black text-[#2B1902] shrink-0 shadow-[0_3px_10px_rgba(234,179,8,0.45),inset_0_1px_1px_rgba(255,255,255,0.85)] border border-[#FFF3C4]/80"
          style={{
            background: 'linear-gradient(145deg, #FFF0A8 0%, #E7BE53 45%, #B08022 100%)',
          }}
        >
          1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span
          className="w-7 h-7 rounded-full inline-flex items-center justify-center font-mono-tabular text-[13px] font-black text-[#1E2430] shrink-0 shadow-[0_3px_10px_rgba(203,213,225,0.35),inset_0_1px_1px_rgba(255,255,255,0.9)] border border-white/75"
          style={{
            background: 'linear-gradient(145deg, #F8FAFC 0%, #CBD5E1 52%, #94A3B8 100%)',
          }}
        >
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span
          className="w-7 h-7 rounded-full inline-flex items-center justify-center font-mono-tabular text-[13px] font-black text-[#261103] shrink-0 shadow-[0_3px_10px_rgba(217,119,6,0.4),inset_0_1px_1px_rgba(255,232,204,0.8)] border border-[#FDBA74]/70"
          style={{
            background: 'linear-gradient(145deg, #F5B87A 0%, #C87B35 52%, #8A4A16 100%)',
          }}
        >
          3
        </span>
      );
    }
    return (
      <span className="w-7 text-center font-mono-tabular text-[13px] font-semibold text-[#B9A47A] shrink-0">
        {rank}
      </span>
    );
  };

  const renderCompetitorAvatarCluster = (
    displayName: string,
    avatarUrl: string | undefined,
    badgeIds: string[],
    rank?: number
  ) => {
    const initial = (displayName || 'T').charAt(0).toUpperCase();
    const topBadgeId = badgeIds.find((id) => Boolean(BADGE_VISUALS[id as AnyCollectibleBadgeId]));

    return (
      <div className="relative flex items-center shrink-0">
        {/* Subtle left-overlapping crest/badge circle mirroring real QUOTEX row lockup */}
        <span
          className={`w-[22px] h-[22px] rounded-full flex items-center justify-center border shrink-0 overflow-hidden z-10 ${
            rank === 1
              ? 'bg-[#2C1B08] border-[#E0C78A]/80 shadow-[0_0_8px_rgba(224,199,138,0.45)]'
              : 'bg-[#1D1207] border-[#C6A45C]/40'
          }`}
        >
          {topBadgeId ? (
            <span className="w-[18px] h-[18px] flex items-center justify-center">
              <LuxuryBadge3D
                id={topBadgeId as AnyCollectibleBadgeId}
                unlocked={true}
                sizeClassName="max-w-[18px]"
              />
            </span>
          ) : (
            <img
              src={GOLDVEST_LOGO_SRC}
              alt=""
              aria-hidden="true"
              className="w-[16px] h-[16px] object-contain pointer-events-none"
            />
          )}
        </span>

        {/* Main circular user profile avatar slightly overlapping to the right */}
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className={`-ml-2 w-7 h-7 rounded-full object-cover border shrink-0 ${
              rank === 1 ? 'border-[#E0C78A]/85' : 'border-[#C6A45C]/45'
            }`}
          />
        ) : (
          <span
            className={`-ml-2 w-7 h-7 rounded-full flex items-center justify-center font-display text-[11px] font-extrabold shrink-0 border ${
              rank === 1
                ? 'bg-gradient-to-br from-[#9F7732] to-[#523714] border-[#E0C78A]/85 text-[#FFF7DE]'
                : 'bg-gradient-to-br from-[#4D3416] to-[#281A09] border-[#C6A45C]/45 text-[#EAD6A4]'
            }`}
          >
            {initial}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-2 pb-28 md:pb-12 animate-page-enter">
      {/* Main Sleek QUOTEX-Inspired Metallic Gold & Obsidian-Bronze Leaderboard Frame */}
      <section
        aria-label="GOLDVEST Leader Board"
        className="rounded-[22px] overflow-hidden border border-[#C6A45C]/40 shadow-[0_24px_56px_rgba(24,14,4,0.62),inset_0_1px_0_rgba(255,244,214,0.22)]"
        style={{
          background:
            'linear-gradient(175deg, #251709 0%, #191006 42%, #120B04 100%)',
          color: '#F6EBD2',
        }}
      >
        {/* 1. QUOTEX-STYLE TOP HEADER ("< Leader Board / of the Day" + controls) */}
        <div className="px-4 sm:px-6 pt-4 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Dashboard"
              className="mt-0.5 w-9 h-9 -ml-1.5 rounded-xl flex items-center justify-center text-[#D4B87C] hover:text-[#FFF4D6] hover:bg-[#C6A45C]/15 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#FFF7E2] leading-tight">
                  Leader Board
                </h1>
              </div>
              <div className="flex items-center gap-2 text-xs sm:text-[13px] font-medium text-[#A99264] mt-0.5">
                <span>{activeCategoryMeta.subtitle}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[#E0C78A]">
                  <Clock className="w-3 h-3" />
                  {hasClock ? formatCountdown(msUntilReset) : '--h --m --s'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh Leaderboard"
              title="Refresh Rankings"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#C6A45C] hover:text-[#FFF4D6] hover:bg-[#C6A45C]/15 active:scale-95 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onBack}
              aria-label="Close Leader Board"
              title="Close"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A99264] hover:text-[#FFF4D6] hover:bg-[#C6A45C]/15 active:scale-95 transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Winner Auto-Award Notification if user just claimed #1 reward */}
        {justClaimedBonus && (
          <div className="mx-4 sm:mx-6 mb-3 px-4 py-3 rounded-xl border border-[#34D399]/45 bg-[#064E3B]/45 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#ECFDF5]">
            <Sparkles className="w-4 h-4 text-[#34D399] shrink-0" />
            <span>
              Congratulations! You finished #1 in the previous 24h cycle. Your winner reward &amp; #1 Champion badge have been credited automatically.
            </span>
          </div>
        )}

        {/* 2. PINNED CURRENT USER STANDING CARD (Exact QUOTEX layout: Name | Score / divider / Your position) */}
        <div className="px-4 sm:px-6 space-y-2.5">
          <div
            className="rounded-xl border border-[#C6A45C]/25 overflow-hidden shadow-[inset_0_1px_0_rgba(255,244,214,0.1)]"
            style={{
              background: 'linear-gradient(180deg, rgba(58, 37, 14, 0.72) 0%, rgba(42, 27, 10, 0.85) 100%)',
            }}
          >
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderCompetitorAvatarCluster(
                  user.name,
                  user.avatar_url,
                  userEntry?.unlocked_badge_ids || []
                )}
                <span className="font-display text-sm sm:text-[15px] font-bold text-[#FFF7E2] truncate">
                  {user.name}
                </span>
              </div>

              <div className="font-mono-tabular text-sm sm:text-base font-extrabold text-[#34D399] shrink-0">
                {userScore.toLocaleString()} XP
              </div>
            </div>

            <div className="border-t border-[#C6A45C]/18 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#B8A173]">
                <span>Your position:</span>
                <span className="font-mono-tabular font-bold text-[#FFF4D6]">
                  {userRankIdx >= 0 ? `#${userRankIdx + 1}` : '—'}
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono-tabular text-[11px]">
                <span className="text-[#E0C78A] inline-flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5 text-[#E7BE53]" />
                  #1 Prize: <strong className="text-[#FFF4D6]">{dailyRewardDisplay}</strong>
                </span>
                <span className="text-[#34D399] inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  {bonusSignalsAvail} Bonus
                </span>
              </div>
            </div>
          </div>

          {/* 3. QUOTEX SIGNATURE "How does this rating work?" INTERACTIVE BAR */}
          <button
            type="button"
            onClick={() => setShowHowItWorks((v) => !v)}
            aria-expanded={showHowItWorks}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C6A45C]/25 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-bold text-[#E6C782] hover:text-[#FFF5DA] hover:border-[#E0C78A]/45 transition-all cursor-pointer"
            style={{
              background: 'linear-gradient(180deg, rgba(64, 41, 15, 0.78) 0%, rgba(44, 28, 10, 0.9) 100%)',
            }}
          >
            <Briefcase className="w-4 h-4 text-[#E7BE53] shrink-0" />
            <span>How does this rating work?</span>
            <ChevronDown
              className={`w-4 h-4 text-[#C6A45C] transition-transform duration-200 ${
                showHowItWorks ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Expandable Real Competition Rules + Past Daily Champions Panel */}
          {showHowItWorks && (
            <div className="rounded-xl border border-[#C6A45C]/30 bg-[#140C04]/90 p-4 space-y-3 text-xs text-[#DFCFA8] animate-page-enter">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C6A45C]/15">
                <div className="font-display text-sm font-bold text-[#FFF4D6] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#E7BE53]" />
                  GOLDVEST 24h Arena Rules
                </div>
                <button
                  type="button"
                  onClick={() => setShowArchive((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#C6A45C]/30 text-[11px] font-bold text-[#E0C78A] hover:bg-[#C6A45C]/15 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  {showArchive ? 'Hide Winners Archive' : 'Past #1 Winners'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 leading-relaxed text-[11.5px]">
                <div className="rounded-lg bg-[#241608]/80 border border-[#C6A45C]/15 p-3 space-y-1">
                  <div className="font-bold text-[#E0C78A]">Automatic 24h UTC+6 Reset</div>
                  <p className="text-[#B8A173]">
                    Daily rankings track verified XP earned today and automatically reset at 00:00 UTC+6 (Bangladesh Time).
                  </p>
                </div>
                <div className="rounded-lg bg-[#241608]/80 border border-[#C6A45C]/15 p-3 space-y-1">
                  <div className="font-bold text-[#E0C78A]">First-Place Reward System</div>
                  <p className="text-[#B8A173]">
                    Finishing #1 when the daily cycle closes automatically awards{' '}
                    <strong className="text-[#FFF4D6]">{dailyRewardDisplay}</strong> and the #1 Champion badge.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A99264]">
                <span>Tie-breaker: Higher XP → Earlier time reached → Longest verified streak</span>
                {previousWinner && (
                  <span className="font-mono-tabular text-[#E0C78A]">
                    Last #1: <strong className="text-[#FFF4D6]">{previousWinner.winner_name}</strong> ({previousWinner.winning_xp.toLocaleString()} XP)
                  </span>
                )}
              </div>

              {showArchive && (
                <div className="pt-2 border-t border-[#C6A45C]/15 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A45C]">
                    Verified Daily Champions Archive
                  </div>
                  {winnersArchive.length === 0 ? (
                    <div className="text-[11px] text-[#A99264]">
                      No completed 24h daily cycles recorded yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {winnersArchive.map((w) => (
                        <div
                          key={w.cycle_date}
                          className="rounded-lg bg-[#221508] border border-[#C6A45C]/20 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#FFF4D6] truncate">{w.winner_name}</div>
                            <div className="font-mono-tabular text-[10px] text-[#A99264]">
                              {w.cycle_date} · {w.reward_label}
                            </div>
                          </div>
                          <span className="font-mono-tabular font-extrabold text-[#E7BE53] shrink-0">
                            {w.winning_xp.toLocaleString()} XP
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 4. CATEGORY TABS (Daily / Weekly / Monthly / All Time) */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#100903]/85 border border-[#C6A45C]/20">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCategory(c.id)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg font-display text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-[#DFBD69] to-[#A67B2E] text-[#1D1103] shadow-[0_2px_10px_rgba(198,164,92,0.35)]'
                      : 'text-[#B8A173] hover:text-[#FFF4D6] hover:bg-[#C6A45C]/10'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. QUOTEX-STYLE UNIFIED RANKED LIST (#1 Gold, #2 Silver, #3 Bronze, #4+ Clean Numerals) */}
        <div className="mt-3 border-t border-[#C6A45C]/20">
          {loading ? (
            <div className="px-6 py-12 text-center text-xs font-medium text-[#C6A45C]">
              Loading live verified GOLDVEST rankings...
            </div>
          ) : entries.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <Trophy className="w-8 h-8 text-[#C6A45C] mx-auto opacity-80" />
              <div className="font-display text-sm font-bold text-[#FFF4D6]">
                No Ranked Competitors Yet
              </div>
              <p className="text-xs text-[#A99264] max-w-md mx-auto">
                Generate signals, maintain your Daily Login Streak, or open a Daily Mystery Box to earn verified XP and take #1 on the GOLDVEST Leader Board.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#C6A45C]/14">
              {entries.map((entry, idx) => {
                const rank = idx + 1;
                const score = getScoreForCategory(entry, category);
                const isSelf = entry.user_id === user.id;
                const isFirst = rank === 1;
                const isExpanded = expandedUserId === entry.user_id;
                const validBadges = entry.unlocked_badge_ids
                  .filter((id) => Boolean(BADGE_VISUALS[id as AnyCollectibleBadgeId]))
                  .slice(0, 4);

                return (
                  <div
                    key={entry.user_id}
                    className={`transition-colors ${
                      isFirst
                        ? 'bg-gradient-to-r from-[#C6A45C]/14 via-[#8C6B32]/10 to-transparent'
                        : isSelf
                          ? 'bg-[#C6A45C]/10'
                          : 'hover:bg-[#C6A45C]/[0.05]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUserId((cur) => (cur === entry.user_id ? null : entry.user_id))
                      }
                      aria-expanded={isExpanded}
                      className="w-full min-h-[54px] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {renderRankMarker(rank)}
                        {renderCompetitorAvatarCluster(
                          entry.display_name,
                          entry.avatar_url,
                          entry.unlocked_badge_ids,
                          rank
                        )}

                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className={`font-display text-[13.5px] sm:text-[15px] truncate ${
                              isFirst
                                ? 'font-extrabold text-[#FFF7DE]'
                                : 'font-semibold text-[#F2E5C6]'
                            }`}
                          >
                            {entry.display_name}
                          </span>

                          {isFirst && (
                            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-[#E7BE53] shrink-0">
                              <Crown className="w-3 h-3" />
                              Leader
                            </span>
                          )}

                          {isSelf && (
                            <span className="text-[10.5px] font-bold text-[#34D399] shrink-0">
                              (You)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-mono-tabular text-[13.5px] sm:text-[15px] font-extrabold ${
                            isFirst ? 'text-[#34D399]' : 'text-[#22C55E]'
                          }`}
                        >
                          {score.toLocaleString()} XP
                        </span>
                        <ChevronRight
                          className={`w-3.5 h-3.5 text-[#8C7549] transition-transform duration-150 ${
                            isExpanded ? 'rotate-90 text-[#E0C78A]' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {/* Expandable Real Stats & Badges Row on Tap */}
                    {isExpanded && (
                      <div className="px-4 sm:px-6 pb-3.5 pt-0.5 flex flex-wrap items-center justify-between gap-3 text-[11px] bg-[#0E0803]/55 border-t border-[#C6A45C]/10">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-[#CDB98E]">
                          <span>Level {entry.level}</span>
                          <span className="inline-flex items-center gap-1 text-[#FBBF24]">
                            <Flame className="w-3 h-3" />
                            {entry.current_streak}d streak (Best {entry.longest_streak}d)
                          </span>
                          <span>{entry.spendable_points.toLocaleString()} pts</span>
                          <span>{entry.daily_wins_count} daily wins</span>
                        </div>

                        {validBadges.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            {validBadges.map((bId) => (
                              <div key={bId} className="w-6 h-6">
                                <LuxuryBadge3D
                                  id={bId as AnyCollectibleBadgeId}
                                  unlocked={true}
                                  sizeClassName="max-w-[24px]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
