import React, { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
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
  cardSoft: '#F1F5F9',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#E2E8F0',
  input: '#FFFFFF',
  chip: '#EEF2FF',
  primary: '#005EC4',
};

const DARK_PALETTE: ThemePalette = {
  background: '#0B1220',
  card: '#111827',
  cardSoft: '#1F2937',
  text: '#E5E7EB',
  textMuted: '#9CA3AF',
  border: '#334155',
  input: '#0F172A',
  chip: '#1E293B',
  primary: '#4DA3FF',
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

