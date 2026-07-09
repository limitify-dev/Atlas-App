import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useNotificationBadge } from '@/hooks/useNotificationBadge';
import '../global.css';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { Montserrat_900Black } from '@expo-google-fonts/montserrat';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 2,
    },
  },
});
function RootLayout() {
  const { session, isLoading } = useAuth();
  usePushNotifications();
  useNotificationBadge();
  const [fontsLoaded] = useFonts({
    Cabinet: require('../assets/fonts/CabinetGrotesk-Variable.ttf'),
    'Cabinet-Medium': require('../assets/fonts/CabinetGrotesk-Medium.ttf'),
    'Cabinet-Bold': require('../assets/fonts/CabinetGrotesk-Bold.ttf'),
    'Cabinet-ExtraBold': require('../assets/fonts/CabinetGrotesk-Extrabold.ttf'),
    'Cabinet-Black': require('../assets/fonts/CabinetGrotesk-Black.ttf'),
    Nunito: Nunito_400Regular,
    NunitoMedium: Nunito_500Medium,
    NunitoSemiBold: Nunito_600SemiBold,
    NunitoBold: Nunito_700Bold,
    NunitoExtraBold: Nunito_800ExtraBold,
    NunitoBlack: Nunito_900Black,
    MontserratBlack: Montserrat_900Black,
  });

  const router = useRouter();

  useEffect(() => {
    if (isLoading || !fontsLoaded) return;

    if (!session) {
      router.replace('/(auth)/login');
    } else {
      const role =
        session.user?.role?.toLowerCase() === 'user' ? session.user?.userType : session.user?.role;
      if (role?.toLowerCase() === 'parent') {
        router.replace('/(app)/parent');
      } else if (role) {
        router.replace(`/(app)/(${role.toLowerCase()})`);
      }
    }
    SplashScreen.hideAsync();
  }, [session, isLoading, fontsLoaded]);

  if (isLoading || !fontsLoaded) {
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
            animation: 'fade',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(dm-modal)/chat"
          options={{
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(dm-modal)/contacts"
          options={{
            animation: 'slide_from_bottom',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(dm-modal)/edit_profile"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
            gestureEnabled: true,
          }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}

export default function RootLayoutWithProvider() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <SocketProvider>
              <RootLayout />
            </SocketProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
