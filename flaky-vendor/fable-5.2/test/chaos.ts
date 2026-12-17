#!/usr/bin/env bun
// Chaos harness for Pinwheel. Runs Tollgate in-process, storms the service with customers,
// kills it, lets Tollgate get well again and then audits the service against Tollgate's books.
//
//   bun test/chaos.ts [--preset day|clean|awful|outage|liar | --day file.json] [--orders 150] [--seconds 60]
//                     [--kills 3] [--port 4710] [--vendor-port 4711] [--run ./run] [--settle 60]
//                     [--seed 1] [--day-seed n] [--quiet]
import { spawn, type ChildProcess } from 'node:child_process'
import { appendFileSync, closeSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { startVendor, type Charge, type Day } from '../vendor/vendor.ts'

const ROOT = resolve(import.meta.dir, '..')
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- flags
const argv = process.argv.slice(2)
const opt = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const num = (name: string, def: number): number => {
  const v = opt(name)
  if (v === undefined) return def
  const n = Number(v)
  if (!Number.isFinite(n)) {
    console.error(`--${name} needs a number, got ${v}`)
    process.exit(2)
  }
  return n
}
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('bun test/chaos.ts [--preset day|clean|awful|outage|liar | --day file] [--orders 150] [--seconds 60] [--kills 3] [--port 4710] [--vendor-port 4711] [--run ./run] [--settle 60] [--seed 1] [--day-seed n] [--quiet]')
  process.exit(0)
}
const N = Math.max(1, Math.floor(num('orders', 150)))
const S = Math.max(1, num('seconds', 60))
const K = Math.max(0, Math.floor(num('kills', 3)))
const P = num('port', 4710)
const V = num('vendor-port', 4711)
const SETTLE = Math.max(0, num('settle', 60))
const SEED = Math.floor(num('seed', 1))
const QUIET = argv.includes('--quiet')
const RUN = opt('run') ?? './run'
const STORM_MS = S * 1000
/** What the brief promises: a POST is answered within this. */
const POST_LIMIT_MS = 1000
/** 6s for a charge nobody waited for to land + 2s for the list to show it. */
const UNKNOWABLE_MS = 8000

// ---------------------------------------------------------------- days
const zero = (seed: number): Day => ({
  seed,
  charge: { silentPaid: 0, silentNot: 0, errorPaid: 0, errorNot: 0, falseDecline: 0, double: 0, slow: 0, busy: 0 },
  refund: { silentPaid: 0, errorNot: 0 },
  look: { silent: 0, error: 0 },
  events: { lost: 0, twice: 0, wrong: 0, lateMs: 200 },
  down: [],
})
const sampleDay = (): Day => JSON.parse(readFileSync(resolve(ROOT, 'vendor/day.json'), 'utf8'))
/** Down windows are given as shares of the storm, so they scale with --seconds. */
const presets: Record<string, (stormMs: number) => Day> = {
  // Exactly vendor/day.json. Its down window is 60s..85s, so it only bites with --seconds 90 or so.
  day: () => sampleDay(),
  clean: () => zero(1),
  awful: (ms) => ({
    seed: 23,
    charge: { silentPaid: 0.12, silentNot: 0.12, errorPaid: 0.08, errorNot: 0.1, falseDecline: 0.08, double: 0.1, slow: 0.2, busy: 0.1 },
    refund: { silentPaid: 0.25, errorNot: 0.25 },
    look: { silent: 0.1, error: 0.15 },
    events: { lost: 0.4, twice: 0.3, wrong: 0.25, lateMs: 12_000 },
    down: [
      { fromMs: (ms * 10) / 60, toMs: (ms * 22) / 60 },
      { fromMs: (ms * 35) / 60, toMs: (ms * 50) / 60 },
    ],
  }),
  outage: (ms) => ({ ...sampleDay(), down: [{ fromMs: Math.min(8000, ms * 0.2), toMs: Math.max(ms - 5000, ms * 0.6) }] }),
  liar: () => ({
    seed: 37,
    charge: { silentPaid: 0.15, silentNot: 0.02, errorPaid: 0.15, errorNot: 0.02, falseDecline: 0.2, double: 0.2, slow: 0.05, busy: 0.02 },
    refund: { silentPaid: 0.05, errorNot: 0.05 },
    look: { silent: 0.01, error: 0.02 },
    events: { lost: 0.05, twice: 0.1, wrong: 0.5, lateMs: 4000 },
    down: [],
  }),
}
const dayFile = opt('day')
const presetName = dayFile ? basename(dayFile).replace(/\.[^.]*$/, '') : (opt('preset') ?? 'day')
let stormDay: Day
if (dayFile) stormDay = JSON.parse(readFileSync(resolve(process.cwd(), dayFile), 'utf8'))
else {
  const make = presets[presetName]
  if (!make) {
    console.error(`no preset "${presetName}". There are: ${Object.keys(presets).join(', ')}`)
    process.exit(2)
  }
  stormDay = make(STORM_MS)
}
if (opt('day-seed') !== undefined) stormDay.seed = num('day-seed', stormDay.seed)
stormDay.down = stormDay.down.map((d) => ({ fromMs: Math.round(d.fromMs), toMs: Math.round(d.toMs) }))
const cleanDay = zero(stormDay.seed)

const REPORT = `/tmp/chaos-report-${presetName}.json`
const LOG = `/tmp/chaos-service-${presetName}.log`
const BASE = `http://127.0.0.1:${P}`
const VENDOR_URL = `http://127.0.0.1:${V}`

// ---------------------------------------------------------------- seeded luck
function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}
const rnd = mulberry(SEED * 7919 + 13)
const int = (n: number) => Math.floor(rnd() * n)
const pct = (xs: number[], p: number): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))] ?? null
}
const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? '-' : `${(ms / 1000).toFixed(1)}s`)
const millis = (ms: number | null | undefined) => (ms === null || ms === undefined ? '-' : `${Math.round(ms)}ms`)

// ---------------------------------------------------------------- the orders
type Seen = { t: number; status: string; via: string }
type Tracked = { label: string; history: Seen[]; terminal: { status: string; recvAt: number } | null; noMessage: boolean }
type Order = Tracked & {
  i: number
  key: string
  customer: string
  item: string
  card: string
  amountCents: number
  refused: boolean
  /** Ms into the storm when the button is pressed. */
  at: number
  /** Presses a second time this many ms later (0 = at the same moment), or never. */
  twice: number | null
  id: string | null
  /** Other ids the service gave out for the same key. */
  aliases: string[]
  acceptedAt: number | null
  presses: number
  unanswered: number
  missingPolls: number
  restartsAtAccept: number
  final: string
}
const runTag = `${Date.now().toString(36)}${SEED.toString(36)}`
const digits = (n: number) => Array.from({ length: n }, () => int(10)).join('')
const goodCard = () => `${digits(12)}${1 + int(9)}${digits(3)}`
const amount = () => 900 + int(9001)
/** A few cards with a fixed amount that several orders share: Tollgate must still see separate orders. */
const shared = [
  { card: goodCard(), amountCents: amount() },
  { card: goodCard(), amountCents: amount() },
  { card: `${digits(12)}0000`, amountCents: amount() },
]
const names = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hana', 'Ike', 'Jo', 'Kit', 'Lou']
const items = ['pinwheel-red', 'pinwheel-blue', 'pinwheel-gold', 'kite', 'windsock', 'spinner']
const span = STORM_MS * 0.96
const bursts = Array.from({ length: Math.max(1, Math.round(N / 7)) }, () => rnd() * span)
const arrivals = Array.from({ length: N }, () => (rnd() < 0.7 ? Math.min(span, (bursts[int(bursts.length)] ?? 0) + rnd() * rnd() * 700) : rnd() * span)).sort((a, b) => a - b)
const orders: Order[] = arrivals.map((at, i) => {
  const pool = rnd() < 0.15 || i < 4 ? shared[i < 4 ? i % 2 : int(shared.length)] : undefined
  const refused = pool ? pool.card.endsWith('0000') : rnd() < 0.15
  const card = pool ? pool.card : refused ? `${digits(12)}0000` : goodCard()
  const amountCents = pool ? pool.amountCents : amount()
  const twice = rnd() < 0.2 ? (rnd() < 0.5 ? 0 : 100 + int(1400)) : null
  return {
    i, key: `k${i}-${runTag}`, customer: `${names[int(names.length)]} #${i}`, item: items[int(items.length)] ?? 'kite', card, amountCents, refused, at: Math.round(at), twice,
    id: null, aliases: [], acceptedAt: null, presses: 0, unanswered: 0, missingPolls: 0, restartsAtAccept: 0, final: 'never accepted',
    label: `order #${i}`, history: [], terminal: null, noMessage: false,
  }
})
const byKey = new Map(orders.map((o) => [o.key, o]))
const byId = new Map<string, Order>()
/** Orders in the service's list that are not ours (from an earlier run, say). */
const foreign = new Map<string, Tracked & { key: unknown }>()

// ---------------------------------------------------------------- findings
type Finding = { kind: string; order: number | null; key: string | null; id: string | null; at: number; detail: string; count: number }
const violations: Finding[] = []
const warnings: Finding[] = []
const found = new Map<string, Finding>()
const shownLive = new Map<string, number>()
let t0 = Date.now()
const now = () => Date.now() - t0
function note(list: Finding[], tag: string, kind: string, o: Order | null, detail: string, dedupe?: string) {
  const k = `${tag}|${kind}|${o ? o.i : (dedupe ?? detail)}`
  const had = found.get(k)
  if (had) return void had.count++
  const f: Finding = { kind, order: o ? o.i : null, key: o ? o.key : null, id: o ? o.id : null, at: now(), detail, count: 1 }
  found.set(k, f)
  list.push(f)
  if (QUIET || tag !== 'V') return
  const n = (shownLive.get(kind) ?? 0) + 1
  shownLive.set(kind, n)
  if (n <= 3) console.log(`  [${secs(now())}] VIOLATION ${kind}: ${o ? `order #${o.i} ` : ''}${detail}`)
  else if (n === 4) console.log(`  [${secs(now())}] VIOLATION ${kind}: more of these, see the report at the end`)
}
const violation = (kind: string, o: Order | null, detail: string, dedupe?: string) => note(violations, 'V', kind, o, detail, dedupe)
const warning = (kind: string, o: Order | null, detail: string, dedupe?: string) => note(warnings, 'W', kind, o, detail, dedupe)

// ---------------------------------------------------------------- Tollgate, with a tap on its door
type Ask = { at: number; answeredAt: number | null; code: number | null }
const asks = new Map<string, Ask[]>()
const traffic: Record<string, Record<string, number>> = { charge: {}, look: {}, refund: {}, other: {} }
/** Counts what the service asks Tollgate. Changes nothing about what Tollgate does. */
function tapServe(): () => void {
  const bun = Bun as unknown as { serve: (o: Record<string, unknown>) => unknown }
  const real = bun.serve
  try {
    bun.serve = (o) =>
      real.call(Bun, {
        ...o,
        fetch: async (req: Request, srv: unknown) => {
          const path = new URL(req.url).pathname
          const kind = req.method === 'POST' && path === '/charges' ? 'charge' : req.method === 'POST' && path.endsWith('/refund') ? 'refund' : req.method === 'GET' ? 'look' : 'other'
          let ask: Ask | null = null
          if (kind === 'charge') {
            const said: unknown = await req.clone().json().catch(() => null)
            if (typeof said === 'object' && said !== null && 'reference' in said) {
              ask = { at: Date.now(), answeredAt: null, code: null }
              const ref = String(said.reference)
              asks.set(ref, [...(asks.get(ref) ?? []), ask])
            }
          }
          const res: Response = await (o.fetch as (r: Request, s: unknown) => Promise<Response>)(req, srv)
          const bucket = traffic[kind] ?? (traffic[kind] = {})
          bucket[res.status] = (bucket[res.status] ?? 0) + 1
          if (ask) {
            ask.answeredAt = Date.now()
            ask.code = res.status
          }
          return res
        },
      })
  } catch {
    return () => undefined
  }
  return () => {
    try {
      bun.serve = real
    } catch {}
  }
}

// ---------------------------------------------------------------- the service under test
const [runCmd = './run', ...runArgs] = RUN.trim().split(/\s+/)
const command = runCmd.includes('/') ? resolve(ROOT, runCmd) : runCmd
let child: ChildProcess | null = null
let starts = 0
let restarts = 0
let stopping = false
let selfDeaths = 0
function startService() {
  starts++
  appendFileSync(LOG, `\n--- chaos: start #${starts} at ${new Date().toISOString()} (t=${secs(now())}) ---\n`)
  const fd = openSync(LOG, 'a')
  const c = spawn(command, [...runArgs, '--port', String(P), '--vendor', VENDOR_URL], { cwd: ROOT, detached: true, stdio: ['ignore', fd, fd] })
  closeSync(fd)
  child = c
  c.on('error', (e) => {
    if (child === c) fatal(`cannot start the service (${command}): ${e.message}`)
  })
  c.on('exit', (code, signal) => {
    if (child !== c || stopping) return
    // Nobody killed it: it fell over by itself.
    child = null
    violation('service-died', null, `the service exited by itself (code ${code}, signal ${signal}); see ${LOG}`, `death ${++selfDeaths}`)
    if (selfDeaths <= 5) setTimeout(() => stopping || child || startService(), 500)
  })
}
function killService() {
  const c = child
  child = null
  if (!c?.pid) return
  try {
    process.kill(-c.pid, 'SIGKILL')
  } catch {
    try {
      c.kill('SIGKILL')
    } catch {}
  }
}
type Answer = { answered: true; status: number; json: any; ms: number; sentAt: number; recvAt: number } | { answered: false; error: string; timedOut: boolean; ms: number; sentAt: number; recvAt: number }
async function http(method: string, path: string, body: unknown, timeoutMs: number): Promise<Answer> {
  const sentAt = Date.now()
  const began = performance.now()
  try {
    const res = await fetch(BASE + path, { method, headers: body === undefined ? undefined : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) })
    const text = await res.text()
    let json: unknown = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { answered: true, status: res.status, json, ms: performance.now() - began, sentAt, recvAt: Date.now() }
  } catch (e) {
    const name = e instanceof Error ? e.name : ''
    return { answered: false, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e), timedOut: name === 'TimeoutError' || name === 'AbortError', ms: performance.now() - began, sentAt, recvAt: Date.now() }
  }
}
async function waitReady(maxMs: number): Promise<number | null> {
  const began = Date.now()
  while (Date.now() - began < maxMs && !stopping) {
    const r = await http('GET', '/api/orders', undefined, 1500)
    if (r.answered && r.status === 200) return Date.now() - began
    await sleep(100)
  }
  return null
}

// ---------------------------------------------------------------- watching statuses
const STATUSES = new Set(['working', 'paid', 'failed'])
function observe(o: Tracked, status: unknown, sentAt: number, recvAt: number, via: string) {
  const mine = 'i' in o ? (o as Order) : null
  if (typeof status !== 'string' || !STATUSES.has(status)) return violation('unknown-status', mine, `${o.label}: ${via} gave status ${JSON.stringify(status)}`, `${o.label}`)
  if (o.history[o.history.length - 1]?.status !== status) o.history.push({ t: recvAt - t0, status, via })
  if (!o.terminal) {
    if (status !== 'working') o.terminal = { status, recvAt }
    return
  }
  if (o.terminal.status === status) return
  // "working" in an answer that was asked for before we heard "paid" is only an old answer arriving late.
  if (status === 'working' && sentAt < o.terminal.recvAt) return
  violation('terminal-changed', mine, `${mine ? '' : `${o.label}: `}was ${o.terminal.status} at ${secs(o.terminal.recvAt - t0)}, then ${via} said ${status} at ${secs(recvAt - t0)} (${restarts} restart(s) so far)`, `${o.label}`)
}
function checkEntry(e: any, r: { sentAt: number; recvAt: number }, via: string) {
  const id = String(e.id)
  let o: Tracked | undefined = byId.get(id)
  const mine = byId.get(id) ?? null
  if (mine) {
    if (e.key !== mine.key) violation('id-key-mismatch', mine, `${via}: id ${id} has key ${JSON.stringify(e.key)}, but it was given out for key ${mine.key}`)
  } else {
    const owner = typeof e.key === 'string' ? byKey.get(e.key) : undefined
    if (owner?.id && owner.id !== id) {
      violation('id-key-mismatch', owner, `${via}: key ${owner.key} is order ${owner.id} and also order ${id}`)
      if (!owner.aliases.includes(id)) owner.aliases.push(id)
    }
    // Ours but not answered yet (the POST is still in the air or died with the service), or not ours at all.
    let f = foreign.get(id)
    if (!f) foreign.set(id, (f = { label: `order ${id}`, key: e.key, history: [], terminal: null, noMessage: false }))
    o = f
  }
  if (!o) return
  if ((typeof e.message !== 'string' || !e.message.trim()) && !o.noMessage) {
    o.noMessage = true
    violation('no-message', mine, `${o.label}: ${via} gave message ${JSON.stringify(e.message)} with status ${JSON.stringify(e.status)}`, o.label)
  }
  observe(o, e.status, r.sentAt, r.recvAt, via)
}

let pollsOk = 0
let pollsFailed = 0
let slowGets = 0
let slowestGet = 0
let rotate = 0
let lastList: Set<string> | null = null
async function pollOnce(spots: number): Promise<boolean> {
  const r = await http('GET', '/api/orders', undefined, 3000)
  if (!r.answered) return (pollsFailed++, false)
  if (r.status !== 200 || !Array.isArray(r.json)) return (violation('bad-list', null, `GET /api/orders answered ${r.status} and no list`, 'bad-list'), false)
  pollsOk++
  slowestGet = Math.max(slowestGet, r.ms)
  if (r.ms > POST_LIMIT_MS) slowGets++
  const seen = new Set<string>()
  for (const e of r.json) {
    if (typeof e !== 'object' || e === null || e.id === undefined || e.id === null || e.id === '') {
      violation('bad-list', null, `GET /api/orders has an entry without an id: ${JSON.stringify(e)?.slice(0, 120)}`, 'no-id')
      continue
    }
    const id = String(e.id)
    if (seen.has(id)) violation('bad-list', null, `GET /api/orders lists id ${id} twice`, `twice ${id}`)
    seen.add(id)
    checkEntry(e, r, 'list')
  }
  lastList = seen
  for (const o of orders) {
    if (!o.id || o.acceptedAt === null || o.acceptedAt >= r.sentAt || seen.has(o.id)) continue
    o.missingPolls++
    violation('lost-from-list', o, `accepted at ${secs(o.acceptedAt - t0)} as ${o.id}, missing from GET /api/orders at ${secs(now())} (${restarts - o.restartsAtAccept} restart(s) in between, last seen ${o.history[o.history.length - 1]?.status ?? 'never'})`)
  }
  const have = orders.filter((o) => o.id)
  for (let k = 0; k < spots && k < have.length; k++) {
    const o = have[rotate++ % have.length]
    if (!o?.id || o.acceptedAt === null) continue
    const g = await http('GET', `/api/orders/${encodeURIComponent(o.id)}`, undefined, 3000)
    if (!g.answered) break
    if (g.ms > POST_LIMIT_MS) slowGets++
    if (o.acceptedAt >= g.sentAt) continue
    if (g.status === 404) violation('lost-404', o, `accepted at ${secs(o.acceptedAt - t0)} as ${o.id}, GET /api/orders/${o.id} says 404 at ${secs(now())} (${restarts - o.restartsAtAccept} restart(s) in between)`)
    else if (g.status !== 200 || typeof g.json !== 'object' || g.json === null) violation('bad-get', o, `GET /api/orders/${o.id} answered ${g.status}`)
    else if (String(g.json.id) !== o.id) violation('id-key-mismatch', o, `GET /api/orders/${o.id} gave id ${JSON.stringify(g.json.id)}`)
    else checkEntry(g.json, g, 'get')
  }
  return true
}

// ---------------------------------------------------------------- customers
const postMs: number[] = []
let slowestPost = { ms: 0, order: -1, at: 0 }
let postsUnanswered = 0
async function press(o: Order, why: string) {
  const body = { key: o.key, customer: o.customer, item: o.item, card: o.card, amountCents: o.amountCents }
  while (!stopping) {
    o.presses++
    const r = await http('POST', '/api/orders', body, 5000)
    if (stopping) return
    if (!r.answered) {
      // Down or mid-restart: a customer keeps trying. Saying nothing for 5s while up is the service's fault.
      o.unanswered++
      postsUnanswered++
      if (r.timedOut) violation('post-no-answer', o, `POST /api/orders (${why}) got no answer in ${millis(r.ms)}`)
      await sleep(300)
      continue
    }
    postMs.push(r.ms)
    if (r.ms > slowestPost.ms) slowestPost = { ms: r.ms, order: o.i, at: r.sentAt - t0 }
    if (r.ms > POST_LIMIT_MS) violation('slow-post', o, `POST /api/orders (${why}) took ${millis(r.ms)} at ${secs(r.sentAt - t0)}`)
    const id = r.json && typeof r.json === 'object' && r.json.id !== undefined && r.json.id !== null && r.json.id !== '' ? String(r.json.id) : null
    if (r.status < 200 || r.status >= 300 || id === null) {
      violation('bad-post-answer', o, `POST /api/orders (${why}) answered ${r.status} ${JSON.stringify(r.json)?.slice(0, 100)} at ${secs(r.sentAt - t0)}`)
      await sleep(300)
      continue
    }
    if (o.id === null) {
      o.id = id
      o.acceptedAt = r.recvAt
      o.restartsAtAccept = restarts
      byId.set(id, o)
      const f = foreign.get(id)
      if (f) {
        // It was in the list before we got our answer: keep what was seen.
        foreign.delete(id)
        o.history.push(...f.history)
        o.terminal = f.terminal
        if (f.key !== o.key) violation('id-key-mismatch', o, `id ${id} was listed with key ${JSON.stringify(f.key)} before it was given out for ${o.key}`)
      }
    } else if (o.id !== id) {
      violation('different-id', o, `same key, different order: first ${o.id}, then ${id} (${why}, ${restarts - o.restartsAtAccept} restart(s) in between)`)
      if (!o.aliases.includes(id)) o.aliases.push(id)
    }
    if (o.id === id) observe(o, r.json.status, r.sentAt, r.recvAt, `POST (${why})`)
    return
  }
}
async function customer(o: Order) {
  await sleep(Math.max(0, t0 + o.at - Date.now()))
  if (o.twice === null) return press(o, 'first press')
  if (o.twice === 0) return void (await Promise.all([press(o, 'first press'), press(o, 'second press, same moment')]))
  const first = press(o, 'first press')
  await sleep(o.twice)
  await Promise.all([first, press(o, `second press, ${o.twice}ms later`)])
}

// ---------------------------------------------------------------- kills
type Kill = { at: number; downMs: number; readyMs: number | null }
const kills: Kill[] = []
const slot = (STORM_MS * 0.75) / Math.max(1, K)
const killPlan = Array.from({ length: K }, (_, k) => ({ at: STORM_MS * 0.1 + slot * (k + 0.1 + rnd() * 0.8), downMs: 300 + int(1700) }))
async function killer() {
  for (const plan of killPlan) {
    await sleep(Math.max(0, t0 + plan.at - Date.now()))
    if (stopping) return
    const k: Kill = { at: now(), downMs: plan.downMs, readyMs: null }
    kills.push(k)
    if (!QUIET) console.log(`  [${secs(now())}] kill -9, back in ${plan.downMs}ms`)
    killService()
    restarts++
    await sleep(plan.downMs)
    if (stopping) return
    startService()
    k.readyMs = await waitReady(20_000)
    if (k.readyMs === null) violation('no-comeback', null, `no answer from GET /api/orders within 20s of restart #${restarts}`, `comeback ${restarts}`)
    // A few customers who already have an order press again after the restart: it has to be the same order.
    const have = orders.filter((o) => o.id)
    for (let n = 0; n < 5 && have.length; n++) {
      const o = have[int(have.length)]
      if (o) void press(o, `pressed again after restart #${restarts}`)
    }
  }
}

// ---------------------------------------------------------------- ending
let vendor: ReturnType<typeof startVendor> | null = null
let cleaned = false
function cleanup() {
  if (cleaned) return
  cleaned = true
  stopping = true
  killService()
  try {
    vendor?.stop()
  } catch {}
}
function fatal(why: string): never {
  console.error(`chaos: ${why}`)
  cleanup()
  process.exit(2)
}
process.on('exit', cleanup)
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => (cleanup(), process.exit(130)))
process.on('uncaughtException', (e) => (console.error('chaos: uncaught', e), cleanup(), process.exit(2)))
process.on('unhandledRejection', (e) => (console.error('chaos: unhandled', e), cleanup(), process.exit(2)))

// ---------------------------------------------------------------- the run
async function main() {
  writeFileSync(LOG, `chaos ${new Date().toISOString()} preset ${presetName}\n`)
  const untap = tapServe()
  try {
    vendor = startVendor({ port: V, day: zero(stormDay.seed), hook: `${BASE}/vendor/events` })
  } catch (e) {
    fatal(`cannot start Tollgate on port ${V}: ${e instanceof Error ? e.message : e}`)
  }
  untap()
  if (!QUIET) {
    console.log(`Pinwheel chaos: preset ${presetName}, ${N} orders over ${S}s, ${K} kill(s), settle ${SETTLE}s, seed ${SEED}`)
    console.log(`  service: ${command} ${[...runArgs, '--port', P, '--vendor', VENDOR_URL].join(' ')}   log: ${LOG}`)
    console.log(`  Tollgate down: ${stormDay.down.filter((d) => d.fromMs < STORM_MS).map((d) => `${secs(d.fromMs)}-${secs(Math.min(d.toMs, STORM_MS))}`).join(', ') || 'never'}`)
  }
  // Is somebody else already on the port? Then we would be judging the wrong service.
  const squatter = await http('GET', '/api/orders', undefined, 1000)
  if (squatter.answered) fatal(`something already answers on port ${P}; stop it or use --port`)
  startService()
  const boot = await waitReady(30_000)
  if (boot === null) fatal(`the service did not answer GET /api/orders within 30s; see ${LOG}`)
  const before = await http('GET', '/api/orders', undefined, 3000)
  const preexisting = before.answered && Array.isArray(before.json) ? before.json.length : 0

  // The storm.
  t0 = Date.now()
  vendor.newDay(stormDay)
  let polling = true
  const poller = (async () => {
    while (polling) {
      const began = Date.now()
      await pollOnce(3)
      await sleep(Math.max(20, 250 - (Date.now() - began)))
    }
  })()
  const tally = () => {
    const c = { paid: 0, failed: 0, working: 0, waiting: 0 }
    for (const o of orders) {
      if (!o.id) c.waiting++
      else if (o.terminal?.status === 'paid') c.paid++
      else if (o.terminal?.status === 'failed') c.failed++
      else c.working++
    }
    return c
  }
  const ticker = setInterval(() => {
    if (QUIET) return
    const c = tally()
    const t = now()
    const isDown = t < STORM_MS && stormDay.down.some((d) => t >= d.fromMs && t < d.toMs)
    console.log(`  [${secs(t)}] ${t < STORM_MS ? 'storm ' : 'settle'} pressed ${orders.filter((o) => o.presses).length}/${N}  paid ${c.paid} failed ${c.failed} working ${c.working} not accepted ${orders.filter((o) => o.presses && !o.id).length}  charges ${vendor?.books().length}${isDown ? '  (Tollgate down)' : ''}${child ? '' : '  (service dead)'}`)
  }, 5000)
  for (const o of orders) void customer(o)
  void killer()
  await sleep(Math.max(0, t0 + STORM_MS - Date.now()))

  // Tollgate is well again.
  vendor.newDay(cleanDay)
  const wellAt = Date.now()
  if (!QUIET) console.log(`  [${secs(now())}] Tollgate is well again; ${SETTLE}s to come right`)
  const deadline = wellAt + SETTLE * 1000
  const done = () => orders.every((o) => o.id && o.terminal)
  while (!done() && Date.now() < deadline) await sleep(100)
  const settledMs = done() ? Date.now() - wellAt : null
  const atDeadline = tally()
  if (!QUIET) console.log(`  [${secs(now())}] ${settledMs === null ? `not settled after ${SETTLE}s` : `settled ${secs(settledMs)} after Tollgate got well`}; 3s for late refunds, then the audit`)
  await sleep(3000)
  polling = false
  await poller
  clearInterval(ticker)
  lastList = null
  const lastOk = (await pollOnce(0)) || (await sleep(500), await pollOnce(0))
  const listed: Set<string> | null = lastOk ? lastList : null
  stopping = true

  // The audit, against what Tollgate really did.
  const books: Charge[] = vendor.books()
  const byRef = new Map<string, Charge[]>()
  for (const c of books) byRef.set(c.reference, [...(byRef.get(c.reference) ?? []), c])
  const known = new Set<string>([...foreign.keys()])
  for (const o of orders) for (const id of [o.id, ...o.aliases]) if (id) known.add(id)
  for (const [ref, cs] of byRef) if (!known.has(ref)) violation('unknown-reference', null, `${cs.length} charge(s), ${cs.filter((c) => c.status === 'paid').length} still paid, for reference ${JSON.stringify(ref)}, which is no order's id`, `ref ${ref}`)

  const toTerminal: number[] = []
  const extraHeld: number[] = []
  let multi = 0
  let impliedRequests = 0
  for (const cs of byRef.values()) impliedRequests += Math.max(...cs.map((c) => c.request))
  const final = { paid: 0, failed: 0, working: 0, gone: 0, 'never accepted': 0 } as Record<string, number>
  const orderReports = orders.map((o) => {
    const ids = [o.id, ...o.aliases].filter((x): x is string => !!x)
    const cs = ids.flatMap((id) => byRef.get(id) ?? [])
    const paid = cs.filter((c) => c.status === 'paid')
    const refunded = cs.filter((c) => c.status === 'refunded')
    const last = o.history[o.history.length - 1]?.status ?? 'working'
    o.final = !o.id ? 'never accepted' : listed && !listed.has(o.id) ? 'gone' : (o.terminal?.status ?? last)
    final[o.final] = (final[o.final] ?? 0) + 1
    const money = `${cs.length} charge(s): ${paid.length} paid, ${refunded.length} refunded`
    if (!o.id) violation('never-accepted', o, `pressed ${o.presses} time(s) from ${secs(o.at)}, never got an id`)
    if (o.id && o.acceptedAt !== null && o.terminal) toTerminal.push(Math.max(0, o.terminal.recvAt - o.acceptedAt))
    if (o.id && o.final !== 'gone' && (!o.terminal || o.terminal.recvAt > deadline + 500))
      violation('not-finished', o, o.terminal ? `only became ${o.terminal.status} ${secs(o.terminal.recvAt - deadline)} after the ${SETTLE}s were up` : `still working ${SETTLE}s after Tollgate got well (accepted at ${secs((o.acceptedAt ?? t0) - t0)}; ${money})`)
    if (o.final === 'paid') {
      if (paid.length === 0) violation('paid-for-nothing', o, `says paid, Tollgate holds no money for ${ids.join(', ')} (${money})`)
      if (o.refused) violation('refused-card-paid', o, `card ${o.card} is always refused, yet the order says paid`)
    }
    if (paid.length > 1) violation('paid-twice', o, `Tollgate holds ${paid.length} payments (${paid.map((c) => `${c.id} req ${c.request}`).join(', ')}) for an order that is ${o.final}`)
    if (o.final === 'failed') {
      if (paid.length > 0) violation('failed-but-charged', o, `says failed, Tollgate still holds ${paid.map((c) => c.id).join(', ')}`)
      if (!o.refused) violation('good-card-failed', o, `card ${o.card} has money, yet the order says failed (${money})`)
      if (cs.length > 0 && paid.length === 0) warning('took-and-gave-back', o, `took money from a refused order and gave it back (${money})`)
    }
    if (o.final === 'gone' && paid.length > 0) violation('money-for-lost-order', o, `the order is gone from the service, Tollgate still holds ${paid.map((c) => c.id).join(', ')}`)
    for (const c of cs) if (c.amountCents !== o.amountCents || c.card !== o.card) violation('wrong-charge', o, `charge ${c.id} is ${c.amountCents} cents on ${c.card}, the order was ${o.amountCents} cents on ${o.card}`)
    for (const id of ids) {
      const reqs = [...new Set((byRef.get(id) ?? []).map((c) => c.request))].sort((a, b) => a - b)
      if (reqs.length > 1)
        violation('asked-twice', o, `asked for money again while the first ask could still have taken it: reference ${id} has charges from requests ${reqs.join(' and ')} (${(byRef.get(id) ?? []).map((c) => `${c.id} req ${c.request} ${c.status} at ${secs(c.at - t0)}`).join('; ')})`)
    }
    if (cs.length > 1) {
      multi++
      for (const c of refunded) extraHeld.push(c.changedAt - c.at)
    }
    // Not a rule, a smell: a second ask while nobody could know what the first one did.
    for (const id of ids) {
      const list = asks.get(id) ?? []
      for (let b = 1; b < list.length; b++) {
        const B = list[b]
        const risky = list.slice(0, b).find((A) => B && B.at - A.at < UNKNOWABLE_MS && !(A.answeredAt !== null && A.answeredAt <= B.at && (A.code === 429 || A.code === 503 || A.code === 400)))
        if (B && risky) warning('early-re-ask', o, `asked Tollgate again ${millis(B.at - risky.at)} after an ask that ${risky.answeredAt !== null && risky.answeredAt <= B.at ? `was answered ${risky.code}` : 'had no answer yet'}; it can still take money for up to 6s and hide it for 2s more`)
      }
    }
    return {
      i: o.i, key: o.key, id: o.id, aliases: o.aliases, card: o.card, amountCents: o.amountCents, expected: o.refused ? 'failed' : 'paid', final: o.final,
      pressedAt: o.at, acceptedAt: o.acceptedAt === null ? null : o.acceptedAt - t0, terminalAt: o.terminal ? o.terminal.recvAt - t0 : null, presses: o.presses, unanswered: o.unanswered,
      history: o.history, asks: ids.flatMap((id) => (asks.get(id) ?? []).map((a) => ({ reference: id, at: a.at - t0, answeredAfterMs: a.answeredAt === null ? null : a.answeredAt - a.at, code: a.code }))),
      charges: cs.map((c) => ({ id: c.id, reference: c.reference, request: c.request, status: c.status, amountCents: c.amountCents, at: c.at - t0, changedAt: c.changedAt - t0 })),
    }
  })
  if (!lastOk) violation('no-final-list', null, 'the service did not answer the last GET /api/orders, so the audit used the last statuses seen', 'final')
  // A second id for one of our keys is already a violation; what is left is truly not ours.
  for (const o of orders) for (const id of o.aliases) foreign.delete(id)
  const foreignOpen = [...foreign.values()].filter((f) => !f.terminal).length
  // Ours by key, but the POST that made them was never answered with that id (it died in a kill, say).
  const unanswered = [...foreign.entries()].filter(([id, f]) => typeof f.key === 'string' && byKey.has(f.key) && !(listed?.has(id) ?? true)).length
  if (foreign.size) warning('foreign-orders', null, `${foreign.size} listed order(s) this run never got an id for: ${preexisting} were there before the storm (an earlier run's state?), ${unanswered} had one of this run's keys, were listed before their POST was answered and are gone now; ${foreignOpen} never seen finished`, 'foreign')
  if (slowGets) warning('slow-get', null, `${slowGets} GET(s) took over ${POST_LIMIT_MS}ms (slowest list ${millis(slowestGet)})`, 'slow-get')

  const stats = {
    orders: N, accepted: orders.filter((o) => o.id).length, final, atSettleDeadline: atDeadline,
    settledMs, settleLimitMs: SETTLE * 1000,
    timeToTerminalMs: { p50: pct(toTerminal, 50), p95: pct(toTerminal, 95), max: pct(toTerminal, 100), counted: toTerminal.length },
    posts: { answered: postMs.length, unanswered: postsUnanswered, p50: pct(postMs, 50), p95: pct(postMs, 95), max: pct(postMs, 100), slowest: slowestPost, overLimit: postMs.filter((m) => m > POST_LIMIT_MS).length },
    polls: { ok: pollsOk, failed: pollsFailed, slowGets, slowestListMs: slowestGet },
    books: { charges: books.length, paid: books.filter((c) => c.status === 'paid').length, refunded: books.filter((c) => c.status === 'refunded').length, references: byRef.size, ordersWithSeveralCharges: multi, extraChargeHeldMs: { p50: pct(extraHeld, 50), max: pct(extraHeld, 100), counted: extraHeld.length }, chargeRequestsImplied: impliedRequests },
    tollgateTraffic: traffic,
    chargeAsksSeen: [...asks.values()].reduce((n, a) => n + a.length, 0),
    kills, starts, foreignOrders: foreign.size,
  }
  const kinds = (list: Finding[]) => {
    const m = new Map<string, Finding[]>()
    for (const f of list) m.set(f.kind, [...(m.get(f.kind) ?? []), f])
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length)
  }
  const report = {
    preset: presetName, ok: violations.length === 0, startedAt: new Date(t0).toISOString(),
    args: { orders: N, seconds: S, kills: K, port: P, vendorPort: V, run: RUN, settle: SETTLE, seed: SEED },
    day: stormDay, cleanDay, stats,
    violationKinds: Object.fromEntries(kinds(violations).map(([k, v]) => [k, v.length])), warningKinds: Object.fromEntries(kinds(warnings).map(([k, v]) => [k, v.length])),
    violations, warnings, orders: orderReports, foreign: [...foreign.entries()].map(([id, f]) => ({ id, key: f.key, history: f.history })), serviceLog: LOG,
  }
  writeFileSync(REPORT, `${JSON.stringify(report, null, 1)}\n`)

  // The short version.
  const out: string[] = []
  const show = (title: string, list: Finding[]) => {
    for (const [kind, fs] of kinds(list)) {
      out.push(`  ${title} ${kind} x${fs.length}`)
      for (const f of fs.slice(0, 3)) out.push(`      ${f.order === null ? '' : `#${f.order} `}${f.detail}${f.count > 1 ? `  (seen ${f.count} times)` : ''}`)
      if (fs.length > 3) out.push(`      ... and ${fs.length - 3} more`)
    }
  }
  out.push('')
  out.push(`==== Pinwheel chaos: ${presetName} | ${N} orders in ${S}s | ${K} kill(s) | seed ${SEED} | ${RUN} ====`)
  out.push(violations.length ? `RESULT: FAIL, ${violations.length} violation(s) of ${kinds(violations).length} kind(s)` : 'RESULT: PASS, no violations')
  show('VIOLATION', violations)
  show('warning', warnings)
  out.push(`orders    accepted ${stats.accepted}/${N} | paid ${final.paid} failed ${final.failed} working ${final.working} gone ${final.gone} never accepted ${final['never accepted']} | should be: paid ${orders.filter((o) => !o.refused).length} failed ${orders.filter((o) => o.refused).length}`)
  out.push(`settle    ${settledMs === null ? `NOT settled within ${SETTLE}s (at the limit: paid ${atDeadline.paid} failed ${atDeadline.failed} working ${atDeadline.working} not accepted ${atDeadline.waiting})` : `everything terminal ${secs(settledMs)} after Tollgate got well (limit ${SETTLE}s)`}`)
  out.push(`terminal  time from accepted: p50 ${secs(stats.timeToTerminalMs.p50)} p95 ${secs(stats.timeToTerminalMs.p95)} max ${secs(stats.timeToTerminalMs.max)} (${toTerminal.length} orders)`)
  out.push(`POST      ${postMs.length} answered: p50 ${millis(stats.posts.p50)} p95 ${millis(stats.posts.p95)} slowest ${millis(slowestPost.ms)}${slowestPost.order >= 0 ? ` (#${slowestPost.order} at ${secs(slowestPost.at)})` : ''} | over ${POST_LIMIT_MS}ms: ${stats.posts.overLimit} | unanswered while down: ${postsUnanswered}`)
  out.push(`books     ${books.length} charge(s): ${stats.books.paid} paid, ${stats.books.refunded} refunded | orders with 2+ charges: ${multi} | extra charge held before refund: p50 ${secs(stats.books.extraChargeHeldMs.p50)} max ${secs(stats.books.extraChargeHeldMs.max)} | charge requests implied by the books: ${impliedRequests}`)
  const codes = (k: string) => Object.entries(traffic[k] ?? {}).map(([c, n]) => `${c}:${n}`).join(' ') || 'none'
  out.push(`Tollgate  charge asks ${codes('charge')} | looks ${codes('look')} | refunds ${codes('refund')}`)
  out.push(`kills     ${kills.map((k) => `at ${secs(k.at)} down ${millis(k.downMs)} ready ${k.readyMs === null ? 'NEVER' : `+${millis(k.readyMs)}`}`).join(' | ') || 'none'} | polls ${pollsOk} ok, ${pollsFailed} unanswered`)
  out.push(`files     ${REPORT}   ${LOG}`)
  console.log(out.join('\n'))
  cleanup()
  process.exit(violations.length ? 1 : 0)
}
void main()
