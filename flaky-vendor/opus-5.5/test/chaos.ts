#!/usr/bin/env bun
/**
 * Chaos / acceptance test for the order service: a windy Saturday against Tollgate.
 *
 *   bun test/chaos.ts [--day path] [--harsh] [--orders N] [--minutes M] [--kills K] [--port P]
 *
 * Starts Tollgate (vendor/vendor.ts) and the service (./run) with a fresh data dir, sends bursty orders
 * (some pressed twice), kill -9s and restarts the service, watches every status it reports, lets things
 * settle, then holds every order against Tollgate's books. Exits 1 on any violation.
 */
import { accessSync, closeSync, constants, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// ─── Settings ───────────────────────────────────────────────────────────────
const USAGE = 'bun test/chaos.ts [--day path] [--harsh] [--orders N] [--minutes M] [--kills K] [--port P]'
const ROOT = resolve(import.meta.dir, '..')
const argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--harsh') continue
  if (['--day', '--orders', '--minutes', '--kills', '--port'].includes(argv[i]!) && argv[i + 1] !== undefined) { i++; continue }
  console.log(`usage: ${USAGE}`)
  process.exit(argv[i] === '--help' || argv[i] === '-h' ? 0 : 2)
}
const opt = (name: string) => { const i = argv.indexOf(`--${name}`); return i < 0 ? undefined : argv[i + 1] }
function num(name: string, def: number): number {
  const n = Number(opt(name) ?? def)
  if (!Number.isFinite(n) || n < 0) { console.error(`--${name} wants a number\nusage: ${USAGE}`); process.exit(2) }
  return n
}
function freePort(): number {
  const s = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response() })
  const port = Number(s.port)
  s.stop(true)
  return port
}

const STAMP = Date.now()
const ORDERS = Math.round(num('orders', 300)), RUN_MS = num('minutes', 2) * 60_000, KILLS = Math.round(num('kills', 4))
const P = opt('port') ? num('port', 0) : freePort()
let VP = freePort()
while (VP === P) VP = freePort()
const BASE = `http://127.0.0.1:${P}`, VENDOR = `http://127.0.0.1:${VP}`
const BOOKS = '/tmp/chaos-books.json', DATA = `/tmp/chaos-data-${STAMP}`
const SVC_LOG = `/tmp/chaos-service-${STAMP}.log`, VENDOR_LOG = `/tmp/chaos-vendor-${STAMP}.log`
const POST_LIMIT_MS = 1_000, SETTLE_MS = 60_000
/** Tollgate can take money up to 6 s after a request and lists it within 2 s: keep looking that long. */
const STRAGGLER_MS = 8_000

let dayPath = opt('day') ? resolve(opt('day')!) : resolve(ROOT, 'vendor/day.json')
if (argv.includes('--harsh')) {
  dayPath = `/tmp/chaos-day-harsh-${STAMP}.json`
  writeFileSync(dayPath, JSON.stringify({
    seed: STAMP % 100_000,
    charge: { silentPaid: 0.12, silentNot: 0.12, errorPaid: 0.08, errorNot: 0.1, falseDecline: 0.08, double: 0.1, slow: 0.2, busy: 0.15 },
    refund: { silentPaid: 0.2, errorNot: 0.25 },
    look: { silent: 0.1, error: 0.1 },
    events: { lost: 0.3, twice: 0.3, wrong: 0.2, lateMs: 9_000 },
    down: [{ fromMs: 20_000, toMs: 45_000 }, { fromMs: 70_000, toMs: 80_000 }],
  }, null, 1))
}
const day: { seed: number; down: { fromMs: number; toMs: number }[] } = JSON.parse(readFileSync(dayPath, 'utf8'))

// ─── Bookkeeping ────────────────────────────────────────────────────────────
type Order = {
  key: string
  body: { key: string; customer: string; item: string; card: string; amountCents: number }
  id?: string
  /** When we learnt the id: every GET /api/orders sent after this must contain it. */
  idAt?: number
  /** First POST attempt. */
  sentAt?: number
  /** First final status seen, and when the answer carrying it arrived. */
  final?: 'paid' | 'failed'
  finalAt?: number
}
type Charge = { id: string; reference: string; amountCents: number; status: string }

const orders: Order[] = []
const byKey = new Map<string, Order>(), byId = new Map<string, Order>()
const problems = new Map<string, string[]>(), reported = new Set<string>()
/** Record a violation. `once` dedupes the same finding (we look every 300 ms). */
function bad(what: string, detail: string, once?: string) {
  if (once) { if (reported.has(once)) return; reported.add(once) }
  problems.set(what, [...(problems.get(what) ?? []), detail])
}
const violations = () => [...problems.values()].reduce((s, l) => s + l.length, 0)
const stats = { repeats: 0, postMs: [] as number[], slowPosts: 0, restartRetries: 0, polls: 0, spots: 0, connErrors: 0 }
let ordersStart = 0, vendorStart = 0, finishing = false
const clock = () => `${((Date.now() - (ordersStart || STAMP)) / 1000).toFixed(1)}s`
const log = (msg: string) => console.log(`${clock().padStart(7)}  ${msg}`)
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)]!
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`

// ─── Child processes ────────────────────────────────────────────────────────
type Proc = ReturnType<typeof Bun.spawn>
const children = new Set<Proc>()
function spawn(cmd: string[], logFile: string, env: Record<string, string> = {}): Proc {
  const fd = openSync(logFile, 'a')
  // detached = its own process group, so kill -9 also takes whatever ./run started.
  const p = Bun.spawn(cmd, { cwd: ROOT, env: { ...process.env, ...env }, stdin: 'ignore', stdout: fd, stderr: fd, detached: true })
  closeSync(fd)
  children.add(p)
  void p.exited.then(() => children.delete(p))
  return p
}
function killGroup(p: Proc) {
  try { process.kill(-p.pid, 'SIGKILL') } catch { try { p.kill('SIGKILL') } catch {} }
}
function cleanup() {
  for (const p of children) killGroup(p)
  children.clear()
}
process.on('exit', cleanup)
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(sig, () => { console.log(`\n${sig}: stopping; report so far:`); finishing = true; report(true); cleanup(); process.exit(130) })
}
function fatal(msg: string): never {
  bad('fatal', msg)
  finishing = true
  report()
  process.exit(1)
}

// ─── The service: start, kill -9, bring back ────────────────────────────────
const svc = { proc: null as Proc | null, ready: false, epoch: 0, kills: 0, comebacks: [] as number[] }
let chain: Promise<unknown> = Promise.resolve()
/** Kills and restarts happen one at a time. */
const serial = (f: () => Promise<unknown>) => (chain = chain.then(f, f))
/** The service is gone: whatever was in flight was cut off by a restart, not by a slow server. */
function lose(p: Proc) {
  svc.proc = null
  svc.ready = false
  svc.epoch++
  killGroup(p)
}
function startService() {
  const p = spawn(['./run', '--port', String(P), '--vendor', VENDOR], SVC_LOG, { PINWHEEL_DATA: DATA })
  svc.proc = p
  void p.exited.then((code) => {
    if (svc.proc !== p || finishing) return // we killed it
    lose(p)
    bad('service died by itself', `exit code ${code} at ${clock()}; see ${SVC_LOG}`)
    void serial(() => bringBack(500))
  })
}
async function waitReady(ms: number): Promise<boolean> {
  for (const until = Date.now() + ms; Date.now() < until && svc.proc; ) {
    try { if ((await fetch(`${BASE}/api/orders`, { keepalive: false, signal: AbortSignal.timeout(1_000) })).ok) return (svc.ready = true) } catch {}
    await Bun.sleep(100)
  }
  return false
}
async function bringBack(delay: number) {
  await Bun.sleep(delay)
  const t = Date.now()
  startService()
  if (!(await waitReady(30_000))) fatal(`service did not answer GET /api/orders within 30 s of (re)starting; see ${SVC_LOG}`)
  svc.comebacks.push(Date.now() - t)
}
async function kill9() {
  const p = svc.proc
  if (!p) return
  svc.kills++
  lose(p)
  await p.exited
}

// ─── Checking what the service says ─────────────────────────────────────────
function setId(o: Order, id: string, at: number) {
  const other = byId.get(id)
  if (other && other !== o) return bad('two keys share one id', `${id}: ${other.key} and ${o.key}`, `share|${id}`)
  o.id = id
  o.idAt = at
  byId.set(id, o)
}
/** Once paid/failed, never anything else. `sent`/`got` bracket the request, so overlapping requests aren't mistaken for a step back. */
function observe(o: Order, status: unknown, sent: number, got: number, where: string) {
  if (status !== 'working' && status !== 'paid' && status !== 'failed') return bad('status not working/paid/failed', `${where}: ${o.key} has ${JSON.stringify(status)}`, `st|${o.key}`)
  if (o.final && status !== o.final && (status !== 'working' || sent > o.finalAt!)) return bad('final status changed', `${where}: ${o.id} was ${o.final}, later ${status} at ${clock()}`, `chg|${o.key}`)
  if (status !== 'working' && (!o.final || got < o.finalAt!)) { o.final = status; o.finalAt = got }
}
function checkEntry(e: any, sent: number, got: number, where: string, want?: Order) {
  if (!e || typeof e !== 'object') return bad('malformed order', `${where}: ${JSON.stringify(e)}`)
  const id = String(e.id ?? '')
  const o = byKey.get(e.key)
  if (want && (o !== want || id !== want.id)) return bad('GET /api/orders/:id answers with another order', `${where}: asked ${want.id} (${want.key}), got ${id} (${e.key})`, `other|${want.key}`)
  if (!o) return bad(byId.has(id) ? 'key does not match id' : 'unknown order', `${where}: id ${id} key ${JSON.stringify(e.key)}`, `unk|${id}`)
  if (!o.id) setId(o, id, got)
  else if (o.id !== id) return bad('same key, different id', `${where}: ${o.key} is ${id} here, ${o.id} before`, `diff|${o.key}|${id}`)
  if (typeof e.message !== 'string' || !e.message.trim()) bad('message missing or empty', `${where}: ${id} message ${JSON.stringify(e.message)}`, `msg|${id}`)
  observe(o, e.status, sent, got, where)
}
function checkList(list: any[], sent: number, got: number) {
  const keys = new Set<unknown>(), ids = new Set<string>()
  for (const e of list) {
    if (e && keys.has(e.key)) bad('same key, two orders', `key ${e.key} appears twice in GET /api/orders`, `dup|${e.key}`)
    keys.add(e?.key)
    ids.add(String(e?.id))
    checkEntry(e, sent, got, 'GET /api/orders')
  }
  for (const o of orders) {
    if (o.id && o.idAt! < sent && !ids.has(o.id)) bad('order lost', `${o.id} (${o.key}) was answered, then missing from GET /api/orders at ${clock()}`, `lost|${o.id}`)
  }
}

/** POST an order; connection errors while the service is being restarted are retried, not counted. */
async function post(o: Order, what: string) {
  const giveUp = Date.now() + 60_000
  while (Date.now() < giveUp && !finishing) {
    const live = svc.ready, epoch = svc.epoch, sent = Date.now()
    o.sentAt ??= sent
    let res: Response | undefined, body: any, err = ''
    try {
      res = await fetch(`${BASE}/api/orders`, { method: 'POST', keepalive: false, headers: { 'content-type': 'application/json' }, body: JSON.stringify(o.body), signal: AbortSignal.timeout(10_000) })
      body = await res.json().catch(() => undefined)
    } catch (e) { err = String(e) }
    const got = Date.now(), ms = got - sent
    const counted = live && epoch === svc.epoch // a live server, and nobody killed it while we waited
    if (counted) {
      stats.postMs.push(ms)
      if (ms > POST_LIMIT_MS) { stats.slowPosts++; bad('POST took more than 1 s', `${what} ${o.key}: ${ms} ms at ${clock()}`) }
    }
    if (res?.ok && body && body.id != null && body.id !== '') return { id: String(body.id), status: body.status, sent, got }
    if (!counted) stats.restartRetries++
    else if (ms <= POST_LIMIT_MS) bad('POST failed on a live server', `${what} ${o.key}: ${res ? `HTTP ${res.status} ${JSON.stringify(body)?.slice(0, 200)}` : err}`)
    await Bun.sleep(250)
  }
  if (!finishing) bad('POST never answered', `${what} ${o.key}: gave up after 60 s`)
}
function accept(o: Order, r: { id: string; status: unknown; sent: number; got: number }, what: string) {
  if (!o.id) setId(o, r.id, r.got)
  else if (o.id !== r.id) return bad('same key, different id', `${what} ${o.key}: got ${r.id}, earlier ${o.id}`, `diff|${o.key}|${r.id}`)
  observe(o, r.status, r.sent, r.got, what)
}

async function getJson(path: string) {
  const live = svc.ready, epoch = svc.epoch, sent = Date.now()
  let status = 0, body: any
  try {
    const res = await fetch(BASE + path, { keepalive: false, signal: AbortSignal.timeout(3_000) })
    status = res.status
    body = await res.json().catch(() => undefined)
  } catch {}
  return { live: live && epoch === svc.epoch, sent, got: Date.now(), ok: status >= 200 && status < 300, status, body }
}
let watching = true
/** GET /api/orders every ~300 ms, and three single orders every 4th round. */
async function watch() {
  for (let round = 1; watching; round++) {
    const r = await getJson('/api/orders')
    if (r.ok && Array.isArray(r.body)) { stats.polls++; checkList(r.body, r.sent, r.got) }
    else if (r.live && !r.status) stats.connErrors++
    else if (r.live) bad('GET /api/orders bad answer', `HTTP ${r.status} at ${clock()}`)
    const known = orders.filter((o) => o.id)
    for (let i = 0; round % 4 === 0 && i < 3 && known.length; i++) {
      const o = pick(known)
      const s = await getJson(`/api/orders/${encodeURIComponent(o.id!)}`)
      if (s.ok && s.body) { stats.spots++; checkEntry(s.body, s.sent, s.got, `GET /api/orders/${o.id}`, o) }
      else if (s.live && !s.status) stats.connErrors++
      else if (s.live) bad('GET /api/orders/:id bad answer', `${o.id}: HTTP ${s.status} at ${clock()}`, `spot|${o.id}`)
    }
    await Bun.sleep(300)
  }
}

// ─── The day's traffic ──────────────────────────────────────────────────────
const CUSTOMERS = ['Ada', 'Bea', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lou']
const ITEMS = ['kite', 'umbrella', 'windbreaker', 'thermos', 'wool hat', 'deck chair', 'beach towel', 'sunglasses']
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
function card(): string {
  if (Math.random() < 0.1) return `${pick(['4242 4242', '4000 0000', '5555 5555'])} ${digits(4)} 0000` // always refused
  let last = digits(4)
  while (last === '0000') last = digits(4)
  return Math.random() < 0.5 ? `4242 4242 4242 ${last}` : `4242 ${digits(4)} ${digits(4)} ${last}`
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
/** Send times: 40% spread evenly, 60% in gusts a few seconds wide. */
function windySaturday(n: number, ms: number): number[] {
  const gusts = Array.from({ length: Math.max(2, Math.round(ms / 15_000)) }, () => Math.random() * ms)
  return Array.from({ length: n }, () => (Math.random() < 0.4 ? Math.random() * ms : Math.min(ms, Math.max(0, pick(gusts) + gauss() * 1_500)))).sort((a, b) => a - b)
}
/** K kill moments at least 4 s apart, one inside a Tollgate down window if one falls in the run. */
function killTimes(k: number, ms: number, downs: [number, number][]): number[] {
  const lo = Math.min(3_000, ms / 4), hi = Math.max(lo, ms - 1_000)
  const inRun = downs.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)] as const).filter(([a, b]) => b > a)
  for (let attempt = 0; attempt < 500; attempt++) {
    const ts = Array.from({ length: k }, () => lo + Math.random() * (hi - lo))
    if (inRun.length && k > 0) { const [a, b] = pick(inRun); ts[0] = a + Math.random() * (b - a) }
    ts.sort((a, b) => a - b)
    if (ts.every((t, i) => i === 0 || t - ts[i - 1]! >= 4_000)) return ts
  }
  return Array.from({ length: k }, (_, i) => lo + ((i + 1) * (hi - lo)) / (k + 1))
}

// ─── Tollgate's books ───────────────────────────────────────────────────────
function readBooks(): Charge[] {
  for (let i = 0; ; i++) {
    try { return existsSync(BOOKS) ? JSON.parse(readFileSync(BOOKS, 'utf8')) : [] } // no file: Tollgate never took anything
    catch (e) { if (i > 20) throw e; Bun.sleepSync(50) } // caught it mid-write
  }
}
function checkBooks() {
  const books = readBooks(), byRef = new Map<string, Charge[]>(), found: [string, string][] = []
  for (const c of books) {
    byRef.set(c.reference, [...(byRef.get(c.reference) ?? []), c])
    if (!byId.has(c.reference)) found.push(['charge for an unknown reference', `${c.id} reference ${c.reference} (${c.status}, ${c.amountCents})`])
  }
  let doubles = 0
  for (const o of orders) {
    const cs = (o.id && byRef.get(o.id)) || [], paid = cs.filter((c) => c.status === 'paid')
    const who = `${o.id ?? '(no id)'} ${o.key} card ..${o.body.card.slice(-4)} ${o.body.amountCents}c, charges: ${cs.map((c) => `${c.id} ${c.status}`).join(', ') || 'none'}`
    if (cs.length > 1) doubles++
    if (!o.id) found.push(['order never got an id', who])
    else if (!o.final) found.push(['still working after settling', who])
    else if (o.final === 'paid') {
      if (paid.length !== 1) found.push(['paid but not exactly one paid charge', who])
      else if (paid[0]!.amountCents !== o.body.amountCents) found.push(['paid the wrong amount', who])
    } else {
      if (paid.length) found.push(['failed but money taken', who])
      if (!o.body.card.endsWith('0000')) found.push(['failed although the card was good', who])
    }
  }
  return { found, books, doubles }
}

// ─── Report ─────────────────────────────────────────────────────────────────
let final: ReturnType<typeof checkBooks> | undefined
function report(interrupted = false) {
  const n = { paid: 0, failed: 0, working: 0 }
  for (const o of orders) n[o.final ?? 'working']++
  const sorted = (a: number[]) => [...a].sort((x, y) => x - y)
  const mid = (a: number[]) => a[Math.floor(a.length / 2)] ?? 0
  const post = sorted(stats.postMs), toFinal = sorted(orders.filter((o) => o.final && o.sentAt).map((o) => o.finalAt! - o.sentAt!))
  const count = (status: string) => final?.books.filter((c) => c.status === status).length
  const lines = [
    '', '================ chaos report ================',
    `day          ${dayPath} (seed ${day.seed}); Tollgate down ${day.down.map((d) => `${d.fromMs / 1000}-${d.toMs / 1000} s`).join(', ') || 'never'} after its start`,
    `orders       ${orders.filter((o) => o.sentAt).length}/${ORDERS} sent, ${stats.repeats} pressed again; paid ${n.paid}, failed ${n.failed}, not final ${n.working}`,
    `kills        ${svc.kills} x kill -9; back up in at most ${secs(Math.max(0, ...svc.comebacks))}`,
    `POST         ${post.length} timed on a live server: median ${mid(post)} ms, max ${post.at(-1) ?? 0} ms, ${stats.slowPosts} over 1 s; ${stats.restartRetries} attempts retried while restarting`,
    `watching     ${stats.polls} list polls, ${stats.spots} single GETs, ${stats.connErrors} connection errors on a live server`,
    `to final     median ${secs(mid(toFinal))}, max ${secs(toFinal.at(-1) ?? 0)} (from first POST to first final status seen)`,
    final ? `books        ${final.books.length} charges (${count('paid')} paid, ${count('refunded')} refunded); doubles caught (orders with >1 charge): ${final.doubles}` : 'books        not checked',
    `files        service log ${SVC_LOG}, Tollgate log ${VENDOR_LOG}, books ${BOOKS}, data ${DATA}`,
    '', violations() ? `VIOLATIONS: ${violations()} in ${problems.size} kinds` : 'VIOLATIONS: none',
  ]
  for (const [what, list] of problems) {
    lines.push(`  x ${what} (${list.length})`, ...list.slice(0, 5).map((d) => `      ${d}`))
    if (list.length > 5) lines.push(`      ... and ${list.length - 5} more`)
  }
  lines.push('', violations() ? 'RESULT: FAIL' : interrupted ? 'RESULT: INTERRUPTED (no violations so far)' : 'RESULT: PASS')
  console.log(lines.join('\n'))
}

// ─── Run ────────────────────────────────────────────────────────────────────
async function main() {
  rmSync(BOOKS, { force: true })
  mkdirSync(DATA, { recursive: true })
  console.log(`chaos: ${ORDERS} orders over ${secs(RUN_MS)}, ${KILLS} kills; service ${BASE}, Tollgate ${VENDOR}, day ${dayPath}`)

  // 1. Tollgate. Its down windows count from its start.
  const vendor = spawn([process.execPath, 'vendor/vendor.ts', '--port', String(VP), '--day', dayPath, '--hook', `${BASE}/vendor/events`, '--books', BOOKS], VENDOR_LOG)
  void vendor.exited.then((code) => finishing || fatal(`Tollgate exited with code ${code}; see ${VENDOR_LOG}`))
  for (const until = Date.now() + 15_000; !vendorStart; ) {
    if (Date.now() > until) fatal(`Tollgate did not answer within 15 s; see ${VENDOR_LOG}`)
    try {
      const r = await fetch(`${VENDOR}/charges?reference=chaos-probe`, { signal: AbortSignal.timeout(1_000) })
      console.log(`Tollgate up: GET /charges?reference=chaos-probe -> ${r.status} ${(await r.text()).trim()}`)
      vendorStart = Date.now()
    } catch { await Bun.sleep(100) }
  }

  // 2. The service, on a fresh data dir.
  try { accessSync(resolve(ROOT, 'run'), constants.X_OK) } catch { fatal(`${ROOT}/run is missing or not executable: no service to test yet`) }
  startService()
  if (!(await waitReady(120_000))) fatal(`service did not answer GET /api/orders within 120 s (./run may build first); see ${SVC_LOG}`)
  console.log(`service up, data in ${DATA}`)

  // 3-5. Orders (some pressed again), kills, and somebody watching all the time.
  for (let i = 0; i < ORDERS; i++) {
    const key = `chaos-${STAMP}-${i}`
    const o: Order = { key, body: { key, customer: pick(CUSTOMERS), item: pick(ITEMS), card: card(), amountCents: 100 * (13 + Math.floor(Math.random() * 78)) - 1 } }
    orders.push(o)
    byKey.set(key, o)
  }
  ordersStart = Date.now()
  const downs = day.down.map((d) => [vendorStart + d.fromMs - ordersStart, vendorStart + d.toMs - ordersStart] as [number, number])
  const isDown = () => downs.some(([a, b]) => Date.now() - ordersStart >= a && Date.now() - ordersStart < b)
  const at = (ms: number) => Bun.sleep(Math.max(0, ordersStart + ms - Date.now()))
  const watcher = watch()
  const ticker = setInterval(() => log(`sent ${orders.filter((o) => o.sentAt).length}/${ORDERS}, final ${orders.filter((o) => o.final).length}, kills ${svc.kills}${isDown() ? ', Tollgate down' : ''}, violations ${violations()}`), 10_000)
  const times = windySaturday(ORDERS, RUN_MS)
  const sending = orders.flatMap((o, i) => {
    const jobs = [at(times[i]!).then(() => post(o, 'POST')).then((r) => r && accept(o, r, 'POST'))]
    if (Math.random() < 0.15) {
      stats.repeats++
      jobs.push(at(times[i]! + Math.random() * 5_000).then(() => post(o, 'POST again')).then((r) => r && accept(o, r, 'POST again')))
    }
    return jobs
  })
  const killing = (async () => {
    for (const t of killTimes(KILLS, RUN_MS, downs)) {
      await at(t)
      await serial(async () => {
        const down = isDown(), delay = 200 + Math.random() * 1_800
        await kill9()
        log(`kill -9 #${svc.kills}${down ? ' (while Tollgate is down)' : ''}; restarting in ${secs(delay)}`)
        await bringBack(delay)
      })
    }
  })()
  await Promise.all([...sending, killing])
  await chain

  // 6. Once Tollgate is well again, everything has a minute to come right.
  const lastDown = vendorStart + Math.max(0, ...day.down.map((d) => d.toMs))
  if (Date.now() < lastDown) {
    log(`all orders sent; waiting ${secs(lastDown - Date.now())} for Tollgate's last down window to pass`)
    await Bun.sleep(lastDown - Date.now())
  }
  const deadline = Date.now() + SETTLE_MS
  log('settling: up to 60 s for every order to be paid or failed')
  while (Date.now() < deadline && orders.some((o) => !o.final)) await Bun.sleep(500)
  log(`${orders.filter((o) => !o.final).length} orders not final; checking the books`)
  // Late charges can still land, and extra charges only have to *end up* refunded: look until clean or out of time.
  const quiet = Date.now() + STRAGGLER_MS
  for (let b = checkBooks(); Date.now() < quiet || (b.found.length && Date.now() < deadline); b = checkBooks()) await Bun.sleep(1_000)
  watching = false
  await watcher
  clearInterval(ticker)
  const last = await getJson('/api/orders')
  if (last.ok && Array.isArray(last.body)) checkList(last.body, last.sent, last.got)
  else bad('GET /api/orders bad answer', `final read: HTTP ${last.status}`)
  final = checkBooks()
  for (const [what, detail] of final.found) bad(what, detail)

  // 7. Report.
  finishing = true
  report()
  process.exit(violations() ? 1 : 0)
}

main().catch((e) => {
  bad('harness error', String(e?.stack ?? e))
  finishing = true
  report()
  process.exit(1)
})
