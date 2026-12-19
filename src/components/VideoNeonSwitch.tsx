import React, { useId, useRef, useState } from 'react';

interface VideoNeonSwitchProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startProgress: number;
  maxTravelPx: number;
  dragged: boolean;
  latestProgress: number;
}

/**
 * Physical Drag-to-Switch 3D Neon Toggle Switch reproduced from the reference video:
 * - Touch/click on track does NOT toggle; user must grab and physically drag the circular knob.
 * - Uses Pointer Events with setPointerCapture & touch-action: none for smooth Android touch & mouse drag.
 * - Snaps smoothly to ON (>= 60% dragged from OFF) or OFF (<= 40% dragged from ON);
 *   ordinary taps or incomplete drags return smoothly to the previous state.
 */
export const VideoNeonSwitch: React.FC<VideoNeonSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  ariaLabel = 'Drag switch to toggle Digital Collection',
}) => {
  const gradId = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const visualProgress = dragProgress !== null ? dragProgress : checked ? 1 : 0;
  const isLedGreen = visualProgress >= 0.58;
  const knobShiftEm = visualProgress * 2;
  const strokeDashoffset = 100 * (1 - visualProgress);
  const neonOpacity = visualProgress <= 0.02 ? 0 : Math.min(1, visualProgress * 1.15);

  const handleKnobPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback on browsers without capture support
    }

    const trackWidth = trackRef.current?.getBoundingClientRect().width || 75;
    const maxTravelPx = Math.max(20, trackWidth * 0.4); // 2em out of 5em switch width
    const startProgress = checked ? 1 : 0;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startProgress,
      maxTravelPx,
      dragged: false,
      latestProgress: startProgress,
    };

    setIsDragging(true);
    setDragProgress(startProgress);
  };

  const handleKnobPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    e.preventDefault();
    const deltaX = e.clientX - session.startX;

    // Require genuine physical slide (>= 6px) so taps never accidentally trigger
    if (!session.dragged && Math.abs(deltaX) >= 6) {
      session.dragged = true;
    }

    const nextProgress = Math.max(
      0,
      Math.min(1, session.startProgress + deltaX / session.maxTravelPx)
    );
    session.latestProgress = nextProgress;
    setDragProgress(nextProgress);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const session = dragRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release edge cases
    }

    const { startProgress, latestProgress, dragged } = session;
    dragRef.current = null;
    setIsDragging(false);
    setDragProgress(null);

    if (cancelled || !dragged) {
      return;
    }

    if (startProgress === 0 && latestProgress >= 0.6) {
      onChange(true);
    } else if (startProgress === 1 && latestProgress <= 0.4) {
      onChange(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' && !checked) {
      e.preventDefault();
      onChange(true);
    } else if (e.key === 'ArrowLeft' && checked) {
      e.preventDefault();
      onChange(false);
    }
  };

  return (
    <div
      ref={trackRef}
      role="switch"
      tabIndex={disabled ? -1 : 0}
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={ariaLabel}
      data-on={visualProgress >= 0.58 ? 'true' : 'false'}
      data-led-green={isLedGreen ? 'true' : 'false'}
      data-dragging={isDragging ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
      className={`b26-neon-switch ${disabled ? 'opacity-70 cursor-not-allowed' : ''}`}
    >
      <span className="b26-neon-switch__base-outer" aria-hidden="true" />
      <span className="b26-neon-switch__base-inner" aria-hidden="true" />

      <svg
        className="b26-neon-switch__base-neon"
        viewBox="0 0 40 24"
        width="40"
        height="24"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="45%" stopColor="#22ff7a" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <path
          className="b26-neon-switch__neon-glow"
          d="M 12,1.25 H 28 A 10.75,10.75 0 0 1 28,22.75 H 12 A 10.75,10.75 0 0 1 12,1.25 Z"
          pathLength={100}
          style={{
            strokeDashoffset,
            opacity: neonOpacity,
          }}
        />
        <path
          className="b26-neon-switch__neon-line"
          stroke={`url(#${gradId})`}
          d="M 12,1.25 H 28 A 10.75,10.75 0 0 1 28,22.75 H 12 A 10.75,10.75 0 0 1 12,1.25 Z"
          pathLength={100}
          style={{
            strokeDashoffset,
            opacity: neonOpacity,
          }}
        />
      </svg>

      <span
        className="b26-neon-switch__knob-shadow"
        aria-hidden="true"
        style={{
          transform: `translate3d(${knobShiftEm}em, 0.12em, 0)`,
        }}
      />

      <span
        className="b26-neon-switch__knob-container"
        aria-hidden="true"
        style={{
          transform: `translate3d(${knobShiftEm}em, 0, 0)`,
        }}
      >
        <span className="b26-neon-switch__knob">
          <span
            className="b26-neon-switch__knob-neon"
            style={{ opacity: neonOpacity }}
          />
        </span>
      </span>

      {/* Interactive Circular Knob Drag Hitbox (Only the knob is draggable; track taps do nothing) */}
      <div
        className="b26-neon-switch__knob-hitbox"
        style={{
          transform: `translate3d(${knobShiftEm}em, 0, 0)`,
        }}
        onPointerDown={handleKnobPointerDown}
        onPointerMove={handleKnobPointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
      />

      <span className="b26-neon-switch__led" aria-hidden="true" />
    </div>
  );
};
