import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';

const { width: SW } = Dimensions.get('window');

/* ─── Types ─────────────────────────────────────────────────── */
type EventCategory = 'All' | 'Academic' | 'Sports' | 'Cultural' | 'Admin';

type SchoolEvent = {
  id: string;
  title: string;
  description: string;
  date: string; // display label e.g. "Mon 9 Jun"
  dateISO: string; // for grouping
  time: string;
  location: string;
  category: Exclude<EventCategory, 'All'>;
  color: string;
  icon: any;
  isToday?: boolean;
  isTomorrow?: boolean;
  gradeTarget: string;
};

const CATEGORY_META: Record<Exclude<EventCategory, 'All'>, { color: string; icon: any }> = {
  Academic: { color: '#005EC4', icon: 'school-outline' },
  Sports: { color: '#10B981', icon: 'football-outline' },
  Cultural: { color: '#F59E0B', icon: 'color-palette-outline' },
  Admin: { color: '#8B5CF6', icon: 'document-text-outline' },
};

const EVENTS: SchoolEvent[] = [
  {
    id: 'e1',
    title: 'End-of-Term Exams Begin',
    description:
      'Term 2 examinations start across all grades. Students should arrive 15 min early.',
    date: 'Today',
    dateISO: '2026-06-07',
    time: '7:30 AM',
    location: 'All Classrooms',
    category: 'Academic',
    color: '#005EC4',
    icon: 'document-text-outline',
    isToday: true,
    gradeTarget: 'All Grades',
  },
  {
    id: 'e2',
    title: 'Sports Day',
    description:
      'Annual inter-house athletics competition. Parents welcome! Bring sun hats and water.',
    date: 'Tomorrow',
    dateISO: '2026-06-08',
    time: '8:00 AM – 3:00 PM',
    location: 'School Grounds',
    category: 'Sports',
    color: '#10B981',
    icon: 'trophy-outline',
    isTomorrow: true,
    gradeTarget: 'All Grades',
  },
  {
    id: 'e3',
    title: 'Parent-Teacher Conferences',
    description: "Book your 20-min slot via the Atlas app. Meet your child's class teacher.",
    date: 'Wed 10 Jun',
    dateISO: '2026-06-10',
    time: '2:00 PM – 6:00 PM',
    location: 'Block A — Classrooms',
    category: 'Admin',
    color: '#8B5CF6',
    icon: 'people-outline',
    gradeTarget: 'Grade 4 & 5',
  },
  {
    id: 'e4',
    title: 'Art & Culture Exhibition',
    description:
      'Students showcase paintings, sculptures, and performances. Refreshments provided.',
    date: 'Thu 11 Jun',
    dateISO: '2026-06-11',
    time: '4:00 PM – 7:00 PM',
    location: 'Main Hall',
    category: 'Cultural',
    color: '#F59E0B',
    icon: 'color-palette-outline',
    gradeTarget: 'All Grades',
  },
  {
    id: 'e5',
    title: 'Science Fair',
    description: 'Grade 5 & 6 project presentations. Judges from the local university will attend.',
    date: 'Fri 12 Jun',
    dateISO: '2026-06-12',
    time: '9:00 AM – 12:00 PM',
    location: 'Science Block',
    category: 'Academic',
    color: '#005EC4',
    icon: 'flask-outline',
    gradeTarget: 'Grade 5 & 6',
  },
  {
    id: 'e6',
    title: 'Junior Football League — Final',
    description: 'The school football team plays the district finals. Come support the team!',
    date: 'Sat 14 Jun',
    dateISO: '2026-06-14',
    time: '10:00 AM',
    location: 'District Stadium',
    category: 'Sports',
    color: '#10B981',
    icon: 'football-outline',
    gradeTarget: 'Grade 5 & 6',
  },
  {
    id: 'e7',
    title: 'End-of-Term Assembly & Awards',
    description:
      'Celebrate student achievements. Top performers receive awards. All families invited.',
    date: 'Fri 19 Jun',
    dateISO: '2026-06-19',
    time: '9:30 AM',
    location: 'Main Hall',
    category: 'Academic',
    color: '#005EC4',
    icon: 'ribbon-outline',
    gradeTarget: 'All Grades',
  },
  {
    id: 'e8',
    title: 'School Fees Deadline — Term 3',
    description: 'Final day to pay Term 3 fees without a late surcharge.',
    date: 'Fri 19 Jun',
    dateISO: '2026-06-19',
    time: 'All day',
    location: 'Finance Office',
    category: 'Admin',
    color: '#8B5CF6',
    icon: 'card-outline',
    gradeTarget: 'All Grades',
  },
  {
    id: 'e9',
    title: 'School Closes — Term Break',
    description: 'Last day of school for Term 2. Term 3 opens Mon 14 July.',
    date: 'Fri 20 Jun',
    dateISO: '2026-06-20',
    time: '12:00 PM',
    location: 'School Wide',
    category: 'Admin',
    color: '#8B5CF6',
    icon: 'calendar-outline',
    gradeTarget: 'All Grades',
  },
];

const CATEGORIES: EventCategory[] = ['All', 'Academic', 'Sports', 'Cultural', 'Admin'];

function groupByDate(events: SchoolEvent[]): { dateLabel: string; items: SchoolEvent[] }[] {
  const map = new Map<string, SchoolEvent[]>();
  for (const e of events) {
    if (!map.has(e.dateISO)) map.set(e.dateISO, []);
    map.get(e.dateISO)!.push(e);
  }
  return Array.from(map.entries()).map(([, items]) => ({
    dateLabel: items[0].date,
    items,
  }));
}

/* ─── Event card ─────────────────────────────────────────────── */
function EventCard({
  event,
  palette,
  isDark,
}: {
  event: SchoolEvent;
  palette: any;
  isDark: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={() => setExpanded((v) => !v)}
      style={[ec.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      {/* Left accent bar */}
      <View style={[ec.accentBar, { backgroundColor: event.color }]} />

      <View style={ec.body}>
        {/* Icon + title row */}
        <View style={ec.titleRow}>
          <View style={[ec.iconWrap, { backgroundColor: event.color + '18' }]}>
            <Ionicons name={event.icon} size={16} color={event.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[ec.title, { color: palette.text }]}>{event.title}</Text>
            <View style={ec.metaRow}>
              <Ionicons name="time-outline" size={11} color={palette.textMuted} />
              <Text style={[ec.metaTxt, { color: palette.textMuted }]}>{event.time}</Text>
              <View style={ec.dot} />
              <Ionicons name="location-outline" size={11} color={palette.textMuted} />
              <Text style={[ec.metaTxt, { color: palette.textMuted }]} numberOfLines={1}>
                {event.location}
              </Text>
            </View>
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={palette.textMuted}
          />
        </View>

        {/* Expandable description */}
        {expanded && (
          <View style={ec.expandBody}>
            <Text style={[ec.description, { color: palette.textMuted }]}>{event.description}</Text>
            <View style={ec.tagsRow}>
              <View style={[ec.gradePill, { backgroundColor: event.color + '18' }]}>
                <Ionicons name="people-outline" size={10} color={event.color} />
                <Text style={[ec.gradeTxt, { color: event.color }]}>{event.gradeTarget}</Text>
              </View>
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
  const { palette, isDark } = useTheme();
  const [activeCategory, setActiveCategory] = useState<EventCategory>('All');

  const filtered =
    activeCategory === 'All' ? EVENTS : EVENTS.filter((e) => e.category === activeCategory);

  const groups = groupByDate(filtered);
  const todayCount = EVENTS.filter((e) => e.isToday).length;
  const upcomingCount = EVENTS.filter((e) => !e.isToday && !e.isTomorrow).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[sc.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity style={[sc.backBtn]} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[sc.headerTitle, { color: palette.text }]}>Events</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero banner */}
        <LinearGradient
          colors={isDark ? ['#0f1e3a', '#0B1220'] : ['#EFF6FF', '#F8FAFC']}
          style={sc.heroBanner}>
          <View>
            <Text style={[sc.heroTitle, { color: palette.text }]}>School Calendar</Text>
            <Text style={[sc.heroSub, { color: palette.textMuted }]}>Term 2 · June 2026</Text>
          </View>
          <View style={sc.heroStats}>
            <View style={sc.heroStat}>
              <Text style={[sc.heroStatNum, { color: palette.text }]}>
                {todayCount > 0 ? todayCount : EVENTS.length}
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
                      ? meta
                        ? meta.color
                        : '#005EC4'
                      : isDark
                        ? 'rgba(255,255,255,0.07)'
                        : 'rgba(0,0,0,0.05)',
                  },
                ]}>
                {meta && (
                  <Ionicons
                    name={meta.icon}
                    size={13}
                    color={isActive ? 'white' : palette.textMuted}
                  />
                )}
                <Text style={[sc.chipTxt, { color: isActive ? 'white' : palette.textMuted }]}>
                  {cat}
                </Text>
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
              No {activeCategory} events scheduled right now.
            </Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16, gap: 24 }}>
            {groups.map((group) => (
              <View key={group.dateLabel}>
                {/* Date header */}
                <View style={sc.dateHeaderRow}>
                  {group.items[0].isToday ? (
                    <View style={sc.todayBadge}>
                      <View style={sc.todayDot} />
                      <Text style={sc.todayTxt}>Today</Text>
                    </View>
                  ) : group.items[0].isTomorrow ? (
                    <View
                      style={[
                        sc.tomorrowBadge,
                        { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' },
                      ]}>
                      <Text style={[sc.tomorrowTxt, { color: palette.textMuted }]}>Tomorrow</Text>
                    </View>
                  ) : (
                    <Text style={[sc.dateHeader, { color: palette.textMuted }]}>
                      {group.dateLabel}
                    </Text>
                  )}
                  <View style={[sc.dateLine, { backgroundColor: palette.border }]} />
                </View>

                {/* Cards */}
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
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
  heroTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, fontFamily: 'Cabinet' },
  heroSub: { fontSize: 13, marginTop: 3 },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontWeight: '800', fontFamily: 'Cabinet' },
  heroStatLabel: { fontSize: 11, marginTop: 1 },
  heroStatDivider: { width: 1, height: 28 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipTxt: { fontSize: 13, fontWeight: '700' },
  dateHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dateHeader: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  dateLine: { flex: 1, height: StyleSheet.hairlineWidth },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  todayTxt: { fontSize: 12, fontWeight: '700', color: '#059669' },
  tomorrowBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tomorrowTxt: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 72, gap: 10 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19 },
});

const ec = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    minHeight: 64,
  },
  accentBar: { width: 4 },
  body: { flex: 1, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: { fontSize: 14, fontWeight: '700', lineHeight: 20, flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, flexWrap: 'wrap' },
  metaTxt: { fontSize: 11, fontWeight: '500' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#CBD5E1' },
  expandBody: { marginTop: 12, gap: 10 },
  description: { fontSize: 13, lineHeight: 19 },
  tagsRow: { flexDirection: 'row', gap: 8 },
  gradePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  gradeTxt: { fontSize: 11, fontWeight: '700' },
  categoryPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  categoryTxt: { fontSize: 11, fontWeight: '600' },
});
