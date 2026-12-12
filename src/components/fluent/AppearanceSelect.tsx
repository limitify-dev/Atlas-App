import React, { useState } from 'react';
import { LayoutAnimation, Platform, TouchableOpacity, UIManager, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeMode, useTheme } from '@/context/ThemeContext';
import { T, shadow, space, tick } from './index';

const THEMES: { mode: ThemeMode; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { mode: 'light', label: 'Light', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Dark', icon: 'moon-outline' },
  { mode: 'system', label: 'Device', icon: 'phone-portrait-outline' },
];

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

/** Light / Dark / Device chooser: a dropdown that expands inside its own card. */
export function AppearanceSelect() {
  const { palette, isDark, mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const current = THEMES.find((t) => t.mode === mode) ?? THEMES[2];
  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    setOpen((o) => !o);
  };
  return (
    <View style={[{ borderRadius: 14, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' }, shadow(1, isDark)]}>
      <TouchableOpacity
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Appearance"
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
        <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primarySoft }}>
          <Ionicons name={current.icon} size={17} color={palette.primary} />
        </View>
        <T variant="body" style={{ flex: 1 }}>{current.label}</T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={palette.textMuted} />
      </TouchableOpacity>
      {open
        ? THEMES.map((t) => {
            const on = t.mode === mode;
            return (
              <View key={t.mode}>
                <View style={{ height: 1, backgroundColor: palette.cardBorder, marginLeft: space.lg }} />
                <TouchableOpacity
                  activeOpacity={0.7}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    tick();
                    setMode(t.mode);
                    toggle();
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg }}>
                  <View style={{ width: 32, alignItems: 'center' }}>
                    <Ionicons name={t.icon} size={18} color={on ? palette.primary : palette.textSecondary} />
                  </View>
                  <T variant="body" style={{ flex: 1, fontWeight: on ? '600' : '400', color: on ? palette.primary : palette.text }}>{t.label}</T>
                  {on ? <Ionicons name="checkmark" size={20} color={palette.primary} /> : null}
                </TouchableOpacity>
              </View>
            );
          })
        : null}
    </View>
  );
}
