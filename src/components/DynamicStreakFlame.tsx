import React, { useId } from 'react';

export interface FireStageConfig {
  stage: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  sizePx: number;
  outerDark: string;
  outerRed: string;
  midRed: string;
  innerBright: string;
  coreHighlight: string;
  glowColor: string;
  glowOpacity: number;
  swaySpeedSec: number;
  emberCount: number;
}

/**
 * Computes progressive Red Fire visual stage strictly from verified consecutive login days.
 * Resets automatically if consecutive days drop back down.
 */
export function getFireStageConfig(consecutiveDays: number): FireStageConfig {
  const days = Math.max(1, consecutiveDays);

  if (days >= 100) {
    // 100+ days: Large legendary dark-crimson inferno with exclusive radiant crown glow
    return {
      stage: 7,
      sizePx: 44,
      outerDark: '#450a0a',
      outerRed: '#991b1b',
      midRed: '#dc2626',
      innerBright: '#fb923c',
      coreHighlight: '#fffbeb',
      glowColor: 'rgba(220, 38, 38, 0.78)',
      glowOpacity: 0.95,
      swaySpeedSec: 1.45,
      emberCount: 4,
    };
  }
  if (days >= 60) {
    // 60–99 days: Intense dark-red flame with strong glowing crimson edges
    return {
      stage: 6,
      sizePx: 40,
      outerDark: '#450a0a',
      outerRed: '#b91c1c',
      midRed: '#e11d48',
      innerBright: '#f97316',
      coreHighlight: '#fef3c7',
      glowColor: 'rgba(185, 28, 28, 0.72)',
      glowOpacity: 0.86,
      swaySpeedSec: 1.55,
      emberCount: 3,
    };
  }
  if (days >= 30) {
    // 30–59 days: Large premium red fire with multiple roaring layers
    return {
      stage: 5,
      sizePx: 37,
      outerDark: '#7f1d1d',
      outerRed: '#dc2626',
      midRed: '#f43f5e',
      innerBright: '#fb923c',
      coreHighlight: '#fef08a',
      glowColor: 'rgba(220, 38, 38, 0.62)',
      glowOpacity: 0.76,
      swaySpeedSec: 1.65,
      emberCount: 2,
    };
  }
  if (days >= 14) {
    // 14–29 days: Powerful crimson flame with brighter highlights
    return {
      stage: 4,
      sizePx: 34,
      outerDark: '#7f1d1d',
      outerRed: '#dc2626',
      midRed: '#ef4444',
      innerBright: '#fb923c',
      coreHighlight: '#fed7aa',
      glowColor: 'rgba(239, 68, 68, 0.54)',
      glowOpacity: 0.65,
      swaySpeedSec: 1.75,
      emberCount: 1,
    };
  }
  if (days >= 7) {
    // 7–13 days: Larger deep-red flame with layered fire effects
    return {
      stage: 3,
      sizePx: 31,
      outerDark: '#991b1b',
      outerRed: '#dc2626',
      midRed: '#ef4444',
      innerBright: '#f97316',
      coreHighlight: '#fecaca',
      glowColor: 'rgba(220, 38, 38, 0.44)',
      glowOpacity: 0.54,
      swaySpeedSec: 1.9,
      emberCount: 0,
    };
  }
  if (days >= 3) {
    // 3–6 days: Brighter red flame with subtle glow
    return {
      stage: 2,
      sizePx: 27,
      outerDark: '#b91c1c',
      outerRed: '#ef4444',
      midRed: '#f87171',
      innerBright: '#fb923c',
      coreHighlight: '#fecaca',
      glowColor: 'rgba(239, 68, 68, 0.36)',
      glowOpacity: 0.42,
      swaySpeedSec: 2.1,
      emberCount: 0,
    };
  }

  // 1–2 days: Small, soft red starter flame
  return {
    stage: 1,
    sizePx: 23,
    outerDark: '#b91c1c',
    outerRed: '#ef4444',
    midRed: '#f87171',
    innerBright: '#fca5a5',
    coreHighlight: '#fee2e2',
    glowColor: 'rgba(239, 68, 68, 0.25)',
    glowOpacity: 0.3,
    swaySpeedSec: 2.4,
    emberCount: 0,
  };
}

interface DynamicStreakFlameProps {
  consecutiveDays: number;
}

const EMBER_LAYOUT = [
  { left: '26%', delay: '0s', tx: '-5px' },
  { left: '70%', delay: '0.55s', tx: '6px' },
  { left: '42%', delay: '1.05s', tx: '-3px' },
  { left: '58%', delay: '1.45s', tx: '5px' },
];

/**
 * 60 FPS GPU-animated evolving Red Fire indicator driven by current consecutive login days.
 * Scales visually inside a fixed-height compact dashboard slot without enlarging the parent card.
 */
export const DynamicStreakFlame: React.FC<DynamicStreakFlameProps> = ({ consecutiveDays }) => {
  const uid = useId().replace(/:/g, '');
  const cfg = getFireStageConfig(consecutiveDays);
  const animVars = { '--fire-dur': `${cfg.swaySpeedSec}s` } as React.CSSProperties;

  return (
    <div
      className="relative w-11 h-10 flex items-end justify-center shrink-0 overflow-visible select-none"
      aria-hidden="true"
    >
      {/* Subtle Crimson Hearth Glow Pad (scales in radius/intensity by stage, zero blur-filter cost) */}
      <div
        className="b26-fire-aura"
        style={{
          width: `${Math.round(cfg.sizePx * 1.45)}px`,
          height: `${Math.round(cfg.sizePx * 1.45)}px`,
          opacity: cfg.glowOpacity,
          background: `radial-gradient(circle, ${cfg.glowColor} 0%, rgba(153,27,27,0.22) 48%, transparent 72%)`,
          ...animVars,
        }}
      />

      {/* Exclusive Stage 7 Legendary Crimson Ring Rim */}
      {cfg.stage === 7 && (
        <div
          className="b26-fire-legendary-ring"
          style={{
            width: '46px',
            height: '46px',
            background:
              'conic-gradient(from 0deg, transparent 0deg, rgba(248,113,113,0.55) 45deg, transparent 115deg, rgba(251,146,60,0.45) 215deg, transparent 310deg)',
            maskImage: 'radial-gradient(circle, transparent 54%, black 63%, transparent 73%)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 54%, black 63%, transparent 73%)',
          }}
        />
      )}

      {/* Grounded Dark Ember Base Shadow */}
      <div
        className="absolute bottom-0.5 rounded-full pointer-events-none"
        style={{
          width: `${Math.round(cfg.sizePx * 0.72)}px`,
          height: '5px',
          background: 'radial-gradient(ellipse at center, rgba(127,29,29,0.85) 0%, transparent 75%)',
        }}
      />

      {/* Sculpted Multi-Layered Evolving Red Fire SVG */}
      <div
        className="relative z-10 flex items-end justify-center transition-[width,height] duration-300"
        style={{
          width: `${cfg.sizePx}px`,
          height: `${cfg.sizePx}px`,
          ...animVars,
        }}
      >
        <svg
          viewBox="0 0 64 76"
          className="w-full h-full overflow-visible"
          style={{
            filter: `drop-shadow(0 0 ${2 + cfg.stage}px ${cfg.glowColor})`,
          }}
        >
          <defs>
            <linearGradient id={`${uid}-outer`} x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor={cfg.outerDark} />
              <stop offset="52%" stopColor={cfg.outerRed} />
              <stop offset="100%" stopColor={cfg.midRed} />
            </linearGradient>

            <linearGradient id={`${uid}-mid`} x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor={cfg.outerRed} />
              <stop offset="55%" stopColor={cfg.midRed} />
              <stop offset="100%" stopColor={cfg.innerBright} />
            </linearGradient>

            <radialGradient id={`${uid}-core`} cx="50%" cy="68%" r="55%">
              <stop offset="0%" stopColor={cfg.coreHighlight} />
              <stop offset="55%" stopColor={cfg.innerBright} />
              <stop offset="100%" stopColor={cfg.outerRed} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Back Wing Tongues (Stage 3+ layered depth) */}
          {cfg.stage >= 3 && (
            <g className="b26-fire-wing">
              <path
                d="M17 65 C6 55 5 39 14 27 C14 36 18 41 24 44 C19 52 20 60 24 67 Z"
                fill={cfg.outerDark}
                opacity="0.92"
              />
              <path
                d="M47 65 C58 55 59 39 50 27 C50 36 46 41 40 44 C45 52 44 60 40 67 Z"
                fill={cfg.outerDark}
                opacity="0.92"
              />
            </g>
          )}

          {/* Extra Crowned Side Spires (Stage 5+ roaring multi-tier silhouette) */}
          {cfg.stage >= 5 && (
            <g className="b26-fire-spire">
              <path
                d="M15 58 C4 42 8 24 20 13 C17 24 21 31 27 36 C21 44 20 53 23 62 Z"
                fill={`url(#${uid}-outer)`}
                opacity="0.88"
              />
              <path
                d="M49 58 C60 42 56 24 44 13 C47 24 43 31 37 36 C43 44 44 53 41 62 Z"
                fill={`url(#${uid}-outer)`}
                opacity="0.88"
              />
            </g>
          )}

          {/* Outer Dark-Red Silhouette Layer */}
          <g className="b26-fire-outer">
            <path
              d={
                cfg.stage <= 2
                  ? 'M32 10 C39 22 50 32 50 48 C50 61 42 70 32 70 C22 70 14 61 14 48 C14 34 23 25 27 16 C29 21 31 18 32 10 Z'
                  : 'M32 3 C40 16 53 27 54 45 C55 61 45 72 32 72 C19 72 9 61 10 45 C11 31 21 22 25 11 C28 17 31 14 32 3 Z'
              }
              fill={`url(#${uid}-outer)`}
              stroke={cfg.stage >= 6 ? 'rgba(252, 165, 165, 0.55)' : 'rgba(248, 113, 113, 0.28)'}
              strokeWidth={cfg.stage >= 6 ? '1.3' : '0.8'}
            />
          </g>

          {/* Mid Scarlet Flame Body */}
          <g className="b26-fire-mid">
            <path
              d="M32 19 C38 29 46 37 46 50 C46 61 40 68 32 68 C24 68 18 61 18 50 C18 38 25 31 28 23 C30 27 31 24 32 19 Z"
              fill={`url(#${uid}-mid)`}
            />
          </g>

          {/* Bright Inner Orange-Red Core Spear */}
          <g className="b26-fire-inner">
            <path
              d="M32 31 C36 39 41 44 41 53 C41 61 37 66 32 66 C27 66 23 61 23 53 C23 45 27 40 30 34 C31 37 32 35 32 31 Z"
              fill={`url(#${uid}-core)`}
            />
            {cfg.stage >= 4 && (
              <ellipse
                cx="32"
                cy="57"
                rx={cfg.stage >= 6 ? '5.2' : '4'}
                ry={cfg.stage >= 6 ? '8' : '6.2'}
                fill={cfg.coreHighlight}
                opacity={cfg.stage >= 6 ? '0.92' : '0.78'}
              />
            )}
          </g>
        </svg>
      </div>

      {/* Controlled Floating Red/Orange Embers (Stage 4+ only, max 4 tiny GPU motes) */}
      {cfg.emberCount > 0 &&
        EMBER_LAYOUT.slice(0, cfg.emberCount).map((ember, idx) => (
          <span
            key={idx}
            className="b26-fire-ember"
            style={
              {
                left: ember.left,
                animationDelay: ember.delay,
                background:
                  idx % 2 === 0
                    ? 'radial-gradient(circle, #fef3c7 0%, #fb923c 55%, #dc2626 100%)'
                    : 'radial-gradient(circle, #fecaca 0%, #ef4444 65%, transparent 100%)',
                '--ember-tx': ember.tx,
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
};
