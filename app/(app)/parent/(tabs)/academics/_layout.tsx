import { Stack } from 'expo-router';

export default function AcademicsStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="student" />
      <Stack.Screen name="subjects" />
      <Stack.Screen name="attendance" />
      <Stack.Screen name="discipline" />
      <Stack.Screen name="exam-schedule" />
      <Stack.Screen name="report-cards" />
      <Stack.Screen name="awards" />
      <Stack.Screen name="courses" />
      <Stack.Screen name="consultation-day" />
    </Stack>
  );
}
