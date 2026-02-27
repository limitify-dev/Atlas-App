import { Ionicons } from '@expo/vector-icons';
import { View, Text } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export default function StatCard({ title, value, icon, color }: any) {
  const { palette } = useTheme();

  return (
    <View
      className="w-48 rounded-3xl p-4 "
      style={{
        backgroundColor: 'transparent',
      }}>
      <View className={`${color} mb-3 h-10 w-10 items-center justify-center rounded-2xl`}>
        <Ionicons name={icon} size={20} color="white" />
      </View>
      <Text className="font-n-medium text-sm" style={{ color: palette.textMuted }}>
        {title}
      </Text>
      <Text className="mt-1 font-n-bold text-xl" style={{ color: palette.text }}>
        {value}
      </Text>
    </View>
  );
}
