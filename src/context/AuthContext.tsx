import React, { createContext, useContext, useState } from 'react';
import { adminApi } from '../lib/api';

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
  login: (email: string, password: string) => Promise<void>;
  bootstrap: (email: string, password: string, displayName?: string) => Promise<void>;
  updateUser: (user: AdminUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Held strictly in React memory (never persisted in localStorage or sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);

  const login = async (email: string, password: string) => {
    const res = await adminApi.login({ email, password });
    setToken(res.token);
    setUser(res.user);
  };

  const bootstrap = async (email: string, password: string, displayName?: string) => {
    const res = await adminApi.bootstrap({ email, password, displayName });
    setToken(res.token);
    setUser(res.user);
  };

  const updateUser = (nextUser: AdminUser) => {
    setUser(nextUser);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, isAuthenticated: Boolean(token), login, bootstrap, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AuthProvider');
  return ctx;
}
