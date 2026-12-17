// The server: the documented API, a few extra routes for the page, and the built page itself.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Refusal, Workspace } from './workspace.ts'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? undefined : (process.argv[i + 1] ?? '')
}
const port = Number(arg('port') ?? process.env.PORT ?? 4321)
const keep = process.argv.includes('--keep')
const dataDir = resolve(arg('data') || join(root, 'data'))
const bookFile = join(dataDir, 'book.json')
const dist = join(root, 'web', 'dist')

// ---- the shop's book. Every start is an empty book unless asked to reopen the last one.

let shop = new Workspace()
try {
  mkdirSync(dataDir, { recursive: true })
  if (existsSync(bookFile)) {
    const aside = join(dataDir, `book.${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
    if (keep || arg('data') !== undefined) {
      try {
        shop = Workspace.load(readFileSync(bookFile, 'utf8'))
      } catch (e) {
        renameSync(bookFile, aside)
        console.error(`The saved book could not be read; it is kept at ${aside}. Starting with an empty one.`)
      }
    } else renameSync(bookFile, aside)
  }
} catch (e) {
  console.error('Cannot keep the book on disk, so it will only last while this is running:', e instanceof Error ? e.message : e)
}

let pending: NodeJS.Timeout | null = null
const write = () => {
  if (pending) clearTimeout(pending)
  pending = null
  try {
    writeFileSync(bookFile + '.tmp', shop.save())
    renameSync(bookFile + '.tmp', bookFile)
  } catch (e) {
    console.error('Could not save the book to disk:', e instanceof Error ? e.message : e)
  }
}
shop.onChange = () => {
  pending ??= setTimeout(write, 150)
}
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    if (pending) write()
    process.exit(0)
  })

// ---- throwaway books, for the film: nothing done in them is kept

const sandboxes = new Map<string, Workspace>()
function workspaceFor(req: IncomingMessage): Workspace {
  const token = req.headers['x-foxglove-book']
  if (typeof token !== 'string' || !token) return shop
  let ws = sandboxes.get(token)
  if (!ws) {
    sandboxes.set(token, (ws = new Workspace()))
    if (sandboxes.size > 8) sandboxes.delete(sandboxes.keys().next().value!)
  }
  return ws
}

// ---- http

const MAX = 40 * 1024 * 1024

function body(req: IncomingMessage): Promise<Buffer> {
  return new Promise((done, fail) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size <= MAX) chunks.push(c)
    })
    req.on('end', () => (size > MAX ? fail(new Refusal('That file is over 40 MB. Is it really the customer list?', 413)) : done(Buffer.concat(chunks))))
    req.on('error', fail)
  })
}

const json = async (req: IncomingMessage) => {
  const text = (await body(req)).toString('utf8')
  try {
    return text ? JSON.parse(text) : {}
  } catch {
    throw new Refusal('That was not JSON.')
  }
}

const send = (res: ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(data))
}

/** The book is for this computer only: no other website may read it or write to it. */
function ownPage(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  if (!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(host)) return false
  const origin = req.headers.origin
  return !origin || req.method === 'GET' || origin === `http://${host}`
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  if (!ownPage(req)) throw new Refusal('This book can only be opened from this computer.', 403)
  const ws = workspaceFor(req)
  const method = req.method ?? 'GET'
  const parts = url.pathname.split('/').filter(Boolean).slice(1)
  const [what, id, action, arg1] = parts

  if (what === 'customers' && !id && method === 'GET') return send(res, 200, ws.book.list())
  if (what !== 'imports') throw new Refusal('Not found.', 404)

  if (!id) {
    if (method === 'POST') {
      const imp = ws.create(url.searchParams.get('name') || 'customers.csv', new Uint8Array(await body(req)))
      return send(res, 201, { id: imp.id })
    }
    if (method === 'GET') return send(res, 200, ws.list())
  } else if (!action) {
    if (method === 'GET') return send(res, 200, url.searchParams.has('full') ? ws.detail(id) : ws.summary(id))
  } else if (action === 'rows' && arg1) {
    const line = Number(arg1)
    if (method === 'PATCH') return send(res, 200, ws.fix(id, line, await json(req)))
    if (method === 'DELETE') {
      ws.unfix(id, line)
      return send(res, 200, {})
    }
  } else if (action === 'commit' && method === 'POST') {
    return send(res, 200, ws.commit(id))
  } else if (action === 'undo') {
    if (method === 'POST') return send(res, 200, ws.undo(id))
    if (method === 'GET') return send(res, 200, ws.undoPreview(id))
  } else if (action === 'columns' && method === 'POST') {
    const b = await json(req)
    if (!b || typeof b !== 'object') throw new Refusal('Say which column, and what it is.')
    if (b.order) ws.setDateOrder(id, Number(b.index), b.order)
    else ws.setColumn(id, Number(b.index), b.field)
    return send(res, 200, ws.detail(id))
  }
  throw new Refusal('Not found.', 404)
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.csv': 'text/csv',
  '.png': 'image/png',
  '.json': 'application/json',
}

function page(res: ServerResponse, url: URL) {
  let decoded: string
  try {
    decoded = decodeURIComponent(url.pathname)
  } catch {
    res.writeHead(404).end('Not found')
    return
  }
  let path = normalize(decoded).replace(/^(\.\.[/\\])+/, '')
  if (path === '/' || path === '\\') path = '/index.html'
  let file = join(dist, path)
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
    if (extname(path)) {
      res.writeHead(404).end('Not found')
      return
    }
    file = join(dist, 'index.html')
  }
  if (!existsSync(file)) {
    res.writeHead(500, { 'content-type': 'text/plain' }).end('The page has not been built yet. Run ./build first.')
    return
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
  res.end(readFileSync(file))
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) await api(req, res, url)
    else page(res, url)
  } catch (e) {
    if (e instanceof Refusal) return send(res, e.status, { error: e.message })
    console.error(e)
    send(res, 500, { error: 'Something went wrong on our side. Nothing in your book was changed.' })
  }
})
server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try ./run --port ${port + 1}` : e.message)
  process.exit(1)
})
server.listen(port, '127.0.0.1', () => console.log(`Foxglove is at http://127.0.0.1:${port}/`))
