import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { announcementsService, type Announcement } from '@/api/services/announcements.service';
import {
  eventsService,
  momentsService,
  type SchoolEventApi,
  type MomentApi,
} from '@/api/services/events.service';
import { pollsService } from '@/api/services/polls.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ConnectCard } from './Card';
import { FeedCard } from './FeedCard';
import { MediaThumb } from './MediaThumb';
import { Txt } from './Text';
import { EmptyState } from './EmptyState';
import { hitSlop, radius, spacing } from './tokens';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';

const AUDIENCE_META: Record<string, { color: string; label: string }> = {
  ALL: { color: '#005EC4', label: 'Everyone' },
  PARENTS: { color: '#10B981', label: 'Parents' },
  STAFF: { color: '#8B5CF6', label: 'Staff' },
  TEACHERS: { color: '#F59E0B', label: 'Teachers' },
  STUDENTS: { color: '#0EA5E9', label: 'Students' },
};

const CATEGORY_META: Record<string, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  Academic: { color: '#005EC4', icon: 'school-outline' },
  Sports: { color: '#10B981', icon: 'football-outline' },
  Cultural: { color: '#F59E0B', icon: 'color-palette-outline' },
  Admin: { color: '#8B5CF6', icon: 'document-text-outline' },
};

function Section({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Txt preset="label" color="textMuted">
          {title}
        </Txt>
        {onSeeAll && (
          <Pressable onPress={onSeeAll} hitSlop={hitSlop} style={styles.seeAll}>
            <Txt preset="subhead" color="primary">
              See all
            </Txt>
            <Ionicons name="chevron-forward" size={13} color="#005EC4" />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export interface UpdatesFeedProps {
  /** Route group the "See all" links resolve against. */
  basePath: '/(app)/(admin)' | '/(app)/(staff-academics)';
}

/**
 * The Connect "Updates" tab — a light aggregation of the latest announcements,
 * events, moments and (for admins) polls. Every row is a shared primitive, so
 * this screen is pure composition.
 */
export function UpdatesFeed({ basePath }: UpdatesFeedProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette } = useTheme();
  const { session } = useAuth();
  const isAdmin = session?.user?.role === 'ADMIN' || session?.user?.role === 'SUPER_ADMIN';

  const results = useQueries({
    queries: [
      {
        queryKey: ['connect', 'updates', 'announcements'],
        queryFn: () => announcementsService.getMyAnnouncements({ limit: 4 }).then((r) => r.data),
        staleTime: 30_000,
      },
      {
        queryKey: ['connect', 'updates', 'events'],
        queryFn: () => eventsService.getUpcomingEvents(4).then((r) => r.data),
        staleTime: 30_000,
      },
      {
        queryKey: ['connect', 'updates', 'moments'],
        queryFn: () => momentsService.getMoments().then((r) => r.data),
        staleTime: 60_000,
      },
      {
        queryKey: ['connect', 'updates', 'polls'],
        queryFn: () => pollsService.getPolls({ status: 'ACTIVE' }).then((r) => r.data),
        staleTime: 30_000,
        enabled: isAdmin,
      },
    ],
  });

  const [annQ, evQ, momQ, pollQ] = results;
  const loading = annQ.isLoading || evQ.isLoading || momQ.isLoading;
  const refreshing = results.some((r) => r.isRefetching);

  const announcements: Announcement[] = (Array.isArray(annQ.data) ? annQ.data : [])
    .filter((a) => a.status === 'ACTIVE')
    .slice(0, 3);
  const events: SchoolEventApi[] = (Array.isArray(evQ.data) ? evQ.data : []).slice(0, 3);
  const moments: MomentApi[] = (Array.isArray(momQ.data) ? momQ.data : [])
    .filter((m) => m.photoUrls?.some(Boolean))
    .slice(0, 8);
  const activePolls = Array.isArray(pollQ.data) ? pollQ.data.length : 0;

  const onRefresh = () =>
    queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('updates') });

  const empty =
    announcements.length === 0 && events.length === 0 && moments.length === 0 && activePolls === 0;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 120, paddingTop: spacing.sm }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />
      }>
      {empty && !loading ? (
        <EmptyState
          icon="sparkles-outline"
          title="Nothing new yet"
          body="Announcements, events and school moments will show up here."
        />
      ) : (
        <>
          {announcements.length > 0 && (
            <Section
              title="Announcements"
              onSeeAll={() => router.push(`${basePath}/announcements` as any)}>
              <View style={styles.list}>
                {announcements.map((a) => {
                  const am = AUDIENCE_META[(a.audience || 'ALL').toUpperCase()] ?? AUDIENCE_META.ALL;
                  return (
                    <FeedCard
                      key={a.id}
                      title={a.title}
                      onPress={() =>
                        router.push({
                          pathname: '/(app)/parent/announcement-detail' as any,
                          params: {
                            id: a.id,
                            title: a.title,
                            content: a.content,
                            imageUrl: a.imageUrl ?? '',
                            ctaLabel: a.ctaLabel ?? '',
                            ctaType: a.ctaType ?? '',
                            ctaUrl: a.ctaUrl ?? '',
                            publishedAt: a.publishedAt ?? '',
                            audience: a.audience ?? '',
                            priority: a.priority ?? '',
                            isPinned: a.isPinned ? '1' : '0',
                          },
                        })
                      }
                      photos={a.imageUrl ? [a.imageUrl] : undefined}
                      icon={{ name: 'megaphone-outline', color: am.color }}
                      status={
                        !a.isRead
                          ? { label: 'Unread', icon: 'ellipse', tone: 'accent' }
                          : a.isPinned
                            ? { label: 'Pinned', icon: 'pin', tone: 'warning' }
                            : undefined
                      }
                      meta={[{ icon: 'time-outline', text: relative(a.publishedAt) }]}
                      preview={htmlToPlainText(a.content)}
                      audience={{ label: am.label, color: am.color }}
                    />
                  );
                })}
              </View>
            </Section>
          )}

          {events.length > 0 && (
            <Section title="Upcoming events" onSeeAll={() => router.push(`${basePath}/events` as any)}>
              <View style={styles.list}>
                {events.map((e) => {
                  const cm = CATEGORY_META[e.category] ?? CATEGORY_META.Academic;
                  return (
                    <FeedCard
                      key={e.id}
                      title={e.title}
                      onPress={() => router.push(`${basePath}/events` as any)}
                      photos={e.thumbnailUrl ? [e.thumbnailUrl] : undefined}
                      icon={{ name: cm.icon, color: cm.color }}
                      meta={[
                        { icon: 'calendar-outline', text: eventWhen(e.eventDate) },
                        ...(e.time ? [{ icon: 'time-outline' as const, text: e.time }] : []),
                        ...(e.location ? [{ icon: 'location-outline' as const, text: e.location }] : []),
                      ]}
                      preview={e.description || undefined}
                    />
                  );
                })}
              </View>
            </Section>
          )}

          {moments.length > 0 && (
            <Section title="School moments" onSeeAll={() => router.push(`${basePath}/moments` as any)}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.momentsRow}>
                {moments.map((m) => (
                  <Pressable
                    key={m.id}
                    onPress={() => router.push(`${basePath}/moments` as any)}
                    style={styles.momentTile}>
                    <MediaThumb photos={m.photoUrls} height={130} cornerRadius={radius.md} />
                    <Txt preset="caption" numberOfLines={1} style={styles.momentTitle}>
                      {m.title}
                    </Txt>
                    <Txt preset="caption" color="textMuted" numberOfLines={1}>
                      {m.classLabel ?? 'School'}
                    </Txt>
                  </Pressable>
                ))}
              </ScrollView>
            </Section>
          )}

          {isAdmin && activePolls > 0 && (
            <Section title="Polls">
              <View style={styles.list}>
                <ConnectCard onPress={() => router.push('/(app)/(admin)/polls' as any)}>
                  <View style={styles.pollRow}>
                    <View style={[styles.pollIcon, { backgroundColor: palette.primarySoft }]}>
                      <Ionicons name="bar-chart-outline" size={18} color={palette.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt preset="headline">
                        {activePolls} active {activePolls === 1 ? 'poll' : 'polls'}
                      </Txt>
                      <Txt preset="footnote" color="textMuted">
                        Tap to view responses and manage
                      </Txt>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                  </View>
                </ConnectCard>
              </View>
            </Section>
          )}
        </>
      )}
    </ScrollView>
  );
}

function relative(d?: string | null) {
  if (!d) return '';
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3_600_000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h ago`;
  if (h < 48) return 'Yesterday';
  return format(new Date(d), 'MMM d');
}

function eventWhen(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return format(date, 'EEE, MMM d');
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.lg },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm + 2 },
  momentsRow: { paddingHorizontal: spacing.md, gap: spacing.sm + 4 },
  momentTile: { width: 150, gap: 2 },
  momentTitle: { fontFamily: 'NunitoSemiBold', marginTop: spacing.xs },
  pollRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  pollIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
