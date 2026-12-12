import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  Platform,
  FlatList,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import AttendanceOverview from '@/components/ui/AttendanceOverview';
import QuickSearch from '@/components/ui/QuickSearch';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useStudents } from '@/hooks/useStudents';
import { useAttendanceSummary } from '@/hooks/useAttendance';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService } from '@/api/services/notifications.service';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import {
  eventsService,
  momentsService,
  SchoolEventApi,
  MomentApi,
} from '@/api/services/events.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const TOPBAR_INNER_HEIGHT = 52;

function FloatingTopBarSurface({
  children,
  isDark,
  paddingTop,
}: {
  children: React.ReactNode;
  isDark: boolean;
  paddingTop: number;
}) {
  const base = [styles.topBar, { paddingTop}];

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

const CAT_COLORS: Record<string, string> = {
  Academic: '#3B82F6',
  Sports: '#10B981',
  Cultural: '#8B5CF6',
  Admin: '#F59E0B',
};

export default function Home() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDark, palette } = useTheme();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const selectedDate = useMemo(() => new Date(), []);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const headerHeight = insets.top + TOPBAR_INNER_HEIGHT;
  const scrollY = useRef(0);
  const barVisible = useRef(true);
  const topBarTranslate = useRef(new Animated.Value(0)).current;

  const userAvatar = session?.user?.avatar ?? null;

  // Animation for the loader
  const loaderAnim = useRef(new Animated.Value(0)).current;

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, []);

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

  // API Hooks
  const { data, isLoading: studentsLoading } = useStudents();
  const todayString = format(new Date(), 'yyyy-MM-dd');
  const { data: attendanceStats, isLoading: statsLoading } = useAttendanceSummary({
    date: todayString,
  });
  const { data: announcementsData, isLoading: announcementsLoading } = useQuery({
    queryKey: ['staff-academics', 'activity', 'announcements'],
    queryFn: async () => {
      try {
        return (await announcementsService.getAnnouncements({ status: 'ACTIVE', limit: 10 })).data;
      } catch {
        return (await announcementsService.getMyAnnouncements({ status: 'ACTIVE', limit: 10 }))
          .data;
      }
    },
    staleTime: 30000,
  });
  const { data: notificationsData, isLoading: notificationsLoading } = useQuery({
    queryKey: ['staff-academics', 'activity', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 20 })).data,
    staleTime: 15000,
  });
  const { data: eventsData } = useQuery({
    queryKey: ['staff-academics', 'events'],
    queryFn: async () => (await eventsService.getUpcomingEvents(6)).data ?? [],
    staleTime: 60000,
  });
  const { data: momentsData } = useQuery({
    queryKey: ['staff-academics', 'moments'],
    queryFn: async () => (await momentsService.getMoments()).data ?? [],
    staleTime: 60000,
  });

  const isAnyLoading =
    studentsLoading ||
    statsLoading ||
    announcementsLoading ||
    notificationsLoading ||
    manualRefreshing;

  // Loader Animation Logic: Continuous loop
  useEffect(() => {
    let animation: Animated.CompositeAnimation;

    if (isAnyLoading) {
      animation = Animated.loop(
        Animated.timing(loaderAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          useNativeDriver: true,
        })
      );
      animation.start();
    } else {
      loaderAnim.setValue(0);
    }

    return () => {
      if (animation) animation.stop();
    };
  }, [isAnyLoading, loaderAnim]);

  // REFRESH HANDLER: Forces 4s delay + clears cache
  const handleRefresh = async () => {
    setManualRefreshing(true);

    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 4000));

    const resetPromise = Promise.all([
      queryClient.resetQueries({ queryKey: ['students'], exact: false }),
      queryClient.resetQueries({ queryKey: ['permissions', 'permission'], exact: false }),
      queryClient.resetQueries({
        queryKey: ['staff-academics', 'activity', 'announcements'],
        exact: false,
      }),
      queryClient.resetQueries({
        queryKey: ['staff-academics', 'activity', 'notifications'],
        exact: false,
      }),
      queryClient.resetQueries({ queryKey: ['staff-academics', 'events'], exact: false }),
      queryClient.resetQueries({ queryKey: ['staff-academics', 'moments'], exact: false }),
      queryClient.resetQueries({
        queryKey: ['conductRecords', 'conductRecord', 'studentConductRecords'],
        exact: false,
      }),
      queryClient.resetQueries({
        queryKey: ['attendance', 'summary', 'byDate', 'students-by-classroom'],
        exact: false,
      }),
    ]);

    await Promise.all([resetPromise, timeoutPromise]);
    setManualRefreshing(false);
  };

  const students = data?.data;
  const totalStudents =
    attendanceStats?.totalStudents ?? attendanceStats?.total ?? data?.total ?? 0;
  const presentStudents = attendanceStats?.present || 0;
  const lateStudents = attendanceStats?.late || 0;
  const absentStudents = attendanceStats?.absent || 0;
  const excusedStudents = attendanceStats?.excused || 0;

  // Announcements relevant to the whole school, surfaced in the ribbon (not the activity feed)
  const activeAnnouncements: Announcement[] = useMemo(() => {
    const announcements = (
      Array.isArray(announcementsData) ? announcementsData : []
    ) as Announcement[];
    return announcements
      .filter((announcement) => {
        const audience = String(announcement.audience || '').toUpperCase();
        return audience.includes('ALL') || audience.includes('SCHOOL') || audience === '';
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
  const recentMoments: MomentApi[] = Array.isArray(momentsData) ? momentsData : [];

  const unreadCount =
    notificationsData?.unreadCount ??
    (notificationsData?.notifications ?? []).filter((n) => !n.isRead).length;

  const flatListRef = useRef<FlatList>(null);
  const mainScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const selectedIndex = weekDays.findIndex((date) => isSameDay(date, selectedDate));
    if (selectedIndex !== -1 && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({
          index: selectedIndex,
          animated: true,
          viewPosition: 0.5,
        });
      }, 100);
    }
  }, [selectedDate, weekDays]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <ScrollView
        ref={mainScrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: 120 }}>
        {/* ── Announcement ribbon ── */}
        {annDisplay && (
          <TouchableOpacity
            style={[styles.annRibbon, { backgroundColor: isDark ? '#003d80' : '#005EC4' }]}
            onPress={() => {
              void announcementsService.markAsRead(annDisplay.id).catch(() => {});
              router.push({
                pathname: '/(app)/(staff-academics)/announcement-detail' as any,
                params: {
                  id: annDisplay.id,
                  title: annDisplay.title,
                  content: annDisplay.content ?? '',
                  imageUrl: annDisplay.imageUrl ?? '',
                  ctaLabel: annDisplay.ctaLabel ?? '',
                  ctaType: annDisplay.ctaType ?? '',
                  ctaUrl: annDisplay.ctaUrl ?? '',
                  publishedAt: annDisplay.publishedAt ?? '',
                },
              });
            }}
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

        <QuickSearch
          students={students}
          onSearchStart={() => {
            mainScrollRef.current?.scrollTo({ y: 500, animated: true });
          }}
        />

        <AttendanceOverview
          totalStudents={totalStudents}
          present={presentStudents}
          late={lateStudents}
          absent={absentStudents}
          excused={excusedStudents}
        />

        {/* ── Upcoming School Events ── */}
        <View style={{ marginTop: 24 }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Upcoming Events</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/(staff-academics)/events' as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {upcomingEvents.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {upcomingEvents.map((ev: SchoolEventApi) => {
                const color = CAT_COLORS[ev.category] ?? '#64748B';
                return (
                  <TouchableOpacity
                    key={ev.id}
                    style={[
                      styles.evCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                    onPress={() => router.push('/(app)/(staff-academics)/events' as any)}
                    activeOpacity={0.75}>
                    <View
                      style={[
                        styles.evLeft,
                        !ev.thumbnailUrl && { backgroundColor: color + '18' },
                      ]}>
                      {ev.thumbnailUrl ? (
                        <>
                          <Image
                            source={{ uri: ev.thumbnailUrl }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                          <View style={styles.evLeftDateChip}>
                            <Text style={styles.evLeftDay}>
                              {format(new Date(ev.eventDate), 'd')}
                            </Text>
                            <Text style={styles.evLeftMonth}>
                              {format(new Date(ev.eventDate), 'MMM').toUpperCase()}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <>
                          <Text style={[styles.evLeftMonthPlain, { color }]}>
                            {format(new Date(ev.eventDate), 'MMM').toUpperCase()}
                          </Text>
                          <Text style={[styles.evLeftDayPlain, { color }]}>
                            {format(new Date(ev.eventDate), 'd')}
                          </Text>
                        </>
                      )}
                    </View>
                    <View style={styles.evBody}>
                      <Text style={[styles.evTitle, { color: palette.text }]} numberOfLines={2}>
                        {ev.title}
                      </Text>
                      {ev.location && (
                        <View style={styles.evLocRow}>
                          <Ionicons name="location-outline" size={11} color={palette.textMuted} />
                          <Text
                            style={[styles.evLoc, { color: palette.textMuted }]}
                            numberOfLines={1}>
                            {ev.location}
                          </Text>
                        </View>
                      )}
                      <View style={[styles.evCatBadge, { backgroundColor: color + '18' }]}>
                        <Text style={[styles.evCatText, { color }]}>{ev.category}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <TouchableOpacity
              style={[
                styles.emptyBanner,
                {
                  backgroundColor: isDark ? '#1a1f2e' : '#F8FAFF',
                  borderColor: isDark ? '#1e2a40' : '#E0EAFF',
                },
              ]}
              onPress={() => router.push('/(app)/(staff-academics)/events' as any)}
              activeOpacity={0.75}>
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
          )}
        </View>

        {/* ── School Moments ── */}
        <View style={{ marginTop: 24 }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>School Moments</Text>
            <TouchableOpacity
              onPress={() => router.push('/(app)/(staff-academics)/moments' as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentMoments.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {recentMoments.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.momentThumb}
                  activeOpacity={0.8}
                  onPress={() => router.push('/(app)/(staff-academics)/moments' as any)}>
                  <Image source={{ uri: m.photoUrls[0] }} style={styles.momentImg} />
                  <View style={styles.momentOverlay}>
                    <Text style={styles.momentLabel} numberOfLines={1}>
                      {m.classLabel || m.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <TouchableOpacity
              style={[
                styles.emptyBanner,
                {
                  backgroundColor: isDark ? '#1a1f2e' : '#F8FAFF',
                  borderColor: isDark ? '#1e2a40' : '#E0EAFF',
                },
              ]}
              onPress={() => router.push('/(app)/(staff-academics)/moments' as any)}
              activeOpacity={0.75}>
              <View style={[styles.emptyBannerIcon, { backgroundColor: '#10B98120' }]}>
                <Ionicons name="images-outline" size={22} color="#10B981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.emptyBannerTitle, { color: palette.text }]}>
                  No moments yet
                </Text>
                <Text style={[styles.emptyBannerSub, { color: palette.textMuted }]}>
                  Teachers will share class photos and highlights here.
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
          >
          <TouchableOpacity
            onPress={() => router.push('/(app)/(staff-academics)/profile' as any)}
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
              onPress={() => router.push('/(app)/(staff-academics)/notifications' as any)}>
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
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: 'white', fontSize: 9, fontWeight: '900' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  seeAll: { fontSize: 12, color: '#005EC4', fontFamily: 'NunitoSemiBold' },

  dayChip: {
    marginRight: 16,
    height: 80,
    width: 80,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipSelected: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  dotIndicator: { marginTop: 4, height: 6, width: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  todayButtonSmall: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  loaderWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    overflow: 'hidden',
    zIndex: 10,
  },
  loaderBar: {
    width: '40%',
    height: '100%',
    borderRadius: 2,
  },

  // ── Events strip ──
  evCard: {
    width: 300,
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  evLeft: {
    width: 118,
    alignSelf: 'stretch',
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00000010',
  },
  evLeftDateChip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  evLeftDay: { fontSize: 20, fontFamily: 'NunitoExtraBold', color: '#fff', lineHeight: 23 },
  evLeftMonth: { fontSize: 9.5, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.6 },
  evLeftMonthPlain: { fontSize: 11, fontFamily: 'NunitoBold', letterSpacing: 0.6 },
  evLeftDayPlain: { fontSize: 32, fontFamily: 'NunitoExtraBold', lineHeight: 36 },
  evBody: { flex: 1, padding: 14, justifyContent: 'center', gap: 2 },
  evTitle: { fontSize: 15, fontFamily: 'NunitoBold', lineHeight: 20 },
  evLocRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  evLoc: { fontSize: 12, fontFamily: 'Nunito', flex: 1 },
  evCatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    marginTop: 8,
  },
  evCatText: { fontSize: 11, fontFamily: 'NunitoBold' },

  // ── Moments strip ──
  momentThumb: { width: 110, height: 110, borderRadius: 14, overflow: 'hidden' },
  momentImg: { width: '100%', height: '100%' },
  momentOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  momentLabel: { color: '#fff', fontSize: 10, fontFamily: 'NunitoSemiBold' },

  // ── Empty banners ──
  emptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBannerTitle: { fontSize: 13, fontFamily: 'NunitoBold' },
  emptyBannerSub: { fontSize: 11, fontFamily: 'Nunito', marginTop: 2 },

  // ── Announcement ribbon ──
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
  annRibbonTitle: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#fff',
    letterSpacing: 0.1,
  },
  annRibbonSub: {
    fontSize: 11,
    fontFamily: 'Nunito',
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },
});
