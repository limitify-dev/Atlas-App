import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { notificationsService, NotificationItem } from '@/api/services/notifications.service';
import { usePermissions } from '@/hooks/usePermissions';
import { useTheme } from '@/context/ThemeContext';

// ── Helpers ──
const DAY = 86_400_000;

function groupKey(createdAt?: string | null): string {
  if (!createdAt) return 'Older';
  const diff = Date.now() - new Date(createdAt).getTime();
  if (diff < 7 * DAY) return 'Last 7 days';
  if (diff < 30 * DAY) return 'Last 30 days';
  return 'Older';
}

function shortTime(createdAt?: string | null): string {
  if (!createdAt) return '';
  try {
    const diff = Date.now() - new Date(createdAt).getTime();
    const days = Math.floor(diff / DAY);
    if (days === 0) {
      const h = Math.floor(diff / 3_600_000);
      return h === 0 ? 'Just now' : `${h}h`;
    }
    if (days < 7) return `${days}d`;
    return format(new Date(createdAt), 'MMM d');
  } catch {
    return '';
  }
}

function notifMeta(item: NotificationItem): { icon: string; color: string } {
  const type = String(item.type || '').toUpperCase();
  if (type === 'ANNOUNCEMENT') return { icon: 'megaphone-outline', color: '#005EC4' };
  if (type.includes('FINANCE') || type.includes('PAYMENT')) return { icon: 'card-outline', color: '#10B981' };
  if (type.includes('ATTEND')) return { icon: 'calendar-outline', color: '#8B5CF6' };
  if (type.includes('CONDUCT') || type.includes('DISCIPLINE')) return { icon: 'shield-outline', color: '#EF4444' };
  if (type.includes('PERMISSION')) return { icon: 'exit-outline', color: '#005EC4' };
  return { icon: 'notifications-outline', color: '#64748B' };
}

// ── Types ──
type ListItem =
  | { kind: 'header'; label: string }
  | { kind: 'attention'; id: string; title: string; desc: string; time: string; onPress: () => void }
  | { kind: 'row'; item: NotificationItem };

const GROUP_ORDER = ['Last 7 days', 'Last 30 days', 'Older'];

export default function StaffNotifications() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['staff-academics', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 200 })).data,
    refetchInterval: 10_000,
  });

  const { data: permissionData } = usePermissions({});

  const notifications: NotificationItem[] = useMemo(() => data?.notifications || [], [data?.notifications]);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Permissions whose daily time limit has already passed today — the one thing
  // that genuinely needs a staff member's attention right now.
  const attentionItems = useMemo(() => {
    const permissions = Array.isArray(permissionData?.data) ? permissionData.data : [];
    const now = new Date();

    return permissions
      .filter((permission: any) => {
        if (String(permission.status || '').toUpperCase() !== 'APPROVED') return false;

        const from = new Date(permission.fromDate);
        const to = new Date(permission.toDate);
        if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return false;

        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (todayStart < new Date(from.getFullYear(), from.getMonth(), from.getDate())) return false;
        if (todayStart > new Date(to.getFullYear(), to.getMonth(), to.getDate())) return false;

        if (String(permission.permissionType || '').toUpperCase() === 'RECURRING') {
          const rawDays = Array.isArray(permission.schedule?.days) ? permission.schedule.days : [];
          const days = rawDays
            .map((d: any) => Number(d))
            .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6);
          if (days.length > 0 && !days.includes(now.getDay())) return false;
        }

        const toTime = String(permission.toTime || '').trim();
        if (!toTime) return false;
        const [h, m] = toTime.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) return false;
        const limitToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
        return now > limitToday;
      })
      .slice(0, 10)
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
          desc: permission.title || permission.reason || `Time limit (${permission.toTime}) exceeded.`,
          time: shortTime(limitToday.toISOString()),
          onPress: () =>
            router.push({
              pathname: '/(app)/(staff-academics)/manage' as any,
              params: { activityTab: 'permissions', permissionId: permission.id },
            }),
        };
      });
  }, [permissionData, router]);

  const listData: ListItem[] = useMemo(() => {
    const result: ListItem[] = [];
    if (attentionItems.length > 0) {
      result.push({ kind: 'header', label: 'Needs Attention' });
      attentionItems.forEach((item) => result.push({ kind: 'attention', ...item }));
    }

    const grouped: Record<string, NotificationItem[]> = {};
    for (const n of notifications) {
      const key = groupKey(n.createdAt);
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(n);
    }
    for (const label of GROUP_ORDER) {
      if (grouped[label]?.length) {
        result.push({ kind: 'header', label });
        grouped[label].forEach((item) => result.push({ kind: 'row', item }));
      }
    }
    return result;
  }, [attentionItems, notifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['staff-academics', 'notifications'] });
    await queryClient.invalidateQueries({ queryKey: ['permissions'] });
    setRefreshing(false);
  };

  const openNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      await notificationsService.markAsRead(item.id);
      await queryClient.invalidateQueries({ queryKey: ['staff-academics', 'notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    }

    const type = String(item.type || '').toUpperCase();
    if (type.includes('PERMISSION')) {
      router.push({
        pathname: '/(app)/(staff-academics)/manage' as any,
        params: { activityTab: 'permissions' },
      });
      return;
    }
    if (type.includes('ATTEND')) {
      router.push('/(app)/(staff-academics)/manage' as any);
      return;
    }
    if (type.includes('CONDUCT') || type.includes('DISCIPLINE')) {
      router.push({ pathname: '/(app)/(staff-academics)/manage' as any, params: { activityTab: 'conduct' } });
      return;
    }
  };

  const markAll = async () => {
    await notificationsService.markAllAsRead();
    await queryClient.invalidateQueries({ queryKey: ['staff-academics', 'notifications'] });
    await queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
  };

  const dismissOne = async (item: NotificationItem) => {
    await notificationsService.dismissNotification(item.id);
    await queryClient.invalidateQueries({ queryKey: ['staff-academics', 'notifications'] });
    await queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
  };

  const confirmClearAll = () => {
    Alert.alert(
      'Clear all notifications?',
      'This will remove all your notifications. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await notificationsService.clearAllNotifications();
            await queryClient.invalidateQueries({ queryKey: ['staff-academics', 'notifications'] });
            await queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
          },
        },
      ]
    );
  };

  const getTitle = (item: NotificationItem) =>
    item.title || (item.data?.title as string) || (item.data?.subject as string) || 'Notification';

  const getMessage = (item: NotificationItem) =>
    item.message ||
    (item.data?.message as string) ||
    (item.data?.body as string) ||
    (item.data?.content as string) ||
    '';

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>

        <View style={styles.headerTitle}>
          <Text style={[styles.title, { color: palette.text }]}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={[styles.unreadBadge, { color: palette.textMuted }]}>{unreadCount} new</Text>
          )}
        </View>

        <View style={styles.headerActions}>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAll} hitSlop={8}>
              <Text style={[styles.markAllBtn, { color: palette.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {notifications.length > 0 && (
            <TouchableOpacity onPress={confirmClearAll} hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item, idx) =>
            item.kind === 'header' ? `header-${item.label}` : item.kind === 'attention' ? item.id : item.item.id ?? String(idx)
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />}
          renderItem={({ item: listItem, index }) => {
            if (listItem.kind === 'header') {
              return <Text style={[styles.groupLabel, { color: palette.text }]}>{listItem.label}</Text>;
            }

            const isLast = index === listData.length - 1 || listData[index + 1]?.kind === 'header';

            if (listItem.kind === 'attention') {
              return (
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={listItem.onPress}
                  style={[
                    styles.row,
                    !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
                  ]}>
                  <View style={[styles.avatar, { backgroundColor: '#F59E0B18' }]}>
                    <Ionicons name="alert-circle" size={20} color="#F59E0B" />
                  </View>
                  <View style={styles.textBlock}>
                    <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                      {listItem.title}
                    </Text>
                    <Text style={[styles.rowBody, { color: palette.textMuted }]} numberOfLines={2}>
                      {listItem.desc}
                    </Text>
                    <Text style={[styles.rowTime, { color: palette.textMuted }]}>{listItem.time}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                </TouchableOpacity>
              );
            }

            const { item } = listItem;
            const { icon, color } = notifMeta(item);

            return (
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => openNotification(item)}
                style={[
                  styles.row,
                  !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
                ]}>
                <View style={[styles.avatar, { backgroundColor: color + '18' }]}>
                  <Ionicons name={icon as any} size={20} color={color} />
                  {!item.isRead && <View style={styles.unreadDot} />}
                </View>

                <View style={styles.textBlock}>
                  <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                    {getTitle(item)}
                  </Text>
                  {!!getMessage(item) && (
                    <Text style={[styles.rowBody, { color: palette.textMuted }]} numberOfLines={2}>
                      {getMessage(item)}
                    </Text>
                  )}
                  <Text style={[styles.rowTime, { color: palette.textMuted }]}>{shortTime(item.createdAt)}</Text>
                </View>

                <TouchableOpacity onPress={() => dismissOne(item)} hitSlop={10} style={{ padding: 4 }}>
                  <Ionicons name="close" size={16} color={palette.textMuted} style={{ opacity: 0.5 }} />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={44} color={palette.textMuted} />
              <Text style={[styles.emptyText, { color: palette.textMuted }]}>No notifications yet</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  backBtn: { marginRight: 8 },
  headerTitle: { flex: 1 },
  title: { fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5 },
  unreadBadge: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  markAllBtn: { fontFamily: 'NunitoSemiBold', fontSize: 13 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  groupLabel: {
    fontFamily: 'NunitoBold',
    fontSize: 15,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  unreadDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#005EC4',
    borderWidth: 1.5,
    borderColor: 'white',
  },
  textBlock: { flex: 1, marginRight: 8 },
  rowTitle: { fontFamily: 'NunitoBold', fontSize: 14, marginBottom: 2 },
  rowBody: { fontFamily: 'Nunito', fontSize: 13, lineHeight: 18, marginBottom: 4 },
  rowTime: { fontFamily: 'Nunito', fontSize: 12 },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 15 },
});
