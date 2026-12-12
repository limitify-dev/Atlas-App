import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { eventsService, type SchoolEventApi } from '@/api/services/events.service';
import { CachedImage } from '@/components/ui/CachedImage';
import {
  ConnectCard,
  EmptyState,
  FilterRow,
  Txt,
  hitSlop,
  radius,
  spacing,
  type FilterItem,
} from '@/components/connect';

type EventCategory = 'All' | 'Academic' | 'Sports' | 'Cultural' | 'Admin';

const CATEGORY_META: Record<
  Exclude<EventCategory, 'All'>,
  { color: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  Academic: { color: '#005EC4', icon: 'school-outline' },
  Sports: { color: '#10B981', icon: 'football-outline' },
  Cultural: { color: '#F59E0B', icon: 'color-palette-outline' },
  Admin: { color: '#8B5CF6', icon: 'document-text-outline' },
};

const CATEGORIES: EventCategory[] = ['All', 'Academic', 'Sports', 'Cultural', 'Admin'];

function formatDisplayDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function isTomorrow(iso: string) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return new Date(iso).toDateString() === tomorrow.toDateString();
}

function groupByDate(events: SchoolEventApi[]) {
  const map = new Map<string, SchoolEventApi[]>();
  for (const e of events) {
    const key = e.eventDate.slice(0, 10);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(e);
  }
  return Array.from(map.entries()).map(([dateKey, items]) => ({
    dateKey,
    dateLabel: formatDisplayDate(items[0].eventDate),
    isToday: isToday(items[0].eventDate),
    isTomorrow: isTomorrow(items[0].eventDate),
    items,
  }));
}

/* ─── Event card ─────────────────────────────────────────────── */
function EventCard({ event, onManage }: { event: SchoolEventApi; onManage?: () => void }) {
  const { palette, isDark } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const cat = event.category as Exclude<EventCategory, 'All'>;
  const meta = CATEGORY_META[cat] ?? CATEGORY_META.Academic;
  const hasCover = !!event.thumbnailUrl;

  return (
    <ConnectCard
      onPress={() => setExpanded((v) => !v)}
      onLongPress={onManage}
      accessibilityLabel={event.title}
      media={
        hasCover ? (
          <View style={s.cover}>
            <CachedImage
              source={{ uri: event.thumbnailUrl as string }}
              style={s.coverImg}
              resizeMode="cover"
            />
            <View style={[s.coverCat, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
              <Ionicons name={meta.icon} size={10} color="#fff" />
              <Txt preset="caption" color="#fff" style={s.coverCatText}>
                {event.category}
              </Txt>
            </View>
          </View>
        ) : undefined
      }>
      <View style={s.headRow}>
        {!hasCover && (
          <View style={[s.iconTile, { backgroundColor: meta.color + '1A' }]}>
            <Ionicons name={meta.icon} size={17} color={meta.color} />
          </View>
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <Txt preset="headline" numberOfLines={2}>
            {event.title}
          </Txt>
          <View style={s.metaRow}>
            <Ionicons name="time-outline" size={11} color={palette.textMuted} />
            <Txt preset="caption" color="textMuted">
              {event.time ??
                new Date(event.eventDate).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
            </Txt>
            {!!event.location && (
              <>
                <View style={[s.dot, { backgroundColor: palette.border }]} />
                <Ionicons name="location-outline" size={11} color={palette.textMuted} />
                <Txt preset="caption" color="textMuted" numberOfLines={1}>
                  {event.location}
                </Txt>
              </>
            )}
          </View>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={15}
          color={palette.textMuted}
        />
      </View>

      {expanded && (
        <View style={s.expand}>
          {!!event.description && (
            <Txt preset="footnote" color="textMuted">
              {event.description}
            </Txt>
          )}
          <View style={s.tags}>
            {!!event.gradeTarget && (
              <View style={[s.gradePill, { backgroundColor: meta.color + '1A' }]}>
                <Ionicons name="people-outline" size={10} color={meta.color} />
                <Txt preset="caption" color={meta.color} style={s.pillText}>
                  {event.gradeTarget}
                </Txt>
              </View>
            )}
            <View style={[s.catPill, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
              <Txt preset="caption" color="textMuted">
                {event.category}
              </Txt>
            </View>
          </View>
        </View>
      )}
    </ConnectCard>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
export default function EventsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { palette, isDark } = useTheme();
  const role = session?.user?.role;
  const canCreateEvent = role === 'ADMIN' || role === 'SUPER_ADMIN';
  const [activeCategory, setActiveCategory] = useState<EventCategory>('All');
  const [events, setEvents] = useState<SchoolEventApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await eventsService.getUpcomingEvents(50);
      setEvents(res.data ?? []);
    } catch (e) {
      console.error('Failed to load events:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refetch on focus so a just-created or just-edited event shows immediately.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const manageEvent = useCallback(
    (event: SchoolEventApi) => {
      if (!canCreateEvent) return;
      Alert.alert(event.title, undefined, [
        {
          text: 'Edit',
          onPress: () =>
            router.push({
              pathname: '/(app)/(admin)/compose-event' as any,
              params: {
                mode: 'edit',
                id: event.id,
                title: event.title,
                description: event.description ?? '',
                eventDate: event.eventDate,
                endDate: event.endDate ?? '',
                location: event.location ?? '',
                organizer: event.organizer ?? '',
                gradeTarget: event.gradeTarget ?? '',
                category: event.category,
                audience: event.audience,
                thumbnailUrl: event.thumbnailUrl ?? '',
              },
            }),
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Delete event?', 'This removes it from the calendar for everyone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await eventsService.deleteEvent(event.id);
                    setEvents((cur) => cur.filter((e) => e.id !== event.id));
                  } catch (e: any) {
                    Alert.alert('Couldn’t delete', e?.message || 'Please try again.');
                  }
                },
              },
            ]),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [canCreateEvent, router],
  );

  const filtered =
    activeCategory === 'All' ? events : events.filter((e) => e.category === activeCategory);

  const groups = groupByDate(filtered);
  const todayCount = events.filter((e) => isToday(e.eventDate)).length;
  const upcomingCount = events.filter(
    (e) => !isToday(e.eventDate) && !isTomorrow(e.eventDate),
  ).length;

  const filterItems: FilterItem[] = CATEGORIES.map((cat) => ({
    key: cat,
    label: cat,
    icon: cat !== 'All' ? CATEGORY_META[cat].icon : undefined,
    tint: cat !== 'All' ? CATEGORY_META[cat].color : undefined,
  }));

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.background }}
      edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={sc.header}>
        <TouchableOpacity style={sc.headerIcon} onPress={() => router.back()} hitSlop={hitSlop}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={sc.headerCopy}>
          <Text style={[sc.headerTitle, { color: palette.text }]}>Events</Text>
          {!loading && (
            <Text style={[sc.headerSubtitle, { color: palette.textMuted }]}>
              {todayCount > 0
                ? `${todayCount} today · ${upcomingCount} upcoming`
                : `${events.length} ${events.length === 1 ? 'event' : 'events'}${
                    upcomingCount > 0 ? ` · ${upcomingCount} upcoming` : ''
                  }`}
            </Text>
          )}
        </View>
        {canCreateEvent ? (
          <TouchableOpacity
            style={sc.headerIcon}
            onPress={() => router.push('/(app)/(admin)/compose-event' as any)}
            hitSlop={hitSlop}>
            <Ionicons name="add" size={22} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={sc.headerIcon} />
        )}
      </View>

      {loading ? (
        <View style={sc.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={palette.primary}
            />
          }>
          <FilterRow
            items={filterItems}
            activeKey={activeCategory}
            onChange={(k) => setActiveCategory(k as EventCategory)}
          />

          {groups.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No events"
              body={
                activeCategory !== 'All'
                  ? `No ${activeCategory} events scheduled right now.`
                  : 'No upcoming events scheduled.'
              }
            />
          ) : (
            <View style={sc.groups}>
              {groups.map((group) => (
                <View key={group.dateKey}>
                  <View style={sc.dateHeaderRow}>
                    {group.isToday ? (
                      <View style={[sc.todayBadge, { backgroundColor: palette.successSoft }]}>
                        <View style={[sc.todayDot, { backgroundColor: palette.success }]} />
                        <Txt preset="caption" color="success" style={sc.badgeText}>
                          Today
                        </Txt>
                      </View>
                    ) : group.isTomorrow ? (
                      <View style={[sc.tomorrowBadge, { backgroundColor: palette.cardSoft }]}>
                        <Txt preset="caption" color="textMuted" style={sc.badgeText}>
                          Tomorrow
                        </Txt>
                      </View>
                    ) : (
                      <Txt preset="label" color="textMuted">
                        {group.dateLabel}
                      </Txt>
                    )}
                    <View style={[sc.dateLine, { backgroundColor: palette.border }]} />
                  </View>
                  <View style={{ gap: spacing.sm + 2 }}>
                    {group.items.map((event) => (
                      <EventCard
                        key={event.id}
                        event={event}
                        onManage={canCreateEvent ? () => manageEvent(event) : undefined}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const sc = StyleSheet.create({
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
  groups: { paddingHorizontal: spacing.md, gap: spacing.lg },
  dateHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, marginBottom: spacing.sm + 4 },
  dateLine: { flex: 1, height: StyleSheet.hairlineWidth },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  todayDot: { width: 6, height: 6, borderRadius: 3 },
  tomorrowBadge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 4 },
  badgeText: { fontFamily: 'NunitoBold' },
});

const s = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#00000010' },
  coverImg: { width: '100%', height: '100%' },
  coverCat: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  coverCatText: { fontFamily: 'NunitoBold' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2 },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  dot: { width: 3, height: 3, borderRadius: 1.5 },
  expand: { marginTop: spacing.md - 4, gap: spacing.sm + 2 },
  tags: { flexDirection: 'row', gap: spacing.sm },
  gradePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  pillText: { fontFamily: 'NunitoBold' },
  catPill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 4 },
});
