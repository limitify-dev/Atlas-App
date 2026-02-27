// app/+not-found.tsx
import { Link, Stack } from 'expo-router';
import { Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />

      <SafeAreaView className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-6xl font-n-bold text-gray-900">404</Text>

        <Text className="mt-4 text-lg text-gray-600 text-center">
          The page you’re looking for doesn’t exist.
        </Text>

        <Link href="/" asChild>
          <Pressable className="mt-8 rounded-full bg-black px-6 py-3">
            <Text className="text-white text-sm font-n-medium">
              Go back home
            </Text>
          </Pressable>
        </Link>
      </SafeAreaView>
    </>
  );
}
