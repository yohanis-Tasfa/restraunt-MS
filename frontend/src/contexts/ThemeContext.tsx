import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';

export type Theme = 'light' | 'dark';
export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  /** Resolved active theme ('light' | 'dark') */
  theme: Theme;
  /** User preference ('light' | 'dark' | 'system') */
  themeMode: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function resolveTheme(mode: ThemeMode): Theme {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return mode;
}

function applyThemeToDocument(resolved: Theme, disableTransitions = false) {
  try {
    const root = window.document.documentElement;
    if (disableTransitions) {
      root.classList.add('theme-switching');
    }

    root.classList.remove('light', 'dark');
    root.classList.add(resolved);
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = resolved;

    if (disableTransitions) {
      // Force style recalculation so every subtree updates synchronously on the same frame
      void window.getComputedStyle(root).color;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          root.classList.remove('theme-switching');
        });
      });
    }
  } catch {
    // Ignore storage/DOM access errors
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'dark';
  });

  const [resolvedTheme, setResolvedTheme] = useState<Theme>(() => resolveTheme(themeMode));
  const isFirstMountRef = useRef(true);

  // Sync resolved theme whenever mode changes; skip forced transition reflow on initial mount
  useEffect(() => {
    const next = resolveTheme(themeMode);
    setResolvedTheme(next);
    applyThemeToDocument(next, !isFirstMountRef.current);
    isFirstMountRef.current = false;
    try {
      localStorage.setItem('theme', themeMode);
    } catch {
      // Ignore
    }
  }, [themeMode]);

  useEffect(() => {
    if (themeMode !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const next = mq.matches ? 'dark' : 'light';
      setResolvedTheme(next);
      applyThemeToDocument(next, true);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themeMode]);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => (resolveTheme(prev) === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeModeState(newTheme);
  }, []);

  const setThemeMode = useCallback((newMode: ThemeMode) => {
    setThemeModeState(newMode);
  }, []);

  const contextValue = useMemo(
    () => ({
      theme: resolvedTheme,
      themeMode,
      toggleTheme,
      setTheme,
      setThemeMode,
    }),
    [resolvedTheme, themeMode, toggleTheme, setTheme, setThemeMode]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
