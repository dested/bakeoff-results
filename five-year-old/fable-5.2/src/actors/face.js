// Eyes, brows, mouths and puffing cheeks that can be stuck on anything:
// unicorns, the sun, a hill. set() picks an expression, update() moves it.
import * as THREE from 'three';
import { toyMaterial, models } from '../world/toy.js';
import { clamp, damp, lerp } from '../util.js';

let G; const tintGeo = (g, fn) => { const p = g.attributes.position, c = new Uint8Array(p.count * 4); for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c.set([k[0] * 255, k[1] * 255, k[2] * 255, 255], i * 4); } g.setAttribute('tint', new THREE.BufferAttribute(c, 4, true)); return g; };
function merge(list) { // positions+normals+index only
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint16Array(m); let a = 0, b = 0;
  for (const g of list) { P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); for (let i = 0; i < g.index.count; i++) I[b++] = g.index.array[i] + a; a += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
const rod = (x1, y1, x2, y2, r) => { const l = Math.hypot(x2 - x1, y2 - y1), g = new THREE.CapsuleGeometry(r, l, 4, 8); g.rotateZ(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2); g.translate((x1 + x2) / 2, (y1 + y2) / 2, 0); return g; };
const arc = (r, t, a0, a1) => { const g = new THREE.TorusGeometry(r, t, 8, 20, a1 - a0); g.rotateZ(a0); const c0 = new THREE.SphereGeometry(t, 8, 6), c1 = c0.clone(); c0.translate(Math.cos(a0) * r, Math.sin(a0) * r, 0); c1.translate(Math.cos(a1) * r, Math.sin(a1) * r, 0); return merge([g, c0, c1]); };
function shared() {
  if (G) return G; G = {};
  G.ball = new THREE.SphereGeometry(1, 28, 20);
  G.happy = arc(0.78, 0.2, 0.35, Math.PI - 0.35); G.happy.translate(0, -0.35, 0);
  G.shut = arc(0.78, 0.17, Math.PI + 0.45, Math.PI * 2 - 0.45); G.shut.translate(0, 0.45, 0);
  G.tightL = merge([rod(0.7, 0.5, -0.55, 0, 0.18), rod(0.7, -0.5, -0.55, 0, 0.18)]); G.tightR = merge([rod(-0.7, 0.5, 0.55, 0, 0.18), rod(-0.7, -0.5, 0.55, 0, 0.18)]);
  G.x = merge([rod(-0.6, 0.6, 0.6, -0.6, 0.18), rod(-0.6, -0.6, 0.6, 0.6, 0.18)]);
  G.smile = arc(0.8, 0.15, Math.PI + 0.35, Math.PI * 2 - 0.35); G.smile.translate(0, 0.55, 0);
  G.hold = merge([rod(-0.75, 0, -0.4, 0.2, 0.13), rod(-0.4, 0.2, 0, -0.1, 0.13), rod(0, -0.1, 0.4, 0.2, 0.13), rod(0.4, 0.2, 0.75, 0, 0.13)]);
  const sh = new THREE.Shape(); sh.moveTo(-0.9, 0.25); sh.quadraticCurveTo(0, 0.5, 0.9, 0.25); sh.bezierCurveTo(0.95, -1.15, -0.95, -1.15, -0.9, 0.25); G.open = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 14 }); G.open.translate(0, 0.1, -0.1);
  G.brow = rod(-0.55, 0, 0.55, 0, 0.16); G.lash = merge([rod(0.5, 0.55, 1.15, 0.95, 0.1), rod(0.75, 0.2, 1.4, 0.4, 0.1), rod(0.2, 0.8, 0.6, 1.4, 0.1)]);
  G.lashR = G.lash.clone(); G.lashR.scale(-1, 1, 1); const ix = G.lashR.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return G;
}

export const LOOKS = {
  calm: { eye: 'open', mouth: 'smile', brow: 0, up: 0 }, happy: { eye: 'happy', mouth: 'open', brow: 0.1, up: 0.2 }, laugh: { eye: 'happy', mouth: 'open', brow: 0.2, up: 0.4 }, hold: { eye: 'wide', mouth: 'hold', brow: 0.35, up: 0.3 }, strain: { eye: 'tight', mouth: 'hold', brow: -0.5, up: -0.1 },
  shock: { eye: 'wide', mouth: 'o', brow: 0.3, up: 0.7 }, relief: { eye: 'shut', mouth: 'open', brow: 0.4, up: 0.3 }, faint: { eye: 'x', mouth: 'o', brow: 0.4, up: 0 }, sleep: { eye: 'shut', mouth: 'smile', brow: 0.1, up: 0 }, snore: { eye: 'shut', mouth: 'o', brow: 0.1, up: 0 }, yawn: { eye: 'tight', mouth: 'bigo', brow: 0.4, up: 0.5 },
  love: { eye: 'heart', mouth: 'open', brow: 0.2, up: 0.4 }, sour: { eye: 'tight', mouth: 'o', brow: -0.4, up: 0 }, proud: { eye: 'happy', mouth: 'smile', brow: 0.1, up: 0.2 }, smug: { eye: 'half', mouth: 'smile', brow: 0.15, up: 0.3 }, side: { eye: 'side', mouth: 'o', brow: 0.2, up: 0.5 }, chew: { eye: 'happy', mouth: 'hold', brow: 0.1, up: 0.1 }, wail: { eye: 'tight', mouth: 'bigo', brow: 0.4, up: 0.2 },
};

export class Face {
  constructor(anchors, { eye = 0.08, mouth = 0.08, color = '#2a1538', skin = '#ffffff', brow = null, lash = false, cheeks = true, flat = 0.4, lift = 0, tallEye = 1.35 } = {}) {
    shared(); this.eyeSize = eye; this.root = new THREE.Group(); this.look = LOOKS.calm; this.blinkT = 1 + Math.random() * 3; this.blink = 0; this.gx = this.gy = 0; this.puff = 0; this.chew = 0; this.eyes = [];
    const c = new THREE.Color(color), lo = c.clone().lerp(new THREE.Color('#b48cff'), 0.55); this.dark = toyMaterial({ rough: 0.12, env: 1.2, tint: false, rim: 0.3, color }); this.ink = toyMaterial({ rough: 0.5, env: 0.3, tint: false, rim: 0.2, color });
    this.white = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.7) }); this.low = new THREE.MeshBasicMaterial({ color: lo, transparent: true, opacity: 0.55, depthWrite: false });
    const q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    for (const [i, k] of ['eyeL', 'eyeR', 'eyeM'].entries()) {
      const a = anchors[k]; if (!a) continue; const g = new THREE.Group(); const n = new THREE.Vector3(...a.n).lerp(z, 0.35).normalize(); g.position.set(...a.p).addScaledVector(n, eye * 0.06 + lift); g.quaternion.setFromUnitVectors(z, n); const sd = i === 1 ? -1 : 1;
      const open = new THREE.Group(), b = new THREE.Mesh(G.ball, this.dark); b.scale.set(eye, eye * tallEye, eye * flat); const h = new THREE.Mesh(G.ball, this.white); h.scale.set(eye * 0.33, eye * 0.4, eye * 0.12); h.position.set(-eye * 0.28, eye * 0.5, eye * flat * 0.86); const h2 = new THREE.Mesh(G.ball, this.white); h2.scale.set(eye * 0.14, eye * 0.16, eye * 0.08); h2.position.set(eye * 0.35, -eye * 0.35, eye * flat * 0.92); const l = new THREE.Mesh(G.ball, this.low); l.scale.set(eye * 0.62, eye * 0.42, eye * 0.1); l.position.set(0, -eye * 0.72, eye * flat * 0.78); open.add(b, h, h2, l);
      if (lash) { const e = new THREE.Mesh(i === 1 ? G.lashR : G.lash, this.ink); e.scale.setScalar(eye * 0.95); e.position.set(0, eye * 0.1, eye * 0.05); open.add(e); }
      const alt = {}; for (const [n2, geo] of [['happy', G.happy], ['shut', G.shut], ['tight', i === 1 ? G.tightR : G.tightL], ['x', G.x]]) { const m = new THREE.Mesh(geo, this.ink); m.scale.set(eye * 1.2, eye * 1.2, eye * 0.8); m.position.z = eye * 0.12; m.visible = false; alt[n2] = m; g.add(m); }
      if (models.heart) { const m = new THREE.Mesh(models.heart.geo, this.heart ??= toyMaterial({ rough: 0.2, glow: 0.25 })); m.scale.setScalar(eye * 6.5); m.visible = false; alt.heart = m; g.add(m); }
      g.add(open); this.root.add(g);
      let bw = null; if (brow) { bw = new THREE.Mesh(G.brow, this.browM ??= toyMaterial({ rough: 0.6, tint: false, color: brow })); bw.scale.setScalar(eye * 0.95); bw.position.set(0, eye * 2.1, eye * 0.1); g.add(bw); }
      this.eyes.push({ g, open, alt, bw, sd, bx: 0 });
    }
    const a = anchors.mouth; if (a) {
      const g = this.mouthG = new THREE.Group(); const n = new THREE.Vector3(...a.n).lerp(z, 0.3).normalize(); g.position.set(...a.p).addScaledVector(n, mouth * 0.05 + lift); g.quaternion.setFromUnitVectors(z, n); g.scale.setScalar(mouth); this.root.add(g); this.m = {};
      const tongue = toyMaterial({ color: '#ff7d95', tint: false, rough: 0.4 }), inside = toyMaterial({ color: '#7a1f3d', tint: false, rough: 0.7, rim: 0.2 });
      this.m.smile = new THREE.Mesh(G.smile, this.ink); const op = this.m.open = new THREE.Group(); op.add(new THREE.Mesh(G.open, inside)); const t = new THREE.Mesh(G.ball, tongue); t.scale.set(0.5, 0.36, 0.14); t.position.set(0, -0.42, 0.08); op.add(t); this.m.hold = new THREE.Mesh(G.hold, this.ink);
      const o1 = this.m.o = new THREE.Mesh(G.ball, inside); o1.scale.set(0.42, 0.52, 0.2); const o2 = this.m.bigo = new THREE.Group(); const oo = new THREE.Mesh(G.ball, inside); oo.scale.set(0.75, 1.0, 0.22); const t2 = t.clone(); t2.position.set(0, -0.55, 0.14); t2.scale.set(0.42, 0.3, 0.12); o2.add(oo, t2);
      for (const k in this.m) { this.m[k].visible = k === 'smile'; g.add(this.m[k]); }
      if (cheeks) { this.ck = []; const sm = toyMaterial({ color: skin, tint: false, rough: 0.5 }); for (const s of [-1, 1]) { const c2 = new THREE.Mesh(G.ball, sm); c2.position.set(s * 1.5, 0.25, -0.75); c2.scale.setScalar(0.01); g.add(c2); this.ck.push(c2); } }
    }
  }
  set(name) { this.look = LOOKS[name] ?? LOOKS.calm; }
  update(dt) {
    const L = this.look, e = this.eyeSize; this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = 1.6 + Math.random() * 3.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5);
    const bl = this.blink > 0 ? Math.abs(this.blink * 2 - 1) : 1; const alt = L.eye in this.eyes[0].alt ? L.eye : null;
    for (const y of this.eyes) {
      y.open.visible = !alt; for (const k in y.alt) y.alt[k].visible = k === alt;
      if (!alt) { const w = L.eye === 'wide' ? 1.18 : 1, sq = L.eye === 'half' ? 0.5 : 1; y.open.scale.set(w, Math.max(0.1, bl) * w * sq, 1); const gx = L.eye === 'side' ? 0.45 : this.gx; y.open.position.set(gx * e * 0.5, this.gy * e * 0.4, 0); }
      if (y.bw) { y.bx = damp(y.bx, 1, 10, dt); y.bw.rotation.z = damp(y.bw.rotation.z, -y.sd * L.brow, 14, dt); y.bw.position.y = damp(y.bw.position.y, e * (2.05 + L.up * 0.7 - (1 - bl) * 0.2), 14, dt); }
    }
    if (this.m) { for (const k in this.m) this.m[k].visible = k === L.mouth; const ch = 1 + Math.sin(this.chew * 22) * 0.25 * (this.chew > 0 ? 1 : 0); this.m.hold.scale.set(1, ch, 1); if (this.ck) for (const c of this.ck) { const s = Math.max(0.01, this.puff * 1.05); c.scale.set(s, s * 0.92, s); c.visible = this.puff > 0.04; } }
    if (this.chew > 0) this.chew -= dt;
  }
}
