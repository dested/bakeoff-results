export type Customer = {
  currency?: string
  id?: string
  name: string
  email: string | null
  phone: string | null
  street: string | null
  city: string | null
  postcode: string | null
  since: string | null
  owesCents: number | null
  mayEmail: boolean | null
  extra: Record<string, string | null>
}
export type Issue = { field: string; kind: string; reason: string; value: string }
export type Person = {
  cells?: string[]
  line: number
  data: Customer
  issues: Issue[]
  state: string
  done: boolean
  edited: boolean
  match?: number | Customer
  aligned: number | null
}
export type Summary = {
  id: string
  name: string
  created: string
  committed: string | null
  undone: boolean
  rows: number
  done: number
  pending: number
  counts: Record<string, number>
}
export type Batch = Summary & {
  plan: { added: number; changed: number }
  reversal: { added: number; changed: number }
  receipt: Record<string, number>
  columns: { heading: string; field: string; examples: string[] }[]
  people: Person[]
  original: string[]
  order: string
  defaultOrder: string
  currency: string
  headed: boolean
}
export const fields: Record<string, string> = {
  name: 'Full name',
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  street: 'Street',
  address: 'Full address',
  city: 'City',
  postcode: 'Postcode',
  since: 'Customer since',
  owesCents: 'Balance',
  cents: 'Balance in cents',
  mayEmail: 'May email',
  noEmail: 'Do not email',
  extra: 'Keep as extra',
}
export const film = new URLSearchParams(location.search).get('film') === '1'
const demo = film ? crypto.randomUUID() : ''
export async function api(path: string, method = 'GET', data?: unknown) {
  const headers: Record<string, string> = {}
  if (demo) headers['X-Demo'] = demo
  const response = await fetch('/api/' + path, {
    method,
    headers,
    body: data instanceof File ? data : JSON.stringify(data),
  })
  const value = await response.json()
  if (!response.ok) throw new Error(value.error)
  return value
}
if (film)
  window.addEventListener('pagehide', () =>
    fetch('/api/close', { method: 'POST', keepalive: true, headers: { 'X-Demo': demo } }),
  )
export const num = (n: number) => n.toLocaleString('en-US')
export const date = (s: string | null) =>
  s
    ? new Date(s + 'T00:00:00').toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
        day: 'numeric',
      })
    : ''
export const stamp = (s: string) =>
  new Date(s).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
export const cash = (v: number | null, currency = 'USD') =>
  v == null ? '' : (v / 100).toLocaleString('en-US', { style: 'currency', currency })
export const joined = (b: Summary) => (b.counts.joined || 0) + (b.counts.same || 0)
export const missing = (b: Summary) => b.counts.waiting || 0
export const matches = (b: Summary) => joined(b) + (b.counts.changed || 0)
export const sample = 'pocket_twine_customers_2026.csv'
export const sampleFile = async () =>
  new File([await (await fetch('/sample.csv')).blob()], sample, { type: 'text/csv' })
