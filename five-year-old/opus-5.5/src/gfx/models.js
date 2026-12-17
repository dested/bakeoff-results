// Unpacks the sculpted models made by sculpt/bake.mjs.
import * as THREE from 'three';
import { toy } from './toy.js';

export const MODELS = {};
export function unpack(buf) {
  const dv = new DataView(buf), jl = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), o = 4 + jl;
  for (const [name, h] of Object.entries(head)) {
    const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, o + h.p, h.n * 4), P = new Float32Array(h.n * 3);
    for (let i = 0; i < h.n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = q[i * 4 + j] * h.s + h.lo[j];
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, o + h.q, h.n * 4), 4), 3, 0, true));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(buf, o + h.c, h.n * 4), 4, true));
    if (h.bi !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + h.bi, h.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + h.bw, h.n * 4), 4, true)); }
    if (h.ex !== undefined) g.setAttribute('extra', new THREE.BufferAttribute(new Uint8Array(buf, o + h.ex, h.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(h.n < 65536 ? new Uint16Array(buf, o + h.x, h.i) : new Uint32Array(buf, o + h.x, h.i), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...h.lo), new THREE.Vector3(...h.hi));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    g.userData = h.meta || {};
    MODELS[name] = g;
  }
}
let shared = null;
export const sharedToy = () => (shared ||= toy());
export function model(name, { mat, scale = 1, cast = true, receive = true } = {}) {
  const g = MODELS[name]; if (!g) console.warn('no model', name);
  const m = new THREE.Mesh(g || new THREE.BufferGeometry(), mat || sharedToy());
  m.scale.setScalar(scale); m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  if (mat?.userData.depth) m.customDepthMaterial = mat.userData.depth;
  return m;
}
