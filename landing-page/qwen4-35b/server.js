const http = require('http');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
let port = 8080;
const idx = args.findIndex((a) => a === '--port' || a === '-p');
if (idx !== -1 && args[idx + 1]) port = Number(args[idx + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('usage: ./run --port <n>');
  process.exit(2);
}

const distDir = path.join(__dirname, 'dist');
const indexFile = path.join(distDir, 'index.html');
if (!fs.existsSync(indexFile)) {
  console.error('dist/index.html not found. Run ./build first.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(indexFile).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

server.on('error', (err) => {
  console.error('server error: ' + err.message);
  process.exit(1);
});

server.listen(port, '127.0.0.1', () => {
  console.log('Porchlight served at http://127.0.0.1:' + port + '/');
});