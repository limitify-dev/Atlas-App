import React, { useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import { Host, Button as SwiftButton, HStack, VStack, Text as SwiftText, Image as SwiftImage, Gauge as SwiftGauge } from '@expo/ui/swift-ui';
import { clipShape, fixedSize, frame, glassEffect, padding, scaleEffect } from '@expo/ui/swift-ui/modifiers';
import { useTheme } from '@/context/ThemeContext';
import { space } from './index';
import { GlassIconButton } from './GlassIconButton';

export type TopicPill = {
  k: string;
  label: string;
  value: string;
  /** SF Symbol shown when there is no gauge. */
  sf: string;
  tint: string;
  /** 0–100: shows a native ring gauge instead of the symbol. */
  gauge?: number | null;
  gaugeColor?: string;
};

/**
 * Icon tile + native SwiftUI glass pills. Pills slide under the tile and dim
 * as they reach it. Tapping one calls onPress(k).
 */
export function TopicHeader({ pills, onPress }: {pills: TopicPill[]; onPress: (k: string) => void }) {
  const { palette, isDark } = useTheme();
  const pillScroll = useRef(new Animated.Value(0)).current;
  const [pillX, setPillX] = useState<Record<string, number>>({});

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.sm }}>
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingLeft: 10, paddingRight: space.xl, gap: 8, paddingVertical: 12 }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: pillScroll } } }], { useNativeDriver: true })}>
        {pills.map((p) => {
          const x = pillX[p.k];
          const opacity = x == null ? 1 : pillScroll.interpolate({ inputRange: [x - 10, x + 60], outputRange: [1, 0.35], extrapolate: 'clamp' });
          return (
            <Animated.View key={p.k} onLayout={(e) => { const lx = e.nativeEvent.layout.x; setPillX((m) => (m[p.k] === lx ? m : { ...m, [p.k]: lx })); }} style={{ opacity }}>
              <Host matchContents>
                <SwiftButton
                  variant="plain"
                  onPress={() => onPress(p.k)}
                  modifiers={[padding({ horizontal: 12, vertical: 8 }), glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'rectangle' }), clipShape('roundedRectangle', 14)]}>
                  <HStack spacing={8} modifiers={[fixedSize()]}>
                    {p.gauge != null ? (
                      <SwiftGauge
                        type="circularCapacity"
                        current={{ value: p.gauge / 100, label: String(Math.round(p.gauge)) }}
                        min={{ value: 0 }}
                        max={{ value: 1 }}
                        color={p.gaugeColor ?? '#34C759'}
                        modifiers={[scaleEffect(0.55), frame({ width: 28, height: 28 })]}
                      />
                    ) : (
                      <SwiftImage systemName={p.sf as any} size={18} color={p.tint} />
                    )}
                    <VStack alignment="leading" spacing={0}>
                      <SwiftText size={11} color={palette.textSecondary} lineLimit={1} modifiers={[fixedSize()]}>{p.label}</SwiftText>
                      <SwiftText size={15} weight="bold" color={isDark ? '#FFFFFF' : '#0F172A'} lineLimit={1} modifiers={[fixedSize()]}>{p.value}</SwiftText>
                    </VStack>
                  </HStack>
                </SwiftButton>
              </Host>
            </Animated.View>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}
