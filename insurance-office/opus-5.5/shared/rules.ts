import type { Claim, Payment, Person, Policy, Step, Note } from './types.ts';
import { addDays, ago, days, daysBetween, sayDate } from './dates.ts';
import { usdShort } from './money.ts';

/** A claim is overdue when nothing has happened on it for more than this many days. */
export const OVERDUE_DAYS = 30;

export const PRODUCTS: Record<string, string> = { HOME: 'Home', CAR: 'Car', BOAT: 'Boat' };
/** Short names for lists; the full wording from codes.json is what people see on the claim itself. */
export const LOSS_SHORT: Record<string, string> = {
  FIR: 'Fire', STM: 'Wind and storm', WTR: 'Water inside', FRZ: 'Frozen pipes', FLD: 'Water outside', THF: 'Theft',
  LIA: 'Harm to others', COL: 'Collision', GLS: 'Glass', ANM: 'Animals', WTH: 'Hail and weather', SNK: 'Sinking', ICE: 'Ice and lay-up',
};

export interface Cover { covered: boolean; active: boolean; kind: boolean; why: string }

/** Covered means both: the loss happened while the policy counted (first and last day included), and the policy pays for that kind. */
export function coverage(policy: Pick<Policy, 'start' | 'end' | 'covers' | 'endedBecause'>, loss: string, lossDate: string): Cover {
  const before = lossDate < policy.start;
  const after = policy.end != null && lossDate > policy.end;
  const kind = policy.covers.includes(loss);
  const why: string[] = [];
  if (before) why.push(`the policy started on ${sayDate(policy.start)}, ${days(daysBetween(lossDate, policy.start))} after the loss`);
  if (after) why.push(`the policy ended on ${sayDate(policy.end)}, ${days(daysBetween(policy.end!, lossDate))} before the loss`);
  if (!kind) why.push(`the policy does not cover ${(LOSS_SHORT[loss] ?? loss).toLowerCase()}`);
  return { covered: !before && !after && kind, active: !before && !after, kind, why: why.join(', and ') };
}

export interface MoneyState {
  /** everything that went out */ outCents: number;
  /** everything that came back */ backCents: number;
  /** out less back */ paidCents: number;
  waitingCents: number;
  /** estimate less the deductible, never more than the policy limit; null without an estimate */ owedCents: number | null;
  /** still to go out, after what went out and what waits */ leftCents: number | null;
  /** what the policy limit still allows, counting what waits */ roomCents: number;
}
export function moneyOf(claim: Pick<Claim, 'estimateCents'>, policy: Pick<Policy, 'limitCents' | 'deductibleCents'>, payments: Payment[]): MoneyState {
  let out = 0, back = 0, waiting = 0;
  for (const p of payments) {
    if (p.status === 'waiting') waiting += p.amountCents;
    else if (p.status === 'paid') p.amountCents < 0 ? (back -= p.amountCents) : (out += p.amountCents);
  }
  const owed = claim.estimateCents == null ? null : Math.min(Math.max(0, claim.estimateCents - policy.deductibleCents), policy.limitCents);
  return {
    outCents: out, backCents: back, paidCents: out - back, waitingCents: waiting, owedCents: owed,
    leftCents: owed == null ? null : Math.max(0, owed - out - waiting),
    roomCents: policy.limitCents - (out - back) - waiting,
  };
}

/** What a note says about what comes next. Only the last note on a claim is read this way. */
export function readPromise(text: string, on: string): { kind: 'promise' | 'diary'; due: string; why: string } | null {
  const t = text.toLowerCase();
  const wd = new Date(Date.UTC(+on.slice(0, 4), +on.slice(5, 7) - 1, +on.slice(8, 10))).getUTCDay();
  const friday = (strict: boolean) => addDays(on, ((5 - wd + 7) % 7) || (strict ? 7 : 0));
  // Whole sentences as people here write them, not words that can stand in any sentence.
  if (/\bexpect a call within two days\b/.test(t)) return { kind: 'promise', due: addDays(on, 2), why: 'The customer was told to expect a call within two days' };
  if (/\bi['’]d have something (for \w+ )?by the end of the week\b/.test(t)) return { kind: 'promise', due: friday(false), why: 'The customer was promised something by the end of the week' };
  if (/will look again friday/.test(t)) return { kind: 'diary', due: friday(true), why: 'In the diary to look at again' };
  if (/in the diary for next week/.test(t)) return { kind: 'diary', due: addDays(on, 7), why: 'In the diary to look at again' };
  if (/will try again tomorrow/.test(t)) return { kind: 'diary', due: addDays(on, 1), why: 'The customer was not reached; to be tried again the next day' };
  if (/\bpromised for friday\b|["“]this week\.["”]/.test(t)) return { kind: 'diary', due: friday(true), why: 'The shop promised its answer by then' };
  return null;
}
export const customerAsked = (text: string): boolean => /called to ask|asking where it stands|is asking\b|wants to know where/i.test(text);

/** The one thing that should happen next on a claim, why, and by when. Everything that ranks work uses this. */
export function nextStep(a: {
  claim: Claim; policy: Policy; cover: Cover; money: MoneyState; today: string; last: string;
  adjuster: Person | null; payments: Payment[]; lastNote: Note | null; worked: boolean; tried: string | null; signer: string;
}): Step {
  const { claim: c, cover, money: m, today, last, adjuster } = a;
  const step = (code: Step['code'], who: Step['who'], base: number, due: string, label: string, why: string): Step => {
    let dueBy = due, reason = why;
    const asked = a.lastNote && customerAsked(a.lastNote.text), waits = c.asked != null;
    // Somebody took a call from this customer and nobody has answered. That goes before everything that has merely been quiet.
    if (waits) { dueBy = c.asked!; reason = `The customer is waiting for an answer since ${c.asked === today ? 'today' : sayDate(c.asked, today)}. ${why}`; }
    else if (who === 'adjuster' && c.followUp && !c.refused && code !== 'call' && code !== 'notcovered') {
      dueBy = c.followUp;
      if (c.followUp <= today) reason = `${c.followWhy}: ${sayDate(c.followUp, today)}${c.followUp < today ? `, ${ago(c.followUp, today)}` : ''}. ${why}`;
      else reason = `${why} Back in the diary for ${sayDate(c.followUp, today)}.`;
    }
    const late = daysBetween(dueBy, today);
    // a customer nobody has reached has waited since the claim came in, whatever was written on it in between
    const quiet = daysBetween(code === 'call' ? c.reported : last, today);
    let u = base + Math.max(-30, Math.min(60, late * 0.8));
    if (quiet > OVERDUE_DAYS) u += 12 + Math.min(18, (quiet - OVERDUE_DAYS) * 0.25);
    if (c.followKind === 'promise' && late >= 0) u += 18;
    if (waits) u += 200;
    if (asked && !waits) { u += 20; if (who === 'adjuster' && code !== 'call') reason += ' The customer has asked where it stands.'; }
    const size = m.leftCents ?? c.reserveCents;
    if (size > 0) u += Math.min(12, Math.log10(size / 100 + 1) * 3 - 4);
    return { code, label, why: reason.trim(), due: dueBy, who, urgency: Math.round(u * 10) / 10 };
  };
  if (c.status === 'closed') return { code: 'none', label: 'Closed', why: c.closed ? `Closed on ${sayDate(c.closed, today)}.` : '', due: null, who: null, urgency: -100 };
  if (adjuster?.left) return step('owner', 'supervisor', 55, addDays(adjuster.left, 1), 'Give it to somebody', `${adjuster.name} left on ${sayDate(adjuster.left, today)} and still has it.`);
  if (!c.adjusterId) return step('assign', 'supervisor', 50, addDays(c.reported, 1), 'Hand it to an adjuster', `Reported ${ago(c.reported, today)} and nobody has it.`);
  const waiting = a.payments.filter(p => p.status === 'waiting');
  if (waiting.length) {
    const w = waiting[0];
    return step('signature', 'supervisor', 45, addDays(w.date, 1), `${a.signer} to sign ${usdShort(m.waitingCents)}`,
      `${usdShort(w.amountCents)} to ${w.payee} ${w.date === today ? 'is waiting for a signature since today' : `has waited for a signature since ${sayDate(w.date, today)}`}.`);
  }
  if (m.paidCents > a.policy.limitCents) return step('overlimit', 'supervisor', 20, addDays(last, 7), `Get ${usdShort(m.paidCents - a.policy.limitCents)} back`,
    `${usdShort(m.paidCents)} has gone out and the policy pays ${usdShort(a.policy.limitCents)} at most.`);
  // A payment that was refused goes to the top until the adjuster pays again or writes what happens now: a supervisor said why.
  if (c.refused) return step('pay', 'adjuster', 160, today, 'Sort out the refused payment', `${c.refused.replace(/[.\s]*$/, '')}.`);
  if (!cover.covered && c.decision !== 'deny') return step('notcovered', 'adjuster', 42, addDays(c.reported, 14), 'Tell them it is not covered', `Not covered: ${cover.why}.`);
  if (c.decision === 'deny') return step('close', 'adjuster', 8, addDays(last, 7), 'Close it', 'Decided: we do not pay, and nothing is waiting.');
  if (!a.worked && a.tried) {
    const due = c.followUp ?? addDays(a.tried, 1);
    return step('call', 'adjuster', 54, due, 'Try the customer again', `Nobody has reached the customer yet. Last tried ${sayDate(a.tried, today)}. Reported ${ago(c.reported, today)}.`);
  }
  if (!a.worked) return step('call', 'adjuster', c.followKind === 'promise' ? 64 : 54, c.followKind === 'promise' && c.followUp ? c.followUp : addDays(c.reported, 2), 'Make the first call',
    `${c.followKind === 'promise' ? c.followWhy : 'Nobody has spoken to the customer'}. Reported ${ago(c.reported, today)}.`);
  if (c.estimateCents == null) return step('estimate', 'adjuster', 18, addDays(last, 21), 'Get the estimate', 'There is no figure for the damage yet.');
  if (m.owedCents === 0) return step('below', 'adjuster', 10, addDays(last, 7), 'Close it: below the deductible',
    `The damage is ${usdShort(c.estimateCents)} and the customer carries the first ${usdShort(a.policy.deductibleCents)}.`);
  if (c.decision !== 'pay' && m.outCents === 0) return step('decide', 'adjuster', 26, addDays(last, 7), 'Decide it', `The estimate is in: ${usdShort(c.estimateCents)}, ${usdShort(m.owedCents)} after the deductible.`);
  const stopped = a.payments.at(-1);
  if (m.leftCents! > 0 && stopped?.status === 'void' && stopped.why) return step('pay', 'adjuster', 30, addDays(last, 7), 'Pay, or say why not', `${usdShort(stopped.amountCents)} to ${stopped.payee}. ${stopped.why.replace(/[.\s]*$/, '')}.`);
  if (m.leftCents! > 0) return step('pay', 'adjuster', m.outCents ? 28 : 36, addDays(last, 14), `Pay the ${m.outCents ? 'last ' : ''}${usdShort(m.leftCents)}`,
    m.outCents ? `${usdShort(m.outCents)} of ${usdShort(m.owedCents)} has gone out.` : 'Decided: we pay. Nothing has gone out yet.');
  return step('close', 'adjuster', 8, addDays(last, 7), 'Close it', 'Everything owed has been paid.');
}

/** Tried and not reached is not a first call. */
export const onlyTried = (text: string): boolean => /\bleft (a|another) (message|voicemail)|\bno answer\b|\bwill try again\b|^emailed [^.]*, will call back|\bnot reached\b|\bcould(n['’]t| not) reach\b/i.test(text);

/** Whether a note means that somebody has spoken to the customer. A supervisor's note only does when it says so: "please call them" is an order, not a call. */
export const reached = (text: string, role: string): boolean => !onlyTried(text) && (role === 'adjuster' || /\b(spoke|talked|called|reached|introduced|told|met|explained)\b/i.test(text));

/** Notes that talk about payments are kept from intake, who never see payments. */
export const aboutMoney = (text: string): boolean =>
  /\$\s?\d|\bpaid\b|\bpay(s|ing|ment|ments|out)?\b|\bsigned (by|for)\b|\bsignature\b|\bmy limit\b|\brecover(y|ed)\b|\binvoice\b|\bcheck,|\btransfer\b|\bbills?\b|money|\bfigure|\d,\d{3}|\d\.\d\d\b|\bsent\b|\bsettle[ds]?\b|\brefund|\bamounts?\b|(?<![\d-])(?!(19|20)\d\d\b)\d{3,7}\b(?![-\d])|\bche(ck|que)s?\b|\bwired?\b|\bdeposit|\breserve|\bset aside|\bcosts?\b|\bowe[ds]?\b|\bdollars?\b|\bestimates?\b|\d\s?k\b/i.test(text);
