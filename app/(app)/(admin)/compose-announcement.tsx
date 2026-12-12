import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  announcementsService,
  type AnnouncementAudience,
} from '@/api/services/announcements.service';
import { htmlToPlainText } from '@/components/ui/RichAnnouncementText';
import { useTheme } from '@/context/ThemeContext';
import { Button, FeedCard, Txt, hitSlop, radius, spacing } from '@/components/connect';
import { CachedImage as Image } from '@/components/ui/CachedImage';

type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
type CtaType = 'NONE' | 'OPEN_URL' | 'BOOK_SESSION' | 'CHAT_TEACHER' | 'CONSULTATION_DAY';

const AUDIENCE_OPTIONS: { value: AnnouncementAudience; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'ALL', label: 'Everyone', icon: 'globe-outline' },
  { value: 'PARENTS', label: 'Parents', icon: 'people-outline' },
  { value: 'STAFF', label: 'Staff', icon: 'briefcase-outline' },
  { value: 'TEACHERS', label: 'Teachers', icon: 'book-outline' },
  { value: 'STUDENTS', label: 'Students', icon: 'school-outline' },
];

const PRIORITY_OPTIONS: { value: Priority; label: string; color: string }[] = [
  { value: 'LOW', label: 'Low', color: '#64748B' },
  { value: 'MEDIUM', label: 'Medium', color: '#005EC4' },
  { value: 'HIGH', label: 'High', color: '#F59E0B' },
  { value: 'URGENT', label: 'Urgent', color: '#EF4444' },
];

const CTA_OPTIONS: { value: CtaType; label: string }[] = [
  { value: 'NONE', label: 'No button' },
  { value: 'OPEN_URL', label: 'Open a link' },
  { value: 'BOOK_SESSION', label: 'Book a session' },
  { value: 'CHAT_TEACHER', label: 'Message a teacher' },
  { value: 'CONSULTATION_DAY', label: 'Consultation day' },
];

const AUDIENCE_COLOR: Record<string, string> = {
  ALL: '#005EC4',
  PARENTS: '#10B981',
  STAFF: '#8B5CF6',
  TEACHERS: '#F59E0B',
  STUDENTS: '#0EA5E9',
};

export default function ComposeAnnouncement() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();
  const params = useLocalSearchParams<{
    mode?: string;
    id?: string;
    title?: string;
    content?: string;
    imageUrl?: string;
    ctaLabel?: string;
    ctaType?: string;
    ctaUrl?: string;
  }>();
  const isEdit = params.mode === 'edit' && !!params.id;

  const [title, setTitle] = useState(params.title ?? '');
  const [content, setContent] = useState(
    params.content ? htmlToPlainText(params.content) : '',
  );
  const [audience, setAudience] = useState<AnnouncementAudience>('ALL');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [isPinned, setIsPinned] = useState(false);
  const [imageUrl, setImageUrl] = useState(params.imageUrl || '');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [ctaType, setCtaType] = useState<CtaType>(
    (params.ctaType as CtaType) || 'NONE',
  );
  const [ctaLabel, setCtaLabel] = useState(params.ctaLabel ?? '');
  const [ctaUrl, setCtaUrl] = useState(params.ctaUrl ?? '');
  const [hasExpiry, setHasExpiry] = useState(false);
  const [expiry, setExpiry] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d;
  });
  const [showExpiryPicker, setShowExpiryPicker] = useState(false);
  const [posting, setPosting] = useState(false);

  const canPost =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    !posting &&
    !uploadingCover &&
    (ctaType === 'NONE' || ctaLabel.trim().length > 0) &&
    (ctaType !== 'OPEN_URL' || ctaUrl.trim().length > 0);

  const pickCover = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add a cover image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: true,
      aspect: [16, 9],
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUploadingCover(true);
    try {
      const url = await announcementsService.uploadImage({
        uri: asset.uri,
        name: asset.fileName,
        mimeType: asset.mimeType,
      });
      setImageUrl(url);
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Please try again.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async () => {
    if (!canPost) return;
    setPosting(true);
    const payload = {
      title: title.trim(),
      content: content.trim(),
      audience,
      priority,
      isPinned,
      imageUrl: imageUrl || undefined,
      ctaType: ctaType === 'NONE' ? undefined : ctaType,
      ctaLabel: ctaType === 'NONE' ? undefined : ctaLabel.trim() || undefined,
      ctaUrl: ctaType === 'OPEN_URL' ? ctaUrl.trim() || undefined : undefined,
      expiresAt: hasExpiry ? expiry.toISOString() : undefined,
    };
    try {
      if (isEdit) {
        await announcementsService.updateAnnouncement(params.id!, payload);
      } else {
        await announcementsService.createAnnouncement(payload);
      }
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('announcements') });
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey.some((k) => typeof k === 'string' && k.includes('announcement')),
      });
      Alert.alert(
        isEdit ? 'Changes saved' : 'Posted',
        isEdit ? 'The announcement has been updated.' : 'Your announcement has been published.',
        [{ text: 'OK', onPress: () => (router.canGoBack() ? router.back() : router.replace('/(app)/(admin)/announcements' as any)) }],
      );
    } catch (e: any) {
      Alert.alert(isEdit ? 'Couldn’t save changes' : 'Couldn’t post announcement', e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const previewMeta = useMemo(
    () => [{ icon: 'time-outline' as const, text: 'Just now' }],
    [],
  );

  const inputStyle = [
    s.input,
    { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={s.bar}>
        <Pressable onPress={() => router.back()} hitSlop={hitSlop} style={s.barBtn}>
          <Txt preset="body" color="primary">Cancel</Txt>
        </Pressable>
        <Txt preset="headline">{isEdit ? 'Edit announcement' : 'New announcement'}</Txt>
        <Pressable onPress={handleSubmit} hitSlop={hitSlop} disabled={!canPost} style={s.barBtn}>
          {posting ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : (
            <Txt preset="headline" color={canPost ? 'primary' : 'textMuted'}>
              {isEdit ? 'Save' : 'Post'}
            </Txt>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Cover */}
          <Txt preset="label" color="textMuted" style={s.label}>Cover image</Txt>
          {imageUrl ? (
            <View style={s.coverWrap}>
              <Image source={{ uri: imageUrl }} style={s.cover} resizeMode="cover" />
              <View style={s.coverActions}>
                <Pressable onPress={pickCover} style={[s.coverBtn, { backgroundColor: palette.card }]}>
                  <Ionicons name="swap-horizontal" size={14} color={palette.text} />
                  <Txt preset="caption" color="text">Replace</Txt>
                </Pressable>
                <Pressable onPress={() => setImageUrl('')} style={[s.coverBtn, { backgroundColor: palette.card }]}>
                  <Ionicons name="trash-outline" size={14} color={palette.danger} />
                  <Txt preset="caption" color="danger">Remove</Txt>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={pickCover} style={[s.coverAdd, { borderColor: palette.border }]}>
              {uploadingCover ? (
                <ActivityIndicator color={palette.primary} />
              ) : (
                <>
                  <Ionicons name="image-outline" size={22} color={palette.textMuted} />
                  <Txt preset="footnote" color="textMuted">Add a cover image</Txt>
                </>
              )}
            </Pressable>
          )}

          {/* Title */}
          <Txt preset="label" color="textMuted" style={s.label}>Title</Txt>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Term 2 begins Monday"
            placeholderTextColor={palette.textMuted}
            style={inputStyle}
            maxLength={150}
          />

          {/* Message */}
          <Txt preset="label" color="textMuted" style={s.label}>Message</Txt>
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="Write your announcement…"
            placeholderTextColor={palette.textMuted}
            style={[inputStyle, s.textarea]}
            multiline
            textAlignVertical="top"
          />

          {/* Audience */}
          <Txt preset="label" color="textMuted" style={s.label}>Audience</Txt>
          <View style={s.pillRow}>
            {AUDIENCE_OPTIONS.map((opt) => {
              const active = audience === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setAudience(opt.value)}
                  style={[
                    s.pill,
                    active
                      ? { backgroundColor: palette.primary, borderColor: palette.primary }
                      : { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <Ionicons name={opt.icon} size={13} color={active ? '#fff' : palette.textMuted} />
                  <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>{opt.label}</Txt>
                </Pressable>
              );
            })}
          </View>

          {/* Priority */}
          <Txt preset="label" color="textMuted" style={s.label}>Priority</Txt>
          <View style={s.pillRow}>
            {PRIORITY_OPTIONS.map((opt) => {
              const active = priority === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setPriority(opt.value)}
                  style={[
                    s.pill,
                    active
                      ? { backgroundColor: opt.color, borderColor: opt.color }
                      : { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <View style={[s.dot, { backgroundColor: active ? '#fff' : opt.color }]} />
                  <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>{opt.label}</Txt>
                </Pressable>
              );
            })}
          </View>

          {/* Call to action */}
          <Txt preset="label" color="textMuted" style={s.label}>Call to action</Txt>
          <View style={s.pillRow}>
            {CTA_OPTIONS.map((opt) => {
              const active = ctaType === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setCtaType(opt.value)}
                  style={[
                    s.pill,
                    active
                      ? { backgroundColor: palette.primary, borderColor: palette.primary }
                      : { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>{opt.label}</Txt>
                </Pressable>
              );
            })}
          </View>
          {ctaType !== 'NONE' && (
            <TextInput
              value={ctaLabel}
              onChangeText={setCtaLabel}
              placeholder="Button text — e.g. Read the letter"
              placeholderTextColor={palette.textMuted}
              style={[inputStyle, s.spacedInput]}
              maxLength={30}
            />
          )}
          {ctaType === 'OPEN_URL' && (
            <TextInput
              value={ctaUrl}
              onChangeText={setCtaUrl}
              placeholder="https://…"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              keyboardType="url"
              style={[inputStyle, s.spacedInput]}
            />
          )}

          {/* Schedule */}
          <View style={[s.toggleRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Txt preset="headline">Set an expiry date</Txt>
              <Txt preset="footnote" color="textMuted">
                {hasExpiry ? `Hides on ${format(expiry, 'MMMM d, yyyy')}` : 'Stays until you remove it'}
              </Txt>
            </View>
            <Switch
              value={hasExpiry}
              onValueChange={setHasExpiry}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
          {hasExpiry && (
            <Pressable
              onPress={() => setShowExpiryPicker(true)}
              style={[s.dateBtn, { borderColor: palette.border }]}>
              <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
              <Txt preset="callout">{format(expiry, 'EEE, MMM d, yyyy')}</Txt>
            </Pressable>
          )}
          {showExpiryPicker && (
            <DateTimePicker
              value={expiry}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date()}
              onChange={(_, date) => {
                setShowExpiryPicker(Platform.OS === 'ios');
                if (date) setExpiry(date);
              }}
              textColor={isDark ? '#E5E7EB' : '#0F172A'}
            />
          )}

          {/* Pin */}
          <View style={[s.toggleRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Txt preset="headline">Pin to top</Txt>
              <Txt preset="footnote" color="textMuted">Keep it above other announcements</Txt>
            </View>
            <Switch
              value={isPinned}
              onValueChange={setIsPinned}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          {/* Live preview */}
          {(title.trim() || content.trim()) && (
            <>
              <Txt preset="label" color="textMuted" style={s.label}>Preview</Txt>
              <FeedCard
                title={title.trim() || 'Untitled announcement'}
                photos={imageUrl ? [imageUrl] : undefined}
                icon={{ name: 'megaphone-outline', color: AUDIENCE_COLOR[audience] }}
                status={isPinned ? { label: 'Pinned', icon: 'pin', tone: 'warning' } : undefined}
                meta={previewMeta}
                preview={content.trim()}
                audience={{
                  label: AUDIENCE_OPTIONS.find((o) => o.value === audience)?.label ?? 'Everyone',
                  color: AUDIENCE_COLOR[audience],
                }}
                cta={ctaType !== 'NONE' && ctaLabel.trim() ? { label: ctaLabel.trim(), onPress: () => {} } : undefined}
              />
            </>
          )}

          <Button
            label={posting ? 'Working…' : isEdit ? 'Save changes' : 'Publish announcement'}
            onPress={handleSubmit}
            loading={posting}
            disabled={!canPost}
            fullWidth
            size="lg"
            style={s.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  barBtn: { minWidth: 64, minHeight: 32, justifyContent: 'center' },
  body: { padding: spacing.md, paddingBottom: spacing.section, gap: spacing.xs },
  label: { marginTop: spacing.lg, marginBottom: spacing.sm },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Nunito',
  },
  spacedInput: { marginTop: spacing.sm },
  textarea: { minHeight: 130 },
  coverWrap: { borderRadius: radius.md, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#00000010' },
  coverActions: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  coverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  coverAdd: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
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
  dot: { width: 8, height: 8, borderRadius: 4 },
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
