import React, { useMemo } from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/context/ThemeContext';
import { useParentChildren } from '@/hooks/useParentChildren';
import { academicsService } from '@/api/services/academics.service';

const STATUS_COLOR: Record<string, string> = {
  Confirmed: '#10B981',
  Scheduled: '#3B82F6',
  Pending: '#F59E0B',
  Cancelled: '#EF4444',
};

type Slot = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  teacherName: string;
  subject: string;
  location: string;
  status: string;
};

/** "HH:mm" pair → human duration like "30 min" */
function slotDuration(startTime: string, endTime: string): string {
  const parse = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };
  const start = parse(startTime);
  const end = parse(endTime);
  if (start == null || end == null || end <= start) return '';
  return `${end - start} min`;
}

/** Combine a "YYYY-MM-DD"-ish date with an "HH:mm" time into a real Date. */
function slotDateTime(date: string, time: string): Date | null {
  const [h, m] = (time || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(h, m, 0, 0);
  return d;
}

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

function groupByDate(slots: Slot[]) {
  const groups: Record<string, Slot[]> = {};
  slots.forEach((s) => {
    if (!groups[s.date]) groups[s.date] = [];
    groups[s.date].push(s);
  });
  return groups;
}

/* ─── Timeline row ───────────────────────────────────────────── */
function TimelineRow({
  slot,
  isFirst,
  isLast,
  now,
  palette,
  isDark,
}: {
  slot: Slot;
  isFirst: boolean;
  isLast: boolean;
  now: Date;
  palette: any;
  isDark: boolean;
}) {
  const start = slotDateTime(slot.date, slot.startTime);
  const end = slot.endTime ? slotDateTime(slot.date, slot.endTime) : null;
  const isCurrent = !!start && now >= start && (!end || now < end);
  const isPast = !!start && !isCurrent && (end ? now >= end : now >= start);
  const statusColor = STATUS_COLOR[slot.status] ?? '#94A3B8';
  const accent = isCurrent ? '#10B981' : isPast ? palette.textMuted : '#005EC4';

  return (
    <View style={tl.row}>
      {/* Timeline rail */}
      <View style={tl.rail}>
        <View
          style={[
            tl.railLine,
            { backgroundColor: palette.border },
            isFirst && { opacity: 0 },
          ]}
        />
        {isCurrent ? (
          <View style={tl.nowDotOuter}>
            <View style={tl.nowDotInner} />
          </View>
        ) : (
          <View
            style={[
              tl.dot,
              isPast
                ? { backgroundColor: isDark ? '#1F2937' : '#F1F5F9', borderColor: palette.border }
                : { backgroundColor: palette.card, borderColor: '#005EC4' },
            ]}>
            {isPast && <Ionicons name="checkmark" size={11} color={palette.textMuted} />}
          </View>
        )}
        <View
          style={[
            tl.railLine,
            { backgroundColor: palette.border },
            isLast && { opacity: 0 },
          ]}
        />
      </View>

      {/* Card */}
      <View
        style={[
          tl.card,
          {
            backgroundColor: isCurrent ? '#10B98112' : palette.card,
            borderColor: isCurrent ? '#10B981' : palette.border,
            opacity: isPast ? 0.55 : 1,
          },
        ]}>
        <View style={tl.cardTop}>
          <Text style={[tl.time, { color: palette.text }]}>
            {slot.startTime}
            {slot.endTime ? ` – ${slot.endTime}` : ''}
          </Text>
          {isCurrent ? (
            <View style={tl.nowPill}>
              <View style={tl.nowPillDot} />
              <Text style={tl.nowPillTxt}>NOW</Text>
            </View>
          ) : (
            <View style={[tl.statusPill, { backgroundColor: statusColor + '18' }]}>
              <Text style={[tl.statusTxt, { color: statusColor }]}>{slot.status}</Text>
            </View>
          )}
        </View>

        <Text style={[tl.teacher, { color: palette.text }]}>{slot.teacherName}</Text>
        <Text style={[tl.subject, { color: accent }]}>{slot.subject}</Text>

        <View style={tl.metaRow}>
          {!!slotDuration(slot.startTime, slot.endTime) && (
            <>
              <Ionicons name="time-outline" size={11} color={palette.textMuted} />
              <Text style={[tl.metaTxt, { color: palette.textMuted }]}>
                {slotDuration(slot.startTime, slot.endTime)}
              </Text>
            </>
          )}
          {!!slot.location && (
            <>
              <View style={tl.metaDot} />
              <Ionicons name="location-outline" size={11} color={palette.textMuted} />
              <Text style={[tl.metaTxt, { color: palette.textMuted }]} numberOfLines={1}>
                {slot.location}
              </Text>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
export default function ConsultationDayScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { data: children = [] } = useParentChildren();
  const child = children.find((c) => c.id === studentId) ?? children[0] ?? null;
  const now = new Date();

  const { data: slotsData, isLoading } = useQuery({
    queryKey: ['parent', 'academics', 'consultation-slots', child?.id],
    queryFn: () => academicsService.getConsultationSlots({ studentId: child!.id, limit: 50 }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });

  const displayed: Slot[] = useMemo(() => {
    // Consultation days whose date has already passed are dropped entirely —
    // parents only see today and upcoming appointments.
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const items = (slotsData?.items ?? [])
      .filter((slot) => {
        const d = new Date(String(slot.date ?? ''));
        return !Number.isNaN(d.getTime()) && d >= startOfToday;
      })
      .map((slot) => ({
        id: String(slot.id ?? `${slot.teacherId ?? 'slot'}-${slot.date ?? ''}-${slot.startTime ?? ''}`),
        date: String(slot.date ?? ''),
        startTime: String(slot.startTime ?? ''),
        endTime: String(slot.endTime ?? ''),
        teacherName: String(slot.teacherName ?? 'Teacher'),
        subject: String(slot.subject ?? 'Consultation'),
        location: String(slot.location ?? ''),
        // Persisted bookings are confirmed; config-generated slots are scheduled
        status: String(slot.source ?? '') === 'BOOKING' ? 'Confirmed' : 'Scheduled',
      }));

    // The API orders slots per-teacher (to build each teacher's own queue),
    // so a single student's appointments arrive in teacher order, not time
    // order. Re-sort chronologically for the walk-from-room-to-room view.
    return items.sort(
      (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime),
    );
  }, [slotsData]);

  const groups = groupByDate(displayed);
  const todayStr = now.toDateString();
  const todaysSlots = displayed.filter((s) => new Date(s.date).toDateString() === todayStr);
  const current = todaysSlots.find((s) => {
    const start = slotDateTime(s.date, s.startTime);
    const end = s.endTime ? slotDateTime(s.date, s.endTime) : null;
    return !!start && now >= start && (!end || now < end);
  });
  const nextUp = todaysSlots.find((s) => {
    const start = slotDateTime(s.date, s.startTime);
    return !!start && start > now;
  });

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
          <Text style={[styles.headerTitle, { color: palette.text }]}>Consultation</Text>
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
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: palette.text }]}>
                {current ? "You're up" : nextUp ? 'Next in the queue' : "Today's Queue"}
              </Text>
              <Text style={[styles.heroSub, { color: palette.textMuted }]} numberOfLines={1}>
                {current
                  ? `${current.teacherName} · ${current.subject}`
                  : nextUp
                    ? `${nextUp.teacherName} at ${nextUp.startTime}`
                    : 'No consultations happening right now'}
              </Text>
            </View>
            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>{todaysSlots.length}</Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>Today</Text>
              </View>
              <View style={[styles.heroStatDivider, { backgroundColor: palette.border }]} />
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>{displayed.length}</Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>Total</Text>
              </View>
            </View>
          </LinearGradient>

          {displayed.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={[styles.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
                <Ionicons name="people-outline" size={28} color={palette.textMuted} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No consultation slots yet</Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, marginTop: 20, gap: 24 }}>
              {Object.entries(groups).map(([date, slots]) => (
                <View key={date}>
                  <View style={styles.groupHeaderRow}>
                    <Text style={[styles.groupDate, { color: palette.textMuted }]}>{fmtDate(date)}</Text>
                    <View style={[styles.groupLine, { backgroundColor: palette.border }]} />
                  </View>
                  <View>
                    {slots.map((slot, i) => (
                      <TimelineRow
                        key={slot.id}
                        slot={slot}
                        isFirst={i === 0}
                        isLast={i === slots.length - 1}
                        now={now}
                        palette={palette}
                        isDark={isDark}
                      />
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
    gap: 12,
  },
  heroTitle: { fontSize: 18, fontFamily: 'Cabinet-Bold', letterSpacing: -0.3 },
  heroSub: { fontSize: 13, marginTop: 3, fontFamily: 'Nunito' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontFamily: 'Cabinet-Black', letterSpacing: -0.5 },
  heroStatLabel: { fontSize: 11, marginTop: 1, fontFamily: 'Nunito' },
  heroStatDivider: { width: 1, height: 28 },

  groupHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  groupDate: {
    fontSize: 12,
    fontFamily: 'NunitoBold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  groupLine: { flex: 1, height: StyleSheet.hairlineWidth },

  emptyState: { alignItems: 'center', paddingTop: 72, gap: 8 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15, fontFamily: 'NunitoBold' },
});

const tl = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  rail: { width: 24, alignItems: 'center' },
  railLine: { width: 2, flex: 1, minHeight: 8 },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowDotOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#10B98130',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowDotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#10B981' },

  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  time: { fontFamily: 'Cabinet-Bold', fontSize: 14, letterSpacing: -0.2 },
  teacher: { fontFamily: 'NunitoBold', fontSize: 14, marginTop: 2 },
  subject: { fontFamily: 'NunitoSemiBold', fontSize: 12, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, flexWrap: 'wrap' },
  metaTxt: { fontSize: 11, fontFamily: 'Nunito' },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#CBD5E1', marginHorizontal: 2 },

  statusPill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  statusTxt: { fontFamily: 'NunitoBold', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.3 },
  nowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B981',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  nowPillDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'white' },
  nowPillTxt: { fontFamily: 'NunitoBold', fontSize: 10, color: 'white', letterSpacing: 0.3 },
});
