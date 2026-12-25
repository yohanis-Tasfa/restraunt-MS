import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../lib/utils';

interface ThemeToggleProps {
  /** 'icon' renders a square compact button; 'pill' shows icon + active mode label */
  variant?: 'icon' | 'pill';
  className?: string;
  size?: 'sm' | 'md';
}

export function ThemeToggle({
  variant = 'icon',
  size = 'md',
  className,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const label = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
      className={cn(
        'inline-flex items-center justify-center rounded-xl border cursor-pointer select-none',
        'bg-white/90 hover:bg-gray-100 text-gray-700 border-gray-200 shadow-2xs',
        'dark:bg-[#0c2219] dark:hover:bg-[#12281d] dark:text-gray-200 dark:border-[#143225]',
        variant === 'pill'
          ? size === 'sm'
            ? 'h-8 px-2.5 gap-1.5 text-xs font-semibold'
            : 'h-9 px-3 gap-1.5 text-xs font-semibold'
          : size === 'sm'
          ? 'h-8 w-8 p-0'
          : 'h-9 w-9 p-0',
        className
      )}
    >
      {isDark ? (
        <>
          <Sun className={cn(size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4', 'text-amber-400 shrink-0')} />
          {variant === 'pill' && <span className="hidden xl:inline">Light</span>}
        </>
      ) : (
        <>
          <Moon className={cn(size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4', 'text-emerald-700 shrink-0')} />
          {variant === 'pill' && <span className="hidden xl:inline">Dark</span>}
        </>
      )}
    </button>
  );
}
