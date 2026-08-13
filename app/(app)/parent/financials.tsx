import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  Platform,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useRouter } from 'expo-router';
import { parentService } from '@/api/services/parent.service';
import { format } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';

type InvoiceType = 'all' | 'library' | 'fees';

function getInvoiceType(inv: any): 'library' | 'fees' {
  return inv.book ? 'library' : 'fees';
}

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

/** Pill label/color for an invoice: its own category when set, else the generic type. */
function getInvoiceTag(inv: any): { label: string; color: string } {
  if (getInvoiceType(inv) === 'library') {
    return { label: 'Library', color: '#8B5CF6' };
  }
  const cat = String(inv.category ?? '').trim();
  if (!cat) return { label: 'School Fees', color: '#F59E0B' };
  return {
    label: cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase(),
    color: CATEGORY_COLORS[cat.toLowerCase()] ?? '#F59E0B',
  };
}

export default function Financials() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<InvoiceType>('all');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedInvoiceForGrace, setSelectedInvoiceForGrace] = useState<string | null>(null);
  const [selectedGraceDate, setSelectedGraceDate] = useState<Date>(new Date());

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['parent', 'financials'],
    queryFn: () => parentService.getMyFinancials(),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const summaryCurrency = data?.summary?.currency || 'USD';
  const [paymentNote, setPaymentNote] = useState<string>('');

  const submitProofMutation = useMutation({
    mutationFn: ({ invoiceId, note }: { invoiceId: string; note?: string }) =>
      parentService.submitPaymentProof(invoiceId, 'parent_mark_paid', note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'financials'] });
      queryClient.invalidateQueries({ queryKey: ['parent', 'financials-strip'] });
      Alert.alert('Success', 'Payment notification sent. The bursar will review and mark as paid.');
      setPaymentNote('');
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.message || 'Failed to submit payment notification.');
    },
  });

  const promiseMutation = useMutation({
    mutationFn: ({
      invoiceId,
      promisedDate,
      note,
    }: {
      invoiceId: string;
      promisedDate: string;
      note?: string;
    }) => parentService.promiseToPay(invoiceId, promisedDate, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'financials'] });
      queryClient.invalidateQueries({ queryKey: ['parent', 'financials-strip'] });
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.message || 'Failed to submit payment promise.');
    },
  });

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const invoices = data?.invoices || [];
  const outstanding = data?.summary?.outstanding || 0;
  const paidInvoices = invoices.filter((inv) => inv.status === 'PAID');
  const activeInvoices = invoices.filter((inv) => inv.status !== 'PAID');
  const paidCount = paidInvoices.length;
  const unpaidCount = activeInvoices.length;
  const hasOutstanding = outstanding > 0;
  // Paid invoices move to the History panel — the main list is current/owed only.
  const filteredInvoices =
    activeFilter === 'all'
      ? activeInvoices
      : activeInvoices.filter((inv) => getInvoiceType(inv) === activeFilter);
  const recentTransactions = [...paidInvoices]
    .sort((a, b) => {
      const ad = a.paidAt || a.issuedAt || '';
      const bd = b.paidAt || b.issuedAt || '';
      return bd.localeCompare(ad);
    })
    .slice(0, 4);

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    if (currency === 'RWF') {
      return `${amount.toLocaleString('en-RW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} RWF`;
    }
    if (currency === 'USD') {
      return `$${amount.toFixed(2)}`;
    }
    return `${currency} ${amount.toFixed(2)}`;
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* ── Header ── */}
      <View
        style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Financials</Text>
        </View>
        <TouchableOpacity
          style={[styles.historyBtn]}
          activeOpacity={0.7}
          accessibilityLabel="Payment history"
          onPress={() => router.push('/(app)/parent/payment-history' as any)}>
          <Ionicons name="time-outline" size={20} color={palette.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005EC4" />
        }>
        {/* ── Balance Block ── */}
        <View style={styles.balanceBlock}>
          <Text style={[styles.balanceLabel, { color: palette.textMuted }]}>
            {hasOutstanding ? 'Total Outstanding' : 'Balance Due'}
          </Text>
          <Text style={[styles.balanceAmount, { color: hasOutstanding ? '#EF4444' : '#10B981' }]}>
            {formatCurrency(outstanding, summaryCurrency)}
          </Text>

          <View style={styles.balanceStats}>
            <View style={styles.balanceStat}>
              <Text style={[styles.balanceStatNum, { color: palette.text }]}>{unpaidCount}</Text>
              <Text style={[styles.balanceStatLabel, { color: palette.textMuted }]}>Unpaid</Text>
            </View>
            <View style={[styles.balanceStatDivider, { backgroundColor: palette.border }]} />
            <View style={styles.balanceStat}>
              <Text style={[styles.balanceStatNum, { color: palette.text }]}>{paidCount}</Text>
              <Text style={[styles.balanceStatLabel, { color: palette.textMuted }]}>Paid</Text>
            </View>
            <View style={[styles.balanceStatDivider, { backgroundColor: palette.border }]} />
            <View style={styles.balanceStat}>
              <Text style={[styles.balanceStatNum, { color: palette.text }]}>
                {invoices.length}
              </Text>
              <Text style={[styles.balanceStatLabel, { color: palette.textMuted }]}>Total</Text>
            </View>
          </View>

          {/* Status line */}
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: hasOutstanding ? '#EF4444' : '#10B981' },
              ]}
            />
            <Text style={[styles.statusText, { color: palette.textMuted }]}>
              {hasOutstanding
                ? `${unpaidCount} invoice${unpaidCount !== 1 ? 's' : ''} need attention`
                : 'All payments up to date'}
            </Text>
          </View>
        </View>

        {/* ── Section label + filter chips ──
        <View style={[styles.sectionHeader, { borderBottomColor: palette.border }]}>
          <Text style={[styles.sectionLabel, { color: palette.text }]}>Invoices</Text>
          {invoices.length > 0 && (
            <Text style={[styles.sectionCount, { color: palette.textMuted }]}>
              {filteredInvoices.length}
            </Text>
          )}
        </View> */}

        {/* ── Invoice Rows ── */}
        {isLoading ? (
          <View style={styles.emptyBlock}>
            <Ionicons name="time-outline" size={28} color={palette.textMuted} />
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>Loading…</Text>
          </View>
        ) : filteredInvoices.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Ionicons name="checkmark-circle-outline" size={36} color="#10B981" />
            <Text style={[styles.emptyText, { color: palette.text }]}>
              {invoices.length === 0?
                 'No invoices':'No Pending Invoices'}
            </Text>
            <Text style={[styles.emptySubText, { color: palette.textMuted }]}>
              {invoices.length === 0
                ? 'No outstanding or past invoices.'
                : 'All invoices are paid.'}
            </Text>
          </View>
        ) : (
          filteredInvoices.map((inv, idx) => {
            const isExpanded = expandedInvoiceId === inv.id;
            const issuedAt = inv.issuedAt ? format(new Date(inv.issuedAt), 'MMM d, yyyy') : 'N/A';
            const dueAt = inv.transaction?.dueDate
              ? format(new Date(inv.transaction.dueDate), 'MMM d, yyyy')
              : 'N/A';
            const amountText = formatCurrency(Number(inv.amount || 0), inv.currency);
            const isPaid = inv.status === 'PAID';
            const isLast = idx === filteredInvoices.length - 1;
            const invType = getInvoiceType(inv);
            const tag = getInvoiceTag(inv);

            return (
              <View key={inv.id}>
                <TouchableOpacity
                  style={[
                    styles.invoiceRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}
                  activeOpacity={0.6}
                  onPress={() => setExpandedInvoiceId((prev) => (prev === inv.id ? null : inv.id))}>
                  {/* Info */}
                  <View style={{ flex: 1 }}>
                    <View style={styles.invoiceNameRow}>
                      <Text style={[styles.invoiceName, { color: palette.text }]} numberOfLines={1}>
                        {inv.student?.fullName || 'Student'}
                      </Text>
                      <View
                        style={[
                          styles.invoiceTypePill,
                          { backgroundColor: tag.color + '18' },
                        ]}>
                        <Text style={[styles.invoiceTypeTxt, { color: tag.color }]}>
                          {tag.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.invoiceMeta, { color: palette.textMuted }]}>
                      {issuedAt} · {inv.id.slice(0, 8).toUpperCase()}
                    </Text>
                  </View>

                  {/* Amount + status */}
                  <View style={{ alignItems: 'flex-end', marginLeft: 12 }}>
                    <Text style={[styles.invoiceAmount, { color: palette.text }]}>
                      {amountText}
                    </Text>
                    <Text
                      style={[
                        styles.invoiceStatus,
                        {
                          color: isPaid
                            ? '#10B981'
                            : inv.status === 'PENDING_VERIFICATION'
                              ? '#3B82F6'
                              : inv.status === 'OVERDUE'
                                ? '#EF4444'
                                : inv.activePromise
                                  ? '#8B5CF6'
                                  : '#F59E0B',
                        },
                      ]}>
                      {isPaid
                        ? 'Paid'
                        : inv.status === 'PENDING_VERIFICATION'
                          ? 'Under Review'
                          : inv.status === 'OVERDUE'
                            ? 'Overdue'
                            : inv.status === 'PARTIALLY_PAID'
                              ? 'Partial'
                              : inv.activePromise
                                ? 'Extension Pending'
                                : 'Unpaid'}
                    </Text>
                  </View>

                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={palette.textMuted}
                    style={{ marginLeft: 10 }}
                  />
                </TouchableOpacity>

                {/* Expanded detail */}
                {isExpanded && (
                  <View
                    style={[
                      styles.invoiceDetail,
                      {
                        backgroundColor: isDark ? '#ffffff08' : '#00000005',
                        borderTopColor: palette.border,
                        borderBottomColor: !isLast ? palette.border : 'transparent',
                        borderBottomWidth: !isLast ? StyleSheet.hairlineWidth : 0,
                      },
                    ]}>
                    {invType === 'library' ? (
                      <>
                        <Text style={[styles.detailBookTitle, { color: palette.text }]}>
                          {inv.book?.title || 'Missing Book'}
                        </Text>
                        {inv.book?.author && (
                          <Text style={[styles.detailBookAuthor, { color: palette.textMuted }]}>
                            {inv.book.author}
                          </Text>
                        )}
                      </>
                    ) : (
                      <>
                        <Text style={[styles.detailBookTitle, { color: palette.text }]}>
                          {inv.description || 'School Fee'}
                        </Text>
                        {inv.feeDescription && (
                          <Text style={[styles.detailBookAuthor, { color: palette.textMuted }]}>
                            {inv.feeDescription}
                          </Text>
                        )}
                        {inv.term && (
                          <Text style={[styles.detailBookAuthor, { color: palette.textMuted }]}>
                            Term: {inv.term}
                          </Text>
                        )}
                        {inv.category && (
                          <Text style={[styles.detailBookAuthor, { color: palette.textMuted }]}>
                            Category: {inv.category}
                          </Text>
                        )}
                      </>
                    )}

                    <View style={[styles.detailDivider, { backgroundColor: palette.border }]} />

                    <DetailLine
                      label="Student"
                      value={inv.student?.fullName || 'N/A'}
                      palette={palette}
                    />
                    <DetailLine
                      label="Class"
                      value={inv.student?.grade! + inv.student?.section! || 'N/A'}
                      palette={palette}
                    />
                    <DetailLine label="Issued" value={issuedAt} palette={palette} />
                    <DetailLine label="Due" value={dueAt} palette={palette} />
                    {invType === 'library' && inv.bookCopy?.code && (
                      <DetailLine label="Copy code" value={inv.bookCopy.code} palette={palette} />
                    )}
                    {inv.transaction?.remarks && (
                      <DetailLine label="Note" value={inv.transaction.remarks} palette={palette} />
                    )}
                    {invType === 'fees' && inv.amountOutstanding !== undefined && (
                      <DetailLine
                        label="Outstanding"
                        value={formatCurrency(inv.amountOutstanding, inv.currency)}
                        palette={palette}
                      />
                    )}
                    {!isPaid && inv.gracePeriodApproved && (
                      <View
                        style={[
                          styles.graceBanner,
                          {
                            backgroundColor: isDark ? '#0f2e1f' : '#F0FDF4',
                            borderColor: isDark ? '#166534' : '#BBF7D0',
                          },
                        ]}>
                        <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.graceBannerTitle, { color: '#10B981' }]}>
                            Grace Period Granted
                          </Text>
                          <Text
                            style={[
                              styles.graceBannerSub,
                              { color: isDark ? '#4ade80' : '#166534' },
                            ]}>
                            New due date: {format(new Date(inv.gracePeriodApproved), 'MMM d, yyyy')}
                          </Text>
                        </View>
                      </View>
                    )}
                    {!isPaid && inv.activePromise && (
                      <DetailLine
                        label="Extension Requested"
                        value={format(new Date(inv.activePromise.promisedDate), 'MMM d, yyyy')}
                        palette={palette}
                      />
                    )}

                    {/* Extension pending banner */}
                    {!isPaid && inv.activePromise && (
                      <View
                        style={[
                          styles.extensionBanner,
                          {
                            backgroundColor: isDark ? '#2e1f5e' : '#F5F3FF',
                            borderColor: isDark ? '#4c2f8a' : '#DDD6FE',
                          },
                        ]}>
                        <Ionicons name="time-outline" size={14} color="#8B5CF6" />
                        <Text style={[styles.extensionBannerText, { color: '#8B5CF6' }]}>
                          Extension requested until{' '}
                          {format(new Date(inv.activePromise.promisedDate), 'MMM d, yyyy')}
                        </Text>
                      </View>
                    )}

                    {/* Payment actions - only for unpaid invoices */}
                    {inv.status === 'UNPAID' && (
                      <View style={[styles.paymentActions, { marginTop: 16, gap: 8 }]}>
                        <TouchableOpacity
                          style={[styles.paymentBtn, { backgroundColor: '#10B981' }]}
                          onPress={() => {
                            Alert.alert(
                              'Mark as Paid?',
                              paymentNote
                                ? `Note: ${paymentNote}`
                                : 'This will notify the bursar that you have made the payment.',
                              [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Confirm',
                                  onPress: () => {
                                    submitProofMutation.mutate({
                                      invoiceId: inv.id,
                                      note: paymentNote || 'Parent marked as paid',
                                    });
                                  },
                                },
                              ]
                            );
                          }}>
                          <Ionicons name="checkmark-circle" size={16} color="white" />
                          <Text style={[styles.paymentBtnText, { color: 'white' }]}>
                            Mark as Paid
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.paymentBtn, { backgroundColor: '#F59E0B' }]}
                          onPress={() => {
                            setSelectedInvoiceForGrace(inv.id);
                            setSelectedGraceDate(new Date());
                            setShowDatePicker(true);
                          }}>
                          <Ionicons name="time" size={16} color="white" />
                          <Text style={[styles.paymentBtnText, { color: 'white' }]}>
                            Request Extension
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}

        {/* ── Payment notice ── */}
        {/* {invoices.length > 0 && (
          <View style={styles.noticeRow}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={palette.textMuted}
              style={{ marginTop: 1 }}
            />
            <Text style={[styles.noticeText, { color: palette.textMuted }]}>
              Invoices are generated automatically and billed to the parent app account.
            </Text>
          </View>
        )} */}

        {/* Date Picker Modal for Grace Request */}
        {showDatePicker && (
          <Modal transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
            <TouchableOpacity
              style={styles.datePickerBackdrop}
              activeOpacity={1}
              onPress={() => setShowDatePicker(false)}
            />
            <View style={[styles.datePickerContainer, { backgroundColor: palette.card }]}>
              <Text style={[styles.datePickerTitle, { color: palette.text }]}>
                Select Extension Date
              </Text>
              <DateTimePicker
                value={selectedGraceDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date(Date.now() + 86400000)} // Tomorrow minimum
                onChange={(event, date) => {
                  if (date) setSelectedGraceDate(date);
                }}
                textColor={isDark ? '#E5E7EB' : '#0F172A'}
              />
              <View style={styles.datePickerActions}>
                <TouchableOpacity
                  style={[styles.datePickerBtn, { backgroundColor: palette.border }]}
                  onPress={() => setShowDatePicker(false)}>
                  <Text style={[styles.datePickerBtnText, { color: palette.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.datePickerBtn, { backgroundColor: '#F59E0B' }]}
                  onPress={() => {
                    if (selectedInvoiceForGrace) {
                      const promisedDate = selectedGraceDate.toISOString().split('T')[0];
                      promiseMutation.mutate({
                        invoiceId: selectedInvoiceForGrace,
                        promisedDate,
                        note: 'Parent requested payment extension',
                      });
                    }
                    setShowDatePicker(false);
                    setSelectedInvoiceForGrace(null);
                  }}>
                  <Text style={[styles.datePickerBtnText, { color: 'white' }]}>Request</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}
      </ScrollView>
    </View>
  );
}

function DetailLine({
  label,
  value,
  palette,
}: {
  label: string;
  value: string;
  palette: { text: string; textMuted: string };
}) {
  return (
    <View style={styles.detailLine}>
      <Text style={[styles.detailLabel, { color: palette.textMuted }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: palette.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  backBtn: { marginRight: 8 },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },

  // Balance
  balanceBlock: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 28 },
  balanceLabel: {
    fontFamily: 'NunitoSemiBold',
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  balanceAmount: { fontFamily: 'Cabinet-Bold', fontSize: 32, letterSpacing: -2, marginTop: 4 },
  balanceStats: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  balanceStat: { flex: 1, alignItems: 'center' },
  balanceStatNum: { fontFamily: 'NunitoBlack', fontSize: 20 },
  balanceStatLabel: { fontFamily: 'Nunito', fontSize: 11, marginTop: 2 },
  balanceStatDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, gap: 8 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontFamily: 'Nunito', fontSize: 13 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionLabel: { fontFamily: 'NunitoBold', fontSize: 15 },
  sectionCount: { fontFamily: 'Nunito', fontSize: 13 },

  // Invoice rows
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  invoiceIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  invoiceName: { fontFamily: 'NunitoBold', fontSize: 14 },
  invoiceMeta: { fontFamily: 'Nunito', fontSize: 11, marginTop: 2 },
  invoiceAmount: { fontFamily: 'NunitoBlack', fontSize: 15 },
  invoiceStatus: { fontFamily: 'NunitoSemiBold', fontSize: 11, marginTop: 2 },

  // Expanded detail
  invoiceDetail: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  detailBookTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  detailBookAuthor: {
    fontFamily: 'Nunito',
    fontSize: 12,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  detailDivider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  detailLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  detailLabel: { fontFamily: 'NunitoMedium', fontSize: 12 },
  detailValue: {
    fontFamily: 'NunitoSemiBold',
    fontSize: 12,
    textAlign: 'right',
    flex: 1,
    marginLeft: 16,
  },

  // Empty
  emptyBlock: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 15 },
  emptySubText: { fontFamily: 'Nunito', fontSize: 13, textAlign: 'center', paddingHorizontal: 40 },

  // Notice
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
    gap: 8,
  },
  noticeText: { fontFamily: 'Nunito', fontSize: 12, flex: 1, lineHeight: 18 },

  // Payment actions
  paymentActions: {
    flexDirection: 'row',
    gap: 8,
  },
  noteInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: 'Nunito',
    fontSize: 13,
  },
  paymentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  paymentBtnText: {
    fontFamily: 'NunitoBold',
    fontSize: 12,
    fontWeight: '700',
  },

  // Date Picker
  datePickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  datePickerContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 30,
  },
  datePickerTitle: {
    fontFamily: 'NunitoBold',
    fontSize: 18,
    marginBottom: 16,
    textAlign: 'center',
  },
  datePickerActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  datePickerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  datePickerBtnText: {
    fontFamily: 'NunitoBold',
    fontSize: 14,
  },

  // Filter chips
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterChipTxt: { fontFamily: 'NunitoBold', fontSize: 12 },

  // Extension banner
  extensionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
  },
  extensionBannerText: { fontFamily: 'NunitoSemiBold', fontSize: 12, flex: 1 },

  // Grace period banner
  graceBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
  },
  graceBannerTitle: { fontFamily: 'NunitoBold', fontSize: 12 },
  graceBannerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },

  // Invoice type label
  invoiceNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  invoiceTypePill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  invoiceTypeTxt: { fontFamily: 'NunitoBold', fontSize: 10, letterSpacing: 0.2 },

  // History button + modal
  historyBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyBtnText: { fontFamily: 'NunitoBold', fontSize: 12 },

  transactionsSection: { paddingHorizontal: 20, marginTop: 24 },
  transactionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
  },
  transactionsTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  viewAllBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  viewAllText: { fontFamily: 'NunitoSemiBold', fontSize: 12 },
  transactionsCard: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  transactionDetails: { flex: 1 },
  transactionLabel: { fontFamily: 'NunitoBold', fontSize: 13.5 },
  transactionSub: { fontFamily: 'Nunito', fontSize: 11.5, marginTop: 2 },
  transactionAmount: { fontFamily: 'NunitoBlack', fontSize: 14 },
  transactionStatus: { fontFamily: 'NunitoSemiBold', fontSize: 10.5, marginTop: 2 },
  historyContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  historyIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
