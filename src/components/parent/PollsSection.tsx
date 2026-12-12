import React, { useRef, useState } from 'react';
import { View, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pollsService, PollApi } from '@/api/services/polls.service';
import { useTheme } from '@/context/ThemeContext';
import { ConnectCard, Txt, radius, spacing } from '@/components/connect';

function pct(votes: number, total: number) {
  if (!total) return 0;
  return Math.round((votes / total) * 100);
}

function PollCard({ poll, onVoted }: { poll: PollApi; onVoted: (pollId: string) => void }) {
  const { palette } = useTheme();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>(poll.myOptionIds ?? []);
  // Local snapshot so results show immediately after voting without a refetch.
  const [voted, setVoted] = useState(poll);
  const hasVoted = voted.hasVoted ?? (poll.myOptionIds?.length ?? 0) > 0;

  const [showThumbsUp, setShowThumbsUp] = useState(false);
  const thumbScale = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;

  function celebrateAndDismiss() {
    setShowThumbsUp(true);
    thumbScale.setValue(0);
    Animated.sequence([
      Animated.spring(thumbScale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
      Animated.delay(750),
      Animated.timing(cardOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) onVoted(poll.id);
    });
  }

  const voteMutation = useMutation({
    mutationFn: (optionIds: string[]) => pollsService.vote(poll.id, optionIds),
    onSuccess: (res) => {
      // Merge tallies from the response, mark as voted.
      setVoted((prev) => ({
        ...prev,
        options: res.data.options,
        totalVotes: res.data.totalVotes,
        hasVoted: true,
        myOptionIds: selected,
      }));
      // The poll shouldn't come back after this — it's removed from the feed
      // once the confirmation animation finishes (see celebrateAndDismiss).
      queryClient.invalidateQueries({ queryKey: ['parent', 'polls'] });
      celebrateAndDismiss();
    },
  });

  const toggle = (optionId: string) => {
    if (hasVoted) return;
    if (poll.allowMultiple) {
      setSelected((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
    } else {
      // Single-choice: tapping an option votes immediately.
      setSelected([optionId]);
      voteMutation.mutate([optionId]);
    }
  };

  const showResults = hasVoted;

  return (
    <Animated.View style={{ opacity: cardOpacity }}>
      <ConnectCard>
        <View style={styles.cardHeader}>
          <Ionicons name="bar-chart-outline" size={16} color={palette.primary} />
          <Txt preset="headline" style={styles.question}>
            {voted.question}
          </Txt>
        </View>

        <View style={{ gap: spacing.sm, marginTop: spacing.md - 4 }}>
          {voted.options.map((opt) => {
            const isMine = (voted.myOptionIds ?? selected).includes(opt.id);
            const percent = pct(opt.votes, voted.totalVotes);
            return (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={showResults ? 1 : 0.7}
                onPress={() => toggle(opt.id)}
                disabled={showResults || voteMutation.isPending}
                style={[
                  styles.option,
                  {
                    borderColor: isMine ? palette.primary : palette.border,
                    backgroundColor: palette.background,
                  },
                ]}>
                {showResults && (
                  <View
                    style={[
                      styles.optionFill,
                      { width: `${percent}%`, backgroundColor: palette.primary + '1A' },
                    ]}
                  />
                )}
                <View style={styles.optionRow}>
                  {!showResults && (
                    <Ionicons
                      name={
                        poll.allowMultiple
                          ? isMine
                            ? 'checkbox'
                            : 'square-outline'
                          : isMine
                            ? 'radio-button-on'
                            : 'radio-button-off'
                      }
                      size={16}
                      color={isMine ? palette.primary : palette.textMuted}
                    />
                  )}
                  <Txt
                    preset="subhead"
                    style={[styles.optionLabel, { fontFamily: isMine ? 'NunitoExtraBold' : 'NunitoSemiBold' }]}
                    numberOfLines={1}>
                    {opt.label}
                  </Txt>
                  {showResults && (
                    <Txt preset="caption" color="textMuted" style={styles.optionPct}>
                      {percent}%
                    </Txt>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Multi-select submit */}
        {poll.allowMultiple && !hasVoted && (
          <TouchableOpacity
            disabled={selected.length === 0 || voteMutation.isPending}
            onPress={() => voteMutation.mutate(selected)}
            style={[
              styles.submitBtn,
              { backgroundColor: palette.primary, opacity: selected.length === 0 ? 0.5 : 1 },
            ]}>
            <Txt preset="headline" color="#fff">
              {voteMutation.isPending ? 'Submitting…' : 'Submit vote'}
            </Txt>
          </TouchableOpacity>
        )}

        <Txt preset="caption" color="textMuted" style={styles.footer}>
          {voted.totalVotes} {voted.totalVotes === 1 ? 'response' : 'responses'}
          {showResults ? ' · You voted' : ''}
        </Txt>

        {/* Vote confirmation — animated thumbs up, then the card dismisses itself */}
        {showThumbsUp && (
          <View style={[styles.thumbsOverlay, { backgroundColor: palette.card }]}>
            <Animated.View
              style={[
                styles.thumbsCircle,
                { backgroundColor: palette.primary, transform: [{ scale: thumbScale }] },
              ]}>
              <Ionicons name="thumbs-up" size={30} color="#fff" />
            </Animated.View>
            <Txt preset="headline">Thanks for voting!</Txt>
          </View>
        )}
      </ConnectCard>
    </Animated.View>
  );
}

export function PollsSection() {
  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'polls'],
    queryFn: async () => (await pollsService.getMyPolls()).data ?? [],
    staleTime: 30_000,
  });
  // Polls already voted on (this session's animation just finished, or the
  // server already had a recorded vote) never show again.
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const polls = Array.isArray(data)
    ? data.filter((p) => p.status === 'ACTIVE' && !p.hasVoted && !dismissed.has(p.id))
    : [];
  if (isLoading || polls.length === 0) return null; // Hide entirely when there are no polls.

  return (
    <View style={{ marginTop: spacing.lg }}>
      <View style={[styles.sectionHeader, { paddingHorizontal: spacing.lg }]}>
        <Txt preset="label" color="textMuted">
          Polls
        </Txt>
      </View>
      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md - 4 }}>
        {polls.map((poll) => (
          <PollCard
            key={poll.id}
            poll={poll}
            onVoted={(id) => setDismissed((prev) => new Set(prev).add(id))}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm + 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  question: { flex: 1 },
  option: { position: 'relative', borderRadius: radius.md, borderWidth: 1, overflow: 'hidden' },
  optionFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md - 4, paddingVertical: 11 },
  optionLabel: { flex: 1 },
  optionPct: { fontFamily: 'NunitoExtraBold' },
  submitBtn: { marginTop: spacing.md - 4, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center' },
  footer: { marginTop: spacing.sm + 2 },
  thumbsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  thumbsCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
