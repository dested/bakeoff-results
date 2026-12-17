import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 3000
const dataDirectory = process.env.HARBOR_DATA || '.data'
fs.mkdirSync(dataDirectory, { recursive: true })
const db = new DatabaseSync(path.join(dataDirectory, 'harbor.db'))
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, owner TEXT, data TEXT, arrived INTEGER);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, owner TEXT, claim TEXT, data TEXT, arrived INTEGER);
CREATE TABLE IF NOT EXISTS payments(owner TEXT PRIMARY KEY, method TEXT, paid INTEGER);
`)
function reply(thing) {
  if (thing.safe === 'no')
    return 'June, please get to safety and call 911 if you need emergency help. I have your report. Let me know when everyone is safe.'
  const got = thing.photos?.length
    ? thing.photos.length === 1
      ? 'your report and photo'
      : 'your report and photos'
    : 'your report'
  if (thing.kind === 'auto')
    return 'Hi June, I’m Lena. I have ' + got + '. Is the Subaru safe to drive? I can help arrange a tow.'
  if (thing.kind === 'home')
    return (
      'Hi June, I’m Lena. I have ' +
      got +
      '. Is your house safe to stay in tonight? I can help find a place nearby.'
    )
  return (
    'Hi June, I’m Lena. I have ' + got + '. Is the boat secured? I’ll check on repairs with the marina.'
  )
}
function respond(m) {
  if (m.photos?.length && !/tow/i.test(m.text))
    return 'I got the photo, June. I’ll review it with the repair team and send you an update here by tomorrow.'
  if (/tow|can’t drive|not safe to drive/i.test(m.text))
    return 'Stay somewhere safe, off the road. I’ll call you to confirm the pickup location before I send a truck.'
  if (/safe to drive/i.test(m.text))
    return 'Thanks, June. I’ll contact the repair shop and send you an update by tomorrow.'
  if (/deductible|cover|cost/i.test(m.text))
    return 'I’ll check your policy against the damage and send the coverage details and your share here by tomorrow.'
  return 'Thanks, June. I’ve added your message to the file. I’ll check the details and follow up by tomorrow.'
}
function inbox(owner) {
  const out = []
  for (const { id, data, arrived } of db
    .prepare('SELECT id,data,arrived FROM reports WHERE owner=?')
    .all(owner)) {
    if (Date.now() >= arrived + 4100)
      out.push({
        id: 'r-' + id,
        claim: id,
        time: arrived + 4100,
        text: reply(JSON.parse(data)),
        first: true,
      })
  }
  for (const { id, claim, data, arrived } of db
    .prepare('SELECT * FROM messages WHERE owner=?')
    .all(owner)) {
    if (Date.now() >= arrived + 2300)
      out.push({ id: 'r-' + id, claim, time: arrived + 2300, text: respond(JSON.parse(data)) })
  }
  return out
}
async function api(req, url, send) {
  const route = url.pathname
  if (req.method === 'GET' && route === '/api/claims') {
    send(
      db
        .prepare('SELECT * FROM reports ORDER BY rowid')
        .all()
        .map(({ rowid, data, arrived }) => ({ ...JSON.parse(data), arrived })),
    )
    return
  }
  if (req.method === 'GET' && route === '/api/inbox')
    return send(inbox(url.searchParams.get('owner') || ''))
  if (req.method !== 'POST') return send({ error: 'Unknown route' }, 404)
  const chunks = []
  let size = 0
  for await (const part of req) {
    size += part.length
    if (size > 16000000) return send({ error: 'Photos too large' }, 413)
    chunks.push(part)
  }
  const { owner, ...data } = JSON.parse(Buffer.concat(chunks).toString())
  if (!owner || typeof owner !== 'string') return send({ error: 'Missing customer' }, 400)
  const now = Date.now()
  if (Array.isArray(data.photos)) {
    // A web camera sample is a bundled asset that both endpoints know by name.
    data.photos = data.photos.map((value) =>
      /^sample-(home|auto|marine)$/.test(value)
        ? 'data:image/jpeg;base64,' + fs.readFileSync('assets/' + value.slice(7) + '.jpg', 'base64')
        : value,
    )
  }
  if (route === '/api/payment') {
    const find = db.prepare('SELECT rowid as number, method, paid FROM payments WHERE owner=?')
    if (!find.get(owner)) {
      if (data.method !== 'bank') return send({ declined: true })
      db.prepare('INSERT INTO payments VALUES(?,?,?)').run(owner, data.method, now)
    }
    return send(find.get(owner))
  }
  if (!data.id || typeof data.id !== 'string') return send({ error: 'Missing ID' }, 400)
  if (route === '/api/claims') {
    db.prepare('INSERT OR IGNORE INTO reports VALUES(?,?,?,?)').run(
      data.id,
      owner,
      JSON.stringify(data),
      now,
    )
    return send(
      db
        .prepare('SELECT rowid+4820 as number,arrived FROM reports WHERE id=? AND owner=?')
        .get(data.id, owner),
    )
  }
  if (route === '/api/messages') {
    db.prepare('INSERT OR IGNORE INTO messages VALUES(?,?,?,?,?)').run(
      data.id,
      owner,
      data.claim,
      JSON.stringify(data),
      now,
    )
    return send({ ok: true })
  }
  send({ error: 'Unknown route' }, 404)
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
}
const dir = path.resolve('dist')
const server = http.createServer(async (req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  try {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname.startsWith('/api/')) return await api(req, url, send)
    let file = path.resolve(dir, '.' + decodeURIComponent(url.pathname))
    if (file !== dir && !file.startsWith(dir + path.sep)) return send({}, 404)
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      if (path.extname(file)) return send({}, 404)
      file = dir + '/index.html'
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Content-Length': fs.statSync(file).size,
      'Cache-Control': 'no-cache',
    })
    fs.createReadStream(file).pipe(res)
  } catch (e) {
    console.error(e.message)
    send({ error: 'Invalid request' }, 400)
  }
})
server.listen(port, '0.0.0.0', () => console.log('Harbor & Pine on http://127.0.0.1:' + port))
