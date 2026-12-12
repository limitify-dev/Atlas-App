import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { pollsService, type PollApi } from '@/api/services/polls.service';
import { useTheme } from '@/context/ThemeContext';
import {
  ConnectCard,
  EmptyState,
  FilterRow,
  StatusChip,
  Txt,
  hitSlop,
  radius,
  spacing,
  type FilterItem,
} from '@/components/connect';

type Filter = 'All' | 'Active' | 'Closed';

const FILTERS: FilterItem[] = [
  { key: 'All', label: 'All' },
  { key: 'Active', label: 'Active', icon: 'ellipse' },
  { key: 'Closed', label: 'Closed', icon: 'lock-closed-outline' },
];

function pct(votes: number, total: number) {
  return total ? Math.round((votes / total) * 100) : 0;
}

function PollAdminCard({ poll, onClose, onDelete }: { poll: PollApi; onClose: () => void; onDelete: () => void }) {
  const { palette } = useTheme();
  const isActive = poll.status === 'ACTIVE';
  const leader = Math.max(0, ...poll.options.map((o) => o.votes));

  const menu = () => {
    Alert.alert(poll.question, undefined, [
      ...(isActive ? [{ text: 'Close voting', onPress: onClose }] : []),
      { text: 'Delete poll', style: 'destructive' as const, onPress: onDelete },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  return (
    <ConnectCard onLongPress={menu}>
      <View style={styles.cardHead}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt preset="headline" numberOfLines={3}>
            {poll.question}
          </Txt>
          <Txt preset="caption" color="textMuted">
            {poll.audience?.toLowerCase() ?? 'everyone'}
            {poll.expiresAt
              ? ` · ${isActive ? 'closes' : 'closed'} ${format(new Date(poll.expiresAt), 'MMM d')}`
              : ''}
          </Txt>
        </View>
        <View style={styles.headRight}>
          <StatusChip
            label={isActive ? 'Active' : 'Closed'}
            icon={isActive ? 'ellipse' : 'lock-closed'}
            tone={isActive ? 'success' : 'neutral'}
          />
          <Pressable onPress={menu} hitSlop={hitSlop} style={styles.menuBtn}>
            <Ionicons name="ellipsis-horizontal" size={18} color={palette.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.options}>
        {poll.options.map((opt) => {
          const percent = pct(opt.votes, poll.totalVotes);
          const isLeader = opt.votes === leader && leader > 0;
          return (
            <View key={opt.id} style={[styles.option, { borderColor: palette.border }]}>
              <View
                style={[
                  styles.optionFill,
                  { width: `${percent}%`, backgroundColor: palette.primary + (isLeader ? '2A' : '14') },
                ]}
              />
              <View style={styles.optionRow}>
                <Txt preset="subhead" numberOfLines={1} style={styles.optionLabel}>
                  {opt.label}
                </Txt>
                <Txt preset="subhead" color={isLeader ? 'primary' : 'textMuted'}>
                  {percent}%
                </Txt>
              </View>
            </View>
          );
        })}
      </View>

      <Txt preset="caption" color="textMuted" style={styles.footer}>
        {poll.totalVotes} {poll.totalVotes === 1 ? 'response' : 'responses'}
        {poll.allowMultiple ? ' · multiple choice' : ''}
      </Txt>
    </ConnectCard>
  );
}

export default function AdminPollsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();
  const [filter, setFilter] = useState<Filter>('All');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['admin', 'polls'],
    queryFn: async () => (await pollsService.getPolls()).data ?? [],
    refetchInterval: 30_000,
  });

  const polls = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const active = polls.filter((p) => p.status === 'ACTIVE').length;
  const closed = polls.filter((p) => p.status === 'CLOSED').length;

  const filtered = useMemo(() => {
    if (filter === 'Active') return polls.filter((p) => p.status === 'ACTIVE');
    if (filter === 'Closed') return polls.filter((p) => p.status === 'CLOSED');
    return polls;
  }, [polls, filter]);

  const invalidate = () =>
    queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('polls') });

  const closeMutation = useMutation({
    mutationFn: (id: string) => pollsService.close(id),
    onSuccess: invalidate,
    onError: (e: any) => Alert.alert('Couldn’t close poll', e?.message || 'Please try again.'),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => pollsService.remove(id),
    onSuccess: invalidate,
    onError: (e: any) => Alert.alert('Couldn’t delete poll', e?.message || 'Please try again.'),
  });

  const confirmDelete = (id: string) =>
    Alert.alert('Delete poll?', 'This removes the poll and its responses.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(id) },
    ]);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.background }}
      edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={hitSlop} style={styles.headerIcon}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Polls</Text>
          {!isLoading && (
            <Text style={[styles.headerSubtitle, { color: palette.textMuted }]}>
              {active > 0
                ? `${active} active · ${closed} closed`
                : `${polls.length} ${polls.length === 1 ? 'poll' : 'polls'}`}
            </Text>
          )}
        </View>
        <Pressable
          onPress={() => router.push('/(app)/(create)/poll' as any)}
          hitSlop={hitSlop}
          style={styles.headerIcon}>
          <Ionicons name="add" size={22} color={palette.text} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />
          }>
          <FilterRow items={FILTERS} activeKey={filter} onChange={(k) => setFilter(k as Filter)} />

          {filtered.length === 0 ? (
            <EmptyState
              icon="bar-chart-outline"
              title={filter === 'All' ? 'No polls yet' : `No ${filter.toLowerCase()} polls`}
              body="Create a poll to ask the school a quick question."
              action={{ label: 'New poll', onPress: () => router.push('/(app)/(create)/poll' as any) }}
            />
          ) : (
            <View style={styles.list}>
              {filtered.map((poll) => (
                <PollAdminCard
                  key={poll.id}
                  poll={poll}
                  onClose={() => closeMutation.mutate(poll.id)}
                  onDelete={() => confirmDelete(poll.id)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 23, letterSpacing: -0.35 },
  headerSubtitle: { fontFamily: 'Nunito', fontSize: 11, marginTop: -1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm + 2 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headRight: { alignItems: 'flex-end', gap: spacing.xs },
  menuBtn: { padding: 2 },
  options: { gap: spacing.sm, marginTop: spacing.md - 2 },
  option: { position: 'relative', borderRadius: radius.md, borderWidth: 1, overflow: 'hidden' },
  optionFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md - 4,
    paddingVertical: 10,
  },
  optionLabel: { flex: 1 },
  footer: { marginTop: spacing.sm + 2 },
});
