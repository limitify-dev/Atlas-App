import { Ionicons } from '@expo/vector-icons';
import { View, Text } from 'react-native';

export default function StatCard({ title, value, icon, color }: any) {
  return (
    <View className="mb-2 w-48 rounded-3xl bg-white p-4">
      <View className={`${color} mb-3 h-10 w-10 items-center justify-center rounded-2xl`}>
        <Ionicons name={icon} size={20} color="white" />
      </View>
      <Text className="text-sm font-medium text-gray-500">{title}</Text>
      <Text className="mt-1 text-xl font-bold text-gray-900">{value}</Text>
    </View>
  );
}
