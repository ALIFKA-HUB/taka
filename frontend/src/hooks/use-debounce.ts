import { useEffect, useState } from 'react';

/**
 * Delays propagating rapid value changes until input pauses for `delayMs`.
 * Used to curb HTTP request rate during continuous price-shock slider drags.
 */
export function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}
