// Tiny static server for dist/. Usage: node tools/serve.js --port 8080
const http = require('http'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) { if (args[i] === '--port' || args[i] === '-p') port = parseInt(args[++i], 10); else if (args[i].startsWith('--port=')) port = parseInt(args[i].slice(7), 10); }
const root = path.join(__dirname, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}).listen(port, '0.0.0.0', () => console.log('Midnight Market at http://127.0.0.1:' + port + '/'));
