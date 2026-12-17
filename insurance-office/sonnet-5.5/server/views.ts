/** Read models for the screens. Everything is filtered to what the person may see. */
import type { ClaimFull, ClaimRow, Finding, PaymentRow, Person } from "../shared/types";
import { daysBetween } from "../shared/format";
import { fold, digits, soundsLike } from "./text";
import {
  type Ctx, type ClaimDb, allClaimsDb, claimDb, canSee, canWork, historyRows, notFound, notYours, people,
  seesMoney, toRow, today, forbidden,
} from "./domain";
import { claimFindings } from "./findings";
import { filesFor, sentBack, signers, signsFor } from "./actions";

export function claimRows(ctx: Ctx, u: Person): ClaimRow[] {
  const day = today(ctx);
  return allClaimsDb(ctx.db).filter((c) => canSee(u, c)).map((c) => toRow(c, u, day));
}

const PAYMENT_SQL = `SELECT id, claim_id AS claimId, date, payee, amount_cents AS amountCents, status, entered_by AS enteredBy,
  signed_by AS signedBy, signed_at AS signedAt, stop_reason AS stopReason, (release_reserve=1 OR legacy=1) AS takeOff FROM payments`;

export interface PaymentListRow extends PaymentRow {
  customer: string | null;
  customerId: string | null;
  office: string | null;
  product: string | null;
  adjusterId: string | null;
  canSign: boolean;
  /** Things a second pair of eyes should know before signing. */
  warnings: string[];
}

/** Payments on claims this person may see. The orphan shows to auditors and supervisors. */
export function paymentRows(ctx: Ctx, u: Person): PaymentListRow[] {
  if (!seesMoney(u)) throw forbidden("Intake doesn't see payments.");
  const claims = new Map(allClaimsDb(ctx.db).map((c) => [c.id, c]));
  const rows = ctx.db.query(`${PAYMENT_SQL} ORDER BY date, id`).all() as PaymentRow[];
  const out: PaymentListRow[] = [];
  for (const p of rows) {
    const c = claims.get(p.claimId);
    if (c ? !canSee(u, c) && !(p.status === "held" && signsFor(ctx, u, c.id, c.office)) : u.role !== "AUDITOR" && u.role !== "SUPERVISOR") continue;
    let canSign = false;
    if (c && p.status === "held" && u.role === "SUPERVISOR" && p.enteredBy !== u.id && p.amountCents <= (u.limitCents ?? 0)) {
      canSign = c.office === u.team || signers(ctx, p.amountCents, c.office, p.enteredBy).some((s) => s.id === u.id);
    }
    out.push({
      ...p,
      customer: c?.customer ?? null,
      customerId: c?.customer_id ?? null,
      office: c?.office ?? null,
      product: c?.product ?? null,
      adjusterId: c?.adjuster_id ?? null,
      canSign,
      warnings: c && p.status === "held" ? signingWarnings(c, p.amountCents) : [],
    });
  }
  return out;
}

export function signingWarnings(c: ClaimDb, amount: number): string[] {
  const out: string[] = [];
  if (c.doubles.length && !c.closed_reason?.startsWith("Same loss")) out.push(`May be the same loss as ${c.doubles.map((d) => d.id).join(", ")}`);
  if (c.estimate_cents == null) out.push("No estimate on the claim");
  else if (c.net_cents + amount > Math.max(0, c.estimate_cents - c.deductible_cents)) out.push("More than the estimate less the deductible");
  if (c.net_cents + amount > c.limit_cents) out.push("Would pass the policy limit");
  if (!claimFindings(c).every((f) => f.kind !== "outside_period" && f.kind !== "not_covered_kind")) out.push("Not covered");
  return out;
}

/** Payments under the limit one by one that together pass it, made since the move. */
function splits(ctx: Ctx, u: Person) {
  const rows = ctx.db
    .query(
      `SELECT p.claim_id AS claimId, p.entered_by AS enteredBy, COUNT(*) AS n, SUM(p.amount_cents) AS totalCents, x.limit_cents AS limitCents
       FROM payments p JOIN people x ON x.id=p.entered_by
       WHERE p.legacy=0 AND p.status='issued' AND p.signed_by IS NULL AND p.amount_cents>0
       GROUP BY p.claim_id, p.entered_by HAVING n>1 AND totalCents > x.limit_cents`,
    )
    .all() as { claimId: string; enteredBy: string; n: number; totalCents: number; limitCents: number }[];
  return rows.filter((r) => {
    const c = claimDb(ctx.db, r.claimId);
    return c && canSee(u, c);
  });
}

function findingsFor(ctx: Ctx, where: string, ...params: string[]): Finding[] {
  return ctx.db
    .query(
      `SELECT id, kind, claim_id AS claimId, customer_id AS customerId, payment_id AS paymentId, message, amount_cents AS amountCents, other
       FROM findings ${where} ORDER BY id`,
    )
    .all(...params) as Finding[];
}

const moneyFinding = (f: Finding) => f.kind.startsWith("paid_") || f.kind === "orphan_payment" || f.kind === "recovered_over_paid";

export function visibleFindings(ctx: Ctx, u: Person): Finding[] {
  const ofClaims = allClaimsDb(ctx.db).filter((c) => canSee(u, c)).flatMap(claimFindings);
  const stored = findingsFor(ctx, "").filter((f) => f.kind === "duplicate_customer" || u.role === "AUDITOR" || u.role === "SUPERVISOR");
  return [...ofClaims, ...stored].filter((f) => seesMoney(u) || !moneyFinding(f));
}

export function claimFull(ctx: Ctx, u: Person, id: string): ClaimFull {
  const c = claimDb(ctx.db, id);
  if (!c) throw notFound(`There is no claim ${id}.`);
  if (!canSee(u, c) && !signsFor(ctx, u, c.id, c.office)) throw notYours(u, c, ctx.db);
  const day = today(ctx);
  const db = ctx.db;
  const money$ = seesMoney(u);
  const row = toRow(c, u, day);
  const policy = db.query("SELECT * FROM policies WHERE id=?").get(c.policy_id) as any;
  const cust = db.query("SELECT * FROM customers WHERE id=?").get(c.customer_id) as any;
  const records = db.query("SELECT id, name FROM customers WHERE person_key=? ORDER BY since").all(cust.person_key) as { id: string; name: string }[];
  const ids = records.map((r) => r.id);
  const marks = ids.map(() => "?").join(",");

  const payments = money$ ? (db.query(`${PAYMENT_SQL} WHERE claim_id=? ORDER BY date, id`).all(id) as PaymentRow[]) : null;
  const notes = (db.query("SELECT id, at, by_id AS by, text, money FROM notes WHERE claim_id=? ORDER BY at, id").all(id) as any[]).map(
    ({ money, ...n }) => (money && !money$ ? { ...n, text: null } : n),
  );
  const history = claimHistory(ctx, u, c);
  const related = allClaimsDb(db)
    .filter((x) => ids.includes(x.customer_id) && x.id !== id)
    .sort((a, b) => (a.loss_date < b.loss_date ? 1 : -1))
    .map((x) => ({
      id: x.id, policyId: x.policy_id, product: x.product, loss: x.loss, lossDate: x.loss_date, status: x.status,
      adjusterId: x.adjuster_id, canOpen: canSee(u, x),
    }));
  const otherPolicies = (
    db.query(`SELECT id, product, insured, start, "end", covers FROM policies WHERE customer_id IN (${marks}) AND id!=? ORDER BY start DESC`).all(
      ...ids, c.policy_id,
    ) as any[]
  ).map((p) => ({ ...p, covers: p.covers.split(" ") }));

  const paidOut = c.gross_cents;
  const work = canWork(u, c);
  const payees = money$
    ? [
        ...new Set([
          ...(payments ?? []).filter((p) => p.amountCents > 0).map((p) => p.payee).reverse(),
          ...payeesInNotes(notes),
          c.customer,
        ]),
      ]
    : [];

  return {
    claim: { ...row, place: c.place, story: c.story, closedReason: money$ ? c.closed_reason : null },
    policy: {
      id: policy.id, office: policy.office, product: policy.product, insured: policy.insured, covers: policy.covers.split(" "),
      limitCents: policy.limit_cents, deductibleCents: policy.deductible_cents, premiumCents: policy.premium_cents,
      start: policy.start, end: policy.end, endedBecause: policy.ended_because,
    },
    customer: {
      id: cust.id, name: cust.name, born: cust.born, phone: cust.phone, email: cust.email, address: cust.address, town: cust.town,
      since: records.length ? (db.query(`SELECT MIN(since) AS s FROM customers WHERE person_key=?`).get(cust.person_key) as any).s : cust.since,
      records,
    },
    money: {
      estimateCents: c.estimate_cents,
      deductibleCents: c.deductible_cents,
      reserveCents: c.reserve_cents,
      limitCents: c.limit_cents,
      paidOutCents: money$ ? paidOut : null,
      recoveredCents: money$ ? paidOut - c.net_cents : null,
      netPaidCents: money$ ? c.net_cents : null,
      waitingCents: money$ ? c.waiting_cents : null,
      limitRoomCents: money$ ? Math.max(0, c.limit_cents - c.net_cents - c.waiting_cents) : null,
      owedCents: row.owedCents,
    },
    payments,
    notes,
    history,
    findings: claimFindings(c).filter((f) => money$ || !moneyFinding(f)),
    related,
    otherPolicies,
    can: {
      work,
      pay: work && money$ && u.role !== "AUDITOR",
      reserve: work,
      status: work,
      assign: (u.role === "SUPERVISOR" && work) || (u.role === "INTAKE" && c.status === "new" && !c.adjuster_id),
      note: u.role === "INTAKE" || (u.role !== "AUDITOR" && work),
      seeMoney: money$,
    },
    payees,
    sentBack: work ? sentBack(db, id, u.id) : null,
    files: filesFor(ctx, u, id),
  };
}

/** Repairers already named in the notes are offered when paying. */
function payeesInNotes(notes: { text: string | null }[]): string[] {
  const found: string[] = [];
  for (const n of notes) {
    const m =
      /(?:estimate from|figure is in: \$[\d,.]+,)\s+([A-Z][\w&'’ .-]+?)[:.]/i.exec(n.text ?? "") ??
      /^([A-Z][\w&'’ -]+?) (?:says|came back with) \$/.exec(n.text ?? "");
    if (m && m[1] === m[1]!.toUpperCase()) continue;
    if (m && /^[A-Z]/.test(m[1]!)) found.push(m[1]!.trim());
  }
  return found.reverse();
}

export function claimHistory(ctx: Ctx, u: Person, c: ClaimDb) {
  if (!canSee(u, c) && !signsFor(ctx, u, c.id, c.office)) throw notYours(u, c, ctx.db);
  const rows = historyRows(ctx.db, "WHERE claim_id=? ORDER BY seq", [c.id]);
  if (seesMoney(u)) return rows;
  // why something was decided, closed or put in the diary is the adjuster's own writing
  return rows.map((h) => ((h.field === "status" && h.detail !== "Claim opened") || h.field === "followUp" || h.field === "decision" ? { ...h, detail: null } : h)).filter((h) => h.field !== "payment" && h.field !== "recovery" && !((h.field === "note" || h.field === "file") && h.detail === "money") && !(h.field === "reserveCents" && h.detail === "Taken off as the money went out"));
}

// ---------------------------------------------------------------- the report

export function report(ctx: Ctx, u: Person) {
  if (u.role === "INTAKE") throw forbidden("The numbers are for adjusters, supervisors and auditors.");
  const day = today(ctx);
  const mine = allClaimsDb(ctx.db).filter((c) =>
    u.role === "AUDITOR" ? true : u.role === "SUPERVISOR" ? c.office === u.team : c.adjuster_id === u.id,
  );
  const open = mine.filter((c) => c.status !== "closed");
  return {
    openClaims: open.length,
    openReserveCents: open.reduce((s, c) => s + c.reserve_cents, 0),
    paidCents: mine.reduce((s, c) => s + c.net_cents, 0),
    overdueClaims: open.filter((c) => daysBetween(c.last_activity, day) > 30).length,
  };
}

// ---------------------------------------------------------------- the morning

export function morning(ctx: Ctx, u: Person) {
  const day = today(ctx);
  const rows = u.role === "AUDITOR" ? [] : claimRows(ctx, u);
  const open = rows.filter((r) => r.status !== "closed");
  const byScore = (a: ClaimRow, b: ClaimRow) => b.score - a.score || (a.id < b.id ? -1 : 1);

  if (u.role === "ADJUSTER") {
    const mine = open.filter((r) => r.mine).sort(byScore);
    const story = (id: string) => (ctx.db.query("SELECT story FROM claims WHERE id=?").get(id) as { story: string }).story;
    const signed = ctx.db
      .query(
        `SELECT x.id, x.claim_id AS claimId, x.amount_cents AS amountCents, x.payee, x.signed_by AS signedBy, x.signed_at AS signedAt
         FROM payments x JOIN claims c ON c.id=x.claim_id
         WHERE x.entered_by=? AND x.signed_by IS NOT NULL AND x.signed_at >= ? ORDER BY x.signed_at DESC LIMIT 5`,
      )
      .all(u.id, `${day}T00:00:00`);
    return {
      role: u.role,
      cantWait: mine.slice(0, 3).map((r) => ({ ...r, story: story(r.id) })),
      rest: mine.slice(3),
      unassigned: open.filter((r) => !r.adjusterId).sort(byScore),
      signed,
      handed: (
        ctx.db
          .query("SELECT claim_id AS id, user_id AS by, MAX(at) AS at FROM history WHERE field='adjusterId' AND to_val=? AND at>=? GROUP BY claim_id ORDER BY at DESC")
          .all(JSON.stringify(u.id), `${day}T00:00:00`) as { id: string; by: string; at: string }[]
      ).flatMap((h) => {
        const r = mine.find((m) => m.id === h.id);
        return r ? [{ ...h, customer: r.customer }] : [];
      }),
    };
  }

  if (u.role === "SUPERVISOR") {
    const staff = people(ctx.db).filter((p) => p.team === u.team && p.role === "ADJUSTER");
    const closedRecently = rows.filter((r) => r.closed && daysBetween(r.closed, day) <= 30);
    const team = staff
      .map((p) => {
        const mine = open.filter((r) => r.adjusterId === p.id);
        return {
          id: p.id,
          left: p.left,
          open: mine.length,
          fresh: mine.filter((r) => r.status === "new").length,
          overdue: mine.filter((r) => r.overdue).length,
          toPay: mine.filter((r) => r.act === "pay").length,
          waiting: mine.filter((r) => (r.waitingCents ?? 0) > 0).length,
          urgent: mine.filter((r) => r.tone === "red").length,
          reserveCents: mine.reduce((s, r) => s + r.reserveCents, 0),
          quietest: mine.reduce((m, r) => Math.max(m, r.silentDays), 0),
          closed30: closedRecently.filter((r) => r.adjusterId === p.id).length,
        };
      })
      .filter((t) => !t.left || t.open > 0);
    const signatures = paymentRows(ctx, u)
      .filter((p) => p.status === "held")
      .map((p) => ({ ...p, claim: rows.find((r) => r.id === p.claimId) ?? toRow(claimDb(ctx.db, p.claimId)!, u, day) }));
    const unassigned = open.filter((r) => !r.adjusterId).sort(byScore);
    const orphaned = open.filter((r) => r.flags.includes("adjuster_left") && team.some((t) => t.id === r.adjusterId && t.left)).sort(byScore);
    return {
      role: u.role,
      signatures,
      team,
      unassigned,
      orphaned,
      attention: open.filter((r) => r.tone === "red" && r.adjusterId && !orphaned.includes(r)).sort(byScore).slice(0, 12),
      splits: splits(ctx, u),
      totals: {
        open: open.length,
        overdue: open.filter((r) => r.overdue).length,
        reserveCents: open.reduce((s, r) => s + r.reserveCents, 0),
      },
    };
  }

  if (u.role === "INTAKE") {
    const load = new Map<string, number>();
    for (const r of open) if (r.adjusterId) load.set(r.adjusterId, (load.get(r.adjusterId) ?? 0) + 1);
    return {
      role: u.role,
      toHandOn: open.filter((r) => !r.adjusterId).sort((a, b) => (a.reported < b.reported ? -1 : 1)),
      recent: rows
        .filter((r) => daysBetween(r.reported, day) <= 7)
        .sort((a, b) => (a.reported === b.reported ? (a.id < b.id ? 1 : -1) : a.reported < b.reported ? 1 : -1))
        .slice(0, 30),
      load: Object.fromEntries(load),
    };
  }

  const money = report(ctx, u);
  const findings = visibleFindings(ctx, u);
  const summary = new Map<string, { kind: string; count: number; amountCents: number }>();
  // a double is noted on both its claims; count it once, as the Data page does
  const seen = new Set<string>();
  for (const f of findings) {
    if (seen.has(`${f.kind}:${f.message}`)) continue;
    seen.add(`${f.kind}:${f.message}`);
    const s = summary.get(f.kind) ?? summary.set(f.kind, { kind: f.kind, count: 0, amountCents: 0 }).get(f.kind)!;
    s.count++;
    s.amountCents += f.amountCents ?? 0;
  }
  return {
    role: u.role,
    report: money,
    findings: [...summary.values()],
    recent: historyRows(ctx.db, "ORDER BY seq DESC LIMIT 25", []),
    held: paymentRows(ctx, u).filter((p) => p.status === "held"),
    splits: splits(ctx, u),
  };
}

// ---------------------------------------------------------------- customers, policies, search

export function customerRows(ctx: Ctx) {
  const rows = ctx.db
    .query(
      `SELECT c.id, c.name, c.born, c.phone, c.email, c.address, c.town, c.since, c.person_key AS personKey,
        (SELECT COUNT(*) FROM policies p WHERE p.customer_id=c.id) AS policies,
        (SELECT GROUP_CONCAT(p.id, ' ') FROM policies p WHERE p.customer_id=c.id) AS policyIds,
        (SELECT COUNT(*) FROM claims k JOIN policies p ON p.id=k.policy_id WHERE p.customer_id=c.id AND k.status!='closed') AS openClaims,
        (SELECT COUNT(*) FROM claims k JOIN policies p ON p.id=k.policy_id WHERE p.customer_id=c.id) AS claims,
        (SELECT COUNT(*) FROM customers d WHERE d.person_key=c.person_key) AS records,
        (SELECT p.office FROM policies p WHERE p.customer_id=c.id LIMIT 1) AS office
       FROM customers c ORDER BY c.name`,
    )
    .all();
  return rows;
}

export function policyRows(ctx: Ctx) {
  const day = today(ctx);
  return ctx.db
    .query(
      `SELECT p.id, p.customer_id AS customerId, c.name AS customer, p.office, p.product, p.insured, p.covers,
        p.limit_cents AS limitCents, p.deductible_cents AS deductibleCents, p.premium_cents AS premiumCents, p.start, p."end" AS "end",
        p.ended_because AS endedBecause, (p.start <= ?1 AND (p."end" IS NULL OR p."end" >= ?1)) AS active,
        (SELECT COUNT(*) FROM claims k WHERE k.policy_id=p.id) AS claims
       FROM policies p JOIN customers c ON c.id=p.customer_id ORDER BY p.id`,
    )
    .all(day);
}

export function customerFull(ctx: Ctx, u: Person, id: string) {
  const c = ctx.db.query("SELECT * FROM customers WHERE id=?").get(id) as any;
  if (!c) throw notFound(`There is no customer ${id}.`);
  const records = ctx.db
    .query("SELECT id, name, name_raw AS nameRaw, born, phone, email, address, town, since FROM customers WHERE person_key=? ORDER BY since")
    .all(c.person_key) as any[];
  const ids = records.map((r) => r.id);
  const marks = ids.map(() => "?").join(",");
  const policies = (
    ctx.db
      .query(
        `SELECT id, customer_id AS customerId, office, product, insured, covers, limit_cents AS limitCents,
         deductible_cents AS deductibleCents, premium_cents AS premiumCents, start, "end", ended_because AS endedBecause
         FROM policies WHERE customer_id IN (${marks}) ORDER BY "end" IS NOT NULL, start DESC`,
      )
      .all(...ids) as any[]
  ).map((p) => ({ ...p, covers: p.covers.split(" ") }));
  const day = today(ctx);
  const claims = allClaimsDb(ctx.db)
    .filter((x) => ids.includes(x.customer_id))
    .sort((a, b) => (a.loss_date < b.loss_date ? 1 : -1))
    .map((x) => ({ ...toRow(x, u, day), place: x.place, story: x.story, canOpen: canSee(u, x) }))
    // somebody else's claim is one line: enough to know it exists and whom to ask
    .map((r) =>
      r.canOpen
        ? r
        : { id: r.id, policyId: r.policyId, loss: r.loss, lossDate: r.lossDate, status: r.status, adjusterId: r.adjusterId, covered: r.covered, canOpen: false },
    );
  const changes = historyRows(ctx.db, `WHERE claim_id IS NULL AND detail IN (${ids.map(() => "?").join(",")}) ORDER BY seq DESC`, ids.map((i) => `Customer ${i}`));
  return { id: c.id, records, policies, claims, changes, findings: findingsFor(ctx, "WHERE customer_id=?", records[0].id) };
}

/** Read once, and again only after somebody has corrected a customer. */
const books = new WeakMap<object, { version: string; customers: any[]; byCustomer: Map<string, any[]> }>();
function book(db: Ctx["db"]) {
  const version = (db.query("SELECT value FROM meta WHERE key='book_version'").get() as { value: string } | null)?.value ?? "0";
  let held = books.get(db);
  if (held?.version === version) return held;
  const customers = (
    db.query("SELECT id, name, fold, phone, phone_digits, address, town, born, person_key AS personKey FROM customers").all() as any[]
  ).map((c) => ({ ...c, folded: fold(c.name) }));
  const policies = db.query(`SELECT id, customer_id, product, insured, start, "end", last4, office FROM policies`).all() as any[];
  const byCustomer = new Map<string, any[]>();
  for (const p of policies) (byCustomer.get(p.customer_id) ?? byCustomer.set(p.customer_id, []).get(p.customer_id)!).push(p);
  books.set(db, (held = { version, customers, byCustomer }));
  return held;
}

export function search(ctx: Ctx, u: Person, q: string) {
  const text = fold(q);
  const tokens = text.split(" ").filter(Boolean);
  if (!tokens.length) return { customers: [], claims: [] };
  const num = digits(q);
  const onlyDigits = /^[\d\s()+-]+$/.test(q.trim());
  const claimLike = /^\d{2}-?\d{0,4}$/.test(q.trim()) && q.includes("-");

  const { customers, byCustomer } = book(ctx.db);

  const found: { score: number; c: any; why: string | null }[] = [];
  const whole = fold(q.replace(/^HP-?[CHB]?-?/i, ""));
  for (const c of customers) {
    let score = 0;
    let why: string | null = null;
    const own = byCustomer.get(c.id) ?? [];
    if (onlyDigits && num.length >= 3) {
      const p = num.length <= 6 ? own.find((p) => (num.length === 4 ? p.last4 === num : p.id.endsWith(num))) : null;
      if (p) {
        score = 80;
        why = p.id;
      } else if (c.phone_digits.endsWith(num) || (num.length >= 7 && c.phone_digits.includes(num))) {
        score = 60;
        why = c.phone;
      }
    }
    const polHit = /^hp/i.test(q.trim()) ? own.find((p) => fold(p.id).replace(/ /g, "").includes(text.replace(/ /g, ""))) : null;
    if (polHit) {
      score = 90;
      why = polHit.id;
    }
    if (!score && !claimLike) {
      const name: string = c.folded;
      const words = name.split(" ");
      if (tokens.every((t) => words.some((w) => w.startsWith(t)))) score = 70 + (name.startsWith(text) ? 10 : 0);
      else if (tokens.every((t) => name.includes(t))) score = 55;
      else if (tokens.every((t) => c.fold.includes(t)) && whole.length >= 3) score = 30;
    }
    if (score) found.push({ score, c, why });
  }
  // Half a name, heard wrong on a bad line: try near spellings when little else turns up.
  if (found.length < 4 && !onlyDigits && !claimLike && tokens.some((t) => t.length >= 4)) {
    const have = new Set(found.map((f) => f.c.id));
    for (const c of customers) {
      if (have.has(c.id)) continue;
      const words: string[] = c.folded.split(" ");
      if (tokens.every((t) => words.some((w) => soundsLike(t, w)))) found.push({ score: 20, c, why: "close spelling" });
    }
  }
  found.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  const top = found.slice(0, 12).map(({ c, why }) => ({
    id: c.id, name: c.name, town: c.town, address: c.address, phone: c.phone, born: c.born, matched: why,
    policies: (byCustomer.get(c.id) ?? []).map((p) => ({ id: p.id, product: p.product, insured: p.insured, end: p.end, office: p.office })),
  }));

  const hitCustomers = new Set(found.slice(0, 40).map((f) => f.c.id));
  const day = today(ctx);
  const claims = allClaimsDb(ctx.db)
    .filter((c) => canSee(u, c))
    .filter((c) => (claimLike || (onlyDigits && num.length >= 3) ? c.id.includes(q.trim()) || c.id.replace("-", "").endsWith(num) || hitCustomers.has(c.customer_id) : hitCustomers.has(c.customer_id)))
    .sort((a, b) => Number(a.status === "closed") - Number(b.status === "closed") || (a.reported < b.reported ? 1 : -1))
    .slice(0, 10)
    .map((c) => toRow(c, u, day));
  return { customers: top, claims, more: Math.max(0, found.length - top.length) };
}

export function adjusterLoads(ctx: Ctx) {
  return ctx.db.query("SELECT adjuster_id AS id, COUNT(*) AS open FROM claims WHERE status!='closed' AND adjuster_id IS NOT NULL GROUP BY adjuster_id").all();
}
