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
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { chatService } from '@/api/services/chat.service';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { chatQueryKeys } from '@/api/queryKeys/chat';
import { CreateSheet, type CreateItem } from '@/components/connect';

const { width } = Dimensions.get('window');

// ── More sheet items ──
const MORE_ITEMS = [
  {
    id: 'events',
    icon: 'calendar-outline' as const,
    label: 'Events',
    color: '#F59E0B',
    route: '/(app)/(admin)/events',
  },
  {
    id: 'polls',
    icon: 'bar-chart-outline' as const,
    label: 'Polls',
    color: '#8B5CF6',
    route: '/(app)/(admin)/polls',
  },
  {
    id: 'settings',
    icon: 'settings-outline' as const,
    label: 'Settings',
    color: '#64748B',
    route: '/settings',
  },
] as const;

export default function AdminLayout() {
  const router = useRouter();
  const middleScale = useRef(new Animated.Value(1)).current;
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const [showMore, setShowMore] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const createItems: CreateItem[] = [
    {
      key: 'announcement',
      icon: 'megaphone-outline',
      label: 'Announcement',
      description: 'Share news with the whole school',
      color: '#005EC4',
      onPress: () => router.push('/(app)/(admin)/compose-announcement' as any),
    },
    {
      key: 'event',
      icon: 'calendar-outline',
      label: 'Event',
      description: 'Add something to the school calendar',
      color: '#F59E0B',
      onPress: () => router.push('/(app)/(admin)/compose-event' as any),
    },
    {
      key: 'moment',
      icon: 'images-outline',
      label: 'Moment',
      description: 'Post a photo album from class or an activity',
      color: '#EC4899',
      onPress: () => router.push('/(app)/(create)/moment' as any),
    },
    {
      key: 'poll',
      icon: 'bar-chart-outline',
      label: 'Poll',
      description: 'Ask a quick question and collect votes',
      color: '#8B5CF6',
      onPress: () => router.push('/(app)/(create)/poll' as any),
    },
  ];

  const { data: unreadData } = useQuery({
    queryKey: chatQueryKeys.unreadCount(session?.user?.id),
    queryFn: async () => {
      const res = await chatService.getUnreadCount();
      return res.data;
    },
    refetchInterval: 30000,
    enabled: !!session?.user?.id,
  });

  const unreadCount = unreadData?.unreadCount || 0;

  const triggerHaptic = (type: 'light' | 'medium') => {
    if (Platform.OS !== 'web') {
      if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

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
      <Tabs
        tabBar={({ state, navigation }) => {
          const currentRoute = state.routes[state.index].name;
          const isMiddleActive = showCreate;

          Animated.spring(middleScale, {
            toValue: isMiddleActive ? 0.92 : 1,
            friction: 5,
            useNativeDriver: true,
          }).start();

          return (
            <View style={styles.tabBarWrapper}>
              <View style={StyleSheet.absoluteFill}>
                <Svg width={width} height={95} viewBox={`0 0 ${width} 95`}>
                  <Path d={tabPath} fill={palette.card} />
                </Svg>
              </View>

              <View style={styles.tabBarContent}>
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
                    icon="megaphone-outline"
                    activeIcon="megaphone"
                    label="Announcements"
                    active={currentRoute === 'announcements'}
                    activeColor={palette.primary}
                    inactiveColor={palette.textMuted}
                    onPress={() => {
                      triggerHaptic('light');
                      navigation.navigate('announcements');
                    }}
                  />
                </View>

                <View style={styles.middleSpace}>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => {
                      triggerHaptic('medium');
                      setShowCreate(true);
                    }}>
                    <Animated.View
                      style={[
                        styles.circle,
                        { transform: [{ scale: middleScale }] },
                        isMiddleActive ? styles.circleActive : styles.circleInactive,
                        { backgroundColor: palette.primary, shadowColor: palette.primary },
                      ]}>
                      <Ionicons name="add" size={32} color="white" />
                    </Animated.View>
                  </TouchableOpacity>
                </View>

                <View style={styles.tabGroup}>
                  <TabItem
                    icon="chatbubble-ellipses-outline"
                    activeIcon="chatbubble-ellipses"
                    label="Messages"
                    active={currentRoute === 'communication'}
                    badge={unreadCount}
                    badgeBorderColor={palette.card}
                    activeColor={palette.primary}
                    inactiveColor={palette.textMuted}
                    onPress={() => {
                      triggerHaptic('light');
                      navigation.navigate('communication');
                    }}
                  />
                  <TabItem
                    icon="ellipsis-horizontal-circle-outline"
                    activeIcon="ellipsis-horizontal-circle"
                    label="More"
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
        screenOptions={{ headerShown: false, tabBarShowLabel: false }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="announcements" />
        <Tabs.Screen name="communication" />
        {/* Stack-only screens (hidden from tab bar, reached via router.push) */}
        <Tabs.Screen name="compose-announcement" options={{ href: null }} />
        <Tabs.Screen name="polls" options={{ href: null }} />
        <Tabs.Screen name="profile" options={{ href: null }} />
        <Tabs.Screen name="events" options={{ href: null }} />
        <Tabs.Screen name="compose-event" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="feedback" options={{ href: null }} />
      </Tabs>

      {/* ── Create sheet ── */}
      <CreateSheet
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        items={createItems}
      />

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
            <View
              style={[styles.moreHandle, { backgroundColor: isDark ? '#374151' : '#D1D5DB' }]}
            />

            <View style={styles.moreTitleRow}>
              <Text style={[styles.moreTitle, { color: palette.text }]}>More</Text>
              <TouchableOpacity
                style={[styles.moreClose, { backgroundColor: palette.cardSoft }]}
                onPress={closeMore}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.moreGrid}>
              {MORE_ITEMS.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.moreItem}
                  onPress={() => navigateFromMore(item.route)}
                  activeOpacity={0.72}>
                  <View style={styles.moreItemCircle}>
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
              onPress={() => navigateFromMore('/(app)/(admin)/feedback')}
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

function TabItem({
  icon,
  activeIcon,
  label,
  active,
  badge,
  badgeBorderColor,
  onPress,
  activeColor,
  inactiveColor,
}: {
  icon: any;
  activeIcon: any;
  label: string;
  active: boolean;
  badge?: number;
  badgeBorderColor?: string;
  onPress: () => void;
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
  tabBarContent: {
    flex: 1,
    flexDirection: 'row',
    height: 95,
  },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  tabLabel: {
    fontSize: 10,
    fontFamily: 'NunitoSemiBold',
    marginTop: 4,
  },
  iconWrapper: { position: 'relative' },
  middleSpace: {
    width: 50,
    marginBottom: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    top: -28,
  },
  circleInactive: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  circleActive: {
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
  badgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: '900',
  },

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
