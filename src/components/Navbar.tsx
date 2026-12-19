import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Logo } from './Logo';
import { UserAvatar } from './UserAvatar';
import {
  Home,
  Zap,
  Calendar,
  User,
  Crown,
  SlidersHorizontal,
} from 'lucide-react';
import { UserProfile } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { GoldvestCameraNav } from './GoldvestCameraNav';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  user: UserProfile;
  onOpenSidebar: () => void;
}

const NAV_ITEMS = [
  { id: 'dashboard', mobileLabel: 'Dashboard', desktopLabel: 'Dashboard', icon: Home },
  { id: 'live', mobileLabel: 'Live', desktopLabel: 'Live Signal', icon: Zap },
  { id: 'future', mobileLabel: 'Future', desktopLabel: 'Future Signal', icon: Calendar },
  { id: 'profile', mobileLabel: 'Profile', desktopLabel: 'Profile', icon: User },
  { id: 'upgrade', mobileLabel: 'Upgrade', desktopLabel: 'Upgrade', icon: Crown },
] as const;

const BAR_HEIGHT = 60;
const PAD_TOP = 18;
const TOTAL_HEIGHT = PAD_TOP + BAR_HEIGHT; // 78px
const CAPSULE_RADIUS = BAR_HEIGHT / 2; // 30px
const GRID_PAD_X = 24;

function getTabCenterX(index: number, width: number): number {
  const innerWidth = Math.max(120, width - GRID_PAD_X * 2);
  const colWidth = innerWidth / NAV_ITEMS.length;
  return GRID_PAD_X + (index + 0.5) * colWidth;
}

function buildMorphNavPath(width: number, cx: number): string {
  const w = Math.max(240, width);
  const y0 = PAD_TOP;
  const y1 = TOTAL_HEIGHT;
  const yPeak = 2;
  const r = CAPSULE_RADIUS;

  const bw = Math.min(31, Math.max(20, (w - 2 * r) / 9));
  const clampedCx = Math.max(r + 12, Math.min(w - r - 12, cx));
  const leftStart = Math.max(r, clampedCx - bw);
  const rightEnd = Math.min(w - r, clampedCx + bw);
  const leftSpan = clampedCx - leftStart;
  const rightSpan = rightEnd - clampedCx;

  return [
    `M ${r} ${y0}`,
    `L ${leftStart.toFixed(2)} ${y0}`,
    `C ${(leftStart + leftSpan * 0.46).toFixed(2)} ${y0}, ${(clampedCx - leftSpan * 0.44).toFixed(2)} ${yPeak}, ${clampedCx.toFixed(2)} ${yPeak}`,
    `C ${(clampedCx + rightSpan * 0.44).toFixed(2)} ${yPeak}, ${(rightEnd - rightSpan * 0.46).toFixed(2)} ${y0}, ${rightEnd.toFixed(2)} ${y0}`,
    `L ${(w - r).toFixed(2)} ${y0}`,
    `A ${r} ${r} 0 0 1 ${(w - r).toFixed(2)} ${y1}`,
    `L ${r} ${y1}`,
    `A ${r} ${r} 0 0 1 ${r} ${y0}`,
    'Z',
  ].join(' ');
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  user,
  onOpenSidebar,
}) => {
  const isPremium = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const { isGoldvest } = usePlatform();

  const activeIndex = useMemo(() => {
    const idx = NAV_ITEMS.findIndex((item) => item.id === currentTab);
    return idx >= 0 ? idx : 0;
  }, [currentTab]);

  const navRef = useRef<HTMLElement | null>(null);
  const glassRef = useRef<HTMLDivElement | null>(null);
  const borderPathRef = useRef<SVGPathElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);

  const [barWidth, setBarWidth] = useState<number>(360);
  const [isShifting, setIsShifting] = useState<boolean>(false);

  const springRef = useRef<{
    x: number;
    v: number;
    target: number;
    rafId: number;
    initialized: boolean;
  }>({
    x: getTabCenterX(activeIndex, 360),
    v: 0,
    target: getTabCenterX(activeIndex, 360),
    rafId: 0,
    initialized: false,
  });

  // Helper to apply exact organic silhouette, rim stroke, pink highlight, and bottom dot synchronously
  const paintMorphFrame = (width: number, cx: number) => {
    const d = buildMorphNavPath(width, cx);
    if (glassRef.current) {
      glassRef.current.style.clipPath = `path('${d}')`;
    }
    if (borderPathRef.current) {
      borderPathRef.current.setAttribute('d', d);
    }
    if (glowRef.current) {
      glowRef.current.style.transform = `translate3d(${(cx - 28).toFixed(2)}px, 0, 0)`;
    }
    if (dotRef.current) {
      dotRef.current.style.transform = `translate3d(${cx.toFixed(2)}px, 0, 0)`;
    }
  };

  // Measure nav width responsively for Android mobile, tablet, and desktop
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;

    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setBarWidth(rect.width);
      }
    };

    updateWidth();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateWidth) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
    };
  }, []);

  // Fluid 60fps damped-spring glide whenever activeIndex or barWidth changes
  useEffect(() => {
    const targetX = getTabCenterX(activeIndex, barWidth);
    const state = springRef.current;
    state.target = targetX;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!state.initialized || reducedMotion) {
      state.x = targetX;
      state.v = 0;
      state.initialized = true;
      paintMorphFrame(barWidth, targetX);
      setIsShifting(false);
      return;
    }

    // Re-sync smoothly if barWidth changed significantly while idle
    if (Math.abs(state.x - targetX) < 0.25 && Math.abs(state.v) < 0.25) {
      state.x = targetX;
      state.v = 0;
      paintMorphFrame(barWidth, targetX);
      return;
    }

    setIsShifting(true);
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Natural liquid spring physics (smooth overshoot & settle)
      const stiffness = 310;
      const damping = 24;
      const force = -stiffness * (state.x - state.target) - damping * state.v;
      state.v += force * dt;
      state.x += state.v * dt;

      paintMorphFrame(barWidth, state.x);

      if (Math.abs(state.x - state.target) < 0.2 && Math.abs(state.v) < 0.6) {
        state.x = state.target;
        state.v = 0;
        paintMorphFrame(barWidth, state.target);
        state.rafId = 0;
        setIsShifting(false);
        return;
      }

      state.rafId = requestAnimationFrame(step);
    };

    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = requestAnimationFrame(step);

    return () => {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    };
  }, [activeIndex, barWidth]);

  if (isGoldvest) {
    return (
      <>
        {/* GOLDVEST Mobile Top Bar */}
        <header className="app-top-header md:hidden sticky top-0 z-40 px-4 h-[58px] flex items-center justify-between transition-colors duration-300">
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            aria-label="Go to Dashboard"
            className="p-0.5 cursor-pointer shrink-0 flex items-center justify-center"
          >
            <Logo size="sm" showWordmark={false} />
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="goldvest-pill-dark px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#B45309] via-[#92400E] to-[#78350F] border border-[#FEF08A]/65 shadow-[0_6px_16px_rgba(146,64,14,0.28)] font-display font-extrabold text-[14px] tracking-wide text-[#FFFBEB] cursor-pointer whitespace-nowrap"
          >
            B26 <span className="text-[#FDE047]">GOLDVEST</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open Exclusive Sidebar Hub"
              className="morph-btn morph-secondary w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('upgrade')}
              aria-label="Upgrade Membership"
              className={`morph-btn morph-special w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                isPremium ? 'text-[#FDE047]' : 'text-[#6EE7B7]'
              }`}
            >
              <Crown className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* GOLDVEST Desktop Top Bar */}
        <header className="app-top-header hidden md:block sticky top-0 z-40 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 h-[64px] flex items-center justify-between gap-6">
            <button
              type="button"
              onClick={() => setCurrentTab('dashboard')}
              className="morph-btn morph-secondary px-3 py-1.5 rounded-full cursor-pointer focus-visible:outline-none"
            >
              <Logo size="md" />
            </button>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenSidebar}
                aria-label="Open Exclusive Sidebar Hub"
                className="morph-btn morph-secondary w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentTab('upgrade')}
                aria-label="Upgrade"
                className={`morph-btn morph-special w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  isPremium ? 'text-[#FDE047]' : 'text-[#6EE7B7]'
                }`}
              >
                <Crown className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentTab('profile')}
                aria-label="Open Profile"
                className="morph-btn morph-explore p-0.5 rounded-full cursor-pointer"
              >
                <UserAvatar name={user.name} avatarUrl={user.avatar_url} size="sm" />
              </button>
            </div>
          </div>
        </header>

        {/* GOLDVEST EXCLUSIVE: Realistic 3D Physical Camera Navigation Bar */}
        <GoldvestCameraNav
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          onOpenSidebar={onOpenSidebar}
          isPremium={isPremium}
        />
      </>
    );
  }

  return (
    <>
      {/* Mobile Top Brand Header */}
      <header className="app-top-header md:hidden sticky top-0 z-40 bg-[#1B1139]/92 backdrop-blur-md border-b border-purple-200/15 px-4 h-[58px] flex items-center justify-between shadow-[0_6px_18px_rgba(9,4,22,0.45)] transition-colors duration-300">
        <button
          type="button"
          onClick={() => setCurrentTab('dashboard')}
          aria-label="Go to Dashboard"
          className="morph-btn morph-explore p-1 rounded-xl cursor-pointer shrink-0"
        >
          <Logo size="sm" showWordmark={false} />
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('dashboard')}
          className="morph-btn morph-secondary font-display font-extrabold text-[16px] tracking-tight text-[#F8F7FC] text-3d cursor-pointer whitespace-nowrap px-3.5 py-1 rounded-full"
        >
          <span className="morph-btn-label">
            B26 <span className="text-[#E879F9]">BOMBER</span>
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open Exclusive Sidebar Hub"
            className="morph-btn morph-special w-9 h-9 rounded-full flex items-center justify-center cursor-pointer text-pink-300 border border-pink-400/40 shadow-[0_0_15px_rgba(232,121,249,0.35)]"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('upgrade')}
            aria-label="Upgrade Membership"
            className={`morph-btn morph-special w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
              isPremium ? 'text-amber-300' : 'text-[#4ADE80]'
            }`}
          >
            <Crown className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Desktop Top Brand Strip */}
      <header className="app-top-header hidden md:block sticky top-0 z-40 bg-[#1B1139]/90 backdrop-blur-md border-b border-purple-200/15 shadow-[0_8px_22px_rgba(9,4,22,0.45)] transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-6 h-[64px] flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="morph-btn morph-secondary px-3 py-1.5 rounded-full cursor-pointer focus-visible:outline-none"
          >
            <Logo size="md" />
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open Exclusive Sidebar Hub"
              className="morph-btn morph-special w-10 h-10 rounded-full flex items-center justify-center cursor-pointer text-pink-300 border border-pink-400/40 shadow-[0_0_18px_rgba(232,121,249,0.35)]"
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('upgrade')}
              aria-label="Upgrade"
              className={`morph-btn morph-special w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                isPremium ? 'text-amber-300' : 'text-[#4ADE80]'
              }`}
            >
              <Crown className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentTab('profile')}
              aria-label="Open Profile"
              className="morph-btn morph-explore p-0.5 rounded-full flex items-center justify-center cursor-pointer"
            >
              <UserAvatar name={user.name} avatarUrl={user.avatar_url} size="sm" />
            </button>
          </div>
        </div>
      </header>

      {/* EXACT FLOATING MORPHING FROSTED CREAM-PINK GLASS NAVIGATION BAR */}
      <nav
        ref={navRef}
        aria-label="Primary Floating Navigation"
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[420px] md:max-w-[490px] select-none"
      >
        <div
          className="floating-morph-shadow relative w-full"
          style={{ height: `${TOTAL_HEIGHT}px` }}
        >
          {/* Unified Organic Morphing Frosted Glass Capsule */}
          <div
            ref={glassRef}
            data-shifting={isShifting ? 'true' : 'false'}
            className="floating-morph-glass absolute inset-0 pointer-events-none transition-[background] duration-300"
            style={{
              clipPath: `path('${buildMorphNavPath(barWidth, getTabCenterX(activeIndex, barWidth))}')`,
            }}
          >
            {/* Subtle top glass specular reflection */}
            <div
              className="floating-morph-specular absolute inset-x-0 top-0 h-10 opacity-75"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 60%, transparent 100%)',
              }}
            />

            {/* Soft Pink Glass Highlight Glow gliding inside the active raised bump */}
            <div
              ref={glowRef}
              className="floating-morph-bump-glow absolute top-[2px] left-0 w-[56px] h-[56px] rounded-full pointer-events-none will-change-transform"
              style={{
                transform: `translate3d(${(getTabCenterX(activeIndex, barWidth) - 28).toFixed(2)}px, 0, 0)`,
                background:
                  'radial-gradient(circle, rgba(244, 114, 182, 0.42) 0%, rgba(251, 182, 206, 0.28) 50%, transparent 74%)',
              }}
            />
          </div>

          {/* Crisp 1px Frosted Glass Rim Border tracing capsule + curved morph bump */}
          <svg
            width={barWidth}
            height={TOTAL_HEIGHT}
            viewBox={`0 0 ${barWidth} ${TOTAL_HEIGHT}`}
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            aria-hidden="true"
          >
            <path
              ref={borderPathRef}
              d={buildMorphNavPath(barWidth, getTabCenterX(activeIndex, barWidth))}
              fill="none"
              stroke="var(--nav-border, rgba(255, 255, 255, 0.72))"
              strokeWidth="1.25"
            />
          </svg>

          {/* 5 Interactive Navigation Destinations */}
          <div
            className="absolute inset-x-0 grid grid-cols-5 items-center"
            style={{
              top: `${PAD_TOP}px`,
              height: `${BAR_HEIGHT}px`,
              paddingLeft: `${GRID_PAD_X}px`,
              paddingRight: `${GRID_PAD_X}px`,
            }}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative flex flex-col items-center justify-end h-full pb-[11px] bg-transparent border-0 shadow-none cursor-pointer focus-visible:outline-none group"
                >
                  {/* Floating Icon Slot — smoothly rises into the morphed circular arch when active */}
                  <span
                    className={`floating-morph-icon flex items-center justify-center rounded-full ${
                      isActive
                        ? 'floating-morph-nav-icon-active -translate-y-[15px] scale-[1.14] w-9 h-9 bg-gradient-to-b from-white/70 to-rose-200/55 border border-white/85 shadow-[0_6px_14px_rgba(244,114,182,0.28)] text-[#1A1416]'
                        : 'floating-morph-nav-icon-idle translate-y-0 scale-100 w-7 h-7 text-[#2E2528]/85 group-hover:text-[#1A1416] group-hover:-translate-y-0.5'
                    }`}
                  >
                    <Icon
                      className="w-[18px] h-[18px]"
                      strokeWidth={isActive ? 2.15 : 1.75}
                    />
                  </span>

                  {/* Minimal Crisp Label aligned cleanly along the lower bar */}
                  <span
                    className={`text-[10px] sm:text-[11px] leading-none tracking-tight whitespace-nowrap mt-0.5 transition-colors duration-200 ${
                      isActive
                        ? 'floating-morph-nav-label-active font-bold text-[#171214]'
                        : 'floating-morph-nav-label-idle font-medium text-[#3A2F33]/85 group-hover:text-[#171214]'
                    }`}
                  >
                    <span className="md:hidden">{item.mobileLabel}</span>
                    <span className="hidden md:inline">{item.desktopLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sliding Active Indicator Dot smoothly tracking beneath the selected item */}
          <span
            ref={dotRef}
            aria-hidden="true"
            className="floating-morph-dot absolute bottom-[4px] left-0 w-[5px] h-[5px] -ml-[2.5px] rounded-full bg-[#181214] pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${getTabCenterX(activeIndex, barWidth).toFixed(2)}px, 0, 0)`,
            }}
          />
        </div>
      </nav>
    </>
  );
};
