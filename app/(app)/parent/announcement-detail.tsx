import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Linking,
  StyleSheet,
  Dimensions,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { announcementsService } from '@/api/services/announcements.service';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import RichAnnouncementText from '@/components/ui/RichAnnouncementText';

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
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { palette } = useTheme();
  const params = useLocalSearchParams<{
    id: string;
    title: string;
    content: string;
    imageUrl: string;
    ctaLabel: string;
    ctaType: string;
    ctaUrl: string;
    publishedAt: string;
    audience: string;
    priority: string;
    isPinned: string;
  }>();

  const isAdmin = session?.user?.role === 'ADMIN' || session?.user?.role === 'SUPER_ADMIN';
  const [pinned, setPinned] = useState(params.isPinned === '1' || params.isPinned === 'true');
  const [working, setWorking] = useState(false);

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('announcements') });
    queryClient.invalidateQueries({
      predicate: (q) => q.queryKey.some((k) => typeof k === 'string' && k.includes('announcement')),
    });
  }, [queryClient]);

  const openManageMenu = useCallback(() => {
    Alert.alert(params.title || 'Announcement', undefined, [
      {
        text: 'Edit',
        onPress: () =>
          router.push({
            pathname: '/(app)/(admin)/compose-announcement' as any,
            params: {
              mode: 'edit',
              id: params.id,
              title: params.title,
              content: params.content,
              imageUrl: params.imageUrl,
              ctaLabel: params.ctaLabel,
              ctaType: params.ctaType,
              ctaUrl: params.ctaUrl,
            },
          }),
      },
      {
        text: pinned ? 'Unpin' : 'Pin to top',
        onPress: async () => {
          setWorking(true);
          try {
            await announcementsService.togglePin(params.id, !pinned);
            setPinned((v) => !v);
            invalidate();
          } catch (e: any) {
            Alert.alert('Couldn’t update pin', e?.message || 'Please try again.');
          } finally {
            setWorking(false);
          }
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Delete announcement?', 'This removes it for everyone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                setWorking(true);
                try {
                  await announcementsService.deleteAnnouncement(params.id);
                  invalidate();
                  router.back();
                } catch (e: any) {
                  Alert.alert('Couldn’t delete', e?.message || 'Please try again.');
                  setWorking(false);
                }
              },
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [invalidate, params, pinned, router]);

  const handleCtaPress = useCallback(async () => {
    if (params.ctaType === 'BOOK_SESSION') {
      router.replace('/(app)/parent/communication' as any);
      return;
    }
    if (params.ctaType === 'CHAT_TEACHER') {
      router.push('/(staff-modal)/contacts' as any);
      return;
    }
    if (params.ctaType === 'CONSULTATION_DAY' || params.ctaType === 'ACADEMICS_CONSULTATION') {
      router.replace('/(app)/parent/academics/consultation-day' as any);
      return;
    }
    if ((params.ctaType === 'OPEN_URL' || params.ctaUrl) && params.ctaUrl) {
      const canOpen = await Linking.canOpenURL(params.ctaUrl);
      if (canOpen) await Linking.openURL(params.ctaUrl);
      return;
    }
    router.replace('/(app)/parent/communication' as any);
  }, [params.ctaType, params.ctaUrl, router]);

  const hasCta = !!(params.ctaLabel || params.ctaType);

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar barStyle="dark-content" />

      {/* ── Ribbon header — full bleed, no rounded edges ── */}
      <View style={[styles.ribbon, { paddingTop: insets.top }]}>
        {/* Back row */}
        <View style={styles.ribbonNav}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={styles.ribbonNavRight}>
            {params.publishedAt ? (
              <Text style={styles.ribbonTime}>{formatDistanceSafe(params.publishedAt)}</Text>
            ) : null}
            {isAdmin && (
              <TouchableOpacity
                onPress={openManageMenu}
                disabled={working}
                hitSlop={12}
                style={styles.backBtn}
                accessibilityLabel="Manage announcement">
                <Ionicons name="ellipsis-horizontal" size={22} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Title — left-aligned, generous size */}
        <Text style={styles.ribbonTitle} numberOfLines={4}>
          {params.title || 'Announcement'}
        </Text>

        {/* Megaphone accent strip at bottom of ribbon */}
        <View style={styles.ribbonAccent}>
          <Ionicons name="megaphone-outline" size={13} color="rgba(255,255,255,0.6)" />
          <Text style={styles.ribbonAccentText}>School Announcement</Text>
        </View>
      </View>

      {/* ── Body ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: hasCta ? 80 : insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}>
        <View style={styles.bodyWrap}>
          <RichAnnouncementText html={params.content || ''} color={palette.text} />
        </View>
      </ScrollView>

      {/* ── CTA ── */}
      {hasCta && (
        <View
          style={[
            styles.ctaBar,
            {
              backgroundColor: palette.background,
              borderTopColor: palette.border,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}>
          <TouchableOpacity style={styles.ctaBtn} activeOpacity={0.85} onPress={handleCtaPress}>
            <Text style={styles.ctaBtnText}>{params.ctaLabel || ctaTypeLabel(params.ctaType)}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const RIBBON_COLOR = '#005EC4';

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  ribbon: {
    width,
    backgroundColor: RIBBON_COLOR,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  ribbonNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 16,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ribbonNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ribbonTime: {
    fontFamily: 'Nunito',
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
  ribbonTitle: {
    fontFamily: 'NunitoBlack',
    fontSize: 26,
    lineHeight: 32,
    color: '#fff',
    letterSpacing: -0.3,
  },
  ribbonAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  ribbonAccentText: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  scroll: {
    flex: 1,
  },
  bodyWrap: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  ctaBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  ctaBtn: {
    backgroundColor: RIBBON_COLOR,
    paddingVertical: 15,
    alignItems: 'center',
  },
  ctaBtnText: {
    fontFamily: 'NunitoBold',
    fontSize: 14,
    color: '#fff',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
