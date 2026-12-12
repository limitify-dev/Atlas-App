/**
 * Atlas design kit — Fluent 2 structure (4px grid, neutral surfaces, clear type
 * ramp, subtle depth) in Unison's look (large bold titles, soft white cards,
 * pill controls, round icon buttons). Colours come from ThemeContext so
 * light/dark both work. Typeface is the platform UI font (see lib/systemFont).
 */
import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Fluent type ramp (px / weight). */
export const type = {
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2 },
  subtitle: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  captionStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.6 },
} as const satisfies Record<string, TextStyle>;

export function shadow(level: 1 | 2 = 1, dark = false): ViewStyle {
  if (dark) return {};
  return {
    shadowColor: '#0B1F44',
    shadowOpacity: level === 1 ? 0.06 : 0.1,
    shadowRadius: level === 1 ? 10 : 18,
    shadowOffset: { width: 0, height: level === 1 ? 3 : 6 },
    elevation: level === 1 ? 2 : 4,
  };
}

export const titleCase = (n: string) => n.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export function tick() {
  Haptics.selectionAsync().catch(() => {});
}

// ── Text ──────────────────────────────────────────────────────────────
type Tone = 'text' | 'secondary' | 'muted' | 'primary' | 'danger' | 'success' | 'warning';
export function useTone() {
  const { palette } = useTheme();
  return (t: Tone) =>
    ({
      text: palette.text,
      secondary: palette.textSecondary,
      muted: palette.textMuted,
      primary: palette.primary,
      danger: palette.danger,
      success: palette.success,
      warning: palette.warning,
    })[t];
}

export function T({
  variant = 'body',
  tone = 'text',
  style,
  ...rest
}: React.ComponentProps<typeof Text> & { variant?: keyof typeof type; tone?: Tone }) {
  const color = useTone()(tone);
  return <Text {...rest} style={[type[variant], { color }, style]} />;
}

// ── Surfaces ──────────────────────────────────────────────────────────
export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const { palette, isDark } = useTheme();
  const base: ViewStyle = {
    backgroundColor: palette.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: palette.cardBorder,
    padding: padded ? space.lg : 0,
    overflow: 'hidden',
    ...shadow(1, isDark),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => {
        tick();
        onPress();
      }}
      style={[base, style]}>
      {children}
    </TouchableOpacity>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={s.sectionHeader}>
      <T variant="title">{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <T variant="bodyStrong" tone="primary">
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Unison's notice-board card: a dot + small label, a two-line title, one footer line. */
export function PinnedCard({
  tint,
  label,
  title,
  footer,
  soft,
  onPress,
  width,
}: {
  tint: string;
  label: string;
  title: string;
  footer: string;
  soft?: boolean;
  onPress?: () => void;
  width?: number;
}) {
  const { palette } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={!onPress}
      onPress={() => {
        tick();
        onPress?.();
      }}
      style={{
        width,
        minHeight: 112,
        padding: 14,
        borderRadius: 10,
        backgroundColor: soft ? palette.primarySoft : palette.card,
        borderWidth: 1,
        borderColor: soft ? 'transparent' : palette.cardBorder,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tint }} />
        <T variant="caption" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </T>
      </View>
      <T variant="subtitle" numberOfLines={2} style={{ fontSize: 16, lineHeight: 20, marginTop: 6, fontWeight: '500' }}>
        {title}
      </T>
      <T variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 'auto', paddingTop: 8 }}>
        {footer}
      </T>
    </TouchableOpacity>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { palette } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, marginLeft: inset, backgroundColor: palette.border }} />;
}

// ── Icons & avatars ──────────────────────────────────────────────────
export function IconTile({
  name,
  color,
  size = 40,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color?: string;
  size?: number;
}) {
  const { palette } = useTheme();
  // Neutral by default (Microsoft-style): colour is reserved for meaning.
  const c = color ?? palette.textSecondary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color ? c + '1F' : palette.cardTertiary,
      }}>
      <Ionicons name={name} size={size * 0.5} color={c} />
    </View>
  );
}

export function IconButton({
  name,
  onPress,
  dot,
  label,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  dot?: boolean;
  label: string;
}) {
  const { palette, isDark } = useTheme();
  return (
    <TouchableOpacity
      accessibilityLabel={label}
      activeOpacity={0.8}
      onPress={() => {
        tick();
        onPress();
      }}
      style={[s.iconButton, { backgroundColor: palette.card, borderColor: palette.cardBorder }, shadow(1, isDark)]}>
      <Ionicons name={name} size={21} color={palette.text} />
      {dot ? <View style={[s.dot, { backgroundColor: palette.danger, borderColor: palette.card }]} /> : null}
    </TouchableOpacity>
  );
}

const AVATAR_COLORS = ['#2563EB', '#0B1F44', '#F59E0B', '#0EA5E9', '#1D4ED8', '#475569', '#22C55E'];
export function Avatar({
  name,
  uri,
  size = 44,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
  const color = AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '22' }} />;
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>{initials || '?'}</Text>
    </View>
  );
}

// ── Status & rows ────────────────────────────────────────────────────
export function Pill({
  label,
  color,
  icon,
}: {
  label: string;
  color: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
}) {
  return (
    <View style={[s.pill, { backgroundColor: color + '22' }]}>
      {icon ? <Ionicons name={icon} size={13} color={color} /> : <View style={[s.pillDot, { backgroundColor: color }]} />}
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Row({
  icon,
  iconColor,
  title,
  subtitle,
  right,
  onPress,
  chevron = true,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  chevron?: boolean;
}) {
  const { palette } = useTheme();
  const body = (
    <View style={s.row}>
      {icon ? <IconTile name={icon} color={iconColor} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <T variant="caption" tone="muted" numberOfLines={2}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right}
      {onPress && chevron ? <Ionicons name="chevron-forward" size={16} color={palette.textMuted} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={() => {
        tick();
        onPress();
      }}>
      {body}
    </TouchableOpacity>
  );
}

export function Stat({ value, label, tone = 'text' }: { value: string; label: string; tone?: Tone }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T variant="title" tone={tone}>
        {value}
      </T>
      <T variant="caption" tone="muted">
        {label}
      </T>
    </View>
  );
}

export function EmptyNote({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { palette } = useTheme();
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={22} color={palette.textMuted} />
      <T variant="body" tone="muted" style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

export function Loading() {
  const { palette } = useTheme();
  return (
    <View style={{ padding: space.xxl, alignItems: 'center' }}>
      <ActivityIndicator color={palette.primary} />
    </View>
  );
}

const s = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: space.xxl + 2,
    marginBottom: space.md,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  empty: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
