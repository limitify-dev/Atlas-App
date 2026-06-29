import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';

const FILTERS = ['All', 'Pinned', 'High priority', 'Unread'] as const;
type Filter = (typeof FILTERS)[number];

const PRIORITY_META: Record<string, { color: string; bg: string; darkBg: string }> = {
  HIGH:   { color: '#EF4444', bg: '#FEF2F2', darkBg: '#450a0a' },
  MEDIUM: { color: '#F59E0B', bg: '#FFFBEB', darkBg: '#422006' },
  LOW:    { color: '#10B981', bg: '#ECFDF5', darkBg: '#052e16' },
};

function formatDate(d?: string | null) {
  if (!d) return '';
  try {
    const date = new Date(d);
    const diffH = Math.floor((Date.now() - date.getTime()) / 3_600_000);
    if (diffH < 1)  return 'Just now';
    if (diffH < 24) return `${diffH}h ago`;
    if (diffH < 48) return 'Yesterday';
    return format(date, 'MMM d, yyyy');
  } catch { return ''; }
}

export default function AnnouncementsListScreen() {
  const router = useRouter();
  const { palette, isDark } = useTheme();
  const [activeFilter, setActiveFilter] = useState<Filter>('All');
  const [search, setSearch] = useState('');

  const { data: announcementsData, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['parent', 'announcements-full'],
    queryFn: () => announcementsService.getMyAnnouncements({ limit: 50 }).then(r => r.data),
    refetchInterval: 30_000,
  });

  const all: Announcement[] = useMemo(
    () => Array.isArray(announcementsData) ? announcementsData : [],
    [announcementsData],
  );

  const filtered = useMemo(() => {
    let list = all.filter(a => a.status === 'ACTIVE');

    if (activeFilter === 'Pinned')       list = list.filter(a => a.isPinned);
    if (activeFilter === 'High priority') list = list.filter(a => a.priority === 'HIGH');
    if (activeFilter === 'Unread')       list = list.filter(a => !a.isRead);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(a =>
        a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q),
      );
    }

    return list;
  }, [all, activeFilter, search]);

  const navigateTo = useCallback((ann: Announcement) => {
    void announcementsService.markAsRead(ann.id).catch(() => {});
    router.push({
      pathname: '/(app)/parent/announcement-detail' as any,
      params: {
        id: ann.id, title: ann.title, content: ann.content,
        imageUrl: ann.imageUrl ?? '', imageKey: '',
        ctaLabel: ann.ctaLabel ?? '', ctaType: ann.ctaType ?? '',
        ctaUrl: ann.ctaUrl ?? '', publishedAt: ann.publishedAt ?? '',
      },
    });
  }, [router]);

  const handleCta = useCallback(async (ann: Announcement) => {
    if (ann.ctaType === 'BOOK_SESSION')   { router.push('/(app)/parent/communication' as any); return; }
    if (ann.ctaType === 'CHAT_TEACHER')   { router.push('/(dm-modal)/contacts' as any); return; }
    if (ann.ctaType === 'CONSULTATION_DAY' || ann.ctaType === 'ACADEMICS_CONSULTATION') {
      router.push('/(app)/parent/academics/consultation-day' as any); return;
    }
    if (ann.ctaUrl) {
      const ok = await Linking.canOpenURL(ann.ctaUrl);
      if (ok) { await Linking.openURL(ann.ctaUrl); return; }
    }
    router.push('/(app)/parent/communication' as any);
  }, [router]);

  const unreadCount = useMemo(() => all.filter(a => !a.isRead && a.status === 'ACTIVE').length, [all]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: palette.cardSoft }]}
          onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text className="font-header text-xl" style={{ color: palette.text }}>Announcements</Text>
          {unreadCount > 0 && (
            <Text style={[styles.unreadHint, { color: palette.textMuted }]}>
              {unreadCount} unread
            </Text>
          )}
        </View>
        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: palette.cardSoft }]}
          onPress={() => void refetch()}>
          {isRefetching ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={palette.text} />
          )}
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={[styles.searchWrap, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9', borderColor: palette.border }]}>
        <Ionicons name="search-outline" size={16} color={palette.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: palette.text }]}
          placeholder="Search announcements..."
          placeholderTextColor={palette.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={palette.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filterPill,
              activeFilter === f
                ? { backgroundColor: '#005EC4', borderColor: '#005EC4' }
                : { backgroundColor: palette.card, borderColor: palette.border },
            ]}
            onPress={() => setActiveFilter(f)}
            activeOpacity={0.8}>
            <Text style={[styles.filterText, { color: activeFilter === f ? 'white' : palette.textMuted }]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#005EC4" />
          <Text style={[styles.loadingText, { color: palette.textMuted }]}>Loading announcements…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="megaphone-outline" size={40} color={palette.textMuted} />
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            {search ? 'No results found' : 'No announcements'}
          </Text>
          <Text style={[styles.emptySubtext, { color: palette.textMuted }]}>
            {search
              ? `No announcements match "${search}"`
              : activeFilter === 'All'
                ? 'School announcements will appear here.'
                : `No ${activeFilter.toLowerCase()} announcements right now.`}
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, gap: 12, paddingTop: 12 }}>
          <Text style={[styles.resultCount, { color: palette.textMuted }]}>
            {filtered.length} {filtered.length === 1 ? 'announcement' : 'announcements'}
          </Text>
          {filtered.map(ann => {
            const priority = (ann.priority || 'LOW').toUpperCase();
            const pm       = PRIORITY_META[priority] ?? PRIORITY_META.LOW;

            return (
              <TouchableOpacity
                key={ann.id}
                style={[
                  styles.annCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  !ann.isRead && { borderLeftColor: '#005EC4', borderLeftWidth: 3 },
                ]}
                activeOpacity={0.88}
                onPress={() => navigateTo(ann)}>
                {/* Image if present */}
                {ann.imageUrl && (
                  <Image source={{ uri: ann.imageUrl }} style={styles.annImage} resizeMode="cover" />
                )}

                <View style={styles.annBody}>
                  {/* Top row: priority + time */}
                  <View style={styles.annTopRow}>
                    <View style={styles.annBadges}>
                      <View style={[styles.priorityBadge, { backgroundColor: isDark ? pm.darkBg : pm.bg }]}>
                        <Text style={[styles.priorityBadgeText, { color: pm.color }]}>{priority}</Text>
                      </View>
                      {ann.isPinned && (
                        <View style={[styles.pinnedBadge, { backgroundColor: isDark ? '#422006' : '#FFF3E0' }]}>
                          <Ionicons name="pin" size={9} color="#F59E0B" />
                          <Text style={styles.pinnedBadgeText}>Pinned</Text>
                        </View>
                      )}
                      {!ann.isRead && (
                        <View style={styles.unreadDot} />
                      )}
                    </View>
                    <Text style={[styles.annTime, { color: palette.textMuted }]}>
                      {formatDate(ann.publishedAt)}
                    </Text>
                  </View>

                  {/* Title */}
                  <Text style={[styles.annTitle, { color: palette.text }]} numberOfLines={2}>
                    {ann.title}
                  </Text>

                  {/* Preview */}
                  <Text style={[styles.annPreview, { color: palette.textMuted }]} numberOfLines={2}>
                    {ann.content}
                  </Text>

                  {/* Publisher + CTA */}
                  <View style={styles.annFooter}>
                    {ann.publisher?.name && (
                      <Text style={[styles.annPublisher, { color: palette.textMuted }]}>
                        {ann.publisher.name}
                      </Text>
                    )}
                    {ann.ctaLabel && (
                      <TouchableOpacity
                        style={[styles.ctaBtn, { borderColor: '#005EC4' }]}
                        onPress={e => { e.stopPropagation(); void handleCta(ann); }}
                        activeOpacity={0.8}>
                        <Text style={styles.ctaBtnText}>{ann.ctaLabel}</Text>
                        <Ionicons name="arrow-forward" size={11} color="#005EC4" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={palette.textMuted}
                  style={styles.annChevron}
                />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn:    { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  refreshBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  unreadHint: { fontSize: 11, fontWeight: '500', marginTop: 1 },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 4, borderRadius: 14,
    borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '500', padding: 0 },
  filterRow:   { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  filterPill:  { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  filterText:  { fontSize: 12, fontWeight: '700' },
  resultCount: { fontSize: 11, fontWeight: '500', marginBottom: 2 },
  // Loading / empty
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13, fontWeight: '500' },
  emptyWrap:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  emptyTitle:  { fontSize: 16, fontWeight: '800' },
  emptySubtext:{ fontSize: 13, fontWeight: '400', textAlign: 'center' },
  // Announcement card
  annCard: {
    borderRadius: 18, borderWidth: 1, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'flex-start',
  },
  annImage:   { width: 80, height: '100%', minHeight: 90 },
  annBody:    { flex: 1, padding: 14 },
  annTopRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  annBadges:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  priorityBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  priorityBadgeText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  pinnedBadge: { flexDirection: 'row', alignItems: 'center', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, gap: 3 },
  pinnedBadgeText: { fontSize: 9, fontWeight: '700', color: '#F59E0B' },
  unreadDot:  { width: 7, height: 7, borderRadius: 4, backgroundColor: '#005EC4' },
  annTime:    { fontSize: 10, fontWeight: '500' },
  annTitle:   { fontSize: 14, fontWeight: '800', lineHeight: 20, marginBottom: 4 },
  annPreview: { fontSize: 12, fontWeight: '400', lineHeight: 18, marginBottom: 10 },
  annFooter:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  annPublisher: { fontSize: 11, fontWeight: '500' },
  ctaBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  ctaBtnText: { fontSize: 11, fontWeight: '700', color: '#005EC4' },
  annChevron: { alignSelf: 'center', marginRight: 12 },
});
