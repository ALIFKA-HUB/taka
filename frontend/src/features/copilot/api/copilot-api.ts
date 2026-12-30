import { apiRequest } from '@/lib/api-client';
import type {
  CopilotHistoryMessage,
  CopilotResponse,
  ShockEntry,
  YieldEstimateResponse,
} from '@/types/api';

export interface AskCopilotPayload {
  query: string;
  context_page?: string;
  active_shocks?: ShockEntry[];
  recipe_id?: number;
  history?: CopilotHistoryMessage[];
}

export function askTakaCopilot(payload: AskCopilotPayload): Promise<CopilotResponse> {
  return apiRequest<CopilotResponse>('/api/v1/ai/copilot', {
    method: 'POST',
    body: payload,
  });
}

export function estimateIngredientYield(
  ingredientName: string,
  purchaseUnit: string
): Promise<YieldEstimateResponse> {
  return apiRequest<YieldEstimateResponse>('/api/v1/ai/estimate-yield', {
    method: 'POST',
    body: {
      ingredient_name: ingredientName,
      purchase_unit: purchaseUnit,
    },
  });
}
