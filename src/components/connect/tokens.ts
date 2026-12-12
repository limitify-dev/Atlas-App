/**
 * Atlas Connect design tokens.
 *
 * One spacing rhythm, one type scale, one set of radii and shadows — so every
 * Connect surface (announcements, events, moments, polls, messages) reads as the
 * same product. Modelled on Apple's HIG: content first, generous whitespace,
 * a single clear hierarchy. Values map onto the fonts the app already loads
 * (Cabinet Grotesk for display, Nunito for text) rather than inventing new ones.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/* ── Spacing ─────────────────────────────────────────────────────────────── */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  /** Gap between major screen sections. */
  section: 40,
} as const;

/* ── Radii ──────────────────────────────────────────────────────────────── */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  /** Default card corner. */
  card: 18,
  xl: 22,
  /** Fully rounded — pills, avatars. */
  pill: 999,
} as const;

/* ── Motion ─────────────────────────────────────────────────────────────── */
export const duration = {
  fast: 140,
  base: 220,
  slow: 320,
} as const;

/** Apple's standard ease — used for every Connect micro-interaction. */
export const easing = [0.25, 0.1, 0.25, 1] as const;

/* ── Touch targets ──────────────────────────────────────────────────────── */
/** Minimum tappable size (HIG: 44pt). Use as `minHeight`/`minWidth` or hitSlop. */
export const MIN_TARGET = 44;
export const hitSlop = { top: 10, bottom: 10, left: 10, right: 10 } as const;

/* ── Elevation (depth) ──────────────────────────────────────────────────── */
type Shadow = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

export const elevation = {
  none: {} as Shadow,
  /** Resting card — barely there, just enough to lift off the background. */
  card: Platform.select({
    ios: {
      shadowColor: '#0B1220',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
    },
    android: { elevation: 2 },
    default: {},
  }) as Shadow,
  /** Lifted — sheets, popovers, the create menu. */
  lifted: Platform.select({
    ios: {
      shadowColor: '#0B1220',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.14,
      shadowRadius: 28,
    },
    android: { elevation: 12 },
    default: {},
  }) as Shadow,
} as const;

/* ── Type scale ─────────────────────────────────────────────────────────── */
/**
 * Named presets, Apple-style. `hero`/`largeTitle`/`title` use Cabinet Grotesk
 * (the app's display face); everything from `headline` down uses Nunito.
 * Each preset is a complete TextStyle — never combine two.
 */
export const type = {
  hero: {
    fontFamily: 'Cabinet-ExtraBold',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.4,
  },
  largeTitle: {
    fontFamily: 'Cabinet-Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  title: {
    fontFamily: 'Cabinet-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  headline: {
    fontFamily: 'NunitoBold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  body: {
    fontFamily: 'Nunito',
    fontSize: 16,
    lineHeight: 22,
  },
  callout: {
    fontFamily: 'Nunito',
    fontSize: 15,
    lineHeight: 20,
  },
  subhead: {
    fontFamily: 'NunitoSemiBold',
    fontSize: 14,
    lineHeight: 19,
  },
  footnote: {
    fontFamily: 'Nunito',
    fontSize: 13,
    lineHeight: 18,
  },
  caption: {
    fontFamily: 'Nunito',
    fontSize: 12,
    lineHeight: 16,
  },
  /** Uppercase eyebrow / section label. */
  label: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TextStyle>;

export type TypePreset = keyof typeof type;
