import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, 'dist');
const usage = 'Usage: ./run [--port <n>]';

const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.gif', 'image/gif'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.wasm', 'application/wasm'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

function parsePort(args) {
  let port = 3000;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] !== '--port' || index + 1 >= args.length) {
      throw new Error(usage);
    }

    const value = args[index + 1];
    if (!/^\d+$/.test(value)) {
      throw new Error(`Invalid port: ${value}\n${usage}`);
    }

    port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid port: ${value}\n${usage}`);
    }
    index += 1;
  }

  return port;
}

function sendText(request, response, statusCode, text, headers = {}) {
  const body = Buffer.from(`${text}\n`);
  response.writeHead(statusCode, {
    'Cache-Control': 'no-store',
    'Content-Length': body.length,
    'Content-Type': 'text/plain; charset=utf-8',
    ...headers,
  });
  response.end(request.method === 'HEAD' ? undefined : body);
}

function isInsideDist(filePath) {
  return filePath === distDir || filePath.startsWith(`${distDir}${path.sep}`);
}

async function findFile(pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  if (requestedPath.includes('\0')) return null;

  const candidate = path.resolve(distDir, `.${requestedPath}`);
  if (!isInsideDist(candidate)) return null;

  // Resolve symlinks as well as lexical traversal before serving a file.
  const [realDist, realFile] = await Promise.all([
    realpath(distDir),
    realpath(candidate),
  ]);
  if (realFile !== realDist && !realFile.startsWith(`${realDist}${path.sep}`)) {
    return null;
  }

  const fileStat = await stat(realFile);
  return fileStat.isFile() ? { filePath: realFile, fileStat } : null;
}

let port;
try {
  port = parsePort(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const server = createServer(async (request, response) => {
  response.setHeader('Connection', 'keep-alive');
  response.setHeader('Keep-Alive', 'timeout=5');
  response.setHeader('X-Content-Type-Options', 'nosniff');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(request, response, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }

  try {
    const requestUrl = new URL(request.url ?? '/', 'http://localhost');
    if (requestUrl.origin !== 'http://localhost') {
      sendText(request, response, 404, 'Not Found');
      return;
    }

    const pathname = decodeURIComponent(requestUrl.pathname);
    const file = await findFile(pathname);
    if (!file) {
      sendText(request, response, 404, 'Not Found');
      return;
    }

    const extension = path.extname(file.filePath).toLowerCase();
    response.writeHead(200, {
      ...(extension === '.html' ? { 'Cache-Control': 'no-cache' } : {}),
      'Content-Length': file.fileStat.size,
      'Content-Type': mimeTypes.get(extension) ?? 'application/octet-stream',
    });

    if (request.method === 'HEAD') {
      response.end();
      return;
    }

    const stream = createReadStream(file.filePath);
    stream.on('error', () => response.destroy());
    stream.pipe(response);
  } catch {
    if (response.headersSent) {
      response.destroy();
    } else {
      sendText(request, response, 404, 'Not Found');
    }
  }
});

server.keepAliveTimeout = 5000;
server.headersTimeout = 10000;
server.listen(port, host, () => {
  console.log(`Serving dist at http://${host}:${port}`);
});
