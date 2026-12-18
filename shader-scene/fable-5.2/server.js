// Tiny static file server with no dependencies.  ./run --port 8080
const http = require('http'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = parseInt(args[++i], 10);
  else if (args[i].startsWith('--port=')) port = parseInt(args[i].slice(7), 10);
}
const ROOT = __dirname;
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/main.js': 'main.js', '/scene.glsl': 'scene.glsl' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glsl': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  const f = FILES[req.url.split('?')[0]];
  if (!f) { res.writeHead(404); res.end('not found'); return; }
  fs.readFile(path.join(ROOT, f), (err, data) => {
    if (err) { res.writeHead(500); res.end('error'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)], 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`serving http://127.0.0.1:${port}/`));
