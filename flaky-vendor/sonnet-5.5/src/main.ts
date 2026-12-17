// ./run --port <n> [--vendor <url>]
import { Database } from 'bun:sqlite'
import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, normalize, resolve } from 'node:path'
import { handleApi, json } from './api'
import { handleFilm, stopFilms } from './film'
import { createWorld, stopWorld } from './world'

const ROOT = resolve(import.meta.dir, '..')
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const port = Number(arg('port') ?? process.env.PORT ?? 8080)
if (!Number.isInteger(port) || port <= 0) {
  console.error('usage: ./run --port <n> [--vendor <url>]')
  process.exit(2)
}

const freePort = () =>
  new Promise<number>((res, rej) => {
    const s = createServer()
    s.once('error', rej)
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port
      s.close(() => res(p))
    })
  })

let vendorUrl = arg('vendor')
let child: ReturnType<typeof Bun.spawn> | null = null
const demo = !vendorUrl
const hash = (s: string) => Array.from(new Bun.CryptoHasher('sha1').update(s).digest('hex')).slice(0, 8).join('')
let dbPath = join(ROOT, 'data', `shop-${port}-${hash(vendorUrl ?? 'demo')}.db`)

if (demo) {
  // The demo is a whole morning in one: a fresh Tollgate, and a shop that starts empty to match it.
  dbPath = join(ROOT, 'data', `demo-${port}.db`)
  for (const suffix of ['', '-wal', '-shm']) rmSync(dbPath + suffix, { force: true })
  const vp = await freePort()
  child = Bun.spawn([process.execPath, join(ROOT, 'src', 'vendor-runner.ts'), '--port', String(vp), '--day', join(ROOT, 'vendor', 'day.json'), '--hook', `http://127.0.0.1:${port}/vendor/events`], { stdout: 'ignore', stderr: 'inherit' })
  vendorUrl = `http://127.0.0.1:${vp}`
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`${vendorUrl}/charges?reference=ready`, { signal: AbortSignal.timeout(500) })
      break
    } catch {
      await Bun.sleep(100)
    }
  }
}

/** Books from a different day: if Tollgate has never heard of orders we settled a while ago, it is not the Tollgate they were made with. */
async function fromAnotherDay(path: string, vendor: string): Promise<boolean> {
  if (!existsSync(path)) return false
  try {
    const db = new Database(path, { readonly: true })
    const rows = db.query('SELECT data FROM orders').all() as { data: string }[]
    db.close()
    const old = rows
      .map((r) => JSON.parse(r.data))
      .filter((d) => d.status === 'paid' && d.keepId && d.decidedAt && Date.now() - d.decidedAt > 10_000)
      .slice(-3)
    if (!old.length) return false
    const seen = await Promise.all(
      old.map((d) =>
        fetch(`${vendor}/charges?reference=${encodeURIComponent(d.id)}`, { signal: AbortSignal.timeout(300) })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ),
    )
    return seen.every((x) => Array.isArray(x) && x.length === 0)
  } catch {
    return false
  }
}
if (!demo && (await fromAnotherDay(dbPath, vendorUrl!))) {
  console.log('The saved orders belong to a Tollgate that is no longer there; starting a clean shop (the old file is kept beside it).')
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  for (const suffix of ['', '-wal', '-shm']) if (existsSync(dbPath + suffix)) renameSync(dbPath + suffix, `${dbPath}.old-${stamp}${suffix}`)
}

const world = createWorld({ dbPath, vendorUrl: vendorUrl! })

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' }
function staticFile(path: string): Response | null {
  let rel = path === '/' ? '/index.html' : path
  rel = normalize(decodeURIComponent(rel))
  if (rel.includes('..')) return null
  if (!/\.[a-z0-9]+$/i.test(rel)) rel = '/index.html'
  const file = join(ROOT, 'ui', rel.replace(/^\/(ui\/)?/, ''))
  if (!file.startsWith(join(ROOT, 'ui'))) return null
  if (!existsSync(file)) return rel === '/index.html' ? null : new Response('not found', { status: 404 })
  const hit = { type: MIME[file.slice(file.lastIndexOf('.'))] ?? 'application/octet-stream', body: readFileSync(file) }
  return new Response(hit.body, { headers: { 'content-type': hit.type, 'cache-control': file.endsWith('.woff2') ? 'public, max-age=86400' : 'no-cache' } })
}

const serve = (hostname: string) =>
  Bun.serve({
  port,
  hostname,
  idleTimeout: 30,
  maxRequestBodySize: 256 * 1024,
  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname
    try {
      if (path.startsWith('/film/')) {
        const r = await handleFilm(path, req, url, { port })
        if (r) return r
      }
      const api = await handleApi(world, path, req, url)
      if (api) return api
      if (req.method === 'GET' || req.method === 'HEAD') return staticFile(path) ?? new Response('not found', { status: 404 })
      return json({ error: 'not found' }, 404)
    } catch (e) {
      console.error('request failed', req.method, path, e)
      return json({ error: 'something went wrong on our side; your order is not affected' }, 500)
    }
  },
})

// Dual-stack when the machine has IPv6, so 127.0.0.1 and localhost both work; plain IPv4 otherwise.
let server: ReturnType<typeof Bun.serve>
try {
  server = serve('::')
} catch {
  server = serve('0.0.0.0')
}

console.log(`Pinwheel is open at http://127.0.0.1:${server.port}/  (Tollgate: ${vendorUrl}${demo ? ', started here' : ''}; books: ${dbPath})`)

process.on('uncaughtException', (e) => console.error('uncaught', e))
process.on('unhandledRejection', (e) => console.error('unhandled', e))

let leaving = false
const leave = () => {
  if (leaving) return
  leaving = true
  stopFilms()
  try {
    stopWorld(world)
  } catch {}
  try {
    child?.kill()
  } catch {}
  process.exit(0)
}
process.on('SIGTERM', leave)
process.on('SIGINT', leave)
