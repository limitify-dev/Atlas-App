import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { duration } from './tokens';

/** Tracks the OS "Reduce Motion" setting so animations can be skipped. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}

/**
 * Apple-style press feedback: the surface dips to 0.97 while held, springs back
 * on release, with a light haptic tick. No-ops under Reduce Motion.
 */
export function usePressScale(options?: { to?: number; haptic?: boolean }) {
  const { to = 0.97, haptic = true } = options ?? {};
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();

  const onPressIn = useCallback(() => {
    if (reduced) return;
    Animated.timing(scale, {
      toValue: to,
      duration: duration.fast,
      useNativeDriver: true,
    }).start();
  }, [reduced, scale, to]);

  const onPressOut = useCallback(() => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  }, [reduced, scale]);

  const tick = useCallback(() => {
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [haptic]);

  return { scale, onPressIn, onPressOut, tick, reduced };
}
