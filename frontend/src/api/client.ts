/// <reference types="vite/client" />
/**
 * Typed API client for the Team Recognition Hub backend.
 */
import type { AdminAnalytics, Recognition } from '@/types';

// In production, this should point to your backend VM on port 9000
const BASE_URL = import.meta.env.PROD 
  ? 'http://phoenix687254.dev3sub2phx.databasede3phx.oraclevcn.com:9000'
  : ''; // Use Vite proxy in development

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const fullUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`;
  
  const res = await fetch(fullUrl, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    const message = typeof err.detail === 'string'
      ? err.detail
      : JSON.stringify(err.detail);
    throw new Error(message);
  }
  // 204 No Content
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    request<{ ok: boolean; email: string; role: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signup: (email: string, password: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  verifyOtp: (email: string, otp: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () =>
    request<{ authenticated: boolean; email: string; role: string }>('/api/auth/me'),
};

// ─── Recognitions ─────────────────────────────────────────────────────────────
export const recognitionApi = {
  validateEmails: (raw: string) =>
    request<{ valid: string[]; invalid: string[] }>('/api/recognitions/validate-emails', {
      method: 'POST',
      body: JSON.stringify({ raw }),
    }),

  previewSubject: (category: string, recipientEmail: string) =>
    request<{ subject: string }>(
      `/api/recognitions/subject-preview?category=${encodeURIComponent(category)}&recipient_email=${encodeURIComponent(recipientEmail)}`
    ),

  send: (payload: {
    sender_name: string;
    recipients_raw: string;
    category: string;
    message: string;
    subject?: string;
    bcc_sender: boolean;
    custom_names?: string;
  }) =>
    request<Recognition>('/api/recognitions/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  history: (page = 1, pageSize = 20) =>
    request<Recognition[]>(`/api/recognitions/history?page=${page}&page_size=${pageSize}`),

  previewHtml: (category: string, senderName: string, message: string, recipientsRaw = '', customNames = '') =>
    request<{ html: string }>(
      `/api/recognitions/preview-html?category=${encodeURIComponent(category)}&sender_name=${encodeURIComponent(senderName)}&message=${encodeURIComponent(message)}&recipients_raw=${encodeURIComponent(recipientsRaw)}&custom_names=${encodeURIComponent(customNames)}`
    ),
};

// ─── Admin ────────────────────────────────────────────────────────────────────
export const adminApi = {
  analytics: () => request<AdminAnalytics>('/api/admin/analytics'),

  activity: (params: {
    page?: number;
    page_size?: number;
    category?: string;
    sender_email?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.page_size) q.set('page_size', String(params.page_size));
    if (params.category) q.set('category', params.category);
    if (params.sender_email) q.set('sender_email', params.sender_email);
    if (params.date_from) q.set('date_from', params.date_from);
    if (params.date_to) q.set('date_to', params.date_to);
    return request<Recognition[]>(`/api/admin/activity?${q.toString()}`);
  },

  exportCsv: () =>
    fetch('/api/admin/export/csv', { credentials: 'include' }),
};
