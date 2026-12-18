// Procedural canvas textures for the characters (jersey, blob shadow, flames, stars).
import * as THREE from 'three';

export const css = (hex) => '#' + (hex & 0xffffff).toString(16).padStart(6, '0');

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function lum(hex) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
function dist(a, b) {
  const dr = ((a >> 16) & 255) - ((b >> 16) & 255), dg = ((a >> 8) & 255) - ((b >> 8) & 255), db = (a & 255) - (b & 255);
  return Math.hypot(dr, dg, db) / 441;
}

// --- hand-made block digits (so the number reads the same on every machine) -----------------------------------
// each glyph = list of polylines in a 1 x 1.6 box (y down). `closed` flag as 3rd item.
const GLYPHS = {
  0: [[[0, 0], [1, 0], [1, 1.6], [0, 1.6]], true],
  1: [[[0.12, 0.28], [0.55, 0], [0.55, 1.6]]],
  2: [[[0, 0], [1, 0], [1, 0.8], [0, 0.8], [0, 1.6], [1, 1.6]]],
  3: [[[0, 0], [1, 0], [1, 1.6], [0, 1.6]], [[0.3, 0.8], [1, 0.8]]],
  4: [[[0, 0], [0, 0.8], [1, 0.8]], [[1, 0], [1, 1.6]]],
  5: [[[1, 0], [0, 0], [0, 0.8], [1, 0.8], [1, 1.6], [0, 1.6]]],
  6: [[[1, 0], [0, 0], [0, 1.6], [1, 1.6], [1, 0.8], [0, 0.8]]],
  7: [[[0, 0], [1, 0], [0.38, 1.6]]],
  8: [[[0, 0], [1, 0], [1, 1.6], [0, 1.6]], true, [[0, 0.8], [1, 0.8]]],
  9: [[[1, 0.8], [0, 0.8], [0, 0], [1, 0], [1, 1.6], [0, 1.6]]],
};

function glyphPaths(ch) {
  const g = GLYPHS[ch];
  const out = [];
  // normalise: entries are polylines; a literal `true` after a polyline marks it closed
  for (let i = 0; i < g.length; i++) {
    if (g[i] === true) { out[out.length - 1].closed = true; continue; }
    const pl = g[i].slice(); pl.closed = false; out.push(pl);
  }
  return out;
}

/** Draw `text` (digits) centred at (cx, cy) with height h (px). Outline + fill. */
function drawNumber(ctx, text, cx, cy, h, fill, outline, sx = 1) {
  const gw = h * 0.6, gap = h * 0.16, sw = h * 0.145; // glyph width, spacing, stroke width
  const n = text.length;
  const total = n * gw + (n - 1) * gap;
  const x0 = cx - total / 2, y0 = cy - h / 2;
  const k = h / 1.6;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(sx, 1); ctx.translate(-cx, -cy);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? outline : fill;
    ctx.lineWidth = pass === 0 ? sw + h * 0.075 : sw;
    for (let i = 0; i < n; i++) {
      const gx = x0 + i * (gw + gap);
      const paths = glyphPaths(text[i]);
      for (const pl of paths) {
        ctx.beginPath();
        for (let q = 0; q < pl.length; q++) {
          const px = gx + pl[q][0] * (gw - sw) + sw / 2, py = y0 + pl[q][1] * k * ((h - sw) / h) + sw / 2;
          if (q === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        if (pl.closed) ctx.closePath();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/**
 * Jersey texture, cylindrical wrap: u = 0 -> character's left side, 0.25 back, 0.5 right side, 0.75 front.
 * v = 0 hem .. 1 neckline.
 */
export function makeJerseyTexture(colors, number, name, skinHex) {
  const W = 1024, Hh = 512;
  const cv = canvas(W, Hh), g = cv.getContext('2d');
  const prim = css(colors.primary), sec = css(colors.secondary), trim = css(colors.trim), skin = css(skinHex);
  g.fillStyle = prim; g.fillRect(0, 0, W, Hh);
  // subtle vertical shading bands (fabric)
  const grad = g.createLinearGradient(0, 0, 0, Hh);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)'); grad.addColorStop(0.5, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.10)');
  g.fillStyle = grad; g.fillRect(0, 0, W, Hh);

  // side panels (left side at u=0/1, right side at u=0.5)
  g.fillStyle = sec;
  for (const u of [0, 0.5, 1]) { g.fillRect(u * W - W * 0.028, Hh * 0.04, W * 0.056, Hh * 0.72); }
  // hem trim
  g.fillStyle = trim; g.fillRect(0, Hh - Hh * 0.075, W, Hh * 0.075);
  g.fillStyle = sec; g.fillRect(0, Hh - Hh * 0.105, W, Hh * 0.03);

  // armholes: skin showing at the sides near the top
  for (const u of [0, 0.5, 1]) {
    const cx = u * W, cy = Hh * 0.02;
    g.fillStyle = trim; g.beginPath(); g.ellipse(cx, cy, W * 0.128, Hh * 0.44, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, cy, W * 0.112, Hh * 0.41, 0, 0, Math.PI * 2); g.fill();
  }
  // neck openings: front deeper (V-ish), back shallow
  for (const [u, depth] of [[0.75, 0.2], [0.25, 0.12]]) {
    const cx = u * W;
    g.fillStyle = trim; g.beginPath(); g.ellipse(cx, 0, W * 0.062, Hh * (depth + 0.03), 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, 0, W * 0.052, Hh * depth, 0, 0, Math.PI * 2); g.fill();
  }

  // numbers
  const numStr = String(number);
  const outline = dist(colors.trim, colors.number) > 0.25 && dist(colors.trim, colors.primary) > 0.2 ? css(colors.trim) : (lum(colors.number) > 0.5 ? '#000000' : '#ffffff');
  const fillC = css(colors.number);
  const digits = numStr.length;
  const hgt = 168;
  const sxk = digits > 1 ? 0.78 : 0.82;           // compensate for the cylindrical stretch
  drawNumber(g, numStr, W * 0.75, Hh * 0.52, hgt * 0.92, fillC, outline, sxk);   // front (chest)
  drawNumber(g, numStr, W * 0.25, Hh * 0.56, hgt * 1.12, fillC, outline, sxk);   // back (bigger)
  // name on the back
  if (name) {
    g.save();
    g.font = 'bold 30px Arial, Helvetica, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const nm = String(name).toUpperCase();
    const tx = W * 0.25, ty = Hh * 0.255;
    g.translate(tx, ty); g.scale(0.78, 1); g.translate(-tx, -ty);
    g.lineWidth = 6; g.strokeStyle = outline; g.strokeText(nm, tx, ty);
    g.fillStyle = fillC; g.fillText(nm, tx, ty);
    g.restore();
  }
  // tiny league mark on the front chest (above the number) as colour blocks
  g.fillStyle = trim; g.fillRect(W * 0.75 - 22, Hh * 0.27, 44, 7);
  g.fillStyle = sec; g.fillRect(W * 0.75 - 22, Hh * 0.27 + 10, 44, 5);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Soft blob shadow. */
export function makeBlobTexture() {
  const cv = canvas(64, 64), g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.30)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Flame lick: teardrop, white-hot core, orange body, soft edge. Used additively. */
export function makeFlameTexture() {
  const cv = canvas(64, 128), g = cv.getContext('2d');
  g.clearRect(0, 0, 64, 128);
  // vertical teardrop via radial gradient scaled in y
  g.save(); g.translate(32, 84); g.scale(1, 1.55);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.25, 'rgba(255,225,120,0.95)');
  gr.addColorStop(0.6, 'rgba(255,120,20,0.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
  g.restore();
  // tip
  g.save(); g.translate(32, 0);
  const gt = g.createLinearGradient(0, 0, 0, 70);
  gt.addColorStop(0, 'rgba(255,90,0,0)'); gt.addColorStop(1, 'rgba(255,170,40,0.55)');
  g.fillStyle = gt; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, 40, 20, 70); g.lineTo(-20, 70); g.quadraticCurveTo(-14, 40, 0, 0); g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Round soft glow (dust, sparks, speed-line core). */
export function makeGlowTexture() {
  const cv = canvas(64, 64), g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Four-point cartoon star (dizzy stars, impact sparks). */
export function makeStarTexture() {
  const cv = canvas(64, 64), g = cv.getContext('2d');
  g.translate(32, 32);
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2, r = i % 2 === 0 ? 28 : 11;
    if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Basketball: equirect texture, orange with pebble noise, black seams and a small "RR" logo. */
export function makeBallTexture() {
  const W = 512, Hh = 256;
  const cv = canvas(W, Hh), g = cv.getContext('2d');
  g.fillStyle = '#e8601c'; g.fillRect(0, 0, W, Hh);
  // pebble grain
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * W, y = rnd() * Hh, a = rnd() * 0.12;
    g.fillStyle = rnd() < 0.5 ? `rgba(255,170,90,${a})` : `rgba(90,25,0,${a})`;
    g.fillRect(x, y, 2, 2);
  }
  g.strokeStyle = '#1a0c06'; g.lineWidth = 6; g.lineCap = 'round';
  // equator and two meridians (equirect: x -> longitude, y -> latitude)
  g.beginPath(); g.moveTo(0, Hh / 2); g.lineTo(W, Hh / 2); g.stroke();
  for (const x of [0, W / 2, W]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
  // curved side seams (approximate the classic 8-panel look)
  g.lineWidth = 5;
  for (const cx of [W * 0.25, W * 0.75]) {
    g.beginPath(); g.moveTo(cx - 52, 0); g.quadraticCurveTo(cx + 26, Hh * 0.5, cx - 52, Hh); g.stroke();
    g.beginPath(); g.moveTo(cx + 52, 0); g.quadraticCurveTo(cx - 26, Hh * 0.5, cx + 52, Hh); g.stroke();
  }
  // logo
  g.fillStyle = '#1a0c06'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RR', W * 0.5 + 0.0, Hh * 0.3);
  g.fillText('RR', W * 0.0 + 1, Hh * 0.3); g.fillText('RR', W - 1, Hh * 0.3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
