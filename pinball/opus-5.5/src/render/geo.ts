import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RampPath } from '../engine/geometry';

/** Meshes live in (x, height, y): table millimetres with "up" in the middle. */
export type P2 = [number, number];

export function shapeOf(pts: P2[], holes: P2[][] = []): THREE.Shape {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  return s;
}
/** Extrudes an outline drawn in table coordinates from height z0 up to z1. */
export function slab(pts: P2[], z0: number, z1: number, bevel = 0, holes: P2[][] = []): THREE.BufferGeometry {
  const b = Math.min(bevel, (z1 - z0) / 2.01);
  const g = new THREE.ExtrudeGeometry(shapeOf(pts, holes), { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(Math.PI / 2); g.translate(0, z1 - b, 0); return g;
}
export function flat(pts: P2[], z: number, holes: P2[][] = []): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(shapeOf(pts, holes), 24); g.rotateX(Math.PI / 2); g.translate(0, z, 0);
  // face up
  const idx = g.index!; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 2)); idx.setX(i + 2, a); } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
/** uv from table position inside a box */
export function uvBox(g: THREE.BufferGeometry, b: [number, number, number, number]) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b[0]) / (b[2] - b[0]); uv[i * 2 + 1] = 1 - (p.getZ(i) - b[1]) / (b[3] - b[1]); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function bounds(pts: P2[], pad = 0): [number, number, number, number] { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; }

export function circlePts(cx: number, cy: number, r: number, n = 40): P2[] { return Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]); }

/** The outline of a line of given thickness with round ends. */
export function ribbon(pts: P2[], t: number): P2[] {
  const l: P2[] = [], r: P2[] = [], h = t / 2, N = pts.length;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(N - 1, i + 1)];
    let n1 = norm(a, b), n2 = norm(b, c); if (i === 0) n1 = n2; if (i === N - 1) n2 = n1;
    let nx = n1[0] + n2[0], ny = n1[1] + n2[1]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L; const k = h / Math.max(0.45, nx * n1[0] + ny * n1[1]);
    l.push([b[0] + nx * k, b[1] + ny * k]); r.push([b[0] - nx * k, b[1] - ny * k]);
  }
  // round both ends: from the left side, through the tip, to the right side
  const cap = (p: P2, n: P2): P2[] => { const a0 = Math.atan2(n[1], n[0]); return [1, 2, 3, 4, 5].map((i) => { const a = a0 - (i / 6) * Math.PI; return [p[0] + Math.cos(a) * h, p[1] + Math.sin(a) * h]; }); };
  const e = norm(pts[N - 2], pts[N - 1]), s = norm(pts[0], pts[1]);
  return [...l, ...cap(pts[N - 1], e), ...r.reverse(), ...cap(pts[0], [-s[0], -s[1]])];
}
function norm(a: P2, b: P2): P2 { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; }

/** A standing wall seen from the inside only, e.g. the cabinet wall. */
export function curtain(pts: P2[], z0: number, z1: number, flip = false): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; let s = 0;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const n = norm(a, b), f = flip ? -1 : 1; if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); for (const z of [z0, z1]) { pos.push(p[0], z, p[1]); nor.push(n[0] * f, 0, n[1] * f); uv.push(s / 100, z / 100); } if (i) { const k = i * 2; flip ? idx.push(k - 2, k - 1, k, k - 1, k + 1, k) : idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private acc: number[] = [0]; private L = 0;
  constructor(public pts: THREE.Vector3[]) { super(); for (let i = 1; i < pts.length; i++) { this.L += pts[i].distanceTo(pts[i - 1]); this.acc.push(this.L); } }
  getPoint(t: number, out = new THREE.Vector3()) { const s = t * this.L; let lo = 0, hi = this.acc.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.acc[m] > s) hi = m; else lo = m; } const d = this.acc[hi] - this.acc[lo] || 1; return out.lerpVectors(this.pts[lo], this.pts[hi], Math.min(1, Math.max(0, (s - this.acc[lo]) / d))); }
  getPointAt(t: number, o?: THREE.Vector3) { return this.getPoint(t, o); }
  getLength() { return this.L; }
}
export function tube(pts: THREE.Vector3[], r: number, radial = 8, closed = false, stepMm = 6): THREE.BufferGeometry {
  const c = new PolyCurve(closed ? [...pts, pts[0]] : pts); return new THREE.TubeGeometry(c, Math.max(2, Math.ceil(c.getLength() / stepMm)), r, radial, closed);
}
/** Sweeps a closed cross-section (sideways, up) along part of a ramp. */
export function sweep(path: RampPath, prof: P2[], s0: number, s1: number, step = 7): THREE.BufferGeometry {
  const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 }, n = Math.max(2, Math.ceil((s1 - s0) / step)), m = prof.length; const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  // every profile edge gets its own vertices so that corners stay crisp
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; path.at(s, q); for (let j = 0; j < m; j++) for (const e of [prof[j], prof[(j + 1) % m]]) { pos.push(q.x + q.ty * e[0], q.z + e[1], q.y - q.tx * e[0]); uv.push(s / 50, e[0] / 50); } }
  const w = m * 2; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * w + j * 2, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function rampLine(path: RampPath, side: number, up: number, s0: number, s1: number, step = 7): THREE.Vector3[] {
  const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 }, n = Math.max(2, Math.ceil((s1 - s0) / step)); return Array.from({ length: n + 1 }, (_, i) => { path.at(s0 + ((s1 - s0) * i) / n, q); return new THREE.Vector3(q.x + q.ty * side, q.z + up, q.y - q.tx * side); });
}
export function lathe(prof: P2[], seg = 32): THREE.BufferGeometry { return new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), seg); }

/** Collects static geometry per material and turns each pile into one mesh. */
export class Pile {
  private m = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rotY = 0) {
    let k = g.index ? g.toNonIndexed() : g.clone(); if (rotY) k.rotateY(rotY); if (x || y || z) k.translate(x, y, z);
    if (!k.attributes.uv) k.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(k.attributes.position.count * 2), 2));
    if (!k.attributes.normal) k.computeVertexNormals();
    for (const n of Object.keys(k.attributes)) if (!['position', 'normal', 'uv'].includes(n)) k.deleteAttribute(n);
    k.clearGroups(); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat)!.push(k);
  }
  async build(parent: THREE.Object3D, opts: { cast?: boolean; receive?: boolean } = {}, breathe?: () => Promise<void>) {
    for (const [mat, gs] of this.m) { const g = mergeGeometries(gs, false); if (!g) continue; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = opts.cast !== false && !(mat as any).transparent; mesh.receiveShadow = opts.receive !== false; parent.add(mesh); if (breathe) await breathe(); }
    this.m.clear();
  }
}
