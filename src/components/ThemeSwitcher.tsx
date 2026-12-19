import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sparkles, Sun } from 'lucide-react';
import { ThemeMode } from '../types';
import { useTheme } from '../context/ThemeContext';
import { usePlatform } from '../context/PlatformContext';

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'default', label: 'Default', icon: Sparkles },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

const SPARKLE_OFFSETS = [
  { sx: '-18px', sy: '-14px', size: 4 },
  { sx: '16px', sy: '-15px', size: 3.5 },
  { sx: '-24px', sy: '4px', size: 3 },
  { sx: '22px', sy: '6px', size: 4 },
  { sx: '-6px', sy: '-20px', size: 3 },
  { sx: '8px', sy: '18px', size: 3 },
];

export const ThemeSwitcher: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { isGoldvest } = usePlatform();
  const [burstKey, setBurstKey] = useState<number>(0);
  const timerRef = useRef<number | null>(null);

  const activeIndex = Math.max(
    0,
    THEME_OPTIONS.findIndex((option) => option.id === theme)
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSelect = (mode: ThemeMode) => {
    if (mode === theme) return;
    setTheme(mode);
    setBurstKey((prev) => prev + 1);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setBurstKey(0);
    }, 620);
  };

  return (
    <div className="flex flex-col items-center gap-1.5 pt-0.5">
      <div
        role="radiogroup"
        aria-label="Theme Switcher"
        className="theme-switcher-track w-[264px] h-[42px] select-none"
      >
        {/* Sliding Glowing Pill Thumb Inspired by Reference Switch Video */}
        <div
          aria-hidden="true"
          data-mode={theme}
          className="theme-switcher-thumb flex items-center justify-center overflow-visible"
          style={{
            transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
          }}
        >
          {/* Specular Top Edge Reflection */}
          <span
            className="absolute inset-x-2 top-[2px] h-[6px] rounded-full opacity-55 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, transparent 100%)',
            }}
          />

          {/* Dynamic Particle Sparkle Burst When Switching Modes */}
          {burstKey > 0 &&
            SPARKLE_OFFSETS.map((spark, idx) => (
              <span
                key={`${burstKey}-${idx}`}
                className="theme-sparkle-particle rounded-full"
                style={
                  {
                    width: `${spark.size}px`,
                    height: `${spark.size}px`,
                    '--sx': spark.sx,
                    '--sy': spark.sy,
                    backgroundColor:
                      theme === 'light' || isGoldvest
                        ? '#f59e0b'
                        : theme === 'dark'
                          ? '#93c5fd'
                          : '#f0abfc',
                    boxShadow:
                      theme === 'light' || isGoldvest
                        ? '0 0 8px rgba(251, 191, 36, 0.95)'
                        : theme === 'dark'
                          ? '0 0 8px rgba(147, 197, 253, 0.95)'
                          : '0 0 8px rgba(232, 121, 249, 0.95)',
                  } as React.CSSProperties
                }
              />
            ))}
        </div>

        {/* Three Selectable Mode Options: Default, Light, Dark */}
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isActive = theme === option.id;
          const activeColorClass =
            option.id === 'light'
              ? 'text-slate-900'
              : 'text-white';
          const idleColorClass = isGoldvest
            ? theme === 'dark'
              ? 'text-[#FDE68A] hover:text-white'
              : 'text-[#5C3406] hover:text-[#2A1602]'
            : theme === 'light'
              ? 'text-slate-600 hover:text-slate-900'
              : theme === 'dark'
                ? 'text-zinc-400 hover:text-white'
                : 'text-[#C4B5FD] hover:text-white';

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => handleSelect(option.id)}
              className={`relative z-[2] h-full rounded-full flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-tight cursor-pointer focus-visible:outline-none transition-all duration-200 ${
                isActive ? activeColorClass : idleColorClass
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 ${
                  isActive
                    ? option.id === 'light'
                      ? 'text-amber-600 scale-110'
                      : option.id === 'dark'
                        ? 'text-sky-300 scale-110'
                        : 'text-fuchsia-200 scale-110'
                    : 'scale-95 opacity-80'
                }`}
              />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
