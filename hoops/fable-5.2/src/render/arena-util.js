// RIM RIOT arena helpers: colours, canvases, a chunky stroke font drawn in code.
import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function canvasTexture(canvas, { repeatX = false, aniso = 8, srgb = true, mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

const _c = new THREE.Color();
export function hexToRgb(hex) {
  _c.set(hex);
  // sRGB display values 0..1
  const s = _c.clone().convertLinearToSRGB();
  return [s.r, s.g, s.b];
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function saturation(hex) {
  const [r, g, b] = hexToRgb(hex);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx <= 0 ? 0 : (mx - mn) / mx;
}
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const to = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return '#' + to(A[0] + (B[0] - A[0]) * t) + to(A[1] + (B[1] - A[1]) * t) + to(A[2] + (B[2] - A[2]) * t);
}

// Derived palette for a team def: a loud colour for paint, a dark one for aprons, a light one for text.
export function teamPalette(team) {
  const c = (team && team.colors) || { primary: '#ff7a1a', secondary: '#1a1a2a', trim: '#ffffff', text: '#ffffff' };
  const p = c.primary, s = c.secondary;
  // loud = the more saturated & reasonably bright of primary / secondary
  const score = (h) => saturation(h) * (0.35 + Math.min(luminance(h), 0.6));
  const loud = score(p) >= score(s) * 0.9 ? p : s;
  const other = loud === p ? s : p;
  const dark = luminance(p) < luminance(s) ? p : s;
  const light = luminance(p) < luminance(s) ? s : p;
  let apron = mixHex(dark, '#05060c', luminance(dark) > 0.25 ? 0.55 : 0.2);
  return { primary: p, secondary: s, trim: c.trim || '#ffffff', loud, other, dark, light, apron };
}

export function linearColor(hex) { return new THREE.Color(hex); } // THREE.Color converts sRGB hex -> linear working space

// ---------------------------------------------------------------------------------------------
// Block font: every glyph is a set of polylines on a 4 x 6 grid (x right, y down), drawn with fat
// mitred strokes. Gives an original athletic-block look that does not depend on installed fonts.
// ---------------------------------------------------------------------------------------------
const G = {
  A: [[[0, 6], [0, 1.5], [1.5, 0], [2.5, 0], [4, 1.5], [4, 6]], [[0, 3.6], [4, 3.6]]],
  B: [[[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [0, 6], [0, 0]]],
  C: [[[4, 1.2], [4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4.8]]],
  D: [[[0, 0], [2.8, 0], [4, 1.2], [4, 4.8], [2.8, 6], [0, 6], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
  G: [[[4, 1.2], [4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.2], [2.2, 3.2]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[2, 0], [2, 6]], [[0.6, 0], [3.4, 0]], [[0.6, 6], [3.4, 6]]],
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4.2]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0.2, 3.3]], [[1.4, 2.4], [4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 2.8], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  P: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [0, 3.4]]],
  Q: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[2.4, 4.2], [4.2, 6.3]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [0, 3.4]], [[2.2, 3.4], [4, 6]]],
  S: [[[4, 1.1], [4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4.9]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: [[[0, 0], [0.9, 6], [2, 3], [3.1, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  0: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  1: [[[0.8, 1.2], [2.2, 0], [2.2, 6]], [[0.6, 6], [3.8, 6]]],
  2: [[[0, 1.2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [0, 6], [4, 6]]],
  3: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1.6, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  4: [[[3.2, 6], [3.2, 0], [0, 4.2], [4.2, 4.2]]],
  5: [[[4, 0], [0, 0], [0, 2.7], [3, 2.7], [4, 3.7], [4, 5], [3, 6], [1, 6], [0, 5]]],
  6: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [3, 2.8], [0, 2.8]]],
  7: [[[0, 0], [4, 0], [1.6, 6]]],
  8: [[[1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0]], [[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3]]],
  9: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0, 1], [0, 2.2], [1, 3.2], [4, 3.2]]],
  '!': [[[2, 0], [2, 3.9]], [[2, 5.6], [2, 6]]],
  '.': [[[2, 5.6], [2, 6]]],
  ':': [[[2, 1.6], [2, 2]], [[2, 4.4], [2, 4.8]]],
  '-': [[[0.8, 3], [3.2, 3]]],
  '+': [[[0.6, 3], [3.4, 3]], [[2, 1.6], [2, 4.4]]],
  "'": [[[2, 0], [1.7, 1.4]]],
  '/': [[[3.6, 0], [0.4, 6]]],
  '&': [[[4, 6], [0.6, 1.6], [0.6, 0.9], [1.5, 0], [2.3, 0], [3, 0.9], [3, 1.6], [0, 4.2], [0, 5], [1, 6], [2.4, 6], [4, 3.6]]],
  '*': [[[2, 1.2], [2, 4.8]], [[0.4, 2.1], [3.6, 3.9]], [[3.6, 2.1], [0.4, 3.9]]],
  '#': [[[1.2, 0.5], [0.8, 5.5]], [[3.2, 0.5], [2.8, 5.5]], [[0, 2], [4, 2]], [[0, 4], [4, 4]]],
  '?': [[[0, 1.2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [2, 3.4], [2, 4.2]], [[2, 5.6], [2, 6]]],
};
const NARROW = { I: 3.2, '!': 1.6, '.': 1.6, ':': 1.6, "'": 1.4, 1: 3.6, ' ': 2.2, '-': 3.2 };

// Width of `text` when drawn at cap height h (weight = stroke thickness as a fraction of h).
export function blockTextWidth(text, h, { weight = 0.2, track = 0.16 } = {}) {
  const u = h / 6;
  let w = 0;
  const s = String(text).toUpperCase();
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    w += (NARROW[ch] !== undefined ? NARROW[ch] : 4) * u * 0.92;
    if (i < s.length - 1) w += (track + weight) * h;
  }
  return w + weight * h;
}

// Draw chunky block text. (x, y) = anchor on the baseline-centre line (y is the vertical middle of the caps).
// opts: fill, outline (colour), outlineW (fraction of h), shadow (colour), shadowOff [dx,dy] (fraction of h),
//       weight, track, skew (shear, e.g. -0.18 for italic), align 'center'|'left'|'right', maxW (shrinks to fit)
export function blockText(ctx, text, x, y, h, opts = {}) {
  const { fill = '#fff', outline = null, outlineW = 0.12, shadow = null, shadowOff = [0.07, 0.09],
    weight = 0.2, track = 0.16, skew = 0, align = 'center', maxW = 0 } = opts;
  const s = String(text).toUpperCase();
  let w = blockTextWidth(s, h, { weight, track });
  let sx = 1;
  if (maxW && w > maxW) { sx = maxW / w; w = maxW; }
  const u = h / 6;
  ctx.save();
  ctx.translate(x, y);
  if (skew) ctx.transform(1, 0, skew, 1, 0, 0);
  let x0 = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  ctx.translate(x0, -h / 2);
  ctx.scale(sx, 1);
  ctx.lineJoin = 'miter'; ctx.miterLimit = 1.9; ctx.lineCap = 'butt';
  const path = () => {
    ctx.beginPath();
    let cx = weight * h / 2;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const adv = (NARROW[ch] !== undefined ? NARROW[ch] : 4) * u * 0.92;
      const g = G[ch];
      if (g) {
        const kx = adv / 4;
        for (const line of g) {
          for (let k = 0; k < line.length; k++) {
            const px = cx + (ch in NARROW ? (line[k][0] - 2) * u * 0.92 + adv / 2 : line[k][0] * kx);
            const py = line[k][1] * u;
            const closed = line.length > 2 && line[0][0] === line[line.length - 1][0] && line[0][1] === line[line.length - 1][1];
            if (k === 0) ctx.moveTo(px, py); else if (closed && k === line.length - 1) ctx.closePath(); else ctx.lineTo(px, py);
          }
        }
      }
      cx += adv + (track + weight) * h;
    }
  };
  const lw = weight * h;
  ctx.lineCap = 'square';
  if (shadow) {
    ctx.save();
    ctx.translate(shadowOff[0] * h, shadowOff[1] * h);
    ctx.strokeStyle = shadow; ctx.lineWidth = lw + (outline ? outlineW * h * 2 : 0);
    path(); ctx.stroke();
    ctx.restore();
  }
  if (outline) {
    ctx.strokeStyle = outline; ctx.lineWidth = lw + outlineW * h * 2;
    path(); ctx.stroke();
  }
  ctx.strokeStyle = fill; ctx.lineWidth = lw;
  path(); ctx.stroke();
  ctx.restore();
  return w;
}

// Seven-segment style digits for clocks (drawn as fat bars). Returns width.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', '-': 'g', ' ': '' };
export function segText(ctx, text, x, y, h, { on = '#ff3b1f', off = 'rgba(255,60,30,0.08)', align = 'center', gap = 0.22, thick = 0.14 } = {}) {
  const s = String(text);
  const w = h * 0.56, t = h * thick;
  let total = 0;
  for (const ch of s) total += (ch === ':' || ch === '.') ? h * 0.26 : w + gap * h;
  total -= gap * h;
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const top = y - h / 2;
  const bar = (x0, y0, x1, y1, lit) => {
    ctx.strokeStyle = lit ? on : off; ctx.lineWidth = t; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  for (const ch of s) {
    if (ch === ':' || ch === '.') {
      ctx.fillStyle = on;
      const r = t * 0.6;
      if (ch === ':') {
        ctx.beginPath(); ctx.arc(cx + h * 0.06, top + h * 0.3, r, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + h * 0.06, top + h * 0.7, r, 0, 7); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(cx + h * 0.06, top + h - r, r, 0, 7); ctx.fill(); }
      cx += h * 0.26; continue;
    }
    const m = SEG[ch] || '';
    const i = t * 0.75, x0 = cx + t / 2, x1 = cx + w - t / 2, y0 = top + t / 2, y1 = top + h / 2, y2 = top + h - t / 2;
    bar(x0 + i, y0, x1 - i, y0, m.includes('a'));
    bar(x1, y0 + i, x1, y1 - i, m.includes('b'));
    bar(x1, y1 + i, x1, y2 - i, m.includes('c'));
    bar(x0 + i, y2, x1 - i, y2, m.includes('d'));
    bar(x0, y1 + i, x0, y2 - i, m.includes('e'));
    bar(x0, y0 + i, x0, y1 - i, m.includes('f'));
    bar(x0 + i, y1, x1 - i, y1, m.includes('g'));
    cx += w + gap * h;
  }
  return total;
}

export function fmtClock(sec) {
  sec = Math.max(0, sec || 0);
  if (sec < 10) return sec.toFixed(1);
  const s = Math.ceil(sec - 1e-6);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
