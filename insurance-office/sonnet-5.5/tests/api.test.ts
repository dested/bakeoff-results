/**
 * Black-box tests of the API against the written specification.
 * Expected answers are worked out here, straight from seed/, without the server's rules.
 * (importSeed is used only to build the database under test.)
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeApp } from "../server/app";
import { configure } from "../server/db";
import { importSeed } from "../server/importer";

// ------------------------------------------------------------ what seed/ says

const SEED = join(import.meta.dir, "..", "seed");
type Row = Record<string, string>;

function csv(name: string): Row[] {
  const s = readFileSync(join(SEED, `${name}.csv`), "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  const re = /("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g;
  let row: string[] = [];
  for (let m; re.lastIndex < s.length && (m = re.exec(s)); ) {
    row.push(m[1]!.startsWith('"') ? m[1]!.slice(1, -1).replace(/""/g, '"') : m[1]!);
    if (m[2] !== ",") {
      rows.push(row);
      row = [];
    }
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i]!])));
}

const iso = (d: string) => d.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$1-$2");
const cents = (v: string, unit: string) => (unit === "USD" ? Math.round(Number(v || 0) * 100) : Number(v || 0));
const daysTo = (d: string, to = "2026-12-01") => (Date.parse(to) - Date.parse(d)) / 86_400_000;

const people = JSON.parse(readFileSync(join(SEED, "people.json"), "utf8")) as {
  login: string; role: string; team: string | null; pays_up_to_usd: number | null; left: string | null;
}[];
const policies = new Map(csv("policies").map((p) => [p.policy!, p]));
const rawClaims = csv("claims");
const rawPayments = csv("payments");
const rawNotes = csv("notes");

const claims = rawClaims.map((c) => {
  const p = policies.get(c.policy!)!;
  const loss = iso(c.loss_date!);
  const mine = rawPayments.filter((x) => x.claim === c.claim);
  const sum = (status: string) => mine.filter((x) => x.status === status).reduce((s, x) => s + cents(x.amount!, x.unit!), 0);
  const activity = [
    iso(c.reported!),
    ...mine.map((x) => iso(x.date!)),
    ...rawNotes.filter((n) => n.claim === c.claim).map((n) => n.written!.slice(0, 10)),
  ].sort();
  return {
    id: c.claim!,
    office: c.office!,
    status: c.status!.toLowerCase(),
    policyId: c.policy!,
    lossDate: loss,
    adjusterId: c.adjuster || null,
    reserveCents: cents(c.reserve!, c.unit!),
    paidCents: sum("ISSUED"),
    heldCents: sum("HELD"),
    covered: iso(p.start!) <= loss && (!p.end || loss <= iso(p.end)) && p.covers!.split(/\s+/).includes(c.loss!),
    limitCents: Number(p.limit_usd) * 100,
    overdue: c.status !== "CLOSED" && daysTo(activity.at(-1)!) > 30,
  };
});
type Claim = (typeof claims)[number];

function expectedReport(userId: string) {
  const u = people.find((p) => p.login === userId)!;
  const set = claims.filter((c) => (u.role === "AUDITOR" ? true : u.role === "SUPERVISOR" ? c.office === u.team : c.adjusterId === u.login));
  const open = set.filter((c) => c.status !== "closed");
  return {
    openClaims: open.length,
    openReserveCents: open.reduce((s, c) => s + c.reserveCents, 0),
    paidCents: set.reduce((s, c) => s + c.paidCents, 0),
    overdueClaims: open.filter((c) => c.overdue).length,
  };
}

const person = (id: string) => people.find((p) => p.login === id)!;
const limitOf = (id: string) => person(id).pays_up_to_usd! * 100;
const supervisorOf = (office: string) => people.find((p) => p.role === "SUPERVISOR" && p.team === office && !p.left)!.login;
const otherSupervisor = (office: string) => people.find((p) => p.role === "SUPERVISOR" && p.team !== office && !p.left)!.login;
const colleague = (c: Claim) =>
  people.find((p) => p.role === "ADJUSTER" && p.team === c.office && !p.left && p.login !== c.adjusterId)!.login;

/** An open, covered claim with a working adjuster, nothing waiting, and plenty of room under its limit. */
function roomy(skip = 0, adjuster?: string): Claim {
  const found = claims.filter(
    (c) =>
      c.status === "open" && c.covered && c.adjusterId && !person(c.adjusterId).left && (!adjuster || c.adjusterId === adjuster) &&
      !c.heldCents && c.limitCents - c.paidCents > limitOf(c.adjusterId) + 1_000_000,
  );
  return found[skip]!;
}

// ------------------------------------------------------------ the server under test

let dir: string;
let pristine: Uint8Array;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "claims-test-"));
  importSeed(join(dir, "pristine.db"));
  pristine = new Uint8Array(readFileSync(join(dir, "pristine.db")));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function app() {
  const db = configure(Database.deserialize(pristine));
  const handle = makeApp(db, pristine);
  const call = async (method: string, path: string, body?: unknown, cookie?: string) => {
    const res = await handle(
      new Request(`http://test${path}`, {
        method,
        headers: cookie ? { cookie } : {},
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
    return { status: res.status, body: (await res.json()) as any, headers: res.headers };
  };
  const as = async (userId: string) => {
    const r = await call("POST", "/api/session", { userId });
    expect(r.status).toBe(200);
    const cookie = r.headers.get("set-cookie")!.split(";")[0]!;
    return {
      get: (p: string) => call("GET", p, undefined, cookie),
      post: (p: string, b: unknown = {}) => call("POST", p, b, cookie),
      patch: (p: string, b: unknown) => call("PATCH", p, b, cookie),
      put: (p: string, b: unknown = {}) => call("PUT", p, b, cookie),
      del: (p: string) => call("DELETE", p, undefined, cookie),
    };
  };
  return { db, call, as };
}

const pay = (amountCents: number, key: string = crypto.randomUUID()) => ({ amountCents, payee: "Test Repairs", key });

// ------------------------------------------------------------ reading

describe("figures match seed/", () => {
  test("every claim, as auditor", async () => {
    const auditor = await app().as("hstrand");
    const wrong: unknown[] = [];
    for (const c of claims) {
      const r = await auditor.get(`/api/claims/${c.id}`);
      const want = {
        id: c.id, status: c.status, policyId: c.policyId, lossDate: c.lossDate, adjusterId: c.adjusterId,
        reserveCents: c.reserveCents, paidCents: c.paidCents, covered: c.covered, version: 1,
      };
      if (r.status !== 200 || !Bun.deepEquals(r.body, want, true)) wrong.push({ want, got: r.body });
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  for (const u of people.filter((p) => p.role !== "INTAKE" && !p.left)) {
    test(`report for ${u.login}`, async () => {
      const s = await app().as(u.login);
      expect((await s.get("/api/report")).body).toEqual(expectedReport(u.login));
    });
  }
});

// ------------------------------------------------------------ who may do what

describe("signing in and roles", () => {
  const some = claims.find((c) => c.status === "open" && c.adjusterId && !person(c.adjusterId).left)!;

  test("401 without a session, or with a made-up one, on every endpoint", async () => {
    const { call } = app();
    const routes: [string, string][] = [
      ["GET", `/api/claims/${some.id}`], ["PATCH", `/api/claims/${some.id}`], ["POST", `/api/claims/${some.id}/payments`],
      ["POST", "/api/payments/P31256/approve"], ["GET", `/api/claims/${some.id}/history`], ["GET", "/api/report"],
    ];
    for (const [m, p] of routes) {
      for (const cookie of [undefined, "hp_session=nonsense"]) {
        expect([m, p, (await call(m, p, m === "GET" ? undefined : {}, cookie)).status]).toEqual([m, p, 401]);
      }
    }
  });

  test("signing out ends the session; people who left can't sign in", async () => {
    const a = app();
    const s = await a.as("hstrand");
    await s.del("/api/session");
    expect((await s.get("/api/report")).status).toBe(401);
    expect((await a.call("POST", "/api/session", { userId: "wfenner" })).status).toBe(403);
    expect((await a.call("POST", "/api/session", { userId: "nobody" })).status).toBe(401);
  });

  test("auditor changes nothing", async () => {
    const s = await app().as("hstrand");
    expect((await s.patch(`/api/claims/${some.id}`, { version: 1, reserveCents: 1 })).status).toBe(403);
    expect((await s.post(`/api/claims/${some.id}/payments`, pay(100))).status).toBe(403);
    expect((await s.post(`/api/claims/${some.id}/notes`, { text: "x" })).status).toBe(403);
    expect((await s.post("/api/payments/P31256/approve")).status).toBe(403);
    expect((await s.post("/api/payments/P31256/stop", { reason: "x" })).status).toBe(403);
  });

  test("adjuster: not other people's claims, not other people's signatures", async () => {
    const s = await app().as(colleague(some));
    expect((await s.get(`/api/claims/${some.id}`)).status).toBe(403);
    expect((await s.get(`/api/claims/${some.id}/history`)).status).toBe(403);
    expect((await s.patch(`/api/claims/${some.id}`, { version: 1, reserveCents: 1 })).status).toBe(403);
    expect((await s.post(`/api/claims/${some.id}/payments`, pay(100))).status).toBe(403);
    expect((await s.post("/api/payments/P31256/approve")).status).toBe(403);
    const own = await app().as(some.adjusterId!);
    expect((await own.patch(`/api/claims/${some.id}`, { version: 1, adjusterId: colleague(some) })).status).toBe(403);
  });

  test("supervisor: own team only", async () => {
    const s = await app().as(otherSupervisor(some.office));
    expect((await s.get(`/api/claims/${some.id}`)).status).toBe(403);
    expect((await s.patch(`/api/claims/${some.id}`, { version: 1, reserveCents: 1 })).status).toBe(403);
    expect((await s.post(`/api/claims/${some.id}/payments`, pay(100))).status).toBe(403);
  });

  test("intake: hands a new claim on, nothing else", async () => {
    const s = await app().as("ksimms");
    const fresh = claims.find((c) => c.status === "new" && !c.adjusterId)!;
    expect((await s.get(`/api/claims/${fresh.id}`)).body.paidCents).toBeNull();
    expect((await s.get("/api/report")).status).toBe(403);
    expect((await s.post(`/api/claims/${fresh.id}/payments`, pay(100))).status).toBe(403);
    expect((await s.patch(`/api/claims/${fresh.id}`, { version: 1, reserveCents: 5 })).status).toBe(403);
    const r = await s.patch(`/api/claims/${fresh.id}`, { version: 1, adjusterId: colleague(fresh) });
    expect(r.status).toBe(200);
    expect(r.body.paidCents).toBeNull();
  });
});

// ------------------------------------------------------------ intake and money

describe("intake never sees payments", () => {
  test("notes about money coming back are not shown", async () => {
    const recovery = rawNotes.filter((n) => /^\s*recovery in/i.test(n.note!));
    expect(recovery.length).toBeGreaterThan(0);
    const s = await app().as("ksimms");
    const leaked: string[] = [];
    for (const id of new Set(recovery.map((n) => n.claim!))) {
      const full = await s.get(`/api/claims/${id}/full`);
      for (const n of full.body.notes) if (/recovery in/i.test(n.text ?? "")) leaked.push(`${id}: ${n.text}`);
    }
    expect({ count: leaked.length, first: leaked.slice(0, 2) }).toEqual({ count: 0, first: [] });
  });

  test("claim list doesn't say which claims have a payment waiting or owing", async () => {
    const s = await app().as("ksimms");
    const rows = (await s.get("/api/claims")).body as any[];
    expect(rows.filter((r) => r.act === "wait" || r.act === "pay").length).toBe(0);
  });

  test("payments don't show in history", async () => {
    const a = app();
    const c = roomy();
    const adj = await a.as(c.adjusterId!);
    await adj.post(`/api/claims/${c.id}/payments`, pay(12345));
    const h = await (await a.as("ksimms")).get(`/api/claims/${c.id}/history`);
    expect(JSON.stringify(h.body)).not.toMatch(/12345|123\.45|payment/);
  });
});

// ------------------------------------------------------------ paying

describe("payments", () => {
  test("exactly the adjuster's own limit needs no signature", async () => {
    const c = roomy();
    const s = await app().as(c.adjusterId!);
    expect((await s.post(`/api/claims/${c.id}/payments`, pay(limitOf(c.adjusterId!)))).body.status).toBe("paid");
  });

  test("waiting -> only another supervisor can sign; then it counts", async () => {
    const a = app();
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    const p = (await s.post(`/api/claims/${c.id}/payments`, pay(limitOf(c.adjusterId!) + 1))).body;
    expect(p.status).toBe("waiting");
    expect((await s.get(`/api/claims/${c.id}`)).body.paidCents).toBe(c.paidCents);
    expect((await s.post(`/api/payments/${p.id}/approve`)).status).toBe(403);
    const boss = await a.as(supervisorOf(c.office));
    expect((await boss.patch(`/api/claims/${c.id}`, { version: 1, status: "closed" })).status).toBe(422);
    expect((await boss.post(`/api/payments/${p.id}/approve`)).body).toEqual({ id: p.id, status: "paid" });
    expect((await boss.get(`/api/claims/${c.id}`)).body.paidCents).toBe(c.paidCents + limitOf(c.adjusterId!) + 1);
    expect((await boss.post(`/api/payments/${p.id}/approve`)).status).toBe(422);
    expect((await boss.get(`/api/claims/${c.id}`)).body.paidCents).toBe(c.paidCents + limitOf(c.adjusterId!) + 1);
  });

  test("a supervisor can't sign their own payment", async () => {
    const a = app();
    const c = claims.find((c) => c.status === "open" && c.covered && !c.heldCents && c.limitCents - c.paidCents > 8_000_000)!;
    const boss = supervisorOf(c.office);
    const s = await a.as(boss);
    const p = (await s.post(`/api/claims/${c.id}/payments`, pay(limitOf(boss) + 1))).body;
    expect(p.status).toBe("waiting");
    expect([403, 422]).toContain((await s.post(`/api/payments/${p.id}/approve`)).status);
  });

  test("every payment waiting in the old data can be signed by its office supervisor", async () => {
    const a = app();
    for (const x of rawPayments.filter((p) => p.status === "HELD")) {
      const c = claims.find((c) => c.id === x.claim)!;
      const r = await (await a.as(supervisorOf(c.office))).post(`/api/payments/${x.payment}/approve`);
      expect([x.payment, r.body.status]).toEqual([x.payment, "paid"]);
    }
  });

  test("the same key pays once, also when sent at the same moment", async () => {
    const a = app();
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    const [x, y] = await Promise.all([1, 2].map(() => s.post(`/api/claims/${c.id}/payments`, pay(1000, "k1"))));
    expect(y!.body).toEqual(x!.body);
    expect((await s.get(`/api/claims/${c.id}`)).body.paidCents).toBe(c.paidCents + 1000);
  });

  test("never past the policy limit, counting what is waiting", async () => {
    const a = app();
    const c = claims.find(
      (c) => c.status === "open" && c.covered && !c.heldCents && c.adjusterId && !person(c.adjusterId).left &&
        c.limitCents - c.paidCents > 0 && c.limitCents - c.paidCents <= limitOf(c.adjusterId),
    ) ?? roomy();
    const s = await a.as(c.adjusterId!);
    const room = c.limitCents - c.paidCents;
    expect((await s.post(`/api/claims/${c.id}/payments`, pay(room + 1))).status).toBe(422);
    expect((await s.post(`/api/claims/${c.id}/payments`, pay(room))).status).toBe(200);
    const more = await s.post(`/api/claims/${c.id}/payments`, pay(1));
    expect(more.status).toBe(422);
    expect(typeof more.body.error).toBe("string");
  });

  test("nothing on uncovered or closed claims; bad amounts refused", async () => {
    const a = app();
    for (const c of claims.filter((c) => !c.covered && c.status !== "closed")) {
      const r = await (await a.as(supervisorOf(c.office))).post(`/api/claims/${c.id}/payments`, pay(100));
      expect([c.id, r.status]).toEqual([c.id, 422]);
    }
    const done = claims.find((c) => c.status === "closed" && c.covered && c.limitCents - c.paidCents > 1000)!;
    expect((await (await a.as(supervisorOf(done.office))).post(`/api/claims/${done.id}/payments`, pay(100))).status).toBe(422);
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    for (const amount of [0, -5, 1.5, "100", null]) {
      expect((await s.post(`/api/claims/${c.id}/payments`, { ...pay(1), amountCents: amount })).status).toBe(422);
    }
  });
});

// ------------------------------------------------------------ changing claims

describe("claims", () => {
  test("old version -> 409 and nothing changes", async () => {
    const a = app();
    const c = roomy();
    const adj = await a.as(c.adjusterId!);
    const boss = await a.as(supervisorOf(c.office));
    expect((await adj.patch(`/api/claims/${c.id}`, { version: 1, reserveCents: 111 })).body.version).toBe(2);
    expect((await boss.patch(`/api/claims/${c.id}`, { version: 1, reserveCents: 222 })).status).toBe(409);
    expect((await boss.get(`/api/claims/${c.id}`)).body.reserveCents).toBe(111);
  });

  test("two intake people hand on the same claim: the second is told the version is old (409)", async () => {
    const a = app();
    const fresh = claims.find((c) => c.status === "new" && !c.adjusterId)!;
    const one = await a.as("ksimms");
    const two = await a.as("dorr");
    expect((await one.patch(`/api/claims/${fresh.id}`, { version: 1, adjusterId: colleague(fresh) })).status).toBe(200);
    expect((await two.patch(`/api/claims/${fresh.id}`, { version: 1, adjusterId: colleague(fresh) })).status).toBe(409);
  });

  test("closing, reopening and the rules around status", async () => {
    const a = app();
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    const closed = await s.patch(`/api/claims/${c.id}`, { version: 1, status: "closed" });
    expect([closed.body.status, closed.body.reserveCents]).toEqual(["closed", 0]);
    expect((await s.patch(`/api/claims/${c.id}`, { version: 2, status: "new" })).status).toBe(422);
    expect((await s.patch(`/api/claims/${c.id}`, { version: 2, status: "open" })).body.status).toBe("open");
    expect((await s.patch(`/api/claims/${c.id}`, { version: 3, status: "bogus" })).status).toBe(422);
    expect((await s.patch(`/api/claims/${c.id}`, { version: 3, reserveCents: -1 })).status).toBe(422);
  });

  test("a kind of loss that doesn't exist is refused", async () => {
    const a = app();
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    expect((await s.patch(`/api/claims/${c.id}`, { version: 1, loss: "constructor" })).status).toBe(422);
  });

  test("history: shape, order, values, and no way to edit it", async () => {
    const a = app();
    const c = roomy();
    const s = await a.as(c.adjusterId!);
    await s.patch(`/api/claims/${c.id}`, { version: 1, reserveCents: c.reserveCents + 1 });
    await s.patch(`/api/claims/${c.id}`, { version: 2, status: "decided" });
    const h = (await s.get(`/api/claims/${c.id}/history`)).body;
    expect(h.map((e: any) => [e.userId, e.field, e.from, e.to])).toEqual([
      [c.adjusterId, "reserveCents", c.reserveCents, c.reserveCents + 1],
      [c.adjusterId, "status", "open", "decided"],
    ]);
    expect(h[0].at <= h[1].at && h[0].at >= "2026-12-02").toBe(true);
    for (const r of [s.del(`/api/claims/${c.id}/history`), s.put(`/api/claims/${c.id}/history`), s.post(`/api/claims/${c.id}/history`)]) {
      expect((await r).status).toBeGreaterThanOrEqual(403);
    }
    expect(() => a.db.run("UPDATE history SET user_id='x'")).toThrow();
    expect(() => a.db.run("DELETE FROM history")).toThrow();
  });

  test("a payment and a note count as something happening; the report follows", async () => {
    const a = app();
    const c = claims.find((c) => c.overdue && c.status === "open" && c.adjusterId && !person(c.adjusterId).left)!;
    const s = await a.as(c.adjusterId!);
    const before = expectedReport(c.adjusterId!);
    await s.post(`/api/claims/${c.id}/notes`, { text: "Rang them." });
    expect((await s.get("/api/report")).body).toEqual({ ...before, overdueClaims: before.overdueClaims - 1 });
  });
});
