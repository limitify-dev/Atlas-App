// app/(auth)/_layout.tsx
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#f9fafb' }, // light bg, or use className
        animation: 'fade_from_bottom', // smooth iOS feel
      }}>
      <Stack.Screen name="login" />
      {/* Add others as needed */}
    </Stack>
  );
}
