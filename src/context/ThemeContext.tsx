import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ThemeMode, UserProfile } from '../types';
import { dbService } from '../services/dbService';

const LAST_UID_STORAGE_KEY = 'b26_bomber_last_uid';
const USER_THEME_KEY_PREFIX = 'b26_bomber_theme:';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (nextTheme: ThemeMode) => void;
  savingTheme: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'default',
  setTheme: () => {},
  savingTheme: false,
});

function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'default' || value === 'light' || value === 'dark';
}

function readStoredThemeForUser(userId: string): ThemeMode | null {
  try {
    const raw = localStorage.getItem(`${USER_THEME_KEY_PREFIX}${userId}`);
    return isValidThemeMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredThemeForUser(userId: string, theme: ThemeMode): void {
  try {
    localStorage.setItem(`${USER_THEME_KEY_PREFIX}${userId}`, theme);
    localStorage.setItem(LAST_UID_STORAGE_KEY, userId);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function readInitialBootTheme(): ThemeMode {
  try {
    const lastUid = localStorage.getItem(LAST_UID_STORAGE_KEY);
    if (!lastUid) return 'default';
    return readStoredThemeForUser(lastUid) ?? 'default';
  } catch {
    return 'default';
  }
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);

  // Sync Tailwind dark state cleanly
  if (theme === 'light') {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      theme === 'light' ? '#F8FAFC' : theme === 'dark' ? '#000000' : '#160d2e'
    );
  }
}

export const ThemeProvider: React.FC<{
  user: UserProfile | null;
  authReady?: boolean;
  children: React.ReactNode;
}> = ({ user, authReady = true, children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const initial = readInitialBootTheme();
    applyThemeToDocument(initial);
    return initial;
  });
  const [savingTheme, setSavingTheme] = useState(false);

  const userId = user?.id ?? null;
  const remotePreference = user?.theme_preference;

  // Synchronize active theme per authenticated user (isolated by UID)
  useEffect(() => {
    if (!userId) {
      if (!authReady) {
        return;
      }
      try {
        localStorage.removeItem(LAST_UID_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setThemeState('default');
      applyThemeToDocument('default');
      return;
    }

    const localSaved = readStoredThemeForUser(userId);
    const resolved: ThemeMode = isValidThemeMode(remotePreference)
      ? remotePreference
      : localSaved ?? 'default';

    setThemeState(resolved);
    applyThemeToDocument(resolved);
    writeStoredThemeForUser(userId, resolved);
  }, [userId, authReady, remotePreference]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      const normalized: ThemeMode = isValidThemeMode(nextTheme) ? nextTheme : 'default';
      setThemeState(normalized);
      applyThemeToDocument(normalized);

      if (!userId) return;

      writeStoredThemeForUser(userId, normalized);
      setSavingTheme(true);
      dbService
        .updateUserTheme(userId, normalized)
        .catch((err) => {
          console.error('Failed to persist theme preference:', err);
        })
        .finally(() => {
          setSavingTheme(false);
        });
    },
    [userId]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      savingTheme,
    }),
    [theme, setTheme, savingTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
