// Tiny dependency-free static server for the exported web app (SPA fallback).
const http = require('http');
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
let port = 8080;
let host = '127.0.0.1';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) port = parseInt(args[++i], 10);
  else if (args[i].startsWith('--port=')) port = parseInt(args[i].slice(7), 10);
  else if (args[i] === '--host' && args[i + 1]) host = args[++i];
}
const root = path.join(__dirname, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { urlPath = '/'; }
  let file = path.normalize(path.join(root, urlPath));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end('no'); }
  const send = (f, status = 200) => {
    const ext = path.extname(f).toLowerCase();
    const stat = fs.statSync(f);
    res.writeHead(status, {
      'Content-Type': types[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(f).pipe(res);
  };
  try {
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return send(file);
    // try .html (static-style routes), then SPA fallback
    if (fs.existsSync(file + '.html')) return send(file + '.html');
    if (path.extname(urlPath)) { res.writeHead(404); return res.end('not found'); }
    return send(path.join(root, 'index.html'));
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
});
server.listen(port, host, () => console.log(`pettifog serving dist on http://${host}:${port}/`));
process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));
