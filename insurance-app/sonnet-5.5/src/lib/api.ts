import type { ClaimDetail, ClaimSubmission, Me, MessageSubmission, Message, PayFailure, PayRequest, PaySuccess, PaymentMethod } from '../types';
import { API_BASE, net } from './net';

export class NetworkError extends Error {
  constructor(msg = 'No signal') {
    super(msg);
    this.name = 'NetworkError';
  }
}
export class HttpError extends Error {
  status: number;
  body: any;
  constructor(status: number, body: any) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

async function req<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; timeout?: number } = {}): Promise<T> {
  if (net.isForced()) throw new NetworkError('offline');
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), init.timeout ?? 12000);
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method: init.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers ?? {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: ctrl?.signal,
      cache: 'no-store',
    });
  } catch (e) {
    clearTimeout(timer);
    net.markFailure();
    throw new NetworkError('maybe-sent');
  }
  clearTimeout(timer);
  net.markSuccess();
  let json: any = null;
  try {
    json = await res.json();
  } catch {}
  if (!res.ok) throw new HttpError(res.status, json);
  return json as T;
}

export function absUrl(u: string): string {
  if (!u) return u;
  if (u.startsWith('data:') || u.startsWith('http') || u.startsWith('file:')) return u;
  return API_BASE + u;
}

export const api = {
  me: () => req<Me>('/api/me'),
  claim: (id: string) => req<ClaimDetail>(`/api/me/claims/${encodeURIComponent(id)}`),
  postClaim: (sub: ClaimSubmission) =>
    req<{ claim: ClaimDetail; duplicate: boolean }>('/api/claims', { method: 'POST', body: sub, headers: { 'Idempotency-Key': sub.clientId }, timeout: 30000 }),
  postMessage: (claimId: string, sub: MessageSubmission) =>
    req<{ message: Message; claim: ClaimDetail; duplicate: boolean }>(`/api/me/claims/${encodeURIComponent(claimId)}/messages`, {
      method: 'POST',
      body: sub,
      headers: { 'Idempotency-Key': sub.clientId },
      timeout: 30000,
    }),
  pay: async (r: PayRequest): Promise<PaySuccess | PayFailure> => {
    try {
      return await req<PaySuccess>('/api/bill/pay', { method: 'POST', body: r, timeout: 20000 });
    } catch (e) {
      if (e instanceof HttpError && e.body && e.body.ok === false) return e.body as PayFailure;
      throw e;
    }
  },
  reset: () => req<{ ok: boolean }>('/api/_reset', { method: 'POST', body: {} }),
  addCard: (c: { number: string; exp: string; cvc: string; zip: string }) =>
    req<{ method: PaymentMethod }>('/api/payment-methods', { method: 'POST', body: { type: 'card', ...c } }),
};
