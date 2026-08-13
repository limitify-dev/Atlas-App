import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { eventsService, type SchoolEventApi } from '@/api/services/events.service';

/* ─── Types ─────────────────────────────────────────────────── */
type EventCategory = 'All' | 'Academic' | 'Sports' | 'Cultural' | 'Admin';

const CATEGORY_META: Record<Exclude<EventCategory, 'All'>, { color: string; icon: string }> = {
  Academic: { color: '#005EC4', icon: 'school-outline' },
  Sports: { color: '#10B981', icon: 'football-outline' },
  Cultural: { color: '#F59E0B', icon: 'color-palette-outline' },
  Admin: { color: '#8B5CF6', icon: 'document-text-outline' },
};

const CATEGORIES: EventCategory[] = ['All', 'Academic', 'Sports', 'Cultural', 'Admin'];

function formatDisplayDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const todayStr = now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toDateString();
  if (date.toDateString() === todayStr) return 'Today';
  if (date.toDateString() === tomorrowStr) return 'Tomorrow';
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
function EventCard({ event, palette, isDark }: { event: SchoolEventApi; palette: any; isDark: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const cat = event.category as Exclude<EventCategory, 'All'>;
  const meta = CATEGORY_META[cat] ?? CATEGORY_META.Academic;

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={() => setExpanded((v) => !v)}
      style={[ec.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={[ec.accentBar, { backgroundColor: meta.color }]} />
      <View style={ec.body}>
        <View style={ec.titleRow}>
          <View style={[ec.iconWrap, { backgroundColor: meta.color + '18' }]}>
            <Ionicons name={meta.icon as any} size={16} color={meta.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[ec.title, { color: palette.text }]}>{event.title}</Text>
            <View style={ec.metaRow}>
              <Ionicons name="time-outline" size={11} color={palette.textMuted} />
              <Text style={[ec.metaTxt, { color: palette.textMuted }]}>
                {event.time ?? new Date(event.eventDate).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </Text>
              {!!event.location && (
                <>
                  <View style={ec.dot} />
                  <Ionicons name="location-outline" size={11} color={palette.textMuted} />
                  <Text style={[ec.metaTxt, { color: palette.textMuted }]} numberOfLines={1}>
                    {event.location}
                  </Text>
                </>
              )}
            </View>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={palette.textMuted} />
        </View>

        {expanded && (
          <View style={ec.expandBody}>
            {!!event.description && (
              <Text style={[ec.description, { color: palette.textMuted }]}>{event.description}</Text>
            )}
            <View style={ec.tagsRow}>
              {!!event.gradeTarget && (
                <View style={[ec.gradePill, { backgroundColor: meta.color + '18' }]}>
                  <Ionicons name="people-outline" size={10} color={meta.color} />
                  <Text style={[ec.gradeTxt, { color: meta.color }]}>{event.gradeTarget}</Text>
                </View>
              )}
              <View style={[ec.categoryPill, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
                <Text style={[ec.categoryTxt, { color: palette.textMuted }]}>{event.category}</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
export default function EventsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { palette, isDark } = useTheme();
  const canCreateEvent = session?.user?.role === 'ADMIN';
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

  useEffect(() => { load(); }, [load]);

  const filtered =
    activeCategory === 'All'
      ? events
      : events.filter((e) => e.category === activeCategory);

  const groups = groupByDate(filtered);
  const todayCount = events.filter((e) => isToday(e.eventDate)).length;
  const upcomingCount = events.filter((e) => !isToday(e.eventDate) && !isTomorrow(e.eventDate)).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={[sc.header]}>
        <TouchableOpacity style={sc.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[sc.headerTitle, { color: palette.text }]}>Events</Text>
        {canCreateEvent ? (
          <TouchableOpacity style={sc.backBtn} onPress={() => router.push('/(app)/(admin)/compose-event' as any)}>
            <Ionicons name="add-circle-outline" size={22} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor="#005EC4"
            />
          }>
          {/* Hero banner */}
          <LinearGradient
            colors={isDark ? ['#0f1e3a', '#0B1220'] : ['#EFF6FF', '#F8FAFC']}
            style={sc.heroBanner}>
            <View>
              <Text style={[sc.heroTitle, { color: palette.text }]}>School Calendar</Text>
              <Text style={[sc.heroSub, { color: palette.textMuted }]}>
                {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </Text>
            </View>
            <View style={sc.heroStats}>
              <View style={sc.heroStat}>
                <Text style={[sc.heroStatNum, { color: palette.text }]}>
                  {todayCount > 0 ? todayCount : events.length}
                </Text>
                <Text style={[sc.heroStatLabel, { color: palette.textMuted }]}>
                  {todayCount > 0 ? 'Today' : 'Events'}
                </Text>
              </View>
              <View style={[sc.heroStatDivider, { backgroundColor: palette.border }]} />
              <View style={sc.heroStat}>
                <Text style={[sc.heroStatNum, { color: palette.text }]}>{upcomingCount}</Text>
                <Text style={[sc.heroStatLabel, { color: palette.textMuted }]}>Upcoming</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Category chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 16 }}>
            {CATEGORIES.map((cat) => {
              const isActive = cat === activeCategory;
              const meta = cat !== 'All' ? CATEGORY_META[cat] : null;
              return (
                <TouchableOpacity
                  key={cat}
                  activeOpacity={0.78}
                  onPress={() => setActiveCategory(cat)}
                  style={[
                    sc.chip,
                    {
                      backgroundColor: isActive
                        ? meta ? meta.color : '#005EC4'
                        : isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
                    },
                  ]}>
                  {meta && (
                    <Ionicons name={meta.icon as any} size={13} color={isActive ? 'white' : palette.textMuted} />
                  )}
                  <Text style={[sc.chipTxt, { color: isActive ? 'white' : palette.textMuted }]}>{cat}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Event groups */}
          {groups.length === 0 ? (
            <View style={sc.empty}>
              <View style={[sc.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
                <Ionicons name="calendar-outline" size={28} color={palette.textMuted} />
              </View>
              <Text style={[sc.emptyTitle, { color: palette.text }]}>No events</Text>
              <Text style={[sc.emptySub, { color: palette.textMuted }]}>
                {activeCategory !== 'All'
                  ? `No ${activeCategory} events scheduled right now.`
                  : 'No upcoming events scheduled.'}
              </Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, gap: 24 }}>
              {groups.map((group) => (
                <View key={group.dateKey}>
                  <View style={sc.dateHeaderRow}>
                    {group.isToday ? (
                      <View style={sc.todayBadge}>
                        <View style={sc.todayDot} />
                        <Text style={sc.todayTxt}>Today</Text>
                      </View>
                    ) : group.isTomorrow ? (
                      <View style={[sc.tomorrowBadge, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
                        <Text style={[sc.tomorrowTxt, { color: palette.textMuted }]}>Tomorrow</Text>
                      </View>
                    ) : (
                      <Text style={[sc.dateHeader, { color: palette.textMuted }]}>{group.dateLabel}</Text>
                    )}
                    <View style={[sc.dateLine, { backgroundColor: palette.border }]} />
                  </View>
                  <View style={{ gap: 10 }}>
                    {group.items.map((event) => (
                      <EventCard key={event.id} event={event} palette={palette} isDark={isDark} />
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

/* ─── Styles ─────────────────────────────────────────────────── */
const sc = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  headerTitle: { fontSize: 24, letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  backBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  heroBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginHorizontal: 16, marginTop: 16, borderRadius: 20, padding: 20,
  },
  heroTitle: { fontSize: 20, letterSpacing: -0.4, fontFamily: 'Cabinet-ExtraBold' },
  heroSub: { fontSize: 13, marginTop: 3 },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontFamily: 'Cabinet-ExtraBold' },
  heroStatLabel: { fontSize: 11, marginTop: 1 },
  heroStatDivider: { width: 1, height: 28 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipTxt: { fontSize: 13, fontWeight: '700' },
  dateHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dateHeader: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  dateLine: { flex: 1, height: StyleSheet.hairlineWidth },
  todayBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#ECFDF5', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  todayTxt: { fontSize: 12, fontWeight: '700', color: '#059669' },
  tomorrowBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tomorrowTxt: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 72, gap: 10 },
  emptyIcon: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19 },
});

const ec = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, flexDirection: 'row', overflow: 'hidden', minHeight: 64 },
  accentBar: { width: 4 },
  body: { flex: 1, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  title: { fontSize: 14, fontWeight: '700', lineHeight: 20, flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, flexWrap: 'wrap' },
  metaTxt: { fontSize: 11, fontWeight: '500' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#CBD5E1' },
  expandBody: { marginTop: 12, gap: 10 },
  description: { fontSize: 13, lineHeight: 19 },
  tagsRow: { flexDirection: 'row', gap: 8 },
  gradePill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  gradeTxt: { fontSize: 11, fontWeight: '700' },
  categoryPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  categoryTxt: { fontSize: 11, fontWeight: '600' },
});
