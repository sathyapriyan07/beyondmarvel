import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { adminApi, ApiError } from '../lib/api';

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
  const location = useLocation();
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const [restoreAttempted, setRestoreAttempted] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    if (!isAdminRoute) {
      setRestoreAttempted(false);
      return;
    }
    if (token) {
      setRestoreAttempted(true);
      return;
    }

    let active = true;
    setRestoreAttempted(false);
    setAuthError(null);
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
        if (!(err instanceof ApiError && err.status === 401)) {
          setAuthError(err instanceof Error ? err.message : 'Unable to restore the administrator session.');
        }
      })
      .finally(() => {
        if (active) setRestoreAttempted(true);
      });

    return () => {
      active = false;
    };
  }, [isAdminRoute, token]);

  const isRestoring = isAdminRoute && !restoreAttempted;

  const login = async (email: string, password: string) => {
    const res = await adminApi.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    setAuthError(null);
  };

  const bootstrap = async (email: string, password: string, displayName?: string) => {
    const res = await adminApi.bootstrap({ email, password, displayName });
    setToken(res.token);
    setUser(res.user);
    setAuthError(null);
  };

  const updateUser = (nextUser: AdminUser) => {
    setUser(nextUser);
  };

  const logout = async () => {
    await adminApi.logout();
    setToken(null);
    setUser(null);
    setAuthError(null);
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
