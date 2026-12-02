// HTTP-клиент: веб — cookie того же домена, мобильное — Bearer-токен. Все POST — с X-Tuzaq: 1 (CSRF).
import { Platform } from 'react-native';
import { usePrefs } from './store';
import type { ActionCode, AppState, AuditRow, ExportRow, GraphData, Labels, SchemeInfo, TicketDetail } from './types';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export class AuthError extends Error {}

let onAuthLost: (() => void) | null = null;
export function setAuthLostHandler(fn: () => void) {
  onAuthLost = fn;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(init.headers as Record<string, string>) };
  if (init.method === 'POST') {
    headers['X-Tuzaq'] = '1';
    headers['Content-Type'] = 'application/json';
  }
  const token = usePrefs.getState().token;
  if (Platform.OS !== 'web' && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API_URL + path, { ...init, headers, credentials: 'include' });
  if (res.status === 401 && path !== '/api/auth') {
    onAuthLost?.();
    throw new AuthError('auth');
  }
  const data = await res.json().catch(() => ({}));
  // ответ вида {ok:false, code} (например, bad_mode → 400) — это ошибка действия, а не сети: отдаём как есть
  if (!res.ok && data?.ok === false && typeof data?.code === 'string') return data as T;
  if (!res.ok && path !== '/api/auth') throw new Error(data?.error || `HTTP ${res.status}`);
  return data as T;
}

const post = <T>(path: string, body: unknown = {}) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  auth: (password: string, operator: string) =>
    post<{ ok: boolean; code?: string; token?: string; operator?: string; demo?: boolean }>('/api/auth', {
      password,
      operator,
    }),
  me: () => request<{ operator: string | null; demo: boolean }>('/api/me'),
  logout: () => post<{ ok: boolean }>('/api/logout'),
  labels: () => request<Labels>('/api/labels'),
  state: () => request<AppState>('/api/state'),
  ticket: (id: number) => request<TicketDetail>(`/api/ticket/${id}`),
  action: (id: number, action: 'launch' | 'reject' | 'report' | 'stop', body: Record<string, unknown> = {}) =>
    post<{ ok: boolean; code: ActionCode }>(`/api/ticket/${id}/${action}`, body),
  audit: (limit = 1000) => request<{ audit: AuditRow[] }>(`/api/audit?limit=${limit}`),
  exportRows: (format: '' | 'csv' | 'xlsx' = '') => request<{ rows: ExportRow[] }>(`/api/export.json?format=${format}`),
  graph: () => request<GraphData>('/api/graph'),
  schemes: () => request<{ schemes: SchemeInfo[] }>('/api/schemes'),
};
