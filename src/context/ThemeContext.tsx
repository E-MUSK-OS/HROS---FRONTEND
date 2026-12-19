'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function resolveThemeValue(t: Theme): ResolvedTheme {
  return t === 'system' ? getSystemTheme() : t;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark');

  const applyTheme = useCallback((t: Theme, disableTransition = false) => {
    const resolved = resolveThemeValue(t);
    setResolvedTheme(resolved);
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (disableTransition) {
      root.classList.add('theme-switching');
    }
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-mode', t);
    root.style.colorScheme = resolved;
    if (resolved === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    if (disableTransition) {
      void root.offsetHeight;
      requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    }
  }, []);

  useEffect(() => {
    let initial: Theme = 'system';
    try {
      const saved = localStorage.getItem('hros_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        initial = saved;
      }
    } catch {}
    setThemeState(initial);
    applyTheme(initial);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    const handleMediaChange = () => {
      try {
        const current = localStorage.getItem('hros_theme');
        if (!current || current === 'system') {
          applyTheme('system', true);
        }
      } catch {
        applyTheme('system', true);
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'hros_theme') {
        const next: Theme =
          e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system'
            ? e.newValue
            : 'system';
        setThemeState(next);
        applyTheme(next, true);
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [applyTheme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('hros_theme', newTheme);
    } catch {}
    applyTheme(newTheme, true);
  };

  const toggleTheme = () => {
    const order: Theme[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
