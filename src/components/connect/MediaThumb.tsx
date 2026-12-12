import React from 'react';
import { StyleSheet, View, type ImageStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { Txt } from './Text';
import { radius as radii, spacing } from './tokens';

export interface MediaThumbProps {
  photos: string[];
  /** Fixed height; when omitted the caller controls it via aspectRatio. */
  height?: number;
  aspectRatio?: number;
  cornerRadius?: number;
  /** Show the "N photos" badge when there's more than one. */
  showCount?: boolean;
}

/**
 * One image, or a 2–4 photo collage — the shared media slot for feed cards and
 * moment tiles. Collapses gracefully as the photo count changes.
 */
export function MediaThumb({
  photos,
  height,
  aspectRatio = 16 / 10,
  cornerRadius = radii.md,
  showCount = true,
}: MediaThumbProps) {
  const shots = photos.filter(Boolean).slice(0, 4);
  if (shots.length === 0) return null;

  const tileStyle = (index: number): ImageStyle => {
    if (shots.length === 1) return StyleSheet.absoluteFillObject as ImageStyle;
    if (shots.length === 2) {
      return { top: 0, bottom: 0, left: index === 0 ? 0 : '50%', width: '50%' };
    }
    if (shots.length === 3) {
      if (index === 0) return { top: 0, bottom: 0, left: 0, width: '62%' };
      return { top: index === 1 ? 0 : '50%', right: 0, width: '38%', height: '50%' };
    }
    return {
      top: index < 2 ? 0 : '50%',
      left: index % 2 === 0 ? 0 : '50%',
      width: '50%',
      height: '50%',
    };
  };

  return (
    <View
      style={[
        styles.wrap,
        { borderRadius: cornerRadius },
        height ? { height } : { aspectRatio },
      ]}>
      {shots.map((uri, index) => (
        <Image
          key={`${uri}-${index}`}
          source={{ uri }}
          style={[styles.tile, tileStyle(index)]}
          resizeMode="cover"
          transition={100}
        />
      ))}
      {showCount && photos.length > 1 && (
        <View style={styles.badge}>
          <Ionicons name="images" size={11} color="#FFFFFF" />
          <Txt preset="caption" color="#FFFFFF" style={styles.badgeText}>
            {photos.length}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden', backgroundColor: '#00000010' },
  tile: { position: 'absolute', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  badgeText: { fontFamily: 'NunitoBold' },
});
