export type Role = 'INTAKE' | 'ADJUSTER' | 'SUPERVISOR' | 'AUDITOR';

export interface Person {
  id: string;
  name: string;
  role: Role;
  team: string | null;
  paysUpToCents: number | null;
  started?: string | null;
  left?: string | null;
  left_on?: string | null;
}

export interface ClaimRow {
  id: string;
  status: 'new' | 'open' | 'decided' | 'closed';
  policyId: string;
  customerId: string;
  customerName: string;
  town: string | null;
  product: string;
  insured: string | null;
  office: string;
  adjusterId: string | null;
  loss: string;
  lossDate: string | null;
  reported: string | null;
  closed: string | null;
  estimateCents: number | null;
  reserveCents: number;
  paidCents: number;
  limitCents: number;
  deductibleCents: number;
  premiumCents: number;
  covered: boolean;
  coverageNote: string | null;
  lastActivity: string | null;
  ageDays: number;
  daysSince: number;
  waitingCount: number;
  noteCount: number;
  flagCount: number;
  version: number;
}

export interface ClaimDetail {
  claim: ClaimRow & {
    whatHappened: string | null;
    place: string | null;
    deductibleApplied: boolean;
    coverageNote: string | null;
  };
  policy: {
    id: string; customerId: string; office: string; product: string; insured: string;
    covers: string[]; limitCents: number; deductibleCents: number; premiumCents: number;
    start: string; end: string | null; endedBecause: string | null;
  } | null;
  customer: {
    id: string; name: string; born: number | null; phone: string | null; email: string | null;
    address: string | null; town: string | null; since: string | null;
  } | null;
  adjuster: Person | null;
  payments: {
    id: string; date: string; payee: string; amountCents: number;
    status: 'paid' | 'waiting' | 'void'; enteredBy: string; signedBy: string | null; kind: string; note: string | null;
  }[];
  notes: { id: number; writtenAt: string; by: string; body: string }[];
  history: { at: string; atTime: string; userId: string; field: string; from: string | null; to: string | null; kind: string }[];
  flags: { kind: string; severity: string; message: string }[];
  money: {
    paidCents: number; waitingCents: number; recoveredCents: number;
    remainingCents: number | null; limitCents: number | null; deductibleCents: number | null;
  } | null;
  otherPolicies: { id: string; product: string; start: string; end: string | null }[];
}

export interface Report {
  openClaims: number;
  openReserveCents: number;
  paidCents: number;
  overdueClaims: number;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// The film keeps its own copy of the data. The flag is read once, when the
// page loads, so that it survives every route change and every sign in.
const FILM = new URLSearchParams(window.location.search).get('film') === '1';

export function filmMode(): boolean {
  return FILM;
}

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const headers: Record<string, string> = { ...(options.headers as any) };
  if (options.body) headers['content-type'] = 'application/json';
  if (filmMode()) headers['x-film'] = '1';
  const res = await fetch(path, { credentials: 'same-origin', ...options, headers });
  const text = await res.text();
  let data: any = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = { error: text }; }
  }
  if (!res.ok) {
    throw new ApiError(data?.error || `That did not work (${res.status}).`, res.status, data);
  }
  return data;
}

export const api = {
  get: (path: string) => request(path),
  post: (path: string, body?: any) => request(path, { method: 'POST', body: body ? JSON.stringify(body) : '{}' }),
  patch: (path: string, body: any) => request(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: (path: string) => request(path, { method: 'DELETE' }),
};

export function query(params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}
