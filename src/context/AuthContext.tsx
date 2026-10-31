'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useRouter, usePathname } from 'next/navigation';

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
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>({ workspaceName: 'HROS' });
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.auth.me();
      setUser(data.user);
      if (data.workspace) setWorkspace(data.workspace);
      if (data.token && typeof window !== 'undefined') {
        localStorage.setItem('hros_token', data.token);
      }
    } catch {
      setUser(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hros_token');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: { email: string; password: string }) => {
    const res = await api.auth.login(credentials);
    if (res.token && typeof window !== 'undefined') {
      localStorage.setItem('hros_token', res.token);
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
