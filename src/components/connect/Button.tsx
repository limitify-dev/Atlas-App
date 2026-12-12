import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { usePressScale } from './hooks';
import { Txt } from './Text';
import { MIN_TARGET, radius, spacing } from './tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Pill button with Apple-style dip-and-spring press feedback. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'md',
  fullWidth,
  style,
}: ButtonProps) {
  const { palette } = useTheme();
  const { scale, onPressIn, onPressOut, tick } = usePressScale({ to: 0.96 });
  const inactive = disabled || loading;

  const bg: Record<Variant, string> = {
    primary: palette.primary,
    secondary: palette.primarySoft,
    ghost: 'transparent',
    danger: palette.danger,
  };
  const fg: Record<Variant, string> = {
    primary: '#FFFFFF',
    secondary: palette.primary,
    ghost: palette.primary,
    danger: '#FFFFFF',
  };

  return (
    <Pressable
      onPress={() => {
        if (inactive) return;
        tick();
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={fullWidth ? styles.fullWidth : undefined}>
      <Animated.View
        style={[
          styles.base,
          size === 'lg' ? styles.lg : styles.md,
          { backgroundColor: bg[variant], opacity: inactive && !loading ? 0.45 : 1 },
          fullWidth && styles.fullWidth,
          { transform: [{ scale }] },
          style,
        ]}>
        {loading ? (
          <ActivityIndicator size="small" color={fg[variant]} />
        ) : (
          <View style={styles.content}>
            {icon && <Ionicons name={icon} size={17} color={fg[variant]} />}
            <Txt preset="headline" color={fg[variant]}>
              {label}
            </Txt>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export const PrimaryButton = (p: Omit<ButtonProps, 'variant'>) => <Button {...p} variant="primary" />;
export const SecondaryButton = (p: Omit<ButtonProps, 'variant'>) => (
  <Button {...p} variant="secondary" />
);
export const GhostButton = (p: Omit<ButtonProps, 'variant'>) => <Button {...p} variant="ghost" />;

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  md: { minHeight: MIN_TARGET, paddingHorizontal: spacing.lg },
  lg: { minHeight: 52, paddingHorizontal: spacing.xl },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fullWidth: { width: '100%' },
});
