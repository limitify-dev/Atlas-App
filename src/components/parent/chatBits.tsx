import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, isToday, isYesterday, differenceInCalendarDays } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';
import type { DemoConv } from '@/lib/demoChat';

const HONORIFIC = /^(ms|mr|mrs|dr|coach|driver)\.?\s+/i;
export const initialsOf = (name: string) =>
  name.replace(HONORIFIC, '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

export function shortTime(ts: number) {
  const d = new Date(ts);
  if (isToday(d)) return format(d, 'h:mm a');
  if (isYesterday(d)) return 'Yesterday';
  if (differenceInCalendarDays(new Date(), d) < 7) return format(d, 'EEEE');
  return format(d, 'd MMM');
}

/** Avatar for a conversation: initials (direct), people (group) or megaphone (channel), with an optional presence dot. */
export function ChatAvatar({ conv, size = 52, showPresence = true }: { conv: Pick<DemoConv, 'kind' | 'name' | 'accent' | 'online'>; size?: number; showPresence?: boolean }) {
  const { palette } = useTheme();
  const group = conv.kind !== 'direct';
  const bg = conv.kind === 'channel' ? '#0B1F44' : conv.accent;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: group ? size * 0.32 : size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: group && conv.kind === 'group' ? conv.accent + '22' : bg }}>
        {conv.kind === 'channel' ? (
          <Ionicons name="megaphone" size={size * 0.44} color="#fff" />
        ) : conv.kind === 'group' ? (
          <Ionicons name="people" size={size * 0.48} color={conv.accent} />
        ) : (
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{initialsOf(conv.name)}</Text>
        )}
      </View>
      {showPresence && conv.online ? (
        <View style={{ position: 'absolute', right: -1, bottom: -1, width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15, backgroundColor: '#22C55E', borderWidth: 2.5, borderColor: palette.card }} />
      ) : null}
    </View>
  );
}

/** Three bouncing dots, the classic "typing…" cue. */
export function TypingDots({ color, size = 6 }: { color: string; size?: number }) {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.delay(360 - i * 140),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: size + 6 }}>
      {vals.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            width: size, height: size, borderRadius: size / 2, backgroundColor: color,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
          }}
        />
      ))}
    </View>
  );
}
