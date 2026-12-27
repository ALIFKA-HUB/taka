import { apiRequest } from '@/lib/api-client';
import type { AuthMeResponse, Workspace } from '@/types/api';

export function loginRequest(email: string, password: string): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function logoutRequest(): Promise<{ logged_out: boolean }> {
  return apiRequest<{ logged_out: boolean }>('/api/v1/auth/logout', {
    method: 'POST',
  });
}

export function fetchMeRequest(): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/api/v1/auth/me');
}

export function updateWorkspaceSettingsRequest(payload: {
  name?: string;
  monthly_fixed_cost_idr?: number;
}): Promise<Workspace> {
  return apiRequest<Workspace>('/api/v1/workspace/settings', {
    method: 'PATCH',
    body: payload,
  });
}
