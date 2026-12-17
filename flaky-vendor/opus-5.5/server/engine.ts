// The order desk: takes orders, gets them paid exactly once, and writes down everything it does.
//
// The rule everything hangs on: a new charge request is only ever sent for an order when Tollgate's
// books, read at least SAFE_MS after the previous request was sent, show no charge for it. Tollgate
// never takes money later than 6 s after a request and its books are never more than 2 s behind,
// so such a reading is final: nothing is there and nothing can still arrive.
import { Store, type AttemptRow, type ChargeRow, type OrderRow, type Status } from './store'
import { Tollgate, type Charge } from './tollgate'
import { describe, money } from './words'

export const SAFE_MS = 9_000
/** After a restart we can't be sure exactly when an unanswered request left; allow for it. */
const LOST_EXTRA_MS = 3_000
/** When a reading of the books for this attempt is final. */
export function finalAt(a: { sent_at: number; outcome: string | null }) {
  return a.sent_at + SAFE_MS + (a.outcome === 'lost' ? LOST_EXTRA_MS : 0)
}
const EARLY_LOOK_MS = 1_800
const SETTLE_FIRST_MS = 2_500
const CALL_WINDOW_MS = 65 * 60_000

export type Health = 'up' | 'shaky' | 'down'
export type CallResult = 'ok' | 'declined' | 'busy' | 'error' | 'silent' | 'down'
export type Call = { at: number; kind: 'charge' | 'look' | 'refund' | 'probe'; order: string; result: CallResult; ms: number; code: number }

export type OrderInput = { key: string; customer: string; item: string; card: string; amountCents: number }

const CLEAN = new Set(['busy', 'down', 'unreachable'])

function newId(): string {
  const a = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let s = ''
  const r = crypto.getRandomValues(new Uint8Array(7))
  for (const b of r) s += a[b % a.length]
  return `PW-${s}`
}

export class Engine {
  readonly gate: Tollgate
  private timers = new Map<string, ReturnType<typeof setTimeout>>()
  private running = new Set<string>()
  private again = new Set<string>()
  /** Orders waiting for Tollgate to come back. */
  private parked = new Set<string>()
  /** Attempts in flight in this process (the rest, after a restart, are "lost"). */
  private inflight = new Set<string>()
  private probing = false
  private stopped = false
  calls: Call[] = []
  health: Health = 'up'
  healthSince = Date.now()
  private failStreak = 0
  private hardDown = 0
  private lastBadSent = 0
  private lastGood = 0
  lastEvent = 0
  events = 0
  wrongEvents = 0
  unknownEvents = 0
  startedAt = Date.now()
  restarts = 0
  /** Down/up history for the status page. */
  outages: { from: number; to: number | null }[] = []
  onChange: (() => void) | null = null

  private q: Record<string, ReturnType<Store['db']['prepare']>>

  constructor(public store: Store, vendor: string) {
    this.gate = new Tollgate(vendor.replace(/\/$/, ''))
    const db = store.db
    this.q = {
      byId: db.prepare('SELECT * FROM orders WHERE id = ?'),
      byKey: db.prepare('SELECT * FROM orders WHERE key = ?'),
      insert: db.prepare('INSERT INTO orders (id, key, customer, item, card, amount, created_at, status, phase, message, fixes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
      setPhase: db.prepare('UPDATE orders SET phase = ?, updated_at = ? WHERE id = ?'),
      setPaid: db.prepare("UPDATE orders SET status = 'paid', phase = 'settling', kept_charge = ?, final_at = ?, updated_at = ? WHERE id = ? AND status = 'working'"),
      setFailed: db.prepare("UPDATE orders SET status = 'failed', phase = 'failed', final_at = ?, updated_at = ? WHERE id = ? AND status = 'working'"),
      setKept: db.prepare('UPDATE orders SET kept_charge = ? WHERE id = ?'),
      setFixes: db.prepare('UPDATE orders SET fixes = ? WHERE id = ?'),
      setAttention: db.prepare('UPDATE orders SET attention = ?, updated_at = ? WHERE id = ?'),
      setRefunded: db.prepare('UPDATE orders SET refunded_cents = ? WHERE id = ?'),
      open: db.prepare("SELECT id FROM orders WHERE phase NOT IN ('settled', 'failed') ORDER BY created_at"),
      all: db.prepare('SELECT * FROM orders ORDER BY created_at'),
      attempts: db.prepare('SELECT * FROM attempts WHERE order_id = ? ORDER BY n'),
      lastAttempt: db.prepare('SELECT * FROM attempts WHERE order_id = ? ORDER BY n DESC LIMIT 1'),
      addAttempt: db.prepare('INSERT INTO attempts (order_id, n, sent_at) VALUES (?, ?, ?)'),
      setSent: db.prepare('UPDATE attempts SET sent_at = ? WHERE order_id = ? AND n = ?'),
      answer: db.prepare('UPDATE attempts SET outcome = ?, answered_at = ?, charge_id = ? WHERE order_id = ? AND n = ?'),
      lostAttempts: db.prepare("UPDATE attempts SET outcome = 'lost' WHERE outcome IS NULL"),
      charges: db.prepare('SELECT * FROM charges WHERE order_id = ? ORDER BY seen_at, id'),
      charge: db.prepare('SELECT * FROM charges WHERE id = ?'),
      addCharge: db.prepare('INSERT OR IGNORE INTO charges (id, order_id, amount, status, seen_at) VALUES (?, ?, ?, ?, ?)'),
      chargeStatus: db.prepare('UPDATE charges SET status = ?, refunded_at = COALESCE(refunded_at, ?) WHERE id = ?'),
      refundSent: db.prepare('UPDATE charges SET refund_sent_at = ? WHERE id = ?'),
      keep: db.prepare('UPDATE charges SET kept = 1 WHERE id = ?'),
      log: db.prepare('INSERT INTO log (order_id, at, kind, text) VALUES (?, ?, ?, ?)'),
      logs: db.prepare('SELECT * FROM log WHERE order_id = ? ORDER BY seq'),
      addCall: db.prepare('INSERT INTO calls (at, kind, order_id, result, ms) VALUES (?, ?, ?, ?, ?)'),
      recentCalls: db.prepare('SELECT * FROM calls WHERE at > ? ORDER BY seq'),
      pruneCalls: db.prepare('DELETE FROM calls WHERE at < ?'),
      getMeta: db.prepare('SELECT v FROM meta WHERE k = ?'),
      setMeta: db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v'),
    }
  }

  // ---------- reading ----------
  order(id: string): OrderRow | null {
    return (this.q.byId.get(id) as OrderRow | null) ?? null
  }
  orders(): OrderRow[] {
    return this.q.all.all() as OrderRow[]
  }
  attempts(id: string): AttemptRow[] {
    return this.q.attempts.all(id) as AttemptRow[]
  }
  lastAttempt(id: string): AttemptRow | null {
    return (this.q.lastAttempt.get(id) as AttemptRow | null) ?? null
  }
  chargesOf(id: string): ChargeRow[] {
    return this.q.charges.all(id) as ChargeRow[]
  }
  logOf(id: string) {
    return this.q.logs.all(id) as { seq: number; order_id: string; at: number; kind: string; text: string }[]
  }
  /** The public view of an order. */
  private said = new Map<string, string>()
  view(o: OrderRow) {
    // A settled or failed order's words never change again, so they are worked out once.
    const done = o.phase === 'settled' || o.phase === 'failed'
    let message = done ? this.said.get(o.id) : undefined
    if (message === undefined) {
      message = describe(this, o).message
      if (done) this.said.set(o.id, message)
    }
    return { id: o.id, key: o.key, status: o.status as Status, message }
  }

  // ---------- writing ----------
  private note(id: string, kind: string, text: string) {
    this.q.log.run(id, Date.now(), kind, text)
    this.store.wrote()
  }
  private phase(id: string, phase: string) {
    this.q.setPhase.run(phase, Date.now(), id)
    this.store.wrote()
  }
  private fix(o: OrderRow, tag: string) {
    const now = this.order(o.id)
    const tags = new Set((now?.fixes ?? '').split(',').filter(Boolean))
    if (tags.has(tag)) return
    tags.add(tag)
    this.q.setFixes.run([...tags].join(','), o.id)
    this.store.wrote()
  }
  private attention(id: string, why: string | null) {
    this.q.setAttention.run(why, Date.now(), id)
    this.store.wrote()
    if (why) this.note(id, 'attention', `Needs a person: ${why}`)
  }

  // ---------- life ----------
  start() {
    const lost = this.q.lostAttempts.run()
    const since = Date.now() - CALL_WINDOW_MS
    this.calls = (this.q.recentCalls.all(since) as { at: number; kind: string; order_id: string; result: string; ms: number }[]).map((c) => ({
      at: c.at,
      kind: c.kind as Call['kind'],
      order: c.order_id,
      result: c.result as CallResult,
      ms: c.ms,
      code: 0,
    }))
    const prev = Number((this.q.getMeta.get('starts') as { v: string } | null)?.v ?? 0)
    this.restarts = prev
    this.q.setMeta.run('starts', String(prev + 1))
    const out = (this.q.getMeta.get('outages') as { v: string } | null)?.v
    if (out) {
      try {
        this.outages = JSON.parse(out) as { from: number; to: number | null }[]
        const last = this.outages[this.outages.length - 1]
        if (last && last.to === null) {
          // We were stopped during an outage. Assume it goes on until a probe says otherwise.
          this.health = 'down'
          this.healthSince = last.from
          setTimeout(() => void this.probe(), 0)
        }
      } catch {
        this.outages = []
      }
    }
    const open = this.q.open.all() as { id: string }[]
    for (const { id } of open) {
      if (lost.changes > 0) {
        const a = this.lastAttempt(id)
        if (a?.outcome === 'lost' && a.answered_at === null) {
          this.q.answer.run('lost', Date.now(), null, id, a.n)
          this.note(id, 'restart', `We were restarted while waiting for Tollgate's answer to try ${a.n}, so we don't know what it said. We'll read its books before doing anything else.`)
        }
      }
      this.schedule(id, 0)
    }
    this.store.wrote()
    setInterval(() => this.q.pruneCalls.run(Date.now() - CALL_WINDOW_MS), 60_000).unref?.()
    // Fallback heartbeat: nothing open is ever forgotten, even if a timer was lost.
    const beat = setInterval(() => {
      if (this.stopped) return clearInterval(beat)
      for (const { id } of this.q.open.all() as { id: string }[]) if (!this.timers.has(id) && !this.running.has(id) && !this.parked.has(id)) this.schedule(id, 0)
    }, 5_000)
  }

  stop() {
    this.stopped = true
    for (const t of this.timers.values()) clearTimeout(t)
    this.timers.clear()
  }

  async create(input: OrderInput): Promise<{ order: OrderRow; created: boolean }> {
    const had = this.q.byKey.get(input.key) as OrderRow | null
    if (had) {
      await this.store.durable()
      return { order: had, created: false }
    }
    let id = newId()
    while (this.order(id)) id = newId()
    const now = Date.now()
    this.q.insert.run(id, input.key, input.customer, input.item, input.card, input.amountCents, now, 'working', 'new', '', '', now)
    this.note(id, 'order', `Order placed by ${input.customer || 'a customer'}: ${input.item}, ${money(input.amountCents)}, card ending ${input.card.replace(/\D/g, '').slice(-4) || '????'}.`)
    await this.store.durable()
    const order = this.order(id) as OrderRow
    this.schedule(id, 0)
    this.changed()
    return { order, created: true }
  }

  private changed() {
    this.onChange?.()
  }

  // ---------- scheduling ----------
  schedule(id: string, delayMs: number) {
    if (this.stopped) return
    const t = this.timers.get(id)
    if (t) clearTimeout(t)
    this.timers.set(
      id,
      setTimeout(() => {
        this.timers.delete(id)
        void this.step(id)
      }, Math.max(0, delayMs)),
    )
  }
  private scheduleAt(id: string, at: number) {
    this.schedule(id, at - Date.now())
  }
  private park(id: string) {
    if (!this.parked.has(id)) this.note(id, 'wait', `Tollgate is down, so we are not asking it anything for this order until it answers again. We check on it every second.`)
    this.parked.add(id)
    void this.probe()
  }
  private wakeParked() {
    const ids = [...this.parked]
    this.parked.clear()
    const order = ids.map((id) => this.order(id)).filter(Boolean) as OrderRow[]
    order.sort((a, b) => a.created_at - b.created_at)
    order.forEach((o, i) => this.schedule(o.id, Math.floor(i / 40) * 50))
  }

  async step(id: string) {
    if (this.stopped) return
    if (this.running.has(id)) {
      this.again.add(id)
      return
    }
    this.running.add(id)
    try {
      await this.advance(id)
    } catch (e) {
      console.error('step failed', id, e)
      this.schedule(id, 2_000)
    } finally {
      this.running.delete(id)
      if (this.again.delete(id)) this.schedule(id, 0)
      this.changed()
    }
  }

  private async advance(id: string) {
    const o = this.order(id)
    if (!o || o.phase === 'settled' || o.phase === 'failed') return
    if (this.inflight.has(id)) return
    if (o.status === 'paid') return this.settle(o)
    const a = this.lastAttempt(id)
    if (!a) return this.charge(o, 1)
    if (a.outcome === null) {
      // Not in flight here, so it was in flight when we were stopped.
      this.q.answer.run('lost', Date.now(), null, id, a.n)
      this.store.wrote()
      return this.check(o, { ...a, outcome: 'lost' })
    }
    if (a.outcome === 'paid') {
      // Tollgate said 201 but we stopped before the order was marked paid. The money is there.
      if (a.charge_id) {
        this.note(id, 'decide', `Tollgate had answered try ${a.n} with paid (${a.charge_id}) just before a restart. The order is paid.`)
        await this.paid(o, a.charge_id, null)
        return this.scheduleAt(id, Math.max(Date.now() + 500, (a.answered_at ?? a.sent_at) + SETTLE_FIRST_MS))
      }
      return this.check(o, { ...a, outcome: 'lost' })
    }
    // Only an answer that certainly took nothing allows asking again straight away. Anything else
    // (including outcomes we don't know) goes through the books first.
    if (!CLEAN.has(a.outcome)) return this.check(o, a)
    // busy, down, unreachable: nothing was taken, ask again.
    const wait = a.outcome === 'busy' ? 400 + Math.random() * 800 : 1_000
    if (Date.now() < (a.answered_at ?? a.sent_at) + wait) return this.scheduleAt(id, (a.answered_at ?? a.sent_at) + wait)
    return this.charge(o, a.n + 1)
  }

  // ---------- the three things we do ----------
  private async charge(o: OrderRow, n: number) {
    if (this.health === 'down') return this.park(o.id)
    await this.gate.charges.run(async () => {
      if (this.stopped) return
      // Tollgate may have gone down while this order waited its turn.
      if (this.health === 'down') return this.park(o.id)
      const sentAt = Date.now()
      this.inflight.add(o.id)
      try {
        // Write it down before asking: if we die mid-request we will know to look before asking again.
        this.q.addAttempt.run(o.id, n, sentAt)
        this.phase(o.id, 'charging')
        this.note(o.id, 'ask', `${n === 1 ? 'Asked' : 'Asked again'}: we sent Tollgate a charge for ${money(o.amount)} (try ${n}, reference ${o.id}).`)
        await this.store.durable()
        if (this.stopped) return
        // The clock starts when the request really leaves, not when we wrote it down.
        const leaving = Date.now()
        if (leaving > sentAt) {
          this.q.setSent.run(leaving, o.id, n)
          this.store.wrote()
        }
        const ans = await this.gate.charge(o.id, o.card, o.amount)
        const now = Date.now()
        this.record('charge', o.id, ans.result === 'paid' ? 'ok' : ans.result === 'declined' ? 'declined' : ans.result === 'busy' ? 'busy' : ans.result === 'error' || ans.result === 'odd' ? 'error' : ans.result === 'silent' ? 'silent' : 'down', ans.ms, ans.code)
        if (this.stopped) return
        const outcome = ans.result === 'unreachable' ? 'unreachable' : ans.result
        const secs = (ans.ms / 1000).toFixed(1)
        if (ans.result === 'paid') {
          // The answer and the paid status are written together: a crash can't leave one without the other.
          const charge = ans.charge
          this.store.db.transaction(() => {
            this.q.answer.run(outcome, now, charge.id, o.id, n)
            this.q.addCharge.run(charge.id, o.id, charge.amountCents, 'paid', now)
            this.q.setPaid.run(charge.id, now, now, o.id)
            this.q.keep.run(charge.id)
            this.q.log.run(o.id, now, 'answer', `Tollgate answered in ${secs} s: paid, charge ${charge.id}.`)
          })()
          this.store.wrote()
          await this.store.durable()
          this.scheduleAt(o.id, now + SETTLE_FIRST_MS)
          return
        }
        this.q.answer.run(outcome, now, null, o.id, n)
        this.store.wrote()
        switch (ans.result) {
          case 'declined':
            this.phase(o.id, 'checking')
            this.note(o.id, 'answer', `Tollgate answered in ${secs} s: declined. That is usually right but not always, so we will read its books before telling the customer.`)
            this.scheduleAt(o.id, now + EARLY_LOOK_MS)
            return
          case 'busy':
            this.phase(o.id, 'waiting')
            this.note(o.id, 'answer', `Tollgate answered in ${secs} s: too busy (429). Nothing was taken; we'll ask again in a moment.`)
            this.schedule(o.id, 400 + Math.random() * 800)
            return
          case 'down':
          case 'unreachable':
            this.phase(o.id, 'waiting')
            this.note(o.id, 'answer', ans.result === 'down' ? `Tollgate answered: unavailable (503). It is down, and nothing was taken. We'll ask again when it's back.` : `Tollgate could not be reached at all. Nothing was sent, so nothing was taken.`)
            this.schedule(o.id, 1_000)
            return
          default: {
            this.phase(o.id, 'checking')
            const what =
              ans.result === 'silent'
                ? `no answer after ${secs} s, so we stopped waiting`
                : ans.result === 'error'
                  ? `an error (${ans.code}) after ${secs} s, which can happen even when the money was taken`
                  : ans.result === 'broken'
                    ? `the connection broke after ${secs} s`
                    : `an answer we don't understand (${ans.code})`
            this.note(o.id, 'answer', `Tollgate gave ${what}. We don't know if money was taken, so we won't ask again until its books say nothing is there.`)
            this.scheduleAt(o.id, now + EARLY_LOOK_MS)
          }
        }
      } finally {
        this.inflight.delete(o.id)
      }
    })
  }

  /** Read Tollgate's books for an order whose last request had an unclear answer. */
  private async check(o: OrderRow, a: AttemptRow) {
    if (this.health === 'down') return this.park(o.id)
    if (o.phase !== 'checking') this.phase(o.id, 'checking')
    const issued = Date.now()
    const final = issued >= finalAt(a)
    const look = await this.gate.looks.run(() => this.gate.look(o.id))
    this.record('look', o.id, look.ok ? 'ok' : (look.result as CallResult) === 'down' || look.result === 'unreachable' || look.result === 'broken' ? 'down' : look.result === 'silent' ? 'silent' : 'error', look.ms, look.code)
    if (this.stopped) return
    if (!look.ok) {
      this.note(o.id, 'look', `Tried to read Tollgate's books: ${look.result === 'silent' ? 'no answer' : look.result === 'down' ? 'it is down' : `error ${look.code}`}. Trying again shortly.`)
      return this.schedule(o.id, (this.health as string) === 'down' ? 1_000 : 1_200)
    }
    for (const c of look.charges) this.seen(o.id, c)
    const paid = look.charges.filter((c) => c.status === 'paid')
    if (paid.length > 0) {
      const tag = a.outcome === 'declined' ? 'false-decline' : a.outcome === 'silent' ? 'silent' : a.outcome === 'error' ? 'error-paid' : a.outcome === 'lost' ? 'restart' : 'unclear'
      const told: Record<string, string> = {
        'false-decline': 'Tollgate said declined, but it had taken the money.',
        silent: 'Tollgate never answered, but it had taken the money.',
        'error-paid': 'Tollgate said there was an error, but it had taken the money.',
        restart: 'The charge we sent before the restart went through.',
        unclear: 'The money was taken.',
      }
      this.note(o.id, 'books', `Read Tollgate's books: ${paid.map((c) => `${c.id} paid ${money(c.amountCents)}`).join(', ')}. ${told[tag]} The order is paid.`)
      await this.paid(o, paid[0]!.id, tag)
      return this.scheduleAt(o.id, Math.max(Date.now() + 500, finalAt(a)))
    }
    if (look.charges.length > 0) {
      // Only refunded charges: money went back already. Unexpected for an unpaid order; a person should look.
      this.attention(o.id, `Tollgate shows only refunded charges (${look.charges.map((c) => c.id).join(', ')}) for an order we never marked paid.`)
    }
    if (!final) {
      this.note(o.id, 'books', `Read Tollgate's books: nothing yet. Not final for another ${Math.max(0.1, (finalAt(a) - issued) / 1000).toFixed(1)} s: a charge can still appear until ${(finalAt(a) - a.sent_at) / 1000} s after we asked.`)
      return this.scheduleAt(o.id, Math.min(Date.now() + 2_200, finalAt(a) + 50))
    }
    if (a.outcome === 'declined') {
      this.q.setFailed.run(Date.now(), Date.now(), o.id)
      this.note(o.id, 'decide', `Read Tollgate's books ${((issued - a.sent_at) / 1000).toFixed(1)} s after asking: no charge, and none can still arrive. The card was really refused. Nothing was taken; the order is closed as declined.`)
      await this.store.durable()
      return
    }
    this.fix(o, 'retried')
    this.note(o.id, 'decide', `Read Tollgate's books ${((issued - a.sent_at) / 1000).toFixed(1)} s after asking: no charge, and none can still arrive. Safe to ask again.`)
    this.phase(o.id, 'waiting')
    await this.store.durable()
    return this.charge(this.order(o.id) as OrderRow, a.n + 1)
  }

  /** After an order is paid: find any extra charges for it and give them back. */
  private async settle(o: OrderRow) {
    if (this.health === 'down') return this.park(o.id)
    const a = this.lastAttempt(o.id)
    const settleAt = a ? finalAt(a) : o.created_at + SAFE_MS
    const issued = Date.now()
    const look = await this.gate.looks.run(() => this.gate.look(o.id))
    this.record('look', o.id, look.ok ? 'ok' : look.result === 'down' || look.result === 'unreachable' || look.result === 'broken' ? 'down' : look.result === 'silent' ? 'silent' : 'error', look.ms, look.code)
    if (this.stopped) return
    if (!look.ok) return this.schedule(o.id, 1_200)
    for (const c of look.charges) this.seen(o.id, c)
    let kept = o.kept_charge
    const paid = look.charges.filter((c) => c.status === 'paid')
    if (!kept && paid[0]) {
      kept = paid[0].id
      this.q.setKept.run(kept, o.id)
      this.q.keep.run(kept)
      this.store.wrote()
    }
    const keptNow = look.charges.find((c) => c.id === kept)
    if (keptNow && keptNow.status === 'refunded' && issued >= settleAt) {
      if (!o.attention) this.attention(o.id, `The charge we kept (${kept}) shows as refunded at Tollgate. Somebody outside this desk refunded it.`)
    }
    const extras = paid.filter((c) => c.id !== kept)
    if (extras.length > 0) {
      this.fix(o, 'double')
      for (const c of extras) {
        const mine = this.q.charge.get(c.id) as ChargeRow | null
        if (!mine?.refund_sent_at) this.note(o.id, 'books', `Read Tollgate's books: an extra charge ${c.id} for ${money(c.amountCents)}. Tollgate took the money twice. Giving it back.`)
        this.q.refundSent.run(Date.now(), c.id)
        this.store.wrote()
        const r = await this.gate.refunds.run(() => this.gate.refund(c.id))
        this.record('refund', o.id, r.result === 'refunded' ? 'ok' : r.result === 'silent' ? 'silent' : r.result === 'down' || r.result === 'unreachable' || r.result === 'broken' ? 'down' : 'error', r.ms, r.code)
        if (r.result === 'refunded') {
          this.q.chargeStatus.run('refunded', Date.now(), c.id)
          this.note(o.id, 'refund', `Refund of ${c.id}: Tollgate says refunded.`)
        } else {
          this.note(o.id, 'refund', `Refund of ${c.id}: ${r.result === 'silent' ? 'no answer' : r.result === 'error' ? `error ${r.code}` : r.result}. Refunding twice is safe, so we'll check and ask again.`)
        }
        this.store.wrote()
      }
      this.updateRefunded(o.id)
      await this.store.durable()
      const since = this.chargesOf(o.id).filter((c) => c.status !== 'refunded' && !c.kept).length
      if (since > 0) {
        const tries = this.logOf(o.id).filter((l) => l.kind === 'refund').length
        if (tries >= 12 && !o.attention) this.attention(o.id, `An extra charge still isn't refunded after ${tries} tries.`)
      }
      return this.schedule(o.id, 2_300)
    }
    this.updateRefunded(o.id)
    if (issued < settleAt) return this.scheduleAt(o.id, settleAt + 50)
    const back = this.chargesOf(o.id).filter((c) => c.status === 'refunded' && c.id !== kept)
    this.phase(o.id, 'settled')
    this.note(o.id, 'decide', back.length ? `Settled: one charge kept (${kept}), ${back.map((c) => c.id).join(', ')} refunded. Nothing more can arrive.` : `Settled: exactly one charge (${kept}). Nothing more can arrive.`)
    await this.store.durable()
  }

  private updateRefunded(id: string) {
    const cents = this.chargesOf(id)
      .filter((c) => c.status === 'refunded' && !c.kept)
      .reduce((s, c) => s + c.amount, 0)
    this.q.setRefunded.run(cents, id)
    this.store.wrote()
  }

  private seen(orderId: string, c: Charge) {
    this.q.addCharge.run(c.id, orderId, c.amountCents, c.status, Date.now())
    if (c.status === 'refunded') this.q.chargeStatus.run('refunded', Date.now(), c.id)
    this.store.wrote()
  }

  private async paid(o: OrderRow, chargeId: string, tag: string | null) {
    this.q.setPaid.run(chargeId, Date.now(), Date.now(), o.id)
    this.q.keep.run(chargeId)
    if (tag && tag !== 'unclear') this.fix(o, tag)
    this.store.wrote()
    await this.store.durable()
  }

  // ---------- events: hints only ----------
  async event(body: { event?: string; id?: string; reference?: string }) {
    this.events++
    this.lastEvent = Date.now()
    const ref = String(body?.reference ?? '')
    const o = ref ? this.order(ref) : null
    if (!o) {
      if (ref) this.unknownEvents++
      return
    }
    const ev = String(body?.event ?? '?')
    this.note(o.id, 'event', `Tollgate sent a message: ${ev}${body?.id ? ` (${body.id})` : ''}. We treat these as a hint and read its books instead.`)
    if (o.status === 'paid' && o.phase === 'settled' && ev === 'charge.declined') this.wrongEvents++
    if (o.status === 'failed' && ev === 'charge.paid') {
      // Something says money was taken for an order we closed. Check, and give it back if so.
      void this.audit(o)
      return
    }
    if (o.phase !== 'settled' && o.phase !== 'failed' && !this.inflight.has(o.id) && !this.parked.has(o.id)) this.schedule(o.id, 0)
    if (o.phase === 'settled' && ev === 'charge.paid' && body?.id && body.id !== o.kept_charge) {
      const known = this.q.charge.get(body.id) as ChargeRow | null
      if (!known) void this.audit(o)
    }
  }

  /** A closed order got a hint that money moved. Read the books; reopen settling if there is anything to give back. */
  private async audit(o: OrderRow) {
    const look = await this.gate.looks.run(() => this.gate.look(o.id))
    if (!look.ok) return
    for (const c of look.charges) this.seen(o.id, c)
    const paid = look.charges.filter((c) => c.status === 'paid' && c.id !== o.kept_charge)
    if (paid.length === 0) {
      this.note(o.id, 'books', `Read Tollgate's books after its message: nothing has changed. The message was wrong.`)
      this.wrongEvents++
      return
    }
    if (o.status === 'failed') {
      if (!o.attention) this.attention(o.id, `Tollgate took ${money(paid[0]!.amountCents)} for an order that was declined. We are refunding it.`)
      // Keep giving it back until the books agree (refunding twice is harmless).
      let owed = paid
      for (let i = 0; i < 60 && owed.length > 0 && !this.stopped; i++) {
        for (const c of owed) {
          const r = await this.gate.refunds.run(() => this.gate.refund(c.id))
          this.note(o.id, 'refund', `Refund of ${c.id}: ${r.result === 'refunded' ? 'Tollgate says refunded' : r.result}.`)
        }
        await Bun.sleep(2_500)
        const again = await this.gate.looks.run(() => this.gate.look(o.id))
        if (!again.ok) continue
        for (const c of again.charges) this.seen(o.id, c)
        owed = again.charges.filter((c) => c.status === 'paid')
      }
      if (owed.length === 0) this.note(o.id, 'decide', `Tollgate's books show all of it given back.`)
      return
    }
    this.phase(o.id, 'settling')
    this.schedule(o.id, 0)
  }

  // ---------- health ----------
  private record(kind: Call['kind'], order: string, result: CallResult, ms: number, code: number) {
    const at = Date.now()
    this.calls.push({ at, kind, order, result, ms, code })
    if (this.calls.length > 250_000) {
      const cut = Date.now() - CALL_WINDOW_MS
      const i = this.calls.findIndex((c) => c.at >= cut)
      this.calls.splice(0, i > 0 ? i : 50_000)
    }
    this.q.addCall.run(at, kind, order, result, ms)
    // Judge by when a request was sent, not when its answer came: a slow "paid" for a request sent
    // before an outage says nothing about now, and neither does a timeout for an old request.
    const sent = at - ms
    const failing = result === 'down' || result === 'silent'
    if (failing) {
      this.lastBadSent = Math.max(this.lastBadSent, sent)
      if (sent > this.lastGood) {
        this.failStreak++
        if (result === 'down') this.hardDown++
      }
    } else {
      if (sent > this.lastGood) this.lastGood = sent
      if (sent > this.lastBadSent) {
        this.failStreak = 0
        this.hardDown = 0
      }
    }
    const old = this.health
    if (old === 'down') {
      if (!failing && sent > this.lastBadSent) this.health = this.shaky(at, false) ? 'shaky' : 'up'
    } else if (failing && sent > this.lastGood && (this.hardDown >= 2 || this.failStreak >= 3) && at - this.lastGood > 1_500) {
      this.health = 'down'
    } else if (!failing) {
      this.health = this.shaky(at, old === 'shaky') ? 'shaky' : 'up'
    }
    if (old !== this.health) {
      this.healthSince = at
      if (this.health === 'down') {
        const prev = this.outages[this.outages.length - 1]
        // Two outages a few seconds apart are one outage.
        if (prev && prev.to !== null && at - prev.to < 5_000) {
          prev.to = null
          this.healthSince = prev.from
        } else this.outages.push({ from: at, to: null })
        void this.probe()
      }
      if (old === 'down') {
        const last = this.outages[this.outages.length - 1]
        if (last && last.to === null) last.to = at
        this.wakeParked()
      }
      this.q.setMeta.run('outages', JSON.stringify(this.outages.slice(-50)))
      this.store.wrote()
    }
  }

  /** Unreliable above 30% unclear replies; back to normal only below 20%, so the word doesn't flicker. */
  private shaky(at: number, was: boolean) {
    const last = this.outages[this.outages.length - 1]
    const from = Math.max(at - 20_000, last?.to ?? 0)
    const recent = this.calls.filter((c) => c.at - c.ms > from)
    const bad = recent.filter((c) => c.result === 'error' || c.result === 'silent' || c.result === 'busy' || c.result === 'down').length
    return recent.length >= 8 && bad / recent.length > (was ? 0.2 : 0.3)
  }

  /** While Tollgate is down, one cheap question a second instead of hundreds. */
  private async probe() {
    if (this.probing || this.stopped) return
    this.probing = true
    try {
      while (!this.stopped && (this.health === 'down' || this.parked.size > 0)) {
        if (this.health !== 'down') {
          this.wakeParked()
          break
        }
        const look = await this.gate.look('pinwheel-probe')
        this.record('probe', '', look.ok ? 'ok' : look.result === 'silent' ? 'silent' : look.result === 'error' ? 'error' : 'down', look.ms, look.code)
        if (this.health !== 'down') {
          this.wakeParked()
          break
        }
        await Bun.sleep(1_000)
      }
    } finally {
      this.probing = false
    }
  }

  get parkedCount() {
    return this.parked.size
  }
}

export function clock(ms: number) {
  return new Date(ms).toTimeString().slice(0, 8)
}
