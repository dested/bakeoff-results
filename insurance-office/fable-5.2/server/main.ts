// The server: pages, the API, live news, and a separate throw-away set of books for the film.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { importSeed } from './import.ts';
import { Refusal, World } from './world.ts';
import { clockAt, filmClock } from './clock.ts';
import type { ClaimRow, PaymentRow, Person } from '../shared/model.ts';

const root = join(import.meta.dirname, '..');
const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`)); return i < 0 ? undefined : args[i].includes('=') ? args[i].split('=').slice(1).join('=') : args[i + 1]; };
const port = Number(arg('port') ?? process.env.PORT ?? 4100);
const host = arg('host') ?? '127.0.0.1';
const today = arg('today') ?? '2026-12-02';
if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('Usage: ./run --port <number> [--fresh] [--today 2026-12-02|real]'); process.exit(2); }
if (today !== 'real' && !/^\d{4}-\d\d-\d\d$/.test(today)) { console.error('--today takes a date like 2026-12-02, or "real"'); process.exit(2); }

const pristine = join(root, 'var', 'pristine.db');
if (!existsSync(pristine)) importSeed(join(root, 'seed'), pristine);

// One set of books, one server. Two would each keep their own idea of what has been paid. Whoever comes
// second gets a practice copy of its own, and every page says so.
function claimBooks(file: string): DatabaseSync | null { const l = new DatabaseSync(file + '.lock'); try { l.exec('PRAGMA busy_timeout = 0; BEGIN EXCLUSIVE'); return l; } catch { l.close(); return null; } }
let live = arg('data') ?? join(root, 'var', 'portal.db'); let practice = false; let lock = claimBooks(live);
if (!lock) {
  const own = join(tmpdir(), `harbor-pine-practice-${process.pid}.db`);
  console.error(`${live} is in use by another portal. This one works on a practice copy, ${own}, thrown away when it stops. Use --data <file> for a second real one.`);
  live = own; practice = true; lock = claimBooks(live);
}
if (practice || args.includes('--fresh')) for (const s of ['', '-wal', '-shm', '-journal']) rmSync(live + s, { force: true });
if (!existsSync(live)) copyFileSync(pristine, live);

const world = new World(live, clockAt(today));
world.db.exec('PRAGMA journal_mode = WAL');

// ---- the film: every opening starts from the same morning on its own copy
interface Film { world: World; file: string; seen: number; born: number; streams: number }
const films = new Map<string, Film>();
function newFilm(): string {
  for (const [id, f] of films) if (f.streams === 0 && Date.now() - f.seen > 60_000) dropFilm(id);
  // Opening a film copies the books. A handful at once is plenty, and nobody gets to ask for hundreds.
  const fresh = [...films.values()].filter((f) => Date.now() - f.born < 10_000).length; if (fresh >= 4) throw new Refusal(429, 'Too many showings at once. Try again in ten seconds.');
  if (films.size >= 6) dropFilm([...films].sort((a, b) => a[1].seen - b[1].seen)[0][0]);
  const id = randomBytes(9).toString('base64url');
  const file = join(tmpdir(), `harbor-pine-film-${process.pid}-${id}.db`);
  copyFileSync(pristine, file);
  const w = new World(file, filmClock('2026-12-02', 8 * 60 + 4));
  w.db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF');
  films.set(id, { world: w, file, seen: Date.now(), born: Date.now(), streams: 0 });
  return id;
}
function dropFilm(id: string) { const f = films.get(id); if (!f) return; films.delete(id); try { f.world.close(); } catch { /* already closed */ } rmSync(f.file, { force: true }); }
setInterval(() => { for (const [id, f] of films) if (f.streams === 0 && Date.now() - f.seen > 60_000) dropFilm(id); }, 30_000).unref();

// ---- static files, read once
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webm': 'audio/webm', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const files = new Map<string, { body: Buffer; zip: Buffer | null; type: string; tag: string }>();
const dist = join(root, 'dist');
(function readDir(dir: string, base: string) {
  if (!existsSync(dir)) return;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n); if (statSync(p).isDirectory()) { readDir(p, `${base}${n}/`); continue; }
    const body = readFileSync(p); const type = TYPES[extname(n)] ?? 'application/octet-stream';
    files.set(`/${base}${n}`, { body, zip: /text|json|svg/.test(type) ? gzipSync(body) : null, type, tag: `"${body.length.toString(36)}-${statSync(p).mtimeMs.toString(36)}"` });
  }
})(dist, '');

function send(req: IncomingMessage, res: ServerResponse, status: number, data: unknown, headers: Record<string, string | string[]> = {}) {
  let body: Buffer = Buffer.from(JSON.stringify(data));
  const h: Record<string, string | string[] | number> = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers };
  if (body.length > 4096 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) { body = gzipSync(body, { level: 3 }); h['content-encoding'] = 'gzip'; }
  h['content-length'] = body.length;
  res.writeHead(status, h); res.end(body);
}
async function readBody(req: IncomingMessage): Promise<Record<string, any>> {
  const parts: Buffer[] = []; let size = 0;
  for await (const p of req) { size += p.length; if (size > 2_000_000) throw new Refusal(413, 'That is too much at once.'); parts.push(p); }
  if (!size) return {};
  let v: unknown;
  try { v = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Refusal(400, 'That was not readable JSON.'); }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Refusal(400, 'Send a JSON object.');
  return v as Record<string, any>;
}
async function readRaw(req: IncomingMessage, most: number): Promise<Buffer> {
  const parts: Buffer[] = []; let size = 0; for await (const p of req) { size += p.length; if (size > most) throw new Refusal(413, `That file is over ${Math.floor(most / 1e6)} MB. Send a smaller one.`); parts.push(p); } return Buffer.concat(parts);
}
function cookie(req: IncomingMessage, name: string): string | undefined {
  for (const c of String(req.headers.cookie ?? '').split(';')) { const [k, ...v] = c.trim().split('='); if (k === name) return v.join('='); }
}

// ---- who is looking at which claim
interface Stream { world: World; person: Person; tab: string; claim: string | null; write: (e: unknown) => void }
const streams = new Set<Stream>();
function tellViewers(w: World, claim: string | null) {
  if (!claim) return;
  const here = [...streams].filter((s) => s.world === w && s.claim === claim);
  const ids = [...new Set(here.map((s) => s.person.id))];
  for (const s of here) s.write({ type: 'here', claim, people: ids.filter((i) => i !== s.person.id) });
}

type Handler = (c: { w: World; u: Person; m: RegExpMatchArray; body: Record<string, any>; url: URL }) => unknown;
const routes: [string, RegExp, Handler][] = [
  // the agreed API
  ['GET', /^\/api\/claims\/([^/]+)$/, ({ w, u, m }) => w.api(w.claimOr404(m[1]), u)],
  ['PATCH', /^\/api\/claims\/([^/]+)$/, ({ w, u, m, body }) => w.api(w.patch(u, m[1], body), u)],
  ['POST', /^\/api\/claims\/([^/]+)\/payments$/, ({ w, u, m, body }) => { const r = w.pay(u, m[1], body); return { id: r.id, status: r.status }; }],
  ['POST', /^\/api\/payments\/([^/]+)\/approve$/, ({ w, u, m, body }) => w.approve(u, m[1], body)],
  ['GET', /^\/api\/claims\/([^/]+)\/history$/, ({ w, u, m }) => { w.claimOr404(m[1]); return w.historyOf(m[1], u).map((h) => ({ at: h.at, userId: h.userId, field: h.field, from: h.from, to: h.to, ...(h.about ? { about: h.about } : {}), ...(h.detail ? { detail: h.detail } : {}) })); }],
  ['GET', /^\/api\/report$/, ({ w, u }) => w.report(u)],
  // what the pages use besides
  ['GET', /^\/api\/me$/, ({ w, u }) => ({ me: u, people: [...w.people.values()], codes: w.codes, today: w.clock.today(), views: w.views(u), practice: practice && w === world })],
  ['GET', /^\/api\/claims$/, ({ w, u }) => [...w.claims.values()].map((c) => w.seenBy(u, c))],
  ['POST', /^\/api\/claims$/, ({ w, u, body }) => w.seenBy(u, w.open(u, body))],
  ['GET', /^\/api\/claims\/([^/]+)\/file$/, ({ w, u, m }) => w.file(m[1], u)],
  ['POST', /^\/api\/claims\/([^/]+)\/undo$/, ({ w, u, m, body }) => w.api(w.undo(u, m[1], body.version), u)],
  ['POST', /^\/api\/claims\/([^/]+)\/notes$/, ({ w, u, m, body }) => w.note(u, m[1], body)],
  ['POST', /^\/api\/claims\/([^/]+)\/recoveries$/, ({ w, u, m, body }) => w.recover(u, m[1], body)],
  ['POST', /^\/api\/payments\/([^/]+)\/stop$/, ({ w, u, m, body }) => w.stop(u, m[1], body)],
  ['GET', /^\/api\/payments$/, ({ w, u }) => { if (u.role === 'INTAKE') throw new Refusal(403, "Intake doesn't see payments."); return [...w.payments.values()]; }],
  ['GET', /^\/api\/customers$/, ({ w }) => [...w.customers.values()]],
  ['GET', /^\/api\/customers\/([^/]+)$/, ({ w, u, m }) => w.customerFile(m[1], u)],
  ['PATCH', /^\/api\/customers\/([^/]+)$/, ({ w, u, m, body }) => w.patchCustomer(u, m[1], body)],
  ['GET', /^\/api\/policies$/, ({ w }) => [...w.policies.values()]],
  ['GET', /^\/api\/search$/, ({ w, u, url }) => w.index.find(url.searchParams.get('q') ?? '', u)],
  ['GET', /^\/api\/history$/, ({ w, u, url }) => { if (u.role !== 'AUDITOR' && u.role !== 'SUPERVISOR') throw new Refusal(403, 'The history of every claim is for supervisors and auditors. Each claim shows its own.'); return { rows: w.recentHistory(u, Math.max(1, Math.min(5000, Math.floor(Number(url.searchParams.get('limit'))) || 2000))), chain: w.verifyHistory() }; }],
  ['GET', /^\/api\/findings$/, ({ w, u }) => { if (u.role !== 'AUDITOR' && u.role !== 'SUPERVISOR') throw new Refusal(403, 'Open questions about the old data are for supervisors and auditors.'); return w.findings(u); }],
  ['POST', /^\/api\/findings\/(\d+)\/settle$/, ({ w, u, m, body }) => w.settle(u, Number(m[1]), body)],
  ['POST', /^\/api\/bulk$/, ({ w, u, body }) => w.bulk(u, body)],
  ['POST', /^\/api\/views$/, ({ w, u, body }) => w.keepView(u, body)],
  ['DELETE', /^\/api\/files\/(\d+)$/, ({ w, u, m }) => w.dropFile(u, Number(m[1]))],
  ['DELETE', /^\/api\/views\/(\d+)$/, ({ w, u, m }) => w.dropView(u, Number(m[1]))],
];

const server = createServer(async (req, res) => {
  let path = req.url ?? '/'; const method = req.method ?? 'GET';
  try {
    let url: URL; try { url = new URL(path.replace(/^[/\\]+/, '/'), 'http://x'); } catch { throw new Refusal(400, 'That address is broken.'); } path = url.pathname;
    res.setHeader('x-content-type-options', 'nosniff');
    if (!path.startsWith('/api/')) return page(req, res, path);

    const filmId = String(req.headers['x-film'] ?? url.searchParams.get('film') ?? '');
    let w = world; let cookieName = 'hp_session';
    if (filmId) { const f = films.get(filmId); if (!f) throw new Refusal(410, 'That showing is over.'); f.seen = Date.now(); w = f.world; cookieName = 'hp_film'; }

    // Changes only come from our own pages (or from a program that says nothing about where it is).
    const origin = req.headers.origin;
    if (method !== 'GET' && origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host)) throw new Refusal(403, 'That request came from another site.');

    w.newDay();
    if (path === '/api/film' && method === 'POST') return send(req, res, 200, { film: newFilm() });
    if (path === '/api/people' && method === 'GET') return send(req, res, 200, { people: [...w.people.values()], today: w.clock.today() });
    if (path === '/api/session' && method === 'POST') {
      const b = await readBody(req); const { token, person } = w.signIn(b.userId);
      return send(req, res, 200, { userId: person.id, name: person.name, role: person.role, team: person.team }, { 'set-cookie': `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax` });
    }
    const token = cookie(req, cookieName);
    if (path === '/api/session' && method === 'DELETE') { w.signOut(token); return send(req, res, 200, { ok: true }, { 'set-cookie': `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }); }
    const u = w.session(token);
    if (!u) throw new Refusal(401, 'Sign in first.');

    if (path === '/api/events' && method === 'GET') return events(req, res, w, u, url, filmId);
    if (path === '/api/here' && method === 'POST') {
      const b = await readBody(req);
      for (const s of streams) if (s.world === w && s.person.id === u.id && s.tab === b.tab) { const was = s.claim; s.claim = typeof b.claim === 'string' ? b.claim : null; if (was !== s.claim) { tellViewers(w, was); tellViewers(w, s.claim); } }
      return send(req, res, 200, { ok: true });
    }
    const add = path.match(/^\/api\/claims\/([^/]+)\/files$/);
    if (add && method === 'POST') return send(req, res, 200, w.addFile(u, decodeURIComponent(add[1]), url.searchParams.get('name') ?? '', await readRaw(req, 15_000_000)));
    const one = path.match(/^\/api\/files\/(\d+)$/);
    if (one && method === 'GET') {
      const f = w.getFile(u, Number(one[1])); const show = f.type !== 'application/octet-stream';
      res.writeHead(200, { 'content-type': f.type, 'content-length': f.data.length, 'cache-control': 'no-store', 'content-disposition': `${show ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, ...(f.type.startsWith('image/') ? { 'content-security-policy': "default-src 'none'; sandbox" } : {}) });
      res.end(f.data); return;
    }
    let known = false;
    for (const [meth, re, f] of routes) {
      const m = path.match(re); if (!m) continue; known = true;
      if (meth !== method) continue;
      const body = method === 'GET' || method === 'DELETE' ? {} : await readBody(req);
      m[1] = m[1] === undefined ? m[1] : decodeURIComponent(m[1]);
      return send(req, res, 200, f({ w, u, m, body, url }));
    }
    throw known ? new Refusal(405, `${method} doesn't work here.`) : new Refusal(404, 'There is nothing here.');
  } catch (e) {
    if (res.headersSent) { res.end(); return; }
    if (e instanceof Refusal) return send(req, res, e.status, { error: e.message, ...e.extra });
    if ((e as { errcode?: number }).errcode === 5) return send(req, res, 503, { error: 'The books are busy for a moment. Nothing was saved; try again.' });
    if (e instanceof URIError) return send(req, res, 400, { error: 'That address is broken.' });
    console.error(new Date().toISOString(), method, path, e);
    send(req, res, 500, { error: 'Something broke on our side. Nothing was saved.' });
  }
});

function page(req: IncomingMessage, res: ServerResponse, path: string) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let f = files.get(decodeURIComponent(path));
  if (!f && !extname(path)) f = files.get('/index.html');
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not here'); return; }
  const long = path.startsWith('/assets/');
  const h: Record<string, string | number> = { 'content-type': f.type, 'cache-control': long ? 'public, max-age=31536000, immutable' : 'no-cache', etag: f.tag };
  if (!long) h['content-security-policy'] = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob: data:; frame-ancestors 'none'";
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); res.end(); return; }
  const zip = f.zip && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
  const body = zip ? f.zip! : f.body; if (zip) h['content-encoding'] = 'gzip';
  h['content-length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
}

/** Live news: what changed and who else has the claim open. */
function events(req: IncomingMessage, res: ServerResponse, w: World, u: Person, url: URL, filmId: string) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
  const write = (e: unknown) => { res.write(`data: ${JSON.stringify(e)}\n\n`); };
  const s: Stream = { world: w, person: u, tab: url.searchParams.get('tab') ?? '', claim: url.searchParams.get('claim') || null, write };
  streams.add(s); const film = filmId ? films.get(filmId) : undefined; if (film) film.streams++;
  write({ type: 'hello', today: w.clock.today() });
  tellViewers(w, s.claim);
  const listener = (e: { type: string; [k: string]: unknown }) => {
    if (e.type === 'claim') {
      const said = u.role === 'INTAKE' && !/^(left a note|opened it|gave it to [^,]+|put it back in the tray)$/.test(String(e.said)) ? 'worked on it' : e.said;
      write({ ...e, said, row: w.seenBy(u, e.row as ClaimRow), payments: u.role === 'INTAKE' ? undefined : (e.payments as PaymentRow[]) });
    } else write(e);
  };
  w.listeners.add(listener);
  const beat = setInterval(() => res.write(': \n\n'), 20_000);
  req.on('close', () => { clearInterval(beat); w.listeners.delete(listener); streams.delete(s); tellViewers(w, s.claim); if (film) { film.streams--; film.seen = Date.now(); } });
}

server.on('clientError', (_e, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); });
process.on('uncaughtException', (e) => { console.error(new Date().toISOString(), 'uncaught', e); if ((e as { code?: string }).code === 'EADDRINUSE' || (e as { code?: string }).code === 'EACCES') process.exit(1); });
server.listen(port, host, () => console.log(`Harbor & Pine claims portal: http://${host}:${(server.address() as { port: number }).port}/`));
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { for (const id of [...films.keys()]) dropFilm(id); try { world.close(); lock?.close(); } catch { /* closing anyway */ } if (practice) for (const s of ['', '-wal', '-shm', '.lock']) rmSync(live + s, { force: true }); process.exit(0); });
