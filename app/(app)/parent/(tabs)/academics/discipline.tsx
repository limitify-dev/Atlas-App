import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { ConductService } from '@/api/services/conduct.service';
import { PermissionService } from '@/api/services/permissions.service';
import { space, T, tick, titleCase } from '@/components/fluent';
import { usePermissionSheets } from '@/components/parent/PermissionSheets';
import { Empty, Hero, SubScreen, firstName, useChild, useKit } from '@/components/parent/academicsKit';
import type { ConductRecord } from '@/types/api';

const SANCTION: Record<string, string> = { SUSPENSION: '#FF3B30', DETENTION: '#FF3B30', WARNING: '#F59E0B', PRAISE: '#22C55E' };
const PERM: Record<string, string> = { APPROVED: '#22C55E', PENDING: '#F59E0B', REJECTED: '#FF3B30' };
const day = (v?: string | null) => { try { return v ? format(parseISO(v), 'd MMM yyyy') : ''; } catch { return v ?? ''; } };

export default function Discipline() {
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { card, hairline, palette } = useKit();
  const { child } = useChild(studentId);
  const id = child?.id ?? '';
  const qc = useQueryClient();
  const sheets = usePermissionSheets(id);

  const { data: conduct } = useQuery({ queryKey: ['parent', 'student', id, 'conduct'], queryFn: () => ConductService.getStudentPoints(id), enabled: !!id });
  const { data: recs } = useQuery({ queryKey: ['parent', 'student', id, 'conduct-records'], queryFn: () => ConductService.getStudentConductRecords(id, { limit: 50 }), enabled: !!id, staleTime: 120_000 });
  const { data: perms } = useQuery({ queryKey: ['parent', 'student', id, 'permissions'], queryFn: () => PermissionService.getPermissions({ studentId: id, limit: 20 }), enabled: !!id });

  const records: ConductRecord[] = Array.isArray((recs as any)?.data) ? (recs as any).data : Array.isArray(recs) ? (recs as any) : [];
  const permissions = perms?.data ?? [];
  const pts = conduct?.currentPoints ?? null;
  const c = pts == null ? palette.textMuted : pts >= 80 ? '#22C55E' : pts >= 50 ? palette.primary : '#F59E0B';
  const word = pts == null ? 'No data' : pts >= 80 ? 'Excellent' : pts >= 50 ? 'Good standing' : 'Needs improvement';
  const pending = permissions.filter((p) => String(p.status).toUpperCase() === 'PENDING').length;

  return (
    <SubScreen title="Discipline" subtitle={firstName(child?.firstName)} onRefresh={() => qc.invalidateQueries({ queryKey: ['parent', 'student', id] })}>
      <Hero title={pts == null ? 'No conduct record yet' : `${firstName(child?.firstName)}’s conduct is ${word.toLowerCase()}`} text={records.length ? `${records.length} incident${records.length === 1 ? '' : 's'} on record.` : 'No sanctions on record.'} />

      <View style={[card, { marginTop: space.xl, padding: space.lg }]}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <T style={{ fontSize: 40, lineHeight: 46, fontWeight: '700', color: c }}>{pts ?? '—'}<T variant="body" tone="muted"> / 100</T></T>
          <T variant="captionStrong" style={{ color: c }}>{word}</T>
        </View>
        <View style={{ height: 8, borderRadius: 4, marginTop: 10, backgroundColor: palette.cardTertiary, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(0, Math.min(100, pts ?? 0))}%`, height: 8, borderRadius: 4, backgroundColor: c }} />
        </View>
      </View>

      {/* Sanctions */}
      <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Sanctions and praise</T>
      {records.length === 0 ? (
        <View style={[card, { padding: space.xl, alignItems: 'center', gap: 6 }]}>
          <Ionicons name="happy-outline" size={26} color={palette.textSecondary} />
          <T variant="bodyStrong">Nothing recorded</T>
          <T variant="caption" tone="muted">A clean record. Well done.</T>
        </View>
      ) : (
        <View style={card}>
          {records.map((s, i) => {
            const col = SANCTION[String(s.type).toUpperCase()] ?? palette.primary;
            return (
              <View key={s.id || i}>
                {i > 0 ? <View style={hairline(space.lg)} /> : null}
                <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: space.lg, paddingVertical: 13 }}>
                  <View style={{ width: 4, borderRadius: 2, backgroundColor: col }} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <T variant="bodyStrong" style={{ color: col }}>{titleCase(s.type || 'Incident')}</T>
                      <T variant="caption" tone="muted">{day(s.date)}</T>
                    </View>
                    {s.description ? <T variant="body" style={{ fontSize: 14, lineHeight: 20, marginTop: 2 }}>{s.description}</T> : null}
                    <T variant="caption" tone="muted" style={{ marginTop: 2 }}>{[s.reporterName, s.pointsDeducted ? `-${s.pointsDeducted} pts` : null, s.actionTaken].filter(Boolean).join(' · ')}</T>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Permissions */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.sm }}>
        <T variant="captionStrong" tone="muted" style={{ marginLeft: 4 }}>Permissions{pending ? ` · ${pending} pending` : ''}</T>
        <TouchableOpacity activeOpacity={0.7} onPress={() => { tick(); sheets.openRequest(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: palette.primarySoft }}>
          <Ionicons name="add" size={16} color={palette.primary} />
          <T variant="captionStrong" style={{ color: palette.primary }}>Request</T>
        </TouchableOpacity>
      </View>
      {permissions.length === 0 ? (
        <Empty icon="document-lock-outline" title="No permission requests" text="Ask for early leave or an absence and the school will respond here." />
      ) : (
        <View style={card}>
          {permissions.slice(0, 10).map((p, i) => {
            const k = String(p.status).toUpperCase();
            const col = PERM[k] ?? palette.textMuted;
            return (
              <View key={p.id}>
                {i > 0 ? <View style={hairline(space.lg)} /> : null}
                <TouchableOpacity activeOpacity={0.6} onPress={() => { tick(); sheets.openView(p); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 13 }}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>{p.title}</T>
                    <T variant="caption" tone="muted" numberOfLines={1}>{day(p.fromDate)}{p.toDate && p.toDate !== p.fromDate ? ` → ${day(p.toDate)}` : ''}</T>
                  </View>
                  <View style={{ paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: col + '1F' }}>
                    <T style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: col }}>{titleCase(k)}</T>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={palette.textMuted} />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}
      {sheets.element}
    </SubScreen>
  );
}
