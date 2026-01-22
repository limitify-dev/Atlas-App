// app/_layout.tsx
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import '../global.css';

SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const { session, isLoading, signOut } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inAppGroup = segments[0] === '(app)';

    // Valid roles that can be used for routing
    const validRoles = ['admin', 'parent', 'dm'];
    const userRole = session?.user?.role?.toLowerCase();
    const userType = session?.user?.userType?.toLowerCase();

    if (!session) {
      // Not signed in, redirect to login
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      SplashScreen.hideAsync();
    } else {
      // Determine effective role for validation
      let effectiveRole: string | undefined;

      if (userRole === 'user') {
        // If role is USER, use userType
        effectiveRole = userType;
      } else {
        // Use role directly
        effectiveRole = userRole;
      }

      // Check if effective role is valid
      if (!effectiveRole || !validRoles.includes(effectiveRole)) {
        signOut().then(() => {
          router.replace('/(auth)/login');
        });
        return;
      }

      // Signed in with valid role
      if (inAuthGroup) {
        // User is signed in but on auth screen, redirect to app
        router.replace('/(app)');
      } else if (inAppGroup) {
        // User is in app group - let the (app)/_layout.tsx handle role-based routing
        // Just hide splash screen
        SplashScreen.hideAsync();
      } else {
        // Not in auth or app group, redirect to app
        router.replace('/(app)');
      }
    }
  }, [session, segments, isLoading, router, signOut]);

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

export default function RootLayoutWithProvider() {
  return (
    <AuthProvider>
      <RootLayout />
    </AuthProvider>
  );
}
