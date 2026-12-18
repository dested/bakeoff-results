// Procedurally drawn icons (items, skills, class emblems). Everything is canvas -> cached dataURL.
import { BASES, SKILLS, RARITY_COLOR, CLASSES } from '../../../shared/defs.js';

const cache = new Map();
function mk(size = 64) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round'; return [c, x]; }
function poly(x, pts, fill, stroke, lw = 1) {
  x.beginPath(); x.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
  x.closePath();
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
}
function circ(x, cx, cy, r, fill, stroke, lw = 1) { x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } }
function lg(x, x0, y0, x1, y1, ...stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
function rg(x, cx, cy, r0, r1, ...stops) { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
function glow(x, cx, cy, r, col) { x.save(); x.globalCompositeOperation = 'lighter'; circ(x, cx, cy, r, rg(x, cx, cy, 0, r, col, 'rgba(0,0,0,0)')); x.restore(); }

const METAL = [['#b8b0a0', '#6d675c', '#3a362f'], ['#e6e3da', '#9a988f', '#4a4841'], ['#fff2c4', '#cfb468', '#6e5a22']];
const WOOD = ['#8a6238', '#4a3018'], LEATHER = ['#94683e', '#4d3219'], CLOTH = ['#7a4a40', '#3a211c'], CLOTH2 = ['#5d5578', '#2a2540'];
const metal = (x, tier, x0, y0, x1, y1) => lg(x, x0, y0, x1, y1, ...METAL[Math.min(2, tier | 0)]);

const BG = [['#2a2420', '#0c0a09'], ['#1c2c44', '#080b12'], ['#3d3212', '#0e0b05'], ['#56260c', '#120603']];
function itemBg(x, rar) {
  x.fillStyle = rg(x, 32, 28, 2, 46, BG[rar][0], BG[rar][1]); x.fillRect(0, 0, 64, 64);
  if (rar >= 2) glow(x, 32, 34, 30, rar === 3 ? 'rgba(255,120,40,.33)' : 'rgba(255,210,80,.2)');
}
function diag(x, fn) { x.save(); x.translate(32, 32); x.rotate(Math.PI / 4); fn(); x.restore(); }
function shade(x, fn) { x.save(); x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 5; x.shadowOffsetY = 2; fn(); x.restore(); }

const GLYPH = {
  sword(x, t) {
    diag(x, () => shade(x, () => {
      const w = t === 2 ? 5 : t === 1 ? 4 : 3.6;
      poly(x, [-w, 11, -w, -20, 0, -28, w, -20, w, 11], metal(x, t, -w, 0, w, 0), '#1a1815', 0.8);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -22); x.lineTo(0, 9); x.stroke();
      const gw = t >= 1 ? 12 : 9;
      poly(x, [-gw, 10, gw, 10, gw - 1, 14, -gw + 1, 14], lg(x, 0, 10, 0, 14, '#d9a85a', '#6a4a1c'), '#1a120a', 0.8);
      x.fillStyle = lg(x, -2, 0, 2, 0, LEATHER[0], LEATHER[1]); x.fillRect(-2.2, 14, 4.4, 10);
      circ(x, 0, 26, 3.2, t === 2 ? '#ffd27a' : '#b98a48', '#1a120a', 0.8);
    }));
  },
  axe(x, t) {
    diag(x, () => shade(x, () => {
      x.fillStyle = lg(x, -2, 0, 2, 0, WOOD[0], WOOD[1]); x.fillRect(-2, -24, 4, 50);
      const head = (s) => { x.beginPath(); x.moveTo(s * 2, -22); x.quadraticCurveTo(s * 12, -27, s * 19, -24); x.quadraticCurveTo(s * 15, -13, s * 19, -2); x.quadraticCurveTo(s * 12, -5, s * 2, -8); x.closePath(); x.fillStyle = metal(x, t, s * 2, 0, s * 19, 0); x.fill(); x.strokeStyle = '#1a1815'; x.lineWidth = 0.8; x.stroke(); };
      head(1); if (t >= 1) head(-1);
      x.fillStyle = '#3a2a18'; x.fillRect(-2.6, -22, 5.2, 3); x.fillRect(-2.6, -9, 5.2, 3);
    }));
  },
  mace(x, t) {
    diag(x, () => shade(x, () => {
      x.fillStyle = lg(x, -2, 0, 2, 0, WOOD[0], WOOD[1]); x.fillRect(-2, -12, 4, 38);
      if (t >= 1) { // bell hammer
        poly(x, [-7, -26, 7, -26, 11, -9, -11, -9], metal(x, 2, -11, 0, 11, 0), '#1a1508', 0.8);
        x.fillStyle = '#6e5a22'; x.fillRect(-12, -10, 24, 3.5); circ(x, 0, -5, 2.4, '#3a2f10');
      } else {
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; poly(x, [Math.cos(a - 0.22) * 7, -17 + Math.sin(a - 0.22) * 7, Math.cos(a) * 12, -17 + Math.sin(a) * 12, Math.cos(a + 0.22) * 7, -17 + Math.sin(a + 0.22) * 7], '#8a8478'); }
        circ(x, 0, -17, 8, rg(x, -3, -20, 1, 10, '#d0c9ba', '#4a463e'), '#1a1815', 0.8);
      }
    }));
  },
  staff(x, t) {
    diag(x, () => {
      shade(x, () => { x.fillStyle = lg(x, -2, 0, 2, 0, WOOD[0], WOOD[1]); x.fillRect(-1.8, -14, 3.6, 42); });
      x.strokeStyle = t ? '#d9a85a' : '#8a6238'; x.lineWidth = 2.6; x.beginPath(); x.arc(0, -20, 7.5, 0.6, Math.PI * 2 - 0.9); x.stroke();
      glow(x, 0, -20, t ? 17 : 13, 'rgba(255,130,40,.9)');
      circ(x, 0, -20, t ? 4.8 : 4, rg(x, -1, -21, 0, 5, '#fff6d0', '#ff8a2a'));
    });
  },
  wand(x, t) {
    diag(x, () => {
      shade(x, () => { x.fillStyle = lg(x, -2, 0, 2, 0, t ? '#b98a48' : WOOD[0], t ? '#5a3c14' : WOOD[1]); poly(x, [-1.6, -8, 1.6, -8, 2.6, 24, -2.6, 24], x.fillStyle); });
      glow(x, 0, -15, 14, t ? 'rgba(255,220,90,.9)' : 'rgba(255,110,40,.85)');
      poly(x, [0, -25, 4.5, -15, 0, -7, -4.5, -15], lg(x, -4, 0, 4, 0, '#fff8d8', t ? '#ffc93a' : '#ff7a2a'), 'rgba(60,20,0,.6)', 0.7);
    });
  },
  bow(x, t) {
    x.save(); x.translate(32, 32); x.rotate(-0.5);
    shade(x, () => {
      x.strokeStyle = lg(x, 0, -26, 0, 26, t === 2 ? '#3a3550' : WOOD[0], t === 2 ? '#8a80b0' : '#6a4622', t === 2 ? '#3a3550' : WOOD[0]); x.lineWidth = t ? 4 : 3.4;
      x.beginPath(); x.moveTo(-8, -26); x.quadraticCurveTo(18, -14, 8, 0); x.quadraticCurveTo(18, 14, -8, 26); x.stroke();
    });
    x.strokeStyle = 'rgba(240,235,220,.75)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-8, -26); x.lineTo(-8, 26); x.stroke();
    x.strokeStyle = '#d0c4a8'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-9, 0); x.lineTo(20, 0); x.stroke();
    poly(x, [20, -3, 26, 0, 20, 3], '#cfcabd');
    x.restore();
  },
  shield(x, t) {
    shade(x, () => {
      x.beginPath(); x.moveTo(13, 9); x.lineTo(51, 9); x.lineTo(51, 30); x.quadraticCurveTo(50, 48, 32, 57); x.quadraticCurveTo(14, 48, 13, 30); x.closePath();
      x.fillStyle = metal(x, t, 13, 9, 51, 50); x.fill(); x.strokeStyle = '#14110d'; x.lineWidth = 1; x.stroke();
    });
    x.beginPath(); x.moveTo(17, 13); x.lineTo(47, 13); x.lineTo(47, 30); x.quadraticCurveTo(46, 45, 32, 52); x.quadraticCurveTo(18, 45, 17, 30); x.closePath();
    x.fillStyle = lg(x, 17, 13, 47, 50, t ? '#6a2a1a' : '#4a3a2a', t ? '#2a0f08' : '#22190f'); x.fill();
    if (t) { x.fillStyle = '#c9a85a'; x.fillRect(30, 13, 4, 38); x.fillRect(17, 25, 30, 4); }
    circ(x, 32, 27, 5, rg(x, 30, 25, 0, 6, '#f0e8d0', '#6d675c'), '#14110d', 0.8);
  },
  lantern(x, t) {
    x.strokeStyle = '#b98a48'; x.lineWidth = 2; x.beginPath(); x.arc(32, 14, 6, Math.PI, 0); x.stroke();
    glow(x, 32, 34, 24, t ? 'rgba(255,220,120,.85)' : 'rgba(255,130,40,.8)');
    shade(x, () => { poly(x, [22, 20, 42, 20, 45, 24, 19, 24], '#8a6534', '#1a120a', 0.8); poly(x, [20, 46, 44, 46, 41, 53, 23, 53], '#8a6534', '#1a120a', 0.8); });
    x.fillStyle = rg(x, 32, 36, 1, 13, '#fff8d8', t ? '#ffd24a' : '#ff8a2a', 'rgba(120,40,0,.7)'); x.fillRect(22, 24, 20, 22);
    x.strokeStyle = '#5a3c14'; x.lineWidth = 2; for (const lx of [22, 32, 42]) { x.beginPath(); x.moveTo(lx, 24); x.lineTo(lx, 46); x.stroke(); }
  },
  quiver(x, t) {
    x.save(); x.translate(32, 34); x.rotate(0.45);
    for (const [ax, c] of [[-5, '#c23a2b'], [0, '#e8dcc4'], [5, t ? '#3fbf9a' : '#c98a3a']]) {
      x.strokeStyle = '#cdbb96'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(ax, -8); x.lineTo(ax, -26); x.stroke();
      poly(x, [ax - 3, -17, ax, -26, ax + 3, -17, ax, -14], c);
    }
    shade(x, () => { poly(x, [-9, -10, 9, -10, 6, 24, -6, 24], lg(x, -9, 0, 9, 0, LEATHER[0], LEATHER[1]), '#1a120a', 0.8); });
    x.fillStyle = t ? '#c9a85a' : '#6a4a2a'; x.fillRect(-9, -10, 18, 4); x.fillRect(-7, 8, 14, 3);
    x.restore();
  },
  hood(x) {
    shade(x, () => { x.beginPath(); x.moveTo(32, 8); x.bezierCurveTo(8, 10, 10, 40, 14, 54); x.lineTo(50, 54); x.bezierCurveTo(54, 40, 56, 10, 32, 8); x.closePath(); x.fillStyle = lg(x, 12, 10, 52, 54, CLOTH[0], CLOTH[1]); x.fill(); x.strokeStyle = '#140c0a'; x.lineWidth = 1; x.stroke(); });
    x.beginPath(); x.ellipse(32, 33, 11, 15, 0, 0, 6.283); x.fillStyle = rg(x, 32, 33, 2, 15, '#0a0606', '#1c1010'); x.fill();
  },
  cowl(x) {
    shade(x, () => { x.beginPath(); x.moveTo(32, 9); x.bezierCurveTo(10, 12, 11, 38, 15, 52); x.lineTo(49, 52); x.bezierCurveTo(53, 38, 54, 12, 32, 9); x.closePath(); x.fillStyle = lg(x, 12, 10, 52, 54, LEATHER[0], LEATHER[1]); x.fill(); x.strokeStyle = '#140c0a'; x.lineWidth = 1; x.stroke(); });
    x.beginPath(); x.ellipse(32, 29, 10, 9, 0, 0, 6.283); x.fillStyle = '#0c0807'; x.fill();
    poly(x, [20, 36, 44, 36, 41, 50, 23, 50], lg(x, 0, 36, 0, 50, '#5a3c20', '#2a1a0c'));
    x.strokeStyle = 'rgba(230,200,150,.5)'; x.lineWidth = 1; x.setLineDash([2, 2]); x.beginPath(); x.moveTo(32, 10); x.lineTo(32, 19); x.stroke(); x.setLineDash([]);
  },
  helm(x, t) {
    shade(x, () => {
      if (t) { x.beginPath(); x.moveTo(17, 52); x.lineTo(17, 26); x.quadraticCurveTo(17, 9, 32, 9); x.quadraticCurveTo(47, 9, 47, 26); x.lineTo(47, 52); x.closePath(); x.fillStyle = metal(x, 1, 17, 0, 47, 0); x.fill(); x.strokeStyle = '#14110d'; x.lineWidth = 1; x.stroke(); }
      else { x.beginPath(); x.arc(32, 32, 16, Math.PI, 0); x.closePath(); x.fillStyle = metal(x, 0, 16, 16, 48, 34); x.fill(); x.strokeStyle = '#14110d'; x.lineWidth = 1; x.stroke(); x.beginPath(); x.ellipse(32, 33, 23, 5.5, 0, 0, 6.283); x.fillStyle = metal(x, 0, 9, 30, 55, 38); x.fill(); x.stroke(); }
    });
    if (t) { x.fillStyle = '#0a0806'; x.fillRect(20, 26, 24, 3.6); x.fillRect(30.4, 14, 3.2, 34); x.fillStyle = '#c9a85a'; x.fillRect(17, 20, 30, 2); }
    else { x.fillStyle = '#4a463e'; x.fillRect(30.5, 33, 3, 13); }
  },
  circlet(x) {
    x.strokeStyle = lg(x, 10, 0, 54, 0, '#8a6a22', '#ffe9a0', '#8a6a22'); x.lineWidth = 4.5;
    shade(x, () => { x.beginPath(); x.ellipse(32, 34, 20, 9, 0, 0, 6.283); x.stroke(); });
    glow(x, 32, 40, 14, 'rgba(255,120,40,.9)');
    poly(x, [32, 33, 37, 41, 32, 49, 27, 41], lg(x, 27, 0, 37, 0, '#fff2c0', '#ff7a2a'), '#4a1a04', 0.8);
  },
  robe(x, t) {
    const c = t ? CLOTH2 : CLOTH;
    shade(x, () => poly(x, [24, 8, 40, 8, 56, 22, 50, 30, 43, 25, 46, 57, 18, 57, 21, 25, 14, 30, 8, 22], lg(x, 8, 8, 56, 57, c[0], c[1]), '#120b0a', 1));
    poly(x, [28, 8, 36, 8, 32, 17], '#0c0807');
    x.fillStyle = t ? '#c9a85a' : '#a8743a'; x.fillRect(30.5, 17, 3, 40); x.fillRect(21, 36, 22, 3);
  },
  hide(x, t) {
    shade(x, () => poly(x, [22, 9, 28, 9, 32, 15, 36, 9, 42, 9, 53, 17, 48, 27, 44, 24, 45, 55, 19, 55, 20, 24, 16, 27, 11, 17], lg(x, 11, 9, 53, 55, t ? '#6a5a44' : LEATHER[0], t ? '#2a2318' : LEATHER[1]), '#120b0a', 1));
    x.strokeStyle = 'rgba(235,215,170,.7)'; x.lineWidth = 1.1; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(29, 22 + i * 6); x.lineTo(35, 25 + i * 6); x.moveTo(35, 22 + i * 6); x.lineTo(29, 25 + i * 6); x.stroke(); }
    if (t) { x.fillStyle = '#1c1610'; x.fillRect(19, 40, 26, 3.5); circ(x, 32, 41.7, 2.4, '#c9a85a'); }
  },
  plate(x, t) {
    shade(x, () => {
      poly(x, [21, 12, 43, 12, 47, 30, 43, 55, 21, 55, 17, 30], metal(x, t ? 1 : 0, 17, 12, 47, 55), '#14110d', 1);
      circ(x, 15, 18, 9, rg(x, 12, 15, 1, 10, METAL[t ? 1 : 0][0], METAL[t ? 1 : 0][2]), '#14110d', 1);
      circ(x, 49, 18, 9, rg(x, 46, 15, 1, 10, METAL[t ? 1 : 0][0], METAL[t ? 1 : 0][2]), '#14110d', 1);
    });
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(32, 14); x.lineTo(32, 54); x.moveTo(19, 38); x.quadraticCurveTo(32, 44, 45, 38); x.moveTo(20, 46); x.quadraticCurveTo(32, 51, 44, 46); x.stroke();
    if (t) { x.strokeStyle = '#c9a85a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(22, 13); x.lineTo(32, 24); x.lineTo(42, 13); x.stroke(); }
  },
  gloves(x, t) {
    const f = t ? metal(x, 0, 14, 10, 50, 54) : lg(x, 14, 10, 50, 54, LEATHER[0], LEATHER[1]);
    shade(x, () => {
      x.beginPath(); x.moveTo(22, 56); x.lineTo(20, 40); x.quadraticCurveTo(13, 34, 15, 26); x.quadraticCurveTo(18, 24, 21, 30); x.lineTo(22, 14); x.quadraticCurveTo(25, 10, 27, 14); x.lineTo(28, 11); x.quadraticCurveTo(31, 7, 33, 11); x.lineTo(34, 13); x.quadraticCurveTo(37, 9, 39, 13); x.lineTo(40, 17); x.quadraticCurveTo(43, 14, 45, 18); x.lineTo(44, 40); x.lineTo(42, 56); x.closePath();
      x.fillStyle = f; x.fill(); x.strokeStyle = '#120d0a'; x.lineWidth = 1; x.stroke();
    });
    x.fillStyle = t ? '#4a463e' : '#3a2412'; x.fillRect(20.5, 44, 23, 3.5);
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 1; for (const lx of [27.5, 33.5, 39.5]) { x.beginPath(); x.moveTo(lx, 16); x.lineTo(lx, 30); x.stroke(); }
  },
  boots(x, t) {
    const f = t ? metal(x, 0, 14, 8, 52, 56) : lg(x, 14, 8, 52, 56, LEATHER[0], LEATHER[1]);
    shade(x, () => {
      x.beginPath(); x.moveTo(20, 8); x.lineTo(36, 8); x.lineTo(36, 36); x.quadraticCurveTo(52, 38, 53, 50); x.lineTo(53, 55); x.lineTo(19, 55); x.lineTo(19, 38); x.closePath();
      x.fillStyle = f; x.fill(); x.strokeStyle = '#120d0a'; x.lineWidth = 1; x.stroke();
    });
    x.fillStyle = '#1a120a'; x.fillRect(18, 53, 36, 4);
    x.fillStyle = t ? '#c9a85a' : '#3a2412'; x.fillRect(20, 12, 16, 3); x.fillRect(19.5, 34, 17, 3);
  },
  ring(x) {
    x.strokeStyle = lg(x, 16, 20, 48, 56, '#ffe9a0', '#b98a2a', '#5a3c10'); x.lineWidth = 5.5;
    shade(x, () => { x.beginPath(); x.ellipse(32, 38, 13, 14, 0, 0, 6.283); x.stroke(); });
    glow(x, 32, 20, 13, 'rgba(120,200,255,.8)');
    poly(x, [32, 12, 39, 20, 32, 28, 25, 20], lg(x, 25, 12, 39, 28, '#e8fbff', '#3a9fd8'), '#0a2a44', 0.8);
  },
  amulet(x) {
    x.strokeStyle = '#c9a85a'; x.lineWidth = 1.8; x.setLineDash([3, 2]); x.beginPath(); x.moveTo(12, 8); x.quadraticCurveTo(32, 40, 52, 8); x.stroke(); x.setLineDash([]);
    glow(x, 32, 40, 16, 'rgba(255,110,40,.85)');
    shade(x, () => poly(x, [32, 26, 42, 40, 32, 56, 22, 40], lg(x, 22, 26, 42, 56, '#ffe9a0', '#b9842a'), '#3a2208', 1));
    poly(x, [32, 32, 37, 40, 32, 49, 27, 40], lg(x, 27, 32, 37, 49, '#fff2c0', '#ff6a1a'));
  },
};

export function itemIconKey(vis, tier, rar, uniq) { return 'i:' + vis + ':' + tier + ':' + rar + (uniq ? ':u' : ''); }
export function itemIcon(it) {
  const b = BASES[it.base] || {};
  return rawItemIcon(b.vis || it.slot, b.tier || 0, it.rar | 0, !!it.u);
}
export function rawItemIcon(vis, tier, rar, uniq) {
  const key = itemIconKey(vis, tier, rar, uniq);
  let u = cache.get(key);
  if (u) return u;
  const [c, x] = mk(64);
  itemBg(x, rar);
  const g = GLYPH[vis] || GLYPH.ring;
  try { g(x, tier); } catch (e) { /* keep background */ }
  if (uniq) { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = rg(x, 32, 60, 0, 40, 'rgba(255,130,40,.4)', 'rgba(0,0,0,0)'); x.fillRect(0, 0, 64, 64); x.restore(); }
  u = c.toDataURL(); cache.set(key, u); return u;
}
const SLOT_VIS = { weapon: 'sword', offhand: 'shield', helm: 'helm', chest: 'plate', gloves: 'gloves', boots: 'boots', ring: 'ring', amulet: 'amulet' };
export function slotIcon(slot) { return rawItemIcon(SLOT_VIS[slot] || 'ring', 0, 0, false); }

export function flaskIcon() {
  let u = cache.get('flask'); if (u) return u;
  const [c, x] = mk(64);
  x.fillStyle = rg(x, 32, 30, 2, 44, '#2a1614', '#0c0707'); x.fillRect(0, 0, 64, 64);
  glow(x, 32, 40, 24, 'rgba(255,50,40,.45)');
  x.beginPath(); x.moveTo(27, 12); x.lineTo(37, 12); x.lineTo(37, 22); x.quadraticCurveTo(50, 28, 49, 42); x.quadraticCurveTo(48, 56, 32, 56); x.quadraticCurveTo(16, 56, 15, 42); x.quadraticCurveTo(14, 28, 27, 22); x.closePath();
  x.fillStyle = 'rgba(200,220,230,.16)'; x.fill(); x.strokeStyle = 'rgba(230,240,250,.6)'; x.lineWidth = 1.3; x.stroke();
  x.save(); x.clip(); x.fillStyle = lg(x, 0, 30, 0, 56, '#ff5a3a', '#8a0f0c'); x.fillRect(10, 31, 44, 30); x.fillStyle = 'rgba(255,200,180,.5)'; x.fillRect(10, 31, 44, 1.6); x.restore();
  x.fillStyle = '#7a5630'; x.fillRect(26, 7, 12, 6);
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; x.beginPath(); x.arc(30, 40, 11, 2.4, 3.6); x.stroke();
  u = c.toDataURL(); cache.set('flask', u); return u;
}

// ---------------------------------------------------------------------------
// Skill icons
// ---------------------------------------------------------------------------
const SK_BG = { warden: ['#6a3a14', '#1c0d05'], kindler: ['#7a1f0a', '#1c0503'], nightjar: ['#0f4a44', '#04120f'] };
function lit(x, col, blur, fn) { x.save(); x.shadowColor = col; x.shadowBlur = blur; fn(); x.restore(); }
function arrow(x, x0, y0, x1, y1, col = '#f3ead6', w = 2) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
  poly(x, [x1 + Math.cos(a) * 4, y1 + Math.sin(a) * 4, x1 + Math.cos(a + 2.5) * 6, y1 + Math.sin(a + 2.5) * 6, x1 + Math.cos(a - 2.5) * 6, y1 + Math.sin(a - 2.5) * 6], col);
  x.lineWidth = 1.2; for (const k of [0, 4]) { x.beginPath(); x.moveTo(x0 + Math.cos(a) * k, y0 + Math.sin(a) * k); x.lineTo(x0 + Math.cos(a) * k + Math.cos(a + 2.4) * 5, y0 + Math.sin(a) * k + Math.sin(a + 2.4) * 5); x.moveTo(x0 + Math.cos(a) * k, y0 + Math.sin(a) * k); x.lineTo(x0 + Math.cos(a) * k + Math.cos(a - 2.4) * 5, y0 + Math.sin(a) * k + Math.sin(a - 2.4) * 5); x.stroke(); }
}
function flame(x, cx, cy, s, c0 = '#fff4c0', c1 = '#ff8a2a', c2 = '#c22a0a') {
  x.beginPath(); x.moveTo(cx, cy - 14 * s); x.bezierCurveTo(cx + 3 * s, cy - 6 * s, cx + 11 * s, cy - 2 * s, cx + 8 * s, cy + 8 * s); x.bezierCurveTo(cx + 6 * s, cy + 14 * s, cx - 6 * s, cy + 14 * s, cx - 8 * s, cy + 8 * s); x.bezierCurveTo(cx - 11 * s, cy, cx - 2 * s, cy - 2 * s, cx, cy - 14 * s); x.closePath();
  x.fillStyle = lg(x, cx, cy - 14 * s, cx, cy + 12 * s, c1, c1, c2); x.fill();
  x.beginPath(); x.moveTo(cx, cy - 4 * s); x.bezierCurveTo(cx + 5 * s, cy + 2 * s, cx + 4 * s, cy + 10 * s, cx, cy + 10 * s); x.bezierCurveTo(cx - 4 * s, cy + 10 * s, cx - 5 * s, cy + 2 * s, cx, cy - 4 * s); x.fillStyle = c0; x.fill();
}
const SKG = {
  cleave(x) { lit(x, '#ffb060', 8, () => { x.strokeStyle = lg(x, 10, 50, 54, 14, 'rgba(255,240,200,0)', '#fff0c8', '#ffb060'); x.lineWidth = 7; x.beginPath(); x.arc(26, 44, 26, -1.75, 0.15); x.stroke(); x.lineWidth = 2.5; x.strokeStyle = 'rgba(255,230,190,.6)'; x.beginPath(); x.arc(26, 44, 17, -1.6, 0.0); x.stroke(); }); },
  bash(x) { x.save(); x.translate(-5, 2); x.scale(0.8, 0.8); x.translate(4, 6); GLYPH.shield(x, 1); x.restore(); lit(x, '#fff', 6, () => { x.strokeStyle = '#fff2c8'; x.lineWidth = 2.6; for (const [a, b, c, d] of [[46, 12, 56, 6], [50, 24, 60, 22], [48, 36, 57, 42]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } }); },
  charge(x) { lit(x, '#ffb060', 8, () => { for (let i = 0; i < 3; i++) { const o = i * 14; x.strokeStyle = `rgba(255,${230 - i * 30},${190 - i * 40},${0.45 + i * 0.27})`; x.lineWidth = 6; x.beginPath(); x.moveTo(8 + o, 14); x.lineTo(24 + o, 32); x.lineTo(8 + o, 50); x.stroke(); } }); },
  rally(x) { lit(x, '#ffd27a', 8, () => { poly(x, [10, 26, 22, 26, 34, 14, 34, 50, 22, 38, 10, 38], '#f3dba8', '#5a3c14', 1); x.strokeStyle = '#ffe2a8'; x.lineWidth = 3; for (const r of [8, 15, 22]) { x.beginPath(); x.arc(36, 32, r, -0.75, 0.75); x.stroke(); } }); },
  quake(x) { x.fillStyle = '#3a2a1a'; poly(x, [4, 40, 60, 40, 60, 60, 4, 60], '#2a1c10'); lit(x, '#ff8a2a', 10, () => { x.strokeStyle = '#ffb050'; x.lineWidth = 3; x.beginPath(); x.moveTo(32, 30); x.lineTo(28, 40); x.lineTo(36, 46); x.lineTo(30, 58); x.moveTo(28, 40); x.lineTo(14, 44); x.lineTo(8, 54); x.moveTo(36, 46); x.lineTo(50, 44); x.lineTo(57, 52); x.stroke(); }); lit(x, '#fff', 4, () => { poly(x, [26, 8, 38, 8, 40, 26, 32, 32, 24, 26], lg(x, 24, 8, 40, 30, '#f0e8d8', '#8a8478'), '#1a1815', 1); }); },
  whirl(x) { lit(x, '#ff8a2a', 9, () => { for (let k = 0; k < 3; k++) { x.strokeStyle = ['#fff0c8', '#ffb060', '#ff6a1a'][k]; x.lineWidth = 5 - k; x.beginPath(); x.arc(32, 32, 10 + k * 7, k * 2.1, k * 2.1 + 3.9); x.stroke(); } }); circ(x, 32, 32, 3.5, '#fff6d8'); },
  bolt(x) { lit(x, '#ff8a2a', 12, () => { x.save(); x.translate(36, 28); x.rotate(0.9); flame(x, 0, 0, 1.25); x.restore(); x.strokeStyle = 'rgba(255,170,80,.7)'; x.lineWidth = 2; for (const [a, b] of [[10, 44], [16, 54], [6, 54]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 10, b - 9); x.stroke(); } }); },
  flare(x) { lit(x, '#ff8a2a', 10, () => { x.beginPath(); x.moveTo(8, 56); x.lineTo(20, 12); x.quadraticCurveTo(44, 12, 58, 34); x.closePath(); x.fillStyle = rg(x, 8, 56, 4, 56, '#fff6c8', '#ffa030', 'rgba(200,40,10,.75)'); x.fill(); }); x.strokeStyle = 'rgba(255,240,200,.6)'; x.lineWidth = 1.5; for (const [a, b] of [[26, 16], [42, 22], [52, 32]]) { x.beginPath(); x.moveTo(8, 56); x.lineTo(a, b); x.stroke(); } },
  step(x) { lit(x, '#ffb060', 8, () => { x.strokeStyle = 'rgba(255,190,110,.75)'; x.lineWidth = 3; x.setLineDash([3, 6]); x.beginPath(); x.moveTo(12, 50); x.quadraticCurveTo(22, 20, 46, 18); x.stroke(); x.setLineDash([]); circ(x, 12, 50, 5, 'rgba(255,120,40,.55)'); const st = (cx, cy, r) => poly(x, [cx, cy - r, cx + r * 0.28, cy - r * 0.28, cx + r, cy, cx + r * 0.28, cy + r * 0.28, cx, cy + r, cx - r * 0.28, cy + r * 0.28, cx - r, cy, cx - r * 0.28, cy - r * 0.28], '#fff6d8'); st(46, 18, 13); st(30, 30, 5); }); },
  hearth(x) { x.strokeStyle = '#7a5630'; x.lineWidth = 5; x.beginPath(); x.moveTo(14, 54); x.lineTo(50, 44); x.moveTo(14, 44); x.lineTo(50, 54); x.stroke(); lit(x, '#ffb040', 14, () => flame(x, 32, 30, 1.45, '#fffbe0', '#ffc040', '#ff6a1a')); circ(x, 32, 34, 27, null, 'rgba(160,255,170,.5)', 1.6); },
  sunfall(x) { lit(x, '#ffd060', 12, () => { x.fillStyle = lg(x, 50, 6, 26, 40, 'rgba(255,200,90,0)', 'rgba(255,170,60,.9)'); poly(x, [56, 4, 62, 10, 34, 46, 20, 34], x.fillStyle); circ(x, 25, 42, 11, rg(x, 23, 40, 1, 12, '#fffbe0', '#ffb030', '#c23a0a')); }); x.strokeStyle = 'rgba(255,140,60,.8)'; x.lineWidth = 2; x.beginPath(); x.ellipse(25, 56, 18, 4, 0, 0, 6.283); x.stroke(); },
  lance(x) { lit(x, '#fff0a0', 14, () => { x.fillStyle = lg(x, 4, 60, 60, 4, 'rgba(255,200,90,.2)', '#fff8d8', '#ffffff'); poly(x, [4, 56, 8, 60, 62, 8, 56, 2], x.fillStyle); }); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 56); x.lineTo(58, 6); x.stroke(); circ(x, 10, 54, 7, 'rgba(255,220,130,.8)'); },
  loose(x) { lit(x, '#bff', 5, () => arrow(x, 12, 52, 48, 16, '#f3ead6', 2.6)); },
  volley(x) { lit(x, '#bff', 5, () => { arrow(x, 14, 54, 20, 12, '#f3ead6', 2); arrow(x, 14, 54, 44, 18, '#f3ead6', 2); arrow(x, 14, 54, 54, 40, '#f3ead6', 2); }); },
  tumble(x) { lit(x, '#8fe', 7, () => { x.strokeStyle = '#d8fff2'; x.lineWidth = 4; x.beginPath(); x.arc(30, 34, 17, 2.6, 6.6); x.stroke(); poly(x, [50, 30, 54, 46, 40, 42], '#d8fff2'); x.fillStyle = 'rgba(200,255,240,.35)'; for (const [a, b, r] of [[14, 50, 3], [9, 42, 2.2], [20, 56, 2]]) circ(x, a, b, r, x.fillStyle); }); },
  snare(x) { x.strokeStyle = '#b9b3a4'; x.lineWidth = 2.4; lit(x, '#000', 3, () => { x.beginPath(); x.ellipse(32, 36, 22, 12, 0, 0, 6.283); x.stroke(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; const px = 32 + Math.cos(a) * 22, py = 36 + Math.sin(a) * 12; poly(x, [px - 2.5, py, px, py - 9, px + 2.5, py], '#e8e2d2'); } }); lit(x, '#f44', 8, () => circ(x, 32, 36, 4, '#d8452f')); },
  mark(x) { lit(x, '#ff5a4a', 9, () => { x.strokeStyle = '#ff6a5a'; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 19, 0, 6.283); x.stroke(); for (const [a, b, c, d] of [[32, 5, 32, 17], [32, 47, 32, 59], [5, 32, 17, 32], [47, 32, 59, 32]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } }); x.fillStyle = '#f0e8d8'; x.beginPath(); x.arc(32, 30, 8, 0, 6.283); x.fill(); x.fillRect(27.5, 34, 9, 7); circ(x, 29, 30, 2.2, '#1a0a08'); circ(x, 35, 30, 2.2, '#1a0a08'); },
  barrage(x) { lit(x, '#8fe', 5, () => { for (const [a, b] of [[16, 6], [30, 2], [44, 8], [22, 22], [38, 24], [52, 20]]) arrow(x, a, b, a - 6, b + 26, '#dfeee6', 1.8); }); x.strokeStyle = 'rgba(120,255,220,.7)'; x.lineWidth = 2; x.beginPath(); x.ellipse(30, 56, 24, 4.5, 0, 0, 6.283); x.stroke(); },
};
export function skillIcon(id) {
  const key = 's:' + id; let u = cache.get(key); if (u) return u;
  const sk = SKILLS[id] || {}; const bg = SK_BG[sk.cls] || SK_BG.warden;
  const [c, x] = mk(64);
  x.fillStyle = rg(x, 32, 26, 2, 48, bg[0], bg[1]); x.fillRect(0, 0, 64, 64);
  try { (SKG[id] || (() => {}))(x); } catch (e) { /* ignore */ }
  x.fillStyle = lg(x, 0, 0, 0, 64, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.25)'); x.fillRect(0, 0, 64, 64);
  u = c.toDataURL(); cache.set(key, u); return u;
}

// ---------------------------------------------------------------------------
// Class emblems (login cards, character sheet)
// ---------------------------------------------------------------------------
export function classEmblem(cls) {
  const key = 'c:' + cls; let u = cache.get(key); if (u) return u;
  const [c, x] = mk(128); x.scale(2, 2);
  const col = (CLASSES[cls] && CLASSES[cls].color) || '#fff';
  glow(x, 32, 32, 30, col + '55');
  circ(x, 32, 32, 27, 'rgba(10,8,6,.8)', col, 1.4); circ(x, 32, 32, 23.5, null, col + '55', 0.7);
  x.save(); x.beginPath(); x.arc(32, 32, 23, 0, 6.283); x.clip();
  if (cls === 'warden') { x.translate(32, 32); x.scale(0.62, 0.62); x.translate(-32, -31); GLYPH.shield(x, 1); x.setTransform(2, 0, 0, 2, 0, 0); lit(x, '#ffb040', 8, () => flame(x, 32, 31, 0.5)); }
  else if (cls === 'kindler') { lit(x, '#ff8a2a', 12, () => flame(x, 32, 33, 1.15, '#fffbe0', '#ffa030', '#d2360a')); x.strokeStyle = col; x.lineWidth = 1.2; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; x.beginPath(); x.moveTo(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18); x.lineTo(32 + Math.cos(a) * 22, 32 + Math.sin(a) * 22); x.stroke(); } }
  else { x.translate(32, 32); x.scale(0.72, 0.72); x.translate(-32, -32); GLYPH.bow(x, 2); x.setTransform(2, 0, 0, 2, 0, 0); lit(x, col, 6, () => { x.strokeStyle = col; x.lineWidth = 1.6; x.beginPath(); x.moveTo(14, 44); x.quadraticCurveTo(24, 46, 30, 38); x.stroke(); }); }
  x.restore();
  u = c.toDataURL(); cache.set(key, u); return u;
}
