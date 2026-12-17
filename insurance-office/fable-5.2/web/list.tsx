import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ClaimRow, PaymentRow } from '../shared/model.ts';
import { plural, usd } from '../shared/format.ts';
import { maySign } from '../shared/rules.ts';
import { del, post } from './api.ts';
import { assign, closeMany, diary, hide, openAgain, release, show, signMany, writeNote } from './actions.tsx';
import { DEFS, earnName, filterRows, has, readQuery, setEarn, sortRows, sumUp, writeQuery } from './defs.tsx';
import type { Col, ListDef, Query } from './defs.tsx';
import { useKeys } from './keys.ts';
import { go, useRoute } from './router.ts';
import { changed, store, useStore, useTable } from './store.ts';
import type { View } from './store.ts';
import { Button, complain, Dialog, Field, Icon, Kbd, Picker, toast } from './ui.tsx';
import type { Pick } from './ui.tsx';

const H = 30;
/** Where the last list stood, so that a claim can step to its neighbours and Escape comes back to the same row. */
export const trail = { ids: [] as string[], url: '/claims', at: '' , title: 'Claims' };

const Row = memo(function Row({ r, def, cols, top, on, at, pick, open, over }: { r: any; def: ListDef<any>; cols: Col<any>[]; top: number; on: boolean; at: boolean; pick: (id: string, e: React.MouseEvent) => void; open: (id: string) => void; over: (id: string) => void }) {
  return <div id={`row-${r.id}`} role="row" aria-selected={on} className={`row ${on ? 'on' : ''} ${at ? 'at' : ''}`} style={{ transform: `translateY(${top}px)` }} onMouseDown={(e) => { if (e.shiftKey) e.preventDefault(); }} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) pick(r.id, e); else { over(r.id); open(r.id); } }} data-def={def.id}>
    <div className="cell tick" role="gridcell" onClick={(e) => { e.stopPropagation(); pick(r.id, e); }}><span className={`box ${on ? 'on' : ''}`}>{on && <Icon n="check" size={11} />}</span></div>
    {cols.map((c) => <div key={c.id} role="gridcell" className={`cell c-${c.id} ${c.num ? 'num' : ''}`} title={c.grow || c.id === 'covers' || c.id === 'flags' ? c.text(r) : undefined}>{c.show ? c.show(r) : c.text(r)}</div>)}
  </div>;
});

export function ListPage({ name }: { name: keyof typeof DEFS }) {
  const s = useStore(); const me = s.me!; const def = DEFS[name] as unknown as ListDef<any>; const route = useRoute();
  const bare = [...route.searchParams.keys()].length === 0;
  useEffect(() => { if (bare) go(`/${name}?${def.start(me)}`, true); }, [bare, name]);
  const q = useMemo(() => readQuery(bare ? new URLSearchParams(def.start(me)) : route.searchParams, def), [route.search, name, bare]);
  if (name === 'policies') setEarn(q.facets.earnedin?.length === 1 ? q.facets.earnedin[0] : s.today.slice(0, 4));
  const rows = useTable(def.table);
  const set = useCallback((n: Partial<Query>) => go(`/${name}?${writeQuery({ ...q, ...n }, def) || 'sort='}`, true), [q, name]);
  const facets = def.facets.filter((f) => !f.not?.includes(me.role));
  const allCols = def.cols.filter((c) => !c.not?.includes(me.role));
  const colIds = q.cols ?? (name === 'policies' && q.facets.earnedin ? [...def.startCols(me).filter((c) => !['claims', 'deductible', 'limit'].includes(c)), 'earned'] : def.startCols(me));
  const cols = useMemo(() => colIds.map((id) => allCols.find((c) => c.id === id)).filter((c): c is Col<any> => !!c), [colIds.join(), name, me.id]);

  const found = useMemo(() => (rows ? sortRows(def, filterRows(def, rows as any[], q), q.sort) : []), [rows, q, earnName, q.q ? s.payments.rev : 0]);
  const [sel, setSel] = useState<Set<string>>(new Set()); const [at, setAt] = useState<string>(() => (trail.url.startsWith(`/${name}`) ? trail.at : '')); const anchor = useRef<string>(''); const stretch = useRef<Set<string> | null>(null); // the ticks from before a Shift stretch began
  useEffect(() => { setSel(new Set()); }, [name]);
  const index = useMemo(() => new Map(found.map((r, i) => [r.id, i])), [found]);
  const cur = Math.max(0, index.get(at) ?? 0);
  const chosen = useMemo(() => found.filter((r) => sel.has(r.id)), [found, sel]);
  useEffect(() => { trail.ids = found.map((r) => r.id); trail.url = `${route.pathname}${route.search}`; trail.title = def.title; }, [found, route.search]);

  // ---- the window on the rows
  const box = useRef<HTMLDivElement>(null); const [top, setTop] = useState(0); const [tall, setTall] = useState(800); const [wide, setWide] = useState(1e4); const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { const b = box.current!; const ro = new ResizeObserver(() => { setTall(b.clientHeight); setWide(b.clientWidth); }); ro.observe(b); return () => ro.disconnect(); }, []);
  const bring = (i: number) => { const b = box.current; if (!b) return; const y = i * H; const view = b.clientHeight - H; if (y < b.scrollTop) b.scrollTop = y; else if (y + H > b.scrollTop + view) b.scrollTop = y + H - view; };
  useLayoutEffect(() => { if (rows && index.has(at)) bring(index.get(at)!); }, [!!rows, name]);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [name]);
  useLayoutEffect(() => { if (rows && !index.has(at) && box.current) box.current.scrollTop = 0; }, [route.search]);
  const move = (to: number, extend = false) => {
    if (!found.length) return; const i = Math.max(0, Math.min(found.length - 1, to)); const id = found[i].id;
    if (extend) { if (!stretch.current) { stretch.current = new Set(sel); anchor.current = found[cur].id; } const a = index.get(anchor.current) ?? cur; const [x, y] = a < i ? [a, i] : [i, a]; setSel(new Set([...stretch.current, ...found.slice(x, y + 1).map((r) => r.id)])); } else { anchor.current = id; stretch.current = null; }
    setAt(id); trail.at = id; bring(i); if (document.activeElement !== input.current) box.current?.focus({ preventScroll: true });
  };
  const open = useCallback((id: string) => { trail.at = id; const r = def.table.byId.get(id); if (r) go(def.open(r)); }, [name]);
  const over = useCallback((id: string) => { setAt(id); trail.at = id; }, []);
  const ref = useRef({ found, index, sel }); ref.current = { found, index, sel };
  const pick = useCallback((id: string, e: React.MouseEvent) => {
    const { found, index, sel } = ref.current; setAt(id); trail.at = id;
    if (e.shiftKey && anchor.current && index.has(anchor.current)) { const a = index.get(anchor.current)!; const b = index.get(id)!; const n = new Set(sel); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) n.add(found[i].id); setSel(n); }
    else { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); anchor.current = id; }
    box.current?.focus({ preventScroll: true });
  }, []);

  // ---- menus
  const pickFacet = (only?: string, rect?: DOMRect) => show(<FacetPicker def={def} only={only} rect={rect} name={name} />);
  const pickSort = () => show(<Picker title="Sort by" onClose={hide} onPick={(id) => set({ sort: id })} items={[...(name === 'claims' ? [{ id: '-heat', label: 'Most urgent first', on: q.sort === '-heat', hint: 'as in the morning' }] : []), ...cols.filter((c) => c.id !== 'heat').flatMap((c): Pick[] => {
    const dated = /^(date|reported|lossdate|closed|last|start|end|since)$/.test(c.id); const [up, down] = dated ? ['oldest first', 'newest first'] : c.num ? ['smallest first', 'largest first'] : ['A to Z', 'Z to A'];
    const a: Pick = { id: c.id, label: c.label, text: `${c.label} ${up}`, hint: up, on: q.sort === c.id }; const z: Pick = { id: '-' + c.id, label: c.label, text: `${c.label} ${down}`, hint: down, on: q.sort === '-' + c.id }; return dated || c.num ? [z, a] : [a, z];
  })]} />);
  const pickCols = (rect?: DOMRect) => show(<ColPicker def={def} name={name} cols={allCols} start={colIds} rect={rect} />);
  const keep = () => show(<KeepDialog def={def} query={writeQuery(q, def)} />);
  const target = () => (chosen.length ? chosen : found[cur] ? [found[cur]] : []);
  const acts = actionsFor(name, me, target, chosen.length); const presets = [...def.presets(me), ...s.views.filter((v) => v.list === name)];
  const bulkMenu = () => { const t = target(); if (!t.length) return; show(<Picker title={t.length === 1 ? `Do to ${t[0].id}` : `Do to ${plural(t.length, def.one, def.many)}`} onClose={hide} items={acts.map((a) => ({ id: a.k, label: a.label, hint: <Kbd k={a.k.toUpperCase()} />, off: a.off() ?? undefined, icon: a.icon }))} onPick={(k) => { hide(); setTimeout(() => acts.find((a) => a.k === k)!.run(), 0); }} />); };
  const out = (rs: any[]) => { exportCsv(def, cols, rs); toast(`${plural(rs.length, def.one, def.many)} in ${fileName(def)}, the same rows and columns as on the screen.`); };

  useKeys({
    ArrowDown: () => move(cur + (index.has(at) ? 1 : 0)), ArrowUp: () => move(cur - 1), j: () => move(cur + (index.has(at) ? 1 : 0)), k: () => move(cur - 1), 'Shift+ArrowDown': () => move(cur + 1, true), 'Shift+ArrowUp': () => move(cur - 1, true), 'Shift+J': () => move(cur + 1, true), 'Shift+K': () => move(cur - 1, true),
    PageDown: () => move(cur + Math.floor(tall / H) - 2), PageUp: () => move(cur - Math.floor(tall / H) + 2), Home: () => move(0), End: () => move(found.length - 1),
    Enter: () => { if (found[cur]) open(found[cur].id); }, Space: () => { const r = found[cur]; if (!r) return; const n = new Set(sel); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setSel(n); anchor.current = r.id; move(cur + 1); }, x: () => { const r = found[cur]; if (!r) return; const n = new Set(sel); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setSel(n); },
    'Ctrl+a': () => setSel(new Set(found.map((r) => r.id))), Escape: () => { if (sel.size) setSel(new Set()); else if (q.q) set({ q: '' }); else return false; },
    f: () => pickFacet(), s: () => pickSort(), c: () => pickCols(), v: () => keep(), e: () => out(chosen.length ? chosen : found), b: () => bulkMenu(), i: () => input.current?.focus(),
    ...Object.fromEntries(presets.slice(0, 9).map((v, i) => [String(i + 1), () => go(`/${name}?${v.query}`)])),
    ...Object.fromEntries(acts.map((a) => [a.k, () => { if (!target().length) return; const why = a.off(); if (why) toast(why, 'bad'); else a.run(); }])),
  });
  const first = Math.max(0, Math.floor(top / H) - 6); const last = Math.min(found.length, Math.ceil((top + tall) / H) + 6);
  // On a narrow screen the columns give a little before anything has to be scrolled sideways.
  const full = 46 + cols.reduce((n, c) => n + c.w, 0); const give = full > wide; const w = (c: Col<any>) => (give ? Math.round(c.w * (c.grow ? 0.72 : c.money ? 0.9 : 0.93)) : c.w);
  const template = `34px ${cols.map((c) => (c.grow ? `minmax(${w(c)}px, ${c.w}fr)` : `${w(c)}px`)).join(' ')}`; const minW = 46 + cols.reduce((n, c) => n + w(c), 0);
  const measures = def.measures.filter((m) => !m.not?.includes(me.role)); const counted = chosen.length ? chosen : found;
  const active = facets.filter((f) => q.facets[f.id]?.length);
  const sortId = q.sort.replace(/^-/, '');

  return <section className="page list-page">
    <header className="list-head">
      <h1>{def.title}</h1>
      <div className="narrow"><Icon n="filter" /><input ref={input} value={q.q} onChange={(e) => set({ q: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); box.current?.focus(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (q.q) set({ q: '' }); box.current?.focus(); } }} placeholder={`Narrow ${found.length === rows?.length ? 'these' : 'the'} ${def.many}`} aria-label="Narrow this list" spellCheck={false} /><Kbd k="I" /></div>
      <div className="chips">
        {q.only && <span className="chip on"><span>{q.as ? <><small>{q.only.length}</small> {q.as}</> : <>These {q.only.length} {q.only.length === 1 ? def.one : def.many}</>}</span><button className="x" aria-label="Show the others too" onClick={() => set({ only: null, as: '' })}><Icon n="x" size={11} /></button></span>}
        {active.map((f) => <span key={f.id} className="chip on"><button onClick={(e) => pickFacet(f.id, e.currentTarget.getBoundingClientRect())}><small>{f.label}</small> {q.facets[f.id].length > 2 && f.id !== 'status' ? `${q.facets[f.id].length} chosen` : q.facets[f.id].length === 3 && f.id === 'status' && !q.facets.status.includes('closed') ? 'Not closed' : q.facets[f.id].map(f.name).join(' or ')}</button><button className="x" aria-label={`Drop ${f.label}`} onClick={() => set({ facets: { ...q.facets, [f.id]: [] } })}><Icon n="x" size={11} /></button></span>)}
        <button className="chip" onClick={(e) => pickFacet(undefined, e.currentTarget.getBoundingClientRect())}><Icon n="plus" size={12} /> Filter <Kbd k="F" /></button>
      </div>
      <div className="grow" />
      <Button kind="quiet" icon="save" k="V" onClick={keep}>Keep</Button><Button kind="quiet" icon="columns" k="C" onClick={(e) => pickCols(e.currentTarget.getBoundingClientRect())}>Columns</Button><Button kind="quiet" icon="out" k="E" onClick={() => out(found)}>Export</Button>
    </header>
    <div className="list-sums" aria-live="polite">{rows ? <><b>{chosen.length ? `${chosen.length} of ${plural(found.length, def.one, def.many)} ticked` : plural(found.length, def.one, def.many)}</b>{measures.filter((m) => (!m.col || cols.some((c) => c.id === m.col)) && (!m.hush || sumUp(counted, m.of) !== 0)).map((m) => <span key={m.label}>{m.money ? usd(sumUp(counted, m.of)) : sumUp(counted, m.of)} {m.label === 'earned' ? `earned ${earnName === 'all' ? 'since 2021' : `in ${earnName}`}` : m.label}</span>)}{q.sort === '-heat' && !cols.some((c) => c.id === 'heat') && <button className="as-link sorted-by" onClick={pickSort}>most urgent first</button>}</> : 'Fetching…'}</div>
    <div ref={box} className="grid" role="grid" tabIndex={0} aria-rowcount={found.length} aria-activedescendant={found[cur] ? `row-${found[cur].id}` : undefined} aria-label={def.title} onScroll={(e) => setTop(e.currentTarget.scrollTop)} style={{ '--cols': template, '--min': `${minW}px` } as any}>
      <div className="row head" role="row">
        <div className="cell tick" onClick={() => setSel(sel.size ? new Set() : new Set(found.map((r) => r.id)))} title="Tick them all (Ctrl A)"><span className={`box ${sel.size && sel.size >= found.length ? 'on' : sel.size ? 'some' : ''}`}>{sel.size >= found.length && sel.size > 0 && <Icon n="check" size={11} />}</span></div>
        {cols.map((c) => <button key={c.id} role="columnheader" aria-sort={sortId === c.id ? (q.sort.startsWith('-') ? 'descending' : 'ascending') : undefined} className={`cell ${c.num ? 'num' : ''} ${sortId === c.id ? 'sorted' : ''}`} onClick={() => set({ sort: q.sort === c.id ? '-' + c.id : q.sort === '-' + c.id ? c.id : c.num ? '-' + c.id : c.id })}>{c.label}{sortId === c.id && <Icon n={q.sort.startsWith('-') ? 'down' : 'up'} size={10} />}</button>)}
      </div>
      <div className="rows" style={{ height: found.length * H }}>
        {found.slice(first, last).map((r, i) => <Row key={r.id} r={r} def={def} cols={cols} top={(first + i) * H} on={sel.has(r.id)} at={r.id === (found[cur]?.id)} pick={pick} open={open} over={over} />)}
      </div>
      {rows && !found.length && <div className="empty"><p><b>No {def.many} here.</b></p><p>{active.length || q.q || q.only ? 'Nothing fits all of these at once.' : 'The list is empty.'}</p>{(active.length > 0 || q.q || q.only) && <Button onClick={() => set({ facets: {}, q: '', only: null, as: '' })}>Drop the filter</Button>}</div>}
    </div>
    {chosen.length > 0 && <div className="bulkbar"><b>{chosen.length} ticked</b>{acts.map((a) => <Button key={a.k} icon={a.icon} k={a.k.toUpperCase()} disabled={!!a.off()} title={a.off() ?? undefined} onClick={a.run}>{a.label}</Button>)}<Button icon="out" k="E" onClick={() => out(chosen)}>Export these</Button><div className="grow" /><Button kind="quiet" k="Esc" onClick={() => setSel(new Set())}>Let go</Button></div>}
  </section>;
}

interface Act { k: string; label: string; icon: string; off: () => string | null; run: () => void }
function actionsFor(name: string, me: NonNullable<typeof store.me>, target: () => any[], many: number): Act[] {
  if (me.role === 'AUDITOR') return [];
  if (name === 'claims') {
    const t = () => target() as ClaimRow[]; const mine = (r: ClaimRow) => (me.role === 'ADJUSTER' ? r.adjusterId === me.id : me.role === 'SUPERVISOR' ? r.office === me.team : false);
    const own = () => (t().every(mine) ? null : me.role === 'ADJUSTER' ? 'Some of these are somebody else’s claims.' : `Some of these aren't ${me.team}'s.`);
    const list: Act[] = [];
    if (me.role === 'SUPERVISOR') list.push({ k: 'h', label: 'Hand to', icon: 'swap', off: () => own() ?? (t().some((r) => r.status === 'closed') ? 'Closed claims stay where they are.' : null), run: () => assign(t()) });
    if (me.role === 'INTAKE') list.push({ k: 'h', label: 'Hand to', icon: 'swap', off: () => (t().every((r) => r.status === 'new') ? (new Set(t().map((r) => r.office)).size > 1 ? 'These belong to different offices.' : null) : 'Somebody has already started on it.'), run: () => assign(t()) });
    list.push({ k: 'n', label: 'Note', icon: 'pen', off: () => null, run: () => writeNote(t()) });
    if (me.role !== 'INTAKE') {
      list.push({ k: 'd', label: 'Diary', icon: 'diary', off: () => own() ?? (t().some((r) => r.status === 'closed') ? 'Closed claims need no diary.' : null), run: () => diary(t()) });
      list.push({ k: 'z', label: 'Close', icon: 'check', off: () => own() ?? (t().every((r) => r.status === 'closed') ? 'Already closed.' : null), run: () => closeMany(t().filter((r) => r.status !== 'closed')) });
      if (t().some((r) => r.status === 'closed')) list.push({ k: 'o', label: 'Open again', icon: 'undo', off: () => own() ?? (t().every((r) => r.status === 'closed') ? null : 'Some of these are open.'), run: () => void openAgain(t()) });
      if (many && t().some((r) => r.flags.includes('leftover'))) list.push({ k: 'r', label: 'Release money', icon: 'undo', off: () => own() ?? (t().every((r) => r.flags.includes('leftover')) ? null : 'Only closed claims with money left are released.'), run: () => void release(t()) });
    }
    return list;
  }
  if (name === 'payments' && me.role === 'SUPERVISOR') return [{ k: 'a', label: 'Sign', icon: 'pen', off: () => ((target() as PaymentRow[]).every((p) => p.status === 'waiting') ? ((target() as PaymentRow[]).every((p) => maySign(me, p, store.people.values())) ? null : 'Some of these are for somebody else to sign.') : 'Only waiting payments can be signed.'), run: () => signMany(target()) }];
  return [];
}

function FacetPicker({ def, only, rect, name }: { def: ListDef<any>; only?: string; rect?: DOMRect; name: string }) {
  const route = useRoute(); const q = readQuery(route.searchParams, def); const me = store.me!; const rows = def.table.rows ?? [];
  const items = useMemo(() => def.facets.filter((f) => (!only || f.id === only) && !f.not?.includes(me.role)).flatMap((f) => {
    const base = filterRows(def, rows as any[], q, f.id); const n = new Map<string, number>();
    for (const r of base) { const v = f.of(r); for (const x of typeof v === 'string' ? [v] : v) n.set(x, (n.get(x) ?? 0) + 1); }
    for (const v of q.facets[f.id] ?? []) if (!n.has(v)) n.set(v, 0);
    const vals = [...n.keys()].sort((a, b) => (f.order ? f.order.indexOf(a) - f.order.indexOf(b) : /^\d{4}/.test(a) ? b.localeCompare(a) : f.name(a).localeCompare(f.name(b))));
    return vals.map((v): Pick => ({ id: `${f.id}=${v}`, label: f.name(v), text: `${f.label} ${f.name(v)}`, group: f.label, on: q.facets[f.id]?.includes(v), hint: n.get(v) }));
  }), [route.search, rows, only]);
  void has;
  return <Picker title={only ? def.facets.find((f) => f.id === only)!.label : 'Filter by'} placeholder={only ? undefined : 'Type “overdue”, “storm”, a name, a town…'} multi anchor={rect} items={items} onClose={hide} onPick={(id) => { const i = id.indexOf('='); const f = id.slice(0, i); const v = id.slice(i + 1); const was = q.facets[f] ?? []; go(`/${name}?${writeQuery({ ...q, facets: { ...q.facets, [f]: was.includes(v) ? was.filter((x) => x !== v) : [...was, v] } }, def) || 'sort='}`, true); }} />;
}
function ColPicker({ def, name, cols, start, rect }: { def: ListDef<any>; name: string; cols: Col<any>[]; start: string[]; rect?: DOMRect }) {
  const route = useRoute(); const q = readQuery(route.searchParams, def); const on = q.cols ?? start;
  return <Picker title="Columns" multi anchor={rect} items={cols.map((c) => ({ id: c.id, label: c.label, on: on.includes(c.id) }))} onClose={hide} onPick={(id) => { const n = on.includes(id) ? on.filter((x) => x !== id) : def.cols.map((c) => c.id).filter((x) => on.includes(x) || x === id); if (n.length) go(`/${name}?${writeQuery({ ...q, cols: on.includes(id) ? n : [...on, id] }, def)}`, true); }} />;
}
function KeepDialog({ def, query }: { def: ListDef<any>; query: string }) {
  const [n, setN] = useState('');
  const save = async () => { if (!n.trim()) return; try { store.views = await post<View[]>('/api/views', { list: def.id, name: n, query }); hide(); changed(); toast(<>Kept as <b>{n}</b>. It is on the left, under {def.title}.</>); } catch (e) { complain(e); } };
  return <Dialog title="Keep this filter" onClose={hide} foot={<><Button kind="main" k="↵" disabled={!n.trim()} onClick={save}>Keep it</Button><Button onClick={hide}>Leave it</Button></>}><form onSubmit={(e) => { e.preventDefault(); void save(); }}><Field label="Name" hint="The filter, the order and the columns are kept. Only you see it."><input data-first value={n} onChange={(e) => setN(e.target.value)} maxLength={60} placeholder="Storm roofs over $10,000" /></Field></form></Dialog>;
}
export async function dropView(v: View) { try { store.views = await del<View[]>(`/api/views/${v.id}`); changed(); toast(`Dropped “${v.name}”.`, 'ok', { label: 'Undo', run: async () => { store.views = await post<View[]>('/api/views', { list: v.list, name: v.name, query: v.query }); changed(); } }); } catch (e) { complain(e); } }

const fileName = (def: ListDef<any>) => `${def.id}-${store.today}.csv`;
/** The rows, the order, the columns and the words that are on the screen. Nothing more, nothing less. */
export function csvOf(cols: Col<any>[], rows: any[]): string {
  const q = (t: string) => { let s = t.replace(/−/g, '-'); if (/^[=+@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\uFEFF' + [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(c.text(r))).join(','))].join('\r\n') + '\r\n';
}
function exportCsv(def: ListDef<any>, cols: Col<any>[], rows: any[]) {
  const url = URL.createObjectURL(new Blob([csvOf(cols, rows)], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a');
  a.href = url; a.download = fileName(def); a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
