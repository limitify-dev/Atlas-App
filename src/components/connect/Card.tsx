import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { usePressScale } from './hooks';
import { elevation, radius, spacing } from './tokens';

export interface ConnectCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Rendered flush at the top with no padding — images, collages, banners. */
  media?: React.ReactNode;
  /** Inner padding around `children`. Set false when children manage their own. */
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  disabled?: boolean;
}

/**
 * The one card. Opaque surface, 18pt corners, hairline border, a shadow so
 * faint it only lifts the card off the page (depth, not decoration). Presses
 * dip-and-spring with a haptic tick. Everything in a Connect feed sits in one
 * of these.
 */
export function ConnectCard({
  children,
  onPress,
  onLongPress,
  media,
  padded = true,
  style,
  accessibilityLabel,
  disabled,
}: ConnectCardProps) {
  const { palette } = useTheme();
  const { scale, onPressIn, onPressOut, tick } = usePressScale();

  const surface = (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.border },
        elevation.card,
        style,
      ]}>
      {media != null && <View style={styles.media}>{media}</View>}
      <View style={padded ? styles.body : undefined}>{children}</View>
    </View>
  );

  if (!onPress && !onLongPress) return surface;

  return (
    <Pressable
      onPress={
        onPress
          ? () => {
              tick();
              onPress();
            }
          : undefined
      }
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}>
      <Animated.View style={{ transform: [{ scale }] }}>{surface}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  media: { width: '100%' },
  body: { padding: spacing.md },
});
