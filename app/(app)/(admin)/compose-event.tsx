import React, { useState } from 'react';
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
import { eventsService } from '@/api/services/events.service';
import { uploadService } from '@/api/services/upload.service';
import { useTheme } from '@/context/ThemeContext';
import { Button, FeedCard, Txt, hitSlop, radius, spacing } from '@/components/connect';
import { CachedImage as Image } from '@/components/ui/CachedImage';

type Category = 'Academic' | 'Sports' | 'Cultural' | 'Admin';
type Audience = 'ALL' | 'PARENTS' | 'STAFF' | 'TEACHERS';

const CATEGORY_OPTIONS: { value: Category; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { value: 'Academic', label: 'Academic', icon: 'school-outline', color: '#005EC4' },
  { value: 'Sports', label: 'Sports', icon: 'football-outline', color: '#10B981' },
  { value: 'Cultural', label: 'Cultural', icon: 'color-palette-outline', color: '#F59E0B' },
  { value: 'Admin', label: 'Admin', icon: 'document-text-outline', color: '#8B5CF6' },
];

const AUDIENCE_OPTIONS: { value: Audience; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'ALL', label: 'Everyone', icon: 'globe-outline' },
  { value: 'PARENTS', label: 'Parents', icon: 'people-outline' },
  { value: 'STAFF', label: 'Staff', icon: 'briefcase-outline' },
  { value: 'TEACHERS', label: 'Teachers', icon: 'book-outline' },
];

function combine(date: Date, time: Date) {
  const d = new Date(date);
  d.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return d;
}

export default function ComposeEvent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();
  const params = useLocalSearchParams<{
    mode?: string;
    id?: string;
    title?: string;
    description?: string;
    eventDate?: string;
    endDate?: string;
    location?: string;
    organizer?: string;
    gradeTarget?: string;
    category?: string;
    audience?: string;
    thumbnailUrl?: string;
  }>();
  const isEdit = params.mode === 'edit' && !!params.id;

  const [title, setTitle] = useState(params.title ?? '');
  const [description, setDescription] = useState(params.description ?? '');
  const [startAt, setStartAt] = useState(() => {
    if (params.eventDate) return new Date(params.eventDate);
    const d = new Date();
    d.setHours(9, 0, 0, 0);
    d.setDate(d.getDate() + 1);
    return d;
  });
  const [hasEnd, setHasEnd] = useState(!!params.endDate);
  const [endAt, setEndAt] = useState(() => {
    if (params.endDate) return new Date(params.endDate);
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + 1);
    return d;
  });
  const [picker, setPicker] = useState<null | { field: 'start' | 'end'; mode: 'date' | 'time' }>(null);
  const [location, setLocation] = useState(params.location ?? '');
  const [organizer, setOrganizer] = useState(params.organizer ?? '');
  const [gradeTarget, setGradeTarget] = useState(params.gradeTarget ?? '');
  const [category, setCategory] = useState<Category>((params.category as Category) || 'Academic');
  const [audience, setAudience] = useState<Audience>((params.audience as Audience) || 'ALL');
  const [thumbnailUrl, setThumbnailUrl] = useState(params.thumbnailUrl ?? '');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [posting, setPosting] = useState(false);

  const canPost = title.trim().length > 0 && !posting && !uploadingCover;

  const onPickerChange = (_: unknown, value?: Date) => {
    const current = picker;
    setPicker(null);
    if (!value || !current) return;
    const target = current.field === 'start' ? startAt : endAt;
    const setter = current.field === 'start' ? setStartAt : setEndAt;
    const merged = current.mode === 'date' ? combine(value, target) : combine(target, value);
    setter(merged);
    // On Android, chain date -> time in two steps.
    if (Platform.OS === 'android' && current.mode === 'date') {
      setTimeout(() => setPicker({ field: current.field, mode: 'time' }), 60);
    }
  };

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
      const url = await uploadService.uploadImage({
        uri: asset.uri,
        name: asset.fileName,
        mimeType: asset.mimeType,
      });
      setThumbnailUrl(url);
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Please try again.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async () => {
    if (!canPost) return;
    setPosting(true);
    const timeLabel = hasEnd
      ? `${format(startAt, 'h:mm a')} – ${format(endAt, 'h:mm a')}`
      : format(startAt, 'h:mm a');
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      eventDate: startAt.toISOString(),
      endDate: hasEnd ? endAt.toISOString() : undefined,
      time: timeLabel,
      location: location.trim() || undefined,
      organizer: organizer.trim() || undefined,
      gradeTarget: gradeTarget.trim() || undefined,
      category,
      audience,
      thumbnailUrl: thumbnailUrl || undefined,
    };
    try {
      if (isEdit) {
        await eventsService.updateEvent(params.id!, payload);
      } else {
        await eventsService.createEvent(payload);
      }
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('events') });
      Alert.alert(
        isEdit ? 'Changes saved' : 'Event created',
        isEdit ? 'The event has been updated.' : 'Your event has been added to the school calendar.',
        [{ text: 'OK', onPress: () => (router.canGoBack() ? router.back() : router.replace('/(app)/(admin)/events' as any)) }],
      );
    } catch (e: any) {
      Alert.alert(isEdit ? 'Couldn’t save changes' : "Couldn't create event", e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const inputStyle = [
    s.input,
    { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
  ];
  const catColor = CATEGORY_OPTIONS.find((c) => c.value === category)!.color;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={s.bar}>
        <Pressable onPress={() => router.back()} hitSlop={hitSlop} style={s.barBtn}>
          <Txt preset="body" color="primary">Cancel</Txt>
        </Pressable>
        <Txt preset="headline">{isEdit ? 'Edit event' : 'New event'}</Txt>
        <Pressable onPress={handleSubmit} hitSlop={hitSlop} disabled={!canPost} style={s.barBtn}>
          {posting ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : (
            <Txt preset="headline" color={canPost ? 'primary' : 'textMuted'}>{isEdit ? 'Save' : 'Create'}</Txt>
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
          {thumbnailUrl ? (
            <View style={s.coverWrap}>
              <Image source={{ uri: thumbnailUrl }} style={s.cover} resizeMode="cover" />
              <View style={s.coverActions}>
                <Pressable onPress={pickCover} style={[s.coverBtn, { backgroundColor: palette.card }]}>
                  <Ionicons name="swap-horizontal" size={14} color={palette.text} />
                  <Txt preset="caption" color="text">Replace</Txt>
                </Pressable>
                <Pressable onPress={() => setThumbnailUrl('')} style={[s.coverBtn, { backgroundColor: palette.card }]}>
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
            placeholder="e.g. Annual Sports Day"
            placeholderTextColor={palette.textMuted}
            style={inputStyle}
            maxLength={150}
          />

          {/* Description */}
          <Txt preset="label" color="textMuted" style={s.label}>Description</Txt>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="What's this event about?"
            placeholderTextColor={palette.textMuted}
            style={[inputStyle, s.textarea]}
            multiline
            textAlignVertical="top"
          />

          {/* Starts */}
          <Txt preset="label" color="textMuted" style={s.label}>Starts</Txt>
          <View style={s.dateRowGroup}>
            <Pressable
              onPress={() => setPicker({ field: 'start', mode: 'date' })}
              style={[s.dateBtn, { flex: 1.4, borderColor: palette.border }]}>
              <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
              <Txt preset="callout">{format(startAt, 'EEE, MMM d')}</Txt>
            </Pressable>
            <Pressable
              onPress={() => setPicker({ field: 'start', mode: 'time' })}
              style={[s.dateBtn, { flex: 1, borderColor: palette.border }]}>
              <Ionicons name="time-outline" size={16} color={palette.textMuted} />
              <Txt preset="callout">{format(startAt, 'h:mm a')}</Txt>
            </Pressable>
          </View>

          {/* Ends */}
          <View style={[s.toggleRow, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Txt preset="headline">Set an end time</Txt>
              <Txt preset="footnote" color="textMuted">
                {hasEnd ? format(endAt, 'EEE, MMM d · h:mm a') : 'Single start time only'}
              </Txt>
            </View>
            <Switch
              value={hasEnd}
              onValueChange={setHasEnd}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
          {hasEnd && (
            <View style={s.dateRowGroup}>
              <Pressable
                onPress={() => setPicker({ field: 'end', mode: 'date' })}
                style={[s.dateBtn, { flex: 1.4, borderColor: palette.border }]}>
                <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
                <Txt preset="callout">{format(endAt, 'EEE, MMM d')}</Txt>
              </Pressable>
              <Pressable
                onPress={() => setPicker({ field: 'end', mode: 'time' })}
                style={[s.dateBtn, { flex: 1, borderColor: palette.border }]}>
                <Ionicons name="time-outline" size={16} color={palette.textMuted} />
                <Txt preset="callout">{format(endAt, 'h:mm a')}</Txt>
              </Pressable>
            </View>
          )}
          {picker && (
            <DateTimePicker
              value={picker.field === 'start' ? startAt : endAt}
              mode={picker.mode}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={picker.mode === 'date' ? new Date() : undefined}
              onChange={onPickerChange}
              textColor={isDark ? '#E5E7EB' : '#0F172A'}
            />
          )}

          {/* Location / organizer / grade */}
          <Txt preset="label" color="textMuted" style={s.label}>Location</Txt>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Main Hall"
            placeholderTextColor={palette.textMuted}
            style={inputStyle}
          />
          <Txt preset="label" color="textMuted" style={s.label}>Organizer</Txt>
          <TextInput
            value={organizer}
            onChangeText={setOrganizer}
            placeholder="e.g. Sports Department"
            placeholderTextColor={palette.textMuted}
            style={inputStyle}
          />
          <Txt preset="label" color="textMuted" style={s.label}>Year / grade target</Txt>
          <TextInput
            value={gradeTarget}
            onChangeText={setGradeTarget}
            placeholder="e.g. P4–P6, or leave blank for all"
            placeholderTextColor={palette.textMuted}
            style={inputStyle}
          />

          {/* Category */}
          <Txt preset="label" color="textMuted" style={s.label}>Category</Txt>
          <View style={s.pillRow}>
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setCategory(opt.value)}
                  style={[
                    s.pill,
                    active
                      ? { backgroundColor: opt.color, borderColor: opt.color }
                      : { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <Ionicons name={opt.icon} size={13} color={active ? '#fff' : palette.textMuted} />
                  <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>{opt.label}</Txt>
                </Pressable>
              );
            })}
          </View>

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

          {/* Preview */}
          {title.trim().length > 0 && (
            <>
              <Txt preset="label" color="textMuted" style={s.label}>Preview</Txt>
              <FeedCard
                title={title.trim()}
                photos={thumbnailUrl ? [thumbnailUrl] : undefined}
                icon={{ name: CATEGORY_OPTIONS.find((c) => c.value === category)!.icon, color: catColor }}
                meta={[
                  { icon: 'calendar-outline', text: format(startAt, 'EEE, MMM d') },
                  { icon: 'time-outline', text: format(startAt, 'h:mm a') },
                  ...(location.trim() ? [{ icon: 'location-outline' as const, text: location.trim() }] : []),
                ]}
                preview={description.trim() || undefined}
                audience={{ label: AUDIENCE_OPTIONS.find((a) => a.value === audience)!.label, color: catColor }}
              />
            </>
          )}

          <Button
            label={posting ? 'Working…' : isEdit ? 'Save changes' : 'Create event'}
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
  textarea: { minHeight: 100 },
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
  dateRowGroup: { flexDirection: 'row', gap: spacing.sm },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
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
  submit: { marginTop: spacing.xl },
});
