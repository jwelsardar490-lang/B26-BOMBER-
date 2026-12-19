import React, { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
  Award,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gift,
  RefreshCw,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { db } from '../firebase';
import {
  AnyCollectibleBadgeId,
  CommunityFeedEvent,
  CommunityFeedEventType,
  EngagementProfile,
  UserProfile,
} from '../types';
import { dbService, mapEngagementProfileDoc } from '../services/dbService';
import { BADGE_VISUALS, LuxuryBadge3D } from '../components/LuxuryBadges3D';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface CommunityFeedPageProps {
  user: UserProfile;
  onBack: () => void;
}

function formatRelativeTime(isoStr: string): string {
  const ts = new Date(isoStr).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function getEventIcon(type: CommunityFeedEventType) {
  switch (type) {
    case 'LEADERBOARD_WIN':
      return <Crown className="w-4 h-4 text-yellow-300" />;
    case 'BADGE_UNLOCK':
      return <Award className="w-4 h-4 text-fuchsia-300" />;
    case 'STREAK_MILESTONE':
      return <Flame className="w-4 h-4 text-orange-400" />;
    case 'MYSTERY_REWARD':
      return <Gift className="w-4 h-4 text-cyan-300" />;
    case 'LEVEL_UP':
    default:
      return <TrendingUp className="w-4 h-4 text-emerald-400" />;
  }
}

export const CommunityFeedPage: React.FC<CommunityFeedPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [engagement, setEngagement] = useState<EngagementProfile | null>(null);
  const [events, setEvents] = useState<CommunityFeedEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [filterType, setFilterType] = useState<'ALL' | CommunityFeedEventType>('ALL');

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const list = await dbService.getCommunityFeedEvents(user.id, 60);
      setEvents(list);
    } catch (err) {
      console.warn('Community feed notice:', err);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (!user.id) return;
    const unsub = onSnapshot(doc(db, 'users', user.id, 'engagement_state', 'profile'), (snap) => {
      if (snap.exists()) {
        setEngagement(mapEngagementProfileDoc(snap.data() as Record<string, unknown>, user.id));
      }
    });
    return () => unsub();
  }, [user.id]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleTogglePrivacy = async () => {
    if (privacyBusy) return;
    setPrivacyBusy(true);
    try {
      const nextHide = !(engagement?.privacy_hide_activity ?? false);
      await dbService.toggleFeedPrivacy(user.id, nextHide);
      await loadFeed();
    } catch (err) {
      console.warn('Failed toggling feed privacy:', err);
    } finally {
      setPrivacyBusy(false);
    }
  };

  const isPrivate = engagement?.privacy_hide_activity ?? false;
  const visibleEvents =
    filterType === 'ALL' ? events : events.filter((e) => e.event_type === filterType);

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
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Community Feed
              </h1>
              <p className="text-[11px] font-medium text-[#B7AEDB]">
                Live Trader Achievements, Level-Ups &amp; Arena Victories · Privacy Protected
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={loadFeed}
          disabled={loading}
          className="morph-btn morph-secondary w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
          aria-label="Refresh Feed"
          title="Refresh Feed"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Privacy Control Banner */}
      <div className="surface-card-highlight rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl surface-inset flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
              Activity Privacy Control
            </h2>
            <p className="text-xs text-[#B7AEDB]">
              {isPrivate
                ? 'Private Mode Active: Your unlocks & wins are hidden from other traders (only visible to you).'
                : 'Public Sharing Active: Verified badge unlocks, milestones & #1 wins appear in the feed without private info.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTogglePrivacy}
          disabled={privacyBusy}
          className={`morph-btn px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer ${
            isPrivate ? 'morph-danger' : 'morph-special'
          }`}
        >
          {isPrivate ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          <span>{isPrivate ? 'Activity Hidden' : 'Activity Visible'}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="surface-card rounded-2xl p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'ALL', label: 'All Activity' },
            { id: 'BADGE_UNLOCK', label: 'Badges' },
            { id: 'LEADERBOARD_WIN', label: 'Daily Wins' },
            { id: 'STREAK_MILESTONE', label: 'Streaks' },
            { id: 'LEVEL_UP', label: 'Level-Ups' },
            { id: 'MYSTERY_REWARD', label: 'Mystery Drops' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterType(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              filterType === tab.id
                ? isGoldvest
                  ? 'bg-amber-500 text-[#1F1203] shadow'
                  : 'bg-fuchsia-600 text-white shadow'
                : 'text-[#B7AEDB] hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Live Feed List */}
      <div className="space-y-3">
        {loading ? (
          <div className="surface-card rounded-3xl p-8 text-center text-xs text-[#C4B5FD]">
            Loading real community activity...
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center space-y-2">
            <Activity className="w-8 h-8 text-[#9892B8] mx-auto opacity-75" />
            <div className="text-sm font-bold text-[#F8F7FC]">No Activity Yet</div>
            <p className="text-xs text-[#9892B8]">
              Real badge unlocks, streak milestones, mystery chest wins, and #1 daily rankings appear here automatically.
            </p>
          </div>
        ) : (
          visibleEvents.map((ev) => {
            const isOwn = ev.user_id === user.id;
            const hasValidBadge =
              Boolean(ev.badge_id) &&
              Boolean(BADGE_VISUALS[ev.badge_id as AnyCollectibleBadgeId]);
            const initial = (ev.display_name || 'T').charAt(0).toUpperCase();

            return (
              <div
                key={ev.id}
                className={`surface-card rounded-2xl p-4 flex items-center justify-between gap-3 ${
                  ev.is_hidden ? 'opacity-75 border border-rose-400/25' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {ev.avatar_url ? (
                    <img
                      src={ev.avatar_url}
                      alt={ev.display_name}
                      className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-white/15"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-2xl surface-inset flex items-center justify-center font-display font-black text-sm text-[#F8F7FC] shrink-0">
                      {initial}
                    </div>
                  )}

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-extrabold text-[#F8F7FC] truncate">
                        {ev.display_name}
                      </span>
                      {isOwn && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                          You
                        </span>
                      )}
                      {ev.is_hidden && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                          Private
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[#C4B5FD]">
                      {getEventIcon(ev.event_type)}
                      <span className="truncate font-medium">{ev.title}</span>
                    </div>

                    <div className="text-[10px] font-mono-tabular text-[#9892B8]">
                      {formatRelativeTime(ev.created_at)}
                      {ev.xp_delta > 0 ? ` · +${ev.xp_delta} XP` : ''}
                    </div>
                  </div>
                </div>

                {hasValidBadge && ev.badge_id && (
                  <div className="w-12 h-12 shrink-0">
                    <LuxuryBadge3D
                      id={ev.badge_id as AnyCollectibleBadgeId}
                      unlocked={true}
                      sizeClassName="max-w-[48px]"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
