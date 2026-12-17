// Thousands of rows, fast, and the keyboard does all of it.

import { esc, money, toast, plural, debounce, qsa, qs } from '../util.js';
import { api, listQuery } from '../api.js';
import { claimRow, headRow, chipsHtml, savedFilters, saveFilter, dropFilter, quickFilters } from './shared.js';

let lastList = null;

export function renderList(state) {
  const q = state.route.query;
  const p = state.person;
  const title = q.q ? `Searching for “${q.q}”` : p.role === 'ADJUSTER' ? 'Your claims' : p.team ? `${p.team} claims` : 'All claims';
  return {
    html: `<div id="list-root">
      <div class="toolbar" id="list-toolbar">
        <b style="font-size:14px">${esc(title)}</b>
        <span class="count" id="list-count">Reading…</span>
        <span class="spacer" style="flex:1"></span>
        <input class="input" id="list-q" style="width:230px;height:28px" placeholder="Filter these rows" value="${esc(q.q || '')}">
        <button class="btn sm" id="list-keep">Keep this</button>
        <button class="btn sm" id="list-export" title="Exactly what is on the screen (e)">Export</button>
      </div>
      <div class="chipbar" id="list-chips">${chipsHtml(q, state.meta)}</div>
      <div class="chipbar" id="list-quick" style="border-top:0">
        ${quickFilters(state.meta, p).map((f) => `<span class="chip" data-quick="${f.key}" data-value="${f.value}">${esc(f.label)}</span>`).join('')}
      </div>
      <div id="list-bulk"></div>
      <div class="tablewrap" id="list-table"><div class="empty"><b>Reading the book…</b></div></div>
      <div class="pager" id="list-pager"></div>
    </div>`,
    after: (root) => { load(root, state); wireToolbar(root, state); },
  };
}

function wireToolbar(root, state) {
  const qi = qs('#list-q', root);
  qi.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { setQuery(state, { q: qi.value.trim() }); qi.blur(); }
    if (e.key === 'Escape') { qi.value = state.route.query.q || ''; qi.blur(); }
  });
  qs('#list-keep', root).addEventListener('click', () => {
    const name = window.prompt('Name this filter, so it can be kept and come back with one click:');
    if (!name) return;
    const list = saveFilter(name.trim(), { ...state.route.query });
    toast(`“${name.trim()}” is kept. ${list.length} kept in all.`, 'good');
    paintChips();
  });
  qs('#list-export', root).addEventListener('click', () => exportNow(state));
}

export function exportNow(state) {
  const params = listQuery({ ...state.route.query, size: 500, page: 1 });
  window.open(api.exportUrl(params), '_blank');
  toast('Exporting exactly what is on the screen.');
}

function setQuery(state, patch, resetPage = true) {
  const q = { ...state.route.query, ...patch };
  for (const k of Object.keys(q)) if (q[k] === '' || q[k] == null) delete q[k];
  if (resetPage) delete q.page;
  const s = new URLSearchParams(q).toString();
  location.hash = '#/claims' + (s ? '?' + s : '');
}

function paintChips() {
  const el = qs('#list-chips');
  if (el) el.innerHTML = chipsHtml(window.__hp.state.route.query, window.__hp.state.meta);
}

async function load(root, state) {
  const q = state.route.query;
  let list;
  try {
    list = await api.list(listQuery({ ...q, size: q.size || 50, page: q.page || 1 }));
  } catch (e) {
    qs('#list-table', root).innerHTML = `<div class="banner bad"><b>That would not load.</b><span class="grow">${esc(e.message)}</span></div>`;
    return;
  }
  lastList = list;
  state.selected = new Set([...state.selected].filter((id) => list.rows.some((r) => r.id === id)));
  const sort = q.sort || 'priority';
  const dir = q.dir || (sort === 'priority' ? 'desc' : 'asc');

  qs('#list-count', root).innerHTML = `<b>${list.total.toLocaleString('en-US')}</b> ${list.total === 1 ? 'claim' : 'claims'} · showing ${(list.page - 1) * list.size + 1}–${Math.min(list.total, list.page * list.size)} · sorted by ${esc(sort)} ${dir === 'desc' ? 'descending' : 'ascending'}`;

  qs('#list-table', root).innerHTML = `<table class="grid">
    <thead>${headRow(sort, dir)}</thead>
    <tbody>${list.rows.map((r) => claimRow(r, { selected: state.selected.has(r.id) })).join('') || `<tr><td colspan="11"><div class="empty"><b>Nothing matches</b>Loosen a filter, or search for something else.</div></td></tr>`}</tbody>
  </table>`;

  qs('#list-pager', root).innerHTML = `
    <span>Page ${list.page} of ${list.pages}</span>
    <span class="spacer"></span>
    <button class="btn sm" data-page="${list.page - 1}" ${list.page <= 1 ? 'disabled' : ''}>← Newer</button>
    <button class="btn sm" data-page="${list.page + 1}" ${list.page >= list.pages ? 'disabled' : ''}>Older →</button>
    <select class="input" id="list-size" style="width:96px;height:28px">
      ${[25, 50, 100, 200, 500].map((n) => `<option ${n === list.size ? 'selected' : ''}>${n}</option>`).join('')}
    </select>`;

  paintBulk(root, state);
  wireTable(root, state);
  window.__hp.state.focusIndex = 0;
}

function wireTable(root, state) {
  qsa('thead th[data-sort]', root).forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      const q = state.route.query;
      const cur = q.sort || 'priority';
      const curDir = q.dir || (cur === 'priority' ? 'desc' : 'asc');
      if (key === cur) setQuery(state, { sort: key, dir: curDir === 'desc' ? 'asc' : 'desc' }, false);
      else setQuery(state, { sort: key, dir: key === 'priority' ? 'desc' : 'asc' }, false);
    });
  });
  qsa('tbody tr[data-id]', root).forEach((tr) => {
    tr.addEventListener('click', (e) => {
      if (e.target.closest('input')) return;
      location.hash = '#/claims/' + encodeURIComponent(tr.dataset.id);
    });
  });
  qsa('.selbox', root).forEach((box) => {
    box.addEventListener('change', () => {
      if (box.checked) state.selected.add(box.dataset.id); else state.selected.delete(box.dataset.id);
      box.closest('tr').classList.toggle('sel', box.checked);
      paintBulk(root, state);
    });
  });
  qsa('[data-page]', root).forEach((b) => b.addEventListener('click', () => setQuery(state, { page: Number(b.dataset.page) }, false)));
  const size = qs('#list-size', root);
  if (size) size.addEventListener('change', () => setQuery(state, { size: Number(size.value) }, false));

  qsa('#list-chips [data-clear]', root).forEach((x) => x.addEventListener('click', () => setQuery(state, { [x.dataset.clear]: '' })));
  qsa('#list-chips [data-clearstatus]', root).forEach((x) => x.addEventListener('click', () => {
    const rest = String(state.route.query.status || '').split(',').filter((s) => s && s !== x.dataset.clearstatus);
    setQuery(state, { status: rest.join(',') });
  }));
  qsa('#list-chips [data-load]', root).forEach((c) => c.addEventListener('click', (e) => {
    if (e.target.dataset.drop) return;
    location.hash = '#/claims?' + new URLSearchParams(JSON.parse(c.dataset.load)).toString();
  }));
  qsa('#list-chips [data-drop]', root).forEach((x) => x.addEventListener('click', (e) => {
    e.stopPropagation();
    dropFilter(x.dataset.drop);
    paintChips();
    toast(`“${x.dataset.drop}” is no longer kept.`);
  }));
  qsa('#list-quick .chip', root).forEach((c) => c.addEventListener('click', () => {
    const key = c.dataset.quick;
    const val = c.dataset.value;
    const q = { ...state.route.query };
    if (key === 'status') {
      const cur = String(q.status || '').split(',').filter(Boolean);
      const next = cur.includes(val) ? cur.filter((s) => s !== val) : [...cur, val];
      q.status = next.join(',');
    } else {
      q[key] = q[key] === val ? '' : val;
    }
    setQuery(state, q);
  }));
  const qi = qs('#list-q', root);
  if (qi) {
    const run = debounce(() => setQuery(state, { q: qi.value.trim() }), 350);
    qi.addEventListener('input', run);
  }
}

function paintBulk(root, state) {
  const el = qs('#list-bulk', root);
  const ids = [...state.selected];
  if (!ids.length) { el.innerHTML = ''; return; }
  const p = state.person;
  const people = (state.meta && state.meta.people) || [];
  const carry = people.filter((x) => (x.role === 'ADJUSTER' || x.role === 'SUPERVISOR') && !x.leftOn && (!p.team || x.team === p.team));
  el.innerHTML = `<div class="bulkbar">
    <b>${ids.length} marked</b>
    <select class="input" id="bulk-who" style="width:190px">
      <option value="">Hand them to…</option>
      ${carry.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}${x.team ? ' · ' + esc(x.team) : ''}</option>`).join('')}
    </select>
    <button class="btn sm" data-bulk="assign">Move</button>
    <select class="input" id="bulk-status" style="width:130px">
      <option value="">Set status…</option>
      <option value="new">New</option><option value="open">Open</option><option value="decided">Decided</option><option value="closed">Closed</option>
    </select>
    <button class="btn sm" data-bulk="status">Set</button>
    <input class="input" id="bulk-reserve" style="width:120px" placeholder="Reserve $">
    <button class="btn sm" data-bulk="reserve">Set reserve</button>
    <input class="input" id="bulk-note" style="width:260px" placeholder="One note on all of them">
    <button class="btn sm" data-bulk="note">Note</button>
    <span class="spacer"></span>
    <button class="btn sm" id="bulk-clear">Clear</button>
  </div>`;
  qsa('[data-bulk]', el).forEach((b) => b.addEventListener('click', async () => {
    const action = b.dataset.bulk;
    let value;
    if (action === 'assign') value = qs('#bulk-who', el).value;
    if (action === 'status') value = qs('#bulk-status', el).value;
    if (action === 'reserve') value = Math.round(Number(qs('#bulk-reserve', el).value.replace(/[^0-9.]/g, '')) * 100);
    if (action === 'note') value = qs('#bulk-note', el).value;
    if (!value && value !== 0) { toast('Say what to do with them first.', 'bad'); return; }
    if (action === 'reserve' && !Number.isFinite(value)) { toast('The reserve has to be a number.', 'bad'); return; }
    b.disabled = true;
    try {
      const out = await api.bulk({ ids, action, value });
      const bits = [`${out.updated.length} done`];
      if (out.refused.length) bits.push(`${out.refused.length} refused`);
      toast(bits.join(', ') + (out.refused.length ? ` — ${out.refused[0].error}` : ''), out.refused.length ? 'bad' : 'good');
      state.selected.clear();
      await reloadList();
    } catch (e) { toast(e.message, 'bad'); }
    b.disabled = false;
  }));
  qs('#bulk-clear', el).addEventListener('click', () => { state.selected.clear(); reloadList(); });
}

async function reloadList() {
  const root = qs('#list-root');
  if (root) await load(root, window.__hp.state);
}

export { lastList };
