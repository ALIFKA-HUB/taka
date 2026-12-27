import { apiRequest } from '@/lib/api-client';
import type { RecipeDetail, RecipeSummary, StaffRecipe } from '@/types/api';

export interface UpsertRecipePayload {
  name: string;
  category: string;
  selling_price_idr: number;
  packaging_cost_idr: number;
  overhead_cost_idr: number;
  target_margin_pct: number;
  kitchen_notes: string;
  is_active?: boolean;
  items: Array<{
    ingredient_id: number;
    usage_qty: number;
    prep_note: string;
  }>;
}

export function fetchOwnerRecipes(status = '', search = ''): Promise<RecipeSummary[]> {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (search.trim()) params.set('q', search.trim());
  const qs = params.toString();
  return apiRequest<RecipeSummary[]>(`/api/v1/recipes${qs ? `?${qs}` : ''}`);
}

export function fetchRecipeDetail(id: number): Promise<RecipeDetail> {
  return apiRequest<RecipeDetail>(`/api/v1/recipes/${id}`);
}

export function createRecipe(payload: UpsertRecipePayload): Promise<RecipeDetail> {
  return apiRequest<RecipeDetail>('/api/v1/recipes', {
    method: 'POST',
    body: payload,
  });
}

export function updateRecipe(id: number, payload: UpsertRecipePayload): Promise<RecipeDetail> {
  return apiRequest<RecipeDetail>(`/api/v1/recipes/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function patchRecipeSellingPrice(
  id: number,
  sellingPriceIDR: number
): Promise<RecipeDetail> {
  return apiRequest<RecipeDetail>(`/api/v1/recipes/${id}/price`, {
    method: 'PATCH',
    body: { selling_price_idr: sellingPriceIDR },
  });
}

export function deleteRecipe(id: number): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/api/v1/recipes/${id}`, {
    method: 'DELETE',
  });
}

export function fetchStaffRecipes(category = ''): Promise<StaffRecipe[]> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  return apiRequest<StaffRecipe[]>(`/api/v1/staff/recipes${qs}`);
}
