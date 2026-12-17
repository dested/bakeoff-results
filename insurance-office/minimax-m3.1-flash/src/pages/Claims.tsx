import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, ClaimRow, Person, query } from '../api';
import { Icon, Badge, Empty, Loading, Modal, useToast } from '../ui';
import { ageText, fmtDate, lossName, money, moneyShort, productName, statusText } from '../format';
import { navigate, Route } from '../App';

const ROW_H = 29;
const COLUMNS = [
  { key: 'id', title: 'Claim', w: '84px', sort: 'id' },
  { key: 'customer', title: 'Customer', w: 'minmax(140px, 1.3fr)', sort: 'customer' },
  { key: 'policy', title: 'Policy', w: '112px', sort: null },
  { key: 'product', title: 'Product', w: '68px', sort: 'product' },
  { key: 'loss', title: 'Loss', w: '76px', sort: 'loss' },
  { key: 'status', title: 'Status', w: '82px', sort: 'status' },
  { key: 'adjuster', title: 'With', w: '108px', sort: 'adjuster' },
  { key: 'reported', title: 'Reported', w: '92px', sort: 'reported' },
  { key: 'age', title: 'Age', w: '58px', sort: 'age', align: 'right' },
  { key: 'reserve', title: 'Set aside', w: '92px', sort: 'reserve', align: 'right' },
  { key: 'paid', title: 'Paid', w: '92px', sort: 'paid', align: 'right' },
  { key: 'flags', title: '', w: '58px', sort: null },
];

const STATUSES = ['new', 'open', 'decided', 'closed'];
const FLAGS = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'waiting', label: 'Waiting for a signature' },
  { key: 'uncovered', label: 'Not covered' },
  { key: 'unassigned', label: 'Nobody has it' },
  { key: 'flagged', label: 'Data problem' },
];

export default function Claims({ user, route }: { user: Person; route: Route }) {
  const toast = useToast();
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState(0);
  const [views, setViews] = useState<any[]>([]);
  const [viewMenu, setViewMenu] = useState(false);
  const [bulk, setBulk] = useState<null | 'assign' | 'status' | 'note'>(null);
  const [q, setQ] = useState(route.query.get('q') || '');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(600);
  const showMoney = user.role !== 'INTAKE';
  const cols = useMemo(() => (showMoney ? COLUMNS : COLUMNS.filter((c) => c.key !== 'reserve' && c.key !== 'paid')), [showMoney]);
  const gridTemplate = '30px ' + cols.map((c) => c.w).join(' ');

  const filters = useMemo(() => ({
    scope: route.query.get('scope') || defaultScope(user),
    status: route.query.get('status') || '',
    loss: route.query.get('loss') || '',
    product: route.query.get('product') || '',
    adjuster: route.query.get('adjuster') || '',
    office: route.query.get('office') || '',
    flag: route.query.get('flag') || '',
    sort: route.query.get('sort') || 'reported',
    dir: route.query.get('dir') || 'desc',
  }), [route.query, user]);

  const setFilter = useCallback((patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k); else next.set(k, v);
    }
    next.delete('film');
    const s = next.toString();
    navigate(`/claims${s ? `?${s}` : ''}`);
  }, []);

  const load = useCallback(async (reset: boolean) => {
    setLoading(true);
    const page = reset ? 1 : Math.floor(cursor / 200) + 1;
    const d = await api.get(`/api/claims${query({ ...filters, q, page, pageSize: 200 })}`);
    setRows((old) => (reset ? d.rows : [...old, ...d.rows]));
    setTotal(d.total);
    setCursor(d.rows.length + (reset ? 0 : cursor));
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, q]);

  useEffect(() => { setCursor(0); setRows([]); load(true); }, [filters, q]);
  useEffect(() => { api.get('/api/views').then((d) => setViews(d.views)).catch(() => {}); }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    setHeight(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 600 && rows.length < total && !loading) {
      load(false);
    }
  };

  const visible = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / ROW_H) - 8);
    const count = Math.ceil(height / ROW_H) + 16;
    return { start, items: rows.slice(start, start + count) };
  }, [rows, scrollTop, height]);

  const toggle = (id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); setFocus((f) => Math.min(f + 1, rows.length - 1)); scrollToRow(focus + 1); }
    if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); setFocus((f) => Math.max(f - 1, 0)); scrollToRow(focus - 1); }
    if (e.key === 'x') { e.preventDefault(); if (rows[focus]) toggle(rows[focus].id); setFocus((f) => Math.min(f + 1, rows.length - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); if (rows[focus]) navigate(`/claims/${rows[focus].id}`); }
    if (e.key === 'Escape') { setSelected(new Set()); }
    if (e.key === 'e') { e.preventDefault(); window.location.href = `/api/claims/export${query({ ...filters, q })}`; }
    if (e.key === 's') { e.preventDefault(); setViewMenu((v) => !v); }
  };

  const scrollToRow = (i: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const top = i * ROW_H;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = top - el.clientHeight + ROW_H;
  };

  const activeFlags = filters.flag ? filters.flag.split(',') : [];
  const activeStatuses = filters.status ? filters.status.split(',') : [];

  const toggleIn = (list: string[], v: string) => list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  const exportHref = `/api/claims/export${query({ ...filters, q })}`;

  return (
    <div className="page wide" onKeyDown={onKey} tabIndex={-1} data-testid="claims-page">
      <div className="page-head">
        <h1>Claims</h1>
        <span className="sub">{total.toLocaleString()} {total === 1 ? 'claim' : 'claims'} · {rows.length.toLocaleString()} loaded</span>
        <div className="spacer" />
        <div style={{ position: 'relative' }}>
          <button className="btn" onClick={() => setViewMenu((v) => !v)} data-testid="views-btn">
            <Icon name="filter" size={13} /> Views {views.length ? `(${views.length})` : ''}
          </button>
          {viewMenu && (
            <div style={{ position: 'absolute', right: 0, top: 32, width: 260, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, boxShadow: 'var(--shadow-2)', zIndex: 50, overflow: 'hidden' }}>
              <div className="tiny muted" style={{ padding: '8px 12px', borderBottom: '1px solid var(--line-2)' }}>Kept filters</div>
              {views.length === 0 && <div className="tiny faint" style={{ padding: '10px 12px' }}>Nothing kept yet.</div>}
              {views.map((v) => (
                <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px 5px 12px', borderBottom: '1px solid var(--line-2)' }}>
                  <button className="linkbtn grow" style={{ textAlign: 'left' }} onClick={() => { setViewMenu(false); navigate(`/claims${v.query}`); }}>{v.name}</button>
                  <button className="btn ghost sm" title="Remove" onClick={async () => { await api.del(`/api/views/${v.id}`); setViews(views.filter((x) => x.id !== v.id)); }}><Icon name="x" size={12} /></button>
                </div>
              ))}
              <div style={{ padding: 9 }}>
                <SaveView q={q} filters={filters} onSaved={(v) => { setViews([...views, v]); setViewMenu(false); toast('View kept.', 'ok'); }} />
              </div>
            </div>
          )}
        </div>
        <a className="btn" href={exportHref} data-testid="export-btn"><Icon name="download" size={13} /> Export</a>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg" role="group">
            {scopeOptions(user).map((s) => (
              <button key={s.key} className={filters.scope === s.key ? 'on' : ''} onClick={() => setFilter({ scope: s.key })} data-testid={`scope-${s.key}`}>{s.label}</button>
            ))}
          </div>
          <input className="input" style={{ width: 210 }} placeholder="Name, policy, claim…" value={q}
            onChange={(e) => setQ(e.target.value)} data-testid="claims-search" />
          <span style={{ width: 8 }} />
          {STATUSES.map((s) => (
            <button key={s} className={`chip${activeStatuses.includes(s) ? ' on' : ''}`} onClick={() => setFilter({ status: activeStatuses.includes(s) ? '' : activeStatuses.join(',') })}>
              {statusText(s)}
            </button>
          ))}
          <span style={{ width: 8 }} />
          {FLAGS.map((f) => (
            <button key={f.key} className={`chip${activeFlags.includes(f.key) ? ' on' : ''}`} onClick={() => setFilter({ flag: activeFlags.includes(f.key) ? '' : activeFlags.join(',') })} data-testid={`flag-${f.key}`}>
              {f.label}
            </button>
          ))}
          {(filters.status || filters.flag || filters.loss || filters.product || filters.adjuster || filters.office || q) && (
            <button className="btn ghost sm" onClick={() => { setQ(''); navigate('/claims'); }}>Clear</button>
          )}
        </div>

        {selected.size > 0 && (
          <div className="toolbar" style={{ background: 'var(--pine-l)', borderBottom: '1px solid #cfe4df' }} data-testid="bulk-bar">
            <span className="strong">{selected.size} selected</span>
            <button className="btn sm" onClick={() => setBulk('assign')}>Give to somebody</button>
            <button className="btn sm" onClick={() => setBulk('status')}>Set status</button>
            {user.role !== 'INTAKE' && user.role !== 'AUDITOR' && <button className="btn sm" onClick={() => setBulk('note')}>Add a note</button>}
            <a className="btn sm" href={`/api/claims/export${query({ ...filters, q, ids: [...selected].join(',') })}`}><Icon name="download" size={12} /> Export these</a>
            <div style={{ flex: 1 }} />
            <button className="btn ghost sm" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}

        <div className="tablewrap" ref={scrollRef} onScroll={onScroll} style={{ height: 'calc(100vh - 258px)', overflow: 'auto' }}>
          <div style={{ minWidth: 1120 }}>
            <div className="grid-table" style={{ display: 'grid', gridTemplateColumns: gridTemplate, position: 'sticky', top: 0, zIndex: 5, background: 'var(--panel-2)', borderBottom: '1px solid var(--line)' }}>
              <div />
              {cols.map((c) => (
                <div key={c.key} className={`${c.sort ? 'sortable' : ''}`} style={{ padding: '7px 9px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.03em', color: 'var(--ink-3)', fontWeight: 570, textAlign: (c.align || 'left') as any, whiteSpace: 'nowrap', cursor: c.sort ? 'pointer' : 'default' }}
                  onClick={() => c.sort && setFilter({ sort: c.sort, dir: filters.sort === c.sort && filters.dir === 'desc' ? 'asc' : 'desc' })}>
                  {c.title}
                  {filters.sort === c.sort && <span className="arrow">{filters.dir === 'asc' ? '↑' : '↓'}</span>}
                </div>
              ))}
            </div>
            <div style={{ height: rows.length * ROW_H, position: 'relative' }}>
              {visible.items.map((r, i) => {
                const index = visible.start + i;
                const isSel = selected.has(r.id);
                const overdue = r.status !== 'closed' && r.daysSince > 30;
                return (
                  <div key={r.id}
                    className={`grid-table${isSel ? ' sel' : ''}${focus === index ? ' on' : ''}${r.flagCount ? ' flagged' : ''}`}
                    style={{ display: 'grid', gridTemplateColumns: gridTemplate, position: 'absolute', top: index * ROW_H, height: ROW_H, left: 0, right: 0, alignItems: 'center' }}
                    onClick={() => { setFocus(index); navigate(`/claims/${r.id}`); }}
                    onMouseEnter={() => setFocus(index)}
                    data-testid={`claim-row-${r.id}`}>
                    <div className="col-check" onClick={(e) => { e.stopPropagation(); toggle(r.id); }}>
                      <input type="checkbox" readOnly checked={isSel} style={{ margin: 0 }} />
                    </div>
                    <div className="rowlink mono">{r.id}</div>
                    <div className="truncate" title={r.customerName}>{r.customerName}</div>
                    <div className="mono muted truncate">{r.policyId}</div>
                    <div>{productName(r.product)}</div>
                    <div title={lossName(r.loss)} className="truncate">{r.loss}</div>
                    <div><Badge kind={r.status}>{statusText(r.status)}</Badge></div>
                    <div className="truncate">{r.adjusterId || <span className="faint">nobody</span>}</div>
                    <div className="muted">{fmtDate(r.reported)}</div>
                    <div className="right muted">{ageText(r.ageDays)}</div>
                    {showMoney && <div className="right money">{moneyShort(r.reserveCents)}</div>}
                    {showMoney && <div className="right money">{moneyShort(r.paidCents)}</div>}
                    <div className="right">
                      {overdue && <span title={`Nothing has happened for ${r.daysSince} days`} style={{ color: 'var(--red)', fontWeight: 700 }}>!</span>}
                      {r.waitingCount > 0 && <span title="A payment is waiting for a signature" className="badge amber" style={{ marginLeft: 4 }}>s</span>}
                      {r.flagCount > 0 && <span title={`${r.flagCount} data problems`} className="badge amber" style={{ marginLeft: 4 }}>⚑</span>}
                      {!r.covered && <span title={r.coverageNote || 'Not covered'} className="badge red" style={{ marginLeft: 4 }}>✕</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {rows.length === 0 && !loading && <Empty title="No claims match that">Change the filters, or clear them.</Empty>}
          {loading && rows.length === 0 && <Loading />}
        </div>
        <div style={{ padding: '7px 12px', borderTop: '1px solid var(--line-2)', display: 'flex', gap: 12, alignItems: 'center' }} className="tiny muted">
          <span>{rows.length < total ? `Showing ${rows.length} of ${total} — scroll for more` : `All ${total} claims`}</span>
          <div style={{ flex: 1 }} />
          <span>Sort: {filters.sort} {filters.dir}</span>
          <span>·</span>
          <span><span className="kbd">j</span> <span className="kbd">k</span> move · <span className="kbd">x</span> select · <span className="kbd">↵</span> open · <span className="kbd">e</span> export</span>
        </div>
      </div>

      {bulk && (
        <BulkModal
          kind={bulk}
          ids={[...selected]}
          user={user}
          onClose={() => setBulk(null)}
          onDone={(msg) => { setBulk(null); setSelected(new Set()); toast(msg, 'ok'); load(true); }}
        />
      )}
    </div>
  );
}

function defaultScope(user: Person) {
  if (user.role === 'ADJUSTER') return 'mine';
  if (user.role === 'SUPERVISOR') return 'team';
  return 'all';
}

function scopeOptions(user: Person) {
  const out = [{ key: 'mine', label: 'Mine' }];
  if (user.role === 'SUPERVISOR') out.push({ key: 'team', label: 'My team' });
  out.push({ key: 'all', label: user.role === 'ADJUSTER' ? 'Everything' : 'All offices' });
  out.push({ key: 'unassigned', label: 'Nobody has it' });
  return out;
}

function SaveView({ q, filters, onSaved }: { q: string; filters: any; onSaved: (v: any) => void }) {
  const [name, setName] = useState('');
  const save = async () => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v && !(k === 'scope' && v === 'mine')) params.set(k, String(v));
    if (q) params.set('q', q);
    const v = await api.post('/api/views', { name: name || 'Untitled', query: `?${params.toString()}` });
    onSaved(v);
  };
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      <input className="input" placeholder="Name this view" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <button className="btn primary sm" onClick={save}>Keep</button>
    </div>
  );
}

function BulkModal({ kind, ids, user, onClose, onDone }: {
  kind: 'assign' | 'status' | 'note'; ids: string[]; user: Person; onClose: () => void; onDone: (msg: string) => void;
}) {
  const toast = useToast();
  const [people, setPeople] = useState<Person[]>([]);
  const [value, setValue] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (kind === 'assign') api.get('/api/people').then((d) => setPeople(d.people.filter((p: Person) => p.role === 'ADJUSTER' || p.role === 'SUPERVISOR'))).catch(() => {});
  }, [kind]);

  const go = async () => {
    setBusy(true);
    let ok = 0; let fail = '';
    try {
      for (const id of ids) {
        try {
          if (kind === 'note') await api.post(`/api/claims/${id}/notes`, { body });
          else {
            const d = await api.get(`/api/claims/${id}`);
            const patch: any = { version: d.version };
            if (kind === 'assign') patch.adjusterId = value;
            if (kind === 'status') patch.status = value;
            await api.patch(`/api/claims/${id}`, patch);
          }
          ok++;
        } catch (e: any) {
          fail = e.message;
        }
      }
      if (ok) onDone(`${ok} claim${ok === 1 ? '' : 's'} updated.${fail ? ` ${fail}` : ''}`);
      else toast(fail || 'Nothing was changed.', 'err');
    } finally { setBusy(false); }
  };

  const title = kind === 'assign' ? 'Give these claims to somebody' : kind === 'status' ? 'Set the status' : 'Add a note to these claims';
  return (
    <Modal title={`${title} (${ids.length})`} onClose={onClose}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || (kind === 'note' ? !body.trim() : !value)} onClick={go}>{busy ? 'Working…' : 'Do it'}</button>
      </>}>
      {kind === 'assign' && (
        <div className="field">
          <label>Adjuster</label>
          <select className="input" value={value} onChange={(e) => setValue(e.target.value)} data-testid="bulk-assign">
            <option value="">Choose somebody…</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.team || 'all offices'}{p.left ? ' (left)' : ''}</option>)}
          </select>
          <div className="hint">Only supervisors and intake can move work around.</div>
        </div>
      )}
      {kind === 'status' && (
        <div className="field">
          <label>Status</label>
          <select className="input" value={value} onChange={(e) => setValue(e.target.value)} data-testid="bulk-status">
            <option value="">Choose a status…</option>
            {STATUSES.map((s) => <option key={s} value={s}>{statusText(s)}</option>)}
          </select>
        </div>
      )}
      {kind === 'note' && (
        <div className="field">
          <label>Note</label>
          <textarea className="input" rows={4} value={body} onChange={(e) => setBody(e.target.value)} data-testid="bulk-note" />
          <div className="hint">The same note goes on every claim you picked.</div>
        </div>
      )}
    </Modal>
  );
}
