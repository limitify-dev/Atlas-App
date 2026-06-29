import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Linking,
  StyleSheet,
  Dimensions,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import parentingImage from '../../../assets/parenting.png';
import { useTheme } from '@/context/ThemeContext';

const { width } = Dimensions.get('window');

function ctaTypeLabel(type?: string | null) {
  if (!type) return 'View';
  if (type === 'BOOK_SESSION') return 'Book Session';
  if (type === 'CHAT_TEACHER') return 'Talk to Teacher';
  if (type === 'CONSULTATION_DAY' || type === 'ACADEMICS_CONSULTATION') return 'View Time Slots';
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
  return diffDays < 7
    ? `${diffDays}d ago`
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AnnouncementDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const [imageLoaded, setImageLoaded] = useState(false);
  const params = useLocalSearchParams<{
    id: string;
    title: string;
    content: string;
    imageUrl: string;
    imageKey?: string;
    ctaLabel: string;
    ctaType: string;
    ctaUrl: string;
    publishedAt: string;
  }>();

  const imageUri = useMemo(() => {
    if (!params.imageUrl) return '';
    const separator = params.imageUrl.includes('?') ? '&' : '?';
    const version = encodeURIComponent(`${params.id || ''}:${params.publishedAt || ''}`);
    return `${params.imageUrl}${separator}v=${version}`;
  }, [params.id, params.imageUrl, params.publishedAt]);

  const localImageSource = useMemo<ImageSourcePropType | null>(() => {
    if (params.imageKey === 'parenting-default') return parentingImage;
    return null;
  }, [params.imageKey]);

  const hasImage = !!(params.imageUrl || localImageSource);

  useEffect(() => {
    setImageLoaded(false);
  }, [params.id, imageUri]);

  const handleCtaPress = useCallback(async () => {
    if (params.ctaType === 'BOOK_SESSION') {
      router.replace('/(app)/parent/communication' as any);
      return;
    }

    if (params.ctaType === 'CHAT_TEACHER') {
      router.push('/(dm-modal)/contacts' as any);
      return;
    }

    if (params.ctaType === 'CONSULTATION_DAY' || params.ctaType === 'ACADEMICS_CONSULTATION') {
      router.replace('/(app)/parent/academics/consultation-day' as any);
      return;
    }

    if ((params.ctaType === 'OPEN_URL' || params.ctaUrl) && params.ctaUrl) {
      const canOpen = await Linking.canOpenURL(params.ctaUrl);
      if (canOpen) {
        await Linking.openURL(params.ctaUrl);
      }
      return;
    }

    router.replace('/(app)/parent/communication' as any);
  }, [params.ctaType, params.ctaUrl, router]);

  const hasCta = !!(params.ctaLabel || params.ctaType);

  return (
    <>
      <StatusBar
        barStyle={hasImage ? 'light-content' : isDark ? 'light-content' : 'dark-content'}
      />
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: palette.background }}
        edges={['bottom']}>
        <ScrollView className="flex-1" bounces={false}>
          {hasImage ? (
            <View style={styles.imageContainer}>
              {!imageLoaded && (
                <View
                  style={[
                    styles.imageLoadingFallback,
                    { backgroundColor: isDark ? '#0B1220' : '#E5E7EB' },
                  ]}
                />
              )}
              <Image
                key={imageUri || params.imageKey || params.id}
                source={params.imageUrl ? { uri: imageUri } : localImageSource || undefined}
                style={styles.heroImage}
                onLoadEnd={() => setImageLoaded(true)}
              />
              <LinearGradient
                colors={['rgba(0,0,0,0.5)', 'transparent', 'transparent', 'rgba(0,0,0,0.3)']}
                style={StyleSheet.absoluteFill}
              />
              <SafeAreaView edges={['top']} style={styles.headerOverlay}>
                <TouchableOpacity
                  className="h-10 w-10 items-center justify-center rounded-full bg-black/40"
                  onPress={() => router.back()}>
                  <Ionicons name="arrow-back" size={22} color="white" />
                </TouchableOpacity>
              </SafeAreaView>
              <View style={styles.imageTitleContainer}>
                <Text className="font-n-black text-2xl leading-tight text-white">
                  {params.title}
                </Text>
                {params.publishedAt && (
                  <Text className="mt-1 font-n-medium text-xs text-white/70">
                    {formatDistanceSafe(params.publishedAt)}
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <SafeAreaView edges={['top']}>
              <View
                className="px-5 pb-4 pt-2"
                style={{ borderBottomWidth: 1, borderBottomColor: palette.border }}>
                <TouchableOpacity className="mb-4" onPress={() => router.back()}>
                  <Ionicons name="arrow-back" size={24} color={palette.text} />
                </TouchableOpacity>
                <Text className="font-n-black text-2xl" style={{ color: palette.text }}>
                  {params.title}
                </Text>
                {params.publishedAt && (
                  <Text className="mt-1 font-n-medium text-xs" style={{ color: palette.textMuted }}>
                    {formatDistanceSafe(params.publishedAt)}
                  </Text>
                )}
              </View>
            </SafeAreaView>
          )}

          <View className="px-5 py-6">
            <Text className="font-n-regular text-[15px] leading-7" style={{ color: palette.text }}>
              {params.content}
            </Text>
          </View>
        </ScrollView>

        {hasCta && (
          <View
            className="px-5 pt-4"
            style={{
              borderTopWidth: 1,
              borderTopColor: palette.border,
              backgroundColor: palette.background,
              paddingBottom: Math.max(insets.bottom, 12),
            }}>
            <TouchableOpacity
              className="items-center rounded-2xl bg-main py-4"
              activeOpacity={0.85}
              onPress={handleCtaPress}>
              <Text className="font-n-bold text-sm uppercase tracking-wide text-white">
                {params.ctaLabel || ctaTypeLabel(params.ctaType)}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  imageContainer: {
    width,
    height: 300,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageLoadingFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0B1428',
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
  },
  imageTitleContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
  },
});
