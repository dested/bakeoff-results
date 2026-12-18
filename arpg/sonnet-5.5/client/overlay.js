// 2D overlay canvas: nameplates, health bars, loot labels, damage numbers, chat bubbles.
import { G, nowMs, FLAG } from './state.js';
import { project } from './render.js';
import { E } from './entities.js';
import { FX } from './fx.js';
import { RARITY } from '../shared/consts.js';
import { getMap } from '../shared/map.js';
import { CLASSES } from '../shared/game/classes.js';
import { MONSTERS, ELITE_AFFIXES } from '../shared/game/monsters.js';
import { guideObjective } from './ui.js';

export const OV = { canvas: null, ctx: null, w: 0, h: 0, dpr: 1, hits: [], hover: null, showLoot: true, bubbles: new Map(), interactables: [] };
export function initOverlay(canvas) {
  OV.canvas = canvas; OV.ctx = canvas.getContext('2d');
  const rs = () => { const p = canvas.parentElement; OV.dpr = Math.min(window.devicePixelRatio || 1, 2); OV.w = p.clientWidth; OV.h = p.clientHeight; canvas.width = OV.w * OV.dpr; canvas.height = OV.h * OV.dpr; canvas.style.width = OV.w + 'px'; canvas.style.height = OV.h + 'px'; };
  rs(); window.addEventListener('resize', rs);
}
const FONT = '"Palatino Linotype", Palatino, Georgia, serif';
function text(ctx, s, x, y, color, size = 13, weight = 600, align = 'center', stroke = 'rgba(8,4,16,0.92)') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.lineWidth = Math.max(2.5, size * 0.28); ctx.strokeStyle = stroke; ctx.lineJoin = 'round';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function bar(ctx, x, y, w, h, frac, fg, bg = 'rgba(10,4,16,0.8)', border = 'rgba(0,0,0,0.9)') {
  ctx.fillStyle = border; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, Math.max(1, h * 0.35));
}
const PARTY_COL = '#7fd8ff';
let maskRects = [], maskT = 0;
function updateMask(now) {
  if (now - maskT < 400) return; maskT = now; maskRects = [];
  for (const sel of ['.minimap', '#chat', '#hud .bar', '.topbtns', '#party', '#guide', '#bossbar', '#targetbar']) {
    const e = document.querySelector(sel); if (!e || e.classList.contains('hidden')) continue;
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    maskRects.push([r.left, r.top, r.width, r.height]);
  }
}
const plateRects = [];
function plateY(sx, sy, w) { // nudge a nameplate down until it no longer overlaps another one
  for (let k = 0; k < 4; k++) { let hit = false; for (const p of plateRects) if (Math.abs(p[0] - sx) < (p[2] + w) / 2 && Math.abs(p[1] - sy) < 26) { sy = p[1] + 26; hit = true; break; } if (!hit) break; }
  plateRects.push([sx, sy, w]); return sy;
}
export function drawOverlay(now, mouse) {
  const ctx = OV.ctx; if (!ctx) return;
  ctx.setTransform(OV.dpr, 0, 0, OV.dpr, 0, 0);
  ctx.clearRect(0, 0, OV.w, OV.h);
  OV.hits.length = 0; plateRects.length = 0;
  updateMask(now);
  ctx.save();
  if (maskRects.length) { ctx.beginPath(); ctx.rect(0, 0, OV.w, OV.h); for (const r of maskRects) ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip('evenodd'); }
  const partyIds = new Set(G.party.m.map((m) => m.id));
  // ---- monsters
  for (const e of G.ents.values()) {
    if (!e.model) continue;
    const hh = (e.model.height || 1.8) * (e.sc || 1);
    if (e.k === 'm') {
      if (e.st === 7 || e.st === 10) continue;
      let [sx, sy] = project(e.rx, e.ry, hh + 0.35);
      if (sx < -60 || sx > OV.w + 60 || sy < -40 || sy > OV.h + 60) continue;
      if (e.el || e.ld) sy = plateY(sx, sy, 110);
      const def = MONSTERS[e.d];
      const isTarget = G.target === e.id;
      const hurt = e.hp < e.mh;
      const boss = def?.boss;
      const hover = OV.hover && OV.hover.type === 'm' && OV.hover.id === e.id;
      if (boss) continue; // boss has its own bar
      const w = e.el || e.ld ? 74 : 46;
      if (hurt || isTarget || hover || e.el || e.ld) bar(ctx, sx - w / 2, sy, w, 6, e.hp / e.mh, e.el ? (e.ec || '#e0a030') : '#c8362e');
      if (e.el || e.ld || isTarget || hover) text(ctx, e.n, sx, sy - 4, e.el ? (e.ec || '#ffd24a') : (e.ld ? '#ffe9a0' : '#f0e8e0'), e.el ? 14 : 12);
      if (FX.marks.has(e.id)) { const t = nowMs() * 0.004; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy - 22, 9 + Math.sin(t * 3) * 1.5, 0, 6.28); ctx.moveTo(sx - 13, sy - 22); ctx.lineTo(sx + 13, sy - 22); ctx.moveTo(sx, sy - 35); ctx.lineTo(sx, sy - 9); ctx.stroke(); }
      if (e.flags & 8) { ctx.fillStyle = '#6fb7ff'; ctx.fillRect(sx - w / 2, sy - 3, w, 2); }
      OV.hits.push({ kind: 'ent', id: e.id, type: 'm', x: sx, y: sy + 20, r: Math.max(24, 18 * (e.sc || 1) * (def?.rad || 0.5) * 1.6), pri: 1 });
    } else {
      let [sx, sy] = project(e.rx, e.ry, hh + 0.5);
      if (sx < -60 || sx > OV.w + 60 || sy < -40 || sy > OV.h + 60) continue;
      const party = partyIds.has(e.id);
      const cls = CLASSES[e.c];
      const dead = e.fl & FLAG.DEAD;
      sy = plateY(sx, sy, 90);
      text(ctx, e.n + (dead ? ' ✝' : ''), sx, sy, dead ? '#9a9' : party ? PARTY_COL : '#f4ead8', 12, 600);
      text(ctx, `${cls ? cls.name : ''} ${e.lv}${e.sl ? '  ★' : ''}`, sx, sy + 12, e.sl ? '#ffb060' : (cls?.color || '#bbb'), 10, 500);
      if (party) bar(ctx, sx - 23, sy + 17, 46, 4, e.hp / e.mh, '#58c868');
      const b = OV.bubbles.get(e.id); if (b) drawBubble(ctx, b, sx, sy - 14, now);
      OV.hits.push({ kind: 'ent', id: e.id, type: 'p', x: sx, y: sy + 24, r: dead ? 34 : 26, pri: 2, dead: !!dead });
    }
  }
  // ---- me
  if (E.my) {
    const [sx, sy] = project(E.my.rx, E.my.ry, (E.my.model.height || 1.8) + 0.4);
    const b = OV.bubbles.get(G.id); if (b) drawBubble(ctx, b, sx, sy - 6, now);
    text(ctx, G.ch.name, sx, sy + 2, G.film ? '#fff' : '#bff0c8', 11, 600);
  }
  // ---- npcs
  for (const n of E.npcModels) {
    const [sx, sy] = project(n.n.x, n.n.y, (n.model.height || 1.8) + 0.5);
    text(ctx, n.n.name, sx, sy, '#ffe9a8', 13); text(ctx, n.n.role, sx, sy + 12, '#c8b890', 10, 500);
    OV.hits.push({ kind: 'npc', id: n.n.id, x: sx, y: sy + 28, r: 34, pri: 3 });
  }
  for (const n of G.npcs) if (n.stash || n.board || n.shrine) {
    const [sx, sy] = project(n.x, n.y, 2.6);
    text(ctx, n.name, sx, sy, '#ffe9a8', 13); text(ctx, n.role, sx, sy + 12, '#c8b890', 10, 500);
    OV.hits.push({ kind: 'npc', id: n.id, x: sx, y: sy + 22, r: 40, pri: 3 });
  }
  for (const c of getMap().chests) {
    if (Math.hypot(c.x - G.me.x, c.y - G.me.y) > 36) continue;
    const [sx, sy] = project(c.x, c.y, 1.6); const open = (G.chestOpen?.[c.id] || 0) > nowMs();
    text(ctx, open ? 'Lantern Cache (empty)' : 'Lantern Cache', sx, sy, open ? '#8a8070' : '#ffe08a', 12, 600);
    const [hx, hy] = project(c.x, c.y, 0.6); OV.hits.push({ kind: 'chest', id: c.id, x: hx, y: hy, r: 32, pri: 3 });
  }
  for (const wp of G.wps) { if (!G.ch.wps.includes(wp.id) && wp.id !== 'wp_town') { const [sx, sy] = project(wp.x, wp.y, 3.5); if (Math.hypot(wp.x - G.me.x, wp.y - G.me.y) < 40) text(ctx, 'Waypoint', sx, sy, '#7fe0e8', 11, 500); } else { const [sx, sy] = project(wp.x, wp.y, 3.6); text(ctx, wp.name, sx, sy, '#8feaf0', 12, 500); } const [hx, hy] = project(wp.x, wp.y, 1.4); OV.hits.push({ kind: 'wp', id: wp.id, x: hx, y: hy, r: 34, pri: 3 }); }
  // ---- loot labels
  if (OV.showLoot) {
    const labels = [];
    for (const d of G.drops.values()) {
      const [sx, sy] = project(d.x, d.y, 0.55);
      if (sx < -80 || sx > OV.w + 80 || sy < -30 || sy > OV.h + 30) continue;
      let name, col, small = false;
      if (d.it) { name = d.it.n; col = RARITY[d.it.r].color; }
      else if (d.g) { name = `${d.g} gold`; col = '#ffd56a'; small = true; }
      else { name = d.p === 'mp' ? 'Elixir' : 'Health Potion'; col = d.p === 'mp' ? '#8ab8ff' : '#ff8a8a'; small = true; }
      labels.push({ d, sx, sy, name, col, small });
    }
    labels.sort((a, b) => a.sy - b.sy);
    const placed = [];
    ctx.font = `600 12px ${FONT}`;
    for (const l of labels) {
      const w = ctx.measureText(l.name).width + 12, h = 17;
      let x = l.sx - w / 2, y = l.sy - 8;
      for (let k = 0; k < 6; k++) { let hit = false; for (const p of placed) if (x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y) { hit = true; y = p.y + p.h + 1; break; } if (!hit) break; }
      placed.push({ x, y, w, h });
      const hover = OV.hover && OV.hover.type === 'd' && OV.hover.id === l.d.id;
      ctx.fillStyle = hover ? 'rgba(60,40,20,0.95)' : (l.small ? 'rgba(12,8,20,0.62)' : 'rgba(12,8,20,0.82)');
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = l.col; ctx.globalAlpha = l.small ? 0.45 : 0.95; ctx.lineWidth = hover ? 2 : 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.globalAlpha = 1;
      ctx.fillStyle = l.col; ctx.textAlign = 'center'; ctx.font = `${l.small ? 500 : 700} ${l.small ? 11 : 12}px ${FONT}`; ctx.fillText(l.name, x + w / 2, y + 12.5);
      OV.hits.push({ kind: 'drop', id: l.d.id, x: x + w / 2, y: y + h / 2, rect: [x, y, w, h], pri: 0 });
    }
  }
  // ---- objective compass: a pulsing marker (or an edge arrow) towards the current objective
  if (!G.film) {
    const ob = guideObjective();
    if (ob && Math.hypot(ob[0] - G.me.x, ob[1] - G.me.y) > 9) {
      const [ox, oy] = project(ob[0], ob[1], 1.2); const pad = 46;
      const cx = OV.w / 2, cy = OV.h / 2; const inside = ox > pad && ox < OV.w - pad && oy > pad + 40 && oy < OV.h - 120;
      const pulse = 0.7 + 0.3 * Math.sin(nowMs() * 0.006);
      ctx.save(); ctx.globalAlpha = 0.9 * pulse; ctx.fillStyle = '#7fe8ff'; ctx.strokeStyle = 'rgba(0,20,30,0.9)'; ctx.lineWidth = 3;
      if (inside) { ctx.translate(ox, oy); ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(9, -4); ctx.lineTo(-9, -4); ctx.closePath(); ctx.stroke(); ctx.fill(); }
      else {
        const dx = ox - cx, dy = oy - cy, ang = Math.atan2(dy, dx);
        const x = cx + Math.cos(ang) * OV.w * 0.33, y = cy + Math.sin(ang) * OV.h * 0.31;
        ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, 9); ctx.lineTo(-3, 0); ctx.lineTo(-8, -9); ctx.closePath(); ctx.stroke(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // ---- floaters (damage numbers)
  for (const f of FX.floaters) {
    const age = (nowMs() - f.t0) / f.life;
    const [sx, sy] = project(f.x, f.y, f.z + age * f.vy * 0.9);
    const a = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
    ctx.globalAlpha = Math.max(0, a);
    const sc = f.crit ? 1 + Math.max(0, 0.25 - age) * 3 : 1;
    text(ctx, f.crit ? f.text + '!' : f.text, sx, sy, f.color, Math.round(17 * f.size * sc), 800, 'center', f.crit ? 'rgba(80,20,0,0.95)' : 'rgba(8,4,16,0.9)');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawBubble(ctx, b, sx, sy, now) {
  if (now > b.until) return;
  const lines = b.lines; ctx.font = `500 12px ${FONT}`;
  let w = 0; for (const l of lines) w = Math.max(w, ctx.measureText(l).width); w += 14; const h = lines.length * 14 + 8;
  const x = sx - w / 2, y = sy - h - 6;
  ctx.globalAlpha = Math.min(1, (b.until - now) / 400);
  ctx.fillStyle = 'rgba(250,244,228,0.95)'; ctx.strokeStyle = 'rgba(40,30,20,0.9)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx - 5, y + h); ctx.lineTo(sx, y + h + 6); ctx.lineTo(sx + 5, y + h); ctx.fill();
  ctx.fillStyle = '#2a2018'; ctx.textAlign = 'center'; lines.forEach((l, i) => ctx.fillText(l, sx, y + 15 + i * 14)); ctx.globalAlpha = 1;
}
export function addBubble(id, text) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).length > 26) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) lines.push(cur);
  OV.bubbles.set(id, { lines: lines.slice(0, 4), until: nowMs() + 4000 + text.length * 40 });
}
// hit-test: returns the best interactive thing under the mouse
export function pick(mx, my) {
  // a fallen ally under the cursor wins over everything else (so a revive click is never stolen by the pack standing on the corpse)
  for (const h of OV.hits) if (h.dead && Math.hypot(mx - h.x, my - h.y) <= h.r) return h;
  // living monsters under the cursor always win (so you can fight on top of loot piles)
  { let mb = null, md = 1e9; for (const h of OV.hits) { if (h.kind !== 'ent' || h.type !== 'm') continue; const d = Math.hypot(mx - h.x, my - h.y); if (d <= h.r && d < md) { md = d; mb = h; } } if (mb) return mb; }
  let best = null, bd = 1e9;
  for (const h of OV.hits) {
    let d;
    if (h.rect) { const [x, y, w, hh] = h.rect; if (mx >= x && mx <= x + w && my >= y && my <= y + hh) d = -1000; else continue; }
    else { d = Math.hypot(mx - h.x, my - h.y); if (d > h.r) continue; d += h.pri * 6; }
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}
