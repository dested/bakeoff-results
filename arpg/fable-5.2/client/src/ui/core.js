// UI core: shared context, tiny DOM helpers, panel manager, tooltips.
import { itemLines, itemScore } from '../../../shared/items.js';
import { CLASSES } from '../../../shared/defs.js';

export const ui = {
  G: null, root: null, zoom: 1,
  panels: {},        // name -> {el, body, head, group, onOpen, onClose, open}
  stack: [],         // open order (for Esc)
  drag: null,        // active inventory drag
  npcOpen: null,     // npc key of the open NPC panel
  forgeIdx: -1,      // bag index selected at the smith
  lastTarget: 0, lastTargetT: 0,
};

export function sound(name) { try { ui.G.emit('uisound', name); } catch (e) { /* ignore */ } }

export function h(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) { if (k == null || k === false) continue; e.append(k.nodeType ? k : document.createTextNode(String(k))); }
  return e;
}
export function btn(label, fn, cls = '') {
  const b = h('button', 'lh-btn ' + cls, label);
  b.type = 'button';
  b.addEventListener('click', (ev) => { ev.stopPropagation(); if (b.disabled) return; fn(ev); });
  return b;
}
export function setText(el, t) { t = String(t); if (el.__t !== t) { el.__t = t; el.textContent = t; } }
export function setShow(el, on, disp = '') { on = !!on; if (el.__s !== on) { el.__s = on; el.style.display = on ? disp : 'none'; } }
export function setCls(el, name, on) { on = !!on; const k = '__c_' + name; if (el[k] !== on) { el[k] = on; el.classList.toggle(name, on); } }
export function setW(el, pct) { const v = Math.max(0, Math.min(100, pct)).toFixed(1); if (el.__w !== v) { el.__w = v; el.style.width = v + '%'; } }
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
export const fmt = (n) => Math.round(n).toLocaleString('en-US');

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------
export function makePanel(name, title, opts = {}) {
  const el = h('div', 'lh-panel lh-p-' + name);
  const head = h('div', 'lh-ph', title);
  const x = h('div', 'lh-px', '×');
  x.addEventListener('click', () => closePanel(name));
  head.append(x);
  const body = h('div', 'lh-pb');
  el.append(head, body);
  ui.root.append(el);
  // swallow clicks so the game never sees them
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  const p = { name, el, head, body, titleEl: head.firstChild, open: false, group: opts.group || null, onOpen: opts.onOpen, onClose: opts.onClose, render: opts.render, dirty: true };
  ui.panels[name] = p;
  return p;
}
export function setTitle(name, t) { const p = ui.panels[name]; if (p) p.titleEl.nodeValue = t; }
export function isOpen(name) { const p = ui.panels[name]; return !!(p && p.open); }
export function openPanel(name, silent) {
  const p = ui.panels[name]; if (!p) return;
  if (p.group) for (const o of Object.values(ui.panels)) if (o !== p && o.open && o.group === p.group) closePanel(o.name, true);
  if (!p.open) {
    p.open = true; p.el.classList.add('open'); ui.stack.push(name);
    if (!silent) sound('open');
    if (p.onOpen) p.onOpen();
  }
  p.dirty = true;
  if (p.render) { p.render(); p.dirty = false; }
}
export function closePanel(name, silent) {
  const p = ui.panels[name]; if (!p || !p.open) return;
  p.open = false; p.el.classList.remove('open');
  const i = ui.stack.indexOf(name); if (i >= 0) ui.stack.splice(i, 1);
  hideTip();
  if (!silent) sound('close');
  if (p.onClose) p.onClose();
}
export function togglePanel(name) { if (isOpen(name)) closePanel(name); else openPanel(name); }
export function closeTop() { if (!ui.stack.length) return false; closePanel(ui.stack[ui.stack.length - 1]); return true; }
export function markDirty(name) { const p = ui.panels[name]; if (p) p.dirty = true; }
export function renderDirty() {
  for (const p of Object.values(ui.panels)) if (p.open && p.dirty && p.render) { p.dirty = false; try { p.render(); } catch (e) { console.error('ui render', p.name, e); } }
}

// ---------------------------------------------------------------------------
// Tooltips
// ---------------------------------------------------------------------------
let tip, tip2, tipOwner = null;
export function initTips() {
  tip = h('div', 'lh-tip'); tip2 = h('div', 'lh-tip');
  ui.root.append(tip, tip2);
}
export function hideTip() { if (tip) { tip.style.display = 'none'; tip2.style.display = 'none'; tipOwner = null; } }
export function tipTick() { if (tipOwner && !tipOwner.isConnected) hideTip(); }

function place(x, y) {
  const z = ui.zoom, vw = window.innerWidth / z, vh = window.innerHeight / z;
  x /= z; y /= z;
  tip.style.display = 'block';
  const w = tip.offsetWidth, hh = tip.offsetHeight;
  const two = tip2.__on;
  if (two) tip2.style.display = 'block';
  const w2 = two ? tip2.offsetWidth + 6 : 0, h2 = two ? tip2.offsetHeight : 0;
  let left = x + 18;
  if (left + w + w2 > vw - 6) left = x - 18 - w;
  if (left < 6) left = 6;
  let top = y + 14;
  if (top + Math.max(hh, h2) > vh - 6) top = vh - 6 - Math.max(hh, h2);
  if (top < 6) top = 6;
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
  if (two) {
    let l2 = left + w + 6;
    if (l2 + tip2.offsetWidth > vw - 6) l2 = left - tip2.offsetWidth - 6;
    tip2.style.left = Math.max(6, l2) + 'px'; tip2.style.top = top + 'px';
  } else tip2.style.display = 'none';
}

// fn(ev) -> Node | [Node, Node2] | null
export function bindTip(el, fn) {
  const showIt = (ev) => {
    if (ui.drag && ui.drag.active) return;
    const r = fn(ev);
    if (!r) { hideTip(); return; }
    const a = Array.isArray(r) ? r : [r];
    clear(tip); tip.append(a[0]);
    clear(tip2); tip2.__on = !!a[1]; if (a[1]) tip2.append(a[1]);
    tipOwner = el;
    place(ev.clientX, ev.clientY);
  };
  el.addEventListener('mouseenter', showIt);
  el.addEventListener('mousemove', (ev) => { if (tipOwner === el) place(ev.clientX, ev.clientY); else showIt(ev); });
  el.addEventListener('mouseleave', () => { if (tipOwner === el) hideTip(); });
}
export function textTip(title, lines) {
  const d = h('div');
  if (title) d.append(h('div', 'tl name r0', title));
  for (const l of [].concat(lines || [])) d.append(h('div', 'tl desc', l));
  return d;
}

export function itemTipNode(it, header, hint) {
  const G = ui.G;
  const d = h('div');
  if (header) d.append(h('div', 'hd', header));
  const lvl = G.char ? G.char.level : 99, cls = G.char ? G.char.cls : null;
  for (const l of itemLines(it)) {
    const row = h('div', 'tl ' + l.c, l.t);
    if (l.c === 'req' && ((/Requires level/.test(l.t) && it.req > lvl) || (/ only$/.test(l.t) && it.cls && cls && it.cls !== cls))) row.classList.add('no');
    d.append(row);
  }
  if (hint) d.append(h('div', 'hint', hint));
  return d;
}

// Tooltip pair for a bag item: [item, equipped-for-comparison]
export function itemTip(it, hint, noCompare) {
  const G = ui.G;
  const eq = !noCompare && G.inv && G.inv.equip ? G.inv.equip[it.slot] : null;
  const a = itemTipNode(it, null, hint);
  if (eq && eq.id !== it.id) {
    const cls = G.char ? G.char.cls : null;
    const ds = itemScore(it, cls) - itemScore(eq, cls);
    if (!(it.cls && cls && it.cls !== cls)) {
      const v = h('div', 'tl ' + (ds > 0.5 ? 'lh-good' : ds < -0.5 ? 'lh-bad' : 'lh-dim'), ds > 0.5 ? '▲ Likely an upgrade' : ds < -0.5 ? '▼ Likely worse than equipped' : '◆ About the same');
      v.style.marginTop = '4px';
      a.insertBefore(v, a.querySelector('.hint'));
    }
    return [a, itemTipNode(eq, 'Equipped')];
  }
  return a;
}

export function usable(it) {
  const c = ui.G.char; if (!c) return true;
  return !(it.cls && it.cls !== c.cls) && it.req <= c.level;
}
export function classColor(cls) { return (CLASSES[cls] && CLASSES[cls].color) || '#ccc'; }
export function findPlayerByName(name) {
  name = String(name || '').toLowerCase();
  for (const e of ui.G.entities.values()) if (e.k === 'p' && e.n && e.n.toLowerCase() === name) return e;
  if (ui.G.party) for (const m of ui.G.party.members) if (m.name.toLowerCase() === name) return m;
  return null;
}
