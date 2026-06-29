import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';

const ASSIGNMENTS = [
  {
    id: '1',
    type: 'Homework',
    subject: 'Mathematics',
    title: 'Algebra Practice Set 4',
    dueDate: '2026-06-08',
    priority: 'High',
    done: false,
  },
  {
    id: '2',
    type: 'Quiz',
    subject: 'Biology',
    title: 'Chapter 8 Quiz Preparation',
    dueDate: '2026-06-10',
    priority: 'High',
    done: false,
  },
  {
    id: '3',
    type: 'Homework',
    subject: 'English Literature',
    title: 'Read Act III — Macbeth',
    dueDate: '2026-06-11',
    priority: 'Medium',
    done: false,
  },
  {
    id: '4',
    type: 'Exam Prep',
    subject: 'Chemistry',
    title: 'Organic Chemistry Review',
    dueDate: '2026-06-13',
    priority: 'High',
    done: false,
  },
  {
    id: '5',
    type: 'Homework',
    subject: 'History',
    title: 'Timeline: French Revolution',
    dueDate: '2026-06-14',
    priority: 'Medium',
    done: false,
  },
  {
    id: '6',
    type: 'Quiz',
    subject: 'ICT',
    title: 'SQL Queries Mini Test',
    dueDate: '2026-06-16',
    priority: 'Medium',
    done: false,
  },
  {
    id: '7',
    type: 'Exam Prep',
    subject: 'Physics',
    title: 'Mechanics Formula Review',
    dueDate: '2026-06-18',
    priority: 'High',
    done: false,
  },
  {
    id: '8',
    type: 'Homework',
    subject: 'Art & Design',
    title: 'Sketch Portfolio Draft',
    dueDate: '2026-06-20',
    priority: 'Low',
    done: true,
  },
  {
    id: '9',
    type: 'Homework',
    subject: 'Music',
    title: 'Theory Worksheet — Harmony',
    dueDate: '2026-06-22',
    priority: 'Low',
    done: false,
  },
  {
    id: '10',
    type: 'Exam Prep',
    subject: 'Mathematics',
    title: 'Statistics Past Papers',
    dueDate: '2026-07-02',
    priority: 'High',
    done: false,
  },
];

const TYPE_ICON: Record<string, any> = {
  Homework: 'pencil-outline',
  Quiz: 'help-circle-outline',
  'Exam Prep': 'document-text-outline',
};

const TYPE_COLOR: Record<string, string> = {
  Homework: '#3B82F6',
  Quiz: '#F59E0B',
  'Exam Prep': '#EF4444',
};

const PRIORITY_COLOR: Record<string, string> = {
  High: '#EF4444',
  Medium: '#F59E0B',
  Low: '#10B981',
};

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = parseISO(dateStr);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

export default function AssignmentsScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'All' | 'Homework' | 'Quiz' | 'Exam Prep'>('All');
  const filters = ['All', 'Homework', 'Quiz', 'Exam Prep'] as const;

  const displayed = useMemo(
    () =>
      ASSIGNMENTS.filter((a) => filter === 'All' || a.type === filter).sort(
        (a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime()
      ),
    [filter]
  );

  const pending = displayed.filter((a) => !a.done).length;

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
          <Text style={[styles.headerTitle, { color: palette.text }]}>Assignments</Text>
          <Text style={[styles.headerSub, { color: palette.textMuted }]}>
            {pending} pending · {displayed.length} total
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
          const icon = TYPE_ICON[item.type] ?? 'document-outline';
          const days = daysUntil(item.dueDate);
          const overdue = days < 0 && !item.done;
          const urgent = days >= 0 && days <= 2 && !item.done;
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
                item.done && { opacity: 0.45 },
              ]}>
              <View style={[styles.iconBox, { backgroundColor: color + '18' }]}>
                <Ionicons name={icon} size={18} color={color} />
              </View>
              <View style={styles.content}>
                <View style={styles.topRow}>
                  <View style={[styles.typePill, { backgroundColor: color + '18' }]}>
                    <Text style={[styles.typeText, { color }]}>{item.type}</Text>
                  </View>
                  <View
                    style={[styles.priorityDot, { backgroundColor: PRIORITY_COLOR[item.priority] }]}
                  />
                </View>
                <Text
                  style={[
                    styles.title,
                    {
                      color: palette.text,
                      textDecorationLine: item.done ? 'line-through' : 'none',
                    },
                  ]}>
                  {item.title}
                </Text>
                <Text style={[styles.subject, { color: palette.textMuted }]}>{item.subject}</Text>
              </View>
              <View style={styles.dueCol}>
                <Text
                  style={[
                    styles.dueDay,
                    { color: overdue ? '#EF4444' : urgent ? '#F59E0B' : palette.textMuted },
                  ]}>
                  {format(parseISO(item.dueDate), 'd')}
                </Text>
                <Text style={[styles.dueMonth, { color: overdue ? '#EF4444' : palette.textMuted }]}>
                  {format(parseISO(item.dueDate), 'MMM')}
                </Text>
                {(overdue || urgent) && (
                  <Text style={[styles.dueUrgent, { color: overdue ? '#EF4444' : '#F59E0B' }]}>
                    {overdue ? 'Overdue' : 'Soon'}
                  </Text>
                )}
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
    paddingVertical: 7,
    width: 'auto',
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: 'NunitoSemiBold', fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  content: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  typePill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  typeText: { fontFamily: 'NunitoBold', fontSize: 10, letterSpacing: 0.3 },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  title: { fontFamily: 'NunitoBold', fontSize: 14, lineHeight: 20 },
  subject: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  dueCol: { alignItems: 'center', width: 44 },
  dueDay: { fontFamily: 'Cabinet-Black', fontSize: 22, letterSpacing: -0.5, lineHeight: 24 },
  dueMonth: { fontFamily: 'NunitoBold', fontSize: 9, letterSpacing: 0.3 },
  dueUrgent: { fontFamily: 'NunitoBold', fontSize: 9, marginTop: 2, letterSpacing: 0.2 },
});
