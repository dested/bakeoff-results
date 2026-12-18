// Instanced camera-facing quad pool: simulated particles + immediate-mode quads/segments.
// All coordinates here are THREE space (x, y = height, z).
import * as THREE from 'three';

const VS = /* glsl */`
attribute vec3 iPos;
attribute vec3 iTail;
attribute vec4 iCol;
attribute vec4 iMisc; // size, rot, sprite, aspect
varying vec2 vUv;
varying vec4 vCol;
varying float vSpr;
varying float vFogDepth;
varying float vSize;
void main() {
  vec4 h = modelViewMatrix * vec4(iPos, 1.0);
  float size = iMisc.x;
  vec3 p;
  if (dot(iTail, iTail) > 1e-8) {
    vec4 t = modelViewMatrix * vec4(iPos - iTail, 1.0);
    vec2 d = h.xy - t.xy;
    float L = length(d);
    vec2 dir = L > 1e-5 ? d / L : vec2(0.0, 1.0);
    vec2 n = vec2(dir.y, -dir.x);
    float k = position.y + 0.5;
    p = mix(t.xyz, h.xyz, k);
    p.xy += dir * position.y * size * 0.5 + n * position.x * size;
  } else {
    float c = cos(iMisc.y), s = sin(iMisc.y);
    vec2 q = vec2(position.x * iMisc.w, position.y) * size;
    p = h.xyz + vec3(c * q.x - s * q.y, s * q.x + c * q.y, 0.0);
    // push big sprites toward the camera so they do not clip into the ground (cheap soft-particle substitute)
    p.z += min(size * 0.5, 3.0);
  }
  vUv = position.xy + 0.5;
  vCol = iCol;
  vSpr = iMisc.z;
  vSize = size;
  vFogDepth = -p.z;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;

const FS = /* glsl */`
uniform sampler2D map;
uniform float uBlend;
uniform float uGain;
varying vec2 vUv;
varying vec4 vCol;
varying float vSpr;
varying float vFogDepth;
varying float vSize;
#ifdef USE_FOG
uniform vec3 fogColor;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;
uniform float fogFar;
#endif
#endif
void main() {
  float cell = floor(vSpr + 0.5);
  float cx = mod(cell, 4.0), cy = floor(cell / 4.0);
  vec2 uv = clamp(vUv, 0.004, 0.996);
  vec2 auv = vec2((cx + uv.x) * 0.25, 1.0 - (cy + 1.0 - uv.y) * 0.25);
  vec4 t = texture2D(map, auv);
  float a = t.a * vCol.a;
  if (a < 0.002) discard;
  vec3 c = vCol.rgb * t.rgb * a;
  c *= mix(1.0, uGain, smoothstep(0.6, 2.5, vSize));
  float oa = a * uBlend;
#ifdef USE_FOG
#ifdef FOG_EXP2
  float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
#else
  float ff = smoothstep(fogNear, fogFar, vFogDepth);
#endif
  c = c * (1.0 - ff) + fogColor * ff * oa;
#endif
  gl_FragColor = vec4(clamp(c, 0.0, 40.0), clamp(oa, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const FIELDS = ['px', 'py', 'pz', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'r0', 'g0', 'b0', 'r1', 'g1', 'b1',
  'al', 'dr', 'gr', 'sp', 'ro', 'rs', 'st', 'fi', 'fo', 'ob', 'pl', 'ax', 'ay', 'az', 'fl', 'fk', 'wb', 'fp', 'sd', 'stc'];

export class QuadPool {
  constructor(cap, atlas, additive, renderOrder) {
    this.cap = cap;
    this.n = 0; // live simulated particles
    this.load = 0; // approx. bright area of big sprites (for the brightness governor)
    this.cursor = 0; // GPU write cursor
    for (const f of FIELDS) this[f] = new Float32Array(cap);
    const icap = cap + 4096; // headroom for immediate quads
    this.icap = icap;
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(icap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aTail = mk(3); this.aCol = mk(4); this.aMisc = mk(4);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iTail', this.aTail);
    g.setAttribute('iCol', this.aCol); g.setAttribute('iMisc', this.aMisc);
    g.instanceCount = 0;
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uBlend: { value: additive ? 0 : 1 }, uGain: { value: 1 } }]),
      vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, depthTest: true, fog: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mat.uniforms.map.value = atlas;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
  }

  // allocate a simulated particle; caller fills the fields. Returns -1 if full.
  alloc() {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.age[i] = 0; this.life[i] = 1;
    this.vx[i] = this.vy[i] = this.vz[i] = 0;
    this.s0[i] = this.s1[i] = 0.3;
    this.r0[i] = this.g0[i] = this.b0[i] = this.r1[i] = this.g1[i] = this.b1[i] = 1;
    this.al[i] = 1; this.dr[i] = 0; this.gr[i] = 0; this.sp[i] = 0; this.ro[i] = 0; this.rs[i] = 0;
    this.st[i] = 0; this.fi[i] = 0.08; this.fo[i] = 0.35; this.ob[i] = 0; this.pl[i] = 0;
    this.ax[i] = this.ay[i] = this.az[i] = 0; this.fl[i] = 0; this.fk[i] = 0; this.wb[i] = 0; this.fp[i] = 0;
    this.sd[i] = Math.random() * 100; this.stc[i] = 0;
    return i;
  }

  _kill(i) {
    const last = --this.n;
    if (i !== last) for (const f of FIELDS) this[f][i] = this[f][last];
  }

  clear() { this.n = 0; }

  simulate(dt) {
    const { px, py, pz, vx, vy, vz, age, life, dr, gr, ob, pl, ax, ay, az, fl, wb, sd, rs, ro } = this;
    let i = 0;
    while (i < this.n) {
      const ag = age[i] + dt;
      if (ag >= life[i]) { this._kill(i); continue; }
      age[i] = ag;
      if (dr[i] > 0) { const k = Math.exp(-dr[i] * dt); vx[i] *= k; vy[i] *= k; vz[i] *= k; }
      vy[i] -= gr[i] * dt;
      if (pl[i] !== 0) {
        const dx = ax[i] - px[i], dy = ay[i] - py[i], dz = az[i] - pz[i];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        const f = pl[i] * dt / d;
        vx[i] += dx * f; vy[i] += dy * f; vz[i] += dz * f;
      }
      if (wb[i] !== 0) {
        const s = sd[i];
        vx[i] += Math.sin(ag * 2.3 + s) * wb[i] * dt;
        vz[i] += Math.cos(ag * 1.9 + s * 1.7) * wb[i] * dt;
      }
      if (ob[i] !== 0) {
        const a = ob[i] * dt, c = Math.cos(a), s = Math.sin(a);
        const dx = px[i] - ax[i], dz = pz[i] - az[i];
        px[i] = ax[i] + dx * c - dz * s; pz[i] = az[i] + dx * s + dz * c;
        const wx = vx[i], wz = vz[i];
        vx[i] = wx * c - wz * s; vz[i] = wx * s + wz * c;
      }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      if (fl[i] > 0 && py[i] < fl[i]) {
        py[i] = fl[i];
        if (vy[i] < 0) vy[i] = -vy[i] * 0.3;
        vx[i] *= 0.6; vz[i] *= 0.6;
      }
      ro[i] += rs[i] * dt;
      i++;
    }
    // write simulated particles
    const P = this.aPos.array, T = this.aTail.array, C = this.aCol.array, M = this.aMisc.array;
    const { s0, s1, r0, g0, b0, r1, g1, b1, al, fi, fo, st, sp, fk, fp, stc } = this;
    let load = 0;
    for (let j = 0; j < this.n; j++) {
      const t = age[j] / life[j];
      let a = al[j];
      if (t < fi[j]) a *= t / fi[j];
      else if (t > fo[j]) { const u = (t - fo[j]) / (1 - fo[j]); a *= 1 - u * u * (3 - 2 * u); }
      if (fk[j] > 0) a *= 0.55 + 0.45 * Math.sin(age[j] * fk[j] + sd[j] * 7.0);
      const k3 = j * 3, k4 = j * 4;
      P[k3] = px[j]; P[k3 + 1] = py[j]; P[k3 + 2] = pz[j];
      if (st[j] > 0) {
        let tx = vx[j] * st[j], ty = vy[j] * st[j], tz = vz[j] * st[j];
        const L2 = tx * tx + ty * ty + tz * tz, mn = stc[j];
        if (mn > 0 && L2 < mn * mn) { const f = mn / (Math.sqrt(L2) + 1e-6); tx *= f; ty *= f; tz *= f; }
        if (L2 < 1e-6 && mn <= 0) { tx = 0; ty = 0.001; tz = 0; }
        T[k3] = tx; T[k3 + 1] = ty; T[k3 + 2] = tz;
      } else { T[k3] = 0; T[k3 + 1] = 0; T[k3 + 2] = 0; }
      C[k4] = r0[j] + (r1[j] - r0[j]) * t; C[k4 + 1] = g0[j] + (g1[j] - g0[j]) * t; C[k4 + 2] = b0[j] + (b1[j] - b0[j]) * t; C[k4 + 3] = a;
      let asp = 1;
      if (fp[j] > 0) asp = 0.25 + 0.75 * Math.abs(Math.sin(age[j] * fp[j] + sd[j]));
      const sz = s0[j] + (s1[j] - s0[j]) * t;
      if (sz > 0.8) load += sz * sz * a * (C[k4] + C[k4 + 1] + C[k4 + 2]);
      M[k4] = sz; M[k4 + 1] = this.ro[j]; M[k4 + 2] = sp[j]; M[k4 + 3] = asp;
    }
    this.cursor = this.n;
    this.load = load;
  }

  // immediate billboard (this frame only)
  quad(x, y, z, size, r, g, b, a, spr, rot = 0, aspect = 1) {
    const j = this.cursor; if (j >= this.icap) return;
    this.cursor++;
    const k3 = j * 3, k4 = j * 4, P = this.aPos.array, T = this.aTail.array, C = this.aCol.array, M = this.aMisc.array;
    P[k3] = x; P[k3 + 1] = y; P[k3 + 2] = z; T[k3] = 0; T[k3 + 1] = 0; T[k3 + 2] = 0;
    C[k4] = r; C[k4 + 1] = g; C[k4 + 2] = b; C[k4 + 3] = a;
    M[k4] = size; M[k4 + 1] = rot; M[k4 + 2] = spr; M[k4 + 3] = aspect;
    if (size > 0.8) this.load += size * size * a * (r + g + b);
  }

  // immediate camera-facing segment from (x0..) to (x1..)
  seg(x0, y0, z0, x1, y1, z1, width, r, g, b, a, spr) {
    const j = this.cursor; if (j >= this.icap) return;
    this.cursor++;
    const k3 = j * 3, k4 = j * 4, P = this.aPos.array, T = this.aTail.array, C = this.aCol.array, M = this.aMisc.array;
    P[k3] = x1; P[k3 + 1] = y1; P[k3 + 2] = z1;
    let tx = x1 - x0, ty = y1 - y0, tz = z1 - z0;
    if (tx * tx + ty * ty + tz * tz < 1e-8) ty = 1e-3;
    T[k3] = tx; T[k3 + 1] = ty; T[k3 + 2] = tz;
    C[k4] = r; C[k4 + 1] = g; C[k4 + 2] = b; C[k4 + 3] = a;
    M[k4] = width; M[k4 + 1] = 0; M[k4 + 2] = spr; M[k4 + 3] = 1;
  }

  commit() {
    const n = this.cursor;
    this.geo.instanceCount = n;
    for (const [attr, s] of [[this.aPos, 3], [this.aTail, 3], [this.aCol, 4], [this.aMisc, 4]]) {
      attr.clearUpdateRanges();
      if (n > 0) { attr.addUpdateRange(0, n * s); attr.needsUpdate = true; }
    }
    this.mesh.visible = n > 0;
  }
}
