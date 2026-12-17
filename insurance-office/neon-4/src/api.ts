import { ClaimsFilterState } from './types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = {
    method,
    credentials: 'same-origin',
    headers: {},
  };
  if (body !== undefined) {
    (init.headers as Record<string, string>)['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url, init);
  const ct = res.headers.get('content-type') ?? '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data);
  }
  return data as T;
}

export function buildClaimsQueryString(
  filters: ClaimsFilterState,
  extra?: { limit?: number; offset?: number }
): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  }
  if (extra?.limit !== undefined) sp.set('limit', String(extra.limit));
  if (extra?.offset !== undefined) sp.set('offset', String(extra.offset));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  getPeople: () => request('GET', '/api/people'),
  getCodes: () => request('GET', '/api/codes'),
  getSession: () => request('GET', '/api/session'),
  signIn: (userId: string) => request('POST', '/api/session', { userId }),
  signOut: () => request('DELETE', '/api/session'),
  startFilmSession: (userId: string) => request('POST', '/api/film/session', { userId }),
  endFilmSession: () => request('POST', '/api/film/end'),

  getMorning: () => request('GET', '/api/morning'),
  getReport: () => request('GET', '/api/report'),
  getAnalytics: () => request('GET', '/api/reports/analytics'),
  getApprovals: () => request('GET', '/api/approvals'),
  getDataQuality: () => request('GET', '/api/data-quality'),

  getClaims: (filters: ClaimsFilterState, limit = 100, offset = 0) =>
    request('GET', `/api/claims${buildClaimsQueryString(filters, { limit, offset })}`),
  getClaimDetail: (id: string) => request('GET', `/api/claims/${encodeURIComponent(id)}/detail`),
  createClaim: (body: Record<string, any>) => request('POST', '/api/claims', body),
  patchClaim: (id: string, body: Record<string, any>) =>
    request('PATCH', `/api/claims/${encodeURIComponent(id)}`, body),
  bulkClaims: (body: Record<string, any>) => request('POST', '/api/claims/bulk', body),

  addNote: (claimId: string, body: string) =>
    request('POST', `/api/claims/${encodeURIComponent(claimId)}/notes`, { body }),
  createPayment: (claimId: string, body: { amountCents: number; payee: string; key: string }) =>
    request('POST', `/api/claims/${encodeURIComponent(claimId)}/payments`, body),
  approvePayment: (paymentId: string) =>
    request('POST', `/api/payments/${encodeURIComponent(paymentId)}/approve`),
  voidPayment: (paymentId: string) =>
    request('POST', `/api/payments/${encodeURIComponent(paymentId)}/void`),
  createRecovery: (claimId: string, body: { amountCents: number; source: string }) =>
    request('POST', `/api/claims/${encodeURIComponent(claimId)}/recoveries`, body),

  searchCustomers: (q: string, limit = 40) =>
    request('GET', `/api/customers?q=${encodeURIComponent(q)}&limit=${limit}`),
  getCustomerDetail: (id: string) => request('GET', `/api/customers/${encodeURIComponent(id)}`),

  getSavedFilters: () => request('GET', '/api/saved-filters'),
  saveFilter: (name: string, filters: ClaimsFilterState) =>
    request('POST', '/api/saved-filters', { name, filters }),
  deleteSavedFilter: (id: number) => request('DELETE', `/api/saved-filters/${id}`),
};
