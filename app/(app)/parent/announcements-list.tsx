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
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';

type Filter = 'All' | 'Unread' | 'Pinned';
const FILTERS: Filter[] = ['All', 'Unread', 'Pinned'];

const AUDIENCE_META: Record<string, { color: string; label: string }> = {
  ALL:      { color: '#005EC4', label: 'Everyone' },
  PARENTS:  { color: '#10B981', label: 'Parents' },
  STAFF:    { color: '#8B5CF6', label: 'Staff' },
  TEACHERS: { color: '#F59E0B', label: 'Teachers' },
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
  } catch { return ''; }
}

/* ─── Announcement card ──────────────────────────────────────── */
function AnnCard({
  ann,
  palette,
  isDark,
  onPress,
  onCta,
}: {
  ann: Announcement;
  palette: any;
  isDark: boolean;
  onPress: () => void;
  onCta: () => void;
}) {
  const audience = (ann.audience || 'ALL').toUpperCase();
  const am = AUDIENCE_META[audience] ?? AUDIENCE_META.ALL;
  const isUnread = !ann.isRead;

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={[ac.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      {/* Left accent bar — blue for unread, muted for read */}
      <View style={[ac.accentBar, { backgroundColor: isUnread ? am.color : palette.border }]} />

      <View style={ac.body}>
        {/* Icon + title row */}
        <View style={ac.titleRow}>
          <View style={[ac.iconWrap, { backgroundColor: am.color + '18' }]}>
            <Ionicons name="megaphone-outline" size={16} color={am.color} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[ac.title, { color: palette.text }]} numberOfLines={2}>
              {ann.title}
            </Text>
            <View style={ac.metaRow}>
              <Ionicons name="time-outline" size={11} color={palette.textMuted} />
              <Text style={[ac.metaTxt, { color: palette.textMuted }]}>
                {formatDate(ann.publishedAt)}
              </Text>
              {!!ann.publisher?.name && (
                <>
                  <View style={ac.dot} />
                  <Text style={[ac.metaTxt, { color: palette.textMuted }]} numberOfLines={1}>
                    {ann.publisher.name}
                  </Text>
                </>
              )}
            </View>
          </View>
          {isUnread && <View style={ac.unreadDot} />}
        </View>

        {/* Preview */}
        <Text style={[ac.preview, { color: palette.textMuted }]} numberOfLines={2}>
          {htmlToPlainText(ann.content)}
        </Text>

        {/* Footer: audience pill + optional CTA */}
        <View style={ac.footer}>
          <View style={[ac.audiencePill, { backgroundColor: isDark ? am.color + '22' : am.color + '14' }]}>
            <Text style={[ac.audienceTxt, { color: am.color }]}>{am.label}</Text>
          </View>
          {ann.isPinned && (
            <View style={[ac.pinnedPill, { backgroundColor: isDark ? '#42200640' : '#FFF3E0' }]}>
              <Ionicons name="pin" size={9} color="#F59E0B" />
              <Text style={ac.pinnedTxt}>Pinned</Text>
            </View>
          )}
          {!!ann.ctaLabel && (
            <TouchableOpacity
              style={[ac.ctaBtn, { borderColor: am.color }]}
              onPress={(e) => { e.stopPropagation?.(); onCta(); }}
              activeOpacity={0.8}>
              <Text style={[ac.ctaTxt, { color: am.color }]}>{ann.ctaLabel}</Text>
              <Ionicons name="arrow-forward" size={11} color={am.color} />
            </TouchableOpacity>
          )}
          <Ionicons name="chevron-forward" size={13} color={palette.textMuted} style={{ marginLeft: 'auto' }} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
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
    () => (Array.isArray(announcementsData) ? announcementsData : []).filter((a) => a.status === 'ACTIVE'),
    [announcementsData],
  );

  const filtered = useMemo(() => {
    if (activeFilter === 'Unread') return all.filter((a) => !a.isRead);
    if (activeFilter === 'Pinned') return all.filter((a) => a.isPinned);
    return all;
  }, [all, activeFilter]);

  const unreadCount = useMemo(() => all.filter((a) => !a.isRead).length, [all]);

  const navigateTo = useCallback((ann: Announcement) => {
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
      },
    });
  }, [router]);

  const handleCta = useCallback(async (ann: Announcement) => {
    if (ann.ctaType === 'BOOK_SESSION') { router.push('/(app)/parent/communication' as any); return; }
    if (ann.ctaType === 'CHAT_TEACHER') { router.push('/(staff-modal)/contacts' as any); return; }
    if (ann.ctaType === 'CONSULTATION_DAY' || ann.ctaType === 'ACADEMICS_CONSULTATION') {
      router.push('/(app)/parent/academics/consultation-day' as any); return;
    }
    if (ann.ctaUrl) {
      const ok = await Linking.canOpenURL(ann.ctaUrl);
      if (ok) { await Linking.openURL(ann.ctaUrl); return; }
    }
    router.push('/(app)/parent/communication' as any);
  }, [router]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[sc.header, { borderBottomColor: palette.border }]}>
        {router.canGoBack() && (
          <TouchableOpacity style={sc.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={18} color={palette.text} />
          </TouchableOpacity>
        )}
        <Text
          numberOfLines={1}
          style={[
            sc.headerTitle,
            { color: palette.text, flex: 1, marginLeft: router.canGoBack() ? 4 : 0 },
          ]}>
          Announcements
        </Text>
        <TouchableOpacity style={sc.backBtn} onPress={() => void refetch()}>
          {isRefetching ? (
            <ActivityIndicator size="small" color="#005EC4" />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={palette.text} />
          )}
        </TouchableOpacity>
        {canCompose && (
          <TouchableOpacity
            style={sc.backBtn}
            onPress={() => router.push('/(app)/(admin)/compose-announcement' as any)}>
            <Ionicons name="add" size={22} color={palette.text} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#005EC4" />
          }>
          {/* Hero banner */}
          <LinearGradient
            colors={isDark ? ['#0f1e3a', '#0B1220'] : ['#EFF6FF', '#F8FAFC']}
            style={sc.heroBanner}>
            <View>
              <Text style={[sc.heroTitle, { color: palette.text }]}>School Announcements</Text>
              <Text style={[sc.heroSub, { color: palette.textMuted }]}>
                {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </Text>
            </View>
            <View style={sc.heroStats}>
              <View style={sc.heroStat}>
                <Text style={[sc.heroStatNum, { color: palette.text }]}>{all.length}</Text>
                <Text style={[sc.heroStatLabel, { color: palette.textMuted }]}>Total</Text>
              </View>
              <View style={[sc.heroStatDivider, { backgroundColor: palette.border }]} />
              <View style={sc.heroStat}>
                <Text style={[sc.heroStatNum, { color: unreadCount > 0 ? '#005EC4' : palette.text }]}>
                  {unreadCount}
                </Text>
                <Text style={[sc.heroStatLabel, { color: palette.textMuted }]}>Unread</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Filter chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 16 }}>
            {FILTERS.map((f) => {
              const isActive = f === activeFilter;
              return (
                <TouchableOpacity
                  key={f}
                  activeOpacity={0.78}
                  onPress={() => setActiveFilter(f)}
                  style={[
                    sc.chip,
                    {
                      backgroundColor: isActive
                        ? '#005EC4'
                        : isDark
                        ? 'rgba(255,255,255,0.07)'
                        : 'rgba(0,0,0,0.05)',
                    },
                  ]}>
                  <Ionicons
                    name={f === 'All' ? 'megaphone-outline' : f === 'Unread' ? 'ellipse' : 'pin-outline'}
                    size={13}
                    color={isActive ? 'white' : palette.textMuted}
                  />
                  <Text style={[sc.chipTxt, { color: isActive ? 'white' : palette.textMuted }]}>
                    {f}
                    {f === 'Unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* List */}
          {filtered.length === 0 ? (
            <View style={sc.empty}>
              <Text style={[sc.emptyTitle, { color: palette.text }]}>
                {activeFilter === 'All' ? 'No announcements' : `No ${activeFilter.toLowerCase()} announcements`}
              </Text>
              <Text style={[sc.emptySub, { color: palette.textMuted }]}>
                {activeFilter === 'All'
                  ? 'School announcements will appear here.'
                  : `No ${activeFilter.toLowerCase()} announcements right now.`}
              </Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              {filtered.map((ann) => (
                <AnnCard
                  key={ann.id}
                  ann={ann}
                  palette={palette}
                  isDark={isDark}
                  onPress={() => navigateTo(ann)}
                  onCta={() => void handleCta(ann)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/* ─── Styles ─────────────────────────────────────────────────── */
const sc = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontFamily: 'Cabinet-Bold',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 20,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontFamily: 'Cabinet-Bold',
  },
  heroSub: { fontSize: 12, marginTop: 3, fontFamily: 'Nunito' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontWeight: '800', fontFamily: 'Cabinet-Bold' },
  heroStatLabel: { fontSize: 11, marginTop: 1, fontFamily: 'Nunito' },
  heroStatDivider: { width: 1, height: 28 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipTxt: { fontSize: 13, fontWeight: '700', fontFamily: 'NunitoBold' },
  empty: { alignItems: 'center', paddingTop: 72, gap: 10 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'NunitoBold' },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 19,
    fontFamily: 'Nunito',
  },
});

const ac = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    minHeight: 80,
  },
  accentBar: { width: 4 },
  body: { flex: 1, padding: 14, gap: 8 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    fontFamily: 'NunitoBold',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  metaTxt: { fontSize: 11, fontFamily: 'Nunito' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#CBD5E1' },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#005EC4',
    marginTop: 4,
    flexShrink: 0,
  },
  preview: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Nunito',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  audiencePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  audienceTxt: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'NunitoBold',
  },
  pinnedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pinnedTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F59E0B',
    fontFamily: 'NunitoBold',
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ctaTxt: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'NunitoBold',
  },
});
