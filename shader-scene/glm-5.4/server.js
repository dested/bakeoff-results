// Minimal static file server: ./run --port <n>
const http = require('http'), fs = require('fs'), path = require('path');
let port = 8080;
for (let i = 2; i < process.argv.length; i++) if (process.argv[i] === '--port') port = Number(process.argv[i + 1]);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glsl': 'text/plain; charset=utf-8',
  '.wgsl': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const root = __dirname;
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch (e) { res.writeHead(400); return res.end('bad request'); }
  if (p === '/') p = '/index.html';
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(d);
  });
}).listen(port, '0.0.0.0', () => console.log(`The Cat at the Window: http://127.0.0.1:${port}/`));
