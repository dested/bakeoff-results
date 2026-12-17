import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Database } from 'bun:sqlite';
import { DbManager, parseCookies } from './db-manager';
import {
  computeAnalytics,
  computeDataQuality,
  computeMorning,
  computeReport,
  exportClaimsCsv,
  getClaimApiObject,
  getClaimDetail,
  getClaimHistory,
  getCodesMap,
  getCustomerDetail,
  getPendingApprovals,
  getPersonById,
  getSessionUser,
  Person,
  queryClaimsList,
  searchCustomersAndPolicies,
} from './queries';
import {
  addNote,
  approvePayment,
  bulkActionClaims,
  createClaim,
  createPayment,
  createRecovery,
  HttpError,
  patchClaim,
  voidPayment,
} from './mutations';
import { PORTAL_TODAY } from './schema';

const ROOT_DIR = path.resolve(import.meta.dir, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');

function parsePortArg(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if ((args[i] === '--port' || args[i] === '-p') && args[i + 1]) {
      return parseInt(args[i + 1], 10);
    }
    if (args[i].startsWith('--port=')) {
      return parseInt(args[i].slice(7), 10);
    }
  }
  return parseInt(process.env.PORT ?? '3000', 10);
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

function jsonResponse(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

async function readJsonBody(req: Request): Promise<Record<string, any>> {
  try {
    const text = await req.text();
    if (!text.trim()) return {};
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function serializePerson(p: Person) {
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    team: p.team,
    limitCents: p.pays_up_to_cents,
    startedDate: p.started_date,
    leftDate: p.left_date,
    active: !p.left_date,
  };
}

function requireAuth(db: Database, cookies: Record<string, string>): Person {
  const user = getSessionUser(db, cookies.hp_session);
  if (!user) throw new HttpError(401, 'Sign in required.');
  return user;
}

function createSessionCookie(db: Database, userId: string): string {
  const token = crypto.randomBytes(24).toString('hex');
  db.run('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)', [
    token,
    userId,
    new Date().toISOString(),
  ]);
  return `hp_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`;
}

export function startServer(port: number, dataDir = DATA_DIR) {
  const dbManager = new DbManager(dataDir);

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port,
    async fetch(req) {
      const url = new URL(req.url);
      const pathname = url.pathname;
      const method = req.method.toUpperCase();
      const cookies = parseCookies(req.headers.get('cookie'));

      // Route to isolated film sandbox DB if active hp_film cookie is present
      const filmDb = dbManager.getFilmSandbox(cookies.hp_film);
      const db = filmDb ?? dbManager.mainDb;
      const isFilmMode = Boolean(filmDb);

      try {
        // --- FILM SANDBOX LIFECYCLE ---
        if (pathname === '/api/film/session' && method === 'POST') {
          const body = await readJsonBody(req);
          const initialUserId = typeof body.userId === 'string' ? body.userId : 'gadeyemi';
          const { id: sandboxId, db: sbDb } = dbManager.createFilmSandbox();
          const person = getPersonById(sbDb, initialUserId);
          if (!person || person.left_date) {
            throw new HttpError(403, 'Selected person is not active.');
          }
          const sessionCookie = createSessionCookie(sbDb, person.id);
          const headers = new Headers();
          headers.append('Set-Cookie', `hp_film=${encodeURIComponent(sandboxId)}; Path=/; HttpOnly; SameSite=Lax`);
          headers.append('Set-Cookie', sessionCookie);
          return jsonResponse({ ok: true, filmMode: true, user: serializePerson(person) }, 200, headers);
        }

        if (pathname === '/api/film/end' && method === 'POST') {
          if (cookies.hp_film) {
            dbManager.destroyFilmSandbox(cookies.hp_film);
          }
          const headers = new Headers();
          headers.append('Set-Cookie', 'hp_film=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
          return jsonResponse({ ok: true }, 200, headers);
        }

        // --- PUBLIC META / LOGIN DIRECTORY ---
        if (pathname === '/api/people' && method === 'GET') {
          const currentUser = getSessionUser(db, cookies.hp_session);
          const rows = db
            .query(
              `SELECT p.*,
                      (SELECT COUNT(*) FROM claims c WHERE c.adjuster_id = p.id AND c.status != 'closed') AS openClaims
               FROM people p
               ORDER BY
                 CASE p.role WHEN 'INTAKE' THEN 1 WHEN 'ADJUSTER' THEN 2 WHEN 'SUPERVISOR' THEN 3 ELSE 4 END,
                 p.left_date IS NOT NULL ASC,
                 p.team ASC,
                 p.name ASC`
            )
            .all() as any[];
          return jsonResponse({
            portalDate: PORTAL_TODAY,
            filmMode: isFilmMode,
            currentUser: currentUser ? serializePerson(currentUser) : null,
            people: rows.map((p) => ({
              ...serializePerson(p),
              openClaims: p.openClaims,
            })),
          });
        }

        if (pathname === '/api/codes' && method === 'GET') {
          return jsonResponse(getCodesMap(db));
        }

        // --- SESSION ENDPOINTS ---
        if (pathname === '/api/session' && method === 'POST') {
          const body = await readJsonBody(req);
          const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
          if (!userId) {
            throw new HttpError(422, 'userId is required to sign in.');
          }
          const person = getPersonById(db, userId);
          if (!person) {
            throw new HttpError(404, `No staff member found with login "${userId}".`);
          }
          if (person.left_date) {
            throw new HttpError(
              403,
              `${person.name} left Harbor & Pine on ${person.left_date} and their account is deactivated.`
            );
          }
          const cookie = createSessionCookie(db, person.id);
          const headers = new Headers();
          headers.append('Set-Cookie', cookie);
          return jsonResponse(
            { user: serializePerson(person), portalDate: PORTAL_TODAY, filmMode: isFilmMode },
            200,
            headers
          );
        }

        if (pathname === '/api/session' && method === 'GET') {
          const user = requireAuth(db, cookies);
          return jsonResponse({
            user: serializePerson(user),
            portalDate: PORTAL_TODAY,
            filmMode: isFilmMode,
          });
        }

        if (pathname === '/api/session' && method === 'DELETE') {
          if (cookies.hp_session) {
            db.run('DELETE FROM sessions WHERE token = ?', [cookies.hp_session]);
          }
          const headers = new Headers();
          headers.append('Set-Cookie', 'hp_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
          return jsonResponse({ ok: true }, 200, headers);
        }

        // --- REQUIRED CONTRACT & PORTAL API ROUTES ---
        if (pathname === '/api/report' && method === 'GET') {
          const user = requireAuth(db, cookies);
          if (user.role === 'INTAKE') {
            throw new HttpError(403, 'Financial reports are not available to intake staff.');
          }
          return jsonResponse(computeReport(db, user));
        }

        if (pathname === '/api/reports/analytics' && method === 'GET') {
          const user = requireAuth(db, cookies);
          if (user.role === 'INTAKE') {
            throw new HttpError(403, 'Financial analytics are not available to intake staff.');
          }
          return jsonResponse(computeAnalytics(db, user));
        }

        if (pathname === '/api/morning' && method === 'GET') {
          const user = requireAuth(db, cookies);
          return jsonResponse(computeMorning(db, user));
        }

        if (pathname === '/api/approvals' && method === 'GET') {
          const user = requireAuth(db, cookies);
          if (user.role === 'INTAKE') {
            throw new HttpError(403, 'Intake staff cannot view payments or approvals.');
          }
          return jsonResponse({ approvals: getPendingApprovals(db, user) });
        }

        if (pathname === '/api/data-quality' && method === 'GET') {
          const user = requireAuth(db, cookies);
          if (user.role !== 'SUPERVISOR' && user.role !== 'AUDITOR') {
            throw new HttpError(403, 'Data hygiene ledger is available to supervisors and auditors.');
          }
          return jsonResponse(computeDataQuality(db));
        }

        // Saved filters
        if (pathname === '/api/saved-filters' && method === 'GET') {
          const user = requireAuth(db, cookies);
          const rows = db
            .query(`SELECT id, name, filters_json, created_at FROM saved_filters WHERE user_id = ? ORDER BY id ASC`)
            .all(user.id) as any[];
          return jsonResponse({
            filters: rows.map((r) => ({
              id: r.id,
              name: r.name,
              filters: JSON.parse(r.filters_json),
              createdAt: r.created_at,
            })),
          });
        }

        if (pathname === '/api/saved-filters' && method === 'POST') {
          const user = requireAuth(db, cookies);
          const body = await readJsonBody(req);
          const name = typeof body.name === 'string' ? body.name.trim() : '';
          if (!name) throw new HttpError(422, 'Filter name is required.');
          const res = db.run(
            `INSERT INTO saved_filters (user_id, name, filters_json, created_at) VALUES (?, ?, ?, ?)`,
            [user.id, name, JSON.stringify(body.filters ?? {}), new Date().toISOString()]
          );
          return jsonResponse({
            id: Number(res.lastInsertRowid),
            name,
            filters: body.filters ?? {},
          });
        }

        const savedFilterMatch = /^\/api\/saved-filters\/(\d+)$/.exec(pathname);
        if (savedFilterMatch && method === 'DELETE') {
          const user = requireAuth(db, cookies);
          db.run(`DELETE FROM saved_filters WHERE id = ? AND user_id = ?`, [
            parseInt(savedFilterMatch[1], 10),
            user.id,
          ]);
          return jsonResponse({ ok: true });
        }

        // Customers & Policies
        if (pathname === '/api/customers' && method === 'GET') {
          requireAuth(db, cookies);
          const q = url.searchParams.get('q') ?? '';
          const limit = parseInt(url.searchParams.get('limit') ?? '40', 10);
          return jsonResponse({ customers: searchCustomersAndPolicies(db, q, Math.min(limit, 200)) });
        }

        const customerDetailMatch = /^\/api\/customers\/([^/]+)$/.exec(pathname);
        if (customerDetailMatch && method === 'GET') {
          const user = requireAuth(db, cookies);
          const detail = getCustomerDetail(db, decodeURIComponent(customerDetailMatch[1]), user);
          if (!detail) throw new HttpError(404, 'Customer not found.');
          return jsonResponse(detail);
        }

        // Claims list, export, create, bulk
        if (pathname === '/api/claims' && method === 'GET') {
          const user = requireAuth(db, cookies);
          const sp = url.searchParams;
          const result = queryClaimsList(
            db,
            {
              q: sp.get('q') ?? undefined,
              scope: sp.get('scope') ?? undefined,
              status: sp.get('status') ?? undefined,
              office: sp.get('office') ?? undefined,
              adjusterId: sp.get('adjusterId') ?? undefined,
              product: sp.get('product') ?? undefined,
              loss: sp.get('loss') ?? undefined,
              covered: sp.get('covered') ?? undefined,
              overdue: sp.get('overdue') ?? undefined,
              hasWaitingPayment: sp.get('hasWaitingPayment') ?? undefined,
              ageBucket: sp.get('ageBucket') ?? undefined,
              anomaly: sp.get('anomaly') ?? undefined,
              sort: sp.get('sort') ?? undefined,
              dir: sp.get('dir') ?? undefined,
              limit: sp.has('limit') ? parseInt(sp.get('limit')!, 10) : 100,
              offset: sp.has('offset') ? parseInt(sp.get('offset')!, 10) : 0,
            },
            user
          );
          return jsonResponse(result);
        }

        if (pathname === '/api/claims/export' && method === 'GET') {
          const user = requireAuth(db, cookies);
          const sp = url.searchParams;
          const csv = exportClaimsCsv(
            db,
            {
              q: sp.get('q') ?? undefined,
              scope: sp.get('scope') ?? undefined,
              status: sp.get('status') ?? undefined,
              office: sp.get('office') ?? undefined,
              adjusterId: sp.get('adjusterId') ?? undefined,
              product: sp.get('product') ?? undefined,
              loss: sp.get('loss') ?? undefined,
              covered: sp.get('covered') ?? undefined,
              overdue: sp.get('overdue') ?? undefined,
              hasWaitingPayment: sp.get('hasWaitingPayment') ?? undefined,
              ageBucket: sp.get('ageBucket') ?? undefined,
              anomaly: sp.get('anomaly') ?? undefined,
              sort: sp.get('sort') ?? undefined,
              dir: sp.get('dir') ?? undefined,
            },
            user
          );
          return new Response(csv, {
            status: 200,
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': `attachment; filename="harbor-pine-claims-${PORTAL_TODAY}.csv"`,
              'Cache-Control': 'no-store',
            },
          });
        }

        if (pathname === '/api/claims' && method === 'POST') {
          const user = requireAuth(db, cookies);
          const body = await readJsonBody(req);
          const claim = createClaim(db, body, user);
          return jsonResponse(claim, 200);
        }

        if (pathname === '/api/claims/bulk' && method === 'POST') {
          const user = requireAuth(db, cookies);
          const body = await readJsonBody(req);
          return jsonResponse(bulkActionClaims(db, body, user));
        }

        // Single claim sub-routes
        const claimSubMatch = /^\/api\/claims\/([^/]+)\/(detail|history|payments|notes|recoveries)$/.exec(
          pathname
        );
        if (claimSubMatch) {
          const user = requireAuth(db, cookies);
          const claimId = decodeURIComponent(claimSubMatch[1]);
          const sub = claimSubMatch[2];

          if (sub === 'detail' && method === 'GET') {
            const detail = getClaimDetail(db, claimId, user);
            if (!detail) throw new HttpError(404, `Claim ${claimId} was not found.`);
            return jsonResponse(detail);
          }
          if (sub === 'history' && method === 'GET') {
            const history = getClaimHistory(db, claimId, user);
            if (history === null) throw new HttpError(404, `Claim ${claimId} was not found.`);
            return jsonResponse(history);
          }
          if (sub === 'payments' && method === 'POST') {
            const body = await readJsonBody(req);
            const result = createPayment(db, claimId, body, user);
            return jsonResponse(result, 200);
          }
          if (sub === 'notes' && method === 'POST') {
            const body = await readJsonBody(req);
            const result = addNote(db, claimId, body, user);
            return jsonResponse(result, 200);
          }
          if (sub === 'recoveries' && method === 'POST') {
            const body = await readJsonBody(req);
            const result = createRecovery(db, claimId, body, user);
            return jsonResponse(result, 200);
          }
        }

        // Single claim GET / PATCH
        const claimMatch = /^\/api\/claims\/([^/]+)$/.exec(pathname);
        if (claimMatch) {
          const user = requireAuth(db, cookies);
          const claimId = decodeURIComponent(claimMatch[1]);
          if (method === 'GET') {
            const claim = getClaimApiObject(db, claimId, user);
            if (!claim) throw new HttpError(404, `Claim ${claimId} was not found.`);
            return jsonResponse(claim);
          }
          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const claim = patchClaim(db, claimId, body, user);
            return jsonResponse(claim);
          }
        }

        // Payment approve / void
        const payActionMatch = /^\/api\/payments\/([^/]+)\/(approve|void)$/.exec(pathname);
        if (payActionMatch && method === 'POST') {
          const user = requireAuth(db, cookies);
          const paymentId = decodeURIComponent(payActionMatch[1]);
          const action = payActionMatch[2];
          if (action === 'approve') {
            return jsonResponse(approvePayment(db, paymentId, user));
          }
          if (action === 'void') {
            return jsonResponse(voidPayment(db, paymentId, user));
          }
        }

        if (pathname.startsWith('/api/')) {
          return jsonResponse({ error: `Not found: ${method} ${pathname}` }, 404);
        }

        // --- STATIC FRONTEND SERVING (OFFLINE SPA) ---
        const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const candidate = path.resolve(DIST_DIR, relPath);
        if (candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const ext = path.extname(candidate).toLowerCase();
          const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
          const cache = relPath.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
          return new Response(Bun.file(candidate), {
            headers: { 'Content-Type': mime, 'Cache-Control': cache },
          });
        }

        // SPA fallback
        const indexPath = path.join(DIST_DIR, 'index.html');
        if (fs.existsSync(indexPath)) {
          return new Response(Bun.file(indexPath), {
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
          });
        }
        return new Response('Frontend not built yet. Run ./build first.', { status: 503 });
      } catch (err: any) {
        if (err instanceof HttpError) {
          return jsonResponse({ error: err.message, ...(err.extra ?? {}) }, err.status);
        }
        console.error('[server error]', method, pathname, err);
        return jsonResponse({ error: 'Unexpected internal server error.' }, 500);
      }
    },
  });

  console.log(`[harbor-pine] Listening at http://127.0.0.1:${server.port}/`);
  return { server, dbManager };
}

if (import.meta.main) {
  const port = parsePortArg();
  const { server, dbManager } = startServer(port);
  const shutdown = () => {
    server.stop(true);
    dbManager.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
