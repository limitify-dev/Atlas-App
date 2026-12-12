import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { ConnectCard } from './Card';
import { AudiencePill, StatusChip, type StatusChipProps } from './Chip';
import { MediaThumb } from './MediaThumb';
import { Txt } from './Text';
import { hitSlop, radius, spacing } from './tokens';

type IconName = keyof typeof Ionicons.glyphMap;

export interface FeedMeta {
  icon?: IconName;
  text: string;
}

export interface FeedCardProps {
  title: string;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Photos render as a collage banner above the content. */
  photos?: string[];
  /** Icon tile shown when there's no photo banner. */
  icon?: { name: IconName; color: string };
  status?: StatusChipProps;
  meta?: FeedMeta[];
  preview?: string;
  audience?: { label: string; color: string };
  cta?: { label: string; onPress: () => void };
  accessibilityLabel?: string;
}

/**
 * The standard Connect feed row: optional media banner, an icon-or-thumbnail
 * lead, title, a dotted meta line, a two-line preview, and a footer with the
 * audience pill and an optional call to action. Announcements, events, polls
 * and notices all render through this.
 */
export function FeedCard({
  title,
  onPress,
  onLongPress,
  photos,
  icon,
  status,
  meta,
  preview,
  audience,
  cta,
  accessibilityLabel,
}: FeedCardProps) {
  const { palette } = useTheme();
  const hasBanner = !!photos?.filter(Boolean).length;

  return (
    <ConnectCard
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={accessibilityLabel ?? title}
      media={hasBanner ? <MediaThumb photos={photos!} height={148} cornerRadius={0} /> : undefined}>
      <View style={styles.headRow}>
        {!hasBanner && icon && (
          <View style={[styles.iconTile, { backgroundColor: icon.color + '1A' }]}>
            <Ionicons name={icon.name} size={17} color={icon.color} />
          </View>
        )}
        <View style={styles.headText}>
          <Txt preset="headline" numberOfLines={2}>
            {title}
          </Txt>
          {!!meta?.length && (
            <View style={styles.metaRow}>
              {meta.map((m, i) => (
                <React.Fragment key={`${m.text}-${i}`}>
                  {i > 0 && <View style={[styles.dot, { backgroundColor: palette.border }]} />}
                  {m.icon && <Ionicons name={m.icon} size={11} color={palette.textMuted} />}
                  <Txt preset="caption" color="textMuted" numberOfLines={1}>
                    {m.text}
                  </Txt>
                </React.Fragment>
              ))}
            </View>
          )}
        </View>
        {status && <StatusChip {...status} />}
      </View>

      {!!preview && (
        <Txt preset="footnote" color="textMuted" numberOfLines={2} style={styles.preview}>
          {preview}
        </Txt>
      )}

      {(audience || cta) && (
        <View style={styles.footer}>
          {audience && <AudiencePill label={audience.label} color={audience.color} />}
          {cta && (
            <Pressable
              onPress={cta.onPress}
              hitSlop={hitSlop}
              style={[styles.cta, { borderColor: palette.primary }]}>
              <Txt preset="caption" color="primary" style={styles.ctaText}>
                {cta.label}
              </Txt>
              <Ionicons name="arrow-forward" size={12} color={palette.primary} />
            </Pressable>
          )}
          <Ionicons
            name="chevron-forward"
            size={14}
            color={palette.textMuted}
            style={styles.chevron}
          />
        </View>
      )}
    </ConnectCard>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2 },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, gap: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  dot: { width: 3, height: 3, borderRadius: 1.5 },
  preview: { marginTop: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md - 4,
    flexWrap: 'wrap',
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  ctaText: { fontFamily: 'NunitoBold' },
  chevron: { marginLeft: 'auto' },
});
