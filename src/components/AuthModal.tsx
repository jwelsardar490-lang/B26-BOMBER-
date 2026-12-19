import React, { useState } from 'react';
import { Logo } from './Logo';
import { LoginWhatsAppButton } from './SupportChannels';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { signInWithPopup, signInWithRedirect, AuthError } from 'firebase/auth';

interface AuthModalProps {
  initialError?: string | null;
}

export const AuthModal: React.FC<AuthModalProps> = ({ initialError = null }) => {
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);

  const mapAuthError = (err: AuthError): { message: string; offerRedirect: boolean } => {
    switch (err.code) {
      case 'auth/popup-blocked':
        return {
          message: 'Your browser blocked the Google sign-in window. Use Redirect Sign-In below.',
          offerRedirect: true,
        };
      case 'auth/popup-closed-by-user':
        return {
          message: 'Google sign-in was closed before completion. Please try again.',
          offerRedirect: false,
        };
      case 'auth/cancelled-popup-request':
        return {
          message: 'Another sign-in request is already in progress.',
          offerRedirect: false,
        };
      case 'auth/unauthorized-domain':
        return {
          message:
            'This domain is not yet authorized in Firebase Authentication. Add this hostname under Authorized Domains in Firebase Console.',
          offerRedirect: false,
        };
      case 'auth/network-request-failed':
        return {
          message: 'Network error while reaching Google Authentication. Check your connection and try again.',
          offerRedirect: false,
        };
      default:
        return {
          message: err.message || 'Unable to authenticate with Google. Please try again.',
          offerRedirect: false,
        };
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setShowRedirectFallback(false);

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const authErr = err as AuthError;
      const mapped = mapAuthError(authErr);
      setError(mapped.message);
      setShowRedirectFallback(mapped.offerRedirect);
      setLoading(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setRedirecting(true);
    setError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const authErr = err as AuthError;
      setError(authErr.message || 'Redirect sign-in failed. Please try popup sign-in.');
      setRedirecting(false);
    }
  };

  const isAuthenticating = loading || redirecting;

  return (
    <div className="cyber-login-bg min-h-screen w-full flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden select-none">
      {/* Animated Blue & Cyan Neon Light Streaks Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[320px] rounded-full bg-blue-600/20 blur-[110px]" />
        <div className="absolute bottom-[-120px] right-[-80px] w-[420px] h-[300px] rounded-full bg-cyan-500/15 blur-[110px]" />

        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          className="cyber-streak-layer absolute inset-0 w-full h-full opacity-90"
        >
          <defs>
            <linearGradient id="cyberStreakA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.65" />
              <stop offset="65%" stopColor="#2563eb" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="cyberStreakB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0" />
              <stop offset="42%" stopColor="#22d3ee" stopOpacity="0.55" />
              <stop offset="75%" stopColor="#3b82f6" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
            </linearGradient>
            <filter id="cyberGlowBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path
            d="M -80 180 C 260 60, 480 420, 820 340 C 1020 295, 1140 160, 1300 90"
            fill="none"
            stroke="url(#cyberStreakA)"
            strokeWidth="5"
            filter="url(#cyberGlowBlur)"
          />
          <path
            d="M -60 540 C 210 640, 490 360, 860 470 C 1060 530, 1180 680, 1320 620"
            fill="none"
            stroke="url(#cyberStreakB)"
            strokeWidth="4.5"
            filter="url(#cyberGlowBlur)"
          />
          <path
            d="M 120 790 C 340 520, 620 560, 980 260 C 1100 160, 1200 140, 1280 180"
            fill="none"
            stroke="url(#cyberStreakA)"
            strokeWidth="2.5"
            opacity="0.75"
          />
        </svg>
      </div>

      {/* Centered Floating Glassy Cyber Blue Login Card */}
      <div
        className={`relative z-10 w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cyber-card-enter ${
          isAuthenticating ? 'max-w-[300px]' : 'max-w-[400px]'
        }`}
      >
        {/* Top-Left Glowing Cyber Corner Accent */}
        <div
          aria-hidden="true"
          className="cyber-corner-accent pointer-events-none absolute -top-2.5 -left-2.5 w-16 h-16 z-20"
        >
          <div
            className="w-full h-full border-t-2 border-l-2 border-cyan-300/90 bg-[#0A2246]/55 backdrop-blur-md"
            style={{
              clipPath: 'polygon(14px 0, 100% 0, 100% 18px, 18px 18px, 18px 100%, 0 100%, 0 14px)',
            }}
          />
        </div>

        {/* Bottom-Right Glowing Cyber Corner Accent */}
        <div
          aria-hidden="true"
          className="cyber-corner-accent pointer-events-none absolute -bottom-2.5 -right-2.5 w-16 h-16 z-20"
        >
          <div
            className="w-full h-full border-b-2 border-r-2 border-cyan-300/90 bg-[#0A2246]/55 backdrop-blur-md"
            style={{
              clipPath:
                'polygon(calc(100% - 18px) 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 calc(100% - 18px), calc(100% - 18px) calc(100% - 18px))',
            }}
          />
        </div>

        {/* Ambient Blue Under-Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 bg-gradient-to-br from-cyan-400/25 via-blue-600/20 to-sky-400/25 blur-xl opacity-80"
        />

        {/* Chamfered Dark-Blue Frosted Glass Card Shell */}
        <div className="cyber-card-shell relative p-[1.5px] shadow-[0_24px_64px_rgba(2,8,24,0.92)]">
          {/* Glowing Chamfered Perimeter Rim SVG */}
          <svg
            viewBox="0 0 400 420"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
          >
            <defs>
              <linearGradient id="cyberCardRim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.95" />
                <stop offset="38%" stopColor="#38bdf8" stopOpacity="0.35" />
                <stop offset="72%" stopColor="#2563eb" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.92" />
              </linearGradient>
            </defs>
            <polygon
              points="24,1 366,1 399,34 399,396 376,419 34,419 1,386 1,24"
              fill="none"
              stroke="url(#cyberCardRim)"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Subtle Inner Specular Glass Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-cyan-300/12 via-blue-400/5 to-transparent"
          />

          <div
            className={`relative z-10 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isAuthenticating ? 'px-6 py-12' : 'px-6 py-8 sm:px-8 sm:py-9'
            }`}
          >
            {isAuthenticating ? (
              /* Morphing Blue Glowing Square Loading State (Matching V3 Reference Video) */
              <div className="flex flex-col items-center justify-center text-center space-y-6 py-2 animate-page-enter">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <div className="cyber-loading-square w-16 h-16 rounded-2xl border-2 border-cyan-300/90 bg-gradient-to-br from-blue-600/35 to-cyan-400/20 backdrop-blur-md" />
                  <div className="absolute w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-500 to-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.9)] animate-pulse" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
                    {redirecting ? 'Redirecting to ' : 'Connecting to '}
                    <span className="text-cyan-300">Google</span>
                  </h2>
                  <p className="text-xs text-slate-300/80">
                    Verifying your Google session securely...
                  </p>
                </div>
              </div>
            ) : (
              /* Glassy Cyber Blue Login Card — Google Auth Only */
              <div className="space-y-6 animate-page-enter">
                {/* Brand Mark + Heading */}
                <div className="space-y-3 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Logo size="md" showWordmark={false} />
                      <span className="font-display text-xs font-extrabold tracking-widest uppercase text-cyan-300/90">
                        B26 BOMBER
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-cyan-500/12 border border-cyan-400/30 text-[10px] font-bold tracking-wider uppercase text-cyan-200">
                      Google Auth
                    </span>
                  </div>

                  <div className="space-y-1 pt-1">
                    <h1 className="font-display text-[28px] sm:text-[31px] font-extrabold tracking-tight leading-tight text-white drop-shadow-[0_2px_14px_rgba(56,189,248,0.3)]">
                      Welcome{' '}
                      <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
                        Back
                      </span>
                    </h1>
                    <p className="text-xs sm:text-[13px] text-slate-300/85 leading-relaxed">
                      Sign in with your Google account to access your secure trading terminal.
                    </p>
                  </div>
                </div>

                {/* Error Alert if Google OAuth Fails */}
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-2xl bg-red-500/12 border border-red-400/35 backdrop-blur-md text-red-200 text-xs text-left flex items-start gap-2.5 animate-page-enter"
                  >
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                {/* Google Authentication Actions Only */}
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading || redirecting}
                    className="cyber-google-btn morph-btn morph-primary w-full rounded-2xl py-2.5 pl-3 pr-2.5 flex items-center justify-between gap-3 font-display text-sm sm:text-[15px] font-bold text-white cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-sm shrink-0">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                    </span>

                    <span className="morph-btn-label flex-1 text-center tracking-wide">
                      Continue with Google
                    </span>

                    <span className="morph-orb w-8 h-8" aria-hidden="true">
                      <ArrowRight className="morph-arrow w-4 h-4 text-white" />
                    </span>
                  </button>

                  {showRedirectFallback && (
                    <button
                      type="button"
                      onClick={handleGoogleRedirect}
                      disabled={loading || redirecting}
                      className="morph-btn morph-primary w-full rounded-2xl py-2 pl-4 pr-2 flex items-center justify-between gap-2 font-display text-xs sm:text-sm font-semibold text-cyan-100 cursor-pointer"
                    >
                      <span className="morph-btn-label flex-1 text-center">
                        Sign in via Google Redirect
                      </span>
                      <span className="morph-orb w-7 h-7" aria-hidden="true">
                        <ArrowRight className="morph-arrow w-3.5 h-3.5 text-white" />
                      </span>
                    </button>
                  )}
                </div>

                {/* Security Footer */}
                <div className="pt-4 border-t border-cyan-300/15 flex items-center justify-center gap-2 text-[11px] text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Secured by Google Authentication</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <LoginWhatsAppButton />
    </div>
  );
};
