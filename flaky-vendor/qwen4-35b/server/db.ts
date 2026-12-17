import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type OrderRow = {
  id: string
  seq: number
  key: string
  customer: string
  item: string
  card: string
  amount_cents: number
  status: 'working' | 'paid' | 'failed'
  message: string
  phase: 'idle' | 'sent' | 'verify' | 'reconcile' | 'done' | 'failed'
  last_sent_at: number | null
  last_outcome: string | null
  attempts: number
  next_action_at: number | null
  keep_charge_id: string | null
  refunds: string
  duplicate_refunded: number
  false_decline_corrected: number
  resolved_at: number | null
  created_at: number
  updated_at: number
}

export type EventRow = { id: number; order_id: string; at: number; kind: string; detail: string }
export type IncidentRow = { id: number; at: number; kind: string; order_id: string | null; detail: string; open: number }

export function openDb(path: string): Database {
  mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = FULL')
  db.exec('PRAGMA busy_timeout = 8000')
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      seq INTEGER NOT NULL,
      key TEXT NOT NULL UNIQUE,
      customer TEXT NOT NULL DEFAULT '',
      item TEXT NOT NULL DEFAULT '',
      card TEXT NOT NULL DEFAULT '',
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'working',
      message TEXT NOT NULL DEFAULT '',
      phase TEXT NOT NULL DEFAULT 'idle',
      last_sent_at INTEGER,
      last_outcome TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_action_at INTEGER,
  keep_charge_id TEXT,
  refunds TEXT NOT NULL DEFAULT '{}',
  last_charges TEXT NOT NULL DEFAULT '[]',
  duplicate_refunded INTEGER NOT NULL DEFAULT 0,
      false_decline_corrected INTEGER NOT NULL DEFAULT 0,
      resolved_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, next_action_at);
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      at INTEGER NOT NULL,
      kind TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id, id);
    CREATE INDEX IF NOT EXISTS idx_events_at ON order_events(at);
    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      kind TEXT NOT NULL,
      order_id TEXT,
      detail TEXT NOT NULL DEFAULT '{}',
      open INTEGER NOT NULL DEFAULT 1
    );
  `)
  return db
}

export function nextSeq(db: Database, prefix: string): { seq: number; id: string } {
  const row = db.query('SELECT v FROM meta WHERE k = ?').get('seq') as { v: string } | null
  let seq = row ? Number(row.v) : 0
  seq += 1
  db.query('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run('seq', String(seq))
  return { seq, id: `${prefix}_${String(seq).padStart(6, '0')}` }
}

export function createOrder(
  db: Database,
  prefix: string,
  input: { key: string; customer: string; item: string; card: string; amountCents: number }
): { order: OrderRow; created: boolean } {
  const existing = db.query('SELECT * FROM orders WHERE key = ?').get(input.key) as OrderRow | null
  if (existing) return { order: existing, created: false }
  const now = Date.now()
  const result = db.transaction(() => {
    const again = db.query('SELECT * FROM orders WHERE key = ?').get(input.key) as OrderRow | null
    if (again) return { order: again, created: false }
    const { seq, id } = nextSeq(db, prefix)
    db.query(
      `INSERT INTO orders (id, seq, key, customer, item, card, amount_cents, status, message, phase, attempts, next_action_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'working', ?, 'idle', 0, ?, ?, ?)`
    ).run(id, seq, input.key, input.customer, input.item, input.card, input.amountCents, 'We have your order and are making sure the card is charged exactly once.', now, now, now)
    addEvent(db, id, now, 'created', { key: input.key, customer: input.customer, item: input.item, amountCents: input.amountCents })
    const order = db.query('SELECT * FROM orders WHERE id = ?').get(id) as OrderRow
    return { order, created: true }
  })
  return result()
}

export function addEvent(db: Database, orderId: string, at: number, kind: string, detail: Record<string, unknown> = {}) {
  db.query('INSERT INTO order_events (order_id, at, kind, detail) VALUES (?, ?, ?, ?)').run(orderId, at, kind, JSON.stringify(detail))
}

export function addIncident(db: Database, at: number, kind: string, orderId: string | null, detail: Record<string, unknown> = {}) {
  db.query('INSERT INTO incidents (at, kind, order_id, detail, open) VALUES (?, ?, ?, ?, 1)').run(at, kind, orderId, JSON.stringify(detail))
}

export function getOrder(db: Database, id: string): OrderRow | null {
  return (db.query('SELECT * FROM orders WHERE id = ?').get(id) as OrderRow | null) ?? null
}

export function getOrderByKey(db: Database, key: string): OrderRow | null {
  return (db.query('SELECT * FROM orders WHERE key = ?').get(key) as OrderRow | null) ?? null
}

export function listOrders(db: Database): OrderRow[] {
  return db.query('SELECT * FROM orders ORDER BY seq').all() as OrderRow[]
}

export function dueOrders(db: Database, now: number, limit = 200): OrderRow[] {
  return db
    .query(
      `SELECT * FROM orders
       WHERE next_action_at IS NOT NULL AND next_action_at <= ?
         AND ((status = 'working' AND phase != 'failed') OR (status = 'paid' AND phase IN ('reconcile')))
       ORDER BY next_action_at LIMIT ?`
    )
    .all(now, limit) as OrderRow[]
}

export function updateOrder(db: Database, id: string, patch: Partial<OrderRow> & { bumps?: boolean }) {
  const fields: string[] = []
  const values: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'bumps') continue
    fields.push(`${k} = ?`)
    values.push(v)
  }
  if (!fields.length) return
  fields.push('updated_at = ?')
  values.push(Date.now())
  values.push(id)
  db.query(`UPDATE orders SET ${fields.join(', ')} WHERE id = ?`).run(...values)
}

export function orderTimeline(db: Database, orderId: string): EventRow[] {
  return db.query('SELECT * FROM order_events WHERE order_id = ? ORDER BY id').all(orderId) as EventRow[]
}

export function recentEvents(db: Database, limit = 40): EventRow[] {
  return db.query('SELECT * FROM order_events ORDER BY id DESC LIMIT ?').all(limit) as EventRow[]
}

export function openIncidents(db: Database): IncidentRow[] {
  return db.query('SELECT * FROM incidents WHERE open = 1 ORDER BY at DESC LIMIT 100').all() as IncidentRow[]
}

export function countIncidents(db: Database, kind: string): number {
  const row = db.query('SELECT COUNT(*) AS n FROM incidents WHERE kind = ? AND open = 1').get(kind) as { n: number }
  return row.n
}

export function clearFilmData(db: Database) {
  db.exec('DELETE FROM order_events; DELETE FROM incidents; DELETE FROM orders; DELETE FROM meta;')
}