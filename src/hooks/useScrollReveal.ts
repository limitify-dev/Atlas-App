import { useMemo, useRef, useState } from 'react';
import { Animated, useWindowDimensions } from 'react-native';

/**
 * Sections unfold from their top edge as they scroll up into view.
 *
 *   const rv = useScrollReveal();
 *   <Animated.ScrollView onScroll={rv.onScroll} scrollEventThrottle={16}>
 *     <View onLayout={(e) => rv.setBaseY(e.nativeEvent.layout.y)}>   // container of sections
 *       <Animated.View {...rv.mark('x')} style={rv.reveal('x')} />
 *
 * A section only carries the animation until it has fully unfolded once (or if it was already
 * on screen at load). After that it is a plain static view: no animated style stays attached,
 * so taps inside it are never affected by animation state, and scrolling stays cheap.
 */
const SPAN = 260;

export function useScrollReveal() {
  const { height: vh } = useWindowDimensions();
  const scrollY = useRef(new Animated.Value(0)).current;
  const ys = useRef<Record<string, number>>({});
  const yNow = useRef(0);
  const baseRef = useRef<number | null>(null);
  const secRef = useRef<Record<string, number>>({});
  const doneRef = useRef<Record<string, boolean>>({});
  const [secY, setSecY] = useState<Record<string, number>>({});
  const [baseY, setBaseYState] = useState<number | null>(null);
  const [, bump] = useState(0);

  const startOf = (k: string) => (baseRef.current ?? 0) + (secRef.current[k] ?? 0) - vh + 90;

  const setBaseY = (v: number) => { baseRef.current = v; setBaseYState((p) => (p === v ? p : v)); };

  const mark = (k: string) => ({
    onLayout: (e: any) => {
      const y = e.nativeEvent.layout.y;
      ys.current[k] = y;
      secRef.current[k] = y;
      setSecY((prev) => (prev[k] === y ? prev : { ...prev, [k]: y }));
    },
  });

  const reveal = (k: string) => {
    if (baseY == null || secY[k] == null) return {};
    const start = baseY + secY[k] - vh + 90;
    // Already unfolded (or on screen from the start): plain static view.
    if (doneRef.current[k] || yNow.current >= start + SPAN) { doneRef.current[k] = true; return {}; }
    const p = scrollY.interpolate({ inputRange: [start, start + SPAN], outputRange: [0, 1], extrapolate: 'clamp' });
    return {
      opacity: p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.7, 1] }),
      transformOrigin: 'top',
      transform: [
        { perspective: 900 },
        { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) },
        { rotateX: p.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '0deg'] }) },
        { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
      ],
    } as any;
  };

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (e: any) => {
          const y = e.nativeEvent.contentOffset.y;
          yNow.current = y;
          let changed = false;
          for (const k of Object.keys(secRef.current)) {
            if (!doneRef.current[k] && y >= startOf(k) + SPAN) { doneRef.current[k] = true; changed = true; }
          }
          if (changed) bump((n) => n + 1); // re-render once so finished sections drop their animated style
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vh],
  );

  return { scrollY, onScroll, mark, reveal, setBaseY, baseY, ys };
}
