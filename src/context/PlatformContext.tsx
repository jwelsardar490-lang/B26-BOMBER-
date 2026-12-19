import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TradingPlatform } from '../types';

const SESSION_PLATFORM_KEY = 'b26_session_platform';

interface PlatformContextValue {
  platform: TradingPlatform | null;
  isGoldvest: boolean;
  selectPlatform: (nextPlatform: TradingPlatform) => void;
  clearPlatform: () => void;
}

const PlatformContext = createContext<PlatformContextValue>({
  platform: null,
  isGoldvest: false,
  selectPlatform: () => {},
  clearPlatform: () => {},
});

function isValidPlatform(value: unknown): value is TradingPlatform {
  return value === 'QUOTEX' || value === 'GOLDVEST';
}

function readSessionPlatform(): TradingPlatform | null {
  try {
    const raw = sessionStorage.getItem(SESSION_PLATFORM_KEY);
    return isValidPlatform(raw) ? raw : null;
  } catch {
    return null;
  }
}

const GOLDVEST_FAVICON_SRC =
  '/assets/aistudio/file_0000000039c08207a5290eb29800fa6f_ddfda163.png';
const DEFAULT_FAVICON_HREF = '/favicon.ico';
const DEFAULT_APP_TITLE = 'B26 BOMBER — Premium Trading Software';
const GOLDVEST_APP_TITLE = 'B26 GOLDVEST — Premium Trading Software';

function upsertPlatformLink(id: string, rel: string, href: string, type?: string): void {
  let link = document.getElementById(id) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = id;
    document.head.appendChild(link);
  }
  link.rel = rel;
  if (type) link.type = type;
  else link.removeAttribute('type');
  link.href = href;
}

function applyPlatformToDocument(platform: TradingPlatform | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!platform) {
    root.removeAttribute('data-platform');
    document.title = DEFAULT_APP_TITLE;
    upsertPlatformLink('b26-dynamic-icon', 'icon', DEFAULT_FAVICON_HREF);
    const apple = document.getElementById('b26-dynamic-apple-icon');
    apple?.remove();
    return;
  }

  const isGv = platform === 'GOLDVEST';
  root.setAttribute('data-platform', isGv ? 'goldvest' : 'quotex');
  document.title = isGv ? GOLDVEST_APP_TITLE : DEFAULT_APP_TITLE;

  if (isGv) {
    upsertPlatformLink('b26-dynamic-icon', 'icon', GOLDVEST_FAVICON_SRC, 'image/png');
    upsertPlatformLink('b26-dynamic-apple-icon', 'apple-touch-icon', GOLDVEST_FAVICON_SRC, 'image/png');
  } else {
    upsertPlatformLink('b26-dynamic-icon', 'icon', DEFAULT_FAVICON_HREF);
    const apple = document.getElementById('b26-dynamic-apple-icon');
    apple?.remove();
  }
}

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [platform, setPlatformState] = useState<TradingPlatform | null>(() => {
    const initial = readSessionPlatform();
    applyPlatformToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyPlatformToDocument(platform);
  }, [platform]);

  const selectPlatform = useCallback((nextPlatform: TradingPlatform) => {
    try {
      sessionStorage.setItem(SESSION_PLATFORM_KEY, nextPlatform);
    } catch {
      // Ignore storage restrictions
    }
    applyPlatformToDocument(nextPlatform);
    setPlatformState(nextPlatform);
  }, []);

  const clearPlatform = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION_PLATFORM_KEY);
    } catch {
      // Ignore storage restrictions
    }
    applyPlatformToDocument(null);
    setPlatformState(null);
  }, []);

  const value = useMemo<PlatformContextValue>(
    () => ({
      platform,
      isGoldvest: platform === 'GOLDVEST',
      selectPlatform,
      clearPlatform,
    }),
    [platform, selectPlatform, clearPlatform]
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
};

export function usePlatform(): PlatformContextValue {
  return useContext(PlatformContext);
}
