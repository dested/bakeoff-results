// Instanced lit solids for FX: rock debris (physics), erupting spikes, arrows. THREE coords.
import * as THREE from 'three';

function jitter(geo, amt, seed = 1) {
  const p = geo.getAttribute('position');
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = map.get(key);
    if (!o) { o = [rnd() * amt, rnd() * amt, rnd() * amt]; map.set(key, o); }
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

function mergeGeos(list) {
  // minimal merge of non-indexed geometries with position+normal
  let n = 0; for (const g of list) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    const p = g.getAttribute('position').array, q = g.getAttribute('normal').array;
    pos.set(p, o); nor.set(q, o); o += p.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

const F = ['px', 'py', 'pz', 'vx', 'vy', 'vz', 'rx', 'ry', 'rz', 'wx', 'wy', 'wz', 'sc', 'sy', 'age', 'life', 'mode', 'cr', 'cg', 'cb', 'k1', 'k2', 'k3'];

export class SolidPool {
  constructor(geo, mat, cap, root) {
    this.cap = cap;
    this.icap = cap + 128;
    for (const f of F) this[f] = new Float32Array(cap);
    this.n = 0;
    this.mesh = new THREE.InstancedMesh(geo, mat, this.icap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.icap * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    root.add(this.mesh);
    this.cursor = 0;
  }

  // mode 0 debris, 1 spike (rise/hold/sink), 2 falling arrow (sticks into ground)
  spawn(mode, x, y, z, vx, vy, vz, scale, life, color) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.mode[i] = mode;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.rx[i] = Math.random() * 6.28; this.ry[i] = Math.random() * 6.28; this.rz[i] = Math.random() * 6.28;
    this.wx[i] = (Math.random() - 0.5) * 14; this.wy[i] = (Math.random() - 0.5) * 14; this.wz[i] = (Math.random() - 0.5) * 14;
    this.sc[i] = scale; this.sy[i] = 1; this.age[i] = 0; this.life[i] = life;
    _c.set(color ?? 0x55504a);
    this.cr[i] = _c.r; this.cg[i] = _c.g; this.cb[i] = _c.b;
    this.k1[i] = 0; this.k2[i] = 0; this.k3[i] = 0;
    return i;
  }

  _kill(i) { const l = --this.n; if (i !== l) for (const f of F) this[f][i] = this[f][l]; }

  simulate(dt) {
    const { px, py, pz, vx, vy, vz, age, life, mode, sc } = this;
    let i = 0;
    while (i < this.n) {
      age[i] += dt;
      if (age[i] >= life[i]) { this._kill(i); continue; }
      const m = mode[i];
      if (m === 0) {
        vy[i] -= 22 * dt;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        this.rx[i] += this.wx[i] * dt; this.ry[i] += this.wy[i] * dt; this.rz[i] += this.wz[i] * dt;
        const fl = sc[i] * 0.4;
        if (py[i] < fl) {
          py[i] = fl;
          if (vy[i] < 0) vy[i] = -vy[i] * 0.3;
          vx[i] *= 0.55; vz[i] *= 0.55;
          this.wx[i] *= 0.5; this.wy[i] *= 0.5; this.wz[i] *= 0.5;
        }
      } else if (m === 2) {
        if (this.k1[i] === 0) {
          px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
          if (py[i] <= 0.15) { py[i] = 0.15; this.k1[i] = 1; this.k2[i] = age[i]; }
        } else if (age[i] > life[i] - 0.3) {
          // sink along the shaft
          const s = dt / 0.3 * 0.9;
          const L = Math.hypot(vx[i], vy[i], vz[i]) || 1;
          px[i] += vx[i] / L * s; py[i] += vy[i] / L * s; pz[i] += vz[i] / L * s;
        }
      }
      i++;
    }
    const mesh = this.mesh, arr = mesh.instanceMatrix.array, carr = mesh.instanceColor.array;
    for (let j = 0; j < this.n; j++) {
      const m = mode[j];
      const t = age[j], L = life[j];
      let s = sc[j], sy = 1;
      _p.set(px[j], py[j], pz[j]);
      if (m === 0) {
        const fade = L - t < 0.5 ? (L - t) / 0.5 : 1;
        s *= fade;
        _e.set(this.rx[j], this.ry[j], this.rz[j], 'XYZ'); _q.setFromEuler(_e);
        _s.set(s, s * 0.8, s);
      } else if (m === 1) {
        // spike: rise with overshoot during k3 seconds, hold, sink last 0.35s
        const rise = Math.max(0.0001, this.k3[j]);
        let k;
        if (t < rise) { const u = t / rise; k = 1 + 0.25 * Math.sin(u * Math.PI) ; k *= u < 1 ? 1 - Math.pow(1 - u, 3) : 1; }
        else k = 1;
        const sink = Math.min(0.35, L * 0.4);
        if (L - t < sink) { const u = (L - t) / sink; _p.y -= (1 - u) * sc[j] * this.sy[j] * 1.1; }
        _e.set(this.vx[j], this.ry[j], this.vz[j], 'XZY'); _q.setFromEuler(_e);
        sy = k;
        _s.set(s, s * this.sy[j] * sy, s);
      } else {
        _q.setFromUnitVectors(_up, _p2.set(vx[j], vy[j], vz[j]).normalize());
        _s.set(s, s, s);
      }
      _m.compose(_p, _q, _s);
      _m.toArray(arr, j * 16);
      carr[j * 3] = this.cr[j]; carr[j * 3 + 1] = this.cg[j]; carr[j * 3 + 2] = this.cb[j];
    }
    this.cursor = this.n;
  }

  // immediate (this frame) instance oriented along direction (dx,dy,dz)
  draw(x, y, z, dx, dy, dz, scale, color) {
    const j = this.cursor; if (j >= this.icap) return;
    this.cursor++;
    _p.set(x, y, z);
    _q.setFromUnitVectors(_up, _p2.set(dx, dy, dz).normalize());
    _s.set(scale, scale, scale);
    _m.compose(_p, _q, _s);
    _m.toArray(this.mesh.instanceMatrix.array, j * 16);
    _c.set(color ?? 0xffffff);
    const c = this.mesh.instanceColor.array; c[j * 3] = _c.r; c[j * 3 + 1] = _c.g; c[j * 3 + 2] = _c.b;
  }

  commit() {
    const n = this.cursor;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    const im = this.mesh.instanceMatrix, ic = this.mesh.instanceColor;
    im.clearUpdateRanges(); ic.clearUpdateRanges();
    if (n > 0) { im.addUpdateRange(0, n * 16); ic.addUpdateRange(0, n * 3); im.needsUpdate = true; ic.needsUpdate = true; }
  }
}
const _up = new THREE.Vector3(0, 1, 0), _p2 = new THREE.Vector3();

export function makeRockGeo() {
  const g = new THREE.IcosahedronGeometry(0.5, 0).toNonIndexed();
  return jitter(g, 0.28, 7);
}

export function makeSpikeGeo() {
  const g = new THREE.ConeGeometry(0.42, 1.6, 5, 2).toNonIndexed();
  g.translate(0, 0.8, 0);
  return jitter(g, 0.12, 3);
}

export function makeThornGeo() {
  const g = new THREE.ConeGeometry(0.09, 1.1, 4, 3).toNonIndexed();
  g.translate(0, 0.55, 0);
  // curve the thorn
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + 0.25 * (y / 1.1) * (y / 1.1)); }
  g.computeVertexNormals();
  return g;
}

export function makeArrowGeo() {
  // arrow along +Y, tip at y=+0.5
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, 0.85, 5).toNonIndexed(); shaft.translate(0, 0, 0);
  const head = new THREE.ConeGeometry(0.055, 0.16, 4).toNonIndexed(); head.translate(0, 0.5, 0);
  const f1 = new THREE.BoxGeometry(0.12, 0.18, 0.004).toNonIndexed(); f1.translate(0, -0.34, 0);
  const f2 = new THREE.BoxGeometry(0.004, 0.18, 0.12).toNonIndexed(); f2.translate(0, -0.34, 0);
  return mergeGeos([shaft, head, f1, f2]);
}
