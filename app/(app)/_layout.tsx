// app/(app)/_layout.tsx
import { Redirect, Slot, useSegments } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function AppLayout() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();

  if (isLoading) {
    return null; // or a loading indicator
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  // Get role and userType safely
  const userRoleRaw = session.user?.role;
  const userTypeRaw = session.user?.userType;

  if (!userRoleRaw) {
    console.warn('No role found in session');
    return <Redirect href="/(auth)/login" />;
  }

  const userRole = userRoleRaw.toLowerCase();
  const userType = userTypeRaw ? userTypeRaw.toLowerCase() : '';

  // Valid roles that can be used for routing
  const validRoles = ['admin', 'parent', 'dm'];

  // Determine which role to use for routing
  let effectiveRole: string;

  if (userRole === 'user') {
    // If role is USER, fall back to userType
    if (!userType || !validRoles.includes(userType)) {
      return <Redirect href="/(auth)/login" />;
    }
    effectiveRole = userType;
  } else {
    // Use the role directly
    if (!validRoles.includes(userRole)) {
      return <Redirect href="/(auth)/login" />;
    }
    effectiveRole = userRole;
  }

  // The role group name (folder name)
  const roleGroup = `(${effectiveRole})`;

  const isInCorrectRoleGroup = segments.at(1) === roleGroup;

  // If we are already in the correct role group → render the children
  if (isInCorrectRoleGroup) {
    return <Slot />;
  }

  return <Redirect href={`/(app)/${roleGroup}`} />;
}
