import React from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { type, type TypePreset } from './tokens';

type ColorToken = 'text' | 'textMuted' | 'primary' | 'danger' | 'warning' | 'success';

export interface TxtProps extends TextProps {
  /** Type-scale preset. Defaults to `body`. Never stack two presets. */
  preset?: TypePreset;
  /** Palette token or a literal colour. Defaults to `text`. */
  color?: ColorToken | (string & {});
  center?: boolean;
}

/**
 * Themed text locked to the Connect type scale. Use instead of raw <Text> on
 * Connect surfaces so hierarchy and colour stay consistent.
 */
export function Txt({ preset = 'body', color = 'text', center, style, ...rest }: TxtProps) {
  const { palette } = useTheme();
  const resolved =
    color in palette ? (palette as Record<string, string>)[color] : (color as string);

  return (
    <RNText
      {...rest}
      style={[
        type[preset] as TextStyle,
        { color: resolved },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
