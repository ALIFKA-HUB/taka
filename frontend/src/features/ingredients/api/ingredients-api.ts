import { apiRequest } from '@/lib/api-client';
import type { Ingredient, PriceLog, PurchaseUnit, UpdateIngredientResponse } from '@/types/api';

export interface CreateIngredientPayload {
  name: string;
  purchase_unit: PurchaseUnit;
  purchase_qty: number;
  current_price_idr: number;
  yield_pct: number;
  note?: string;
}

export interface UpdateIngredientPayload {
  name?: string;
  purchase_unit?: PurchaseUnit;
  purchase_qty?: number;
  current_price_idr?: number;
  yield_pct?: number;
  note?: string;
}

export function fetchIngredients(search = ''): Promise<Ingredient[]> {
  const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
  return apiRequest<Ingredient[]>(`/api/v1/ingredients${qs}`);
}

export function createIngredient(payload: CreateIngredientPayload): Promise<Ingredient> {
  return apiRequest<Ingredient>('/api/v1/ingredients', {
    method: 'POST',
    body: payload,
  });
}

export function updateIngredient(
  id: number,
  payload: UpdateIngredientPayload
): Promise<UpdateIngredientResponse> {
  return apiRequest<UpdateIngredientResponse>(`/api/v1/ingredients/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteIngredient(id: number): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/api/v1/ingredients/${id}`, {
    method: 'DELETE',
  });
}

export function fetchPriceLogs(ingredientId?: number, limit = 50): Promise<PriceLog[]> {
  const params = new URLSearchParams();
  if (ingredientId) params.set('ingredient_id', String(ingredientId));
  params.set('limit', String(limit));
  return apiRequest<PriceLog[]>(`/api/v1/price-logs?${params.toString()}`);
}
