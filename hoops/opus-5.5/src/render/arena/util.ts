import * as THREE from 'three';

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** CSS colour from hex, k < 1 darkens, k > 1 lightens toward white (k = 1.3 -> 30% toward white). */
export function css(hex: string, k = 1, a = 1): string {
  const [r, g, b] = hexRgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 1 ? v + (255 - v) * (k - 1) : v * k)));
  return `rgba(${f(r)},${f(g)},${f(b)},${a})`;
}

/** Hex string scaled like css(). */
export function hexScale(hex: string, k: number): string {
  const [r, g, b] = hexRgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 1 ? v + (255 - v) * (k - 1) : v * k)));
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/** Relative luminance 0..1 of an sRGB hex colour. */
export function luma(hex: string): number {
  const [r, g, b] = hexRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Saturation-ish measure 0..1. */
export function chroma(hex: string): number {
  const [r, g, b] = hexRgb(hex);
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}

/** Linear-space THREE.Color from sRGB hex. */
export function lin(hex: string, k = 1): THREE.Color {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(k);
}

export const FONT = '"Arial Black", "Helvetica Neue", Impact, Arial, sans-serif';
export const FONT_COND = 'Impact, "Arial Narrow", "Arial Black", "Helvetica Neue", Arial, sans-serif';

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('2d context unavailable');
  return g;
}

/** Draw text centred at (x, y) fitted into maxW (scales horizontally when too wide). */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, font: string,
  fill: string | null, stroke?: string | null, strokeW = 0, skew = 0) {
  g.save();
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width;
  const s = w > maxW ? maxW / w : 1;
  g.translate(x, y);
  if (skew) g.transform(1, 0, skew, 1, 0, 0);
  g.scale(s, 1);
  if (stroke && strokeW > 0) {
    g.lineJoin = 'round';
    g.strokeStyle = stroke;
    g.lineWidth = strokeW / s;
    g.strokeText(text, 0, 0);
  }
  if (fill) { g.fillStyle = fill; g.fillText(text, 0, 0); }
  g.restore();
}

// ---------------------------------------------------------------------------------------------
// Geometry builder: merges boxes / quads / arbitrary geometries into one BufferGeometry with
// per-vertex colour and optional extra float attributes.
// ---------------------------------------------------------------------------------------------
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();

export class GeoBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  extras = new Map<string, { size: number; data: number[]; cur: number[] }>();
  r = 1; g = 1; b = 1;

  /** Colour in linear space from sRGB hex with brightness factor k. */
  color(hex: string, k = 1): this {
    const c = new THREE.Color(hex);
    this.r = c.r * k; this.g = c.g * k; this.b = c.b * k;
    return this;
  }
  rgb(r: number, g: number, b: number): this { this.r = r; this.g = g; this.b = b; return this; }
  defineAttr(name: string, size: number): this {
    this.extras.set(name, { size, data: [], cur: new Array(size).fill(0) });
    return this;
  }
  attr(name: string, ...v: number[]): this {
    const e = this.extras.get(name);
    if (!e) throw new Error('attr ' + name);
    for (let i = 0; i < e.size; i++) e.cur[i] = v[i] ?? 0;
    return this;
  }
  get count() { return this.pos.length / 3; }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, v = 0): number {
    const i = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(this.r, this.g, this.b);
    this.uv.push(u, v);
    for (const e of this.extras.values()) for (let k = 0; k < e.size; k++) e.data.push(e.cur[k]);
    return i;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }

  /**
   * Quad from 4 corners (in order around the quad). If `want` is given the winding is flipped so that the
   * face normal points along it. uv rect = [u0, v0, u1, v1] mapped p0->(u0,v0) p1->(u1,v0) p2->(u1,v1) p3->(u0,v1).
   */
  quad(p0: ArrayLike<number>, p1: ArrayLike<number>, p2: ArrayLike<number>, p3: ArrayLike<number>,
    want?: ArrayLike<number>, uvr: ArrayLike<number> = [0, 0, 1, 1]) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    let flip = false;
    if (want && nx * want[0] + ny * want[1] + nz * want[2] < 0) { flip = true; nx = -nx; ny = -ny; nz = -nz; }
    const a = this.vert(p0[0], p0[1], p0[2], nx, ny, nz, uvr[0], uvr[1]);
    const b = this.vert(p1[0], p1[1], p1[2], nx, ny, nz, uvr[2], uvr[1]);
    const c = this.vert(p2[0], p2[1], p2[2], nx, ny, nz, uvr[2], uvr[3]);
    const d = this.vert(p3[0], p3[1], p3[2], nx, ny, nz, uvr[0], uvr[3]);
    if (flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); }
  }

  /** Merge a geometry transformed by matrix m. */
  geo(src: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const P = src.getAttribute('position');
    const N = src.getAttribute('normal');
    const U = src.getAttribute('uv');
    const base = this.pos.length / 3;
    if (m) _nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i);
      if (N) _n.fromBufferAttribute(N, i); else _n.set(0, 1, 0);
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    const I = src.getIndex();
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    src.dispose();
  }

  /** Axis-aligned box (optionally rotated: ry about y, rz about z, rx about x applied in XYZ euler order). */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(cx, cy, cz), _q, _s.set(1, 1, 1));
    this.geo(new THREE.BoxGeometry(sx, sy, sz), _m);
  }

  /** Box spanning between two points (a long beam), with cross-section w x h. */
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, h: number) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    _v.set(dx / len, dy / len, dz / len);
    _q.setFromUnitVectors(_n.set(1, 0, 0), _v);
    _m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s.set(1, 1, 1));
    this.geo(new THREE.BoxGeometry(len, h, w), _m);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    for (const [name, e] of this.extras) g.setAttribute(name, new THREE.Float32BufferAttribute(e.data, e.size));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
