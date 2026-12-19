import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CalendarDays,
  Trophy,
  HelpCircle,
  ShieldCheck,
  Flame,
  Gift,
  Award,
  Activity,
  Crown,
  ChevronRight,
  X,
} from 'lucide-react';
import { UserProfile } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { GOLDVEST_LOGO_SRC } from './Logo';

interface ExclusiveSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  currentTab?: string;
  setCurrentTab: (tab: string) => void;
}

interface SidebarFeatureItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const SIDEBAR_FEATURES: SidebarFeatureItem[] = [
  { id: 'daily-streak', label: 'Daily Login Streak', icon: Flame },
  { id: 'mystery-box', label: 'Daily Mystery Box', icon: Gift },
  { id: 'badge-collection', label: 'Badge Collection', icon: Award },
  { id: 'community-feed', label: 'Community Feed', icon: Activity },
  { id: 'leaderboard', label: 'Daily Leaderboard', icon: Crown },
  { id: 'calculator', label: 'Trading Calculator', icon: Calculator },
  { id: 'calendar', label: 'Economic Calendar', icon: CalendarDays },
  { id: 'rewards', label: 'My Rewards', icon: Trophy },
  { id: 'support', label: 'Help & Support', icon: HelpCircle },
  { id: 'security', label: 'Security Center', icon: ShieldCheck },
];

const ROW_STRIDE_PX = 56; // 48px row height + 8px vertical gap

export const ExclusiveSidebar: React.FC<ExclusiveSidebarProps> = ({
  isOpen,
  onClose,
  currentTab = 'dashboard',
  setCurrentTab,
}) => {
  const { isGoldvest } = usePlatform();
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [visualVisible, setVisualVisible] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string>(
    SIDEBAR_FEATURES.some((f) => f.id === currentTab) ? currentTab : 'daily-streak'
  );

  const closeTimerRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setHighlightedId(
        SIDEBAR_FEATURES.some((f) => f.id === currentTab) ? currentTab : 'daily-streak'
      );
    }
  }, [isOpen, currentTab]);

  useEffect(() => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);

    if (isOpen) {
      setShouldRender(true);
      setVisualVisible(false);
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setVisualVisible(true);
        });
      });
      return () => cancelAnimationFrame(raf);
    } else if (shouldRender) {
      setVisualVisible(false);
      closeTimerRef.current = window.setTimeout(() => {
        setShouldRender(false);
      }, 240);
    }
  }, [isOpen, shouldRender]);

  useEffect(() => {
    if (shouldRender) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shouldRender, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    };
  }, []);

  const activeIndex = useMemo(() => {
    const idx = SIDEBAR_FEATURES.findIndex((item) => item.id === highlightedId);
    return idx >= 0 ? idx : 0;
  }, [highlightedId]);

  const handleSelectFeature = (id: string) => {
    setHighlightedId(id);
    if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(() => {
      setCurrentTab(id);
      onClose();
    }, 95);
  };

  if (!shouldRender) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden flex items-center justify-end p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Sidebar Navigation"
    >
      {/* Immersive Glass Backdrop */}
      <div
        className={`glass-sidebar-backdrop absolute inset-0 transition-opacity duration-300 ${
          visualVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* PREMIUM TRANSPARENT GLASS SIDEBAR HUB */}
      <aside
        className={`glass-sidebar-capsule relative z-10 w-[264px] sm:w-[292px] max-w-[calc(100vw-20px)] max-h-[calc(100dvh-24px)] rounded-[32px] p-4 sm:p-5 flex flex-col gap-3 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl transition-all duration-300 ease-out ${
          visualVisible
            ? 'opacity-100 translate-x-0 scale-100'
            : 'opacity-0 translate-x-8 scale-[0.95]'
        }`}
      >
        {/* Top Glass Specular Reflection & Title Header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-16 rounded-t-[28px] opacity-75"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.04) 70%, transparent 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {isGoldvest && (
              <img
                src={GOLDVEST_LOGO_SRC}
                alt="B26 GOLDVEST"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-6 h-6 object-contain shrink-0 pointer-events-none"
              />
            )}
            <span className="font-display font-extrabold text-xs sm:text-sm tracking-wider uppercase opacity-85 truncate">
              {isGoldvest ? 'GOLDVEST Hub' : 'Quick Hub'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sidebar"
            title="Close"
            className="glass-sidebar-icon-well w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Exclusive Features List with Sliding Transparent Frosted Highlight */}
        <nav
          aria-label="Exclusive Trading Features"
          className="relative z-10 pt-0.5 overflow-y-auto overscroll-contain pr-0.5 max-h-[calc(100dvh-118px)]"
        >
          <div className="relative flex flex-col gap-2">
            {/* Animated Translucent Glass Highlight Pill */}
            <div
              aria-hidden="true"
              className="glass-sidebar-active-pill absolute left-0 right-0 h-[48px] rounded-2xl pointer-events-none transition-transform duration-200 ease-out"
              style={{
                transform: `translate3d(0, ${(activeIndex * ROW_STRIDE_PX).toFixed(1)}px, 0)`,
              }}
            />

            {SIDEBAR_FEATURES.map((item) => {
              const Icon = item.icon;
              const isSelected = highlightedId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setHighlightedId(item.id)}
                  onFocus={() => setHighlightedId(item.id)}
                  onClick={() => handleSelectFeature(item.id)}
                  className="relative z-10 h-[48px] shrink-0 px-3 rounded-2xl flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.97]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                        isSelected
                          ? 'glass-sidebar-icon-well-active shadow-sm'
                          : 'glass-sidebar-icon-well'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className={`glass-sidebar-item-text font-display text-[13px] sm:text-sm truncate ${
                        isSelected ? 'font-bold' : 'font-medium opacity-90'
                      }`}
                    >
                      {item.label}
                    </span>
                  </span>

                  <ChevronRight
                    className={`glass-sidebar-subtext w-4 h-4 shrink-0 transition-all duration-200 ${
                      isSelected ? 'opacity-95 translate-x-0' : 'opacity-40 -translate-x-0.5'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </nav>
      </aside>
    </div>
  );
};
