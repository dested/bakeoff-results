// Party frames, invite / trade-request popups, player context menu, trade window.
import { CLASSES, ZONES, ST, PARTY_MAX } from '../../../shared/defs.js';
import { ui, h, btn, sound, clear, makePanel, markDirty, openPanel, closePanel, isOpen, setTitle, bindTip, itemTipNode, fmt, classColor, setText, setW, setCls } from './core.js';
import { makeSlot, paintSlot } from './inventory.js';
import { focusChat } from './chat.js';

let G, partyEl, popsEl, ctx = null, frames = new Map(), partyKey = '', leaveBtn;
const pops = new Map();

// ---------------- party frames ----------------
function rebuildParty() {
  const p = G.party;
  const key = p ? p.leader + '|' + p.members.map((m) => m.id + ':' + m.lvl).join(',') : '';
  if (key === partyKey) return; partyKey = key;
  clear(partyEl); frames.clear();
  if (!p) return;
  const iLead = p.leader === G.myId;
  for (const m of p.members) {
    if (m.id === G.myId) continue;
    const f = h('div', 'lh-pf'); f.style.borderLeftColor = classColor(m.cls);
    const nm = h('span', null, (p.leader === m.id ? '★ ' : '') + m.name); nm.style.color = classColor(m.cls);
    f._lvl = h('span', 'pl', 'Lv ' + m.lvl); f._hp = h('i');
    f.append(h('div', 'pn', nm, f._lvl), h('div', 'hb', f._hp));
    if (iLead) { const kx = h('div', 'kx', 'remove'); kx.addEventListener('click', (ev) => { ev.stopPropagation(); G.act.party('kick', m.id); sound('click'); }); f.append(kx); }
    f.addEventListener('contextmenu', (ev) => { ev.preventDefault(); showCtx(m.id, ev.clientX, ev.clientY, m.name); });
    frames.set(m.id, f); partyEl.append(f);
  }
  leaveBtn = btn(iLead && p.members.length > 1 ? '★ Leave party' : 'Leave party', () => { G.act.party('leave'); sound('click'); }, 'sm lh-pleave');
  partyEl.append(leaveBtn);
}
function updateParty() {
  rebuildParty();
  if (!G.party) return;
  for (const [id, f] of frames) {
    const e = G.entities.get(id), pp = G.partyPos.get(id);
    let hp = 1, mhp = 1, dead = false, far = !e, lvl = null;
    if (e) { hp = e.hp; mhp = e.mhp || 1; dead = (e.st & ST.DEAD) !== 0; lvl = e.l; } else if (pp) { hp = pp.hp; mhp = pp.mhp || 1; dead = hp <= 0; lvl = pp.lvl; }
    setW(f._hp, (hp / mhp) * 100); setCls(f, 'dead', dead); setCls(f, 'far', far);
    if (lvl != null) setText(f._lvl, far && pp && ZONES[pp.zone] ? `Lv ${lvl} · ${ZONES[pp.zone].name.replace(/^The /, '')}` : 'Lv ' + lvl);
  }
}

// ---------------- popups ----------------
function popup(key, name, text, onYes, onNo) {
  if (G.film || pops.has(key)) return;   // nothing modal in the film
  const b = h('b', null, name);
  const el = h('div', 'lh-popup', h('div', 'pt', b, text));
  const done = () => { el.remove(); pops.delete(key); };
  el.append(btn('Accept', () => { onYes(); sound('click'); done(); }, 'ember'), btn('Decline', () => { onNo(); sound('click'); done(); }));
  pops.set(key, done); popsEl.append(el);
  sound('invite');
  setTimeout(() => { if (pops.get(key) === done) done(); }, 30000);
}

// ---------------- context menu ----------------
function closeCtx() { if (ctx) { ctx.remove(); ctx = null; return true; } return false; }
function showCtx(id, sx, sy, nameHint) {
  closeCtx();
  if (id === G.myId) return;
  const e = G.entities.get(id); const name = (e && e.n) || nameHint || 'Wanderer';
  ctx = h('div', 'lh-ctx', h('div', 'ch', name));
  const item = (label, fn) => { const d = h('div', 'ci', label); d.addEventListener('click', () => { closeCtx(); sound('click'); fn(); }); ctx.append(d); };
  const inParty = G.party && G.party.members.some((m) => m.id === id);
  if (!inParty && (!G.party || (G.party.leader === G.myId && G.party.members.length < PARTY_MAX))) item('Invite to party', () => G.act.party('invite', id));
  item('Trade', () => G.act.trade('req', id));
  item('Inspect', () => G.act.inspect(id));
  item('Whisper', () => focusChat('/w ' + name + ' '));
  if (inParty && G.party.leader === G.myId) item('Remove from party', () => G.act.party('kick', id));
  ui.root.append(ctx);
  const z = ui.zoom, vw = window.innerWidth / z, vh = window.innerHeight / z;
  ctx.style.left = Math.min(sx / z + 4, vw - ctx.offsetWidth - 6) + 'px'; ctx.style.top = Math.min(sy / z + 4, vh - ctx.offsetHeight - 6) + 'px';
}

// ---------------- trade ----------------
let goldIn, tEl = {};
function side(title) {
  const s = h('div', 'lh-tside'); s._t = h('span', null, title); s._st = h('span', null, ''); s._items = h('div', 'lh-titems'); s._gold = h('div', 'lh-row');
  s.append(h('div', 'th', s._t, s._st), s._items, s._gold); return s;
}
function renderTrade() {
  const t = G.trade; if (!t) return;
  setTitle('trade', 'Trade with ' + (t.with ? t.with.name : ''));
  const fill = (s, o, mine) => {
    s.className = 'lh-tside' + (o.ok ? ' ok' : o.locked ? ' locked' : '');
    s._st.textContent = o.ok ? 'confirmed' : o.locked ? 'locked in' : 'choosing…';
    clear(s._items);
    (o.items || []).forEach((it, i) => { const sl = makeSlot(); paintSlot(sl, it); bindTip(sl, () => itemTipNode(it, null, mine && !o.locked ? 'Click: take back' : null)); if (mine) sl.addEventListener('click', () => { if (!o.locked) { G.act.trade('remove', i); sound('click'); } }); s._items.append(sl); });
    for (let i = (o.items || []).length; i < 8; i++) s._items.append(makeSlot());
  };
  tEl.theirs._t.textContent = t.with ? t.with.name + ' offers' : 'They offer';
  fill(tEl.theirs, t.theirs || {}, false); fill(tEl.mine, t.mine || {}, true);
  clear(tEl.theirs._gold); tEl.theirs._gold.append(h('span', 'lh-coin'), h('span', 'lh-gold', fmt((t.theirs && t.theirs.gold) || 0) + ' gold'));
  const m = t.mine || {};
  if (document.activeElement !== goldIn) goldIn.value = m.gold || 0;
  goldIn.disabled = !!m.locked;
  const both = m.locked && t.theirs && t.theirs.locked;
  tEl.lock.textContent = m.locked ? 'Unlock' : 'Lock in';
  tEl.confirm.disabled = !both || !!m.ok;
  tEl.confirm.textContent = m.ok ? 'Waiting…' : 'Confirm trade';
  tEl.note.textContent = both ? 'Both offers are locked. Check them, then confirm.' : m.locked ? 'Waiting for them to lock in.' : 'Click items in your bag to offer them. Lock in when ready.';
}
function buildTrade() {
  const p = makePanel('trade', 'Trade', { render: renderTrade, onClose: () => { if (G.trade) G.act.trade('cancel'); } });
  tEl.theirs = side('They offer'); tEl.mine = side('You offer');
  goldIn = h('input', 'lh-in'); goldIn.type = 'number'; goldIn.min = 0; goldIn.style.width = '110px';
  goldIn.addEventListener('keydown', (e) => e.stopPropagation());
  const send = () => { const n = Math.max(0, Math.min((G.char && G.char.gold) || 0, Math.floor(+goldIn.value || 0))); goldIn.value = n; G.act.trade('gold', n); };
  goldIn.addEventListener('change', send);
  tEl.mine._gold.append(h('span', 'lh-coin'), h('span', null, 'Gold'), goldIn);
  tEl.note = h('div', 'lh-dim lh-sm'); tEl.note.style.margin = '0 0 10px';
  tEl.lock = btn('Lock in', () => { const m = G.trade && G.trade.mine; if (document.activeElement === goldIn) send(); G.act.trade(m && m.locked ? 'unlock' : 'lock'); sound('click'); });
  tEl.confirm = btn('Confirm trade', () => { G.act.trade('confirm'); sound('click'); }, 'ember');
  const row = h('div', 'lh-row', tEl.lock, tEl.confirm, h('div', 'gr'), btn('Cancel', () => closePanel('trade')));
  p.body.append(tEl.theirs, tEl.mine, tEl.note, row);
}

export function initSocial(g) {
  G = g;
  partyEl = h('div', 'lh-party'); popsEl = h('div', 'lh-pops');
  ui.root.append(partyEl, popsEl);
  buildTrade();
  ui.ctxClose = closeCtx;
  window.addEventListener('mousedown', (ev) => { if (ctx && !ctx.contains(ev.target)) closeCtx(); }, true);

  G.on('party', () => { partyKey = '?'; if (G.joined) updateParty(); });   // rebuild at once, not on the next throttled tick
  G.on('pinv', (id, name) => popup('p' + id, name, ' invites you to join their party.', () => G.act.party('accept', id), () => G.act.party('decline', id)));
  G.on('treq', (id, name) => popup('t' + id, name, ' wants to trade with you.', () => G.act.trade('accept', id), () => G.act.trade('decline', id)));
  G.on('playermenu', (id, sx, sy) => showCtx(id, sx, sy));
  G.on('trade', () => {
    if (G.trade) { if (!isOpen('trade')) { openPanel('trade'); openPanel('inv', true); } markDirty('trade'); }
    else if (isOpen('trade')) closePanel('trade', true);
  });
  for (const i of G.invites || []) G.emit('pinv', i.id, i.name);
}

let t = 0;
export function updateSocial(dt) { t -= dt; if (t > 0) return; t = 0.15; const on = !!G.joined; if (partyEl.__on !== on) { partyEl.__on = on; partyEl.style.display = on ? '' : 'none'; popsEl.style.display = on ? '' : 'none'; } if (on) updateParty(); }
