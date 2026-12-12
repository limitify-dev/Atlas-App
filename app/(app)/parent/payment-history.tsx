import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { parentService, ParentFinancialInvoice } from '@/api/services/parent.service';
import { useTheme } from '@/context/ThemeContext';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';
import { shadow, space, T, tick, titleCase } from '@/components/fluent';

type Inv = ParentFinancialInvoice;
type Filter = 'all' | 'open' | 'paid';

const CAT_ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  tuition: 'school', library: 'book', transport: 'bus', lunch: 'restaurant', uniform: 'shirt', exam: 'document-text', activity: 'football',
};
const iconOf = (i: Inv) => (i.book ? 'book' : CAT_ICON[String(i.category ?? '').toLowerCase()] ?? 'receipt');
const money = (n: number) => `RWF ${Math.round(n).toLocaleString('en-US')}`;
const owed = (i: Inv) => (i.status === 'PAID' ? 0 : i.amountOutstanding ?? i.amount ?? 0);
const first = (n?: string | null) => titleCase(String(n ?? '')).split(' ')[0];
const dueOf = (i: Inv) => {
  const raw = i.dueDate ?? i.transaction?.dueDate;
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(+d) ? d : null;
};
const dateOf = (i: Inv) => {
  const raw = (i.status === 'PAID' ? i.paidAt : null) ?? i.dueDate ?? i.transaction?.dueDate ?? i.issuedAt;
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(+d) ? d : null;
};

export default function PaymentHistory() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'financials'],
    queryFn: () => parentService.getMyFinancials(),
    staleTime: 30_000,
  });

  const invoices = useMemo(() => (data?.invoices ?? []).filter((i) => i.status !== ('CANCELLED' as any)), [data]);
  const counts = useMemo(() => ({
    all: invoices.length,
    open: invoices.filter((i) => i.status !== 'PAID').length,
    paid: invoices.filter((i) => i.status === 'PAID').length,
  }), [invoices]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = invoices
      .filter((i) => (filter === 'all' ? true : filter === 'paid' ? i.status === 'PAID' : i.status !== 'PAID'))
      .filter((i) => !q || `${i.student?.fullName ?? ''} ${i.description ?? ''} ${i.category ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => (dateOf(b)?.getTime() ?? 0) - (dateOf(a)?.getTime() ?? 0));
    const map = new Map<string, Inv[]>();
    for (const i of list) {
      const d = dateOf(i);
      const key = d ? format(d, 'MMMM yyyy') : 'No date';
      map.set(key, [...(map.get(key) ?? []), i]);
    }
    return Array.from(map.entries());
  }, [invoices, filter, search]);

  const status = (i: Inv): { text: string; color: string } => {
    if (i.status === 'PAID') { const d = i.paidAt ? new Date(i.paidAt) : null; return { text: d && !Number.isNaN(+d) ? `Paid ${format(d, 'd MMM')}` : 'Paid', color: palette.textSecondary }; }
    if (i.status === 'PENDING_VERIFICATION') return { text: 'Under review', color: palette.textSecondary };
    const d = dueOf(i);
    const days = d ? Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000) : null;
    if (i.status === 'OVERDUE' || (days != null && days < 0)) return { text: days != null && days < 0 ? `Overdue ${-days} day${-days === 1 ? '' : 's'}` : 'Overdue', color: '#FF3B30' };
    if (i.status === 'PARTIALLY_PAID') return { text: 'Part paid', color: palette.textSecondary };
    if (days == null) return { text: 'Unpaid', color: palette.textSecondary };
    return { text: days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`, color: palette.textSecondary };
  };

  const card = [{ borderRadius: 16, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const hairline = { height: 1, backgroundColor: palette.cardBorder };
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(app)/parent/financials' as any));
  const hasOverdue = invoices.some((i) => i.status !== 'PAID' && i.status !== 'PENDING_VERIFICATION' && (i.status === 'OVERDUE' || (dueOf(i) != null && dueOf(i)!.getTime() < new Date().setHours(0, 0, 0, 0))));
  const tabs: { k: Filter; label: string; n: number; warn?: boolean }[] = [
    { k: 'all', label: 'All', n: counts.all },
    { k: 'open', label: 'To pay', n: counts.open, warn: hasOverdue },
    { k: 'paid', label: 'Paid', n: counts.paid },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />

      <View style={{ paddingTop: insets.top, paddingHorizontal: space.lg, height: insets.top + 52, justifyContent: 'center', zIndex: 10 }}>
        <View pointerEvents="none">
          <T style={{ textAlign: 'center', fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 }}>Payments</T>
        </View>
        <View style={{ position: 'absolute', left: space.lg, top: insets.top + 6, zIndex: 2 }}>
          <GlassIconButton symbol="chevron.left" size="regular" color={palette.text} onPress={() => { tick(); goBack(); }} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 40 }}>
        {/* Search */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 12, paddingHorizontal: 12, marginTop: space.md, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
          <Ionicons name="search" size={16} color={palette.textSecondary} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search" placeholderTextColor={palette.textSecondary} keyboardAppearance={isDark ? 'dark' : 'light'} style={{ flex: 1, fontSize: 16, color: palette.text, paddingVertical: 0 }} returnKeyType="search" />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={10}><Ionicons name="close-circle" size={16} color={palette.textSecondary} /></TouchableOpacity>
          ) : null}
        </View>

        {/* Segmented filter */}
        <View style={{ flexDirection: 'row', padding: 3, borderRadius: 11, marginTop: space.md, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
          {tabs.map((t) => {
            const on = filter === t.k;
            return (
              <TouchableOpacity key={t.k} activeOpacity={0.8} onPress={() => { tick(); setFilter(t.k); }} style={[{ flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, on && [{ backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF' }, shadow(1, isDark)]]}>
                <T variant="captionStrong" style={{ color: on ? palette.text : palette.textSecondary }}>
                  {t.label}
                  {t.k === 'open' ? (
                    <T variant="captionStrong" style={{ color: t.warn && t.n > 0 ? '#FF3B30' : palette.primary }}>{` (${t.n})`}</T>
                  ) : null}
                </T>
              </TouchableOpacity>
            );
          })}
        </View>

        {isLoading ? null : groups.length === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 60, gap: 8 }}>
            <Ionicons name="receipt-outline" size={30} color={palette.textSecondary} />
            <T variant="bodyStrong">{search ? 'No matches' : filter === 'paid' ? 'No payments yet' : filter === 'open' ? 'Nothing to pay' : 'No invoices'}</T>
            <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>{search ? 'Try a different name or word.' : 'Invoices from the school show up here.'}</T>
          </View>
        ) : (
          groups.map(([month, items]) => (
            <View key={month}>
              <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{month}</T>
              <View style={card}>
                {items.map((i, n) => {
                  const st = status(i);
                  return (
                    <View key={i.id}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 13 }}>
                        <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
                          <Ionicons name={iconOf(i)} size={18} color={palette.text} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <T variant="bodyStrong" numberOfLines={1}>{i.description || 'School fee'}</T>
                          <T variant="caption" tone="muted" numberOfLines={1}>{first(i.student?.fullName)}{i.term ? ` · ${i.term}` : ''}</T>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <T variant="bodyStrong">{money(i.status === 'PAID' ? i.amount : owed(i))}</T>
                          <T variant="captionStrong" style={{ color: st.color }}>{st.text}</T>
                        </View>
                      </View>
                      {n < items.length - 1 ? <View style={[hairline, { marginLeft: 66 }]} /> : null}
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
