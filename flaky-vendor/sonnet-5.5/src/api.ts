// The HTTP face of one world: what the tests ask, what the pages ask, and what Tollgate tells us.
import { customerMessage } from './messages'
import { detailOf, FILTERS, listOrders, rowOf, statusOf, type Filter } from './status'
import type { Order } from './types'
import type { World } from './world'
import { CATALOG } from './catalog'

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })

/** What the tests and the person's page get: exactly this, and it only moves once it is on disk. */
export function publicView(w: World, o: Order) {
  return { id: o.id, key: o.key, status: o.pub.status, message: customerMessage(o, w.tg.open()) }
}

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
const clean = (v: unknown, max: number, fallback: string) => {
  const s = typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
  return (s || fallback).slice(0, max)
}

export async function handleApi(w: World, path: string, req: Request, url: URL): Promise<Response | null> {
  const e = w.engine
  const m = req.method
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' } })

  if (path === '/vendor/events' && m === 'POST') {
    try {
      e.onEvent((await req.json()) ?? {})
    } catch {
      // Whatever it said, we say thanks.
    }
    return json({ ok: true })
  }

  if (path === '/api/orders' && m === 'POST') {
    let b: any
    try {
      b = await req.json()
    } catch {
      return json({ error: 'send JSON: { key, customer, item, card, amountCents }' }, 400)
    }
    if (!b || typeof b !== 'object') return json({ error: 'send JSON: { key, customer, item, card, amountCents }' }, 400)
    // The key is the order's identity: used exactly as sent, never trimmed or cut.
    const key = typeof b.key === 'string' ? b.key : typeof b.key === 'number' && Number.isFinite(b.key) ? String(b.key) : ''
    const amount = typeof b.amountCents === 'string' && /^\d+$/.test(b.amountCents) ? Number(b.amountCents) : b.amountCents
    const card = typeof b.card === 'string' ? b.card : typeof b.card === 'number' ? String(b.card) : ''
    if (!key || key.length > 500) return json({ error: 'key is needed (a string of up to 500 characters): the same key is the same order' }, 400)
    if (!Number.isInteger(amount) || amount <= 0 || amount > 100_000_000) return json({ error: 'amountCents has to be a whole number of cents above zero' }, 400)
    if (!card || card.length > 64) return json({ error: 'card is needed' }, 400)
    const { order } = await e.create({ key, customer: clean(b.customer, 120, 'Customer'), item: clean(b.item, 120, 'Kite'), card, amountCents: amount })
    return json(publicView(w, order))
  }
  if (path === '/api/orders' && m === 'GET') return json([...e.orders.values()].filter((o) => o.pub).map((o) => publicView(w, o)))
  let mt = /^\/api\/orders\/([^/]+)$/.exec(path)
  if (mt && m === 'GET') {
    const o = e.get(safeDecode(mt[1]!))
    return o ? json(publicView(w, o)) : json({ error: 'no such order' }, 404)
  }

  // Pages
  if (path === '/api/catalog') return json(CATALOG)
  mt = /^\/api\/shop\/orders\/([^/]+)$/.exec(path)
  if (mt && m === 'GET') {
    const o = e.get(safeDecode(mt[1]!))
    if (!o) return json({ error: 'no such order' }, 404)
    const r = rowOf(e, o)
    return json({ ...publicView(w, o), customer: o.customer, item: o.item, amountCents: o.amountCents, card: r.card, createdAt: o.createdAt, decidedAt: o.pub.decidedAt, extraCents: o.pub.dupCents, extraBackCents: o.pub.returnedCents })
  }
  if (path === '/api/status' && m === 'GET') return json(statusOf(e))
  if (path === '/api/staff/orders' && m === 'GET') {
    const f = (url.searchParams.get('f') ?? 'all') as Filter
    const ff = FILTERS.includes(f) ? f : 'all'
    const { rows, counts } = listOrders(e, ff, url.searchParams.get('q') ?? '')
    return json({ now: Date.now(), filter: ff, rows: rows.slice(0, 1500), counts })
  }
  mt = /^\/api\/staff\/orders\/([^/]+)$/.exec(path)
  if (mt && m === 'GET') {
    const o = e.get(safeDecode(mt[1]!))
    return o ? json({ now: Date.now(), ...detailOf(e, o) }) : json({ error: 'no such order' }, 404)
  }
  return null
}
