import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ClaimFile, ClaimRow, FileRow, HistoryRow, NoteRow, PaymentRow } from '../shared/model.ts';
import { day, daysBetween, firstName, isDay, isNamed, plural, time, toCents, usd } from '../shared/format.ts';
import { coverText, HARM, maySign, payWarnings, STATUS_NAME } from '../shared/rules.ts';
import { ApiError, del, get, newKey, patch, post, upload } from './api.ts';
import { assign, closeMany, diary, hide, show, signOne } from './actions.tsx';
import { lossName, lossShort, PayTag } from './defs.tsx';
import { useKeys } from './keys.ts';
import { go } from './router.ts';
import { hear, loadFindings, lookAt, nameOf, store, useStore } from './store.ts';
import { Button, clearToasts, complain, Dialog, DueText, Field, Icon, Kbd, MoneyInput, plain, ProductIcon, StatusTag, toast, useBusy, Who } from './ui.tsx';
import { trail } from './list.tsx';

const FIELD: Record<string, string> = { reserveCents: 'money set aside', estimateCents: 'estimate', adjusterId: 'adjuster', status: 'status', lossDate: 'day of the loss', loss: 'kind of loss', place: 'place', what: 'story', otherName: 'other party', otherPhone: 'other party’s phone', phone: 'phone number', email: 'email', address: 'address', town: 'town', followUp: 'diary', followUpWhy: 'reason in the diary', covered: 'cover', payment: 'payment', question: 'question about the old data' };
export function shown(field: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return field === 'adjusterId' ? 'nobody' : field === 'followUp' ? 'no date' : 'nothing';
  if (field.endsWith('Cents')) return usd(v as number);
  if (field === 'adjusterId') return nameOf(v as string); if (field === 'status') return STATUS_NAME[v as 'new'] ?? String(v); if (field === 'loss') return lossShort(v as string);
  if (field === 'covered') return v ? 'covered' : 'not covered'; if (typeof v === 'string' && isDay(v)) return day(v, store.today);
  return String(v);
}
export function ChangeText({ h }: { h: HistoryRow }) {
  if (h.field === 'payment') return <>{h.to === 'paid' && h.from === 'waiting' ? <><b>signed</b> {h.detail?.replace(/^Signed /, '')}</> : h.to === 'paid' ? <b>paid</b> : h.to === 'waiting' ? <><b>entered a payment</b>, waiting for a signature</> : h.to === 'recovered' ? <b>money back</b> : <b>stopped a payment</b>}{!(h.to === 'paid' && h.from === 'waiting') && <>: {h.detail}</>}</>;
  if (h.field === 'note' && h.to === null) return <><b>took back the note</b> “{String(h.from)}”</>;
  if (h.field === 'note') return <>{h.detail ? <b>{h.detail.toLowerCase()}</b> : <b>wrote</b>}: “{String(h.to)}”</>;
  if (h.field === 'file') return h.to ? <><b>added</b> {String(h.to)}</> : <><b>took out</b> {String(h.from)}</>;
  if (h.field === 'followUpWhy') return h.to ? <>wrote in the diary: “{String(h.to)}”</> : <>crossed out the reason in the diary</>;
  if (h.field === 'followUp') return h.to ? <>put it in the diary for <b>{day(String(h.to), store.today)}</b></> : <>took it out of the diary{h.detail && <span className="dim"> {h.detail}</span>}</>;
  if (h.field === 'question') return <><b>{h.to === 'separated' ? 'separated two customers' : 'settled a question'}</b>: {h.detail}</>;
  if (h.field === 'status' && h.from === null) return <>opened the claim</>;
  return <>changed the {FIELD[h.field] ?? h.field} <span className="from">{shown(h.field, h.from)}</span> <span className="arrow">→</span> <span className="to">{shown(h.field, h.to)}</span>{h.detail && <span className="dim"> {h.detail}</span>}</>;
}

/** Saves a change made while looking at a certain version. If somebody was faster, shows both sides instead of choosing one. */
export async function savePatch(id: string, version: number, change: Record<string, unknown>, said?: ReactNode): Promise<boolean> {
  try { const c = await patch<{ version: number }>(`/api/claims/${id}`, { version, ...change }); if (said) toast(said, 'ok', c.version > version ? { label: 'Undo', run: async () => { try { await post(`/api/claims/${id}/undo`, { version: c.version }); toast('Taken back.'); } catch (e) { complain(e); } } } : undefined); return true; } catch (e) {
    if (e instanceof ApiError && e.status === 409) return new Promise((done) => show(<Conflict id={id} e={e} change={change} done={done} said={said} />));
    complain(e); return false;
  }
}
function Conflict({ id, e, change, done, said }: { id: string; e: ApiError; change: Record<string, unknown>; done: (ok: boolean) => void; said?: ReactNode }) {
  const theirs: HistoryRow[] = e.body.changes ?? []; const mine = Object.entries(change).filter(([k, v]) => k !== 'followUpWhy' && k !== 'note' && v !== undefined); const both = mine.filter(([k]) => theirs.some((h) => h.field === k)); const who = nameOf(theirs.at(-1)?.userId) || 'Somebody';
  const leave = () => { hide(); done(false); }; const mineToo = async () => { hide(); done(await savePatch(id, e.body.claim.version, change, said)); };
  return <Dialog title={`${firstName(who)} was faster`} wide onClose={leave} foot={both.length ? <><Button kind="main" onClick={leave}>Keep what is there</Button><Button onClick={mineToo}>Put mine over it</Button></> : <><Button kind="main" k="↵" onClick={mineToo}>Save mine as well</Button><Button onClick={leave}>Leave mine out</Button></>}>
    <p>{id} changed while you had it open. Nothing of yours has been saved yet.</p>
    <div className="sides"><div><h4>Already saved</h4>{theirs.length ? theirs.map((h) => <p key={h.n}><b>{firstName(nameOf(h.userId))}</b> <ChangeText h={h} /> <small className="dim">{time(h.at)}</small></p>) : <p>A change from before this page was opened.</p>}</div><div><h4>Yours</h4>{mine.map(([k, v]) => <p key={k}>{FIELD[k] ?? k}: <span className="to">{shown(k, v)}</span></p>)}</div></div>
    {both.length > 0 ? <p className="warn"><Icon n="alert" /> You both changed the {both.map(([k]) => FIELD[k] ?? k).join(' and the ')}.</p> : <p className="dim">The two changes don't touch each other.</p>}
  </Dialog>;
}

/** The lists already know most of a claim. It is drawn from them at once, and the notes follow a moment later. */
function sketch(id: string): ClaimFile | null {
  const claim = store.claims.byId.get(id); const policy = claim && store.policies.byId.get(claim.policyId); const customer = claim && store.customers.byId.get(claim.customerId); if (!claim || !policy || !customer) return null;
  const ids = [customer.id, customer.alsoId]; const money = store.me?.role !== 'INTAKE'; if (money && !store.payments.rows) return null;
  return { claim, policy, customer, otherPolicies: store.policies.rows!.filter((p) => ids.includes(p.customerId) && p.id !== policy.id), otherClaims: store.claims.rows!.filter((o) => ids.includes(o.customerId) && o.id !== id).reverse(), payments: money ? store.payments.rows!.filter((p) => p.claimId === id) : null, files: [], notes: [], history: [], findings: [], old: [] };
}

/** Somebody moved the claim between opening the form and sending it. The form stays, with what happened, and nothing goes out until it is sent again. */
function Faster({ e, what, again }: { e: ApiError; what: string; again: () => void }) {
  const theirs: HistoryRow[] = e.body.changes ?? []; const who = nameOf(theirs.at(-1)?.userId) || 'Somebody';
  return <Dialog title={`${firstName(who)} was faster`} wide go onClose={hide} foot={<><Button kind="main" onClick={hide}>Look at it again</Button><Button onClick={() => { hide(); again(); }}>{what}</Button></>}><p>Nothing has gone out. This happened while your form was open:</p><div className="sides one">{theirs.map((h) => <p key={h.n}><b>{nameOf(h.userId)}</b> <ChangeText h={h} /> <small className="dim">{time(h.at)}</small></p>)}</div></Dialog>;
}

export function ClaimPage({ id }: { id: string }) {
  useStore(); const me = store.me!; const [file, setFile] = useState<ClaimFile | null>(null); const [gone, setGone] = useState<string | null>(null);
  const [form, setForm] = useState<'' | 'pay' | 'reserve' | 'estimate' | 'back' | 'facts'>(''); const [tab, setTab] = useState<'all' | 'notes' | 'changes'>('all'); const composer = useRef<HTMLTextAreaElement>(null); const page = useRef<HTMLDivElement>(null);
  const load = useCallback(() => get<ClaimFile>(`/api/claims/${id}/file`).then((f) => { setFile(f); setGone(null); }, (e) => setGone(e.message)), [id]);
  useEffect(() => { setForm(''); setTab('all'); void load(); lookAt(id); void store.claims.load().catch(() => {}); if (page.current) page.current.scrollTop = 0; return () => lookAt(null); }, [id]);
  useEffect(() => hear((e) => { if ((e.type === 'claim' && e.id === id) || e.type === 'again' || e.type === 'customer') { void load(); if (e.type === 'claim' && e.by !== me.id) toast(<><b>{nameOf(e.by)}</b> {String(e.said).replace(/[.\s]+$/, '')}.</>, 'news'); } }), [id, load, me.id]);

  const fits = file && file.claim.id === id ? file : sketch(id); const c = fits?.claim;
  const at = trail.ids.indexOf(id); const hop = (d: number) => { const n = trail.ids[at + d]; if (at >= 0 && n) { trail.at = n; go(`/claims/${n}`, true); } };
  const up = () => { trail.at = id; go(trail.url); };
  const work = !!c && ((me.role === 'ADJUSTER' && c.adjusterId === me.id) || (me.role === 'SUPERVISOR' && me.team === c.office));
  const open = c?.status !== 'closed'; const sees = me.role !== 'INTAKE';
  const waiting = fits?.payments?.filter((p) => p.status === 'waiting') ?? [];
  const toSign = waiting.filter((p) => maySign(me, p, store.people.values())); const signs = toSign.length > 0;
  const mayHand = !!c && open && ((me.role === 'SUPERVISOR' && me.team === c.office) || (me.role === 'INTAKE' && c.status === 'new'));
  const decide = (no?: boolean) => c && show(<Decide c={c} no={no ?? !c.covered} />);
  const start = (f: typeof form) => setForm(f === form ? '' : f);
  const note = (text?: string) => { const t = composer.current; if (!t) return; if (text !== undefined && !t.value) { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(t, text); t.dispatchEvent(new Event('input', { bubbles: true })); } t.focus(); t.scrollIntoView({ block: 'nearest' }); };

  const may1 = me.role === 'SUPERVISOR' ? fits?.findings.find((f) => f.open && f.office === me.team) : undefined;
  useKeys({
    Escape: () => { if (form) setForm(''); else up(); }, '[': () => hop(-1), ']': () => hop(1), n: () => note(), ...(me.role !== 'AUDITOR' ? { f: () => document.getElementById('add-file')?.click() } : {}), t: () => setTab(tab === 'all' ? 'notes' : tab === 'notes' ? 'changes' : 'all'), u: () => { if (c) go(`/customers/${c.customerId}`); },
    ...(work && open ? { ...(c?.step.key === 'call' ? { x: () => void noAnswer(c) } : {}), p: () => { if (c?.covered) start('pay'); else toast(`Nothing can be paid: ${coverText(c!.coverWhy, { start: c!.policyStart, end: c!.policyEnd }, c!.lossDate, lossName(c!.loss))}`, 'bad'); }, r: () => start('reserve'), m: () => start('estimate'), y: () => decide(), b: () => { if (c?.paidCents) start('back'); else toast('Nothing has gone out, so nothing can come back.', 'bad'); }, d: () => diary([c!]), z: () => closeMany([c!]) } : {}),
    o: () => { if (fits) show(<OldRecord file={fits} />); }, ...(may1 ? { q: () => show(<Settle f={may1} done={load} />) } : {}),
    ...(work && !open ? { b: () => { if (c?.paidCents) start('back'); }, 'Shift+O': () => void savePatch(id, c!.version, { status: 'open' }, `${id} is open again.`) } : {}),
    ...(mayHand ? { h: () => assign([c!]) } : {}), ...(signs ? { a: () => signOne(toSign[0]) } : {}), ...((work || (me.role === 'INTAKE' && c?.status === 'new')) && open ? { w: () => start('facts') } : {}),
  });

  if (gone) return <section className="page"><div className="empty"><p><b>{gone}</b></p><Button onClick={up}>Back to the list</Button></div></section>;
  if (!fits || !c) return <section className="page claim-page" aria-busy="true" />;
  const names = store.here.claim === id ? store.here.people.map(nameOf) : [];
  const main = stepAction(c, { work, mayHand, maySign: signs, decide, start, note, sign: () => signOne(toSign[0]) });
  return <section className="page claim-page" ref={page}>
    <header className="claim-head">
      <div className="crumbs"><button className="btn quiet" onClick={up}><Icon n="left" /><span>{trail.title}</span><Kbd k="Esc" /></button>{at >= 0 && <span className="hop"><button onClick={() => hop(-1)} disabled={at <= 0} aria-label="Previous claim"><Icon n="up" size={13} /></button><button onClick={() => hop(1)} disabled={at >= trail.ids.length - 1} aria-label="Next claim"><Icon n="down" size={13} /></button><small>{at + 1} of {trail.ids.length}</small><Kbd k="[ ]" /></span>}
        <div className="grow" />{names.length > 0 && <span className="presence"><i />{names.join(' and ')} {names.length > 1 ? 'have' : 'has'} this open too</span>}{!work && me.role !== 'AUDITOR' && <span className="dim">{c.adjusterId ? `${nameOf(c.adjusterId)}’s claim. ` : 'Nobody’s claim yet. '}{me.role === 'INTAKE' && c.status === 'new' ? '' : signs ? 'You can sign for the payment.' : 'You can read it and leave a note.'}</span>}{me.role === 'AUDITOR' && <span className="dim"><Icon n="lock" size={13} /> Reading only</span>}</div>
      <div className="claim-title"><div><h1>{c.customer}</h1><p><b className="id">{c.id}</b><span className="with-icon"><ProductIcon p={c.product} />{c.insured}</span><span>{lossShort(c.loss)}, {day(c.lossDate)}</span></p></div>
        <div className="grow" />
        <div className="claim-who"><small>Adjuster</small>{mayHand ? <button className="as-link" onClick={() => assign([c])}><Who id={c.adjusterId} /><Kbd k="H" /></button> : <Who id={c.adjusterId} />}</div>
        <div className="claim-who"><small>{open ? 'Open for' : 'Closed'}</small><span>{open ? plural(c.ageDays, 'day') : day(c.closed)}</span></div>
        <Steps c={c} /></div>
    </header>
    <div className={`next ${c.step.late > 0 ? (c.step.late > 30 ? 'very' : 'late') : ''} ${open ? '' : 'done'}`}>
      <div className="next-what"><small>{open ? 'What happens next' : 'Closed'}</small><b>{open ? c.step.text : `Closed on ${day(c.closed)}`}</b></div><p>{open ? c.step.why : c.grossCents ? `${usd(c.grossCents)} paid${c.recoveredCents ? `, ${usd(c.recoveredCents)} came back` : ''}.` : sees ? 'Nothing was paid.' : ''}</p>{open && sees && <span className="next-due"><DueText step={c.step} /></span>}
      <div className="next-acts">{main}{work && open && <Button icon="diary" k="D" onClick={() => diary([c])}>Diary</Button>}{work && open && c.step.key !== 'close' && c.step.key !== 'refuse' && <Button k="Z" onClick={() => closeMany([c])}>Close</Button>}{work && !open && <Button icon="undo" k="⇧ O" onClick={() => void savePatch(id, c.version, { status: 'open' }, `${id} is open again.`)}>Open it again</Button>}</div>
    </div>
    {fits.findings.filter((f) => f.open).map((f) => <Finding key={f.id} f={f} first={f === may1} reload={load} />)}
    {c.flags.includes('twin') && !fits.findings.some((f) => f.kind === 'twin') && (() => { const o = fits.otherClaims.find((x) => x.policyId === c.policyId && x.lossDate === c.lossDate && x.loss === c.loss); return o && <div className="finding"><Icon n="alert" /><p><b>Opened twice?</b> {o.id} is the same policy, the same day and the same kind of loss. “{o.what}”</p><Button onClick={() => go(`/claims/${o.id}`)}>Open {o.id}</Button></div>; })()}
    <div className="claim-cols">
      <aside className="col-left">
        <Panel title="Customer" act={<button className="btn quiet" onClick={() => go(`/customers/${fits.customer.id}`)}><span>Everything</span><Kbd k="U" /></button>}>
          <div className="who-card"><a className="big-phone" href={`tel:${fits.customer.phone}`}><Icon n="phone" />{fits.customer.phone}</a>{fits.customer.email && <a href={`mailto:${fits.customer.email}`}><Icon n="mail" />{fits.customer.email}</a>}<span><Icon n="pin" />{fits.customer.address}, {fits.customer.town}</span><small className="dim">With us since {day(fits.customer.since)}. Number {fits.customer.id}{fits.customer.alsoId && ` and ${fits.customer.alsoId}`}.</small></div>
        </Panel>
        <Panel title="Policy" act={<span className="id dim">{c.policyId.slice(0, -4)}<em>{c.policyId.slice(-4)}</em></span>}>
          <dl className="facts"><dt>Runs</dt><dd>{day(fits.policy.start)} {fits.policy.end ? `to ${day(fits.policy.end)}` : 'and still running'}{fits.policy.endedBecause && <small className="dim"> ({fits.policy.endedBecause})</small>}</dd><dt>Pays up to</dt><dd>{usd(fits.policy.limitCents, true)}</dd><dt>Deductible</dt><dd>{usd(fits.policy.deductibleCents, true)}</dd><dt>Premium</dt><dd>{usd(fits.policy.premiumCents, true)} a year</dd></dl>
          <ul className="covers">{fits.policy.covers.map((k) => <li key={k} className={k === c.loss ? 'this' : ''}><Icon n="check" size={12} />{lossShort(k)}</li>)}{!fits.policy.covers.includes(c.loss) && <li className="this missing"><Icon n="x" size={12} />{lossShort(c.loss)}</li>}</ul>
        </Panel>
        {(fits.otherClaims.length > 0 || fits.otherPolicies.length > 0) && <Panel title={`Also ${firstName(c.customer)}’s`}>
          <ul className="others">{fits.otherClaims.map((o) => <li key={o.id}><button onClick={() => go(`/claims/${o.id}`)} className={o.lossDate === c.lossDate && o.loss === c.loss && o.policyId === c.policyId ? 'same' : ''}><b className="id">{o.id}</b><span>{day(o.lossDate, store.today)}, {lossShort(o.loss)}</span><StatusTag s={o.status} /></button></li>)}{fits.otherPolicies.map((p) => <li key={p.id}><button onClick={() => go(`/customers/${p.customerId}?policy=${p.id}`)}><b className="id">{p.id.slice(-4)}</b><span><ProductIcon p={p.product} /> {p.insured}</span><small className="dim">{p.active ? 'running' : 'ended'}</small></button></li>)}</ul></Panel>}
      </aside>
      <div className="col-mid">
        <Panel title="What happened" act={(work || (me.role === 'INTAKE' && c.status === 'new')) && open ? <Button kind="quiet" icon="pen" k="W" onClick={() => start('facts')}>Correct</Button> : undefined}>
          {form === 'facts' ? <Facts c={c} done={() => setForm('')} /> : <><p className="story">{c.what}</p><p className="story-meta"><span><Icon n="pin" />{c.place}</span>{c.loss === HARM && <span><Icon n="people" />{c.otherName ? `Harmed: ${c.otherName}${c.otherPhone ? `, ${c.otherPhone}` : ''}` : 'Who was harmed isn’t written down'}{(work || (me.role === 'INTAKE' && c.status === 'new')) && open && !c.otherName && <button className="as-link" onClick={() => start('facts')}>Add them</button>}</span>}<span>Happened {day(c.lossDate)}</span><span>Reported {day(c.reported)}{daysBetween(c.lossDate, c.reported) > 0 && `, ${plural(daysBetween(c.lossDate, c.reported), 'day')} later`}</span></p></>}
          <Papers id={id} files={fits.files} may={me.role !== 'AUDITOR'} boss={work && me.role === 'SUPERVISOR'} reload={load} />
        </Panel>
        <Timeline file={fits} waiting={file?.claim.id !== id} tab={tab} setTab={setTab} composer={composer} />
      </div>
      <aside className="col-right">
        <Panel title="Cover">
          <div className={`verdict ${c.covered ? 'yes' : 'no'}`}><Icon n={c.covered ? 'check' : 'x'} size={18} /><div><b>{c.covered ? 'Covered' : 'Not covered'}</b><p>{coverText(c.coverWhy, { start: c.policyStart, end: c.policyEnd }, c.lossDate, lossName(c.loss))}</p></div></div>
        </Panel>
        {sees && fits.payments && <MoneyPanel file={fits} work={work} form={form} start={start} done={() => setForm("")} />}
        <button className="btn link old" onClick={() => show(<OldRecord file={fits} />)}>{fits.old.some((x) => x.kind === 'claim') || !file ? 'As it was in the old program' : 'The policy as it was in the old program'} <Kbd k="O" /></button>
      </aside>
    </div>
  </section>;
}

async function noAnswer(c: ClaimRow) { clearToasts('ok'); try { await post(`/api/claims/${c.id}/notes`, { text: `Called ${firstName(c.customer)}, no answer.`, call: 'tried', key: newKey() }); toast(`Written down. ${c.id} stays on your list to call again tomorrow.`); } catch (e) { complain(e); } }
function stepAction(c: ClaimRow, a: { work: boolean; mayHand: boolean; maySign: boolean; decide: (no?: boolean) => void; start: (f: any) => void; note: (t?: string) => void; sign: () => void }): ReactNode {
  if (c.step.key === 'assign' && a.mayHand) return <Button kind="main" icon="swap" k="H" onClick={() => assign([c])}>Hand it to…</Button>;
  if (c.step.key === 'sign') return a.maySign ? <Button kind="main" icon="pen" k="A" onClick={a.sign}>Sign</Button> : null;
  if (!a.work) return null;
  switch (c.step.key) {
    case 'call': return <><Button kind="main" icon="phone" k="N" onClick={() => a.note()}>Reached {firstName(c.customer)}</Button><Button k="X" onClick={() => void noAnswer(c)}>No answer</Button></>;
    case 'estimate': return <Button kind="main" k="M" onClick={() => a.start('estimate')}>Enter the estimate</Button>;
    case 'decide': return <Button kind="main" k="Y" onClick={() => a.decide()}>Decide</Button>;
    case 'refuse': return <Button kind="main" k="Y" onClick={() => a.decide(true)}>Say no, and close</Button>;
    case 'pay': return <Button kind="main" icon="money" k="P" onClick={() => a.start('pay')}>Pay {usd(c.toPayCents)}</Button>;
    case 'close': return <Button kind="main" icon="check" k="Z" onClick={() => closeMany([c])}>Close it</Button>;
    default: return null;
  }
}
function Steps({ c }: { c: ClaimRow }) {
  const order = ['new', 'open', 'decided', 'closed'] as const; const at = order.indexOf(c.status);
  return <ol className="steps" aria-label={`Status: ${STATUS_NAME[c.status]}`}>{order.map((s, i) => <li key={s} className={i < at ? 'past' : i === at ? `now s-${s}` : ''} aria-current={i === at}><i />{STATUS_NAME[s]}</li>)}</ol>;
}
export function Panel({ title, act, children, className = '' }: { title: ReactNode; act?: ReactNode; children: ReactNode; className?: string }) { return <section className={`panel ${className}`}><header><h3>{title}</h3>{act}</header>{children}</section>; }

function Facts({ c, done }: { c: ClaimRow; done: () => void }) {
  const [base] = useState(c.version); const [f, setF] = useState({ what: c.what, place: c.place, lossDate: c.lossDate, loss: c.loss, otherName: c.otherName ?? '', otherPhone: c.otherPhone ?? '' }); const [busy, run] = useBusy();
  const change = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== ((c as any)[k] ?? '')));
  const save = () => run(async () => { if (!Object.keys(change).length || await savePatch(c.id, base, change, 'Corrected.')) done(); });
  return <form className="facts-form" onSubmit={(e) => { e.preventDefault(); void save(); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void save(); } }}><Field label="In the customer’s words"><textarea autoFocus rows={3} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></Field><Field label="Where"><input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field><div className="two"><Field label="Day of the loss"><input type="date" value={f.lossDate} max={c.reported} onChange={(e) => setF({ ...f, lossDate: e.target.value })} /></Field><Field label="Kind of loss"><select value={f.loss} onChange={(e) => setF({ ...f, loss: e.target.value })}>{Object.entries(store.codes.losses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>{f.loss === HARM && <div className="two"><Field label="Who was harmed"><input value={f.otherName} onChange={(e) => setF({ ...f, otherName: e.target.value })} placeholder="Not our customer" /></Field><Field label="Their phone"><input value={f.otherPhone} onChange={(e) => setF({ ...f, otherPhone: e.target.value })} inputMode="tel" /></Field></div>}{(change.lossDate || change.loss) && <p className="dim">This can change whether the claim is covered.</p>}<div className="acts"><Button kind="main" type="submit" k="Ctrl ↵" disabled={busy}>Save</Button><Button onClick={done} k="Esc">Leave it</Button></div></form>;
}

// ---- the money
function MoneyPanel({ file, work, form, start, done }: { file: ClaimFile; work: boolean; form: string; start: (f: any) => void; done: () => void }) {
  const c = file.claim; const open = c.status !== 'closed'; const edit = work && open; const pays = file.payments!; const owed = !c.covered ? 0 : c.estimateCents === null ? null : Math.max(0, Math.min(c.estimateCents - c.deductibleCents, c.limitCents));
  const capped = c.covered && c.estimateCents !== null && c.estimateCents - c.deductibleCents > c.limitCents; const used = Math.min(1, Math.max(0, c.paidCents! / c.limitCents)); const hold = Math.min(1 - used, c.waitingCents! / c.limitCents); const over = c.paidCents! > c.limitCents;
  return <Panel title="Money" className="money" act={edit && c.covered && form !== 'pay' && c.step.key !== 'pay' && c.limitCents > c.paidCents! + c.waitingCents! ? <Button icon="money" k="P" onClick={() => start('pay')}>Pay</Button> : undefined}>
    <table className="ledger"><tbody>
      <tr><th>Estimate{edit && form !== 'estimate' && <button className="edit" onClick={() => start('estimate')}><Icon n="pen" size={12} /><Kbd k="M" /></button>}</th><td>{form === 'estimate' ? null : c.estimateCents === null ? <span className="dim">not yet</span> : usd(c.estimateCents)}</td></tr>
      {form === 'estimate' && <tr className="form-row"><td colSpan={2}><OneSum c={c} field="estimateCents" label="What it costs to put right, before the deductible" done={done} /></td></tr>}
      <tr><th>Deductible, once</th><td>−{usd(c.deductibleCents)}</td></tr>
      <tr className="sum"><th>We owe{capped ? <small> (the policy’s limit)</small> : !c.covered && <small> (not covered)</small>}</th><td>{owed === null ? '–' : usd(owed)}</td></tr>
      <tr><th>Paid{c.recoveredCents! > 0 && <small> before recoveries</small>}</th><td>{c.grossCents ? '−' + usd(c.grossCents) : usd(0)}</td></tr>
      {c.waitingCents! > 0 && <tr className="waiting"><th>Waiting for a signature</th><td>−{usd(c.waitingCents)}</td></tr>}
      {open ? <tr className="sum total"><th>Still to pay</th><td>{c.toPayCents === null ? '–' : usd(c.toPayCents)}</td></tr> : owed !== null && owed > c.grossCents! && <tr className="sum"><th>Closed without paying</th><td>{usd(owed - c.grossCents!)}</td></tr>}
      {owed !== null && c.paidCents! > owed && <tr className="waiting"><th>More than we owed</th><td>{usd(c.paidCents! - owed)}</td></tr>}
      {c.recoveredCents! > 0 && <tr><th>Came back to us</th><td>{usd(c.recoveredCents)}</td></tr>}
      <tr className={`aside ${!open && c.reserveCents > 0 ? 'odd' : ''}`}><th>Set aside{edit && form !== 'reserve' && <button className="edit" onClick={() => start('reserve')}><Icon n="pen" size={12} /><Kbd k="R" /></button>}</th><td>{form === 'reserve' ? null : usd(c.reserveCents)}</td></tr>
      {edit && form !== 'reserve' && c.covered && c.toPayCents !== null && c.toPayCents + c.waitingCents! > c.reserveCents && <tr className="short"><td colSpan={2}><button className="as-link" onClick={() => start('reserve')}>{usd(c.toPayCents + c.waitingCents! - c.reserveCents)} less than what is {c.waitingCents! > 0 ? 'waiting to go out' : 'still to pay'}</button></td></tr>}
      {form === 'reserve' && <tr className="form-row"><td colSpan={2}><OneSum c={c} field="reserveCents" label="Money set aside for what is still to be paid" done={done} /></td></tr>}
    </tbody></table>
    <div className={`limit ${over ? 'over' : ''}`} title={`${usd(c.paidCents)} paid of ${usd(c.limitCents, true)}`}><div className="limit-bar"><i style={{ width: `${used * 100}%` }} /><u style={{ width: `${hold * 100}%` }} /></div><small>{over ? <b className="hot">{usd(c.paidCents! - c.limitCents)} past the limit of {usd(c.limitCents, true)}</b> : <>{usd(c.limitCents - c.paidCents! - c.waitingCents!)} left of the policy’s {usd(c.limitCents, true)}</>}</small></div>
    {form === 'pay' && <PayForm file={file} done={done} />}
    {form === 'back' && <BackForm c={c} done={done} />}
    {pays.length > 0 && <ul className="pays">{[...pays].reverse().map((p) => <PayLine key={p.id} p={p} c={c} />)}</ul>}
    {work && c.paidCents! > 0 && form !== 'back' && <button className="btn link" onClick={() => start('back')}>Money came back… <Kbd k="B" /></button>}
  </Panel>;
}
function PayLine({ p, c }: { p: PaymentRow; c: ClaimRow }) {
  const me = store.me!; const sign = maySign(me, p, store.people.values()); const mine = p.status === 'waiting' && p.enteredBy === me.id;
  return <li className={`pay-${p.status}`}><div><b>{p.payee}</b><span className="num">{usd(p.amountCents)}</span></div><div><small>{day(p.date, store.today)}, {nameOf(p.enteredBy)}{p.signedBy && ` and ${nameOf(p.signedBy)}`}{p.memo && `. ${p.memo}`}{p.stoppedWhy && p.stoppedBy !== p.enteredBy && `. ${firstName(nameOf(p.stoppedBy))} sent it back: “${p.stoppedWhy}”`}</small><PayTag p={p} /></div>{(sign || mine) && <div className="acts">{sign && <Button kind="main" icon="pen" k="A" onClick={() => signOne(p)}>Sign</Button>}{mine && <Button kind="quiet" onClick={async () => { try { await post(`/api/payments/${p.id}/stop`, { reason: 'Taken back by the person who entered it' }); toast('Taken back. Nothing went out.'); } catch (e) { complain(e); } }}>Take it back</Button>}</div>}</li>;
}
function OneSum({ c, field, label, done }: { c: ClaimRow; field: 'reserveCents' | 'estimateCents'; label: string; done: () => void }) {
  const [base] = useState(c.version); const was = c[field]; const suggest = field === 'reserveCents' ? (c.toPayCents ?? 0) + (c.waitingCents ?? 0) : null;
  const [t, setT] = useState(was === null ? '' : plain(was)); const [busy, run] = useBusy(); const v = toCents(t); const [along, setAlong] = useState(true); const would = field === 'estimateCents' && v !== null && c.covered ? Math.max(0, Math.min(v - c.deductibleCents, c.limitCents) - c.grossCents!) : null; const moves = would !== null && would !== c.reserveCents; const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);
  const save = () => run(async () => { if (v === null) return; if (v === was || await savePatch(c.id, base, { [field]: v, ...(moves && along ? { reserveCents: would } : {}) }, <>{field === 'reserveCents' ? 'Set aside' : 'Estimate'}: <b>{usd(v)}</b>.{moves && along && field === 'estimateCents' && <> Set aside: <b>{usd(would, true)}</b>.</>}</>)) done(); });
  return <form className="one-sum" onSubmit={(e) => { e.preventDefault(); void save(); }}><Field label={label} bad={t && v === null ? 'That isn’t an amount' : null}><MoneyInput ref={input} value={t} onChange={setT} /></Field>{suggest !== null && suggest !== was && suggest > 0 && <button type="button" className="chip" onClick={() => setT(plain(suggest))}>What is still to pay: {usd(suggest)}</button>}{field === 'estimateCents' && v !== null && <p className="dim">{v <= c.deductibleCents ? 'That is under the deductible, so there is nothing to pay.' : `Less ${usd(c.deductibleCents, true)}, we would pay ${usd(Math.min(v - c.deductibleCents, c.limitCents))}${v - c.deductibleCents > c.limitCents ? ', the policy’s limit' : ''}.`}</p>}{moves && v !== was && <label className="check"><input type="checkbox" checked={along} onChange={(e) => setAlong(e.target.checked)} /> Set the same aside<small>{usd(c.reserveCents, true)} → {usd(would, true)}</small></label>}{field === 'reserveCents' && v !== null && v + c.paidCents! > c.limitCents && <p className="warn"><Icon n="alert" /> With what is paid, that is more than the policy pays.</p>}<div className="acts"><Button kind="main" type="submit" k="↵" disabled={busy || v === null}>Save</Button><Button onClick={done} k="Esc">Leave it</Button></div></form>;
}
/** Somebody we have paid before, or somebody on this claim. Anybody else is asked about: a slip of the finger looks the same. */
export function paidBefore(payee: string, c: ClaimRow): boolean { const n = payee.trim().toLowerCase(); return [c.customer, c.otherName ?? ''].some((x) => x.toLowerCase() === n) || !store.payments.rows || store.payments.rows.some((p) => p.status === 'paid' && p.amountCents > 0 && p.payee.toLowerCase() === n); }
function PayForm({ file, done }: { file: ClaimFile; done: () => void }) {
  const c = file.claim; const me = store.me!; const [key] = useState(newKey); const owing = c.toPayCents ?? 0;
  const known = useMemo(() => { const s = new Set<string>(); for (const p of file.payments!) if (p.amountCents > 0) s.add(p.payee); const all = new Map<string, number>(); for (const p of store.payments.rows ?? []) if (p.amountCents > 0 && p.product === c.product) all.set(p.payee, (all.get(p.payee) ?? 0) + 1); const said = [...all].filter(([n]) => file.notes.some((x) => x.text.toLowerCase().includes(n.toLowerCase()))).map(([n]) => n); for (const n of said) s.add(n); if (c.otherName) s.add(c.otherName); if (c.loss !== HARM) s.add(c.customer); const first = [...s]; for (const [n, k] of [...all].sort((a, b) => b[1] - a[1])) if (k > 2 && s.size < 60) s.add(n); return { first, all: [...s] }; }, [store.payments.rows, file]);
  useEffect(() => { void store.payments.load().catch(() => {}); }, []);
  const [payee, setPayee] = useState(''); const [t, setT] = useState(owing ? plain(owing) : ''); const [memo, setMemo] = useState(''); const [draw, setDraw] = useState(true); const [busy, run] = useBusy(); const to = useRef<HTMLInputElement>(null);
  const guess = known.first[0] ?? ''; const name = payee; useEffect(() => { to.current?.focus(); }, []); const touched = useRef(false); useEffect(() => { if (!touched.current && guess) { setPayee(guess); setTimeout(() => to.current?.select(), 0); } }, [guess]);
  const v = toCents(t); const room = c.limitCents - c.paidCents! - c.waitingCents!; const over = v !== null && v > (me.limitCents ?? 0);
  const signers = [...store.people.values()].filter((p) => p.role === 'SUPERVISOR' && !p.left && p.id !== me.id && (p.limitCents ?? 0) >= (v ?? 0)); const signer = signers.find((p) => p.team === c.office) ?? signers[0];
  const bad = v === null ? null : v === 0 ? 'Nothing to send' : v > room ? `At most ${usd(Math.max(0, room))} can still go out under the policy’s limit` : null;
  const [base, setBase] = useState(c.version); const self2 = isNamed(name, me.name);
  const warn = v && !bad && name.trim() && !self2 ? payWarnings({ amountCents: v, payee: name, loss: c.loss, customer: c.customer, estimateCents: c.estimateCents, deductibleCents: c.deductibleCents, limitCents: c.limitCents, paidCents: c.paidCents ?? 0, waitingCents: c.waitingCents ?? 0, ownLimitCents: me.limitCents ?? 0, known: paidBefore(name, c), others: file.payments!.filter((o) => o.amountCents > 0), staff: [...store.people.values()].map((x) => x.name), nameOf, today: store.today }) : [];
  const second = over || warn.some((w) => w.sign); const ok = !self2 && (!warn.length || memo.trim() !== '');
  const send = (version = base) => run(async () => {
    if (v === null || bad || !name.trim() || !ok) return;
    let r: { id: string; status: string };
    try { r = await post(`/api/claims/${c.id}/payments`, { amountCents: v, payee: name, key, memo, drawReserve: draw, careful: true, version }); } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) throw e; const now = e.body.claim.version as number; setBase(now); show(<Faster e={e} what={`Send ${usd(v)} all the same`} again={() => void send(now)} />); return;
    }
    done();
    toast(r.status === 'paid' ? <><b>{usd(v)}</b> is on its way to {name}.</> : <><b>{usd(v)}</b> to {name} is waiting for {nameOf(signer?.id)} to sign.</>);
  });
  const self = useRef<HTMLFormElement>(null); useEffect(() => { self.current?.scrollIntoView({ block: 'nearest' }); }, [over, bad, payee === '', warn.length]);
  return <form ref={self} className="pay-form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
    <Field label={c.loss === HARM ? 'Pay to: whoever was harmed, or who puts it right' : 'Pay to'}><input ref={to} value={name} onChange={(e) => { touched.current = true; setPayee(e.target.value); }} list="payees" autoComplete="off" /></Field><datalist id="payees">{known.all.map((n) => <option key={n} value={n} />)}</datalist>
    <Field label="Amount, with the deductible already off" bad={bad ?? (t && v === null ? 'That isn’t an amount' : null)} hint={v !== null && v < owing ? `Leaves ${usd(owing - v)} to pay` : undefined}><MoneyInput value={t} onChange={setT} /></Field>
    {warn.length > 0 && <div className="look">{warn.map((w) => <p key={w.text} className="warn"><Icon n="alert" /> {w.text}</p>)}</div>}
    <Field label={warn.length ? 'Why is it right all the same?' : 'Memo'} hint={warn.length && !memo.trim() ? (second ? 'Goes into the history, and to whoever signs.' : 'Goes into the history.') : undefined}>{warn.length ? <textarea rows={2} value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={300} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /> : <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="Invoice number, if there is one" maxLength={300} />}</Field>
    {c.reserveCents > 0 && <label className="check"><input type="checkbox" checked={draw} onChange={(e) => setDraw(e.target.checked)} /> Take it off the money set aside{v !== null && draw && <small>{usd(c.reserveCents, true)} → {usd(Math.max(0, c.reserveCents - v), true)}</small>}</label>}
    <p className={`goes ${second || !name.trim() || self2 || (warn.length && !memo.trim()) ? 'hold' : ''}`}>{v === null || bad ? ' ' : !name.trim() ? 'Say who gets the money.' : self2 ? 'That is you. Somebody else has to enter a payment to you.' : warn.length && !memo.trim() ? `Say why first.${second && signer ? ` Then ${signer.name} has to sign.` : ''}` : second ? <><Icon n="lock" /> {over ? `Over your ${usd(me.limitCents, true)}. ` : ''}{signer ? `${signer.name} has to sign before it goes out.` : 'Nobody here may sign for that much.'}</> : <><Icon n="out" /> Goes out right away.</>}</p>
    <div className="acts"><Button kind="main" type="submit" k="↵" disabled={busy || v === null || !!bad || !name.trim() || !ok || (second && !signer)}>{second ? 'Ask for the signature' : `Pay ${v !== null ? usd(v) : ''}`}</Button><Button onClick={done} k="Esc">Leave it</Button></div>
  </form>;
}
function BackForm({ c, done }: { c: ClaimRow; done: () => void }) {
  const [base] = useState(c.version); const [key] = useState(newKey); const [from, setFrom] = useState(''); const [t, setT] = useState(''); const v = toCents(t); const [busy, run] = useBusy();
  return <form className="pay-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await post(`/api/claims/${c.id}/recoveries`, { amountCents: v, from, key, version: base }); toast(<><b>{usd(v)}</b> back from {from}.</>); done(); }); }}><Field label="Came back from"><input autoFocus value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Another insurer, a court, a salvage yard" /></Field><Field label="Amount" bad={v !== null && v > c.paidCents! ? `Only ${usd(c.paidCents)} went out` : null}><MoneyInput value={t} onChange={setT} /></Field><div className="acts"><Button kind="main" type="submit" k="↵" disabled={busy || !v || v > c.paidCents! || !from.trim()}>Write it down</Button><Button onClick={done} k="Esc">Leave it</Button></div></form>;
}

// ---- photos and papers
export const sizeText = (n: number) => (n < 1e5 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`);
function Papers({ id, files, may, boss, reload }: { id: string; files: FileRow[]; may: boolean; boss: boolean; reload: () => void }) {
  const [over, setOver] = useState(false); const [busy, setBusy] = useState(0); const input = useRef<HTMLInputElement>(null);
  const take = useCallback(async (list: Iterable<File>) => { const all = [...list]; if (!all.length) return; setBusy(all.length); let n = 0; for (const f of all) { try { await upload(`/api/claims/${id}/files`, f); n++; } catch (e) { complain(e); } setBusy((x) => x - 1); } setBusy(0); if (n) { toast(n === 1 ? `${all[0].name} is on the file.` : `${n} files are on the claim.`); reload(); } }, [id, reload]);
  useEffect(() => {
    if (!may) return; let depth = 0; const has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => { if (has(e)) { e.preventDefault(); depth++; setOver(true); } }; const leave = (e: DragEvent) => { if (has(e) && --depth <= 0) { depth = 0; setOver(false); } }; const move = (e: DragEvent) => { if (has(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); void take(e.dataTransfer!.files); }; const paste = (e: ClipboardEvent) => { if (e.clipboardData?.files.length) { e.preventDefault(); void take(e.clipboardData.files); } };
    window.addEventListener('dragenter', enter); window.addEventListener('dragleave', leave); window.addEventListener('dragover', move); window.addEventListener('drop', drop); window.addEventListener('paste', paste);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragleave', leave); window.removeEventListener('dragover', move); window.removeEventListener('drop', drop); window.removeEventListener('paste', paste); };
  }, [take, may]);
  if (!may && !files.length) return null; const pics = files.filter((f) => f.type.startsWith('image/'));
  return <div className="papers">{files.map((f) => f.type.startsWith('image/') ? <button key={f.id} className="pic" title={`${f.name}, ${nameOf(f.by)}`} onClick={() => show(<Viewer pics={pics} at={pics.indexOf(f)} boss={boss} reload={reload} />)}><img src={`/api/files/${f.id}`} alt={f.name} loading="lazy" /></button> : <a key={f.id} className="paper" href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" title={`${nameOf(f.by)}, ${day(f.at, store.today)}`}><Icon n="card" /><span>{f.name}</span><small>{sizeText(f.size)}</small></a>)}
    {may && <><input ref={input} id="add-file" type="file" multiple hidden onChange={(e) => { void take(e.target.files ?? []); e.target.value = ''; }} /><button className="btn quiet" onClick={() => input.current?.click()} disabled={busy > 0}><Icon n="clip" /><span>{busy ? `Adding ${busy}…` : files.length ? 'Add' : 'Add photos or papers'}</span><Kbd k="F" /></button></>}
    {over && createPortal(<div className="drop"><p>Drop to add to {id}</p></div>, document.body)}</div>;
}
function Viewer({ pics, at, boss, reload }: { pics: FileRow[]; at: number; boss: boolean; reload: () => void }) {
  const [i, setI] = useState(at); const f = pics[i]; const step = (d: number) => setI((i + d + pics.length) % pics.length);
  useKeys({ ArrowRight: () => step(1), ArrowLeft: () => step(-1) }, { typing: true });
  return <Dialog title={f.name} wide go onClose={hide} foot={<><Button onClick={() => window.open(`/api/files/${f.id}`, '_blank', 'noreferrer')}>Open by itself</Button>{pics.length > 1 && <Button k="→" onClick={() => step(1)}>{i + 1} of {pics.length}, next</Button>}<div className="grow" />{(f.by === store.me?.id || boss) && <Button kind="quiet" onClick={async () => { try { await del(`/api/files/${f.id}`); hide(); toast(`${f.name} is out. The history keeps its name.`); reload(); } catch (e) { complain(e); } }}>Take it out</Button>}</>}><img className="big-pic" src={`/api/files/${f.id}`} alt={f.name} /><p className="dim">{nameOf(f.by)}, {day(f.at)} {time(f.at)}, {sizeText(f.size)}</p></Dialog>;
}

// ---- deciding
function Decide({ c, no }: { c: ClaimRow; no: boolean }) {
  const pays = c.toPayCents ?? 0;
  const yesText = `We pay ${usd(pays)}${c.grossCents ? ' more' : ''}: ${usd(c.estimateCents)} less the deductible of ${usd(c.deductibleCents, true)}. `;
  const noText = c.covered ? '' : `Not covered. ${coverText(c.coverWhy, { start: c.policyStart, end: c.policyEnd }, c.lossDate, lossName(c.loss))} `;
  const can = c.covered && c.estimateCents !== null && pays > 0; const [yes, setYes] = useState(can && !no); const [text, setText] = useState<string | null>(null); const [busy, run] = useBusy(); const [base] = useState(c.version);
  const words = text ?? (yes ? yesText : noText); const mute = !yes && !words.trim();
  const save = () => run(async () => { hide(); await savePatch(c.id, base, { status: yes ? 'decided' : 'closed', note: words.trim() || undefined }, yes ? <>Decided. Next: send <b>{usd(pays)}</b>.</> : <>{c.id} is closed.{c.reserveCents > 0 && ` ${usd(c.reserveCents, true)} released.`}</>); });
  useKeys({ 'Ctrl+Enter': () => { if (!mute && (!yes || can)) void save(); }, 'Alt+1': () => { if (can) { setYes(true); setText(null); } }, 'Alt+2': () => { setYes(false); setText(null); } }, { typing: true });
  return <Dialog title={`Decide ${c.id}, ${c.customer}`} onClose={hide} foot={<><Button kind="main" k="Ctrl ↵" disabled={busy || mute || (yes && !can)} onClick={save}>{yes ? 'We pay' : 'Say no and close'}</Button><Button onClick={hide}>Not yet</Button></>}>
    <div className="choice" role="radiogroup"><button role="radio" aria-checked={yes} className={yes ? 'on' : ''} disabled={!can} onClick={() => { setYes(true); setText(null); }}><b>We pay {can ? usd(pays) : ''}</b><small>{!c.covered ? 'It isn’t covered' : c.estimateCents === null ? 'There is no estimate yet' : pays === 0 ? 'There is nothing left to pay' : `${usd(c.estimateCents)} less ${usd(c.deductibleCents, true)}${c.grossCents ? `, less ${usd(c.grossCents)} paid` : ''}`}</small><Kbd k="Alt 1" /></button><button role="radio" aria-checked={!yes} className={!yes ? 'on' : ''} onClick={() => { setYes(false); setText(null); }}><b>We don’t pay</b><small>{c.covered ? 'Closes the claim' : 'Closes the claim and releases the money'}</small><Kbd k="Alt 2" /></button></div>
    <Field label={!yes && c.covered ? 'It is covered, so say why we don’t pay' : `Note on the file. Add what you told ${firstName(c.customer)}`}><textarea data-first rows={3} value={words} onChange={(e) => setText(e.target.value)} /></Field>
  </Dialog>;
}

// ---- notes and history in one line of time
function Timeline({ file, waiting, tab, setTab, composer }: { file: ClaimFile; waiting: boolean; tab: string; setTab: (t: any) => void; composer: React.RefObject<HTMLTextAreaElement | null> }) {
  const me = store.me!; const [text, setText] = useState(''); const [busy, run] = useBusy(); const key = useRef(newKey()); const id = file.claim.id; const fmt = store.today;
  useEffect(() => { let kept = ''; try { kept = sessionStorage.getItem(`note-${id}`) ?? ''; } catch { /* nowhere to keep it */ } setText(kept); }, [id]);
  const type = (t: string) => { setText(t); try { if (t) sessionStorage.setItem(`note-${id}`, t); else sessionStorage.removeItem(`note-${id}`); } catch { /* nowhere to keep it */ } };
  const calling = file.claim.step.key === 'call' && file.claim.adjusterId === me.id;
  const add = (call?: 'reached' | 'tried') => run(async () => { if (!text.trim()) return; await post(`/api/claims/${id}/notes`, { text, key: key.current, call }); key.current = newKey(); clearToasts('ok'); const c = file.claim; if (!call && c.step.late > 0 && c.adjusterId === me.id) toast(`Noted. It is still ${c.step.late} days late.`, 'ok', { label: 'Put it in the diary', run: () => diary([store.claims.byId.get(id) ?? c]) }); type(''); composer.current?.blur(); });
  const held = file.notes.filter((n) => n.hidden); const due = file.claim.followUp && file.claim.followUp <= store.today && file.claim.status !== 'closed' && !file.claim.followUpWhy?.startsWith('Note of') && (file.claim.adjusterId === me.id || (me.role === 'SUPERVISOR' && me.team === file.claim.office)); type Item = { at: string; n?: NoteRow; h?: HistoryRow; k: string };
  const items: Item[] = [...(tab === 'changes' ? [] : file.notes.filter((n) => !n.hidden).map((n) => ({ at: n.at, n, k: 'n' + n.id }))), ...(tab === 'notes' ? [] : file.history.filter((h) => h.field !== 'note').map((h) => ({ at: h.at, h, k: 'h' + h.n })))].sort((a, b) => (a.at === b.at ? (a.k < b.k ? 1 : -1) : a.at < b.at ? 1 : -1));
  return <Panel title="File" className="timeline" act={<div className="tabs" role="tablist">{[['all', 'Everything'], ['notes', waiting ? 'Notes' : `Notes ${file.notes.length - held.length}`], ['changes', waiting ? 'Changes' : `Changes ${file.history.filter((h) => h.field !== 'note').length}`]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}<Kbd k="T" /></div>}>
    {me.role !== 'AUDITOR' && tab !== 'changes' && <div className="composer"><textarea ref={composer} rows={text ? Math.min(8, Math.max(2, text.split('\n').length + 1)) : 1} value={text} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void add(calling ? 'reached' : undefined); } else if (e.key === 'Enter' && e.altKey && calling) { e.preventDefault(); void add('tried'); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); } }} placeholder={calling ? `You called ${firstName(file.claim.customer)}. What came of it?` : 'Write a note'} aria-label="Write a note" />{text ? !calling && <Button kind="main" k="Ctrl ↵" disabled={busy} onClick={() => add()}>Add</Button> : <Kbd k="N" />}</div>}
    {me.role !== 'AUDITOR' && tab !== 'changes' && calling && <div className="acts outcome"><Button kind="main" k="Ctrl ↵" disabled={busy || !text.trim()} onClick={() => add('reached')}>Reached {firstName(file.claim.customer)}</Button><Button k="Alt ↵" disabled={busy || !text.trim()} onClick={() => add('tried')}>Not reached</Button><Button kind="quiet" disabled={busy || !text.trim()} onClick={() => add()}>Only a note</Button></div>}
    {due && <p className="held"><Icon n="diary" size={13} /><span>In the diary for {day(file.claim.followUp, fmt)}{file.claim.followUpWhy && `: ${file.claim.followUpWhy}`} <button className="as-link" onClick={() => void savePatch(id, file.claim.version, { followUp: null }, 'Out of the diary.')}>Done with it</button> or <button className="as-link" onClick={() => diary([file.claim])}>another day</button></span></p>}
    {held.length > 0 && tab !== 'changes' && <p className="dim held"><Icon n="lock" size={13} /> {plural(held.length, 'more note')} by the adjuster, the last on {day(held.at(-1)!.at, fmt)} by {nameOf(held.at(-1)!.by)}. They can be about money, so intake doesn’t read them.</p>}
    <ol className="file">{items.map((i) => i.n ? <li key={i.k} className={`note ${store.people.get(i.n.by)?.role === 'INTAKE' ? 'intake' : ''} ${i.n.back ? 'back' : ''}`}><time title={i.at.replace('T', ' ')}>{day(i.at, fmt)}<small>{time(i.at)}</small></time><div><b>{nameOf(i.n.by)}</b>{i.n.back && <small className="outcome-tag tried">taken back</small>}{i.n.call && <small className={`outcome-tag ${i.n.call}`}>{i.n.call === 'reached' ? 'reached' : 'not reached'}</small>}{<p>{i.n.text.replace(/-([A-Z]{2})$/, '-\u2060$1')}</p>}</div></li> : <li key={i.k} className="change"><time title={i.at.replace('T', ' ')}>{day(i.at, fmt)}<small>{time(i.at)}</small></time><div><b>{nameOf(i.h!.userId)}</b> <ChangeText h={i.h!} /></div></li>)}{items.length === 0 && <li className="none dim">{waiting ? 'Fetching the notes…' : tab === 'changes' ? 'Nothing has been changed since the old program was emptied on December 1, 2026. Every change from now on is written here, and nobody can edit it.' : 'No notes yet.'}</li>}</ol>
  </Panel>;
}

function Finding({ f, first, reload }: { f: ClaimFile['findings'][number]; first: boolean; reload: () => void }) {
  const me = store.me!; const may = me.role === 'SUPERVISOR' && me.team === f.office;
  return <div className="finding"><Icon n="help" /><p><b>From the old data.</b> {f.text} <span className="dim">{f.action}</span></p>{may && <Button k={first ? 'Q' : undefined} onClick={() => show(<Settle f={f} done={reload} />)}>Settle it</Button>}</div>;
}
export function Settle({ f, done }: { f: ClaimFile['findings'][number]; done: () => void }) {
  const [t, setT] = useState(''); const [sep, setSep] = useState(false); const [busy, run] = useBusy();
  return <Dialog title="Settle a question about the old data" onClose={hide} foot={<><Button kind="main" k="↵" disabled={busy || !t.trim()} onClick={() => run(async () => { await post(`/api/findings/${f.id}/settle`, { text: t, separate: sep }); hide(); toast('Settled.'); if (store.findings) await loadFindings(); if (sep) { store.customers.clear(); } done(); })}>Settled</Button><Button onClick={hide}>Leave it open</Button></>}><p>{f.text}</p><p className="dim">{f.action}</p>{f.kind === 'customer' && <label className="check"><input type="checkbox" checked={sep} onChange={(e) => setSep(e.target.checked)} /> These are two people, separate them</label>}<Field label="What did you find?" hint="Goes into the history with your name."><input data-first value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && t.trim()) (e.currentTarget.closest('.dialog')!.querySelector('button.main') as HTMLButtonElement).click(); }} /></Field></Dialog>;
}
export function OldRecord({ file }: { file: { old: { kind: string; id: string; row: Record<string, string> }[] } }) {
  return <Dialog title="As it was in the old program" wide onClose={hide}><p className="dim">Word for word, before dates and money were put into one form. These rows can't be changed.</p>{file.old.length === 0 && <p>This one was opened in the portal. The old program never had it.</p>}{file.old.map((o) => <div className="old-row" key={o.kind + o.id}><h4>{o.kind} {o.id}</h4><dl>{Object.entries(o.row).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || <span className="dim">empty</span>}</dd></div>)}</dl></div>)}</Dialog>;
}
