import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClaimRow, CustomerRow, PaymentRow, PolicyRow } from '../shared/model.ts';
import { day, plural, usd } from '../shared/format.ts';
import { get } from './api.ts';
import { hide } from './actions.tsx';
import { lossShort } from './defs.tsx';
import { useKeys } from './keys.ts';
import { go } from './router.ts';
import { store, useTable } from './store.ts';
import { Icon, Kbd, ProductIcon, StatusTag } from './ui.tsx';

interface Hits { customers: (CustomerRow & { policyIds: string[] })[]; policies: PolicyRow[]; claims: ClaimRow[]; payments: PaymentRow[]; guessed: boolean; more: number; morePayments?: number }
interface Line { key: string; to: string; kind: 'customer' | 'policy' | 'claim' | 'payment' | 'sub'; node: React.ReactNode }

/** One box that finds customers, cards, claims and payments. On intake's desk the policies are listed under each name, ready to take a claim on. */
export function Finder({ onDone, intake, autoFocus }: { onDone?: () => void; intake?: boolean; autoFocus?: boolean }) {
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Hits | null>(null); const [at, setAt] = useState(0); const n = useRef(0); const box = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null);
  const policies = useTable(store.policies);
  useEffect(() => { if (!q.trim()) { setHits(null); return; } const me = ++n.current; const t = setTimeout(() => get<Hits>(`/api/search?q=${encodeURIComponent(q)}`).then((h) => { if (me === n.current) { setHits(h); setAt(0); } }, () => {}), 60); return () => clearTimeout(t); }, [q]);
  const digits = q.replace(/\D/g, ''); const lines = useMemo((): Line[] => {
    if (!hits) return []; const out: Line[] = []; const mark = (id: string) => digits.length >= 3 && id.endsWith(digits) ? <>{id.slice(0, -digits.length)}<mark>{digits}</mark></> : <>{id.slice(0, -4)}<em>{id.slice(-4)}</em></>;
    const polLine = (p: PolicyRow, sub: boolean) => <><span className="id">{mark(p.id)}</span><span className="with-icon"><ProductIcon p={p.product} />{p.insured}</span>{!sub && <b>{p.customer}</b>}<small className={p.active ? 'dim' : 'hot'}>{p.active ? (intake ? 'New claim' : p.town) : `ended ${day(p.end)}`}</small></>;
    for (const c of hits.claims) out.push({ key: c.id, to: `/claims/${c.id}`, kind: 'claim', node: <><b className="id">{c.id}</b><span>{c.customer}{c.otherName && <small className="dim"> harmed {c.otherName}</small>}</span><span className="dim">{lossShort(c.loss)}, {day(c.lossDate)}</span><StatusTag s={c.status} /></> });
    for (const p of hits.payments) out.push({ key: p.id, to: p.claimMissing ? `/questions?payment=${p.id}` : `/claims/${p.claimId}`, kind: 'payment', node: <><b className="id">{p.id}</b><span>{p.payee}</span><span className="dim">{usd(p.amountCents)}, {day(p.date)}</span><span>{p.claimId}{p.claimMissing && ' (missing)'}</span></> });
    if (hits.morePayments) out.push({ key: 'more', to: `/payments?q=${encodeURIComponent(q.trim())}&sort=-date`, kind: 'payment', node: <><b /><span>All {hits.payments.length + hits.morePayments} payments to “{q.trim()}”</span><span /><span /></> });
    for (const p of hits.policies) out.push({ key: p.id, to: intake ? `/new?policy=${p.id}` : `/customers/${p.customerId}?policy=${p.id}`, kind: 'policy', node: polLine(p, false) });
    for (const c of hits.customers) {
      out.push({ key: c.id, to: `/customers/${c.id}`, kind: 'customer', node: <><b>{c.name}</b><span className="dim">{c.address}, {c.town}</span><span className="dim">{c.phone}</span>{c.openClaims > 0 ? <small className="tag">{plural(c.openClaims, 'open claim')}</small> : <small className="dim">{plural(c.active, 'policy', 'policies')}</small>}</> });
      if (intake && policies) for (const id of c.policyIds.slice(0, 5)) { const p = store.policies.byId.get(id); if (p) out.push({ key: 's' + id, to: `/new?policy=${id}`, kind: 'sub', node: polLine(p, true) }); }
    }
    return out;
  }, [hits, policies, intake]);
  const first = intake ? Math.max(0, lines.findIndex((l) => l.kind === 'sub' || l.kind === 'policy' || l.kind === 'claim')) : 0; const cur = at === 0 ? first : Math.min(at, lines.length - 1);
  const take = (i: number) => { const l = lines[i]; if (l) { onDone?.(); go(l.to); } };
  useEffect(() => { box.current?.querySelector('[data-at=true]')?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  const key = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown' && !q && intake) { e.preventDefault(); input.current?.blur(); } else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(lines.length - 1, cur + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, cur - 1) || -0); if (cur <= 1) setAt(0); } else if (e.key === 'Enter') { e.preventDefault(); take(cur); } else if (e.key === 'Escape') { if (q) { e.preventDefault(); e.stopPropagation(); setQ(''); } else if (onDone) { e.preventDefault(); e.stopPropagation(); onDone(); } else input.current?.blur(); } };
  return <div className={`finder ${intake ? 'big' : ''}`}>
    <div className="finder-box"><Icon n="search" size={intake ? 20 : 16} /><input ref={input} id={intake ? 'who-calls' : undefined} autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder={intake ? 'Half a name, the last four digits of the policy, a phone number, a street' : 'Name, last four digits, phone, street, claim number'} aria-label="Find a customer, policy or claim" spellCheck={false} autoComplete="off" />{q && <button className="x" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear"><Icon n="x" size={13} /></button>}</div>
    {q.trim() && hits && <div ref={box} className="finds" role="listbox">{hits.guessed && <p className="dim guessed">Nobody is spelled like that. These come close:</p>}{lines.map((l, i) => <div key={l.key} role="option" aria-selected={i === cur} data-at={i === cur} className={`find f-${l.kind} ${i === cur ? 'at' : ''}`} onMouseMove={() => i !== cur && setAt(i)} onMouseDown={(e) => { e.preventDefault(); take(i); }}>{l.node}</div>)}{hits.more > 0 && <p className="dim guessed">And {hits.more} more. Type a first name, a street or the last four digits as well.</p>}{lines.length === 0 && <p className="dim pad">Nothing found for “{q}”. Try fewer letters, or the last four digits of the policy.</p>}</div>}
  </div>;
}
export function FinderOverlay() {
  useKeys({ Escape: hide }, { only: true, typing: true });
  return <div className="veil top" onMouseDown={(e) => { if (e.target === e.currentTarget) hide(); }}><div className="picker finder-over"><Finder autoFocus onDone={hide} /><div className="picker-foot"><Kbd k="↑ ↓" /> choose <Kbd k="Enter" /> open <Kbd k="Esc" /> leave</div></div></div>;
}
