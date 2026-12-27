import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SoraTheme,
  SoraThemeMode,
  SoraThemePreference,
  soraDarkTheme,
  soraLightTheme,
} from './tokens';

const STORAGE_KEY = '@flashguide/theme-preference';

interface SoraThemeContextValue {
  theme: SoraTheme;
  mode: SoraThemeMode;
  isDark: boolean;
  preference: SoraThemePreference;
  setPreference: (pref: SoraThemePreference) => void;
}

const SoraThemeContext = createContext<SoraThemeContextValue>({
  theme: soraLightTheme,
  mode: 'light',
  isDark: false,
  preference: 'system',
  setPreference: () => {},
});

export function SoraThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<SoraThemePreference>('system');

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive) return;
        if (raw === 'system' || raw === 'light' || raw === 'dark') {
          setPreferenceState(raw);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setPreference = useCallback((pref: SoraThemePreference) => {
    setPreferenceState(pref);
    AsyncStorage.setItem(STORAGE_KEY, pref).catch(() => {});
  }, []);

  const mode: SoraThemeMode =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const value = useMemo<SoraThemeContextValue>(
    () => ({
      theme: mode === 'dark' ? soraDarkTheme : soraLightTheme,
      mode,
      isDark: mode === 'dark',
      preference,
      setPreference,
    }),
    [mode, preference, setPreference]
  );

  return (
    <SoraThemeContext.Provider value={value}>
      {children}
    </SoraThemeContext.Provider>
  );
}

export function useSoraTheme(): SoraThemeContextValue {
  return useContext(SoraThemeContext);
}
