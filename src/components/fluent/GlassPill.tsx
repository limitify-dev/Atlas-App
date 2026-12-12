import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@/context/ThemeContext';

/** Apple-style frosted pill: system blur material, soft tint and a bright hairline edge. */
export function GlassPill({
  children,
  onPress,
  radius = 22,
  style,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  radius?: number;
  style?: ViewStyle;
}) {
  const { isDark } = useTheme();
  const body = (
    <View
      style={[
        {
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth * 2,
          borderColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)',
          shadowColor: '#0B1B3A',
          shadowOpacity: isDark ? 0.4 : 0.1,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
        },
        style,
      ]}>
      <BlurView intensity={isDark ? 50 : 70} tint={isDark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.45)' }]} />
      {children}
    </View>
  );
  return onPress ? (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress}>
      {body}
    </TouchableOpacity>
  ) : (
    body
  );
}
