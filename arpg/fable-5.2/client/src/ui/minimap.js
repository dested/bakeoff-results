// Minimap (top right), zone label, quest tracker, and the big world map panel.
import { ZONES, QUESTS, ST, RARITY_COLOR } from '../../../shared/defs.js';
import { hash2 } from '../../../shared/util.js';
import { ui, h, setText, setShow, setW, makePanel, togglePanel, bindTip, textTip, classColor } from './core.js';

let G, off = null, mm, mctx, big, bctx, bigScale = 2;
const el = {};
let mmT = 0, bigT = 0;
const PX = 2; // offscreen pixels per tile
const MM = 212, MM_TILES = 62;

// moody palette per tile type (index = T.*)
const PAL = [
  [9, 8, 10], [44, 47, 36], [96, 78, 54], [78, 73, 66], [30, 42, 34], [20, 40, 60], [60, 60, 70], [150, 142, 128],
  [20, 44, 28], [96, 72, 42], [128, 96, 54], [84, 38, 34], [58, 50, 38], [92, 88, 80], [112, 112, 130], [165, 162, 172], [255, 140, 50],
];

function buildOffscreen() {
  const w = G.world, W = w.W, H = w.H;
  const c = document.createElement('canvas'); c.width = W * PX; c.height = H * PX;
  const x = c.getContext('2d');
  const img = x.createImageData(W * PX, H * PX); const d = img.data;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const t = w.tiles[ty * W + tx]; const p = PAL[t] || PAL[0];
    // edge highlight where walkable ground meets cliff, so the playable shape reads clearly
    let edge = 0;
    if (t !== 0 && (tx > 0 && w.tiles[ty * W + tx - 1] === 0 || tx < W - 1 && w.tiles[ty * W + tx + 1] === 0 || ty > 0 && w.tiles[(ty - 1) * W + tx] === 0 || ty < H - 1 && w.tiles[(ty + 1) * W + tx] === 0)) edge = 26;
    for (let oy = 0; oy < PX; oy++) for (let ox = 0; ox < PX; ox++) {
      const n = (hash2(tx * PX + ox, ty * PX + oy, 7) - 0.5) * (t === 0 ? 5 : 16) + edge;
      const i = ((ty * PX + oy) * W * PX + tx * PX + ox) * 4;
      d[i] = Math.max(0, Math.min(255, p[0] + n)); d[i + 1] = Math.max(0, Math.min(255, p[1] + n)); d[i + 2] = Math.max(0, Math.min(255, p[2] + n)); d[i + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  // warm pools of light where the world has lamps
  x.globalCompositeOperation = 'lighter';
  for (const l of w.lights) {
    const r = l.r * PX * 0.7; const g = x.createRadialGradient(l.x * PX, l.y * PX, 0, l.x * PX, l.y * PX, r);
    const cr = (l.c >> 16) & 255, cg = (l.c >> 8) & 255, cb = l.c & 255;
    g.addColorStop(0, `rgba(${cr},${cg},${cb},${l.k === 'hearth' ? 0.5 : 0.28})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(l.x * PX - r, l.y * PX - r, r * 2, r * 2);
  }
  x.globalCompositeOperation = 'source-over';
  return c;
}

export function initMinimap(g) {
  G = g;
  off = buildOffscreen();
  el.tr = h('div', 'lh-tr');
  el.mm = h('div', 'lh-mm');
  mm = document.createElement('canvas'); mm.width = mm.height = MM * 2; mctx = mm.getContext('2d');
  el.mm.append(mm);
  el.mm.addEventListener('click', () => togglePanel('map'));
  bindTip(el.mm, () => textTip(ZONES[G.zone] ? ZONES[G.zone].name : 'Map', ['Click or press M for the world map.']));
  el.zn = h('div', 'lh-zn');
  el.quest = h('div', 'lh-quest');
  el.qt = h('div', 'qt'); el.qx = h('div', 'qx'); el.qp = h('div', 'qp'); el.qbar = h('div', 'qbar'); el.qbf = h('i'); el.qbar.append(el.qbf);
  el.qd = h('div', 'qd');
  el.quest.append(el.qt, el.qx, el.qp, el.qbar, el.qd);
  el.tr.append(el.mm, el.zn, el.quest);
  ui.root.append(el.tr);

  // world map panel
  const p = makePanel('map', 'The Road North', { render: () => { layoutBig(); drawBig(); } });
  el.wrap = h('div', 'lh-mapwrap');
  big = document.createElement('canvas'); bctx = big.getContext('2d');
  el.wrap.append(big);
  el.labels = [];
  const zy = [410, 326, 208, 124, 30];
  ZONES.forEach((z, i) => {
    const l = h('div', 'lh-maplabel ' + (i % 2 ? 'l' : 'r'), z.name, h('small', null, z.lvl[1] ? `levels ${z.lvl[0]}${z.lvl[1] !== z.lvl[0] ? '–' + z.lvl[1] : ''} · ${z.sub}` : z.sub));
    l._y = zy[i]; el.labels.push(l); el.wrap.append(l);
  });
  p.body.style.padding = '0'; p.body.style.overflow = 'visible';
  p.body.append(el.wrap);
}

function layoutBig() {
  const w = G.world;
  const vh = window.innerHeight / ui.zoom;
  bigScale = Math.max(1.2, Math.min(2.3, (vh - 120) / w.H));
  const cw = Math.round(w.W * bigScale), ch = Math.round(w.H * bigScale);
  if (big.width !== cw || big.height !== ch) { big.width = cw; big.height = ch; big.style.width = cw + 'px'; big.style.height = ch + 'px'; }
  for (const l of el.labels) l.style.top = Math.round(l._y * bigScale - 12) + 'px';
}

function dot(x, px, py, r, fill, stroke) { x.beginPath(); x.arc(px, py, r, 0, 6.2832); x.fillStyle = fill; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1.5; x.stroke(); } }
function diamond(x, px, py, r, fill, stroke) { x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r * 0.7, py); x.lineTo(px, py + r); x.lineTo(px - r * 0.7, py); x.closePath(); x.fillStyle = fill; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1.2; x.stroke(); } }

// ---- where the current quest wants you to go ----
let obj = null, objT = -9, objKey = '';
function objective() {
  const c = G.char, me = G.me, q = c && c.quest ? QUESTS[c.quest.i] : null;
  if (!q || !me) { obj = null; objKey = ''; return null; }
  const key = q.id;
  if (key === objKey && G.now - objT < 2) return obj;
  objKey = key; objT = G.now;
  const w = G.world;
  if (q.type === 'reach') obj = w.pois.waypoints.find((p) => p.id === q.target) || null;
  else if (q.type === 'boss') obj = w.pois.arena;
  else {
    let best = null, bd = 1e18;
    for (const cp of w.camps) {
      if (q.type === 'elite' ? !cp.elite : (q.target && q.target !== 'any' && !cp.mobs.some((m) => m[0] === q.target))) continue;
      const d = (cp.x - me.x) * (cp.x - me.x) + (cp.y - me.y) * (cp.y - me.y);
      if (d < bd) { bd = d; best = cp; }
    }
    obj = best;
  }
  return obj;
}
// the point to walk toward right now: inside the walls that is the gate, not a straight line through them
function navPoint(ob) {
  const me = G.me, w = G.world;
  if (ob && w.inTown(me.x, me.y) && !w.inTown(ob.x, ob.y)) return { x: w.pois.outside.x, y: w.pois.outside.y, gate: true };
  return ob;
}
const COMPASS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
const GLYPH = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
const oct = (a) => ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
function directionText() {
  const ob = objective(), me = G.me; if (!ob || !me) return '';
  const nav = navPoint(ob);
  const dx = nav.x - me.x, dy = nav.y - me.y, d = Math.hypot(dx, dy);
  if (!nav.gate && d < 9) return '◆ It is here — look around you';
  // the camera is turned 45°: screen right = world (+x, −y), screen down = world (+x, +y)
  const glyph = GLYPH[oct(Math.atan2(-(dx + dy), dx - dy))];
  const comp = COMPASS[oct(Math.atan2(-dy, dx))];
  return nav.gate ? `${glyph} Out through the Cinder Gate, ${Math.round(d)} paces ${comp}` : `${glyph} ${Math.round(d)} paces ${comp}`;
}

function drawMini() {
  const me = G.me; if (!me) return;
  const S = MM * 2, sc = S / MM_TILES, c = S / 2, x = mctx;
  x.fillStyle = '#070606'; x.fillRect(0, 0, S, S);
  x.imageSmoothingEnabled = true;
  // turned 45° like the camera, so "up" on the minimap is "up" on the screen
  const R = MM_TILES * 0.72;
  x.save(); x.translate(c, c); x.rotate(Math.PI / 4);
  x.drawImage(off, (me.x - R) * PX, (me.y - R) * PX, 2 * R * PX, 2 * R * PX, -R * sc, -R * sc, 2 * R * sc, 2 * R * sc);
  x.restore();
  const K = Math.SQRT1_2 * sc;
  const P = (ex, ey) => { const dx = ex - me.x, dy = ey - me.y; return [c + (dx - dy) * K, c + (dx + dy) * K]; };
  const rim = (px, py, lim) => { let dx = px - c, dy = py - c; const d = Math.hypot(dx, dy); if (d > lim) return [c + (dx * lim) / d, c + (dy * lim) / d, true, Math.atan2(dy, dx)]; return [px, py, false, 0]; };
  const wps = (G.char && G.char.wps) || [];
  for (const w of G.world.pois.waypoints) { const [px, py] = P(w.x, w.y); if (Math.hypot(px - c, py - c) > c + 10) continue; const on = wps.includes(w.id); diamond(x, px, py, 9, on ? '#8fe8ff' : '#3a5560', on ? '#e8fbff' : '#111'); }
  const partyIds = new Set(); if (G.party) for (const m of G.party.members) partyIds.add(m.id);
  for (const e of G.entities.values()) {
    if (e.id === G.myId) continue;
    const [px, py] = P(e.x, e.y);
    if (e.k === 'm') { if (e.st & ST.DEAD) continue; if (e.el === 3) dot(x, px, py, 9, '#ff7a2a', '#fff0c0'); else if (e.el === 2) dot(x, px, py, 6, '#ffcf4a', '#7a2a0a'); else dot(x, px, py, e.el === 1 ? 4 : 3.4, e.el === 1 ? '#ff7a5a' : '#d8352a'); }
    else if (e.k === 'p') { if (partyIds.has(e.id)) dot(x, px, py, 6, classColor(e.c), '#fff'); else dot(x, px, py, 4.5, '#cfe8d0', '#1a2a1c'); }
    else if (e.k === 'n') dot(x, px, py, 5, '#ffd75a', '#3a2a08');
    else if (e.k === 'l' && e.it && e.it.rar >= 2) diamond(x, px, py, 6, RARITY_COLOR[e.it.rar], '#000');
  }
  // party members out of view: pin to the rim
  if (G.party) for (const m of G.party.members) {
    if (m.id === G.myId || G.entities.has(m.id)) continue;
    const pp = G.partyPos.get(m.id); if (!pp) continue;
    const [px, py] = P(pp.x, pp.y); const [qx, qy] = rim(px, py, c - 14);
    dot(x, qx, qy, 6, classColor(m.cls), '#fff');
  }
  // quest objective: gold diamond, or an arrow on the rim when it is off the minimap
  const ob = objective();
  if (ob) {
    const nav = navPoint(ob);
    const [px, py] = P(nav.x, nav.y); const [qx, qy, out, a] = rim(px, py, c - 18);
    if (out) {
      x.save(); x.translate(qx, qy); x.rotate(a);
      x.beginPath(); x.moveTo(15, 0); x.lineTo(-8, -10); x.lineTo(-3, 0); x.lineTo(-8, 10); x.closePath(); x.fillStyle = '#ffcf4a'; x.fill(); x.strokeStyle = '#3a2208'; x.lineWidth = 2; x.stroke();
      x.restore();
    } else {
      const pulse = 12 + Math.sin(G.now * 4) * 3;
      x.beginPath(); x.arc(px, py, pulse, 0, 6.2832); x.strokeStyle = 'rgba(255,207,74,.7)'; x.lineWidth = 2; x.stroke();
      diamond(x, px, py, 9, '#ffcf4a', '#3a2208');
    }
  }
  // me
  x.save(); x.translate(c, c); x.rotate((me.f || 0) + Math.PI / 4);
  x.beginPath(); x.moveTo(11, 0); x.lineTo(-7, -7); x.lineTo(-3, 0); x.lineTo(-7, 7); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.stroke();
  x.restore();
}

function drawBig() {
  const me = G.me, x = bctx, s = bigScale;
  x.imageSmoothingEnabled = true;
  x.drawImage(off, 0, 0, off.width, off.height, 0, 0, big.width, big.height);
  x.fillStyle = 'rgba(10,6,4,.18)'; x.fillRect(0, 0, big.width, big.height);
  const wps = (G.char && G.char.wps) || [];
  x.font = '12px Georgia, serif'; x.textAlign = 'center';
  for (const w of G.world.pois.waypoints) {
    const on = wps.includes(w.id);
    diamond(x, w.x * s, w.y * s, 7, on ? '#8fe8ff' : '#44565c', on ? '#fff' : '#000');
  }
  if (G.party) for (const m of G.party.members) {
    if (m.id === G.myId) continue;
    const e = G.entities.get(m.id) || G.partyPos.get(m.id); if (!e) continue;
    dot(x, e.x * s, e.y * s, 5, classColor(m.cls), '#fff');
    x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.strokeText(m.name, e.x * s, e.y * s - 9); x.fillText(m.name, e.x * s, e.y * s - 9);
  }
  const ob = objective();
  if (ob) { const r = 11 + Math.sin(G.now * 4) * 3; x.beginPath(); x.arc(ob.x * s, ob.y * s, r, 0, 6.2832); x.strokeStyle = 'rgba(255,207,74,.8)'; x.lineWidth = 2; x.stroke(); diamond(x, ob.x * s, ob.y * s, 8, '#ffcf4a', '#3a2208'); }
  if (me) {
    const pulse = 5 + Math.sin(G.now * 5) * 2;
    x.beginPath(); x.arc(me.x * s, me.y * s, pulse + 6, 0, 6.2832); x.strokeStyle = 'rgba(255,230,170,.75)'; x.lineWidth = 1.5; x.stroke();
    dot(x, me.x * s, me.y * s, 4.5, '#fff', '#c2361a');
  }
  const cur = G.zone | 0;
  el.labels.forEach((l, i) => l.classList.toggle('cur', i === cur));
}

function updateQuest() {
  const c = G.char;
  const q = c && c.quest ? QUESTS[c.quest.i] : null;
  if (!c || (ui.panels.inv && ui.panels.inv.open)) { setShow(el.quest, false, 'block'); return; }
  setShow(el.quest, true, 'block');
  { const dir = q ? directionText() : ''; setShow(el.qd, !!dir, 'block'); setText(el.qd, dir); }
  if (!q) { setText(el.qt, 'The Vigil Continues'); setText(el.qx, 'Oruun is dead. He will not stay dead. Hunt, gather, and keep the fire fed.'); setShow(el.qp, false, 'block'); setShow(el.qbar, false, 'block'); return; }
  setText(el.qt, q.title); setText(el.qx, q.text);
  const N = q.n || 0;
  setShow(el.qp, N > 0, 'block'); setShow(el.qbar, N > 0, 'block');
  if (N > 0) { const n = Math.min(N, c.quest.n | 0); setText(el.qp, `${n} / ${N}`); setW(el.qbf, (n / N) * 100); }
}

export function updateMinimap(dt) {
  const on = !!(G.joined && G.me);
  setShow(el.tr, on, 'flex');
  if (!on) return;
  mmT -= dt;
  if (mmT <= 0) { mmT = 0.1; drawMini(); setText(el.zn, ZONES[G.zone] ? ZONES[G.zone].name : ''); updateQuest(); }
  if (ui.panels.map.open) { bigT -= dt; if (bigT <= 0) { bigT = 0.2; drawBig(); } }
}
