import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useKeys, type Binding } from '../lib/keys.ts';
import { go, path, query, url } from '../lib/router.ts';
import { boot, lastSeen, say, sayError, type View } from '../lib/store.ts';
import { del, post } from '../lib/api.ts';
import { useMark } from '../lib/mark.ts';
import { usd } from '../../shared/money.ts';
import { Button, cx, Dialog, Field, Icon, Kbd, useFocus, useOutside } from './bits.tsx';

export interface Column<T> {
  id: string; label: string; /** smallest width in px */ width: number; grow?: number; align?: 'right';
  get: (r: T) => string | number | null; cell?: (r: T) => ComponentChildren;
  /** how the value reads in an export, when it is not simply get() */ text?: (r: T) => string;
  money?: boolean; sum?: boolean; /** what to say under the column instead of a sum */ foot?: (rows: T[]) => string; /** when adding up every row would say something that is not so */ total?: (rows: T[]) => { cents: number; say?: string }; /** sorts largest first when first clicked */ desc?: boolean;
}
export interface Facet<T> {
  id: string; label: string; get: (r: T) => string | string[] | null; say?: (v: string) => string;
  order?: string[]; /** shown as a button; the others are found with F */ main?: boolean;
}
export interface Preset { name: string; query: string }
export interface ListDef<T> {
  id: string; noun: [string, string]; rows: T[]; idOf: (r: T) => string; columns: Column<T>[]; facets: Facet<T>[]; text: (r: T) => string;
  presets: Preset[]; start: string; open: (r: T, ids: string[], label: string) => void; tone?: (r: T) => string | false;
  many?: (picked: T[], clear: () => void, keep: (ids: string[]) => void) => { keys: Binding[]; bar: ComponentChildren };
  empty?: ComponentChildren; head?: ComponentChildren;
}
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').toLowerCase();
const texts = new WeakMap<object, string>();
const textOf = <T extends object>(r: T, f: (r: T) => string) => { let t = texts.get(r); if (t === undefined) texts.set(r, (t = fold(f(r)))); return t; };

const has = (v: string | string[] | null, want: Set<string>) => Array.isArray(v) ? v.some(x => want.has(x)) : want.has(v ?? '-');
export const readQuery = (q: URLSearchParams | string) => {
  const p = typeof q === 'string' ? new URLSearchParams(q) : q, facets: Record<string, string[]> = {};
  for (const [k, v] of p) if (!['q', 'sort'].includes(k) && v) facets[k] = v.split(',');
  return { q: p.get('q') ?? '', sort: p.get('sort') ?? '', facets };
};
export const writeQuery = (a: { q: string; sort: string; facets: Record<string, string[]> }) => {
  const p: string[] = [];
  if (a.q) p.push(`q=${encodeURIComponent(a.q)}`);
  for (const k in a.facets) if (a.facets[k].length) p.push(`${k}=${a.facets[k].map(encodeURIComponent).join(',')}`);
  if (a.sort) p.push(`sort=${a.sort}`);
  return p.join('&');
};
/** The one filter in the portal. The lists use it, and so does every number, which is why a number and the rows behind it agree. */
export function select<T extends object>(rows: T[], facets: Facet<T>[], text: (r: T) => string, state: ReturnType<typeof readQuery>, skip?: string): T[] {
  const tests = Object.entries(state.facets).filter(([k]) => k !== skip).map(([k, v]) => ({ f: facets.find(f => f.id === k), want: new Set(v) })).filter(t => t.f);
  const words = fold(state.q).split(/\s+/).filter(Boolean);
  return rows.filter(r => tests.every(t => has(t.f!.get(r), t.want)) && (!words.length || words.every(w => textOf(r, text).includes(w))));
}

// One collator for everything: making a new one for each comparison is what makes sorting names slow.
const byName = new Intl.Collator('en', { sensitivity: 'base' });
const ROW = 30;
export function List<T extends object>({ def }: { def: ListDef<T> }) {
  const raw = query.value.toString() || def.start;
  const state = useMemo(() => readQuery(raw), [raw]);
  const set = (next: Partial<typeof state>) => go(`${path.value}?${writeQuery({ ...state, ...next }) || 'q='}`, { replace: true });
  const filtered = useMemo(() => select(def.rows, def.facets, def.text, state), [def.rows, state]);
  const rows = useMemo(() => {
    const s = state.sort || readQuery(def.start).sort, desc = s.startsWith('-'), col = def.columns.find(c => c.id === s.replace('-', ''));
    if (!col) return filtered;
    const m = desc ? -1 : 1;
    return filtered.map(r => [col.get(r), r] as const).sort(([a, x], [b, y]) => {
      if (a === b) return def.idOf(x) < def.idOf(y) ? 1 : -1;
      if (a == null || a === '') return 1;
      if (b == null || b === '') return -1;
      return (typeof a === 'number' ? a - (b as number) : byName.compare(a as string, b as string)) * m;
    }).map(x => x[1]);
  }, [filtered, state.sort]);
  const ids = useMemo(() => rows.map(def.idOf), [rows]);

  const [at, setCursor] = useMark(ids), [picked, setPicked] = useState<Set<string>>(new Set()), [pop, setPop] = useState<string | null>(null), [saving, setSaving] = useState(false);
  const anchor = useRef<string | null>(null), kept = useRef<Set<string>>(new Set()), box = useRef<HTMLDivElement>(null), find = useRef<HTMLInputElement>(null);
  const [view, setView] = useState({ top: 0, height: 900 });
  useEffect(() => { setCursor(0); anchor.current = null; box.current?.scrollTo({ top: 0 }); if (query.value.toString() && !state.facets.pick) lastSeen.set(path.value, url.value); }, [raw]);
  // a link can ask for every row to be picked already: "hand out 12" means these 12
  useEffect(() => { if (state.facets.pick && ids.length) { const { pick: _, ...facets } = state.facets; setPicked(new Set(ids)); set({ facets }); } }, [raw, ids]);
  useLayoutEffect(() => {
    const el = box.current!;
    const f = () => setView({ top: el.scrollTop, height: el.clientHeight });
    f();
    const o = new ResizeObserver(f);
    o.observe(el); el.addEventListener('scroll', f, { passive: true });
    return () => { o.disconnect(); el.removeEventListener('scroll', f); };
  }, []);
  // where a stretch of picked rows began, as a row and not as a place: rows may arrive above it meanwhile
  const began = () => { const i = anchor.current ? ids.indexOf(anchor.current) : -1; return i < 0 ? at : i; };
  const show = (i: number) => {
    const el = box.current!, y = i * ROW, head = 30, foot = 30;
    if (y < el.scrollTop) el.scrollTop = y; else if (y + ROW > el.scrollTop + el.clientHeight - head - foot) el.scrollTop = y + ROW - el.clientHeight + head + foot;
  };
  const move = (i: number) => { const n = Math.max(0, Math.min(rows.length - 1, i)); setCursor(n); show(n); return n; };
  const toggle = (id: string) => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const extend = (d: number) => {
    if (!rows.length) return;
    if (anchor.current == null) { anchor.current = ids[at]; kept.current = new Set(picked); }
    const a = began(), to = move(at + d);
    // what was picked before stays; the stretch from the first row to this one grows and shrinks
    setPicked(new Set([...kept.current, ...ids.slice(Math.min(a, to), Math.max(a, to) + 1)]));
  };
  const step = (d: number) => { anchor.current = null; move(at + d); };
  const page = Math.max(1, Math.floor(view.height / ROW) - 3);
  // Only what is on the screen counts as picked: a filter never leaves rows picked that nobody can see.
  const pickedRows = useMemo(() => rows.filter(r => picked.has(def.idOf(r))), [rows, picked]);
  const clear = () => { setPicked(new Set()); anchor.current = null; };
  const views: (Preset & { id?: number })[] = [...def.presets, ...(boot.value?.views ?? []).filter(v => v.list === def.id)];
  const norm = (q: string) => { const s = readQuery(q); return writeQuery({ ...s, sort: s.sort === readQuery(def.start).sort ? '' : s.sort, facets: Object.fromEntries(Object.entries(s.facets).sort().map(([k, v]) => [k, [...v].sort()])) }); };
  const current = views.findIndex(v => norm(v.query) === norm(raw));
  const label = current >= 0 ? views[current].name : `${rows.length.toLocaleString('en-US')} ${def.noun[rows.length === 1 ? 0 : 1]}`;
  const toView = (i: number) => { const v = views[(i + views.length) % views.length]; if (v) go(`${path.value}?${v.query || 'q='}`, { replace: true }); };

  const exportRows = () => {
    const what = pickedRows.length ? pickedRows : rows;
    const cell = (c: Column<T>, r: T) => { const v = c.get(r); return c.text ? c.text(r) : v == null ? '' : c.money ? ((v as number) / 100).toFixed(2) : String(v); };
    // A text that starts like a formula gets a quote in front, so that a spreadsheet shows it and does not run it.
    const esc = (s: string, num: boolean) => { if (!num && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = '\ufeff' + [def.columns.map(c => esc(c.label, false)).join(','), ...what.map(r => def.columns.map(c => esc(cell(c, r), typeof c.get(r) === 'number' && !c.text)).join(','))].join('\r\n') + '\r\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${def.id}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${boot.value!.today}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say(`${what.length.toLocaleString('en-US')} ${def.noun[what.length === 1 ? 0 : 1]} exported, in this order and with these columns.`);
  };
  // With nothing picked, the keys of the many work on the row that is marked.
  const extra = def.many && (pickedRows.length || rows[at]) ? def.many(pickedRows.length ? pickedRows : [rows[at]], clear, keepIds => setPicked(new Set(keepIds))) : null;
  useKeys([
    { key: 'j', label: 'Down', run: () => step(1) }, { key: 'k', label: 'Up', run: () => step(-1) },
    { key: 'ArrowDown', label: 'Move', show: 'J / K', run: () => step(1), bar: true }, { key: 'ArrowUp', label: 'Up', run: () => step(-1) },
    { key: 'Enter', label: 'Open', run: () => rows[at] && def.open(rows[at], ids, label), bar: true },
    { key: 'x', label: 'Pick', run: () => { if (rows[at]) { toggle(ids[at]); anchor.current = null; } }, bar: true },
    { key: 'shift+ArrowDown', label: 'Pick down', run: () => extend(1) }, { key: 'shift+ArrowUp', label: 'Pick up', run: () => extend(-1) }, { key: 'shift+j', label: 'Pick down', run: () => extend(1) }, { key: 'shift+k', label: 'Pick up', run: () => extend(-1) },
    { key: 'ctrl+a', label: 'Pick all', run: () => setPicked(new Set(ids)) },
    ...(extra?.keys ?? []),
    { key: 'f', label: 'Filter', run: () => setPop('all'), bar: true }, { key: 't', label: 'Find in this list', run: () => find.current?.focus(), bar: true },
    { key: ']', label: 'Next view', run: () => toView(current + 1), show: '[ / ]', bar: true }, { key: '[', label: 'View before', run: () => toView(current - 1) },
    { key: 'v', label: 'Keep this view', run: () => setSaving(true) }, { key: 'e', label: 'Export', run: exportRows, bar: true },
    { key: 'PageDown', label: 'Page down', run: () => step(page) }, { key: 'PageUp', label: 'Page up', run: () => step(-page) }, { key: 'Home', label: 'First', run: () => step(-1e9) }, { key: 'End', label: 'Last', run: () => step(1e9) },
    { key: 'Escape', label: picked.size ? 'Clear what is picked' : 'Clear the search', run: () => { if (picked.size) clear(); else if (state.q) set({ q: '' }); } },
  ], { title: 'This list' });

  const grid = `34px ${def.columns.map(c => c.grow ? `minmax(${c.width}px, ${c.grow}fr)` : `${c.width}px`).join(' ')}`;
  const min = 34 + def.columns.reduce((a, c) => a + c.width, 0);
  const from = Math.max(0, Math.floor(view.top / ROW) - 8), to = Math.min(rows.length, Math.ceil((view.top + view.height) / ROW) + 8);
  const sums = pickedRows.length ? pickedRows : rows;
  const totals = new Map(def.columns.filter(c => c.total).map(c => [c.id, c.total!(sums)])), said = [...totals.values()].map(t => t.say).filter(Boolean).join(' '), saysAt = said ? def.columns.findIndex(c => c.total) - 1 : -1;
  const sortCol = (state.sort || readQuery(def.start).sort);
  const facet = (f: Facet<T>) => { const v = state.facets[f.id] ?? []; return <div class="facet"><button type="button" class={cx('facet-btn', v.length > 0 && 'on', pop === f.id && 'open')} aria-expanded={pop === f.id} onClick={() => setPop(pop === f.id ? null : f.id)}>
    {v.length ? <><span>{f.label}:</span> <b>{v.length > 2 ? `${v.length} chosen` : v.map(x => f.say?.(x) ?? x).join(', ')}</b></> : f.label}<Icon name="down" size={11} /></button>
    {pop === f.id && <FacetPop def={def} only={f} state={state} set={set} close={() => setPop(null)} />}</div>; };
  const shownFacets = def.facets.filter(f => f.main || state.facets[f.id]?.length);

  return <section class="list">
    <div class="views" role="tablist" aria-label="Views">{views.map((v, i) => <span class={cx('view', i === current && 'on')}><button type="button" role="tab" aria-selected={i === current} onClick={() => toView(i)}>{v.name}</button>
      {v.id != null && i === current && <button type="button" class="view-x" aria-label={`Forget ${v.name}`} title="Forget this view" onClick={async () => { try { boot.value = { ...boot.value!, views: await del<View[]>(`/api/views/${v.id}`) }; say(`“${v.name}” is gone. The ${def.noun[1]} in it are not.`); } catch (e) { sayError(e); } }}><Icon name="cross" size={11} /></button>}</span>)}
      {current < 0 && <Button kind="quiet" k="v" onClick={() => setSaving(true)}>Keep this view</Button>}<span class="views-space" />{def.head}</div>
    <div class="tools">
      <div class="find-in"><Icon name="search" size={14} /><input ref={find} value={state.q} placeholder="Find in this list" aria-label="Find in this list" spellcheck={false} onInput={e => set({ q: e.currentTarget.value })}
        onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (state.q) set({ q: '' }); else e.currentTarget.blur(); } else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); if (e.key === 'Enter' && rows.length === 1) def.open(rows[0], ids, label); } }} /><Kbd k="t" /></div>
      {shownFacets.map(facet)}
      <div class="facet"><button type="button" class={cx('facet-btn', pop === 'all' && 'open')} onClick={() => setPop(pop === 'all' ? null : 'all')}><Icon name="filter" size={13} />Filter <Kbd k="f" /></button>{pop === 'all' && <FacetPop def={def} state={state} set={set} close={() => setPop(null)} />}</div>
      {(state.q || Object.keys(state.facets).length > 0) && <button type="button" class="clear" onClick={() => set({ q: '', facets: {} })}>Clear</button>}
      <span class="tools-space" />
      <Button kind="quiet" k="e" onClick={exportRows}>{pickedRows.length ? `Export ${pickedRows.length}` : 'Export'}</Button>
    </div>
    {extra && pickedRows.length > 0 && <div class="many"><b>{pickedRows.length.toLocaleString('en-US')} picked</b>{extra.bar}<span class="tools-space" /><button type="button" class="clear" onClick={clear}>Clear <Kbd k="Escape" /></button></div>}
    <div class="grid" ref={box} role="grid" aria-rowcount={rows.length} aria-label={label} tabIndex={-1}>
      <div class="grid-in" style={{ minWidth: `${min}px` }}>
        <div class="grow ghead" role="row" style={{ gridTemplateColumns: grid }}>
          <span class="pick"><input type="checkbox" aria-label="Pick all" checked={rows.length > 0 && pickedRows.length === rows.length} ref={e => { if (e) e.indeterminate = pickedRows.length > 0 && pickedRows.length < rows.length; }} onChange={() => setPicked(pickedRows.length === rows.length ? new Set() : new Set(ids))} /></span>
          {def.columns.map(c => { const on = sortCol.replace('-', '') === c.id, desc = sortCol.startsWith('-'); return <button type="button" role={'columnheader' as any} aria-sort={on ? (desc ? 'descending' : 'ascending') : undefined} class={cx(c.align === 'right' && 'right', on && 'on')} onClick={() => set({ sort: on ? (desc ? c.id : `-${c.id}`) : c.desc || c.money ? `-${c.id}` : c.id })}>{c.label}{on && <i class={desc ? 'desc' : 'asc'} />}</button>; })}
        </div>
        <div class="gbody" style={{ height: `${rows.length * ROW}px` }}>{rows.slice(from, to).map((r, n) => { const i = from + n, id = ids[i]; return <div key={id} role="row" aria-rowindex={i + 1} aria-selected={picked.has(id)} data-id={id} class={cx('grow', i === at && 'at', picked.has(id) && 'picked', def.tone?.(r))} style={{ gridTemplateColumns: grid, top: `${i * ROW}px` }}
          onClick={e => { if (e.shiftKey) { e.preventDefault(); const a = began(); setPicked(new Set([...picked, ...ids.slice(Math.min(a, i), Math.max(a, i) + 1)])); setCursor(i); } else if (e.ctrlKey || e.metaKey) { toggle(id); setCursor(i); anchor.current = id; } else { setCursor(i); anchor.current = null; def.open(r, ids, label); } }}>
          <span class="pick" onClick={e => { e.stopPropagation(); if (e.shiftKey) { const a = began(); setPicked(new Set([...picked, ...ids.slice(Math.min(a, i), Math.max(a, i) + 1)])); } else { toggle(id); anchor.current = id; } setCursor(i); }}><input type="checkbox" checked={picked.has(id)} tabIndex={-1} aria-label={`Pick ${id}`} /></span>
          {def.columns.map(c => <span role="gridcell" class={cx(c.align === 'right' && 'right')}>{c.cell ? c.cell(r) : c.money ? <MoneyCell c={c.get(r) as number | null} /> : c.get(r)}</span>)}</div>; })}
          {!rows.length && <p class="empty list-empty">{def.empty ?? <>No {def.noun[1]} match. <button type="button" class="link" onClick={() => set({ q: '', facets: {} })}>Clear the filter</button> to see all {def.rows.length.toLocaleString('en-US')}.</>}</p>}</div>
        <div class="grow gfoot" role="row" style={{ gridTemplateColumns: grid }}><span />{def.columns.map((c, i) => <span class={cx(c.align === 'right' && 'right')}>{i === 0 ? <b class="count">{sums.length.toLocaleString('en-US')} {def.noun[sums.length === 1 ? 0 : 1]}{pickedRows.length ? ' picked' : ''}</b> : c.sum ? <b>{usd(c.total ? totals.get(c.id)!.cents : sums.reduce((a, r) => a + ((c.get(r) as number) ?? 0), 0))}</b> : c.foot && sums.length ? <span class="num">{c.foot(sums)}</span> : i === saysAt ? <span class="dim">{said}</span> : null}</span>)}</div>
      </div>
    </div>
    {saving && <SaveView def={def} raw={raw} close={() => setSaving(false)} />}
  </section>;
}
const MoneyCell = ({ c }: { c: number | null }) => c == null ? null : <span class={cx('num', c === 0 && 'zero', c < 0 && 'neg')}>{usd(c)}</span>;

function SaveView({ def, raw, close }: { def: ListDef<any>; raw: string; close: () => void }) {
  const ref = useFocus<HTMLInputElement>(), [name, setName] = useState('');
  const save = async (e: Event) => { e.preventDefault(); try { boot.value = { ...boot.value!, views: await post<View[]>('/api/views', { list: def.id, name, query: raw }) }; say(`Kept as “${name.trim()}”. It is a tab on this list from now on.`); close(); } catch (x) { sayError(x); } };
  return <Dialog title="Keep this view" onClose={close} width={420}><form onSubmit={save}><Field label="Name" hint="The filters, the search and the order come back together. The rows are always today's."><input ref={ref} value={name} maxLength={60} onInput={e => setName(e.currentTarget.value)} placeholder="Roofs over 30 days" /></Field>
    <footer><Button kind="main" type="submit" disabled={!name.trim()} k="Enter">Keep it</Button><Button kind="quiet" onClick={close}>Cancel</Button></footer></form></Dialog>;
}

/** Type a few letters of any value, of any column, and press Enter. */
function FacetPop<T extends object>({ def, only, state, set, close }: { def: ListDef<T>; only?: Facet<T>; state: ReturnType<typeof readQuery>; set: (n: any) => void; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null), input = useFocus<HTMLInputElement>(), [q, setQ] = useState(''), [at, setAt] = useState(0);
  useOutside(ref, close);
  const options = useMemo(() => {
    const out: { f?: Facet<T>; v: string; label: string; n: number; sort?: string }[] = [];
    for (const f of only ? [only] : def.facets) {
      const n = new Map<string, number>();
      for (const r of select(def.rows, def.facets, def.text, state, f.id)) { const v = f.get(r); for (const x of Array.isArray(v) ? v : [v ?? '-']) n.set(x, (n.get(x) ?? 0) + 1); }
      for (const v of state.facets[f.id] ?? []) if (!n.has(v)) n.set(v, 0);
      const rank = (v: string) => { const i = f.order?.indexOf(v) ?? -1; return i < 0 ? 999 : i; };
      for (const [v, c] of [...n].sort((a, b) => rank(a[0]) - rank(b[0]) || (f.say?.(a[0]) ?? a[0]).localeCompare(f.say?.(b[0]) ?? b[0]))) out.push({ f, v, label: f.say?.(v) ?? v, n: c });
    }
    if (!only) for (const c of def.columns) for (const d of c.money || c.desc ? ['-', ''] : ['', '-']) out.push({ v: d + c.id, sort: d + c.id, label: c.id === 'step' ? `Sort by what is most pressing${d ? '' : ', last first'}` : `Sort by ${c.label.toLowerCase()}, ${c.money || c.align === 'right' ? (d ? 'most' : 'least') : (d ? 'Z or latest' : 'A or earliest')} first`, n: -1 });
    return out;
  }, [def.rows, state]);
  const words = fold(q).split(/\s+/).filter(Boolean);
  const shown = options.filter(o => words.every(w => fold(`${o.f?.label ?? ''} ${o.label}`).includes(w)) && (only || words.length || !o.sort)).slice(0, 120);
  const pick = (o: (typeof options)[number] | undefined, done: boolean) => {
    if (!o) return;
    if (o.sort != null) { set({ sort: o.sort }); close(); return; }
    const now = state.facets[o.f!.id] ?? [];
    set({ facets: { ...state.facets, [o.f!.id]: now.includes(o.v) ? now.filter(x => x !== o.v) : [...now, o.v] } });
    if (done) close(); else input.current?.focus();
  };
  useKeys([
    { key: 'ArrowDown', label: 'Down', run: () => setAt(a => Math.min(shown.length - 1, a + 1)), typing: true }, { key: 'ArrowUp', label: 'Up', run: () => setAt(a => Math.max(0, a - 1)), typing: true },
    { key: 'Enter', label: 'Choose', run: () => pick(shown[at], true), typing: true, bar: true }, { key: 'ctrl+Enter', label: 'Choose and stay', run: () => pick(shown[at], false), typing: true, bar: true }, { key: 'Escape', label: 'Close', run: close, typing: true, bar: true },
  ], { modal: true, title: 'Filter' });
  useEffect(() => { ref.current?.querySelector('.opt.on')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  let group = '';
  return <div class="pop facet-pop" ref={ref}><input ref={input} value={q} placeholder={only ? only.label : 'A name, a status, a kind of loss, “sort by …”'} onInput={e => { setQ(e.currentTarget.value); setAt(0); }} aria-label="Filter" spellcheck={false} />
    <div class="opts">{shown.map((o, i) => { const g = o.f?.label ?? 'Order', head = !only && g !== group ? (group = g) : null, on = o.f && state.facets[o.f.id]?.includes(o.v); return <>{head && <h4>{head}</h4>}<button type="button" class={cx('opt', i === at && 'on')} aria-pressed={!!on} onPointerMove={() => setAt(i)} onClick={() => pick(o, false)}><span class={cx('box', on && 'yes')}>{on && <Icon name="check" size={11} />}</span><span>{o.label}</span>{o.n >= 0 && <em>{o.n.toLocaleString('en-US')}</em>}</button></>; })}
      {!shown.length && <p class="empty">Nothing like that here.</p>}</div></div>;
}
