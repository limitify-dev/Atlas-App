import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { useParentChildren } from '@/hooks/useParentChildren';
import { shadow, space, T, tick, titleCase } from '@/components/fluent';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';

export type Ion = React.ComponentProps<typeof Ionicons>['name'];

/** Which child a screen is showing, seeded from the route param and switchable with chips. */
export function useChild(studentId?: string) {
  const { data: children = [], isLoading } = useParentChildren();
  const [id, setId] = useState<string | undefined>(studentId);
  useEffect(() => { if (!id && children.length) setId(children[0].id); }, [children, id]);
  const child = children.find((c) => c.id === id) ?? children[0] ?? null;
  return { children, child, setId, isLoading };
}

export const firstName = (n?: string | null) => titleCase(String(n ?? '')).split(' ')[0];
export const classOf = (c?: { grade?: { name?: string } | null; section?: { name?: string } | null } | null) =>
  [c?.grade?.name, c?.section?.name].filter(Boolean).join(' ');

/** Shared card + hairline styles so every academics screen matches Home, Fees and Connect. */
export function useKit() {
  const { palette, isDark } = useTheme();
  return {
    palette,
    isDark,
    card: [{ borderRadius: 16, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)],
    hairline: (ml = 0) => ({ height: 1, backgroundColor: palette.cardBorder, marginLeft: ml }),
    label: (t: string) => <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{t}</T>,
  };
}

/** Screen frame: colour wash, glass back button, centred title, optional child chips, scrolling body. */
export function SubScreen({
  title, subtitle, children: body, onRefresh,
}: {
  title: string;
  /** The child this screen is about (a detail screen is opened from the overview, which already picks the child). */
  subtitle?: string;
  children: React.ReactNode;
  onRefresh?: () => Promise<unknown> | void;
}) {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const back = () => { tick(); router.canGoBack() ? router.back() : router.replace('/(app)/parent/(tabs)/academics' as any); };
  const refresh = async () => { setRefreshing(true); try { await onRefresh?.(); } finally { setRefreshing(false); } };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />
      <View style={{ paddingTop: insets.top, paddingHorizontal: space.lg, height: insets.top + 52, justifyContent: 'center', zIndex: 10 }}>
        <View pointerEvents="none">
          <T style={{ textAlign: 'center', fontSize: 18, lineHeight: 22, fontWeight: '700', letterSpacing: -0.2 }}>{title}</T>
          {subtitle ? <T variant="caption" tone="muted" style={{ textAlign: 'center', lineHeight: 15 }}>{subtitle}</T> : null}
        </View>
        <View style={{ position: 'absolute', left: space.lg, top: insets.top + 6, zIndex: 2 }}>
          <GlassIconButton symbol="chevron.left" size="regular" color={palette.text} onPress={back} />
        </View>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 130 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} /> : undefined}>
        {body}
      </ScrollView>
    </View>
  );
}

export function Empty({ icon, title, text }: { icon: Ion; title: string; text: string }) {
  const { palette } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingTop: 56, paddingHorizontal: space.xl, gap: 8 }}>
      <Ionicons name={icon} size={32} color={palette.textSecondary} />
      <T variant="bodyStrong">{title}</T>
      <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>{text}</T>
    </View>
  );
}

/** Big headline number + caption, the opening block of each detail screen. */
export function Hero({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ marginTop: space.lg }}>
      <T style={{ fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4 }}>{title}</T>
      {text ? <T variant="body" tone="muted" style={{ marginTop: 6, fontSize: 17, lineHeight: 24 }}>{text}</T> : null}
    </View>
  );
}

/** Small stat tile used in rows of 2–4. */
export function StatTile({ value, label, color }: { value: string; label: string; color?: string }) {
  const { card } = useKit();
  const { palette } = useTheme();
  return (
    <View style={[card, { flex: 1, paddingVertical: 14, alignItems: 'center' }]}>
      <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color ?? palette.text }}>{value}</T>
      <T variant="caption" tone="muted">{label}</T>
    </View>
  );
}
