import { View, Text, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Profile() {
  return (
    <>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView className="flex-1 items-center bg-gray-50 pt-12">
        <Text className="mb-2 text-2xl font-bold text-gray-800">John Doe</Text>
        <Text className="mb-8 text-base text-gray-600">@johndoe • Kigali, RW</Text>
      </SafeAreaView>
    </>
  );
}
