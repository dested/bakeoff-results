import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { isOnline } from './net';
import type { ClaimPayload, OutboxItem, PaymentMethod } from './types';

export class NetworkError extends Error {
  constructor(message = 'No connection') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  payload?: any;
  constructor(status: number, message: string, code?: string, payload?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export function apiBase(): string {
  if (Platform.OS === 'web') return '';
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).expoGoConfig?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    '';
  const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : '';
  if (host) return `http://${host}:8787`;
  return 'http://127.0.0.1:8787';
}

async function request<T>(path: string, options: RequestInit = {}, timeoutMs = 9000): Promise<T> {
  if (!isOnline()) throw new NetworkError('No signal');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      ...options,
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err: any) {
    clearTimeout(timer);
    if (!isOnline()) throw new NetworkError('No signal');
    throw new NetworkError(err?.message || 'Could not reach Harbor & Pine');
  }
  clearTimeout(timer);
  let payload: any = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.message || payload?.error || `Request failed (${res.status})`,
      payload?.code,
      payload,
    );
  }
  return payload as T;
}

export type PostClaimResponse = {
  ok: boolean;
  duplicate: boolean;
  claim: {
    id: string;
    what: string;
    where: string;
    when: string;
    note: string;
    category: string;
    safe: boolean;
    others: string;
    photos: any[];
    receivedAt: string;
    adjusterReply: { author: string; body: string; at: string };
  };
};

export const api = {
  postClaim(payload: ClaimPayload): Promise<PostClaimResponse> {
    return request<PostClaimResponse>('/api/claims', {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.id },
      body: JSON.stringify(payload),
    });
  },
  approveClaim(claimId: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/claims/${encodeURIComponent(claimId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approved: true }),
    });
  },
  sendMessage(claimId: string, message: { id: string; body: string; at: string }): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/claims/${encodeURIComponent(claimId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(message),
    });
  },
  payBill(body: {
    amount: number;
    methodId: string;
    card?: { number: string; expiry: string; cvc: string; name: string };
  }): Promise<{
    ok: boolean;
    receipt?: { confirmation: string; paidAt: string; amount: number; methodLabel: string };
    code?: string;
    message?: string;
  }> {
    return request('/api/payments', { method: 'POST', body: JSON.stringify(body) });
  },
  flushOutboxItem(item: OutboxItem): Promise<PostClaimResponse> {
    return api.postClaim(item.payload);
  },
  async health(): Promise<boolean> {
    try {
      const res = await fetch(`${apiBase()}/api/health`, { cache: 'no-store' });
      return res.ok;
    } catch {
      return false;
    }
  },
};

export function methodLabelFor(m: PaymentMethod): string {
  return `${m.label} · ${m.sublabel}`;
}
