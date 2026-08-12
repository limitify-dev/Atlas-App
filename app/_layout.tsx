import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useNotificationBadge } from '@/hooks/useNotificationBadge';
import { ACADEMICS_STAFF_ROLES } from '@/lib/staffRoles';
import { isRoleAllowedInApp } from '@/lib/roleAccess';
import SplashOverlay from '@/components/SplashOverlay';
import '../global.css';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppState, AppStateStatus, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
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

// Tell React Query about connectivity (via NetInfo) so it pauses queries when
// offline and auto-resumes/refetches on reconnect. Without this, RN queries
// assume "always online" and fire (and fail) with no connection.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => {
    setOnline(!!(state.isConnected ?? true));
  }),
);

function createQueryClient(accountId?: string | null) {
  // Reading the identity here makes the cache's ownership explicit: the
  // memoized client below is recreated whenever this value changes.
  void accountId;
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Never retry a rate-limited request — the backend just told us to
        // back off, so retrying (even with backoff) only adds more load to
        // the endpoint that's already throttling us. Other errors still get
        // a couple of retries for transient network blips.
        retry: (failureCount, error) => {
          if ((error as { status?: number })?.status === 429) return false;
          return failureCount < 2;
        },
        // 2s meant every screen focus/remount refetched over the network
        // instead of serving the cache — 30s keeps data reasonably fresh
        // while actually acting like a cache. Screens that need tighter
        // freshness (e.g. chat) already set their own shorter staleTime.
        staleTime: 1000 * 30,
      },
    },
  });
}

function AccountQueryProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const accountId = session?.user?.id ?? null;
  const client = useMemo(() => createQueryClient(accountId), [accountId]);

  // A new authenticated identity gets a new QueryClient. No server response
  // cached for one account can ever be observed by another account.
  return (
    <QueryClientProvider client={client}>
      <Fragment key={accountId ?? 'anonymous'}>{children}</Fragment>
    </QueryClientProvider>
  );
}
function RootLayout() {
  const { session, isLoading, signOut } = useAuth();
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
  const splashHidden = useRef(false);

  // Drive React Query's focus state from AppState. Without this, RN has no
  // "window focus", so refetchOnWindowFocus never fires and — worse —
  // refetchInterval polling keeps running in the background (battery/data
  // drain). Now polling pauses when backgrounded and resumes on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (Platform.OS !== 'web') focusManager.setFocused(status === 'active');
    });
    return () => sub.remove();
  }, []);

  // SplashOverlay mirrors the native splash's look, so it's safe to hide
  // the native one as soon as we've mounted — from here on, our own
  // loading screen is what's on screen, all the way until routing below
  // is ready to swap in the real app content.
  useEffect(() => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (isLoading || !fontsLoaded) return;

    if (!session) {
      router.replace('/(auth)/login');
    } else {
      const role =
        session.user?.role?.toLowerCase() === 'user' ? session.user?.userType : session.user?.role;
      const staffRole = session.user?.staffRole || '';

      if (!isRoleAllowedInApp(role, staffRole)) {
        // Not a supported mobile portal (teacher, other staff sub-roles,
        // super-admin, ...) — this app is intentionally scoped (see
        // roleAccess.ts). Covers sessions cached from before this
        // restriction existed, not just fresh logins (those are already
        // rejected in AuthContext.signIn).
        signOut().finally(() => router.replace('/(auth)/login'));
      } else if (role?.toLowerCase() === 'parent') {
        router.replace('/(app)/parent');
      } else if (
        role?.toLowerCase() === 'staff' &&
        ACADEMICS_STAFF_ROLES.includes(staffRole.toLowerCase())
      ) {
        router.replace('/(app)/(staff-academics)');
      } else if (role?.toLowerCase() === 'admin') {
        router.replace('/(app)/(admin)');
      }
    }
  }, [session, isLoading, fontsLoaded]);

  if (isLoading || !fontsLoaded) {
    return <SplashOverlay />;
  }

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
        {/* <Stack.Screen name='(app)/settings' /> */}
        <Stack.Screen
          name="(staff-modal)/student-detail"
          options={{
            animation: 'fade',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(staff-modal)/chat"
          options={{
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(staff-modal)/contacts"
          options={{
            animation: 'slide_from_bottom',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="(staff-modal)/edit_profile"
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
        <AccountQueryProvider>
          <ThemeProvider>
            <SocketProvider>
              <RootLayout />
            </SocketProvider>
          </ThemeProvider>
        </AccountQueryProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
