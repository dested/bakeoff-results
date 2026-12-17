// Zero-dependency server: the built game, the live /tables folder, and a push when a table file changes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TABLES = path.join(ROOT, 'tables');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.map': 'application/json' };
const SAFE = /^[a-z0-9][a-z0-9-]{0,60}\.(json|svg)$/;

const clients = new Set();
let timer = null;
let watching = false;
/** Starts with the first open page, so importing this file (vite.config does) has no side effects. */
function watch() {
  if (watching) return; watching = true;
  try { fs.watch(TABLES, (_, f) => { if (f && !SAFE.test(f)) return; clearTimeout(timer); timer = setTimeout(() => { for (const c of clients) c.write(`data: ${JSON.stringify({ file: f ?? null })}\n\n`); }, 180); }); } catch { /* live reload is a bonus */ }
}

function listTables() {
  const tables = [], errors = [];
  for (const f of fs.readdirSync(TABLES).filter((f) => SAFE.test(f) && f.endsWith('.json')).sort()) {
    try { tables.push(JSON.parse(fs.readFileSync(path.join(TABLES, f), 'utf8'))); } catch (e) { errors.push({ file: f, error: String(e.message) }); }
  }
  tables.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return { tables, errors };
}

/** Handles /tables/*. Returns false if the request is for something else. */
export function tablesHandler(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/tables')) return false;
  const name = url.pathname.slice('/tables'.length).replace(/^\//, '');
  const send = (code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  if (name === '' || name === 'index.json') { send(200, JSON.stringify(listTables())); return true; }
  if (name === 'events') {
    watch();
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write(': hello\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return true;
  }
  if (!SAFE.test(name)) { send(404, '{"error":"no such table"}'); return true; }
  const file = path.join(TABLES, name);
  if (req.method === 'PUT') {
    // only from our own page, only JSON tables
    const o = req.headers.origin; if (!name.endsWith('.json') || !o || new URL(o).host !== req.headers.host) { send(403, '{"error":"refused"}'); return true; }
    let body = ''; req.on('data', (d) => { body += d; if (body.length > 4e6) req.destroy(); });
    req.on('end', () => { try { const t = JSON.parse(body); if (t.id + '.json' !== name) throw new Error('id and file name differ'); fs.writeFileSync(file, JSON.stringify(t, null, 2) + '\n'); send(200, '{"ok":true}'); } catch (e) { send(400, JSON.stringify({ error: String(e.message) })); } });
    return true;
  }
  fs.readFile(file, (e, d) => (e ? send(404, '{"error":"no such file"}') : send(200, d, MIME[path.extname(file)])));
  return true;
}

function main() {
  const i = process.argv.indexOf('--port'); const port = Number(i > 0 ? process.argv[i + 1] : process.env.PORT ?? 8080);
  const DIST = path.join(ROOT, 'dist');
  if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('Not built yet. Run ./build first.'); process.exit(1); }
  http.createServer((req, res) => {
    if (tablesHandler(req, res)) return;
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    let f = path.normalize(path.join(DIST, p)); if (!f.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (p.endsWith('/')) f = path.join(f, 'index.html');
    fs.stat(f, (e, s) => {
      if (e || !s.isFile()) { if (path.extname(p)) { res.writeHead(404).end('not found'); return; } f = path.join(DIST, 'index.html'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
      fs.createReadStream(f).pipe(res);
    });
  }).listen(port, '127.0.0.1', () => console.log(`Tilt Foundry on http://127.0.0.1:${port}/`));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
