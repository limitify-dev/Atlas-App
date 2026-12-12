import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { parentService } from '@/api/services/parent.service';
import { academicsService } from '@/api/services/academics.service';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { ChildAvatar } from '@/components/fluent/ChildAvatar';
import { space, T, tick, titleCase } from '@/components/fluent';
import { classOf, Ion, SubScreen, useChild, useKit } from '@/components/parent/academicsKit';

/** A child's profile hub. Subjects, attendance, discipline and reports each have their own screen. */
export default function ChildHub() {
  const { studentId, tab } = useLocalSearchParams<{ studentId?: string; tab?: string }>();
  const router = useRouter();
  const { card, hairline, palette } = useKit();
  const { child } = useChild(studentId);
  const id = child?.id ?? '';

  // Old links (tab=discipline) go straight to the matching screen.
  React.useEffect(() => {
    const map: Record<string, string> = { subjects: 'subjects', attendance: 'attendance', discipline: 'discipline', reports: 'report-cards' };
    if (tab && map[tab] && studentId) router.replace({ pathname: `/(app)/parent/academics/${map[tab]}` as any, params: { studentId } });
  }, [tab, studentId, router]);

  const q = { enabled: !!id, staleTime: 120_000 };
  const { data: perf } = useQuery({ queryKey: ['parent', 'student', id, 'performance'], queryFn: () => parentService.getMyPerformance({ studentId: id }), ...q });
  const { data: room } = useQuery({ queryKey: ['parent', 'student', id, 'classroom'], queryFn: () => parentService.getMyClassroom(id), ...q });
  const { data: att } = useQuery({ queryKey: ['parent', 'student', id, 'att-analytics'], queryFn: () => AttendanceService.getStudentAnalytics(id, { period: 'term' }), ...q });
  const { data: conduct } = useQuery({ queryKey: ['parent', 'student', id, 'conduct'], queryFn: () => ConductService.getStudentPoints(id), ...q });
  const { data: reports } = useQuery({ queryKey: ['parent', 'student', id, 'report-cards'], queryFn: () => academicsService.getReportCards({ studentId: id, limit: 20 }), ...q });

  const avg = perf?.[0]?.overallAverage != null ? Math.round(perf[0].overallAverage!) : null;
  const subjects = room?.[0]?.courses?.length ?? perf?.[0]?.subjects?.length ?? 0;
  const rate = att?.attendanceRate != null ? Math.round(att.attendanceRate) : null;
  const pts = conduct?.currentPoints ?? null;
  const reportN = Array.isArray(reports) ? reports.length : 0;
  const teacher = room?.[0]?.classTeacher;
  const name = titleCase(child?.fullName || `${child?.firstName ?? ''} ${child?.lastName ?? ''}`);

  const rows: { icon: Ion; tint: string; title: string; sub: string; value: string; to: string }[] = [
    { icon: 'book', tint: '#2563EB', title: 'Subjects', sub: subjects ? `${subjects} subjects and marks` : 'Marks and teachers', value: avg != null ? `${avg}%` : '—', to: 'subjects' },
    { icon: 'calendar', tint: '#0D9488', title: 'Attendance', sub: 'Campus arrivals this term', value: rate != null ? `${rate}%` : '—', to: 'attendance' },
    { icon: 'shield-checkmark', tint: '#8B5CF6', title: 'Discipline', sub: 'Conduct, sanctions and permissions', value: pts != null ? `${pts} pts` : '—', to: 'discipline' },
    { icon: 'document-text', tint: '#F97316', title: 'Report cards', sub: 'Term reports from the school', value: reportN ? `${reportN}` : 'None', to: 'report-cards' },
  ];

  return (
    <SubScreen title={child?.firstName ? titleCase(child.firstName) : 'Student'}>
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <ChildAvatar name={name || 'Student'} gender={child?.gender} photoUrl={child?.photoUrl} size={96} />
        <T style={{ fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.4, marginTop: space.md, textAlign: 'center' }} numberOfLines={2}>{name || 'Student'}</T>
        <T variant="body" tone="muted" style={{ marginTop: 2 }}>{[classOf(child), child?.rollNumber ? `No. ${child.rollNumber}` : null].filter(Boolean).join(' · ')}</T>
      </View>

      <View style={[card, { marginTop: space.xl }]}>
        {rows.map((r, i) => (
          <View key={r.to}>
            {i > 0 ? <View style={hairline(68)} /> : null}
            <TouchableOpacity activeOpacity={0.6} onPress={() => { tick(); router.push({ pathname: `/(app)/parent/academics/${r.to}` as any, params: { studentId: id } }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 14 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: r.tint + '1F' }}>
                <Ionicons name={r.icon} size={20} color={r.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{r.title}</T>
                <T variant="caption" tone="muted" numberOfLines={1}>{r.sub}</T>
              </View>
              <T variant="bodyStrong" style={{ color: palette.textSecondary }}>{r.value}</T>
              <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {teacher ? (
        <>
          <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Class teacher</T>
          <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg }]}>
            <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primary }}>
              <T style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{teacher.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" numberOfLines={1}>{teacher.name}</T>
              <T variant="caption" tone="muted" numberOfLines={1}>{teacher.specialization || 'Class teacher'}</T>
            </View>
            <TouchableOpacity activeOpacity={0.7} onPress={() => { tick(); router.push('/(app)/parent/new-message' as any); }} style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.primarySoft }}>
              <Ionicons name="chatbubble-ellipses" size={15} color={palette.primary} />
              <T variant="captionStrong" style={{ color: palette.primary }}>Message</T>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </SubScreen>
  );
}
