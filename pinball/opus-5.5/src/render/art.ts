/** Paints playfields, plastics, caps and backglass from JSON art layers. Screen-print look: flat inks, halftones, misregistration. */
import type { ArtLayer, Part, TableDef } from '../engine/types';
import { samplePath } from '../engine/geometry';
import { Rng } from '../engine/rng';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export function color(def: TableDef, c: string | undefined, fallback = '#888888'): string {
  if (!c) return fallback.startsWith('#') ? fallback : color(def, fallback, '#888888');
  if (c.startsWith('#')) return c;
  return def.theme.palette[c] ?? (fallback.startsWith('#') ? fallback : '#888888');
}
export function pick(def: TableDef, i: number): string { const v = Object.values(def.theme.palette); return v[((i % v.length) + v.length) % v.length] ?? '#cc4433'; }
export function rgb(hex: string): [number, number, number] { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(a: string, b: string, t: number): string { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
export function luma(h: string) { const [r, g, b] = rgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }
export function saturation(h: string) { const c = rgb(h); return (Math.max(...c) - Math.min(...c)) / 255; }

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d', { willReadFrequently: false })!]; }

/** Draws a list of layers; the context must already be scaled so that one unit is one table millimetre. */
export function paint(x: Ctx, def: TableDef, layers: ArtLayer[], W: number, H: number) {
  for (const l of layers) { x.save(); try { layer(x, def, l, W, H); } catch (e) { console.warn('art layer', l.kind, e); } x.restore(); }
}

function taper(x: Ctx, pts: [number, number][], w0: number, w1: number): { l: [number, number][]; r: [number, number][]; n: [number, number][]; w: number[] } {
  const l: [number, number][] = [], r: [number, number][] = [], nn: [number, number][] = [], ws: number[] = [];
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const t = i / (N - 1), w = (w0 + (w1 - w0) * Math.pow(t, 0.85)) / 2; const nx = -dy / L, ny = dx / L;
    l.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); r.push([pts[i][0] - nx * w, pts[i][1] - ny * w]); nn.push([nx, ny]); ws.push(w);
  }
  x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  const e = pts[N - 1]; x.arc(e[0], e[1], w1 / 2, 0, TAU); x.moveTo(r[N - 1][0], r[N - 1][1]);
  x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); for (let i = N - 1; i >= 0; i--) x.lineTo(r[i][0], r[i][1]); x.closePath();
  return { l, r, n: nn, w: ws };
}
/** Catmull-Rom through control points. */
export function smooth(points: number[][], per = 14): [number, number][] {
  const P = points, out: [number, number][] = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)) as [number, number]); }
  }
  const e = P[P.length - 1]; out.push([e[0], e[1]]); return out;
}

function layer(x: Ctx, def: TableDef, l: ArtLayer, W: number, H: number) {
  const c1 = color(def, l.color, '#ffffff'), c2 = color(def, l.color2, c1), rng = new Rng(l.seed ?? 7);
  const [cx, cy] = l.at ?? [W / 2, H / 2];
  if (l.clip) x.clip(new Path2D(l.clip));
  if (l.opacity != null) x.globalAlpha = l.opacity;
  if (l.blend) x.globalCompositeOperation = l.blend as GlobalCompositeOperation;
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.fillStyle = c1; x.strokeStyle = l.stroke ? color(def, l.stroke) : c1; x.lineWidth = l.strokeWidth ?? 2;
  const fillStroke = (p?: Path2D) => { if (l.color) p ? x.fill(p) : x.fill(); if (l.stroke) p ? x.stroke(p) : x.stroke(); };
  switch (l.kind) {
    case 'fill': x.fillRect(0, 0, W, H); break;
    case 'gradient': {
      let g: CanvasGradient;
      if (l.r) { g = x.createRadialGradient(cx, cy, l.r2 ?? 0, cx, cy, l.r); } else { const a = ((l.angle ?? 90) * Math.PI) / 180, d = Math.abs(Math.cos(a)) * W / 2 + Math.abs(Math.sin(a)) * H / 2; g = x.createLinearGradient(W / 2 - Math.cos(a) * d, H / 2 - Math.sin(a) * d, W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); }
      g.addColorStop(0, c1); g.addColorStop(1, l.color2 ? c2 : c1 + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); break;
    }
    case 'sunburst': {
      const n = l.count ?? 24, r = l.r ?? Math.hypot(W, H), r2 = l.r2 ?? 0, a0 = ((l.angle ?? 0) * Math.PI) / 180;
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, b = a + (TAU / n) * 0.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); x.lineTo(cx + Math.cos(b) * r2, cy + Math.sin(b) * r2); x.fill(); }
      break;
    }
    case 'rings': { const n = l.count ?? 5, r = l.r ?? 100, r2 = l.r2 ?? 0; x.lineWidth = l.width ?? (r - r2) / n / 2; for (let i = 0; i < n; i++) { x.strokeStyle = i % 2 && l.color2 ? c2 : c1; x.beginPath(); x.arc(cx, cy, r2 + ((r - r2) * (i + 0.5)) / n, 0, TAU); x.stroke(); } break; }
    case 'spiral': {
      const arms = l.count ?? 4, r = l.r ?? 100, turns = l.angle != null ? l.angle / 360 : 1.2, w = l.width ?? 0.5, dir = l.flip ? -1 : 1;
      for (let k = 0; k < arms; k++) { x.beginPath(); const N = 70; const at = (i: number, o: number) => { const t = i / N, q = Math.pow(t, 0.8) * r, a = dir * (t * turns * TAU + o) + (k / arms) * TAU; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q] as const; }; for (let i = 0; i <= N; i++) { const p = at(i, 0); i ? x.lineTo(...p) : x.moveTo(...p); } for (let i = N; i >= 0; i--) { const p = at(i, (w * TAU) / arms); x.lineTo(...p); } x.closePath(); x.fillStyle = k % 2 && l.color2 ? c2 : c1; x.fill(); }
      break;
    }
    case 'waves': { // rows of scalloped seigaiha or long swells
      const s = l.spacing ?? 26, amp = l.width ?? s * 0.35, y0 = l.at ? cy : 0, h = l.size?.[1] ?? H - y0, x0 = l.size ? cx : 0, w = l.size?.[0] ?? W;
      x.beginPath(); x.rect(x0, y0 - amp * 2, w, h + amp * 2); x.clip();
      for (let row = 0, y = y0; y < y0 + h + s; y += s, row++) { x.beginPath(); for (let px = x0 - 60; px <= x0 + w + 60; px += 4) { const yy = y + Math.sin((px / (l.r ?? 70)) * TAU + row * 1.9) * amp + Math.sin((px / ((l.r ?? 70) * 2.7)) * TAU + row) * amp * 0.6; px === x0 - 60 ? x.moveTo(px, yy) : x.lineTo(px, yy); } if (l.stroke) { x.stroke(); } else { x.lineTo(x0 + w + 60, y + s * 0.55); for (let px = x0 + w + 60; px >= x0 - 60; px -= 4) { const yy = y + s * 0.42 + Math.sin((px / (l.r ?? 70)) * TAU + row * 1.9) * amp + Math.sin((px / ((l.r ?? 70) * 2.7)) * TAU + row) * amp * 0.6; x.lineTo(px, yy); } x.closePath(); x.fillStyle = row % 2 && l.color2 ? c2 : c1; x.fill(); } }
      break;
    }
    case 'halftone': { // dots that swell towards `at`
      const s = l.spacing ?? 8, r = l.r ?? 200, a = ((l.angle ?? 22) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), N = Math.ceil(r / s) + 1; x.beginPath();
      for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const px = cx + (i * ca - j * sa) * s, py = cy + (i * sa + j * ca) * s, d = Math.hypot(px - cx, py - cy) / r; if (d > 1) continue; const q = s * 0.62 * Math.sqrt(1 - d) * (l.width ?? 1); if (q < 0.25) continue; x.moveTo(px + q, py); x.arc(px, py, q, 0, TAU); }
      x.fill(); break;
    }
    case 'stars': { const n = l.count ?? 60; for (let i = 0; i < n; i++) { const px = l.size ? cx + rng.next() * l.size[0] : rng.next() * W, py = l.size ? cy + rng.next() * l.size[1] : rng.next() * H, q = (l.r ?? 4) * (0.35 + rng.next()), k = 4; x.beginPath(); for (let j = 0; j < k * 2; j++) { const a = (j / (k * 2)) * TAU - Math.PI / 2, rr = j % 2 ? q * 0.28 : q; j ? x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr) : x.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } x.closePath(); x.fillStyle = i % 3 === 0 && l.color2 ? c2 : c1; x.fill(); } break; }
    case 'grain': { const n = l.count ?? 9000; x.globalAlpha = l.opacity ?? 0.08; for (let i = 0; i < n; i++) { x.fillStyle = i & 1 ? c1 : c2; x.fillRect(rng.next() * W, rng.next() * H, 0.4 + rng.next() * 1.1, 0.4 + rng.next() * 1.1); } break; }
    case 'grid': { const s = l.spacing ?? 30; x.beginPath(); for (let i = 0; i <= W; i += s) { x.moveTo(i, 0); x.lineTo(i, H); } for (let i = 0; i <= H; i += s) { x.moveTo(0, i); x.lineTo(W, i); } x.stroke(); break; }
    case 'stripes': { const s = l.spacing ?? 24, w = l.width ?? s / 2, a = ((l.angle ?? 45) * Math.PI) / 180, D = Math.hypot(W, H); x.translate(cx, cy); x.rotate(a); for (let i = -D; i < D; i += s) x.fillRect(i, -D, w, D * 2); break; }
    case 'path': { const p = new Path2D(l.d ?? ''); x.translate(l.at ? cx : 0, l.at ? cy : 0); if (l.angle) x.rotate((l.angle * Math.PI) / 180); if (l.width) x.scale(l.flip ? -l.width : l.width, l.width); else if (l.flip) x.scale(-1, 1); fillStroke(p); break; }
    case 'circle': x.beginPath(); x.arc(cx, cy, l.r ?? 20, 0, TAU); if (l.r2) { x.moveTo(cx + l.r2, cy); x.arc(cx, cy, l.r2, 0, TAU, true); } fillStroke(); break;
    case 'rect': { const [w, h] = l.size ?? [50, 50]; x.translate(cx, cy); x.rotate(((l.angle ?? 0) * Math.PI) / 180); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, l.r ?? 0); fillStroke(); break; }
    case 'text': text(x, def, l, cx, cy, c1); break;
    case 'tentacle': tentacle(x, def, l, c1, c2); break;
    case 'scales': { const s = l.spacing ?? 18; let row = 0; for (let y = -s; y < H + s; y += s * 0.5, row++) for (let i = -1; i < W / s + 1; i++) { const px = (i + (row % 2) / 2) * s; x.beginPath(); x.arc(px, y, s / 2, 0, Math.PI); x.stroke(); } break; }
    case 'clouds': { const n = l.count ?? 6; for (let i = 0; i < n; i++) { const px = l.at ? cx + (rng.next() - 0.5) * (l.size?.[0] ?? 200) : rng.next() * W, py = l.at ? cy + (rng.next() - 0.5) * (l.size?.[1] ?? 80) : rng.next() * H, w = (l.r ?? 50) * (0.7 + rng.next() * 0.7); x.beginPath(); for (let k = 0; k < 5; k++) { const ox = (k - 2) * w * 0.36, rr = w * (0.36 - Math.abs(k - 2) * 0.08); x.moveTo(px + ox + rr, py); x.arc(px + ox, py - rr * 0.35, rr, 0, TAU); } x.fill(); } break; }
    case 'mountains': { const n = l.count ?? 7, h = l.r ?? 90; x.beginPath(); x.moveTo(0, cy + (l.width ?? 300)); let px = 0; x.lineTo(0, cy - rng.next() * h * 0.5); for (let i = 0; i < n; i++) { px += W / n; x.lineTo(px - W / n / 2, cy - h * (0.5 + rng.next() * 0.5)); x.lineTo(px, cy - h * rng.next() * 0.3); } x.lineTo(W, cy + (l.width ?? 300)); x.fill(); break; }
    case 'compass': { const r = l.r ?? 60; for (const [k, off, q] of [[4, TAU / 8, 0.62], [4, 0, 1]] as const) for (let i = 0; i < k; i++) { const a = (i / k) * TAU - Math.PI / 2 + off, b = r * q; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * b, cy + Math.sin(a) * b); x.lineTo(cx + Math.cos(a + (s * TAU) / 8) * r * 0.2, cy + Math.sin(a + (s * TAU) / 8) * r * 0.2); x.closePath(); x.fillStyle = s < 0 ? c1 : c2; x.fill(); } } x.strokeStyle = c1; x.lineWidth = r * 0.03; x.beginPath(); x.arc(cx, cy, r * 0.72, 0, TAU); x.stroke(); break; }
    case 'leaf': { const r = l.r ?? 60; x.translate(cx, cy); x.rotate(((l.angle ?? 0) * Math.PI) / 180); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * 0.3, -r * 0.35, r * 0.75, -r * 0.3, r, 0); x.bezierCurveTo(r * 0.75, r * 0.3, r * 0.3, r * 0.35, 0, 0); x.fill(); x.strokeStyle = c2; x.lineWidth = r * 0.02; x.beginPath(); x.moveTo(0, 0); x.lineTo(r * 0.95, 0); for (let i = 1; i < 7; i++) { const q = (i / 7) * r; x.moveTo(q, 0); x.lineTo(q + r * 0.1, -r * 0.17 * Math.sin((i / 7) * Math.PI)); x.moveTo(q, 0); x.lineTo(q + r * 0.1, r * 0.17 * Math.sin((i / 7) * Math.PI)); } x.stroke(); break; }
  }
}

function text(x: Ctx, def: TableDef, l: ArtLayer, cx: number, cy: number, c: string) {
  const size = l.fontSize ?? 40, s = l.text ?? '';
  x.font = `${size}px "${l.font ?? def.theme.font ?? 'Bungee'}", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c;
  (x as any).letterSpacing = `${l.tracking ?? 0}px`;
  x.translate(cx, cy); x.rotate(((l.angle ?? 0) * Math.PI) / 180);
  const draw = (t: string, px: number, py: number) => { if (l.stroke) { x.lineWidth = l.strokeWidth ?? size * 0.12; x.strokeStyle = color(def, l.stroke); x.strokeText(t, px, py); } if (l.color) x.fillText(t, px, py); };
  if (!l.arc) { draw(s, 0, 0); return; }
  (x as any).letterSpacing = '0px';
  const ws = [...s].map((ch) => x.measureText(ch).width + (l.tracking ?? 0)), tot = ws.reduce((a, b) => a + b, 0), R = l.arc; let a = -tot / 2 / R;
  for (const pass of l.stroke ? [0, 1] : [1]) { a = -tot / 2 / R; [...s].forEach((ch, i) => { const m = a + ws[i] / 2 / R; x.save(); x.translate(Math.sin(m) * R, R - Math.cos(m) * R); x.rotate(m); if (pass === 0) { x.lineWidth = l.strokeWidth ?? size * 0.12; x.strokeStyle = color(def, l.stroke); x.strokeText(ch, 0, 0); } else x.fillText(ch, 0, 0); x.restore(); a += ws[i] / R; }); }
}

function tentacle(x: Ctx, def: TableDef, l: ArtLayer, c1: string, c2: string) {
  const pts = smooth(l.points ?? [[0, 0], [100, 100]], 18), w0 = l.width ?? 50, w1 = l.width2 ?? 4;
  const ink = l.stroke ? color(def, l.stroke) : mix(c1, '#000000', 0.75), sw = l.strokeWidth ?? 3;
  const g = taper(x, pts, w0, w1); x.fillStyle = c1; x.fill();
  // underside band with suckers
  const side = l.flip ? -1 : 1; x.save(); x.clip();
  x.beginPath(); pts.forEach((p, i) => { const q = g.w[i] * 0.22 * side; const a = [p[0] + g.n[i][0] * q, p[1] + g.n[i][1] * q]; i ? x.lineTo(a[0], a[1]) : x.moveTo(a[0], a[1]); });
  for (let i = pts.length - 1; i >= 0; i--) x.lineTo(pts[i][0] + g.n[i][0] * g.w[i] * 1.3 * side, pts[i][1] + g.n[i][1] * g.w[i] * 1.3 * side); x.closePath(); x.fillStyle = c2; x.fill();
  // shading hatch on the back
  x.strokeStyle = ink; x.lineWidth = sw * 0.45; let d = 0, next = 4; for (let i = 1; i < pts.length; i++) { d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d > next) { next = d + Math.max(2.2, g.w[i] * 0.22); const a = g.w[i]; x.beginPath(); x.moveTo(pts[i][0] - g.n[i][0] * a * side, pts[i][1] - g.n[i][1] * a * side); x.lineTo(pts[i][0] - g.n[i][0] * a * 0.55 * side, pts[i][1] - g.n[i][1] * a * 0.55 * side); x.stroke(); } }
  x.restore();
  d = 0; next = g.w[0] * 0.5; for (let i = 1; i < pts.length; i++) { d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d > next && g.w[i] > 2.4) { next = d + g.w[i] * 0.78; const q = g.w[i] * 0.62 * side, r = g.w[i] * 0.27, px = pts[i][0] + g.n[i][0] * q, py = pts[i][1] + g.n[i][1] * q; x.fillStyle = mix(c1, '#000000', 0.25); x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); x.strokeStyle = ink; x.lineWidth = sw * 0.4; x.stroke(); x.fillStyle = c2; x.beginPath(); x.arc(px, py, r * 0.5, 0, TAU); x.fill(); } }
  taper(x, pts, w0, w1); x.strokeStyle = ink; x.lineWidth = sw; x.stroke();
}

/** Reasonable artwork for a table that brings none. */
export function defaultArt(def: TableDef): ArtLayer[] {
  const n = Object.keys(def.theme.palette), by = [...n].sort((a, b) => luma(def.theme.palette[a]) - luma(def.theme.palette[b]));
  const dark = by[0], dark2 = by[1] ?? dark, light = by[by.length - 1], hot = [...n].sort((a, b) => saturation(def.theme.palette[b]) - saturation(def.theme.palette[a]))[0];
  return [{ kind: 'fill', color: dark2 }, { kind: 'sunburst', at: [235, 480], color: dark, opacity: 0.7, count: 28 }, { kind: 'rings', at: [235, 480], r: 190, r2: 70, count: 4, color: hot, color2: light, opacity: 0.8, width: 5 }, { kind: 'halftone', at: [235, 900], r: 260, color: hot, opacity: 0.5 }, { kind: 'text', at: [235, 690], text: def.name.toUpperCase(), fontSize: Math.min(64, 520 / def.name.length), color: light, stroke: dark, strokeWidth: 9 }];
}

const PX = 4; // playfield texture pixels per mm
export interface Painted { canvas: HTMLCanvasElement; rough: HTMLCanvasElement; w: number; h: number }

/** The whole playfield: wood, inks, then the printing every machine needs around its parts. */
export function paintPlayfield(def: TableDef, parts: Part[], W: number, H: number, scale = PX): HTMLCanvasElement { const j = playfieldJob(def, parts, W, H, scale); for (const step of j.steps) step(); return j.canvas; }
/** The same, as a list of small steps that can be spread over frames. */
export function playfieldJob(def: TableDef, parts: Part[], W: number, H: number, scale = PX): { canvas: HTMLCanvasElement; steps: (() => void)[] } {
  const [cv, x] = mkCanvas(W * scale, H * scale); x.scale(scale, scale);
  const pal = def.theme.palette, names = Object.keys(pal), by = [...names].sort((a, b) => luma(pal[a]) - luma(pal[b]));
  const ink = pal[by[0]] ?? '#111111', paper = pal[by[by.length - 1]] ?? '#f4ead0';
  // maple showing wherever nothing is printed
  const wood = () => { x.fillStyle = '#d8b27a'; x.fillRect(0, 0, W, H); const rng = new Rng(3); for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(120,72,28,${0.04 + rng.next() * 0.09})`; x.lineWidth = 0.4 + rng.next() * 1.6; const px = rng.next() * W; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + rng.range(-9, 9), H * 0.3, px + rng.range(-9, 9), H * 0.7, px + rng.range(-5, 5), H); x.stroke(); } };
  const layers = (def.art?.length ? def.art : defaultArt(def)).map((l) => () => paint(x, def, [l], W, H)); const prints = () => {
  // shooter lane strip
  const pl = parts.find((p) => p.type === 'plunger') as any;
  if (pl) { x.fillStyle = mix(ink, '#000000', 0.2); x.fillRect(pl.at[0] - 19, 250, 60, H); x.fillStyle = paper; for (let i = 0; i < 9; i++) { const y = 880 - i * 62; x.globalAlpha = 0.25 + i * 0.08; x.beginPath(); x.moveTo(pl.at[0], y - 15); x.lineTo(pl.at[0] + 9, y); x.lineTo(pl.at[0] + 4, y); x.lineTo(pl.at[0] + 4, y + 12); x.lineTo(pl.at[0] - 4, y + 12); x.lineTo(pl.at[0] - 4, y); x.lineTo(pl.at[0] - 9, y); x.fill(); } x.globalAlpha = 1; }
  for (const p of parts) decal(x, def, p, ink, paper); };
  return { canvas: cv, steps: [wood, ...layers, prints] };
}

function decal(x: Ctx, def: TableDef, p: Part, ink: string, paper: string) {
  x.save(); x.lineJoin = 'round';
  const c = (k: string | undefined, f: string) => color(def, k, f);
  switch (p.type) {
    case 'bumper': { const r = p.r ?? 27, [cx, cy] = p.at, col = c(p.color, pick(def, 4)); x.fillStyle = ink; x.beginPath(); x.arc(cx, cy, r + 13, 0, TAU); x.fill(); x.fillStyle = col; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; x.beginPath(); x.arc(cx, cy, r + 11, a, a + TAU / 48); x.arc(cx, cy, r - 2, a + TAU / 48, a, true); x.fill(); } x.strokeStyle = paper; x.lineWidth = 1.4; x.beginPath(); x.arc(cx, cy, r + 13, 0, TAU); x.stroke(); break; }
    case 'sling': { const pts = samplePath(p.path as any, true); x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fillStyle = c(p.color, ink); x.fill(); x.lineWidth = 10; x.strokeStyle = ink; x.stroke(); x.lineWidth = 2; x.strokeStyle = paper; x.stroke(); break; }
    case 'hole': { const r = (p.r ?? 19) + 3; x.strokeStyle = paper; x.lineWidth = 2.2; x.beginPath(); x.arc(p.at[0], p.at[1], r + 5, 0, TAU); x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(p.at[0], p.at[1], r + 1, 0, TAU); x.fill(); break; }
    case 'disc': { x.fillStyle = ink; x.beginPath(); x.arc(p.at[0], p.at[1], p.r + 7, 0, TAU); x.fill(); x.strokeStyle = paper; x.lineWidth = 1.6; x.beginPath(); x.arc(p.at[0], p.at[1], p.r + 5, 0, TAU); x.stroke(); break; }
    case 'ramp': if (p.open !== false) { // chevrons leading in
      const a = p.path[0], b = p.path[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; x.translate(a[0], a[1]); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); x.strokeStyle = paper; x.lineWidth = 3; for (let i = 0; i < 3; i++) { x.globalAlpha = 0.95 - i * 0.25; x.beginPath(); x.moveTo(-16 - i * 10, -10); x.lineTo(-8 - i * 10, 0); x.lineTo(-16 - i * 10, 10); x.stroke(); } void L; } break;
  }
  x.restore();
}

// ------------------------------------------------------------------ small prints
export function paintDisc(def: TableDef, p: any): HTMLCanvasElement {
  const [cv, x] = mkCanvas(1024, 1024); x.scale(512 / p.r, 512 / p.r); x.translate(p.r, p.r);
  const a = color(def, p.color, pick(def, 1)), b = color(def, p.color2, '#f3e6c8'), ink = mix(a, '#000000', 0.7), R = p.r;
  x.fillStyle = a; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
  const art = p.art ?? 'spiral';
  const fake = { ...def } as TableDef;
  if (art === 'spiral') { x.save(); x.beginPath(); x.arc(0, 0, R, 0, TAU); x.clip(); layer(x, fake, { kind: 'spiral', at: [0, 0], r: R * 1.02, count: 5, angle: 400, width: 0.42, color: b }, R, R); layer(x, fake, { kind: 'spiral', at: [0, 0], r: R * 1.02, count: 5, angle: 400, width: 0.12, color: ink }, R, R); x.restore(); }
  else if (art === 'rays') layer(x, fake, { kind: 'sunburst', at: [0, 0], r: R, count: 14, color: b }, R, R);
  else if (art === 'record') { x.fillStyle = '#121212'; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill(); x.strokeStyle = '#2c2c2c'; x.lineWidth = 0.35; for (let r = R * 0.4; r < R * 0.97; r += 1.1) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); } x.fillStyle = a; x.beginPath(); x.arc(0, 0, R * 0.36, 0, TAU); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(0, 0, R * 0.05, 0, TAU); x.fill(); x.fillRect(-R * 0.2, -R * 0.22, R * 0.4, R * 0.06); }
  else layer(x, fake, { kind: 'rings', at: [0, 0], r: R, count: 7, color: b }, R, R);
  const g = x.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, '#000000aa'); g.addColorStop(0.35, '#00000000'); g.addColorStop(0.9, '#00000000'); g.addColorStop(1, '#00000066'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
  return cv;
}
export function paintCap(def: TableDef, p: any, i: number): HTMLCanvasElement {
  const [cv, x] = mkCanvas(512, 512); x.translate(256, 256); x.scale(256, 256);
  const a = color(def, p.color, pick(def, 4 + i * 0)), b = color(def, p.color2, '#f3e6c8'), ink = mix(a, '#000000', 0.78);
  x.fillStyle = b; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill();
  x.fillStyle = a; for (let k = 0; k < 16; k++) { const t = (k / 16) * TAU; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 0.97, t, t + TAU / 32); x.fill(); }
  x.fillStyle = a; x.beginPath(); x.arc(0, 0, 0.58, 0, TAU); x.fill(); x.strokeStyle = ink; x.lineWidth = 0.035; x.stroke(); x.beginPath(); x.arc(0, 0, 0.96, 0, TAU); x.stroke();
  x.fillStyle = b; const s = p.label ?? '★'; x.font = `${s.length > 2 ? 0.42 : 0.72}px "${def.theme.font ?? 'Bungee'}", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = ink; x.lineWidth = 0.09; x.lineJoin = 'round'; x.strokeText(s, 0, 0.04); x.fillText(s, 0, 0.04);
  return cv;
}
export function paintPlastic(def: TableDef, p: any, box: [number, number, number, number]): HTMLCanvasElement {
  const w = box[2] - box[0], h = box[3] - box[1], k = Math.min(8, 1000 / Math.max(w, h)), [cv, x] = mkCanvas(Math.max(8, w * k), Math.max(8, h * k));
  x.scale(k, k); x.translate(-box[0], -box[1]);
  const a = color(def, p.color, pick(def, 4)), b = color(def, p.color2, '#f3e6c8'), ink = mix(a, '#000000', 0.8), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  x.fillStyle = a; x.fillRect(box[0], box[1], w, h); const d = { ...def } as TableDef, W = def.size?.[0] ?? 514, H = def.size?.[1] ?? 1067;
  const art = p.art ?? 'rays';
  x.save();
  if (art === 'rays') layer(x, d, { kind: 'sunburst', at: [cx, box[3] + h * 0.1], r: Math.hypot(w, h) * 1.3, count: 22, color: b, opacity: 0.85 }, W, H);
  else if (art === 'stripes') layer(x, d, { kind: 'stripes', at: [cx, cy], spacing: 14, width: 6, color: b }, W, H);
  else if (art === 'scales') layer(x, d, { kind: 'scales', spacing: 13, color: b, strokeWidth: 1.6 }, W, H);
  else if (art === 'dots') layer(x, d, { kind: 'halftone', at: [cx, box[3]], r: Math.hypot(w, h), spacing: 7, color: b }, W, H);
  else if (art === 'waves') layer(x, d, { kind: 'waves', at: [box[0], box[1]], size: [w, h], spacing: 15, width: 3.4, r: 34, color: b }, W, H);
  else if (art === 'checks') { x.fillStyle = b; for (let i = 0; i < w / 8; i++) for (let j = 0; j < h / 8; j++) if ((i + j) % 2) x.fillRect(box[0] + i * 8, box[1] + j * 8, 8, 8); }
  x.restore();
  const path = new Path2D(); (p.poly as [number, number][]).forEach((q, i) => (i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]))); path.closePath();
  x.lineWidth = 5; x.strokeStyle = ink; x.lineJoin = 'round'; x.stroke(path); x.lineWidth = 1.2; x.strokeStyle = b; x.stroke(path);
  if (p.label) { const fs = p.fontSize ?? Math.min(h * 0.5, (w / p.label.length) * 1.3); x.translate(cx, cy); if (p.labelAngle) x.rotate((p.labelAngle * Math.PI) / 180); x.font = `${fs}px "${def.theme.font ?? 'Bungee'}"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = fs * 0.22; x.strokeStyle = ink; x.strokeText(p.label, 0, 0); x.fillStyle = b; x.fillText(p.label, 0, 0); }
  return cv;
}
