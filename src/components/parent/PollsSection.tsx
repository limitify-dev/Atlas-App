import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pollsService, PollApi } from '@/api/services/polls.service';
import { useTheme } from '@/context/ThemeContext';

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
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.cardHeader}>
          <Ionicons name="bar-chart-outline" size={16} color={palette.primary} />
          <Text style={[styles.question, { color: palette.text }]}>{voted.question}</Text>
        </View>

        <View style={{ gap: 8, marginTop: 12 }}>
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
                  <Text
                    style={[
                      styles.optionLabel,
                      { color: palette.text, fontWeight: isMine ? '800' : '600' },
                    ]}
                    numberOfLines={1}>
                    {opt.label}
                  </Text>
                  {showResults && (
                    <Text style={[styles.optionPct, { color: palette.textMuted }]}>{percent}%</Text>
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
            <Text style={styles.submitText}>
              {voteMutation.isPending ? 'Submitting…' : 'Submit vote'}
            </Text>
          </TouchableOpacity>
        )}

        <Text style={[styles.footer, { color: palette.textMuted }]}>
          {voted.totalVotes} {voted.totalVotes === 1 ? 'response' : 'responses'}
          {showResults ? ' · You voted' : ''}
        </Text>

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
            <Text style={[styles.thumbsText, { color: palette.text }]}>Thanks for voting!</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

export function PollsSection() {
  const { palette } = useTheme();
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
    <View style={{ marginTop: 24 }}>
      <View style={[styles.sectionHeader, { paddingHorizontal: 20 }]}>
        <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Polls</Text>
      </View>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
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
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  card: { position: 'relative', borderRadius: 16, borderWidth: 1, padding: 16, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  question: { flex: 1, fontSize: 14, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  option: { position: 'relative', borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  optionFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 11 },
  optionLabel: { flex: 1, fontSize: 13, fontFamily: 'NunitoSemiBold' },
  optionPct: { fontSize: 12, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  submitBtn: { marginTop: 12, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  submitText: { color: '#fff', fontSize: 13, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  footer: { marginTop: 10, fontSize: 11, fontFamily: 'Nunito' },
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
  thumbsText: { fontSize: 13, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
});
