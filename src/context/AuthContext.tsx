// src/context/AuthContext.tsx
import {
  createContext,
  useContext,
  useMemo,
  useEffect,
  useState,
  useCallback,
  type PropsWithChildren,
} from 'react';
import { useStorageState } from '@/lib/useStorageState';
import { AuthService } from '@/api/services/auth.service';
import { apiClient } from '@/api/client';
import type { User } from '@/types/api';
import * as SecureStore from 'expo-secure-store';
import { isRoleAllowedInApp, APP_UNSUPPORTED_ROLE_MESSAGE } from '@/lib/roleAccess';

type Session = {
  token: string;
  user: User;
} | null;

interface AuthContextType {
  signIn: (identifier: string, password: string, options?: SignInOptions) => Promise<void>;
  loginWithRememberedAccount: (accountId: string) => Promise<void>;
  signOut: () => Promise<void>;
  session: Session;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  rememberedAccounts: RememberedAccount[];
  isRememberedAccountsLoading: boolean;
  forgetRememberedAccount: (accountId: string) => Promise<void>;
  clearRememberedAccounts: () => Promise<void>;
}

export interface RememberedAccount {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  role: string;
  lastUsedAt: string;
  hasSavedLoginDetails: boolean;
}

interface SignInOptions {
  saveLoginDetails?: boolean;
}

interface RememberedAccountSession {
  identifier?: string;
  password?: string;
  savedAt: string;
}

const REMEMBERED_ACCOUNTS_KEY = 'rememberedAccounts';
const REMEMBERED_ACCOUNT_SESSIONS_KEY = 'rememberedAccountSessions';

const AuthContext = createContext<AuthContextType>({
  signIn: async () => {
    throw new Error('signIn not implemented');
  },
  loginWithRememberedAccount: async () => {
    throw new Error('loginWithRememberedAccount not implemented');
  },
  signOut: async () => {
    throw new Error('signOut not implemented');
  },
  session: null,
  isLoading: true,
  refreshUser: async () => {
    throw new Error('refreshUser not implemented');
  },
  rememberedAccounts: [],
  isRememberedAccountsLoading: true,
  forgetRememberedAccount: async () => {
    throw new Error('forgetRememberedAccount not implemented');
  },
  clearRememberedAccounts: async () => {
    throw new Error('clearRememberedAccounts not implemented');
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
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccount[]>([]);
  const [rememberedSessions, setRememberedSessions] = useState<Record<string, RememberedAccountSession>>({});
  const [isRememberedAccountsLoading, setIsRememberedAccountsLoading] = useState(true);

  const persistRememberedAccounts = useCallback(async (accounts: RememberedAccount[]) => {
    try {
      if (accounts.length === 0) {
        await SecureStore.deleteItemAsync(REMEMBERED_ACCOUNTS_KEY);
        return;
      }
      await SecureStore.setItemAsync(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch (error) {
      console.error('Failed to persist remembered accounts:', error);
    }
  }, []);

  const persistRememberedSessions = useCallback(
    async (sessions: Record<string, RememberedAccountSession>) => {
      try {
        if (Object.keys(sessions).length === 0) {
          await SecureStore.deleteItemAsync(REMEMBERED_ACCOUNT_SESSIONS_KEY);
          return;
        }
        await SecureStore.setItemAsync(REMEMBERED_ACCOUNT_SESSIONS_KEY, JSON.stringify(sessions));
      } catch (error) {
        console.error('Failed to persist remembered sessions:', error);
      }
    },
    []
  );

  useEffect(() => {
    async function loadRememberedAccounts() {
      try {
        const [accountsRaw, sessionsRaw] = await Promise.all([
          SecureStore.getItemAsync(REMEMBERED_ACCOUNTS_KEY),
          SecureStore.getItemAsync(REMEMBERED_ACCOUNT_SESSIONS_KEY),
        ]);

        const parsedAccounts = accountsRaw ? JSON.parse(accountsRaw) : [];
        const validAccounts = Array.isArray(parsedAccounts)
          ? parsedAccounts.filter(
              (item) =>
                item &&
                typeof item.id === 'string' &&
                typeof item.email === 'string' &&
                typeof item.name === 'string'
            )
          : [];

        const parsedSessions = sessionsRaw ? JSON.parse(sessionsRaw) : {};
        const validSessions =
          parsedSessions && typeof parsedSessions === 'object' ? parsedSessions : {};

        setRememberedSessions(validSessions);

        setRememberedAccounts(
          validAccounts
            .map((account) => ({
              ...account,
              hasSavedLoginDetails: Boolean(
                validSessions[account.id]?.identifier && validSessions[account.id]?.password
              ),
            }))
            .sort((a, b) => new Date(b.lastUsedAt).getTime() - new Date(a.lastUsedAt).getTime())
        );
      } catch (error) {
        console.error('Failed to load remembered accounts:', error);
        setRememberedAccounts([]);
        setRememberedSessions({});
      } finally {
        setIsRememberedAccountsLoading(false);
      }
    }

    loadRememberedAccounts();
  }, []);

  const rememberSignedInAccount = useCallback(
    async (
      signedInUser: User,
      saveLoginDetails: boolean,
      credentials?: { identifier: string; password: string }
    ) => {
      const nowIso = new Date().toISOString();
      const canSaveLoginDetails = Boolean(
        saveLoginDetails &&
          (credentials?.identifier || rememberedSessions[signedInUser.id]?.identifier) &&
          (credentials?.password || rememberedSessions[signedInUser.id]?.password)
      );

      const account: RememberedAccount = {
        id: signedInUser.id,
        email: signedInUser.email,
        name: signedInUser.name,
        avatar: signedInUser.avatar || null,
        role: signedInUser.role,
        lastUsedAt: nowIso,
        hasSavedLoginDetails: canSaveLoginDetails,
      };

      setRememberedAccounts((prev) => {
        const withoutCurrent = prev.filter(
          (item) => item.id !== account.id && item.email !== account.email
        );
        const next = [account, ...withoutCurrent].slice(0, 8);
        persistRememberedAccounts(next);
        return next;
      });

      setRememberedSessions((prev) => {
        const next = { ...prev };
        if (canSaveLoginDetails) {
          const previousSession = prev[signedInUser.id];
          next[signedInUser.id] = {
            identifier: credentials?.identifier || previousSession?.identifier,
            password: credentials?.password || previousSession?.password,
            savedAt: nowIso,
          };
        } else {
          delete next[signedInUser.id];
        }
        persistRememberedSessions(next);
        return next;
      });
    },
    [persistRememberedAccounts, persistRememberedSessions, rememberedSessions]
  );

  const forgetRememberedAccount = useCallback(
    async (accountId: string) => {
      setRememberedAccounts((prev) => {
        const next = prev.filter((account) => account.id !== accountId);
        persistRememberedAccounts(next);
        return next;
      });
      setRememberedSessions((prev) => {
        const next = { ...prev };
        delete next[accountId];
        persistRememberedSessions(next);
        return next;
      });
    },
    [persistRememberedAccounts, persistRememberedSessions]
  );

  const clearRememberedAccounts = useCallback(async () => {
    setRememberedAccounts([]);
    setRememberedSessions({});
    await persistRememberedAccounts([]);
    await persistRememberedSessions({});
  }, [persistRememberedAccounts, persistRememberedSessions]);

  const signOut = useCallback(async () => {
    try {
      await AuthService.signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    } finally {
      setUser(null);
      setToken(null);
    }
  }, [setToken]);

  // The API client force-clears storage (and navigates to /login) when a
  // refresh token is genuinely rejected. Mirror that here so `session`
  // doesn't stay stale/truthy after storage has already been wiped.
  useEffect(() => {
    return apiClient.onUnauthorized(() => {
      setUser(null);
      setToken(null);
    });
  }, [setToken]);

  const loginWithRememberedAccount = useCallback(
    async (accountId: string) => {
      const savedSession = rememberedSessions[accountId];
      if (!savedSession?.identifier || !savedSession?.password) {
        throw new Error('Saved login details are unavailable for this account.');
      }

      let userData: User;
      try {
        userData = await AuthService.signIn(savedSession.identifier, savedSession.password);
      } catch {
        setRememberedSessions((prev) => {
          const next = { ...prev };
          delete next[accountId];
          persistRememberedSessions(next);
          return next;
        });
        setRememberedAccounts((prev) => {
          const next = prev.map((account) =>
            account.id === accountId ? { ...account, hasSavedLoginDetails: false } : account
          );
          persistRememberedAccounts(next);
          return next;
        });
        throw new Error('Saved login is no longer valid. Please sign in once to re-save details.');
      }

      // The credentials themselves were fine — this is a role-eligibility
      // rejection, not a stale-password situation, so the saved login
      // details stay intact and the real reason is surfaced as-is.
      if (!isRoleAllowedInApp(userData.role, userData.staffRole)) {
        await AuthService.signOut().catch(() => {});
        throw new Error(APP_UNSUPPORTED_ROLE_MESSAGE);
      }

      const storedToken = await AuthService.getToken();
      setUser(userData);
      setToken(storedToken);
      await rememberSignedInAccount(userData, true, {
        identifier: savedSession.identifier,
        password: savedSession.password,
      });
    },
    [
      rememberedSessions,
      persistRememberedSessions,
      persistRememberedAccounts,
      rememberSignedInAccount,
      setToken,
    ]
  );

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
          } catch (error: any) {
            console.error('Failed to refresh user:', error);
            // Handle both axios-style errors (error.response.status) and plain ApiError objects (error.status)
            const status = error?.response?.status ?? error?.status;
            if (status === 401) {
              console.warn('Token refresh failed, signing out');
              await signOut();
            }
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
  }, [token, signOut]);

  const session = useMemo<Session>(() => {
    if (!token || !user) return null;
    return {
      token,
      user,
    };
  }, [token, user]);

  const isLoading = isLoadingToken || isLoadingUser;

  const signIn = useCallback(async (identifier: string, password: string, options?: SignInOptions) => {
    try {
      const userData = await AuthService.signIn(identifier, password);

      // This app is intentionally scoped to a subset of roles (see
      // roleAccess.ts) — reject and fully undo the sign-in for anyone
      // else, rather than leaving them stuck on a blank/broken route.
      if (!isRoleAllowedInApp(userData.role, userData.staffRole)) {
        await AuthService.signOut().catch(() => {});
        throw new Error(APP_UNSUPPORTED_ROLE_MESSAGE);
      }

      setUser(userData);
      const storedToken = await AuthService.getToken();
      setToken(storedToken);
      await rememberSignedInAccount(userData, options?.saveLoginDetails ?? false, {
        identifier: identifier.trim(),
        password,
      });
    } catch (error) {
      throw error;
    }
  }, [rememberSignedInAccount, setToken]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const freshUser = await AuthService.refreshUser();
      setUser(freshUser);
    } catch (error) {
      console.error('Failed to refresh user:', error);
      throw error;
    }
  }, [token]);

  const value = useMemo(
    () => ({
      signIn,
      loginWithRememberedAccount,
      signOut,
      session,
      isLoading,
      refreshUser,
      rememberedAccounts,
      isRememberedAccountsLoading,
      forgetRememberedAccount,
      clearRememberedAccounts,
    }),
    [
      signIn,
      loginWithRememberedAccount,
      signOut,
      session,
      isLoading,
      refreshUser,
      rememberedAccounts,
      isRememberedAccountsLoading,
      forgetRememberedAccount,
      clearRememberedAccounts,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
