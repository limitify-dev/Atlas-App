import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Linking,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { LinearGradient } from 'expo-linear-gradient';
import { useParentChildren } from '@/hooks/useParentChildren';
import { useQuery } from '@tanstack/react-query';
import { announcementsService, Announcement } from '@/api/services/announcements.service';
import { notificationsService } from '@/api/services/notifications.service';
import { useTheme } from '@/context/ThemeContext';
import parentingImage from '../../../assets/parenting.png';
import {
  CachedImage as Image,
  CachedImageBackground as ImageBackground,
  prefetchImageUris,
} from '@/components/ui/CachedImage';

const { width } = Dimensions.get('window');
const BANNER_GAP = 12;
const BANNER_WIDTH = width - 48;

type BannerItem = {
  id: string;
  announcementId?: string;
  title: string;
  content: string;
  imageUrl?: string | null;
  imageSource?: ImageSourcePropType;
  imageKey?: string;
  ctaLabel?: string | null;
  ctaType?: string | null;
  ctaUrl?: string | null;
  publishedAt?: string;
};

type AnnouncementNotification = {
  id: string;
  announcementId: string;
  title: string;
  content: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaType?: string;
  ctaUrl?: string;
  publishedAt?: string;
  time: string;
};

export default function ParentHome() {
  const router = useRouter();
  const { isDark, palette } = useTheme();
  const { data: children = [] } = useParentChildren();
  const bannerListRef = useRef<FlatList<BannerItem>>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const { data: announcementsData } = useQuery({
    queryKey: ['parent', 'announcements'],
    queryFn: async () => (await announcementsService.getMyAnnouncements({ limit: 20 })).data,
    refetchInterval: 15000,
  });
  const { data: notificationsData } = useQuery({
    queryKey: ['parent', 'notifications'],
    queryFn: async () => (await notificationsService.getMyNotifications({ limit: 5 })).data,
    refetchInterval: 10000,
  });

  const announcements: Announcement[] = useMemo(
    () => (Array.isArray(announcementsData) ? announcementsData : []),
    [announcementsData]
  );

  const bannerItems: BannerItem[] = useMemo(() => {
    const parentAnnouncements = announcements
      .filter((a) => a.status === 'ACTIVE')
      .map((a) => ({
        id: a.id,
        announcementId: a.id,
        title: a.title,
        content: a.content,
        imageUrl: a.imageUrl,
        ctaLabel: a.ctaLabel,
        ctaType: a.ctaType,
        ctaUrl: a.ctaUrl,
        publishedAt: a.publishedAt,
      }));

    if (parentAnnouncements.length > 0) return parentAnnouncements;

    return [
      {
        id: 'default-parenting-tip',
        announcementId: '',
        imageKey: 'parenting-default',
        title: 'Positive Parenting Tips',
        content:
          'Consistent routines and open conversations improve student confidence and classroom performance.',
        imageSource: parentingImage,
      },
    ];
  }, [announcements]);

  useEffect(() => {
    prefetchImageUris([
      ...bannerItems.map((item) => item.imageUrl),
      ...children.map(
        (child) =>
          (child as { photoUrl?: string | null; avatar?: string | null })?.photoUrl ||
          (child as { photoUrl?: string | null; avatar?: string | null })?.avatar ||
          null
      ),
    ]);
  }, [bannerItems, children]);

  useEffect(() => {
    if (bannerItems.length <= 1) return;

    const timer = setInterval(() => {
      const next = (bannerIndex + 1) % bannerItems.length;
      bannerListRef.current?.scrollToOffset({
        offset: next * (BANNER_WIDTH + BANNER_GAP),
        animated: true,
      });
      setBannerIndex(next);
    }, 5500);

    return () => clearInterval(timer);
  }, [bannerIndex, bannerItems.length]);

  const updates: AnnouncementNotification[] = useMemo(() => {
    const notificationUpdates =
      notificationsData?.notifications
        ?.filter((n) => {
          const type = String(n.type || '').toUpperCase();
          const dataType = String(
            (n.data as Record<string, unknown> | null)?.type || ''
          ).toLowerCase();
          return type === 'ANNOUNCEMENT' || dataType === 'announcement';
        })
        .slice(0, 3)
        .map((n) => {
          const data = (n.data || {}) as Record<string, unknown>;
          const announcementId = String(data.announcementId || '');
          return {
            id: n.id,
            announcementId,
            title: String(data.title || n.title || 'Announcement'),
            content: String(data.content || n.message || ''),
            imageUrl: String(data.imageUrl || ''),
            ctaLabel: String(data.ctaLabel || ''),
            ctaType: String(data.ctaType || ''),
            ctaUrl: String(data.ctaUrl || ''),
            publishedAt: String(data.publishedAt || n.createdAt || ''),
            time: formatDistanceSafe(n.createdAt),
          };
        }) || [];

    return notificationUpdates;
  }, [notificationsData?.notifications]);

  const announcementUnreadCount = useMemo(() => {
    const list = notificationsData?.notifications || [];
    return list.filter((n) => {
      const type = String(n.type || '').toUpperCase();
      const dataType = String((n.data as Record<string, unknown> | null)?.type || '').toLowerCase();
      return (type === 'ANNOUNCEMENT' || dataType === 'announcement') && !n.isRead;
    }).length;
  }, [notificationsData?.notifications]);

  const greetingMeta = useMemo(() => {
    const hour = new Date().getHours();

    if (hour >= 5 && hour < 12) {
      return { text: 'Good Morning', icon: 'sunrise' as const, color: '#f59e0b' };
    }
    if (hour >= 12 && hour < 17) {
      return { text: 'Good Afternoon', icon: 'sun' as const, color: '#fbbf24' };
    }
    if (hour >= 17 && hour < 19) {
      return { text: 'Good Evening', icon: 'sunset' as const, color: '#fb923c' };
    }
    return { text: 'Good Night', icon: 'moon' as const, color: '#6366f1' };
  }, []);

  const latestUpdateTime = useMemo(() => {
    if (!updates.length) return 'No recent updates';
    return updates[0].time || 'Just now';
  }, [updates]);

  const navigateToDetail = useCallback(
    (item: BannerItem) => {
      if (item.announcementId) {
        void announcementsService.markAsRead(item.announcementId).catch(() => {});
      }
      router.push({
        pathname: '/(app)/parent/announcement-detail' as any,
        params: {
          id: item.announcementId || item.id,
          title: item.title,
          content: item.content,
          imageUrl: item.imageUrl || '',
          imageKey: item.imageKey || '',
          ctaLabel: item.ctaLabel || '',
          ctaType: item.ctaType || '',
          ctaUrl: item.ctaUrl || '',
          publishedAt: item.publishedAt || '',
        },
      });
    },
    [router]
  );

  const handleBannerAction = useCallback(
    async (item: BannerItem) => {
      if (item.ctaType === 'BOOK_SESSION') {
        router.push('/(app)/parent/communication' as any);
        return;
      }

      if (item.ctaType === 'CHAT_TEACHER') {
        router.push('/(dm-modal)/contacts' as any);
        return;
      }

      if ((item.ctaType === 'OPEN_URL' || item.ctaUrl) && item.ctaUrl) {
        const canOpen = await Linking.canOpenURL(item.ctaUrl);
        if (canOpen) {
          await Linking.openURL(item.ctaUrl);
        }
        return;
      }

      router.push('/(app)/parent/communication' as any);
    },
    [router]
  );

  const updateBannerIndexFromOffset = (offsetX: number) => {
    const nextIndex = Math.round(offsetX / (BANNER_WIDTH + BANNER_GAP));
    setBannerIndex((prev) => (prev === nextIndex ? prev : nextIndex));
  };

  const onBannerScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    updateBannerIndexFromOffset(offsetX);
  };

  const onBannerScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    updateBannerIndexFromOffset(offsetX);
  };

  const renderBanner = ({ item }: { item: BannerItem }) => (
    <View style={styles.bannerSlide}>
      {/** Supports both remote banner URLs and local fallback asset image. */}
      {(() => {
        const bannerImageSource: ImageSourcePropType | undefined =
          item.imageSource || (item.imageUrl ? { uri: item.imageUrl } : undefined);
        return (
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => navigateToDetail(item)}
            style={styles.bannerCard}>
            {bannerImageSource ? (
              <ImageBackground
                source={bannerImageSource}
                style={styles.bannerBgImage}
                imageStyle={styles.bannerBgImageRadius}>
                <View style={styles.bannerOverlayDark} />
                <LinearGradient
                  colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.75)']}
                  style={styles.bannerGradient}>
                  <BannerCardOverlay item={item} onCtaPress={() => handleBannerAction(item)} />
                </LinearGradient>
              </ImageBackground>
            ) : (
              <LinearGradient
                colors={['#0f766e', '#0b4f8a']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.bannerGradient}>
                <BannerCardOverlay item={item} onCtaPress={() => handleBannerAction(item)} />
              </LinearGradient>
            )}
          </TouchableOpacity>
        );
      })()}
    </View>
  );

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View className="flex-row items-center justify-between px-6 pb-2 pt-4">
        <View className="flex-1">
          <Text className="font-header text-2xl" style={{ color: palette.text }}>
            Atlas
          </Text>
          <Text
            className="mt-0.5 font-n-semibold text-xs uppercase tracking-widest"
            style={{ color: palette.textMuted }}>
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </Text>
          <View className="mt-2 flex-row items-center">
            <Feather name={greetingMeta.icon} size={20} color={greetingMeta.color} />
            <Text className="ml-2 font-n-bold text-xl" style={{ color: palette.text }}>
              {greetingMeta.text}
            </Text>
          </View>
          <Text className="mt-0.5 font-n-medium text-xs" style={{ color: palette.textMuted }}>
            Last update: {latestUpdateTime}
          </Text>
        </View>

        <TouchableOpacity
          className="ml-3 h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: palette.cardSoft }}
          onPress={() => router.push('/(app)/parent/notifications' as any)}>
          <Ionicons name="notifications-outline" size={22} color={palette.text} />
          {announcementUnreadCount > 0 && (
            <View className="absolute right-1 top-1 min-w-[16px] rounded-full bg-red-500 px-1">
              <Text className="text-center font-n-bold text-[9px] text-white">
                {announcementUnreadCount > 9 ? '9+' : announcementUnreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="mt-4 px-6">
          <Text className="mb-3 font-n-black text-lg" style={{ color: palette.text }}>
            Quick Actions
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <QuickActionChip
              label="Academics"
              icon="school-outline"
              color="#005ec4"
              onPress={() => router.push('/(app)/parent/academics' as any)}
            />
            <QuickActionChip
              label="Financials"
              icon="wallet-outline"
              color="#0f766e"
              onPress={() => router.push('/(app)/parent/financials' as any)}
            />
            <QuickActionChip
              label="Atlas Connect"
              icon="chatbubble-ellipses-outline"
              color="#7c3aed"
              onPress={() => router.push('/(app)/parent/communication' as any)}
            />
            <QuickActionChip
              label="Notifications"
              icon="notifications-outline"
              color="#f59e0b"
              onPress={() => router.push('/(app)/parent/notifications' as any)}
            />
          </ScrollView>
        </View>

        <View className="mt-6 px-6">
          <Text className="mb-4 font-n-black text-lg" style={{ color: palette.text }}>
            {children.length === 1 ? 'My Child' : 'My Children'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {children.map((child) => (
              <ChildSummaryCard
                key={child.id}
                name={child.fullName || child.firstName}
                section={child.section?.name || child.grade?.name || ''}
                img={child.photoUrl || null}
                onPress={() =>
                  router.push({
                    pathname: '/(app)/parent/academics/student',
                    params: { studentId: child.id },
                  } as any)
                }
              />
            ))}
            {children.length === 0 && (
              <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
                No children linked yet
              </Text>
            )}
          </ScrollView>
        </View>

        <View className="mt-8">
          <View className="mb-3 px-6">
            <Text className="font-n-black text-lg" style={{ color: palette.text }}>
              School Highlights
            </Text>
            <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
              Announcements, events and parent opportunities
            </Text>
          </View>
          <FlatList
            ref={bannerListRef}
            data={bannerItems}
            horizontal
            snapToInterval={BANNER_WIDTH + BANNER_GAP}
            decelerationRate="fast"
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            renderItem={renderBanner}
            onScroll={onBannerScroll}
            scrollEventThrottle={16}
            onMomentumScrollEnd={onBannerScrollEnd}
            getItemLayout={(_, index) => ({
              length: BANNER_WIDTH + BANNER_GAP,
              offset: (BANNER_WIDTH + BANNER_GAP) * index,
              index,
            })}
            contentContainerStyle={{ paddingHorizontal: 24 }}
          />

          {bannerItems.length > 1 && (
            <View className="mt-3 flex-row items-center justify-center">
              {bannerItems.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.dot,
                    index === bannerIndex ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        <View className="mt-8 flex-row justify-between px-6">
          <HomeStat label="Children" value={`${children.length}`} icon="users" color="#005ec4" />
          <HomeStat
            label="Unread"
            value={`${announcementUnreadCount}`}
            icon="bell"
            color="#10B981"
          />
          <HomeStat
            label="Pinned"
            value={`${announcements.filter((a) => a.isPinned).length}`}
            icon="bookmark"
            color="#F59E0B"
          />
        </View>

        <View className="mt-8 px-6">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="font-n-black text-lg" style={{ color: palette.text }}>
              Recent Updates
            </Text>
            <TouchableOpacity onPress={() => router.push('/(app)/parent/notifications' as any)}>
              <Text className="font-n-bold text-xs text-main">View Archive</Text>
            </TouchableOpacity>
          </View>

          <View className="rounded-2xl px-4 pt-4" style={{ backgroundColor: palette.card }}>
            {updates.map((update, idx) => (
              <UpdateItem
                key={update.id}
                title={update.title}
                desc={update.content}
                time={update.time}
                icon="notifications"
                color="#3B82F6"
                isLast={idx === updates.length - 1}
                onPress={() =>
                  navigateToDetail({
                    id: update.id,
                    announcementId: update.announcementId,
                    title: update.title,
                    content: update.content,
                    imageUrl: update.imageUrl || '',
                    imageKey: '',
                    ctaLabel: update.ctaLabel || '',
                    ctaType: update.ctaType || '',
                    ctaUrl: update.ctaUrl || '',
                    publishedAt: update.publishedAt || '',
                  })
                }
              />
            ))}
            {updates.length === 0 && (
              <Text className="font-n-regular pb-4 text-sm" style={{ color: palette.textMuted }}>
                No recent updates yet.
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BannerCardOverlay({ item, onCtaPress }: { item: BannerItem; onCtaPress?: () => void }) {
  return (
    <View className="flex-1 justify-between p-5">
      <View className="flex-row items-start justify-end">
        <Text className="rounded-full bg-black/35 px-2 py-1 font-n-medium text-[11px] text-white">
          {item.publishedAt ? formatDistanceSafe(item.publishedAt) : 'Just now'}
        </Text>
      </View>
      <View>
        <Text className="font-n-black text-lg leading-tight text-white" numberOfLines={2}>
          {item.title}
        </Text>
        {(item.ctaLabel || item.ctaType) && (
          <TouchableOpacity
            className="mt-3 self-start rounded-lg bg-main px-4 py-2"
            activeOpacity={0.8}
            onPress={(e) => {
              e.stopPropagation();
              onCtaPress?.();
            }}>
            <Text className="font-n-bold text-xs uppercase text-white" numberOfLines={1}>
              {item.ctaLabel || ctaTypeLabel(item.ctaType)}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function ctaTypeLabel(type?: string | null) {
  if (!type) return 'View';
  if (type === 'BOOK_SESSION') return 'Book Session';
  if (type === 'CHAT_TEACHER') return 'Talk to Teacher';
  if (type === 'OPEN_URL') return 'Learn More';
  return 'View';
}

function formatDistanceSafe(dateStr?: string | null) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function ChildSummaryCard({
  name,
  section,
  img,
  onPress,
}: {
  name: string;
  section?: string;
  img: string | null;
  onPress?: () => void;
}) {
  const { palette } = useTheme();

  return (
    <TouchableOpacity
      style={[styles.childCard, { borderColor: palette.border, backgroundColor: palette.card }]}
      onPress={onPress}
      activeOpacity={0.8}>
      <View
        className="h-12 w-12 overflow-hidden rounded-xl"
        style={{ backgroundColor: palette.cardSoft }}>
        {img ? (
          <Image source={{ uri: img }} className="h-full w-full" />
        ) : (
          <View
            className="h-full w-full items-center justify-center"
            style={{ backgroundColor: palette.border }}>
            <Ionicons name="person-outline" size={20} color="#94A3B8" />
          </View>
        )}
      </View>
      <View className="ml-3 flex-1">
        <Text className="font-n-bold text-sm" style={{ color: palette.text }} numberOfLines={1}>
          {name}
        </Text>
        {!!section && (
          <Text
            className="font-n-medium text-xs"
            style={{ color: palette.textMuted }}
            numberOfLines={1}>
            {section}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
    </TouchableOpacity>
  );
}

function QuickActionChip({
  label,
  icon,
  color,
  onPress,
}: {
  label: string;
  icon: any;
  color: string;
  onPress?: () => void;
}) {
  const { palette, isDark } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.quickActionChip,
        {
          borderColor: palette.border,
          backgroundColor: palette.card,
          shadowOpacity: isDark ? 0 : 0.06,
        },
      ]}>
      <View style={[styles.quickActionIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text className="ml-2 font-n-bold text-xs" style={{ color: palette.text }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function HomeStat({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: any;
  color: string;
}) {
  const { palette, isDark } = useTheme();

  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: palette.card,
          borderColor: palette.border,
          shadowColor: isDark ? '#000000' : '#94A3B8',
          shadowOpacity: isDark ? 0.18 : 0.08,
        },
      ]}>
      <View style={[styles.statIcon, { backgroundColor: isDark ? `${color}30` : `${color}10` }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <Text className="mt-2 font-n-bold text-[10px] uppercase" style={{ color: palette.textMuted }}>
        {label}
      </Text>
      <Text className="font-n-black text-base" style={{ color: palette.text }}>
        {value}
      </Text>
    </View>
  );
}

function UpdateItem({
  title,
  desc,
  time,
  icon,
  color,
  isLast = false,
  onPress,
}: {
  title: string;
  desc: string;
  time: string;
  icon: any;
  color: string;
  isLast?: boolean;
  onPress?: () => void;
}) {
  const { palette, isDark } = useTheme();

  return (
    <TouchableOpacity className="flex-row gap-4" activeOpacity={0.82} onPress={onPress}>
      <View className="items-center">
        <View style={[styles.updateIcon, { backgroundColor: color + '15' }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        {!isLast && (
          <View
            className="h-10 w-0.5"
            style={{ backgroundColor: isDark ? palette.border : '#F3F4F6' }}
          />
        )}
      </View>
      <View className="flex-1 pb-6">
        <View className="mb-1 flex-row items-center justify-between">
          <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
            {title}
          </Text>
          <Text className="font-n-regular text-[10px]" style={{ color: palette.textMuted }}>
            {time}
          </Text>
        </View>
        {!!desc && (
          <Text
            className="font-n-regular text-xs leading-relaxed"
            style={{ color: palette.textMuted }}>
            {desc}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bannerSlide: {
    width: BANNER_WIDTH,
    marginRight: 12,
  },
  bannerCard: {
    height: 200,
    borderRadius: 24,
    overflow: 'hidden',
  },
  bannerBgImage: {
    flex: 1,
  },
  bannerBgImageRadius: {
    borderRadius: 24,
  },
  bannerOverlayDark: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  bannerGradient: {
    flex: 1,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    marginHorizontal: 4,
  },
  dotActive: {
    width: 18,
    backgroundColor: '#005ec4',
  },
  dotInactive: {
    width: 6,
    backgroundColor: '#CBD5E1',
  },
  quickActionChip: {
    marginRight: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickActionIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  childAvatarWrapper: { marginRight: 20 },
  childCard: {
    width: 190,
    marginRight: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBorder: {
    padding: 3,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarActive: {
    borderColor: '#005ec4',
  },
  statCard: {
    width: '30%',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
