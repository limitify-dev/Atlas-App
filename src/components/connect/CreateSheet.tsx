import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { elevation, radius, spacing } from './tokens';

export interface CreateItem {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  description: string;
  color: string;
  onPress: () => void;
}

export interface CreateSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  items: CreateItem[];
}

/**
 * The single "make something new" surface. Mirrors the proven raw-<Text> +
 * <TouchableOpacity> idiom used by the "More" sheet in the admin layout so the
 * labels stay visible inside the RN <Modal>.
 */
export function CreateSheet({ visible, onClose, title = 'Create', items }: CreateSheetProps) {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Pressable style={[styles.overlay, { backgroundColor: palette.scrim }]} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            elevation.lifted,
            { backgroundColor: palette.card, paddingBottom: insets.bottom + spacing.lg },
          ]}
          onPress={() => {}}>
          <View style={[styles.grabber, { backgroundColor: isDark ? '#374151' : '#D1D5DB' }]} />

          <View style={styles.titleRow}>
            <View style={styles.titleCol}>
              <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>
                Choose what you want to post
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={12}
              style={[styles.close, { backgroundColor: palette.cardSoft }]}>
              <Ionicons name="close" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.list}>
            {items.map((item) => (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}. ${item.description}`}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  onClose();
                  // Let the sheet dismiss before routing.
                  setTimeout(item.onPress, Platform.OS === 'ios' ? 220 : 60);
                }}
                style={[
                  styles.row,
                  { backgroundColor: palette.cardSoft, borderColor: palette.border },
                ]}>
                <View
                  style={[
                    styles.rowIcon,
                    { backgroundColor: item.color + '22', borderColor: item.color + '44' },
                  ]}>
                  <Ionicons name={item.icon} size={24} color={item.color} />
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>{item.label}</Text>
                  <Text style={[styles.rowDescription, { color: palette.textMuted }]}>
                    {item.description}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: spacing.md - 4,
    paddingHorizontal: spacing.lg,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  titleCol: { flex: 1 },
  title: { fontSize: 22, fontFamily: 'Cabinet-Bold', letterSpacing: -0.2 },
  subtitle: { fontSize: 13, fontFamily: 'Nunito', marginTop: 2 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { marginTop: spacing.xs, gap: spacing.sm + 2 },
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 2,
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.md - 4,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  rowIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, flexShrink: 1, gap: 3 },
  rowLabel: { fontSize: 16, fontFamily: 'NunitoBold', letterSpacing: -0.1 },
  rowDescription: { fontSize: 13, fontFamily: 'Nunito', lineHeight: 18 },
});
