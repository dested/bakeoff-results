/**
 * Every change anybody can make. The rules live here, so the single-claim API,
 * the bulk actions and the screens all get the same answer.
 */
import type { Person, Status } from "../shared/types";
import { money, fmtDate, daysBetween } from "../shared/format";
import { isMoneyNote } from "./importer";
import { digits, fold, tidyPhone } from "./text";
import {
  type Ctx, type ClaimDb, HttpError, rule, forbidden, notFound, notYours, today, claimDb, person, people,
  canWork, isCovered, whyNotCovered, apiClaim, record, forgetClaims,
} from "./domain";

const MAX_CENTS = 100_000_000_000;
const STATUSES: Status[] = ["new", "open", "decided", "closed"];

const isDate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
  new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

function cents(v: unknown, what: string, allowZero = false): number {
  if (typeof v === "number" && v > MAX_CENTS) throw rule(`${what} is far more than any policy pays. Check the figure.`);
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || (!allowZero && v === 0)) {
    throw rule(`${what} has to be ${allowZero ? "zero or more" : "more than zero"}, in whole cents.`);
  }
  return v;
}

function text(v: unknown, what: string, max = 4000): string {
  if (typeof v !== "string" || !v.trim()) throw rule(`${what} is missing.`);
  if (v.trim().length > max) throw rule(`${what} is too long.`);
  return v.trim().toWellFormed();
}

/** Only real strings are used as strings; anything else counts as not given. */
export const str = (v: unknown) => (typeof v === "string" ? v.toWellFormed() : "");

function load(ctx: Ctx, id: string): ClaimDb {
  const c = claimDb(ctx.db, id);
  if (!c) throw notFound(`There is no claim ${id}.`);
  return c;
}

const codes = (ctx: Ctx) =>
  JSON.parse((ctx.db.query("SELECT value FROM meta WHERE key='codes'").get() as { value: string }).value) as {
    losses: Record<string, string>;
  };

function inTx<T>(ctx: Ctx, fn: () => T): T {
  try {
    return ctx.db.transaction(fn).immediate();
  } catch (e) {
    forgetClaims(ctx.db);
    throw e;
  }
}

const touch = (ctx: Ctx, claimId: string) => ctx.db.query("UPDATE claims SET last_activity=? WHERE id=?").run(today(ctx), claimId);

// ---------------------------------------------------------------- the claim itself

export interface Patch {
  version?: unknown;
  reserveCents?: unknown;
  adjusterId?: unknown;
  status?: unknown;
  estimateCents?: unknown;
  loss?: unknown;
  lossDate?: unknown;
  place?: unknown;
  story?: unknown;
  closedReason?: unknown;
  followUp?: unknown;
  followUpNote?: unknown;
  decision?: unknown;
  decisionReason?: unknown;
}

const PATCH_KEYS = ["reserveCents", "adjusterId", "status", "estimateCents", "loss", "lossDate", "place", "story", "closedReason", "followUp", "followUpNote", "decision", "decisionReason"] as const;

export function patchClaim(ctx: Ctx, u: Person, id: string, body: Patch) {
  return inTx(ctx, () => {
    const c = load(ctx, id);
    const sent = PATCH_KEYS.filter((k) => body[k] !== undefined);

    if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
    if (u.role === "INTAKE") {
      // Somebody else handed it on while this person was looking: that is a conflict, not a refusal.
      const handOn = sent.length === 1 && sent[0] === "adjusterId" && c.status === "new" && (!c.adjuster_id || body.version !== c.version);
      if (!handOn) throw forbidden("Intake can hand a new claim to an adjuster. The rest is theirs.");
    } else {
      if (!canWork(u, c)) throw notYours(u, c, ctx.db);
      if (u.role === "ADJUSTER" && body.adjusterId !== undefined && body.adjusterId !== c.adjuster_id) {
        throw forbidden("Moving a claim to somebody else is for a supervisor.");
      }
    }

    if (typeof body.version !== "number") throw rule("Say which version of the claim you were looking at.");
    if (body.version === c.version && !sent.length) return apiClaim(c, u);
    if (body.version !== c.version) {
      const last = ctx.db
        .query("SELECT user_id AS userId, at FROM history WHERE claim_id=? AND field NOT IN ('note','payment') ORDER BY seq DESC LIMIT 1")
        .get(id) as { userId: string; at: string } | null;
      const who = person(ctx.db, last?.userId)?.name ?? "Somebody else";
      throw new HttpError(409, `${who} changed ${id} while you had it open. Look at the new figures and try again.`, {
        claim: apiClaim(c, u),
        changedBy: last?.userId ?? null,
      });
    }

    const next = {
      status: c.status as Status,
      adjuster_id: c.adjuster_id,
      reserve_cents: c.reserve_cents,
      estimate_cents: c.estimate_cents,
      loss: c.loss,
      loss_date: c.loss_date,
      place: c.place,
      story: c.story,
      closed: c.closed,
      closed_reason: c.closed_reason,
      follow_up: c.follow_up,
      follow_up_note: c.follow_up_note,
      decision: c.decision,
      decision_reason: c.decision_reason,
    };

    if (body.status !== undefined) {
      if (!STATUSES.includes(body.status as Status)) throw rule("Status is one of new, open, decided or closed.");
      next.status = body.status as Status;
    }
    if (body.reserveCents !== undefined) next.reserve_cents = cents(body.reserveCents, "The reserve", true);
    if (body.estimateCents !== undefined) {
      next.estimate_cents = body.estimateCents === null ? null : cents(body.estimateCents, "The estimate", true);
    }
    if (body.loss !== undefined) {
      if (!Object.hasOwn(codes(ctx).losses, str(body.loss))) throw rule("That isn't a kind of loss we know.");
      next.loss = body.loss as string;
    }
    if (body.lossDate !== undefined) {
      if (!isDate(body.lossDate)) throw rule("The date of loss has to be a real date, as YYYY-MM-DD.");
      if (body.lossDate > c.reported) throw rule(`The loss can't be after it was reported on ${fmtDate(c.reported)}.`);
      next.loss_date = body.lossDate;
    }
    if (body.place !== undefined) next.place = text(body.place, "The place", 300);
    if (body.story !== undefined) next.story = text(body.story, "What happened");
    if (body.adjusterId !== undefined) {
      const to = body.adjusterId;
      if (to !== null && typeof to !== "string") throw rule("Pick an adjuster.");
      if (to !== c.adjuster_id && to !== null) {
        const target = person(ctx.db, to);
        if (!target || target.role !== "ADJUSTER") throw rule("Claims can only be given to an adjuster.");
        if (target.left) throw rule(`${target.name} left on ${fmtDate(target.left)} and can't take claims.`);
        if (target.team !== c.office) throw rule(`${c.id} is a ${c.office} claim. ${target.name} works for ${target.team}.`);
      }
      next.adjuster_id = to as string | null;
    }

    if (body.followUp !== undefined) {
      if (body.followUp !== null) {
        if (!isDate(body.followUp) || body.followUp < today(ctx)) throw rule("Pick today or a later day to look at it again.");
      }
      if (body.followUp !== null && c.status === "closed" && next.status === "closed") throw rule(`${c.id} is closed. Reopen it to put it in the diary.`);
      next.follow_up = body.followUp as string | null;
      next.follow_up_note = body.followUp === null ? null : str(body.followUpNote).trim().slice(0, 140).toWellFormed() || null;
    }

    // Which way it went belongs to the claim, not to a note: a refusal stops the money.
    if (body.decision !== undefined) {
      if (body.decision !== null && body.decision !== "pay" && body.decision !== "deny") throw rule("A decision is either pay or deny.");
      if (body.decision !== null && next.status !== "decided" && next.status !== "closed") throw rule("Mark the claim decided along with the decision.");
      next.decision = body.decision as "pay" | "deny" | null;
      next.decision_reason = body.decision === null ? null : str(body.decisionReason).trim().slice(0, 300).toWellFormed() || null;
      if (next.decision === "deny") {
        if (!next.decision_reason) throw rule("Say why we are not paying.");
        if (c.waiting_cents > 0) throw rule(`Stop the ${money(c.waiting_cents)} that is waiting for a signature first.`);
      }
      if (next.decision === "pay" && !isCovered({ ...c, loss: next.loss, loss_date: next.loss_date })) {
        throw rule("The policy does not cover this, so it can't be decided as one we pay.");
      }
      if (c.decision === "deny" && next.decision !== "deny") throw rule(`It was decided not to pay ${c.id}. Put it back to open to change that.`);
    } else if (next.status !== c.status && (next.status === "open" || next.status === "new")) {
      // back to being worked on: the decision is no longer made
      next.decision = null;
      next.decision_reason = null;
    }

    const closing = next.status === "closed" && c.status !== "closed";
    if (next.status !== c.status) {
      if (next.status === "new") throw rule("A claim that has been started can't go back to new.");
      if (closing && c.waiting_cents > 0) {
        throw rule(`${c.id} can't close: a payment of ${money(c.waiting_cents)} is still waiting for a second signature.`);
      }
      if (next.status !== "closed" && !next.adjuster_id) throw rule("Hand the claim to an adjuster first.");
    }
    if (next.adjuster_id === null && c.adjuster_id && next.status !== "new" && next.status !== "closed") {
      throw rule("A claim that is being worked on needs an adjuster.");
    }
    if (next.status === "closed") {
      if (closing) {
        if (body.reserveCents !== undefined && next.reserve_cents !== 0) throw rule("A closed claim has nothing set aside.");
        next.reserve_cents = 0;
        next.closed = today(ctx);
        next.closed_reason = str(body.closedReason).trim().slice(0, 300).toWellFormed() || null;
      } else if (next.reserve_cents !== 0 && next.reserve_cents !== c.reserve_cents) {
        throw rule("Reopen the claim before setting money aside on it.");
      }
    } else {
      if (c.status === "closed" && body.reserveCents === undefined && next.reserve_cents === 0) {
        next.reserve_cents = releasedOnClosing(ctx, id);
      }
      next.closed = null;
      next.closed_reason = null;
    }
    // a finished claim has nothing to come back to
    if (next.status === "closed") {
      next.follow_up = null;
      next.follow_up_note = null;
    }

    ctx.db
      .query(
        `UPDATE claims SET status=?, adjuster_id=?, reserve_cents=?, estimate_cents=?, loss=?, loss_date=?, place=?, story=?,
         closed=?, closed_reason=?, follow_up=?, follow_up_note=?, decision=?, decision_reason=?, version=version+1 WHERE id=?`,
      )
      .run(
        next.status, next.adjuster_id, next.reserve_cents, next.estimate_cents, next.loss, next.loss_date, next.place,
        next.story, next.closed, next.closed_reason, next.follow_up, next.follow_up_note, next.decision, next.decision_reason, id,
      );

    const log = (field: string, a: unknown, b: unknown, detail: string | null = null) => {
      if (a !== b) record(ctx, u.id, id, field, a, b, detail);
    };
    log("status", c.status, next.status, next.closed_reason);
    log("adjusterId", c.adjuster_id, next.adjuster_id);
    log("reserveCents", c.reserve_cents, next.reserve_cents, closing && c.reserve_cents !== 0 ? "Released on closing" : null);
    log("estimateCents", c.estimate_cents, next.estimate_cents);
    log("loss", c.loss, next.loss);
    log("lossDate", c.loss_date, next.loss_date);
    log("place", c.place, next.place);
    log("story", c.story, next.story);
    // these two carry words with them: a change to the words alone is a change too
    if (c.follow_up !== next.follow_up || c.follow_up_note !== next.follow_up_note) {
      record(ctx, u.id, id, "followUp", c.follow_up, next.follow_up, next.follow_up_note);
    }
    if (c.decision !== next.decision || c.decision_reason !== next.decision_reason) {
      record(ctx, u.id, id, "decision", c.decision, next.decision, next.decision_reason);
    }

    return apiClaim(load(ctx, id), u);
  });
}

/** What closing this claim here released from the reserve, if it was closed here. */
function releasedOnClosing(ctx: Ctx, claimId: string): number {
  const row = ctx.db
    .query("SELECT from_val FROM history WHERE claim_id=? AND field='reserveCents' AND detail='Released on closing' ORDER BY seq DESC LIMIT 1")
    .get(claimId) as { from_val: string } | null;
  return row ? (JSON.parse(row.from_val) as number) : 0;
}

// ---------------------------------------------------------------- money

interface PaymentDb {
  id: string;
  claim_id: string;
  amount_cents: number;
  payee: string;
  status: "issued" | "held" | "void";
  entered_by: string;
  release_reserve: number;
}

const apiStatus = (s: PaymentDb["status"]) => (s === "issued" ? "paid" : s === "held" ? "waiting" : "stopped");

function nextPaymentId(ctx: Ctx): string {
  const row = ctx.db.query("SELECT value FROM meta WHERE key='next_payment'").get() as { value: string };
  ctx.db.query("UPDATE meta SET value=? WHERE key='next_payment'").run(String(Number(row.value) + 1));
  return `P${row.value}`;
}

function payer(ctx: Ctx, u: Person, claimId: string): ClaimDb {
  if (u.role === "INTAKE") throw forbidden("Intake doesn't handle payments.");
  if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
  const c = load(ctx, claimId);
  if (!canWork(u, c)) throw notYours(u, c, ctx.db);
  return c;
}

function keyed(ctx: Ctx, key: unknown, claimId: string, direction: 1 | -1) {
  if (typeof key !== "string" || !key.trim() || key.length > 200) throw rule("A payment needs a key, so it can't be sent twice.");
  const existing = ctx.db.query("SELECT * FROM payments WHERE key=?").get(key) as PaymentDb | null;
  if (!existing) return null;
  if (existing.claim_id !== claimId) throw rule("That key was already used for a payment on another claim.");
  if (Math.sign(existing.amount_cents) !== direction) throw rule("That key was already used for money going the other way.");
  if (existing.status === "void") throw rule(`${existing.id} was stopped. Enter it again as a new payment.`);
  return { id: existing.id, status: apiStatus(existing.status) };
}

/** Takes money off the reserve as it goes out, when whoever entered it asked for that. */
function releaseReserve(ctx: Ctx, userId: string, claimId: string, amount: number) {
  const { reserve_cents } = ctx.db.query("SELECT reserve_cents FROM claims WHERE id=?").get(claimId) as { reserve_cents: number };
  const to = Math.max(0, reserve_cents - amount);
  if (to === reserve_cents) return;
  ctx.db.query("UPDATE claims SET reserve_cents=?, version=version+1 WHERE id=?").run(to, claimId);
  record(ctx, userId, claimId, "reserveCents", reserve_cents, to, "Taken off as the money went out");
}

/** Why a supervisor sent back this person's last payment on the claim, if nothing has been signed since. */
export function sentBack(db: Ctx["db"], claimId: string, userId: string): string | null {
  const row = db
    .query(
      "SELECT stop_reason AS reason FROM payments WHERE claim_id=? AND entered_by=? AND veto=1 ORDER BY rowid DESC LIMIT 1",
    )
    .get(claimId, userId) as { reason: string } | null;
  return row?.reason ?? null;
}

export function addPayment(
  ctx: Ctx, u: Person, claimId: string,
  body: { amountCents?: unknown; payee?: unknown; key?: unknown; releaseReserve?: unknown; seenCents?: unknown },
) {
  return inTx(ctx, () => {
    const c = payer(ctx, u, claimId);
    const replay = keyed(ctx, body.key, claimId, 1);
    if (replay) return replay;

    const amount = cents(body.amountCents, "The amount");
    const payee = text(body.payee, "Who it goes to", 120);
    // The screens say what had gone out when the form was opened, so two people can't both pay the same balance.
    if (typeof body.seenCents === "number" && body.seenCents !== c.net_cents + c.waiting_cents) {
      throw new HttpError(
        409,
        `Money moved on ${c.id} while you were typing: ${money(c.net_cents + c.waiting_cents, true)} is now paid or waiting. Look, then send again if yours is still right.`,
        { seenCents: c.net_cents + c.waiting_cents },
      );
    }
    if (c.status === "closed") throw rule(`${c.id} is closed. Reopen it before paying anything.`);
    if (!c.adjuster_id) throw rule(`Nobody has ${c.id} yet. Hand it to an adjuster before paying anything.`);
    if (c.decision === "deny") throw rule(`It was decided not to pay ${c.id}. Put it back to open to change that.`);
    if (!isCovered(c)) throw rule(`Not covered: ${whyNotCovered(c)}. Nothing can be paid on it.`);
    const room = c.limit_cents - c.net_cents - c.waiting_cents;
    if (amount > room) {
      throw rule(
        `That would pass the policy limit of ${money(c.limit_cents)}. ${money(c.net_cents)} has been paid` +
          (c.waiting_cents ? ` and ${money(c.waiting_cents)} is waiting` : "") +
          `, so ${money(Math.max(0, room), true)} is the most that can still go out.`,
      );
    }
    // Once a supervisor has sent a payment back, the same person can't get money out on that
    // claim in smaller pieces: it takes a signature until one has been given.
    const status = amount <= (u.limitCents ?? 0) && !sentBack(ctx.db, claimId, u.id) ? "issued" : "held";
    const id = nextPaymentId(ctx);
    const release = body.releaseReserve === true ? 1 : 0;
    ctx.db
      .query(
        `INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, key, release_reserve, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(id, claimId, today(ctx), payee, amount, status, u.id, body.key as string, release, ctx.now());
    touch(ctx, claimId);
    record(ctx, u.id, claimId, "payment", null, apiStatus(status), `${id} · ${money(amount, true)} to ${payee}`);
    if (status === "issued" && release) releaseReserve(ctx, u.id, claimId, amount);
    return { id, status: apiStatus(status) };
  });
}

export function addRecovery(ctx: Ctx, u: Person, claimId: string, body: { amountCents?: unknown; payee?: unknown; key?: unknown }) {
  return inTx(ctx, () => {
    const c = payer(ctx, u, claimId);
    const replay = keyed(ctx, body.key, claimId, -1);
    if (replay) return replay;
    const amount = cents(body.amountCents, "The amount");
    const from = text(body.payee, "Who it came from", 120);
    if (amount > c.net_cents) throw rule(`Only ${money(c.net_cents, true)} has been paid on ${c.id}; more than that can't come back.`);
    const id = nextPaymentId(ctx);
    ctx.db
      .query(
        `INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, key, created_at)
         VALUES (?,?,?,?,?,'issued',?,?,?)`,
      )
      .run(id, claimId, today(ctx), from, -amount, u.id, body.key as string, ctx.now());
    touch(ctx, claimId);
    record(ctx, u.id, claimId, "recovery", null, amount, `${id} · ${money(amount, true)} from ${from}`);
    return { id, status: "paid" };
  });
}

function payment(ctx: Ctx, id: string) {
  const p = ctx.db.query("SELECT * FROM payments WHERE id=?").get(id) as PaymentDb | null;
  if (!p) throw notFound(`There is no payment ${id}.`);
  const c = claimDb(ctx.db, p.claim_id);
  if (!c) throw rule(`${id} is on a claim that doesn't exist.`);
  return { p, c };
}

/** Supervisors who could put the second signature on this. */
export function signers(ctx: Ctx, amount: number, office: string, enteredBy: string): Person[] {
  const able = people(ctx.db).filter(
    (s) => s.role === "SUPERVISOR" && !s.left && s.id !== enteredBy && (s.limitCents ?? 0) >= amount,
  );
  const own = able.filter((s) => s.team === office);
  // Another office's supervisor only steps in when nobody in this one can sign that much.
  return own.length ? own : able;
}

/** A supervisor from another office, asked to sign because nobody there can sign that much. */
export function signsFor(ctx: Ctx, u: Person, claimId: string, office: string): boolean {
  if (u.role !== "SUPERVISOR" || office === u.team) return false;
  const held = ctx.db.query("SELECT amount_cents, entered_by FROM payments WHERE claim_id=? AND status='held'").all(claimId) as
    { amount_cents: number; entered_by: string }[];
  return held.some((p) => signers(ctx, p.amount_cents, office, p.entered_by).some((x) => x.id === u.id));
}

export function approvePayment(ctx: Ctx, u: Person, id: string, body: { releaseReserve?: unknown } = {}) {
  return inTx(ctx, () => {
    if (u.role !== "SUPERVISOR") {
      throw forbidden(u.role === "AUDITOR" ? "Auditors can read everything and change nothing." : "Only a supervisor can put a second signature on a payment.");
    }
    const { p, c } = payment(ctx, id);
    if (p.entered_by === u.id) throw rule("You entered this payment. Somebody else has to sign it.");
    const allowed = signers(ctx, p.amount_cents, c.office, p.entered_by);
    if (c.office !== u.team && !allowed.some((s) => s.id === u.id)) throw forbidden(`${c.id} belongs to ${c.office}, not your team.`);
    if (p.status === "issued") throw rule(`${id} has already been paid.`);
    if (p.status === "void") throw rule(`${id} was stopped and can't be signed.`);
    if (p.amount_cents > (u.limitCents ?? 0)) {
      throw rule(`${money(p.amount_cents, true)} is over your own limit of ${money(u.limitCents)}.`);
    }
    if (c.status === "closed") throw rule(`${c.id} is closed.`);
    if (c.decision === "deny") throw rule(`It was decided not to pay ${c.id}.`);
    if (!isCovered(c)) throw rule(`Not covered: ${whyNotCovered(c)}.`);
    if (c.net_cents + p.amount_cents > c.limit_cents) {
      throw rule(`Signing this would pass the policy limit of ${money(c.limit_cents)}: ${money(c.net_cents)} has already been paid.`);
    }
    ctx.db.query("UPDATE payments SET status='issued', signed_by=?, signed_at=? WHERE id=?").run(u.id, ctx.now(), id);
    ctx.db.query("UPDATE payments SET veto=0 WHERE claim_id=?").run(c.id);
    record(ctx, u.id, c.id, "payment", "waiting", "paid", `${id} · ${money(p.amount_cents, true)} to ${p.payee}`);
    const takeOff = typeof body.releaseReserve === "boolean" ? body.releaseReserve : !!p.release_reserve;
    if (takeOff) releaseReserve(ctx, u.id, c.id, p.amount_cents);
    return { id, status: "paid" };
  });
}

export function stopPayment(ctx: Ctx, u: Person, id: string, body: { reason?: unknown }) {
  return inTx(ctx, () => {
    if (u.role === "INTAKE") throw forbidden("Intake doesn't handle payments.");
    if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
    const { p, c } = payment(ctx, id);
    if (!canWork(u, c) && !(p.status === "held" && signsFor(ctx, u, c.id, c.office))) throw notYours(u, c, ctx.db);
    const own = p.entered_by === u.id;
    if (!own && u.role !== "SUPERVISOR") throw forbidden("Only a supervisor can send back somebody else's payment.");
    if (p.status !== "held") throw rule("Only a payment that is still waiting can be stopped.");
    const reason = own ? str(body.reason).trim().slice(0, 300).toWellFormed() : text(body.reason, "The reason for sending it back", 300);
    // A payment sent back by somebody else stands as a veto until a signature is given on the claim.
    ctx.db.query("UPDATE payments SET status='void', stop_reason=?, veto=? WHERE id=?").run(own ? null : reason, own ? 0 : 1, id);
    record(ctx, u.id, c.id, "payment", "waiting", "stopped", `${id} · ${money(p.amount_cents, true)} to ${p.payee}${reason ? ` — ${reason}` : ""}`);
    return { id, status: "stopped" };
  });
}

// ---------------------------------------------------------------- notes and new claims

export function addNote(ctx: Ctx, u: Person, claimId: string, body: { text?: unknown }) {
  return inTx(ctx, () => {
    if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
    const c = load(ctx, claimId);
    // Intake writes down what comes in on any claim; everybody else writes on the claims they work.
    if (u.role !== "INTAKE" && !canWork(u, c)) throw notYours(u, c, ctx.db);
    const note = text(body.text, "The note");
    const money$ = u.role !== "INTAKE" && (isMoneyNote(note) || /\$\s?\d|\bdollars?\b/i.test(note)) ? 1 : 0;
    const r = ctx.db.query("INSERT INTO notes (claim_id, at, by_id, text, money) VALUES (?,?,?,?,?)").run(claimId, ctx.now(), u.id, note, money$);
    touch(ctx, claimId);
    record(ctx, u.id, claimId, "note", null, note, money$ ? "money" : null);
    return { id: Number(r.lastInsertRowid) };
  });
}

export function createClaim(
  ctx: Ctx, u: Person,
  body: { policyId?: unknown; loss?: unknown; lossDate?: unknown; place?: unknown; story?: unknown; adjusterId?: unknown },
) {
  return inTx(ctx, () => {
    if (u.role !== "INTAKE" && u.role !== "SUPERVISOR") throw forbidden("Claims are opened by intake.");
    const policy = ctx.db.query("SELECT id, office FROM policies WHERE id=?").get(str(body.policyId)) as
      | { id: string; office: string }
      | null;
    if (!policy) throw rule("Pick the policy the claim is on.");
    if (u.role === "SUPERVISOR" && policy.office !== u.team) throw forbidden(`${policy.id} belongs to ${policy.office}.`);
    if (!Object.hasOwn(codes(ctx).losses, str(body.loss))) throw rule("Say what kind of loss it is.");
    if (!isDate(body.lossDate)) throw rule("Say when it happened.");
    if (body.lossDate > today(ctx)) throw rule("The date of loss can't be in the future.");
    if (daysBetween(body.lossDate, today(ctx)) > 3660) throw rule("That is more than ten years ago. Check the date.");
    const place = text(body.place, "Where it happened", 300);
    const story = text(body.story, "What happened");
    let adjuster: string | null = null;
    if (body.adjusterId) {
      const t = person(ctx.db, str(body.adjusterId));
      if (!t || t.role !== "ADJUSTER" || t.left || t.team !== policy.office) throw rule(`Pick an adjuster from ${policy.office}.`);
      adjuster = t.id;
    }
    const yy = today(ctx).slice(2, 4);
    const top = ctx.db.query("SELECT MAX(CAST(substr(id,4) AS INTEGER)) AS n FROM claims WHERE id LIKE ?").get(`${yy}-%`) as { n: number | null };
    const id = `${yy}-${String((top.n ?? 0) + 1).padStart(4, "0")}`;
    ctx.db
      .query(
        `INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, place, story, reserve_cents, last_activity)
         VALUES (?,?,?,'new',?,?,?,?,?,?,0,?)`,
      )
      .run(id, policy.id, policy.office, adjuster, body.loss as string, body.lossDate, today(ctx), place, story, today(ctx));
    record(ctx, u.id, id, "status", null, "new", "Claim opened");
    if (adjuster) record(ctx, u.id, id, "adjusterId", null, adjuster);
    return apiClaim(load(ctx, id), u);
  });
}

// ---------------------------------------------------------------- customers

const CONTACT = ["name", "phone", "email", "address", "town"] as const;
type Contact = Partial<Record<(typeof CONTACT)[number], unknown>>;

/** Correct a name or how to reach somebody. `was` is what the person was looking at when they started. */
export function updateCustomer(ctx: Ctx, u: Person, id: string, body: Contact & { was?: Contact }) {
  return inTx(ctx, () => {
    if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
    const c = ctx.db.query("SELECT * FROM customers WHERE id=?").get(id) as Record<string, any> | null;
    if (!c) throw notFound(`There is no customer ${id}.`);
    if (u.role !== "INTAKE") {
      // an adjuster corrects the people whose claims they hold; a supervisor, their office's customers
      const theirs = ctx.db
        .query(
          u.role === "ADJUSTER"
            ? `SELECT 1 FROM claims k JOIN policies p ON p.id=k.policy_id JOIN customers d ON d.id=p.customer_id WHERE d.person_key=? AND k.adjuster_id=? LIMIT 1`
            : `SELECT 1 FROM policies p JOIN customers d ON d.id=p.customer_id WHERE d.person_key=? AND p.office=? LIMIT 1`,
        )
        .get(c.person_key, u.role === "ADJUSTER" ? u.id : u.team);
      if (!theirs) throw forbidden("Corrections are for intake, or for whoever looks after this customer.");
    }
    const next: Record<string, string | null> = {};
    for (const k of CONTACT) {
      if (body[k] === undefined) continue;
      if (body[k] !== null && typeof body[k] !== "string") throw rule(`The ${k} has to be text.`);
      let v: string | null = str(body[k]).trim();
      if (v.length > 120) throw rule(`The ${k} is too long.`);
      if (k === "email") {
        if (v && !/^[^\s@]+@[^\s@]+$/.test(v)) throw rule("That doesn't look like an e-mail address.");
        v = v || null;
      } else if (!v) throw rule(`The ${k} can't be empty.`);
      else if (k === "name" && !/\p{L}{2}/u.test(v)) throw rule("That doesn't look like a name.");
      if (k === "phone") {
        const d = digits(v!);
        if (d.length < 7 || d.length > 11) throw rule("A phone number needs 7 to 11 digits.");
        v = tidyPhone(v!);
      }
      if (v === c[k]) continue;
      if (body.was && body.was[k] !== undefined && (body.was[k] || null) !== (c[k] || null)) {
        throw new HttpError(409, `Somebody else changed this customer's ${k} while you had it open. Look again.`);
      }
      next[k] = v;
    }
    const changed = Object.keys(next);
    if (!changed.length) return { id };
    const after = { ...c, ...next };
    ctx.db
      .query("UPDATE customers SET name=?, phone=?, phone_digits=?, email=?, address=?, town=?, fold=? WHERE id=?")
      .run(
        after.name, after.phone, digits(after.phone), after.email, after.address, after.town,
        fold(`${after.name} ${after.name_raw} ${after.address} ${after.town} ${after.email ?? ""}`), id,
      );
    ctx.db.query("INSERT INTO meta (key, value) VALUES ('book_version','1') ON CONFLICT(key) DO UPDATE SET value=value+1").run();
    for (const k of changed) record(ctx, u.id, null, k, c[k], next[k], `Customer ${id}`);
    return { id };
  });
}

// ---------------------------------------------------------------- taking back a bulk change

export interface Before {
  id: string;
  status: Status;
  adjuster_id: string | null;
  reserve_cents: number;
  closed: string | null;
  closed_reason: string | null;
  version: number;
  /** The last thing in the claim's history once the change was made. */
  mark?: number;
  follow_up: string | null;
  follow_up_note: string | null;
  decision: string | null;
  decision_reason: string | null;
}

export function remember(ctx: Ctx, id: string): Before | null {
  return ctx.db.query("SELECT id, status, adjuster_id, reserve_cents, closed, closed_reason, follow_up, follow_up_note, decision, decision_reason, version FROM claims WHERE id=?").get(id) as Before | null;
}

export const lastEntry = (ctx: Ctx, claimId: string) =>
  (ctx.db.query("SELECT COALESCE(MAX(seq),0) AS n FROM history WHERE claim_id=?").get(claimId) as { n: number }).n;

/** Put claims back as they were before a bulk change, unless somebody has touched one since. */
export function undo(ctx: Ctx, u: Person, items: Before[]) {
  const done: string[] = [];
  const refused: { id: string; error: string }[] = [];
  for (const was of items) {
    inTx(ctx, () => {
      const c = load(ctx, was.id);
      // one change was made to it, so it should be one version on, with nothing since:
      // a payment or a note doesn't move the version but does show in the history
      if (c.version !== was.version + 1 || lastEntry(ctx, was.id) !== was.mark) {
        return void refused.push({ id: was.id, error: `Something has happened on ${was.id} since.` });
      }
      if (!canWork(u, c) && u.role !== "INTAKE") return void refused.push({ id: was.id, error: notYours(u, c, ctx.db).message });
      // Undo is bound by the same rule as any other close.
      if (was.status === "closed" && c.waiting_cents > 0) {
        return void refused.push({ id: was.id, error: `${was.id} has a payment waiting now, so it can't be closed again.` });
      }
      ctx.db
        .query("UPDATE claims SET status=?, adjuster_id=?, reserve_cents=?, closed=?, closed_reason=?, follow_up=?, follow_up_note=?, decision=?, decision_reason=?, version=version+1 WHERE id=?")
        .run(was.status, was.adjuster_id, was.reserve_cents, was.closed, was.closed_reason, was.follow_up, was.follow_up_note, was.decision, was.decision_reason, was.id);
      const log = (field: string, a: unknown, b: unknown) => {
        if (a !== b) record(ctx, u.id, was.id, field, a, b, "Undone");
      };
      log("status", c.status, was.status);
      log("adjusterId", c.adjuster_id, was.adjuster_id);
      log("reserveCents", c.reserve_cents, was.reserve_cents);
      log("followUp", c.follow_up, was.follow_up);
      log("decision", c.decision, was.decision);
      done.push(was.id);
    });
  }
  return { done, refused };
}

// ---------------------------------------------------------------- photos, estimates, letters

export const MAX_FILE = 10 * 1024 * 1024;

/** What the first bytes say it is. The browser's word for it is not taken. */
function kindOf(b: Uint8Array): string | null {
  const starts = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  // plain text: nothing a text file wouldn't hold
  if (!b.some((c) => c < 9 || (c > 13 && c < 32))) return "text/plain";
  return null;
}

export interface FileRow {
  id: number;
  claimId: string;
  name: string;
  type: string;
  size: number;
  addedBy: string;
  addedAt: string;
  removedAt: string | null;
}

/** Intake sees what intake put there: an invoice says what was paid. */
export function filesFor(ctx: Ctx, u: Person, claimId: string): FileRow[] {
  const rows = ctx.db
    .query(
      `SELECT f.id, f.claim_id AS claimId, f.name, f.type, f.size, f.added_by AS addedBy, f.added_at AS addedAt, f.removed_at AS removedAt, p.role
       FROM files f JOIN people p ON p.id=f.added_by WHERE f.claim_id=?1 AND (f.removed_at IS NULL OR ?2) ORDER BY f.id DESC`,
    )
    .all(claimId, u.role === "AUDITOR" ? 1 : 0) as (FileRow & { role: string })[];
  return rows.filter((r) => u.role !== "INTAKE" || r.role === "INTAKE").map(({ role, ...r }) => r);
}

function mayFile(ctx: Ctx, u: Person, claimId: string) {
  if (u.role === "AUDITOR") throw forbidden("Auditors can read everything and change nothing.");
  const c = load(ctx, claimId);
  if (u.role !== "INTAKE" && !canWork(u, c)) throw notYours(u, c, ctx.db);
  return c;
}

export function addFile(ctx: Ctx, u: Person, claimId: string, name: string, data: Uint8Array) {
  return inTx(ctx, () => {
    mayFile(ctx, u, claimId);
    const clean = str(name).replace(/[\x00-\x1f\x7f/\\]+/g, " ").trim().slice(0, 120).toWellFormed();
    if (!clean) throw rule("The file needs a name.");
    if (!data.length) throw rule("That file is empty.");
    if (data.length > MAX_FILE) throw rule("Files can be up to 10 MB.");
    const type = kindOf(data);
    if (!type) throw rule("Photos, PDFs and plain text can be attached. That is something else.");
    const r = ctx.db
      .query("INSERT INTO files (claim_id, name, type, size, data, added_by, added_at) VALUES (?,?,?,?,?,?,?)")
      .run(claimId, clean, type, data.length, data, u.id, ctx.now());
    record(ctx, u.id, claimId, "file", null, clean, u.role === "INTAKE" ? null : "money");
    return { id: Number(r.lastInsertRowid) };
  });
}

/** Taken off the claim, not destroyed: the history says who did it and the bytes stay. */
export function removeFile(ctx: Ctx, u: Person, id: number) {
  return inTx(ctx, () => {
    const f = ctx.db.query("SELECT claim_id, name, added_by, removed_at FROM files WHERE id=?").get(id) as
      | { claim_id: string; name: string; added_by: string; removed_at: string | null }
      | null;
    if (!f || f.removed_at) throw notFound("There is no such file.");
    mayFile(ctx, u, f.claim_id);
    if (f.added_by !== u.id && u.role !== "SUPERVISOR") throw forbidden("Whoever attached it, or a supervisor, can take it off.");
    ctx.db.query("UPDATE files SET removed_at=? WHERE id=?").run(ctx.now(), id);
    record(ctx, u.id, f.claim_id, "file", f.name, null, person(ctx.db, f.added_by)?.role === "INTAKE" ? null : "money");
    return { id };
  });
}
