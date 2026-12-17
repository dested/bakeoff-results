import { createServer } from 'node:http';
import { readFile } from 'node:fs';
import { extname, resolve } from 'node:path';
const arg = process.argv.indexOf('--port');
const port = arg === -1 ? 8080 : Number(process.argv[arg + 1]);
const root = resolve('dist');
const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.css': 'text/css',
  '.html': 'text/html',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
};
createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const path = resolve(root, '.' + (name === '/' ? '/index.html' : name));
  const fail = () => {
    res.writeHead(404);
    res.end('Not found');
  };
  if (!path.startsWith(root + '/')) return fail();
  readFile(path, (err, data) => {
    if (err) return fail();
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('Vesper on http://127.0.0.1:' + port + '/'));
