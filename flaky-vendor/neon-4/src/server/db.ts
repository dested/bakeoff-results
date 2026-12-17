import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { formatElapsedClock, formatMoney } from '../shared/catalog'
import type {
  AttemptState,
  ChargeAttemptRecord,
  EventDirection,
  OpsOrderDetail,
  OpsOrderRow,
  OrderEventRecord,
  OrderPhase,
  PublicOrder,
  PublicStatus,
  VendorChargeRecord,
} from '../shared/types'

export interface OrderDbRow {
  id: string
  idempotency_key: string
  customer: string
  item: string
  card: string
  card_last4: string
  amount_cents: number
  status: PublicStatus
  phase: OrderPhase
  public_message: string
  primary_charge_id: string | null
  attempts_count: number
  refund_attempts_count: number
  audit_not_before: number | null
  audit_verified_at: number | null
  next_action_at: number
  created_at: number
  updated_at: number
  settled_at: number | null
  had_false_decline: number
  had_duplicate_charge: number
  had_duplicate_refunded: number
  had_uncertain_recovery: number
  duplicate_refunded_cents: number
  manual_flag: number
  manual_note: string | null
  anomaly_reason: string | null
  replay_count: number
}

export interface HealthSampleInput {
  at: number
  operation: 'charge' | 'lookup' | 'refund' | 'probe'
  outcome:
    | 'ok'
    | 'slow'
    | 'busy_429'
    | 'error_500'
    | 'down_503'
    | 'timeout'
    | 'declined_402'
    | 'false_decline'
    | 'double_charge'
  httpStatus: number | null
  latencyMs: number
}

export interface AddEventInput {
  orderId: string
  at?: number
  direction: EventDirection
  kind: string
  summary: string
  httpMethod?: string | null
  httpPath?: string | null
  httpStatus?: number | null
  latencyMs?: number | null
  payload?: Record<string, unknown> | null
}

const ATTENTION_WAIT_MS = 45_000
const ATTENTION_REFUND_WAIT_MS = 30_000

export class PinwheelStore {
  readonly db: Database
  readonly isMemory: boolean

  constructor(dbPath: string) {
    this.isMemory = dbPath === ':memory:'
    if (!this.isMemory) {
      mkdirSync(dirname(dbPath), { recursive: true })
    }
    this.db = new Database(dbPath, { create: true })
    this.init()
  }

  private init() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT NOT NULL UNIQUE,
        customer TEXT NOT NULL,
        item TEXT NOT NULL,
        card TEXT NOT NULL,
        card_last4 TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('working', 'paid', 'failed')),
        phase TEXT NOT NULL,
        public_message TEXT NOT NULL,
        primary_charge_id TEXT,
        attempts_count INTEGER NOT NULL DEFAULT 0,
        refund_attempts_count INTEGER NOT NULL DEFAULT 0,
        audit_not_before INTEGER,
        audit_verified_at INTEGER,
        next_action_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        settled_at INTEGER,
        had_false_decline INTEGER NOT NULL DEFAULT 0,
        had_duplicate_charge INTEGER NOT NULL DEFAULT 0,
        had_duplicate_refunded INTEGER NOT NULL DEFAULT 0,
        had_uncertain_recovery INTEGER NOT NULL DEFAULT 0,
        duplicate_refunded_cents INTEGER NOT NULL DEFAULT 0,
        manual_flag INTEGER NOT NULL DEFAULT 0,
        manual_note TEXT,
        anomaly_reason TEXT,
        replay_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_orders_status_next ON orders(status, next_action_at);
      CREATE INDEX IF NOT EXISTS idx_orders_phase_next ON orders(phase, next_action_at);
      CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

      CREATE TABLE IF NOT EXISTS charge_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL REFERENCES orders(id),
        attempt_no INTEGER NOT NULL,
        state TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        safe_after INTEGER NOT NULL,
        http_status INTEGER,
        vendor_charge_id TEXT,
        detail TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_attempts_order ON charge_attempts(order_id, attempt_no);

      CREATE TABLE IF NOT EXISTS vendor_charges (
        charge_id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id),
        amount_cents INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('paid', 'refunded')),
        is_primary INTEGER NOT NULL DEFAULT 0,
        discovered_via TEXT NOT NULL,
        first_seen_at INTEGER NOT NULL,
        refund_requested_at INTEGER,
        refunded_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_charges_order ON vendor_charges(order_id, status);

      CREATE TABLE IF NOT EXISTS order_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL REFERENCES orders(id),
        at INTEGER NOT NULL,
        seq INTEGER NOT NULL,
        direction TEXT NOT NULL,
        kind TEXT NOT NULL,
        summary TEXT NOT NULL,
        http_method TEXT,
        http_path TEXT,
        http_status INTEGER,
        latency_ms INTEGER,
        payload_json TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id, seq);

      CREATE TABLE IF NOT EXISTS vendor_health_samples (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER NOT NULL,
        operation TEXT NOT NULL,
        outcome TEXT NOT NULL,
        http_status INTEGER,
        latency_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_health_at ON vendor_health_samples(at);

      CREATE TABLE IF NOT EXISTS unmatched_webhooks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER NOT NULL,
        event TEXT,
        charge_id TEXT,
        reference TEXT,
        raw_json TEXT
      );
    `)
  }

  close() {
    this.db.close()
  }

  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)()
  }

  addEvent(input: AddEventInput): OrderEventRecord {
    const at = input.at ?? Date.now()
    const row = this.db
      .query<{ nextSeq: number }, [string]>(
        'SELECT COALESCE(MAX(seq), 0) + 1 AS nextSeq FROM order_events WHERE order_id = ?',
      )
      .get(input.orderId)
    const seq = row?.nextSeq ?? 1
    const payloadJson = input.payload ? JSON.stringify(input.payload) : null
    const res = this.db
      .query(
        `INSERT INTO order_events (order_id, at, seq, direction, kind, summary, http_method, http_path, http_status, latency_ms, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.orderId,
        at,
        seq,
        input.direction,
        input.kind,
        input.summary,
        input.httpMethod ?? null,
        input.httpPath ?? null,
        input.httpStatus ?? null,
        input.latencyMs ?? null,
        payloadJson,
      )
    return {
      id: Number(res.lastInsertRowid),
      orderId: input.orderId,
      at,
      seq,
      direction: input.direction,
      kind: input.kind,
      summary: input.summary,
      httpMethod: input.httpMethod ?? null,
      httpPath: input.httpPath ?? null,
      httpStatus: input.httpStatus ?? null,
      latencyMs: input.latencyMs ?? null,
      payload: input.payload ?? null,
    }
  }

  createOrGetOrder(input: {
    id: string
    key: string
    customer: string
    item: string
    card: string
    amountCents: number
    initialMessage: string
    now: number
  }): { order: OrderDbRow; created: boolean } {
    return this.transaction(() => {
      const existing = this.db
        .query<OrderDbRow, [string]>('SELECT * FROM orders WHERE idempotency_key = ?')
        .get(input.key)
      if (existing) {
        if (existing.replay_count < 25) {
          this.db
            .query('UPDATE orders SET replay_count = replay_count + 1, updated_at = ? WHERE id = ?')
            .run(input.now, existing.id)
          this.addEvent({
            orderId: existing.id,
            at: input.now,
            direction: 'customer',
            kind: 'order.idempotent_replay',
            summary: `Duplicate submit received with the same key — safely returned existing order (${existing.status}) without starting another charge.`,
            payload: { key: input.key, replayNumber: existing.replay_count + 1 },
          })
        }
        return { order: existing, created: false }
      }

      const digits = input.card.replace(/\D/g, '')
      const last4 = (digits.length >= 4 ? digits.slice(-4) : input.card.slice(-4)).padStart(4, '•')

      this.db
        .query(
          `INSERT INTO orders (
            id, idempotency_key, customer, item, card, card_last4, amount_cents,
            status, phase, public_message, next_action_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'working', 'QUEUED', ?, ?, ?, ?)`,
        )
        .run(
          input.id,
          input.key,
          input.customer,
          input.item,
          input.card,
          last4,
          input.amountCents,
          input.initialMessage,
          input.now,
          input.now,
          input.now,
        )

      this.addEvent({
        orderId: input.id,
        at: input.now,
        direction: 'customer',
        kind: 'order.created',
        summary: `${input.customer} ordered ${input.item} (${formatMoney(input.amountCents)}) on card •••• ${last4}. Order saved safely to disk.`,
        payload: {
          key: input.key,
          customer: input.customer,
          item: input.item,
          amountCents: input.amountCents,
          cardLast4: last4,
        },
      })

      const created = this.db
        .query<OrderDbRow, [string]>('SELECT * FROM orders WHERE id = ?')
        .get(input.id)!
      return { order: created, created: true }
    })
  }

  getOrderById(id: string): OrderDbRow | null {
    return this.db.query<OrderDbRow, [string]>('SELECT * FROM orders WHERE id = ?').get(id)
  }

  getPublicOrder(id: string): PublicOrder | null {
    return this.db
      .query<PublicOrder, [string]>(
        'SELECT id, idempotency_key AS key, status, public_message AS message FROM orders WHERE id = ?',
      )
      .get(id)
  }

  listPublicOrders(): PublicOrder[] {
    return this.db
      .query<PublicOrder, []>(
        'SELECT id, idempotency_key AS key, status, public_message AS message FROM orders ORDER BY created_at ASC',
      )
      .all()
  }

  getLatestAttempt(orderId: string): ChargeAttemptRecord | null {
    const r = this.db
      .query<
        {
          id: number
          order_id: string
          attempt_no: number
          state: AttemptState
          started_at: number
          ended_at: number | null
          safe_after: number
          http_status: number | null
          vendor_charge_id: string | null
          detail: string | null
        },
        [string]
      >('SELECT * FROM charge_attempts WHERE order_id = ? ORDER BY attempt_no DESC LIMIT 1')
      .get(orderId)
    if (!r) return null
    return {
      id: r.id,
      orderId: r.order_id,
      attemptNo: r.attempt_no,
      state: r.state,
      startedAt: r.started_at,
      endedAt: r.ended_at,
      safeAfter: r.safe_after,
      httpStatus: r.http_status,
      vendorChargeId: r.vendor_charge_id,
      detail: r.detail,
    }
  }

  getAttempts(orderId: string): ChargeAttemptRecord[] {
    return this.db
      .query<
        {
          id: number
          order_id: string
          attempt_no: number
          state: AttemptState
          started_at: number
          ended_at: number | null
          safe_after: number
          http_status: number | null
          vendor_charge_id: string | null
          detail: string | null
        },
        [string]
      >('SELECT * FROM charge_attempts WHERE order_id = ? ORDER BY attempt_no ASC')
      .all(orderId)
      .map((r) => ({
        id: r.id,
        orderId: r.order_id,
        attemptNo: r.attempt_no,
        state: r.state,
        startedAt: r.started_at,
        endedAt: r.ended_at,
        safeAfter: r.safe_after,
        httpStatus: r.http_status,
        vendorChargeId: r.vendor_charge_id,
        detail: r.detail,
      }))
  }

  hasBlockingAttempt(orderId: string): boolean {
    const r = this.db
      .query<{ cnt: number }, [string]>(
        `SELECT COUNT(*) AS cnt FROM charge_attempts
         WHERE order_id = ? AND state IN ('IN_FLIGHT', 'UNCERTAIN', 'DECLINED_UNVERIFIED', 'PAID', 'FALSE_DECLINE_PAID')`,
      )
      .get(orderId)
    return (r?.cnt ?? 0) > 0
  }

  getVendorCharges(orderId: string): VendorChargeRecord[] {
    return this.db
      .query<
        {
          charge_id: string
          order_id: string
          amount_cents: number
          status: 'paid' | 'refunded'
          is_primary: number
          discovered_via: string
          first_seen_at: number
          refund_requested_at: number | null
          refunded_at: number | null
        },
        [string]
      >('SELECT * FROM vendor_charges WHERE order_id = ? ORDER BY first_seen_at ASC, charge_id ASC')
      .all(orderId)
      .map((r) => ({
        chargeId: r.charge_id,
        orderId: r.order_id,
        amountCents: r.amount_cents,
        status: r.status,
        isPrimary: r.is_primary === 1,
        discoveredVia: r.discovered_via,
        firstSeenAt: r.first_seen_at,
        refundRequestedAt: r.refund_requested_at,
        refundedAt: r.refunded_at,
      }))
  }

  upsertVendorCharge(input: {
    chargeId: string
    orderId: string
    amountCents: number
    status: 'paid' | 'refunded'
    isPrimary?: boolean
    discoveredVia: string
    now: number
  }) {
    const existing = this.db
      .query<{ status: 'paid' | 'refunded'; is_primary: number; refunded_at: number | null }, [string]>(
        'SELECT status, is_primary, refunded_at FROM vendor_charges WHERE charge_id = ?',
      )
      .get(input.chargeId)

    if (!existing) {
      this.db
        .query(
          `INSERT INTO vendor_charges (charge_id, order_id, amount_cents, status, is_primary, discovered_via, first_seen_at, refunded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.chargeId,
          input.orderId,
          input.amountCents,
          input.status,
          input.isPrimary ? 1 : 0,
          input.discoveredVia,
          input.now,
          input.status === 'refunded' ? input.now : null,
        )
      return
    }

    // Never regress a confirmed 'refunded' charge back to 'paid' just because GET /charges?reference= lags by BEHIND_MS
    const nextStatus = existing.status === 'refunded' ? 'refunded' : input.status
    const nextPrimary = existing.is_primary === 1 || input.isPrimary ? 1 : 0
    const nextRefundedAt =
      existing.refunded_at ?? (nextStatus === 'refunded' ? input.now : null)

    this.db
      .query(
        'UPDATE vendor_charges SET status = ?, is_primary = ?, refunded_at = ? WHERE charge_id = ?',
      )
      .run(nextStatus, nextPrimary, nextRefundedAt, input.chargeId)
  }

  markChargeRefunded(chargeId: string, now: number): boolean {
    const existing = this.db
      .query<{ status: string }, [string]>('SELECT status FROM vendor_charges WHERE charge_id = ?')
      .get(chargeId)
    if (!existing) return false
    const wasPaid = existing.status === 'paid'
    this.db
      .query(
        "UPDATE vendor_charges SET status = 'refunded', refunded_at = COALESCE(refunded_at, ?) WHERE charge_id = ?",
      )
      .run(now, chargeId)
    return wasPaid
  }

  recordHealthSample(sample: HealthSampleInput) {
    this.db
      .query(
        'INSERT INTO vendor_health_samples (at, operation, outcome, http_status, latency_ms) VALUES (?, ?, ?, ?, ?)',
      )
      .run(sample.at, sample.operation, sample.outcome, sample.httpStatus, sample.latencyMs)
  }

  getRecentHealthSamples(sinceMs: number): HealthSampleInput[] {
    return this.db
      .query<
        {
          at: number
          operation: HealthSampleInput['operation']
          outcome: HealthSampleInput['outcome']
          http_status: number | null
          latency_ms: number
        },
        [number]
      >('SELECT at, operation, outcome, http_status, latency_ms FROM vendor_health_samples WHERE at >= ? ORDER BY at ASC')
      .all(sinceMs)
      .map((r) => ({
        at: r.at,
        operation: r.operation,
        outcome: r.outcome,
        httpStatus: r.http_status,
        latencyMs: r.latency_ms,
      }))
  }

  pruneOldHealthSamples(beforeMs: number) {
    this.db.query('DELETE FROM vendor_health_samples WHERE at < ?').run(beforeMs)
  }

  recordUnmatchedWebhook(at: number, event: string, chargeId: string, reference: string, raw: unknown) {
    this.db
      .query(
        'INSERT INTO unmatched_webhooks (at, event, charge_id, reference, raw_json) VALUES (?, ?, ?, ?, ?)',
      )
      .run(at, event, chargeId, reference, JSON.stringify(raw))
  }

  getEvents(orderId: string): OrderEventRecord[] {
    return this.db
      .query<
        {
          id: number
          order_id: string
          at: number
          seq: number
          direction: EventDirection
          kind: string
          summary: string
          http_method: string | null
          http_path: string | null
          http_status: number | null
          latency_ms: number | null
          payload_json: string | null
        },
        [string]
      >('SELECT * FROM order_events WHERE order_id = ? ORDER BY seq ASC')
      .all(orderId)
      .map((r) => ({
        id: r.id,
        orderId: r.order_id,
        at: r.at,
        seq: r.seq,
        direction: r.direction,
        kind: r.kind,
        summary: r.summary,
        httpMethod: r.http_method,
        httpPath: r.http_path,
        httpStatus: r.http_status,
        latencyMs: r.latency_ms,
        payload: r.payload_json ? (JSON.parse(r.payload_json) as Record<string, unknown>) : null,
      }))
  }

  /**
   * Startup crash recovery: any attempt left IN_FLIGHT (or order stuck in CHARGING)
   * when the process died is immediately moved to VERIFYING_UNCERTAIN without ever
   * issuing a blind retry.
   */
  recoverAfterRestart(now: number, unknownSettleMs: number): number {
    return this.transaction(() => {
      const orphanedOrders = this.db
        .query<OrderDbRow, []>(
          `SELECT * FROM orders WHERE phase = 'CHARGING'
           OR id IN (SELECT DISTINCT order_id FROM charge_attempts WHERE state = 'IN_FLIGHT')`,
        )
        .all()

      for (const order of orphanedOrders) {
        const latest = this.getLatestAttempt(order.id)
        const safeAfter = latest
          ? Math.max(latest.safeAfter, latest.startedAt + unknownSettleMs)
          : now + unknownSettleMs

        this.db
          .query(
            `UPDATE charge_attempts
             SET state = 'UNCERTAIN', ended_at = COALESCE(ended_at, ?), safe_after = MAX(safe_after, ?), detail = COALESCE(detail, 'Process restarted while request was in flight')
             WHERE order_id = ? AND state = 'IN_FLIGHT'`,
          )
          .run(now, safeAfter, order.id)

        if (order.status === 'working') {
          this.db
            .query(
              `UPDATE orders
               SET phase = 'VERIFYING_UNCERTAIN',
                   public_message = ?,
                   next_action_at = ?,
                   updated_at = ?
               WHERE id = ?`,
            )
            .run(
              'Our service briefly restarted while checking your payment. We are verifying with our payment processor before trying again so you can never be charged twice.',
              now,
              now,
              order.id,
            )

          this.addEvent({
            orderId: order.id,
            at: now,
            direction: 'system',
            kind: 'system.restart_recovery',
            summary:
              'Service restarted while a payment request was in flight. Switched safely to ledger verification — will not re-charge until Tollgate confirms nothing was taken.',
            payload: { safeAfter },
          })
        }
      }

      // Also wake up any orders awaiting action whose next_action_at has already passed
      return orphanedOrders.length
    })
  }

  /**
   * Fetch pending work items sorted by strict operational priority:
   * 1. PAID_REFUNDING (give double-charged money back first!)
   * 2. VERIFYING_UNCERTAIN / VERIFYING_DECLINE (resolve money in doubt!)
   * 3. PAID_AUDITING (catch any duplicate charges right after visibility window!)
   * 4. QUEUED (FIFO by created_at)
   */
  getDueOrders(now: number, allowQueued: boolean, limit: number): OrderDbRow[] {
    const phases = allowQueued
      ? "('PAID_REFUNDING', 'VERIFYING_UNCERTAIN', 'VERIFYING_DECLINE', 'PAID_AUDITING', 'QUEUED')"
      : "('PAID_REFUNDING', 'VERIFYING_UNCERTAIN', 'VERIFYING_DECLINE', 'PAID_AUDITING')"

    return this.db
      .query<OrderDbRow, [number, number]>(
        `SELECT * FROM orders
         WHERE phase IN ${phases}
           AND next_action_at <= ?
         ORDER BY
           CASE phase
             WHEN 'PAID_REFUNDING' THEN 1
             WHEN 'VERIFYING_UNCERTAIN' THEN 2
             WHEN 'VERIFYING_DECLINE' THEN 3
             WHEN 'PAID_AUDITING' THEN 4
             WHEN 'QUEUED' THEN 5
             ELSE 6
           END ASC,
           created_at ASC
         LIMIT ?`,
      )
      .all(now, limit)
  }

  getNextScheduledTime(allowQueued: boolean): number | null {
    const phases = allowQueued
      ? "('PAID_REFUNDING', 'VERIFYING_UNCERTAIN', 'VERIFYING_DECLINE', 'PAID_AUDITING', 'QUEUED')"
      : "('PAID_REFUNDING', 'VERIFYING_UNCERTAIN', 'VERIFYING_DECLINE', 'PAID_AUDITING')"
    const r = this.db
      .query<{ nextAt: number | null }, []>(
        `SELECT MIN(next_action_at) AS nextAt FROM orders WHERE phase IN ${phases}`,
      )
      .get()
    return r?.nextAt ?? null
  }

  wakeQueuedOrders(now: number) {
    this.db
      .query("UPDATE orders SET next_action_at = MIN(next_action_at, ?) WHERE phase = 'QUEUED'")
      .run(now)
  }

  wakeWaitingOnOutageRecovery(now: number) {
    this.db
      .query(
        `UPDATE orders
         SET next_action_at = MIN(next_action_at, ?)
         WHERE phase IN ('QUEUED', 'PAID_REFUNDING')`,
      )
      .run(now)
    // For verifying/auditing orders, wake immediately ONLY if their safety window has already passed
    this.db
      .query(
        `UPDATE orders
         SET next_action_at = MIN(next_action_at, ?)
         WHERE phase = 'PAID_AUDITING' AND audit_not_before IS NOT NULL AND audit_not_before <= ?`,
      )
      .run(now, now)
    this.db
      .query(
        `UPDATE orders
         SET next_action_at = MIN(next_action_at, ?)
         WHERE phase IN ('VERIFYING_UNCERTAIN', 'VERIFYING_DECLINE')
           AND EXISTS (
             SELECT 1 FROM charge_attempts ca
             WHERE ca.order_id = orders.id
               AND ca.attempt_no = orders.attempts_count
               AND ca.safe_after <= ?
           )`,
      )
      .run(now, now)
  }

  setManualFlag(orderId: string, flagged: boolean, note: string | null, now: number): OrderDbRow | null {
    return this.transaction(() => {
      const order = this.getOrderById(orderId)
      if (!order) return null
      this.db
        .query('UPDATE orders SET manual_flag = ?, manual_note = ?, updated_at = ? WHERE id = ?')
        .run(flagged ? 1 : 0, note, now, orderId)
      this.addEvent({
        orderId,
        at: now,
        direction: 'operator',
        kind: flagged ? 'operator.flagged' : 'operator.resolved',
        summary: flagged
          ? `Shop operator flagged order for follow-up${note ? `: "${note}"` : '.'}`
          : `Shop operator cleared follow-up flag${note ? ` (note: "${note}")` : '.'}`,
        payload: { flagged, note },
      })
      return this.getOrderById(orderId)
    })
  }

  computeAttention(
    order: OrderDbRow,
    activeDupCents: number,
    now: number,
  ): { needsAttention: boolean; reason: string | null } {
    if (order.manual_flag === 1) {
      return {
        needsAttention: true,
        reason: order.manual_note?.trim() || 'Flagged for customer follow-up',
      }
    }
    if (order.anomaly_reason) {
      return { needsAttention: true, reason: order.anomaly_reason }
    }
    if (order.status === 'working') {
      const waitMs = now - order.created_at
      if (waitMs >= ATTENTION_WAIT_MS) {
        return {
          needsAttention: true,
          reason: `Waiting ${formatElapsedClock(waitMs)} — customer may check in`,
        }
      }
      if (order.attempts_count >= 5) {
        return {
          needsAttention: true,
          reason: `${order.attempts_count} payment attempts so far — still retrying safely`,
        }
      }
    }
    if (order.phase === 'PAID_REFUNDING' && activeDupCents > 0) {
      const refundWait = now - (order.settled_at ?? order.created_at)
      if (order.refund_attempts_count >= 3 || refundWait >= ATTENTION_REFUND_WAIT_MS) {
        return {
          needsAttention: true,
          reason: `Duplicate refund (${formatMoney(activeDupCents)}) delayed — retrying automatically`,
        }
      }
    }
    return { needsAttention: false, reason: null }
  }

  listOpsOrders(now: number): OpsOrderRow[] {
    const orders = this.db
      .query<OrderDbRow, []>('SELECT * FROM orders ORDER BY created_at DESC')
      .all()

    const dupSums = new Map<string, number>()
    for (const r of this.db
      .query<{ order_id: string; cents: number }, []>(
        `SELECT order_id, SUM(amount_cents) AS cents
         FROM vendor_charges
         WHERE status = 'paid' AND is_primary = 0
         GROUP BY order_id`,
      )
      .all()) {
      dupSums.set(r.order_id, r.cents)
    }

    const safeAfterMap = new Map<string, number>()
    for (const r of this.db
      .query<{ order_id: string; safe_after: number }, []>(
        `SELECT ca.order_id, ca.safe_after
         FROM charge_attempts ca
         INNER JOIN (
           SELECT order_id, MAX(attempt_no) AS max_no FROM charge_attempts GROUP BY order_id
         ) m ON ca.order_id = m.order_id AND ca.attempt_no = m.max_no`,
      )
      .all()) {
      safeAfterMap.set(r.order_id, r.safe_after)
    }

    const eventCounts = new Map<string, number>()
    for (const r of this.db
      .query<{ order_id: string; cnt: number }, []>(
        'SELECT order_id, COUNT(*) AS cnt FROM order_events GROUP BY order_id',
      )
      .all()) {
      eventCounts.set(r.order_id, r.cnt)
    }

    return orders.map((o) => {
      const activeDuplicatesCents = dupSums.get(o.id) ?? 0
      const attn = this.computeAttention(o, activeDuplicatesCents, now)
      return {
        id: o.id,
        key: o.idempotency_key,
        customer: o.customer,
        item: o.item,
        cardLast4: o.card_last4,
        amountCents: o.amount_cents,
        status: o.status,
        phase: o.phase,
        message: o.public_message,
        primaryChargeId: o.primary_charge_id,
        attemptsCount: o.attempts_count,
        refundAttemptsCount: o.refund_attempts_count,
        safeAfter: safeAfterMap.get(o.id) ?? null,
        auditNotBefore: o.audit_not_before,
        auditVerifiedAt: o.audit_verified_at,
        createdAt: o.created_at,
        updatedAt: o.updated_at,
        settledAt: o.settled_at,
        hadFalseDecline: o.had_false_decline === 1,
        hadDuplicateCharge: o.had_duplicate_charge === 1,
        hadDuplicateRefunded: o.had_duplicate_refunded === 1,
        hadUncertainRecovery: o.had_uncertain_recovery === 1,
        duplicateRefundedCents: o.duplicate_refunded_cents,
        activeDuplicatesCents,
        needsAttention: attn.needsAttention,
        attentionReason: attn.reason,
        manualFlag: o.manual_flag === 1,
        manualNote: o.manual_note,
        eventsCount: eventCounts.get(o.id) ?? 0,
      }
    })
  }

  getOpsOrderDetail(id: string, now: number): OpsOrderDetail | null {
    const o = this.getOrderById(id)
    if (!o) return null

    const charges = this.getVendorCharges(id)
    const attempts = this.getAttempts(id)
    const events = this.getEvents(id)

    const activeDuplicatesCents = charges
      .filter((c) => c.status === 'paid' && !c.isPrimary)
      .reduce((acc, c) => acc + c.amountCents, 0)
    const netTakenCents = charges
      .filter((c) => c.status === 'paid')
      .reduce((acc, c) => acc + c.amountCents, 0)
    const refundedCents = charges
      .filter((c) => c.status === 'refunded')
      .reduce((acc, c) => acc + c.amountCents, 0)

    const attn = this.computeAttention(o, activeDuplicatesCents, now)
    const latestAttempt = attempts[attempts.length - 1] ?? null
    const phoneSummary = buildPhoneSummary(o, charges, latestAttempt, netTakenCents, refundedCents, activeDuplicatesCents, now)

    return {
      id: o.id,
      key: o.idempotency_key,
      customer: o.customer,
      item: o.item,
      cardLast4: o.card_last4,
      amountCents: o.amount_cents,
      status: o.status,
      phase: o.phase,
      message: o.public_message,
      primaryChargeId: o.primary_charge_id,
      attemptsCount: o.attempts_count,
      refundAttemptsCount: o.refund_attempts_count,
      safeAfter: latestAttempt?.safeAfter ?? null,
      auditNotBefore: o.audit_not_before,
      auditVerifiedAt: o.audit_verified_at,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
      settledAt: o.settled_at,
      hadFalseDecline: o.had_false_decline === 1,
      hadDuplicateCharge: o.had_duplicate_charge === 1,
      hadDuplicateRefunded: o.had_duplicate_refunded === 1,
      hadUncertainRecovery: o.had_uncertain_recovery === 1,
      duplicateRefundedCents: o.duplicate_refunded_cents,
      activeDuplicatesCents,
      needsAttention: attn.needsAttention,
      attentionReason: attn.reason,
      manualFlag: o.manual_flag === 1,
      manualNote: o.manual_note,
      eventsCount: events.length,
      charges,
      attempts,
      events,
      phoneSummary,
    }
  }
}

function buildPhoneSummary(
  order: OrderDbRow,
  charges: VendorChargeRecord[],
  latestAttempt: ChargeAttemptRecord | null,
  netTakenCents: number,
  refundedCents: number,
  activeDuplicatesCents: number,
  now: number,
): OpsOrderDetail['phoneSummary'] {
  const amt = formatMoney(order.amount_cents)
  const card = `•••• ${order.card_last4}`

  if (order.status === 'paid') {
    if (order.phase === 'PAID_REFUNDING' && activeDuplicatesCents > 0) {
      const dupIds = charges
        .filter((c) => c.status === 'paid' && !c.isPrimary)
        .map((c) => c.chargeId)
        .join(', ')
      return {
        headline: `Paid (${amt}) — refunding duplicate charge automatically`,
        explanation: `${order.customer}'s order for ${order.item} is confirmed paid on card ${card} (${order.primary_charge_id}). Tollgate accidentally created an extra charge (${dupIds}); we detected it automatically and are sending ${formatMoney(activeDuplicatesCents)} back right now.`,
        netTakenCents,
        refundedCents,
        nextStep: 'Automatic duplicate refund in progress — no manual action needed.',
      }
    }
    if (order.had_duplicate_refunded === 1) {
      return {
        headline: `Paid (${amt}) — duplicate charge already refunded`,
        explanation: `${order.customer}'s order for ${order.item} is paid in full on card ${card} (${order.primary_charge_id}). Tollgate briefly charged twice, and we automatically refunded the extra ${formatMoney(refundedCents)} so only ${amt} remains.`,
        netTakenCents,
        refundedCents,
        nextStep: 'Complete and verified against Tollgate’s books.',
      }
    }
    if (order.had_false_decline === 1) {
      return {
        headline: `Paid (${amt}) — caught a false decline from Tollgate`,
        explanation: `Tollgate initially replied "card declined", but our mandatory ledger verification found charge ${order.primary_charge_id} (${amt}) actually went through on card ${card}. We confirmed the order without re-charging.`,
        netTakenCents,
        refundedCents,
        nextStep: 'Complete and verified — customer gets their kite and was charged once.',
      }
    }
    if (order.had_uncertain_recovery === 1) {
      return {
        headline: `Paid (${amt}) — recovered after Tollgate didn’t answer`,
        explanation: `Tollgate timed out or errored during checkout, so we paused and checked Tollgate’s ledger instead of retrying. We found charge ${order.primary_charge_id} (${amt}) had succeeded on card ${card} and confirmed the order without double-charging.`,
        netTakenCents,
        refundedCents,
        nextStep:
          order.phase === 'PAID_AUDITING'
            ? 'Final post-payment duplicate check scheduled in moments.'
            : 'Complete and verified against Tollgate’s books.',
      }
    }
    return {
      headline: `Paid — ${amt} confirmed once`,
      explanation: `${order.customer}’s order for ${order.item} was paid cleanly on card ${card} (${order.primary_charge_id ?? 'confirmed'}).`,
      netTakenCents,
      refundedCents,
      nextStep:
        order.phase === 'PAID_AUDITING'
          ? 'Automatic 2.6s duplicate-charge safety check pending.'
          : 'Complete and audited clean on Tollgate’s ledger.',
    }
  }

  if (order.status === 'failed') {
    return {
      headline: 'Card declined — $0.00 charged',
      explanation: `Tollgate refused card ${card}, and we verified on Tollgate’s ledger after the 2.6-second visibility window that zero charges went through. ${order.customer} was not charged anything.`,
      netTakenCents: 0,
      refundedCents: 0,
      nextStep: 'Customer can safely place a new order with a different card.',
    }
  }

  // status === 'working'
  if (order.phase === 'VERIFYING_DECLINE') {
    const rem = latestAttempt ? Math.max(0, Math.ceil((latestAttempt.safeAfter - now) / 1000)) : 2
    return {
      headline: 'Checking reported decline — nothing finalized yet',
      explanation: `Tollgate returned a 402 decline for card ${card}. Because Tollgate occasionally takes money despite saying declined, we are verifying on Tollgate’s ledger before telling ${order.customer} it failed.`,
      netTakenCents,
      refundedCents,
      nextStep:
        rem > 0
          ? `Definitive ledger check in ${rem}s.`
          : 'Querying Tollgate ledger now.',
    }
  }

  if (order.phase === 'VERIFYING_UNCERTAIN') {
    const rem = latestAttempt ? Math.max(0, Math.ceil((latestAttempt.safeAfter - now) / 1000)) : 0
    return {
      headline: `Payment outcome unknown — verifying ${amt} safely`,
      explanation: `Tollgate did not give a clear answer for card ${card}. To guarantee ${order.customer} can never be charged twice, we are checking Tollgate’s ledger and will only retry if Tollgate confirms $0 was taken after its 8.8-second settlement window.`,
      netTakenCents,
      refundedCents,
      nextStep:
        rem > 0
          ? `Safety window closes in ${rem}s; do not ask customer to reorder.`
          : 'Querying Tollgate ledger now — will confirm or retry automatically.',
    }
  }

  if (order.phase === 'CHARGING') {
    return {
      headline: `Contacting Tollgate for ${amt} right now`,
      explanation: `Payment request #${order.attempts_count} for ${order.customer}’s ${order.item} (${card}) is currently in flight to Tollgate.`,
      netTakenCents,
      refundedCents,
      nextStep: 'Waiting up to 6.5s for Tollgate’s response.',
    }
  }

  return {
    headline: `Saved & queued — waiting to charge ${amt}`,
    explanation: `${order.customer}’s order for ${order.item} is safely persisted on disk. No money has been taken yet; we will charge card ${card} automatically as soon as Tollgate is ready.`,
    netTakenCents: 0,
    refundedCents: 0,
    nextStep: 'Tell customer their order is saved and not to reorder.',
  }
}
