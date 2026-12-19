import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, getRedirectResult, signOut } from 'firebase/auth';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile } from './types';
import { dbService } from './services/dbService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthModal } from './components/AuthModal';
import { AdminAccessModal } from './components/AdminAccessModal';
import { Navbar } from './components/Navbar';
import { ExclusiveSidebar } from './components/ExclusiveSidebar';
import { StartupSplash } from './components/StartupSplash';
import { FloatingTelegramWidget } from './components/SupportChannels';
import { MorphTouchController } from './components/MorphTouchController';
import { Dashboard } from './pages/Dashboard';
import { LiveSignal } from './pages/LiveSignal';
import { FutureSignal } from './pages/FutureSignal';
import { Profile } from './pages/Profile';
import { Upgrade } from './pages/Upgrade';
import { AdminPanel } from './pages/AdminPanel';
import { SignalHistory } from './pages/SignalHistory';
import { TradingCalculatorPage } from './pages/TradingCalculatorPage';
import { EconomicCalendarPage } from './pages/EconomicCalendarPage';
import { MyRewardsPage } from './pages/MyRewardsPage';
import { HelpSupportPage } from './pages/HelpSupportPage';
import { SecurityCenterPage } from './pages/SecurityCenterPage';
import { DailyStreakPage } from './pages/DailyStreakPage';
import { MysteryBoxPage } from './pages/MysteryBoxPage';
import { BadgeCollectionPage } from './pages/BadgeCollectionPage';
import { CommunityFeedPage } from './pages/CommunityFeedPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoadingProvider, useLoadingContext } from './context/LoadingContext';
import { ThemeProvider } from './context/ThemeContext';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { PlatformSelectionScreen } from './components/PlatformSelectionScreen';

const ROUTE_LOADING_MESSAGES: Record<string, string> = {
  dashboard: 'Preparing Trading Dashboard...',
  live: 'Connecting to Market Data...',
  future: 'Loading Market Charts...',
  history: 'Loading Signal History...',
  profile: 'Preparing Account Profile...',
  upgrade: 'Loading Membership Plans...',
  admin: 'Preparing Admin Panel...',
  calculator: 'Loading Trading Calculator...',
  calendar: 'Loading Economic Calendar...',
  rewards: 'Preparing Rewards Gallery...',
  support: 'Opening Support Center...',
  security: 'Preparing Security Center...',
  'daily-streak': 'Syncing Daily Login Streak...',
  'mystery-box': 'Unlocking Mystery Vault...',
  'badge-collection': 'Loading 3D Badge Collection...',
  'community-feed': 'Loading Community Feed...',
  leaderboard: 'Loading Live Leaderboard...',
};

interface AppContentProps {
  user: UserProfile | null;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  authReady: boolean;
  authError: string | null;
}

function AppContent({ user, setUser, authReady, authError }: AppContentProps) {
  const [splashDone, setSplashDone] = useState(false);
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const loadingCtx = useLoadingContext();
  const { platform, selectPlatform, clearPlatform } = usePlatform();

  useEffect(() => {
    if (!user) {
      setIsAdminMode(false);
      setShowAdminModal(false);
      setIsSidebarOpen(false);
    }
  }, [user]);

  const navigateTo = (nextTab: string) => {
    if (nextTab === currentTab && !isAdminMode) {
      return;
    }

    const message = ROUTE_LOADING_MESSAGES[nextTab] || 'Almost Ready...';
    if (loadingCtx) {
      loadingCtx.navigateWithLoader(nextTab, message, () => {
        setShowAdminModal(false);
        setIsAdminMode(false);
        setCurrentTab(nextTab);
      });
    } else {
      setShowAdminModal(false);
      setIsAdminMode(false);
      setCurrentTab(nextTab);
    }
  };

  const handleLogout = async () => {
    await dbService.logoutAdminServer();
    await signOut(auth);
    loadingCtx?.resetVisitedPages();
    clearPlatform();
    setIsAdminMode(false);
    setShowAdminModal(false);
    setIsSidebarOpen(false);
    setCurrentTab('dashboard');
  };

  const handleExitAdmin = async () => {
    const message = ROUTE_LOADING_MESSAGES[currentTab] || 'Preparing Trading Dashboard...';
    if (loadingCtx) {
      loadingCtx.navigateWithLoader(currentTab, message, async () => {
        await dbService.logoutAdminServer();
        setIsAdminMode(false);
      });
    } else {
      await dbService.logoutAdminServer();
      setIsAdminMode(false);
    }
  };

  const handleOpenAdmin = () => {
    setIsAdminMode(false);
    setShowAdminModal(true);
  };

  const handleAdminSuccess = () => {
    if (loadingCtx) {
      loadingCtx.navigateWithLoader('admin', ROUTE_LOADING_MESSAGES.admin, () => {
        setShowAdminModal(false);
        setIsAdminMode(true);
      });
    } else {
      setShowAdminModal(false);
      setIsAdminMode(true);
    }
  };

  if (!authReady || !splashDone) {
    return (
      <StartupSplash
        authReady={authReady}
        onComplete={() => setSplashDone(true)}
      />
    );
  }

  if (!user) {
    return (
      <>
        <AuthModal initialError={authError} />
        <MorphTouchController />
      </>
    );
  }

  if (!platform) {
    return (
      <>
        <PlatformSelectionScreen
          userName={user.name}
          onSelectPlatform={(chosen) => {
            setCurrentTab('dashboard');
            selectPlatform(chosen);
          }}
        />
        <MorphTouchController />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-luxury-canvas text-[#F8F7FC] transition-colors duration-300">
      {showAdminModal && (
        <AdminAccessModal
          onSuccess={handleAdminSuccess}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {!isAdminMode && (
        <>
          <Navbar
            currentTab={currentTab}
            setCurrentTab={navigateTo}
            user={user}
            onOpenSidebar={() => setIsSidebarOpen((prev) => !prev)}
          />
          <ExclusiveSidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            user={user}
            currentTab={currentTab}
            setCurrentTab={navigateTo}
          />
        </>
      )}

      <main className={!isAdminMode ? 'w-full pb-12 md:pb-24' : 'w-full'}>
        {isAdminMode ? (
          <AdminPanel currentUser={user} onExitAdmin={handleExitAdmin} />
        ) : (
          <>
            {currentTab === 'dashboard' && (
              <Dashboard
                user={user}
                setCurrentTab={navigateTo}
                onOpenAdmin={handleOpenAdmin}
              />
            )}
            {currentTab === 'live' && (
              <LiveSignal user={user} setCurrentTab={navigateTo} />
            )}
            {currentTab === 'future' && (
              <FutureSignal user={user} setCurrentTab={navigateTo} />
            )}
            {currentTab === 'profile' && (
              <Profile
                user={user}
                onLogout={handleLogout}
                onProfileUpdated={(updated) => setUser(updated)}
                setCurrentTab={navigateTo}
              />
            )}
            {currentTab === 'upgrade' && <Upgrade user={user} />}
            {currentTab === 'history' && (
              <SignalHistory user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'calculator' && (
              <TradingCalculatorPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'calendar' && (
              <EconomicCalendarPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'rewards' && (
              <MyRewardsPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'support' && (
              <HelpSupportPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'security' && (
              <SecurityCenterPage user={user} onBack={() => navigateTo('dashboard')} onLogout={handleLogout} />
            )}
            {currentTab === 'daily-streak' && (
              <DailyStreakPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'mystery-box' && (
              <MysteryBoxPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'badge-collection' && (
              <BadgeCollectionPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'community-feed' && (
              <CommunityFeedPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
            {currentTab === 'leaderboard' && (
              <LeaderboardPage user={user} onBack={() => navigateTo('dashboard')} />
            )}
          </>
        )}
      </main>
      {!isAdminMode && <FloatingTelegramWidget />}
      <MorphTouchController />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let unsubscribeUserDoc: (() => void) | null = null;

    getRedirectResult(auth).catch((err) => {
      if (mounted && err?.message) {
        setAuthError(err.message);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubscribeUserDoc) {
        unsubscribeUserDoc();
        unsubscribeUserDoc = null;
      }

      if (!mounted) return;
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await dbService.syncAuthenticatedUser(fbUser);
        if (!mounted) return;
        setUser(profile);
        setAuthError(null);
        dbService
          .recordDailyLoginStreak(profile.id)
          .then((col) => {
            if (col) {
              dbService.syncAutomaticStreakMilestones(profile, col.current_streak).catch(() => {});
            }
          })
          .catch((streakErr) => {
            console.warn('Daily login streak check-in notice:', streakErr);
          });
        dbService.settlePreviousDailyWinnerIfNeeded(profile).catch(() => {});
        dbService.recordSecurityLoginEvent(fbUser).catch((secErr) => {
          console.warn('Security login event notice:', secErr);
        });

        // Live sync membership & profile updates so admin payment verification activates immediately
        unsubscribeUserDoc = onSnapshot(
          doc(db, 'users', fbUser.uid),
          (snap) => {
            if (!mounted || !snap.exists()) return;
            const d = snap.data();
            const createdRaw = d.created_at;
            const createdIso =
              createdRaw instanceof Timestamp
                ? createdRaw.toDate().toISOString()
                : typeof createdRaw === 'string'
                  ? createdRaw
                  : new Date().toISOString();

            setUser((prev) => {
              const isLife = Boolean(d.lifetime_premium) || Boolean(prev?.lifetime_premium);
              const isPrem = isLife || d.membership_type === 'PREMIUM';
              const nextTheme =
                d.theme_preference === 'light' ||
                d.theme_preference === 'dark' ||
                d.theme_preference === 'default'
                  ? d.theme_preference
                  : prev?.theme_preference;
              return {
                id: String(d.id || fbUser.uid),
                name: String(d.name || prev?.name || 'Trader'),
                email: String(d.email || prev?.email || ''),
                avatar_url: typeof d.avatar_url === 'string' ? d.avatar_url : prev?.avatar_url || '',
                membership_type: isPrem ? 'PREMIUM' : 'FREE',
                lifetime_premium: isLife,
                theme_preference: nextTheme,
                created_at: createdIso,
              };
            });
          },
          () => {
            // Non-fatal listener fallback; initial profile already loaded
          }
        );
      } catch (err) {
        console.error('Failed to load user profile:', err);
        if (mounted) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Unable to load your account profile from Firestore.'
          );
        }
      } finally {
        if (mounted) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      mounted = false;
      if (unsubscribeUserDoc) unsubscribeUserDoc();
      unsubscribe();
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider user={user} authReady={authReady}>
        <PlatformProvider>
          <LoadingProvider>
            <AppContent
              user={user}
              setUser={setUser}
              authReady={authReady}
              authError={authError}
            />
          </LoadingProvider>
        </PlatformProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
