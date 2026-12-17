/**
 * What the practice camera "sees" when a browser has no camera to offer.
 *
 * Small flat illustrations painted with the Canvas 2D API only (no images, no fonts to load).
 * Each scene is designed on a 900 x 1200 board. Everything that does not move is painted once
 * into an offscreen layer (cached per hint, shot and size); a frame is then one drawImage plus
 * a few cheap moving things: rain, a blinking lamp, a falling drip.
 */
import type { SceneHint } from './controller';

export interface SceneInfo {
  /** for screen readers, and stored with the photo */
  alt: string;
  /** shown under the viewfinder */
  caption: string;
}

const INFO: Record<SceneHint, SceneInfo[]> = {
  car: [
    { alt: 'The front corner of the car with a crumpled fender and a broken headlight', caption: 'The damage, close up' },
    { alt: 'The whole car stopped on the shoulder at night with its hazard lights on', caption: 'The whole car' },
    { alt: 'The wet road at night with a county road sign', caption: 'The road, and where it happened' },
  ],
  home: [
    { alt: 'A brown water stain spreading across the kitchen ceiling', caption: 'The damage, close up' },
    { alt: 'The kitchen with a bucket on the table under the drip', caption: 'The whole room' },
    { alt: 'The wet bathroom floor upstairs', caption: 'Where it came from' },
  ],
  boat: [
    { alt: 'Dents along the side of the aluminum boat', caption: 'The damage, close up' },
    { alt: 'The whole boat tied to the dock', caption: 'The whole boat' },
    { alt: 'The outboard motor', caption: 'The motor' },
  ],
  paper: [
    { alt: 'A plumber’s invoice lying flat on the kitchen table', caption: 'The whole page, flat, in good light' },
    { alt: 'The plumber’s invoice, closer', caption: 'A little closer' },
  ],
  other: [
    { alt: 'The damage, close up', caption: 'The damage, close up' },
    { alt: 'A wider view of the damage', caption: 'A wider view' },
  ],
};

export function sceneInfo(hint: SceneHint, shot: number): SceneInfo {
  const list = INFO[hint] ?? INFO.other;
  return list[wrap(shot, list.length)];
}

/* ------------------------------------------------------------------ */
/* toolkit                                                             */
/* ------------------------------------------------------------------ */

type Ctx = CanvasRenderingContext2D;
type V2 = [number, number];
type V3 = [number, number, number];
type Proj = (p: V3) => V2;
type Fill = string | CanvasGradient | CanvasPattern;

/** the design board */
const DW = 900;
const DH = 1200;
const TAU = Math.PI * 2;

function wrap(i: number, n: number): number {
  const k = Math.floor(Number.isFinite(i) ? i : 0);
  return ((k % n) + n) % n;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** small deterministic random source, so every repaint and every photo is the same picture */
function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexRgb(hex: string): V3 {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgba(hex: string, a: number): string {
  const c = hexRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

function mixHex(a: string, b: string, t: number): string {
  const p = hexRgb(a);
  const q = hexRgb(b);
  return `rgb(${Math.round(mix(p[0], q[0], t))},${Math.round(mix(p[1], q[1], t))},${Math.round(mix(p[2], q[2], t))})`;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** linear gradient; stops are given as offset, colour, offset, colour ... */
function lin(g: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: (number | string)[]): CanvasGradient {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i + 1 < stops.length; i += 2) gr.addColorStop(clamp(stops[i] as number, 0, 1), stops[i + 1] as string);
  return gr;
}

function rad(g: Ctx, x: number, y: number, r: number, ...stops: (number | string)[]): CanvasGradient {
  const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(0.01, r));
  for (let i = 0; i + 1 < stops.length; i += 2) gr.addColorStop(clamp(stops[i] as number, 0, 1), stops[i + 1] as string);
  return gr;
}

/**
 * A polygon with softened corners. Points are [x, y] or [x, y, radius]; the corner is cut
 * back by at most half of each neighbouring edge, so dense runs of points stay smooth.
 */
function smooth(pts: number[][], r = 0, closed = true): Path2D {
  const p = new Path2D();
  const n = pts.length;
  if (n < 2) return p;
  for (let i = 0; i < n; i++) {
    const c = pts[i];
    const rr = c.length > 2 ? c[2] : r;
    const end = !closed && (i === 0 || i === n - 1);
    if (rr <= 0.01 || end) {
      if (i === 0) p.moveTo(c[0], c[1]);
      else p.lineTo(c[0], c[1]);
      continue;
    }
    const a = pts[(i + n - 1) % n];
    const b = pts[(i + 1) % n];
    const da = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1;
    const db = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
    const ta = Math.min(rr, da / 2) / da;
    const tb = Math.min(rr, db / 2) / db;
    const ax = c[0] + (a[0] - c[0]) * ta;
    const ay = c[1] + (a[1] - c[1]) * ta;
    if (i === 0) p.moveTo(ax, ay);
    else p.lineTo(ax, ay);
    p.quadraticCurveTo(c[0], c[1], c[0] + (b[0] - c[0]) * tb, c[1] + (b[1] - c[1]) * tb);
  }
  if (closed) p.closePath();
  return p;
}

function fillPts(g: Ctx, pts: number[][], fill: Fill, r = 0): void {
  g.fillStyle = fill;
  g.fill(smooth(pts, r, true));
}

function strokePts(g: Ctx, pts: number[][], stroke: Fill, lw: number, r = 0, closed = false): void {
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(smooth(pts, r, closed));
}

function ell(g: Ctx, x: number, y: number, rx: number, ry: number, fill: Fill, rot = 0): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  g.fill();
}

function rrect(g: Ctx, x: number, y: number, w: number, h: number, r: number, fill: Fill): void {
  fillPts(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, r);
}

/** a soft round light; `c` is "r,g,b". Squash it with sy for pools on the ground. */
function glow(g: Ctx, x: number, y: number, r: number, c: string, a: number, sy = 1): void {
  if (a <= 0.003) return;
  g.save();
  g.translate(x, y);
  g.scale(1, sy);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gr.addColorStop(0, `rgba(${c},${a})`);
  gr.addColorStop(0.22, `rgba(${c},${a * 0.62})`);
  gr.addColorStop(0.5, `rgba(${c},${a * 0.24})`);
  gr.addColorStop(0.78, `rgba(${c},${a * 0.06})`);
  gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.restore();
}

/* --- where a scene is being painted ------------------------------------------------------- */

interface Stage {
  g: Ctx;
  flash: boolean;
  /** pixel size of the layer and the scale from the design board to it */
  pw: number;
  ph: number;
  sx: number;
  sy: number;
}

/** a transparent sheet the same size as the layer, drawn on in design units */
function sheet(st: Stage): Ctx {
  const g = makeCanvas(st.pw, st.ph).getContext('2d') as Ctx;
  g.setTransform(st.sx, 0, 0, st.sy, 0, 0);
  return g;
}

function blit(dst: Ctx, src: Ctx, op: GlobalCompositeOperation = 'source-over', alpha = 1): void {
  dst.save();
  dst.setTransform(1, 0, 0, 1, 0, 0);
  dst.globalCompositeOperation = op;
  dst.globalAlpha = alpha;
  dst.drawImage(src.canvas, 0, 0);
  dst.restore();
}

interface Pool {
  x: number;
  y: number;
  r: number;
  /** "r,g,b" */
  c: string;
  a: number;
  sy?: number;
}

/**
 * Night lighting. Things are painted in their daylight colours on a sheet, then multiplied by
 * a light map: a dim ambient colour plus pools of light. Only painted pixels are touched.
 */
function lightSheet(st: Stage, objects: Ctx | Ctx[], ambient: Fill, pools: Pool[]): void {
  const list = Array.isArray(objects) ? objects : [objects];
  const L = sheet(st);
  L.fillStyle = ambient;
  L.fillRect(0, 0, DW, DH);
  L.globalCompositeOperation = 'lighter';
  for (const p of pools) glow(L, p.x, p.y, p.r, p.c, p.a, p.sy ?? 1);
  L.globalCompositeOperation = 'source-over';
  const T = list.length > 1 ? sheet(st) : L;
  for (const o of list) {
    if (T !== L) blit(T, L, 'copy');
    blit(T, o, 'destination-in');
    blit(o, T, 'multiply');
  }
}

let grainTile: HTMLCanvasElement | null = null;

function grain(st: Stage, strength: number): void {
  if (!grainTile) {
    const n = 192;
    grainTile = makeCanvas(n, n);
    const x = grainTile.getContext('2d') as Ctx;
    const id = x.createImageData(n, n);
    const r = rng(77);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = r() * 2 - 1;
      const c = v > 0 ? 255 : 0;
      id.data[i] = c;
      id.data[i + 1] = c;
      id.data[i + 2] = c;
      id.data[i + 3] = Math.round(v * v * 70);
    }
    x.putImageData(id, 0, 0);
  }
  const g = st.g;
  const pat = g.createPattern(grainTile, 'repeat');
  if (!pat) return;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = strength;
  g.fillStyle = pat;
  g.fillRect(0, 0, st.pw, st.ph);
  g.restore();
}

function vignette(g: Ctx, color: string, a: number, inner = 0.42): void {
  const gr = g.createRadialGradient(DW / 2, DH * 0.52, DH * inner, DW / 2, DH * 0.52, DH * 0.86);
  gr.addColorStop(0, rgba(color, 0));
  gr.addColorStop(0.55, rgba(color, a * 0.45));
  gr.addColorStop(1, rgba(color, a));
  g.fillStyle = gr;
  g.fillRect(0, 0, DW, DH);
}

/* --- a pine, as a silhouette -------------------------------------------------------------- */

function pinePath(x: number, base: number, h: number, w: number, r: () => number, trunk = 0.1): Path2D {
  const top = base - h;
  const tiers = Math.round(clamp(h / 46, 6, 26));
  const R: V2[] = [];
  const L: V2[] = [];
  const crown = h * (1 - trunk);
  for (let i = 1; i <= tiers; i++) {
    const f = i / tiers;
    const y = top + crown * f;
    const half = w * 0.5 * (0.1 + 0.9 * Math.pow(f, 0.82));
    const droop = (crown / tiers) * (0.3 + 0.35 * r());
    const wr = half * (0.72 + 0.5 * r());
    const wl = half * (0.72 + 0.5 * r());
    R.push([x + wr, y + droop], [x + wr * (0.34 + 0.16 * r()), y + droop * 0.25]);
    L.push([x - wl, y + droop], [x - wl * (0.34 + 0.16 * r()), y + droop * 0.25]);
  }
  const p = new Path2D();
  p.moveTo(x, top);
  for (const q of R) p.lineTo(q[0], q[1]);
  p.lineTo(x + w * 0.035, top + crown);
  p.lineTo(x + w * 0.04, base);
  p.lineTo(x - w * 0.04, base);
  p.lineTo(x - w * 0.035, top + crown);
  for (let i = L.length - 1; i >= 0; i--) p.lineTo(L[i][0], L[i][1]);
  p.closePath();
  return p;
}

function pine(g: Ctx, x: number, base: number, h: number, w: number, fill: Fill, r: () => number, trunk = 0.1): void {
  g.fillStyle = fill;
  g.fill(pinePath(x, base, h, w, r, trunk));
}

/* --- a pinhole camera: X forward, Y up, Z to the right, metres --------------------------- */

function makeCam(eye: V3, at: V3, focal: number, cx: number, cy: number): Proj {
  let fx = at[0] - eye[0];
  let fy = at[1] - eye[1];
  let fz = at[2] - eye[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;
  // right = forward x up, up = right x forward
  let rx = -fz;
  let rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  rz /= rl;
  const ux = -rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy;
  return (p: V3): V2 => {
    const dx = p[0] - eye[0];
    const dy = p[1] - eye[1];
    const dz = p[2] - eye[2];
    const depth = Math.max(0.25, dx * fx + dy * fy + dz * fz);
    return [cx + (focal * (dx * rx + dz * rz)) / depth, cy - (focal * (dx * ux + dy * uy + dz * uz)) / depth];
  };
}

/* --- rain ----------------------------------------------------------------------------------- */

interface Drop {
  x: number;
  ph: number;
  z: number;
}

function makeDrops(n: number, seed: number): Drop[] {
  const r = rng(seed);
  const out: Drop[] = [];
  for (let i = 0; i < n; i++) out.push({ x: r(), ph: r(), z: Math.pow(r(), 1.5) });
  return out;
}

/**
 * Falling streaks. `lit(x, y)` says how much light a drop is in (0..1): drops in a headlight
 * beam are bright and warm, the rest are barely there. With the flash they freeze into dashes.
 * `beam` is a second, denser fall confined to x0..x1, of which only the lit drops are drawn.
 */
function drawRain(g: Ctx, drops: Drop[], t: number, flash: boolean, slant: number, lit: (x: number, y: number) => number, beam?: { drops: Drop[]; x0: number; x1: number }): void {
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const span = DH + 160;
  const fall = (list: Drop[], x0: number, x1: number, onlyLit: boolean, time: number): void => {
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const speed = 0.75 + 0.95 * d.z; // board heights per second
      const len = flash ? 9 + 22 * d.z : 28 + 62 * d.z;
      const y = ((d.ph + (time / 1000) * speed) % 1) * span - 120;
      const x = x0 + d.x * (x1 - x0) + slant * y;
      const l = lit(x, y);
      let b: number;
      if (flash) b = l > 0.5 ? 3 : l > 0.2 ? 2 : d.z > 0.5 ? 1 : 0;
      else b = l > 0.6 ? 3 : l > 0.25 ? 2 : d.z > 0.45 ? 1 : 0;
      if (onlyLit && b < 2) continue;
      paths[b].moveTo(x, y);
      paths[b].lineTo(x + slant * len, y + len);
    }
  };
  fall(drops, -130, DW + 130, false, t);
  if (beam && !flash) fall(beam.drops, beam.x0, beam.x1, true, t * 1.13 + 300);
  g.save();
  if (flash) {
    // the nearest drops, out of focus, as soft discs
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (d.z < 0.8) continue;
      glow(g, ((d.x * 3.17 + 0.11) % 1) * DW, ((d.ph * 7.31 + 0.37) % 1) * DH, 7 + 14 * (d.z - 0.8) * 5, '255,252,244', 0.34);
    }
  }
  g.lineCap = flash ? 'round' : 'butt';
  const styles: [string, number][] = flash
    ? [['rgba(214,228,232,0.20)', 1.8], ['rgba(226,236,238,0.34)', 2.4], ['rgba(255,250,236,0.6)', 2.8], ['rgba(255,252,244,0.9)', 3.4]]
    : [['rgba(176,204,216,0.10)', 1.5], ['rgba(186,210,220,0.19)', 2.1], ['rgba(255,236,196,0.34)', 2.2], ['rgba(255,242,212,0.6)', 2.5]];
  for (let b = 0; b < 4; b++) {
    g.strokeStyle = styles[b][0];
    g.lineWidth = styles[b][1];
    g.stroke(paths[b]);
  }
  g.restore();
}

/** rings where drops land on wet ground; `spots` are [x, y, size, phase] */
function drawSplashes(g: Ctx, spots: number[][], t: number, c: string): void {
  g.save();
  g.lineWidth = 1.6;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const p = (t / (760 + 37 * (i % 7)) + s[3]) % 1;
    const a = (1 - p) * (1 - p) * 0.5;
    g.strokeStyle = `rgba(${c},${a})`;
    g.beginPath();
    g.ellipse(s[0], s[1], s[2] * (0.25 + p), s[2] * (0.25 + p) * 0.3, 0, 0, TAU);
    g.stroke();
  }
  g.restore();
}

/**
 * Wet ground: lays a sheet (a mirror image, painted by the caller) over the layer, dragged
 * down towards the lens the way wet tarmac smears whatever stands on it.
 */
function wetSmear(st: Stage, mirror: Ctx, top: number, alpha: number, reach: number): void {
  const g = st.g;
  const steps = [0, 0.1, 0.24, 0.42, 0.66, 1];
  const weight = [1, 0.72, 0.5, 0.34, 0.22, 0.12];
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath();
  g.rect(0, top * st.sy, st.pw, st.ph);
  g.clip();
  for (let i = 0; i < steps.length; i++) {
    g.globalAlpha = alpha * weight[i];
    g.drawImage(mirror.canvas, 0, steps[i] * reach * st.sy);
  }
  g.restore();
}

/** fades a sheet out between two heights (opaque above y0, gone below y1) */
function fadeDown(sh: Ctx, y0: number, y1: number): void {
  sh.save();
  sh.globalCompositeOperation = 'destination-in';
  sh.fillStyle = lin(sh, 0, y0, 0, y1, 0, 'rgba(0,0,0,1)', 1, 'rgba(0,0,0,0)');
  sh.fillRect(-50, -50, DW + 100, DH + 100);
  sh.restore();
}

/* ------------------------------------------------------------------ */
/* the car: a small 3-D model of a green wagon, drawn flat             */
/* ------------------------------------------------------------------ */

const HW = 0.92; // half width
const WR = 0.355; // wheel radius
const AXF = 1.42; // front axle
const AXR = -1.33; // rear axle

/** a point on the nose of the car: u runs across it (0 centre, +-1.3 is the corner, beyond that it carries on down the side), y is height */
function nose(u: number, y: number): V3 {
  const up = Math.max(0, (y - 0.52) / 0.48);
  const dn = Math.max(0, (0.42 - y) / 0.2);
  const bulge = -0.11 * up * up - 0.08 * dn * dn;
  const a = Math.abs(u);
  const s = u < 0 ? -1 : 1;
  if (a <= 0.58) return [2.41 + bulge, y, u];
  if (a >= 1.3) return [2.05 - (a - 1.3), y, s * HW];
  const phi = (Math.min(1, (a - 0.58) / 0.72) * Math.PI) / 2;
  return [2.05 + (0.36 + bulge) * Math.cos(phi), y, s * (0.58 + 0.34 * Math.sin(phi))];
}

function ring(cx: number, cy: number, z: number, r: number, a0 = 0, a1 = TAU, n = 30): number[][] {
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]);
  }
  return out;
}

function noseRun(y: number, u0: number, u1: number, n = 26): number[][] {
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) out.push(nose(u0 + ((u1 - u0) * i) / n, y));
  return out;
}

/** the unlit car, in daylight colours (the scene adds the night) */
function drawCar(g: Ctx, pr: Proj, k: number, damage = true): void {
  const P = (x: number, y: number, z: number): V2 => pr([x, y, z]);
  const S = (pts: number[][], r = 0, closed = true): Path2D =>
    smooth(
      pts.map((p) => {
        const q = pr([p[0], p[1], p[2]]);
        return p.length > 3 ? [q[0], q[1], p[3] * k] : [q[0], q[1]];
      }),
      r * k,
      closed,
    );
  const atZ = (pts: number[][], z: number): number[][] => pts.map((p) => (p.length > 2 ? [p[0], p[1], z, p[2]] : [p[0], p[1], z]));
  const zg = (y: number): number => 0.9 - clamp((y - 1.07) / 0.53, 0, 1) * 0.27;
  const glassZ = (pts: number[][]): number[][] => pts.map((p) => (p.length > 2 ? [p[0], p[1], zg(p[1]), p[2]] : [p[0], p[1], zg(p[1])]));
  const N = (pts: number[][]): number[][] =>
    pts.map((p) => {
      const q = nose(p[0], p[1]);
      return p.length > 2 ? [q[0], q[1], q[2], p[2]] : [q[0], q[1], q[2]];
    });
  const fill = (p: Path2D, f: Fill): void => {
    g.fillStyle = f;
    g.fill(p);
  };
  const stroke = (p: Path2D, s: Fill, w: number): void => {
    g.strokeStyle = s;
    g.lineWidth = Math.max(0.6, w * k);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke(p);
  };
  const sy = (y: number): number => P(0.4, y, HW)[1];

  const TIRE = '#0b0e0d';
  const CLAD = '#161c1a';

  /* far wheels, seen under the car */
  for (const ax of [AXF, AXR]) for (let i = 0; i <= 4; i++) fill(S(ring(ax, WR, -0.66 - 0.06 * i, WR)), '#060908');

  /* near wheels */
  for (const ax of [AXF, AXR]) {
    fill(S(ring(ax, WR + 0.01, HW - 0.03, 0.45)), '#050706');
    for (let i = 0; i <= 5; i++) fill(S(ring(ax, WR, 0.67 + 0.046 * i, WR)), TIRE);
    fill(S(ring(ax, WR, 0.9, WR)), '#141918');
    stroke(S(ring(ax, WR, 0.9, WR * 0.9)), 'rgba(255,255,255,0.05)', 0.02);
    fill(S(ring(ax, WR, 0.905, 0.25)), '#232a28');
    fill(S(ring(ax, WR, 0.906, 0.19)), '#4b5452');
    fill(S(ring(ax, WR, 0.906, 0.1)), '#2a3230');
    for (let s = 0; s < 5; s++) {
      const a = -Math.PI / 2 + (s * TAU) / 5 + 0.3;
      const q = (rr: number, da: number): number[] => [ax + rr * Math.cos(a + da), WR + rr * Math.sin(a + da), 0.907];
      fill(S([q(0.04, -0.9), q(0.235, -0.15), q(0.235, 0.15), q(0.04, 0.9)]), '#8d9895');
    }
    stroke(S(ring(ax, WR, 0.907, 0.243)), '#a7b1ae', 0.024);
    fill(S(ring(ax, WR, 0.91, 0.06)), '#c3cbc8');
    fill(S(ring(ax, WR, 0.912, 0.025)), '#59625f');
    for (let s = 0; s < 5; s++) fill(S(ring(ax + 0.043 * Math.cos(s * 1.2566 + 0.9), WR + 0.043 * Math.sin(s * 1.2566 + 0.9), 0.913, 0.008, 0, TAU, 8)), '#3f4745');
  }

  /* body side */
  const sideGrad = lin(g, 0, sy(1.1), 0, sy(0.25), 0, '#40896a', 0.16, '#307057', 0.62, '#296249', 1, '#1e4b3a');
  const sideOutline: number[][] = [
    [2.06, 0.955, 0.03],
    [2.06, 0.27, 0.04],
    [AXF + 0.445, 0.27],
    ...ring(AXF, WR, 0, 0.445, 0, Math.PI, 18).map((p) => [p[0], p[1]]),
    [AXF - 0.445, 0.25, 0.03],
    [AXR + 0.445, 0.25, 0.03],
    ...ring(AXR, WR, 0, 0.445, 0, Math.PI, 18).map((p) => [p[0], p[1]]),
    [AXR - 0.445, 0.3],
    [-2.31, 0.3, 0.08],
    [-2.4, 0.58, 0.06],
    [-2.37, 0.97, 0.1],
    [-2.3, 1.09, 0.05],
    [-1.2, 1.115],
    [0, 1.1],
    [1.28, 1.065],
    [1.7, 1.02],
  ];
  fill(S(atZ(sideOutline, HW)), sideGrad);

  /* black cladding low on the side, and round the arches */
  const flare = (ax: number): void => {
    const outer = ring(ax, WR, HW + 0.004, 0.512, -0.1, Math.PI + 0.1, 20);
    const inner = ring(ax, WR, HW + 0.004, 0.445, Math.PI, 0, 20);
    fill(S([...outer, [ax - 0.445, 0.25, HW + 0.004], ...inner, [ax + 0.445, 0.25, HW + 0.004]]), CLAD);
  };
  fill(S(atZ([[AXF - 0.44, 0.43], [AXF - 0.44, 0.25], [AXR + 0.44, 0.25], [AXR + 0.44, 0.43]], HW + 0.004)), CLAD);
  fill(S(atZ([[2.06, 0.44], [2.06, 0.27, 0.04], [AXF + 0.44, 0.27], [AXF + 0.44, 0.44]], HW + 0.004)), CLAD);
  fill(S(atZ([[AXR - 0.44, 0.46], [AXR - 0.44, 0.3], [-2.31, 0.3, 0.08], [-2.39, 0.48]], HW + 0.004)), CLAD);
  flare(AXF);
  flare(AXR);
  stroke(S(atZ([[AXF - 0.5, 0.435], [AXR + 0.5, 0.435]], HW + 0.005), 0, false), 'rgba(255,255,255,0.10)', 0.012);

  /* greenhouse: pillars and roof edge in body colour, then the glass */
  const house: number[][] = [[1.3, 1.065], [0.42, 1.6, 0.12], [-0.4, 1.645], [-1.8, 1.585, 0.16], [-2.3, 1.09], [-1.2, 1.115], [0, 1.1]];
  fill(S(glassZ(house)), lin(g, 0, sy(1.64), 0, sy(1.08), 0, '#3b8062', 1, '#2a644c'));
  fill(S(glassZ([[1.16, 1.1], [0.43, 1.557, 0.06], [-1.74, 1.54, 0.1], [-2.14, 1.125, 0.04]])), '#0a0f0e');
  const glass = lin(g, 0, sy(1.56), 0, sy(1.1), 0, '#1d3138', 0.55, '#11201f', 1, '#0c1716');
  const panes: number[][][] = [
    [[1.1, 1.115], [0.44, 1.535, 0.05], [0.1, 1.545], [0.1, 1.115]],
    [[0.0, 1.115], [0.0, 1.545], [-0.95, 1.545], [-1.02, 1.125]],
    [[-1.11, 1.125], [-1.04, 1.54], [-1.7, 1.52, 0.08], [-2.08, 1.135, 0.03]],
  ];
  for (const pn of panes) fill(S(glassZ(pn)), glass);
  // a pale reflection across the glass
  g.save();
  g.clip(S(glassZ([[1.1, 1.115], [0.44, 1.535], [-1.7, 1.52], [-2.08, 1.135]])));
  fill(S(glassZ([[0.62, 1.1], [0.2, 1.56], [-0.05, 1.56], [0.37, 1.1]])), 'rgba(170,205,215,0.10)');
  fill(S(glassZ([[-0.6, 1.1], [-1.0, 1.56], [-1.12, 1.56], [-0.72, 1.1]])), 'rgba(170,205,215,0.07)');
  g.restore();

  /* tail lamp, wrapped round the back corner */
  fill(S(atZ([[-2.385, 0.97, 0.03], [-2.04, 1.06, 0.03], [-2.0, 0.93, 0.03], [-2.4, 0.84, 0.03]], HW + 0.004)), '#7d2a1b');
  fill(S(atZ([[-2.37, 0.93], [-2.12, 0.99], [-2.1, 0.93], [-2.38, 0.87]], HW + 0.006)), '#a8402a');

  /* seams, handles, a crease of light along the shoulder */
  const seam = 'rgba(8,20,15,0.55)';
  stroke(S(atZ([[1.0, 1.07], [0.975, 0.62], [0.93, 0.44]], HW + 0.004), 0.1, false), seam, 0.012);
  stroke(S(atZ([[0.05, 1.1], [0.05, 0.44]], HW + 0.004), 0, false), seam, 0.012);
  stroke(S(atZ([[-0.985, 1.11], [-0.985, 0.92], [-0.87, 0.72], [-0.84, 0.5]], HW + 0.004), 0.12, false), seam, 0.012);
  stroke(S(atZ([[1.95, 0.89], [0.5, 0.96], [-2.3, 0.99]], HW + 0.004), 0.3, false), 'rgba(150,215,180,0.20)', 0.014);
  stroke(S(atZ([[0.94, 0.6], [-0.86, 0.6]], HW + 0.004), 0, false), 'rgba(6,18,13,0.28)', 0.02);
  for (const hx of [0.3, -0.72]) fill(S(atZ([[hx, 1.035], [hx, 0.995], [hx - 0.2, 0.995], [hx - 0.2, 1.035]], HW + 0.006), 0.015), 'rgba(10,24,18,0.75)');

  /* the nose */
  const xa = pr(nose(-1.3, 0.6))[0];
  const xb = pr(nose(1.3, 0.6))[0];
  fill(S([...noseRun(0.955, -1.3, 1.3), ...noseRun(0.245, 1.3, -1.3)]), lin(g, xa, 0, xb, 0, 0, '#2a644c', 0.5, '#387d5f', 0.86, '#357859', 1, '#2d6b52'));
  // under the bumper line the paint turns away from the light
  fill(S([...noseRun(0.62, -1.3, 1.3), ...noseRun(0.245, 1.3, -1.3)]), 'rgba(8,24,17,0.22)');
  fill(S([...noseRun(0.44, -1.3, 1.3), ...noseRun(0.245, 1.3, -1.3)]), CLAD);
  fill(S(N([[-0.56, 0.52, 0.03], [0.56, 0.52, 0.03], [0.5, 0.31, 0.03], [-0.5, 0.31, 0.03]])), '#0a0e0d');
  fill(S(N([[-0.46, 0.33, 0.02], [0.46, 0.33, 0.02], [0.4, 0.25, 0.02], [-0.4, 0.25, 0.02]])), '#6d7775');
  for (const s of [-1, 1]) {
    fill(S(N([[s * 0.72, 0.53, 0.03], [s * 1.04, 0.53, 0.03], [s * 1.04, 0.36, 0.03], [s * 0.72, 0.36, 0.03]])), '#0b0f0e');
    if (!(damage && s > 0)) fill(S(N([[s * 0.82, 0.49, 0.03], [s * 0.96, 0.49, 0.03], [s * 0.96, 0.41, 0.03], [s * 0.82, 0.41, 0.03]])), '#9ba7a4');
  }
  // grille
  fill(S(N([[-0.46, 0.925, 0.03], [0.46, 0.925, 0.03], [0.42, 0.75, 0.04], [0.31, 0.635, 0.04], [-0.31, 0.635, 0.04], [-0.42, 0.75, 0.04]])), '#090d0c');
  for (const gy of [0.69, 0.75, 0.87]) stroke(S(N([[-0.38, gy], [0.38, gy]]), 0, false), 'rgba(120,135,130,0.35)', 0.012);
  fill(S(N([[-0.44, 0.835], [0.44, 0.835], [0.42, 0.79], [-0.42, 0.79]])), '#aab4b1');
  fill(S(N([[-0.1, 0.86, 0.04], [0.1, 0.86, 0.04], [0.1, 0.765, 0.04], [-0.1, 0.765, 0.04]])), '#1b2f4a');
  stroke(S(N([[-0.1, 0.86, 0.04], [0.1, 0.86, 0.04], [0.1, 0.765, 0.04], [-0.1, 0.765, 0.04]]), 0, true), '#c9d1ce', 0.012);
  // headlamps (dark, unlit glass; the scene lights the one that still works)
  for (const s of [-1, 1]) {
    fill(S(N([[s * 0.5, 0.925, 0.02], [s * 0.95, 0.945, 0.03], [s * 1.27, 0.93, 0.05], [s * 1.29, 0.8, 0.05], [s * 1.02, 0.745, 0.04], [s * 0.6, 0.77, 0.03]])), '#0d1413');
    if (!(damage && s > 0)) {
      fill(S(N([[s * 0.56, 0.905, 0.02], [s * 0.94, 0.925, 0.03], [s * 1.22, 0.91, 0.04], [s * 1.24, 0.815, 0.04], [s * 1.0, 0.77, 0.03], [s * 0.64, 0.79, 0.03]])), '#7f9794');
      fill(S(N([[s * 0.66, 0.89, 0.03], [s * 0.9, 0.9, 0.03], [s * 0.9, 0.8, 0.03], [s * 0.7, 0.805, 0.03]])), '#c7d6d2');
      fill(S(N([[s * 1.02, 0.9, 0.02], [s * 1.2, 0.895, 0.03], [s * 1.21, 0.83, 0.03], [s * 1.03, 0.8, 0.02]])), '#a9792f');
    }
  }
  // number plate
  {
    const a = pr(nose(0.155, 0.61));
    const b = pr(nose(-0.155, 0.61));
    const c = pr(nose(0.155, 0.455));
    g.save();
    g.transform((b[0] - a[0]) / 300, (b[1] - a[1]) / 300, (c[0] - a[0]) / 150, (c[1] - a[1]) / 150, a[0], a[1]);
    rrect(g, 0, 0, 300, 150, 14, '#e9ece6');
    rrect(g, 0, 0, 300, 30, 10, '#2c4f7c');
    g.fillStyle = '#16263a';
    g.font = 'bold 92px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('HPN 417', 150, 94, 276);
    g.restore();
  }

  /* bonnet, seen at a shallow angle */
  const hood: number[][] = [
    ...noseRun(0.955, 1.3, -1.3),
    [1.7, 1.02, -0.9],
    [1.28, 1.065, -0.88],
    [1.2, 1.078, -0.8],
    [1.2, 1.078, 0.8],
    [1.28, 1.065, 0.88],
    [1.7, 1.02, 0.9],
  ];
  const hA = P(2.3, 0.96, 0);
  const hB = P(1.2, 1.08, 0);
  fill(S(hood), lin(g, hA[0], hA[1], hB[0], hB[1], 0, '#3c8566', 0.5, '#4a977a', 1, '#34775b'));
  stroke(S([...noseRun(0.955, 1.3, -1.3)], 0, false), 'rgba(190,235,210,0.30)', 0.012);

  /* windscreen and the pillar on our side */
  const wsA = P(1.24, 1.07, 0);
  const wsB = P(0.44, 1.6, 0);
  fill(S([[1.24, 1.07, 0.8], [0.44, 1.6, 0.6], [0.44, 1.6, -0.6], [1.24, 1.07, -0.8]], 0.03), lin(g, wsA[0], wsA[1], wsB[0], wsB[1], 0, '#0e1a1a', 0.6, '#16282c', 1, '#22393f'));
  g.save();
  g.clip(S([[1.24, 1.07, 0.8], [0.44, 1.6, 0.6], [0.44, 1.6, -0.6], [1.24, 1.07, -0.8]], 0.03));
  fill(S([[1.24, 1.07, 0.2], [0.44, 1.6, 0.05], [0.44, 1.6, -0.25], [1.24, 1.07, -0.2]]), 'rgba(170,205,215,0.08)');
  g.restore();
  fill(S([[1.3, 1.065, 0.89], [0.42, 1.6, 0.63], [0.3, 1.625, 0.62], [0.44, 1.6, 0.58], [1.24, 1.07, 0.78]]), '#3d8465');
  fill(S([[0.44, 1.6, 0.6], [0.44, 1.6, -0.6], [0.34, 1.635, -0.6], [0.34, 1.635, 0.6]]), '#32755a');
  // wiper
  stroke(S([[1.22, 1.085, 0.55], [1.2, 1.1, -0.2]], 0, false), 'rgba(5,8,8,0.9)', 0.018);

  /* roof rail */
  stroke(S([[0.3, 1.63, 0.61], [0.2, 1.69, 0.6], [-1.58, 1.665, 0.6], [-1.72, 1.6, 0.61]], 0.05, false), '#0a0e0d', 0.032);
  stroke(S([[0.16, 1.7, 0.6], [-1.55, 1.675, 0.6]], 0, false), 'rgba(190,205,200,0.35)', 0.008);

  /* door mirror */
  fill(S([[1.03, 1.1, 0.9], [1.0, 1.13, 0.99], [1.0, 1.1, 1.0]]), '#0b0f0e');
  fill(S([[1.02, 1.135, 0.97, 0.03], [1.0, 1.245, 1.0, 0.05], [1.03, 1.25, 1.15, 0.05], [1.05, 1.13, 1.16, 0.05]]), '#34775b');
  fill(S([[1.02, 1.135, 0.97, 0.03], [1.01, 1.17, 0.98], [1.045, 1.165, 1.158], [1.05, 1.13, 1.16, 0.05]]), '#101615');

  if (damage) carDamage(g, pr, k);
}


/** where the lamps are on the board, for a given view */
function carLamps(pr: Proj): { head: V2; hazFront: V2; hazMirror: V2; hazRear: V2; corner: V2 } {
  return {
    head: pr(nose(-0.82, 0.855)),
    hazFront: pr(nose(-1.12, 0.855)),
    hazMirror: pr([1.045, 1.15, 1.16]),
    hazRear: pr([-2.25, 0.93, HW + 0.01]),
    corner: pr(nose(1.0, 0.8)),
  };
}

/** the working headlamp, drawn bright (after the night has been laid over the car) */
function carHeadlampOn(g: Ctx, pr: Proj, k: number): void {
  const N = (pts: number[][]): number[][] => pts.map((p) => nose(p[0], p[1]));
  const S = (pts: number[][], r = 0): Path2D => smooth(pts.map((p) => pr([p[0], p[1], p[2]])), r * k, true);
  g.fillStyle = '#ffe9b4';
  g.fill(S(N([[-0.56, 0.905], [-0.94, 0.925], [-1.22, 0.91], [-1.24, 0.815], [-1.0, 0.77], [-0.64, 0.79]]), 0.03));
  g.fillStyle = '#fffdf2';
  g.fill(S(N([[-0.66, 0.89], [-0.9, 0.9], [-0.9, 0.8], [-0.7, 0.805]]), 0.03));
}

/** the amber lamps that blink with the hazards */
function carHazardsOn(g: Ctx, pr: Proj, k: number, level: number): void {
  if (level <= 0.01) return;
  const S = (pts: number[][], r = 0): Path2D => smooth(pts.map((p) => pr([p[0], p[1], p[2]])), r * k, true);
  const N = (pts: number[][]): number[][] => pts.map((p) => nose(p[0], p[1]));
  g.save();
  g.globalAlpha = level;
  g.fillStyle = '#ffc24f';
  g.fill(S(N([[-1.02, 0.9], [-1.2, 0.895], [-1.21, 0.83], [-1.03, 0.8]]), 0.02));
  g.fill(S([[1.02, 1.135, 0.97], [1.012, 1.165, 0.98], [1.045, 1.163, 1.158], [1.05, 1.13, 1.16]], 0.01));
  g.fill(S([[-2.37, 0.93, HW + 0.008], [-2.12, 0.99, HW + 0.008], [-2.1, 0.93, HW + 0.008], [-2.38, 0.87, HW + 0.008]], 0.01));
  g.restore();
}

/** the front right corner after the deer: broken lamp, buckled wing, bumper pushed in */
function carDamage(g: Ctx, pr: Proj, k: number): void {
  const S = (pts: number[][], r = 0, closed = true): Path2D =>
    smooth(
      pts.map((p) => {
        const q = pr([p[0], p[1], p[2]]);
        return p.length > 3 ? [q[0], q[1], p[3] * k] : [q[0], q[1]];
      }),
      r * k,
      closed,
    );
  /** points given as (u, height) on the skin of the car, wrapped round the corner */
  const N = (pts: number[][]): number[][] =>
    pts.map((p) => {
      const q = nose(p[0], p[1]);
      return [q[0], q[1], q[2] + (p[0] >= 1.3 ? 0.008 : 0)];
    });
  const fill = (p: Path2D, f: Fill): void => {
    g.fillStyle = f;
    g.fill(p);
  };
  const stroke = (p: Path2D, s: Fill, w: number): void => {
    g.strokeStyle = s;
    g.lineWidth = Math.max(0.6, w * k);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke(p);
  };
  const RIDGE = 'rgba(214,250,232,0.72)';
  const yOf = (y: number): number => pr(nose(1.0, y))[1];

  /* the wing above the wheel, buckled into three planes */
  fill(S(N([[1.3, 0.957], [1.64, 0.995], [1.57, 0.885], [1.31, 0.86]])), '#5aa886');
  fill(S(N([[1.64, 0.995], [1.97, 1.035], [1.88, 0.935], [1.57, 0.885]])), '#1d4937');
  fill(S(N([[1.31, 0.86], [1.57, 0.885], [1.53, 0.73], [1.32, 0.775]])), '#1b4434');
  fill(S(N([[1.57, 0.885], [1.88, 0.935], [1.7, 0.9], [1.6, 0.8], [1.53, 0.73]])), '#3d8667');
  stroke(S(N([[1.31, 0.86], [1.57, 0.885], [1.88, 0.935]]), 0, false), RIDGE, 0.007);
  stroke(S(N([[1.64, 0.995], [1.57, 0.885], [1.53, 0.73]]), 0, false), 'rgba(3,10,7,0.6)', 0.008);

  /* the bumper corner, caved in */
  fill(
    S(N([[0.66, 0.748], [1.0, 0.738], [1.32, 0.775], [1.53, 0.73], [1.57, 0.56], [1.3, 0.452], [0.84, 0.47], [0.7, 0.57]]), 0.012),
    lin(g, 0, yOf(0.76), 0, yOf(0.45), 0, '#0d251c', 0.45, '#1c4837', 1, '#2c6851'),
  );
  fill(S(N([[0.84, 0.722], [1.14, 0.7], [1.06, 0.6], [0.8, 0.62]])), 'rgba(120,205,165,0.26)');
  fill(S(N([[1.14, 0.7], [1.5, 0.715], [1.52, 0.6], [1.06, 0.6]])), 'rgba(3,12,8,0.5)');
  fill(S(N([[0.8, 0.62], [1.06, 0.6], [1.28, 0.5], [0.86, 0.5]])), 'rgba(150,226,188,0.4)');
  fill(S(N([[1.06, 0.6], [1.52, 0.6], [1.55, 0.565], [1.28, 0.5]])), 'rgba(120,205,165,0.10)');
  stroke(S(N([[0.8, 0.62], [1.06, 0.6], [1.52, 0.6]]), 0, false), RIDGE, 0.007);
  stroke(S(N([[1.14, 0.7], [1.06, 0.6], [1.28, 0.5]]), 0, false), 'rgba(214,250,232,0.4)', 0.006);
  // scrapes, down to the primer
  for (const [u0, y0, u1, y1] of [[0.92, 0.672, 1.22, 0.659], [1.02, 0.643, 1.4, 0.632], [1.14, 0.558, 1.42, 0.547]]) {
    stroke(S(N([[u0, y0], [u1, y1]]), 0, false), 'rgba(214,220,210,0.5)', 0.005);
  }
  // the seam between bumper and wing has sprung
  stroke(S(N([[1.3, 0.8], [1.37, 0.7], [1.33, 0.58], [1.41, 0.46]]), 0, false), '#030605', 0.016);
  stroke(S(N([[1.325, 0.8], [1.395, 0.7], [1.355, 0.58]]), 0, false), 'rgba(214,250,232,0.35)', 0.005);

  /* the lower trim, torn loose and hanging */
  fill(S(N([[0.9, 0.462], [1.5, 0.482], [1.52, 0.3], [1.3, 0.19], [0.98, 0.215]]), 0.012), '#222a27');
  fill(S(N([[0.9, 0.47], [1.53, 0.49], [1.535, 0.455], [0.91, 0.435]])), '#020403');
  stroke(S(N([[0.98, 0.215], [1.3, 0.19], [1.52, 0.3]]), 0, false), 'rgba(190,204,198,0.32)', 0.006);
  for (const [u0, y0, u1, y1] of [[1.0, 0.4, 1.34, 0.385], [1.08, 0.33, 1.42, 0.325], [1.04, 0.27, 1.22, 0.262]]) {
    stroke(S(N([[u0, y0], [u1, y1]]), 0, false), 'rgba(170,184,178,0.22)', 0.005);
  }
  fill(S(N([[0.77, 0.522], [1.0, 0.53], [0.99, 0.385], [0.79, 0.39]]), 0.02), '#020403');

  /* the headlamp: half the lens still there, cracked; the rest a hole */
  fill(S(N([[0.5, 0.927], [0.95, 0.947], [1.27, 0.933], [1.3, 0.79], [1.04, 0.735], [0.6, 0.768]]), 0.02), '#060a09');
  fill(S(N([[1.08, 0.75], [1.3, 0.795], [1.31, 0.715], [1.16, 0.695]])), '#030605');
  // reflector, seen through the hole
  const bowl = (r: number): number[][] => {
    const out: number[][] = [];
    for (let i = 0; i < 20; i++) out.push([1.06 + Math.cos((i / 20) * TAU) * r * 1.9, 0.848 + Math.sin((i / 20) * TAU) * r]);
    return N(out);
  };
  fill(S(bowl(0.074)), '#222a28');
  stroke(S(bowl(0.074)), '#7e8c88', 0.008);
  fill(S(bowl(0.05)), '#39433f');
  fill(S(bowl(0.02)), '#b9c5c1');
  // what is left of the lens
  const lens = N([[0.545, 0.906], [0.74, 0.918], [0.93, 0.927], [0.85, 0.868], [0.92, 0.812], [0.8, 0.776], [0.63, 0.79]]);
  fill(S(lens), lin(g, 0, yOf(0.93), 0, yOf(0.77), 0, '#587676', 0.5, '#324b4b', 1, '#223536'));
  g.save();
  g.clip(S(lens));
  fill(S(N([[0.6, 0.94], [0.7, 0.94], [0.62, 0.76], [0.52, 0.76]])), 'rgba(220,240,240,0.18)');
  g.restore();
  for (const [u1, y1] of [[0.6, 0.9], [0.56, 0.83], [0.68, 0.785], [0.74, 0.918], [0.7, 0.85]]) {
    stroke(S(N([[0.86, 0.866], [(0.86 + u1) / 2 + 0.01, (0.866 + y1) / 2 - 0.012], [u1, y1]]), 0, false), 'rgba(236,250,250,0.75)', 0.004);
  }
  stroke(S(N([[0.93, 0.927], [0.85, 0.868], [0.92, 0.812], [0.8, 0.776]]), 0, false), 'rgba(246,255,255,0.9)', 0.006);
  // loose teeth of glass round the hole
  const tooth = 'rgba(206,232,232,0.7)';
  fill(S(N([[1.0, 0.944], [1.16, 0.94], [1.06, 0.895]])), tooth);
  fill(S(N([[1.21, 0.936], [1.275, 0.93], [1.285, 0.86]])), tooth);
  fill(S(N([[1.02, 0.742], [1.14, 0.758], [1.07, 0.79]])), 'rgba(206,232,232,0.55)');

  /* the bonnet corner kinked up, with a dark gap under it */
  const h0 = nose(1.3, 0.955);
  const h1 = nose(0.74, 0.955);
  const tip: number[] = [h0[0] + 0.03, h0[1] + 0.07, h0[2] - 0.06];
  fill(S([[h1[0], h1[1], h1[2]], tip, [1.78, 1.05, 0.86], [1.6, 1.035, 0.58], [2.02, 0.992, 0.42]]), '#63b391');
  fill(S([[h1[0], h1[1], h1[2]], tip, [h0[0], h0[1] - 0.004, h0[2]], ...N([[1.1, 0.95], [0.88, 0.955]])]), '#020403');
  stroke(S([[h1[0], h1[1], h1[2]], tip, [1.78, 1.05, 0.86]], 0, false), 'rgba(226,255,240,0.8)', 0.007);
  stroke(S([tip, [1.6, 1.035, 0.58]], 0, false), 'rgba(3,10,7,0.45)', 0.007);
  stroke(S([[1.6, 1.035, 0.58], [2.02, 0.992, 0.42]], 0, false), 'rgba(3,10,7,0.3)', 0.006);

  /* a few stalks of roadside grass caught where the bumper split */
  const r = rng(12);
  for (let i = 0; i < 8; i++) {
    const seamSide = i > 5;
    const u = seamSide ? 1.34 + r() * 0.04 : 0.9 + r() * 0.1;
    const a = nose(u, seamSide ? 0.6 + r() * 0.06 : 0.452 + r() * 0.02);
    const len = 0.07 + r() * 0.1;
    const lean = (r() - 0.45) * 0.14;
    const out = 0.03 + r() * 0.04;
    const b: number[] = [a[0] + out * 0.8, a[1] - len * 0.35, a[2] + lean * 0.3 + out * 0.4];
    const c: number[] = [a[0] + out, a[1] - len, a[2] + lean + out * 0.6];
    stroke(S([[a[0], a[1], a[2]], b, c], 0.3, false), i % 3 === 0 ? '#b5a660' : i % 3 === 1 ? '#6f8a4c' : '#8c9f58', 0.006);
  }
}

/* ------------------------------------------------------------------ */
/* car scenes                                                          */
/* ------------------------------------------------------------------ */

const NIGHT_SKY = ['#070d13', '#0d1c26', '#18323e', '#2a4a52'];

function nightSky(g: Ctx, horizon: number, c: string[] = NIGHT_SKY): void {
  g.fillStyle = lin(g, 0, 0, 0, horizon, 0, c[0], 0.42, c[1], 0.78, c[2], 1, c[3]);
  g.fillRect(0, 0, DW, DH);
  // long low clouds
  const r = rng(3);
  for (let i = 0; i < 7; i++) {
    const y = 40 + r() * horizon * 0.62;
    const x = r() * DW;
    const w = 220 + r() * 380;
    ell(g, x, y, w, 10 + r() * 22, 'rgba(8,16,22,0.35)');
  }
}

/** a headlamp beam in wet air: a run of soft lights that widen and fade */
function softBeam(g: Ctx, x: number, y: number, ux: number, uy: number, len: number, r0: number, r1: number, c: string, a: number): void {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const d = len * Math.pow(f, 1.2);
    glow(g, x + ux * d, y + uy * d, mix(r0, r1, f), c, a * Math.pow(1 - f, 1.3));
  }
}

/** slips of light lying on wet ground, longer towards the lens */
function wetGlints(g: Ctx, seed: number, n: number, cx: number, y0: number, y1: number, spread: number, c: string, a: number): void {
  const r = rng(seed);
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const f = Math.pow(r(), 0.8);
    const y = mix(y0, y1, f);
    const x = cx + (r() - 0.5) * spread * (0.4 + f);
    g.strokeStyle = `rgba(${c},${a * (0.3 + r() * 0.7)})`;
    g.lineWidth = 1 + f * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 10 + f * 80 * r(), y);
    g.stroke();
  }
  g.restore();
}

/** loose stones: specks of light and dark, bigger towards the lens */
function gravel(g: Ctx, seed: number, n: number, y0: number, y1: number, s0: number, s1: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const f = Math.pow(r(), 1.25);
    const y = mix(y0, y1, f);
    const s = mix(s0, s1, f);
    ell(g, r() * DW, y, s * (0.7 + r()), s * 0.5, r() > 0.5 ? 'rgba(160,156,140,0.55)' : 'rgba(36,36,30,0.5)', r() * 3);
  }
}

/* --- car 1: the whole car on the shoulder ------------------------------------------------- */

const WIDE_K = 142;
const wideCam = (): Proj => makeCam([5.8, 1.45, 6.9], [0.1, 0.75, 0], 1300, 368, 742);

function carWidePaint(st: Stage): void {
  const g = st.g;
  const flash = st.flash;
  const pr = wideCam();
  const k = WIDE_K;
  const G = (x: number, z: number): V2 => pr([x, 0, z]);
  const lamps = carLamps(pr);

  nightSky(g, 760);

  /* pines: a hazy far rank, mist, then a darker near rank */
  const r = rng(11);
  const b0 = G(-60, -12.5);
  const b1 = G(13, -12.5);
  const baseY = (x: number): number => b0[1] + ((x - b0[0]) * (b1[1] - b0[1])) / (b1[0] - b0[0]);
  for (let x = -40; x < 950; x += 20 + r() * 24) pine(g, x, baseY(x), 180 + r() * 160, 74 + r() * 40, '#14302f', r);
  g.fillStyle = lin(g, 0, 480, 0, 780, 0, 'rgba(70,110,118,0)', 0.7, 'rgba(70,110,118,0.20)', 1, 'rgba(70,110,118,0.06)');
  g.fillRect(0, 480, DW, 300);
  const big: number[][] = [[-24, 700, 200], [92, 500, 156], [204, 600, 176], [318, 400, 136], [404, 540, 156], [520, 660, 190], [630, 450, 146], [718, 580, 170], [832, 760, 214], [912, 500, 156]];
  for (const b of big) pine(g, b[0], baseY(b[0]) + 8, b[1], b[2], '#08130f', r);
  g.fillStyle = '#08130f';
  g.fillRect(0, baseY(0) - 6, DW, 120);

  /* ground and car, painted in daylight colours and then lit */
  const A = sheet(st);
  fillPts(A, [G(-90, -12.5), G(13, -12.5), [DW + 400, DH + 400], [-400, DH + 400]], '#6c695d');
  fillPts(A, [G(-90, -12.5), G(13, -12.5), G(13, -8.7), G(-90, -8.7)], '#39452f');
  fillPts(A, [G(-90, -8.7), G(13, -8.7), G(13, -1.2), G(-90, -1.2)], '#474f54');
  fillPts(A, [G(-90, -8.56), G(13, -8.56), G(13, -8.42), G(-90, -8.42)], '#cfd4cc');
  fillPts(A, [G(-90, -5.2), G(13, -5.2), G(13, -5.08), G(-90, -5.08)], '#e0a83f');
  fillPts(A, [G(-90, -4.92), G(13, -4.92), G(13, -4.8), G(-90, -4.8)], '#e0a83f');
  fillPts(A, [G(-90, -1.5), G(13, -1.5), G(13, -1.34), G(-90, -1.34)], '#cfd4cc');
  gravel(A, 21, 900, 860, 1210, 0.8, 3.4);
  // the grass verge nearest us
  const rg = rng(22);
  const edge: number[][] = [];
  for (let x = -20; x <= 920; x += 20) edge.push([x, 1120 + 22 * Math.sin(x / 70) + rg() * 20 - (x / 900) * 10]);
  fillPts(A, [...edge, [920, 1300], [-20, 1300]], '#32502f', 8);
  // shadow under the car
  fillPts(A, [G(-2.5, -0.98), G(2.5, -0.98), G(2.5, 0.99), G(-2.5, 0.99)], 'rgba(0,0,0,0.66)', 30);
  const B = sheet(st);
  drawCar(B, pr, k);

  const torch = lamps.corner;
  lightSheet(
    st,
    [A, B],
    '#2c3b45',
    flash
      ? [
          { x: 450, y: 960, r: 1300, c: '255,246,228', a: 0.95 },
          { x: torch[0] - 140, y: torch[1], r: 560, c: '255,246,228', a: 0.2 },
        ]
      : [
          { x: torch[0] - 110, y: torch[1] + 10, r: 600, c: '255,232,196', a: 0.62 },
          { x: 850, y: 940, r: 360, c: '255,236,190', a: 0.55, sy: 0.5 },
        ],
  );
  blit(g, A);

  /* wet ground: standing water, and the car smeared across it */
  const puddles = new Path2D();
  for (const [px, pz, rx, rz, ph] of [[0.6, 2.5, 2.3, 0.34, 0.3], [-3.2, 1.9, 1.7, 0.24, 1.7], [3.3, 1.6, 1.1, 0.2, 2.9], [-1.0, 4.0, 2.6, 0.36, 4.1]]) {
    const pts: number[][] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const w = 1 + 0.14 * Math.sin(3 * a + ph) + 0.08 * Math.sin(5 * a + ph * 2.3);
      pts.push(G(px + Math.cos(a) * rx * w, pz + Math.sin(a) * rz * w));
    }
    puddles.addPath(smooth(pts, 40));
  }
  g.fillStyle = 'rgba(14,30,40,0.5)';
  g.fill(puddles);
  const M = sheet(st);
  drawCar(M, (p) => pr([p[0], -p[1], p[2]]), k, false);
  M.globalCompositeOperation = 'source-atop';
  M.fillStyle = flash ? 'rgba(8,18,20,0.3)' : 'rgba(8,18,20,0.5)';
  M.fillRect(0, 0, DW, DH);
  M.globalCompositeOperation = 'source-over';
  const footY = pr([0, 0, HW])[1];
  fadeDown(M, footY + 10, footY + 210);
  wetSmear(st, M, 0, 0.16, 40);
  g.save();
  g.clip(puddles);
  blit(g, M, 'source-over', 0.42);
  g.restore();
  g.strokeStyle = 'rgba(160,200,208,0.16)';
  g.lineWidth = 1.5;
  g.stroke(puddles);
  g.save();
  g.globalCompositeOperation = 'screen';
  wetGlints(g, 59, 40, 520, footY + 20, 1120, 760, '255,236,200', flash ? 0.22 : 0.16);
  g.restore();
  blit(g, B);

  /* the one headlamp that still works */
  carHeadlampOn(g, pr, k);
  const h = lamps.head;
  g.save();
  g.globalCompositeOperation = 'screen';
  const far = pr([9, 0.5, -0.4]);
  const dl = Math.hypot(far[0] - h[0], far[1] - h[1]) || 1;
  const ux = (far[0] - h[0]) / dl;
  const uy = (far[1] - h[1]) / dl;
  softBeam(g, h[0], h[1], ux, uy, 470, 26, 270, '255,238,196', 0.56);
  glow(g, h[0], h[1], 170, '255,238,196', 0.7);
  glow(g, h[0], h[1], 50, '255,252,240', 1);
  // its light on the wet ground, and a long smear back towards us
  glow(g, 840, 990, 320, '255,232,180', 0.34, 0.4);
  glow(g, h[0] + 6, pr([2.4, 0, -0.8])[1] + 96, 40, '255,238,196', 0.42, 4.6);
  g.restore();

  /* weeds against the light, nearest the lens */
  const rw = rng(31);
  g.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const x = rw() * DW;
    const side = Math.abs(x - 450) / 450;
    const hgt = 40 + rw() * 70 + side * 150 * rw();
    const lean = (rw() - 0.5) * 70;
    g.strokeStyle = rw() > 0.7 ? '#0d1c14' : '#050c09';
    g.lineWidth = 2 + rw() * 3;
    g.beginPath();
    g.moveTo(x, 1210);
    g.quadraticCurveTo(x + lean * 0.2, 1210 - hgt * 0.6, x + lean, 1210 - hgt);
    g.stroke();
  }
}

/** hazards: about 1.2 blinks a second, with a filament's soft edges */
function hazardLevel(t: number): number {
  const ph = ((t / 1000) * 1.2) % 1;
  return clamp(Math.min(ph / 0.06, (0.52 - ph) / 0.1), 0, 1);
}

/** what the amber lamps add when they are on: each lamp, its haze, its smear on the wet ground */
function carWideHazards(g: Ctx): void {
  const pr = wideCam();
  const lamps = carLamps(pr);
  const foot = pr([0, 0, HW])[1];
  carHazardsOn(g, pr, WIDE_K, 1);
  g.globalCompositeOperation = 'lighter';
  for (const [p, size] of [[lamps.hazFront, 1], [lamps.hazMirror, 0.7], [lamps.hazRear, 0.9]] as [V2, number][]) {
    glow(g, p[0], p[1], 130 * size, '255,170,50', 0.5);
    glow(g, p[0], p[1], 26 * size, '255,214,130', 0.95);
  }
  glow(g, lamps.hazFront[0], foot + 60, 40, '255,170,50', 0.3, 4.4);
  glow(g, lamps.hazMirror[0] - 6, foot + 80, 44, '255,170,50', 0.2, 4);
  glow(g, lamps.hazRear[0], foot + 10, 34, '255,170,50', 0.26, 4);
}

const wideDrops = makeDrops(104, 101);
const beamDrops = makeDrops(60, 111);
let wideLive: { head: V2; ux: number; uy: number; spots: number[][] } | null = null;

function carWideLive(g: Ctx, t: number, flash: boolean): void {
  if (!wideLive) {
    const pr = wideCam();
    const head = carLamps(pr).head;
    const r = rng(61);
    const spots: number[][] = [];
    for (let i = 0; i < 12; i++) {
      const y = 900 + r() * 280;
      spots.push([r() * DW, y, 8 + ((y - 860) / 340) * 16, r()]);
    }
    const far = pr([9, 0.5, -0.4]);
    const dl = Math.hypot(far[0] - head[0], far[1] - head[1]) || 1;
    wideLive = { head, ux: (far[0] - head[0]) / dl, uy: (far[1] - head[1]) / dl, spots };
  }
  const { head: h, ux, uy, spots } = wideLive;
  if (!flash) drawSplashes(g, spots, t, '190,214,222');

  /* rain, bright where it falls through the beam */
  const inBeam = (x: number, y: number): number => {
    const rx = x - h[0];
    const ry = y - h[1];
    const along = rx * ux + ry * uy;
    const across = -rx * uy + ry * ux;
    let l = 0;
    if (along > -30 && along < 560) {
      const half = 40 + Math.max(0, along) * 0.44;
      if (Math.abs(across - along * 0.08) < half) l = 1 - Math.max(0, along) / 700;
    }
    if (flash) l = Math.max(l, y > 520 ? 0.6 : 0.3);
    return l;
  };
  drawRain(g, wideDrops, t, flash, -0.1, inBeam, { drops: beamDrops, x0: h[0] - 40, x1: DW + 160 });
}

/* --- car 0: the damaged corner, close ------------------------------------------------------ */

const CLOSE_K = 520;
const closeCam = (): Proj => makeCam([4.48, 1.02, 2.67], [1.95, 0.62, 0.55], 1716, 425, 596);

function carClosePaint(st: Stage): void {
  const g = st.g;
  const flash = st.flash;
  const pr = closeCam();
  const k = CLOSE_K;
  const G = (x: number, z: number): V2 => pr([x, 0, z]);
  const horizon = pr([-400, 1.02, -300])[1];

  nightSky(g, horizon + 40);
  const r = rng(17);
  for (let x = -60; x < 960; x += 60 + r() * 50) pine(g, x, horizon + 60, 240 + r() * 220, 150 + r() * 70, '#0b1a17', r);
  g.fillStyle = '#081210';
  g.fillRect(0, horizon + 30, DW, DH);

  const A = sheet(st);
  fillPts(A, [[-200, horizon + 46], [DW + 200, horizon + 46], [DW + 600, DH + 600], [-600, DH + 600]], '#8a877b');
  gravel(A, 23, 800, horizon + 120, 1220, 1.2, 6.5);
  for (const [grow, a] of [[0.16, 0.22], [0.08, 0.3], [0, 0.5]]) {
    fillPts(A, [G(-2.5, -0.9 - grow), G(2.12 + grow, -0.9 - grow), G(2.12 + grow, 0.8 + grow), G(-2.5, 0.86 + grow)], `rgba(0,0,0,${a})`, 60);
  }
  const B = sheet(st);
  drawCar(B, pr, k);
  const c = pr(nose(1.05, 0.7));
  const foot = pr([AXF, 0, HW])[1];
  lightSheet(
    st,
    [A, B],
    '#27353d',
    flash
      ? [
          { x: c[0], y: c[1] + 60, r: 1100, c: '255,248,236', a: 1 },
          { x: c[0], y: c[1], r: 420, c: '255,248,236', a: 0.25 },
          { x: c[0], y: foot + 140, r: 620, c: '255,248,236', a: 0.5, sy: 0.5 },
        ]
      : [
          { x: c[0], y: c[1] + 20, r: 800, c: '255,230,190', a: 0.95 },
          { x: c[0], y: c[1], r: 300, c: '255,236,200', a: 0.25 },
          { x: c[0] - 20, y: foot + 130, r: 560, c: '255,230,190', a: 0.4, sy: 0.5 },
        ],
  );
  blit(g, A);

  /* wet ground: the lit corner smeared across it, the torch glancing off */
  const M = sheet(st);
  drawCar(M, (p) => pr([p[0], -p[1], p[2]]), k, false);
  M.globalCompositeOperation = 'source-atop';
  M.fillStyle = 'rgba(8,18,20,0.4)';
  M.fillRect(0, 0, DW, DH);
  M.globalCompositeOperation = 'source-over';
  fadeDown(M, foot + 30, foot + 330);
  wetSmear(st, M, 0, 0.13, 70);
  g.save();
  g.globalCompositeOperation = 'screen';
  glow(g, c[0] - 20, foot + 150, 400, '255,226,180', flash ? 0.36 : 0.26, 0.24);
  wetGlints(g, 58, 46, c[0] - 20, foot + 30, 1200, 620, '255,236,200', flash ? 0.3 : 0.24);
  g.restore();
  blit(g, B);

  g.save();
  g.globalCompositeOperation = 'screen';
  // the torch in wet air
  glow(g, c[0], c[1], 620, '255,224,172', flash ? 0.2 : 0.16);
  // the other headlamp, just out of frame, still on
  const other = pr(nose(-0.82, 0.855));
  glow(g, other[0], other[1], 420, '255,236,196', 0.34);
  if (flash) {
    const plate = pr(nose(0, 0.53));
    glow(g, plate[0], plate[1], 110, '255,255,250', 0.4);
    const hot = pr(nose(1.5, 0.93));
    glow(g, hot[0], hot[1], 80, '255,255,250', 0.35);
  }
  g.restore();

  /* bits of lens on the ground */
  const rq = rng(9);
  for (let i = 0; i < 30; i++) {
    const a = rq() * TAU;
    const d = 0.1 + rq() * 0.8;
    const p = G(2.6 + Math.cos(a) * d * 0.6, 0.95 + Math.sin(a) * d * 0.75);
    const s = 3 + rq() * 9;
    const rot = rq() * TAU;
    const tri: number[][] = [0, 2.2, 4.1].map((q) => [p[0] + Math.cos(rot + q) * s * (0.6 + rq() * 0.6), p[1] + Math.sin(rot + q) * s * 0.42]);
    fillPts(g, tri, i % 4 === 0 ? 'rgba(255,214,140,0.85)' : `rgba(214,238,240,${0.5 + rq() * 0.45})`);
  }
}

/** the hazards, blinking from the far corner just out of frame */
function carCloseHazards(g: Ctx): void {
  const other = closeCam()(nose(-1.12, 0.855));
  g.globalCompositeOperation = 'lighter';
  glow(g, other[0], other[1], 340, '255,160,40', 0.32);
}

const closeDrops = makeDrops(84, 202);
let closeLive: { c: V2; spots: number[][] } | null = null;

function carCloseLive(g: Ctx, t: number, flash: boolean): void {
  if (!closeLive) {
    const pr = closeCam();
    const r = rng(62);
    const foot = pr([AXF, 0, HW])[1];
    const spots: number[][] = [];
    for (let i = 0; i < 9; i++) {
      const y = foot + 30 + r() * (1180 - foot);
      spots.push([r() * DW, y, 14 + ((y - foot) / 200) * 20, r()]);
    }
    closeLive = { c: pr(nose(1.05, 0.7)), spots };
  }
  const { c, spots } = closeLive;
  if (!flash) drawSplashes(g, spots, t, '220,226,214');
  drawRain(g, closeDrops, t, flash, -0.08, (x, y) => clamp(1.1 - Math.hypot(x - c[0], y - c[1]) / 640, 0, 1) * (flash ? 1 : 0.8));
}

/* --- car 2: the road, and the signs ------------------------------------------------------- */

const roadCam = (): Proj => makeCam([0, 1.55, 4.0], [45, 0.6, -4.6], 950, 450, 612);
const roadBend = (x: number): number => -0.0045 * x * x;
const ROAD_X = [1.5, 2, 2.6, 3.3, 4, 5, 6, 7.5, 9, 11, 13, 16, 19, 23, 27, 32, 38, 45, 52, 60, 70, 80, 92, 105, 120, 140, 165, 200];
const ROAD_SKY = ['#0a151e', '#14303c', '#285260', '#3b6c76'];

/** a leaping deer in a 100 x 100 box, for the warning sign */
function deer(g: Ctx, ink: string): void {
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // body, neck and head
  g.fill(smooth([[36, 52], [33, 44], [25, 31], [20, 32], [11, 28], [18, 21], [24, 18], [27, 9], [30, 19], [38, 29], [49, 36], [63, 37], [77, 36], [84, 29], [83, 40], [81, 49], [72, 57], [56, 58], [44, 57]], 4));
  g.lineWidth = 4;
  g.stroke(smooth([[40, 53], [25, 58], [27, 71]], 3, false));
  g.stroke(smooth([[44, 55], [32, 65], [37, 75]], 3, false));
  g.stroke(smooth([[79, 47], [91, 58], [98, 72]], 3, false));
  g.stroke(smooth([[75, 52], [85, 64], [87, 80]], 3, false));
  g.lineWidth = 2.4;
  g.stroke(smooth([[23, 19], [20, 9], [25, 2]], 3, false));
  g.stroke(smooth([[20, 9], [14, 5]], 0, false));
  g.stroke(smooth([[22, 14], [16, 12]], 0, false));
  g.stroke(smooth([[26, 18], [29, 8], [35, 3]], 3, false));
  g.stroke(smooth([[29, 8], [26, 1]], 0, false));
}

function carRoadPaint(st: Stage): void {
  const g = st.g;
  const flash = st.flash;
  const pr = roadCam();
  const horizon = pr([4000, 1.55, -900])[1];
  const edge = (off: number): number[][] => ROAD_X.map((x) => pr([x, 0, roadBend(x) + off]));
  const band = (a: number, b: number): number[][] => [...edge(a), ...edge(b).reverse()];

  /* dusk sky, brightest where the road opens it */
  nightSky(g, horizon + 20, ROAD_SKY);
  const vanish = pr([130, 0, roadBend(130)]);
  glow(g, vanish[0] + 60, horizon - 10, 460, '96,160,168', 0.5, 0.62);

  /* the ground, in daylight colours, then lit by the headlamp behind us */
  const A = sheet(st);
  A.fillStyle = '#2a3d29';
  A.fillRect(-50, horizon, DW + 100, DH);
  fillPts(A, band(-4.7, 5.1), '#6d6a60');
  fillPts(A, [pr([1.5, 0, 5.1]), pr([1.5, 0, -4.7]), [-300, DH + 300], [DW + 300, DH + 300]], '#6d6a60');
  fillPts(A, band(-3.5, 3.5), '#525c63');
  fillPts(A, [pr([1.5, 0, 3.5]), pr([1.5, 0, -3.5]), [-900, DH + 500], [DW * 0.52, DH + 500]], '#525c63');
  fillPts(A, band(-3.32, -3.2), '#d3d8d0');
  fillPts(A, band(3.2, 3.32), '#d3d8d0');
  fillPts(A, band(-0.2, -0.08), '#e3ab42');
  fillPts(A, band(0.08, 0.2), '#e3ab42');
  gravel(A, 27, 420, 880, 1215, 1.4, 5);
  lightSheet(
    st,
    A,
    '#243540',
    flash
      ? [
          { x: 450, y: 1060, r: 1000, c: '255,248,234', a: 0.9 },
          { x: 380, y: 800, r: 440, c: '255,236,196', a: 0.34, sy: 0.6 },
        ]
      : [
          { x: 390, y: 1010, r: 780, c: '255,232,190', a: 0.9, sy: 0.66 },
          { x: 350, y: 740, r: 340, c: '255,232,190', a: 0.42, sy: 0.5 },
        ],
  );
  blit(g, A);

  /* wet road: the sky lying on it far off, the headlamp glancing off it nearer */
  const roadPath = smooth([...band(-3.5, 3.5), [DW * 0.52, DH + 500], [-900, DH + 500]], 0);
  g.save();
  g.clip(roadPath);
  g.globalCompositeOperation = 'screen';
  g.fillStyle = lin(g, 0, horizon, 0, horizon + 260, 0, 'rgba(120,184,192,0.62)', 0.3, 'rgba(96,160,170,0.28)', 1, 'rgba(96,160,170,0)');
  g.fillRect(0, horizon, DW, 280);
  glow(g, 320, 900, 540, '255,226,170', flash ? 0.26 : 0.5, 0.44);
  glow(g, 300, 730, 260, '255,232,190', 0.26, 0.4);
  glow(g, 250, 1010, 150, '255,240,206', flash ? 0.1 : 0.2, 0.2);
  const rd = rng(52);
  g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const y = horizon + 40 + Math.pow(rd(), 0.8) * 580;
    const f = (y - horizon) / 600;
    const x = 420 - f * 260 + (rd() - 0.5) * (120 + f * 560);
    g.strokeStyle = `rgba(255,236,200,${0.06 + rd() * 0.16})`;
    g.lineWidth = 1 + f * 2.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 14 + f * 90 * rd(), y);
    g.stroke();
  }
  g.restore();

  /* pines along both sides, set out in depth, far ones lost in the wet air */
  const r = rng(41);
  const trees: number[][] = [];
  for (let x = 190; x > 7; x -= 2.2 + x * 0.045) {
    trees.push([x + r() * 2, roadBend(x) - 8.4 - r() * 9, 14 + r() * 9, 5.2 + r() * 2.6]);
    trees.push([x + r() * 2, roadBend(x) + 9 + r() * 9, 14 + r() * 9, 5.2 + r() * 2.6]);
  }
  for (const [x, z, h, w] of trees) {
    const base = pr([x, 0, z]);
    const top = pr([x, h, z]);
    const hp = base[1] - top[1];
    const far = clamp(x / 150, 0, 1);
    pine(g, base[0], base[1] + 2, hp, (w * hp) / h, mixHex('#050c09', '#24484f', Math.pow(far, 0.75)), r, x > 26 ? 0 : 0.07);
  }

  /* the signs: they throw the headlamp straight back */
  const post = (x: number, off: number, top: number): void => {
    const z = roadBend(x) + off;
    const a = pr([x, top, z - 0.04]);
    const b = pr([x, top, z + 0.04]);
    const c = pr([x, 0, z + 0.04]);
    const d = pr([x, 0, z - 0.04]);
    fillPts(g, [a, b, c, d], lin(g, 0, a[1], 0, d[1], 0, '#39443f', 0.6, '#5d6b64', 1, '#77857e'));
  };
  const board = (x: number, off: number, y0: number, y1: number, half: number, w: number, h: number, draw: () => void): void => {
    const z = roadBend(x) + off;
    const a = pr([x, y1, z - half]);
    const b = pr([x, y1, z + half]);
    const c = pr([x, y0, z - half]);
    g.save();
    g.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (c[0] - a[0]) / h, (c[1] - a[1]) / h, a[0], a[1]);
    draw();
    g.restore();
  };
  // deer crossing, a little further on
  post(8, 3.72, 1.7);
  board(8, 3.72, 1.5, 2.62, 0.56, 200, 200, () => {
    g.save();
    g.translate(100, 100);
    g.rotate(Math.PI / 4);
    rrect(g, -70, -70, 140, 140, 13, '#17211b');
    rrect(g, -66, -66, 132, 132, 10, lin(g, -66, 66, 66, -66, 0, '#f6c35c', 1, '#e5a93c'));
    g.strokeStyle = '#17211b';
    g.lineWidth = 4;
    g.stroke(smooth([[-56, -56], [56, -56], [56, 56], [-56, 56]], 7));
    g.restore();
    g.save();
    g.translate(100, 103);
    g.scale(1.08, 1.08);
    g.translate(-54, -42);
    deer(g, '#17211b');
    g.restore();
  });
  // County 9
  post(4.7, 4.6, 1.7);
  board(4.7, 4.6, 1.56, 2.36, 0.46, 300, 260, () => {
    rrect(g, 0, 0, 300, 260, 26, '#f4f1e6');
    rrect(g, 7, 7, 286, 246, 21, lin(g, 0, 0, 0, 260, 0, '#1d7a52', 1, '#176444'));
    g.strokeStyle = '#f4f1e6';
    g.lineWidth = 6;
    g.stroke(smooth([[20, 20], [280, 20], [280, 240], [20, 240]], 14));
    g.fillStyle = '#f7f5ec';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = 'bold 52px sans-serif';
    g.fillText('COUNTY', 150, 84, 232);
    g.font = 'bold 150px sans-serif';
    g.fillText('9', 150, 220);
  });
  g.save();
  g.globalCompositeOperation = 'screen';
  const s1 = pr([4.7, 1.96, roadBend(4.7) + 4.6]);
  glow(g, s1[0], s1[1], 200, '200,255,225', flash ? 0.24 : 0.14);
  const s2 = pr([8, 2.06, roadBend(8) + 3.72]);
  glow(g, s2[0], s2[1], 130, '255,220,130', flash ? 0.28 : 0.18);
  g.restore();

  /* weeds on the verge, nearest the lens */
  const rw = rng(33);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = 560 + rw() * 360;
    const hgt = 40 + rw() * 110 * ((x - 520) / 380);
    const lean = (rw() - 0.6) * 60;
    g.strokeStyle = rw() > 0.6 ? '#14261b' : '#070f0b';
    g.lineWidth = 2 + rw() * 3.5;
    g.beginPath();
    g.moveTo(x, 1212);
    g.quadraticCurveTo(x + lean * 0.2, 1212 - hgt * 0.6, x + lean, 1212 - hgt);
    g.stroke();
  }
}

const roadDrops = makeDrops(116, 303);
let roadSpots: number[][] | null = null;

function carRoadLive(g: Ctx, t: number, flash: boolean): void {
  if (!roadSpots) {
    const r = rng(63);
    roadSpots = [];
    for (let i = 0; i < 14; i++) {
      const y = 700 + r() * 480;
      roadSpots.push([r() * 760, y, 6 + ((y - 640) / 540) * 22, r()]);
    }
  }
  if (!flash) drawSplashes(g, roadSpots, t, '230,226,204');
  drawRain(g, roadDrops, t, flash, -0.1, (x, y) => {
    const d = Math.hypot((x - 400) / 470, (y - 900) / 360);
    return clamp(1.15 - d, 0, 1) * (flash ? 1 : 0.85);
  });
}

/* ------------------------------------------------------------------ */
/* the plumber's invoice on the kitchen table                          */
/* ------------------------------------------------------------------ */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** the plumber came the morning the ceiling came through: nine days ago in June's story */
function invoiceDate(): string {
  const n = new Date();
  const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 9);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** a boarded table top seen from straight above */
function woodTable(g: Ctx, x0: number, y0: number, x1: number, y1: number, plank: number, seed: number): void {
  g.fillStyle = '#bd874d';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const r = rng(seed);
  for (let y = y0; y < y1; y += plank) {
    g.fillStyle = r() > 0.5 ? `rgba(255,226,180,${0.05 + r() * 0.08})` : `rgba(96,52,20,${0.04 + r() * 0.07})`;
    g.fillRect(x0, y, x1 - x0, plank);
    for (let i = 0; i < 10; i++) {
      const gy = y + 8 + r() * (plank - 16);
      const amp = 2 + r() * 6;
      const wl = 260 + r() * 520;
      const ph = r() * TAU;
      g.strokeStyle = `rgba(112,64,26,${0.1 + r() * 0.16})`;
      g.lineWidth = 1 + r() * 1.8;
      g.beginPath();
      for (let x = x0; x <= x1; x += 36) {
        const yy = gy + Math.sin((x / wl) * TAU + ph) * amp;
        if (x === x0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(66,34,12,0.55)';
    g.fillRect(x0, y - 1.5, x1 - x0, 3);
    g.fillStyle = 'rgba(255,232,196,0.2)';
    g.fillRect(x0, y + 1.5, x1 - x0, 2);
    // a knot now and then
    if (r() > 0.45) {
      const kx = x0 + r() * (x1 - x0);
      const ky = y + plank * (0.3 + r() * 0.4);
      for (let k = 4; k >= 1; k--) {
        g.strokeStyle = `rgba(92,48,18,${0.16 + (4 - k) * 0.07})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(kx, ky, k * 9, k * 4.4, 0, 0, TAU);
        g.stroke();
      }
      ell(g, kx, ky, 6, 3.4, 'rgba(70,36,12,0.7)');
    }
  }
}

function invoicePage(g: Ctx): void {
  const INK = '#17211b';
  const SOFT = '#5d6b62';
  const PINE = '#16382b';
  const EMBER = '#b8442a';
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', max?: number): void => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    if (max) g.fillText(s, x, y, max);
    else g.fillText(s, x, y);
  };
  // the sheet, with the two folds it had in the envelope
  rrect(g, 0, 0, 640, 828, 3, '#fcf9f2');
  g.fillStyle = lin(g, 0, 0, 640, 828, 0, 'rgba(255,255,255,0.6)', 1, 'rgba(214,198,168,0.22)');
  g.fillRect(0, 0, 640, 828);
  for (const fy of [276, 552]) {
    g.fillStyle = lin(g, 0, fy - 12, 0, fy + 12, 0, 'rgba(120,100,70,0)', 0.5, 'rgba(120,100,70,0.13)', 0.56, 'rgba(255,255,255,0.7)', 1, 'rgba(255,255,255,0)');
    g.fillRect(0, fy - 12, 640, 24);
  }

  // letterhead
  ell(g, 74, 62, 28, 28, PINE);
  g.fillStyle = '#fcf9f2';
  g.beginPath();
  g.moveTo(74, 42);
  g.bezierCurveTo(86, 58, 88, 64, 88, 68);
  g.bezierCurveTo(88, 76, 82, 82, 74, 82);
  g.bezierCurveTo(66, 82, 60, 76, 60, 68);
  g.bezierCurveTo(60, 64, 62, 58, 74, 42);
  g.fill();
  ell(g, 69, 70, 3, 5, PINE, 0.5);
  text('DAHL PLUMBING & HEATING', 116, 62, 'bold 31px serif', PINE, 'left', 476);
  text('Lakeshore Drive, Tamarack Harbor, MN  ·  (218) 555-0142', 117, 87, '14px sans-serif', SOFT, 'left', 474);
  g.fillStyle = EMBER;
  g.fillRect(48, 108, 544, 3);

  text('INVOICE', 48, 166, 'bold 36px sans-serif', INK);
  text('No. 2291', 592, 152, 'bold 23px sans-serif', EMBER, 'right');
  text(invoiceDate(), 592, 180, '17px sans-serif', SOFT, 'right');

  text('BILL TO', 48, 216, 'bold 13px sans-serif', SOFT);
  text('June Halvorsen', 48, 243, 'bold 21px sans-serif', INK);
  text('14 Loon Hollow Road', 48, 268, '20px sans-serif', INK);
  text('Tamarack Harbor, MN 56470', 48, 291, '17px sans-serif', SOFT);

  // the work
  text('DESCRIPTION', 48, 340, 'bold 13px sans-serif', SOFT);
  text('AMOUNT', 592, 340, 'bold 13px sans-serif', SOFT, 'right');
  g.fillStyle = INK;
  g.fillRect(48, 350, 544, 2);
  const row = (y: number, a: string, amount: string, note?: string): void => {
    text(a, 48, y, '21px sans-serif', INK, 'left', 420);
    if (note) text(note, 48, y + 24, '16px sans-serif', SOFT, 'left', 420);
    if (amount) text(amount, 592, y, '21px sans-serif', INK, 'right');
    g.fillStyle = 'rgba(23,33,27,0.16)';
    g.fillRect(48, y + (note ? 40 : 18), 544, 1);
  };
  row(388, 'Emergency call-out', '$95.00');
  row(436, 'Replace burst toilet supply line,', '', 'upstairs bath');
  row(508, 'Parts', '$35.00', 'braided supply line, shut-off valve');
  row(580, 'Labor 1.5 h', '$180.00', 'at $120.00 an hour');
  g.fillStyle = INK;
  g.fillRect(330, 640, 262, 2);
  text('TOTAL', 330, 678, 'bold 25px sans-serif', INK);
  text('$310.00', 592, 678, 'bold 27px sans-serif', INK, 'right');
  g.fillRect(330, 692, 262, 1.5);
  g.fillRect(330, 697, 262, 1.5);

  // paid, stamped
  g.save();
  g.translate(170, 694);
  g.rotate(-0.17);
  g.globalAlpha = 0.84;
  g.strokeStyle = EMBER;
  g.lineWidth = 5;
  g.stroke(smooth([[-96, -40], [96, -40], [96, 40], [-96, 40]], 9));
  g.lineWidth = 1.6;
  g.stroke(smooth([[-87, -31], [87, -31], [87, 31], [-87, 31]], 5));
  text('PAID', 0, 20, 'bold 56px sans-serif', EMBER, 'center');
  g.restore();

  // signed
  g.strokeStyle = '#22306a';
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(404, 770);
  g.bezierCurveTo(414, 730, 430, 736, 424, 764);
  g.bezierCurveTo(420, 782, 444, 738, 452, 756);
  g.bezierCurveTo(456, 768, 470, 744, 480, 758);
  g.bezierCurveTo(492, 772, 508, 742, 522, 754);
  g.bezierCurveTo(540, 768, 560, 752, 584, 748);
  g.stroke();
  g.fillStyle = 'rgba(23,33,27,0.3)';
  g.fillRect(400, 776, 192, 1);
  text('Erik Dahl, master plumber', 592, 796, '13px sans-serif', SOFT, 'right');
  text('Thank you. Payment received with thanks.', 48, 796, 'italic 15px serif', SOFT);
}

function paperPaint(zoom: number, fx: number, fy: number): (st: Stage) => void {
  return (st: Stage): void => {
    const g = st.g;
    g.save();
    g.translate(DW / 2, DH / 2);
    g.scale(zoom, zoom);
    g.translate(-fx, -fy);

    woodTable(g, -400, -400, 1300, 1600, 172, 91);

    /* a mug of coffee at the corner */
    for (const [o, a] of [[26, 0.07], [16, 0.1], [8, 0.14]]) ell(g, 76 + o * 0.5, 78 + o * 0.8, 128 + o * 0.3, 128 + o * 0.3, `rgba(40,20,6,${a})`);
    // handle
    g.strokeStyle = '#24503e';
    g.lineWidth = 30;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(168, 150);
    g.quadraticCurveTo(250, 214, 196, 232);
    g.quadraticCurveTo(160, 240, 132, 190);
    g.stroke();
    ell(g, 76, 78, 124, 124, '#2b5f4a');
    ell(g, 76, 78, 124, 124, rad(g, 40, 40, 190, 0, 'rgba(255,255,255,0.16)', 1, 'rgba(0,0,0,0.12)'));
    ell(g, 76, 78, 106, 106, '#f4eee1');
    ell(g, 78, 82, 99, 99, '#3a2315');
    ell(g, 78, 82, 99, 99, rad(g, 110, 120, 120, 0, 'rgba(120,70,34,0.5)', 1, 'rgba(20,10,4,0.35)'));
    g.strokeStyle = 'rgba(255,240,214,0.5)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(78, 82, 80, 0.5, 1.5);
    g.stroke();
    // the ring it left earlier
    g.strokeStyle = 'rgba(70,36,12,0.2)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(232, 60, 104, 0.4, 2.3);
    g.stroke();

    /* the page */
    g.save();
    g.translate(452, 610);
    g.rotate(-0.04);
    g.translate(-320, -414);
    for (const [o, a] of [[20, 0.07], [12, 0.1], [5, 0.16]]) rrect(g, 3 - o * 0.3, 8 - o * 0.2, 640 + o * 0.9, 828 + o * 0.9, 8, `rgba(44,22,6,${a})`);
    invoicePage(g);
    g.restore();

    /* a pen, left beside it */
    g.save();
    g.translate(838, 800);
    g.rotate(1.44);
    for (const [o, a] of [[10, 0.1], [5, 0.16]]) rrect(g, -170 + o * 1.2, -13 - o * 0.6, 344, 30, 14, `rgba(44,22,6,${a})`);
    rrect(g, -170, -15, 250, 30, 12, '#1f4a39');
    rrect(g, -170, -15, 250, 12, 6, 'rgba(255,255,255,0.14)');
    rrect(g, 80, -15, 46, 30, 3, '#c9973b');
    fillPts(g, [[126, -14], [168, -4], [176, 0], [168, 4], [126, 14]], '#d9dcd6', 2);
    fillPts(g, [[168, -4], [180, 0], [168, 4]], '#17211b');
    rrect(g, -168, -21, 120, 8, 4, '#c9973b');
    rrect(g, -176, -15, 14, 30, 5, '#17211b');
    g.restore();

    /* light from the lamp over the table */
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = rad(g, 470, 560, 1150, 0, '#ffffff', 0.45, '#f6e9d6', 0.8, '#c9ab87', 1, '#a78762');
    g.fillRect(-400, -400, 1700, 2000);
    g.globalCompositeOperation = 'screen';
    glow(g, 430, 520, st.flash ? 620 : 520, '255,250,236', st.flash ? 0.26 : 0.12);
    g.restore();
  };
}

/* ------------------------------------------------------------------ */
/* the boat at the dock, the afternoon after the hail                  */
/* ------------------------------------------------------------------ */

const HULL = '#dad6c9';

/** sky after a storm: cream low down, a late sun, the clouds moving off */
function lakeSky(g: Ctx, horizon: number, sunX: number, sunY: number): void {
  g.fillStyle = lin(g, 0, 0, 0, horizon, 0, '#c3d6cf', 0.5, '#e4e8d8', 1, '#f6eedc');
  g.fillRect(0, 0, DW, horizon + 2);
  glow(g, sunX, sunY, 330, '250,214,140', 0.55);
  ell(g, sunX, sunY, 46, 46, '#f2b84b');
  ell(g, sunX, sunY, 46, 46, rad(g, sunX - 12, sunY - 12, 60, 0, 'rgba(255,240,200,0.55)', 1, 'rgba(255,240,200,0)'));
  // the storm, leaving
  const cloud = (x: number, y: number, w: number, h: number, a: number): void => {
    g.fillStyle = `rgba(22,56,43,${a})`;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, Math.PI, TAU);
    g.ellipse(x - w * 0.45, y, w * 0.5, h * 0.62, 0, Math.PI, TAU);
    g.ellipse(x + w * 0.5, y, w * 0.56, h * 0.7, 0, Math.PI, TAU);
    g.fill();
    g.fillRect(x - w * 0.95, y - 1, w * 2.01, h * 0.16);
  };
  cloud(660, horizon * 0.3, 230, 70, 0.2);
  cloud(820, horizon * 0.46, 170, 52, 0.24);
  cloud(470, horizon * 0.2, 150, 40, 0.13);
  g.strokeStyle = 'rgba(22,56,43,0.2)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x = 700 + i * 30;
    const y = horizon * 0.5 + (i % 3) * 12;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 12, y + 34);
    g.stroke();
  }
}

/** the far shore: a low hazy hill and a rank of pines */
function farShore(g: Ctx, y: number, seed: number, scale = 1): void {
  const r = rng(seed);
  const hill: number[][] = [[-20, y + 6]];
  for (let x = -20; x <= 940; x += 80) hill.push([x, y - (18 + 26 * r()) * scale]);
  hill.push([940, y + 6]);
  fillPts(g, hill, '#8aa896', 60);
  for (let x = -10; x < 920; x += (16 + r() * 26) * scale) {
    if (r() < 0.16) x += 50 * scale;
    pine(g, x, y + 3, (38 + r() * 54) * scale, (22 + r() * 14) * scale, r() > 0.4 ? '#1f4a39' : '#2f5f4c', r, 0.06);
  }
  g.fillStyle = '#1a3f31';
  g.fillRect(0, y, DW, 5);
}

/** the lake: a dark green sheet with slips of light on it */
function lake(g: Ctx, y0: number, y1: number, seed: number, sunX: number): void {
  g.fillStyle = lin(g, 0, y0, 0, y1, 0, '#4a7c68', 0.25, '#356452', 0.7, '#2a5444', 1, '#20463a');
  g.fillRect(0, y0, DW, y1 - y0);
  // the shore, mirrored and broken
  g.fillStyle = lin(g, 0, y0, 0, y0 + 60, 0, 'rgba(22,56,43,0.5)', 1, 'rgba(22,56,43,0)');
  g.fillRect(0, y0, DW, 60);
  const r = rng(seed);
  for (let i = 0; i < 130; i++) {
    const f = Math.pow(r(), 1.5);
    const y = y0 + 8 + f * (y1 - y0 - 10);
    const w = (18 + r() * 70) * (0.35 + f * 1.2);
    const x = r() * DW;
    const h = 2 + f * 3.4;
    rrect(g, x, y, w, h, h / 2, r() > 0.6 ? 'rgba(126,170,150,0.34)' : 'rgba(18,50,40,0.3)');
  }
  // the sun on the water
  for (let i = 0; i < 26; i++) {
    const f = Math.pow(r(), 1.3);
    const y = y0 + 6 + f * (y1 - y0) * 0.7;
    const w = (20 + r() * 50) * (0.5 + f);
    rrect(g, sunX - w / 2 + (r() - 0.5) * (40 + f * 120), y, w, 3 + f * 3, 2, `rgba(242,184,75,${0.6 - f * 0.3})`);
  }
}

/** a hail dent in aluminium: the upper slope falls into shade, the lower one catches the sky */
function dent(g: Ctx, x: number, y: number, r: number, strength = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(-0.25);
  g.scale(1, 0.84);
  const gr = g.createLinearGradient(0, -r, 0, r);
  gr.addColorStop(0, `rgba(70,66,56,${0.62 * strength})`);
  gr.addColorStop(0.34, `rgba(120,116,104,${0.26 * strength})`);
  gr.addColorStop(0.56, `rgba(255,255,255,${0.1 * strength})`);
  gr.addColorStop(1, `rgba(255,255,255,${0.95 * strength})`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.restore();
}

/** dents scattered so that they do not pile up; `keep` can refuse a spot */
function scatterDents(g: Ctx, seed: number, n: number, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, keep?: (x: number, y: number) => boolean): void {
  const r = rng(seed);
  const placed: number[][] = [];
  let tries = 0;
  while (placed.length < n && tries++ < n * 40) {
    const x = mix(x0, x1, r());
    const y = mix(y0, y1, r());
    const s = mix(r0, r1, Math.pow(r(), 1.6));
    if (keep && !keep(x, y)) continue;
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < (p[2] + s) * 1.25)) continue;
    placed.push([x, y, s]);
  }
  for (const p of placed) dent(g, p[0], p[1], p[2]);
}

/** small slips of sun that come and go on the water */
function glints(g: Ctx, t: number, spots: number[][], c: string): void {
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const a = 0.5 + 0.5 * Math.sin(t / (420 + (i % 5) * 90) + s[3]);
    if (a < 0.08) continue;
    g.fillStyle = `rgba(${c},${a * 0.7})`;
    g.fillRect(s[0] - (s[2] * a) / 2 + Math.sin(t / 900 + s[3]) * 4, s[1], s[2] * a, Math.max(2, s[2] * 0.07));
  }
}

function glintSpots(seed: number, n: number, x0: number, y0: number, x1: number, y1: number): number[][] {
  const r = rng(seed);
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    const f = r();
    out.push([mix(x0, x1, r()), mix(y0, y1, f), 22 + f * 44, r() * TAU]);
  }
  return out;
}

/* --- boat 0: the dents, close ------------------------------------------------------------ */

function boatDentsPaint(st: Stage): void {
  const g = st.g;
  lakeSky(g, 150, 150, 70);
  farShore(g, 150, 71, 0.8);
  lake(g, 153, 300, 72, 150);

  const slope = -0.045;
  const top = (x: number): number => 286 + x * slope;
  const water = (x: number): number => 1016 - x * 0.012;

  /* the side of the hull */
  fillPts(g, [[-10, top(-10)], [910, top(910)], [910, water(910)], [-10, water(-10)]], lin(g, 0, 260, 0, 1020, 0, '#e6e3d9', 0.3, '#dcd8cc', 0.72, '#c9c4b6', 1, '#aba595'));
  // pressed ribs along the side
  for (const [ry, a] of [[560, 0.8], [800, 0.5]]) {
    const y0 = ry + 0 * slope * a;
    const y1 = ry + 900 * slope * a;
    strokePts(g, [[-10, y0 - 4], [910, y1 - 4]], 'rgba(255,255,255,0.7)', 3);
    strokePts(g, [[-10, y0 + 3], [910, y1 + 3]], 'rgba(96,92,80,0.4)', 5);
    for (let x = 24; x < 900; x += 58) {
      const y = y0 + (y1 - y0) * (x / 900) + 18;
      ell(g, x, y, 4.4, 4.4, 'rgba(96,92,80,0.5)');
      ell(g, x - 1, y - 1.2, 2.4, 2.4, 'rgba(255,255,255,0.8)');
    }
  }
  // light off the water, playing on the metal
  g.fillStyle = lin(g, 0, 820, 0, 1010, 0, 'rgba(120,170,150,0)', 1, 'rgba(120,170,150,0.3)');
  g.fillRect(0, 820, DW, 200);

  /* registration, and this year's sticker */
  g.save();
  g.translate(52, 470);
  g.rotate(Math.atan(slope));
  g.fillStyle = '#16382b';
  g.font = 'bold 98px sans-serif';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillText('MN 4417 HP', 0, 0, 620);
  rrect(g, 650, -78, 84, 78, 8, '#f2b84b');
  rrect(g, 650, -78, 84, 24, 6, '#b8442a');
  g.fillStyle = '#16382b';
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.fillText('27', 692, -14);
  g.restore();

  /* hail */
  scatterDents(g, 7, 54, 30, 330, 880, 980, 15, 40, (x, y) => !(y > 360 && y < 470 && x > 40 && x < 780 && (x * 7 + y * 3) % 5 < 3.4));

  /* gunwale, with a cleat and a line made fast */
  fillPts(g, [[-10, top(-10) - 44], [910, top(910) - 44], [910, top(910) + 6], [-10, top(-10) + 6]], '#16382b');
  fillPts(g, [[-10, top(-10) - 44], [910, top(910) - 44], [910, top(910) - 30], [-10, top(-10) - 30]], '#2b5f4a');
  strokePts(g, [[-10, top(-10) + 10], [910, top(910) + 10]], 'rgba(60,56,48,0.35)', 7);
  for (let x = 30; x < 900; x += 46) {
    ell(g, x, top(x) + 26, 4, 4, 'rgba(96,92,80,0.5)');
    ell(g, x - 1, top(x) + 25, 2.2, 2.2, 'rgba(255,255,255,0.8)');
  }
  const cx = 640;
  const cy = top(cx) - 44;
  rrect(g, cx - 12, cy - 22, 24, 26, 4, '#8f9892');
  rrect(g, cx - 62, cy - 34, 124, 16, 8, '#b9c0ba');
  rrect(g, cx - 62, cy - 34, 124, 6, 3, 'rgba(255,255,255,0.5)');
  g.strokeStyle = '#eadfc8';
  g.lineWidth = 11;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(cx - 40, cy - 20);
  g.lineTo(cx + 34, cy - 8);
  g.moveTo(cx + 36, cy - 22);
  g.lineTo(cx - 34, cy - 6);
  g.moveTo(cx + 30, cy - 10);
  g.bezierCurveTo(cx + 120, cy + 30, cx + 190, cy - 30, 920, cy - 110);
  g.stroke();
  g.strokeStyle = 'rgba(120,100,70,0.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx + 30, cy - 6);
  g.bezierCurveTo(cx + 120, cy + 34, cx + 190, cy - 26, 920, cy - 106);
  g.stroke();

  /* the water under her */
  fillPts(g, [[-10, water(-10)], [910, water(910)], [910, 1210], [-10, 1210]], lin(g, 0, 1000, 0, 1200, 0, '#2a5444', 1, '#1b3d31'));
  g.fillStyle = lin(g, 0, 1004, 0, 1150, 0, 'rgba(210,206,194,0.42)', 1, 'rgba(210,206,194,0)');
  g.fillRect(0, 1004, DW, 150);
  const r = rng(75);
  for (let i = 0; i < 44; i++) {
    const y = 1022 + r() * 170;
    const w = 40 + r() * 150;
    rrect(g, r() * DW - w / 2, y, w, 4 + r() * 3, 3, r() > 0.5 ? 'rgba(24,58,46,0.6)' : 'rgba(150,190,170,0.3)');
  }
  strokePts(g, [[-10, water(-10)], [910, water(910)]], 'rgba(18,44,34,0.7)', 5);
}

const dentGlints = glintSpots(81, 12, 0, 1030, DW, 1190);

function boatDentsLive(g: Ctx, t: number): void {
  glints(g, t, dentGlints, '214,232,214');
  // the water's light, sliding along the metal just above the waterline
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y = 905 + i * 26;
    g.beginPath();
    for (let x = -20; x <= 920; x += 40) {
      const yy = y + Math.sin(x / 90 + t / 700 + i * 1.7) * 7 + Math.sin(x / 37 - t / 1100 + i) * 3;
      if (x === -20) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.globalAlpha = 0.5 - i * 0.1;
    g.stroke();
  }
  g.restore();
}

/* --- boat 1: the whole boat --------------------------------------------------------------- */

function boatWholePaint(st: Stage): void {
  const g = st.g;
  const H = 392;
  lakeSky(g, H, 170, 150);
  farShore(g, H, 51);
  lake(g, H + 3, 1200, 52, 170);

  /* the boat: bow to the right, seen a little from above */
  const sheer: number[][] = [[136, 704], [300, 700], [480, 690], [640, 670], [742, 646], [812, 618]];
  const far: number[][] = [[150, 676], [300, 664], [480, 652], [640, 640], [742, 628], [812, 618]];
  const keel: number[][] = [[812, 618], [806, 660], [786, 730], [752, 800], [724, 826], [180, 836], [156, 826]];
  // her reflection, first
  g.save();
  g.globalAlpha = 0.32;
  fillPts(g, [[156, 830], [724, 830], [770, 880], [740, 950], [180, 968], [140, 900]], '#d8d4c6', 30);
  g.restore();
  for (let i = 0; i < 16; i++) rrect(g, 120 + ((i * 97) % 640), 846 + ((i * 53) % 110), 60 + ((i * 31) % 80), 5, 3, i % 2 ? 'rgba(32,70,58,0.75)' : 'rgba(42,84,68,0.6)');
  // inside, in shade
  fillPts(g, [...far, ...sheer.slice().reverse()], '#8f8b7d');
  fillPts(g, [[150, 676], [300, 664], [480, 652], [640, 640], [742, 628], [812, 618], [742, 634], [640, 648], [480, 661], [300, 673], [152, 685]], '#1f4a39');
  // outboard, on the transom
  rrect(g, 116, 690, 26, 150, 6, '#232b28');
  fillPts(g, [[66, 610, 22], [150, 606, 22], [158, 690, 10], [72, 696, 10]], '#17211b');
  fillPts(g, [[70, 648], [156, 644], [157, 658], [71, 662]], '#f2b84b');
  fillPts(g, [[76, 616, 10], [140, 613, 10], [142, 626], [78, 630]], 'rgba(255,255,255,0.14)');
  rrect(g, 128, 688, 34, 26, 4, '#59635e');
  // seats, console, windscreen
  for (const sx of [300, 610]) {
    rrect(g, sx - 5, 652, 10, 40, 2, '#3a423e');
    rrect(g, sx - 22, 612, 44, 52, 9, '#b8442a');
    rrect(g, sx - 22, 612, 44, 14, 7, 'rgba(255,255,255,0.16)');
  }
  fillPts(g, [[424, 700], [430, 640, 6], [520, 634, 6], [526, 694]], '#6f7972');
  fillPts(g, [[436, 642], [454, 574, 4], [520, 568, 4], [522, 636]], 'rgba(206,226,216,0.82)');
  strokePts(g, [[436, 642], [454, 574, 4], [520, 568, 4], [522, 636]], '#16382b', 6, 0, true);
  g.strokeStyle = '#16382b';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  for (const [x1, y1, x2, y2] of [[462, 584, 0, 0], [496, 578, 506, 574], [512, 612, 518, 628], [476, 630, 462, 636], [488, 634, 0, 0], [448, 612, 0, 0], [514, 592, 0, 0]]) {
    g.beginPath();
    g.moveTo(484, 606);
    g.lineTo(x1, y1);
    if (x2) g.lineTo(x2, y2);
    g.stroke();
  }
  ell(g, 484, 606, 5, 5, '#16382b');
  // hull side
  fillPts(g, [...sheer, ...keel.slice(1)], HULL, 6);
  g.save();
  g.clip(smooth([...sheer, ...keel.slice(1)], 6));
  g.fillStyle = lin(g, 0, 700, 0, 840, 0, 'rgba(255,255,255,0.25)', 0.45, 'rgba(255,255,255,0)', 0.62, 'rgba(120,112,92,0.3)', 1, 'rgba(96,90,74,0.5)');
  g.fillRect(100, 600, 760, 260);
  strokePts(g, [[130, 778], [470, 772], [700, 752], [790, 716]], 'rgba(255,255,255,0.6)', 3, 60);
  strokePts(g, [[130, 783], [470, 777], [700, 757], [790, 721]], 'rgba(96,90,74,0.4)', 3, 60);
  g.restore();
  // gunwale stripe
  fillPts(g, [...sheer, [812, 634], [742, 662], [640, 686], [480, 706], [300, 716], [137, 720]], '#16382b');
  // name and numbers
  g.fillStyle = '#16382b';
  g.font = 'bold 27px sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.save();
  g.translate(552, 742);
  g.rotate(-0.1);
  g.fillText('MN 4417 HP', 0, 0);
  g.restore();
  g.fillStyle = '#b8442a';
  g.font = 'italic 30px serif';
  g.fillText('Second Wind', 176, 762);
  // hail
  scatterDents(g, 9, 44, 160, 726, 760, 822, 5, 11, (x, y) => {
    if (y > 742 - (x - 552) * 0.1 - 26 && y < 748 - (x - 552) * 0.1 && x > 548 && x < 716) return false;
    if (x > 172 && x < 340 && y > 736 && y < 768) return false;
    return x < 700 || y < 800 - (x - 700) * 0.9;
  });
  // where she meets the water
  strokePts(g, [[156, 830], [180, 838], [724, 828], [752, 802]], 'rgba(18,44,34,0.8)', 4, 14);

  /* the dock, nearest us */
  const dockTop = 1000;
  const dockLip = 1104;
  g.fillStyle = '#17352a';
  g.fillRect(0, dockLip, DW, 100);
  for (const px of [96, 452, 808]) {
    rrect(g, px - 20, 930, 40, 280, 3, '#8a5a22');
    rrect(g, px - 20, 930, 12, 280, 3, 'rgba(255,220,160,0.16)');
    rrect(g, px - 25, 918, 50, 18, 5, '#b8442a');
  }
  fillPts(g, [[-10, dockTop], [910, dockTop], [910, dockLip], [-10, dockLip]], '#d9a24a');
  g.fillStyle = lin(g, 0, dockTop, 0, dockLip, 0, 'rgba(255,236,190,0.3)', 1, 'rgba(120,70,20,0.12)');
  g.fillRect(0, dockTop, DW, dockLip - dockTop);
  for (let i = -3; i <= 16; i++) {
    const xt = 450 + (i - 6.5) * 68;
    const xb = 450 + (i - 6.5) * 84;
    strokePts(g, [[xt, dockTop], [xb, dockLip]], '#b07e2e', 3);
    ell(g, xt + 22, dockTop + 14, 2.6, 2.2, '#8a5a22');
    ell(g, xb + 26, dockLip - 14, 3, 2.6, '#8a5a22');
  }
  g.fillStyle = '#a9742b';
  g.fillRect(0, dockLip, DW, 26);
  g.fillStyle = 'rgba(60,30,8,0.3)';
  g.fillRect(0, dockLip + 22, DW, 5);
  // lines ashore
  g.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[800, 630, 808, 926], [150, 700, 96, 926]]) {
    g.strokeStyle = '#eadfc8';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + 34, y0 + 120, x1 - 30, y1 - 150, x1, y1);
    g.stroke();
  }
  for (const px of [96, 808]) rrect(g, px - 27, 932, 54, 9, 4, '#eadfc8');
  // hailstones on the boards and in the water
  const r = rng(54);
  for (let i = 0; i < 15; i++) {
    const x = 20 + r() * 860;
    const y = dockTop + 16 + r() * (dockLip - dockTop - 30);
    const s = 5 + r() * 5;
    ell(g, x + 2, y + 3, s, s * 0.8, 'rgba(90,50,10,0.25)');
    ell(g, x, y, s, s * 0.9, '#ffffff');
    ell(g, x, y, s, s * 0.9, rad(g, x - s * 0.3, y - s * 0.3, s * 1.4, 0, 'rgba(255,255,255,0)', 1, 'rgba(150,170,170,0.5)'));
  }
  for (const [x, y] of [[250, 900], [560, 930], [690, 884], [60, 880]]) {
    g.strokeStyle = 'rgba(126,170,150,0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y + 3, 16, 4.5, 0, 0, TAU);
    g.stroke();
    ell(g, x, y, 5.5, 4.6, 'rgba(255,255,255,0.9)');
  }
}

const boatGlints = [...glintSpots(82, 14, 40, 430, 330, 640), ...glintSpots(83, 8, 0, 860, DW, 985)];

function boatWholeLive(g: Ctx, t: number): void {
  glints(g, t, boatGlints.slice(0, 14), '250,206,120');
  glints(g, t, boatGlints.slice(14), '170,206,186');
}

/* --- boat 2: the outboard ------------------------------------------------------------------ */

function boatMotorPaint(st: Stage): void {
  const g = st.g;
  const H = 356;
  lakeSky(g, H, 160, 120);
  farShore(g, H, 61, 1.25);
  lake(g, H + 3, 1200, 62, 160);
  const WL = 884;

  /* what is under the water: the leg, the gearcase, the propeller */
  g.save();
  g.globalAlpha = 0.42;
  fillPts(g, [[520, WL], [612, WL], [606, 1010], [540, 1010]], '#0e1f1a', 4);
  fillPts(g, [[450, 930], [700, 930], [700, 944], [450, 944]], '#0e1f1a', 6);
  fillPts(g, [[500, 1004, 26], [690, 1010, 26], [690, 1060, 26], [500, 1066, 26]], '#0e1f1a');
  fillPts(g, [[540, 1060], [600, 1060], [572, 1140]], '#0e1f1a', 8);
  ell(g, 716, 1034, 16, 62, '#0e1f1a', 0.2);
  ell(g, 716, 1034, 16, 62, '#0e1f1a', -0.9);
  g.restore();

  /* the stern of the boat */
  const gun = (x: number): number => 648 - x * 0.012;
  // inside: far gunwale, a seat back, the fuel tank
  fillPts(g, [[-10, 600], [470, 604], [476, gun(476)], [-10, gun(-10)]], '#8f8b7d');
  fillPts(g, [[-10, 592], [468, 598], [470, 610], [-10, 604]], '#1f4a39');
  rrect(g, 70, 536, 96, 110, 14, '#b8442a');
  rrect(g, 70, 536, 96, 26, 12, 'rgba(255,255,255,0.16)');
  rrect(g, 300, 592, 120, 60, 10, '#a93b22');
  rrect(g, 340, 580, 34, 16, 5, '#17211b');
  // hull side and transom corner
  fillPts(g, [[-10, gun(-10)], [470, gun(470)], [486, 660, 8], [460, WL + 6], [-10, WL + 10]], HULL);
  g.fillStyle = lin(g, 0, 650, 0, WL, 0, 'rgba(255,255,255,0.22)', 0.5, 'rgba(255,255,255,0)', 1, 'rgba(96,90,74,0.5)');
  g.fillRect(0, 640, 490, WL - 630);
  strokePts(g, [[-10, 792], [464, 786]], 'rgba(255,255,255,0.6)', 3);
  strokePts(g, [[-10, 798], [464, 792]], 'rgba(96,90,74,0.4)', 4);
  fillPts(g, [[440, gun(440)], [470, gun(470)], [486, 660, 8], [460, WL + 6], [432, WL + 6]], 'rgba(120,114,98,0.35)');
  for (let y = 690; y < WL - 10; y += 44) {
    ell(g, 452, y, 4, 4, 'rgba(96,92,80,0.6)');
    ell(g, 451, y - 1, 2, 2, 'rgba(255,255,255,0.8)');
  }
  scatterDents(g, 13, 16, 20, 690, 420, WL - 30, 10, 22);
  fillPts(g, [[-10, gun(-10) - 6], [474, gun(474) - 6], [488, 664], [478, 672], [-10, gun(-10) + 22]], '#16382b');
  strokePts(g, [[-10, WL + 8], [460, WL + 5]], 'rgba(18,44,34,0.8)', 5);

  /* the motor */
  // fuel line and cables, looping into the boat
  g.lineCap = 'round';
  g.strokeStyle = '#17211b';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(470, 590);
  g.bezierCurveTo(420, 640, 380, 560, 356, 590);
  g.stroke();
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(480, 570);
  g.bezierCurveTo(400, 520, 300, 600, 220, 610);
  g.stroke();
  // clamp bracket and leg
  fillPts(g, [[470, 632, 8], [560, 626, 8], [570, 760, 8], [480, 770, 8]], '#8d9892');
  fillPts(g, [[470, 632, 8], [560, 626, 8], [562, 650], [471, 656]], 'rgba(255,255,255,0.3)');
  ell(g, 512, 706, 13, 13, '#59635e');
  ell(g, 512, 706, 6, 6, '#c2cbc6');
  fillPts(g, [[516, 610], [618, 606], [614, WL + 4], [522, WL + 4]], lin(g, 516, 0, 618, 0, 0, '#2c3632', 0.4, '#3b4641', 1, '#1b2320'), 6);
  // cowl
  const cowl: number[][] = [[392, 596, 20], [384, 470, 60], [440, 316, 90], [640, 286, 80], [742, 366, 70], [752, 560, 40], [716, 610, 20]];
  fillPts(g, cowl, '#17211b');
  g.save();
  g.clip(smooth(cowl));
  g.fillStyle = lin(g, 380, 280, 620, 620, 0, 'rgba(120,150,140,0.5)', 0.3, 'rgba(60,84,76,0.2)', 0.6, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.35)');
  g.fillRect(360, 260, 420, 380);
  fillPts(g, [[430, 372, 30], [600, 322, 40], [690, 350, 20], [520, 392, 30]], 'rgba(255,255,255,0.13)');
  // pinstripe and band
  fillPts(g, [[370, 528], [770, 512], [770, 524], [370, 540]], '#f2b84b');
  fillPts(g, [[370, 546], [770, 530], [770, 620], [370, 620]], '#0e1512');
  // vents at the back
  for (let i = 0; i < 4; i++) rrect(g, 664, 362 + i * 22, 66, 9, 4, '#07100c');
  g.restore();
  g.fillStyle = '#f4eee1';
  g.font = 'italic bold 124px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.save();
  g.translate(548, 498);
  g.rotate(-0.04);
  g.fillText('60', 0, 0);
  g.restore();
  // a few hail dents and a crack in the cowl
  for (const [x, y, s] of [[470, 372, 15], [588, 330, 12], [682, 440, 13], [430, 470, 10]]) {
    ell(g, x, y - s * 0.2, s, s * 0.8, 'rgba(0,0,0,0.5)');
    g.strokeStyle = 'rgba(200,220,212,0.55)';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(x, y, s, s * 0.8, 0, 0.25, 2.5);
    g.stroke();
  }
  strokePts(g, [[622, 300], [636, 334], [626, 352], [648, 384]], 'rgba(230,240,236,0.5)', 2.4);
  // latch
  rrect(g, 728, 566, 30, 36, 6, '#8d9892');

  /* water round the leg */
  for (const [x, y, w] of [[566, WL + 2, 150], [566, WL + 14, 210], [540, WL + 30, 270], [300, WL + 20, 240], [160, WL + 36, 200]]) {
    g.strokeStyle = 'rgba(150,190,170,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(x, y, w / 2, 5, 0, 0, TAU);
    g.stroke();
  }
  // dock post, nearest us
  rrect(g, 800, 760, 74, 460, 4, '#8a5a22');
  rrect(g, 800, 760, 20, 460, 4, 'rgba(255,220,160,0.16)');
  rrect(g, 790, 742, 94, 28, 7, '#b8442a');
  g.strokeStyle = '#eadfc8';
  g.lineWidth = 9;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(798, 846 + i * 13);
    g.lineTo(876, 840 + i * 13);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(800, 852);
  g.bezierCurveTo(700, 820, 560, 700, 484, 664);
  g.lineWidth = 7;
  g.stroke();
}

const motorGlints = [...glintSpots(84, 12, 30, 400, 320, 620), ...glintSpots(85, 10, 0, 930, 780, 1180)];

function boatMotorLive(g: Ctx, t: number): void {
  glints(g, t, motorGlints.slice(0, 12), '250,206,120');
  glints(g, t, motorGlints.slice(12), '170,206,186');
}

/* ------------------------------------------------------------------ */
/* the house: the kitchen ceiling, the kitchen, the bathroom above it  */
/* ------------------------------------------------------------------ */

/** a soft-edged, wandering outline, the way water spreads through plaster */
function blob(cx: number, cy: number, rx: number, ry: number, seed: number, wob = 0.12, n = 44): number[][] {
  const r = rng(seed);
  const ph = [r() * TAU, r() * TAU, r() * TAU, r() * TAU];
  const am = [wob, wob * 0.7, wob * 0.5, wob * 0.3];
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    let k = 1;
    for (let j = 0; j < 4; j++) k += am[j] * Math.sin((j + 2) * a + ph[j]);
    out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return out;
}

/** the stain: rings of tea-brown, each with its tide line; sx, sy flatten it for perspective */
function ceilingStain(g: Ctx, cx: number, cy: number, s: number, sy: number, seed: number): void {
  const rings: [number, number, number, string, string, number][] = [
    [1, 0, 0, 'rgba(231,208,160,0.62)', 'rgba(170,122,62,0.6)', 5],
    [0.8, 8, 6, 'rgba(219,186,126,0.66)', 'rgba(150,100,48,0.55)', 4],
    [0.58, 16, 12, 'rgba(199,154,92,0.7)', 'rgba(132,84,38,0.6)', 4],
    [0.34, 26, 20, 'rgba(168,118,62,0.82)', 'rgba(104,62,26,0.7)', 3],
    [0.16, 32, 26, 'rgba(124,82,40,0.85)', 'rgba(84,50,20,0.6)', 2],
  ];
  rings.forEach(([k, dx, dy, fill, line, lw], i) => {
    const pts = blob(cx + dx * s, cy + dy * s * sy, 290 * s * k, 290 * s * k * sy, seed + i * 3, 0.1 + i * 0.012);
    fillPts(g, pts, fill, 50 * s);
    strokePts(g, pts, line, Math.max(1, lw * s), 50 * s, true);
  });
}

/* --- home 0: the stain, close ------------------------------------------------------------- */

const STAIN = { x: 548, y: 596, dripX: 580, dripY: 646 };

function homeCeilingPaint(st: Stage): void {
  const g = st.g;
  /* the ceiling, with daylight coming across it from the window */
  g.fillStyle = lin(g, 0, 200, 900, 1000, 0, '#fdfaf2', 0.55, '#f5efe1', 1, '#e9dfcb');
  g.fillRect(0, 0, DW, DH);

  /* the wall below, sage green, and the coving where they meet */
  const wy = (x: number): number => 968 + x * 0.085;
  fillPts(g, [[-10, wy(-10)], [910, wy(910)], [910, 1210], [-10, 1210]], lin(g, 0, 960, 0, 1200, 0, '#aab89c', 0.25, '#bcc8ae', 1, '#c6d0b8'));
  fillPts(g, [[-10, wy(-10) - 34], [910, wy(910) - 34], [910, wy(910) + 12], [-10, wy(-10) + 12]], '#f7f2e6');
  strokePts(g, [[-10, wy(-10) - 34], [910, wy(910) - 34]], 'rgba(120,104,70,0.22)', 3);
  strokePts(g, [[-10, wy(-10) - 12], [910, wy(910) - 12]], 'rgba(120,104,70,0.16)', 2);
  strokePts(g, [[-10, wy(-10) + 13], [910, wy(910) + 13]], 'rgba(60,70,40,0.3)', 4);
  // the top of the tall cupboard, in the corner of the frame
  fillPts(g, [[-10, 1096], [330, 1126], [330, 1210], [-10, 1210]], '#2b5f4a');
  fillPts(g, [[-10, 1078], [346, 1110], [346, 1130], [-10, 1098]], '#1f4a39');
  strokePts(g, [[-10, 1078], [346, 1110]], 'rgba(255,255,255,0.2)', 2);

  /* the ceiling light */
  const lx = 232;
  const ly = 292;
  g.save();
  g.globalCompositeOperation = 'multiply';
  glow(g, lx + 16, ly + 26, 250, '168,140,96', 0.3);
  g.restore();
  ell(g, lx, ly, 104, 82, '#a97a2c');
  ell(g, lx, ly - 3, 100, 78, '#d0a044');
  ell(g, lx + 4, ly + 8, 84, 64, '#b9872f');
  ell(g, lx + 6, ly + 14, 80, 60, rad(g, lx - 10, ly, 96, 0, '#fffdf0', 0.6, '#fbeec6', 1, '#eed39a'));
  ell(g, lx + 10, ly + 34, 11, 9, '#b9872f');
  ell(g, lx + 8, ly + 32, 5, 4, '#f3d58e');
  g.save();
  g.globalCompositeOperation = 'screen';
  glow(g, lx + 6, ly + 14, 330, '255,222,150', 0.42);
  g.restore();

  /* the stain */
  ceilingStain(g, STAIN.x, STAIN.y, 1, 0.74, 301);
  // two smaller ones, where it found other ways through
  for (const [x, y, s, seed] of [[270, 730, 0.3, 340], [806, 452, 0.22, 360]]) ceilingStain(g, x, y, s, 0.74, seed);
  // the paint has bellied where the water sits behind it
  ell(g, STAIN.dripX - 4, STAIN.dripY - 14, 54, 26, 'rgba(92,56,22,0.28)');
  ell(g, STAIN.dripX - 8, STAIN.dripY - 20, 50, 23, rad(g, STAIN.dripX - 24, STAIN.dripY - 30, 62, 0, 'rgba(196,150,88,0.9)', 1, 'rgba(150,102,50,0.9)'));
  ell(g, STAIN.dripX - 26, STAIN.dripY - 28, 15, 5, 'rgba(255,240,206,0.4)', -0.25);
  const crack = (pts: number[][], w: number): void => {
    strokePts(g, pts, 'rgba(84,50,20,0.7)', w);
    strokePts(g, pts.map((p) => [p[0] + 2, p[1] + 3]), 'rgba(255,255,255,0.5)', w * 0.6);
  };
  crack([[604, 600], [660, 566], [690, 572], [756, 528], [790, 534]], 2.6);
  crack([[540, 634], [486, 664], [470, 700], [420, 716]], 2.4);
  crack([[660, 566], [668, 520], [700, 492]], 1.8);
  crack([[600, 668], [640, 706], [636, 742]], 1.8);
  // a flake of paint, curling away
  fillPts(g, [[462, 700], [500, 690], [492, 730]], 'rgba(60,34,10,0.3)', 3);
  fillPts(g, [[456, 692], [496, 682], [484, 720]], '#fbf6ea', 3);
  strokePts(g, [[456, 692], [496, 682]], 'rgba(120,84,40,0.5)', 1.6);
  // wet shine at the centre
  ell(g, STAIN.dripX, STAIN.dripY - 2, 9, 5, 'rgba(92,56,22,0.75)');
}

function homeCeilingLive(g: Ctx, t: number, flash: boolean): void {
  const T = 2100;
  const p = flash ? 0.64 : (t % T) / T;
  const x = STAIN.dripX;
  const y0 = STAIN.dripY;
  g.save();
  if (p < 0.5) {
    // gathering
    const k = p / 0.5;
    const r = 4 + 8 * k;
    ell(g, x, y0 + r * 0.9, r * 0.82, r * 1.15, 'rgba(142,98,48,0.92)');
    ell(g, x - r * 0.25, y0 + r * 0.6, r * 0.22, r * 0.34, 'rgba(255,248,226,0.8)');
  } else {
    // falling, faster and faster, down the frame
    const k = (p - 0.5) / 0.5;
    const y = y0 + 18 + k * k * 720;
    const len = 16 + k * 26;
    g.fillStyle = 'rgba(142,98,48,0.9)';
    g.beginPath();
    g.moveTo(x, y - len);
    g.bezierCurveTo(x + 11, y - len * 0.2, x + 10, y + 8, x, y + 9);
    g.bezierCurveTo(x - 10, y + 8, x - 11, y - len * 0.2, x, y - len);
    g.fill();
    ell(g, x - 3, y - 1, 2.4, 4.4, 'rgba(255,248,226,0.85)');
    ell(g, x, y0 + 5, 5, 4, 'rgba(142,98,48,0.9)');
  }
  g.restore();
}

/* --- home 1: the kitchen ------------------------------------------------------------------- */

const KITCHEN = { dripX: 508, top: 168, water: 792 };

function homeKitchenPaint(st: Stage): void {
  const g = st.g;
  const SAGE = '#c2ccb0';
  const VP: V2 = [450, 540];
  const ray = (x: number, y: number, tx: number): V2 => [tx, VP[1] + ((y - VP[1]) * (tx - VP[0])) / (x - VP[0])];
  const L = 130;
  const R = 770;
  const T = 270;
  const B = 800;

  /* the shell of the room */
  const tl = ray(L, T, 0);
  const tr = ray(R, T, 900);
  const bl = ray(L, B, 0);
  const br = ray(R, B, 900);
  fillPts(g, [[0, 0], [900, 0], tr, [R, T], [L, T], tl], lin(g, 0, 0, 0, T, 0, '#f1eadb', 1, '#fbf7ee'));
  fillPts(g, [tl, [L, T], [L, B], bl], lin(g, 0, 0, L, 0, 0, '#a9b598', 1, '#b7c2a5'));
  fillPts(g, [tr, [R, T], [R, B], br], lin(g, R, 0, 900, 0, 0, '#b3bea1', 1, '#a3af92'));
  g.fillStyle = lin(g, 0, T, 0, B, 0, '#cdd6bc', 1, SAGE);
  g.fillRect(L, T, R - L, B - T);
  // floor boards, running away from us
  fillPts(g, [[L, B], [R, B], br, [900, 1200], [0, 1200], bl], lin(g, 0, B, 0, 1200, 0, '#b98a54', 1, '#c99a62'));
  g.save();
  g.clip(smooth([[L, B], [R, B], br, [900, 1200], [0, 1200], bl]));
  for (let i = -14; i <= 14; i++) {
    const xb = 450 + i * 118;
    const xt = VP[0] + ((xb - VP[0]) * (B - VP[1])) / (1200 - VP[1]);
    strokePts(g, [[xt, B], [xb, 1200]], 'rgba(96,58,24,0.34)', 2.5);
  }
  const rf = rng(15);
  for (let i = 0; i < 16; i++) {
    const y = B + 10 + Math.pow(rf(), 1.4) * 380;
    const k = (y - VP[1]) / (1200 - VP[1]);
    const col = Math.floor(rf() * 16) - 8;
    const x0 = VP[0] + (col * 118 - 0) * k;
    strokePts(g, [[x0, y], [x0 + 118 * k, y]], 'rgba(96,58,24,0.3)', 2);
  }
  g.restore();
  // edges of the room
  strokePts(g, [tl, [L, T], [R, T], tr], 'rgba(96,104,74,0.35)', 3);
  strokePts(g, [[L, T], [L, B]], 'rgba(96,104,74,0.3)', 3);
  strokePts(g, [[R, T], [R, B]], 'rgba(96,104,74,0.3)', 3);

  /* the stain on the ceiling, and the light fitting beside it */
  ceilingStain(g, KITCHEN.dripX - 14, 132, 0.56, 0.3, 301);
  ell(g, KITCHEN.dripX, KITCHEN.top - 6, 14, 6, 'rgba(110,70,30,0.85)');
  const px = 214;
  ell(g, px, 40, 40, 11, '#b9872f');
  ell(g, px, 36, 40, 11, '#d0a044');
  g.fillStyle = '#3b3a30';
  g.fillRect(px - 2.5, 40, 5, 150);
  fillPts(g, [[px - 20, 184, 8], [px + 20, 184, 8], [px + 118, 282, 12], [px - 118, 282, 12]], '#f2b84b');
  fillPts(g, [[px - 20, 184, 8], [px + 2, 184], [px - 52, 282], [px - 118, 282, 12]], 'rgba(255,240,200,0.3)');
  ell(g, px, 282, 118, 16, '#c9902e');
  ell(g, px, 285, 100, 11, '#fff3c8');
  g.save();
  g.globalCompositeOperation = 'screen';
  glow(g, px, 300, 230, '255,226,160', 0.3);
  g.restore();

  /* window on the back wall: pines and the lake */
  const wx = 318;
  const wyy = 330;
  const ww = 250;
  const wh = 258;
  rrect(g, wx - 16, wyy - 16, ww + 32, wh + 32, 4, '#fbf6ea');
  g.save();
  g.beginPath();
  g.rect(wx, wyy, ww, wh);
  g.clip();
  g.fillStyle = lin(g, 0, wyy, 0, wyy + wh, 0, '#c9dcd6', 0.6, '#f2ecd9', 1, '#f6eedc');
  g.fillRect(wx, wyy, ww, wh);
  ell(g, wx + 186, wyy + 104, 24, 24, '#f2b84b');
  fillPts(g, [[wx, wyy + 176], [wx + 90, wyy + 160], [wx + 180, wyy + 170], [wx + ww, wyy + 158], [wx + ww, wyy + wh], [wx, wyy + wh]], '#8aa896', 30);
  g.fillStyle = '#3f725f';
  g.fillRect(wx, wyy + 196, ww, 70);
  const rw = rng(19);
  for (const [tx, th, tw] of [[wx + 26, 190, 76], [wx + 92, 130, 54], [wx + 150, 104, 44], [wx + 226, 170, 70]]) pine(g, tx, wyy + wh + 6, th, tw, th > 150 ? '#1f4a39' : '#2b5f4a', rw);
  g.restore();
  g.fillStyle = '#fbf6ea';
  g.fillRect(wx + ww / 2 - 5, wyy, 10, wh);
  g.fillRect(wx, wyy + wh / 2 - 5, ww, 10);
  rrect(g, wx - 26, wyy + wh + 12, ww + 52, 16, 3, '#fbf6ea');
  g.fillStyle = 'rgba(80,90,60,0.25)';
  g.fillRect(wx - 22, wyy + wh + 28, ww + 44, 5);
  // a short curtain
  const scallop = new Path2D();
  scallop.moveTo(wx - 22, wyy - 22);
  scallop.lineTo(wx + ww + 22, wyy - 22);
  scallop.lineTo(wx + ww + 22, wyy + 30);
  for (let i = 0; i < 7; i++) {
    const x1 = wx + ww + 22 - ((ww + 44) / 7) * (i + 1);
    const x0 = x1 + (ww + 44) / 7;
    scallop.quadraticCurveTo((x0 + x1) / 2, wyy + 62, x1, wyy + 30);
  }
  scallop.closePath();
  g.fillStyle = '#b8442a';
  g.fill(scallop);
  g.save();
  g.clip(scallop);
  for (let x = wx - 22; x < wx + ww + 30; x += 24) {
    g.fillStyle = 'rgba(244,238,225,0.5)';
    g.fillRect(x, wyy - 22, 7, 90);
  }
  g.restore();
  g.fillStyle = '#6b4a24';
  g.fillRect(wx - 34, wyy - 28, ww + 68, 7);
  // a pot of herbs on the sill
  fillPts(g, [[wx + 30, wyy + wh - 20], [wx + 70, wyy + wh - 20], [wx + 64, wyy + wh + 12], [wx + 36, wyy + wh + 12]], '#a8603a', 3);
  for (const [dx, dy, rr] of [[38, -34, 14], [56, -42, 16], [50, -22, 14], [66, -28, 12], [32, -22, 10]]) ell(g, wx + dx, wyy + wh + dy, rr, rr, dx % 4 === 0 ? '#3d7a5c' : '#2b5f4a');

  /* a clock, and wall cupboards */
  ell(g, 214, 452, 44, 44, '#17211b');
  ell(g, 214, 452, 38, 38, '#fbf6ea');
  strokePts(g, [[214, 452], [214, 426]], '#17211b', 4);
  strokePts(g, [[214, 452], [232, 462]], '#17211b', 4);
  ell(g, 214, 452, 4, 4, '#b8442a');
  rrect(g, 612, 316, 158, 214, 3, '#1f4a39');
  for (const cx of [616, 693]) {
    rrect(g, cx, 320, 73, 206, 3, '#2b5f4a');
    strokePts(g, [[cx + 10, 332], [cx + 63, 332], [cx + 63, 514], [cx + 10, 514]], 'rgba(255,255,255,0.14)', 2, 0, true);
  }
  ell(g, 682, 470, 5, 5, '#f2b84b');
  ell(g, 700, 470, 5, 5, '#f2b84b');
  g.fillStyle = 'rgba(60,70,40,0.25)';
  g.fillRect(612, 530, 158, 8);

  /* worktop and cupboards under it */
  g.fillStyle = '#1f4a39';
  g.fillRect(L, 634, R - L, B - 634);
  for (let x = L + 6; x < R - 10; x += 107) {
    rrect(g, x, 644, 96, 134, 3, '#2b5f4a');
    strokePts(g, [[x + 10, 656], [x + 86, 656], [x + 86, 766], [x + 10, 766]], 'rgba(255,255,255,0.12)', 2, 0, true);
    ell(g, x + 82, 668, 5, 5, '#f2b84b');
  }
  g.fillStyle = '#0f2a20';
  g.fillRect(L, B - 16, R - L, 16);
  g.fillStyle = '#d7a868';
  g.fillRect(L, 612, R - L, 14);
  g.fillStyle = '#a97a40';
  g.fillRect(L, 626, R - L, 9);
  // tap, kettle, a jar of spoons
  g.strokeStyle = '#b4beb8';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(444, 612);
  g.lineTo(444, 566);
  g.quadraticCurveTo(444, 536, 416, 540);
  g.lineTo(404, 552);
  g.stroke();
  rrect(g, 432, 600, 24, 12, 3, '#8f9892');
  fillPts(g, [[648, 612], [652, 566, 16], [708, 566, 16], [712, 612]], '#b8442a', 4);
  ell(g, 680, 566, 20, 7, '#8f3320');
  ell(g, 680, 560, 6, 6, '#17211b');
  strokePts(g, [[654, 578], [636, 570], [630, 580]], '#b8442a', 8);
  g.strokeStyle = '#17211b';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(680, 566, 26, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  rrect(g, 560, 574, 34, 38, 5, '#f4eee1');
  for (const [dx, dh] of [[-8, 40], [0, 54], [9, 46]]) strokePts(g, [[577 + dx * 0.4, 578], [577 + dx, 578 - dh]], '#a97a40', 4);
  // a tea towel on a cupboard door
  rrect(g, 250, 640, 44, 70, 3, '#f4eee1');
  g.fillStyle = '#b8442a';
  g.fillRect(250, 686, 44, 5);
  g.fillRect(250, 696, 44, 5);

  /* daylight falling in */
  g.save();
  g.globalCompositeOperation = 'screen';
  glow(g, wx + ww / 2, wyy + wh / 2, 420, '255,246,220', 0.28);
  fillPts(g, [[300, 806], [560, 806], [700, 1010], [270, 1010]], 'rgba(255,240,200,0.16)');
  g.restore();

  /* the table, the bucket under the drip */
  const tb = { fy: 846, ny: 962, fx0: 226, fx1: 674, nx0: 140, nx1: 760 };
  // shadow on the floor
  fillPts(g, [[tb.nx0 - 10, 1160], [tb.nx1 + 10, 1160], [tb.nx1 - 40, 1050], [tb.nx0 + 40, 1050]], 'rgba(60,34,10,0.22)', 30);
  for (const x of [262, 622]) rrect(g, x, 880, 20, 232, 3, '#8d6032');
  for (const x of [156, 716]) rrect(g, x, 990, 28, 230, 3, '#a97a40');
  fillPts(g, [[tb.nx0, tb.ny], [tb.nx1, tb.ny], [tb.nx1, tb.ny + 40], [tb.nx0, tb.ny + 40]], '#a97a40', 3);
  fillPts(g, [[tb.nx0 + 16, tb.ny + 40], [tb.nx1 - 16, tb.ny + 40], [tb.nx1 - 16, tb.ny + 64], [tb.nx0 + 16, tb.ny + 64]], '#8d6032');
  fillPts(g, [[tb.fx0, tb.fy], [tb.fx1, tb.fy], [tb.nx1, tb.ny], [tb.nx0, tb.ny]], lin(g, 0, tb.fy, 0, tb.ny, 0, '#d9ab6c', 1, '#cf9c5c'), 4);
  g.save();
  g.clip(smooth([[tb.fx0, tb.fy], [tb.fx1, tb.fy], [tb.nx1, tb.ny], [tb.nx0, tb.ny]], 4));
  for (let i = 1; i < 6; i++) {
    const y = tb.fy + ((tb.ny - tb.fy) * i) / 6;
    strokePts(g, [[100, y], [800, y]], 'rgba(120,74,30,0.2)', 2);
  }
  // water that missed the bucket
  fillPts(g, blob(440, 918, 130, 20, 402, 0.16), 'rgba(96,60,26,0.3)', 20);
  fillPts(g, blob(440, 916, 128, 19, 402, 0.16), 'rgba(214,232,230,0.5)', 20);
  fillPts(g, blob(410, 912, 60, 6, 403, 0.2), 'rgba(255,255,255,0.6)', 8);
  fillPts(g, blob(610, 932, 44, 8, 404, 0.14), 'rgba(96,60,26,0.3)', 10);
  fillPts(g, blob(610, 930, 43, 7.5, 404, 0.14), 'rgba(214,232,230,0.5)', 10);
  g.restore();
  // a folded towel
  fillPts(g, [[300, 874, 8], [404, 870, 8], [416, 908, 8], [292, 914, 8]], '#f4eee1');
  fillPts(g, [[296, 900], [414, 894], [416, 908, 8], [292, 914, 8]], '#ddd3bd');
  for (const o of [0, 12]) fillPts(g, [[318 + o, 873], [326 + o, 872.6], [334 + o, 912], [326 + o, 912.4]], '#2b5f4a');
  // the bucket
  const bx = KITCHEN.dripX;
  ell(g, bx + 10, 912, 70, 14, 'rgba(70,40,12,0.3)');
  fillPts(g, [[bx - 68, 780], [bx + 68, 780], [bx + 52, 904, 12], [bx - 52, 904, 12]], lin(g, bx - 68, 0, bx + 68, 0, 0, '#cf5a3a', 0.3, '#b8442a', 1, '#8d2f1a'));
  ell(g, bx, 904, 52, 12, '#8d2f1a');
  fillPts(g, [[bx - 62, 822], [bx + 62, 822], [bx + 60, 834], [bx - 60, 834]], 'rgba(255,255,255,0.14)');
  ell(g, bx, 780, 68, 17, '#d96a4a');
  ell(g, bx, 782, 60, 13, '#6f2413');
  ell(g, bx, KITCHEN.water, 55, 10, '#7fa3a0');
  ell(g, bx - 16, KITCHEN.water - 2, 22, 3.4, 'rgba(255,255,255,0.5)');
  g.strokeStyle = '#c9cfc9';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(bx - 68, 782);
  g.bezierCurveTo(bx - 74, 880, bx + 74, 880, bx + 68, 782);
  g.stroke();

  /* a chair, pushed back from the table */
  for (const x of [34, 150]) rrect(g, x, 820, 20, 400, 6, '#16382b');
  for (const y of [836, 892, 948]) rrect(g, 30, y, 144, 26, 8, '#1f4a39');
  for (const y of [836, 892, 948]) rrect(g, 30, y, 144, 7, 4, 'rgba(255,255,255,0.12)');
}

function homeKitchenLive(g: Ctx, t: number, flash: boolean): void {
  const T = 1700;
  const p = flash ? 0.52 : (t % T) / T;
  const x = KITCHEN.dripX;
  const fall = 0.62;
  g.save();
  if (p < fall) {
    const k = p / fall;
    const y = KITCHEN.top + k * k * (KITCHEN.water - 14 - KITCHEN.top);
    const len = 8 + k * 16;
    g.fillStyle = 'rgba(120,150,150,0.95)';
    g.beginPath();
    g.moveTo(x, y - len);
    g.bezierCurveTo(x + 6, y - len * 0.2, x + 6, y + 5, x, y + 6);
    g.bezierCurveTo(x - 6, y + 5, x - 6, y - len * 0.2, x, y - len);
    g.fill();
    ell(g, x - 1.6, y - 1, 1.5, 3, 'rgba(255,255,255,0.9)');
  } else {
    // it lands: a ring opens on the water
    const k = (p - fall) / (1 - fall);
    g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(x, KITCHEN.water, 8 + k * 40, 1.6 + k * 7, 0, 0, TAU);
    g.stroke();
    if (k < 0.4) {
      const up = Math.sin((k / 0.4) * Math.PI) * 16;
      ell(g, x - 8, KITCHEN.water - 6 - up, 2.4, 2.4, 'rgba(230,244,244,0.9)');
      ell(g, x + 9, KITCHEN.water - 4 - up * 0.8, 2, 2, 'rgba(230,244,244,0.9)');
    }
  }
  g.restore();
}

/* --- home 2: the bathroom floor upstairs --------------------------------------------------- */

const bathCam = (): Proj => makeCam([0.1, 1.5, 0.3], [1.25, 0.12, -0.02], 930, 450, 640);
const BATH_VALVE: V3 = [1.97, 0.2, -0.36];

function homeBathPaint(st: Stage): void {
  const g = st.g;
  const pr = bathCam();
  const G = (x: number, z: number): V2 => pr([x, 0, z]);
  const WALL = 2.0;

  /* wall: paint above, a skirting board */
  g.fillStyle = lin(g, 0, 0, 0, 420, 0, '#b4c9c2', 1, '#c6d6cf');
  g.fillRect(0, 0, DW, DH);

  /* floor: small square tiles, cream and sage */
  fillPts(g, [G(WALL, -3), G(WALL, 3), [DW + 900, DH + 900], [-900, DH + 900]], '#ece5d3');
  const TS = 0.2;
  for (let i = -1; i < 10; i++) {
    for (let j = -9; j < 9; j++) {
      if ((i + j) % 2 === 0) continue;
      const x0 = WALL - (i + 1) * TS;
      const x1 = WALL - i * TS;
      if (x0 < 0.05) continue;
      fillPts(g, [G(x1, j * TS), G(x1, (j + 1) * TS), G(x0, (j + 1) * TS), G(x0, j * TS)], '#c9d3bb');
    }
  }
  g.lineCap = 'butt';
  for (let i = 0; i < 10; i++) {
    const x = WALL - i * TS;
    if (x < 0.25) continue;
    strokePts(g, [G(x, -3), G(x, 3)], 'rgba(150,146,128,0.7)', 1.2 + i * 0.36);
  }
  for (let j = -9; j <= 9; j++) strokePts(g, [G(WALL, j * TS), G(0.3, j * TS)], 'rgba(150,146,128,0.7)', 2.4);
  // light from the window, across the floor
  g.fillStyle = lin(g, 0, 0, 900, 0, 0, 'rgba(255,250,232,0.3)', 0.6, 'rgba(255,250,232,0)', 1, 'rgba(60,60,40,0.12)');
  g.fillRect(0, 0, DW, DH);
  // the wall again, over the far edge of the floor
  const w0 = pr([WALL, 0, -3]);
  const w1 = pr([WALL, 0, 3]);
  fillPts(g, [[-20, -20], [920, -20], [920, w1[1]], w1, w0, [-20, w0[1]]], lin(g, 0, 0, 0, 380, 0, '#aac1ba', 1, '#c2d3cc'));
  fillPts(g, [pr([WALL, 0.14, -3]), pr([WALL, 0.14, 3]), w1, w0], '#f7f3e9');
  strokePts(g, [pr([WALL, 0.14, -3]), pr([WALL, 0.14, 3])], 'rgba(90,110,104,0.4)', 3);
  strokePts(g, [w0, w1], 'rgba(90,96,80,0.5)', 4);

  /* the plunger that lives in the corner */
  const p0 = pr([1.86, 0, -0.96]);
  const p1 = pr([1.86, 0.13, -0.96]);
  const p2 = pr([1.87, 0.62, -0.97]);
  ell(g, p0[0] + 14, p0[1] + 2, 44, 13, 'rgba(70,70,50,0.2)');
  strokePts(g, [p1, p2], '#c79f66', 12);
  strokePts(g, [[p1[0] - 3, p1[1]], [p2[0] - 3, p2[1]]], 'rgba(255,240,200,0.4)', 3);
  fillPts(g, [[p0[0] - 38, p0[1]], [p1[0] - 12, p1[1] - 6, 8], [p1[0] + 12, p1[1] - 6, 8], [p0[0] + 38, p0[1]]], '#b8442a', 4);
  ell(g, p0[0], p0[1], 38, 9, '#a93b22');
  ell(g, p1[0] - 8, p1[1] + 10, 8, 14, 'rgba(255,255,255,0.16)', 0.5);

  /* the lavatory */
  const TZ = 0.16;
  const W = '#f8f6f0';
  const SH = '#d6d2c6';
  const oval = (cx: number, y: number, rx: number, rz: number, n = 30): number[][] => {
    const out: number[][] = [];
    for (let i = 0; i < n; i++) out.push(pr([cx + Math.cos((i / n) * TAU) * rx, y, TZ + Math.sin((i / n) * TAU) * rz]));
    return out;
  };
  // shadow on the floor
  fillPts(g, oval(1.52, 0, 0.3, 0.26).map((p) => [p[0] + 22, p[1] + 4]), 'rgba(70,70,50,0.16)', 20);
  // the foot runs back to the wall under the cistern
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    fillPts(g, oval(1.78, mix(0, 0.4, k), 0.16, mix(0.1, 0.13, k)), mixHex(SH, W, 0.2 + 0.6 * k), 4);
  }
  // cistern against the wall
  const cz0 = TZ - 0.25;
  const cz1 = TZ + 0.25;
  fillPts(g, [pr([1.78, 0.8, cz0]), pr([1.78, 0.8, cz1]), pr([1.8, 0.4, cz1]), pr([1.8, 0.4, cz0])], lin(g, 0, pr([1.78, 0.8, 0])[1], 0, pr([1.8, 0.4, 0])[1], 0, W, 1, SH), 8);
  fillPts(g, [pr([1.76, 0.82, cz0 - 0.015]), pr([1.76, 0.82, cz1 + 0.015]), pr([WALL, 0.82, cz1 + 0.015]), pr([WALL, 0.82, cz0 - 0.015])], '#fffefa', 8);
  strokePts(g, [pr([1.76, 0.82, cz0 - 0.015]), pr([1.76, 0.82, cz1 + 0.015])], 'rgba(120,116,100,0.4)', 3);
  const lv = pr([1.775, 0.72, cz0 + 0.07]);
  rrect(g, lv[0] - 6, lv[1] - 6, 46, 12, 6, '#b4beb8');
  ell(g, lv[0], lv[1], 9, 9, '#cfd6d1');
  // pan: a stack of ovals from the foot to the rim
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    const e = k * k * (3 - 2 * k);
    fillPts(g, oval(mix(1.56, 1.48, e), mix(0.0, 0.4, k), mix(0.17, 0.25, e), mix(0.1, 0.185, e)), mixHex(SH, W, 0.25 + 0.75 * k), 4);
  }
  strokePts(g, oval(1.56, 0, 0.17, 0.1), 'rgba(110,106,90,0.5)', 3, 4, true);
  // seat and lid, closed
  fillPts(g, oval(1.47, 0.42, 0.27, 0.2), '#e7e3d8', 4);
  fillPts(g, oval(1.47, 0.44, 0.265, 0.195), '#fffefa', 4);
  fillPts(g, oval(1.45, 0.445, 0.2, 0.14), rad(g, pr([1.4, 0.445, TZ - 0.04])[0], pr([1.4, 0.445, TZ])[1], 150, 0, 'rgba(255,255,255,1)', 1, 'rgba(232,228,216,1)'), 4);
  strokePts(g, oval(1.47, 0.44, 0.265, 0.195), 'rgba(120,116,100,0.3)', 2, 4, true);
  for (const dz of [-0.11, 0.11]) {
    const b = pr([1.6, 0.02, TZ + dz * 1.2]);
    ell(g, b[0], b[1], 8, 6, '#fffefa');
    ell(g, b[0], b[1] + 2, 8, 5, 'rgba(120,116,100,0.25)');
  }

  /* the supply: a stop valve on the wall and a braided line up to the cistern */
  const v = pr(BATH_VALVE);
  ell(g, v[0], v[1], 24, 22, '#c9d0cb');
  ell(g, v[0], v[1], 24, 22, rad(g, v[0] - 8, v[1] - 8, 30, 0, 'rgba(255,255,255,0.8)', 1, 'rgba(120,130,124,0.4)'));
  const v2 = pr([1.9, 0.2, -0.36]);
  strokePts(g, [v, v2], '#aab4ae', 16);
  ell(g, v2[0], v2[1], 14, 14, '#8f9892');
  rrect(g, v2[0] - 22, v2[1] - 30, 44, 12, 5, '#b8442a');
  const c0 = pr([1.9, 0.26, -0.34]);
  const c1 = pr([1.84, 0.4, -0.02]);
  g.strokeStyle = '#9ba6a0';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(c0[0], c0[1]);
  g.bezierCurveTo(c0[0] - 30, c0[1] - 90, c1[0] - 80, c1[1] + 60, c1[0], c1[1]);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3;
  g.setLineDash([5, 6]);
  g.beginPath();
  g.moveTo(c0[0], c0[1]);
  g.bezierCurveTo(c0[0] - 30, c0[1] - 90, c1[0] - 80, c1[1] + 60, c1[0], c1[1]);
  g.stroke();
  g.setLineDash([]);
  // where it let go: water down the wall and the skirting
  const sp: V2 = [c0[0] - 20, c0[1] - 56];
  const sf = pr([WALL - 0.005, 0, BATH_VALVE[2] - 0.02]);
  fillPts(g, [[sp[0] - 9, sp[1]], [sp[0] + 9, sp[1]], [sf[0] + 26, sf[1]], [sf[0] - 30, sf[1]]], 'rgba(70,112,116,0.3)', 6);
  ell(g, sp[0], sp[1], 9, 10, '#4f5a55');
  for (const [dx, dy, r] of [[-16, 10, 3], [12, 22, 2.4], [-6, 34, 2.8], [18, 4, 2]]) ell(g, sp[0] + dx, sp[1] + dy, r, r * 1.3, 'rgba(120,160,164,0.9)');

  /* the water on the floor: one sheet, spreading from under the valve */
  const shore: number[][] = [[1.985, -0.74], [1.985, -0.12], [1.72, -0.06], [1.42, -0.2], [1.2, 0.06], [0.86, 0.26], [0.56, 0.12], [0.44, -0.34], [0.52, -0.84], [0.84, -1.12], [1.24, -1.0], [1.5, -0.86], [1.74, -0.98]];
  const pool = smooth(shore.map((p) => G(p[0], p[1])), 90);
  g.save();
  g.clip(pool);
  g.fillStyle = 'rgba(98,140,146,0.3)';
  g.fillRect(0, 0, DW, DH);
  // the window, lying in it
  fillPts(g, [G(1.56, -0.88), G(1.56, -0.66), G(0.7, -0.78), G(0.7, -1.04)], 'rgba(255,255,255,0.4)');
  fillPts(g, [G(1.56, -0.62), G(1.56, -0.4), G(0.7, -0.48), G(0.7, -0.74)], 'rgba(255,255,255,0.4)');
  // the pan, lying in it too
  fillPts(g, oval(1.56, -0.34, 0.2, 0.12), 'rgba(250,250,244,0.3)', 4);
  g.restore();
  g.strokeStyle = 'rgba(66,104,108,0.5)';
  g.lineWidth = 3;
  g.stroke(pool);
  g.save();
  g.clip(pool);
  g.translate(0, -5);
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 3;
  g.stroke(pool);
  g.restore();
  // a few drops beyond its edge
  for (const [x, z, r] of [[0.4, 0.3, 10], [0.36, -0.7, 7], [0.62, 0.44, 6]]) {
    const d = G(x, z);
    ell(g, d[0], d[1], r * 1.7, r, 'rgba(98,140,146,0.34)');
    ell(g, d[0] - r * 0.3, d[1] - r * 0.25, r * 0.6, r * 0.25, 'rgba(255,255,255,0.7)');
  }

  /* a towel, thrown down to stop it spreading */
  const corner: number[][] = [[1.0, 0.06], [1.03, 0.32], [0.95, 0.56], [0.74, 0.62], [0.52, 0.55], [0.45, 0.3], [0.5, 0.07], [0.74, 0.0]];
  const tw = corner.map((p) => G(p[0], p[1]));
  fillPts(g, tw.map((p) => [p[0] + 9, p[1] + 14]), 'rgba(60,60,40,0.24)', 50);
  fillPts(g, tw, '#2b5f4a', 50);
  g.save();
  g.clip(smooth(tw, 50));
  for (const [z, w] of [[0.44, 0.04], [0.51, 0.016]]) fillPts(g, [G(1.2, z), G(1.2, z + w), G(0.3, z + w - 0.03), G(0.3, z - 0.03)], '#f4eee1');
  // folds
  fillPts(g, [G(1.06, 0.0), G(0.98, 0.2), G(0.72, 0.24), G(0.66, 0.0)], 'rgba(8,28,20,0.3)', 30);
  fillPts(g, [G(0.8, 0.26), G(0.78, 0.66), G(0.7, 0.66), G(0.64, 0.3)], 'rgba(255,255,255,0.1)', 20);
  fillPts(g, [G(0.62, 0.02), G(0.66, 0.26), G(0.44, 0.34), G(0.4, 0.06)], 'rgba(255,255,255,0.08)', 30);
  strokePts(g, [G(0.98, 0.2), G(0.72, 0.24), G(0.64, 0.3), G(0.5, 0.42)], 'rgba(8,28,20,0.4)', 3, 30);
  // the wet edge, where it lies in the water
  fillPts(g, [G(1.2, -0.1), G(1.04, 0.12), G(0.84, 0.16), G(0.8, -0.1)], 'rgba(6,22,16,0.4)', 30);
  g.restore();
  // fringe at the striped end
  for (let i = 0; i < 8; i++) {
    const a = G(0.93 - i * 0.05, 0.585 + i * 0.004);
    strokePts(g, [a, [a[0] + 5, a[1] + 12]], '#f4eee1', 2.4);
  }
}

function homeBathLive(g: Ctx, t: number, flash: boolean): void {
  const pr = bathCam();
  const top = pr([BATH_VALVE[0] - 0.07, 0.17, BATH_VALVE[2]]);
  const floor = pr([BATH_VALVE[0] - 0.07, 0, BATH_VALVE[2]]);
  const T = 1500;
  const p = flash ? 0.3 : (t % T) / T;
  const fall = 0.5;
  g.save();
  if (p < fall) {
    const k = p / fall;
    const y = top[1] + k * k * (floor[1] - top[1]);
    ell(g, top[0], y, 4.4, 6.5, 'rgba(120,160,164,0.95)');
    ell(g, top[0] - 1.4, y - 1.5, 1.4, 2.4, 'rgba(255,255,255,0.9)');
  }
  for (const off of [0, 0.5]) {
    const k = (p + 1 - fall + off) % 1;
    g.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
    g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(floor[0], floor[1], 6 + k * 46, 2 + k * 12, 0, 0, TAU);
    g.stroke();
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/* anything else: a pine limb down across the garden fence             */
/* ------------------------------------------------------------------ */

/** a length of fence rail from (x0, y0) to (x1, y1); a torn end is splintered pale wood */
function fenceRail(g: Ctx, x0: number, y0: number, x1: number, y1: number, h: number, seed: number, torn: boolean): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const r = rng(seed);
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  const end: number[][] = torn
    ? [[len - 6, -h / 2], [len + 26, -h * 0.34], [len + 4, -h * 0.2], [len + 40, -h * 0.04], [len + 8, h * 0.1], [len + 30, h * 0.3], [len - 2, h / 2]]
    : [[len, -h / 2], [len, h / 2]];
  const shape: number[][] = [[0, -h / 2], ...end, [0, h / 2]];
  fillPts(g, shape.map((p) => [p[0] + 3, p[1] + 7]), 'rgba(40,50,24,0.22)');
  fillPts(g, shape, '#c79f66');
  g.save();
  g.clip(smooth(shape));
  g.fillStyle = 'rgba(255,238,200,0.4)';
  g.fillRect(0, -h / 2, len + 50, h * 0.22);
  g.fillStyle = 'rgba(96,60,24,0.3)';
  g.fillRect(0, h / 2 - h * 0.26, len + 50, h * 0.26);
  for (let i = 0; i < 4; i++) {
    const y = -h / 2 + h * (0.3 + 0.14 * i) + (r() - 0.5) * 3;
    const a = r() * 30;
    const b = len - r() * 30;
    g.strokeStyle = 'rgba(110,70,30,0.34)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(a, y);
    g.quadraticCurveTo((a + b) / 2, y + (r() - 0.5) * 6, b, y + (r() - 0.5) * 3);
    g.stroke();
  }
  if (torn) {
    fillPts(g, [[len - 30, -h * 0.5], [len + 44, -h * 0.5], [len + 44, h * 0.5], [len - 16, h * 0.5], [len - 34, h * 0.1], [len - 12, -h * 0.12]], 'rgba(244,224,176,0.85)');
    for (let i = 0; i < 5; i++) {
      const y = -h * 0.4 + i * h * 0.2;
      g.strokeStyle = 'rgba(150,104,50,0.6)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(len - 26 + r() * 10, y);
      g.lineTo(len + 30, y + (r() - 0.5) * 4);
      g.stroke();
    }
  }
  g.restore();
  g.restore();
}

function fencePost(g: Ctx, x: number, top: number, bottom: number, w: number, seed: number): void {
  const r = rng(seed);
  fillPts(g, [[x - w / 2 + 6, bottom - 6], [x + w / 2 + 40, bottom + 10], [x + w / 2 + 30, bottom + 22], [x - w / 2, bottom + 8]], 'rgba(40,50,24,0.22)', 6);
  fillPts(g, [[x - w / 2, top + 14], [x, top], [x + w / 2, top + 14], [x + w / 2, bottom], [x - w / 2, bottom]], '#b98f58', 3);
  fillPts(g, [[x - w / 2, top + 14], [x, top], [x, bottom], [x - w / 2, bottom]], 'rgba(255,238,200,0.28)');
  fillPts(g, [[x + w * 0.24, top + 8], [x + w / 2, top + 14], [x + w / 2, bottom], [x + w * 0.24, bottom]], 'rgba(96,60,24,0.26)');
  for (let i = 0; i < 4; i++) {
    const gx = x - w / 2 + w * (0.2 + 0.2 * i) + (r() - 0.5) * 3;
    g.strokeStyle = 'rgba(110,70,30,0.3)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(gx, top + 24 + r() * 30);
    g.lineTo(gx + (r() - 0.5) * 4, bottom - r() * 30);
    g.stroke();
  }
}

/** a bough of long needles: fans of fine strokes along a twig */
function bough(g: Ctx, x0: number, y0: number, x1: number, y1: number, bend: number, seed: number, size = 1): void {
  const r = rng(seed);
  const mx = (x0 + x1) / 2 - (y1 - y0) * bend;
  const my = (y0 + y1) / 2 + (x1 - x0) * bend;
  const at = (t: number): V2 => [(1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * y1];
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / (26 * size)));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p = at(t);
    const q = at(Math.max(0, t - 0.08));
    const dir = Math.atan2(p[1] - q[1], p[0] - q[0]);
    const count = i === n ? 26 : 16;
    for (let k = 0; k < count; k++) {
      const a = dir + (r() - 0.5) * (i === n ? 2.6 : 2.2);
      const l = (30 + r() * 34) * size;
      const path = paths[Math.floor(r() * 4)];
      path.moveTo(p[0], p[1]);
      path.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l);
    }
  }
  g.lineCap = 'round';
  g.lineWidth = 2.3 * size;
  const cols = ['#173d2e', '#22523f', '#2f6a51', '#4b8a69'];
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = cols[i];
    g.stroke(paths[i]);
  }
  g.strokeStyle = '#5b4028';
  g.lineWidth = 5 * size;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
}

function otherPaint(zoom: number, fx: number, fy: number): (st: Stage) => void {
  return (st: Stage): void => {
    const g = st.g;
    g.save();
    g.translate(DW / 2, DH / 2);
    g.scale(zoom, zoom);
    g.translate(-fx, -fy);

    /* sky, the trees beyond the garden */
    g.fillStyle = lin(g, 0, -200, 0, 520, 0, '#bfd5cf', 0.6, '#e3e8d9', 1, '#f6eedc');
    g.fillRect(-300, -300, 1500, 840);
    glow(g, 190, 150, 300, '250,214,140', 0.5);
    ell(g, 190, 150, 42, 42, '#f2b84b');
    for (const [x, y, w, h] of [[560, 120, 190, 46], [700, 170, 150, 38], [380, 90, 120, 30]]) {
      g.fillStyle = 'rgba(22,56,43,0.14)';
      g.beginPath();
      g.ellipse(x, y, w, h, 0, Math.PI, TAU);
      g.fill();
      g.fillRect(x - w, y - 1, w * 2, h * 0.16);
    }
    const r = rng(71);
    fillPts(g, [[-300, 520], [-300, 470], [100, 440], [420, 468], [760, 436], [1200, 470], [1200, 520]], '#8aa896', 80);
    for (let x = -280; x < 1200; x += 34 + r() * 40) pine(g, x, 512, 110 + r() * 170, 60 + r() * 44, r() > 0.5 ? '#2b5f4a' : '#3d705b', r, 0.05);
    for (let x = -260; x < 1200; x += 70 + r() * 90) pine(g, x, 524, 200 + r() * 170, 100 + r() * 50, '#1f4a39', r, 0.05);

    /* the lawn */
    g.fillStyle = lin(g, 0, 500, 0, 1300, 0, '#8db279', 0.4, '#77a067', 1, '#5f8a55');
    g.fillRect(-300, 506, 1500, 1100);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(255,255,220,0.06)';
      g.fillRect(-300, 560 + i * 150, 1500, 70);
    }
    const tuft = [new Path2D(), new Path2D()];
    for (let i = 0; i < 420; i++) {
      const x = -280 + r() * 1460;
      const y = 540 + Math.pow(r(), 0.8) * 760;
      const s = 5 + ((y - 520) / 700) * 10;
      const p = tuft[i % 2];
      p.moveTo(x - s * 0.5, y);
      p.lineTo(x - s * 0.2, y - s);
      p.moveTo(x, y);
      p.lineTo(x + s * 0.1, y - s * 1.3);
      p.moveTo(x + s * 0.5, y);
      p.lineTo(x + s * 0.7, y - s * 0.9);
    }
    g.lineCap = 'round';
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(54,96,60,0.5)';
    g.stroke(tuft[0]);
    g.strokeStyle = 'rgba(176,208,140,0.5)';
    g.stroke(tuft[1]);

    /* the pine that dropped it, at the edge of the garden, with the scar where the limb tore away */
    fillPts(g, [[806, -300], [884, -300], [896, 700], [792, 700]], '#4b3521');
    fillPts(g, [[806, -300], [828, -300], [822, 700], [792, 700]], 'rgba(255,220,170,0.14)');
    for (let i = 0; i < 16; i++) {
      const y = -260 + i * 60 + r() * 20;
      strokePts(g, [[812 + r() * 50, y], [814 + r() * 50, y + 30 + r() * 20]], 'rgba(30,18,8,0.4)', 2.4);
    }
    fillPts(g, [[788, 356], [812, 330], [836, 350], [828, 420], [800, 452], [786, 410]], '#ecd2a0', 8);
    for (const dx of [0, 9, 18, 27]) strokePts(g, [[796 + dx, 350 + dx * 0.3], [794 + dx, 432 - dx]], 'rgba(150,104,50,0.6)', 1.6);
    strokePts(g, [[790, 420], [778, 470], [784, 500]], '#d9b87c', 5);
    bough(g, 830, 140, 600, 250, -0.1, 911, 1.25);
    bough(g, 840, 30, 640, 70, -0.12, 912, 1.25);
    bough(g, 860, 230, 1010, 330, 0.1, 913, 1.25);
    bough(g, 850, -90, 700, -150, 0.1, 914, 1.25);

    /* the fence: posts, a lower rail, and a top rail broken where the limb came down */
    const TOP = 700;
    const LOW = 842;
    fenceRail(g, -300, LOW, 1200, LOW, 30, 21, false);
    fenceRail(g, -300, TOP, 420, TOP, 30, 22, false);
    fenceRail(g, 1200, TOP, 716, TOP, 30, 23, false);
    // the two halves of the broken rail, hanging from their posts
    fenceRail(g, 414, TOP, 540, 800, 30, 24, true);
    fenceRail(g, 742, TOP, 668, 770, 30, 25, true);
    for (const [x, seed] of [[70, 31], [400, 32], [730, 33], [1060, 34], [-260, 35]]) fencePost(g, x, 640, 986, 50, seed);
    // flowers along the foot of it
    for (let i = 0; i < 26; i++) {
      const x = -200 + r() * 1300;
      if (x > 470 && x < 700) continue;
      const y = 962 + r() * 40;
      strokePts(g, [[x, y + 22], [x + (r() - 0.5) * 8, y]], '#3d7044', 2.4);
      const c = r() > 0.35 ? '#f2b84b' : '#f4eee1';
      for (let k = 0; k < 6; k++) ell(g, x + Math.cos(k * 1.05) * 6.5, y + Math.sin(k * 1.05) * 6.5, 4.2, 4.2, c);
      ell(g, x, y, 3.6, 3.6, '#7a4a1e');
    }

    /* the limb */
    const limb: number[][] = [[902, 600], [780, 680], [612, 770], [430, 880], [214, 986]];
    const at = (t: number): V2 => {
      const f = t * (limb.length - 1);
      const i = Math.min(limb.length - 2, Math.floor(f));
      const k = f - i;
      return [mix(limb[i][0], limb[i + 1][0], k), mix(limb[i][1], limb[i + 1][1], k)];
    };
    // its shadow on the grass
    g.strokeStyle = 'rgba(30,54,30,0.25)';
    g.lineWidth = 40;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke(smooth([[612, 800], [430, 910], [214, 1016]], 80, false));
    // side boughs behind the limb
    bough(g, at(0.2)[0], at(0.2)[1], 640, 540, 0.12, 921);
    bough(g, at(0.62)[0], at(0.62)[1], 290, 730, 0.1, 922);
    bough(g, at(0.78)[0], at(0.78)[1], 150, 830, 0.08, 923);
    bough(g, at(0.92)[0], at(0.92)[1], 70, 930, 0.1, 924);
    // the limb itself, tapering
    const left: number[][] = [];
    const right: number[][] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const p = at(t);
      const q = at(Math.min(1, t + 0.02));
      const o = at(Math.max(0, t - 0.02));
      const dx = q[0] - o[0];
      const dy = q[1] - o[1];
      const dl = Math.hypot(dx, dy) || 1;
      const w = mix(27, 8, t);
      left.push([p[0] + (dy / dl) * w, p[1] - (dx / dl) * w]);
      right.push([p[0] - (dy / dl) * w, p[1] + (dx / dl) * w]);
    }
    const body = [...left, ...right.reverse()];
    fillPts(g, body, '#5b4028', 10);
    g.save();
    g.clip(smooth(body, 10));
    g.strokeStyle = 'rgba(255,214,160,0.22)';
    g.lineWidth = 14;
    g.stroke(smooth(left.map((p) => [p[0] + 2, p[1] + 9]), 30, false));
    g.strokeStyle = 'rgba(20,10,4,0.3)';
    g.lineWidth = 12;
    g.stroke(smooth(right.map((p) => [p[0], p[1] - 5]), 30, false));
    for (let i = 0; i < 34; i++) {
      const p = at(r());
      const a = Math.atan2(limb[4][1] - limb[0][1], limb[4][0] - limb[0][0]) + (r() - 0.5) * 0.3;
      const o = (r() - 0.5) * 30;
      strokePts(g, [[p[0] - Math.sin(a) * o, p[1] + Math.cos(a) * o], [p[0] - Math.sin(a) * o + Math.cos(a) * 22, p[1] + Math.cos(a) * o + Math.sin(a) * 22]], 'rgba(26,14,6,0.4)', 2);
    }
    g.restore();
    // the torn butt, pale
    fillPts(g, [[880, 580], [922, 574], [930, 606], [912, 596], [918, 630], [896, 612], [886, 640]], '#ecd2a0', 2);
    // boughs in front
    bough(g, at(0.24)[0], at(0.24)[1], 760, 880, -0.1, 925);
    bough(g, at(0.5)[0], at(0.5)[1], 540, 980, -0.08, 926);
    bough(g, at(0.66)[0], at(0.66)[1], 400, 1040, -0.1, 927);
    bough(g, at(0.84)[0], at(0.84)[1], 250, 1090, -0.08, 928);
    bough(g, at(0.98)[0], at(0.98)[1], 110, 1040, 0.06, 929);

    /* what came down with it */
    for (let i = 0; i < 22; i++) {
      const x = 240 + r() * 520;
      const y = 900 + r() * 220;
      const a = r() * Math.PI;
      if (i % 4 === 0) {
        ell(g, x, y, 12, 8, '#6b4a2a', a);
        ell(g, x - 2, y - 2, 6, 3, 'rgba(255,220,170,0.25)', a);
      } else {
        strokePts(g, [[x, y], [x + Math.cos(a) * 26, y + Math.sin(a) * 12]], i % 3 === 0 ? '#5b4028' : '#2b5f4a', 2.4);
      }
    }
    for (const [x, y, a] of [[560, 846, 0.4], [604, 866, -0.6], [636, 836, 1.2], [520, 880, 0.1]]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      fillPts(g, [[-16, -3], [18, -1], [14, 4], [-14, 3]], '#ecd2a0');
      g.restore();
    }

    /* afternoon light */
    g.globalCompositeOperation = 'screen';
    glow(g, 300, 520, 800, '255,236,190', st.flash ? 0.2 : 0.14);
    g.restore();
  };
}

/* ------------------------------------------------------------------ */
/* the scenes, and the painter                                         */
/* ------------------------------------------------------------------ */

interface Scene {
  /** everything that does not move, on the 900 x 1200 board */
  paint(st: Stage): void;
  /** what moves, drawn over the cached layer each frame */
  live?(g: Ctx, t: number, flash: boolean): void;
  /** corner darkening: colour and strength */
  vignette: [string, number];
  /**
   * Lamps that blink. `paint` adds what they give when fully on, over the finished layer; it is
   * kept as a second layer, so a frame with the lamps on costs no more than one with them off.
   * `level` is how lit they are at a time (0..1); `box` is the part of the board they reach.
   */
  blink?: { paint(g: Ctx): void; level(t: number): number; box: [number, number, number, number] };
  /** hand-held drift, in board pixels */
  sway: number;
  /** film grain; night scenes carry more */
  grain?: number;
}

const NIGHT: [string, number] = ['#04090a', 0.54];
const DAY: [string, number] = ['#2a1c10', 0.3];
const LAKE: [string, number] = ['#10261d', 0.26];
const GARDEN: [string, number] = ['#14281a', 0.26];

const SCENES: Record<SceneHint, Scene[]> = {
  car: [
    { paint: carClosePaint, live: carCloseLive, blink: { paint: carCloseHazards, level: hazardLevel, box: [640, 100, 260, 900] }, vignette: NIGHT, sway: 3, grain: 0.4 },
    { paint: carWidePaint, live: carWideLive, blink: { paint: carWideHazards, level: hazardLevel, box: [0, 480, 900, 620] }, vignette: NIGHT, sway: 3, grain: 0.4 },
    { paint: carRoadPaint, live: carRoadLive, vignette: NIGHT, sway: 3, grain: 0.4 },
  ],
  home: [
    { paint: homeCeilingPaint, live: homeCeilingLive, vignette: DAY, sway: 2.5 },
    { paint: homeKitchenPaint, live: homeKitchenLive, vignette: DAY, sway: 2.5 },
    { paint: homeBathPaint, live: homeBathLive, vignette: DAY, sway: 2.5 },
  ],
  boat: [
    { paint: boatDentsPaint, live: boatDentsLive, vignette: LAKE, sway: 2.5 },
    { paint: boatWholePaint, live: boatWholeLive, vignette: LAKE, sway: 2.5 },
    { paint: boatMotorPaint, live: boatMotorLive, vignette: LAKE, sway: 2.5 },
  ],
  paper: [
    { paint: paperPaint(1, 450, 600), vignette: DAY, sway: 2 },
    { paint: paperPaint(1.5, 452, 742), vignette: DAY, sway: 2 },
  ],
  other: [
    { paint: otherPaint(1.9, 584, 792), vignette: GARDEN, sway: 2.5 },
    { paint: otherPaint(1, 450, 600), vignette: GARDEN, sway: 2.5 },
  ],
};

/** the moment the flash catches: fixed, so a photo never depends on when it was taken */
const FLASH_T = 4321;
/** the layer is painted a little larger than the canvas, so it can drift without showing an edge */
const OVERSCAN = 7;

interface Layer {
  key: string;
  canvas: HTMLCanvasElement;
  /** the same picture with the blinking lamps on, when the scene has any */
  lit: HTMLCanvasElement | null;
}

const layers: Layer[] = [];
const MAX_LAYERS = 3;

/** an opaque canvas: copied to the screen every frame, and an opaque copy is the cheapest thing a canvas can do */
function opaque(pw: number, ph: number): [HTMLCanvasElement, Ctx] {
  const canvas = makeCanvas(pw, ph);
  return [canvas, (canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d')) as Ctx];
}

function buildLayer(scene: Scene, pw: number, ph: number, flash: boolean): Layer {
  const [canvas, g] = opaque(pw, ph);
  const st: Stage = { g, flash, pw: canvas.width, ph: canvas.height, sx: canvas.width / DW, sy: canvas.height / DH };
  g.setTransform(st.sx, 0, 0, st.sy, 0, 0);
  g.save();
  scene.paint(st);
  g.restore();
  g.setTransform(st.sx, 0, 0, st.sy, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  vignette(g, scene.vignette[0], scene.vignette[1] * (flash ? 0.8 : 1));
  grain(st, scene.grain ?? 0.3);
  let lit: HTMLCanvasElement | null = null;
  if (scene.blink) {
    // with the flash the lamps are simply on; live, they get a layer of their own
    let lg = g;
    if (!flash) {
      [lit, lg] = opaque(canvas.width, canvas.height);
      lg.drawImage(canvas, 0, 0);
    }
    lg.save();
    lg.setTransform(st.sx, 0, 0, st.sy, 0, 0);
    scene.blink.paint(lg);
    lg.restore();
  }
  return { key: '', canvas, lit };
}

export function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number, hint: SceneHint, shot: number, timeMs: number, opts: { flash?: boolean } = {}): SceneInfo {
  const info = sceneInfo(hint, shot);
  const list = SCENES[hint] ?? SCENES.other;
  const index = wrap(shot, list.length);
  const scene = list[index];
  const flash = !!opts.flash;
  if (!(w > 0 && h > 0) || typeof document === 'undefined') return info;

  ctx.save();
  try {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (flash) {
      // one deterministic frame: no drift, lamps on, rain frozen
      ctx.drawImage(buildLayer(scene, w, h, true).canvas, 0, 0, w, h);
      if (scene.live) {
        ctx.scale(w / DW, h / DH);
        scene.live(ctx, FLASH_T, true);
      }
    } else {
      const mx = Math.ceil((OVERSCAN * w) / DW);
      const my = Math.ceil((OVERSCAN * h) / DH);
      const key = `${hint}|${index}|${Math.round(w)}|${Math.round(h)}`;
      const at = layers.findIndex((l) => l.key === key);
      if (at < 0) {
        const made = buildLayer(scene, Math.round(w) + 2 * mx, Math.round(h) + 2 * my, false);
        made.key = key;
        layers.unshift(made);
        if (layers.length > MAX_LAYERS) layers.length = MAX_LAYERS;
      } else if (at > 0) {
        layers.unshift(layers.splice(at, 1)[0]);
      }
      const layer = layers[0];
      const pw = layer.canvas.width;
      const ph = layer.canvas.height;
      const t = Number.isFinite(timeMs) ? timeMs : 0;
      // a held phone is never quite still: a slow drift of a few pixels, in whole pixels so that the
      // layer is copied rather than resampled (cheap without a GPU, and the grain does not shimmer)
      const dx = ((scene.sway * w) / DW) * (0.72 * Math.sin(t / 1730) + 0.28 * Math.sin(t / 617 + 1.3));
      const dy = ((scene.sway * h) / DH) * (0.66 * Math.sin(t / 2110 + 2.1) + 0.34 * Math.sin(t / 829 + 0.4));
      const ox = Math.round(clamp(dx, -mx, mx) - mx);
      const oy = Math.round(clamp(dy, -my, my) - my);
      const level = scene.blink && layer.lit ? scene.blink.level(t) : 0;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(level > 0.985 && layer.lit ? layer.lit : layer.canvas, ox, oy);
      ctx.globalCompositeOperation = 'source-over';
      if (scene.blink && layer.lit && level > 0.015 && level <= 0.985) {
        // the lamps coming on or dying away: fade the lit layer in, over the part of the picture they reach
        const b = scene.blink.box;
        const x0 = clamp(Math.floor((b[0] * pw) / DW), 0, pw);
        const y0 = clamp(Math.floor((b[1] * ph) / DH), 0, ph);
        const x1 = clamp(Math.ceil(((b[0] + b[2]) * pw) / DW), 0, pw);
        const y1 = clamp(Math.ceil(((b[1] + b[3]) * ph) / DH), 0, ph);
        if (x1 > x0 && y1 > y0) {
          ctx.globalAlpha = level;
          ctx.drawImage(layer.lit, x0, y0, x1 - x0, y1 - y0, ox + x0, oy + y0, x1 - x0, y1 - y0);
          ctx.globalAlpha = 1;
        }
      }
      if (scene.live) {
        ctx.translate(ox, oy);
        ctx.scale(pw / DW, ph / DH);
        scene.live(ctx, t, false);
      }
    }
  } catch {
    // a canvas that cannot be made or drawn (out of memory, a locked-down browser): leave a quiet frame
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = hint === 'car' ? '#0b1813' : '#f4eee1';
    ctx.fillRect(0, 0, w, h);
  } finally {
    ctx.restore();
  }
  return info;
}
