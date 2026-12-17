import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { get } from '../lib/api.ts';
import { useKeys } from '../lib/keys.ts';
import { go } from '../lib/router.ts';
import { me, nameOf, queue, today } from '../lib/store.ts';
import { policyState, sayDate, sayPolicy } from '../../shared/dates.ts';
import { usd } from '../../shared/money.ts';
import { LOSS_SHORT } from '../../shared/rules.ts';
import { cx, Icon, productIcon, StatusMark } from './bits.tsx';

export const searching = signal(false);
interface Hit { key: string; group: string; to: string; icon?: string; main: any; side: any; sub: any }

/** marks what was typed inside what was found, accents or not */
export function Marked({ text, q }: { text: string; q: string }) {
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const t = plain(text);
  if (t.length !== text.length) return <>{text}</>;
  const ranges: [number, number][] = [];
  for (const k of plain(q).split(/\s+/).filter(Boolean)) { const i = t.search(new RegExp(`(^|[^a-z0-9])${k.replace(/[^a-z0-9]/g, '\\$&')}`)); const at = i < 0 ? t.lastIndexOf(k) : t.indexOf(k, i); if (at >= 0) ranges.push([at, at + k.length]); }
  ranges.sort((a, b) => a[0] - b[0]);
  const out: any[] = [];
  let p = 0;
  for (const [a, b] of ranges) { if (a < p) continue; out.push(text.slice(p, a), <mark>{text.slice(a, b)}</mark>); p = b; }
  return <>{out}{text.slice(p)}</>;
}

export function Search() {
  const [q, setQ] = useState(''), [hits, setHits] = useState<Hit[] | null>(null), [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null), turn = useRef(0);
  // Enter pressed before the answer is here opens the first hit of what was typed, not of what was typed before it.
  const found = useRef(''), hurry = useRef(false);
  const close = () => { searching.value = false; };
  const open = (h: Hit | undefined) => { if (!h) return; close(); queue.value = null; go(h.to); };
  useKeys([
    { key: 'ArrowDown', label: 'Down', run: () => setAt(a => Math.min((hits?.length ?? 1) - 1, a + 1)), typing: true },
    { key: 'ArrowUp', label: 'Up', run: () => setAt(a => Math.max(0, a - 1)), typing: true },
    { key: 'Enter', label: 'Open', run: () => { if (found.current === q) open(hits?.[at]); else hurry.current = true; }, typing: true, bar: true },
    { key: 'Escape', label: 'Close', run: close, typing: true, bar: true },
    { key: 'ctrl+k', label: 'Close', run: close, typing: true },
  ], { modal: true, title: 'Find' });
  useLayoutEffect(() => { input.current!.focus(); }, []);
  useEffect(() => {
    const n = ++turn.current;
    if (q.trim().length < 2) { setHits(null); found.current = q; return; }
    const t = setTimeout(async () => {
      const r = await get(`/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
      if (n !== turn.current || !r) return;
      const out: Hit[] = [
        ...r.claims.map((c: any) => ({ key: c.id, group: 'Claims', to: `/claims/${c.id}`, main: <><Marked text={c.id} q={q} /> {c.customer}</>, sub: `${LOSS_SHORT[c.loss]}, ${sayDate(c.lossDate, today.value)}${c.adjusterId ? `, with ${nameOf(c.adjusterId)}` : ''}`, side: <StatusMark s={c.status} /> })),
        ...r.policies.map((p: any) => ({ key: p.id, group: 'Policies', to: `/customers/${p.customerId}?policy=${p.id}`, icon: productIcon(p.product), main: <><Marked text={p.id} q={q} /> {p.customer}</>, sub: p.insured, side: <span class={policyState(p, today.value) === 'active' ? 'ok-text' : 'dim'}>{sayPolicy(p, today.value)}</span> })),
        ...r.customers.map((c: any) => ({ key: c.id, group: 'Customers', to: `/customers/${c.id}`, icon: 'person', main: <><Marked text={c.name} q={q} /></>, sub: `${c.address}, ${c.town}. ${c.phone}. Born ${c.born}${c.also.length ? `. Also ${c.also.join(', ')}` : ''}`, side: <span class="dim">{c.has.map((p: string) => <><Icon name={productIcon(p)} size={14} /> </>)}{c.policies} {c.policies === 1 ? 'policy' : 'policies'}{c.open ? `, ${c.open} open ${c.open === 1 ? 'claim' : 'claims'}` : ''}</span> })),
        ...r.payments.map((p: any) => ({ key: p.id, group: 'Payments', to: `/payments/${p.id}`, main: <><Marked text={p.payee} q={q} /></>, sub: `${p.id} on ${p.claimId}, ${sayDate(p.date, today.value)}`, side: usd(p.amountCents) })),
      ];
      if (r.more.customers) out.push({ key: 'all', group: 'Customers', to: `/customers?like=${encodeURIComponent(q)}`, icon: 'search', main: <>All {r.customers.length + r.more.customers} customers like “{q}”</>, sub: 'Or add a first name, a street, a town, or the year they were born', side: '' });
      // whatever kind of thing was typed comes first
      if (!/\d/.test(q)) out.sort((a, b) => (a.group === 'Customers' ? 0 : 1) - (b.group === 'Customers' ? 0 : 1));
      found.current = q;
      if (hurry.current && out.length) { open(out[0]); return; }
      setHits(out); setAt(0);
    }, 60);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { list.current?.querySelector('.hit.on')?.scrollIntoView({ block: 'nearest' }); }, [at, hits]);
  let group = '';
  return <div class="veil veil-top" onPointerDown={e => { if (e.target === e.currentTarget) close(); }}><div class="search" role="dialog" aria-label="Find">
    <div class="search-box"><Icon name="search" size={18} /><input ref={input} value={q} onInput={e => { hurry.current = false; setQ(e.currentTarget.value); }} placeholder="Half a name, a name and “boat”, the last four of a policy, a claim, a phone, a street" aria-label="Find" spellcheck={false} autocomplete="off" /><kbd>Esc</kbd></div>
    <div class="hits" ref={list}>{hits?.map((h, i) => { const head = h.group !== group ? (group = h.group) : null; return <>{head && <h3>{head}</h3>}
      <button type="button" class={cx('hit', i === at && 'on')} onPointerMove={() => setAt(i)} onClick={() => open(h)}>{h.icon ? <Icon name={h.icon} /> : <span class="hit-dot" />}<span class="hit-main"><b>{h.main}</b><small>{h.sub}</small></span><span class="hit-side">{h.side}</span></button></>; })}
      {hits && !hits.length && <p class="empty">Nothing like “{q}”. Try fewer letters, or the number on the card{me.value?.role === 'intake' ? '' : ', or a payee'}.</p>}
      {!hits && <p class="empty">Accents, capitals and dashes do not matter. One wrong letter is forgiven.</p>}</div>
  </div></div>;
}
