// Everything the service knows lives in one SQLite file. Commits are cheap (WAL, synchronous=NORMAL),
// and `durable()` is the barrier: it resolves once an fsync of the WAL that started after the latest
// commit has finished. Nothing is told to a customer, and no money is asked for, before that barrier.
import { Database } from 'bun:sqlite'
import { open, type FileHandle } from 'node:fs/promises'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type Status = 'working' | 'paid' | 'failed'

export type OrderRow = {
  id: string
  key: string
  customer: string
  item: string
  card: string
  amount: number
  created_at: number
  status: Status
  /** Internal step: new, charging, checking, waiting, settling, settled, failed. */
  phase: string
  message: string
  kept_charge: string | null
  final_at: number | null
  /** Set when the order needs somebody: the reason in words. */
  attention: string | null
  /** What was put right for this order, comma separated tags: double, false-decline, silent, error-paid, retried. */
  fixes: string
  refunded_cents: number
  updated_at: number
}

export type AttemptRow = { order_id: string; n: number; sent_at: number; outcome: string | null; answered_at: number | null; charge_id: string | null }
export type ChargeRow = { id: string; order_id: string; amount: number; status: 'paid' | 'refunded'; seen_at: number; refund_sent_at: number | null; refunded_at: number | null; kept: number }
export type LogRow = { order_id: string; at: number; kind: string; text: string }
export type CallRow = { at: number; kind: string; order_id: string; result: string; ms: number }

export class Store {
  db: Database
  private wal: FileHandle | null = null
  private writes = 0
  private synced = 0
  private syncing: Promise<void> | null = null
  readonly memory: boolean

  constructor(path: string | null) {
    this.memory = path === null
    if (path) mkdirSync(dirname(path), { recursive: true })
    this.db = new Database(path ?? ':memory:', { create: true })
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000;')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, customer TEXT NOT NULL, item TEXT NOT NULL, card TEXT NOT NULL,
        amount INTEGER NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL, phase TEXT NOT NULL, message TEXT NOT NULL,
        kept_charge TEXT, final_at INTEGER, attention TEXT, fixes TEXT NOT NULL DEFAULT '', refunded_cents INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS orders_open ON orders(phase);
      CREATE TABLE IF NOT EXISTS attempts (
        order_id TEXT NOT NULL, n INTEGER NOT NULL, sent_at INTEGER NOT NULL, outcome TEXT, answered_at INTEGER, charge_id TEXT,
        PRIMARY KEY (order_id, n)
      );
      CREATE TABLE IF NOT EXISTS charges (
        id TEXT PRIMARY KEY, order_id TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, seen_at INTEGER NOT NULL,
        refund_sent_at INTEGER, refunded_at INTEGER, kept INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS charges_order ON charges(order_id);
      CREATE TABLE IF NOT EXISTS log (seq INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS log_order ON log(order_id, seq);
      CREATE TABLE IF NOT EXISTS calls (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, order_id TEXT NOT NULL, result TEXT NOT NULL, ms INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS calls_at ON calls(at);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    `)
    this.walPath = path ? `${path}-wal` : null
  }
  private walPath: string | null

  /** Call after every write that matters. */
  wrote() {
    this.writes++
  }

  /** Resolves when everything committed so far is on disk. */
  async durable(): Promise<void> {
    if (this.memory || !this.walPath) return
    const target = this.writes
    while (this.synced < target) {
      if (!this.syncing) {
        const upTo = this.writes
        this.syncing = (async () => {
          try {
            this.wal ??= await open(this.walPath as string, 'r+')
            await this.wal.sync()
          } catch {
            // The WAL may have been swapped under us; fall back to a blocking full checkpoint sync.
            this.wal = null
            this.db.exec('PRAGMA wal_checkpoint(FULL)')
          }
          this.synced = Math.max(this.synced, upTo)
          this.syncing = null
        })()
      }
      await this.syncing
    }
  }

  close() {
    void this.wal?.close().catch(() => undefined)
    this.db.close()
  }
}
