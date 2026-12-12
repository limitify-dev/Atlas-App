import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AtlasConnectScreen } from '@/components/communication/AtlasConnectScreen';
import { UpdatesFeed } from './UpdatesFeed';
import { Txt } from './Text';
import { useReducedMotion } from './hooks';
import { hitSlop, radius, spacing } from './tokens';

type Tab = 'updates' | 'messages';

export interface ConnectHubProps {
  basePath: '/(app)/(admin)' | '/(app)/(staff-academics)';
}

/**
 * The home for Atlas Connect on staff surfaces: one screen, two segments —
 * "Updates" (announcements, events, moments, polls) and "Messages" (the inbox).
 * Parents keep their own dashboard; this gives staff the same overview.
 */
export function ConnectHub({ basePath }: ConnectHubProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { session } = useAuth();
  const reducedMotion = useReducedMotion();
  const [tab, setTab] = useState<Tab>('updates');

  const canCreateGroup = ['ADMIN', 'SUPER_ADMIN'].includes(session?.user?.role || '');

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Txt preset="largeTitle">Connect</Txt>
        <View style={styles.headerActions}>
          {canCreateGroup && (
            <Pressable
              onPress={() => router.push('/(staff-modal)/contacts?mode=group' as any)}
              hitSlop={hitSlop}
              style={styles.iconBtn}>
              <Ionicons name="people-outline" size={19} color={palette.text} />
            </Pressable>
          )}
          <Pressable
            onPress={() => router.push('/(staff-modal)/contacts' as any)}
            hitSlop={hitSlop}
            style={styles.iconBtn}>
            <Feather name="edit" size={18} color={palette.text} />
          </Pressable>
        </View>
      </View>

      {/* Segmented control */}
      <View style={[styles.segment, { backgroundColor: palette.cardSoft }]}>
        {(['updates', 'messages'] as const).map((key) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.segmentItem,
                active && {
                  backgroundColor: palette.card,
                  shadowOpacity: reducedMotion ? 0 : 0.08,
                },
              ]}>
              <Txt preset="subhead" color={active ? 'text' : 'textMuted'}>
                {key === 'updates' ? 'Updates' : 'Messages'}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.body}>
        {tab === 'updates' ? (
          <UpdatesFeed basePath={basePath} />
        ) : (
          <AtlasConnectScreen embedded />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + 4,
    paddingBottom: spacing.sm + 2,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    borderRadius: radius.md,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.sm + 2,
    shadowColor: '#0B1220',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
  },
  body: { flex: 1 },
});
