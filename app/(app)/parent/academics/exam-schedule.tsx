import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';

const SCHEDULE_ITEMS = [
  { id: '1', type: 'Exam', subject: 'Mathematics', title: 'End of Term Exam', date: '2026-06-12' },
  {
    id: '2',
    type: 'Assignment',
    subject: 'English Literature',
    title: 'Essay: Shakespearean Tragedy',
    date: '2026-06-14',
  },
  {
    id: '3',
    type: 'Quiz',
    subject: 'Biology',
    title: 'Chapter 8 Quiz — Cell Division',
    date: '2026-06-16',
  },
  {
    id: '4',
    type: 'Exam',
    subject: 'Chemistry',
    title: 'Organic Chemistry Paper',
    date: '2026-06-18',
  },
  {
    id: '5',
    type: 'Assignment',
    subject: 'History',
    title: 'Research Paper: World War II',
    date: '2026-06-20',
  },
  {
    id: '6',
    type: 'Exam',
    subject: 'Physics',
    title: 'Mechanics & Waves Assessment',
    date: '2026-06-23',
  },
  { id: '7', type: 'Quiz', subject: 'ICT', title: 'Database Design Quiz', date: '2026-06-25' },
  {
    id: '8',
    type: 'Assignment',
    subject: 'Art & Design',
    title: 'Portfolio Submission',
    date: '2026-06-28',
  },
  {
    id: '9',
    type: 'Exam',
    subject: 'English Language',
    title: 'Reading Comprehension Final',
    date: '2026-07-02',
  },
  {
    id: '10',
    type: 'Exam',
    subject: 'Mathematics',
    title: 'Algebra & Statistics Exam',
    date: '2026-07-05',
  },
];

const TYPE_COLOR: Record<string, string> = {
  Exam: '#EF4444',
  Assignment: '#3B82F6',
  Quiz: '#F59E0B',
};

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = parseISO(dateStr);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

export default function ScheduleScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'All' | 'Exam' | 'Assignment' | 'Quiz'>('All');
  const filters = ['All', 'Exam', 'Assignment', 'Quiz'] as const;

  const displayed = useMemo(
    () =>
      SCHEDULE_ITEMS.filter((i) => filter === 'All' || i.type === filter).sort(
        (a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime()
      ),
    [filter]
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View
        style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Schedule</Text>
          <Text style={[styles.headerSub, { color: palette.textMuted }]}>
            {displayed.length} upcoming events
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.filterRow}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filterPill,
              {
                backgroundColor: filter === f ? '#005EC4' : 'transparent',
                borderColor: filter === f ? '#005EC4' : palette.text + '40',
              },
            ]}
            onPress={() => setFilter(f)}
            activeOpacity={0.75}>
            <Text style={[styles.filterText, { color: filter === f ? 'white' : palette.text }]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {displayed.map((item, i) => {
          const color = TYPE_COLOR[item.type] ?? '#94A3B8';
          const days = daysUntil(item.date);
          const urgent = days >= 0 && days <= 3;
          const isLast = i === displayed.length - 1;
          return (
            <View
              key={item.id}
              style={[
                styles.row,
                !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: palette.border,
                },
              ]}>
              <View style={styles.dateCol}>
                <Text style={[styles.dateMonth, { color: palette.textMuted }]}>
                  {format(parseISO(item.date), 'MMM').toUpperCase()}
                </Text>
                <Text style={[styles.dateDay, { color: urgent ? color : palette.text }]}>
                  {format(parseISO(item.date), 'd')}
                </Text>
                <Text style={[styles.dateWeekday, { color: palette.textMuted }]}>
                  {format(parseISO(item.date), 'EEE')}
                </Text>
              </View>
              <View style={[styles.accentBar, { backgroundColor: color }]} />
              <View style={styles.content}>
                <View style={styles.contentTop}>
                  <View style={[styles.typePill, { backgroundColor: color + '18' }]}>
                    <Text style={[styles.typeText, { color }]}>{item.type}</Text>
                  </View>
                  <Text style={[styles.urgency, { color: urgent ? color : palette.textMuted }]}>
                    {days < 0
                      ? 'Past'
                      : days === 0
                        ? 'Today'
                        : days === 1
                          ? 'Tomorrow'
                          : `In ${days}d`}
                  </Text>
                </View>
                <Text style={[styles.itemTitle, { color: palette.text }]}>{item.title}</Text>
                <Text style={[styles.itemSubject, { color: palette.textMuted }]}>
                  {item.subject}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 22, letterSpacing: -0.3 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  filterRow: { paddingHorizontal: 20, paddingVertical: 14, gap: 8, flexDirection: 'row' },
  filterPill: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 5,
    width: 'auto',
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: 'NunitoSemiBold', fontSize: 13 },
  row: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'stretch',
    position: 'relative',
  },
  dateCol: { width: 42, alignItems: 'center', marginRight: 14 },
  dateMonth: { fontFamily: 'NunitoBold', fontSize: 9, letterSpacing: 0.5 },
  dateDay: { fontFamily: 'Cabinet-Black', fontSize: 26, letterSpacing: -0.5, lineHeight: 28 },
  dateWeekday: { fontFamily: 'Nunito', fontSize: 9, marginTop: 1 },
  accentBar: { width: 3, borderRadius: 2, marginRight: 14, minHeight: 56 },
  content: { flex: 1 },
  contentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  typePill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  typeText: { fontFamily: 'NunitoBold', fontSize: 10, letterSpacing: 0.3 },
  urgency: { fontFamily: 'NunitoBold', fontSize: 11 },
  itemTitle: { fontFamily: 'NunitoBold', fontSize: 14, lineHeight: 20 },
  itemSubject: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
});
