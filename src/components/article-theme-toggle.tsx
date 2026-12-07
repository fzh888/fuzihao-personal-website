'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'article-theme';
const ATTR = 'data-article-theme';

type Theme = 'dark' | 'paper';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'paper') {
    root.setAttribute(ATTR, 'paper');
  } else {
    root.removeAttribute(ATTR);
  }
}

/**
 * Reader-only light theme switch ("实验室白纸 / 工程蓝图").
 * Visual layer only: swaps design tokens on <html>, keeps the setting for the
 * current browsing session, and cleans up as soon as the reader unmounts.
 */
export function ArticleThemeToggle() {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }
    const next: Theme = stored === 'paper' ? 'paper' : 'dark';
    setTheme(next);
    applyTheme(next);

    return () => {
      applyTheme('dark');
    };
  }, []);

  const toggle = () => {
    const next: Theme = theme === 'paper' ? 'dark' : 'paper';
    setTheme(next);
    applyTheme(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage blocked (iframe / private mode) — theme stays for this page only */
    }
  };

  const isPaper = theme === 'paper';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isPaper ? '切换到深色终端模式' : '切换到白纸蓝图模式'}
      aria-pressed={isPaper}
      title={isPaper ? '深色终端' : '白纸蓝图'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--input)] bg-[var(--background)] text-muted-foreground shadow-sm transition-colors duration-200 hover:border-[var(--primary)]/60 hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
      style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}
    >
      {isPaper ? (
        <Sun className="h-4 w-4" aria-hidden />
      ) : (
        <Moon className="h-4 w-4" aria-hidden />
      )}
    </button>
  );
}
