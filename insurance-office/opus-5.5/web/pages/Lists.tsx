import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ClaimRow } from '../../shared/types.ts';
import { usd, usdShort } from '../../shared/money.ts';
import { addDays } from '../../shared/dates.ts';
import { get, newKey, post } from '../lib/api.ts';
import { go, query } from '../lib/router.ts';
import { cue } from '../lib/sound.ts';
import { claimById, claims, loadRows, me, nameOf, openFrom, peekRows, people, pulse, recovered, roomy, say, sayError, sayPaid, seq, signPause, today } from '../lib/store.ts';
import { List, readQuery, type ListDef, type Preset } from '../ui/List.tsx';
import { claimColumns, claimFacets, claimText, customerColumns, customerFacets, customerText, LIVE, paymentColumns, paymentFacets, paymentText, policyColumns, policyFacets, policyText, type CustomerRow, type PaymentRow, type PolicyRow } from '../lists.tsx';
import { Button, Dialog, Field, useFocus } from '../ui/bits.tsx';
import { PickAdjuster, FollowUp } from '../ui/forms.tsx';
import { useKeys } from '../lib/keys.ts';
import { NewCustomer } from './Customer.tsx';

export function ClaimsPage() {
  const p = me.value!, team = encodeURIComponent(p.team ?? '');
  const own = p.role === 'adjuster' ? `adjuster=${p.id}&` : p.role === 'supervisor' ? `office=${team}&` : '';
  const presets: Preset[] = p.role === 'intake' ? [
    { name: 'To hand on', query: 'status=new&adjuster=-&sort=-age' }, { name: 'New', query: 'status=new&sort=-age' }, { name: 'All open', query: LIVE }, { name: 'Everything', query: 'q=' },
  ] : [
    { name: p.role === 'adjuster' ? 'My open claims' : p.role === 'supervisor' ? `Open in ${p.team}` : 'Open claims', query: `${own}${LIVE}` },
    { name: 'Overdue', query: `${own}${LIVE}&overdue=yes` },
    ...(p.role !== 'adjuster' ? [{ name: 'Nobody has it', query: `${own}${LIVE}&step=assign,owner` }] : [{ name: 'Ready to pay', query: `${own}step=pay` }]),
    { name: 'Waiting for a signature', query: `${own}${LIVE}&money=waiting` },
    { name: 'Not covered', query: `${own}${LIVE}&covered=no` },
    { name: 'Ready to close', query: `${own}step=close,below` },
    ...(p.role === 'auditor' ? [{ name: 'Paid, not covered', query: 'covered=no&money=paid' }] : []),
    { name: 'Closed', query: `${own}status=closed&sort=-last` },
    { name: p.role === 'auditor' ? 'Everything' : 'All offices', query: 'q=' },
  ];
  const losses = query.value.has('lossyear');
  const columns = useMemo(() => claimColumns(losses), [p.id, today.value, roomy.value, losses]);
  const [job, setJob] = useState<{ kind: 'hand' | 'note' | 'close'; rows: ClaimRow[]; clear: () => void; keep: (ids: string[]) => void } | null>(null);
  const def: ListDef<ClaimRow> = {
    id: 'claims', noun: ['claim', 'claims'], rows: claims.value, idOf: r => r.id, columns, facets: claimFacets, text: claimText, presets, start: presets[0].query + (presets[0].query.includes('sort') ? '' : '&sort=-step'),
    open: (r, ids, label) => openFrom(ids, label, `/claims?${query.value}`, r.id),
    tone: r => r.status === 'closed' && 'gone',
    many: p.role === 'auditor' ? undefined : (rows, clear, keep) => {
      const start = (kind: 'hand' | 'note' | 'close') => setJob({ kind, rows, clear, keep });
      const hand = p.role !== 'adjuster', close = p.role !== 'intake';
      return {
        keys: [...(hand ? [{ key: 'a', label: 'Hand on', run: () => start('hand'), bar: true }] : []), { key: 'n', label: 'Note', run: () => start('note'), bar: true }, ...(close ? [{ key: 'c', label: 'Close', run: () => start('close'), bar: true }] : [])],
        bar: <>{p.role !== 'intake' && <span class="dim">{usd(rows.reduce((a, r) => a + (r.reserveCents ?? 0), 0))} set aside</span>}{hand && <Button k="a" onClick={() => start('hand')}>Hand to…</Button>}<Button k="n" onClick={() => start('note')}>Note on all…</Button>{close && <Button k="c" onClick={() => start('close')}>Close…</Button>}</>,
      };
    },
  };
  return <><List def={def} />{job && <Many {...job} done={() => setJob(null)} />}</>;
}

interface Result { done: number; refused: number; results: { id: string; ok: boolean; status?: string; error?: string }[] }
/** The same change on many claims. Each goes through the same rules as one alone, and those that are refused say why and stay picked. */
function Many({ kind, rows, clear, keep, done }: { kind: 'hand' | 'note' | 'close'; rows: ClaimRow[]; clear: () => void; keep: (ids: string[]) => void; done: () => void }) {
  const key = useRef(newKey());
  const [busy, setBusy] = useState(false), [result, setResult] = useState<Result | null>(null), going = useRef(false);
  const finish = async (r: Result, text: string, undo?: () => void) => {
    await pulse();
    setBusy(false);
    if (r.refused) { setResult(r); keep(r.results.filter(x => !x.ok).map(x => x.id)); if (r.done) say(text, { action: undo ? { label: 'Undo', run: undo } : undefined }); }
    else { say(text, { action: undo ? { label: 'Undo', run: undo } : undefined }); clear(); done(); }
  };
  const run = async (path: string, body: unknown, text: (n: number, ok: Set<string>) => string, undo?: (ok: Set<string>) => void) => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    try { const r = await post<Result>(path, body); const ok = new Set(r.results.filter(x => x.ok).map(x => x.id)); await finish(r, text(r.done, ok), undo && ok.size ? () => undo(ok) : undefined); } catch (e) { setBusy(false); sayError(e); } finally { going.current = false; }
  };
  if (result) return <Dialog title={`${result.done} done, ${result.refused} refused`} onClose={done} width={620}><ul class="refused">{result.results.filter(x => !x.ok).map(x => <li><b class="num">{x.id}</b> {claimById.value.get(x.id)?.customer}<span>{x.error}</span></li>)}</ul>
    <p class="dim">The refused ones are unchanged and still picked.</p><footer><Button kind="main" onClick={done}>All right</Button></footer></Dialog>;
  const n = rows.length;
  if (kind === 'note') return <NoteMany n={n} one={n === 1 ? `${rows[0].id}, ${rows[0].customer}` : null} busy={busy} done={done} run={(text, followUp) => run('/api/bulk/notes', { ids: rows.map(r => r.id), text, key: key.current, ...(followUp ? { followUp } : {}) }, k => `Note written on ${k} ${k === 1 ? 'claim' : 'claims'}.`)} />;
  if (kind === 'close') {
    return <CloseMany rows={rows} busy={busy} done={done} run={(open, why) => run('/api/bulk/claims', { items: open.map(r => ({ id: r.id, version: r.version, set: { status: 'closed' } })), why }, k => `${k} ${k === 1 ? 'claim' : 'claims'} closed.`)} />;
  }
  return <HandMany rows={rows} busy={busy} done={done} run={(to, why) => {
    const before = new Map(rows.map(r => [r.id, r.adjusterId]));
    const moved = rows.filter(r => to.get(r.id) && to.get(r.id) !== r.adjusterId);
    // A claim cannot go back to somebody who has left, so those stay where they were put.
    const back = moved.filter(r => !before.get(r.id) || !people.value.get(before.get(r.id)!)?.left);
    void run('/api/bulk/claims', { items: moved.map(r => ({ id: r.id, version: r.version, set: { adjusterId: to.get(r.id) } })), why }, (k, ok) => {
      const got = new Map<string, number>();
      for (const r of moved) if (ok.has(r.id)) got.set(to.get(r.id)!, (got.get(to.get(r.id)!) ?? 0) + 1);
      const stay = rows.length - moved.length;
      return `${k} ${k === 1 ? 'claim' : 'claims'} handed to ${got.size === 1 ? nameOf([...got.keys()][0]) : [...got].map(([id, x]) => `${nameOf(id).split(' ')[0]} (${x})`).join(', ')}.${stay ? ` ${stay} ${stay === 1 ? 'stays' : 'stay'} where ${stay === 1 ? 'it is' : 'they are'}.` : ''}`;
    }, me.value!.role === 'supervisor' && back.length ? async ok => {
      const goes = back.filter(x => ok.has(x.id));
      try {
        const r = await post<Result>('/api/bulk/claims', { items: goes.map(x => ({ id: x.id, version: claimById.value.get(x.id)!.version, set: { adjusterId: before.get(x.id) ?? null } })) });
        await pulse();
        const stay = moved.filter(x => ok.has(x.id)).length - goes.length;
        say(`${r.done} went back.${r.refused ? ` ${r.refused} could not.` : ''}${stay ? ` ${stay} stayed, because ${nameOf(before.get(moved.find(x => !back.includes(x))!.id))} has left.` : ''}`, { tone: r.refused ? 'no' : 'ok' });
      } catch (e) { sayError(e); }
    } : undefined);
  }} />;
}
function CloseMany({ rows, busy, done, run }: { rows: ClaimRow[]; busy: boolean; done: () => void; run: (open: ClaimRow[], why: string) => void }) {
  const [why, setWhy] = useState(''), ref = useFocus<HTMLInputElement>();
  const open = rows.filter(r => r.status !== 'closed'), owed = open.filter(r => r.leftCents), waiting = open.filter(r => r.waitingCents).length, untouched = open.filter(r => r.step.code === 'call' || r.step.code === 'assign').length;
  const need = owed.length > 0 || untouched > 0, n = (k: number, one: string, more: string) => `${k} ${k === 1 ? one : more}`;
  return <Dialog title={open.length === 1 ? `Close ${open[0].id}, ${open[0].customer}` : `Close ${open.length} claims`} onClose={done}><form onSubmit={e => { e.preventDefault(); if (!busy && open.length && (!need || why.trim())) run(open, why.trim()); }}><div class="say">
    {waiting > 0 && <p class="warn-line">{n(waiting, 'has a payment', 'have payments')} waiting for a signature and will be refused.</p>}
    {owed.length > 0 && <p class="warn-line">{usdShort(owed.reduce((a, r) => a + r.leftCents!, 0))} is still owed on {owed.length} of them.</p>}
    {untouched > 0 && <p class="warn-line">On {untouched} of them nobody has reached the customer yet.</p>}
    <p>{usd(open.reduce((a, r) => a + (r.reserveCents ?? 0), 0))} set aside goes back to zero. Each claim can be opened again.</p></div>
    <Field label={need ? 'Why they are closed all the same' : 'Why, if there is something to say'}><input ref={ref} value={why} onInput={e => setWhy(e.currentTarget.value)} /></Field>
    <footer><Button kind="main" type="submit" disabled={busy || !open.length || need && !why.trim()} k="Enter">Close {open.length}</Button><Button kind="quiet" onClick={done}>Cancel</Button></footer></form></Dialog>;
}
function NoteMany({ n, one, busy, done, run }: { n: number; one: string | null; busy: boolean; done: () => void; run: (text: string, followUp: string | null) => void }) {
  const ref = useFocus<HTMLTextAreaElement>(), [text, setText] = useState(''), [day, setDay] = useState<string | null>(null);
  return <Dialog title={one ? `Note on ${one}` : `The same note on ${n} claims`} onClose={done}><form onSubmit={e => { e.preventDefault(); if (text.trim()) run(text, day); }}>
    <Field label="Note"><textarea ref={ref} rows={4} value={text} onInput={e => setText(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (text.trim()) run(text, day); } }} placeholder="Storm letter of December 2 sent to everybody on the lake road." /></Field>
    {me.value!.role !== 'intake' && <FollowUp day={day} onDay={setDay} />}
    <footer><Button kind="main" type="submit" disabled={busy || !text.trim()} k="ctrl+Enter">Write it on {n}</Button><Button kind="quiet" onClick={done}>Cancel</Button></footer></form></Dialog>;
}
function HandMany({ rows, busy, done, run }: { rows: ClaimRow[]; busy: boolean; done: () => void; run: (to: Map<string, string>, why: string) => void }) {
  const [who, setWho] = useState<string | null>(null);
  const offices = [...new Set(rows.map(r => r.office))];
  const team = useMemo(() => [...people.value.values()].filter(p => p.role === 'adjuster' && !p.left && offices.includes(p.team!)).map(p => ({ ...p, open: claims.value.filter(r => r.adjusterId === p.id && r.status !== 'closed').length })).sort((a, b) => a.open - b.open), [rows]);
  const plan = useMemo(() => {
    const to = new Map<string, string>();
    // a claim stays with its own office, so one person gets those that can be theirs
    if (who && who !== 'even' && who !== 'level') for (const r of rows) if (r.office === people.value.get(who)?.team) to.set(r.id, who);
    if (who === 'even') {
      // The same number each, never back to the one it comes from. The claims with the most still to pay go to whoever may pay the most.
      for (const office of offices) {
        const list = rows.filter(r => r.office === office).sort((a, b) => (b.leftCents ?? 0) - (a.leftCents ?? 0)), from = new Set(list.map(r => r.adjusterId));
        let others = team.filter(p => p.team === office && !from.has(p.id));
        if (!others.length) others = team.filter(p => p.team === office);
        const quota = new Map(others.map((p, i) => [p.id, Math.floor(list.length / others.length) + (i < list.length % others.length ? 1 : 0)]));
        const strongest = [...others].sort((a, b) => (b.limitCents ?? 0) - (a.limitCents ?? 0));
        for (const r of list) { const p = strongest.find(x => quota.get(x.id)! > 0); if (p) { to.set(r.id, p.id); quota.set(p.id, quota.get(p.id)! - 1); } }
      }
    }
    if (who === 'level') { // each to whoever has the fewest at that moment
      const load = new Map(team.map(p => [p.id, p.open]));
      for (const r of rows) if (r.adjusterId && load.has(r.adjusterId) && r.status !== 'closed') load.set(r.adjusterId, load.get(r.adjusterId)! - 1);
      for (const r of [...rows].sort((a, b) => b.step.urgency - a.step.urgency)) { const best = team.filter(p => p.team === r.office).sort((a, b) => load.get(a.id)! - load.get(b.id)!)[0]; if (best) { to.set(r.id, best.id); load.set(best.id, load.get(best.id)! + 1); } }
    }
    return to;
  }, [who, rows]);
  const gets = new Map<string, number>(), over = new Map<string, number>(), [why, setWhy] = useState('');
  for (const v of plan.values()) gets.set(v, (gets.get(v) ?? 0) + 1);
  if (me.value!.role !== 'intake') for (const r of rows) { const p = people.value.get(plan.get(r.id) ?? ''); if (p && (r.leftCents ?? 0) > (p.limitCents ?? 0)) over.set(p.id, (over.get(p.id) ?? 0) + 1); }
  const auto = who === 'even' || who === 'level';
  return <Dialog title={rows.length === 1 ? `Hand ${rows[0].id}, ${rows[0].customer}, to` : `Hand ${rows.length} claims to`} onClose={done} width={660}>
    <PickAdjuster team={team} value={who} onPick={setWho} even={rows.length > 1} gets={who ? gets : undefined} over={over} onEnter={() => who && plan.size && run(plan, why.trim())} />
    <Field label="Why, if it should be in the history"><input value={why} onInput={e => setWhy(e.currentTarget.value)} placeholder="Grace has too many" /></Field>
    {who && plan.size < rows.length && <p class="warn-line"><span>{rows.length - plan.size} of these belong to another office and stay where they are. A claim stays with its own office.</span></p>}
    <footer><Button kind="main" disabled={busy || !who || !plan.size} k="Enter" onClick={() => run(plan, why.trim())}>{auto ? `Hand out ${plan.size}` : who ? `Hand ${plan.size} to ${nameOf(who)}` : 'Choose somebody'}</Button><Button kind="quiet" onClick={done}>Cancel</Button></footer></Dialog>;
}

/** Lists that come whole from the server once and are then filtered here. */
export function useRows<T>(list: string): T[] | null {
  const [rows, setRows] = useState<T[] | null>(() => peekRows(list));
  useEffect(() => { let on = true; loadRows(list).then(r => { if (on) setRows(r as T[]); }).catch(sayError); return () => { on = false; }; }, [list, seq.value, recovered.value]);
  return rows;
}
const Loading = () => <div class="loading" aria-busy="true" />;

export function PaymentsPage() {
  const p = me.value!, rows = useRows<PaymentRow>('payments');
  const [busy, setBusy] = useState(false);
  if (!rows) return <Loading />;
  const sign = async (picked: PaymentRow[], clear: () => void) => {
    if (busy || signPause()) return;
    signPause(true);
    setBusy(true);
    try {
      const w = picked.filter(x => x.status === 'waiting');
      const r = await post<Result>('/api/bulk/approve', { ids: w.map(x => x.id) });
      await pulse();
      if (r.refused) say(`${r.refused} could not be signed. ${r.results.find(x => !x.ok)!.error}`, { tone: 'no' });
      if (r.done) { const out = r.results.filter(x => x.status === 'paid').map(x => x.id), half = r.done - out.length; cue('money'); (out.length ? sayPaid : (t: string) => say(t))(`${out.length} signed, ${usd(w.filter(x => out.includes(x.id)).reduce((a, x) => a + x.amountCents, 0))} has gone out.${half ? ` ${half} over your limit ${half === 1 ? 'waits' : 'wait'} for another supervisor.` : ''}`, out); clear(); }
    } catch (e) { sayError(e); } finally { setBusy(false); }
  };
  const year = today.value.slice(0, 4), month = today.value.slice(0, 7), last = addDays(`${month}-01`, -1).slice(0, 7);
  const def: ListDef<PaymentRow> = {
    id: 'payments', noun: ['payment', 'payments'], rows, idOf: x => x.id, columns: paymentColumns.filter(c => (p.role === 'auditor' || c.id !== 'office') && (c.id !== 'memo' || rows.some(x => x.memo))), facets: paymentFacets, text: paymentText,
    presets: [{ name: 'Waiting for a signature', query: 'status=waiting&sort=date' }, { name: 'Last month', query: `status=paid&month=${last}` }, { name: `Paid in ${year}`, query: `status=paid&year=${year}` }, { name: 'Came back', query: 'kind=in' }, { name: 'Stopped', query: 'status=void' }, { name: 'Everything', query: 'q=' }],
    start: p.role === 'supervisor' ? 'status=waiting&sort=date' : 'q=&sort=-date', tone: x => x.status === 'void' && 'gone',
    open: (x, ids, label) => { if (p.role === 'auditor') { go(`/payments/${x.id}`); return; } const byId = new Map(rows.map(r => [r.id, r.claimId])); if (!x.claimStatus) { say(`Claim ${x.claimId} is not in the old file. This payment is all there is of it.`, { tone: 'no' }); return; } openFrom([...new Set(ids.map(i => byId.get(i)!))].filter(c => claimById.value.has(c)), label, `/payments?${query.value}`, x.claimId); },
    many: p.role === 'supervisor' ? (picked, clear) => ({ keys: [{ key: 's', label: 'Sign', run: () => void sign(picked, clear), bar: true }], bar: <><span class="dim">{usd(picked.filter(x => x.status === 'waiting').reduce((a, x) => a + x.amountCents, 0))} waiting</span><Button kind="main" k="s" disabled={busy || !picked.some(x => x.status === 'waiting')} onClick={() => void sign(picked, clear)}>Sign {picked.filter(x => x.status === 'waiting').length}</Button></> }) : undefined,
  };
  return <List def={def} />;
}

export function CustomersPage() {
  const [adding, setAdding] = useState(false), files = me.value!.role === 'intake' || me.value!.role === 'supervisor';
  useKeys(files ? [{ key: 'u', label: 'New customer', run: () => setAdding(true), bar: true }] : [], { title: 'Customers' });
  const all = useRows<CustomerRow>('customers'), like = query.value.get('like'), [ids, setIds] = useState<Set<string> | null>(null);
  // Found with the same search as everywhere else, so that "all 16 like this" are those 16.
  useEffect(() => { if (!like) { setIds(null); return; } let on = true; get(`/api/search?limit=2500&q=${encodeURIComponent(like)}`).then(r => { if (on) setIds(new Set(r.customers.map((c: any) => c.id))); }).catch(sayError); return () => { on = false; }; }, [like, seq.value]);
  const rows = useMemo(() => all && like ? ids ? all.filter(c => ids.has(c.id)) : null : all, [all, ids, like]);
  if (!rows) return <Loading />;
  const columns = me.value!.role === 'intake' ? customerColumns.filter(c => c.id !== 'premium') : customerColumns;
  return <>{adding && <NewCustomer name="" close={() => setAdding(false)} done={id => { setAdding(false); go(`/customers/${id}`); }} />}<List def={{ id: 'customers', head: <>{like && <span class="seal">Like “{like}” <a class="link" href="/customers">Everybody</a></span>}{files && <Button kind="quiet" k="u" onClick={() => setAdding(true)}>New customer</Button>}</>, noun: ['customer', 'customers'], rows, idOf: c => c.id, columns, facets: customerFacets, text: customerText, start: 'q=&sort=name',
    presets: [{ name: 'Everybody', query: 'q=' }, { name: 'With open claims', query: 'open=one,more&sort=-open' }, { name: 'Were entered twice', query: 'twice=yes' }], open: c => go(`/customers/${c.id}`) }} /></>;
}
export function PoliciesPage() {
  const rows = useRows<PolicyRow>('policies'), now = today.value;
  const year = readQuery(query.value).facets.counted?.at(-1) ?? null;
  const facets = useMemo(() => policyFacets(now), [now]), columns = useMemo(() => policyColumns(year && me.value!.role !== 'intake' ? year : null, now), [year, now]);
  if (!rows) return <Loading />;
  return <List def={{ id: 'policies', noun: ['policy', 'policies'], rows, idOf: p => p.id, columns, facets, text: policyText, start: 'state=active&sort=customer',
    presets: [{ name: 'Active', query: 'state=active' }, { name: 'Ended', query: 'state=ended&sort=-end' }, { name: 'Boats', query: 'state=active&product=BOAT' }, { name: 'Everything', query: 'q=' }], open: p => go(`/customers/${p.customerId}?policy=${p.id}`), tone: p => !!p.end && p.end < now && 'gone' }} />;
}
