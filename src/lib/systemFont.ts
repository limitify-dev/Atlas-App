import { Platform, StyleSheet, Text, TextInput } from 'react-native';

/**
 * Microsoft apps (Teams, Outlook) use the platform's own UI font: SF Pro on
 * iOS, Roboto on Android. The StyleSheets here still name the old custom
 * families (Nunito*, Cabinet*, Montserrat*), so this maps each of those names
 * onto the system font with the equivalent weight, once, for every Text and
 * TextInput — no per-screen edits.
 */
const WEIGHTS: Array<[RegExp, '400' | '500' | '600' | '700' | '800' | '900']> = [
  [/black/i, '900'],
  [/extrabold/i, '800'],
  [/semibold/i, '600'],
  [/bold/i, '700'],
  [/medium/i, '500'],
];

function mapStyle(style: unknown) {
  const flat = StyleSheet.flatten(style as any);
  const family = flat?.fontFamily as string | undefined;
  if (!family || !/^(Nunito|Cabinet|Montserrat|Noah)/i.test(family)) return style;
  const named = WEIGHTS.find(([re]) => re.test(family))?.[1];
  const { fontFamily: _drop, ...rest } = flat;
  return { ...rest, fontWeight: named ?? flat.fontWeight ?? '400', ...(Platform.OS === 'ios' ? { fontFamily: 'System' } : null) };
}

function patch(Component: any) {
  const original = Component.render;
  if (!original || Component.__systemFont) return;
  Component.__systemFont = true;
  Component.render = function (props: any, ref: any) {
    return original.call(this, { ...props, style: mapStyle(props.style) }, ref);
  };
}

patch(Text);
patch(TextInput);
