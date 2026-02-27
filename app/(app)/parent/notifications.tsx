import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons, Feather } from '@expo/vector-icons';
import { formatDistanceToNow } from 'date-fns';
import {
  notificationsService,
  NotificationItem,
} from '@/api/services/notifications.service';
import { announcementsService } from '@/api/services/announcements.service';
import { useTheme } from '@/context/ThemeContext';

export default function ParentNotifications() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 200 })).data,
    refetchInterval: 10000,
  });

  const notifications: NotificationItem[] = useMemo(
    () =>
      (data?.notifications || []).filter((item) => {
        const type = String(item.type || '').toUpperCase();
        const dataType = String(item.data?.type || '').toLowerCase();
        return type === 'ANNOUNCEMENT' || dataType === 'announcement';
      }),
    [data?.notifications],
  );
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return notifications;
    return notifications.filter(
      (n) =>
        (n.title || '').toLowerCase().includes(query) ||
        (n.message || '').toLowerCase().includes(query),
    );
  }, [notifications, search]);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['parent', 'notifications'] });
    setRefreshing(false);
  };

  const markAsRead = async (id: string) => {
    await notificationsService.markAsRead(id);
    await queryClient.invalidateQueries({ queryKey: ['parent', 'notifications'] });
  };

  const openAnnouncementFromNotification = async (item: NotificationItem) => {
    const announcementId = String(item.data?.announcementId || '');
    const title = String(item.data?.title || item.title || 'Announcement');
    const content = String(item.data?.content || item.message || '');
    const imageUrl = String(item.data?.imageUrl || '');
    const ctaLabel = String(item.data?.ctaLabel || '');
    const ctaType = String(item.data?.ctaType || '');
    const ctaUrl = String(item.data?.ctaUrl || '');
    const publishedAt = String(item.data?.publishedAt || item.createdAt || '');

    if (!item.isRead) {
      await markAsRead(item.id);
    }
    if (announcementId) {
      void announcementsService.markAsRead(announcementId).catch(() => {});
    }

    router.push({
      pathname: '/(app)/parent/announcement-detail' as any,
      params: {
        id: announcementId,
        title,
        content,
        imageUrl,
        ctaLabel,
        ctaType,
        ctaUrl,
        publishedAt,
      },
    });
  };

  const markAll = async () => {
    await notificationsService.markAllAsRead();
    await queryClient.invalidateQueries({ queryKey: ['parent', 'notifications'] });
  };

  const dismissNotification = async (id: string) => {
    await notificationsService.dismissNotification(id);
    await queryClient.invalidateQueries({ queryKey: ['parent', 'notifications'] });
  };

  const clearAll = async () => {
    await notificationsService.clearAllNotifications();
    await queryClient.invalidateQueries({ queryKey: ['parent', 'notifications'] });
  };

  const formatTime = (dateStr?: string | null) => {
    if (!dateStr) return '';
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
    } catch {
      return '';
    }
  };

  const getTitle = (item: NotificationItem) => {
    return (
      item.title ||
      (item.data?.title as string) ||
      (item.data?.subject as string) ||
      'Notification'
    );
  };

  const getMessage = (item: NotificationItem) => {
    return (
      item.message ||
      (item.data?.message as string) ||
      (item.data?.body as string) ||
      (item.data?.content as string) ||
      ''
    );
  };

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={['top']}>
        <View className="px-5 pb-3 pt-2" style={{ borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <TouchableOpacity className="mr-3" onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={24} color={palette.text} />
              </TouchableOpacity>
              <View>
                <Text className="font-header text-2xl" style={{ color: palette.text }}>Notifications</Text>
                <Text className="text-xs" style={{ color: palette.textMuted }}>{unreadCount} unread</Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                className="rounded-full bg-blue-50 px-3 py-1.5"
                onPress={markAll}>
                <Text className="font-n-semibold text-xs text-blue-700">Mark all read</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="rounded-full bg-red-50 px-3 py-1.5"
                onPress={clearAll}>
                <Text className="font-n-semibold text-xs text-red-600">Clear all</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View className="flex-row items-center rounded-2xl px-4 py-2.5" style={{ backgroundColor: palette.cardSoft }}>
            <Feather name="search" size={16} color={palette.textMuted} />
            <TextInput
              className="ml-2 flex-1 text-sm"
              style={{ color: palette.text }}
              value={search}
              onChangeText={setSearch}
              placeholder="Search notifications"
              placeholderTextColor={palette.textMuted}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005ec4" />
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                className="mb-3 rounded-2xl border p-4"
                style={{
                  borderColor: item.isRead ? palette.border : isDark ? '#1D4ED8' : '#BFDBFE',
                  backgroundColor: item.isRead ? palette.card : isDark ? '#0F1D42' : '#EFF6FF',
                }}
                onPress={() => openAnnouncementFromNotification(item)}>
                <View className="mb-1 flex-row items-center justify-between">
                  <Text className="font-n-bold flex-1 pr-2 text-sm" style={{ color: palette.text }}>
                    {getTitle(item)}
                  </Text>
                  {!item.isRead && <View className="h-2.5 w-2.5 rounded-full bg-blue-500" />}
                </View>
                {!!getMessage(item) && (
                  <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>{getMessage(item)}</Text>
                )}
                <View className="mt-2 flex-row items-center justify-between">
                  <Text className="text-xs" style={{ color: palette.textMuted }}>{formatTime(item.createdAt)}</Text>
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      dismissNotification(item.id);
                    }}
                    hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={palette.textMuted} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View className="items-center pt-16">
                <Ionicons name="notifications-off-outline" size={40} color={palette.textMuted} />
                <Text className="mt-3 font-n-semibold" style={{ color: palette.text }}>No notifications yet</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </>
  );
}
