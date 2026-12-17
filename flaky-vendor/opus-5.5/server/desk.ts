// What the status page needs, computed on the server so every number and the orders behind it agree.
import type { Engine } from './engine'
import type { OrderRow } from './store'
import { describe, money } from './words'

export type Row = {
  id: string
  created: number
  customer: string
  item: string
  amount: number
  status: string
  kind: string
  label: string
  waited: number
  fixes: string[]
  attention: string | null
  final: number | null
  refunded: number
  card: string
  knowBy: number | null
  tries: number
}

export type Snapshot = { t: number; doubt: number; waiting: number; working: number; placed: number; paid: number; failed: number }

const BUCKET_MS = 5_000
const CALL_SPAN_MS = 10 * 60_000

export class Desk {
  snaps: Snapshot[] = []
  private lastRows: { at: number; rows: Row[] } | null = null
  private saveSnap: ReturnType<Engine['store']['db']['prepare']>
  constructor(public e: Engine) {
    const db = e.store.db
    db.exec('CREATE TABLE IF NOT EXISTS snaps (t INTEGER PRIMARY KEY, doubt INTEGER, waiting INTEGER, working INTEGER, placed INTEGER, paid INTEGER, failed INTEGER)')
    this.saveSnap = db.prepare('INSERT OR REPLACE INTO snaps (t, doubt, waiting, working, placed, paid, failed) VALUES (?, ?, ?, ?, ?, ?, ?)')
    // The history survives restarts, so the chart doesn't start over each time the service does.
    this.snaps = db.prepare('SELECT * FROM snaps WHERE t > ? ORDER BY t').all(Date.now() - 65 * 60_000) as Snapshot[]
    db.prepare('DELETE FROM snaps WHERE t < ?').run(Date.now() - 3 * 3600_000)
    const iv = setInterval(() => {
      try {
        this.snap()
      } catch {
        clearInterval(iv)
      }
    }, 1_000)
  }

  private done = new Map<string, ReturnType<typeof describe>>()
  row(o: OrderRow): Row {
    // Settled and failed orders never change again; work their words out once.
    const final = o.phase === 'settled' || o.phase === 'failed'
    let s = final ? this.done.get(o.id) : undefined
    if (!s) {
      s = describe(this.e, o)
      if (final) this.done.set(o.id, s)
    }
    const tries = o.status === 'working' ? (this.e.lastAttempt(o.id)?.n ?? 0) : 0
    return {
      id: o.id,
      created: o.created_at,
      customer: o.customer,
      item: o.item,
      amount: o.amount,
      status: o.status,
      kind: s.kind,
      label: s.label,
      waited: (o.final_at ?? Date.now()) - o.created_at,
      fixes: o.fixes ? o.fixes.split(',') : [],
      attention: o.attention,
      final: o.final_at,
      refunded: o.refunded_cents,
      card: o.card.replace(/\D/g, '').slice(-4),
      knowBy: s.knowBy,
      tries,
    }
  }

  rows(): Row[] {
    if (this.lastRows && Date.now() - this.lastRows.at < 400) return this.lastRows.rows
    const rows = this.e.orders().map((o) => this.row(o))
    this.lastRows = { at: Date.now(), rows }
    return rows
  }

  private snap() {
    const rows = this.rows()
    const t = Date.now()
    const open = rows.filter((r) => r.status === 'working')
    const prev = this.snaps[this.snaps.length - 1]
    const total = { placed: rows.length, paid: rows.filter((r) => r.status === 'paid').length, failed: rows.filter((r) => r.status === 'failed').length }
    this.snaps.push({
      t,
      doubt: open.filter((r) => r.kind === 'doubt').reduce((s, r) => s + r.amount, 0),
      waiting: open.filter((r) => r.kind !== 'doubt').length,
      working: open.length,
      placed: total.placed,
      paid: total.paid,
      failed: total.failed,
    })
    void prev
    const last = this.snaps[this.snaps.length - 1]!
    try {
      this.saveSnap.run(last.t, last.doubt, last.waiting, last.working, last.placed, last.paid, last.failed)
    } catch {
      /* the store may be closing */
    }
    if (this.snaps.length > 4000) this.snaps.splice(0, 300)
  }

  filter(f: string): Row[] {
    const rows = this.rows()
    const win = /^window:(\d+):(\d+)$/.exec(f)
    if (win) {
      const [a, b] = [Number(win[1]), Number(win[2])]
      const ids = new Set(this.e.calls.filter((c) => c.at >= a && c.at < b && c.order).map((c) => c.order))
      return rows.filter((r) => ids.has(r.id))
    }
    const cm = /^calls:(\w+)$/.exec(f)
    if (cm) {
      const since = Date.now() - 60_000
      const ids = new Set(this.e.calls.filter((c) => c.at > since && c.order && (cm[1] === 'bad' ? c.result !== 'ok' && c.result !== 'declined' : c.result === cm[1])).map((c) => c.order))
      return rows.filter((r) => ids.has(r.id))
    }
    const by: Record<string, (r: Row) => boolean> = {
      all: () => true,
      working: (r) => r.status === 'working',
      doubt: (r) => r.status === 'working' && r.kind === 'doubt',
      waiting: (r) => r.status === 'working' && r.kind !== 'doubt',
      paid: (r) => r.status === 'paid',
      failed: (r) => r.status === 'failed',
      fixed: (r) => r.status !== 'working' && r.fixes.some((x) => x !== 'retried'),
      double: (r) => r.fixes.includes('double'),
      'false-decline': (r) => r.fixes.includes('false-decline'),
      silent: (r) => r.fixes.includes('silent') || r.fixes.includes('error-paid'),
      retried: (r) => r.fixes.includes('retried'),
      restart: (r) => r.fixes.includes('restart'),
      attention: (r) => !!r.attention,
      'refund-pending': (r) => r.label === 'Paid · refund on its way',
      slow: (r) => r.status === 'working' && r.waited > 60_000,
    }
    const fn = by[f] ?? by.all!
    return rows.filter(fn)
  }

  summary(spanMs = CALL_SPAN_MS, bucketMs = BUCKET_MS) {
    const BUCKET_MS = Math.max(500, bucketMs)
    const CALL_SPAN_MS = Math.min(60 * 60_000, Math.max(30_000, spanMs))
    const e = this.e
    const now = Date.now()
    const rows = this.rows()
    const open = rows.filter((r) => r.status === 'working')
    const doubt = open.filter((r) => r.kind === 'doubt')
    const waiting = open
    const paid = rows.filter((r) => r.status === 'paid')
    const failed = rows.filter((r) => r.status === 'failed')
    const has = (t: string) => rows.filter((r) => r.fixes.includes(t))
    const sum = (rs: Row[]) => rs.reduce((s, r) => s + r.amount, 0)

    // Tollgate, in five-second buckets.
    const start = Math.floor((now - CALL_SPAN_MS) / BUCKET_MS) * BUCKET_MS
    const n = Math.ceil((now - start) / BUCKET_MS)
    const buckets = Array.from({ length: n }, (_, i) => ({ t: start + i * BUCKET_MS, ok: 0, declined: 0, busy: 0, error: 0, silent: 0, down: 0, ms: 0 }))
    const recent = e.calls.filter((c) => c.at >= start)
    for (const c of recent) {
      const b = buckets[Math.floor((c.at - start) / BUCKET_MS)]
      if (!b) continue
      b[c.result]++
    }
    const last60 = e.calls.filter((c) => c.at > now - 60_000)
    const answered = last60.filter((c) => c.result !== 'silent' && c.result !== 'down')
    const msSorted = answered.map((c) => c.ms).sort((a, b) => a - b)
    const p50 = msSorted.length ? msSorted[Math.floor(msSorted.length / 2)]! : null
    const p95 = msSorted.length ? msSorted[Math.floor(msSorted.length * 0.95)]! : null
    const tally = (k: string) => last60.filter((c) => c.result === k).length
    const outage = e.health === 'down' ? e.outages[e.outages.length - 1] : null
    const lastCall = e.calls[e.calls.length - 1]

    const oldest = (rs: Row[]) => rs.reduce((m, r) => Math.max(m, now - r.created), 0)
    const refundPending = rows.filter((r) => r.label === 'Paid · refund on its way')
    const doubles = has('double')
    const attention = rows.filter((r) => r.attention)
    // Stuck: not settled although Tollgate has been answering for two minutes since the order came in.
    const lastUp = e.outages.length ? (e.outages[e.outages.length - 1]!.to ?? now) : 0
    const slow = e.health === 'down' ? [] : open.filter((r) => now - Math.max(r.created, lastUp) > 120_000)

    return {
      now,
      health: {
        state: e.health,
        since: e.healthSince,
        outageFrom: outage?.from ?? null,
        outages: e.outages.filter((o) => (o.to ?? now) > now - 6 * 3600_000),
        last60: { calls: last60.length, ok: tally('ok'), declined: tally('declined'), busy: tally('busy'), error: tally('error'), silent: tally('silent'), down: tally('down'), p50, p95 },
        lastCallAt: lastCall?.at ?? null,
        lastGoodAt: [...e.calls].reverse().find((c) => c.result !== 'silent' && c.result !== 'down')?.at ?? null,
        parked: e.parkedCount,
      },
      buckets,
      bucketMs: BUCKET_MS,
      counts: {
        total: rows.length,
        paid: paid.length,
        failed: failed.length,
        working: open.length,
        doubt: doubt.length,
        waitingNoRisk: open.length - doubt.length,
      },
      waiting: {
        count: waiting.length,
        oldestMs: oldest(waiting),
        cents: sum(waiting),
        over30s: waiting.filter((r) => now - r.created > 30_000).length,
        over2m: waiting.filter((r) => now - r.created > 120_000).length,
        ages: waiting.map((r) => now - r.created),
      },
      doubt: { count: doubt.length, cents: sum(doubt), oldestMs: oldest(doubt) },
      money: {
        paidCents: sum(paid),
        refundedCents: rows.reduce((s, r) => s + r.refunded, 0),
        refundPendingCents: refundPending.reduce((s, r) => s + r.amount, 0),
        refundPending: refundPending.length,
      },
      putRight: {
        doubles: doubles.length,
        doublesCents: doubles.reduce((s, r) => s + r.refunded, 0),
        falseDeclines: has('false-decline').length,
        falseDeclinesCents: sum(has('false-decline')),
        silent: rows.filter((r) => r.fixes.includes('silent') || r.fixes.includes('error-paid')).length,
        silentCents: sum(rows.filter((r) => r.fixes.includes('silent') || r.fixes.includes('error-paid'))),
        retried: has('retried').length,
        restart: has('restart').length,
        total: rows.filter((r) => r.status !== 'working' && r.fixes.some((x) => x !== 'retried')).length,
      },
      attention: { count: attention.length + slow.length, items: [...attention.map((r) => ({ id: r.id, why: r.attention as string })), ...slow.map((r) => ({ id: r.id, why: `Not settled after ${Math.round((now - r.created) / 60_000)} min, though Tollgate has been answering for 2 min. Look at its story.` }))].slice(0, 50) },
      snaps: this.snaps.filter((s) => s.t > now - Math.max(CALL_SPAN_MS, 60_000) - 2_000),
      span: CALL_SPAN_MS,
      engine: { startedAt: e.startedAt, restarts: e.restarts, events: e.events, wrongEvents: e.wrongEvents, unknownEvents: e.unknownEvents, lastEvent: e.lastEvent },
      words: { doubt: money(sum(doubt)) },
    }
  }

  detail(id: string) {
    const e = this.e
    const o = e.order(id)
    if (!o) return null
    const s = describe(e, o)
    return {
      order: { ...this.row(o), key: o.key, keptCharge: o.kept_charge, message: s.message },
      attempts: e.attempts(id),
      charges: e.chargesOf(id),
      log: e.logOf(id),
      story: story(e, o),
    }
  }
}

/** A few sentences someone can read out on the phone. */
function story(e: Engine, o: OrderRow): string {
  const log = e.logOf(o.id)
  const atts = e.attempts(o.id)
  const charges = e.chargesOf(o.id)
  const extra = charges.filter((c) => c.id !== o.kept_charge && !c.kept)
  const parts: string[] = []
  parts.push(`${o.customer || 'The customer'} ordered “${o.item}” for ${money(o.amount)}.`)
  const clean = atts.filter((a) => a.outcome && ['busy', 'down', 'unreachable'].includes(a.outcome)).length
  const unclear = atts.filter((a) => a.outcome && ['silent', 'error', 'broken', 'lost', 'odd'].includes(a.outcome)).length
  if (atts.length > 1) parts.push(`We asked Tollgate for the money ${atts.length} times; we only ever asked again once we were sure the request before had taken nothing.`)
  if (clean) parts.push(`${clean === 1 ? 'Once' : `${clean} times`} Tollgate said it was ${atts.some((a) => a.outcome === 'busy') ? 'busy or down' : 'down'}, which means nothing was taken.`)
  if (unclear) parts.push(`${unclear === 1 ? 'Once' : `${unclear} times`} it gave no clear answer, so we read its books and waited until they were final before deciding anything.`)
  if (o.fixes.includes('false-decline')) parts.push(`Tollgate said the card was declined, but its books showed it had taken the money, so the order is paid.`)
  if (o.fixes.includes('silent') || o.fixes.includes('error-paid')) parts.push(`The money had in fact gone through even though Tollgate didn't say so at the time.`)
  if (o.status === 'paid') {
    if (extra.length) {
      const back = extra.filter((c) => c.status === 'refunded')
      parts.push(`Tollgate took the money ${extra.length + 1 === 2 ? "twice" : `${extra.length + 1} times`}. We kept one charge (${o.kept_charge}) and ${back.length === extra.length ? 'refunded' : 'are refunding'} ${extra.map((c) => c.id).join(', ')} (${money(extra.reduce((s, c) => s + c.amount, 0))}).`)
    }
    parts.push(`Paid ${o.final_at ? `${Math.max(0, Math.round((o.final_at - o.created_at) / 1000))} s after ordering` : ''}: the customer was charged ${money(o.amount)} once${extra.length ? ' in the end' : ''}.`)
  } else if (o.status === 'failed') {
    parts.push(`The card was really refused: Tollgate's books show no charge, so nothing was taken.`)
  } else {
    parts.push(`Not settled yet. ${e.health === 'down' ? 'Tollgate is down right now; when it is back we read its books before asking for anything, so nothing is taken twice.' : 'We are making sure of the payment before saying it is done.'}`)
  }
  if (log.some((l) => l.kind === 'restart')) parts.push(`Our service restarted in the middle of this order; it picked up where it left off.`)
  return parts.join(' ')
}
