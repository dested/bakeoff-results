// Arcade text renderer. Strings are rendered ONCE per (style, string) into an offscreen canvas with
// outline(s), drop shadow and gradient fill, then blitted with drawImage every frame.
//
// All sizes are in "reference units" (the UI lays out on a 1920x1080 reference frame); `setDeviceScale`
// tells the renderer how many device pixels one reference unit is, so the pixel grid of the font stays
// crisp (integer device pixels per font cell).

import { getGlyph, norm, cellsWide } from './font.js';

let DEV = 1;
const cache = new Map();
let styleCounter = 1;
const MAX_CACHE = 6000;
const MAX_BYTES = 400e6;
let cacheBytes = 0;
let pinning = false;

export function setDeviceScale(s) {
  s = Math.max(0.25, s);
  if (Math.abs(s - DEV) > 1e-4) { DEV = s; cache.clear(); cacheBytes = 0; }
}
export function getDeviceScale() { return DEV; }
/** While on, newly rendered sprites are pinned (never evicted): used by ui.warm(). */
export function pinSprites(on) { pinning = !!on; }
export function cacheStats() { return { entries: cache.size, bytes: cacheBytes, dev: DEV }; }

// drop the oldest unpinned sprites (insertion order) until the cache is comfortably under its limits
function evict() {
  for (const [k, s] of cache) {
    if (cache.size < MAX_CACHE * 0.6 && cacheBytes < MAX_BYTES * 0.6) break;
    if (s.pin) continue;
    cache.delete(k); cacheBytes -= s.w * s.h * 4;
  }
}

/**
 * Create a text style (call once at module level, never per frame).
 *  px      reference units per std font pixel (bold cells are half of that)
 *  font    'std' | 'bold'
 *  fill    css colour or gradient stops [[0,'#fff'],[0.5,'#fc0'],[0.5,'#f80'],[1,'#f40']]
 *  outline, ow       inner outline colour / width (ref units)
 *  outline2, ow2     outer outline colour / width
 *  shadow, sx, sy    drop shadow colour and offset (ref units)
 *  gap               extra letter spacing in cells
 *  gloss             0..1 white highlight over the top third of the glyphs
 */
export function style(o) {
  const s = Object.assign({ px: 4, font: 'bold', fill: '#fff', outline: null, ow: 0, outline2: null, ow2: 0, shadow: null, sx: 0, sy: 0, gap: 0, gloss: 0 }, o);
  s.id = styleCounter++;
  return s;
}
/** Derive a style with overrides (cached by the caller; do not call per frame). */
export function derive(base, o) { return style(Object.assign({}, base, o)); }

// scratch canvas for translucent layers
let scratchCv = null;
function scratch(w, h) {
  if (!scratchCv) scratchCv = document.createElement('canvas');
  if (scratchCv.width < w || scratchCv.height < h) { scratchCv.width = Math.max(scratchCv.width, w); scratchCv.height = Math.max(scratchCv.height, h); }
  return scratchCv;
}

function cellOf(st) {
  if (st.font === 'std') return Math.max(1, Math.round(st.px * DEV));
  return Math.max(1, Math.round(st.px * DEV / 2));
}

function metrics(str, st) {
  const s = norm(str);
  const cell = cellOf(st);
  const g = getGlyph('A', st.font);
  const cw = cellsWide(s, st.font, st.gap | 0);
  return { s, cell, cw, ch: g.h, wDev: cw * cell, hDev: g.h * cell, g };
}

// Glyph pixels as a flat list of disjoint rectangles [x, y, w, h, ...] (device px, origin = glyph box top-left).
// The glyphs are unions of axis-aligned rects, so a square dilation (outline / shadow) is just every rect grown by r.
function glyphRects(s, st, cell) {
  const out = [];
  const gap = st.gap | 0;
  let cx = 0;
  for (let i = 0; i < s.length; i++) {
    const gl = getGlyph(s[i], st.font);
    for (let y = 0; y < gl.h; y++) {
      const row = gl.rows[y];
      let x = 0;
      while (x < gl.w) {
        if (row.charCodeAt(x) === 49) {
          let x2 = x + 1;
          while (x2 < gl.w && row.charCodeAt(x2) === 49) x2++;
          out.push((cx + x) * cell, y * cell, (x2 - x) * cell, cell);
          x = x2;
        } else x++;
      }
    }
    cx += gl.adv + gap;
  }
  return out;
}

const RGBA = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/;
function splitAlpha(css) {
  const m = RGBA.exec(css);
  if (!m) return { colour: css, alpha: 1 };
  return { colour: `rgb(${m[1]},${m[2]},${m[3]})`, alpha: m[4] === undefined ? 1 : +m[4] };
}

function grow(ctx, rects, ox, oy, r, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < rects.length; i += 4) ctx.fillRect(rects[i] + ox - r, rects[i + 1] + oy - r, rects[i + 2] + 2 * r, rects[i + 3] + 2 * r);
}

function render(str, st) {
  const m = metrics(str, st);
  const ow = Math.round(st.ow * DEV), ow2 = Math.round(st.ow2 * DEV);
  const sx = Math.round(st.sx * DEV), sy = Math.round(st.sy * DEV);
  const outer = ow + ow2;
  const padL = outer + Math.max(0, -sx), padR = outer + Math.max(0, sx);
  const padT = outer + Math.max(0, -sy), padB = outer + Math.max(0, sy);
  const w = Math.max(1, m.wDev + padL + padR), h = m.hDev + padT + padB;
  const rects = glyphRects(m.s, st, m.cell);

  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // drop shadow (the grown glyphs, shifted); translucent shadows are drawn opaque on a scratch canvas and composited once
  if (st.shadow && (sx || sy)) {
    const { colour, alpha } = splitAlpha(st.shadow);
    if (alpha >= 1) grow(ctx, rects, padL + sx, padT + sy, outer, colour);
    else {
      const sc = scratch(w, h), c2 = sc.getContext('2d');
      c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalAlpha = 1; c2.clearRect(0, 0, w, h);
      grow(c2, rects, padL + sx, padT + sy, outer, colour);
      ctx.globalAlpha = alpha; ctx.drawImage(sc, 0, 0, w, h, 0, 0, w, h); ctx.globalAlpha = 1;
    }
  }
  if (st.outline2 && ow2 > 0) grow(ctx, rects, padL, padT, outer, st.outline2);
  if (st.outline && ow > 0) grow(ctx, rects, padL, padT, ow, st.outline);
  // fill (possibly a vertical gradient over the glyph height)
  if (Array.isArray(st.fill)) {
    const gr = ctx.createLinearGradient(0, padT, 0, padT + m.hDev);
    for (const [p, c] of st.fill) gr.addColorStop(Math.min(1, Math.max(0, p)), c);
    ctx.fillStyle = gr;
  } else ctx.fillStyle = st.fill;
  for (let i = 0; i < rects.length; i += 4) ctx.fillRect(rects[i] + padL, rects[i + 1] + padT, rects[i + 2], rects[i + 3]);
  if (st.gloss > 0) {
    // white highlight over the top two glyph rows
    const band = Math.max(1, Math.round(m.cell * 2));
    ctx.globalAlpha = st.gloss; ctx.fillStyle = '#fff';
    for (let i = 0; i < rects.length; i += 4) {
      const y0 = rects[i + 1], y1 = y0 + rects[i + 3];
      if (y0 >= band) continue;
      ctx.fillRect(rects[i] + padL, y0 + padT, rects[i + 2], Math.min(y1, band) - y0);
    }
    ctx.globalAlpha = 1;
  }

  return {
    canvas: out, w, h,
    // logical (ref unit) metrics of the glyph box, and padding to its top-left
    tw: m.wDev / DEV, th: m.hDev / DEV, ox: padL / DEV, oy: padT / DEV, dw: w / DEV, dh: h / DEV,
  };
}

export function sprite(str, st) {
  const key = st.id + '|' + str;
  let s = cache.get(key);
  if (!s) {
    if (cache.size > MAX_CACHE || cacheBytes > MAX_BYTES) evict();
    s = render(str, st);
    s.pin = pinning;
    cacheBytes += s.w * s.h * 4;
    cache.set(key, s);
  }
  return s;
}

/** Horizontal advance per character in reference units (for per-letter animation). */
export function charAdvance(st, ch = 'A') { const g = getGlyph(ch, st.font); return ((g.adv + (st.gap | 0)) * cellOf(st)) / DEV; }

/** Size of a string in reference units (glyph box only). */
export function measure(str, st) { const s = sprite(str, st); return { w: s.tw, h: s.th }; }
export function textWidth(str, st) { return sprite(str, st).tw; }
export function textHeight(st) { return sprite('A', st).th; }

/**
 * Draw text. (x,y) is the anchor point inside the glyph box: ax,ay = 0..1 (0.5,0.5 = centred).
 * opts: scale, alpha, rot (radians, around anchor).
 */
export function drawText(ctx, str, st, x, y, ax = 0.5, ay = 0.5, scale = 1, alpha = 1, rot = 0) {
  if (!str) return;
  const sp = sprite(str, st);
  const dw = sp.dw * scale, dh = sp.dh * scale;
  const lx = -(sp.ox + sp.tw * ax) * scale, ly = -(sp.oy + sp.th * ay) * scale;
  if (alpha <= 0) return;
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * alpha;
  ctx.imageSmoothingEnabled = false;
  if (rot) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(sp.canvas, lx, ly, dw, dh);
    ctx.restore();
  } else {
    // snap to the device pixel grid so the bitmap font stays crisp at scale 1
    const sx = Math.round((x + lx) * DEV) / DEV, sy = Math.round((y + ly) * DEV) / DEV;
    ctx.drawImage(sp.canvas, sx, sy, dw, dh);
  }
  ctx.globalAlpha = prevA;
}

// ---- common styles -------------------------------------------------------------------------------------------
export const GOLD = [[0, '#fffbc8'], [0.42, '#ffe23a'], [0.5, '#ffb000'], [1, '#ff6a00']];
export const CHROME = [[0, '#ffffff'], [0.45, '#bfe9ff'], [0.5, '#4a8fe0'], [1, '#c8f0ff']];
export const FIREFILL = [[0, '#fff3a0'], [0.4, '#ffc01a'], [0.7, '#ff5a00'], [1, '#d01800']];
