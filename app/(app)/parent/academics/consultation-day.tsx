import React from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

const SLOTS = [
  {
    id: '1',
    teacher: 'Mr. Johnson',
    course: 'Mathematics',
    date: '2026-06-14',
    time: '9:00 AM',
    duration: '30 min',
    location: 'Room 204',
    status: 'Confirmed',
  },
  {
    id: '2',
    teacher: 'Ms. Williams',
    course: 'English Literature',
    date: '2026-06-14',
    time: '10:00 AM',
    duration: '30 min',
    location: 'Room 112',
    status: 'Confirmed',
  },
  {
    id: '3',
    teacher: 'Mr. Roberts',
    course: 'Physics',
    date: '2026-06-14',
    time: '11:30 AM',
    duration: '30 min',
    location: 'Science Lab',
    status: 'Pending',
  },
  {
    id: '4',
    teacher: 'Ms. Clarke',
    course: 'Art & Design',
    date: '2026-06-14',
    time: '2:00 PM',
    duration: '30 min',
    location: 'Art Studio',
    status: 'Confirmed',
  },
  {
    id: '5',
    teacher: 'Mr. Davis',
    course: 'Biology',
    date: '2026-06-15',
    time: '9:30 AM',
    duration: '30 min',
    location: 'Room 308',
    status: 'Confirmed',
  },
];

const STATUS_COLOR: Record<string, string> = {
  Confirmed: '#10B981',
  Pending: '#F59E0B',
  Cancelled: '#EF4444',
};

function fmtDate(d: string) {
  try {
    return new Date(d).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return d;
  }
}

function groupByDate(slots: typeof SLOTS) {
  const groups: Record<string, typeof SLOTS> = {};
  slots.forEach((s) => {
    if (!groups[s.date]) groups[s.date] = [];
    groups[s.date].push(s);
  });
  return groups;
}

export default function ConsultationDayScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const groups = groupByDate(SLOTS);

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
          <Text style={[styles.headerTitle, { color: palette.text }]}>Consultation</Text>
          <Text style={[styles.headerSub, { color: palette.textMuted }]}>
            {SLOTS.length} slots scheduled
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {Object.entries(groups).map(([date, slots]) => (
          <View key={date}>
            <View style={[styles.groupHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.groupDate, { color: palette.text }]}>{fmtDate(date)}</Text>
            </View>
            {slots.map((slot, i) => {
              const statusColor = STATUS_COLOR[slot.status] ?? '#94A3B8';
              const isLast = i === slots.length - 1;
              return (
                <View
                  key={slot.id}
                  style={[
                    styles.slotRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}>
                  <View style={styles.timeCol}>
                    <Text style={[styles.slotTime, { color: palette.text }]}>{slot.time}</Text>
                    <Text style={[styles.slotDuration, { color: palette.textMuted }]}>
                      {slot.duration}
                    </Text>
                  </View>
                  <View style={[styles.slotDivider, { backgroundColor: palette.border }]} />
                  <View style={styles.slotInfo}>
                    <View style={styles.slotTopRow}>
                      <Text style={[styles.slotTeacher, { color: palette.text }]}>
                        {slot.teacher}
                      </Text>
                      <View style={[styles.statusPill, { backgroundColor: statusColor + '18' }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>
                          {slot.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.slotCourse, { color: '#005EC4' }]}>{slot.course}</Text>
                    <View style={styles.locationRow}>
                      <Ionicons name="location-outline" size={12} color={palette.textMuted} />
                      <Text style={[styles.slotLocation, { color: palette.textMuted }]}>
                        {slot.location}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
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
  groupHeader: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupDate: { fontFamily: 'NunitoBold', fontSize: 14 },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
  },
  timeCol: { width: 70, alignItems: 'flex-end' },
  slotTime: { fontFamily: 'Cabinet-Bold', fontSize: 14, letterSpacing: -0.3 },
  slotDuration: { fontFamily: 'Nunito', fontSize: 11, marginTop: 2 },
  slotDivider: { width: StyleSheet.hairlineWidth, height: 48 },
  slotInfo: { flex: 1 },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  slotTeacher: { fontFamily: 'NunitoBold', fontSize: 14 },
  slotCourse: { fontFamily: 'NunitoSemiBold', fontSize: 12, marginBottom: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  slotLocation: { fontFamily: 'Nunito', fontSize: 12 },
  statusPill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: {
    fontFamily: 'NunitoBold',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
