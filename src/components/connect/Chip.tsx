import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { Txt } from './Text';
import { hitSlop, radius, spacing, type } from './tokens';

type IconName = keyof typeof Ionicons.glyphMap;

/* ── Filter chip ────────────────────────────────────────────────────────── */
export interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Category colour to fill with when active (defaults to the accent). */
  tint?: string;
  style?: ViewStyle;
}

export function Chip({ label, active, onPress, icon, tint, style }: ChipProps) {
  const { palette } = useTheme();
  const fill = tint ?? palette.primary;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? fill : palette.cardSoft,
          borderColor: active ? fill : palette.border,
        },
        style,
      ]}>
      {icon && (
        <Ionicons name={icon} size={14} color={active ? '#FFFFFF' : palette.textMuted} />
      )}
      <Txt preset="subhead" color={active ? '#FFFFFF' : 'textMuted'}>
        {label}
      </Txt>
    </Pressable>
  );
}

/* ── Status chip ────────────────────────────────────────────────────────── */
type Tone = 'neutral' | 'accent' | 'danger' | 'warning' | 'success';

export interface StatusChipProps {
  label: string;
  icon: IconName;
  tone?: Tone;
}

/** Icon + label, always — status is never colour alone. */
export function StatusChip({ label, icon, tone = 'neutral' }: StatusChipProps) {
  const { palette } = useTheme();

  const map: Record<Tone, { fg: string; bg: string }> = {
    neutral: { fg: palette.textMuted, bg: palette.cardSoft },
    accent: { fg: palette.primary, bg: palette.primarySoft },
    danger: { fg: palette.danger, bg: palette.dangerSoft },
    warning: { fg: palette.warning, bg: palette.warningSoft },
    success: { fg: palette.success, bg: palette.successSoft },
  };
  const c = map[tone];

  return (
    <View style={[styles.status, { backgroundColor: c.bg }]}>
      <Ionicons name={icon} size={12} color={c.fg} />
      <Txt preset="caption" color={c.fg} style={styles.statusText}>
        {label}
      </Txt>
    </View>
  );
}

/* ── Audience pill ─────────────────────────────────────────────────────── */
export function AudiencePill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.audience, { backgroundColor: color + '1A' }]}>
      <Txt preset="caption" color={color} style={styles.audienceText}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 34,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusText: { ...type.label, fontSize: 10.5 },
  audience: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  audienceText: { ...type.label, fontSize: 10.5 },
});
