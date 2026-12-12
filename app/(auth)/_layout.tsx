// app/(auth)/_layout.tsx
import { Stack } from 'expo-router';
import { useSystemTheme } from '@/context/ThemeContext';

export default function AuthLayout() {
  const { palette } = useSystemTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
        animation: 'fade_from_bottom',
      }}>
      <Stack.Screen name="login" />
      {/* Add others as needed */}
    </Stack>
  );
}
