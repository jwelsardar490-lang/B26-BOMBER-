import React, { useEffect, useState } from 'react';
import { UserProfile, DailyUsage } from '../types';
import { dbService } from '../services/dbService';
import { TradingCore } from '../components/TradingCore';
import { UserAvatar } from '../components/UserAvatar';
import { usePageLoadingEffect } from '../context/LoadingContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { DigitalCollectionSection } from '../components/DigitalCollectionSection';
import {
  Zap,
  ArrowRight,
  Calendar,
  User as UserIcon,
  Crown,
  Copy,
  Check,
  Lock,
  History,
  Layers,
  ArrowLeftRight,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { GOLDVEST_LOGO_SRC } from '../components/Logo';

interface DashboardProps {
  user: UserProfile;
  setCurrentTab: (tab: string) => void;
  onOpenAdmin: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  setCurrentTab,
  onOpenAdmin,
}) => {
  const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    let active = true;
    dbService
      .getDailyUsage(user.id)
      .then((usage) => {
        if (active) setDailyUsage(usage);
      })
      .catch((err) => console.error('Failed to load daily usage:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  usePageLoadingEffect('dashboard', loading, 'Preparing Trading Dashboard...');

  const isLifetime = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const signalsUsed = dailyUsage?.signal_count ?? 0;
  const signalsRemaining = Math.max(0, 4 - signalsUsed);
  const { platform, isGoldvest, clearPlatform } = usePlatform();

  const handleCopyId = () => {
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  return (
    <div className="max-w-lg md:max-w-2xl mx-auto px-4 pt-4 pb-28 md:pb-12 space-y-4 animate-page-enter">
      {/* Compact Session Platform Indicator Strip */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div
          className={`h-9 inline-flex items-center gap-2 px-3.5 rounded-full text-[11px] font-bold tracking-wider uppercase border backdrop-blur-md ${
            isGoldvest
              ? 'goldvest-pill-dark bg-gradient-to-r from-[#B45309] to-[#78350F] border-[#FEF08A]/65 text-[#FFFBEB] shadow-[0_6px_16px_rgba(146,64,14,0.28)]'
              : 'bg-[#1F143F]/80 border-purple-300/25 text-[#E9D5FF]'
          }`}
        >
          {isGoldvest ? (
            <img
              src={GOLDVEST_LOGO_SRC}
              alt="GOLDVEST"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-5 h-5 object-contain shrink-0 pointer-events-none"
            />
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-[#C084FC] shadow-[0_0_8px_#C084FC]" />
              <Layers className="w-3 h-3 opacity-85" />
            </>
          )}
          <span>PLATFORM: {platform || 'QUOTEX'}</span>
        </div>

        <button
          type="button"
          onClick={clearPlatform}
          aria-label="Switch trading platform"
          className="morph-btn platform-switch-btn group h-9 pl-3.5 pr-1.5 rounded-full inline-flex items-center gap-2 text-xs font-bold tracking-wide cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none"
        >
          <span className="morph-btn-label">Switch</span>
          <span className="morph-orb w-6 h-6" aria-hidden="true">
            <ArrowLeftRight className="morph-arrow w-3 h-3" />
          </span>
        </button>
      </div>

      {/* Card 1: User Greeting & Membership Card */}
      <section className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <UserAvatar name={user.name} avatarUrl={user.avatar_url} size="md" />

          <div className="min-w-0">
            <div className="text-xs text-[#B7AEDB] leading-tight">{getGreeting()}</div>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#F8F7FC] truncate leading-snug text-3d">
              {user.name}
            </h1>
            <p className="text-xs text-[#9D93C8] truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyId}
            title="Copy Account ID"
            aria-label="Copy Account ID"
            className="morph-btn morph-secondary w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
          >
            {copiedId ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4 text-[#E9D5FF]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab(isLifetime ? 'profile' : 'upgrade')}
            className={`morph-btn ${
              isLifetime ? 'morph-special text-emerald-200' : 'morph-explore text-white'
            } pl-3.5 pr-1.5 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-2`}
          >
            <span className="morph-btn-label">{isLifetime ? 'Lifetime' : 'Free Plan'}</span>
            <span className="morph-orb w-6 h-6" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>
        </div>
      </section>

      {/* Card 2: Central Showcase Card (Side Stats + 3D Market Core + Bottom Membership Bar) */}
      <section className="surface-card-highlight rounded-3xl p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 sm:gap-4 pt-1">
          {/* Left Side Metric Card */}
          <div className="surface-inset rounded-2xl px-2.5 py-4 text-center flex-1 min-w-0">
            <div className="font-mono-tabular text-lg sm:text-xl font-extrabold text-[#F8F7FC] truncate">
              {isLifetime ? '∞' : loading ? '—' : `${signalsUsed}/4`}
            </div>
            <div className="text-[11px] text-[#B7AEDB] mt-1 truncate">
              {isLifetime ? 'unlimited' : 'used today'}
            </div>
          </div>

          {/* Original 3D Purple & Silver Trading Core */}
          <TradingCore />

          {/* Right Side Metric Card */}
          <div className="surface-inset rounded-2xl px-2.5 py-4 text-center flex-1 min-w-0">
            <div
              className={`font-mono-tabular text-lg sm:text-xl font-extrabold truncate ${
                isLifetime
                  ? 'text-[#C084FC]'
                  : signalsRemaining === 0
                    ? 'text-red-400'
                    : 'text-[#F8F7FC]'
              }`}
            >
              {isLifetime ? 'Active' : loading ? '—' : `${signalsRemaining} left`}
            </div>
            <div className="text-[11px] text-[#B7AEDB] mt-1 truncate">
              {isLifetime ? 'permanent' : 'Dhaka reset'}
            </div>
          </div>
        </div>

        {/* Free Plan Daily Progress Indicator */}
        {!isLifetime && !loading && (
          <div className="grid grid-cols-4 gap-2 px-1" aria-label="Daily signal allowance meter">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className={`h-1.5 rounded-full transition-colors ${
                  slot < signalsUsed
                    ? signalsUsed >= 4
                      ? 'bg-red-500'
                      : isGoldvest
                        ? 'bg-gradient-to-r from-[#B45309] to-[#F59E0B]'
                        : 'bg-gradient-to-r from-[#9333EA] to-[#C084FC]'
                    : isGoldvest
                      ? 'bg-[#B45309]/20'
                      : 'bg-[#2A1D52]'
                }`}
              />
            ))}
          </div>
        )}

        {/* Bottom Inset Membership Strip inside Card 2 */}
        <div className="surface-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Crown className="w-4 h-4 text-[#EAB308] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-[#F8F7FC] truncate">
              {isLifetime ? 'Lifetime Premium' : 'Free Membership'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCurrentTab(isLifetime ? 'profile' : 'upgrade')}
            className="morph-btn morph-special pl-3.5 pr-1.5 py-1.5 rounded-full text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-2"
          >
            <span className="morph-btn-label text-emerald-300">
              {isLifetime ? 'Unlimited' : 'Upgrade'}
            </span>
            <span className="morph-orb w-6 h-6" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>
        </div>
      </section>

      {/* Primary Explore More Morph CTA directly below Card 2 */}
      <button
        type="button"
        onClick={() => setCurrentTab('live')}
        className="morph-btn morph-explore w-full rounded-full py-2.5 pl-6 pr-2.5 flex items-center justify-between gap-3 font-display text-base font-bold cursor-pointer"
      >
        <span className="morph-btn-label inline-flex items-center gap-2.5">
          <Zap className={`w-5 h-5 ${isGoldvest ? 'text-[#FACC15]' : 'text-[#F472B6]'}`} />
          <span>Get Live Signal</span>
        </span>
        <span className="morph-orb w-10 h-10" aria-hidden="true">
          <ArrowRight className="morph-arrow w-5 h-5 text-white" />
        </span>
      </button>

      {/* 2-Column Bottom Feature Shortcut Row */}
      <div className="grid grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => setCurrentTab('future')}
          className="morph-btn morph-explore rounded-2xl p-3.5 flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="morph-btn-label flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
                  isGoldvest
                    ? 'bg-[#78350F]/85 border border-[#FEF08A]/45 text-[#FEF08A]'
                    : 'bg-[#181033]/90 border border-purple-200/25 text-[#F472B6]'
                }`}
              >
                <Calendar className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-bold text-[#F8F7FC] text-3d truncate">
                  Future Signal
                </div>
                <div className={`text-[10px] truncate ${isGoldvest ? 'text-[#FDE68A]' : 'text-[#C4B5FD]'}`}>
                  Schedule &amp; pairs
                </div>
              </div>
            </div>
            <span className="morph-orb w-6 h-6 shrink-0" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('profile')}
            className="morph-btn morph-explore rounded-2xl p-3.5 flex items-center justify-between gap-2 text-left cursor-pointer group"
          >
            <div className="morph-btn-label flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
                  isGoldvest
                    ? 'bg-[#78350F]/85 border border-[#FEF08A]/45 text-[#FEF08A]'
                    : 'bg-[#181033]/90 border border-purple-200/25 text-[#F472B6]'
                }`}
              >
                <UserIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-bold text-[#F8F7FC] text-3d truncate">
                  Profile
                </div>
                <div className={`text-[10px] truncate ${isGoldvest ? 'text-[#FDE68A]' : 'text-[#C4B5FD]'}`}>
                  Account &amp; status
                </div>
              </div>
            </div>
            <span className="morph-orb w-6 h-6 shrink-0" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>
        </div>

        {/* Discreet Morphing Admin Panel & Signal History Stack at the very bottom */}
        <div className="pt-4 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-[186px] justify-between morph-btn morph-secondary pl-4 pr-1.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-2.5 cursor-pointer text-[#E9D5FF]"
          >
            <span className="morph-btn-label inline-flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[#E879F9]" />
              <span>Admin Panel</span>
            </span>
            <span className="morph-orb w-6 h-6 shrink-0" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('history')}
            className="w-[186px] justify-between morph-btn morph-secondary pl-4 pr-1.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-2.5 cursor-pointer text-[#E9D5FF]"
          >
            <span className="morph-btn-label inline-flex items-center gap-2">
              <History className="w-3.5 h-3.5 shrink-0 text-[#E879F9]" />
              <span>Signal History</span>
            </span>
            <span className="morph-orb w-6 h-6 shrink-0" aria-hidden="true">
              <ArrowRight className="morph-arrow w-3 h-3 text-white" />
            </span>
          </button>

        <DigitalCollectionSection user={user} />

        <ThemeSwitcher />
      </div>
    </div>
  );
};
