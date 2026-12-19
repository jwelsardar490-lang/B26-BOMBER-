import React, { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { usePlatform } from '../context/PlatformContext';

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  alpha: number;
  pulseSpeed: number;
  pulseOffset: number;
}

export const LivingDashboardBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const { isGoldvest } = usePlatform();
  const mouseRef = useRef({ x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handlePointerMove = (ev: PointerEvent) => {
      mouseRef.current.targetX = ev.clientX / (window.innerWidth || 1);
      mouseRef.current.targetY = ev.clientY / (window.innerHeight || 1);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    // Initialize 26 floating luminous particles
    const particleCount = 26;
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 1.5 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35 - 0.15,
        alpha: 0.24 + Math.random() * 0.55,
        pulseSpeed: 0.01 + Math.random() * 0.02,
        pulseOffset: Math.random() * Math.PI * 2,
      });
    }

    let rafId = 0;

    const render = (now: number) => {
      // Smooth mouse parallax lerp
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.06;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const isLight = theme === 'light';
      const isDark = theme === 'dark';

      const orbColor1 = isGoldvest
        ? isDark
          ? 'rgba(198, 164, 92, 0.2)'
          : 'rgba(224, 199, 138, 0.38)'
        : isLight
          ? 'rgba(79, 70, 229, 0.08)'
          : isDark
            ? 'rgba(255, 255, 255, 0.05)'
            : 'rgba(168, 85, 247, 0.22)';

      const orbColor2 = isGoldvest
        ? isDark
          ? 'rgba(140, 107, 50, 0.22)'
          : 'rgba(176, 141, 69, 0.26)'
        : isLight
          ? 'rgba(56, 189, 248, 0.07)'
          : isDark
            ? 'rgba(125, 211, 252, 0.04)'
            : 'rgba(236, 72, 153, 0.18)';

      const particleColor = isGoldvest
        ? isDark
          ? 'rgba(224, 199, 138,'
          : 'rgba(246, 238, 217,'
        : isLight
          ? 'rgba(79, 70, 229,'
          : isDark
            ? 'rgba(255, 255, 255,'
            : 'rgba(216, 180, 254,';

      const glowColor = isGoldvest
        ? 'rgba(224, 199, 138,'
        : isLight
          ? 'rgba(79, 70, 229,'
          : isDark
            ? 'rgba(255, 255, 255,'
            : 'rgba(236, 72, 153,';

      // Parallax glowing light orbs
      const parallaxX = (mouseRef.current.x - 0.5) * 45;
      const parallaxY = (mouseRef.current.y - 0.5) * 45;

      const grad1 = ctx.createRadialGradient(
        width * 0.2 + parallaxX,
        height * 0.3 + parallaxY,
        10,
        width * 0.2 + parallaxX,
        height * 0.3 + parallaxY,
        width * 0.55
      );
      grad1.addColorStop(0, orbColor1);
      grad1.addColorStop(1, 'transparent');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);

      const grad2 = ctx.createRadialGradient(
        width * 0.8 - parallaxX,
        height * 0.7 - parallaxY,
        10,
        width * 0.8 - parallaxX,
        height * 0.7 - parallaxY,
        width * 0.5
      );
      grad2.addColorStop(0, orbColor2);
      grad2.addColorStop(1, 'transparent');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // Render floating luminous particles (2-pass fast alpha glow instead of shadowBlur)
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx + (mouseRef.current.x - 0.5) * 0.2;
          p.y += p.vy + (mouseRef.current.y - 0.5) * 0.2;

          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;
        }

        const pulse = Math.sin(now * p.pulseSpeed + p.pulseOffset) * 0.25 + 0.75;
        const currentAlpha = Math.max(0.05, Math.min(1, p.alpha * pulse));

        ctx.fillStyle = `${glowColor} ${(currentAlpha * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `${particleColor} ${currentAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [theme, isGoldvest]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};
