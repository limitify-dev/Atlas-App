import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export default function ActivityItem({
  title,
  time,
  desc,
  icon,
  iconColor,
  isLast,
  onPress,
}: any) {
  const { palette, isDark } = useTheme();
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      className="flex-row items-center p-4"
      style={
        !isLast
          ? {
              borderBottomWidth: 1,
              borderBottomColor: isDark ? palette.border : '#F9FAFB',
            }
          : undefined
      }
      {...(onPress ? { onPress, activeOpacity: 0.75 } : {})}
    >
      <View className="mr-4">
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <View className="flex-1">
        <Text className="font-n-semibold" style={{ color: palette.text }} numberOfLines={1}>
          {title}
        </Text>
        {desc ? (
          <Text className="mt-0.5 font-n-regular text-xs" style={{ color: palette.textMuted }} numberOfLines={2}>
            {desc}
          </Text>
        ) : null}
        <Text className="text-xs" style={{ color: palette.textMuted }}>
          {time}
        </Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={palette.textMuted} /> : null}
    </Wrapper>
  );
}
