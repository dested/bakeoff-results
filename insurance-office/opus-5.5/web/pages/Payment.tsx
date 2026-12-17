import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { ClaimRow, HistoryRow, Issue, Note, Payment } from '../../shared/types.ts';
import { LOSS_SHORT } from '../../shared/rules.ts';
import { daysBetween, sayDate } from '../../shared/dates.ts';
import { usd, usdShort } from '../../shared/money.ts';
import { ApiError, get } from '../lib/api.ts';
import { useKeys } from '../lib/keys.ts';
import { back, go } from '../lib/router.ts';
import { me, nameOf, people, recovered, sayError, seq, today } from '../lib/store.ts';
import { sayAt, voidWord } from '../lib/changes.ts';
import { Icon, Who } from '../ui/bits.tsx';
import { Found } from './Claim.tsx';

interface Full { payment: Payment; row: ClaimRow | null; limitCents: number | null; untilCents: number; history: HistoryRow[]; notes: Note[]; others: Payment[]; issues: Issue[]; /** nobody was ever paid under this name before, and it is nobody on the claim */ first: boolean }
/** One payment from the day it was entered to the day it went out, and whether everything about it is as it should be. */
export function PaymentPage({ id }: { id: string }) {
  const [d, set] = useState<Full | null>(null), [gone, setGone] = useState(''), [again, setAgain] = useState(0);
  useEffect(() => { let on = true; setGone(''); get<Full>(`/api/payments/${encodeURIComponent(id)}`).then(x => { if (on) set(x); }).catch(e => e instanceof ApiError && (e.status === 404 || e.status === 403) ? setGone(e.message) : sayError(e)); return () => { on = false; }; }, [id, seq.value, recovered.value, again]);
  useKeys([{ key: 'Escape', label: 'Back', run: () => back('/payments'), bar: true }, ...(d?.row ? [{ key: 'Enter', label: 'Open the claim', run: () => go(`/claims/${d.row!.id}`), bar: true }] : [])], { title: 'This payment' });
  if (gone) return <div class="page"><h1>{gone}</h1><p><a class="link" href="/payments">All payments</a></p></div>;
  if (!d || d.payment.id !== id) return <div class="loading" aria-busy="true" />;
  const p = d.payment, r = d.row, by = people.value.get(p.enteredBy)!, inn = p.amountCents < 0, signer = p.signedBy ? people.value.get(p.signedBy) : null, over = p.amountCents > (by.limitCents ?? 0);
  const entered = d.history.find(h => h.from == null && h.field === `payment ${id}`), steps = d.history.filter(h => h !== entered && h.field !== 'finding');
  const word = inn ? 'Came back' : p.status === 'paid' ? 'Paid' : p.status === 'waiting' ? 'Waiting for a signature' : voidWord(p.why);
  const check = (ok: boolean, text: ComponentChildren) => <li class={ok ? 'yes' : 'no'}><Icon name={ok ? 'check' : 'warn'} size={14} /><span>{text}</span></li>;
  return <div class="page payment"><header class="day-head"><div><h1><span class="num">{usd(Math.abs(p.amountCents))}</span> {inn ? 'from' : 'to'} {p.payee}</h1><p><span class="num">{p.id}</span>, {word.toLowerCase()}{p.memo && `, ${p.memo}`}{p.method && `, ${p.method.toLowerCase()}`}. {r ? <>For <a class="link" href={`/claims/${r.id}`}><span class="num">{r.id}</span> {r.customer}</a>, {LOSS_SHORT[r.loss].toLowerCase()}, {r.office}.</> : <>For claim {p.claimId}, which is not in the file.</>}</p></div></header>
    <div class="day-cols day-cols-even"><section><header class="sec"><h2>What happened to it</h2></header><ol class="trail">
      <li><Who id={p.enteredBy} /><div><b>Entered</b> {inn ? 'as money that came back' : over ? `over the limit of ${usdShort(by.limitCents)}, so it needed a second signature` : `within the limit of ${usdShort(by.limitCents)}`}<small>{entered ? sayAt(entered.at) : `${sayDate(p.date)}, in the old program`}</small></div></li>
      {steps.map(h => <li><Who id={h.userId} /><div><b>{h.field.endsWith(' signature') ? 'First signature' : h.to === 'paid' ? 'Signed' : h.to === 'waiting' ? 'Took the signature back' : h.to === 'void' ? voidWord(p.why) : String(h.to)}</b> {h.why.split('. ').slice(1).join('. ')}<small>{sayAt(h.at)}</small></div></li>)}
      {p.signedBy && !steps.length && <li><Who id={p.signedBy} /><div><b>Signed</b> with a limit of {usdShort(signer?.limitCents)}<small>In the old program, which kept no day for it</small></div></li>}
      {p.status === 'void' && !steps.length && <li><Who id={null} none="Not recorded" /><div><b>Stopped</b> before it went out<small>In the old program</small></div></li>}
      {p.status === 'waiting' && <li><Who id={null} none={`${daysBetween(p.date, today.value)} days`} /><div><b>Waiting</b> for a signature</div></li>}</ol>
      {!entered && <p class="dim pad">The old program kept no history. What it knew of this payment is above, and what people wrote about it is beside this.</p>}</section>
      <section><header class="sec"><h2>Is it in order?</h2></header><ul class="tests">
        {!inn && check(!over || p.status !== 'paid' || !!p.signedBy, over ? p.signedBy ? <>Over {by.name}’s limit, and signed by {nameOf(p.signedBy)}</> : p.status === 'paid' ? 'Over the limit and not signed' : p.status === 'waiting' ? 'Over the limit, and it has not gone out without a signature' : 'Over the limit, and it did not go out' : <>Within {by.name}’s limit</>)}
        {p.signedBy && check(p.signedBy !== p.enteredBy, 'Signed by somebody else than whoever entered it')}
        {r && !inn && check(r.covered, r.covered ? 'The loss was covered' : <>The loss was not covered: {r.coverWhy}</>)}
        {d.limitCents != null && !inn && check(d.untilCents <= d.limitCents, <>{usd(d.untilCents)} had gone out on the claim {p.status === 'paid' ? 'with this one' : 'without this one'}, of {usdShort(d.limitCents)} the policy pays</>)}
        {!inn && check(!d.first, d.first ? <>The first payment ever to “{p.payee}”</> : 'The payee was paid before, or is on the claim')}
        {!inn && check(!d.others.some(o => o.status !== 'void' && o.amountCents === p.amountCents && o.payee === p.payee), d.others.some(o => o.status !== 'void' && o.amountCents === p.amountCents && o.payee === p.payee) ? 'The same amount went to the same payee on this claim' : 'No other payment of this amount to this payee on the claim')}</ul>
        <header class="sec day-next"><h2>What people wrote about it</h2></header>{d.notes.length ? <ul class="time">{d.notes.map(n => <li class="time-item time-note"><i class="av">{nameOf(n.by).split(' ').map(w => w[0]).join('')}</i><div><p class="time-by">{nameOf(n.by)}<span class="num">{sayAt(n.at)}</span></p><div class="time-body">{n.text}</div></div></li>)}</ul> : <p class="dim">No note names this amount.</p>}
        {d.issues.map(i => <Found i={i} may={me.value!.role === 'supervisor'} done={() => setAgain(x => x + 1)} />)}</section></div></div>;
}
