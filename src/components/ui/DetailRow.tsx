import { View, Text } from 'react-native';

export default function DetailRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View className={`flex-row justify-between py-4 ${!last ? 'border-b border-gray-200/50' : ''}`}>
      <Text className="font-n-bold text-gray-400">{label}</Text>
      <Text className="font-n-black text-gray-900">{value}</Text>
    </View>
  );
}
