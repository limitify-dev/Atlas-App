import React, { useRef, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
  Animated,
  Modal,
  Pressable,
} from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { chatService } from '@/api/services/chat.service';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { chatQueryKeys } from '@/api/queryKeys/chat';

const SWIPE_TABS = ['index', 'financials', 'academics', 'communication'] as const;
type SwipeTab = (typeof SWIPE_TABS)[number];

const HIDE_SWIPE_ROUTES = new Set([
  'notifications',
  'announcement-detail',
  'moments',
  'events',
  'feedback',
  'announcements-list',
]);

const { width } = Dimensions.get('window');

// ── More sheet items ──
const MORE_ITEMS = [
  {
    id: 'moments',
    icon: 'images-outline' as const,
    label: 'Moments',
    color: '#EC4899',
    route: '/(app)/parent/moments',
  },
  {
    id: 'events',
    icon: 'calendar-outline' as const,
    label: 'Events',
    color: '#F59E0B',
    route: '/(app)/parent/events',
  },
] as const;

export default function ParentLayout() {
  const router = useRouter();
  const middleScale = useRef(new Animated.Value(1)).current;
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const [showMore, setShowMore] = useState(false);

  const { data: unreadData } = useQuery({
    queryKey: chatQueryKeys.unreadCount(session?.user?.id),
    queryFn: async () => (await chatService.getUnreadCount()).data,
    refetchInterval: 30000,
    enabled: !!session?.user?.id,
  });
  const unreadCount = unreadData?.unreadCount || 0;

  // Stores the Tab navigator's navigation object so the gesture can call navigate()
  const tabNavRef = useRef<any>(null);
  // Tracks the active swipeable tab so the gesture knows which direction to go
  const activeTabRef = useRef<SwipeTab>('index');

  const triggerHaptic = (type: 'light' | 'medium') => {
    if (Platform.OS !== 'web') {
      if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  // Pan gesture: activates on horizontal intent, fails on vertical scroll
  const swipeGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-18, 18])
    .failOffsetY([-22, 22])
    .onEnd(({ translationX, velocityX }) => {
      const nav = tabNavRef.current;
      if (!nav) return;
      const idx = SWIPE_TABS.indexOf(activeTabRef.current);
      if (idx === -1) return;
      const swipedLeft = translationX < -45 || velocityX < -400;
      const swipedRight = translationX > 45 || velocityX > 400;
      if (swipedLeft && idx < SWIPE_TABS.length - 1) {
        triggerHaptic('light');
        nav.navigate(SWIPE_TABS[idx + 1]);
      } else if (swipedRight && idx > 0) {
        triggerHaptic('light');
        nav.navigate(SWIPE_TABS[idx - 1]);
      }
    });

  const openMore = () => {
    triggerHaptic('light');
    setShowMore(true);
  };

  const closeMore = () => setShowMore(false);

  const navigateFromMore = (route: string) => {
    closeMore();
    // Small delay so the sheet closes smoothly before the new screen opens
    setTimeout(() => router.push(route as any), 80);
  };

  const tabPath = `M0,0 L${width / 2 - 55},0 C${width / 2 - 30},0 ${width / 2 - 45},45 ${width / 2},45 C${width / 2 + 45},45 ${width / 2 + 30},0 ${width / 2 + 55},0 L${width},0 L${width},95 L0,95 Z`;

  return (
    <>
      <GestureDetector gesture={swipeGesture}>
        <View style={{ flex: 1 }}>
          <Tabs
            tabBar={({ state, navigation }) => {
              const currentRoute = state.routes[state.index].name;
              // Keep refs in sync so the swipe gesture always has fresh state
              tabNavRef.current = navigation;
              if (!HIDE_SWIPE_ROUTES.has(currentRoute)) {
                activeTabRef.current = currentRoute as SwipeTab;
              }
              if (HIDE_SWIPE_ROUTES.has(currentRoute)) return null;

              const isMiddleActive = currentRoute === 'academics';

              Animated.spring(middleScale, {
                toValue: isMiddleActive ? 0.92 : 1,
                friction: 5,
                useNativeDriver: true,
              }).start();

              return (
                <View style={styles.tabBarWrapper}>
                  {/* SVG Notch background */}
                  <View style={StyleSheet.absoluteFill}>
                    <Svg width={width} height={95} viewBox={`0 0 ${width} 95`}>
                      <Path d={tabPath} fill={palette.card} />
                    </Svg>
                  </View>

                  <View style={styles.tabBarContent}>
                    {/* Left group */}
                    <View style={styles.tabGroup}>
                      <TabItem
                        icon="home-outline"
                        activeIcon="home"
                        label="Home"
                        active={currentRoute === 'index'}
                        activeColor={palette.primary}
                        inactiveColor={palette.textMuted}
                        onPress={() => {
                          triggerHaptic('light');
                          navigation.navigate('index');
                        }}
                      />
                      <TabItem
                        icon="wallet-outline"
                        activeIcon="wallet"
                        label="Financials"
                        active={currentRoute === 'financials'}
                        activeColor={palette.primary}
                        inactiveColor={palette.textMuted}
                        onPress={() => {
                          triggerHaptic('light');
                          navigation.navigate('financials');
                        }}
                      />
                    </View>

                    {/* Middle notch button */}
                    <View style={styles.middleSpace}>
                      <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => {
                          triggerHaptic('medium');
                          navigation.navigate('academics');
                        }}>
                        <Animated.View
                          style={[
                            styles.circle,
                            { transform: [{ scale: middleScale }] },
                            isMiddleActive ? styles.circleActive : styles.circleInactive,
                          ]}>
                          <Ionicons
                            name={isMiddleActive ? 'school' : 'school-outline'}
                            size={32}
                            color="white"
                          />
                        </Animated.View>
                      </TouchableOpacity>
                    </View>

                    {/* Right group */}
                    <View style={styles.tabGroup}>
                      <TabItem
                        icon="chatbubble-ellipses-outline"
                        activeIcon="chatbubble-ellipses"
                        label="Messages"
                        active={currentRoute === 'communication'}
                        badge={unreadCount > 0 ? unreadCount : undefined}
                        badgeBorderColor={palette.card}
                        activeColor={palette.primary}
                        inactiveColor={palette.textMuted}
                        onPress={() => {
                          triggerHaptic('light');
                          navigation.navigate('communication');
                        }}
                      />
                      {/* More tab (not a route — opens bottom sheet) */}
                      <MoreTabItem
                        active={showMore}
                        activeColor={palette.primary}
                        inactiveColor={palette.textMuted}
                        onPress={openMore}
                      />
                    </View>
                  </View>
                </View>
              );
            }}
            screenOptions={{ headerShown: false, tabBarShowLabel: false, lazy: false }}>
            <Tabs.Screen name="index" />
            <Tabs.Screen name="academics" />
            <Tabs.Screen name="communication" />
            <Tabs.Screen name="financials" />
            {/* Stack-only screens (hidden from tab bar) */}
            <Tabs.Screen name="profile" options={{ href: null }} />
            <Tabs.Screen name="notifications" options={{ href: null }} />
            <Tabs.Screen name="announcement-detail" options={{ href: null }} />
            <Tabs.Screen name="moments" options={{ href: null }} />
            <Tabs.Screen name="events" options={{ href: null }} />
            <Tabs.Screen name="feedback" options={{ href: null }} />
            <Tabs.Screen name="announcements-list" options={{ href: null }} />
            <Tabs.Screen name="payment-history" options={{ href: null }} />
          </Tabs>
        </View>
      </GestureDetector>

      {/* ── More bottom sheet ── */}
      <Modal
        visible={showMore}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeMore}>
        <Pressable style={styles.moreOverlay} onPress={closeMore}>
          <Pressable
            style={[styles.moreSheet, { backgroundColor: palette.card }]}
            onPress={() => {}}>
            {/* Handle */}
            <View
              style={[styles.moreHandle, { backgroundColor: isDark ? '#374151' : '#D1D5DB' }]}
            />

            {/* Title row */}
            <View style={styles.moreTitleRow}>
              <Text style={[styles.moreTitle, { color: palette.text }]}>More</Text>
              <TouchableOpacity
                style={[styles.moreClose, { backgroundColor: palette.cardSoft }]}
                onPress={closeMore}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Icon grid */}
            <View style={styles.moreGrid}>
              {MORE_ITEMS.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.moreItem}
                  onPress={() => navigateFromMore(item.route)}
                  activeOpacity={0.72}>
                  <View style={[styles.moreItemCircle]}>
                    <Ionicons name={item.icon} size={30} color={item.color} />
                  </View>
                  <Text style={[styles.moreItemLabel, { color: palette.text }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Feedback banner */}
            <View style={[styles.moreDivider, { backgroundColor: palette.border }]} />
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => navigateFromMore('/(app)/parent/feedback')}
              style={[
                styles.feedbackRow,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,94,196,0.06)' },
              ]}>
              <View style={[styles.feedbackIcon, { backgroundColor: '#005EC4' + '18' }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color="#005EC4" />
              </View>
              <View style={styles.feedbackText}>
                <Text style={[styles.feedbackTitle, { color: palette.text }]}>Share Feedback</Text>
                <Text style={[styles.feedbackSub, { color: palette.textMuted }]}>
                  Report bugs or suggest new features
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// ── More tab button (looks like TabItem but triggers sheet) ──
function MoreTabItem({
  active,
  activeColor,
  inactiveColor,
  onPress,
}: {
  active: boolean;
  activeColor: string;
  inactiveColor: string;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.15, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  const color = active ? activeColor : inactiveColor;
  return (
    <TouchableOpacity style={styles.tabItem} onPress={handlePress} activeOpacity={0.6}>
      <Animated.View style={[{ alignItems: 'center' }, { transform: [{ scale }] }]}>
        <Ionicons
          name={active ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline'}
          size={24}
          color={color}
        />
        <Text style={[styles.tabLabel, { color }]}>More</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ── Standard tab item ──
function TabItem({
  icon,
  activeIcon,
  label,
  active,
  onPress,
  badge,
  badgeBorderColor,
  activeColor,
  inactiveColor,
}: {
  icon: any;
  activeIcon: any;
  label: string;
  active: boolean;
  onPress: () => void;
  badge?: number;
  badgeBorderColor?: string;
  activeColor: string;
  inactiveColor: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.15, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  const color = active ? activeColor : inactiveColor;
  return (
    <TouchableOpacity style={styles.tabItem} onPress={handlePress} activeOpacity={0.6}>
      <Animated.View style={[{ alignItems: 'center' }, { transform: [{ scale }] }]}>
        <View style={styles.iconWrapper}>
          <Ionicons name={active ? activeIcon : icon} size={24} color={color} />
          {badge != null && badge > 0 && (
            <View style={[styles.badge, badgeBorderColor && { borderColor: badgeBorderColor }]}>
              <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.tabLabel, { color }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: -5,
    width,
    height: Platform.OS === 'ios' ? 100 : 85,
    backgroundColor: 'transparent',
  },
  tabBarContent: { flex: 1, flexDirection: 'row', height: 95 },
  tabGroup: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  tabItem: { alignItems: 'center', justifyContent: 'center', minWidth: 70 },
  tabLabel: { fontSize: 10, fontFamily: 'NunitoSemiBold', marginTop: 4 },
  iconWrapper: { position: 'relative' },
  middleSpace: { width: 50, marginBottom: 30, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    top: -28,
  },
  circleInactive: {
    backgroundColor: '#005ec4',
    shadowColor: '#005ec4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  circleActive: {
    backgroundColor: '#005ec4',
    shadowColor: '#005ec4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: '#dc2626',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: '900' },
  // More sheet
  moreOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  moreSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 16,
  },
  moreHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 18,
  },
  moreTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 5,
  },
  moreTitle: { fontSize: 24, fontFamily: 'Cabinet-ExtraBold' },
  moreClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreGrid: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 2,
  },
  moreItem: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 10,
    alignItems: 'center',
  },
  moreItemCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  moreItemLabel: { fontSize: 13, textAlign: 'center', fontFamily: 'NunitoBold' },
  moreDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 12,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 14,
  },
  feedbackIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackText: { flex: 1 },
  feedbackTitle: { fontSize: 14, fontWeight: '700' },
  feedbackSub: { fontSize: 12, marginTop: 1 },
});
