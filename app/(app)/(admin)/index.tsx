import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { format, formatDistanceToNow } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { CachedImage as Image } from '@/components/ui/CachedImage';
import { dashboardService } from '@/api/services/dashboard.service';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService, NotificationItem } from '@/api/services/notifications.service';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import { eventsService, SchoolEventApi } from '@/api/services/events.service';
import PeopleSearch from '@/components/admin/PeopleSearch';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const TOPBAR_INNER_HEIGHT = 52;

function FloatingTopBarSurface({
  children,
  isDark,
  paddingTop,
  borderBottomColor,
}: {
  children: React.ReactNode;
  isDark: boolean;
  paddingTop: number;
  borderBottomColor: string;
}) {
  const base = [styles.topBar, { paddingTop, borderBottomColor }];

  // Android: expo-blur renders a glowy, uneven blur here, so use a near-solid bar.
  if (Platform.OS === 'android') {
    return (
      <View
        style={[
          base,
          { backgroundColor: isDark ? 'rgba(10,14,24,0.98)' : 'rgba(255,255,255,0.98)' },
        ]}>
        {children}
      </View>
    );
  }

  // iOS: the usual translucent frosted blur — no opaque fill so the blur shows through.
  return (
    <BlurView intensity={5} tint={isDark ? 'dark' : 'light'} style={base}>
      {children}
    </BlurView>
  );
}

// Soft, borderless card look — a gentle shadow on light, a hairline on dark
// (shadows don't read on dark surfaces). Replaces the old hard-bordered cards.
function softCard(palette: any, isDark: boolean) {
  return isDark
    ? { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border }
    : {
        backgroundColor: palette.card,
        shadowColor: '#0F172A',
        shadowOpacity: 0.06,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
      };
}

// Maps a notification type to an icon + accent colour for the Priority Alerts cards.
function alertVisual(type: string): { icon: keyof typeof Ionicons.glyphMap; color: string } {
  const t = (type || '').toUpperCase();
  if (t.includes('INCIDENT') || t.includes('CONDUCT') || t.includes('ALERT'))
    return { icon: 'warning-outline', color: '#EF4444' };
  if (t.includes('PERMISSION') || t.includes('APPROV'))
    return { icon: 'document-text-outline', color: '#F59E0B' };
  if (t.includes('INVOICE') || t.includes('PAYMENT') || t.includes('FINANCE'))
    return { icon: 'wallet-outline', color: '#0EA5E9' };
  if (t.includes('EVENT')) return { icon: 'calendar-outline', color: '#8B5CF6' };
  if (t.includes('ANNOUNCE')) return { icon: 'megaphone-outline', color: '#005EC4' };
  if (t.includes('ATTENDANCE')) return { icon: 'checkmark-done-outline', color: '#10B981' };
  if (t.includes('MESSAGE') || t.includes('CHAT'))
    return { icon: 'chatbubble-ellipses-outline', color: '#14B8A6' };
  return { icon: 'notifications-outline', color: '#64748B' };
}

function StatCard({
  icon,
  label,
  value,
  color,
  palette,
  isDark,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string | number;
  color: string;
  palette: any;
  isDark: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={[stat.card, softCard(palette, isDark)]}>
      <View style={stat.topRow}>
        <Text style={[stat.value, { color: palette.text }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <View style={[stat.iconWrap, { backgroundColor: color + '18' }]}>
          <Ionicons name={icon} size={16} color={color} />
        </View>
      </View>
      <Text style={[stat.label, { color: palette.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function MiniCard({
  icon,
  label,
  value,
  color,
  palette,
  isDark,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string | number;
  color: string;
  palette: any;
  isDark: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={[mini.card, softCard(palette, isDark)]}>
      <View style={[mini.iconWrap, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={[mini.value, { color: palette.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[mini.label, { color: palette.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function AdminHome() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDark, palette } = useTheme();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const headerHeight = insets.top + TOPBAR_INNER_HEIGHT;
  const scrollY = useRef(0);
  const barVisible = useRef(true);
  const topBarTranslate = useRef(new Animated.Value(0)).current;
  const userAvatar = session?.user?.avatar ?? null;
  const firstName = (session?.user?.name || '').split(' ')[0];

  const handleScroll = (e: any) => {
    const y: number = e.nativeEvent.contentOffset.y;
    const delta = y - scrollY.current;
    scrollY.current = y;

    if (delta > 6 && y > headerHeight && barVisible.current) {
      barVisible.current = false;
      Animated.spring(topBarTranslate, {
        toValue: -headerHeight,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    } else if (delta < -4 && !barVisible.current) {
      barVisible.current = true;
      Animated.spring(topBarTranslate, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 4,
      }).start();
    }
  };

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin', 'dashboard', 'stats'],
    queryFn: async () => (await dashboardService.getStats()).data,
    staleTime: 30000,
  });

  const { data: announcementsData, isLoading: announcementsLoading } = useQuery({
    queryKey: ['admin', 'announcements', 'ribbon'],
    queryFn: async () =>
      (await announcementsService.getAnnouncements({ status: 'ACTIVE', limit: 10 })).data,
    staleTime: 30000,
  });

  const { data: notificationsData } = useQuery({
    queryKey: ['admin', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 20 })).data,
    staleTime: 15000,
  });

  const { data: eventsData } = useQuery({
    queryKey: ['admin', 'events'],
    queryFn: async () => (await eventsService.getUpcomingEvents(6)).data ?? [],
    staleTime: 60000,
  });

  const isAnyLoading = statsLoading || announcementsLoading || manualRefreshing;

  const handleRefresh = async () => {
    setManualRefreshing(true);
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1200));
    const resetPromise = Promise.all([
      queryClient.resetQueries({ queryKey: ['admin'], exact: false }),
    ]);
    await Promise.all([resetPromise, timeoutPromise]);
    setManualRefreshing(false);
  };

  const activeAnnouncements: Announcement[] = useMemo(() => {
    const list = (Array.isArray(announcementsData) ? announcementsData : []) as Announcement[];
    return list
      .filter((a) => {
        const audience = String(a.audience || '').toUpperCase();
        return audience.includes('ALL') || audience.includes('STAFF') || audience === '';
      })
      .slice(0, 5);
  }, [announcementsData]);

  const annIdx = useRef(0);
  const annFade = useRef(new Animated.Value(1)).current;
  const [annDisplay, setAnnDisplay] = useState<Announcement | null>(null);

  useEffect(() => {
    if (activeAnnouncements.length === 0) {
      setAnnDisplay(null);
      return;
    }
    setAnnDisplay(activeAnnouncements[0]);
    annIdx.current = 0;
    if (activeAnnouncements.length === 1) return;
    const iv = setInterval(() => {
      Animated.timing(annFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        annIdx.current = (annIdx.current + 1) % activeAnnouncements.length;
        setAnnDisplay(activeAnnouncements[annIdx.current]);
        Animated.timing(annFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 4000);
    return () => clearInterval(iv);
  }, [activeAnnouncements, annFade]);

  const upcomingEvents: SchoolEventApi[] = Array.isArray(eventsData) ? eventsData : [];
  const notifications: NotificationItem[] = notificationsData?.notifications ?? [];
  const unreadCount =
    notificationsData?.unreadCount ?? notifications.filter((n) => !n.isRead).length;

  // Priority alerts: unread first, then most recent, capped at 4.
  const priorityAlerts = useMemo(() => {
    return [...notifications]
      .sort((a, b) => {
        if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 4);
  }, [notifications]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: 120 }}>
        {/* ── Announcement ribbon ── */}
        {annDisplay && (
          <TouchableOpacity
            style={[styles.annRibbon, { backgroundColor: isDark ? '#003d80' : '#005EC4' }]}
            onPress={() => router.push('/(app)/(admin)/announcements' as any)}
            activeOpacity={0.85}>
            <View style={styles.annRibbonIcon}>
              <Ionicons name="megaphone-outline" size={14} color="rgba(255,255,255,0.7)" />
            </View>
            <Animated.View style={{ flex: 1, opacity: annFade }}>
              <Text style={styles.annRibbonTitle} numberOfLines={1}>
                {annDisplay.title}
              </Text>
              <Text style={styles.annRibbonSub} numberOfLines={1}>
                {htmlToPlainText(annDisplay.content)}
              </Text>
            </Animated.View>
            {activeAnnouncements.length > 1 ? (
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                {activeAnnouncements.map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: i === annIdx.current ? 16 : 5,
                      height: 5,
                      borderRadius: 2.5,
                      backgroundColor: i === annIdx.current ? '#fff' : 'rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </View>
            ) : null}
          </TouchableOpacity>
        )}

        {/* ── Greeting ── */}
        <View style={{ paddingHorizontal: 20, marginTop: annDisplay ? 18 : 4 }}>
          <Text style={[styles.greeting, { color: palette.text }]}>
            {firstName ? `Hi, ${firstName}` : 'Welcome back'}
          </Text>
          <Text style={[styles.greetingSub, { color: palette.textMuted }]}>
            {format(new Date(), 'EEEE, MMMM d')}
          </Text>
        </View>

        {/* ── Quick people search ── */}
        <View style={{ marginTop: 18 }}>
          <PeopleSearch />
        </View>

        {/* ── Stats (4 KPI boxes) ── */}
        <View style={{ marginTop: 22 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>School at a glance</Text>
          </View>
          {statsLoading ? (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={palette.primary} />
            </View>
          ) : (
            <View style={stat.grid}>
              <StatCard
                icon="school-outline"
                label="Students"
                value={stats?.totalStudents ?? 0}
                color="#005EC4"
                palette={palette}
                isDark={isDark}
              />
              <StatCard
                icon="book-outline"
                label="Teachers"
                value={stats?.totalTeachers ?? 0}
                color="#10B981"
                palette={palette}
                isDark={isDark}
              />
              <StatCard
                icon="checkmark-done-outline"
                label="Attendance"
                value={stats?.attendanceRate ?? '—'}
                color="#8B5CF6"
                palette={palette}
                isDark={isDark}
              />
              <StatCard
                icon="wallet-outline"
                label="Open Invoices"
                value={stats?.openInvoices ?? 0}
                color="#0EA5E9"
                palette={palette}
                isDark={isDark}
              />
            </View>
          )}
        </View>

        {/* ── Today's Overview (4 mini cards) ── */}
        <View style={{ marginTop: 24 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Today&apos;s Overview
            </Text>
          </View>
          <View style={mini.row}>
            <MiniCard
              icon="document-text-outline"
              label="Permissions"
              value={stats?.pendingPermissions ?? 0}
              color="#F59E0B"
              palette={palette}
              isDark={isDark}
            />
            <MiniCard
              icon="warning-outline"
              label="Incidents"
              value={stats?.activeIncidents ?? 0}
              color="#EF4444"
              palette={palette}
              isDark={isDark}
            />
            <MiniCard
              icon="calendar-outline"
              label="Events"
              value={upcomingEvents.length}
              color="#8B5CF6"
              palette={palette}
              isDark={isDark}
              onPress={() => router.push('/(app)/(admin)/events' as any)}
            />
            <MiniCard
              icon="notifications-outline"
              label="Alerts"
              value={unreadCount}
              color="#005EC4"
              palette={palette}
              isDark={isDark}
              onPress={() => router.push('/(app)/(admin)/notifications' as any)}
            />
          </View>
        </View>

        {/* ── Priority Alerts ── */}
        <View style={{ marginTop: 26 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Priority Alerts</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/(admin)/notifications' as any)}>
              <Text style={[styles.seeAll, { color: palette.primary }]}>See all</Text>
            </TouchableOpacity>
          </View>
          {priorityAlerts.length > 0 ? (
            <View style={{ gap: 10, paddingHorizontal: 20 }}>
              {priorityAlerts.map((n) => {
                const v = alertVisual(n.type);
                return (
                  <TouchableOpacity
                    key={n.id}
                    style={[styles.alertCard, softCard(palette, isDark)]}
                    onPress={() => router.push('/(app)/(admin)/notifications' as any)}
                    activeOpacity={0.85}>
                    <View style={[styles.alertIcon, { backgroundColor: v.color + '18' }]}>
                      <Ionicons name={v.icon} size={18} color={v.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.alertTitle, { color: palette.text }]} numberOfLines={1}>
                        {n.title || 'Notification'}
                      </Text>
                      {n.message ? (
                        <Text
                          style={[styles.alertSub, { color: palette.textMuted }]}
                          numberOfLines={1}>
                          {n.message}
                        </Text>
                      ) : null}
                      <View style={styles.alertMetaRow}>
                        <Text style={[styles.alertTime, { color: v.color }]}>
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </Text>
                        {!n.isRead && (
                          <View style={[styles.alertPill, { backgroundColor: v.color + '18' }]}>
                            <Text style={[styles.alertPillText, { color: v.color }]}>New</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.emptyBanner, softCard(palette, isDark)]}
              onPress={() => router.push('/(app)/(admin)/notifications' as any)}
              activeOpacity={0.85}>
              <View style={[styles.emptyBannerIcon, { backgroundColor: '#10B98120' }]}>
                <Ionicons name="checkmark-circle-outline" size={22} color="#10B981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                  You&apos;re all caught up
                </Text>
                <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                  New alerts will show up here.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ── Floating blurred header ── */}
      <Animated.View
        style={[styles.topBarWrapper, { transform: [{ translateY: topBarTranslate }] }]}>
        <FloatingTopBarSurface
          isDark={isDark}
          paddingTop={insets.top}
          borderBottomColor={palette.border}>
          <TouchableOpacity
            onPress={() => router.push('/(app)/(admin)/profile' as any)}
            activeOpacity={0.8}>
            <View style={[styles.userAvatar, { backgroundColor: palette.chip }]}>
              {userAvatar ? (
                <Image source={{ uri: userAvatar }} style={styles.userAvatarImg} />
              ) : (
                <Ionicons name="person" size={18} color={palette.textMuted} />
              )}
            </View>
          </TouchableOpacity>

          <View style={[styles.topBarTitleWrap, { paddingTop: insets.top }]} pointerEvents="none">
            <Text
              className="font-cabinet-bold text-4xl"
              style={{ color: palette.text, letterSpacing: 0 }}>
              Atlas
            </Text>
          </View>

          <View className="flex-row items-center" style={{ gap: 2 }}>
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={handleRefresh}
              disabled={isAnyLoading}>
              {isAnyLoading ? (
                <ActivityIndicator size="small" color={palette.primary} />
              ) : (
                <Ionicons name="refresh" size={20} color={palette.text} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => router.push('/(app)/(admin)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={21} color={palette.text} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </FloatingTopBarSurface>
      </Animated.View>
    </View>
  );
}

const stat = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, gap: 12 },
  card: { width: '47%', borderRadius: 22, padding: 16, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: 26, fontFamily: 'Cabinet-ExtraBold', flex: 1, letterSpacing: -0.5 },
  label: { fontSize: 12, fontFamily: 'NunitoSemiBold' },
});

const mini = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: 20, gap: 10 },
  card: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: 18, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.3 },
  label: { fontSize: 10.5, fontFamily: 'NunitoSemiBold' },
});

const styles = StyleSheet.create({
  topBarWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarTitleWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatar: {
    width: 35,
    height: 35,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarImg: { width: '100%', height: '100%' },
  bellBtn: {
    width: 35,
    height: 35,
    borderRadius: 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: '900' },

  greeting: { fontSize: 22, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.4 },
  greetingSub: { fontSize: 13, marginTop: 2, fontFamily: 'Nunito' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.3 },
  seeAll: { fontSize: 13, fontFamily: 'NunitoBold' },

  alertCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  alertIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { fontSize: 14, fontFamily: 'NunitoBold' },
  alertSub: { fontSize: 12, fontFamily: 'Nunito', marginTop: 1 },
  alertMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  alertTime: { fontSize: 11, fontFamily: 'NunitoBold' },
  alertPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  alertPillText: { fontSize: 10, fontFamily: 'NunitoExtraBold' },

  emptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 18,
  },
  emptyBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBannerTitle: { fontSize: 14, fontFamily: 'NunitoBold' },
  emptyBannerSub: { fontSize: 11, fontFamily: 'Nunito', marginTop: 2 },

  annRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  annRibbonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  annRibbonTitle: { fontSize: 13, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.1 },
  annRibbonSub: {
    fontSize: 11,
    fontFamily: 'Nunito',
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },
});
