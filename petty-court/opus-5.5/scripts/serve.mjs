// Tiny dependency-free static server with SPA fallback for the Expo web export.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3] || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.map': 'application/json', '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { p = '/'; }
  let file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) file = path.join(file, 'index.html');
    fs.stat(file, (err2, st2) => {
      if (err2 || !st2.isFile()) {
        // SPA fallback for client-side routes
        if (path.extname(p) && !p.endsWith('.html')) { res.writeHead(404); return res.end('not found'); }
        file = path.join(root, 'index.html');
      }
      const ext = path.extname(file).toLowerCase();
      const headers = { 'Content-Type': types[ext] || 'application/octet-stream' };
      headers['Cache-Control'] = ext === '.html' ? 'no-cache' : 'public, max-age=31536000';
      res.writeHead(200, headers);
      fs.createReadStream(file).pipe(res);
    });
  });
});
server.listen(port, '0.0.0.0', () => console.log(`Roo Court is in session at http://127.0.0.1:${port}/`));
const stop = () => server.close(() => process.exit(0));
process.on('SIGINT', stop); process.on('SIGTERM', stop);
