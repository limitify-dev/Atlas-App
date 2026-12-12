import React, { useMemo, useState } from 'react';
import { LayoutAnimation, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parentService } from '@/api/services/parent.service';
import { space, T, tick } from '@/components/fluent';
import { Empty, Hero, SubScreen, useChild, useKit, firstName } from '@/components/parent/academicsKit';

const word = (g: number) => (g >= 80 ? 'Excellent' : g >= 65 ? 'Good' : g >= 50 ? 'Fair' : 'Needs support');

export default function Subjects() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette } = useKit();
  const { child } = useChild(studentId);
  const id = child?.id ?? '';
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);

  const { data: perfData, isLoading } = useQuery({ queryKey: ['parent', 'student', id, 'performance'], queryFn: () => parentService.getMyPerformance({ studentId: id }), enabled: !!id, staleTime: 120_000 });
  const { data: room } = useQuery({ queryKey: ['parent', 'student', id, 'classroom'], queryFn: () => parentService.getMyClassroom(id), enabled: !!id, staleTime: 300_000 });
  const perf = perfData?.[0];
  const avg = perf?.overallAverage != null ? Math.round(perf.overallAverage) : null;

  const rows = useMemo(() => {
    const marks = new Map((perf?.subjects ?? []).map((s) => [s.subjectId, s]));
    const courses = room?.[0]?.courses ?? [];
    const list = courses.length
      ? courses.map((c) => ({ id: c.subjectId, name: c.name, teachers: c.teachers.map((t) => t.name), grade: marks.has(c.subjectId) ? Math.round(marks.get(c.subjectId)!.percentage) : null, comment: marks.get(c.subjectId)?.comment ?? '', term: marks.get(c.subjectId)?.term ?? '' }))
      : (perf?.subjects ?? []).map((s) => ({ id: s.subjectId, name: s.name, teachers: [] as string[], grade: Math.round(s.percentage), comment: s.comment ?? '', term: s.term }));
    // The same subject can appear twice (several courses or terms): keep one row, merge the teachers.
    const one = new Map<string, (typeof list)[number]>();
    list.forEach((r) => {
      const cur = one.get(r.id);
      if (!cur) { one.set(r.id, { ...r, teachers: [...new Set(r.teachers)] }); return; }
      cur.teachers = [...new Set([...cur.teachers, ...r.teachers])];
      if (cur.grade == null && r.grade != null) { cur.grade = r.grade; cur.comment = r.comment; cur.term = r.term; }
    });
    return [...one.values()].sort((a, b) => (b.grade ?? -1) - (a.grade ?? -1));
  }, [perf, room]);
  const graded = rows.filter((r) => r.grade != null);
  const best = graded[0];
  const weak = graded.length > 1 ? graded[graded.length - 1] : null;

  const toggle = (k: string) => { tick(); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setOpen(open === k ? null : k); };

  const red = '#FF3B30';
  const bar = (g: number | null) => (g == null ? palette.cardTertiary : g >= 50 ? palette.primary : red);
  const nameOf = (r?: { name: string; grade: number | null }) => (r ? r.name : '—');

  return (
    <SubScreen title="Subjects" subtitle={firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'student', id] })}>
      <Hero
        title={avg == null ? 'No marks yet' : `${word(avg)} overall`}
        text={avg == null ? 'Marks appear here once teachers publish them.' : `${firstName(child?.firstName)} is averaging ${avg}%${best ? `, strongest in ${best.name}` : ''}${weak && (weak.grade ?? 100) < 60 ? ` and needs support in ${weak.name}` : ''}.`}
      />

      {avg != null ? (
        <View style={[card, { marginTop: space.xl, flexDirection: 'row' }]}>
          <View style={{ flex: 1, paddingVertical: 16, alignItems: 'center' }}>
            <T style={{ fontSize: 26, lineHeight: 32, fontWeight: '700', color: palette.primary }}>{avg}%</T>
            <T variant="caption" tone="muted">Average</T>
          </View>
          <View style={{ width: 1, backgroundColor: palette.cardBorder }} />
          <View style={{ flex: 1.3, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center' }}>
            <T style={{ fontSize: 15, lineHeight: 32, fontWeight: '700' }} numberOfLines={1}>{nameOf(best)}</T>
            <T variant="caption" tone="muted">Best{best?.grade != null ? ` · ${best.grade}%` : ''}</T>
          </View>
          <View style={{ width: 1, backgroundColor: palette.cardBorder }} />
          <View style={{ flex: 1.3, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center' }}>
            <T style={{ fontSize: 15, lineHeight: 32, fontWeight: '700' }} numberOfLines={1}>{nameOf(weak ?? undefined)}</T>
            <T variant="caption" tone="muted">Focus{weak?.grade != null ? ` · ${weak.grade}%` : ''}</T>
          </View>
        </View>
      ) : null}

      {isLoading ? null : rows.length === 0 ? (
        <Empty icon="book-outline" title="No subjects yet" text="Subjects show up once your child is placed in a class." />
      ) : (
        <>
          <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{rows.length} {rows.length === 1 ? 'subject' : 'subjects'}</T>
          <View style={[card, { paddingVertical: 4 }]}>
            {rows.map((r) => {
              const isOpen = open === r.id;
              const expandable = !!r.comment || r.teachers.length > 0;
              return (
                <TouchableOpacity key={r.id} activeOpacity={expandable ? 0.6 : 1} onPress={() => expandable && toggle(r.id)} style={{ paddingHorizontal: space.lg, paddingVertical: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{r.name}</T>
                    <View style={{ width: 72, height: 4, borderRadius: 2, backgroundColor: palette.cardTertiary, overflow: 'hidden' }}>
                      <View style={{ width: `${r.grade ?? 0}%`, height: 4, borderRadius: 2, backgroundColor: bar(r.grade) }} />
                    </View>
                    <T variant="bodyStrong" style={{ width: 44, textAlign: 'right', color: r.grade != null && r.grade < 50 ? red : palette.text }}>{r.grade != null ? `${r.grade}%` : '—'}</T>
                  </View>
                  {isOpen ? (
                    <View style={{ marginTop: 8, gap: 4 }}>
                      {r.teachers.length ? <T variant="caption" tone="muted">{r.teachers.join(', ')}{r.term ? ` · ${r.term}` : ''}</T> : null}
                      {r.comment ? <T variant="body" style={{ fontSize: 14, lineHeight: 20 }}>“{r.comment}”</T> : <T variant="caption" tone="muted">No teacher comment yet.</T>}
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
          {perf?.assignments?.graded ? (
            <T variant="caption" tone="muted" style={{ marginTop: space.md, marginLeft: 4 }}>
              {perf.assignments.graded} graded assignment{perf.assignments.graded === 1 ? '' : 's'}{perf.assignments.averageScore != null ? ` · ${Math.round(perf.assignments.averageScore)}% average` : ''}
            </T>
          ) : null}
        </>
      )}
    </SubScreen>
  );
}
