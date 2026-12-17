/** HTTP: sessions, sandboxes for the film, and the routes. */
import { Database } from "bun:sqlite";
import type { Person } from "../shared/types";
import { configure } from "./db";
import {
  type Ctx, HttpError, notFound, forbidden, people, person, claimDb, apiClaim, canSee, notYours, historyRows, hashEntry,
} from "./domain";
import * as act from "./actions";
import * as view from "./views";

/** The office clock: the morning after the old program was emptied. */
const MORNING = Date.UTC(2026, 11, 2, 8, 12, 0);

export function makeClock(db: Database, from = MORNING): () => string {
  const latest = (db.query("SELECT at FROM history ORDER BY seq DESC LIMIT 1").get() as { at: string } | null)?.at;
  const base = latest ? Math.max(from, Date.parse(`${latest}Z`) + 1000) : from;
  const started = Date.now();
  return () => new Date(base + (Date.now() - started)).toISOString().slice(0, 19);
}

interface Space extends Ctx {
  id: string;
  /** Sandboxes hold their one signed-in person here instead of in a cookie. */
  userId: string | null;
  used: number;
  presence: Map<string, Map<string, number>>;
  /** Recent bulk changes that can still be taken back. */
  undo: Map<string, { userId: string; items: act.Before[] }>;
}

export function makeApp(main: Database, pristine: Uint8Array) {
  const space = (id: string, db: Database): Space => ({
    id, db, now: makeClock(db), userId: null, used: Date.now(), presence: new Map(), undo: new Map(),
  });
  const real = space("", main);
  const sandboxes = new Map<string, Space>();

  function newSandbox(): Space {
    if (sandboxes.size >= 6) {
      const oldest = [...sandboxes.values()].sort((a, b) => a.used - b.used)[0]!;
      sandboxes.delete(oldest.id);
      oldest.db.close();
    }
    const s = space(crypto.randomUUID(), configure(Database.deserialize(pristine)));
    sandboxes.set(s.id, s);
    return s;
  }

  const cookie = (req: Request) => /(?:^|;\s*)hp_session=([\w-]+)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? null;
  // The screens send the session their own tab signed in with, so that signing in as somebody
  // else in another tab can't change who this one is. Everything else uses the cookie.
  const sessionToken = (req: Request) => req.headers.get("x-session") ?? cookie(req);

  function spaceFor(req: Request): Space {
    const id = req.headers.get("x-sandbox");
    if (!id) return real;
    const s = sandboxes.get(id);
    if (!s) throw new HttpError(401, "That practice morning is over. Reload the page.");
    s.used = Date.now();
    return s;
  }

  function who(req: Request, s: Space): Person | null {
    let userId = s.userId;
    if (s === real) {
      const token = sessionToken(req);
      userId = token ? ((s.db.query("SELECT user_id FROM sessions WHERE token=?").get(token) as any)?.user_id ?? null) : null;
    }
    const p = person(s.db, userId);
    return p && !p.left ? p : null;
  }

  type Args = { req: Request; url: URL; s: Space; u: Person; params: string[]; body: any };
  type Route = [string, RegExp, (a: Args) => unknown];

  const routes: Route[] = [
    ["GET", /^\/api\/session$/, ({ u }) => ({ user: u })],
    ["GET", /^\/api\/claims$/, ({ s, u }) => view.claimRows(s, u)],
    ["POST", /^\/api\/claims$/, ({ s, u, body }) => act.createClaim(s, u, body)],
    ["GET", /^\/api\/claims\/([\w-]+)$/, ({ s, u, params }) => {
      const c = claimDb(s.db, params[0]!);
      if (!c) throw notFound(`There is no claim ${params[0]}.`);
      if (!canSee(u, c) && !act.signsFor(s, u, c.id, c.office)) throw notYours(u, c, s.db);
      return apiClaim(c, u);
    }],
    ["PATCH", /^\/api\/claims\/([\w-]+)$/, ({ s, u, params, body }) => act.patchClaim(s, u, params[0]!, body)],
    ["GET", /^\/api\/claims\/([\w-]+)\/full$/, ({ s, u, params }) => view.claimFull(s, u, params[0]!)],
    ["GET", /^\/api\/claims\/([\w-]+)\/history$/, ({ s, u, params }) => {
      const c = claimDb(s.db, params[0]!);
      if (!c) throw notFound(`There is no claim ${params[0]}.`);
      return view.claimHistory(s, u, c).map(({ at, userId, field, from, to, detail }) => ({ at, userId, field, from, to, ...(detail ? { detail } : {}) }));
    }],
    ["GET", /^\/api\/claims\/([\w-]+)\/live$/, ({ s, u, params, url }) => {
      const c = claimDb(s.db, params[0]!);
      if (!c) throw notFound();
      if (!canSee(u, c) && !act.signsFor(s, u, c.id, c.office)) throw notYours(u, c, s.db);
      const seen = s.presence.get(c.id) ?? s.presence.set(c.id, new Map()).get(c.id)!;
      const now = Date.now();
      seen.set(u.id, now);
      for (const [id, t] of seen) if (now - t > 9000) seen.delete(id);
      const since = Number(url.searchParams.get("since") ?? 0);
      const changes = view.claimHistory(s, u, c).filter((h) => h.seq > since);
      return { version: c.version, viewers: [...seen.keys()].filter((id) => id !== u.id), changes };
    }],
    ["POST", /^\/api\/claims\/([\w-]+)\/payments$/, ({ s, u, params, body }) => act.addPayment(s, u, params[0]!, body)],
    ["POST", /^\/api\/claims\/([\w-]+)\/recoveries$/, ({ s, u, params, body }) => act.addRecovery(s, u, params[0]!, body)],
    ["POST", /^\/api\/claims\/([\w-]+)\/notes$/, ({ s, u, params, body }) => act.addNote(s, u, params[0]!, body)],
    ["DELETE", /^\/api\/files\/(\d{1,9})$/, ({ s, u, params }) => act.removeFile(s, u, Number(params[0]))],
    ["POST", /^\/api\/payments\/([\w-]+)\/approve$/, ({ s, u, params, body }) => act.approvePayment(s, u, params[0]!, body)],
    ["POST", /^\/api\/payments\/([\w-]+)\/stop$/, ({ s, u, params, body }) => act.stopPayment(s, u, params[0]!, body)],
    ["GET", /^\/api\/report$/, ({ s, u }) => view.report(s, u)],
    ["GET", /^\/api\/morning$/, ({ s, u }) => view.morning(s, u)],
    ["GET", /^\/api\/payments$/, ({ s, u }) => view.paymentRows(s, u)],
    ["GET", /^\/api\/customers$/, ({ s }) => view.customerRows(s)],
    ["GET", /^\/api\/customers\/(\w+)$/, ({ s, u, params }) => view.customerFull(s, u, params[0]!)],
    ["PATCH", /^\/api\/customers\/(\w+)$/, ({ s, u, params, body }) => act.updateCustomer(s, u, params[0]!, body)],
    ["GET", /^\/api\/policies$/, ({ s }) => view.policyRows(s)],
    ["GET", /^\/api\/search$/, ({ s, u, url }) => view.search(s, u, (url.searchParams.get("q") ?? "").slice(0, 80))],
    ["GET", /^\/api\/loads$/, ({ s }) => view.adjusterLoads(s)],
    ["GET", /^\/api\/findings$/, ({ s, u }) => view.visibleFindings(s, u)],
    ["GET", /^\/api\/history$/, ({ s, u }) => {
      if (u.role !== "AUDITOR" && u.role !== "SUPERVISOR") throw forbidden("The full log is for supervisors and auditors.");
      const rows = historyRows(s.db, "ORDER BY seq DESC LIMIT 5000", []);
      if (u.role === "AUDITOR") return rows;
      const team = new Set((s.db.query("SELECT id FROM claims WHERE office=?").all(u.team) as any[]).map((r) => r.id));
      // customer corrections belong to no claim, and no one office
      return rows.filter((r) => (r.claimId ? team.has(r.claimId) : true));
    }],
    ["GET", /^\/api\/history\/verify$/, ({ s, u }) => {
      if (u.role !== "AUDITOR" && u.role !== "SUPERVISOR") throw forbidden();
      let prev = "";
      let n = 0;
      for (const r of s.db.query("SELECT * FROM history ORDER BY seq").all() as any[]) {
        const ok = r.prev_hash === prev && r.hash === hashEntry(prev, r.at, r.user_id, r.claim_id, r.field, r.from_val, r.to_val, r.detail);
        if (!ok) return { ok: false, entries: n, brokenAt: r.seq };
        prev = r.hash;
        n++;
      }
      return { ok: true, entries: n, head: prev.slice(0, 16) };
    }],
    ["GET", /^\/api\/views$/, ({ s, u }) =>
      (s.db.query("SELECT id, list, name, state FROM views WHERE user_id=? ORDER BY id").all(u.id) as any[]).map((v) => ({ ...v, state: JSON.parse(v.state) }))],
    ["POST", /^\/api\/views$/, ({ s, u, body }) => {
      const name = act.str(body.name).trim().slice(0, 40).toWellFormed();
      const list = act.str(body.list);
      if (!name || !/^[a-z]{1,20}$/.test(list)) throw new HttpError(422, "Give the view a name.");
      let state = "";
      try {
        state = JSON.stringify(body.state ?? {});
      } catch {
        /* nested too deep to write down */
      }
      if (!state || state.length > 4000) throw new HttpError(422, "That is too much to keep as one view.");
      s.db.query("DELETE FROM views WHERE user_id=? AND list=? AND name=?").run(u.id, list, name);
      s.db.query("INSERT INTO views (user_id, list, name, state) VALUES (?,?,?,?)").run(u.id, list, name, state);
      return { ok: true };
    }],
    ["DELETE", /^\/api\/views\/(\d+)$/, ({ s, u, params }) => {
      s.db.query("DELETE FROM views WHERE id=? AND user_id=?").run(Number(params[0]), u.id);
      return { ok: true };
    }],
    // Work done to many claims at once: each goes through the same rules on its own.
    ["POST", /^\/api\/bulk$/, ({ s, u, body }) => {
      if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
      const items: any[] = Array.isArray(body.items) ? body.items.slice(0, 1000) : [];
      if (!items.length) throw new HttpError(422, "Nothing is selected.");
      // all or nothing on the shape of the request, before anything is changed
      if (!items.every((i) => i && typeof i === "object" && typeof i.id === "string")) throw new HttpError(422, "That selection isn't readable. Nothing was changed.");
      const done: string[] = [];
      const refused: { id: string; error: string }[] = [];
      const before: act.Before[] = [];
      for (const item of items) {
        const id: string = item.id;
        const was = body.action === "assign" || body.action === "status" || body.action === "diary" ? act.remember(s, id) : null;
        try {
          if (body.action === "assign" && body.adjusterId !== undefined) act.patchClaim(s, u, id, { version: item.version, adjusterId: body.adjusterId });
          else if (body.action === "status" && body.status !== undefined) act.patchClaim(s, u, id, { version: item.version, status: body.status });
          else if (body.action === "note") act.addNote(s, u, id, { text: body.text });
          else if (body.action === "diary" && body.followUp !== undefined) act.patchClaim(s, u, id, { version: item.version, followUp: body.followUp, followUpNote: body.followUpNote });
          else if (body.action === "approve") act.approvePayment(s, u, id, body);
          else throw new HttpError(422, "Unknown bulk action.");
          done.push(id);
          if (was) before.push({ ...was, mark: act.lastEntry(s, id) });
        } catch (e) {
          if (!(e instanceof HttpError)) throw e;
          refused.push({ id, error: e.message });
        }
      }
      let batch: string | undefined;
      if (before.length) {
        batch = crypto.randomUUID();
        s.undo.set(batch, { userId: u.id, items: before });
        if (s.undo.size > 40) s.undo.delete(s.undo.keys().next().value!);
      }
      return { done, refused, batch };
    }],
    ["POST", /^\/api\/undo\/([\w-]+)$/, ({ s, u, params }) => {
      const held = s.undo.get(params[0]!);
      if (!held || held.userId !== u.id) throw new HttpError(422, "That change can't be taken back any more.");
      s.undo.delete(params[0]!);
      return act.undo(s, u, held.items);
    }],
  ];

  const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
    });

  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    try {
      let body: any = {};
      const upload = req.method === "POST" && /^\/api\/claims\/[\w-]+\/files$/.test(url.pathname);
      if (!upload && (req.method === "POST" || req.method === "PATCH")) {
        const raw = await req.text();
        if (raw) {
          try {
            body = JSON.parse(raw);
          } catch {
            return json({ error: "That request isn't valid JSON." }, 400);
          }
          if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Send a JSON object." }, 400);
        }
      }

      // --- open to anybody: who can sign in, signing in and out, a practice morning
      if (url.pathname === "/api/boot" && req.method === "GET") {
        const s = spaceFor(req);
        const meta = Object.fromEntries((s.db.query("SELECT key, value FROM meta").all() as any[]).map((r) => [r.key, r.value]));
        // A tab with no session of its own that arrives on the shared cookie gets its own copy,
        // so that signing out in it leaves the other tabs alone.
        const user = who(req, s);
        let token = s === real && user ? sessionToken(req) : null;
        if (token && !req.headers.has("x-session") && req.headers.has("x-new-tab")) {
          token = crypto.randomUUID();
          s.db.query("INSERT INTO sessions VALUES (?,?,?)").run(token, user!.id, s.now());
        }
        return json({
          now: s.now(),
          people: people(s.db),
          codes: JSON.parse(meta.codes),
          counts: JSON.parse(meta.counts),
          cleanup: JSON.parse(meta.cleanup),
          user,
          token,
        });
      }
      if (url.pathname === "/api/film" && req.method === "POST") {
        const s = newSandbox();
        return json({ sandbox: s.id });
      }
      if (url.pathname === "/api/session" && req.method === "POST") {
        const s = spaceFor(req);
        const p = person(s.db, act.str(body.userId));
        if (!p) return json({ error: "There's nobody by that name." }, 401);
        if (p.left) return json({ error: `${p.name} no longer works here.` }, 403);
        if (s !== real) {
          s.userId = p.id;
          return json({ user: p });
        }
        const token = crypto.randomUUID();
        s.db.query("INSERT INTO sessions VALUES (?,?,?)").run(token, p.id, s.now());
        return json({ user: p, token }, 200, { "set-cookie": `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax` });
      }
      if (url.pathname === "/api/session" && req.method === "DELETE") {
        const s = spaceFor(req);
        const token = sessionToken(req);
        if (s !== real) s.userId = null;
        else if (token) s.db.query("DELETE FROM sessions WHERE token=?").run(token);
        return json({ ok: true }, 200, s === real ? { "set-cookie": "hp_session=; Path=/; Max-Age=0" } : {});
      }

      const s = spaceFor(req);
      const u = who(req, s);
      if (!u) return json({ error: "Sign in first." }, 401);

      // files travel as themselves, not as JSON
      if (upload) {
        if (Number(req.headers.get("content-length") ?? 0) > act.MAX_FILE) return json({ error: "Files can be up to 10 MB." }, 422);
        let name = "";
        try {
          name = decodeURIComponent(req.headers.get("x-file-name") ?? "");
        } catch {
          /* refused below */
        }
        return json(act.addFile(s, u, url.pathname.split("/")[3]!, name, new Uint8Array(await req.arrayBuffer())));
      }
      const fetched = /^\/api\/files\/(\d{1,9})$/.exec(url.pathname);
      if (fetched && req.method === "GET") {
        // what was taken off a claim is still there for the auditors to read
        const f = s.db.query("SELECT claim_id, name, type, data FROM files WHERE id=?1 AND (removed_at IS NULL OR ?2)").get(Number(fetched[1]), u.role === "AUDITOR" ? 1 : 0) as
          | { claim_id: string; name: string; type: string; data: Uint8Array }
          | null;
        const c = f && claimDb(s.db, f.claim_id);
        if (!f || !c) return json({ error: "There is no such file." }, 404);
        if (!canSee(u, c) && !act.signsFor(s, u, c.id, c.office)) throw notYours(u, c, s.db);
        if (!act.filesFor(s, u, c.id).some((x) => x.id === Number(fetched[1]))) throw forbidden("Intake sees the files intake attached.");
        return new Response(f.data as unknown as BodyInit, {
          headers: {
            "content-type": f.type === "text/plain" ? "text/plain; charset=utf-8" : f.type,
            "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`,
            "x-content-type-options": "nosniff",
            "cache-control": "no-store",
          },
        });
      }

      let pathMatched = false;
      for (const [method, pattern, fn] of routes) {
        const m = pattern.exec(url.pathname);
        if (!m) continue;
        pathMatched = true;
        if (method !== req.method) continue;
        return json(await fn({ req, url, s, u, params: m.slice(1), body }));
      }
      // History has no way to be written to from outside; say so plainly.
      if (/\/history(\/|$)/.test(url.pathname) && req.method !== "GET") return json({ error: "History cannot be changed by anybody." }, 403);
      return json({ error: pathMatched ? "Method not allowed." : "No such thing." }, pathMatched ? 405 : 404);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status);
      console.error(e);
      return json({ error: "Something went wrong on our side. Nothing was saved." }, 500);
    }
  };
}
