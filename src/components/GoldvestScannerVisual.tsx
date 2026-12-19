import React, { useEffect, useRef } from 'react';

export interface GoldvestScanCandle {
  open: number;
  high: number;
  low: number;
  close: number;
}

interface GoldvestScannerVisualProps {
  variant: 'live' | 'future';
  progress: number;
  candles: GoldvestScanCandle[];
  elapsedSec?: number;
}

interface GoldParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  depth: number;
  star: boolean;
}

interface Shockwave {
  radius: number;
  alpha: number;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rotation: number
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotation + (i * Math.PI) / 4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rotateAndProjectVec3(
  v: Vec3,
  rx: number,
  ry: number,
  rz: number,
  cx: number,
  cy: number,
  scale: number,
  fov = 220
): { x: number; y: number; z: number } {
  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = v.y * cosX - v.z * sinX;
  const z1 = v.y * sinX + v.z * cosX;

  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = v.x * cosY + z1 * sinY;
  const z2 = -v.x * sinY + z1 * cosY;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x2 * cosZ - y1 * sinZ;
  const y3 = x2 * sinZ + y1 * cosZ;

  const persp = fov / Math.max(40, fov - z2 * scale);
  return {
    x: cx + x3 * scale * persp,
    y: cy + y3 * scale * persp,
    z: z2,
  };
}

const OCTAHEDRON_VERTS: Vec3[] = [
  { x: 0, y: -1, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 0, z: -1 },
  { x: 0, y: 1, z: 0 },
];

const OCTAHEDRON_EDGES: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [5, 1], [5, 2], [5, 3], [5, 4],
  [1, 2], [2, 3], [3, 4], [4, 1],
];

const CUBE_VERTS: Vec3[] = [
  { x: -0.72, y: -0.72, z: -0.72 },
  { x: 0.72, y: -0.72, z: -0.72 },
  { x: 0.72, y: 0.72, z: -0.72 },
  { x: -0.72, y: 0.72, z: -0.72 },
  { x: -0.72, y: -0.72, z: 0.72 },
  { x: 0.72, y: -0.72, z: 0.72 },
  { x: 0.72, y: 0.72, z: 0.72 },
  { x: -0.72, y: 0.72, z: 0.72 },
];

const CUBE_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export const GoldvestScannerVisual: React.FC<GoldvestScannerVisualProps> = ({
  variant,
  progress,
  candles,
  elapsedSec = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const elapsedRef = useRef(elapsedSec);
  elapsedRef.current = elapsedSec;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cachedW = canvas.clientWidth || 300;
    let cachedH = canvas.clientHeight || 136;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      cachedW = rect.width;
      cachedH = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(cachedW * dpr);
      const th = Math.round(cachedH * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    };

    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(canvas);

    // Fixed GPU-friendly particle pool (22 for extreme live, 40 for extreme future)
    const particleCount = variant === 'future' ? 40 : 22;
    const particles: GoldParticle[] = Array.from({ length: particleCount }, (_, idx) => {
      const depth = 0.4 + ((idx * 17) % 10) / 10;
      return {
        x: ((idx * 37 + 19) % 100) / 100,
        y: ((idx * 53 + 11) % 100) / 100,
        r: (0.85 + (idx % 4) * 0.5) * depth,
        vx: (idx % 2 === 0 ? 1 : -1) * (0.014 + (idx % 4) * 0.006) * depth,
        vy: -(0.018 + (idx % 3) * 0.012) * depth,
        phase: idx * 0.65,
        depth,
        star: variant === 'future' ? idx % 4 === 0 : idx % 6 === 0,
      };
    });

    const shockwaves: Shockwave[] =
      variant === 'future'
        ? [
            { radius: 0, alpha: 0.85 },
            { radius: 0.33, alpha: 0.55 },
            { radius: 0.66, alpha: 0.35 },
          ]
        : [
            { radius: 0, alpha: 0.7 },
            { radius: 0.5, alpha: 0.35 },
          ];

    let rafId = 0;
    let lastTime = performance.now();
    let t = 0;

    const renderLive = (dt: number) => {
      const w = cachedW;
      const h = cachedH;
      const cx = w * 0.5;
      const cy = h * 0.48;
      const pctRatio = Math.max(0, Math.min(1, progressRef.current / 100));
      const energyBoost = 1 + pctRatio * 0.78;
      const scanWave = (Math.sin(t * 1.45) + 1) * 0.5;
      const sweepX = w * 0.05 + scanWave * (w * 0.9);
      const baseR = Math.min(h * 0.34, 48);

      // 1. Deep Bullion Reactor Atmospheric Radial Vault
      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.68);
      bgGrad.addColorStop(0, `rgba(194, 132, 24, ${(0.24 + pctRatio * 0.16).toFixed(2)})`);
      bgGrad.addColorStop(0.38, 'rgba(66, 38, 6, 0.38)');
      bgGrad.addColorStop(0.76, 'rgba(18, 10, 2, 0.76)');
      bgGrad.addColorStop(1, 'rgba(8, 4, 1, 0.94)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. 3D Perspective Liquidity Floor Grid + Upper Meridians
      const horizonY = h * 0.58;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.13)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      const rayCount = 12;
      for (let i = -rayCount / 2; i <= rayCount / 2; i++) {
        const bottomX = cx + i * (w / (rayCount * 0.7));
        ctx.moveTo(cx, horizonY);
        ctx.lineTo(bottomX, h + 4);
      }
      ctx.stroke();

      const scrollPhase = (t * 0.72) % 1;
      for (let i = 0; i < 6; i++) {
        const raw = (i + scrollPhase) / 6;
        const depth = raw * raw;
        const gy = horizonY + depth * (h - horizonY);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.04 + depth * 0.2).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(253, 230, 138, 0.06)';
      ctx.beginPath();
      for (let c = 1; c < 8; c++) {
        const gx = (c / 8) * w;
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, horizonY);
      }
      ctx.stroke();

      const horGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
      horGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      horGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.48)');
      horGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.strokeStyle = horGrad;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.stroke();
      ctx.restore();

      // 3. Real Market Candlesticks with Volumetric Beam Ignition
      const list = candlesRef.current.slice(-22);
      if (list.length >= 2) {
        let minLow = Infinity;
        let maxHigh = -Infinity;
        for (const c of list) {
          if (c.low < minLow) minLow = c.low;
          if (c.high > maxHigh) maxHigh = c.high;
        }
        const span = Math.max(maxHigh - minLow, 0.0001);
        const padY = 14;
        const usableH = h - padY * 2 - 14;
        const stepX = w / list.length;

        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const kx = stepX * i + stepX * 0.5;
          const distToBeam = Math.abs(kx - sweepX);
          const flare = Math.max(0, 1 - distToBeam / 36);
          const yHigh = padY + ((maxHigh - c.high) / span) * usableH;
          const yLow = padY + ((maxHigh - c.low) / span) * usableH;
          const yOpen = padY + ((maxHigh - c.open) / span) * usableH;
          const yClose = padY + ((maxHigh - c.close) / span) * usableH;
          const bullish = c.close >= c.open;

          if (flare > 0.14) {
            ctx.fillStyle = `rgba(254, 249, 195, ${(flare * 0.16).toFixed(2)})`;
            ctx.fillRect(kx - stepX * 0.4, 0, stepX * 0.8, h);
          }

          ctx.strokeStyle = bullish
            ? `rgba(254, 240, 138, ${(0.36 + flare * 0.6).toFixed(2)})`
            : `rgba(248, 113, 113, ${(0.32 + flare * 0.56).toFixed(2)})`;
          ctx.lineWidth = 1.15 + flare * 0.9;
          ctx.beginPath();
          ctx.moveTo(kx, yHigh);
          ctx.lineTo(kx, yLow);
          ctx.stroke();

          const bTop = Math.min(yOpen, yClose);
          const bH = Math.max(2.5, Math.abs(yClose - yOpen));
          const bW = Math.min(7, Math.max(3.4, stepX * 0.48));
          const cGrad = ctx.createLinearGradient(0, bTop, 0, bTop + bH);
          if (bullish) {
            cGrad.addColorStop(0, flare > 0.35 ? '#FFFBEB' : `rgba(254, 240, 138, ${(0.46 + flare * 0.48).toFixed(2)})`);
            cGrad.addColorStop(1, `rgba(217, 119, 6, ${(0.3 + flare * 0.48).toFixed(2)})`);
          } else {
            cGrad.addColorStop(0, flare > 0.35 ? '#FEE2E2' : `rgba(248, 113, 113, ${(0.38 + flare * 0.46).toFixed(2)})`);
            cGrad.addColorStop(1, `rgba(153, 27, 27, ${(0.24 + flare * 0.44).toFixed(2)})`);
          }
          ctx.fillStyle = cGrad;
          ctx.fillRect(kx - bW * 0.5, bTop, bW, bH);
        }
      }

      // 4. Lower Horizon 24K Liquidity Equalizer Spectrum Bars
      const barCount = 26;
      const barSlot = w / barCount;
      const barW = Math.max(2, barSlot * 0.5);
      for (let i = 0; i < barCount; i++) {
        const wave =
          0.32 +
          0.36 * Math.sin(t * 4.1 * energyBoost + i * 0.45) +
          0.32 * Math.cos(t * 2.5 - i * 0.28);
        const bh = Math.max(3.5, wave * 19);
        const bx = i * barSlot + (barSlot - barW) * 0.5;
        const by = h - bh;
        const grad = ctx.createLinearGradient(0, by, 0, h);
        grad.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
        grad.addColorStop(0.25, 'rgba(250, 204, 21, 0.56)');
        grad.addColorStop(1, 'rgba(180, 83, 9, 0.12)');
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by, barW, bh);
      }

      // Additive Energy Layer (GPU-friendly luxury glow)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 5. Dual Liquid-Gold Order-Flow Ribbons + Area Aura
      const ribbonY = (normX: number, ampScale: number, phaseShift: number) => {
        const p1 = Math.sin(normX * Math.PI * 3.1 - t * 2.9 * energyBoost + phaseShift);
        const p2 = Math.cos(normX * Math.PI * 5.4 + t * 1.9 + phaseShift * 0.5);
        return cy + (p1 * 0.64 + p2 * 0.36) * (h * 0.19 * ampScale);
      };

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = ribbonY(x / w, 1, 0);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const waveFill = ctx.createLinearGradient(0, cy - h * 0.22, 0, h);
      waveFill.addColorStop(0, 'rgba(250, 204, 21, 0.16)');
      waveFill.addColorStop(0.55, 'rgba(180, 83, 9, 0.05)');
      waveFill.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = waveFill;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = ribbonY(x / w, 0.72, 1.85);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.44)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const y = ribbonY(x / w, 1, 0);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.3)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.94)';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // 6. Live Pulse Shockwave Rings
      for (const sw of shockwaves) {
        if (!reducedMotion) {
          sw.radius += dt * (0.56 * energyBoost);
          if (sw.radius > 1) sw.radius -= 1;
        }
        const rr = baseR * 0.48 + sw.radius * (w * 0.34);
        const fade = Math.sin(sw.radius * Math.PI) * 0.34;
        if (fade > 0.01) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${fade.toFixed(2)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 7. Central Live AI Pulse Core Glow + Precision Reactor Ring
      const coreGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, baseR * 1.4);
      coreGlow.addColorStop(0, `rgba(255, 251, 235, ${(0.26 + pctRatio * 0.18).toFixed(2)})`);
      coreGlow.addColorStop(0.32, 'rgba(250, 204, 21, 0.24)');
      coreGlow.addColorStop(0.7, 'rgba(217, 119, 6, 0.07)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Precision 36-tick outer bezel
      const outerR = baseR * 1.02;
      const outerRot = t * 0.42 * energyBoost;
      for (let i = 0; i < 36; i++) {
        const a = outerRot + (i * Math.PI * 2) / 36;
        const isMajor = i % 3 === 0;
        const r1 = outerR - (isMajor ? 4.5 : 2);
        const r2 = outerR + (isMajor ? 2 : 0.6);
        ctx.strokeStyle = isMajor ? 'rgba(254, 249, 195, 0.76)' : 'rgba(245, 158, 11, 0.34)';
        ctx.lineWidth = isMajor ? 1.4 : 0.85;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }

      // Counter-rotating dual arcs with star tips
      const midR = baseR * 0.8;
      const midRot = -t * 1.05 * energyBoost;
      for (let s = 0; s < 2; s++) {
        const startA = midRot + s * Math.PI;
        const endA = startA + Math.PI * 0.62;
        ctx.strokeStyle = s === 0 ? 'rgba(255, 251, 235, 0.85)' : 'rgba(250, 204, 21, 0.62)';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(cx, cy, midR, startA, endA);
        ctx.stroke();

        const dx = cx + Math.cos(endA) * midR;
        const dy = cy + Math.sin(endA) * midR;
        ctx.fillStyle = '#FFFBEB';
        drawFourPointStar(ctx, dx, dy, 4, 1.2, t * 2.8 + s);
      }

      // Tilted high-speed liquidity comet ellipse
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.34 + Math.sin(t * 0.6) * 0.12);
      const rx = baseR * 1.24;
      const ry = baseR * 0.34;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      const cometHead = t * 2.55 * energyBoost;
      for (let k = 0; k < 8; k++) {
        const ta = cometHead - k * 0.14;
        const px = Math.cos(ta) * rx;
        const py = Math.sin(ta) * ry;
        const alpha = (1 - k / 8) * 0.88;
        const rad = (1 - k / 10) * (k === 0 ? 3.1 : 2);
        ctx.fillStyle = k === 0 ? `rgba(255, 251, 235, ${alpha.toFixed(2)})` : `rgba(250, 204, 21, ${(alpha * 0.65).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Live progress reactor arc & diamond spark
      const progR = baseR * 0.58;
      const startProg = -Math.PI / 2;
      const endProg = startProg + Math.max(0.08, pctRatio) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, progR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, progR, startProg, endProg);
      ctx.stroke();

      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, progR, startProg, endProg);
      ctx.stroke();

      const pHeadX = cx + Math.cos(endProg) * progR;
      const pHeadY = cy + Math.sin(endProg) * progR;
      ctx.fillStyle = '#FFFFFF';
      drawFourPointStar(ctx, pHeadX, pHeadY, 5.5, 1.6, t * 4);

      // Center beating bullion diamond core
      const pulse = 0.9 + 0.16 * Math.abs(Math.sin(t * 4.8 * energyBoost));
      const dSize = baseR * 0.22 * pulse;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 1.1);
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.92)';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.46)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -dSize);
      ctx.lineTo(dSize * 0.82, 0);
      ctx.lineTo(0, dSize);
      ctx.lineTo(-dSize * 0.82, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 8. Volumetric Scan Beam & Wave Intersection Star
      const coneW = 42;
      const beamGrad = ctx.createLinearGradient(sweepX - coneW, 0, sweepX + coneW, 0);
      beamGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      beamGrad.addColorStop(0.42, 'rgba(250, 204, 21, 0.14)');
      beamGrad.addColorStop(0.5, 'rgba(255, 251, 235, 0.42)');
      beamGrad.addColorStop(0.58, 'rgba(250, 204, 21, 0.14)');
      beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sweepX - coneW, 0, coneW * 2, h);

      ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(sweepX, 4);
      ctx.lineTo(sweepX, h - 4);
      ctx.stroke();

      const hitY = ribbonY(sweepX / w, 1, 0);
      ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
      drawFourPointStar(ctx, sweepX, hitY, 8.8, 2, t * 2.5);

      // Synchronized ribbon progress beacon
      const headX = Math.max(10, Math.min(w - 10, pctRatio * w));
      const headY = ribbonY(headX / w, 1, 0);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.beginPath();
      ctx.arc(headX, headY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(headX, headY, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // 9. Depth-Layered 24K Gold Dust & Twinkling Stars
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx * dt * energyBoost;
          p.y += p.vy * dt * energyBoost;
          if (p.x < 0) p.x += 1;
          if (p.x > 1) p.x -= 1;
          if (p.y < 0) p.y += 1;
        }
        const px = p.x * w;
        const py = p.y * h;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2 + p.phase));
        if (p.star) {
          ctx.fillStyle = `rgba(255, 251, 235, ${(tw * 0.92).toFixed(2)})`;
          drawFourPointStar(ctx, px, py, p.r * 3, p.r * 0.72, t * 1.5 + p.phase);
        } else {
          ctx.fillStyle = `rgba(254, 240, 138, ${(tw * 0.8).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // 10. Precision Machined-Gold Corner Brackets
      const bracketLen = 10;
      const bp = 7;
      const bAlpha = 0.52 + 0.25 * Math.sin(t * 2.6);
      ctx.strokeStyle = `rgba(254, 240, 138, ${bAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(bp, bp + bracketLen);
      ctx.lineTo(bp, bp);
      ctx.lineTo(bp + bracketLen, bp);
      ctx.moveTo(w - bp - bracketLen, bp);
      ctx.lineTo(w - bp, bp);
      ctx.lineTo(w - bp, bp + bracketLen);
      ctx.moveTo(bp, h - bp - bracketLen);
      ctx.lineTo(bp, h - bp);
      ctx.lineTo(bp + bracketLen, h - bp);
      ctx.moveTo(w - bp - bracketLen, h - bp);
      ctx.lineTo(w - bp, h - bp);
      ctx.lineTo(w - bp, h - bp - bracketLen);
      ctx.stroke();
    };

    const renderFutureExtreme = (dt: number) => {
      const w = cachedW;
      const h = cachedH;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const pctRatio = Math.max(0, Math.min(1, progressRef.current / 100));
      const lockInSurge = pctRatio > 0.72 ? (pctRatio - 0.72) / 0.28 : 0;
      const energyBoost = 1 + pctRatio * 1.15;
      const scanWave = (Math.sin(t * 1.32) + 1) * 0.5;
      const sweepX = w * 0.05 + scanWave * (w * 0.9);
      const baseR = Math.min(h * 0.4, 64);

      // 1. Deep Obsidian-Bullion Atmospheric Core Backdrop
      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.72);
      bgGrad.addColorStop(0, `rgba(202, 138, 28, ${(0.34 + pctRatio * 0.2).toFixed(2)})`);
      bgGrad.addColorStop(0.32, 'rgba(84, 48, 8, 0.45)');
      bgGrad.addColorStop(0.72, 'rgba(22, 12, 3, 0.8)');
      bgGrad.addColorStop(1, 'rgba(7, 4, 1, 0.96)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Dual-Plane 3D Cyber-Chronos Tunnel Grid (Floor + Mirrored Ceiling Horizon)
      const horizonY = h * 0.53;
      ctx.save();
      ctx.lineWidth = 0.8;
      const rayCount = 14;
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.14)';
      ctx.beginPath();
      for (let i = -rayCount / 2; i <= rayCount / 2; i++) {
        const edgeX = cx + i * (w / (rayCount * 0.65));
        // Floor perspective rays
        ctx.moveTo(cx, horizonY);
        ctx.lineTo(edgeX, h + 4);
        // Subtle ceiling perspective rays
        ctx.moveTo(cx, horizonY);
        ctx.lineTo(edgeX, -4);
      }
      ctx.stroke();

      // Quadratic scrolling depth waves on both floor & ceiling
      const scrollPhase = (t * 0.65 * energyBoost) % 1;
      for (let i = 0; i < 6; i++) {
        const raw = (i + scrollPhase) / 6;
        const depth = raw * raw;
        const floorY = horizonY + depth * (h - horizonY);
        const ceilY = horizonY - depth * horizonY;
        const alpha = (0.04 + depth * 0.2).toFixed(2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(w, floorY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 199, 138, ${(Number(alpha) * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, ceilY);
        ctx.lineTo(w, ceilY);
        ctx.stroke();
      }

      // Luminous horizon vanishing beam
      const horGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
      horGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      horGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.45 + lockInSurge * 0.35).toFixed(2)})`);
      horGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.strokeStyle = horGrad;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.stroke();
      ctx.restore();

      // 3. Real Candles (Left 72%) + Predictive Future Trajectory Zone (Right 28%)
      const list = candlesRef.current.slice(-20);
      if (list.length >= 2) {
        let minLow = Infinity;
        let maxHigh = -Infinity;
        for (const c of list) {
          if (c.low < minLow) minLow = c.low;
          if (c.high > maxHigh) maxHigh = c.high;
        }
        const span = Math.max(maxHigh - minLow, 0.0001);
        const padY = 18;
        const usableH = h - padY * 2 - 12;
        const liveZoneW = w * 0.72;
        const stepX = liveZoneW / list.length;

        let lastCloseX = liveZoneW;
        let lastCloseY = cy;
        let momentum = 0;

        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const kx = stepX * i + stepX * 0.55;
          const distToBeam = Math.abs(kx - sweepX);
          const flare = Math.max(0, 1 - distToBeam / 34);
          const yHigh = padY + ((maxHigh - c.high) / span) * usableH;
          const yLow = padY + ((maxHigh - c.low) / span) * usableH;
          const yOpen = padY + ((maxHigh - c.open) / span) * usableH;
          const yClose = padY + ((maxHigh - c.close) / span) * usableH;
          const bullish = c.close >= c.open;

          if (i === list.length - 1) {
            lastCloseX = kx;
            lastCloseY = yClose;
          }
          if (i >= list.length - 4) {
            momentum += bullish ? -1 : 1;
          }

          if (flare > 0.14) {
            ctx.fillStyle = `rgba(254, 249, 195, ${(flare * 0.18).toFixed(2)})`;
            ctx.fillRect(kx - stepX * 0.42, 0, stepX * 0.84, h);
          }

          ctx.strokeStyle = bullish
            ? `rgba(254, 240, 138, ${(0.36 + flare * 0.62).toFixed(2)})`
            : `rgba(248, 113, 113, ${(0.32 + flare * 0.6).toFixed(2)})`;
          ctx.lineWidth = 1.1 + flare * 1.1;
          ctx.beginPath();
          ctx.moveTo(kx, yHigh);
          ctx.lineTo(kx, yLow);
          ctx.stroke();

          const bTop = Math.min(yOpen, yClose);
          const bH = Math.max(2.6, Math.abs(yClose - yOpen));
          const bW = Math.min(6.8, Math.max(3.2, stepX * 0.48));
          const cGrad = ctx.createLinearGradient(0, bTop, 0, bTop + bH);
          if (bullish) {
            cGrad.addColorStop(0, flare > 0.35 ? '#FFFBEB' : `rgba(254, 240, 138, ${(0.44 + flare * 0.5).toFixed(2)})`);
            cGrad.addColorStop(1, `rgba(217, 119, 6, ${(0.28 + flare * 0.5).toFixed(2)})`);
          } else {
            cGrad.addColorStop(0, flare > 0.35 ? '#FEE2E2' : `rgba(248, 113, 113, ${(0.38 + flare * 0.5).toFixed(2)})`);
            cGrad.addColorStop(1, `rgba(153, 27, 27, ${(0.24 + flare * 0.45).toFixed(2)})`);
          }
          ctx.fillStyle = cGrad;
          ctx.fillRect(kx - bW * 0.5, bTop, bW, bH);
        }

        // Chronos Future Horizon Projection Spline + Ghost Candles (Right 28%)
        const futureEndX = w - 12;
        const projDeltaY = Math.max(-usableH * 0.32, Math.min(usableH * 0.32, momentum * 7));
        const futureEndY = Math.max(
          padY + 8,
          Math.min(h - padY - 8, lastCloseY + projDeltaY + Math.sin(t * 2.2) * 5)
        );

        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -t * 24;
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.55 + pctRatio * 0.38).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lastCloseX, lastCloseY);
        ctx.bezierCurveTo(
          lastCloseX + (futureEndX - lastCloseX) * 0.45,
          lastCloseY,
          lastCloseX + (futureEndX - lastCloseX) * 0.55,
          futureEndY,
          futureEndX,
          futureEndY
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost future forecast candles along projected curve
        for (let g = 1; g <= 4; g++) {
          const u = g / 4.4;
          const gx = lastCloseX + (futureEndX - lastCloseX) * u;
          const gy =
            lastCloseY +
            (futureEndY - lastCloseY) * u +
            Math.sin(t * 3 + g * 1.4) * 3.5;
          const ghostH = 10 + (g % 2) * 6;
          ctx.strokeStyle = `rgba(224, 199, 138, ${(0.35 + (g / 4) * 0.35).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - 2.5, gy - ghostH * 0.5, 5, ghostH);
        }

        // Pulsing Target Lock Diamond at End of Future Projection
        const targetPulse = 4.5 + Math.sin(t * 5) * 1.3;
        ctx.fillStyle = '#FFFBEB';
        drawFourPointStar(ctx, futureEndX, futureEndY, targetPulse * 1.4, targetPulse * 0.45, t * 2);
        ctx.restore();
      }

      // Additive volumetric optical bloom layer
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 4. Rotating Volumetric God-Ray Cones from Sovereign Core
      const raySpin = t * 0.24 * energyBoost;
      for (let rIdx = 0; rIdx < 6; rIdx++) {
        const a = raySpin + (rIdx * Math.PI) / 3;
        const spread = 0.14 + lockInSurge * 0.05;
        const reach = w * 0.62;
        const x1 = cx + Math.cos(a - spread) * reach;
        const y1 = cy + Math.sin(a - spread) * reach;
        const x2 = cx + Math.cos(a + spread) * reach;
        const y2 = cy + Math.sin(a + spread) * reach;
        const rayGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, reach);
        rayGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.1 + lockInSurge * 0.08).toFixed(2)})`);
        rayGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.04)');
        rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
      }

      // 5. Dual Harmonic Molten-Gold Horizon Energy Ribbons
      const getWaveY = (u: number, phaseOffset: number, ampScale: number) =>
        cy +
        Math.sin(u * Math.PI * 2.8 - t * 2.85 * energyBoost + phaseOffset) * (h * 0.17 * ampScale) +
        Math.cos(u * Math.PI * 5.6 + t * 1.9 + phaseOffset * 0.7) * (h * 0.055 * ampScale);

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = getWaveY(x / w, 0, 1);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const waveFill = ctx.createLinearGradient(0, cy - h * 0.25, 0, h);
      waveFill.addColorStop(0, 'rgba(250, 204, 21, 0.18)');
      waveFill.addColorStop(0.55, 'rgba(180, 83, 9, 0.07)');
      waveFill.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = waveFill;
      ctx.fill();

      // Counter-phase bronze-gold wave
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = getWaveY(x / w, 2.35, 0.7);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Primary molten-gold aura + bright champagne filament
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const y = getWaveY(x / w, 0, 1);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.96)';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // 6. Triple Expanding Chronos Sonar Shockwaves
      for (const sw of shockwaves) {
        if (!reducedMotion) {
          sw.radius += dt * (0.56 * energyBoost);
          if (sw.radius > 1) sw.radius -= 1;
        }
        const rr = baseR * 0.42 + sw.radius * (w * 0.4);
        const fade = Math.sin(sw.radius * Math.PI) * (0.32 + lockInSurge * 0.16);
        if (fade > 0.01) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${fade.toFixed(2)})`;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 7. Central Quantum Vault Radial Bloom
      const coreGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, baseR * 1.55);
      coreGlow.addColorStop(0, `rgba(255, 251, 235, ${(0.34 + pctRatio * 0.24).toFixed(2)})`);
      coreGlow.addColorStop(0.26, 'rgba(250, 204, 21, 0.32)');
      coreGlow.addColorStop(0.62, 'rgba(217, 119, 6, 0.1)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // 8. Outer 60-Tick Precision Astrolabe Chronometer Ring
      const outerR = baseR * 1.08;
      const outerRot = t * 0.38 * energyBoost;
      for (let i = 0; i < 60; i++) {
        const a = outerRot + (i * Math.PI * 2) / 60;
        const isMajor = i % 5 === 0;
        const r1 = outerR - (isMajor ? 6 : 2.5);
        const r2 = outerR + (isMajor ? 3 : 0.8);
        ctx.strokeStyle = isMajor
          ? 'rgba(255, 251, 235, 0.88)'
          : 'rgba(245, 158, 11, 0.38)';
        ctx.lineWidth = isMajor ? 1.65 : 0.9;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }

      // 9. Counter-Rotating Segmented Bullion Arcs + Cardinal Star Caps
      const midR = baseR * 0.86;
      const midRot = -t * 1.02 * energyBoost;
      for (let s = 0; s < 4; s++) {
        const startA = midRot + (s * Math.PI * 2) / 4;
        const endA = startA + Math.PI * 0.32;
        ctx.strokeStyle = s % 2 === 0 ? 'rgba(255, 251, 235, 0.9)' : 'rgba(250, 204, 21, 0.68)';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(cx, cy, midR, startA, endA);
        ctx.stroke();

        const dx = cx + Math.cos(endA) * midR;
        const dy = cy + Math.sin(endA) * midR;
        ctx.fillStyle = '#FFFBEB';
        drawFourPointStar(ctx, dx, dy, 4.4, 1.35, t * 2.8 + s);
      }

      // 10. Triple Tilted 3D Gyroscopic Orbital Tracks + Trailing Plasma Comets
      const orbitDefs = [
        { rx: baseR * 1.24, ry: baseR * 0.36, tilt: 0.38 + Math.sin(t * 0.55) * 0.16, speed: 2.35, phase: 0 },
        { rx: baseR * 1.15, ry: baseR * 0.31, tilt: -0.5 + Math.cos(t * 0.5) * 0.16, speed: -1.95, phase: 2.1 },
        { rx: baseR * 0.98, ry: baseR * 0.28, tilt: 1.48 + Math.sin(t * 0.35) * 0.1, speed: 1.65, phase: 4.2 },
      ];

      const cometPositions: Array<{ x: number; y: number }> = [];
      for (const orb of orbitDefs) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(orb.tilt);

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, orb.rx, orb.ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        const headA = t * orb.speed * energyBoost + orb.phase;
        const hx = Math.cos(headA) * orb.rx;
        const hy = Math.sin(headA) * orb.ry;
        const cosT = Math.cos(orb.tilt);
        const sinT = Math.sin(orb.tilt);
        cometPositions.push({
          x: cx + hx * cosT - hy * sinT,
          y: cy + hx * sinT + hy * cosT,
        });

        for (let k = 0; k < 10; k++) {
          const tailA = headA - k * 0.13 * Math.sign(orb.speed);
          const px = Math.cos(tailA) * orb.rx;
          const py = Math.sin(tailA) * orb.ry;
          const alpha = (1 - k / 10) * 0.92;
          const rad = (1 - k / 11) * (k === 0 ? 3.4 : 2.15);
          ctx.fillStyle =
            k === 0
              ? `rgba(255, 251, 235, ${alpha.toFixed(2)})`
              : `rgba(250, 204, 21, ${(alpha * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Intermittent Gold Plasma Lightning Arcs from Core to Orbital Comets
      for (let cIdx = 0; cIdx < cometPositions.length; cIdx++) {
        const pulseGate = Math.sin(t * 7.5 + cIdx * 2.3);
        if (pulseGate > 0.35) {
          const target = cometPositions[cIdx];
          const midX = (cx + target.x) * 0.5 + Math.sin(t * 28 + cIdx) * 8;
          const midY = (cy + target.y) * 0.5 + Math.cos(t * 24 + cIdx) * 8;
          ctx.strokeStyle = `rgba(255, 251, 235, ${(pulseGate * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(midX, midY);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
        }
      }

      // 11. Progress Reactor Ring + Lock-In Surge Ring
      const progR = baseR * 0.68;
      const startProg = -Math.PI / 2;
      const endProg = startProg + Math.max(0.08, pctRatio) * Math.PI * 2;

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, progR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, progR, startProg, endProg);
      ctx.stroke();

      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, progR, startProg, endProg);
      ctx.stroke();

      const pHeadX = cx + Math.cos(endProg) * progR;
      const pHeadY = cy + Math.sin(endProg) * progR;
      ctx.fillStyle = '#FFFFFF';
      drawFourPointStar(ctx, pHeadX, pHeadY, 6.8, 1.9, t * 4.2);

      // 12. TRUE 3D ROTATING QUANTUM TESSERACT / OCTAHEDRON PRISM CORE
      const cubeScale = baseR * (0.44 + lockInSurge * 0.04);
      const projCube = CUBE_VERTS.map((v) =>
        rotateAndProjectVec3(v, t * 0.72 * energyBoost, t * 1.05 * energyBoost, t * 0.35, cx, cy, cubeScale)
      );
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.42 + pctRatio * 0.32).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const [a, b] of CUBE_EDGES) {
        ctx.moveTo(projCube[a].x, projCube[a].y);
        ctx.lineTo(projCube[b].x, projCube[b].y);
      }
      ctx.stroke();

      const octScale = baseR * (0.42 + 0.05 * Math.sin(t * 4 * energyBoost));
      const projOct = OCTAHEDRON_VERTS.map((v) =>
        rotateAndProjectVec3(v, -t * 1.15 * energyBoost, t * 1.45 * energyBoost, t * 0.65, cx, cy, octScale)
      );
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.94)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const [a, b] of OCTAHEDRON_EDGES) {
        ctx.moveTo(projOct[a].x, projOct[a].y);
        ctx.lineTo(projOct[b].x, projOct[b].y);
      }
      ctx.stroke();

      // Vertex energy nodes on the 3D octahedron
      ctx.fillStyle = '#FFFBEB';
      for (const pt of projOct) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.z > 0 ? 2.2 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 13. High-Intensity Volumetric Laser Scan Curtain + Crosshair Target Lock
      const coneW = 52;
      const beamGrad = ctx.createLinearGradient(sweepX - coneW, 0, sweepX + coneW, 0);
      beamGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      beamGrad.addColorStop(0.4, 'rgba(250, 204, 21, 0.16)');
      beamGrad.addColorStop(0.5, 'rgba(255, 251, 235, 0.5)');
      beamGrad.addColorStop(0.6, 'rgba(250, 204, 21, 0.16)');
      beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sweepX - coneW, 0, coneW * 2, h);

      ctx.strokeStyle = 'rgba(255, 251, 235, 0.95)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sweepX, 3);
      ctx.lineTo(sweepX, h - 3);
      ctx.stroke();

      // Glowing crosshair intersection surfing the wave
      const hitY = getWaveY(sweepX / w, 0, 1);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.max(8, sweepX - 24), hitY);
      ctx.lineTo(Math.min(w - 8, sweepX + 24), hitY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 251, 235, 0.98)';
      drawFourPointStar(ctx, sweepX, hitY, 10.5, 2.4, t * 2.5);

      // 14. 40 Depth-Layered 24K Gold Sparks & Twinkling Star Flints
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx * dt * energyBoost;
          p.y += p.vy * dt * energyBoost;
          if (p.x < 0) p.x += 1;
          if (p.x > 1) p.x -= 1;
          if (p.y < 0) p.y += 1;
        }
        const px = p.x * w;
        const py = p.y * h;
        const tw = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * 3.4 + p.phase));
        if (p.star) {
          ctx.fillStyle = `rgba(255, 251, 235, ${(tw * 0.95).toFixed(2)})`;
          drawFourPointStar(ctx, px, py, p.r * 3.2, p.r * 0.74, t * 1.5 + p.phase);
        } else {
          ctx.fillStyle = `rgba(254, 240, 138, ${(tw * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // 15. Dynamic Tightening Machined-Gold Corner Lock-On Brackets
      const insetShift = lockInSurge * 3;
      const bracketLen = 13;
      const bp = 7 + insetShift;
      const bAlpha = 0.6 + 0.32 * Math.sin(t * 3.1);
      ctx.strokeStyle = `rgba(254, 240, 138, ${bAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bp, bp + bracketLen);
      ctx.lineTo(bp, bp);
      ctx.lineTo(bp + bracketLen, bp);
      ctx.moveTo(w - bp - bracketLen, bp);
      ctx.lineTo(w - bp, bp);
      ctx.lineTo(w - bp, bp + bracketLen);
      ctx.moveTo(bp, h - bp - bracketLen);
      ctx.lineTo(bp, h - bp);
      ctx.lineTo(bp + bracketLen, h - bp);
      ctx.moveTo(w - bp - bracketLen, h - bp);
      ctx.lineTo(w - bp, h - bp);
      ctx.lineTo(w - bp, h - bp - bracketLen);
      ctx.stroke();
    };

    const render = (now: number) => {
      if (cachedW <= 0 || cachedH <= 0) {
        syncSize();
        rafId = requestAnimationFrame(render);
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!reducedMotion) {
        t += dt;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cachedW, cachedH);

      if (variant === 'live') {
        renderLive(dt);
      } else {
        renderFutureExtreme(dt);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`GOLDVEST ${variant} market scanner animation`}
      className="w-full h-full block rounded-xl"
    />
  );
};

