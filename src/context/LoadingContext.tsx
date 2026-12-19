import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { NeonTradingLoader } from '../components/NeonTradingLoader';

interface ActiveTask {
  key: string;
  message: string;
}

interface LoadingContextValue {
  startTask: (key: string, message: string) => void;
  stopTask: (key: string) => void;
  hasVisitedPage: (pageKey: string) => boolean;
  markPageVisited: (pageKey: string) => void;
  isNavigatingTo: (pageKey: string) => boolean;
  navigateWithLoader: (
    targetKey: string,
    statusMessage: string,
    commitRoute: () => void | Promise<void>
  ) => void;
  resetVisitedPages: () => void;
}

const LoadingContext = createContext<LoadingContextValue | null>(null);

const INITIAL_PAGE_DEBOUNCE_MS = 120;
const NAV_COVER_DELAY_MS = 170;
const NAV_MIN_VISIBLE_MS = 520;
const MAX_LOCK_FAILSAFE_MS = 6500;
const FADE_OUT_MS = 300;

export const LoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<ActiveTask[]>([]);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  const visitedPagesRef = useRef<Set<string>>(new Set());
  const activeNavTargetRef = useRef<string | null>(null);
  const navTokenRef = useRef<number>(0);
  const shownAtRef = useRef<number>(0);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const minNavTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDisplayTimers = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (unmountTimerRef.current) {
      clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
  };

  const clearNavTimers = () => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (minNavTimerRef.current) {
      clearTimeout(minNavTimerRef.current);
      minNavTimerRef.current = null;
    }
  };

  const startTask = useCallback((key: string, message: string) => {
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.key === key);
      if (idx >= 0) {
        if (prev[idx].message === message) return prev;
        const copy = [...prev];
        copy[idx] = { key, message };
        return copy;
      }
      return [...prev, { key, message }];
    });
  }, []);

  const stopTask = useCallback((key: string) => {
    setTasks((prev) => {
      if (!prev.some((t) => t.key === key)) return prev;
      return prev.filter((t) => t.key !== key);
    });
  }, []);

  const hasVisitedPage = useCallback((pageKey: string) => {
    return visitedPagesRef.current.has(pageKey);
  }, []);

  const markPageVisited = useCallback((pageKey: string) => {
    visitedPagesRef.current.add(pageKey);
  }, []);

  const isNavigatingTo = useCallback((pageKey: string) => {
    return activeNavTargetRef.current === pageKey;
  }, []);

  const navigateWithLoader = useCallback(
    (
      targetKey: string,
      statusMessage: string,
      commitRoute: () => void | Promise<void>
    ) => {
      const token = ++navTokenRef.current;
      clearDisplayTimers();
      clearNavTimers();

      activeNavTargetRef.current = targetKey;
      const navTaskKey = `nav:${targetKey}`;

      // 1. Immediately mount and show the existing NeonTradingLoader BEFORE changing route
      setTasks([{ key: navTaskKey, message: statusMessage }]);
      setMounted(true);
      shownAtRef.current = performance.now();

      requestAnimationFrame(() => {
        if (navTokenRef.current === token) {
          setVisible(true);
        }
      });

      // Failsafe so no navigation error or stalled API can ever cause infinite loading
      failsafeTimerRef.current = setTimeout(() => {
        if (navTokenRef.current === token) {
          activeNavTargetRef.current = null;
          setTasks([]);
        }
      }, MAX_LOCK_FAILSAFE_MS);

      // 2. Once pure black loader shields the viewport, mount the destination page underneath
      commitTimerRef.current = setTimeout(() => {
        if (navTokenRef.current !== token) return;

        Promise.resolve()
          .then(() => commitRoute())
          .catch((err) => {
            console.error('Navigation error:', err);
          })
          .finally(() => {
            if (navTokenRef.current !== token) return;

            const elapsed = performance.now() - shownAtRef.current;
            const remainingMinMs = Math.max(0, NAV_MIN_VISIBLE_MS - elapsed);

            minNavTimerRef.current = setTimeout(() => {
              if (navTokenRef.current !== token) return;
              // Wait 1 paint frame so destination page DOM is ready underneath
              requestAnimationFrame(() => {
                if (navTokenRef.current !== token) return;
                stopTask(navTaskKey);
              });
            }, remainingMinMs);
          });
      }, NAV_COVER_DELAY_MS);
    },
    [stopTask]
  );

  const resetVisitedPages = useCallback(() => {
    navTokenRef.current += 1;
    clearDisplayTimers();
    clearNavTimers();
    activeNavTargetRef.current = null;
    visitedPagesRef.current.clear();
    setTasks([]);
    setVisible(false);
    setMounted(false);
  }, []);

  const hasActiveTasks = tasks.length > 0;
  const hasNavTask = tasks.some((t) => t.key.startsWith('nav:'));

  useEffect(() => {
    clearDisplayTimers();

    if (hasActiveTasks) {
      if (visible || hasNavTask) {
        // Navigation tasks mount & reveal immediately; keep failsafe armed
        failsafeTimerRef.current = setTimeout(() => {
          activeNavTargetRef.current = null;
          setTasks([]);
        }, MAX_LOCK_FAILSAFE_MS);
        return;
      }

      // Non-navigation initial page fetch uses a short debounce so instant loads never flicker
      debounceTimerRef.current = setTimeout(() => {
        setMounted(true);
        shownAtRef.current = performance.now();
        requestAnimationFrame(() => setVisible(true));
        failsafeTimerRef.current = setTimeout(() => {
          activeNavTargetRef.current = null;
          setTasks([]);
        }, MAX_LOCK_FAILSAFE_MS);
      }, INITIAL_PAGE_DEBOUNCE_MS);
      return;
    }

    // All tasks finished (both nav hold & destination async data fetch) -> smoothly reveal page
    activeNavTargetRef.current = null;
    if (mounted) {
      const elapsed = performance.now() - shownAtRef.current;
      const waitMs = visible ? Math.max(0, 120 - elapsed) : 0;

      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
        unmountTimerRef.current = setTimeout(() => {
          setMounted(false);
        }, FADE_OUT_MS);
      }, waitMs);
    }
  }, [hasActiveTasks, hasNavTask, visible, mounted]);

  useEffect(() => {
    return () => {
      clearDisplayTimers();
      clearNavTimers();
    };
  }, []);

  const currentMessage = tasks.length > 0 ? tasks[tasks.length - 1].message : null;

  const value = useMemo<LoadingContextValue>(
    () => ({
      startTask,
      stopTask,
      hasVisitedPage,
      markPageVisited,
      isNavigatingTo,
      navigateWithLoader,
      resetVisitedPages,
    }),
    [
      startTask,
      stopTask,
      hasVisitedPage,
      markPageVisited,
      isNavigatingTo,
      navigateWithLoader,
      resetVisitedPages,
    ]
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      {mounted && (
        <NeonTradingLoader
          visible={visible}
          statusMessage={currentMessage}
          zIndexClass="z-[115]"
        />
      )}
    </LoadingContext.Provider>
  );
};

export function useLoadingContext(): LoadingContextValue | null {
  return useContext(LoadingContext);
}

/**
 * Coordinates destination readiness with the global NeonTradingLoader.
 * Holds the full-screen loader during initial boot or an active route transition
 * until the destination page finishes its async data fetch, without triggering
 * on in-page refresh/action buttons.
 */
export function usePageLoadingEffect(
  pageKey: string,
  isLoading: boolean,
  statusMessage: string
) {
  const ctx = useLoadingContext();
  const activeForThisMountRef = useRef(false);

  useEffect(() => {
    if (!ctx) return;

    if (isLoading) {
      if (!ctx.hasVisitedPage(pageKey) || ctx.isNavigatingTo(pageKey)) {
        activeForThisMountRef.current = true;
        ctx.startTask(`page:${pageKey}`, statusMessage);
      }
    } else {
      if (activeForThisMountRef.current) {
        activeForThisMountRef.current = false;
        ctx.stopTask(`page:${pageKey}`);
      }
      ctx.markPageVisited(pageKey);
    }
  }, [ctx, pageKey, isLoading, statusMessage]);

  useEffect(() => {
    return () => {
      if (ctx && activeForThisMountRef.current) {
        activeForThisMountRef.current = false;
        ctx.stopTask(`page:${pageKey}`);
      }
    };
  }, [ctx, pageKey]);
}
