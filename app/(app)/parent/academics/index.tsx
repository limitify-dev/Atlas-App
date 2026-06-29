import React, { useEffect, useMemo, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useParentChildren } from '@/hooks/useParentChildren';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { academicsService } from '@/api/services/academics.service';
import { parentService } from '@/api/services/parent.service';
import { Attendance } from '@/types/api';
import { CachedImage as Image, prefetchImageUris } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

// ── Constants ──
const CHILD_ACCENTS = ['#005EC4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

const EVENT_COLOR = { exam: '#F59E0B', assignment: '#3B82F6', report: '#10B981' } as const;
const EVENT_LABEL = { exam: 'Exam', assignment: 'Assignment', report: 'Report Card' } as const;

function gradeColor(g: number) {
  return g >= 90 ? '#10B981' : g >= 75 ? '#3B82F6' : g >= 60 ? '#F59E0B' : '#EF4444';
}

const QUICK_ACTIONS = [
  {
    icon: 'time-outline' as const,
    label: 'Schedule',
    color: '#3B82F6',
    route: '/(app)/parent/academics/exam-schedule' as const,
    tab: null,
  },
  {
    icon: 'book-outline' as const,
    label: 'Assignments',
    color: '#F59E0B',
    route: '/(app)/parent/academics/assignments' as const,
    tab: null,
  },
  {
    icon: 'library-outline' as const,
    label: 'Courses & Teachers',
    color: '#8B5CF6',
    route: '/(app)/parent/academics/courses' as const,
    tab: null,
  },
  {
    icon: 'people-outline' as const,
    label: 'Consultation',
    color: '#EC4899',
    route: '/(app)/parent/academics/consultation-day' as const,
    tab: null,
  },
];

// ── Helpers ──
function attendancePct(rows: Attendance[]) {
  const tracked = rows.filter((r) =>
    ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'].includes(String(r.status))
  );
  if (!tracked.length) return null;
  return Math.round(
    (rows.filter((r) => ['PRESENT', 'LATE'].includes(String(r.status))).length / tracked.length) *
      100
  );
}

function rateColor(r: number | null) {
  if (r == null) return '#94A3B8';
  return r >= 95 ? '#10B981' : r >= 85 ? '#0EA5E9' : r >= 75 ? '#F59E0B' : '#EF4444';
}

function shortDate(d?: string | null) {
  if (!d) return '';
  try {
    return format(new Date(d), 'MMM d');
  } catch {
    return '';
  }
}

function eventWhen(d?: string | null): string {
  if (!d) return '';
  try {
    const diff = Math.round(
      (new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000
    );
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff > 1 && diff <= 6) return `In ${diff} days`;
    return shortDate(d);
  } catch {
    return '';
  }
}

// ── Component ──
export default function Academics() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: children = [] } = useParentChildren();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const safeIdx = Math.min(selectedIdx, Math.max(0, children.length - 1));
  const child = children[safeIdx] ?? null;
  const accent = CHILD_ACCENTS[safeIdx % CHILD_ACCENTS.length];

  // ── Per-child metrics (all children, for pill badges) ──
  const metricQueries = useQueries({
    queries: children.map((c) => ({
      queryKey: ['parent', 'academics', 'metrics', c.id],
      queryFn: async () => {
        const [ana, fallback, pts] = await Promise.allSettled([
          AttendanceService.getStudentAnalytics(c.id, { period: 'term' }),
          AttendanceService.getAttendanceRecords({ sectionId: c.section?.id, limit: 500 }),
          ConductService.getStudentPoints(c.id),
        ]);
        let rate: number | null = null;
        if (ana.status === 'fulfilled' && typeof ana.value?.attendanceRate === 'number') {
          rate = ana.value.attendanceRate;
        } else if (fallback.status === 'fulfilled') {
          rate = attendancePct((fallback.value.data || []).filter((r) => r.studentId === c.id));
        }
        return {
          attendancePct: rate,
          behaviorPoints: pts.status === 'fulfilled' ? pts.value.currentPoints : null,
          riskLevel: ana.status === 'fulfilled' ? (ana.value?.riskLevel ?? null) : null,
        };
      },
      enabled: !!c.id,
      staleTime: 60_000,
      refetchInterval: 45_000,
    })),
  });

  // ── Selected child academic data ──
  const { data: examData, isLoading: examLoading } = useQuery({
    queryKey: ['parent', 'academics', 'exams', child?.id],
    queryFn: () => academicsService.getExamSchedule({ studentId: child!.id, limit: 10 }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const { data: assignData, isLoading: assignLoading } = useQuery({
    queryKey: ['parent', 'academics', 'assignments', child?.id],
    queryFn: () => academicsService.getAssignments({ studentId: child!.id, limit: 10 }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const { data: perfData } = useQuery({
    queryKey: ['parent', 'academics', 'performance', child?.id],
    queryFn: () => parentService.getMyPerformance({ studentId: child!.id }),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const performance = perfData?.[0] ?? null;

  // ── Timeline (merged, sorted, capped at 5) ──
  const timelineItems = useMemo(() => {
    const exams = (examData ?? []).map((e) => ({
      id: `exam-${e.id}`,
      kind: 'exam' as const,
      title: String(e.title ?? 'Exam'),
      subject: e.subject ? String(e.subject) : undefined,
      date: e.examDate ?? e.date,
    }));
    const asgns = (assignData ?? []).map((a) => ({
      id: `asgn-${a.id}`,
      kind: 'assignment' as const,
      title: String(a.title ?? 'Assignment'),
      subject: a.subject ? String(a.subject) : undefined,
      date: a.dueDate ?? a.date,
    }));
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const all = [...exams, ...asgns]
      .filter((i) => !!i.date)
      .sort((a, b) => new Date(String(a.date)).getTime() - new Date(String(b.date)).getTime());
    return {
      today: all.filter((i) => new Date(String(i.date)).setHours(0, 0, 0, 0) === todayStart),
      upcoming: all
        .filter((i) => new Date(String(i.date)).setHours(0, 0, 0, 0) > todayStart)
        .slice(0, 2),
    };
  }, [examData, assignData]);

  useEffect(() => {
    prefetchImageUris(children.map((c) => c.photoUrl || null));
  }, [children]);

  const metrics = metricQueries[safeIdx]?.data;
  const mLoading = metricQueries[safeIdx]?.isLoading ?? true;
  const rate = metrics?.attendancePct ?? null;
  const bPts = metrics?.behaviorPoints ?? null;
  const rc = rateColor(rate);
  const todayEvent = timelineItems.today[0] ?? null;
  const upcomingItems = timelineItems.upcoming;
  const calLoading = examLoading || assignLoading;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* ── Header ── */}
      <View
        style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Academics</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {/* ── Child selector ── */}
        {children.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 }}>
            {children.map((c, i) => {
              const acc = CHILD_ACCENTS[i % CHILD_ACCENTS.length];
              const active = i === safeIdx;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[
                    styles.childPill,
                    active
                      ? { backgroundColor: acc, borderColor: acc }
                      : { backgroundColor: 'transparent', borderColor: palette.border },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => setSelectedIdx(i)}>
                  <View
                    style={[
                      styles.pillAvatar,
                      { backgroundColor: active ? 'rgba(255,255,255,0.25)' : palette.chip },
                    ]}>
                    {c.photoUrl ? (
                      <Image
                        source={{ uri: c.photoUrl }}
                        style={{ width: '100%', height: '100%', borderRadius: 25 }}
                      />
                    ) : (
                      <Text
                        style={{
                          fontSize: 11,
                          fontFamily: 'NunitoBlack',
                          color: active ? 'white' : acc,
                        }}>
                        {(c.firstName || c.fullName || '?')[0].toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.pillName, { color: active ? 'white' : palette.text }]}>
                    {c.firstName || c.fullName.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {children.length === 0 && (
          <View style={styles.emptyBlock}>
            <Ionicons name="school-outline" size={36} color={palette.textMuted} />
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              No linked children found.
            </Text>
          </View>
        )}

        {child && (
          <>
            {/* ══ OVERVIEW CARD ══ */}
            <TouchableOpacity
              style={styles.overviewBlock}
              activeOpacity={0.75}
              onPress={() =>
                router.push({
                  pathname: '/(app)/parent/academics/student',
                  params: { studentId: child.id },
                } as any)
              }>
              {/* Child identity */}
              <View style={styles.overviewIdentity}>
                <View
                  style={[
                    styles.overviewAvatar,
                    { backgroundColor: accent + '18', borderColor: accent + '30' },
                  ]}>
                  {child.photoUrl ? (
                    <Image
                      source={{ uri: child.photoUrl }}
                      style={{ width: '100%', height: '100%', borderRadius: 25 }}
                    />
                  ) : (
                    <Text className="font-header" style={{ fontSize: 22, color: accent }}>
                      {(child.firstName || child.fullName || '?')[0].toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[styles.overviewName, { color: palette.text }]}>
                    {child.fullName}
                  </Text>
                  <Text style={[styles.overviewGrade, { color: palette.textMuted }]}>
                    {child.grade?.code}
                    {child.section?.name}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={palette.textMuted}
                  style={{ opacity: 0.5 }}
                />
              </View>

              <View style={[styles.overviewDivider, { backgroundColor: palette.border }]} />

              {/* Stats row */}
              <View style={styles.overviewStats}>
                {/* Academic average */}
                <View style={styles.overviewStat}>
                  <Text
                    style={[
                      styles.overviewStatNum,
                      {
                        color:
                          performance?.overallAverage != null
                            ? gradeColor(performance.overallAverage)
                            : palette.textMuted,
                      },
                    ]}>
                    {performance?.overallAverage != null ? `${performance.overallAverage}%` : '—'}
                  </Text>
                  <Text style={[styles.overviewStatLabel, { color: palette.textMuted }]}>
                    Average
                  </Text>
                </View>

                <View style={[styles.overviewStatDivider, { backgroundColor: palette.border }]} />

                {/* Attendance */}
                <View style={styles.overviewStat}>
                  <Text style={[styles.overviewStatNum, { color: rc }]}>
                    {mLoading ? '—' : rate != null ? `${rate}%` : '—'}
                  </Text>
                  <Text style={[styles.overviewStatLabel, { color: palette.textMuted }]}>
                    Attendance
                  </Text>
                </View>

                <View style={[styles.overviewStatDivider, { backgroundColor: palette.border }]} />

                {/* Conduct */}
                <View style={styles.overviewStat}>
                  <Text
                    style={[
                      styles.overviewStatNum,
                      {
                        color:
                          bPts != null && bPts >= 80
                            ? '#10B981'
                            : bPts != null && bPts >= 50
                              ? '#3B82F6'
                              : '#F59E0B',
                      },
                    ]}>
                    {mLoading ? '—' : bPts != null ? bPts : '—'}
                  </Text>
                  <Text style={[styles.overviewStatLabel, { color: palette.textMuted }]}>
                    Conduct pts
                  </Text>
                </View>
              </View>

              {performance && performance.gradedSubjects > 0 && (
                <View style={styles.perfBlock}>
                  <Text style={[styles.courseName, { color: palette.textMuted, fontSize: 13 }]}>
                    {performance.gradedSubjects} subject
                    {performance.gradedSubjects === 1 ? '' : 's'} graded
                    {performance.assignments.averageScore != null
                      ? ` · assignments avg ${performance.assignments.averageScore}`
                      : ''}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            {/* ══ ACADEMIC CALENDAR ══ */}
            <View style={[styles.sectionHeader, { borderTopColor: palette.border }]}>
              <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Upcoming</Text>
              {(todayEvent || upcomingItems.length > 0) && (
                <TouchableOpacity
                  onPress={() => router.push('/(app)/parent/academics/exam-schedule' as any)}
                  hitSlop={8}>
                  <Text style={[styles.sectionCta, { color: palette.primary ?? '#005EC4' }]}>
                    View all
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {calLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={accent} />
              </View>
            ) : !todayEvent && upcomingItems.length === 0 ? (
              <View style={styles.emptyRow}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#10B981" />
                <Text style={[styles.emptyRowText, { color: palette.textMuted }]}>
                  No upcoming events for {child.firstName || child.fullName}.
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.upcomingRow}>
                {/* Today card first */}
                {todayEvent &&
                  (() => {
                    const color = EVENT_COLOR[todayEvent.kind];
                    const dateObj = new Date(String(todayEvent.date));
                    return (
                      <View
                        key="today"
                        style={[
                          styles.upcomingCard,
                          { backgroundColor: color + (isDark ? '22' : '14') },
                        ]}>
                        <View style={styles.upcomingDateBlock}>
                          <Text style={[styles.upcomingMonth, { color }]}>TODAY</Text>
                          <Text style={[styles.upcomingDay, { color }]}>
                            {format(dateObj, 'd')}
                          </Text>
                          <Text style={[styles.upcomingWeekday, { color: color + 'AA' }]}>
                            {format(dateObj, 'EEE')}
                          </Text>
                        </View>
                        <View
                          style={[styles.upcomingCardDivider, { backgroundColor: color + '30' }]}
                        />
                        <View style={styles.upcomingInfo}>
                          <View
                            style={[
                              styles.calTypePill,
                              {
                                backgroundColor: color + '25',
                                alignSelf: 'flex-start',
                                marginBottom: 4,
                              },
                            ]}>
                            <Text style={[styles.calTypeText, { color }]}>
                              {EVENT_LABEL[todayEvent.kind]}
                            </Text>
                          </View>
                          <Text
                            style={[styles.upcomingTitle, { color: palette.text }]}
                            numberOfLines={2}>
                            {todayEvent.subject || todayEvent.title}
                          </Text>
                          <Text style={[styles.upcomingWhen, { color }]}>Today</Text>
                        </View>
                      </View>
                    );
                  })()}
                {/* Future upcoming cards */}
                {upcomingItems.map((item) => {
                  const color = EVENT_COLOR[item.kind as keyof typeof EVENT_COLOR];
                  const dateObj = new Date(String(item.date));
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.upcomingCard,
                        { backgroundColor: color + (isDark ? '22' : '14') },
                      ]}>
                      <View style={styles.upcomingDateBlock}>
                        <Text style={[styles.upcomingMonth, { color }]}>
                          {format(dateObj, 'MMM').toUpperCase()}
                        </Text>
                        <Text style={[styles.upcomingDay, { color }]}>{format(dateObj, 'd')}</Text>
                        <Text style={[styles.upcomingWeekday, { color: color + 'AA' }]}>
                          {format(dateObj, 'EEE')}
                        </Text>
                      </View>
                      <View
                        style={[styles.upcomingCardDivider, { backgroundColor: color + '30' }]}
                      />
                      <View style={styles.upcomingInfo}>
                        <View
                          style={[
                            styles.calTypePill,
                            {
                              backgroundColor: color + '25',
                              alignSelf: 'flex-start',
                              marginBottom: 4,
                            },
                          ]}>
                          <Text style={[styles.calTypeText, { color }]}>
                            {EVENT_LABEL[item.kind as keyof typeof EVENT_LABEL]}
                          </Text>
                        </View>
                        <Text
                          style={[styles.upcomingTitle, { color: palette.text }]}
                          numberOfLines={2}>
                          {item.subject || item.title}
                        </Text>
                        <Text style={[styles.upcomingWhen, { color }]}>
                          {eventWhen(String(item.date))}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}

            {/* ══ QUICK ACCESS ══ */}
            <View style={[styles.sectionHeader]}>
              <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Quick Access</Text>
            </View>

            {QUICK_ACTIONS.map((action, i) => (
              <TouchableOpacity
                key={action.label}
                style={[
                  styles.quickRow,
                  i < QUICK_ACTIONS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  },
                ]}
                onPress={() =>
                  action.tab
                    ? router.push({
                        pathname: action.route as any,
                        params: { studentId: child?.id ?? '', tab: action.tab },
                      } as any)
                    : router.push(action.route as any)
                }
                activeOpacity={0.6}>
                <View style={[styles.quickIcon, { backgroundColor: action.color + '18' }]}>
                  <Ionicons name={action.icon} size={19} color={action.color} />
                </View>
                <Text style={[styles.quickLabel, { color: palette.text }]}>{action.label}</Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={palette.textMuted}
                  style={{ opacity: 0.4 }}
                />
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Header
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5 },

  // Child pills
  childPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginRight: 8,
    gap: 7,
  },
  pillAvatar: {
    width: 22,
    height: 22,
    borderRadius: 7,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillName: { fontFamily: 'NunitoBold', fontSize: 13 },

  // Overview block
  overviewBlock: {
    marginHorizontal: 10,
    marginTop: 20,
    borderRadius: 16,
    padding: 16,
  },
  overviewIdentity: { flexDirection: 'row', alignItems: 'center', paddingBottom: 16 },
  overviewAvatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  overviewName: { fontFamily: 'NunitoBold', fontSize: 20, letterSpacing: -0.3 },
  overviewGrade: { fontFamily: 'Nunito', fontSize: 13, marginTop: 2 },
  overviewDivider: { height: StyleSheet.hairlineWidth, marginVertical: 0 },

  overviewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  overviewStat: { flex: 1, alignItems: 'center', gap: 4 },
  overviewStatNum: { fontFamily: 'Cabinet-Black', fontSize: 24, letterSpacing: -0.5 },
  overviewStatLabel: { fontFamily: 'Nunito', fontSize: 11 },
  overviewStatDivider: { width: StyleSheet.hairlineWidth, height: 36 },
  overviewStatusDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 2 },

  // Subject performance
  perfBlock: { paddingVertical: 14 },
  perfRow: { flexDirection: 'row', alignItems: 'center' },
  perfDot: { width: 7, height: 7, borderRadius: 4, marginRight: 8, flexShrink: 0 },
  perfLabel: { fontFamily: 'Nunito', fontSize: 16 },
  perfValue: { fontFamily: 'Nunito', fontSize: 16, flex: 1 },

  overviewNextEvent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    gap: 6,
  },
  overviewEventDot: { width: 7, height: 7, borderRadius: 4 },
  overviewNextLabel: { fontFamily: 'Nunito', fontSize: 13 },
  overviewNextTitle: { fontFamily: 'NunitoSemiBold', fontSize: 13, flex: 1 },
  overviewNextWhen: { fontFamily: 'NunitoBold', fontSize: 12 },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 12,
    marginTop: 5,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  sectionCta: { fontFamily: 'NunitoSemiBold', fontSize: 13 },

  // Calendar rows
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    gap: 10,
  },
  calDate: { fontFamily: 'NunitoMedium', fontSize: 12, width: 42 },
  calTypePill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  calTypeText: { fontFamily: 'NunitoBold', fontSize: 10, letterSpacing: 0.3 },
  calTitle: { fontFamily: 'NunitoSemiBold', fontSize: 13, flex: 1 },
  calWhen: { fontFamily: 'NunitoBold', fontSize: 11 },

  // Quick access rows
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  quickLabel: { fontFamily: 'NunitoSemiBold', fontSize: 14, flex: 1 },

  // Empty / loading states
  emptyBlock: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 14 },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 10,
  },
  emptyRowText: { fontFamily: 'Nunito', fontSize: 13, flex: 1 },
  loadingRow: { paddingVertical: 20, alignItems: 'center' },

  // Course rows
  courseRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 10 },
  courseRank: { fontFamily: 'NunitoBold', fontSize: 12, width: 16, textAlign: 'center' },
  courseName: { fontFamily: 'NunitoSemiBold', fontSize: 16, flex: 1 },
  courseGrade: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },

  // Today block
  todayBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    gap: 8,
    marginHorizontal: 10,
  },
  todayLabel: { fontFamily: 'NunitoBlack', fontSize: 11, letterSpacing: 0.8 },
  todayTitle: { fontFamily: 'NunitoBold', fontSize: 15, flex: 1 },
  todayDate: { fontFamily: 'NunitoBold', fontSize: 13 },

  // Upcoming cards
  upcomingRow: { paddingHorizontal: 20, paddingBottom: 4, gap: 12, flexDirection: 'row' },
  upcomingCard: {
    width: 180,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 14,
    gap: 10,
    borderColor: '#00000010',
    borderWidth: 1,
  },
  upcomingDateBlock: { alignItems: 'flex-start' },
  upcomingMonth: { fontFamily: 'NunitoBold', fontSize: 10, letterSpacing: 1 },
  upcomingDay: { fontFamily: 'Cabinet-Black', fontSize: 36, letterSpacing: -1, lineHeight: 38 },
  upcomingWeekday: { fontFamily: 'Nunito', fontSize: 11, marginTop: 2 },
  upcomingCardDivider: { height: StyleSheet.hairlineWidth },
  upcomingInfo: { gap: 4 },
  upcomingTitle: { fontFamily: 'NunitoBold', fontSize: 13, lineHeight: 18 },
  upcomingWhen: { fontFamily: 'NunitoSemiBold', fontSize: 12 },
});
