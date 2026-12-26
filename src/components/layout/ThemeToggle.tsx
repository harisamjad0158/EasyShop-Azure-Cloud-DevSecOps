'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

/** Both icons are rendered and CSS shows the right one, so nothing flickers. */
export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button type="button" className="icon-btn" aria-label="Switch between light and dark mode" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} data-testid="theme-toggle">
      <Moon className="h-5 w-5 dark:hidden" aria-hidden />
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden />
    </button>
  );
}
