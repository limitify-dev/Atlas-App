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
import { LinearGradient } from 'expo-linear-gradient';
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

const BLUE = {
  ink: '#0B2E75',
  base: '#1D4ED8',
  mid: '#2F6FED',
  sky: '#3B9EFF',
  tint: '#EAF2FF',
};

const SEMANTIC = {
  danger: '#E5484D',
  warning: '#F5A524',
  success: '#17A672',
};

const CAT_COLORS: Record<string, string> = {
  Academic: '#3B82F6',
  Sports: '#10B981',
  Cultural: '#8B5CF6',
  Admin: '#F59E0B',
};

// TODO verify these routes exist in your router — swap any that don't.
const QUICK_ACTIONS: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  route: string;
}[] = [
  { icon: 'people-outline', label: 'Students', route: '/(app)/(admin)/students' },
  { icon: 'briefcase-outline', label: 'Staff', route: '/(app)/(admin)/staff' },
  { icon: 'wallet-outline', label: 'Finance', route: '/(app)/(admin)/finance' },
  { icon: 'bar-chart-outline', label: 'Reports', route: '/(app)/(admin)/reports' },
  { icon: 'calendar-outline', label: 'Events', route: '/(app)/(admin)/events' },
  { icon: 'megaphone-outline', label: 'Notices', route: '/(app)/(admin)/announcements' },
];

function FloatingTopBarSurface({
  children,
  isDark,
  paddingTop,
}: {
  children: React.ReactNode;
  isDark: boolean;
  paddingTop: number;
}) {
  const base = [styles.topBar, { paddingTop }];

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

  return (
    <BlurView intensity={5} tint={isDark ? 'dark' : 'light'} style={base}>
      {children}
    </BlurView>
  );
}

function softCard(palette: any, isDark: boolean) {
  return isDark
    ? { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border }
    : {
        backgroundColor: palette.card,
        shadowColor: '#0B1E45',
        shadowOpacity: 0.05,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 1,
      };
}

function alertVisual(type: string): { icon: keyof typeof Ionicons.glyphMap; color: string } {
  const t = (type || '').toUpperCase();
  if (t.includes('INCIDENT') || t.includes('CONDUCT') || t.includes('ALERT'))
    return { icon: 'warning-outline', color: SEMANTIC.danger };
  if (t.includes('PERMISSION') || t.includes('APPROV'))
    return { icon: 'document-text-outline', color: SEMANTIC.warning };
  if (t.includes('INVOICE') || t.includes('PAYMENT') || t.includes('FINANCE'))
    return { icon: 'wallet-outline', color: BLUE.ink };
  if (t.includes('EVENT')) return { icon: 'calendar-outline', color: BLUE.sky };
  if (t.includes('ANNOUNCE')) return { icon: 'megaphone-outline', color: BLUE.base };
  if (t.includes('ATTENDANCE')) return { icon: 'checkmark-done-outline', color: SEMANTIC.success };
  if (t.includes('MESSAGE') || t.includes('CHAT'))
    return { icon: 'chatbubble-ellipses-outline', color: BLUE.mid };
  return { icon: 'notifications-outline', color: '#64748B' };
}

/** One inline column inside the overview card — icon, big value, small label. No card of its own. */
function OverviewStat({
  icon,
  value,
  label,
  color,
  palette,
  isDark,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string | number;
  label: string;
  color: string;
  palette: any;
  isDark: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={ov.col}
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      disabled={!onPress}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[ov.value, { color: palette.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[ov.label, { color: palette.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function QuickAction({
  icon,
  label,
  palette,
  isDark,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  palette: any;
  isDark: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={qa.item} activeOpacity={0.7} onPress={onPress}>
      <View
        style={[qa.iconWrap, { backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : BLUE.tint }]}>
        <Ionicons name={icon} size={20} color={BLUE.base} />
      </View>
      <Text style={[qa.label, { color: palette.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Small pill used in the "Today" strip — icon left, number+label stacked right, no shadow. */
function TodayPill({
  icon,
  value,
  label,
  color,
  palette,
  isDark,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string | number;
  label: string;
  color: string;
  palette: any;
  isDark: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={[pill.wrap, { backgroundColor: isDark ? palette.card : '#F4F7FC' }]}
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      disabled={!onPress}>
      <View style={[pill.iconWrap, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={14} color={color} />
      </View>
      <View>
        <Text style={[pill.value, { color: palette.text }]}>{value}</Text>
        <Text style={[pill.label, { color: palette.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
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
        {/* ── Greeting (plain text, no card) ── */}
        <View style={{ paddingHorizontal: 20, marginTop: 6 }}>
          <Text style={[styles.greeting, { color: palette.text }]}>
            {firstName ? `Hi, ${firstName}` : 'Welcome back'}
          </Text>
          <Text style={[styles.greetingSub, { color: palette.textMuted }]}>
            {format(new Date(), 'EEEE, MMMM d')}
          </Text>
        </View>

        {/* ── Announcement ribbon ── */}
        {annDisplay && (
          <TouchableOpacity
            onPress={() => router.push('/(app)/(admin)/announcements' as any)}
            activeOpacity={0.9}
            style={{ marginTop: 18 }}>
            <LinearGradient
              colors={isDark ? ['#0E2557', '#153B84'] : ['#1D4ED8', '#2F6FED']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.annRibbon}>
              <View style={styles.annRibbonIcon}>
                <Ionicons name="megaphone-outline" size={14} color="rgba(255,255,255,0.85)" />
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
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* ── People search ── */}
        <View style={{ marginTop: 18 }}>
          <PeopleSearch />
        </View>

        {/* ── Overview: ONE wide card, inline stat columns, no grid of duplicate cards ── */}
        <View style={{ paddingHorizontal: 20, marginTop: 24 }}>
          <View style={[ov.card, softCard(palette, isDark)]}>
            <View style={ov.headRow}>
              <View>
                <Text style={[ov.headLabel, { color: palette.textMuted }]}>Total students</Text>
                {statsLoading ? (
                  <ActivityIndicator size="small" color={palette.primary} style={{ marginTop: 6 }} />
                ) : (
                  <Text style={[ov.headValue, { color: palette.text }]}>
                    {stats?.totalStudents ?? 0}
                  </Text>
                )}
              </View>
              <View style={[ov.headIcon, { backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : BLUE.tint }]}>
                <Ionicons name="school-outline" size={20} color={BLUE.base} />
              </View>
            </View>

            <View style={[ov.divider, { backgroundColor: palette.border }]} />

            <View style={ov.row}>
              <OverviewStat
                icon="book-outline"
                value={stats?.totalTeachers ?? 0}
                label="Teachers"
                color={BLUE.sky}
                palette={palette}
                isDark={isDark}
              />
              <View style={[ov.colDivider, { backgroundColor: palette.border }]} />
              <OverviewStat
                icon="checkmark-done-outline"
                value={stats?.attendanceRate ?? '—'}
                label="Attendance"
                color={SEMANTIC.success}
                palette={palette}
                isDark={isDark}
              />
              <View style={[ov.colDivider, { backgroundColor: palette.border }]} />
              <OverviewStat
                icon="wallet-outline"
                value={stats?.openInvoices ?? 0}
                label="Open invoices"
                color={BLUE.ink}
                palette={palette}
                isDark={isDark}
              />
            </View>
          </View>
        </View>

        {/* ── Today: horizontal pill strip ── */}
        <View style={{ marginTop: 22 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Today</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            <TodayPill
              icon="document-text-outline"
              value={stats?.pendingPermissions ?? 0}
              label="Permissions"
              color={SEMANTIC.warning}
              palette={palette}
              isDark={isDark}
            />
            <TodayPill
              icon="warning-outline"
              value={stats?.activeIncidents ?? 0}
              label="Incidents"
              color={SEMANTIC.danger}
              palette={palette}
              isDark={isDark}
            />
            <TodayPill
              icon="calendar-outline"
              value={upcomingEvents.length}
              label="Events"
              color={BLUE.sky}
              palette={palette}
              isDark={isDark}
              onPress={() => router.push('/(app)/(admin)/events' as any)}
            />
            <TodayPill
              icon="notifications-outline"
              value={unreadCount}
              label="Alerts"
              color={BLUE.base}
              palette={palette}
              isDark={isDark}
              onPress={() => router.push('/(app)/(admin)/notifications' as any)}
            />
          </ScrollView>
        </View>

        {/* ── Upcoming School Events ── */}
        <View style={{ marginTop: 24 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Upcoming Events</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/(admin)/events' as any)}>
              <Text style={[styles.seeAll, { color: palette.primary }]}>See all</Text>
            </TouchableOpacity>
          </View>
          {upcomingEvents.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {upcomingEvents.map((ev: SchoolEventApi) => {
                const color = CAT_COLORS[ev.category] ?? '#64748B';
                const d = new Date(ev.eventDate);
                const valid = !Number.isNaN(d.getTime());
                return (
                  <TouchableOpacity
                    key={ev.id}
                    style={[evt.card, { backgroundColor: palette.card, borderColor: palette.border }]}
                    activeOpacity={0.8}
                    onPress={() => router.push('/(app)/(admin)/events' as any)}>
                    <View
                      style={[evt.left, !ev.thumbnailUrl && { backgroundColor: color + '18' }]}>
                      {ev.thumbnailUrl ? (
                        <>
                          <Image
                            source={{ uri: ev.thumbnailUrl }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                          <View style={evt.leftDateChip}>
                            <Text style={evt.leftDay}>{valid ? format(d, 'd') : '—'}</Text>
                            <Text style={evt.leftMonth}>
                              {valid ? format(d, 'MMM').toUpperCase() : ''}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <>
                          <Text style={[evt.leftMonthPlain, { color }]}>
                            {valid ? format(d, 'MMM').toUpperCase() : ''}
                          </Text>
                          <Text style={[evt.leftDayPlain, { color }]}>
                            {valid ? format(d, 'd') : '—'}
                          </Text>
                        </>
                      )}
                    </View>
                    <View style={evt.body}>
                      <Text style={[evt.title, { color: palette.text }]} numberOfLines={2}>
                        {ev.title || 'School event'}
                      </Text>
                      {ev.location ? (
                        <View style={evt.locRow}>
                          <Ionicons
                            name="location-outline"
                            size={11}
                            color={palette.textMuted}
                          />
                          <Text
                            style={[evt.loc, { color: palette.textMuted }]}
                            numberOfLines={1}>
                            {ev.location}
                          </Text>
                        </View>
                      ) : null}
                      <View style={[evt.catBadge, { backgroundColor: color + '18' }]}>
                        <Text style={[evt.catText, { color }]}>{ev.category}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: 20 }}>
              <TouchableOpacity
                style={[styles.emptyBanner, softCard(palette, isDark)]}
                activeOpacity={0.8}
                onPress={() => router.push('/(app)/(admin)/events' as any)}>
                <View style={[styles.emptyBannerIcon, { backgroundColor: '#8B5CF620' }]}>
                  <Ionicons name="calendar-outline" size={22} color="#8B5CF6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                    No upcoming events
                  </Text>
                  <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                    School events will appear here when scheduled.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color={palette.textMuted} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ── Priority Alerts: rows inside ONE container, not stacked cards ── */}
        <View style={{ marginTop: 24 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Priority Alerts</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/(admin)/notifications' as any)}>
              <Text style={[styles.seeAll, { color: palette.primary }]}>See all</Text>
            </TouchableOpacity>
          </View>

          {priorityAlerts.length > 0 ? (
            <View style={{ paddingHorizontal: 20 }}>
              <View style={[styles.alertContainer, softCard(palette, isDark)]}>
                {priorityAlerts.map((n, idx) => {
                  const v = alertVisual(n.type);
                  const isLast = idx === priorityAlerts.length - 1;
                  return (
                    <TouchableOpacity
                      key={n.id}
                      style={[
                        styles.alertRow,
                        !isLast && { borderBottomWidth: 1, borderBottomColor: palette.border },
                      ]}
                      onPress={() => router.push('/(app)/(admin)/notifications' as any)}
                      activeOpacity={0.7}>
                      <View style={[styles.alertAvatar, { backgroundColor: v.color + '18' }]}>
                        <Ionicons name={v.icon} size={17} color={v.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.alertTitle, { color: palette.text }]}
                          numberOfLines={1}>
                          {n.title || 'Notification'}
                        </Text>
                        <Text
                          style={[styles.alertSub, { color: palette.textMuted }]}
                          numberOfLines={1}>
                          {n.message || formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </Text>
                      </View>
                      {!n.isRead && <View style={[styles.dot, { backgroundColor: BLUE.base }]} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 20 }}>
              <View style={[styles.emptyBanner, softCard(palette, isDark)]}>
                <View
                  style={[
                    styles.emptyBannerIcon,
                    { backgroundColor: isDark ? 'rgba(23,166,114,0.16)' : '#17A67218' },
                  ]}>
                  <Ionicons name="checkmark-circle-outline" size={22} color={SEMANTIC.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                    You&apos;re all caught up
                  </Text>
                  <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                    New alerts will show up here.
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Floating top bar (unchanged from original) ── */}
      <Animated.View
        style={[styles.topBarWrapper, { transform: [{ translateY: topBarTranslate }] }]}>
        <FloatingTopBarSurface isDark={isDark} paddingTop={insets.top}>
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

const qa = StyleSheet.create({
  item: { alignItems: 'center', width: 60, gap: 7 },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 11, fontFamily: 'NunitoSemiBold', textAlign: 'center' },
});

const ov = StyleSheet.create({
  card: { borderRadius: 24, padding: 18 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headLabel: { fontSize: 12.5, fontFamily: 'NunitoSemiBold' },
  headValue: { fontSize: 30, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.6, marginTop: 4 },
  headIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 1, marginVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { flex: 1, gap: 5 },
  colDivider: { width: 1, marginHorizontal: 14, alignSelf: 'stretch' },
  value: { fontSize: 17, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.3 },
  label: { fontSize: 11, fontFamily: 'NunitoSemiBold' },
});

const pill = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: 14, fontFamily: 'Cabinet-ExtraBold' },
  label: { fontSize: 10.5, fontFamily: 'NunitoSemiBold' },
});

const evt = StyleSheet.create({
  card: {
    width: 300,
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  left: {
    width: 118,
    alignSelf: 'stretch',
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00000010',
  },
  leftDateChip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  leftDay: { fontSize: 20, fontFamily: 'NunitoExtraBold', color: '#fff', lineHeight: 23 },
  leftMonth: { fontSize: 9.5, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.6 },
  leftMonthPlain: { fontSize: 11, fontFamily: 'NunitoBold', letterSpacing: 0.6 },
  leftDayPlain: { fontSize: 32, fontFamily: 'NunitoExtraBold', lineHeight: 36 },
  body: { flex: 1, padding: 14, justifyContent: 'center', gap: 2 },
  title: { fontSize: 15, fontFamily: 'NunitoBold', lineHeight: 20 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  loc: { fontSize: 12, fontFamily: 'Nunito', flex: 1 },
  catBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    marginTop: 8,
  },
  catText: { fontSize: 11, fontFamily: 'NunitoBold' },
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
    backgroundColor: SEMANTIC.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: '900' },

  greeting: { fontSize: 23, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.4 },
  greetingSub: { fontSize: 13, marginTop: 3, fontFamily: 'Nunito' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  sectionTitle: { fontSize: 16.5, fontFamily: 'Cabinet-ExtraBold', letterSpacing: -0.2 },
  seeAll: { fontSize: 13, fontFamily: 'NunitoBold' },

  alertContainer: { borderRadius: 20, overflow: 'hidden' },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  alertAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { fontSize: 13.5, fontFamily: 'NunitoBold' },
  alertSub: { fontSize: 12, fontFamily: 'Nunito', marginTop: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },

  emptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    marginHorizontal: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
  },
  annRibbonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  annRibbonTitle: { fontSize: 13, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.1 },
  annRibbonSub: {
    fontSize: 11,
    fontFamily: 'Nunito',
    color: 'rgba(255,255,255,0.7)',
    marginTop: 1,
  },
});