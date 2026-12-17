import { randomBytes } from 'node:crypto'
import { formatMoney } from '../shared/catalog'
import type {
  CreateOrderRequest,
  CreateOrderResponse,
  OpsOrderDetail,
  OpsOrderRow,
  OpsSummary,
  PublicOrder,
} from '../shared/types'
import { type OrderDbRow, PinwheelStore } from './db'
import { TollgateHealthMonitor } from './health'

export const TIMING = {
  LATEST_MS: 6_000,
  BEHIND_MS: 2_000,
  UNKNOWN_SETTLE_MS: 8_800, // LATEST_MS + BEHIND_MS + 800ms safety margin
  RESPONSE_SETTLE_MS: 2_600, // BEHIND_MS + 600ms safety margin
  CHARGE_TIMEOUT_MS: 6_500, // > slow max (5s), << SILENT_MS (20s)
  LOOKUP_TIMEOUT_MS: 2_200, // GET /charges is instant (~2ms) or 20s silent
  REFUND_TIMEOUT_MS: 2_400, // POST /refund is instant (~2ms) or 20s silent
  PROBE_INTERVAL_MS: 1_000,
  PROBE_TIMEOUT_MS: 1_800,
  TICK_INTERVAL_MS: 200,
} as const

export interface LiveCueEvent {
  type:
    | 'order.created'
    | 'order.replay'
    | 'order.paid'
    | 'order.failed'
    | 'order.uncertain'
    | 'put_right.duplicate_refund'
    | 'put_right.false_decline'
    | 'put_right.uncertain_recovery'
    | 'tollgate.outage'
    | 'tollgate.recovered'
    | 'state.changed'
  orderId?: string
  amountCents?: number
  at: number
}

interface VendorChargePayload {
  id: string
  reference: string
  amountCents: number
  status: 'paid' | 'refunded'
}

export class OrderEngine {
  readonly store: PinwheelStore
  readonly health: TollgateHealthMonitor
  readonly vendorUrl: string

  private activeOrders = new Set<string>()
  private pendingWebhookOrders = new Set<string>()
  private stopped = false
  private tickTimer: ReturnType<typeof setInterval> | null = null
  private probeTimer: ReturnType<typeof setTimeout> | null = null
  private probeInFlight = false
  private listeners = new Set<(cue: LiveCueEvent) => void>()

  constructor(opts: { store: PinwheelStore; vendorUrl: string }) {
    this.store = opts.store
    this.vendorUrl = opts.vendorUrl.replace(/\/+$/, '')
    this.health = new TollgateHealthMonitor(
      this.store,
      () => {
        const now = Date.now()
        this.store.wakeWaitingOnOutageRecovery(now)
        this.emit({ type: 'tollgate.recovered', at: now })
        this.pump()
      },
      () => {
        this.emit({ type: 'state.changed', at: Date.now() })
        if (this.health.isOutage()) {
          this.ensureProbing()
        }
      },
    )
  }

  subscribe(fn: (cue: LiveCueEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(cue: LiveCueEvent) {
    for (const fn of this.listeners) {
      try {
        fn(cue)
      } catch {
        // ignore listener errors
      }
    }
  }

  start() {
    this.stopped = false
    const now = Date.now()
    const recovered = this.store.recoverAfterRestart(now, TIMING.UNKNOWN_SETTLE_MS)
    if (recovered > 0) {
      console.log(`[pinwheel] Crash recovery moved ${recovered} in-flight order(s) to ledger verification`)
    }
    this.tickTimer = setInterval(() => {
      this.pump()
    }, TIMING.TICK_INTERVAL_MS)
    this.pump()
  }

  stop() {
    this.stopped = true
    if (this.tickTimer) {
      clearInterval(this.tickTimer)
      this.tickTimer = null
    }
    if (this.probeTimer) {
      clearTimeout(this.probeTimer)
      this.probeTimer = null
    }
  }

  createOrder(req: CreateOrderRequest): { response: CreateOrderResponse; created: boolean } {
    const now = Date.now()
    const id = `PW-${randomBytes(4).toString('hex').toUpperCase()}`
    const initialMessage = this.health.isOutage()
      ? 'Your order is safely saved. Our payment processor is temporarily unavailable — we will complete your payment automatically as soon as it is back. Do not reorder.'
      : 'We have your order and are confirming your payment now — please hold on, do not reorder.'

    const { order, created } = this.store.createOrGetOrder({
      id,
      key: req.key,
      customer: req.customer,
      item: req.item,
      card: req.card,
      amountCents: req.amountCents,
      initialMessage,
      now,
    })

    if (created) {
      this.emit({ type: 'order.created', orderId: order.id, amountCents: order.amount_cents, at: now })
      // Wake worker loop immediately on next microtask (never block POST /api/orders!)
      queueMicrotask(() => this.pump())
    } else {
      this.emit({ type: 'order.replay', orderId: order.id, amountCents: order.amount_cents, at: now })
    }

    return {
      response: { id: order.id, status: order.status },
      created,
    }
  }

  getPublicOrder(id: string): PublicOrder | null {
    return this.store.getPublicOrder(id)
  }

  listPublicOrders(): PublicOrder[] {
    return this.store.listPublicOrders()
  }

  listOpsOrders(): OpsOrderRow[] {
    return this.store.listOpsOrders(Date.now())
  }

  getOpsOrderDetail(id: string): OpsOrderDetail | null {
    return this.store.getOpsOrderDetail(id, Date.now())
  }

  getOpsSummary(): OpsSummary {
    const now = Date.now()
    const rows = this.store.listOpsOrders(now)
    const tollgate = this.health.snapshot(now)

    let waiting = 0
    let queued = 0
    let inFlight = 0
    let verifyingUncertain = 0
    let verifyingDecline = 0
    let auditing = 0
    let refunding = 0
    let paid = 0
    let failed = 0
    let putRightOrders = 0
    let needsAttention = 0

    let inDoubtCents = 0
    let inDoubtCount = 0
    let uncertainCents = 0
    let queuedCents = 0
    let refundingCents = 0
    let paidNetCents = 0
    let protectedCents = 0
    let refundedDuplicatesCents = 0

    let duplicatesRefundedCount = 0
    let falseDeclinesCaughtCount = 0
    let uncertainRecoveredCount = 0
    let oldestWaitingMs = 0

    for (const r of rows) {
      if (r.needsAttention) needsAttention += 1

      const isPutRight =
        r.hadDuplicateRefunded || r.hadFalseDecline || r.hadUncertainRecovery
      if (isPutRight) putRightOrders += 1
      if (r.hadDuplicateRefunded) {
        duplicatesRefundedCount += 1
        refundedDuplicatesCents += r.duplicateRefundedCents
        protectedCents += r.duplicateRefundedCents
      }
      if (r.hadFalseDecline) {
        falseDeclinesCaughtCount += 1
        protectedCents += r.amountCents
      }
      if (r.hadUncertainRecovery) {
        uncertainRecoveredCount += 1
        protectedCents += r.amountCents
      }

      if (r.status === 'paid') {
        paid += 1
        paidNetCents += r.amountCents
        if (r.phase === 'PAID_AUDITING') auditing += 1
        if (r.phase === 'PAID_REFUNDING') {
          refunding += 1
          const extra = r.activeDuplicatesCents > 0 ? r.activeDuplicatesCents : r.amountCents
          refundingCents += extra
          inDoubtCents += extra
          inDoubtCount += 1
          const wait = now - r.createdAt
          if (wait > oldestWaitingMs) oldestWaitingMs = wait
        }
      } else if (r.status === 'failed') {
        failed += 1
      } else {
        // status === 'working'
        waiting += 1
        inDoubtCents += r.amountCents
        inDoubtCount += 1
        const wait = now - r.createdAt
        if (wait > oldestWaitingMs) oldestWaitingMs = wait

        if (r.phase === 'QUEUED') {
          queued += 1
          queuedCents += r.amountCents
        } else if (r.phase === 'CHARGING') {
          inFlight += 1
          uncertainCents += r.amountCents
        } else if (r.phase === 'VERIFYING_UNCERTAIN') {
          verifyingUncertain += 1
          uncertainCents += r.amountCents
        } else if (r.phase === 'VERIFYING_DECLINE') {
          verifyingDecline += 1
          uncertainCents += r.amountCents
        }
      }
    }

    return {
      serverNow: now,
      tollgate,
      counts: {
        total: rows.length,
        waiting,
        queued,
        inFlight,
        verifyingUncertain,
        verifyingDecline,
        auditing,
        refunding,
        paid,
        failed,
        putRight: putRightOrders,
        needsAttention,
      },
      money: {
        inDoubtCents,
        uncertainCents,
        queuedCents,
        refundingCents,
        paidNetCents,
        protectedCents,
        refundedDuplicatesCents,
      },
      putRight: {
        ordersCount: putRightOrders,
        duplicatesRefundedCount,
        falseDeclinesCaughtCount,
        uncertainRecoveredCount,
      },
      oldestWaitingMs,
      inDoubtCount,
    }
  }

  /**
   * Handle untrusted Tollgate webhook events at /vendor/events.
   * NEVER trusts the webhook to change order status; logs it and uses it purely as a hint
   * to run an authoritative GET /charges?reference= check.
   */
  handleWebhook(payload: { event?: string; id?: string; reference?: string }) {
    const now = Date.now()
    const event = String(payload.event ?? 'unknown')
    const chargeId = String(payload.id ?? '')
    const reference = String(payload.reference ?? '')

    const order = reference ? this.store.getOrderById(reference) : null
    if (!order) {
      this.store.recordUnmatchedWebhook(now, event, chargeId, reference, payload)
      return
    }

    this.store.addEvent({
      orderId: order.id,
      at: now,
      direction: 'webhook',
      kind: 'webhook.received',
      summary: `Received untrusted webhook "${event}"${chargeId ? ` for ${chargeId}` : ''}. Treating as a hint only — verifying on Tollgate’s ledger.`,
      payload: { event, id: chargeId, reference },
    })

    // Decide whether this webhook should trigger a ledger check right away
    const knownCharges = this.store.getVendorCharges(order.id)
    const isUnknownChargeId = chargeId !== '' && !knownCharges.some((c) => c.chargeId === chargeId)

    if (
      order.phase === 'VERIFYING_UNCERTAIN' ||
      order.phase === 'PAID_REFUNDING' ||
      (order.phase === 'PAID_AUDITING' && isUnknownChargeId)
    ) {
      // Wake for an early hint check (our verify logic NEVER retries before safe_after!)
      this.store.db
        .query('UPDATE orders SET next_action_at = MIN(next_action_at, ?) WHERE id = ?')
        .run(now, order.id)
      this.pump()
    } else if (
      (order.phase === 'PAID_VERIFIED' && isUnknownChargeId && event === 'charge.paid') ||
      (order.phase === 'FAILED_CONFIRMED' && event === 'charge.paid')
    ) {
      // Defensive re-audit on suspicious stray webhook!
      void this.reconcileOnWebhookHint(order.id, event, chargeId)
    } else if (order.phase === 'CHARGING') {
      this.pendingWebhookOrders.add(order.id)
    }

    this.emit({ type: 'state.changed', orderId: order.id, at: now })
  }

  async operatorCheckOrder(orderId: string): Promise<OpsOrderDetail | null> {
    const order = this.store.getOrderById(orderId)
    if (!order) return null

    const now = Date.now()
    this.store.addEvent({
      orderId,
      at: now,
      direction: 'operator',
      kind: 'operator.check',
      summary: 'Shop operator requested an immediate Tollgate ledger check.',
    })

    if (!this.activeOrders.has(orderId)) {
      this.activeOrders.add(orderId)
      this.health.setInFlightCount(this.activeOrders.size)
      try {
        await this.performAdhocLedgerReconcile(orderId, 'operator')
      } finally {
        this.activeOrders.delete(orderId)
        this.health.setInFlightCount(this.activeOrders.size)
      }
    }

    this.emit({ type: 'state.changed', orderId, at: Date.now() })
    return this.getOpsOrderDetail(orderId)
  }

  setManualFlag(orderId: string, flagged: boolean, note: string | null): OpsOrderDetail | null {
    const updated = this.store.setManualFlag(orderId, flagged, note, Date.now())
    if (!updated) return null
    this.emit({ type: 'state.changed', orderId, at: Date.now() })
    return this.getOpsOrderDetail(orderId)
  }

  private ensureProbing() {
    if (this.stopped || this.probeTimer || this.probeInFlight) return
    const nextAt = Date.now() + TIMING.PROBE_INTERVAL_MS
    this.health.setNextProbeAt(nextAt)
    this.probeTimer = setTimeout(() => {
      this.probeTimer = null
      void this.runHealthProbe()
    }, TIMING.PROBE_INTERVAL_MS)
  }

  private async runHealthProbe() {
    if (this.stopped || !this.health.isOutage() || this.probeInFlight) return
    this.probeInFlight = true
    const started = Date.now()
    try {
      const res = await fetch(`${this.vendorUrl}/charges?reference=_pinwheel_health_probe`, {
        signal: AbortSignal.timeout(TIMING.PROBE_TIMEOUT_MS),
      })
      const latencyMs = Date.now() - started
      if (res.status === 200) {
        this.health.record({
          at: Date.now(),
          operation: 'probe',
          outcome: latencyMs > 1500 ? 'slow' : 'ok',
          httpStatus: 200,
          latencyMs,
        })
      } else if (res.status === 503) {
        this.health.record({
          at: Date.now(),
          operation: 'probe',
          outcome: 'down_503',
          httpStatus: 503,
          latencyMs,
        })
      } else if (res.status === 500) {
        // 500 on GET /charges means Tollgate is answering (look.error), NOT down!
        // Still confirm with another fast probe unless we want to wake immediately
        this.health.record({
          at: Date.now(),
          operation: 'probe',
          outcome: 'error_500',
          httpStatus: 500,
          latencyMs,
        })
      } else {
        this.health.record({
          at: Date.now(),
          operation: 'probe',
          outcome: 'ok',
          httpStatus: res.status,
          latencyMs,
        })
      }
    } catch {
      const latencyMs = Date.now() - started
      this.health.record({
        at: Date.now(),
        operation: 'probe',
        outcome: 'timeout',
        httpStatus: 0,
        latencyMs,
      })
    } finally {
      this.probeInFlight = false
      if (this.health.isOutage() && !this.stopped) {
        this.ensureProbing()
      }
    }
  }

  private pump() {
    if (this.stopped) return

    // During an outage, pause order workers and let the single lightweight health probe detect recovery
    if (this.health.isOutage()) {
      this.ensureProbing()
      return
    }

    const limit = this.health.getConcurrencyLimit()
    const available = limit - this.activeOrders.size
    if (available <= 0) return

    const now = Date.now()
    // Fetch a few extra in case some are already in activeOrders
    const candidates = this.store.getDueOrders(now, true, available + this.activeOrders.size + 4)

    let launched = 0
    for (const order of candidates) {
      if (launched >= available) break
      if (this.activeOrders.has(order.id)) continue
      this.activeOrders.add(order.id)
      launched += 1
      this.health.setInFlightCount(this.activeOrders.size)

      void this.processOrder(order.id).finally(() => {
        this.activeOrders.delete(order.id)
        this.health.setInFlightCount(this.activeOrders.size)
        if (!this.stopped) {
          queueMicrotask(() => this.pump())
        }
      })
    }
  }

  private async processOrder(orderId: string) {
    const order = this.store.getOrderById(orderId)
    if (!order) return

    switch (order.phase) {
      case 'QUEUED':
        await this.stepCharge(order)
        break
      case 'VERIFYING_UNCERTAIN':
        await this.stepVerifyUncertain(order)
        break
      case 'VERIFYING_DECLINE':
        await this.stepVerifyDecline(order)
        break
      case 'PAID_AUDITING':
        await this.stepAuditPaid(order)
        break
      case 'PAID_REFUNDING':
        await this.stepRefundDuplicates(order)
        break
      default:
        break
    }
  }

  /**
   * STEP 1: Write-ahead fence + POST /charges.
   * Structurally refuses to send if any prior attempt is unverified or paid.
   */
  private async stepCharge(order: OrderDbRow) {
    const now = Date.now()
    if (this.health.isOutage()) return

    // Atomic WAL-persisted pre-flight fence BEFORE touching the network
    const fence = this.store.transaction(() => {
      const fresh = this.store.getOrderById(order.id)
      if (!fresh || fresh.status !== 'working' || fresh.phase !== 'QUEUED') return null
      if (this.store.hasBlockingAttempt(order.id)) {
        // Defensive invariant guard: NEVER send a second POST /charges if any prior attempt could have succeeded!
        this.store.db
          .query(
            `UPDATE orders SET phase = 'VERIFYING_UNCERTAIN', next_action_at = ?, updated_at = ? WHERE id = ?`,
          )
          .run(now, now, order.id)
        return null
      }

      const attemptNo = fresh.attempts_count + 1
      const safeAfter = now + TIMING.UNKNOWN_SETTLE_MS

      const res = this.store.db
        .query(
          `INSERT INTO charge_attempts (order_id, attempt_no, state, started_at, safe_after)
           VALUES (?, ?, 'IN_FLIGHT', ?, ?)`,
        )
        .run(fresh.id, attemptNo, now, safeAfter)

      const attemptId = Number(res.lastInsertRowid)
      this.store.db
        .query(
          `UPDATE orders
           SET phase = 'CHARGING',
               attempts_count = ?,
               public_message = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .run(
          attemptNo,
          attemptNo === 1
            ? 'Contacting our payment processor to confirm your payment — please hold on, do not reorder.'
            : `Retrying your payment safely (attempt #${attemptNo}) after confirming no earlier charge went through — do not reorder.`,
          now,
          fresh.id,
        )

      this.store.addEvent({
        orderId: fresh.id,
        at: now,
        direction: 'sent',
        kind: 'charge.sent',
        summary: `Sent payment request #${attemptNo} (${formatMoney(fresh.amount_cents)}) to Tollgate.`,
        httpMethod: 'POST',
        httpPath: '/charges',
        payload: {
          reference: fresh.id,
          cardLast4: fresh.card_last4,
          amountCents: fresh.amount_cents,
          attemptNo,
        },
      })

      return { attemptId, attemptNo, startedAt: now, safeAfter, fresh }
    })

    if (!fence) return
    this.emit({ type: 'state.changed', orderId: order.id, at: now })

    const { attemptId, attemptNo, startedAt, safeAfter, fresh } = fence
    const wasOutageBefore = this.health.isOutage()

    try {
      const res = await fetch(`${this.vendorUrl}/charges`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reference: fresh.id,
          card: fresh.card,
          amountCents: fresh.amount_cents,
        }),
        signal: AbortSignal.timeout(TIMING.CHARGE_TIMEOUT_MS),
      })

      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null

      if (res.status === 201 && body && typeof body.id === 'string') {
        const chargeId = body.id
        const auditNotBefore = endedAt + TIMING.RESPONSE_SETTLE_MS

        this.store.transaction(() => {
          this.store.upsertVendorCharge({
            chargeId,
            orderId: fresh.id,
            amountCents: fresh.amount_cents,
            status: 'paid',
            isPrimary: true,
            discoveredVia: 'post_201',
            now: endedAt,
          })

          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'PAID', ended_at = ?, http_status = 201, vendor_charge_id = ?, detail = '201 Created'
               WHERE id = ?`,
            )
            .run(endedAt, chargeId, attemptId)

          this.store.db
            .query(
              `UPDATE orders
               SET status = 'paid',
                   phase = 'PAID_AUDITING',
                   primary_charge_id = ?,
                   audit_not_before = ?,
                   next_action_at = ?,
                   settled_at = ?,
                   updated_at = ?,
                   public_message = ?
               WHERE id = ?`,
            )
            .run(
              chargeId,
              auditNotBefore,
              auditNotBefore,
              endedAt,
              endedAt,
              `Payment confirmed! Your ${fresh.item} (${formatMoney(fresh.amount_cents)}) is paid and ready to fly.`,
              fresh.id,
            )

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'received',
            kind: 'charge.201',
            summary: `Tollgate confirmed payment (${chargeId}, ${formatMoney(fresh.amount_cents)}) in ${latencyMs}ms.`,
            httpMethod: 'POST',
            httpPath: '/charges',
            httpStatus: 201,
            latencyMs,
            payload: body,
          })

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'decision',
            kind: 'decision.paid',
            summary: `Marked order PAID (${chargeId}). Scheduled mandatory 2.6s duplicate-charge audit on Tollgate’s books.`,
            payload: { primaryChargeId: chargeId, auditNotBefore },
          })
        })

        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: latencyMs > 1200 ? 'slow' : 'ok',
          httpStatus: 201,
          latencyMs,
        })
        this.emit({
          type: 'order.paid',
          orderId: fresh.id,
          amountCents: fresh.amount_cents,
          at: endedAt,
        })
        return
      }

      if (res.status === 429) {
        const delay = Math.min(2_800, 450 + attemptNo * 350 + Math.floor(Math.random() * 300))
        this.store.transaction(() => {
          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'REJECTED_RETRYABLE', ended_at = ?, http_status = 429, detail = '429 Too Many Requests'
               WHERE id = ?`,
            )
            .run(endedAt, attemptId)

          this.store.db
            .query(
              `UPDATE orders
               SET phase = 'QUEUED',
                   next_action_at = ?,
                   updated_at = ?,
                   public_message = ?
               WHERE id = ?`,
            )
            .run(
              endedAt + delay,
              endedAt,
              'Our payment processor is busy right now. Your order is safely saved and we are retrying automatically — do not reorder.',
              fresh.id,
            )

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'received',
            kind: 'charge.429',
            summary: `Tollgate answered 429 Too Many Requests (${latencyMs}ms). Nothing was taken — queued to retry in ${(delay / 1000).toFixed(1)}s.`,
            httpMethod: 'POST',
            httpPath: '/charges',
            httpStatus: 429,
            latencyMs,
            payload: body,
          })
        })

        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: 'busy_429',
          httpStatus: 429,
          latencyMs,
        })
        return
      }

      if (res.status === 503) {
        this.store.transaction(() => {
          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'REJECTED_RETRYABLE', ended_at = ?, http_status = 503, detail = '503 Service Unavailable'
               WHERE id = ?`,
            )
            .run(endedAt, attemptId)

          this.store.db
            .query(
              `UPDATE orders
               SET phase = 'QUEUED',
                   next_action_at = ?,
                   updated_at = ?,
                   public_message = ?
               WHERE id = ?`,
            )
            .run(
              endedAt + 1_000,
              endedAt,
              'Your order is safely saved. Our payment processor is temporarily unavailable — we will complete your payment automatically as soon as it is back. Do not reorder.',
              fresh.id,
            )

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'received',
            kind: 'charge.503',
            summary: `Tollgate answered 503 Service Unavailable (${latencyMs}ms). No money taken — paused safely until Tollgate recovers.`,
            httpMethod: 'POST',
            httpPath: '/charges',
            httpStatus: 503,
            latencyMs,
            payload: body,
          })
        })

        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: 'down_503',
          httpStatus: 503,
          latencyMs,
        })
        if (!wasOutageBefore && this.health.isOutage()) {
          this.emit({ type: 'tollgate.outage', at: endedAt })
        }
        return
      }

      if (res.status === 402) {
        // CRITICAL: Never trust 402 blindly! Verify via GET /charges?reference= after BEHIND_MS (2.6s)
        const verifyAt = endedAt + TIMING.RESPONSE_SETTLE_MS
        this.store.transaction(() => {
          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'DECLINED_UNVERIFIED', ended_at = ?, safe_after = ?, http_status = 402, detail = '402 Declined — verifying on ledger'
               WHERE id = ?`,
            )
            .run(endedAt, verifyAt, attemptId)

          this.store.db
            .query(
              `UPDATE orders
               SET phase = 'VERIFYING_DECLINE',
                   next_action_at = ?,
                   updated_at = ?,
                   public_message = ?
               WHERE id = ?`,
            )
            .run(
              verifyAt,
              endedAt,
              'Our payment processor reported your card was declined. We are double-checking that no charge went through before closing your order.',
              fresh.id,
            )

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'received',
            kind: 'charge.402',
            summary: `Tollgate answered 402 Declined (${latencyMs}ms). Holding before failing — checking Tollgate’s ledger in 2.6s to make sure no money was taken.`,
            httpMethod: 'POST',
            httpPath: '/charges',
            httpStatus: 402,
            latencyMs,
            payload: body,
          })
        })

        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: 'declined_402',
          httpStatus: 402,
          latencyMs,
        })
        return
      }

      if (res.status === 500) {
        // 500 may have taken the money FIRST! Never retry before verifying after RESPONSE_SETTLE_MS!
        const definitiveAt = endedAt + TIMING.RESPONSE_SETTLE_MS
        const earlyProbeAt = endedAt + 750
        this.store.transaction(() => {
          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'UNCERTAIN', ended_at = ?, safe_after = ?, http_status = 500, detail = '500 Internal Error — outcome unknown'
               WHERE id = ?`,
            )
            .run(endedAt, definitiveAt, attemptId)

          this.store.db
            .query(
              `UPDATE orders
               SET phase = 'VERIFYING_UNCERTAIN',
                   next_action_at = ?,
                   updated_at = ?,
                   public_message = ?
               WHERE id = ?`,
            )
            .run(
              earlyProbeAt,
              endedAt,
              'Our payment processor returned an error without saying if your card was charged. We are checking its records before trying again so you can never be charged twice.',
              fresh.id,
            )

          this.store.addEvent({
            orderId: fresh.id,
            at: endedAt,
            direction: 'received',
            kind: 'charge.500',
            summary: `Tollgate answered 500 Internal Error (${latencyMs}ms) — payment outcome unknown. Checking Tollgate’s ledger before deciding whether to retry.`,
            httpMethod: 'POST',
            httpPath: '/charges',
            httpStatus: 500,
            latencyMs,
            payload: body,
          })
        })

        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: 'error_500',
          httpStatus: 500,
          latencyMs,
        })
        this.emit({ type: 'order.uncertain', orderId: fresh.id, amountCents: fresh.amount_cents, at: endedAt })
        return
      }

      // 504 or any other unexpected status -> treat conservatively as UNCERTAIN with full UNKNOWN_SETTLE_MS window!
      const nextCheck = Math.min(endedAt + 500, safeAfter)
      this.store.transaction(() => {
        this.store.db
          .query(
            `UPDATE charge_attempts
             SET state = 'UNCERTAIN', ended_at = ?, safe_after = ?, http_status = ?, detail = ?
             WHERE id = ?`,
          )
          .run(endedAt, safeAfter, res.status, `Unexpected HTTP ${res.status}`, attemptId)

        this.store.db
          .query(
            `UPDATE orders
             SET phase = 'VERIFYING_UNCERTAIN',
                 next_action_at = ?,
                 updated_at = ?,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            nextCheck,
            endedAt,
            'Our payment processor did not respond clearly. We are verifying whether your payment went through before trying again so you can never be charged twice.',
            fresh.id,
          )

        this.store.addEvent({
          orderId: fresh.id,
          at: endedAt,
          direction: 'no_answer',
          kind: `charge.${res.status}`,
          summary: `Tollgate returned HTTP ${res.status} after ${latencyMs}ms — payment outcome unknown. Will check ledger and wait for the 8.8s safety window before any retry.`,
          httpMethod: 'POST',
          httpPath: '/charges',
          httpStatus: res.status,
          latencyMs,
          payload: body,
        })
      })

      this.health.record({
        at: endedAt,
        operation: 'charge',
        outcome: 'timeout',
        httpStatus: res.status,
        latencyMs,
      })
      this.emit({ type: 'order.uncertain', orderId: fresh.id, amountCents: fresh.amount_cents, at: endedAt })
    } catch (err) {
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      const errMsg = err instanceof Error ? err.message : String(err)
      const isConnRefused =
        errMsg.includes('ECONNREFUSED') ||
        errMsg.includes('Unable to connect') ||
        errMsg.includes('ConnectionRefused')

      const nextCheck = this.pendingWebhookOrders.delete(fresh.id)
        ? endedAt
        : Math.min(endedAt + 400, safeAfter)

      this.store.transaction(() => {
        this.store.db
          .query(
            `UPDATE charge_attempts
             SET state = 'UNCERTAIN', ended_at = ?, safe_after = ?, http_status = 0, detail = ?
             WHERE id = ?`,
          )
          .run(endedAt, safeAfter, isConnRefused ? 'Connection refused' : 'Timed out / no answer', attemptId)

        this.store.db
          .query(
            `UPDATE orders
             SET phase = 'VERIFYING_UNCERTAIN',
                 next_action_at = ?,
                 updated_at = ?,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            nextCheck,
            endedAt,
            isConnRefused
              ? 'Our payment processor is temporarily unreachable. Your order is safely saved — we will verify and finish it automatically when Tollgate is back.'
              : 'Our payment processor did not answer in time, so we do not know yet whether your card was charged. We are checking its records before trying again — do not reorder.',
            fresh.id,
          )

        this.store.addEvent({
          orderId: fresh.id,
          at: endedAt,
          direction: 'no_answer',
          kind: isConnRefused ? 'charge.conn_refused' : 'charge.timeout',
          summary: isConnRefused
            ? `Could not reach Tollgate (${latencyMs}ms). Order safely held; will verify ledger once Tollgate is reachable.`
            : `Tollgate did not answer within ${(TIMING.CHARGE_TIMEOUT_MS / 1000).toFixed(1)}s — payment outcome unknown. Checking ledger; will not retry until 8.8s after send to prevent double charging.`,
          httpMethod: 'POST',
          httpPath: '/charges',
          httpStatus: null,
          latencyMs,
          payload: { error: errMsg, safeAfter },
        })
      })

      if (isConnRefused) {
        this.health.recordConnectionRefused(endedAt, 'charge', latencyMs)
      } else {
        this.health.record({
          at: endedAt,
          operation: 'charge',
          outcome: 'timeout',
          httpStatus: 0,
          latencyMs,
        })
      }

      if (!wasOutageBefore && this.health.isOutage()) {
        this.emit({ type: 'tollgate.outage', at: endedAt })
      } else {
        this.emit({ type: 'order.uncertain', orderId: fresh.id, amountCents: fresh.amount_cents, at: endedAt })
      }
    }
  }

  /**
   * STEP 2: Verify an uncertain payment (after timeout, 500, network error, or crash recovery).
   * Records queryStartedAt BEFORE calling GET /charges?reference= so we have a strict
   * mathematical lower bound proving whether Tollgate's settlement + lag window has closed.
   */
  private async stepVerifyUncertain(order: OrderDbRow) {
    const attempt = this.store.getLatestAttempt(order.id)
    if (!attempt) {
      // No attempt recorded at all -> safe to queue
      this.store.db
        .query("UPDATE orders SET phase = 'QUEUED', next_action_at = ?, updated_at = ? WHERE id = ?")
        .run(Date.now(), Date.now(), order.id)
      return
    }

    const queryStartedAt = Date.now()
    const isDefinitive = queryStartedAt >= attempt.safeAfter
    const lookup = await this.lookupCharges(order.id, 'verify_uncertain')

    if (!lookup.ok) {
      const retryDelay = this.health.isOutage() ? 1_200 : 350
      this.store.db
        .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
        .run(Date.now() + retryDelay, Date.now(), order.id)
      return
    }

    const now = Date.now()
    const charges = lookup.charges
    const paidCharges = charges.filter((c) => c.status === 'paid')

    if (paidCharges.length > 0) {
      // WE FOUND THE PAYMENT! Customer WAS charged — NEVER retry POST /charges!
      const primary = paidCharges[0]!
      const hasDup = paidCharges.length > 1
      const auditNotBefore = Math.max(attempt.safeAfter, now + TIMING.RESPONSE_SETTLE_MS)
      const needsFurtherAudit = !isDefinitive

      this.store.transaction(() => {
        for (const c of charges) {
          this.store.upsertVendorCharge({
            chargeId: c.id,
            orderId: order.id,
            amountCents: c.amountCents,
            status: c.status,
            isPrimary: c.id === primary.id,
            discoveredVia: 'ledger_lookup',
            now,
          })
        }

        this.store.db
          .query(
            `UPDATE charge_attempts
             SET state = 'PAID', vendor_charge_id = ?, detail = 'Recovered via Tollgate ledger verification'
             WHERE id = ?`,
          )
          .run(primary.id, attempt.id)

        const nextPhase = hasDup
          ? 'PAID_REFUNDING'
          : needsFurtherAudit
            ? 'PAID_AUDITING'
            : 'PAID_VERIFIED'

        const msg = hasDup
          ? `Payment confirmed! Our payment processor accidentally charged twice — we have already started refunding the extra charge automatically.`
          : `Payment confirmed! Your ${order.item} (${formatMoney(order.amount_cents)}) is paid and ready to fly.`

        this.store.db
          .query(
            `UPDATE orders
             SET status = 'paid',
                 phase = ?,
                 primary_charge_id = ?,
                 audit_not_before = ?,
                 audit_verified_at = ?,
                 next_action_at = ?,
                 settled_at = ?,
                 updated_at = ?,
                 had_uncertain_recovery = 1,
                 had_duplicate_charge = CASE WHEN ? THEN 1 ELSE had_duplicate_charge END,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            nextPhase,
            primary.id,
            auditNotBefore,
            nextPhase === 'PAID_VERIFIED' ? now : null,
            hasDup ? now : auditNotBefore,
            now,
            now,
            hasDup ? 1 : 0,
            msg,
            order.id,
          )

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'put_right',
          kind: 'put_right.uncertain_recovery',
          summary: hasDup
            ? `Recovered hidden payment from Tollgate’s ledger and caught ${paidCharges.length} charges (${paidCharges.map((c) => c.id).join(', ')}). Marked PAID and refunding duplicates now.`
            : `Recovered hidden payment ${primary.id} (${formatMoney(primary.amountCents)}) from Tollgate’s ledger after ${attempt.httpStatus === 500 ? '500 error' : 'silence/restart'}. Prevented a double charge!`,
          payload: { charges, primaryChargeId: primary.id, definitive: isDefinitive },
        })
      })

      this.emit({
        type: 'put_right.uncertain_recovery',
        orderId: order.id,
        amountCents: order.amount_cents,
        at: now,
      })
      return
    }

    // Zero paid charges found!
    if (!isDefinitive) {
      // Early check found nothing, but safety window hasn't closed yet — WAIT!
      const waitMs = Math.max(200, attempt.safeAfter - now)
      this.store.transaction(() => {
        this.store.db
          .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
          .run(attempt.safeAfter, now, order.id)

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'decision',
          kind: 'decision.waiting_window',
          summary: `Early ledger check found no charge yet. Waiting ${(waitMs / 1000).toFixed(1)}s until Tollgate’s settlement window closes before safely retrying.`,
          payload: { safeAfter: attempt.safeAfter, waitMs },
        })
      })
      this.emit({ type: 'state.changed', orderId: order.id, at: now })
      return
    }

    // DEFINITIVE: queryStartedAt >= attempt.safeAfter AND Tollgate returned 200 with 0 paid charges!
    // Mathematically proven no charge happened or will ever happen from this attempt. Safe to retry!
    this.store.transaction(() => {
      this.store.db
        .query(
          `UPDATE charge_attempts
           SET state = 'CONFIRMED_NO_CHARGE', detail = 'Verified $0 charged after settlement window'
           WHERE id = ?`,
        )
        .run(attempt.id)

      this.store.db
        .query(
          `UPDATE orders
           SET phase = 'QUEUED',
               next_action_at = ?,
               updated_at = ?,
               public_message = ?
           WHERE id = ?`,
        )
        .run(
          now,
          now,
          'We confirmed your earlier payment attempt did not go through. Trying once more safely now — do not reorder.',
          order.id,
        )

      this.store.addEvent({
        orderId: order.id,
        at: now,
        direction: 'decision',
        kind: 'decision.retry_safe',
        summary: `Definitive ledger check after safety window confirmed $0 taken on attempt #${attempt.attemptNo}. Safe to send a fresh payment attempt.`,
        payload: { attemptNo: attempt.attemptNo, queryStartedAt, safeAfter: attempt.safeAfter },
      })
    })

    this.emit({ type: 'state.changed', orderId: order.id, at: now })
  }

  /**
   * STEP 3: Verify a 402 Decline after RESPONSE_SETTLE_MS (2.6s) to catch false declines!
   */
  private async stepVerifyDecline(order: OrderDbRow) {
    const attempt = this.store.getLatestAttempt(order.id)
    if (!attempt) return

    const queryStartedAt = Date.now()
    if (queryStartedAt < attempt.safeAfter) {
      this.store.db
        .query('UPDATE orders SET next_action_at = ? WHERE id = ?')
        .run(attempt.safeAfter, order.id)
      return
    }

    const lookup = await this.lookupCharges(order.id, 'verify_decline')
    if (!lookup.ok) {
      const retryDelay = this.health.isOutage() ? 1_200 : 350
      this.store.db
        .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
        .run(Date.now() + retryDelay, Date.now(), order.id)
      return
    }

    const now = Date.now()
    const charges = lookup.charges
    const paidCharges = charges.filter((c) => c.status === 'paid')

    if (paidCharges.length > 0) {
      // FALSE DECLINE CAUGHT!! Tollgate said 402, YET IT TOOK THE MONEY!
      const primary = paidCharges[0]!
      const hasDup = paidCharges.length > 1

      this.store.transaction(() => {
        for (const c of charges) {
          this.store.upsertVendorCharge({
            chargeId: c.id,
            orderId: order.id,
            amountCents: c.amountCents,
            status: c.status,
            isPrimary: c.id === primary.id,
            discoveredVia: 'ledger_lookup',
            now,
          })
        }

        this.store.db
          .query(
            `UPDATE charge_attempts
             SET state = 'FALSE_DECLINE_PAID', vendor_charge_id = ?, detail = 'False 402 decline caught on ledger'
             WHERE id = ?`,
          )
          .run(primary.id, attempt.id)

        const nextPhase = hasDup ? 'PAID_REFUNDING' : 'PAID_VERIFIED'
        this.store.db
          .query(
            `UPDATE orders
             SET status = 'paid',
                 phase = ?,
                 primary_charge_id = ?,
                 audit_not_before = ?,
                 audit_verified_at = ?,
                 next_action_at = ?,
                 settled_at = ?,
                 updated_at = ?,
                 had_false_decline = 1,
                 had_duplicate_charge = CASE WHEN ? THEN 1 ELSE had_duplicate_charge END,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            nextPhase,
            primary.id,
            now,
            hasDup ? null : now,
            now,
            now,
            now,
            hasDup ? 1 : 0,
            hasDup
              ? 'Payment confirmed! Our payment processor briefly reported an error and double-charged, so we confirmed your order and are refunding the extra charge automatically.'
              : `Payment confirmed! Your ${order.item} (${formatMoney(order.amount_cents)}) is paid and ready to fly.`,
            order.id,
          )

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'put_right',
          kind: 'put_right.false_decline',
          summary: `FALSE DECLINE CAUGHT! Tollgate answered 402 declined, yet ledger shows charge ${primary.id} (${formatMoney(primary.amountCents)}) went through. Confirmed PAID so the customer gets their kite and isn’t charged again!`,
          payload: { charges, primaryChargeId: primary.id },
        })
      })

      this.health.record({
        at: now,
        operation: 'lookup',
        outcome: 'false_decline',
        httpStatus: 200,
        latencyMs: lookup.latencyMs,
      })
      this.emit({
        type: 'put_right.false_decline',
        orderId: order.id,
        amountCents: order.amount_cents,
        at: now,
      })
      return
    }

    // Confirmed 0 charges after 2.6s visibility window -> genuine card refusal!
    this.store.transaction(() => {
      this.store.db
        .query(
          `UPDATE charge_attempts
           SET state = 'CONFIRMED_DECLINED', detail = 'Verified $0 charged after 2.6s visibility window'
           WHERE id = ?`,
        )
        .run(attempt.id)

      this.store.db
        .query(
          `UPDATE orders
           SET status = 'failed',
               phase = 'FAILED_CONFIRMED',
               settled_at = ?,
               updated_at = ?,
               public_message = ?
           WHERE id = ?`,
        )
        .run(
          now,
          now,
          'Your card was declined and we verified no money was taken. You can try again with a different card.',
          order.id,
        )

      this.store.addEvent({
        orderId: order.id,
        at: now,
        direction: 'decision',
        kind: 'decision.failed',
        summary: 'Verified on Tollgate’s ledger after 2.6s window: $0 taken. Card refusal confirmed; order closed as failed.',
        payload: { queryStartedAt, safeAfter: attempt.safeAfter },
      })
    })

    this.emit({
      type: 'order.failed',
      orderId: order.id,
      amountCents: order.amount_cents,
      at: now,
    })
  }

  /**
   * STEP 4: Mandatory post-payment audit on GET /charges?reference= to catch Tollgate's
   * silent double-charges (`double`) and confirm refunds landed cleanly!
   */
  private async stepAuditPaid(order: OrderDbRow) {
    const queryStartedAt = Date.now()
    const auditNotBefore = order.audit_not_before ?? order.settled_at ?? order.created_at
    const isFinalWindow = queryStartedAt >= auditNotBefore

    const lookup = await this.lookupCharges(order.id, 'audit_paid')
    if (!lookup.ok) {
      const retryDelay = this.health.isOutage() ? 1_200 : 350
      this.store.db
        .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
        .run(Date.now() + retryDelay, Date.now(), order.id)
      return
    }

    const now = Date.now()
    const charges = lookup.charges
    const existingLocal = new Map(
      this.store.getVendorCharges(order.id).map((c) => [c.chargeId, c]),
    )

    // Filter out charges that we ALREADY confirmed refunded locally within the last 2.6s BEHIND_MS lag
    const activePaidOnVendor = charges.filter((c) => {
      if (c.status !== 'paid') return false
      const local = existingLocal.get(c.id)
      if (local?.status === 'refunded' && local.refundedAt && queryStartedAt < local.refundedAt + TIMING.RESPONSE_SETTLE_MS) {
        return false
      }
      return true
    })

    const primaryId =
      order.primary_charge_id && activePaidOnVendor.some((c) => c.id === order.primary_charge_id)
        ? order.primary_charge_id
        : activePaidOnVendor[0]?.id ?? order.primary_charge_id

    if (activePaidOnVendor.length > 1) {
      // DOUBLE CHARGE DETECTED!!
      const duplicates = activePaidOnVendor.filter((c) => c.id !== primaryId)

      this.store.transaction(() => {
        for (const c of charges) {
          // If a previously-marked refunded charge STILL shows paid AFTER refundedAt + 2.6s, reopen it!
          const local = existingLocal.get(c.id)
          if (local?.status === 'refunded' && c.status === 'paid' && local.refundedAt && queryStartedAt >= local.refundedAt + TIMING.RESPONSE_SETTLE_MS) {
            this.store.db
              .query("UPDATE vendor_charges SET status = 'paid', refunded_at = NULL WHERE charge_id = ?")
              .run(c.id)
          } else {
            this.store.upsertVendorCharge({
              chargeId: c.id,
              orderId: order.id,
              amountCents: c.amountCents,
              status: c.status,
              isPrimary: c.id === primaryId,
              discoveredVia: 'audit',
              now,
            })
          }
        }

        this.store.db
          .query(
            `UPDATE orders
             SET phase = 'PAID_REFUNDING',
                 primary_charge_id = ?,
                 had_duplicate_charge = 1,
                 next_action_at = ?,
                 updated_at = ?,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            primaryId,
            now,
            now,
            `Payment confirmed! Our payment processor accidentally charged twice — we caught it automatically and are refunding the extra ${formatMoney(duplicates.reduce((s, d) => s + d.amountCents, 0))} right now.`,
            order.id,
          )

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'decision',
          kind: 'decision.duplicate_detected',
          summary: `DUPLICATE CHARGE CAUGHT on Tollgate’s books! Found ${activePaidOnVendor.length} paid charges (${activePaidOnVendor.map((c) => c.id).join(', ')}). Keeping ${primaryId} and immediately refunding ${duplicates.map((d) => d.id).join(', ')}.`,
          payload: { keep: primaryId, duplicates: duplicates.map((d) => d.id) },
        })
      })

      this.health.record({
        at: now,
        operation: 'lookup',
        outcome: 'double_charge',
        httpStatus: 200,
        latencyMs: lookup.latencyMs,
      })
      this.emit({ type: 'state.changed', orderId: order.id, at: now })
      return
    }

    if (!isFinalWindow) {
      // Early webhook-triggered audit saw <= 1 charge; keep scheduled for auditNotBefore!
      this.store.db
        .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
        .run(auditNotBefore, now, order.id)
      return
    }

    // Final window passed!
    this.store.transaction(() => {
      for (const c of charges) {
        this.store.upsertVendorCharge({
          chargeId: c.id,
          orderId: order.id,
          amountCents: c.amountCents,
          status: c.status,
          isPrimary: c.id === primaryId,
          discoveredVia: 'audit',
          now,
        })
      }

      if (activePaidOnVendor.length === 1) {
        const hadRefund = order.had_duplicate_refunded === 1
        this.store.db
          .query(
            `UPDATE orders
             SET phase = 'PAID_VERIFIED',
                 audit_verified_at = ?,
                 updated_at = ?,
                 anomaly_reason = NULL,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            now,
            now,
            hadRefund
              ? `Payment confirmed! Your ${order.item} is paid — our payment processor briefly charged twice, and the extra ${formatMoney(order.duplicate_refunded_cents)} has already been refunded in full.`
              : `Payment confirmed! Your ${order.item} (${formatMoney(order.amount_cents)}) is paid and ready to fly.`,
            order.id,
          )

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'decision',
          kind: 'decision.audit_clean',
          summary: hadRefund
            ? `Final Tollgate ledger audit verified: exactly 1 active charge (${primaryId}, ${formatMoney(order.amount_cents)}) remains and all duplicates are refunded.`
            : `Post-payment ledger audit clean: exactly 1 charge (${primaryId}, ${formatMoney(order.amount_cents)}) exists on Tollgate’s books.`,
          payload: { charges },
        })
      } else {
        // activePaidOnVendor.length === 0 after audit window! Unusual anomaly -> flag for a person
        this.store.db
          .query(
            `UPDATE orders
             SET phase = 'PAID_VERIFIED',
                 audit_verified_at = ?,
                 updated_at = ?,
                 anomaly_reason = ?
             WHERE id = ?`,
          )
          .run(
            now,
            now,
            'Post-payment audit found no active paid charge on Tollgate (may have been refunded externally)',
            order.id,
          )

        this.store.addEvent({
          orderId: order.id,
          at: now,
          direction: 'system',
          kind: 'system.audit_anomaly',
          summary: 'Post-payment ledger audit found 0 active paid charges on Tollgate — flagged for a person to inspect.',
          payload: { charges },
        })
      }
    })

    this.emit({ type: 'state.changed', orderId: order.id, at: now })
  }

  /**
   * STEP 5: Refund every non-primary paid charge on this order (idempotent on Tollgate).
   */
  private async stepRefundDuplicates(order: OrderDbRow) {
    const charges = this.store.getVendorCharges(order.id)
    const primaryId = order.primary_charge_id ?? charges.find((c) => c.isPrimary)?.chargeId ?? charges[0]?.chargeId
    const extras = charges.filter((c) => c.status === 'paid' && c.chargeId !== primaryId)

    if (extras.length === 0) {
      // All duplicates already refunded! Move to final post-refund confirmation audit
      const latestRefundAt = charges.reduce((m, c) => Math.max(m, c.refundedAt ?? 0), 0)
      const finalAuditAt = Math.max(
        order.audit_not_before ?? 0,
        latestRefundAt + TIMING.RESPONSE_SETTLE_MS,
      )
      this.store.db
        .query(
          `UPDATE orders
           SET phase = 'PAID_AUDITING',
               audit_not_before = ?,
               next_action_at = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .run(finalAuditAt, finalAuditAt, Date.now(), order.id)
      this.emit({ type: 'state.changed', orderId: order.id, at: Date.now() })
      return
    }

    const dup = extras[0]!
    const startedAt = Date.now()

    // If a previous refund timed out (refund.silentPaid!), check GET /charges/<id> first
    if (dup.refundRequestedAt !== null) {
      const checked = await this.checkSingleCharge(order.id, dup.chargeId)
      if (checked === 'refunded') {
        this.recordRefundSuccess(order, dup.chargeId, dup.amountCents, Date.now(), 0, 'Confirmed refunded via GET /charges/:id after earlier timeout')
        return
      }
    }

    this.store.transaction(() => {
      this.store.db
        .query('UPDATE vendor_charges SET refund_requested_at = ? WHERE charge_id = ?')
        .run(startedAt, dup.chargeId)
      this.store.db
        .query('UPDATE orders SET refund_attempts_count = refund_attempts_count + 1, updated_at = ? WHERE id = ?')
        .run(startedAt, order.id)
      this.store.addEvent({
        orderId: order.id,
        at: startedAt,
        direction: 'sent',
        kind: 'refund.sent',
        summary: `Requested automatic refund of duplicate charge ${dup.chargeId} (${formatMoney(dup.amountCents)}).`,
        httpMethod: 'POST',
        httpPath: `/charges/${dup.chargeId}/refund`,
        payload: { chargeId: dup.chargeId, amountCents: dup.amountCents },
      })
    })

    const wasOutageBefore = this.health.isOutage()

    try {
      const res = await fetch(`${this.vendorUrl}/charges/${encodeURIComponent(dup.chargeId)}/refund`, {
        method: 'POST',
        signal: AbortSignal.timeout(TIMING.REFUND_TIMEOUT_MS),
      })
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null

      if (res.status === 200) {
        this.health.record({
          at: endedAt,
          operation: 'refund',
          outcome: latencyMs > 1200 ? 'slow' : 'ok',
          httpStatus: 200,
          latencyMs,
        })
        this.recordRefundSuccess(order, dup.chargeId, dup.amountCents, endedAt, latencyMs, null, body)
        return
      }

      if (res.status === 503) {
        this.health.record({
          at: endedAt,
          operation: 'refund',
          outcome: 'down_503',
          httpStatus: 503,
          latencyMs,
        })
        if (!wasOutageBefore && this.health.isOutage()) {
          this.emit({ type: 'tollgate.outage', at: endedAt })
        }
      } else {
        this.health.record({
          at: endedAt,
          operation: 'refund',
          outcome: 'error_500',
          httpStatus: res.status,
          latencyMs,
        })
      }

      this.store.transaction(() => {
        this.store.db
          .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
          .run(endedAt + 1_100, endedAt, order.id)
        this.store.addEvent({
          orderId: order.id,
          at: endedAt,
          direction: 'received',
          kind: `refund.${res.status}`,
          summary: `Tollgate answered HTTP ${res.status} to refund of ${dup.chargeId} (${latencyMs}ms). Retrying automatically — refunds are idempotent.`,
          httpMethod: 'POST',
          httpPath: `/charges/${dup.chargeId}/refund`,
          httpStatus: res.status,
          latencyMs,
          payload: body,
        })
      })
    } catch (err) {
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      this.health.record({
        at: endedAt,
        operation: 'refund',
        outcome: 'timeout',
        httpStatus: 0,
        latencyMs,
      })
      this.store.transaction(() => {
        this.store.db
          .query('UPDATE orders SET next_action_at = ?, updated_at = ? WHERE id = ?')
          .run(endedAt + 900, endedAt, order.id)
        this.store.addEvent({
          orderId: order.id,
          at: endedAt,
          direction: 'no_answer',
          kind: 'refund.timeout',
          summary: `Tollgate did not answer refund request for ${dup.chargeId} within ${(TIMING.REFUND_TIMEOUT_MS / 1000).toFixed(1)}s. Checking charge status and retrying safely.`,
          httpMethod: 'POST',
          httpPath: `/charges/${dup.chargeId}/refund`,
          httpStatus: null,
          latencyMs,
          payload: { error: err instanceof Error ? err.message : String(err) },
        })
      })
    }
    this.emit({ type: 'state.changed', orderId: order.id, at: Date.now() })
  }

  private recordRefundSuccess(
    order: OrderDbRow,
    chargeId: string,
    amountCents: number,
    now: number,
    latencyMs: number,
    note: string | null,
    body?: Record<string, unknown> | null,
  ) {
    this.store.transaction(() => {
      const transitioned = this.store.markChargeRefunded(chargeId, now)
      const fresh = this.store.getOrderById(order.id)!
      const remainingPaidExtras = this.store
        .getVendorCharges(order.id)
        .filter((c) => c.status === 'paid' && c.chargeId !== fresh.primary_charge_id)

      const newRefundedTotal = transitioned
        ? fresh.duplicate_refunded_cents + amountCents
        : fresh.duplicate_refunded_cents

      const nextPhase = remainingPaidExtras.length > 0 ? 'PAID_REFUNDING' : 'PAID_AUDITING'
      const nextAuditAt = Math.max(fresh.audit_not_before ?? 0, now + TIMING.RESPONSE_SETTLE_MS)

      this.store.db
        .query(
          `UPDATE orders
           SET phase = ?,
               had_duplicate_refunded = 1,
               duplicate_refunded_cents = ?,
               audit_not_before = ?,
               next_action_at = ?,
               updated_at = ?,
               public_message = ?
           WHERE id = ?`,
        )
        .run(
          nextPhase,
          newRefundedTotal,
          nextAuditAt,
          remainingPaidExtras.length > 0 ? now : nextAuditAt,
          now,
          remainingPaidExtras.length > 0
            ? `Payment confirmed! Refunding remaining duplicate charges automatically.`
            : `Payment confirmed! Your ${fresh.item} is paid — our payment processor briefly charged twice, and the extra ${formatMoney(newRefundedTotal)} has already been refunded in full.`,
          order.id,
        )

      this.store.addEvent({
        orderId: order.id,
        at: now,
        direction: 'put_right',
        kind: 'put_right.duplicate_refund',
        summary: note
          ? `PUT RIGHT: Duplicate charge ${chargeId} (${formatMoney(amountCents)}) confirmed refunded (${note}).`
          : `PUT RIGHT: Automatically refunded duplicate charge ${chargeId} (${formatMoney(amountCents)}) in ${latencyMs}ms. Customer pays only once!`,
        httpMethod: note ? 'GET' : 'POST',
        httpPath: note ? `/charges/${chargeId}` : `/charges/${chargeId}/refund`,
        httpStatus: 200,
        latencyMs: latencyMs || null,
        payload: body ?? { id: chargeId, status: 'refunded' },
      })
    })

    this.emit({
      type: 'put_right.duplicate_refund',
      orderId: order.id,
      amountCents,
      at: now,
    })
  }

  private async checkSingleCharge(orderId: string, chargeId: string): Promise<'paid' | 'refunded' | null> {
    const startedAt = Date.now()
    try {
      const res = await fetch(`${this.vendorUrl}/charges/${encodeURIComponent(chargeId)}`, {
        signal: AbortSignal.timeout(TIMING.LOOKUP_TIMEOUT_MS),
      })
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      if (res.status === 200) {
        const body = (await res.json()) as VendorChargePayload
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: latencyMs > 1200 ? 'slow' : 'ok',
          httpStatus: 200,
          latencyMs,
        })
        this.store.addEvent({
          orderId,
          at: endedAt,
          direction: 'received',
          kind: 'charge.get',
          summary: `Checked charge ${chargeId} directly: status is "${body.status}" (${latencyMs}ms).`,
          httpMethod: 'GET',
          httpPath: `/charges/${chargeId}`,
          httpStatus: 200,
          latencyMs,
          payload: body as unknown as Record<string, unknown>,
        })
        return body.status
      }
      if (res.status === 503) {
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: 'down_503',
          httpStatus: 503,
          latencyMs,
        })
      }
      return null
    } catch {
      return null
    }
  }

  private async lookupCharges(
    orderId: string,
    reason: string,
  ): Promise<{ ok: true; charges: VendorChargePayload[]; latencyMs: number } | { ok: false }> {
    const startedAt = Date.now()
    const path = `/charges?reference=${encodeURIComponent(orderId)}`
    const wasOutageBefore = this.health.isOutage()

    this.store.addEvent({
      orderId,
      at: startedAt,
      direction: 'sent',
      kind: 'lookup.sent',
      summary: `Queried Tollgate ledger for all charges on reference ${orderId}.`,
      httpMethod: 'GET',
      httpPath: path,
      payload: { reason },
    })

    try {
      const res = await fetch(`${this.vendorUrl}${path}`, {
        signal: AbortSignal.timeout(TIMING.LOOKUP_TIMEOUT_MS),
      })
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt

      if (res.status === 200) {
        const charges = (await res.json()) as VendorChargePayload[]
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: latencyMs > 1200 ? 'slow' : 'ok',
          httpStatus: 200,
          latencyMs,
        })

        this.store.addEvent({
          orderId,
          at: endedAt,
          direction: 'received',
          kind: 'lookup.ok',
          summary:
            charges.length === 0
              ? `Tollgate ledger returned 0 charges (${latencyMs}ms).`
              : `Tollgate ledger returned ${charges.length} charge${charges.length > 1 ? 's' : ''}: ${charges.map((c) => `${c.id} (${c.status})`).join(', ')} (${latencyMs}ms).`,
          httpMethod: 'GET',
          httpPath: path,
          httpStatus: 200,
          latencyMs,
          payload: { charges },
        })

        return { ok: true, charges, latencyMs }
      }

      if (res.status === 503) {
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: 'down_503',
          httpStatus: 503,
          latencyMs,
        })
        if (!wasOutageBefore && this.health.isOutage()) {
          this.emit({ type: 'tollgate.outage', at: endedAt })
        }
      } else {
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: 'error_500',
          httpStatus: res.status,
          latencyMs,
        })
      }

      this.store.addEvent({
        orderId,
        at: endedAt,
        direction: 'received',
        kind: `lookup.${res.status}`,
        summary: `Tollgate ledger lookup answered HTTP ${res.status} (${latencyMs}ms) — will retry lookup before deciding.`,
        httpMethod: 'GET',
        httpPath: path,
        httpStatus: res.status,
        latencyMs,
      })

      return { ok: false }
    } catch (err) {
      const endedAt = Date.now()
      const latencyMs = endedAt - startedAt
      const errMsg = err instanceof Error ? err.message : String(err)
      const isConnRefused =
        errMsg.includes('ECONNREFUSED') ||
        errMsg.includes('Unable to connect') ||
        errMsg.includes('ConnectionRefused')

      if (isConnRefused) {
        this.health.recordConnectionRefused(endedAt, 'lookup', latencyMs)
      } else {
        this.health.record({
          at: endedAt,
          operation: 'lookup',
          outcome: 'timeout',
          httpStatus: 0,
          latencyMs,
        })
      }

      this.store.addEvent({
        orderId,
        at: endedAt,
        direction: 'no_answer',
        kind: 'lookup.timeout',
        summary: `Tollgate did not answer ledger lookup within ${(TIMING.LOOKUP_TIMEOUT_MS / 1000).toFixed(1)}s — retrying lookup before taking any action.`,
        httpMethod: 'GET',
        httpPath: path,
        httpStatus: null,
        latencyMs,
        payload: { error: errMsg },
      })

      if (!wasOutageBefore && this.health.isOutage()) {
        this.emit({ type: 'tollgate.outage', at: endedAt })
      }
      return { ok: false }
    }
  }

  private async reconcileOnWebhookHint(orderId: string, event: string, chargeId: string) {
    if (this.activeOrders.has(orderId) || this.health.isOutage()) return
    this.activeOrders.add(orderId)
    this.health.setInFlightCount(this.activeOrders.size)
    try {
      await this.performAdhocLedgerReconcile(orderId, `stray_webhook:${event}:${chargeId}`)
    } finally {
      this.activeOrders.delete(orderId)
      this.health.setInFlightCount(this.activeOrders.size)
    }
  }

  private async performAdhocLedgerReconcile(orderId: string, source: string) {
    const order = this.store.getOrderById(orderId)
    if (!order) return

    const lookup = await this.lookupCharges(orderId, source)
    if (!lookup.ok) return

    const now = Date.now()
    const charges = lookup.charges
    const paidCharges = charges.filter((c) => c.status === 'paid')

    if (order.status === 'failed' && paidCharges.length === 0) {
      this.store.addEvent({
        orderId,
        at: now,
        direction: 'decision',
        kind: 'webhook.ignored',
        summary: source.startsWith('stray_webhook')
          ? 'Confirmed webhook was false — Tollgate’s ledger still shows $0 charged. Ignored safely.'
          : 'Operator ledger check confirmed $0 charged on Tollgate.',
      })
      return
    }

    if (order.status === 'paid') {
      const localMap = new Map(this.store.getVendorCharges(orderId).map((c) => [c.chargeId, c]))
      const activePaid = paidCharges.filter((c) => {
        const l = localMap.get(c.id)
        return !(l?.status === 'refunded' && l.refundedAt && now < l.refundedAt + TIMING.RESPONSE_SETTLE_MS)
      })
      if (activePaid.length > 1) {
        // Trigger immediate duplicate refund!
        const primaryId = order.primary_charge_id ?? activePaid[0]!.id
        this.store.transaction(() => {
          for (const c of charges) {
            this.store.upsertVendorCharge({
              chargeId: c.id,
              orderId,
              amountCents: c.amountCents,
              status: c.status,
              isPrimary: c.id === primaryId,
              discoveredVia: 'audit',
              now,
            })
          }
          this.store.db
            .query(
              `UPDATE orders
               SET phase = 'PAID_REFUNDING',
                   primary_charge_id = ?,
                   had_duplicate_charge = 1,
                   next_action_at = ?,
                   updated_at = ?
               WHERE id = ?`,
            )
            .run(primaryId, now, now, orderId)
        })
        this.pump()
      } else if (source.startsWith('stray_webhook')) {
        this.store.addEvent({
          orderId,
          at: now,
          direction: 'decision',
          kind: 'webhook.ignored',
          summary: 'Checked Tollgate’s ledger after stray webhook: no extra charge exists. Ignored safely.',
        })
      }
      return
    }

    // If order was still working and we found a paid charge on operator check, reconcile safely
    if (order.status === 'working' && paidCharges.length > 0) {
      const primary = paidCharges[0]!
      const hasDup = paidCharges.length > 1
      const latestAttempt = this.store.getLatestAttempt(orderId)
      const auditNotBefore = Math.max(latestAttempt?.safeAfter ?? 0, now + TIMING.RESPONSE_SETTLE_MS)
      this.store.transaction(() => {
        for (const c of charges) {
          this.store.upsertVendorCharge({
            chargeId: c.id,
            orderId,
            amountCents: c.amountCents,
            status: c.status,
            isPrimary: c.id === primary.id,
            discoveredVia: 'ledger_lookup',
            now,
          })
        }
        if (latestAttempt) {
          this.store.db
            .query(
              `UPDATE charge_attempts
               SET state = 'PAID', vendor_charge_id = ?, detail = 'Found during operator ledger check'
               WHERE id = ?`,
            )
            .run(primary.id, latestAttempt.id)
        }
        this.store.db
          .query(
            `UPDATE orders
             SET status = 'paid',
                 phase = ?,
                 primary_charge_id = ?,
                 audit_not_before = ?,
                 next_action_at = ?,
                 settled_at = ?,
                 updated_at = ?,
                 had_uncertain_recovery = 1,
                 had_duplicate_charge = CASE WHEN ? THEN 1 ELSE had_duplicate_charge END,
                 public_message = ?
             WHERE id = ?`,
          )
          .run(
            hasDup ? 'PAID_REFUNDING' : 'PAID_AUDITING',
            primary.id,
            auditNotBefore,
            hasDup ? now : auditNotBefore,
            now,
            now,
            hasDup ? 1 : 0,
            `Payment confirmed! Your ${order.item} (${formatMoney(order.amount_cents)}) is paid and ready to fly.`,
            orderId,
          )
      })
      this.pump()
    }
  }
}
