import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home,
  Zap,
  Calendar,
  User,
  Crown,
  SlidersHorizontal,
  History,
} from 'lucide-react';
import { GOLDVEST_LOGO_SRC } from './Logo';

export interface GoldvestCameraNavItem {
  id: string;
  mobileLabel: string;
  desktopLabel: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

const CAMERA_NAV_ITEMS: GoldvestCameraNavItem[] = [
  { id: 'dashboard', mobileLabel: 'Home', desktopLabel: 'Dashboard', icon: Home },
  { id: 'live', mobileLabel: 'Live', desktopLabel: 'Live Signal', icon: Zap },
  { id: 'future', mobileLabel: 'Future', desktopLabel: 'Future Signal', icon: Calendar },
  { id: 'profile', mobileLabel: 'Profile', desktopLabel: 'Profile', icon: User },
  { id: 'upgrade', mobileLabel: 'Upgrade', desktopLabel: 'Upgrade', icon: Crown },
];

interface GoldvestCameraNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenSidebar: () => void;
  isPremium?: boolean;
}

/**
 * GOLDVEST-EXCLUSIVE Realistic 3D Physical Camera Navigation Bar.
 * Recreates a luxury rangefinder/cinema camera chassis in antique gold,
 * champagne gold, and deep burnished bronze with real interactive hardware controls.
 * Never mounted or styled when QUOTEX is active.
 */
export const GoldvestCameraNav: React.FC<GoldvestCameraNavProps> = ({
  currentTab,
  setCurrentTab,
  onOpenSidebar,
  isPremium = false,
}) => {
  const [lensFocusing, setLensFocusing] = useState(false);
  const [shutterPressed, setShutterPressed] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [pressedTabId, setPressedTabId] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  const focusTimerRef = useRef<number | null>(null);
  const shutterTimerRef = useRef<number | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const navWrapRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (shutterTimerRef.current) window.clearTimeout(shutterTimerRef.current);
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
    };
  }, []);

  const triggerLensFocus = useCallback(() => {
    setLensFocusing(false);
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    requestAnimationFrame(() => {
      setLensFocusing(true);
      focusTimerRef.current = window.setTimeout(() => {
        setLensFocusing(false);
      }, 650);
    });
  }, []);

  const handleNavClick = useCallback(
    (tabId: string) => {
      setPressedTabId(tabId);
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = window.setTimeout(() => setPressedTabId(null), 190);
      triggerLensFocus();
      setCurrentTab(tabId);
    },
    [setCurrentTab, triggerLensFocus]
  );

  const handleShutterClick = useCallback(() => {
    setShutterPressed(true);
    setFlashPulse(true);
    triggerLensFocus();
    if (shutterTimerRef.current) window.clearTimeout(shutterTimerRef.current);
    shutterTimerRef.current = window.setTimeout(() => {
      setShutterPressed(false);
      setFlashPulse(false);
    }, 320);
    setCurrentTab('live');
  }, [setCurrentTab, triggerLensFocus]);

  const handleRecClick = useCallback(() => {
    triggerLensFocus();
    setCurrentTab('live');
  }, [setCurrentTab, triggerLensFocus]);

  const handleLensClick = useCallback(() => {
    triggerLensFocus();
    setCurrentTab('dashboard');
  }, [setCurrentTab, triggerLensFocus]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({
      rx: Math.max(-5, Math.min(7, 4.5 - py * 6)),
      ry: Math.max(-6, Math.min(6, px * 8)),
    });
  }, []);

  const handlePointerLeave = useCallback(() => {
    setTilt(null);
  }, []);

  const isRecActive = currentTab === 'live';

  return (
    <nav
      ref={navWrapRef}
      aria-label="GOLDVEST 3D Camera Navigation"
      className="gv-cam-dock fixed bottom-[max(0.55rem,env(safe-area-inset-bottom))] md:bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-22px)] max-w-[430px] md:max-w-[740px] select-none pointer-events-none"
    >
      <div
        className="gv-cam-stage relative w-full pt-[15px] md:pt-[20px] pb-[6px] pointer-events-auto"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {/* Grounded Physical Contact Shadow Underneath Floating Camera */}
        <div aria-hidden="true" className="gv-cam-ground-shadow" />

        {/* 3D Perspective Rotating & Floating Camera Body Wrapper */}
        <div
          className={`gv-cam-rig relative w-full ${!tilt ? 'gv-cam-float' : ''}`}
          style={
            tilt
              ? {
                  transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translate3d(0, -2px, 8px)`,
                  transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                }
              : undefined
          }
        >
          {/* Left & Right Metal Strap Lugs (matching reference physical eyelets) */}
          <div aria-hidden="true" className="gv-cam-lug gv-cam-lug--left">
            <span className="gv-cam-lug-hole" />
          </div>
          <div aria-hidden="true" className="gv-cam-lug gv-cam-lug--right">
            <span className="gv-cam-lug-hole" />
          </div>

          {/* ================================================================
              TOP PHYSICAL HARDWARE DECK (Dial, Hot-Shoe Hump, Mode Dial, Shutter)
              ================================================================ */}
          <div aria-hidden="true" className="gv-cam-top-deck pointer-events-none">
            {/* Left ISO / Exposure Knurled Dial */}
            <div className="gv-cam-dial-iso">
              <div className="gv-cam-dial-cap" />
              <div className="gv-cam-dial-collar" />
            </div>

            {/* Center Raised Viewfinder / Hot-Shoe Hump */}
            <div className="gv-cam-pentaprism">
              <div className="gv-cam-hotshoe">
                <span className="gv-cam-hotshoe-rail gv-cam-hotshoe-rail--l" />
                <span className="gv-cam-hotshoe-rail gv-cam-hotshoe-rail--r" />
                <span className="gv-cam-hotshoe-plate">
                  <span className="gv-cam-hotshoe-pin" />
                </span>
              </div>
              <div className="gv-cam-pentaprism-face" />
            </div>

            {/* Right Wide Knurled Mode Dial */}
            <div className="gv-cam-dial-mode">
              <div className="gv-cam-dial-mode-ring" />
            </div>
          </div>

          {/* Interactive Top-Right Secondary Control Button (opens Sidebar Hub) */}
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open Quick Hub Menu"
            title="Quick Hub"
            className="gv-cam-top-subbtn"
          />

          {/* Interactive Top-Right Physical Shutter Release Button (jumps to Live Signal) */}
          <button
            type="button"
            onClick={handleShutterClick}
            aria-label="Shutter — Open Live Signal"
            title="Live Signal"
            className={`gv-cam-shutter-btn ${shutterPressed ? 'is-pressed' : ''}`}
          >
            <span className="gv-cam-shutter-cap" />
          </button>

          {/* ================================================================
              MAIN 3D METALLIC CAMERA BODY CHASSIS
              ================================================================ */}
          <div className="gv-cam-body relative w-full">
            {/* Subtle Metallic Surface Specular Light Sweep */}
            <div aria-hidden="true" className="gv-cam-sheen-clip">
              <div className="gv-cam-metal-sheen" />
            </div>

            {/* Machined Top Chamfer Highlight Rim */}
            <div aria-hidden="true" className="gv-cam-top-bevel" />

            {/* Textured Side Grip Micro-Ribs (Right Shoulder Grip) */}
            <div aria-hidden="true" className="gv-cam-grip-tex" />

            {/* Optical Flash Burst Overlay triggered by Shutter Press */}
            {flashPulse && <div aria-hidden="true" className="gv-cam-shutter-flash" />}

            {/* Main Horizontal Layout Inside Physical Camera Body */}
            <div className="gv-cam-layout relative z-10 flex items-center w-full h-full">
              {/* LEFT: Protruding Multi-Ring 3D Optical Lens + Tally LED */}
              <div className="gv-cam-lens-zone relative shrink-0 flex items-center justify-center">
                {/* Tiny Warm Tally / Power LED Dot at Upper-Left Shoulder */}
                <span
                  aria-hidden="true"
                  className={`gv-cam-tally-led ${flashPulse || isRecActive ? 'is-hot' : ''}`}
                />

                <button
                  type="button"
                  onClick={handleLensClick}
                  aria-label="GOLDVEST Home — Focus Lens"
                  title="Dashboard"
                  className={`gv-cam-lens-btn ${lensFocusing ? 'is-focusing' : ''}`}
                >
                  {/* Outer Mounting Flange */}
                  <span className="gv-cam-lens-outer" />
                  {/* Knurled Focus Ring */}
                  <span className="gv-cam-lens-knurl" />
                  {/* Antique Champagne-Gold Chamfer Collar */}
                  <span className="gv-cam-lens-gold-ring" />
                  {/* Deep Multi-Coated Recessed Optical Glass Element */}
                  <span className="gv-cam-lens-glass">
                    {/* Concentric Aperture Blade Shadow Rings */}
                    <span className="gv-cam-lens-aperture" />
                    {/* Official GOLDVEST Emblem Preserved at 1:1 Aspect Ratio */}
                    <img
                      src={GOLDVEST_LOGO_SRC}
                      alt="B26 GOLDVEST"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="gv-cam-lens-logo"
                    />
                    {/* Curved Specular Optical Reflection Crescent */}
                    <span className="gv-cam-lens-glare" />
                  </span>
                </button>
              </div>

              {/* CENTER: 5 Existing GOLDVEST Navigation Destinations with Viewfinder Brackets */}
              <div
                className="gv-cam-screen flex-1 min-w-0 grid grid-cols-5 items-stretch h-full"
                role="tablist"
                aria-label="Primary Views"
              >
                {CAMERA_NAV_ITEMS.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  const isPressed = pressedTabId === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleNavClick(item.id)}
                      className={`gv-cam-key ${isActive ? 'is-active' : ''} ${
                        isPressed ? 'is-pressed' : ''
                      } ${idx > 0 ? 'gv-cam-key--divided' : ''}`}
                    >
                      {/* Viewfinder Autofocus Corner Brackets for Active Item (exact reference signature) */}
                      {isActive && (
                        <span aria-hidden="true" className="gv-cam-focus-brackets">
                          <i className="gv-cam-brk gv-cam-brk--tl" />
                          <i className="gv-cam-brk gv-cam-brk--tr" />
                          <i className="gv-cam-brk gv-cam-brk--bl" />
                          <i className="gv-cam-brk gv-cam-brk--br" />
                        </span>
                      )}

                      <Icon
                        className={`gv-cam-key-icon ${
                          item.id === 'upgrade' && isPremium ? 'text-[#e8cf8e]' : ''
                        }`}
                        strokeWidth={isActive ? 2.25 : 1.7}
                      />

                      <span className="gv-cam-key-label">
                        <span className="md:hidden">{item.mobileLabel}</span>
                        <span className="hidden md:inline">{item.desktopLabel}</span>
                      </span>

                      {/* Subtle Illuminated Focus-Confirmation Dot under Active Label */}
                      <span
                        aria-hidden="true"
                        className={`gv-cam-key-dot ${isActive ? 'is-lit' : ''}`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* RIGHT: Recessed REC Control + Compact Hardware Utility Cluster */}
              <div className="gv-cam-right-zone shrink-0 flex flex-col items-center justify-center">
                <button
                  type="button"
                  onClick={handleRecClick}
                  aria-label="Live Signal Record Trigger"
                  title="Live Signal"
                  className={`gv-cam-rec-btn ${isRecActive ? 'is-active' : ''}`}
                >
                  <span className="gv-cam-rec-ring">
                    <span className="gv-cam-rec-core" />
                  </span>
                </button>

                {/* Desktop & Tablet Compact Utility Row (matching reference bottom-right icons) */}
                <div className="hidden md:flex items-center gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavClick('history')}
                    aria-label="Signal History"
                    title="Signal History"
                    className={`gv-cam-util-btn ${currentTab === 'history' ? 'is-active' : ''}`}
                  >
                    <History className="w-[13px] h-[13px]" strokeWidth={1.9} />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSidebar}
                    aria-label="Open Exclusive Sidebar Hub"
                    title="Quick Hub"
                    className="gv-cam-util-btn"
                  >
                    <SlidersHorizontal className="w-[13px] h-[13px]" strokeWidth={1.9} />
                  </button>
                </div>
              </div>
            </div>

            {/* Extruded 3D Metallic Underside Lip (Gives Realistic Camera Thickness) */}
            <div aria-hidden="true" className="gv-cam-bottom-lip" />
          </div>
        </div>
      </div>
    </nav>
  );
};
