// RIOT BLOCK — an original chunky arcade display face, built entirely in code.
// Every glyph is a handful of thick mitred strokes on a 4 x 6 unit grid (centre-line coordinates),
// clipped to its cell so diagonals get flat "varsity" terminals. Text is rendered to a <canvas>
// with a hard extruded shadow, a dark outline, a two-tone gradient body (rim + face) and an italic skew.

const CAP = 6; // centre-line cap height (units)
const WGT = 1.5; // stroke weight (units)
const EM = CAP + WGT; // full glyph height (units)
const SPACE = 2.3; // advance of a space (units)

const G = Object.create(null);

function def(ch, w, ...paths) {
  let noclip = false;
  const out = [];
  for (let s of paths) {
    if (s === 'noclip') { noclip = true; continue; }
    let butt = false, closed = false;
    if (s.startsWith('b|')) { butt = true; s = s.slice(2); }
    if (s.endsWith(' z')) { closed = true; s = s.slice(0, -2); }
    const pts = s.trim().split(/\s+/).map((p) => p.split(',').map(Number));
    out.push({ pts, butt, closed });
  }
  G[ch] = { w, paths: out, noclip };
}

// ---- letters -------------------------------------------------------------------------------
def('A', 4, '0,6 0,1.2 1.2,0 2.8,0 4,1.2 4,6', 'b|0,3.8 4,3.8');
def('B', 4, '0,0 3,0 4,1 4,2.2 3.2,3 4,3.8 4,5 3,6 0,6 z', 'b|0,3 3.2,3');
def('C', 4, 'b|4,1.95 4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,4.05');
def('D', 4, '0,0 2.8,0 4,1.2 4,4.8 2.8,6 0,6 z');
def('E', 3.5, '3.5,0 0,0 0,6 3.5,6', '0,3 2.5,3');
def('F', 3.5, '3.5,0 0,0 0,6', '0,3 2.5,3');
def('G', 4, 'b|4,1.9 4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.45 2.05,3.45');
def('H', 4, '0,0 0,6', '4,0 4,6', 'b|0,3 4,3');
def('I', 0, '0,0 0,6');
def('J', 3.5, 'b|3.5,-0.75 3.5,5 2.5,6 1,6 0,5 0,3.9');
def('K', 4, '0,0 0,6', 'b|4.9,-1.5 0.7,3 5.1,7.5');
def('L', 3.3, '0,0 0,6 3.3,6');
def('M', 5.6, '0,0 0,6', '5.6,0 5.6,6', 'b|-0.55,-1.7 2.8,3.5 6.15,-1.7');
def('N', 4.4, '0,0 0,6', '4.4,0 4.4,6', 'b|-0.62,-1.5 5.02,7.5');
def('O', 4, '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 z');
def('P', 4, '0,6 0,0 3,0 4,1 4,2.7 3,3.7 0,3.7');
def('Q', 4, '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 z', 'b|2.2,3.9 4.9,7.5');
def('R', 4, '0,6 0,0 3,0 4,1 4,2.5 3,3.5 0,3.5', 'b|1.75,3.5 4.65,7.5');
def('S', 4, 'b|4,1.5 4,1 3,0 1,0 0,1 0,2.2 0.8,3 3.2,3 4,3.8 4,5 3,6 1,6 0,5 0,4.5');
def('T', 4, '0,0 4,0', '2,0 2,6');
def('U', 4, '0,0 0,5 1,6 3,6 4,5 4,0');
def('V', 4.2, 'b|-0.49,-1.5 2.1,6.4 4.69,-1.5');
def('W', 5.6, '0,0 0,6', '5.6,0 5.6,6', 'b|-0.55,7.7 2.8,2.5 6.15,7.7');
def('X', 4.2, 'b|-0.6,-1.5 4.8,7.5', 'b|4.8,-1.5 -0.6,7.5');
def('Y', 4.2, 'b|-0.75,-1.5 2.1,3.3 4.95,-1.5', '2.1,3.3 2.1,6');
def('Z', 4, '0,0 4,0', '0,6 4,6', 'b|5,-1.5 -1,7.5');
// ---- digits (tabular: all 4 wide) ---------------------------------------------------------------
def('0', 4, '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 z');
def('1', 4, 'b|0.55,0 2.4,0 2.4,6.75');
def('2', 4, 'b|0,1.5 0,1 1,0 3,0 4,1 4,2.2 3.2,3 1,3 0,4 0,6 4.75,6');
def('3', 4, 'b|0,1.5 0,1 1,0 3,0 4,1 4,2.2 3.2,3 4,3.8 4,5 3,6 1,6 0,5 0,4.5', 'b|1.5,3 3.2,3');
def('4', 4, 'b|0,-0.75 0,3.7 4.75,3.7', '3.1,0 3.1,6');
def('5', 4, 'b|4.75,0 0,0 0,2.8 3,2.8 4,3.8 4,5 3,6 1,6 0,5 0,4.5');
def('6', 4, 'b|4,1.5 4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.8 3.2,3 0,3');
def('7', 4, '0,0 4,0', 'b|4.65,-1.5 0.75,7.5');
def('8', 4, '1,0 3,0 4,1 4,2.2 3.2,3 4,3.8 4,5 3,6 1,6 0,5 0,3.8 0.8,3 0,2.2 0,1 z', 'b|0.8,3 3.2,3');
def('9', 4, 'b|0,4.5 0,5 1,6 3,6 4,5 4,1 3,0 1,0 0,1 0,2.2 0.8,3 4,3');
// ---- punctuation ----------------------------------------------------------------------------
def('.', 0, 'b|0,5.2 0,6.75');
def(',', 0, 'noclip', 'b|0,5.2 0,6.75', 'b|0.35,6.2 -0.45,7.7');
def(':', 0, 'b|0,1.25 0,2.8', 'b|0,4.3 0,5.85');
def('!', 0, 'b|0,-0.75 0,3.9', 'b|0,5.2 0,6.75');
def('?', 4, 'b|0,1.5 0,1 1,0 3,0 4,1 4,2.3 3.1,3.2 2,3.2 2,4.2', 'b|2,5.2 2,6.75');
def('-', 2.2, 'b|-0.75,3.2 2.95,3.2');
def('+', 3, 'b|-0.75,3 3.75,3', 'b|1.5,0.75 1.5,5.25');
def("'", 0, 'b|0,-0.75 0,1.7');
def('"', 2.1, 'b|0,-0.75 0,1.7', 'b|2.1,-0.75 2.1,1.7');
def('/', 3, 'b|3.7,-1.5 -0.7,7.5');
def('\u00b7', 0, 'b|0,2.25 0,3.8');
def('%', 5, 'b|4.9,-1.5 0.1,7.5', 'b|-0.75,0.3 1.25,0.3', 'b|3.75,5.7 5.75,5.7');
def('(', 1.8, 'b|2.55,0 1,0 0,1 0,5 1,6 2.55,6');
def(')', 1.8, 'b|-0.75,0 0.8,0 1.8,1 1.8,5 0.8,6 -0.75,6');
def('>', 2.8, 'b|-0.2,0.2 2.8,3 -0.2,5.8');
def('<', 2.8, 'b|3,0.2 0,3 3,5.8');
def('_', 3, 'b|-0.75,6 3.75,6');
def('=', 3, 'b|-0.75,2 3.75,2', 'b|-0.75,4.3 3.75,4.3');
def('#', 4.4, '1.1,0.4 1.1,5.6', '3.3,0.4 3.3,5.6', 'b|-0.75,2 5.15,2', 'b|-0.75,4 5.15,4');
def('&', 3, 'b|-0.75,3 3.75,3', 'b|1.5,0.75 1.5,5.25');
def('*', 0, 'b|0,2.25 0,3.8');

const ALIAS = { '\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2022': '\u00b7', '|': 'I', ';': ':' };

// ---- colour helpers ---------------------------------------------------------------------------
function hexToRgb(hex) {
  let h = String(hex || '#ffffff').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = (i) => Math.round(A[i] + (B[i] - A[i]) * t);
  return '#' + ((1 << 24) | (c(0) << 16) | (c(1) << 8) | c(2)).toString(16).slice(1);
}
export function luma(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const INK = '#0b0a1c';

export const STYLES = {
  gold: { rim: [[0, '#ffc21a'], [0.5, '#ff7a00'], [1, '#c81e00']], face: [[0, '#fffde0'], [0.46, '#ffe53a'], [0.54, '#ffb400'], [1, '#ff5a00']] },
  fire: { rim: [[0, '#ff8a00'], [1, '#a00018']], face: [[0, '#fffbc4'], [0.38, '#ffd900'], [0.62, '#ff7a00'], [1, '#ff1e00']] },
  chrome: { rim: [[0, '#b9c9ff'], [0.5, '#4050c8'], [1, '#1c1f78']], face: [[0, '#ffffff'], [0.47, '#bfe3ff'], [0.53, '#4a70f0'], [1, '#d4f4ff']] },
  white: { rim: [[0, '#d3daf0'], [1, '#7c86ac']], face: [[0, '#ffffff'], [0.6, '#ffffff'], [1, '#dde3f5']] },
  red: { rim: [[0, '#ff6a3a'], [1, '#8a0012']], face: [[0, '#ffe6d0'], [0.45, '#ff5a3a'], [1, '#e8001c']] },
  cyan: { rim: [[0, '#19c8ff'], [1, '#0a4fb8']], face: [[0, '#f0feff'], [0.5, '#5cf0ff'], [1, '#12b4ff']] },
  lime: { rim: [[0, '#9be81a'], [1, '#2f8a00']], face: [[0, '#fbffd8'], [0.5, '#d4ff4a'], [1, '#86e000']] },
  green: { rim: [[0, '#3fe06a'], [1, '#0a7a2c']], face: [[0, '#f0fff0'], [0.5, '#7dff8a'], [1, '#22d050']] },
  grey: { rim: [[0, '#8e94aa'], [1, '#4a4f66']], face: [[0, '#e3e6f0'], [1, '#a6acc2']] },
  dark: { rim: [[0, '#1a1a34'], [1, '#0b0a1c']], face: [[0, '#34345c'], [1, '#17172e']], outline: '#ffffff' },
};

const styleCache = new Map();
/** Build a display style from any colour (team colours etc). */
export function colorStyle(hex) {
  let s = styleCache.get(hex);
  if (!s) {
    const l = luma(hex);
    s = {
      rim: [[0, mix(hex, '#000000', 0.12 + l * 0.2)], [1, mix(hex, '#000000', 0.5)]],
      face: [[0, mix(hex, '#ffffff', 0.85)], [0.48, mix(hex, '#ffffff', 0.28)], [0.56, hex], [1, mix(hex, '#000000', 0.1)]],
    };
    styleCache.set(hex, s);
  }
  return s;
}
function resolveStyle(st) {
  if (!st) return STYLES.gold;
  if (typeof st === 'string') return STYLES[st] || (st[0] === '#' ? colorStyle(st) : STYLES.gold);
  return st;
}

// ---- layout + render --------------------------------------------------------------------------
function layout(text, track) {
  const runs = [];
  let x = 0, last = 0;
  for (const ch0 of String(text == null ? '' : text).toUpperCase()) {
    const ch = ALIAS[ch0] || ch0;
    const g = G[ch];
    if (!g) { x += SPACE; continue; }
    runs.push(g, x);
    x += g.w + WGT + track;
    last = x - track;
  }
  return { runs, width: last };
}

/** Unskewed text width in px for a given cap size. */
export function measure(text, size, track = 0.42) {
  return layout(text, track).width * (size / EM);
}

function strokeLayer(ctx, runs, e) {
  ctx.lineWidth = WGT + 2 * e;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 2.6;
  const h = WGT / 2;
  for (let i = 0; i < runs.length; i += 2) {
    const g = runs[i];
    ctx.save();
    ctx.translate(runs[i + 1] + h, h);
    if (!g.noclip) {
      ctx.beginPath();
      ctx.rect(-h - e, -h - e, g.w + WGT + 2 * e, EM + 2 * e);
      ctx.clip();
    }
    for (const p of g.paths) {
      const pts = p.pts, n = pts.length;
      ctx.lineCap = p.butt ? 'butt' : 'square';
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        let x = pts[k][0], y = pts[k][1];
        if (p.butt && !p.closed && e !== 0 && (k === 0 || k === n - 1)) {
          const o = k === 0 ? pts[1] : pts[n - 2];
          const dx = x - o[0], dy = y - o[1], d = Math.hypot(dx, dy) || 1;
          x += (dx / d) * e; y += (dy / d) * e;
        }
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      if (p.closed) ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function grad(ctx, stops) {
  if (typeof stops === 'string') return stops;
  const g = ctx.createLinearGradient(0, 0, 0, EM);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

let scratchA = null, scratchB = null;
function scratch(which, w, h) {
  let c = which ? scratchB : scratchA;
  if (!c) {
    c = document.createElement('canvas');
    if (which) scratchB = c; else scratchA = c;
  }
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, c.width, c.height);
  return c;
}

let pixelRatio = 1;
export function setPixelRatio(r) {
  r = Math.max(0.5, Math.min(3, Math.round(r * 4) / 4));
  if (r === pixelRatio) return false;
  pixelRatio = r;
  return true;
}
export function getPixelRatio() { return pixelRatio; }

/**
 * opts: size (px, full glyph height), style (name | '#hex' | {rim, face, outline}), outline (px), depth (px extrude),
 * skew (default -0.18), track (units), width (fixed box px), maxWidth (shrink to fit), align ('left'|'center'|'right'),
 * extrude (colour), dir ([dx,dy] extrude direction), flat (no rim/face split)
 */
function render(canvas) {
  const st = canvas._rr, o = st.opts;
  const style = resolveStyle(o.style);
  const track = o.track == null ? 0.42 : o.track;
  const skew = o.skew == null ? -0.18 : o.skew;
  let size = o.size || 64;
  const lay = layout(st.text, track);
  let slant = Math.abs(skew) * size;
  let textW = lay.width * (size / EM) + slant;
  const limit = o.maxWidth || o.width;
  if (limit && textW > limit) {
    size = Math.max(6, size * (limit / textW));
    slant = Math.abs(skew) * size;
    textW = lay.width * (size / EM) + slant;
  }
  const u = size / EM;
  const outline = o.outline == null ? Math.max(2, size * 0.075) : o.outline;
  const depth = o.depth == null ? Math.max(2, size * 0.085) : o.depth;
  const dir = o.dir || [0.75, 1];
  const boxW = o.width || textW;
  const boxH = o.size || 64;
  const padL = Math.ceil(outline + 2), padT = Math.ceil(outline + 2);
  const padR = Math.ceil(outline + depth * dir[0] + 3), padB = Math.ceil(outline + depth * dir[1] + 3);
  const r = pixelRatio;
  const cw = Math.max(1, Math.ceil((boxW + padL + padR) * r)), ch = Math.max(1, Math.ceil((boxH + padT + padB) * r));
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;
  const cssW = (boxW + padL + padR), cssH = (boxH + padT + padB);
  if (st.cssW !== cssW || st.cssH !== cssH || st.padKey !== padL + '_' + padR + '_' + padB) {
    st.cssW = cssW; st.cssH = cssH; st.padKey = padL + '_' + padR + '_' + padB;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.style.margin = `${-padT}px ${-padR}px ${-padB}px ${-padL}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, cw, ch);
  st.size = size; st.textW = textW;
  if (!lay.runs.length) return;

  const align = o.align || 'center';
  const free = boxW - textW;
  const offX = align === 'left' ? 0 : align === 'right' ? free : free / 2;
  const offY = (boxH - size) / 2;
  const k = u * r;
  const tx = (padL + offX + slant * (skew < 0 ? 1 : 0)) * r;
  const ty = (padT + offY) * r;
  const setT = (c) => c.setTransform(k, 0, k * skew, k, tx, ty);

  // outline mask on a scratch canvas, then stamped repeatedly for the hard extrusion
  const A = scratch(0, cw, ch);
  const actx = A.getContext('2d');
  setT(actx);
  actx.strokeStyle = style.outline || o.outlineColor || INK;
  strokeLayer(actx, lay.runs, outline / u);
  actx.setTransform(1, 0, 0, 1, 0, 0);
  const steps = Math.ceil(depth * r);
  if (steps > 0) {
    let src = A;
    const exCol = o.extrude || style.extrude;
    if (exCol) {
      const B = scratch(1, cw, ch);
      const bctx = B.getContext('2d');
      bctx.drawImage(A, 0, 0, cw, ch, 0, 0, cw, ch);
      bctx.globalCompositeOperation = 'source-in';
      bctx.fillStyle = exCol;
      bctx.fillRect(0, 0, cw, ch);
      src = B;
    }
    for (let i = steps; i >= 1; i--) ctx.drawImage(src, 0, 0, cw, ch, Math.round(dir[0] * i), Math.round(dir[1] * i), cw, ch);
  }
  ctx.drawImage(A, 0, 0, cw, ch, 0, 0, cw, ch);
  setT(ctx);
  ctx.strokeStyle = grad(ctx, o.flat ? style.face : style.rim);
  strokeLayer(ctx, lay.runs, 0);
  if (!o.flat) {
    const inset = -WGT * (o.inset == null ? 0.2 : o.inset);
    if (size >= 44 && o.bevel !== false) {
      // embossed face: a light edge up-left, a dark edge down-right, then the face on top
      const d = WGT * 0.075;
      ctx.save(); ctx.translate(d * 0.8, d); ctx.strokeStyle = style.lo || 'rgba(60,0,40,.5)'; strokeLayer(ctx, lay.runs, inset); ctx.restore();
      ctx.save(); ctx.translate(-d * 0.8, -d); ctx.strokeStyle = style.hi || 'rgba(255,255,255,.9)'; strokeLayer(ctx, lay.runs, inset); ctx.restore();
    }
    ctx.strokeStyle = grad(ctx, style.face);
    strokeLayer(ctx, lay.runs, inset);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Create a display-text canvas. Its layout box is exactly the text box (outline/shadow overflow via negative margins). */
export function makeText(text, opts = {}) {
  const c = document.createElement('canvas');
  c.className = 'rr-t' + (opts.cls ? ' ' + opts.cls : '');
  c._rr = { text: String(text == null ? '' : text), opts };
  render(c);
  return c;
}
/** Change text (and optionally style); only redraws when something changed. */
export function setText(c, text, style) {
  const st = c._rr;
  text = String(text == null ? '' : text);
  if (st.text === text && (style === undefined || st.opts.style === style)) return false;
  st.text = text;
  if (style !== undefined) st.opts.style = style;
  render(c);
  return true;
}
export function rerender(c) { if (c && c._rr) render(c); }
export function rerenderAll(rootEl) {
  const list = rootEl.querySelectorAll('canvas.rr-t');
  for (let i = 0; i < list.length; i++) render(list[i]);
}
export const FONT_INFO = { CAP, WGT, EM, glyphs: Object.keys(G).join('') };
