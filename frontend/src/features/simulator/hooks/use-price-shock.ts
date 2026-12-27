import { useEffect, useMemo, useState } from 'react';
import { runPriceShockSimulation } from '@/features/simulator/api/simulator-api';
import { useDebounce } from '@/hooks/use-debounce';
import { ApiError } from '@/lib/api-client';
import type { PriceShockResponse, ShockEntry } from '@/types/api';

/**
 * Synchronizes multi-ingredient price-shock sliders with the PostgreSQL CTE
 * simulation endpoint without race conditions or UI flicker.
 *
 * @remarks
 * Debouncing (120 ms) cuts HTTP volume during continuous slider drags, while
 * AbortController cancellation plus an `isActive` guard prevent slower older
 * responses from overwriting newer simulation results. `useDeferredValue` stays
 * in the parent view strictly to keep slider input responsive; it does not
 * throttle network requests on its own.
 */
export function usePriceShock(shockMap: Record<number, number>, refreshTick: number) {
  const activeShocks = useMemo<ShockEntry[]>(
    () =>
      Object.entries(shockMap)
        .filter(([, pct]) => pct !== 0)
        .map(([id, pct]) => ({ ingredient_id: Number(id), shock_pct: pct }))
        .sort((a, b) => a.ingredient_id - b.ingredient_id),
    [shockMap]
  );

  const debouncedShocks = useDebounce(activeShocks, 120);
  const [data, setData] = useState<PriceShockResponse | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    setIsSyncing(true);
    setError(null);

    runPriceShockSimulation(debouncedShocks, controller.signal)
      .then(result => {
        if (isActive) {
          setData(result);
          setIsInitialLoading(false);
        }
      })
      .catch(err => {
        // Expected during rapid drags and React StrictMode double effects;
        // ignore AbortError so Sonner does not spam false failure toasts.
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (isActive) {
          setError(
            err instanceof ApiError ? err.message : 'Gagal menjalankan simulasi price-shock.'
          );
          setIsInitialLoading(false);
        }
      })
      .finally(() => {
        if (isActive) setIsSyncing(false);
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedShocks, refreshTick]);

  return { data, activeShocks, isInitialLoading, isSyncing, error };
}
