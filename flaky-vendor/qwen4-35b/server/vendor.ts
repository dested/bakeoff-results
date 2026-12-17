import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { existsSync } from 'node:fs'

export type CallKind = 'ok' | 'timeout' | 'network' | 'http429' | 'http5xx' | 'http503' | 'http4xx' | 'other'

export type CallRecord = { t: number; ok: boolean; ms: number; kind: CallKind; status: number | null }

export type CallResult =
  | { ok: true; status: number; json: unknown }
  | { ok: false; kind: CallKind; status: number | null; code: string | null; error: string }

export async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

export class VendorClient {
  url: string
  calls: CallRecord[] = []
  lastSuccessAt: number | null = null
  lastCallAt: number | null = null
  downSince: number | null = null
  private seq = 0

  constructor(url: string) {
    this.url = url.replace(/\/$/, '')
  }

  private record(rec: CallRecord) {
    this.calls.push(rec)
    if (this.calls.length > 120) this.calls.splice(0, this.calls.length - 120)
    this.lastCallAt = rec.t
    if (rec.ok) {
      this.lastSuccessAt = rec.t
      this.downSince = null
    } else {
      let consecutive = 0
      for (let i = this.calls.length - 1; i >= 0; i--) {
        if (!this.calls[i].ok) consecutive++
        else break
      }
      const recentKinds = this.calls.slice(-6).map((c) => c.kind)
      const hardDown = consecutive >= 3 && (recentKinds.includes('network') || recentKinds.includes('http503'))
      if (hardDown || consecutive >= 5) {
        if (this.downSince === null) {
          const firstFail = this.calls[this.calls.length - consecutive]
          this.downSince = firstFail ? firstFail.t : rec.t
        }
      }
    }
  }

  status(): { state: 'starting' | 'healthy' | 'degraded' | 'down'; consecutiveFailures: number; downSince: number | null } {
    let consecutive = 0
    for (let i = this.calls.length - 1; i >= 0; i--) {
      if (!this.calls[i].ok) consecutive++
      else break
    }
    if (!this.calls.length) return { state: 'starting', consecutiveFailures: 0, downSince: null }
    const recent = this.calls.slice(-8)
    const hardDown = recent.some((c) => c.kind === 'network' || c.kind === 'http503') && consecutive >= 2
    if (hardDown || consecutive >= 5) return { state: 'down', consecutiveFailures: consecutive, downSince: this.downSince }
    if (consecutive >= 2) return { state: 'degraded', consecutiveFailures: consecutive, downSince: this.downSince }
    const window = this.calls.filter((c) => Date.now() - c.t < 60_000)
    const fails = window.filter((c) => !c.ok).length
    if (window.length >= 6 && fails / window.length > 0.35) return { state: 'degraded', consecutiveFailures: consecutive, downSince: this.downSince }
    return { state: 'healthy', consecutiveFailures: consecutive, downSince: this.downSince }
  }

  window() {
    const now = Date.now()
    const w = this.calls.filter((c) => now - c.t < 60_000)
    const out = { calls: w.length, ok: 0, timeout: 0, network: 0, http429: 0, http5xx: 0, http503: 0, http4xx: 0, other: 0, avgMs: 0 }
    let total = 0
    for (const c of w) {
      if (c.ok) out.ok++
      else out[c.kind]++
      total += c.ms
    }
    out.avgMs = w.length ? Math.round(total / w.length) : 0
    return out
  }

  async call(method: string, path: string, body: unknown, timeoutMs: number): Promise<CallResult> {
    const t0 = Date.now()
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    this.seq++
    try {
      const res = await fetch(`${this.url}${path}`, {
        method,
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      })
      clearTimeout(timer)
      let json: unknown = null
      try {
        json = await res.json()
      } catch {
        json = null
      }
      const ms = Date.now() - t0
      let kind: CallKind = 'ok'
      if (!res.ok) {
        if (res.status === 429) kind = 'http429'
        else if (res.status === 503) kind = 'http503'
        else if (res.status >= 500) kind = 'http5xx'
        else if (res.status >= 400) kind = 'http4xx'
        else kind = 'other'
      }
      this.record({ t: Date.now(), ok: res.ok, ms, kind, status: res.status })
      return res.ok ? { ok: true, status: res.status, json } : { ok: false, kind, status: res.status, code: null, error: `HTTP ${res.status}` }
    } catch (err: unknown) {
      clearTimeout(timer)
      const ms = Date.now() - t0
      const e = err as { name?: string; code?: string; message?: string }
      const aborted = e?.name === 'AbortError' || e?.name === 'TimeoutError'
      const code = e?.code ?? null
      const kind: CallKind = aborted ? 'timeout' : 'network'
      this.record({ t: Date.now(), ok: false, ms, kind, status: null })
      return { ok: false, kind, status: null, code, error: e?.message ?? String(err) }
    }
  }

  async charge(reference: string, card: string, amountCents: number, timeoutMs: number): Promise<CallResult> {
    return this.call('POST', '/charges', { reference, card, amountCents }, timeoutMs)
  }

  async chargesFor(reference: string, timeoutMs: number): Promise<CallResult> {
    return this.call('GET', `/charges?reference=${encodeURIComponent(reference)}`, undefined, timeoutMs)
  }

  async refund(chargeId: string, timeoutMs: number): Promise<CallResult> {
    return this.call('POST', `/charges/${encodeURIComponent(chargeId)}/refund`, undefined, timeoutMs)
  }
}

export class VendorProcess {
  child: ChildProcess | null = null
  port = 0
  private dying = false
  constructor(
    private scriptPath: string,
    private dayPath: string,
    private hookUrl: string,
    private onLog?: (line: string) => void
  ) {}

  async start(): Promise<number> {
    if (this.child && !this.child.killed) return this.port
    this.port = await freePort()
    this.dying = false
    this.child = spawn('bun', [this.scriptPath, '--port', String(this.port), '--day', this.dayPath, '--hook', this.hookUrl], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    })
    this.child.stdout?.on('data', (d) => this.onLog?.(`vendor: ${d.toString().trim()}`))
    this.child.stderr?.on('data', (d) => this.onLog?.(`vendor: ${d.toString().trim()}`))
    this.child.on('exit', (code) => {
      this.onLog?.(`vendor exited (${code})`)
      this.child = null
      if (!this.dying) {
        setTimeout(() => {
          if (!this.dying) void this.start().catch(() => undefined)
        }, 500)
      }
    })
    await this.waitReady()
    return this.port
  }

  private async waitReady(timeoutMs = 8000): Promise<void> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/charges?reference=__probe`, { signal: AbortSignal.timeout(1000) })
        if (res.status === 200) return
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 120))
    }
    throw new Error('vendor did not start')
  }

  stop() {
    this.dying = true
    if (this.child) {
      try {
        this.child.kill('SIGTERM')
      } catch {
        /* ignore */
      }
      this.child = null
    }
  }
}

export function resolveVendorScript(root: string): string | null {
  const p = `${root}/vendor/vendor.ts`
  return existsSync(p) ? p : null
}