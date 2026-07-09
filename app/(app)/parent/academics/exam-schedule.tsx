import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { format, parseISO } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/context/ThemeContext';
import { useParentChildren } from '@/hooks/useParentChildren';
import { academicsService } from '@/api/services/academics.service';

type ItemType = 'Summative' | 'Formative' | 'Homework';

const TYPE_META: Record<ItemType, { color: string; icon: string }> = {
  Summative: { color: '#EF4444', icon: 'document-text-outline' },
  Formative: { color: '#F59E0B', icon: 'clipboard-outline' },
  Homework: { color: '#3B82F6', icon: 'book-outline' },
};

const FILTERS: Array<'All' | ItemType> = ['All', 'Summative', 'Formative', 'Homework'];

// Exams are always Summative. Assignments carry their own AssignmentType;
// HOMEWORK maps to Homework, everything else (CLASSWORK/QUIZ/TEST/PROJECT)
// is a Formative (continuous) assessment, and an assignment explicitly
// typed EXAM is treated as Summative.
function classifyAssignment(assignmentType: string | undefined): ItemType {
  const t = (assignmentType || 'HOMEWORK').toUpperCase();
  if (t === 'EXAM') return 'Summative';
  if (t === 'HOMEWORK') return 'Homework';
  return 'Formative';
}

type ScheduleItem = {
  id: string;
  type: ItemType;
  subject: string;
  title: string;
  date: string;
};

/* ─── Date helpers ───────────────────────────────────────────── */
function formatDisplayDate(iso: string): string {
  const date = parseISO(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return format(date, 'EEE, MMM d');
}
function isToday(iso: string) {
  return parseISO(iso).toDateString() === new Date().toDateString();
}
function isTomorrow(iso: string) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return parseISO(iso).toDateString() === tomorrow.toDateString();
}
function groupByDate(items: ScheduleItem[]) {
  const map = new Map<string, ScheduleItem[]>();
  for (const item of items) {
    const key = item.date.slice(0, 10);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(item);
  }
  return Array.from(map.entries()).map(([dateKey, groupItems]) => ({
    dateKey,
    dateLabel: formatDisplayDate(groupItems[0].date),
    isToday: isToday(groupItems[0].date),
    isTomorrow: isTomorrow(groupItems[0].date),
    items: groupItems,
  }));
}

/* ─── Item card ──────────────────────────────────────────────── */
function ScheduleCard({ item, palette }: { item: ScheduleItem; palette: any }) {
  const meta = TYPE_META[item.type];
  return (
    <View style={[ic.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={[ic.accentBar, { backgroundColor: meta.color }]} />
      <View style={ic.body}>
        <View style={[ic.iconWrap, { backgroundColor: meta.color + '18' }]}>
          <Ionicons name={meta.icon as any} size={16} color={meta.color} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={[ic.typePill, { backgroundColor: meta.color + '18', alignSelf: 'flex-start' }]}>
            <Text style={[ic.typeTxt, { color: meta.color }]}>{item.type}</Text>
          </View>
          <Text style={[ic.title, { color: palette.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={[ic.subject, { color: palette.textMuted }]}>{item.subject}</Text>
        </View>
      </View>
    </View>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
export default function ScheduleScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { data: children = [] } = useParentChildren();
  const child = children.find((c) => c.id === studentId) ?? children[0] ?? null;
  const [filter, setFilter] = useState<'All' | ItemType>('All');

  const { data: examData, isLoading: examsLoading } = useQuery({
    queryKey: ['parent', 'academics', 'exam-schedule', child?.id],
    queryFn: () => academicsService.getExamSchedule({ studentId: child!.id, limit: 50 }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const { data: assignmentData, isLoading: assignmentsLoading } = useQuery({
    queryKey: ['parent', 'academics', 'schedule-assignments', child?.id],
    queryFn: () => academicsService.getAssignments({ studentId: child!.id, limit: 50 }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const isLoading = examsLoading || assignmentsLoading;

  const allItems: ScheduleItem[] = useMemo(() => {
    const subjectName = (subject: unknown) =>
      String(
        (typeof subject === 'object' && subject !== null
          ? (subject as { name?: string }).name
          : subject) ?? 'General',
      );

    const exams = (examData ?? []).map((item): ScheduleItem => {
      const title = String(item.title ?? item.name ?? 'Exam');
      return {
        id: `exam-${item.id ?? item.examDate ?? item.date ?? 'item'}`,
        type: 'Summative',
        subject: subjectName(item.subject),
        title,
        date: String(item.examDate ?? item.date ?? ''),
      };
    });
    const assignments = (assignmentData ?? []).map((item): ScheduleItem => {
      const title = String(item.title ?? item.name ?? 'Assignment');
      return {
        id: `asgn-${item.id ?? item.dueDate ?? item.date ?? 'item'}`,
        type: classifyAssignment((item as { type?: string }).type),
        subject: subjectName(item.subject),
        title,
        date: String(item.dueDate ?? item.date ?? ''),
      };
    });

    return [...exams, ...assignments]
      .filter((i) => !!i.date)
      .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
  }, [examData, assignmentData]);

  const filtered = filter === 'All' ? allItems : allItems.filter((i) => i.type === filter);
  const groups = groupByDate(filtered);
  const todayCount = allItems.filter((i) => isToday(i.date)).length;
  const upcomingCount = allItems.filter(
    (i) => !isToday(i.date) && parseISO(i.date).getTime() >= Date.now(),
  ).length;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View
        style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Schedule</Text>
          {child && children.length > 1 && (
            <Text style={[styles.headerSub, { color: palette.textMuted }]}>
              Viewing {child.firstName || child.fullName}
            </Text>
          )}
        </View>
        <View style={{ width: 36 }} />
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {/* Hero banner */}
          <LinearGradient
            colors={isDark ? ['#0f1e3a', '#0B1220'] : ['#EFF6FF', '#F8FAFC']}
            style={styles.heroBanner}>
            <View>
              <Text style={[styles.heroTitle, { color: palette.text }]}>Academic Calendar</Text>
              <Text style={[styles.heroSub, { color: palette.textMuted }]}>
                {format(new Date(), 'MMMM yyyy')}
              </Text>
            </View>
            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>
                  {todayCount > 0 ? todayCount : allItems.length}
                </Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>
                  {todayCount > 0 ? 'Today' : 'Total'}
                </Text>
              </View>
              <View style={[styles.heroStatDivider, { backgroundColor: palette.border }]} />
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>{upcomingCount}</Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>Upcoming</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Filter chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            {FILTERS.map((f) => {
              const isActive = f === filter;
              const meta = f !== 'All' ? TYPE_META[f] : null;
              return (
                <TouchableOpacity
                  key={f}
                  activeOpacity={0.78}
                  onPress={() => setFilter(f)}
                  style={[
                    styles.chip,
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
                      name={meta.icon as any}
                      size={13}
                      color={isActive ? 'white' : palette.textMuted}
                    />
                  )}
                  <Text style={[styles.chipTxt, { color: isActive ? 'white' : palette.textMuted }]}>
                    {f}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Groups */}
          {groups.length === 0 ? (
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
                <Ionicons name="calendar-outline" size={28} color={palette.textMuted} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No items</Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                {filter !== 'All'
                  ? `No ${filter.toLowerCase()} items scheduled.`
                  : 'Nothing on the schedule yet.'}
              </Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, gap: 24 }}>
              {groups.map((group) => (
                <View key={group.dateKey}>
                  <View style={styles.dateHeaderRow}>
                    {group.isToday ? (
                      <View style={styles.todayBadge}>
                        <View style={styles.todayDot} />
                        <Text style={styles.todayTxt}>Today</Text>
                      </View>
                    ) : group.isTomorrow ? (
                      <View
                        style={[
                          styles.tomorrowBadge,
                          { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' },
                        ]}>
                        <Text style={[styles.tomorrowTxt, { color: palette.textMuted }]}>
                          Tomorrow
                        </Text>
                      </View>
                    ) : (
                      <Text style={[styles.dateHeader, { color: palette.textMuted }]}>
                        {group.dateLabel}
                      </Text>
                    )}
                    <View style={[styles.dateLine, { backgroundColor: palette.border }]} />
                  </View>
                  <View style={{ gap: 10 }}>
                    {group.items.map((item) => (
                      <ScheduleCard key={item.id} item={item} palette={palette} />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

/* ─── Styles ─────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 22, letterSpacing: -0.3 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 20,
  },
  heroTitle: { fontSize: 18, fontFamily: 'Cabinet-Bold', letterSpacing: -0.3 },
  heroSub: { fontSize: 13, marginTop: 3, fontFamily: 'Nunito' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontFamily: 'Cabinet-Black', letterSpacing: -0.5 },
  heroStatLabel: { fontSize: 11, marginTop: 1, fontFamily: 'Nunito' },
  heroStatDivider: { width: 1, height: 28 },

  chipRow: { paddingHorizontal: 16, gap: 8, paddingVertical: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipTxt: { fontSize: 13, fontFamily: 'NunitoBold' },

  dateHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dateHeader: {
    fontSize: 12,
    fontFamily: 'NunitoBold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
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
  todayTxt: { fontSize: 12, fontFamily: 'NunitoBold', color: '#059669' },
  tomorrowBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tomorrowTxt: { fontSize: 12, fontFamily: 'NunitoBold' },

  empty: { alignItems: 'center', paddingTop: 72, gap: 10 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontFamily: 'NunitoBold' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19, fontFamily: 'Nunito' },
});

const ic = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    minHeight: 64,
  },
  accentBar: { width: 4 },
  body: { flex: 1, flexDirection: 'row', padding: 14, gap: 10 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  typePill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 4 },
  typeTxt: { fontSize: 10, fontFamily: 'NunitoBold', letterSpacing: 0.3 },
  title: { fontSize: 14, fontFamily: 'NunitoBold', lineHeight: 20 },
  subject: { fontSize: 12, fontFamily: 'Nunito', marginTop: 2 },
});
