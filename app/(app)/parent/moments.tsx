import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Dimensions,
  StatusBar,
  Modal,
  Animated,
  ScrollView,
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
const MEDIA_H = SW;
const GRID_GAP = 10;
const TILE_W = (SW - 16 * 2 - GRID_GAP) / 2;
const TILE_H = TILE_W * 1.15;

const CLASS_COLORS = ['#4285F4', '#34A853', '#FBBC04', '#EA4335', '#9C27B0', '#FF6D00', '#00ACC1'];

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return '1d';
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

function formatDateHeader(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

function classKey(m: MomentApi) {
  return m.sectionId ?? m.classLabel ?? 'School';
}

type ClassFilter = { key: string; label: string; color: string };

function buildFilters(moments: MomentApi[]): ClassFilter[] {
  const map = new Map<string, string>();
  moments.forEach((m) => {
    const key = classKey(m);
    if (!map.has(key)) map.set(key, m.classLabel ?? 'School');
  });
  return Array.from(map.entries()).map(([key, label], idx) => ({
    key,
    label,
    color: CLASS_COLORS[idx % CLASS_COLORS.length],
  }));
}

/* ─── Grid rows (date header + 2-up tile rows) ──────────────── */
type GridRow =
  | { type: 'header'; key: string; label: string }
  | { type: 'tiles'; key: string; items: MomentApi[] };

function buildGridRows(moments: MomentApi[]): GridRow[] {
  const groups = new Map<string, MomentApi[]>();
  moments.forEach((m) => {
    const key = m.createdAt.slice(0, 10);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  });

  const rows: GridRow[] = [];
  Array.from(groups.entries()).forEach(([dateKey, items]) => {
    rows.push({ type: 'header', key: `h-${dateKey}`, label: formatDateHeader(items[0].createdAt) });
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2);
      rows.push({ type: 'tiles', key: `t-${dateKey}-${i}`, items: pair });
    }
  });
  return rows;
}

/* ─── Collection tile (Google-Photos-style) ─────────────────── */
function CollectionTile({
  moment,
  color,
  onPress,
}: {
  moment: MomentApi;
  color: string;
  onPress: () => void;
}) {
  const count = moment.photoUrls.length;
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={{ width: TILE_W }}>
      <View style={{ width: TILE_W, height: TILE_H }}>
        {count > 1 && (
          <>
            <View
              style={[
                gt.peekLayer,
                { width: TILE_W - 12, height: TILE_H - 12, top: 10, left: 6, backgroundColor: color + '35' },
              ]}
            />
            <View
              style={[
                gt.peekLayer,
                { width: TILE_W - 6, height: TILE_H - 6, top: 5, left: 3, backgroundColor: color + '55' },
              ]}
            />
          </>
        )}
        <View style={{ width: TILE_W, height: TILE_H, borderRadius: 14, overflow: 'hidden' }}>
          <Image
            source={{ uri: moment.photoUrls[0] }}
            style={StyleSheet.absoluteFill as any}
            resizeMode="cover"
          />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={gt.grad} />
          {count > 1 && (
            <View style={gt.countBadge}>
              <Ionicons name="images" size={11} color="white" />
              <Text style={gt.countTxt}>{count}</Text>
            </View>
          )}
          <View style={gt.labelWrap}>
            <Text style={gt.title} numberOfLines={1}>
              {moment.title}
            </Text>
            <Text style={gt.sub} numberOfLines={1}>
              {(moment.classLabel ?? 'School')} · {timeAgo(moment.createdAt)}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/* ─── Post header (Instagram-style, inside detail view) ──────── */
function PostHeader({
  moment,
  color,
  isOwner,
  onEdit,
  onDelete,
  palette,
}: {
  moment: MomentApi;
  color: string;
  isOwner: boolean;
  onEdit: () => void;
  onDelete: () => void;
  palette: any;
}) {
  const initial = (moment.teacher.name || '?').trim().charAt(0).toUpperCase();
  return (
    <View style={ph.row}>
      {moment.teacher.avatar ? (
        <Image source={{ uri: moment.teacher.avatar }} style={ph.avatar} resizeMode="cover" />
      ) : (
        <View style={[ph.avatar, ph.avatarFallback, { backgroundColor: color + '22' }]}>
          <Text style={[ph.avatarInitial, { color }]}>{initial}</Text>
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[ph.teacherName, { color: palette.text }]} numberOfLines={1}>
            {moment.teacher.name}
          </Text>
          <View style={ph.dot} />
          <Text style={[ph.time, { color: palette.textMuted }]}>{timeAgo(moment.createdAt)}</Text>
        </View>
        <View style={[ph.classPill, { backgroundColor: color + '18', alignSelf: 'flex-start' }]}>
          <View style={[ph.classDot, { backgroundColor: color }]} />
          <Text style={[ph.classTxt, { color }]} numberOfLines={1}>
            {moment.classLabel ?? 'School'}
          </Text>
        </View>
      </View>
      {isOwner && (
        <TouchableOpacity
          hitSlop={10}
          style={ph.moreBtn}
          onPress={() =>
            Alert.alert(moment.title, undefined, [
              { text: 'Edit', onPress: onEdit },
              { text: 'Delete', style: 'destructive', onPress: onDelete },
              { text: 'Cancel', style: 'cancel' },
            ])
          }>
          <Ionicons name="ellipsis-horizontal" size={18} color={palette.textMuted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

/* ─── Post media (carousel + double-tap-to-like + tap-to-immerse) ── */
function PostMedia({
  photoUrls,
  liked,
  onLike,
  onOpenViewer,
}: {
  photoUrls: string[];
  liked: boolean;
  onLike: () => void;
  onOpenViewer: (index: number) => void;
}) {
  const [page, setPage] = useState(0);
  const lastTap = useRef(0);
  const tapTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartAnim = useRef(new Animated.Value(0)).current;

  const burst = () => {
    heartAnim.setValue(0);
    Animated.sequence([
      Animated.spring(heartAnim, { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.timing(heartAnim, { toValue: 0, duration: 260, delay: 220, useNativeDriver: true }),
    ]).start();
  };

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      if (tapTimeout.current) {
        clearTimeout(tapTimeout.current);
        tapTimeout.current = null;
      }
      if (!liked) onLike();
      burst();
      lastTap.current = 0;
    } else {
      lastTap.current = now;
      tapTimeout.current = setTimeout(() => onOpenViewer(page), 280);
    }
  };

  return (
    <View style={{ width: SW, height: MEDIA_H, backgroundColor: '#111' }}>
      <FlatList
        data={photoUrls}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(uri, i) => `${uri}-${i}`}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / SW))}
        renderItem={({ item }) => (
          <Pressable onPress={handlePress} style={{ width: SW, height: MEDIA_H }}>
            <Image source={{ uri: item }} style={{ width: SW, height: MEDIA_H }} resizeMode="cover" />
          </Pressable>
        )}
      />

      {photoUrls.length > 1 && (
        <View style={pm.dotsRow}>
          {photoUrls.map((_, i) => (
            <View key={i} style={[pm.dot, i === page && pm.dotActive]} />
          ))}
        </View>
      )}

      <Animated.View
        pointerEvents="none"
        style={[
          pm.heartBurst,
          {
            opacity: heartAnim,
            transform: [
              { scale: heartAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.3] }) },
            ],
          },
        ]}>
        <Ionicons name="heart" size={92} color="rgba(255,255,255,0.92)" />
      </Animated.View>
    </View>
  );
}

/* ─── SCREEN ────────────────────────────────────────────────── */
export default function MomentsScreen() {
  const router = useRouter();
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const user = session?.user;

  const [moments, setMoments] = useState<MomentApi[]>([]);
  const [filters, setFilters] = useState<ClassFilter[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedMoments, setLikedMoments] = useState<Map<string, boolean>>(new Map());

  // Detail view: opened from a grid tile. `detailMode` switches the SAME
  // modal between the post layout, the immersive full-bleed viewer, and the
  // inline edit form — deliberately never stacking a second <Modal>, since
  // two simultaneous top-level Modals are a known freeze source on Android.
  const [detailMoment, setDetailMoment] = useState<MomentApi | null>(null);
  const [detailMode, setDetailMode] = useState<'post' | 'immersive' | 'editing'>('post');
  const [immersiveIndex, setImmersiveIndex] = useState(0);

  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const viewerListRef = useRef<FlatList<string>>(null);

  const bg = palette.background;
  const txt = palette.text;
  const sub = palette.textMuted;

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await momentsService.getMoments();
      const data: MomentApi[] = res.data ?? [];
      setMoments(data);
      setFilters(buildFilters(data));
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
    if (detailMode === 'immersive' && viewerListRef.current) {
      viewerListRef.current.scrollToIndex({ index: immersiveIndex, animated: false });
    }
  }, [detailMode]);

  const handleLike = async (momentId: string) => {
    const current = likedMoments.get(momentId) ?? false;
    setLikedMoments((prev) => new Map(prev).set(momentId, !current));
    setMoments((prev) =>
      prev.map((m) =>
        m.id === momentId ? { ...m, likeCount: m.likeCount + (current ? -1 : 1) } : m,
      ),
    );
    setDetailMoment((prev) =>
      prev && prev.id === momentId
        ? { ...prev, likeCount: prev.likeCount + (current ? -1 : 1) }
        : prev,
    );
    try {
      await momentsService.toggleLike(momentId);
    } catch {
      setLikedMoments((prev) => new Map(prev).set(momentId, current));
      setMoments((prev) =>
        prev.map((m) =>
          m.id === momentId ? { ...m, likeCount: m.likeCount + (current ? 1 : -1) } : m,
        ),
      );
    }
  };

  const openDetail = (moment: MomentApi) => {
    setDetailMoment(moment);
    setDetailMode('post');
    setImmersiveIndex(0);
  };

  const closeDetail = () => setDetailMoment(null);

  const filteredMoments =
    activeFilter === 'All' ? moments : moments.filter((m) => classKey(m) === activeFilter);

  const gridRows = useMemo(() => buildGridRows(filteredMoments), [filteredMoments]);

  const colorFor = (m: MomentApi) => {
    const key = classKey(m);
    const f = filters.find((flt) => flt.key === key);
    return f?.color ?? CLASS_COLORS[0];
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[s.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.iconBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={txt} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: txt }]}>Moments</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Class filter pills */}
      {filters.length > 1 && (
        <View style={[s.filterWrap, { borderBottomColor: palette.border }]}>
          <FlatList
            horizontal
            data={[{ key: 'All', label: 'All', color: '#005EC4' } as ClassFilter, ...filters]}
            keyExtractor={(f) => f.key}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
            renderItem={({ item }) => {
              const active = activeFilter === item.key;
              return (
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => setActiveFilter(item.key)}
                  style={[
                    s.filterChip,
                    {
                      backgroundColor: active
                        ? item.color
                        : isDark
                          ? 'rgba(255,255,255,0.07)'
                          : 'rgba(0,0,0,0.05)',
                    },
                  ]}>
                  <Text style={[s.filterChipTxt, { color: active ? 'white' : sub }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : filteredMoments.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', paddingTop: 80, gap: 12 }}>
          <View style={[s.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
            <Ionicons name="images-outline" size={30} color={sub} />
          </View>
          <Text style={[s.emptyTitle, { color: txt }]}>No moments yet</Text>
          <Text style={[s.emptySub, { color: sub }]}>
            Teachers will post class photos and activities here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={gridRows}
          keyExtractor={(row) => row.key}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#005EC4" />
          }
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return <Text style={[s.dateHeader, { color: txt }]}>{item.label}</Text>;
            }
            return (
              <View style={{ flexDirection: 'row', gap: GRID_GAP, marginBottom: GRID_GAP }}>
                {item.items.map((m) => (
                  <CollectionTile key={m.id} moment={m} color={colorFor(m)} onPress={() => openDetail(m)} />
                ))}
                {item.items.length === 1 && <View style={{ width: TILE_W }} />}
              </View>
            );
          }}
        />
      )}

      {/* Detail view: post / immersive viewer / edit — one Modal, three modes */}
      <Modal
        visible={!!detailMoment}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeDetail}>
        {detailMoment && detailMode === 'immersive' && (
          <>
            <StatusBar barStyle="light-content" />
            <View style={s.modalBg}>
              <TouchableOpacity style={s.modalClose} onPress={() => setDetailMode('post')}>
                <Ionicons name="chevron-down" size={22} color="white" />
              </TouchableOpacity>

              {detailMoment.photoUrls.length > 1 && (
                <View style={s.modalCounter}>
                  <Text style={s.modalCounterTxt}>
                    {immersiveIndex + 1} / {detailMoment.photoUrls.length}
                  </Text>
                </View>
              )}

              <FlatList
                ref={viewerListRef}
                data={detailMoment.photoUrls}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(uri, i) => `${uri}-${i}`}
                initialScrollIndex={immersiveIndex}
                getItemLayout={(_, index) => ({ length: SW, offset: SW * index, index })}
                onMomentumScrollEnd={(e) => {
                  setImmersiveIndex(Math.round(e.nativeEvent.contentOffset.x / SW));
                }}
                renderItem={({ item }) => (
                  <View style={{ width: SW, flex: 1, justifyContent: 'center' }}>
                    <Image source={{ uri: item }} style={s.previewImg} resizeMode="contain" />
                  </View>
                )}
                style={StyleSheet.absoluteFill}
              />

              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.82)']}
                style={s.previewBar}
                pointerEvents="box-none">
                <View style={s.previewBarLeft}>
                  <View style={s.previewAlbumRow}>
                    <View style={[s.previewAlbumDot, { backgroundColor: colorFor(detailMoment) }]} />
                    <Text style={s.previewAlbumName}>{detailMoment.classLabel ?? 'School'}</Text>
                  </View>
                  <Text style={s.previewTitle}>{detailMoment.title}</Text>
                  {!!detailMoment.caption && (
                    <Text style={s.previewCaption}>{detailMoment.caption}</Text>
                  )}
                  <View style={s.previewMetaRow}>
                    <Ionicons name="time-outline" size={11} color="rgba(255,255,255,0.5)" />
                    <Text style={s.previewTime}> {timeAgo(detailMoment.createdAt)}</Text>
                    <View style={s.previewTag}>
                      <Text style={s.previewTagTxt}>{detailMoment.teacher.name}</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity style={s.previewLikeBtn} onPress={() => handleLike(detailMoment.id)}>
                  <Ionicons
                    name={likedMoments.get(detailMoment.id) ? 'heart' : 'heart-outline'}
                    size={24}
                    color={likedMoments.get(detailMoment.id) ? '#EF4444' : 'white'}
                  />
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </>
        )}

        {detailMoment && detailMode === 'editing' && (
          <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            <View style={[s.detailTopBar, { borderBottomColor: palette.border }]}>
              <TouchableOpacity onPress={() => setDetailMode('post')} hitSlop={10}>
                <Text style={[s.editCancelTxt, { color: sub }]}>Cancel</Text>
              </TouchableOpacity>
              <Text style={[s.editSheetTitle, { color: txt }]}>Edit Moment</Text>
              <View style={{ width: 50 }} />
            </View>
            <View style={{ padding: 20 }}>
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

              <TouchableOpacity
                style={[s.editBtn, { backgroundColor: '#005EC4', opacity: editSaving ? 0.6 : 1 }]}
                disabled={editSaving || !editTitle.trim()}
                onPress={async () => {
                  if (!detailMoment) return;
                  setEditSaving(true);
                  try {
                    const updated = await momentsService.updateMoment(detailMoment.id, {
                      title: editTitle.trim(),
                      caption: editCaption.trim() || undefined,
                    });
                    setDetailMoment(updated.data ?? detailMoment);
                    await load(false);
                    setDetailMode('post');
                  } catch {
                    Alert.alert('Error', 'Failed to save changes.');
                  } finally {
                    setEditSaving(false);
                  }
                }}>
                <Text style={[s.editBtnTxt, { color: 'white' }]}>
                  {editSaving ? 'Saving…' : 'Save changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        )}

        {detailMoment && detailMode === 'post' && (
          <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            <View style={[s.detailTopBar, { borderBottomColor: palette.border }]}>
              <TouchableOpacity onPress={closeDetail} hitSlop={10}>
                <Ionicons name="close" size={22} color={txt} />
              </TouchableOpacity>
              <Text style={[s.detailTopTitle, { color: txt }]} numberOfLines={1}>
                {detailMoment.title}
              </Text>
              <View style={{ width: 22 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(() => {
                const isOwner =
                  user?.id === detailMoment.teacherId ||
                  user?.role === 'ADMIN' ||
                  user?.role === 'SUPER_ADMIN';
                const liked = likedMoments.get(detailMoment.id) ?? false;
                const caption = detailMoment.caption ?? '';
                return (
                  <PostBody
                    moment={detailMoment}
                    color={colorFor(detailMoment)}
                    liked={liked}
                    isOwner={isOwner}
                    caption={caption}
                    palette={palette}
                    onLike={() => handleLike(detailMoment.id)}
                    onOpenViewer={(index) => {
                      setImmersiveIndex(index);
                      setDetailMode('immersive');
                    }}
                    onEdit={() => {
                      setEditTitle(detailMoment.title);
                      setEditCaption(detailMoment.caption ?? '');
                      setDetailMode('editing');
                    }}
                    onDelete={() => {
                      Alert.alert('Delete Moment', 'Delete this moment? This cannot be undone.', [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await momentsService.deleteMoment(detailMoment.id);
                              closeDetail();
                              load(false);
                            } catch {
                              Alert.alert('Error', 'Could not delete moment.');
                            }
                          },
                        },
                      ]);
                    }}
                  />
                );
              })()}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

/* ─── Post body (header + media + caption/like, shown inside detail) ── */
function PostBody({
  moment,
  color,
  liked,
  isOwner,
  caption,
  palette,
  onLike,
  onOpenViewer,
  onEdit,
  onDelete,
}: {
  moment: MomentApi;
  color: string;
  liked: boolean;
  isOwner: boolean;
  caption: string;
  palette: any;
  onLike: () => void;
  onOpenViewer: (index: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View>
      <PostHeader moment={moment} color={color} isOwner={isOwner} onEdit={onEdit} onDelete={onDelete} palette={palette} />
      <PostMedia photoUrls={moment.photoUrls} liked={liked} onLike={onLike} onOpenViewer={onOpenViewer} />

      <View style={pc.actionsRow}>
        <TouchableOpacity hitSlop={8} onPress={onLike}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={26} color={liked ? '#EF4444' : palette.text} />
        </TouchableOpacity>
      </View>

      <View style={pc.body}>
        <Text style={[pc.likeCount, { color: palette.text }]}>
          {moment.likeCount} {moment.likeCount === 1 ? 'like' : 'likes'}
        </Text>
        {!!caption && (
          <Text style={[pc.caption, { color: palette.textMuted }]}>{caption}</Text>
        )}
      </View>
    </View>
  );
}

/* ─── Styles ────────────────────────────────────────────────── */
const gt = StyleSheet.create({
  peekLayer: { position: 'absolute', borderRadius: 14 },
  grad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '55%', borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  countBadge: {
    position: 'absolute', top: 8, right: 8,
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3,
  },
  countTxt: { color: 'white', fontSize: 10, fontFamily: 'NunitoBold' },
  labelWrap: { position: 'absolute', bottom: 8, left: 10, right: 10 },
  title: { color: 'white', fontSize: 13, fontFamily: 'NunitoBold' },
  sub: { color: 'rgba(255,255,255,0.7)', fontSize: 10, marginTop: 1 },
});

const ph = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 14, fontFamily: 'NunitoBold' },
  teacherName: { fontSize: 13, fontFamily: 'NunitoBold' },
  dot: { width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: '#94A3B8' },
  time: { fontSize: 11, fontFamily: 'Nunito' },
  classPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 3,
  },
  classDot: { width: 5, height: 5, borderRadius: 2.5 },
  classTxt: { fontSize: 10, fontFamily: 'NunitoBold' },
  moreBtn: { padding: 4 },
});

const pm = StyleSheet.create({
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: 'white', width: 14 },
  heartBurst: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const pc = StyleSheet.create({
  actionsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10 },
  body: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 20, gap: 2 },
  likeCount: { fontSize: 13, fontFamily: 'NunitoBold', marginBottom: 4 },
  caption: { fontSize: 14, lineHeight: 20, fontFamily: 'Nunito' },
});

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filterWrap: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  filterChip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  filterChipTxt: { fontSize: 12, fontFamily: 'NunitoBold' },
  dateHeader: { fontSize: 15, fontFamily: 'Cabinet-Bold', marginTop: 20, marginBottom: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19 },

  detailTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  detailTopTitle: { flex: 1, textAlign: 'center', fontSize: 15, fontFamily: 'NunitoBold', marginHorizontal: 10 },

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

  // Edit form
  editCancelTxt: { fontFamily: 'Nunito', fontSize: 14, width: 50 },
  editSheetTitle: { fontFamily: 'Cabinet-Bold', fontSize: 16 },
  editFieldLabel: { fontFamily: 'NunitoSemiBold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  editInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'Nunito', fontSize: 14, marginBottom: 16 },
  editInputMulti: { height: 80, textAlignVertical: 'top' },
  editBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  editBtnTxt: { fontFamily: 'NunitoBold', fontSize: 14 },
});
