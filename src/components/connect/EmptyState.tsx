import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { PrimaryButton } from './Button';
import { Txt } from './Text';
import { spacing } from './tokens';

export interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.root}>
      <View style={[styles.iconWrap, { backgroundColor: palette.cardSoft }]}>
        <Ionicons name={icon} size={30} color={palette.textMuted} />
      </View>
      <Txt preset="headline" center>
        {title}
      </Txt>
      {!!body && (
        <Txt preset="footnote" color="textMuted" center style={styles.body}>
          {body}
        </Txt>
      )}
      {action && (
        <PrimaryButton label={action.label} onPress={action.onPress} style={styles.action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: 72,
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  body: { marginTop: spacing.xs, maxWidth: 280 },
  action: { marginTop: spacing.lg },
});
