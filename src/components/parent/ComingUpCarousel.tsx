import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';
import { shadow, space, T } from '@/components/fluent';

export type ComingUpItem = { key: string; kind: 'Exam' | 'Payment' | 'Event'; icon: any; title: string; subtitle: string; date: Date | null; urgent: boolean; route: string };

const ROWS_PER_PAGE = 2;
const AUTO_ADVANCE_MS = 5000;

export function ComingUpCarousel({ items, onOpen }: { items: ComingUpItem[]; onOpen: (route: string) => void }) {
  const { palette, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const pageWidth = width - space.xl;
  const pageCount = Math.ceil(items.length / ROWS_PER_PAGE);
  const scrollX = useRef(new Animated.Value(0)).current;
  const carouselRef = useRef<ScrollView>(null);
  const activePage = useRef(0);
  const touching = useRef(false);

  useEffect(() => {
    if (pageCount < 2) return;
    const timer = setInterval(() => {
      if (touching.current) return;
      const next = (activePage.current + 1) % pageCount;
      activePage.current = next;
      carouselRef.current?.scrollTo({ x: next * pageWidth, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [pageCount, pageWidth]);

  return (
    <View>
      <Animated.ScrollView
        ref={carouselRef as any}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={pageWidth}
        decelerationRate="fast"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => { touching.current = true; }}
        onScrollEndDrag={() => { touching.current = false; }}
        onMomentumScrollEnd={(event) => { activePage.current = Math.round(event.nativeEvent.contentOffset.x / pageWidth); }}
        style={{ marginHorizontal: -space.xl, marginTop: space.sm }}
        contentContainerStyle={{ paddingHorizontal: space.xl }}>
        {Array.from({ length: pageCount }, (_, page) => {
          const pageItems = items.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE);
          return (
            <View key={`coming-up-${page}`} style={{ width: pageWidth, paddingRight: Math.max(space.md, width * 0.06) }}>
              {pageItems.map((item, index) => (
                <View key={item.key}>
                  {index > 0 ? <View style={{ height: 1, backgroundColor: palette.border }} /> : null}
                  <TouchableOpacity activeOpacity={0.7} onPress={() => onOpen(item.route)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                    <View style={[{ width: 52, height: 56, borderRadius: 10, overflow: 'hidden', alignItems: 'center', backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder }, shadow(1, isDark)]}>
                      {item.date ? (
                        <>
                          <View style={{ alignSelf: 'stretch', alignItems: 'center', paddingVertical: 2, backgroundColor: '#FF3B30' }}>
                            <T style={{ fontSize: 10, lineHeight: 13, fontWeight: '700', color: '#fff', letterSpacing: 0.6 }}>{format(item.date, 'MMM').toUpperCase()}</T>
                          </View>
                          <T style={{ fontSize: 24, lineHeight: 34, fontWeight: '600', color: palette.text }}>{format(item.date, 'd')}</T>
                        </>
                      ) : (
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name={item.icon} size={24} color={palette.primary} />
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong" numberOfLines={1}>{item.title}</T>
                      <T variant="caption" tone="muted" numberOfLines={1}>
                        {item.kind}{item.urgent ? ' · Overdue' : item.kind === 'Payment' && !item.date ? ' · Due' : ''} · {item.subtitle}
                      </T>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={palette.primary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          );
        })}
      </Animated.ScrollView>

      {pageCount > 1 ? (
        <View style={{ alignSelf: 'center', marginTop: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {Array.from({ length: pageCount }, (_, page) => (
              <View key={`coming-up-dot-${page}`} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.border, marginRight: page < pageCount - 1 ? 8 : 0 }} />
            ))}
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: palette.primary,
                transform: [{ translateX: scrollX.interpolate({ inputRange: [0, pageWidth * (pageCount - 1)], outputRange: [0, 14 * (pageCount - 1)], extrapolate: 'clamp' }) }],
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
