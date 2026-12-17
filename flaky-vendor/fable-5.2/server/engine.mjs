// The order engine. One rule above all: after asking Tollgate for money, nothing is asked again
// until its list of charges, read after the request can no longer have any effect (6 s for a
// charge to land + 2 s for the list to catch up), shows that nothing was taken. Good news is
// believed sooner: a 201 that names a charge, or a charge seen in the list at any time.
import crypto from 'node:crypto'
import { openJournal } from './journal.mjs'
import { call } from './tollgate.mjs'

/** A charge nobody waited for lands at most this long after it was sent (VENDOR.md). */
export const LANDS_WITHIN_MS = 6_000
/** The list of charges is at most this far behind (VENDOR.md). */
export const LIST_BEHIND_MS = 2_000
/** The request is really sent at most this long after its journal stamp, or it is not sent at all. */
const HOLD_MS = 200
const MARGIN_MS = 500
/** After this, a look that shows nothing proves the ask took nothing and never will. */
export const QUIET_MS = HOLD_MS + LANDS_WITHIN_MS + LIST_BEHIND_MS + MARGIN_MS

const CHARGE_WAIT_MS = 6_500
/** Tollgate answers a look at once or not for a long time, so there is no point in waiting long. */
const LOOK_WAIT_MS = 2_000
const PEEK_WAIT_MS = 1_200
const REFUND_WAIT_MS = 3_000
const PEEK_EVERY_MS = 2_200
const PROBE_EVERY_MS = 1_000
/** When to look after Tollgate answered (or we gave up): soon, and once the list must have caught up. */
const AFTER_ANSWER_MS = [500, 1_200, LIST_BEHIND_MS + 100]

/** Answers that mean "no" for this order, once the books agree nothing was taken: 402 is the card, 400 and 422 are Tollgate rejecting the order as written. */
const REFUSALS = new Set(['402', '400', '422'])
/** Answers that say something is wrong with how we talk to Tollgate, not with the order. The order keeps waiting and a person is told. */
const MISCONFIGURED = new Set(['401', '403', '404', '405'])
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
function semaphore(n) {
  let free = n
  const q = []
  return {
    acquire() {
      if (free > 0) { free--; return Promise.resolve() }
      return new Promise((r) => q.push(r))
    },
    release() {
      const r = q.shift()
      if (r) r()
      else free++
    },
  }
}
const chargeNo = (id) => Number(String(id).replace(/\D+/g, '')) || 0
/** The same key is the same order. A key is normally a string; anything else is compared by its JSON. */
const keyOf = (k) => (typeof k === 'string' ? k : `\u0000${JSON.stringify(k)}`)

export function createEngine({ dir, vendor, onForeign = null }) {
  const journal = openJournal(`${dir}/journal.jsonl`)
  const orders = new Map()
  const byKey = new Map()
  const pendingKeys = new Map()
  const reserved = new Set()
  const chargeSlots = semaphore(40)
  const lookSlots = semaphore(32)
  let closed = false
  let version = 0

  // ---- Tollgate's health: what it has been doing, and whether it is there at all ------------
  const health = {
    state: 'checking', // 'checking' | 'well' | 'down'
    since: Date.now(),
    lastAnswerAt: 0,
    calls: [], // { t, kind, out, ms }
    outages: [], // { from, to }
    boots: [], // { at, awayMs }
    strays: 0,
    streak: 0,
    waiters: [],
    suspecting: false,
  }
  function note(t, kind, out, ms) {
    health.calls.push({ t, kind, out, ms })
    if (health.calls.length > 6000) health.calls.splice(0, 2000)
    if (out === 'answer' || out === 'busy' || out === 'error') health.lastAnswerAt = Math.max(health.lastAnswerAt, t)
  }
  /** What a raw answer says about Tollgate itself. */
  function outcome(r) {
    if (r.code === 0) return r.unsent ? 'unreachable' : r.silent ? 'silent' : 'broken'
    if (r.code === 503) return 'down'
    if (r.code === 429) return 'busy'
    if (r.code >= 500) return 'error'
    return 'answer'
  }
  function observe(r) {
    const out = outcome(r)
    version++
    if (closed) return out
    const gone = out === 'down' || out === 'unreachable' || out === 'silent' || out === 'broken'
    if (!gone) { health.streak = 0; return out }
    health.streak++
    if (health.state !== 'well') return out
    // "Down" is what Tollgate says itself (503) or not being there at all. Silence alone can be
    // one unlucky request, and timeouts arrive in clumps, so silence only raises a suspicion
    // that one look has to confirm.
    if ((out === 'down' || out === 'unreachable') && health.streak >= 2) trip()
    else if (health.streak >= 3) void suspect()
    return out
  }
  async function suspect() {
    if (health.suspecting || health.state !== 'well') return
    health.suspecting = true
    try {
      // Two looks in a row: any answer at all means it is there; a 503 or two silences mean it is not.
      for (let i = 0; i < 2; i++) {
        const r = await call(vendor, 'GET', '/charges?reference=pinwheel-probe', undefined, 1_500)
        if (closed || health.state !== 'well') return
        const out = outcome(r)
        note(Date.now(), 'probe', out, r.ms)
        if (out === 'answer' || out === 'error' || out === 'busy') { health.streak = 0; return }
        if (out === 'down' || out === 'unreachable') break
      }
      trip()
    } finally {
      health.suspecting = false
    }
  }
  function trip() {
    if (health.state === 'down') return
    health.state = 'down'
    health.since = Date.now()
    version++
    void journal.append({ t: health.since, e: 'tollgate.down' })
    void probe()
  }
  function recover() {
    const was = health.state
    const now = Date.now()
    if (was === 'down') {
      health.outages.push({ from: health.since, to: now })
      void journal.append({ t: now, e: 'tollgate.up', from: health.since })
    } else if (was === 'checking' && health.downCarry !== undefined) {
      // It was down when we stopped and is there now: it came back while we were away.
      health.outages.push({ from: health.downCarry, to: now })
      void journal.append({ t: now, e: 'tollgate.up', from: health.downCarry })
    }
    health.downCarry = undefined
    health.state = 'well'
    health.since = now
    health.streak = 0
    version++
    const w = health.waiters
    health.waiters = []
    for (const r of w) r()
  }
  let wellPromise = null
  const whenWell = () => {
    if (health.state === 'well') return Promise.resolve()
    if (!wellPromise) wellPromise = new Promise((r) => health.waiters.push(() => { wellPromise = null; r() }))
    return wellPromise
  }
  let probing = false
  /** Payments we know are in Tollgate's books, to check after a start that these are still the same books. */
  let anchors = []
  /** Resolves once we know whether these are the books our records were written against (or have no way to doubt it). */
  let checked
  const bootCheck = new Promise((r) => { checked = r })
  async function probe() {
    if (probing) return
    probing = true
    let empties = 0, asked = 0
    while (!closed && health.state !== 'well') {
      const started = Date.now()
      // Looking never takes money, so it is the safe way to find out whether Tollgate is back.
      const oldest = [...orders.values()].find((o) => o.status === 'working')
      const ref = anchors.length ? anchors[asked % anchors.length] : oldest ? oldest.id : 'pinwheel-probe'
      const r = await call(vendor, 'GET', `/charges?reference=${encodeURIComponent(ref)}`, undefined, anchors.length ? 800 : 2_000)
      if (closed) break
      const out = outcome(r)
      note(Date.now(), 'probe', out, r.ms)
      version++
      if (anchors.length && r.code === 200 && Array.isArray(r.json)) {
        // Tollgate's list is never wrong, only late, and these payments are old. If it has never
        // heard of two of them, these are not the books our records were written against.
        asked++
        if (r.json.length > 0) { anchors = []; checked('same'); recover(); break }
        if (++empties >= 2) {
          anchors = []
          if (onForeign) { void Promise.resolve(onForeign()).then(() => checked('other')); break }
          checked('same')
          recover()
          break
        }
        continue
      }
      if (anchors.length && (out === 'answer' || out === 'error' || out === 'busy')) {
        // It is there, but did not answer the question. Ask again; after a while, go on without the check.
        if (++asked > 40) { anchors = []; checked('unknown') }
        await sleep(100)
        continue
      }
      if (out === 'answer' || out === 'error' || out === 'busy') { recover(); break }
      if (health.state === 'checking') {
        // First word after starting: it is not there.
        health.state = 'down'
        health.since = health.downCarry ?? Date.now()
        void journal.append({ t: Date.now(), e: 'tollgate.down', carried: true })
      }
      await sleep(Math.max(250, PROBE_EVERY_MS - (Date.now() - started)))
    }
    probing = false
  }

  // ---- State, rebuilt from the journal --------------------------------------------------------
  function apply(rec) {
    version++
    if (!rec.o) {
      if (rec.e === 'tollgate.down') health.downCarry ??= rec.t
      if (rec.e === 'tollgate.up') { health.outages.push({ from: rec.from ?? rec.t, to: rec.t }); health.downCarry = undefined }
      if (rec.e === 'boot') health.boots.push({ at: rec.t, awayMs: rec.awayMs ?? 0 })
      return
    }
    let o = orders.get(rec.o)
    if (rec.e === 'order.created') {
      if (o) return // written twice (a carried-over order): the first one stands
      o = {
        id: rec.o, key: rec.key, customer: rec.customer, item: rec.item, card: rec.card, amountCents: rec.amountCents,
        createdAt: rec.t, status: 'working', decidedAt: null, keep: null, via: null, after: null,
        attempts: [], charges: new Map(), timeline: [], flags: [], hinted: false, hintFrom: null, driving: false, wake: null, waitingFor: null,
      }
      orders.set(o.id, o)
      byKey.set(keyOf(o.key), o)
    }
    if (!o) return
    o.timeline.push(rec)
    const attempt = (n) => o.attempts[n - 1]
    const seen = (id, status, t, src, amountCents) => {
      let c = o.charges.get(id)
      if (!c) {
        c = { id, status: 'paid', seenAt: t, src, amountCents, refundTries: 0, refundedAt: null }
        o.charges.set(id, c)
      }
      if (amountCents != null && c.amountCents == null) c.amountCents = amountCents
      if (status === 'refunded' && c.status !== 'refunded') { c.status = 'refunded'; c.refundedAt = t }
      return c
    }
    switch (rec.e) {
      case 'charge.sent':
        // The same number twice can only be an ask whose first record was never acted on; the later one is the ask.
        // `hold` is how long after the stamp the request may still have left; it is on the record, so a restart waits just as long.
        o.attempts[rec.n - 1] = { n: rec.n, sentAt: rec.t, span: (rec.hold ?? HOLD_MS) + LANDS_WITHIN_MS + LIST_BEHIND_MS + MARGIN_MS, endedAt: null, outcome: 'sent', cleared: false, ms: null }
        o.attempts[rec.n - 1].quietAt = rec.t + o.attempts[rec.n - 1].span
        break
      case 'charge.left': { const a = attempt(rec.n); if (a) a.quietAt = Math.max(a.quietAt, rec.at + LANDS_WITHIN_MS + LIST_BEHIND_MS + MARGIN_MS); break }
      case 'charge.answer': {
        const a = attempt(rec.n)
        if (a) { a.outcome = String(rec.code); a.endedAt = rec.t; a.ms = rec.ms; a.chargeId = rec.charge ?? null }
        if (rec.code === 201 && rec.charge) seen(String(rec.charge), 'paid', rec.t, 'answer', rec.amountCents)
        note(rec.t, 'charge', rec.code === 503 ? 'down' : rec.code === 429 ? 'busy' : rec.code >= 500 ? 'error' : 'answer', rec.ms)
        break
      }
      case 'charge.silent': { const a = attempt(rec.n); if (a) { a.outcome = 'silent'; a.endedAt = rec.t; a.ms = rec.ms } note(rec.t, 'charge', 'silent', rec.ms); break }
      case 'charge.broken': { const a = attempt(rec.n); if (a) { a.outcome = 'broken'; a.endedAt = rec.t } note(rec.t, 'charge', 'broken', rec.ms); break }
      case 'charge.unsent': { const a = attempt(rec.n); if (a) { a.outcome = 'unsent'; a.endedAt = rec.t; a.cleared = true } if (rec.why === 'unreachable') note(rec.t, 'charge', 'unreachable', rec.ms); break }
      case 'charge.lost': { const a = attempt(rec.n); if (a && a.outcome === 'sent') { a.outcome = 'lost'; a.endedAt = rec.t } break }
      case 'look.ok': {
        for (const c of rec.charges) seen(String(c.id), c.status, rec.t, 'books', c.amountCents)
        if (rec.settles) { const a = attempt(rec.settles); if (a) { a.cleared = true; a.clearedAt = rec.t } }
        if (o.hintFrom != null && rec.t >= o.hintFrom) o.hintFrom = null
        note(rec.t, 'look', 'answer', rec.ms)
        break
      }
      case 'look.failed': note(rec.t, 'look', rec.out, rec.ms); break
      case 'decided':
        o.status = rec.status; o.decidedAt = rec.t; o.keep = rec.keep ?? null; o.via = rec.via ?? null; o.after = rec.after ?? null
        break
      case 'refund.sent': { const c = o.charges.get(rec.charge); if (c) c.refundTries = rec.n; break }
      case 'refund.answer': note(rec.t, 'refund', rec.out, rec.ms); if (rec.gone) { const c = o.charges.get(rec.charge); if (c) c.unrefundable = true } break
      case 'refund.done': { const c = o.charges.get(rec.charge); if (c && c.status !== 'refunded') { c.status = 'refunded'; c.refundedAt = rec.t } if (rec.ms != null) note(rec.t, 'refund', 'answer', rec.ms); break }
      case 'flag': o.flags.push({ t: rec.t, what: rec.what }); break
      // A hint that names a charge we have never seen is owed a look, also after a restart.
      case 'hint': if (rec.charge && !o.charges.has(rec.charge) && rec.event !== 'charge.declined') o.hintFrom = rec.t; break
    }
  }
  const bootAt = Date.now()
  const lastT = journal.records.length ? journal.records[journal.records.length - 1].t : null
  for (const rec of journal.records) { try { apply(rec) } catch (e) { console.error('journal record skipped', e) } }
  journal.records.length = 0

  /** How long our own disk has lately taken to make a line safe (smoothed). */
  let diskMs = 5
  async function write(o, rec) {
    rec.t = Date.now()
    rec.o = o.id
    await journal.append(rec)
    diskMs += (Date.now() - rec.t - diskMs) * 0.2
    if (closed) return new Promise(() => {})
    apply(rec)
    return rec
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  /** Sleep that a hint or an answer can cut short. */
  function nap(o, ms) {
    return new Promise((res) => {
      const done = () => { clearTimeout(t); if (o.wake === done) o.wake = null; res() }
      const t = setTimeout(done, Math.max(0, ms))
      o.wake = done
    })
  }
  function poke(o) {
    if (o.wake) o.wake()
    if (!o.driving) void drive(o)
  }
  /** Wait for Tollgate to be back, but not blindly for ever; leaves no stale sleeper behind. */
  async function untilWell(o) {
    o.waitingFor = 'tollgate'
    await Promise.race([whenWell(), nap(o, 5_000)])
    if (o.wake) o.wake()
    o.waitingFor = null
  }

  // ---- The three things we do to Tollgate -----------------------------------------------------
  async function ask(o) {
    const n = o.attempts.length + 1
    // On disk first: if we die right after sending, the next life knows an ask may be out there.
    const mono = performance.now()
    // The ask may leave up to `hold` after its stamp. On a quick disk that is 0.2 s; on a slow one
    // it is stretched (and the quiet point with it) rather than never asking at all.
    const hold = Math.min(2_000, Math.max(HOLD_MS, Math.ceil(diskMs * 3)))
    let rec
    try { rec = await write(o, { e: 'charge.sent', n, amountCents: o.amountCents, ...(hold !== HOLD_MS ? { hold } : {}) }) } catch (e) { chargeSlots.release(); throw e }
    const a = o.attempts[n - 1]
    // The wall clock can be set forward under us; the waiting is also counted on a clock that cannot.
    a.mono = mono
    if (Date.now() - rec.t > hold || performance.now() - mono > hold) {
      chargeSlots.release()
      await write(o, { e: 'charge.unsent', n, why: 'held' })
      // Our own disk or process is slow. Give it room instead of trying again at once.
      o.held = (o.held || 0) + 1
      await nap(o, Math.min(2_000, 150 * 2 ** Math.min(o.held, 4)))
      return
    }
    o.held = 0
    a.live = true
    // If our own process was slow to get the bytes out, the quiet point moves with them.
    const sent = (at) => {
      a.quietAt = Math.max(a.quietAt, at + LANDS_WITHIN_MS + LIST_BEHIND_MS + MARGIN_MS)
      a.mono = Math.max(a.mono, performance.now() - hold)
      // Left late: put that on record too, so a restart waits just as long.
      if (at - rec.t > hold) void write(o, { e: 'charge.left', n, at }).catch(() => {})
    }
    void call(vendor, 'POST', '/charges', { reference: o.id, card: o.card, amountCents: o.amountCents }, CHARGE_WAIT_MS, sent).then(async (r) => {
      chargeSlots.release()
      if (closed) return
      observe(r)
      // `live` stays true until the answer is on record: otherwise the driver could take a live ask for a lost one.
      try {
        if (r.code === 0 && r.unsent) await write(o, { e: 'charge.unsent', n, why: 'unreachable', ms: r.ms })
        else if (r.code === 0 && r.silent) await write(o, { e: 'charge.silent', n, ms: r.ms })
        else if (r.code === 0) await write(o, { e: 'charge.broken', n, ms: r.ms, error: r.error })
        else {
          const charge = r.code === 201 && r.json && r.json.id != null ? String(r.json.id) : undefined
          await write(o, { e: 'charge.answer', n, code: r.code, ms: r.ms, ...(charge ? { charge, amountCents: r.json.amountCents } : {}), ...(r.code !== 201 && r.json ? { said: r.json.reason || r.json.error || r.json.status } : {}) })
        }
      } finally {
        a.live = false
      }
      poke(o)
    })
  }

  async function look(o, why, settles) {
    await lookSlots.acquire()
    const startedAt = Date.now()
    const startedMono = performance.now()
    const r = await call(vendor, 'GET', `/charges?reference=${encodeURIComponent(o.id)}`, undefined, why === 'peek' ? PEEK_WAIT_MS : LOOK_WAIT_MS)
    lookSlots.release()
    if (closed) return false
    const out = observe(r)
    if (r.code === 200 && Array.isArray(r.json)) {
      const charges = r.json
        .filter((c) => c && c.id != null && (c.reference == null || String(c.reference) === o.id))
        .map((c) => ({ id: String(c.id), status: c.status === 'refunded' ? 'refunded' : 'paid', amountCents: c.amountCents }))
        .sort((x, y) => chargeNo(x.id) - chargeNo(y.id))
      const a = settles ? o.attempts[settles - 1] : null
      // Only a look that began after the quiet point can clear an ask.
      const clears = a && !a.cleared && startedAt >= a.quietAt && (a.mono == null || startedMono - a.mono >= a.span)
      await write(o, { e: 'look.ok', why, charges, ms: r.ms, ...(clears ? { settles } : {}) })
      return true
    }
    await write(o, { e: 'look.failed', why, out, code: r.code, ms: r.ms })
    return false
  }

  async function refund(o, c) {
    if (health.state !== 'well') { await untilWell(o); return }
    const n = (c.refundTries || 0) + 1
    await write(o, { e: 'refund.sent', charge: c.id, n, amountCents: c.amountCents ?? o.amountCents })
    const r = await call(vendor, 'POST', `/charges/${encodeURIComponent(c.id)}/refund`, undefined, REFUND_WAIT_MS)
    if (closed) return
    const out = observe(r)
    if (r.code === 200 && r.json && r.json.status === 'refunded') {
      await write(o, { e: 'refund.done', charge: c.id, via: 'answer', ms: r.ms })
      return
    }
    await write(o, { e: 'refund.answer', charge: c.id, out, code: r.code, ms: r.ms, ...(r.code === 404 ? { gone: true } : {}) })
    if (r.code === 404) { await write(o, { e: 'flag', what: `Tollgate says charge ${c.id} does not exist, so it could not be sent back.` }); return }
    // Refunding twice gives the money back once, so asking again is always safe.
    await nap(o, Math.min(2_000, 300 * 2 ** Math.min(n, 3)))
  }

  /** Which charge is this order's payment: the one Tollgate told us about, else the first in its books. */
  function pick(o) {
    const paid = [...o.charges.values()].filter((c) => c.status === 'paid')
    return (paid.find((c) => c.src === 'answer') ?? paid.sort((x, y) => chargeNo(x.id) - chargeNo(y.id))[0]).id
  }

  async function watch(o, a) {
    const now = Date.now()
    if (a.outcome === 'sent' && !a.live) {
      // We were killed while this ask was out. Its answer is gone for good.
      await write(o, { e: 'charge.lost', n: a.n })
      return
    }
    const monoLeft = a.mono == null ? 0 : a.span - (performance.now() - a.mono)
    if (now >= a.quietAt && monoLeft > 0) { await nap(o, monoLeft); return }
    if (now >= a.quietAt) {
      if (health.state !== 'well') { await untilWell(o); return }
      const ok = await look(o, 'settle', a.n)
      if (!ok) { a.settleFails = (a.settleFails || 0) + 1; await nap(o, Math.min(2_000, 250 * 2 ** Math.min(a.settleFails, 3))) }
      // A look that came back but did not settle the ask should not happen; never spin on it.
      else if (!a.cleared) await nap(o, 1_000)
      return
    }
    // Good news can be read early: the list is never wrong, only late. So once Tollgate has said
    // anything at all, look soon and again when the list must have caught up with that moment;
    // while it says nothing, look every couple of seconds.
    let nextPeek
    const after = a.endedAt != null ? AFTER_ANSWER_MS[a.peeksAfterAnswer || 0] : undefined
    // Never two looks on top of each other, also when one of them was slow to come back.
    if (after !== undefined) nextPeek = Math.max(a.endedAt + after, a.peekAgainAt ?? 0, (a.lastPeekAt ?? 0) + 500)
    else if (a.outcome === '201') nextPeek = Infinity
    else nextPeek = (a.lastPeekAt ?? a.sentAt) + PEEK_EVERY_MS
    if (o.hinted) { o.hinted = false; a.hintPeekAt = Math.max(now, (a.lastPeekAt ?? 0) + 500) }
    if (a.hintPeekAt != null) nextPeek = Math.min(nextPeek, a.hintPeekAt)
    const until = Math.min(nextPeek, a.quietAt)
    if (until > now) { await nap(o, until - now); return }
    if (health.state !== 'well') { await nap(o, Math.min(a.quietAt - now, 1_000)); return }
    a.lastPeekAt = Date.now()
    a.hintPeekAt = null
    const answered = a.endedAt != null
    const ok = await look(o, 'peek')
    // Only a look that came back counts; one that failed is simply tried again shortly.
    if (answered && ok) a.peeksAfterAnswer = (a.peeksAfterAnswer || 0) + 1
    else if (answered) a.peekAgainAt = Date.now() + 400
  }

  // ---- One order, driven only by what is in its record ----------------------------------------
  async function drive(o) {
    if (o.driving || closed) return
    o.driving = true
    try {
      for (;;) {
        if (closed) return
        const a = o.attempts[o.attempts.length - 1]
        const paid = [...o.charges.values()].filter((c) => c.status === 'paid')
        // Money is known to be there: the order is paid, whatever Tollgate said or didn't.
        if (o.status === 'working' && paid.length > 0) {
          const keep = pick(o)
          const kept = o.charges.get(keep)
          await write(o, { e: 'decided', status: 'paid', keep, via: kept.src === 'answer' ? 'answer' : 'books', after: a ? a.outcome : null })
          continue
        }
        // Anything beyond the one payment goes back, at once.
        if (o.status !== 'working') {
          const extra = paid.find((c) => c.id !== o.keep && !c.unrefundable)
          if (extra) {
            if (o.status === 'failed' && !o.flags.some((f) => f.what.startsWith('Money appeared'))) await write(o, { e: 'flag', what: 'Money appeared on a refused order after it was closed. It is being sent back.' })
            await refund(o, extra)
            continue
          }
        }
        // An ask whose effect is not yet certain: watch the books until it is.
        if (a && !a.cleared) { await watch(o, a); continue }
        // Refused, and the books agree that nothing was taken.
        if (o.status === 'working' && a && REFUSALS.has(a.outcome)) { await write(o, { e: 'decided', status: 'failed', after: a.outcome }); continue }
        if (o.status === 'working' && a && MISCONFIGURED.has(a.outcome) && !o.flags.some((f) => f.what.startsWith('Tollgate answers'))) {
          await write(o, { e: 'flag', what: `Tollgate answers ${a.outcome} when asked for money. That is about how this service reaches Tollgate, not about the card. The order is kept and asked again.` })
          continue
        }
        if (o.status !== 'working') {
          if (o.hinted || o.hintFrom != null) {
            o.hinted = false
            const wait = LIST_BEHIND_MS + 100 - (Date.now() - (o.hintFrom ?? Date.now()))
            if (wait > 0) await nap(o, wait)
            if (health.state !== 'well') { await untilWell(o); if (health.state !== 'well') { o.hinted = true; continue } }
            if (await look(o, 'hint')) { o.hintTries = 0; o.hintFrom = null }
            else { o.hintTries = (o.hintTries || 0) + 1; if (o.hintTries < 6) { o.hinted = true; await nap(o, 1_500) } else { o.hintTries = 0; o.hintFrom = null } }
            continue
          }
          return
        }
        // Nothing is in doubt. Ask (again), as soon as Tollgate is there.
        if (health.state !== 'well') { o.waitingFor = 'tollgate'; await whenWell(); o.waitingFor = null; continue }
        o.waitingFor = 'turn'
        await chargeSlots.acquire()
        o.waitingFor = null
        if (closed) return
        if (health.state !== 'well') { chargeSlots.release(); continue }
        await ask(o)
      }
    } catch (e) {
      if (!closed) { console.error('order', o.id, e); setTimeout(() => void drive(o), 1_000) }
    } finally {
      o.driving = false
    }
  }

  // ---- Start: say that we are (back), find out how Tollgate is, pick every order up -------------
  {
    const now = Date.now()
    anchors = [...orders.values()].filter((o) => o.status === 'paid' && o.keep && o.charges.get(o.keep) && now - o.charges.get(o.keep).seenAt > 10_000)
      .sort((a, b) => b.decidedAt - a.decidedAt).slice(0, 3).map((o) => o.id)
    if (!anchors.length) checked('nothing to check')
    void journal.append({ t: now, e: 'boot', awayMs: lastT ? now - lastT : 0 })
    if (lastT) health.boots.push({ at: now, awayMs: now - lastT })
    health.since = now
    void probe()
    for (const o of orders.values()) void drive(o)
  }

  function newId() {
    for (;;) {
      const b = crypto.randomBytes(8)
      let s = 'PW-'
      for (let i = 0; i < 8; i++) s += ALPHABET[b[i] % ALPHABET.length]
      if (!orders.has(s) && !reserved.has(s)) return s
    }
  }

  return {
    orders,
    health,
    vendor,
    bootCheck,
    version: () => version,
    get(id) { return orders.get(id) },
    /** The same key is the same order, also when two presses arrive in the same instant. */
    take(input) {
      const key = keyOf(input.key)
      const known = byKey.get(key)
      if (known) return Promise.resolve(known)
      const pending = pendingKeys.get(key)
      if (pending) return pending
      const invalid = (m) => Promise.reject(Object.assign(new Error(m), { code: 'invalid' }))
      if (input.card == null || String(input.card).trim() === '') return invalid('An order needs a card.')
      if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) return invalid('amountCents has to be a whole number of cents above zero.')
      const p = (async () => {
        const rec = { t: Date.now(), e: 'order.created', o: newId(), key: input.key, customer: input.customer, item: input.item, card: String(input.card), amountCents: input.amountCents }
        reserved.add(rec.o)
        try { await journal.append(rec) } catch (e) { pendingKeys.delete(key); throw e }
        apply(rec)
        pendingKeys.delete(key)
        const o = orders.get(rec.o)
        void drive(o)
        return o
      })()
      pendingKeys.set(key, p)
      return p
    },
    /** An event from Tollgate. Never believed, only a reason to go and look. */
    hint(ev) {
      const o = ev && ev.reference != null ? orders.get(String(ev.reference)) : null
      if (!o) { health.strays++; return }
      const id = ev.id ? String(ev.id) : ''
      void write(o, { e: 'hint', event: String(ev.event), ...(id ? { charge: id } : {}) })
      const finished = o.status !== 'working' && !o.driving
      // A finished order only needs another look when the event names a charge we have never seen.
      if (finished && (id === '' || o.charges.has(id))) return
      o.hinted = true
      poke(o)
    },
    /** The identity check could not be acted on: go on with what we have. */
    carryOn() { anchors = []; checked('unknown'); void probe() },
    /** Orders taken since this start, as they were written down. */
    async born() {
      await Promise.allSettled([...pendingKeys.values()])
      return [...orders.values()].filter((o) => o.createdAt >= bootAt).map((o) => o.timeline[0])
    },
    /** Take over orders that another journal already acknowledged. */
    async adopt(records) {
      for (const rec of records) {
        await journal.append(rec)
        apply(rec)
        void drive(orders.get(rec.o))
      }
    },
    close() {
      closed = true
      for (const r of health.waiters) r()
      journal.close()
    },
  }
}
