import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { copyFileSync, createReadStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import type { Person } from '../shared/types.ts';
import { Store } from './store.ts';
import { api, type Context } from './api.ts';
import { importSeed } from './import.ts';
import { isDate } from '../shared/dates.ts';

const args = process.argv.slice(2);
const opt = (name: string) => { const i = args.findIndex(a => a === `--${name}` || a.startsWith(`--${name}=`)); return i < 0 ? undefined : args[i].includes('=') ? args[i].split('=')[1] : args[i + 1] ?? ''; };
const root = resolve(import.meta.dirname, '..');
const port = Number(opt('port') ?? process.env.PORT ?? 8080);
if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('Say which port: ./run --port 8080'); process.exit(2); }
const dataDir = resolve(opt('data') ?? process.env.HARBOR_DATA ?? join(root, 'data'));
const morning = join(dataDir, 'morning.db');
let live = join(dataDir, 'portal.db');

let store!: Store;
/** Runs once the port is ours. Nothing on the disk is touched before that, so a second start by mistake changes nothing. */
function open() {
  mkdirSync(dataDir, { recursive: true });
  if (!existsSync(morning)) importSeed(join(root, 'seed'), morning);
  // One portal for one file: two would each keep their own memory and write over each other. A second one gets its own copy of the first morning, and says so.
  let fresh = args.includes('--fresh');
  const second = existsSync(live) && !Store.free(live);
  if (second) {
    live = join(dataDir, `second-${port}.db`); fresh = true;
    if (existsSync(live) && !Store.free(live)) { console.error('Two copies of the portal are using these data already. Stop one, or give this one its own place: --data <folder>'); process.exit(1); }
    console.warn(`Another copy of the portal is running with the data in ${dataDir}. This one works on its own copy of the first morning, and what is done in it is not in the other.`);
  }
  if (fresh) for (const x of ['', '-wal', '-shm', '-journal']) rmSync(live + x, { force: true });
  if (!existsSync(live)) copyFileSync(morning, live);
  store = new Store(live);
  store.second = second;
  const day = opt('today');
  if (day) {
    if (day < store.lastAt.slice(0, 10)) { console.error(`The portal has been used on ${store.lastAt.slice(0, 10)} already. It cannot go back to ${day}. ./run --fresh starts again.`); process.exit(2); }
    store.today = day;
    store.run("UPDATE meta SET v = ? WHERE k = 'today'", day);
    for (const id of store.claims.keys()) store.refresh(id);
  }
  for (const r of store.all('SELECT token, userId FROM sessions')) sessions.set(r.token, r.userId);
}
if (opt('today') !== undefined && !isDate(opt('today'))) { console.error('Say the day as YYYY-MM-DD: ./run --today 2026-12-07'); process.exit(2); }

// Who is signed in, by the token in their cookie. Kept in the file, so a restart signs nobody out.
const sessions = new Map<string, string>();
const cookie = (req: IncomingMessage, name: string) => { for (const c of (req.headers.cookie ?? '').split(/;\s*/)) if (c.startsWith(name + '=')) return c.slice(name.length + 1); };

/** Every film gets its own copy of the first morning, in a scratch file that goes when the film does. Nothing it does reaches the real one. */
const films = new Map<string, { store: Store; me: Person | null; at: number; path: string }>();
const endFilm = (id: string) => { const f = films.get(id); if (!f) return; films.delete(id); f.store.close(); rmSync(f.path, { force: true }); };
setInterval(() => { for (const [id, f] of films) if (Date.now() - f.at > 10 * 60_000) endFilm(id); }, 60_000).unref();
function newFilm(): string {
  for (const id of films.keys()) if (films.size >= 8) endFilm(id);
  const path = join(tmpdir(), `harbor-film-${process.pid}-${randomBytes(6).toString('hex')}.db`);
  copyFileSync(morning, path);
  const s = new Store(path, 8 * 60 + 14, true);
  const id = randomBytes(12).toString('hex');
  films.set(id, { store: s, me: null, at: Date.now(), path });
  return id;
}

const publicDir = join(root, 'dist', 'public');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.map': 'application/json' };
const SAFE = {
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
};
function file(res: ServerResponse, path: string) {
  const full = normalize(join(publicDir, path));
  const ok = full.startsWith(publicDir) && existsSync(full) && statSync(full).isFile();
  if (!ok && extname(path)) { res.writeHead(404, SAFE); res.end('Not found'); return; }
  const target = ok ? full : join(publicDir, 'index.html');
  if (!existsSync(target)) { res.writeHead(503, SAFE); res.end('The pages are not built yet. Run ./build.'); return; }
  res.writeHead(200, { ...SAFE, 'content-type': TYPES[extname(target)] ?? 'application/octet-stream', 'cache-control': path.startsWith('/a/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  createReadStream(target).on('error', () => res.destroy()).pipe(res);
}

const server = createServer((req, res) => {
  let url: URL;
  // An address like "//" is not one; it gets an answer and not a crash.
  try { url = new URL('http://localhost' + (req.url?.startsWith('/') ? req.url : '/').replace(/^[/\\]{2,}/, '/')); } catch { res.writeHead(400); res.end('Bad address'); return; }
  if (!url.pathname.startsWith('/api/')) return file(res, url.pathname);
  if (url.pathname === '/api/film' && req.method === 'POST') { req.resume(); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ film: newFilm() })); return; }
  const filmId = req.headers['x-film'];
  let ctx: Context;
  if (typeof filmId === 'string') {
    const f = films.get(filmId);
    if (!f) { res.writeHead(410, { 'content-type': 'application/json' }); res.end('{"error":"This film is over."}'); return; }
    f.at = Date.now();
    ctx = { store: f.store, me: f.me, signIn: p => { f.me = p; } };
  } else {
    const token = cookie(req, 'harbor');
    const id = token ? sessions.get(token) : undefined;
    const p = id ? store.people.get(id) : undefined;
    ctx = {
      store, me: p && !p.left ? p : null,
      signIn(who) {
        if (token && sessions.delete(token)) store.run('DELETE FROM sessions WHERE token = ?', token);
        if (!who) { res.setHeader('set-cookie', 'harbor=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return; }
        const t = store.token();
        sessions.set(t, who.id);
        store.run('INSERT INTO sessions VALUES (?,?,?)', t, who.id, store.now());
        res.setHeader('set-cookie', `harbor=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
      },
    };
  }
  void api(req, res, url, ctx);
});
process.on('uncaughtException', e => console.error('Went on after:', e));
server.on('error', (e: any) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken.` : e); process.exit(1); });
server.listen(port, '127.0.0.1', () => {
  try { open(); }
  catch (e) { console.error(`The portal cannot use ${dataDir}: ${(e as Error).message}. It needs a folder it may write to: --data <folder>`); process.exit(1); }
  const a = server.address();
  console.log(`Harbor & Pine is open at http://127.0.0.1:${typeof a === 'object' && a ? a.port : port}/  (${store.today}, ${store.claims.size.toLocaleString('en-US')} claims)`);
});
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { server.close(); for (const id of [...films.keys()]) endFilm(id); store?.close(); process.exit(0); });
