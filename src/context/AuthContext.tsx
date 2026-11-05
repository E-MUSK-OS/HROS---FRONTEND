'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useRouter, usePathname } from 'next/navigation';
import { syncAuthTokenToIndexedDB, syncExistingPushSubscriptionToBackend } from '@/lib/pushManager';

export interface User {
  id: string;
  email: string;
  fullName: string;
  userCode?: string;
  userCodePrefix?: string;
  role: 'ADMIN' | 'USER';
  department?: string;
  jobTitle?: string;
  phone?: string;
  avatarUrl?: string;
  timezone?: string;
  notificationPreferences?: any;
  isSuperAdmin?: boolean;
  dateOfBirth?: string | null;
  showBirthdayToTeam?: boolean;
  adminId?: string;
}

export interface Workspace {
  workspaceName: string;
  primaryColor?: string;
  companyLogoUrl?: string;
}

interface AuthContextType {
  user: User | null;
  workspace: Workspace | null;
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  register: (data: {
    fullName: string;
    email: string;
    password: string;
    role: 'ADMIN' | 'USER' | 'MASTER_ADMIN';
    phone?: string;
    department?: string;
    jobTitle?: string;
  }) => Promise<{ requiresApproval: boolean; message: string; user?: any }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const token = localStorage.getItem('hros_token');
      const cached = localStorage.getItem('hros_cached_user');
      if (token && cached) {
        return JSON.parse(cached);
      }
    } catch {
      // ignore parse error
    }
    return null;
  });

  const [workspace, setWorkspace] = useState<Workspace | null>(() => {
    if (typeof window === 'undefined') return { workspaceName: 'HROS' };
    try {
      const cached = localStorage.getItem('hros_cached_workspace');
      if (cached) return JSON.parse(cached);
    } catch {
      // ignore parse error
    }
    return { workspaceName: 'HROS' };
  });

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const token = localStorage.getItem('hros_token');
    const cached = localStorage.getItem('hros_cached_user');
    // If not logged in, stop blocking immediately
    if (!token) return false;
    // If we have cached session, render immediately and revalidate in background
    if (token && cached) return false;
    return true;
  });

  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = useCallback(async () => {
    // If no token exists, do not send unauthenticated request to sleeping backend
    if (typeof window !== 'undefined' && !localStorage.getItem('hros_token')) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api.auth.me();
      setUser(data.user);
      if (typeof window !== 'undefined' && data.user) {
        localStorage.setItem('hros_cached_user', JSON.stringify(data.user));
      }
      if (data.workspace) {
        setWorkspace(data.workspace);
        if (typeof window !== 'undefined') {
          localStorage.setItem('hros_cached_workspace', JSON.stringify(data.workspace));
        }
      }
      if (data.token && typeof window !== 'undefined') {
        localStorage.setItem('hros_token', data.token);
        syncAuthTokenToIndexedDB(data.token).catch(() => {});
        syncExistingPushSubscriptionToBackend().catch(() => {});
      }
    } catch {
      setUser(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hros_token');
        localStorage.removeItem('hros_cached_user');
        localStorage.removeItem('hros_cached_workspace');
        syncAuthTokenToIndexedDB(null).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('hros_token');
      if (storedToken) {
        syncAuthTokenToIndexedDB(storedToken).catch(() => {});
      }
    }
  }, [refreshUser]);

  const login = async (credentials: { email: string; password: string }) => {
    const res = await api.auth.login(credentials);
    if (res.token && typeof window !== 'undefined') {
      localStorage.setItem('hros_token', res.token);
      syncAuthTokenToIndexedDB(res.token).catch(() => {});
      syncExistingPushSubscriptionToBackend().catch(() => {});
    }
    if (res.user && typeof window !== 'undefined') {
      localStorage.setItem('hros_cached_user', JSON.stringify(res.user));
    }
    setUser(res.user);
    if (res.user?.isSuperAdmin) {
      router.push('/master-admin');
    } else {
      router.push('/dashboard');
    }
  };

  const register = async (data: {
    fullName: string;
    email: string;
    password: string;
    role: 'ADMIN' | 'USER' | 'MASTER_ADMIN';
    phone?: string;
    department?: string;
    jobTitle?: string;
  }) => {
    const res = await api.auth.register(data);
    if (!res.requiresApproval && res.token) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('hros_token', res.token);
        syncAuthTokenToIndexedDB(res.token).catch(() => {});
        syncExistingPushSubscriptionToBackend().catch(() => {});
      }
      if (res.user && typeof window !== 'undefined') {
        localStorage.setItem('hros_cached_user', JSON.stringify(res.user));
      }
      setUser(res.user);
      if (res.user?.isSuperAdmin) {
        router.push('/master-admin');
      } else {
        router.push('/dashboard');
      }
    }
    return res;
  };

  const logout = async () => {
    try {
      await api.auth.logout();
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hros_token');
        localStorage.removeItem('hros_cached_user');
        localStorage.removeItem('hros_cached_workspace');
        syncAuthTokenToIndexedDB(null).catch(() => {});
      }
      setUser(null);
      router.push('/login');
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.email === 'netutechno@gmail.com');

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        loading,
        isAdmin,
        isSuperAdmin,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
