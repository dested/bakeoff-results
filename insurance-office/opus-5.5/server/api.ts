import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ClaimRow, HistoryRow, Note, Payment, Person } from '../shared/types.ts';
import { forbid, Refusal, rule, type Full, type Store } from './store.ts';
import * as act from './actions.ts';
import { search } from './search.ts';
import { daysBetween, policyState, sayDate } from '../shared/dates.ts';
import { aboutMoney } from '../shared/rules.ts';
import { usdShort } from '../shared/money.ts';

export interface Context { store: Store; me: Person | null; signIn(p: Person | null): void }
type Handler = (c: { s: Store; me: Person; body: any; id: string; url: URL; ctx: Context }) => unknown;

/** The claim as the outside sees it. */
export const claimAnswer = (f: Full, me: Person) => ({
  id: f.claim.id, status: f.claim.status, policyId: f.claim.policyId, lossDate: f.claim.lossDate, adjusterId: f.claim.adjusterId,
  reserveCents: f.claim.reserveCents, paidCents: me.role === 'intake' ? null : f.money.paidCents, covered: f.cover.covered, version: f.claim.version,
});
/** The steps intake has anything to do with. */
const INTAKE_STEPS = ['assign', 'owner', 'call'];
/** The parts of a claim's history intake may read: what it writes itself, and who has the claim. Everything else could give a payment away. */
const INTAKE_HISTORY = ['status', 'adjusterId', 'loss', 'lossDate', 'place', 'what'];
/** Intake never sees payments, and nothing from which one could be worked out. */
const rowFor = (s: Store, me: Person, r: ClaimRow): ClaimRow => {
  if (me.role !== 'intake') return r;
  // What to tell a customer who asks, from the status alone. How long it has been quiet is the same for everybody, or intake would tell them nothing has happened when something has.
  const who = r.adjusterId ? s.people.get(r.adjusterId)!.name : null;
  const say = { new: `${who} has it and has not started yet.`, open: `${who} is working on it.`, decided: `${who} has decided it and is settling it.`, closed: `It was closed on ${sayDate(r.closed, s.today)}.` }[r.status];
  return {
    ...r, estimateCents: null, reserveCents: null, paidCents: null, waitingCents: null, leftCents: null, overCents: null, tooMuchCents: null, shortCents: null, decision: null, followUp: null,
    step: INTAKE_STEPS.includes(r.step.code) ? { ...r.step, urgency: r.asking ? 1 : 0 } : { ...r.step, code: 'none', label: r.status === 'closed' ? 'Closed' : 'With the adjuster', why: r.asking ? `The customer is waiting for an answer since ${sayDate(s.claims.get(r.id)!.asked, s.today)}. ${say}` : say, due: null, who: null, urgency: r.asking ? 1 : 0 },
  };
};
const historyFor = (me: Person, rows: HistoryRow[]) => me.role !== 'intake' ? rows : rows.filter(h => INTAKE_HISTORY.includes(h.field)).map(h => ({ ...h, why: '' }));
const notesFor = (s: Store, me: Person, notes: Note[]) => me.role !== 'intake' ? notes : notes.filter(n => !n.money || s.people.get(n.by)!.role === 'intake');
/** An answer that is a file and not JSON. */
export class Raw {
  data: Uint8Array; type: string; name: string;
  constructor(data: Uint8Array, type: string, name: string) { this.data = data; this.type = type; this.name = name; }
}

function fullAnswer(s: Store, me: Person, id: string) {
  const f = act.findClaim(s, id), c = f.claim, intake = me.role === 'intake';
  const rows = [...s.rows.values()];
  const no = act.whyNot(s, me, c);
  const same = act.samePolicySameDay(s, c);
  const team = [...s.people.values()].filter(p => p.role === 'adjuster' && p.team === c.office && !p.left);
  const notes = notesFor(s, me, f.notes);
  return {
    row: rowFor(s, me, f.row), claim: intake ? { ...c, estimateCents: null, reserveCents: null, decision: null, decisionWhy: '', refused: null, ...(c.followKind === 'promise' ? {} : { followUp: null, followWhy: '', followKind: null }) } : c, policy: f.policy,
    customer: { ...f.customer, also: s.alsoKnownAs(f.customer.id).map(a => ({ id: a.id, name: a.fileName })) },
    cover: f.cover, money: intake ? null : f.money, payments: intake ? null : f.payments,
    notes, hiddenNotes: f.notes.length - notes.length, parties: (s.partiesBy.get(id) ?? []).map(p => intake && aboutMoney(p.note) ? { ...p, note: '' } : p), files: act.filesFor(s, me, id),
    history: historyFor(me, s.historyOf('claim', id)),
    otherClaims: rows.filter(r => r.customerId === f.customer.id && r.id !== id).map(r => rowFor(s, me, r)).sort((a, b) => b.reported.localeCompare(a.reported)),
    sameLoss: same.map(o => o.id), betterPolicies: act.betterPolicy(s, f).map(p => ({ id: p.id, insured: p.insured })),
    issues: intake ? [] : [...s.issues.values()].filter(i => i.claimId === id),
    whyNot: no, team: team.map(p => ({ id: p.id, name: p.name, open: rows.filter(r => r.adjusterId === p.id && r.status !== 'closed').length })),
    viewers: viewers(s, me, id),
  };
}
function viewers(s: Store, me: Person, claim: string) {
  const m = s.presence.get(claim), now = Date.now(), out: { userId: string; doing: string }[] = [];
  for (const [userId, v] of m ?? []) if (now - v.at > 15_000) m!.delete(userId); else if (userId !== me.id) out.push({ userId, doing: me.role === 'intake' ? '' : v.doing });
  return out;
}
const teamMay = (s: Store, me: Person, claimId: string) => me.role === 'auditor' || s.claims.get(claimId)?.office === me.team;

/** Runs many changes one at a time, each under the same rules as one alone, and says for each what came of it. */
function many(s: Store, ids: unknown, each: (item: any) => unknown) {
  if (!Array.isArray(ids) || ids.length > 2000) rule('Send a list of what to change, 2,000 at most.');
  let done = 0;
  const results = s.batch(() => (ids as any[]).map(item => {
    const id = typeof item === 'string' ? item : item?.id;
    try { const out = each(item) as any; done++; return { id, ok: true, status: typeof out?.status === 'string' ? out.status : undefined }; }
    catch (e) { if (e instanceof Refusal) return { id, ok: false, code: e.status, error: e.message }; console.error(e); return { id, ok: false, code: 500, error: 'Something broke on our side. This one was not changed.' }; }
  }));
  return { done, refused: results.length - done, results };
}

const routes: [string, RegExp, Handler][] = [
  // The one that is tested against
  ['GET', /^\/api\/claims\/([^/]+)$/, ({ s, me, id }) => claimAnswer(act.findClaim(s, id), me)],
  ['PATCH', /^\/api\/claims\/([^/]+)$/, ({ s, me, id, body }) => claimAnswer(act.patchClaim(s, me, id, body), me)],
  ['POST', /^\/api\/claims\/([^/]+)\/payments$/, ({ s, me, id, body }) => { const p = act.pay(s, me, id, body); return { id: p.id, status: p.status }; }],
  ['POST', /^\/api\/payments\/([^/]+)\/approve$/, ({ s, me, id, body }) => { const p = act.approve(s, me, id, body); return { id: p.id, status: p.status, firstSignedBy: p.firstSignedBy ?? undefined }; }],
  ['GET', /^\/api\/claims\/([^/]+)\/history$/, ({ s, me, id }) => { act.findClaim(s, id); return historyFor(me, s.historyOf('claim', id)).map(h => ({ at: h.at, userId: h.userId, field: h.field, from: h.from, to: h.to, why: h.why })); }],
  ['GET', /^\/api\/report$/, ({ s, me }) => act.report(s, me)],

  // What the pages use
  ['GET', /^\/api\/boot$/, ({ s, me }) => ({ me, people: [...s.people.values()], codes: s.codes, today: s.today, second: s.second, seq: s.seq, views: s.all('SELECT id, list, name, query FROM views WHERE userId = ? ORDER BY id', me.id) })],
  ['GET', /^\/api\/claims\/([^/]+)\/full$/, ({ s, me, id }) => fullAnswer(s, me, id)],
  ['POST', /^\/api\/claims$/, ({ s, me, body }) => fullAnswer(s, me, act.openClaim(s, me, body).claim.id)],
  ['PATCH', /^\/api\/claims\/([^/]+)\/full$/, ({ s, me, id, body }) => { act.patchClaim(s, me, id, body, act.text(body?.why, 'The reason', 500), true); return fullAnswer(s, me, id); }],
  ['POST', /^\/api\/claims\/([^/]+)\/notes$/, ({ s, me, id, body }) => { act.addNote(s, me, id, body); return fullAnswer(s, me, id); }],
  ['POST', /^\/api\/claims\/([^/]+)\/files$/, ({ s, me, id, body, url }) => { act.addFile(s, me, id, url.searchParams.get('name'), body); return fullAnswer(s, me, id); }],
  ['GET', /^\/api\/claims\/([^/]+)\/files\/(\d+)$/, ({ s, me, id, url }) => {
    const f = act.filesFor(s, me, id).find(x => x.id === +url.pathname.split('/').at(-1)!);
    if (!f) throw new Refusal(404, 'There is no such file.');
    return new Raw(s.all('SELECT data FROM files WHERE id = ?', f.id)[0].data, f.type, f.name);
  }],
  ['POST', /^\/api\/claims\/([^/]+)\/parties$/, ({ s, me, id, body }) => { act.saveParty(s, me, id, body); return fullAnswer(s, me, id); }],
  ['POST', /^\/api\/claims\/([^/]+)\/recoveries$/, ({ s, me, id, body }) => { const p = act.recover(s, me, id, body); return { id: p.id, status: p.status }; }],
  ['GET', /^\/api\/payees$/, ({ s, me }) => { if (me.role === 'intake') forbid('Intake does not handle payments.'); return act.payees(s); }],
  // One payment, whole: who entered it, who had to sign, who did, and everything written about it
  ['GET', /^\/api\/payments\/([^/]+)$/, ({ s, me, id }) => {
    if (me.role === 'intake') forbid('Intake does not handle payments.');
    const p = s.payments.get(id);
    if (!p) throw new Refusal(404, `There is no payment ${id}.`);
    const r = s.rows.get(p.claimId), f = r ? s.full(p.claimId) : null, short = usdShort(Math.abs(p.amountCents));
    return {
      payment: p, row: r ?? null, limitCents: f?.policy.limitCents ?? null,
      // what had gone out on the claim up to and with this one
      untilCents: (() => {
        // by the day it went out, and within a day as the history has it
        const line = new Map(s.historyOf('claim', p.claimId).filter(h => h.to === 'paid').map(h => [h.field, h.id])), when = (x: Payment) => `${x.paidOn ?? x.date} ${String(line.get(`payment ${x.id}`) ?? 0).padStart(9, '0')} ${x.id}`;
        return (s.paymentsBy.get(p.claimId) ?? []).filter(x => x.status === 'paid' && (p.status !== 'paid' || when(x) <= when(p))).reduce((a, x) => a + x.amountCents, 0);
      })(),
      history: s.historyOf('claim', p.claimId).filter(h => h.field === `payment ${id}` || h.field === `payment ${id} signature`).concat(s.historyOf('payment', id)),
      notes: (s.notesBy.get(p.claimId) ?? []).filter(n => n.text.includes(short)), others: (s.paymentsBy.get(p.claimId) ?? []).filter(x => x.id !== id),
      issues: [...s.issues.values()].filter(i => i.paymentId === id),
      first: ![...s.payments.values()].some(x => x.id !== id && x.status !== 'void' && x.amountCents > 0 && +x.id.slice(1) < +id.slice(1) && x.payee.toLowerCase() === p.payee.toLowerCase()) && !act.belongs(s, p.claimId, p.payee),
    };
  }],
  ['POST', /^\/api\/payments\/([^/]+)\/take-back$/, ({ s, me, id }) => { const p = act.takeBack(s, me, id); return { id: p.id, status: p.status }; }],
  ['POST', /^\/api\/payments\/([^/]+)\/stop$/, ({ s, me, id, body }) => { const p = act.stop(s, me, id, body); return { id: p.id, status: p.status }; }],
  ['GET', /^\/api\/rows\/claims$/, ({ s, me }) => ({ seq: s.seq, rows: [...s.rows.values()].map(r => rowFor(s, me, r)) })],
  ['GET', /^\/api\/rows\/payments$/, ({ s, me }) => {
    if (me.role === 'intake') forbid('Intake does not handle payments.');
    // Over one supervisor's limit, or entered by a supervisor: any other supervisor may sign, so they all see it.
    const otherSigner = (p: Payment) => me.role === 'supervisor' && p.status === 'waiting' && s.claims.has(p.claimId) && (!!p.firstSignedBy || s.people.get(p.enteredBy)!.role === 'supervisor');
    // What a supervisor or an auditor would want to look at twice: a bill paid two times, or split so that nobody had to sign.
    const flags = (p: Payment): string[] => {
      const out: string[] = [], all = (s.paymentsBy.get(p.claimId) ?? []).filter(o => o.status !== 'void' && o.amountCents > 0);
      if (p.status === 'void' || p.amountCents < 0) return out;
      if (all.some(o => o.id !== p.id && o.amountCents === p.amountCents && o.payee === p.payee)) out.push('twice');
      const limit = s.people.get(p.enteredBy)!.limitCents ?? 0;
const alone = all.filter(o => !o.signedBy && o.status === 'paid' && o.enteredBy === p.enteredBy);
      // any seven days with this payment in them in which one person's unsigned payments pass that person's limit
      if (!p.signedBy && p.status === 'paid' && alone.some(first => { const w = alone.filter(o => { const d = daysBetween(first.date, o.date); return d >= 0 && d <= 7; }); return w.length > 1 && w.includes(p) && w.reduce((a, o) => a + o.amountCents, 0) > limit; })) out.push('split');
      return out;
    };
    return { seq: s.seq, rows: [...s.payments.values()].filter(p => teamMay(s, me, p.claimId) || otherSigner(p)).map(p => { const r = s.rows.get(p.claimId); return { ...p, outOn: p.paidOn ?? p.date, flags: flags(p), customer: r?.customer ?? '', office: r?.office ?? '', product: r?.product ?? '', adjusterId: r?.adjusterId ?? null, claimStatus: r?.status ?? null }; }) };
  }],
  ['GET', /^\/api\/rows\/customers$/, ({ s }) => {
    const n = new Map<string, { policies: number; active: number; claims: number; open: number; premium: number }>();
    const of = (id: string) => { let v = n.get(id); if (!v) n.set(id, (v = { policies: 0, active: 0, claims: 0, open: 0, premium: 0 })); return v; };
    for (const p of s.policies.values()) { const v = of(s.person(p.customerId).id); v.policies++; if (policyState(p, s.today) === 'active') { v.active++; v.premium += p.premiumCents; } }
    for (const r of s.rows.values()) { const v = of(r.customerId); v.claims++; if (r.status !== 'closed') v.open++; }
    const also = new Map<string, string>();
    for (const c of s.customers.values()) if (c.mergedInto) also.set(c.mergedInto, c.id);
    return { seq: s.seq, rows: [...s.customers.values()].filter(c => !c.mergedInto).map(c => ({ id: c.id, name: c.name, born: c.born, phone: c.phone, email: c.email, address: c.address, town: c.town, since: c.since, also: also.get(c.id) ?? '', ...of(c.id) })) };
  }],
  ['GET', /^\/api\/rows\/policies$/, ({ s }) => {
    const n = new Map<string, number>();
    for (const r of s.rows.values()) n.set(r.policyId, (n.get(r.policyId) ?? 0) + 1);
    return { seq: s.seq, rows: [...s.policies.values()].map(p => { const c = s.person(p.customerId); return { ...p, customerId: c.id, customer: c.name, town: c.town, claims: n.get(p.id) ?? 0 }; }) };
  }],
  ['GET', /^\/api\/rows\/history$/, ({ s, me }) => {
    if (me.role !== 'auditor' && me.role !== 'supervisor') forbid('The whole history is for supervisors and auditors. Each claim shows its own.');
    return { seq: s.seq, rows: s.historyAll().filter(h => me.role === 'auditor' || h.entity !== 'claim' || s.claims.get(h.entityId)?.office === me.team).map(h => ({ ...h, customer: h.entity === 'claim' ? s.rows.get(h.entityId)?.customer ?? '' : h.entity === 'payment' ? s.payments.get(h.entityId)?.payee ?? '' : s.customers.get(h.entityId)?.name ?? '' })) };
  }],
  ['GET', /^\/api\/history\/check$/, ({ s, me }) => { if (me.role !== 'auditor' && me.role !== 'supervisor') forbid('This is for supervisors and auditors.'); return s.checkHistory(); }],
  ['GET', /^\/api\/issues$/, ({ s, me }) => {
    if (me.role !== 'auditor' && me.role !== 'supervisor') forbid('This is for supervisors and auditors.');
    return [...s.issues.values()].filter(i => me.role === 'auditor' || !i.claimId || s.claims.get(i.claimId)?.office === me.team);
  }],
  ['POST', /^\/api\/issues\/(\d+)\/settle$/, ({ s, me, id, body }) => act.settleIssue(s, me, +id, body)],
  ['GET', /^\/api\/customers\/([^/]+)$/, ({ s, me, id }) => {
    if (!s.customers.has(id)) throw new Refusal(404, `There is no customer ${id}.`);
    const c = s.person(id), also = s.alsoKnownAs(c.id);
    return {
      customer: c, also: also.map(a => ({ id: a.id, name: a.fileName, phone: a.phone, email: a.email, address: a.address, since: a.since })),
      policies: [...s.policies.values()].filter(p => s.person(p.customerId).id === c.id).map(p => ({ ...p, under: p.customerId })),
      claims: [...s.rows.values()].filter(r => r.customerId === c.id).map(r => rowFor(s, me, r)).sort((a, b) => b.reported.localeCompare(a.reported)),
      history: s.historyOf('customer', c.id).concat(...also.map(a => s.historyOf('customer', a.id))),
      issues: [...s.issues.values()].filter(i => i.customerId === c.id || also.some(a => a.id === i.customerId)), canEdit: me.role !== 'auditor',
    };
  }],
  ['POST', /^\/api\/customers$/, ({ s, me, body }) => act.addCustomer(s, me, body)],
  ['POST', /^\/api\/customers\/([^/]+)\/policies$/, ({ s, me, id, body }) => act.addPolicy(s, me, id, body)],
  ['POST', /^\/api\/policies\/([^/]+)\/end$/, ({ s, me, id, body }) => act.endPolicy(s, me, id, body)],
  // What others did on this person's claims since the move, newest first
  ['GET', /^\/api\/news$/, ({ s, me }) => {
    const mine = (id: string) => s.claims.get(id)?.adjusterId === me.id;
    const changes = s.all('SELECT * FROM history WHERE entity = ? AND userId <> ? AND userId <> ? ORDER BY id DESC LIMIT 400', 'claim', 'import', me.id).filter(h => !/^(follow|asked|refused)/.test(h.field) && mine(h.entityId)).slice(0, 12)
      .map(h => ({ claimId: h.entityId, customer: s.rows.get(h.entityId)!.customer, at: h.at, by: h.userId, field: h.field, from: JSON.parse(h.from), to: JSON.parse(h.to), why: h.why }));
    const notes = s.all('SELECT * FROM notes WHERE "by" <> ? AND at >= ? ORDER BY id DESC LIMIT 400', me.id, s.today).filter(n => mine(n.claimId)).slice(0, 12).map(n => ({ claimId: n.claimId, customer: s.rows.get(n.claimId)!.customer, at: n.at, by: n.by, note: n.text }));
    return [...changes, ...notes].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  }],
  ['PATCH', /^\/api\/customers\/([^/]+)$/, ({ s, me, id, body }) => act.patchCustomer(s, me, id, body)],
  ['GET', /^\/api\/last-notes$/, ({ s, me, url }) => Object.fromEntries((url.searchParams.get('ids') ?? '').split(',').slice(0, 50).flatMap(id => { const n = notesFor(s, me, s.notesBy.get(id) ?? []).at(-1); return n ? [[id, { by: n.by, at: n.at, text: n.text }]] : []; }))],
  ['GET', /^\/api\/search$/, ({ s, me, url }) => search(s, me, url.searchParams.get('q') ?? '', Math.min(2500, +(url.searchParams.get('limit') ?? 8) || 8))],
  ['POST', /^\/api\/bulk\/claims$/, ({ s, me, body }) => many(s, body?.items, i => act.patchClaim(s, me, String(i?.id), { ...i?.set, version: i?.version }, act.text(body?.why, 'The reason', 500) || 'Changed together with others', true))],
  ['POST', /^\/api\/bulk\/notes$/, ({ s, me, body }) => many(s, body?.ids, id => act.addNote(s, me, String(id), { text: body.text, followUp: body.followUp, ...(typeof body.key === 'string' ? { key: `${body.key} ${id}` } : {}) }))],
  ['POST', /^\/api\/bulk\/approve$/, ({ s, me, body }) => many(s, body?.ids, id => act.approve(s, me, String(id), { fromReserve: true }))],
  ['POST', /^\/api\/views$/, ({ s, me, body }) => {
    const name = String(body?.name ?? '').trim().slice(0, 60), list = String(body?.list ?? ''), query = String(body?.query ?? '').slice(0, 2000);
    if (!name) rule('Give the view a name.');
    if (!['claims', 'payments', 'customers', 'policies', 'history'].includes(list)) rule('There is no such list.');
    s.run('INSERT INTO views (userId, list, name, query) VALUES (?,?,?,?) ON CONFLICT (userId, list, name) DO UPDATE SET query = excluded.query', me.id, list, name, query);
    return s.all('SELECT id, list, name, query FROM views WHERE userId = ? ORDER BY id', me.id);
  }],
  ['DELETE', /^\/api\/views\/(\d+)$/, ({ s, me, id }) => { s.run('DELETE FROM views WHERE id = ? AND userId = ?', +id, me.id); return s.all('SELECT id, list, name, query FROM views WHERE userId = ? ORDER BY id', me.id); }],
  ['GET', /^\/api\/pulse$/, ({ s, me, url }) => {
    const since = +(url.searchParams.get('since') ?? 0), claim = url.searchParams.get('claim');
    if (claim && s.claims.has(claim)) { let m = s.presence.get(claim); if (!m) s.presence.set(claim, (m = new Map())); m.set(me.id, { at: Date.now(), doing: (url.searchParams.get('doing') ?? '').slice(0, 40) }); }
    const reset = since < s.firstSeq || since > s.seq || (s.changes.length > 0 ? s.changes[0].seq > since + 1 : since !== s.seq);
    const changed = reset ? [] : s.changes.filter(c => c.seq > since);
    const by = new Map(changed.map(c => [c.claim, c.by]));
    return { seq: s.seq, reset, rows: [...by.keys()].filter(id => s.rows.has(id)).map(id => ({ by: by.get(id), row: rowFor(s, me, s.rows.get(id)!) })), viewers: claim ? viewers(s, me, claim) : [] };
  }],
];

const OPEN = new Set(['POST /api/session', 'GET /api/session', 'DELETE /api/session', 'GET /api/people']);

export async function api(req: IncomingMessage, res: ServerResponse, url: URL, ctx: Context) {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  try {
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, ''), s = ctx.store;
    const isFile = req.method === 'POST' && /^\/api\/claims\/[^/]+\/files$/.test(path);
    if (isFile && !ctx.me) throw new Refusal(401, 'Sign in first.');
    const body = req.method === 'GET' ? undefined : isFile ? await readBytes(req, act.FILE_MAX + 1) : await readBody(req);
    const call = `${req.method} ${path}`;
    if (OPEN.has(call)) {
      if (call === 'GET /api/people') return send(200, { today: s.today, people: [...s.people.values()].filter(p => !p.left).map(p => ({ id: p.id, name: p.name, role: p.role, team: p.team })), open: Object.fromEntries([...s.people.keys()].map(id => [id, [...s.rows.values()].filter(r => r.adjusterId === id && r.status !== 'closed').length])) });
      if (call === 'DELETE /api/session') { ctx.signIn(null); return send(200, { ok: true }); }
      if (call === 'POST /api/session') {
        const p = typeof body?.userId === 'string' ? s.people.get(body.userId) : undefined;
        if (!p) throw new Refusal(401, 'There is nobody with that login.');
        if (p.left) throw new Refusal(403, `${p.name} no longer works here.`);
        ctx.signIn(p);
        return send(200, { userId: p.id, name: p.name, role: p.role, team: p.team });
      }
      if (!ctx.me) throw new Refusal(401, 'Sign in first.');
      return send(200, { userId: ctx.me.id, name: ctx.me.name, role: ctx.me.role, team: ctx.me.team });
    }
    if (!ctx.me) throw new Refusal(401, 'Sign in first.');
    // Two tabs share one cookie. A page says who it thinks it is, so that nothing is ever done in somebody else's name.
    const thinks = req.headers['x-user'];
    if (typeof thinks === 'string' && thinks !== ctx.me.id) throw new Refusal(409, `This browser has been signed in as ${ctx.me.name} in another tab. Nothing was sent.`, { signedInAs: ctx.me.id });
    let known = false;
    for (const [method, re, fn] of routes) {
      const m = re.exec(path);
      if (!m) continue;
      known = true;
      if (method !== req.method) continue;
      const out = fn({ s, me: ctx.me, body, id: m[1], url, ctx });
      if (!(out instanceof Raw)) return send(200, out);
      // Photos and PDFs open in the browser, anything else is saved; none of it may run as a page of ours.
      const inline = /^image\/(jpeg|png|gif|webp)$|^application\/pdf$/.test(out.type);
      res.writeHead(200, { 'content-type': out.type, 'content-length': out.data.byteLength, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', ...(inline ? {} : { 'content-security-policy': "default-src 'none'; sandbox" }), 'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(out.name).replace(/['()*]/g, x => '%' + x.charCodeAt(0).toString(16))}` });
      return res.end(out.data);
    }
    if (known) { if (ctx.me.role === 'auditor' && req.method !== 'GET') forbid('Auditors read everything and change nothing.'); return send(405, { error: 'That cannot be done here.' }); }
    throw new Refusal(404, 'There is nothing at this address.');
  } catch (e) {
    if (e instanceof Refusal) return send(e.status, { error: e.message, ...e.extra });
    if (e instanceof URIError) return send(400, { error: 'That address makes no sense.' });
    console.error(e);
    send(500, { error: 'Something broke on our side. Nothing was saved.' });
  }
}
async function readBytes(req: IncomingMessage, most: number): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  // Too much is read to its end and dropped, so that the browser gets the answer and not a broken connection.
  for await (const p of req) { size += p.length; if (size <= most) parts.push(p); }
  if (size > most) throw new Refusal(422, `That is ${Math.round(size / 1048576)} MB, which is too much at once.`);
  return Buffer.concat(parts);
}
async function readBody(req: IncomingMessage): Promise<any> {
  const bytes = await readBytes(req, 2_000_000);
  if (!bytes.length) return {};
  try { return JSON.parse(bytes.toString('utf8')); } catch { throw new Refusal(400, 'That is not JSON.'); }
}
