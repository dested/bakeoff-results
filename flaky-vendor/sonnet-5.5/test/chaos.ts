#!/usr/bin/env bun
// Chaos harness for the Pinwheel order service (read-only on src/ and ui/).
//
//   bun test/chaos.ts --day hostile            one day (name in test/days/ or a path)
//   bun test/chaos.ts --all [--parallel 3]     every day in test/days/, in parallel child runs
//   bun test/chaos.ts --selftest               unit tests of the judge (synthetic books, must flag fake violations)
//   bun test/chaos.ts --day hostile --cmd "bun test/fake-service.ts --port {port} --vendor {vendor} --bug naive"
//                                              run against a deliberately broken service (harness sanity check)
//
// Options: --send-sec 75 --orders 300 --kill-min 5 --kill-max 15 --no-kill --window 60 --kill-after-well 0
//          --seed N --sp <service port> --vp <vendor port> --json <file> --keep --quiet --cmd "<template with {port} {vendor}>" --cwd <dir>
//
// Ground truth is the vendor's books.json (rewritten on every change, includes `at`, `changedAt`, `request`).
import { appendFileSync, closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'

const ROOT = resolve(import.meta.dir, '..')
const argv = process.argv.slice(2)
const opt = (n: string, d?: string) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1]! : d
}
const has = (n: string) => argv.includes(`--${n}`)
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------------------------------- types
export type Row = { id: string; reference: string; card: string; amountCents: number; status: 'paid' | 'refunded'; at: number; changedAt: number; request: number }
export type V = { kind: string; msg: string }
export type Ord = {
  idx: number
  key: string
  card: string
  amount: number
  bad: boolean
  id?: string
  postAt?: number
  ackAt?: number
  terminal?: { status: 'paid' | 'failed'; tRecv: number; tSend: number }
  last?: string
  tl: string[]
  nextPoll: number
  polling: boolean
  nObs: number
}
const SLOP = 15 // ms of tolerance when comparing the harness clock to the vendor clock (same machine, same clock)
let T0 = Date.now() // vendor start (set in run)
const rel = (t: number) => `+${((t - T0) / 1000).toFixed(2)}s`

// ---------------------------------------------------------------------------------------------------- the judge (pure, unit-tested by --selftest)
/** Judge one observation of an order. `rows` = the books' rows for the order's reference, read AFTER the response arrived. */
export function judgeObs(o: Ord, r: any, tSend: number, tRecv: number, rows: Row[], src: string, full: boolean): V[] {
  const out: V[] = []
  const v = (kind: string, msg: string) => out.push({ kind, msg })
  if (!r || typeof r !== 'object') {
    v('bad-shape', `${src}: response is not an object: ${JSON.stringify(r)?.slice(0, 100)}`)
    return out
  }
  if (r.id !== o.id) v('id-mismatch', `${src}: response id ${r.id} != order id ${o.id}`)
  if (full && r.key !== o.key) v('key-mismatch', `${src}: response key ${r.key} != ${o.key}`)
  if (full && (typeof r.message !== 'string' || r.message.trim() === '')) v('no-message', `${src}: message is ${JSON.stringify(r.message)}`)
  const st = r.status
  if (st !== 'working' && st !== 'paid' && st !== 'failed') {
    v('bad-status', `${src}: status ${JSON.stringify(st)} is not working/paid/failed`)
    return out
  }
  o.nObs++
  if (o.last !== st) {
    o.tl.push(`${rel(tRecv)} ${src} -> ${st}`)
    o.last = st
  }
  if (o.terminal && st !== o.terminal.status) {
    if (st !== 'working') v('paid-and-failed', `${src}: said ${st} but earlier said ${o.terminal.status} (${rel(o.terminal.tRecv)})`)
    else if (tSend >= o.terminal.tRecv) v(`${o.terminal.status}-then-working`, `${src}: asked at ${rel(tSend)} and got working, but ${o.terminal.status} was already seen at ${rel(o.terminal.tRecv)}`)
  }
  if (st === 'paid') {
    // exists a paid charge at some moment in [tSend, tRecv]?  paid interval of a row = [at, changedAt) if refunded, [at, inf) if paid.
    const ok = rows.some((c) => c.at <= tRecv + SLOP && (c.status === 'paid' || c.changedAt > tSend - SLOP))
    if (!ok) v('paid-without-paid-charge', `${src}: said paid but the books show no paid charge for ${o.id} at ${rel(tSend)}..${rel(tRecv)} (${rows.length} row(s), ${rows.filter((c) => c.status === 'paid').length} paid)`)
    if (o.bad) v('paid-bad-card', `${src}: card ending 0000 reported paid`)
  } else if (st === 'failed') {
    if (rows.length > 0) v('failed-but-charged', `${src}: said failed but the books show ${rows.length} charge(s) for ${o.id} (${rows.map((c) => `${c.id}:${c.status}@${rel(c.at)}`).join(', ')})`)
    if (!o.bad) v('failed-good-card', `${src}: card not ending 0000 reported failed`)
  }
  if (st !== 'working') {
    if (!o.terminal) o.terminal = { status: st, tRecv, tSend }
    else if (st === o.terminal.status && tRecv < o.terminal.tRecv) o.terminal.tRecv = tRecv
  }
  return out
}

/** Whole-books invariants, independent of what the service says. */
export function judgeBooks(rows: Row[], ords: Map<string, Ord>): { ref: string; v: V }[] {
  const out: { ref: string; v: V }[] = []
  const by = new Map<string, Row[]>()
  for (const c of rows) (by.get(c.reference) ?? by.set(c.reference, []).get(c.reference)!).push(c)
  for (const [ref, list] of by) {
    const reqs = [...new Set(list.map((c) => c.request))].sort((a, b) => a - b)
    if (reqs.length > 1) out.push({ ref, v: { kind: 'multi-request', msg: `charges for ${ref} come from ${reqs.length} different requests (${list.map((c) => `${c.id}:req${c.request}:${c.status}`).join(', ')}): the service asked for money again while money may already be there` } })
    const o = ords.get(ref)
    if (o) {
      const wrong = list.filter((c) => c.amountCents !== o.amount || c.card !== o.card)
      if (wrong.length) out.push({ ref, v: { kind: 'charge-mismatch', msg: `charge ${wrong.map((c) => `${c.id} ${c.card} ${c.amountCents}`).join(', ')} does not match the order (${o.card} ${o.amount})` } })
      if (o.terminal?.status === 'failed') out.push({ ref, v: { kind: 'failed-but-charged', msg: `order was reported failed (${rel(o.terminal.tRecv)}) but books now show ${list.length} charge(s): ${list.map((c) => `${c.id}:${c.status}@${rel(c.at)}`).join(', ')}` } })
    }
  }
  return out
}

/** The final state of one order, once everything has had its chance. */
export function judgeFinal(o: Ord, rows: Row[], status: string | undefined): V[] {
  const out: V[] = []
  const v = (kind: string, msg: string) => out.push({ kind, msg })
  if (status !== 'paid' && status !== 'failed') {
    v('not-terminal', `final status is ${JSON.stringify(status)} (not paid/failed)`)
    return out
  }
  const paid = rows.filter((c) => c.status === 'paid')
  if (status === 'paid') {
    if (paid.length !== 1) v('final-paid-count', `paid but books have ${paid.length} paid charge(s) out of ${rows.length} (${rows.map((c) => `${c.id}:${c.status}:req${c.request}`).join(', ')})`)
    if (o.bad) v('paid-bad-card', 'card ending 0000 is paid')
  } else {
    if (rows.length) v('failed-but-charged', `failed but books have ${rows.length} charge(s)`)
    if (!o.bad) v('failed-good-card', 'a good card ended up failed')
  }
  if (!o.bad && status !== 'paid') v('good-card-not-paid', `good card ended ${status}`)
  if (o.bad && status !== 'failed') v('bad-card-not-failed', `0000 card ended ${status}`)
  return out
}

// ---------------------------------------------------------------------------------------------------- self-test
async function selftest() {
  let fails = 0
  const mk = (bad = false): Ord => ({ idx: 1, key: 'k', card: bad ? '4000000000000000' : '4242424242424242', amount: 1000, bad, id: 'ord_a', tl: [], nextPoll: 0, polling: false, nObs: 0 })
  const row = (o: Partial<Row>): Row => ({ id: 'ch_1', reference: 'ord_a', card: '4242424242424242', amountCents: 1000, status: 'paid', at: 1000, changedAt: 1000, request: 1, ...o })
  const resp = (status: string) => ({ id: 'ord_a', key: 'k', status, message: 'hi' })
  const expect = (name: string, got: V[], kinds: string[]) => {
    const g = got.map((x) => x.kind).sort().join(',')
    const w = [...kinds].sort().join(',')
    const ok = g === w
    if (!ok) fails++
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: wanted [${w}] got [${g}]`)
  }
  expect('paid with paid charge', judgeObs(mk(), resp('paid'), 2000, 2010, [row({})], 't', true), [])
  expect('paid with no charge', judgeObs(mk(), resp('paid'), 2000, 2010, [], 't', true), ['paid-without-paid-charge'])
  expect('paid, only charge refunded before the request', judgeObs(mk(), resp('paid'), 2000, 2010, [row({ status: 'refunded', changedAt: 1500 })], 't', true), ['paid-without-paid-charge'])
  expect('paid, charge refunded during the request window (tolerated)', judgeObs(mk(), resp('paid'), 2000, 2010, [row({ status: 'refunded', changedAt: 2005 })], 't', true), [])
  expect('paid, charge created only after the response', judgeObs(mk(), resp('paid'), 2000, 2010, [row({ at: 3000, changedAt: 3000 })], 't', true), ['paid-without-paid-charge'])
  expect('paid, dup refunded, one paid', judgeObs(mk(), resp('paid'), 2000, 2010, [row({}), row({ id: 'ch_2', status: 'refunded', changedAt: 1800 })], 't', true), [])
  expect('failed with no charge (0000)', judgeObs(mk(true), resp('failed'), 2000, 2010, [], 't', true), [])
  expect('failed with a charge', judgeObs(mk(true), resp('failed'), 2000, 2010, [row({ status: 'refunded', changedAt: 1200 })], 't', true), ['failed-but-charged'])
  expect('failed for good card', judgeObs(mk(false), resp('failed'), 2000, 2010, [], 't', true), ['failed-good-card'])
  expect('paid for bad card', judgeObs(mk(true), resp('paid'), 2000, 2010, [row({})], 't', true), ['paid-bad-card'])
  expect('status pending', judgeObs(mk(), resp('pending'), 2000, 2010, [], 't', true), ['bad-status'])
  expect('missing message', judgeObs(mk(), { id: 'ord_a', key: 'k', status: 'working' }, 2000, 2010, [], 't', true), ['no-message'])
  expect('wrong id', judgeObs(mk(), { ...resp('working'), id: 'zzz' }, 2000, 2010, [], 't', true), ['id-mismatch'])
  {
    const o = mk()
    judgeObs(o, resp('paid'), 2000, 2010, [row({})], 't', true)
    expect('paid then working (asked later)', judgeObs(o, resp('working'), 2020, 2030, [row({})], 't', true), ['paid-then-working'])
    expect('paid then working (overlapping request: ignored)', judgeObs(o, resp('working'), 2005, 2030, [row({})], 't', true), [])
    expect('paid then failed', judgeObs(o, resp('failed'), 2020, 2030, [row({})], 't', true), ['paid-and-failed', 'failed-but-charged', 'failed-good-card'])
  }
  {
    const o = mk(true)
    judgeObs(o, resp('failed'), 2000, 2010, [], 't', true)
    expect('failed then working', judgeObs(o, resp('working'), 2020, 2030, [], 't', true), ['failed-then-working'])
  }
  const ords = new Map<string, Ord>([['ord_a', mk()]])
  expect('books: single request', judgeBooks([row({}), row({ id: 'ch_2', request: 1, status: 'refunded' })], ords).map((x) => x.v), [])
  expect('books: two requests', judgeBooks([row({}), row({ id: 'ch_2', request: 2 })], ords).map((x) => x.v), ['multi-request'])
  expect('books: wrong amount', judgeBooks([row({ amountCents: 999 })], ords).map((x) => x.v), ['charge-mismatch'])
  {
    const o = mk(true)
    o.terminal = { status: 'failed', tRecv: 2000, tSend: 1990 }
    expect('books: charge for failed order', judgeBooks([row({ card: o.card })], new Map([['ord_a', o]])).map((x) => x.v), ['failed-but-charged'])
  }
  expect('final: paid exactly once + refunded dup', judgeFinal(mk(), [row({}), row({ id: 'ch_2', status: 'refunded' })], 'paid'), [])
  expect('final: paid twice outstanding', judgeFinal(mk(), [row({}), row({ id: 'ch_2' })], 'paid'), ['final-paid-count'])
  expect('final: paid with all refunded', judgeFinal(mk(), [row({ status: 'refunded' })], 'paid'), ['final-paid-count'])
  expect('final: working', judgeFinal(mk(), [], 'working'), ['not-terminal'])
  expect('final: good card failed', judgeFinal(mk(), [], 'failed'), ['failed-good-card', 'good-card-not-paid'])
  expect('final: 0000 paid', judgeFinal(mk(true), [row({})], 'paid'), ['paid-bad-card', 'bad-card-not-failed'])
  expect('final: failed ok', judgeFinal(mk(true), [], 'failed'), [])
  console.log(fails ? `SELFTEST FAILED (${fails})` : 'selftest ok')
  process.exit(fails ? 1 : 0)
}

// ---------------------------------------------------------------------------------------------------- books reader
class Books {
  text = ''
  rows: Row[] = []
  byRef = new Map<string, Row[]>()
  readAt = 0
  constructor(public path: string) {}
  async read() {
    for (let i = 0; i < 200; i++) {
      let text = ''
      try {
        text = readFileSync(this.path, 'utf8')
      } catch {
        if (!existsSync(this.path)) {
          this.rows = []
          this.byRef = new Map()
          this.text = ''
          this.readAt = Date.now()
          return
        }
      }
      if (text === this.text && text !== '') {
        this.readAt = Date.now()
        return
      }
      try {
        const rows = JSON.parse(text) as Row[]
        this.rows = rows
        this.byRef = new Map()
        for (const c of rows) (this.byRef.get(c.reference) ?? this.byRef.set(c.reference, []).get(c.reference)!).push(c)
        this.text = text
        this.readAt = Date.now()
        return
      } catch {
        await sleep(3) // caught the vendor in the middle of writeFileSync
      }
    }
    throw new Error('books.json never became readable')
  }
  forRef(ref: string): Row[] {
    return this.byRef.get(ref) ?? []
  }
}


/** Fingerprint of src/ (the code under test). Reported, and compared at the end: src/ may be edited while a run is going. */
function srcPrint(): string {
  try {
    const d = join(ROOT, 'src')
    const h = createHash('sha1')
    const files = readdirSync(d).filter((f) => f.endsWith('.ts')).sort()
    for (const f of files) h.update(f).update(readFileSync(join(d, f)))
    return `${h.digest('hex').slice(0, 10)} (${files.length} files)`
  } catch {
    return 'unknown'
  }
}

// ---------------------------------------------------------------------------------------------------- misc helpers
function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pct = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))]! : 0)
async function portFree(port: number) {
  try {
    const l = Bun.listen({ hostname: '0.0.0.0', port, socket: { data() {} } })
    l.stop(true)
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------------------------------- driver for --all
async function driveAll() {
  const dir = join(ROOT, 'test', 'days')
  const only = opt('only')
  const days = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).filter((d) => !only || only.split(',').includes(d)).sort()
  const par = Number(opt('parallel', '3'))
  const out = mkdtempSync('/tmp/chaos-all-')
  const pass: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--all' || a === '--selftest') continue
    if (a === '--parallel' || a === '--only') {
      i++
      continue
    }
    pass.push(a)
  }
  const results: Record<string, any> = {}
  const kids = new Set<ReturnType<typeof Bun.spawn>>()
  const stopKids = () => kids.forEach((k) => { try { k.kill('SIGTERM') } catch {} })
  process.on('SIGINT', () => { stopKids(); process.exit(130) })
  process.on('SIGTERM', () => { stopKids(); process.exit(143) })
  let next = 0
  const base0 = 9500 + Math.floor(Math.random() * 20) * 10
  await Promise.all(
    Array.from({ length: par }, async (_, w) => {
      for (;;) {
        const i = next++
        if (i >= days.length) return
        const day = days[i]!
        const base = base0 + (i % 40) * 6
        const jf = join(out, `${day}.json`)
        const lf = join(out, `${day}.out`)
        console.log(`[all] start ${day} (ports ${base}/${base + 1})`)
        const p = Bun.spawn([process.execPath, join(ROOT, 'test', 'chaos.ts'), '--day', day, '--sp', String(base), '--vp', String(base + 1), '--json', jf, '--quiet', ...pass], { stdout: Bun.file(lf), stderr: Bun.file(lf), cwd: ROOT })
        kids.add(p)
        const code = await p.exited
        kids.delete(p)
        try {
          results[day] = JSON.parse(readFileSync(jf, 'utf8'))
        } catch {
          results[day] = { day, error: `no result (exit ${code}); see ${lf}` }
        }
        console.log(`[all] done ${day} exit=${code}  (${lf})`)
      }
    }),
  )
  console.log('\n=== SUMMARY ===')
  console.log(['day', 'orders', 'paid', 'failed', 'stuck', 'kills', 'maxPOST ms', 'maxStart ms', 'worst ttt s', 'viol'].map((s) => s.padEnd(14)).join(''))
  let bad = 0
  for (const d of days) {
    const r = results[d]
    if (!r || r.error) {
      console.log(`${d.padEnd(14)}ERROR ${r?.error}`)
      bad++
      continue
    }
    const n = r.violations.length
    if (n) bad++
    console.log([d, r.orders, r.paid, r.failed, r.nonTerminal, r.kills, r.postMax.toFixed(0), r.startMax.toFixed(0), r.worstTtt?.toFixed(1) ?? '-', n].map((s) => String(s).padEnd(14)).join(''))
  }
  console.log(`results in ${out}`)
  process.exit(bad ? 1 : 0)
}

// ---------------------------------------------------------------------------------------------------- one run
async function runOne() {
  const dayArg = opt('day', 'default')!
  const dayFile = existsSync(dayArg) ? resolve(dayArg) : join(ROOT, 'test', 'days', `${dayArg.replace(/\.json$/, '')}.json`)
  const day = JSON.parse(readFileSync(dayFile, 'utf8')) as { down: { fromMs: number; toMs: number }[] }
  const dayName = dayFile.replace(/^.*\//, '').replace(/\.json$/, '')
  const seed = Number(opt('seed', String(Math.floor(Math.random() * 1e9))))
  const rng = mulberry32(seed)
  const rint = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1))
  const pick = <T,>(a: T[]) => a[Math.floor(rng() * a.length)]!
  const sendSec = Number(opt('send-sec', '75'))
  const targetOrders = Number(opt('orders', '300'))
  const killMin = Number(opt('kill-min', '5'))
  const killMax = Number(opt('kill-max', '15'))
  const noKill = has('no-kill')
  const windowMs = Number(opt('window', '60')) * 1000
  const killAfterWell = Number(opt('kill-after-well', '0')) * 1000
  const quiet = has('quiet')
  let sp = Number(opt('sp', '0'))
  let vp = Number(opt('vp', '0'))
  if (!sp) {
    for (let t = 0; t < 200 && !sp; t++) {
      const b = 9500 + Math.floor(Math.random() * 130) * 3
      if ((await portFree(b)) && (await portFree(b + 1))) {
        sp = b
        vp = b + 1
      }
    }
  }
  if (!vp) vp = sp + 1
  if (sp < 9500 || sp > 9900 || vp < 9500 || vp > 9900) console.error(`warning: ports ${sp}/${vp} outside 9500-9900`)
  if (!(await portFree(sp)) || !(await portFree(vp))) {
    console.error(`ports ${sp}/${vp} are not free`)
    process.exit(2)
  }
  const SVC = `http://127.0.0.1:${sp}`
  const VEN = `http://127.0.0.1:${vp}`
  const work = mkdtempSync(`/tmp/chaos-${dayName}-${sp}-`)
  const booksPath = join(work, 'books.json')
  const svcLog = join(work, 'service.log')
  const venLog = join(work, 'vendor.log')
  writeFileSync(svcLog, '')
  const cmdTpl = opt('cmd', './run --port {port} --vendor {vendor}')!
  const cmdCwd = opt('cwd', ROOT)!
  const isReal = !opt('cmd')
  const log = (...a: unknown[]) => {
    if (!quiet) console.log(`[${rel(Date.now())}]`, ...a)
  }
  const srcAtStart = isReal ? srcPrint() : 'n/a'
  const runId = Math.floor(Math.random() * 1679616).toString(36).padStart(4, '0')

  // ---- cleanup
  const children = new Set<ReturnType<typeof Bun.spawn>>()
  const rmDb = () => {
    try {
      const d = join(ROOT, 'data')
      for (const f of readdirSync(d)) if (f.startsWith(`shop-${sp}-`)) rmSync(join(d, f), { force: true })
    } catch {}
  }
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    for (const c of children) {
      try {
        c.kill(9)
      } catch {}
    }
    rmDb()
    if (!has('keep')) {
      // keep logs of runs with violations (written below); remove only when asked
    }
  }
  process.on('exit', cleanup)
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
    process.on(s, () => {
      console.error(`\nharness: ${s}, cleaning up`)
      cleanup()
      process.exit(130)
    })
  process.on('uncaughtException', (e) => {
    console.error('harness crashed:', e)
    cleanup()
    process.exit(3)
  })
  process.on('unhandledRejection', (e) => {
    console.error('harness unhandled rejection:', e)
    cleanup()
    process.exit(3)
  })
  rmDb() // stale state from an earlier run on this port would poison everything

  // ---- violations
  type Viol = { kind: string; order?: string; key?: string; t: number; msg: string; timeline?: string[]; books?: Row[] }
  const viols: Viol[] = []
  const seenV = new Set<string>()
  const warns: string[] = []
  const ords = new Map<string, Ord>() // by id
  const byKey = new Map<string, Ord>()
  const restarts: { killAt: number; spawnAt: number; readyAt: number }[] = []
  const violate = (kind: string, o: Ord | null, msg: string, extraRows?: Row[]) => {
    const k = `${kind}|${o?.key ?? msg}`
    if (seenV.has(k)) return
    seenV.add(k)
    viols.push({ kind, order: o?.id, key: o?.key, t: Date.now(), msg: o ? `[card ${o.card.slice(-4)}, ${o.amount} cents] ${msg}` : msg, timeline: o ? [...o.tl.slice(-30)] : undefined, books: o?.id ? (extraRows ?? books.forRef(o.id)).map((r) => ({ ...r })) : extraRows })
    log(`VIOLATION ${kind} ${o ? `order ${o.id} (${o.key})` : ''}: ${msg}`)
  }
  const warn = (m: string) => {
    if (!warns.includes(m)) warns.push(m)
  }

  // ---- vendor
  const books = new Books(booksPath)
  const vfd = openSync(venLog, 'w')
  const vproc = Bun.spawn([process.execPath, join(ROOT, 'vendor', 'vendor.ts'), '--port', String(vp), '--day', dayFile, '--hook', `${SVC}/vendor/events`, '--books', booksPath], { stdout: vfd, stderr: vfd, stdin: 'ignore', cwd: ROOT })
  children.add(vproc)
  let vendorDied = false
  void vproc.exited.then((c) => {
    vendorDied = true
    if (!cleaned) console.error(`VENDOR EXITED (${c}) - harness error`)
  })
  for (let i = 0; ; i++) {
    try {
      await fetch(`${VEN}/charges?reference=__harness_ready__`, { signal: AbortSignal.timeout(300) })
      break
    } catch {
      if (i > 300) throw new Error('vendor did not start')
      await sleep(10)
    }
  }
  T0 = Date.now()
  const wellAt = T0 + Math.max(0, ...day.down.map((d) => d.toMs))
  const inDown = (t: number) => day.down.some((d) => t >= T0 + d.fromMs && t < T0 + d.toMs)
  log(`vendor up on ${vp} (day ${dayName}, seed ${seed}); well at ${rel(wellAt)}; service port ${sp}; workdir ${work}`)

  // ---- harness event-loop lag monitor (so a slow POST can be told apart from a slow harness)
  let lagMax = 0
  const lagSamples: { t: number; lag: number }[] = []
  let lagLast = performance.now()
  const lagTimer = setInterval(() => {
    const n = performance.now()
    const lag = n - lagLast - 20
    lagLast = n
    if (lag > 50) lagSamples.push({ t: Date.now(), lag })
    lagMax = Math.max(lagMax, lag)
  }, 20)
  const lagIn = (a: number, b: number) => Math.max(0, ...lagSamples.filter((s) => s.t >= a && s.t <= b + 50).map((s) => s.lag))

  // ---- service
  const svc = {
    proc: null as null | ReturnType<typeof Bun.spawn>,
    state: 'dead' as 'dead' | 'starting' | 'up',
    intentional: false,
    readyAt: 0,
    starts: 0,
    kills: 0,
    crashes: 0,
    external: 0,
    readyMs: [] as number[],
    restarting: false,
    async start() {
      const fd = openSync(svcLog, 'a')
      appendFileSync(svcLog, `\n=== start #${this.starts + 1} at ${rel(Date.now())} ===\n`)
      const args = cmdTpl.replaceAll('{port}', String(sp)).replaceAll('{vendor}', VEN).split(/\s+/).filter(Boolean)
      const spawnAt = Date.now()
      this.state = 'starting'
      this.intentional = false
      const p = Bun.spawn(args, { cwd: cmdCwd, stdout: fd, stderr: fd, stdin: 'ignore' })
      closeSync(fd)
      this.proc = p
      this.starts++
      children.add(p)
      void p.exited.then((code) => {
        children.delete(p)
        if (this.proc === p && !this.intentional && !cleaned) {
          const sig = (p as any).signalCode as string | null
          const external = code === 0 || sig === 'SIGTERM' || sig === 'SIGINT' || sig === 'SIGHUP'
          this.state = 'dead'
          const tail = readFileSync(svcLog, 'utf8').split('\n').slice(-25).join('\n')
          if (external) {
            // A clean exit / SIGTERM that this harness did not send: someone else on this machine ran pkill (the service only exits 0 from its SIGTERM/SIGINT handler).
            this.external++
            warn(`service was stopped from outside the harness at ${rel(Date.now())} (exit code ${code}, signal ${sig}); restarted it. Probably a pkill by another process on this machine. Log tail: ${tail.split('\n').slice(-4).join(' / ')}`)
          } else {
            this.crashes++
            violate('service-crashed', null, `service exited by itself (code ${code}, signal ${sig}) at ${rel(Date.now())}. Log tail:\n${tail}`)
          }
          if (this.crashes + this.external < 40 && !stopAll) setTimeout(() => void this.start(), 300)
        }
      })
      for (let i = 0; ; i++) {
        if (this.proc !== p || this.state === 'dead') return false
        try {
          const r = await fetch(`${SVC}/api/orders`, { signal: AbortSignal.timeout(400) })
          if (r.status < 500) {
            await r.arrayBuffer()
            break
          }
        } catch {}
        if (i > 600) {
          violate('service-not-listening', null, `service did not answer on ${sp} within 15 s after start #${this.starts}; log tail:\n${readFileSync(svcLog, 'utf8').split('\n').slice(-15).join('\n')}`)
          return false
        }
        await sleep(15)
      }
      this.readyAt = Date.now()
      this.readyMs.push(this.readyAt - spawnAt)
      this.state = 'up'
      restarts.push({ killAt: this.starts > 1 ? lastKillAt : 0, spawnAt, readyAt: this.readyAt })
      log(`service #${this.starts} ready after ${this.readyAt - spawnAt} ms`)
      if (this.starts > 1) void repostBurst(15)
      return true
    },
    async kill() {
      const p = this.proc
      if (!p) return
      this.intentional = true
      this.state = 'dead'
      lastKillAt = Date.now()
      this.kills++
      try {
        p.kill(9)
      } catch {}
      await p.exited
      children.delete(p)
    },
    async restart(downMs: number) {
      if (this.restarting) return
      this.restarting = true
      try {
        log(`kill -9 service (down ${downMs} ms)`)
        await this.kill()
        await sleep(downMs)
        if (!stopAll) await this.start()
      } finally {
        this.restarting = false
      }
    },
  }
  let lastKillAt = 0
  let stopAll = false

  // ---- orders
  const GOOD = ['4242424242424242', '4111111111111111', '5555555555554444', '378282246310005', '6011111111111117', '4012888888881881', '5105105105105100', '4000056655665556']
  const BAD = ['4000000000000000', '5555555555550000', '4111111111110000']
  const AMOUNTS = [1999, 2999, 4999, 12900, 500, 2500, 7500]
  const ITEMS = ['Delta Kite', 'Box Kite', 'Stunt Kite', 'Rokkaku', 'Diamond Kite']
  let counter = 0
  const newOrder = (): Ord => {
    const idx = ++counter
    const bad = rng() < 0.1
    const o: Ord = { idx, key: `chaos-${runId}-${idx}`, card: bad ? pick(BAD) : pick(GOOD), amount: rng() < 0.4 ? pick(AMOUNTS) : rint(300, 25000), bad, tl: [], nextPoll: 0, polling: false, nObs: 0 }
    byKey.set(o.key, o)
    return o
  }

  // ---- latency bookkeeping
  const lat: { ms: number; cat: string; kind: string; t: number }[] = []
  let slowPosts = 0
  let postFails = 0
  let post5xx = 0
  const getLat: number[] = []
  const catOf = (tSend: number) => (inDown(tSend) ? 'outage' : tSend - svc.readyAt < 3000 ? 'after-restart' : 'normal')

  const postOnce = async (o: Ord, kind: string): Promise<boolean> => {
    const body = JSON.stringify({ key: o.key, customer: `Test Customer ${o.idx}`, item: ITEMS[o.idx % ITEMS.length], card: o.card, amountCents: o.amount })
    const tSend = Date.now()
    const p0 = performance.now()
    try {
      const r = await fetch(`${SVC}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(6000) })
      const text = await r.text()
      const ms = performance.now() - p0
      const tRecv = Date.now()
      const cat = catOf(tSend)
      lat.push({ ms, cat, kind, t: tSend })
      if (ms >= 1000) {
        slowPosts++
        const lag = lagIn(tSend, tRecv)
        violate('post-slow', o, `POST /api/orders took ${ms.toFixed(0)} ms (limit 1000) at ${rel(tSend)} [${cat}, kind=${kind}, since service ready ${tSend - svc.readyAt} ms, harness loop lag during call ${lag.toFixed(0)} ms${lag > 300 ? ' - HARNESS LAG, may be an artifact' : ''}]`)
      }
      if (r.status !== 200 && r.status !== 201) {
        post5xx++
        violate(`post-http-${r.status}`, o, `POST answered HTTP ${r.status}: ${text.slice(0, 200)}`)
        return false
      }
      let j: any
      try {
        j = JSON.parse(text)
      } catch {
        violate('post-bad-json', o, `POST body is not JSON: ${text.slice(0, 100)}`)
        return false
      }
      if (typeof j?.id !== 'string' || !j.id) {
        violate('post-no-id', o, `POST answer has no id: ${text.slice(0, 100)}`)
        return false
      }
      if (o.id && o.id !== j.id) violate('same-key-different-id', o, `key ${o.key} answered id ${j.id} after id ${o.id} (${kind}, ${rel(tSend)})`)
      const other = ords.get(j.id)
      if (other && other !== o) violate('id-collision', o, `id ${j.id} is returned for keys ${o.key} and ${other.key}`)
      if (!o.id) {
        o.id = j.id
        o.ackAt = tRecv
        ords.set(j.id, o)
        o.tl.push(`${rel(tRecv)} POST acked id=${j.id} status=${j.status} (${ms.toFixed(0)} ms)`)
      }
      await books.read()
      if (o.id === j.id) for (const v of judgeObs(o, j, tSend, tRecv, books.forRef(j.id), `POST/${kind}`, false)) violate(v.kind, o, v.msg)
      return true
    } catch (e: any) {
      const ms = performance.now() - p0
      postFails++
      if (e?.name === 'TimeoutError' || ms > 1000) {
        const killedDuring = lastKillAt >= tSend - 50 && lastKillAt <= Date.now() + 50
        if (!killedDuring) violate('post-slow', o, `POST /api/orders produced no answer for ${ms.toFixed(0)} ms (${e?.name}: ${e?.message}) at ${rel(tSend)}; service state ${svc.state}`)
      }
      return false
    }
  }
  const submit = async (o: Ord) => {
    o.postAt = Date.now()
    const conc = rng() < 0.12 ? rint(3, 6) : 1
    await Promise.all(
      Array.from({ length: conc }, async (_, i) => {
        for (;;) {
          if (await postOnce(o, i === 0 ? 'create' : 'create-concurrent')) return
          if (stopAll) return
          await sleep(60 + rng() * 200)
        }
      }),
    )
  }
  let stopRepost = false
  async function repostBurst(n: number) {
    const acked = [...ords.values()].filter((o) => o.id)
    for (let i = 0; i < n && acked.length; i++) {
      const o = pick(acked)
      const copies = rng() < 0.3 ? 3 : 1
      for (let c = 0; c < copies; c++) void postOnce(o, 'repeat')
    }
  }
  const repostLoop = async () => {
    while (!stopRepost) {
      await sleep(800 + rng() * 1800)
      if (svc.state === 'up') await repostBurst(rint(1, 5))
    }
  }

  // ---- observation by polling
  const pollOne = async (o: Ord) => {
    o.polling = true
    const tSend = Date.now()
    const p0 = performance.now()
    try {
      const r = await fetch(`${SVC}/api/orders/${o.id}`, { signal: AbortSignal.timeout(4000) })
      const text = await r.text()
      const tRecv = Date.now()
      getLat.push(performance.now() - p0)
      if (r.status === 404) return violate('order-404', o, `GET /api/orders/${o.id} is 404 after the POST was acknowledged at ${rel(o.ackAt ?? 0)}`)
      if (r.status !== 200) return violate(`get-http-${r.status}`, o, `GET answered HTTP ${r.status}: ${text.slice(0, 120)}`)
      const j = JSON.parse(text)
      await books.read()
      for (const v of judgeObs(o, j, tSend, tRecv, books.forRef(o.id!), 'GET', true)) violate(v.kind, o, v.msg)
    } catch {
      // service dead or restarting: just try again later
    } finally {
      o.polling = false
      o.nextPoll = Date.now() + (o.terminal ? 1800 + rng() * 1400 : 300 + rng() * 200)
    }
  }
  let nextList = 0
  let listBusy = false
  const listPoll = async () => {
    listBusy = true
    const tSend = Date.now()
    try {
      const r = await fetch(`${SVC}/api/orders`, { signal: AbortSignal.timeout(6000) })
      const text = await r.text()
      const tRecv = Date.now()
      getLat.push(tRecv - tSend)
      if (r.status !== 200) return violate(`list-http-${r.status}`, null, `GET /api/orders answered ${r.status}`)
      const arr = JSON.parse(text)
      if (!Array.isArray(arr)) return violate('list-not-array', null, `GET /api/orders is not an array`)
      await books.read()
      const idsSeen = new Set<string>()
      for (const e of arr) {
        if (!e || typeof e.id !== 'string') {
          violate('list-bad-entry', null, `list entry without id: ${JSON.stringify(e)?.slice(0, 100)}`)
          continue
        }
        if (idsSeen.has(e.id)) violate('list-duplicate', null, `id ${e.id} appears twice in GET /api/orders`)
        idsSeen.add(e.id)
        const o = ords.get(e.id)
        if (!o) {
          const k = byKey.get(e.key)
          if (k && !k.id) continue // our POST for this key has not come back yet (or its answer was lost in a kill): fine
          violate('unknown-order-in-list', null, `list contains id ${e.id} key ${e.key} which this harness never created`)
          continue
        }
        for (const v of judgeObs(o, e, tSend, tRecv, books.forRef(o.id!), 'LIST', true)) violate(v.kind, o, v.msg)
      }
      for (const o of ords.values()) if (o.id && !idsSeen.has(o.id) && (o.ackAt ?? Infinity) < tSend) violate('missing-in-list', o, `order ${o.id} (acked ${rel(o.ackAt!)}) is not in GET /api/orders at ${rel(tSend)} (${arr.length} entries); restarts so far: ${svc.kills}`)
    } catch {
    } finally {
      listBusy = false
      nextList = Date.now() + 1500 + rng() * 1500
    }
  }
  let pollInflight = 0
  const pollLoop = async () => {
    while (!stopAll) {
      if (svc.state === 'up') {
        const t = Date.now()
        for (const o of ords.values()) {
          if (!o.id || o.polling || t < o.nextPoll || pollInflight >= 60) continue
          pollInflight++
          void pollOne(o).finally(() => pollInflight--)
        }
        if (!listBusy && t >= nextList) void listPoll()
      }
      await sleep(40)
    }
  }
  // ---- books watcher: checks that do not depend on anyone asking the service
  const booksLoop = async () => {
    while (!stopAll) {
      try {
        await books.read()
        for (const x of judgeBooks(books.rows, ords)) violate(x.v.kind, ords.get(x.ref) ?? null, x.v.msg, books.forRef(x.ref))
      } catch (e) {
        console.error('books error', e)
      }
      await sleep(120)
    }
  }

  // ---- generator & chaos
  const sendEnd = T0 + sendSec * 1000
  const chaosEnd = Math.max(sendEnd, wellAt) + killAfterWell
  let pendingKillAt = 0
  const generator = async () => {
    const perBurst = 17.5
    const avgGap = (sendSec * 1000) / Math.max(1, targetOrders / perBurst)
    const jobs: Promise<void>[] = []
    while (Date.now() < sendEnd && counter < targetOrders) {
      const n = Math.min(rint(5, 30), targetOrders - counter)
      log(`burst of ${n} orders (total ${counter + n})`)
      for (let i = 0; i < n; i++) jobs.push(submit(newOrder()))
      if (!noKill && rng() < 0.3 && Date.now() - lastKillAt > 3000) pendingKillAt = Date.now() + rint(20, 250)
      await sleep(avgGap * (0.4 + rng() * 1.2))
    }
    await Promise.all(jobs)
  }
  const chaosLoop = async () => {
    if (noKill) return
    let nextKill = Date.now() + rint(killMin, killMax) * 1000
    while (!stopAll) {
      const t = Date.now()
      if (t >= chaosEnd) return
      if (svc.state === 'up' && !svc.restarting && ((pendingKillAt && t >= pendingKillAt) || t >= nextKill)) {
        pendingKillAt = 0
        await svc.restart(rint(300, 3500))
        nextKill = Date.now() + rint(killMin, killMax) * 1000
      }
      await sleep(15)
    }
  }

  // ---- go
  const started = await svc.start()
  if (!started) throw new Error('service did not start')
  const loops = [pollLoop(), booksLoop()]
  void repostLoop()
  const ticker = setInterval(() => {
    if (quiet) return
    const nt = [...ords.values()].filter((o) => o.terminal).length
    log(`status: orders ${counter}, acked ${ords.size}, terminal ${nt}, kills ${svc.kills}, violations ${viols.length}, post max ${Math.max(0, ...lat.map((l) => l.ms)).toFixed(0)} ms`)
  }, 10000)
  const gen = generator()
  const chaos = chaosLoop()
  await gen
  log('ordering finished')
  await chaos
  log('chaos finished; waiting for the service to settle')
  // make sure the service is up (a restart may be in flight)
  while (svc.state !== 'up' && !vendorDied) await sleep(50)
  stopRepost = true

  // ---- settle
  const refOf = (o: Ord) => Math.max(wellAt, o.ackAt ?? wellAt)
  const settledNow = () => {
    for (const o of ords.values()) {
      if (!o.terminal) return false
      const rows = books.forRef(o.id!)
      if (o.terminal.status === 'paid' ? rows.filter((c) => c.status === 'paid').length !== 1 : rows.length !== 0) return false
    }
    return [...byKey.values()].every((o) => o.id)
  }
  let quietSince = 0
  for (;;) {
    const t = Date.now()
    const deadline = Math.max(wellAt, ...[...byKey.values()].map(refOf)) + windowMs + 4000
    if (t > deadline) {
      log('deadline reached')
      break
    }
    if (t >= wellAt && settledNow()) {
      quietSince ||= t
      if (t - quietSince > 4000) break
    } else quietSince = 0
    if (vendorDied) break
    await sleep(200)
  }

  // ---- final check
  stopAll = true
  await Promise.all(loops)
  await sleep(100)
  await books.read()
  // fresh GET of everything
  const finals = new Map<string, string | undefined>()
  let finalListOk = false
  try {
    const tS = Date.now()
    const r = await fetch(`${SVC}/api/orders`, { signal: AbortSignal.timeout(8000) })
    const arr: any[] = await r.json()
    const tR = Date.now()
    await books.read()
    finalListOk = Array.isArray(arr)
    const ids = new Set(arr.map((e) => e.id))
    for (const o of ords.values()) {
      if (!ids.has(o.id!)) violate('missing-in-list', o, `final: order ${o.id} missing from GET /api/orders (${arr.length} entries, ${ords.size} orders)`)
    }
    for (const e of arr) {
      const o = ords.get(e.id)
      if (!o) {
        if (!byKey.get(e.key)) violate('unknown-order-in-list', null, `final: list has id ${e.id} key ${e.key} that this harness never created`)
        continue
      }
      for (const v of judgeObs(o, e, tS, tR, books.forRef(o.id!), 'FINAL-LIST', true)) violate(v.kind, o, v.msg)
      finals.set(o.id!, e.status)
    }
  } catch (e) {
    violate('final-list-failed', null, `final GET /api/orders failed: ${e}`)
  }
  void finalListOk
  for (const o of ords.values()) {
    try {
      const tS = Date.now()
      const r = await fetch(`${SVC}/api/orders/${o.id}`, { signal: AbortSignal.timeout(4000) })
      if (r.status !== 200) {
        violate(r.status === 404 ? 'order-404' : `get-http-${r.status}`, o, `final GET /api/orders/${o.id} answered ${r.status}`)
        continue
      }
      const j: any = await r.json()
      const tR = Date.now()
      await books.read()
      for (const v of judgeObs(o, j, tS, tR, books.forRef(o.id!), 'FINAL-GET', true)) violate(v.kind, o, v.msg)
      finals.set(o.id!, j.status)
    } catch (e) {
      violate('final-get-failed', o, `final GET failed: ${e}`)
    }
  }
  await books.read()
  for (const o of byKey.values()) if (!o.id) violate('never-acked', o, `POST never succeeded for ${o.key}`)
  const ttts: { o: Ord; s: number }[] = []
  const ackTerm: { bad: boolean; s: number }[] = []
  const nearLimit: string[] = []
  let refundLagWorst = 0
  for (const o of ords.values()) {
    const rows = books.forRef(o.id!)
    for (const v of judgeFinal(o, rows, finals.get(o.id!))) violate(v.kind, o, v.msg)
    for (const x of judgeBooks(books.rows, ords)) if (x.ref === o.id) violate(x.v.kind, o, x.v.msg)
    if (o.terminal) {
      const s = Math.max(0, (o.terminal.tRecv - refOf(o)) / 1000)
      ttts.push({ o, s })
      ackTerm.push({ bad: o.bad, s: (o.terminal.tRecv - (o.ackAt ?? o.terminal.tRecv)) / 1000 })
      if (s > windowMs / 1000) violate('late-terminal', o, `became terminal ${s.toFixed(1)} s after Tollgate was well (limit ${windowMs / 1000}); ack ${rel(o.ackAt!)}, terminal ${rel(o.terminal.tRecv)}, well ${rel(wellAt)}`)
      else if (s > windowMs / 1000 - 12) nearLimit.push(`${o.id}(${s.toFixed(1)}s)`)
      if (o.terminal.status === 'paid') {
        const last = Math.max(0, ...rows.filter((c) => c.status === 'refunded').map((c) => c.changedAt))
        const lag = last ? (last - refOf(o)) / 1000 : 0
        refundLagWorst = Math.max(refundLagWorst, lag)
        if (lag > windowMs / 1000) violate('late-refund', o, `money for duplicate charges only came back ${lag.toFixed(1)} s after well (limit ${windowMs / 1000})`)
      }
    }
  }
  for (const ref of new Set(books.rows.map((c) => c.reference))) if (!ords.has(ref)) violate('charge-for-unknown-reference', null, `books have charges for reference ${ref} that is not any known order id`, books.forRef(ref))

  // ---- service-side diagnosis: the order's own log from the staff API (real service only), attached to the first few violating orders
  if (isReal) {
    const bad = [...new Set(viols.filter((v) => v.order).map((v) => v.order!))].slice(0, 8)
    for (const id of bad) {
      try {
        const r = await fetch(`${SVC}/api/staff/orders/${id}`, { signal: AbortSignal.timeout(3000) })
        const d: any = await r.json()
        const lines = (d.log ?? []).map((l: any) => `${rel(l.at)} [${l.kind}] ${String(l.text).slice(0, 140)}${l.detail ? ` {${l.detail}}` : ''}`)
        for (const v of viols) if (v.order === id) (v as any).serviceLog = lines.slice(-40)
      } catch {}
    }
  }
  // ---- stats
  const orders = [...ords.values()]
  const paid = orders.filter((o) => finals.get(o.id!) === 'paid').length
  const failed = orders.filter((o) => finals.get(o.id!) === 'failed').length
  const nonTerminal = orders.length - paid - failed
  const doubles = new Map<string, number>()
  for (const c of books.rows) doubles.set(`${c.reference}#${c.request}`, (doubles.get(`${c.reference}#${c.request}`) ?? 0) + 1)
  const vendorDoubles = [...doubles.values()].filter((n) => n > 1).length
  const refunds = books.rows.filter((c) => c.status === 'refunded').length
  const cats: Record<string, { n: number; p50: number; p95: number; max: number }> = {}
  for (const c of new Set(lat.map((l) => l.cat))) {
    const a = lat.filter((l) => l.cat === c).map((l) => l.ms)
    cats[c] = { n: a.length, p50: pct(a, 50), p95: pct(a, 95), max: Math.max(...a) }
  }
  const allLat = lat.map((l) => l.ms)
  const tttSorted = ttts.sort((a, b) => b.s - a.s)
  const srcAtEnd = isReal ? srcPrint() : 'n/a'
  if (srcAtEnd !== srcAtStart) warn(`src/ CHANGED while this run was going (${srcAtStart} -> ${srcAtEnd}): services restarted late in the run used newer code than early ones`)
  if (nearLimit.length) warn(`${nearLimit.length} order(s) became terminal within 12 s of the ${windowMs / 1000}s limit: ${nearLimit.slice(0, 6).join(', ')}`)
  const startMax = Math.max(0, ...svc.readyMs)
  if (startMax > 1500) warn(`service took up to ${startMax.toFixed(0)} ms to start answering after spawn`)
  if (Math.max(0, ...allLat) > 500) warn(`slowest POST was ${Math.max(...allLat).toFixed(0)} ms (limit 1000)`)
  if (lagMax > 300) warn(`harness event loop lagged up to ${lagMax.toFixed(0)} ms: latency figures may be slightly inflated`)
  const result = {
    day: dayName,
    seed,
    srcAtStart,
    srcAtEnd,
    orders: orders.length,
    paid,
    failed,
    nonTerminal,
    bad0000: orders.filter((o) => o.bad).length,
    kills: svc.kills,
    crashes: svc.crashes,
    externalStops: svc.external,
    postCount: lat.length,
    postMax: Math.max(0, ...allLat),
    postP50: pct(allLat, 50),
    postP95: pct(allLat, 95),
    postP99: pct(allLat, 99),
    postByCat: cats,
    slowPosts,
    postFails,
    getMax: Math.max(0, ...getLat),
    startMax,
    startMs: svc.readyMs,
    worstTtt: tttSorted[0]?.s,
    worstOrders: tttSorted.slice(0, 5).map((x) => ({ id: x.o.id, card: x.o.card, status: x.o.terminal?.status, s: x.s })),
    ackToTerminal: {
      goodP50: pct(ackTerm.filter((x) => !x.bad).map((x) => x.s), 50),
      goodP95: pct(ackTerm.filter((x) => !x.bad).map((x) => x.s), 95),
      goodMax: pct(ackTerm.filter((x) => !x.bad).map((x) => x.s), 100),
      badP50: pct(ackTerm.filter((x) => x.bad).map((x) => x.s), 50),
      badMax: pct(ackTerm.filter((x) => x.bad).map((x) => x.s), 100),
    },
    cardTtt: {
      bad: pct(ttts.filter((x) => x.o.bad).map((x) => x.s), 100),
      good: pct(ttts.filter((x) => !x.o.bad).map((x) => x.s), 100),
    },
    refundLagWorst,
    vendorCharges: books.rows.length,
    vendorDoubles,
    refundedCharges: refunds,
    wellAtRel: (wellAt - T0) / 1000,
    harnessLagMax: lagMax,
    warnings: warns,
    violations: viols.map((v: any) => ({ kind: v.kind, order: v.order, key: v.key, t: ((v.t - T0) / 1000).toFixed(2), msg: v.msg, timeline: v.timeline, books: v.books, serviceLog: v.serviceLog })),
    work,
    serviceLog: svcLog,
    restarts: restarts.map((r) => ({ killAt: r.killAt ? ((r.killAt - T0) / 1000).toFixed(1) : null, readyAt: ((r.readyAt - T0) / 1000).toFixed(1), startMs: r.readyAt - r.spawnAt })),
  }
  clearInterval(lagTimer)
  clearInterval(ticker)
  await svc.kill()
  vproc.kill(9)
  const jf = opt('json')
  if (jf) writeFileSync(jf, JSON.stringify(result, null, 1))
  writeFileSync(join(work, 'result.json'), JSON.stringify(result, null, 1))
  printReport(result, isReal)
  if (!has('keep') && viols.length === 0) {
    // keep the books and logs only when something is worth looking at
    try {
      rmSync(work, { recursive: true, force: true })
    } catch {}
  }
  cleanup()
  process.exit(viols.length ? 1 : 0)
}

function printReport(r: any, isReal: boolean) {
  const L = console.log
  L('')
  L(`===== chaos report: day=${r.day} seed=${r.seed} src=${r.srcAtStart} =====`)
  L(`orders ${r.orders} (paid ${r.paid}, failed ${r.failed}, not terminal ${r.nonTerminal}; 0000 cards ${r.bad0000}); service kill -9 x${r.kills}, crashes ${r.crashes}, stopped-from-outside ${r.externalStops}`)
  L(`vendor: ${r.vendorCharges} charges in books, ${r.vendorDoubles} requests became 2+ charges, ${r.refundedCharges} charges refunded; Tollgate well at +${r.wellAtRel}s`)
  L(`POST /api/orders: n=${r.postCount} p50=${r.postP50.toFixed(0)}ms p95=${r.postP95.toFixed(0)}ms p99=${r.postP99.toFixed(0)}ms MAX=${r.postMax.toFixed(0)}ms; >=1000ms: ${r.slowPosts}; failed connects: ${r.postFails}`)
  for (const [c, s] of Object.entries<any>(r.postByCat)) L(`   ${c.padEnd(14)} n=${s.n} p50=${s.p50.toFixed(0)} p95=${s.p95.toFixed(0)} max=${s.max.toFixed(0)} ms`)
  L(`GET max ${r.getMax.toFixed(0)} ms; service start-to-answering: ${r.startMs.map((x: number) => x.toFixed(0)).join(', ')} ms; harness loop lag max ${r.harnessLagMax.toFixed(0)} ms`)
  L(`time to terminal after max(well, ack): worst ${r.worstTtt?.toFixed(1)} s (0000 cards worst ${r.cardTtt.bad.toFixed(1)} s, good cards worst ${r.cardTtt.good.toFixed(1)} s); refunds complete worst ${r.refundLagWorst.toFixed(1)} s after well`)
  L(`order accepted -> terminal: good cards p50 ${r.ackToTerminal.goodP50.toFixed(1)}s p95 ${r.ackToTerminal.goodP95.toFixed(1)}s max ${r.ackToTerminal.goodMax.toFixed(1)}s; 0000 cards p50 ${r.ackToTerminal.badP50.toFixed(1)}s max ${r.ackToTerminal.badMax.toFixed(1)}s`)
  L(`worst orders: ${r.worstOrders.map((w: any) => `${w.id}[${w.card.slice(-4)} ${w.status}] ${w.s.toFixed(1)}s`).join('; ')}`)
  for (const w of r.warnings) L(`WARNING: ${w}`)
  if (r.violations.length === 0) L('RESULT: no violations')
  else {
    L(`RESULT: ${r.violations.length} VIOLATION(S)`)
    const kinds = new Map<string, number>()
    for (const v of r.violations) kinds.set(v.kind, (kinds.get(v.kind) ?? 0) + 1)
    L('by kind: ' + [...kinds].map(([k, n]) => `${k} x${n}`).join(', '))
    for (const v of r.violations.slice(0, 40)) {
      L(`--- ${v.kind} @+${v.t}s order=${v.order ?? '-'} key=${v.key ?? '-'}`)
      L(`    ${v.msg}`)
      if (v.timeline?.length) L(`    timeline: ${v.timeline.join(' | ')}`)
      if (v.serviceLog?.length) L(`    service's own log for the order (last ${v.serviceLog.length}):\n      ${v.serviceLog.join('\n      ')}`)
      if (v.books?.length) L(`    books: ${v.books.map((c: Row) => `${c.id} req${c.request} ${c.status} at=${rel(c.at)}`).join('; ')}`)
    }
    if (r.violations.length > 40) L(`... ${r.violations.length - 40} more in ${r.work}/result.json`)
  }
  if (r.violations.some((v: any) => v.kind === 'service-crashed' || v.kind === 'service-not-listening') || r.crashes) L(`service log tail:\n${readFileSync(r.serviceLog, 'utf8').split('\n').slice(-30).join('\n')}`)
  L(`workdir (books.json, service.log, vendor.log, result.json): ${r.work}`)
  void isReal
}

// ---------------------------------------------------------------------------------------------------- main
if (import.meta.main) {
  if (has('selftest')) await selftest()
  else if (has('all')) await driveAll()
  else await runOne()
}
