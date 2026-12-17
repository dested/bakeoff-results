import { useEffect, useMemo, useState } from 'react';
import type { ClaimRow, HistoryRow, PaymentRow, Person, StepKey } from '../shared/model.ts';
import { dayLong, daysBetween, firstName, plural, time, usd } from '../shared/format.ts';
import { maySign, STEP_GROUP, STEP_ORDER } from '../shared/rules.ts';
import { get } from './api.ts';
import { assign, diary, signMany, signOne, warningsFor } from './actions.tsx';
import { lossShort } from './defs.tsx';
import { useKeys } from './keys.ts';
import { go } from './router.ts';
import { loadFindings, nameOf, store, useStore, useTable } from './store.ts';
import { Button, DueText, Icon, Kbd, ProductIcon, StatusTag, Who } from './ui.tsx';
import { ChangeText, Panel } from './claim.tsx';
import { IntakeMorning } from './intake.tsx';
import { trail } from './list.tsx';

export function Morning() {
  const me = useStore().me!;
  return me.role === 'INTAKE' ? <IntakeMorning /> : me.role === 'ADJUSTER' ? <AdjusterMorning me={me} /> : me.role === 'SUPERVISOR' ? <SupervisorMorning me={me} /> : <AuditorMorning />;
}
/** Nothing is said about the day before the rows are here: an empty desk and a slow line must not look the same. */
const Wait = ({ name }: { name: string }) => <section className="page morning" aria-busy="true"><header className="hello"><h1>{greeting()}, {firstName(name)}.</h1><p>{dayLong(store.today)}.</p></header></section>;
function greeting() { const h = new Date().getHours(); return document.documentElement.dataset.film || h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
const openWith = (ids: string[], id: string, title = 'Morning') => { trail.ids = ids; trail.url = '/'; trail.title = title; trail.at = id; go(`/claims/${id}`); };

function AdjusterMorning({ me }: { me: Person }) {
  const s = useStore(); const rows = useTable(store.claims);
  const mine = useMemo(() => (rows ?? []).filter((r) => r.adjusterId === me.id && r.status !== 'closed').sort((a, b) => b.step.heat - a.step.heat), [rows, me.id]);
  // What waits for a supervisor can't be moved by the adjuster, so it never takes one of the three places.
  const doable = useMemo(() => mine.filter((r) => r.step.key !== 'sign'), [mine]); const three = doable.slice(0, 3); const rest = doable.slice(3, 23); const waiting = mine.filter((r) => r.step.key === 'sign'); const line = [...three, ...rest];
  const news = useMemo(() => mine.filter((r) => r.word || r.justHanded || r.sentBack).sort((a, b) => b.step.heat - a.step.heat), [mine]);
  const [at, setAt] = useState(0); const cur = Math.max(0, Math.min(at, line.length - 1)); const ids = line.map((r) => r.id); const overdue = mine.filter((r) => r.overdue).length;
  useEffect(() => { const i = trail.url === '/' ? ids.indexOf(trail.at) : -1; if (i >= 0) setAt(i); }, [rows === null]);
  useKeys({ '1': () => three[0] && openWith(ids, three[0].id), '2': () => three[1] && openWith(ids, three[1].id), '3': () => three[2] && openWith(ids, three[2].id), ArrowDown: () => setAt(cur < 3 ? Math.min(3, line.length - 1) : Math.min(line.length - 1, cur + 1)), ArrowUp: () => setAt(cur === 3 ? 0 : Math.max(0, cur - 1)), ArrowRight: () => setAt(Math.min(line.length - 1, cur + 1)), ArrowLeft: () => setAt(Math.max(0, cur - 1)), j: () => setAt(Math.min(line.length - 1, cur + 1)), k: () => setAt(Math.max(0, cur - 1)), Enter: () => line[cur] && openWith(ids, line[cur].id), d: () => line[cur] && diary([line[cur]]) });
  if (!rows) return <Wait name={me.name} />;
  return <section className="page morning">
    <header className="hello"><h1>{greeting()}, {firstName(me.name)}.</h1><p>{dayLong(s.today)}. You have <button className="as-link" onClick={() => go(`/claims?adjuster=${me.id}&status=new,open,decided&sort=-heat`)}>{plural(mine.length, 'open claim')}</button>{overdue > 0 && <>, <button className="as-link hot" onClick={() => go(`/claims?adjuster=${me.id}&watch=overdue&sort=-quiet`)}>{overdue} quiet for more than 30 days</button></>}, with {usd(mine.reduce((n, r) => n + r.reserveCents, 0), true)} set aside.</p></header>
    <h2 className="band">{three.length === 0 ? 'Nothing is waiting for you.' : three[0].step.late > 0 ? `${['', 'One', 'Two', 'Three'][three.filter((r) => r.step.late > 0).length]} that can’t wait` : 'Next up'}</h2>
    <div className="three">{three.map((r, i) => <article key={r.id} className={`urgent ${i === cur ? 'at' : ''}`} onClick={() => openWith(ids, r.id)} onMouseMove={() => i !== cur && setAt(i)}>
      <header><kbd>{i + 1}</kbd><b className="id">{r.id}</b><span className="with-icon dim"><ProductIcon p={r.product} />{lossShort(r.loss)}</span><div className="grow" /><DueText step={r.step} /></header>
      <h3>{r.step.text}</h3><p className="why">{r.step.why}</p>
      <footer><b>{r.customer}</b><span>{r.phone}</span><span>{r.town}</span></footer></article>)}</div>
    <div className="morning-cols">
      <Panel title={<>Then, in this order <small>weighed by lateness, money and who is asking</small></>} act={<button className="btn quiet" onClick={() => go(`/claims?adjuster=${me.id}&status=new,open,decided&sort=-heat`)}><span>All {mine.length}</span><Kbd k="G C" /></button>}><ClaimLines rows={rest} cur={cur - 3} onAt={(i) => setAt(i + 3)} open={(id) => openWith(ids, id)} /></Panel>
      <div className="stack">
        <ForYou mine={mine} open={(id) => openWith(news.map((r) => r.id), id)} news={news} />
        <Panel title="Your desk, by what is next"><StepBars rows={mine} to={(k) => `/claims?adjuster=${me.id}&next=${k}&sort=-heat`} /></Panel>
        {waiting.length > 0 && <Panel title="Waiting for a signature">{waiting.map((r) => <button key={r.id} className="line" onClick={() => openWith(waiting.map((x) => x.id), r.id)}><b className="id">{r.id}</b><span>{r.customer}</span><span className="num">{usd(r.waitingCents)}</span><DueText step={r.step} /></button>)}</Panel>}
        <NewsPanel />
      </div>
    </div>
  </section>;
}
/** What colleagues did to this desk since its owner last touched the claim: notes, new claims, payments sent back. */
function ForYou({ mine, news, open }: { mine: ClaimRow[]; news: ClaimRow[]; open: (id: string) => void }) {
  void mine; if (!news.length) return null;
  // One note on many claims is one piece of news.
  const round = Map.groupBy(news.filter((r) => r.word?.many && !r.sentBack && !r.justHanded), (r) => `${r.word!.by}/${r.word!.text}`); const single = news.filter((r) => ![...round.values()].some((l) => l.length > 1 && l.includes(r)));
  return <Panel title={<>From colleagues <small>{[...round.values()].filter((l) => l.length > 1).length + single.length}</small></>} className="for-you">{[...round.values()].filter((l) => l.length > 1).map((l) => <button key={l[0].id} className="line words" onClick={() => go(`/claims?only=${l.map((r) => r.id).join(',')}&as=${encodeURIComponent(`with a note from ${firstName(nameOf(l[0].word!.by))}`)}&sort=-heat`)}><b className="id">{l.length} claims</b><span><b>{firstName(nameOf(l[0].word!.by))}</b>: “{l[0].word!.text}”</span></button>)}{single.slice(0, 8).map((r) => <button key={r.id} className="line words" onClick={() => open(r.id)}><b className="id">{r.id}</b><span>{r.sentBack ? <><b>{firstName(nameOf(r.sentBack.by))}</b> sent back {usd(r.sentBack.amountCents)} to {r.sentBack.payee}: “{r.sentBack.why}”</> : r.word ? <><b>{firstName(nameOf(r.word.by))}</b> on {r.customer}: “{r.word.text.length > 150 ? r.word.text.slice(0, 147) + '…' : r.word.text}”</> : <><b>{firstName(nameOf(r.assignedBy))}</b> handed you {r.customer}. {r.step.text}.</>}</span></button>)}</Panel>;
}
function ClaimLines({ rows, cur, onAt, open, who }: { rows: ClaimRow[]; cur?: number; onAt?: (i: number) => void; open: (id: string) => void; who?: boolean }) {
  if (!rows.length) return <p className="dim pad">Nothing else is due.</p>;
  return <table className="mini rowy lines"><tbody>{rows.map((r, i) => <tr key={r.id} className={i === cur ? 'at' : ''} onClick={() => open(r.id)} onMouseMove={() => i !== cur && onAt?.(i)}><td><b className="id">{r.id}</b></td><td className="cust">{r.customer}</td><td className="step-cell">{r.step.text}</td><td className="dim wide-only">{lossShort(r.loss)}</td>{who && <td><Who id={r.adjusterId} /></td>}<td><StatusTag s={r.status} /></td><td className="num"><DueText step={r.step} /></td></tr>)}</tbody></table>;
}
export function StepBars({ rows, to }: { rows: ClaimRow[]; to: (k: StepKey) => string }) {
  const n = STEP_ORDER.map((k) => ({ k, all: rows.filter((r) => r.step.key === k) })).filter((x) => x.all.length); const max = Math.max(1, ...n.map((x) => x.all.length));
  return <div className="bars">{n.map(({ k, all }) => { const late = all.filter((r) => r.step.late > 0).length; return <button key={k} className="bar-row" onClick={() => go(to(k))} title={`${all.length} in all, ${late} late`}><span>{STEP_GROUP[k]}</span><span className="bar"><i className="late" style={{ width: `${(late / max) * 100}%` }} /><i style={{ width: `${((all.length - late) / max) * 100}%` }} /></span><b className="num">{all.length}</b><small className="num">{late ? `${late} late` : ''}</small></button>; })}</div>;
}
function NewsPanel() {
  const s = useStore(); if (!s.news.length) return null;
  return <Panel title="Just now">{s.news.slice(0, 6).map((n, i) => <button key={i} className="line news" onClick={() => go(`/claims/${n.id}`)}><b className="id">{n.id}</b><span><b>{firstName(nameOf(n.by))}</b> {n.said}</span></button>)}{s.news.length > 6 && <button className="btn link" onClick={() => go(`/claims?only=${[...new Set(s.news.map((n) => n.id))].join(',')}`)}>And {s.news.length - 6} more, {plural(new Set(s.news.map((n) => n.id)).size, 'claim')} in all</button>}</Panel>;
}

function SupervisorMorning({ me }: { me: Person }) {
  const s = useStore(); const rows = useTable(store.claims); const pays = useTable(store.payments); useEffect(() => { void loadFindings().catch(() => {}); }, []);
  const team = useMemo(() => (rows ?? []).filter((r) => r.office === me.team && r.status !== 'closed'), [rows, me.team]);
  const all = useMemo(() => (pays ?? []).filter((p) => maySign(me, p, s.people.values())).sort((a, b) => a.date.localeCompare(b.date)), [pays, me, s.people]); const own = (pays ?? []).filter((p) => p.status === 'waiting' && p.enteredBy === me.id);
  const [at, setAt] = useState(0); const cur = Math.min(at, all.length - 1); const hand = team.filter((r) => r.step.key === 'assign').sort((a, b) => b.step.heat - a.step.heat); const left = hand.filter((r) => r.adjusterId); const overdue = team.filter((r) => r.overdue); const qs = (s.findings ?? []).filter((f) => f.open);
  const hot = useMemo(() => team.filter((r) => !['assign', 'sign'].includes(r.step.key) && r.step.late > 0).sort((a, b) => b.step.heat - a.step.heat).slice(0, 12), [team]);
  useKeys({ ArrowDown: () => setAt(Math.min(all.length - 1, cur + 1)), ArrowUp: () => setAt(Math.max(0, cur - 1)), j: () => setAt(Math.min(all.length - 1, cur + 1)), k: () => setAt(Math.max(0, cur - 1)), Enter: () => { if (all[cur]) openWith(all.map((p) => p.claimId), all[cur].claimId); }, a: () => { if (all[cur]) signOne(all[cur]); }, 'Shift+A': () => { if (all.length) signMany(all); }, h: () => { if (hand.length) assign(left.length ? left : hand); }, o: () => go(`/claims?office=${me.team}&watch=overdue&sort=-quiet`) });
  const people = [...s.people.values()].filter((p) => p.role === 'ADJUSTER' && p.team === me.team).map((p) => { const own = team.filter((r) => r.adjusterId === p.id); const late = own.filter((r) => r.step.late > 0).length; return { p, own, late, overdue: own.filter((r) => r.overdue).length, fresh: own.filter((r) => r.step.key === 'call').length, aside: own.reduce((n, r) => n + r.reserveCents, 0), heat: own.reduce((n, r) => n + Math.min(r.step.heat, 150), 0) }; }).filter((x) => x.own.length || !x.p.left).sort((a, b) => b.late - a.late);
  const most = Math.max(1, ...people.map((x) => x.own.length)); const here = people.filter((x) => !x.p.left); const mean = here.reduce((n, x) => n + x.late, 0) / Math.max(1, here.length); const down = here.filter((x) => x.late >= mean * 1.5 && x.late >= 8);
  if (!rows || !pays) return <Wait name={me.name} />;
  return <section className="page morning">
    <header className="hello"><h1>{greeting()}, {firstName(me.name)}.</h1><p>{dayLong(s.today)}. {me.team} has <button className="as-link" onClick={() => go(`/claims?office=${me.team}&status=new,open,decided&sort=-heat`)}>{plural(team.length, 'open claim')}</button>, <button className="as-link hot" onClick={() => go(`/claims?office=${me.team}&watch=overdue&sort=-quiet`)}>{overdue.length} overdue</button>, and {usd(team.reduce((n, r) => n + r.reserveCents, 0), true)} set aside.</p></header>
    <div className="do-first">
      <button className={all.length ? 'first-thing on' : 'first-thing'} onClick={() => all[0] && signOne(all[0])}><b className="num">{all.length}</b><span>{all.length === 1 ? 'payment needs' : 'payments need'} your signature<small>{all.length ? `${usd(all.reduce((n, p) => n + p.amountCents, 0))}${daysBetween(all[0].date, s.today) ? `, the oldest for ${plural(daysBetween(all[0].date, s.today), 'day')}` : ''}` : own.length ? `${plural(own.length, 'payment')} of yours ${own.length === 1 ? 'waits' : 'wait'} for somebody else` : 'Nothing is waiting'}</small></span><Kbd k="A" /></button>
      <button className={hand.length ? 'first-thing on' : 'first-thing'} onClick={() => go(`/claims?office=${me.team}&next=assign&sort=-age`)}><b className="num">{hand.length}</b><span>{hand.length === 1 ? 'claim has' : 'claims have'} nobody working on {hand.length === 1 ? 'it' : 'them'}<small>{left.length ? `${left.length} were left behind by ${nameOf(left[0].adjusterId)}` : hand.length ? 'From intake, not handed on yet' : 'Every claim is with somebody'}</small></span><Kbd k="H" /></button>
      {down.length ? <button className="first-thing on" onClick={() => go(`/claims?office=${me.team}&adjuster=${down[0].p.id}&watch=late&sort=-heat`)}><b className="num">{down[0].late}</b><span>late on {firstName(down[0].p.name)}’s desk<small>{down[0].own.length} open, more than anybody can keep up with</small></span></button>
        : <button className={overdue.length ? 'first-thing on' : 'first-thing'} onClick={() => go(`/claims?office=${me.team}&watch=overdue&sort=-quiet`)}><b className="num">{overdue.length}</b><span>overdue<small>{overdue.length ? 'Quiet for more than 30 days' : 'Nothing has been quiet for 30 days'}</small></span></button>}
    </div>
    <div className="morning-cols sup">
      <div className="stack">
        <Panel title="For your signature" act={all.length > 1 ? <Button kind="quiet" k="⇧ A" onClick={() => signMany(all)}>Sign for all</Button> : undefined}>{all.length === 0 ? <p className="dim pad">Nothing is waiting for you.</p> : <table className="mini rowy sign"><thead><tr><th>Claim</th><th>Customer</th><th>Pay to</th><th>Entered by</th><th className="num">Waiting</th><th className="num">Amount</th><th /></tr></thead><tbody>{all.map((p, i) => <SignRow key={p.id} p={p} at={i === cur} onAt={() => i !== cur && setAt(i)} open={() => openWith(all.map((x) => x.claimId), p.claimId)} />)}</tbody></table>}</Panel>
        <Panel title="The team" act={<small className="dim">Late: past its next step. Overdue: quiet for more than 30 days.</small>}><table className="mini rowy team"><thead><tr><th>Adjuster</th><th>Open</th><th className="num">Late</th><th className="num">Overdue</th><th className="num">To call</th><th className="num">Set aside</th></tr></thead><tbody>{people.map((x) => { const u = (q: string) => (e: React.MouseEvent) => { e.stopPropagation(); go(`/claims?office=${me.team}&adjuster=${x.p.id}&${q}&sort=-heat`); }; return <tr key={x.p.id} className={x.p.left ? 'over' : ''} onClick={u('status=new,open,decided')}><td><button onClick={u('status=new,open,decided')}><Who id={x.p.id} /></button></td><td><span className="load"><span className="bar"><i className="late" style={{ width: `${(x.late / most) * 100}%` }} /><i style={{ width: `${((x.own.length - x.late) / most) * 100}%` }} /></span><b className="num">{x.own.length}</b></span></td><td className="num"><button className="as-link" onClick={u('watch=late')}>{x.late || ''}</button></td><td className="num"><button className="as-link" onClick={u('watch=overdue')}>{x.overdue || ''}</button></td><td className="num"><button className="as-link" onClick={u('next=call')}>{x.fresh || ''}</button></td><td className="num">{usd(Math.round(x.aside / 100) * 100, true)}</td></tr>; })}</tbody></table></Panel>
        {hot.length > 0 && <Panel title={<>Longest past their time <small>weighed by lateness, money and who is asking</small></>} act={<button className="btn quiet" onClick={() => go(`/claims?office=${me.team}&watch=late&sort=-heat`)}><span>All {team.filter((r) => r.step.late > 0).length}</span></button>}><ClaimLines rows={hot} open={(id) => openWith(hot.map((x) => x.id), id)} who /></Panel>}
      </div>
      <div className="stack">
        {hand.length > 0 && <Panel title="To hand out" act={left.length > 0 ? <Button kind="quiet" icon="swap" k="H" onClick={() => assign(left)}>Hand on {firstName(nameOf(left[0].adjusterId))}’s {left.length}</Button> : undefined}>{hand.slice(0, 9).map((r) => <button key={r.id} className="line" onClick={() => openWith(hand.map((x) => x.id), r.id)}><b className="id">{r.id}</b><span>{r.customer}<small className="dim"> {r.adjusterId ? `was ${nameOf(r.adjusterId)}’s` : lossShort(r.loss)}</small></span><DueText step={r.step} /></button>)}{hand.length > 9 && <button className="btn link" onClick={() => go(`/claims?office=${me.team}&next=assign&sort=-age`)}>All {hand.length}</button>}</Panel>}
        {qs.length > 0 && <Panel title="Open questions about the old data" act={<button className="btn quiet" onClick={() => go('/questions')}><span>All {qs.length}</span></button>}>{qs.filter((f) => !['customer', 'leftover'].includes(f.kind)).slice(0, 4).map((f) => <button key={f.id} className="line words" onClick={() => go(f.claimId ? `/claims/${f.claimId}` : '/questions')}><Icon n="help" /><span>{f.text}</span></button>)}</Panel>}
        <NewsPanel />
      </div>
    </div>
  </section>;
}
function SignRow({ p, at, onAt, open }: { p: PaymentRow; at: boolean; onAt: () => void; open: () => void }) {
  const w = daysBetween(p.date, store.today); const c = store.claims.byId.get(p.claimId); const asking = c?.lastNote && /is asking|asked twice/i.test(c.lastNote.text); const look = warningsFor(p);
  return <tr className={at ? 'at' : ''} onClick={open} onMouseMove={onAt}><td><b className="id">{p.claimId}</b></td><td>{p.customer}</td><td title={look.join(' ') || undefined}>{look.length > 0 && <span className="warn-text look-icon"><Icon n="alert" size={13} /></span>}{p.payee}</td><td><Who id={p.enteredBy} /></td><td className={`num ${w > 7 ? 'hot' : ''}`}>{asking && <small className="tag hot-tag" title="The customer has been asking for this money">customer asks</small>}{w ? plural(w, 'day') : 'today'}</td><td className="num"><b>{usd(p.amountCents)}</b></td><td className="num"><Button k="A" onClick={(e) => { e.stopPropagation(); signOne(p); }}>Sign</Button></td></tr>;
}

function AuditorMorning() {
  const s = useStore(); const rows = useTable(store.claims); const [rep, setRep] = useState<any>(null); const [hist, setHist] = useState<{ rows: HistoryRow[]; chain: { ok: boolean; lines: number } } | null>(null);
  useEffect(() => { const f = () => { void get('/api/report').then(setRep).catch(() => {}); void get<any>('/api/history?limit=40').then(setHist).catch(() => {}); }; f(); void loadFindings().catch(() => {}); const t = setInterval(f, 30000); return () => clearInterval(t); }, [s.news.length]);
  const open = (rows ?? []).filter((r) => r.status !== 'closed'); const qs = (s.findings ?? []).filter((f) => f.open); const kinds = Object.entries(Object.groupBy(qs, (f) => f.kind));
  const tiles: [string, string, string][] = rep ? [[String(rep.openClaims), 'open claims', '/claims?status=new,open,decided&sort=-reported'], [usd(rep.openReserveCents, true), 'set aside for them', '/claims?status=new,open,decided&sort=-reserve'], [usd(rep.paidCents), 'paid, less what came back', '/payments?state=paid,back&sort=-date'], [String(rep.overdueClaims), 'overdue', '/claims?watch=overdue&sort=-quiet']] : [];
  if (!rows || !rep) return <Wait name={s.me!.name} />;
  return <section className="page morning">
    <header className="hello"><h1>{greeting()}, {firstName(s.me!.name)}.</h1><p>{dayLong(s.today)}. You can open everything here and change nothing.</p></header>
    <div className="tiles">{tiles.map(([n, l, to]) => <button key={l} className="tile" onClick={() => go(to)}><b>{n}</b><span>{l}</span></button>)}</div>
    <div className="morning-cols sup"><div className="stack">
      <Panel title="The three offices" act={<button className="btn quiet" onClick={() => go('/numbers')}><span>The numbers</span><Kbd k="G N" /></button>}><table className="mini rowy"><thead><tr><th>Office</th><th>Supervisor</th><th className="num">Open</th><th className="num">Overdue</th><th className="num">Set aside</th></tr></thead><tbody>{['North Shore', 'South Shore', 'Harbor'].map((o) => { const r = open.filter((x) => x.office === o); return <tr key={o} onClick={() => go(`/claims?office=${o}&status=new,open,decided&sort=-heat`)}><td><b>{o}</b></td><td>{[...s.people.values()].find((p) => p.role === 'SUPERVISOR' && p.team === o)?.name}</td><td className="num">{r.length}</td><td className="num">{r.filter((x) => x.overdue).length}</td><td className="num">{usd(r.reduce((n, x) => n + x.reserveCents, 0), true)}</td></tr>; })}</tbody><tfoot><tr><td>All</td><td /><td className="num">{open.length}</td><td className="num">{open.filter((x) => x.overdue).length}</td><td className="num">{usd(open.reduce((n, x) => n + x.reserveCents, 0), true)}</td></tr></tfoot></table></Panel>
      <Panel title="Latest changes" act={<button className="btn quiet" onClick={() => go('/history')}><span>All of them</span><Kbd k="G H" /></button>}>{hist?.rows.length ? hist.rows.slice(0, 14).map((h) => <button key={h.n} className="line words" onClick={() => h.claimId && go(`/claims/${h.claimId}`)}><small className="dim num">{time(h.at)}</small><b className="id">{h.claimId ?? h.about}</b><span><b>{nameOf(h.userId)}</b> <ChangeText h={h} /></span></button>) : <p className="dim pad">Nothing has been changed yet. The first change in this portal will be line 1.</p>}</Panel>
      <Panel title="Open questions about the old data" act={<button className="btn quiet" onClick={() => go('/questions')}><span>All {qs.length}</span></button>}>{kinds.map(([k, l]) => <button key={k} className="line" onClick={() => go(`/questions?kind=${k}`)}><span>{QUESTION[k]}</span><b className="num">{l!.length}</b></button>)}</Panel>
    </div><div className="stack">
      <Checks />
      <Panel title="Can the history be trusted?"><div className={`verdict ${hist?.chain.ok === false ? 'no' : 'yes'}`}><Icon n={hist?.chain.ok === false ? 'alert' : 'lock'} size={18} /><div><b>{hist ? (hist.chain.ok ? `${plural(hist.chain.lines, 'line')}, unbroken` : 'The chain is broken') : 'Checking'}</b><p>Every line carries a seal made from the line before it. The database refuses to change or delete one, and this check walks the whole chain each time you look.</p></div></div></Panel>
    </div></div>
  </section>;
}
/** The controls an auditor would test by hand, run over every row each time the page is opened. */
function Checks() {
  const s = useStore(); const claims = useTable(store.claims); const pays = useTable(store.payments); if (!claims || !pays) return null;
  const lim = (id: string | null) => (id ? s.people.get(id)?.limitCents ?? 0 : 0); const out = pays.filter((p) => p.status === 'paid' && p.amountCents > 0);
  const twice = Map.groupBy(out, (p) => `${p.claimId}/${p.amountCents}/${p.payee}`); const split = Map.groupBy(out, (p) => `${p.claimId}/${p.payee}/${p.date}`); const n = (x: number) => x.toLocaleString('en-US');
  const staff = new Set([...s.people.values()].map((p) => p.name.toLowerCase())); const P = (f: (p: PaymentRow) => unknown) => out.filter(f); const C = (f: string) => claims.filter((c) => c.flags.includes(f));
  const sets: [string, 'payments' | 'claims', { id: string }[]][] = [
    ['Over their own limit, not signed', 'payments', P((p) => p.amountCents > lim(p.enteredBy) && !p.signedBy)],
    ['Signed by the person who entered it', 'payments', P((p) => p.signedBy === p.enteredBy)],
    ['Signed by somebody whose limit is lower', 'payments', P((p) => p.signedBy && p.amountCents > lim(p.signedBy))],
    ['Same claim, same payee, same sum, twice', 'payments', [...twice.values()].filter((g) => g.length > 1).flat()],
    ['Split on one day, together over a limit', 'payments', [...split.values()].filter((g) => g.length > 1 && g.every((p) => !p.signedBy) && g.reduce((t, p) => t + p.amountCents, 0) > lim(g[0].enteredBy)).flat()],
    ['Paid to somebody who works here', 'payments', P((p) => staff.has(p.payee.toLowerCase()))],
    ['Closed with a payment still waiting', 'claims', claims.filter((c) => c.status === 'closed' && (c.waitingCents ?? 0) > 0)],
    ['Paid past the policy’s limit', 'claims', C('overlimit')],
    ['Paid more than we owed', 'claims', C('overestimate')],
    ['Paid, but not covered', 'claims', C('paiduncovered')],
  ];
  const rows: [string, number, number, string][] = sets.map(([l, list, r]) => [l, r.length, list === 'claims' ? claims.length : out.length, r.length ? `/${list}?only=${r.map((x) => x.id).join(',')}&as=${encodeURIComponent(l)}&sort=${list === 'claims' ? '-paid' : 'claim'}` : `/${list}?sort=${list === 'claims' ? '-paid' : '-amount'}`]);
  return <Panel title="Ten checks, over every row" act={<small className="dim">run just now</small>}>{rows.map(([l, bad, of, to]) => <button key={l} className="line check-line" onClick={() => go(to)} title={`${n(of)} looked at`}><Icon n={bad ? 'alert' : 'check'} /><span>{l}</span><b className={`num ${bad ? 'hot' : ''}`}>{bad ? n(bad) : 'none'}</b></button>)}</Panel>;
}
export const QUESTION: Record<string, string> = { orphan: 'Payment without a claim', overlimit: 'Paid past the policy’s limit', paiduncovered: 'Paid, but not covered', twin: 'Same loss, two claims', leftover: 'Closed with money set aside', customer: 'Customer on file twice' };
