import { Database } from 'bun:sqlite'
import { randomUUID } from 'node:crypto'

export type OrderStatus = 'working' | 'paid' | 'failed'

export type OrderRow = {
  id: string
  key: string
  customer: string
  item: string
  card: string
  amountCents: number
  status: OrderStatus
  phase: string
  waitUntil: number
  attempts: number
  lastAttemptAt: number | null
  lastOutcome: string | null
  createdAt: number
  updatedAt: number
  paidAt: number | null
  resolvedAt: number | null
  settledAt: number | null
  lookFails: number
  lastLookAt: number | null
  hadDuplicate: number
  falseDeclineRecovered: number
  timeoutRecovered: number
  had402: number
  hadAmbiguous: number
  refundedCents: number
  refundDoneAt: number | null
  pendingRefunds?: number
  pendingRefundCents?: number
  oldestPendingRefundAt?: number | null
  doneRefunds?: number
}

export type HealthState = 'unknown' | 'healthy' | 'flaky' | 'down'

const ABSENT_CONFIRM_MS = 8_500
const CHARGE_TIMEOUT_MS = 6_300
const LOOK_TIMEOUT_MS = 1_600
const REFUND_TIMEOUT_MS = 4_000
const PROBE_TIMEOUT_MS = 1_000
const NEEDS_PERSON_MS = 60_000
const HEALTHY_STUCK_MS = 30_000
const MAX_TOTAL = 48
const MAX_CHARGE = 24
const MAX_LOOK = 24
const MAX_REFUND = 12

export function money(cents: number): string {
  const neg = cents < 0
  const v = Math.abs(Math.round(cents))
  const s = (v / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${neg ? '-' : ''}$${s}`
}

export function maskCard(card: string): string {
  const clean = String(card || '').replace(/\s+/g, '')
  const last = clean.slice(-4)
  return `•••• ${last || '????'}`
}

export function fmtWait(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}m ${r}s`
}

function parseJsonSafe(text: string): any {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export type WorldOptions = {
  dbPath: string
  vendorUrl: string
  deterministicIds?: boolean
  label?: string
}

export class World {
  readonly db: Database
  readonly vendorUrl: string
  readonly label: string
  readonly deterministicIds: boolean
  private idCounter = 0
  private stopped = false
  private tickTimer: ReturnType<typeof setInterval> | null = null
  private probeTimer: ReturnType<typeof setTimeout> | null = null

  private chargeInFlight = new Set<string>()
  private lookInFlight = new Set<string>()
  private refundInFlight = new Set<string>()
  private activeCharge = 0
  private activeLook = 0
  private activeRefund = 0
  private activeTotal = 0

  health: {
    state: HealthState
    since: number
    lastProbeAt: number
    lastOkAt: number
    latencyMs: number | null
    consecutiveFails: number
    lastCode: string | null
    recent: { t: number; ok: boolean; ms: number | null; code: string | null; state: HealthState }[]
  }

  constructor(opts: WorldOptions) {
    this.vendorUrl = opts.vendorUrl.replace(/\/+$/, '')
    this.label = opts.label ?? 'main'
    this.deterministicIds = !!opts.deterministicIds
    this.db = new Database(opts.dbPath)
    if (opts.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;')
      this.db.exec('PRAGMA synchronous = EXTRA;')
    }
    this.db.exec('PRAGMA busy_timeout = 5000;')
    this.createSchema()
    const now = Date.now()
    this.health = {
      state: 'unknown',
      since: now,
      lastProbeAt: 0,
      lastOkAt: 0,
      latencyMs: null,
      consecutiveFails: 0,
      lastCode: null,
      recent: [],
    }
    if (opts.dbPath !== ':memory:') this.recoverOnStartup()
    this.tickTimer = setInterval(() => {
      try {
        this.tick()
      } catch (e) {
        console.error(`[${this.label}] tick error`, e)
      }
    }, 100)
    void this.probeLoop()
  }

  private createSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        key TEXT UNIQUE NOT NULL,
        customer TEXT NOT NULL,
        item TEXT NOT NULL,
        card TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'working',
        phase TEXT NOT NULL DEFAULT 'charge',
        waitUntil INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        lastAttemptAt INTEGER,
        lastOutcome TEXT,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        paidAt INTEGER,
        resolvedAt INTEGER,
        settledAt INTEGER,
        lookFails INTEGER NOT NULL DEFAULT 0,
        lastLookAt INTEGER,
        hadDuplicate INTEGER NOT NULL DEFAULT 0,
        falseDeclineRecovered INTEGER NOT NULL DEFAULT 0,
        timeoutRecovered INTEGER NOT NULL DEFAULT 0,
        had402 INTEGER NOT NULL DEFAULT 0,
        hadAmbiguous INTEGER NOT NULL DEFAULT 0,
        refundedCents INTEGER NOT NULL DEFAULT 0,
        refundDoneAt INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_phase ON orders(phase);
      CREATE INDEX IF NOT EXISTS idx_orders_key ON orders(key);
      CREATE INDEX IF NOT EXISTS idx_orders_due ON orders(status, phase, waitUntil);

      CREATE TABLE IF NOT EXISTS charges (
        id TEXT PRIMARY KEY,
        orderId TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        keeper INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'paid',
        discoveredAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_charges_order ON charges(orderId);

      CREATE TABLE IF NOT EXISTS refunds (
        chargeId TEXT PRIMARY KEY,
        orderId TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        state TEXT NOT NULL DEFAULT 'pending',
        createdAt INTEGER NOT NULL,
        lastAttemptAt INTEGER,
        attempts INTEGER NOT NULL DEFAULT 0,
        nextAttemptAt INTEGER NOT NULL DEFAULT 0,
        doneAt INTEGER,
        confirmedByLook INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_refunds_state ON refunds(state, nextAttemptAt);
      CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(orderId);

      CREATE TABLE IF NOT EXISTS timeline (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId TEXT NOT NULL,
        at INTEGER NOT NULL,
        kind TEXT NOT NULL,
        text TEXT NOT NULL,
        data TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_timeline_order ON timeline(orderId, id);

      CREATE TABLE IF NOT EXISTS meta (
        k TEXT PRIMARY KEY,
        v TEXT
      );
    `)
  }

  private tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const r = fn()
      this.db.exec('COMMIT')
      return r
    } catch (e) {
      try {
        this.db.exec('ROLLBACK')
      } catch {}
      throw e
    }
  }

  private q<T = any>(sql: string, ...params: any[]): T[] {
    return this.db.query(sql).all(...params) as T[]
  }

  private one<T = any>(sql: string, ...params: any[]): T | null {
    const r = this.db.query(sql).get(...params) as T | undefined | null
    return r ?? null
  }

  private run(sql: string, ...params: any[]) {
    return this.db.query(sql).run(...params)
  }

  private tl(orderId: string, kind: string, text: string, data?: any) {
    this.run(
      'INSERT INTO timeline (orderId, at, kind, text, data) VALUES (?, ?, ?, ?, ?)',
      orderId,
      Date.now(),
      kind,
      text,
      data === undefined ? null : JSON.stringify(data),
    )
  }

  stop() {
    if (this.stopped) return
    this.stopped = true
    if (this.tickTimer) clearInterval(this.tickTimer)
    if (this.probeTimer) clearTimeout(this.probeTimer)
    try {
      this.db.close()
    } catch {}
  }

  isStopped() {
    return this.stopped
  }

  private getOrderRow(id: string): OrderRow | null {
    return this.one<OrderRow>(
      `SELECT o.*,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefunds,
        (SELECT COALESCE(SUM(r.amountCents), 0) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefundCents,
        (SELECT MIN(r.createdAt) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS oldestPendingRefundAt,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'done') AS doneRefunds
       FROM orders o WHERE o.id = ?`,
      id,
    )
  }

  private allOrdersWithPending(): OrderRow[] {
    return this.q<OrderRow>(
      `SELECT o.*,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefunds,
        (SELECT COALESCE(SUM(r.amountCents), 0) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefundCents,
        (SELECT MIN(r.createdAt) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS oldestPendingRefundAt,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'done') AS doneRefunds
       FROM orders o ORDER BY o.createdAt ASC, o.id ASC`,
    )
  }

  private messageFor(row: OrderRow): string {
    if (row.status === 'failed') {
      return 'Payment refused — nothing was taken and your card was not charged.'
    }
    if (row.status === 'paid') {
      const pending = row.pendingRefunds ?? 0
      if (pending > 0) {
        return 'Paid — Tollgate has your payment once. A duplicate charge is on its way back to your card.'
      }
      if (row.settledAt) {
        const refunded = row.doneRefunds ?? 0
        if (refunded > 0) {
          return 'Paid — Tollgate has your payment exactly once; the duplicate charge was returned to your card.'
        }
        return 'Paid — Tollgate has your payment exactly once. Your kite is on its way.'
      }
      if (row.hadDuplicate) {
        return 'Paid — Tollgate has your payment. We are checking its books and returning the extra charge.'
      }
      return 'Paid — Tollgate has your payment. We are double-checking its books to make sure it happened only once.'
    }
    if (row.phase === 'refused') {
      return "Tollgate said the card was refused, but we are checking its books before calling it failed. There is nothing you need to do, and pressing the button again is safe."
    }
    if (row.phase === 'charge') {
      if (row.lastOutcome === 'busy' || row.lastOutcome === 'down' || row.lastOutcome === 'confirmed-absent') {
        return 'Tollgate has not taken the payment. Your order is saved and we will try again automatically — there is nothing you need to do, and pressing the button again is safe.'
      }
      return 'Your order is saved. We are sending the payment to Tollgate now — there is nothing you need to do, and pressing the button again is safe.'
    }
    if (row.phase === 'inflight') {
      return "Your payment is with Tollgate now. If it is slow to answer, we will check Tollgate's books automatically — there is nothing you need to do, and pressing the button again is safe."
    }
    return "We don't know yet whether Tollgate took the payment. We are checking its books automatically and will update this page — there is nothing you need to do, and pressing the button again is safe."
  }

  private stepFor(row: OrderRow, now: number, healthState: HealthState = this.health.state): string {
    if (row.status === 'paid') {
      if (row.settledAt) return 'Settled — one charge kept'
      if ((row.pendingRefunds ?? 0) > 0) return `Returning ${row.pendingRefunds} duplicate charge${row.pendingRefunds === 1 ? '' : 's'}`
      if (row.waitUntil > now) return 'Verifying books & refunds'
      return 'Checking for duplicates'
    }
    if (row.status === 'failed') {
      return 'Refused — nothing taken'
    }
    switch (row.phase) {
      case 'inflight':
        return 'Waiting for Tollgate to answer'
      case 'verify':
        if (healthState === 'down') {
          return row.waitUntil > now ? 'Waiting out the 8.5s safety window' : 'Saved — books check waits for Tollgate'
        }
        return row.waitUntil > now ? 'Waiting out the 8.5s safety window' : "Checking Tollgate's books"
      case 'refused':
        if (healthState === 'down') return 'Saved — refusal check waits for Tollgate'
        return row.waitUntil > now ? 'Waiting out the 8.5s safety window before checking the refusal' : 'Confirming the refusal in the books'
      case 'charge':
        if (healthState === 'down') return 'Saved — waiting for Tollgate to come back'
        return row.waitUntil > now ? 'Waiting to try Tollgate again' : 'Ready to send to Tollgate'
      default:
        return 'Working'
    }
  }

  private needsReasonFor(row: OrderRow, now: number, healthState: HealthState): string | null {
    if (row.status === 'working') {
      const age = now - row.createdAt
      if (age >= NEEDS_PERSON_MS) return `Waiting ${fmtWait(age)} on Tollgate`
      if (healthState === 'healthy' && age >= HEALTHY_STUCK_MS) return `Unresolved ${fmtWait(age)} while Tollgate is answering`
    }
    if (row.status === 'paid') {
      if ((row.pendingRefunds ?? 0) > 0 && row.oldestPendingRefundAt) {
        const age = now - row.oldestPendingRefundAt
        if (age >= NEEDS_PERSON_MS) return `Duplicate refund pending ${fmtWait(age)}`
      }
      if (!row.settledAt && row.paidAt && healthState === 'healthy' && now - row.paidAt >= NEEDS_PERSON_MS) {
        return `Final books check unfinished for ${fmtWait(now - row.paidAt)}`
      }
    }
    return null
  }

  private brief(row: OrderRow, now: number, healthState: HealthState) {
    const needsReason = this.needsReasonFor(row, now, healthState)
    return {
      id: row.id,
      key: row.key,
      customer: row.customer,
      item: row.item,
      amountCents: row.amountCents,
      cardMasked: maskCard(row.card),
      status: row.status,
      message: this.messageFor(row),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      paidAt: row.paidAt,
      resolvedAt: row.resolvedAt,
      settledAt: row.settledAt,
      waitingMs: row.status === 'working' ? Math.max(0, now - row.createdAt) : 0,
      amountInDoubtCents: row.status === 'working' ? row.amountCents : 0,
      pendingRefunds: row.pendingRefunds ?? 0,
      pendingRefundCents: row.pendingRefundCents ?? 0,
      doneRefunds: row.doneRefunds ?? 0,
      hadDuplicate: !!row.hadDuplicate,
      falseDeclineRecovered: !!row.falseDeclineRecovered,
      timeoutRecovered: !!row.timeoutRecovered,
      needsPerson: !!needsReason,
      needsReason,
      phase: row.phase,
      step: this.stepFor(row, now, healthState),
    }
  }

  // ---------- Public API operations ----------

  createOrder(input: { key: string; customer: string; item: string; card: string; amountCents: number }): { id: string; status: OrderStatus } {
    const existing = this.one<OrderRow>('SELECT * FROM orders WHERE key = ?', input.key)
    if (existing) {
      return { id: existing.id, status: existing.status }
    }
    const now = Date.now()
    let id: string
    if (this.deterministicIds) {
      this.idCounter += 1
      id = `ord_film_${String(this.idCounter).padStart(4, '0')}`
    } else {
      id = `ord_${randomUUID().replace(/-/g, '').slice(0, 16)}`
    }
    try {
      this.tx(() => {
        this.run(
          `INSERT INTO orders (id, key, customer, item, card, amountCents, status, phase, waitUntil, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, 'working', 'charge', 0, ?, ?)`,
          id,
          input.key,
          input.customer,
          input.item,
          input.card,
          input.amountCents,
          now,
          now,
        )
        this.tl(
          id,
          'order.created',
          `Order taken — ${input.item} for ${input.customer}, ${money(input.amountCents)}, card ${maskCard(input.card)}. Saved safely before talking to Tollgate.`,
          { key: input.key, amountCents: input.amountCents },
        )
      })
    } catch (e) {
      const again = this.one<OrderRow>('SELECT * FROM orders WHERE key = ?', input.key)
      if (again) return { id: again.id, status: again.status }
      throw e
    }
    return { id, status: 'working' }
  }

  getOrderBasicByKey(key: string): { id: string; key: string; status: OrderStatus; message: string } | null {
    const found = this.one<OrderRow>('SELECT * FROM orders WHERE key = ?', key)
    if (!found) return null
    const row = this.getOrderRow(found.id)
    if (!row) return null
    return { id: row.id, key: row.key, status: row.status, message: this.messageFor(row) }
  }

  getOrderBasic(id: string): { id: string; key: string; status: OrderStatus; message: string } | null {
    const row = this.getOrderRow(id)
    if (!row) return null
    return { id: row.id, key: row.key, status: row.status, message: this.messageFor(row) }
  }

  getAllOrdersBasic(): { id: string; key: string; status: OrderStatus; message: string }[] {
    return this.allOrdersWithPending().map((row) => ({
      id: row.id,
      key: row.key,
      status: row.status,
      message: this.messageFor(row),
    }))
  }

  getOrderDetail(id: string) {
    const row = this.getOrderRow(id)
    if (!row) return null
    const now = Date.now()
    const tl = this.q<any>('SELECT id, at, kind, text, data FROM timeline WHERE orderId = ? ORDER BY id ASC', id).map((t) => ({
      ...t,
      data: t.data ? parseJsonSafe(t.data) : null,
    }))
    const charges = this.q<any>(
      'SELECT id, amountCents, keeper, status, discoveredAt, updatedAt FROM charges WHERE orderId = ? ORDER BY discoveredAt ASC, id ASC',
      id,
    )
    const refunds = this.q<any>(
      'SELECT chargeId, amountCents, state, attempts, createdAt, lastAttemptAt, doneAt, confirmedByLook FROM refunds WHERE orderId = ? ORDER BY createdAt ASC, chargeId ASC',
      id,
    )
    const healthState = this.health.state
    return {
      order: this.brief(row, now, healthState),
      timeline: tl,
      charges,
      refunds,
    }
  }

  getShop() {
    const now = Date.now()
    const rows = this.allOrdersWithPending()
    const healthState = this.health.state
    let workingCents = 0
    let workingOldestMs = 0
    let paidCents = 0
    const working: any[] = []
    const recent: any[] = []
    const needs: any[] = []
    for (const row of rows) {
      if (row.status === 'working') {
        workingCents += row.amountCents
        workingOldestMs = Math.max(workingOldestMs, now - row.createdAt)
        working.push(this.brief(row, now, healthState))
      } else if (row.status === 'paid') {
        paidCents += row.amountCents
      }
      const reason = this.needsReasonFor(row, now, healthState)
      if (reason) needs.push(this.brief(row, now, healthState))
    }
    working.sort((a, b) => a.createdAt - b.createdAt)
    const resolved = rows
      .filter((r) => r.status !== 'working')
      .sort((a, b) => (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt))
      .slice(0, 12)
      .map((r) => this.brief(r, now, healthState))

    const refundDone = this.one<any>("SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE state = 'done'") ?? {
      cnt: 0,
      cents: 0,
    }
    const refundPending = this.one<any>("SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE state = 'pending'") ?? {
      cnt: 0,
      cents: 0,
    }
    let falseDeclines = 0
    let falseDeclineCents = 0
    let timeouts = 0
    let duplicatesDetected = 0
    for (const row of rows) {
      if (row.falseDeclineRecovered) {
        falseDeclines++
        falseDeclineCents += row.amountCents
      }
      if (row.timeoutRecovered) timeouts++
      if (row.hadDuplicate) duplicatesDetected++
    }
    const correctionRows = rows
      .filter((r) => r.hadDuplicate || r.falseDeclineRecovered || r.timeoutRecovered)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 20)
      .map((r) => this.brief(r, now, healthState))
    return {
      now,
      vendor: this.publicHealth(),
      corrections: correctionRows,
      counts: {
        working: working.length,
        paid: rows.filter((r) => r.status === 'paid').length,
        failed: rows.filter((r) => r.status === 'failed').length,
        total: rows.length,
      },
      money: {
        inDoubtCents: workingCents,
        paidCents,
        refundedCents: Number(refundDone.cents ?? 0),
        refundPendingCents: Number(refundPending.cents ?? 0),
      },
      working: {
        count: working.length,
        amountCents: workingCents,
        oldestMs: workingOldestMs,
        orders: working.slice(0, 100),
      },
      putRight: {
        duplicatesReturned: Number(refundDone.cnt ?? 0),
        duplicatesReturnedCents: Number(refundDone.cents ?? 0),
        duplicatesPending: Number(refundPending.cnt ?? 0),
        duplicatesPendingCents: Number(refundPending.cents ?? 0),
        duplicatesDetected,
        falseDeclinesRecovered: falseDeclines,
        falseDeclinesRecoveredCents: falseDeclineCents,
        timeoutsRecovered: timeouts,
      },
      needsPerson: {
        count: needs.length,
        orders: needs.slice(0, 50),
      },
      recent: resolved,
    }
  }

  getShopOrders(view: string) {
    const now = Date.now()
    const healthState = this.health.state
    const rows = this.allOrdersWithPending()
    let filtered: OrderRow[]
    switch (view) {
      case 'working':
      case 'in-doubt':
        filtered = rows.filter((r) => r.status === 'working')
        break
      case 'paid':
        filtered = rows.filter((r) => r.status === 'paid')
        break
      case 'failed':
        filtered = rows.filter((r) => r.status === 'failed')
        break
      case 'needs-person':
        filtered = rows.filter((r) => !!this.needsReasonFor(r, now, healthState))
        break
      case 'duplicates':
        filtered = rows.filter((r) => !!r.hadDuplicate)
        break
      case 'refunds-pending':
        filtered = rows.filter((r) => (r.pendingRefunds ?? 0) > 0)
        break
      case 'refunded':
        filtered = rows.filter((r) => (r.doneRefunds ?? 0) > 0)
        break
      case 'false-declines':
        filtered = rows.filter((r) => !!r.falseDeclineRecovered)
        break
      case 'timeouts':
        filtered = rows.filter((r) => !!r.timeoutRecovered)
        break
      case 'settled':
        filtered = rows.filter((r) => r.status === 'paid' && !!r.settledAt)
        break
      case 'fixed':
        filtered = rows.filter((r) => r.hadDuplicate || r.falseDeclineRecovered || r.timeoutRecovered)
        break
      default:
        filtered = rows
    }
    const mapped = filtered.map((r) => this.brief(r, now, healthState))
    if (view === 'working' || view === 'in-doubt' || view === 'needs-person') {
      mapped.sort((a, b) => a.createdAt - b.createdAt)
    } else if (view === 'all') {
      mapped.sort((a, b) => a.createdAt - b.createdAt)
    } else {
      mapped.sort((a, b) => (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt))
    }
    return mapped
  }

  handleVendorEvent(body: any) {
    if (this.stopped) return
    if (!body || typeof body !== 'object') return
    const ref = typeof body.reference === 'string' ? body.reference : ''
    const event = typeof body.event === 'string' ? body.event : 'unknown'
    const chargeId = typeof body.id === 'string' ? body.id : ''
    if (!ref) return
    const row = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', ref)
    if (!row) return
    const now = Date.now()
    try {
      this.tx(() => {
        this.tl(
          ref,
          'vendor.event',
          `Tollgate event received: ${event}${chargeId ? ` for ${chargeId}` : ''} (a hint only — we verify in its books and never trust events).`,
          { event, id: chargeId },
        )
        if (row.status === 'working' && (row.phase === 'verify' || row.phase === 'refused')) {
          const pointlessDeclineHint = row.phase === 'refused' && event === 'charge.declined'
          if (!pointlessDeclineHint && now >= (row.lastAttemptAt ?? 0) + 500 && !this.lookInFlight.has(ref)) {
            this.run('UPDATE orders SET waitUntil = ?, updatedAt = ? WHERE id = ?', now, now, ref)
          }
        } else if (row.status === 'paid' && row.phase === 'settling' && !row.settledAt) {
          if (now >= (row.lastLookAt ?? 0) + 700 && !this.lookInFlight.has(ref)) {
            this.run('UPDATE orders SET waitUntil = ?, updatedAt = ? WHERE id = ?', now, now, ref)
          }
        }
      })
    } catch (e) {
      console.error(`[${this.label}] event log error`, e)
    }
  }

  // ---------- Health ----------

  private async probeLoop() {
    if (this.stopped) return
    const started = Date.now()
    let ok = false
    let code: string | null = null
    let ms: number | null = null
    try {
      // An empty POST /charges is rejected with 400 before any charge logic:
      // it proves the gate is reachable and not in its "down" mode, with no side effects.
      const res = await fetch(`${this.vendorUrl}/charges`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      })
      await res.text().catch(() => '')
      code = String(res.status)
      ms = Date.now() - started
      ok = res.status >= 200 && res.status < 300 ? true : res.status >= 400 && res.status < 500 && res.status !== 429
    } catch (e: any) {
      const elapsed = Date.now() - started
      code = elapsed >= PROBE_TIMEOUT_MS - 80 ? 'timeout' : 'network'
    }
    if (this.stopped) return
    this.applyProbe(ok, code, ms)
    this.probeTimer = setTimeout(() => {
      void this.probeLoop()
    }, 550)
  }

  private applyProbe(ok: boolean, code: string | null, ms: number | null) {
    const now = Date.now()
    const h = this.health
    h.lastProbeAt = now
    let nextState: HealthState
    if (ok) {
      h.consecutiveFails = 0
      h.lastOkAt = now
      h.latencyMs = ms
      h.lastCode = code
      nextState = 'healthy'
    } else {
      h.consecutiveFails += 1
      h.latencyMs = null
      h.lastCode = code
      if (code === '503') nextState = 'down'
      else if (code === 'timeout' && h.consecutiveFails >= 2) nextState = 'down'
      else if (h.consecutiveFails >= 4) nextState = 'down'
      else nextState = 'flaky'
    }
    if (h.state !== nextState) {
      h.state = nextState
      h.since = now
    }
    h.recent.push({ t: now, ok, ms: ok ? ms : null, code, state: nextState })
    if (h.recent.length > 100) h.recent.shift()
  }

  publicHealth() {
    const h = this.health
    const cutoff = Date.now() - 65_000
    return {
      state: h.state,
      since: h.since,
      lastProbeAt: h.lastProbeAt,
      lastOkAt: h.lastOkAt,
      latencyMs: h.latencyMs,
      consecutiveFails: h.consecutiveFails,
      lastCode: h.lastCode,
      recent: h.recent.filter((r) => r.t >= cutoff),
    }
  }

  // ---------- Scheduler ----------

  private retryBackoff(attempts: number, base = 150, cap = 1000) {
    return Math.min(cap, base * 2 ** Math.min(Math.max(0, attempts - 1), 4))
  }

  private lookBackoff(fails: number) {
    return Math.min(1000, 200 * 2 ** Math.min(Math.max(0, fails - 1), 4))
  }

  private tick() {
    if (this.stopped) return
    if (this.health.state === 'down') return
    const now = Date.now()

    // Refunds first: returning money is the most urgent work.
    if (this.activeTotal < MAX_TOTAL && this.activeRefund < MAX_REFUND) {
      const refunds = this.q<any>(
        `SELECT r.*, o.status AS orderStatus, o.phase AS orderPhase
         FROM refunds r JOIN orders o ON o.id = r.orderId
         WHERE r.state = 'pending' AND r.nextAttemptAt <= ?
         ORDER BY r.createdAt ASC LIMIT 32`,
        now,
      )
      for (const r of refunds) {
        if (this.activeTotal >= MAX_TOTAL || this.activeRefund >= MAX_REFUND) break
        if (this.refundInFlight.has(r.chargeId)) continue
        this.launchRefund(r)
      }
    }

    // Working orders due for a charge or a books check.
    if (this.activeTotal < MAX_TOTAL) {
      const due = this.q<OrderRow>(
        `SELECT * FROM orders
         WHERE status = 'working' AND phase IN ('charge','verify','refused') AND waitUntil <= ?
         ORDER BY createdAt ASC LIMIT 64`,
        now,
      )
      for (const o of due) {
        if (this.activeTotal >= MAX_TOTAL) break
        if (o.phase === 'charge') {
          if (this.activeCharge >= MAX_CHARGE) continue
          if (this.chargeInFlight.has(o.id) || this.lookInFlight.has(o.id)) continue
          this.launchCharge(o)
        } else {
          if (this.activeLook >= MAX_LOOK) continue
          if (this.lookInFlight.has(o.id) || this.chargeInFlight.has(o.id)) continue
          this.launchLook(o.id, o.phase)
        }
      }
    }

    // Paid orders that still need duplicate/refund verification.
    if (this.activeTotal < MAX_TOTAL && this.activeLook < MAX_LOOK) {
      const settling = this.q<OrderRow>(
        `SELECT * FROM orders
         WHERE status = 'paid' AND phase = 'settling' AND settledAt IS NULL AND waitUntil <= ?
         ORDER BY paidAt ASC LIMIT 32`,
        now,
      )
      for (const o of settling) {
        if (this.activeTotal >= MAX_TOTAL || this.activeLook >= MAX_LOOK) break
        if (this.lookInFlight.has(o.id)) continue
        this.launchLook(o.id, 'settling')
      }
    }
  }

  private launchCharge(order: OrderRow) {
    if (this.chargeInFlight.has(order.id)) return
    const startedAt = Date.now()
    let attemptNo = 0
    let ok = false
    try {
      this.tx(() => {
        const cur = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', order.id)
        if (!cur || cur.status !== 'working' || cur.phase !== 'charge') return
        attemptNo = cur.attempts + 1
        this.run(
          `UPDATE orders SET attempts = ?, phase = 'inflight', lastAttemptAt = ?, lastOutcome = 'pending', waitUntil = 0, lookFails = 0, updatedAt = ? WHERE id = ?`,
          attemptNo,
          startedAt,
          startedAt,
          order.id,
        )
        this.tl(
          order.id,
          'charge.sent',
          `→ Tollgate: POST /charges (attempt #${attemptNo}) — reference ${order.id}, ${money(order.amountCents)}, card ${maskCard(order.card)}.`,
          { attempt: attemptNo, amountCents: order.amountCents },
        )
        ok = true
      })
    } catch (e) {
      console.error(`[${this.label}] launchCharge persist error`, e)
    }
    if (!ok) return
    this.chargeInFlight.add(order.id)
    this.activeCharge++
    this.activeTotal++
    void (async () => {
      let result: { status?: number; body?: any; error?: string; elapsed: number } = { elapsed: 0 }
      const t0 = Date.now()
      try {
        const res = await fetch(`${this.vendorUrl}/charges`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reference: order.id, card: order.card, amountCents: order.amountCents }),
          signal: AbortSignal.timeout(CHARGE_TIMEOUT_MS),
        })
        const text = await res.text().catch(() => '')
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 }
      } catch (e: any) {
        const elapsed = Date.now() - t0
        const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError' || elapsed >= CHARGE_TIMEOUT_MS - 100
        result = { error: timedOut ? 'timeout' : 'network', elapsed }
      }
      try {
        if (!this.stopped) this.handleChargeResult(order.id, startedAt, attemptNo, result)
      } catch (e) {
        console.error(`[${this.label}] handleChargeResult error`, e)
      } finally {
        this.chargeInFlight.delete(order.id)
        this.activeCharge--
        this.activeTotal--
      }
    })()
  }

  private handleChargeResult(
    orderId: string,
    startedAt: number,
    attemptNo: number,
    result: { status?: number; body?: any; error?: string; elapsed: number },
  ) {
    if (this.stopped) return
    const now = Date.now()
    this.tx(() => {
      const row = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)
      if (!row) return
      if (row.status !== 'working' || row.phase !== 'inflight' || row.attempts !== attemptNo) {
        this.tl(orderId, 'internal.note', `A late answer for attempt #${attemptNo} arrived after the order had moved on; ignored.`)
        return
      }
      if (result.error) {
        this.run(
          `UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`,
          startedAt + ABSENT_CONFIRM_MS,
          now,
          orderId,
        )
        if (result.error === 'timeout') {
          this.tl(
            orderId,
            'charge.timeout',
            `✕ No answer from Tollgate within ${CHARGE_TIMEOUT_MS / 1000}s (attempt #${attemptNo}). It may still take the money for up to 6 seconds after we sent it, so nothing else will be sent until we check its books.`,
            { attempt: attemptNo },
          )
        } else {
          this.tl(
            orderId,
            'charge.error',
            `✕ Request to Tollgate failed before an answer (attempt #${attemptNo}). Whether it arrived is unknown; we will check its books before trying again.`,
            { attempt: attemptNo },
          )
        }
        return
      }
      const status = result.status ?? 0
      const body = result.body
      if (status === 201) {
        const chargeId = body && typeof body.id === 'string' ? body.id : `unknown_${randomUUID().slice(0, 8)}`
        const amount = body && Number.isFinite(Number(body.amountCents)) ? Number(body.amountCents) : row.amountCents
        const existing = this.one<any>('SELECT * FROM charges WHERE id = ?', chargeId)
        if (!existing) {
          const anyKeeper = this.one<any>('SELECT id FROM charges WHERE orderId = ? AND keeper = 1', orderId)
          this.run(
            'INSERT INTO charges (id, orderId, amountCents, keeper, status, discoveredAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
            chargeId,
            orderId,
            amount,
            anyKeeper ? 0 : 1,
            'paid',
            now,
            now,
          )
        }
        this.run(
          `UPDATE orders SET status = 'paid', paidAt = ?, phase = 'settling', waitUntil = ?, lastOutcome = 'success', lookFails = 0, updatedAt = ? WHERE id = ?`,
          now,
          now,
          now,
          orderId,
        )
        this.tl(orderId, 'charge.response', `← Tollgate answered 201: charge ${chargeId} is paid (${money(amount)}).`, {
          attempt: attemptNo,
          status: 201,
          chargeId,
        })
        this.tl(
          orderId,
          'decision',
          `Decision: PAID — Tollgate confirmed charge ${chargeId}. It can create a duplicate silently, so we will check its books and return any extra charge.`,
          { decision: 'paid', reason: '201-response', chargeId },
        )
      } else if (status === 402) {
        const reason = body && body.reason ? String(body.reason) : 'card refused'
        this.run(
          `UPDATE orders SET phase = 'refused', lastOutcome = 'declined', had402 = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`,
          startedAt + ABSENT_CONFIRM_MS,
          now,
          orderId,
        )
        this.tl(orderId, 'charge.response', `← Tollgate answered 402: declined (${reason}).`, { attempt: attemptNo, status: 402 })
        this.tl(
          orderId,
          'note',
          "Not calling it failed yet — Tollgate has been wrong about a 402 before, so we will check its books after the 8.5s safety window.",
        )
      } else if (status === 429) {
        const wait = this.retryBackoff(attemptNo, 150, 1000)
        this.run(
          `UPDATE orders SET phase = 'charge', lastOutcome = 'busy', waitUntil = ?, updatedAt = ? WHERE id = ?`,
          now + wait,
          now,
          orderId,
        )
        this.tl(orderId, 'charge.response', `← Tollgate answered 429: busy — nothing was charged. Will try again in ${wait}ms.`, {
          attempt: attemptNo,
          status: 429,
        })
      } else if (status === 503) {
        const wait = this.retryBackoff(attemptNo, 150, 1000)
        this.run(
          `UPDATE orders SET phase = 'charge', lastOutcome = 'down', waitUntil = ?, updatedAt = ? WHERE id = ?`,
          now + wait,
          now,
          orderId,
        )
        this.tl(orderId, 'charge.response', `← Tollgate answered 503: down — nothing was charged. Will try again in ${wait}ms.`, {
          attempt: attemptNo,
          status: 503,
        })
      } else {
        this.run(
          `UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`,
          startedAt + ABSENT_CONFIRM_MS,
          now,
          orderId,
        )
        this.tl(
          orderId,
          'charge.response',
          `← Tollgate answered ${status}${status === 500 ? ' (internal error)' : ''}: outcome unknown — a 500 can happen after taking the money. Nothing will be retried until we check its books after the safety window.`,
          { attempt: attemptNo, status },
        )
      }
    })
  }

  private launchLook(orderId: string, purpose: string) {
    if (this.lookInFlight.has(orderId)) return
    const startedAt = Date.now()
    this.lookInFlight.add(orderId)
    this.activeLook++
    this.activeTotal++
    try {
      this.tl(
        orderId,
        'look.sent',
        `→ Tollgate: GET /charges?reference=${orderId} — reading the books (${purpose === 'settling' ? 'checking for duplicates & refunds' : purpose === 'refused' ? 'confirming the refusal' : 'checking what happened'}).`,
        { purpose },
      )
    } catch {}
    void (async () => {
      let result: { status?: number; body?: any; error?: string; elapsed: number } = { elapsed: 0 }
      const t0 = Date.now()
      try {
        const res = await fetch(`${this.vendorUrl}/charges?reference=${encodeURIComponent(orderId)}`, {
          method: 'GET',
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(LOOK_TIMEOUT_MS),
        })
        const text = await res.text().catch(() => '')
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 }
      } catch (e: any) {
        const elapsed = Date.now() - t0
        const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError' || elapsed >= LOOK_TIMEOUT_MS - 100
        result = { error: timedOut ? 'timeout' : 'network', elapsed }
      }
      try {
        if (!this.stopped) this.handleLookResult(orderId, purpose, startedAt, result)
      } catch (e) {
        console.error(`[${this.label}] handleLookResult error`, e)
      } finally {
        this.lookInFlight.delete(orderId)
        this.activeLook--
        this.activeTotal--
      }
    })()
  }

  private handleLookResult(
    orderId: string,
    purpose: string,
    startedAt: number,
    result: { status?: number; body?: any; error?: string; elapsed: number },
  ) {
    if (this.stopped) return
    const now = Date.now()

    // Failures: nothing learned, keep the existing phase and back off.
    const failed =
      !!result.error || result.status !== 200 || !Array.isArray(result.body)
    if (failed) {
      this.tx(() => {
        const row = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)
        if (!row) return
        if (row.status === 'failed' || (row.status === 'paid' && row.settledAt)) return
        const fails = (row.lookFails ?? 0) + 1
        const wait = this.lookBackoff(fails)
        this.run('UPDATE orders SET lookFails = ?, waitUntil = ?, updatedAt = ? WHERE id = ?', fails, now + wait, now, orderId)
        let why: string
        if (result.error === 'timeout') {
          why = `✕ No answer from Tollgate's books within ${LOOK_TIMEOUT_MS / 1000}s. Nothing learned; will look again in ${wait}ms.`
        } else if (result.error) {
          why = `✕ Books check could not reach Tollgate. Nothing learned; will look again in ${wait}ms.`
        } else if (result.status === 500) {
          why = `← Tollgate answered 500 to the books check; nothing learned. Will look again in ${wait}ms.`
        } else if (result.status === 503) {
          why = `← Tollgate answered 503 (down) to the books check; nothing learned. Will look again in ${wait}ms.`
        } else {
          why = `← Tollgate answered ${result.status} to the books check; nothing learned. Will look again in ${wait}ms.`
        }
        this.tl(orderId, 'look.failed', why, { purpose, error: result.error ?? null, status: result.status ?? null })
      })
      return
    }

    const list = result.body as any[]
    this.tx(() => {
      const row = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)
      if (!row) return
      if (row.status === 'failed' || (row.status === 'paid' && row.settledAt)) return
      const lastAttemptAt = row.lastAttemptAt ?? 0
      const safe = lastAttemptAt > 0 && startedAt >= lastAttemptAt + ABSENT_CONFIRM_MS
      const elapsedSinceAttempt = lastAttemptAt ? Math.max(0, startedAt - lastAttemptAt) : 0

      // Log what the books said.
      if (list.length === 0) {
        this.tl(
          orderId,
          'look.result',
          `← Tollgate's books show 0 charges for ${orderId} (${Math.round(elapsedSinceAttempt)}ms after our last attempt${safe ? '; past the 8.5s safety window, so this is conclusive' : ' — too early to rule out a late charge'}).`,
          { count: 0, safe, purpose },
        )
      } else {
        const parts = list.map((c: any) => {
          const id = String(c?.id ?? '?')
          const st = c?.status === 'refunded' ? 'refunded' : 'paid'
          const amt = Number(c?.amountCents)
          return `${id}: ${st}${Number.isFinite(amt) ? ` (${money(amt)})` : ''}`
        })
        this.tl(
          orderId,
          'look.result',
          `← Tollgate's books show ${list.length} charge${list.length === 1 ? '' : 's'}: ${parts.join(', ')} (${Math.round(elapsedSinceAttempt)}ms after our last attempt${safe ? '; past the safety window, so complete' : ''}).`,
          { count: list.length, safe, purpose },
        )
      }

      // Upsert everything the books report. Never delete charges we already know about.
      for (const c of list) {
        if (!c || typeof c.id !== 'string' || !c.id) continue
        const st = c.status === 'refunded' ? 'refunded' : 'paid'
        const amt = Number.isFinite(Number(c.amountCents)) ? Number(c.amountCents) : row.amountCents
        const existing = this.one<any>('SELECT * FROM charges WHERE id = ?', c.id)
        if (!existing) {
          this.run(
            'INSERT INTO charges (id, orderId, amountCents, keeper, status, discoveredAt, updatedAt) VALUES (?, ?, ?, 0, ?, ?, ?)',
            c.id,
            orderId,
            amt,
            st,
            now,
            now,
          )
        } else {
          if (existing.status !== st || existing.amountCents !== amt) {
            this.run('UPDATE charges SET status = ?, amountCents = ?, updatedAt = ? WHERE id = ?', st, amt, now, c.id)
          }
        }
      }

      const charges = this.q<any>('SELECT * FROM charges WHERE orderId = ? ORDER BY discoveredAt ASC, id ASC', orderId)

      // Pick one keeper if charges exist; everything else gets refunded.
      if (charges.length > 0) {
        let keeperId: string | null = null
        for (const c of charges) {
          if (c.keeper === 1) {
            keeperId = c.id
            break
          }
        }
        if (!keeperId) {
          keeperId = charges[0].id
          this.run('UPDATE charges SET keeper = CASE WHEN id = ? THEN 1 ELSE 0 END, updatedAt = ? WHERE orderId = ?', keeperId, now, orderId)
        }
        for (const c of charges) {
          c.keeper = c.id === keeperId ? 1 : 0
          if (c.keeper === 1) continue
          const refund = this.one<any>('SELECT * FROM refunds WHERE chargeId = ?', c.id)
          if (!refund) {
            this.run('UPDATE orders SET hadDuplicate = 1, updatedAt = ? WHERE id = ?', now, orderId)
            this.run(
              `INSERT INTO refunds (chargeId, orderId, amountCents, state, createdAt, attempts, nextAttemptAt)
               VALUES (?, ?, ?, 'pending', ?, 0, ?)`,
              c.id,
              orderId,
              c.amountCents,
              now,
              now,
            )
            this.tl(
              orderId,
              'decision',
              `Decision: keep charge ${keeperId}; duplicate charge ${c.id} (${money(c.amountCents)}) will be refunded automatically.`,
              { decision: 'refund-duplicate', keeper: keeperId, refundCharge: c.id },
            )
          } else if (c.status === 'refunded') {
            if (refund.state !== 'done') {
              this.run('UPDATE refunds SET state = ?, doneAt = ?, confirmedByLook = 1 WHERE chargeId = ?', 'done', now, c.id)
              this.tl(orderId, 'refund.result', `← Books confirm duplicate charge ${c.id} is refunded.`, { chargeId: c.id, via: 'look' })
            } else if (!refund.confirmedByLook) {
              this.run('UPDATE refunds SET confirmedByLook = 1 WHERE chargeId = ?', c.id)
              this.tl(orderId, 'refund.result', `← Books confirm duplicate charge ${c.id} is refunded.`, { chargeId: c.id, via: 'look' })
            }
          } else {
            // Books still show it paid.
            if (refund.state === 'done') {
              // Only distrust a previous 200 after the 2s books lag has certainly passed.
              if (startedAt >= (refund.doneAt ?? 0) + 2500) {
                this.run('UPDATE refunds SET state = ?, confirmedByLook = 0, nextAttemptAt = ?, doneAt = NULL WHERE chargeId = ?', 'pending', now, c.id)
                this.tl(orderId, 'note', `Books still show ${c.id} as paid after a refund confirmation; re-opening the refund.`, { chargeId: c.id })
              }
            }
          }
        }
      }

      const pendingRefundRow = this.one<any>(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE orderId = ? AND state = 'pending'",
        orderId,
      )
      const pendingCount = Number(pendingRefundRow?.cnt ?? 0)
      const doneUnconfirmed = this.one<any>(
        "SELECT COUNT(*) AS cnt FROM refunds WHERE orderId = ? AND state = 'done' AND confirmedByLook = 0",
        orderId,
      )
      const unconfirmedCount = Number(doneUnconfirmed?.cnt ?? 0)

      if (charges.length > 0) {
        if (row.status === 'working') {
          // The books prove money was taken: this order is paid, permanently.
          const wasRefused = row.phase === 'refused'
          const wasAmbiguous = row.phase === 'verify' || row.lastOutcome === 'ambiguous'
          const keeper = charges.find((c) => c.keeper === 1) ?? charges[0]
          this.run(
            `UPDATE orders SET status = 'paid', paidAt = ?, phase = 'settling', waitUntil = ?,
               falseDeclineRecovered = CASE WHEN ? THEN 1 ELSE falseDeclineRecovered END,
               timeoutRecovered = CASE WHEN ? THEN 1 ELSE timeoutRecovered END,
               lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`,
            now,
            now,
            wasRefused ? 1 : 0,
            wasAmbiguous && !wasRefused ? 1 : 0,
            startedAt,
            now,
            orderId,
          )
          const why = wasRefused
            ? 'Tollgate had said the card was refused, but its books show the charge — false decline caught.'
            : wasAmbiguous
              ? 'The earlier request timed out or errored, yet the books show the charge — found without retrying blindly.'
              : 'Confirmed in the books.'
          this.tl(
            orderId,
            'decision',
            `Decision: PAID — Tollgate's books show charge ${keeper.id}. ${why}`,
            { decision: 'paid', reason: wasRefused ? 'false-decline-recovered' : wasAmbiguous ? 'ambiguous-recovered' : 'books', chargeId: keeper.id },
          )
        }

        // Settling logic applies to both freshly-paid and already-paid orders.
        const fresh = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)!
        if (fresh.status === 'paid') {
          const refunds = this.q<any>('SELECT * FROM refunds WHERE orderId = ?', orderId)
          const allConfirmed = refunds.every((r) => r.state === 'done' && r.confirmedByLook === 1)
          const keeperPaid = charges.some((c) => c.keeper === 1 && c.status === 'paid')
          if (safe && pendingCount === 0 && unconfirmedCount === 0 && allConfirmed && keeperPaid) {
            const nExtra = refunds.length
            this.run(
              `UPDATE orders SET phase = 'settled', settledAt = ?, waitUntil = 0, refundDoneAt = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`,
              now,
              now,
              startedAt,
              now,
              orderId,
            )
            const keeper = charges.find((c) => c.keeper === 1)
            this.tl(
              orderId,
              'decision',
              nExtra > 0
                ? `Decision: SETTLED — one charge kept (${keeper?.id ?? '?'}), ${nExtra} duplicate charge${nExtra === 1 ? '' : 's'} returned. The books are clean.`
                : `Decision: SETTLED — Tollgate's books confirm exactly one charge (${keeper?.id ?? '?'}). The books are clean.`,
              { decision: 'settled', keeper: keeper?.id ?? null, refunded: nExtra },
            )
          } else {
            let waitUntil: number
            if (!safe) {
              waitUntil = lastAttemptAt + ABSENT_CONFIRM_MS
            } else if (pendingCount > 0) {
              waitUntil = now + 1500
            } else if (unconfirmedCount > 0) {
              const oldestUnconfirmed = this.one<any>(
                "SELECT MIN(doneAt) AS d FROM refunds WHERE orderId = ? AND state = 'done' AND confirmedByLook = 0",
                orderId,
              )
              waitUntil = Math.max(now + 300, (oldestUnconfirmed?.d ?? now) + 2300)
            } else {
              waitUntil = now + 1000
            }
            this.run(
              'UPDATE orders SET phase = ?, waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?',
              fresh.phase === 'settling' ? 'settling' : 'settling',
              waitUntil,
              startedAt,
              now,
              orderId,
            )
          }
        }
        return
      }

      // The books show zero charges for this reference.
      if (row.status === 'working') {
        if (row.phase === 'refused') {
          if (safe) {
            this.run(
              `UPDATE orders SET status = 'failed', phase = 'done', resolvedAt = ?, waitUntil = 0, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`,
              now,
              startedAt,
              now,
              orderId,
            )
            this.tl(
              orderId,
              'decision',
              "Decision: FAILED — the card was refused and Tollgate's books show no charge after the safety window. Nothing was taken; the customer was not charged.",
              { decision: 'failed', reason: 'declined-and-no-charge' },
            )
          } else {
            this.run(
              'UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?',
              lastAttemptAt + ABSENT_CONFIRM_MS,
              startedAt,
              now,
              orderId,
            )
          }
        } else {
          // phase 'verify' from an unanswered/errored request
          if (safe) {
            this.run(
              `UPDATE orders SET phase = 'charge', lastOutcome = 'confirmed-absent', waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`,
              now,
              startedAt,
              now,
              orderId,
            )
            this.tl(
              orderId,
              'decision',
              'Decision: no charge exists for the last request, so nothing was taken. It is safe to try the card again.',
              { decision: 'retry-safe' },
            )
          } else {
            this.run(
              'UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?',
              lastAttemptAt + ABSENT_CONFIRM_MS,
              startedAt,
              now,
              orderId,
            )
          }
        }
        return
      }

      // Paid order whose books check came back empty: never downgrade; look again.
      if (row.status === 'paid') {
        const waitUntil = safe ? now + 1000 : lastAttemptAt + ABSENT_CONFIRM_MS
        this.run(
          'UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?',
          waitUntil,
          startedAt,
          now,
          orderId,
        )
      }
    })
  }

  private launchRefund(r: any) {
    if (this.refundInFlight.has(r.chargeId)) return
    const startedAt = Date.now()
    this.refundInFlight.add(r.chargeId)
    this.activeRefund++
    this.activeTotal++
    try {
      this.tx(() => {
        const cur = this.one<any>('SELECT * FROM refunds WHERE chargeId = ?', r.chargeId)
        if (!cur || cur.state !== 'pending') return
        this.run('UPDATE refunds SET attempts = attempts + 1, lastAttemptAt = ? WHERE chargeId = ?', startedAt, r.chargeId)
        this.tl(
          r.orderId,
          'refund.sent',
          `→ Tollgate: POST /charges/${r.chargeId}/refund (duplicate ${money(cur.amountCents)}, attempt #${cur.attempts + 1}).`,
          { chargeId: r.chargeId, attempt: cur.attempts + 1 },
        )
      })
    } catch {}
    void (async () => {
      let result: { status?: number; body?: any; error?: string; elapsed: number } = { elapsed: 0 }
      const t0 = Date.now()
      try {
        const res = await fetch(`${this.vendorUrl}/charges/${encodeURIComponent(r.chargeId)}/refund`, {
          method: 'POST',
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(REFUND_TIMEOUT_MS),
        })
        const text = await res.text().catch(() => '')
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 }
      } catch (e: any) {
        const elapsed = Date.now() - t0
        const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError' || elapsed >= REFUND_TIMEOUT_MS - 100
        result = { error: timedOut ? 'timeout' : 'network', elapsed }
      }
      try {
        if (!this.stopped) this.handleRefundResult(r.chargeId, r.orderId, startedAt, result)
      } catch (e) {
        console.error(`[${this.label}] handleRefundResult error`, e)
      } finally {
        this.refundInFlight.delete(r.chargeId)
        this.activeRefund--
        this.activeTotal--
      }
    })()
  }

  private handleRefundResult(
    chargeId: string,
    orderId: string,
    startedAt: number,
    result: { status?: number; body?: any; error?: string; elapsed: number },
  ) {
    if (this.stopped) return
    const now = Date.now()
    this.tx(() => {
      const refund = this.one<any>('SELECT * FROM refunds WHERE chargeId = ?', chargeId)
      if (!refund) return
      const row = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)
      if (!row || row.status === 'failed') return
      if (result.status === 200) {
        this.run(
          "UPDATE refunds SET state = 'done', doneAt = COALESCE(doneAt, ?), confirmedByLook = CASE WHEN state = 'done' THEN confirmedByLook ELSE 0 END WHERE chargeId = ?",
          now,
          chargeId,
        )
        this.tl(orderId, 'refund.result', `← Tollgate answered 200: duplicate charge ${chargeId} is refunded.`, {
          chargeId,
          status: 200,
        })
        if (row.status === 'paid' && row.phase === 'settling') {
          this.run(
            'UPDATE orders SET refundDoneAt = CASE WHEN refundDoneAt IS NULL OR refundDoneAt < ? THEN ? ELSE refundDoneAt END, updatedAt = ? WHERE id = ?',
            now,
            now,
            now,
            orderId,
          )
          const pending = this.one<any>("SELECT COUNT(*) AS cnt FROM refunds WHERE orderId = ? AND state = 'pending'", orderId)
          if (Number(pending?.cnt ?? 0) === 0) {
            const cur = this.one<OrderRow>('SELECT * FROM orders WHERE id = ?', orderId)!
            const target = Math.max(now + 2300, cur.settledAt ? 0 : now + 2300)
            const existingWait = cur.waitUntil ?? 0
            const waitUntil = Math.max(existingWait, target)
            this.run('UPDATE orders SET phase = ?, waitUntil = ?, updatedAt = ? WHERE id = ?', 'settling', waitUntil, now, orderId)
          }
        }
        return
      }
      // A late failure reply for a refund the books already confirmed is harmless.
      if (refund.state === 'done' && refund.confirmedByLook === 1) {
        return
      }
      // 500 / timeout / network / anything else: refund is idempotent, so retry safely.
      const attempts = (refund.attempts ?? 1)
      const wait = this.retryBackoff(attempts, 200, 1000)
      this.run('UPDATE refunds SET nextAttemptAt = ? WHERE chargeId = ?', now + wait, chargeId)
      if (result.error === 'timeout') {
        this.tl(
          orderId,
          'refund.result',
          `✕ No answer to the refund request for ${chargeId} within ${REFUND_TIMEOUT_MS / 1000}s. It may already be refunded; retrying is safe and will check the books.`,
          { chargeId, error: 'timeout' },
        )
      } else if (result.status === 500) {
        this.tl(orderId, 'refund.result', `← Tollgate answered 500 to the refund for ${chargeId}; it did not go through. Will retry in ${wait}ms.`, {
          chargeId,
          status: 500,
        })
      } else if (result.status === 503) {
        this.tl(orderId, 'refund.result', `← Tollgate answered 503 (down) to the refund for ${chargeId}. Will retry in ${wait}ms.`, {
          chargeId,
          status: 503,
        })
      } else {
        this.tl(
          orderId,
          'refund.result',
          `← Refund for ${chargeId} got ${result.error ?? result.status}; will retry in ${wait}ms.`,
          { chargeId, status: result.status ?? null, error: result.error ?? null },
        )
      }
    })
  }

  // ---------- Crash recovery ----------

  private recoverOnStartup() {
    const now = Date.now()
    const open = this.q<OrderRow>(
      `SELECT * FROM orders WHERE status = 'working' OR (status = 'paid' AND settledAt IS NULL)`,
    )
    if (open.length === 0) return
    this.tx(() => {
      for (const row of open) {
        this.tl(row.id, 'service.restarted', 'Service restarted — resuming this order from what was saved on disk. Nothing already sent is repeated blindly.')
        if (row.status === 'working' && row.phase === 'inflight') {
          const safeAt = (row.lastAttemptAt ?? now) + ABSENT_CONFIRM_MS
          this.run(
            `UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`,
            Math.max(now, safeAt),
            now,
            row.id,
          )
        } else if (row.status === 'working' && (row.phase === 'verify' || row.phase === 'refused')) {
          const safeAt = (row.lastAttemptAt ?? 0) + ABSENT_CONFIRM_MS
          if (safeAt > now) this.run('UPDATE orders SET waitUntil = ? WHERE id = ?', safeAt, row.id)
        } else if (row.status === 'paid' && !row.settledAt) {
          if (!row.waitUntil || row.waitUntil < now) this.run('UPDATE orders SET waitUntil = ? WHERE id = ?', now, row.id)
        }
      }
    })
  }
}
