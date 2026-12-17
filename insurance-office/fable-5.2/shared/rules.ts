// The rules of the house, in one place. The server enforces them; the pages use the same
// functions to explain them before anybody presses a button.
import type { Status, Step, StepKey, Why } from './model.ts';
import { addDays, day, daysBetween, firstName, isNamed, usd } from './format.ts';

export const OVERDUE_DAYS = 30;

export interface Cover { covered: boolean; why: Why }

/** Covered: the loss fell on a day the policy counted, and the policy pays for that kind. */
export function coverage(lossDate: string, loss: string, p: { start: string; end: string | null; covers: string[] }): Cover {
  if (lossDate < p.start) return { covered: false, why: 'before' };
  if (p.end !== null && lossDate > p.end) return { covered: false, why: 'after' };
  if (!p.covers.includes(loss)) return { covered: false, why: 'kind' };
  return { covered: true, why: '' };
}

export function coverText(why: Why, p: { start: string; end: string | null }, lossDate: string, lossName: string): string {
  switch (why) {
    case 'before': return `The loss was on ${day(lossDate)}, before the policy started on ${day(p.start)}.`;
    case 'after': return `The loss was on ${day(lossDate)}, after the policy ended on ${day(p.end)}.`;
    case 'kind': return `This policy doesn't pay for ${lossName.toLowerCase()}.`;
    default: return `The policy was running on ${day(lossDate)} and pays for ${lossName.toLowerCase()}.`;
  }
}

/** The most this claim can come to: estimate less the deductible once, never past the limit. */
export function payable(estimate: number | null, deductible: number, limit: number): number | null {
  if (estimate === null) return null;
  return Math.max(0, Math.min(estimate - deductible, limit));
}

export interface StepInput {
  status: Status;
  customer: string;
  adjusterId: string | null;
  adjusterName: string | null;
  adjusterLeft: string | null;
  covered: boolean;
  coverWhy: Why;
  reported: string;
  lastActivity: string; // anybody's, what the monthly report goes by
  lastWork: string; // the owner's or money's, what the next step goes by
  contacted: boolean;
  tried: string | null; // the last day somebody called and nobody answered
  estimateCents: number | null;
  deductibleCents: number;
  limitCents: number;
  grossCents: number;
  paidCents: number;
  waitingCents: number;
  waitingSince: string | null;
  reserveCents: number;
  followUp: string | null;
  followUpWhy: string | null;
  word: { by: string; on: string; text: string; many: boolean } | null; // somebody else wrote since
  handed: { by: string | null; on: string } | null; // new on this desk, not touched yet
  sentBack: { by: string; on: string; why: string; amountCents: number; payee: string } | null;
  bill: string | null; // "Payment once the bill is in"
  asking: string | null; // the day the customer last asked, when that is the latest thing on file
}

const WEIGHT: Record<StepKey, number> = { assign: 3, call: 3, sign: 2.5, pay: 2, decide: 1.6, refuse: 1.4, estimate: 1, close: 0.4, done: 0 };
/** Days each step may take before it counts as late. The office can change these; they are ours, not the old program's. */
export const PATIENCE: Record<StepKey, number> = { assign: 1, call: 2, sign: 2, pay: 10, decide: 7, refuse: 7, estimate: 14, close: 7, done: 0 };

/** Exactly one next step for every claim that isn't closed. */
export function nextStep(c: StepInput, today: string): Step {
  const who = firstName(c.customer);
  const stirred = c.lastWork > c.lastActivity ? c.lastWork : c.lastActivity; const quiet = daysBetween(stirred, today);
  const open = daysBetween(c.reported, today);
  const left = payable(c.estimateCents, c.deductibleCents, c.limitCents);
  const toPay = left === null ? null : Math.max(0, left - c.grossCents - c.waitingCents);
  let key: StepKey; let text: string; let why: string; let from = c.lastWork;

  if (c.status === 'closed') return { key: 'done', text: 'Nothing. It is closed.', why: '', fact: '', due: null, late: 0, heat: 0 };

  if (!c.adjusterId) {
    key = 'assign'; from = c.reported;
    text = 'Hand it to an adjuster';
    why = `${who} reported it ${ago(open)} and nobody has it yet.`;
  } else if (c.adjusterLeft) {
    key = 'assign'; from = c.adjusterLeft;
    text = `Hand it on, ${firstName(c.adjusterName ?? 'the adjuster')} has left`;
    why = `${c.adjusterName} left on ${day(c.adjusterLeft, today)}. Nothing has happened for ${quiet} days.`;
  } else if (c.waitingCents > 0) {
    key = 'sign'; from = c.waitingSince ?? c.lastActivity;
    const w = daysBetween(from, today);
    text = `Second signature for ${usd(c.waitingCents, true)}`;
    why = `Waiting for a supervisor ${w < 1 ? 'since today' : `for ${days(w)}`}.`;
  } else if (!c.covered) {
    key = 'refuse';
    text = c.paidCents > 0 ? `Not covered: ask for ${usd(c.paidCents)} back` : `Tell ${who} it isn't covered, then close`;
    why = c.coverWhy === 'kind' ? `The policy doesn't pay for this kind of loss.` : `The loss was ${c.coverWhy} the policy ran.`;
    if (c.paidCents > 0) why += ` ${usd(c.paidCents)} has already gone out.`;
    if (c.reserveCents > 0) why += ` ${usd(c.reserveCents, true)} is still set aside.`;
  } else if (!c.contacted && c.estimateCents === null && (c.tried || c.status === 'new')) {
    key = 'call'; from = c.tried ? addDays(c.tried, -1) : c.reported;
    text = c.tried ? `Call ${who} again` : `Call ${who} for the first time`;
    why = c.tried ? `Reported ${ago(open)}. Called on ${day(c.tried, today)}, not reached yet.` : `Reported ${ago(open)}. Nobody has called back.`;
  } else if (c.estimateCents === null) {
    key = 'estimate';
    text = 'Get the estimate';
    why = `${days(open)} old and no figure on file.`;
  } else if (left === 0) {
    key = 'close';
    text = `Tell ${who} it is under the deductible, then close`;
    why = `${usd(c.estimateCents)} of damage, ${usd(c.deductibleCents, true)} deductible. There is nothing to pay.`;
  } else if (toPay === 0 && c.paidCents > left!) {
    key = 'close';
    text = `Ask for ${usd(c.paidCents - left!)} back, or close it`;
    why = c.paidCents > c.limitCents ? `Paid ${usd(c.paidCents - c.limitCents)} past the policy's limit. Nothing more can go out.` : `${usd(c.grossCents)} has gone out, more than the ${usd(left)} we owed.`;
  } else if (toPay === 0) {
    key = 'close';
    text = 'Close it';
    why = 'Everything owed has gone out.';
  } else if (c.sentBack) {
    key = 'pay'; from = c.sentBack.on;
    text = `Sort out the payment ${firstName(c.sentBack.by)} sent back`;
    why = `${usd(c.sentBack.amountCents)} to ${c.sentBack.payee}: “${c.sentBack.why}”`;
  } else if (c.status === 'decided' && c.bill && c.grossCents === 0) {
    key = 'pay';
    text = `Get the ${c.bill}, then send ${usd(toPay)}`;
    why = `We said yes ${ago(quiet)}, and pay once the ${c.bill} is in.`;
  } else if (c.status === 'decided') {
    key = 'pay';
    text = `Send ${usd(toPay)}`;
    why = c.grossCents > 0 ? `${usd(c.grossCents)} has gone out, the rest hasn't.` : `We said yes ${ago(quiet)} and nothing has gone out.`;
  } else if (c.grossCents > 0) {
    key = 'pay';
    text = `Send the last ${usd(toPay)}`;
    why = `${usd(c.grossCents)} has gone out, ${usd(toPay)} is still to go.`;
  } else {
    key = 'decide';
    text = `Decide: pay ${usd(toPay)}?`;
    why = `The estimate is in: ${usd(c.estimateCents)}, less ${usd(c.deductibleCents, true)}.`;
  }

  const fact = why; let due = addDays(from, key === 'pay' && c.sentBack ? 2 : PATIENCE[key]);
  const own = key !== 'assign' && key !== 'sign';
  if (own && c.followUp) {
    due = c.followUp;
    if (c.followUpWhy) why += ` ${c.followUpWhy}`;
  }
  // Whatever the diary says, 30 quiet days is the company's own line.
  if (own && quiet > OVERDUE_DAYS && due > today) due = addDays(stirred, OVERDUE_DAYS);
  // Handing a claim over doesn't make the customer's wait any shorter.
  if (own && c.handed) { why = `Handed over${c.handed.by ? ` by ${firstName(c.handed.by)}` : ''} ${c.handed.on === today ? 'today' : `on ${day(c.handed.on, today)}`}. ${why}`; }
  if (quiet > OVERDUE_DAYS && own && key !== 'call') why += ` Quiet for ${quiet} days.`;
  if (own && c.asking) why += ` ${who} last asked on ${day(c.asking, today)}.`;

  if (own && c.word && !c.word.many) { if (due > today) due = today; why += ` ${firstName(c.word.by)} wrote${c.word.on === today ? ' today' : ` on ${day(c.word.on, today)}`}: “${c.word.text.length > 110 ? c.word.text.slice(0, 107).trimEnd() + '…' : c.word.text}”`; }

  const late = Math.max(0, daysBetween(due, today));
  const money = Math.max(toPay ?? 0, c.reserveCents, c.waitingCents);
  let heat = late * WEIGHT[key] * (1 + Math.min(1, money / 2_500_000));
  if (c.asking && own) heat *= 1.35;
  if (own && c.word && !c.word.many) heat = heat * 1.5 + 40;
  if (own && c.handed) heat = Math.max(heat, quiet * WEIGHT[key]);
  if (heat === 0) heat = Math.max(0, 1 - daysBetween(today, due) / 60);
  return { key, text, why, fact, due, late, heat };
}

function days(n: number): string { return n === 1 ? '1 day' : `${n} days`; }
export function ago(n: number): string { return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; }

export const STEP_GROUP: Record<StepKey, string> = {
  assign: 'Hand over', call: 'Call', refuse: "Say it isn't covered", estimate: 'Get the estimate',
  decide: 'Decide', pay: 'Send the money', sign: 'Waiting for a signature', close: 'Close', done: 'Closed',
};
export const STEP_ORDER: StepKey[] = ['assign', 'call', 'sign', 'pay', 'decide', 'refuse', 'estimate', 'close'];

export const STATUS_NAME: Record<Status, string> = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' };

export const FLAG_NAME: Record<string, string> = {
  overdue: 'Overdue', uncovered: 'Not covered', overlimit: 'Paid past the limit', overestimate: 'Paid more than the estimate', paiduncovered: 'Paid, not covered',
  left: 'Adjuster has left', twin: 'Same loss twice?', leftover: 'Closed with money set aside', waiting: 'Payment waiting', unassigned: 'Nobody has it',
};

/** Reads a promise out of the last note: "Will look again Friday", "In the diary for next week". */
export function promise(note: string, writtenOn: string): { due: string; quote: string } | null {
  const t = note;
  const rules: [RegExp, (m: RegExpMatchArray) => number | string][] = [
    [/will try again tomorrow/i, () => 1],
    [/(?:look again|visit on|promised for|until|comes|do it|comes in|crane comes|torch comes)\s+(monday|tuesday|wednesday|thursday|friday)/i, (m) => m[1]],
    [/by the end of the week/i, () => 'friday'],
    [/["“]this week\.?["”]|start the motor this week/i, () => 'friday'],
    [/in the diary for next week|slot next week|parts are a week out/i, () => 7],
    [/\b(two|three|four|six|eight) weeks\b(?!.*deliver)/i, (m) => ({ two: 14, three: 21, four: 28, six: 42, eight: 56 } as Record<string, number>)[m[1].toLowerCase()]],
  ];
  for (const [re, f] of rules) {
    const m = t.match(re);
    if (!m) continue;
    const v = f(m);
    const on = writtenOn.slice(0, 10);
    let due: string;
    if (typeof v === 'number') due = addDays(on, v);
    else {
      const want = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'].indexOf(v.toLowerCase());
      const now = new Date(on + 'T00:00:00Z').getUTCDay();
      due = addDays(on, ((want - now + 7) % 7) || 7);
    }
    return { due, quote: t.trim().replace(/ -[A-Z]{2}$/, '').replace(/["“]([^"”]*)["”]/g, '‘$1’').replace(/["“”]/g, '') };
  }
  return null;
}

/** The other person in a claim for harm to others gets the money, not our customer. */
export const HARM = 'LIA';

export interface PayLook {
  amountCents: number; payee: string; loss: string; customer: string; estimateCents: number | null; deductibleCents: number; limitCents: number;
  paidCents: number; waitingCents: number; // without this payment
  ownLimitCents: number; // of whoever enters it
  known: boolean; // somebody we have paid before, or a person on this claim
  others: { id: string; payee: string; amountCents: number; status: string; date: string; signedBy: string | null; stoppedBy: string | null; stoppedWhy: string | null }[];
  staff: string[]; nameOf: (id: string) => string; today: string;
}
export interface PayWarning { text: string; sign: boolean } // sign: needs a second person, whatever the sum
/** What a careful colleague would say before this money goes out. The person paying and the person signing see the same. */
export function payWarnings(p: PayLook): PayWarning[] {
  const out: PayWarning[] = []; const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase(); const say = (text: string, sign = false) => out.push({ text, sign });
  if (!p.known) say(`We have never paid “${p.payee}” before.`);
  const twin = p.others.find((o) => o.status !== 'void' && o.amountCents === p.amountCents && same(o.payee, p.payee));
  if (twin) say(`${usd(twin.amountCents)} to ${twin.payee} ${twin.status === 'paid' ? `already went out on ${day(twin.date, p.today)}` : 'is already waiting for a signature'}.`);
  const back = [...p.others].reverse().find((o) => o.status === 'void' && o.stoppedWhy && o.amountCents === p.amountCents && same(o.payee, p.payee));
  if (back) say(`${p.nameOf(back.stoppedBy ?? '')} sent this same payment back: “${back.stoppedWhy}”`);
  const owed = payable(p.estimateCents, p.deductibleCents, p.limitCents);
  if (owed === null) say('There is no estimate on file yet.');
  else { const over = p.paidCents + p.waitingCents + p.amountCents - owed; if (over > 0) say(`With this, ${usd(over)} more goes out than we owe: ${usd(p.estimateCents)}, less ${usd(p.deductibleCents, true)}.`, true); }
  const before = p.others.reduce((n, o) => n + (o.status === 'paid' && !o.signedBy && o.date === p.today && same(o.payee, p.payee) ? o.amountCents : 0), 0);
  if (before > 0 && p.amountCents <= p.ownLimitCents && before + p.amountCents > p.ownLimitCents) say(`${usd(before)} went to ${p.payee} today already. Together that is over the limit of ${usd(p.ownLimitCents, true)}.`, true);
  if (p.staff.some((n) => isNamed(p.payee, n))) say(`${p.payee} works here.`, true);
  if (p.loss === HARM && same(p.payee, p.customer)) say(`This was harm to somebody else. ${p.payee} is our own customer.`);
  return out;
}
/** Whether this person is the one to give the second signature. */
export function maySign(me: { id: string; name: string; role: string; team: string | null; limitCents: number | null }, p: { amountCents: number; payee: string; enteredBy: string; office: string; status: string }, people: Iterable<{ id: string; role: string; team: string | null; limitCents: number | null; left: string | null }>): boolean {
  if (me.role !== 'SUPERVISOR' || p.status !== 'waiting' || p.enteredBy === me.id || (me.limitCents ?? 0) < p.amountCents || isNamed(p.payee, me.name)) return false;
  if (me.team === p.office) return true;
  for (const x of people) if (x.role === 'SUPERVISOR' && !x.left && x.team === p.office && x.id !== p.enteredBy && (x.limitCents ?? 0) >= p.amountCents) return false;
  return true;
}
