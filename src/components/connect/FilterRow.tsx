import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Chip } from './Chip';
import { spacing } from './tokens';

export interface FilterItem {
  key: string;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Fill colour when selected (e.g. an event category colour). */
  tint?: string;
}

export interface FilterRowProps {
  items: FilterItem[];
  activeKey: string;
  onChange: (key: string) => void;
}

/** One horizontal rail of filter chips. Replaces the per-screen chip rows. */
export function FilterRow({ items, activeKey, onChange }: FilterRowProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}>
      {items.map((item) => (
        <Chip
          key={item.key}
          label={item.label}
          icon={item.icon}
          tint={item.tint}
          active={item.key === activeKey}
          onPress={() => onChange(item.key)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 4,
    gap: spacing.sm,
  },
});
