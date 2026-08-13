import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { format, isToday, isYesterday } from 'date-fns';
import { parentService } from '@/api/services/parent.service';
import { useTheme } from '@/context/ThemeContext';

type Tab = 'completed' | 'in-progress';

const CATEGORY_COLORS: Record<string, string> = {
  tuition: '#005EC4',
  library: '#8B5CF6',
  transport: '#0D9488',
  lunch: '#F97316',
  uniform: '#64748B',
  exam: '#F59E0B',
  activity: '#EC4899',
  other: '#94A3B8',
};

function getInvoiceTag(inv: any): { label: string; color: string } {
  if (inv.book) return { label: 'Library', color: '#8B5CF6' };
  const cat = String(inv.category ?? '').trim();
  if (!cat) return { label: 'School Fees', color: '#F59E0B' };
  return {
    label: cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase(),
    color: CATEGORY_COLORS[cat.toLowerCase()] ?? '#F59E0B',
  };
}

function dateHeading(dateStr: string): string {
  const d = new Date(dateStr);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'EEE d MMM');
}

function formatCurrency(amount: number, currency: string = 'USD') {
  if (currency === 'RWF') {
    return `${amount.toLocaleString('en-RW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} RWF`;
  }
  if (currency === 'USD') return `$${amount.toFixed(2)}`;
  return `${currency} ${amount.toFixed(2)}`;
}

export default function PaymentHistory() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('completed');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'financials'],
    queryFn: () => parentService.getMyFinancials(),
    staleTime: 30_000,
  });

  const invoices = data?.invoices || [];
  const completed = useMemo(() => invoices.filter((inv) => inv.status === 'PAID'), [invoices]);
  const inProgress = useMemo(() => invoices.filter((inv) => inv.status !== 'PAID'), [invoices]);
  const list = tab === 'completed' ? completed : inProgress;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = q
      ? list.filter((inv) => {
          const tag = getInvoiceTag(inv);
          return (
            (inv.student?.fullName || '').toLowerCase().includes(q) ||
            (inv.description || '').toLowerCase().includes(q) ||
            tag.label.toLowerCase().includes(q)
          );
        })
      : list;

    return [...base].sort((a, b) => {
      const ad = a.paidAt || a.issuedAt || '';
      const bd = b.paidAt || b.issuedAt || '';
      return bd.localeCompare(ad);
    });
  }, [list, search]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const inv of filtered) {
      const dateStr = inv.paidAt || inv.issuedAt;
      const key = dateStr ? dateStr.slice(0, 10) : 'unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(inv);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      heading: key === 'unknown' ? 'Unknown date' : dateHeading(items[0].paidAt || items[0].issuedAt),
      items,
    }));
  }, [filtered]);

  const totalPaid = useMemo(
    () => completed.reduce((sum, inv) => sum + Number(inv.amount || 0), 0),
    [completed]
  );
  const currency = data?.summary?.currency || 'USD';

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10}]}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.replace('/(app)/parent/financials')} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Payments</Text>
        <View style={styles.iconBtn} />
      </View>

      {/* ── Summary strip ── */}
      <View style={styles.summaryBlock}>
        <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>Total Paid</Text>
        <Text style={[styles.summaryAmount, { color: palette.text }]}>{formatCurrency(totalPaid, currency)}</Text>
      </View>

      {/* ── Search ── */}
      <View style={[styles.searchRow, { backgroundColor: isDark ? '#ffffff0e' : '#0000000a' }]}>
        <Ionicons name="search-outline" size={16} color={palette.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: palette.text }]}
          placeholder="Search transactions"
          placeholderTextColor={palette.textMuted}
          value={search}
          onChangeText={setSearch}
          keyboardAppearance={isDark ? 'dark' : 'light'}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={palette.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Tabs ── */}
      <View style={[styles.tabRow, { borderBottomColor: palette.border }]}>
        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab('completed')} activeOpacity={0.75}>
          <Text style={[styles.tabTxt, { color: tab === 'completed' ? palette.primary : palette.textMuted }]}>
            Completed ({completed.length})
          </Text>
          {tab === 'completed' && <View style={[styles.tabIndicator, { backgroundColor: palette.primary }]} />}
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabBtn} onPress={() => setTab('in-progress')} activeOpacity={0.75}>
          <Text style={[styles.tabTxt, { color: tab === 'in-progress' ? palette.primary : palette.textMuted }]}>
            In progress ({inProgress.length})
          </Text>
          {tab === 'in-progress' && <View style={[styles.tabIndicator, { backgroundColor: palette.primary }]} />}
        </TouchableOpacity>
      </View>

      {/* ── List ── */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        {isLoading ? (
          <View style={styles.emptyBlock}>
            <Ionicons name="time-outline" size={28} color={palette.textMuted} />
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>Loading…</Text>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Ionicons name="receipt-outline" size={32} color={palette.textMuted} />
            <Text style={[styles.emptyText, { color: palette.text }]}>
              {search ? 'No matching transactions' : tab === 'completed' ? 'No payments yet' : 'Nothing in progress'}
            </Text>
            <Text style={[styles.emptySubText, { color: palette.textMuted }]}>
              {tab === 'completed' ? 'Completed payments will show up here.' : 'Invoices that are still pending will show up here.'}
            </Text>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.key} style={{ marginBottom: 8 }}>
              <Text style={[styles.dateHeading, { color: palette.textMuted }]}>{group.heading}</Text>
              <View style={[styles.groupCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
                {group.items.map((inv, idx) => {
                  const tagInfo = getInvoiceTag(inv);
                  const isPaid = inv.status === 'PAID';
                  const statusColor = isPaid
                    ? '#10B981'
                    : inv.status === 'PENDING_VERIFICATION'
                      ? '#3B82F6'
                      : inv.status === 'OVERDUE'
                        ? '#EF4444'
                        : '#F59E0B';
                  return (
                    <View
                      key={inv.id}
                      style={[
                        styles.txRow,
                        idx !== group.items.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: palette.border,
                        },
                      ]}>
                      <View style={[styles.txIcon, { backgroundColor: statusColor + '18' }]}>
                        <Ionicons
                          name={isPaid ? 'checkmark' : inv.status === 'OVERDUE' ? 'alert' : 'time-outline'}
                          size={16}
                          color={statusColor}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.txTitle, { color: palette.text }]} numberOfLines={1}>
                          {inv.description || tagInfo.label}
                        </Text>
                        <Text style={[styles.txSub, { color: palette.textMuted }]} numberOfLines={1}>
                          {inv.student?.fullName || 'Student'} · {tagInfo.label}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.txAmount, { color: palette.text }]}>
                          {formatCurrency(Number(inv.amount || 0), inv.currency)}
                        </Text>
                        <Text style={[styles.txStatus, { color: statusColor }]}>
                          {isPaid
                            ? 'Paid'
                            : inv.status === 'PENDING_VERIFICATION'
                              ? 'Under Review'
                              : inv.status === 'OVERDUE'
                                ? 'Overdue'
                                : inv.status === 'PARTIALLY_PAID'
                                  ? 'Partial'
                                  : 'Unpaid'}
                        </Text>
                      </View>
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

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 17, letterSpacing: -0.3 },

  summaryBlock: { alignItems: 'center', paddingVertical: 20 },
  summaryLabel: {
    fontFamily: 'NunitoSemiBold',
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  summaryAmount: { fontFamily: 'Cabinet-Bold', fontSize: 28, letterSpacing: -1, marginTop: 4 },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 14,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: 'Nunito', fontSize: 14 },

  tabRow: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  tabBtn: { marginRight: 24, paddingBottom: 12, alignItems: 'center' },
  tabTxt: { fontFamily: 'NunitoBold', fontSize: 14 },
  tabIndicator: { marginTop: 8, height: 2, width: '100%', borderRadius: 1 },

  dateHeading: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 8,
  },
  groupCard: { marginHorizontal: 20, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  txIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  txTitle: { fontFamily: 'NunitoBold', fontSize: 13.5 },
  txSub: { fontFamily: 'Nunito', fontSize: 11.5, marginTop: 2 },
  txAmount: { fontFamily: 'NunitoBlack', fontSize: 14 },
  txStatus: { fontFamily: 'NunitoSemiBold', fontSize: 10.5, marginTop: 2 },

  emptyBlock: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 15 },
  emptySubText: { fontFamily: 'Nunito', fontSize: 13, textAlign: 'center', paddingHorizontal: 40 },
});
