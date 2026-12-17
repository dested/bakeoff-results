#!/usr/bin/env node
// Static server for the ant simulation. Zero dependencies.
// Usage: node server.js [--port N]   (default port 8377, or $PORT)
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = fs.existsSync(path.join(__dirname, 'dist')) ? path.join(__dirname, 'dist') : __dirname;
const argPort = process.argv.find(a => /^--port$/.test(a));
const port = Number(process.env.PORT) || (argPort ? Number(process.argv[process.argv.indexOf(argPort) + 1]) : 0) || 8377;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/src/index.html';
  if (urlPath === '/index.html') urlPath = '/src/index.html';
  const candidates = [path.normalize(path.join(root, urlPath)),
                      path.normalize(path.join(root, 'src', urlPath))];
  const file = candidates.find(f => f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file) { res.writeHead(404); res.end('not found: ' + urlPath); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found: ' + urlPath); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });

}).listen(port, '127.0.0.1', () => {
  console.log(`ant-sim serving ${root} at http://127.0.0.1:${port}/`);
});
