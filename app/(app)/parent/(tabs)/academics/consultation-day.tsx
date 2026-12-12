import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { differenceInCalendarDays, format } from 'date-fns';
import { academicsService } from '@/api/services/academics.service';
import { space, T } from '@/components/fluent';
import { Empty, SubScreen, firstName, useChild, useKit } from '@/components/parent/academicsKit';

type Slot = { id: string; date: string; start: string; end: string; teacher: string; subject: string; location: string; booked: boolean; student: string };

const mins = (t: string) => { const [h, m] = (t || '').split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };
const at = (date: string, t: string) => { const m = mins(t); const d = new Date(`${date.slice(0, 10)}T00:00:00`); if (m == null || Number.isNaN(+d)) return null; d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d; };
const clock = (t: string) => { const d = at('2000-01-01', t); return d ? { h: format(d, 'h:mm'), ap: format(d, 'a').toUpperCase() } : { h: t, ap: '' }; };
const initials = (n: string) => n.replace(/^(Ms|Mr|Mrs|Dr)\.?\s+/i, '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
const hm = (m: number) => { const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return format(d, 'h:mm a'); };

/** A strip of thin ticks across the consultation window; the ticks that fall inside the parent's sessions are filled. */
function Ticks({ from, to, spans, color, off }: { from: number; to: number; spans: [number, number][]; color: string; off: string }) {
  const n = 40;
  const dur = Math.max(1, to - from);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 28 }}>
      {Array.from({ length: n }).map((_, i) => {
        const m = from + ((i + 0.5) / n) * dur;
        const on = spans.some(([a, b]) => m >= a && m < b);
        return <View key={i} style={{ width: 3, height: on ? 28 : 16, borderRadius: 2, backgroundColor: on ? color : off }} />;
      })}
    </View>
  );
}

export default function Consultation() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette } = useKit();
  const { children, child } = useChild(studentId);
  const id = child?.id ?? '';
  const qc = useQueryClient();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);

  const { data, isLoading } = useQuery({ queryKey: ['parent', 'academics', 'consultation-slots', id], queryFn: () => academicsService.getConsultationSlots({ studentId: id, limit: 50 }), enabled: !!id, staleTime: 300_000 });

  const { days } = useMemo(() => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const slots: Slot[] = (data?.items ?? [])
      .map((s: any) => ({ id: String(s.id ?? `${s.teacherId}-${s.date}-${s.startTime}`), date: String(s.date ?? '').slice(0, 10), start: String(s.startTime ?? ''), end: String(s.endTime ?? ''), teacher: String(s.teacherName ?? 'Teacher'), subject: String(s.subject ?? 'Consultation'), location: String(s.location ?? ''), booked: String(s.source ?? '') === 'BOOKING', student: String(s.studentName ?? '') }))
      .filter((s) => { const d = new Date(`${s.date}T00:00:00`); return !Number.isNaN(+d) && +d >= +t0; })
      .sort((a, b) => a.date.localeCompare(b.date) || (mins(a.start) ?? 0) - (mins(b.start) ?? 0));
    const m = new Map<string, Slot[]>();
    slots.forEach((s) => m.set(s.date, [...(m.get(s.date) ?? []), s]));
    return { days: [...m.entries()] };
  }, [data]);

  const first = days[0];
  const d0 = first ? new Date(`${first[0]}T00:00:00`) : null;
  const nDays = d0 ? differenceInCalendarDays(d0, now) : null;
  const venue = first?.[1].find((s) => s.location)?.location || data?.location || '';
  const spans: [number, number][] = (first?.[1] ?? []).map((s) => [mins(s.start) ?? 0, mins(s.end || s.start) ?? mins(s.start) ?? 0] as [number, number]);
  const from = spans.length ? Math.min(...spans.map((s) => s[0])) - 30 : 0;
  const to = spans.length ? Math.max(...spans.map((s) => s[1])) + 30 : 60;
  const big = nDays === 0 ? 'Today' : nDays === 1 ? 'Tomorrow' : String(nDays ?? '');
  const bigSize = nDays != null && nDays > 1 ? 56 : 40;
  const f0 = first ? clock(first[1][0].start) : null;

  return (
    <SubScreen title="Consultation" subtitle={firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'academics', 'consultation-slots'] })}>
      {isLoading ? null : !first || !d0 ? (
        <Empty icon="people-outline" title="No consultation scheduled" text={`When the school opens a consultation day for ${firstName(child?.firstName)}’s class, your time with each teacher shows here.`} />
      ) : (
        <>
          {/* Summary */}
          <View style={[card, { marginTop: space.lg }]}>
            <View style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T variant="captionStrong" tone="muted">Consultation day</T>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                  <T style={{ fontSize: bigSize, lineHeight: bigSize + 6, fontWeight: '700', letterSpacing: -1.2 }}>{big}</T>
                  {nDays != null && nDays > 1 ? <T variant="bodyStrong" tone="muted" style={{ marginBottom: 9 }}>days to go</T> : null}
                </View>
                <T variant="body" tone="muted" style={{ fontSize: 15, lineHeight: 21 }}>{format(d0, 'EEEE, d MMMM')}</T>
              </View>
              <View style={{ width: 64, borderRadius: 14, overflow: 'hidden', backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, alignItems: 'center' }}>
                <View style={{ alignSelf: 'stretch', alignItems: 'center', paddingVertical: 3, backgroundColor: '#FF3B30' }}>
                  <T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: '#fff', letterSpacing: 0.6 }}>{format(d0, 'MMM').toUpperCase()}</T>
                </View>
                <T style={{ fontSize: 32, lineHeight: 42, fontWeight: '700' }}>{format(d0, 'd')}</T>
              </View>
            </View>

            <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
              <Ticks from={from} to={to} spans={spans} color={palette.primary} off={palette.cardTertiary} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <T variant="caption" tone="muted">{hm(from)}</T>
                <T variant="caption" tone="muted">{hm(to)}</T>
              </View>
            </View>

            <View style={hairline()} />
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: palette.primary }}>{first[1].length}</T>
                <T variant="caption" tone="muted">{first[1].length === 1 ? 'Session' : 'Sessions'}</T>
              </View>
              <View style={{ width: 1, backgroundColor: palette.cardBorder }} />
              <View style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '700' }} numberOfLines={1}>{f0?.h}<T style={{ fontSize: 12, fontWeight: '700' }} tone="muted"> {f0?.ap}</T></T>
                <T variant="caption" tone="muted">Starts</T>
              </View>
              <View style={{ width: 1, backgroundColor: palette.cardBorder }} />
              <View style={{ flex: 1.2, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}>
                <T style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', textAlign: 'center' }} numberOfLines={2}>{venue || '—'}</T>
                <T variant="caption" tone="muted">Venue</T>
              </View>
            </View>
          </View>

          {days.map(([date, slots], di) => {
            const dd = new Date(`${date}T00:00:00`);
            return (
              <View key={date}>
                <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{di === 0 ? 'Your timetable' : format(dd, 'EEEE, d MMMM')}</T>
                <View style={card}>
                  {slots.map((s, i) => {
                    const st = at(s.date, s.start), en = at(s.date, s.end || s.start);
                    const live = !!st && !!en && now >= st && now < en;
                    const done = !!en && now >= en;
                    const nextUp = !live && !done && slots.findIndex((x) => { const e = at(x.date, x.end || x.start); return e ? now < e : false; }) === i && differenceInCalendarDays(dd, now) === 0;
                    const c = clock(s.start);
                    const a = mins(s.start), b = mins(s.end);
                    const dur = a != null && b != null && b > a ? `${b - a} min` : '';
                    const sub = [s.subject !== 'Consultation' ? s.subject : null, children.length > 1 ? firstName(s.student) : null].filter(Boolean).join(' · ') || 'Teacher consultation';
                    return (
                      <View key={s.id}>
                        {i > 0 ? <View style={hairline(92)} /> : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 14, opacity: done ? 0.5 : 1, backgroundColor: live ? '#22C55E14' : 'transparent' }}>
                          <View style={{ width: 56 }}>
                            <T style={{ fontSize: 20, lineHeight: 24, fontWeight: '700', color: live ? '#22C55E' : palette.text }} numberOfLines={1}>{c.h}</T>
                            <T variant="caption" tone="muted" numberOfLines={1}>{c.ap}</T>
                          </View>
                          <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primary }}>
                            <T style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{initials(s.teacher)}</T>
                          </View>
                          <View style={{ flex: 1 }}>
                            <T variant="bodyStrong" numberOfLines={1}>{s.teacher}</T>
                            <T variant="caption" tone="muted" numberOfLines={1}>{sub}</T>
                          </View>
                          {live ? <View style={{ paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: '#22C55E22' }}><T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: '#22C55E' }}>Now</T></View>
                            : nextUp ? <View style={{ paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: palette.primarySoft }}><T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: palette.primary }}>Up next</T></View>
                            : done ? <Ionicons name="checkmark-circle" size={20} color={palette.textMuted} />
                            : dur ? <View style={{ paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: palette.cardTertiary }}><T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: palette.textSecondary }}>{dur}</T></View> : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.xl, padding: space.md, borderRadius: 14, backgroundColor: palette.cardTertiary }}>
            <Ionicons name="information-circle" size={18} color={palette.textSecondary} />
            <T variant="caption" tone="muted" style={{ flex: 1 }}>Please arrive a few minutes early. Sessions run back to back, so a late arrival may shorten your time.</T>
          </View>
        </>
      )}
    </SubScreen>
  );
}
