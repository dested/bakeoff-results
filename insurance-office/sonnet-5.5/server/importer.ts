/**
 * Reads seed/ (what came out of the 2004 program) into a clean SQLite database.
 *
 * Nothing is thrown away. Formats and units are normalised; everything that is
 * wrong in a way a person has to decide about is written to `findings` and shown
 * on the claim, the customer and the Data page. See DATA.md.
 */
import { Database } from "bun:sqlite";
import { readFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { configure, createSchema } from "./db";
import { parseCsv } from "./csv";
import { addressKey, digits, fold, tidyName, tidyPhone } from "./text";
import { money, fmtDate } from "../shared/format";

type Row = Record<string, string>;

const ROOT = join(import.meta.dir, "..");

export function importSeed(target: string, seedDir = join(ROOT, "seed")) {
  const read = (n: string): Row[] => parseCsv(readFileSync(join(seedDir, `${n}.csv`), "utf8"));
  const people = JSON.parse(readFileSync(join(seedDir, "people.json"), "utf8")) as any[];
  const codes = JSON.parse(readFileSync(join(seedDir, "codes.json"), "utf8"));
  const customers = read("customers");
  const policies = read("policies");
  const claims = read("claims");
  const payments = read("payments");
  const notes = read("notes");

  const cleanup = { slashDates: 0, centsRows: 0, usdRows: 0, phones: 0, names: 0 };

  const date = (s: string): string | null => {
    if (!s) return null;
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
    if (m) {
      cleanup.slashDates++;
      return `${m[3]}-${m[1]}-${m[2]}`;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Unreadable date: ${s}`);
    return s;
  };
  const cents = (value: string, unit: string): number | null => {
    if (value === "") return null;
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`Unreadable amount: ${value}`);
    if (unit === "CENTS") return Math.round(n);
    if (unit === "USD") return Math.round(n * 100);
    throw new Error(`Unknown unit: ${unit}`);
  };

  mkdirSync(dirname(target), { recursive: true });
  for (const f of [target, `${target}-wal`, `${target}-shm`]) if (existsSync(f)) rmSync(f);
  const db = configure(new Database(target, { create: true }));
  createSchema(db);

  const finding = db.prepare(
    "INSERT INTO findings (kind, claim_id, customer_id, payment_id, message, amount_cents, other) VALUES (?,?,?,?,?,?,?)",
  );
  const add = (
    kind: string,
    message: string,
    f: { claim?: string; customer?: string; payment?: string; amount?: number; other?: string } = {},
  ) => finding.run(kind, f.claim ?? null, f.customer ?? null, f.payment ?? null, message, f.amount ?? null, f.other ?? null);

  db.transaction(() => {
    const insPerson = db.prepare("INSERT INTO people VALUES (?,?,?,?,?,?,?)");
    for (const p of people) {
      insPerson.run(p.login, p.name, p.role, p.team, p.pays_up_to_usd == null ? null : p.pays_up_to_usd * 100, p.started, p.left);
    }
    const personById = new Map(people.map((p) => [p.login, p]));

    // ---- customers, and the same person entered twice ----
    const clusterKey = new Map<string, string>();
    const groups = new Map<string, Row[]>();
    for (const c of customers) {
      const k = `${c.born}|${digits(c.phone!)}|${addressKey(c.address!, c.town!)}`;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(c);
    }
    for (const g of groups.values()) {
      g.sort((a, b) => (date(a.since!)! < date(b.since!)! ? -1 : 1));
      for (const c of g) clusterKey.set(c.customer!, g[0]!.customer!);
    }
    const insCustomer = db.prepare("INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
    for (const c of customers) {
      const name = tidyName(c.name!);
      const phone = tidyPhone(c.phone!);
      if (name !== c.name) cleanup.names++;
      if (phone !== c.phone) cleanup.phones++;
      insCustomer.run(
        c.customer!, name, c.name!, Number(c.born), phone, digits(c.phone!), c.email || null, c.address!, c.town!, c.since!,
        clusterKey.get(c.customer!)!, fold(`${name} ${c.name} ${c.address} ${c.town} ${c.email}`),
      );
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const [first, ...rest] = g;
      for (const other of rest) {
        const msg = `${tidyName(other.name!)} (${other.customer}) is the same person as ${tidyName(first!.name!)} (${first!.customer}): same year of birth, phone and address. Records are linked, not merged.`;
        add("duplicate_customer", msg, { customer: first!.customer!, other: other.customer! });
      }
    }

    // ---- policies ----
    const insPolicy = db.prepare("INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
    for (const p of policies) {
      const row = {
        id: p.policy!, customer_id: p.customer!, office: p.office!, product: p.product!, insured: p.insured!,
        covers: p.covers!.trim(), limit_cents: Number(p.limit_usd) * 100, deductible_cents: Number(p.deductible_usd) * 100,
        premium_cents: Number(p.premium_usd) * 100, start: date(p.start!)!, end: date(p.end!),
        ended_because: p.ended_because || null,
      };
      insPolicy.run(
        row.id, row.customer_id, row.office, row.product, row.insured, row.covers, row.limit_cents, row.deductible_cents,
        row.premium_cents, row.start, row.end, row.ended_because, row.id.slice(-4),
      );
    }

    // ---- claims ----
    const lastActivity = new Map<string, string>();
    const bump = (claim: string, day: string) => {
      const prev = lastActivity.get(claim);
      if (!prev || day > prev) lastActivity.set(claim, day);
    };
    const claimRows = claims.map((c) => {
      if (c.unit === "CENTS") cleanup.centsRows++;
      else cleanup.usdRows++;
      const row = {
        id: c.claim!, policy_id: c.policy!, office: c.office!, status: c.status!.toLowerCase(), adjuster_id: c.adjuster || null,
        loss: c.loss!, loss_date: date(c.loss_date!)!, reported: date(c.reported!)!, closed: date(c.closed!),
        place: c.place!, story: c.what_happened!, estimate: cents(c.estimate!, c.unit!), reserve: cents(c.reserve!, c.unit!) ?? 0,
      };
      bump(row.id, row.reported);
      return row;
    });
    const claimById = new Map(claimRows.map((c) => [c.id, c]));

    // ---- payments ----
    const insPayment = db.prepare(
      "INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, signed_by, signed_at, created_at, legacy) VALUES (?,?,?,?,?,?,?,?,?,?,1)",
    );
    const STATUS: Record<string, string> = { ISSUED: "issued", HELD: "held", VOID: "void" };
    for (const p of payments) {
      if (p.unit === "CENTS") cleanup.centsRows++;
      else cleanup.usdRows++;
      const day = date(p.date!)!;
      const amount = cents(p.amount!, p.unit!)!;
      const status = STATUS[p.status!];
      if (!status) throw new Error(`Unknown payment status: ${p.status}`);
      insPayment.run(p.payment!, p.claim!, day, p.payee!, amount, status, p.entered_by!, p.signed_by || null, p.signed_by ? day : null, `${day}T12:00:00`);
      if (claimById.has(p.claim!)) {
        bump(p.claim!, day);
      } else {
        add("orphan_payment", `Payment ${p.payment} of ${money(amount)} to ${p.payee} (${fmtDate(day)}, entered by ${personById.get(p.entered_by!)?.name}) is on claim ${p.claim}, which is not in the old program's claims.`, {
          claim: p.claim!, payment: p.payment!, amount,
        });
      }
    }

    // ---- notes ----
    const insNote = db.prepare("INSERT INTO notes (claim_id, at, by_id, text, money, legacy) VALUES (?,?,?,?,?,1)");
    for (const n of notes) {
      const at = `${n.written!.replace(" ", "T")}:00`;
      insNote.run(n.claim!, at, n.by!, n.note!, isMoneyNote(n.note!) ? 1 : 0);
      bump(n.claim!, at.slice(0, 10));
    }

    // What is wrong with a claim (cover, limit, reserve, doubles) is worked out whenever
    // it is asked for, in findings.ts. Only what concerns no claim is written down here.
    const insClaim = db.prepare(
      "INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, closed, place, story, estimate_cents, reserve_cents, last_activity) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    for (const c of claimRows) {
      insClaim.run(
        c.id, c.policy_id, c.office, c.status, c.adjuster_id, c.loss, c.loss_date, c.reported, c.closed, c.place, c.story,
        c.estimate, c.reserve, lastActivity.get(c.id)!,
      );
    }

    const setMeta = db.prepare("INSERT INTO meta VALUES (?,?)");
    setMeta.run("codes", JSON.stringify(codes));
    setMeta.run("cleanup", JSON.stringify(cleanup));
    setMeta.run("taken_out", "2026-12-01");
    setMeta.run(
      "counts",
      JSON.stringify({
        people: people.length, customers: customers.length, policies: policies.length, claims: claims.length,
        payments: payments.length, notes: notes.length,
      }),
    );
    const maxPayment = Math.max(...payments.map((p) => Number(p.payment!.slice(1))));
    setMeta.run("next_payment", String(maxPayment + 1));
  })();

  db.run("ANALYZE");
  db.close();
}

/** Notes that talk about money going out or coming back. Intake never sees payments. */
export function isMoneyNote(text: string): boolean {
  return /\brecovery\b|restitution|recovered \$|cheque|went out|\bpaid\b|\bpayments?\b|\bpaying\b|signed for|second signature|signed by|over my limit|back from|\$[\d,.]+[^.]*\b(sent|to)\b|\b(sent|send)\b[^.]*\$/i.test(text);
}

if (import.meta.main) {
  const out = process.argv[2] ?? join(ROOT, "data", "pristine.db");
  importSeed(out);
  console.log(`Imported seed/ into ${out}`);
}
