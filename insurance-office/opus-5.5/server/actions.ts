import type { Claim, Customer, Party, Payment, Person, Policy, Status } from '../shared/types.ts';
import { forbid, Refusal, rule, type Full, type Store } from './store.ts';
import { addDays, daysBetween, isDate, sayDate } from '../shared/dates.ts';
import { usd, usdShort } from '../shared/money.ts';
import { aboutMoney, coverage, onlyTried, readPromise } from '../shared/rules.ts';
import { fold } from './search.ts';

const STATUSES: Status[] = ['new', 'open', 'decided', 'closed'];

export function findClaim(s: Store, id: string): Full {
  if (!s.claims.has(id)) throw new Refusal(404, `There is no claim ${id}.`);
  return s.full(id);
}
/** Why this person may not change this claim, or null when they may. */
export function whyNot(s: Store, me: Person, c: Claim): string | null {
  if (me.role === 'auditor') return 'Auditors read everything and change nothing.';
  if (me.role === 'intake') return c.status === 'new' ? null : c.status === 'closed' ? `This claim was closed on ${sayDate(c.closed)}. If it is the same loss again, write a note; if it is a new one, open a new claim.` : 'An adjuster is working on this claim. You can add a note to it.';
  if (me.role === 'supervisor') return c.office === me.team ? null : `This claim belongs to ${c.office}. ${s.supervisorOf(c.office)?.name ?? 'Its supervisor'} runs that team.`;
  if (c.adjusterId === me.id) return null;
  const who = c.adjusterId ? s.people.get(c.adjusterId)!.name : null;
  return who ? `This is ${who}'s claim. You can read it, not change it.` : 'Nobody has this claim yet. A supervisor or intake hands it on.';
}
const mayWork = (s: Store, me: Person, c: Claim) => { const no = whyNot(s, me, c); if (no) forbid(no); };

/** A code from codes.json, and not a word that happens to exist on every object. */
const known = (codes: object, v: unknown): v is string => typeof v === 'string' && Object.hasOwn(codes, v);
const wholeCents = (v: unknown, name: string): number => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) rule(`${name} has to be an amount in whole cents, zero or more.`);
  if ((v as number) > 1_000_000_000) rule(`${usd(v as number)} cannot be right. No policy here pays anything near that.`);
  return v as number;
};
export const text = (v: unknown, name: string, max: number, need = false): string => {
  if (v == null && !need) return '';
  if (typeof v !== 'string') rule(`${name} has to be text.`);
  // half an emoji is not a character, and would not read back as it was written
  const t = (v as string).trim().toWellFormed();
  if (need && !t) rule(`${name} cannot be empty.`);
  if (t.length > max) rule(`${name} is too long: ${t.length} characters, ${max} at most.`);
  return t;
};

/** An adjuster this claim may go to: still here, and in the claim's own office. */
function adjusterFor(s: Store, id: unknown, office: string): Person {
  const p = typeof id === 'string' ? s.people.get(id) : undefined;
  if (!p) throw new Refusal(422, `There is nobody with the login ${String(id)}.`);
  if (p.role !== 'adjuster') rule(`${p.name} is not an adjuster.`);
  if (p.left) rule(`${p.name} left on ${sayDate(p.left)}.`);
  if (p.team !== office) rule(`${p.name} works for ${p.team}, and this claim belongs to ${office}.`);
  return p;
}

const INTAKE_MAY = ['adjusterId', 'loss', 'lossDate', 'place', 'what'];
const ADJUSTER_MAY = ['reserveCents', 'status', 'estimateCents', 'decision', 'decisionWhy', 'followUp', 'loss', 'lossDate', 'place', 'what'];
const FIELDS = [...ADJUSTER_MAY, 'adjusterId'] as const;

export function patchClaim(s: Store, me: Person, id: string, body: any, why = '', pages = false): Full {
  const { claim: c, policy, payments, money } = findClaim(s, id);
  if (!body || typeof body !== 'object') rule('Send what should change.');
  // A field sent back as it was is not a change: somebody may send the whole claim with one thing different.
  const named = FIELDS.filter(k => body[k] !== undefined), asked = named.filter(k => body[k] !== (c as any)[k]);
  if (me.role === 'auditor') forbid('Auditors read everything and change nothing.');
  if (me.role === 'intake') {
    const no = (asked.length ? asked : named).find(k => !INTAKE_MAY.includes(k));
    if (no) forbid('Intake opens claims and hands them on. The rest belongs to the adjuster.');
  }
  mayWork(s, me, c);
  if (me.role === 'adjuster' && asked.includes('adjusterId')) forbid('Only a supervisor can move a claim to somebody else.');
  if (typeof body.version !== 'number') rule('Send the version of the claim you were looking at.');
  if (body.version !== c.version) throw new Refusal(409, 'Somebody changed this claim after you opened it. Nothing of yours was saved. Look at what changed and try again.');

  body = Object.fromEntries(asked.map(k => [k, body[k]]));
  if (c.status === 'closed' && asked.length && (body.status === undefined || body.status === 'closed') && asked.some(k => k !== 'status')) rule(`This claim was closed on ${sayDate(c.closed)}. Open it again before changing it.`);
  const next: Claim = { ...c };
  if (asked.includes('adjusterId')) {
    if (c.status === 'closed') rule('This claim is closed. Open it again before handing it on.');
    if (body.adjusterId === null) { if (me.role !== 'supervisor') rule('Say who should have it.'); next.adjusterId = null; }
    else next.adjusterId = adjusterFor(s, body.adjusterId, c.office).id;
  }
  if (body.loss !== undefined) { if (!known(s.codes.losses, body.loss)) rule('That is not a kind of loss we know.'); next.loss = body.loss; }
  if (body.lossDate !== undefined) {
    if (!isDate(body.lossDate)) rule('The day of the loss has to be a date.');
    if (body.lossDate > c.reported) rule(`The loss cannot be after the day it was reported, ${sayDate(c.reported)}.`);
    next.lossDate = body.lossDate;
  }
  if (body.place !== undefined) next.place = text(body.place, 'The place', 200);
  if (body.what !== undefined) next.what = text(body.what, 'What happened', 2000, true);
  const started = () => { if (next.status === 'new') next.status = 'open'; };
  if (body.estimateCents !== undefined) { next.estimateCents = body.estimateCents === null ? null : wholeCents(body.estimateCents, 'The estimate'); started(); }
  if (body.reserveCents !== undefined) next.reserveCents = wholeCents(body.reserveCents, 'The money set aside');
  if (body.followUp !== undefined) setFollowUp(s, next, body.followUp, 'In the diary to look at again', 'diary');

  const cover = coverage(policy, next.loss, next.lossDate);
  const waits = payments.some(p => p.status === 'waiting');
  if (!cover.covered && (next.loss !== c.loss || next.lossDate !== c.lossDate) && (money.paidCents > 0 || waits))
    rule(`Money has ${money.paidCents > 0 ? 'gone out' : 'been asked for'} on this claim, and with that change it would not be covered: ${cover.why}.`);
  // Nobody turns "not covered" into "covered" alone: that is how a claim that should not be paid gets paid.
  // Intake may put right what it typed wrong on the day itself.
  if (cover.covered && !coverage(policy, c.loss, c.lossDate).covered && me.role !== 'supervisor' && !(me.role === 'intake' && c.reported === s.today))
    forbid(`With that change a claim that is not covered would be covered. ${s.supervisorOf(c.office)?.name ?? 'A supervisor'} has to make it.`);
  // and a claim that loses its cover loses a decision to pay with it
  if (!cover.covered && next.decision === 'pay' && money.outCents === 0) { next.decision = null; if (next.status === 'decided') next.status = 'open'; }
  if (body.decision !== undefined) {
    if (![null, 'pay', 'deny'].includes(body.decision)) rule('A decision is either to pay or not to pay.');
    if (body.decision === 'pay' && !cover.covered) rule(`This cannot be paid: ${cover.why}.`);
    next.decision = body.decision;
    if (body.status === undefined) next.status = body.decision ? 'decided' : 'open';
  }
  if (body.decisionWhy !== undefined) next.decisionWhy = text(body.decisionWhy, 'The reason', 1000);
  if (body.status !== undefined) {
    const to = body.status as Status;
    if (!STATUSES.includes(to)) rule('A claim is new, open, decided or closed.');
    if (to === 'new' && c.status !== 'new') rule('Work has started on this claim, so it cannot go back to new.');
    next.status = to;
    if (to === 'decided' && !next.decision) next.decision = cover.covered || money.outCents > 0 ? 'pay' : 'deny';
    if (to === 'open' && c.status !== 'open' && body.decision === undefined) { next.decision = money.outCents > 0 ? 'pay' : null; if (next.decision !== c.decision) next.decisionWhy = ''; }
  }
  if (next.decision !== c.decision && body.decisionWhy === undefined) next.decisionWhy = '';
  const notPaying = () => {
    if (waits) rule('A payment is waiting on this claim. Stop it first, then decide not to pay.');
    if (money.paidCents > 0) rule(`${usd(money.paidCents)} has gone out on this claim, so it cannot be decided that we do not pay.`);
  };
  if (next.decision === 'deny' && c.decision !== 'deny') { notPaying(); next.refused = null; }
  if (next.status === 'closed' && c.status !== 'closed') {
    const w = payments.filter(p => p.status === 'waiting');
    if (w.length) rule(`${w.map(p => `${usd(p.amountCents)} to ${p.payee}`).join(' and ')} ${w.length > 1 ? 'are' : 'is'} still waiting for a signature. Sign or stop ${w.length > 1 ? 'them' : 'it'} before closing the claim.`);
    if (body.reserveCents) rule('A closed claim has nothing left to set money aside for.');
    next.closed = s.today; next.reserveCents = 0; next.followUp = null; next.followWhy = ''; next.followKind = null; next.asked = null; next.refused = null;
    if (!next.decision) next.decision = money.outCents > 0 ? 'pay' : !cover.covered ? 'deny' : null;
  } else if (c.status === 'closed') {
    if (next.status !== 'closed') next.closed = null;
  }
  // Work done on the pages counts as something happening, like a note does. Handing a claim on or putting it in the diary does not: that would make a claim nobody works on look fresh.
  if (pages && me.role !== 'intake' && asked.some(k => k !== 'adjusterId' && k !== 'followUp')) next.touched = s.today;
  save(s, me, c, next, why);
  return s.full(id);
}

function setFollowUp(s: Store, c: Claim, date: unknown, why: string, kind: 'promise' | 'diary') {
  if (date === null) { c.followUp = null; c.followWhy = ''; c.followKind = null; return; }
  if (!isDate(date)) rule('The day to look again has to be a date.');
  if ((date as string) < s.today) rule('The day to look again cannot be in the past.');
  if (c.status === 'closed') rule('This claim is closed, so there is nothing to look at again.');
  c.followUp = date as string; c.followWhy = why; c.followKind = kind;
}

const TRACKED = ['status', 'asked', 'refused', 'adjusterId', 'reserveCents', 'estimateCents', 'decision', 'decisionWhy', 'followUp', 'followWhy', 'loss', 'lossDate', 'place', 'what'] as const;
/** Writes what is different, one line of history for each field, and moves the version on once. */
function save(s: Store, me: Person, from: Claim, to: Claim, why = '', also?: () => void) {
  const diff = TRACKED.filter(k => from[k] !== to[k]);
  if (!diff.length) { if (also) s.change(also); return; }
  to.version = from.version + 1;
  s.change(() => {
    also?.();
    s.run(`UPDATE claims SET status=?, adjusterId=?, reserveCents=?, estimateCents=?, decision=?, decisionWhy=?, followUp=?, followWhy=?, followKind=?, loss=?, lossDate=?, place=?, what=?, closed=?, touched=?, asked=?, refused=?, version=? WHERE id=? AND version=?`,
      to.status, to.adjusterId, to.reserveCents, to.estimateCents, to.decision, to.decisionWhy, to.followUp, to.followWhy, to.followKind, to.loss, to.lossDate, to.place, to.what, to.closed, to.touched, to.asked, to.refused, to.version, to.id, from.version);
    const at = s.now();
    for (const k of diff) s.history('claim', to.id, me.id, k, from[k], to[k], why, at);
  });
  s.claims.set(to.id, to);
  s.touched(to.id, me.id);
}

export function addNote(s: Store, me: Person, id: string, body: any) {
  const { claim: c } = findClaim(s, id);
  if (me.role === 'auditor') forbid('Auditors read everything and change nothing.');
  if (me.role === 'supervisor' && c.office !== me.team) forbid(`This claim belongs to ${c.office}.`);
  if (me.role === 'adjuster' && c.adjusterId !== me.id && c.office !== me.team) forbid(`This claim belongs to ${c.office}.`);
  const t = text(body?.text, 'The note', 4000, true), key = typeof body.key === 'string' ? `note\n${id}\n${me.id}\n${body.key}` : null;
  const sent = JSON.stringify([t, !!body.waiting, body.followUp ?? null, body.reached ?? null]);
  if (key && s.keys.has(key)) {
    // the first try did arrive; when something was added since, say so and lose nothing
    if (s.keys.get(key) !== sent) throw new Refusal(409, 'The first try did go through, without what you have changed since. Send it again and it becomes a second note.', { again: true });
    return s.full(id);
  }
  const next = { ...c };
  const own = c.adjusterId === me.id, owner = own || me.role === 'supervisor';
  // Only the adjuster's own note starts a claim. A supervisor's word on it does not, and one that nobody has stays on the list to hand on.
  if (own && c.status === 'new') next.status = 'open';
  if (body.waiting && c.status !== 'closed') next.asked = c.asked ?? s.today;
  else if (own) next.asked = null; // the adjuster has written: what they told the customer is in the note
  if (own) next.refused = null;
  if (body.followUp !== undefined && owner) setFollowUp(s, next, body.followUp, 'In the diary to look at again', 'diary');
  // a day somebody chose is never replaced by a sentence
  else if (own && c.status !== 'closed' && (!c.followUp || c.followUp <= s.today) && readPromise(t, s.today)) { const r = readPromise(t, s.today)!; next.followUp = r.due; next.followWhy = r.why; next.followKind = r.kind; }
  else if (own && c.followUp && c.followUp <= s.today) { next.followUp = null; next.followWhy = ''; next.followKind = null; }
  const at = s.now(), spoke = me.role === 'intake' ? null : typeof body.reached === 'boolean' ? +body.reached : own ? +(!onlyTried(t) && /\b(spoke|talked|called|reached|introduced|told|met|explained)\b/i.test(t)) : 0;
  let nid = 0;
  save(s, me, c, next, '', () => { nid = s.writeNote(id, at, me.id, t, spoke); });
  s.keepNote({ id: nid, claimId: id, at, by: me.id, text: t, money: aboutMoney(t), reached: spoke });
  if (key) s.keys.set(key, sent);
  s.touched(id, me.id);
  return s.full(id);
}

export const FILE_MAX = 15 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf', txt: 'text/plain', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', eml: 'message/rfc822' };
export function addFile(s: Store, me: Person, id: string, name: unknown, data: Buffer) {
  const { claim: c } = findClaim(s, id);
  if (me.role === 'auditor') forbid('Auditors read everything and change nothing.');
  if (me.role !== 'intake' && c.office !== me.team) forbid(`This claim belongs to ${c.office}.`);
  const n = text(name, 'The name of the file', 200, true).replace(/[\\/\u0000-\u001f]/g, '_'), ext = /\.([^.]+)$/.exec(n)?.[1].toLowerCase() ?? '', type = Object.hasOwn(FILE_TYPES, ext) ? FILE_TYPES[ext] : undefined;
  if (!type) rule(`${n} is not a photo, a PDF, or an Office or text file.`);
  if (!data.length) rule(`${n} is empty.`);
  if (data.length > FILE_MAX) rule(`${n} is ${(data.length / 1048576).toFixed(0)} MB. 15 MB is the most.`);
  const at = s.now();
  let fid = 0;
  s.change(() => { fid = Number(s.run('INSERT INTO files (claimId, at, "by", name, type, size, data) VALUES (?,?,?,?,?,?,?)', id, at, me.id, n, type!, data.length, data).lastInsertRowid); s.history('claim', id, me.id, 'file', null, n, '', at); if (me.role !== 'intake') s.run('UPDATE claims SET touched=? WHERE id=?', s.today, id); });
  if (me.role !== 'intake') s.claims.set(id, { ...c, touched: s.today });
  s.keepFile({ id: fid, claimId: id, at, by: me.id, name: n, type: type!, size: data.length });
  s.touched(id, me.id);
}
/** What the adjuster adds may be a bill or a check, so intake sees what intake added. */
export const filesFor = (s: Store, me: Person, id: string) => (s.filesBy.get(id) ?? []).filter(f => me.role !== 'intake' || s.people.get(f.by)!.role === 'intake');

export function saveParty(s: Store, me: Person, id: string, body: any) {
  const { claim: c } = findClaim(s, id);
  if (me.role === 'auditor') forbid('Auditors read everything and change nothing.');
  if (me.role !== 'intake' && c.office !== me.team) forbid(`This claim belongs to ${c.office}.`);
  const was = body?.id != null ? (s.partiesBy.get(id) ?? []).find(p => p.id === body.id) : undefined;
  if (body?.id != null && !was) throw new Refusal(404, 'That person is not on this claim any more.');
  if (me.role === 'intake' && was && aboutMoney(was.note) && body.note !== undefined) forbid('There is a note about money on this person that intake does not see, so it cannot be replaced. Write yours as a note on the claim.');
  if (me.role === 'intake' && was && aboutMoney(was.note)) body = { ...body, note: undefined };
  // each field says what it was when this person opened the form, so nobody's correction is lost under somebody else's
  if (was && body.was && typeof body.was === 'object') {
    const moved = (['name', 'what', 'phone', 'email', 'note'] as const).filter(k => body[k] !== undefined && typeof body.was[k] === 'string' && body.was[k] !== was[k] && body[k] !== was[k]);
    if (moved.length) throw new Refusal(409, `Somebody changed this while you had it open: ${moved.map(k => `${k === 'what' ? 'who they are' : k} is now ${was[k] || 'empty'}`).join(', ')}. Nothing of yours was saved.`);
  }
  const p: Party = { id: was?.id ?? 0, claimId: id, name: text(body?.name ?? was?.name, 'The name', 120, true), what: text(body?.what ?? was?.what, 'Who they are', 60, true), phone: text(body?.phone ?? was?.phone, 'The phone', 40), email: text(body?.email ?? was?.email, 'The email', 200), note: text(body?.note ?? was?.note, 'The note', 300), gone: body?.gone ? 1 : 0 };
  const say = (x: Party) => [x.what, x.name, x.phone, x.email, x.note].filter(Boolean).join(', ');
  if (was && say(was) === say(p) && !p.gone) return;
  s.change(() => {
    if (was) s.run('UPDATE parties SET name=?, what=?, phone=?, email=?, note=?, gone=? WHERE id=?', p.name, p.what, p.phone, p.email, p.note, p.gone, p.id);
    else p.id = Number(s.run('INSERT INTO parties (claimId, name, what, phone, email, note) VALUES (?,?,?,?,?,?)', id, p.name, p.what, p.phone, p.email, p.note).lastInsertRowid);
    s.history('claim', id, me.id, 'person', was ? say(was) : null, p.gone ? null : say(p));
  });
  s.keepParty(p);
  s.touched(id, me.id);
}

const nextId = (s: Store) => 'P' + (Math.max(...[...s.payments.keys()].map(k => +k.slice(1))) + 1);
const said = (v: boolean | null) => v == null ? 0 : v ? 1 : -1;
function insertPayment(s: Store, me: Person, p: Payment, key: string) {
  s.run('INSERT INTO payments (id, claimId, date, payee, amountCents, status, enteredBy, fromReserve, why, key, method, memo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', p.id, p.claimId, p.date, p.payee, p.amountCents, p.status, p.enteredBy, said(p.fromReserve), p.why, key, p.method, p.memo);
  s.history('claim', p.claimId, me.id, `payment ${p.id}`, null, p.status, p.amountCents < 0 ? `${usd(-p.amountCents)} back from ${p.payee}` : `${usd(p.amountCents)} to ${p.payee}`);
}
const keyOf = (body: any): string => {
  const k = typeof body?.key === 'number' ? String(body.key) : body?.key;
  if (typeof k !== 'string' || !k.trim() || k.length > 200) rule('Send a key with the payment, so that the same one sent twice is paid once.');
  return k as string;
};
/** Takes a payment that went out off the money set aside, when the payment asked for that. */
function fromReserve(s: Store, me: Person, c: Claim, p: Payment, extra: Partial<Claim>, also: () => void) {
  const next = { ...c, ...extra };
  if (p.fromReserve && p.status === 'paid') next.reserveCents = Math.max(0, c.reserveCents - p.amountCents);
  save(s, me, c, next, p.fromReserve && next.reserveCents !== c.reserveCents ? `Payment ${p.id}` : '', also);
}

/** Everybody who was ever paid, most often first. */
export function payees(s: Store): string[] {
  const n = new Map<string, number>();
  for (const p of s.payments.values()) if (p.amountCents > 0 && p.status !== 'void') n.set(p.payee, (n.get(p.payee) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
}
/** The customer of the claim, or somebody named on it. */
export const belongs = (s: Store, claim: string, payee: string): boolean => {
  if (!s.claims.has(claim)) return false;
  const same = (x: string) => fold(x) === fold(payee), f = s.full(claim);
  return same(f.customer.name) || (s.partiesBy.get(claim) ?? []).some(p => same(p.name)) || s.alsoKnownAs(f.customer.id).some(c => same(c.name));
};

export function pay(s: Store, me: Person, id: string, body: any): Payment {
  const { claim: c, cover, money, policy } = findClaim(s, id);
  if (me.role === 'intake') forbid('Intake does not handle payments.');
  mayWork(s, me, c);
  const key = keyOf(body);
  const twice = s.keys.get(`${id}\n${key}`);
  if (twice) {
    const p = s.payments.get(twice)!;
    // The same key is the same payment. When somebody has changed the form since, the pages say what the first try did.
    if (body.seen && (p.amountCents !== body.amountCents || p.payee !== String(body.payee).trim())) throw new Refusal(409, `The first try did go through: ${usd(p.amountCents)} to ${p.payee} is ${p.status === 'paid' ? 'paid' : 'waiting for a signature'}. Nothing more has gone out.`, { paid: true });
    return p;
  }
  const amount = body.amountCents;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) rule('A payment has to be an amount in whole cents, more than zero.');
  const payee = text(body.payee, 'Who it goes to', 120, true);
  if (c.status === 'closed') rule(`This claim was closed on ${sayDate(c.closed)}. Open it again before paying on it.`);
  if (!cover.covered) rule(`This claim is not covered, so nothing can be paid: ${cover.why}.`);
  if (c.decision === 'deny') rule('The decision on this claim is not to pay. Change the decision first.');
  if (amount > money.roomCents) rule(money.roomCents <= 0
    ? `The policy pays ${usdShort(policy.limitCents)} at most on one claim, and all of it is used.`
    : `The policy pays ${usdShort(policy.limitCents)} at most on one claim. ${usd(money.paidCents)} has gone out${money.waitingCents ? ` and ${usd(money.waitingCents)} is waiting` : ''}, so ${usd(money.roomCents)} is the most that can still be paid.`);
  // The pages say what this person had in front of them. If somebody paid in the meantime, or the payment looks like a mistake
  // nobody has confirmed, it stops here and asks. The plain API does not send this and pays what the rules allow.
  if (body.seen) {
    const all = s.paymentsBy.get(id) ?? [], saw = new Set(Array.isArray(body.seen.payments) ? body.seen.payments : []), news = all.filter(p => p.status !== 'void' && p.amountCents > 0 && !saw.has(p.id));
    if (news.length) throw new Refusal(409, `${news.map(p => `${s.people.get(p.enteredBy)!.name} paid ${usd(p.amountCents)} to ${p.payee}`).join(' and ')} on this claim while you had it open. Nothing of yours has gone out. Look at what is still owed.`, { paid: true });
    if (!body.sure) {
      const twin = all.find(p => p.status !== 'void' && p.amountCents === amount && p.payee.toLowerCase() === payee.toLowerCase() && daysBetween(p.date, s.today) <= 30);
      if (twin) rule(`The same amount went to ${payee} on ${sayDate(twin.date, s.today)}. Confirm that this is another one.`);
      if (!belongs(s, id, payee) && !payees(s).some(x => fold(x) === fold(payee))) rule(`Nobody here has ever paid “${payee}”. Check the spelling, or confirm that they are new.`);
      if (money.leftCents != null && amount > money.leftCents) rule(`That is ${usd(amount - money.leftCents)} more than is owed by the estimate. Confirm it, or change the estimate first.`);
    }
  }
  // Two payments that pass the limit together get a second signature when they come from the pages. The plain API keeps to the limit for one payment.
  const week = (s.paymentsBy.get(id) ?? []).filter(p => p.status === 'paid' && p.amountCents > 0 && p.enteredBy === me.id && !p.signedBy && daysBetween(p.date, s.today) <= 7).reduce((a, p) => a + p.amountCents, 0);
  const hold = body.hold === true || !!body.seen && week > 0 && week + amount > (me.limitCents ?? 0);
  const p: Payment = { id: nextId(s), claimId: id, date: s.today, payee, amountCents: amount, status: amount <= (me.limitCents ?? 0) && !hold ? 'paid' : 'waiting', enteredBy: me.id, signedBy: null, firstSignedBy: null, fromReserve: body.fromReserve == null ? null : !!body.fromReserve, why: '', paidOn: null, method: text(body.method, 'How it is paid', 20), memo: text(body.memo, 'What it is for', 200) };
  const decides = body.decide === true && c.decision === null;
  fromReserve(s, me, c, p, // From the pages a payment also starts the claim, answers a refusal and takes a day that has come out of the diary. The plain API pays, and leaves the claim and its version alone.
    !body.seen ? {} : { ...(decides ? { status: 'decided' as const, decision: 'pay' as const } : c.status === 'new' ? { status: 'open' as const } : {}), refused: null, ...(c.followUp && c.followUp <= s.today ? { followUp: null, followWhy: '', followKind: null } : {}) },
    () => insertPayment(s, me, p, key));
  remember(s, p, c);
  s.keepPayment(p, key);
  s.touched(id, me.id);
  return p;
}

export function recover(s: Store, me: Person, id: string, body: any): Payment {
  const { claim: c, money } = findClaim(s, id);
  if (me.role === 'intake') forbid('Intake does not handle payments.');
  mayWork(s, me, c);
  const key = `back ${keyOf(body)}`, twice = s.keys.get(`${id}\n${key}`);
  if (twice) return s.payments.get(twice)!;
  const amount = body.amountCents;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) rule('Money that came back has to be an amount in whole cents, more than zero.');
  // Other insurers pay back in whole dollars, so it can be up to a dollar more than went out. The old file has five of those.
  if (money.outCents === 0) rule('Nothing has gone out on this claim, so nothing can have come back.');
  if (amount >= money.paidCents + 100) rule(`Only ${usd(money.paidCents)} has gone out on this claim, so ${usd(amount)} cannot have come back.`);
  const p: Payment = { id: nextId(s), claimId: id, date: s.today, payee: text(body.payee, 'Who it came from', 120, true), amountCents: -amount, status: 'paid', enteredBy: me.id, signedBy: null, firstSignedBy: null, fromReserve: false, why: '', paidOn: null, method: '', memo: text(body.memo, 'What it is for', 200) };
  s.change(() => insertPayment(s, me, p, key));
  s.keepPayment(p, key);
  s.touched(id, me.id);
  return p;
}

const findPayment = (s: Store, id: string) => { const p = s.payments.get(id); if (!p) throw new Refusal(404, `There is no payment ${id}.`); return p; };
/** Writes the signature or the stop, and whatever it changes on the claim, together. */
const settle = (s: Store, me: Person, from: Payment, to: Payment, what: string, extra: Partial<Claim> = {}) => {
  fromReserve(s, me, s.claims.get(to.claimId)!, to, extra, () => {
    s.run('UPDATE payments SET status=?, signedBy=?, firstSignedBy=?, why=?, fromReserve=?, paidOn=? WHERE id=?', to.status, to.signedBy, to.firstSignedBy, to.why, said(to.fromReserve), to.paidOn, to.id);
    if (from.status !== to.status) s.history('claim', to.claimId, me.id, `payment ${to.id}`, from.status, to.status, what);
    else s.history('claim', to.claimId, me.id, `payment ${to.id} signature`, null, me.id, what);
  });
  s.keepPayment(to);
};

/** fromReserve: what goes out also comes off the money set aside. Whoever entered the payment decides that. When nobody said, as with payments from the old program, the signer's word counts. */
export function approve(s: Store, me: Person, id: string, body?: any): Payment {
  const p = findPayment(s, id);
  if (me.role !== 'supervisor') forbid('Only a supervisor can sign a payment.');
  if (!s.claims.has(p.claimId)) rule(`This payment names claim ${p.claimId}, which is not in the file.`);
  const { claim: c, cover, money, policy } = s.full(p.claimId);
  const by = s.people.get(p.enteredBy)!;
  if (c.office !== me.team && by.role !== 'supervisor' && !p.firstSignedBy) forbid(`This payment belongs to ${c.office}. ${s.supervisorOf(c.office)?.name ?? 'Its supervisor'} signs for that team.`);
  if (p.status === 'paid') return p;
  if (p.status === 'void') rule('This payment was stopped. Enter a new one if it should go out after all.');
  if (p.enteredBy === me.id) rule('You entered this payment yourself. Somebody else has to sign it.');
  if (p.firstSignedBy === me.id) rule(`You have signed this one. It is over your limit of ${usdShort(me.limitCents)}, so another supervisor has to sign as well.`);
  if (!cover.covered) rule(`This claim is not covered, so nothing can be paid: ${cover.why}.`);
  if (c.decision === 'deny') rule('The decision on this claim is not to pay. Stop this payment, or change the decision first.');
  if (c.status === 'closed') rule('This claim is closed.');
  if (money.roomCents < 0) rule(`The policy pays ${usdShort(policy.limitCents)} at most on one claim. With this payment it would be ${usd(policy.limitCents - money.roomCents)}.`);
  const what = `${usd(p.amountCents)} to ${p.payee}`;
  // Over the signer's own limit it takes a second supervisor, so nobody's signature is worth more than their limit.
  if (p.amountCents > (me.limitCents ?? 0) && !p.firstSignedBy) {
    const to = { ...p, firstSignedBy: me.id };
    settle(s, me, p, to, what); s.touched(p.claimId, me.id);
    return to;
  }
  const to: Payment = { ...p, status: 'paid', signedBy: me.id, fromReserve: p.fromReserve ?? body?.fromReserve === true, paidOn: s.today };
  settle(s, me, p, to, what);
  remember(s, to, c);
  s.touched(p.claimId, me.id);
  return to;
}

/** Within a minute, whoever sent or signed a payment can take that back: a slip of the finger, not a change of mind. It stays in the history. */
export const TAKE_BACK_MS = 60_000;
let turn = 0;
interface Undo { at: number; /** which came first, when two fall in the same millisecond */ turn: number; before: Claim; after: Claim; /** what the payment would have taken off the money set aside and could not, because there was not enough */ short: number; amount: number }
const undos = new WeakMap<Store, Map<string, Undo>>();
function remember(s: Store, p: Payment, before: Claim) {
  if (p.status !== 'paid') return;
  const after = s.claims.get(p.claimId)!, off = before.reserveCents - after.reserveCents;
  if (!undos.has(s)) undos.set(s, new Map());
  undos.get(s)!.set(p.id, { at: Date.now(), turn: ++turn, before, after, short: p.fromReserve ? p.amountCents - off : 0, amount: off });
}
export function takeBack(s: Store, me: Person, id: string): Payment {
  const p = findPayment(s, id), u = undos.get(s)?.get(id);
  if (p.status !== 'paid' || p.amountCents < 0) rule(p.amountCents < 0 ? 'Money that came back is not taken back here. Enter a payment if it goes out again.' : 'There is nothing to take back.');
  if ((p.signedBy ?? p.enteredBy) !== me.id) forbid('Only whoever sent it can take it back.');
  if (!u || Date.now() - u.at > TAKE_BACK_MS) throw new Refusal(422, 'It is too late to take this back. If the money comes back, enter it as money that came back.');
  const { claim: c, money } = s.full(p.claimId), signed = p.signedBy === me.id;
  if (c.status === 'closed') rule('The claim has been closed since. Open it again first.');
  const after = (s.paymentsBy.get(p.claimId) ?? []).filter(x => x.status !== 'void' && +x.id.slice(1) > +id.slice(1));
  if (money.paidCents - p.amountCents < 0 && after.some(x => x.amountCents < 0)) rule('Money has come back on this claim since, so this payment cannot be taken back.');
  const to: Payment = { ...p, status: signed ? 'waiting' : 'void', signedBy: null, paidOn: null, why: `Taken back by ${me.name}` };
  // Everything the payment changed on the claim goes back to what it was, unless somebody has changed it since, or another payment stands on it now.
  const next = { ...c } as any;
  for (const k of after.length ? (['refused', 'followUp', 'followWhy', 'followKind'] as const) : (['status', 'decision', 'decisionWhy', 'refused', 'followUp', 'followWhy', 'followKind'] as const)) if (u.before[k] !== u.after[k] && c[k] === u.after[k]) next[k] = u.before[k];
  // Later payments may have found less set aside than they wanted. They get it now, first come first.
  let free = u.amount;
  for (const [x, v] of [...undos.get(s)!].sort((a, b) => a[1].turn - b[1].turn)) {
    if (x === id || v.turn < u.turn || s.payments.get(x)?.claimId !== p.claimId || s.payments.get(x)?.status !== 'paid') continue;
    const give = Math.min(free, v.short);
    v.short -= give; v.amount += give; free -= give;
  }
  if (u.amount) next.reserveCents = c.reserveCents + free;
  save(s, me, c, next, `Payment ${id} taken back`, () => {
    s.run('UPDATE payments SET status=?, signedBy=?, paidOn=?, why=? WHERE id=?', to.status, to.signedBy, to.paidOn, to.why, id);
    s.history('claim', p.claimId, me.id, `payment ${id}`, 'paid', to.status, `${usd(p.amountCents)} to ${p.payee}, taken back`);
  });
  undos.get(s)!.delete(id);
  s.keepPayment(to);
  s.touched(p.claimId, me.id);
  return to;
}

export function stop(s: Store, me: Person, id: string, body: any): Payment {
  const p = findPayment(s, id);
  if (me.role === 'intake' || me.role === 'auditor') forbid('You cannot stop payments.');
  if (!s.claims.has(p.claimId)) rule(`This payment names claim ${p.claimId}, which is not in the file.`);
  const { claim: c } = s.full(p.claimId);
  const other = !!p.firstSignedBy || s.people.get(p.enteredBy)!.role === 'supervisor'; // any supervisor may sign these, so any may refuse them
  if (me.role === 'supervisor' ? c.office !== me.team && p.enteredBy !== me.id && !other : p.enteredBy !== me.id && c.adjusterId !== me.id) forbid('This payment is not yours to stop.');
  if (p.status === 'void') return p;
  if (p.status === 'paid') rule('This payment has gone out. If the money comes back, enter it as money that came back.');
  const why = text(body?.why, 'The reason', 300, true);
  const to: Payment = { ...p, status: 'void', why: `${p.enteredBy === me.id || me.role !== 'supervisor' ? 'Stopped' : 'Refused'} by ${me.name}: ${why}` };
  // refused by somebody else: the adjuster sees it first thing, until they pay again or write what happens now
  const tell = p.enteredBy !== me.id && c.adjusterId !== me.id && c.status !== 'closed' && !!c.adjusterId;
  settle(s, me, p, to, `${usd(p.amountCents)} to ${p.payee}. ${to.why}`, tell ? { refused: `${usd(p.amountCents)} to ${p.payee}. ${to.why}` } : {});
  s.touched(p.claimId, me.id);
  return to;
}

export function openClaim(s: Store, me: Person, body: any): Full {
  if (me.role !== 'intake' && me.role !== 'supervisor') forbid('Intake opens claims.');
  const policy = typeof body?.policyId === 'string' ? s.policies.get(body.policyId) : undefined;
  if (!policy) throw new Refusal(422, 'Choose the policy the claim is on.');
  const key = typeof body.key === 'string' ? `claim\n${body.key}` : null;
  if (key && s.keys.has(key)) {
    const was = s.claims.get(s.keys.get(key)!)!;
    if (was.policyId !== body.policyId || was.what !== String(body.what ?? '').trim().toWellFormed() || was.loss !== body.loss || was.lossDate !== body.lossDate || was.place !== String(body.place ?? '').trim().toWellFormed()) throw new Refusal(409, `The first try did go through as ${was.id}, without what you have changed since. Correct it there.`, { claimId: was.id });
    return s.full(was.id);
  }
  if (!known(s.codes.losses, body.loss)) rule('Choose what kind of loss it was.');
  if (!isDate(body.lossDate)) rule('Say on which day it happened.');
  if (body.lossDate > s.today) rule('The loss cannot be in the future.');
  const what = text(body.what, 'What happened', 2000, true), place = text(body.place, 'The place', 200);
  const adjuster = body.adjusterId ? adjusterFor(s, body.adjusterId, policy.office) : null;
  const year = s.today.slice(2, 4);
  const n = Math.max(0, ...[...s.claims.keys()].filter(k => k.startsWith(year + '-')).map(k => +k.slice(3))) + 1;
  const promise = body.promiseCall && adjuster ? addDays(s.today, 2) : null;
  const c: Claim = { id: `${year}-${String(n).padStart(4, '0')}`, policyId: policy.id, office: policy.office, status: 'new', adjusterId: adjuster?.id ?? null, loss: body.loss, lossDate: body.lossDate, reported: s.today, closed: null, place, what, estimateCents: null, reserveCents: 0, decision: null, decisionWhy: '', followUp: promise, followWhy: promise ? 'The customer was told to expect a call within two days' : '', followKind: promise ? 'promise' : null, touched: null, asked: null, refused: null, version: 1 };
  const note = text(body.note, 'The note', 4000);
  const at = s.now();
  let nid = 0;
  s.change(() => {
    s.run('INSERT INTO claims (id, policyId, office, status, adjusterId, loss, lossDate, reported, place, what, reserveCents, followUp, followWhy, followKind, openKey) VALUES (?,?,?,?,?,?,?,?,?,?,0,?,?,?,?)', c.id, c.policyId, c.office, c.status, c.adjusterId, c.loss, c.lossDate, c.reported, c.place, c.what, c.followUp, c.followWhy, c.followKind, key ? body.key : null);
    s.history('claim', c.id, me.id, 'status', null, 'new', 'Opened', at);
    if (adjuster) s.history('claim', c.id, me.id, 'adjusterId', null, adjuster.id, '', at);
    if (note) nid = s.writeNote(c.id, at, me.id, note);
  });
  s.claims.set(c.id, c);
  if (key) s.keys.set(key, c.id);
  if (note) s.keepNote({ id: nid, claimId: c.id, at, by: me.id, text: note, money: aboutMoney(note), reached: null });
  s.touched(c.id, me.id);
  return s.full(c.id);
}

export function patchCustomer(s: Store, me: Person, id: string, body: any) {
  if (me.role === 'auditor') forbid('Auditors read everything and change nothing.');
  if (!s.customers.has(id)) throw new Refusal(404, `There is no customer ${id}.`);
  const c = s.person(id);
  if (body?.version !== c.version) throw new Refusal(409, 'Somebody changed this customer after you opened them. Nothing of yours was saved.');
  const next = { ...c };
  if (body.name !== undefined) next.name = text(body.name, 'The name', 120, true);
  if (body.phone !== undefined) {
    const d = String(body.phone).replace(/\D/g, '');
    if (d.length !== 10) rule('A phone number has ten digits.');
    next.phone = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (body.email !== undefined) { next.email = text(body.email, 'The email', 200); if (next.email && !/^\S+@\S+\.\S+$/.test(next.email)) rule('That does not look like an email address.'); }
  if (body.address !== undefined) next.address = text(body.address, 'The address', 200, true);
  if (body.town !== undefined) next.town = text(body.town, 'The town', 80, true);
  const diff = (['name', 'phone', 'email', 'address', 'town'] as const).filter(k => c[k] !== next[k]);
  if (!diff.length) return c;
  next.version++;
  s.change(() => {
    s.run('UPDATE customers SET name=?, phone=?, email=?, address=?, town=?, version=? WHERE id=?', next.name, next.phone, next.email, next.address, next.town, next.version, c.id);
    const at = s.now();
    for (const k of diff) s.history('customer', c.id, me.id, k, c[k], next[k], '', at);
  });
  s.customers.set(c.id, next);
  for (const row of s.rows.values()) if (row.customerId === c.id) s.touched(row.id, me.id);
  return next;
}

const mayFile = (me: Person) => { if (me.role === 'auditor') forbid('Auditors read everything and change nothing.'); if (me.role === 'adjuster') forbid('Intake and supervisors add customers and policies.'); };
const tenDigits = (v: unknown) => { const d = String(v ?? '').replace(/\D/g, ''); if (d.length !== 10) rule('A phone number has ten digits.'); return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; };
export function addCustomer(s: Store, me: Person, body: any): Customer {
  mayFile(me);
  const name = text(body?.name, 'The name', 120, true), phone = tenDigits(body.phone), born = Number(body.born), email = text(body.email, 'The email', 200);
  if (!Number.isInteger(born) || born < 1900 || born > +s.today.slice(0, 4) - 16) rule('The year of birth has to be a year, and they have to be at least 16.');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) rule('That does not look like an email address.');
  // The old program let the same person in 46 times. The same phone and year of birth is the same person here too.
  const twin = [...s.customers.values()].find(c => c.phone === phone && c.born === born);
  if (twin) throw new Refusal(422, `${s.person(twin.id).name} (${s.person(twin.id).id}) has that phone and that year of birth. It is the same person.`, { customerId: s.person(twin.id).id });
  // Less than that may be a wife, a son or a typing mistake, so it asks.
  const like = body.sure ? undefined : [...s.customers.values()].find(c => c.phone === phone || fold(c.name) === fold(name) && (c.town === String(body.town ?? '').trim() || c.born === born));
  if (like) { const c = s.person(like.id); throw new Refusal(422, `${c.name} (${c.id}), born ${c.born}, ${c.address}, ${c.town}, has ${like.phone === phone ? 'the same phone' : 'the same name'}.`, { customerId: c.id, ask: true }); }
  const c: Customer = { id: 'C' + (Math.max(...[...s.customers.keys()].map(k => +k.slice(1))) + 2), name, fileName: name, born, phone, email, address: text(body.address, 'The address', 200, true), town: text(body.town, 'The town', 80, true), since: s.today, mergedInto: null, version: 1 };
  s.change(() => { s.run('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?,NULL,1)', c.id, c.name, c.fileName, c.born, c.phone, c.email, c.address, c.town, c.since); s.history('customer', c.id, me.id, 'customer', null, name, 'Added'); });
  s.customers.set(c.id, c);
  s.touched('', me.id);
  return c;
}
export function addPolicy(s: Store, me: Person, customerId: string, body: any): Policy {
  mayFile(me);
  if (!s.customers.has(customerId)) throw new Refusal(404, `There is no customer ${customerId}.`);
  const c = s.person(customerId), product = body?.product, office = body?.office, year = +s.today.slice(0, 4);
  if (!known(s.codes.products, product)) rule('Choose what kind of policy it is.');
  if (!['North Shore', 'South Shore', 'Harbor'].includes(office)) rule('Choose the office that looks after it.');
  const covers: string[] = Array.isArray(body.covers) ? [...new Set(body.covers as unknown[])].filter(x => known(s.codes.losses, x)) as string[] : [];
  if (!covers.length) rule('A policy has to cover something.');
  const limit = wholeCents(body.limitCents, 'The limit'), deductible = wholeCents(body.deductibleCents, 'The deductible'), premium = wholeCents(body.premiumCents, 'The premium');
  if (!limit || !premium) rule('A policy needs a limit and a yearly premium.');
  if (deductible >= limit) rule('The deductible has to be less than the limit.');
  if (!isDate(body.start)) rule('Say on which day it starts.');
  // A policy that starts in the past could cover a loss that has already happened.
  if (body.start < s.today) rule('A policy cannot start in the past.');
  if (+body.start.slice(0, 4) > year + 1) rule('That start is too far away.');
  const used = new Set([...s.policies.keys()].map(k => k.slice(5)));
  let n = 200000 + (s.seq * 7919 + s.policies.size * 104729) % 700000;
  while (used.has(String(n))) n++;
  const p: Policy = { id: `HP-${({ HOME: 'H', CAR: 'C', BOAT: 'B' } as any)[product]}-${n}`, customerId: c.id, office, product, insured: text(body.insured, 'What is insured', 200, true), covers, limitCents: limit, deductibleCents: deductible, premiumCents: premium, start: body.start, end: null, endedBecause: '' };
  s.change(() => { s.run('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,NULL,?)', p.id, p.customerId, p.office, p.product, p.insured, p.covers.join(' '), p.limitCents, p.deductibleCents, p.premiumCents, p.start, ''); s.history('customer', c.id, me.id, `policy ${p.id}`, null, p.insured, `Starts ${sayDate(p.start)}, ${usdShort(premium)} a year`); });
  s.policies.set(p.id, p);
  s.touched('', me.id);
  return p;
}
export function endPolicy(s: Store, me: Person, id: string, body: any): Policy {
  mayFile(me);
  const p = s.policies.get(id);
  if (!p) throw new Refusal(404, `There is no policy ${id}.`);
  if (p.end) rule(`This policy ended on ${sayDate(p.end)}.`);
  if (!isDate(body?.end)) rule('Say which day is its last.');
  if (body.end < p!.start) rule(`This policy starts on ${sayDate(p!.start)}. It cannot end before that.`);
  if (body.end < s.today) rule('The last day cannot be in the past: a claim could lose its cover after the fact.');
  const why = text(body.why, 'The reason', 100, true), next = { ...p, end: body.end as string, endedBecause: why };
  s.change(() => { s.run('UPDATE policies SET "end"=?, endedBecause=? WHERE id=?', next.end, why, id); s.history('customer', s.person(p.customerId).id, me.id, `policy ${id}`, 'running', `ends ${sayDate(next.end)}`, why); });
  s.policies.set(id, next);
  s.touched('', me.id);
  return next;
}

export function settleIssue(s: Store, me: Person, id: number, body: any) {
  const i = s.issues.get(id);
  if (!i) throw new Refusal(404, 'There is no such finding.');
  if (me.role !== 'supervisor') forbid(me.role === 'auditor' ? 'Auditors read everything and change nothing.' : 'Supervisors settle what was found in the old data.');
  if (i.claimId && s.claims.get(i.claimId)!.office !== me.team) forbid(`This one belongs to ${s.claims.get(i.claimId)!.office}.`);
  const why = text(body?.why, 'What you did about it', 500, true);
  const next = { ...i, doneBy: me.id, doneAt: s.now(), doneWhy: why };
  s.change(() => {
    s.run('UPDATE issues SET doneBy=?, doneAt=?, doneWhy=? WHERE id=?', next.doneBy, next.doneAt, why, id);
    if (i.claimId) s.history('claim', i.claimId, me.id, 'finding', i.what, why);
    else if (i.customerId) s.history('customer', i.customerId, me.id, 'finding', i.what, why);
    else if (i.paymentId) s.history('payment', i.paymentId, me.id, 'finding', i.what, why);
  });
  s.issues.set(id, next);
  if (i.claimId) s.touched(i.claimId, me.id);
  return next;
}

export function report(s: Store, me: Person) {
  if (me.role === 'intake') forbid('The report has payments in it, and intake does not see payments.');
  const mine = me.role === 'adjuster' ? (_: string, a: string | null) => a === me.id : me.role === 'supervisor' ? (o: string) => o === me.team : () => true;
  let openClaims = 0, openReserveCents = 0, paidCents = 0, overdueClaims = 0;
  for (const r of s.rows.values()) {
    if (!mine(r.office, r.adjusterId)) continue;
    paidCents += r.paidCents!;
    if (r.status === 'closed') continue;
    openClaims++; openReserveCents += r.reserveCents!;
    if (r.overdue) overdueClaims++;
  }
  // Money that went out for a claim that is not in the file belongs to the company, and to no team.
  if (me.role === 'auditor') for (const p of s.payments.values()) if (!s.claims.has(p.claimId) && p.status === 'paid') paidCents += p.amountCents;
  return { openClaims, openReserveCents, paidCents, overdueClaims };
}

export const samePolicySameDay = (s: Store, c: Claim) => [...s.claims.values()].filter(o => o.id !== c.id && o.policyId === c.policyId && Math.abs(daysBetween(o.lossDate, c.lossDate)) <= 3);
/** Other policies of the same customer that would have covered this loss. */
export const betterPolicy = (s: Store, f: Full): Policy[] => f.cover.covered ? [] :
  [...s.policies.values()].filter(p => p.id !== f.policy.id && p.product === f.policy.product && s.person(p.customerId).id === f.customer.id && coverage(p, f.claim.loss, f.claim.lossDate).covered);
