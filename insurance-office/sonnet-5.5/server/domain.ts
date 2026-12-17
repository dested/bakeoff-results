/** Reading claims, the rules about who may see and do what, and the audit trail. */
import type { Database } from "bun:sqlite";
import type { Assessment, ClaimRow, Person, Status, Tone } from "../shared/types";
import { daysBetween, fmtDate, money } from "../shared/format";
import { claimFindings, covers, markDoubles } from "./findings";

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}
export const rule = (message: string) => new HttpError(422, message);
export const forbidden = (message = "That isn't something your role can do.") => new HttpError(403, message);
export const notFound = (what = "Nothing by that number.") => new HttpError(404, what);

export interface Ctx {
  db: Database;
  /** YYYY-MM-DDTHH:MM:SS on the office clock. */
  now(): string;
}
export const today = (ctx: Ctx) => ctx.now().slice(0, 10);

export function people(db: Database): Person[] {
  return db
    .query(
      `SELECT id, name, role, team, limit_cents AS limitCents, started, left_on AS "left" FROM people`,
    )
    .all() as Person[];
}
export function person(db: Database, id: string | null | undefined): Person | null {
  if (!id) return null;
  return (
    (db
      .query(`SELECT id, name, role, team, limit_cents AS limitCents, started, left_on AS "left" FROM people WHERE id=?`)
      .get(id) as Person | null) ?? null
  );
}
export const firstName = (name: string) => name.split(" ")[0]!;

export interface ClaimDb {
  id: string;
  policy_id: string;
  office: string;
  status: Status;
  adjuster_id: string | null;
  loss: string;
  loss_date: string;
  reported: string;
  closed: string | null;
  place: string;
  story: string;
  estimate_cents: number | null;
  reserve_cents: number;
  version: number;
  last_activity: string;
  closed_reason: string | null;
  follow_up: string | null;
  follow_up_note: string | null;
  decision: "pay" | "deny" | null;
  decision_reason: string | null;
  customer_id: string;
  person_key: string;
  customer: string;
  town: string;
  product: string;
  covers: string;
  start: string;
  end: string | null;
  limit_cents: number;
  deductible_cents: number;
  loss_name: string;
  net_cents: number;
  gross_cents: number;
  waiting_cents: number;
  last_note: string | null;
  last_note_at: string | null;
  returned: string | null;
  adjuster_name: string | null;
  adjuster_left: string | null;
  /** The adjuster has written something on it. */
  touched: number | null;
  /** Other claims that look like the same loss. */
  doubles: { id: string; sameStory: boolean }[];
  /** The first of those that is still open. */
  twin: string | null;
}

const CLAIM_SQL = `
SELECT c.*, p.customer_id, cu.person_key, cu.name AS customer, cu.town, p.product, p.covers, p.start, p."end" AS "end",
  p.limit_cents, p.deductible_cents,
  json_extract((SELECT value FROM meta WHERE key='codes'), '$.losses.' || c.loss) AS loss_name,
  COALESCE((SELECT SUM(amount_cents) FROM payments x WHERE x.claim_id=c.id AND x.status='issued'),0) AS net_cents,
  COALESCE((SELECT SUM(amount_cents) FROM payments x WHERE x.claim_id=c.id AND x.status='issued' AND amount_cents>0),0) AS gross_cents,
  COALESCE((SELECT SUM(amount_cents) FROM payments x WHERE x.claim_id=c.id AND x.status='held'),0) AS waiting_cents,
  (SELECT text FROM notes n WHERE n.claim_id=c.id ORDER BY at DESC, id DESC LIMIT 1) AS last_note,
  (SELECT at FROM notes n WHERE n.claim_id=c.id ORDER BY at DESC, id DESC LIMIT 1) AS last_note_at,
  (SELECT stop_reason || char(31) || amount_cents FROM payments x
     WHERE x.claim_id=c.id AND x.veto=1 ORDER BY x.rowid DESC LIMIT 1) AS returned,
  (SELECT name FROM people WHERE id=c.adjuster_id) AS adjuster_name,
  (SELECT left_on FROM people WHERE id=c.adjuster_id) AS adjuster_left,
  (SELECT 1 FROM notes n WHERE n.claim_id=c.id AND n.by_id=c.adjuster_id LIMIT 1) AS touched
FROM claims c
JOIN policies p ON p.id=c.policy_id
JOIN customers cu ON cu.id=p.customer_id`;

export function claimDb(db: Database, id: string): ClaimDb | null {
  return allClaimsDb(db).find((c) => c.id === id) ?? null;
}
const everything = new WeakMap<Database, { changes: number; rows: ClaimDb[] }>();
/** Every claim. Read again only after something has been written. Callers must not change the rows. */
export function allClaimsDb(db: Database): ClaimDb[] {
  const { n } = db.query("SELECT total_changes() AS n").get() as { n: number };
  const held = everything.get(db);
  if (held?.changes === n) return held.rows;
  const rows = db.query(`${CLAIM_SQL} ORDER BY c.id`).all() as ClaimDb[];
  markDoubles(rows);
  everything.set(db, { changes: n, rows });
  return rows;
}

/** After a change is rolled back, what was read in the middle of it is no longer true. */
export const forgetClaims = (db: Database) => everything.delete(db);

export const isCovered = covers;

export function whyNotCovered(c: ClaimDb): string | null {
  if (c.loss_date < c.start) return `the loss was on ${fmtDate(c.loss_date)}, before cover began on ${fmtDate(c.start)}`;
  if (c.end && c.loss_date > c.end) return `the loss was on ${fmtDate(c.loss_date)}, after cover ended on ${fmtDate(c.end)}`;
  if (!c.covers.split(" ").includes(c.loss)) return `policy ${c.policy_id} does not cover ${c.loss_name.toLowerCase()}`;
  return null;
}

// ---------------------------------------------------------------- who may do what

export function canSee(u: Person, c: { office: string; adjuster_id: string | null }): boolean {
  if (u.role === "AUDITOR" || u.role === "INTAKE") return true;
  if (u.role === "SUPERVISOR") return c.office === u.team;
  return c.adjuster_id === u.id || (!c.adjuster_id && c.office === u.team);
}
/** Change facts, money and status. */
export function canWork(u: Person, c: { office: string; adjuster_id: string | null }): boolean {
  if (u.role === "SUPERVISOR") return c.office === u.team;
  return u.role === "ADJUSTER" && c.adjuster_id === u.id;
}
export const seesMoney = (u: Person) => u.role !== "INTAKE";

export function notYours(u: Person, c: ClaimDb, db: Database): HttpError {
  const holder = person(db, c.adjuster_id);
  if (u.role === "ADJUSTER") {
    return forbidden(holder ? `${c.id} is ${holder.name}'s claim.` : `${c.id} hasn't been handed to anybody yet.`);
  }
  if (u.role === "SUPERVISOR") return forbidden(`${c.id} belongs to ${c.office}, not your team.`);
  return forbidden();
}

// ---------------------------------------------------------------- what next, and how urgent

const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/**
 * The customer is waiting to hear: they asked and, going by the note, nobody has told them.
 * "Called to ask where it stands. Told her honestly." has been answered, and
 * "can be fixed where it stands" is about a boathouse.
 */
export function isChasing(note: string): boolean {
  if (/asked twice when the money|\bis asking\.?( -[A-Z]{2})?$/i.test(note)) return true;
  return /\bcalled to ask where it stands\b/i.test(note) && !/\btold (him|her|them)\b/i.test(note);
}
const AWAITING_BILL = /once the bill is in|until the paperwork is in|waiting (for|on) (the )?(bill|invoice|paperwork)/i;

export function assess(c: ClaimDb, day: string): Assessment {
  const closed = c.status === "closed";
  const covered = isCovered(c);
  const silent = daysBetween(c.last_activity, day);
  const age = daysBetween(c.reported, day);
  const overdue = !closed && silent > 30;
  const first = firstName(c.customer);
  const est = c.estimate_cents;
  const ded = c.deductible_cents;
  const denied = c.decision === "deny";
  const owed =
    covered && !denied && est != null
      ? Math.max(0, Math.min(est - ded - c.gross_cents - c.waiting_cents, c.limit_cents - c.net_cents - c.waiting_cents))
      : null;
  const duplicate = c.twin && !closed;
  const chasing = !closed && c.last_note && isChasing(c.last_note) && c.last_note_at && daysBetween(c.last_note_at, day) <= 45;
  const awaitingBill = !closed && !!c.last_note && AWAITING_BILL.test(c.last_note);
  const excess = c.net_cents - c.limit_cents;

  let next: string;
  let act: Assessment["act"];
  if (closed) {
    act = c.reserve_cents ? "release" : "none";
    next = c.reserve_cents ? `Release the ${money(c.reserve_cents)} still set aside` : `Closed ${fmtDate(c.closed)}`;
  } else if (!c.adjuster_id) {
    act = "assign";
    next = "Hand it to an adjuster";
  } else if (c.waiting_cents > 0) {
    act = "wait";
    next = chasing ? `Call ${first}: the payment is waiting to be signed` : `Second signature needed for ${money(c.waiting_cents)}`;
  } else if (duplicate && (c.status === "new" || c.gross_cents === 0)) {
    act = "duplicate";
    next = `Check against ${c.twin} before anything is paid`;
  } else if (denied) {
    act = "close";
    next = `Tell ${first} we won't pay, then close`;
  } else if (excess > 0) {
    act = "close";
    next = `Paid ${money(excess)} over the limit: recover or explain it, then close`;
  } else if (!covered) {
    act = "decide";
    next = c.reserve_cents
      ? `Not covered: tell ${first}, release ${money(c.reserve_cents)}, close`
      : `Not covered: tell ${first} and close`;
  } else if (c.status === "new") {
    act = "start";
    next = c.touched ? "You've been in touch: mark it started" : `Call ${first} and start`;
  } else if (est == null) {
    act = "estimate";
    next = "Get an estimate";
  } else if (est <= ded) {
    act = "close";
    next = `Under the ${money(ded)} deductible: tell ${first}, close`;
  } else if (owed! > 0) {
    act = c.status === "open" && c.gross_cents === 0 ? "decide" : "pay";
    next =
      act === "decide"
        ? `Decide whether we pay: ${money(owed)} would be payable`
        : awaitingBill
          ? `Waiting for the bill: ${money(owed)} to pay when it is in`
          : `Pay the ${money(owed)} still owed`;
  } else {
    act = "close";
    next = c.net_cents >= c.limit_cents ? "Paid to the limit: close it" : "All paid: close it";
  }

  const reasons: [number, string, Tone][] = [];
  if (!closed) {
    if (c.returned && !c.waiting_cents) {
      const [why, cents] = c.returned.split("\u001f");
      reasons.push([95, `Your ${money(Number(cents))} payment was sent back: ${why}`, "red"]);
    }
    if (chasing) reasons.push([72, `${first} has been asking where it stands`, "red"]);
    if (c.status === "new" && c.adjuster_id) {
      if (c.touched) reasons.push([24 + Math.min(silent, 60) * 0.2, `Still marked new, reported ${ago(age)}`, "blue"]);
      else reasons.push([46 + Math.min(age, 90) * 0.35, `Reported ${ago(age)}, not started`, age > 7 ? "red" : "blue"]);
    }
    if (!c.adjuster_id) reasons.push([50 + Math.min(age, 60) * 0.5, `Nobody has it: reported ${ago(age)}`, age > 3 ? "red" : "amber"]);
    if (c.adjuster_left) reasons.push([80, "Its adjuster has left the company", "red"]);
    if (act === "pay" && awaitingBill) {
      reasons.push([26 + Math.min(silent, 60) * 0.2, `Waiting for the bill: ${money(owed)} to go out`, "blue"]);
    } else if (act === "pay" && c.status === "decided") {
      const quiet = silent === 0 ? "" : `: quiet ${silent} day${silent === 1 ? "" : "s"}`;
      reasons.push([52 + Math.min(silent, 60) * 0.4, `Decided, ${money(owed)} not paid${silent === 0 ? " yet" : ""}${quiet}`, silent > 14 ? "red" : "amber"]);
    } else if (act === "pay") {
      reasons.push([40 + Math.min(silent, 60) * 0.3, `${money(owed)} still to pay`, "blue"]);
    }
    // the diary: what somebody decided to come back to, on the day they chose
    if (c.follow_up && c.follow_up <= day) {
      const late = c.follow_up < day ? ` (from ${fmtDate(c.follow_up)})` : "";
      reasons.push([78, `In your diary for today${late}${c.follow_up_note ? `: ${c.follow_up_note}` : ""}`, "amber"]);
    }
    if (overdue) reasons.push([38 + Math.min(silent - 30, 90) * 0.35, `No note or payment for ${silent} days`, "amber"]);
    if (!covered && c.reserve_cents > 0) reasons.push([44, `Not covered, yet ${money(c.reserve_cents)} is set aside`, "amber"]);
    if (duplicate) reasons.push([act === "duplicate" ? 68 : 50, `Looks like the same loss as ${c.twin}`, "red"]);
    if (c.net_cents > c.limit_cents) reasons.push([48, `Paid ${money(c.net_cents - c.limit_cents)} over the policy limit`, "red"]);
    if (c.waiting_cents > 0) reasons.push([20 + Math.min(silent, 30) * 0.5, `${money(c.waiting_cents)} waiting for a signature`, "blue"]);
    if (denied) reasons.push([34, "We decided not to pay: tell them and close it", "amber"]);
    else if (act === "close" && covered && excess <= 0) reasons.push([22, est != null && est <= ded ? "Under the deductible: nothing to pay, but they should hear it" : "Nothing left to do but close it", "grey"]);
  }
  reasons.sort((a, b) => b[0] - a[0]);
  let score = reasons.length ? reasons[0]![0] : closed ? 0 : 5;
  for (const r of reasons.slice(1)) score += r[0] * 0.12;
  if (!closed) score += Math.min(c.reserve_cents / 100_000, 40) * 0.25;
  // Somebody else has to move first: don't put it at the top of this person's day,
  // unless the customer is asking. Then there is a call to make.
  if (c.waiting_cents > 0 && !chasing) score *= 0.35;
  // Put down for a later day: it can wait till then, unless the customer can't.
  else if (c.follow_up && c.follow_up > day && !chasing) score *= 0.5;

  return {
    next,
    act,
    chasing: !!chasing,
    why: reasons[0]?.[1] ?? "",
    tone: reasons[0]?.[2] ?? "grey",
    score: Math.round(score * 10) / 10,
    silentDays: silent,
    ageDays: age,
    overdue,
    owedCents: owed,
  };
}

export function toRow(claim: ClaimDb, u: Person, day: string): ClaimRow {
  const money$ = seesMoney(u);
  // Intake never sees payments. Rather than strip what is derived from them one item at
  // a time, everything for intake is worked out as if no money had ever moved.
  // That goes for free text about a decision or the diary, and for when the claim was last
  // touched: a payment with no note would otherwise show in it.
  const written = claim.last_note_at && claim.last_note_at.slice(0, 10) > claim.reported ? claim.last_note_at.slice(0, 10) : claim.reported;
  const c = money$
    ? claim
    : {
        ...claim, net_cents: 0, gross_cents: 0, waiting_cents: 0, returned: null,
        follow_up_note: null, decision_reason: null, closed_reason: claim.closed_reason?.startsWith("Same loss") ? claim.closed_reason : null,
        last_activity: written,
      };
  const a = assess(c, day);
  if (!money$) {
    if (a.act === "pay" || a.act === "wait" || a.act === "decide" || a.act === "close") {
      a.next = "With the adjuster";
      a.act = "none";
      a.tone = "grey";
      a.score = a.overdue ? 40 : 5;
    }
    if (a.act !== "assign" && a.act !== "start") a.why = a.overdue ? `No note or payment for ${a.silentDays} days` : "";
    a.owedCents = null;
  }
  const flags = [...new Set(claimFindings(c).map((f) => f.kind))];
  if (a.act === "assign" && u.role === "ADJUSTER") a.next = "Not handed out yet";
  return {
    ...a,
    id: c.id,
    status: c.status,
    policyId: c.policy_id,
    customerId: c.customer_id,
    customer: c.customer,
    town: c.town,
    product: c.product,
    office: c.office,
    adjusterId: c.adjuster_id,
    loss: c.loss,
    lossDate: c.loss_date,
    reported: c.reported,
    closed: c.closed,
    lastActivity: c.last_activity,
    estimateCents: c.estimate_cents,
    reserveCents: c.reserve_cents,
    paidCents: money$ ? c.net_cents : null,
    waitingCents: money$ ? c.waiting_cents : null,
    covered: isCovered(c),
    flags,
    duplicateOf: c.doubles[0]?.id ?? null,
    version: c.version,
    followUp: c.follow_up,
    followUpNote: c.follow_up_note,
    decision: c.decision,
    decisionReason: c.decision_reason,
    mine: c.adjuster_id === u.id,
  };
}

/** The shape the spec fixes for GET /api/claims/:id. */
export function apiClaim(c: ClaimDb, u: Person) {
  return {
    id: c.id,
    status: c.status,
    policyId: c.policy_id,
    lossDate: c.loss_date,
    adjusterId: c.adjuster_id,
    reserveCents: c.reserve_cents,
    paidCents: seesMoney(u) ? c.net_cents : null,
    covered: isCovered(c),
    version: c.version,
  };
}

// ---------------------------------------------------------------- the audit trail

export function record(
  ctx: Ctx,
  userId: string,
  claimId: string | null,
  field: string,
  from: unknown,
  to: unknown,
  detail: string | null = null,
) {
  const prev =
    (ctx.db.query("SELECT hash FROM history ORDER BY seq DESC LIMIT 1").get() as { hash: string } | null)?.hash ?? "";
  const at = ctx.now();
  detail = detail?.toWellFormed() ?? null;
  const f = JSON.stringify(from ?? null);
  const t = JSON.stringify(to ?? null);
  ctx.db
    .query("INSERT INTO history (at, user_id, claim_id, field, from_val, to_val, detail, prev_hash, hash) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(at, userId, claimId, field, f, t, detail, prev, hashEntry(prev, at, userId, claimId, field, f, t, detail));
}

export function hashEntry(
  prev: string, at: string, userId: string, claimId: string | null, field: string, from: string, to: string, detail: string | null,
): string {
  return new Bun.CryptoHasher("sha256").update(JSON.stringify([prev, at, userId, claimId, field, from, to, detail])).digest("hex");
}

export function historyRows(db: Database, where: string, params: unknown[]) {
  return (
    db
      .query(`SELECT seq, at, user_id AS userId, claim_id AS claimId, field, from_val, to_val, detail FROM history ${where}`)
      .all(...(params as any[])) as any[]
  ).map(({ from_val, to_val, ...r }) => ({ ...r, from: JSON.parse(from_val), to: JSON.parse(to_val) }));
}
