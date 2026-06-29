import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';

const { width: SW } = Dimensions.get('window');
const ALBUM_W = (SW - 48) / 2;
const GAP = 2;
const THUMB = (SW - GAP * 2) / 3;

/* ─── DATA ─────────────────────────────────────────────────── */
type Moment = {
  id: string;
  uri: string;
  caption: string;
  date: string;
  tag: string;
};

type Album = {
  id: string;
  label: string;
  icon: any;
  color: string;
  cover: string;
  moments: Moment[];
};

const ALBUMS: Album[] = [
  {
    id: 'classroom',
    label: 'Classroom',
    icon: 'school-outline',
    color: '#4285F4',
    cover: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&q=80',
    moments: [
      {
        id: 'c01',
        uri: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&q=80',
        caption: 'Science lab experiments — students explored chemical reactions 🔬',
        date: 'Today, 10:30 AM',
        tag: 'Grade 4',
      },
      {
        id: 'c02',
        uri: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&q=80',
        caption: 'Group reading session in full swing 📖',
        date: 'Today, 9:00 AM',
        tag: 'Grade 4',
      },
      {
        id: 'c03',
        uri: 'https://images.unsplash.com/photo-1628595351029-c2bf17511435?w=800&q=80',
        caption: 'Biology lesson — life cycles of plants 🌿',
        date: 'Yesterday',
        tag: 'Grade 5',
      },
      {
        id: 'c04',
        uri: 'https://images.unsplash.com/photo-1529390079861-591de354fafe?w=800&q=80',
        caption: 'Collaborative group project presentation 💡',
        date: 'Yesterday',
        tag: 'Grade 4',
      },
      {
        id: 'c05',
        uri: 'https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?w=800&q=80',
        caption: 'Math problem-solving competition 🧮',
        date: '2 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'c06',
        uri: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&q=80',
        caption: 'Creative writing workshop ✍️',
        date: '2 days ago',
        tag: 'Grade 5',
      },
      {
        id: 'c07',
        uri: 'https://images.unsplash.com/photo-1545987796-200677ee1011?w=800&q=80',
        caption: 'Hands-on technology class 💻',
        date: '3 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'c08',
        uri: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=800&q=80',
        caption: 'Silent reading hour 📚',
        date: '4 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'c09',
        uri: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&q=80',
        caption: 'Geography class — maps of Africa 🗺️',
        date: '5 days ago',
        tag: 'Grade 5',
      },
    ],
  },
  {
    id: 'sports',
    label: 'Sports & PE',
    icon: 'football-outline',
    color: '#34A853',
    cover: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80',
    moments: [
      {
        id: 's01',
        uri: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80',
        caption: 'Sports Day warm-up 🏃‍♂️',
        date: 'Today, 2:00 PM',
        tag: 'All Grades',
      },
      {
        id: 's02',
        uri: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?w=800&q=80',
        caption: 'Junior football practice ⚽',
        date: 'Yesterday',
        tag: 'Grade 5',
      },
      {
        id: 's03',
        uri: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&q=80',
        caption: 'Athletics trials 🏅',
        date: '2 days ago',
        tag: 'Grade 4',
      },
      {
        id: 's04',
        uri: 'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=800&q=80',
        caption: 'Swimming gala 🏊',
        date: '3 days ago',
        tag: 'Grade 4',
      },
      {
        id: 's05',
        uri: 'https://images.unsplash.com/photo-1540747913346-19212a4e2d88?w=800&q=80',
        caption: 'Basketball tournament 🏀',
        date: '5 days ago',
        tag: 'Grade 5',
      },
      {
        id: 's06',
        uri: 'https://images.unsplash.com/photo-1547347298-4074fc3086f0?w=800&q=80',
        caption: 'PE class — balance drills 🤸',
        date: '6 days ago',
        tag: 'Grade 4',
      },
    ],
  },
  {
    id: 'arts',
    label: 'Arts & Culture',
    icon: 'color-palette-outline',
    color: '#FBBC04',
    cover: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&q=80',
    moments: [
      {
        id: 'a01',
        uri: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&q=80',
        caption: 'Art showcase 🎨',
        date: 'Yesterday',
        tag: 'Grade 4',
      },
      {
        id: 'a02',
        uri: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?w=800&q=80',
        caption: 'School choir rehearsal 🎶',
        date: '2 days ago',
        tag: 'Grade 5',
      },
      {
        id: 'a03',
        uri: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=800&q=80',
        caption: 'Music theory class 🎵',
        date: '3 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'a04',
        uri: 'https://images.unsplash.com/photo-1499781350541-7783f6c6a0c8?w=800&q=80',
        caption: 'Drama club rehearsal 🎭',
        date: '4 days ago',
        tag: 'Grade 5',
      },
      {
        id: 'a05',
        uri: 'https://images.unsplash.com/photo-1596464716127-f2a82984de30?w=800&q=80',
        caption: 'Pottery workshop 🏺',
        date: '5 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'a06',
        uri: 'https://images.unsplash.com/photo-1520962880247-cfaf541c8724?w=800&q=80',
        caption: 'Batik & textile art 🧵',
        date: '6 days ago',
        tag: 'Grade 4',
      },
    ],
  },
  {
    id: 'events',
    label: 'School Events',
    icon: 'ribbon-outline',
    color: '#EA4335',
    cover: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=800&q=80',
    moments: [
      {
        id: 'e01',
        uri: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=800&q=80',
        caption: 'End of term awards 🏆',
        date: '2 days ago',
        tag: 'All Grades',
      },
      {
        id: 'e02',
        uri: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80',
        caption: 'Science fair 🚀',
        date: '3 days ago',
        tag: 'Grade 5',
      },
      {
        id: 'e03',
        uri: 'https://images.unsplash.com/photo-1466781862394-b3b68aea3c48?w=800&q=80',
        caption: 'Outdoor education day 🌳',
        date: '5 days ago',
        tag: 'Grade 4',
      },
      {
        id: 'e04',
        uri: 'https://images.unsplash.com/photo-1492538368677-f6e0afe31dab?w=800&q=80',
        caption: 'International Day 🌍',
        date: '1 week ago',
        tag: 'All Grades',
      },
      {
        id: 'e05',
        uri: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=800&q=80',
        caption: 'Graduation ceremony 🎓',
        date: '1 week ago',
        tag: 'Grade 6',
      },
      {
        id: 'e06',
        uri: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&q=80',
        caption: 'Parent-Teacher conference ☕',
        date: '2 weeks ago',
        tag: 'All Grades',
      },
      {
        id: 'e07',
        uri: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?w=800&q=80',
        caption: 'Annual school picnic 🧺',
        date: '2 weeks ago',
        tag: 'All Grades',
      },
    ],
  },
  {
    id: 'trips',
    label: 'Field Trips',
    icon: 'bus-outline',
    color: '#9C27B0',
    cover: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&q=80',
    moments: [
      {
        id: 't01',
        uri: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&q=80',
        caption: 'Museum visit 🏛️',
        date: '3 days ago',
        tag: 'Grade 4',
      },
      {
        id: 't02',
        uri: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=800&q=80',
        caption: 'Nature walk at Nyungwe Forest 🌲',
        date: '1 week ago',
        tag: 'Grade 5',
      },
      {
        id: 't03',
        uri: 'https://images.unsplash.com/photo-1504701954957-2010ec3bcec1?w=800&q=80',
        caption: 'Community service 🤝',
        date: '2 weeks ago',
        tag: 'Grade 5',
      },
    ],
  },
  {
    id: 'library',
    label: 'Library',
    icon: 'library-outline',
    color: '#FF6D00',
    cover: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&q=80',
    moments: [
      {
        id: 'l01',
        uri: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&q=80',
        caption: 'Reading hour 📚',
        date: 'Yesterday',
        tag: 'Grade 4',
      },
      {
        id: 'l02',
        uri: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=800&q=80',
        caption: 'Book club this week 📕',
        date: '3 days ago',
        tag: 'Grade 5',
      },
      {
        id: 'l03',
        uri: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=800&q=80',
        caption: 'Research projects 🔍',
        date: '5 days ago',
        tag: 'Grade 4',
      },
    ],
  },
];

function groupByDate(moments: Moment[]): { date: string; items: Moment[] }[] {
  const map = new Map<string, Moment[]>();
  for (const m of moments) {
    if (!map.has(m.date)) map.set(m.date, []);
    map.get(m.date)!.push(m);
  }
  return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
}

/* ─── SCREEN ────────────────────────────────────────────────── */
export default function MomentsScreen() {
  const router = useRouter();
  const { palette, isDark } = useTheme();

  const [openAlbum, setOpenAlbum] = useState<Album | null>(null);
  const [preview, setPreview] = useState<Moment | null>(null);
  const [previewAlbum, setPreviewAlbum] = useState<Album | null>(null);
  const [likedIds, setLikedIds] = useState(new Set<string>());

  const bg = palette.background;
  const txt = palette.text;
  const sub = palette.textMuted;
  const softCard = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';

  const toggleLike = (id: string) =>
    setLikedIds((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const openPreview = (moment: Moment, album: Album) => {
    setPreview(moment);
    setPreviewAlbum(album);
  };

  const totalPhotos = ALBUMS.reduce((s, a) => s + a.moments.length, 0);
  const recentMoments = ALBUMS.flatMap((a) => a.moments.map((m) => ({ ...m, album: a }))).slice(
    0,
    12
  );

  /* ── Home view ── */
  const renderHome = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
      {/* Recent photos — stories-style horizontal scroll */}
      <View style={{ marginTop: 24 }}>
        <View style={hm.sectionRow}>
          <Text style={[hm.sectionLabel, { color: txt }]}>Recent</Text>
          <Text style={[hm.sectionSub, { color: sub }]}>Latest activity</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 4 }}>
          {recentMoments.map((item: any) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => openPreview(item, item.album)}>
              <View style={hm.recentCard}>
                <Image
                  source={{ uri: item.uri }}
                  style={StyleSheet.absoluteFill as any}
                  resizeMode="cover"
                />
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.72)']}
                  style={hm.recentGrad}
                />
                {/* Album color dot */}
                <View style={[hm.recentDot, { backgroundColor: item.album.color }]} />
                <View style={hm.recentMeta}>
                  <Text style={hm.recentAlbum} numberOfLines={1}>
                    {item.album.label}
                  </Text>
                  <Text style={hm.recentDate} numberOfLines={1}>
                    {item.date}
                  </Text>
                </View>
                {/* Like */}
                <TouchableOpacity
                  style={hm.recentLike}
                  onPress={(e) => {
                    e.stopPropagation();
                    toggleLike(item.id);
                  }}>
                  <Ionicons
                    name={likedIds.has(item.id) ? 'heart' : 'heart-outline'}
                    size={14}
                    color={likedIds.has(item.id) ? '#EF4444' : 'white'}
                  />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Albums grid */}
      <View style={{ marginTop: 28 }}>
        <View style={hm.sectionRow}>
          <Text style={[hm.sectionLabel, { color: txt }]}>Albums</Text>
          <Text style={[hm.sectionSub, { color: sub }]}>{ALBUMS.length} collections</Text>
        </View>
        <View style={hm.albumsGrid}>
          {ALBUMS.map((album) => (
            <TouchableOpacity
              key={album.id}
              activeOpacity={0.86}
              style={hm.albumTile}
              onPress={() => setOpenAlbum(album)}>
              {/* Cover with 2×2 collage */}
              <View style={hm.albumCover}>
                <View style={hm.albumCollage}>
                  {album.moments.slice(0, 4).map((m, i) => (
                    <Image key={i} source={{ uri: m.uri }} style={hm.albumCell} />
                  ))}
                </View>
                {/* Gradient overlay at bottom */}
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.65)']}
                  style={StyleSheet.absoluteFill as any}
                />
                {/* Label inside image */}
                <View style={hm.albumLabelRow}>
                  <View style={[hm.albumIconBadge, { backgroundColor: album.color }]}>
                    <Ionicons name={album.icon} size={11} color="white" />
                  </View>
                  <Text style={hm.albumLabelTxt} numberOfLines={1}>
                    {album.label}
                  </Text>
                </View>
                <Text style={hm.albumCountTxt}>{album.moments.length} photos</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );

  /* ── Album detail ── */
  const renderDetail = () => {
    if (!openAlbum) return null;
    const groups = groupByDate(openAlbum.moments);
    const LARGE = THUMB * 1.5 + GAP * 0.5;

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero */}
        <View style={det.heroWrap}>
          <Image source={{ uri: openAlbum.cover }} style={det.heroImg} />
          <LinearGradient
            colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.55)']}
            style={StyleSheet.absoluteFill as any}
          />
          <View style={det.heroContent}>
            <View style={[det.heroBadge, { backgroundColor: openAlbum.color }]}>
              <Ionicons name={openAlbum.icon} size={13} color="white" />
              <Text style={det.heroBadgeTxt}>{openAlbum.label}</Text>
            </View>
            <Text style={det.heroCount}>{openAlbum.moments.length} photos</Text>
          </View>
        </View>

        {/* Date groups */}
        {groups.map((group) => (
          <View key={group.date} style={det.group}>
            <View style={det.dateLabelRow}>
              <View style={[det.dateDot, { backgroundColor: openAlbum.color }]} />
              <Text style={[det.dateLabel, { color: sub }]}>{group.date}</Text>
            </View>
            <PhotoGrid
              moments={group.items}
              onPress={(m: Moment) => openPreview(m, openAlbum)}
              likedIds={likedIds}
              onLike={toggleLike}
              large={LARGE}
            />
          </View>
        ))}
      </ScrollView>
    );
  };

  /* ── Preview modal ── */
  const allInAlbum = previewAlbum?.moments ?? [];
  const previewIdx = allInAlbum.findIndex((m) => m.id === preview?.id);
  const goNext = () => {
    if (previewIdx < allInAlbum.length - 1) setPreview(allInAlbum[previewIdx + 1]);
  };
  const goPrev = () => {
    if (previewIdx > 0) setPreview(allInAlbum[previewIdx - 1]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[s.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          style={[s.iconBtn]}
          onPress={() => (openAlbum ? setOpenAlbum(null) : router.back())}>
          <Ionicons name="arrow-back" size={18} color={txt} />
        </TouchableOpacity>

        <Text style={[s.headerTitle, { color: txt }]}>
          {openAlbum ? openAlbum.label : 'Moments'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {openAlbum ? renderDetail() : renderHome()}

      {/* Preview Modal */}
      <Modal visible={!!preview} animationType="fade" statusBarTranslucent>
        <StatusBar barStyle="light-content" />
        <View style={s.modalBg}>
          {preview && previewAlbum && (
            <>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreview(null)} />

              <TouchableOpacity style={s.modalClose} onPress={() => setPreview(null)}>
                <Ionicons name="close" size={20} color="white" />
              </TouchableOpacity>

              <View style={s.modalCounter}>
                <Text style={s.modalCounterTxt}>
                  {previewIdx + 1} / {allInAlbum.length}
                </Text>
              </View>

              <Image source={{ uri: preview.uri }} style={s.previewImg} resizeMode="contain" />

              {previewIdx > 0 && (
                <TouchableOpacity style={[s.navBtn, s.navLeft]} onPress={goPrev}>
                  <Ionicons name="chevron-back" size={20} color="white" />
                </TouchableOpacity>
              )}
              {previewIdx < allInAlbum.length - 1 && (
                <TouchableOpacity style={[s.navBtn, s.navRight]} onPress={goNext}>
                  <Ionicons name="chevron-forward" size={20} color="white" />
                </TouchableOpacity>
              )}

              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.82)']} style={s.previewBar}>
                <View style={s.previewBarLeft}>
                  <View style={s.previewAlbumRow}>
                    <View style={[s.previewAlbumDot, { backgroundColor: previewAlbum.color }]} />
                    <Text style={s.previewAlbumName}>{previewAlbum.label}</Text>
                  </View>
                  <Text style={s.previewCaption}>{preview.caption}</Text>
                  <View style={s.previewMetaRow}>
                    <Ionicons name="time-outline" size={11} color="rgba(255,255,255,0.5)" />
                    <Text style={s.previewTime}> {preview.date}</Text>
                    <View style={s.previewTag}>
                      <Text style={s.previewTagTxt}>{preview.tag}</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity style={s.previewLikeBtn} onPress={() => toggleLike(preview.id)}>
                  <Ionicons
                    name={likedIds.has(preview.id) ? 'heart' : 'heart-outline'}
                    size={24}
                    color={likedIds.has(preview.id) ? '#EF4444' : 'white'}
                  />
                </TouchableOpacity>
              </LinearGradient>
            </>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ─── PHOTO GRID (masonry) ──────────────────────────────────── */
function PhotoGrid({ moments, onPress, likedIds, onLike, large }: any) {
  const rows: any[] = [];
  let i = 0;
  while (i < moments.length) {
    const rem = moments.length - i;
    if (rem === 1) {
      rows.push({ type: 'single', items: moments.slice(i, i + 1) });
      i += 1;
    } else if (rem === 2) {
      rows.push({ type: 'double', items: moments.slice(i, i + 2) });
      i += 2;
    } else {
      const ri = rows.length;
      if (ri % 3 === 0) rows.push({ type: 'trio-left', items: moments.slice(i, i + 3) });
      else if (ri % 3 === 1) rows.push({ type: 'equal', items: moments.slice(i, i + 3) });
      else rows.push({ type: 'trio-right', items: moments.slice(i, i + 3) });
      i += 3;
    }
  }

  const SMALL = (large - GAP) / 2;
  const EQ = THUMB;

  return (
    <View style={{ gap: GAP }}>
      {rows.map((row, ri) => {
        if (row.type === 'single') {
          const m = row.items[0];
          return (
            <Cell
              key={ri}
              moment={m}
              width={SW}
              height={240}
              onPress={() => onPress(m)}
              likedIds={likedIds}
              onLike={onLike}
              rounded={false}
            />
          );
        }
        if (row.type === 'double') {
          const w = (SW - GAP) / 2;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              {row.items.map((m: Moment) => (
                <Cell
                  key={m.id}
                  moment={m}
                  width={w}
                  height={180}
                  onPress={() => onPress(m)}
                  likedIds={likedIds}
                  onLike={onLike}
                />
              ))}
            </View>
          );
        }
        if (row.type === 'trio-left') {
          const [main, b, c] = row.items;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              <Cell
                moment={main}
                width={large}
                height={large}
                onPress={() => onPress(main)}
                likedIds={likedIds}
                onLike={onLike}
              />
              <View style={{ flex: 1, gap: GAP }}>
                <Cell
                  moment={b}
                  width={THUMB}
                  height={SMALL}
                  onPress={() => onPress(b)}
                  likedIds={likedIds}
                  onLike={onLike}
                />
                <Cell
                  moment={c}
                  width={THUMB}
                  height={SMALL}
                  onPress={() => onPress(c)}
                  likedIds={likedIds}
                  onLike={onLike}
                />
              </View>
            </View>
          );
        }
        if (row.type === 'trio-right') {
          const [a, b, main] = row.items;
          return (
            <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
              <View style={{ flex: 1, gap: GAP }}>
                <Cell
                  moment={a}
                  width={THUMB}
                  height={SMALL}
                  onPress={() => onPress(a)}
                  likedIds={likedIds}
                  onLike={onLike}
                />
                <Cell
                  moment={b}
                  width={THUMB}
                  height={SMALL}
                  onPress={() => onPress(b)}
                  likedIds={likedIds}
                  onLike={onLike}
                />
              </View>
              <Cell
                moment={main}
                width={large}
                height={large}
                onPress={() => onPress(main)}
                likedIds={likedIds}
                onLike={onLike}
              />
            </View>
          );
        }
        return (
          <View key={ri} style={{ flexDirection: 'row', gap: GAP }}>
            {row.items.map((m: Moment) => (
              <Cell
                key={m.id}
                moment={m}
                width={EQ}
                height={EQ}
                onPress={() => onPress(m)}
                likedIds={likedIds}
                onLike={onLike}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

function Cell({ moment, width, height, onPress, likedIds, onLike, rounded = true }: any) {
  const liked = likedIds.has(moment.id);
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        width,
        height,
        borderRadius: rounded ? 3 : 0,
        overflow: 'hidden',
        backgroundColor: '#1a1a1a',
      }}>
      <Image
        source={{ uri: moment.uri }}
        style={StyleSheet.absoluteFill as any}
        resizeMode="cover"
      />
      <TouchableOpacity
        style={[gc.likeBtn, liked && { backgroundColor: 'rgba(0,0,0,0.5)' }]}
        onPress={(e) => {
          e.stopPropagation();
          onLike(moment.id);
        }}>
        <Ionicons
          name={liked ? 'heart' : 'heart-outline'}
          size={13}
          color={liked ? '#EF4444' : 'rgba(255,255,255,0.85)'}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}
const gc = StyleSheet.create({
  likeBtn: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: 14,
    padding: 4,
  },
});

/* ─── STYLE TOKENS ──────────────────────────────────────────── */
const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3, fontFamily: 'Cabinet-Bold' },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Modal
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', justifyContent: 'center' },
  modalClose: {
    position: 'absolute',
    top: 52,
    left: 16,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    padding: 8,
  },
  modalCounter: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  modalCounterTxt: { color: 'white', fontSize: 13, fontWeight: '500' },
  previewImg: { width: SW, height: SW * 1.1, alignSelf: 'center' },
  navBtn: {
    position: 'absolute',
    top: '48%',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 22,
    padding: 10,
    zIndex: 10,
  },
  navLeft: { left: 12 },
  navRight: { right: 12 },
  previewBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },
  previewBarLeft: { flex: 1, gap: 5 },
  previewAlbumRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewAlbumDot: { width: 8, height: 8, borderRadius: 4 },
  previewAlbumName: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  previewCaption: { color: 'white', fontSize: 15, lineHeight: 21, fontWeight: '500' },
  previewMetaRow: { flexDirection: 'row', alignItems: 'center' },
  previewTime: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  previewTag: {
    marginLeft: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  previewTagTxt: { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
  previewLikeBtn: { padding: 6 },
});

/* home */
const hm = StyleSheet.create({
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 18,
    padding: 18,
  },
  heroTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { fontSize: 13, marginTop: 3 },
  heroStat: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  heroStatNum: { color: 'white', fontSize: 14, fontWeight: '800' },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionLabel: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, fontFamily: 'Cabinet' },
  sectionSub: { fontSize: 12 },
  // Recent
  recentCard: {
    width: 148,
    height: 180,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  recentGrad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 80 },
  recentDot: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  recentMeta: { position: 'absolute', bottom: 10, left: 10, right: 36 },
  recentAlbum: { color: 'white', fontSize: 11, fontWeight: '700' },
  recentDate: { color: 'rgba(255,255,255,0.55)', fontSize: 10, marginTop: 1 },
  recentLike: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    padding: 4,
  },
  // Albums
  albumsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 12 },
  albumTile: { width: ALBUM_W },
  albumCover: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    position: 'relative',
  },
  albumCollage: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  albumCell: { width: '50%', height: '50%' },
  albumLabelRow: {
    position: 'absolute',
    bottom: 32,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  albumIconBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumLabelTxt: { color: 'white', fontSize: 13, fontWeight: '700', flexShrink: 1 },
  albumCountTxt: {
    position: 'absolute',
    bottom: 12,
    left: 10,
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
  },
});

/* detail */
const det = StyleSheet.create({
  heroWrap: { height: 230, marginBottom: 4, position: 'relative' },
  heroImg: { width: '100%', height: '100%' },
  heroContent: { position: 'absolute', bottom: 16, left: 16, gap: 6 },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  heroBadgeTxt: { color: 'white', fontSize: 13, fontWeight: '700' },
  heroCount: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  group: { marginBottom: 4 },
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dateDot: { width: 6, height: 6, borderRadius: 3 },
  dateLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
});
