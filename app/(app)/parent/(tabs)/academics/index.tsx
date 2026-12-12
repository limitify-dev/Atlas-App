import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, LayoutAnimation, RefreshControl, ScrollView, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Path } from 'react-native-svg';
import { format } from 'date-fns';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { FadeRing } from '@/components/fluent/FadeRing';
import { TopicHeader } from '@/components/fluent/TopicHeader';
import { PinnedTitle, PINNED_TITLE_HEIGHT } from '@/components/fluent/PinnedTitle';
import { useTheme } from '@/context/ThemeContext';
import { LinearGradient } from 'expo-linear-gradient';
import { parentService, ChildPerformance } from '@/api/services/parent.service';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { PermissionService } from '@/api/services/permissions.service';
import { academicsService } from '@/api/services/academics.service';
import { Avatar, T, shadow, space, tick, titleCase } from '@/components/fluent';

// Each child keeps one colour everywhere on this screen, so two children never get mixed up.
const CHILD_COLORS = ['#2563EB', '#F97316', '#14B8A6', '#A855F7'];

type Row = Record<string, any>;
const short = (n?: string | null) => titleCase(n ?? '').split(' ')[0];
const day0 = () => new Date().setHours(0, 0, 0, 0);

/** Latest and previous term averages + the latest term's subject marks for one child. */
function summarise(p?: ChildPerformance) {
  if (!p || !p.subjects.length) return null;
  const terms = Array.from(new Set(p.subjects.map((s) => s.term))).sort().reverse();
  const avgOf = (t?: string) => {
    const rows = p.subjects.filter((s) => s.term === t);
    return rows.length ? rows.reduce((a, s) => a + s.percentage, 0) / rows.length : null;
  };
  const latest = p.subjects.filter((s) => s.term === terms[0]);
  const prevMap = new Map(p.subjects.filter((s) => s.term === terms[1]).map((s) => [s.subjectId, s.percentage]));
  const avg = avgOf(terms[0])!;
  const prev = avgOf(terms[1]);
  const sorted = [...latest].sort((a, b) => b.percentage - a.percentage);
  return {
    term: terms[0],
    avg: Math.round(avg),
    delta: prev != null ? Math.round(avg) - Math.round(prev) : null,
    subjects: latest.map((s) => ({ id: s.subjectId, name: s.name, pct: Math.round(s.percentage), prev: prevMap.has(s.subjectId) ? Math.round(prevMap.get(s.subjectId)!) : null })),
    best: sorted[0],
    focus: sorted.length > 1 ? sorted[sorted.length - 1] : null,
  };
}


export default function ParentAcademics() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const queryClient = useQueryClient();
  const { data: children = [] } = useParentChildren();
  const [refreshing, setRefreshing] = useState(false);
  const many = children.length > 1;
  const ids = children.map((c) => c.id).join(',');
  const colorOf = useCallback((id: string) => CHILD_COLORS[Math.max(0, children.findIndex((c) => c.id === id)) % CHILD_COLORS.length], [children]);

  const { data: perf = [] } = useQuery({ queryKey: ['parent', 'academics', 'performance-all'], queryFn: () => parentService.getMyPerformance(), staleTime: 300_000 });
  const { data: exams = [] } = useQuery({ queryKey: ['parent', 'academics', 'exams-all'], queryFn: () => academicsService.getExamSchedule({ limit: 60 }) as Promise<Row[]>, staleTime: 300_000 });
  const { data: consult } = useQuery({
    queryKey: ['parent', 'academics', 'consultation-open'],
    queryFn: () => academicsService.getConsultationSlots({ limit: 40 }),
    staleTime: 300_000,
  });
  const { data: assignments = [] } = useQuery({ queryKey: ['parent', 'academics', 'assignments-all'], queryFn: () => academicsService.getAssignments({ limit: 80 }) as Promise<Row[]>, staleTime: 300_000 });
  const { data: reports = [] } = useQuery({ queryKey: ['parent', 'academics', 'reports-all'], queryFn: () => academicsService.getReportCards({ limit: 40 }) as Promise<Row[]>, staleTime: 300_000 });

  // Campus attendance, conduct points/records and permissions for every child, in one query.
  const { data: life = {} } = useQuery({
    queryKey: ['parent', 'academics', 'life', ids],
    enabled: children.length > 0,
    staleTime: 300_000,
    queryFn: async () => {
      const out: Record<string, { entries: Row[]; points: number | null; records: Row[]; permissions: Row[] }> = {};
      await Promise.all(children.map(async (c) => {
        const [a, p, r, perm] = await Promise.allSettled([
          AttendanceService.getAttendanceRecords({ studentId: c.id, limit: 60 } as any),
          ConductService.getStudentPoints(c.id),
          ConductService.getStudentConductRecords(c.id, { limit: 5 } as any),
          PermissionService.getPermissions({ studentId: c.id, limit: 5 }),
        ]);
        out[c.id] = {
          entries: a.status === 'fulfilled' ? (a.value.data as Row[]) : [],
          points: p.status === 'fulfilled' ? p.value.currentPoints : null,
          records: r.status === 'fulfilled' ? (r.value.data as Row[]) : [],
          permissions: perm.status === 'fulfilled' ? (perm.value.data as Row[]) : [],
        };
      }));
      return out;
    },
  });

  const results = useMemo(() => children.map((c) => ({ child: c, s: summarise(perf.find((p) => p.studentId === c.id)) })), [children, perf]);
  const examCount = useMemo(() => new Set(exams.filter((e) => new Date(e.examDate ?? e.date).getTime() >= day0()).map((e) => e.examId ?? e.id)).size, [exams]);

  // Last 20 weekdays as present / late / absent / none, plus the rate over days that have a result.
  const attendance = useMemo(() => {
    const days: Date[] = [];
    for (let d = new Date(); days.length < 20; d.setDate(d.getDate() - 1)) if (d.getDay() % 6 !== 0) days.unshift(new Date(d));
    const key = (d: Date) => format(d, 'yyyy-MM-dd');
    return Object.fromEntries(children.map((c) => {
      const byDay = new Map<string, string>();
      (life[c.id]?.entries ?? []).forEach((e) => byDay.set(format(new Date(e.date), 'yyyy-MM-dd'), e.status));
      const cells = days.map((d) => ({ d, st: byDay.get(key(d)) ?? 'NONE' }));
      const seen = cells.filter((x) => x.st !== 'NONE');
      const ok = seen.filter((x) => x.st === 'PRESENT' || x.st === 'LATE' || x.st === 'EXCUSED').length;
      return [c.id, { cells, rate: seen.length ? Math.round((ok / seen.length) * 100) : null, absent: seen.filter((x) => x.st === 'ABSENT').length, late: seen.filter((x) => x.st === 'LATE').length }];
    }));
  }, [children, life]);

  const family = results.filter((r) => r.s);
  const familyAvg = family.length ? Math.round(family.reduce((a, r) => a + r.s!.avg, 0) / family.length) : null;
  // Performance rows: lowest average first, so a child who is struggling is always in view.
  const [showAllPerf, setShowAllPerf] = useState(false);
  const sortedPerf = useMemo(() => [...results].sort((x, y) => (x.s?.avg ?? 101) - (y.s?.avg ?? 101)), [results]);
  const shownPerf = showAllPerf ? sortedPerf : sortedPerf.slice(0, 3);

  // Conduct rows: pending permissions first, then lowest conduct points.
  const [showAllConduct, setShowAllConduct] = useState(false);
  const conductLabel = (pts: number | null) => (pts == null ? 'No record' : pts >= 90 ? 'Excellent' : pts >= 70 ? 'Good' : 'Needs care');
  const sortedConduct = useMemo(() => {
    const pend = (id: string) => (life[id]?.permissions ?? []).filter((p) => p.status === 'PENDING').length;
    return [...children].sort((x, y) => (pend(y.id) > 0 ? 1 : 0) - (pend(x.id) > 0 ? 1 : 0) || (life[x.id]?.points ?? 101) - (life[y.id]?.points ?? 101));
  }, [children, life]);
  const shownConduct = showAllConduct ? sortedConduct : sortedConduct.slice(0, 3);

  // Attendance rows: lowest rate first so children needing attention are always visible.
  const [showAllAtt, setShowAllAtt] = useState(false);
  const sortedAttendance = useMemo(
    () => [...children].sort((x, y) => (attendance[x.id]?.rate ?? 101) - (attendance[y.id]?.rate ?? 101)),
    [children, attendance],
  );
  const shownAttendance = showAllAtt ? sortedAttendance : sortedAttendance.slice(0, 3);
  const needAttention = children.filter((c) => { const a = attendance[c.id]; return a && a.rate != null && (a.rate < 80 || a.absent >= 3); }).length;
  const onTrack = children.filter((c) => { const a = attendance[c.id]; return !a || a.rate == null || (a.rate >= 80 && a.absent < 3); }).length;
  const rates = children.map((c) => attendance[c.id]?.rate).filter((x): x is number => x != null);
  const familyRate = rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null;
  const pendingPerms = children.reduce((n, c) => n + (life[c.id]?.permissions ?? []).filter((p) => p.status === 'PENDING').length, 0);

  const headline = useMemo(() => {
    const first = (id: string) => short(children.find((c) => c.id === id)?.firstName);
    const low = family.find((r) => r.s!.avg < 50);
    const falling = family.find((r) => (r.s!.delta ?? 0) <= -3);
    const poorAtt = children.find((c) => (attendance[c.id]?.rate ?? 100) < 80);
    const title = !family.length ? 'No results yet' : low ? `${first(low.child.id)} needs support` : poorAtt ? `${first(poorAtt.id)}’s attendance is low` : falling ? `${first(falling.child.id)}’s results slipped` : family.every((r) => r.s!.avg >= 70) ? 'A strong term so far' : 'Steady progress this term';
    const bits = [familyAvg != null ? `Family average ${familyAvg}%` : null, familyRate != null ? `attendance ${familyRate}%` : null, examCount ? `${examCount} exam${examCount === 1 ? '' : 's'} coming up` : null].filter(Boolean);
    return { title, text: bits.length ? `${bits.join(' · ')}.` : 'Marks and attendance will appear here as the school publishes them.' };
  }, [family, children, attendance, familyAvg, familyRate, examCount]);

  const go = (route: string, params?: Record<string, string>) => { tick(); router.push({ pathname: route as any, params }); };
  const openChild = (id: string) => go('/(app)/parent/academics/student', { studentId: id });
  const openTo = (screen: 'subjects' | 'attendance' | 'discipline', id: string) => go(`/(app)/parent/academics/${screen}`, { studentId: id });

  const scrollRef = useRef<ScrollView>(null);
  const { width: vw } = useWindowDimensions();
  const { onScroll, mark, reveal, setBaseY, baseY, ys, scrollY } = useScrollReveal();
  const jump = (k: string) => { tick(); scrollRef.current?.scrollTo({ y: Math.max(0, (baseY ?? 0) + (ys.current[k] ?? 0) - 70), animated: true }); };

  const pts = children.map((c) => life[c.id]?.points).filter((x): x is number => x != null);
  const minPts = pts.length ? Math.min(...pts) : null;
  const conductWord = pendingPerms ? `${pendingPerms} pending` : minPts == null ? '—' : minPts >= 90 ? 'Excellent' : minPts >= 70 ? 'Good' : 'Needs care';
  const pills = [
    { k: 'performance', label: 'Performance', value: familyAvg == null ? '—' : familyAvg >= 80 ? 'Excellent' : familyAvg >= 65 ? 'Good' : familyAvg >= 50 ? 'Fair' : 'Poor', gauge: familyAvg, sf: 'chart.bar.fill', tint: '#34C759' },
    { k: 'attendance', label: 'Attendance', value: familyRate != null ? `${familyRate}%` : '—', sf: 'calendar', tint: '#2563EB' },
    { k: 'conduct', label: 'Conduct', value: conductWord, sf: 'checkmark.shield.fill', tint: '#A855F7' },
    { k: 'reports', label: 'Reports', value: reports.length ? `${reports.length} published` : 'None yet', sf: 'doc.text.fill', tint: '#F97316' },
  ];


  const refresh = async () => {
    setRefreshing(true);
    await queryClient.resetQueries({ queryKey: ['parent', 'academics'], exact: false });
    setRefreshing(false);
  };

  const card = [{ borderRadius: 16, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const hairline = { height: 1, backgroundColor: palette.cardBorder };
  const link = (title: string, onPress?: () => void) => (
    <TouchableOpacity activeOpacity={0.6} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.xl, marginBottom: space.sm }}>
      <T style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: isDark ? palette.text : palette.navy }}>{title}</T>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} /> : null}
    </TouchableOpacity>
  );
  const only = (to: string) => (children.length === 1 ? () => go(to, { studentId: children[0].id }) : undefined);
  const openConsult = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const up = (consult?.items ?? [])
      .map((it: any) => ({ ...it, when: new Date(`${String(it.date).slice(0, 10)}T00:00:00`) }))
      .filter((it: any) => !Number.isNaN(+it.when) && +it.when >= +today)
      .sort((a: any, b: any) => +a.when - +b.when || String(a.startTime).localeCompare(String(b.startTime)));
    if (!up.length) return null;
    const first = up[0].when as Date;
    const rows = up.filter((it: any) => +it.when === +first);
    const days = Math.round((+first - +today) / 86400000);
    return { when: first, rows, days, location: rows[0].location as string | null };
  }, [consult]);
  // Exams, tests and assignments in one timeline; every child gets their own card, even in the same class
  const upcomingExams = useMemo(() => {
    const t0 = day0();
    const horizon = t0 + 30 * 864e5;
    type A = { id: string; kind: string; due: boolean; subject: string; title: string; when: Date; studentId: string | null; name: string };
    const map = new Map<string, A>();
    const add = (key: string, kind: string, due: boolean, e: Row, whenRaw: any) => {
      const when = new Date(whenRaw);
      if (Number.isNaN(+when) || +when < t0 || +when > horizon) return;
      const nm = short(String(e.studentName ?? '').split(' ')[0]);
      const sid = e.studentId ? String(e.studentId) : children.find((c) => short(c.firstName) === nm)?.id ?? null;
      const k = `${key}:${sid ?? nm}`;
      if (!map.has(k)) map.set(k, { id: k, kind, due, subject: String(e.subject ?? 'General'), title: String(e.title ?? '').replace(/^\[Demo\]\s*/, ''), when, studentId: sid, name: nm });
    };
    exams.forEach((e) => add(`exam:${e.examId ?? e.id}`, /\b(test|quiz)\b/i.test(String(e.title)) ? 'Test' : 'Exam', false, e, e.examDate ?? e.date));
    assignments.forEach((a) => {
      if (String(a.status).toUpperCase() !== 'PENDING') return;
      const t = String(a.type ?? 'HOMEWORK').toUpperCase();
      const kind = ({ TEST: 'Test', QUIZ: 'Quiz', EXAM: 'Exam', PROJECT: 'Project', CLASSWORK: 'Classwork', HOMEWORK: 'Homework' } as Record<string, string>)[t] ?? 'Assignment';
      add(`as:${a.assignmentId ?? a.id}`, kind, !['TEST', 'QUIZ', 'EXAM'].includes(t), a, a.dueDate ?? a.date);
    });
    return [...map.values()].sort((x, y) => +x.when - +y.when);
  }, [exams, assignments, children]);
  const who = (c: (typeof children)[number]) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
      <View style={{ borderRadius: 18, borderWidth: 2, borderColor: colorOf(c.id) }}>
        <Avatar name={c.fullName || c.firstName} uri={c.photoUrl} size={30} />
      </View>
      <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{short(c.firstName)}</T>
    </View>
  );
  const dotColor = (st: string) => (st === 'PRESENT' ? '#34C759' : st === 'LATE' ? '#FF9500' : st === 'ABSENT' ? '#FF3B30' : st === 'EXCUSED' ? '#5AC8FA' : palette.cardTertiary);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      {/* Soft colour wash so the glass has something to refract */}
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />
      <Animated.ScrollView
        ref={scrollRef as any}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingTop: insets.top + PINNED_TITLE_HEIGHT, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} progressViewOffset={insets.top} />}>
        <TopicHeader pills={pills} onPress={jump} />

        {children.length === 0 ? (
          <T variant="body" tone="muted" style={{ marginHorizontal: space.xl, marginTop: space.xl }}>No children are linked to your account yet. Please contact the school.</T>
        ) : (
          <View style={{ paddingHorizontal: space.xl }} onLayout={(e) => setBaseY(e.nativeEvent.layout.y)}>
            <T style={{ fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4, marginTop: space.xl }}>{headline.title}</T>
            <T variant="body" tone="muted" style={{ marginTop: 6, fontSize: 17, lineHeight: 24 }}>{headline.text}</T>

            {/* Open consultation */}
            {openConsult ? (
              <View style={{ marginTop: space.xl }}>
                <View style={card}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: space.lg }}>
                    <View style={[{ width: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: isDark ? '#1C2230' : '#FFFFFF', borderWidth: 1, borderColor: palette.cardBorder }]}>
                      <View style={{ backgroundColor: '#FF3B30', alignItems: 'center', paddingVertical: 2 }}>
                        <T style={{ fontSize: 10, lineHeight: 13, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.6 }}>{format(openConsult.when, 'MMM').toUpperCase()}</T>
                      </View>
                      <View style={{ alignItems: 'center', paddingVertical: 4 }}>
                        <T style={{ fontSize: 24, lineHeight: 28, fontWeight: '700', color: palette.text }}>{format(openConsult.when, 'd')}</T>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">Consultation day</T>
                      <T variant="caption" tone="muted" numberOfLines={1}>{format(openConsult.when, 'EEEE')}{openConsult.location ? ` · ${openConsult.location}` : ''}</T>
                    </View>
                    <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, backgroundColor: palette.primarySoft }}>
                      <T style={{ fontSize: 12, lineHeight: 15, fontWeight: '700', color: palette.primary }}>{openConsult.days === 0 ? 'Today' : openConsult.days === 1 ? 'Tomorrow' : `In ${openConsult.days} days`}</T>
                    </View>
                  </View>
                  {openConsult.rows.map((r: any) => (
                    <View key={r.id}>
                      <View style={hairline} />
                      <TouchableOpacity activeOpacity={0.6} onPress={() => go('/(app)/parent/academics/consultation-day', { studentId: r.studentId })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.lg, paddingVertical: 12 }}>
                        <View style={{ flex: 1 }}>
                          <T variant="bodyStrong" numberOfLines={1}>{short(String(r.studentName || '').split(' ')[0])}</T>
                          <T variant="caption" tone="muted" numberOfLines={1}>{r.teacherName}</T>
                        </View>
                        <T variant="bodyStrong" style={{ color: palette.primary }}>{r.startTime}{r.endTime ? ` – ${r.endTime}` : ''}</T>
                        <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Upcoming exams carousel */}
            {upcomingExams.length ? (() => {
              const shown = upcomingExams.slice(0, 6);
              const single = shown.length === 1;
              const cardW = single ? vw - space.xl * 2 : Math.round(vw * 0.72);
              const more = upcomingExams.length > 6;
              return (
                <View style={{ marginTop: space.xl }}>
                  {link('Upcoming assessments', () => go('/(app)/parent/academics/exam-schedule'))}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    decelerationRate="fast"
                    snapToInterval={cardW + 12}
                    snapToAlignment="start"
                    style={{ marginHorizontal: -space.xl }}
                    contentContainerStyle={{ paddingHorizontal: space.xl, gap: 12 }}>
                    {shown.map((x) => {
                      const days = Math.round((+x.when - day0()) / 864e5);
                      const soon = days <= 2;
                      return (
                        <TouchableOpacity key={x.id} activeOpacity={0.85} onPress={() => go('/(app)/parent/academics/exam-schedule', x.studentId ? { studentId: x.studentId } : undefined)} style={[card, { width: cardW, padding: space.lg, gap: 12 }]}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View style={{ width: 48, borderRadius: 11, overflow: 'hidden', backgroundColor: isDark ? '#1C2230' : '#FFFFFF', borderWidth: 1, borderColor: palette.cardBorder }}>
                              <View style={{ backgroundColor: '#FF3B30', alignItems: 'center', paddingVertical: 1 }}>
                                <T style={{ fontSize: 9, lineHeight: 12, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.6 }}>{format(x.when, 'MMM').toUpperCase()}</T>
                              </View>
                              <View style={{ alignItems: 'center', paddingVertical: 3 }}>
                                <T style={{ fontSize: 22, lineHeight: 26, fontWeight: '700', color: palette.text }}>{format(x.when, 'd')}</T>
                              </View>
                            </View>
                            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, backgroundColor: soon ? 'rgba(255,149,0,0.16)' : palette.primarySoft }}>
                              <T style={{ fontSize: 12, lineHeight: 15, fontWeight: '700', color: soon ? '#FF9500' : palette.primary }}>{x.due ? (days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`) : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</T>
                            </View>
                          </View>
                          <View>
                            <T style={{ fontSize: 12, lineHeight: 15, fontWeight: '700', letterSpacing: 0.4, color: palette.textSecondary, marginBottom: 3 }}>{x.kind.toUpperCase()}</T>
                            <T style={{ fontSize: 18, lineHeight: 23, fontWeight: '700', color: palette.text }} numberOfLines={1}>{x.subject}</T>
                            <T variant="caption" tone="muted" numberOfLines={1}>{x.title || x.kind}</T>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            {(() => { const c = children.find((k) => k.id === x.studentId); return c ? <Avatar name={c.fullName || c.firstName} uri={c.photoUrl} size={22} /> : null; })()}
                            <T variant="captionStrong" numberOfLines={1} style={{ color: palette.textSecondary, flex: 1 }}>{x.name} · {format(x.when, 'EEEE')}</T>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                    {more ? (
                      <TouchableOpacity activeOpacity={0.85} onPress={() => go('/(app)/parent/academics/exam-schedule')} style={[card, { width: cardW * 0.6, alignItems: 'center', justifyContent: 'center', gap: 6 }]}>
                        <Ionicons name="arrow-forward-circle" size={30} color={palette.primary} />
                        <T variant="bodyStrong">See all {upcomingExams.length}</T>
                      </TouchableOpacity>
                    ) : null}
                  </ScrollView>
                </View>
              );
            })() : null}

            {/* Performance */}
            <Animated.View {...mark('performance')} style={reveal('performance')}>
              {link('Performance', only('/(app)/parent/academics/subjects'))}
              <View style={card}>
                {shownPerf.map(({ child, s }, i) => (
                  <View key={child.id}>
                    {i > 0 ? <View style={hairline} /> : null}
                    <TouchableOpacity activeOpacity={0.7} onPress={() => openTo('subjects', child.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12 }}>
                      {s ? <FadeRing value={s.avg} color={colorOf(child.id)} size={44} stroke={5} font={14} /> : <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 5, borderColor: palette.cardTertiary }} />}
                      <View style={{ flex: 1, gap: 2 }}>
                        <T variant="bodyStrong" numberOfLines={1}>{short(child.firstName)}</T>
                        {s ? (
                          <T variant="caption" tone="muted" numberOfLines={1}>
                            {s.focus ? `Focus: ${s.focus.name}` : s.term}
                          </T>
                        ) : <T variant="caption" tone="muted">No marks published yet</T>}
                      </View>
                      {s?.delta ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Ionicons name={s.delta > 0 ? 'arrow-up' : 'arrow-down'} size={13} color={s.delta > 0 ? palette.success : palette.warning} />
                          <T variant="captionStrong" style={{ color: s.delta > 0 ? palette.success : palette.warning }}>{Math.abs(s.delta)}</T>
                        </View>
                      ) : null}
                      <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ))}
                {sortedPerf.length > 3 ? (
                  <>
                    <View style={hairline} />
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setShowAllPerf((v) => !v); }}
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12 }}>
                      <T variant="captionStrong" style={{ color: palette.primary }}>{showAllPerf ? 'Show fewer' : `Show all ${sortedPerf.length}`}</T>
                      <Ionicons name={showAllPerf ? 'chevron-up' : 'chevron-down'} size={14} color={palette.primary} />
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </Animated.View>

            {/* Attendance: one card, a row per child (scales to many children) */}
            <Animated.View {...mark('attendance')} style={reveal('attendance')}>
              {link('Attendance', only('/(app)/parent/academics/attendance'))}
              <View style={card}>
                <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm }}>
                  <T variant="bodyStrong">
                    {onTrack} of {children.length} on track{needAttention ? ` · ${needAttention} need${needAttention === 1 ? 's' : ''} attention` : ''}
                  </T>
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 8 }}>
                    {[['Present', '#34C759'], ['Late', '#FF9500'], ['Absent', '#FF3B30']].map(([l, c]) => (
                      <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c }} />
                        <T variant="caption" tone="muted">{l}</T>
                      </View>
                    ))}
                    <T variant="caption" tone="muted" style={{ marginLeft: 'auto' }}>Last 4 weeks</T>
                  </View>
                </View>
                {shownAttendance.map((c) => {
                  const a = attendance[c.id];
                  return (
                    <View key={c.id}>
                      <View style={hairline} />
                      <TouchableOpacity activeOpacity={0.7} onPress={() => openTo('attendance', c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.lg, paddingVertical: 12 }}>
                        <T variant="bodyStrong" numberOfLines={1} style={{ width: 74 }}>{short(c.firstName)}</T>
                        <View style={{ flex: 1, flexDirection: 'row', gap: 2 }}>
                          {a?.cells.map((x, j) => <View key={j} style={{ flex: 1, height: 16, borderRadius: 3, backgroundColor: dotColor(x.st), opacity: x.st === 'NONE' ? 0.5 : 1 }} />)}
                        </View>
                        <T variant="bodyStrong" style={{ width: 46, textAlign: 'right', color: a?.rate != null && a.rate < 80 ? '#FF3B30' : palette.text }}>{a?.rate != null ? `${a.rate}%` : '—'}</T>
                      </TouchableOpacity>
                    </View>
                  );
                })}
                {sortedAttendance.length > 3 ? (
                  <>
                    <View style={hairline} />
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setShowAllAtt((v) => !v); }}
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12 }}>
                      <T variant="captionStrong" style={{ color: palette.primary }}>{showAllAtt ? 'Show fewer' : `Show all ${sortedAttendance.length}`}</T>
                      <Ionicons name={showAllAtt ? 'chevron-up' : 'chevron-down'} size={14} color={palette.primary} />
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </Animated.View>

            {/* Conduct & Permission: one card, a row per child */}
            <Animated.View {...mark('conduct')} style={reveal('conduct')}>
              {link('Conduct & Permission', only('/(app)/parent/academics/discipline'))}
              <View style={card}>
                {shownConduct.map((c, i) => {
                  const l = life[c.id];
                  const pts = l?.points ?? null;
                  const word = conductLabel(pts);
                  const tone = pts == null ? palette.textSecondary : pts >= 90 ? '#34C759' : pts >= 70 ? palette.primary : '#FF9500';
                  const pend = (l?.permissions ?? []).filter((p) => p.status === 'PENDING').length;
                  return (
                    <View key={c.id}>
                      {i > 0 ? <View style={hairline} /> : null}
                      <TouchableOpacity activeOpacity={0.7} onPress={() => openTo('discipline', c.id)} style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 16, gap: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <T variant="bodyStrong" numberOfLines={1}>{short(c.firstName)}</T>
                          {pend > 0 ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: 'rgba(255,149,0,0.16)' }}>
                              <Ionicons name="time-outline" size={12} color="#FF9500" />
                              <T style={{ fontSize: 12, lineHeight: 15, fontWeight: '700', color: '#FF9500' }}>{pend} permission{pend > 1 ? 's' : ''}</T>
                            </View>
                          ) : null}
                          <View style={{ flex: 1 }} />
                          <T variant="captionStrong" style={{ color: tone }}>{word}</T>
                          <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Ionicons name={pts != null && pts < 70 ? 'alert-circle' : 'shield-checkmark'} size={20} color={tone} />
                          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 18 }}>
                            {Array.from({ length: 36 }, (_, k) => {
                              const on = pts != null && k < Math.round((Math.min(pts, 100) / 100) * 36);
                              const f = on ? 0.25 + 0.75 * Math.pow(k / Math.max(1, Math.round((Math.min(pts ?? 0, 100) / 100) * 36) - 1), 1.2) : 1;
                              return <View key={k} style={{ width: 3, height: 18, borderRadius: 1.5, backgroundColor: on ? tone : palette.cardTertiary, opacity: on ? f : 1 }} />;
                            })}
                          </View>
                          <T variant="captionStrong" style={{ width: 44, textAlign: 'right' }}>{pts != null ? pts : '—'}</T>
                        </View>
                      </TouchableOpacity>
                    </View>
                  );
                })}
                {sortedConduct.length > 3 ? (
                  <>
                    <View style={hairline} />
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setShowAllConduct((v) => !v); }}
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12 }}>
                      <T variant="captionStrong" style={{ color: palette.primary }}>{showAllConduct ? 'Show fewer' : `Show all ${sortedConduct.length}`}</T>
                      <Ionicons name={showAllConduct ? 'chevron-up' : 'chevron-down'} size={14} color={palette.primary} />
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </Animated.View>

            {/* Report cards */}
            <Animated.View {...mark('reports')} style={reveal('reports')}>
              {link('Report cards', only('/(app)/parent/academics/report-cards'))}
              <View style={card}>
                {children.map((c, i) => {
                  const rs = reports.filter((x) => String(x.studentId) === c.id && typeof x.score === 'number').sort((x, y) => +new Date(x.date) - +new Date(y.date));
                  const r = rs[rs.length - 1];
                  const prev = rs.length > 1 ? rs[rs.length - 2] : null;
                  const score = r ? Math.round(r.score) : null;
                  const diff = r && prev ? Math.round(r.score - prev.score) : null;
                  const word = score == null ? 'No report yet' : diff != null ? (diff >= 3 ? 'Improving' : diff <= -3 ? 'Declining' : 'Steady') : score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 50 ? 'Fair' : 'Poor';
                  const tone = score == null ? palette.textSecondary : diff != null ? (diff >= 3 ? '#34C759' : diff <= -3 ? '#FF9500' : palette.primary) : score >= 65 ? '#34C759' : score >= 50 ? palette.primary : '#FF9500';
                  const W = 84, H = 34;
                  const pts = rs.map((x, k) => [rs.length === 1 ? W - 4 : 4 + (k * (W - 8)) / (rs.length - 1), H - 4 - (Math.max(0, Math.min(100, x.score)) / 100) * (H - 8)]);
                  return (
                    <View key={c.id}>
                      {i > 0 ? <View style={hairline} /> : null}
                      <TouchableOpacity activeOpacity={0.7} onPress={() => go('/(app)/parent/academics/report-cards', { studentId: c.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 14 }}>
                        <View style={{ flex: 1 }}>
                          <T variant="bodyStrong" numberOfLines={1}>{short(c.firstName)}</T>
                          <T variant="caption" tone="muted" numberOfLines={1}>{r ? `${r.term}${r.grade ? ` · ${r.grade}` : ''}` : 'Nothing published'}</T>
                        </View>
                        {pts.length ? (
                          <Svg width={W} height={H}>
                            {pts.length > 1 ? <Path d={pts.map((q, k) => `${k ? 'L' : 'M'}${q[0]},${q[1]}`).join(' ')} stroke={tone} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : <Path d={`M4,${pts[0][1]} L${W - 4},${pts[0][1]}`} stroke={palette.cardTertiary} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />}
                            <Circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4} fill={tone} stroke={palette.card} strokeWidth={2} />
                          </Svg>
                        ) : null}
                        <View style={{ width: 84, alignItems: 'flex-end' }}>
                          <T style={{ fontSize: 22, lineHeight: 26, fontWeight: '700', color: palette.text }}>{score != null ? `${score}%` : '—'}</T>
                          <T variant="captionStrong" style={{ color: tone }}>{word}</T>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </Animated.View>
          </View>
        )}
      </Animated.ScrollView>
      <PinnedTitle title="Academics" scrollY={scrollY} />
    </View>
  );
}
