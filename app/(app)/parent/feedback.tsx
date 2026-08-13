import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  StatusBar,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { FeedbackService } from '@/api/services/feedback.service';
import type { FeedbackCategory } from '@/types/api';

const { width: SW } = Dimensions.get('window');

/* ─── Types ─────────────────────────────────────────────────── */
type Category = { id: FeedbackCategory; label: string; icon: any; color: string; description: string };

const CATEGORIES: Category[] = [
  {
    id: 'BUG',
    label: 'Bug',
    icon: 'bug-outline',
    color: '#EF4444',
    description: "Something isn't working correctly",
  },
  {
    id: 'SUGGESTION',
    label: 'Suggestion',
    icon: 'bulb-outline',
    color: '#F59E0B',
    description: "I'd love to see something new",
  },
  {
    id: 'COMPLAINT',
    label: 'Complaint',
    icon: 'alert-circle-outline',
    color: '#8B5CF6',
    description: "Something isn't working the way it should",
  },
  {
    id: 'OTHER',
    label: 'Other',
    icon: 'chatbubble-outline',
    color: '#10B981',
    description: 'Anything else on your mind',
  },
];

/* ─── Screen ─────────────────────────────────────────────────── */
export default function FeedbackScreen() {
  const router = useRouter();
  const { palette, isDark } = useTheme();

  const [selectedCategory, setSelectedCategory] = useState<FeedbackCategory | null>(null);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const checkScale = useRef(new Animated.Value(0)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;

  const canSubmit = !!selectedCategory && text.trim().length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit || !selectedCategory) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await FeedbackService.submitFeedback({ category: selectedCategory, message: text.trim() });
      setSubmitted(true);
      checkScale.setValue(0);
      successOpacity.setValue(0);
      Animated.sequence([
        Animated.spring(checkScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }),
        Animated.delay(300),
        Animated.timing(successOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    } catch {
      setSubmitError('Could not send your feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <View style={sc.successWrap}>
          <Animated.View style={[sc.successCircle, { transform: [{ scale: checkScale }] }]}>
            <Text style={{ fontSize: 52 }}>🎉</Text>
          </Animated.View>
          <Animated.View style={[{ alignItems: 'center', gap: 8 }, { opacity: successOpacity }]}>
            <Text style={[sc.successTitle, { color: palette.text }]}>
              Thanks for your feedback!
            </Text>
            <Text style={[sc.successSub, { color: palette.textMuted }]}>
              Our team reviews every submission and uses it to make Atlas better for you.
            </Text>
          </Animated.View>
          <Animated.View style={{ opacity: successOpacity, width: '100%' }}>
            <TouchableOpacity
              style={[sc.successBtn, { backgroundColor: '#005EC4' }]}
              activeOpacity={0.85}
              onPress={() => router.back()}>
              <Text style={sc.successBtnTxt}>Back to home</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  const selectedMeta = CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[sc.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity style={[sc.backBtn]} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[sc.headerTitle, { color: palette.text }]}>Feedback</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 28 }}>
          {/* Intro */}
          <View style={[sc.introBanner]}>
            <Text style={{ fontSize: 32 }}>
              <Ionicons name="chatbubble-ellipses-outline" size={32} color="#005EC4" />
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={[sc.introTitle, { color: palette.text }]}>We're listening</Text>
              <Text style={[sc.introSub, { color: palette.textMuted }]}>
                Bug, idea, or just a thought — every piece of feedback goes straight to our dev
                team.
              </Text>
            </View>
          </View>

          {/* Step 1 — Category */}
          <View style={{ gap: 12 }}>
            <StepLabel number={1} title="What kind of feedback is this?" palette={palette} />
            <View style={sc.categoryGrid}>
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    activeOpacity={0.78}
                    onPress={() => setSelectedCategory(cat.id)}
                    style={[
                      sc.categoryCard,
                      {
                        backgroundColor: active ? cat.color + (isDark ? '28' : '14') : palette.card,
                        borderColor: active ? cat.color : palette.border,
                      },
                    ]}>
                    <View style={[sc.categoryIcon, { backgroundColor: cat.color + '18' }]}>
                      <Ionicons name={cat.icon} size={20} color={cat.color} />
                    </View>
                    <Text style={[sc.categoryLabel, { color: palette.text }]}>{cat.label}</Text>
                    <Text style={[sc.categoryDesc, { color: palette.textMuted }]} numberOfLines={2}>
                      {cat.description}
                    </Text>
                    {active && (
                      <View style={[sc.activeCheck, { backgroundColor: cat.color }]}>
                        <Ionicons name="checkmark" size={10} color="white" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Step 2 — Description */}
          <View style={{ gap: 12 }}>
            <StepLabel number={2} title="Tell us more" palette={palette} />
            <View
              style={[
                sc.inputWrap,
                {
                  backgroundColor: palette.card,
                  borderColor:
                    text.length > 0 ? (selectedMeta?.color ?? '#005EC4') : palette.border,
                },
              ]}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={
                  selectedCategory === 'BUG'
                    ? 'Describe what happened, what you expected, and how to reproduce it…'
                    : selectedCategory === 'SUGGESTION'
                      ? 'Describe the feature and how it would help you…'
                      : selectedCategory === 'COMPLAINT'
                        ? 'Tell us what went wrong…'
                        : 'What\'s on your mind?'
                }
                placeholderTextColor={palette.textMuted}
                style={[sc.input, { color: palette.text }]}
                multiline
                textAlignVertical="top"
                maxLength={800}
              />
              <Text style={[sc.charCount, { color: palette.textMuted }]}>{text.length}/800</Text>
            </View>
          </View>

          {/* Submit */}
          {!!submitError && (
            <Text style={{ color: '#EF4444', fontSize: 13, fontFamily: 'Nunito', textAlign: 'center' }}>
              {submitError}
            </Text>
          )}
          <TouchableOpacity
            activeOpacity={canSubmit ? 0.85 : 1}
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={[
              sc.submitBtn,
              { backgroundColor: canSubmit ? '#005EC4' : isDark ? '#1F2937' : '#E2E8F0' },
            ]}>
            <Ionicons
              name="send-outline"
              size={16}
              color={canSubmit ? 'white' : palette.textMuted}
            />
            <Text style={[sc.submitTxt, { color: canSubmit ? 'white' : palette.textMuted }]}>
              {submitting ? 'Sending…' : 'Send Feedback'}
            </Text>
          </TouchableOpacity>

          <Text style={[sc.privacyNote, { color: palette.textMuted }]}>
            Feedback is reviewed by the Atlas development team and never shared externally.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ─── Step label ─────────────────────────────────────────────── */
function StepLabel({
  number,
  title,
  palette,
  optional,
}: {
  number: number;
  title: string;
  palette: any;
  optional?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={[sl.circle, { backgroundColor: '#005EC4' }]}>
        <Text style={sl.num}>{number}</Text>
      </View>
      <Text style={[sl.title, { color: palette.text }]}>{title}</Text>
      {optional && <Text style={[sl.optional, { color: palette.textMuted }]}>optional</Text>}
    </View>
  );
}
const sl = StyleSheet.create({
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  num: { color: 'white', fontSize: 11, fontWeight: '800' },
  title: { fontSize: 15, flex: 1, fontFamily: 'MontserratBlack', opacity: 0.7 },
  optional: { fontSize: 11, fontWeight: '500' },
});

/* ─── Styles ─────────────────────────────────────────────────── */
const sc = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: { fontSize: 24, letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  introBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    padding: 18,
  },
  introTitle: { fontSize: 24, letterSpacing: -0.3, fontFamily: 'Cabinet-ExtraBold' },
  introSub: { fontSize: 13, lineHeight: 19, marginTop: 3, fontFamily: 'Nunito' },

  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryCard: {
    width: (SW - 50) / 2,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 6,
    position: 'relative',
  },
  categoryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: { fontSize: 14, fontFamily: 'NunitoBold' },
  categoryDesc: { fontSize: 12, lineHeight: 17, fontFamily: 'Nunito' },
  activeCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  inputWrap: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    minHeight: 140,
  },
  input: { fontSize: 14, lineHeight: 21, flex: 1, minHeight: 100, fontFamily: 'Nunito' },
  charCount: { fontSize: 11, textAlign: 'right', marginTop: 8 },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 15,
  },
  submitTxt: { fontSize: 15, fontFamily: 'NunitoBold' },

  privacyNote: { fontSize: 12, textAlign: 'center', lineHeight: 17, fontFamily: 'Nunito' },

  // Success state
  successWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 24 },
  successCircle: {
    width: 110,
    height: 110,
    borderRadius: 32,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#005EC4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  successTitle: {
    fontSize: 22,
    letterSpacing: -0.4,
    textAlign: 'center',
    fontFamily: 'Cabinet-ExtraBold',
  },
  successSub: { fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 280, fontFamily: 'Nunito' },
  successBtn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  successBtnTxt: { color: 'white', fontSize: 15, fontFamily: 'NunitoBold' },
});
