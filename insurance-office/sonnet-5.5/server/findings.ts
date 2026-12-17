/**
 * What is wrong with a claim right now. Worked out from the claim as it stands, so
 * that it covers claims opened or edited in the portal as well as what came across,
 * and disappears as soon as somebody puts it right.
 */
import type { Finding } from "../shared/types";
import { fmtDate, money } from "../shared/format";
import { fold } from "./text";
import type { ClaimDb } from "./domain";

export const covers = (c: Pick<ClaimDb, "loss" | "loss_date" | "covers" | "start" | "end">) =>
  c.start <= c.loss_date && (!c.end || c.loss_date <= c.end) && c.covers.split(" ").includes(c.loss);

/** A double that somebody has already closed as such is no longer a question. */
const settled = (c: ClaimDb) => !!c.closed_reason?.startsWith("Same loss");

export const lossKey = (c: ClaimDb) => `${c.person_key}|${c.loss_date}|${c.loss}`;

/** For every claim in `rows`, note the others that look like the same loss. */
export function markDoubles(rows: ClaimDb[]) {
  const groups = new Map<string, ClaimDb[]>();
  for (const c of rows) {
    c.doubles = [];
    c.twin = null;
    if (!settled(c)) (groups.get(lossKey(c)) ?? groups.set(lossKey(c), []).get(lossKey(c))!).push(c);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    // Once one of them has been closed as the double, the other one stands alone.
    if (rows.some((x) => settled(x) && lossKey(x) === lossKey(g[0]!))) continue;
    g.sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const c of g) {
      c.doubles = g.filter((o) => o !== c).map((o) => ({ id: o.id, sameStory: fold(o.story) === fold(c.story) }));
      c.twin = g.find((o) => o !== c && o.status !== "closed")?.id ?? null;
    }
  }
}

let serial = 1_000_000;

export function claimFindings(c: ClaimDb): Finding[] {
  const out: Finding[] = [];
  const add = (kind: string, message: string, amountCents: number | null = null, other: string | null = null) =>
    out.push({ id: serial++, kind, claimId: c.id, customerId: null, paymentId: null, message, amountCents, other });

  for (const d of c.doubles) {
    const [a, b] = c.id < d.id ? [c.id, d.id] : [d.id, c.id];
    add(
      "duplicate_claim",
      d.sameStory
        ? `${b} and ${a} are the same loss reported twice: same policy holder, same day, same words. Paying both would take the deductible off twice.`
        : `${b} and ${a} are for the same person, same day and same kind of loss. They may be one loss with one deductible.`,
      null,
      d.id,
    );
  }

  const inPeriod = c.start <= c.loss_date && (!c.end || c.loss_date <= c.end);
  const kind = c.covers.split(" ").includes(c.loss);
  if (!inPeriod) {
    const why = c.loss_date < c.start
      ? `the loss was on ${fmtDate(c.loss_date)}, before cover began on ${fmtDate(c.start)}`
      : `the loss was on ${fmtDate(c.loss_date)}, after cover ended on ${fmtDate(c.end)}`;
    add("outside_period", `Not covered: ${why}.`);
  }
  if (!kind) add("not_covered_kind", `Not covered: policy ${c.policy_id} does not cover ${c.loss_name.toLowerCase()}.`);
  if (!covers(c) && c.net_cents > 0) add("paid_outside_cover", `${money(c.net_cents)} was paid on a claim the policy does not cover.`, c.net_cents);
  if (!covers(c) && c.status !== "closed" && c.reserve_cents > 0) {
    add("reserve_uncovered", `${money(c.reserve_cents)} is set aside on a claim the policy does not cover.`, c.reserve_cents);
  }
  if (c.net_cents < 0) {
    add("recovered_over_paid", `${money(-c.net_cents, true)} more came back than was ever paid: the other side sent a round figure.`, -c.net_cents);
  }
  if (c.net_cents > c.limit_cents) {
    add("paid_over_limit", `Paid ${money(c.net_cents)}, which is ${money(c.net_cents - c.limit_cents)} over the policy limit of ${money(c.limit_cents)}.`, c.net_cents - c.limit_cents);
  }
  if (c.status === "closed" && c.reserve_cents !== 0) {
    add("closed_reserve", `Closed, but ${money(c.reserve_cents)} is still marked as set aside. It does not count in the totals.`, c.reserve_cents);
  }
  if (c.status !== "closed" && c.adjuster_left) {
    add("adjuster_left", `Still with ${c.adjuster_name}, who left on ${fmtDate(c.adjuster_left)}. Nobody is working it.`);
  }
  return out;
}
