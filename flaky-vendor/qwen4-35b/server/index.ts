import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { openDb } from './db'
import { OrderService } from './service'
import { VendorProcess, resolveVendorScript } from './vendor'
import { startFilm, stopFilm, filmRunning, filmMeta } from './film'

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const PUBLIC = join(ROOT, 'public')

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : process.argv[i + 1] ?? null
}

const PORT = Number(arg('port') ?? 3000)
const EXTERNAL_VENDOR = arg('vendor')

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const assetCache = new Map<string, Buffer>()
function asset(name: string): Buffer | null {
  if (assetCache.has(name)) return assetCache.get(name)!
  const path = join(PUBLIC, name)
  if (!existsSync(path)) return null
  const buf = readFileSync(path)
  assetCache.set(name, buf)
  return buf
}

function json(res: unknown, status = 200): Response {
  return Response.json(res, { status })
}

function html(name: string): Response {
  const buf = asset(name)
  if (!buf) return new Response('not found', { status: 404 })
  return new Response(buf, { status: 200, headers: { 'content-type': MIME['.html'] } })
}

let mainService: OrderService
let filmService: OrderService
let mainVendorProcess: VendorProcess | null = null

async function main() {
  let vendorUrl: string
  if (EXTERNAL_VENDOR) {
    vendorUrl = EXTERNAL_VENDOR.replace(/\/$/, '')
  } else {
    const script = resolveVendorScript(ROOT)
    if (!script) throw new Error('vendor/vendor.ts not found; pass --vendor <url>')
    mainVendorProcess = new VendorProcess(script, join(ROOT, 'vendor', 'day.json'), `http://127.0.0.1:${PORT}/vendor/events`, (l) => console.log(l))
    const vport = await mainVendorProcess.start()
    vendorUrl = `http://127.0.0.1:${vport}`
    console.log(`started bundled Tollgate on ${vendorUrl}`)
  }

  mainService = new OrderService('main', 'ord', openDb(join(ROOT, 'data', 'orders.db')), vendorUrl)
  mainService.start()
  filmService = new OrderService('film', 'film', openDb(join(ROOT, 'data', 'film.db')), 'http://127.0.0.1:1')

  const server = Bun.serve({
    port: PORT,
    hostname: '127.0.0.1',
    idleTimeout: 120,
    async fetch(req) {
      const url = new URL(req.url)
      const path = url.pathname
      try {
        if (req.method === 'GET' || req.method === 'HEAD') {
          if (path === '/' || path === '/index.html') {
            if (url.searchParams.get('film') === '1') return html('film.html')
            return html('index.html')
          }
          if (path === '/admin' || path === '/admin.html') return html('admin.html')
          if (path === '/film' || path === '/film.html') return html('film.html')
          if (path === '/style.css') return fileResp('style.css', 'text/css')
          if (path === '/app.js') return fileResp('app.js', 'text/javascript')
          if (path === '/admin.js') return fileResp('admin.js', 'text/javascript')
          if (path === '/film.js') return fileResp('film.js', 'text/javascript')
          if (path === '/sound.js') return fileResp('sound.js', 'text/javascript')
          if (path === '/kite.svg') return fileResp('kite.svg', 'image/svg+xml')
          if (path === '/favicon.ico') return fileResp('kite.svg', 'image/svg+xml')
          if (path === '/api/health') return json({ ok: true })
        }

        if (req.method === 'POST' && path === '/api/orders') return await handleCreateOrder(req)
        if (req.method === 'GET' && path === '/api/orders') return handleListOrders()
        const orderMatch = /^\/api\/orders\/([^/]+)$/.exec(path)
        if (req.method === 'GET' && orderMatch) return handleGetOrder(orderMatch[1])
        const timelineMatch = /^\/api\/orders\/([^/]+)\/timeline$/.exec(path)
        if (req.method === 'GET' && timelineMatch) return handleTimeline(timelineMatch[1])

        if (req.method === 'POST' && path === '/vendor/events') return await handleVendorEvents(req)

        if (req.method === 'GET' && path === '/api/admin/state') return json(mainService.adminState())
        const adminOrder = /^\/api\/admin\/order\/([^/]+)$/.exec(path)
        if (req.method === 'GET' && adminOrder) return json(detailFor(mainService, adminOrder[1]))

        if (req.method === 'GET' && path === '/api/film/meta') return json(filmMeta())
        if (req.method === 'POST' && path === '/api/film/start') return await handleFilmStart()
        if (req.method === 'GET' && path === '/api/film/state') return json(filmService.adminState())
        const filmOrder = /^\/api\/film\/order\/([^/]+)$/.exec(path)
        if (req.method === 'GET' && filmOrder) return json(detailFor(filmService, filmOrder[1]))
        if (req.method === 'POST' && path === '/api/film/stop') {
          stopFilm(filmService)
          return json({ ok: true })
        }

        return json({ error: 'not found' }, 404)
      } catch (err) {
        console.error('request error', err)
        return json({ error: 'internal error' }, 500)
      }
    },
  })

  console.log(`Pinwheel on http://127.0.0.1:${PORT}/`)
  console.log(`status page on http://127.0.0.1:${PORT}/admin`)

  const shutdown = () => {
    try {
      server.stop(true)
    } catch {
      /* ignore */
    }
    mainService?.stop()
    filmService?.stop()
    stopFilm(filmService)
    mainVendorProcess?.stop()
    setTimeout(() => process.exit(0), 100)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

function fileResp(name: string, type: string): Response {
  const buf = asset(name)
  if (!buf) return new Response('not found', { status: 404 })
  return new Response(buf, { status: 200, headers: { 'content-type': type, 'cache-control': 'no-store' } })
}

function detailFor(service: OrderService, id: string) {
  const order = service.getOrder(id)
  if (!order) return { error: 'no such order' }
  const state = service.adminState()
  const view = state.orders.find((o) => o.id === id) ?? null
  return { order: view, timeline: service.timeline(id) }
}

async function handleCreateOrder(req: Request): Promise<Response> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid json' }, 400)
  }
  const b = body as Record<string, unknown>
  const key = typeof b.key === 'string' ? b.key.trim() : ''
  const card = typeof b.card === 'string' ? b.card.trim() : ''
  const customer = typeof b.customer === 'string' ? b.customer : ''
  const item = typeof b.item === 'string' ? b.item : ''
  const amountCents = Number(b.amountCents)
  if (!key) return json({ error: 'key is required' }, 400)
  if (!card) return json({ error: 'card is required' }, 400)
  if (!Number.isInteger(amountCents) || amountCents <= 0) return json({ error: 'amountCents must be a positive whole number' }, 400)
  const { order, created } = mainService.createOrder({ key, customer, item, card, amountCents })
  mainService.wake()
  return json({ id: order.id, status: order.status }, created ? 201 : 200)
}

function handleListOrders(): Response {
  const orders = mainService.listOrders()
  return json(orders.map((o) => ({ id: o.id, key: o.key, status: o.status, message: o.message })))
}

function handleGetOrder(id: string): Response {
  const order = mainService.getOrder(id)
  if (!order) return json({ error: 'no such order' }, 404)
  return json({ id: order.id, key: order.key, status: order.status, message: order.message })
}

function handleTimeline(id: string): Response {
  const service = id.startsWith('film_') ? filmService : mainService
  const order = service.getOrder(id)
  if (!order) return json({ error: 'no such order' }, 404)
  return json({ id: order.id, events: service.timeline(id).map((e) => ({ at: e.at, kind: e.kind, detail: safeParse(e.detail) })) })
}

async function handleVendorEvents(req: Request): Promise<Response> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = null
  }
  const evt = (body ?? {}) as { event?: string; id?: string; reference?: string }
  const reference = typeof evt.reference === 'string' ? evt.reference : ''
  const service = reference.startsWith('film_') ? filmService : mainService
  try {
    service.handleVendorEvent(evt)
  } catch (err) {
    console.error('event error', err)
  }
  return new Response(null, { status: 200 })
}

async function handleFilmStart(): Promise<Response> {
  await startFilm(mainService, filmService, ROOT, PORT)
  return json({ ok: true, running: filmRunning() })
}

function safeParse(s: string) {
  try {
    return JSON.parse(s)
  } catch {
    return {}
  }
}

main().catch((err) => {
  console.error('fatal', err)
  process.exit(1)
})