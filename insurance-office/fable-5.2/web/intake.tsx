import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClaimRow, CustomerRow, HistoryRow, PolicyRow } from '../shared/model.ts';
import { addDays, day, daysBetween, firstName, isDay, plural, time, usd } from '../shared/format.ts';
import { coverage, coverText, HARM } from '../shared/rules.ts';
import { get, newKey, patch, post, upload } from './api.ts';
import { assign, hide, show } from './actions.tsx';
import { lossName, lossShort } from './defs.tsx';
import { Finder } from './finder.tsx';
import { ChangeText, OldRecord, Panel } from './claim.tsx';
import { useKeys } from './keys.ts';
import { back, go, useRoute } from './router.ts';
import { hear, nameOf, store, useStore, useTable } from './store.ts';
import { Button, complain, Dialog, Field, Icon, Kbd, ProductIcon, StatusTag, toast, useBusy, Who } from './ui.tsx';

export function IntakeMorning() {
  const s = useStore(); const rows = useTable(store.claims); useTable(store.policies);
  const tray = useMemo(() => (rows ?? []).filter((r) => r.step.key === 'assign' && !r.adjusterId).sort((a, b) => a.reported.localeCompare(b.reported)), [rows]);
  const today = useMemo(() => (rows ?? []).filter((r) => r.reported === s.today).reverse(), [rows, s.today]);
  const [at, setAt] = useState(0); const cur = Math.min(at, tray.length - 1);
  useKeys({ ArrowDown: () => setAt(Math.min(tray.length - 1, cur + 1)), ArrowUp: () => setAt(Math.max(0, cur - 1)), j: () => setAt(Math.min(tray.length - 1, cur + 1)), k: () => setAt(Math.max(0, cur - 1)), h: () => { if (tray[cur]) assign([tray[cur]]); }, Enter: () => { if (tray[cur]) go(`/claims/${tray[cur].id}`); }, i: () => document.getElementById('who-calls')?.focus() });
  return <section className="page morning intake-morning">
    <div className="calling"><h1>Who is calling?</h1><Finder intake autoFocus /><p className="dim hint-line">Choose the policy and take the claim down. <Kbd k="Enter" /> takes the first one.</p></div>
    <div className="intake-cols">
      <Panel title={<>To hand on <small>{tray.length}</small></>} act={<span className="dim">oldest first <Kbd k="↓" /> then <Kbd k="H" /></span>}>{tray.length === 0 ? <p className="dim pad">Every claim is with somebody.</p> : <table className="mini rowy"><thead><tr><th>Claim</th><th>Customer</th><th>What</th><th>Office</th><th className="num">Waiting</th><th /></tr></thead><tbody>{tray.map((r, i) => <tr key={r.id} className={i === cur ? 'at' : ''} onClick={() => go(`/claims/${r.id}`)} onMouseMove={() => i !== cur && setAt(i)}><td><b className="id">{r.id}</b></td><td>{r.customer}</td><td><span className="with-icon"><ProductIcon p={r.product} />{lossShort(r.loss)}</span></td><td>{r.office}</td><td className={`num ${r.ageDays > 7 ? 'hot' : ''}`}>{plural(r.ageDays, 'day')}</td><td className="num"><Button kind="quiet" onClick={(e) => { e.stopPropagation(); assign([r]); }}>Hand to…</Button></td></tr>)}</tbody></table>}</Panel>
      <Panel title={<>Opened today <small>{today.length}</small></>}>{today.length === 0 ? <p className="dim pad">Nothing yet this morning.</p> : <table className="mini rowy"><tbody>{today.map((r) => <tr key={r.id} onClick={() => go(`/claims/${r.id}`)}><td><b className="id">{r.id}</b></td><td>{r.customer}</td><td>{lossShort(r.loss)}</td><td><Who id={r.adjusterId} /></td></tr>)}</tbody></table>}</Panel>
    </div>
  </section>;
}

export function NewClaim() {
  const s = useStore(); const route = useRoute(); const id = route.searchParams.get('policy') ?? ''; const policies = useTable(store.policies); const customers = useTable(store.customers); const claims = useTable(store.claims);
  const p = policies ? store.policies.byId.get(id) : undefined; const cust = p && customers ? store.customers.byId.get(p.customerId) : undefined;
  const blank = { lossDate: s.today, loss: '', place: '', what: '', note: '', adjusterId: '', otherName: '', otherPhone: '' }; const [f, setF] = useState<typeof blank>(() => { try { return { ...blank, ...JSON.parse(sessionStorage.getItem(`new-${id}`) ?? '{}') }; } catch { return blank; } }); const [again] = useState(f.what !== ''); const [key] = useState(newKey); const [busy, run] = useBusy(); const [tried, setTried] = useState(false); const [asked, setAsked] = useState(false); const [papers, setPapers] = useState<File[]>([]); const form = useRef<HTMLFormElement>(null);
  const put = (x: Partial<typeof f>) => setF((o) => { const n = { ...o, ...x }; try { if (n.what || n.note) sessionStorage.setItem(`new-${id}`, JSON.stringify(n)); } catch { /* nowhere to keep it */ } return n; });
  const placeSet = useRef(false); useEffect(() => { if (cust && p && !placeSet.current) { placeSet.current = true; if (!f.place) put({ place: p.product === 'HOME' ? `${cust.address}, ${cust.town}` : '' }); } }, [cust, p]);
  const desk = useMemo(() => !p ? [] : [...s.people.values()].filter((x) => x.role === 'ADJUSTER' && !x.left && x.team === p.office).map((x) => { const own = (claims ?? []).filter((c) => c.adjusterId === x.id && c.status !== 'closed'); return { p: x, open: own.length, late: own.filter((c) => c.step.late > 0).length, knows: (claims ?? []).some((c) => c.adjusterId === x.id && c.customerId === p.customerId) }; }).sort((a, b) => a.open - b.open), [p, claims, s.people]);
  const early = isDay(f.lossDate) && f.lossDate > s.today; const cover = p && f.loss && isDay(f.lossDate) && !early ? coverage(f.lossDate, f.loss, p) : null;
  const near = useMemo(() => (claims ?? []).filter((c) => cust && (c.customerId === cust.id || c.customerId === cust.alsoId) && isDay(f.lossDate) && Math.abs(daysBetween(c.lossDate, f.lossDate)) <= 3), [claims, cust, f.lossDate]);
  const twin = near.find((c) => c.policyId === id && c.lossDate === f.lossDate && c.loss === f.loss);
  const miss = !isDay(f.lossDate) ? 'lossDate' : !f.loss ? 'loss' : !f.what.trim() ? 'what' : '';
  const save = () => run(async () => {
    setTried(true); if (miss) { form.current?.querySelector<HTMLElement>(`[name=${miss}]`)?.focus(); return; }
    if (f.loss === HARM && !f.otherName.trim() && !asked) { setAsked(true); form.current?.querySelector<HTMLElement>('[name=otherName]')?.focus(); return; }
    const c = await post<ClaimRow>('/api/claims', { policyId: id, key, ...f, adjusterId: f.adjusterId || null });
    for (const x of papers) await upload(`/api/claims/${c.id}/files`, x).catch(complain);
    try { sessionStorage.removeItem(`new-${id}`); } catch { /* it was never kept */ }
    toast(<><b>{c.id}</b> is open{c.adjusterId ? ` and with ${nameOf(c.adjusterId)}` : ', and still to be handed on'}.</>, 'ok', { label: 'Look at it', run: () => go(`/claims/${c.id}`) }); go('/');
  });
  useKeys({ 'Ctrl+Enter': () => void save(), Escape: () => back('/') }, { typing: true });
  if (policies && !p) return <section className="page"><div className="empty"><p><b>There is no policy {id}.</b></p><Button onClick={() => go('/')}>Look again</Button></div></section>;
  if (!p || !cust) return <section className="page" aria-busy="true" />;
  const all = Object.keys(s.codes.losses);
  return <section className="page new-claim">
    <header className="claim-head"><div className="crumbs"><button className="btn quiet" onClick={() => back('/')}><Icon n="left" /><span>Somebody else</span><Kbd k="Esc" /></button></div><div className="claim-title"><div><h1>New claim for {cust.name}</h1><p><span className="with-icon"><ProductIcon p={p.product} />{p.insured}</span><b className="id">{p.id.slice(0, -4)}<em>{p.id.slice(-4)}</em></b><span><Icon n="phone" size={13} /> {cust.phone}</span><span>{cust.address}, {cust.town}</span></p></div></div></header>
    <div className="new-cols">
      <form ref={form} className="panel new-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {again && <p className="dim">This is what you had written before you left. <button type="button" className="as-link" onClick={() => { try { sessionStorage.removeItem(`new-${id}`); } catch { /* it was never kept */ } setF({ ...blank, place: p.product === 'HOME' ? `${cust.address}, ${cust.town}` : '' }); }}>Start again</button></p>}
        <div className="two"><Field label="Which day did it happen?" bad={isDay(f.lossDate) && f.lossDate > s.today ? 'That day hasn’t come yet' : tried && !isDay(f.lossDate) ? 'Needed' : null}><input data-first autoFocus name="lossDate" type="date" max={s.today} value={f.lossDate} onChange={(e) => put({ lossDate: e.target.value })} /></Field><div className="quick">{[['Today', 0], ['Yesterday', -1], ['Two days ago', -2]].map(([n, d]) => <button type="button" key={n} className={f.lossDate === addDays(s.today, d as number) ? 'chip on' : 'chip'} onClick={() => put({ lossDate: addDays(s.today, d as number) })}>{n}</button>)}</div></div>
        <Field label="What kind of loss?" bad={tried && !f.loss ? 'Choose one' : null}><select name="loss" value={f.loss} onChange={(e) => put({ loss: e.target.value })}><option value="">Choose</option><optgroup label="This policy pays for">{p.covers.map((k) => <option key={k} value={k}>{lossName(k)}</option>)}</optgroup><optgroup label="Not on this policy">{all.filter((k) => !p.covers.includes(k)).map((k) => <option key={k} value={k}>{lossName(k)}</option>)}</optgroup></select></Field>
        {f.loss === HARM && <div className="two"><Field label="Who was harmed?" bad={asked && !f.otherName.trim() ? 'Ask for a name. If nobody knows yet, send it again without one.' : null}><input name="otherName" value={f.otherName} onChange={(e) => put({ otherName: e.target.value })} placeholder="The other person" /></Field><Field label="Their phone"><input value={f.otherPhone} onChange={(e) => put({ otherPhone: e.target.value })} inputMode="tel" /></Field></div>}
        <Field label="Where?"><input name="place" value={f.place} onChange={(e) => put({ place: e.target.value })} placeholder={cust.town} /></Field>
        <Field label="What happened?" bad={tried && !f.what.trim() ? 'Needed' : null}><textarea name="what" rows={3} value={f.what} onChange={(e) => put({ what: e.target.value })} placeholder="In the customer's own words" /></Field>
        <Field label="For the adjuster"><input value={f.note} onChange={(e) => put({ note: e.target.value })} placeholder="Nobody hurt. Best time to reach them is after 4." /></Field>
        <label className="papers new"><input type="file" multiple hidden onChange={(e) => setPapers([...papers, ...(e.target.files ?? [])])} /><span className="btn quiet"><Icon n="clip" /><span>{papers.length ? `${papers.map((x) => x.name).join(', ')}. Add more` : 'Add photos or papers from the email'}</span></span></label>
        <Field label={`Hand it to, at ${p.office}`}><div className="desk" role="radiogroup" onKeyDown={(e) => { const d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); const all = [...e.currentTarget.querySelectorAll('button')]; const n = (all.indexOf(document.activeElement as HTMLButtonElement) + d + all.length) % all.length; all[n].focus(); put({ adjusterId: desk[n].p.id }); }}>{desk.map((x) => <button type="button" key={x.p.id} role="radio" aria-checked={f.adjusterId === x.p.id} className={f.adjusterId === x.p.id ? 'on' : ''} onClick={() => put({ adjusterId: f.adjusterId === x.p.id ? '' : x.p.id })}><b>{x.p.name}</b><small>{x.open} open{s.me!.role === 'INTAKE' ? '' : `, ${x.late} late`}{x.knows && `. Knows ${firstName(cust.name)}`}</small></button>)}</div></Field>
        {twin && <div className="look"><p className="warn"><Icon n="alert" /> {twin.id} is already on file for this policy, that day and this kind of loss: “{twin.what}” If it is the same one, add a note there instead.</p><div className="acts"><Button onClick={() => go(`/claims/${twin.id}`)}>Open {twin.id}</Button></div></div>}
        <div className="acts"><Button kind="main" type="submit" k="Ctrl ↵" disabled={busy}>{twin ? 'It is another loss, open it' : f.adjusterId ? `Open it and hand it to ${firstName(nameOf(f.adjusterId))}` : 'Open it, hand it on later'}</Button><Button onClick={() => back('/')}>Leave it</Button></div>
      </form>
      <aside>
        <Panel title="Is it covered?">{!cover ? <div className="verdict"><Icon n="help" size={18} /><div><b>{early ? 'That day hasn’t come yet' : 'Choose the kind of loss'}</b><p>The policy {p.active ? `has been running since ${day(p.start)}` : `ended on ${day(p.end)}`}.</p></div></div> : <div className={`verdict ${cover.covered ? 'yes' : 'no'}`}><Icon n={cover.covered ? 'check' : 'x'} size={18} /><div><b>{cover.covered ? 'Covered' : 'Not covered'}</b><p>{coverText(cover.why, p, f.lossDate, lossName(f.loss))}{!cover.covered && ' Take it down anyway; the adjuster tells the customer.'}</p></div></div>}
          <dl className="facts"><dt>Pays up to</dt><dd>{usd(p.limitCents, true)}</dd><dt>Deductible</dt><dd>{usd(p.deductibleCents, true)}</dd><dt>Pays for</dt><dd>{p.covers.map(lossShort).join(', ')}</dd></dl></Panel>
        {near.length > 0 && <Panel title="Already on file around that day"><ul className="others">{near.map((o) => <li key={o.id}><button onClick={() => go(`/claims/${o.id}`)}><b className="id">{o.id}</b><span>{lossShort(o.loss)}, {day(o.lossDate)}. {o.what}</span><StatusTag s={o.status} /></button></li>)}</ul><p className="dim pad">If it is the same loss, add a note there instead of opening it twice.</p></Panel>}
      </aside>
    </div>
  </section>;
}

function Contact({ c, done }: { c: CustomerRow; done: () => void }) {
  const [f, setF] = useState({ phone: c.phone, email: c.email, address: c.address, town: c.town }); const [busy, run] = useBusy(); const towns = [...new Set((store.customers.rows ?? []).map((x) => x.town))].sort();
  const save = () => run(async () => { const change = Object.fromEntries((Object.keys(f) as (keyof typeof f)[]).filter((k) => f[k] !== c[k]).map((k) => [k, { was: c[k], is: f[k] }])); if (Object.keys(change).length) { await patch(`/api/customers/${c.id}`, change); toast('Corrected.'); } hide(); done(); });
  return <Dialog title={`Reach ${c.name}`} onClose={hide} foot={<><Button kind="main" k="↵" disabled={busy} onClick={save}>Save</Button><Button onClick={hide}>Leave it</Button></>}><form className="contact" onSubmit={(e) => { e.preventDefault(); void save(); }}><Field label="Phone"><input data-first value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" /></Field><Field label="Email"><input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} inputMode="email" spellCheck={false} /></Field><Field label="Address"><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field><Field label="Town"><input list="towns" value={f.town} onChange={(e) => setF({ ...f, town: e.target.value })} /></Field><datalist id="towns">{towns.map((t) => <option key={t} value={t} />)}</datalist><button type="submit" hidden /></form><p className="dim">What it was before stays in the history, with your name.</p></Dialog>;
}

interface CustFile { customer: CustomerRow; also: CustomerRow | null; policies: PolicyRow[]; claims: ClaimRow[]; old: any[]; history: HistoryRow[] }
export function CustomerPage({ id }: { id: string }) {
  const s = useStore(); const route = useRoute(); const want = route.searchParams.get('policy'); const [f, setF] = useState<CustFile | null>(null); const [gone, setGone] = useState(''); const [at, setAt] = useState(0);
  const load = (first: boolean) => get<CustFile>(`/api/customers/${id}`).then((x) => { setF(x); if (first) { const i = x.policies.findIndex((p) => p.id === want); setAt(Math.max(0, i)); } }, (e) => setGone(e.message));
  useEffect(() => { setF(null); void load(true); return hear((e) => { if (e.type === 'customer' || e.type === 'again') void load(false); }); }, [id]);
  const fix = () => { if (f && s.me!.role !== 'AUDITOR') show(<Contact c={f.customer} done={() => void load(false)} />); };
  const may = s.me!.role === 'INTAKE' || s.me!.role === 'SUPERVISOR'; const n = f ? f.policies.length + f.claims.length : 0; const p = f?.policies[at];
  const open = () => { if (!f) return; if (at >= f.policies.length) go(`/claims/${f.claims[at - f.policies.length].id}`); else if (may) go(`/new?policy=${f.policies[at].id}`); };
  useKeys({ Escape: () => back('/customers'), ArrowDown: () => setAt(Math.min(n - 1, at + 1)), ArrowUp: () => setAt(Math.max(0, at - 1)), j: () => setAt(Math.min(n - 1, at + 1)), k: () => setAt(Math.max(0, at - 1)), Enter: open, o: () => { if (may && p) go(`/new?policy=${p.id}`); }, w: fix });
  if (gone) return <section className="page"><div className="empty"><p><b>{gone}</b></p><Button onClick={() => go('/customers')}>All customers</Button></div></section>;
  if (!f) return <section className="page" aria-busy="true" />;
  const c = f.customer; const oldName = (x: CustomerRow) => f.old.find((o) => o.id === x.id)?.row.name ?? x.name;
  return <section className="page customer-page">
    <header className="claim-head"><div className="crumbs"><button className="btn quiet" onClick={() => back('/customers')}><Icon n="left" /><span>Back</span><Kbd k="Esc" /></button></div><div className="claim-title"><div><h1>{c.name}</h1><p><b className="id">{c.id}</b>{f.also && <span>also {f.also.id}</span>}<span><Icon n="phone" size={13} /> {c.phone}</span>{(c.email || f.also?.email) && <span><Icon n="mail" size={13} /> {c.email || f.also?.email}</span>}<span><Icon n="pin" size={13} /> {c.address}, {c.town}</span><span>Born {c.born}</span><span>With us since {day(f.also && f.also.since < c.since ? f.also.since : c.since)}</span></p></div><div className="grow" />{s.me!.role !== 'AUDITOR' && <Button icon="pen" k="W" onClick={fix}>Correct</Button>}</div></header>
    {f.also && <div className="finding"><Icon n="people" /><p><b>One person, two numbers.</b> The old program had “{oldName(f.customer)}” as {c.id} and “{oldName(f.also)}” as {f.also.id}, with the same phone and year of birth. Both numbers open this page, and everything under either is here.</p></div>}
    <div className="cust-cols">
      <Panel title={<>Policies <small>{f.policies.length}</small></>}><table className="mini rowy"><thead><tr><th>Policy</th><th>What is insured</th><th>Runs</th><th className="num">Pays up to</th><th className="num">Deductible</th><th className="num">Premium</th><th>Pays for</th>{may && <th />}</tr></thead><tbody>{f.policies.map((x, i) => <tr key={x.id} className={`${i === at ? 'at' : ''} ${x.active ? '' : 'over'}`} onMouseMove={() => i !== at && setAt(i)}><td><b className="id">{x.id.slice(0, -4)}<em>{x.id.slice(-4)}</em></b></td><td><span className="with-icon"><ProductIcon p={x.product} />{x.insured}</span></td><td>{x.end ? `${day(x.start)} to ${day(x.end)}` : `since ${day(x.start)}`}{x.endedBecause && <small className="dim"> ({x.endedBecause})</small>}</td><td className="num">{usd(x.limitCents, true)}</td><td className="num">{usd(x.deductibleCents, true)}</td><td className="num">{usd(x.premiumCents, true)}</td><td className="wrap">{x.covers.map(lossShort).join(', ')}</td>{may && <td className="num"><Button k="O" onClick={() => go(`/new?policy=${x.id}`)}>New claim</Button></td>}</tr>)}</tbody></table></Panel>
      <Panel title={<>Claims <small>{f.claims.length}</small></>}>{f.claims.length === 0 ? <p className="dim pad">Never had one.</p> : <table className="mini rowy"><thead><tr><th>Claim</th><th>What</th><th>Day</th><th>Status</th><th>Adjuster</th><th>What happened</th>{s.me!.role !== 'INTAKE' && <th className="num">Paid</th>}</tr></thead><tbody>{f.claims.map((r, i) => <tr key={r.id} className={i + f.policies.length === at ? 'at' : ''} onMouseMove={() => i + f.policies.length !== at && setAt(i + f.policies.length)} onClick={() => go(`/claims/${r.id}`)}><td><b className="id">{r.id}</b></td><td><span className="with-icon"><ProductIcon p={r.product} />{lossShort(r.loss)}</span></td><td>{day(r.lossDate)}</td><td><StatusTag s={r.status} /></td><td><Who id={r.adjusterId} /></td><td className="wrap">{r.what}</td>{s.me!.role !== 'INTAKE' && <td className="num">{usd(r.paidCents)}</td>}</tr>)}</tbody></table>}</Panel>
      {f.history.length > 0 && <Panel title="Changes">{f.history.map((h) => <div key={h.n} className="line words"><small className="dim num">{day(h.at, s.today)} {time(h.at)}</small><span><b>{nameOf(h.userId)}</b> <ChangeText h={h} /></span></div>)}</Panel>}
      <button className="btn link old" onClick={() => show(<OldRecord file={f} />)}>As it was in the old program</button>
    </div>
  </section>;
}
