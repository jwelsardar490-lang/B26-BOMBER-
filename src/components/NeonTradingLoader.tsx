import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { usePlatform } from '../context/PlatformContext';
import type { ThemeMode } from '../types';
import { GOLDVEST_LOGO_SRC } from './Logo';

export const B26_LOGO_SRC =
  '/assets/aistudio/file_000000001c208211b5fe4e6ecb5e58b1_52f3c57b.png';

export const DEFAULT_LOADING_MESSAGES = [
  'Initializing Trading Platform...',
  'Connecting to Market Data...',
  'Preparing Trading Dashboard...',
  'Loading Market Charts...',
  'Almost Ready...',
] as const;

interface NeonTradingLoaderProps {
  /** Whether the loader should be visible (drives smooth fade-in / fade-out) */
  visible?: boolean;
  /** Optional deterministic progress 0..100 (e.g. startup splash). If omitted, renders smooth indeterminate pulse. */
  progress?: number;
  /** Optional explicit status message reflecting an active operation */
  statusMessage?: string | null;
  /** Optional rotating messages array (defaults to authentic B26 loading stages) */
  messages?: readonly string[];
  /** Z-index override (defaults to z-[120]) */
  zIndexClass?: string;
}

interface Candle {
  open: number; // normalized 0..1
  close: number; // normalized 0..1
  high: number; // normalized 0..1
  low: number; // normalized 0..1
  isRed: boolean;
  id: number;
}

interface SpiralPetal {
  id: number;
  d: string;
}

interface LoaderThemePalette {
  overlayBg: string;
  canvasBg: string;
  gridStroke: string;
  redBody: string;
  redWick: string;
  redGlow: string;
  bullBody: string;
  bullWick: string;
  bullGlow: string;
  auraGradient: string;
  outerStops: Array<{ offset: string; color: string; opacity: string }>;
  innerStops: Array<{ offset: string; color: string; opacity: string }>;
  orbitalStops: Array<{ offset: string; color: string; opacity: string }>;
  outerDropShadow: string;
  innerDropShadow: string;
  shieldClass: string;
  titleGradientClass: string;
  titleDropShadow: string;
  messageClass: string;
  trackClass: string;
  determinateBg: string;
  determinateShadow: string;
  indeterminateBg: string;
  percentClass: string;
}

const LOADER_THEME_PALETTES: Record<ThemeMode, LoaderThemePalette> = {
  default: {
    overlayBg: '#000000',
    canvasBg: '#000000',
    gridStroke: 'rgba(255, 255, 255, 0.09)',
    redBody: 'rgba(239, 68, 68, 0.95)',
    redWick: 'rgba(239, 68, 68, 0.9)',
    redGlow: 'rgba(239, 68, 68, 0.75)',
    bullBody: 'rgba(255, 255, 255, 0.98)',
    bullWick: 'rgba(255, 255, 255, 0.9)',
    bullGlow: 'rgba(255, 255, 255, 0.7)',
    auraGradient:
      'radial-gradient(circle, rgba(236, 72, 153, 0.32) 0%, rgba(217, 70, 239, 0.16) 48%, transparent 74%)',
    outerStops: [
      { offset: '0%', color: '#9D174D', opacity: '0.3' },
      { offset: '52%', color: '#EC4899', opacity: '0.92' },
      { offset: '86%', color: '#F472B6', opacity: '1' },
      { offset: '100%', color: '#FFF1F8', opacity: '1' },
    ],
    innerStops: [
      { offset: '0%', color: '#701A75', opacity: '0.24' },
      { offset: '55%', color: '#D946EF', opacity: '0.82' },
      { offset: '100%', color: '#FF2A85', opacity: '0.95' },
    ],
    orbitalStops: [
      { offset: '0%', color: '#FFFFFF', opacity: '0.95' },
      { offset: '45%', color: '#F472B6', opacity: '0.85' },
      { offset: '100%', color: '#EC4899', opacity: '0' },
    ],
    outerDropShadow: 'drop-shadow(0 0 10px rgba(255, 42, 133, 0.72))',
    innerDropShadow: 'drop-shadow(0 0 8px rgba(217, 70, 239, 0.55))',
    shieldClass:
      'bg-black border-pink-400/35 shadow-[0_0_24px_rgba(236,72,153,0.42),inset_0_0_16px_rgba(236,72,153,0.22)]',
    titleGradientClass: 'from-white via-[#F472B6] to-[#C084FC]',
    titleDropShadow: 'drop-shadow(0 0 14px rgba(236, 72, 153, 0.42))',
    messageClass: 'text-pink-100/85',
    trackClass: 'bg-white/10 border-pink-400/20',
    determinateBg: 'linear-gradient(90deg, #EC4899 0%, #F472B6 55%, #FFFFFF 100%)',
    determinateShadow: '0 0 10px rgba(236, 72, 153, 0.8)',
    indeterminateBg:
      'linear-gradient(90deg, transparent 0%, #EC4899 35%, #FFFFFF 75%, transparent 100%)',
    percentClass: 'text-pink-300/80',
  },
  light: {
    overlayBg: '#FFFFFF',
    canvasBg: '#FFFFFF',
    gridStroke: 'rgba(15, 23, 42, 0.08)',
    redBody: 'rgba(220, 38, 38, 0.9)',
    redWick: 'rgba(220, 38, 38, 0.85)',
    redGlow: 'rgba(239, 68, 68, 0.28)',
    bullBody: 'rgba(15, 23, 42, 0.88)',
    bullWick: 'rgba(30, 41, 59, 0.84)',
    bullGlow: 'rgba(59, 130, 246, 0.22)',
    auraGradient:
      'radial-gradient(circle, rgba(79, 70, 229, 0.16) 0%, rgba(236, 72, 153, 0.1) 48%, transparent 74%)',
    outerStops: [
      { offset: '0%', color: '#3730A3', opacity: '0.35' },
      { offset: '52%', color: '#6366F1', opacity: '0.92' },
      { offset: '86%', color: '#EC4899', opacity: '1' },
      { offset: '100%', color: '#BE185D', opacity: '1' },
    ],
    innerStops: [
      { offset: '0%', color: '#1D4ED8', opacity: '0.28' },
      { offset: '55%', color: '#7C3AED', opacity: '0.85' },
      { offset: '100%', color: '#DB2777', opacity: '0.95' },
    ],
    orbitalStops: [
      { offset: '0%', color: '#0F172A', opacity: '0.9' },
      { offset: '45%', color: '#4F46E5', opacity: '0.82' },
      { offset: '100%', color: '#6366F1', opacity: '0' },
    ],
    outerDropShadow: 'drop-shadow(0 0 8px rgba(99, 102, 241, 0.32))',
    innerDropShadow: 'drop-shadow(0 0 6px rgba(124, 58, 237, 0.28))',
    shieldClass:
      'bg-white border-indigo-500/35 shadow-[0_6px_26px_rgba(79,70,229,0.2),inset_0_0_14px_rgba(99,102,241,0.1)]',
    titleGradientClass: 'from-[#0F172A] via-[#4F46E5] to-[#BE185D]',
    titleDropShadow: 'drop-shadow(0 2px 10px rgba(79, 70, 229, 0.16))',
    messageClass: 'text-slate-700',
    trackClass: 'bg-slate-200/90 border-slate-300/90',
    determinateBg: 'linear-gradient(90deg, #2563EB 0%, #6366F1 55%, #EC4899 100%)',
    determinateShadow: '0 0 10px rgba(79, 70, 229, 0.36)',
    indeterminateBg:
      'linear-gradient(90deg, transparent 0%, #2563EB 35%, #7C3AED 75%, transparent 100%)',
    percentClass: 'text-indigo-700',
  },
  dark: {
    overlayBg: '#000000',
    canvasBg: '#000000',
    gridStroke: 'rgba(255, 255, 255, 0.08)',
    redBody: 'rgba(239, 68, 68, 0.95)',
    redWick: 'rgba(239, 68, 68, 0.9)',
    redGlow: 'rgba(239, 68, 68, 0.72)',
    bullBody: 'rgba(255, 255, 255, 0.98)',
    bullWick: 'rgba(255, 255, 255, 0.9)',
    bullGlow: 'rgba(255, 255, 255, 0.65)',
    auraGradient:
      'radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, rgba(186, 230, 253, 0.08) 48%, transparent 74%)',
    outerStops: [
      { offset: '0%', color: '#52525B', opacity: '0.32' },
      { offset: '52%', color: '#D4D4D8', opacity: '0.9' },
      { offset: '86%', color: '#F4F4F5', opacity: '0.98' },
      { offset: '100%', color: '#FFFFFF', opacity: '1' },
    ],
    innerStops: [
      { offset: '0%', color: '#3F3F46', opacity: '0.26' },
      { offset: '55%', color: '#A1A1AA', opacity: '0.8' },
      { offset: '100%', color: '#7DD3FC', opacity: '0.9' },
    ],
    orbitalStops: [
      { offset: '0%', color: '#FFFFFF', opacity: '0.95' },
      { offset: '45%', color: '#BAE6FD', opacity: '0.8' },
      { offset: '100%', color: '#7DD3FC', opacity: '0' },
    ],
    outerDropShadow: 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.48))',
    innerDropShadow: 'drop-shadow(0 0 8px rgba(186, 230, 253, 0.36))',
    shieldClass:
      'bg-black border-white/30 shadow-[0_0_24px_rgba(255,255,255,0.22),inset_0_0_16px_rgba(255,255,255,0.1)]',
    titleGradientClass: 'from-white via-[#E4E4E7] to-[#A1A1AA]',
    titleDropShadow: 'drop-shadow(0 0 12px rgba(255, 255, 255, 0.35))',
    messageClass: 'text-zinc-200/90',
    trackClass: 'bg-white/10 border-white/20',
    determinateBg: 'linear-gradient(90deg, #A1A1AA 0%, #E4E4E7 55%, #FFFFFF 100%)',
    determinateShadow: '0 0 10px rgba(255, 255, 255, 0.65)',
    indeterminateBg:
      'linear-gradient(90deg, transparent 0%, #BAE6FD 35%, #FFFFFF 75%, transparent 100%)',
    percentClass: 'text-zinc-300',
  },
};

const GOLDVEST_LOADER_PALETTE: LoaderThemePalette = {
  overlayBg: '#B45309',
  canvasBg: '#92400E',
  gridStroke: 'rgba(254, 240, 138, 0.14)',
  redBody: 'rgba(220, 38, 38, 0.92)',
  redWick: 'rgba(248, 113, 113, 0.9)',
  redGlow: 'rgba(239, 68, 68, 0.45)',
  bullBody: 'rgba(254, 240, 138, 0.96)',
  bullWick: 'rgba(254, 249, 195, 0.92)',
  bullGlow: 'rgba(250, 204, 21, 0.65)',
  auraGradient:
    'radial-gradient(circle, rgba(254, 240, 138, 0.44) 0%, rgba(250, 204, 21, 0.22) 48%, transparent 74%)',
  outerStops: [
    { offset: '0%', color: '#F59E0B', opacity: '0.45' },
    { offset: '52%', color: '#FDE047', opacity: '0.96' },
    { offset: '86%', color: '#FEF08A', opacity: '1' },
    { offset: '100%', color: '#FFFBEB', opacity: '1' },
  ],
  innerStops: [
    { offset: '0%', color: '#D97706', opacity: '0.35' },
    { offset: '55%', color: '#FACC15', opacity: '0.88' },
    { offset: '100%', color: '#FEF9C3', opacity: '0.98' },
  ],
  orbitalStops: [
    { offset: '0%', color: '#FFFBEB', opacity: '0.98' },
    { offset: '45%', color: '#FEF08A', opacity: '0.88' },
    { offset: '100%', color: '#FACC15', opacity: '0' },
  ],
  outerDropShadow: 'drop-shadow(0 0 11px rgba(254, 240, 138, 0.75))',
  innerDropShadow: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.6))',
  shieldClass:
    'bg-[#78350F] border-[#FEF08A]/70 shadow-[0_0_28px_rgba(254,240,138,0.45),inset_0_0_16px_rgba(250,204,21,0.3)]',
  titleGradientClass: 'from-[#FFFBEB] via-[#FEF08A] to-[#FACC15]',
  titleDropShadow: 'drop-shadow(0 2px 14px rgba(120, 53, 15, 0.55))',
  messageClass: 'text-[#FFFBEB]',
  trackClass: 'bg-amber-950/35 border-[#FEF08A]/40',
  determinateBg: 'linear-gradient(90deg, #F59E0B 0%, #FDE047 55%, #FFFBEB 100%)',
  determinateShadow: '0 0 10px rgba(254, 240, 138, 0.85)',
  indeterminateBg:
    'linear-gradient(90deg, transparent 0%, #FDE047 35%, #FFFBEB 75%, transparent 100%)',
  percentClass: 'text-[#FEF08A]',
};

function buildSpiralPetals(
  count: number,
  rInner: number,
  rOuter: number,
  twistRad: number,
  cx = 160,
  cy = 160
): SpiralPetal[] {
  const petals: SpiralPetal[] = [];
  const step = (Math.PI * 2) / count;
  const rMid1 = rInner + (rOuter - rInner) * 0.34;
  const rMid2 = rInner + (rOuter - rInner) * 0.72;

  for (let i = 0; i < count; i++) {
    const a0 = i * step;
    const a1 = a0 + twistRad * 0.32;
    const a2 = a0 + twistRad * 0.68;
    const a3 = a0 + twistRad;

    const x0 = cx + rInner * Math.cos(a0);
    const y0 = cy + rInner * Math.sin(a0);
    const x1 = cx + rMid1 * Math.cos(a1);
    const y1 = cy + rMid1 * Math.sin(a1);
    const x2 = cx + rMid2 * Math.cos(a2);
    const y2 = cy + rMid2 * Math.sin(a2);
    const x3 = cx + rOuter * Math.cos(a3);
    const y3 = cy + rOuter * Math.sin(a3);

    petals.push({
      id: i,
      d: `M ${x0.toFixed(2)} ${y0.toFixed(2)} C ${x1.toFixed(2)} ${y1.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}, ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    });
  }

  return petals;
}

const CandlestickBackdrop: React.FC<{ active: boolean; palette: LoaderThemePalette }> = ({
  active,
  palette,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef<LoaderThemePalette>(palette);
  paletteRef.current = palette;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    // Initialize rolling candlestick stream
    let nextCandleId = 0;
    const pitch = 34;
    const initialCount = Math.ceil(window.innerWidth / pitch) + 12;
    const candles: Candle[] = [];
    let currentPrice = 0.52;
    let trendMomentum = 0.015;

    const createNextCandle = (): Candle => {
      trendMomentum += (Math.random() - 0.48) * 0.02;
      trendMomentum = Math.max(-0.07, Math.min(0.07, trendMomentum));

      const wave = Math.sin(nextCandleId * 0.35) * 0.04 + trendMomentum;
      const open = Math.max(0.15, Math.min(0.85, currentPrice));
      const close = Math.max(0.12, Math.min(0.88, open + wave + (Math.random() - 0.5) * 0.05));
      const isRed = close < open;

      const bodyHigh = Math.max(open, close);
      const bodyLow = Math.min(open, close);
      const upperWick = 0.025 + Math.random() * 0.04;
      const lowerWick = 0.025 + Math.random() * 0.04;
      const high = Math.min(0.95, bodyHigh + upperWick);
      const low = Math.max(0.05, bodyLow - lowerWick);

      currentPrice = close;
      nextCandleId++;
      return { open, close, high, low, isRed, id: nextCandleId };
    };

    for (let i = 0; i < initialCount; i++) {
      candles.push(createNextCandle());
    }

    let offsetPx = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const p = paletteRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!reducedMotion) {
        offsetPx += dt * 36;
      }

      if (offsetPx >= pitch) {
        offsetPx -= pitch;
        candles.shift();
        candles.push(createNextCandle());
      }

      // Theme-synchronized backdrop fill
      ctx.fillStyle = p.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Distinct professional trading chart grid lines
      const gridCols = width < 640 ? 6 : 10;
      const gridRows = 6;
      ctx.strokeStyle = p.gridStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();

      const colStep = width / gridCols;
      const gridDrift = offsetPx % colStep;
      for (let c = 0; c <= gridCols + 1; c++) {
        const gx = Math.round(c * colStep - gridDrift) + 0.5;
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }

      const rowStep = height / gridRows;
      for (let r = 1; r < gridRows; r++) {
        const gy = Math.round(r * rowStep) + 0.5;
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Render clearly visible candlesticks across upper, middle, and lower areas
      const chartTop = height * 0.08;
      const chartHeight = height * 0.84;
      const bodyW = width < 640 ? 11 : 15;

      for (let i = 0; i < candles.length; i++) {
        const candle = candles[i];
        const centerX = i * pitch - offsetPx + pitch * 0.5 - pitch;

        if (centerX < -50 || centerX > width + 50) continue;

        const yHigh = chartTop + (1 - candle.high) * chartHeight;
        const yLow = chartTop + (1 - candle.low) * chartHeight;
        const yOpen = chartTop + (1 - candle.open) * chartHeight;
        const yClose = chartTop + (1 - candle.close) * chartHeight;

        const bodyTop = Math.min(yOpen, yClose);
        const bodyH = Math.max(5, Math.abs(yClose - yOpen));
        const cx = Math.round(centerX);
        const bx = Math.round(centerX - bodyW / 2);

        // Lightweight outer glow pass (avoids expensive Canvas2D shadowBlur on mobile GPUs)
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = candle.isRed ? p.redGlow : p.bullGlow;
        ctx.fillRect(bx - 2, bodyTop - 2, bodyW + 4, bodyH + 4);
        ctx.globalAlpha = 1;

        ctx.strokeStyle = candle.isRed ? p.redWick : p.bullWick;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, yHigh);
        ctx.lineTo(cx, yLow);
        ctx.stroke();

        ctx.fillStyle = candle.isRed ? p.redBody : p.bullBody;
        ctx.fillRect(bx, bodyTop, bodyW, bodyH);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};

export const NeonTradingLoader: React.FC<NeonTradingLoaderProps> = ({
  visible = true,
  progress,
  statusMessage,
  messages = DEFAULT_LOADING_MESSAGES,
  zIndexClass = 'z-[120]',
}) => {
  const { theme } = useTheme();
  const { isGoldvest } = usePlatform();
  const palette = isGoldvest
    ? GOLDVEST_LOADER_PALETTE
    : LOADER_THEME_PALETTES[theme] ?? LOADER_THEME_PALETTES.default;
  const [msgIndex, setMsgIndex] = useState(0);

  // Build layered curved spiral petals matching the reference Neon Loading Spin video
  const outerPetals = useMemo(() => buildSpiralPetals(18, 72, 138, 0.96, 160, 160), []);
  const innerPetals = useMemo(() => buildSpiralPetals(18, 70, 124, -0.84, 160, 160), []);

  // Rotate loading status messages smoothly when no fixed external progress/message locks them
  useEffect(() => {
    if (!visible || statusMessage) return;
    const timer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % messages.length);
    }, 1400);
    return () => clearInterval(timer);
  }, [visible, statusMessage, messages.length]);

  const activeMessage = useMemo(() => {
    if (statusMessage) return statusMessage;
    if (typeof progress === 'number') {
      if (progress < 22) return messages[0] ?? DEFAULT_LOADING_MESSAGES[0];
      if (progress < 46) return messages[1] ?? DEFAULT_LOADING_MESSAGES[1];
      if (progress < 70) return messages[2] ?? DEFAULT_LOADING_MESSAGES[2];
      if (progress < 92) return messages[3] ?? DEFAULT_LOADING_MESSAGES[3];
      return messages[4] ?? DEFAULT_LOADING_MESSAGES[4];
    }
    return messages[msgIndex % messages.length];
  }, [statusMessage, progress, messages, msgIndex]);

  const clampedProgress =
    typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="B26 BOMBER Loading"
      data-loader-theme={theme}
      style={{ backgroundColor: palette.overlayBg }}
      className={`fixed inset-0 ${zIndexClass} flex flex-col items-center justify-center p-6 select-none overflow-hidden transition-opacity duration-300 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Theme-Synchronized Animated Candlestick Chart Background */}
      <CandlestickBackdrop active={visible} palette={palette} />

      {/* Centered Neon Spiral + Logo + Branding Stack */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-sm w-full">
        {/* Rotating Neon Spiral Ring */}
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
          {/* Soft Outer Aura */}
          <div
            aria-hidden="true"
            className="neon-halo-breath absolute inset-3 rounded-full pointer-events-none"
            style={{
              background: palette.auraGradient,
              filter: 'blur(14px)',
            }}
          />

          {/* Layer 1 & 2: Woven Counter-Rotating Neon Spiral Petals */}
          <svg
            viewBox="0 0 320 320"
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="b26NeonOuterArc" x1="0%" y1="0%" x2="100%" y2="100%">
                {palette.outerStops.map((s) => (
                  <stop
                    key={s.offset}
                    offset={s.offset}
                    stopColor={s.color}
                    stopOpacity={s.opacity}
                  />
                ))}
              </linearGradient>

              <linearGradient id="b26NeonInnerArc" x1="100%" y1="0%" x2="0%" y2="100%">
                {palette.innerStops.map((s) => (
                  <stop
                    key={s.offset}
                    offset={s.offset}
                    stopColor={s.color}
                    stopOpacity={s.opacity}
                  />
                ))}
              </linearGradient>

              <linearGradient id="b26NeonOrbitalSweep" x1="0%" y1="0%" x2="100%" y2="0%">
                {palette.orbitalStops.map((s) => (
                  <stop
                    key={s.offset}
                    offset={s.offset}
                    stopColor={s.color}
                    stopOpacity={s.opacity}
                  />
                ))}
              </linearGradient>
            </defs>

            {/* Inner Counter-Harmonic Lattice Spiral */}
            <g className="neon-spiral-ccw" style={{ filter: palette.innerDropShadow }}>
              {innerPetals.map((petal) => (
                <path
                  key={`inner-${petal.id}`}
                  d={petal.d}
                  fill="none"
                  stroke="url(#b26NeonInnerArc)"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              ))}
            </g>

            {/* Primary Clockwise Luminous Spiral */}
            <g className="neon-spiral-cw" style={{ filter: palette.outerDropShadow }}>
              {outerPetals.map((petal) => (
                <React.Fragment key={`outer-${petal.id}`}>
                  <path
                    d={petal.d}
                    fill="none"
                    stroke="url(#b26NeonOuterArc)"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    opacity="0.52"
                  />
                  <path
                    d={petal.d}
                    fill="none"
                    stroke="url(#b26NeonOuterArc)"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    opacity="0.96"
                  />
                </React.Fragment>
              ))}
            </g>

            {/* Subtle Fast Energy Ring Framing the Center Core */}
            <g className="neon-orbital-sweep">
              <circle
                cx="160"
                cy="160"
                r="70"
                fill="none"
                stroke="url(#b26NeonOrbitalSweep)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="118 322"
              />
            </g>
          </svg>

          {/* Theme-Synchronized Core Shield + Centered Actual B26 BOMBER Logo */}
          <div
            className={`relative z-10 w-[118px] h-[118px] sm:w-[132px] sm:h-[132px] rounded-full flex items-center justify-center p-1.5 border ${palette.shieldClass}`}
          >
            <img
              src={isGoldvest ? GOLDVEST_LOGO_SRC : B26_LOGO_SRC}
              alt={isGoldvest ? 'B26 GOLDVEST' : 'B26 BOMBER'}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-contain select-none pointer-events-none"
            />
          </div>
        </div>

        {/* Exact Brand Title & Smooth Status Messages Under Main Animation */}
        <div className="mt-5 space-y-2.5 w-full max-w-[270px]">
          <h1
            className={`font-display text-2xl sm:text-[26px] font-black tracking-[0.16em] uppercase bg-gradient-to-r ${palette.titleGradientClass} bg-clip-text text-transparent`}
            style={{
              filter: palette.titleDropShadow,
            }}
          >
            {isGoldvest ? 'B26 GOLDVEST' : 'B26 BOMBER'}
          </h1>

          {/* Smooth Cross-Fading Genuine Loading Message */}
          <div className="min-h-[20px] flex items-center justify-center">
            <p
              key={activeMessage}
              className={`text-xs sm:text-[13px] font-medium tracking-wide animate-page-enter ${palette.messageClass}`}
            >
              {activeMessage}
            </p>
          </div>

          {/* Subtle Neon Progress Bar (Determinate or Smooth Indeterminate) */}
          <div className="pt-1 space-y-1.5">
            <div className={`relative h-1.5 w-full rounded-full overflow-hidden border ${palette.trackClass}`}>
              {clampedProgress !== null ? (
                <div
                  className="h-full w-full rounded-full origin-left will-change-transform transition-transform duration-150 ease-out"
                  style={{
                    transform: `scaleX(${clampedProgress / 100})`,
                    background: palette.determinateBg,
                    boxShadow: palette.determinateShadow,
                  }}
                />
              ) : (
                <div
                  className="neon-indeterminate-bar h-full w-1/2 rounded-full"
                  style={{
                    background: palette.indeterminateBg,
                  }}
                />
              )}
            </div>

            {clampedProgress !== null && (
              <div className={`font-mono-tabular text-[11px] font-semibold tracking-wider ${palette.percentClass}`}>
                {clampedProgress}%
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
