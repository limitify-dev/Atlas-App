import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { Txt } from './Text';
import { spacing } from './tokens';

export interface HeroStat {
  label: string;
  value: string | number;
  /** Optional emphasis colour for the number (e.g. unread count). */
  accent?: boolean;
}

export interface SectionHeroProps {
  title: string;
  subtitle?: string;
  stats?: HeroStat[];
}

/**
 * A calm screen intro — big title, a line of context, and an optional row of
 * plain stats. No gradient, no box: whitespace does the work (deference).
 */
export function SectionHero({ title, subtitle, stats }: SectionHeroProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.root}>
      <Txt preset="largeTitle">{title}</Txt>
      {!!subtitle && (
        <Txt preset="footnote" color="textMuted" style={styles.subtitle}>
          {subtitle}
        </Txt>
      )}

      {!!stats?.length && (
        <View style={styles.stats}>
          {stats.map((stat, i) => (
            <React.Fragment key={stat.label}>
              {i > 0 && <View style={[styles.divider, { backgroundColor: palette.border }]} />}
              <View>
                <Txt
                  preset="title"
                  color={stat.accent ? 'primary' : 'text'}
                  style={styles.statValue}>
                  {stat.value}
                </Txt>
                <Txt preset="caption" color="textMuted">
                  {stat.label}
                </Txt>
              </View>
            </React.Fragment>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  subtitle: { marginTop: spacing.xs },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.lg,
  },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  statValue: { marginBottom: 2 },
});
