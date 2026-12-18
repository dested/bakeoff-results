// Wickhollow — procedural 2D canvas icons for items and skills (returns PNG data URLs, cached).
// All drawing happens in a 64x64 design space and is scaled to the requested size.

export const RARITY_COLORS = ['#c8c8c8', '#6c8cff', '#ffd54a', '#c070ff', '#ff8a2a'];
const _cache = new Map();

function mk(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function poly(ctx, pts, close = true) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (close) ctx.closePath(); }
function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function rg(ctx, x, y, r0, r1, stops, fx = x, fy = y) { const g = ctx.createRadialGradient(fx, fy, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
const OUT = '#0b0a0c';
// fill current path with outline
function fs(ctx, fill, lw = 1.6, stroke = OUT) { ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); } }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// material gradients (horizontal across a vertical part of half-width w centred on x)
const STEEL = ['#f2f5f8', '#b8c0c8', '#7a828c', '#40464e'];
const GOLD = ['#fff2b0', '#e8c060', '#a87a28', '#5a3a10'];
const WOOD = ['#b08458', '#7a5232', '#4a2e1a'];
const LEATHER = ['#a87850', '#7a5236', '#4a301e'];
function steelH(ctx, x, w) { return lg(ctx, x - w, 0, x + w, 0, [[0, STEEL[2]], [0.35, STEEL[0]], [0.55, STEEL[1]], [1, STEEL[3]]]); }
function matH(ctx, x, w, M) { return lg(ctx, x - w, 0, x + w, 0, M.map((c, i) => [i / (M.length - 1), c]).map(([o, c], i, a) => (i === 0 ? [0, a[1] ? c : c] : [o, c]))); }
function woodH(ctx, x, w) { return lg(ctx, x - w, 0, x + w, 0, [[0, WOOD[1]], [0.3, WOOD[0]], [1, WOOD[2]]]); }
function goldH(ctx, x, w) { return lg(ctx, x - w, 0, x + w, 0, [[0, GOLD[2]], [0.35, GOLD[0]], [0.6, GOLD[1]], [1, GOLD[3]]]); }
function gem(ctx, x, y, r, col) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  fs(ctx, rg(ctx, x - r * 0.3, y - r * 0.3, 0, r * 1.2, [[0, '#ffffff'], [0.25, col], [1, '#10080a']]), 1.2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, 7); ctx.fill();
}
function glowDot(ctx, x, y, r, col, a = 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.fillStyle = rg(ctx, x, y, 0, r, [[0, '#ffffff'], [0.25, col], [1, hexA(col.length === 7 ? col : '#ffffff', 0)]]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore(); }
function highlight(ctx, pts, a = 0.35) { ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; poly(ctx, pts, false); ctx.stroke(); ctx.restore(); }
function rivets(ctx, pts, r = 1.2) { for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#e8e8e8'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.6; ctx.stroke(); } }
function diag(ctx, fn, ang = -Math.PI / 4) { ctx.save(); ctx.translate(32, 32); ctx.rotate(ang); fn(); ctx.restore(); }

// ---------------------------------------------------------------------------------------------
// item drawers (64x64 space)
// ---------------------------------------------------------------------------------------------
const ITEM = {};
ITEM.sword = (c, r) => diag(c, () => {
  // blade
  poly(c, [[-4, 8], [-4, -18], [0, -27], [4, -18], [4, 8]]);
  fs(c, steelH(c, 0, 4));
  c.strokeStyle = 'rgba(60,66,76,0.9)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, 6); c.stroke();
  highlight(c, [[-2.6, 6], [-2.6, -17], [0, -24]]);
  // guard
  poly(c, [[-12, 7], [12, 7], [13.5, 9.5], [12, 12], [-12, 12], [-13.5, 9.5]]); fs(c, goldH(c, 0, 13));
  // grip
  rr(c, -2.6, 12, 5.2, 11, 1.5); fs(c, lg(c, -3, 0, 3, 0, [[0, '#5a3420'], [0.4, '#8a5a36'], [1, '#2e1a10']]));
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.8; for (let y = 14; y < 23; y += 2.4) { c.beginPath(); c.moveTo(-2.6, y); c.lineTo(2.6, y + 1.4); c.stroke(); }
  c.beginPath(); c.arc(0, 25.5, 3.6, 0, 7); fs(c, rg(c, -1, 24.5, 0, 4, [[0, GOLD[0]], [0.6, GOLD[1]], [1, GOLD[3]]]));
});
ITEM.axe = (c, r) => diag(c, () => {
  rr(c, -2.4, -22, 4.8, 50, 2); fs(c, woodH(c, 0, 2.4));
  // blade (crescent) on the right
  c.beginPath(); c.moveTo(1, -21); c.lineTo(9, -24); c.quadraticCurveTo(21, -27, 22, -14); c.quadraticCurveTo(22, 0, 10, 0); c.lineTo(1, -4); c.closePath();
  fs(c, lg(c, 0, -20, 22, -6, [[0, STEEL[2]], [0.45, STEEL[1]], [0.8, STEEL[0]], [1, '#ffffff']]));
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(14, -24.5); c.quadraticCurveTo(20.5, -22, 20.5, -12); c.stroke();
  // back spike
  poly(c, [[-1, -18], [-10, -14], [-1, -9]]); fs(c, steelH(c, -5, 5));
  rr(c, -3.2, -23, 6.4, 5, 1.2); fs(c, STEEL[2], 1.2);
  rivets(c, [[0, -14], [0, -8]]);
  rr(c, -2.8, 20, 5.6, 7, 1.5); fs(c, '#3a2418', 1.2);
});
ITEM.mace = (c, r) => diag(c, () => {
  rr(c, -2.4, -10, 4.8, 37, 2); fs(c, woodH(c, 0, 2.4));
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.8; for (let y = 14; y < 26; y += 2.4) { c.beginPath(); c.moveTo(-2.4, y); c.lineTo(2.4, y + 1.4); c.stroke(); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.save(); c.translate(0, -16); c.rotate(a); poly(c, [[-3.5, -6], [0, -14.5], [3.5, -6]]); fs(c, lg(c, -4, 0, 4, 0, [[0, STEEL[2]], [0.5, STEEL[0]], [1, STEEL[3]]]), 1.2); c.restore(); }
  c.beginPath(); c.arc(0, -16, 8, 0, 7); fs(c, rg(c, -3, -19, 0, 9, [[0, '#ffffff'], [0.3, STEEL[1]], [1, STEEL[3]]]));
  rr(c, -4, -9, 8, 4, 1); fs(c, goldH(c, 0, 4), 1.2);
});
ITEM.bow = (c, r) => {
  c.save(); c.translate(32, 32); c.rotate(-Math.PI / 4);
  c.lineCap = 'round';
  // string
  c.strokeStyle = '#d8d0b8'; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, -26); c.lineTo(-6, 26); c.stroke();
  // limbs
  const limb = () => { c.beginPath(); c.moveTo(-6, -26); c.quadraticCurveTo(-3, -24, 1, -20); c.quadraticCurveTo(9, -10, 8, 0); c.quadraticCurveTo(9, 10, 1, 20); c.quadraticCurveTo(-3, 24, -6, 26); };
  limb(); c.strokeStyle = OUT; c.lineWidth = 6.5; c.stroke();
  limb(); c.strokeStyle = lg(c, 0, -26, 0, 26, [[0, '#6a4020'], [0.3, '#b07a46'], [0.5, '#8a5a30'], [0.7, '#b07a46'], [1, '#6a4020']]); c.lineWidth = 4; c.stroke();
  limb(); c.strokeStyle = 'rgba(255,230,180,0.35)'; c.lineWidth = 1; c.stroke();
  rr(c, 4.5, -5, 7, 10, 2); fs(c, lg(c, 4, 0, 12, 0, [[0, '#3a2a20'], [0.5, '#6a4a34'], [1, '#2a1a12']]), 1.2);
  // nocked arrow
  c.strokeStyle = '#8a6a4a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, 0); c.lineTo(20, 0); c.stroke();
  poly(c, [[19, -2.5], [25, 0], [19, 2.5]]); fs(c, steelH(c, 22, 3), 1);
  c.restore();
};
ITEM.crossbow = (c, r) => diag(c, () => {
  // stock
  poly(c, [[-3, -20], [3, -20], [4, 14], [7, 26], [-1, 27], [-4, 14]]); fs(c, woodH(c, 0, 4));
  c.fillStyle = '#2a1a10'; c.fillRect(-1, -18, 2, 26);
  // prod
  c.beginPath(); c.moveTo(-22, -6); c.quadraticCurveTo(0, -22, 22, -6); c.strokeStyle = OUT; c.lineWidth = 5.5; c.lineCap = 'round'; c.stroke();
  c.beginPath(); c.moveTo(-22, -6); c.quadraticCurveTo(0, -22, 22, -6); c.strokeStyle = lg(c, -22, 0, 22, 0, [[0, STEEL[3]], [0.5, STEEL[0]], [1, STEEL[3]]]); c.lineWidth = 3; c.stroke();
  // string
  c.strokeStyle = '#d8d0b8'; c.lineWidth = 1; c.beginPath(); c.moveTo(-22, -6); c.lineTo(0, 4); c.lineTo(22, -6); c.stroke();
  // bolt
  c.strokeStyle = '#6a5038'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -24); c.stroke();
  poly(c, [[-2.5, -23], [0, -29], [2.5, -23]]); fs(c, STEEL[1], 1);
  rr(c, -4, -4, 8, 5, 1); fs(c, STEEL[2], 1.2);
  c.fillStyle = '#20150e'; c.fillRect(-1, 10, 6, 1.6);
});
ITEM.staff = (c, r) => diag(c, () => {
  c.beginPath(); c.moveTo(-1.5, -14); c.quadraticCurveTo(-3, 6, -1, 28); c.lineTo(2.5, 28); c.quadraticCurveTo(1, 6, 2.5, -14); c.closePath(); fs(c, woodH(c, 0.5, 3));
  for (const y of [0, 14]) { rr(c, -3, y, 6.5, 3, 1); fs(c, goldH(c, 0, 3), 1); }
  // claw holding a gem
  const gc = ['#ff9a3a', '#ff9a3a', '#ffb347', '#ff7a2a', '#ff6a1a'][r];
  glowDot(c, 0.5, -21, 14, gc, 0.85);
  c.strokeStyle = OUT; c.lineWidth = 3.6; c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5, -13); c.quadraticCurveTo(s * 9, -18, s * 4, -27); c.stroke(); }
  c.strokeStyle = goldH(c, 0, 8); c.lineWidth = 2;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5, -13); c.quadraticCurveTo(s * 9, -18, s * 4, -27); c.stroke(); }
  gem(c, 0.5, -20.5, 5, gc);
});
ITEM.wand = (c, r) => diag(c, () => {
  c.beginPath(); c.moveTo(-1.5, -12); c.lineTo(1.5, -12); c.lineTo(2.8, 24); c.lineTo(-2.8, 24); c.closePath(); fs(c, lg(c, -3, 0, 3, 0, [[0, '#3a2014'], [0.4, '#8a5432'], [1, '#2a160c']]));
  rr(c, -3.4, 12, 6.8, 13, 2); fs(c, lg(c, -3, 0, 3, 0, [[0, '#20140e'], [0.5, '#5a3a2a'], [1, '#140a06']]), 1.2);
  rr(c, -3.6, 10, 7.2, 3, 1); fs(c, goldH(c, 0, 3.6), 1);
  glowDot(c, 0, -16, 13, '#ffb347', 0.9);
  // star tip
  c.save(); c.translate(0, -16); poly(c, [[0, -7], [1.8, -1.8], [7, 0], [1.8, 1.8], [0, 7], [-1.8, 1.8], [-7, 0], [-1.8, -1.8]]); fs(c, '#fff1c0', 1); c.restore();
});
ITEM.shield = (c, r) => {
  const path = () => { c.beginPath(); c.moveTo(13, 9); c.lineTo(51, 9); c.lineTo(51, 26); c.quadraticCurveTo(50, 46, 32, 57); c.quadraticCurveTo(14, 46, 13, 26); c.closePath(); };
  path(); fs(c, lg(c, 13, 9, 51, 57, [[0, '#e0e4e8'], [0.5, '#8a929a'], [1, '#3a4046']]), 2);
  c.save(); c.translate(32, 33); c.scale(0.8, 0.8); c.translate(-32, -33); path(); c.restore();
  fs(c, lg(c, 13, 9, 51, 57, [[0, '#2c4a7a'], [1, '#14223a']]), 1.2);
  // amber lantern emblem
  c.save(); c.translate(32, 31);
  poly(c, [[-4, -9], [4, -9], [6, -6], [6, 7], [-6, 7], [-6, -6]]); fs(c, '#2a2016', 1.2);
  glowDot(c, 0, 0, 10, '#ffb347', 0.9);
  rr(c, -4, -5, 8, 10, 1); fs(c, rg(c, 0, 0, 0, 7, [[0, '#fff2c0'], [0.5, '#ffb347'], [1, '#c05a10']]), 1);
  c.strokeStyle = '#d8b060'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -11, 2.5, 0, Math.PI * 2); c.stroke();
  c.restore();
  rivets(c, [[17, 13], [47, 13], [17, 30], [47, 30], [32, 52]], 1.4);
  highlight(c, [[15, 11], [49, 11]], 0.6);
};
ITEM.orb = (c, r) => {
  // claw stand
  poly(c, [[22, 54], [42, 54], [38, 48], [26, 48]]); fs(c, goldH(c, 32, 10));
  const oc = ['#ffb347', '#ffb347', '#ffd070', '#ff8a3a', '#ff6a1a'][r];
  glowDot(c, 32, 30, 24, oc, 0.7);
  c.beginPath(); c.arc(32, 30, 15, 0, 7); fs(c, rg(c, 27, 24, 1, 17, [[0, '#fffbe8'], [0.25, oc], [0.75, '#7a2a08'], [1, '#2a0c04']]), 2);
  // swirl
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,170,0.6)'; c.lineWidth = 1.6;
  c.beginPath(); c.arc(32, 31, 8, 0.4, 3.6); c.stroke(); c.beginPath(); c.arc(33, 29, 4, 3.4, 6.2); c.stroke(); c.restore();
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.ellipse(26, 23, 3.5, 2.2, -0.6, 0, 7); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(32 + s * 7, 48); c.quadraticCurveTo(32 + s * 17, 44, 32 + s * 13, 34); c.stroke(); }
  c.strokeStyle = goldH(c, 32, 16); c.lineWidth = 1.8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(32 + s * 7, 48); c.quadraticCurveTo(32 + s * 17, 44, 32 + s * 13, 34); c.stroke(); }
};
ITEM.quiver = (c, r) => diag(c, () => {
  // arrows sticking out
  const fl = ['#d8d0c0', '#8a3a2a', '#d8d0c0', '#3a5a3a'];
  [-5, -1.5, 2, 5.5].forEach((x, i) => {
    const top = -27 + (i % 2) * 3;
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, top + 4); c.lineTo(x, -10); c.stroke();
    poly(c, [[x - 2.4, top + 8], [x, top], [x + 2.4, top + 8], [x, top + 6]]); fs(c, fl[i], 1);
  });
  // tube
  c.beginPath(); c.moveTo(-8, -14); c.lineTo(8, -14); c.lineTo(7, 24); c.quadraticCurveTo(0, 28, -7, 24); c.closePath();
  fs(c, lg(c, -8, 0, 8, 0, [[0, LEATHER[1]], [0.3, LEATHER[0]], [1, LEATHER[2]]]));
  rr(c, -9, -16, 18, 5, 2); fs(c, '#3a2416', 1.4);
  rr(c, -8.4, 8, 16.8, 3.5, 1); fs(c, '#3a2416', 1);
  rivets(c, [[-5, 9.7], [5, 9.7]], 1);
  c.strokeStyle = 'rgba(255,220,170,0.35)'; c.lineWidth = 1; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(-5, -10); c.lineTo(-5, 22); c.stroke(); c.setLineDash([]);
});
// ---- helms ----
ITEM.cap = (c) => {
  c.beginPath(); c.moveTo(12, 40); c.quadraticCurveTo(12, 14, 32, 13); c.quadraticCurveTo(52, 14, 52, 40); c.closePath();
  fs(c, lg(c, 12, 14, 52, 40, [[0, LEATHER[0]], [0.6, LEATHER[1]], [1, LEATHER[2]]]), 2);
  rr(c, 10, 36, 44, 8, 3); fs(c, lg(c, 0, 36, 0, 44, [[0, '#8a5e3a'], [1, '#3a2414']]), 1.6);
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(32, 14); c.lineTo(32, 36); c.stroke();
  c.setLineDash([2, 2]); c.strokeStyle = 'rgba(255,220,170,0.5)'; c.beginPath(); c.moveTo(12, 40); c.lineTo(52, 40); c.stroke(); c.setLineDash([]);
  highlight(c, [[18, 30], [22, 20], [30, 16]], 0.4);
};
ITEM.helm = (c) => {
  c.beginPath(); c.moveTo(12, 44); c.lineTo(12, 30); c.quadraticCurveTo(13, 11, 32, 10); c.quadraticCurveTo(51, 11, 52, 30); c.lineTo(52, 44); c.lineTo(38, 44); c.lineTo(36, 34); c.lineTo(28, 34); c.lineTo(26, 44); c.closePath();
  fs(c, lg(c, 12, 10, 52, 44, [[0, STEEL[0]], [0.45, STEEL[1]], [1, STEEL[3]]]), 2);
  // nasal
  poly(c, [[29.5, 22], [34.5, 22], [34, 52], [30, 52]]); fs(c, steelH(c, 32, 3), 1.4);
  rr(c, 11, 28, 42, 5, 1.5); fs(c, lg(c, 0, 28, 0, 33, [[0, '#c0a060'], [1, '#6a4a1a']]), 1.4);
  c.strokeStyle = 'rgba(30,30,40,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(32, 11); c.lineTo(32, 28); c.stroke();
  rivets(c, [[16, 30.5], [24, 30.5], [40, 30.5], [48, 30.5]]);
  highlight(c, [[17, 26], [20, 17], [29, 12.5]], 0.6);
};
ITEM.greathelm = (c) => {
  c.beginPath(); c.moveTo(14, 56); c.lineTo(13, 20); c.quadraticCurveTo(14, 8, 32, 8); c.quadraticCurveTo(50, 8, 51, 20); c.lineTo(50, 56); c.closePath();
  fs(c, lg(c, 13, 8, 51, 56, [[0, STEEL[0]], [0.4, STEEL[1]], [1, STEEL[3]]]), 2);
  // eye slit
  rr(c, 15, 26, 34, 5, 1.5); fs(c, '#0a0a10', 1);
  const vis = c.createLinearGradient(0, 26, 0, 31); vis.addColorStop(0, 'rgba(255,170,80,0)'); vis.addColorStop(0.5, 'rgba(255,170,80,0.5)'); vis.addColorStop(1, 'rgba(255,170,80,0)');
  c.fillStyle = vis; c.fillRect(18, 27, 28, 3);
  // vertical ridge + breathing holes
  poly(c, [[30.5, 31], [33.5, 31], [33.5, 56], [30.5, 56]]); fs(c, steelH(c, 32, 2), 1);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.fillStyle = '#101014'; c.beginPath(); c.arc(38 + j * 4, 38 + i * 4, 1.1, 0, 7); c.fill(); }
  rr(c, 13, 19, 38, 3.5, 1); fs(c, goldH(c, 32, 19), 1);
  highlight(c, [[17, 50], [16, 22], [22, 12]], 0.55);
};
ITEM.hood = (c) => {
  c.beginPath(); c.moveTo(10, 56); c.quadraticCurveTo(12, 30, 24, 16); c.quadraticCurveTo(32, 4, 40, 10); c.quadraticCurveTo(52, 22, 54, 56); c.closePath();
  fs(c, lg(c, 10, 8, 54, 56, [[0, '#5e7a46'], [0.55, '#3a5030'], [1, '#18241a']]), 2);
  // face opening
  c.beginPath(); c.moveTo(22, 52); c.quadraticCurveTo(20, 28, 32, 22); c.quadraticCurveTo(44, 28, 42, 52); c.closePath();
  fs(c, rg(c, 32, 40, 2, 18, [[0, '#050608'], [0.7, '#0e1210'], [1, '#26301e']]), 1.4);
  // glinting eyes
  c.fillStyle = 'rgba(190,150,255,0.85)'; c.beginPath(); c.ellipse(28, 36, 1.8, 0.9, 0.2, 0, 7); c.ellipse(36, 36, 1.8, 0.9, -0.2, 0, 7); c.fill();
  c.strokeStyle = 'rgba(200,230,160,0.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(16, 50); c.quadraticCurveTo(17, 30, 28, 15); c.stroke();
};
ITEM.circlet = (c, r) => {
  c.lineCap = 'round';
  c.beginPath(); c.ellipse(32, 36, 20, 9, 0, 0, Math.PI * 2); c.strokeStyle = OUT; c.lineWidth = 7; c.stroke();
  c.beginPath(); c.ellipse(32, 36, 20, 9, 0, 0, Math.PI * 2); c.strokeStyle = lg(c, 12, 0, 52, 0, [[0, GOLD[3]], [0.3, GOLD[0]], [0.6, GOLD[1]], [1, GOLD[3]]]); c.lineWidth = 4; c.stroke();
  // front ornament
  poly(c, [[25, 44], [32, 26], [39, 44]]); fs(c, goldH(c, 32, 7), 1.4);
  gem(c, 32, 38, 4.2, ['#ff5a40', '#6c8cff', '#ffd54a', '#c070ff', '#ff8a2a'][r] || '#ff5a40');
  c.beginPath(); c.ellipse(32, 36, 20, 9, 0, Math.PI * 1.05, Math.PI * 1.45); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.stroke();
};
// ---- chest armour ----
function torso(c, fill, opts = {}) {
  c.beginPath();
  c.moveTo(20, 10); c.lineTo(26, 12); c.quadraticCurveTo(32, 17, 38, 12); c.lineTo(44, 10);
  c.lineTo(54, 16); c.lineTo(56, 30); c.lineTo(48, 32); c.lineTo(46, opts.long ? 58 : 52);
  c.lineTo(18, opts.long ? 58 : 52); c.lineTo(16, 32); c.lineTo(8, 30); c.lineTo(10, 16); c.closePath();
  fs(c, fill, 2);
}
ITEM.robe = (c) => {
  c.beginPath();
  c.moveTo(21, 8); c.lineTo(27, 10); c.quadraticCurveTo(32, 15, 37, 10); c.lineTo(43, 8);
  c.lineTo(55, 16); c.lineTo(58, 34); c.lineTo(48, 34); c.lineTo(52, 58); c.lineTo(12, 58); c.lineTo(16, 34); c.lineTo(6, 34); c.lineTo(9, 16); c.closePath();
  fs(c, lg(c, 6, 8, 58, 58, [[0, '#9a3a2a'], [0.5, '#6a2018'], [1, '#2e0c08']]), 2);
  // gold trim down the middle + hem
  poly(c, [[30, 13], [34, 13], [35, 58], [29, 58]]); fs(c, goldH(c, 32, 3), 1);
  poly(c, [[13, 54], [51, 54], [52, 58], [12, 58]]); fs(c, goldH(c, 32, 20), 1);
  rr(c, 16, 30, 32, 4, 1); fs(c, '#3a1a10', 1.2);
  rr(c, 29.5, 29, 5, 6, 1); fs(c, goldH(c, 32, 3), 1);
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; for (const x of [22, 42]) { c.beginPath(); c.moveTo(x, 36); c.lineTo(x + (x < 32 ? -3 : 3), 56); c.stroke(); }
  highlight(c, [[12, 18], [20, 11]], 0.4);
};
ITEM.leather = (c) => {
  torso(c, lg(c, 8, 10, 56, 52, [[0, LEATHER[0]], [0.5, LEATHER[1]], [1, LEATHER[2]]]));
  // laces
  c.strokeStyle = '#d8c8a0'; c.lineWidth = 1;
  for (let y = 18; y < 44; y += 5) { c.beginPath(); c.moveTo(29, y); c.lineTo(35, y + 3); c.moveTo(35, y); c.lineTo(29, y + 3); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(32, 15); c.lineTo(32, 52); c.stroke();
  rr(c, 17, 42, 30, 5, 1); fs(c, '#3a2414', 1.2); rr(c, 29, 41, 6, 7, 1); fs(c, STEEL[1], 1);
  rivets(c, [[14, 19], [50, 19], [20, 24], [44, 24]], 1.1);
  c.setLineDash([2, 2]); c.strokeStyle = 'rgba(255,220,170,0.45)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(19, 30); c.lineTo(19, 50); c.moveTo(45, 30); c.lineTo(45, 50); c.stroke(); c.setLineDash([]);
};
ITEM.mail = (c) => {
  torso(c, lg(c, 8, 10, 56, 52, [[0, '#c8ccd0'], [0.5, '#80868e'], [1, '#3a3e44']]));
  c.save(); c.beginPath(); c.moveTo(20, 10); c.lineTo(26, 12); c.quadraticCurveTo(32, 17, 38, 12); c.lineTo(44, 10); c.lineTo(54, 16); c.lineTo(56, 30); c.lineTo(48, 32); c.lineTo(46, 52); c.lineTo(18, 52); c.lineTo(16, 32); c.lineTo(8, 30); c.lineTo(10, 16); c.closePath(); c.clip();
  c.strokeStyle = 'rgba(20,22,26,0.55)'; c.lineWidth = 0.8;
  for (let y = 10; y < 56; y += 3) for (let x = 6 + ((y / 3) % 2) * 1.5; x < 58; x += 3) { c.beginPath(); c.arc(x, y, 1.4, 0, Math.PI); c.stroke(); }
  c.restore();
  rr(c, 17, 44, 30, 4, 1); fs(c, '#3a2a1c', 1.2);
  highlight(c, [[12, 18], [20, 12], [26, 13]], 0.6);
};
ITEM.plate = (c) => {
  // pauldrons
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(32 + s * 19, 18, 10, 8, s * 0.4, 0, Math.PI * 2); fs(c, lg(c, 32 + s * 19 - 10, 10, 32 + s * 19 + 10, 26, [[0, STEEL[0]], [0.5, STEEL[1]], [1, STEEL[3]]]), 1.8); }
  c.beginPath(); c.moveTo(18, 12); c.lineTo(26, 14); c.quadraticCurveTo(32, 18, 38, 14); c.lineTo(46, 12); c.lineTo(47, 34); c.quadraticCurveTo(46, 48, 40, 54); c.lineTo(24, 54); c.quadraticCurveTo(18, 48, 17, 34); c.closePath();
  fs(c, lg(c, 17, 12, 47, 54, [[0, STEEL[0]], [0.35, STEEL[1]], [0.7, STEEL[2]], [1, STEEL[3]]]), 2);
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(32, 18); c.lineTo(32, 52); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.moveTo(33.2, 18); c.lineTo(33.2, 52); c.stroke();
  for (const y of [42, 48]) { c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(19, y); c.quadraticCurveTo(32, y + 3, 45, y); c.stroke(); }
  rr(c, 23, 30, 18, 3, 1); fs(c, goldH(c, 32, 9), 1);
  rivets(c, [[20, 16], [44, 16], [20, 38], [44, 38]]);
};
// ---- hands / feet ----
ITEM.gloves = (c) => {
  c.beginPath(); c.moveTo(20, 56); c.lineTo(20, 38); c.lineTo(14, 30); c.quadraticCurveTo(12, 26, 16, 25); c.lineTo(22, 30); c.lineTo(22, 16); c.quadraticCurveTo(25, 12, 27, 16); c.lineTo(28, 28);
  c.lineTo(29, 12); c.quadraticCurveTo(32, 9, 34, 12); c.lineTo(34, 28); c.lineTo(36, 14); c.quadraticCurveTo(39, 11, 40, 15); c.lineTo(40, 29); c.lineTo(42, 19); c.quadraticCurveTo(45, 17, 45, 21); c.lineTo(44, 40); c.lineTo(42, 56); c.closePath();
  fs(c, lg(c, 12, 12, 46, 56, [[0, LEATHER[0]], [0.5, LEATHER[1]], [1, LEATHER[2]]]), 2);
  rr(c, 18, 44, 26, 12, 2); fs(c, lg(c, 0, 44, 0, 56, [[0, '#6a4630'], [1, '#2e1c10']]), 1.6);
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1; for (const x of [28, 34, 40]) { c.beginPath(); c.moveTo(x, 29); c.lineTo(x, 40); c.stroke(); }
  c.setLineDash([2, 2]); c.strokeStyle = 'rgba(255,220,170,0.5)'; c.beginPath(); c.moveTo(19, 47); c.lineTo(43, 47); c.stroke(); c.setLineDash([]);
};
ITEM.gauntlets = (c) => {
  rr(c, 17, 42, 28, 15, 3); fs(c, lg(c, 17, 0, 45, 0, [[0, STEEL[2]], [0.35, STEEL[0]], [1, STEEL[3]]]), 2);
  c.beginPath(); c.moveTo(18, 44); c.lineTo(13, 30); c.quadraticCurveTo(12, 25, 17, 25); c.lineTo(22, 30); c.lineTo(21, 15); c.quadraticCurveTo(32, 8, 44, 15); c.lineTo(46, 30); c.lineTo(44, 44); c.closePath();
  fs(c, lg(c, 12, 10, 46, 44, [[0, STEEL[0]], [0.5, STEEL[1]], [1, STEEL[3]]]), 2);
  // finger segments
  c.strokeStyle = 'rgba(20,20,26,0.7)'; c.lineWidth = 1.1;
  for (const y of [18, 23, 28]) { c.beginPath(); c.moveTo(22, y); c.quadraticCurveTo(33, y - 3, 45, y); c.stroke(); }
  for (const x of [28, 34, 40]) { c.beginPath(); c.moveTo(x, 13); c.lineTo(x, 30); c.stroke(); }
  rr(c, 16, 40, 30, 4, 1); fs(c, goldH(c, 31, 15), 1);
  rivets(c, [[21, 50], [41, 50], [31, 34]]);
  highlight(c, [[22, 52], [22, 46]], 0.6);
};
ITEM.boots = (c) => {
  c.beginPath(); c.moveTo(20, 8); c.lineTo(38, 8); c.lineTo(38, 38); c.quadraticCurveTo(52, 40, 55, 48); c.lineTo(55, 54); c.lineTo(16, 54); c.lineTo(17, 40); c.closePath();
  fs(c, lg(c, 16, 8, 55, 54, [[0, LEATHER[0]], [0.5, LEATHER[1]], [1, LEATHER[2]]]), 2);
  rr(c, 18, 6, 22, 8, 2); fs(c, lg(c, 0, 6, 0, 14, [[0, '#8a6040'], [1, '#3a2414']]), 1.6);
  rr(c, 15, 50, 41, 5, 1.5); fs(c, '#24160e', 1.4);
  rr(c, 18, 30, 21, 4, 1); fs(c, '#3a2414', 1); rr(c, 26, 29, 5, 6, 1); fs(c, STEEL[1], 1);
  c.setLineDash([2, 2]); c.strokeStyle = 'rgba(255,220,170,0.45)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(36, 16); c.lineTo(36, 38); c.quadraticCurveTo(48, 40, 52, 48); c.stroke(); c.setLineDash([]);
  highlight(c, [[21, 46], [21, 18]], 0.35);
};
ITEM.greaves = (c) => {
  c.beginPath(); c.moveTo(20, 6); c.lineTo(40, 6); c.lineTo(38, 38); c.quadraticCurveTo(52, 40, 56, 48); c.lineTo(56, 54); c.lineTo(16, 54); c.lineTo(18, 38); c.closePath();
  fs(c, lg(c, 16, 6, 56, 54, [[0, STEEL[0]], [0.45, STEEL[1]], [1, STEEL[3]]]), 2);
  // knee cop
  c.beginPath(); c.ellipse(29, 12, 9, 6, 0, 0, 7); fs(c, rg(c, 26, 10, 0, 10, [[0, '#ffffff'], [0.4, STEEL[1]], [1, STEEL[3]]]), 1.6);
  for (const y of [24, 31, 44]) { c.strokeStyle = 'rgba(15,15,20,0.65)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(19, y); c.lineTo(39 + (y > 40 ? 10 : 0), y + (y > 40 ? 1 : 0)); c.stroke(); }
  rr(c, 15, 50, 42, 5, 1.5); fs(c, '#1a1a20', 1.4);
  rivets(c, [[22, 27], [36, 27], [44, 47]]);
  highlight(c, [[21, 36], [22, 18]], 0.6);
};
// ---- jewellery & consumables ----
ITEM.ring = (c, r) => {
  c.beginPath(); c.ellipse(32, 38, 15, 13, 0, 0, Math.PI * 2); c.strokeStyle = OUT; c.lineWidth = 8; c.stroke();
  c.beginPath(); c.ellipse(32, 38, 15, 13, 0, 0, Math.PI * 2); c.strokeStyle = lg(c, 17, 25, 47, 51, [[0, GOLD[0]], [0.4, GOLD[1]], [1, GOLD[3]]]); c.lineWidth = 5; c.stroke();
  c.beginPath(); c.ellipse(32, 38, 15, 13, 0, Math.PI * 1.1, Math.PI * 1.5); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.2; c.stroke();
  poly(c, [[24, 27], [40, 27], [36, 20], [28, 20]]); fs(c, goldH(c, 32, 8), 1.4);
  gem(c, 32, 18, 6.5, ['#d84040', '#6c8cff', '#ffd54a', '#c070ff', '#ff8a2a'][r] || '#d84040');
};
ITEM.amulet = (c, r) => {
  c.strokeStyle = '#2a2418'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 6); c.quadraticCurveTo(14, 34, 32, 36); c.quadraticCurveTo(50, 34, 52, 6); c.stroke();
  c.setLineDash([2.2, 1.6]); c.strokeStyle = GOLD[1]; c.lineWidth = 2; c.beginPath(); c.moveTo(12, 6); c.quadraticCurveTo(14, 34, 32, 36); c.quadraticCurveTo(50, 34, 52, 6); c.stroke(); c.setLineDash([]);
  // pendant
  poly(c, [[32, 32], [44, 42], [32, 58], [20, 42]]); fs(c, goldH(c, 32, 12), 1.8);
  gem(c, 32, 44, 6.5, ['#ff8a2a', '#6c8cff', '#ffd54a', '#c070ff', '#ff6a1a'][r] || '#ff8a2a');
};
function potion(c, liquid, dark) {
  // round flask
  c.beginPath(); c.moveTo(27, 12); c.lineTo(37, 12); c.lineTo(37, 22); c.quadraticCurveTo(52, 28, 51, 42); c.quadraticCurveTo(50, 57, 32, 57); c.quadraticCurveTo(14, 57, 13, 42); c.quadraticCurveTo(12, 28, 27, 22); c.closePath();
  fs(c, 'rgba(180,200,210,0.25)', 2);
  c.save(); c.clip();
  c.fillStyle = rg(c, 28, 40, 2, 22, [[0, '#ffffff'], [0.2, liquid], [1, dark]]); c.fillRect(10, 30, 44, 30);
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(32, 30.5, 17, 2.5, 0, 0, 7); c.fill();
  // bubbles
  c.fillStyle = 'rgba(255,255,255,0.6)'; for (const [x, y, rr2] of [[38, 44, 1.6], [26, 48, 1.1], [34, 38, 1]]) { c.beginPath(); c.arc(x, y, rr2, 0, 7); c.fill(); }
  c.restore();
  // glass highlight
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(32, 42, 13, Math.PI * 1.05, Math.PI * 1.4); c.stroke();
  // cork
  rr(c, 26, 6, 12, 8, 2); fs(c, lg(c, 26, 0, 38, 0, [[0, '#7a5a3a'], [0.4, '#b08a5a'], [1, '#4a3420']]), 1.6);
  rr(c, 25, 13, 14, 3, 1); fs(c, '#5a4a3a', 1.2);
}
ITEM.potion_hp = (c) => potion(c, '#e02a2a', '#3a0408');
ITEM.potion_mp = (c) => potion(c, '#3a6aff', '#060c3a');
ITEM.gold = (c) => {
  const coin = (x, y, s = 1) => {
    c.beginPath(); c.ellipse(x, y + 2 * s, 9 * s, 4 * s, 0, 0, Math.PI * 2); fs(c, '#6a4a10', 1.2);
    c.beginPath(); c.ellipse(x, y, 9 * s, 4 * s, 0, 0, Math.PI * 2); fs(c, lg(c, x - 9 * s, y - 4, x + 9 * s, y + 4, [[0, GOLD[0]], [0.5, GOLD[1]], [1, GOLD[2]]]), 1.2);
    c.beginPath(); c.ellipse(x, y, 5.5 * s, 2.2 * s, 0, 0, Math.PI * 2); c.strokeStyle = 'rgba(120,80,20,0.7)'; c.lineWidth = 0.8; c.stroke();
  };
  for (let i = 0; i < 4; i++) coin(20, 50 - i * 3.6);
  for (let i = 0; i < 6; i++) coin(40, 52 - i * 3.6);
  for (let i = 0; i < 3; i++) coin(30, 56 - i * 3.6, 0.9);
  coin(46, 30, 0.85); coin(18, 34, 0.8);
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,240,180,0.9)';
  poly(c, [[40, 22], [41, 26], [45, 27], [41, 28], [40, 32], [39, 28], [35, 27], [39, 26]]); c.fill(); c.restore();
};

// ---------------------------------------------------------------------------------------------
// slot frame
// ---------------------------------------------------------------------------------------------
function slotBg(c, rarity, theme) {
  rr(c, 1, 1, 62, 62, 7);
  const base = theme || ['#1c1d24', '#161a2a', '#1f1c14', '#1c1424', '#22160e'][rarity] || '#1c1d24';
  c.fillStyle = rg(c, 32, 26, 4, 46, [[0, base === theme ? theme : lighten(base, 18)], [1, '#07080b']]);
  c.fill();
  if (rarity > 0) { c.fillStyle = rg(c, 32, 34, 2, 34, [[0, hexA(RARITY_COLORS[rarity], 0.22)], [1, hexA(RARITY_COLORS[rarity], 0)]]); c.fill(); }
  // bevel
  c.save(); rr(c, 1, 1, 62, 62, 7); c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 2; c.beginPath(); c.moveTo(3, 60); c.lineTo(3, 4); c.lineTo(60, 4); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.moveTo(4, 61); c.lineTo(61, 61); c.lineTo(61, 4); c.stroke();
  c.restore();
}
function lighten(hex, amt) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.min(255, v + amt); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function slotBorder(c, rarity) {
  const col = RARITY_COLORS[rarity] || RARITY_COLORS[0];
  rr(c, 1.5, 1.5, 61, 61, 7);
  c.lineWidth = rarity ? 2.2 : 1.4;
  c.strokeStyle = rarity ? col : 'rgba(200,200,200,0.35)';
  if (rarity >= 2) { c.save(); c.shadowColor = col; c.shadowBlur = rarity >= 3 ? 7 : 4; c.stroke(); c.restore(); }
  c.stroke();
  rr(c, 4, 4, 56, 56, 5); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke();
  if (rarity >= 3) { // corner studs
    for (const [x, y] of [[5, 5], [59, 5], [5, 59], [59, 59]]) { c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fillStyle = col; c.fill(); }
  }
}

function compose(size, drawBg, drawObj, glowCol, drawFg) {
  const cv = mk(size);
  const c = cv.getContext('2d');
  c.scale(size / 64, size / 64);
  drawBg(c);
  // object layer
  const ob = mk(size); const oc = ob.getContext('2d'); oc.scale(size / 64, size / 64);
  drawObj(oc);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (glowCol) { c.shadowColor = glowCol; c.shadowBlur = size * 0.14; c.drawImage(ob, 0, 0); }
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = size * 0.05; c.shadowOffsetX = size * 0.02; c.shadowOffsetY = size * 0.035;
  c.drawImage(ob, 0, 0);
  c.restore();
  if (drawFg) drawFg(c);
  return cv.toDataURL('image/png');
}

export function itemIcon(base, rarity = 0, size = 64) {
  rarity = Math.max(0, Math.min(4, rarity | 0));
  const key = 'i:' + base + ':' + rarity + ':' + size;
  if (_cache.has(key)) return _cache.get(key);
  const draw = ITEM[base] || ITEM[String(base).replace(/s$/, '')] || unknownItem;
  const glow = rarity >= 2 ? hexA(RARITY_COLORS[rarity], rarity === 4 ? 0.95 : 0.7) : null;
  const url = compose(size, (c) => slotBg(c, rarity), (c) => {
    // inset so outlines/glows fit
    c.translate(32, 32); c.scale(0.86, 0.86); c.translate(-32, -32);
    draw(c, rarity);
    if (rarity === 4) wickforgedSparks(c);
  }, glow, (c) => slotBorder(c, rarity));
  _cache.set(key, url);
  return url;
}
function unknownItem(c) { c.font = 'bold 36px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c8c8c8'; c.fillText('?', 32, 34); }
function wickforgedSparks(c) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const [x, y, r] of [[14, 50, 3], [50, 16, 2.5], [46, 48, 2], [18, 18, 1.8]]) glowDot(c, x, y, r * 2.2, '#ff8a2a', 0.9);
  c.restore();
}

// ---------------------------------------------------------------------------------------------
// skill icons
// ---------------------------------------------------------------------------------------------
const CLASS_OF = { strike: 'warden', bash: 'warden', leap: 'warden', warcry: 'warden', whirl: 'warden', quake: 'warden', shot: 'stalker', multi: 'stalker', roll: 'stalker', trap: 'stalker', pierce: 'stalker', rain: 'stalker', ember: 'lampwright', flare: 'lampwright', mend: 'lampwright', blink: 'lampwright', pillar: 'lampwright', sentinel: 'lampwright' };
const THEME = {
  warden: { bg0: '#2c3440', bg1: '#0c0f14', rim: '#c89a4a', a: '#ffb347', b: '#d8dee6', dark: '#3a4250' },
  stalker: { bg0: '#1e3424', bg1: '#080e0a', rim: '#8a6ac8', a: '#9ad070', b: '#b890ff', dark: '#24342a' },
  lampwright: { bg0: '#46200e', bg1: '#100604', rim: '#e8a040', a: '#ffb347', b: '#ff6a1a', dark: '#4a2410' },
};
function skillBg(c, T) {
  rr(c, 1, 1, 62, 62, 8);
  c.fillStyle = rg(c, 32, 30, 3, 44, [[0, T.bg0], [1, T.bg1]]); c.fill();
  // subtle radial rays
  c.save(); rr(c, 1, 1, 62, 62, 8); c.clip(); c.globalAlpha = 0.07; c.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(32, 32); c.lineTo(32 + Math.cos(a) * 50, 32 + Math.sin(a) * 50); c.lineTo(32 + Math.cos(a + 0.13) * 50, 32 + Math.sin(a + 0.13) * 50); c.fill(); }
  c.restore();
  c.save(); rr(c, 1, 1, 62, 62, 8); c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; c.beginPath(); c.moveTo(3, 60); c.lineTo(3, 4); c.lineTo(60, 4); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.moveTo(4, 61); c.lineTo(61, 61); c.lineTo(61, 4); c.stroke();
  c.restore();
}
function skillBorder(c, T) {
  rr(c, 1.5, 1.5, 61, 61, 8); c.lineWidth = 2; c.strokeStyle = T.rim; c.stroke();
  rr(c, 4.5, 4.5, 55, 55, 6); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,0.65)'; c.stroke();
}
function arrow(c, x0, y0, x1, y1, col = '#d8d0c0', head = '#e8eef4', w = 2.2, fletch = '#c8c0b0') {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  c.save(); c.translate(x0, y0); c.rotate(a);
  c.strokeStyle = OUT; c.lineWidth = w + 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(L - 4, 0); c.stroke();
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(L - 4, 0); c.stroke();
  poly(c, [[L - 6, -3.6], [L + 2, 0], [L - 6, 3.6]]); fs(c, head, 1.2);
  poly(c, [[0, 0], [5, -3.5], [8, -3.5], [4, 0], [8, 3.5], [5, 3.5]]); fs(c, fletch, 1);
  c.restore();
}
function flameShape(c, x, y, w, h, cols, lean = 0) {
  c.beginPath(); c.moveTo(x, y);
  c.bezierCurveTo(x - w, y - h * 0.15, x - w * 0.9, y - h * 0.55, x + lean, y - h);
  c.bezierCurveTo(x + w * 0.2 + lean * 0.5, y - h * 0.65, x + w * 1.1, y - h * 0.45, x + w * 0.6, y - h * 0.1);
  c.quadraticCurveTo(x + w * 0.4, y + h * 0.05, x, y); c.closePath();
  fs(c, lg(c, x, y, x, y - h, cols.map((col, i) => [i / (cols.length - 1), col])), 1.4);
}
function swordShape(c, len = 40, steel = true) {
  poly(c, [[-3, 6], [-3, -len * 0.6], [0, -len * 0.75], [3, -len * 0.6], [3, 6]]); fs(c, steelH(c, 0, 3), 1.4);
  rr(c, -9, 5, 18, 3.5, 1); fs(c, goldH(c, 0, 9), 1.2);
  rr(c, -2, 8.5, 4, 8, 1); fs(c, '#4a2e1a', 1.2);
  c.beginPath(); c.arc(0, 18.5, 2.6, 0, 7); fs(c, GOLD[1], 1.2);
}
function burst(c, x, y, r0, r1, n, col, w = 2) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); }
  c.restore();
}
function star(c, x, y, r, r2, n, fill) { const pts = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; const rr2 = i % 2 ? r2 : r; pts.push([x + Math.cos(a) * rr2, y + Math.sin(a) * rr2]); } poly(c, pts); fs(c, fill, 1.4); }

const SKILL = {};
SKILL.strike = (c, T) => {
  // sweeping arc
  c.save(); c.globalCompositeOperation = 'lighter';
  c.beginPath(); c.arc(32, 40, 24, Math.PI * 1.05, Math.PI * 1.95); c.arc(32, 46, 18, Math.PI * 1.9, Math.PI * 1.1, true); c.closePath();
  c.fillStyle = lg(c, 8, 0, 56, 0, [[0, 'rgba(255,179,71,0)'], [0.6, 'rgba(255,179,71,0.55)'], [1, 'rgba(255,240,200,0.95)']]); c.fill(); c.restore();
  c.save(); c.translate(40, 30); c.rotate(Math.PI * 0.32); swordShape(c, 40); c.restore();
};
SKILL.bash = (c, T) => {
  star(c, 44, 26, 15, 6, 8, rg(c, 44, 26, 0, 15, [[0, '#fff6d0'], [0.5, T.a], [1, '#a0501a']]));
  c.save(); c.translate(26, 36); c.rotate(-0.25); c.scale(0.62, 0.62); c.translate(-32, -33); ITEM.shield(c, 0); c.restore();
  burst(c, 44, 26, 17, 24, 6, 'rgba(255,220,150,0.8)', 1.6);
};
SKILL.leap = (c, T) => {
  // arc trajectory
  c.save(); c.setLineDash([4, 3]); c.strokeStyle = 'rgba(220,226,236,0.8)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(10, 46); c.quadraticCurveTo(28, 2, 46, 40); c.stroke(); c.restore();
  // impact
  c.beginPath(); c.ellipse(46, 48, 13, 4.5, 0, 0, 7); c.strokeStyle = T.a; c.lineWidth = 2.4; c.stroke();
  for (const [x, h] of [[36, 9], [42, 13], [50, 12], [56, 8]]) { poly(c, [[x - 3, 48], [x, 48 - h], [x + 3, 48]]); fs(c, lg(c, 0, 48 - h, 0, 48, [[0, '#a8a29a'], [1, '#4a4440']]), 1.2); }
  // falling weapon/boot
  c.save(); c.translate(46, 28); c.rotate(Math.PI); c.scale(0.55, 0.55); swordShape(c, 36); c.restore();
  poly(c, [[43, 14], [46, 6], [49, 14]]); fs(c, T.a, 1.2);
};
SKILL.warcry = (c, T) => {
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(32, 34, 12 + i * 7, Math.PI * 1.15, Math.PI * 1.85); c.strokeStyle = hexA('#ffb347', 0.9 - i * 0.25); c.lineWidth = 3 - i * 0.6; c.stroke(); c.beginPath(); c.arc(32, 34, 12 + i * 7, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); }
  c.save(); c.translate(32, 35); c.scale(0.55, 0.55); c.translate(-32, -30); ITEM.helm(c); c.restore();
};
SKILL.whirl = (c, T) => {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(32, 32, 20 - i * 5, i * 2.1, i * 2.1 + 3.6); c.strokeStyle = hexA(i === 1 ? '#d8dee6' : '#ffb347', 0.8); c.lineWidth = 3.4 - i * 0.6; c.stroke(); }
  c.restore();
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 3.6; poly(c, [[32 + Math.cos(a) * (20 - i * 5) - 3, 32 + Math.sin(a) * (20 - i * 5) - 3], [32 + Math.cos(a + 0.35) * (20 - i * 5), 32 + Math.sin(a + 0.35) * (20 - i * 5)], [32 + Math.cos(a) * (20 - i * 5) + 3, 32 + Math.sin(a) * (20 - i * 5) + 3]]); fs(c, i === 1 ? '#d8dee6' : T.a, 1); }
  c.save(); c.translate(32, 32); c.rotate(0.6); c.scale(0.75, 0.75); swordShape(c, 36); c.restore();
};
SKILL.quake = (c, T) => {
  // crack
  poly(c, [[6, 52], [20, 44], [28, 48], [40, 38], [46, 42], [58, 30], [58, 36], [46, 48], [40, 44], [28, 54], [20, 50], [6, 58]]); fs(c, rg(c, 32, 46, 0, 26, [[0, '#fff0c0'], [0.4, '#ff8a2a'], [1, '#5a1a06']]), 1.2);
  // erupting rocks
  for (const [x, y, h, w] of [[16, 44, 16, 6], [30, 40, 24, 7], [46, 32, 22, 6.5]]) { poly(c, [[x - w, y], [x - w * 0.4, y - h], [x + w * 0.5, y - h * 0.85], [x + w, y]]); fs(c, lg(c, x - w, 0, x + w, 0, [[0, '#b8b0a4'], [0.5, '#7a7268'], [1, '#3a3430']]), 1.4); }
  for (const [x, y] of [[22, 14], [38, 10], [52, 14], [12, 24]]) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); fs(c, '#8a8278', 1); }
};
SKILL.shot = (c, T) => {
  c.save(); c.strokeStyle = 'rgba(180,220,140,0.55)'; c.lineWidth = 1.4; for (const o of [-5, 0, 5]) { c.beginPath(); c.moveTo(8 + Math.abs(o), 52 + o * 0.4 - o); c.lineTo(24 + Math.abs(o), 36 + o * 0.4 - o); c.stroke(); } c.restore();
  arrow(c, 14, 50, 52, 12, '#c8a878', '#e8eef4', 2.6, '#9ad070');
};
SKILL.multi = (c, T) => {
  for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.36; arrow(c, 32 - Math.cos(a) * 4, 54 - Math.sin(a) * 4 - 6, 32 + Math.cos(a) * 26, 50 + Math.sin(a) * 40, '#c8a878', '#e8eef4', 2, i ? '#9ad070' : T.b); }
};
SKILL.roll = (c, T) => {
  c.beginPath(); c.arc(30, 32, 16, Math.PI * 0.2, Math.PI * 1.75); c.strokeStyle = OUT; c.lineWidth = 7; c.stroke();
  c.beginPath(); c.arc(30, 32, 16, Math.PI * 0.2, Math.PI * 1.75); c.strokeStyle = lg(c, 14, 0, 46, 0, [[0, '#4a7a3a'], [1, '#c8f0a0']]); c.lineWidth = 4.5; c.stroke();
  poly(c, [[40, 13], [52, 22], [38, 24]]); fs(c, '#c8f0a0', 1.4);
  c.strokeStyle = 'rgba(200,240,170,0.6)'; c.lineWidth = 2; c.lineCap = 'round'; for (const y of [44, 50, 38]) { c.beginPath(); c.moveTo(4 + (y - 38) * 0.3, y); c.lineTo(14, y); c.stroke(); }
};
SKILL.trap = (c, T) => {
  c.beginPath(); c.ellipse(32, 44, 22, 8, 0, 0, 7); fs(c, rg(c, 32, 44, 2, 22, [[0, '#24301e'], [1, '#0a0e08']]), 1.6);
  // jaws with teeth
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(12, 44); c.quadraticCurveTo(32, 44 + s * -30 - (s < 0 ? 0 : 0), 52, 44);
    c.strokeStyle = OUT; c.lineWidth = 5; c.stroke(); c.strokeStyle = steelH(c, 32, 20); c.lineWidth = 3; c.stroke();
  }
  for (let i = 0; i < 7; i++) { const x = 16 + i * 5.3, y = 44 - Math.sin(((x - 12) / 40) * Math.PI) * 14; poly(c, [[x - 2, y], [x, y + 6], [x + 2, y]]); fs(c, '#e8ecf0', 0.8); }
  // thorny vines
  c.strokeStyle = '#6a3a8a'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 52); c.quadraticCurveTo(20, 40, 14, 30); c.moveTo(56, 52); c.quadraticCurveTo(46, 40, 52, 30); c.stroke();
  for (const [x, y] of [[13, 40], [17, 35], [51, 40], [47, 35]]) { poly(c, [[x, y], [x + 3, y - 1], [x + 1, y + 2]]); fs(c, T.b, 0.6); }
};
SKILL.pierce = (c, T) => {
  c.save(); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgba(140,90,255,0.35)'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, 56); c.lineTo(54, 10); c.stroke();
  c.strokeStyle = 'rgba(190,150,255,0.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(10, 54); c.lineTo(54, 10); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(14, 50); c.lineTo(54, 10); c.stroke();
  c.restore();
  // targets pierced (rings)
  for (const t of [0.35, 0.62]) { c.beginPath(); c.ellipse(10 + 44 * t, 54 - 44 * t, 7, 3, -Math.PI / 4, 0, 7); c.strokeStyle = T.b; c.lineWidth = 1.6; c.stroke(); }
  poly(c, [[48, 9], [57, 7], [55, 16]]); fs(c, '#e8dcff', 1.2);
};
SKILL.rain = (c, T) => {
  c.beginPath(); c.ellipse(32, 50, 22, 7, 0, 0, 7); c.strokeStyle = T.a; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(154,208,112,0.15)'; c.fill();
  for (const [x, y] of [[18, 22], [30, 14], [42, 20], [24, 34], [38, 32], [48, 36], [14, 38]]) arrow(c, x - 3, y - 18, x, y + 10, '#c8a878', '#e8eef4', 1.6, '#9ad070');
};
SKILL.ember = (c, T) => {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { c.fillStyle = hexA('#ff6a1a', 0.25 + i * 0.1); c.beginPath(); c.arc(14 + i * 5, 50 - i * 5, 3 + i * 1.3, 0, 7); c.fill(); }
  c.restore();
  glowDot(c, 40, 24, 22, '#ff8a2a', 0.9);
  c.save(); c.translate(40, 24); c.rotate(Math.PI * 0.75); flameShape(c, 0, 10, 10, 26, ['#ffe9b0', '#ffb347', '#ff6a1a', '#a02a06']); c.restore();
  c.beginPath(); c.arc(40, 24, 7, 0, 7); fs(c, rg(c, 38, 22, 0, 8, [[0, '#ffffff'], [0.4, '#ffe0a0'], [1, '#ff8a2a']]), 1.2);
};
SKILL.flare = (c, T) => {
  glowDot(c, 32, 32, 30, '#ffe9a8', 0.9);
  burst(c, 32, 32, 13, 28, 12, 'rgba(255,240,200,0.9)', 2.4);
  burst(c, 32, 32, 12, 22, 12, 'rgba(255,179,71,0.9)', 1.4);
  star(c, 32, 32, 14, 5, 8, rg(c, 32, 32, 0, 14, [[0, '#ffffff'], [0.5, '#fff2c0'], [1, '#ffb347']]));
};
SKILL.mend = (c, T) => {
  c.beginPath(); c.ellipse(32, 48, 22, 7, 0, 0, 7); c.strokeStyle = '#ffb347'; c.lineWidth = 2.4; c.stroke();
  glowDot(c, 32, 30, 22, '#ffb347', 0.6);
  // heart-flame
  c.beginPath(); c.moveTo(32, 46); c.bezierCurveTo(14, 34, 16, 18, 26, 18); c.bezierCurveTo(30, 18, 32, 22, 32, 24); c.bezierCurveTo(32, 22, 34, 18, 38, 18); c.bezierCurveTo(48, 18, 50, 34, 32, 46); c.closePath();
  fs(c, rg(c, 28, 26, 0, 22, [[0, '#fff2c0'], [0.4, '#ff9a4a'], [1, '#a02a10']]), 1.8);
  poly(c, [[30, 26], [34, 26], [34, 30], [38, 30], [38, 34], [34, 34], [34, 38], [30, 38], [30, 34], [26, 34], [26, 30], [30, 30]]); fs(c, '#fffbe8', 1);
};
SKILL.blink = (c, T) => {
  c.save(); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(255,210,140,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(16, 46); c.quadraticCurveTo(30, 12, 48, 22); c.stroke(); c.restore();
  for (const [x, y, s] of [[16, 46, 0.8], [48, 22, 1]]) {
    glowDot(c, x, y, 14 * s, '#ffb347', 0.85);
    star(c, x, y, 10 * s, 3 * s, 4, rg(c, x, y, 0, 10 * s, [[0, '#ffffff'], [1, '#ffb347']]));
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + x; c.fillStyle = '#ffd890'; c.beginPath(); c.arc(x + Math.cos(a) * 12 * s, y + Math.sin(a) * 12 * s, 1.3, 0, 7); c.fill(); }
  }
};
SKILL.pillar = (c, T) => {
  c.beginPath(); c.ellipse(32, 52, 18, 6, 0, 0, 7); fs(c, rg(c, 32, 52, 0, 18, [[0, '#fff0b0'], [0.5, '#ff8a2a'], [1, 'rgba(120,30,0,0.4)']]), 1.2);
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = lg(c, 0, 4, 0, 52, [[0, 'rgba(255,240,200,0.1)'], [0.4, 'rgba(255,179,71,0.8)'], [1, 'rgba(255,255,230,1)']]);
  c.fillStyle = g; poly(c, [[24, 4], [40, 4], [42, 52], [22, 52]]); c.fill();
  c.fillStyle = 'rgba(255,255,240,0.9)'; poly(c, [[30, 4], [34, 4], [35, 52], [29, 52]]); c.fill();
  c.restore();
  flameShape(c, 22, 52, 6, 14, ['#ffe9b0', '#ff8a2a', '#a02a06'], -2); flameShape(c, 42, 52, 6, 16, ['#ffe9b0', '#ff8a2a', '#a02a06'], 2);
};
SKILL.sentinel = (c, T) => {
  glowDot(c, 32, 32, 24, '#ffb347', 0.7);
  // floating lantern
  c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(32, 12, 4, Math.PI, 0); c.stroke();
  c.strokeStyle = GOLD[1]; c.lineWidth = 1.6; c.beginPath(); c.arc(32, 12, 4, Math.PI, 0); c.stroke();
  poly(c, [[24, 18], [40, 18], [36, 13], [28, 13]]); fs(c, '#3a3030', 1.4);
  rr(c, 23, 18, 18, 22, 3); fs(c, rg(c, 32, 29, 1, 14, [[0, '#fffbe0'], [0.4, '#ffb347'], [1, '#a04010']]), 1.8);
  for (const x of [28, 36]) { c.fillStyle = '#2a2020'; c.fillRect(x - 0.8, 18, 1.6, 22); }
  poly(c, [[24, 40], [40, 40], [36, 45], [28, 45]]); fs(c, '#3a3030', 1.4);
  // eye
  c.beginPath(); c.ellipse(32, 29, 5, 3, 0, 0, 7); fs(c, '#fffbe8', 1); c.beginPath(); c.arc(32, 29, 1.6, 0, 7); c.fillStyle = '#a02a06'; c.fill();
  // little ember shots
  for (const [x, y] of [[50, 22], [54, 30], [12, 26]]) glowDot(c, x, y, 5, '#ff8a2a', 0.9);
  c.strokeStyle = 'rgba(255,200,120,0.6)'; c.lineWidth = 1.2; c.setLineDash([2, 2]); c.beginPath(); c.ellipse(32, 52, 14, 4, 0, 0, 7); c.stroke(); c.setLineDash([]);
};

export function skillIcon(skillId, size = 64) {
  const key = 's:' + skillId + ':' + size;
  if (_cache.has(key)) return _cache.get(key);
  const T = THEME[CLASS_OF[skillId]] || THEME.warden;
  const draw = SKILL[skillId] || ((c) => unknownItem(c));
  const url = compose(size, (c) => skillBg(c, T), (c) => { c.translate(32, 32); c.scale(0.9, 0.9); c.translate(-32, -32); draw(c, T); }, null, (c) => skillBorder(c, T));
  _cache.set(key, url);
  return url;
}

export const ITEM_ICON_BASES = Object.keys(ITEM);
export const SKILL_ICON_IDS = Object.keys(SKILL);
