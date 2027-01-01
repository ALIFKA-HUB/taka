function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (configured) {
    const pointsToLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured);
    if (!pointsToLocal || isLocalHost) {
      return configured.replace(/\/$/, '');
    }
    return '';
  }
  return import.meta.env.DEV ? 'http://localhost:8080' : '';
}

const API_BASE = resolveApiBase();

/** Structured error thrown by apiRequest when the backend returns non-2xx JSON. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly usedByRecipes?: string[];

  constructor(status: number, code: string, message: string, usedByRecipes?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.usedByRecipes = usedByRecipes;
  }
}

interface ApiEnvelope<T> {
  data?: T;
  error?: {
    code?: string;
    message?: string;
    used_by_recipes?: string[];
  };
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Centralized fetch wrapper enforcing credentials: 'include' for HttpOnly session
 * cookies, uniform envelope unwrapping, and AbortSignal propagation.
 */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = opts;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
    const code = errPayload.error?.code ?? 'REQUEST_FAILED';
    const message = errPayload.error?.message ?? `Permintaan gagal (${res.status}).`;
    throw new ApiError(res.status, code, message, errPayload.error?.used_by_recipes);
  }

  const payload = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
  return payload.data as T;
}
