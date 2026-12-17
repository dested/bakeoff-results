// Talking to Tollgate. Every call is classified by what it lets us conclude, never by what it claims.
export type Charge = { id: string; reference: string; amountCents: number; status: 'paid' | 'refunded' }

/**
 * What a charge request tells us.
 * clean: the request certainly did not take money (busy 429, down 503, never connected).
 * paid: 201, money is there.
 * unsure: anything else (500, silence, a broken connection, even 402) — money may or may not be there.
 */
export type ChargeAnswer =
  | { result: 'paid'; charge: Charge; code: number; ms: number }
  | { result: 'declined'; code: number; ms: number }
  | { result: 'busy' | 'down' | 'unreachable'; code: number; ms: number }
  | { result: 'error' | 'silent' | 'broken' | 'odd'; code: number; ms: number }

export type LookAnswer = { ok: true; charges: Charge[]; ms: number; code: number } | { ok: false; result: string; code: number; ms: number }
export type RefundAnswer = { result: 'refunded' | 'error' | 'silent' | 'down' | 'unreachable' | 'broken' | 'gone' | 'odd'; code: number; ms: number }

export const CHARGE_TIMEOUT_MS = 6_800
export const LOOK_TIMEOUT_MS = 2_500
export const REFUND_TIMEOUT_MS = 4_000

class Gate {
  private n = 0
  private q: (() => void)[] = []
  constructor(private max: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.n >= this.max) await new Promise<void>((r) => this.q.push(r))
    this.n++
    try {
      return await fn()
    } finally {
      this.n--
      this.q.shift()?.()
    }
  }
  get busy() {
    return this.n
  }
  get queued() {
    return this.q.length
  }
}

type Raw = { code: number; body?: unknown; ms: number; failure?: 'silent' | 'unreachable' | 'broken' }

// One set of limits for the whole process (the real desk and any film worlds share them), because the
// HTTP client's connection limit is per process. `./run` also raises that limit well above these.
const CHARGES = new Gate(128)
const LOOKS = new Gate(80)
const REFUNDS = new Gate(24)

export class Tollgate {
  readonly charges = CHARGES
  readonly looks = LOOKS
  readonly refunds = REFUNDS
  constructor(public base: string) {}

  private async call(method: string, path: string, body: unknown, timeout: number): Promise<Raw> {
    const t0 = performance.now()
    try {
      const res = await fetch(this.base + path, {
        method,
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      })
      const text = await res.text()
      let parsed: unknown = null
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
      return { code: res.status, body: parsed, ms: Math.round(performance.now() - t0) }
    } catch (e) {
      const err = e as { name?: string; code?: string }
      const ms = Math.round(performance.now() - t0)
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return { code: 0, failure: 'silent', ms }
      if (err?.code === 'ECONNREFUSED' || err?.code === 'ConnectionRefused') return { code: 0, failure: 'unreachable', ms }
      return { code: 0, failure: 'broken', ms }
    }
  }

  async charge(reference: string, card: string, amountCents: number): Promise<ChargeAnswer> {
    const r = await this.call('POST', '/charges', { reference, card, amountCents }, CHARGE_TIMEOUT_MS)
    if (r.code === 0) return { result: r.failure ?? 'broken', code: 0, ms: r.ms }
    const b = r.body as Partial<Charge> | null
    if (r.code === 201 && b && typeof b.id === 'string') return { result: 'paid', charge: { id: b.id, reference, amountCents: Number(b.amountCents ?? amountCents), status: 'paid' }, code: 201, ms: r.ms }
    if (r.code === 402) return { result: 'declined', code: 402, ms: r.ms }
    if (r.code === 429) return { result: 'busy', code: 429, ms: r.ms }
    if (r.code === 503) return { result: 'down', code: 503, ms: r.ms }
    if (r.code >= 500) return { result: 'error', code: r.code, ms: r.ms }
    return { result: 'odd', code: r.code, ms: r.ms }
  }

  async look(reference: string): Promise<LookAnswer> {
    const r = await this.call('GET', `/charges?reference=${encodeURIComponent(reference)}`, undefined, LOOK_TIMEOUT_MS)
    if (r.code === 200 && Array.isArray(r.body)) {
      const charges = (r.body as Charge[]).filter((c) => c && typeof c.id === 'string' && c.reference === reference)
      return { ok: true, charges, ms: r.ms, code: 200 }
    }
    if (r.code === 0) return { ok: false, result: r.failure ?? 'broken', code: 0, ms: r.ms }
    return { ok: false, result: r.code === 503 ? 'down' : r.code === 429 ? 'busy' : 'error', code: r.code, ms: r.ms }
  }

  async refund(id: string): Promise<RefundAnswer> {
    const r = await this.call('POST', `/charges/${encodeURIComponent(id)}/refund`, undefined, REFUND_TIMEOUT_MS)
    if (r.code === 0) return { result: r.failure ?? 'broken', code: 0, ms: r.ms }
    const b = r.body as { status?: string } | null
    if (r.code === 200 && b?.status === 'refunded') return { result: 'refunded', code: 200, ms: r.ms }
    if (r.code === 404) return { result: 'gone', code: 404, ms: r.ms }
    if (r.code === 503) return { result: 'down', code: 503, ms: r.ms }
    if (r.code >= 500) return { result: 'error', code: r.code, ms: r.ms }
    return { result: 'odd', code: r.code, ms: r.ms }
  }
}
