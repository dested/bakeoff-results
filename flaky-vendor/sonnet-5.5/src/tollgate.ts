// Our one conversation with Tollgate. Every call is timed and sorted into what it tells us about the money:
//   paid / declined / busy / down / error / silent
// and into what it tells us about Tollgate's health. Nothing here decides anything about an order.
import type { Sample } from './types'

export const CHARGE_TIMEOUT_MS = 7_000
export const LOOK_TIMEOUT_MS = 4_000
export const REFUND_TIMEOUT_MS = 6_000
/** A charge nobody waited for can still land this long after it was sent, and shows in the list this much late. */
export const LATEST_MS = 6_000
export const BEHIND_MS = 2_000
/** After a request left, the books are complete (for that request) from here on. */
export const QUIET_MS = LATEST_MS + BEHIND_MS + 1_000

export type ChargeAnswer =
  | { kind: 'paid'; id: string; cents: number; reference: string; ms: number }
  | { kind: 'declined'; ms: number }
  /** Said no before looking at the order: nothing was taken. */
  | { kind: 'busy'; ms: number }
  | { kind: 'down'; ms: number }
  /** Could not even connect: nothing was sent. */
  | { kind: 'unreachable'; ms: number }
  | { kind: 'error'; code: number; ms: number }
  | { kind: 'silent'; ms: number }
  | { kind: 'odd'; code: number; text: string; ms: number }

export type Seen = { id: string; reference: string; cents: number; status: 'paid' | 'refunded' }
export type LookAnswer = { ok: true; charges: Seen[]; ms: number } | { ok: false; what: string; ms: number }
export type RefundAnswer = { ok: true; status: string; ms: number } | { ok: false; what: string; ms: number }

export type Health = {
  state: 'unknown' | 'up' | 'shaky' | 'down'
  since: number
  lastOkAt: number
  lastBadAt: number
  lastCallAt: number
  reason: string
  window: { calls: number; answered: number; silent: number; down: number; errors: number; busy: number; avgMs: number; p95Ms: number }
  buckets: { at: number; ok: number; bad: number }[]
  recent: Sample[]
}

const isTimeout = (e: unknown) => e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
const isRefused = (e: unknown) => {
  const m = e instanceof Error ? `${e.message} ${(e as { code?: string }).code ?? ''}` : String(e)
  return /ConnectionRefused|ECONNREFUSED|Unable to connect|refused/i.test(m)
}

export class Tollgate {
  private samples: Sample[] = []
  private lastOkAt = 0
  private lastBadAt = 0
  private failsSinceOk = 0
  private stateSince = Date.now()
  private lastState: Health['state'] = 'unknown'
  private probing = false
  private probeTimer: ReturnType<typeof setInterval> | null = null
  inflight = 0
  onChange: (() => void) | null = null

  constructor(public base: string) {}

  private note(kind: Sample['kind'], outcome: Sample['outcome'], code: number, ms: number) {
    const at = Date.now()
    this.samples.push({ at, kind, outcome, code, ms })
    if (this.samples.length > 6000) this.samples.splice(0, 1000)
    if (outcome === 'ok' || outcome === 'busy' || outcome === 'error' || outcome === 'odd') {
      // busy and 500 mean it is alive, just not helpful.
      this.lastOkAt = at
      this.failsSinceOk = 0
      if (outcome !== 'ok') this.lastBadAt = at
    } else {
      this.failsSinceOk++
      this.lastBadAt = at
    }
    const before = this.lastState
    this.openAt = 0
    if (this.state(at) !== before) this.onChange?.()
  }

  /** May we send things that ask for money (or look)? Only when Tollgate has not been plainly gone for a while. */
  /** Looking in the books asks for nothing, so it is fine while we don't yet know how Tollgate is; only a plain "gone" stops it. */
  canLook(): boolean {
    return this.state(Date.now()) !== 'down'
  }

  /** How long Tollgate has been answering without trouble (0 when it is not). */
  calmFor(now = Date.now()): number {
    return this.state(now) === 'up' ? now - this.stateSince : 0
  }

  private openAt = 0
  private openNow = false
  open(): boolean {
    const t = Date.now()
    if (t - this.openAt >= 100) {
      const s = this.state(t)
      this.openNow = s !== 'down' && s !== 'unknown'
      this.openAt = t
    }
    return this.openNow
  }

  private state(now: number): Health['state'] {
    let s: Health['state']
    if (this.samples.length === 0) s = 'unknown'
    else if (this.failsSinceOk >= 3 && now - this.lastOkAt >= 3_500) s = 'down'
    else if (this.lastOkAt === 0) s = 'unknown'
    else {
      const w = this.samples.filter((x) => now - x.at < 15_000)
      const bad = w.filter((x) => x.outcome !== 'ok').length
      const slow = w.filter((x) => x.ms > 3_500 && x.outcome === 'ok').length
      s = w.length >= 6 && (bad / w.length >= 0.25 || slow / w.length >= 0.25) ? 'shaky' : 'up'
      if (w.length < 6 && bad >= 2) s = 'shaky'
    }
    if (s !== this.lastState) {
      this.lastState = s
      this.stateSince = now
    }
    return s
  }

  health(now = Date.now()): Health {
    const state = this.state(now)
    const minute = this.samples.filter((x) => now - x.at < 60_000)
    // The heartbeat is not what the shop cares about: when there are real calls, those are the numbers.
    const real = minute.filter((x) => x.kind !== 'probe')
    const w = real.length >= 3 ? real : minute
    const answered = w.filter((x) => x.outcome === 'ok').length
    const ms = w.filter((x) => x.outcome === 'ok').map((x) => x.ms).sort((a, b) => a - b)
    const buckets: Health['buckets'] = []
    const span = 5_000
    const first = Math.floor((now - 5 * 60_000) / span) * span
    for (let t = first; t <= now; t += span) buckets.push({ at: t, ok: 0, bad: 0 })
    for (const x of this.samples) {
      if (x.at < first) continue
      const b = buckets[Math.min(buckets.length - 1, Math.floor((x.at - first) / span))]
      if (b) x.outcome === 'ok' ? b.ok++ : b.bad++
    }
    let reason = ''
    if (state === 'down') reason = this.samples.slice(-6).some((x) => x.outcome === 'down') ? 'Tollgate is saying it is unavailable (503), or not answering at all.' : 'Tollgate is not answering at all.'
    else if (state === 'shaky') {
      const recent = this.samples.filter((x) => now - x.at < 15_000)
      const bad = recent.filter((x) => x.outcome !== 'ok').length
      reason = `${bad} of the ${recent.length} calls in the last 15 seconds went wrong or took too long.`
    }
    return {
      state,
      since: state === 'down' && this.lastOkAt ? this.lastOkAt : this.stateSince,
      lastOkAt: this.lastOkAt,
      lastBadAt: this.lastBadAt,
      lastCallAt: this.samples.at(-1)?.at ?? 0,
      reason,
      window: {
        calls: w.length,
        answered,
        silent: w.filter((x) => x.outcome === 'silent').length,
        down: w.filter((x) => x.outcome === 'down').length,
        errors: w.filter((x) => x.outcome === 'error' || x.outcome === 'odd').length,
        busy: w.filter((x) => x.outcome === 'busy').length,
        avgMs: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0,
        p95Ms: ms.length ? ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))]! : 0,
      },
      buckets,
      recent: this.samples.slice(-14),
    }
  }

  private async call(kind: Sample['kind'], path: string, init: RequestInit & { timeout: number }) {
    const t0 = performance.now()
    this.inflight++
    try {
      const res = await fetch(this.base + path, { method: init.method, headers: init.headers, body: init.body, signal: AbortSignal.timeout(init.timeout) })
      let text = ''
      try {
        text = await res.text()
      } catch {
        // Headers arrived, body did not: the status is still the answer.
      }
      let body: any = null
      try {
        body = JSON.parse(text)
      } catch {
        body = null
      }
      return { code: res.status, body, text, ms: Math.round(performance.now() - t0) }
    } catch (e) {
      const ms = Math.round(performance.now() - t0)
      if (isTimeout(e)) return { code: 0, body: null, text: '', ms, silent: true as const }
      if (isRefused(e)) return { code: 0, body: null, text: '', ms, refused: true as const }
      // Anything else (a reset, a closed socket): we cannot know what happened.
      return { code: 0, body: null, text: String(e), ms, silent: true as const }
    } finally {
      this.inflight--
    }
  }

  async charge(reference: string, card: string, amountCents: number): Promise<ChargeAnswer> {
    const r = await this.call('charge', '/charges', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reference, card, amountCents }), timeout: CHARGE_TIMEOUT_MS })
    const ms = r.ms
    if ('refused' in r) return this.done('charge', { kind: 'unreachable', ms }, 'down', 0)
    if ('silent' in r) return this.done('charge', { kind: 'silent', ms }, 'silent', 0)
    if (r.code === 201 && r.body && r.body.status === 'paid' && typeof r.body.id === 'string')
      return this.done('charge', { kind: 'paid', id: r.body.id, cents: Number(r.body.amountCents), reference: String(r.body.reference), ms }, 'ok', 201)
    if (r.code === 402) return this.done('charge', { kind: 'declined', ms }, 'ok', 402)
    if (r.code === 429) return this.done('charge', { kind: 'busy', ms }, 'busy', 429)
    if (r.code === 503) return this.done('charge', { kind: 'down', ms }, 'down', 503)
    if (r.code >= 500) return this.done('charge', { kind: 'error', code: r.code, ms }, 'error', r.code)
    return this.done('charge', { kind: 'odd', code: r.code, text: r.text.slice(0, 120), ms }, 'odd', r.code)
  }

  async look(reference: string, kind: 'look' | 'probe' = 'look'): Promise<LookAnswer> {
    const r = await this.call(kind, `/charges?reference=${encodeURIComponent(reference)}`, { method: 'GET', timeout: kind === 'probe' ? 2_500 : LOOK_TIMEOUT_MS })
    if ('refused' in r) return this.done(kind, { ok: false, what: 'could not connect', ms: r.ms }, 'down', 0)
    if ('silent' in r) return this.done(kind, { ok: false, what: 'no answer', ms: r.ms }, 'silent', 0)
    if (r.code === 200 && Array.isArray(r.body)) {
      const charges: Seen[] = []
      for (const c of r.body) if (c && typeof c.id === 'string' && (c.status === 'paid' || c.status === 'refunded')) charges.push({ id: c.id, reference: String(c.reference), cents: Number(c.amountCents), status: c.status })
      return this.done(kind, { ok: true, charges, ms: r.ms }, 'ok', 200)
    }
    return this.done(kind, { ok: false, what: `answered ${r.code}`, ms: r.ms }, r.code === 503 ? 'down' : r.code === 429 ? 'busy' : 'error', r.code)
  }

  async refund(id: string): Promise<RefundAnswer> {
    const r = await this.call('refund', `/charges/${encodeURIComponent(id)}/refund`, { method: 'POST', timeout: REFUND_TIMEOUT_MS })
    if ('refused' in r) return this.done('refund', { ok: false, what: 'could not connect', ms: r.ms }, 'down', 0)
    if ('silent' in r) return this.done('refund', { ok: false, what: 'no answer', ms: r.ms }, 'silent', 0)
    if (r.code === 200 && r.body) return this.done('refund', { ok: true, status: String(r.body.status), ms: r.ms }, 'ok', 200)
    return this.done('refund', { ok: false, what: `answered ${r.code}`, ms: r.ms }, r.code === 503 ? 'down' : r.code === 429 ? 'busy' : 'error', r.code)
  }

  private done<T>(kind: Sample['kind'], answer: T, outcome: Sample['outcome'], code: number): T {
    this.note(kind, outcome, code, (answer as { ms: number }).ms)
    return answer
  }

  /** A heartbeat: a harmless look at an empty page of the books, so we know how Tollgate is doing even when nobody is ordering. */
  startProbing(every = 1_500) {
    if (this.probeTimer) return
    const go = async () => {
      if (this.probing) return
      this.probing = true
      try {
        await this.look('pinwheel-heartbeat', 'probe')
      } finally {
        this.probing = false
      }
    }
    void go()
    this.probeTimer = setInterval(go, every)
  }

  stop() {
    if (this.probeTimer) clearInterval(this.probeTimer)
    this.probeTimer = null
  }
}
