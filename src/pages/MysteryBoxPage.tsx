import React, { useCallback, useEffect, useRef, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeft,
  Clock,
  Gift,
  Sparkles,
  ShieldCheck,
  Coins,
  Zap,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { db } from '../firebase';
import {
  AnyCollectibleBadgeId,
  EngagementAdminSettings,
  MysteryClaimRecord,
  UserProfile,
} from '../types';
import { dbService, DEFAULT_ENGAGEMENT_ADMIN_SETTINGS } from '../services/dbService';
import { EXCLUSIVE_BADGE_DEFINITIONS } from '../services/collectionService';
import { LuxuryBadge3D } from '../components/LuxuryBadges3D';
import { ActivePopoutBadge, BadgePopoutShowcase } from '../components/BadgePopoutShowcase';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface MysteryBoxPageProps {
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

export const MysteryBoxPage: React.FC<MysteryBoxPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [todayClaim, setTodayClaim] = useState<MysteryClaimRecord | null>(null);
  const [recentClaims, setRecentClaims] = useState<MysteryClaimRecord[]>([]);
  const [adminSettings, setAdminSettings] = useState<EngagementAdminSettings>(
    DEFAULT_ENGAGEMENT_ADMIN_SETTINGS
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clockInfo, setClockInfo] = useState<{
    dhakaDate: string;
    nextResetUtcMs: number;
    serverOffsetMs: number;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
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

  const loadVaultData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [clock, settings] = await Promise.all([
        dbService.getEngagementClock(),
        dbService.getEngagementAdminSettings(),
      ]);
      setAdminSettings(settings);
      setClockInfo({
        dhakaDate: clock.dhakaDate,
        nextResetUtcMs: clock.nextResetUtcMs,
        serverOffsetMs: clock.serverUtcMs - Date.now(),
      });

      const [claimToday, histDocs] = await Promise.all([
        dbService.getTodayMysteryClaim(user.id, clock.dhakaDate),
        getDocs(
          query(
            collection(db, 'users', user.id, 'mystery_claims'),
            orderBy('claim_day', 'desc'),
            limit(8)
          )
        ).catch(() => null),
      ]);
      setTodayClaim(claimToday);
      if (histDocs) {
        setRecentClaims(
          histDocs.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: String(raw.id || d.id),
              user_id: String(raw.user_id || user.id),
              claim_date: String(raw.claim_date || d.id),
              claim_day: Number(raw.claim_day || 0),
              reward_type: (raw.reward_type as MysteryClaimRecord['reward_type']) || 'XP',
              reward_label: String(raw.reward_label || 'Reward'),
              rarity: (raw.rarity as MysteryClaimRecord['rarity']) || 'silver',
              xp_awarded: Number(raw.xp_awarded || 0),
              points_awarded: Number(raw.points_awarded || 0),
              badge_id: typeof raw.badge_id === 'string' && raw.badge_id ? raw.badge_id : undefined,
              claim_token: String(raw.claim_token || ''),
              claimed_at: '',
            };
          })
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Mystery Vault.');
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadVaultData();
  }, [loadVaultData]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleOpenBox = async () => {
    if (opening || todayClaim || !adminSettings.mystery_box_enabled) return;
    setOpening(true);
    setErrorMsg(null);
    try {
      // Reward is revealed STRICTLY ONLY after server roll + Firestore atomic transaction succeed
      const confirmed = await dbService.openDailyMysteryBox(user);
      setTodayClaim(confirmed);
      setRecentClaims((prev) => {
        const filtered = prev.filter((item) => item.claim_date !== confirmed.claim_date);
        return [confirmed, ...filtered].slice(0, 8);
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to unlock Daily Mystery Box.');
      await loadVaultData();
    } finally {
      setOpening(false);
    }
  };

  const msUntilReset = clockInfo
    ? Math.max(0, clockInfo.nextResetUtcMs - (nowMs + clockInfo.serverOffsetMs))
    : 0;

  const isOpened = Boolean(todayClaim);
  const badgeDefMap = new Map(EXCLUSIVE_BADGE_DEFINITIONS.map((b) => [b.id, b]));
  const wonBadgeDef =
    todayClaim?.badge_id ? badgeDefMap.get(todayClaim.badge_id as any) : undefined;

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
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Daily Mystery Box
              </h1>
              <p className="text-[11px] font-medium text-[#B7AEDB]">
                1 Verified Vault Opening Per Day (UTC+6) · Backend Probability Lock
              </p>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono-tabular text-xs font-bold text-[#E9D5FF]">
          <Clock className="w-4 h-4 opacity-80" />
          <span>{clockInfo ? `Next Box: ${formatCountdown(msUntilReset)}` : 'UTC+6 Reset'}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="surface-card rounded-2xl p-4 border border-rose-400/40 flex items-center gap-3 text-rose-200 text-xs sm:text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3D Animated Mystery Chest Stage */}
      <div className="surface-card-highlight rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center relative overflow-hidden">
        {/* Background Radial Halo */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none opacity-65 ${
            isOpened ? 'b26-chest-starburst' : ''
          }`}
          style={{
            background: isGoldvest
              ? 'radial-gradient(circle at 50% 42%, rgba(250,204,21,0.22) 0%, rgba(180,83,9,0.08) 45%, transparent 72%)'
              : 'radial-gradient(circle at 50% 42%, rgba(217,70,239,0.24) 0%, rgba(56,189,248,0.12) 45%, transparent 72%)',
          }}
        />

        {/* Bespoke 3D Sculpted SVG Chest */}
        <div className="b26-chest-stage relative z-10 w-44 h-44 sm:w-52 sm:h-52 my-2 flex items-center justify-center">
          <div
            className={`w-full h-full ${
              opening ? 'b26-chest-shake' : isOpened ? '' : 'b26-chest-idle'
            }`}
          >
            <svg viewBox="0 0 180 180" className="w-full h-full overflow-visible drop-shadow-[0_20px_28px_rgba(0,0,0,0.55)]" aria-hidden="true">
              <defs>
                <linearGradient id="chestBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={isGoldvest ? '#92400E' : '#4C1D95'} />
                  <stop offset="50%" stopColor={isGoldvest ? '#78350F' : '#2E1065'} />
                  <stop offset="100%" stopColor={isGoldvest ? '#451A03' : '#170636'} />
                </linearGradient>
                <linearGradient id="chestTrimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FEF9C3" />
                  <stop offset="45%" stopColor="#FACC15" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
                <linearGradient id="chestGlowCore" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor={isGoldvest ? '#FDE047' : '#67E8F9'} />
                  <stop offset="100%" stopColor="transparent" />
                </linearGradient>
              </defs>

              {/* Soft Ground Shadow */}
              <ellipse cx="90" cy="154" rx="58" ry="12" fill="rgba(0,0,0,0.45)" />

              {/* Open Interior Glow when Unlocked */}
              {isOpened && (
                <path
                  d="M36 86 L24 26 L156 26 L144 86 Z"
                  fill="url(#chestGlowCore)"
                  opacity="0.62"
                />
              )}

              {/* Chest Base Cube */}
              <path
                d="M28 84 H152 L144 146 H36 Z"
                fill="url(#chestBodyGrad)"
                stroke="url(#chestTrimGrad)"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Base Metallic Straps */}
              <rect x="48" y="84" width="12" height="62" fill="url(#chestTrimGrad)" opacity="0.92" />
              <rect x="120" y="84" width="12" height="62" fill="url(#chestTrimGrad)" opacity="0.92" />
              <rect x="28" y="84" width="124" height="10" rx="3" fill="url(#chestTrimGrad)" />

              {/* Hinged Chest Lid — Tilts Up & Back when Opened */}
              <g
                style={{
                  transformOrigin: '90px 84px',
                  transform: isOpened ? 'translateY(-16px) rotateX(34deg) scaleY(0.84)' : 'none',
                  transition: 'transform 620ms cubic-bezier(0.22, 1.24, 0.36, 1)',
                }}
              >
                <path
                  d="M26 84 C26 48 48 36 90 36 C132 36 154 48 154 84 Z"
                  fill="url(#chestBodyGrad)"
                  stroke="url(#chestTrimGrad)"
                  strokeWidth="3.2"
                />
                <path d="M47 45 L47 84 H59 L59 39 Z" fill="url(#chestTrimGrad)" />
                <path d="M121 39 L121 84 H133 L133 45 Z" fill="url(#chestTrimGrad)" />
                <path d="M26 76 H154 V84 H26 Z" fill="url(#chestTrimGrad)" />
              </g>

              {/* Center Lock Escutcheon */}
              <rect
                x="76"
                y="74"
                width="28"
                height="30"
                rx="7"
                fill="url(#chestTrimGrad)"
                stroke="#FFFBEB"
                strokeWidth="1.5"
              />
              <circle
                cx="90"
                cy="88"
                r="5.5"
                fill={isOpened ? '#10B981' : isGoldvest ? '#451A03' : '#1E0538'}
              />
            </svg>
          </div>
        </div>

        {/* Confirmed Reward Presentation OR Unlock Action */}
        <div className="relative z-10 w-full max-w-md space-y-4 mt-2">
          {loading ? (
            <div className="text-sm font-semibold text-[#C4B5FD]">
              Verifying daily vault availability...
            </div>
          ) : !adminSettings.mystery_box_enabled && !isOpened ? (
            <div className="surface-inset rounded-2xl p-4 text-xs text-amber-200">
              Daily Mystery Box openings are temporarily paused by administrator settings.
            </div>
          ) : isOpened && todayClaim ? (
            <div className="surface-inset rounded-3xl p-5 space-y-4 border border-emerald-400/35">
              <div className="flex items-center justify-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4" />
                Verified Vault Reward Confirmed ({todayClaim.claim_date})
              </div>

              <div className="text-xl sm:text-2xl font-display font-black text-[#F8F7FC]">
                {todayClaim.reward_label}
              </div>

              <div className="flex items-center justify-center gap-4 text-xs font-mono-tabular font-bold">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <Zap className="w-4 h-4" />+{todayClaim.xp_awarded} XP
                </span>
                <span className="flex items-center gap-1.5 text-cyan-300">
                  <Coins className="w-4 h-4" />+{todayClaim.points_awarded} Points
                </span>
              </div>

              {todayClaim.badge_id && (
                <div className="pt-2 flex flex-col items-center gap-2">
                  <div className="w-20 h-20">
                    <LuxuryBadge3D
                      id={todayClaim.badge_id as AnyCollectibleBadgeId}
                      unlocked={true}
                      isAirborne={activePopout?.id === todayClaim.badge_id}
                      sizeClassName="max-w-[80px]"
                      onActivate={handleBadgeActivate}
                      registerRef={registerBadgeRef}
                    />
                  </div>
                  <span className="text-xs font-bold text-[#E9D5FF]">
                    {wonBadgeDef?.title ?? 'Exclusive Collectible'} (Tap to inspect in 3D)
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-white/10 text-[11px] font-mono-tabular text-[#9892B8]">
                Next chest unlocks in {formatCountdown(msUntilReset)} (00:00 UTC+6)
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-[#B7AEDB]">
                Unlock today&apos;s Mystery Chest to receive XP, points, or a rare 3D Vault Badge. Outcomes are locked and verified on the server.
              </p>
              <button
                type="button"
                disabled={opening}
                onClick={handleOpenBox}
                className="morph-btn morph-explore w-full sm:w-auto px-8 py-4 rounded-2xl font-display font-extrabold text-sm sm:text-base tracking-wide cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2.5 mx-auto"
              >
                <Sparkles className="w-5 h-5" />
                <span>{opening ? 'Confirming Vault Drop...' : 'Open Daily Mystery Box'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Vault Reward Odds & Recent Confirmed Drops */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Server-Controlled Drop Table
          </h2>
          <div className="space-y-2 text-xs">
            <div className="surface-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[#E9D5FF] font-semibold">XP Cache (+60 to +280 XP)</span>
              <span className="font-mono-tabular font-bold text-amber-300">~62%</span>
            </div>
            <div className="surface-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[#E9D5FF] font-semibold">Points Surge (+40 to +160 Pts)</span>
              <span className="font-mono-tabular font-bold text-cyan-300">~21%</span>
            </div>
            <div className="surface-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[#E9D5FF] font-semibold">
                Exclusive 3D Badge (Silver → Epic)
              </span>
              <span className="font-mono-tabular font-bold text-fuchsia-300">~17%</span>
            </div>
          </div>
        </div>

        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Your Confirmed Chest History
          </h2>
          {recentClaims.length === 0 ? (
            <div className="surface-inset rounded-2xl p-4 text-xs text-[#9892B8]">
              No mystery chests opened yet. Open today&apos;s chest to record your first drop.
            </div>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {recentClaims.map((c) => (
                <div
                  key={c.claim_date}
                  className="surface-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#F8F7FC] truncate">{c.reward_label}</div>
                    <div className="font-mono-tabular text-[10px] text-[#9892B8]">
                      {c.claim_date} · {c.rarity.toUpperCase()}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                    +{c.xp_awarded} XP
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <BadgePopoutShowcase active={activePopout} onComplete={handlePopoutComplete} />
    </div>
  );
};
