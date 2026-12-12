import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import {
  EmptyState,
  FeedCard,
  FilterRow,
  hitSlop,
  spacing,
  type FilterItem,
} from '@/components/connect';

type Filter = 'All' | 'Unread' | 'Pinned';

const AUDIENCE_META: Record<string, { color: string; label: string }> = {
  ALL: { color: '#005EC4', label: 'Everyone' },
  PARENTS: { color: '#10B981', label: 'Parents' },
  STAFF: { color: '#8B5CF6', label: 'Staff' },
  TEACHERS: { color: '#F59E0B', label: 'Teachers' },
  STUDENTS: { color: '#0EA5E9', label: 'Students' },
};

function formatDate(d?: string | null) {
  if (!d) return '';
  try {
    const date = new Date(d);
    const diffH = Math.floor((Date.now() - date.getTime()) / 3_600_000);
    if (diffH < 1) return 'Just now';
    if (diffH < 24) return `${diffH}h ago`;
    if (diffH < 48) return 'Yesterday';
    return format(date, 'MMM d, yyyy');
  } catch {
    return '';
  }
}

export default function AnnouncementsListScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { palette, isDark } = useTheme();
  const [activeFilter, setActiveFilter] = useState<Filter>('All');
  const canCompose = session?.user?.role === 'ADMIN';

  const {
    data: announcementsData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['parent', 'announcements-full'],
    queryFn: () => announcementsService.getMyAnnouncements({ limit: 50 }).then((r) => r.data),
    refetchInterval: 30_000,
  });

  const all: Announcement[] = useMemo(
    () =>
      (Array.isArray(announcementsData) ? announcementsData : []).filter(
        (a) => a.status === 'ACTIVE',
      ),
    [announcementsData],
  );

  const filtered = useMemo(() => {
    if (activeFilter === 'Unread') return all.filter((a) => !a.isRead);
    if (activeFilter === 'Pinned') return all.filter((a) => a.isPinned);
    return all;
  }, [all, activeFilter]);

  const unreadCount = useMemo(() => all.filter((a) => !a.isRead).length, [all]);

  const filterItems: FilterItem[] = [
    { key: 'All', label: 'All', icon: 'megaphone-outline' },
    {
      key: 'Unread',
      label: unreadCount > 0 ? `Unread (${unreadCount})` : 'Unread',
      icon: 'ellipse',
    },
    { key: 'Pinned', label: 'Pinned', icon: 'pin-outline' },
  ];

  const navigateTo = useCallback(
    (ann: Announcement) => {
      void announcementsService.markAsRead(ann.id).catch(() => {});
      router.push({
        pathname: '/(app)/parent/announcement-detail' as any,
        params: {
          id: ann.id,
          title: ann.title,
          content: ann.content,
          imageUrl: ann.imageUrl ?? '',
          ctaLabel: ann.ctaLabel ?? '',
          ctaType: ann.ctaType ?? '',
          ctaUrl: ann.ctaUrl ?? '',
          publishedAt: ann.publishedAt ?? '',
          audience: ann.audience ?? '',
          priority: ann.priority ?? '',
          isPinned: ann.isPinned ? '1' : '0',
        },
      });
    },
    [router],
  );

  const handleCta = useCallback(
    async (ann: Announcement) => {
      if (ann.ctaType === 'BOOK_SESSION') {
        router.push('/(app)/parent/communication' as any);
        return;
      }
      if (ann.ctaType === 'CHAT_TEACHER') {
        router.push('/(staff-modal)/contacts' as any);
        return;
      }
      if (ann.ctaType === 'CONSULTATION_DAY' || ann.ctaType === 'ACADEMICS_CONSULTATION') {
        router.push('/(app)/parent/academics/consultation-day' as any);
        return;
      }
      if (ann.ctaUrl) {
        const ok = await Linking.canOpenURL(ann.ctaUrl);
        if (ok) {
          await Linking.openURL(ann.ctaUrl);
          return;
        }
      }
      router.push('/(app)/parent/communication' as any);
    },
    [router],
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.background }}
      edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => router.back()} hitSlop={hitSlop}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Announcements</Text>
          {!isLoading && (
            <Text style={[styles.headerSubtitle, { color: palette.textMuted }]}>
              {all.length} {all.length === 1 ? 'announcement' : 'announcements'}
              {unreadCount > 0 ? ` · ${unreadCount} unread` : ''}
            </Text>
          )}
        </View>
        {canCompose ? (
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => router.push('/(app)/(admin)/compose-announcement' as any)}
            hitSlop={hitSlop}>
            <Ionicons name="add" size={22} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIcon} />
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={palette.primary}
            />
          }>
          <FilterRow items={filterItems} activeKey={activeFilter} onChange={(k) => setActiveFilter(k as Filter)} />

          {filtered.length === 0 ? (
            <EmptyState
              icon="megaphone-outline"
              title={activeFilter === 'All' ? 'No announcements' : `No ${activeFilter.toLowerCase()} announcements`}
              body={
                activeFilter === 'All'
                  ? 'School announcements will appear here.'
                  : `No ${activeFilter.toLowerCase()} announcements right now.`
              }
            />
          ) : (
            <View style={styles.list}>
              {filtered.map((ann) => {
                const audience = (ann.audience || 'ALL').toUpperCase();
                const am = AUDIENCE_META[audience] ?? AUDIENCE_META.ALL;
                const isUnread = !ann.isRead;
                return (
                  <FeedCard
                    key={ann.id}
                    title={ann.title}
                    onPress={() => navigateTo(ann)}
                    photos={ann.imageUrl ? [ann.imageUrl] : undefined}
                    icon={{ name: 'megaphone-outline', color: am.color }}
                    status={
                      isUnread
                        ? { label: 'Unread', icon: 'ellipse', tone: 'accent' }
                        : ann.isPinned
                          ? { label: 'Pinned', icon: 'pin', tone: 'warning' }
                          : undefined
                    }
                    meta={[
                      { icon: 'time-outline', text: formatDate(ann.publishedAt) },
                      ...(ann.publisher?.name ? [{ text: ann.publisher.name }] : []),
                    ]}
                    preview={htmlToPlainText(ann.content)}
                    audience={{ label: am.label, color: am.color }}
                    cta={ann.ctaLabel ? { label: ann.ctaLabel, onPress: () => void handleCta(ann) } : undefined}
                  />
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 23, letterSpacing: -0.35 },
  headerSubtitle: { fontFamily: 'Nunito', fontSize: 11, marginTop: -1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm + 2 },
});
