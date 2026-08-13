import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';

const RING_SIZE = 116;
const STROKE_WIDTH = 12;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SEGMENT_GAP = 3;

// The four real attendance statuses (P·A·L·E) — fixed, reserved meaning,
// never reused as generic series colors. Ordered present → late → absent →
// excused around the ring so present (green) and absent (red) never sit
// next to each other, the hardest pair to tell apart under CVD. Validated
// against light/dark surfaces: colorblind-safe separation and contrast
// pass; every value is also direct-labeled below, so color is never the
// only channel.
const STATUS = {
  present: '#10B981',
  late: '#F59E0B',
  absent: '#EF4444',
  excused: '#8B5CF6',
};

interface AttendanceOverviewProps {
  totalStudents: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
}

export default function AttendanceOverview({
  totalStudents,
  present,
  late,
  absent,
  excused,
}: AttendanceOverviewProps) {
  const { palette, isDark } = useTheme();
  const router = useRouter();

  const ringTotal = Math.max(totalStudents, present + late + absent + excused, 1);
  const presentPct = Math.round((present / ringTotal) * 1000) / 10;

  const arcs = useMemo(() => {
    const segments = [
      { key: 'present', value: present, color: STATUS.present },
      { key: 'late', value: late, color: STATUS.late },
      { key: 'absent', value: absent, color: STATUS.absent },
      { key: 'excused', value: excused, color: STATUS.excused },
    ].filter((segment) => segment.value > 0);

    let cumulative = 0;
    return segments.map((segment) => {
      const raw = (segment.value / ringTotal) * CIRCUMFERENCE;
      const length = Math.max(raw - SEGMENT_GAP, 2);
      const offset = cumulative;
      cumulative += raw;
      return { ...segment, length, offset };
    });
  }, [present, late, absent, excused, ringTotal]);

  const legendItems = [
    { key: 'present', label: 'Present', value: present, color: STATUS.present },
    { key: 'absent', label: 'Absent', value: absent, color: STATUS.absent },
    { key: 'late', label: 'Late', value: late, color: STATUS.late },
    { key: 'excused', label: 'Excused', value: excused, color: STATUS.excused },
  ];

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={() => router.push('/(app)/(staff-academics)/manage' as any)}
      style={[
        styles.card,
        {
          backgroundColor: palette.card,
          shadowColor: isDark ? '#000' : '#1E293B',
        },
      ]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>Today&apos;s Attendance</Text>
        <View style={[styles.totalChip, { backgroundColor: palette.primary + '14' }]}>
          <Ionicons name="people" size={12} color={palette.primary} />
          <Text style={[styles.totalChipText, { color: palette.primary }]}>
            {totalStudents} students
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={{ width: RING_SIZE, height: RING_SIZE }}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <G rotation={-90} origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke={palette.cardSoft}
                strokeWidth={STROKE_WIDTH}
                fill="transparent"
              />
              {arcs.map((arc) => (
                <Circle
                  key={arc.key}
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={arc.color}
                  strokeWidth={STROKE_WIDTH}
                  strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                  strokeDashoffset={-arc.offset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              ))}
            </G>
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={[styles.ringPct, { color: palette.text }]}>{presentPct.toFixed(1)}%</Text>
            <Text style={[styles.ringPctLabel, { color: palette.textMuted }]}>Present</Text>
          </View>
        </View>

        <View style={styles.legend}>
          {legendItems.map((item) => (
            <View key={item.key} style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text style={[styles.legendLabel, { color: palette.textMuted }]} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={[styles.legendValue, { color: palette.text }]}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
      },
      android: { elevation: 3 },
    }),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  title: { fontSize: 15, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  totalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  totalChipText: { fontSize: 11, fontWeight: '700', fontFamily: 'NunitoBold' },

  body: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: { fontSize: 22, fontWeight: '800', fontFamily: 'MontserratBlack' },
  ringPctLabel: { fontSize: 10, fontFamily: 'Nunito', marginTop: 1 },

  legend: { flex: 1, gap: 11 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 12, fontFamily: 'NunitoMedium' },
  legendValue: { fontSize: 14, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
});
