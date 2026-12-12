import React, { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { useStorageState } from '@/lib/useStorageState';

export type ThemeMode = 'system' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

type ThemePalette = {
  background: string;
  card: string;
  cardSoft: string;
  text: string;
  textMuted: string;
  border: string;
  input: string;
  chip: string;
  primary: string;
  /** Deep navy — solid buttons and headers (Unison's primary). */
  navy: string;
  /** Third surface level — segmented tracks, wells. */
  cardTertiary: string;
  /** Hairline around cards. */
  cardBorder: string;
  textSecondary: string;
  /** Tinted wash of the accent — selected chips, icon tiles, subtle fills. */
  primarySoft: string;
  /** Semantic status colours + their washes (for pills, banners, cards). */
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  /** Full-screen dim behind modals and sheets. */
  scrim: string;
};

type ThemeContextType = {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleDark: () => void;
  palette: ThemePalette;
};

const LIGHT_PALETTE: ThemePalette = {
  background: '#F8FAFC',
  card: '#FFFFFF',
  cardSoft: '#EEF2F7',
  text: '#0F172A',
  textMuted: '#64748B',
  textSecondary: '#334155',
  border: '#E2E8F0',
  cardBorder: '#E8EDF5',
  cardTertiary: '#EEF2F7',
  input: '#FFFFFF',
  chip: '#EEF2FF',
  primary: '#2563EB',
  navy: '#0B1F44',
  primarySoft: '#E6F0FF',
  danger: '#EF4444',
  dangerSoft: '#FCEDEC',
  warning: '#F59E0B',
  warningSoft: '#FBF1E1',
  success: '#22C55E',
  successSoft: '#E7F4EF',
  scrim: 'rgba(15, 23, 42, 0.45)',
};

const DARK_PALETTE: ThemePalette = {
  background: '#000000',
  card: '#121212',
  cardSoft: '#1C1C1E',
  text: '#FFFFFF',
  textMuted: '#A8A8A8',
  textSecondary: '#D4D4D4',
  border: '#262626',
  cardBorder: '#262626',
  cardTertiary: '#1C1C1E',
  input: '#0A0A0A',
  chip: '#1C1C1E',
  primary: '#60A5FA',
  navy: '#2563EB',
  primarySoft: 'rgba(255,255,255,0.10)',
  danger: '#FF6B6B',
  dangerSoft: '#3A1E1E',
  warning: '#E5B267',
  warningSoft: '#2E2616',
  success: '#3FCA8B',
  successSoft: '#16281F',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [[isLoadingMode, storedMode], setStoredMode] = useStorageState('themeMode');
  const systemScheme = useColorScheme();

  const mode: ThemeMode = useMemo(() => {
    if (!storedMode) return 'system';
    if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') {
      return storedMode;
    }
    return 'system';
  }, [storedMode]);

  const resolvedTheme: ResolvedTheme = useMemo(() => {
    if (mode === 'light' || mode === 'dark') return mode;
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [mode, systemScheme]);

  const isDark = resolvedTheme === 'dark';

  // Native UI (the iOS tab bar, alerts, keyboards) follows the OS appearance, so push the
  // user's choice down to it; null hands control back to the device.
  useEffect(() => {
    Appearance.setColorScheme(mode === 'system' ? null : mode);
  }, [mode]);

  const setMode = (nextMode: ThemeMode) => {
    setStoredMode(nextMode);
  };

  const toggleDark = () => {
    setMode(isDark ? 'light' : 'dark');
  };

  const value: ThemeContextType = {
    mode,
    resolvedTheme,
    isDark,
    setMode,
    toggleDark,
    palette: isDark ? DARK_PALETTE : LIGHT_PALETTE,
  };

  // Theme mode is fast to read; even while loading, use system defaults.
  if (isLoadingMode) {
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}

/**
 * Always mirrors the phone's live OS appearance, ignoring any theme a signed-in
 * user has manually saved in Settings. For screens that render before we know
 * who's signing in — the auth stack — so the device (not a stored preference
 * that may belong to whoever used this phone last) decides light vs dark.
 */
export function useSystemTheme() {
  const systemScheme = useColorScheme();
  const isDark = systemScheme === 'dark';
  return { isDark, palette: isDark ? DARK_PALETTE : LIGHT_PALETTE };
}

