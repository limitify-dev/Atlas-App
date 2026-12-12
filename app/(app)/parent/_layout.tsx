import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';

/**
 * Parent portal shell. The four main places live in the native tab bar
 * (see (tabs)/_layout); every other screen (profile, notifications, events…)
 * is pushed on top of the tabs as a normal stack screen, so it can be opened
 * from anywhere and goes back with the system gesture.
 */
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function ParentLayout() {
  const { palette } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="new-message" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
