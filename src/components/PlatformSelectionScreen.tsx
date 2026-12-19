import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { TradingPlatform } from '../types';
import { GOLDVEST_LOGO_SRC } from './Logo';

interface PlatformSelectionScreenProps {
  userName?: string;
  onSelectPlatform: (platform: TradingPlatform) => void;
}

const PARTICLES = [
  { id: 1, top: '14%', left: '16%', size: 3, driftX: 14, duration: 6.5, delay: 0 },
  { id: 2, top: '24%', left: '84%', size: 3.5, driftX: -16, duration: 7.2, delay: 1.2 },
  { id: 3, top: '42%', left: '10%', size: 2.5, driftX: 18, duration: 6.0, delay: 2.4 },
  { id: 4, top: '64%', left: '80%', size: 3, driftX: -14, duration: 8.0, delay: 0.6 },
  { id: 5, top: '78%', left: '22%', size: 3.5, driftX: 20, duration: 6.8, delay: 3.1 },
  { id: 6, top: '86%', left: '72%', size: 2.5, driftX: -12, duration: 7.5, delay: 2.0 },
  { id: 7, top: '30%', left: '48%', size: 2.5, driftX: -10, duration: 6.2, delay: 1.8 },
  { id: 8, top: '56%', left: '90%', size: 2, driftX: 12, duration: 8.2, delay: 3.6 },
  { id: 9, top: '70%', left: '38%', size: 3, driftX: 15, duration: 6.4, delay: 2.7 },
  { id: 10, top: '18%', left: '68%', size: 2.5, driftX: -18, duration: 7.8, delay: 0.8 },
];

export const PlatformSelectionScreen: React.FC<PlatformSelectionScreenProps> = ({
  onSelectPlatform,
}) => {
  const [selected, setSelected] = useState<TradingPlatform | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleContinue = () => {
    if (!selected || submitting) return;
    setSubmitting(true);
    window.setTimeout(() => {
      onSelectPlatform(selected);
    }, 160);
  };

  const isQuotex = selected === 'QUOTEX';
  const isGoldvest = selected === 'GOLDVEST';

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden flex flex-col items-center justify-center px-5 py-8 select-none"
      style={{
        backgroundColor: '#1E1408',
        backgroundImage: [
          'radial-gradient(110% 85% at 50% -12%, rgba(224, 199, 138, 0.42) 0%, rgba(176, 141, 69, 0.22) 36%, transparent 72%)',
          'radial-gradient(85% 65% at 8% 96%, rgba(101, 69, 31, 0.62) 0%, transparent 64%)',
          'radial-gradient(85% 65% at 92% 90%, rgba(198, 164, 92, 0.32) 0%, transparent 60%)',
          'radial-gradient(70% 50% at 50% 50%, rgba(140, 107, 50, 0.16) 0%, transparent 75%)',
          'linear-gradient(160deg, #32210E 0%, #241709 36%, #1B1006 72%, #120A03 100%)',
        ].join(', '),
      }}
    >
      {/* 1. Abstract Financial Market Waves & Geometric Depth Pattern */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg
          className="absolute inset-0 w-full h-full opacity-20"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          viewBox="0 0 800 1000"
        >
          <defs>
            <linearGradient id="gvGoldMeshGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF2D6" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#C6A45C" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#65451F" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="gvCandleGrad" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#8C6B32" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#E0C78A" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Market Flow Trendlines & Logarithmic Waves */}
          <path
            d="M -50 340 C 180 280, 260 410, 420 320 C 580 230, 680 390, 850 310"
            fill="none"
            stroke="url(#gvGoldMeshGrad)"
            strokeWidth="1.8"
            strokeDasharray="4 6"
          />
          <path
            d="M -50 620 C 160 550, 290 680, 450 590 C 610 500, 710 650, 850 580"
            fill="none"
            stroke="url(#gvGoldMeshGrad)"
            strokeWidth="1.6"
          />
          <path
            d="M -50 780 C 220 710, 340 840, 520 750 C 680 670, 750 810, 850 740"
            fill="none"
            stroke="url(#gvGoldMeshGrad)"
            strokeWidth="1.2"
            strokeOpacity="0.6"
          />

          {/* Subtle Stylized Candlestick Wicks / Market Geometry */}
          <g stroke="#C6A45C" strokeWidth="1" strokeOpacity="0.18">
            <line x1="120" y1="210" x2="120" y2="280" />
            <line x1="220" y1="180" x2="220" y2="250" />
            <line x1="320" y1="230" x2="320" y2="300" />
            <line x1="620" y1="200" x2="620" y2="270" />
            <line x1="700" y1="240" x2="700" y2="310" />

            <line x1="150" y1="710" x2="150" y2="780" />
            <line x1="280" y1="670" x2="280" y2="740" />
            <line x1="640" y1="690" x2="640" y2="760" />
          </g>
        </svg>

        {/* 2. Refined B26 BOMBER Golden Brand Crest Watermark (Sculpted Metallic Bullion Hexagon) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] opacity-[0.07] pointer-events-none">
          <svg viewBox="0 0 200 200" className="w-full h-full" fill="none">
            <polygon
              points="100,10 185,55 185,145 100,190 15,145 15,55"
              stroke="#FFF1D0"
              strokeWidth="2.5"
            />
            <polygon
              points="100,32 165,68 165,132 100,168 35,132 35,68"
              stroke="#C6A45C"
              strokeWidth="1.8"
            />
            <polygon
              points="100,56 142,78 142,122 100,144 58,122 58,78"
              stroke="#8C6B32"
              strokeWidth="1.4"
            />
            <line x1="100" y1="10" x2="100" y2="190" stroke="#FFF1D0" strokeWidth="1" strokeOpacity="0.4" />
            <line x1="15" y1="55" x2="185" y2="145" stroke="#C6A45C" strokeWidth="1" strokeOpacity="0.4" />
            <line x1="15" y1="145" x2="185" y2="55" stroke="#C6A45C" strokeWidth="1" strokeOpacity="0.4" />
          </svg>
        </div>

        {/* 3. Flowing Golden Caustic Sheen Trail */}
        <div
          className="gv-caustic-drift absolute -top-[40%] -left-[30%] w-[180%] h-[180%] pointer-events-none"
          style={{
            background:
              'linear-gradient(118deg, transparent 25%, rgba(224, 199, 138, 0.08) 46%, rgba(255, 248, 226, 0.16) 50%, rgba(224, 199, 138, 0.08) 54%, transparent 75%)',
          }}
        />

        {/* 4. Subtle Animated Floating Golden Micro-Particles (GPU-Composited, Android-Optimized) */}
        {PARTICLES.map((p) => (
          <span
            key={p.id}
            className="gv-particle-float absolute rounded-full pointer-events-none"
            style={
              {
                top: p.top,
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                background: 'radial-gradient(circle, #FFF7DE 0%, #C6A45C 70%, #8C6B32 100%)',
                boxShadow: '0 0 6px rgba(224, 199, 138, 0.8), 0 0 12px rgba(198, 164, 92, 0.4)',
                '--gv-drift-x': `${p.driftX}px`,
                '--gv-duration': `${p.duration}s`,
                animationDelay: `${p.delay}s`,
              } as React.CSSProperties
            }
          />
        ))}

        {/* 5. 3D Ambient Volumetric Light Halo Responsive to Tap Selection */}
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full blur-[100px] transition-all duration-500 ${
            isQuotex
              ? 'bg-[#8B5CF6]/35 scale-110'
              : isGoldvest
                ? 'bg-[#E0C78A]/40 scale-115'
                : 'bg-[#C6A45C]/22 scale-100 gv-halo-breathe'
          }`}
        />

        {/* Subtle Top Specular Rim */}
        <div
          className="absolute inset-x-0 top-0 h-px opacity-70"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255, 248, 226, 0.85) 50%, transparent 100%)',
          }}
        />
      </div>

      {/* Compact 3D Glass Selector Stage */}
      <div className="relative z-10 w-full max-w-[268px] flex flex-col items-center gap-4">
        {/* 1. QUOTEX — Raised Multi-Layer 3D Purple/Violet/Pink Glass Card */}
        <div className="relative w-full">
          {/* 3D Bottom Plinth Edge */}
          <div
            aria-hidden="true"
            className={`absolute inset-x-1 top-1.5 -bottom-1.5 rounded-[22px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isQuotex
                ? 'bg-gradient-to-b from-[#4C1D95] to-[#2E1065] opacity-100 translate-y-0.5'
                : 'bg-gradient-to-b from-[#3B1868]/70 to-[#220B42]/75 opacity-80'
            }`}
          />

          <button
            type="button"
            onClick={() => setSelected('QUOTEX')}
            aria-pressed={isQuotex}
            className={`relative w-full min-h-[68px] px-5 py-3.5 rounded-[22px] flex items-center justify-between gap-3 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              isQuotex
                ? '-translate-y-1.5 scale-[1.03] bg-gradient-to-br from-[#6D28D9] via-[#9333EA] to-[#DB2777] border border-white/75 text-white shadow-[0_20px_38px_-10px_rgba(124,58,237,0.62),0_0_24px_rgba(236,72,153,0.4),inset_0_1.5px_1px_rgba(255,255,255,0.65)]'
                : 'translate-y-0.5 scale-[0.98] bg-gradient-to-br from-[#3D1D72]/90 via-[#4B1D7A]/88 to-[#6A1B66]/88 border border-[#D8B4FE]/38 text-[#F5EEFF]/90 opacity-85 hover:opacity-100 hover:-translate-y-0.5 shadow-[0_10px_22px_-8px_rgba(46,16,101,0.52),inset_0_1px_1px_rgba(255,255,255,0.28)]'
            }`}
          >
            {/* Top Glass Specular Bevel */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-0.5 h-[42%] rounded-t-[18px] bg-gradient-to-b from-white/26 to-transparent"
            />

            <span className="relative z-10 flex items-center gap-3">
              {/* Sculpted 3D Prism Monogram */}
              <span
                aria-hidden="true"
                className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all duration-300 ${
                  isQuotex
                    ? 'bg-white/20 border-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8),0_4px_12px_rgba(236,72,153,0.45)]'
                    : 'bg-white/10 border-white/25'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none">
                  <path
                    d="M12 3L19.5 7.5V16.5L12 21L4.5 16.5V7.5L12 3Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M13.5 13.5L18.5 18.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>

              <span className="font-display text-[15px] font-extrabold tracking-[0.18em] uppercase whitespace-nowrap">
                QUOTEX
              </span>
            </span>

            {/* 3D Glass Orb Indicator */}
            <span
              aria-hidden="true"
              className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center border transition-all duration-300 ${
                isQuotex
                  ? 'bg-white/25 border-white shadow-[0_0_14px_rgba(255,255,255,0.9)]'
                  : 'bg-black/20 border-white/25'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                  isQuotex
                    ? 'bg-white scale-100 shadow-[0_0_8px_#fff]'
                    : 'bg-purple-200/35 scale-75'
                }`}
              />
            </span>
          </button>
        </div>

        {/* 2. GOLDVEST — Multi-Layer 3D Metallic Champagne Gold & Deep Bronze Card */}
        <div className="relative w-full">
          {/* 3D Deep Bronze Chassis Plinth */}
          <div
            aria-hidden="true"
            className={`absolute inset-x-1 top-1.5 -bottom-1.5 rounded-[22px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isGoldvest
                ? 'bg-gradient-to-b from-[#734A11] to-[#3B2305] opacity-100 translate-y-0.5'
                : 'bg-gradient-to-b from-[#5E3B0C]/75 to-[#331E04]/80 opacity-80'
            }`}
          />

          <button
            type="button"
            onClick={() => setSelected('GOLDVEST')}
            aria-pressed={isGoldvest}
            className={`relative w-full min-h-[68px] px-5 py-3.5 rounded-[22px] flex items-center justify-between gap-3 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF8E1] backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              isGoldvest
                ? '-translate-y-1.5 scale-[1.03] bg-gradient-to-br from-[#FFF5D6] via-[#E5BE67] to-[#B17E24] border border-[#FFFDF5] text-[#2A1803] shadow-[0_20px_38px_-10px_rgba(78,48,6,0.52),0_0_24px_rgba(255,244,210,0.45),inset_0_1.5px_1.5px_rgba(255,255,255,0.95)]'
                : 'translate-y-0.5 scale-[0.98] bg-gradient-to-br from-[#7A5416]/88 via-[#5D3E0D]/90 to-[#422B07]/92 border border-[#E7C97B]/40 text-[#F8E7BA] opacity-85 hover:opacity-100 hover:-translate-y-0.5 shadow-[0_10px_22px_-8px_rgba(58,35,4,0.48),inset_0_1px_1px_rgba(255,242,204,0.28)]'
            }`}
          >
            {/* Satin Metallic Sheen Overlay */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-0.5 h-[42%] rounded-t-[18px] bg-gradient-to-b from-white/35 to-transparent"
            />

            <span className="relative z-10 flex items-center gap-3">
              <img
                src={GOLDVEST_LOGO_SRC}
                alt="GOLDVEST"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-10 h-10 object-contain shrink-0 pointer-events-none"
              />

              <span className="font-display text-[15px] font-extrabold tracking-[0.18em] uppercase whitespace-nowrap">
                GOLDVEST
              </span>
            </span>

            {/* Engraved Metallic Selection Ring */}
            <span
              aria-hidden="true"
              className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center border transition-all duration-300 ${
                isGoldvest
                  ? 'bg-[#5A3A09]/18 border-[#5A3A09] shadow-[inset_0_1px_2px_rgba(255,255,255,0.7)]'
                  : 'bg-black/20 border-[#E7C97B]/35'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                  isGoldvest
                    ? 'bg-[#4A2E05] scale-100 shadow-[0_0_8px_rgba(74,46,5,0.55)]'
                    : 'bg-[#E7C97B]/40 scale-75'
                }`}
              />
            </span>
          </button>
        </div>

        {/* 3. Compact Circular 3D Continue Medallion (Arrow Only) */}
        <div className="relative mt-2">
          <div
            aria-hidden="true"
            className={`absolute inset-0 translate-y-1.5 rounded-full transition-all duration-300 ${
              !selected
                ? 'bg-[#5E3E0F]/35'
                : isQuotex
                  ? 'bg-[#3B0764]/85'
                  : 'bg-[#3E2405]/90'
            }`}
          />

          <button
            type="button"
            disabled={!selected || submitting}
            onClick={handleContinue}
            aria-label="Continue"
            className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 will-change-transform ${
              !selected
                ? 'bg-gradient-to-b from-[#FAF0D7]/45 to-[#B68934]/45 border border-[#FFF8E6]/40 text-[#4A2E05]/45 cursor-not-allowed backdrop-blur-md'
                : isQuotex
                  ? 'bg-gradient-to-br from-[#8B5CF6] via-[#7C3AED] to-[#EC4899] border border-white/75 text-white shadow-[0_14px_28px_-6px_rgba(124,58,237,0.6),0_0_20px_rgba(236,72,153,0.45),inset_0_1.5px_1px_rgba(255,255,255,0.7)] hover:-translate-y-0.5 active:translate-y-1 active:scale-95 cursor-pointer'
                  : 'bg-gradient-to-br from-[#8B5F18] via-[#6D480D] to-[#4A2F05] border border-[#F7E5B1]/75 text-[#FFF7DE] shadow-[0_14px_28px_-6px_rgba(58,35,4,0.58),0_0_20px_rgba(255,242,204,0.38),inset_0_1.5px_1px_rgba(255,248,225,0.5)] hover:-translate-y-0.5 active:translate-y-1 active:scale-95 cursor-pointer'
            }`}
          >
            <ArrowRight
              className={`w-5.5 h-5.5 stroke-[2.6] transition-transform duration-200 ${
                selected ? 'gv-arrow-nudge' : ''
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};
