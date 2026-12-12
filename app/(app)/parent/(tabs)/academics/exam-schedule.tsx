import React, { useMemo, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, differenceInCalendarDays, format, isSameDay, parseISO, startOfDay, startOfWeek } from 'date-fns';
import { academicsService } from '@/api/services/academics.service';
import { shadow, space, T, tick } from '@/components/fluent';
import { Empty, SubScreen, firstName, useChild, useKit } from '@/components/parent/academicsKit';

type Kind = 'Exam' | 'Test' | 'Homework';
type Item = { id: string; kind: Kind; subject: string; title: string; when: Date; who: string };
const META: Record<Kind, { color: string; label: string; plural: string }> = {
  Exam: { color: '#FF3B30', label: 'Exam', plural: 'Exams' },
  Test: { color: '#F59E0B', label: 'Test', plural: 'Tests' },
  Homework: { color: '#2563EB', label: 'Homework', plural: 'Homework' },
};
const RANK: Kind[] = ['Exam', 'Test', 'Homework'];
const FILTERS: { k: 'all' | Kind; label: string }[] = [{ k: 'all', label: 'All' }, { k: 'Exam', label: 'Exams' }, { k: 'Test', label: 'Tests' }, { k: 'Homework', label: 'Homework' }];

function classify(t?: string): Kind {
  const v = (t || 'HOMEWORK').toUpperCase();
  return v === 'EXAM' ? 'Exam' : v === 'HOMEWORK' ? 'Homework' : 'Test';
}
const rel = (d: Date) => { const n = differenceInCalendarDays(d, new Date()); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n < 0 ? `${-n} days ago` : `In ${n} days`; };

export default function Schedule() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette, isDark } = useKit();
  const { child } = useChild(studentId);
  const everyone = !studentId; // opened from the section heading: all children together, each entry tagged
  const id = everyone ? 'all' : child?.id ?? '';
  const ask = everyone ? undefined : id;
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | Kind>('all');
  const [past, setPast] = useState(false);
  const [sel, setSel] = useState<Date | null>(null);
  const [wkOff, setWkOff] = useState(0);

  const { data: exams, isLoading: l1 } = useQuery({ queryKey: ['parent', 'academics', 'schedule-exams', id], queryFn: () => academicsService.getExamSchedule({ studentId: ask, limit: 80 }), enabled: !!id, staleTime: 300_000 });
  const { data: tasks, isLoading: l2 } = useQuery({ queryKey: ['parent', 'academics', 'schedule-assignments', id], queryFn: () => academicsService.getAssignments({ studentId: ask, limit: 80 }), enabled: !!id, staleTime: 300_000 });

  const all = useMemo<Item[]>(() => {
    const subj = (s: unknown) => String((typeof s === 'object' && s !== null ? (s as any).name : s) ?? 'General');
    const clean = (s: unknown, d: string) => String(s ?? d).replace(/^\[Demo\]\s*/, '');
    const who = (e: any) => firstName(String(e.studentName ?? ''));
    const out: Item[] = [];
    (exams ?? []).forEach((e: any) => {
      const title = clean(e.title ?? e.name, 'Exam');
      out.push({ id: `e-${e.id}`, kind: /\b(test|quiz)\b/i.test(title) ? 'Test' : 'Exam', subject: subj(e.subject), title, when: parseISO(String(e.examDate ?? e.date)), who: who(e) });
    });
    (tasks ?? []).forEach((a: any) => out.push({ id: `a-${a.id}`, kind: classify(a.type), subject: subj(a.subject), title: clean(a.title ?? a.name, 'Assignment'), when: parseISO(String(a.dueDate ?? a.date)), who: who(a) }));
    return out.filter((i) => !Number.isNaN(+i.when)).sort((a, b) => +a.when - +b.when);
  }, [exams, tasks]);

  const t0 = startOfDay(new Date());
  const upcomingAll = all.filter((i) => +startOfDay(i.when) >= +t0);
  const next = upcomingAll.find((i) => i.kind !== 'Homework') ?? upcomingAll[0];
  const in30 = upcomingAll.filter((i) => differenceInCalendarDays(i.when, t0) <= 30);
  const count = (k: Kind) => in30.filter((i) => i.kind === k).length;

  // Compact calendar: one week at a time, a dot under each day that has something on.
  const wk0 = startOfWeek(t0, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, n) => addDays(wk0, wkOff * 7 + n));
  const topKind = (d: Date): Kind | null => {
    const on = all.filter((i) => isSameDay(i.when, d));
    return RANK.find((k) => on.some((i) => i.kind === k)) ?? null;
  };
  const monthCap = format(days[0], 'MMM') === format(days[6], 'MMM') ? format(days[0], 'MMMM yyyy') : `${format(days[0], 'MMM')} – ${format(days[6], 'MMM yyyy')}`;

  const shown = all.filter((i) => (filter === 'all' || i.kind === filter) && (!sel || isSameDay(i.when, sel)));
  const upcoming = shown.filter((i) => +startOfDay(i.when) >= +t0);
  const earlier = sel ? [] : shown.filter((i) => +startOfDay(i.when) < +t0).reverse().slice(0, 15);

  const groups = useMemo(() => {
    if (sel) return upcoming.length || shown.length ? [[format(sel, 'EEEE, d MMMM'), shown] as [string, Item[]]] : [];
    const wk = (d: Date) => differenceInCalendarDays(startOfWeek(d, { weekStartsOn: 1 }), wk0) / 7;
    const name = (w: number) => (w <= 0 ? 'This week' : w === 1 ? 'Next week' : 'Later');
    const m = new Map<string, Item[]>();
    upcoming.forEach((i) => { const k = name(wk(i.when)); m.set(k, [...(m.get(k) ?? []), i]); });
    return [...m.entries()];
  }, [upcoming, shown, sel, wk0]);

  const row = (i: Item, dim?: boolean) => {
    const m = META[i.kind];
    const today = isSameDay(i.when, t0);
    return (
      <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 13, opacity: dim ? 0.55 : 1, backgroundColor: today ? m.color + '10' : 'transparent' }}>
        <View style={{ width: 44, alignItems: 'center' }}>
          <T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.5, color: today ? m.color : palette.textSecondary }}>{format(i.when, 'EEE').toUpperCase()}</T>
          <T style={{ fontSize: 24, lineHeight: 28, fontWeight: '700', color: palette.text }}>{format(i.when, 'd')}</T>
        </View>
        <View style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: m.color }} />
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong" numberOfLines={1}>{i.title}</T>
          <T variant="caption" tone="muted" numberOfLines={1}>{i.subject} · {m.label}</T>
        </View>
        <View style={{ alignItems: 'flex-end', maxWidth: 96 }}>
          <T variant="captionStrong" style={{ color: today ? m.color : palette.textSecondary }}>{rel(i.when)}</T>
          {everyone && i.who ? <T variant="captionStrong" numberOfLines={1} style={{ color: palette.primary, marginTop: 2 }}>{i.who}</T> : null}
        </View>
      </View>
    );
  };

  const nextN = next ? differenceInCalendarDays(next.when, t0) : null;
  const bigWord = nextN === 0 ? 'Today' : nextN === 1 ? 'Tomorrow' : String(nextN ?? '');

  return (
    <SubScreen title="Schedule" subtitle={everyone ? 'All children' : firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'academics'] })}>
      {/* Next up + counts */}
      <View style={[card, { marginTop: space.lg }]}>
        <View style={{ padding: space.lg }}>
          <T variant="captionStrong" tone="muted">Next up</T>
          {next ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                <T style={{ fontSize: nextN != null && nextN > 1 ? 56 : 40, lineHeight: nextN != null && nextN > 1 ? 62 : 46, fontWeight: '700', letterSpacing: -1.2, color: META[next.kind].color }}>{bigWord}</T>
                {nextN != null && nextN > 1 ? <T variant="bodyStrong" tone="muted" style={{ marginBottom: 9 }}>days to go</T> : null}
              </View>
              <T variant="bodyStrong" numberOfLines={1}>{next.title}</T>
              <T variant="caption" tone="muted">{everyone && next.who ? `${next.who} · ` : ''}{next.subject} · {META[next.kind].label} · {format(next.when, 'EEE d MMM')}</T>
            </>
          ) : (
            <T style={{ fontSize: 26, lineHeight: 32, fontWeight: '700', marginTop: 4 }}>Nothing scheduled</T>
          )}
        </View>
        <View style={hairline()} />
        <View style={{ flexDirection: 'row' }}>
          {RANK.map((k, n) => (
            <React.Fragment key={k}>
              {n > 0 ? <View style={{ width: 1, backgroundColor: palette.cardBorder }} /> : null}
              <View style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: META[k].color }}>{count(k)}</T>
                <T variant="caption" tone="muted">{META[k].plural}</T>
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Compact calendar */}
      <View style={[card, { marginTop: space.lg, paddingHorizontal: space.md, paddingTop: 12, paddingBottom: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, marginBottom: 8 }}>
          <T variant="bodyStrong" style={{ flex: 1 }}>{monthCap}</T>
          <TouchableOpacity hitSlop={10} disabled={wkOff <= -4} onPress={() => { tick(); setWkOff((w) => w - 1); }} style={{ padding: 4, opacity: wkOff <= -4 ? 0.3 : 1 }}>
            <Ionicons name="chevron-back" size={18} color={palette.primary} />
          </TouchableOpacity>
          <TouchableOpacity hitSlop={10} disabled={wkOff >= 12} onPress={() => { tick(); setWkOff((w) => w + 1); }} style={{ padding: 4, marginLeft: 6, opacity: wkOff >= 12 ? 0.3 : 1 }}>
            <Ionicons name="chevron-forward" size={18} color={palette.primary} />
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {days.map((d) => {
            const k = topKind(d);
            const isT = isSameDay(d, t0);
            const isSel = !!sel && isSameDay(d, sel);
            return (
              <TouchableOpacity key={+d} disabled={!k} activeOpacity={0.7} onPress={() => { tick(); setSel(isSel ? null : d); }} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <T variant="caption" tone="muted" style={{ fontWeight: '600' }}>{format(d, 'EEEEE')}</T>
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: isSel ? palette.primary : isT ? palette.primarySoft : 'transparent' }}>
                  <T style={{ fontSize: 16, lineHeight: 20, fontWeight: isT || isSel ? '700' : '500', color: isSel ? '#fff' : isT ? palette.primary : +d < +t0 ? palette.textMuted : palette.text }}>{format(d, 'd')}</T>
                </View>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: k ? META[k].color : 'transparent' }} />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Filter */}
      <View style={{ flexDirection: 'row', padding: 3, borderRadius: 11, marginTop: space.lg, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
        {FILTERS.map((f) => {
          const on = filter === f.k;
          return (
            <TouchableOpacity key={f.k} activeOpacity={0.8} onPress={() => { tick(); setFilter(f.k); }} style={[{ flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, on && [{ backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF' }, shadow(1, isDark)]]}>
              <T variant="captionStrong" style={{ color: on ? palette.text : palette.textSecondary }}>{f.label}</T>
            </TouchableOpacity>
          );
        })}
      </View>

      {sel ? (
        <TouchableOpacity activeOpacity={0.7} onPress={() => { tick(); setSel(null); }} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.md, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: palette.primarySoft }}>
          <T variant="captionStrong" style={{ color: palette.primary }}>Showing {format(sel, 'd MMM')}</T>
          <Ionicons name="close-circle" size={15} color={palette.primary} />
        </TouchableOpacity>
      ) : null}

      {l1 || l2 ? null : upcoming.length === 0 && earlier.length === 0 && !sel ? (
        <Empty icon="calendar-outline" title="Nothing here" text={`Exams, tests and homework for ${everyone ? 'your children' : firstName(child?.firstName)} show up here as teachers schedule them.`} />
      ) : (
        <>
          {groups.map(([name, items]) => (
            <View key={name}>
              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{name}</T>
              <View style={card}>{items.map((i, n) => <View key={i.id}>{n > 0 ? <View style={hairline(space.lg)} /> : null}{row(i)}</View>)}</View>
            </View>
          ))}
          {!sel && upcoming.length === 0 ? <T variant="body" tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>Nothing coming up.</T> : null}
          {earlier.length ? (
            <>
              <TouchableOpacity activeOpacity={0.6} onPress={() => { tick(); setPast((v) => !v); }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: space.xl }}>
                <T variant="bodyStrong" style={{ color: palette.primary }}>{past ? 'Hide earlier' : `Show earlier (${earlier.length})`}</T>
                <Ionicons name={past ? 'chevron-up' : 'chevron-down'} size={15} color={palette.primary} />
              </TouchableOpacity>
              {past ? <View style={[card, { marginTop: space.md }]}>{earlier.map((i, n) => <View key={i.id}>{n > 0 ? <View style={hairline(space.lg)} /> : null}{row(i, true)}</View>)}</View> : null}
            </>
          ) : null}
        </>
      )}
    </SubScreen>
  );
}
