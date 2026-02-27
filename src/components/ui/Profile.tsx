import { Ionicons } from '@expo/vector-icons';
import { View, Text } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export function ProfileInfo({ label, value, icon }: any) {
  const { palette, isDark } = useTheme();
  return (
    <View
      className="w-[30%] items-center rounded-3xl p-4"
      style={{
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.card,
        shadowColor: isDark ? '#000000' : '#94A3B8',
        shadowOpacity: isDark ? 0.25 : 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      }}>
      <Ionicons name={icon} size={18} color={palette.primary} />
      <Text className="mt-2 font-n-bold text-[10px] uppercase" style={{ color: palette.textMuted }}>
        {label}
      </Text>
      <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
        {value}
      </Text>
    </View>
  );
}

export function ProfileRow({ icon, label, value }: any) {
  const { palette } = useTheme();
  return (
    <View
      className="mb-4 flex-row items-center rounded-xl p-5"
      style={{ backgroundColor: palette.card }}>
      <View
        className="mr-4 h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: palette.chip }}>
        <Ionicons name={icon} size={20} color={palette.primary} />
      </View>
      <View>
        <Text className="font-n-bold text-xs uppercase" style={{ color: palette.textMuted }}>
          {label}
        </Text>
        <Text className="font-n-semibold text-base" style={{ color: palette.text }}>
          {value}
        </Text>
      </View>
    </View>
  );
}
