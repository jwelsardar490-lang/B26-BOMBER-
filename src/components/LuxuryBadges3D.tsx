import React, { useId } from 'react';
import { AnyCollectibleBadgeId } from '../types';

export type BadgeEffectStyle =
  | 'silver'
  | 'crystal'
  | 'sapphire'
  | 'emerald'
  | 'gold'
  | 'platinum'
  | 'sovereign'
  | 'ruby'
  | 'diamond'
  | 'epic'
  | 'legendary'
  | 'cosmic'
  | 'mythic';

export type BadgeRarityTier = 'silver' | 'gold' | 'platinum' | 'diamond' | 'epic' | 'legendary';

export interface BadgeVisualConfig {
  auraColor: string;
  accentGlow: string;
  effectStyle: BadgeEffectStyle;
  rarityTier: BadgeRarityTier;
  rarityRing: string;
  rarityHighlight: string;
  plinthTint: string;
}

export const BADGE_VISUALS: Record<AnyCollectibleBadgeId, BadgeVisualConfig> = {
  free_first_signal: {
    auraColor: 'rgba(226, 232, 240, 0.44)',
    accentGlow: 'rgba(148, 163, 184, 0.34)',
    effectStyle: 'silver',
    rarityTier: 'silver',
    rarityRing: 'rgba(226, 232, 240, 0.62)',
    rarityHighlight: '#f8fafc',
    plinthTint: 'rgba(148, 163, 184, 0.28)',
  },
  free_signal_explorer: {
    auraColor: 'rgba(103, 232, 249, 0.48)',
    accentGlow: 'rgba(34, 211, 238, 0.36)',
    effectStyle: 'crystal',
    rarityTier: 'silver',
    rarityRing: 'rgba(165, 243, 252, 0.64)',
    rarityHighlight: '#cffafe',
    plinthTint: 'rgba(34, 211, 238, 0.28)',
  },
  free_otc_specialist: {
    auraColor: 'rgba(96, 165, 250, 0.52)',
    accentGlow: 'rgba(59, 130, 246, 0.38)',
    effectStyle: 'sapphire',
    rarityTier: 'silver',
    rarityRing: 'rgba(147, 197, 253, 0.64)',
    rarityHighlight: '#dbeafe',
    plinthTint: 'rgba(59, 130, 246, 0.28)',
  },
  free_accuracy_hunter: {
    auraColor: 'rgba(52, 211, 153, 0.52)',
    accentGlow: 'rgba(16, 185, 129, 0.38)',
    effectStyle: 'emerald',
    rarityTier: 'gold',
    rarityRing: 'rgba(253, 224, 71, 0.62)',
    rarityHighlight: '#fef08a',
    plinthTint: 'rgba(16, 185, 129, 0.28)',
  },
  free_market_analyst: {
    auraColor: 'rgba(250, 204, 21, 0.56)',
    accentGlow: 'rgba(217, 119, 6, 0.42)',
    effectStyle: 'gold',
    rarityTier: 'gold',
    rarityRing: 'rgba(253, 224, 71, 0.72)',
    rarityHighlight: '#fef08a',
    plinthTint: 'rgba(245, 158, 11, 0.3)',
  },
  free_dedicated_trader: {
    auraColor: 'rgba(226, 232, 240, 0.54)',
    accentGlow: 'rgba(186, 230, 253, 0.42)',
    effectStyle: 'platinum',
    rarityTier: 'platinum',
    rarityRing: 'rgba(224, 242, 254, 0.74)',
    rarityHighlight: '#e0f2fe',
    plinthTint: 'rgba(186, 230, 253, 0.28)',
  },
  prem_lifetime_sovereign: {
    auraColor: 'rgba(232, 121, 249, 0.56)',
    accentGlow: 'rgba(244, 114, 182, 0.44)',
    effectStyle: 'sovereign',
    rarityTier: 'platinum',
    rarityRing: 'rgba(249, 168, 212, 0.74)',
    rarityHighlight: '#fce7f3',
    plinthTint: 'rgba(217, 70, 239, 0.28)',
  },
  prem_multi_market: {
    auraColor: 'rgba(244, 63, 94, 0.56)',
    accentGlow: 'rgba(225, 29, 72, 0.44)',
    effectStyle: 'ruby',
    rarityTier: 'diamond',
    rarityRing: 'rgba(253, 164, 175, 0.76)',
    rarityHighlight: '#ffe4e6',
    plinthTint: 'rgba(244, 63, 94, 0.28)',
  },
  prem_future_architect: {
    auraColor: 'rgba(186, 230, 253, 0.64)',
    accentGlow: 'rgba(125, 211, 252, 0.5)',
    effectStyle: 'diamond',
    rarityTier: 'diamond',
    rarityRing: 'rgba(224, 242, 254, 0.86)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(125, 211, 252, 0.34)',
  },
  prem_precision_streak: {
    auraColor: 'rgba(251, 191, 36, 0.66)',
    accentGlow: 'rgba(245, 158, 11, 0.52)',
    effectStyle: 'legendary',
    rarityTier: 'legendary',
    rarityRing: 'rgba(253, 224, 71, 0.86)',
    rarityHighlight: '#fef9c3',
    plinthTint: 'rgba(245, 158, 11, 0.36)',
  },
  prem_elite_strategist: {
    auraColor: 'rgba(56, 189, 248, 0.6)',
    accentGlow: 'rgba(37, 99, 235, 0.46)',
    effectStyle: 'cosmic',
    rarityTier: 'diamond',
    rarityRing: 'rgba(147, 197, 253, 0.82)',
    rarityHighlight: '#e0f2fe',
    plinthTint: 'rgba(56, 189, 248, 0.32)',
  },
  prem_apex_legend: {
    auraColor: 'rgba(253, 224, 71, 0.72)',
    accentGlow: 'rgba(251, 191, 36, 0.58)',
    effectStyle: 'mythic',
    rarityTier: 'legendary',
    rarityRing: 'rgba(254, 240, 138, 0.92)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(250, 204, 21, 0.4)',
  },
  streak_3_ember: {
    auraColor: 'rgba(203, 213, 225, 0.48)',
    accentGlow: 'rgba(148, 163, 184, 0.36)',
    effectStyle: 'silver',
    rarityTier: 'silver',
    rarityRing: 'rgba(226, 232, 240, 0.66)',
    rarityHighlight: '#f8fafc',
    plinthTint: 'rgba(148, 163, 184, 0.3)',
  },
  streak_7_flame: {
    auraColor: 'rgba(250, 204, 21, 0.58)',
    accentGlow: 'rgba(234, 88, 12, 0.44)',
    effectStyle: 'gold',
    rarityTier: 'gold',
    rarityRing: 'rgba(253, 224, 71, 0.76)',
    rarityHighlight: '#fef08a',
    plinthTint: 'rgba(245, 158, 11, 0.34)',
  },
  streak_14_nova: {
    auraColor: 'rgba(186, 230, 253, 0.58)',
    accentGlow: 'rgba(56, 189, 248, 0.42)',
    effectStyle: 'platinum',
    rarityTier: 'platinum',
    rarityRing: 'rgba(224, 242, 254, 0.78)',
    rarityHighlight: '#e0f2fe',
    plinthTint: 'rgba(186, 230, 253, 0.32)',
  },
  streak_30_titan: {
    auraColor: 'rgba(125, 211, 252, 0.66)',
    accentGlow: 'rgba(37, 99, 235, 0.48)',
    effectStyle: 'diamond',
    rarityTier: 'diamond',
    rarityRing: 'rgba(224, 242, 254, 0.88)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(56, 189, 248, 0.36)',
  },
  streak_60_immortal: {
    auraColor: 'rgba(217, 70, 239, 0.66)',
    accentGlow: 'rgba(244, 63, 94, 0.48)',
    effectStyle: 'epic',
    rarityTier: 'epic',
    rarityRing: 'rgba(245, 208, 254, 0.86)',
    rarityHighlight: '#fdf4ff',
    plinthTint: 'rgba(192, 38, 211, 0.36)',
  },
  streak_100_eternal: {
    auraColor: 'rgba(253, 224, 71, 0.76)',
    accentGlow: 'rgba(245, 158, 11, 0.58)',
    effectStyle: 'mythic',
    rarityTier: 'legendary',
    rarityRing: 'rgba(254, 240, 138, 0.94)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(250, 204, 21, 0.42)',
  },
  mbox_lucky_clover: {
    auraColor: 'rgba(167, 243, 208, 0.5)',
    accentGlow: 'rgba(16, 185, 129, 0.36)',
    effectStyle: 'silver',
    rarityTier: 'silver',
    rarityRing: 'rgba(226, 232, 240, 0.68)',
    rarityHighlight: '#ecfdf5',
    plinthTint: 'rgba(148, 163, 184, 0.3)',
  },
  mbox_astral_vault: {
    auraColor: 'rgba(251, 191, 36, 0.6)',
    accentGlow: 'rgba(217, 119, 6, 0.44)',
    effectStyle: 'gold',
    rarityTier: 'gold',
    rarityRing: 'rgba(253, 224, 71, 0.78)',
    rarityHighlight: '#fef9c3',
    plinthTint: 'rgba(245, 158, 11, 0.34)',
  },
  mbox_prism_core: {
    auraColor: 'rgba(224, 242, 254, 0.6)',
    accentGlow: 'rgba(167, 139, 250, 0.44)',
    effectStyle: 'platinum',
    rarityTier: 'platinum',
    rarityRing: 'rgba(224, 242, 254, 0.8)',
    rarityHighlight: '#f0f9ff',
    plinthTint: 'rgba(186, 230, 253, 0.32)',
  },
  mbox_celestial_key: {
    auraColor: 'rgba(103, 232, 249, 0.68)',
    accentGlow: 'rgba(59, 130, 246, 0.5)',
    effectStyle: 'diamond',
    rarityTier: 'diamond',
    rarityRing: 'rgba(224, 242, 254, 0.9)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(103, 232, 249, 0.38)',
  },
  mbox_void_emblem: {
    auraColor: 'rgba(232, 121, 249, 0.68)',
    accentGlow: 'rgba(168, 85, 247, 0.52)',
    effectStyle: 'epic',
    rarityTier: 'epic',
    rarityRing: 'rgba(245, 208, 254, 0.88)',
    rarityHighlight: '#fae8ff',
    plinthTint: 'rgba(168, 85, 247, 0.38)',
  },
  lb_daily_champion: {
    auraColor: 'rgba(253, 224, 71, 0.78)',
    accentGlow: 'rgba(234, 179, 8, 0.6)',
    effectStyle: 'legendary',
    rarityTier: 'legendary',
    rarityRing: 'rgba(254, 240, 138, 0.95)',
    rarityHighlight: '#ffffff',
    plinthTint: 'rgba(250, 204, 21, 0.44)',
  },
};

export const RARITY_ORDER: Record<BadgeRarityTier, number> = {
  silver: 1,
  gold: 2,
  platinum: 3,
  diamond: 4,
  epic: 5,
  legendary: 6,
};

interface LuxuryBadge3DProps<T extends AnyCollectibleBadgeId = AnyCollectibleBadgeId> {
  id: T;
  unlocked: boolean;
  isAirborne?: boolean;
  isShowcased?: boolean;
  sheenDelaySec?: number;
  sizeClassName?: string;
  onActivate?: (id: T, sourceEl: HTMLButtonElement) => void;
  registerRef?: (id: T, el: HTMLButtonElement | null) => void;
}

/**
 * 24 individually sculpted freestanding 3D collectible trophy badges.
 * Zero square boxes, zero text clutter, multi-step extruded side walls,
 * chamfered metallic rims, recessed guilloché dishes, crystal facet overlays,
 * and GPU-only silhouette-clipped specular sweeps.
 */
export const LuxuryBadge3D = <T extends AnyCollectibleBadgeId = AnyCollectibleBadgeId>({
  id,
  unlocked,
  isAirborne = false,
  isShowcased = false,
  sheenDelaySec = 0,
  sizeClassName,
  onActivate,
  registerRef,
}: LuxuryBadge3DProps<T>) => {
  const uid = useId().replace(/:/g, '');
  const cfg = BADGE_VISUALS[id];

  const renderSweepLayers = (clipId: string, warmColor: string, dualBand = false) => {
    if (!unlocked) return null;

    if (isShowcased) {
      return (
        <g clipPath={`url(#${clipId})`} pointerEvents="none">
          <rect
            x="-32"
            y="-24"
            width="32"
            height="155"
            transform="rotate(24 50 50)"
            fill={warmColor}
            className="b26-svg-sweep"
          />
          <rect
            x="-12"
            y="-24"
            width="10"
            height="155"
            transform="rotate(24 50 50)"
            fill="rgba(255,255,255,0.68)"
            className="b26-svg-sweep"
          />
          {(dualBand ||
            cfg.rarityTier === 'platinum' ||
            cfg.rarityTier === 'diamond' ||
            cfg.rarityTier === 'epic' ||
            cfg.rarityTier === 'legendary') && (
            <rect
              x="-24"
              y="-24"
              width="20"
              height="155"
              transform="rotate(-26 50 50)"
              fill="rgba(255,255,255,0.48)"
              className="b26-svg-sweep-rev"
            />
          )}
        </g>
      );
    }

    // Subtle staggered ambient reflection inside gallery (GPU transform/opacity only)
    return (
      <g clipPath={`url(#${clipId})`} pointerEvents="none">
        <rect
          x="-28"
          y="-20"
          width="20"
          height="145"
          transform="rotate(24 50 50)"
          fill={warmColor}
          className={`b26-svg-idle-sheen b26-svg-idle-sheen--${cfg.rarityTier}`}
          style={{ animationDelay: `${sheenDelaySec.toFixed(2)}s` }}
        />
      </g>
    );
  };

  const renderSculptedCollectible = () => {
    switch (id) {
      // 1. SILVER SHIELD — Sculpted Brushed Sterling Knight Shield
      case 'free_first_signal':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 3 L88 14 V46 C88 73 70 89 50 96 C30 89 12 73 12 46 V14 Z" />
              </clipPath>
              <linearGradient id={`${uid}-metal`} x1="8%" y1="4%" x2="92%" y2="96%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="22%" stopColor="#e2e8f0" />
                <stop offset="48%" stopColor="#64748b" />
                <stop offset="76%" stopColor="#f1f5f9" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
              <linearGradient id={`${uid}-wall`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="100%" stopColor="#090d16" />
              </linearGradient>
              <radialGradient id={`${uid}-well`} cx="32%" cy="24%" r="76%">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="42%" stopColor="#334155" />
                <stop offset="82%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#05080f" />
              </radialGradient>
              <linearGradient id={`${uid}-bolt`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="52%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
            </defs>
            {/* 2-step deep 3D extrusion side wall */}
            <path d="M50 8 L90 19 V51 C90 77 71 93 50 100 C29 93 10 77 10 51 V19 Z" fill="#060911" />
            <path d="M50 6 L89 17 V49 C89 75 70 91 50 98 C30 91 11 75 11 49 V17 Z" fill={`url(#${uid}-wall)`} />
            {/* Main beveled sterling rim */}
            <path
              d="M50 3 L88 14 V46 C88 73 70 89 50 96 C30 89 12 73 12 46 V14 Z"
              fill={`url(#${uid}-metal)`}
              stroke="rgba(255,255,255,0.88)"
              strokeWidth="1.2"
            />
            {/* Chamfered inner step */}
            <path
              d="M50 9 L82 18.5 V46 C82 69 66 83 50 90 C34 83 18 69 18 46 V18.5 Z"
              fill="rgba(15,23,42,0.55)"
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="0.8"
            />
            {/* Recessed brushed steel inner dish */}
            <path
              d="M50 12 L79 20.5 V46 C79 67 64.5 80 50 87 C35.5 80 21 67 21 46 V20.5 Z"
              fill={`url(#${uid}-well)`}
              stroke="#475569"
              strokeWidth="1.2"
            />
            {/* Vertical center split-bevel for knight armor relief */}
            <path d="M50 12 V87 C35.5 80 21 67 21 46 V20.5 Z" fill="rgba(255,255,255,0.06)" />
            {/* Inner filigree hairline */}
            <path
              d="M50 17 L74 24 V46 C74 63.5 62 75 50 81 C38 75 26 63.5 26 46 V24 Z"
              fill="none"
              stroke="rgba(226,232,240,0.34)"
              strokeWidth="0.85"
            />
            {/* Machined corner rivets */}
            <circle cx="25" cy="22" r="2.2" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
            <circle cx="75" cy="22" r="2.2" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
            <circle cx="23" cy="48" r="1.9" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
            <circle cx="77" cy="48" r="1.9" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
            {/* Raised embossed lightning crest with drop shadow */}
            <path d="M56 24 L33 54 H50 L44 78 L69 46 H52 Z" fill="rgba(0,0,0,0.52)" transform="translate(1.8,2.8)" />
            <path d="M56 24 L33 54 H50 L44 78 L69 46 H52 Z" fill={`url(#${uid}-bolt)`} stroke="#ffffff" strokeWidth="0.9" strokeLinejoin="round" />
            <path d="M56 24 L47 54 H50 L52 46 Z" fill="rgba(255,255,255,0.62)" />
            {/* Glass dome highlight arc */}
            <path d="M16 16 L84 16 C72 34 38 40 16 31 Z" fill="rgba(255,255,255,0.16)" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.5)')}
          </svg>
        );

      // 2. CRYSTAL HEXAGON — Freestanding Ice-Quartz Faceted Prism
      case 'free_signal_explorer':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,2 92,26 92,74 50,98 8,74 8,26" />
              </clipPath>
              <linearGradient id={`${uid}-cRim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="32%" stopColor="#67e8f9" />
                <stop offset="66%" stopColor="#818cf8" />
                <stop offset="100%" stopColor="#cffafe" />
              </linearGradient>
              <linearGradient id={`${uid}-cA`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0891b2" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id={`${uid}-cB`} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#0e7490" stopOpacity="0.98" />
              </linearGradient>
            </defs>
            {/* 2-step crystal extrusion */}
            <polygon points="50,7 93,31 93,79 50,103 7,79 7,31" fill="#04192a" />
            <polygon points="50,5 92.5,28.5 92.5,76.5 50,100 7.5,76.5 7.5,28.5" fill="#0c4a6e" />
            {/* Outer prismatic rim */}
            <polygon points="50,2 92,26 92,74 50,98 8,74 8,26" fill={`url(#${uid}-cRim)`} stroke="#ffffff" strokeWidth="1.3" />
            {/* 6 stepped translucent crystal facets */}
            <polygon points="50,9 85,29.5 50,50" fill={`url(#${uid}-cA)`} />
            <polygon points="85,29.5 85,70.5 50,50" fill="#0e7490" />
            <polygon points="85,70.5 50,91 50,50" fill={`url(#${uid}-cB)`} />
            <polygon points="50,91 15,70.5 50,50" fill="#155e75" />
            <polygon points="15,70.5 15,29.5 50,50" fill={`url(#${uid}-cA)`} />
            <polygon points="15,29.5 50,9 50,50" fill="#cffafe" opacity="0.86" />
            {/* Internal facet ridge lines */}
            <polygon points="50,19 76,34.5 76,65.5 50,81 24,65.5 24,34.5" fill="rgba(224,242,254,0.18)" stroke="rgba(255,255,255,0.72)" strokeWidth="1" />
            <path d="M50 2 V19 M92 26 L76 34.5 M92 74 L76 65.5 M50 98 V81 M8 74 L24 65.5 M8 26 L24 34.5" stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" />
            {/* Floating 4-point compass crystal */}
            <polygon points="50,21 58.5,41.5 79,50 58.5,58.5 50,79 41.5,58.5 21,50 41.5,41.5" fill="rgba(8,51,68,0.46)" transform="translate(1.5,2.4)" />
            <polygon points="50,21 58.5,41.5 79,50 58.5,58.5 50,79 41.5,58.5 21,50 41.5,41.5" fill="#ffffff" stroke="#a5f3fc" strokeWidth="1" strokeLinejoin="round" />
            <polygon points="50,21 58.5,41.5 50,50" fill="rgba(165,243,252,0.7)" />
            <circle cx="50" cy="50" r="5.5" fill="#22d3ee" stroke="#ffffff" strokeWidth="1.4" />
            <circle cx="48.4" cy="48.2" r="1.8" fill="#ffffff" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(207,250,254,0.62)')}
          </svg>
        );

      // 3. SAPPHIRE MARQUISE — Tall Pointed Almond Jewel Crest with Silver Claws
      case 'free_otc_specialist':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 2 C74 16 86 36 84 58 C82 79 67 91 50 98 C33 91 18 79 16 58 C14 36 26 16 50 2 Z" />
              </clipPath>
              <linearGradient id={`${uid}-sMetal`} x1="10%" y1="5%" x2="90%" y2="95%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="32%" stopColor="#cbd5e1" />
                <stop offset="65%" stopColor="#475569" />
                <stop offset="100%" stopColor="#f1f5f9" />
              </linearGradient>
              <radialGradient id={`${uid}-sap`} cx="35%" cy="28%" r="76%">
                <stop offset="0%" stopColor="#bfdbfe" />
                <stop offset="30%" stopColor="#3b82f6" />
                <stop offset="70%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#050b21" />
              </radialGradient>
            </defs>
            {/* 2-step extruded sapphire mounting */}
            <path d="M50 7 C75 21 87 41 85 63 C83 84 68 96 50 103 C32 96 17 84 15 63 C13 41 25 21 50 7 Z" fill="#050a1e" />
            <path d="M50 5 C74 19 86 39 84 61 C82 82 67 94 50 100 C33 94 18 82 16 61 C14 39 26 19 50 5 Z" fill="#172554" />
            {/* Layered brushed silver collar */}
            <path
              d="M50 2 C74 16 86 36 84 58 C82 79 67 91 50 98 C33 91 18 79 16 58 C14 36 26 16 50 2 Z"
              fill={`url(#${uid}-sMetal)`}
              stroke="#ffffff"
              strokeWidth="1.25"
            />
            {/* Deep cabochon sapphire */}
            <path
              d="M50 10 C68 22 77 39 75 57 C73 74 62 85 50 90 C38 85 27 74 25 57 C23 39 32 22 50 10 Z"
              fill={`url(#${uid}-sap)`}
              stroke="#93c5fd"
              strokeWidth="1.2"
            />
            {/* Double crystal dome highlight */}
            <path d="M50 11 C65 21 72 34 72 44 C59 35 41 35 28 44 C28 34 35 21 50 11 Z" fill="rgba(219,234,254,0.38)" />
            <ellipse cx="38" cy="30" rx="6" ry="11" transform="rotate(-18 38 30)" fill="rgba(255,255,255,0.22)" />
            {/* 4 Sculpted silver claws */}
            <polygon points="50,1 55.5,14 44.5,14" fill="#ffffff" stroke="#475569" strokeWidth="0.6" />
            <polygon points="50,99 55.5,86 44.5,86" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
            <polygon points="13,50 26,44.5 26,55.5" fill="#f8fafc" stroke="#475569" strokeWidth="0.6" />
            <polygon points="87,50 74,44.5 74,55.5" fill="#f8fafc" stroke="#475569" strokeWidth="0.6" />
            {/* Stacked translucent prism waves */}
            <polygon points="50,27 67,39 50,51 33,39" fill="rgba(15,23,42,0.48)" transform="translate(0,2.5)" />
            <polygon points="50,27 67,39 50,51 33,39" fill="#eff6ff" stroke="#ffffff" strokeWidth="0.95" />
            <path d="M34 52 L50 63 L66 52" fill="none" stroke="#dbeafe" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M34 62 L50 73 L66 62" fill="none" stroke="#60a5fa" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(147,197,253,0.58)')}
          </svg>
        );

      // 4. EMERALD OCTAGON — Step-Cut Imperial Emerald in 24K Gold Corner Claws
      case 'free_accuracy_hunter':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="24,9 76,9 94,27 94,73 76,91 24,91 6,73 6,27" />
              </clipPath>
              <linearGradient id={`${uid}-eGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fefce8" />
                <stop offset="28%" stopColor="#facc15" />
                <stop offset="56%" stopColor="#b45309" />
                <stop offset="82%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#713f12" />
              </linearGradient>
              <linearGradient id={`${uid}-em`} x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#d1fae5" />
                <stop offset="30%" stopColor="#10b981" />
                <stop offset="68%" stopColor="#047857" />
                <stop offset="100%" stopColor="#022c22" />
              </linearGradient>
            </defs>
            {/* 2-step extruded gold gallery */}
            <polygon points="24,14 76,14 95,33 95,78 76,96 24,96 5,78 5,33" fill="#271102" />
            <polygon points="24,12 76,12 94,30 94,76 76,94 24,94 6,76 6,30" fill="#5c2d08" />
            {/* 24K Gold octagonal mounting */}
            <polygon points="24,9 76,9 94,27 94,73 76,91 24,91 6,73 6,27" fill={`url(#${uid}-eGold)`} stroke="#fef9c3" strokeWidth="1.25" />
            {/* Step-cut outer emerald */}
            <polygon points="28,15 72,15 88,31 88,69 72,85 28,85 12,69 12,31" fill={`url(#${uid}-em)`} stroke="#a7f3d0" strokeWidth="1.1" />
            {/* Terraced inner table */}
            <polygon points="35,24 65,24 78,37 78,63 65,76 35,76 22,63 22,37" fill="rgba(6,78,59,0.52)" stroke="rgba(167,243,208,0.72)" strokeWidth="1.15" />
            {/* Facet miter reflections */}
            <polygon points="28,15 72,15 65,24 35,24" fill="rgba(236,253,245,0.34)" />
            <polygon points="12,31 28,15 35,24 22,37" fill="rgba(255,255,255,0.42)" />
            <path d="M28 15 L35 24 M72 15 L65 24 M88 31 L78 37 M88 69 L78 63 M72 85 L65 76 M28 85 L35 76 M12 69 L22 63 M12 31 L22 37" stroke="rgba(209,250,229,0.45)" strokeWidth="0.8" />
            {/* 4 Sculpted gold corner prongs */}
            <circle cx="24" cy="14" r="3.9" fill={`url(#${uid}-eGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="76" cy="14" r="3.9" fill={`url(#${uid}-eGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="24" cy="86" r="3.9" fill={`url(#${uid}-eGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="76" cy="86" r="3.9" fill={`url(#${uid}-eGold)`} stroke="#fef9c3" strokeWidth="1" />
            {/* Floating gold precision reticle & cabochon core */}
            <circle cx="50" cy="50" r="14.5" fill="none" stroke="rgba(0,0,0,0.4)" strokeWidth="2.6" transform="translate(0,1.6)" />
            <circle cx="50" cy="50" r="14.5" fill="none" stroke="#fef08a" strokeWidth="2.4" />
            <path d="M50 27 V38 M50 62 V73 M27 50 H38 M62 50 H73" stroke="#fef08a" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="50" cy="50" r="6.2" fill="#ffffff" stroke="#34d399" strokeWidth="2.2" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(254,249,195,0.58)')}
          </svg>
        );

      // 5. GOLD CIRCULAR MEDAL — Pure Round 24K Fluted Coin Medallion
      case 'free_market_analyst':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <circle cx="50" cy="50" r="46" />
              </clipPath>
              <linearGradient id={`${uid}-gMetal`} x1="10%" y1="8%" x2="90%" y2="92%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="18%" stopColor="#fef08a" />
                <stop offset="48%" stopColor="#b45309" />
                <stop offset="76%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#713f12" />
              </linearGradient>
              <radialGradient id={`${uid}-gDish`} cx="35%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#b45309" />
                <stop offset="50%" stopColor="#451a03" />
                <stop offset="100%" stopColor="#160700" />
              </radialGradient>
            </defs>
            {/* 2-step milled bronze-gold coin extrusion */}
            <circle cx="50" cy="55" r="46.5" fill="#270e02" />
            <circle cx="50" cy="53" r="46" fill="#5c2807" />
            {/* Main 24K fluted coin edge */}
            <circle cx="50" cy="50" r="46" fill={`url(#${uid}-gMetal)`} stroke="#fef9c3" strokeWidth="1.25" />
            {/* Milled coin border ticks */}
            <circle cx="50" cy="50" r="42.5" fill="none" stroke="rgba(120,53,15,0.72)" strokeWidth="2.4" strokeDasharray="2.2 3.1" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(254,249,195,0.82)" strokeWidth="1.1" />
            {/* Recessed sculpted vault dish */}
            <circle cx="50" cy="50" r="33.5" fill={`url(#${uid}-gDish)`} stroke="#fde047" strokeWidth="1.8" />
            <circle cx="50" cy="50" r="27.5" fill="none" stroke="rgba(254,240,138,0.4)" strokeWidth="0.9" strokeDasharray="3 3" />
            {/* Embossed ascending gold bars with 3D drop relief */}
            <g transform="translate(1.4, 2.2)" opacity="0.52">
              <rect x="33" y="54" width="7" height="14" rx="1.5" fill="#000" />
              <rect x="46.5" y="45" width="7" height="23" rx="1.5" fill="#000" />
              <rect x="60" y="34" width="7" height="34" rx="1.5" fill="#000" />
            </g>
            <rect x="33" y="54" width="7" height="14" rx="1.5" fill={`url(#${uid}-gMetal)`} stroke="#fef9c3" strokeWidth="0.65" />
            <rect x="46.5" y="45" width="7" height="23" rx="1.5" fill={`url(#${uid}-gMetal)`} stroke="#fef9c3" strokeWidth="0.65" />
            <rect x="60" y="34" width="7" height="34" rx="1.5" fill={`url(#${uid}-gMetal)`} stroke="#fef9c3" strokeWidth="0.65" />
            <path d="M31 45 L47 36 L65 27" fill="none" stroke="#fef9c3" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="69,25 59,24.5 65.5,33.5" fill="#fef9c3" />
            {/* Convex dome gloss */}
            <ellipse cx="42" cy="23" rx="23" ry="9" fill="rgba(255,255,255,0.24)" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(254,249,195,0.65)')}
          </svg>
        );

      // 6. PLATINUM WINGED CREST — Broad-Shouldered Mirror Platinum Shield Crest
      case 'free_dedicated_trader':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M12 17 L50 4 L88 17 L82 38 L93 48 L76 76 L50 96 L24 76 L7 48 L18 38 Z" />
              </clipPath>
              <linearGradient id={`${uid}-pMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="28%" stopColor="#e2e8f0" />
                <stop offset="52%" stopColor="#475569" />
                <stop offset="78%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
              <linearGradient id={`${uid}-pWell`} x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="48%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#05080f" />
              </linearGradient>
            </defs>
            {/* 2-step extruded titanium depth */}
            <path d="M12 22 L50 9 L88 22 L82 43 L93 53 L76 81 L50 101 L24 81 L7 53 L18 43 Z" fill="#05080f" />
            <path d="M12 20 L50 7 L88 20 L82 41 L93 51 L76 79 L50 99 L24 79 L7 51 L18 41 Z" fill="#334155" />
            {/* Mirror platinum winged outer frame */}
            <path
              d="M12 17 L50 4 L88 17 L82 38 L93 48 L76 76 L50 96 L24 76 L7 48 L18 38 Z"
              fill={`url(#${uid}-pMetal)`}
              stroke="#ffffff"
              strokeWidth="1.3"
            />
            {/* Stepped recessed gunmetal vault */}
            <path
              d="M20 23 L50 12 L80 23 L74 42 L83 49 L70 71 L50 88 L30 71 L17 49 L26 42 Z"
              fill={`url(#${uid}-pWell)`}
              stroke="#e0f2fe"
              strokeWidth="1.15"
            />
            {/* Apex icy diamond crest gem */}
            <polygon points="50,18 57,28 50,38 43,28" fill="#ffffff" stroke="#bae6fd" strokeWidth="1" />
            <polygon points="50,18 57,28 50,28" fill="rgba(186,230,253,0.75)" />
            {/* Raised sculpted double platinum wings */}
            <path d="M28 43 L50 58 L72 43 L66 35 L50 46 L34 35 Z" fill="rgba(0,0,0,0.5)" transform="translate(0,2.4)" />
            <path d="M28 43 L50 58 L72 43 L66 35 L50 46 L34 35 Z" fill={`url(#${uid}-pMetal)`} stroke="#ffffff" strokeWidth="0.8" />
            <path d="M32 59 L50 73 L68 59 L62 52 L50 62 L38 52 Z" fill={`url(#${uid}-pMetal)`} stroke="#e2e8f0" strokeWidth="0.6" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(240,249,255,0.68)', true)}
          </svg>
        );

      // 7. EXCLUSIVE SOVEREIGN — Imperial Spread-Wing Rose-Gold & Obsidian Crown Seal
      case 'prem_lifetime_sovereign':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M2 32 L26 24 A38 38 0 1 1 74 24 L98 32 L85 50 A38 38 0 1 1 15 50 Z" />
              </clipPath>
              <linearGradient id={`${uid}-rg`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fefce8" />
                <stop offset="28%" stopColor="#f59e0b" />
                <stop offset="60%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#831843" />
              </linearGradient>
              <radialGradient id={`${uid}-obs`} cx="38%" cy="30%" r="74%">
                <stop offset="0%" stopColor="#7e22ce" />
                <stop offset="50%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#050211" />
              </radialGradient>
            </defs>
            {/* 2-step extruded wing & seal depth */}
            <path d="M12 46 L2 36 L16 33 L8 23 L27 29 Z" fill="#3b0764" />
            <path d="M88 46 L98 36 L84 33 L92 23 L73 29 Z" fill="#3b0764" />
            <circle cx="50" cy="56" r="39" fill="#220536" />
            <circle cx="50" cy="54" r="38.5" fill="#581c87" />
            {/* Spread multi-feather metallic sovereign wings */}
            <path d="M14 43 L2 32 L17 29 L9 19 L28 25 Z" fill={`url(#${uid}-rg)`} stroke="#fef3c7" strokeWidth="1" />
            <path d="M86 43 L98 32 L83 29 L91 19 L72 25 Z" fill={`url(#${uid}-rg)`} stroke="#fef3c7" strokeWidth="1" />
            {/* Outer fluted rose-gold ring */}
            <circle cx="50" cy="51" r="38" fill={`url(#${uid}-rg)`} stroke="#fef9c3" strokeWidth="1.35" />
            <circle cx="50" cy="51" r="34.5" fill="none" stroke="rgba(131,24,67,0.55)" strokeWidth="1.6" strokeDasharray="2.4 2.8" />
            {/* Recessed royal obsidian dome */}
            <circle cx="50" cy="51" r="31.5" fill={`url(#${uid}-obs)`} stroke="#f9a8d4" strokeWidth="1.25" />
            <circle cx="50" cy="51" r="26.5" fill="none" stroke="rgba(253,230,138,0.45)" strokeWidth="1" />
            {/* Raised 5-point imperial crown */}
            <path d="M29 63 L26 42 L38 51 L50 31 L62 51 L74 42 L71 63 Z" fill="rgba(0,0,0,0.55)" transform="translate(0,2.8)" />
            <path d="M29 63 L26 42 L38 51 L50 31 L62 51 L74 42 L71 63 Z" fill={`url(#${uid}-rg)`} stroke="#fef9c3" strokeWidth="1.15" strokeLinejoin="round" />
            <rect x="29" y="65" width="42" height="5.2" rx="2.6" fill={`url(#${uid}-rg)`} stroke="#fef9c3" strokeWidth="0.75" />
            <circle cx="50" cy="29.5" r="3.6" fill="#ffffff" stroke="#f9a8d4" strokeWidth="0.7" />
            <circle cx="25" cy="40" r="2.7" fill="#fbcfe8" />
            <circle cx="75" cy="40" r="2.7" fill="#fbcfe8" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(253,242,248,0.62)', true)}
          </svg>
        );

      // 8. RUBY CUSHION — Ornate 4-Lobed Scalloped Crimson Jewel Seal
      case 'prem_multi_market':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 4 Q73 4 80.5 19.5 Q96 27 96 50 Q96 73 80.5 80.5 Q73 96 50 96 Q27 96 19.5 80.5 Q4 73 4 50 Q4 27 19.5 19.5 Q27 4 50 4 Z" />
              </clipPath>
              <linearGradient id={`${uid}-rGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fefce8" />
                <stop offset="40%" stopColor="#eab308" />
                <stop offset="78%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <radialGradient id={`${uid}-rub`} cx="35%" cy="28%" r="76%">
                <stop offset="0%" stopColor="#ffe4e6" />
                <stop offset="28%" stopColor="#f43f5e" />
                <stop offset="68%" stopColor="#be123c" />
                <stop offset="100%" stopColor="#3f0213" />
              </radialGradient>
            </defs>
            {/* 2-step extruded dark crimson mount */}
            <path d="M50 9 Q73 9 80.5 24.5 Q96 32 96 55 Q96 78 80.5 85.5 Q73 101 50 101 Q27 101 19.5 85.5 Q4 78 4 55 Q4 32 19.5 24.5 Q27 9 50 9 Z" fill="#2c020d" />
            <path d="M50 7 Q73 7 80.5 22.5 Q96 30 96 53 Q96 76 80.5 83.5 Q73 99 50 99 Q27 99 19.5 83.5 Q4 76 4 53 Q4 30 19.5 22.5 Q27 7 50 7 Z" fill="#6b0a26" />
            {/* Gold scalloped clover-cushion gallery */}
            <path
              d="M50 4 Q73 4 80.5 19.5 Q96 27 96 50 Q96 73 80.5 80.5 Q73 96 50 96 Q27 96 19.5 80.5 Q4 73 4 50 Q4 27 19.5 19.5 Q27 4 50 4 Z"
              fill={`url(#${uid}-rGold)`}
              stroke="#fef9c3"
              strokeWidth="1.3"
            />
            {/* Deep pigeon-blood faceted stone */}
            <path
              d="M50 12 Q68 12 74.5 25.5 Q88 32 88 50 Q88 68 74.5 74.5 Q68 88 50 88 Q32 88 25.5 74.5 Q12 68 12 50 Q12 32 25.5 25.5 Q32 12 50 12 Z"
              fill={`url(#${uid}-rub)`}
              stroke="#fecdd3"
              strokeWidth="1.15"
            />
            {/* Inner faceted octagon table */}
            <polygon
              points="35,24 65,24 76,35 76,65 65,76 35,76 24,65 24,35"
              fill="rgba(255,228,230,0.16)"
              stroke="rgba(255,255,255,0.56)"
              strokeWidth="1"
            />
            {/* Facet corner glint */}
            <polygon points="24,35 35,24 50,50" fill="rgba(255,255,255,0.14)" />
            {/* Raised orbital globe meridians */}
            <circle cx="50" cy="50" r="15.8" fill="none" stroke="rgba(0,0,0,0.4)" strokeWidth="2.4" transform="translate(0,1.6)" />
            <circle cx="50" cy="50" r="15.8" fill="none" stroke="#fff1f2" strokeWidth="2.3" />
            <ellipse cx="50" cy="50" rx="7.3" ry="15.8" fill="none" stroke="#fecdd3" strokeWidth="1.9" />
            <line x1="34.2" y1="50" x2="65.8" y2="50" stroke="#fecdd3" strokeWidth="1.9" />
            {/* 4 Gold-trimmed ruby corner prongs */}
            <circle cx="22.5" cy="22.5" r="4.6" fill={`url(#${uid}-rGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="77.5" cy="22.5" r="4.6" fill={`url(#${uid}-rGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="22.5" cy="77.5" r="4.6" fill={`url(#${uid}-rGold)`} stroke="#fef9c3" strokeWidth="1" />
            <circle cx="77.5" cy="77.5" r="4.6" fill={`url(#${uid}-rGold)`} stroke="#fef9c3" strokeWidth="1" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,228,230,0.65)', true)}
          </svg>
        );

      // 9. DIAMOND LOZENGE — Pure 4-Point Brilliant-Cut Crystal Diamond
      case 'prem_future_architect':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,1 97,50 50,99 3,50" />
              </clipPath>
              <linearGradient id={`${uid}-dRim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="32%" stopColor="#e0f2fe" />
                <stop offset="56%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#f8fafc" />
              </linearGradient>
              <linearGradient id={`${uid}-d1`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="42%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
              <linearGradient id={`${uid}-d2`} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="46%" stopColor="#c084fc" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            {/* 2-step crystalline pavilion shadow */}
            <polygon points="50,6 97,55 50,103 3,55" fill="#04192b" />
            <polygon points="50,4 97,53 50,101 3,53" fill="#075985" />
            {/* Knife-edge platinum diamond girdle */}
            <polygon points="50,1 97,50 50,99 3,50" fill={`url(#${uid}-dRim)`} stroke="#ffffff" strokeWidth="1.45" />
            {/* Multi-faceted crown quadrants */}
            <polygon points="50,9 89,50 50,50" fill={`url(#${uid}-d1)`} />
            <polygon points="89,50 50,91 50,50" fill={`url(#${uid}-d2)`} />
            <polygon points="50,91 11,50 50,50" fill="#38bdf8" opacity="0.92" />
            <polygon points="11,50 50,9 50,50" fill="#f0f9ff" />
            {/* Internal kite refraction facets */}
            <polygon points="50,9 65,34 50,50 35,34" fill="rgba(255,255,255,0.52)" />
            <polygon points="89,50 66,65 50,50 66,35" fill="rgba(186,230,253,0.44)" />
            <polygon points="11,50 34,35 50,50 34,65" fill="rgba(255,255,255,0.34)" />
            <polygon points="50,91 35,66 50,50 65,66" fill="rgba(192,132,252,0.28)" />
            {/* Elevated bright diamond table */}
            <polygon points="50,25 74,50 50,75 26,50" fill="rgba(255,255,255,0.48)" stroke="#ffffff" strokeWidth="1.35" />
            {/* Radiant central star core */}
            <polygon points="50,33 55.5,44.5 67,50 55.5,55.5 50,67 44.5,55.5 33,50 44.5,44.5" fill="#ffffff" />
            <circle cx="50" cy="50" r="3" fill="#e0f2fe" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.86)', true)}
          </svg>
        );

      // 10. LEGENDARY SUNBURST GOLD — 12-Ray Spiked Imperial Royal Sunburst
      case 'prem_precision_streak':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,1 58,23 82,11 72,35 97,42 75,58 91,81 65,75 58,99 50,79 42,99 35,75 9,81 25,58 3,42 28,35 18,11 42,23" />
              </clipPath>
              <linearGradient id={`${uid}-sunG`} x1="12%" y1="4%" x2="88%" y2="96%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="22%" stopColor="#fef08a" />
                <stop offset="56%" stopColor="#d97706" />
                <stop offset="82%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <radialGradient id={`${uid}-ember`} cx="45%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="48%" stopColor="#9a3412" />
                <stop offset="100%" stopColor="#200602" />
              </radialGradient>
            </defs>
            {/* 2-step extruded dark amber sunburst */}
            <polygon points="50,6 58,28 82,16 72,40 97,47 75,63 91,86 65,80 58,104 50,84 42,104 35,80 9,86 25,63 3,47 28,40 18,16 42,28" fill="#270e02" />
            <polygon points="50,4 58,26 82,14 72,38 97,45 75,61 91,84 65,78 58,102 50,82 42,102 35,78 9,84 25,61 3,45 28,38 18,14 42,26" fill="#78350f" />
            {/* 12-Ray beveled 24K royal gold sunburst */}
            <polygon
              points="50,1 58,23 82,11 72,35 97,42 75,58 91,81 65,75 58,99 50,79 42,99 35,75 9,81 25,58 3,42 28,35 18,11 42,23"
              fill={`url(#${uid}-sunG)`}
              stroke="#fef9c3"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Raised molten caldera collar & recessed bowl */}
            <circle cx="50" cy="52" r="28.5" fill={`url(#${uid}-sunG)`} stroke="#fef9c3" strokeWidth="1.3" />
            <circle cx="50" cy="52" r="23.5" fill={`url(#${uid}-ember)`} stroke="#fde047" strokeWidth="1.9" />
            {/* Floating sculpted eternal golden flame */}
            <path d="M50 30 C58.5 41 64 47 61.5 58.5 C60 66 55 70.5 50 71.5 C45 70.5 38.5 66 38.5 57 C38.5 49 44 44.5 46 39 C48 43.5 51 43.5 50 30 Z" fill="rgba(0,0,0,0.52)" transform="translate(0,2.2)" />
            <path d="M50 30 C58.5 41 64 47 61.5 58.5 C60 66 55 70.5 50 71.5 C45 70.5 38.5 66 38.5 57 C38.5 49 44 44.5 46 39 C48 43.5 51 43.5 50 30 Z" fill={`url(#${uid}-sunG)`} stroke="#ffffff" strokeWidth="1" />
            <path d="M50 46.5 C54.5 53 55.5 60 50 66.5 C44.5 60 45.5 53 50 46.5 Z" fill="#fef9c3" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(254,249,195,0.78)', true)}
          </svg>
        );

      // 11. COSMIC SAPPHIRE-PLATINUM — 7-Sided Royal Heptagon Sovereign Crest
      case 'prem_elite_strategist':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,2 89,19.5 97,59 69.5,95.5 30.5,95.5 3,59 11,19.5" />
              </clipPath>
              <linearGradient id={`${uid}-cFrame`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="32%" stopColor="#cbd5e1" />
                <stop offset="66%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <radialGradient id={`${uid}-cosmos`} cx="38%" cy="32%" r="74%">
                <stop offset="0%" stopColor="#93c5fd" />
                <stop offset="36%" stopColor="#2563eb" />
                <stop offset="76%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#040717" />
              </radialGradient>
            </defs>
            {/* 2-step extruded heptagon backplate */}
            <polygon points="50,7 89,24.5 97,64 69.5,100.5 30.5,100.5 3,64 11,24.5" fill="#030614" />
            <polygon points="50,5 89,22.5 97,62 69.5,98.5 30.5,98.5 3,62 11,22.5" fill="#1e293b" />
            {/* Platinum & gold 7-sided frame */}
            <polygon points="50,2 89,19.5 97,59 69.5,95.5 30.5,95.5 3,59 11,19.5" fill={`url(#${uid}-cFrame)`} stroke="#ffffff" strokeWidth="1.3" />
            {/* Deep cobalt cosmic interior */}
            <polygon points="50,11 82,25.5 88.5,57 65,86.5 35,86.5 11.5,57 18,25.5" fill={`url(#${uid}-cosmos)`} stroke="#93c5fd" strokeWidth="1.25" />
            {/* Floating crystalline prism hexagon ring */}
            <polygon points="50,24 71,36.5 71,61.5 50,74 29,61.5 29,36.5" fill="rgba(186,230,253,0.18)" stroke="#e0f2fe" strokeWidth="1.8" />
            <polygon points="50,31 64,39.5 64,58.5 50,67 36,58.5 36,39.5" fill="none" stroke="rgba(253,224,71,0.45)" strokeWidth="1" />
            <circle cx="50" cy="49" r="9.8" fill="#ffffff" stroke="#38bdf8" strokeWidth="2.6" />
            <circle cx="48" cy="46.5" r="2.6" fill="rgba(186,230,253,0.75)" />
            <path d="M50 19 V33 M50 65 V79 M22 49 H35 M65 49 H78" stroke="#bae6fd" strokeWidth="2.3" strokeLinecap="round" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(186,230,253,0.72)', true)}
          </svg>
        );

      // 12. MYTHIC APEX LEGEND — Crown-Topped Imperial Winged Trophy Insignia
      case 'prem_apex_legend':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 1 L64.5 12.5 L89 14.5 L84.5 41 L98 58 L77.5 77.5 L67 96.5 L50 88.5 L33 96.5 L22.5 77.5 L2 58 L15.5 41 L11 14.5 L35.5 12.5 Z" />
              </clipPath>
              <linearGradient id={`${uid}-mGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="20%" stopColor="#fef08a" />
                <stop offset="48%" stopColor="#f59e0b" />
                <stop offset="76%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <radialGradient id={`${uid}-mVault`} cx="38%" cy="30%" r="74%">
                <stop offset="0%" stopColor="#6b21a8" />
                <stop offset="52%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#04010d" />
              </radialGradient>
            </defs>
            {/* 2-step extruded bronze-amethyst depth */}
            <path d="M50 6 L64.5 17.5 L89 19.5 L84.5 46 L98 63 L77.5 82.5 L67 101.5 L50 93.5 L33 101.5 L22.5 82.5 L2 63 L15.5 46 L11 19.5 L35.5 17.5 Z" fill="#1b073b" />
            <path d="M50 4 L64.5 15.5 L89 17.5 L84.5 44 L98 61 L77.5 80.5 L67 99.5 L50 91.5 L33 99.5 L22.5 80.5 L2 61 L15.5 44 L11 17.5 L35.5 15.5 Z" fill="#4c1d95" />
            {/* Crowned winged imperial 24K chassis */}
            <path
              d="M50 1 L64.5 12.5 L89 14.5 L84.5 41 L98 58 L77.5 77.5 L67 96.5 L50 88.5 L33 96.5 L22.5 77.5 L2 58 L15.5 41 L11 14.5 L35.5 12.5 Z"
              fill={`url(#${uid}-mGold)`}
              stroke="#ffffff"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Royal amethyst recessed trophy niche */}
            <circle cx="50" cy="52" r="32" fill={`url(#${uid}-mVault)`} stroke="#fef08a" strokeWidth="2" />
            <circle cx="50" cy="52" r="27" fill="none" stroke="rgba(254,249,195,0.34)" strokeWidth="0.9" strokeDasharray="3 3" />
            {/* Jeweled ruby, emerald & diamond cabochons */}
            <circle cx="22" cy="52" r="4.2" fill="#fb7185" stroke="#ffffff" strokeWidth="1" />
            <circle cx="78" cy="52" r="4.2" fill="#34d399" stroke="#ffffff" strokeWidth="1" />
            <polygon points="50,12 56,21 50,30 44,21" fill="#e0f2fe" stroke="#ffffff" strokeWidth="1" />
            {/* Floating raised 3D Victory Chalice */}
            <g transform="translate(0, 2.2)" opacity="0.52">
              <path d="M35.5 36.5 H64.5 V47 C64.5 57.5 58 63.5 50 65.5 C42 63.5 35.5 57.5 35.5 47 Z" fill="#000" />
            </g>
            <path d="M35.5 36.5 H64.5 V47 C64.5 57.5 58 63.5 50 65.5 C42 63.5 35.5 57.5 35.5 47 Z" fill={`url(#${uid}-mGold)`} stroke="#fef9c3" strokeWidth="1.05" />
            <path d="M35.5 39.5 H28.5 C28.5 50 32.5 54 37.5 54" fill="none" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M64.5 39.5 H71.5 C71.5 50 67.5 54 62.5 54" fill="none" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="46.2" y="64" width="7.6" height="9.2" fill={`url(#${uid}-mGold)`} />
            <rect x="37" y="72.2" width="26" height="5.2" rx="2.2" fill={`url(#${uid}-mGold)`} stroke="#fef9c3" strokeWidth="0.6" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.8)', true)}
          </svg>
        );

      // 13. STREAK 3 EMBER — Brushed Silver Flame Crest
      case 'streak_3_ember':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,4 86,24 86,74 50,96 14,74 14,24" />
              </clipPath>
              <linearGradient id={`${uid}-emRim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id={`${uid}-emFire`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#fb923c" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>
            <polygon points="50,9 88,29 88,79 50,101 12,79 12,29" fill="#090d16" />
            <polygon points="50,4 86,24 86,74 50,96 14,74 14,24" fill={`url(#${uid}-emRim)`} stroke="#ffffff" strokeWidth="1.2" />
            <polygon points="50,12 78,28 78,70 50,87 22,70 22,28" fill="#111827" stroke="#64748b" strokeWidth="1" />
            <path d="M50 22 C60 36 67 45 64 59 C62 68 56 74 50 74 C44 74 37 68 37 58 C37 46 44 40 46 31 C49 36 50 35 50 22 Z" fill={`url(#${uid}-emFire)`} stroke="#fff7ed" strokeWidth="0.9" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.55)')}
          </svg>
        );

      // 14. STREAK 7 BLAZE — 24K Gold Phoenix Crest
      case 'streak_7_flame':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 2 L84 20 L92 54 L72 86 L50 98 L28 86 L8 54 L16 20 Z" />
              </clipPath>
              <linearGradient id={`${uid}-g7`} x1="10%" y1="5%" x2="90%" y2="95%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="40%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
            </defs>
            <path d="M50 7 L85 25 L93 59 L73 91 L50 102 L27 91 L7 59 L15 25 Z" fill="#2c1202" />
            <path d="M50 2 L84 20 L92 54 L72 86 L50 98 L28 86 L8 54 L16 20 Z" fill={`url(#${uid}-g7)`} stroke="#fef9c3" strokeWidth="1.2" />
            <circle cx="50" cy="51" r="28" fill="#451a03" stroke="#fde047" strokeWidth="1.4" />
            <path d="M50 25 L64 49 L56 49 L60 72 L36 47 L46 47 Z" fill="#fef08a" stroke="#ffffff" strokeWidth="0.9" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(254,240,138,0.68)', true)}
          </svg>
        );

      // 15. STREAK 14 NOVA — Platinum Octagram Star
      case 'streak_14_nova':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,3 63,29 92,26 73,50 92,74 63,71 50,97 37,71 8,74 27,50 8,26 37,29" />
              </clipPath>
              <linearGradient id={`${uid}-pl14`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="48%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <polygon points="50,8 63,34 92,31 73,55 92,79 63,76 50,102 37,76 8,79 27,55 8,31 37,34" fill="#0f172a" />
            <polygon points="50,3 63,29 92,26 73,50 92,74 63,71 50,97 37,71 8,74 27,50 8,26 37,29" fill={`url(#${uid}-pl14)`} stroke="#ffffff" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="21" fill="#0c4a6e" stroke="#e0f2fe" strokeWidth="1.6" />
            <polygon points="50,33 56,44 67,50 56,56 50,67 44,56 33,50 44,44" fill="#ffffff" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(224,242,254,0.7)', true)}
          </svg>
        );

      // 16. STREAK 30 TITAN — Diamond Solis Prism
      case 'streak_30_titan':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,2 94,34 77,92 23,92 6,34" />
              </clipPath>
              <linearGradient id={`${uid}-d30`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor="#7dd3fc" />
                <stop offset="70%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
            </defs>
            <polygon points="50,7 95,39 78,97 22,97 5,39" fill="#082f49" />
            <polygon points="50,2 94,34 77,92 23,92 6,34" fill={`url(#${uid}-d30)`} stroke="#ffffff" strokeWidth="1.3" />
            <polygon points="50,15 80,38 69,80 31,80 20,38" fill="#0284c7" stroke="#e0f2fe" strokeWidth="1.2" />
            <polygon points="50,26 67,44 50,72 33,44" fill="#ffffff" stroke="#bae6fd" strokeWidth="1" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.78)', true)}
          </svg>
        );

      // 17. STREAK 60 IMMORTAL — Epic Amethyst-Crimson Sovereign Wings
      case 'streak_60_immortal':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 4 L78 16 L96 42 L84 74 L50 96 L16 74 L4 42 L22 16 Z" />
              </clipPath>
              <linearGradient id={`${uid}-ep60`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fdf4ff" />
                <stop offset="38%" stopColor="#e879f9" />
                <stop offset="72%" stopColor="#9333ea" />
                <stop offset="100%" stopColor="#3b0764" />
              </linearGradient>
            </defs>
            <path d="M50 9 L79 21 L97 47 L85 79 L50 101 L15 79 L3 47 L21 21 Z" fill="#2e1065" />
            <path d="M50 4 L78 16 L96 42 L84 74 L50 96 L16 74 L4 42 L22 16 Z" fill={`url(#${uid}-ep60)`} stroke="#fae8ff" strokeWidth="1.3" />
            <circle cx="50" cy="51" r="26" fill="#1e0538" stroke="#f0abfc" strokeWidth="1.8" />
            <path d="M31 54 L36 37 L50 46 L64 37 L69 54 L50 69 Z" fill="#f43f5e" stroke="#fdf4ff" strokeWidth="1.1" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(245,208,254,0.75)', true)}
          </svg>
        );

      // 18. STREAK 100 ETERNAL — Imperial Solar Century Halo Crown
      case 'streak_100_eternal':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <circle cx="50" cy="50" r="46" />
              </clipPath>
              <linearGradient id={`${uid}-g100`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="28%" stopColor="#fde047" />
                <stop offset="68%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="55" r="46" fill="#2e1002" />
            <circle cx="50" cy="50" r="46" fill={`url(#${uid}-g100)`} stroke="#fef9c3" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="34" fill="#1e0a3c" stroke="#fde047" strokeWidth="2" />
            <path d="M30 60 L28 38 L40 48 L50 30 L60 48 L72 38 L70 60 Z" fill="#fef08a" stroke="#ffffff" strokeWidth="1.1" />
            <rect x="31" y="63" width="38" height="6" rx="2.5" fill="#fde047" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.82)', true)}
          </svg>
        );

      // 19. MYSTERY CLOVER — Silver Vault Quatrefoil Relic
      case 'mbox_lucky_clover':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 6 C66 6 74 20 66 34 C82 28 94 38 94 50 C94 62 82 72 66 66 C74 80 66 94 50 94 C34 94 26 80 34 66 C18 72 6 62 6 50 C6 38 18 28 34 34 C26 20 34 6 50 6 Z" />
              </clipPath>
              <linearGradient id={`${uid}-clSil`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="48%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <path d="M50 11 C66 11 74 25 66 39 C82 33 94 43 94 55 C94 67 82 77 66 71 C74 85 66 99 50 99 C34 99 26 85 34 71 C18 77 6 67 6 55 C6 43 18 33 34 39 C26 25 34 11 50 11 Z" fill="#0f172a" />
            <path d="M50 6 C66 6 74 20 66 34 C82 28 94 38 94 50 C94 62 82 72 66 66 C74 80 66 94 50 94 C34 94 26 80 34 66 C18 72 6 62 6 50 C6 38 18 28 34 34 C26 20 34 6 50 6 Z" fill={`url(#${uid}-clSil)`} stroke="#ffffff" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="19" fill="#064e3b" stroke="#a7f3d0" strokeWidth="1.8" />
            <polygon points="50,36 56,50 50,64 44,50" fill="#34d399" stroke="#ffffff" strokeWidth="0.9" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.62)')}
          </svg>
        );

      // 20. MYSTERY ASTRAL SEAL — Golden Chest Compass Medallion
      case 'mbox_astral_vault':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,3 88,20 96,58 72,91 28,91 4,58 12,20" />
              </clipPath>
              <linearGradient id={`${uid}-asGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="46%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#713f12" />
              </linearGradient>
            </defs>
            <polygon points="50,8 89,25 97,63 72,96 28,96 3,63 11,25" fill="#271102" />
            <polygon points="50,3 88,20 96,58 72,91 28,91 4,58 12,20" fill={`url(#${uid}-asGold)`} stroke="#fef9c3" strokeWidth="1.2" />
            <polygon points="50,15 78,28 84,56 66,80 34,80 16,56 22,28" fill="#422006" stroke="#fde047" strokeWidth="1" />
            <rect x="33" y="40" width="34" height="24" rx="4" fill="#f59e0b" stroke="#fef9c3" strokeWidth="1.1" />
            <circle cx="50" cy="52" r="4.5" fill="#451a03" stroke="#fef08a" strokeWidth="1.2" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(254,240,138,0.68)', true)}
          </svg>
        );

      // 21. MYSTERY PRISM CORE — Platinum Floating Tesseract
      case 'mbox_prism_core':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,2 90,26 90,74 50,98 10,74 10,26" />
              </clipPath>
              <linearGradient id={`${uid}-prPl`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>
            <polygon points="50,7 91,31 91,79 50,102 9,79 9,31" fill="#0f172a" />
            <polygon points="50,2 90,26 90,74 50,98 10,74 10,26" fill={`url(#${uid}-prPl)`} stroke="#ffffff" strokeWidth="1.2" />
            <polygon points="50,16 77,32 77,68 50,84 23,68 23,32" fill="#1e293b" stroke="#bae6fd" strokeWidth="1.2" />
            <polygon points="50,26 67,50 50,74 33,50" fill="#a78bfa" stroke="#ffffff" strokeWidth="1.1" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(224,242,254,0.72)', true)}
          </svg>
        );

      // 22. MYSTERY CELESTIAL KEY — Faceted Diamond Vault Key Crest
      case 'mbox_celestial_key':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <polygon points="50,2 86,32 74,92 26,92 14,32" />
              </clipPath>
              <linearGradient id={`${uid}-ckDia`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="40%" stopColor="#67e8f9" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
            </defs>
            <polygon points="50,7 87,37 75,97 25,97 13,37" fill="#082f49" />
            <polygon points="50,2 86,32 74,92 26,92 14,32" fill={`url(#${uid}-ckDia)`} stroke="#ffffff" strokeWidth="1.3" />
            <circle cx="50" cy="36" r="13" fill="#0f172a" stroke="#e0f2fe" strokeWidth="2.5" />
            <rect x="46.5" y="48" width="7" height="30" rx="2" fill="#ffffff" />
            <rect x="53.5" y="64" width="9" height="5" rx="1.5" fill="#ffffff" />
            <rect x="53.5" y="72" width="7" height="4.5" rx="1.5" fill="#e0f2fe" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.8)', true)}
          </svg>
        );

      // 23. MYSTERY VOID EMBLEM — Epic Nebula Obsidian Vortex Crest
      case 'mbox_void_emblem':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 2 L92 26 L82 78 L50 98 L18 78 L8 26 Z" />
              </clipPath>
              <linearGradient id={`${uid}-vdEp`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fae8ff" />
                <stop offset="35%" stopColor="#d946ef" />
                <stop offset="72%" stopColor="#7e22ce" />
                <stop offset="100%" stopColor="#1e0538" />
              </linearGradient>
            </defs>
            <path d="M50 7 L93 31 L83 83 L50 102 L17 83 L7 31 Z" fill="#17042b" />
            <path d="M50 2 L92 26 L82 78 L50 98 L18 78 L8 26 Z" fill={`url(#${uid}-vdEp)`} stroke="#fae8ff" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="24" fill="#090314" stroke="#e879f9" strokeWidth="1.6" />
            <polygon points="50,28 57,43 72,50 57,57 50,72 43,57 28,50 43,43" fill="#f0abfc" stroke="#ffffff" strokeWidth="0.9" />
            <circle cx="50" cy="50" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(245,208,254,0.78)', true)}
          </svg>
        );

      // 24. LEADERBOARD DAILY #1 CHAMPION — Legendary Sovereign Arena Crown
      case 'lb_daily_champion':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <path d="M50 2 L66 15 L91 18 L84 44 L97 60 L76 78 L66 96 L50 88 L34 96 L24 78 L3 60 L16 44 L9 18 L34 15 Z" />
              </clipPath>
              <linearGradient id={`${uid}-lbG`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="28%" stopColor="#fde047" />
                <stop offset="68%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>
            <path d="M50 7 L66 20 L91 23 L84 49 L97 65 L76 83 L66 101 L50 93 L34 101 L24 83 L3 65 L16 49 L9 23 L34 20 Z" fill="#2e1002" />
            <path d="M50 2 L66 15 L91 18 L84 44 L97 60 L76 78 L66 96 L50 88 L34 96 L24 78 L3 60 L16 44 L9 18 L34 15 Z" fill={`url(#${uid}-lbG)`} stroke="#ffffff" strokeWidth="1.35" />
            <circle cx="50" cy="52" r="28" fill="#1e0a3c" stroke="#fde047" strokeWidth="2" />
            <path d="M47 34 H53 V64 H59 V69 H41 V64 H47 V41 L42 44 V38 Z" fill="#fef08a" stroke="#ffffff" strokeWidth="0.9" />
            {renderSweepLayers(`${uid}-clip`, 'rgba(255,255,255,0.84)', true)}
          </svg>
        );
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!unlocked || !onActivate) return;
    onActivate(id, e.currentTarget);
  };

  const isInteractive = Boolean(onActivate) && !isShowcased;

  const slotClassName = !isInteractive
    ? `b26-badge-slot aspect-square w-full ${sizeClassName || 'max-w-[96px]'} mx-auto p-0 pointer-events-none`
    : `b26-badge-slot group aspect-square w-full ${sizeClassName || 'max-w-[96px]'} mx-auto p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 ${
        unlocked
          ? 'b26-badge-slot--unlocked cursor-pointer'
          : 'b26-badge-slot--locked cursor-default'
      }`;

  const innerContent = (
    <div
      className="b26-badge-3d"
      style={{
        opacity: isAirborne ? 0.14 : 1,
        transform: isAirborne ? 'scale(0.88)' : undefined,
      }}
    >
      {/* Lightweight GPU Radial Aura Pad Underneath Unlocked Badges */}
      {unlocked && !isShowcased && (
        <span
          aria-hidden="true"
          className="b26-badge-ambient-glow"
          style={{
            background: `radial-gradient(circle, ${cfg.auraColor} 0%, ${cfg.accentGlow} 42%, transparent 72%)`,
          }}
        />
      )}

      {/* Freestanding Multi-Layered 3D Collectible Artwork */}
      <div
        className={`relative z-10 w-full h-full ${
          unlocked
            ? isShowcased
              ? 'b26-badge-art--showcase'
              : 'b26-badge-art--unlocked'
            : 'b26-badge-art--locked'
        }`}
      >
        {renderSculptedCollectible()}
      </div>

      {/* Sculpted Text-Free Padlock Clasp for Locked Badges */}
      {!unlocked && (
        <div
          aria-hidden="true"
          className="b26-locked-clasp"
        >
          <svg viewBox="0 0 24 24" className="w-3 h-3">
            <path
              d="M7 11V7a5 5 0 0 1 10 0v4"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <rect x="5" y="11" width="14" height="10" rx="2.5" fill="#94a3b8" />
            <circle cx="12" cy="16" r="1.4" fill="#0f172a" />
          </svg>
        </div>
      )}
    </div>
  );

  if (!isInteractive) {
    return (
      <div aria-hidden="true" className={slotClassName}>
        {innerContent}
      </div>
    );
  }

  return (
    <button
      ref={(el) => {
        registerRef?.(id, el);
      }}
      type="button"
      onClick={handleClick}
      aria-label={unlocked ? 'Inspect unlocked 3D collectible badge' : 'Locked collectible badge'}
      aria-disabled={!unlocked}
      className={slotClassName}
    >
      {innerContent}
    </button>
  );
};

interface StreakTierMedallion3DProps {
  level: number;
  unlocked: boolean;
  isCurrent: boolean;
}

/**
 * Progressively more impressive bespoke 3D streak tier medallions (Levels 1 -> 6)
 * visually communicating login streak mastery without extra text clutter.
 */
export const StreakTierMedallion3D: React.FC<StreakTierMedallion3DProps> = ({
  level,
  unlocked,
  isCurrent,
}) => {
  const uid = useId().replace(/:/g, '');

  const palettes: Record<number, { hi: string; mid: string; deep: string; core: string }> = {
    1: { hi: '#e0f2fe', mid: '#38bdf8', deep: '#075985', core: '#f0f9ff' }, // Starter Spark
    2: { hi: '#fed7aa', mid: '#fb923c', deep: '#9a3412', core: '#fff7ed' }, // Rising Flame
    3: { hi: '#bbf7d0', mid: '#22c55e', deep: '#14532d', core: '#f0fdf4' }, // Blaze Runner
    4: { hi: '#f3e8ff', mid: '#a855f7', deep: '#581c87', core: '#faf5ff' }, // Nova Guardian
    5: { hi: '#fef9c3', mid: '#eab308', deep: '#713f12', core: '#fefce8' }, // Solar Titan
    6: { hi: '#fce7f3', mid: '#f472b6', deep: '#831843', core: '#fef9c3' }, // Apex Immortal
  };

  const p = palettes[level] ?? palettes[1];

  const renderShape = () => {
    switch (level) {
      case 1:
        // Small circular spark token
        return (
          <>
            <circle cx="50" cy="54" r="34" fill={p.deep} />
            <circle cx="50" cy="50" r="34" fill={`url(#${uid}-g)`} stroke={p.hi} strokeWidth="2.5" />
            <circle cx="50" cy="50" r="24" fill="#0f172a" opacity="0.65" />
            <polygon points="50,31 55,45 69,50 55,55 50,69 45,55 31,50 45,45" fill={p.core} />
          </>
        );
      case 2:
        // Sculpted teardrop flame shield
        return (
          <>
            <path d="M50 10 L82 26 V54 C82 74 66 86 50 92 C34 86 18 74 18 54 V26 Z" fill={p.deep} />
            <path d="M50 7 L82 23 V51 C82 71 66 83 50 89 C34 83 18 71 18 51 V23 Z" fill={`url(#${uid}-g)`} stroke={p.hi} strokeWidth="2.2" />
            <path d="M50 26 C57 38 62 44 60 55 C59 63 54 67 50 68 C46 67 40 63 40 55 C40 46 46 41 47 35 C49 38 50 38 50 26 Z" fill={p.core} />
          </>
        );
      case 3:
        // Faceted hex bolt crest
        return (
          <>
            <polygon points="50,8 88,30 88,74 50,96 12,74 12,30" fill={p.deep} />
            <polygon points="50,5 88,27 88,71 50,93 12,71 12,27" fill={`url(#${uid}-g)`} stroke={p.hi} strokeWidth="2.2" />
            <polygon points="50,15 78,31.5 78,66.5 50,83 22,66.5 22,31.5" fill="#052e16" opacity="0.6" />
            <path d="M55 28 L35 53 H49 L45 73 L66 47 H52 Z" fill={p.core} />
          </>
        );
      case 4:
        // 8-point nova diamond star
        return (
          <>
            <polygon points="50,6 62,30 90,26 70,50 90,74 62,70 50,96 38,70 10,74 30,50 10,26 38,30" fill={p.deep} />
            <polygon points="50,3 62,27 90,23 70,47 90,71 62,67 50,93 38,67 10,71 30,47 10,23 38,27" fill={`url(#${uid}-g)`} stroke={p.hi} strokeWidth="2" />
            <circle cx="50" cy="48" r="19" fill="#2e1065" opacity="0.72" stroke={p.hi} strokeWidth="1.5" />
            <polygon points="50,33 54.5,43.5 65,48 54.5,52.5 50,63 45.5,52.5 35,48 45.5,43.5" fill={p.core} />
          </>
        );
      case 5:
        // 12-ray imperial solar titan
        return (
          <>
            <polygon points="50,4 58,24 81,13 71,36 96,42 75,58 90,81 65,75 58,98 50,79 42,98 35,75 10,81 25,58 4,42 29,36 19,13 42,24" fill={p.deep} />
            <polygon points="50,1 58,21 81,10 71,33 96,39 75,55 90,78 65,72 58,95 50,76 42,95 35,72 10,78 25,55 4,39 29,33 19,10 42,21" fill={`url(#${uid}-g)`} stroke={p.hi} strokeWidth="2" />
            <circle cx="50" cy="49" r="21" fill="#451a03" stroke="#fef08a" strokeWidth="2" />
            <circle cx="50" cy="49" r="10.5" fill={p.core} />
          </>
        );
      default:
        // Level 6 Apex Immortal winged crown seal
        return (
          <>
            <path d="M50 6 L64 17 L90 19 L84 44 L97 60 L77 78 L66 96 L50 88 L34 96 L23 78 L3 60 L16 44 L10 19 L36 17 Z" fill={p.deep} />
            <path d="M50 3 L64 14 L90 16 L84 41 L97 57 L77 75 L66 93 L50 85 L34 93 L23 75 L3 57 L16 41 L10 16 L36 14 Z" fill={`url(#${uid}-g)`} stroke="#fef9c3" strokeWidth="2" />
            <circle cx="50" cy="50" r="24" fill="#3b0764" stroke="#fef08a" strokeWidth="2" />
            <path d="M34 59 L31 42 L41 49 L50 34 L59 49 L69 42 L66 59 Z" fill={p.core} stroke="#fde047" strokeWidth="1" strokeLinejoin="round" />
            <rect x="34" y="61" width="32" height="4.5" rx="2" fill="#fde047" />
          </>
        );
    }
  };

  return (
    <div
      className={`b26-tier-medallion ${unlocked ? 'b26-tier-medallion--unlocked' : 'b26-tier-medallion--locked'} ${
        isCurrent ? 'b26-tier-medallion--current' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-g`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={p.hi} />
            <stop offset="48%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
        </defs>
        {renderShape()}
      </svg>
    </div>
  );
};
