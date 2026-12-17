import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { ClaimRow } from '../../shared/types.ts';
import { PRODUCTS } from '../../shared/rules.ts';
import { MONTHS, sayDate } from '../../shared/dates.ts';
import { usd, usdShort } from '../../shared/money.ts';
import { boot, claims, keep, kept, me, today } from '../lib/store.ts';
import { useKeys } from '../lib/keys.ts';
import { go } from '../lib/router.ts';
import { readQuery, select } from '../ui/List.tsx';
import { cx, Icon, productIcon } from '../ui/bits.tsx';
import { AGES, claimFacets, claimText, earned, LIVE, OFFICES, paymentFacets, paymentText, policyFacets, policyText, sayAge, yearSpan, type PaymentRow, type PolicyRow } from '../lists.tsx';
import { useRows } from './Lists.tsx';
import { useReport } from './Day.tsx';

const sum = <T,>(rows: T[], f: (r: T) => number | null) => rows.reduce((a, r) => a + (f(r) ?? 0), 0);
const compact = (c: number) => { const d = c / 100; return Math.abs(d) >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : Math.abs(d) >= 1e4 ? `$${Math.round(d / 1e3)}K` : usdShort(Math.round(d) * 100); };

const A = ({ to: href, children, cls }: { to: string; children: ComponentChildren; cls?: string }) => <a class={cx('num', 'go', cls)} href={href}>{children}</a>;
/** Every figure on this page is worked out from the rows of a list, with the filter of that list, and links to exactly that list. So they cannot disagree. */
export function NumbersPage() {
  const p = me.value!, t = today.value, payments = useRows<PaymentRow>('payments'), policies = useRows<PolicyRow>('policies'), report = useReport();
  const scope = p.role === 'supervisor' ? `office=${encodeURIComponent(p.team!)}&` : '';
  const years = useMemo(() => { const out: string[] = []; for (let y = +t.slice(0, 4); y >= 2021; y--) out.push(String(y)); return out; }, [t]);
  const [year, setYearNow] = useState<string>(years.includes(kept.year) ? kept.year : years[0]);
  const setYear = (y: string) => { setYearNow(y); keep({ year: y }); };
  useKeys([{ key: 'ArrowLeft', label: 'Year', show: '← / →', run: () => setYear(years[Math.min(years.length - 1, years.indexOf(year) + 1)]), bar: true }, { key: 'ArrowRight', label: 'Later year', run: () => setYear(years[Math.max(0, years.indexOf(year) - 1)]) }], { title: 'Numbers' });
  const pf = useMemo(() => policyFacets(t), [t]);
  const C = (q: string): ClaimRow[] => select(claims.value, claimFacets, claimText, readQuery(q));
  const P = (q: string): PaymentRow[] => select(payments ?? [], paymentFacets, paymentText, readQuery(q));
  const L = (q: string): PolicyRow[] => select(policies ?? [], pf, policyText, readQuery(q));
  const open = C(`${scope}${LIVE}`), paidRows = P('status=paid');
  const same = report && payments ? report.openClaims === open.length && report.openReserveCents === sum(open, r => r.reserveCents) && report.paidCents === sum(paidRows, r => r.amountCents) && report.overdueClaims === open.filter(r => r.overdue).length : null;

  const months = useMemo(() => { const out: string[] = []; let y = +t.slice(0, 4), m = +t.slice(5, 7); for (let i = 0; i < 12; i++) { out.unshift(`${y}-${String(m).padStart(2, '0')}`); if (!--m) { m = 12; y--; } } return out; }, [t]);
  const [only, setOnly] = useState(''), kind = only ? `&product=${only}` : '';
  const byMonth = months.map(m => { const r = P(`status=paid${kind}&month=${m}`); return { m, net: sum(r, x => x.amountCents), out: sum(r.filter(x => x.amountCents > 0), x => x.amountCents), back: -sum(r.filter(x => x.amountCents < 0), x => x.amountCents), n: r.length }; });
  const ages = AGES.map(a => { const q = `${scope}${LIVE}&age=${a}`, r = C(q); return { a, q, n: r.length, set: sum(r, x => x.reserveCents), overdue: r.filter(x => x.overdue).length }; });
  const groups = p.role === 'supervisor'
    ? boot.value!.people.filter(x => x.role === 'adjuster' && x.team === p.team).map(x => ({ label: x.name, q: `${scope}${LIVE}&adjuster=${x.id}` })).concat([{ label: 'Nobody yet', q: `${scope}${LIVE}&adjuster=-` }])
    : OFFICES.map(o => ({ label: o, q: `office=${encodeURIComponent(o)}&${LIVE}` }));
  const aside = groups.map(g => { const r = C(g.q); return { ...g, n: r.length, v: sum(r, x => x.reserveCents) }; }).filter(g => g.n).sort((a, b) => b.v - a.v);
  const [from, to] = yearSpan(year, t);
  const lines = ['HOME', 'CAR', 'BOAT', ''].map(k => {
    const prod = k ? `product=${k}&` : '', cq = `${scope}${prod}lossyear=${year}`, lq = `${scope}${prod}counted=${year}`, c = C(cq);
    const paid = sum(c, r => r.paidCents), set = sum(c, r => r.reserveCents);
    return { k, cq, lq, n: c.length, premium: sum(L(lq), x => earned(x, from, to)), paid, set, loss: paid + set };
  });
  const [work, setWork] = useState(''), wq = `${scope}${work ? `product=${work}&` : ''}`, now = t.slice(0, 4);
  // up to the same day of the year, so that a year that is not over is compared with the same stretch of the one before
  const soFar = (y: string) => `${y}${t.slice(4)}`, avg = (rows: ClaimRow[]) => rows.length ? Math.round(sum(rows, r => r.age) / rows.length) : null;
  const yearly = [...years].reverse().map(y => { const came = C(`${wq}reported=${y}`), shut = C(`${wq}closedin=${y}`); return { y, came: came.length, then: came.filter(r => r.reported <= soFar(y)).length, shut: shut.length, days: avg(shut), still: C(`${wq}reported=${y}&${LIVE}`).length }; });
  const top = Math.max(1, ...lines.filter(l => l.k).flatMap(l => [l.premium, l.loss])), topAge = Math.max(1, ...ages.map(a => a.n)), topSet = Math.max(1, ...aside.map(a => a.v));
  const shares = useMemo(() => ['HOME', 'CAR', 'BOAT', ''].map(k => ({ k, of: [...years].reverse().map(y => { const q = `${scope}${k ? `product=${k}&` : ''}`, c = C(`${q}lossyear=${y}`), prem = sum(L(`${q}counted=${y}`), x => earned(x, ...yearSpan(y, t))); return { y, q: `${q}lossyear=${y}`, v: prem ? (sum(c, r => r.paidCents) + sum(c, r => r.reserveCents)) / prem * 100 : 0 }; }) })), [claims.value, policies, scope, t]);

  return <div class="page numbers"><header class="day-head"><div><h1>{p.role === 'supervisor' ? p.team : 'The whole company'} in numbers</h1><p>As of {sayDate(t)}. Every number opens the rows it is made of.{same === true && <span class="same"><Icon name="check" size={13} />The same as the monthly report, to the cent.</span>}{same === false && <span class="same late"><Icon name="warn" size={13} />Being counted again.</span>}</p></div></header>
    <div class="tiles">
      <a href={`/claims?${scope}${LIVE}`}><span>Open claims</span><b>{open.length.toLocaleString('en-US')}</b><small>{C(`${scope}status=new`).length} new, {C(`${scope}status=open`).length} open, {C(`${scope}status=decided`).length} decided</small></a>
      <a href={`/claims?${scope}${LIVE}&overdue=yes&sort=last`}><span>Overdue</span><b>{open.filter(r => r.overdue).length}</b><small>Nothing has happened for over 30 days</small></a>
      <a href={`/claims?${scope}${LIVE}&sort=-reserve`}><span>Set aside</span><b>{usdShort(sum(open, r => r.reserveCents))}</b><small>For what is still to be paid on open claims</small></a>
      <a href="/payments?status=paid"><span>Paid since 2021</span><b>{payments ? usd(sum(paidRows, r => r.amountCents)) : '…'}</b><small>{usd(-sum(P('status=paid&kind=in'), r => r.amountCents))} that came back is already off{p.role === 'auditor' && P('status=paid&office=-').length > 0 && `. Includes ${usd(sum(P('status=paid&office=-'), r => r.amountCents))} for a claim that is not in the file`}</small></a></div>
    <div class="charts">
      <section class="card"><header><h2>Open claims by age</h2></header><table class="bars"><thead><tr><th>Since reported</th><th class="bar-col">Claims</th><th class="right">Overdue</th><th class="right">Set aside</th></tr></thead><tbody>{ages.map(a => <tr class="go-row" onClick={() => go(`/claims?${a.q}`)}><th>{sayAge(a.a)}</th><td class="bar-col"><span class="hbar">{a.n > 0 && <i style={{ width: `${a.n / topAge * 100}%` }} />}</span><A to={`/claims?${a.q}`}>{a.n}</A></td><td class="right" onClick={e => e.stopPropagation()}><A to={`/claims?${a.q}&overdue=yes`} cls={a.overdue ? 'late' : 'zero'}>{a.overdue}</A></td><td class="right" onClick={e => e.stopPropagation()}><A to={`/claims?${a.q}&sort=-reserve`}>{usdShort(a.set)}</A></td></tr>)}</tbody>
        <tfoot><tr><th>Together</th><td class="bar-col"><b class="num">{sum(ages, a => a.n)}</b></td><td class="right num">{sum(ages, a => a.overdue)}</td><td class="right num">{usdShort(sum(ages, a => a.set))}</td></tr></tfoot></table></section>
      <section class="card"><header><h2>Set aside, by {p.role === 'supervisor' ? 'adjuster' : 'office'}</h2></header><table class="bars"><thead><tr><th>{p.role === 'supervisor' ? 'Adjuster' : 'Office'}</th><th class="bar-col">Set aside</th><th class="right">Open claims</th></tr></thead><tbody>{aside.map(a => <tr class="go-row" onClick={() => go(`/claims?${a.q}&sort=-reserve`)}><th>{a.label}</th><td class="bar-col wide-num"><span class="hbar"><i style={{ width: `${a.v / topSet * 100}%` }} /></span><A to={`/claims?${a.q}&sort=-reserve`}>{usdShort(a.v)}</A></td><td class="right num">{a.n}</td></tr>)}</tbody>
        <tfoot><tr><th>Together</th><td class="bar-col wide-num"><b class="num">{usdShort(sum(aside, a => a.v))}</b></td><td class="right num">{sum(aside, a => a.n)}</td></tr></tfoot></table></section>
      <section class="card"><header><h2>Paid, month by month</h2><div class="segments" role="group" aria-label="Product">{[['', 'All'], ...Object.entries(PRODUCTS)].map(([k, l]) => <button type="button" class={cx(only === k && 'on')} aria-pressed={only === k} onClick={() => setOnly(k)}>{l}</button>)}</div></header><Months data={byMonth} kind={kind} year={t.slice(0, 4)} inYear={sum(P(`status=paid${kind}&year=${t.slice(0, 4)}`), x => x.amountCents)} /></section>
      <section class="card"><header><h2>Losses against premium</h2><div class="segments" role="group" aria-label="Year">{[...years].reverse().map(y => <button type="button" class={cx(y === year && 'on')} aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div></header>
        <div class="legend"><span><i class="s1" />Premium earned</span><span><i class="s2" />Losses: paid and set aside</span></div>
        <table class="ratio"><thead><tr><th>Product</th><th class="bar-col" /><th class="right">Premium</th><th class="right">Paid</th><th class="right">Set aside</th><th class="right">Losses</th><th class="right">Of premium</th></tr></thead><tbody>{lines.map(l => <tr class={cx(!l.k && 'total')}><th>{l.k ? <><Icon name={productIcon(l.k)} size={14} /> {PRODUCTS[l.k]}</> : 'Together'}</th><td class="bar-col">{l.k && <span class="pair" title={`${PRODUCTS[l.k]} ${year}: premium ${usd(l.premium)}, losses ${usd(l.loss)}`}><i class="s1" style={{ width: `${l.premium / top * 100}%` }} /><i class="s2" style={{ width: `${l.loss / top * 100}%` }} /></span>}</td>
          <td class="right"><A to={`/policies?${l.lq}`}>{policies ? compact(l.premium) : '…'}</A></td><td class="right"><A to={`/claims?${l.cq}&sort=-paid`}>{compact(l.paid)}</A></td><td class="right"><A to={`/claims?${l.cq}&sort=-reserve`}>{compact(l.set)}</A></td><td class="right"><A to={`/claims?${l.cq}`}>{compact(l.loss)}</A></td><td class="right"><b class={cx('num', l.loss > l.premium && 'late')}>{policies && l.premium ? `${(l.loss / l.premium * 100).toFixed(0)}%` : '…'}</b></td></tr>)}</tbody></table>
        <h3 class="shares-h">Losses as a share of premium, year by year</h3>
        <table class="shares"><thead><tr><th />{[...years].reverse().map(y => <th class={cx('right', y === year && 'now')}>{y}</th>)}</tr></thead><tbody>{shares.map(s => <tr class={cx(!s.k && 'total')}><th>{s.k ? PRODUCTS[s.k] : 'Together'}</th>{s.of.map(o => <td class={cx('right', o.y === year && 'now')}><A to={`/claims?${o.q}`} cls={o.v > 100 ? 'late' : ''}>{policies ? `${o.v.toFixed(0)}%` : '…'}</A></td>)}</tr>)}</tbody></table>
        <p class="dim small">Premium: the part of each policy’s yearly premium for the days it counted in {year}{year === t.slice(0, 4) ? ', up to today' : ''}. Losses: claims for a loss in {year}, whenever they were paid, so this is not the same as what went out in {year}. Rounded here, to the cent in the lists.</p></section>
      <section class="card wide-card"><header><h2>The work, year by year</h2><div class="segments" role="group" aria-label="Product">{[['', 'All'], ...Object.entries(PRODUCTS)].map(([k, l]) => <button type="button" class={cx(work === k && 'on')} aria-pressed={work === k} onClick={() => setWork(k)}>{l}</button>)}</div></header>
        <table class="shares yearly"><thead><tr><th />{yearly.map(y => <th class={cx('right', y.y === now && 'now')}>{y.y}</th>)}</tr></thead><tbody>
          <tr><th>Claims reported</th>{yearly.map(y => <td class={cx('right', y.y === now && 'now')}><A to={`/claims?${wq}reported=${y.y}`}>{y.came}</A></td>)}</tr>
          <tr><th>of those by {sayDate(t, t)}</th>{yearly.map(y => <td class={cx('right num', y.y === now && 'now')}>{y.then}</td>)}</tr>
          <tr><th>Claims closed</th>{yearly.map(y => <td class={cx('right', y.y === now && 'now')}><A to={`/claims?${wq}closedin=${y.y}`}>{y.shut}</A></td>)}</tr>
          <tr><th>Days to close one, on average</th>{yearly.map(y => <td class={cx('right', y.y === now && 'now')}>{y.days == null ? '–' : <A to={`/claims?${wq}closedin=${y.y}&sort=-age`}>{y.days}</A>}</td>)}</tr>
          <tr><th>Still open today</th>{yearly.map(y => <td class={cx('right', y.y === now && 'now')}><A to={`/claims?${wq}reported=${y.y}&${LIVE}`} cls={y.still ? '' : 'zero'}>{y.still}</A></td>)}</tr></tbody></table>
        {years.includes('2026') && <p class="dim small">A big storm brings more claims and slower ones. The storm of July 18 is in 2026.</p>}</section>
    </div></div>;
}

function Months({ data, kind, year, inYear }: { kind: string; year: string; inYear: number; data: { m: string; net: number; out: number; back: number; n: number }[] }) {
  const [on, setOn] = useState<number | null>(null), top = Math.max(1, ...data.map(d => d.net));
  const step = [1e6, 2e6, 2.5e6, 5e6, 1e7, 2e7, 2.5e7, 5e7, 1e8].find(s => top / s <= 4.2) ?? 2e8, max = Math.ceil(top / step) * step, ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  const best = data.reduce((a, d, i) => d.net > data[a].net ? i : a, 0), d = on != null ? data[on] : null;
  return <div class="months"><div class="plot"><div class="axis">{ticks.map(v => <span style={{ bottom: `${v / max * 100}%` }}>{compact(v)}</span>)}</div><div class="cols">{ticks.map(v => <i class="rule" style={{ bottom: `${v / max * 100}%` }} />)}
    {data.map((x, i) => <a href={`/payments?status=paid${kind}&month=${x.m}`} class={cx('mcol', on === i && 'on')} aria-label={`${MONTHS[+x.m.slice(5) - 1]} ${x.m.slice(0, 4)}: ${usd(x.net)}`} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}><i style={{ height: `${Math.max(0, x.net) / max * 100}%` }}>{i === best && on == null && <b>{compact(x.net)}</b>}</i><span>{MONTHS[+x.m.slice(5) - 1]}{(i === 0 || x.m.endsWith('-01')) && <small>{x.m.slice(0, 4)}</small>}</span></a>)}</div></div>
    <p class="months-say num">{d ? <><b>{MONTHS[+d.m.slice(5) - 1]} {d.m.slice(0, 4)}: {usd(d.net)}</b> <span class="dim">{usd(d.out)} out, {usd(d.back)} back, {d.n} payments</span></> : <>Went out in {year}, less what came back: <A to={`/payments?status=paid${kind}&year=${year}`}>{usd(inYear)}</A></>}</p></div>;
}
