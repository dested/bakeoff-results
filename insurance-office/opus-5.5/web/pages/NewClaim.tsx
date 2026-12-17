import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ClaimRow, Customer, Policy } from '../../shared/types.ts';
import { coverage, LOSS_SHORT } from '../../shared/rules.ts';
import { addDays, daysBetween, policyState, sayDate, sayPolicy } from '../../shared/dates.ts';
import { ApiError, get, newKey, post } from '../lib/api.ts';
import { useKeys } from '../lib/keys.ts';
import { go, query } from '../lib/router.ts';
import { cue } from '../lib/sound.ts';
import { boot, claims, firstOf, me, nameOf, pulse, sayError, today } from '../lib/store.ts';
import { Button, Choices, cx, Dialog, Field, Icon, Kbd, productIcon, StatusMark } from '../ui/bits.tsx';
import { PickAdjuster } from '../ui/forms.tsx';
import { Marked } from '../ui/Search.tsx';
import { NewCustomer } from './Customer.tsx';

interface Found { customer: Customer; also: { id: string; name: string }[]; policies: (Policy & { under: string })[]; claims: ClaimRow[] }
const BY_PRODUCT: Record<string, string[]> = { HOME: ['STM', 'WTR', 'FIR', 'FRZ', 'FLD', 'THF', 'LIA'], CAR: ['COL', 'WTH', 'ANM', 'THF', 'GLS', 'LIA'], BOAT: ['STM', 'THF', 'SNK', 'COL', 'ICE', 'LIA'] };

interface Draft { who: Found | null; policy: (Policy & { under: string }) | null; f: { loss: string; lossDate: string; place: string; what: string; note: string }; adjuster: string | null; promise: boolean; key: string }
/** A call that was interrupted: somebody looked something up in the middle of it. Kept until it is opened or thrown away. */
const kept = new Map<string, Draft>();

/** The whole call on one page: who it is, which policy, what happened, who takes it. */
export function NewClaimPage() {
  const start = query.value, mine = me.value!.id, draft = useRef(kept.get(mine) ?? null);
  // Coming from a customer's page with a call half written: the words come along, and the customer and the policy are those of the page.
  const named = useRef(start.get('customer')), theirs = draft.current?.who?.customer.id === named.current;
  const [q, setQ] = useState(''), [hits, setHits] = useState<any>(null), [at, setAt] = useState(0), [who, setWho] = useState<Found | null>(named.current ? null : draft.current?.who ?? null), [policy, setPolicy] = useState<(Policy & { under: string }) | null>(named.current ? null : draft.current?.policy ?? null);
  const input = useRef<HTMLInputElement>(null), what = useRef<HTMLTextAreaElement>(null), turn = useRef(0), found = useRef(''), wanted = useRef('');
  const rows: { key: string; customer: string; policy?: string; main: string; sub: string; side: string }[] = useMemo(() => !hits ? [] : [
    ...hits.policies.map((p: any) => ({ key: p.id, customer: p.customerId, policy: p.id, main: `${p.customer}, ${p.id}`, sub: p.insured, side: sayPolicy(p, today.value) })),
    ...hits.customers.map((c: any) => ({ key: c.id, customer: c.id, main: c.name, sub: `${c.address}, ${c.town}. ${c.phone}. Born ${c.born}`, side: `${c.policies} ${c.policies === 1 ? 'policy' : 'policies'}` })),
  ], [hits]);
  useEffect(() => {
    const n = ++turn.current;
    if (q.trim().length < 2) { setHits(null); return; }
    const t = setTimeout(() => get(`/api/search?q=${encodeURIComponent(q)}&limit=50`).then(r => { if (n === turn.current) { found.current = q; setHits(r); setAt(0); } }).catch(sayError), 60);
    return () => clearTimeout(t);
  }, [q]);
  const choose = async (customer: string, policyId?: string) => {
    try {
      const f = await get<Found>(`/api/customers/${customer}`);
      const ended = (p: Policy) => +(policyState(p, today.value) !== 'active');
      f.policies.sort((a, b) => ended(a) - ended(b) || a.product.localeCompare(b.product));
      setWho(f); setMade(null);
      const only = f.policies.filter(p => !ended(p));
      setPolicy(f.policies.find(p => p.id === policyId) ?? (only.length === 1 ? only[0] : null));
    } catch (e) { sayError(e); }
  };
  // Enter before the answer was there: when it is only one person, that one
  useEffect(() => { const w = wanted.current; if (!hits || !w || found.current !== w) return; wanted.current = ''; if (w === q && rows.length === 1) void choose(rows[0].customer, rows[0].policy); }, [hits]);
  useEffect(() => { if (named.current) void choose(named.current, start.get('policy') ?? (theirs ? draft.current?.policy?.id : undefined)); }, []);
  useLayoutEffect(() => { if (!start.get('customer')) input.current?.focus(); }, []);
  // What the caller said stays, the address and the adjuster belonged to somebody else
  const again = () => { setWho(null); setPolicy(null); setAdjuster(null); setPromise(false); setF(x => ({ ...x, place: '' })); setTimeout(() => { input.current?.focus(); input.current?.select(); }, 0); };

  const [f, setF] = useState(draft.current ? { ...draft.current.f, ...(named.current && !theirs ? { place: '' } : {}) } : { loss: '', lossDate: '', place: '', what: '', note: '' }), [adjuster, setAdjuster] = useState<string | null>(named.current ? null : draft.current?.adjuster ?? null), [promise, setPromise] = useState(!named.current && (draft.current?.promise ?? false)), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), [made, setMade] = useState<{ id: string; who: string | null; customer: string } | null>(null), [leave, setLeave] = useState(false);
  const key = useRef(draft.current?.key ?? newKey()), [picked, setPicked] = useState(!!draft.current);
  useEffect(() => { if (f.what.trim() || f.note.trim()) kept.set(mine, { who, policy, f, adjuster, promise, key: key.current }); else kept.delete(mine); }, [f, who, policy, adjuster, promise]);
  const clear = () => { kept.delete(mine); setPicked(false); setWho(null); setPolicy(null); setAdjuster(null); setPromise(false); setF({ loss: '', lossDate: '', place: '', what: '', note: '' }); key.current = newKey(); setTimeout(() => input.current?.focus(), 0); };
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; if (draft.current && !named.current) { what.current?.focus(); return; } } if (policy) { const home = who ? `${who.customer.address}, ${who.customer.town}` : '';
    setF(x => ({ ...x, loss: BY_PRODUCT[policy.product].includes(x.loss) ? x.loss : '', place: policy.product === 'HOME' ? x.place || home : x.place === home ? '' : x.place })); setAdjuster(null); setTimeout(() => what.current?.focus(), 0); } }, [policy]);
  const cover = policy && f.loss && f.lossDate ? coverage(policy, f.loss, f.lossDate) : null;
  // The same policy within a week, or the same kind of loss on any policy of theirs.
  const same = who && policy && f.lossDate ? who.claims.filter(r => Math.abs(daysBetween(r.lossDate, f.lossDate)) <= 7 && (r.policyId === policy.id || r.loss === f.loss)) : [];
  const team = useMemo(() => policy ? boot.value!.people.filter(p => p.role === 'adjuster' && p.team === policy.office && !p.left).map(p => ({ id: p.id, name: p.name, open: claims.value.filter(r => r.adjusterId === p.id && r.status !== 'closed').length })).sort((a, b) => a.open - b.open) : [], [policy, claims.value]);
  const known = who?.claims.find(c => c.status !== 'closed' && c.adjusterId && team.some(t => t.id === c.adjusterId));
  const missing = !policy ? 'Choose a policy' : !f.what.trim() ? 'Write what happened' : !f.loss ? 'Choose the kind of loss' : !f.lossDate ? 'Say which day' : null;
  const save = async () => {
    if (missing || busy) return;
    setBusy(true);
    try {
      const n = await post('/api/claims', { policyId: policy!.id, ...f, adjusterId: adjuster, promiseCall: promise && !!adjuster, key: key.current });
      await pulse();
      cue('done');
      key.current = newKey(); setQ(''); setHits(null); again(); setF({ loss: '', lossDate: '', place: '', what: '', note: '' }); kept.delete(mine); setPicked(false); setMade({ id: n.claim.id, who: adjuster, customer: who!.customer.name });
    } catch (e) { sayError(e); if (e instanceof ApiError && e.body?.claimId) { key.current = newKey(); go(`/claims/${e.body.claimId}`); } } finally { setBusy(false); }
  };
  useKeys([
    { key: 'ctrl+Enter', label: 'Open the claim', run: () => void save(), typing: true, bar: true },
    { key: 'Escape', label: who ? 'Somebody else' : 'Back to my day', run: () => { if (who) again(); else if (f.what.trim() || f.note.trim()) setLeave(true); else go('/'); }, typing: true, bar: true },
    ...(!who ? [{ key: 'ArrowDown', label: 'Down', run: () => setAt(a => Math.min(rows.length - 1, a + 1)), typing: true }, { key: 'ArrowUp', label: 'Up', run: () => setAt(a => Math.max(0, a - 1)), typing: true }, { key: 'Enter', label: 'Choose', run: () => { if (found.current !== q || !hits) wanted.current = q; else if (rows[at]) void choose(rows[at].customer, rows[at].policy); }, typing: true, bar: true }] : []),
    ...(who && !policy ? who.policies.slice(0, 9).map((p, i) => ({ key: String(i + 1), label: p.insured, run: () => setPolicy(p), ...(i ? {} : { show: `1 / ${Math.min(9, who.policies.length)}`, label: 'Choose the policy', bar: true }) })) : []),
  ], { title: 'Opening a claim' });

  return <div class="page new">{leave && <Dialog title="Throw away what you have typed?" onClose={() => setLeave(false)} width={440}><div><p>“{f.what.trim().slice(0, 120)}{f.what.trim().length > 120 ? '…' : ''}”</p><footer><Button kind="main" onClick={() => setLeave(false)}>Keep writing</Button><Button kind="quiet" onClick={() => { kept.delete(mine); setF({ loss: '', lossDate: '', place: '', what: '', note: '' }); go('/'); }}>Throw it away</Button></footer></div></Dialog>}{adding && <NewCustomer name={q} close={() => setAdding(false)} done={id => { setAdding(false); go(`/customers/${id}`); }} />}<h1>Open a claim</h1>{picked && <p class="says picked"><span>The call you were in the middle of is still here.</span><button type="button" class="link" onClick={clear}>Start a new one</button></p>}<div class="new-cols">
    <section class="new-who">{!who ? <><div class="search-box big"><Icon name="search" size={18} /><input ref={input} value={q} onInput={e => setQ(e.currentTarget.value)} placeholder="Half a name, a phone, the last four of the policy" aria-label="Who is calling" autocomplete="off" spellcheck={false} /></div>
      {made && !hits && <section class="card made"><p>For {made.customer}, to read to them:</p><b class="num">{made.id}</b><p>{made.who ? `${nameOf(made.who)} has it.` : 'Nobody has it yet.'} <a class="link" href={`/claims/${made.id}`}>Look at it</a></p></section>}
      {hits && <div class="hits">{rows.map((r, i) => <button type="button" class={cx('hit', i === at && 'on')} onPointerMove={() => setAt(i)} onClick={() => void choose(r.customer, r.policy)}><Icon name={r.policy ? 'lock' : 'person'} /><span class="hit-main"><b><Marked text={r.main} q={q} /></b><small>{r.sub}</small></span><span class="hit-side dim">{r.side}</span></button>)}{!!hits.more.customers && <p class="empty">{hits.more.customers} more. Add a first name, a street, or the year they were born.</p>}{!rows.length && <p class="empty">Nothing like “{q}”. Try the phone number, or the street. If they really are new, <button type="button" class="link" onClick={() => setAdding(true)}>add them</button>; a loss is only covered by a policy they already had.</p>}</div>}
      {!hits && !made && f.what.trim() && <p class="empty">What you have typed is still there. Choose who it is.</p>}{!hits && <p class="empty">When two people have the same name, add the year they were born: “forsythe 1955”.</p>}</>
      : <><section class="card"><header><h2>{who.customer.name}</h2><button type="button" class="link" onClick={again}>Somebody else</button></header><p class="dim">{who.customer.id}{who.also.map(a => `, also ${a.id}`)}. Born {who.customer.born}.</p><p>{who.customer.address}, {who.customer.town}</p><p class="contact"><span><Icon name="phone" size={13} />{who.customer.phone}</span>{who.customer.email && <span><Icon name="mail" size={13} />{who.customer.email}</span>}</p><p><a class="link" href={`/customers/${who.customer.id}`}>Something changed? Correct it</a></p></section>
        <h2 class="sub">Which policy?</h2><div class="policies" role="radiogroup" aria-label="Which policy">{who.policies.map((p, i) => <button type="button" role="radio" aria-checked={policy?.id === p.id} class={cx('policy', policy?.id === p.id && 'on', policyState(p, today.value) !== 'active' && 'ended')} onClick={() => setPolicy(p)}>{!policy && i < 9 && <Kbd k={String(i + 1)} />}<Icon name={productIcon(p.product)} /><span><b>{p.insured}</b><small class="num">{p.id}, {p.office}</small></span><span class={policyState(p, today.value) === 'active' ? 'ok-text' : 'dim'}>{sayPolicy(p, today.value)}</span></button>)}</div>
        {who.claims.length > 0 && <><h2 class="sub">Claims they have had</h2><ul class="others">{who.claims.slice(0, 8).map(o => <li><a href={`/claims/${o.id}`}><StatusMark s={o.status} label={false} /><b class="num">{o.id}</b> {LOSS_SHORT[o.loss]}<span>{sayDate(o.lossDate, today.value)}</span></a></li>)}</ul></>}</>}</section>
    <form class={cx('new-form', !policy && 'off')} onSubmit={e => { e.preventDefault(); void save(); }}><fieldset disabled={!policy}>
      <Field label="What happened" wide><textarea ref={what} rows={4} value={f.what} onInput={e => setF({ ...f, what: e.currentTarget.value })} placeholder="In the caller’s words. What broke, what is wet, what is gone, is everybody all right." /></Field>
      <div class="field"><span class="field-label">Kind of loss</span><Choices label="Kind of loss" value={f.loss} onPick={k => setF(x => ({ ...x, loss: k }))} options={(policy ? BY_PRODUCT[policy.product] : BY_PRODUCT.HOME).map(k => ({ v: k, label: LOSS_SHORT[k], weak: !!policy && !policy.covers.includes(k), title: boot.value!.codes.losses[k] + (policy && !policy.covers.includes(k) ? '. This policy does not cover it.' : '') }))} /></div>
      <div class="two"><div class="field"><span class="field-label">Which day</span><div class="chips day-chips"><Choices label="Which day" value={f.lossDate} onPick={d => setF(x => ({ ...x, lossDate: d }))} options={[{ v: today.value, label: 'Today' }, { v: addDays(today.value, -1), label: 'Yesterday' }]} /><input type="date" aria-label="Which day" class="day-in" value={f.lossDate} max={today.value} onInput={e => setF({ ...f, lossDate: e.currentTarget.value })} /></div></div><Field label="Where"><input value={f.place} onInput={e => setF({ ...f, place: e.currentTarget.value })} placeholder="Street and town, or where on the lake" /></Field></div>
      {cover && <p class={cx('says', !cover.covered && 'warn-line')}><Icon name={cover.covered ? 'check' : 'warn'} size={15} /><span>{cover.covered ? 'Covered: the policy was active that day and pays for this.' : `As it stands this is not covered: ${cover.why}. Open it all the same. The adjuster decides and tells them.`}</span></p>}
      {same.map(r => <p class="warn-line"><Icon name="warn" size={15} /><span><a class="link num" href={`/claims/${r.id}`}>{r.id}</a> is already there for {r.policyId === policy!.id ? 'this policy' : `their ${r.insured}`}, {LOSS_SHORT[r.loss].toLowerCase()} on {sayDate(r.lossDate, today.value)}. If it is the same loss, write a note on that one.</span></p>)}
      <Field label="For the adjuster" wide hint="When to call, who to ask for, photos on the way"><textarea rows={2} value={f.note} onInput={e => setF({ ...f, note: e.currentTarget.value })} /></Field>
      {policy && <div class="field"><span class="field-label">Hand it to <span class="dim">{policy.office}, fewest open claims first{known && `. ${nameOf(known.adjusterId)} already has ${known.id} for them`}</span></span><PickAdjuster team={team} value={adjuster} onPick={x => setAdjuster(x === adjuster ? null : x)} onEnter={() => void save()} />
        {adjuster && <label class="tick"><input type="checkbox" checked={promise} onChange={e => setPromise(e.currentTarget.checked)} />Tick this if you told the customer that {firstOf(adjuster)} calls by {sayDate(addDays(today.value, 2), today.value)}</label>}</div>}
      <footer><Button kind="main" type="submit" k="ctrl+Enter" disabled={!!missing || busy}>{missing ?? (adjuster ? `Open it and hand it to ${firstOf(adjuster)}` : 'Open it')}</Button>{!missing && !adjuster && <span class="dim">Nobody has it until somebody is chosen.</span>}</footer></fieldset></form>
  </div></div>;
}
