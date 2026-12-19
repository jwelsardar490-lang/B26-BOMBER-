import React, { useEffect } from 'react';

interface RippleNode {
  id: number;
  x: number;
  y: number;
}

export const HolographicTouchEffect: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const container = document.createElement('div');
    container.className = 'fixed inset-0 pointer-events-none z-[9999] overflow-hidden';
    document.body.appendChild(container);

    let nextId = 0;

    const handlePointerDown = (ev: PointerEvent) => {
      // Ignore right clicks or secondary touches if desired, but support multi-touch
      const x = ev.clientX;
      const y = ev.clientY;
      if (x === undefined || y === undefined) return;

      const id = ++nextId;

      const ripple = document.createElement('div');
      ripple.className = 'absolute pointer-events-none rounded-full';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      ripple.style.transform = 'translate(-50%, -50%)';
      ripple.style.width = '10px';
      ripple.style.height = '10px';
      ripple.style.background =
        'radial-gradient(circle, rgba(186,230,253,0.7) 0%, rgba(217,70,239,0.45) 45%, rgba(56,189,248,0.2) 75%, transparent 100%)';
      ripple.style.boxShadow =
        '0 0 22px rgba(56,189,248,0.85), 0 0 40px rgba(217,70,239,0.55), inset 0 0 12px rgba(255,255,255,0.9)';
      ripple.style.animation = 'holoRippleExpand 650ms cubic-bezier(0.16, 1, 0.3, 1) forwards';
      ripple.style.willChange = 'transform, opacity, width, height';

      container.appendChild(ripple);

      // Secondary outer expanding holographic shockwave ring
      const ring = document.createElement('div');
      ring.className = 'absolute pointer-events-none rounded-full border border-cyan-300/60';
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      ring.style.transform = 'translate(-50%, -50%)';
      ring.style.width = '12px';
      ring.style.height = '12px';
      ring.style.boxShadow = '0 0 16px rgba(168,85,247,0.65)';
      ring.style.animation = 'holoRingExpand 700ms cubic-bezier(0.1, 0.9, 0.2, 1) forwards';
      ring.style.willChange = 'transform, opacity, width, height';

      container.appendChild(ring);

      setTimeout(() => {
        ripple.remove();
        ring.remove();
      }, 720);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      container.remove();
    };
  }, []);

  return null;
};
