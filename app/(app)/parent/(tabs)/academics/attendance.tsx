import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isWeekend, parseISO, subDays } from 'date-fns';
import { AttendanceService } from '@/api/services/attendance.service';
import { space, T } from '@/components/fluent';
import { Empty, Hero, SubScreen, StatTile, firstName, useChild, useKit } from '@/components/parent/academicsKit';

const COLOR: Record<string, string> = { PRESENT: '#22C55E', LATE: '#F59E0B', ABSENT: '#FF3B30', EXCUSED: '#5AC8FA' };
const LABEL: Record<string, string> = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent', EXCUSED: 'Excused' };

export default function Attendance() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette } = useKit();
  const { child } = useChild(studentId);
  const id = child?.id ?? '';
  const qc = useQueryClient();

  const { data: an, isLoading } = useQuery({ queryKey: ['parent', 'student', id, 'att-analytics'], queryFn: () => AttendanceService.getStudentAnalytics(id, { period: 'term' }), enabled: !!id });
  const { data: recs } = useQuery({ queryKey: ['parent', 'student', id, 'att-records'], queryFn: () => AttendanceService.getAttendanceRecords({ studentId: id, limit: 60 }), enabled: !!id, staleTime: 60_000 });

  const records = useMemo(() => (recs?.data ?? []).map((r: any) => ({ date: String(r.date || r.attendanceDate || r.createdAt || '').slice(0, 10), status: String(r.status).toUpperCase(), remarks: r.remarks as string | undefined })).filter((r) => r.date).sort((a, b) => b.date.localeCompare(a.date)), [recs]);
  const map = useMemo(() => new Map(records.map((r) => [r.date, r.status])), [records]);
  const counts = useMemo(() => { const c: Record<string, number> = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 }; records.forEach((r) => { if (r.status in c) c[r.status]++; }); return c; }, [records]);
  const days = useMemo(() => {
    const out: { key: string; day: string; num: string }[] = [];
    for (let o = 0; out.length < 14 && o < 28; o++) { const d = subDays(new Date(), o); if (!isWeekend(d)) out.unshift({ key: format(d, 'yyyy-MM-dd'), day: format(d, 'EEEEE'), num: format(d, 'd') }); }
    return out;
  }, []);

  const rate = an?.attendanceRate != null ? Math.round(an.attendanceRate) : null;
  const risk = an?.riskLevel;
  const rateColor = rate == null ? palette.textMuted : rate >= 90 ? '#22C55E' : rate >= 80 ? palette.primary : rate >= 70 ? '#F59E0B' : '#FF3B30';
  const title = rate == null ? 'No attendance yet' : rate >= 90 ? `${firstName(child?.firstName)} is in school regularly` : rate >= 80 ? `${firstName(child?.firstName)}’s attendance is fair` : `${firstName(child?.firstName)} is missing too much school`;

  return (
    <SubScreen title="Attendance" subtitle={firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'student', id] })}>
      <Hero title={title} text={rate == null ? 'Arrivals will appear here as they are recorded at the school gate.' : `${rate}% present this term${an?.totalDays ? ` across ${an.totalDays} school days` : ''}.`} />

      {rate != null ? (
        <View style={[card, { marginTop: space.xl, padding: space.lg }]}>
          <T style={{ fontSize: 40, lineHeight: 46, fontWeight: '700', color: rateColor }}>{rate}%</T>
          <View style={{ height: 8, borderRadius: 4, marginTop: 10, backgroundColor: palette.cardTertiary, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, rate)}%`, height: 8, borderRadius: 4, backgroundColor: rateColor }} />
          </View>
          {risk && risk !== 'low' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
              <Ionicons name="alert-circle" size={16} color={risk === 'medium' ? '#F59E0B' : '#FF3B30'} />
              <T variant="caption" style={{ flex: 1, color: palette.textSecondary }}>{risk === 'medium' ? 'Attendance is slipping. Please keep an eye on it.' : 'Attendance is a concern. The school may contact you.'}</T>
            </View>
          ) : null}
        </View>
      ) : null}

      {!isLoading && records.length === 0 && rate == null ? (
        <Empty icon="calendar-outline" title="No records yet" text="Check-ins from the school gate show up here." />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.xl }}>
            {Object.keys(COLOR).map((k) => <StatTile key={k} value={String(counts[k])} label={LABEL[k]} color={counts[k] && k !== 'PRESENT' ? COLOR[k] : undefined} />)}
          </View>

          <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Last two weeks</T>
          <View style={[card, { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 14 }]}>
            {days.map((d) => {
              const st = map.get(d.key);
              return (
                <View key={d.key} style={{ alignItems: 'center', gap: 6, width: 20 }}>
                  <T style={{ fontSize: 10, lineHeight: 12, fontWeight: '600', color: palette.textMuted }}>{d.day}</T>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: st ? COLOR[st] ?? palette.cardTertiary : palette.cardTertiary }} />
                  <T style={{ fontSize: 10, lineHeight: 12, color: palette.textMuted }}>{d.num}</T>
                </View>
              );
            })}
          </View>

          {records.length ? (
            <>
              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Recent days</T>
              <View style={card}>
                {records.slice(0, 12).map((r, i) => (
                  <View key={r.date + i}>
                    {i > 0 ? <View style={hairline(space.lg)} /> : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 12 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLOR[r.status] ?? palette.textMuted }} />
                      <View style={{ flex: 1 }}>
                        <T variant="bodyStrong">{format(parseISO(r.date), 'EEEE, d MMM')}</T>
                        {r.remarks ? <T variant="caption" tone="muted" numberOfLines={1}>{r.remarks}</T> : null}
                      </View>
                      <T variant="captionStrong" style={{ color: r.status === 'PRESENT' ? palette.textSecondary : COLOR[r.status] }}>{LABEL[r.status] ?? r.status}</T>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </SubScreen>
  );
}
