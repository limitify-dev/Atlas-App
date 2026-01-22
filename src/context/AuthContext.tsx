// src/context/AuthContext.tsx
import {
  createContext,
  useContext,
  useMemo,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { useStorageState } from '@/lib/useStorageState';
import { UserRole } from '@/types/user';
import { AuthService } from '@/api/services/auth.service';
import type { User } from '@/types/api';

type Session = {
  token: string;
  user: User;
} | null;

interface AuthContextType {
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  session: Session;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  signIn: async () => {
    throw new Error('signIn not implemented');
  },
  signOut: async () => {
    throw new Error('signOut not implemented');
  },
  session: null,
  isLoading: true,
  refreshUser: async () => {
    throw new Error('refreshUser not implemented');
  },
});

export function useAuth() {
  const value = useContext(AuthContext);
  if (value == null) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [[isLoadingToken, token], setToken] = useStorageState('sessionToken');
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  // Load user data when token exists
  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setUser(null);
        setIsLoadingUser(false);
        return;
      }

      try {
        // Get user from storage first (fast)
        const cachedUser = await AuthService.getCurrentUser();
        if (cachedUser) {
          setUser(cachedUser);
          setIsLoadingUser(false);

          // Then refresh from server in background
          try {
            const freshUser = await AuthService.refreshUser();
            setUser(freshUser);
          } catch (error) {
            console.error('Failed to refresh user:', error);
          }
        } else {
          // No cached user, fetch from server
          const freshUser = await AuthService.refreshUser();
          setUser(freshUser);
          setIsLoadingUser(false);
        }
      } catch (error) {
        console.error('Failed to load user:', error);
        // If we can't load user, clear the invalid token
        await signOut();
        setIsLoadingUser(false);
      }
    }

    loadUser();
  }, [token]);

  const session = useMemo<Session>(() => {
    if (!token || !user) return null;
    return {
      token,
      user,
    };
  }, [token, user]);

  const isLoading = isLoadingToken || isLoadingUser;

  const signIn = async (identifier: string, password: string) => {
    try {
      const userData = await AuthService.signIn(identifier, password);
      setUser(userData);
      const storedToken = await AuthService.getToken();
      setToken(storedToken);
    } catch (error) {
      console.error('Sign in failed:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await AuthService.signOut();
      setUser(null);
      setToken(null);
    } catch (error) {
      console.error('Sign out failed:', error);
      throw error;
    }
  };

  const refreshUser = async () => {
    if (!token) return;
    try {
      const freshUser = await AuthService.refreshUser();
      setUser(freshUser);
    } catch (error) {
      console.error('Failed to refresh user:', error);
      throw error;
    }
  };

  const value = useMemo(
    () => ({
      signIn,
      signOut,
      session,
      isLoading,
      refreshUser,
    }),
    [session, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
