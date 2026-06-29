import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import StatCard from '@/components/ui/StatCard';
import ActivityItem from '@/components/ui/ActivityItem';
import QuickSearch from '@/components/ui/QuickSearch';
import { useStudents } from '@/hooks/useStudents';
import { usePermissions } from '@/hooks/usePermissions';
import { useAttendanceSummary } from '@/hooks/useAttendance';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService, NotificationItem } from '@/api/services/notifications.service';
import { useTheme } from '@/context/ThemeContext';

type ActivityFeedItem = {
  id: string;
  title: string;
  time: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  sortAt: number;
  onPress?: () => void;
};

const formatRelativeTime = (value?: string | null) => {
  if (!value) return 'Now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Now';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return format(date, 'MMM d');
};

const safeDateNumber = (value?: string | null) => {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function Home() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDark, palette } = useTheme();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [manualRefreshing, setManualRefreshing] = useState(false);

  // Animation for the loader
  const loaderAnim = useRef(new Animated.Value(0)).current;

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, []);

  // API Hooks
  const { data, isLoading: studentsLoading } = useStudents();
  const { data: permissionData, isLoading: permissionLoading } = usePermissions({});
  const todayString = format(new Date(), 'yyyy-MM-dd');
  const { data: attendanceStats, isLoading: statsLoading } = useAttendanceSummary({
    date: todayString,
  });
  const { data: announcementsData, isLoading: announcementsLoading } = useQuery({
    queryKey: ['dm', 'activity', 'announcements'],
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
    queryKey: ['dm', 'activity', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 20 })).data,
    staleTime: 15000,
  });

  const isAnyLoading =
    studentsLoading ||
    permissionLoading ||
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
  }, [isAnyLoading]);

  // REFRESH HANDLER: Forces 4s delay + clears cache
  const handleRefresh = async () => {
    setManualRefreshing(true);

    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 4000));

    const resetPromise = Promise.all([
      queryClient.resetQueries({ queryKey: ['students'], exact: false }),
      queryClient.resetQueries({ queryKey: ['permissions', 'permission'], exact: false }),
      queryClient.resetQueries({ queryKey: ['dm', 'activity', 'announcements'], exact: false }),
      queryClient.resetQueries({ queryKey: ['dm', 'activity', 'notifications'], exact: false }),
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
  const totalStudents = data?.total || 0;
  const presentStudents = (attendanceStats?.present || 0) + (attendanceStats?.late || 0);
  const absentStudents = attendanceStats?.absent || 0;

  const permissionsList = Array.isArray(permissionData?.data) ? permissionData.data : [];
  const activePermission = permissionsList.filter((p: any) => p.status == 'APPROVED').length;
  const activityItems = useMemo<ActivityFeedItem[]>(() => {
    const feed: ActivityFeedItem[] = [];
    const permissions = permissionsList;
    const announcements = (
      Array.isArray(announcementsData) ? announcementsData : []
    ) as Announcement[];
    const notifications: NotificationItem[] = notificationsData?.notifications || [];

    const now = new Date();
    const permissionLimitItems = permissions
      .filter((permission: any) => {
        const status = String(permission.status || '').toUpperCase();
        if (status !== 'APPROVED') return false;

        const from = new Date(permission.fromDate);
        const to = new Date(permission.toDate);
        if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return false;

        // Today must be within the permission date range
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (todayStart < new Date(from.getFullYear(), from.getMonth(), from.getDate()))
          return false;
        if (todayStart > new Date(to.getFullYear(), to.getMonth(), to.getDate())) return false;

        // For recurring permissions, only evaluate limit on configured schedule days.
        const permissionType = String(permission.permissionType || '').toUpperCase();
        if (permissionType === 'RECURRING') {
          const rawDays = Array.isArray(permission.schedule?.days) ? permission.schedule.days : [];
          const days = rawDays
            .map((d: any) => Number(d))
            .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6);

          if (days.length > 0 && !days.includes(now.getDay())) {
            return false;
          }
        }

        // Daily time limit must have been exceeded
        const toTime = String(permission.toTime || '').trim();
        if (!toTime) return false;
        const [h, m] = toTime.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) return false;
        const limitToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
        return now > limitToday;
      })
      .slice(0, 5)
      .map((permission: any) => {
        const [h, m] = String(permission.toTime).split(':').map(Number);
        const limitToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
        const studentName =
          permission.student?.fullName ||
          `${permission.student?.firstName || ''} ${permission.student?.lastName || ''}`.trim() ||
          'Student';
        return {
          id: `permission-limit-${permission.id}`,
          title: `${studentName} permission reached limit`,
          time: formatRelativeTime(limitToday.toISOString()),
          desc:
            permission.title || permission.reason || `Time limit (${permission.toTime}) exceeded.`,
          icon: 'alert-circle' as const,
          iconColor: '#F59E0B',
          sortAt: limitToday.getTime(),
          onPress: () =>
            router.push({
              pathname: '/(app)/(dm)/manage' as any,
              params: {
                activityTab: 'permissions',
                permissionId: permission.id,
              },
            }),
        };
      });

    const announcementItems = announcements
      .filter((announcement) => {
        const audience = String(announcement.audience || '').toUpperCase();
        return audience.includes('ALL') || audience.includes('SCHOOL') || audience === '';
      })
      .slice(0, 6)
      .map((announcement) => {
        const activeAt = announcement.publishedAt || (announcement as any).createdAt || null;
        return {
          id: `announcement-${announcement.id}`,
          title: announcement.title || 'New school announcement',
          time: formatRelativeTime(activeAt),
          desc: announcement.content || 'Tap to view announcement details.',
          icon: 'megaphone' as const,
          iconColor: '#3B82F6',
          sortAt: safeDateNumber(activeAt),
        };
      });

    const notificationItems = notifications
      .filter((n) => {
        const type = String(n.type || '').toUpperCase();
        return type !== 'ANNOUNCEMENT';
      })
      .slice(0, 6)
      .map((n) => ({
        id: `notification-${n.id}`,
        title: n.title || 'Notification',
        time: formatRelativeTime(n.createdAt),
        desc: n.message || 'Tap to view details.',
        icon: (n.isRead
          ? 'notifications-outline'
          : 'notifications') as keyof typeof Ionicons.glyphMap,
        iconColor: n.isRead ? '#9CA3AF' : '#8B5CF6',
        sortAt: safeDateNumber(n.createdAt),
      }));

    feed.push(...permissionLimitItems, ...announcementItems, ...notificationItems);
    return feed.sort((a, b) => b.sortAt - a.sortAt).slice(0, 12);
  }, [permissionsList, announcementsData, notificationsData?.notifications, router]);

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
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* HEADER */}
      <View className="flex-row items-center justify-between px-6 pb-2 pt-4">
        <View>
          <Text className="font-header text-2xl" style={{ color: palette.text }}>
            Atlas
          </Text>
          <Text
            className="font-n-bold text-xs uppercase tracking-widest"
            style={{ color: palette.textMuted }}>
            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
          </Text>
        </View>

        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={handleRefresh}
            disabled={isAnyLoading}
            style={[
              styles.refreshBtn,
              {
                borderColor: isDark ? palette.border : '#DBEAFE',
                backgroundColor: isDark ? palette.card : 'transparent',
              },
            ]}
            activeOpacity={0.7}>
            {isAnyLoading ? (
              <ActivityIndicator size="small" color={palette.primary} />
            ) : (
              <Ionicons name="refresh" size={18} color={palette.primary} />
            )}
          </TouchableOpacity>

          {!isSameDay(selectedDate, new Date()) && (
            <TouchableOpacity
              onPress={() => setSelectedDate(new Date())}
              activeOpacity={0.7}
              style={[
                styles.todayButtonSmall,
                {
                  borderColor: palette.primary,
                  backgroundColor: isDark ? palette.card : '#FFFFFF',
                },
              ]}
              className="ml-3">
              <Text className="font-n-extrabold text-xs" style={{ color: palette.primary }}>
                Today
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* DATE STRIP AREA */}
      <View className="relative">
        <View
          className="border-b pb-6 pt-2"
          style={{ borderColor: palette.border, backgroundColor: palette.background }}>
          <FlatList
            ref={flatListRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24 }}
            data={weekDays}
            keyExtractor={(_, index) => index.toString()}
            renderItem={({ item: date }) => {
              const isSelected = isSameDay(date, selectedDate);
              return (
                <TouchableOpacity
                  onPress={() => !isSelected && setSelectedDate(date)}
                  activeOpacity={0.7}
                  style={[
                    styles.dayChip,
                    { backgroundColor: isSelected ? '#005EC4' : isDark ? palette.card : '#F1F5F9' },
                    isSelected && styles.dayChipSelected,
                  ]}>
                  <Text
                    className="font-n-bold text-[10px] uppercase"
                    style={{ color: isSelected ? '#E0E7FF' : palette.textMuted }}>
                    {format(date, 'EEE')}
                  </Text>
                  <Text
                    className="mt-1 font-n-black text-2xl"
                    style={{ color: isSelected ? '#FFFFFF' : palette.text }}>
                    {format(date, 'd')}
                  </Text>
                  {isSelected && <View style={styles.dotIndicator} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* HIGH-VISIBILITY LOADER */}
        {isAnyLoading && (
          <View
            style={[
              styles.loaderWrapper,
              { backgroundColor: isDark ? palette.border : '#DBEAFE' },
            ]}>
            <Animated.View
              style={[
                styles.loaderBar,
                { backgroundColor: palette.primary },
                {
                  transform: [
                    {
                      translateX: loaderAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-200, 500],
                      }),
                    },
                  ],
                },
              ]}
            />
          </View>
        )}
      </View>

      <ScrollView
        ref={mainScrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="px-6 py-2"
          style={{ borderColor: palette.border }}>
          <StatCard
            title="Present Today"
            value={presentStudents}
            icon="checkmark-circle"
            color="bg-green-600"
          />
          <StatCard
            title="Absent Today"
            value={absentStudents}
            icon="close-circle"
            color="bg-red-600"
          />
          <StatCard
            title="Active Permissions"
            value={activePermission}
            icon="alert-circle"
            color="bg-amber-600"
          />
          <StatCard title="Total Students" value={totalStudents} icon="people" color="bg-main" />
        </ScrollView>

        <QuickSearch
          students={students}
          onSearchStart={() => {
            mainScrollRef.current?.scrollTo({ y: 150, animated: true });
          }}
        />

        <View className="mt-4 px-6">
          <Text className="mb-4 font-n-black text-xl" style={{ color: palette.text }}>
            Activity
          </Text>
          {activityItems.length === 0 ? (
            <View className="rounded-2xl p-4" style={{ backgroundColor: palette.card }}>
              <Text className="font-n-medium text-sm" style={{ color: palette.textMuted }}>
                No recent activity yet.
              </Text>
            </View>
          ) : (
            activityItems.map((item, index) => (
              <ActivityItem
                key={item.id}
                title={item.title}
                time={item.time}
                desc={item.desc}
                icon={item.icon}
                iconColor={item.iconColor}
                isLast={index === activityItems.length - 1}
                onPress={item.onPress}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dayChip: {
    marginRight: 16,
    height: 80,
    width: 80,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  dayChipSelected: {
    backgroundColor: '#005EC4',
    shadowColor: '#93C5FD',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  dotIndicator: { marginTop: 4, height: 6, width: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  refreshBtn: { padding: 10, borderRadius: 10, borderWidth: 1 },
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
    backgroundColor: '#DBEAFE',
    overflow: 'hidden',
    zIndex: 10,
  },
  loaderBar: {
    width: '40%',
    height: '100%',
    backgroundColor: '#005EC4',
    borderRadius: 2,
  },
});
