import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';
import { T } from './index';

const SEGMENTS = 120;

/** Progress ring whose arc fades in from a faint tail to a solid, rounded tip. */
export function FadeRing({
  value,
  color,
  size = 84,
  stroke = 9,
  font = 24,
  label,
}: {
  value: number;
  color: string;
  size?: number;
  stroke?: number;
  font?: number;
  /** Text inside the ring; defaults to the value. */
  label?: string;
}) {
  const { palette } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = Math.min(100, Math.max(0, value)) / 100;
  const len = progress * c;
  const seg = len / SEGMENTS;
  const theta = progress * 2 * Math.PI;
  const tip = { x: size / 2 + r * Math.cos(theta), y: size / 2 + r * Math.sin(theta) };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={palette.cardTertiary} strokeWidth={stroke} fill="none" />
        {progress > 0
          ? Array.from({ length: SEGMENTS }, (_, i) => (
              <Circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={color}
                strokeOpacity={0.12 + 0.88 * Math.pow(i / (SEGMENTS - 1), 1.15)}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${seg + 0.12} ${c}`}
                strokeDashoffset={-i * seg}
              />
            ))
          : null}
        {progress > 0 ? <Circle cx={tip.x} cy={tip.y} r={stroke / 2} fill={color} /> : null}
      </Svg>
      <T style={{ fontSize: font, lineHeight: font + 4, fontWeight: '700' }}>{label ?? String(value)}</T>
    </View>
  );
}
