// Geometry helpers in millimetres: bevelled extrusions along each axis, merged into one
// buffer per material so a whole cabinet costs about a dozen draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type P2 = [number, number] | [number, number, number]; // third value: corner radius

/** Replaces corners that have a radius with arcs. */
export function roundPoly(pts: P2[], seg = 5): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i];
    const p = new THREE.Vector2(x, y);
    if (r <= 0) { out.push(p); continue; }
    const a = new THREE.Vector2(pts[(i + n - 1) % n][0], pts[(i + n - 1) % n][1]).sub(p);
    const b = new THREE.Vector2(pts[(i + 1) % n][0], pts[(i + 1) % n][1]).sub(p);
    const la = a.length(), lb = b.length();
    a.divideScalar(la); b.divideScalar(lb);
    const half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2;
    const d = Math.min(r / Math.tan(half), la * 0.49, lb * 0.49);
    const rr = d * Math.tan(half);
    const c = a.clone().add(b).normalize().multiplyScalar(rr / Math.sin(half)).add(p);
    const s = p.clone().addScaledVector(a, d).sub(c), e = p.clone().addScaledVector(b, d).sub(c);
    let a0 = Math.atan2(s.y, s.x), a1 = Math.atan2(e.y, e.x);
    if (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
    if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
    for (let k = 0; k <= seg; k++) {
      const t = a0 + (a1 - a0) * (k / seg);
      out.push(new THREE.Vector2(c.x + Math.cos(t) * rr, c.y + Math.sin(t) * rr));
    }
  }
  return out;
}

/** Corner radii must be zero or clearly larger than the bevel, or the caps fold over. */
const safe = (pts: P2[], bevel: number): P2[] => pts.map(([a, b, r = 0]) => [a, b, r > 0 && r < bevel * 1.35 ? bevel * 1.35 : r]);

function extrude(shape: THREE.Shape, len: number, bevel: number, seg: number) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, len - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 24,
  });
  g.translate(0, 0, bevel);
  return toCreasedNormals(g, 0.62);
}

/** Profile in (x, y), extruded along z from z0 to z1. */
export const extrudeZ = (pts: P2[], z0: number, z1: number, bevel = 0, seg = 3, holes: THREE.Path[] = []) => {
  const s = new THREE.Shape(roundPoly(safe(pts, bevel))); s.holes.push(...holes);
  return extrude(s, z1 - z0, bevel, seg).translate(0, 0, z0);
};
/** Profile in (z, y), extruded along x from x0 to x1. */
export const extrudeX = (pts: P2[], x0: number, x1: number, bevel = 0, seg = 3) =>
  extrude(new THREE.Shape(roundPoly(safe(pts.map(([z, y, r]) => [-z, y, r ?? 0] as P2), bevel))), x1 - x0, bevel, seg).translate(0, 0, x0).rotateY(Math.PI / 2);
/** Profile in (x, z), extruded along y from y0 to y1. */
export const extrudeY = (pts: P2[], y0: number, y1: number, bevel = 0, seg = 2) =>
  extrude(new THREE.Shape(roundPoly(safe(pts.map(([x, z, r]) => [x, -z, r ?? 0] as P2), bevel))), y1 - y0, bevel, seg).translate(0, 0, y0).rotateX(-Math.PI / 2);

export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 2, seg = 2) =>
  new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, seg, Math.min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01))
    .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** Turned part: (radius, height) pairs, axis +z, starting at the origin. */
export const turned = (pts: P2[], seg = 32) => {
  const g = new THREE.LatheGeometry(roundOpen(pts), seg);
  return toCreasedNormals(g, 0.7).rotateX(Math.PI / 2);
};
function roundOpen(pts: P2[]) {
  const out: THREE.Vector2[] = [];
  pts.forEach((p, i) => {
    const r = p[2] ?? 0;
    if (!r || i === 0 || i === pts.length - 1) { out.push(new THREE.Vector2(p[0], p[1])); return; }
    out.push(...roundPoly([[pts[i - 1][0], pts[i - 1][1]], p, [pts[i + 1][0], pts[i + 1][1]]], 5).slice(1, -1));
  });
  return out;
}

/** A quad grid through a function (u, v) → point, normals given by one direction. */
export function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], normal: THREE.Vector3, uv: (u: number, v: number) => [number, number]) {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    pos.push(...f(u, v)); nor.push(normal.x, normal.y, normal.z); uvs.push(...uv(u, v));
  }
  const a = new THREE.Vector3(...f(0, 0)), b = new THREE.Vector3(...f(1, 0)).sub(a), c = new THREE.Vector3(...f(0, 1)).sub(a);
  const flip = b.cross(c).dot(normal) < 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i, l = k + nu + 1;
    if (flip) idx.push(k, l, k + 1, k + 1, l, l + 1); else idx.push(k, k + 1, l, k + 1, l + 1, l);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/** Tilts normals a little along one axis, as if the part were slightly crowned: long flat
 *  mirrors otherwise show one lamp as a huge white patch. */
export function crown(g: THREE.BufferGeometry, axis: 'x' | 'z', half: number, amount: number) {
  const p = g.attributes.position, n = g.attributes.normal, k = axis === 'x' ? 0 : 2, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    const t = p.getComponent(i, k) / half;
    if (Math.abs(v.getComponent(k)) > 0.7) continue;
    v.setComponent(k, v.getComponent(k) + t * amount).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Collects geometries that share a material. `uvScale` > 0 replaces the uvs with a box projection. */
export class Bucket {
  private list: THREE.BufferGeometry[] = [];
  constructor(private uvScale = 0) {}
  add(g: THREE.BufferGeometry, m?: THREE.Matrix4) { if (m) g.applyMatrix4(m); this.list.push(g); return this; }
  build(): THREE.BufferGeometry {
    let nv = 0, ni = 0;
    for (const g of this.list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const g of this.list) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array as Float32Array, v * 3);
      nor.set(g.attributes.normal.array as Float32Array, v * 3);
      if (!this.uvScale && g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, v * 2);
      if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.getX(k) + v;
      else for (let k = 0; k < n; k++) idx[i++] = k + v;
      v += n;
      g.dispose();
    }
    if (this.uvScale) {
      const s = 1 / this.uvScale;
      for (let k = 0; k < nv; k++) {
        const ax = Math.abs(nor[k * 3]), ay = Math.abs(nor[k * 3 + 1]), az = Math.abs(nor[k * 3 + 2]);
        const x = pos[k * 3] * s, y = pos[k * 3 + 1] * s, z = pos[k * 3 + 2] * s;
        if (ax > ay && ax > az) { uv[k * 2] = z; uv[k * 2 + 1] = y; } else if (ay > az) { uv[k * 2] = x; uv[k * 2 + 1] = z; } else { uv[k * 2] = x; uv[k * 2 + 1] = y; }
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    this.list = [];
    return out;
  }
}
