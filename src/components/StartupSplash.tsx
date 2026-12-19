import React, { useEffect, useRef, useState } from 'react';
import { NeonTradingLoader } from './NeonTradingLoader';

interface StartupSplashProps {
  authReady: boolean;
  onComplete: () => void;
}

export const StartupSplash: React.FC<StartupSplashProps> = ({ authReady, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const authReadyRef = useRef(authReady);
  authReadyRef.current = authReady;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let rafId = 0;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let doneTimer: ReturnType<typeof setTimeout> | null = null;
    let completed = false;
    const startTime = performance.now();
    const minSplashMs = 1950;

    const tick = (now: number) => {
      if (completed) return;
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / minSplashMs);

      if (!authReadyRef.current) {
        const cap = Math.round(92 * (1 - Math.pow(1 - ratio, 1.8)));
        setProgress((prev) => Math.max(prev, cap));
        rafId = requestAnimationFrame(tick);
        return;
      }

      const fullProgress = Math.min(100, Math.round(ratio * 100));
      setProgress((prev) => Math.max(prev, fullProgress));

      if (fullProgress < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        completed = true;
        fadeTimer = setTimeout(() => {
          setIsLeaving(true);
          doneTimer = setTimeout(() => {
            onCompleteRef.current();
          }, 280);
        }, 180);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      completed = true;
      cancelAnimationFrame(rafId);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, []);

  return (
    <NeonTradingLoader
      visible={!isLeaving}
      progress={progress}
      zIndexClass="z-[130]"
    />
  );
};
