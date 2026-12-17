// ./run --port <n> [--vendor <url>]
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { connect } from 'node:net'
import { join, resolve } from 'node:path'
import { Engine, type OrderInput } from './engine'
import { Store } from './store'
import { Desk } from './desk'
import { describe } from './words'
import { startVendor, type Day } from '../vendor/vendor'

const root = resolve(import.meta.dir, '..')
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const port = Number(arg('port') ?? 8080)
let vendorUrl = arg('vendor')

type World = { id: string; engine: Engine; desk: Desk; store: Store; stopVendor?: () => void; seen: number; film: boolean; began: number; stop?: () => void }

// ---------- the real world ----------
const dataDir = process.env.PINWHEEL_DATA ?? join(root, 'data')
mkdirSync(dataDir, { recursive: true })
const ownTollgate = !vendorUrl
if (!vendorUrl) {
  // Nobody gave us a Tollgate: run the one in vendor/ next to us, as its own process in its own
  // process group, so that it (and its books) outlive us being killed, like a real Tollgate would.
  const vport = port + 1
  vendorUrl = `http://127.0.0.1:${vport}`
  const pidFile = join(dataDir, `tollgate-${port}.pid`)
  if (await listening(vport)) {
    console.log(`Using the Tollgate already running on ${vendorUrl}`)
  } else {
    const child = spawn('bun', [join(root, 'vendor', 'vendor.ts'), '--port', String(vport), '--day', join(root, 'vendor', 'day.json'), '--hook', `http://127.0.0.1:${port}/vendor/events`], { detached: true, stdio: 'ignore' })
    child.unref()
    if (child.pid) writeFileSync(pidFile, String(child.pid))
    for (let i = 0; i < 50 && !(await listening(vport)); i++) await Bun.sleep(100)
    console.log(`Started Tollgate from vendor/ on ${vendorUrl}`)
  }
  // Stopped politely: take our Tollgate down with us.
  for (const sig of ['SIGTERM', 'SIGINT'] as const)
    process.on(sig, () => {
      try {
        const pid = Number(readFileSync(pidFile, 'utf8'))
        if (pid > 0) process.kill(pid)
      } catch {
        /* already gone */
      }
      process.exit(0)
    })
}

function listening(p: number): Promise<boolean> {
  return new Promise((done) => {
    const sock = connect({ host: '127.0.0.1', port: p })
    const end = (v: boolean) => {
      sock.destroy()
      done(v)
    }
    sock.setTimeout(400, () => end(false))
    sock.once('connect', () => end(true))
    sock.once('error', () => end(false))
  })
}
const tag = `${port}-${Bun.hash(vendorUrl).toString(36)}`
const dbPath = join(dataDir, `orders-${tag}.sqlite`)
let store = new Store(dbPath)
// Our books belong to one Tollgate. If the Tollgate at this address has never heard of a charge we kept,
// it is a different one (a fresh start): set the old books aside instead of mixing the two.
// (Not for a Tollgate we run ourselves: if it ever restarts with empty books, our orders still stand.)
if (!ownTollgate && !(await sameTollgate(store, vendorUrl))) {
  store.close()
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  for (const ext of ['', '-wal', '-shm']) if (existsSync(dbPath + ext)) renameSync(dbPath + ext, `${dbPath}.set-aside-${stamp}${ext}`)
  console.log(`Tollgate at ${vendorUrl} does not know our charges: it is a new one. Old books kept as ${dbPath}.set-aside-${stamp}`)
  store = new Store(dbPath)
}

async function sameTollgate(s: Store, base: string): Promise<boolean> {
  const row = s.db.prepare('SELECT id, kept_charge FROM orders WHERE kept_charge IS NOT NULL ORDER BY created_at DESC LIMIT 1').get() as { id: string; kept_charge: string } | null
  if (!row) return true
  const deadline = Date.now() + 1_000
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/charges/${encodeURIComponent(row.kept_charge)}`, { signal: AbortSignal.timeout(Math.max(150, Math.min(500, deadline - Date.now()))) })
      if (r.status === 404) return false
      if (r.status === 200) {
        const b = (await r.json().catch(() => null)) as { reference?: string } | null
        if (b && typeof b.reference === 'string') return b.reference === row.id
      }
    } catch {
      // No answer: can't tell. Try again until the deadline, then assume it is the same one.
    }
    await Bun.sleep(100)
  }
  return true
}
const main: World = { id: 'main', store, engine: new Engine(store, vendorUrl), desk: null as unknown as Desk, seen: Date.now(), film: false, began: Date.now() }
main.desk = new Desk(main.engine)
main.engine.start()

// ---------- film worlds: a windy Saturday morning, in memory, from the start every time ----------
const films = new Map<string, World>()
const FILM_DAY: Day = {
  seed: 7,
  charge: { silentPaid: 0.06, silentNot: 0.03, errorPaid: 0.05, errorNot: 0.03, falseDecline: 0.05, double: 0.07, slow: 0.12, busy: 0.04 },
  refund: { silentPaid: 0.1, errorNot: 0.1 },
  look: { silent: 0.02, error: 0.03 },
  events: { lost: 0.15, twice: 0.2, wrong: 0.05, lateMs: 6000 },
  down: [{ fromMs: 15_000, toMs: 31_000 }],
}
const KITES = [
  { name: 'Sky Ribbon', cents: 2400 },
  { name: 'Red Comet', cents: 3800 },
  { name: 'Box Lantern', cents: 5600 },
  { name: 'Delta Swift', cents: 4500 },
  { name: 'Paper Crane', cents: 1900 },
  { name: 'Storm Rider', cents: 8900 },
]
const NAMES = ['Ada', 'Bram', 'Chloe', 'Dev', 'Esme', 'Farid', 'Greta', 'Hugo', 'Isla', 'Jonah', 'Kemi', 'Lars', 'Mina', 'Noor', 'Otto', 'Pia', 'Quinn', 'Rosa', 'Sami', 'Tess', 'Uma', 'Vik', 'Wren', 'Yara', 'Zed']
const SURN = ['Holt', 'Park', 'Okafor', 'Lind', 'Moreau', 'Shah', 'Berg', 'Ito', 'Costa', 'Nash', 'Reyes', 'Quist']

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function startFilm(): World {
  for (const [id, w] of films) if (Date.now() - w.seen > 20_000) stopWorld(id)
  const id = `f${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
  const s = new Store(null)
  const vport = 20000 + Math.floor(Math.random() * 20000)
  const v = startVendor({ port: vport, day: FILM_DAY, hook: `http://127.0.0.1:${port}/film/${id}/vendor/events` })
  const engine = new Engine(s, `http://127.0.0.1:${vport}`)
  const w: World = { id, store: s, engine, desk: new Desk(engine), stopVendor: v.stop, seen: Date.now(), film: true, began: Date.now() }
  engine.start()
  films.set(id, w)
  // The morning: a steady stream, gusts of orders, the same every time.
  const r = rng(20261219)
  let k = 0
  let alive = true
  const plan: { at: number; o: OrderInput; again?: number }[] = []
  let t = 600
  while (t < 40_500) {
    const gust = (t > 4_000 && t < 9_000) || (t > 19_000 && t < 26_000) || (t > 34_000 && t < 39_000)
    t += gust ? 90 + r() * 220 : 260 + r() * 520
    const kite = KITES[Math.floor(r() * KITES.length)]!
    const refused = r() < 0.07
    const digits = `4${Math.floor(r() * 1e3).toString().padStart(3, '0')} ${Math.floor(1000 + r() * 8999)} ${Math.floor(1000 + r() * 8999)} ${refused ? '0000' : Math.floor(1001 + r() * 8998)}`
    const name = `${NAMES[Math.floor(r() * NAMES.length)]} ${SURN[Math.floor(r() * SURN.length)]}`
    const qty = r() < 0.2 ? 2 : 1
    plan.push({ at: t, o: { key: `film-${k++}`, customer: name, item: qty === 2 ? `${kite.name} ×2` : kite.name, card: digits, amountCents: kite.cents * qty }, again: r() < 0.12 ? 800 + r() * 3000 : undefined })
  }
  const timers: ReturnType<typeof setTimeout>[] = []
  for (const p of plan) {
    timers.push(setTimeout(() => alive && void engine.create(p.o), p.at))
    if (p.again) timers.push(setTimeout(() => alive && void engine.create(p.o), p.at + p.again))
  }
  w.stop = () => {
    alive = false
    for (const x of timers) clearTimeout(x)
  }
  return w
}
function stopWorld(id: string) {
  const w = films.get(id)
  if (!w) return
  films.delete(id)
  w.stop?.()
  w.engine.stop()
  w.stopVendor?.()
  setTimeout(() => w.store.close(), 25_000)
}
setInterval(() => {
  for (const [id, w] of films) if (Date.now() - w.seen > 30_000 || Date.now() - w.began > 15 * 60_000) stopWorld(id)
}, 5_000)

// ---------- HTTP ----------
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

function clean(v: unknown, max = 200) {
  return typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : ''
}

/**
 * Read, wait until it is on disk, read again. Answer only with statuses that are on disk, and with the
 * newest ones, so two answers in flight at once can never show a status going backwards.
 */
async function fresh<T>(s: Store, read: () => T, statuses: (v: T) => string): Promise<T> {
  let v = read()
  for (let i = 0; i < 4; i++) {
    await s.durable()
    const n = read()
    if (statuses(n) === statuses(v)) return n
    v = n
  }
  await s.durable()
  return v
}

async function api(w: World, req: Request, path: string, url: URL): Promise<Response | null> {
  const e = w.engine
  if (req.method === 'POST' && path === '/vendor/events') {
    const body = await req.json().catch(() => null)
    void e.event(body ?? {})
    return json({ ok: true })
  }
  if (path === '/api/orders' && req.method === 'POST') {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!b || typeof b !== 'object') return json({ error: 'Send JSON: { key, customer, item, card, amountCents }' }, 400)
    const key = clean(b.key)
    const amountCents = Number(b.amountCents)
    const card = clean(b.card, 40)
    if (!key) return json({ error: 'key is needed' }, 400)
    if (!card) return json({ error: 'card is needed' }, 400)
    if (!Number.isInteger(amountCents) || amountCents <= 0) {
      const had = e.store.db.prepare('SELECT * FROM orders WHERE key = ?').get(key)
      if (!had) return json({ error: 'amountCents has to be a whole number above 0' }, 400)
    }
    const { order, created } = await e.create({ key, customer: clean(b.customer), item: clean(b.item) || 'kite', card, amountCents })
    const now = created ? order : ((await fresh(e.store, () => e.order(order.id), (x) => x?.status ?? '')) ?? order)
    return json({ id: now.id, status: now.status, message: describe(e, now).message }, created ? 201 : 200)
  }
  if (path === '/api/orders' && req.method === 'GET') {
    const all = await fresh(e.store, () => e.orders(), (os) => os.map((o) => o.status[0]).join(''))
    return json(all.map((o) => e.view(o)))
  }
  let m = /^\/api\/orders\/([^/]+)$/.exec(path)
  if (m && req.method === 'GET') {
    const id = decodeURIComponent(m[1]!)
    const o = await fresh(e.store, () => e.order(id), (x) => x?.status ?? '')
    if (!o) return json({ error: 'no such order' }, 404)
    return json(e.view(o))
  }
  m = /^\/api\/shop\/orders\/([^/]+)$/.exec(path)
  if (m && req.method === 'GET') {
    const id = decodeURIComponent(m[1]!)
    const o = await fresh(e.store, () => e.order(id), (x) => x?.status ?? '')
    if (!o) return json({ error: 'no such order' }, 404)
    const s = describe(e, o)
    return json({ id: o.id, key: o.key, status: o.status, message: s.message, label: s.label, kind: s.kind, knowBy: s.knowBy, item: o.item, amountCents: o.amount, customer: o.customer, card: o.card.replace(/\D/g, '').slice(-4), created: o.created_at, final: o.final_at, health: e.health, now: Date.now(), refunded: o.refunded_cents })
  }
  if (path === '/api/desk' && req.method === 'GET') {
    w.seen = Date.now()
    return json({ ...w.desk.summary(Number(url.searchParams.get('span') ?? 600) * 1000, Number(url.searchParams.get('bucket') ?? 5) * 1000), film: w.film ? { began: w.began } : null })
  }
  if (path === '/api/desk/orders' && req.method === 'GET') {
    w.seen = Date.now()
    const f = url.searchParams.get('f') ?? 'all'
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
    let rows = w.desk.filter(q ? 'all' : f)
    if (q) rows = rows.filter((r) => r.id.toLowerCase().includes(q) || r.customer.toLowerCase().includes(q) || r.item.toLowerCase().includes(q) || r.card.endsWith(q))
    const limit = Number(url.searchParams.get('limit') ?? 400)
    // Waiting orders first, longest-waiting on top; then everything else, newest first.
    rows.sort((a, b) => (a.status === 'working' ? 0 : 1) - (b.status === 'working' ? 0 : 1) || (a.status === 'working' && b.status === 'working' ? a.created - b.created : b.created - a.created))
    return json({ total: rows.length, rows: rows.slice(0, limit) })
  }
  m = /^\/api\/desk\/orders\/([^/]+)$/.exec(path)
  if (m && req.method === 'GET') {
    const d = w.desk.detail(decodeURIComponent(m[1]!))
    return d ? json(d) : json({ error: 'no such order' }, 404)
  }
  return null
}

const dist = join(root, 'dist')
const types: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }
function staticFile(path: string): Response | null {
  const p = join(dist, path.replace(/^\/+/, ''))
  if (!p.startsWith(dist) || !existsSync(p) || path === '/' || path.endsWith('/')) return null
  const ext = p.slice(p.lastIndexOf('.'))
  try {
    return new Response(Bun.file(p), { headers: { 'content-type': types[ext] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache' } })
  } catch {
    return null
  }
}

Bun.serve({
  port,
  hostname: '127.0.0.1',
  idleTimeout: 30,
  async fetch(req) {
    const url = new URL(req.url)
    let path = url.pathname
    try {
      if (path === '/api/film' && req.method === 'POST') {
        const w = startFilm()
        return json({ id: w.id, began: w.began })
      }
      const fm = /^\/film\/([a-z0-9]+)(\/.*)$/.exec(path)
      if (fm) {
        const w = films.get(fm[1]!)
        if (!w) return json({ error: 'that film has ended' }, 410)
        path = fm[2]!
        const r = await api(w, req, path, url)
        if (r) return r
        return json({ error: 'not found' }, 404)
      }
      const r = await api(main, req, path, url)
      if (r) return r
      if (path.startsWith('/api/')) return json({ error: 'not found' }, 404)
      const f = req.method === 'GET' ? staticFile(path) : null
      if (f) return f
      if (req.method === 'GET') return new Response(Bun.file(join(dist, 'index.html')), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } })
      return json({ error: 'not found' }, 404)
    } catch (err) {
      console.error(err)
      return json({ error: 'something went wrong on our side' }, 500)
    }
  },
})
console.log(`Pinwheel on http://127.0.0.1:${port}/  (Tollgate: ${vendorUrl})`)
if (!ownTollgate) for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => process.exit(0))
