// app/_layout.tsx
// At the very top of app/_layout.tsx (or in a global init file)
import { LogBox } from 'react-native';

// Silence the specific deprecation warning from Expo Router / RN
LogBox.ignoreLogs([
  'SafeAreaView has been deprecated',
  'SafeAreaView.*react-native-safe-area-context',
  // Optional: silence more if needed
  'ViewPropTypes will be removed',
]);

import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import '../global.css';
import { SafeAreaProvider } from 'react-native-safe-area-context';

SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const { session, isLoading } = useAuth();

  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!session) {
      router.replace('/(auth)/login');
    } else {
      const role = session.user?.role === 'user' ? session.user?.userType : session.user?.role;

      router.replace(`/(app)/(${role.toLowerCase()})`);
    }
    SplashScreen.hideAsync();
  }, [session, isLoading]);

  if (isLoading) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
        {/* <Stack.Screen name='(app)/settings' /> */}
        <Stack.Screen
          name="(dm-modal)/student-detail"
          options={{
            animation: 'fade', // or 'fade_from_bottom'
            gestureEnabled: true, // iOS swipe-down to dismiss
          }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}

export default function RootLayoutWithProvider() {
  return (
    <AuthProvider>
      <RootLayout />
    </AuthProvider>
  );
}
