import { useAuth } from '@/context/AuthContext';
import { StatusBar, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Home() {
  const { signOut } = useAuth();

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Logout failed:', error);
      throw error;
    }
  };
  return (
    <>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView className="flex-1 items-center justify-center bg-gray-50">
        <Text className="text-lg text-gray-600">This is your main feed or dashboard.</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text className="mt-4 text-blue-500">Logout</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </>
  );
}
