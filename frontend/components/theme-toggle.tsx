'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '../lib/api';
import { THEME_KEY } from '../lib/theme';
import { MoonIcon, SunIcon } from './icons';

type Theme = 'light' | 'dark';

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0c1512' : '#0e3b2e');
}

export function ThemeToggle({ locale }: { locale: Locale }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    // Follow the system setting until the visitor picks a theme themselves.
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    function onChange(event: MediaQueryListEvent) {
      if (window.localStorage.getItem(THEME_KEY)) return;
      const next: Theme = event.matches ? 'dark' : 'light';
      applyTheme(next);
      setTheme(next);
    }
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const label = locale === 'bn'
    ? (next === 'dark' ? 'ডার্ক মোড চালু করুন' : 'লাইট মোড চালু করুন')
    : (next === 'dark' ? 'Switch to dark mode' : 'Switch to light mode');

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        applyTheme(next);
        window.localStorage.setItem(THEME_KEY, next);
        setTheme(next);
      }}
    >
      <SunIcon className="theme-icon-sun" size={18} />
      <MoonIcon className="theme-icon-moon" size={18} />
    </button>
  );
}
