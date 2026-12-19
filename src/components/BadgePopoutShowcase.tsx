import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnyCollectibleBadgeId } from '../types';
import { BADGE_VISUALS, LuxuryBadge3D } from './LuxuryBadges3D';

export interface ActivePopoutBadge<T extends AnyCollectibleBadgeId = AnyCollectibleBadgeId> {
  id: T;
  sourceRect: DOMRect;
  getSourceRect: () => DOMRect | null;
}

interface BadgePopoutShowcaseProps {
  active: ActivePopoutBadge<AnyCollectibleBadgeId> | null;
  onComplete: () => void;
}

type PopoutPhase = 'init' | 'flying' | 'display' | 'returning';

function computeTargetGeometry() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const targetSize = Math.round(Math.max(168, Math.min(vw * 0.58, vh * 0.36, 248)));
  const centerX = vw / 2;
  const centerY = vh * 0.46;
  return { targetSize, centerX, centerY };
}

function buildFlipTransform(rect: DOMRect, targetSize: number, centerX: number, centerY: number): string {
  const dx = rect.left + rect.width / 2 - centerX;
  const dy = rect.top + rect.height / 2 - centerY;
  const scale = Math.max(0.2, rect.width / targetSize);
  return `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotateX(10deg) rotateY(-12deg)`;
}

interface SparkSpec {
  left: string;
  top: string;
  size: number;
  delay: string;
  tx?: string;
  ty?: string;
}

const GOLD_MOTES: SparkSpec[] = [
  { left: '20%', top: '76%', size: 6, delay: '0.08s', tx: '-16px' },
  { left: '80%', top: '72%', size: 5, delay: '0.22s', tx: '18px' },
  { left: '34%', top: '85%', size: 7, delay: '0.38s', tx: '-8px' },
  { left: '66%', top: '82%', size: 5, delay: '0.52s', tx: '14px' },
  { left: '50%', top: '88%', size: 6, delay: '0.68s', tx: '4px' },
];

const BURST_MOTES: SparkSpec[] = [
  { left: '20%', top: '24%', size: 7, delay: '0.06s', tx: '-30px', ty: '-24px' },
  { left: '80%', top: '22%', size: 6, delay: '0.14s', tx: '32px', ty: '-26px' },
  { left: '16%', top: '66%', size: 6, delay: '0.22s', tx: '-30px', ty: '18px' },
  { left: '84%', top: '68%', size: 7, delay: '0.3s', tx: '32px', ty: '20px' },
  { left: '50%', top: '12%', size: 8, delay: '0.18s', tx: '0px', ty: '-36px' },
  { left: '32%', top: '86%', size: 5, delay: '0.38s', tx: '-18px', ty: '26px' },
  { left: '68%', top: '84%', size: 6, delay: '0.44s', tx: '20px', ty: '24px' },
];

const DIAMOND_STARS: SparkSpec[] = [
  { left: '12%', top: '24%', size: 16, delay: '0.04s' },
  { left: '86%', top: '19%', size: 18, delay: '0.18s' },
  { left: '15%', top: '76%', size: 13, delay: '0.32s' },
  { left: '88%', top: '74%', size: 16, delay: '0.12s' },
  { left: '50%', top: '6%', size: 15, delay: '0.4s' },
];

const renderStarSpark = (spec: SparkSpec, color: string, className: string, key: number) => (
  <svg
    key={key}
    viewBox="0 0 24 24"
    className={`b26-fx-spark ${className}`}
    style={{
      left: spec.left,
      top: spec.top,
      width: `${spec.size}px`,
      height: `${spec.size}px`,
      animationDelay: spec.delay,
    }}
    aria-hidden="true"
  >
    <polygon points="12,1 14.8,9.2 23,12 14.8,14.8 12,23 9.2,14.8 1,12 9.2,9.2" fill={color} />
  </svg>
);

const BadgeMaterialFX: React.FC<{ id: AnyCollectibleBadgeId; isActive: boolean }> = ({ id, isActive }) => {
  if (!isActive) return null;
  const style = BADGE_VISUALS[id].effectStyle;

  const renderEffects = () => {
    switch (style) {
      case 'gold':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-gold-ring"
              style={{
                width: '128%',
                height: '128%',
                background:
                  'conic-gradient(from 0deg, transparent 0deg, rgba(254,240,138,0.52) 42deg, transparent 102deg, rgba(245,158,11,0.44) 210deg, transparent 288deg)',
                maskImage: 'radial-gradient(circle, transparent 48%, black 58%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 48%, black 58%, transparent 74%)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-gold-rim"
              style={{
                width: '112%',
                height: '112%',
                border: '1.5px solid rgba(254, 240, 138, 0.48)',
              }}
            />
            {GOLD_MOTES.map((m, i) => (
              <span
                key={i}
                className="b26-fx-spark b26-fx-gold-mote rounded-full"
                style={
                  {
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    animationDelay: m.delay,
                    background: 'radial-gradient(circle, #ffffff 0%, #fde047 55%, transparent 100%)',
                    '--tx': m.tx,
                  } as React.CSSProperties
                }
              />
            ))}
          </>
        );

      case 'silver':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-silver-ring"
              style={{
                width: '126%',
                height: '126%',
                border: '1.5px solid rgba(241, 245, 249, 0.42)',
                background:
                  'conic-gradient(from 40deg, transparent 0deg, rgba(255,255,255,0.58) 34deg, transparent 86deg, rgba(203,213,225,0.42) 216deg, transparent 278deg)',
                maskImage: 'radial-gradient(circle, transparent 52%, black 60%, transparent 72%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 52%, black 60%, transparent 72%)',
              }}
            />
            {DIAMOND_STARS.slice(0, 3).map((s, i) => renderStarSpark(s, '#f8fafc', 'b26-fx-silver-glint', i))}
          </>
        );

      case 'platinum':
        return (
          <>
            <div
              className="b26-fx-rays b26-fx-platinum-rays"
              style={{
                width: '136%',
                height: '136%',
                background:
                  'conic-gradient(from 20deg, transparent 0deg, rgba(255,255,255,0.58) 20deg, transparent 48deg, rgba(186,230,253,0.46) 115deg, transparent 148deg, rgba(255,255,255,0.52) 205deg, transparent 238deg, rgba(186,230,253,0.4) 298deg, transparent 330deg)',
                maskImage: 'radial-gradient(circle, transparent 42%, black 56%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 42%, black 56%, transparent 74%)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-platinum-flow"
              style={{
                width: '122%',
                height: '122%',
                background:
                  'conic-gradient(from 180deg, transparent 0deg, rgba(224,242,254,0.42) 55deg, transparent 120deg, rgba(255,255,255,0.48) 235deg, transparent 300deg)',
                maskImage: 'radial-gradient(circle, transparent 54%, black 60%, transparent 69%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 54%, black 60%, transparent 69%)',
              }}
            />
            {DIAMOND_STARS.slice(1, 4).map((s, i) => renderStarSpark(s, '#e0f2fe', 'b26-fx-silver-glint', i))}
          </>
        );

      case 'diamond':
        return (
          <>
            <div
              className="b26-fx-rays b26-fx-diamond-prism"
              style={{
                width: '146%',
                height: '146%',
                background:
                  'conic-gradient(from 0deg, rgba(255,255,255,0.6) 0deg, rgba(125,211,252,0.46) 44deg, rgba(192,132,252,0.4) 94deg, rgba(255,255,255,0.62) 138deg, rgba(103,232,249,0.48) 198deg, rgba(244,114,182,0.34) 264deg, rgba(255,255,255,0.58) 320deg)',
                maskImage: 'radial-gradient(circle, transparent 38%, black 55%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 38%, black 55%, transparent 74%)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-diamond-flare"
              style={{
                width: '124%',
                height: '124%',
                border: '1.5px solid rgba(224, 242, 254, 0.65)',
              }}
            />
            {DIAMOND_STARS.map((s, i) => renderStarSpark(s, '#ffffff', 'b26-fx-diamond-star', i))}
          </>
        );

      case 'ruby':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-ruby-pulse"
              style={{
                width: '128%',
                height: '128%',
                background: 'radial-gradient(circle, rgba(244,63,94,0.46) 34%, rgba(190,18,60,0.22) 60%, transparent 75%)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-sapphire-wave"
              style={{
                width: '116%',
                height: '116%',
                border: '2px solid rgba(251, 113, 133, 0.6)',
              }}
            />
            {DIAMOND_STARS.slice(0, 4).map((s, i) => renderStarSpark(s, '#fda4af', 'b26-fx-ruby-spark', i))}
          </>
        );

      case 'sapphire':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-sapphire-wave"
              style={{
                width: '116%',
                height: '116%',
                border: '2px solid rgba(96, 165, 250, 0.68)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-sapphire-wave"
              style={{
                width: '116%',
                height: '116%',
                border: '1.5px solid rgba(147, 197, 253, 0.48)',
                animationDelay: '0.45s',
              }}
            />
          </>
        );

      case 'emerald':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-emerald-pulse"
              style={{
                width: '126%',
                height: '126%',
                background: 'radial-gradient(circle, rgba(16,185,129,0.44) 34%, rgba(5,150,105,0.2) 60%, transparent 74%)',
              }}
            />
            {GOLD_MOTES.map((m, i) => (
              <span
                key={i}
                className="b26-fx-spark b26-fx-emerald-mote rounded-full"
                style={
                  {
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    animationDelay: m.delay,
                    background: 'radial-gradient(circle, #ecfdf5 0%, #34d399 60%, transparent 100%)',
                    '--tx': m.tx,
                  } as React.CSSProperties
                }
              />
            ))}
          </>
        );

      case 'crystal':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-crystal-ring"
              style={{
                width: '118%',
                height: '118%',
                border: '2px solid rgba(103, 232, 249, 0.65)',
              }}
            />
            {DIAMOND_STARS.slice(0, 4).map((s, i) => renderStarSpark(s, '#a5f3fc', 'b26-fx-diamond-star', i))}
          </>
        );

      case 'sovereign':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-sovereign-halo"
              style={{
                width: '132%',
                height: '132%',
                background:
                  'conic-gradient(from 0deg, transparent 0deg, rgba(244,114,182,0.56) 54deg, transparent 128deg, rgba(251,191,36,0.5) 224deg, transparent 308deg)',
                maskImage: 'radial-gradient(circle, transparent 46%, black 58%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 46%, black 58%, transparent 74%)',
              }}
            />
            {DIAMOND_STARS.slice(0, 4).map((s, i) => renderStarSpark(s, '#fbcfe8', 'b26-fx-ruby-spark', i))}
          </>
        );

      case 'cosmic':
        return (
          <>
            <div
              className="b26-fx-ring b26-fx-cosmic-wave"
              style={{
                width: '122%',
                height: '122%',
                border: '2px solid rgba(56, 189, 248, 0.66)',
              }}
            />
            <div
              className="b26-fx-rays b26-fx-platinum-rays"
              style={{
                width: '134%',
                height: '134%',
                background:
                  'conic-gradient(from 15deg, transparent 0deg, rgba(125,211,252,0.5) 24deg, transparent 68deg, rgba(253,224,71,0.38) 168deg, transparent 220deg)',
                maskImage: 'radial-gradient(circle, transparent 44%, black 56%, transparent 72%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 44%, black 56%, transparent 72%)',
              }}
            />
          </>
        );

      case 'epic':
        return (
          <>
            <div
              className="b26-fx-rays b26-fx-epic-prism"
              style={{
                width: '144%',
                height: '144%',
                background:
                  'conic-gradient(from 0deg, rgba(217,70,239,0.62) 0deg, transparent 36deg, rgba(244,63,94,0.46) 88deg, transparent 132deg, rgba(168,85,247,0.66) 196deg, transparent 250deg, rgba(232,121,249,0.52) 310deg, transparent 345deg)',
                maskImage: 'radial-gradient(circle, transparent 40%, black 55%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 40%, black 55%, transparent 74%)',
              }}
            />
            <div
              className="b26-fx-ring b26-fx-ruby-pulse"
              style={{
                width: '122%',
                height: '122%',
                border: '2px solid rgba(232, 121, 249, 0.72)',
              }}
            />
            {DIAMOND_STARS.map((s, i) => renderStarSpark(s, '#f5d0fe', 'b26-fx-diamond-star', i))}
          </>
        );

      case 'legendary':
      case 'mythic':
        return (
          <>
            {/* Outer cinematic sunburst layer */}
            <div
              className="b26-fx-rays b26-fx-legendary-rays"
              style={{
                width: '152%',
                height: '152%',
                background:
                  style === 'mythic'
                    ? 'conic-gradient(from 0deg, rgba(254,240,138,0.68) 0deg, transparent 26deg, rgba(244,114,182,0.42) 58deg, transparent 90deg, rgba(255,255,255,0.64) 124deg, transparent 158deg, rgba(251,191,36,0.58) 198deg, transparent 242deg, rgba(125,211,252,0.44) 294deg, transparent 330deg)'
                    : 'conic-gradient(from 0deg, rgba(254,240,138,0.64) 0deg, transparent 30deg, rgba(245,158,11,0.56) 70deg, transparent 108deg, rgba(255,255,255,0.6) 158deg, transparent 208deg, rgba(250,204,21,0.56) 264deg, transparent 320deg)',
                maskImage: 'radial-gradient(circle, transparent 38%, black 54%, transparent 75%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 38%, black 54%, transparent 75%)',
              }}
            />
            {/* Counter-rotating gilded inner halo */}
            <div
              className="b26-fx-ring b26-fx-legendary-halo"
              style={{
                width: '126%',
                height: '126%',
                border: '2px solid rgba(254, 240, 138, 0.52)',
              }}
            />
            {/* Expanding reveal shockwave */}
            <div
              className="b26-fx-ring b26-fx-legendary-wave"
              style={{
                width: '112%',
                height: '112%',
                border: '2px solid rgba(255, 255, 255, 0.68)',
              }}
            />
            {BURST_MOTES.map((m, i) => (
              <span
                key={i}
                className="b26-fx-spark b26-fx-legendary-mote rounded-full"
                style={
                  {
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    animationDelay: m.delay,
                    background:
                      style === 'mythic' && i % 2 === 0
                        ? 'radial-gradient(circle, #ffffff 0%, #bae6fd 55%, transparent 100%)'
                        : 'radial-gradient(circle, #ffffff 0%, #fde047 55%, transparent 100%)',
                    '--tx': m.tx,
                    '--ty': m.ty,
                  } as React.CSSProperties
                }
              />
            ))}
          </>
        );
    }
  };

  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none"
      aria-hidden="true"
    >
      {renderEffects()}
    </div>
  );
};

export const BadgePopoutShowcase: React.FC<BadgePopoutShowcaseProps> = ({
  active,
  onComplete,
}) => {
  const [phase, setPhase] = useState<PopoutPhase>('init');
  const [carrierTransform, setCarrierTransform] = useState<string>('');
  const [targetGeo, setTargetGeo] = useState(() => computeTargetGeometry());
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const returnFnRef = useRef<(() => void) | null>(null);
  const pausedReturnRef = useRef(false);

  useLayoutEffect(() => {
    if (!active) return;

    const geo = computeTargetGeometry();
    setTargetGeo(geo);
    setTilt(null);
    setPhase('init');
    setCarrierTransform(
      buildFlipTransform(active.sourceRect, geo.targetSize, geo.centerX, geo.centerY)
    );
  }, [active]);

  useEffect(() => {
    if (!active) return;

    let raf1 = 0;
    let raf2 = 0;
    let displayTimer = 0;
    let returnTimer = 0;
    let doneTimer = 0;
    let returningStarted = false;

    const beginReturn = () => {
      if (returningStarted) return;
      returningStarted = true;
      window.clearTimeout(returnTimer);
      window.clearTimeout(displayTimer);
      setTilt(null);

      const latestGeo = computeTargetGeometry();
      const latestRect = active.getSourceRect() ?? active.sourceRect;
      setPhase('returning');
      setCarrierTransform(
        buildFlipTransform(latestRect, latestGeo.targetSize, latestGeo.centerX, latestGeo.centerY)
      );

      doneTimer = window.setTimeout(() => {
        onComplete();
      }, 490);
    };

    returnFnRef.current = beginReturn;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        beginReturn();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const scheduleReturn = (delayMs: number) => {
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(() => {
        if (pausedReturnRef.current) {
          scheduleReturn(900);
          return;
        }
        beginReturn();
      }, delayMs);
    };

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase('flying');
        setCarrierTransform('translate3d(0px, 0px, 0px) scale(1) rotateX(0deg) rotateY(0deg)');

        displayTimer = window.setTimeout(() => {
          setPhase('display');
        }, 480);

        scheduleReturn(2450);
      });
    });

    return () => {
      returnFnRef.current = null;
      pausedReturnRef.current = false;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(displayTimer);
      window.clearTimeout(returnTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, onComplete]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'display') return;
    e.stopPropagation();
    pausedReturnRef.current = true;
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, [phase]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const ry = Math.max(-28, Math.min(28, dx * 0.28));
    const rx = Math.max(-24, Math.min(24, -dy * 0.24));
    setTilt({ rx, ry });
  }, []);

  const handlePointerEnd = useCallback(() => {
    if (!dragOriginRef.current) return;
    dragOriginRef.current = null;
    pausedReturnRef.current = false;
    setTilt(null);
  }, []);

  if (!active || typeof document === 'undefined') return null;

  const cfg = BADGE_VISUALS[active.id];
  const isVisible = phase === 'flying' || phase === 'display';
  const offsetY = targetGeo.centerY - window.innerHeight / 2;
  const stageClass =
    phase === 'display' && !tilt
      ? `b26-popout-stage b26-popout-stage--display b26-popout-stage--${cfg.rarityTier}`
      : 'b26-popout-stage';

  return createPortal(
    <div
      className="b26-popout-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="3D Collectible Showcase"
      onClick={() => returnFnRef.current?.()}
    >
      {/* Controlled Backdrop Scrim */}
      <div
        className="b26-popout-backdrop"
        style={{ opacity: isVisible ? 1 : 0 }}
      />

      {/* Centered Safe Display Anchor */}
      <div
        className="relative flex items-center justify-center pointer-events-none"
        style={{
          transform: `translate3d(0, ${offsetY.toFixed(1)}px, 0)`,
        }}
      >
        {/* Soft Radial Rarity Aura Glow behind Floating Collectible */}
        <div
          className="b26-popout-halo"
          style={{
            background: `radial-gradient(circle, ${cfg.auraColor} 0%, ${cfg.accentGlow} 38%, transparent 72%)`,
            opacity: isVisible ? 0.96 : 0,
            transform: isVisible ? 'scale(1.16)' : 'scale(0.5)',
          }}
        />

        {/* FLIP Carrier Animating Exact Origin Slot -> Screen Center -> Exact Origin Slot */}
        <div
          className="b26-popout-carrier"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClick={(e) => e.stopPropagation()}
          style={{
            width: `${targetGeo.targetSize}px`,
            height: `${targetGeo.targetSize}px`,
            transform: carrierTransform,
            opacity: phase === 'init' ? 0.92 : 1,
            pointerEvents: phase === 'display' ? 'auto' : 'none',
            touchAction: 'none',
            transition:
              phase === 'init'
                ? 'none'
                : phase === 'flying'
                  ? 'transform 520ms cubic-bezier(0.22, 1.24, 0.36, 1), opacity 220ms ease'
                  : phase === 'returning'
                    ? 'transform 470ms cubic-bezier(0.32, 0, 0.18, 1), opacity 320ms ease'
                    : 'transform 300ms ease',
          }}
        >
          {/* Unique Material-Specific Effects Around the Floating Collectible */}
          <BadgeMaterialFX id={active.id} isActive={isVisible} />

          <div
            className={stageClass}
            style={
              tilt
                ? {
                    transform: `translate3d(0, -6px, 28px) rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg) scale(1.04)`,
                    transition: 'transform 70ms linear',
                  }
                : undefined
            }
          >
            <LuxuryBadge3D
              id={active.id}
              unlocked={true}
              isShowcased={isVisible}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
