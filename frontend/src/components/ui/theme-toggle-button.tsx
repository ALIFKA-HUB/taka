import { useRef } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

interface ThemeToggleButtonProps {
  className?: string;
  iconClassName?: string;
}

/**
 * Shared circular theme switcher that passes the clicked button origin into
 * ThemeProvider for a GPU circular clip-path reveal and spins the Sun/Moon icon.
 */
export function ThemeToggleButton({ className, iconClassName }: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();
  const interactedRef = useRef(false);

  return (
    <button
      type="button"
      onClick={event => {
        interactedRef.current = true;
        toggleTheme(event);
      }}
      aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      aria-pressed={isDark}
      title={isDark ? 'Mode Terang' : 'Mode Gelap'}
      className={cn(
        'relative grid h-11 w-11 md:h-12 md:w-12 place-items-center overflow-hidden rounded-full bg-[var(--card)] text-[var(--foreground)] cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-95 fy-focus-ring',
        className
      )}
    >
      <motion.span
        key={isDark ? 'sun' : 'moon'}
        initial={interactedRef.current ? { rotate: isDark ? -65 : 65, scale: 0.72 } : false}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="grid place-items-center"
      >
        {isDark ? (
          <Sun className={cn('h-[19px] w-[19px]', iconClassName)} strokeWidth={1.8} />
        ) : (
          <Moon className={cn('h-[19px] w-[19px]', iconClassName)} strokeWidth={1.8} />
        )}
      </motion.span>
    </button>
  );
}
