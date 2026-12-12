import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { format, isSameDay, parseISO } from 'date-fns';
import { useCreatePermission } from '@/hooks/usePermissions';
import { useTheme } from '@/context/ThemeContext';
import { shadow, space, T, tick, titleCase } from '@/components/fluent';
import type { Permission } from '@/types/api';

const WEEK = [
  { value: 1, short: 'M', label: 'Mon' }, { value: 2, short: 'T', label: 'Tue' }, { value: 3, short: 'W', label: 'Wed' },
  { value: 4, short: 'T', label: 'Thu' }, { value: 5, short: 'F', label: 'Fri' }, { value: 6, short: 'S', label: 'Sat' },
  { value: 0, short: 'S', label: 'Sun' },
];
const day = (v?: string | null) => { try { return v ? format(parseISO(v), 'EEE d MMM yyyy') : '—'; } catch { return v ?? '—'; } };
const STATUS: Record<string, { color: string; icon: React.ComponentProps<typeof Ionicons>['name']; line: string }> = {
  APPROVED: { color: '#22C55E', icon: 'checkmark-circle', line: 'The school approved this request.' },
  PENDING: { color: '#F59E0B', icon: 'time', line: 'Waiting for the school to respond.' },
  REJECTED: { color: '#FF3B30', icon: 'close-circle', line: 'The school declined this request.' },
};

const blank = () => ({
  type: 'ONE_TIME' as 'ONE_TIME' | 'RECURRING',
  title: '',
  fromDate: new Date(),
  toDate: new Date(),
  fromTime: new Date(),
  toTime: new Date(),
  reason: '',
  scheduleDays: [] as number[],
});

/** Gate-pass style permission requests: a request form sheet and a detail sheet. */
export function usePermissionSheets(studentId: string) {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const createPermission = useCreatePermission();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank());
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Permission | null>(null);

  const card = [{ borderRadius: 14, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const hairline = { height: 1, backgroundColor: palette.cardBorder, marginLeft: space.lg };
  const seg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)';
  const theme = isDark ? 'dark' : 'light';

  const sameDay = form.type === 'ONE_TIME' && isSameDay(form.fromDate, form.toDate);
  const needsTime = form.type === 'RECURRING' || sameDay;

  const close = () => { setError(null); setOpen(false); };

  const submit = () => {
    if (!form.title.trim() || !form.reason.trim()) return setError('Please add a title and a reason.');
    if (form.toDate < form.fromDate && !isSameDay(form.toDate, form.fromDate)) return setError('The end date must be on or after the start date.');
    if (form.type === 'RECURRING' && form.scheduleDays.length === 0) return setError('Pick at least one day of the week.');
    if (needsTime && form.toTime <= form.fromTime) return setError('The end time must be after the start time.');
    setError(null);
    createPermission.mutate(
      {
        studentId,
        title: form.title.trim(),
        reason: form.reason.trim(),
        permissionType: form.type,
        fromDate: format(form.fromDate, 'yyyy-MM-dd'),
        toDate: format(form.toDate, 'yyyy-MM-dd'),
        fromTime: needsTime ? format(form.fromTime, 'HH:mm') : undefined,
        toTime: needsTime ? format(form.toTime, 'HH:mm') : undefined,
        scheduleDays: form.type === 'RECURRING' ? form.scheduleDays : undefined,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['parent', 'student', studentId, 'permissions'] });
          setOpen(false);
          setForm(blank());
        },
        onError: (err: any) => setError(err?.message || 'Could not send the request. Please try again.'),
      },
    );
  };

  const dateRow = (label: string, mode: 'date' | 'time', value: Date, key: 'fromDate' | 'toDate' | 'fromTime' | 'toTime', min?: Date) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.lg, paddingRight: space.md, minHeight: 52 }}>
      <T variant="body">{label}</T>
      <DateTimePicker
        value={value}
        mode={mode}
        display="compact"
        themeVariant={theme}
        minimumDate={min}
        onChange={(_: any, d?: Date) => { if (d) setForm((f) => ({ ...f, [key]: d, ...(key === 'fromDate' && f.toDate < d ? { toDate: d } : {}) })); }}
      />
    </View>
  );

  const row = (label: string, value: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingHorizontal: space.lg, minHeight: 48 }}>
      <T variant="body" tone="muted">{label}</T>
      <T variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
    </View>
  );

  const head = (left: { label: string; onPress: () => void }, title: string, right?: { label: string; onPress: () => void; busy?: boolean }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: space.lg }}>
      <TouchableOpacity hitSlop={12} onPress={left.onPress} style={{ minWidth: 64 }}>
        <T variant="body" style={{ color: palette.primary }}>{left.label}</T>
      </TouchableOpacity>
      <T style={{ flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 22, fontWeight: '700' }}>{title}</T>
      <View style={{ minWidth: 64, alignItems: 'flex-end' }}>
        {right ? (
          <TouchableOpacity hitSlop={12} disabled={right.busy} onPress={right.onPress}>
            <T variant="bodyStrong" style={{ color: palette.primary, opacity: right.busy ? 0.4 : 1 }}>{right.busy ? 'Sending…' : right.label}</T>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  const v = viewing;
  const st = v ? STATUS[String(v.status).toUpperCase()] ?? { color: palette.textMuted, icon: 'help-circle' as const, line: '' } : null;

  const element = (
    <>
      {/* ── New request ── */}
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: palette.background }}>
          {head({ label: 'Cancel', onPress: close }, 'New request', { label: 'Send', onPress: () => { tick(); submit(); }, busy: createPermission.isPending })}
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 40 }}>
              {/* Type */}
              <View style={{ flexDirection: 'row', padding: 3, borderRadius: 11, backgroundColor: seg }}>
                {([['ONE_TIME', 'One time'], ['RECURRING', 'Repeats weekly']] as const).map(([k, label]) => {
                  const on = form.type === k;
                  return (
                    <TouchableOpacity key={k} activeOpacity={0.8} onPress={() => { tick(); setForm((f) => ({ ...f, type: k, scheduleDays: k === 'ONE_TIME' ? [] : f.scheduleDays })); }} style={[{ flex: 1, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, on && [{ backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF' }, shadow(1, isDark)]]}>
                      <T variant="captionStrong" style={{ color: on ? palette.text : palette.textSecondary }}>{label}</T>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <T variant="caption" tone="muted" style={{ marginTop: 8, marginLeft: 4 }}>
                {form.type === 'ONE_TIME' ? 'For a single day or a stretch of days, such as an appointment or an absence.' : 'For a regular arrangement, such as leaving early every Friday.'}
              </T>

              {/* What */}
              <View style={[card, { marginTop: space.xl }]}>
                <TextInput
                  value={form.title}
                  onChangeText={(t) => setForm((f) => ({ ...f, title: t }))}
                  placeholder="Title, e.g. Dentist appointment"
                  placeholderTextColor={palette.textMuted}
                  style={{ paddingHorizontal: space.lg, height: 52, fontSize: 17, color: palette.text }}
                />
              </View>

              {/* When */}
              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{form.type === 'RECURRING' ? 'Applies between' : 'When'}</T>
              <View style={card}>
                {dateRow('From', 'date', form.fromDate, 'fromDate')}
                <View style={hairline} />
                {dateRow('To', 'date', form.toDate, 'toDate', form.fromDate)}
                {needsTime ? (
                  <>
                    <View style={hairline} />
                    {dateRow('From time', 'time', form.fromTime, 'fromTime')}
                    <View style={hairline} />
                    {dateRow('To time', 'time', form.toTime, 'toTime')}
                  </>
                ) : null}
              </View>
              {form.type === 'ONE_TIME' && !sameDay ? <T variant="caption" tone="muted" style={{ marginTop: 8, marginLeft: 4 }}>Covers every school day in this range.</T> : null}

              {/* Days */}
              {form.type === 'RECURRING' ? (
                <>
                  <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Repeats on</T>
                  <View style={[card, { flexDirection: 'row', justifyContent: 'space-between', padding: space.md }]}>
                    {WEEK.map((d) => {
                      const on = form.scheduleDays.includes(d.value);
                      return (
                        <TouchableOpacity key={d.value} activeOpacity={0.8} onPress={() => { tick(); setForm((f) => ({ ...f, scheduleDays: on ? f.scheduleDays.filter((x) => x !== d.value) : [...f.scheduleDays, d.value].sort() })); }} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? palette.primary : 'transparent' }}>
                          <T style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: on ? '#fff' : palette.textSecondary }}>{d.short}</T>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {/* Why */}
              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Reason</T>
              <View style={card}>
                <TextInput
                  value={form.reason}
                  onChangeText={(t) => setForm((f) => ({ ...f, reason: t }))}
                  placeholder="Tell the school why"
                  placeholderTextColor={palette.textMuted}
                  multiline
                  style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 14, minHeight: 110, fontSize: 17, color: palette.text, textAlignVertical: 'top' }}
                />
              </View>

              {error ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.lg, marginLeft: 4 }}>
                  <Ionicons name="alert-circle" size={16} color="#FF3B30" />
                  <T variant="caption" style={{ color: '#FF3B30', flex: 1 }}>{error}</T>
                </View>
              ) : (
                <T variant="caption" tone="muted" style={{ marginTop: space.lg, marginLeft: 4 }}>The school reviews every request. You’ll see the decision here.</T>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── Request detail ── */}
      <Modal visible={!!v} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setViewing(null)}>
        <View style={{ flex: 1, backgroundColor: palette.background }}>
          {head({ label: 'Close', onPress: () => setViewing(null) }, 'Request')}
          {v && st ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 40 }}>
              <View style={{ alignItems: 'center', marginTop: space.md }}>
                <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: st.color + '1F' }}>
                  <Ionicons name={st.icon} size={32} color={st.color} />
                </View>
                <T style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center', marginTop: space.md, letterSpacing: -0.3 }}>{v.title || 'Permission request'}</T>
                <T variant="bodyStrong" style={{ color: st.color, marginTop: 4 }}>{titleCase(String(v.status))}</T>
                {st.line ? <T variant="caption" tone="muted" style={{ marginTop: 2 }}>{st.line}</T> : null}
              </View>

              <View style={[card, { marginTop: space.xl }]}>
                {row(v.toDate && v.toDate !== v.fromDate ? 'From' : 'Date', day(v.fromDate))}
                {v.toDate && v.toDate !== v.fromDate ? <><View style={hairline} />{row('To', day(v.toDate))}</> : null}
                <View style={hairline} />
                {row('Time', v.fromTime && v.toTime ? `${v.fromTime} – ${v.toTime}` : 'All day')}
                {v.permissionType === 'RECURRING' ? (
                  <>
                    <View style={hairline} />
                    {row('Repeats', WEEK.filter((d) => (v.schedule?.days ?? []).includes(d.value)).map((d) => d.label).join(', ') || '—')}
                  </>
                ) : null}
                <View style={hairline} />
                {row('Requested by', v.requestedBy === 'PARENT' ? 'You' : v.requestedBy === 'TEACHER' ? 'Teacher' : 'School')}
              </View>

              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>Reason</T>
              <View style={[card, { padding: space.lg }]}>
                <T variant="body" style={{ lineHeight: 22 }}>{v.reason || '—'}</T>
              </View>

              {v.remarks ? (
                <>
                  <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{String(v.status).toUpperCase() === 'REJECTED' ? 'Why it was declined' : 'Note from the school'}</T>
                  <View style={[card, { padding: space.lg }]}>
                    <T variant="body" style={{ lineHeight: 22 }}>{v.remarks}</T>
                  </View>
                </>
              ) : null}
            </ScrollView>
          ) : null}
        </View>
      </Modal>
    </>
  );
  return { openRequest: () => { setForm(blank()); setError(null); setOpen(true); }, openView: (p: Permission) => setViewing(p), element };
}
