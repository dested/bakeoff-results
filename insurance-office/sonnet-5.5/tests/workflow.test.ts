/** The things the screens add on top of the specified API, and findings that clear themselves. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeApp } from "../server/app";
import { configure } from "../server/db";
import { importSeed } from "../server/importer";

const dir = mkdtempSync(join(tmpdir(), "hp-flow-"));
let pristine: Uint8Array;
beforeAll(() => {
  importSeed(join(dir, "p.db"));
  pristine = new Uint8Array(readFileSync(join(dir, "p.db")));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function office() {
  const handle = makeApp(configure(Database.deserialize(pristine)), pristine);
  const call = async (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) => {
    const res = await handle(new Request(`http://test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
    return { status: res.status, body: (await res.json()) as any, cookie: res.headers.get("set-cookie")?.split(";")[0] };
  };
  const as = async (userId: string) => {
    const { cookie } = await call("POST", "/api/session", {}, { userId });
    const headers = { cookie: cookie! };
    return {
      get: (p: string) => call("GET", p, headers),
      post: (p: string, b: unknown = {}) => call("POST", p, headers, b),
      patch: (p: string, b: unknown) => call("PATCH", p, headers, b),
    };
  };
  return { call, as };
}

test("a payment made from a stale screen is stopped before it pays the balance twice", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const marian = await as("moakes");
  const first = await priya.post("/api/claims/26-0145/payments", { amountCents: 121151, payee: "Two Ladders Roofing", key: "a", seenCents: 241000 });
  expect(first.body.status).toBe("paid");
  const second = await marian.post("/api/claims/26-0145/payments", { amountCents: 121151, payee: "Two Ladders Roofing", key: "b", seenCents: 241000 });
  expect(second.status).toBe(409);
  expect(second.body.seenCents).toBe(362151);
  // the very same payment sent again is still just the one
  const again = await priya.post("/api/claims/26-0145/payments", { amountCents: 121151, payee: "Two Ladders Roofing", key: "a", seenCents: 241000 });
  expect(again.body).toEqual(first.body);
});

test("the reserve moves only when asked", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const reserve = async () => (await priya.get("/api/claims/26-0145")).body.reserveCents;
  await priya.post("/api/claims/26-0145/payments", { amountCents: 100, payee: "X", key: "1" });
  expect(await reserve()).toBe(125000);
  await priya.post("/api/claims/26-0145/payments", { amountCents: 100, payee: "X", key: "2", releaseReserve: true });
  expect(await reserve()).toBe(124900);
});

test("signing can take the money off the reserve, and closing releases the rest", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const before = (await marian.get("/api/claims/26-0269")).body;
  expect((await marian.post("/api/payments/P31347/approve", { releaseReserve: true })).body).toEqual({ id: "P31347", status: "paid" });
  const after = (await marian.get("/api/claims/26-0269")).body;
  expect(after.reserveCents).toBe(before.reserveCents - 1137076);
  expect(after.paidCents).toBe(before.paidCents + 1137076);
  const closed = await marian.patch("/api/claims/26-0269", { version: after.version, status: "closed" });
  expect([closed.body.status, closed.body.reserveCents]).toEqual(["closed", 0]);
});

test("findings go away once they stop being true", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const kinds = async (id: string) => (await marian.get(`/api/claims/${id}/full`)).body.findings.map((f: any) => f.kind);

  expect(await kinds("26-0013")).toContain("adjuster_left");
  const c = (await marian.get("/api/claims/26-0013")).body;
  await marian.patch("/api/claims/26-0013", { version: c.version, adjusterId: "praman" });
  expect(await kinds("26-0013")).not.toContain("adjuster_left");

  expect(await kinds("26-0143")).toContain("duplicate_claim");
  expect(await kinds("26-0267")).toContain("duplicate_claim");
  const d = (await marian.get("/api/claims/26-0143")).body;
  await marian.patch("/api/claims/26-0143", { version: d.version, status: "closed", closedReason: "Same loss as 26-0267" });
  expect(await kinds("26-0143")).not.toContain("duplicate_claim");
  expect(await kinds("26-0267")).not.toContain("duplicate_claim");
});

test("a film's sandbox changes nothing outside it", async () => {
  const { call, as } = await office();
  const { body } = await call("POST", "/api/film");
  const headers = { "x-sandbox": body.sandbox };
  await call("POST", "/api/session", headers, { userId: "praman" });
  const paid = await call("POST", "/api/claims/26-0145/payments", headers, { amountCents: 121151, payee: "Two Ladders Roofing", key: "film" });
  expect(paid.body.status).toBe("paid");
  const real = await as("praman");
  expect((await real.get("/api/claims/26-0145")).body.paidCents).toBe(241000);
});

test("saved views belong to the person who saved them", async () => {
  const { as } = await office();
  const priya = await as("praman");
  await priya.post("/api/views", { list: "claims", name: "Mine to chase", state: { filters: { view: "overdue" } } });
  expect((await priya.get("/api/views")).body.map((v: any) => v.name)).toEqual(["Mine to chase"]);
  expect((await (await as("moakes")).get("/api/views")).body).toEqual([]);
});

test("a payment sent back can't be sent again in smaller pieces", async () => {
  const { as } = await office();
  const omar = await as("ohaddad");
  const ruth = await as("rtanaka");
  // one carried over from the old program, waiting for a signature
  expect((await ruth.post("/api/payments/P31345/stop", { reason: "Second quote first" })).status).toBe(200);
  const half = await omar.post("/api/claims/26-0257/payments", { amountCents: 100000, payee: "Ostby Builders", key: "h1" });
  expect(half.body.status).toBe("waiting");
  await ruth.post(`/api/payments/${half.body.id}/approve`);
  const after = await omar.post("/api/claims/26-0257/payments", { amountCents: 100000, payee: "Ostby Builders", key: "h2" });
  expect(after.body.status).toBe("paid");
});

test("bulk changes can be taken back, but not past the rules or somebody else's work", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const a = (await marian.get("/api/claims/26-0146")).body;
  const b = (await marian.get("/api/claims/26-0186")).body;
  const done = await marian.post("/api/bulk", { action: "status", status: "closed", items: [a, b].map((c) => ({ id: c.id, version: c.version })) });
  expect(done.body.done).toEqual(["26-0146", "26-0186"]);
  // somebody else changes one of them in between
  const b2 = (await marian.get("/api/claims/26-0186")).body;
  await marian.patch("/api/claims/26-0186", { version: b2.version, status: "open" });
  const undone = await marian.post(`/api/undo/${done.body.batch}`);
  expect(undone.body.done).toEqual(["26-0146"]);
  expect(undone.body.refused[0].id).toBe("26-0186");
  const back = (await marian.get("/api/claims/26-0146")).body;
  expect([back.status, back.reserveCents]).toEqual([a.status, a.reserveCents]);
  expect((await marian.post(`/api/undo/${done.body.batch}`)).status).toBe(422);
});

test("contact details can be corrected, not overwritten blind, and not by auditors", async () => {
  const { as, call } = await office();
  const kayla = await as("ksimms");
  const helen = await as("hstrand");
  const patch = async (who: string, body: unknown) => {
    const { cookie } = await call("POST", "/api/session", {}, { userId: who });
    return call("PATCH", "/api/customers/C10982", { cookie: cookie! }, body);
  };
  expect((await patch("hstrand", { phone: "(555) 000-1111" })).status).toBe(403);
  expect((await patch("ksimms", { name: "(555) 000-1111" })).status).toBe(422);
  expect((await patch("ksimms", { phone: "5550001111", was: { phone: "(555) 799-1317" } })).status).toBe(200);
  expect((await patch("praman", { phone: "5550002222", was: { phone: "(555) 799-1317" } })).status).toBe(409);
  const c = (await kayla.get("/api/customers/C10982")).body;
  expect([c.records[0].phone, c.changes.length]).toEqual(["(555) 000-1111", 1]);
  expect((await helen.get("/api/history/verify")).body.ok).toBe(true);
});

// ---- found by an adversarial pass; kept so they stay fixed

test("intake can't read a payment out of a claim row, however it got there", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const marian = await as("moakes");
  const kayla = await as("ksimms");
  const p = await priya.post("/api/claims/26-0355/payments", { amountCents: 1234500, payee: "Glass Co", key: "s1" });
  expect(p.body.status).toBe("waiting");
  await marian.post(`/api/payments/${p.body.id}/stop`, { reason: "secretreason" });
  for (const path of ["/api/claims", "/api/claims/26-0355/full", "/api/morning", "/api/search?q=olmstead", "/api/customers/C13924", "/api/claims/26-0355/history"]) {
    const seen = JSON.stringify((await kayla.get(path)).body);
    expect([path, /12,345|1234500|secretreason/.test(seen)]).toEqual([path, false]);
  }
});

test("undo refuses once anything has happened, so it can't unpick a paid claim", async () => {
  const { as } = await office();
  const kayla = await as("ksimms");
  const priya = await as("praman");
  const made = await kayla.post("/api/claims", { policyId: "HP-C-621381", loss: "GLS", lossDate: "2026-11-01", place: "x", story: "y" });
  const done = await kayla.post("/api/bulk", { action: "assign", adjusterId: "praman", items: [{ id: made.body.id, version: 1 }] });
  expect((await priya.post(`/api/claims/${made.body.id}/payments`, { amountCents: 70000, payee: "G", key: "u1" })).body.status).toBe("paid");
  const undone = await kayla.post(`/api/undo/${done.body.batch}`);
  expect(undone.body.done).toEqual([]);
  expect((await priya.get(`/api/claims/${made.body.id}`)).body.adjusterId).toBe("praman");
});

test("half an emoji doesn't break the history chain", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const c = (await priya.get("/api/claims/26-0145")).body;
  await priya.patch("/api/claims/26-0145", { version: c.version, status: "closed", closedReason: "a".repeat(299) + "\u{1F600}" });
  await priya.post("/api/claims/26-0185/payments", { amountCents: 100, payee: "Bob\uD800", key: "e1" });
  expect((await (await as("hstrand")).get("/api/history/verify")).body.ok).toBe(true);
});

test("payment keys and recovery keys don't cross", async () => {
  const { as } = await office();
  const priya = await as("praman");
  await priya.post("/api/claims/26-0145/recoveries", { amountCents: 100, payee: "X", key: "same" });
  expect((await priya.post("/api/claims/26-0145/payments", { amountCents: 50000, payee: "Y", key: "same" })).status).toBe(422);
});

test("only a supervisor sends back somebody else's payment", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const priya = await as("praman");
  const p = await marian.post("/api/claims/26-0355/payments", { amountCents: 5050000, payee: "R", key: "m1" });
  expect(p.body.status).toBe("waiting");
  expect((await priya.post(`/api/payments/${p.body.id}/stop`, { reason: "no" })).status).toBe(403);
});

test("another adjuster's claim is only a line on the customer page", async () => {
  const { as } = await office();
  const annika = await as("avoss");
  const mine = (await annika.get("/api/customers/C10982")).body.claims.find((c: any) => c.id === "26-0145");
  expect([mine.canOpen, mine.story, mine.place, mine.act, mine.reserveCents, mine.paidCents]).toEqual([false, undefined, undefined, undefined, undefined, undefined]);
  expect((await (await office()).call("GET", "/api/claims/26-0145")).status).toBe(401);
});

test("odd input gets a refusal, not a crash, and nothing half done", async () => {
  const { as, call } = await office();
  const priya = await as("praman");
  const odd = { toString: 1 };
  const bulk = await priya.post("/api/bulk", { action: "note", text: "hello", items: [{ id: "26-0145" }, null] });
  expect(bulk.status).toBe(422);
  expect((await priya.get("/api/claims/26-0145/history")).body).toEqual([]);
  expect((await priya.post("/api/bulk", { action: "note", text: "x", items: [{ id: odd }] })).status).toBe(422);
  expect((await priya.post("/api/views", { list: "claims", name: "big", state: { s: "x".repeat(5000) } })).status).toBe(422);
  expect((await priya.post("/api/views", { list: "claims", name: odd, state: {} })).status).toBe(422);
  expect((await priya.get("/api/views")).status).toBe(200);
  expect((await priya.patch("/api/claims/26-0145", { version: 1, loss: ["STM"] })).status).toBe(422);
  expect((await priya.patch("/api/claims/26-0145", { version: 1, loss: odd })).status).toBe(422);
  expect((await call("POST", "/api/session", {}, { userId: odd })).status).toBe(401);
  expect((await (await as("ksimms")).post("/api/claims", { policyId: odd, loss: ["GLS"] })).status).toBe(422);
  expect((await (await as("hstrand")).post("/api/bulk", { action: "note", text: "x", items: [{ id: "26-0145" }] })).status).toBe(403);
});

test("the diary brings a claim back on the day, and closing forgets it", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const c = (await priya.get("/api/claims/26-0369")).body;
  expect((await priya.patch("/api/claims/26-0369", { version: c.version, followUp: "2026-12-01" })).status).toBe(422);
  const set = await priya.patch("/api/claims/26-0369", { version: c.version, followUp: "2026-12-02", followUpNote: "Paperwork due" });
  expect(set.status).toBe(200);
  const due = (await priya.get("/api/morning")).body;
  const row = [...due.cantWait, ...due.rest].find((r: any) => r.id === "26-0369");
  expect(row.why).toContain("In your diary for today: Paperwork due");
  await priya.patch("/api/claims/26-0369", { version: set.body.version, status: "closed" });
  expect((await priya.get("/api/claims/26-0369/full")).body.claim.followUp).toBeNull();
});

test("a tab keeps its own session even when the shared cookie changes hands", async () => {
  const { call } = await office();
  const first = await call("POST", "/api/session", {}, { userId: "praman" });
  const second = await call("POST", "/api/session", {}, { userId: "moakes" });
  // tab one still sends its token along with the newer cookie
  const headers = { cookie: second.cookie!, "x-session": first.body.token };
  expect((await call("GET", "/api/session", headers)).body.user.id).toBe("praman");
  // a new tab arriving on the cookie gets a session of its own
  const newTab = (await call("GET", "/api/boot", { cookie: second.cookie!, "x-new-tab": "1" })).body.token;
  expect(newTab).not.toBe(second.body.token);
  await call("DELETE", "/api/session", { cookie: second.cookie!, "x-session": newTab });
  expect((await call("GET", "/api/session", { "x-session": newTab })).status).toBe(401);
  expect((await call("GET", "/api/session", { "x-session": second.body.token })).body.user.id).toBe("moakes");
  expect((await call("GET", "/api/session", headers)).body.user.id).toBe("praman");
});

test("deciding not to pay stops the money until the claim is put back to open", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const c = (await priya.get("/api/claims/26-0145")).body;
  const no = await priya.patch("/api/claims/26-0145", { version: c.version, status: "decided", decision: "deny", decisionReason: "Wear and tear" });
  expect(no.status).toBe(200);
  const full = (await priya.get("/api/claims/26-0145/full")).body.claim;
  expect([full.decision, full.owedCents, full.next]).toEqual(["deny", null, "Tell Brenda we won't pay, then close"]);
  expect((await priya.post("/api/claims/26-0145/payments", { amountCents: 100, payee: "X", key: "d1" })).status).toBe(422);
  const open = await priya.patch("/api/claims/26-0145", { version: no.body.version, status: "open" });
  expect((await priya.get("/api/claims/26-0145/full")).body.claim.decision).toBeNull();
  expect(open.status).toBe(200);
  expect((await priya.post("/api/claims/26-0145/payments", { amountCents: 100, payee: "X", key: "d2" })).status).toBe(200);
});

test("only an unanswered customer counts as chasing", async () => {
  const { isChasing } = await import("../server/domain");
  expect(isChasing("Sarah called to ask where it stands. Told her honestly.")).toBe(false);
  expect(isChasing("Boathouse has shifted on its footing. Can be fixed where it stands.")).toBe(false);
  expect(isChasing("Donna wants to know who pays for hauling the tree. Looked it up.")).toBe(false);
  expect(isChasing("Dale called to ask where it stands. Said I'd have something by the end of the week.")).toBe(true);
  expect(isChasing("Ernest called to ask where it stands.")).toBe(true);
  expect(isChasing("$9,000 to Northlake is over my limit, waiting for Curtis to sign. Isabel is asking.")).toBe(true);
  expect(isChasing("Waiting for Ruth to sign. They have asked twice when the money comes.")).toBe(true);
});

// ---- found by a grader that had only the brief

test("claims go to adjusters, money only on a claim somebody holds", async () => {
  const { as } = await office();
  const kayla = await as("ksimms");
  expect((await kayla.patch("/api/claims/26-0492", { version: 1, adjusterId: "moakes" })).status).toBe(422);
  const marian = await as("moakes");
  expect((await marian.post("/api/claims/26-0607/payments", { amountCents: 100, payee: "X", key: "n1" })).status).toBe(422);
});

test("close then reopen leaves the money set aside as it was", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const before = (await marian.get("/api/claims/26-0146")).body;
  const closed = await marian.patch("/api/claims/26-0146", { version: before.version, status: "closed" });
  expect(closed.body.reserveCents).toBe(0);
  const open = await marian.patch("/api/claims/26-0146", { version: closed.body.version, status: "open" });
  expect(open.body.reserveCents).toBe(before.reserveCents);
});

test("an empty change changes nothing, and an absurd figure is refused", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  expect((await marian.patch("/api/claims/26-0146", { version: 1 })).body.version).toBe(1);
  expect((await marian.patch("/api/claims/26-0146", { version: 1, reserveCents: 100_000_000_001 })).status).toBe(422);
});

test("intake doesn't see a sum in a note written since the move", async () => {
  const { as } = await office();
  await (await as("praman")).post("/api/claims/26-0145/notes", { text: "Acme Repair got $1,234.00 from us." });
  const seen = JSON.stringify((await (await as("ksimms")).get("/api/claims/26-0145/history")).body);
  expect(seen.includes("1,234")).toBe(false);
});

test("a supervisor called in from another office can read what they sign", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const claim = (await marian.get("/api/claims/26-0084")).body;
  const who = await as(claim.adjusterId);
  const p = await who.post("/api/claims/26-0084/payments", { amountCents: 5_000_001, payee: "Builder", key: "big" });
  expect(p.body.status).toBe("waiting");
  const ruth = await as("rtanaka");
  expect((await ruth.get("/api/claims/26-0084/full")).status).toBe(200);
  expect((await ruth.get("/api/payments")).body.some((x: any) => x.id === p.body.id && x.canSign)).toBe(true);
  expect((await ruth.post(`/api/payments/${p.body.id}/approve`)).body.status).toBe("paid");
  expect((await ruth.get("/api/claims/26-0084")).status).toBe(403);
});

test("the signer's choice about the reserve wins over the one made when paying", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const before = (await priya.get("/api/claims/26-0355")).body;
  await priya.patch("/api/claims/26-0355", { version: before.version, reserveCents: 1_000_000 });
  const p = await priya.post("/api/claims/26-0355/payments", { amountCents: 900_000, payee: "Glass", key: "r1", releaseReserve: true });
  await (await as("moakes")).post(`/api/payments/${p.body.id}/approve`, { releaseReserve: false });
  expect((await priya.get("/api/claims/26-0355")).body.reserveCents).toBe(1_000_000);
});

test("attachments keep the claim's rules, and intake sees only what intake added", async () => {
  const handle = makeApp(configure(Database.deserialize(pristine)), pristine);
  const login = async (userId: string) => {
    const r = await handle(new Request("http://t/api/session", { method: "POST", body: JSON.stringify({ userId }) }));
    return r.headers.get("set-cookie")!.split(";")[0]!;
  };
  const send = (cookie: string, method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}) =>
    handle(new Request(`http://t${path}`, { method, headers: { cookie, ...headers }, body }));
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 1]);
  const attach = (cookie: string, claim: string, data: Uint8Array, name = "roof.png") =>
    send(cookie, "POST", `/api/claims/${claim}/files`, data as unknown as BodyInit, { "x-file-name": encodeURIComponent(name) });
  const [priya, tom, kayla, helen] = await Promise.all(["praman", "tkowalczyk", "ksimms", "hstrand"].map(login));

  expect((await attach(helen!, "26-0145", png)).status).toBe(403);
  expect((await attach(tom!, "26-0145", png)).status).toBe(403);
  expect((await attach(priya!, "26-0145", new Uint8Array([0x4d, 0x5a, 0, 0, 1, 2]), "setup.exe")).status).toBe(422);
  expect((await attach(priya!, "26-0145", new Uint8Array(10 * 1024 * 1024 + 1))).status).toBe(422);
  const mine = (await (await attach(priya!, "26-0145", png, "Invoice Ω.png")).json()) as { id: number };
  const theirs = (await (await attach(kayla!, "26-0145", png, "from customer.png")).json()) as { id: number };

  const got = await send(priya!, "GET", `/api/files/${mine.id}`);
  expect([got.status, got.headers.get("content-type"), got.headers.get("x-content-type-options")]).toEqual([200, "image/png", "nosniff"]);
  expect((await send(tom!, "GET", `/api/files/${mine.id}`)).status).toBe(403);
  expect((await send(kayla!, "GET", `/api/files/${mine.id}`)).status).toBe(403);
  expect((await send(kayla!, "GET", `/api/files/${theirs.id}`)).status).toBe(200);
  const seen = JSON.stringify(await (await send(kayla!, "GET", "/api/claims/26-0145/full")).json());
  expect([seen.includes("from customer.png"), seen.includes("Invoice")]).toEqual([true, false]);

  expect((await send(kayla!, "DELETE", `/api/files/${mine.id}`)).status).toBe(403);
  expect((await send(priya!, "DELETE", `/api/files/${mine.id}`)).status).toBe(200);
  expect((await send(priya!, "GET", `/api/files/${mine.id}`)).status).toBe(404);
  const history = (await (await send(helen!, "GET", "/api/claims/26-0145/history")).json()) as { field: string; to: unknown }[];
  expect(history.filter((h) => h.field === "file").map((h) => h.to)).toEqual(["Invoice Ω.png", "from customer.png", null]);
});

// ---- found by the last review

test("nothing somebody writes about a claim's money reaches intake, however it is worded", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const kayla = await as("ksimms");
  let c = (await priya.get("/api/claims/26-0369")).body;
  c = (await priya.patch("/api/claims/26-0369", { version: c.version, followUp: "2026-12-02", followUpNote: "Cheque for $4,200 went out" })).body;
  c = (await priya.patch("/api/claims/26-0369", { version: c.version, status: "decided", decision: "pay", decisionReason: "Settled $3,000 already" })).body;
  await priya.patch("/api/claims/26-0369", { version: c.version, status: "closed", closedReason: "Settled in full, $4,250.00" });
  for (const path of ["/api/claims", "/api/claims/26-0369/full", "/api/claims/26-0369/history", "/api/customers/" + (await priya.get("/api/claims/26-0369/full")).body.customer.id]) {
    const seen = JSON.stringify((await kayla.get(path)).body);
    expect([path, /4,200|3,000|4,250/.test(seen)]).toEqual([path, false]);
  }
});

test("a payment doesn't change when intake thinks a claim was last touched", async () => {
  const { as } = await office();
  const kayla = await as("ksimms");
  const before = (await kayla.get("/api/claims/26-0223/full")).body.claim.lastActivity;
  expect((await (await as("praman")).post("/api/claims/26-0223/payments", { amountCents: 100, payee: "X", key: "t1" })).status).toBe(200);
  expect((await kayla.get("/api/claims/26-0223/full")).body.claim.lastActivity).toBe(before);
});

test("a refusal is lifted by reopening, and by nothing else; undo writes down what it puts back", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const c = (await priya.get("/api/claims/26-0145")).body;
  let v = (await priya.patch("/api/claims/26-0145", { version: c.version, status: "decided", decision: "deny", decisionReason: "Old damage" })).body.version;
  for (const decision of [null, "pay"]) {
    expect((await priya.patch("/api/claims/26-0145", { version: v, decision })).status).toBe(422);
  }
  v = (await priya.patch("/api/claims/26-0145", { version: v, decision: "deny", decisionReason: "Customer withdrew" })).body.version;
  const done = await priya.post("/api/bulk", { action: "status", status: "open", items: [{ id: "26-0145", version: v }] });
  await priya.post(`/api/undo/${done.body.batch}`);
  const decisions = (await priya.get("/api/claims/26-0145/history")).body.filter((h: any) => h.field === "decision");
  expect(decisions.map((h: any) => [h.from, h.to, h.detail ?? null])).toEqual([
    [null, "deny", "Old damage"],
    ["deny", "deny", "Customer withdrew"],
    ["deny", null, null],
    [null, "deny", "Undone"],
  ]);
});

test("the diary won't take a closed claim, and bulk says so", async () => {
  const { as } = await office();
  const priya = await as("praman");
  const closed = (await priya.get("/api/claims/21-0005")).body;
  const r = await priya.post("/api/bulk", { action: "diary", followUp: "2026-12-20", items: [{ id: "21-0005", version: closed.version }] });
  expect([r.body.done, r.body.refused.length]).toEqual([[], 1]);
  expect((await priya.post("/api/bulk", { action: "diary", items: [{ id: "21-0005", version: closed.version }] })).body.done).toEqual([]);
});

test("the signer from another office can also send it back", async () => {
  const { as } = await office();
  const marian = await as("moakes");
  const p = await marian.post("/api/claims/26-0008/payments", { amountCents: 6_000_000, payee: "Builder", key: "o1" });
  expect(p.body.status).toBe("waiting");
  const ruth = await as("rtanaka");
  expect((await ruth.post(`/api/payments/${p.body.id}/stop`, { reason: "Second quote" })).status).toBe(200);
  expect((await ruth.get("/api/claims/26-0008")).status).toBe(403);
});
