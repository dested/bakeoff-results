// Actors: players, monsters, NPCs, loot and arena objects built from primitives with procedural animation.
import * as THREE from 'three';
import { ST, MONSTERS, AFFIXES, CLASSES } from '../../../shared/defs.js';
import { UNIT, lam, glow, variant, facingToRy, dampAngle } from './util3.js';

const RAR_HEX = [0xcfc8b8, 0x5aa9ff, 0xffd75a, 0xff7a2a];
const CLS_HEX = { warden: 0xd9a441, kindler: 0xff7a3a, nightjar: 0x7fd1b9 };
const RIG = { husk: 'biped', hound: 'quad', ashwing: 'fly', bloat: 'blob', thorn: 'plant', witch: 'biped', rootling: 'crawl', brute: 'biped', knight: 'biped', wraith: 'float', chanter: 'biped', eye: 'float', suneater: 'biped' };
const NPC_COL = { quarter: [0x6a4a2a, 0xc9a070], gambler: [0x4a3a5a, 0x9a8ab0], keeper: [0x8a3a1c, 0xffb070], smith: [0x3a3c44, 0xb08a70] };

// ---------------------------------------------------------------------------
// Draw-call budget: every rigid group of an actor's primitives is baked into ONE merged geometry
// (vertex colours + a per-vertex emissive attribute, so glowing parts live in the same mesh) drawn with
// ONE shared material. State looks (hit flash, frost, ...) are a handful of shared material instances of
// the same shader program. Actor meshes never cast shadows; one instanced proxy does that for everybody.
// ---------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _nm = new THREE.Matrix3();
class Bucket {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.emi = []; this.idx = []; this.n = 0; }
  add(geo, m, mat) {
    const pa = geo.attributes.position, na = geo.attributes.normal;
    _nm.getNormalMatrix(m);
    let r = 0, g = 0, b = 0, er, eg, eb;
    if (mat.userData.glow) { er = mat.color.r; eg = mat.color.g; eb = mat.color.b; }
    else { r = mat.color.r; g = mat.color.g; b = mat.color.b; const k = mat.emissive ? mat.emissiveIntensity : 0; er = k ? mat.emissive.r * k : 0; eg = k ? mat.emissive.g * k : 0; eb = k ? mat.emissive.b * k : 0; }
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(m); this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(r, g, b); this.emi.push(er, eg, eb);
    }
    const ia = geo.index;
    if (ia) for (let i = 0; i < ia.count; i++) this.idx.push(ia.getX(i) + this.n); else for (let i = 0; i < pa.count; i++) this.idx.push(i + this.n);
    this.n += pa.count;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('emi', new THREE.Float32BufferAttribute(this.emi, 3));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}
function injectActor(sh) {
  sh.uniforms.uAdd = this.userData.uAdd; sh.uniforms.uTint = this.userData.uTint; sh.uniforms.uEmiK = this.userData.uEmiK;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 emi; varying vec3 vEmi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmi = emi;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAdd; uniform vec4 uTint; uniform float uEmiK; varying vec3 vEmi;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb, uTint.a);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmi * uEmiK + uAdd;');
}
function mkActorMat(addHex, addMul, tintHex, tintA, phased) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const c = new THREE.Color(addHex).multiplyScalar(addMul), t = new THREE.Color(tintHex);
  m.userData.uAdd = { value: new THREE.Vector3(c.r, c.g, c.b) }; m.userData.uTint = { value: new THREE.Vector4(t.r, t.g, t.b, tintA) };
  m.userData.uEmiK = { value: phased ? 0 : 1 };
  m.onBeforeCompile = injectActor;
  if (phased) { m.transparent = true; m.opacity = 0.27; m.depthWrite = false; }
  return m;
}
const AM = {
  '': mkActorMat(0x000000, 0, 0x000000, 0), flash: mkActorMat(0xffe6cc, 0.42, 0x000000, 0), frost: mkActorMat(0x1a3a66, 0.6, 0x8fc4ff, 0.55),
  phased: mkActorMat(0x4a6ad0, 0.35, 0x8fb4ff, 0.75, true), hover: mkActorMat(0xffe2b0, 0.16, 0x000000, 0), burn: mkActorMat(0xff5a10, 0.3, 0x000000, 0), fuse: mkActorMat(0xff6a10, 0.8, 0x000000, 0),
};
const SH = { biped: [0.75, 1.9, 0.5], quad: [0.55, 1.0, 1.4], fly: [1.6, 0.3, 0.7], blob: [1.4, 1.7, 1.4], plant: [0.8, 1.9, 0.8], float: [0.9, 1.9, 0.9], crawl: [0.7, 0.7, 0.8], none: [0.6, 1.6, 0.6] };
const DUMMY = { rotation: { x: 0, y: 0, z: 0 } };

// a != null and an opaque material: bake into the parent group's merged mesh. Otherwise a standalone mesh.
function part(a, parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  if (a && !mat.transparent) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    let target = parent;
    if (parent.isVirtual) { _m.premultiply(parent.m); target = parent.target; }
    let bk = target.userData.bucket; if (!bk) { bk = target.userData.bucket = new Bucket(); a.groups.push(target); }
    bk.add(UNIT[geo] || UNIT.box, _m, mat);
    return null;
  }
  const m = new THREE.Mesh(UNIT[geo] || UNIT.box, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = false; m.userData.base = mat;
  (parent.isVirtual ? parent.target : parent).add(m);
  return m;
}
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
// rigid child that never animates on its own: its parts are baked into the parent's mesh
function vgrp(parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Matrix4().makeTranslation(x, y, z);
  if (parent.isVirtual) return { isVirtual: true, target: parent.target, m: parent.m.clone().multiply(m) };
  return { isVirtual: true, target: parent, m };
}
function finalize(a) {
  for (const g of a.groups) {
    const bk = g.userData.bucket; g.userData.bucket = null; if (!bk || !bk.n) continue;
    const m = new THREE.Mesh(bk.build(), AM['']); m.castShadow = false; g.add(m); a.meshes.push(m);
  }
  a.groups.length = 0;
}

// generic two-legged figure. Model faces +Z.
function biped(a, o) {
  const w = o.w || 1, body = a.body;
  const E = o.emi || 0, mk = (h) => (E ? lam(h, h, E) : lam(h));
  const skin = mk(o.skin), cloth = mk(o.cloth), legs = mk(o.legs || o.cloth);
  if (o.robe) {
    part(a, body, 'taper', cloth, 0, 0.55, 0, 0.95 * w, 1.1, 0.95 * w);
    a.legL = grp(body, -0.18, 0.5, 0); a.legR = grp(body, 0.18, 0.5, 0);
  } else {
    a.legL = grp(body, -0.17 * w, 0.85, 0); a.legR = grp(body, 0.17 * w, 0.85, 0);
    part(a, a.legL, 'box', legs, 0, -0.42, 0, 0.23 * w, 0.86, 0.26);
    part(a, a.legR, 'box', legs, 0, -0.42, 0, 0.23 * w, 0.86, 0.26);
  }
  a.torso = part(a, body, 'box', cloth, 0, 1.22, 0, 0.64 * w, 0.72, 0.38 * (o.d || 1));
  a.head = vgrp(body, 0, 1.8, 0.02);
  part(a, a.head, 'sph', skin, 0, 0, 0, 0.4, 0.42, 0.4);
  a.armL = grp(body, -0.42 * w, 1.5, 0); a.armR = grp(body, 0.42 * w, 1.5, 0);
  const at = o.arm || 0.18, al = o.armLen || 0.68;
  part(a, a.armL, 'box', o.sleeve ? cloth : skin, 0, -al / 2, 0, at, al, at);
  part(a, a.armR, 'box', o.sleeve ? cloth : skin, 0, -al / 2, 0, at, al, at);
  a.handL = vgrp(a.armL, 0, -al, 0); a.handR = vgrp(a.armR, 0, -al, 0);
}

function weapon(a, hand, vis, tier, rar) {
  const steel = rar >= 3 ? lam(0xe0b080, 0xff6a20, 1.45) : rar === 2 ? lam(0xd8d0a0, 0xffc040, 0.55) : rar === 1 ? lam(0xa8b8d0, 0x3060a0, 0.25) : lam(0xa0a4ac);
  if (rar >= 3) a.sunforged = true;
  const wood = lam(0x4a3626), L = 1 + tier * 0.15;
  if (vis === 'sword') { part(a, hand, 'box', steel, 0, 0, 0.62 * L, 0.09, 0.03, 1.05 * L); part(a, hand, 'box', wood, 0, 0, 0.08, 0.34, 0.06, 0.07); }
  else if (vis === 'axe') { part(a, hand, 'box', wood, 0, 0, 0.45 * L, 0.07, 0.07, 1.05 * L); part(a, hand, 'box', steel, 0, 0.12, 0.85 * L, 0.05, 0.42 + tier * 0.1, 0.34); }
  else if (vis === 'mace') { part(a, hand, 'box', wood, 0, 0, 0.42 * L, 0.07, 0.07, 0.95 * L); part(a, hand, tier ? 'cyl' : 'ico', steel, 0, 0, 0.92 * L, 0.3 + tier * 0.08, 0.3 + tier * 0.08, 0.3 + tier * 0.08); }
  else if (vis === 'staff') { part(a, hand, 'cyl6', wood, 0, 0.35, 0.08, 0.08, 2.1, 0.08); part(a, hand, 'ico', glow(rar >= 3 ? 0xffb040 : 0xff7a30, 2.4), 0, 1.5, 0.08, 0.24 + tier * 0.06, 0.3, 0.24 + tier * 0.06); }
  else if (vis === 'wand') { part(a, hand, 'cyl6', wood, 0, 0, 0.3, 0.06, 0.06, 0.6, Math.PI / 2); part(a, hand, 'ico', glow(tier ? 0xffe080 : 0xff7a30, 2.4), 0, 0, 0.66, 0.15, 0.15, 0.15); }
  else if (vis === 'bow') {
    const bw = rar >= 2 ? steel : lam(tier === 2 ? 0x2a2630 : 0x5a4028);
    part(a, hand, 'box', bw, 0, 0.36, 0.12, 0.06, 0.8 * L, 0.07, 0.38); part(a, hand, 'box', bw, 0, -0.36, 0.12, 0.06, 0.8 * L, 0.07, -0.38);
    part(a, hand, 'box', lam(0xd8d0c0), 0, 0, -0.02, 0.015, 1.4 * L, 0.015);
  }
}

function buildPlayer(a, e) {
  const cls = CLASSES[e.c] ? e.c : 'warden', L = e.look || [];
  const [wv, wt, wr, hv, hr, cv, ct, cr, ov, orr] = L;
  const cc = CLS_HEX[cls];
  let cloth = cls === 'warden' ? 0x8a7458 : cls === 'kindler' ? 0x9a3a20 : 0x3f6a60, w = cls === 'warden' ? 1.22 : cls === 'kindler' ? 0.98 : 0.9;
  if (cv === 'plate') cloth = ct ? 0xa4aab8 : 0x8a8f9a; else if (cv === 'hide') cloth = ct ? 0x6a5440 : 0x7a5e42; else if (cv === 'robe') cloth = ct ? 0xa8344a : (cls === 'kindler' ? 0x9a3a20 : 0x66527a);
  biped(a, { emi: 0.18, w, skin: 0xd8b494, cloth, legs: cls === 'kindler' ? cloth : 0x4a4642, robe: cls === 'kindler' || cv === 'robe', sleeve: true, arm: cls === 'warden' ? 0.22 : 0.17 });
  // class sash / trim so allies read at a glance
  part(a, a.body, 'box', lam(cc, cc, 0.6), 0, 1.0, 0, 0.68 * w, 0.12, 0.42); part(a, a.body, 'box', lam(cc, cc, 0.6), 0, 1.45, -0.2, 0.5 * w, 0.5, 0.04);
  if (cls === 'warden' || cv === 'plate') { const pm = lam(cr >= 2 ? 0xc0a060 : 0x8a8f9c, cr >= 2 ? 0xffb040 : 0, 0.4); part(a, a.body, 'sph', pm, -0.46 * w, 1.55, 0, 0.36, 0.26, 0.4); part(a, a.body, 'sph', pm, 0.46 * w, 1.55, 0, 0.36, 0.26, 0.4); }
  if (cls === 'nightjar') part(a, a.body, 'box', lam(0x24332f), 0, 1.15, -0.24, 0.6, 1.0, 0.05, 0.12); // cloak
  // helm
  const hm = (hex) => lam(hex, hr >= 2 ? 0xffb040 : 0, 0.35);
  if (hv === 'helm') { part(a, a.head, 'sph', hm(0x8a8f9c), 0, 0.06, 0, 0.47, 0.44, 0.47); part(a, a.head, 'box', hm(0x6a6e78), 0, 0.02, 0.2, 0.3, 0.08, 0.1); }
  else if (hv === 'circlet') { part(a, a.head, 'torus', glow(0xffc050, 1.8), 0, 0.13, 0, 0.46, 0.46, 0.5, Math.PI / 2); }
  else if (hv === 'cowl' || hv === 'hood' || cls === 'nightjar' || cls === 'kindler') { const hc = hv === 'cowl' ? 0x4a3a2c : cls === 'kindler' ? 0x5a2014 : 0x24332f; part(a, a.head, 'cone', hm(hc), 0, 0.14, -0.04, 0.54, 0.6, 0.56); }
  else part(a, a.head, 'box', lam(0x3a2c20), 0, 0.14, -0.03, 0.4, 0.18, 0.4); // hair
  // weapon + offhand
  // an entity without any look data gets the class default; an explicit empty slot shows an empty hand
  const hasLook = L.length > 0;
  const wvis = hasLook ? wv : (cls === 'warden' ? 'sword' : cls === 'kindler' ? 'staff' : 'bow');
  if (wvis === 'bow') weapon(a, a.handL, 'bow', wt | 0, wr | 0);
  else if (wvis) weapon(a, a.handR, wvis, wt | 0, wr | 0);
  if (cls === 'nightjar') a.ranged = true;
  if (cls === 'kindler') a.ranged = true;
  if (ov === 'shield' || (!hasLook && cls === 'warden')) { const sm = lam(orr >= 2 ? 0xb89a50 : 0x6a707c, orr >= 2 ? 0xffb040 : 0, 0.4); part(a, a.handL, 'box', sm, -0.08, 0.2, 0.16, 0.08, 0.85, 0.66); part(a, a.handL, 'sph', lam(cc, cc, 0.4), -0.14, 0.2, 0.16, 0.08, 0.26, 0.26); }
  else if (ov === 'lantern') { part(a, a.handL, 'box', glow(0xffb060, 2.2), 0, -0.12, 0.1, 0.16, 0.22, 0.16); }
  else if (ov === 'quiver' || (!hasLook && cls === 'nightjar')) { part(a, a.body, 'cyl6', lam(0x4a3626), 0.16, 1.4, -0.3, 0.16, 0.7, 0.16, 0, 0, 0.35); }
  if (cls === 'kindler') part(a, a.body, 'ico', glow(0xff8030, 2.2), 0, 1.3, 0.21, 0.13, 0.13, 0.08); // the coal
  a.h = 2.1 * 1.15; a.scale = 1.15; a.rig = 'biped';
}

const MB = {
  husk(a) { biped(a, { emi: 0.16, w: 1.05, skin: 0xb4b89c, cloth: 0x86806c, legs: 0x6a6656, arm: 0.17, armLen: 0.9 }); a.pose = 'shamble'; part(a, a.head, 'box', glow(0xd8ff90, 2.2), 0, 0.03, 0.19, 0.24, 0.07, 0.04); part(a, a.body, 'box', glow(0xb8e070, 1.3), 0, 1.3, 0.2, 0.12, 0.3, 0.02); },
  hound(a) {
    const fur = lam(0x9a6e58, 0x9a6e58, 0.16), b = a.body;
    part(a, b, 'box', fur, 0, 0.75, 0, 0.55, 0.55, 1.4); part(a, b, 'box', glow(0xff5a18, 2.0), 0, 1.05, -0.1, 0.16, 0.08, 1.0);
    a.head = vgrp(b, 0, 0.9, 0.75); part(a, a.head, 'box', fur, 0, 0, 0.15, 0.4, 0.36, 0.55); part(a, a.head, 'box', glow(0xffa030, 2.4), 0, 0.06, 0.41, 0.34, 0.07, 0.05);
    a.legs = [[-0.2, 0.5], [0.2, 0.5], [-0.2, -0.5], [0.2, -0.5]].map(([x, z]) => { const g = grp(b, x, 0.6, z); part(a, g, 'box', fur, 0, -0.3, 0, 0.14, 0.6, 0.14); return g; });
    part(a, b, 'box', fur, 0, 0.9, -0.8, 0.08, 0.08, 0.5, 0.6);
  },
  ashwing(a) {
    const b = a.body, sk = lam(0x8a8494, 0x8a8494, 0.16);
    part(a, b, 'ico', sk, 0, 0, 0, 0.45, 0.4, 0.7); part(a, b, 'box', glow(0xff7030, 2), 0, 0.05, 0.33, 0.24, 0.05, 0.05);
    a.wings = [-1, 1].map((s) => { const g = grp(b, s * 0.15, 0.05, 0); part(a, g, 'box', lam(0x625a70, 0x625a70, 0.14), s * 0.6, 0, 0, 1.2, 0.04, 0.7); return g; });
    a.flyH = 1.7;
  },
  bloat(a) {
    const b = a.body;
    a.belly = part(a, b, 'sph', lam(0x8a5a3a, 0xff5a10, 0.35), 0, 0.95, 0, 1.5, 1.4, 1.5);
    for (let i = 0; i < 6; i++) { const t = i * 1.05; part(a, b, 'sph', glow(0xff8a20, 1.8), Math.cos(t) * 0.6, 0.95 + Math.sin(i * 2.3) * 0.45, Math.sin(t) * 0.6, 0.28, 0.28, 0.28); }
    part(a, b, 'sph', lam(0x6a4a34), 0, 1.75, 0.2, 0.45, 0.4, 0.45);
    part(a, b, 'box', lam(0x4a3426), -0.3, 0.15, 0, 0.22, 0.3, 0.3); part(a, b, 'box', lam(0x4a3426), 0.3, 0.15, 0, 0.22, 0.3, 0.3);
  },
  thorn(a) {
    const b = a.body, st = lam(0x5c8a5c, 0x5c8a5c, 0.16);
    part(a, b, 'taper', st, 0, 0.7, 0, 0.5, 1.4, 0.5);
    a.head = vgrp(b, 0, 1.5, 0.1); part(a, a.head, 'ico', lam(0x86a85c, 0x86a85c, 0.16), 0, 0, 0, 0.7, 0.6, 0.8); part(a, a.head, 'sph', glow(0xc8ff50, 2.2), 0, 0, 0.34, 0.3, 0.3, 0.16);
    for (let i = 0; i < 7; i++) { const t = i * 0.9; part(a, a.head, 'cone4', lam(0x202e22), Math.cos(t) * 0.36, 0.2 + Math.sin(i) * 0.15, Math.sin(t) * 0.36, 0.1, 0.5, 0.1, Math.sin(t) * 1.1, 0, -Math.cos(t) * 1.1); }
    for (let i = 0; i < 4; i++) { const t = i * 1.57 + 0.5; part(a, b, 'box', st, Math.cos(t) * 0.4, 0.1, Math.sin(t) * 0.4, 0.12, 0.14, 0.7, 0, -t + 1.57, 0); }
  },
  witch(a) {
    biped(a, { emi: 0.15, w: 0.9, skin: 0xa8c8ac, cloth: 0x4a6e62, robe: true, sleeve: true });
    part(a, a.head, 'cone', lam(0x1c2824), 0, 0.42, 0, 0.7, 0.95, 0.7, -0.15); part(a, a.head, 'cyl', lam(0x1c2824), 0, 0.1, 0, 0.85, 0.05, 0.85);
    part(a, a.handR, 'cyl6', lam(0x3a3026), 0, 0.3, 0.06, 0.07, 1.9, 0.07); part(a, a.handR, 'ico', glow(0x50ffb0, 2.2), 0, 1.35, 0.06, 0.26, 0.26, 0.26);
    a.ranged = true;
  },
  rootling(a) {
    const b = a.body; part(a, b, 'ico', lam(0x8a7050, 0x8a7050, 0.16), 0, 0.45, 0, 0.7, 0.6, 0.8); part(a, b, 'box', glow(0xffd050, 1.8), 0, 0.5, 0.36, 0.3, 0.07, 0.05);
    a.legs = [[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.2], [0.3, -0.2]].map(([x, z]) => { const g = vgrp(b, x, 0.4, z); part(a, g, 'box', lam(0x33281c), x * 0.5, -0.2, 0, 0.08, 0.5, 0.08, 0, 0, x * 1.2); return DUMMY; });
    part(a, b, 'cone4', lam(0x35523a), 0, 0.95, -0.1, 0.16, 0.5, 0.16);
  },
  brute(a) {
    biped(a, { emi: 0.15, w: 1.55, d: 1.5, skin: 0x8ea07e, cloth: 0x66785e, legs: 0x4e5c48, arm: 0.34, armLen: 0.95 });
    part(a, a.body, 'sph', lam(0x7a8c6c, 0x7a8c6c, 0.15), 0, 1.55, -0.15, 1.2, 0.8, 0.9); // hump
    part(a, a.handR, 'taper', lam(0x3a3026), 0, 0, 0.55, 0.32, 1.3, 0.32, Math.PI / 2); part(a, a.handR, 'ico', lam(0x5c5e68), 0, 0, 1.2, 0.6, 0.6, 0.6);
    part(a, a.head, 'box', glow(0xbfff70, 2.2), 0, 0.02, 0.19, 0.26, 0.07, 0.04);
  },
  knight(a) {
    biped(a, { emi: 0.15, w: 1.15, skin: 0xb0b6c4, cloth: 0x8a92a4, legs: 0x6a7080, sleeve: true, arm: 0.2 });
    part(a, a.head, 'sph', lam(0xa8aebc, 0xa8aebc, 0.15), 0, 0.05, 0, 0.48, 0.5, 0.48); part(a, a.head, 'box', glow(0x80b0ff, 2.4), 0, 0.02, 0.22, 0.28, 0.06, 0.04); part(a, a.head, 'cone4', lam(0x6a707c), 0, 0.4, 0, 0.14, 0.4, 0.14);
    part(a, a.body, 'box', lam(0x9aa2b2, 0x9aa2b2, 0.15), 0, 0.95, 0.52, 0.95, 1.6, 0.1); part(a, a.body, 'box', glow(0x80b0ff, 1.2), 0, 1.1, 0.58, 0.1, 0.7, 0.02); part(a, a.body, 'box', glow(0x80b0ff, 1.2), 0, 1.25, 0.58, 0.4, 0.1, 0.02);
    weapon(a, a.handR, 'sword', 1, 0);
  },
  wraith(a) {
    const b = a.body, cl = lam(0x6a60a0, 0x7a58e0, 0.55);
    part(a, b, 'cone', cl, 0, 0.2, 0, 1.0, 2.0, 1.0, Math.PI); part(a, b, 'sph', cl, 0, 1.25, 0, 0.7, 0.6, 0.6);
    a.head = vgrp(b, 0, 1.6, 0.05); part(a, a.head, 'cone', lam(0x4a4270, 0x4a4270, 0.3), 0, 0.1, 0, 0.6, 0.7, 0.6); part(a, a.head, 'box', glow(0xc8b0ff, 2.6), 0, 0, 0.2, 0.3, 0.08, 0.05);
    a.armL = grp(b, -0.4, 1.3, 0); a.armR = grp(b, 0.4, 1.3, 0);
    part(a, a.armL, 'box', cl, 0, -0.4, 0.1, 0.1, 0.9, 0.1); part(a, a.armR, 'box', cl, 0, -0.4, 0.1, 0.1, 0.9, 0.1);
    a.flyH = 0.6;
  },
  chanter(a) {
    biped(a, { w: 1.0, skin: 0xb8b0a0, cloth: 0xb0a890, robe: true, sleeve: true });
    part(a, a.head, 'cone', lam(0x8a8270), 0, 0.3, 0, 0.5, 0.9, 0.5);
    part(a, a.handR, 'cyl', lam(0xb89040, 0xffb040, 0.5), 0, -0.2, 0.15, 0.5, 0.5, 0.5); part(a, a.handR, 'sph', lam(0xb89040, 0xffb040, 0.5), 0, 0.06, 0.15, 0.5, 0.3, 0.5);
    a.ring = part(null, a.root, 'ring', glow(0x6bd5ff, 1.4, 0.5), 0, 0.08, 0, 5, 5, 1, -Math.PI / 2);
    a.ranged = true;
  },
  eye(a) {
    const b = a.body;
    part(a, b, 'sph', lam(0x4a2a5a, 0x3a1a60, 0.5), 0, 0, 0, 1.3, 1.3, 1.3); part(a, b, 'sph', glow(0xd080ff, 2.2), 0, 0, 0.5, 0.7, 0.7, 0.4); part(a, b, 'sph', lam(0x08040c), 0, 0, 0.66, 0.3, 0.42, 0.12);
    for (let i = 0; i < 5; i++) { const t = i * 1.256; part(a, b, 'taper', lam(0x2a1a34), Math.cos(t) * 0.35, -0.9, Math.sin(t) * 0.35, 0.14, 1.0, 0.14, Math.sin(t) * 0.3, 0, -Math.cos(t) * 0.3); }
    a.flyH = 1.7;
  },
  suneater(a) {
    biped(a, { emi: 0.3, w: 1.3, d: 1.3, skin: 0x4a3038, cloth: 0x5a2a30, robe: true, sleeve: true, arm: 0.24, armLen: 0.9 });
    part(a, a.body, 'box', glow(0xff4a18, 1.8), 0, 1.25, 0.2, 0.3, 0.42, 0.04);
    for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 2.6; part(a, a.head, 'cone4', glow(0xffb030, 2), Math.sin(t) * 0.26, 0.32, Math.cos(t) * 0.26 - 0.05, 0.09, 0.4 + (i % 2) * 0.16, 0.09); }
    part(a, a.head, 'box', glow(0xff5a20, 2.4), 0, 0.02, 0.19, 0.24, 0.05, 0.03);
    a.halo = grp(a.body, 0, 2.0, -0.45);
    part(a, a.halo, 'torus', glow(0xff6a20, 1.7), 0, 0, 0, 2.1, 2.1, 1.2); part(a, a.halo, 'disc', lam(0x000000), 0, 0, -0.02, 1.9, 1.9, 1);
    for (let i = 0; i < 12; i++) { const t = i * 0.5236; part(a, a.halo, 'box', glow(0xff8a30, 1.5), Math.cos(t) * 1.3, Math.sin(t) * 1.3, 0, 0.5, 0.05, 0.03, 0, 0, t); }
    part(a, a.handR, 'cyl6', lam(0x1a1014), 0, 0.3, 0.1, 0.09, 2.4, 0.09); part(a, a.handR, 'cone4', glow(0xff5a20, 2.2), 0, 1.7, 0.1, 0.22, 0.6, 0.22);
  },
};

export function initActors(S) {
  const G = S.G, scene = S.scene;
  const actors = new Map();
  const drops = new Map();
  const beaconMat = glow(0xfff0c0, 1.2, 0.35);
  const lan2 = [];
  const shIM = new THREE.InstancedMesh(UNIT.cyl, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 320);
  shIM.castShadow = true; shIM.frustumCulled = false; shIM.count = 0; scene.add(shIM);
  let shN = 0;

  function add(e) {
    if (!e || actors.has(e.id)) return;
    const a = { e, root: new THREE.Group(), meshes: [], groups: [], var: '', phase: Math.random() * 6, ry: facingToRy(e.f || 0), h: 1.9, scale: 1, flyH: 0, rig: 'none' };
    a.body = grp(a.root);
    try {
      if (e.k === 'p') buildPlayer(a, e);
      else if (e.k === 'm') {
        const def = MONSTERS[e.t] || MONSTERS.husk; (MB[e.t] || MB.husk)(a);
        a.rig = RIG[e.t] || 'biped'; a.scale = (def.scale || 1) * (e.el === 2 ? 1.28 : 1); a.h = (a.rig === 'biped' ? 2.1 : 1.4) * a.scale + a.flyH;
        if (e.el === 2 || e.el === 3) {
          const c = e.el === 3 ? 0xff5a20 : parseInt(((AFFIXES[(e.af || [])[0]] || {}).color || '#ffd75a').slice(1), 16);
          a.aura = part(null, a.root, 'ring', glow(c, 1.6, 0.7), 0, 0.07, 0, def.r * 3.6 + 0.6, def.r * 3.6 + 0.6, 1, -Math.PI / 2);
          a.auraC = c;
        }
      } else if (e.k === 'n') {
        const c = NPC_COL[e.t] || [0x5a5a5a, 0xc0c0c0];
        biped(a, { w: 1.05, skin: 0xc9a384, cloth: c[0], robe: e.t !== 'smith', sleeve: true });
        part(a, a.head, 'cone', lam(c[0]), 0, 0.14, -0.04, 0.54, 0.5, 0.56);
        a.marker = part(null, a.root, 'cone4', glow(0xffe0a0, 1.8), 0, 2.9, 0, 0.3, 0.4, 0.3, Math.PI); a.rig = 'biped'; a.h = 2.1;
      } else if (e.k === 'l') {
        const rar = e.it ? e.it.rar | 0 : 0, c = e.g ? 0xffd040 : e.fl ? 0xff4040 : RAR_HEX[rar];
        if (e.g) { for (let i = 0; i < 5; i++) part(a, a.body, 'cyl', glow(0xffc030, 1.5), Math.cos(i * 1.3) * 0.16, 0.05 + (i % 2) * 0.05, Math.sin(i * 1.3) * 0.16, 0.2, 0.05, 0.2); }
        else if (e.fl) { part(a, a.body, 'sph', glow(0xff3030, 1.7), 0, 0.2, 0, 0.3, 0.34, 0.3); part(a, a.body, 'cyl6', lam(0x8a8070), 0, 0.42, 0, 0.1, 0.16, 0.1); }
        else { part(a, a.body, 'box', lam(0x5a4a38, c, 0.5), 0, 0.2, 0, 0.5, 0.34, 0.36, 0, 0.5, 0); part(a, a.body, 'box', glow(c, 1.5), 0, 0.2, 0, 0.54, 0.08, 0.4, 0, 0.5, 0); }
        const bh = e.it ? 1.6 + rar * 1.7 : 0.9;
        a.beam = part(null, a.root, 'cyl', glow(c, 1.0 + rar * 0.5, 0.3 + rar * 0.08), 0, bh / 2, 0, 0.1 + rar * 0.05, bh, 0.1 + rar * 0.05);
        a.rig = 'loot'; a.h = 0.6; a.born = S.time;
        const d = drops.get(e.id); if (d) { a.drop = d; drops.delete(e.id); }
      } else if (e.k === 'o') {
        const iron = lam(0x2e3038);
        for (let i = 0; i < 3; i++) part(a, a.body, 'box', iron, Math.cos(i * 2.094) * 0.3, 0.6, Math.sin(i * 2.094) * 0.3, 0.1, 1.3, 0.1);
        part(a, a.body, 'cyl', iron, 0, 1.3, 0, 1.2, 0.34, 1.2);
        a.flame = part(null, a.root, 'ico', glow(0xffa040, 1.7), 0, 1.7, 0, 0.5, 0.65, 0.5); a.rig = 'obj'; a.h = 2;
      }
    } catch (err) { console.error('actor build', e.k, e.t, err); a.rig = 'none'; }
    try { finalize(a); } catch (err) { console.error('actor merge', err); }
    a.sh = SH[a.rig] || (a.rig === 'loot' || a.rig === 'obj' ? null : SH.none);
    a.root.scale.setScalar(a.scale);
    a.root.position.set(e.x || 0, a.flyH, e.y || 0);
    scene.add(a.root); actors.set(e.id, a);
  }
  function remove(e) {
    const a = actors.get(e.id); if (!a) return;
    scene.remove(a.root); actors.delete(e.id);
    for (const m of a.meshes) m.geometry.dispose();
    if (e.k === 'o') S.lights.setDynamic(e.id, null);
  }
  function setVar(a, kind) {
    if (a.var === kind) return; a.var = kind;
    const mat = AM[kind] || AM[''];
    for (const m of a.meshes) m.material = mat;
  }

  function update(dt, time) {
    const now = G.now || time, hover = G.mouse ? G.mouse.hover : 0, me = G.me;
    const lan = S.lanterns;
    lan2.length = 0; shN = 0;
    if (me && !(me.st & ST.DEAD)) lan.push({ x: me.x, z: me.y, i: 0.5, r: 14, c: 0xffb878 });
    for (const a of actors.values()) {
      const e = a.e, root = a.root, body = a.body, st = e.st | 0;
      const dead = !!(e.dead || (st & ST.DEAD));
      if (Math.abs(e.x - S.tx) > 45 || Math.abs(e.y - S.tz) > 45) { root.visible = false; continue; }
      root.visible = true;
      if (a.rig === 'loot') {
        let x = e.x, z = e.y, y = 0;
        if (a.drop) { const u = (S.time - a.drop.t) / 0.45; if (u >= 1) a.drop = null; else { x = a.drop.x + (e.x - a.drop.x) * u; z = a.drop.y + (e.y - a.drop.y) * u; y = Math.sin(u * Math.PI) * 1.6; } }
        root.position.set(x, y, z); body.rotation.y = time * 1.5 + a.phase; body.position.y = 0.12 + Math.sin(time * 3 + a.phase) * 0.06;
        a.beam.material = a.beam.userData.base; a.beam.scale.x = a.beam.scale.z = (0.12 + ((e.it ? e.it.rar : 0) | 0) * 0.05) * (hover === e.id ? 2 : 1) * (0.85 + 0.15 * Math.sin(time * 5 + a.phase));
        continue;
      }
      if (a.rig === 'obj') {
        root.position.set(e.x, 0, e.y); const lit = !!e.s;
        a.flame.visible = lit; if (lit) { a.flame.scale.y = 1 + Math.sin(time * 13 + a.phase) * 0.2; a.flame.rotation.y = time * 3; }
        if (lit !== a.lit) { a.lit = lit; S.lights.setDynamic(e.id, lit ? { x: e.x, y: e.y, c: 0xffa040, r: 17, i: 1.9, h: 2.4, k: 'brazier' } : null); }
        continue;
      }
      // ---- common ----
      a.ry = dampAngle(a.ry, facingToRy(e.f || 0), Math.min(1, dt * 14));
      root.rotation.y = a.ry;
      const sp = Math.hypot(e.vx || 0, e.vy || 0), moving = !!e.moving && !dead;
      a.phase += dt * (moving ? Math.max(5, sp * 1.7) / Math.sqrt(a.scale) : 0);
      const sw = moving ? Math.sin(a.phase) : 0;
      let wind = 0, atk = 0, key = '';
      const act = e.act;
      if (act && !dead) {
        const t = now - act.t0, d = Math.max(0.12, act.dur || 0.3); key = act.key;
        if (act.type === 'matk') { if (t < d) wind = t / d; else if (t < d + 0.28) { atk = 1 - (t - d) / 0.28; if (a.swT !== act.t0 && (key === 'melee' || key === 'cleave' || key === 'swoop')) { a.swT = act.t0; const mr = ((MONSTERS[e.t] || {}).range || 1.6) + 0.5; S.fx.swoosh(e.x, e.y, act.dir != null ? act.dir : (e.f || 0), mr, 1.7, 0xffc8a0); } } }
        else { const u = t / d; if (u < 0.3) wind = u / 0.3; else if (u < 1) atk = 1 - (u - 0.3) / 0.7; }
      }
      const hitAge = now - (e.hitT || -9);
      let px = e.x, pz = e.y, py = a.flyH * a.scale;
      if (hitAge < 0.14 && hitAge >= 0) { const k = (1 - hitAge / 0.14) * 0.22; px += Math.cos(e.hitDir || 0) * k; pz += Math.sin(e.hitDir || 0) * k; }
      body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.set(1, 1, 1);
      const stun = (st & ST.STUN) && !dead;
      if (stun) body.rotation.z = Math.sin(time * 9 + a.phase) * 0.12;
      const rig = a.rig;
      if (rig === 'biped') {
        const shamble = a.pose === 'shamble' ? -1.1 : 0;
        body.position.y = moving ? Math.abs(Math.sin(a.phase)) * 0.07 : Math.sin(time * 2 + a.phase) * 0.018;
        body.rotation.x = (moving ? 0.1 : 0) - wind * 0.18 + atk * 0.32; body.position.z = atk * 0.3;
        a.legL.rotation.x = sw * 0.75; a.legR.rotation.x = -sw * 0.75;
        if (a.ranged) { a.armL.rotation.x = -sw * 0.4 - (wind + atk) * 1.5; a.armR.rotation.x = sw * 0.4 - wind * 1.2 - atk * 1.5; a.armR.rotation.z = 0; }
        else {
          a.armL.rotation.x = -sw * 0.6 + shamble - (key === 'slam' || key === 'quake' ? wind * 2.6 - atk * 0.6 : 0);
          a.armR.rotation.x = sw * 0.6 + shamble - wind * 2.7 - atk * 0.9; a.armR.rotation.z = (wind - atk) * 0.5;
        }
        if (a.halo) { a.halo.rotation.z = time * 0.25; a.halo.scale.setScalar(1 + Math.sin(time * 2) * 0.04 + wind * 0.15); }
        if (a.ring) a.ring.scale.setScalar(1.5 + Math.sin(time * 2.2) * 0.15);
      } else if (rig === 'quad' || rig === 'crawl') {
        const L = a.legs; L[0].rotation.x = sw * 0.8; L[3].rotation.x = sw * 0.8; L[1].rotation.x = -sw * 0.8; L[2].rotation.x = -sw * 0.8;
        body.position.y = (moving ? Math.abs(Math.sin(a.phase * 2)) * 0.06 : 0) - wind * 0.2 + atk * 0.5; body.rotation.x = wind * 0.25 - atk * 0.4; body.position.z = -wind * 0.25 + atk * 0.4;
      } else if (rig === 'fly') {
        const fl = Math.sin(time * 19 + a.phase) * 0.8; a.wings[0].rotation.z = -fl; a.wings[1].rotation.z = fl;
        py += Math.sin(time * 3 + a.phase) * 0.2 - atk * 0.9; body.rotation.x = atk * 0.6 - wind * 0.3;
      } else if (rig === 'blob') {
        const fuse = key === 'fuse' ? Math.max(wind, atk) : 0, p = 1 + Math.sin(time * (4 + fuse * 22) + a.phase) * (0.04 + fuse * 0.08) + fuse * 0.3;
        body.scale.set(p, 1 / Math.sqrt(p) + (moving ? Math.sin(a.phase * 2) * 0.05 : 0), p); body.rotation.z = sw * 0.1;
        a.fusing = fuse > 0;
      } else if (rig === 'plant') {
        body.rotation.z = Math.sin(time * 1.7 + a.phase) * 0.06 + sw * 0.08; body.rotation.x = -wind * 0.45 + atk * 0.5; body.scale.y = 1 + wind * 0.12;
      } else if (rig === 'float') {
        py += Math.sin(time * 2.2 + a.phase) * 0.15; body.rotation.x = -wind * 0.25 + atk * 0.35;
        if (a.armR) { a.armR.rotation.x = -0.5 - wind * 2.2 - atk * 0.8; a.armL.rotation.x = -0.5 - wind * 0.6; }
        if (e.t === 'eye') body.scale.setScalar(1 + wind * 0.18);
      }
      // ---- death ----
      if (dead) {
        const t = Math.max(0, now - (e.deadT || 0));
        if (e.k === 'p') { body.rotation.x = -Math.min(1, t / 0.4) * 1.45; body.position.y = 0.2; }
        else {
          const k = Math.min(1, t / 0.35);
          if (rig === 'biped') { body.rotation.x = -k * 1.5; body.position.y = k * 0.25; }
          else { body.scale.set(1 + k * 0.3, 1 - k * 0.75, 1 + k * 0.3); py *= 1 - k; }
          const k2 = t < 0.9 ? 0 : Math.min(1, (t - 0.9) / 1.0);
          if (k2 !== a.dis) { a.dis = k2; root.scale.setScalar(a.scale * (1 - k2 * 0.97)); if (k2 > 0 && k2 < 1 && Math.random() < 0.3) S.fx.emit(px + (Math.random() - 0.5) * 0.6, 0.3, pz + (Math.random() - 0.5) * 0.6, 0, 1.2 + Math.random(), 0, 0xff7a30, 1.0, 0.22, 0.5, 0); }
          if (k2 >= 1) { root.visible = false; continue; }
        }
        if (a.aura) a.aura.visible = false; if (a.ring) a.ring.visible = false;
      } else if (a.aura) { a.aura.rotation.z = time * 0.6; const s = (a.e.el === 3 ? 2.6 : 3.0) * (1 + Math.sin(time * 3 + a.phase) * 0.06); a.aura.scale.set(s, s, 1); }
      root.position.set(px, py, pz);
      if (a.sh && shN < 320) { const sh = a.sh, hh = sh[1] * a.scale * (dead ? 0.3 : 1); _e.set(0, a.ry, 0); _q.setFromEuler(_e); _m.compose(_p.set(px, py + hh / 2, pz), _q, _s.set(sh[0] * a.scale, hh, sh[2] * a.scale)); shIM.setMatrixAt(shN++, _m); }
      // ---- material state ----
      let v = '';
      if (hitAge >= 0 && hitAge < 0.09) v = 'flash'; else if (st & ST.PHASED) v = 'phased'; else if (a.fusing) v = 'fuse'; else if (hover === e.id && !dead) v = 'hover';
      else if (st & ST.SLOW) v = 'frost'; else if (st & ST.BURN) v = 'burn';
      setVar(a, v);
      // ---- status props (lazy) ----
      if (stun) { if (!a.stars) { a.stars = grp(root, 0, 0, 0); for (let i = 0; i < 5; i++) part(null, a.stars, 'ico', glow(0xfff080, 2.4), Math.cos(i * 1.2566) * 0.6, 0, Math.sin(i * 1.2566) * 0.6, 0.2, 0.2, 0.2); } a.stars.visible = true; a.stars.position.y = (a.h - a.flyH * a.scale) / a.scale + 0.3; a.stars.rotation.y = time * 5; } else if (a.stars) a.stars.visible = false;
      if ((st & (ST.WARDED | ST.SHIELD | ST.INVULN)) && !dead && e.el !== 3) { if (!a.bubble) a.bubble = part(null, root, 'sph', glow(0x6bd5ff, 0.45, 0.12), 0, 1.0, 0, 2.0, 2.4, 2.0); a.bubble.visible = true; } else if (a.bubble) a.bubble.visible = false;
      if ((st & ST.MARKED) && !dead) { if (!a.mark) { a.mark = grp(root); part(null, a.mark, 'ring', glow(0xff3050, 2.2), 0, 0, 0, 1.0, 1.0, 1); part(null, a.mark, 'cone4', glow(0xff3050, 2.2), 0, -0.05, 0, 0.3, 0.5, 0.06, Math.PI); } a.mark.visible = true; a.mark.position.y = (a.h - a.flyH * a.scale) / a.scale + 0.5; a.mark.rotation.y = time * 2; } else if (a.mark) a.mark.visible = false;
      if ((st & (ST.BUFF | ST.ENRAGE)) && !dead) { if (!a.buffR) a.buffR = part(null, root, 'ring', glow(st & ST.ENRAGE ? 0xff3020 : 0xffc060, 0.9, 0.3), 0, 0.06, 0, 2, 2, 1, -Math.PI / 2); a.buffR.visible = true; a.buffR.scale.setScalar(1.5 + Math.sin(time * 6) * 0.12); } else if (a.buffR) a.buffR.visible = false;
      if (a.whirlUntil > now && !dead) { if (!a.whirl) { a.whirl = grp(root, 0, 1.0, 0); for (let i = 0; i < 4; i++) part(null, a.whirl, 'box', glow(0xffa040, 2.2), Math.cos(i * 1.57) * 1.9, 0, Math.sin(i * 1.57) * 1.9, 1.5, 0.05, 0.14, 0, -i * 1.57 + 1.57, 0); } a.whirl.visible = true; a.whirl.rotation.y = -time * 16; } else if (a.whirl) a.whirl.visible = false;
      if ((st & ST.SLOW) && !dead) { if (!a.ice) { a.ice = grp(root); for (let i = 0; i < 5; i++) part(null, a.ice, 'cone4', glow(0xa8dcff, 1.3), Math.cos(i * 1.2566) * 0.55, 0.22, Math.sin(i * 1.2566) * 0.55, 0.16, 0.5, 0.16, Math.sin(i * 1.2566) * 0.4, 0, -Math.cos(i * 1.2566) * 0.4); } a.ice.visible = true; a.ice.position.y = -a.flyH; } else if (a.ice) a.ice.visible = false;
      if ((st & ST.ROOT) && !dead) { if (!a.rootR) { a.rootR = grp(root); part(null, a.rootR, 'torus', glow(0x7a8088, 0.8), 0, 0.12, 0, 1.7, 1.7, 1.2, Math.PI / 2); for (let i = 0; i < 6; i++) part(null, a.rootR, 'cone4', glow(0x5a6068, 0.8), Math.cos(i * 1.047) * 0.85, 0.22, Math.sin(i * 1.047) * 0.85, 0.1, 0.3, 0.1); } a.rootR.visible = true; a.rootR.position.y = -a.flyH; a.rootR.rotation.y = time * 0.7; } else if (a.rootR) a.rootR.visible = false;
      if ((st & ST.BURN) && !dead && Math.random() < dt * 16) S.fx.emit(px + (Math.random() - 0.5) * 0.6 * a.scale, py + (0.4 + Math.random() * 1.3) * a.scale, pz + (Math.random() - 0.5) * 0.6 * a.scale, 0, 1.4 + Math.random() * 1.2, 0, Math.random() < 0.5 ? 0xff7a20 : 0xffb040, 1.4, 0.36, 0.4, -0.5);
      const ph = !!(st & ST.PHASED);
      if (a.wasPh && !ph && !dead) { S.fx.burst(px, pz, 0xc8b0ff, 12, 3.5, 1.0 * a.scale, 0.3, 0.3, 2); S.lights.flash(px, 1.5, pz, 0xb090ff, 0.8, 9, 0.3); }
      a.wasPh = ph;
      if (e.k === 'p') {
        if (dead) { if (!a.beacon) a.beacon = part(null, root, 'cyl', beaconMat, 0, 3, 0, 0.5, 6, 0.5); a.beacon.visible = true; a.beacon.rotation.y = -a.ry; } else if (a.beacon) a.beacon.visible = false;
        if (!dead && Math.abs(e.x - S.tx) + Math.abs(e.y - S.tz) < 26) {
          if (a.sunforged) { if (lan.length < 4) lan.push({ x: e.x + Math.cos(e.f || 0) * 0.5, z: e.y + Math.sin(e.f || 0) * 0.5, i: 0.4, r: 8, c: 0xff7a2a }); if (Math.random() < dt * 9) S.fx.emit(e.x + Math.cos(e.f || 0) * 0.6 + (Math.random() - 0.5) * 0.3, 1.0 + Math.random() * 0.8, e.y + Math.sin(e.f || 0) * 0.6 + (Math.random() - 0.5) * 0.3, 0, 0.5 + Math.random() * 0.6, 0, 0xff8a30, 1.3, 0.2, 0.6, 0); }
          else if (e !== me && lan2.length < 4) lan2.push(e);
        }
      }
      if (a.marker) { a.marker.position.y = 2.9 + Math.sin(time * 2.5) * 0.12; a.marker.rotation.y = time * 2; }
    }
    shIM.count = shN; shIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < lan2.length && lan.length < 4; i++) lan.push({ x: lan2[i].x, z: lan2[i].y, i: 0.35, r: 11, c: 0xffb878 });
  }

  function onEvent(ev) {
    const t = ev[0];
    if (t === 'look') { const e = G.entities.get(ev[1]); if (e && actors.has(e.id)) { remove(e); add(e); } }
    else if (t === 'drop') { const d = { x: ev[2], y: ev[3], t: S.time }; const a = actors.get(ev[1]); if (a) a.drop = d; else { drops.set(ev[1], d); if (drops.size > 200) drops.clear(); } }
    else if (t === 'buff' && ev[2] === 'whirl') { const a = actors.get(ev[1]); if (a) a.whirlUntil = (G.now || S.time) + (ev[3] || 3); }
    else if (t === 'tp') { const a = actors.get(ev[1]); if (a) a.root.position.set(ev[4], a.root.position.y, ev[5]); }
  }

  return {
    add, remove, update, onEvent, onLocalCast() {},
    heightOf(e) { const a = actors.get(e.id); return a ? a.h : 1.9; },
    get(id) { return actors.get(id); },
  };
}
