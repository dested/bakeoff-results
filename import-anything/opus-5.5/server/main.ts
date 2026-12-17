import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, normalize, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { Shop } from './shop.ts'
import { PlainError } from '../engine/importer.ts'

const args = process.argv.slice(2)
const opt = (name: string) => { const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`)); return i < 0 ? undefined : args[i].includes('=') ? args[i].split('=')[1] : args[i + 1] }
const port = Number(opt('port') ?? process.env.PORT ?? 8080)
const dist = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist')

const shop = new Shop(opt('keep'))
// Each showing of the film gets a book of its own, and it is thrown away afterwards.
const showings = new Map<string, { shop: Shop; at: number }>()

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.csv': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json' }
const MAX = 60 * 1024 * 1024

function send(res: ServerResponse, status: number, body: unknown) {
  const s = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(s)
}

async function bodyOf(req: IncomingMessage): Promise<Buffer> {
  const parts: Buffer[] = []
  let n = 0
  for await (const c of req) {
    n += c.length
    if (n > MAX) throw new PlainError(413, 'That file is too big for a customer list.')
    parts.push(c as Buffer)
  }
  return Buffer.concat(parts)
}
async function jsonOf(req: IncomingMessage): Promise<Record<string, unknown>> {
  const b = await bodyOf(req)
  if (!b.length) return {}
  try {
    const v = JSON.parse(b.toString('utf8'))
    if (v && typeof v === 'object' && !Array.isArray(v)) return v
  } catch { /* said below */ }
  throw new PlainError(400, 'That isn’t JSON.')
}

async function api(shop: Shop, method: string, path: string, url: URL, req: IncomingMessage, res: ServerResponse) {
  const p = path.split('/').filter(Boolean).map(decodeURIComponent)
  const on = (m: string, ...shape: string[]) => method === m && p.length === shape.length && shape.every((s, i) => s === ':' || s === p[i])

  if (on('POST', 'imports')) return send(res, 200, { id: shop.bring(url.searchParams.get('name') || 'customers.csv', await bodyOf(req)) })
  if (on('GET', 'imports')) return send(res, 200, shop.history())
  if (on('GET', 'imports', ':')) return send(res, 200, shop.get(p[1]).report())
  if (on('GET', 'imports', ':', 'view')) return send(res, 200, shop.view(p[1]))
  if (on('POST', 'imports', ':', 'commit')) return send(res, 200, shop.commit(p[1]))
  if (on('POST', 'imports', ':', 'undo')) return send(res, 200, shop.undo(p[1]))
  if (on('PATCH', 'imports', ':', 'rows', ':')) {
    const line = Number(p[3])
    const body = await jsonOf(req)
    shop.type(p[1], [{ line, typed: body }])
    return send(res, 200, shop.rowState(p[1], line))
  }
  if (on('PATCH', 'imports', ':', 'rows')) {
    const body = await jsonOf(req)
    shop.type(p[1], (body.fixes as { line: number; typed: Record<string, unknown> }[]) ?? [])
    return send(res, 200, shop.view(p[1]))
  }
  if (on('POST', 'imports', ':', 'like')) {
    const b = await jsonOf(req)
    return send(res, 200, shop.like(p[1], Number(b.line), b.field as never, String(b.raw ?? ''), String(b.typed ?? '')))
  }
  if (on('POST', 'imports', ':', 'skip')) { const b = await jsonOf(req); shop.skip(p[1], Number(b.line), !!b.skipped); return send(res, 200, shop.view(p[1])) }
  if (on('POST', 'imports', ':', 'untype')) { const b = await jsonOf(req); shop.untype(p[1], Number(b.line)); return send(res, 200, shop.view(p[1])) }
  if (on('PATCH', 'imports', ':', 'columns')) { const b = await jsonOf(req); shop.column(p[1], b); return send(res, 200, shop.view(p[1])) }
  if (on('DELETE', 'imports', ':')) { shop.forget(p[1]); return send(res, 200, { ok: true }) }
  if (on('GET', 'customers')) return send(res, 200, shop.book.customers())
  throw new PlainError(404, 'There is nothing here.')
}

async function file(path: string, res: ServerResponse) {
  let f = normalize(decodeURIComponent(path)).replace(/^([/\\]|\.\.)+/, '')
  if (!f || f.endsWith('/')) f += 'index.html'
  const full = join(dist, f)
  if (!full.startsWith(dist)) throw new PlainError(404, 'There is nothing here.')
  try {
    if (!(await stat(full)).isFile()) throw 0
  } catch { throw new PlainError(404, 'There is nothing here.') }
  res.writeHead(200, { 'content-type': TYPES[extname(full)] ?? 'application/octet-stream', 'cache-control': extname(full) === '.woff2' ? 'max-age=86400' : 'no-cache' })
  res.end(await readFile(full))
}

const server = createServer(async (req, res) => {
  const method = req.method ?? 'GET'
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    if (path.startsWith('/api/')) return await api(shop, method, path.slice(4), url, req, res)
    if (path === '/showing' && method === 'POST') {
      for (const [k, v] of showings) if (Date.now() - v.at > 15 * 60e3) showings.delete(k)
      while (showings.size >= 12) showings.delete(showings.keys().next().value!)
      const id = randomUUID()
      showings.set(id, { shop: new Shop(), at: Date.now() })
      return send(res, 200, { base: `/showing/${id}` })
    }
    const show = /^\/showing\/([0-9a-f-]{36})\/api(\/.*)$/.exec(path)
    if (show) {
      const s = showings.get(show[1])
      if (!s) throw new PlainError(404, 'That showing is over.')
      return await api(s.shop, method, show[2], url, req, res)
    }
    if (method !== 'GET' && method !== 'HEAD') throw new PlainError(405, 'That can’t be done here.')
    await file(path, res)
  } catch (e) {
    if (res.headersSent) return res.end()
    if (e instanceof PlainError) return send(res, e.status, { error: e.message })
    if (e instanceof URIError) return send(res, 400, { error: 'That address can’t be read.' })
    console.error(e)
    send(res, 500, { error: 'Something went wrong on our side. Nothing was changed in your book.' })
  }
})
server.on('error', (e) => { console.error(String(e)); process.exit(1) })
server.listen(port, '127.0.0.1', () => console.log(`Foxglove is open at http://127.0.0.1:${port}/`))
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { server.close(); server.closeAllConnections(); process.exit(0) })
