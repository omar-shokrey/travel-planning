'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { auth, onSessionEvent } from '@/lib/api/client';
import type { User } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';

interface AuthContextValue {
  /** `null` for a guest, and while `loading`. */
  user: User | null;
  /** True until the first answer to "who is logged in?". */
  loading: boolean;
  /** Throws an `ApiError` when the API refuses. */
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  /** Asks the API again, for example after the profile changed. */
  refresh: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth needs an AuthProvider above it');
  return value;
}

/**
 * Who is logged in, for what the page shows. It protects nothing: the API
 * checks every request, and `requireRole()` checks every console page.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const current = await auth.load();
      setUser(current);
      return current;
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const current = await auth.login({ email, password });
    setUser(current);
    return current;
  }, []);

  const logout = useCallback(async () => {
    await auth.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    // No answer from the API: the visitor can go on as a guest.
    refresh().catch(() => undefined);
  }, [refresh]);

  // The page at the moment of the event, without a new listener per page.
  const currentPath = useRef(pathname);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);

  useEffect(
    () =>
      onSessionEvent((event) => {
        if (event === 'password-change') {
          router.replace('/change-password');
          return;
        }
        setUser(null);
        if (event === 'guest') {
          // A public page stays open. The server sends a private one to login.
          router.refresh();
          return;
        }
        router.replace(
          event === 'suspended'
            ? '/login?reason=suspended'
            : loginPath(currentPath.current + window.location.search),
        );
      }),
    [router],
  );

  const value = useMemo(
    () => ({ user, loading, login, logout, refresh }),
    [user, loading, login, logout, refresh],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
