import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';

export type ThemeMode = 'light' | 'dark';

export type ThemeTransitionTrigger = ReactMouseEvent<HTMLElement> | HTMLElement | null | undefined;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => ViewTransitionLike;
};

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: (trigger?: ThemeTransitionTrigger) => void;
  setTheme: (mode: ThemeMode, trigger?: ThemeTransitionTrigger) => void;
}

const STORAGE_KEY = 'takarmargin-theme';
const REVEAL_DURATION_MS = 500;
const REVEAL_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read errors in restricted environments.
  }
  return 'light';
}

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.dataset.theme = mode;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors.
  }
}

function resolveOriginPoint(trigger?: ThemeTransitionTrigger): { x: number; y: number } {
  const fallback = {
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 0,
  };
  if (!trigger) return fallback;

  // Prefer the trigger button's center so mouse clicks, touch taps, and keyboard
  // activation (Enter/Space where clientX/clientY are 0) all radiate accurately.
  let el: HTMLElement | null = null;
  if (typeof HTMLElement !== 'undefined' && trigger instanceof HTMLElement) {
    el = trigger;
  } else if ('currentTarget' in trigger && trigger.currentTarget instanceof HTMLElement) {
    el = trigger.currentTarget;
  }

  if (el) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }

  if ('clientX' in trigger && (trigger.clientX > 0 || trigger.clientY > 0)) {
    return { x: trigger.clientX, y: trigger.clientY };
  }

  return fallback;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const themeRef = useRef<ThemeMode>(theme);
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);
  const transitionSeqRef = useRef(0);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode, trigger?: ThemeTransitionTrigger) => {
    if (next === themeRef.current) return;

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      themeRef.current = next;
      setThemeState(next);
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const doc = document as DocumentWithViewTransition;

    if (prefersReducedMotion || typeof doc.startViewTransition !== 'function') {
      themeRef.current = next;
      applyThemeToDom(next);
      setThemeState(next);
      return;
    }

    // Batch all layout measurements before mutating DOM or starting the view transition.
    const { x, y } = resolveOriginPoint(trigger);
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    // Interrupt any in-flight reveal cleanly when toggled rapidly.
    if (activeTransitionRef.current?.skipTransition) {
      try {
        activeTransitionRef.current.skipTransition();
      } catch {
        // Ignore already-settled transition.
      }
    }

    const seq = ++transitionSeqRef.current;
    const root = document.documentElement;
    root.dataset.themeTransitioning = 'true';

    const transition = doc.startViewTransition(() => {
      themeRef.current = next;
      applyThemeToDom(next);
      flushSync(() => {
        setThemeState(next);
      });
    });

    activeTransitionRef.current = transition;

    void transition.ready
      .then(() => {
        if (transitionSeqRef.current !== seq) return;
        root.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: REVEAL_DURATION_MS,
            easing: REVEAL_EASING,
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => undefined);

    void transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (transitionSeqRef.current === seq) {
          delete root.dataset.themeTransitioning;
          activeTransitionRef.current = null;
        }
      });
  }, []);

  const toggleTheme = useCallback(
    (trigger?: ThemeTransitionTrigger) => {
      const next: ThemeMode = themeRef.current === 'dark' ? 'light' : 'dark';
      setTheme(next, trigger);
    },
    [setTheme]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [setTheme, theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
