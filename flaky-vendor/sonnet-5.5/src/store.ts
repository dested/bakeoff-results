// Everything the service knows lives here, on disk. Writes are grouped (one fsync for a whole burst),
// and what the outside world is shown (order.pub) only moves once the write that backs it has been committed.
import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { LogEntry, Order, Pub } from './types'

const PERSISTED: (keyof Order)[] = [
  'id', 'key', 'customer', 'item', 'card', 'amountCents', 'createdAt', 'status', 'decidedAt', 'attempts', 'sendBy', 'completeAt', 'answeredAt',
  'unsure', 'declined', 'notBefore', 'why', 'keepId', 'charges', 'settled', 'audit', 'fixes', 'anomalies', 'lastLookAt', 'logN',
]

export function publicOf(o: Order): Pub {
  let dup = 0
  let back = 0
  for (const c of Object.values(o.charges)) {
    if (c.id === o.keepId) continue
    dup += c.cents
    if (c.status === 'refunded') back += c.cents
  }
  return { status: o.status, decidedAt: o.decidedAt, dupCents: dup, returnedCents: back, how: o.fixes.at(-1)?.kind ?? '' }
}

export class Store {
  private db: Database
  private dirty = new Set<Order>()
  private logs: [string, LogEntry][] = []
  private waiters: { res: () => void; rej: (e: unknown) => void }[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  private lastFlush = 0
  commits = 0
  private seqs = new Map<string, number>()
  private nextSeq = 1

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.db = new Database(path, { create: true })
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, key TEXT UNIQUE NOT NULL, seq INTEGER, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS log (order_id TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, tone TEXT NOT NULL, text TEXT NOT NULL, detail TEXT, PRIMARY KEY (order_id, n));
    `)
  }

  load(): Order[] {
    const logs = new Map<string, LogEntry[]>()
    for (const r of this.db.query('SELECT order_id, n, at, kind, tone, text, detail FROM log ORDER BY order_id, n').all() as any[]) {
      const list = logs.get(r.order_id) ?? []
      list.push({ n: r.n, at: r.at, kind: r.kind, tone: r.tone, text: r.text, detail: r.detail ?? undefined })
      logs.set(r.order_id, list)
    }
    const out: Order[] = []
    for (const r of this.db.query('SELECT seq, data FROM orders ORDER BY seq').all() as any[]) {
      const d = JSON.parse(r.data)
      this.seqs.set(d.id, r.seq)
      this.nextSeq = Math.max(this.nextSeq, r.seq + 1)
      if (typeof d.completeAt !== 'number') d.completeAt = d.sendBy ? d.sendBy + 9_000 : 0
      const o = { ...d, inflight: null, log: logs.get(d.id) ?? [], ready: Promise.resolve() } as Order
      o.pub = publicOf(o)
      out.push(o)
    }
    return out
  }

  mark(o: Order) {
    this.dirty.add(o)
    this.schedule()
  }

  addLog(o: Order, e: Omit<LogEntry, 'n' | 'at'> & { at?: number }): LogEntry {
    const entry: LogEntry = { n: ++o.logN, at: e.at ?? Date.now(), kind: e.kind, tone: e.tone, text: e.text, detail: e.detail }
    o.log.push(entry)
    this.logs.push([o.id, entry])
    this.mark(o)
    return entry
  }

  /** Resolves once everything marked so far is safely on disk. */
  durable(): Promise<void> {
    if (this.dirty.size === 0 && this.logs.length === 0) return Promise.resolve()
    return new Promise((res, rej) => {
      this.waiters.push({ res, rej })
      this.schedule()
    })
  }

  private schedule() {
    if (this.timer) return
    const wait = Math.max(0, 15 - (Date.now() - this.lastFlush))
    this.timer = setTimeout(() => this.flush(), wait)
  }

  flush() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    const orders = [...this.dirty]
    const logs = this.logs
    const waiters = this.waiters
    this.dirty = new Set()
    this.logs = []
    this.waiters = []
    if (orders.length || logs.length) {
      const upsert = this.db.prepare('INSERT INTO orders (id, key, seq, data) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET data = excluded.data')
      const addLog = this.db.prepare('INSERT OR REPLACE INTO log (order_id, n, at, kind, tone, text, detail) VALUES (?1,?2,?3,?4,?5,?6,?7)')
      try {
      this.db.transaction(() => {
        for (const o of orders) {
          const data: Record<string, unknown> = {}
          for (const k of PERSISTED) data[k] = o[k]
          let seq = this.seqs.get(o.id)
          if (seq === undefined) this.seqs.set(o.id, (seq = this.nextSeq++))
          upsert.run(o.id, o.key, seq, JSON.stringify(data))
        }
        for (const [id, e] of logs) addLog.run(id, e.n, e.at, e.kind, e.tone, e.text, e.detail ?? null)
      })()
      } catch (e) {
        // Not on disk, so not durable: nobody waiting is told it is, and everything is tried again shortly.
        console.error('could not write to disk', e)
        for (const o of orders) this.dirty.add(o)
        this.logs = [...logs, ...this.logs]
        for (const w of waiters) w.rej(e)
        this.lastFlush = Date.now()
        if (!this.timer) this.timer = setTimeout(() => this.flush(), 500)
        return
      }
      this.commits++
      // Only now may the outside world see it.
      for (const o of orders) o.pub = publicOf(o)
    }
    this.lastFlush = Date.now()
    for (const w of waiters) w.res()
  }

  close() {
    this.flush()
    this.db.close()
  }
}
