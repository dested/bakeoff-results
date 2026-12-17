import type { Database } from 'bun:sqlite'
import { VendorClient } from './vendor'
import * as db from './db'
import type { OrderRow, EventRow } from './db'

export type Charge = { id: string; reference: string; amountCents: number; status: 'paid' | 'refunded' }
type RefundRecord = { tries: number; next_at: number; done: boolean; amountCents: number }

const CHARGE_TIMEOUT = 7500
const LOOK_TIMEOUT = 6000
const REFUND_TIMEOUT = 3000
const WINDOW_MS = 8500
const STUCK_MS = 240_000

export const MESSAGES = {
  working: 'Order taken. We are confirming the charge with Tollgate and will update this page — there is nothing you need to do again.',
  paid: 'Paid. Your kite is confirmed. Thank you.',
  failed: 'Declined. Your card was refused and nothing was charged.',
  failedRefunded: 'Declined. A charge that slipped through has been refunded, so nothing was taken.',
  failedBad: 'We could not complete that order. Nothing was charged.',
}

function refundKey(orderId: string, chargeId: string) {
  return `${orderId}:${chargeId}`
}

function parseRefunds(raw: string | null): Record<string, RefundRecord> {
  try {
    const v = JSON.parse(raw || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

export class OrderService {
  vendor: VendorClient
  refundInFlight = new Set<string>()
  private processing = new Set<string>()
  private active = 0
  private readonly MAX_ACTIVE = 12
  unknownEvents = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private waking = false

  constructor(
    public readonly name: string,
    public readonly prefix: string,
    public readonly db: Database,
    vendorUrl: string
  ) {
    this.vendor = new VendorClient(vendorUrl)
    const row = this.db.query('SELECT v FROM meta WHERE k = ?').get('unknown_events') as { v: string } | null
    this.unknownEvents = row ? Number(row.v) : 0
  }

  setVendorUrl(url: string) {
    this.vendor = new VendorClient(url)
  }

  private tx(fn: () => void) {
    this.db.transaction(fn)()
  }

  start() {
    if (this.timer) return
    this.timer = setInterval(() => {
      void this.tick()
    }, 250)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  wake() {
    if (this.waking) return
    this.waking = true
    setImmediate(() => {
      this.waking = false
      void this.tick()
    })
  }

  private async tick() {
    const now = Date.now()
    let rows: OrderRow[]
    try {
      rows = db.dueOrders(this.db, now, 200)
    } catch (e) {
      console.error('tick dueOrders error', e)
      return
    }
    if (rows.length && process.env.PW_DEBUG) console.log(`tick: ${rows.length} due`, rows.map((r) => r.id))
    for (const row of rows) {
      if (this.processing.has(row.id)) continue
      if (this.active >= this.MAX_ACTIVE) break
      this.processing.add(row.id)
      this.active++
      this.process(row)
        .catch((e) => this.noteError(row, e))
        .finally(() => {
          this.processing.delete(row.id)
          this.active--
        })
    }
  }

  private async noteError(row: OrderRow, e: unknown) {
    const now = Date.now()
    try {
      this.tx(() => {
        db.updateOrder(this.db, row.id, { next_action_at: now + 2000 })
        db.addEvent(this.db, row.id, now, 'error', { message: String((e as Error)?.message ?? e) })
      })
    } catch {
      /* ignore */
    }
  }

  private async process(row: OrderRow) {
    const fresh = db.getOrder(this.db, row.id)
    if (!fresh) return
    const now = Date.now()
    if (process.env.PW_DEBUG) console.log(`process ${fresh.id} phase=${fresh.phase} status=${fresh.status}`)
    if (fresh.status === 'failed' || fresh.phase === 'failed') return
    if (fresh.status === 'paid') {
      if (fresh.phase === 'reconcile') await this.reconcile(fresh)
      return
    }
    switch (fresh.phase) {
      case 'idle':
        await this.sendCharge(fresh)
        break
      case 'sent':
        if (now >= (fresh.last_sent_at ?? 0) + WINDOW_MS) await this.verify(fresh)
        break
      case 'verify':
        await this.verify(fresh)
        break
      default:
        await this.sendCharge(fresh)
        break
    }
  }

  private async sendCharge(row: OrderRow) {
    const now = Date.now()
    const attempts = row.attempts + 1
    this.tx(() => {
      db.updateOrder(this.db, row.id, { attempts, last_sent_at: now, last_outcome: null, phase: 'sent', next_action_at: now + WINDOW_MS })
      db.addEvent(this.db, row.id, now, 'charge_sent', { attempt: attempts, reference: row.id, amountCents: row.amount_cents, cardLast4: row.card.slice(-4) })
    })
    const res = await this.vendor.charge(row.id, row.card, row.amount_cents, CHARGE_TIMEOUT)
    await this.handleChargeAnswer(row, res)
  }

  private async handleChargeAnswer(row: OrderRow, res: Awaited<ReturnType<VendorClient['charge']>>) {
    const now = Date.now()
    const deadline = (row.last_sent_at ?? now) + WINDOW_MS
    if (res.ok) {
      const json = res.json as { id?: string } | null
      if (res.status === 201 && json?.id) {
        const keep = String(json.id)
        this.tx(() => {
          db.updateOrder(this.db, row.id, {
            status: 'paid',
            message: MESSAGES.paid,
            phase: 'reconcile',
            keep_charge_id: keep,
            resolved_at: now,
            last_outcome: 'paid',
            next_action_at: Math.max(now + 2300, deadline),
          })
          db.addEvent(this.db, row.id, now, 'charge_answered', { status: 201, chargeId: keep })
          db.addEvent(this.db, row.id, now, 'paid', { chargeId: keep, source: 'answer' })
        })
        this.wake()
        return
      }
      this.setOutcome(row, 'ambiguous', deadline)
      return
    }
    const status = res.status
    if (status === 402) {
      this.setOutcome(row, 'declined', deadline)
      return
    }
    if (status === 429 || status === 503) {
      this.setOutcome(row, 'busy', now, true)
      return
    }
    if (status === 400) {
      this.setOutcome(row, 'bad', deadline)
      return
    }
    if (status === null) {
      if (res.code === 'ECONNREFUSED') {
        this.setOutcome(row, 'busy', now, true)
        return
      }
      this.setOutcome(row, 'ambiguous', deadline)
      return
    }
    this.setOutcome(row, 'ambiguous', deadline)
  }

  private setOutcome(row: OrderRow, outcome: string, nextAt: number, fastRetry = false) {
    const now = Date.now()
    let actionAt = nextAt
    let phase: OrderRow['phase'] = 'verify'
    if (fastRetry) {
      phase = 'idle'
      const base = this.vendor.status().state === 'down' ? 2500 : 900
      const delay = Math.min(base * Math.pow(1.6, row.attempts), this.vendor.status().state === 'down' ? 6000 : 5000)
      actionAt = now + delay + Math.random() * 400
    }
    this.tx(() => {
      db.updateOrder(this.db, row.id, { phase, last_outcome: outcome, next_action_at: actionAt })
      db.addEvent(this.db, row.id, now, 'charge_answered', { outcome, phase })
    })
    this.wake()
  }

  private async verify(row: OrderRow) {
    const deadline = (row.last_sent_at ?? 0) + WINDOW_MS
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT)
    const now = Date.now()
    if (!res.ok) {
      this.tx(() => {
        db.updateOrder(this.db, row.id, { phase: 'verify', next_action_at: now + 1500 + Math.random() * 1500 })
        db.addEvent(this.db, row.id, now, 'look_failed', { kind: res.kind, status: res.status })
      })
      return
    }
    const charges = (res.json as Charge[]) ?? []
    db.updateOrder(this.db, row.id, { last_charges: JSON.stringify(charges) })
    if (charges.length > 0) {
      await this.markPaidFromList(row, charges, now)
      return
    }
    if (now < deadline) {
      this.tx(() => {
        db.updateOrder(this.db, row.id, { phase: 'verify', next_action_at: deadline })
        db.addEvent(this.db, row.id, now, 'look_empty_early', {})
      })
      return
    }
    const declined = row.last_outcome === 'declined' || row.last_outcome === 'bad'
    const refusedCard = row.card.endsWith('0000')
    if (declined || refusedCard) {
      this.markFailed(row, now, declined ? (row.last_outcome === 'bad' ? 'bad' : 'declined') : 'refused')
    } else {
      this.tx(() => {
        db.updateOrder(this.db, row.id, { phase: 'idle', next_action_at: now + 600 + Math.random() * 800, last_outcome: 'empty' })
        db.addEvent(this.db, row.id, now, 'verified', { found: 0, action: 'retry' })
      })
      this.wake()
    }
  }

  private async markPaidFromList(row: OrderRow, charges: Charge[], now: number) {
    const paidCharges = charges.filter((c) => c.status === 'paid')
    if (paidCharges.length === 0) {
      this.tx(() => {
        db.addIncident(this.db, now, 'all_refunded', row.id, { charges: charges.map((c) => c.id) })
        db.updateOrder(this.db, row.id, { status: 'failed', message: MESSAGES.failedRefunded, phase: 'failed', resolved_at: now, next_action_at: null })
        db.addEvent(this.db, row.id, now, 'failed', { reason: 'refunded' })
      })
      return
    }
    const keep = (row.keep_charge_id && paidCharges.find((c) => c.id === row.keep_charge_id)) || paidCharges[0]
    const falseDecline = row.last_outcome === 'declined'
    this.tx(() => {
      db.updateOrder(this.db, row.id, {
        status: 'paid',
        message: MESSAGES.paid,
        phase: 'reconcile',
        keep_charge_id: keep.id,
        resolved_at: now,
        last_outcome: 'paid',
        false_decline_corrected: row.false_decline_corrected + (falseDecline ? 1 : 0),
        next_action_at: now + 400,
      })
      db.addEvent(this.db, row.id, now, 'verified', { found: charges.length, paid: paidCharges.length, action: 'paid' })
      db.addEvent(this.db, row.id, now, 'paid', { chargeId: keep.id, source: 'list' })
      if (falseDecline) db.addEvent(this.db, row.id, now, 'false_decline_corrected', { chargeId: keep.id })
    })
    this.wake()
  }

  private markFailed(row: OrderRow, now: number, reason: string) {
    const message = reason === 'refunded' ? MESSAGES.failedRefunded : reason === 'bad' ? MESSAGES.failedBad : MESSAGES.failed
    this.tx(() => {
      db.updateOrder(this.db, row.id, { status: 'failed', message, phase: 'failed', resolved_at: now, next_action_at: null })
      db.addEvent(this.db, row.id, now, 'failed', { reason })
    })
  }

  private async reconcile(row: OrderRow) {
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT)
    const now = Date.now()
    if (!res.ok) {
      db.updateOrder(this.db, row.id, { next_action_at: now + 1500 + Math.random() * 1500 })
      return
    }
    const charges = (res.json as Charge[]) ?? []
    db.updateOrder(this.db, row.id, { last_charges: JSON.stringify(charges) })
    const refunds = parseRefunds(row.refunds)
    const events: Array<[string, Record<string, unknown>]> = []
    let dirty = false
    for (const c of charges) {
      const r = refunds[c.id]
      if (r && !r.done && c.status === 'refunded') {
        r.done = true
        dirty = true
        events.push(['refund_done', { chargeId: c.id, source: 'list' }])
      }
    }
    const keep = row.keep_charge_id
    const extras = charges.filter((c) => c.id !== keep && c.status === 'paid')
    for (const c of extras) {
      let r = refunds[c.id]
      if (!r) {
        r = { tries: 0, next_at: now, done: false, amountCents: c.amountCents }
        refunds[c.id] = r
        dirty = true
        events.push(['duplicate_found', { chargeId: c.id, amountCents: c.amountCents }])
      }
      if (!r.done && now >= r.next_at && !this.refundInFlight.has(refundKey(row.id, c.id))) {
        r.tries++
        r.next_at = r.tries >= 12 ? now + 30_000 : now + 3000
        dirty = true
        events.push(['refund_sent', { chargeId: c.id, attempt: r.tries }])
        if (r.tries === 12) {
          events.push(['anomaly', { kind: 'refund_stuck', chargeId: c.id }])
          db.addIncident(this.db, now, 'refund_stuck', row.id, { chargeId: c.id, tries: r.tries })
        }
        this.refundInFlight.add(refundKey(row.id, c.id))
        void this.sendRefund(row.id, c.id, c.amountCents).finally(() => this.refundInFlight.delete(refundKey(row.id, c.id)))
      }
    }
    const keepCharge = charges.find((c) => c.id === keep)
    if (keep && keepCharge && keepCharge.status === 'refunded') {
      events.push(['anomaly', { kind: 'keep_refunded', chargeId: keep }])
      db.addIncident(this.db, now, 'keep_refunded', row.id, { chargeId: keep })
    }
    if (keep && !charges.some((c) => c.status === 'paid')) {
      events.push(['anomaly', { kind: 'nothing_held', chargeId: keep }])
      db.addIncident(this.db, now, 'nothing_held', row.id, { chargeId: keep })
    }
    const pending = Object.values(refunds).filter((r) => !r.done)
    this.tx(() => {
      if (dirty) db.updateOrder(this.db, row.id, { refunds: JSON.stringify(refunds), duplicate_refunded: Object.values(refunds).some((r) => r.done) ? 1 : row.duplicate_refunded })
      for (const [kind, detail] of events) db.addEvent(this.db, row.id, now, kind, detail)
      if (pending.length === 0) db.updateOrder(this.db, row.id, { phase: 'done', next_action_at: null })
      else db.updateOrder(this.db, row.id, { next_action_at: Math.min(...pending.map((r) => r.next_at)) })
    })
  }

  private async sendRefund(orderId: string, chargeId: string, amountCents: number) {
    const res = await this.vendor.refund(chargeId, REFUND_TIMEOUT)
    const now = Date.now()
    const row = db.getOrder(this.db, orderId)
    if (!row) return
    const refunds = parseRefunds(row.refunds)
    const r = refunds[chargeId] ?? { tries: 1, next_at: now, done: false, amountCents }
    if (res.ok && res.status === 200) {
      r.done = true
      this.tx(() => {
        db.updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) })
        db.addEvent(this.db, orderId, now, 'refund_answered', { chargeId, status: 200 })
        db.addEvent(this.db, orderId, now, 'refund_done', { chargeId, source: 'answer' })
      })
    } else if (!res.ok && res.kind === 'http5xx') {
      r.next_at = now + 2000
      this.tx(() => {
        db.updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) })
        db.addEvent(this.db, orderId, now, 'refund_answered', { chargeId, status: res.status, note: 'not refunded' })
      })
    } else {
      r.next_at = now + 2600
      this.tx(() => {
        db.updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) })
        db.addEvent(this.db, orderId, now, 'refund_answered', { chargeId, kind: res.ok ? res.status : res.kind })
      })
    }
    this.wake()
  }

  handleVendorEvent(evt: { event?: string; id?: string; reference?: string }) {
    const reference = typeof evt.reference === 'string' ? evt.reference : ''
    if (!reference) return
    const row = db.getOrder(this.db, reference)
    if (!row) {
      this.unknownEvents++
      this.db.query('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run('unknown_events', String(this.unknownEvents))
      return
    }
    const now = Date.now()
    this.tx(() => {
      db.addEvent(this.db, row.id, now, 'vendor_event', { event: evt.event ?? '', chargeId: evt.id ?? '' })
      if (row.status === 'working' && row.phase !== 'failed') {
        const cur = db.getOrder(this.db, row.id)
        if (cur && (cur.next_action_at === null || cur.next_action_at > now + 200)) {
          db.updateOrder(this.db, row.id, { next_action_at: now + 200 })
        }
      } else if (row.status === 'paid' && row.phase === 'done') {
        db.updateOrder(this.db, row.id, { phase: 'reconcile', next_action_at: now + 300 })
      } else if (row.status === 'failed') {
        void this.checkFailed(row)
      }
    })
    this.wake()
  }

  private async checkFailed(row: OrderRow) {
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT)
    if (!res.ok) return
    const charges = (res.json as Charge[]) ?? []
    const paid = charges.filter((c) => c.status === 'paid')
    if (paid.length === 0) return
    const now = Date.now()
    this.tx(() => {
      db.addIncident(this.db, now, 'charge_after_failure', row.id, { charges: paid.map((c) => c.id) })
      db.updateOrder(this.db, row.id, { message: MESSAGES.failedRefunded })
      db.addEvent(this.db, row.id, now, 'anomaly', { kind: 'charge_after_failure', charges: paid.map((c) => c.id) })
    })
    for (const c of paid) {
      this.refundInFlight.add(refundKey(row.id, c.id))
      void this.sendRefund(row.id, c.id, c.amountCents).finally(() => this.refundInFlight.delete(refundKey(row.id, c.id)))
    }
  }

  createOrder(input: { key: string; customer: string; item: string; card: string; amountCents: number }) {
    return db.createOrder(this.db, this.prefix, input)
  }

  getOrder(id: string) {
    return db.getOrder(this.db, id)
  }

  listOrders() {
    return db.listOrders(this.db)
  }

  timeline(id: string): EventRow[] {
    return db.orderTimeline(this.db, id)
  }

  adminState() {
    const now = Date.now()
    const orders = db.listOrders(this.db)
    const incidents = db.openIncidents(this.db)
    const recent = db.recentEvents(this.db, 40)
    const vstatus = this.vendor.status()
    const vwindow = this.vendor.window()

    let moneyInDoubtCents = 0
    let working = 0
    let paid = 0
    let failed = 0
    let refundsPending = 0
    let refundsDone = 0
    let refundsDoneCents = 0
    let duplicatesRefunded = 0
    let falseDeclinesCorrected = 0
    let chargeAttempts = 0
    let waitingOldestMs = 0
    let needsPersonCount = 0

    const orderViews = orders.map((o) => {
      const ageMs = now - o.created_at
      const waitingMs = o.status === 'working' ? ageMs : 0
      const refunds = parseRefunds(o.refunds)
      const dupDone = Object.values(refunds).some((r) => r.done)
      let pendingRefundCents = 0
      for (const r of Object.values(refunds)) {
        if (r.done) {
          refundsDone++
          refundsDoneCents += r.amountCents ?? 0
        } else {
          refundsPending++
          pendingRefundCents += r.amountCents ?? 0
        }
      }
      if (dupDone) duplicatesRefunded++
      if (o.false_decline_corrected) falseDeclinesCorrected++
      chargeAttempts += o.attempts
      if (o.status === 'working') {
        working++
        moneyInDoubtCents += o.amount_cents
        if (ageMs > waitingOldestMs) waitingOldestMs = ageMs
      } else if (o.status === 'paid') paid++
      else failed++
      const stuck = o.status === 'working' && ageMs > STUCK_MS
      const hasIncident = incidents.some((i) => i.order_id === o.id)
      const needsPerson = hasIncident || stuck
      if (needsPerson) needsPersonCount++
      moneyInDoubtCents += pendingRefundCents
      const lastCharges = (() => {
        try {
          return JSON.parse(o.last_charges || '[]')
        } catch {
          return []
        }
      })()
      return {
        id: o.id,
        key: o.key,
        customer: o.customer,
        item: o.item,
        cardLast4: o.card.slice(-4),
        amountCents: o.amount_cents,
        status: o.status,
        message: o.message,
        phase: o.phase,
        createdAt: o.created_at,
        updatedAt: o.updated_at,
        resolvedAt: o.resolved_at,
        ageMs,
        waitingMs,
        attempts: o.attempts,
        keepChargeId: o.keep_charge_id,
        duplicateRefunded: dupDone,
        falseDeclineCorrected: !!o.false_decline_corrected,
        refundsPending: Object.values(refunds).filter((r) => !r.done).length,
        needsPerson,
        stuck,
        hasIncident,
        charges: lastCharges,
      }
    })

    const derivedIncidents = orderViews
      .filter((o) => o.stuck)
      .map((o) => ({ id: -1, at: o.createdAt, kind: 'slow_order', order_id: o.id, detail: JSON.stringify({ ageMs: o.waitingMs }), open: 1 }))

    const eventsReceived = db.recentEvents(this.db, 1000).filter((e) => e.kind === 'vendor_event').length

    return {
      now,
      service: this.name,
      vendor: {
        state: vstatus.state,
        consecutiveFailures: vstatus.consecutiveFailures,
        downSince: vstatus.downSince,
        lastSuccessAt: this.vendor.lastSuccessAt,
        lastCallAt: this.vendor.lastCallAt,
        window: vwindow,
      },
      stats: {
        total: orders.length,
        working,
        paid,
        failed,
        moneyInDoubtCents,
        ordersInDoubt: working,
        refundsPending,
        refundsDone,
        refundsDoneCents,
        duplicatesRefunded,
        falseDeclinesCorrected,
        needsPerson: needsPersonCount,
        waitingOldestMs,
        chargeAttempts,
        eventsReceived,
        unknownEvents: this.unknownEvents,
      },
      orders: orderViews,
      incidents: [...derivedIncidents, ...incidents],
      recent: recent.map((e) => ({ at: e.at, orderId: e.order_id, kind: e.kind, detail: safeParse(e.detail) })),
    }
  }
}

function safeParse(s: string) {
  try {
    return JSON.parse(s)
  } catch {
    return {}
  }
}