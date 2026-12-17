// Things done to one claim or to many: hand over, note, diary, close, sign. Same doors for both.
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ClaimRow, PaymentRow } from '../shared/model.ts';
import { maySign, payWarnings, STEP_GROUP } from '../shared/rules.ts';
import { addDays, day, dayLong, isDay, plural, usd, weekdayName } from '../shared/format.ts';
import { newKey, post } from './api.ts';
import { changed, loadFindings, nameOf, store } from './store.ts';
import { Button, complain, Dialog, Field, Icon, Picker, toast, useBusy } from './ui.tsx';
import type { Pick } from './ui.tsx';

// ---- one thing on top at a time
let overlay: ReactNode = null;
export const getOverlay = () => overlay;
export function show(n: ReactNode) { overlay = n; changed(); }
export function hide() { overlay = null; changed(); }

interface BulkAnswer { done: number; refused: { id: string; error: string }[]; results: { id: string; ok: boolean; version?: number }[] }
export async function bulk(action: string, rows: { id: string; version?: number }[], extra: Record<string, unknown>): Promise<BulkAnswer> {
  return post<BulkAnswer>('/api/bulk', { action, items: rows.map((r) => ({ id: r.id, version: r.version })), ...extra });
}
function answer(a: BulkAnswer, said: (n: number) => ReactNode, undo?: () => void) {
  if (a.done) toast(said(a.done), 'ok', undo ? { label: 'Undo', run: undo } : undefined);
  if (a.refused.length === 1) toast(a.refused[0].error, 'bad');
  else if (a.refused.length) show(<Dialog title={`${plural(a.refused.length, 'row')} turned down`} onClose={hide} foot={<Button kind="main" onClick={hide}>All right</Button>}><p>{a.done ? `The other ${a.done} went through.` : 'Nothing was changed.'}</p><ul className="refused">{a.refused.map((r) => <li key={r.id}><b>{r.id}</b> {r.error}</li>)}</ul></Dialog>);
}
/** Takes back what was just done to these rows, each by itself, unless somebody has touched it since. */
const takeBack = (a: BulkAnswer, said: string) => async () => { try { const b = await bulk('undo', a.results.filter((r) => r.ok), {}); answer(b, (n) => (n === 1 ? said : `${said} All ${n}.`)); } catch (e) { complain(e); } };
const fresh = (rows: ClaimRow[]) => rows.map((r) => store.claims.byId.get(r.id) ?? r);

export function assign(rows: ClaimRow[]) {
  const offices = [...new Set(rows.map((r) => r.office))];
  const all = store.claims.rows ?? [];
  const items: Pick[] = [...store.people.values()].filter((p) => p.role === 'ADJUSTER' && !p.left && offices.includes(p.team!)).map((p) => {
    const theirs = all.filter((c) => c.adjusterId === p.id && c.status !== 'closed'); const late = theirs.filter((c) => c.step.late > 0).length;
    return { id: p.id, label: p.name, text: p.name, group: offices.length > 1 ? p.team! : undefined, on: rows.length === 1 && rows[0].adjusterId === p.id, hint: store.me?.role === 'INTAKE' ? `${theirs.length} open` : `${theirs.length} open, ${late} late`, n: theirs.length };
  }).sort((a, b) => (a.group ?? '').localeCompare(b.group ?? '') || a.n - b.n);
  if (rows.length > 1 && items.length > 1) items.unshift({ id: '*', label: 'Spread them over the team', text: 'Spread them over the team evenly', hint: 'lightest desks first', group: offices.length > 1 ? 'Every office' : undefined, n: -1 } as Pick & { n: number });
  show(<Picker title={rows.length === 1 ? `Hand ${rows[0].id} to` : `Hand ${rows.length} claims to`} items={items} onClose={hide} onPick={async (id) => {
    hide();
    try {
      if (id === '*') return show(<Spread rows={rows} />);
      const a = await bulk('assign', fresh(rows), { adjusterId: id }); const ok = new Set(a.results.filter((r) => r.ok).map((r) => r.id));
      answer(a, (n) => <>{n === 1 ? <b>{rows.find((r) => ok.has(r.id))!.id}</b> : <b>{n} claims</b>} handed to {nameOf(id)}.</>, takeBack(a, 'Handed back.'));
    } catch (e) { complain(e); }
  }} />);
}

/** A proposal: each claim to whoever has the least on the desk at that moment, late ones counting double. Nothing moves before somebody has looked at it. */
function plan(rows: ClaimRow[]): Map<string, string> {
  const load = new Map<string, number>(); for (const p of store.people.values()) if (p.role === 'ADJUSTER' && !p.left) load.set(p.id, 0);
  for (const c of store.claims.rows ?? []) if (c.adjusterId && c.status !== 'closed' && load.has(c.adjusterId) && !rows.some((r) => r.id === c.id)) load.set(c.adjusterId, load.get(c.adjusterId)! + (c.step.late > 0 ? 2 : 1));
  const out = new Map<string, string>();
  for (const r of [...rows].sort((a, b) => b.step.heat - a.step.heat)) { const to = [...load].filter(([id]) => store.people.get(id)!.team === r.office).sort((a, b) => a[1] - b[1])[0]?.[0]; if (!to) continue; load.set(to, load.get(to)! + 6); out.set(r.id, to); }
  return out;
}
function Spread({ rows }: { rows: ClaimRow[] }) {
  const [to, setTo] = useState(() => plan(rows)); const [busy, run] = useBusy(); const count = new Map<string, number>(); for (const id of to.values()) count.set(id, (count.get(id) ?? 0) + 1);
  const hand = () => run(async () => {
    const all: BulkAnswer = { done: 0, refused: [], results: [] }; for (const [who, list] of Map.groupBy(rows.filter((r) => to.has(r.id)), (r) => to.get(r.id)!)) { const a = await bulk('assign', fresh(list), { adjusterId: who }); all.done += a.done; all.refused.push(...a.refused); all.results.push(...a.results); }
    hide(); answer(all, (n) => <><b>{plural(n, 'claim')}</b> handed out: {[...count].map(([id, k]) => `${nameOf(id).split(' ')[0]} ${k}`).join(', ')}.</>, takeBack(all, 'Handed back.'));
  });
  const crew = (office: string) => [...store.people.values()].filter((p) => p.role === 'ADJUSTER' && !p.left && p.team === office);
  return <Dialog title={`Spread ${rows.length} claims over the team`} wide go onClose={hide} foot={<><Button kind="main" k="↵" disabled={busy} onClick={hand}>Hand them out like this</Button><Button onClick={hide}>Not yet</Button></>}><p>Shared out by how much each has now: {[...count].map(([id, k]) => `${nameOf(id)} ${k}`).join(', ')}. Change any line first.</p>
    <table className="mini spread"><tbody>{rows.map((r) => { const p = store.people.get(to.get(r.id) ?? ''); return <tr key={r.id}><td><b className="id">{r.id}</b></td><td>{r.customer}</td><td>{STEP_GROUP[r.step.key] === STEP_GROUP.assign ? r.what.split('. ')[0] : r.step.text.replace(/ \$[\d,.]+\??$/, '')}</td><td className="num">{p && (r.toPayCents ?? 0) > (p.limitCents ?? 0) && <small className="warn-text">over {p.name.split(' ')[0]}’s limit</small>}</td><td className="num">{r.toPayCents ? usd(r.toPayCents) : ''}</td><td><select aria-label={`Who gets ${r.id}`} value={to.get(r.id)} onChange={(e) => setTo(new Map(to).set(r.id, e.target.value))}>{crew(r.office).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td></tr>; })}</tbody></table></Dialog>;
}

export function writeNote(rows: ClaimRow[], start = '') { show(<NoteDialog rows={rows} start={start} />); }
function NoteDialog({ rows, start }: { rows: ClaimRow[]; start: string }) {
  const [text, setText] = useState(start); const [busy, run] = useBusy(); const [key] = useState(newKey);
  const save = () => run(async () => { const a = await bulk('note', rows, { text, key }); hide(); answer(a, (n) => (n === 1 ? `Note added to ${rows[0].id}.` : `Note added to ${n} claims.`)); });
  return <Dialog title={rows.length === 1 ? `Note on ${rows[0].id}, ${rows[0].customer}` : `The same note on ${rows.length} claims`} onClose={hide} foot={<><Button kind="main" k="Ctrl ↵" disabled={busy || !text.trim()} onClick={save}>Add the note</Button><Button onClick={hide}>Leave it</Button></>}>
    <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (text.trim()) void save(); } }} placeholder="What happened, in your own words" aria-label="Note" />
    <p className="dim">Notes stay as they are written. Nobody can change one later.</p></Dialog>;
}

export function diary(rows: ClaimRow[]) { show(<DiaryDialog rows={rows} />); }
function DiaryDialog({ rows }: { rows: ClaimRow[] }) {
  const t = store.today; const one = rows.length === 1 ? rows[0] : null;
  const [date, setDate] = useState(one?.followUp && one.followUp >= t ? one.followUp : addDays(t, 7)); const [why, setWhy] = useState(one?.followUpWhy ?? ''); const [busy, run] = useBusy();
  const quick: [string, string][] = [['Tomorrow', addDays(t, 1)], ['In 3 days', addDays(t, 3)], ['In a week', addDays(t, 7)], ['In two weeks', addDays(t, 14)], ['In a month', addDays(t, 30)]];
  const reason = useRef<HTMLInputElement>(null); const day1 = useRef<HTMLInputElement>(null);
  const save = () => run(async () => { const a = await bulk('followUp', fresh(rows), { followUp: date, followUpWhy: why }); hide(); answer(a, (n) => `${n === 1 ? rows[0].id + ' is' : n + ' claims are'} in the diary for ${weekdayName(date)}, ${day(date, t)}.`, takeBack(a, 'Out of the diary again.')); });
  return <Dialog title={one ? `Put ${one.id} in the diary` : `Put ${rows.length} claims in the diary`} onClose={hide} foot={<><Button kind="main" k="↵" disabled={busy || !isDay(date) || date < t} onClick={save}>Put it in</Button><Button onClick={hide}>Leave it</Button></>}>
    <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="quick">{quick.map(([n, d]) => <button type="button" key={n} className={d === date ? 'chip on' : 'chip'} onClick={() => { setDate(d); day1.current?.focus(); }}>{n}</button>)}</div>
      <Field label="Look again on" hint={isDay(date) ? dayLong(date) : 'Not a date'} bad={isDay(date) && date < t ? 'That day has gone' : null}><input ref={day1} data-first type="date" min={t} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Waiting for"><input ref={reason} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="The roofer's estimate" maxLength={200} /></Field>
      <div className="quick">{['The bill', 'The estimate', 'Parts', 'A permit', 'The customer', 'The other insurer'].map((n) => <button type="button" key={n} className={why === `Waiting for ${n.charAt(0).toLowerCase()}${n.slice(1)}.` ? 'chip on' : 'chip'} onClick={() => { setWhy(`Waiting for ${n.charAt(0).toLowerCase()}${n.slice(1)}.`); reason.current?.focus(); }}>{n}</button>)}</div>
      <button hidden type="submit" />
    </form></Dialog>;
}

export function closeMany(rows: ClaimRow[]) {
  if (rows.length === 1 && (rows[0].waitingCents ?? 0) > 0) { show(<Dialog title={`${rows[0].id} can't close yet`} onClose={hide} foot={<Button kind="main" onClick={hide}>All right</Button>}><p>{usd(rows[0].waitingCents)} is still waiting for a second signature. It has to be signed or taken back first.</p></Dialog>); return; }
  show(<CloseDialog rows={rows} />);
}
function CloseDialog({ rows }: { rows: ClaimRow[] }) {
  const one = rows.length === 1 ? rows[0] : null; const plain = one?.step.key === 'close' && !one.flags.includes('overestimate') && !one.flags.includes('overlimit'); const [why, setWhy] = useState(plain && one.step.text !== 'Close it' ? `${one.step.fact} Told ${one.customer.split(' ')[0]}.` : ''); const [busy, run] = useBusy();
  const waiting = rows.filter((r) => (r.waitingCents ?? 0) > 0); const owing = rows.filter((r) => (r.toPayCents ?? 0) > 0); const held = rows.reduce((n, r) => n + r.reserveCents, 0); const over = rows.filter((r) => r.flags.includes('overestimate') || r.flags.includes('overlimit')); const silent = rows.filter((r) => !r.contacted && r.adjusterId); const blind = rows.filter((r) => r.covered && r.estimateCents === null && r.contacted);
  // Anything but a claim that is done needs a reason, and the reason goes on the file.
  const early = rows.filter((r) => r.step.key !== 'close' || r.step.text !== 'Close it'); const need = early.length > 0; const list = (x: ClaimRow[]) => `${x.slice(0, 4).map((r) => r.id).join(', ')}${x.length > 4 ? ` and ${x.length - 4} more` : ''}`;
  const close = () => run(async () => {
    const a = await bulk('status', fresh(rows), { status: 'closed', text: why.trim() }); const ok = a.results.filter((x) => x.ok); hide();
    answer(a, (n) => (n === 1 ? `${ok[0].id} is closed.` : `${n} claims closed.`), takeBack(a, 'Open again, as before.'));
  });
  return <Dialog title={one ? `Close ${one.id}, ${one.customer}?` : `Close ${rows.length} claims?`} onClose={hide} foot={<><Button kind="main" k={need ? 'Ctrl ↵' : '↵'} disabled={busy || (need && !why.trim())} onClick={close}>Close {one ? 'it' : waiting.length ? rows.length - waiting.length : `all ${rows.length}`}</Button><Button onClick={hide}>Leave {one ? 'it' : 'them'} open</Button></>}>
    {plain && one.step.text !== 'Close it' && <p>{one.step.fact}</p>}
    <ul className="plain">
      {silent.length > 0 && <li className="warn"><Icon n="alert" /> {one ? `Nobody has reached ${one.customer} yet.` : `On ${plural(silent.length, 'claim')} nobody has reached the customer yet: ${list(silent)}.`}</li>}
      {owing.length > 0 && <li className="warn"><Icon n="alert" /> {one ? `${usd(one.toPayCents)} has still to go out.` : `${plural(owing.length, 'claim still has', 'claims still have')} money to go out: ${list(owing)}.`}</li>}
      {blind.length > 0 && <li className="warn"><Icon n="alert" /> {one ? 'There is no estimate, so nobody knows what we owe.' : `${plural(blind.length, 'claim has', 'claims have')} no estimate: ${list(blind)}.`}</li>}
      {over.length > 0 && <li className="warn"><Icon n="alert" /> {one ? 'More has gone out than we owed.' : `More has gone out than we owed: ${list(over)}.`}</li>}
      {waiting.length > 0 && <li className="warn"><Icon n="alert" /> {plural(waiting.length, 'claim has', 'claims have')} a payment waiting for a signature and will stay open: {list(waiting)}.</li>}
      {held > 0 && <li>{usd(held, true)} still set aside will be released.</li>}
      {!need && !held && <li>Nothing is owed and nothing is waiting.</li>}</ul>
    {need && <Field label={one ? 'Why close it now?' : 'Why close them now?'} hint={one ? 'Goes on the file as a note.' : 'Goes on every file as a note.'}><textarea data-first rows={2} value={why} onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (why.trim()) void close(); } }} /></Field>}
  </Dialog>;
}
export async function openAgain(rows: ClaimRow[]) { try { const a = await bulk('status', fresh(rows), { status: 'open' }); answer(a, (n) => `${n === 1 ? `${rows[0].id} is` : `${n} claims are`} open again.`, takeBack(a, 'Closed again.')); } catch (e) { complain(e); } }
export async function release(rows: ClaimRow[]) {
  try { const a = await bulk('release', fresh(rows), {}); answer(a, (n) => `Released ${usd(rows.reduce((s, r) => s + r.reserveCents, 0), true)} on ${plural(n, 'closed claim')}.`); if (store.findings) void loadFindings(); } catch (e) { complain(e); }
}

/** What there is to say about one waiting payment, seen against everything else on its claim. */
export function warningsFor(p: PaymentRow): string[] {
  return warnings(p).map((w) => w.text);
}
function warnings(p: PaymentRow) {
  const c = store.claims.byId.get(p.claimId); if (!c) return [];
  return payWarnings({ amountCents: p.amountCents, payee: p.payee, loss: c.loss, customer: c.customer, estimateCents: c.estimateCents, deductibleCents: c.deductibleCents, limitCents: c.limitCents, paidCents: c.paidCents ?? 0, waitingCents: (c.waitingCents ?? 0) - (p.status === 'waiting' ? p.amountCents : 0), ownLimitCents: store.people.get(p.enteredBy)?.limitCents ?? 0, known: (store.payments.rows ?? []).some((o) => o.status === 'paid' && o.amountCents > 0 && o.payee.toLowerCase() === p.payee.toLowerCase()) || [c.customer, c.otherName ?? ''].some((n) => n.toLowerCase() === p.payee.toLowerCase()), others: (store.payments.rows ?? []).filter((o) => o.claimId === p.claimId && o.id !== p.id && o.amountCents > 0), staff: [...store.people.values()].map((x) => x.name), nameOf, today: store.today });
}
export function signMany(rows: PaymentRow[]) {
  if (rows.length === 1) { signOne(rows[0]); return; }
  const look = rows.filter((r) => warningsFor(r).length); const clean = rows.filter((r) => !look.includes(r)); const total = clean.reduce((s, r) => s + r.amountCents, 0);
  const line = (r: PaymentRow) => <tr key={r.id}><td><b>{r.claimId}</b></td><td>{r.customer}</td><td>{r.payee}</td><td>{nameOf(r.enteredBy)}</td><td className="num">{usd(r.amountCents)}</td></tr>;
  show(<Dialog title={clean.length ? `Sign for ${plural(clean.length, 'payment')}, ${usd(total)}` : 'Look at these one by one'} wide onClose={hide} foot={clean.length ? <><Button kind="main" k="↵" onClick={async () => { hide(); try { answer(await bulk('approve', clean, {}), (n) => `Signed. ${plural(n, 'payment')} went out.`); } catch (e) { complain(e); } }}>Sign for {clean.length === rows.length ? `all ${clean.length}` : `these ${clean.length}`}</Button><Button onClick={hide}>Not yet</Button></> : <Button kind="main" onClick={hide}>All right</Button>}>
    {clean.length > 0 && <table className="mini"><tbody>{clean.map(line)}</tbody></table>}
    {look.length > 0 && <><p className="warn"><Icon n="alert" /> {clean.length ? `${plural(look.length, 'payment is', 'payments are')} left out. Open ${look.length === 1 ? 'it' : 'them'} and look first:` : 'Each of these has something to look at:'}</p><ul className="plain">{look.map((r) => <li key={r.id}><button className="as-link" onClick={() => signOne(r)}><b>{r.claimId}</b>, {usd(r.amountCents)} to {r.payee}</button>. {warningsFor(r).join(' ')}</li>)}</ul></>}
  </Dialog>);
}
export function signOne(p: PaymentRow) { show(<SignDialog p={p} />); }
function SignDialog({ p }: { p: PaymentRow }) {
  const c = store.claims.byId.get(p.claimId); const me = store.me!; const [busy, run] = useBusy(); const [back, setBack] = useState(false); const [why, setWhy] = useState('');
  const over = p.amountCents > (me.limitCents ?? 0); const own = p.enteredBy === me.id; const warn = warningsFor(p); const may = maySign(me, p, store.people.values());
  const sign = () => run(async () => { await post(`/api/payments/${p.id}/approve`, { drawReserve: true }); hide(); toast(<>Signed. <b>{usd(p.amountCents)}</b> goes to {p.payee}.</>); });
  const stop = () => run(async () => { await post(`/api/payments/${p.id}/stop`, { reason: why }); hide(); toast(`Sent back to ${nameOf(p.enteredBy)}.`); });
  return <Dialog title={<>Sign for {usd(p.amountCents)}?</>} onClose={hide} foot={back ? <><Button kind="bad" disabled={busy || !why.trim()} onClick={stop}>Send it back</Button><Button onClick={() => setBack(false)}>Never mind</Button></> : <><Button kind="main" k="↵" disabled={busy || !may} onClick={sign}>{warn.length ? 'Sign it anyway' : 'Sign, send the money'}</Button><Button onClick={() => setBack(true)}>Send it back…</Button><Button kind="quiet" onClick={hide}>Not now</Button></>}>
    <dl className="facts wide"><dt>To</dt><dd><b>{p.payee}</b></dd><dt>Entered by</dt><dd>{nameOf(p.enteredBy)} on {day(p.date, store.today)}</dd>{c && <><dt>Claim</dt><dd>{c.id}, {c.customer}. {c.what}</dd><dt>Covered</dt><dd>{c.covered ? 'Yes' : <b className="hot">No</b>}</dd><dt>The sum</dt><dd>{usd(c.estimateCents)} estimate, less {usd(c.deductibleCents, true)} deductible{c.paidCents ? `, less ${usd(c.paidCents)} already paid` : ''}</dd><dt>Policy's limit</dt><dd>{usd(c.limitCents, true)}, {usd(c.limitCents - (c.paidCents ?? 0) - p.amountCents)} left after this</dd></>}{p.memo && <><dt>{warn.length ? 'The reason' : 'Memo'}</dt><dd>{warn.length ? <b>{p.memo}</b> : p.memo}</dd></>}</dl>
    {warn.map((w) => <p key={w} className="warn"><Icon n="alert" /> {w}</p>)}
    {over && <p className="warn"><Icon n="alert" /> This is over your own limit of {usd(me.limitCents, true)}.</p>}{own && <p className="warn"><Icon n="alert" /> You entered it, so somebody else has to sign.</p>}
    {back && <Field label={`What should ${nameOf(p.enteredBy).split(' ')[0]} do about it?`}><input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && why.trim()) void stop(); }} /></Field>}
  </Dialog>;
}
