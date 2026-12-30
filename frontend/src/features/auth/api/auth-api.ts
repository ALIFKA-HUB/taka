import { apiRequest } from '@/lib/api-client';
import type {
  AuthMeResponse,
  CreateStaffPayload,
  RegisterPayload,
  RegisterResponse,
  StaffMember,
  Workspace,
} from '@/types/api';

export function loginRequest(email: string, password: string): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerRequest(payload: RegisterPayload): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: payload,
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

export function fetchWorkspaceStaff(): Promise<StaffMember[]> {
  return apiRequest<StaffMember[]>('/api/v1/workspace/staff');
}

export function createWorkspaceStaff(payload: CreateStaffPayload): Promise<StaffMember> {
  return apiRequest<StaffMember>('/api/v1/workspace/staff', {
    method: 'POST',
    body: payload,
  });
}

export function deleteWorkspaceStaff(staffId: number): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/api/v1/workspace/staff/${staffId}`, {
    method: 'DELETE',
  });
}
