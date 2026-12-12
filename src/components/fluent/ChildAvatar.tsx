import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';

/**
 * A friendly animated character for a child: gentle bob, an occasional blink,
 * and a status ring that pulses while the child is on campus. Drawn with SVG
 * (no image download), so it appears instantly — the real photo replaces it
 * when the school has one. Skin/hair vary deterministically per child.
 */
const SKIN = ['#B9774B', '#8D5524', '#A0643A', '#6F4220', '#5C3A21', '#C68642'];
const HAIR = ['#141414', '#1F1612', '#2A1D14'];

export type CampusState = 'present' | 'late' | 'absent' | 'idle';

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function ChildAvatar({
  name,
  gender,
  photoUrl,
  state = 'idle',
  size = 60,
}: {
  name: string;
  gender?: string | null;
  photoUrl?: string | null;
  state?: CampusState;
  size?: number;
}) {
  const { palette } = useTheme();
  const seed = useMemo(() => hash(name), [name]);
  const skin = SKIN[seed % SKIN.length];
  const hair = HAIR[seed % HAIR.length];
  const female = gender === 'FEMALE';

  const enter = useRef(new Animated.Value(0.85)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }).start();
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const blinkLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(2400 + (seed % 2200)),
        Animated.timing(blink, { toValue: 0.08, duration: 80, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 110, useNativeDriver: true }),
      ]),
    );
    bobLoop.start();
    blinkLoop.start();
    return () => {
      bobLoop.stop();
      blinkLoop.stop();
    };
  }, [bob, blink, enter, seed]);

  const live = state === 'present' || state === 'late';
  useEffect(() => {
    if (!live) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [live, pulse]);

  const ringColor = state === 'present' ? palette.success : state === 'late' ? palette.warning : state === 'absent' ? palette.danger : palette.border;
  const box = size + 8;
  const eye = size * 0.058;
  const eyeY = size * 0.455;

  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {live ? (
        <Animated.View
          style={{
            position: 'absolute',
            width: box,
            height: box,
            borderRadius: box / 2,
            borderWidth: 2,
            borderColor: ringColor,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.22] }) }],
          }}
        />
      ) : null}
      <Animated.View
        style={{
          width: size + 4,
          height: size + 4,
          borderRadius: (size + 4) / 2,
          borderWidth: 2,
          borderColor: ringColor,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: enter }],
        }}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={{ width: size - 2, height: size - 2, borderRadius: size / 2, backgroundColor: palette.cardTertiary }} />
        ) : (
          <Animated.View
            style={{
              width: size - 2,
              height: size - 2,
              borderRadius: size / 2,
              overflow: 'hidden',
              backgroundColor: '#E6F0FF',
              transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.025] }) }],
            }}>
            <Svg width={size - 2} height={size - 2} viewBox="0 0 100 100">
              <Circle cx="50" cy="50" r="50" fill="#E6F0FF" />
              {female ? <Path d="M25 50 C22 16 78 16 75 50 L78 78 C70 82 66 72 66 62 L34 62 C34 72 30 82 22 78 Z" fill={hair} /> : null}
              <Path d="M10 100 C12 80 30 72 50 72 C70 72 88 80 90 100 Z" fill="#0B1F44" />
              <Rect x="44" y="60" width="12" height="16" rx="5" fill={skin} />
              <Path d="M42 72 L50 84 L58 72 Z" fill="#FFFFFF" />
              <Ellipse cx="50" cy="46" rx="19" ry="22" fill={skin} />
              <Path
                d={female ? 'M31 46 C29 24 71 24 69 46 C62 37 55 34 50 34 C45 34 38 37 31 46 Z' : 'M30 45 C27 20 73 20 70 45 C66 35 57 30 50 30 C43 30 34 35 30 45 Z'}
                fill={hair}
              />
              <Path d="M43 57 Q50 63 57 57" stroke="#2B1A10" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </Svg>
            {[0.41, 0.59].map((x) => (
              <Animated.View
                key={x}
                style={{
                  position: 'absolute',
                  left: (size - 2) * x - eye / 2,
                  top: eyeY - eye / 2,
                  width: eye,
                  height: eye * 1.25,
                  borderRadius: eye / 2,
                  backgroundColor: '#1B1209',
                  transform: [{ scaleY: blink }],
                }}
              />
            ))}
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

/** A quiet pulsing placeholder, shown while numbers load so the layout never jumps. */
export function Skeleton({ width, height = 14 }: { width: number | string; height?: number }) {
  const { palette } = useTheme();
  const o = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [o]);
  return <Animated.View style={{ width: width as any, height, borderRadius: height / 2, backgroundColor: palette.cardTertiary, opacity: o }} />;
}
