// Tiny procedural geometry kit for the character models.
// Everything is built in "H units" (the character is 1.0 tall) and merged per bone with vertex colours.
// All shapes are parametric grids (rings x columns). Column 0 is at +z (front) unless `start` rotates it,
// columns run toward +x. Rings run bottom (-y) to top (+y).
import * as THREE from 'three';

const _c = new THREE.Color();
/** hex int (sRGB) -> [r,g,b] in linear working space (what vertex colours expect). */
export function rgb(hex) { _c.set(hex); return [_c.r, _c.g, _c.b]; }
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function scaleCol(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

/**
 * Generic parametric grid. fn(i, j, out) writes the position of ring i / column j.
 * colorFn(i) -> [r,g,b]. Seam column duplicated (N+1 columns) so UVs can wrap.
 * Normals are computed by central differences so they are identical across the seam.
 */
export function grid(R, N, fn, colorFn, uvFn) {
  const M = N + 1;
  const pos = new Float32Array(R * M * 3);
  const nor = new Float32Array(R * M * 3);
  const col = new Float32Array(R * M * 3);
  const uv = uvFn ? new Float32Array(R * M * 2) : null;
  const p = [0, 0, 0];
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < M; j++) {
      fn(i, j % N, p, j);
      const k = (i * M + j) * 3;
      pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2];
      const c = colorFn(i);
      col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
      if (uv) { uvFn(i, j, p, uv, (i * M + j) * 2); }
    }
  }
  const P = (i, j, o) => { const k = (i * M + ((j % N) + N) % N) * 3; o[0] = pos[k]; o[1] = pos[k + 1]; o[2] = pos[k + 2]; };
  const a = [0, 0, 0], b = [0, 0, 0], c2 = [0, 0, 0], d = [0, 0, 0];
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < M; j++) {
      const jj = j % N;
      P(i, jj - 1, a); P(i, jj + 1, b);
      const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      // find y tangent from neighbouring rings that differ in position
      let i0 = Math.max(0, i - 1), i1 = Math.min(R - 1, i + 1);
      P(i0, jj, c2); P(i1, jj, d);
      let ux = d[0] - c2[0], uy = d[1] - c2[1], uz = d[2] - c2[2];
      if (ux * ux + uy * uy + uz * uz < 1e-10) { i0 = Math.max(0, i - 2); i1 = Math.min(R - 1, i + 2); P(i0, jj, c2); P(i1, jj, d); ux = d[0] - c2[0]; uy = d[1] - c2[1]; uz = d[2] - c2[2]; }
      let nx = ty * uz - tz * uy, ny = tz * ux - tx * uz, nz = tx * uy - ty * ux;
      const k = (i * M + j) * 3;
      let len = Math.hypot(nx, ny, nz);
      if (len < 1e-9) {
        // pole: point away from the neighbouring ring's centre
        const ni = i === 0 ? 1 : R - 2;
        let cx = 0, cy = 0, cz = 0;
        for (let q = 0; q < N; q++) { P(ni, q, a); cx += a[0]; cy += a[1]; cz += a[2]; }
        cx /= N; cy /= N; cz /= N;
        nx = pos[k] - cx; ny = pos[k + 1] - cy; nz = pos[k + 2] - cz;
        len = Math.hypot(nx, ny, nz) || 1;
      }
      nor[k] = nx / len; nor[k + 1] = ny / len; nor[k + 2] = nz / len;
    }
  }
  const idx = [];
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < N; j++) {
      const a0 = i * M + j, b0 = a0 + 1, c0 = a0 + M, d0 = c0 + 1;
      idx.push(a0, b0, c0, b0, d0, c0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Loft of elliptical rings. rings: [{y, rx, rz, ox?, oz?, c:[r,g,b]}], bottom -> top. */
export function loft(rings, N = 14, o = {}) {
  const start = o.start || 0;
  const fn = (i, j, p) => {
    const r = rings[i], th = start + (2 * Math.PI * j) / N;
    p[0] = (r.ox || 0) + r.rx * Math.sin(th); p[1] = r.y; p[2] = (r.oz || 0) + r.rz * Math.cos(th);
  };
  return grid(rings.length, N, fn, (i) => rings[i].c, o.uv);
}

/** Ellipsoid centred on the origin. */
export function ellipsoid(rx, ry, rz, c, N = 12, M = 8) {
  const fn = (i, j, p) => {
    const ph = -Math.PI / 2 + (Math.PI * i) / (M - 1), th = (2 * Math.PI * j) / N;
    const cp = Math.cos(ph);
    p[0] = rx * cp * Math.sin(th); p[1] = ry * Math.sin(ph); p[2] = rz * cp * Math.cos(th);
  };
  return grid(M, N, fn, () => c);
}

const sgnpow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** Rounded box via superellipsoid. e small = boxy (0.3 ~ rounded box), 1 = ellipsoid. */
export function roundBox(rx, ry, rz, c, e = 0.4, N = 16, M = 10) {
  const fn = (i, j, p) => {
    const ph = -Math.PI / 2 + (Math.PI * i) / (M - 1), th = (2 * Math.PI * j) / N;
    const cp = sgnpow(Math.cos(ph), e);
    p[0] = rx * cp * sgnpow(Math.sin(th), e); p[1] = ry * sgnpow(Math.sin(ph), e); p[2] = rz * cp * sgnpow(Math.cos(th), e);
  };
  return grid(M, N, fn, () => c);
}

/**
 * A limb hanging along -y from y=0 (top) to y=-len (bottom) with rounded ends.
 * o: { r0, r1 (top/bottom radius), aspect (rz/rx), cap0, cap1 (cap heights, 0 = flat-ish), prof(t)->mult,
 *      bands: [[tEnd, colour], ...], N }
 * Bands are hard colour steps along the length (t = 0 at top .. 1 at bottom).
 */
export function limb(len, o) {
  const r0 = o.r0, r1 = o.r1 ?? o.r0, asp = o.aspect ?? 1, N = o.N ?? 12;
  const cap0 = o.cap0 ?? r0, cap1 = o.cap1 ?? r1;
  const prof = o.prof || (() => 1);
  const bands = o.bands || [[1, o.c]];
  const rings = [];
  const radAt = (t) => (r0 + (r1 - r0) * t) * prof(t);
  const colAt = (t) => { for (const b of bands) if (t <= b[0] + 1e-6) return b[1]; return bands[bands.length - 1][1]; };
  // bottom cap (bottom first)
  const capN = 4;
  for (let k = 0; k < capN; k++) {
    const a = (Math.PI / 2) * (1 - k / capN); // pi/2 = pole
    rings.push({ y: -len - cap1 * Math.sin(a), rx: radAt(1) * Math.cos(a), rz: radAt(1) * Math.cos(a) * asp, c: colAt(1) });
  }
  // stations: 0, band edges, 1  (+ interior samples)
  const ts = [];
  const steps = o.steps ?? 6;
  for (let k = 0; k <= steps; k++) ts.push(k / steps);
  for (const b of bands) if (b[0] > 0 && b[0] < 1) ts.push(b[0]);
  ts.sort((a, b) => b - a); // bottom (t=1) first
  for (let k = 0; k < ts.length; k++) {
    const t = ts[k];
    const isEdge = bands.some((b) => Math.abs(b[0] - t) < 1e-6 && t < 1 - 1e-6 && t > 1e-6);
    const rad = radAt(t);
    if (isEdge) {
      // below-edge colour first (bottom side), then above-edge colour a hair higher
      rings.push({ y: -len * t, rx: rad, rz: rad * asp, c: colAt(t + 1e-4) });
      rings.push({ y: -len * t + 0.0012, rx: rad, rz: rad * asp, c: colAt(t - 1e-4) });
    } else {
      rings.push({ y: -len * t, rx: rad, rz: rad * asp, c: colAt(t - 1e-4 > 0 ? t - 1e-4 : 0) });
    }
  }
  for (let k = 1; k <= capN; k++) {
    const a = (Math.PI / 2) * (k / capN);
    rings.push({ y: cap0 * Math.sin(a), rx: radAt(0) * Math.cos(a), rz: radAt(0) * Math.cos(a) * asp, c: colAt(0) });
  }
  return loft(rings, N);
}

/** Apply translate / rotate (euler xyz) / scale to a geometry in place and return it. */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export function xf(g, pos, rot, scl) {
  _e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0, 'XYZ');
  _q.setFromEuler(_e);
  _v.set(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0);
  _s.set(scl ? scl[0] : 1, scl ? scl[1] : 1, scl ? scl[2] : 1);
  _m.compose(_v, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

/** Merge geometries sharing the same attribute layout (position, normal, color[, uv]). */
export function merge(list) {
  let nv = 0, ni = 0;
  const hasUV = !!list[0].getAttribute('uv');
  for (const g of list) { nv += g.getAttribute('position').count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const uv = hasUV ? new Float32Array(nv * 2) : null;
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    const n = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array, vo * 3);
    nor.set(g.getAttribute('normal').array, vo * 3);
    col.set(g.getAttribute('color').array, vo * 3);
    if (hasUV) { const u = g.getAttribute('uv'); if (u) uv.set(u.array, vo * 2); }
    const ix = g.index.array;
    for (let k = 0; k < ix.length; k++) idx[io + k] = ix[k] + vo;
    vo += n; io += ix.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (hasUV) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
