import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { World } from './engine'
import { FILM_DAY } from './film'

const ROOT =
  process.env.PINWHEEL_ROOT ||
  (existsSync(resolve(import.meta.dir, '../vendor/VENDOR.md')) ? resolve(import.meta.dir, '..') : process.cwd())
const PUBLIC = join(ROOT, 'public')
const DATA = join(ROOT, 'data')
mkdirSync(DATA, { recursive: true })

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`)
  if (i < 0) return null
  return process.argv[i + 1] ?? null
}

const PORT = Number(arg('port') ?? 3000)
if (!Number.isFinite(PORT) || PORT <= 0) {
  console.error('usage: ./run --port <n> [--vendor <url>]')
  process.exit(2)
}
const VENDOR_ARG = arg('vendor')

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    },
  })
}

async function freePort(): Promise<number> {
  const s = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch() {
      return new Response('')
    },
  })
  const p = s.port
  await s.stop(true)
  return p
}

function spawnVendor(vendorPort: number, dayPath: string, hookUrl: string) {
  return Bun.spawn(['bun', join(ROOT, 'vendor', 'vendor.ts'), '--port', String(vendorPort), '--day', dayPath, '--hook', hookUrl], {
    stdin: 'ignore',
    stdout: 'ignore',
    stderr: 'inherit',
  })
}

async function waitForVendor(vendorPort: number, timeoutMs = 4000): Promise<boolean> {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    try {
      const res = await fetch(`http://127.0.0.1:${vendorPort}/charges`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(400),
      })
      await res.text().catch(() => '')
      return true
    } catch {
      await Bun.sleep(30)
    }
  }
  return false
}

// ---------- Main world / vendor ----------

let mainVendorProc: ReturnType<typeof Bun.spawn> | null = null
const PID_FILE = join(DATA, `vendor-${PORT}.pid`)

function cleanupOldVendor() {
  try {
    const oldPid = Number(readFileSync(PID_FILE, 'utf8').trim())
    if (oldPid > 0) {
      try {
        const cmd = readFileSync(`/proc/${oldPid}/cmdline`, 'utf8')
        if (cmd.includes('vendor/vendor.ts')) {
          try {
            process.kill(oldPid, 'SIGTERM')
          } catch {}
        }
      } catch {}
    }
  } catch {}
  try {
    unlinkSync(PID_FILE)
  } catch {}
}

let mainVendorUrl = ''
if (VENDOR_ARG) {
  mainVendorUrl = VENDOR_ARG.replace(/\/+$/, '')
} else {
  cleanupOldVendor()
  const vp = await freePort()
  mainVendorUrl = `http://127.0.0.1:${vp}`
  mainVendorProc = spawnVendor(vp, join(ROOT, 'vendor', 'day.json'), `http://127.0.0.1:${PORT}/vendor/events`)
  try {
    writeFileSync(PID_FILE, String(mainVendorProc.pid))
  } catch {}
  await waitForVendor(vp)
}

const mainWorld = new World({
  dbPath: join(DATA, 'pinwheel.sqlite'),
  vendorUrl: mainVendorUrl,
  label: 'main',
})

// ---------- Film world ----------

type FilmState = { world: World | null; proc: ReturnType<typeof Bun.spawn> | null; port: number }
let filmState: FilmState = { world: null, proc: null, port: 0 }
let filmStartChain: Promise<any> = Promise.resolve()

function stopFilm() {
  if (filmState.world) {
    try {
      filmState.world.stop()
    } catch {}
  }
  if (filmState.proc) {
    try {
      filmState.proc.kill('SIGTERM')
    } catch {}
    try {
      filmState.proc
        .exited?.then(() => {})
        .catch(() => {})
    } catch {}
  }
  filmState = { world: null, proc: null, port: 0 }
}

async function doStartFilm() {
  stopFilm()
  const fport = await freePort()
  const dayPath = `/tmp/pinwheel-film-day-${process.pid}.json`
  writeFileSync(dayPath, JSON.stringify(FILM_DAY))
  const proc = spawnVendor(fport, dayPath, `http://127.0.0.1:${PORT}/vendor/events/film`)
  await waitForVendor(fport, 5000)
  const world = new World({
    dbPath: ':memory:',
    vendorUrl: `http://127.0.0.1:${fport}`,
    deterministicIds: true,
    label: 'film',
  })
  filmState = { world, proc, port: fport }
  return { ok: true, startedAt: Date.now(), vendorPort: fport }
}

function startFilm(): Promise<any> {
  const run = filmStartChain.then(() => doStartFilm())
  filmStartChain = run.catch(() => {})
  return run
}

// ---------- API ----------

function validateOrderInput(body: any): { ok: true; value: any } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'JSON body is required' }
  if (typeof body.key !== 'string' || body.key.length === 0 || body.key.length > 500) {
    return { ok: false, error: 'key must be a non-empty string' }
  }
  if (typeof body.customer !== 'string' || body.customer.trim().length === 0 || body.customer.length > 500) {
    return { ok: false, error: 'customer must be a non-empty string' }
  }
  if (typeof body.item !== 'string' || body.item.trim().length === 0 || body.item.length > 500) {
    return { ok: false, error: 'item must be a non-empty string' }
  }
  if (typeof body.card !== 'string' || body.card.trim().length === 0 || body.card.length > 100) {
    return { ok: false, error: 'card must be a non-empty string' }
  }
  const amount = body.amountCents
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000) {
    return { ok: false, error: 'amountCents must be a positive whole number' }
  }
  return {
    ok: true,
    value: {
      key: body.key,
      customer: body.customer,
      item: body.item,
      card: body.card,
      amountCents: amount,
    },
  }
}

async function handleWorldApi(world: World, sub: string, req: Request, url: URL): Promise<Response> {
  const method = req.method.toUpperCase()

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
        'access-control-allow-headers': 'content-type',
      },
    })
  }

  if (method === 'POST' && sub === '/orders') {
    let body: any = null
    try {
      body = await req.json()
    } catch {
      return json({ error: 'invalid JSON' }, 400)
    }
    // Same key is the same order, even if the client retries with a slightly different body.
    if (body && typeof body === 'object' && typeof body.key === 'string' && body.key.length > 0) {
      const existing = world.getOrderBasicByKey?.(body.key)
      if (existing) return json({ id: existing.id, status: existing.status })
    }
    const v = validateOrderInput(body)
    if (!v.ok) return json({ error: v.error }, 400)
    const res = world.createOrder(v.value)
    return json({ id: res.id, status: res.status })
  }

  if (method === 'GET' && sub === '/orders') {
    return json(world.getAllOrdersBasic())
  }

  if (method === 'GET' && sub === '/shop') {
    return json(world.getShop())
  }

  if (method === 'GET' && sub === '/shop/orders') {
    const view = url.searchParams.get('view') || 'all'
    return json(world.getShopOrders(view))
  }

  if (method === 'GET' && sub === '/health') {
    return json(world.publicHealth())
  }

  const detailMatch = /^\/orders\/([^/]+)\/timeline$/.exec(sub)
  if (method === 'GET' && detailMatch) {
    let id = ''
    try {
      id = decodeURIComponent(detailMatch[1] ?? '')
    } catch {
      id = detailMatch[1] ?? ''
    }
    const d = world.getOrderDetail(id)
    if (!d) return json({ error: 'no such order' }, 404)
    return json(d)
  }

  const oneMatch = /^\/orders\/([^/]+)$/.exec(sub)
  if (method === 'GET' && oneMatch) {
    let id = ''
    try {
      id = decodeURIComponent(oneMatch[1] ?? '')
    } catch {
      id = oneMatch[1] ?? ''
    }
    const o = world.getOrderBasic(id)
    if (!o) return json({ error: 'no such order' }, 404)
    return json(o)
  }

  return json({ error: 'not found' }, 404)
}

async function handleApi(req: Request, url: URL): Promise<Response> {
  const p = url.pathname
  if ((p === '/api/film/start' || p === '/api/film/reset') && req.method.toUpperCase() === 'POST') {
    try {
      const r = await startFilm()
      return json(r)
    } catch (e) {
      console.error('film start failed', e)
      return json({ error: 'could not start film' }, 500)
    }
  }
  if (p.startsWith('/api/film/')) {
    const sub = p.slice('/api/film'.length)
    if (!filmState.world) return json({ error: 'film not started' }, 409)
    return handleWorldApi(filmState.world, sub, req, url)
  }
  if (p.startsWith('/api/')) {
    return handleWorldApi(mainWorld, p.slice('/api'.length), req, url)
  }
  return json({ error: 'not found' }, 404)
}

// ---------- Static ----------

const ASSETS: Record<string, { file: string; type: string }> = {
  '/app.js': { file: 'app.js', type: 'application/javascript; charset=utf-8' },
  '/styles.css': { file: 'styles.css', type: 'text/css; charset=utf-8' },
  '/favicon.svg': { file: 'favicon.svg', type: 'image/svg+xml' },
}

async function handleStatic(req: Request, url: URL): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('method not allowed', { status: 405 })
  const p = url.pathname
  if (p === '/' || p === '/shop' || p === '/status' || p.startsWith('/order/')) {
    const f = Bun.file(join(PUBLIC, 'index.html'))
    if (!(await f.exists())) return new Response('index missing', { status: 500 })
    return new Response(f, {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
    })
  }
  const asset = ASSETS[p]
  if (asset) {
    const f = Bun.file(join(PUBLIC, asset.file))
    if (!(await f.exists())) return new Response('missing', { status: 404 })
    return new Response(f, {
      headers: { 'content-type': asset.type, 'cache-control': 'no-cache' },
    })
  }
  return new Response('not found', { status: 404 })
}

// ---------- Server ----------

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  idleTimeout: 60,
  async fetch(req) {
    const url = new URL(req.url)
    const p = url.pathname
    try {
      if (p === '/vendor/events' || p === '/vendor/events/film') {
        let body: any = null
        try {
          body = await req.json()
        } catch {
          body = null
        }
        if (p === '/vendor/events/film') {
          if (filmState.world && !filmState.world.isStopped()) filmState.world.handleVendorEvent(body)
        } else {
          if (!mainWorld.isStopped()) mainWorld.handleVendorEvent(body)
        }
        return json({ ok: true })
      }
      if (p.startsWith('/api/')) return await handleApi(req, url)
      return await handleStatic(req, url)
    } catch (e) {
      console.error('request error', p, e)
      return json({ error: 'internal error' }, 500)
    }
  },
})

console.log(`Pinwheel on http://127.0.0.1:${PORT} (Tollgate at ${mainVendorUrl})`)

let shuttingDown = false
function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  try {
    server.stop(true)
  } catch {}
  try {
    stopFilm()
  } catch {}
  try {
    mainWorld.stop()
  } catch {}
  if (mainVendorProc) {
    try {
      mainVendorProc.kill('SIGTERM')
    } catch {}
    try {
      if (Number(readFileSync(PID_FILE, 'utf8').trim()) === mainVendorProc.pid) unlinkSync(PID_FILE)
    } catch {}
  }
  process.exit(code)
}

process.on('SIGTERM', () => shutdown(0))
process.on('SIGINT', () => shutdown(0))
process.on('exit', () => {
  try {
    if (mainVendorProc) mainVendorProc.kill('SIGTERM')
  } catch {}
})
