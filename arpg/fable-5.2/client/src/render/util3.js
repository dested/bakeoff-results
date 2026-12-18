// Small three.js helpers shared by the renderer modules: unit geometries, a merging geometry
// builder with vertex colours, cached materials and procedural canvas textures.
import * as THREE from 'three';

export const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  taper: new THREE.CylinderGeometry(0.3, 0.5, 1, 7),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  sph: new THREE.SphereGeometry(0.5, 12, 8),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  torus: new THREE.TorusGeometry(0.5, 0.07, 6, 24),
  plane: new THREE.PlaneGeometry(1, 1),
  disc: new THREE.CircleGeometry(0.5, 24),
  ring: new THREE.RingGeometry(0.42, 0.5, 32),
};

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function TM(x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

const _c = new THREE.Color();
export function col(hex) { return new THREE.Color(hex); }

export class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.n = 0; }
  // add a geometry transformed by matrix with a flat colour (hex or THREE.Color); mul scales the colour (>1 for glow)
  add(geo, m, color, mul = 1) {
    const c = color instanceof THREE.Color ? color : _c.set(color);
    const r = c.r * mul, g = c.g * mul, b = c.b * mul;
    const pa = geo.attributes.position, na = geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      this.col.push(r, g, b);
    }
    if (geo.index) { const ia = geo.index; for (let i = 0; i < ia.count; i++) this.idx.push(ia.getX(i) + this.n); }
    else for (let i = 0; i < pa.count; i++) this.idx.push(i + this.n);
    this.n += pa.count;
    return this;
  }
  // shorthand: unit geometry key + transform numbers
  p(key, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, mul = 1) { return this.add(UNIT[key], TM(x, y, z, sx, sy, sz, rx, ry, rz), color, mul); }
  get empty() { return this.n === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------------------
// Material cache. Actors use plain coloured Lambert materials shared by colour.
// ---------------------------------------------------------------------------
const matCache = new Map();
export function lam(hex, emissive = 0, emi = 1) {
  const key = hex + '|' + emissive + '|' + emi;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color: hex });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emi; }
    m.userData.key = key;
    matCache.set(key, m);
  }
  return m;
}
// unlit glowing material (bloom source). mul > 1 pushes it over the bloom threshold.
export function glow(hex, mul = 2, opacity = 1) {
  const key = 'g' + hex + '|' + mul + '|' + opacity;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(mul), toneMapped: true });
    if (opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
    m.userData.key = key; m.userData.glow = true;
    matCache.set(key, m);
  }
  return m;
}
// derived variants of a material (hit flash, frost, phased, hover) cached on the base material
export function variant(mat, kind) {
  if (!kind) return mat;
  const v = mat.userData.var || (mat.userData.var = {});
  if (v[kind]) return v[kind];
  const m = mat.clone(); m.userData = { key: (mat.userData.key || '') + kind };
  if (kind === 'flash') { if (m.emissive) { m.emissive = new THREE.Color(0xffffff); m.emissive = new THREE.Color(0xffe6cc); m.emissiveIntensity = 0.42; } else m.color = m.color.clone().multiplyScalar(1.25); }
  else if (kind === 'frost') { m.color = m.color.clone().lerp(new THREE.Color(0x8fc4ff), 0.55); if (m.emissive) { m.emissive = new THREE.Color(0x1a3a66); m.emissiveIntensity = 0.6; } }
  else if (kind === 'phased') { m.transparent = true; m.opacity = 0.22; m.depthWrite = false; }
  else if (kind === 'hover') { if (m.emissive) { m.emissive = m.emissive.clone().lerp(new THREE.Color(0xffe2b0), 0.6); m.emissiveIntensity = Math.max(0.35, m.emissiveIntensity); } }
  else if (kind === 'burn') { if (m.emissive) { m.emissive = new THREE.Color(0xff5a10); m.emissiveIntensity = 0.3; } }
  else if (kind === 'fuse') { if (m.emissive) { m.emissive = new THREE.Color(0xff6a10); m.emissiveIntensity = 0.8; } }
  v[kind] = m;
  return m;
}

// ---------------------------------------------------------------------------
// Procedural textures
// ---------------------------------------------------------------------------
function hashN(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s, wrap) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = (v) => ((v % wrap) + wrap) % wrap;
  const a = hashN(w(xi), w(yi), s), b = hashN(w(xi + 1), w(yi), s), c = hashN(w(xi), w(yi + 1), s), d = hashN(w(xi + 1), w(yi + 1), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// tileable fbm in [0,1]
export function tileNoise(u, v, seed, base = 4, oct = 4) {
  let s = 0, amp = 0.5, n = 0, f = base;
  for (let i = 0; i < oct; i++) { s += vnoise(u * f, v * f, seed + i * 13, f) * amp; n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}

export function makeDetailTexture(size = 256) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(size, size); const d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const n = tileNoise(u, v, 3, 4, 5), g = hashN(x, y, 9);
    let val = 0.72 + (n - 0.5) * 0.55 + (g - 0.5) * 0.16;
    const crack = tileNoise(u, v, 21, 8, 3); if (Math.abs(crack - 0.5) < 0.012) val -= 0.14;
    val = Math.max(0, Math.min(1, val)) * 255;
    const i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

// stone block pattern for walls (greyscale multiply)
export function makeBrickTexture(size = 256) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#5a5a5a'; ctx.fillRect(0, 0, size, size);
  const rows = 8, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4, cw = size / cols, off = (r % 2) * cw * 0.5;
    for (let c = -1; c < cols + 1; c++) {
      const sh = 150 + Math.floor(hashN(c & 3, r, 5) * 95);
      ctx.fillStyle = `rgb(${sh},${sh},${sh})`;
      ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const img = ctx.getImageData(0, 0, size, size); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

export function makeWaterNormal(size = 128) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(size, size); const d = img.data;
  const h = (x, y) => tileNoise(((x + size) % size) / size, ((y + size) % size) / size, 77, 4, 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6;
    const l = Math.hypot(dx, dy, 1); const i = (y * size + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}

// soft radial sprite used for glows
export function makeGlowTexture(size = 64) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace;
  return t;
}

export const hash01 = hashN;
export const facingToRy = (f) => Math.PI / 2 - f;
export function dampAngle(cur, target, k) { let d = target - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return cur + d * k; }
