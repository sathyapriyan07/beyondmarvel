import React, { createContext, useContext, useEffect, useState } from 'react';
import { adminApi, ApiError } from '../lib/api';

const SESSION_MARKER_KEY = 'beyondmarvel-admin-session';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role?: 'super_admin' | 'admin' | 'editor';
  avatar_url?: string | null;
  bio?: string | null;
  is_active?: boolean;
  last_login_at?: string | null;
}

interface AuthContextValue {
  token: string | null;
  user: AdminUser | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<void>;
  bootstrap: (email: string, password: string, displayName?: string) => Promise<void>;
  updateUser: (user: AdminUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isRestoring, setIsRestoring] = useState(
    () => window.localStorage.getItem(SESSION_MARKER_KEY) === '1'
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem(SESSION_MARKER_KEY) !== '1') return;

    let active = true;
    adminApi
      .restoreSession()
      .then((res) => {
        if (!active) return;
        setToken(res.token);
        setUser(res.user);
        setAuthError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          window.localStorage.removeItem(SESSION_MARKER_KEY);
          return;
        }
        setAuthError(err instanceof Error ? err.message : 'Unable to restore the administrator session.');
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await adminApi.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    setAuthError(null);
    window.localStorage.setItem(SESSION_MARKER_KEY, '1');
  };

  const bootstrap = async (email: string, password: string, displayName?: string) => {
    const res = await adminApi.bootstrap({ email, password, displayName });
    setToken(res.token);
    setUser(res.user);
    setAuthError(null);
    window.localStorage.setItem(SESSION_MARKER_KEY, '1');
  };

  const updateUser = (nextUser: AdminUser) => {
    setUser(nextUser);
  };

  const logout = async () => {
    await adminApi.logout();
    setToken(null);
    setUser(null);
    setAuthError(null);
    window.localStorage.removeItem(SESSION_MARKER_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        isRestoring,
        authError,
        login,
        bootstrap,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AuthProvider');
  return ctx;
}
