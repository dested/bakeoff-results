import * as THREE from 'three';
const N = 700;
/** Sparks: short stretched quads, additive, pulled down by gravity and bouncing once. */
export class Particles {
  mesh: THREE.InstancedMesh; private p = new Float32Array(N * 3); private v = new Float32Array(N * 3); private life = new Float32Array(N); private max = new Float32Array(N); private next = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private c = new THREE.Color(); private col = new Float32Array(N * 3); private s = new THREE.Vector3(); private o = new THREE.Vector3(); private dir = new THREE.Vector3(); private x = new THREE.Vector3(1, 0, 0);
  constructor() { const g = new THREE.BoxGeometry(1, 1, 1); this.mesh = new THREE.InstancedMesh(g, Object.assign(new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), { keep: true }), N); this.mesh.renderOrder = 5; for (let i = 0; i < N; i++) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.setRGB(0, 0, 0)); } }
  clear() { this.life.fill(0); }
  burst(x: number, y: number, z: number, n: number, c: THREE.Color, speed: number) { for (let k = 0; k < n; k++) { const i = this.next; this.next = (this.next + 1) % N; const a = Math.random() * 6.283, e = Math.random() * 1.1, s = speed * (0.35 + Math.random() * 0.9); this.p.set([x, y, z], i * 3); this.v.set([Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * 0.9, Math.sin(a) * Math.cos(e) * s], i * 3); this.life[i] = this.max[i] = 0.18 + Math.random() * 0.34; this.col.set([c.r * 5, c.g * 5, c.b * 5], i * 3); } }
  update(dt: number) {
    for (let i = 0; i < N; i++) { if (this.life[i] <= 0) { if (this.max[i]) { this.max[i] = 0; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); } continue; } this.life[i] -= dt; const o = i * 3, v = this.v, p = this.p; v[o + 1] -= 1500 * dt; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; if (p[o + 1] < 1) { p[o + 1] = 1; v[o + 1] *= -0.4; } const k = Math.max(0, this.life[i] / this.max[i]); this.dir.set(v[o], v[o + 1], v[o + 2]); const sp = this.dir.length() || 1; this.q.setFromUnitVectors(this.x, this.dir.divideScalar(sp)); this.s.set(Math.max(1.5, sp * 0.02), 1.1 * k, 1.1 * k); this.o.set(p[o], p[o + 1], p[o + 2]); this.m.compose(this.o, this.q, this.s); this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.setRGB(this.col[o] * k, this.col[o + 1] * k, this.col[o + 2] * k)); }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
