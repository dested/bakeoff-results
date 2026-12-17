// Serves dist/, plus the tables/ folder live: edit or add a JSON there and the open game picks it up.
import { createServer } from 'node:http';
import { createReadStream, readdirSync, readFileSync, statSync, watch } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..'), dist = join(root, 'dist'), tables = join(root, 'tables');
const arg = (n, d) => { const i = process.argv.findIndex((a) => a === `--${n}` || a.startsWith(`--${n}=`)); return i < 0 ? d : process.argv[i].includes('=') ? process.argv[i].split('=')[1] : process.argv[i + 1]; };
const port = Number(arg('port', process.env.PORT ?? 8080)), host = arg('host', '127.0.0.1');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.map': 'application/json' };
const clients = new Set(); const seen = new Map();

function readTables() { const out = []; let names = []; try { names = readdirSync(tables); } catch { /* none */ } for (const f of names) { if (!f.endsWith('.json')) continue; try { out.push(JSON.parse(readFileSync(join(tables, f), 'utf8'))); } catch (e) { console.warn(`tables/${f}: ${e.message}`); } } return out; }
let timer = null; const touched = new Set();
function flush() { for (const f of touched) { let id = f.replace(/\.json$/, ''), text = ''; try { text = readFileSync(join(tables, f), 'utf8'); id = JSON.parse(text).id ?? id; } catch { /* half-written or deleted */ } if (seen.get(f) === text) continue; seen.set(f, text); for (const c of clients) c.write(`data: ${id}\n\n`); } touched.clear(); }
try { for (const f of readdirSync(tables)) if (f.endsWith('.json')) seen.set(f, readFileSync(join(tables, f), 'utf8')); watch(tables, (_, f) => { if (!f?.endsWith('.json')) return; touched.add(f); clearTimeout(timer); timer = setTimeout(flush, 150); }); } catch { /* no tables folder: the built-in ones still work */ }

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/api/tables') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(readTables())); return; }
  if (path === '/api/events') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write(': hello\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return; }
  let file = normalize(join(dist, path)); if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return; }
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); } catch { if (extname(path)) { res.writeHead(404); res.end('not found'); return; } file = join(dist, 'index.html'); }
  try { const s = statSync(file); res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'content-length': s.size, 'cache-control': file.includes('/assets/') ? 'max-age=31536000, immutable' : 'no-cache' }); if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res); } catch { res.writeHead(500); res.end('Run ./build first.'); }
}).listen(port, host, () => console.log(`Pinball Foundry: http://${host}:${port}/`));
setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 25000).unref();
