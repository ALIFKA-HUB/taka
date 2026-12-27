import { apiRequest } from '@/lib/api-client';
import type { PriceShockResponse, SensitivityItem, ShockEntry } from '@/types/api';

export function runPriceShockSimulation(
  shocks: ShockEntry[],
  signal?: AbortSignal
): Promise<PriceShockResponse> {
  return apiRequest<PriceShockResponse>('/api/v1/simulations/price-shock', {
    method: 'POST',
    body: { shocks },
    signal,
  });
}

export function fetchIngredientSensitivity(shockPct = 10): Promise<SensitivityItem[]> {
  return apiRequest<SensitivityItem[]>(`/api/v1/analytics/sensitivity?shock_pct=${shockPct}`);
}
