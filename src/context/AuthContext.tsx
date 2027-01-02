'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getStoredAuthToken, setStoredAuthToken } from '@/lib/api';
import { useRouter, usePathname } from 'next/navigation';
import {
  getCurrentPushSubscription,
  syncAuthTokenToIndexedDB,
  syncExistingPushSubscriptionToBackend,
  unsubscribeFromPush,
} from '@/lib/pushManager';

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
  isSupervisor?: boolean;
  permissions?: string[];
  departmentSupervisor?: {
    id: string;
    fullName: string;
    userCode?: string | null;
    email: string;
    jobTitle?: string | null;
  } | null;
  dateOfBirth?: string | null;
  showBirthdayToTeam?: boolean;
  adminId?: string;
  passwordChangeCount?: number;
  lastPasswordChangedAt?: string | null;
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
  isSupervisor: boolean;
  hasPermission: (permission: string) => boolean;
  login: (credentials: { email: string; password: string; otp?: string }) => Promise<{ requiresOtp?: boolean; message?: string } | void>;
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
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>({ workspaceName: 'HROS' });
  const [loading, setLoading] = useState<boolean>(true);

  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = useCallback(async () => {
    // If no active session flag or cached user exists, skip unauthenticated request to sleeping backend
    if (
      typeof window !== 'undefined' &&
      localStorage.getItem('hros_logged_in') !== '1' &&
      !localStorage.getItem('hros_cached_user') &&
      !getStoredAuthToken()
    ) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api.auth.me();
      setUser(data.user);
      if (typeof window !== 'undefined' && data.user) {
        localStorage.setItem('hros_logged_in', '1');
        localStorage.setItem('hros_cached_user', JSON.stringify(data.user));
        if (data.token) {
          setStoredAuthToken(data.token);
          syncAuthTokenToIndexedDB(data.token).catch(() => {});
        }
      }
      if (data.workspace) {
        setWorkspace(data.workspace);
        if (typeof window !== 'undefined') {
          localStorage.setItem('hros_cached_workspace', JSON.stringify(data.workspace));
        }
      }
      if (typeof window !== 'undefined' && data.user) {
        const lastPushSync = sessionStorage.getItem('hros_push_synced');
        if (!lastPushSync) {
          sessionStorage.setItem('hros_push_synced', '1');
          syncExistingPushSubscriptionToBackend().catch(() => {});
        }
      }
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) {
        setUser(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('hros_logged_in');
          localStorage.removeItem('hros_cached_user');
          localStorage.removeItem('hros_cached_workspace');
          setStoredAuthToken(null);
          document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
          syncAuthTokenToIndexedDB(null).catch(() => {});
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const isLoggedIn = localStorage.getItem('hros_logged_in') === '1';
        const cachedUser = localStorage.getItem('hros_cached_user');
        const cachedWorkspace = localStorage.getItem('hros_cached_workspace');
        if (isLoggedIn && cachedUser) {
          setUser(JSON.parse(cachedUser));
          setLoading(false);
        }
        if (cachedWorkspace) {
          setWorkspace(JSON.parse(cachedWorkspace));
        }
      } catch {
        // ignore parse error
      }
    }
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: { email: string; password: string; otp?: string }) => {
    const res = await api.auth.login(credentials);
    if (res.requiresOtp && !res.token) {
      return { requiresOtp: true, message: res.message };
    }
    if (res.user && typeof window !== 'undefined') {
      localStorage.setItem('hros_logged_in', '1');
      localStorage.setItem('hros_cached_user', JSON.stringify(res.user));
      if (res.token) {
        setStoredAuthToken(res.token);
        syncAuthTokenToIndexedDB(res.token).catch(() => {});
      }
      syncExistingPushSubscriptionToBackend().catch(() => {});
    }
    setUser(res.user);
    const redirectParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('redirect')
        : null;
    const safeRedirect =
      redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
        ? redirectParam
        : null;
    if (res.user?.isSuperAdmin) {
      router.push(safeRedirect && safeRedirect !== '/login' ? safeRedirect : '/master-admin');
    } else {
      router.push(
        safeRedirect && !safeRedirect.startsWith('/master-admin') && safeRedirect !== '/login'
          ? safeRedirect
          : '/dashboard'
      );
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
    if (!res.requiresApproval && res.user) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('hros_logged_in', '1');
        localStorage.setItem('hros_cached_user', JSON.stringify(res.user));
        if (res.token) {
          setStoredAuthToken(res.token);
          syncAuthTokenToIndexedDB(res.token).catch(() => {});
        }
        syncExistingPushSubscriptionToBackend().catch(() => {});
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
      const sub = await getCurrentPushSubscription().catch(() => null);
      if (sub?.endpoint) {
        await api.notifications.unsubscribePush(sub.endpoint).catch(() => {});
        await unsubscribeFromPush().catch(() => {});
      }
      await api.auth.logout();
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hros_logged_in');
        localStorage.removeItem('hros_cached_user');
        localStorage.removeItem('hros_cached_workspace');
        localStorage.removeItem('hros_prompt_push_on_login');
        setStoredAuthToken(null);
        document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
        syncAuthTokenToIndexedDB(null).catch(() => {});
      }
      setUser(null);
      router.push('/login');
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.email === 'netutechno@gmail.com');
  const isSupervisor = Boolean(user?.isSupervisor);
  const hasPermission = useCallback(
    (permission: string) =>
      isAdmin || isSuperAdmin || (Array.isArray(user?.permissions) && user.permissions.includes(permission)),
    [isAdmin, isSuperAdmin, user?.permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        loading,
        isAdmin,
        isSuperAdmin,
        isSupervisor,
        hasPermission,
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
