import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ClaimRow, Person } from '../../shared/types.ts';
import { LOSS_SHORT } from '../../shared/rules.ts';
import { ago, daysBetween, sayDate } from '../../shared/dates.ts';
import { usd, usdShort } from '../../shared/money.ts';
import { get, inFilm, post } from '../lib/api.ts';
import { useKeys } from '../lib/keys.ts';
import { go } from '../lib/router.ts';
import { boot, claimById, claims, firstOf, me, mine, nameOf, openFrom, pulse, say, sayError, sayPaid, seq, signPause, today } from '../lib/store.ts';
import { cue } from '../lib/sound.ts';
import { useMark } from '../lib/mark.ts';
import { sayAt, sayChange } from '../lib/changes.ts';
import { LIVE, type PaymentRow } from '../lists.tsx';
import { Button, cx, Dialog, Empty, Field, Icon, Kbd, StatusMark, useFocus, Who } from '../ui/bits.tsx';
import { useRows } from './Lists.tsx';
import { searching } from '../ui/Search.tsx';

const hour = () => inFilm() ? 8 : new Date().getHours();
const hello = () => { const h = hour(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
export const Day = () => { const r = me.value!.role; return r === 'adjuster' ? <AdjusterDay /> : r === 'supervisor' ? <SupervisorDay /> : r === 'auditor' ? <AuditorDay /> : <IntakeDay />; };
const n = (x: number, one: string, many = one + 's') => `${x.toLocaleString('en-US')} ${x === 1 ? one : many}`;
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const word = (x: number) => NUM[x] ?? String(x);
const byUrgency = (a: ClaimRow, b: ClaimRow) => b.step.urgency - a.step.urgency;

interface Report { openClaims: number; openReserveCents: number; paidCents: number; overdueClaims: number }
export function useReport() {
  const [r, set] = useState<Report | null>(null);
  useEffect(() => { let on = true; get<Report>('/api/report').then(x => { if (on) set(x); }).catch(() => {}); return () => { on = false; }; }, [seq.value]);
  return r;
}
/** The last thing anybody wrote on these claims, so a card can quote it. */
function useLastNotes(ids: string[]) {
  const [m, set] = useState<Record<string, { by: string; at: string; text: string }>>({});
  useEffect(() => { let on = true; if (ids.length) get(`/api/last-notes?ids=${ids.join(',')}`).then(x => { if (on) set(x); }).catch(() => {}); return () => { on = false; }; }, [ids.join(), seq.value]);
  return m;
}

function Glance({ own }: { own: string }) {
  const r = useReport();
  const cell = (label: string, v: ComponentChildren, to: string, tone?: string | false) => <a href={to} class={cx('glance-cell', tone)}><span>{label}</span><b class="num">{v}</b></a>;
  return <div class="glance">{cell('Open claims', r?.openClaims.toLocaleString('en-US') ?? '…', `/claims?${own}${LIVE}&sort=-step`)}{cell('Overdue', r?.overdueClaims ?? '…', `/claims?${own}${LIVE}&overdue=yes&sort=last`, !!r?.overdueClaims && 'bad')}
    {cell('Set aside', r ? usdShort(r.openReserveCents) : '…', `/claims?${own}${LIVE}&sort=-reserve`)}{cell('Paid in all', r ? usdShort(r.paidCents) : '…', me.value!.role === 'adjuster' ? `/claims?${own}money=paid&sort=-paid` : '/payments?status=paid')}</div>;
}

/** Work in order, most pressing first. One line for each claim: what to do and why. */
function WorkRows({ rows, label, href, who, at, start = 0 }: { rows: ClaimRow[]; label: string; href: string; who?: boolean; at?: number; start?: number }) {
  const ids = rows.map(r => r.id);
  return <ul class="work-rows">{rows.map((r, i) => <li key={r.id}><button type="button" class={cx(at === i + start && 'at')} data-id={r.id} onClick={() => openFrom(ids, label, href, r.id)}>
    <StatusMark s={r.status} label={false} /><b class="wr-name">{r.customer}</b><span class="num dim">{r.id}</span><span class="wr-do"><b>{r.step.label}</b><span class="dim">{r.step.why}</span></span>
    {who && <span class="wr-who">{r.adjusterId ? nameOf(r.adjusterId) : 'Nobody yet'}</span>}<Quiet r={r} /></button></li>)}</ul>;
}
/** How long nothing has happened. Red is kept for what the monthly report calls overdue. */
const Quiet = ({ r }: { r: ClaimRow }) => <span class={cx('wr-late num', (r.overdue || r.asking || r.step.label.includes('refused')) && 'late')}>{r.asking ? 'Customer is waiting' : r.step.label.includes('refused') ? 'Refused' : r.quiet === 0 ? 'today' : r.quiet === 1 ? 'yesterday' : `${r.quiet} days quiet`}</span>;

function AdjusterDay() {
  const p = me.value!;
  const open = useMemo(() => mine.value.filter(r => r.status !== 'closed').sort(byUrgency), [mine.value]);
  const todo = open.filter(r => r.step.who === 'adjuster' || r.asking), top = todo.slice(0, 3), due = todo.slice(3), late = open.filter(r => r.overdue).length, asking = open.filter(r => r.asking).length;
  const diary = open.filter(r => r.followUp && r.step.who === 'adjuster').sort((a, b) => a.followUp!.localeCompare(b.followUp!));
  const waiting = open.filter(r => r.waitingCents), notes = useLastNotes(top.map(r => r.id));
  const [news, setNews] = useState<any[]>([]);
  useEffect(() => { let on = true; get('/api/news').then(x => { if (on) setNews(x); }).catch(() => {}); return () => { on = false; }; }, [seq.value]);
  const ids = todo.map(r => r.id), all = `/claims?adjuster=${p.id}&${LIVE}`, shown = due.slice(0, 14), [at, setAt] = useMark(shown.map(r => r.id), -1);
  const openIt = (r: ClaimRow | undefined) => r && openFrom(ids, 'Your day', '/', r.id);
  useKeys([
    { key: '1', label: 'Open what cannot wait', show: '1 / 2 / 3', run: () => openIt(top[0]), bar: true }, { key: '2', label: 'The second', run: () => openIt(top[1]) }, { key: '3', label: 'The third', run: () => openIt(top[2]) },
    { key: 'ArrowDown', label: 'Move', show: 'J / K', run: () => setAt(at + 1), bar: true }, { key: 'ArrowUp', label: 'Up', run: () => setAt(at - 1) }, { key: 'j', label: 'Down', run: () => setAt(at + 1) }, { key: 'k', label: 'Up', run: () => setAt(at - 1) },
    { key: 'Enter', label: 'Open', run: () => openIt(shown[at] ?? top[0]), bar: true },
  ], { title: 'Your day' });
  return <div class="page day"><header class="day-head"><div><h1>{hello()}, {firstOf(p.id)}.</h1><p>{top.length ? <>{word(top.length)} of your {open.length} open claims cannot wait. {asking > 0 && `${word(asking)} ${asking === 1 ? 'customer is' : 'customers are'} waiting for an answer. `}{late ? `On ${late} of them nothing has happened for over 30 days.` : 'Something has happened on all of them in the last 30 days.'}</> : 'Nothing is waiting for you.'}</p></div><Glance own={`adjuster=${p.id}&`} /></header>
    <div class="urgent">{top.map((r, i) => { const l = notes[r.id]; return <button type="button" key={r.id} class="urgent-card" data-id={r.id} onClick={() => openIt(r)}>
      <header><Kbd k={String(i + 1)} /><Quiet r={r} /></header><h2>{r.step.label}</h2><p class="urgent-who"><b>{r.customer}</b> <span class="num dim">{r.id}</span></p><p class="urgent-why">{r.step.why}</p>
      {l && <blockquote>{l.text.length > 130 ? l.text.slice(0, 128) + '…' : l.text}<cite>{nameOf(l.by)}, {sayDate(l.at.slice(0, 10), today.value)}</cite></blockquote>}
      <footer><span>{LOSS_SHORT[r.loss]}</span><span>{r.leftCents ? <>{usdShort(r.leftCents)} to pay</> : r.reserveCents ? <>{usdShort(r.reserveCents)} set aside</> : 'Nothing set aside'}</span></footer></button>; })}</div>
    <div class="day-cols"><section><header class="sec"><h2>Then these</h2><a class="link" href={`${all}&sort=-step`}>All {open.length} in order</a></header>{shown.length ? <WorkRows rows={shown} label="Your day" href="/" at={at} /> : <Empty>Nothing else is open.</Empty>}
      {due.length > shown.length && <p class="pad"><a class="link" href={`${all}&sort=-step`}>{due.length - shown.length} more, in order</a></p>}</section>
      <aside>{news.length > 0 && <section><header class="sec"><h2>From others, on your claims</h2></header><ul class="mini news-list">{news.map(x => <li><a href={`/claims/${x.claimId}`}><span><b>{x.customer}</b> {x.note ?? (x.field.startsWith('payment ') && x.to === 'void' ? x.why : sayChange(x))}</span><small class="dim">{nameOf(x.by)}, {x.at.slice(11, 16)}</small></a></li>)}</ul></section>}
        <section><header class="sec"><h2>In the diary</h2></header>{diary.length ? <ul class="mini">{diary.slice(0, 12).map(r => <li><button type="button" onClick={() => openFrom(diary.map(x => x.id), 'In the diary', '/', r.id)}><b>{r.customer}</b><span class={cx('num', r.followUp! < today.value && 'late')}>{sayDate(r.followUp, today.value)}</span></button></li>)}</ul> : <Empty>No days set. On a claim, L puts it in the diary.</Empty>}</section>
        {waiting.length > 0 && <section><header class="sec"><h2>Waiting for a signature</h2></header><ul class="mini">{waiting.map(r => <li><a href={`/claims/${r.id}`}><b>{r.customer}</b><span class="num">{usd(r.waitingCents)}</span></a></li>)}</ul></section>}</aside></div></div>;
}

function SupervisorDay() {
  const p = me.value!, office = `office=${encodeURIComponent(p.team!)}&`, payments = useRows<PaymentRow>('payments');
  const open = useMemo(() => mine.value.filter(r => r.status !== 'closed').sort(byUrgency), [mine.value]);
  const waits = (payments ?? []).filter(x => x.status === 'waiting'), others = waits.filter(x => x.enteredBy === p.id || x.firstSignedBy === p.id);
  const sign = waits.filter(x => !others.includes(x)).sort((a, b) => a.date.localeCompare(b.date));
  const nobody = open.filter(r => r.step.code === 'assign' || r.step.code === 'owner'), overdue = open.filter(r => r.overdue);
  const late = open.filter(r => r.step.who === 'adjuster' || r.step.code === 'overlimit' || r.asking).slice(0, 8);
  const shownSign = sign.slice(0, 12), shownNobody = nobody.slice(0, 8), [mark, setAt] = useMark(payments ? [...shownSign.map(x => x.id), ...late.map(r => `late ${r.id}`), ...shownNobody.map(r => `nobody ${r.id}`)] : []), at = Math.max(0, mark), [busy, setBusy] = useState(false), [all, setAll] = useState(false), [refuse, setRefuse] = useState<PaymentRow | null>(null);
  const doSign = async (list: PaymentRow[]) => {
    // a key struck twice signs one payment: the next one waits until the eye has had time to move
    if (busy || !list.length || signPause()) return;
    setBusy(true);
    try {
      const r = await post('/api/bulk/approve', { ids: list.map(x => x.id) });
      await pulse();
      if (r.refused) say(r.results.find((x: any) => !x.ok).error, { tone: 'no' });
      const out = list.filter(x => r.results.some((y: any) => y.id === x.id && y.status === 'paid')), half = r.done - out.length;
      if (r.done) { cue('money'); (out.length ? (t: string) => sayPaid(t, out.map(x => x.id)) : (t: string) => say(t, { quiet: true }))([out.length === 1 ? `Signed. ${usd(out[0].amountCents)} to ${out[0].payee} has gone out.` : out.length ? `${out.length} signed, ${usd(out.reduce((a, x) => a + x.amountCents, 0))} has gone out.` : '', half ? `${half === 1 ? 'One is' : `${half} are`} over your limit. You have signed, and another supervisor signs as well.` : ''].filter(Boolean).join(' ')); }
    } catch (e) { sayError(e); } finally { signPause(true); setBusy(false); }
  };
  const lateAt = at - shownSign.length, nobodyAt = lateAt - late.length, lateHref = `/claims?${office}${LIVE}&sort=-step`, nobodyHref = `/claims?${office}${LIVE}&step=assign,owner&sort=-step`;
  const openRow = () => { if (sign[at] && at < shownSign.length) openPay(sign[at]); else if (late[lateAt]) openFrom(late.map(r => r.id), `Open in ${p.team}`, lateHref, late[lateAt].id); else if (shownNobody[nobodyAt]) openFrom(shownNobody.map(r => r.id), 'Nobody has these', nobodyHref, shownNobody[nobodyAt].id); };
  useEffect(() => { document.querySelector('.day .at')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const openPay = (x: PaymentRow | undefined) => x && openFrom([...new Set(sign.map(y => y.claimId))], 'To sign', '/', x.claimId);
  useKeys([
    { key: 'ArrowDown', label: 'Move', show: 'J / K', run: () => setAt(at + 1), bar: true }, { key: 'ArrowUp', label: 'Up', run: () => setAt(at - 1) }, { key: 'j', label: 'Down', run: () => setAt(at + 1) }, { key: 'k', label: 'Up', run: () => setAt(at - 1) },
    { key: 's', label: 'Sign', run: () => void doSign(at < shownSign.length && sign[at] ? [sign[at]] : []), bar: true }, { key: 'r', label: 'Refuse', run: () => { if (at < shownSign.length && sign[at]) setRefuse(sign[at]); }, bar: true }, { key: 'Enter', label: 'Open the claim', run: openRow, bar: true },
    { key: 'a', label: 'Hand out claims', run: () => go(`/claims?${office}${LIVE}&step=assign,owner&sort=-step&pick=all`), bar: true },
  ], { title: 'Your day' });
  const parts = [sign.length && `${n(sign.length, 'payment')} ${sign.length === 1 ? 'waits' : 'wait'} for your signature`, nobody.length && `${n(nobody.length, 'claim')} ${nobody.length === 1 ? 'has' : 'have'} nobody working on ${nobody.length === 1 ? 'it' : 'them'}`, overdue.length && `${overdue.length} ${overdue.length === 1 ? 'is' : 'are'} overdue`].filter(Boolean) as string[];
  return <div class="page day"><header class="day-head"><div><h1>{hello()}, {firstOf(p.id)}.</h1><p>{parts.length ? `${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.` : `Nothing in ${p.team} is waiting for you.`}</p></div><Glance own={office} /></header>
    {refuse && <Refuse x={refuse} close={() => setRefuse(null)} />}
    {all && <Dialog title={`Sign ${sign.length} payments`} onClose={() => setAll(false)} width={720}><div><table class="plain"><tbody>{sign.map(x => { const r = claimById.value.get(x.claimId); return <tr><td class="right"><b class="num">{usd(x.amountCents)}</b></td><td>{x.payee}<small class="dim"> {x.customer}, {x.claimId}</small>{r && <Worth r={r} x={x} />}</td></tr>; })}</tbody></table><p><b class="num">{usd(sign.reduce((a, x) => a + x.amountCents, 0))}</b> goes out with your name on it.</p><footer><Button kind="main" disabled={busy} onClick={() => { setAll(false); void doSign(sign); }}>Sign all {sign.length}</Button><Button kind="quiet" onClick={() => setAll(false)}>Cancel</Button></footer></div></Dialog>}
    <div class="day-cols day-cols-even"><section><header class="sec"><h2>To sign</h2>{sign.length > 1 && <Button kind="quiet" disabled={busy} onClick={() => setAll(true)}>Sign all {sign.length}…</Button>}</header>
      {sign.length ? <ul class="sign">{shownSign.map((x, i) => { const r = claimById.value.get(x.claimId), days = daysBetween(x.date, today.value); return <li key={x.id} class={cx(i === at && 'at')}><button type="button" class="sign-what" onClick={() => openPay(x)}><b class="num">{usd(x.amountCents)}</b><span><span class="sign-1"><b>{x.payee}</b> <span class="dim">{x.customer}, <span class="num">{x.claimId}</span>, from {firstOf(x.enteredBy)}{x.firstSignedBy && `, ${firstOf(x.firstSignedBy)} has signed`}</span></span><span class="sign-2">{r && <Worth r={r} x={x} />}</span></span><span class={cx('num', days > 7 && 'late')}>{days ? n(days, 'day') : 'today'}</span></button>
        <Button kind="quiet" disabled={busy} onClick={() => setRefuse(x)}>Refuse</Button><Button kind={i === at ? 'main' : 'plain'} disabled={busy} onClick={() => doSign([x])} k={i === at ? 's' : undefined}>Sign</Button></li>; })}</ul> : <Empty>{payments ? 'Nothing to sign.' : 'Looking…'}</Empty>}{sign.length > shownSign.length && <p class="pad"><a class="link" href="/payments?status=waiting&sort=date">{sign.length - shownSign.length} more</a></p>}
      {others.length > 0 && <p class="pad dim">{others.map((x, i) => <>{i > 0 && ', '}<a class="link" href={`/claims/${x.claimId}`}>{usd(x.amountCents)} to {x.payee}</a></>)} {others.length === 1 ? 'waits' : 'wait'} for another supervisor.</p>}</section>
      <Team office={p.team!} open={open} compact /></div>
    <div class="day-cols day-cols-even day-next"><section><header class="sec"><h2>What cannot wait in {p.team}</h2><a class="link" href={`/claims?${office}${LIVE}&sort=-step`}>All {open.length} in order</a></header><WorkRows rows={late} who at={lateAt} label={`Open in ${p.team}`} href={lateHref} /></section>
      <section><header class="sec"><h2>Nobody has these</h2>{nobody.length > 0 && <Button kind="quiet" k="a" onClick={() => go(`/claims?${office}${LIVE}&step=assign,owner&sort=-step&pick=all`)}>Hand out {nobody.length}</Button>}</header>{nobody.length ? <WorkRows rows={shownNobody} at={nobodyAt} label="Nobody has these" href={nobodyHref} /> : <Empty>Every claim has an adjuster.</Empty>}{nobody.length > 8 && <p class="pad"><a class="link" href={`/claims?${office}${LIVE}&step=assign,owner&sort=-step`}>{nobody.length - 8} more</a></p>}</section></div></div>;
}

function Refuse({ x, close }: { x: PaymentRow; close: () => void }) {
  const [why, setWhy] = useState(''), [busy, setBusy] = useState(false), ref = useFocus<HTMLInputElement>();
  return <Dialog title={`Refuse ${usd(x.amountCents)} to ${x.payee}`} onClose={close} width={480}><form onSubmit={async e => { e.preventDefault(); if (busy || !why.trim()) return; setBusy(true); try { await post(`/api/payments/${x.id}/stop`, { why }); await pulse(); say(`Refused. ${firstOf(x.enteredBy)} sees it first thing, with the reason.`); close(); } catch (y) { sayError(y); setBusy(false); } }}>
    <Field label={`Why, for ${firstOf(x.enteredBy)}`}><input ref={ref} value={why} onInput={e => setWhy(e.currentTarget.value)} placeholder="The invoice is for another address" /></Field><footer><Button kind="danger" type="submit" k="Enter" disabled={busy || !why.trim()}>Refuse it</Button><Button kind="quiet" onClick={close}>Cancel</Button></footer></form></Dialog>;
}
/** What somebody should know before signing: is it decided, how much is owed, is it the last of it. */
function Worth({ r, x }: { r: ClaimRow; x: PaymentRow }) {
  if (r.decision !== 'pay') return <span class="worth late">Nobody has decided this claim yet.</span>;
  if (r.estimateCents == null) return <span class="worth late">There is no estimate.</span>;
  if (r.tooMuchCents) return <span class="worth late">{usd(r.tooMuchCents)} more than is owed by the estimate of {usd(r.estimateCents)}.</span>;
  const before = r.paidCents ?? 0;
  return <span class="worth">{r.leftCents ? `${usdShort(r.leftCents)} stays owed` : 'Settles it'}: {usdShort(r.estimateCents)} − {usdShort(r.deductibleCents)} deductible{before > 0 ? ` − ${usdShort(before)} paid` : ''}.{x.memo && ` ${x.memo}.`}</span>;
}

/** Who has how much, and what of it is late. Every number opens its claims. */
export function Team({ office, open, compact }: { office: string; open: ClaimRow[]; /** beside something else: without the limits */ compact?: boolean }) {
  const t = today.value;
  const left = new Set(open.filter(r => r.adjusterId && boot.value!.people.find(p => p.id === r.adjusterId)?.left).map(r => r.adjusterId));
  const rows = boot.value!.people.filter(p => p.role === 'adjuster' && p.team === office && (!p.left || left.has(p.id))).map(p => { const r = open.filter(x => x.adjusterId === p.id); return { p, r }; }).sort((a, b) => b.r.length - a.r.length);
  const most = Math.max(1, ...rows.map(x => x.r.length)), avg = rows.filter(x => !x.p.left).reduce((a, x) => a + x.r.length, 0) / Math.max(1, rows.filter(x => !x.p.left).length);
  const cell = (p: Person, q: string, v: number, bad = false) => <td><a class={cx('num', !v && 'zero', bad && v > 0 && 'late')} href={`/claims?adjuster=${p.id}&${LIVE}${q}`}>{v}</a></td>;
  const total = (f: (x: ClaimRow) => boolean) => open.filter(r => r.adjusterId && f(r)).length;
  return <section><header class="sec"><h2>The team</h2><span class="dim">{Math.round(avg)} open claims each, on average</span></header><table class={cx('team', compact && 'team-compact')}><thead><tr><th>Adjuster</th><th class="bar-col">Open</th><th>Overdue</th><th>Not reached</th><th>{compact ? 'To sign' : 'Waiting to be signed'}</th><th>Set aside</th>{!compact && <th>Pays up to</th>}</tr></thead>
    <tbody>{rows.map(({ p, r }) => <tr class={cx(p.left && 'has-left')}><th><Who id={p.id} />{p.left ? <span class="flag flag-red">Left {sayDate(p.left, t)}</span> : r.length > avg * 1.4 ? <span class="flag flag-amber">Too much</span> : null}</th><td class="bar-col"><a href={`/claims?adjuster=${p.id}&${LIVE}`}><span class="load"><i style={{ width: `${r.length / most * 100}%` }} /></span><b class="num">{r.length}</b></a></td>
      {cell(p, '&overdue=yes', r.filter(x => x.overdue).length, true)}{cell(p, '&step=call', r.filter(x => x.step.code === 'call').length, true)}{cell(p, '&money=waiting', r.filter(x => x.waitingCents).length)}<td><a class="num" href={`/claims?adjuster=${p.id}&${LIVE}&sort=-reserve`}>{usdShort(r.reduce((a, x) => a + x.reserveCents!, 0))}</a></td>{!compact && <td class="num dim">{usdShort(p.limitCents)}</td>}</tr>)}</tbody>
    <tfoot><tr><th>With an adjuster</th><td class="bar-col"><b class="num">{total(() => true)}</b></td><td class="num">{total(x => x.overdue)}</td><td class="num">{total(x => x.step.code === 'call')}</td><td class="num">{total(x => !!x.waitingCents)}</td><td class="num">{usdShort(open.filter(r => r.adjusterId).reduce((a, r) => a + r.reserveCents!, 0))}</td>{!compact && <td />}</tr></tfoot></table></section>;
}

function AuditorDay() {
  const payments = useRows<PaymentRow>('payments'), history = useRows<any>('history'), [seal, setSeal] = useState<{ rows: number; notes: number; ok: boolean; brokenAt: string | null } | null>(null);
  useEffect(() => { void get('/api/history/check').then(setSeal).catch(sayError); }, [seq.value]);
  const limit = new Map(boot.value!.people.map(p => [p.id, p.limitCents ?? 0])), out = (payments ?? []).filter(x => x.status === 'paid' && x.amountCents > 0), big = out.filter(x => x.amountCents > limit.get(x.enteredBy)!);
  const all = claims.value, over = all.filter(r => r.overCents), count = (f: (r: ClaimRow) => unknown) => all.filter(f).length, look = (k: string) => (payments ?? []).filter(x => x.flags.includes(k)).length;
  const tests: { ok: boolean; text: string; to: string; n: number }[] = payments ? [
    { n: big.filter(x => !x.signedBy).length, ok: big.every(x => x.signedBy), text: `payments over the adjuster’s limit without a second signature, of ${big.length}`, to: '/payments?status=paid&kind=out&sort=-amount' },
    { n: out.filter(x => x.signedBy === x.enteredBy).length, ok: out.every(x => x.signedBy !== x.enteredBy), text: 'payments signed by whoever entered them', to: '/payments?status=paid' },
    { n: all.filter(r => r.status === 'closed' && r.waitingCents).length, ok: !all.some(r => r.status === 'closed' && r.waitingCents), text: 'claims closed with a payment still waiting', to: '/claims?status=closed&money=waiting' },
    { n: look('twice'), ok: !look('twice'), text: 'payments of the same amount to the same payee on one claim', to: '/payments?look=twice&sort=claim' },
    { n: look('split'), ok: !look('split'), text: 'payments that were each under the adjuster’s limit, and over it with others in the same week', to: '/payments?look=split&sort=claim' },
    { n: count(r => r.tooMuchCents), ok: !count(r => r.tooMuchCents), text: 'claims paid more than the estimate, less the deductible', to: '/claims?money=toomuch' },
    { n: count(r => r.decision ? 0 : r.paidCents), ok: !count(r => r.decision ? 0 : r.paidCents), text: 'claims paid on without a decision', to: '/claims?money=undecided' },
    { n: count(r => r.shortCents), ok: !count(r => r.shortCents), text: 'claims closed with money still owed', to: '/claims?money=short' },
    { n: over.length, ok: !over.length, text: 'claims paid past the policy limit', to: '/claims?money=over' },
    { n: all.filter(r => !r.covered && (r.paidCents ?? 0) > 0).length, ok: !all.some(r => !r.covered && (r.paidCents ?? 0) > 0), text: 'claims paid that were not covered', to: '/claims?covered=no&money=paid' },
    { n: payments.filter(x => !x.claimStatus).length, ok: payments.every(x => x.claimStatus), text: 'payments for a claim that is not in the file', to: '/old-data?kind=no-claim' },
  ] : [];
  const bad = tests.filter(t => !t.ok).length;
  return <div class="page day"><header class="day-head"><div><h1>{hello()}, {firstOf(me.value!.id)}.</h1><p>{payments ? `${word(bad)} of ${tests.length} checks found something. What was already there when the old program was emptied is under Old data.` : 'Looking through the books…'}</p></div><Glance own="" /></header>
    <div class="day-cols day-cols-even"><section><header class="sec"><h2>Do the rules hold?</h2></header><ul class="tests">{tests.map(t => <li class={t.ok ? 'yes' : 'no'}><Icon name={t.ok ? 'check' : 'warn'} size={15} /><a href={t.to}><b class="num">{t.n}</b> {t.n === 1 ? t.text.replace(/^payments/, 'payment').replace(/^claims/, 'claim').replace(/^(payment) that were each/, '$1 that was') : t.text}</a></li>)}
      {seal && <li class={seal.ok ? 'yes' : 'no'}><Icon name={seal.ok ? 'lock' : 'warn'} size={15} /><a href="/history">{seal.ok ? <><b class="num">{seal.rows.toLocaleString('en-US')}</b> lines of history and {seal.notes.toLocaleString('en-US')} notes, checked: none was altered or taken out</> : <>Somebody altered the file from outside the portal, at {seal.brokenAt}.</>}</a></li>}</ul></section>
      <section><header class="sec"><h2>Changed last</h2><a class="link" href="/history">All of it</a></header>{history ? <ul class="mini mini-tall">{history.slice(0, 12).map(h => <li><a href={h.entity === 'claim' ? `/claims/${h.entityId}` : h.entity === 'payment' ? `/payments/${h.entityId}` : `/customers/${h.entityId}`}><b class="num">{h.entityId}</b><span>{sayChange(h)}</span><span class="dim">{nameOf(h.userId)}, {sayAt(h.at)}</span></a></li>)}</ul> : <Empty>Looking…</Empty>}</section></div>
    {['North Shore', 'South Shore', 'Harbor'].map(o => <div key={o}><h2 class="office">{o}</h2><Team office={o} open={all.filter(r => r.office === o && r.status !== 'closed')} /></div>)}</div>;
}
function IntakeDay() {
  const open = claims.value.filter(r => r.status === 'new'), nobody = open.filter(r => !r.adjusterId).sort((a, b) => a.reported.localeCompare(b.reported));
  const notCalled = open.filter(r => r.adjusterId && r.step.code === 'call').sort((a, b) => a.reported.localeCompare(b.reported)), fresh = claims.value.filter(r => r.reported >= today.value).sort((a, b) => b.id.localeCompare(a.id));
  const shown = notCalled.slice(0, 12), rows = [...nobody, ...fresh, ...shown], [at, setAt] = useMark([...nobody.map(r => `a ${r.id}`), ...fresh.map(r => `b ${r.id}`), ...shown.map(r => `c ${r.id}`)], -1), move = (d: number) => setAt(at + d);
  useEffect(() => { document.querySelector('.day .at')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  useKeys([{ key: 'ArrowDown', label: 'Move', show: 'J / K', run: () => move(1), bar: true }, { key: 'ArrowUp', label: 'Up', run: () => move(-1) }, { key: 'j', label: 'Down', run: () => move(1) }, { key: 'k', label: 'Up', run: () => move(-1) },
    { key: 'Enter', label: 'Open', run: () => { if (rows[at]) openFrom([...new Set(rows.map(r => r.id))], 'Your day', '/', rows[at].id); }, bar: true }, { key: 'o', label: 'Open a claim', run: () => go('/new'), bar: true }, { key: 'a', label: 'Hand out claims', run: () => go('/claims?status=new&adjuster=-&sort=-age&pick=all'), bar: true }], { title: 'Your day' });
  return <div class="page day"><header class="day-head"><div><h1>{hello()}, {firstOf(me.value!.id)}.</h1><p>{nobody.length ? `${n(nobody.length, 'claim')} ${nobody.length === 1 ? 'has' : 'have'} nobody yet. The oldest has waited ${daysBetween(nobody[0].reported, today.value)} days.` : 'Every claim has been handed on.'}</p></div></header>
    <div class="calling"><button type="button" class="calling-main" onClick={() => go('/new')}><Icon name="phone" size={22} /><span><b>Somebody is calling about a loss</b><small>Find them by half a name, a phone number, or the last four digits of the policy</small></span><Kbd k="o" /></button>
      <button type="button" class="calling-other" onClick={() => { searching.value = true; }}><Icon name="search" size={18} /><span><b>They already have a claim</b><small>Find it, leave a note, say that they are waiting</small></span><Kbd k="/" /></button></div>
    <div class="day-cols day-cols-even"><section><header class="sec"><h2>Nobody has these yet</h2>{nobody.length > 0 && <Button kind="quiet" k="a" onClick={() => go('/claims?status=new&adjuster=-&sort=-age&pick=all')}>Hand out {nobody.length}</Button>}</header>{nobody.length ? <HandOn rows={nobody} at={at} /> : <Empty>All handed on.</Empty>}</section>
      <section>{fresh.length > 0 && <><header class="sec"><h2>Opened today</h2></header><HandOn rows={fresh} at={at - nobody.length} /></>}<header class="sec"><h2>Handed on, and nobody has called the customer</h2></header>{notCalled.length ? <HandOn rows={shown} at={at - nobody.length - fresh.length} /> : <Empty>Every customer has been called.</Empty>}</section></div></div>;
}
const HandOn = ({ rows, at }: { rows: ClaimRow[]; at: number }) => <ul class="mini mini-tall">{rows.map((r, i) => <li><button type="button" class={cx(i === at && 'at')} onClick={() => openFrom(rows.map(x => x.id), 'To hand on', '/', r.id)}><b>{r.customer}</b><span><span class="num dim">{r.id}</span> {LOSS_SHORT[r.loss]}, {r.office}{r.adjusterId && `, with ${nameOf(r.adjusterId)}`}</span><span class={cx('dim', daysBetween(r.reported, today.value) > 2 && 'late')}>{ago(r.reported, today.value)}</span></button></li>)}</ul>;
