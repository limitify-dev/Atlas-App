import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { momentsService } from '@/api/services/events.service';
import { uploadService } from '@/api/services/upload.service';
import { useTheme } from '@/context/ThemeContext';
import {
  Button,
  ConnectCard,
  MediaThumb,
  Txt,
  hitSlop,
  radius,
  spacing,
} from '@/components/connect';

const MAX_PHOTOS = 20;

type PhotoStatus = 'uploading' | 'done' | 'error';
interface StudioPhoto {
  id: string;
  uri: string;
  name?: string | null;
  mimeType?: string | null;
  status: PhotoStatus;
  remoteUrl?: string;
}

export default function MomentStudio() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [photos, setPhotos] = useState<StudioPhoto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [scope, setScope] = useState<'school' | 'class'>('school');
  const [classLabel, setClassLabel] = useState('');
  const [publishing, setPublishing] = useState(false);

  const gap = 6;
  const cols = 3;
  const tile = (width - spacing.md * 2 - gap * (cols - 1)) / cols;

  const uploadingCount = photos.filter((p) => p.status === 'uploading').length;
  const errorCount = photos.filter((p) => p.status === 'error').length;
  const allDone = photos.length > 0 && photos.every((p) => p.status === 'done');
  const canPublish = allDone && !!title.trim() && !publishing;

  /* ── Upload ─────────────────────────────────────────────────── */
  const uploadOne = useCallback(async (photo: StudioPhoto) => {
    setPhotos((cur) =>
      cur.map((p) => (p.id === photo.id ? { ...p, status: 'uploading' } : p)),
    );
    try {
      const url = await uploadService.uploadImage({
        uri: photo.uri,
        name: photo.name,
        mimeType: photo.mimeType,
      });
      setPhotos((cur) =>
        cur.map((p) => (p.id === photo.id ? { ...p, status: 'done', remoteUrl: url } : p)),
      );
    } catch {
      setPhotos((cur) =>
        cur.map((p) => (p.id === photo.id ? { ...p, status: 'error' } : p)),
      );
    }
  }, []);

  const addPhotos = useCallback(async () => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      Alert.alert('Photo limit', `A moment can hold up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add photos to a moment.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });
    if (result.canceled) return;

    const picked: StudioPhoto[] = result.assets.map((asset, i) => ({
      id: `${Date.now()}-${i}-${asset.assetId ?? asset.uri.slice(-12)}`,
      uri: asset.uri,
      name: asset.fileName,
      mimeType: asset.mimeType,
      status: 'uploading',
    }));
    setPhotos((cur) => [...cur, ...picked]);
    picked.forEach((p) => void uploadOne(p));
  }, [photos.length, uploadOne]);

  /* ── Tile actions ───────────────────────────────────────────── */
  const removePhoto = (id: string) => {
    setPhotos((cur) => cur.filter((p) => p.id !== id));
    setSelectedId((s) => (s === id ? null : s));
  };
  const movePhoto = (id: string, dir: -1 | 1) => {
    setPhotos((cur) => {
      const i = cur.findIndex((p) => p.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const makeCover = (id: string) => {
    setPhotos((cur) => {
      const target = cur.find((p) => p.id === id);
      if (!target) return cur;
      return [target, ...cur.filter((p) => p.id !== id)];
    });
  };

  /* ── Publish ────────────────────────────────────────────────── */
  const submit = useCallback(
    async (status: 'PUBLISHED' | 'DRAFT') => {
      if (!allDone || !title.trim()) return;
      setPublishing(true);
      try {
        await momentsService.createMoment({
          title: title.trim(),
          caption: caption.trim() || undefined,
          classLabel: scope === 'class' && classLabel.trim() ? classLabel.trim() : undefined,
          photoUrls: photos.map((p) => p.remoteUrl!).filter(Boolean),
          status,
        });
        queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('moments') });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Alert.alert(
          status === 'PUBLISHED' ? 'Moment published' : 'Draft saved',
          status === 'PUBLISHED'
            ? 'Families can see it in Moments now.'
            : 'You can finish and publish it later.',
          [{ text: 'Done', onPress: () => router.back() }],
        );
      } catch (e: any) {
        Alert.alert('Could not publish', e?.message || 'Please try again.');
      } finally {
        setPublishing(false);
      }
    },
    [allDone, caption, classLabel, photos, queryClient, router, scope, title],
  );

  /* ── Navigation ─────────────────────────────────────────────── */
  const close = () => {
    if (photos.length === 0) {
      router.back();
      return;
    }
    Alert.alert('Discard moment?', 'Your photos and details won’t be saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const next = () => {
    if (step === 1) {
      if (photos.length === 0) return;
      if (errorCount > 0) {
        Alert.alert('Some photos failed', 'Retry or remove them before continuing.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!title.trim()) return;
      setStep(3);
    }
  };
  const back = () => (step === 1 ? close() : setStep((s) => (s - 1) as 1 | 2));

  const rightDisabled =
    (step === 1 && (photos.length === 0 || errorCount > 0)) ||
    (step === 2 && !title.trim());

  const stepTitle = step === 3 ? 'Review' : 'New moment';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Top bar */}
      <View style={styles.bar}>
        <Pressable onPress={back} hitSlop={hitSlop} style={styles.barBtn}>
          <Txt preset="body" color="primary">
            {step === 1 ? 'Cancel' : 'Back'}
          </Txt>
        </Pressable>
        <Txt preset="headline">{stepTitle}</Txt>
        {step < 3 ? (
          <Pressable onPress={next} hitSlop={hitSlop} disabled={rightDisabled} style={styles.barBtn}>
            <Txt preset="headline" color={rightDisabled ? 'textMuted' : 'primary'}>
              Next
            </Txt>
          </Pressable>
        ) : (
          <View style={styles.barBtn} />
        )}
      </View>

      {/* ── Step 1 — Pick & arrange ─────────────────────────────── */}
      {step === 1 && (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Txt preset="footnote" color="textMuted" style={styles.hint}>
            {photos.length === 0
              ? 'Add up to 20 photos. The first one is the cover — tap a photo to reorder it or set a new cover.'
              : `${photos.length} photo${photos.length === 1 ? '' : 's'}${
                  uploadingCount ? ` · ${uploadingCount} uploading` : ''
                }${errorCount ? ` · ${errorCount} failed` : ''}`}
          </Txt>

          <View style={[styles.grid, { gap }]}>
            {photos.map((photo, index) => {
              const selected = selectedId === photo.id;
              return (
                <Pressable
                  key={photo.id}
                  onPress={() => setSelectedId((s) => (s === photo.id ? null : photo.id))}
                  style={{ width: tile, height: tile }}>
                  <Image source={{ uri: photo.uri }} style={styles.tileImg} resizeMode="cover" />

                  {index === 0 && (
                    <View style={[styles.coverTag, { backgroundColor: palette.primary }]}>
                      <Ionicons name="star" size={9} color="#fff" />
                      <Txt preset="caption" color="#fff" style={styles.coverTagText}>
                        Cover
                      </Txt>
                    </View>
                  )}

                  {photo.status === 'uploading' && (
                    <View style={styles.tileOverlay}>
                      <ActivityIndicator color="#fff" />
                    </View>
                  )}
                  {photo.status === 'error' && (
                    <Pressable style={[styles.tileOverlay, styles.tileError]} onPress={() => uploadOne(photo)}>
                      <Ionicons name="refresh" size={18} color="#fff" />
                      <Txt preset="caption" color="#fff">
                        Retry
                      </Txt>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => removePhoto(photo.id)}
                    hitSlop={8}
                    style={styles.tileRemove}>
                    <Ionicons name="close" size={13} color="#fff" />
                  </Pressable>

                  {selected && (
                    <View style={[styles.tileTools, { backgroundColor: palette.card }]}>
                      <Pressable onPress={() => movePhoto(photo.id, -1)} hitSlop={6} style={styles.tool}>
                        <Ionicons name="chevron-back" size={16} color={palette.text} />
                      </Pressable>
                      <Pressable onPress={() => makeCover(photo.id)} hitSlop={6} style={styles.tool}>
                        <Ionicons
                          name={index === 0 ? 'star' : 'star-outline'}
                          size={15}
                          color={palette.primary}
                        />
                      </Pressable>
                      <Pressable onPress={() => movePhoto(photo.id, 1)} hitSlop={6} style={styles.tool}>
                        <Ionicons name="chevron-forward" size={16} color={palette.text} />
                      </Pressable>
                    </View>
                  )}
                </Pressable>
              );
            })}

            {photos.length < MAX_PHOTOS && (
              <Pressable
                onPress={addPhotos}
                style={[
                  styles.addTile,
                  { width: tile, height: tile, borderColor: palette.border },
                ]}>
                <Ionicons name="add" size={26} color={palette.textMuted} />
                <Txt preset="caption" color="textMuted">
                  Add
                </Txt>
              </Pressable>
            )}
          </View>

          {photos.length === 0 && (
            <Button
              label="Add photos"
              icon="images-outline"
              onPress={addPhotos}
              style={styles.bigAdd}
            />
          )}
        </ScrollView>
      )}

      {/* ── Step 2 — Describe ───────────────────────────────────── */}
      {step === 2 && (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={90}>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Txt preset="label" color="textMuted" style={styles.fieldLabel}>
              Title
            </Txt>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Science fair 2026"
              placeholderTextColor={palette.textMuted}
              maxLength={120}
              style={[
                styles.input,
                { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
              ]}
            />

            <Txt preset="label" color="textMuted" style={styles.fieldLabel}>
              Caption
            </Txt>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="What was happening in these photos?"
              placeholderTextColor={palette.textMuted}
              multiline
              textAlignVertical="top"
              style={[
                styles.input,
                styles.textarea,
                { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
              ]}
            />

            <Txt preset="label" color="textMuted" style={styles.fieldLabel}>
              Who is this for
            </Txt>
            <View style={styles.scopeRow}>
              {(['school', 'class'] as const).map((value) => {
                const active = scope === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setScope(value)}
                    style={[
                      styles.scopeChip,
                      {
                        backgroundColor: active ? palette.primary : palette.cardSoft,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}>
                    <Ionicons
                      name={value === 'school' ? 'school-outline' : 'people-outline'}
                      size={15}
                      color={active ? '#fff' : palette.textMuted}
                    />
                    <Txt preset="subhead" color={active ? '#fff' : 'textMuted'}>
                      {value === 'school' ? 'Whole school' : 'A class'}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            {scope === 'class' && (
              <TextInput
                value={classLabel}
                onChangeText={setClassLabel}
                placeholder="Class name — e.g. P4 Blue"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  styles.classInput,
                  { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border },
                ]}
              />
            )}

            <View style={[styles.dateRow, { borderColor: palette.border }]}>
              <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
              <Txt preset="callout" color="textMuted">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </Txt>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* ── Step 3 — Review & publish ───────────────────────────── */}
      {step === 3 && (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <ConnectCard
            media={
              <MediaThumb
                photos={photos.map((p) => p.remoteUrl ?? p.uri)}
                height={200}
                cornerRadius={0}
              />
            }>
            <Txt preset="title">{title.trim() || 'Untitled moment'}</Txt>
            <Txt preset="footnote" color="textMuted" style={styles.reviewMeta}>
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'} ·{' '}
              {scope === 'class' && classLabel.trim() ? classLabel.trim() : 'Whole school'}
            </Txt>
            {!!caption.trim() && (
              <Txt preset="body" color="textMuted" style={styles.reviewCaption}>
                {caption.trim()}
              </Txt>
            )}
          </ConnectCard>

          {!allDone && (
            <Txt preset="footnote" color="warning" center style={styles.reviewWarn}>
              {uploadingCount > 0
                ? `${uploadingCount} photo${uploadingCount === 1 ? '' : 's'} still uploading…`
                : 'Some photos need to finish uploading.'}
            </Txt>
          )}

          <Button
            label={
              publishing
                ? 'Publishing…'
                : uploadingCount > 0
                  ? `Publish (${uploadingCount} uploading…)`
                  : 'Publish moment'
            }
            onPress={() => void submit('PUBLISHED')}
            loading={publishing}
            disabled={!canPublish}
            fullWidth
            size="lg"
            style={styles.publishBtn}
          />
          <Button
            label="Save as draft"
            variant="ghost"
            onPress={() => void submit('DRAFT')}
            disabled={!allDone || !title.trim() || publishing}
            fullWidth
          />
        </ScrollView>
      )}

      {/* Step dots */}
      <View style={[styles.dots, { paddingBottom: insets.bottom + spacing.sm }]}>
        {[1, 2, 3].map((n) => (
          <View
            key={n}
            style={[
              styles.dot,
              { backgroundColor: n === step ? palette.primary : palette.border },
            ]}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
  hint: { marginBottom: spacing.md },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tileImg: { width: '100%', height: '100%', borderRadius: radius.sm, backgroundColor: '#00000010' },
  tileOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tileError: { backgroundColor: 'rgba(197,54,47,0.72)' },
  tileRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTag: {
    position: 'absolute',
    left: 4,
    top: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  coverTagText: { fontFamily: 'NunitoBold' },
  tileTools: {
    position: 'absolute',
    left: 4,
    right: 4,
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: radius.sm,
    paddingVertical: 4,
  },
  tool: { paddingHorizontal: 4 },
  addTile: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bigAdd: { marginTop: spacing.lg, alignSelf: 'center' },

  fieldLabel: { marginBottom: spacing.sm, marginTop: spacing.md },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Nunito',
  },
  textarea: { minHeight: 110 },
  classInput: { marginTop: spacing.sm },
  scopeRow: { flexDirection: 'row', gap: spacing.sm },
  scopeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 12,
  },

  reviewMeta: { marginTop: spacing.xs },
  reviewCaption: { marginTop: spacing.sm },
  reviewWarn: { marginTop: spacing.md },
  publishBtn: { marginTop: spacing.lg, marginBottom: spacing.sm },

  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.sm,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
