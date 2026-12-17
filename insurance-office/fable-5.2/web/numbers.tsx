import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ClaimRow, PaymentRow, PolicyRow } from '../shared/model.ts';
import { day, plural, usd, usdTight } from '../shared/format.ts';
import { AGES, ageOf, aside, earned, period } from './defs.tsx';
import { get } from './api.ts';
import { useKeys } from './keys.ts';
import { go, useRoute } from './router.ts';
import { nameOf, store, useStore, useTable } from './store.ts';
import { hide, show } from './actions.tsx';
import { Button, Dialog, Icon, ProductIcon } from './ui.tsx';

const sum = <T,>(rows: T[], of: (r: T) => number) => rows.reduce((n, r) => n + of(r), 0);
const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', 'all'];

export function NumbersPage() {
  const s = useStore(); const me = s.me!; const route = useRoute(); const claims = useTable(store.claims); const pays = useTable(store.payments); const pols = useTable(store.policies);
  const office = route.searchParams.get('office') ?? (me.role === 'SUPERVISOR' ? me.team! : 'all'); const year = route.searchParams.get('year') ?? '2026'; const set = (o: string, y: string) => go(`/numbers?office=${encodeURIComponent(o)}&year=${y}`, true);
  const [rep, setRep] = useState<{ openClaims: number; openReserveCents: number; paidCents: number; overdueClaims: number } | null>(null); useEffect(() => { void get<any>('/api/report').then(setRep).catch(() => {}); }, [s.claims.rev]);
  const offices = ['all', 'North Shore', 'South Shore', 'Harbor'];
  useKeys({ '1': () => set('all', year), '2': () => set(offices[1], year), '3': () => set(offices[2], year), '4': () => set(offices[3], year), ArrowLeft: () => set(office, YEARS[Math.min(YEARS.length - 1, YEARS.indexOf(year) + 1)]), ArrowRight: () => set(office, YEARS[Math.max(0, YEARS.indexOf(year) - 1)]) });
  const m = useMemo(() => {
    if (!claims || !pays || !pols) return null;
    const inOffice = (o: string) => office === 'all' || o === office;
    const mine = claims.filter((r) => inOffice(r.office)); const open = mine.filter((r) => r.status !== 'closed'); const went = pays.filter((p) => p.status === 'paid' && (office === 'all' || p.office === office)); const cards = pols.filter((p) => inOffice(p.office));
    return { mine, open, went, cards };
  }, [claims, pays, pols, office]);
  if (!m) return <section className="page" aria-busy="true"><div className="empty">Adding up…</div></section>;
  const o = office === 'all' ? '' : `office=${office}&`; const OPEN = 'status=new,open,decided';
  const tiles: [string, string, string][] = [[m.open.length.toLocaleString('en-US'), 'open claims', `/claims?${o}${OPEN}&sort=-age`], [usd(sum(m.open, aside), true), 'set aside for them', `/claims?${o}${OPEN}&sort=-reserve`], [usd(sum(m.went, (p) => p.amountCents)), 'paid, less what came back', `/payments?${o}state=paid,back&sort=-date`], [String(m.open.filter((r) => r.overdue).length), 'overdue: quiet for more than 30 days', `/claims?${o}watch=overdue&sort=-quiet`]];
  const own = me.role === 'AUDITOR' ? office === 'all' : office === me.team; const same = rep && own && rep.openClaims === m.open.length && rep.openReserveCents === sum(m.open, aside) && rep.paidCents === sum(m.went, (p) => p.amountCents) && rep.overdueClaims === m.open.filter((r) => r.overdue).length;
  return <section className="page numbers">
    <header className="list-head"><h1>The numbers</h1><div className="seg" role="radiogroup" aria-label="Office">{offices.map((x) => <button key={x} role="radio" aria-checked={x === office} className={x === office ? 'on' : ''} onClick={() => set(x, year)}>{x === 'all' ? 'All offices' : x}</button>)}</div><div className="grow" />{own && rep && <button className={`seal ${same ? '' : 'broken'}`} onClick={() => show(<Report rep={rep} page={[m.open.length, sum(m.open, aside), sum(m.went, (p) => p.amountCents), m.open.filter((r) => r.overdue).length]} who={office === 'all' ? 'the company' : office} />)}><Icon n={same ? 'check' : 'alert'} />{same ? 'Agrees with the monthly report' : 'Counting again'}</button>}<small className="dim">Counted to {day(s.today)}</small></header>
    <div className="scroll">
      <div className="tiles">{tiles.map(([n, l, to]) => <button key={l} className="tile" onClick={() => go(to)}><b>{n}</b><span>{l}</span></button>)}</div>
      <div className="charts">
        <Card title="Open claims by age" sub="How long ago they were reported"><Columns rows={AGES.map(([id, label]) => { const r = m.open.filter((x) => ageOf(x.ageDays) === id); return { id, label: AGE_SHORT[id], full: label, v: r.length, text: String(r.length), more: `${usd(sum(r, aside), true)} set aside, ${r.filter((x) => x.overdue).length} overdue`, to: `/claims?${o}${OPEN}&age=${id}&sort=-age` }; })} foot={<>{AGES.map(([id]) => m.open.filter((x) => ageOf(x.ageDays) === id).length).join(' + ')} = <b>{plural(m.open.length, 'open claim')}</b></>} /></Card>
        <Card title="Money set aside, by adjuster" sub="For what is still to be paid on open claims"><Asides open={m.open} o={o} /></Card>
        <Card title="Money paid, month by month" sub="Less what came back. The last 24 months" wide><Months went={m.went} o={o} /></Card>
        <Card title="Losses against premium" wide act={<div className="seg small" role="radiogroup" aria-label="Year">{[...YEARS].reverse().map((y) => <button key={y} role="radio" aria-checked={y === year} className={y === year ? 'on' : ''} onClick={() => set(office, y)}>{y === 'all' ? 'Since 2021' : y}</button>)}</div>} sub={<>Claims reported {year === 'all' ? 'since 2021' : `in ${year}`}: paid, plus still set aside. Premium earned in the same time, day by day.</>}><Ratio m={m} o={o} year={year} office={office} /></Card>
      </div>
    </div>
  </section>;
}
function Report({ rep, page, who }: { rep: { openClaims: number; openReserveCents: number; paidCents: number; overdueClaims: number }; page: number[]; who: string }) {
  const n = (x: number) => x.toLocaleString('en-US'); const lines: [string, string, string, string][] = [['Open claims', 'Every claim that isn’t closed', n(rep.openClaims), n(page[0])], ['Set aside', 'The reserves of the open claims', usd(rep.openReserveCents), usd(page[1])], ['Paid', 'Everything that went out, less what came back', usd(rep.paidCents), usd(page[2])], ['Overdue', 'Open claims on which nothing has happened for more than 30 days', n(rep.overdueClaims), n(page[3])]];
  return <Dialog title={`The monthly report for ${who}`} wide onClose={hide} foot={<Button kind="main" onClick={hide}>All right</Button>}><p className="dim">Counted the way the old program did. The report is added up from the books by itself; the portal adds up the rows you can open. The two have to be the same.</p><table className="mini"><thead><tr><th /><th>What counts</th><th className="num">Monthly report</th><th className="num">This portal</th></tr></thead><tbody>{lines.map(([a, b, c, d]) => <tr key={a}><td><b>{a}</b></td><td className="wrap">{b}</td><td className="num">{c}</td><td className="num">{d}{c === d ? ' ✓' : ' ✗'}</td></tr>)}</tbody></table></Dialog>;
}
const AGE_SHORT: Record<string, string> = { '0-7': '0–7', '8-30': '8–30', '31-60': '31–60', '61-90': '61–90', '91-180': '91–180', '181': '181+ days' };

function Card({ title, sub, act, children, wide }: { title: string; sub?: ReactNode; act?: ReactNode; children: ReactNode; wide?: boolean }) { return <section className={`panel card ${wide ? 'wide' : ''}`}><header><div><h3>{title}</h3>{sub && <p className="dim">{sub}</p>}</div>{act}</header>{children}</section>; }

interface Bar { id: string; label: string; full: string; v: number; text: string; more?: string; to: string }
function Columns({ rows, foot }: { rows: Bar[]; foot?: ReactNode }) {
  const max = Math.max(1, ...rows.map((r) => r.v)); const [tip, setTip] = useState<number | null>(null);
  return <><div className="cols" onMouseLeave={() => setTip(null)}>{rows.map((r, i) => <button key={r.id} className="col-slot" onClick={() => go(r.to)} onMouseEnter={() => setTip(i)} onFocus={() => setTip(i)} onBlur={() => setTip(null)} aria-label={`${r.full}: ${r.text}. ${r.more ?? ''}`}><span className="col-track"><b className="num" style={{ bottom: `${(r.v / max) * 100}%` }}>{r.text}</b><i style={{ height: `${(r.v / max) * 100}%` }} /></span><small>{r.label}</small>{tip === i && <span className="tip"><b>{r.text}</b> {r.full.toLowerCase()}<small>{r.more}</small></span>}</button>)}</div>{foot && <p className="adds dim">{foot}</p>}</>;
}
function Asides({ open, o }: { open: ClaimRow[]; o: string }) {
  const by = [...Map.groupBy(open, (r) => r.adjusterId ?? 'nobody')].map(([id, r]) => ({ id, r, v: sum(r, aside) })).sort((a, b) => b.v - a.v); const max = Math.max(1, ...by.map((x) => x.v));
  return <><div className="hbars">{by.map((x) => <button key={x.id} className="hbar" onClick={() => go(`/claims?${o}status=new,open,decided&adjuster=${x.id}&sort=-reserve`)} title={plural(x.r.length, 'open claim')}><span>{x.id === 'nobody' ? 'Nobody yet' : nameOf(x.id)}{store.people.get(x.id)?.left && <small className="dim"> left</small>}</span><span className="bar"><i style={{ width: `${(x.v / max) * 100}%` }} /></span><b className="num">{usd(x.v, true)}</b></button>)}</div><p className="adds dim"><b>{usd(sum(open, aside), true)}</b> in all</p></>;
}
function Months({ went, o }: { went: PaymentRow[]; o: string }) {
  const [tip, setTip] = useState<number | null>(null); const last = store.today.slice(0, 7); const months: string[] = []; { let [y, m] = last.split('-').map(Number); for (let i = 0; i < 24; i++) { months.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } } }
  const rows = months.map((k) => { const r = went.filter((p) => p.date.startsWith(k)); return { k, n: r.length, v: sum(r, (p) => p.amountCents), back: -sum(r.filter((p) => p.amountCents < 0), (p) => p.amountCents) }; }); const max = Math.max(1, ...rows.map((r) => r.v)); const step = nice(max / 3); const top = Math.ceil(max / step) * step; const early = went.filter((p) => p.date.slice(0, 7) < months[0]); const M = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']; const peak = rows.reduce((a, r, i) => (r.v > rows[a].v ? i : a), 0);
  return <><div className="plot" onMouseLeave={() => setTip(null)}><div className="ticks" aria-hidden="true">{[0, 1, 2, 3, 4].filter((i) => i * step <= top).map((i) => <span key={i} style={{ bottom: `${((i * step) / top) * 100}%` }}><small>{usdTight(i * step)}</small></span>)}</div><div className="months">{rows.map((r, i) => <button key={r.k} className={`month ${tip === i ? 'on' : ''}`} onClick={() => go(`/payments?${o}state=paid,back&month=${r.k}&sort=-date`)} onMouseEnter={() => setTip(i)} onFocus={() => setTip(i)} onBlur={() => setTip(null)} aria-label={`${r.k}: ${usd(r.v)}`}><span className="col-track">{(i === peak || i === rows.length - 1) && tip === null && <b className="num" style={{ bottom: `${(r.v / top) * 100}%` }}>{usdTight(r.v)}</b>}<i style={{ height: `${Math.max(0, r.v / top) * 100}%` }} /></span><small>{r.k.endsWith('-01') ? <em>{r.k.slice(0, 4)}</em> : M[Number(r.k.slice(5)) - 1]}</small>{tip === i && <span className="tip"><b>{usd(r.v)}</b> {day(r.k + '-01').replace(' 1,', '')}<small>{plural(r.n, 'payment')}{r.back > 0 && `, ${usd(r.back, true)} came back`}</small></span>}</button>)}</div></div>
    <p className="adds dim">{usd(sum(rows, (r) => r.v))} in these months + <button className="as-link" onClick={() => go(`/payments?${o}state=paid,back&month=${[...new Set(early.map((p) => p.date.slice(0, 7)))].sort().join(',')}&sort=-date`)}>{usd(sum(early, (p) => p.amountCents))}</button> before = <b>{usd(sum(went, (p) => p.amountCents))}</b></p></>;
}
function nice(v: number) { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

function Ratio({ m, o, year, office }: { m: { mine: ClaimRow[]; went: PaymentRow[]; cards: PolicyRow[] }; o: string; year: string; office: string }) {
  const [from, to] = period(year); const yq = year === 'all' ? '' : `&year=${year}`;
  const rows = ['HOME', 'CAR', 'BOAT'].map((p) => { const c = m.mine.filter((r) => r.product === p && (year === 'all' || r.reported.startsWith(year))); const paid = sum(c, (r) => r.paidCents ?? 0); const res = sum(c, aside); const prem = sum(m.cards.filter((x) => x.product === p), (x) => earned(x, from, to)); return { p, n: c.length, paid, res, loss: paid + res, prem }; });
  const all = { n: sum(rows, (r) => r.n), paid: sum(rows, (r) => r.paid), res: sum(rows, (r) => r.res), loss: sum(rows, (r) => r.loss), prem: sum(rows, (r) => r.prem) }; const max = Math.max(1, ...rows.flatMap((r) => [r.loss, r.prem])); const pct = (r: { loss: number; prem: number }) => (r.prem ? `${Math.round((r.loss / r.prem) * 100)}%` : '–'); const orphan = office === 'all' ? m.went.filter((p) => p.claimMissing) : [];
  const L = ({ v, q, list }: { v: number; q: string; list: string }) => <button className="as-link num" onClick={() => go(`/${list}?${o}${q}`)}>{usd(v)}</button>;
  return <><div className="legend"><span><i className="k-paid" />Paid</span><span><i className="k-res" />Still set aside</span><span><i className="k-prem" />Premium earned</span></div>
    <table className="mini ratio"><thead><tr><th>Product</th><th className="num">Claims</th><th className="num">Paid</th><th className="num">Set aside</th><th className="num">Losses</th><th className="num">Premium</th><th className="spark">Losses, against the premium line</th><th className="num">Of premium</th></tr></thead>
      <tbody>{rows.map((r) => { const q = `product=${r.p}${yq}`; return <tr key={r.p}><td><span className="with-icon"><ProductIcon p={r.p} /><b>{store.codes.products[r.p]}</b></span></td><td className="num"><button className="as-link num" onClick={() => go(`/claims?${o}${q}&sort=-reported`)}>{r.n}</button></td><td className="num"><L v={r.paid} list="claims" q={`${q}&sort=-paid`} /></td><td className="num"><L v={r.res} list="claims" q={`${q}&status=new,open,decided&sort=-reserve`} /></td><td className="num"><L v={r.loss} list="claims" q={`${q}&sort=-losses&cols=claim,customer,loss,status,adjuster,reported,reserve,paid,losses`} /></td><td className="num"><L v={r.prem} list="policies" q={`product=${r.p}&earnedin=${year}&sort=-earned`} /></td><td className="spark"><span className="against" title={`${usd(r.loss)} of losses, ${usd(r.prem)} of premium`}><i className="k-paid" style={{ width: `${(Math.max(0, r.paid) / max) * 100}%` }} /><i className="k-res" style={{ width: `${(r.res / max) * 100}%` }} /><u style={{ left: `${(r.prem / max) * 100}%` }} /></span></td><td className={`num big ${r.loss > r.prem ? 'hot' : ''}`}>{pct(r)}</td></tr>; })}</tbody>
      <tfoot><tr><td>All three</td><td className="num"><button className="as-link num" onClick={() => go(`/claims?${o}${yq.slice(1)}&sort=-reported`)}>{all.n}</button></td><td className="num"><L v={all.paid} list="claims" q={`${yq.slice(1)}&sort=-paid`} /></td><td className="num"><L v={all.res} list="claims" q={`${yq.slice(1)}&status=new,open,decided&sort=-reserve`} /></td><td className="num"><L v={all.loss} list="claims" q={`${yq.slice(1)}&sort=-losses&cols=claim,customer,loss,status,adjuster,reported,reserve,paid,losses`} /></td><td className="num"><L v={all.prem} list="policies" q={`earnedin=${year}&sort=-earned`} /></td><td /><td className={`num big ${all.loss > all.prem ? 'hot' : ''}`}>{pct(all)}</td></tr></tfoot></table>
    {year === 'all' && orphan.map((p) => <p key={p.id} className="adds dim">Not in any product: <button className="as-link" onClick={() => go(`/questions?payment=${p.id}`)}>{p.id}, {usd(p.amountCents)}</button>, paid on a claim that isn’t in the old data. With it, <b>{usd(all.paid + sum(orphan, (x) => x.amountCents))}</b> paid in all.</p>)}</>;
}
