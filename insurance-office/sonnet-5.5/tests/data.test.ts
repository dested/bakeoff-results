/** Everything that came out of the old program is in the portal, and adds up to the same. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCsv } from "../server/csv";
import { importSeed } from "../server/importer";
import { allClaimsDb } from "../server/domain";
import { claimFindings } from "../server/findings";

const seed = join(import.meta.dir, "..", "seed");
const read = (n: string) => parseCsv(readFileSync(join(seed, `${n}.csv`), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "hp-data-"));
let db: Database;

beforeAll(() => {
  importSeed(join(dir, "p.db"));
  db = new Database(join(dir, "p.db"));
});
afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const one = (sql: string) => (db.query(sql).get() as { n: number }).n;
const inCents = (v: string, unit: string) => Math.round(Number(v) * (unit === "USD" ? 100 : 1));

test("every row arrives under its own number", () => {
  for (const [table, file, column] of [
    ["customers", "customers", "customer"],
    ["policies", "policies", "policy"],
    ["claims", "claims", "claim"],
    ["payments", "payments", "payment"],
  ] as const) {
    const ids = new Set((db.query(`SELECT id FROM ${table}`).all() as { id: string }[]).map((r) => r.id));
    const rows = read(file);
    expect(ids.size).toBe(rows.length);
    for (const r of rows) expect(ids.has(r[column]!)).toBe(true);
  }
  expect(one("SELECT COUNT(*) n FROM notes")).toBe(read("notes").length);
});

test("money is the same, in cents", () => {
  const sum = (list: Record<string, string>[], col: string) => list.reduce((s, r) => s + (r[col] ? inCents(r[col]!, r.unit!) : 0), 0);
  expect(one("SELECT SUM(amount_cents) n FROM payments")).toBe(sum(read("payments"), "amount"));
  expect(one("SELECT SUM(reserve_cents) n FROM claims")).toBe(sum(read("claims"), "reserve"));
  expect(one("SELECT SUM(estimate_cents) n FROM claims")).toBe(sum(read("claims"), "estimate"));
});

test("no date is left in the other office's format", () => {
  expect(one(`SELECT COUNT(*) n FROM claims WHERE loss_date LIKE '%/%' OR reported LIKE '%/%' OR closed LIKE '%/%'`)).toBe(0);
  expect(one(`SELECT COUNT(*) n FROM claims WHERE loss_date > reported`)).toBe(0);
  expect(one(`SELECT COUNT(*) n FROM policies WHERE start LIKE '%/%' OR "end" LIKE '%/%' OR "end" < start`)).toBe(0);
});

test("what DATA.md reports is what was found", () => {
  const found: Record<string, number> = {};
  const stored = db.query("SELECT kind FROM findings").all() as { kind: string }[];
  for (const f of [...stored, ...allClaimsDb(db).flatMap(claimFindings)]) found[f.kind] = (found[f.kind] ?? 0) + 1;
  expect(found).toEqual({
    adjuster_left: 9,
    closed_reserve: 23,
    duplicate_claim: 8, // four pairs, noted on both
    duplicate_customer: 46,
    not_covered_kind: 26,
    orphan_payment: 1,
    outside_period: 28,
    paid_outside_cover: 2,
    paid_over_limit: 6,
    recovered_over_paid: 5,
    reserve_uncovered: 18,
  });
});

test("the history table refuses to be changed", () => {
  db.run("INSERT INTO history (at, user_id, field, prev_hash, hash) VALUES ('2026-12-02T08:00:00','praman','note','','x')");
  expect(() => db.run("UPDATE history SET user_id='moakes'")).toThrow("cannot be changed");
  expect(() => db.run("DELETE FROM history")).toThrow("cannot be deleted");
  db.run("PRAGMA recursive_triggers = ON");
  expect(() => db.run("INSERT OR REPLACE INTO history (seq, at, user_id, field, prev_hash, hash) VALUES (1,'x','y','note','','z')")).toThrow();
});
