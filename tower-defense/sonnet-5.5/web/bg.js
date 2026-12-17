// Background + terrain for Last Reef: static seabed layer (rebuilt on resize) and animated water layers.
import { MAP } from './data.js';
import { ROUTES } from './sim.js';
import { TAU, OUT, rgba, shade, mix, mkCanvas, mulberry32, drawGlow, drawDisc, ell, circ, fs, line, pointAt, strokeRoute, clamp, glowSprite, bubbleSprite, HEART_C } from './gfx.js';

const G = ROUTES.ground, A = ROUTES.air;
const RW = MAP.roadWidth;

// ------------------------------------------------------------------ geometry helpers
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function distRoute(route, x, y) {
  let d = 1e9;
  for (let i = 0; i < route.n - 1; i++) d = Math.min(d, distSeg(x, y, route.xs[i], route.ys[i], route.xs[i + 1], route.ys[i + 1]));
  return d;
}
function freeSpot(x, y, roadM, padM, airM = 0) {
  if (distRoute(G, x, y) < RW / 2 + roadM) return false;
  if (airM && distRoute(A, x, y) < airM) return false;
  for (const s of MAP.spots) if (Math.hypot(s.x - x, s.y - y) < padM) return false;
  if (Math.hypot(x - MAP.heart[0], y - MAP.heart[1]) < 135) return false;
  if (x < 46 && (Math.abs(y - 170) < 60 || Math.abs(y - 300) < 50)) return false;
  return true;
}

// ------------------------------------------------------------------ caustics tile (tileable worley edges)
function makeCaustics(seed, N = 256, cells = 7) {
  const rnd = mulberry32(seed);
  const cs = N / cells, pts = [];
  for (let i = 0; i < cells * cells; i++) pts.push([(i % cells + rnd()) * cs, (Math.floor(i / cells) + rnd()) * cs]);
  const cv = mkCanvas(N, N), cx = cv.getContext('2d'), img = cx.createImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const gx = Math.floor(x / cs), gy = Math.floor(y / cs);
    let f1 = 1e9, f2 = 1e9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const cxg = ((gx + ox) % cells + cells) % cells, cyg = ((gy + oy) % cells + cells) % cells;
      const p = pts[cyg * cells + cxg];
      const px = p[0] + (gx + ox - cxg) * cs, py = p[1] + (gy + oy - cyg) * cs;
      const dd = Math.hypot(px - x, py - y);
      if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
    }
    const v = (f2 - f1) / cs;
    const k = Math.exp(-v * 9) * 0.95 + Math.exp(-v * 2.2) * 0.08;
    const i = (y * N + x) * 4;
    d[i] = 190; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.min(255, k * 255);
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

function makeShaft() {
  const w = 160, h = 1000, cv = mkCanvas(w, h), x = cv.getContext('2d');
  const gh = x.createLinearGradient(0, 0, w, 0);
  gh.addColorStop(0, 'rgba(255,255,255,0)'); gh.addColorStop(0.5, 'rgba(255,255,255,1)'); gh.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gh; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  const gv = x.createLinearGradient(0, 0, 0, h);
  gv.addColorStop(0, 'rgba(255,255,255,1)'); gv.addColorStop(0.55, 'rgba(255,255,255,0.35)'); gv.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gv; x.fillRect(0, 0, w, h);
  return cv;
}

// ------------------------------------------------------------------ decor
function rockShape(c, x, y, s, rnd, base) {
  const n = 9; const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const r = s * (0.78 + rnd() * 0.34); pts.push([x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 0.82]); }
  c.beginPath(); c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2); }
  c.closePath();
  c.fillStyle = rgba('#02121f', 0.4); c.save(); c.translate(3, 5); c.fill(); c.restore();
  c.fillStyle = base; c.fill(); c.lineWidth = 2; c.strokeStyle = rgba('#031420', 0.8); c.stroke();
  c.save(); c.clip();
  c.fillStyle = rgba('#8fd6d0', 0.18); ell(c, x - s * 0.3, y - s * 0.4, s * 0.75, s * 0.4, -0.4); c.fill();
  c.fillStyle = rgba('#020c16', 0.28); ell(c, x + s * 0.4, y + s * 0.5, s * 0.8, s * 0.45, -0.3); c.fill();
  c.restore();
}
function branchCoral(c, x, y, s, rnd, col, tipCol, glowTips) {
  const seed = (rnd() * 1e9) | 0;
  const pass = (outline) => {
    const r = mulberry32(seed);
    const rec = (px, py, ang, len, w, depth) => {
      const x2 = px + Math.cos(ang) * len, y2 = py + Math.sin(ang) * len;
      c.lineWidth = w + (outline ? 3 : 0); c.strokeStyle = outline ? rgba('#021420', 0.85) : col; c.lineCap = 'round';
      line(c, px, py, x2, y2); c.stroke();
      if (depth > 0) { const n = r() < 0.35 ? 3 : 2; for (let i = 0; i < n; i++) rec(x2, y2, ang + (r() - 0.5) * 1.5, len * (0.68 + r() * 0.1), w * 0.72, depth - 1); }
      else if (!outline) { c.fillStyle = tipCol; circ(c, x2, y2, w * 0.7 + 0.5); c.fill(); }
    };
    const n = 3 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) rec(x + (i - n / 2) * 3, y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.55 + (r() - 0.5) * 0.3, s * (0.5 + r() * 0.2), s * 0.16, 3);
  };
  pass(true); pass(false);
}
function brainCoral(c, x, y, s, rnd, col) {
  circ(c, x, y, s); c.fillStyle = rgba('#02121f', 0.35); c.save(); c.translate(3, 4); c.fill(); c.restore();
  circ(c, x, y, s); fs(c, col, 2, rgba('#031420', 0.85));
  c.save(); c.clip();
  c.strokeStyle = shade(col, -0.35); c.lineWidth = 1.6; c.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const yy = y - s + (i + 0.5) * (2 * s / 9); c.beginPath(); for (let k = 0; k <= 12; k++) { const xx = x - s + k * (2 * s / 12), wy = yy + Math.sin(k * 1.7 + i * 2.1 + x) * 2.4; if (k) c.lineTo(xx, wy); else c.moveTo(xx, wy); } c.stroke(); }
  c.fillStyle = rgba('#ffffff', 0.15); ell(c, x - s * 0.3, y - s * 0.4, s * 0.55, s * 0.28, -0.4); c.fill();
  c.restore();
}
function fanCoral(c, x, y, s, col) {
  c.save(); c.translate(x, y);
  for (const pass of [0, 1]) {
    c.strokeStyle = pass ? col : rgba('#021420', 0.85); c.lineWidth = pass ? 1.6 : 4.2; c.lineCap = 'round';
    for (let i = -6; i <= 6; i++) { const a = -Math.PI / 2 + i * 0.17; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); c.stroke(); }
    if (pass) for (let k = 1; k <= 3; k++) { c.lineWidth = 1; c.beginPath(); c.arc(0, 0, s * k / 3.2, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); c.stroke(); }
  }
  c.restore();
}
function shell(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.rotate(x * 0.37);
  ell(c, 0, 0, s, s * 0.8); fs(c, col, 1.4, rgba('#031420', 0.7));
  c.strokeStyle = rgba('#031420', 0.35); c.lineWidth = 1;
  for (let i = -2; i <= 2; i++) { line(c, -s * 0.8, i * s * 0.28, s * 0.8, i * s * 0.28); c.stroke(); }
  c.restore();
}

// decor layout (deterministic)
function layoutDecor() {
  const rnd = mulberry32(20240229);
  const out = { rocks: [], corals: [], kelp: [], grass: [], shells: [], anem: [] };
  const place = (n, tries, roadM, padM, f) => { let k = 0; for (let i = 0; i < tries && k < n; i++) { const x = rnd() * 1560 + 20, y = rnd() * 880 + 10; if (freeSpot(x, y, roadM, padM)) { f(x, y); k++; } } };
  place(40, 800, 46, 44, (x, y) => out.rocks.push({ x, y, s: 6 + rnd() * 14 }));
  place(22, 800, 56, 60, (x, y) => out.corals.push({ x, y, s: 24 + rnd() * 20, k: ['branch', 'brain', 'fan', 'branch', 'bleach'][Math.floor(rnd() * 5)], c: Math.floor(rnd() * 5), seed: rnd() }));
  place(14, 800, 70, 54, (x, y) => out.kelp.push({ x, y, h: 55 + rnd() * 60, ph: rnd() * 6, n: 3 + Math.floor(rnd() * 3), c: rnd() }));
  place(46, 1200, 40, 40, (x, y) => out.grass.push({ x, y, h: 14 + rnd() * 16, ph: rnd() * 6, n: 4 + Math.floor(rnd() * 3) }));
  place(26, 800, 44, 40, (x, y) => out.shells.push({ x, y, s: 3 + rnd() * 3, c: rnd() }));
  place(8, 800, 60, 56, (x, y) => out.anem.push({ x, y, s: 9 + rnd() * 6, ph: rnd() * 6, c: Math.floor(rnd() * 3) }));
  return out;
}

// ------------------------------------------------------------------ heart sprites
const HEART_PTS = [];
for (let i = 0; i < 64; i++) { const t = (i / 64) * TAU; HEART_PTS.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
function heartPath(c, R) { const k = R / 17; c.beginPath(); for (let i = 0; i < 64; i++) { const p = HEART_PTS[i]; if (i) c.lineTo(p[0] * k, p[1] * k); else c.moveTo(p[0] * k, p[1] * k); } c.closePath(); }

function makeHeartSprite(level, steps) {
  const f = level / steps; // 1 = healthy
  const S = 220, R = 52, SS = 2, cv = mkCanvas(S * SS, S * SS), c = cv.getContext('2d');
  c.scale(SS, SS);
  c.translate(S / 2, S / 2 + 4);
  const grey = '#6b5d66';
  const C = (col) => mix(grey, col, 0.18 + 0.82 * f);
  const rnd = mulberry32(99);
  // coral antlers around
  const arms = 9;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < arms; i++) {
      const a = -Math.PI * 0.93 + (i / (arms - 1)) * (Math.PI * 0.86) + (rnd() - 0.5) * 0.1, base = R * 0.5, len = R * (0.5 + rnd() * 0.25) * (1 - Math.abs(Math.cos(a)) * 0.2);
      const bx = Math.cos(a) * base, by = Math.sin(a) * base * 0.9 - 6;
      c.lineCap = 'round';
      const drawBr = (x, y, ang, l, w, d) => {
        const x2 = x + Math.cos(ang) * l, y2 = y + Math.sin(ang) * l;
        c.lineWidth = w + (pass === 0 ? 3 : 0); c.strokeStyle = pass === 0 ? rgba('#10040e', 0.9) : C(i & 1 ? '#ff7aa8' : '#ff9a6a');
        line(c, x, y, x2, y2); c.stroke();
        if (d > 0) { drawBr(x2, y2, ang - 0.5, l * 0.7, w * 0.72, d - 1); drawBr(x2, y2, ang + 0.5, l * 0.7, w * 0.72, d - 1); }
        else if (pass === 1) { circ(c, x2, y2, w * 0.8 + 0.6); c.fillStyle = C('#ffd0e0'); c.fill(); }
      };
      drawBr(bx, by, a, len, 6, 2);
    }
  }
  // heart body
  heartPath(c, R);
  const gr = c.createRadialGradient(-R * 0.25, -R * 0.35, R * 0.1, 0, 0, R * 1.1);
  gr.addColorStop(0, C('#ffb0cc')); gr.addColorStop(0.45, C('#ff4f86')); gr.addColorStop(1, C('#a50f4c'));
  c.fillStyle = gr; c.fill(); c.lineWidth = 4; c.strokeStyle = rgba('#10040e', 0.92); c.lineJoin = 'round'; c.stroke();
  c.save(); heartPath(c, R); c.clip();
  // polyps
  const r2 = mulberry32(5);
  for (let i = 0; i < 90; i++) {
    const x = (r2() - 0.5) * R * 2.1, y = (r2() - 0.55) * R * 2;
    const rr = 2 + r2() * 2.6;
    circ(c, x, y, rr); c.fillStyle = C(i % 3 ? '#ff9fc0' : '#ffd6e4'); c.fill();
    circ(c, x, y, rr * 0.4); c.fillStyle = C('#9a1048'); c.fill();
  }
  c.strokeStyle = rgba(C('#8a0a40'), 0.55); c.lineWidth = 2;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(0, -R * 0.1 + i * 3, R * (0.35 + i * 0.12), 0.35, Math.PI - 0.35); c.stroke(); }
  c.fillStyle = rgba('#ffffff', 0.28); ell(c, -R * 0.36, -R * 0.45, R * 0.28, R * 0.13, -0.6); c.fill();
  // cracks
  const crackN = Math.floor((1 - f) * 9 + (f < 0.99 ? 1 : 0) * 0.5);
  const r3 = mulberry32(31);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < crackN; i++) {
    let x = (r3() - 0.5) * R * 1.3, y = -R * 0.7 + r3() * R * 0.5;
    const pts = [[x, y]];
    for (let k = 0; k < 6; k++) { x += (r3() - 0.5) * 14; y += 6 + r3() * 9; pts.push([x, y]); }
    c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.strokeStyle = '#12040c'; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = rgba('#ff7a3a', 0.35 + (1 - f) * 0.5); c.lineWidth = 1.1; c.stroke();
  }
  if (f < 0.6) { c.fillStyle = rgba('#2a2230', (0.6 - f) * 0.6); c.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4); }
  c.restore();
  return cv;
}

// ------------------------------------------------------------------ Background class
export class Background {
  constructor() {
    this.caus1 = makeCaustics(11);
    this.caus2 = makeCaustics(23, 256, 5);
    this.shaft = makeShaft();
    this.decor = layoutDecor();
    this.static = null;
    this.hearts = [];
    this.HS = 8;
    this.vig = null;
    this.stat = { W: 0, H: 0 };
    const rnd = mulberry32(1234);
    this.motes = []; for (let i = 0; i < 72; i++) this.motes.push({ x: rnd(), y: rnd(), v: 0.004 + rnd() * 0.012, s: 0.7 + rnd() * 1.6, a: 0.15 + rnd() * 0.4, ph: rnd() * 6 });
    this.bubbles = []; for (let i = 0; i < 14; i++) this.bubbles.push({ x: rnd(), y: rnd(), v: 0.03 + rnd() * 0.05, s: 1.6 + rnd() * 3.6, ph: rnd() * 6, w: 0.004 + rnd() * 0.01 });
    // flow tables
    this.gTab = []; for (let d = 0; d <= G.len; d += 5) this.gTab.push(pointAt(G, d));
    this.aTab = []; for (let d = 0; d <= A.len; d += 5) this.aTab.push(pointAt(A, d));
    this.flow = []; for (let i = 0; i < 36; i++) this.flow.push({ d: rnd() * G.len, v: 14 + rnd() * 26, off: (rnd() - 0.5) * RW * 0.7, s: 1.2 + rnd() * 1.6, a: 0.25 + rnd() * 0.45 });
    this.sparks = []; for (let i = 0; i < 24; i++) this.sparks.push({ d: rnd() * A.len, v: 16 + rnd() * 24, off: (rnd() - 0.5) * 20, ph: rnd() * 6, s: 2 + rnd() * 3 });
  }

  heartSprite(frac) {
    const lv = clamp(Math.round(frac * this.HS), 0, this.HS);
    return this.hearts[lv] || (this.hearts[lv] = makeHeartSprite(lv, this.HS));
  }

  // ---------- static layer
  build(L, dpr) {
    const W = Math.ceil(L.W * dpr), H = Math.ceil(L.H * dpr);
    const cv = mkCanvas(W, H), c = cv.getContext('2d');
    this.static = cv;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // water + seabed base across the whole canvas
    const gr = c.createLinearGradient(0, 0, 0, L.H);
    gr.addColorStop(0, '#0f6e86'); gr.addColorStop(0.35, '#0b5870'); gr.addColorStop(0.75, '#08405c'); gr.addColorStop(1, '#052a45');
    c.fillStyle = gr; c.fillRect(0, 0, L.W, L.H);
    // world space
    c.save();
    c.translate(L.ox, L.oy); c.scale(L.scale, L.scale);
    this.paintWorld(c, L);
    c.restore();
    // outside-of-world dim + rim
    c.save();
    c.fillStyle = rgba('#02101c', 0.32);
    c.beginPath(); c.rect(0, 0, L.W, L.H); c.rect(L.ox, L.oy, L.w, L.h);
    c.fill('evenodd');
    c.strokeStyle = rgba('#8fe8ff', 0.18); c.lineWidth = 1.5; c.strokeRect(L.ox, L.oy, L.w, L.h);
    c.restore();
    // vignette
    const vg = mkCanvas(Math.max(2, Math.round(L.W / 3)), Math.max(2, Math.round(L.H / 3)));
    const vx = vg.getContext('2d');
    const rg = vx.createRadialGradient(vg.width / 2, vg.height / 2, Math.min(vg.width, vg.height) * 0.3, vg.width / 2, vg.height / 2, Math.hypot(vg.width, vg.height) * 0.58);
    rg.addColorStop(0, 'rgba(1,10,20,0)'); rg.addColorStop(0.65, 'rgba(1,10,20,0.14)'); rg.addColorStop(1, 'rgba(1,8,16,0.6)');
    vx.fillStyle = rg; vx.fillRect(0, 0, vg.width, vg.height);
    this.vig = vg;
  }

  paintWorld(c, L) {
    const rnd = mulberry32(777);
    // seabed color field (extends past world rect)
    const wg = c.createRadialGradient(800, 450, 80, 800, 450, 1100);
    wg.addColorStop(0, 'rgba(32,128,138,0.55)'); wg.addColorStop(0.55, 'rgba(14,90,110,0.35)'); wg.addColorStop(1, 'rgba(4,34,56,0.2)');
    c.fillStyle = wg; c.fillRect(-600, -400, 2800, 1700);
    // mottled patches
    const pal = ['#2a9a98', '#1b7d8c', '#d2bb7a', '#0e5568', '#3fb0a0'];
    for (let i = 0; i < 90; i++) {
      const x = -200 + rnd() * 2000, y = -150 + rnd() * 1200, r = 50 + rnd() * 170, k = Math.floor(rnd() * pal.length);
      drawDisc(c, pal[k], x, y, r, k === 2 ? 0.05 + rnd() * 0.06 : 0.06 + rnd() * 0.12);
    }
    // darker deep patches
    for (let i = 0; i < 26; i++) drawDisc(c, '#031a2e', -200 + rnd() * 2000, -150 + rnd() * 1200, 70 + rnd() * 150, 0.1 + rnd() * 0.12);
    // sand ripples
    c.lineCap = 'round';
    for (let i = 0; i < 170; i++) {
      const x = rnd() * 1600, y = rnd() * 900, l = 26 + rnd() * 60;
      c.strokeStyle = rgba(rnd() < 0.5 ? '#d9f6ee' : '#021420', 0.07 + rnd() * 0.05); c.lineWidth = 1.4 + rnd() * 1.2;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * 0.3, y - 5, x + l * 0.7, y + 5, x + l, y); c.stroke();
    }
    // far decor (big dark silhouettes along the edges)
    this.paintSilhouettes(c, rnd);
    const D = this.decor, dr = mulberry32(55);
    for (const r of D.rocks) rockShape(c, r.x, r.y, r.s, dr, mix('#1c5566', '#3a7a80', dr()));
    for (const s of D.shells) shell(c, s.x, s.y, s.s, mix('#d9c8a8', '#e8b8c0', s.c));
    for (const k of D.corals) {
      const cols = ['#c0487a', '#d9703a', '#3aa8a0', '#8a5ac8', '#d8cdbf'];
      const dull = (col) => mix(col, '#1c4a5c', 0.42);
      if (k.k === 'branch') branchCoral(c, k.x, k.y, k.s * 1.3, mulberry32((k.seed * 1e6) | 0), dull(cols[k.c % 4]), shade(dull(cols[k.c % 4]), 0.4));
      else if (k.k === 'brain') brainCoral(c, k.x, k.y, k.s * 0.55, dr, dull(cols[(k.c + 1) % 4]));
      else if (k.k === 'fan') fanCoral(c, k.x, k.y + k.s * 0.4, k.s * 1.1, dull(cols[(k.c + 2) % 4]));
      else branchCoral(c, k.x, k.y, k.s * 1.2, mulberry32((k.seed * 1e6) | 0), mix('#cfc6b6', '#1c4a5c', 0.42), '#e8e0d0');
    }
    this.paintGrassAnem(c);
    this.paintRoad(c, rnd);
    this.paintPads(c);
    this.paintHeartBase(c);
    this.paintGateFrames(c);
  }

  paintSilhouettes(c, rnd) {
    // large dark soft shapes in the margins (decorative depth)
    const spots = [[-30, 880, 1], [120, 905, 0.8], [1480, 900, 1.1], [1660, 760, 1], [-40, 20, 0.9], [760, -20, 1], [1600, 20, 1.2], [1000, 905, 0.9], [330, 905, 0.9]];
    for (const [x, y, k] of spots) {
      const r = mulberry32((x * 7 + y) | 0);
      c.save(); c.translate(x, y); c.scale(k, k);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.5 + (r() - 0.5) * 0.3, len = 80 + r() * 70;
        c.lineCap = 'round'; c.strokeStyle = rgba('#031a2c', 0.55); c.lineWidth = 18;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * len * 0.5 + 18, Math.sin(a) * len * 0.5, Math.cos(a) * len, Math.sin(a) * len); c.stroke();
        c.lineWidth = 9; c.beginPath(); c.moveTo(Math.cos(a) * len * 0.7, Math.sin(a) * len * 0.7); c.lineTo(Math.cos(a + 0.5) * len * 1.05, Math.sin(a + 0.5) * len * 1.05); c.stroke();
      }
      c.restore();
    }
  }

  paintRoad(c, rnd) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    const W = RW;
    const sk = (w, col) => { strokeRoute(c, G); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    sk(W + 44, rgba('#021420', 0.22));
    sk(W + 30, rgba('#02121e', 0.3));
    sk(W + 25, '#0b2433');
    sk(W + 22, '#a99a70');
    sk(W + 15, '#d8c898');
    sk(W + 7, '#463e2c');
    sk(W, '#1f5a6e');
    sk(W * 0.7, rgba('#3b8ea0', 0.28));
    sk(W * 0.3, rgba('#6fc8d0', 0.1));
    // sand grains + pebbles along the road
    const r = mulberry32(4242);
    for (let d = 0; d < G.len; d += 5) {
      const p = pointAt(G, d), nx = -Math.sin(p.ang), ny = Math.cos(p.ang);
      if (r() < 0.9) { const o = (r() - 0.5) * W * 0.9; c.fillStyle = rgba(r() < 0.5 ? '#bfeaec' : '#06202e', 0.14 + r() * 0.14); c.fillRect(p.x + nx * o, p.y + ny * o, 1.5 + r() * 1.5, 1.5 + r() * 1.5); }
      if (r() < 0.2) {
        const s = r() < 0.5 ? 1 : -1, o = s * (W / 2 + 7 + r() * 8);
        circ(c, p.x + nx * o, p.y + ny * o, 2 + r() * 3.2); fs(c, mix('#b9a574', '#6b5c3c', r()), 1.2, rgba('#2a2012', 0.7));
      }
    }
  }

  paintPads(c) {
    for (const s of MAP.spots) {
      const x = s.x, y = s.y;
      ell(c, x + 3, y + 6, 27, 22); c.fillStyle = rgba('#01101c', 0.38); c.fill();
      circ(c, x, y, 26); fs(c, '#5a5a56', 2.4, '#0a1a26');
      circ(c, x, y, 23.5); c.fillStyle = '#a99468'; c.fill();
      const g = c.createRadialGradient(x - 6, y - 7, 2, x, y, 22);
      g.addColorStop(0, '#f1e1b0'); g.addColorStop(0.6, '#cdb985'); g.addColorStop(1, '#9d8858');
      circ(c, x, y, 21.5); c.fillStyle = g; c.fill();
      c.strokeStyle = rgba('#5a4a2c', 0.45); c.lineWidth = 1.3; circ(c, x, y, 16); c.stroke();
      const r = mulberry32(s.id * 91 + 7);
      for (let i = 0; i < 7; i++) { const a = r() * TAU, d = 24 + r() * 2; circ(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 2.2 + r() * 2.4); fs(c, mix('#7d7a72', '#bdb7a4', r()), 1.1, rgba('#0a1a26', 0.8)); }
      for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * 18; c.fillStyle = rgba(r() < 0.5 ? '#fff6d8' : '#6a5832', 0.35); c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.4, 1.4); }
    }
  }

  paintHeartBase(c) {
    const [hx, hy] = HEART_C;
    ell(c, hx + 4, hy + 12, 74, 62); c.fillStyle = rgba('#01101c', 0.4); c.fill();
    circ(c, hx, hy, 64); fs(c, '#4a4a52', 3, '#08121c');
    circ(c, hx, hy, 59); c.fillStyle = '#7d6e55'; c.fill();
    const g = c.createRadialGradient(hx - 14, hy - 16, 6, hx, hy, 66);
    g.addColorStop(0, '#e6d3a0'); g.addColorStop(0.7, '#b39c6a'); g.addColorStop(1, '#7d6a44');
    circ(c, hx, hy, 55); c.fillStyle = g; c.fill();
    const r = mulberry32(808);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + r() * 0.2; circ(c, hx + Math.cos(a) * 62, hy + Math.sin(a) * 62, 4 + r() * 4); fs(c, mix('#6c6a66', '#a7a293', r()), 1.4, rgba('#08121c', 0.85)); }
    c.strokeStyle = rgba('#5a4628', 0.5); c.lineWidth = 2; circ(c, hx, hy, 45); c.stroke();
    // small pearls / shells around the base
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 32 + r() * 18; circ(c, hx + Math.cos(a) * d, hy + Math.sin(a) * d, 2 + r() * 2); c.fillStyle = rgba('#fff3e0', 0.75); c.fill(); }
  }

  paintGateFrames(c) {
    for (const [y, big] of [[170, true], [300, false]]) {
      if (big) {
        for (const s of [-1, 1]) {
          const py = y + s * 42, r = mulberry32(y + s);
          for (let i = 0; i < 4; i++) { ell(c, 6 + (r() - 0.5) * 8, py + (i - 1.5) * 8 * s, 14 - i * 1.4, 10, r()); fs(c, mix('#2d4658', '#5a7a86', r()), 2, '#06121c'); }
          for (let i = 0; i < 3; i++) { circ(c, 12 + r() * 6, py + (r() - 0.5) * 22, 2.4); c.fillStyle = '#c6d2c0'; c.fill(); }
        }
      } else {
        for (const s of [-1, 1]) { ell(c, 6, y + s * 22, 8, 6, 0.3); fs(c, '#3e5a6a', 2, '#06121c'); circ(c, 6, y + s * 22 - 5, 2.6); fs(c, '#ffd25a', 1, '#06121c'); }
      }
    }
  }

  // ---------- animated layers (screen space)
  drawAnim(c, L, time, dtReal, dpr = 1, lod = 0) {
    const W = L.W, H = L.H;
    // caustics (large tiles: fewer draws)
    c.globalCompositeOperation = 'lighter';
    const tiles = (img, size, ox, oy, a) => {
      c.globalAlpha = a;
      const x0 = -((ox % size) + size) % size, y0 = -((oy % size) + size) % size;
      for (let y = y0 - size; y < H; y += size) for (let x = x0 - size; x < W; x += size) c.drawImage(img, x, y, size, size);
    };
    tiles(this.caus1, 480, time * 16 + Math.sin(time * 0.3) * 30, time * 10, 0.065);
    if (!lod) tiles(this.caus2, 720, -time * 12 + Math.cos(time * 0.27) * 30, time * 14 + 80, 0.05);
    // light shafts
    for (let i = 0; i < (lod ? 0 : 6); i++) {
      const bx = ((i + 0.5) / 6) * W + Math.sin(time * 0.17 + i * 1.9) * 70, w = 100 + (i % 3) * 56;
      const a = 0.055 + 0.035 * Math.sin(time * 0.4 + i * 2.3);
      c.globalAlpha = Math.max(0, a);
      const ang = 0.2 + Math.sin(time * 0.11 + i) * 0.04, ca = Math.cos(ang) * dpr, sa = Math.sin(ang) * dpr;
      c.setTransform(ca, sa, -sa, ca, bx * dpr, -40 * dpr);
      c.drawImage(this.shaft, -w / 2, 0, w, H * 1.25);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    // marine snow: three alpha classes, one path each
    c.fillStyle = '#d8f8ff';
    const M = this.motes, nm = 72;
    for (let cls = 0; cls < 3; cls++) {
      c.globalAlpha = 0.18 + cls * 0.17 + 0.07 * Math.sin(time * 1.3 + cls * 2);
      c.beginPath();
      for (let i = cls; i < nm; i += 3) {
        const m = M[i];
        if (cls === 0) { m.y -= m.v * dtReal * 0.6; m.x += Math.sin(time * 0.4 + m.ph) * 0.0004; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); } }
        else { m.y -= m.v * dtReal * 0.6; m.x += Math.sin(time * 0.4 + m.ph) * 0.0004; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); } }
        c.rect(m.x * W, m.y * H, m.s, m.s);
      }
      c.fill();
    }
    // bubbles (sprite stamps)
    c.globalAlpha = 0.55;
    const bs = bubbleSprite('#c8f5ff');
    for (const b of this.bubbles) {
      b.y -= b.v * dtReal; if (b.y < -0.03) { b.y = 1.03; b.x = Math.random(); }
      const x = (b.x + Math.sin(time * 1.2 + b.ph) * b.w * 4) * W, y = b.y * H, r = b.s * 1.34;
      c.drawImage(bs, x - r, y - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;
  }

  // ---------- animated world-space layers (called with the world transform active)
  bakeKelp() {
    this.kelpSprites = [];
    const RES = 2;
    for (const k of this.decor.kelp) {
      const w = Math.ceil(k.n * 8 + 44), h = Math.ceil(k.h + 26);
      const cv = mkCanvas(w * RES, h * RES), c = cv.getContext('2d');
      c.scale(RES, RES); c.translate(w / 2, h - 4);
      c.lineJoin = 'round';
      for (let j = 0; j < k.n; j++) {
        const bx = (j - k.n / 2 + 0.5) * 7, hh = k.h * (0.7 + (j % 3) * 0.2), ph = k.ph + j * 0.8;
        const col = mix('#1a6a5a', '#2fa07a', ((k.c + j * 0.3) % 1));
        for (const pass of [0, 1]) {
          c.beginPath();
          const N = 6;
          for (let i = 0; i <= N; i++) { const u = i / N, x = bx + Math.sin(ph + u * 2.4) * (u * u * 5 + u * 2), y = -u * hh, ww = (1 - u * 0.75) * 4.2 + (pass ? 0 : 1.6); if (i) c.lineTo(x - ww, y); else c.moveTo(x - ww, y); }
          for (let i = N; i >= 0; i--) { const u = i / N, x = bx + Math.sin(ph + u * 2.4) * (u * u * 5 + u * 2), y = -u * hh, ww = (1 - u * 0.75) * 4.2 + (pass ? 0 : 1.6); c.lineTo(x + ww, y); }
          c.closePath();
          c.fillStyle = pass ? rgba(col, 0.85) : rgba('#02121e', 0.78); c.fill();
        }
      }
      this.kelpSprites.push({ cv, w, h, x: k.x, y: k.y, ph: k.ph, amp: 0.05 + (k.h / 115) * 0.06 });
    }
  }

  drawKelp(c, time, k = 1, tx = 0, ty = 0) {
    if (!this.kelpSprites) this.bakeKelp();
    for (const s of this.kelpSprites) {
      const sw = Math.sin(time * 1.1 + s.ph) * s.amp + Math.sin(time * 0.7 + s.ph * 2) * s.amp * 0.4;
      c.setTransform(k, 0, sw * k, k, tx + s.x * k, ty + (s.y + 4) * k);
      c.drawImage(s.cv, -s.w / 2, -s.h, s.w, s.h);
    }
    c.setTransform(k, 0, 0, k, tx, ty);
  }

  paintGrassAnem(c) {
    const D = this.decor;
    c.lineCap = 'round';
    for (const g of D.grass) {
      for (let j = 0; j < g.n; j++) {
        const bx = g.x + (j - g.n / 2) * 3.2, h = g.h * (0.75 + (j % 3) * 0.15), ph = g.ph + j * 0.6;
        c.beginPath(); c.moveTo(bx, g.y);
        c.quadraticCurveTo(bx + Math.sin(ph) * 3.5, g.y - h * 0.5, bx + Math.sin(ph + 0.8) * 7, g.y - h);
        c.strokeStyle = rgba('#031a28', 0.8); c.lineWidth = 3.4; c.stroke();
        c.strokeStyle = rgba(j & 1 ? '#3da878' : '#2a8a6a', 0.9); c.lineWidth = 1.8; c.stroke();
      }
    }
    for (const a of D.anem) {
      const cols = ['#e86aa8', '#e8a84a', '#8a6ae8'], col = cols[a.c];
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * TAU, sw = Math.sin(a.ph + i) * 0.25;
        const x1 = a.x + Math.cos(an) * a.s * 0.4, y1 = a.y + Math.sin(an) * a.s * 0.3;
        const x2 = a.x + Math.cos(an + sw) * a.s * 1.25, y2 = a.y + Math.sin(an + sw) * a.s * 0.95 - 3;
        c.strokeStyle = rgba('#03141f', 0.8); c.lineWidth = 3.4; line(c, x1, y1, x2, y2); c.stroke();
        c.strokeStyle = shade(col, 0.1); c.lineWidth = 1.7; line(c, x1, y1, x2, y2); c.stroke();
        circ(c, x2, y2, 1.8); c.fillStyle = '#fff0f8'; c.fill();
      }
      circ(c, a.x, a.y, a.s * 0.45); fs(c, shade(col, -0.25), 1.6);
    }
  }

  chevSprite(dir) {
    const cs = this._chev || (this._chev = []);
    if (cs[dir]) return cs[dir];
    const RES = 3, N = 28, cv = mkCanvas(N * RES, N * RES), x = cv.getContext('2d');
    x.scale(RES, RES); x.translate(N / 2, N / 2); x.rotate(dir * Math.PI / 2);
    x.lineCap = 'round'; x.lineJoin = 'round';
    const s = 7;
    x.beginPath(); x.moveTo(-s - s, s * -1 + 0); x.moveTo(-s, s); x.lineTo(s * 0.7, 0); x.lineTo(-s, -s);
    x.strokeStyle = rgba('#042030', 0.5); x.lineWidth = 6; x.stroke();
    x.strokeStyle = rgba('#c4f6ff', 0.62); x.lineWidth = 3.2; x.stroke();
    return (cs[dir] = cv);
  }

  drawLanes(c, time, game) {
    // ---- ground flow arrows (chevrons, axis-aligned route -> 4 pre-rotated sprites) + drifting motes
    const tab = this.gTab, off = (time * 24) % 66;
    for (let d = off; d < G.len - 20; d += 66) {
      const p = tab[(d / 5) | 0]; if (!p) continue;
      const dir = ((Math.round(p.ang / (Math.PI / 2)) % 4) + 4) % 4;
      c.drawImage(this.chevSprite(dir), p.x - 14, p.y - 14, 28, 28);
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = '#bff8ff'; c.globalAlpha = 0.3; c.beginPath();
    for (const f of this.flow) {
      const dd = (f.d + time * f.v) % G.len, p = tab[(dd / 5) | 0]; if (!p) continue;
      const nx = -Math.sin(p.ang), ny = Math.cos(p.ang);
      c.rect(p.x + nx * f.off - f.s * 0.5, p.y + ny * f.off - f.s * 0.5, f.s * 1.4, f.s * 1.4);
    }
    c.fill();
    c.globalAlpha = 1; c.restore();

    // ---- surface drift lane
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    strokeRoute(c, A);
    c.globalCompositeOperation = 'lighter';
    c.lineWidth = 34; c.strokeStyle = rgba('#a8e8ff', 0.05); c.stroke();
    c.lineWidth = 18; c.strokeStyle = rgba('#c8f2ff', 0.08); c.stroke();
    c.lineWidth = 6; c.strokeStyle = rgba('#e6fbff', 0.12); c.stroke();
    c.globalCompositeOperation = 'source-over';
    c.setLineDash([0.1, 12]); c.lineDashOffset = -time * 20;
    c.lineWidth = 3.6; c.strokeStyle = rgba('#fff6cf', 0.88); c.stroke();
    c.setLineDash([]);
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    const at = this.aTab;
    for (const s of this.sparks) {
      const dd = (s.d + time * s.v) % A.len, p = at[(dd / 5) | 0]; if (!p) continue;
      const nx = -Math.sin(p.ang), ny = Math.cos(p.ang), o = s.off + Math.sin(time * 1.5 + s.ph) * 5;
      drawGlow(c, '#fff0b8', p.x + nx * o, p.y + ny * o - Math.sin(time * 2 + s.ph) * 2, s.s * 2.2, 0.5 + 0.4 * Math.sin(time * 3 + s.ph));
    }
    c.restore();
    // surface ripples crossing the lane (little wave glyphs)
    c.save(); c.strokeStyle = rgba('#e6fbff', 0.28); c.lineWidth = 1.4; c.lineCap = 'round';
    for (let d = ((time * 10) % 90); d < A.len; d += 90) {
      const p = at[(d / 5) | 0]; if (!p) continue;
      const nx = -Math.sin(p.ang), ny = Math.cos(p.ang);
      c.beginPath(); c.moveTo(p.x + nx * 12, p.y + ny * 12);
      c.quadraticCurveTo(p.x + nx * 6 + 3, p.y + ny * 6 - 3, p.x, p.y);
      c.quadraticCurveTo(p.x - nx * 6 + 3, p.y - ny * 6 + 3, p.x - nx * 12, p.y - ny * 12); c.stroke();
    }
    c.restore();
  }

  drawGates(c, time, waveFlash) {
    // ground gate: sickly swirl
    c.save();
    c.globalCompositeOperation = 'lighter';
    const f = 1 + waveFlash * 0.8;
    drawGlow(c, '#7aff9a', 0, 170, 44 * f, 0.5 + 0.2 * Math.sin(time * 2.4) + waveFlash * 0.4);
    drawGlow(c, '#c75aff', 6, 170, 30 * f, 0.4);
    c.lineWidth = 2.4; c.lineCap = 'round';
    for (let k = 0; k < 3; k++) { c.strokeStyle = rgba(k % 2 ? '#d9a0ff' : '#9dffb4', 0.55); c.beginPath(); c.arc(4, 170, 12 + k * 7, time * (2 - k * 0.4) + k, time * (2 - k * 0.4) + k + 2.2); c.stroke(); }
    // surface gate: ripples
    for (let k = 0; k < 3; k++) { const ph = (time * 0.6 + k / 3) % 1; c.strokeStyle = rgba('#e8fbff', 0.5 * (1 - ph)); c.lineWidth = 2; c.beginPath(); c.ellipse(6, 300, 6 + ph * 18, 4 + ph * 26, 0, -1.4, 1.4); c.stroke(); }
    drawGlow(c, '#fff0b8', 8, 300, 22 * f, 0.4 + waveFlash * 0.4);
    c.restore();
  }
}
