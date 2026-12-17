#!/usr/bin/env node
// Foxglove, the customer book. One process, no packages, no database to set up.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Book, publicCustomer } from './engine/book.mjs';
import { view, people, currencyOf, tallyOf } from './engine/view.mjs';
import { save, load } from './engine/keep.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url)), WEB = join(ROOT, 'web');
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : (process.argv.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1]; };
const PORT = Number(arg('port') || process.env.PORT || 8080), KEEP = arg('book');
const MAX = 64 * 1024 * 1024;

const main = KEEP && existsSync(KEEP) ? load(readFileSync(KEEP)) : new Book();
// The film, and anybody who wants to practise, get a book of their own that nothing else can see.
const practice = new Map();
function practiceBook(id) {
  if (!/^[\w-]{6,60}$/.test(id)) throw Object.assign(new Error('Not a practice book.'), { status: 400 });
  let b = practice.get(id);
  if (!b) { b = { book: new Book() }; practice.set(id, b); while (practice.size > 12) practice.delete(practice.keys().next().value); }
  return b.book;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.csv': 'application/octet-stream' };
const json = (res, status, body, req) => {
  let b = Buffer.from(JSON.stringify(body)); const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  if (b.length > 4000 && /gzip/.test(req?.headers['accept-encoding'] || '')) { b = gzipSync(b, { level: 4 }); h['content-encoding'] = 'gzip'; }
  h['content-length'] = b.length; res.writeHead(status, h); res.end(b);
};
const body = req => new Promise((ok, no) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > MAX) { no(Object.assign(new Error('This file is too big for a customer list.'), { status: 413 })); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(new Uint8Array(Buffer.concat(parts)))); req.on('error', no);
});
const parse = b => { if (!b.length) return {}; try { const o = JSON.parse(Buffer.from(b).toString('utf8')); if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0; return o; } catch { throw Object.assign(new Error('That isn’t JSON.'), { status: 400 }); } };
const bad = (status, m) => Object.assign(new Error(m), { status });

const bookCurrency = b => { const all = [...b.imports.values()].filter(i => i.in.size && i.file.columns.some(c => c.role === 'owes' || c.role === 'credit')).map(i => currencyOf(i.file)); return all.length && all.every(c => c.sign === all[0].sign) ? all[0] : { sign: '', after: false, comma: all.length > 0 && all.every(c => c.comma) }; };

async function api(req, res, url) {
  const p = url.pathname.split('/').filter(Boolean).slice(1), M = req.method;
  const book = req.headers['x-practice-book'] ? practiceBook(String(req.headers['x-practice-book'])) : main;
  const done = (b, status = 200) => { if (book === main && KEEP && M !== 'GET') { writeFileSync(KEEP + '.new', save(main)); renameSync(KEEP + '.new', KEEP); } json(res, status, b, req); };

  if (p[0] === 'customers' && p.length === 1 && M === 'GET') return done(book.customers().map(publicCustomer));
  if (p[0] === 'book' && M === 'GET') return done({ customers: book.customers().length, currency: bookCurrency(book), imports: [...book.imports.values()].filter(i => i.log.length).map(i => ({ id: i.id, name: i.name, at: i.at, state: i.state, rows: i.rows.size, in: i.in.size, ...tallyOf(book, i), log: i.log })).reverse() });
  if (p[0] !== 'imports') throw bad(404, 'Nothing here.');

  if (p.length === 1 && M === 'POST') {
    const name = url.searchParams.get('name') || 'customers.csv', bytes = await body(req);
    const i = book.add(bytes, name.split(/[\\/]/).pop().slice(0, 200));
    return done({ id: i.id });
  }
  if (p.length === 1 && M === 'GET') return done([...book.imports.values()].map(i => ({ id: i.id, name: i.name, at: i.at, state: i.state })));
  const i = book.get(p[1]);
  if (p.length === 2 && M === 'GET') return done(book.summary(i));
  if (p.length === 2 && M === 'DELETE') { book.forget(i); return done({ id: i.id }); }
  if (p[2] === 'view' && M === 'GET') return done(view(book, i));
  if (p[2] === 'people' && M === 'GET') return done(people(book, i, url.searchParams));
  if (p[2] === 'commit' && M === 'POST') { await body(req); return done(book.commit(i)); }
  if (p[2] === 'undo' && M === 'POST') { await body(req); return done(book.undo(i)); }
  if (p[2] === 'rows' && p.length === 4 && M === 'PATCH') {
    const line = Number(p[3]); if (!Number.isInteger(line)) throw bad(400, 'Which line?');
    const typed = parse(await body(req)), r = book.edit(i, line, typed), f = Object.keys(typed)[0];
    return done({ line, waiting: r.problems.length > 0, value: r.v[f === 'owes' ? 'owesCents' : f] ?? null, ...(r.problems[0] ? { field: r.problems[0].field, reason: r.problems[0].reason } : {}) });
  }
  // the same answer for many rows: one job
  if (p[2] === 'rows' && p.length === 3 && M === 'PATCH') {
    const { field, values, value, lines } = parse(await body(req)), todo = values ? Object.entries(values) : (lines || []).map(l => [l, value]);
    let left = 0;
    for (const [l, v] of todo) { const r = book.edit(i, Number(l), { [field]: v }); if (r.problems.length) left++; }
    return done({ done: todo.length - left, waiting: left });
  }
  if (p[2] === 'rows' && M === 'DELETE') { const { lines, field } = parse(await body(req)); book.unedit(i, p.length === 4 ? [Number(p[3])] : (lines || []).map(Number), field); return done({ ok: true }); }
  if (p[2] === 'afresh' && M === 'POST') { await body(req); book.afresh(i); return done({ ok: true }); }
  if (p[2] === 'columns' && p.length === 4 && M === 'PATCH') { const { role, opts, label } = parse(await body(req)); if (label !== undefined) { book.label(i, Number(p[3]), label); return done({ ok: true }); } return done({ ok: true, moved: book.column(i, Number(p[3]), role, opts || {}) }); }
  if (p[2] === 'park' && p.length === 4 && M === 'PATCH') { const { out } = parse(await body(req)); book.park(i, Number(p[3]), !!out); return done({ ok: true }); }
  if (p[2] === 'reuse' && M === 'POST') { await body(req); return done({ reused: book.reuse(i) }); }
  if (p[2] === 'lines' && p.length === 4 && M === 'PATCH') { const { customer } = parse(await body(req)); book.isCustomer(i, Number(p[3]), !!customer); return done({ ok: true }); }
  throw bad(404, 'Nothing here.');
}

const files = new Map();
function page(req, res, url) {
  let path = decodeURIComponent(url.pathname); if (path.endsWith('/')) path += 'index.html';
  // the film brings in one of the ten files that came with the job
  const full = path.startsWith('/seed/') ? join(ROOT, normalize(path)) : join(WEB, normalize(path));
  if (!full.startsWith(WEB) && !full.startsWith(join(ROOT, 'seed')) || !existsSync(full) || !statSync(full).isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Nothing here.'); }
  const at = statSync(full).mtimeMs; let f = files.get(full);
  if (!f || f.at !== at) { const b = readFileSync(full); f = { at, b, z: /\.(html|js|mjs|css|svg|json)$/.test(full) ? gzipSync(b) : null }; files.set(full, f); }
  const z = f.z && /gzip/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'content-type': TYPES[extname(full)] || 'application/octet-stream', 'cache-control': /\.(woff2|svg)$/.test(full) ? 'max-age=86400' : 'no-cache', 'content-length': (z ? f.z : f.b).length, ...(z ? { 'content-encoding': 'gzip' } : {}) });
  res.end(req.method === 'HEAD' ? undefined : z ? f.z : f.b);
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  Promise.resolve().then(() => url.pathname.startsWith('/api/') ? api(req, res, url) : page(req, res, url)).catch(e => {
    if (!e.status) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong on our side. Your file is untouched and nothing was put in the book.' });
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Foxglove is open at http://127.0.0.1:${PORT}/`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
