// Manes and tails: fat glossy locks. Each is one instance bent along a curve whose
// points trail behind on springs, so every move ends in a wobble.
import * as THREE from 'three';
import { toy } from './toy.js';

const CAP = 170;
export class Hair {
  constructor(scene) {
    const R = 12, L = 16, P = [], I = [];
    for (let j = 0; j <= L; j++) for (let i = 0; i < R; i++) P.push(j / L, (i / R) * Math.PI * 2, 0);
    for (let j = 0; j < L; j++) for (let i = 0; i < R; i++) { const a = j * R + i, b = j * R + ((i + 1) % R); I.push(a, a + R, b, b, a + R, b + R); }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setIndex(I);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map(() => 0), 3));
    const n = (P.length / 3), t = new Uint8Array(n * 4).fill(255); for (let j = 0; j <= L; j++) for (let i = 0; i < R; i++) t[(j * R + i) * 4 + 3] = 150 + 105 * Math.min(1, j / 5); g.setAttribute('tint', new THREE.BufferAttribute(t, 4, true));
    this.at = {};
    for (const [k, w] of [['c0', 3], ['c1', 3], ['c2', 3], ['c3', 3], ['cr', 3], ['cs', 3], ['itint', 3], ['itint2', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.at[k] = a; }
    const pars = `attribute vec3 c0,c1,c2,c3,cr,cs,itint2; varying float vLen; varying float vAng; varying vec3 vTip;`;
    const deform = `{
      float t = position.x, a = position.y, u = 1. - t;
      vec3 p = c0*u*u*u + c1*3.*u*u*t + c2*3.*u*t*t + c3*t*t*t;
      vec3 T = normalize((c1-c0)*u*u + (c2-c1)*2.*u*t + (c3-c2)*t*t + vec3(1e-4));
      vec3 B = normalize(cross(T, cr)), N = cross(B, T);
      float q = pow(t, .74), r = cs.x * (pow(max(sin(3.14159*min(q*.90+.10,1.)), 0.), .55) * .98 + .08*(1.-t)), k = cs.y;
      float lob = 1. + .07*cos(a*4. + t*2.5);
      vec3 d = B*cos(a)*r*lob + N*sin(a)*r*k*lob;
      transformed = p + d; objectNormal = normalize(B*cos(a)*k + N*sin(a) + T*(t-.45)*.9);
      vLen = t; vAng = a; vTip = itint2;
    }`;
    const m = toy({ gloss: 0.9, pars: pars, deform, instTint: true, fpars: 'varying float vLen; varying float vAng; varying vec3 vTip;',
      base: `{ float s = .5+.5*cos(vAng*4.+vLen*2.5); base = mix(base, vTip, smoothstep(.30,1.,vLen)*.8); base = mix(base*base*.95, base, .45+.55*s); glow += base*.10; }` });
    // the shadow pass does not know about tint
    this.mesh = new THREE.Mesh(g, m); this.mesh.customDepthMaterial = m.userData.depth; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    g.instanceCount = 0; scene.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  lock(p, ref, r, flat, c, c2) {
    if (this.n >= CAP) return; const i = this.n++, A = this.at;
    A.c0.setXYZ(i, p[0].x, p[0].y, p[0].z); A.c1.setXYZ(i, p[1].x, p[1].y, p[1].z); A.c2.setXYZ(i, p[2].x, p[2].y, p[2].z); A.c3.setXYZ(i, p[3].x, p[3].y, p[3].z);
    A.cr.setXYZ(i, ref.x, ref.y, ref.z); A.cs.setXYZ(i, r, flat, 0); A.itint.setXYZ(i, c.r, c.g, c.b); A.itint2.setXYZ(i, c2.r, c2.g, c2.b);
  }
  end() { this.geo.instanceCount = this.n; for (const k in this.at) this.at[k].needsUpdate = true; }
}
