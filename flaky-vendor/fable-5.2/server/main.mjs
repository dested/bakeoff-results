// Pinwheel's order service: ./run --port <n> [--vendor <url>]
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import net from 'node:net'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createEngine } from './engine.mjs'
import { message, snapshot, listSet, detail } from './desk.mjs'
import { startTraffic, customers } from './traffic.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WEB = path.join(ROOT, 'web')
const arg = (name) => {
  // --port 8080 and --port=8080 both work.
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`))
  if (eq) return eq.slice(name.length + 3)
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const PORT = Number(arg('port') ?? 8080)
const VENDOR = arg('vendor')

// ---- Weather for a Tollgate we host ourselves ---------------------------------------------------
const NOTHING = { silentPaid: 0, silentNot: 0, errorPaid: 0, errorNot: 0, falseDecline: 0, double: 0, slow: 0, busy: 0 }
const FAIR = { seed: 11, charge: NOTHING, refund: { silentPaid: 0, errorNot: 0 }, look: { silent: 0, error: 0 }, events: { lost: 0, twice: 0, wrong: 0, lateMs: 600 }, down: [] }
const DAY = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor', 'day.json'), 'utf8'))
const ROUGH = { ...DAY, down: [] }
const DOWN = { ...ROUGH, down: [{ fromMs: 0, toMs: 86_400_000 }] }
const BREEZY = {
  seed: 105,
  charge: { silentPaid: 0.05, silentNot: 0.03, errorPaid: 0.04, errorNot: 0.03, falseDecline: 0.03, double: 0.07, slow: 0.12, busy: 0.02 },
  refund: { silentPaid: 0.08, errorNot: 0.08 }, look: { silent: 0.02, error: 0.03 }, events: { lost: 0.15, twice: 0.2, wrong: 0.05, lateMs: 5000 }, down: [],
}
const WEATHER = { fair: FAIR, rough: ROUGH, down: DOWN, day: DAY, breezy: BREEZY }

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer()
  s.once('error', reject)
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)) })
})

/** Start the Tollgate in vendor/ as our own child. Its books live as long as it does. */
async function hostTollgate(hook, weather) {
  const port = await freePort()
  const dayFile = path.join(os.tmpdir(), `pinwheel-day-${process.pid}-${port}.json`)
  fs.writeFileSync(dayFile, JSON.stringify(WEATHER[weather]))
  const child = spawn('bun', [path.join(ROOT, 'server', 'tollgate-host.ts'), '--port', String(port), '--hook', hook, '--day', dayFile], { stdio: ['pipe', 'pipe', 'inherit'] })
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Tollgate did not start')), 8_000)
    child.stdout.on('data', (d) => { if (String(d).includes('ready')) { clearTimeout(t); resolve() } })
    child.once('exit', () => { clearTimeout(t); reject(new Error('Tollgate stopped')) })
  })
  try { fs.unlinkSync(dayFile) } catch {}
  const host = {
    url: `http://127.0.0.1:${port}`,
    weather,
    set(name) { if (WEATHER[name]) { host.weather = name; try { child.stdin.write(JSON.stringify({ day: WEATHER[name] }) + '\n') } catch {} } },
    stop() { try { child.stdin.end() } catch {} try { child.kill('SIGKILL') } catch {} },
  }
  return host
}

// ---- Worlds: the real one, and one throw-away world per film ------------------------------------
const worlds = new Map() // prefix -> world
let main = null

async function startMain() {
  if (VENDOR) {
    const tag = crypto.createHash('sha1').update(VENDOR).digest('hex').slice(0, 8)
    let dir = path.join(ROOT, 'data', `${PORT}-${tag}`)
    try {
      fs.mkdirSync(dir, { recursive: true })
      fs.accessSync(dir, fs.constants.W_OK)
    } catch {
      // Our own folder cannot be written to: keep the journal next best, and say so.
      dir = path.join(os.tmpdir(), 'pinwheel-data', `${PORT}-${tag}`)
      console.error(`Cannot write in ${path.join(ROOT, 'data')}; keeping the journal in ${dir} instead.`)
    }
    main = { prefix: '', engine: null, host: null, traffic: null, swapping: null }
    // If the Tollgate at this address turns out to be a different one from the one our records were
    // written against (its books have never heard of payments we know of), those records describe
    // another world. They are put aside, not deleted, and orders taken since this start come along.
    const onForeign = () => {
      const old = main.engine
      main.swapping = (async () => {
        try {
          const born = await old.born()
          const stamp = new Date().toISOString().replace(/[:.]/g, '-')
          // Put the old journal aside first. If that cannot be done, nothing is swapped.
          fs.renameSync(path.join(dir, 'journal.jsonl'), path.join(dir, `journal-${stamp}.other-tollgate.jsonl`))
          old.close()
          const fresh = createEngine({ dir, vendor: VENDOR, onForeign: null })
          await fresh.adopt(born)
          main.engine = fresh
          console.log(`Tollgate at ${VENDOR} does not know earlier payments: its books are new. Earlier records were put aside (${born.length} new order(s) kept).`)
        } catch (e) {
          console.error('Could not put the earlier records aside; going on with them.', e)
          if (main.engine === old) old.carryOn()
        } finally {
          main.swapping = null
        }
      })()
      return main.swapping
    }
    main.engine = createEngine({ dir, vendor: VENDOR, onForeign })
  } else {
    // Our own Tollgate starts with empty books, so our own records start empty with it.
    const dir = path.join(ROOT, 'data', `demo-${PORT}`)
    fs.rmSync(dir, { recursive: true, force: true })
    const host = await hostTollgate(`http://127.0.0.1:${PORT}/vendor/events`, 'day')
    main = { prefix: '', engine: createEngine({ dir, vendor: host.url }), host, traffic: null }
  }
  worlds.set('', main)
}

const FILM_LIFE_MS = 100_000
async function startFilm() {
  // Keep at most two films alive.
  const films = [...worlds.values()].filter((w) => w.film)
  while (films.length >= 2) endWorld(films.shift())
  const sid = crypto.randomBytes(4).toString('hex')
  const prefix = `/w/${sid}`
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinwheel-film-'))
  const host = await hostTollgate(`http://127.0.0.1:${PORT}${prefix}/vendor/events`, 'fair')
  const engine = createEngine({ dir, vendor: host.url })
  const w = { prefix, engine, host, traffic: null, film: true, dir, timers: [] }
  worlds.set(prefix, w)
  // The same morning every time: thirty kites sold before anything goes wrong.
  const morning = customers(404, 0)
  const early = []
  for (let i = 0; i < 30; i++) early.push(engine.take(morning()))
  await Promise.all(early)
  const t0 = Date.now()
  while (Date.now() - t0 < 2_500 && [...engine.orders.values()].some((o) => o.status === 'working')) await new Promise((r) => setTimeout(r, 40))
  // Then the Saturday: fair at first, the wind picks up and Tollgate starts making mistakes at 7 s,
  // falls over at 19 s and is back at 36 s.
  w.startedAt = Date.now()
  const rate = (ms) => (ms < 6_000 ? 1.6 : ms < 19_000 ? 2.6 : ms < 36_000 ? 3.2 : ms < 44_000 ? 2.0 : ms < 52_000 ? 1.2 : 0.8)
  w.traffic = startTraffic((c) => engine.take(c), rate, 2026, (ms) => (ms < 30_000 ? 0.04 : 0))
  w.timers.push(setTimeout(() => host.set('breezy'), 7_000))
  w.timers.push(setTimeout(() => host.set('down'), 19_000))
  w.timers.push(setTimeout(() => host.set('fair'), 36_000))
  w.timers.push(setTimeout(() => endWorld(w), FILM_LIFE_MS))
  w.plan = { downAt: 19_000, upAt: 36_000 }
  return w
}
function endWorld(w) {
  if (!worlds.has(w.prefix) || w === main) return
  worlds.delete(w.prefix)
  for (const t of w.timers ?? []) clearTimeout(t)
  if (w.traffic) w.traffic()
  w.engine.close()
  if (w.host) w.host.stop()
  if (w.dir) fs.rmSync(w.dir, { recursive: true, force: true })
}

// ---- HTTP ------------------------------------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' }
function send(res, code, body, type = 'application/json') {
  const data = type === 'application/json' ? JSON.stringify(body) : body
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'content-length': Buffer.byteLength(data) })
  res.end(data)
}
function file(res, p) {
  fs.readFile(p, (err, data) => {
    if (err) return send(res, 404, { error: 'not found' })
    const ext = path.extname(p)
    res.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': ext === '.woff2' ? 'max-age=86400' : 'no-store', 'content-length': data.length })
    res.end(data)
  })
}
const body = (req) => new Promise((resolve) => {
  const chunks = []
  let size = 0
  req.on('data', (c) => { size += c.length; if (size < 1_000_000) chunks.push(c) })
  req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { resolve(undefined) } })
  req.on('error', () => resolve(undefined))
})
const outward = (o, engine) => ({ id: o.id, key: o.key, status: o.status, message: message(o, engine) })

async function inWorld(w, req, res, p, url) {
  if (req.method === 'POST' && p === '/api/orders') {
    const b = await body(req)
    if (w.swapping) await w.swapping
    const engine = w.engine
    if (!b || typeof b !== 'object' || Array.isArray(b) || b.key == null || b.key === '') return send(res, 400, { error: 'An order needs a key.' })
    const amountCents = typeof b.amountCents === 'string' && b.amountCents.trim() !== '' ? Number(b.amountCents) : b.amountCents
    try {
      const o = await engine.take({ key: b.key, customer: b.customer, item: b.item, card: b.card, amountCents })
      return send(res, 200, { id: o.id, status: o.status })
    } catch (e) {
      return send(res, e.code === 'invalid' ? 400 : 500, { error: e.message })
    }
  }
  const { engine } = w
  if (req.method === 'GET' && p === '/api/orders') {
    const out = []
    for (const o of engine.orders.values()) out.push(outward(o, engine))
    return send(res, 200, out)
  }
  if (req.method === 'GET' && p.startsWith('/api/orders/')) {
    const o = engine.get(decodeURIComponent(p.slice('/api/orders/'.length)))
    return o ? send(res, 200, outward(o, engine)) : send(res, 404, { error: 'There is no such order.' })
  }
  if (req.method === 'POST' && p === '/vendor/events') {
    const b = await body(req)
    if (b && typeof b === 'object') engine.hint(b)
    return send(res, 200, { ok: true })
  }
  if (req.method === 'GET' && p === '/api/desk') {
    const s = snapshot(engine)
    s.demo = w.host ? { weather: w.host.weather, traffic: !!w.traffic, film: !!w.film, plan: w.plan ?? null, startedAt: w.startedAt ?? null } : null
    return send(res, 200, s)
  }
  if (req.method === 'GET' && p === '/api/desk/orders') return send(res, 200, listSet(engine, url.searchParams.get('set') ?? 'all', Date.now(), url.searchParams.get('q') ?? ''))
  if (req.method === 'GET' && p.startsWith('/api/desk/orders/')) {
    const o = engine.get(decodeURIComponent(p.slice('/api/desk/orders/'.length)))
    return o ? send(res, 200, detail(o, engine)) : send(res, 404, { error: 'There is no such order.' })
  }
  if (req.method === 'POST' && p === '/api/demo') {
    if (!w.host || w.film) return send(res, 404, { error: 'This Tollgate is not ours to change.' })
    const b = (await body(req)) ?? {}
    if (b.weather && WEATHER[b.weather]) w.host.set(b.weather)
    if (b.traffic === true && !w.traffic) w.traffic = startTraffic((c) => engine.take(c), () => 1.5, Math.floor(Math.random() * 1e6) + 1, 0.06)
    if (b.traffic === false && w.traffic) { w.traffic(); w.traffic = null }
    return send(res, 200, { weather: w.host.weather, traffic: !!w.traffic })
  }
  if (req.method === 'GET' && (p === '/' || p === '')) return file(res, path.join(WEB, url.searchParams.get('film') && !w.film ? 'film.html' : 'shop.html'))
  if (req.method === 'GET' && p === '/status') return file(res, path.join(WEB, 'status.html'))
  if (req.method === 'GET' && p.startsWith('/order/')) return file(res, path.join(WEB, 'status.html'))
  return send(res, 404, { error: 'not found' })
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x')
    let p = url.pathname
    if (p.length > 1 && p.endsWith('/') && p.includes('/api/')) p = p.slice(0, -1)
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' })
      return res.end()
    }
    if (req.method === 'GET' && p.startsWith('/assets/')) {
      const f = path.normalize(path.join(WEB, p.slice('/assets/'.length)))
      return f.startsWith(WEB) ? file(res, f) : send(res, 404, { error: 'not found' })
    }
    if (req.method === 'POST' && p === '/api/film') {
      const w = await startFilm()
      return send(res, 200, { world: w.prefix, plan: w.plan, lifeMs: FILM_LIFE_MS })
    }
    const m = /^\/w\/([0-9a-f]+)(\/.*)?$/.exec(p)
    if (m) {
      const w = worlds.get(`/w/${m[1]}`)
      if (!w) return send(res, 404, { error: 'That film is over.' })
      return await inWorld(w, req, res, m[2] ?? '/', url)
    }
    return await inWorld(main, req, res, p, url)
  } catch (e) {
    console.error(e)
    try { send(res, 500, { error: 'Something went wrong on our side.' }) } catch {}
  }
})
server.keepAliveTimeout = 30_000

// State is on disk before anything is built on it, so staying up is always better than falling over.
process.on('unhandledRejection', (e) => console.error('unhandled:', e))
process.on('uncaughtException', (e) => console.error('uncaught:', e))
await startMain()
// Before opening the door: if there are earlier records, make sure they belong to this Tollgate.
// Normally that is one look, a few milliseconds. If Tollgate is not answering we do not wait for it.
await Promise.race([main.engine.bootCheck.then(() => main.swapping), new Promise((r) => setTimeout(r, 500))])
server.listen(PORT, () => {
  console.log(`Pinwheel on http://127.0.0.1:${PORT}/   status page: http://127.0.0.1:${PORT}/status   Tollgate: ${main.engine.vendor}${VENDOR ? '' : ' (ours, from vendor/)'}`)
})
const bye = () => { for (const w of worlds.values()) if (w.host) w.host.stop(); process.exit(0) }
process.on('SIGINT', bye)
process.on('SIGTERM', bye)
