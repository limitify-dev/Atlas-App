import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { parentService } from '@/api/services/parent.service';
import { format } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';

export default function Financials() {
  const { palette, isDark } = useTheme();
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'financials'],
    queryFn: () => parentService.getMyFinancials(),
    staleTime: 30000,
  });

  const invoices = data?.invoices || [];
  const outstanding = data?.summary?.outstanding || 0;
  const formattedOutstanding = `$${outstanding.toFixed(2)}`;
  const hasInvoices = invoices.length > 0;

  const paymentNotice = useMemo(() => {
    if (!hasInvoices) return 'No outstanding invoices at the moment.';
    return 'Missing-library-book invoices are generated automatically and billed to the linked parent account.';
  }, [hasInvoices]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-6 pb-2 pt-4">
        <Text className="font-header text-2xl" style={{ color: palette.text }}>Financials</Text>
        <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
          Manage school fees and payments
        </Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-4">
        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text className="mb-1 font-n-bold text-sm uppercase tracking-widest text-indigo-100">
            Total Outstanding
          </Text>
          <Text className="mb-4 font-n-black text-4xl text-white">{formattedOutstanding}</Text>
          <View style={styles.payButton}>
            <Text className="font-n-bold text-base text-indigo-600">
              {outstanding > 0 ? `${invoices.length} Invoice(s)` : 'No Due Balance'}
            </Text>
          </View>
        </View>

        <View className="mb-4 mt-8 flex-row items-center justify-between">
          <Text className="font-n-black text-xl" style={{ color: palette.text }}>Invoices</Text>
          <Text className="font-n-bold text-sm text-main">{invoices.length}</Text>
        </View>

        {isLoading ? (
          <View
            className="rounded-2xl p-5"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
            <Text className="font-n-semibold" style={{ color: palette.textMuted }}>Loading financial records...</Text>
          </View>
        ) : (
          invoices.map((inv) => {
            const isExpanded = expandedInvoiceId === inv.id;
            const issuedAt = inv.issuedAt ? format(new Date(inv.issuedAt), 'MMM d, yyyy') : 'N/A';
            const dueAt = inv.transaction?.dueDate
              ? format(new Date(inv.transaction.dueDate), 'MMM d, yyyy')
              : 'N/A';
            const amountText = `$${Number(inv.amount || 0).toFixed(2)}`;
            const isPaid = inv.status === 'PAID';

            return (
              <TouchableOpacity
                key={inv.id}
                style={[
                  styles.invoiceItem,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
                activeOpacity={0.75}
                onPress={() => setExpandedInvoiceId((prev) => (prev === inv.id ? null : inv.id))}>
                <View className="flex-row items-center">
                  <View style={styles.iconWrapper}>
                    <MaterialCommunityIcons
                      name="file-document-outline"
                      size={24}
                      color={isPaid ? '#10B981' : '#F59E0B'}
                    />
                  </View>
                  <View className="ml-4 flex-1">
                      <Text className="font-n-bold text-base" style={{ color: palette.text }}>
                        {inv.student?.fullName || 'Student'}
                      </Text>
                    <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
                      {issuedAt} • {inv.id.slice(0, 8).toUpperCase()}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-n-black text-base" style={{ color: palette.text }}>{amountText}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isPaid ? '#ECFDF5' : '#FFFBEB' },
                      ]}>
                      <Text style={[styles.statusText, { color: isPaid ? '#10B981' : '#F59E0B' }]}>
                        {isPaid ? 'PAID' : 'UNPAID'}
                      </Text>
                    </View>
                  </View>
                </View>
                {isExpanded && (
                  <View className="mt-4 rounded-xl p-3" style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.cardSoft }}>
                    <Text className="font-n-semibold text-xs" style={{ color: palette.text }}>
                      {inv.book?.title || 'Missing Book'} ({inv.bookCopy?.code || 'N/A'})
                    </Text>
                    <Text className="font-n-regular mt-1 text-xs" style={{ color: palette.textMuted }}>
                      {inv.book?.author || 'Unknown Author'}
                    </Text>
                    <Text className="mt-2 font-n-medium text-xs" style={{ color: palette.textMuted }}>
                      Student: {inv.student?.fullName || 'N/A'} •{' '}
                      {inv.student?.section || inv.student?.grade || 'No class'}
                    </Text>
                    <Text className="mt-1 font-n-medium text-xs" style={{ color: palette.textMuted }}>
                      Issued: {issuedAt} • Due: {dueAt}
                    </Text>
                    {inv.transaction?.remarks ? (
                      <Text className="font-n-regular mt-1 text-xs" style={{ color: palette.textMuted }}>
                        {inv.transaction.remarks}
                      </Text>
                    ) : null}
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        )}

        {/* {!isLoading && !hasInvoices && (
          <View className="rounded-2xl bg-white p-5">
            <Text className="font-n-semibold text-gray-500">No invoices available right now.</Text>
          </View>
        )} */}

        <View className="mb-10 mt-6 rounded-3xl p-6" style={{ borderWidth: 1, borderColor: isDark ? '#1E40AF' : '#BFDBFE', backgroundColor: isDark ? '#0F1D42' : '#EFF6FF' }}>
          <View className="mb-2 flex-row items-center">
            <Ionicons name="information-circle" size={20} color="#3B82F6" />
            <Text className="ml-2 font-n-bold text-sm text-blue-700">Payment Notice</Text>
          </View>
          <Text className="font-n-regular text-xs leading-relaxed" style={{ color: isDark ? '#93C5FD' : '#2563EB' }}>
            {paymentNotice}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  balanceCard: {
    backgroundColor: '#005ec4',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#005ec4',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  payButton: {
    backgroundColor: 'white',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  invoiceItem: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F8FAFC',
  },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
