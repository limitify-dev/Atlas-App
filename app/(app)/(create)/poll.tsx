import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { pollsService } from '@/api/services/polls.service';
import { useTheme } from '@/context/ThemeContext';
import { Button, Txt, hitSlop, radius, spacing } from '@/components/connect';

const MAX_OPTIONS = 6;
const AUDIENCES = [
  { value: 'ALL', label: 'Everyone', icon: 'globe-outline' as const },
  { value: 'PARENTS', label: 'Parents', icon: 'people-outline' as const },
  { value: 'STAFF', label: 'Staff', icon: 'briefcase-outline' as const },
  { value: 'TEACHERS', label: 'Teachers', icon: 'book-outline' as const },
  { value: 'STUDENTS', label: 'Students', icon: 'school-outline' as const },
];

export default function PollComposer() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [audience, setAudience] = useState('ALL');
  const [hasClose, setHasClose] = useState(false);
  const [closeDate, setCloseDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d;
  });
  const [showPicker, setShowPicker] = useState(false);
  const [posting, setPosting] = useState(false);

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
  const canPost = question.trim().length > 0 && cleanOptions.length >= 2 && !posting;

  const setOption = (i: number, text: string) =>
    setOptions((cur) => cur.map((o, idx) => (idx === i ? text : o)));
  const addOption = () => setOptions((cur) => (cur.length >= MAX_OPTIONS ? cur : [...cur, '']));
  const removeOption = (i: number) =>
    setOptions((cur) => (cur.length <= 2 ? cur : cur.filter((_, idx) => idx !== i)));

  const submit = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      await pollsService.create({
        question: question.trim(),
        options: cleanOptions,
        audience,
        allowMultiple,
        expiresAt: hasClose ? closeDate.toISOString() : undefined,
        status: 'ACTIVE',
      });
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('polls') });
      Alert.alert('Poll published', 'Responses will start coming in.', [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Could not publish poll', e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={hitSlop} style={styles.barBtn}>
          <Txt preset="body" color="primary">
            Cancel
          </Txt>
        </Pressable>
        <Txt preset="headline">New poll</Txt>
        <Pressable onPress={submit} hitSlop={hitSlop} disabled={!canPost} style={styles.barBtn}>
          <Txt preset="headline" color={canPost ? 'primary' : 'textMuted'}>
            {posting ? '…' : 'Publish'}
          </Txt>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}>
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Txt preset="label" color="textMuted" style={styles.label}>
            Question
          </Txt>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="e.g. Which date suits the class trip?"
            placeholderTextColor={palette.textMuted}
            maxLength={160}
            style={[
              styles.input,
              { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
            ]}
          />

          <Txt preset="label" color="textMuted" style={styles.label}>
            Options
          </Txt>
          <View style={{ gap: spacing.sm }}>
            {options.map((opt, i) => (
              <View key={i} style={styles.optionRow}>
                <TextInput
                  value={opt}
                  onChangeText={(t) => setOption(i, t)}
                  placeholder={`Option ${i + 1}`}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.optionInput,
                    { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}
                />
                {options.length > 2 && (
                  <Pressable onPress={() => removeOption(i)} hitSlop={8} style={styles.optionRemove}>
                    <Ionicons name="close-circle" size={20} color={palette.textMuted} />
                  </Pressable>
                )}
              </View>
            ))}
          </View>
          {options.length < MAX_OPTIONS && (
            <Pressable onPress={addOption} style={styles.addOption} hitSlop={hitSlop}>
              <Ionicons name="add" size={16} color={palette.primary} />
              <Txt preset="subhead" color="primary">
                Add option
              </Txt>
            </Pressable>
          )}

          <Txt preset="label" color="textMuted" style={styles.label}>
            Audience
          </Txt>
          <View style={styles.pillRow}>
            {AUDIENCES.map((a) => {
              const active = audience === a.value;
              return (
                <Pressable
                  key={a.value}
                  onPress={() => setAudience(a.value)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? palette.primary : palette.cardSoft,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}>
                  <Ionicons name={a.icon} size={13} color={active ? '#fff' : palette.textMuted} />
                  <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>
                    {a.label}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.toggleRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={styles.flex}>
              <Txt preset="headline">Allow multiple answers</Txt>
              <Txt preset="footnote" color="textMuted">
                Voters can pick more than one option
              </Txt>
            </View>
            <Switch
              value={allowMultiple}
              onValueChange={setAllowMultiple}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.toggleRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={styles.flex}>
              <Txt preset="headline">Set a closing date</Txt>
              <Txt preset="footnote" color="textMuted">
                {hasClose ? format(closeDate, 'EEEE, MMMM d, yyyy') : 'Poll stays open until you close it'}
              </Txt>
            </View>
            <Switch
              value={hasClose}
              onValueChange={setHasClose}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
          {hasClose && (
            <Pressable
              onPress={() => setShowPicker(true)}
              style={[styles.dateBtn, { borderColor: palette.border }]}>
              <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
              <Txt preset="callout">{format(closeDate, 'MMM d, yyyy')}</Txt>
            </Pressable>
          )}
          {showPicker && (
            <DateTimePicker
              value={closeDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date()}
              onChange={(_, date) => {
                setShowPicker(Platform.OS === 'ios');
                if (date) setCloseDate(date);
              }}
              textColor={isDark ? '#E5E7EB' : '#0F172A'}
            />
          )}

          <Button
            label={posting ? 'Publishing…' : 'Publish poll'}
            onPress={submit}
            loading={posting}
            disabled={!canPost}
            fullWidth
            size="lg"
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  barBtn: { minWidth: 64, minHeight: 32, justifyContent: 'center' },
  body: { padding: spacing.md, paddingBottom: spacing.section },
  label: { marginTop: spacing.lg, marginBottom: spacing.sm },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Nunito',
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  optionInput: { flex: 1 },
  optionRemove: { padding: 2 },
  addOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md - 2,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
  },
  submit: { marginTop: spacing.xl },
});
