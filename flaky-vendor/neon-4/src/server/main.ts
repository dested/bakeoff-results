import { existsSync, readFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { type Day, startVendor } from '../../vendor/vendor'
import { KITE_CATALOG } from '../shared/catalog'
import type { CreateOrderRequest } from '../shared/types'
import { PinwheelStore } from './db'
import { OrderEngine } from './engine'
import { FilmManager } from './film'
import { createSseResponse } from './sse'

const ROOT_DIR = resolve(import.meta.dir, '../..')
const DIST_DIR = join(ROOT_DIR, 'dist')
const DATA_DIR = join(ROOT_DIR, 'data')

function parseArg(name: string): string | null {
  const args = process.argv.slice(2)
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (a === `--${name}`) {
      return args[i + 1] ?? null
    }
    if (a.startsWith(`--${name}=`)) {
      return a.slice(name.length + 3)
    }
  }
  return null
}

function findFreePort(preferred?: number): number {
  if (preferred) {
    try {
      const probe = Bun.serve({ port: preferred, hostname: '127.0.0.1', fetch: () => new Response('') })
      void probe.stop(true)
      return preferred
    } catch {
      // fall through to ephemeral
    }
  }
  const probe = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('') })
  const port = probe.port!
  void probe.stop(true)
  return port
}

function slugifyVendor(url: string): string {
  return url
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 64)
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
}

function serveStatic(pathname: string): Response {
  const clean = pathname === '/' ? '/index.html' : pathname
  const candidate = resolve(DIST_DIR, `.${clean}`)
  // Guard against path traversal
  if (candidate.startsWith(DIST_DIR) && existsSync(candidate) && !candidate.endsWith('/')) {
    const ext = extname(candidate).toLowerCase()
    const file = Bun.file(candidate)
    return new Response(file, {
      headers: {
        'content-type': MIME[ext] ?? 'application/octet-stream',
        'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      },
    })
  }
  // SPA fallback
  const indexHtml = join(DIST_DIR, 'index.html')
  if (existsSync(indexHtml)) {
    return new Response(Bun.file(indexHtml), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
    })
  }
  return new Response('Pinwheel frontend not built yet. Run ./build first.', { status: 503 })
}

async function parseOrderRequest(req: Request): Promise<{ ok: true; data: CreateOrderRequest } | { ok: false; error: string }> {
  const raw: unknown = await req.json().catch(() => null)
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'Request body must be valid JSON' }
  }
  const obj = raw as Record<string, unknown>
  const key = typeof obj.key === 'string' ? obj.key.trim() : ''
  const customer = typeof obj.customer === 'string' ? obj.customer.trim() : ''
  const item = typeof obj.item === 'string' ? obj.item.trim() : ''
  const card = typeof obj.card === 'string' ? obj.card.trim() : ''
  const amountCents = Number(obj.amountCents)

  if (!key) return { ok: false, error: 'key is required' }
  if (!customer) return { ok: false, error: 'customer is required' }
  if (!item) return { ok: false, error: 'item is required' }
  if (!card) return { ok: false, error: 'card is required' }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: 'amountCents must be a positive integer' }
  }
  return { ok: true, data: { key, customer, item, card, amountCents } }
}

async function handleEngineRoutes(
  engine: OrderEngine,
  req: Request,
  subpath: string,
): Promise<Response | null> {
  // POST /orders
  if (req.method === 'POST' && subpath === '/orders') {
    const parsed = await parseOrderRequest(req)
    if (!parsed.ok) return json({ error: parsed.error }, 400)
    const { response, created } = engine.createOrder(parsed.data)
    return json(response, created ? 201 : 200)
  }

  // GET /orders
  if (req.method === 'GET' && subpath === '/orders') {
    return json(engine.listPublicOrders())
  }

  // GET /orders/:id
  const singleOrder = /^\/orders\/([^/]+)$/.exec(subpath)
  if (req.method === 'GET' && singleOrder) {
    const order = engine.getPublicOrder(decodeURIComponent(singleOrder[1]!))
    return order ? json(order) : json({ error: 'order not found' }, 404)
  }

  // GET /ops/summary
  if (req.method === 'GET' && subpath === '/ops/summary') {
    return json(engine.getOpsSummary())
  }

  // GET /ops/orders
  if (req.method === 'GET' && subpath === '/ops/orders') {
    return json(engine.listOpsOrders())
  }

  // GET /ops/stream
  if (req.method === 'GET' && subpath === '/ops/stream') {
    return createSseResponse(engine, req)
  }

  // GET /ops/orders/:id
  const opsOrder = /^\/ops\/orders\/([^/]+)$/.exec(subpath)
  if (req.method === 'GET' && opsOrder) {
    const detail = engine.getOpsOrderDetail(decodeURIComponent(opsOrder[1]!))
    return detail ? json(detail) : json({ error: 'order not found' }, 404)
  }

  // POST /ops/orders/:id/check
  const opsCheck = /^\/ops\/orders\/([^/]+)\/check$/.exec(subpath)
  if (req.method === 'POST' && opsCheck) {
    const detail = await engine.operatorCheckOrder(decodeURIComponent(opsCheck[1]!))
    return detail ? json(detail) : json({ error: 'order not found' }, 404)
  }

  // POST /ops/orders/:id/flag
  const opsFlag = /^\/ops\/orders\/([^/]+)\/flag$/.exec(subpath)
  if (req.method === 'POST' && opsFlag) {
    const body = (await req.json().catch(() => ({}))) as { flagged?: boolean; note?: string | null }
    const detail = engine.setManualFlag(
      decodeURIComponent(opsFlag[1]!),
      Boolean(body.flagged),
      typeof body.note === 'string' ? body.note.trim() || null : null,
    )
    return detail ? json(detail) : json({ error: 'order not found' }, 404)
  }

  return null
}

// --- Boot ---
const port = Number(parseArg('port') ?? process.env.PORT ?? 3000)
const vendorArg = parseArg('vendor')
const dbArg = parseArg('db') ?? process.env.PINWHEEL_DB ?? null

let localVendor: ReturnType<typeof startVendor> | null = null
let vendorUrl: string

if (vendorArg) {
  vendorUrl = vendorArg.replace(/\/+$/, '')
} else {
  const localVendorPort = findFreePort(9000)
  const dayPath = join(ROOT_DIR, 'vendor', 'day.json')
  const day: Day = JSON.parse(readFileSync(dayPath, 'utf8'))
  localVendor = startVendor({
    port: localVendorPort,
    day,
    hook: `http://127.0.0.1:${port}/vendor/events`,
  })
  vendorUrl = `http://127.0.0.1:${localVendorPort}`
  console.log(`[pinwheel] Started built-in Tollgate at ${vendorUrl} (using vendor/day.json)`)
}

const dbPath =
  dbArg ??
  join(
    DATA_DIR,
    vendorArg ? `state-vendor-${slugifyVendor(vendorUrl)}.db` : `state-local-${port}.db`,
  )

const store = new PinwheelStore(dbPath)
const engine = new OrderEngine({ store, vendorUrl })
engine.start()

const filmManager = new FilmManager(port)

const server = Bun.serve({
  port,
  hostname: '127.0.0.1',
  idleTimeout: 120,
  async fetch(req) {
    const url = new URL(req.url)
    const { pathname } = url

    // Tollgate webhook for primary engine
    if (req.method === 'POST' && pathname === '/vendor/events') {
      const payload = (await req.json().catch(() => ({}))) as {
        event?: string
        id?: string
        reference?: string
      }
      engine.handleWebhook(payload)
      return json({ ok: true })
    }

    // Catalog
    if (req.method === 'GET' && pathname === '/api/catalog') {
      return json(KITE_CATALOG)
    }

    // Film session endpoints (100% isolated from primary DB and primary vendor)
    if (req.method === 'POST' && pathname === '/api/film/start') {
      const session = filmManager.startSession()
      return json({ sessionId: session.id, startedAt: session.startedAt }, 201)
    }

    const filmMatch = /^\/api\/film\/([^/]+)(\/.*)$/.exec(pathname)
    if (filmMatch) {
      const sid = filmMatch[1]!
      const subpath = filmMatch[2]!
      const session = filmManager.get(sid)
      if (!session) return json({ error: 'film session not found' }, 404)

      if (req.method === 'POST' && subpath === '/stop') {
        filmManager.dispose(sid)
        return json({ ok: true })
      }
      if (req.method === 'POST' && subpath === '/vendor/events') {
        const payload = (await req.json().catch(() => ({}))) as {
          event?: string
          id?: string
          reference?: string
        }
        session.engine.handleWebhook(payload)
        return json({ ok: true })
      }
      const res = await handleEngineRoutes(session.engine, req, subpath)
      if (res) return res
      return json({ error: 'not found' }, 404)
    }

    // Primary engine API routes (/api/orders, /api/ops/...)
    if (pathname.startsWith('/api/')) {
      const subpath = pathname.slice(4) // strip '/api'
      const res = await handleEngineRoutes(engine, req, subpath)
      if (res) return res
      return json({ error: 'not found' }, 404)
    }

    // Health check endpoint
    if (req.method === 'GET' && pathname === '/healthz') {
      return json({ ok: true, vendorUrl })
    }

    // Frontend static assets & SPA routes
    return serveStatic(pathname)
  },
})

console.log(`[pinwheel] Order service listening on http://127.0.0.1:${server.port} (vendor: ${vendorUrl})`)

function shutdown() {
  filmManager.disposeAll()
  engine.stop()
  localVendor?.stop()
  void server.stop(true)
  store.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
