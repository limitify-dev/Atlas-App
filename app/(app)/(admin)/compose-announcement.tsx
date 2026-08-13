import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Switch,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { announcementsService } from '@/api/services/announcements.service';
import { useTheme } from '@/context/ThemeContext';

type Audience = 'ALL' | 'PARENTS' | 'STAFF';
type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

const AUDIENCE_OPTIONS: { value: Audience; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'ALL', label: 'Everyone', icon: 'globe-outline' },
  { value: 'PARENTS', label: 'Parents', icon: 'people-outline' },
  { value: 'STAFF', label: 'Staff', icon: 'briefcase-outline' },
];

const PRIORITY_OPTIONS: { value: Priority; label: string; color: string }[] = [
  { value: 'LOW', label: 'Low', color: '#64748B' },
  { value: 'MEDIUM', label: 'Medium', color: '#005EC4' },
  { value: 'HIGH', label: 'High', color: '#F59E0B' },
  { value: 'URGENT', label: 'Urgent', color: '#EF4444' },
];

export default function ComposeAnnouncement() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState<Audience>('ALL');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [isPinned, setIsPinned] = useState(false);
  const [posting, setPosting] = useState(false);

  const canPost = title.trim().length > 0 && content.trim().length > 0 && !posting;

  const handlePost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      await announcementsService.createAnnouncement({
        title: title.trim(),
        content: content.trim(),
        audience,
        priority,
        isPinned,
      });

      // Every screen that reads announcements shares these query keys —
      // invalidate broadly so the new post shows up immediately everywhere
      // (admin's own list, home ribbon, and anyone else already viewing).
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('announcements') });

      setTitle('');
      setContent('');
      setAudience('ALL');
      setPriority('MEDIUM');
      setIsPinned(false);

      Alert.alert('Posted', 'Your announcement has been published.', [
        {
          text: 'OK',
          onPress: () => router.canGoBack() ? router.back() : router.replace('/(app)/(admin)/announcements' as any),
        },
      ]);
    } catch (e: any) {
      Alert.alert('Couldn’t post announcement', e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[s.header, { borderBottomColor: palette.border }]}>
        {router.canGoBack() ? (
          <TouchableOpacity style={s.headerBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={22} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={s.headerBtn} />
        )}
        <Text style={[s.headerTitle, { color: palette.text }]}>New Announcement</Text>
        <TouchableOpacity
          style={[s.postBtn, { opacity: canPost ? 1 : 0.4 }]}
          disabled={!canPost}
          onPress={handlePost}>
          {posting ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Text style={s.postBtnText}>Post</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 22 }}
          keyboardShouldPersistTaps="handled">
          {/* Title */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Term 2 begins Monday"
              placeholderTextColor={palette.textMuted}
              style={[s.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
              maxLength={150}
            />
          </View>

          {/* Content */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Message</Text>
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="Write your announcement..."
              placeholderTextColor={palette.textMuted}
              style={[
                s.input,
                s.textarea,
                { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
              ]}
              multiline
              textAlignVertical="top"
            />
          </View>

          {/* Audience */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Audience</Text>
            <View style={s.pillRow}>
              {AUDIENCE_OPTIONS.map((opt) => {
                const active = audience === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setAudience(opt.value)}
                    activeOpacity={0.78}
                    style={[
                      s.pill,
                      active
                        ? { backgroundColor: '#005EC4' }
                        : { backgroundColor: palette.cardSoft, borderColor: palette.border, borderWidth: 1 },
                    ]}>
                    <Ionicons name={opt.icon} size={13} color={active ? 'white' : palette.textMuted} />
                    <Text style={[s.pillText, { color: active ? 'white' : palette.text }]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Priority */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Priority</Text>
            <View style={s.pillRow}>
              {PRIORITY_OPTIONS.map((opt) => {
                const active = priority === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setPriority(opt.value)}
                    activeOpacity={0.78}
                    style={[
                      s.pill,
                      active
                        ? { backgroundColor: opt.color }
                        : { backgroundColor: palette.cardSoft, borderColor: palette.border, borderWidth: 1 },
                    ]}>
                    <View style={[s.priorityDot, { backgroundColor: active ? 'white' : opt.color }]} />
                    <Text style={[s.pillText, { color: active ? 'white' : palette.text }]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Pin toggle */}
          <View style={[s.pinRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.pinTitle, { color: palette.text }]}>Pin to top</Text>
              <Text style={[s.pinSub, { color: palette.textMuted }]}>
                Keep this announcement featured above others
              </Text>
            </View>
            <Switch
              value={isPinned}
              onValueChange={setIsPinned}
              trackColor={{ false: palette.border, true: '#005EC4' }}
              thumbColor="white"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Cabinet-Bold' },
  postBtn: {
    backgroundColor: '#005EC4',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
    minWidth: 64,
    alignItems: 'center',
  },
  postBtnText: { color: 'white', fontSize: 13, fontWeight: '700', fontFamily: 'NunitoBold' },

  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
    fontFamily: 'NunitoBold',
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Nunito',
  },
  textarea: { minHeight: 130 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pillText: { fontSize: 12.5, fontWeight: '700', fontFamily: 'NunitoBold' },
  priorityDot: { width: 8, height: 8, borderRadius: 4 },

  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  pinTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'NunitoBold' },
  pinSub: { fontSize: 12, marginTop: 2, fontFamily: 'Nunito' },
});
