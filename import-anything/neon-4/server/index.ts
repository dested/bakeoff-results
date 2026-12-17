import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from 'fs';
import { extname, join, resolve } from 'path';
import { BookStore } from './store.ts';
import type { ColumnOverride, CustomerEditableField } from './engine/types.ts';

// Parse CLI --port argument
let port = Number(process.env.PORT || 3000);
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === '--port' && process.argv[i + 1]) {
    port = Number(process.argv[i + 1]);
  } else if (process.argv[i].startsWith('--port=')) {
    port = Number(process.argv[i].slice('--port='.length));
  }
}

const projectRoot = resolve(import.meta.dir, '..');
const distDir = join(projectRoot, 'dist');
const seedDir = join(projectRoot, 'seed');

// Main customer book SQLite DB (starts fresh and empty every time `./run --port <n>` launches,
// unless FOXGLOVE_DB is explicitly set for persistent testing).
const dbPath =
  process.env.FOXGLOVE_DB || `/tmp/foxglove-book-${port}-${process.pid}-${Date.now()}.db`;
const mainStore = new BookStore(dbPath);

// Isolated ephemeral sandbox stores for `/?film=1` sessions (always starts empty, nothing kept!)
const filmStores = new Map<string, { store: BookStore; lastUsed: number }>();

function getStoreForRequest(req: Request): BookStore {
  const sessionId = req.headers.get('x-foxglove-session');
  if (sessionId && sessionId.startsWith('film-')) {
    let entry = filmStores.get(sessionId);
    if (!entry) {
      entry = { store: new BookStore(':memory:'), lastUsed: Date.now() };
      filmStores.set(sessionId, entry);
    } else {
      entry.lastUsed = Date.now();
    }
    return entry.store;
  }
  return mainStore;
}

// Garbage-collect idle ephemeral film sessions every 2 minutes
setInterval(() => {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [key, entry] of filmStores) {
    if (entry.lastUsed < cutoff) {
      entry.store.close();
      filmStores.delete(key);
    }
  }
}, 2 * 60 * 1000).unref();

// Clean up temp DB file on graceful shutdown
function cleanup() {
  try {
    mainStore.close();
  } catch {}
  if (!process.env.FOXGLOVE_DB) {
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        if (existsSync(`${dbPath}${suffix}`)) unlinkSync(`${dbPath}${suffix}`);
      } catch {}
    }
  }
  process.exit(0);
}
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function serveStaticFile(pathname: string): Response | null {
  if (!existsSync(distDir)) return null;
  const cleanPath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = resolve(distDir, '.' + cleanPath);
  if (!fullPath.startsWith(distDir)) return null;

  if (existsSync(fullPath) && statSync(fullPath).isFile()) {
    const ext = extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = pathname.startsWith('/assets/');
    return new Response(Bun.file(fullPath), {
      headers: {
        'Content-Type': mime,
        'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
      },
    });
  }

  // SPA fallback to index.html for non-API routes
  if (!pathname.startsWith('/api/')) {
    const indexPath = join(distDir, 'index.html');
    if (existsSync(indexPath)) {
      return new Response(Bun.file(indexPath), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      });
    }
  }
  return null;
}

const server = Bun.serve({
  port,
  hostname: '127.0.0.1',
  maxRequestBodySize: 100 * 1024 * 1024, // 100 MB
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const { pathname, searchParams } = url;
    const method = req.method.toUpperCase();

    try {
      // =====================================================================
      // API ROUTES
      // =====================================================================

      // 1. POST /api/imports?name=<file name> (raw file bytes as body)
      if (method === 'POST' && pathname === '/api/imports') {
        const store = getStoreForRequest(req);
        const name = searchParams.get('name') || 'customers.csv';
        const arrayBuf = await req.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        const created = store.createImport(name, bytes);
        return json(created, 200);
      }

      // 2. GET /api/customers
      if (method === 'GET' && pathname === '/api/customers') {
        const store = getStoreForRequest(req);
        return json(store.getCustomers());
      }

      // 3. GET /api/history (list all imports + undo previews for UI)
      if (method === 'GET' && pathname === '/api/history') {
        const store = getStoreForRequest(req);
        return json({
          bookCount: store.getCustomerCount(),
          imports: store.listImports(),
        });
      }

      // 4. Sample seed files listing & loading (for UI quick-try AND film mode!)
      if (method === 'GET' && pathname === '/api/samples') {
        if (!existsSync(seedDir)) return json({ samples: [] });
        const files = readdirSync(seedDir)
          .filter((f) => f.endsWith('.csv') || f.endsWith('.tsv') || f.endsWith('.txt'))
          .sort()
          .map((name) => ({
            name,
            size: statSync(join(seedDir, name)).size,
          }));
        return json({ samples: files });
      }

      const sampleMatch = pathname.match(/^\/api\/samples\/([^/]+)$/);
      if (method === 'GET' && sampleMatch) {
        const fname = decodeURIComponent(sampleMatch[1]);
        const full = resolve(seedDir, fname);
        if (!full.startsWith(seedDir) || !existsSync(full) || !statSync(full).isFile()) {
          return json({ error: 'Sample file not found' }, 404);
        }
        return new Response(readFileSync(full), {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Cache-Control': 'no-store',
          },
        });
      }

      // 5. GET /api/imports/:id (exact test contract!)
      const impSpecMatch = pathname.match(/^\/api\/imports\/([^/]+)$/);
      if (method === 'GET' && impSpecMatch) {
        const store = getStoreForRequest(req);
        const res = store.getImportSpec(impSpecMatch[1]);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      // 6. GET /api/imports/:id/detail (rich UI preview, reconciliation, grouped problems)
      const impDetailMatch = pathname.match(/^\/api\/imports\/([^/]+)\/detail$/);
      if (method === 'GET' && impDetailMatch) {
        const store = getStoreForRequest(req);
        const res = store.getImportDetail(impDetailMatch[1]);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      // 7. PATCH /api/imports/:id/columns (one-move column reassignment in UI)
      const impColsMatch = pathname.match(/^\/api\/imports\/([^/]+)\/columns$/);
      if (method === 'PATCH' && impColsMatch) {
        const store = getStoreForRequest(req);
        const body = (await req.json()) as { overrides: ColumnOverride[] };
        const res = store.updateColumns(impColsMatch[1], body.overrides ?? []);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      // 8. PATCH /api/imports/:id/rows/:line { <field>: "<as typed>" }
      const impRowMatch = pathname.match(/^\/api\/imports\/([^/]+)\/rows\/(\d+)$/);
      if (method === 'PATCH' && impRowMatch) {
        const store = getStoreForRequest(req);
        const line = Number(impRowMatch[2]);
        const body = (await req.json()) as Record<string, string | null>;
        const res = store.patchRow(impRowMatch[1], line, body);
        if (!res) return json({ error: 'Import or row not found' }, 404);
        return json(res);
      }

      // 9. POST /api/imports/:id/batch-fix (40 rows with same problem = 1 job!)
      const impBatchMatch = pathname.match(/^\/api\/imports\/([^/]+)\/batch-fix$/);
      if (method === 'POST' && impBatchMatch) {
        const store = getStoreForRequest(req);
        const body = (await req.json()) as {
          lines: number[];
          field: CustomerEditableField;
          kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
          find?: string;
          replace?: string;
          value?: string;
        };
        const res = store.batchFixRows(impBatchMatch[1], body);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      // 10. POST /api/imports/:id/commit -> { added, changed, waiting }
      const impCommitMatch = pathname.match(/^\/api\/imports\/([^/]+)\/commit$/);
      if (method === 'POST' && impCommitMatch) {
        const store = getStoreForRequest(req);
        const res = store.commitImport(impCommitMatch[1]);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      // 11. POST /api/imports/:id/undo -> takes the whole import back
      const impUndoMatch = pathname.match(/^\/api\/imports\/([^/]+)\/undo$/);
      if (method === 'POST' && impUndoMatch) {
        const store = getStoreForRequest(req);
        const res = store.undoImport(impUndoMatch[1]);
        if (!res) return json({ error: 'Import not found' }, 404);
        return json(res);
      }

      if (pathname.startsWith('/api/')) {
        return json({ error: 'Not found' }, 404);
      }

      // =====================================================================
      // STATIC FRONTEND ASSETS
      // =====================================================================
      const staticRes = serveStaticFile(pathname);
      if (staticRes) return staticRes;

      return new Response('Foxglove server running. Build frontend with ./build first.', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    } catch (err) {
      console.error('Request error:', method, pathname, err);
      return json({ error: err instanceof Error ? err.message : 'Internal server error' }, 500);
    }
  },
});

console.log(`Foxglove listening on http://127.0.0.1:${server.port}/`);
