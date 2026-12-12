import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';
import { space, T } from './index';

/** Height the pinned title occupies below the status bar; pad scroll content by this. */
export const PINNED_TITLE_HEIGHT = 48;

/**
 * Screen title that stays at the top while the page scrolls. It has no
 * background of its own: once content slides underneath, only a soft blur
 * appears behind it (stronger at the top, fading out toward the bottom edge),
 * so there is never a coloured band.
 */
export function PinnedTitle({ title, scrollY }: { title: string; scrollY: Animated.Value }) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const fade = scrollY.interpolate({ inputRange: [0, 36], outputRange: [0, 1], extrapolate: 'clamp' });
  const h = insets.top + PINNED_TITLE_HEIGHT;
  // Stacked blurs of shrinking height approximate a progressive (fading) blur.
  const layers = [1, 0.88, 0.76, 0.64, 0.52, 0.4, 0.28, 0.16];

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: h + 16, zIndex: 5 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        {layers.map((f) => (
          <BlurView
            key={f}
            intensity={5}
            tint={isDark ? 'dark' : 'light'}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: (h + 16) * f }}
          />
        ))}
      </Animated.View>
      <T style={{ position: 'absolute', left: space.xl, right: space.xl, top: insets.top + 10, textAlign: 'center', fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 }}>{title}</T>
    </View>
  );
}
