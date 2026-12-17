// Geometry helpers. Everything is built in table millimetres: X = x, Y = height, Z = y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../sim/spec';

export interface ProfilePoint { u: number; v: number; nu: number; nv: number }
export interface Station { x: number; y: number; z: number; /** left normal */ nx: number; ny: number; scale?: number }

/** Round profile, centred on (u, v). */
export function circle(u: number, v: number, r: number, n = 10): ProfilePoint[] {
  const o: ProfilePoint[] = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; o.push({ u: u + Math.cos(a) * r, v: v + Math.sin(a) * r, nu: Math.cos(a), nv: Math.sin(a) }); }
  return o;
}
/** Box profile with a small bevel that catches the light. */
export function slab(u0: number, u1: number, v0: number, v1: number, b = 0.8): ProfilePoint[] {
  const c: [number, number][] = [[u1, v0], [u1, v1 - b], [u1 - b, v1], [u0 + b, v1], [u0, v1 - b], [u0, v0]];
  const o: ProfilePoint[] = [];
  for (let i = 0; i < c.length - 1; i++) {
    const [a, d] = c[i], [e, f] = c[i + 1], l = Math.hypot(e - a, f - d) || 1, nu = (f - d) / l, nv = -(e - a) / l;
    o.push({ u: a, v: d, nu, nv }, { u: e, v: f, nu, nv });
  }
  return o;
}

/** Sweep a profile along stations. */
export function sweep(st: Station[], prof: ProfilePoint[], closed = false, caps = true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = st.length, m = prof.length;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const p = st[i]; if (i) s += Math.hypot(p.x - st[i - 1].x, p.y - st[i - 1].y);
    for (const q of prof) {
      const k = p.scale ?? 1;
      pos.push(p.x + p.nx * q.u * k, p.z + q.v, p.y + p.ny * q.u * k);
      nor.push(p.nx * q.nu, q.nv, p.ny * q.nu);
      uv.push(s / 40, q.v / 40);
    }
  }
  const rows = closed ? n : n - 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = ((i + 1) % n) * m + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (!closed && caps) for (const e of [0, n - 1]) {
    const base = pos.length / 3, p = st[e], k = p.scale ?? 1, q0 = st[e === 0 ? 1 : n - 2];
    const dx = p.x - q0.x, dy = p.y - q0.y, l = Math.hypot(dx, dy) || 1;
    for (const q of prof) { pos.push(p.x + p.nx * q.u * k, p.z + q.v, p.y + p.ny * q.u * k); nor.push(dx / l, 0, dy / l); uv.push(0, 0); }
    for (let j = 1; j < m - 1; j++) idx.push(base, base + j, base + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return fixWinding(g);
}

/** Flip triangles whose winding disagrees with their normals. */
export function fixWinding(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * (n[a] + n[b] + n[c]) + cy * (n[a + 1] + n[b + 1] + n[c + 1]) + cz * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  return g;
}

/** Stations along a tessellated 2D path with mitred normals. */
export function stations(pts: Vec2[], z = 0, closed = false): Station[] {
  if (closed && pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts = pts.slice(0, -1);
  const n = pts.length, out: Station[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = closed ? pts[(i + n - 1) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    let d1x = p[0] - a[0], d1y = p[1] - a[1], d2x = b[0] - p[0], d2y = b[1] - p[1];
    const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
    if (l1 < 1e-6) { d1x = d2x / l2; d1y = d2y / l2; } else { d1x /= l1; d1y /= l1; }
    if (l2 < 1e-6) { d2x = d1x; d2y = d1y; } else { d2x /= l2; d2y /= l2; }
    let tx = d1x + d2x, ty = d1y + d2y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const k = Math.min(1.6, 1 / Math.max(0.35, tx * d1x + ty * d1y));
    out.push({ x: p[0], y: p[1], z, nx: -ty, ny: tx, scale: k });
  }
  return out;
}

export function area(pts: Vec2[]) { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; return a / 2; }

/** Grow (or shrink) an outline. */
export function offsetOutline(pts: Vec2[], d: number): Vec2[] {
  const s = stations(pts, 0, true), k = area(pts) > 0 ? -1 : 1;
  return s.map((p) => [p.x + p.nx * d * k * (p.scale ?? 1), p.y + p.ny * d * k * (p.scale ?? 1)]);
}

/** Flat outline extruded from height z0 to z1 with a bevelled edge. UVs are table coordinates. */
export function plate(pts: Vec2[], z0: number, z1: number, W: number, H: number, bevel = 0.8, holes: Vec2[][] = []): THREE.BufferGeometry {
  const b = Math.min(bevel, (z1 - z0) / 2 - 0.01);
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(Math.PI / 2); g.translate(0, z1 - b, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W, 1 - p.getZ(i) / H);
  g.clearGroups();
  return g;
}

export function lathe(profile: [number, number][], seg = 32): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), seg);
}

/** Tapered capsule outline (the flipper bat), pivot at the origin, pointing along +x. */
export function batOutline(L: number, rb: number, rt: number, n = 14): Vec2[] {
  const b = (rb - rt) / L, a = Math.acos(b), o: Vec2[] = [];
  for (let i = 0; i <= n; i++) { const t = a + ((2 * Math.PI - 2 * a) * i) / n; o.push([Math.cos(t) * rb, Math.sin(t) * rb]); }
  for (let i = 0; i <= n; i++) { const t = -a + (2 * a * i) / n; o.push([L + Math.cos(t) * rt, Math.sin(t) * rt]); }
  return o;
}

/** Collects geometry per material and turns it into few meshes. */
export class Builder {
  private m = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0) {
    if (ry) g.rotateY(ry);
    if (x || y || z) g.translate(x, z, y);
    if (!g.index) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const l = this.m.get(mat); if (l) l.push(g); else this.m.set(mat, [g]);
    return this;
  }
  build(into: THREE.Object3D, o: { cast?: boolean; receive?: boolean } = {}) {
    for (const [mat, list] of this.m) {
      const g = mergeGeometries(list, false); if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = o.cast !== false && !mat.transparent; mesh.receiveShadow = o.receive !== false;
      into.add(mesh);
    }
    this.m.clear();
  }
}
