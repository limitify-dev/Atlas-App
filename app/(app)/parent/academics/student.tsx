import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StatusBar,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { format, subDays, isWeekend, parseISO, isSameDay } from 'date-fns';
import { Linking } from 'react-native';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useCreatePermission } from '@/hooks/usePermissions';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { PermissionService } from '@/api/services/permissions.service';
import { academicsService } from '@/api/services/academics.service';
import { parentService } from '@/api/services/parent.service';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';
import type { Permission, ConductRecord } from '@/types/api';

const { width: SW } = Dimensions.get('window');

function sanctionColor(type: string) {
  const t = (type || '').toUpperCase();
  if (t === 'SUSPENSION') return '#DC2626';
  if (t === 'DETENTION') return '#EF4444';
  if (t === 'WARNING') return '#F59E0B';
  if (t === 'PRAISE') return '#10B981';
  return '#3B82F6';
}

function titleCase(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

type TabKey = 'subjects' | 'attendance' | 'discipline' | 'reports';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'subjects', label: 'Subjects', icon: 'book-outline' },
  { key: 'attendance', label: 'Attendance', icon: 'calendar-outline' },
  { key: 'discipline', label: 'Discipline', icon: 'shield-outline' },
  { key: 'reports', label: 'Reports', icon: 'ribbon-outline' },
];

const ATT_COLOR: Record<string, string> = {
  PRESENT: '#10B981',
  LATE: '#F59E0B',
  ABSENT: '#EF4444',
  EXCUSED: '#3B82F6',
  NONE: '#E2E8F0',
};

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

function gradeColor(g: number) {
  return g >= 90 ? '#10B981' : g >= 75 ? '#3B82F6' : g >= 60 ? '#F59E0B' : '#EF4444';
}
function gradeLetter(g: number) {
  return g >= 90 ? 'A' : g >= 80 ? 'B' : g >= 70 ? 'C' : g >= 60 ? 'D' : 'F';
}
function shortDate(v?: string | null) {
  if (!v) return '—';
  try {
    return format(parseISO(v), 'MMM d, yyyy');
  } catch {
    return v;
  }
}

export default function ParentStudentDetail() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { studentId = '', tab: initialTab } = useLocalSearchParams<{
    studentId?: string;
    tab?: string;
  }>();
  const { data: children = [] } = useParentChildren();
  const queryClient = useQueryClient();
  const createPermission = useCreatePermission();
  const [activeTab, setActiveTab] = useState<TabKey>((initialTab as TabKey) || 'subjects');
  const [expandedComment, setExpandedComment] = useState<string | null>(null);
  const [permModalOpen, setPermModalOpen] = useState(false);
  const [permForm, setPermForm] = useState({
    type: 'ONE_TIME' as 'ONE_TIME' | 'RECURRING',
    title: '',
    fromDate: new Date(),
    toDate: new Date(),
    fromTime: new Date(),
    toTime: new Date(),
    reason: '',
    scheduleDays: [] as number[],
  });
  const [permError, setPermError] = useState<string | null>(null);
  const [activeDateField, setActiveDateField] = useState<
    'fromDate' | 'toDate' | 'fromTime' | 'toTime' | null
  >(null);
  const [viewingPermission, setViewingPermission] = useState<Permission | null>(null);

  const student = useMemo(
    () => children.find((c) => c.id === studentId) ?? null,
    [children, studentId]
  );

  // ── Data ──
  const { data: perfData } = useQuery({
    queryKey: ['parent', 'student', studentId, 'performance'],
    queryFn: () => parentService.getMyPerformance({ studentId }),
    enabled: !!studentId,
    staleTime: 300_000,
  });
  const { data: classroomData } = useQuery({
    queryKey: ['parent', 'student', studentId, 'classroom'],
    queryFn: () => parentService.getMyClassroom(studentId),
    enabled: !!studentId,
    staleTime: 300_000,
  });
  const performance = perfData?.[0] ?? null;
  const avgGrade =
    performance?.overallAverage != null ? Math.round(performance.overallAverage) : null;

  // All enrolled subjects from classroom, overlaid with grades where available
  const realSubjects = useMemo(() => {
    const gradeMap = new Map((performance?.subjects ?? []).map((s) => [s.subjectId, s]));
    const courses = classroomData?.[0]?.courses ?? [];
    if (courses.length === 0) {
      // Fall back to graded subjects only if classroom not yet loaded
      return (performance?.subjects ?? []).map((s) => ({
        subjectId: s.subjectId,
        name: s.name,
        grade: Math.round(s.percentage) as number | null,
        comment: s.comment ?? '',
        term: s.term,
      }));
    }
    return courses.map((c) => {
      const g = gradeMap.get(c.subjectId);
      return {
        subjectId: c.subjectId,
        name: c.name,
        grade: g != null ? Math.round(g.percentage) : null,
        comment: g?.comment ?? '',
        term: g?.term ?? '',
      };
    });
  }, [performance, classroomData]);

  const { data: reportCardsData } = useQuery({
    queryKey: ['parent', 'student', studentId, 'report-cards'],
    queryFn: () => academicsService.getReportCards({ studentId, limit: 20 }),
    enabled: !!studentId,
    staleTime: 300_000,
  });
  const reportCards = Array.isArray(reportCardsData) ? reportCardsData : [];

  const {
    data: conductRecordsData,
    isError: sanctionsError,
    refetch: refetchSanctions,
  } = useQuery({
    queryKey: ['parent', 'student', studentId, 'conduct-records'],
    queryFn: () => ConductService.getStudentConductRecords(studentId, { limit: 50 }),
    enabled: !!studentId,
    staleTime: 120_000,
  });
  const sanctions: ConductRecord[] = Array.isArray((conductRecordsData as any)?.data)
    ? (conductRecordsData as any).data
    : Array.isArray(conductRecordsData)
      ? (conductRecordsData as any)
      : [];

  const { data: attAnalytics, isLoading: attLoading } = useQuery({
    queryKey: ['parent', 'student', studentId, 'att-analytics'],
    queryFn: () => AttendanceService.getStudentAnalytics(studentId, { period: 'term' }),
    enabled: !!studentId,
  });
  const { data: attRecords } = useQuery({
    queryKey: ['parent', 'student', studentId, 'att-records'],
    queryFn: () => AttendanceService.getAttendanceRecords({ studentId, limit: 60 }),
    enabled: !!studentId,
    staleTime: 60_000,
  });
  const {
    data: conduct,
    isLoading: conductLoading,
    isError: conductError,
    refetch: refetchConduct,
  } = useQuery({
    queryKey: ['parent', 'student', studentId, 'conduct'],
    queryFn: () => ConductService.getStudentPoints(studentId),
    enabled: !!studentId,
  });
  const { data: permissionsRes, isLoading: permLoading } = useQuery({
    queryKey: ['parent', 'student', studentId, 'permissions'],
    queryFn: () => PermissionService.getPermissions({ studentId, limit: 20 }),
    enabled: !!studentId,
  });

  // ── Derived ──
  const attRate = attAnalytics?.attendanceRate ?? null;
  const riskLevel = attAnalytics?.riskLevel ?? null;
  const bPts = conduct?.currentPoints ?? null;
  const permissions = permissionsRes?.data ?? [];

  const attMap = useMemo(() => {
    const m = new Map<string, string>();
    (attRecords?.data ?? []).forEach((r) => {
      const raw = (r as any).date || (r as any).attendanceDate || (r as any).createdAt || null;
      if (raw) m.set(String(raw).slice(0, 10), r.status);
    });
    return m;
  }, [attRecords]);

  const attCounts = useMemo(() => {
    const c = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
    (attRecords?.data ?? []).forEach((r) => {
      const s = String(r.status).toUpperCase();
      if (s in c) c[s as keyof typeof c]++;
    });
    return c;
  }, [attRecords]);

  const last14 = useMemo(() => {
    const days: { dateStr: string; label: string; num: string }[] = [];
    let offset = 0;
    while (days.length < 14 && offset < 28) {
      const d = subDays(new Date(), offset);
      if (!isWeekend(d)) {
        days.unshift({
          dateStr: format(d, 'yyyy-MM-dd'),
          label: format(d, 'EEE'),
          num: format(d, 'd'),
        });
      }
      offset++;
    }
    return days;
  }, []);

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
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {student?.fullName ?? 'Student'}
          </Text>
          <Text style={[styles.headerSub, { color: palette.textMuted }]}>
            {student?.section?.name
              ? `${(student?.grade as any)?.code ?? ''}${student.section.name}`
              : student?.grade?.name || ''}
          </Text>
        </View>
      </View>

      {/* ── Student summary strip ── */}
      <View style={[styles.summaryStrip, { borderBottomColor: palette.border }]}>
        {/* Avatar */}
        <View style={[styles.summaryAvatar, { backgroundColor: palette.chip }]}>
          {student?.photoUrl ? (
            <Image
              source={{ uri: student.photoUrl }}
              style={{ width: '100%', height: '100%', borderRadius: 22 }}
            />
          ) : (
            <Text style={[styles.summaryAvatarInitial, { color: '#005EC4' }]}>
              {(student?.firstName || student?.fullName || '?')[0].toUpperCase()}
            </Text>
          )}
        </View>

        {/* Stats */}
        <View style={styles.summaryStat}>
          <Text
            style={[
              styles.summaryStatNum,
              { color: avgGrade != null ? gradeColor(avgGrade) : palette.textMuted },
            ]}>
            {avgGrade != null ? `${avgGrade}%` : '—'}
          </Text>
          <Text style={[styles.summaryStatLabel, { color: palette.textMuted }]}>Avg Grade</Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryStat}>
          <Text
            style={[
              styles.summaryStatNum,
              {
                color:
                  attRate != null
                    ? attRate >= 85
                      ? '#10B981'
                      : attRate >= 75
                        ? '#F59E0B'
                        : '#EF4444'
                    : palette.textMuted,
              },
            ]}>
            {attRate != null ? `${attRate}%` : '—'}
          </Text>
          <Text style={[styles.summaryStatLabel, { color: palette.textMuted }]}>Attendance</Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryStat}>
          <Text
            style={[
              styles.summaryStatNum,
              {
                color:
                  bPts != null
                    ? bPts >= 80
                      ? '#10B981'
                      : bPts >= 50
                        ? '#3B82F6'
                        : '#F59E0B'
                    : palette.textMuted,
              },
            ]}>
            {bPts ?? '—'}
          </Text>
          <Text style={[styles.summaryStatLabel, { color: palette.textMuted }]}>Conduct</Text>
        </View>
      </View>

      {/* ── Tab bar ── */}
      <View style={[styles.tabBar, { borderBottomColor: palette.border }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}>
              <Text style={[styles.tabLabel, { color: active ? '#005EC4' : palette.textMuted }]}>
                {tab.label}
              </Text>
              {active && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Tab content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {/* ══ SUBJECTS ══ */}
        {activeTab === 'subjects' && (
          <View style={{ paddingTop: 8 }}>
            <View style={[styles.groupHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
                Subjects{realSubjects.length ? ` · ${realSubjects.length}` : ''}
              </Text>
            </View>
            {realSubjects.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 }}>
                <Ionicons name="book-outline" size={36} color={palette.textMuted} />
                <Text
                  style={{
                    marginTop: 10,
                    color: palette.textMuted,
                    textAlign: 'center',
                    fontFamily: 'Nunito',
                    fontSize: 13,
                  }}>
                  No subjects found. Subjects appear here once the student is assigned to a
                  classroom.
                </Text>
              </View>
            ) : (
              realSubjects.map((subj, i) => {
                const color = subj.grade != null ? gradeColor(subj.grade) : palette.textMuted;
                const isLast = i === realSubjects.length - 1;
                const commentKey = `subject-${subj.name}-${i}`;
                const isOpen = expandedComment === commentKey;
                const hasComment = !!subj.comment;
                return (
                  <View key={commentKey}>
                    <View
                      style={[
                        styles.subjRow,
                        !isLast &&
                          !isOpen && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: palette.border,
                          },
                      ]}>
                      <View style={styles.subjLeft}>
                        <View style={styles.subjNameRow}>
                          <Text style={[styles.subjName, { color: palette.text }]}>
                            {subj.name}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        hitSlop={10}
                        onPress={() => hasComment && setExpandedComment(isOpen ? null : commentKey)}
                        style={{ marginRight: 12, opacity: hasComment ? 1 : 0 }}>
                        <Ionicons
                          name={isOpen ? 'chatbubble' : 'chatbubble-outline'}
                          size={16}
                          color={isOpen ? '#005EC4' : palette.textMuted}
                        />
                      </TouchableOpacity>
                      <View style={[styles.subjGradePill]}>
                        <Text style={[styles.subjGradeNum, { color }]}>
                          {subj.grade != null ? `${subj.grade}%` : '—'}
                        </Text>
                      </View>
                    </View>
                    {isOpen && (
                      <View
                        style={[
                          styles.subjCommentBox,
                          {
                            backgroundColor: isDark ? '#ffffff08' : '#f8fafc',
                            borderBottomColor: palette.border,
                            borderBottomWidth: !isLast ? StyleSheet.hairlineWidth : 0,
                          },
                        ]}>
                        <Text style={[styles.subjComment, { color: palette.textMuted }]}>
                          {subj.comment}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ══ ATTENDANCE ══ */}
        {activeTab === 'attendance' && (
          <View style={styles.attColumn}>
            {attLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#005EC4" />
              </View>
            ) : (
              <>
                {/* Rate card */}
                <View
                  style={[
                    styles.attRateCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}>
                  <View style={styles.attRateCardTop}>
                    <View>
                      <Text
                        style={[
                          styles.attRateNum,
                          {
                            color:
                              attRate != null
                                ? attRate >= 85
                                  ? '#10B981'
                                  : attRate >= 75
                                    ? '#F59E0B'
                                    : '#EF4444'
                                : palette.textMuted,
                          },
                        ]}>
                        {attRate != null ? `${attRate}%` : '—'}
                      </Text>
                      <Text style={[styles.attRateLabel, { color: palette.textMuted }]}>
                        Term attendance rate
                      </Text>
                    </View>
                    {riskLevel && riskLevel !== 'low' && (
                      <View
                        style={[
                          styles.riskPill,
                          { backgroundColor: riskLevel === 'critical' ? '#EF444418' : '#F59E0B18' },
                        ]}>
                        <Ionicons
                          name="alert-circle-outline"
                          size={13}
                          color={riskLevel === 'critical' ? '#EF4444' : '#F59E0B'}
                        />
                        <Text
                          style={[
                            styles.riskText,
                            { color: riskLevel === 'critical' ? '#EF4444' : '#F59E0B' },
                          ]}>
                          {riskLevel === 'critical' ? 'Critical' : 'At risk'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Counts */}
                  <View style={[styles.attCountsRow, { borderTopColor: palette.border }]}>
                    {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map((s) => (
                      <View key={s} style={styles.attCountItem}>
                        <Text style={[styles.attCountNum, { color: ATT_COLOR[s] }]}>
                          {attCounts[s]}
                        </Text>
                        <Text style={[styles.attCountLabel, { color: palette.textMuted }]}>
                          {s[0] + s.slice(1).toLowerCase()}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* 14-day grid card */}
                <View
                  style={[
                    styles.attGridCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}>
                  <Text style={[styles.gridTitle, { color: palette.textMuted }]}>
                    Last 14 school days
                  </Text>
                  <View style={styles.grid}>
                    {last14.map((day) => {
                      const status = attMap.get(day.dateStr) ?? 'NONE';
                      const color = ATT_COLOR[status] ?? ATT_COLOR.NONE;
                      const isToday = day.dateStr === format(new Date(), 'yyyy-MM-dd');
                      return (
                        <View key={day.dateStr} style={styles.dayCell}>
                          <Text
                            style={[
                              styles.dayLabel,
                              { color: isToday ? '#005EC4' : palette.textMuted },
                            ]}>
                            {day.label}
                          </Text>
                          <View
                            style={[
                              styles.dayDot,
                              status === 'NONE'
                                ? {
                                    backgroundColor: 'transparent',
                                    borderWidth: 1.5,
                                    borderColor: isDark ? '#334155' : '#E2E8F0',
                                  }
                                : { backgroundColor: color },
                              isToday && {
                                shadowColor: '#005EC4',
                                shadowOpacity: 0.4,
                                shadowRadius: 4,
                                elevation: 2,
                              },
                            ]}
                          />
                          <Text style={[styles.dayNum, { color: palette.textMuted }]}>
                            {day.num}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                  {/* Legend */}
                  <View style={styles.legend}>
                    {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map((s) => (
                      <View key={s} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: ATT_COLOR[s] }]} />
                        <Text style={[styles.legendText, { color: palette.textMuted }]}>
                          {s[0] + s.slice(1).toLowerCase()}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            )}
          </View>
        )}

        {/* ══ DISCIPLINE ══ */}
        {activeTab === 'discipline' && (
          <View style={{ paddingTop: 8 }}>
            {/* Conduct points summary */}
            <View style={[styles.conductRow, { borderBottomColor: palette.border }]}>
              {conductLoading ? (
                <ActivityIndicator color="#005EC4" />
              ) : conductError ? (
                <TouchableOpacity onPress={() => refetchConduct()} style={{ alignItems: 'center' }}>
                  <Text style={{ color: '#EF4444', fontFamily: 'NunitoSemiBold', fontSize: 13 }}>
                    Couldn&apos;t load conduct points — tap to retry
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  <View style={styles.conductLeft}>
                    <Text
                      style={[
                        styles.conductNum,
                        {
                          color:
                            bPts != null
                              ? bPts >= 80
                                ? '#10B981'
                                : bPts >= 50
                                  ? '#3B82F6'
                                  : '#F59E0B'
                              : palette.textMuted,
                        },
                      ]}>
                      {bPts ?? '—'}
                    </Text>
                    <Text style={[styles.conductLabel, { color: palette.textMuted }]}>
                      Conduct Points
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.conductStatus,
                      {
                        color:
                          bPts != null
                            ? bPts >= 80
                              ? '#10B981'
                              : bPts >= 50
                                ? '#3B82F6'
                                : '#F59E0B'
                            : palette.textMuted,
                      },
                    ]}>
                    {bPts == null
                      ? 'No data'
                      : bPts >= 80
                        ? 'Excellent'
                        : bPts >= 50
                          ? 'Good standing'
                          : 'Needs improvement'}
                  </Text>
                </>
              )}
            </View>

            {/* Sanctions section */}
            <View style={[styles.sectionHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.sectionLabel, { color: palette.text }]}>Sanctions</Text>
              <Text style={[styles.sectionCount, { color: palette.textMuted }]}>
                {sanctions.length}
              </Text>
            </View>
            {sanctionsError ? (
              <TouchableOpacity onPress={() => refetchSanctions()} style={styles.emptyRow}>
                <Text style={{ color: '#EF4444', fontFamily: 'NunitoSemiBold', fontSize: 13 }}>
                  Couldn&apos;t load sanctions — tap to retry
                </Text>
              </TouchableOpacity>
            ) : sanctions.length === 0 ? (
              <View style={styles.emptyRow}>
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  No sanctions recorded
                </Text>
              </View>
            ) : (
              sanctions.map((s, i) => {
                const label = titleCase(s.type || 'Incident');
                const color = sanctionColor(s.type);
                const reason = s.description || '';
                const who = s.reporterName || '';
                const when = s.date ? shortDate(s.date) : '';
                const points = s.pointsDeducted ? `-${s.pointsDeducted} pts` : '';
                const isLast = i === sanctions.length - 1;
                return (
                  <View
                    key={s.id || i}
                    style={[
                      styles.sanctionRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.border,
                      },
                    ]}>
                    <View style={[styles.sanctionTypePill, { backgroundColor: color + '18' }]}>
                      <Text style={[styles.sanctionTypeText, { color }]}>{label}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text
                        style={[styles.sanctionReason, { color: palette.text }]}
                        numberOfLines={2}>
                        {reason}
                      </Text>
                      <Text style={[styles.sanctionMeta, { color: palette.textMuted }]}>
                        {[who, when, points].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}

            {/* Permissions section */}
            <View
              style={[styles.sectionHeader, { borderBottomColor: palette.border, marginTop: 8 }]}>
              <Text style={[styles.sectionLabel, { color: palette.text }]}>Permissions</Text>
              <TouchableOpacity
                style={[styles.requestBtn, { backgroundColor: '#005EC418' }]}
                onPress={() => setPermModalOpen(true)}
                activeOpacity={0.75}>
                <Ionicons name="add" size={14} color="#005EC4" />
                <Text style={styles.requestBtnText}>Request</Text>
              </TouchableOpacity>
            </View>

            {permLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#005EC4" />
              </View>
            ) : permissions.length === 0 ? (
              <View style={styles.emptyRow}>
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  No permission records
                </Text>
              </View>
            ) : (
              permissions.slice(0, 10).map((perm, i) => {
                const statusKey = (perm.status || '').toUpperCase();
                const color =
                  statusKey === 'APPROVED'
                    ? '#10B981'
                    : statusKey === 'PENDING'
                      ? '#F59E0B'
                      : statusKey === 'REJECTED'
                        ? '#EF4444'
                        : '#94A3B8';
                const isLast = i === Math.min(permissions.length, 10) - 1;
                return (
                  <Pressable
                    key={perm.id}
                    onPress={() => setViewingPermission(perm)}
                    style={[
                      styles.permRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.border,
                      },
                    ]}>
                    <View style={[styles.permDot, { backgroundColor: color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.permTitle, { color: palette.text }]} numberOfLines={1}>
                        {perm.title}
                      </Text>
                      {!!perm.reason && (
                        <Text
                          style={[styles.permReason, { color: palette.textMuted }]}
                          numberOfLines={1}>
                          {perm.reason}
                        </Text>
                      )}
                      <Text style={[styles.permDates, { color: palette.textMuted }]}>
                        {shortDate(perm.fromDate)} → {shortDate(perm.toDate)}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: color + '18' }]}>
                      <Text style={[styles.statusPillText, { color }]}>{statusKey}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={palette.textMuted} style={{ marginLeft: 6, opacity: 0.5 }} />
                  </Pressable>
                );
              })
            )}
          </View>
        )}

        {/* ══ REPORTS ══ */}
        {activeTab === 'reports' && (
          <View style={{ paddingTop: 8 }}>
            {reportCards.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 }}>
                <Ionicons name="document-text-outline" size={36} color={palette.textMuted} />
                <Text
                  style={{
                    marginTop: 10,
                    color: palette.textMuted,
                    textAlign: 'center',
                    fontFamily: 'Nunito',
                    fontSize: 13,
                  }}>
                  No report cards published yet.
                </Text>
              </View>
            ) : (
              reportCards.map((rc: any, i: number) => {
                const isLast = i === reportCards.length - 1;
                const fileUrl = rc.fileUrl || rc.url || rc.pdfUrl || null;
                const available = !!fileUrl;
                const name = rc.title || rc.name || `Report Card${rc.term ? ` — ${rc.term}` : ''}`;
                const when = rc.date || rc.createdAt || rc.issuedAt;
                return (
                  <View
                    key={rc.id || i}
                    style={[
                      styles.fileRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.border,
                      },
                    ]}>
                    <View style={[styles.fileIconBox, { backgroundColor: '#EF444414' }]}>
                      <Ionicons name="document-text" size={22} color="#EF4444" />
                      <Text style={styles.fileExt}>PDF</Text>
                    </View>
                    <View style={styles.fileInfo}>
                      <Text style={[styles.fileName, { color: palette.text }]} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={[styles.fileMeta, { color: palette.textMuted }]}>
                        {when ? shortDate(when) : ''}
                        {available ? '' : '  ·  Not yet released'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.fileOpenBtn,
                        { backgroundColor: available ? '#005EC418' : palette.border + '40' },
                      ]}
                      activeOpacity={0.7}
                      disabled={!available}
                      onPress={() => fileUrl && Linking.openURL(fileUrl)}>
                      <Ionicons
                        name={available ? 'open-outline' : 'lock-closed-outline'}
                        size={16}
                        color={available ? '#005EC4' : palette.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Permission request modal ── */}
      <Modal
        visible={permModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPermModalOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setPermModalOpen(false)}
          />
          <View style={[styles.modalSheet, { backgroundColor: isDark ? palette.background : '#FFFFFF' }]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalTitle, { color: palette.text }]}>Request Permission</Text>

            {/* TYPE SELECTOR */}
            <View style={[styles.typeToggle, { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9' }]}>
              {(['ONE_TIME', 'RECURRING'] as const).map((type) => (
                <Pressable
                  key={type}
                  onPress={() =>
                    setPermForm((f) => ({
                      ...f,
                      type,
                      scheduleDays: type === 'ONE_TIME' ? [] : f.scheduleDays,
                    }))
                  }
                  style={[
                    styles.typeToggleBtn,
                    { backgroundColor: permForm.type === type ? (isDark ? '#1C1C1E' : '#FFFFFF') : 'transparent' },
                  ]}>
                  <Text
                    style={{
                      fontFamily: 'NunitoBold',
                      color: permForm.type === type ? palette.text : palette.textMuted,
                    }}>
                    {type === 'ONE_TIME' ? 'One-Time' : 'Recurring'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Title</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', color: palette.text },
              ]}
              placeholder="e.g. Doctor's appointment"
              placeholderTextColor={palette.textMuted}
              value={permForm.title}
              onChangeText={(v) => setPermForm((f) => ({ ...f, title: v }))}
            />

            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.inputLabel, { color: palette.textMuted }]}>From date</Text>
                <Pressable
                  onPress={() => setActiveDateField(activeDateField === 'fromDate' ? null : 'fromDate')}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', justifyContent: 'center' },
                  ]}>
                  <Text style={{ color: palette.text }}>{format(permForm.fromDate, 'MMM d, yyyy')}</Text>
                </Pressable>
                {activeDateField === 'fromDate' && (
                  <DateTimePicker
                    value={permForm.fromDate}
                    mode="date"
                    display="default"
                    onChange={(_: any, selected?: Date) => {
                      setActiveDateField(null);
                      if (selected) setPermForm((f) => ({ ...f, fromDate: selected }));
                    }}
                  />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.inputLabel, { color: palette.textMuted }]}>To date</Text>
                <Pressable
                  onPress={() => setActiveDateField(activeDateField === 'toDate' ? null : 'toDate')}
                  style={[
                    styles.input,
                    { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', justifyContent: 'center' },
                  ]}>
                  <Text style={{ color: palette.text }}>{format(permForm.toDate, 'MMM d, yyyy')}</Text>
                </Pressable>
                {activeDateField === 'toDate' && (
                  <DateTimePicker
                    value={permForm.toDate}
                    mode="date"
                    display="default"
                    onChange={(_: any, selected?: Date) => {
                      setActiveDateField(null);
                      if (selected) setPermForm((f) => ({ ...f, toDate: selected }));
                    }}
                  />
                )}
              </View>
            </View>

            {/* TIME FRAME — for a same-day One-Time request, or always for
                Recurring (it needs a daily time window regardless of the
                date range it applies over) */}
            {(permForm.type === 'RECURRING' ||
              (permForm.type === 'ONE_TIME' && isSameDay(permForm.fromDate, permForm.toDate))) && (
              <View style={styles.modalRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: palette.textMuted }]}>From time</Text>
                  <Pressable
                    onPress={() => setActiveDateField(activeDateField === 'fromTime' ? null : 'fromTime')}
                    style={[
                      styles.input,
                      { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', justifyContent: 'center' },
                    ]}>
                    <Text style={{ color: palette.text }}>{format(permForm.fromTime, 'h:mm a')}</Text>
                  </Pressable>
                  {activeDateField === 'fromTime' && (
                    <DateTimePicker
                      value={permForm.fromTime}
                      mode="time"
                      display="default"
                      onChange={(_: any, selected?: Date) => {
                        setActiveDateField(null);
                        if (selected) setPermForm((f) => ({ ...f, fromTime: selected }));
                      }}
                    />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: palette.textMuted }]}>To time</Text>
                  <Pressable
                    onPress={() => setActiveDateField(activeDateField === 'toTime' ? null : 'toTime')}
                    style={[
                      styles.input,
                      { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', justifyContent: 'center' },
                    ]}>
                    <Text style={{ color: palette.text }}>{format(permForm.toTime, 'h:mm a')}</Text>
                  </Pressable>
                  {activeDateField === 'toTime' && (
                    <DateTimePicker
                      value={permForm.toTime}
                      mode="time"
                      display="default"
                      onChange={(_: any, selected?: Date) => {
                        setActiveDateField(null);
                        if (selected) setPermForm((f) => ({ ...f, toTime: selected }));
                      }}
                    />
                  )}
                </View>
              </View>
            )}

            {/* SCHEDULE DAYS — only for Recurring */}
            {permForm.type === 'RECURRING' && (
              <View style={{ marginBottom: 6 }}>
                <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Days of week</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {DAYS_OF_WEEK.map((day) => {
                    const isSelected = permForm.scheduleDays.includes(day.value);
                    return (
                      <Pressable
                        key={day.value}
                        onPress={() =>
                          setPermForm((f) => ({
                            ...f,
                            scheduleDays: isSelected
                              ? f.scheduleDays.filter((d) => d !== day.value)
                              : [...f.scheduleDays, day.value].sort(),
                          }))
                        }
                        style={[
                          styles.dayChip,
                          { backgroundColor: isSelected ? '#005EC4' : (isDark ? '#2C2C2E' : '#F1F5F9') },
                        ]}>
                        <Text style={{ fontFamily: 'NunitoBold', fontSize: 13, color: isSelected ? '#FFFFFF' : palette.textMuted }}>
                          {day.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Reason</Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9', color: palette.text },
              ]}
              placeholder="Explain the reason for this request…"
              placeholderTextColor={palette.textMuted}
              multiline
              value={permForm.reason}
              onChangeText={(v) => setPermForm((f) => ({ ...f, reason: v }))}
            />

            {permError && (
              <Text style={{ color: '#EF4444', fontSize: 12, marginTop: 8 }}>{permError}</Text>
            )}

            <TouchableOpacity
              style={[styles.modalSubmitBtn, createPermission.isPending && { opacity: 0.6 }]}
              activeOpacity={0.8}
              disabled={createPermission.isPending}
              onPress={() => {
                if (!permForm.title.trim() || !permForm.reason.trim()) {
                  setPermError('Please fill in a title and reason.');
                  return;
                }
                if (permForm.toDate < permForm.fromDate) {
                  setPermError('To date must be on or after the from date.');
                  return;
                }
                if (permForm.type === 'RECURRING' && permForm.scheduleDays.length === 0) {
                  setPermError('Select at least one day for a recurring permission.');
                  return;
                }
                const sameDayOneTime =
                  permForm.type === 'ONE_TIME' && isSameDay(permForm.fromDate, permForm.toDate);
                const needsTimeWindow = permForm.type === 'RECURRING' || sameDayOneTime;
                if (needsTimeWindow && permForm.toTime <= permForm.fromTime) {
                  setPermError('To time must be after the from time.');
                  return;
                }
                setPermError(null);
                createPermission.mutate(
                  {
                    studentId,
                    title: permForm.title.trim(),
                    reason: permForm.reason.trim(),
                    permissionType: permForm.type,
                    fromDate: format(permForm.fromDate, 'yyyy-MM-dd'),
                    toDate: format(permForm.toDate, 'yyyy-MM-dd'),
                    fromTime: needsTimeWindow ? format(permForm.fromTime, 'HH:mm') : undefined,
                    toTime: needsTimeWindow ? format(permForm.toTime, 'HH:mm') : undefined,
                    scheduleDays: permForm.type === 'RECURRING' ? permForm.scheduleDays : undefined,
                  },
                  {
                    onSuccess: () => {
                      queryClient.invalidateQueries({
                        queryKey: ['parent', 'student', studentId, 'permissions'],
                      });
                      setPermModalOpen(false);
                      setPermForm({
                        type: 'ONE_TIME',
                        title: '',
                        fromDate: new Date(),
                        toDate: new Date(),
                        fromTime: new Date(),
                        toTime: new Date(),
                        reason: '',
                        scheduleDays: [],
                      });
                    },
                    onError: (err: any) => {
                      setPermError(err?.message || 'Failed to submit request. Please try again.');
                    },
                  }
                );
              }}>
              <Text style={styles.modalSubmitText}>
                {createPermission.isPending ? 'Submitting…' : 'Submit Request'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={() => {
                setPermError(null);
                setPermModalOpen(false);
              }}>
              <Text style={[styles.modalCancelText, { color: palette.textMuted }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Permission detail modal ── */}
      <Modal
        visible={!!viewingPermission}
        transparent
        animationType="slide"
        onRequestClose={() => setViewingPermission(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setViewingPermission(null)} />
          {viewingPermission && (
            <View style={[styles.modalSheet, { backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF' }]}>
              <View style={styles.modalHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 4 }]}>
                  {viewingPermission.title || 'Permission Request'}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        (viewingPermission.status === 'APPROVED'
                          ? '#10B981'
                          : viewingPermission.status === 'PENDING'
                            ? '#F59E0B'
                            : viewingPermission.status === 'REJECTED'
                              ? '#EF4444'
                              : '#94A3B8') + '18',
                    },
                  ]}>
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color:
                          viewingPermission.status === 'APPROVED'
                            ? '#10B981'
                            : viewingPermission.status === 'PENDING'
                              ? '#F59E0B'
                              : viewingPermission.status === 'REJECTED'
                                ? '#EF4444'
                                : '#94A3B8',
                      },
                    ]}>
                    {viewingPermission.status}
                  </Text>
                </View>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: '70%' }}>
                <View style={[styles.pillRow, { backgroundColor: isDark ? '#2C2C2E' : '#F1F5F9' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 0 }]}>From</Text>
                    <Text style={{ color: palette.text, fontFamily: 'NunitoBold' }}>
                      {shortDate(viewingPermission.fromDate)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 0 }]}>To</Text>
                    <Text style={{ color: palette.text, fontFamily: 'NunitoBold' }}>
                      {shortDate(viewingPermission.toDate)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 0 }]}>Requested by</Text>
                    <Text style={{ color: palette.text, fontFamily: 'NunitoBold' }}>
                      {viewingPermission.requestedBy === 'PARENT'
                        ? 'You'
                        : viewingPermission.requestedBy === 'TEACHER'
                          ? 'Teacher'
                          : 'School'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Time</Text>
                <Text style={{ color: palette.text, fontFamily: 'NunitoBold' }}>
                  {viewingPermission.fromTime && viewingPermission.toTime
                    ? `${viewingPermission.fromTime} - ${viewingPermission.toTime}`
                    : 'All day'}
                </Text>

                {viewingPermission.permissionType === 'RECURRING' && (
                  <>
                    <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Days</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {DAYS_OF_WEEK.map((day) => {
                        const isOn = (viewingPermission.schedule?.days ?? []).includes(day.value);
                        return (
                          <View
                            key={day.value}
                            style={[
                              styles.dayChip,
                              { backgroundColor: isOn ? '#005EC4' : (isDark ? '#2C2C2E' : '#F1F5F9') },
                            ]}>
                            <Text style={{ fontFamily: 'NunitoBold', fontSize: 13, color: isOn ? '#FFFFFF' : palette.textMuted }}>
                              {day.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Reason</Text>
                <Text style={{ color: palette.text, fontFamily: 'Nunito', fontSize: 14, lineHeight: 20 }}>
                  {viewingPermission.reason || '—'}
                </Text>

                {!!viewingPermission.remarks && (
                  <>
                    <Text style={[styles.inputLabel, { color: palette.textMuted }]}>
                      {viewingPermission.status === 'REJECTED' ? 'Reason for decline' : 'Remarks'}
                    </Text>
                    <Text style={{ color: palette.text, fontFamily: 'Nunito', fontSize: 14, lineHeight: 20 }}>
                      {viewingPermission.remarks}
                    </Text>
                  </>
                )}
              </ScrollView>

              <TouchableOpacity
                style={[styles.modalCancelBtn, { marginTop: 16 }]}
                onPress={() => setViewingPermission(null)}>
                <Text style={[styles.modalCancelText, { color: palette.textMuted }]}>Close</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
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
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },

  // Summary strip
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 0,
  },
  summaryAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    flexShrink: 0,
  },
  summaryAvatarInitial: { fontFamily: 'Cabinet-Black', fontSize: 20 },
  summaryStat: { flex: 1, alignItems: 'center' },
  summaryStatNum: { fontFamily: 'Cabinet-Black', fontSize: 22, letterSpacing: -0.5 },
  summaryStatLabel: { fontFamily: 'Nunito', fontSize: 10, marginTop: 2 },
  summaryDivider: { width: StyleSheet.hairlineWidth, height: 32, marginHorizontal: 4 },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  tabLabel: { fontFamily: 'NunitoSemiBold', fontSize: 14 },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#005EC4',
  },

  // Subjects tab
  groupHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupLabel: {
    fontFamily: 'MontserratBlack',
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  subjCommentBox: { paddingHorizontal: 20, paddingVertical: 10 },
  subjRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 14,
  },
  subjLeft: { flex: 1 },
  subjBarTrack: { height: 3, borderRadius: 2, overflow: 'hidden', marginBottom: 6 },
  subjBarFill: { height: '100%', borderRadius: 2 },
  subjNameRow: { flexDirection: 'row', alignItems: 'center' },
  subjName: { fontFamily: 'NunitoBold', fontSize: 16 },
  subjComment: { fontFamily: 'Nunito', fontSize: 13, marginTop: 2 },
  subjGradePill: {
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 52,
  },
  subjGradeNum: { fontFamily: 'Cabinet-Bold', fontSize: 15, letterSpacing: -0.3 },
  subjGradeLetter: { fontFamily: 'NunitoBold', fontSize: 11, marginTop: 1 },

  // Attendance tab
  attColumn: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  attRateCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  attRateCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  attRateNum: { fontFamily: 'Cabinet-Black', fontSize: 42, letterSpacing: -1 },
  attRateLabel: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  riskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 5,
  },
  riskText: { fontFamily: 'NunitoBold', fontSize: 12 },
  attCountsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
  },
  attCountItem: { flex: 1, alignItems: 'center' },
  attCountNum: { fontFamily: 'NunitoBlack', fontSize: 20 },
  attCountLabel: { fontFamily: 'Nunito', fontSize: 10, marginTop: 2 },
  attGridCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  gridTitle: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayCell: { width: (SW - 32 - 8 * 13) / 14, alignItems: 'center', gap: 3 },
  dayLabel: { fontSize: 8, fontFamily: 'NunitoBold', textTransform: 'uppercase' },
  dayDot: { width: 22, height: 22, borderRadius: 11 },
  dayNum: { fontSize: 8, fontFamily: 'Nunito' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: 'Nunito', fontSize: 11 },

  // Discipline tab
  conductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  conductLeft: { flex: 1 },
  conductNum: { fontFamily: 'Cabinet-Black', fontSize: 40, letterSpacing: -1 },
  conductLabel: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  conductStatus: { fontFamily: 'NunitoBold', fontSize: 13 },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  permDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  permTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  permReason: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  permDates: { fontFamily: 'Nunito', fontSize: 11, marginTop: 3 },

  // Reports tab
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  reportIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  reportTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  reportDate: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  reportScore: { fontFamily: 'Cabinet-Bold', fontSize: 18, letterSpacing: -0.3 },

  // Shared
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionLabel: { fontFamily: 'NunitoBold', fontSize: 14 },
  sectionCount: { fontFamily: 'Nunito', fontSize: 13 },
  statusPill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  statusPillText: {
    fontFamily: 'NunitoBold',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  loadingRow: { paddingVertical: 32, alignItems: 'center' },
  emptyRow: { alignItems: 'center', paddingVertical: 40, gap: 6 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 14 },

  // Sanctions
  sanctionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  sanctionTypePill: {
    width: 82,
    borderRadius: 8,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sanctionTypeText: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  sanctionReason: { fontFamily: 'NunitoSemiBold', fontSize: 13, lineHeight: 18 },
  sanctionMeta: { fontFamily: 'Nunito', fontSize: 11, marginTop: 3 },

  // Request permission button
  requestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  requestBtnText: { fontFamily: 'NunitoBold', fontSize: 12, color: '#005EC4' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3, marginBottom: 20 },
  inputLabel: { fontFamily: 'NunitoSemiBold', fontSize: 12, marginBottom: 6, marginTop: 14 },
  input: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'Nunito',
    fontSize: 14,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  modalRow: { flexDirection: 'row', gap: 12 },
  pillRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    marginBottom: 4,
  },
  modalSubmitBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 24,
    backgroundColor: '#005EC4',
  },
  modalSubmitText: { fontFamily: 'NunitoBold', fontSize: 15, color: 'white' },
  modalCancelBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  modalCancelText: { fontFamily: 'NunitoSemiBold', fontSize: 14 },
  typeToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 10,
  },
  typeToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },

  // Reports / file list
  emptySubText: {
    fontFamily: 'Nunito',
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 32,
    marginTop: 4,
    opacity: 0.7,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
  },
  fileIconBox: {
    width: 48,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: 2,
  },
  fileExt: { fontFamily: 'NunitoBlack', fontSize: 8, color: '#EF4444', letterSpacing: 0.5 },
  fileInfo: { flex: 1 },
  fileName: { fontFamily: 'NunitoBold', fontSize: 14 },
  fileMeta: { fontFamily: 'Nunito', fontSize: 12, marginTop: 3 },
  fileOpenBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
