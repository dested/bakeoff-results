import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { analyse, patchRecord, repairGroup, remapColumn, setSwap } from './lib/import.mjs';
import { createBook, commitImport, undoImport, previewImport, publicCustomer, refreshCounts } from './lib/book.mjs';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const WEB = join(ROOT, 'web');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

const state = {
  book: createBook(),
  imports: new Map(),
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 32 * 1024 * 1024) {
  return new Promise((resolvePromise, rejectPromise) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        rejectPromise(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolvePromise(Buffer.concat(chunks)));
    req.on('error', rejectPromise);
  });
}

function importSummary(imp, book) {
  return {
    id: imp.id,
    fileName: imp.fileName,
    encoding: imp.encoding,
    delimiter: imp.delimiter,
    hasHeadings: imp.hasHeadings,
    headerLine: imp.headerLine,
    width: imp.width,
    counts: imp.counts,
    columns: imp.columns.map((c) => ({
      index: c.index,
      heading: c.heading,
      field: c.field,
      sub: c.sub,
      negative: c.negative,
      basis: c.basis,
      swap: !!c.swap,
      samples: c.samples,
      kind: c.kind,
    })),
    records: imp.records.map((r) => {
      const label = (r.customer && r.customer.name) || (r.cells.find((cell) => cell && cell.trim()) || '').slice(0, 40) || `line ${r.line}`;
      return {
        line: r.line,
        ready: r.ready,
        committed: r.committed,
        problems: r.problems,
        customer: r.ready ? publicCustomer(r.customer) : null,
        raw: r.raw,
        label,
      };
    }),
    waiting: imp.waiting,
    preview: previewImport(imp, book),
    skipped: {
      blank: imp.counts.blank,
      heading: imp.counts.heading,
      title: imp.counts.title,
      footer: imp.counts.footer,
    },
  };
}

async function handleApi(req, res, url) {
  const path = url.pathname;
  const method = req.method;

  if (method === 'GET' && path === '/api/customers') {
    return sendJson(res, 200, [...state.book.customers.values()].map(publicCustomer));
  }

  if (method === 'GET' && path === '/api/state') {
    return sendJson(res, 200, {
      customers: state.book.customers.size,
      imports: [...state.imports.values()].map((imp) => ({ id: imp.id, fileName: imp.fileName, counts: imp.counts })),
    });
  }

  if (method === 'POST' && path === '/api/reset') {
    state.book = createBook();
    state.imports = new Map();
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'POST' && path === '/api/imports') {
    const body = await readBody(req);
    const name = url.searchParams.get('name') || 'file';
    const imp = analyse(body, name);
    state.imports.set(imp.id, imp);
    return sendJson(res, 200, { id: imp.id });
  }

  if (method === 'GET' && path === '/api/imports') {
    return sendJson(res, 200, [...state.imports.values()].map((imp) => ({ id: imp.id, fileName: imp.fileName, counts: imp.counts })));
  }

  const importMatch = /^\/api\/imports\/([^/]+)$/.exec(path);
  if (importMatch) {
    const imp = state.imports.get(importMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    if (method === 'GET') {
      return sendJson(res, 200, {
        id: imp.id,
        rows: imp.counts.data,
        columns: imp.columns.map((c) => ({ heading: c.heading, field: c.field })),
        waiting: imp.waiting,
      });
    }
    return sendJson(res, 405, { error: 'method not allowed' });
  }

  const detailMatch = /^\/api\/imports\/([^/]+)\/detail$/.exec(path);
  if (detailMatch && method === 'GET') {
    const imp = state.imports.get(detailMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    return sendJson(res, 200, importSummary(imp, state.book));
  }

  const rowMatch = /^\/api\/imports\/([^/]+)\/rows\/(\d+)$/.exec(path);
  if (rowMatch && method === 'PATCH') {
    const imp = state.imports.get(rowMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    const body = await readBody(req);
    let patch;
    try {
      patch = JSON.parse(body.toString('utf8') || '{}');
    } catch {
      return sendJson(res, 400, { error: 'send the fix as JSON' });
    }
    const line = Number(rowMatch[2]);
    const results = [];
    for (const [field, value] of Object.entries(patch)) {
      const out = patchRecord(imp, line, field, typeof value === 'string' ? value : String(value ?? ''));
      results.push({ field, ...out });
    }
    return sendJson(res, 200, { ok: true, line, problems: results.flatMap((r) => r.problems || []), ready: imp.records.find((r) => r.line === line)?.ready ?? false, waiting: imp.waiting.length });
  }

  const previewMatch = /^\/api\/imports\/([^/]+)\/preview$/.exec(path);
  if (previewMatch && method === 'GET') {
    const imp = state.imports.get(previewMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    return sendJson(res, 200, previewImport(imp, state.book));
  }

  const repairMatch = /^\/api\/imports\/([^/]+)\/repair$/.exec(path);
  if (repairMatch && method === 'POST') {
    const imp = state.imports.get(repairMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    const body = await readBody(req);
    let payload;
    try {
      payload = JSON.parse(body.toString('utf8') || '{}');
    } catch {
      return sendJson(res, 400, { error: 'send the fix as JSON' });
    }
    const lines = Array.isArray(payload.lines) ? payload.lines.map(Number).filter((n) => Number.isFinite(n)) : [];
    if (!lines.length) return sendJson(res, 400, { error: 'say which lines to put right' });
    const out = repairGroup(imp, String(payload.field ?? ''), lines, String(payload.repair ?? 'clear'));
    return sendJson(res, 200, { ...out, waiting: imp.waiting.length, counts: imp.counts });
  }

  const columnMatch = /^\/api\/imports\/([^/]+)\/columns\/(\d+)$/.exec(path);
  if (columnMatch && method === 'PATCH') {
    const imp = state.imports.get(columnMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    const body = await readBody(req);
    let payload;
    try {
      payload = JSON.parse(body.toString('utf8') || '{}');
    } catch {
      return sendJson(res, 400, { error: 'send the fix as JSON' });
    }
    const out = remapColumn(imp, Number(columnMatch[2]), payload.field, payload.negative);
    if (payload.swap !== undefined) setSwap(imp, Number(columnMatch[2]), payload.swap);
    return sendJson(res, 200, out.ok ? { ok: true, counts: imp.counts } : { ok: false, error: out.reason });
  }

  const commitMatch = /^\/api\/imports\/([^/]+)\/commit$/.exec(path);
  if (commitMatch && method === 'POST') {
    const imp = state.imports.get(commitMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    const result = commitImport(imp, state.book);
    return sendJson(res, 200, result);
  }

  const undoMatch = /^\/api\/imports\/([^/]+)\/undo$/.exec(path);
  if (undoMatch && method === 'POST') {
    const imp = state.imports.get(undoMatch[1]);
    if (!imp) return sendJson(res, 404, { error: 'no such import' });
    const result = undoImport(imp, state.book);
    return sendJson(res, 200, result);
  }

  return sendJson(res, 404, { error: 'no such answer' });
}

async function serveDemo(req, res, url) {
  const name = decodeURIComponent(url.pathname.slice('/demo/'.length));
  const full = resolve(join(ROOT, 'seed', name));
  if (!full.startsWith(join(ROOT, 'seed') + '/')) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('forbidden');
    return;
  }
  try {
    const data = await readFile(full);
    res.writeHead(200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-length': data.length,
      'cache-control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
  }
}

async function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const full = normalize(join(WEB, pathname));
  if (!full.startsWith(WEB)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const info = await stat(full);
    if (!info.isFile()) throw new Error('not a file');
    const data = await readFile(full);
    res.writeHead(200, {
      'content-type': MIME[extname(full).toLowerCase()] || 'application/octet-stream',
      'content-length': data.length,
      'cache-control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found');
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
      } else if (url.pathname.startsWith('/demo/')) {
        await serveDemo(req, res, url);
      } else {
        await serveStatic(req, res, url);
      }
    } catch (error) {
      if (!res.headersSent) sendJson(res, 500, { error: String(error && error.message ? error.message : error) });
      else res.end();
    }
  });
}

const port = Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] || process.env.PORT || 3000);
const flagIndex = process.argv.indexOf('--port');
const finalPort = flagIndex >= 0 ? Number(process.argv[flagIndex + 1]) : port;
const server = createServer();
server.listen(finalPort, '127.0.0.1', () => {
  console.log(`the book is open at http://127.0.0.1:${finalPort}/`);
});
