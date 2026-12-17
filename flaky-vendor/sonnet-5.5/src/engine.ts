// The order engine. The rules it keeps, whatever Tollgate does:
//
//  1. A charge request is written to disk BEFORE it leaves, and only one request per order is ever on its way.
//  2. After any request whose outcome we cannot be sure of (no answer, a 500, a 402 that may be wrong) we do not ask again
//     until a look at Tollgate's books, sent late enough that the books are complete for that request, shows nothing taken.
//  3. Once the books show money taken for an order, the order is paid. We never ask for money again.
//  4. More than one paid charge for an order means Tollgate doubled it: we keep one and ask for the rest back until the books say so.
//  5. What a person is shown only moves after the write behind it is on disk, and paid / failed never move again.
import { cardEnd, clock, describeSeen } from './messages'
import { Store } from './store'
import { BEHIND_MS, LATEST_MS, QUIET_MS, type Seen, type Tollgate } from './tollgate'
import { money, type ChargeSeen, type LogEntry, type Order, type Tone } from './types'

const MAX_INFLIGHT = 120
const idNum = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? Number.MAX_SAFE_INTEGER)
/** Exactly Tollgate's own test, on exactly the string we send it. */
const isRefusedCard = (card: string) => card.endsWith('0000')
const jitter = (min: number, spread: number) => min + Math.random() * spread
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export type HookEvent = { at: number; event: string; id: string; reference: string }
export type CreateInput = { key: string; customer: string; item: string; card: string; amountCents: number }

export class Engine {
  orders = new Map<string, Order>()
  byKey = new Map<string, Order>()
  active = new Set<Order>()
  events: HookEvent[] = []
  eventsSeen = 0
  started = Date.now()
  private timer: ReturnType<typeof setInterval> | null = null
  private kicked = false
  private running = 0
  stopped = false
  /** One point every 2 s: how many orders wait, how much money is in doubt, whether Tollgate was gone. For the chart. */
  history: { t: number; w: number; d: number; down: boolean }[] = []
  private sampler: ReturnType<typeof setInterval> | null = null

  constructor(
    public store: Store,
    public tg: Tollgate,
  ) {}

  start() {
    for (const o of this.store.load()) {
      this.orders.set(o.id, o)
      this.byKey.set(o.key, o)
      // A request that was in the air when we stopped, for a card Tollgate always refuses, cannot have taken anything.
      if (o.status === 'working' && o.unsure && !o.declined && isRefusedCard(o.card)) {
        o.unsure = false
        o.why = 'retry'
        o.notBefore = 0
        this.note(o, 'decide', 'info', `The service restarted while a request was in the air. This is a card Tollgate always refuses, so nothing can have been taken; asking again.`)
      }
      if (this.needsWork(o)) this.active.add(o)
    }
    this.tg.onChange = () => this.kick()
    this.timer = setInterval(() => this.tick(), 150)
    this.sampler = setInterval(() => this.sample(), 2_000)
    this.sample()
    this.tg.startProbing()
  }

  stop() {
    this.stopped = true
    if (this.timer) clearInterval(this.timer)
    if (this.sampler) clearInterval(this.sampler)
    this.tg.stop()
  }

  private sample() {
    const now = Date.now()
    let w = 0
    let d = 0
    for (const o of this.active) {
      if (o.pub.status !== 'working') continue
      w++
      if (o.unsure && (o.inflight !== 'charge' || now - o.sendBy > 2_500)) d += o.amountCents
    }
    this.history.push({ t: now, w, d, down: !this.tg.canLook() })
    if (this.history.length > 400) this.history.splice(0, 100)
  }

  private needsWork(o: Order) {
    return !(o.status !== 'working' && o.settled && !o.audit)
  }

  // ---------------------------------------------------------------- orders

  async create(input: CreateInput): Promise<{ order: Order; created: boolean }> {
    const existing = this.byKey.get(input.key)
    if (existing) {
      try {
        await existing.ready
      } catch {
        // The first try could not reach the disk; this is the second.
        existing.ready = this.store.durable()
        await existing.ready
      }
      if (this.needsWork(existing)) this.active.add(existing)
      this.kick()
      return { order: existing, created: false }
    }
    const now = Date.now()
    let id = ''
    do {
      id = 'ord_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => ALPHABET[b % ALPHABET.length]).join('')
    } while (this.orders.has(id))
    const o: Order = {
      id,
      key: input.key,
      customer: input.customer,
      item: input.item,
      card: input.card,
      amountCents: input.amountCents,
      createdAt: now,
      status: 'working',
      decidedAt: 0,
      attempts: 0,
      sendBy: 0,
      completeAt: 0,
      answeredAt: 0,
      unsure: false,
      declined: false,
      notBefore: 0,
      why: 'queued',
      keepId: null,
      charges: {},
      settled: false,
      audit: false,
      fixes: [],
      anomalies: [],
      lastLookAt: 0,
      logN: 0,
      inflight: null,
      log: [],
      pub: { status: 'working', decidedAt: 0, dupCents: 0, returnedCents: 0, how: '' },
      ready: Promise.resolve(),
    }
    this.orders.set(o.id, o)
    this.byKey.set(o.key, o)
    this.note(o, 'order', 'info', `Order received: ${o.item} for ${o.customer}, ${money(o.amountCents)}, card ending ${cardEnd(o.card)}. It is saved; from here on it is finished whatever happens.`)
    o.ready = this.store.durable()
    await o.ready
    this.active.add(o)
    this.kick()
    return { order: o, created: true }
  }

  get(id: string) {
    return this.orders.get(id)
  }

  note(o: Order, kind: string, tone: Tone, text: string, detail?: string): LogEntry {
    return this.store.addLog(o, { kind, tone, text, detail })
  }

  // ---------------------------------------------------------------- the clock

  kick() {
    if (this.kicked || this.stopped) return
    this.kicked = true
    setImmediate(() => {
      this.kicked = false
      this.tick()
    })
  }

  private tick() {
    if (this.stopped || this.running >= MAX_INFLIGHT || !this.tg.canLook()) return
    const now = Date.now()
    const mayAsk = this.tg.open()
    const due: { o: Order; what: 'charge' | 'look'; rank: number }[] = []
    for (const o of this.active) {
      if (o.inflight || now < o.notBefore) continue
      if (o.status === 'working') {
        if (o.unsure) due.push({ o, what: 'look', rank: 0 })
        else if (mayAsk) due.push({ o, what: 'charge', rank: 1 })
      }
      else if (!o.settled || o.audit) due.push({ o, what: 'look', rank: 0 })
    }
    due.sort((a, b) => a.rank - b.rank || a.o.createdAt - b.o.createdAt)
    for (const d of due) {
      if (this.running >= MAX_INFLIGHT) break
      this.running++
      d.o.inflight = d.what
      const run = d.what === 'charge' ? this.attempt(d.o) : this.reconcile(d.o)
      run
        .catch((e) => {
          console.error('engine error', d.o.id, e)
          d.o.notBefore = Date.now() + 2_000
        })
        .finally(() => {
          d.o.inflight = null
          this.running--
          if (!this.needsWork(d.o)) this.active.delete(d.o)
          this.store.mark(d.o)
          this.kick()
        })
    }
  }

  // ---------------------------------------------------------------- asking for money

  private async attempt(o: Order) {
    const n = o.attempts + 1
    this.note(o, 'send', 'info', `Asked Tollgate to take ${money(o.amountCents)} (request ${n}).`, `POST /charges reference=${o.id}`)
    // Written down before it leaves. If we die right after this line, we know a request may be out there.
    let sendBy = 0
    do {
      sendBy = Date.now() + 400
      o.attempts = n
      o.sendBy = sendBy
      o.completeAt = sendBy + QUIET_MS
      o.unsure = true
      o.declined = false
      o.why = 'sending'
      o.notBefore = o.completeAt
      this.store.mark(o)
      await this.store.durable()
    } while (Date.now() > sendBy)

    const a = await this.tg.charge(o.id, o.card, o.amountCents)
    const now = Date.now()
    o.answeredAt = now
    // Tollgate takes the money before it answers. So an answer, of any kind, means nothing from this request can still
    // appear later; all that is left is the books being up to BEHIND_MS late. Only a request that never answered keeps the long wait.
    if (a.kind !== 'silent') o.completeAt = Math.min(o.completeAt, now + BEHIND_MS + 500)
    const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`
    // VENDOR.md: "anything ending in 0000 is always refused". Tollgate never takes money for such a card, so a request that
    // went quiet or errored cannot have taken any: there is nothing to wait out, we simply ask again. (The order still only
    // fails on Tollgate's own 402 with the books checked afterwards, below.)
    if (isRefusedCard(o.card) && (a.kind === 'silent' || a.kind === 'error' || a.kind === 'odd')) {
      o.unsure = false
      o.why = 'retry'
      o.notBefore = now + jitter(500, 1000)
      this.note(o, 'answer', 'warn', a.kind === 'silent' ? `No answer from Tollgate after ${sec(a.ms)}. This is a card Tollgate always refuses, so nothing can have been taken; asking again.` : `Tollgate answered: error (${a.kind === 'error' ? a.code : a.code}). This is a card Tollgate always refuses, so nothing can have been taken; asking again.`)
      this.store.mark(o)
      return
    }
    switch (a.kind) {
      case 'paid': {
        o.keepId = a.id
        o.charges[a.id] = { id: a.id, cents: a.cents, status: 'paid', firstSeenAt: now, refundAsks: 0 }
        this.note(o, 'answer', 'good', `Tollgate answered: paid (charge ${a.id}, ${money(a.cents)}). The money is taken.`, `201 in ${sec(a.ms)}`)
        if (a.reference !== o.id || a.cents !== o.amountCents) this.anomaly(o, `Tollgate says it took ${money(a.cents)} (reference ${a.reference}); the order is ${money(o.amountCents)}.`)
        this.decidePaid(o, 'answer')
        o.notBefore = o.completeAt
        break
      }
      case 'declined':
        o.declined = true
        o.why = 'unsure'
        o.notBefore = o.completeAt
        this.note(o, 'answer', 'warn', `Tollgate answered: card refused (402). It is sometimes wrong about that, so we check its books before believing it.`, `402 in ${sec(a.ms)}`)
        break
      case 'busy':
        o.unsure = false
        o.why = 'busy'
        o.notBefore = now + jitter(900, 1800)
        this.note(o, 'answer', 'info', `Tollgate answered: too busy (429). It says that before it looks at an order, so nothing was taken. Will ask again in a moment.`, `429 in ${sec(a.ms)}`)
        break
      case 'down':
      case 'unreachable':
        o.unsure = false
        o.why = 'gate'
        o.notBefore = now + jitter(600, 1500)
        this.note(
          o,
          'answer',
          'warn',
          a.kind === 'down' ? `Tollgate answered: unavailable (503). It says that instead of taking the order, so nothing was taken. Waiting until it answers again.` : `Could not connect to Tollgate at all, so nothing was sent. Waiting until it answers again.`,
          a.kind === 'down' ? `503 in ${sec(a.ms)}` : 'connection refused',
        )
        break
      case 'error':
      case 'odd':
        o.why = 'unsure'
        o.notBefore = o.completeAt
        this.note(o, 'answer', 'warn', `Tollgate answered: error (${a.code}). That can mean it took the money anyway, so we will not ask again until we have looked in its books.`, `${a.code} in ${sec(a.ms)}`)
        break
      case 'silent':
        o.why = 'unsure'
        o.notBefore = Math.max(o.completeAt, now)
        this.note(
          o,
          'answer',
          'warn',
          `No answer from Tollgate after ${sec(a.ms)}. It may or may not have taken the money, so we will not ask again until we have looked in its books (a charge can still land up to ${LATEST_MS / 1000} s after the request, and shows in the books up to ${BEHIND_MS / 1000} s late).`,
          `no answer in ${sec(a.ms)}`,
        )
        break
    }
    this.store.mark(o)
  }

  // ---------------------------------------------------------------- looking in the books

  private async reconcile(o: Order) {
    const sentAt = Date.now()
    const r = await this.tg.look(o.id)
    const now = Date.now()
    o.lastLookAt = now
    if (!r.ok) {
      this.note(o, 'look', 'warn', `Tried to look in Tollgate's books for this order: no usable answer (${r.what}). Will look again.`, `${r.what} after ${(r.ms / 1000).toFixed(1)} s`)
      o.notBefore = now + jitter(900, 900)
      return
    }
    const quiet = o.attempts > 0 ? o.completeAt : 0
    const complete = sentAt >= quiet
    const list = r.charges
    // Remember what the books show. A charge only ever moves from paid to refunded.
    for (const c of list) {
      const known = o.charges[c.id]
      if (!known) o.charges[c.id] = { id: c.id, cents: c.cents, status: c.status, firstSeenAt: now, refundAsks: 0, refundedAt: c.status === 'refunded' ? now : undefined }
      else if (c.status === 'refunded' && known.status !== 'refunded') {
        known.status = 'refunded'
        known.refundedAt = now
        if (c.id !== o.keepId) this.note(o, 'refund', 'good', `Tollgate's books now show ${c.id} (${money(c.cents)}) as refunded: that money is back with the customer.`)
      }
    }
    const paid = list.filter((c) => c.status === 'paid')
    this.note(o, 'look', 'info', `Looked in Tollgate's books for this order: ${describeSeen(list)}.`, `${list.length} charge(s), ${(r.ms / 1000).toFixed(1)} s`)

    for (const c of list) if (c.cents !== o.amountCents) this.anomaly(o, `Tollgate's books show ${c.id} at ${money(c.cents)}, but the order is ${money(o.amountCents)}.`)

    if (o.status === 'working') {
      if (list.length > 0 && paid.length === 0) {
        // Money was taken and has been given back, by someone other than us. Not ours to decide: do not ask again, and say so.
        this.anomaly(o, `Tollgate's books show only refunded charges for this order (${describeSeen(list)}), and we never refund an unpaid order. Not asking again until a person has looked.`)
        o.notBefore = now + 60_000
        return
      }
      if (paid.length > 0) {
        if (!o.keepId || !o.charges[o.keepId]) o.keepId = this.pickKeep(list)
        const how = o.declined ? 'false-decline' : 'found'
        this.decidePaid(o, how, list)
      } else if (complete) {
        o.unsure = false
        if (o.declined) {
          this.decideFailed(o)
        } else {
          o.why = 'retry'
          o.notBefore = now + jitter(150, 450)
          this.note(o, 'decide', 'info', `The books are complete for the last request and show nothing taken, so it is safe to ask again — once.`)
        }
        return
      } else {
        const at = Math.max(quiet, now + 600)
        o.notBefore = at
        this.note(o, 'wait', 'info', `Nothing in the books yet, but they are only complete for the last request from ${clock(quiet)} on. Looking again then.`)
        return
      }
    }

    if (o.status === 'failed') {
      // Only reached on a hint. A refused order must have nothing taken.
      if (paid.length > 0) {
        this.anomaly(o, `This order was marked not paid, but Tollgate's books show money taken (${describeSeen(paid)}). We asked for it back.`)
        this.note(o, 'decide', 'bad', `Tollgate's books show money taken for an order we marked as refused. Asking for all of it back.`)
        await this.askBack(o, paid)
        o.notBefore = Date.now() + BEHIND_MS + 400
        return
      }
      o.audit = false
      return
    }

    // paid: keep exactly one.
    if (o.keepId && !list.some((c) => c.id === o.keepId)) {
      if (sentAt < o.answeredAt + BEHIND_MS + 100) {
        o.notBefore = now + 800
        return
      }
      if (complete) {
        this.anomaly(o, `Tollgate said it took the money (${o.keepId}) but its books don't list that charge.`)
        o.settled = true
        return
      }
      o.notBefore = Math.max(quiet, now + 800)
      return
    }
    if (!o.keepId) o.keepId = this.pickKeep(list)
    const keep = o.keepId ? list.find((c) => c.id === o.keepId) : undefined
    if (keep?.status === 'refunded') this.anomaly(o, `The charge we kept (${keep.id}) shows as refunded in Tollgate's books, so this order may not really be paid.`)
    const extras = paid.filter((c) => c.id !== o.keepId)
    if (extras.length) {
      await this.askBack(o, extras)
      o.settled = false
      o.notBefore = Date.now() + BEHIND_MS + 400
      return
    }
    if (complete) {
      o.settled = true
      o.audit = false
      this.note(o, 'settle', 'good', `Final check: exactly one paid charge${o.keepId ? ` (${o.keepId})` : ''} for this order, nothing else outstanding. Nothing more to do.`)
    } else {
      o.notBefore = Math.max(quiet, now + 900)
    }
  }

  private pickKeep(list: Seen[]): string | null {
    const sorted = [...list].sort((a, b) => Number(b.status === 'paid') - Number(a.status === 'paid') || idNum(a.id) - idNum(b.id))
    return sorted[0]?.id ?? null
  }

  private decidePaid(o: Order, how: 'answer' | 'found' | 'false-decline', list: Seen[] = []) {
    const now = Date.now()
    o.status = 'paid'
    o.decidedAt = now
    o.unsure = false
    o.declined = false
    o.settled = false
    o.why = ''
    if (how === 'found') {
      this.note(o, 'decide', 'good', `Decided: paid. The books show the money was taken (${describeSeen(list)}) even though the answer did not say so. Nothing was asked for twice.`)
      o.fixes.push({ at: now, kind: 'lost-answer', text: 'The answer got lost but the money was taken. Found it in the books, marked paid, did not ask again.', cents: o.amountCents })
    } else if (how === 'false-decline') {
      this.note(o, 'decide', 'good', `Decided: paid. Tollgate said "refused" but its books show the money was taken (${describeSeen(list)}). The customer is told they have paid.`)
      o.fixes.push({ at: now, kind: 'false-decline', text: 'Tollgate said “refused” but had taken the money. Marked paid, not failed.', cents: o.amountCents })
    } else {
      this.note(o, 'decide', 'good', `Decided: paid.`)
    }
    this.store.mark(o)
  }

  private decideFailed(o: Order) {
    const now = Date.now()
    o.status = 'failed'
    o.decidedAt = now
    o.unsure = false
    o.settled = true
    o.why = ''
    this.note(o, 'decide', 'bad', `Decided: not paid. Tollgate refused the card and the books, checked after the last request could still land, show nothing taken for this order. The customer owes nothing.`)
    this.store.mark(o)
  }

  private anomaly(o: Order, text: string) {
    if (o.anomalies.includes(text)) return
    o.anomalies.push(text)
    this.note(o, 'note', 'bad', `Needs a person: ${text}`)
  }

  /** Ask for charges back. Safe to repeat: Tollgate gives the money back once. */
  private async askBack(o: Order, list: Seen[]) {
    const now = Date.now()
    const todo = list.filter((c) => {
      const k = o.charges[c.id]
      return !k || !k.refundAskedAt || now - k.refundAskedAt > BEHIND_MS + 200
    })
    if (todo.length === 0) return
    for (const c of todo) {
      const k = o.charges[c.id] as ChargeSeen
      if (k.refundAsks === 0) {
        if (c.id !== o.keepId) o.fixes.push({ at: now, kind: 'duplicate', text: `Tollgate charged this order twice; ${money(c.cents)} asked back`, cents: c.cents })
        this.note(o, 'refund', 'warn', `Tollgate took the money more than once for this order. Keeping ${o.keepId}; asking for ${c.id} (${money(c.cents)}) back.`)
      }
      k.refundAskedAt = now
      k.refundAsks++
    }
    this.store.mark(o)
    // The choice of which charge to keep, and that we are asking, are on disk before the first refund leaves.
    await this.store.durable()
    await Promise.all(
      todo.map(async (c) => {
        const r = await this.tg.refund(c.id)
        if (r.ok) this.note(o, 'refund', 'info', `Refund of ${c.id}: Tollgate says ${r.status}. We will check the books before we believe it.`, `200 in ${(r.ms / 1000).toFixed(1)} s`)
        else this.note(o, 'refund', 'warn', `Refund of ${c.id}: ${r.what}. Safe to ask again, so we will.`, `${r.what} after ${(r.ms / 1000).toFixed(1)} s`)
      }),
    )
  }

  // ---------------------------------------------------------------- Tollgate's messages: hints only

  onEvent(ev: { event?: unknown; id?: unknown; reference?: unknown }) {
    const event = String(ev.event ?? '')
    const id = String(ev.id ?? '')
    const reference = String(ev.reference ?? '')
    const now = Date.now()
    this.eventsSeen++
    this.events.push({ at: now, event, id, reference })
    if (this.events.length > 300) this.events.splice(0, 100)
    const o = this.orders.get(reference)
    if (!o) return
    this.note(o, 'event', 'info', `A message from Tollgate arrived: ${event}${id ? ` for ${id}` : ''}. Its messages are often late, doubled or wrong, so this only made us look at the books.`)
    const soon = now + BEHIND_MS + 300
    if (o.status === 'working' && o.unsure) o.notBefore = Math.min(o.notBefore, soon)
    else if (o.status === 'paid' && !o.settled) o.notBefore = Math.min(o.notBefore, soon)
    else if (o.status === 'paid' && o.settled && id && !o.charges[id] && event !== 'charge.declined') {
      o.settled = false
      o.notBefore = soon
      this.active.add(o)
    } else if (o.status === 'failed' && event !== 'charge.declined' && !o.audit && now - o.lastLookAt > 5_000) {
      o.audit = true
      o.notBefore = soon
      this.active.add(o)
    }
    this.store.mark(o)
    this.kick()
  }
}
