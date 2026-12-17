#!/usr/bin/env node
'use strict';
// Serves the app. No dependencies, no network.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { buildYear } = require('./lib/view.js');

const args = process.argv.slice(2);
function arg(name, dflt) {
  const i = args.indexOf('--' + name);
  if (i >= 0 && args[i + 1]) return args[i + 1];
  const eq = args.find(a => a.startsWith('--' + name + '='));
  return eq ? eq.split('=').slice(1).join('=') : dflt;
}
const port = parseInt(arg('port', process.env.PORT || '8080'), 10);
const root = __dirname;
const seed = path.resolve(arg('seed', path.join(root, 'seed')));
const dataDir = path.resolve(arg('data', path.join(root, 'data')));

let year;
try { year = buildYear(fs.readFileSync(path.join(seed, 'bank.csv'), 'utf8'), fs.readFileSync(path.join(seed, 'books.csv'), 'utf8')); }
catch (err) { console.error(`cannot open the year in ${seed}: ${err.message}`); process.exit(1); }
const yearJson = JSON.stringify(year);
// what Orla does is kept in one file for each set of statement and books, so two years never overwrite each other
const sig = [year.year, year.bank.length, year.books.length, year.meta.closingBank].join('-').replace(/[^0-9A-Za-z_-]/g, '_');
const stateFile = path.join(dataDir, `state-${sig}.json`);

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
function send(res, code, body, type, extra) { res.writeHead(code, Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {})); res.end(body); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  if (p === '/api/year') return send(res, 200, yearJson, types['.json']);
  if (p === '/api/state') {
    if (req.method === 'GET') {
      fs.readFile(stateFile, 'utf8', (err, txt) => send(res, 200, err ? '{}' : txt, types['.json']));
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      let body = '';
      req.on('data', c => { body += c; if (body.length > 5e6) req.destroy(); });
      req.on('end', () => {
        try { JSON.parse(body); } catch (e) { return send(res, 400, 'not json'); }
        fs.mkdir(dataDir, { recursive: true }, () => {
          const tmp = stateFile + '.tmp';
          fs.writeFile(tmp, body, err => { if (err) return send(res, 500, 'could not save'); fs.rename(tmp, stateFile, e2 => send(res, e2 ? 500 : 200, e2 ? 'could not save' : '{"ok":true}', types['.json'])); });
        });
      });
      return;
    }
    if (req.method === 'DELETE') { fs.unlink(stateFile, () => send(res, 200, '{"ok":true}', types['.json'])); return; }
  }
  let file = p === '/' ? '/index.html' : decodeURIComponent(p);
  const full = path.normalize(path.join(root, 'public', file));
  if (!full.startsWith(path.join(root, 'public'))) return send(res, 403, 'no');
  fs.readFile(full, (err, buf) => {
    if (err) return send(res, 404, 'not found');
    send(res, 200, buf, types[path.extname(full)] || 'application/octet-stream');
  });
});
server.listen(port, '127.0.0.1', () => console.log(`Tern Street Bindery: http://127.0.0.1:${port}/   (film: http://127.0.0.1:${port}/?film=1)`));
server.on('error', err => { console.error(err.code === 'EADDRINUSE' ? `port ${port} is already in use; try ./run --port ${port + 1}` : String(err)); process.exit(1); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(); process.exit(0); });
