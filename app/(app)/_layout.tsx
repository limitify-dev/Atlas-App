import { Redirect, Slot } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function AppLayout() {
  const { session, isLoading } = useAuth();

  if (isLoading) return null;

  // If no session, go to login
  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Slot />;
}
