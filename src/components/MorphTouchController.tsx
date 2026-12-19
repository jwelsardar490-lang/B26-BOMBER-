import React, { useEffect } from 'react';

/**
 * Global lightweight mobile/desktop touch-morph and water-droplet ripple controller.
 * Ensures every button across the app reproduces the liquid-morphing shape stretch,
 * circular arrow illumination, and tap light ripple on Android touch as well as desktop hover.
 */
export const MorphTouchController: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const morphTimers = new WeakMap<HTMLElement, number>();

    const handlePointerDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;

      const btn = target.closest<HTMLElement>(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), a.morph-btn, label.morph-btn'
      );
      if (!btn) return;

      // Activate morphing illumination on touch / click
      btn.classList.add('is-morphing');
      const existingTimer = morphTimers.get(btn);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(() => {
        btn.classList.remove('is-morphing');
        morphTimers.delete(btn);
      }, 420);
      morphTimers.set(btn, timerId);

      if (reducedMotion) return;

      // Spawn subtle water-droplet light ripple inside clipped/morph buttons without forcing style recalc
      const cls = btn.className || '';
      const supportsRipple =
        btn.classList.contains('morph-btn') ||
        btn.classList.contains('market-glass-card') ||
        (typeof cls === 'string' && cls.includes('btn-3d-'));
      if (!supportsRipple) {
        return;
      }

      const rect = btn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const x = ev.clientX ? ev.clientX - rect.left : rect.width / 2;
      const y = ev.clientY ? ev.clientY - rect.top : rect.height / 2;

      const ripple = document.createElement('span');
      ripple.className = 'morph-tap-ripple';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      btn.appendChild(ripple);

      window.setTimeout(() => {
        ripple.remove();
      }, 540);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return null;
};
