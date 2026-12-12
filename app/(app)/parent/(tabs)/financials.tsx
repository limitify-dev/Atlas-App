import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Animated, LayoutAnimation, Modal, Platform, RefreshControl, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { format } from 'date-fns';
import { parentService, ParentFinancialInvoice } from '@/api/services/parent.service';
import { useTheme } from '@/context/ThemeContext';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { shadow, space, T, tick, titleCase } from '@/components/fluent';
import { PinnedTitle, PINNED_TITLE_HEIGHT } from '@/components/fluent/PinnedTitle';

type Inv = ParentFinancialInvoice;

const CAT: Record<string, { icon: React.ComponentProps<typeof Ionicons>['name']; color: string }> = {
  tuition: { icon: 'school', color: '#2563EB' },
  library: { icon: 'book', color: '#8B5CF6' },
  transport: { icon: 'bus', color: '#0D9488' },
  lunch: { icon: 'restaurant', color: '#F97316' },
  uniform: { icon: 'shirt', color: '#64748B' },
  exam: { icon: 'document-text', color: '#F59E0B' },
  activity: { icon: 'football', color: '#EC4899' },
};
const catOf = (i: Inv) => (i.book ? CAT.library : CAT[String(i.category ?? '').toLowerCase()] ?? { icon: 'receipt' as const, color: '#94A3B8' }).icon;

/** All amounts are shown in Rwandan francs (no decimals). */
const money = (n: number, _cur?: string) => `RWF ${Math.round(n).toLocaleString('en-US')}`;
const day0 = () => new Date().setHours(0, 0, 0, 0);
const dueOf = (i: Inv) => {
  const raw = i.dueDate ?? i.transaction?.dueDate;
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(+d) ? d : null;
};
const owed = (i: Inv) => (i.status === 'PAID' ? 0 : i.amountOutstanding ?? i.amount ?? 0);
const first = (n?: string | null) => titleCase(String(n ?? '')).split(' ')[0];

export default function Financials() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const rv = useScrollReveal();
  const scrollRef = useRef<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [help, setHelp] = useState(false);
  const [sheet, setSheet] = useState<Inv | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [pickDate, setPickDate] = useState(new Date());

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['parent', 'financials'],
    queryFn: () => parentService.getMyFinancials(),
    staleTime: 0,
    refetchOnMount: 'always',
  });
  useFocusEffect(useCallback(() => { void refetch(); }, [refetch]));
  const refresh = async () => { setRefreshing(true); try { await refetch(); } finally { setRefreshing(false); } };

  const invoices = useMemo(() => (data?.invoices ?? []).filter((i) => i.status !== ('CANCELLED' as any)), [data]);
  const cur = 'RWF';
  const t0 = day0();

  const calc = useMemo(() => {
    const open = invoices.filter((i) => i.status !== 'PAID').sort((a, b) => +(dueOf(a) ?? 9e15) - +(dueOf(b) ?? 9e15));
    const paid = invoices.filter((i) => i.status === 'PAID').sort((a, b) => +new Date(b.paidAt ?? b.issuedAt) - +new Date(a.paidAt ?? a.issuedAt));
    const outstanding = open.reduce((s, i) => s + owed(i), 0);
    const billed = invoices.reduce((s, i) => s + (i.amount ?? 0), 0);
    const settled = Math.max(0, billed - outstanding);
    const pct = billed > 0 ? Math.round((settled / billed) * 100) : 100;
    const isOver = (i: Inv) => i.status === 'OVERDUE' || (i.status !== 'PENDING_VERIFICATION' && (dueOf(i)?.getTime() ?? Infinity) < t0);
    const overdue = open.filter(isOver);
    const next = open.find((i) => !isOver(i) && dueOf(i));
    const kids = new Map<string, { id: string; name: string; owed: number; billed: number; overdue: boolean }>();
    invoices.forEach((i) => {
      const id = i.student?.id ?? 'x';
      const k = kids.get(id) ?? { id, name: first(i.student?.fullName), owed: 0, billed: 0, overdue: false };
      k.owed += owed(i);
      k.billed += i.amount ?? 0;
      if (i.status !== 'PAID' && isOver(i)) k.overdue = true;
      kids.set(id, k);
    });
    const perChild = [...kids.values()].sort((a, b) => b.owed - a.owed);
    return { open, paid, outstanding, billed, settled, pct, overdue, next, perChild, isOver };
  }, [invoices, t0]);

  const daysTo = (d: Date | null) => (d ? Math.round((+d - t0) / 864e5) : null);
  const nextDays = daysTo(calc.next ? dueOf(calc.next) : null);

  const mark = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) => parentService.submitPaymentProof(id, 'parent_mark_paid', note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['parent', 'financials'] });
      qc.invalidateQueries({ queryKey: ['parent', 'financials-strip'] });
      Alert.alert('Sent', 'The bursar has been told and will confirm your payment.');
    },
    onError: (e: any) => Alert.alert('Could not send', e?.message || 'Please try again.'),
  });
  const promise = useMutation({
    mutationFn: ({ id, date }: { id: string; date: string }) => parentService.promiseToPay(id, date, 'Parent requested payment extension'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['parent', 'financials'] });
      qc.invalidateQueries({ queryKey: ['parent', 'financials-strip'] });
    },
    onError: (e: any) => Alert.alert('Could not request', e?.message || 'Please try again.'),
  });

  const status = (i: Inv): { text: string; color: string } => {
    const d = dueOf(i);
    const n = daysTo(d);
    if (i.status === 'PAID') return { text: 'Paid', color: palette.textSecondary };
    if (i.status === 'PENDING_VERIFICATION') return { text: 'Under review', color: palette.textSecondary };
    if (i.activePromise) return { text: 'Extension requested', color: palette.textSecondary };
    if (calc.isOver(i)) return { text: n != null && n < 0 ? `Overdue ${-n} day${-n === 1 ? '' : 's'}` : 'Overdue', color: '#FF3B30' };
    if (i.status === 'PARTIALLY_PAID') return { text: 'Part paid', color: palette.textSecondary };
    if (n == null) return { text: 'Unpaid', color: palette.textSecondary };
    return { text: n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`, color: palette.textSecondary };
  };

  const title = calc.overdue.length ? (calc.overdue.length === 1 ? 'A payment is overdue' : `${calc.overdue.length} payments are overdue`) : calc.open.length ? 'Fees are coming due' : invoices.length ? "You're all paid up" : 'No fees yet';
  const kidsN = calc.perChild.length;
  const sub = calc.open.length
    ? `${money(calc.outstanding, cur)} outstanding${kidsN > 1 ? ` across ${kidsN} children` : ''}.${calc.next && nextDays != null ? ` Next due ${nextDays === 0 ? 'today' : nextDays === 1 ? 'tomorrow' : `in ${nextDays} days`}.` : ''}`
    : invoices.length ? `Everything billed so far, ${money(calc.billed, cur)}, has been paid.` : 'Invoices from the school will appear here.';

  const card = [{ borderRadius: 16, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const hairline = { height: 1, backgroundColor: palette.cardBorder };
  const heading = (t: string, onPress?: () => void, side?: { label: string; onPress: () => void }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
      <TouchableOpacity activeOpacity={onPress ? 0.6 : 1} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: isDark ? palette.text : palette.navy }}>{t}</T>
        {onPress ? <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} /> : null}
      </TouchableOpacity>
      {side ? (
        <TouchableOpacity activeOpacity={0.6} onPress={side.onPress} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <T variant="bodyStrong" style={{ color: palette.primary }}>{side.label}</T>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const shownKids = showAll ? calc.perChild : calc.perChild.slice(0, 3);

  const invoiceRow = (i: Inv, last: boolean) => {
    const c = catOf(i);
    const st = status(i);
    return (
      <View key={i.id}>
        <TouchableOpacity activeOpacity={0.7} onPress={() => { tick(); setSheet(i); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 13 }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
            <Ionicons name={c} size={18} color={palette.text} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong" numberOfLines={1}>{i.description || 'School fee'}</T>
            <T variant="caption" tone="muted" numberOfLines={1}>{first(i.student?.fullName)}{i.term ? ` · ${i.term}` : ''}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T variant="bodyStrong">{money(i.status === 'PAID' ? i.amount : owed(i), i.currency)}</T>
            <T variant="captionStrong" style={{ color: st.color }}>{st.text}</T>
          </View>
        </TouchableOpacity>
        {!last ? <View style={[hairline, { marginLeft: 66 }]} /> : null}
      </View>
    );
  };

  const sheetInv = sheet;
  const sheetSt = sheetInv ? status(sheetInv) : null;
  const canAct = !!sheetInv && !sheetInv.book && sheetInv.status !== 'PAID' && sheetInv.status !== 'PENDING_VERIFICATION';
  const line = (k: string, v?: string | null) => (v ? (
    <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9 }}>
      <T variant="body" tone="muted">{k}</T>
      <T variant="bodyStrong" style={{ flex: 1, textAlign: 'right' }} numberOfLines={2}>{v}</T>
    </View>
  ) : null);

  let content: React.ReactNode = null;
  if (isLoading) {
    content = null;
  } else if (invoices.length === 0) {
    content = (
            <View style={[card, { marginTop: space.xl, padding: space.xl, alignItems: 'center', gap: 8 }]}>
              <Ionicons name="receipt-outline" size={30} color={palette.textSecondary} />
              <T variant="bodyStrong">No invoices</T>
              <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>Fees, uniforms and other charges from the school show up here.</T>
            </View>
    );
  } else {
    content = (
            <>
              {/* Balance */}
              <Animated.View {...rv.mark('balance')} style={rv.reveal('balance')}>
                <View style={[card, { marginTop: space.xl }]}>
                  <TouchableOpacity activeOpacity={0.6} onPress={() => { tick(); setHelp(true); }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="How fees work" style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
                    <Ionicons name="help-circle-outline" size={22} color={palette.textSecondary} />
                  </TouchableOpacity>
                  <View style={{ alignItems: 'center', paddingHorizontal: space.xl, paddingVertical: space.xl }}>
                    <T variant="caption" tone="muted">{calc.open.length ? 'Outstanding' : 'Balance'}</T>
                    <T style={{ fontSize: 34, lineHeight: 42, fontWeight: '700', color: palette.text, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>{money(calc.outstanding, cur)}</T>
                    <T variant="caption" tone="muted" style={{ marginTop: 2 }}>of {money(calc.billed, cur)} billed · {calc.pct}% paid</T>
                  </View>
                  {calc.perChild.length > 1 ? (
                    <>
                      {shownKids.map((k) => {
                        const share = k.billed > 0 ? Math.max(0, Math.min(1, (k.billed - k.owed) / k.billed)) : 1;
                        const tone = palette.primary;
                        return (
                          <View key={k.id}>
                            <View style={hairline} />
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 14 }}>
                              <T variant="bodyStrong" numberOfLines={1} style={{ width: 74 }}>{k.name}</T>
                              <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: palette.cardTertiary, overflow: 'hidden' }}>
                                <LinearGradient colors={[`${tone}33`, tone]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(share * 100, share > 0 ? 4 : 0)}%`, height: 8, borderRadius: 4 }} />
                              </View>
                              <T variant="bodyStrong" style={{ minWidth: 96, textAlign: 'right', color: k.owed === 0 ? palette.textSecondary : palette.text }}>{k.owed === 0 ? 'Paid up' : money(k.owed, cur)}</T>
                            </View>
                          </View>
                        );
                      })}
                      {calc.perChild.length > 3 ? (
                        <>
                          <View style={hairline} />
                          <TouchableOpacity activeOpacity={0.7} onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setShowAll((v) => !v); }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12 }}>
                            <T variant="captionStrong" style={{ color: palette.primary }}>{showAll ? 'Show fewer' : `Show all ${calc.perChild.length}`}</T>
                            <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={14} color={palette.primary} />
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </>
                  ) : null}
                </View>
              </Animated.View>

              {/* To pay */}
              {calc.open.length ? (
                <Animated.View {...rv.mark('due')} style={rv.reveal('due')}>
                  {heading('To pay', undefined, { label: 'View all', onPress: () => router.push('/(app)/parent/payment-history' as any) })}
                  <View style={card}>{calc.open.map((i, n) => invoiceRow(i, n === calc.open.length - 1))}</View>
                </Animated.View>
              ) : null}

              {/* Recently paid */}
              {calc.paid.length ? (
                <Animated.View {...rv.mark('paid')} style={rv.reveal('paid')}>
                  {heading('Recently paid', () => router.push('/(app)/parent/payment-history' as any))}
                  <View style={card}>{calc.paid.slice(0, 4).map((i, n, a) => invoiceRow(i, n === a.length - 1))}</View>
                </Animated.View>
              ) : null}
            </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      {/* Soft colour wash so the glass has something to refract */}
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />
      <Animated.ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        onScroll={rv.onScroll}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        contentContainerStyle={{ paddingTop: insets.top + PINNED_TITLE_HEIGHT, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} progressViewOffset={insets.top} />}>
        <View style={{ paddingHorizontal: space.xl }} onLayout={(e) => rv.setBaseY(e.nativeEvent.layout.y)}>
          <T style={{ fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4, marginTop: space.xl }}>{title}</T>
          <T variant="body" tone="muted" style={{ marginTop: 6, fontSize: 17, lineHeight: 24 }}>{sub}</T>

          {content}
        </View>
      </Animated.ScrollView>
      <PinnedTitle title="Fees" scrollY={rv.scrollY} />

      {/* Invoice sheet */}
      <Modal visible={help} transparent animationType="fade" onRequestClose={() => setHelp(false)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setHelp(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
          <TouchableOpacity activeOpacity={1} style={{ width: '100%', maxWidth: 420, borderRadius: 24, backgroundColor: palette.card, padding: space.xl }}>
            <T style={{ fontSize: 20, lineHeight: 26, fontWeight: '700' }}>How fees work</T>
            <T variant="body" tone="muted" style={{ marginTop: 8 }}>This page shows what the school has billed for your children, in Rwandan francs (RWF), and what is still owed.</T>
            {[
              ['Outstanding', 'The total still to be paid across all your children.'],
              ['To pay', 'Open invoices, soonest due first. Tap one to see its details.'],
              ['Recently paid', 'Invoices that are settled. They stay here as your record.'],
            ].map(([h, d]) => (
              <View key={h} style={{ marginTop: 14 }}>
                <T variant="bodyStrong">{h}</T>
                <T variant="caption" tone="muted">{d}</T>
              </View>
            ))}
            <T variant="bodyStrong" style={{ marginTop: 18 }}>What you need to do</T>
            {[
              'Pay at the school or through the payment method it has shared with you.',
              'Then open the invoice and tap "I\'ve paid". The school checks it and marks it paid. The status shows "Under review" until then.',
              'If you cannot pay by the due date, tap "Request more time" and pick a new date.',
              'Overdue invoices show in red. Please settle them or contact the school.',
            ].map((t, n) => (
              <View key={n} style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <T variant="caption" tone="muted" style={{ width: 16 }}>{n + 1}.</T>
                <T variant="caption" tone="muted" style={{ flex: 1 }}>{t}</T>
              </View>
            ))}
            <TouchableOpacity activeOpacity={0.8} onPress={() => setHelp(false)} style={{ marginTop: 22, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.text }}>
              <T variant="bodyStrong" style={{ color: palette.background }}>Got it</T>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      <Modal visible={!!sheetInv} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} activeOpacity={1} onPress={() => setSheet(null)} />
        {sheetInv && sheetSt ? (
          <View style={{ backgroundColor: palette.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: insets.bottom + space.xl }}>
            <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: palette.cardTertiary, marginBottom: space.lg }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
                <Ionicons name={catOf(sheetInv)} size={21} color={palette.text} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong" numberOfLines={1}>{sheetInv.description || 'School fee'}</T>
                <T variant="caption" tone="muted" numberOfLines={1}>{first(sheetInv.student?.fullName)}{sheetInv.term ? ` · ${sheetInv.term}` : ''}</T>
              </View>
              <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: sheetSt.color === '#FF3B30' ? 'rgba(255,59,48,0.12)' : palette.cardTertiary }}>
                <T style={{ fontSize: 12, lineHeight: 15, fontWeight: '700', color: sheetSt.color }}>{sheetSt.text}</T>
              </View>
            </View>

            <T style={{ fontSize: 36, lineHeight: 42, fontWeight: '700', marginTop: space.lg }}>{money(sheetInv.status === 'PAID' ? sheetInv.amount : owed(sheetInv), sheetInv.currency)}</T>
            {sheetInv.status !== 'PAID' && (sheetInv.amountPaid ?? 0) > 0 ? <T variant="caption" tone="muted">{money(sheetInv.amountPaid ?? 0, sheetInv.currency)} paid of {money(sheetInv.amount, sheetInv.currency)}</T> : null}

            <View style={{ marginTop: space.md }}>
              {line('Class', [sheetInv.student?.grade, sheetInv.student?.section].filter(Boolean).join(' '))}
              {line('Category', sheetInv.book ? 'Library' : titleCase(String(sheetInv.category ?? '')) || null)}
              {line('Issued', sheetInv.issuedAt ? format(new Date(sheetInv.issuedAt), 'd MMM yyyy') : null)}
              {line(sheetInv.status === 'PAID' ? 'Paid on' : 'Due', sheetInv.status === 'PAID' ? (sheetInv.paidAt ? format(new Date(sheetInv.paidAt), 'd MMM yyyy') : null) : dueOf(sheetInv) ? format(dueOf(sheetInv)!, 'd MMM yyyy') : null)}
              {line('Reference', sheetInv.id.slice(0, 8).toUpperCase())}
            </View>

            {sheetInv.gracePeriodApproved && sheetInv.status !== 'PAID' ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: palette.cardTertiary, marginTop: space.sm }}>
                <Ionicons name="checkmark-circle" size={18} color={palette.textSecondary} />
                <T variant="caption" style={{ flex: 1 }}>Grace period granted until {format(new Date(sheetInv.gracePeriodApproved), 'd MMM yyyy')}</T>
              </View>
            ) : null}
            {sheetInv.activePromise && sheetInv.status !== 'PAID' ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: palette.cardTertiary, marginTop: space.sm }}>
                <Ionicons name="time" size={18} color={palette.textSecondary} />
                <T variant="caption" style={{ flex: 1 }}>Extension requested until {format(new Date(sheetInv.activePromise.promisedDate), 'd MMM yyyy')}</T>
              </View>
            ) : null}
            {sheetInv.book && sheetInv.status !== 'PAID' ? (
              <T variant="caption" tone="muted" style={{ marginTop: space.md }}>Please visit the school library to settle this charge.</T>
            ) : null}

            {canAct ? (
              <View style={{ gap: 10, marginTop: space.lg }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    const id = sheetInv.id;
                    Alert.alert('Tell the school you paid?', 'The bursar will be notified and confirm the payment.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Yes, I paid', onPress: () => { mark.mutate({ id, note: 'Parent marked as paid' }); setSheet(null); } },
                    ]);
                  }}
                  style={{ height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.text }}>
                  <T style={{ fontSize: 17, fontWeight: '700', color: palette.background }}>I've paid</T>
                </TouchableOpacity>
                {!sheetInv.activePromise ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => { const id = sheetInv.id; setSheet(null); setPickDate(new Date(Date.now() + 7 * 864e5)); setTimeout(() => setPickFor(id), 350); }}
                    style={{ height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
                    <T style={{ fontSize: 17, fontWeight: '600', color: palette.text }}>Request more time</T>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <TouchableOpacity activeOpacity={0.85} onPress={() => setSheet(null)} style={{ height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary, marginTop: space.lg }}>
                <T style={{ fontSize: 17, fontWeight: '600', color: palette.text }}>Done</T>
              </TouchableOpacity>
            )}
          </View>
        ) : null}
      </Modal>

      {/* Extension date */}
      <Modal visible={!!pickFor} transparent animationType="slide" onRequestClose={() => setPickFor(null)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} activeOpacity={1} onPress={() => setPickFor(null)} />
        <View style={{ backgroundColor: palette.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: insets.bottom + space.xl }}>
          <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: palette.cardTertiary, marginBottom: space.lg }} />
          <T variant="bodyStrong" style={{ textAlign: 'center' }}>When can you pay?</T>
          <DateTimePicker
            value={pickDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            minimumDate={new Date(Date.now() + 864e5)}
            onChange={(_e, d) => { if (d) setPickDate(d); }}
            textColor={isDark ? '#E5E7EB' : '#0F172A'}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.md }}>
            <TouchableOpacity activeOpacity={0.85} onPress={() => setPickFor(null)} style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
              <T style={{ fontSize: 17, fontWeight: '600', color: palette.text }}>Cancel</T>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => { if (pickFor) promise.mutate({ id: pickFor, date: pickDate.toISOString().split('T')[0] }); setPickFor(null); }}
              style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.text }}>
              <T style={{ fontSize: 17, fontWeight: '700', color: palette.background }}>Request</T>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
