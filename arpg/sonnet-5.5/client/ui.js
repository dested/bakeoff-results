// DOM user interface: HUD, panels, tooltips, chat, shops, trade, party, minimap.
import { G, on, emit, nowMs, esc, FLAG } from './state.js';
import { send, Pred } from './net.js';
import { E, entById } from './entities.js';
import { R } from './render.js';
import { OV, addBubble } from './overlay.js';
import { FX } from './fx.js';
import { IN, castSlot, cooldownLeft, skillParamsLocal, cancelMove, usePotion } from './input.js';
import { Sound } from './audio.js';
import { itemIcon, skillIcon, potionIcon } from './icons.js';
import { getMap, W, H, ZONE_LEVELS, TOWN } from '../shared/map.js';
import { RARITY, ZONE_NAMES, ZONE_KEYS, xpToNext, ELEM_COLOR, SLOTS, INV_SIZE } from '../shared/consts.js';
import { CLASSES, SKILLS, TALENTS, TALENT_LEVELS } from '../shared/game/classes.js';
import { BASES, itemLines, describeSlot, sellPrice, buyPrice, tierOf, equipSlotsFor } from '../shared/game/items.js';
import { MONSTERS, ELITE_AFFIXES } from '../shared/game/monsters.js';
import { computeStats, unspentPoints, potionHeal, potionRes, potionPrice } from '../shared/stats.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const map = getMap();
export const UI = { panels: {}, shop: null, trade: null, openShopNpc: null, mm: null, mmBig: false, lastZone: -1 };
const EQ_LAYOUT = [['ring1', 'head', 'amulet'], ['weapon', 'chest', 'offhand'], ['hands', 'feet', 'ring2']];
const EQ_LABEL = { weapon: 'Weapon', offhand: 'Offhand', head: 'Head', chest: 'Chest', hands: 'Hands', feet: 'Feet', amulet: 'Amulet', ring1: 'Ring', ring2: 'Ring' };

// ------------------------------------------------------------------ tooltips
const tip = () => $('#tooltip');
export function showTip(html, ev) { const t = tip(); t.innerHTML = html; t.classList.remove('hidden'); moveTip(ev); }
export function moveTip(ev) { const t = tip(); const w = t.offsetWidth, h = t.offsetHeight; let x = ev.clientX + 16, y = ev.clientY + 14; if (x + w > innerWidth - 6) x = ev.clientX - w - 14; if (y + h > innerHeight - 6) y = innerHeight - h - 6; t.style.left = x + 'px'; t.style.top = Math.max(4, y) + 'px'; }
export function hideTip() { tip().classList.add('hidden'); }
function bindTip(node, fn) { node.addEventListener('mouseenter', (e) => { const h = fn(); if (h) showTip(h, e); }); node.addEventListener('mousemove', moveTip); node.addEventListener('mouseleave', hideTip); }
export function itemTip(it, opts = {}) {
  if (!it) return '';
  const B = BASES[it.b]; const col = RARITY[it.r].color;
  let h = `<div class="nm" style="color:${col}">${esc(it.n)}</div><div class="sub">${esc(RARITY[it.r].name)} · ${esc(describeSlot(it))}</div>`;
  h += `<div class="sub">Item level ${it.l}${it.rq > G.ch.level ? ` · <span class="bad">Requires level ${it.rq}</span>` : ` · Requires level ${it.rq}`}</div>`;
  if (B.cls && B.cls !== G.ch.cls) h += `<div class="bad">Usable by ${B.cls[0].toUpperCase() + B.cls.slice(1)}s only</div>`;
  h += '<hr>';
  for (const l of itemLines(it)) h += `<div class="${l.c}">${esc(l.t)}</div>`;
  // compare
  if (opts.compare !== false) {
    const slots = equipSlotsFor(it); const eq = slots.map((s) => G.ch.eq[s]).filter(Boolean);
    if (eq.length && !opts.equipped) {
      const cur = eq[0];
      const d = [];
      if (it.dm && cur.dm) { const a = (it.dm[0] + it.dm[1]) / 2, b = (cur.dm[0] + cur.dm[1]) / 2; d.push(`Damage ${a >= b ? '+' : ''}${(a - b).toFixed(1)}`); }
      if (it.ar !== undefined && cur.ar !== undefined) d.push(`Armor ${it.ar - cur.ar >= 0 ? '+' : ''}${it.ar - cur.ar}`);
      d.push(`Affixes ${it.a.length - cur.a.length >= 0 ? '+' : ''}${it.a.length - cur.a.length}`);
      h += `<hr><div class="sub">vs equipped <span style="color:${RARITY[cur.r].color}">${esc(cur.n)}</span>: ${d.join(' · ')}</div>`;
    } else if (!eq.length && !opts.equipped) h += '<hr><div class="sub">Nothing equipped in this slot</div>';
  }
  h += `<hr><div class="sub">${opts.price !== undefined ? `Price: <span class="gold">${opts.price}</span> gold` : `Sells for <span class="gold">${sellPrice(it)}</span> gold`}</div>`;
  return h;
}
function skillTip(id) {
  const d = SKILLS[id]; const r = G.ch.ranks[id] || 0; const S = G.S;
  const P = skillParamsLocal(id) || (() => { const p = JSON.parse(JSON.stringify(d.base)); p.el = d.el; for (const k in d.rk) p[k] = (p[k] ?? 0); return p; })();
  const C = CLASSES[G.ch.cls];
  let h = `<div class="nm" style="color:#e8b44c">${esc(d.name)}</div><div class="sub">Rank ${r}/5 · ${d.kind} · ${d.el}</div><hr><div>${esc(d.desc(P))}</div>`;
  h += `<hr><div class="sub">Cooldown ${P.cd.toFixed(1)}s${P.cost ? ` · Cost ${Math.round(P.cost)} ${C.resName}` : ''}${P.range ? ` · Range ${P.range}` : ''}</div>`;
  const m = (r >= 3 && G.ch.mods[id]) ? d.mods.find((x) => x.id === G.ch.mods[id]) : null;
  if (m) h += `<div class="aff">Mod: ${esc(m.name)} — ${esc(m.desc)}</div>`;
  return h;
}

// ------------------------------------------------------------------ toasts / banners / chat
export function toast(t) { const box = $('#toasts') || (() => { const b = el('div'); b.id = 'toasts'; document.body.appendChild(b); return b; })(); const d = el('div', 'toast'); d.textContent = t; box.appendChild(d); setTimeout(() => d.remove(), 2300); while (box.children.length > 4) box.firstChild.remove(); }
export function banner(text, color = '#ffe9a8') { const box = $('#banner') || (() => { const b = el('div'); b.id = 'banner'; document.body.appendChild(b); return b; })(); const d = el('div'); d.style.color = color; d.textContent = text; box.innerHTML = ''; box.appendChild(d); setTimeout(() => d.remove(), 3300); }
let chatLog, chatBox, chatInput;
export function addChat(parts, cls) {
  const d = el('div', cls || '');
  for (const p of parts) { if (typeof p === 'string') d.appendChild(document.createTextNode(p)); else { const s = el('span'); s.textContent = p.t; if (p.c) s.style.color = p.c; if (p.b) s.style.fontWeight = 700; if (p.item) { s.className = 'itemlink'; s.style.cursor = 'help'; bindTip(s, () => itemTip(p.item, { compare: false })); } d.appendChild(s); } }
  chatLog.appendChild(d); while (chatLog.children.length > 220) chatLog.firstChild.remove();
  chatLog.scrollTop = chatLog.scrollHeight;
  chatBox.classList.remove('fade'); clearTimeout(chatBox._t); chatBox._t = setTimeout(() => chatBox.classList.add('fade'), 12000);
}
function chatLine(m) {
  const cls = CLASSES[m.cls];
  const body = []; const re = /\[\[([a-z0-9]{4,16})\]\]/g; let last = 0, mm;
  while ((mm = re.exec(m.text))) { body.push(m.text.slice(last, mm.index)); const it = m.links?.[mm[1]]; body.push(it ? { t: `[${it.n}]`, c: RARITY[it.r].color, b: 1, item: it } : ''); last = mm.index + mm[0].length; }
  body.push(m.text.slice(last));
  if (m.ch === 'announce') { addChat([{ t: '★ ', c: '#ff8a2a', b: 1 }, ...body.map((b) => (typeof b === 'string' ? { t: b, c: '#ffcf8a' } : b))], 'c-warn'); Sound.sfx('pickup_relic', { vol: 0.5 }); return; }
  if (m.ch === 'party') addChat([{ t: '(Party) ', c: '#7fd8ff' }, { t: m.from + ': ', c: cls?.color, b: 1 }, ...body], 'c-party');
  else if (m.ch === 'whisper') addChat([{ t: m.from === G.ch.name ? `To ${m.to}: ` : `${m.from} whispers: `, c: '#ff9ad8', b: 1 }, ...body], 'c-whisper');
  else addChat([{ t: m.from + ': ', c: cls?.color || '#ccc', b: 1 }, ...body]);
  if (m.ch === 'say') addBubble(m.fid, m.text.replace(/\[\[[a-z0-9]+\]\]/g, '[item]'));
  if (m.ch === 'whisper' && m.from !== G.ch.name) Sound.sfx('chat');
}
function openChat() { chatBox.classList.add('typing'); chatInput.focus(); }
function closeChat() { chatBox.classList.remove('typing'); chatInput.blur(); }

// ------------------------------------------------------------------ HUD
let hud, orbHp, orbRes, skillSlots = [], potSlots = {}, xpBar;
function buildHud() {
  hud = $('#hud'); hud.innerHTML = '';
  const bar = el('div', 'bar');
  const mkPot = (kind, key) => { const p = el('div', 'pot'); p.innerHTML = `${potionIcon(kind)}<span class="key">${key}</span><b>0</b>`; p.onclick = () => usePotion(kind); bindTip(p, () => `<div class="nm" style="color:${kind === 'hp' ? '#ff8a8a' : '#8ab8ff'}">${kind === 'hp' ? 'Health Potion' : 'Elixir'}</div><div class="sub">Restores ${kind === 'hp' ? potionHeal(G.S) + ' life' : potionRes(G.S) + ' ' + CLASSES[G.ch.cls].resName} · Key ${key}</div>`); potSlots[kind] = p; return p; };
  orbHp = el('div', 'orb hp', '<div class="fill"></div><div class="barrier"></div><div class="shine"></div><div class="num"></div>');
  orbRes = el('div', 'orb res', '<div class="fill"></div><div class="shine"></div><div class="num"></div>');
  const sk = el('div', 'skills');
  const keys = ['LMB', 'RMB', '1', '2', '3', '4'];
  skillSlots = [];
  for (let i = 0; i < 6; i++) {
    const s = el('div', 'slot empty', `<span class="key">${keys[i]}</span><span class="cost"></span><div class="cd"></div><div class="cdn"></div>`);
    s.onclick = () => castSlot(i);
    s.oncontextmenu = (e) => { e.preventDefault(); castSlot(i); };
    bindTip(s, () => { const id = G.ch.bar[i]; return id ? skillTip(id) : '<div class="sub">Empty slot. Open the Skills panel (K) to learn a skill.</div>'; });
    s.addEventListener('dragover', (e) => e.preventDefault());
    s.addEventListener('drop', (e) => { const sid = e.dataTransfer.getData('skill'); if (sid) send({ k: 'bar', i, id: sid }); });
    sk.appendChild(s); skillSlots.push(s);
  }
  const mid = el('div'); mid.style.cssText = 'position:relative;display:flex;gap:6px;align-items:flex-end';
  mid.append(mkPot('hp', 'Q'), orbHp, sk, orbRes, mkPot('mp', 'E'));
  xpBar = el('div', 'xp', '<i></i>'); xpBar.style.cssText = 'position:absolute;left:112px;right:112px;bottom:-8px';
  mid.appendChild(xpBar);
  bar.appendChild(mid); hud.appendChild(bar);
  bindTip(xpBar, () => `<div class="sub">Experience ${G.ch.xp} / ${xpToNext(G.ch.level)}</div>`);
  // minimap
  const mm = el('div', 'minimap', '<canvas width="376" height="376"></canvas><div class="zn"></div><div class="net"></div>');
  mm.onclick = () => emit('ui:map'); hud.appendChild(mm); UI.mm = mm;
  const btns = el('div', 'topbtns');
  for (const [lbl, p] of [['Inventory (I)', 'inv'], ['Skills (K)', 'skills'], ['Character (C)', 'char'], ['Party (P)', 'party'], ['Help (H)', 'help'], ['Menu (Esc)', 'menu']]) { const b = el('button', '', lbl); b.onclick = () => togglePanel(p); btns.appendChild(b); }
  hud.appendChild(btns);
  const tb = el('div'); tb.id = 'targetbar'; hud.appendChild(tb);
  const bb = el('div'); bb.id = 'bossbar'; bb.classList.add('hidden'); hud.appendChild(bb);
  const pt = el('div'); pt.id = 'party'; hud.appendChild(pt);
  // chat
  chatBox = el('div'); chatBox.id = 'chat'; chatLog = el('div', 'log scroll'); chatInput = el('input'); chatInput.type = 'text'; chatInput.maxLength = 160; chatInput.placeholder = 'Say something… (/p party, /w name msg, /help)'; chatBox.append(chatLog, chatInput); hud.appendChild(chatBox);
  chatInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { const t = chatInput.value.trim(); if (t) send({ k: 'chat', ch: 'say', text: t }); chatInput.value = ''; closeChat(); } else if (e.key === 'Escape') { chatInput.value = ''; closeChat(); } });
  chatInput.addEventListener('keyup', (e) => e.stopPropagation());
  const zb = el('div'); zb.id = 'zonebadge'; hud.appendChild(zb);
}
let lastHud = 0;
export function updateHud(dt, now) {
  if (!G.ch || !hud) return;
  const me = G.me, C = CLASSES[G.ch.cls];
  const hpf = Math.max(0, Math.min(1, me.hp / me.maxHp)), rf = Math.max(0, Math.min(1, me.res / Math.max(1, me.maxRes)));
  orbHp.firstChild.style.height = hpf * 100 + '%'; orbHp.lastChild.textContent = `${Math.ceil(me.hp)}`;
  orbHp.children[1].style.height = Math.min(100, me.barrier / me.maxHp * 100) + '%';
  orbRes.firstChild.style.height = rf * 100 + '%'; orbRes.lastChild.textContent = `${Math.floor(me.res)}`;
  orbRes.firstChild.style.background = `linear-gradient(${C.resColor},#1a1030)`;
  orbRes.title = C.resName;
  xpBar.firstChild.style.width = (G.ch.level >= 30 ? 100 : G.ch.xp / xpToNext(G.ch.level) * 100) + '%';
  potSlots.hp.querySelector('b').textContent = G.ch.pots.hp; potSlots.mp.querySelector('b').textContent = G.ch.pots.mp;
  for (const k of ['hp', 'mp']) { const cdl = Math.max(0, (G.potT?.[k] || 0) - now); potSlots[k].style.opacity = !G.ch.pots[k] ? 0.4 : cdl > 0 ? 0.55 : 1; potSlots[k].style.outline = cdl > 0 ? '1px solid #5a4a2e' : ''; }
  for (let i = 0; i < 6; i++) {
    const id = G.ch.bar[i], s = skillSlots[i];
    if (s._id !== id) { s._id = id; s.classList.toggle('empty', !id); const ic = s.querySelector('svg'); if (ic) ic.remove(); if (id) s.insertAdjacentHTML('afterbegin', skillIcon(id)); }
    if (!id) continue;
    const P = skillParamsLocal(id);
    const left = cooldownLeft(id), tot = G.cdTotal[id] || 1000;
    s.querySelector('.cd').style.transform = `scaleY(${left > 0 ? Math.min(1, left / tot) : 0})`;
    s.querySelector('.cdn').textContent = left > 400 ? (left / 1000).toFixed(left > 9500 ? 0 : 1) : '';
    s.querySelector('.cost').textContent = P && P.cost ? Math.round(P.cost) : '';
    s.classList.toggle('nores', !!P && me.res < P.cost);
  }
  if (now - lastHud < 100) return; lastHud = now;
  // target bar
  const tb = $('#targetbar'); const bossE = bossEnt();
  let tgt = G.target ? G.ents.get(G.target) : null;
  if (tgt && (tgt.st === 7 || !tgt.model)) tgt = null;
  if (tgt && !MONSTERS[tgt.d]?.boss) {
    const def = MONSTERS[tgt.d]; const col = tgt.el ? tgt.ec : '#f0e8e0';
    tb.innerHTML = `<div class="nm" style="color:${col}">${esc(tgt.n)} <small style="color:#aaa">Lv ${tgt.lv}</small>${tgt.el ? ` <small style="color:${tgt.ec}">· ${esc(ELITE_AFFIXES[tgt.el]?.name || '')}</small>` : ''}</div><div class="hpb"><i style="width:${tgt.hp / tgt.mh * 100}%;${tgt.el ? `background:linear-gradient(${tgt.ec},#503010)` : ''}"></i></div><div class="tip">${esc(def?.tip || '')}</div>`;
    tb.classList.remove('hidden');
  } else tb.classList.add('hidden');
  // boss bar
  const bb = $('#bossbar');
  if (bossE && bossE.hp > 0 && G.zone === 5 && Math.hypot(bossE.x - me.x, bossE.y - me.y) < 60) {
    bb.classList.remove('hidden');
    const lamps = (G.boss.br || []).map((v) => `<b class="${v ? 'on' : ''}"></b>`).join('');
    bb.innerHTML = `<div class="nm">Orvane, the Unlit King</div><div class="hpb"><i style="width:${bossE.hp / bossE.mh * 100}%"></i><span class="ph" style="left:66%"></span><span class="ph" style="left:33%"></span></div><div class="lamps">${lamps}</div>`;
  } else bb.classList.add('hidden');
  // party
  const pe = $('#party'); const pm = G.party.m || [];
  let html = '';
  for (const m of pm) {
    if (m.id === G.id) continue;
    const e = G.ents.get(m.id); const hp = e ? e.hp : m.hp, mh = e ? e.mh : m.mh;
    html += `<div class="pm ${m.dead ? 'dead' : ''}"><span style="color:${CLASSES[m.c]?.color}">${esc(m.n)}</span> <small>${m.lv}</small>${G.party.leader === m.id ? ' <small style="color:#e8b44c">♛</small>' : ''}<div class="hpb"><i style="width:${Math.max(0, hp / mh * 100)}%"></i></div></div>`;
  }
  pe.innerHTML = html;
  // zone
  const zi = map.zone[Math.floor(me.y) * W + Math.floor(me.x)] || G.zone;
  if (zi !== G.zone) { G.zone = zi; onZoneChange(zi); }
  const zb = $('#zonebadge'); zb.textContent = `${G.ch.name} — ${ZONE_NAMES[G.zone] || ''}`;
  if (G.film) zb.style.display = 'none';
  if (G.me.hp / G.me.maxHp < 0.4 && !(G.me.fl & FLAG.DEAD) && G.ch.pots.hp > 0 && now - (G.lowHint || 0) > 12000) { G.lowHint = now; toast('Low health — press Q to drink a health potion'); }
  drawMinimap();
  const zn = UI.mm.querySelector('.zn'); zn.textContent = ZONE_NAMES[G.zone] || ''; UI.mm.querySelector('.net').textContent = G.film ? '' : `${Math.round(G.rtt)} ms · ${G.ents.size} nearby`;
}
function bossEnt() { for (const e of G.ents.values()) if (e.d === 'orvane') return e; return null; }
function onZoneChange(z) {
  if (!z) return;
  banner(ZONE_NAMES[z], z === 1 ? '#ffe9a8' : z === 2 ? '#9ad0ff' : z === 3 ? '#7be0c8' : z === 4 ? '#ff9a6a' : '#b48aff');
  Sound.music.setZone(ZONE_KEYS[z]);
  import('./render.js').then((m) => m.setMood(z, false));
}

// ------------------------------------------------------------------ minimap
let mmBase = null;
function buildMmBase() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const img = g.createImageData(W, H);
  const COL = { 1: [150, 130, 110], 2: [70, 100, 78], 3: [60, 100, 100], 4: [120, 70, 60], 5: [90, 60, 130] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = i * 4; let c3 = [14, 10, 22], a = 255;
    if (map.terrain[i] === 1) c3 = [30, 70, 100]; else if (map.terrain[i] === 2) c3 = [200, 70, 20];
    else if (map.zone[i] && !map.solid[i]) { c3 = COL[map.zone[i]] || [90, 90, 90]; if (map.trail[i]) c3 = c3.map((v) => Math.min(255, v + 30)); }
    else if (map.zone[i]) c3 = [34, 26, 40];
    img.data[p] = c3[0]; img.data[p + 1] = c3[1]; img.data[p + 2] = c3[2]; img.data[p + 3] = a;
  }
  g.putImageData(img, 0, 0); return c;
}
function drawMinimap(big) {
  const cv = big ? $('#mmbigc') : UI.mm.querySelector('canvas'); if (!cv) return;
  if (!mmBase) mmBase = buildMmBase();
  const g = cv.getContext('2d'); const w = cv.width, h = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0610'; g.fillRect(0, 0, w, h);
  const px = Pred.x, py = Pred.y;
  let sc, tx, ty;
  g.save();
  if (big) { sc = Math.min(w / W, h / H); g.translate((w - W * sc) / 2, (h - H * sc) / 2); g.scale(sc, sc); tx = (x) => x; ty = (y) => y; }
  else { sc = 3.6; g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.scale(sc, sc); g.translate(-px, -py); }
  g.imageSmoothingEnabled = false; g.drawImage(mmBase, 0, 0);
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r / (big ? sc * 0.9 : sc * 0.6), 0, 6.28); g.fill(); };
  for (const n of G.wps) dot(n.x, n.y, big ? 5 : 4, '#7fe8ff');
  const ob = guideObjective(); if (ob) { g.save(); g.translate(ob[0], ob[1]); g.rotate(-(big ? 0 : Math.PI / 4)); const rr = (big ? 8 : 6) / (big ? sc : sc * 0.8) * (1 + 0.25 * Math.sin(nowMs() * 0.007)); g.strokeStyle = '#7fe8ff'; g.lineWidth = 2 / sc; g.beginPath(); g.moveTo(0, -rr); g.lineTo(rr, 0); g.lineTo(0, rr); g.lineTo(-rr, 0); g.closePath(); g.stroke(); g.restore(); }
  if (G.hunt) { const hx = G.hunt.x, hy = G.hunt.y; g.save(); g.translate(hx, hy); g.rotate(-(big ? 0 : Math.PI / 4)); const sr = (big ? 9 : 7) / (big ? sc : sc * 0.8) * (1 + 0.2 * Math.sin(nowMs() * 0.006)); g.fillStyle = '#ffd24a'; g.strokeStyle = '#000'; g.lineWidth = 1 / sc; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? sr * 0.45 : sr; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.restore(); }
  for (const n of G.npcs) if (n.shop) dot(n.x, n.y, 3, '#ffe9a8');
  const party = new Set(G.party.m.map((m) => m.id));
  for (const e of G.ents.values()) { if (e.k === 'm') { if (e.st !== 7) dot(e.x, e.y, e.el || e.ld ? 3.5 : 2, e.el ? '#ffd24a' : '#e0463a'); } else dot(e.x, e.y, 3.2, party.has(e.id) ? '#6fd8ff' : '#8dff8d'); }
  for (const d of G.drops.values()) if (d.it && d.it.r >= 2) dot(d.x, d.y, 2.5, RARITY[d.it.r].color);
  dot(px, py, big ? 6 : 5, '#ffffff');
  g.restore();
  if (!big) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.arc(w / 2, h / 2, 4, 0, 6.28); g.stroke(); }
}

// ------------------------------------------------------------------ panels
function panel(id, title, cls = '') {
  let p = UI.panels[id]; if (p) return p;
  p = el('div', 'panel hidden ' + cls); p.id = 'p-' + id; p.innerHTML = `<h2><span>${title}</span><span class="x">×</span></h2><div class="body scroll"></div>`;
  p.querySelector('.x').onclick = () => closePanel(id);
  $('#layer').appendChild(p); UI.panels[id] = p;
  // drag
  const h = p.querySelector('h2'); let ox, oy, dragging = false;
  h.addEventListener('mousedown', (e) => { if (e.target.className === 'x') return; dragging = true; const r = p.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; p.style.transform = 'none'; p.style.right = 'auto'; p.style.left = r.left + 'px'; p.style.top = r.top + 'px'; p.classList.add('moved'); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (dragging) { p.style.left = Math.max(0, Math.min(innerWidth - 100, e.clientX - ox)) + 'px'; p.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - oy)) + 'px'; } });
  window.addEventListener('mouseup', () => { dragging = false; });
  p.addEventListener('mousedown', () => { for (const k in UI.panels) UI.panels[k].style.zIndex = 30; p.style.zIndex = 31; });
  return p;
}
const body = (id) => UI.panels[id].querySelector('.body');
export function openPanel(id) { const p = UI.panels[id]; if (!p) return; p.classList.remove('hidden'); refreshPanel(id); Sound.sfx('ui_open'); }
export function closePanel(id) { const p = UI.panels[id]; if (!p || p.classList.contains('hidden')) return; p.classList.add('hidden'); hideTip(); Sound.sfx('ui_close'); if (id === 'shop') { UI.openShopNpc = null; } if (id === 'trade') send({ k: 'trade', op: 'cancel' }); if (id === 'inv') {} }
export function togglePanel(id) { const p = UI.panels[id]; if (!p) return; if (p.classList.contains('hidden')) openPanel(id); else closePanel(id); }
const isOpen = (id) => UI.panels[id] && !UI.panels[id].classList.contains('hidden');
function refreshPanel(id) { ({ inv: renderInv, char: renderChar, skills: renderSkills, party: renderParty, help: renderHelp, menu: renderMenu })[id]?.(); }
function refreshOpen() { for (const id of ['inv', 'char', 'skills', 'party']) if (isOpen(id)) refreshPanel(id); if (isOpen('shop') && UI.shop) renderShop(); if (isOpen('stash')) renderStash(); if (isOpen('trade')) renderTrade(); }

function cellFor(it, o = {}) {
  const c = el('div', 'cell' + (it ? ' has' : ''));
  if (it) {
    c.style.borderColor = RARITY[it.r].color; c.innerHTML = itemIcon(it);
    const B = BASES[it.b];
    if ((it.rq > G.ch.level) || (B.cls && B.cls !== G.ch.cls)) c.appendChild(el('div', 'req'));
    bindTip(c, () => itemTip(it, { equipped: o.equipped, price: o.price, compare: o.compare }));
  }
  return c;
}
function wireDrag(c, src, it) {
  if (!it) { c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('over'); }); c.addEventListener('dragleave', () => c.classList.remove('over')); return; }
  c.draggable = true;
  c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('item', src); e.dataTransfer.effectAllowed = 'move'; hideTip(); });
  c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('over'); }); c.addEventListener('dragleave', () => c.classList.remove('over'));
}
function onDropTo(c, dst) {
  c.addEventListener('drop', (e) => {
    e.preventDefault(); c.classList.remove('over'); const src = e.dataTransfer.getData('item'); if (!src) return;
    const [sk, sv] = src.split(':'); const [dk, dv] = dst.split(':');
    if (sk === 'inv' && dk === 'inv') send({ k: 'sw', a: +sv, b: +dv });
    else if (sk === 'inv' && dk === 'eq') send({ k: 'eq', i: +sv, slot: dv });
    else if (sk === 'eq' && dk === 'inv') send({ k: 'ue', slot: sv });
    else if (sk === 'inv' && dk === 'stash') send({ k: 'stash', from: 'inv', i: +sv });
    else if (sk === 'stash' && dk === 'inv') send({ k: 'stash', from: 'stash', i: +sv });
    else if (sk === 'inv' && dk === 'trash') { if (confirm('Destroy this item?')) send({ k: 'trash', i: +sv }); }
    else if (sk === 'inv' && dk === 'trade') send({ k: 'trade', op: 'add', i: +sv });
  });
}
function renderInv() {
  const b = body('inv'); b.innerHTML = '';
  const top = el('div', 'row2'); top.innerHTML = `<div><b>${esc(G.ch.name)}</b> <span style="color:${CLASSES[G.ch.cls].color}">${CLASSES[G.ch.cls].name}</span> Lv ${G.ch.level}</div><div class="gold">${G.ch.gold} gold</div>`; b.appendChild(top);
  const eqg = el('div', 'eqgrid'); b.appendChild(eqg);
  for (const row of EQ_LAYOUT) for (const slot of row) {
    const it = G.ch.eq[slot]; const c = cellFor(it, { equipped: true }); c.insertAdjacentHTML('beforeend', `<span class="lbl">${it ? '' : EQ_LABEL[slot]}</span>`);
    wireDrag(c, `eq:${slot}`, it); onDropTo(c, `eq:${slot}`);
    c.ondblclick = () => it && send({ k: 'ue', slot });
    c.oncontextmenu = (e) => { e.preventDefault(); it && send({ k: 'ue', slot }); };
    c.onclick = (e) => { if (e.shiftKey && it) linkItem(it); };
    eqg.appendChild(c);
  }
  const inv = el('div', 'grid'); inv.style.gridTemplateColumns = 'repeat(8,42px)'; b.appendChild(inv);
  G.ch.inv.forEach((it, i) => {
    const c = cellFor(it); wireDrag(c, `inv:${i}`, it); onDropTo(c, `inv:${i}`);
    if (it) {
      c.ondblclick = () => (UI.shop && isOpen('shop') && UI.openShopNpc ? send({ k: 'shop', op: 'sell', i }) : send({ k: 'eq', i }));
      c.oncontextmenu = (e) => { e.preventDefault(); if (isOpen('trade')) send({ k: 'trade', op: 'add', i }); else if (isOpen('shop') && UI.openShopNpc) send({ k: 'shop', op: 'sell', i }); else send({ k: 'eq', i }); };
      c.onclick = (e) => { if (e.shiftKey) linkItem(it); };
    }
    inv.appendChild(c);
  });
  const foot = el('div', 'row2'); foot.style.marginTop = '8px';
  const trash = el('div', 'cell', '<svg viewBox="0 0 32 32"><path d="M8 9 H24 L22 28 H10 Z" fill="none" stroke="#8a6a6a" stroke-width="2"/><path d="M6 9 H26 M13 9 V5 H19 V9" stroke="#8a6a6a" stroke-width="2" fill="none"/></svg>');
  trash.style.width = '34px'; trash.style.height = '34px'; wireDrag(trash, '', null); onDropTo(trash, 'trash:0'); bindTip(trash, () => '<div class="sub">Drop an item here to destroy it</div>');
  const sellBtn = el('button', '', 'Sell all white'); sellBtn.onclick = () => { if (!(UI.openShopNpc)) return toast('Open a merchant first'); G.ch.inv.forEach((it, i) => { if (it && it.r === 0) send({ k: 'shop', op: 'sell', i }); }); };
  foot.append(trash, el('span', 'sub', 'Right-click: equip · Shift-click: link in chat'), sellBtn); b.appendChild(foot);
}
function linkItem(it) { openChat(); chatInput.value += `[[${it.u}]] `; }
function statRow(a, b, c) { return `<div class="stat"><span>${a}</span><span${c ? ` style="color:${c}"` : ''}>${b}</span></div>`; }
function renderChar() {
  const b = body('char'); const S = G.S, ch = G.ch, C = CLASSES[ch.cls];
  const avg = (S.wMin + S.wMax) / 2;
  const sk0 = ch.bar[0] ? skillParamsLocal(ch.bar[0]) : null;
  const hit = sk0 ? Math.round(S.dmgBase * sk0.dmg * (1 + S.dmgPct / 100)) : 0;
  const dps = sk0 ? Math.round(hit * (1 + (S.critChance / 100) * (S.critMult - 1)) / Math.max(0.25, sk0.cd)) : 0;
  b.innerHTML = `<div class="row2"><b style="color:${C.color}">${esc(ch.name)}</b><span>${C.title} · Lv ${ch.level}</span></div><div class="sub" style="color:#a8997a;font-size:12px">${C.blurb}</div>
  <div class="sec">Vitals</div>${statRow('Life', `${Math.ceil(G.me.hp)} / ${S.maxHp}`)}${statRow(C.resName, `${Math.floor(G.me.res)} / ${S.maxRes}`)}${statRow('Life regen', S.hpRegenTotal.toFixed(1) + '/s')}${statRow('Armor', S.armor)}${statRow('Dodge / Block', `${S.dodge}% / ${S.block}%`)}
  <div class="sec">Offense</div>${statRow('Weapon damage', `${S.wMin}–${S.wMax}`)}${statRow('Primary hit', hit + ' avg')}${statRow('Est. DPS (primary)', dps, '#ffd24a')}${statRow('Critical', `${S.critChance.toFixed(0)}% for ×${S.critMult.toFixed(2)}`)}${statRow('Haste / Cooldown red.', `${S.haste}% / ${S.cdr}%`)}${statRow('Bonus damage', S.dmgPct + '%')}
  <div class="sec">Resistances</div>${statRow('Fire', S.res.fire + '%', ELEM_COLOR.fire)}${statRow('Cold', S.res.cold + '%', ELEM_COLOR.cold)}${statRow('Lightning', S.res.light + '%', ELEM_COLOR.light)}${statRow('Poison', S.res.poison + '%', ELEM_COLOR.poison)}
  <div class="sec">Other</div>${statRow('Move speed', S.moveSpeed.toFixed(1))}${statRow('Gold find / Magic find', `${S.gf}% / ${S.mf}%`)}${statRow('Experience bonus', S.xpP + '%')}${statRow('Kills / Deaths', `${ch.kills || 0} / ${ch.deaths || 0}`)}${statRow('Orvane slain', ch.bossKills || 0)}
  <div class="sec">Hero key</div><div class="sub" style="font-size:11px;word-break:break-all;user-select:text">${esc(G.cred?.token || '')}</div><div class="sub" style="font-size:11px">Keep this to play your hero on another computer.</div>`;
}
function renderSkills() {
  const b = body('skills'); const ch = G.ch, C = CLASSES[ch.cls]; const pts = unspentPoints(ch);
  b.innerHTML = '';
  b.appendChild(el('div', 'row2', `<div><b style="color:#e8b44c">Skill points: ${pts}</b> <span class="sub">— spend them on skills; at rank 3 choose a mod. Drag a skill onto the bar below.</span></div><button id="respec" title="Resets skills and talents. Must be done in Candlewick.">Respec (${ch.level * 40} g)</button>`));
  { const rb = b.querySelector('#respec'); let armed = 0; rb.onclick = () => { if (!armed) { armed = 1; rb.textContent = 'Click again to confirm'; rb.style.borderColor = '#ff6a5a'; setTimeout(() => { armed = 0; if (rb.isConnected) { rb.textContent = `Respec (${ch.level * 40} g)`; rb.style.borderColor = ''; } }, 3500); } else send({ k: 'respec' }); }; }
  const cols = el('div'); cols.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px'; b.appendChild(cols);
  const left = el('div'), right = el('div'); cols.append(left, right);
  for (const id of C.skills) {
    const d = SKILLS[id]; const r = ch.ranks[id] || 0; const locked = d.unlock > ch.level;
    const P = skillParamsLocal(id) || (() => { const p = JSON.parse(JSON.stringify(d.base)); p.el = d.el; return p; })();
    const card = el('div', 'sk' + (locked ? ' locked' : ''));
    const ico = el('div', 'ico', skillIcon(id)); ico.draggable = !!r; ico.addEventListener('dragstart', (e) => e.dataTransfer.setData('skill', id));
    const nfo = el('div', 'nfo');
    nfo.innerHTML = `<b>${esc(d.name)}</b><span class="pips">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= r ? 'on' : ''}"></i>`).join('')}</span>${locked ? `<span class="c-bad"> · unlocks at level ${d.unlock}</span>` : ''}<div class="sub">${esc(d.desc(P))}</div>`;
    const plus = el('button', '', '+'); plus.style.alignSelf = 'center'; plus.disabled = locked || r >= 5 || pts <= 0; plus.onclick = () => send({ k: 'sk', id });
    if (r >= 3) { const mods = el('div', 'mods'); for (const m of d.mods) { const mb = el('button', ch.mods[id] === m.id ? 'on' : '', `<b>${esc(m.name)}</b><br><small>${esc(m.desc)}</small>`); mb.onclick = () => send({ k: 'mod', id, mod: ch.mods[id] === m.id ? null : m.id }); mods.appendChild(mb); } nfo.appendChild(mods); }
    else if (r > 0) nfo.appendChild(el('div', 'sub', `<i>Rank 3 unlocks a choice of two mods.</i>`));
    card.append(ico, nfo, plus); left.appendChild(card);
  }
  right.appendChild(el('div', 'sec', 'Talents — one choice per tier'));
  TALENTS[ch.cls].forEach((tier, ti) => {
    const row = el('div', 'tal'); row.appendChild(el('div', 'lv', `Level ${TALENT_LEVELS[ti]}`));
    for (const t of tier) { const on = ch.talents.includes(t.id); const bt = el('button', on ? 'on' : '', `<b>${esc(t.name)}</b><br><small>${esc(t.desc)}</small>`); bt.disabled = ch.level < TALENT_LEVELS[ti]; bt.onclick = () => send({ k: 'tal', id: t.id }); row.appendChild(bt); }
    right.appendChild(row);
  });
  const hint = el('div', 'sub', '<br>Gear can add <b>+skill ranks</b>, extra projectiles, area, cooldown reduction and unique relic powers — chase the items that change how you play.'); right.appendChild(hint);
}
function renderParty() {
  const b = body('party'); b.innerHTML = '';
  const pa = G.party; const lead = pa.id && pa.leader === G.id;
  if (pa.id) {
    b.appendChild(el('div', 'sec', 'Your party'));
    for (const m of pa.m) { const r = el('div', 'row2'); r.innerHTML = `<span style="color:${CLASSES[m.c]?.color}">${esc(m.n)} <small>Lv ${m.lv}</small>${pa.leader === m.id ? ' ♛' : ''}</span>`; if (lead && m.id !== G.id) { const k = el('button', '', 'Kick'); k.onclick = () => send({ k: 'party', op: 'kick', id: m.id }); r.appendChild(k); } b.appendChild(r); }
    const lv = el('button', '', 'Leave party'); lv.style.marginTop = '8px'; lv.onclick = () => send({ k: 'party', op: 'leave' }); b.appendChild(lv);
    b.appendChild(el('div', 'sub', '<br>Party perks: kill XP is not split, bonus XP per member, more loot, and shared buffs, heals and marks. Allies can revive you.'));
  } else b.appendChild(el('div', 'sub', 'Not in a party. Click a player in the world, or pick one below, to invite them. Grouped heroes earn more XP and loot, and enemies are tougher — but you share buffs, heals and marks.'));
  b.appendChild(el('div', 'sec', 'Nearby heroes'));
  const near = [...G.ents.values()].filter((e) => e.k === 'p').sort((a, c) => Math.hypot(a.x - G.me.x, a.y - G.me.y) - Math.hypot(c.x - G.me.x, c.y - G.me.y)).slice(0, 14);
  if (!near.length) b.appendChild(el('div', 'sub', 'Nobody close by.'));
  for (const e of near) { const r = el('div', 'row2'); r.innerHTML = `<span style="color:${CLASSES[e.c]?.color}">${esc(e.n)} <small>Lv ${e.lv}</small></span>`; const bi = el('button', '', 'Invite'); bi.onclick = () => send({ k: 'party', op: 'invite', id: e.id }); const bt = el('button', '', 'Trade'); bt.onclick = () => send({ k: 'trade', op: 'req', id: e.id }); const rr = el('span'); rr.append(bi, ' ', bt); r.appendChild(rr); b.appendChild(r); }
}
function renderHelp() {
  body('help').innerHTML = `<div class="sec">Controls</div><table class="t"><tr><td><b>Left click</b></td><td>Move · attack enemy · pick up · talk (hold to keep moving)</td></tr><tr><td><b>Right click</b></td><td>Cast your secondary skill</td></tr><tr><td><b>1 2 3 4</b></td><td>Skills · <b>Space</b> primary skill at the cursor</td></tr><tr><td><b>W A S D</b></td><td>Walk (camera-relative)</td></tr><tr><td><b>Q / E</b></td><td>Health potion / Elixir</td></tr><tr><td><b>I K C P</b></td><td>Inventory, Skills & talents, Character, Party</td></tr><tr><td><b>T / R</b></td><td>Recall to Candlewick (3.5 s, cancelled by damage) / walk to and revive the nearest fallen ally</td></tr><tr><td><b>Enter</b></td><td>Chat — <code>/p</code> party, <code>/w name msg</code>, <code>/dance</code> <code>/wave</code></td></tr><tr><td><b>Tab / M</b></td><td>Hide loot labels / world map</td></tr><tr><td><b>Mouse wheel</b></td><td>Zoom</td></tr></table>
  <div class="sec">Playing together</div><div class="sub" style="font-size:13px;color:#e9dfc8">Click another hero to <b>invite</b> or <b>trade</b>. In a party every kill gives everyone full XP (plus a bonus) and personal loot. Buffs, heals and Hunter's Marks cover the whole party, and two heroes hitting the same foe cause <i>Resonance</i> — extra damage. Fallen friends can be <b>revived</b> by clicking them.</div>
  <div class="sec">Goal</div><div class="sub" style="font-size:13px;color:#e9dfc8">Walk out of the north gate. Fight through the Gloamwood, the Sunken Reach and the Cinder Vaults. Collect waypoints, gear and relics — then bring friends to the Unlit Throne and relight the braziers.</div>`;
}
function renderMenu() {
  const b = body('menu'); const vol = Sound._vol || { master: 0.8, music: 0.55, sfx: 0.9, ambience: 0.6 };
  b.innerHTML = '';
  for (const k of ['master', 'music', 'sfx', 'ambience']) { const r = el('div', 'slider', `<span>${k[0].toUpperCase() + k.slice(1)}</span><input type="range" min="0" max="100" value="${Math.round((vol[k] ?? 0.7) * 100)}">`); r.querySelector('input').oninput = (e) => { vol[k] = e.target.value / 100; Sound._vol = vol; Sound.setVolumes({ [k]: vol[k] }); try { localStorage.setItem('candlewick.vol', JSON.stringify(vol)); } catch {} }; b.appendChild(r); }
  const q = el('div', 'slider', `<span>Loot labels</span><button>${OV.showLoot ? 'Shown' : 'Hidden'}</button>`); q.querySelector('button').onclick = (e) => { OV.showLoot = !OV.showLoot; e.target.textContent = OV.showLoot ? 'Shown' : 'Hidden'; }; b.appendChild(q);
  const lo = el('button', '', 'Log out'); lo.style.marginTop = '10px'; lo.onclick = () => { G.noReconnect = true; G.ws.close(); location.reload(); }; b.appendChild(lo);
  b.appendChild(el('div', 'sub', `<br>Candlewick · server ping ${Math.round(G.rtt)} ms`));
}

// ------------------------------------------------------------------ shops
function renderShop() {
  const b = body('shop'); const s = UI.shop; b.innerHTML = '';
  UI.panels.shop.querySelector('h2 span').textContent = `${s.name} — ${s.role}`;
  b.appendChild(el('div', 'row2', `<span class="sub">Right-click or double-click items in your inventory to sell them.</span><span class="gold">${G.ch.gold} gold</span>`));
  if (s.items) {
    const g = el('div', 'grid'); g.style.cssText = 'grid-template-columns:repeat(2,1fr);gap:6px;margin-top:8px'; b.appendChild(g);
    s.items.forEach((o, i) => { const r = el('div', 'row2'); r.style.cssText = 'border:1px solid #3a2d1c;border-radius:4px;padding:4px;background:rgba(0,0,0,.2)'; const c = cellFor(o.it, { price: o.price }); const nm = el('div'); nm.style.flex = '1'; nm.innerHTML = `<div style="color:${RARITY[o.it.r].color};font-size:13px">${esc(o.it.n)}</div><div class="sub" style="font-size:11px">ilvl ${o.it.l} · ${o.price} g</div>`; const bt = el('button', '', 'Buy'); bt.disabled = G.ch.gold < o.price; bt.onclick = () => send({ k: 'shop', op: 'buy', i }); r.append(c, nm, bt); g.appendChild(r); });
  } else if (s.pots) {
    const price = s.pots.price;
    for (const [kind, nm, desc] of [['hp', 'Health Potion', `Restores ${potionHeal(G.S)} life`], ['mp', 'Elixir', `Restores ${potionRes(G.S)} ${CLASSES[G.ch.cls].resName}`]]) { const r = el('div', 'row2'); r.style.margin = '10px 0'; r.innerHTML = `<div style="width:44px;height:44px">${potionIcon(kind)}</div><div style="flex:1"><b>${nm}</b> <span class="sub">(have ${G.ch.pots[kind]}/25)</span><div class="sub">${desc} · ${price} gold each</div></div>`; for (const n of [1, 5]) { const bt = el('button', '', `Buy ${n}`); bt.onclick = () => send({ k: 'shop', op: 'pot', t: kind, n }); r.appendChild(bt); } b.appendChild(r); }
  } else if (s.gamble) {
    b.appendChild(el('div', 'sub', '"Pay up and take your chances, friend. Could be junk. Could be a relic."'));
    const g = el('div', 'grid'); g.style.cssText = 'grid-template-columns:repeat(2,1fr);gap:6px;margin-top:8px'; b.appendChild(g);
    for (const [slot, price] of Object.entries(s.gamble)) { const bt = el('button', '', `${slot[0].toUpperCase() + slot.slice(1)} — ${price} g`); bt.disabled = G.ch.gold < price; bt.onclick = () => send({ k: 'shop', op: 'gamble', slot }); g.appendChild(bt); }
  }
}
function renderStash() {
  const p = UI.panels.stash; const b = body('stash'); b.innerHTML = '';
  b.appendChild(el('div', 'sub', 'Drag items between your pack and the stash, or double-click. The stash is safe — it keeps items between sessions.'));
  const g = el('div', 'grid'); g.style.cssText = 'grid-template-columns:repeat(8,42px);margin-top:8px'; b.appendChild(g);
  G.ch.stash.forEach((it, i) => { const c = cellFor(it); wireDrag(c, `stash:${i}`, it); onDropTo(c, `stash:${i}`); if (it) c.ondblclick = () => send({ k: 'stash', from: 'stash', i }); g.appendChild(c); });
  p.dataset.open = 1;
}
function renderTrade() {
  const t = UI.trade; const b = body('trade'); if (!t) return; b.innerHTML = '';
  UI.panels.trade.querySelector('h2 span').textContent = `Trade with ${t.with}`;
  const cols = el('div'); cols.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:12px'; b.appendChild(cols);
  const side = (who, data, mine) => {
    const d = el('div'); d.innerHTML = `<div class="sec">${mine ? 'Your offer' : esc(who) + "'s offer"} ${data.ok ? '<span class="c-good">✔ accepted</span>' : ''}</div>`;
    const g = el('div', 'grid'); g.style.cssText = 'grid-template-columns:repeat(4,42px);min-height:90px'; d.appendChild(g);
    for (const it of data.items) { const c = cellFor(it, { compare: !mine }); if (mine) c.onclick = () => send({ k: 'trade', op: 'rm', u: it.u }); g.appendChild(c); }
    if (mine) { wireDrag(g, '', null); onDropTo(g, 'trade:0'); g.style.border = '1px dashed #5a4a2e'; g.style.padding = '4px'; }
    if (mine) { const gi = el('input'); gi.type = 'number'; gi.min = 0; gi.max = G.ch.gold; gi.value = data.gold; gi.style.width = '110px'; gi.onchange = () => send({ k: 'trade', op: 'gold', n: +gi.value }); d.append(el('div', 'sub', 'Gold: '), gi); }
    else d.appendChild(el('div', '', `Gold: <span class="gold">${data.gold}</span>`));
    return d;
  };
  cols.append(side(G.ch.name, t.mine, true), side(t.with, t.theirs, false));
  const foot = el('div', 'row2'); foot.style.marginTop = '12px';
  const ok = el('button', '', t.mine.ok ? 'Accepted — click to retract' : 'Accept trade'); ok.onclick = () => send({ k: 'trade', op: 'ok' });
  const cn = el('button', '', 'Cancel'); cn.onclick = () => closePanel('trade');
  foot.append(el('span', 'sub', 'Drag items from your inventory into your offer. Any change resets both acceptances.'), ok, cn); b.appendChild(foot);
}

// ------------------------------------------------------------------ misc dialogs
function showBoard(m) {
  const b = body('board'); const p = UI.panels.board;
  let h = `<div class="sub">Slayers of Orvane, the Unlit King — ${m.bossKills} times felled.</div><div class="sec">Hall of Heroes</div>`;
  if (!m.hall.length) h += '<div class="sub">No one has yet relit the First Flame. Will it be you?</div>';
  for (const e of m.hall) h += `<div class="row2" style="border-bottom:1px solid #2a2030;padding:3px 0"><span>${e.names.map(esc).join(', ')}</span><span class="sub">avg Lv ${e.lvl} · ${Math.floor(e.dur / 60)}m${String(e.dur % 60).padStart(2, '0')}s</span></div>`;
  if (m.top?.length) { h += '<div class="sec">Most renowned</div>' + m.top.map((o, i) => `<div class="row2"><span>${i + 1}. <span style="color:${CLASSES[o.c]?.color}">${esc(o.n)}</span>${o.bk ? ' <small style="color:#ff8a2a">★ Slayer</small>' : ''}</span><span class="sub">Lv ${o.l}</span></div>`).join(''); }
  h += '<div class="sec">Heroes abroad</div>' + m.online.map((o) => `<div class="row2"><span style="color:${CLASSES[o.c]?.color}">${esc(o.n)}</span><span class="sub">Lv ${o.l}</span></div>`).join('');
  b.innerHTML = h; p.querySelector('h2 span').textContent = 'Hall of Heroes'; openPanel('board');
}
function showLore(m) { const b = body('board'); b.innerHTML = `<div style="font-size:15px;line-height:1.5">${esc(m.text)}</div>`; UI.panels.board.querySelector('h2 span').textContent = `${m.name} — ${m.role}`; openPanel('board'); }
function showInspect(m) {
  const b = body('insp'); UI.panels.insp.querySelector('h2 span').textContent = m.n;
  let h = `<div style="color:${CLASSES[m.c]?.color}">${CLASSES[m.c]?.title} · Level ${m.lv}</div><div class="sub">${m.kills} kills · Orvane slain ${m.bk || 0}×</div><div class="eqgrid" style="margin-top:10px"></div>`;
  b.innerHTML = h; const g = b.querySelector('.eqgrid');
  for (const row of EQ_LAYOUT) for (const slot of row) { const it = m.eq[slot]; const c = cellFor(it, { equipped: false, compare: false }); c.insertAdjacentHTML('beforeend', `<span class="lbl">${it ? '' : EQ_LABEL[slot]}</span>`); g.appendChild(c); }
  openPanel('insp');
}
function showWaypoints(fromId) {
  const b = body('wp'); b.innerHTML = '<div class="sub">Step through the lamp-stones to a place you have already found.</div>';
  for (const wp of G.wps) { const have = G.ch.wps.includes(wp.id); const bt = el('button', '', `${wp.name}${have ? '' : ' (undiscovered)'}`); bt.style.cssText = 'display:block;width:100%;margin:6px 0;text-align:left'; bt.disabled = !have || wp.id === fromId; bt.onclick = () => { send({ k: 'wp', id: wp.id }); closePanel('wp'); }; b.appendChild(bt); }
  openPanel('wp');
}
function playerMenu(id, x, y) {
  const e = G.ents.get(id); if (!e) return;
  const m = $('#ctxmenu'); m.innerHTML = '';
  m.appendChild(el('div', 'hd', `${esc(e.n)} <small>Lv ${e.lv}</small>`));
  const dead = e.fl & FLAG.DEAD;
  const items = dead ? [['Revive', () => { cancelMove(); IN.interact = null; send({ k: 'rv', id }); }]] : [];
  items.push(['Invite to party', () => send({ k: 'party', op: 'invite', id })], ['Trade', () => send({ k: 'trade', op: 'req', id })], ['Whisper', () => { openChat(); chatInput.value = `/w "${e.n}" `; }], ['Inspect', () => send({ k: 'inspect', id })]);
  for (const [t, f] of items) { const d = el('div', '', t); d.onclick = () => { m.classList.add('hidden'); f(); }; m.appendChild(d); }
  m.style.left = Math.min(innerWidth - 160, x) + 'px'; m.style.top = Math.min(innerHeight - 160, y) + 'px'; m.classList.remove('hidden');
}

// ------------------------------------------------------------------ guide / objectives
const GUIDE = [
  { id: 'gate', text: 'Walk out through the north gate of Candlewick (click the ground, or use WASD).', done: () => G.zone > 1 },
  { id: 'kill', text: 'Fight! Click monsters to attack. Defeat 5 of them.', done: () => (G.kills || 0) >= 5 },
  { id: 'loot', text: 'Pick up a dropped item — click its name label on the ground.', done: () => (G.itemsPicked || 0) >= 1 },
  { id: 'equip', text: 'Open your pack (I) and equip a better item — right-click it. Gear changes how you play.', done: () => (G.equips || 0) >= 1 || G.ch.level >= 4 },
  { id: 'skill', text: 'Spend your skill points (K): learn new skills, then pick a mod at rank 3.', done: () => unspentPoints(G.ch) === 0 && Object.keys(G.ch.ranks).length >= 3 },
  { id: 'lvl5', text: 'Reach level 5. Pick a talent at level 4 (K).', done: () => G.ch.level >= 5 },
  { id: 'wp', text: 'Follow the trail north to the Hollow Cross waypoint in the Gloamwood.', done: () => G.ch.wps.includes('wp_gloam') },
  { id: 'party', text: 'Better together: click another hero (or press P) to start a party. Groups earn bonus XP and loot.', done: () => G.party.id || G.ch.level >= 10 },
  { id: 'reach', text: 'Push on into the Sunken Reach, beyond the Hollow Cross.', done: () => G.zone >= 3 || G.ch.wps.includes('wp_reach') },
  { id: 'boss', text: 'Descend to the Unlit Throne and defeat Orvane, the Unlit King. Bring friends — and keep the braziers lit.', done: () => (G.ch.bossKills || 0) >= 1 },
];
let guideEl = null, guideIdx = 0;
export function guideObjective() {
  const cur = GUIDE[guideIdx]; if (!cur) return null;
  const map = { gate: [160, 447], wp: [210, 326], reach: [114, 192], boss: [160, 58] };
  return map[cur.id] || null;
}
export function updateGuide() {
  if (!G.ch || G.film) return;
  if (!guideEl) { guideEl = el('div'); guideEl.id = 'guide'; guideEl.style.cssText = 'position:absolute;left:12px;top:30px;width:250px;font-size:12.5px;line-height:1.35;pointer-events:none;color:#e9dfc8;text-shadow:0 1px 3px #000,0 0 6px #000'; $('#hud').appendChild(guideEl); }
  while (guideIdx < GUIDE.length && GUIDE[guideIdx].done()) guideIdx++;
  let cur = GUIDE[guideIdx];
  if (G.hunt && G.ch.level >= 3 && !(cur && cur.id === 'gate')) cur = { id: 'hunt', text: `A Hollow Hunt! ${G.hunt.name} (level ${G.hunt.lvl}) prowls ${ZONE_NAMES[G.hunt.zone]} — follow the gold star on your minimap. Bring friends for the loot.` };
  const html = cur ? `<div style="color:#e8b44c;font-size:11px;letter-spacing:2px">OBJECTIVE</div><div>▸ ${esc(cur.text)}</div>` : '<div style="color:#7be07a">All objectives complete — the Dusk is yours.</div>';
  if (guideEl._h !== html) { guideEl._h = html; guideEl.innerHTML = html; }
  guideEl.style.top = (G.party.id ? '30px' : '30px');
  const p = $('#party'); if (p) p.style.top = (guideEl.offsetHeight + 40) + 'px';
}
// ------------------------------------------------------------------ init & hooks
export function initUI() {
  buildHud();
  panel('inv', 'Inventory'); panel('char', 'Character'); panel('skills', 'Skills & Talents'); panel('party', 'Party'); panel('help', 'How to play'); panel('menu', 'Menu');
  panel('shop', 'Shop'); panel('stash', 'Stash'); panel('trade', 'Trade'); panel('board', 'Notice'); panel('insp', 'Inspect'); panel('wp', 'Waypoints');
  UI.panels.stash.style.cssText = 'left:50%;top:9%;transform:translateX(-50%);width:420px';
  const rr = el('div'); rr.id = 'toasts'; document.body.appendChild(rr); const bn = el('div'); bn.id = 'banner'; document.body.appendChild(bn);
  on('ui:toggle', (id) => togglePanel(id)); on('ui:chat', openChat);
  on('ui:escape', () => { const open = Object.keys(UI.panels).filter(isOpen); if ($('#mmbig')) { closeBigMap(); return; } if (open.length) closePanel(open[open.length - 1]); else togglePanel('menu'); });
  on('ui:closeMenus', () => { $('#ctxmenu').classList.add('hidden'); });
  on('ui:player', playerMenu); on('ui:waypoints', showWaypoints); on('ui:map', toggleBigMap);
  on('toast', toast); on('banner', banner);
  on('ch', (m) => { if (m.level && G.hasWelcomeLvl && m.level > G.lastLevel) toast(`Level ${m.level}! Press K to spend skill points.`); if (m.level) { G.lastLevel = m.level; G.hasWelcomeLvl = true; } if (m.eq && G.hasEq) G.equips = (G.equips || 0) + 1; G.hasEq = true; refreshOpen(); }); on('party', () => { if (isOpen('party')) renderParty(); });
  on('welcome', () => { chatLog.innerHTML = ''; guideIdx = 0; G.hasEq = false; G.lastLevel = G.ch.level; G.hasWelcomeLvl = true; setTimeout(() => banner('Candlewick', '#ffe9a8'), 700); if (!G.film) { setTimeout(() => { addChat(['Tip: left-click moves, attacks and picks things up; right-click casts your second skill; 1–4 cast the others; Q/E drink potions.'], 'c-sys'); addChat(['Tip: I = pack, K = skills & talents, P = party, H = help. Click other heroes to invite or trade with them.'], 'c-sys'); }, 1200); } });
  on('srv:chat', chatLine);
  on('srv:msg', (m) => { addChat([m.t], m.c ? 'c-' + m.c : 'c-sys'); if (m.c === 'boss') banner(m.t.length > 60 ? m.t.slice(0, 60) + '…' : m.t, '#c89aff'); });
  on('srv:sys', (m) => addChat([m.t], 'c-sys'));
  on('err', (m) => { if (!$('#login').classList.contains('hidden')) return; toast(m.t); addChat([m.t], 'c-bad'); Sound.sfx('ui_error'); });
  on('srv:kill', (m) => { G.kills = (G.kills || 0) + 1; G.ch.kills = (G.ch.kills || 0) + 1; });
  on('srv:snd', (m) => Sound.sfx(m.s));
  on('picked', (m, d) => {
    if (m.g) { Sound.sfx('coin'); return; } if (m.p) { Sound.sfx('pickup_common'); return; }
    if (d && d.it) { G.itemsPicked = (G.itemsPicked || 0) + 1; Sound.sfx(['pickup_common', 'pickup_magic', 'pickup_rare', 'pickup_relic'][d.it.r]); addChat(['You found ', { t: d.it.n, c: RARITY[d.it.r].color, b: 1, item: d.it }, d.it.r >= 2 ? '!' : '.']); if (d.it.r === 3) banner('RELIC FOUND', '#ff8a2a'); }
  });
  on('drop+', (d) => { if (d.it) Sound.sfx(['drop_common', 'drop_magic', 'drop_rare', 'drop_relic'][d.it.r], { x: d.x, y: d.y }); });
  on('srv:gambled', (m) => { addChat(['The gambler hands you ', { t: m.it.n, c: RARITY[m.it.r].color, b: 1, item: m.it }, '.']); toast(m.it.n); });
  on('srv:pinv', (m) => showInvite(`${m.n} invites you to a party`, () => send({ k: 'party', op: 'accept', id: m.from }), () => send({ k: 'party', op: 'decline', id: m.from })));
  on('srv:trq', (m) => showInvite(`${m.n} wants to trade`, () => send({ k: 'trade', op: 'accept' }), () => send({ k: 'trade', op: 'decline' })));
  on('srv:trade', (m) => { if (m.close) { UI.trade = null; if (isOpen('trade')) { UI.panels.trade.classList.add('hidden'); } toast(m.why || 'Trade closed'); if (m.done) Sound.sfx('trade_done'); return; } const first = !UI.trade; UI.trade = m; if (first) { Sound.sfx('trade_open'); UI.panels.trade.classList.remove('hidden'); if (!isOpen('inv')) openPanel('inv'); } renderTrade(); });
  on('srv:shop', (m) => { UI.shop = m; UI.openShopNpc = m.npc; UI.panels.shop.classList.remove('hidden'); renderShop(); if (!isOpen('inv')) openPanel('inv'); Sound.sfx('ui_open'); });
  on('srv:stash', () => { UI.panels.stash.classList.remove('hidden'); renderStash(); if (!isOpen('inv')) openPanel('inv'); });
  on('srv:board', showBoard); on('srv:lore', showLore); on('srv:insp', showInspect);
  on('srv:shrine', () => { toast('The shrine restores you.'); const b = body('menu'); void b; });
  on('srv:party', () => {});
  on('died', () => showDead()); on('srv:dead', () => showDead());
  on('disconnected', (was) => { if (!was) return; $('#conn').classList.remove('hidden'); $('#conn').textContent = G.noReconnect ? 'Disconnected' : 'Connection lost — reconnecting…'; });
  on('welcome', () => { $('#conn').classList.add('hidden'); hideDead(); });
  on('kicked', (m) => { $('#conn').classList.remove('hidden'); $('#conn').textContent = m.t || 'Disconnected'; });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('#ctxmenu') && !e.target.closest('#game')) $('#ctxmenu').classList.add('hidden'); });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) Sound.sfx('ui_click'); });
  try { const v = JSON.parse(localStorage.getItem('candlewick.vol') || 'null'); if (v) { Sound._vol = v; Sound.setVolumes(v); } } catch {}
  // block game input when the pointer is over UI
  document.addEventListener('mousemove', (e) => { IN.uiBlocked = !!e.target.closest('.panel,#hud .bar,.minimap,.topbtns,#chat'); });
  // shop auto-close when walking away
  setInterval(() => { if (UI.openShopNpc && isOpen('shop')) { const n = G.npcs.find((x) => x.id === UI.openShopNpc); if (n && Math.hypot(n.x - Pred.x, n.y - Pred.y) > 9) { closePanel('shop'); UI.openShopNpc = null; } } if (isOpen('stash')) { const n = G.npcs.find((x) => x.stash); if (n && Math.hypot(n.x - Pred.x, n.y - Pred.y) > 10) closePanel('stash'); } }, 500);
  let partySig = ''; setInterval(() => { if (!isOpen('party')) return; const sig = JSON.stringify([G.party.m.map((m) => [m.id, m.lv, G.party.leader]), [...G.ents.values()].filter((e) => e.k === 'p').map((e) => e.id).sort()]); if (sig !== partySig && !UI.panels.party.matches(':hover')) { partySig = sig; renderParty(); } }, 1200);
}
function showInvite(text, yes, no) {
  document.querySelector('#invite')?.remove();
  const d = el('div'); d.id = 'invite'; d.innerHTML = `<span>${esc(text)}</span>`; const a = el('button', '', 'Accept'), b = el('button', '', 'Decline'); a.onclick = () => { d.remove(); yes(); }; b.onclick = () => { d.remove(); no(); }; d.append(a, b); document.body.appendChild(d); Sound.sfx('party_invite'); setTimeout(() => d.remove(), 28000);
}
let deadEl = null, deadT = 0;
function showDead() {
  if (deadEl) return; deadEl = el('div'); deadEl.id = 'dead'; deadEl.innerHTML = '<h1>You have fallen</h1><div class="sub" style="margin:10px 0 20px;font-size:15px">Wait for an ally to revive you, or return to Candlewick.</div>'; const b = el('button', '', 'Return to Candlewick'); b.style.cssText = 'font-size:18px;padding:10px 24px'; b.disabled = true; b.onclick = () => { send({ k: 'respawn' }); }; deadEl.appendChild(b); document.body.appendChild(deadEl); deadT = nowMs();
  setTimeout(() => { b.disabled = false; }, 2200);
}
function hideDead() { if (deadEl) { deadEl.remove(); deadEl = null; } }
export function updateDeadState() { if (deadEl && !(G.me.fl & FLAG.DEAD)) hideDead(); else if (!deadEl && (G.me.fl & FLAG.DEAD) && G.joined) showDead(); }
function toggleBigMap() { if ($('#mmbig')) return closeBigMap(); const d = el('div', 'mm-big'); d.id = 'mmbig'; d.innerHTML = '<div class="row2"><b style="color:#e8b44c">World map</b><span class="sub">M or Esc to close · white dot = you · cyan = waypoints</span></div><canvas id="mmbigc" width="1000" height="900"></canvas>'; document.body.appendChild(d); d.onclick = closeBigMap; drawMinimap(true); UI.mmBig = true; }
function closeBigMap() { $('#mmbig')?.remove(); UI.mmBig = false; }
export function updateBigMap() { if (UI.mmBig) drawMinimap(true); }
export function showHud(on_) { $('#hud').classList.toggle('hidden', !on_); }
