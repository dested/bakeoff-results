import { useEffect, useMemo, useState } from 'react';
import type { Finding, HistoryRow } from '../shared/model.ts';
import { day, fold, plural, time } from '../shared/format.ts';
import { get, post } from './api.ts';
import { hide, release, show } from './actions.tsx';
import { ChangeText, Settle } from './claim.tsx';
import { useKeys } from './keys.ts';
import { QUESTION } from './morning.tsx';
import { go, useRoute } from './router.ts';
import { loadFindings, nameOf, store, useStore, useTable } from './store.ts';
import { Button, Dialog, Icon, toast, useBusy } from './ui.tsx';

export function HistoryPage() {
  const s = useStore(); const [d, setD] = useState<{ rows: HistoryRow[]; chain: { ok: boolean; lines: number; brokenAt: number | null } } | null>(null); const [q, setQ] = useState('');
  useEffect(() => { void get<any>('/api/history').then(setD).catch(() => {}); }, [s.news.length, s.claims.rev]);
  const rows = useMemo(() => { const w = fold(q).split(' ').filter(Boolean); return (d?.rows ?? []).filter((h) => { const t = fold(`${h.claimId} ${h.claimId?.replace('-', '')} ${h.claimId ? store.claims.byId.get(h.claimId)?.customer ?? '' : ''} ${h.about} ${nameOf(h.userId)} ${h.field} ${h.detail} ${h.field === 'note' || h.field === 'file' ? h.to : ''}`); return w.every((x) => t.includes(x)); }); }, [d, q]);
  return <section className="page"><header className="list-head"><h1>History</h1><div className="narrow"><Icon n="filter" /><input value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 264 }} placeholder="A claim, a person, a payment" aria-label="Narrow the history" /></div><div className="grow" />{d && <span className={`seal ${d.chain.ok ? '' : 'broken'}`}><Icon n={d.chain.ok ? 'lock' : 'alert'} />{d.chain.ok ? `${plural(d.chain.lines, 'line')}${s.me!.role === 'SUPERVISOR' ? ' in all offices' : ''}, unbroken` : `Broken at line ${d.chain.brokenAt}`}</span>}</header>
    <div className="scroll"><table className="mini rowy hist" hidden={!rows.length}><thead><tr><th className="num">Line</th><th>When</th><th>Claim</th><th>Who</th><th>What</th></tr></thead><tbody>{rows.map((h) => <tr key={h.n} onClick={() => h.claimId && go(`/claims/${h.claimId}`)}><td className="num dim">{h.n}</td><td>{day(h.at, s.today)} {time(h.at)}</td><td><b className="id">{h.claimId ?? h.about}</b></td><td>{nameOf(h.userId)}</td><td className="wrap"><ChangeText h={h} /></td></tr>)}</tbody></table>{d && !rows.length && <div className="empty"><p><b>{d.rows.length ? 'Nothing fits.' : d.chain.lines ? `Nothing has been changed in ${s.me!.team} yet.` : 'Nothing has been changed yet.'}</b></p><p>{d.rows.length ? '' : 'The old program kept no history. From the first change in this portal, every one is written here: who, when, from what, to what.'}</p></div>}</div></section>;
}

function AllRight({ fs }: { fs: Finding[] }) {
  const [busy, run] = useBusy();
  return <Dialog title={`${fs.length} customers, joined rightly?`} wide onClose={hide} foot={<><Button kind="main" disabled={busy} onClick={() => run(async () => { for (const f of fs) await post(`/api/findings/${f.id}/settle`, { text: 'Looked at, the same person' }); hide(); await loadFindings(); toast('Settled, with your name.'); })}>All the same person</Button><Button onClick={hide}>Not yet</Button></>}><ul className="plain">{fs.map((f) => <li key={f.id}>{f.text}</li>)}</ul></Dialog>;
}

export function QuestionsPage() {
  const s = useStore(); const route = useRoute(); const kind = route.searchParams.get('kind'); const pay = route.searchParams.get('payment'); const [all, setAll] = useState(false); useTable(store.claims);
  useEffect(() => { void loadFindings().catch(() => {}); }, []);
  const fs = (s.findings ?? []).filter((f) => (all || f.open) && (!kind || f.kind === kind) && (!pay || f.paymentId === pay)); const groups = Object.keys(QUESTION).map((k) => [k, fs.filter((f) => f.kind === k)] as const).filter(([, l]) => l.length); const me = s.me!; const left = (s.findings ?? []).filter((f) => f.kind === 'leftover' && f.open).map((f) => store.claims.byId.get(f.claimId!)!).filter(Boolean);
  const flat = groups.flatMap(([, l]) => l); const [at, setAt] = useState(0); const cur = Math.min(at, flat.length - 1);
  useKeys({ ArrowDown: () => setAt(Math.min(flat.length - 1, cur + 1)), ArrowUp: () => setAt(Math.max(0, cur - 1)), Enter: () => { const f = flat[cur]; if (f) go(f.claimId ? `/claims/${f.claimId}` : f.customerId ? `/customers/${f.customerId}` : '/questions'); }, a: () => { const f = flat[cur]; if (f?.open && me.role === 'SUPERVISOR') { const c = f.kind === 'leftover' && f.claimId ? store.claims.byId.get(f.claimId) : null; if (c) void release([c]); else show(<Settle f={f} done={() => {}} />); } }, Escape: () => { if (kind || pay) go('/questions'); else return false; } });
  useEffect(() => { document.querySelector('.question.at')?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  return <section className="page"><header className="list-head"><h1>Questions about the old data</h1>{(kind || pay) && <span className="chip on"><span>{kind ? QUESTION[kind] : pay}</span><button className="x" onClick={() => go('/questions')} aria-label="Show all kinds"><Icon n="x" size={11} /></button></span>}<div className="grow" /><label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Settled ones too</label></header>
    <div className="scroll questions"><p className="lead">The old program let these through. The portal kept every figure as it was, marked it, and leaves the decision to somebody who can look at the paper. Settling one writes a name and a reason into the history.</p>
      {groups.map(([k, l]) => <section key={k}><h2>{QUESTION[k]} <small>{l.length}</small>{k === 'leftover' && me.role === 'SUPERVISOR' && left.length > 0 && <Button icon="undo" onClick={() => void release(left)}>Release all {left.length}</Button>}{k === 'customer' && me.role === 'SUPERVISOR' && l.some((f) => f.open) && <Button icon="check" onClick={() => show(<AllRight fs={l.filter((f) => f.open)} />)}>They are right, all {l.filter((f) => f.open).length}</Button>}</h2>{l.map((f) => { const i = flat.indexOf(f); return <div key={f.id} className={`question ${i === cur ? 'at' : ''} ${f.open ? '' : 'settled'}`} onMouseMove={() => i !== cur && setAt(i)}><button className="as-link" onClick={() => go(f.claimId ? `/claims/${f.claimId}` : f.customerId ? `/customers/${f.customerId}` : '/payments?q=' + f.paymentId)}><b className="id">{f.claimId ?? f.customerId ?? f.paymentId}</b></button><p>{f.text} <span className="dim">{f.open ? f.action : `${nameOf(f.settledBy)}, ${day(f.settledAt)}: ${f.settledText}`}</span></p><small className="dim">{f.office}</small>{f.open && me.role === 'SUPERVISOR' && <Button kind="quiet" k={i === cur ? 'A' : undefined} onClick={() => { const c = f.kind === 'leftover' && f.claimId ? store.claims.byId.get(f.claimId) : null; if (c) void release([c]); else show(<Settle f={f} done={() => {}} />); }}>{f.kind === 'leftover' ? 'Release' : 'Settle'}</Button>}</div>; })}</section>)}
      {s.findings && !groups.length && <div className="empty"><p><b>All settled.</b></p></div>}</div></section>;
}
