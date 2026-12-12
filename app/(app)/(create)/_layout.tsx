import { Stack } from 'expo-router';

/**
 * Shared authoring stack — the composers every role posts through
 * (Moments Studio, Poll composer). Reached via the Create sheet.
 */
export default function CreateLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_bottom' }}>
      <Stack.Screen name="moment" />
      <Stack.Screen name="poll" />
    </Stack>
  );
}
