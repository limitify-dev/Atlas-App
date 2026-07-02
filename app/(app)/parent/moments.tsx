import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Modal,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { momentsService, type MomentApi } from '@/api/services/events.service';

const { width: SW } = Dimensions.get('window');
const ALBUM_W = (SW - 48) / 2;
const GAP = 2;
const THUMB = (SW - GAP * 2) / 3;

/* ─── Types ─────────────────────────────────────────────────── */
type PhotoItem = {
  id: string;
  momentId: string;
  uri: string;
  title: string;
  caption: string;
  date: string;
  tag: string;
  teacherName: string;
  teacherId: string;
};

type Album = {
  id: string;
  label: string;
  color: string;
  cover: string;
  teacherName: string;
  photos: PhotoItem[];
  apiMoments: MomentApi[];
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

const ALBUM_COLORS = ['#4285F4', '#34A853', '#FBBC04', '#EA4335', '#9C27B0', '#FF6D00', '#00ACC1'];

function buildAlbums(moments: MomentApi[]): Album[] {
  const map = new Map<string, { moments: MomentApi[]; label: string }>();
  moments.forEach((m) => {
    const key = m.sectionId ?? m.classLabel ?? 'School';
    const label = m.classLabel ?? 'School';
    if (!map.has(key)) map.set(key, { moments: [], label });
    map.get(key)!.moments.push(m);
  });

  return Array.from(map.entries()).map(([key, { moments: moms, label }], idx) => {
    const photos: PhotoItem[] = moms.flatMap((m) =>
      m.photoUrls.map((uri, i) => ({
        id: `${m.id}-${i}`,
        momentId: m.id,
        uri,
        title: m.title,
        caption: m.caption ?? '',
        date: timeAgo(m.createdAt),
        tag: m.classLabel ?? 'School',
        teacherName: m.teacher.name,
        teacherId: m.teacher.id,
      }))
    );
    return {
      id: key,
      label,
      color: ALBUM_COLORS[idx % ALBUM_COLORS.length],
      cover: photos[0]?.uri ?? '',
      teacherName: moms[0]?.teacher.name ?? '',
      photos,
      apiMoments: moms,
    };
  });
}

/* ─── SCREEN ────────────────────────────────────────────────── */
export default function MomentsScreen() {
  const router = useRouter();
  const { palette, isDark } = useTheme();
  const { user } = useAuth();

  const [albums, setAlbums] = useState<Album[]>([]);
  const [allPhotos, setAllPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedMoments, setLikedMoments] = useState<Map<string, boolean>>(new Map());
  const [openAlbum, setOpenAlbum] = useState<Album | null>(null);
  const [preview, setPreview] = useState<PhotoItem | null>(null);
  const [previewAlbum, setPreviewAlbum] = useState<Album | null>(null);

  const [editMoment, setEditMoment] = useState<MomentApi | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const previewListRef = useRef<FlatList<PhotoItem>>(null);

  const bg = palette.background;
  const txt = palette.text;
  const sub = palette.textMuted;

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await momentsService.getMoments();
      const data: MomentApi[] = res.data ?? [];
      const built = buildAlbums(data);
      setAlbums(built);
      setAllPhotos(built.flatMap((a) => a.photos));
      // Seed liked state from API
      const likeMap = new Map<string, boolean>();
      data.forEach((m) => likeMap.set(m.id, m.likedByMe));
      setLikedMoments(likeMap);
    } catch (e) {
      console.error('Failed to load moments:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (preview && previewListRef.current && allInAlbum.length > 0) {
      const idx = allInAlbum.findIndex((p) => p.id === preview.id);
      if (idx >= 0) {
        previewListRef.current.scrollToIndex({ index: idx, animated: false });
      }
    }
  }, [preview?.id]);

  const handleLike = async (momentId: string) => {
    const current = likedMoments.get(momentId) ?? false;
    setLikedMoments((prev) => new Map(prev).set(momentId, !current));
    try {
      await momentsService.toggleLike(momentId);
    } catch {
      setLikedMoments((prev) => new Map(prev).set(momentId, current));
    }
  };

  const isPhotoLiked = (photo: PhotoItem) => likedMoments.get(photo.momentId) ?? false;
  const openPreview = (photo: PhotoItem, album: Album) => {
    setPreview(photo);
    setPreviewAlbum(album);
  };

  const recentPhotos = allPhotos.slice(0, 12);
  const allInAlbum = previewAlbum?.photos ?? [];
  const previewIdx = allInAlbum.findIndex((p) => p.id === preview?.id);

  /* ── Empty state ── */
  const renderEmpty = () => (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: 80, gap: 12 }}>
      <View style={[s.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
        <Ionicons name="images-outline" size={30} color={sub} />
      </View>
      <Text style={[s.emptyTitle, { color: txt }]}>No moments yet</Text>
      <Text style={[s.emptySub, { color: sub }]}>
        Teachers will post class photos and activities here.
      </Text>
    </View>
  );

  /* ── Home view ── */
  const renderHome = () => {
    if (albums.length === 0) return renderEmpty();
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#005EC4" />
        }>
        {/* Recent horizontal scroll */}
        {recentPhotos.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={hm.sectionRow}>
              <Text style={[hm.sectionLabel, { color: txt }]}>Recent</Text>
              <Text style={[hm.sectionSub, { color: sub }]}>Latest activity</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 4 }}>
              {recentPhotos.map((photo) => {
                const album = albums.find((a) => a.photos.some((p) => p.id === photo.id));
                const liked = isPhotoLiked(photo);
                return (
                  <TouchableOpacity
                    key={photo.id}
                    activeOpacity={0.88}
                    onPress={() => album && openPreview(photo, album)}>
                    <View style={hm.recentCard}>
                      <Image
                        source={{ uri: photo.uri }}
                        style={StyleSheet.absoluteFill as any}
                        resizeMode="cover"
                      />
                      <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.72)']}
                        style={hm.recentGrad}
                      />
                      <View style={[hm.recentDot, { backgroundColor: album?.color ?? '#4285F4' }]} />
                      <View style={hm.recentMeta}>
                        <Text style={hm.recentAlbum} numberOfLines={1}>
                          {photo.tag}
                        </Text>
                        <Text style={hm.recentDate} numberOfLines={1}>
                          {photo.date}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={hm.recentLike}
                        onPress={(e) => { e.stopPropagation(); handleLike(photo.momentId); }}>
                        <Ionicons
                          name={liked ? 'heart' : 'heart-outline'}
                          size={14}
                          color={liked ? '#EF4444' : 'white'}
                        />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Albums grid */}
        <View style={{ marginTop: 28 }}>
          <View style={hm.sectionRow}>
            <Text style={[hm.sectionLabel, { color: txt }]}>Albums</Text>
            <Text style={[hm.sectionSub, { color: sub }]}>{albums.length} classes</Text>
          </View>
          <View style={hm.albumsGrid}>
            {albums.map((album) => (
              <TouchableOpacity
                key={album.id}
                activeOpacity={0.86}
                style={hm.albumTile}
                onPress={() => setOpenAlbum(album)}>
                <View style={hm.albumCover}>
                  {/* 2×2 collage */}
                  <View style={hm.albumCollage}>
                    {album.photos.slice(0, 4).map((p, i) => (
                      <Image key={i} source={{ uri: p.uri }} style={hm.albumCell} />
                    ))}
                    {album.photos.length < 4 &&
                      Array.from({ length: 4 - album.photos.length }).map((_, i) => (
                        <View
                          key={`ph-${i}`}
                          style={[hm.albumCell, { backgroundColor: album.color + '22' }]}
                        />
                      ))}
                  </View>
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.65)']}
                    style={StyleSheet.absoluteFill as any}
                  />
                  <View style={hm.albumLabelRow}>
                    <View style={[hm.albumIconBadge, { backgroundColor: album.color }]}>
                      <Ionicons name="school-outline" size={11} color="white" />
                    </View>
                    <Text style={hm.albumLabelTxt} numberOfLines={1}>
                      {album.label}
                    </Text>
                  </View>
                  <Text style={hm.albumCountTxt}>{album.photos.length} photos</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  };

  /* ── Album detail ── */
  const renderDetail = () => {
    if (!openAlbum) return null;
    const LARGE = THUMB * 1.5 + GAP * 0.5;

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero */}
        <View style={det.heroWrap}>
          {openAlbum.cover ? (
            <Image source={{ uri: openAlbum.cover }} style={det.heroImg} />
          ) : (
            <View style={[det.heroImg, { backgroundColor: openAlbum.color + '22' }]} />
          )}
          <LinearGradient
            colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.55)']}
            style={StyleSheet.absoluteFill as any}
          />
          <View style={det.heroContent}>
            <View style={[det.heroBadge, { backgroundColor: openAlbum.color }]}>
              <Ionicons name="school-outline" size={13} color="white" />
              <Text style={det.heroBadgeTxt}>{openAlbum.label}</Text>
            </View>
            <Text style={det.heroCount}>{openAlbum.photos.length} photos</Text>
            {!!openAlbum.teacherName && (
              <Text style={det.heroTeacher}>{openAlbum.teacherName}</Text>
            )}
          </View>
        </View>

        {/* Moments grouped by post */}
        {openAlbum.apiMoments.map((m) => {
          const photos = openAlbum.photos.filter((p) => p.momentId === m.id);
          const isOwner = user?.id === m.teacherId || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
          return (
            <View key={m.id} style={det.group}>
              <View style={det.dateLabelRow}>
                <View style={[det.dateDot, { backgroundColor: openAlbum.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[det.dateLabel, { color: sub }]}>{timeAgo(m.createdAt)}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Text style={[det.momentTitle, { color: txt, flex: 1 }]} numberOfLines={2}>{m.title}</Text>
                    {isOwner && (
                      <View style={{ flexDirection: 'row', gap: 4, paddingLeft: 8, paddingTop: 2 }}>
                        <TouchableOpacity
                          hitSlop={8}
                          onPress={() => {
                            setEditMoment(m);
                            setEditTitle(m.title);
                            setEditCaption(m.caption ?? '');
                          }}>
                          <Ionicons name="pencil-outline" size={14} color={sub} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          hitSlop={8}
                          style={{ marginLeft: 8 }}
                          onPress={() => {
                            Alert.alert(
                              'Delete Moment',
                              'Delete this moment? This cannot be undone.',
                              [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Delete',
                                  style: 'destructive',
                                  onPress: async () => {
                                    try {
                                      await momentsService.deleteMoment(m.id);
                                      setOpenAlbum(null);
                                      load(false);
                                    } catch {
                                      Alert.alert('Error', 'Could not delete moment.');
                                    }
                                  },
                                },
                              ],
                            );
                          }}>
                          <Ionicons name="trash-outline" size={14} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                  {!!m.caption && (
                    <Text style={[det.momentCaption, { color: sub }]}>{m.caption}</Text>
                  )}
                </View>
              </View>
              <PhotoGrid
                photos={photos}
                onPress={(p: PhotoItem) => openPreview(p, openAlbum)}
                likedMoments={likedMoments}
                onLike={handleLike}
                large={LARGE}
              />
            </View>
          );
        })}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[s.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => (openAlbum ? setOpenAlbum(null) : router.back())}>
          <Ionicons name="arrow-back" size={18} color={txt} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: txt }]}>
          {openAlbum ? openAlbum.label : 'Moments'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : openAlbum ? (
        renderDetail()
      ) : (
        renderHome()
      )}

      {/* Preview Modal */}
      <Modal visible={!!preview} animationType="fade" statusBarTranslucent>
        <StatusBar barStyle="light-content" />
        <View style={s.modalBg}>
          {preview && previewAlbum && (
            <>
              {/* Close */}
              <TouchableOpacity style={s.modalClose} onPress={() => setPreview(null)}>
                <Ionicons name="close" size={20} color="white" />
              </TouchableOpacity>

              {/* Counter */}
              <View style={s.modalCounter}>
                <Text style={s.modalCounterTxt}>
                  {previewIdx + 1} / {allInAlbum.length}
                </Text>
              </View>

              {/* Swipeable image strip */}
              <FlatList
                ref={previewListRef}
                data={allInAlbum}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                initialScrollIndex={previewIdx >= 0 ? previewIdx : 0}
                getItemLayout={(_, index) => ({ length: SW, offset: SW * index, index })}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(e.nativeEvent.contentOffset.x / SW);
                  const next = allInAlbum[idx];
                  if (next) setPreview(next);
                }}
                renderItem={({ item }) => (
                  <View style={{ width: SW, flex: 1, justifyContent: 'center' }}>
                    <Image source={{ uri: item.uri }} style={s.previewImg} resizeMode="contain" />
                  </View>
                )}
                style={StyleSheet.absoluteFill}
              />

              {/* Bottom info bar — reads from current preview state */}
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.82)']}
                style={s.previewBar}
                pointerEvents="box-none">
                <View style={s.previewBarLeft}>
                  <View style={s.previewAlbumRow}>
                    <View style={[s.previewAlbumDot, { backgroundColor: previewAlbum.color }]} />
                    <Text style={s.previewAlbumName}>{preview.tag}</Text>
                  </View>
                  <Text style={s.previewTitle}>{preview.title}</Text>
                  {!!preview.caption && (
                    <Text style={s.previewCaption}>{preview.caption}</Text>
                  )}
                  <View style={s.previewMetaRow}>
                    <Ionicons name="time-outline" size={11} color="rgba(255,255,255,0.5)" />
                    <Text style={s.previewTime}> {preview.date}</Text>
                    <View style={s.previewTag}>
                      <Text style={s.previewTagTxt}>{preview.teacherName}</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity
                  style={s.previewLikeBtn}
                  onPress={() => handleLike(preview.momentId)}>
                  <Ionicons
                    name={isPhotoLiked(preview) ? 'heart' : 'heart-outline'}
                    size={24}
                    color={isPhotoLiked(preview) ? '#EF4444' : 'white'}
                  />
                </TouchableOpacity>
              </LinearGradient>
            </>
          )}
        </View>
      </Modal>

      {/* Edit Moment Modal */}
      <Modal visible={!!editMoment} animationType="slide" transparent statusBarTranslucent>
        <Pressable style={s.editBackdrop} onPress={() => setEditMoment(null)} />
        <View style={[s.editSheet, { backgroundColor: palette.card }]}>
          <View style={s.editHandle} />
          <Text style={[s.editSheetTitle, { color: txt }]}>Edit Moment</Text>

          <Text style={[s.editFieldLabel, { color: sub }]}>Title</Text>
          <TextInput
            style={[s.editInput, { borderColor: palette.border, color: txt }]}
            value={editTitle}
            onChangeText={setEditTitle}
            placeholder="Moment title"
            placeholderTextColor={sub}
          />

          <Text style={[s.editFieldLabel, { color: sub }]}>Caption</Text>
          <TextInput
            style={[s.editInput, s.editInputMulti, { borderColor: palette.border, color: txt }]}
            value={editCaption}
            onChangeText={setEditCaption}
            placeholder="Add a caption (optional)"
            placeholderTextColor={sub}
            multiline
            numberOfLines={3}
          />

          <View style={s.editActions}>
            <TouchableOpacity
              style={[s.editBtn, { backgroundColor: palette.border }]}
              onPress={() => setEditMoment(null)}>
              <Text style={[s.editBtnTxt, { color: txt }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.editBtn, { backgroundColor: '#005EC4', opacity: editSaving ? 0.6 : 1 }]}
              disabled={editSaving || !editTitle.trim()}
              onPress={async () => {
                if (!editMoment) return;
                setEditSaving(true);
                try {
                  await momentsService.updateMoment(editMoment.id, {
                    title: editTitle.trim(),
                    caption: editCaption.trim() || undefined,
                  });
                  await load(false);
                  setEditMoment(null);
                } catch {
                  Alert.alert('Error', 'Failed to save changes.');
                } finally {
                  setEditSaving(false);
                }
              }}>
              <Text style={[s.editBtnTxt, { color: 'white' }]}>{editSaving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ─── PHOTO GRID ────────────────────────────────────────────── */
function PhotoGrid({ photos, onPress, likedMoments, onLike, large }: any) {
  const rows: any[] = [];
  let i = 0;
  while (i < photos.length) {
    const rem = photos.length - i;
    if (rem === 1) { rows.push({ type: 'single', items: photos.slice(i, i + 1) }); i += 1; }
    else if (rem === 2) { rows.push({ type: 'double', items: photos.slice(i, i + 2) }); i += 2; }
    else {
      const ri = rows.length;
      if (ri % 3 === 0) rows.push({ type: 'trio-left', items: photos.slice(i, i + 3) });
      else if (ri % 3 === 1) rows.push({ type: 'equal', items: photos.slice(i, i + 3) });
      else rows.push({ type: 'trio-right', items: photos.slice(i, i + 3) });
      i += 3;
    }
  }

  const SMALL = (large - GAP) / 2;
  const EQ = THUMB;

  return (
    <View style={{ gap: GAP }}>
      {rows.map((row, ri) => {
        if (row.type === 'single') {
          const p = row.items[0];
          return <Cell key={ri} photo={p} width={SW} height={240} onPress={() => onPress(p)} likedMoments={likedMoments} onLike={onLike} rounded={false} />;
        }
        if (row.type === 'double') {
          const w = (SW - GAP) / 2;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              {row.items.map((p: PhotoItem) => (
                <Cell key={p.id} photo={p} width={w} height={180} onPress={() => onPress(p)} likedMoments={likedMoments} onLike={onLike} />
              ))}
            </View>
          );
        }
        if (row.type === 'trio-left') {
          const [main, b, c] = row.items;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              <Cell photo={main} width={large} height={large} onPress={() => onPress(main)} likedMoments={likedMoments} onLike={onLike} />
              <View style={{ flex: 1, gap: GAP }}>
                <Cell photo={b} width={THUMB} height={SMALL} onPress={() => onPress(b)} likedMoments={likedMoments} onLike={onLike} />
                <Cell photo={c} width={THUMB} height={SMALL} onPress={() => onPress(c)} likedMoments={likedMoments} onLike={onLike} />
              </View>
            </View>
          );
        }
        if (row.type === 'trio-right') {
          const [a, b, main] = row.items;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              <View style={{ flex: 1, gap: GAP }}>
                <Cell photo={a} width={THUMB} height={SMALL} onPress={() => onPress(a)} likedMoments={likedMoments} onLike={onLike} />
                <Cell photo={b} width={THUMB} height={SMALL} onPress={() => onPress(b)} likedMoments={likedMoments} onLike={onLike} />
              </View>
              <Cell photo={main} width={large} height={large} onPress={() => onPress(main)} likedMoments={likedMoments} onLike={onLike} />
            </View>
          );
        }
        return (
          <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
            {row.items.map((p: PhotoItem) => (
              <Cell key={p.id} photo={p} width={EQ} height={EQ} onPress={() => onPress(p)} likedMoments={likedMoments} onLike={onLike} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

function Cell({ photo, width, height, onPress, likedMoments, onLike, rounded = true }: any) {
  const liked = likedMoments.get(photo.momentId) ?? false;
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{ width, height, borderRadius: rounded ? 3 : 0, overflow: 'hidden', backgroundColor: '#1a1a1a' }}>
      <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill as any} resizeMode="cover" />
      <TouchableOpacity
        style={[gc.likeBtn, liked && { backgroundColor: 'rgba(0,0,0,0.5)' }]}
        onPress={(e) => { e.stopPropagation(); onLike(photo.momentId); }}>
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={13} color={liked ? '#EF4444' : 'rgba(255,255,255,0.85)'} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

/* ─── STYLES ────────────────────────────────────────────────── */
const gc = StyleSheet.create({
  likeBtn: { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 14, padding: 4 },
});

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', justifyContent: 'center' },
  modalClose: { position: 'absolute', top: 52, left: 16, zIndex: 10, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 20, padding: 8 },
  modalCounter: { position: 'absolute', top: 56, alignSelf: 'center', zIndex: 10, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  modalCounterTxt: { color: 'white', fontSize: 13, fontWeight: '500' },
  previewImg: { width: SW, height: SW * 1.1, alignSelf: 'center' },
  previewBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingTop: 48, paddingBottom: 44, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'flex-end' },
  previewBarLeft: { flex: 1, gap: 4 },
  previewAlbumRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewAlbumDot: { width: 8, height: 8, borderRadius: 4 },
  previewAlbumName: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  previewTitle: { color: 'white', fontSize: 16, fontWeight: '700', fontFamily: 'NunitoBold', lineHeight: 22, marginTop: 2 },
  previewCaption: { color: 'rgba(255,255,255,0.75)', fontSize: 13, lineHeight: 18, marginTop: 2 },
  previewMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewTime: { color: 'rgba(255,255,255,0.5)', fontSize: 11 },
  previewTag: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  previewTagTxt: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600' },
  previewLikeBtn: { marginLeft: 16, padding: 4 },

  // Edit sheet
  editBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  editSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40 },
  editHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 18 },
  editSheetTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, marginBottom: 20 },
  editFieldLabel: { fontFamily: 'NunitoSemiBold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  editInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'Nunito', fontSize: 14, marginBottom: 16 },
  editInputMulti: { height: 80, textAlignVertical: 'top' },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  editBtn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  editBtnTxt: { fontFamily: 'NunitoBold', fontSize: 14 },
});

const hm = StyleSheet.create({
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 },
  sectionLabel: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  sectionSub: { fontSize: 12, fontWeight: '500' },
  recentCard: { width: 150, height: 200, borderRadius: 14, overflow: 'hidden', backgroundColor: '#1a1a1a' },
  recentGrad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 90 },
  recentDot: { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4 },
  recentMeta: { position: 'absolute', bottom: 30, left: 10, right: 24 },
  recentAlbum: { color: 'white', fontSize: 12, fontWeight: '700' },
  recentDate: { color: 'rgba(255,255,255,0.6)', fontSize: 10, marginTop: 1 },
  recentLike: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 4 },
  albumsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 12 },
  albumTile: { width: ALBUM_W },
  albumCover: { height: ALBUM_W, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1a1a1a', position: 'relative' },
  albumCollage: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  albumCell: { width: '50%', height: '50%' },
  albumLabelRow: { position: 'absolute', bottom: 28, left: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  albumIconBadge: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  albumLabelTxt: { color: 'white', fontSize: 13, fontWeight: '700' },
  albumCountTxt: { position: 'absolute', bottom: 10, left: 10, color: 'rgba(255,255,255,0.65)', fontSize: 11 },
});

const det = StyleSheet.create({
  heroWrap: { height: 220, position: 'relative' },
  heroImg: { width: '100%', height: '100%' },
  heroContent: { position: 'absolute', bottom: 20, left: 16, gap: 6 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, alignSelf: 'flex-start' },
  heroBadgeTxt: { color: 'white', fontSize: 13, fontWeight: '700' },
  heroCount: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  heroTeacher: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  group: { marginTop: 20, paddingHorizontal: 0 },
  dateLabelRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, marginBottom: 8 },
  dateDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  dateLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.3 },
  momentTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'NunitoBold', marginTop: 3, lineHeight: 20 },
  momentCaption: { fontSize: 13, lineHeight: 18, marginTop: 3, fontFamily: 'Nunito' },
});
