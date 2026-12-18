// Small drawing toolkit: easing, hashing, colour helpers, pixel-art icons (generated procedurally, then
// thresholded to hard pixels) and stateless particle effects (functions of time only -> no allocation).

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const fract = (v) => v - Math.floor(v);
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOutBack = (t, s = 1.70158) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const easeOutCubic = (t) => { t = 1 - clamp(t); return 1 - t * t * t; };
export const easeInCubic = (t) => { t = clamp(t); return t * t * t; };
export const easeOutElastic = (t) => {
  t = clamp(t);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
};
export const easeOutBounce = (t) => {
  t = clamp(t);
  const n1 = 7.5625, d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
  if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
  t -= 2.625 / d1; return n1 * t * t + 0.984375;
};

/** Deterministic hash -> 0..1 */
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function hash2(a, b) { return hash(a * 17.31 + b * 91.7); }

export const hexCss = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
export function rgb(n) { return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function lum(n) { const [r, g, b] = rgb(n); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return (Math.round(lerp(A[0], B[0], t)) << 16) | (Math.round(lerp(A[1], B[1], t)) << 8) | Math.round(lerp(A[2], B[2], t));
}
export const lighten = (n, t) => mix(n, 0xffffff, t);
export const darken = (n, t) => mix(n, 0x000000, t);
const cssCache = new Map();
/** hex int -> css, optionally lightened (+) or darkened (-) by t (cached). */
export function css(n, t = 0) {
  const k = n * 2 + (t ? 1e9 + t * 1e6 : 0);
  let c = cssCache.get(k);
  if (!c) { c = hexCss(t > 0 ? lighten(n, t) : t < 0 ? darken(n, -t) : n); cssCache.set(k, c); }
  return c;
}
const rgbaCache = new Map();
export function rgba(n, a) {
  const k = n * 1000 + Math.round(a * 100);
  let c = rgbaCache.get(k);
  if (!c) { const [r, g, b] = rgb(n); c = `rgba(${r},${g},${b},${Math.round(a * 100) / 100})`; rgbaCache.set(k, c); }
  return c;
}

// ---- boxes ---------------------------------------------------------------------------------------------------
/** Filled rectangle with chamfered (pixel-notched) corners. */
export function nbox(ctx, x, y, w, h, n, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x + n, y, w - 2 * n, h);
  ctx.fillRect(x, y + n, w, h - 2 * n);
}

/**
 * Arcade panel: shadow, outer border, inner border, fill.
 * o: { fill, border, border2, notch, bw, shadow (alpha), fillTop (gradient top colour) }
 */
export function panel(ctx, x, y, w, h, o = {}) {
  const n = o.notch ?? 8, bw = o.bw ?? 4;
  if (o.shadow) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * o.shadow; nbox(ctx, x + 6, y + 8, w, h, n, '#000'); ctx.globalAlpha = a0; }
  if (o.border) nbox(ctx, x, y, w, h, n, o.border);
  const b2 = o.border2 ? 2 : 0;
  if (o.border2) nbox(ctx, x + bw, y + bw, w - bw * 2, h - bw * 2, Math.max(0, n - bw / 2), o.border2);
  const inset = bw + (b2 ? 3 : 0);
  const ix = x + inset, iy = y + inset, iw = w - inset * 2, ih = h - inset * 2;
  if (o.fillTop) {
    const g = ctx.createLinearGradient(0, iy, 0, iy + ih);
    g.addColorStop(0, o.fillTop); g.addColorStop(1, o.fill || '#000');
    nbox(ctx, ix, iy, iw, ih, Math.max(0, n - inset / 2), g);
  } else if (o.fill) nbox(ctx, ix, iy, iw, ih, Math.max(0, n - inset / 2), o.fill);
}

// ---- pixel icons ---------------------------------------------------------------------------------------------
// Icons are drawn with normal canvas calls into a small canvas, then alpha-thresholded and given a 1px outline
// so they look like hand-made pixel art when scaled up with nearest-neighbour.
function pixelize(c, outline, palette = null) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const w = c.width, h = c.height;
  const d = ctx.getImageData(0, 0, w, h);
  const px = d.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (px[i * 4 + 3] > 110) {
      px[i * 4 + 3] = 255; solid[i] = 1;
      if (palette) { // snap anti-aliased colours to the nearest palette entry
        let best = 0, bd = 1e9;
        for (let k = 0; k < palette.length; k++) {
          const p = palette[k], dr = px[i * 4] - p[0], dg = px[i * 4 + 1] - p[1], db = px[i * 4 + 2] - p[2];
          const dd = dr * dr + dg * dg + db * db;
          if (dd < bd) { bd = dd; best = k; }
        }
        px[i * 4] = palette[best][0]; px[i * 4 + 1] = palette[best][1]; px[i * 4 + 2] = palette[best][2];
      }
    } else px[i * 4 + 3] = 0;
  }
  if (outline) {
    const o = [(parseInt(outline.slice(1, 3), 16)), parseInt(outline.slice(3, 5), 16), parseInt(outline.slice(5, 7), 16)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && solid[yy * w + xx]) { near = true; break; }
      }
      if (near) { px[i * 4] = o[0]; px[i * 4 + 1] = o[1]; px[i * 4 + 2] = o[2]; px[i * 4 + 3] = 255; }
    }
  }
  ctx.putImageData(d, 0, 0);
  return c;
}
/** Draw into a small canvas with normal 2D calls, then threshold to hard pixels (+ optional outline / palette snap). */
export function makeIcon(w, h, fn, outline = '#101018', palette = null) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  fn(ctx, w, h);
  return pixelize(c, outline, palette);
}
export { poly };
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}

const ICON_DEFS = {
  ball: [22, 22, (c) => {
    c.fillStyle = '#ff8a1f'; c.beginPath(); c.arc(11, 11, 9, 0, TAU); c.fill();
    c.fillStyle = '#ffb04a'; c.beginPath(); c.arc(8.5, 8, 4.5, 0, TAU); c.fill();
    c.fillStyle = '#ff8a1f'; c.beginPath(); c.arc(9, 9, 3.3, 0, TAU); c.fill();
    c.strokeStyle = '#4a1d00'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(11, 2); c.lineTo(11, 20); c.moveTo(2, 11); c.lineTo(20, 11); c.stroke();
    c.beginPath(); c.arc(1, 11, 9, -1.1, 1.1); c.stroke();
    c.beginPath(); c.arc(21, 11, 9, Math.PI - 1.1, Math.PI + 1.1); c.stroke();
  }],
  flame: [18, 24, (c) => {
    const tear = (cx, by, w, h, col) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(cx + w * 0.12, by - h);
      c.bezierCurveTo(cx + w * 0.2, by - h * 0.62, cx + w * 0.62, by - h * 0.5, cx + w * 0.5, by - h * 0.2);
      c.bezierCurveTo(cx + w * 0.42, by + 1, cx - w * 0.42, by + 1, cx - w * 0.5, by - h * 0.22);
      c.bezierCurveTo(cx - w * 0.62, by - h * 0.5, cx - w * 0.1, by - h * 0.55, cx + w * 0.12, by - h);
      c.fill();
    };
    tear(9, 23, 17, 22.5, '#d3150f'); tear(9, 22, 12.5, 16, '#ff7a0a'); tear(9, 21, 8, 10, '#ffd21a'); tear(9, 20, 3.8, 5, '#fff7c0');
  }],
  bolt: [14, 24, (c) => { poly(c, [8, 0, 1, 13, 6, 13, 3, 24, 13, 9, 8, 9, 12, 0], '#ffe23a'); poly(c, [8, 2, 4, 12, 8, 12, 6, 19, 10, 10, 6, 10, 9, 2], '#fff8c0'); }],
  star: [22, 22, (c) => {
    const pts = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.6 : 10.5, a = -Math.PI / 2 + i * Math.PI / 5; pts.push(11 + Math.cos(a) * r, 11.5 + Math.sin(a) * r); }
    poly(c, pts, '#ffd21a');
    const p2 = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.2 : 5.4, a = -Math.PI / 2 + i * Math.PI / 5; p2.push(10 + Math.cos(a) * r, 10 + Math.sin(a) * r); }
    poly(c, p2, '#fff3a0');
  }],
  clock: [22, 22, (c) => {
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(11, 11, 9.5, 0, TAU); c.fill();
    c.strokeStyle = '#d3150f'; c.lineWidth = 2; c.beginPath(); c.arc(11, 11, 8.2, 0, TAU); c.stroke();
    c.strokeStyle = '#15151a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(11, 11); c.lineTo(11, 5); c.moveTo(11, 11); c.lineTo(15.5, 13.5); c.stroke();
  }],
  trophy: [24, 26, (c) => {
    c.fillStyle = '#ffd21a';
    poly(c, [6, 2, 18, 2, 17, 12, 14, 15, 10, 15, 7, 12], '#ffd21a');
    c.strokeStyle = '#ffd21a'; c.lineWidth = 2;
    c.beginPath(); c.arc(5, 7, 3.2, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.arc(19, 7, 3.2, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
    c.fillStyle = '#e0a000'; c.fillRect(10.5, 15, 3, 5); c.fillRect(6, 20, 12, 4);
    c.fillStyle = '#fff3a0'; c.fillRect(8, 3.5, 2, 6);
  }],
  hand: [22, 26, (c) => {
    c.fillStyle = '#ffd9b8';
    for (let i = 0; i < 4; i++) c.fillRect(3 + i * 4, 1 + (i === 0 || i === 3 ? 3 : (i === 1 ? 0 : 1)), 3.2, 12);
    c.fillRect(3, 9, 16, 11);
    poly(c, [3, 12, 0, 8, 2, 7, 6, 12], '#ffd9b8');
    c.fillStyle = '#e8b890'; c.fillRect(3, 17, 16, 4);
    c.fillStyle = '#fff0e0'; c.fillRect(4, 3, 1, 8);
  }],
  whistle: [24, 18, (c) => {
    c.fillStyle = '#c8d0e0'; c.beginPath(); c.arc(15, 10, 7, 0, TAU); c.fill();
    c.fillRect(1, 5, 12, 6);
    c.fillStyle = '#15151a'; c.beginPath(); c.arc(15, 10, 2.4, 0, TAU); c.fill();
    c.fillStyle = '#7a8499'; c.fillRect(2, 9, 11, 2);
  }],
  crown: [24, 18, (c) => {
    poly(c, [1, 16, 2, 4, 7, 9, 12, 1, 17, 9, 22, 4, 23, 16], '#ffd21a');
    c.fillStyle = '#e0a000'; c.fillRect(1, 13, 22, 3);
    c.fillStyle = '#ff3a3a'; c.fillRect(11, 8, 2, 2);
  }],
  arrowUp: [16, 16, (c) => { poly(c, [8, 0, 16, 9, 11, 9, 11, 16, 5, 16, 5, 9, 0, 9], '#3dff5a'); }],
  skull: [18, 20, (c) => {
    c.fillStyle = '#f0f0f0'; c.beginPath(); c.arc(9, 8, 7.5, 0, TAU); c.fill(); c.fillRect(4, 10, 10, 8);
    c.fillStyle = '#15151a'; c.fillRect(4, 6, 3, 4); c.fillRect(11, 6, 3, 4); c.fillRect(8, 12, 2, 2); c.fillRect(6, 15, 1, 3); c.fillRect(9, 15, 1, 3); c.fillRect(11, 15, 1, 3);
  }],
  drop: [12, 16, (c) => { c.fillStyle = '#7fe0ff'; c.beginPath(); c.moveTo(6, 0); c.quadraticCurveTo(12, 9, 11, 11); c.arc(6, 11, 5, 0, Math.PI); c.quadraticCurveTo(0, 9, 6, 0); c.fill(); c.fillStyle = '#fff'; c.fillRect(3, 9, 2, 3); }],
};
const icons = {};
export const ICON_NAMES = Object.keys(ICON_DEFS);
export function icon(name) {
  let i = icons[name];
  if (!i) { const d = ICON_DEFS[name]; i = icons[name] = makeIcon(d[0], d[1], d[2]); }
  return i;
}
/** Draw an icon centred (ax,ay) at x,y with `s` reference units per icon pixel. */
export function drawIcon(ctx, name, x, y, s = 3, ax = 0.5, ay = 0.5, alpha = 1, rot = 0) {
  const c = icon(name);
  const w = c.width * s, h = c.height * s;
  ctx.imageSmoothingEnabled = false;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * alpha;
  if (rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(c, -w * ax, -h * ay, w, h);
    ctx.restore();
  } else ctx.drawImage(c, x - w * ax, y - h * ay, w, h);
  ctx.globalAlpha = a0;
}
export function iconSize(name, s) { const c = icon(name); return { w: c.width * s, h: c.height * s }; }

// ---- stateless effects ---------------------------------------------------------------------------------------
/** Four-point pixel sparkle centred at x,y with arm length L (ref units) and pixel size p. */
export function sparkle(ctx, x, y, L, p, colour = '#fff') {
  if (L < p) return;
  ctx.fillStyle = colour;
  const arm = Math.round(L / p) * p;
  ctx.fillRect(x - arm, y - p / 2, arm * 2, p);
  ctx.fillRect(x - p / 2, y - arm, p, arm * 2);
  ctx.fillRect(x - p * 1.5, y - p * 1.5, p * 3, p * 3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - p / 2, y - p / 2, p, p);
}

/**
 * Twinkling sparkles inside an ellipse region. n sparkles, deterministic from seed; t seconds.
 */
export function sparkleField(ctx, cx, cy, rw, rh, t, n, seed, colours, size = 14, p = 3, speed = 1.2) {
  for (let i = 0; i < n; i++) {
    const ph = fract(t * speed * (0.7 + hash(i + seed) * 0.8) + hash(i * 3.1 + seed));
    const k = Math.sin(ph * Math.PI);
    if (k < 0.12) continue;
    const a = hash(i * 7.7 + seed * 1.3) * TAU, r = Math.sqrt(hash(i * 5.3 + seed * 2.9));
    const x = cx + Math.cos(a) * r * rw, y = cy + Math.sin(a) * r * rh;
    sparkle(ctx, Math.round(x / p) * p, Math.round(y / p) * p, size * k * (0.6 + hash(i + 40) * 0.8), p, colours[i % colours.length]);
  }
}

/** Pixel flames along a horizontal baseline (y0 = bottom). height h (ref), column width cw. */
export function flameRow(ctx, x0, y0, w, h, t, seed = 0, cw = 8, pal = FLAME_PAL, env = null) {
  const n = Math.max(1, Math.floor(w / cw));
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0.5;
    const e = env ? env(u) : Math.sin(u * Math.PI) * 0.6 + 0.4;
    const nz = 0.5 + 0.5 * Math.sin(i * 1.9 + t * 11 + seed) * Math.sin(i * 0.77 - t * 6.3 + seed * 2.1);
    const hh = Math.max(cw, Math.round((h * e * (0.45 + 0.55 * (0.4 + 0.6 * nz))) / cw) * cw);
    const x = x0 + i * cw;
    for (let k = 0; k < pal.length; k++) {
      const frac = 1 - k / pal.length * 0.78;
      const sh = Math.round((hh * frac) / cw) * cw;
      ctx.fillStyle = pal[k];
      ctx.fillRect(x, y0 - sh, cw, sh);
    }
  }
}
export const FLAME_PAL = ['#b81408', '#ff5a00', '#ffb000', '#fff2a0'];
export const ICE_PAL = ['#1a4a9a', '#2a8ae0', '#8fe0ff', '#f0ffff'];

/**
 * Rays radiating from a centre, fading out towards radius r. colA / colB are hex ints (colB may be null to draw
 * only every other ray). `alpha` is the peak opacity at the centre.
 */
export function rayBurst(ctx, cx, cy, r, rays, rot, colA, colB, alpha = 0.5) {
  if (alpha <= 0.01) return;
  const da = TAU / rays;
  const mk = (c) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, rgba(c, alpha)); g.addColorStop(0.55, rgba(c, alpha * 0.45)); g.addColorStop(1, rgba(c, 0));
    return g;
  };
  const gA = mk(colA), gB = colB != null ? mk(colB) : null;
  for (let i = 0; i < rays; i++) {
    if (i % 2 && !gB) continue;
    ctx.fillStyle = i % 2 ? gB : gA;
    const a0 = rot + i * da;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    ctx.lineTo(cx + Math.cos(a0 + da) * r, cy + Math.sin(a0 + da) * r);
    ctx.closePath();
    ctx.fill();
  }
}

/** Expanding ring of pixel dots (an ellipse, k 0..1 = progress). */
export function pixelRing(ctx, cx, cy, r0, r1, k, colour, lw = 6) {
  if (k <= 0 || k >= 1) return;
  const r = lerp(r0, r1, k), a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (1 - k);
  ctx.fillStyle = colour;
  const n = Math.max(16, Math.round(r / 8));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r - lw / 2), Math.round(cy + Math.sin(a) * r * 0.55 - lw / 2), lw, lw);
  }
  ctx.globalAlpha = a0;
}

/** Flying confetti / debris squares, stateless. */
export function debris(ctx, x, y, t, n, seed, speed, grav, colours, size = 8, life = 1.2) {
  const a0 = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const a = hash(i * 3.3 + seed) * TAU, v = speed * (0.4 + hash(i * 9.1 + seed));
    const tt = t * (0.8 + hash(i + seed * 4) * 0.4);
    if (tt > life) continue;
    const px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + 0.5 * grav * tt * tt;
    ctx.globalAlpha = a0 * (1 - (tt / life) * (tt / life));
    ctx.fillStyle = colours[i % colours.length];
    const s = size * (0.6 + hash(i + 11) * 0.7);
    ctx.fillRect(Math.round(px), Math.round(py), s, s);
  }
  ctx.globalAlpha = a0;
}

/** Scanline overlay (cheap): draws horizontal 1-2px dark lines across a rect. */
export function scanlines(ctx, x, y, w, h, step, alpha, colour = '#000') {
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * alpha; ctx.fillStyle = colour;
  for (let yy = y; yy < y + h; yy += step) ctx.fillRect(x, yy, w, Math.max(1, step / 3));
  ctx.globalAlpha = a0;
}

/** Horizontal gradient-ish segmented bar (LED style). */
export function ledBar(ctx, x, y, w, h, v, segs, onColour, offColour, lowColour = null, gap = 3) {
  const sw = (w - gap * (segs - 1)) / segs;
  const lit = Math.round(v * segs);
  for (let i = 0; i < segs; i++) {
    ctx.fillStyle = i < lit ? (lowColour && v < 0.25 ? lowColour : (typeof onColour === 'function' ? onColour(i / (segs - 1)) : onColour)) : offColour;
    ctx.fillRect(Math.round(x + i * (sw + gap)), y, Math.round(sw), h);
  }
}
