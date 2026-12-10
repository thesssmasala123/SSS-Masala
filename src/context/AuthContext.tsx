import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser, SavedAddress } from '../types/store';

interface AuthResult {
  ok: boolean;
  user?: AuthUser;
  error?: string;
  fieldErrors?: Record<string, string>;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  needsOwnerSetup: boolean;
  databaseConnected: boolean;
  isStaffOrAdmin: boolean;
  isAdmin: boolean;
  login: (
    email: string,
    password: string,
    options?: { portal?: 'admin' | 'store' },
  ) => Promise<AuthResult>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<AuthResult>;
  setupInitialOwner: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  updateProfile: (payload: {
    fullName?: string;
    phone?: string;
    savedAddresses?: SavedAddress[];
  }) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsOwnerSetup, setNeedsOwnerSetup] = useState(false);
  const [databaseConnected, setDatabaseConnected] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const [meRes, setupRes] = await Promise.all([
        fetch('/api/auth/me', { credentials: 'include' }),
        fetch('/api/auth/setup-status', { credentials: 'include' }),
      ]);
      if (meRes.ok) {
        const meJson = (await meRes.json()) as { user?: AuthUser | null };
        setUser(meJson.user ?? null);
      }
      if (setupRes.ok) {
        const setupJson = (await setupRes.json()) as {
          needsOwnerSetup?: boolean;
          databaseConnected?: boolean;
        };
        setNeedsOwnerSetup(Boolean(setupJson.needsOwnerSetup));
        setDatabaseConnected(Boolean(setupJson.databaseConnected));
      }
    } catch {
      // Keep safe unauthenticated state when API is unreachable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const submitAuthEndpoint = useCallback(
    async (endpoint: string, body: unknown): Promise<AuthResult> => {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(body),
        });
        const json = (await res.json().catch(() => ({}))) as {
          user?: AuthUser;
          error?: string;
          fieldErrors?: Record<string, string>;
        };
        if (!res.ok || !json.user) {
          return {
            ok: false,
            error: json.error ?? 'Authentication request failed.',
            fieldErrors: json.fieldErrors,
          };
        }
        setUser(json.user);
        if (endpoint === '/api/auth/setup-owner' || json.user.role === 'admin') {
          setNeedsOwnerSetup(false);
        }
        return { ok: true, user: json.user };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server.' };
      }
    },
    [],
  );

  const login = useCallback(
    (email: string, password: string, options?: { portal?: 'admin' | 'store' }) =>
      submitAuthEndpoint('/api/auth/login', {
        email,
        password,
        ...(options?.portal ? { portal: options.portal } : {}),
      }),
    [submitAuthEndpoint],
  );

  const register = useCallback(
    (payload: { fullName: string; email: string; password: string; phone?: string }) =>
      submitAuthEndpoint('/api/auth/register', payload),
    [submitAuthEndpoint],
  );

  const setupInitialOwner = useCallback(
    (payload: { fullName: string; email: string; password: string; phone?: string }) =>
      submitAuthEndpoint('/api/auth/setup-owner', payload),
    [submitAuthEndpoint],
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Clear local session regardless
    }
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (payload: {
      fullName?: string;
      phone?: string;
      savedAddresses?: SavedAddress[];
    }): Promise<AuthResult> => {
      try {
        const res = await fetch('/api/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !json.user) {
          return { ok: false, error: json.error ?? 'Could not update profile.' };
        }
        setUser(json.user);
        return { ok: true, user: json.user };
      } catch {
        return { ok: false, error: 'Unable to update profile.' };
      }
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      needsOwnerSetup,
      databaseConnected,
      isStaffOrAdmin: user?.role === 'shop_staff' || user?.role === 'admin',
      isAdmin: user?.role === 'admin',
      login,
      register,
      setupInitialOwner,
      logout,
      refreshSession,
      updateProfile,
    }),
    [
      user,
      isLoading,
      needsOwnerSetup,
      databaseConnected,
      login,
      register,
      setupInitialOwner,
      logout,
      refreshSession,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
