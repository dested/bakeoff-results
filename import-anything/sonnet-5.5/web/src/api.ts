// Talks to the server. In the film, everything goes to a throwaway book.

export interface Values {
  name: string | null
  email: string | null
  phone: string | null
  street: string | null
  city: string | null
  postcode: string | null
  since: string | null
  owesCents: number | null
  mayEmail: boolean | null
  extra: Record<string, string>
}
export type Field = keyof Omit<Values, 'extra'>

export interface Problem {
  field: Field
  kind: string
  reason: string
  raw: string
  suggestion?: string
}

export type Status = 'new' | 'joined' | 'willAdd' | 'willJoin' | 'waiting'

export interface Row {
  line: number
  status: Status
  values: Values
  problems: Problem[]
  notes: string[]
  fixed: boolean
  /** what the person typed */
  answers?: Partial<Record<Field, string>>
  /** what was wrong with the file's own words */
  original?: Problem[]
  /** what they typed the last time this same file was here */
  earlier?: Partial<Record<Field, string>>
  /** already in the book from an earlier copy of this file */
  known?: boolean
}

export interface ColumnInfo {
  index: number
  heading: string
  field: string
  auto: string
  samples: string[]
  reads: (string | number | boolean | null)[]
  filled: number
  order?: 'dmy' | 'mdy' | 'ymd'
  ambiguousOrder?: boolean
  serial?: boolean
  inverted?: boolean
  negate?: boolean
  pad?: boolean
}

export interface Detail {
  id: string
  name: string
  createdAt: string
  committedAt: string | null
  undoneAt: string | null
  added: number
  changed: number
  lines: number
  columns: ColumnInfo[]
  rows: Row[]
  skipped: { line: number; end: number; kind: string; text: string }[]
  claimed: { line: number; text: string; count: number | null; sum: number | null } | null
  currency: string
  mended: { line: number; how: string }[]
  repaired: number
  next: { add: number; change: number; rows: number }
  seenBefore: { id: string; name: string; committedAt: string | null } | null
  bookSize: number
  joins: { name: string; lines: number[]; known: boolean }[]
  joinCount: number
  changes: { name: string; fields: { field: string; from: unknown; to: unknown }[] }[]
}

export interface ImportListItem {
  id: string
  name: string
  createdAt: string
  committedAt: string | null
  undoneAt: string | null
  rows: number
  currency: string
  inBook: number
  added: number
  changed: number
  waiting: number
}

export type Customer = Values & { id: number }

let sandbox = ''
export const useSandbox = () => {
  sandbox = 'film-' + Math.random().toString(36).slice(2)
}

async function call<T>(method: string, path: string, body?: BodyInit | object): Promise<T> {
  const headers: Record<string, string> = {}
  if (sandbox) headers['x-foxglove-book'] = sandbox
  let payload: BodyInit | undefined
  if (body instanceof Blob || body instanceof ArrayBuffer) payload = body
  else if (body !== undefined) {
    headers['content-type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res: Response
  try {
    res = await fetch(path, { method, headers, body: payload })
  } catch {
    throw new Error('Foxglove is not answering. Check that it is still running, then try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? 'Something went wrong.')
  return data as T
}

export const api = {
  upload: (name: string, file: Blob) => call<{ id: string }>('POST', `/api/imports?name=${encodeURIComponent(name)}`, file),
  detail: (id: string) => call<Detail>('GET', `/api/imports/${id}?full=1`),
  imports: () => call<ImportListItem[]>('GET', '/api/imports'),
  customers: () => call<Customer[]>('GET', '/api/customers'),
  fix: (id: string, line: number, values: Partial<Record<Field, string>>) =>
    call<{ ok: boolean; problems: Problem[] }>('PATCH', `/api/imports/${id}/rows/${line}`, values),
  unfix: (id: string, line: number) => call('DELETE', `/api/imports/${id}/rows/${line}`),
  column: (id: string, index: number, field: string) => call<Detail>('POST', `/api/imports/${id}/columns`, { index, field }),
  order: (id: string, index: number, order: string) => call<Detail>('POST', `/api/imports/${id}/columns`, { index, order }),
  commit: (id: string) => call<{ added: number; changed: number; waiting: number }>('POST', `/api/imports/${id}/commit`),
  undoPreview: (id: string) => call<{ removed: number; restored: number; kept: number; before: number; after: number }>('GET', `/api/imports/${id}/undo`),
  undo: (id: string) => call<{ removed: number; restored: number; customers: number }>('POST', `/api/imports/${id}/undo`),
}
