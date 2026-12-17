import type {
  ColumnField,
  Customer,
  CustomerEditableField,
  HistoryImportItem,
  ImportDetail,
  SampleFileItem,
} from './types.ts';

// If opened with ?film=1, isolate ALL API traffic into a brand-new ephemeral server session
// so the film ALWAYS starts from an empty book and leaves NOTHING in the real book!
export const IS_FILM_MODE =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('film') === '1';

const FILM_SESSION_ID = IS_FILM_MODE
  ? `film-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  : null;

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { ...(extra ?? {}) };
  if (FILM_SESSION_ID) {
    h['X-Foxglove-Session'] = FILM_SESSION_ID;
  }
  return h;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: buildHeaders(init?.headers as Record<string, string> | undefined),
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function uploadImportBytes(filename: string, body: ArrayBuffer | Uint8Array | File): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/api/imports?name=${encodeURIComponent(filename)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: body as BodyInit,
  });
}

export async function fetchImportDetail(id: string): Promise<ImportDetail> {
  return apiFetch<ImportDetail>(`/api/imports/${encodeURIComponent(id)}/detail`);
}

export async function updateImportColumns(
  id: string,
  overrides: Array<{ index: number; field?: ColumnField; heading?: string; inverted?: boolean }>,
): Promise<ImportDetail> {
  return apiFetch<ImportDetail>(`/api/imports/${encodeURIComponent(id)}/columns`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ overrides }),
  });
}

export async function patchImportRow(
  id: string,
  line: number,
  fields: Record<string, string | null>,
): Promise<{ ok: boolean; line: number; fixed: boolean }> {
  return apiFetch(`/api/imports/${encodeURIComponent(id)}/rows/${line}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
}

export async function batchFixImportRows(
  id: string,
  payload: {
    lines: number[];
    field: CustomerEditableField;
    kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
    find?: string;
    replace?: string;
    value?: string;
  },
): Promise<{ updatedCount: number; fixedCount: number; detail: ImportDetail }> {
  return apiFetch(`/api/imports/${encodeURIComponent(id)}/batch-fix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function commitImport(id: string): Promise<{ added: number; changed: number; waiting: number }> {
  return apiFetch(`/api/imports/${encodeURIComponent(id)}/commit`, { method: 'POST' });
}

export async function undoImport(id: string): Promise<{ undone: boolean; removed: number; restored: number; bookCount: number }> {
  return apiFetch(`/api/imports/${encodeURIComponent(id)}/undo`, { method: 'POST' });
}

export async function fetchCustomers(): Promise<Customer[]> {
  return apiFetch<Customer[]>('/api/customers');
}

export async function fetchHistory(): Promise<{ bookCount: number; imports: HistoryImportItem[] }> {
  return apiFetch('/api/history');
}

export async function fetchSamples(): Promise<SampleFileItem[]> {
  const r = await apiFetch<{ samples: SampleFileItem[] }>('/api/samples');
  return r.samples;
}

export async function fetchSampleBytes(name: string): Promise<ArrayBuffer> {
  const res = await fetch(`/api/samples/${encodeURIComponent(name)}`, {
    headers: buildHeaders(),
  });
  if (!res.ok) throw new Error('Could not load sample file');
  return res.arrayBuffer();
}

export function formatCents(cents: number | null): { text: string; kind: 'zero' | 'owes' | 'credit' | 'empty' } {
  if (cents === null || cents === undefined) return { text: '—', kind: 'empty' };
  if (cents === 0) return { text: '$0.00', kind: 'zero' };
  const abs = Math.abs(cents);
  const formatted = (abs / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (cents < 0) return { text: `Credit $${formatted}`, kind: 'credit' };
  return { text: `$${formatted}`, kind: 'owes' };
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatFriendlyDate(iso: string | null): string {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const mon = MONTHS_SHORT[Number(m[2]) - 1];
  if (!mon) return iso;
  return `${Number(m[3])} ${mon} ${m[1]}`;
}
