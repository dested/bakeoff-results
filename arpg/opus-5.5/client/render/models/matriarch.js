// The Pale Matriarch: colossal moth boss (~6 tall, ~12 wingspan) with patterned wings, glowing eyes and falling dust.
import * as THREE from 'three';
import { Rig, grp, M, G, mat, pulsing, haloSprite, blobShadow, bake, strut, softTex, rng, PI, TAU, clamp01, lerp, smooth, seg, sseg, easeOut, easeOut3, easeIn, bump } from './core.js';

const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;

let wingTex = null, wingEm = null;
function wingTextures() {
  if (wingTex || typeof document === 'undefined') return [wingTex, wingEm];
  const S = 256;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const c1 = mk(), c2 = mk();
  const x = c1.getContext('2d'), e = c2.getContext('2d');
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // two halves: top = fore wing (v 0.5..1), bottom = hind wing (v 0..0.5). Canvas y is flipped vs v.
  const half = (y0, hind) => {
    const g = x.createLinearGradient(0, 0, S, 0);
    g.addColorStop(0, '#d9d1c1'); g.addColorStop(0.55, '#e8e0cf'); g.addColorStop(0.85, '#c9bca4'); g.addColorStop(1, '#8a7c6a');
    x.fillStyle = g; x.fillRect(0, y0, S, S / 2);
    // veins radiating from the base
    x.strokeStyle = 'rgba(110,96,80,0.55)'; x.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      x.beginPath(); x.moveTo(0, y0 + S / 4);
      x.quadraticCurveTo(S * 0.4, y0 + S / 4 + (i - 3) * 10, S, y0 + 8 + i * (S / 2 - 16) / 6);
      x.stroke();
    }
    // darker wavy bands
    x.strokeStyle = 'rgba(90,74,62,0.6)'; x.lineWidth = 5;
    for (const u of [0.35, 0.8]) {
      x.beginPath();
      for (let k = 0; k <= 10; k++) { const yy = y0 + (k / 10) * (S / 2); const xx = u * S + 6 * sin(k * 1.7); k ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
      x.stroke();
    }
    // eye-spot
    const cx = (hind ? 0.5 : 0.6) * S, cy = y0 + S / 4, R = hind ? 34 : 30;
    const ring = (r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
    ring(R, '#3a2a24'); ring(R * 0.78, hind ? '#8a5ad0' : '#e0a040'); ring(R * 0.5, '#1a1218'); ring(R * 0.18, '#f4f0e8');
    const eg = e.createRadialGradient(cx, cy, 0, cx, cy, R);
    eg.addColorStop(0, hind ? '#c090ff' : '#ffc060'); eg.addColorStop(0.45, hind ? '#6040a0' : '#a06020'); eg.addColorStop(0.8, hind ? '#9070e0' : '#ffb050'); eg.addColorStop(1, '#000');
    e.fillStyle = eg; e.beginPath(); e.arc(cx, cy, R, 0, TAU); e.fill();
    // small spots near the margin
    for (let i = 0; i < 4; i++) { x.fillStyle = '#5a4a40'; x.beginPath(); x.arc(S * 0.9, y0 + 14 + i * 30, 5, 0, TAU); x.fill(); }
  };
  half(0, false);
  half(S / 2, true);
  wingTex = new THREE.CanvasTexture(c1);
  wingTex.colorSpace = THREE.SRGBColorSpace;
  wingEm = new THREE.CanvasTexture(c2);
  wingEm.colorSpace = THREE.SRGBColorSpace;
  return [wingTex, wingEm];
}

const wingGeos = {};
function wingGeo(hind) {
  const k = hind ? 'h' : 'f';
  if (wingGeos[k]) return wingGeos[k];
  const s = new THREE.Shape();
  if (!hind) {
    s.moveTo(0, 0.45);
    s.bezierCurveTo(1.6, 1.5, 3.8, 1.6, 5.5, 1.1);
    s.bezierCurveTo(5.9, 0.8, 5.8, 0.2, 5.3, -0.1);
    s.bezierCurveTo(4.4, -0.9, 3.2, -1.6, 2.0, -1.5);
    s.bezierCurveTo(1.0, -1.3, 0.4, -0.9, 0, -0.35);
  } else {
    s.moveTo(0, 0.1);
    s.bezierCurveTo(1.4, 0.4, 3.0, 0.1, 3.7, -0.6);
    s.bezierCurveTo(3.9, -1.2, 3.4, -1.9, 2.9, -2.2);
    s.bezierCurveTo(3.0, -2.9, 3.2, -3.5, 3.0, -3.9);
    s.bezierCurveTo(2.6, -3.6, 2.2, -2.8, 1.9, -2.3);
    s.bezierCurveTo(1.2, -2.0, 0.4, -1.5, 0, -0.7);
  }
  const g = new THREE.ShapeGeometry(s, 10);
  const p = g.attributes.position, uv = g.attributes.uv;
  g.computeBoundingBox();
  const bb = g.boundingBox;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / bb.max.x;
    const vn = (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y);
    uv.setXY(i, u, hind ? vn * 0.5 : 0.5 + vn * 0.5);
  }
  g.rotateX(PI / 2);
  // droop toward the tips and a gentle camber
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Z = p.getZ(i);
    p.setY(i, -0.05 * X * X * 0.25 + 0.12 * sin(Z * 1.2));
  }
  g.computeVertexNormals();
  g.userData.shared = true;
  return (wingGeos[k] = g);
}

class Matriarch extends Rig {
  constructor(o) {
    super('matriarch');
    const r = rng(o.seed);
    this.ph0 = r() * 5;
    this.height = 6.2;
    this.radius = 2.2;
    this.hoverY = 3.3;
    this.phaseN = 1;
    this.shadow = blobShadow(this.root, 4.8, 0.55);
    const [tex, em] = wingTextures();
    this.wingMat = this.own(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.4, side: THREE.DoubleSide, roughness: 0.9 }));
    const fur = mat(0xe6dfd2, { em: 0x2a2620 }), fur2 = mat(0xc4b9a6, { em: 0x1e1a16 }), chitin = mat(0x4a4038, { rough: 0.5 }), dark = mat(0x18141c);
    this.eyeMat = this.own(mat(0x0a0a0a, { em: 0xb090ff, ei: 1.6 }));
    const hover = (this.hover = grp(this.body, 0, this.hoverY, 0));
    hover.userData.bone = true;
    const thorax = (this.thorax = grp(hover, 0, 0, 0));
    thorax.userData.bone = true;
    M(thorax, G.ico(1.15, 1), fur, 0, 0, 0, 0, 0, 0, 1.05, 1.0, 1.2);
    // fur collar / mane
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      M(thorax, G.cone(0.24, 0.8, 5), i % 2 ? fur : fur2, cos(a) * 0.9, 0.4 + 0.1 * sin(a * 3), 0.65 + sin(a) * 0.6, 0, -a + PI / 2, -PI / 2 - 0.5);
    }
    for (let i = 0; i < 7; i++) M(thorax, G.cone(0.2, 0.7, 5), fur2, (i - 3) * 0.22, 0.8 - abs(i - 3) * 0.06, -0.1 - abs(i - 3) * 0.05, -0.9, 0, (i - 3) * 0.12);
    // head with many eyes and feathery antennae
    const head = (this.head = grp(thorax, 0, 0.6, 1.25));
    head.userData.bone = true;
    M(head, G.ico(0.62, 1), fur, 0, 0, 0, 0, 0, 0, 1.15, 0.95, 1);
    for (const x of [-1, 1]) {
      M(head, G.sph(0.3, 8, 6), this.eyeMat, x * 0.46, 0.02, 0.3, 0, 0, 0, 0.8, 1, 1);
      M(head, G.sph(0.11, 6, 4), this.eyeMat, x * 0.2, 0.32, 0.45);
      M(head, G.sph(0.08, 6, 4), this.eyeMat, x * 0.34, 0.42, 0.25);
    }
    M(head, G.sph(0.09, 6, 4), this.eyeMat, 0, 0.45, 0.42);
    M(head, G.tor(0.12, 0.035, 4, 10), chitin, 0, -0.45, 0.35, 0.3);
    haloSprite(head, 0xb090ff, 2.2, 0.22).position.set(0, 0.1, 0.45);
    this.antennae = [];
    for (const x of [-1, 1]) {
      const ag = grp(head, x * 0.25, 0.4, 0.2);
      ag.userData.anim = true;
      ag.rotation.set(-0.5, 0, -x * 0.35);
      let parent = ag;
      for (let i = 0; i < 3; i++) {
        const len = 0.8 - i * 0.12;
        M(parent, G.cyl(0.03, 0.04, len, 4), chitin, 0, len / 2, 0);
        M(parent, G.tbox(0.01, 0.01, len * 0.9, 0.5 - i * 0.12, 0.35 - i * 0.08), fur2, 0, len / 2, 0, 0, PI / 2, 0);
        const n = grp(parent, 0, len, 0);
        n.rotation.x = -0.35;
        n.rotation.z = -x * 0.15;
        parent = n;
      }
      this.antennae.push(ag);
    }
    // abdomen: chained segments going down/back
    this.abd = [];
    let ap = grp(thorax, 0, -0.6, -0.75);
    ap.userData.anim = true;
    ap.rotation.x = 2.4;
    const rads = [1.0, 0.92, 0.78, 0.6, 0.4];
    for (let i = 0; i < rads.length; i++) {
      const rr = rads[i];
      M(ap, G.ico(rr, 1), i % 2 ? fur2 : fur, 0, rr * 0.7, 0, 0, 0, 0, 1, 0.9, 1);
      this.abd.push(ap);
      const n = grp(ap, 0, rr * 1.25, 0);
      n.userData.anim = true;
      ap = n;
    }
    M(ap, G.cone(0.2, 0.45, 6), fur2, 0, 0.15, 0);
    // legs (6), dangling
    this.legs = [];
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 1 : -1, row = Math.floor(i / 2);
      const lg = grp(thorax, x * 0.55, -0.55, 0.55 - row * 0.45);
      lg.userData.anim = true;
      lg.rotation.set(0.3 - row * 0.3, 0, x * 0.5);
      M(lg, G.cyl(0.06, 0.05, 1.0, 5), chitin, 0, -0.5, 0);
      const kn = grp(lg, 0, -1.0, 0);
      kn.userData.anim = true;
      kn.rotation.x = 0.8;
      M(kn, G.cyl(0.05, 0.02, 1.1, 5), chitin, 0, -0.55, 0);
      M(lg, G.ico(0.09, 0), fur2, 0, 0, 0);
      this.legs.push({ lg, kn, x, row });
    }
    // wings: fore + hind per side
    this.wings = [];
    for (const s of [1, -1]) {
      for (const hind of [false, true]) {
        const wg = grp(thorax, s * 0.75, hind ? -0.1 : 0.3, hind ? -0.45 : 0.2);
        wg.userData.anim = true;
        const m = M(wg, wingGeo(hind), this.wingMat, 0, 0, 0, 0, 0, 0, s, 1, 1);
        m.castShadow = true;
        this.wings.push({ wg, s, hind });
      }
    }
    // dust particles
    const N = (this.dustN = 110);
    const pos = new Float32Array(N * 3);
    this.dustV = new Float32Array(N * 3);
    this.dustL = new Float32Array(N);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ownedGeos.push(dg);
    this.dustMat = this.own(new THREE.PointsMaterial({ color: 0xece4d4, size: 0.2, map: softTex(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.dustMat.userData.noFlash = true;
    this.dust = new THREE.Points(dg, this.dustMat);
    this.dust.frustumCulled = false;
    this.root.add(this.dust);
    this.rand = r;
    for (let i = 0; i < N; i++) { this.spawnDust(i, false); this.dustL[i] = r() * 3; }
    this.burst = 0;
    this.thorax.rotation.x = 0.55;
    bake(this, this.body);
  }
  spawnDust(i, burst) {
    const r = this.rand, p = this.dust.geometry.attributes.position.array, v = this.dustV;
    const side = r() < 0.5 ? -1 : 1, d = 0.8 + r() * 5;
    p[i * 3] = side * d;
    p[i * 3 + 1] = this.hover.position.y + (r() - 0.3) * 1.2 + d * 0.15;
    p[i * 3 + 2] = (r() - 0.5) * 2.5;
    v[i * 3] = (r() - 0.5) * 0.4 + (burst ? side * (1 + r() * 2) : 0);
    v[i * 3 + 1] = -0.35 - r() * 0.5 - (burst ? 1.2 * r() : 0);
    v[i * 3 + 2] = (r() - 0.5) * 0.4 + (burst ? 1.5 + r() * 2 : 0);
    this.dustL[i] = 2 + r() * 2.5;
  }
  setPhase(n) {
    this.phaseN = n | 0 || 1;
    const c = this.phaseN >= 3 ? 0xff4a6a : this.phaseN === 2 ? 0xd070ff : 0xb090ff;
    this.eyeMat.emissive.setHex(c);
  }
  pose(dt) {
    const t = this.time + this.ph0, mw = this.moveW;
    const w = 2.6;
    let beat = sin(t * w) + 0.22 * sin(2 * t * w);
    let amp = 0.5, bias = 0.22, sweep = 0.12 * cos(t * w), y = this.hoverY - 0.25 * sin(t * w - 0.4), z = 0, pitch = 0.55 + 0.12 * mw, roll = 0;
    let headX = 0.05 * sin(t * 0.7), ei = 1.5 + 0.4 * sin(t * 1.9), legFlex = 0, abdCurl = 0, emit = 0.6;
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act, aw = this.actW(0.15, 0.25);
      if (a === 'special' || a === 'emote') {
        const up = sseg(p, 0, 0.45), dn = easeOut3(seg(p, 0.45, 0.62));
        bias += (1.05 * up - 1.4 * dn) * aw; amp *= 1 - 0.9 * aw; y += (0.6 * up + 0.5 * dn) * aw - 0.4 * dn * (1 - sseg(p, 0.62, 1)) * aw;
        if (p > 0.45 && p < 0.62) this.burst += dt * 160;
        pitch -= 0.2 * up * aw;
      } else if (a === 'attack' || a === 'slam' || a === 'leap') {
        const rear = bump(p, 0, 0.45), strike = bump(p, 0.35, 0.85);
        pitch += (-0.35 * rear + 0.55 * strike) * aw; y += (0.5 * rear - 1.3 * strike) * aw; z += 1.1 * strike * aw;
        bias += 0.6 * rear * aw; legFlex += 0.8 * strike; headX += 0.3 * strike;
      } else if (a === 'attack2' || a === 'shoot' || a === 'cast') {
        const back = bump(p, 0, 0.45), fw = bump(p, 0.35, 0.8);
        sweep += (-0.4 * back + 0.6 * fw) * aw; bias += 0.5 * back * aw - 0.3 * fw * aw; headX += 0.35 * fw - 0.2 * back; ei += 3 * fw;
        if (p > 0.38 && p < 0.6) this.burst += dt * 90;
      } else if (a === 'channel') {
        const k = aw;
        y += 0.7 * k; bias += 0.4 * k; amp *= 1 - 0.75 * k; ei += 3 * k; abdCurl += 0.3 * k;
        beat += 0.15 * sin(t * 31) * k;
      } else if (a === 'spawn') {
        const rise = easeOut(seg(p, 0, 0.7)), unfold = sseg(p, 0.5, 1);
        y = lerp(-1.5, y, rise); bias = lerp(1.4, bias, unfold); amp *= unfold;
      } else if (a === 'roll' || a === 'spin') {
        roll += TAU * sseg(p, 0, 1) * 0.15;
      }
    }
    const hw = this.hitW;
    if (hw > 0) { roll += 0.08 * sin(t * 50) * hw; ei += 4 * hw; y += 0.1 * hw; }
    if (this.dead) {
      const dp = this.deathP, f = easeIn(seg(dp, 0, 0.75));
      y = lerp(y, 0.9, f); pitch = lerp(pitch, 0.9, f); roll = lerp(roll, 0.35, f);
      amp *= 1 - min(1, dp * 1.4); bias = lerp(bias, -0.12, f); ei = lerp(ei, 0, min(1, dp * 1.2));
      emit = 0.1 * (1 - dp); abdCurl = -0.4 * f; legFlex = 0.6 * f; sweep *= 1 - f;
    }
    this.hover.position.set(0, y, z);
    this.thorax.rotation.set(pitch, 0, roll);
    this.head.rotation.x = headX;
    this.eyeMat.emissiveIntensity = max(0, ei);
    for (const W of this.wings) {
      const lag = W.hind ? 0.45 : 0;
      const b = this.dead ? 0 : sin(t * w - lag) + 0.22 * sin(2 * (t * w - lag));
      W.wg.rotation.set(W.hind ? -0.1 : 0.05, W.s * (sweep * (W.hind ? 0.6 : 1) + (W.hind ? 0.25 : -0.1)), W.s * (bias + amp * (W.hind ? 0.8 : 1) * b + (this.dead ? (W.hind ? -0.05 : 0.1) : 0)));
    }
    for (let i = 0; i < this.abd.length; i++) this.abd[i].rotation.x = (i ? 0.12 : 2.25) + 0.07 * sin(t * w - i * 0.5) + abdCurl * (i ? 1 : 0);
    for (const L of this.legs) {
      L.kn.rotation.x = 0.8 + 0.2 * sin(t * 1.3 + L.row + L.x) + legFlex * (L.row === 0 ? -1.2 : 0.5);
      L.lg.rotation.x = 0.3 - L.row * 0.3 + 0.1 * sin(t * 1.1 + L.row) - legFlex * (L.row === 0 ? 0.9 : 0);
    }
    for (let i = 0; i < 2; i++) this.antennae[i].rotation.z = (i ? 0.35 : -0.35) + 0.08 * sin(t * 1.4 + i);
    // dust
    const pos = this.dust.geometry.attributes.position, p = pos.array, v = this.dustV, L = this.dustL;
    let burstN = Math.floor(this.burst);
    this.burst -= burstN;
    const rate = emit * (this.phaseN >= 2 ? 1.6 : 1);
    for (let i = 0; i < this.dustN; i++) {
      L[i] -= dt * (0.6 + rate * 0.6);
      if (burstN > 0 && this.rand() < 0.5) { this.spawnDust(i, true); burstN--; continue; }
      if (L[i] <= 0 || p[i * 3 + 1] < 0.05) { if (this.rand() < rate) this.spawnDust(i, false); else { p[i * 3 + 1] = -10; L[i] = 0.5; } continue; }
      p[i * 3] += v[i * 3] * dt + 0.15 * sin(t + i) * dt;
      p[i * 3 + 1] += v[i * 3 + 1] * dt;
      p[i * 3 + 2] += v[i * 3 + 2] * dt;
      v[i * 3] *= 0.985; v[i * 3 + 2] *= 0.985;
    }
    pos.needsUpdate = true;
    this.burst = min(this.burst, 60);
    const sh = 1 - (y - 0.9) * 0.06;
    this.shadow.scale.set(4.8 * sh, 1, 4.8 * sh);
    this.shadow.position.z = z;
  }
}

export function createMatriarch(o) {
  return new Matriarch(o || {});
}
