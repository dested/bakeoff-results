// Inventory: paper doll + 8x5 bag, tooltips, equip / sell / drop / drag to rearrange.
import { SLOTS, SLOT_NAME, INV_SIZE, RARITY, RARITY_COLOR } from '../../../shared/defs.js';
import { itemScore } from '../../../shared/items.js';
import { ui, h, btn, sound, makePanel, markDirty, isOpen, bindTip, itemTip, itemTipNode, usable, hideTip, fmt, setText } from './core.js';
import { itemIcon } from './icons.js';

let G, bagEl, dollEl, goldEl, hintEl, ghost;
const bag = [], doll = {};

export function paintSlot(s, it, placeholder) {
  const key = it ? it.id + ':' + it.rar + ':' + it.base : '';
  if (s.__k !== key) {
    s.__k = key;
    s.className = 'lh-slot' + (it ? ' has r' + it.rar : '');
    s.style.backgroundImage = it ? `url(${itemIcon(it)})` : '';
    if (s._ph) s._ph.style.display = it ? 'none' : '';
  }
  s._it = it || null;
}
export function makeSlot(placeholder) {
  const s = h('div', 'lh-slot');
  if (placeholder) { s._ph = h('div', 'ph', placeholder); s.append(s._ph); }
  s._arr = h('div', 'arr'); s.append(s._arr);
  return s;
}

function hintFor() {
  if (G.trade) return 'Click: offer in trade';
  if (ui.npcOpen === 'quarter') return 'Right-click: sell  ·  Shift-click: drop';
  if (ui.npcOpen === 'smith') return 'Click: choose for reforging';
  return 'Right-click: equip  ·  Drag to move  ·  Shift-click: drop';
}

function bagClick(i, ev) {
  const it = G.inv && G.inv.items[i]; if (!it) return;
  if (ev.shiftKey) { G.act.drop(i); sound('drop'); return; }
  if (G.trade) { G.act.trade('add', i); sound('click'); return; }
  if (ui.npcOpen === 'smith') { ui.forgeIdx = i; ui.forgeId = it.id; markDirty('npc'); markDirty('inv'); sound('click'); return; }
}
function bagUse(i) {
  const it = G.inv && G.inv.items[i]; if (!it) return;
  hideTip();
  if (G.trade) { G.act.trade('add', i); sound('click'); return; }
  if (ui.npcOpen === 'quarter') { G.act.sell(i); sound('sell'); return; }
  if (!usable(it)) { sound('error'); G.emit('sys', it.cls && G.char && it.cls !== G.char.cls ? 'Your class cannot use that.' : 'You are not yet strong enough for that.', 'warn'); return; }
  G.act.equip(i); sound('equip');
}

// ---- drag & drop inside the bag ----
function startDrag(i, ev) {
  const it = G.inv && G.inv.items[i]; if (!it || ev.button !== 0 || ev.shiftKey) return;
  ui.drag = { from: i, x0: ev.clientX, y0: ev.clientY, active: false, it };
  window.addEventListener('mousemove', onDragMove); window.addEventListener('mouseup', onDragEnd);
}
function onDragMove(ev) {
  const d = ui.drag; if (!d) return;
  if (!d.active && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) > 6) { d.active = true; hideTip(); ghost.style.backgroundImage = `url(${itemIcon(d.it)})`; ghost.style.display = 'block'; bag[d.from].style.opacity = 0.3; }
  if (d.active) { ghost.style.left = ev.clientX / ui.zoom - 26 + 'px'; ghost.style.top = ev.clientY / ui.zoom - 26 + 'px'; }
}
function onDragEnd(ev) {
  const d = ui.drag; ui.drag = null;
  window.removeEventListener('mousemove', onDragMove); window.removeEventListener('mouseup', onDragEnd);
  ghost.style.display = 'none';
  if (!d) return;
  if (bag[d.from]) bag[d.from].style.opacity = '';
  if (!d.active) { bagClick(d.from, ev); return; }
  const t = document.elementFromPoint(ev.clientX, ev.clientY);
  const slot = t && t.closest ? t.closest('.lh-slot') : null;
  if (slot && slot._bag != null) { if (slot._bag !== d.from) { G.act.swap(d.from, slot._bag); sound('click'); } }
  else if (slot && slot._eq) { if (usable(d.it) && d.it.slot === slot._eq) { G.act.equip(d.from); sound('equip'); } else sound('error'); }
  else if (!t || !t.closest || !t.closest('.lh-panel')) { G.act.drop(d.from); sound('drop'); }
}

function render() {
  const inv = G.inv; if (!inv) return;
  const cls = G.char ? G.char.cls : null;
  for (const sl of SLOTS) paintSlot(doll[sl], inv.equip ? inv.equip[sl] : null);
  if (ui.forgeIdx >= 0 && (!inv.items[ui.forgeIdx] || inv.items[ui.forgeIdx].id !== ui.forgeId)) { ui.forgeIdx = inv.items.findIndex((x) => x && x.id === ui.forgeId); }
  const offered = G.trade && G.trade.mine ? new Set((G.trade.mine.items || []).map((x) => x.id)) : null;
  for (let i = 0; i < INV_SIZE; i++) {
    const it = inv.items[i], s = bag[i];
    paintSlot(s, it);
    let arr = '', col = '';
    if (it) {
      const ok = usable(it);
      s.classList.toggle('bad', !ok);
      if (ok) { const eq = inv.equip ? inv.equip[it.slot] : null; const ds = itemScore(it, cls) - itemScore(eq, cls); if (ds > 0.5) { arr = '▲'; col = '#7fd17a'; } else if (eq && ds < -0.5) { arr = '▼'; col = '#e0584a'; } }
      s.classList.toggle('sel', (ui.npcOpen === 'smith' && ui.forgeIdx === i) || (offered && offered.has(it.id)));
    }
    if (s._arr.__t !== arr) { s._arr.__t = arr; s._arr.textContent = arr; s._arr.style.color = col; }
  }
  setText(goldEl, fmt(G.char ? G.char.gold : 0));
  setText(hintEl, hintFor());
}

export function initInventory(g) {
  G = g;
  const p = makePanel('inv', 'Inventory', { render });
  dollEl = h('div', 'lh-doll');
  for (const sl of SLOTS) {
    const s = makeSlot(SLOT_NAME[sl]); s._eq = sl; doll[sl] = s;
    const un = (ev) => { ev.preventDefault(); if (s._it) { hideTip(); G.act.unequip(sl); sound('equip'); } };
    s.addEventListener('contextmenu', un); s.addEventListener('dblclick', un);
    bindTip(s, () => (s._it ? itemTipNode(s._it, 'Equipped', 'Right-click: unequip') : null));
    dollEl.append(s);
  }
  bagEl = h('div', 'lh-bag');
  for (let i = 0; i < INV_SIZE; i++) {
    const s = makeSlot(); s._bag = i; bag.push(s);
    s.addEventListener('mousedown', (ev) => { if (ev.button === 0 && ev.shiftKey) { bagClick(i, ev); ev.preventDefault(); } else startDrag(i, ev); });
    s.addEventListener('contextmenu', (ev) => { ev.preventDefault(); bagUse(i); });
    s.addEventListener('dblclick', () => bagUse(i));
    bindTip(s, () => (s._it ? itemTip(s._it, hintFor()) : null));
    bagEl.append(s);
  }
  const foot = h('div', 'lh-invfoot');
  hintEl = h('span', 'lh-dim lh-sm'); goldEl = h('span', 'lh-gold');
  foot.append(hintEl, h('span', null, h('span', 'lh-coin'), goldEl));
  p.body.append(h('div', 'lh-sec', 'Worn'), dollEl, h('div', 'lh-sec', 'Carried'), bagEl, foot);
  ghost = h('div', 'lh-ghost'); ghost.style.display = 'none'; ui.root.append(ghost);

  // notice good finds: a small toast by the bag button and a pulse on it
  const lootEl = h('div', 'lh-loot'); ui.root.append(lootEl);
  let known = null;
  const allIds = () => { const m = new Map(); if (G.inv) { for (const it of G.inv.items) if (it) m.set(it.id, it); for (const k in G.inv.equip) if (G.inv.equip[k]) m.set(G.inv.equip[k].id, G.inv.equip[k]); } return m; };
  G.on('join', () => { known = allIds(); });
  G.on('inv', () => {
    markDirty('inv');
    const now = allIds();
    if (known && G.joined) for (const [id, it] of now) {
      if (known.has(id) || !(it.rar >= 2)) continue;
      const d = h('div', null, it.name, h('small', null, isOpen('inv') ? RARITY[it.rar] : RARITY[it.rar] + ' · press I'));
      d.style.color = RARITY_COLOR[it.rar];
      lootEl.append(d); while (lootEl.children.length > 3) lootEl.firstChild.remove();
      setTimeout(() => d.remove(), 5100);
      const b = ui.root.querySelector('.lh-mb[data-k="I"]');
      if (b && !isOpen('inv')) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 5000); }
      sound('loot');
    }
    known = now;
  });
  G.on('char', () => markDirty('inv'));
  G.on('trade', () => markDirty('inv'));
}
