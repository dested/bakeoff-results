// Shared canvas helpers for the renderer: colors (cached), glow sprites, paths, text.
export const TAU = Math.PI * 2;
export const OUT = '#07111d';
// Coral Heart art centre. The sim's heart is at x=1530 but the right 17% of the screen can be covered by the sidebar (world x > 1600 is hidden at 1920x1080),
// so the art is drawn centred on the end of the road and scaled to stay inside x<=1598.
export const HEART_C = [1500, 690], HEART_SCALE = 0.94;

const parseCache = new Map();
export function parse(c) {
  let v = parseCache.get(c);
  if (v) return v;
  let h = c.charAt(0) === '#' ? c.slice(1) : c;
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  v = [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  parseCache.set(c, v);
  return v;
}
const rgbaCache = new Map();
export function rgba(c, a) {
  a = a <= 0 ? 0 : a >= 1 ? 1 : Math.round(a * 50) / 50;
  const key = c + a;
  let s = rgbaCache.get(key);
  if (!s) { const [r, g, b] = parse(c); s = 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; rgbaCache.set(key, s); }
  return s;
}
const shadeCache = new Map();
// k>0: toward white, k<0: toward black
export function shade(c, k) {
  k = Math.round(k * 100) / 100;
  const key = c + '|' + k;
  let s = shadeCache.get(key);
  if (!s) {
    const [r, g, b] = parse(c);
    const t = k < 0 ? 0 : 255, f = Math.abs(k);
    s = '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v + (t - v) * f))).toString(16).padStart(2, '0')).join('');
    shadeCache.set(key, s);
  }
  return s;
}
const mixCache = new Map();
export function mix(c1, c2, t) {
  t = Math.round(t * 50) / 50;
  const key = c1 + c2 + t;
  let s = mixCache.get(key);
  if (!s) {
    const a = parse(c1), b = parse(c2);
    s = '#' + [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join('');
    mixCache.set(key, s);
  }
  return s;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ---- glow sprites (radial, additive-friendly)
const glowCache = new Map();
export function glowSprite(color) {
  let g = glowCache.get(color);
  if (g) return g;
  g = mkCanvas(64, 64);
  const x = g.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(mix(color, '#ffffff', 0.6), 1));
  gr.addColorStop(0.18, rgba(mix(color, '#ffffff', 0.15), 0.8));
  gr.addColorStop(0.5, rgba(color, 0.22));
  gr.addColorStop(1, rgba(color, 0));
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  glowCache.set(color, g);
  return g;
}
// soft flat disc (no hot core) for area tints
const discCache = new Map();
export function discSprite(color) {
  let g = discCache.get(color);
  if (g) return g;
  g = mkCanvas(64, 64);
  const x = g.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(color, 0.9));
  gr.addColorStop(0.7, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  discCache.set(color, g);
  return g;
}
// caller sets globalCompositeOperation; this sets alpha and restores it to 1
export function drawGlow(c, color, x, y, r, a = 1) {
  c.globalAlpha = a > 1 ? 1 : a;
  c.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}
export function drawDisc(c, color, x, y, r, a = 1) {
  c.globalAlpha = a > 1 ? 1 : a;
  c.drawImage(discSprite(color), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

// ---- tiny path helpers
export function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); }
export function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
export function fs(c, fill, lw = 2, st = OUT) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
export function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); }
export function eye(c, x, y, r, look = 0, white = '#ffffff', pup = '#0a1020') {
  circ(c, x, y, r); fs(c, white, Math.max(1, r * 0.35));
  const o = r * 0.28;
  circ(c, x + Math.cos(look) * o, y + Math.sin(look) * o, r * 0.58); c.fillStyle = pup; c.fill();
  circ(c, x + Math.cos(look) * o - r * 0.2, y + Math.sin(look) * o - r * 0.25, r * 0.2); c.fillStyle = '#fff'; c.fill();
}
export function star(c, x, y, ro, ri, n, rot = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i & 1 ? ri : ro, a = rot + (i * Math.PI) / n;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath();
}
export function lerpAngle(a, b, k) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * k;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - t) * (1 - t);

// ---- text
export function text(c, str, x, y, size, fill, alpha = 1, stroke = '#06121e', weight = 'bold', align = 'center') {
  c.font = weight + ' ' + size + 'px system-ui, "Segoe UI", sans-serif';
  c.textAlign = align; c.textBaseline = 'middle';
  c.globalAlpha = alpha;
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size * 0.28); c.strokeStyle = stroke;
  c.strokeText(str, x, y);
  c.fillStyle = fill; c.fillText(str, x, y);
  c.globalAlpha = 1;
}

// route sampling
export function samplePath(route, step) {
  const pts = [];
  for (let d = 0; d <= route.len; d += step) pts.push(pointAt(route, d));
  return pts;
}
export function pointAt(route, d) {
  d = clamp(d, 0, route.len);
  let s = 0;
  while (s < route.n - 2 && d > route.cum[s + 1]) s++;
  const f = (d - route.cum[s]) / (route.cum[s + 1] - route.cum[s]);
  return { x: route.xs[s] + (route.xs[s + 1] - route.xs[s]) * f, y: route.ys[s] + (route.ys[s + 1] - route.ys[s]) * f, ang: route.ang[s] };
}
export function strokeRoute(c, route) {
  c.beginPath();
  for (let i = 0; i < route.n; i++) { if (i) c.lineTo(route.xs[i], route.ys[i]); else c.moveTo(route.xs[i], route.ys[i]); }
}

// ---- cached sprites for hot paths (text, bubbles, coins): 1 drawImage instead of 5-12 path/text calls
let TEXT_RES = 1.5;
export function setTextRes(k) { const r = k > 1.2 ? 2 : 1.5; if (r !== TEXT_RES) { TEXT_RES = r; textCache.clear(); glyphCache.clear(); } }
const textCache = new Map();
let measureCtx = null;
// returns { cv, w, h } where w,h are in CSS/world px for the nominal size
export function textSprite(str, size, fill, stroke = '#06121e', weight = 'bold') {
  size = Math.round(size);
  const key = str + '|' + size + '|' + fill + '|' + stroke;
  let s = textCache.get(key);
  if (s) return s;
  if (textCache.size > 500) { const it = textCache.keys(); for (let i = 0; i < 100; i++) textCache.delete(it.next().value); }
  const pad = Math.ceil(size * 0.2) + 2;
  const tmp = measureCtx || (measureCtx = mkCanvas(2, 2).getContext('2d'));
  tmp.font = weight + ' ' + size + 'px system-ui, "Segoe UI", sans-serif';
  const w = Math.ceil(tmp.measureText(str).width) + pad * 2, h = Math.ceil(size * 1.35) + pad * 2;
  const cv = mkCanvas(w * TEXT_RES, h * TEXT_RES), x = cv.getContext('2d');
  x.scale(TEXT_RES, TEXT_RES);
  x.font = weight + ' ' + size + 'px system-ui, "Segoe UI", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = Math.max(2, size * 0.28); x.strokeStyle = stroke;
  x.strokeText(str, w / 2, h / 2); x.fillStyle = fill; x.fillText(str, w / 2, h / 2);
  s = { cv, w, h };
  textCache.set(key, s);
  return s;
}
// numeric strings (damage numbers, +gold, -N) are drawn from a per-colour glyph strip: no per-string canvas creation, no hitches
const NUMERIC = /^[0-9+\-k.x%]+$/;
const GLY = '0123456789+-k.x%', GM = 30, GPAD = 4;
const glyphCache = new Map();
function glyphSet(fill, stroke) {
  const key = fill + '|' + stroke;
  let g = glyphCache.get(key);
  if (g) return g;
  const tmp = measureCtx || (measureCtx = mkCanvas(2, 2).getContext('2d'));
  tmp.font = 'bold ' + GM + 'px system-ui, "Segoe UI", sans-serif';
  const adv = {}, off = {}; let tot = 0;
  for (const ch of GLY) { adv[ch] = tmp.measureText(ch).width; off[ch] = tot; tot += Math.ceil(adv[ch]) + GPAD * 2; }
  const h = Math.ceil(GM * 1.35) + GPAD * 2, R = TEXT_RES;
  const cv = mkCanvas(tot * R, h * R), x = cv.getContext('2d');
  x.scale(R, R); x.font = 'bold ' + GM + 'px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = Math.max(2, GM * 0.28); x.strokeStyle = stroke;
  for (const ch of GLY) { const cx = off[ch] + Math.ceil(adv[ch]) / 2 + GPAD; x.strokeText(ch, cx, h / 2); x.fillStyle = fill; x.fillText(ch, cx, h / 2); }
  g = { cv, adv, off, h };
  glyphCache.set(key, g);
  return g;
}
// draw a cached text centred at (x,y) with scale k and alpha a
export function drawText(c, str, x, y, size, fill, a = 1, stroke = '#06121e', k = 1) {
  c.globalAlpha = a > 1 ? 1 : a;
  if (NUMERIC.test(str)) {
    const g = glyphSet(fill, stroke), sc = (size * k) / GM, R = TEXT_RES;
    let w = 0; for (let i = 0; i < str.length; i++) w += Math.ceil(g.adv[str[i]]);
    let cx = x - (w * sc) / 2;
    const dy = y - (g.h * sc) / 2;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i], cw = Math.ceil(g.adv[ch]) + GPAD * 2;
      c.drawImage(g.cv, g.off[ch] * R, 0, cw * R, g.h * R, cx - GPAD * sc, dy, cw * sc, g.h * sc);
      cx += Math.ceil(g.adv[ch]) * sc;
    }
    return;
  }
  const s = textSprite(str, size, fill, stroke);
  c.drawImage(s.cv, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k);
}

const bubbleCache = new Map();
export function bubbleSprite(color) {
  let g = bubbleCache.get(color);
  if (g) return g;
  g = mkCanvas(48, 48);
  const x = g.getContext('2d');
  x.strokeStyle = rgba(color, 1); x.lineWidth = 3.4; x.beginPath(); x.arc(24, 24, 18, 0, TAU); x.stroke();
  x.fillStyle = rgba(color, 0.12); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(17, 16, 3.4, 0, TAU); x.fill();
  bubbleCache.set(color, g);
  return g;
}
let coinSpr = null;
export function coinSprite() {
  if (coinSpr) return coinSpr;
  coinSpr = mkCanvas(32, 32);
  const x = coinSpr.getContext('2d');
  x.beginPath(); x.arc(16, 16, 12, 0, TAU); x.fillStyle = '#ffd45a'; x.fill(); x.lineWidth = 2.4; x.strokeStyle = '#9a6a10'; x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(10, 9, 4, 6);
  return coinSpr;
}

// ---- pre-create the glow / disc / bubble sprites for every colour the renderer uses (called from the prewarm queue)
export const WARM_GLOW = ["#3aff6a", "#5ad8ff", "#5ff0ff", "#7aff9a", "#7dff9c", "#7ff0e0", "#7ff0ff", "#7ff8ff", "#8fd3ff", "#8fe8ff", "#8ff0ff", "#9dff6a", "#9dffb4", "#a6e4ff", "#a6f08a", "#aaf6ff", "#aaffee", "#aef4ff", "#b07cff", "#bfe0ff", "#bfe9ff", "#bff6ff", "#bffaff", "#c18bff", "#c27bff", "#c75aff", "#c8f0ff", "#c9a0ff", "#cfe0e4", "#d6e6ff", "#d9b8ff", "#e8f8ff", "#e8fcff", "#e8ffff", "#ff2020", "#ff2a2a", "#ff3030", "#ff3060", "#ff3a2a", "#ff3a3a", "#ff4a2a", "#ff4a4a", "#ff4f7a", "#ff5a3a", "#ff5a5a", "#ff7a4a", "#ff7a9a", "#ff9a9a", "#ff9ad2", "#ff9af0", "#ffb04a", "#ffb06a", "#ffb08a", "#ffb13a", "#ffb27a", "#ffc8f0", "#ffd0ec", "#ffd36a", "#ffd37a", "#ffd45a", "#ffd7ee", "#ffe0b0", "#ffe27a", "#ffe75a", "#ffe98a", "#ffe9a8", "#ffe9f6", "#fff08a", "#fff0b0", "#fff0b8", "#fff0c0", "#fff27a", "#fff3a0", "#fff4ff", "#fff7b0", "#ffffaa", "#ffffff"];
export const WARM_DISC = ["#031a2e", "#3ad8ff", "#4aa8ff", "#7dff3a", "#ff4a7a", "#ffe05a"];
export const WARM_BUBBLE = ['#d8f8ff', '#ffd7ee', '#e8f8ff', '#bffaff', '#ffe9b8', '#c8f5ff', '#bfe9ff', '#bff6ff', '#e8fbff'];
export function warmSprites(a, b) {
  for (let i = a; i < b; i++) {
    if (i < WARM_GLOW.length) glowSprite(WARM_GLOW[i]);
    else if (i < WARM_GLOW.length + WARM_DISC.length) discSprite(WARM_DISC[i - WARM_GLOW.length]);
    else { const j = i - WARM_GLOW.length - WARM_DISC.length; if (j < WARM_BUBBLE.length) bubbleSprite(WARM_BUBBLE[j]); }
  }
  coinSprite();
}
export const WARM_COUNT = () => WARM_GLOW.length + WARM_DISC.length + WARM_BUBBLE.length;

export function warmGlyphs() {
  const cols = ['#ffb08a', '#d9b8ff', '#ffd37a', '#a6e4ff', '#fff27a', '#7ff0e0', '#ffd0ec', '#fff08a', '#a6f08a', '#ffffff'];
  for (const c of cols) glyphSet(c, '#06121e');
  glyphSet('#ffd45a', '#4a2a00'); glyphSet('#ff4a4a', '#2a0000'); glyphSet('#ffe27a', '#06121e');
}
