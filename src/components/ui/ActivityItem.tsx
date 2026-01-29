import { Ionicons } from '@expo/vector-icons';
import { View, Text } from 'react-native';

export default function ActivityItem({ title, time, icon, iconColor, isLast }: any) {
  return (
    <View className={`flex-row items-center p-4 ${!isLast ? 'border-b border-gray-50' : ''}`}>
      <View className="mr-4">
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <View className="flex-1">
        <Text className="font-semibold text-gray-800">{title}</Text>
        <Text className="text-xs text-gray-400">{time}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
    </View>
  );
}
