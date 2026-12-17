import type { View as V, Customer } from '../server/shop.ts'
export type View = V
export type { Customer }
export type Role = View['columns'][number]['role']
export type Job = View['jobs'][number]
export type Item = Job['items'][number]
export type RowV = View['rows'][number]
export type Past = { id: string; name: string; at: string; rows: number; inBook: number; added: number; changed: number; waiting: number; undone: { at: string; removed: number; restored: number } | null; money: { symbol: string; decimal: string } }
export type Like = { line: number; name: string | null; raw: string; value: string }

let base = ''
export const setBase = (b: string) => { base = b }

async function ask<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(base + '/api' + path, { method, body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw new Error('We can’t reach Foxglove just now. Nothing was lost. Try again in a moment.') }
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.error ?? 'Something went wrong. Nothing was changed in your book.')
  return j as T
}
export const api = {
  bring: (f: File) => ask<{ id: string }>('POST', `/imports?name=${encodeURIComponent(f.name)}`, f),
  view: (id: string) => ask<View>('GET', `/imports/${id}/view`),
  fix: (id: string, fixes: { line: number; typed: Record<string, string> }[]) => ask<View>('PATCH', `/imports/${id}/rows`, { fixes }),
  like: (id: string, q: { line: number; field: string; raw: string; typed: string }) => ask<Like[]>('POST', `/imports/${id}/like`, q),
  skip: (id: string, line: number, skipped: boolean) => ask<View>('POST', `/imports/${id}/skip`, { line, skipped }),
  column: (id: string, change: { index: number; role: Role } | { flip: string }) => ask<View>('PATCH', `/imports/${id}/columns`, change),
  commit: (id: string) => ask<{ added: number; changed: number; waiting: number }>('POST', `/imports/${id}/commit`),
  undo: (id: string) => ask<{ removed: number; restored: number; customers: number }>('POST', `/imports/${id}/undo`),
  customers: () => ask<Customer[]>('GET', '/customers'),
  history: () => ask<Past[]>('GET', '/imports'),
}
