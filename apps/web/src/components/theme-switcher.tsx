'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon } from '@phosphor-icons/react';

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && theme === 'light';
  const isDark = mounted && theme === 'dark';

  return (
    <div className="flex rounded-lg border border-separator overflow-hidden">
      <button
        onClick={() => setTheme('light')}
        aria-label="Light mode"
        className={`p-2 transition-colors ${isLight ? 'bg-accent text-accent-foreground' : 'hover:bg-default'}`}
      >
        <Sun size={16} />
      </button>
      <button
        onClick={() => setTheme('dark')}
        aria-label="Dark mode"
        className={`p-2 transition-colors ${isDark ? 'bg-accent text-accent-foreground' : 'hover:bg-default'}`}
      >
        <Moon size={16} />
      </button>
    </div>
  );
}
