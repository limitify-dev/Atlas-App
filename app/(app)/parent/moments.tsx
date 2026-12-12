import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type ImageStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { momentsService, type MomentApi } from '@/api/services/events.service';
import { CachedImage as Image, prefetchImageUris } from '@/components/ui/CachedImage';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { elevation } from '@/components/connect';

const CLASS_COLORS = ['#4285F4', '#34A853', '#FBBC04', '#EA4335', '#9C27B0', '#FF6D00', '#00ACC1'];
function formatDateHeader(iso: string): string {
  const date = new Date(iso);
  const today = new Date();

  if (date.toDateString() === today.toDateString()) return 'Today';

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

function formatMomentDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function classKey(moment: MomentApi): string {
  return moment.sectionId ?? moment.classLabel ?? 'School';
}

type ClassFilter = { key: string; label: string; color: string };

function buildFilters(moments: MomentApi[]): ClassFilter[] {
  const classes = new Map<string, string>();
  moments.forEach((moment) => {
    const key = classKey(moment);
    if (!classes.has(key)) classes.set(key, moment.classLabel ?? 'School');
  });

  return Array.from(classes.entries()).map(([key, label], index) => ({
    key,
    label,
    color: CLASS_COLORS[index % CLASS_COLORS.length],
  }));
}

type AlbumRow =
  | { type: 'header'; key: string; label: string; albumCount: number }
  | { type: 'albums'; key: string; moments: MomentApi[] };

function buildAlbumRows(moments: MomentApi[], columns: number): AlbumRow[] {
  const groups = new Map<string, { createdAt: string; moments: MomentApi[] }>();
  const orderedMoments = [...moments].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );

  orderedMoments.forEach((moment) => {
    const dateKey = moment.createdAt.slice(0, 10);
    const group = groups.get(dateKey) ?? { createdAt: moment.createdAt, moments: [] };
    group.moments.push(moment);
    groups.set(dateKey, group);
  });

  const rows: AlbumRow[] = [];
  groups.forEach((group, dateKey) => {
    rows.push({
      type: 'header',
      key: `header-${dateKey}`,
      label: formatDateHeader(group.createdAt),
      albumCount: group.moments.length,
    });

    for (let index = 0; index < group.moments.length; index += columns) {
      rows.push({
        type: 'albums',
        key: `albums-${dateKey}-${index}`,
        moments: group.moments.slice(index, index + columns),
      });
    }
  });

  return rows;
}

function AlbumCard({
  moment,
  width,
  palette,
  onPress,
}: {
  moment: MomentApi;
  width: number;
  palette: any;
  onPress: () => void;
}) {
  const photos = moment.photoUrls.filter(Boolean).slice(0, 4);
  const previewHeight = width * 0.9;

  const photoStyle = (index: number): ImageStyle => {
    if (photos.length === 1) return StyleSheet.absoluteFillObject;
    if (photos.length === 2) {
      return { top: 0, bottom: 0, left: index === 0 ? 0 : '50%', width: '50%' as const };
    }
    if (photos.length === 3) {
      if (index === 0) return { top: 0, bottom: 0, left: 0, width: '62%' as const };
      return {
        top: index === 1 ? 0 : '50%',
        right: 0,
        width: '38%' as const,
        height: '50%' as const,
      };
    }
    return {
      top: index < 2 ? 0 : '50%',
      left: index % 2 === 0 ? 0 : '50%',
      width: '50%' as const,
      height: '50%' as const,
    };
  };

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={{ width }}>
      <View
        style={[styles.albumPreview, { height: previewHeight, backgroundColor: palette.border }]}>
        {photos.map((uri, index) => (
          <Image
            key={`${uri}-${index}`}
            source={{ uri }}
            style={[styles.albumPreviewImage, photoStyle(index)]}
            resizeMode="cover"
            transition={100}
          />
        ))}
        <View style={styles.albumCountBadge}>
          <Ionicons name="images" size={12} color="white" />
          <Text style={styles.albumCountText}>{moment.photoUrls.length}</Text>
        </View>
      </View>
      <Text style={[styles.albumTitle, { color: palette.text }]} numberOfLines={1}>
        {moment.title}
      </Text>
      <Text style={[styles.albumSubtitle, { color: palette.textMuted }]} numberOfLines={1}>
        {moment.classLabel ?? 'School'} · {moment.photoUrls.length}{' '}
        {moment.photoUrls.length === 1 ? 'photo' : 'photos'}
      </Text>
    </TouchableOpacity>
  );
}

function MomentViewer({
  moment,
  initialIndex,
  liked,
  color,
  isOwner,
  palette,
  isDark,
  onClose,
  onLike,
  onEdit,
  onDelete,
}: {
  moment: MomentApi;
  initialIndex: number;
  liked: boolean;
  color: string;
  isOwner: boolean;
  palette: any;
  isDark: boolean;
  onClose: () => void;
  onLike: () => void;
  onEdit: (title: string, caption: string) => Promise<void>;
  onDelete: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<string>>(null);
  const lastViewerWidth = useRef(width);
  const [activeIndex, setActiveIndex] = useState(
    Math.min(initialIndex, Math.max(moment.photoUrls.length - 1, 0))
  );
  const [mode, setMode] = useState<'album' | 'viewer' | 'editing'>('album');
  const [editTitle, setEditTitle] = useState(moment.title);
  const [editCaption, setEditCaption] = useState(moment.caption ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActiveIndex(Math.min(initialIndex, Math.max(moment.photoUrls.length - 1, 0)));
  }, [initialIndex, moment.id, moment.photoUrls.length]);

  useEffect(() => {
    if (lastViewerWidth.current === width) return;
    lastViewerWidth.current = width;
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: activeIndex * width, animated: false });
    });
  }, [activeIndex, width]);

  const jumpToPhoto = (index: number) => {
    setActiveIndex(index);
    listRef.current?.scrollToOffset({ offset: index * width, animated: true });
  };

  const showOwnerMenu = () => {
    Alert.alert(moment.title, undefined, [
      {
        text: 'Edit details',
        onPress: () => {
          setEditTitle(moment.title);
          setEditCaption(moment.caption ?? '');
          setMode('editing');
        },
      },
      { text: 'Delete moment', style: 'destructive', onPress: onDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (mode === 'editing') {
    return (
      <SafeAreaView style={[styles.editScreen, { backgroundColor: palette.background }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.editHeader, { borderBottomColor: palette.border }]}>
            <TouchableOpacity onPress={() => setMode('album')} hitSlop={12}>
              <Text style={[styles.editCancel, { color: palette.textMuted }]}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.editHeaderTitle, { color: palette.text }]}>Edit moment</Text>
            <View style={styles.editHeaderSpacer} />
          </View>

          <View style={styles.editForm}>
            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Title</Text>
            <TextInput
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Moment title"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.card },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Description</Text>
            <TextInput
              value={editCaption}
              onChangeText={setEditCaption}
              placeholder="What was happening in these photos?"
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.input,
                styles.captionInput,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.card },
              ]}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={saving || !editTitle.trim()}
              style={[styles.saveButton, { opacity: saving || !editTitle.trim() ? 0.55 : 1 }]}
              onPress={async () => {
                setSaving(true);
                try {
                  await onEdit(editTitle.trim(), editCaption.trim());
                  setMode('album');
                } catch {
                  // The parent displays the request failure and keeps this form open.
                } finally {
                  setSaving(false);
                }
              }}>
              {saving ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.saveButtonText}>Save changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (mode === 'album') {
    const albumColumns = width >= 700 ? 5 : width >= 500 ? 4 : 3;
    const albumGap = 2;
    const albumTileSize = (width - 32 - albumGap * (albumColumns - 1)) / albumColumns;

    return (
      <SafeAreaView style={[styles.albumScreen, { backgroundColor: palette.background }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        <View style={[styles.albumHeader, { borderBottomColor: palette.border }]}>
          <TouchableOpacity style={styles.albumHeaderButton} onPress={onClose} hitSlop={8}>
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </TouchableOpacity>
          <Text style={[styles.albumHeaderTitle, { color: palette.text }]} numberOfLines={1}>
            Moment
          </Text>
          {isOwner ? (
            <TouchableOpacity style={styles.albumHeaderButton} onPress={showOwnerMenu} hitSlop={8}>
              <Ionicons name="ellipsis-vertical" size={21} color={palette.text} />
            </TouchableOpacity>
          ) : (
            <View style={styles.albumHeaderButton} />
          )}
        </View>

        <FlatList
          key={`moment-album-${albumColumns}`}
          data={moment.photoUrls}
          numColumns={albumColumns}
          keyExtractor={(uri, index) => `${uri}-${index}`}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={{ gap: albumGap }}
          contentContainerStyle={styles.albumGridContent}
          ListHeaderComponent={
            <View style={styles.albumDetails}>
              <View style={styles.albumDetailsTopRow}>
                <View style={styles.albumDetailsCopy}>
                  <Text style={[styles.albumDetailTitle, { color: palette.text }]}>
                    {moment.title}
                  </Text>
                  <Text style={[styles.albumDetailDate, { color: palette.textMuted }]}>
                    {formatMomentDate(moment.createdAt)} · {moment.photoUrls.length}{' '}
                    {moment.photoUrls.length === 1 ? 'photo' : 'photos'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.albumLikeButton,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F3F4' },
                  ]}
                  onPress={onLike}
                  accessibilityLabel="Like moment">
                  <Ionicons
                    name={liked ? 'heart' : 'heart-outline'}
                    size={22}
                    color={liked ? '#EA4335' : palette.text}
                  />
                  <Text style={[styles.albumLikeCount, { color: palette.text }]}>
                    {moment.likeCount}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!moment.caption && (
                <Text style={[styles.albumDetailCaption, { color: palette.textMuted }]}>
                  {moment.caption}
                </Text>
              )}

              <View style={styles.albumAttributionRow}>
                {moment.teacher.avatar ? (
                  <Image
                    source={{ uri: moment.teacher.avatar }}
                    style={styles.albumAvatar}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.albumAvatar, { backgroundColor: `${color}24` }]}>
                    <Text style={[styles.albumAvatarText, { color }]}>
                      {(moment.teacher.name || '?').trim().charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.albumAttributionCopy}>
                  <Text style={[styles.albumTeacher, { color: palette.text }]} numberOfLines={1}>
                    {moment.teacher.name}
                  </Text>
                  <View style={styles.albumClassRow}>
                    <View style={[styles.classDot, { backgroundColor: color }]} />
                    <Text style={[styles.albumClassText, { color: palette.textMuted }]}>
                      {moment.classLabel ?? 'School'}
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={[styles.albumPhotosLabel, { color: palette.text }]}>Photos</Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <TouchableOpacity
              activeOpacity={0.9}
              accessibilityLabel={`Open photo ${index + 1} of ${moment.photoUrls.length}`}
              onPress={() => {
                setActiveIndex(index);
                setMode('viewer');
              }}
              style={{ width: albumTileSize, height: albumTileSize, marginBottom: albumGap }}>
              <Image
                source={{ uri: item }}
                style={styles.galleryImage}
                resizeMode="cover"
                transition={100}
              />
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.viewerScreen}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      <FlatList
        ref={listRef}
        data={moment.photoUrls}
        horizontal
        pagingEnabled
        initialScrollIndex={activeIndex}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        keyExtractor={(uri, index) => `${uri}-${index}`}
        showsHorizontalScrollIndicator={false}
        windowSize={3}
        initialNumToRender={2}
        onMomentumScrollEnd={(event) => {
          setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / width));
        }}
        onScrollToIndexFailed={({ index }) => {
          requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: index * width }));
        }}
        renderItem={({ item }) => (
          <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
            <Image
              source={{ uri: item }}
              style={{ width, height }}
              resizeMode="contain"
              transition={120}
            />
          </View>
        )}
      />

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.72)', 'transparent']}
        style={[styles.viewerTopShade, { height: insets.top + 96 }]}
      />

      <View style={[styles.viewerHeader, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.viewerIconButton}
          onPress={() => setMode('album')}
          hitSlop={8}>
          <Ionicons name="arrow-back" size={23} color="white" />
        </TouchableOpacity>

        <View style={styles.viewerHeaderText}>
          <Text style={styles.viewerHeaderTitle} numberOfLines={1}>
            {moment.title}
          </Text>
          <Text style={styles.viewerCounter}>
            {activeIndex + 1} of {moment.photoUrls.length}
          </Text>
        </View>

        {isOwner ? (
          <TouchableOpacity style={styles.viewerIconButton} onPress={showOwnerMenu} hitSlop={8}>
            <Ionicons name="ellipsis-vertical" size={22} color="white" />
          </TouchableOpacity>
        ) : (
          <View style={styles.viewerIconButton} />
        )}
      </View>

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.93)']}
        style={[styles.viewerDetails, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <View style={styles.viewerMetaRow}>
          <View style={[styles.classChip, { backgroundColor: `${color}35` }]}>
            <View style={[styles.classDot, { backgroundColor: color }]} />
            <Text style={styles.classChipText} numberOfLines={1}>
              {moment.classLabel ?? 'School'}
            </Text>
          </View>
          <Text style={styles.viewerDate}>{formatMomentDate(moment.createdAt)}</Text>
        </View>

        <View style={styles.viewerTitleRow}>
          <View style={styles.viewerCopy}>
            <Text style={styles.viewerTitle}>{moment.title}</Text>
            {!!moment.caption && (
              <Text style={styles.viewerCaption} numberOfLines={3}>
                {moment.caption}
              </Text>
            )}
            <Text style={styles.viewerAuthor}>Shared by {moment.teacher.name}</Text>
          </View>
          <TouchableOpacity
            style={styles.likeButton}
            onPress={onLike}
            accessibilityLabel="Like moment">
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={25}
              color={liked ? '#FF5A67' : 'white'}
            />
            <Text style={styles.likeCount}>{moment.likeCount}</Text>
          </TouchableOpacity>
        </View>

        {moment.photoUrls.length > 1 && (
          <FlatList
            horizontal
            data={moment.photoUrls}
            keyExtractor={(uri, index) => `thumbnail-${uri}-${index}`}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbnailList}
            renderItem={({ item, index }) => {
              const active = index === activeIndex;
              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => jumpToPhoto(index)}
                  style={[styles.thumbnailButton, active && styles.thumbnailButtonActive]}>
                  <Image source={{ uri: item }} style={styles.thumbnail} resizeMode="cover" />
                </TouchableOpacity>
              );
            }}
          />
        )}
      </LinearGradient>
    </View>
  );
}

export default function MomentsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const user = session?.user;
  const canCreate = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const [moments, setMoments] = useState<MomentApi[]>([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedMoments, setLikedMoments] = useState<Map<string, boolean>>(new Map());
  const [detailMoment, setDetailMoment] = useState<MomentApi | null>(null);

  const albumColumns = width >= 700 ? 4 : width >= 500 ? 3 : 2;
  const albumGap = 12;
  const albumWidth = (width - 32 - albumGap * (albumColumns - 1)) / albumColumns;

  const visibleMoments = useMemo(
    () => moments.filter((moment) => moment.photoUrls.some(Boolean)),
    [moments]
  );
  const filters = useMemo(() => buildFilters(visibleMoments), [visibleMoments]);
  const filteredMoments = useMemo(
    () =>
      activeFilter === 'All'
        ? visibleMoments
        : visibleMoments.filter((moment) => classKey(moment) === activeFilter),
    [activeFilter, visibleMoments]
  );
  const albumRows = useMemo(
    () => buildAlbumRows(filteredMoments, albumColumns),
    [albumColumns, filteredMoments]
  );
  const totalPhotos = useMemo(
    () =>
      filteredMoments.reduce((total, moment) => total + moment.photoUrls.filter(Boolean).length, 0),
    [filteredMoments]
  );

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const response = await momentsService.getMoments();
      const data = response.data ?? [];
      setMoments(data);
      setLikedMoments(new Map(data.map((moment) => [moment.id, moment.likedByMe])));
    } catch (error) {
      console.error('Failed to load moments:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refetch on focus so a moment just published in the Studio shows up here.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (activeFilter !== 'All' && !filters.some((filter) => filter.key === activeFilter)) {
      setActiveFilter('All');
    }
  }, [activeFilter, filters]);

  const colorFor = useCallback(
    (moment: MomentApi) =>
      filters.find((filter) => filter.key === classKey(moment))?.color ?? CLASS_COLORS[0],
    [filters]
  );

  const openMoment = (moment: MomentApi) => {
    setDetailMoment(moment);
    prefetchImageUris(moment.photoUrls).catch(() => undefined);
  };

  const updateMomentEverywhere = (updated: MomentApi) => {
    setMoments((current) => current.map((moment) => (moment.id === updated.id ? updated : moment)));
    setDetailMoment(updated);
  };

  const handleLike = async (momentId: string) => {
    const wasLiked = likedMoments.get(momentId) ?? false;
    const delta = wasLiked ? -1 : 1;

    setLikedMoments((current) => new Map(current).set(momentId, !wasLiked));
    setMoments((current) =>
      current.map((moment) =>
        moment.id === momentId
          ? { ...moment, likeCount: Math.max(0, moment.likeCount + delta) }
          : moment
      )
    );
    setDetailMoment((current) =>
      current?.id === momentId
        ? { ...current, likeCount: Math.max(0, current.likeCount + delta) }
        : current
    );

    try {
      await momentsService.toggleLike(momentId);
    } catch {
      setLikedMoments((current) => new Map(current).set(momentId, wasLiked));
      setMoments((current) =>
        current.map((moment) =>
          moment.id === momentId
            ? { ...moment, likeCount: Math.max(0, moment.likeCount - delta) }
            : moment
        )
      );
      setDetailMoment((current) =>
        current?.id === momentId
          ? { ...current, likeCount: Math.max(0, current.likeCount - delta) }
          : current
      );
      Alert.alert('Could not update like', 'Please check your connection and try again.');
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Moments</Text>
          {!loading && (
            <Text style={[styles.headerSubtitle, { color: palette.textMuted }]}>
              {filteredMoments.length} {filteredMoments.length === 1 ? 'moment' : 'moments'} ·{' '}
              {totalPhotos} {totalPhotos === 1 ? 'photo' : 'photos'}
            </Text>
          )}
        </View>
        <View style={styles.headerIcon} />
      </View>

      {filters.length > 1 && (
        <View style={[styles.filterBar, { borderBottomColor: palette.border }]}>
          <FlatList
            horizontal
            data={[{ key: 'All', label: 'All moments', color: '#005EC4' }, ...filters]}
            keyExtractor={(filter) => filter.key}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterContent}
            renderItem={({ item }) => {
              const active = item.key === activeFilter;
              return (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setActiveFilter(item.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active
                        ? item.color
                        : isDark
                          ? 'rgba(255,255,255,0.08)'
                          : '#F1F3F4',
                    },
                  ]}>
                  <Text
                    style={[styles.filterText, { color: active ? 'white' : palette.textMuted }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#4285F4" />
        </View>
      ) : totalPhotos === 0 ? (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F3F4' }]}>
            <Ionicons name="images-outline" size={32} color={palette.textMuted} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>No moments yet</Text>
          <Text style={[styles.emptyBody, { color: palette.textMuted }]}>
            Photos from classes, activities, and school events will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={albumRows}
          keyExtractor={(row) => row.key}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={Platform.OS === 'android'}
          initialNumToRender={8}
          windowSize={7}
          contentContainerStyle={styles.galleryContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor="#4285F4"
              colors={['#4285F4']}
            />
          }
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return (
                <View style={styles.dateRow}>
                  <Text style={[styles.dateTitle, { color: palette.text }]}>{item.label}</Text>
                  <Text style={[styles.dateCount, { color: palette.textMuted }]}>
                    {item.albumCount} {item.albumCount === 1 ? 'moment' : 'moments'}
                  </Text>
                </View>
              );
            }

            return (
              <View style={[styles.albumRow, { gap: albumGap }]}>
                {item.moments.map((moment) => (
                  <AlbumCard
                    key={moment.id}
                    moment={moment}
                    width={albumWidth}
                    palette={palette}
                    onPress={() => openMoment(moment)}
                  />
                ))}
              </View>
            );
          }}
        />
      )}

      {canCreate && (
        <TouchableOpacity
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Create a new moment"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            router.push('/(app)/(create)/moment' as any);
          }}
          style={[
            styles.fab,
            elevation.lifted,
            { backgroundColor: palette.primary, bottom: insets.bottom + 24 },
          ]}>
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      <Modal
        visible={!!detailMoment}
        animationType="fade"
        presentationStyle="fullScreen"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setDetailMoment(null)}>
        <SafeAreaProvider>
          {detailMoment && (
            <MomentViewer
              key={detailMoment.id}
              moment={detailMoment}
              initialIndex={0}
              liked={likedMoments.get(detailMoment.id) ?? false}
              color={colorFor(detailMoment)}
              palette={palette}
              isDark={isDark}
              isOwner={
                user?.id === detailMoment.teacherId ||
                user?.role === 'ADMIN' ||
                user?.role === 'SUPER_ADMIN'
              }
              onClose={() => setDetailMoment(null)}
              onLike={() => handleLike(detailMoment.id)}
              onEdit={async (title, caption) => {
                try {
                  const response = await momentsService.updateMoment(detailMoment.id, {
                    title,
                    caption: caption || undefined,
                  });
                  updateMomentEverywhere(
                    response.data ?? { ...detailMoment, title, caption: caption || null }
                  );
                } catch {
                  Alert.alert(
                    'Could not save changes',
                    'Please check your connection and try again.'
                  );
                  throw new Error('Moment update failed');
                }
              }}
              onDelete={() => {
                Alert.alert(
                  'Delete moment',
                  'This will permanently remove the moment and its photos.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          await momentsService.deleteMoment(detailMoment.id);
                          setMoments((current) =>
                            current.filter((moment) => moment.id !== detailMoment.id)
                          );
                          setDetailMoment(null);
                        } catch {
                          Alert.alert('Could not delete moment', 'Please try again.');
                        }
                      },
                    },
                  ]
                );
              }}
            />
          )}
        </SafeAreaProvider>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  headerTitle: {
    fontFamily: 'Cabinet-Bold',
    fontSize: 23,
    letterSpacing: -0.35,
  },
  headerSubtitle: { fontFamily: 'Nunito', fontSize: 11, marginTop: -1 },
  filterBar: { paddingBottom: 10 },
  filterContent: { paddingHorizontal: 16, gap: 8 },
  filterChip: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  filterText: { fontFamily: 'NunitoSemiBold', fontSize: 12 },
  galleryContent: { paddingBottom: 36 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 10,
  },
  dateTitle: { fontFamily: 'NunitoBold', fontSize: 15 },
  dateCount: { fontFamily: 'Nunito', fontSize: 11 },
  albumRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 18 },
  albumPreview: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  albumPreviewImage: { position: 'absolute', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)' },
  albumCountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.56)',
  },
  albumCountText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 11 },
  albumTitle: { fontFamily: 'NunitoSemiBold', fontSize: 14, marginTop: 8 },
  albumSubtitle: { fontFamily: 'Nunito', fontSize: 11, marginTop: 1 },
  galleryImage: { width: '100%', height: '100%', backgroundColor: '#DADCE0' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontFamily: 'NunitoBold', fontSize: 18, marginBottom: 6 },
  emptyBody: { fontFamily: 'Nunito', fontSize: 13, lineHeight: 19, textAlign: 'center' },

  albumScreen: { flex: 1 },
  albumHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  albumHeaderButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumHeaderTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'NunitoSemiBold',
    fontSize: 15,
  },
  albumGridContent: { paddingHorizontal: 16, paddingBottom: 28 },
  albumDetails: { paddingTop: 22, paddingBottom: 14 },
  albumDetailsTopRow: { flexDirection: 'row', alignItems: 'flex-start' },
  albumDetailsCopy: { flex: 1, paddingRight: 16 },
  albumDetailTitle: {
    fontFamily: 'Cabinet-Bold',
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.45,
  },
  albumDetailDate: { fontFamily: 'Nunito', fontSize: 12, marginTop: 3 },
  albumLikeButton: {
    minWidth: 54,
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 11,
  },
  albumLikeCount: { fontFamily: 'NunitoSemiBold', fontSize: 12 },
  albumDetailCaption: { fontFamily: 'Nunito', fontSize: 14, lineHeight: 20, marginTop: 12 },
  albumAttributionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  albumAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumAvatarText: { fontFamily: 'NunitoBold', fontSize: 14 },
  albumAttributionCopy: { flex: 1, marginLeft: 10 },
  albumTeacher: { fontFamily: 'NunitoSemiBold', fontSize: 13 },
  albumClassRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  albumClassText: { fontFamily: 'Nunito', fontSize: 11 },
  albumPhotosLabel: { fontFamily: 'NunitoBold', fontSize: 15, marginTop: 24 },

  viewerScreen: { flex: 1, backgroundColor: '#000' },
  viewerTopShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  viewerHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  viewerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerHeaderText: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  viewerHeaderTitle: { color: 'white', fontFamily: 'NunitoSemiBold', fontSize: 14 },
  viewerCounter: { color: 'rgba(255,255,255,0.68)', fontFamily: 'Nunito', fontSize: 11 },
  viewerDetails: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 72,
    paddingHorizontal: 16,
  },
  viewerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 7 },
  classChip: {
    maxWidth: '55%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  classDot: { width: 6, height: 6, borderRadius: 3 },
  classChipText: { color: 'white', fontFamily: 'NunitoSemiBold', fontSize: 11 },
  viewerDate: { color: 'rgba(255,255,255,0.66)', fontFamily: 'Nunito', fontSize: 11 },
  viewerTitleRow: { flexDirection: 'row', alignItems: 'flex-end' },
  viewerCopy: { flex: 1, paddingRight: 16 },
  viewerTitle: { color: 'white', fontFamily: 'NunitoBold', fontSize: 18, lineHeight: 23 },
  viewerCaption: {
    color: 'rgba(255,255,255,0.82)',
    fontFamily: 'Nunito',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  viewerAuthor: {
    color: 'rgba(255,255,255,0.58)',
    fontFamily: 'Nunito',
    fontSize: 11,
    marginTop: 5,
  },
  likeButton: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  likeCount: { color: 'white', fontFamily: 'NunitoSemiBold', fontSize: 11, marginTop: 1 },
  thumbnailList: { gap: 7, paddingTop: 13, paddingRight: 16 },
  thumbnailButton: {
    width: 54,
    height: 54,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.68,
  },
  thumbnailButtonActive: { borderColor: 'white', opacity: 1 },
  thumbnail: { width: '100%', height: '100%' },

  editScreen: { flex: 1 },
  editHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  editCancel: { width: 64, fontFamily: 'Nunito', fontSize: 14 },
  editHeaderTitle: { fontFamily: 'NunitoBold', fontSize: 16 },
  editHeaderSpacer: { width: 64 },
  editForm: { padding: 20 },
  fieldLabel: {
    fontFamily: 'NunitoSemiBold',
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  input: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: 'Nunito',
    fontSize: 14,
    marginBottom: 18,
  },
  captionInput: { minHeight: 110, textAlignVertical: 'top' },
  saveButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4285F4',
  },
  saveButtonText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 14 },
});
