// Monsters (all kinds except the matriarch, which lives in matriarch.js).
import * as THREE from 'three';
import {
  Rig, grp, M, G, mat, glow, addMat, metal, pulsing, haloSprite, blobShadow, groundGlow, bake, strut, rng,
  PI, TAU, clamp01, lerp, smooth, seg, sseg, easeOut, easeOut3, easeIn, bump,
} from './core.js';
import { Humanoid, fleshOut, BY, BZ, BRX, HY, SRX, SRY, SRZ, NRX, NRY, NRZ, LSX, LSY, LSZ, LEX, RSX, RSY, RSZ, REX, RWX, LLX, RLX, LKX, RKX } from './humanoid.js';
import { C, buildWeapon, updateFlames, addFlames } from './gear.js';
import { createMatriarch } from './matriarch.js';

const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

function tint(hex, v) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(v);
  return c.getHex();
}
const VAR = [0.88, 1, 1.12];
const pick = (r) => VAR[Math.floor(r() * 3) % 3];
function eyes(parent, x, y, z, w, h, m) {
  M(parent, G.box(w, h, 0.03), m, x, y, z);
  M(parent, G.box(w, h, 0.03), m, -x, y, z);
}

// =====================================================================================
// Humanoid monsters
// =====================================================================================
function makeHusk(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('husk', {
    thigh: 0.36, shin: 0.36, spineLen: 0.52, shX: 0.25, upper: 0.38, fore: 0.4, limb: 0.82, chestW: 0.42, waistW: 0.27,
    hipW: 0.3, depth: 0.25, headR: 0.18, headZ: 0.05, lean: 0.5, hand: 1.25,
  }, { style: 'shamble', wtype: 'claw', fallDir: 1, ph0: r() * 6 });
  const v = pick(r);
  const skin = mat(tint(0x8f8a84, v)), dark = mat(0x4b4743), rag = mat(0x3b342c);
  fleshOut(h, { skin, torso: skin, legs: skin, feet: dark, sleeves: skin, hands: dark, headScale: [0.95, 1.05, 1.1] });
  const sk = h.sk, P = h.P;
  // ribs / spine ridge, loincloth, ragged shirt
  M(sk.spine, G.tbox(0.46, 0.36, 0.3, 0.27, 0.24), rag, 0, 0.12, 0);
  M(sk.hips, G.tbox(0.34, 0.4, 0.3, 0.27, 0.3), rag, 0, -0.12, 0);
  for (let i = 0; i < 3; i++) M(sk.spine, G.box(0.06, 0.06, 0.06), dark, 0, 0.18 + i * 0.13, -0.13, 0.4);
  // gaunt face: jaw + ember eyes
  const R = P.headR;
  M(sk.head, G.tbox(0.2, 0.14, 0.12, 0.16, 0.12), dark, 0, R * 0.25, R * 0.45, 0.3);
  eyes(sk.head, 0.07, R * 1.0, R * 0.95, 0.06, 0.035, pulsing(0xff8a3a, L ? 3.2 : 2.2, 2.4, 0.3, r() * 3));
  // claws
  for (const s of ['L', 'R']) for (let i = -1; i <= 1; i++) M(sk['ha' + s], G.cone(0.022, 0.13, 4), mat(0x2a2622), i * 0.035, -0.14, 0.03, PI + 0.2);
  // hair wisps
  M(sk.head, G.tbox(0.2, 0.3, 0.2, 0.1, 0.25), mat(0x5a5650), 0, R * 1.35, -R * 0.4, -0.7);
  if (L) {
    for (let i = 0; i < 4; i++) M(sk.spine, G.cone(0.05, 0.28, 4), mat(0xd8cfb8), (i % 2 ? 1 : -1) * 0.12, 0.25 + i * 0.1, -0.15, -0.9);
    M(sk.spine, G.box(0.04, 0.4, 0.02), glow(0xff6a1a, 2.4), 0.1, 0.3, 0.14, 0, 0, 0.4);
  }
  // ash flakes drifting up (dynamic)
  const flakes = [];
  const fm = mat(0xa8a49c, { em: 0x2a2420 });
  for (let i = 0; i < 3; i++) {
    const f = M(sk.spine, G.box(0.04, 0.008, 0.04), fm, 0, 0, 0);
    f.userData.dynamic = true; f.castShadow = false;
    flakes.push(f);
  }
  h.hooks.push((dt, rig) => {
    const t = rig.time;
    for (let i = 0; i < flakes.length; i++) {
      const u = (t * 0.35 + i / 3 + rig.ph0) % 1;
      const f = flakes[i];
      f.position.set(sin(i * 2.1 + t * 0.7) * 0.25, P.spineLen * 0.7 + u * 0.9, -0.1 + cos(i * 1.7 + t) * 0.15);
      f.rotation.set(t * 3 + i, t * 2, i);
      f.scale.setScalar(1 - u * 0.7);
      f.visible = !rig.dead || rig.deathP < 1;
    }
  });
  h.dieDur = 1.1;
  bake(h, h.body);
  return h;
}

function makeStrawman(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('strawman', {
    thigh: 0.4, shin: 0.4, spineLen: 0.55, shX: 0.27, upper: 0.32, fore: 0.32, limb: 0.62, chestW: 0.46, waistW: 0.36,
    hipW: 0.32, depth: 0.24, headR: 0.22, hand: 0.6,
  }, { style: 'jerky', wtype: 'claw', fallDir: -1, ph0: r() * 6 });
  const straw = mat(0xd4b45c), burlap = mat(0xc4a46a), coat = mat(tint(0x6a5038, pick(r))), patch = mat(0x6e4a32), hat = mat(0x2f241b);
  fleshOut(h, { skin: burlap, torso: coat, legs: straw, feet: straw, sleeves: coat, fore: coat, hands: straw, headScale: [1.05, 1.05, 1] });
  const sk = h.sk, P = h.P, R = P.headR;
  // coat tails + patches
  M(sk.hips, G.tbox(0.46, 0.56, 0.42, 0.28, 0.34), coat, 0, -0.16, 0);
  M(sk.spine, G.box(0.14, 0.14, 0.02), patch, 0.1, 0.3, P.depth / 2 + 0.01, 0, 0, 0.3);
  M(sk.spine, G.box(0.1, 0.12, 0.02), mat(0x5a6a3a), -0.12, 0.15, P.depth / 2 + 0.01, 0, 0, -0.2);
  // rope belt
  M(sk.spine, G.cyl(0.22, 0.22, 0.04, 8), mat(0x8a7040), 0, 0.03, 0);
  // straw tufts at wrists, ankles, neck
  for (const s of ['L', 'R']) {
    M(sk['ha' + s], G.cone(0.08, 0.2, 5), straw, 0, -0.1, 0);
    M(sk['kn' + s], G.cone(0.1, 0.16, 5), straw, 0, -P.shin + 0.06, 0);
  }
  M(sk.spine, G.cone(0.16, 0.15, 6), straw, 0, P.spineLen + 0.04, 0);
  // burlap sack head: stitched glowing eyes + mouth, rope tie
  const em = pulsing(0xffa020, L ? 3.4 : 2.4, 3.3, 0.35, r() * 4);
  for (const x of [-1, 1]) {
    M(sk.head, G.box(0.1, 0.022, 0.03), em, x * 0.085, R * 1.05, R * 0.98, 0, 0, 0.7);
    M(sk.head, G.box(0.1, 0.022, 0.03), em, x * 0.085, R * 1.05, R * 0.98, 0, 0, -0.7);
  }
  for (let i = -2; i <= 2; i++) M(sk.head, G.box(0.02, 0.05, 0.03), em, i * 0.04, R * 0.55 + abs(i) * 0.012, R * 0.95, 0, 0, 0);
  M(sk.head, G.cyl(0.11, 0.13, 0.05, 6), mat(0x8a7040), 0, R * 0.05, 0);
  // wide floppy hat
  M(sk.head, G.cyl(R * 1.75, R * 1.85, 0.03, 9), hat, 0, R * 1.62, 0, 0.12, 0, 0.1);
  M(sk.head, G.cyl(R * 0.8, R * 1.0, R * 0.9, 7), hat, 0, R * 2.0, -0.02, 0.05, 0, 0.18);
  M(sk.head, G.box(0.04, 0.14, 0.08), mat(0xd4b45c), R * 0.9, R * 1.8, 0.0, 0, 0, 0.5);
  if (L) {
    // crown of crow feathers + sickle
    for (let i = 0; i < 5; i++) M(sk.head, G.tbox(0.005, 0.05, 0.25, 0.01, 0.02), mat(0x18161c), (i - 2) * 0.07, R * 2.5, -0.05, -0.3, 0, (i - 2) * 0.25);
    const g = grp(sk.haR, 0, -0.04, 0);
    M(g, G.cyl(0.02, 0.025, 0.3, 5), C.wood(), 0, 0, 0.1, PI / 2);
    M(g, G.tor(0.15, 0.018, 3, 8, PI * 1.2), C.steelD(), 0, 0.15, 0.25, 0, PI / 2, 0);
  }
  h.specials = (a, p, t) => {
    // violent twitching
    const q = Math.floor(t * 14) * 1.7;
    const k = bump(p, 0, 1);
    a[NRZ] += 0.7 * sin(q * 3.1) * k; a[NRX] += 0.4 * sin(q * 2.3) * k;
    a[RSZ] += 0.6 * sin(q * 1.9) * k; a[LSZ] += 0.6 * sin(q * 2.7) * k;
    a[SRZ] += 0.25 * sin(q * 1.3) * k; a[SRX] += 0.3 * sin(q * 4.1) * k;
    a[BY] += 0.06 * abs(sin(q * 5)) * k;
  };
  bake(h, h.body);
  return h;
}

function makeHarvester(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('harvester', {
    thigh: 0.5, shin: 0.46, ankle: 0.08, legX: 0.18, spineLen: 0.72, shX: 0.42, shDrop: 0.1, upper: 0.42, fore: 0.4,
    chestW: 0.8, waistW: 0.56, hipW: 0.52, depth: 0.44, headR: 0.22, headZ: 0.08, limb: 1.45, hand: 1.45, lean: 0.22, headLean: -0.1,
  }, { style: 'heavy', wtype: 'scythe', fallDir: 1, ph0: r() * 6 });
  const cloak = mat(tint(0x2e2723, pick(r))), skin = mat(0x6d725e), leather = mat(0x4a3526), dark = C.dark();
  fleshOut(h, { skin, torso: leather, legs: mat(0x2a2420), feet: dark, sleeves: skin, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  // hood + mantle
  M(sk.head, G.ico(R * 1.45, 1), cloak, 0, R * 1.0, -0.04, 0, 0, 0, 1, 1.1, 1.15);
  M(sk.head, G.cone(R * 0.9, R * 1.4, 6), cloak, 0, R * 1.6, -R * 0.8, -2.0);
  M(sk.head, G.box(R * 1.8, R * 1.4, 0.05), dark, 0, R * 0.8, R * 1.28);
  eyes(sk.head, R * 0.38, R * 0.95, R * 1.33, 0.08, 0.045, pulsing(0xffd040, L ? 3.5 : 2.6, 1.7, 0.25, r() * 3));
  M(sk.spine, G.cyl(0.42, 0.62, 0.42, 8), cloak, 0, P.spineLen - 0.12, -0.02);
  M(sk.spine, G.tbox(0.75, 0.9, 0.95, 0.06, 0.06), cloak, 0, P.spineLen * 0.35, -P.depth / 2 - 0.04, -0.08);
  // apron / belt / straps
  M(sk.hips, G.tbox(0.5, 0.6, 0.55, 0.05, 0.05), leather, 0, -0.25, P.depth / 2 + 0.02, 0.05);
  M(sk.spine, G.cyl(0.36, 0.36, 0.09, 8), mat(0x3a2a1c), 0, 0.04, 0);
  M(sk.spine, G.box(0.09, P.spineLen * 1.2, 0.03), mat(0x3a2a1c), 0, P.spineLen * 0.5, P.depth / 2 + 0.01, 0, 0, -0.6);
  // scythe (shaft along +Y in right hand)
  const g = grp(sk.haR, 0, -0.04, 0);
  const shaftTop = 1.55, wood = mat(0x4e3a28);
  M(g, G.cyl(0.04, 0.045, shaftTop + 0.75, 6), wood, 0, (shaftTop - 0.75) / 2, 0);
  M(g, G.box(0.06, 0.18, 0.06), C.steelD(), 0, shaftTop, 0);
  M(g, G.box(0.04, 0.04, 0.22), wood, 0, 0.35, 0.1);
  const bm = L ? metal(0x8a6a5a, 0.4, 0.4) : metal(0x8e8a80, 0.45, 0.35), edge = L ? glow(0xff7a2a, 2.2) : metal(0xd8d8d0, 0.3, 0.5);
  // curved blade: chained segments sweeping forward and curling down from the top
  let bg = grp(g, 0, shaftTop + 0.04, 0);
  for (let i = 0; i < 5; i++) {
    const len = 0.27 - i * 0.025, w0 = 0.22 - i * 0.04;
    M(bg, G.box(0.03, w0, len), bm, 0, -w0 / 2, len / 2);
    M(bg, G.box(0.036, 0.03, len), edge, 0, -w0, len / 2);
    const nb = grp(bg, 0, 0, len - 0.01);
    nb.rotation.x = 0.3;
    bg = nb;
  }
  if (L) for (const x of [-1, 1]) M(sk.head, G.cone(0.05, 0.4, 5), mat(0xd8cfb8), x * R * 0.9, R * 2.2, -0.1, -0.4, 0, -x * 0.5);
  h.specials = (a, p) => {
    // long telegraphed wind-up, then the sweep
    const wind = sseg(p, 0, 0.6), sw = easeOut3(seg(p, 0.66, 0.82));
    h.stabR = 0;
    a[RSX] = -1.3 - 0.6 * wind * (1 - sw); a[RSY] = lerp(-1.9 * wind, 1.4, sw); a[RSZ] = -0.1;
    a[REX] = -0.25; a[RWX] = 1.55;
    a[LSX] = -1.2; a[LSY] = lerp(-1.5 * wind, 1.0, sw); a[LEX] = -0.5;
    a[SRY] = lerp(-1.0 * wind, 0.9, sw); a[SRX] += 0.15 - 0.15 * wind;
    h.crouch(a, 0.25 * wind + 0.15 * sw);
    a[BZ] = 0.25 * sw;
    a[NRX] = -0.2 * wind;
  };
  bake(h, h.body);
  return h;
}

function makeHag(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('hag', {
    thigh: 0.34, shin: 0.32, spineLen: 0.5, shX: 0.23, upper: 0.3, fore: 0.3, limb: 0.78, chestW: 0.4, waistW: 0.34,
    hipW: 0.36, depth: 0.26, headR: 0.18, headZ: 0.06, lean: 0.5, headLean: -0.4, hand: 1.15,
  }, { style: 'stoop', wtype: 'staff', fallDir: 1, ph0: r() * 6 });
  const robe = mat(0x2d2a27), shawl = mat(tint(0x4c6a34, pick(r))), moss = mat(0x6a8a3c), skin = mat(0x8c9c7a), hair = mat(0xbdbcae);
  fleshOut(h, { skin, torso: robe, legs: robe, feet: C.dark(), sleeves: shawl, fore: robe, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  const sg = grp(sk.hips, 0, 0.05, 0);
  sg.userData.anim = true;
  M(sg, G.cyl(0.22, 0.4, P.hipY * 0.85, 7), robe, 0, -P.hipY * 0.42, 0);
  M(sg, G.cyl(0.41, 0.42, 0.06, 7), moss, 0, -P.hipY * 0.82, 0);
  M(sk.spine, G.cone(0.42, 0.5, 7), shawl, 0, P.spineLen - 0.12, -0.02);
  M(sk.spine, G.tbox(0.2, 0.5, 0.5, 0.06, 0.06), moss, 0, P.spineLen * 0.25, -P.depth / 2 - 0.05, -0.2);
  // face: long nose, wild hair, green eyes
  M(sk.head, G.cone(0.04, 0.2, 4), skin, 0, R * 0.8, R * 1.05, PI / 2 + 0.3);
  M(sk.head, G.tbox(R * 1.8, R * 2.4, R * 1.6, R * 1.4, R * 1.8), hair, 0, R * 0.9, -R * 0.35);
  eyes(sk.head, R * 0.38, R * 1.12, R * 0.9, 0.05, 0.03, pulsing(0xa8ff70, 2.4, 2.1, 0.3, r() * 2));
  M(sk.head, G.cone(R * 0.8, R * 1.8, 6), shawl, 0, R * 2.0, -R * 0.4, -0.5);
  if (L) for (const x of [-1, 1]) { M(sk.head, G.tbox(0.02, 0.04, 0.45, 0.02, 0.04), mat(0xd8cfb8), x * R * 0.8, R * 2.0, -0.05, 0, 0, -x * 0.5); M(sk.head, G.tbox(0.015, 0.03, 0.2, 0.015, 0.03), mat(0xd8cfb8), x * R * 1.6, R * 2.6, -0.05, 0, 0, -x * 1.2); }
  // gnarled staff with skull lantern
  const g = grp(sk.haR, 0, -0.04, 0);
  const top = 1.0;
  M(g, G.cyl(0.03, 0.04, top + 0.55, 5), mat(0x3e3226), 0, (top - 0.55) / 2, 0, 0, 0, 0.05);
  M(g, G.box(0.04, 0.25, 0.04), mat(0x3e3226), 0.06, top + 0.05, 0, 0, 0, -0.6);
  const skull = mat(0xd8d0b8);
  M(g, G.ico(0.1, 1), skull, 0, top + 0.12, 0.0, 0, 0, 0, 1, 0.95, 1.05);
  M(g, G.box(0.11, 0.06, 0.08), skull, 0, top + 0.04, 0.04);
  const gm = pulsing(0x9fff6a, L ? 3.4 : 2.6, 2.3, 0.3, 1.1);
  eyes(g, 0.035, top + 0.13, 0.095, 0.035, 0.035, gm);
  M(g, G.box(0.015, 0.1, 0.015), C.brass(), 0.17, top + 0.05, 0);
  M(g, G.cone(0.06, 0.05, 5), C.brass(), 0.17, top - 0.02, 0);
  M(g, G.oct(0.055), gm, 0.17, top - 0.09, 0, 0, 0, 0, 1, 1.4, 1);
  haloSprite(g, 0x9fff6a, L ? 1.3 : 0.95, 0.55).position.set(0.12, top - 0.04, 0);
  h.lightAnchor = g;
  h.specials = (a, p, t) => {
    // raise the skull lantern high
    const up = sseg(p, 0, 0.3) * (1 - sseg(p, 0.8, 1));
    h.stabR = 1;
    a[RSX] = lerp(a[RSX], -2.5, up); a[RSZ] = -0.1; a[REX] = lerp(a[REX], -0.2, up); a[RWX] = -0.1 * up;
    a[LSX] = lerp(a[LSX], -1.3, up); a[LSZ] = 0.6 * up; a[LEX] = -0.4;
    a[SRX] -= 0.4 * up; a[NRX] -= 0.25 * up + 0.05 * sin(t * 20) * up;
    a[BY] += 0.04 * up;
  };
  h.hooks.push((dt, rig) => { sg.rotation.x = 0.06 * rig.moveW * sin(rig.phase * 2) - 0.04 * rig.moveW; });
  bake(h, h.body);
  return h;
}

function makeImp(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('imp', {
    thigh: 0.22, shin: 0.22, ankle: 0.05, legX: 0.08, spineLen: 0.34, shX: 0.17, shDrop: 0.05, upper: 0.21, fore: 0.21,
    chestW: 0.32, waistW: 0.2, hipW: 0.22, depth: 0.22, headR: 0.17, headZ: 0.03, neck: 0.03, limb: 0.72, hand: 0.95, lean: 0.2,
  }, { style: 'hop', wtype: 'claw', fallDir: -1, ph0: r() * 6 });
  const body = mat(tint(0x521812, pick(r))), dark = mat(0x1e0d0b), horn = mat(0x1a1412);
  const crack = pulsing(0xff5a10, L ? 3 : 2.2, 4.1, 0.35, r() * 3);
  fleshOut(h, { skin: body, torso: body, legs: dark, feet: dark, sleeves: body, fore: dark, hands: dark, headScale: [1.15, 1.0, 1.05] });
  const sk = h.sk, P = h.P, R = P.headR;
  // cracks
  M(sk.spine, G.box(0.03, 0.26, 0.02), crack, 0.05, 0.17, P.depth / 2 + 0.005, 0, 0, 0.4);
  M(sk.spine, G.box(0.025, 0.18, 0.02), crack, -0.06, 0.2, P.depth / 2 + 0.005, 0, 0, -0.5);
  M(sk.spine, G.box(0.025, 0.2, 0.02), crack, 0.0, 0.18, -P.depth / 2 - 0.005, 0, 0, 0.2);
  M(sk.head, G.box(0.025, 0.12, 0.02), crack, 0.06, R * 1.5, R * 0.75, -0.6, 0, 0.5);
  // horns, ears, eyes, grin
  const hs = L ? 1.5 : 1;
  for (const x of [-1, 1]) {
    M(sk.head, G.cone(0.05 * hs, 0.22 * hs, 5), horn, x * R * 0.6, R * 1.65, -0.02, -0.5, 0, -x * 0.5);
    M(sk.head, G.cone(0.035 * hs, 0.12 * hs, 4), horn, x * R * 0.95, R * 2.05 + 0.05 * (hs - 1), -0.12, -1.3, 0, -x * 0.3);
    M(sk.head, G.cone(0.05, 0.18, 3), body, x * R * 1.05, R * 1.0, -0.02, 0, 0, -x * 1.3);
  }
  eyes(sk.head, R * 0.42, R * 1.05, R * 0.92, 0.07, 0.04, pulsing(0xffe060, 3, 2.7, 0.3));
  M(sk.head, G.box(0.14, 0.025, 0.03), crack, 0, R * 0.55, R * 0.95);
  // wings, tail
  const wings = [];
  for (const x of [-1, 1]) {
    const wg = grp(sk.spine, x * 0.08, P.spineLen * 0.75, -P.depth / 2);
    wg.userData.anim = true;
    M(wg, G.tbox(0.05, 0.02, 0.32, 0.22, 0.04), dark, x * 0.12, 0.08, -0.06, 0, 0, -x * 1.0);
    wings.push(wg);
  }
  const tail = grp(sk.hips, 0, 0.0, -0.1);
  tail.userData.anim = true;
  M(tail, G.cyl(0.02, 0.04, 0.4, 4), dark, 0, 0, -0.18, -PI / 2 - 0.3);
  M(tail, G.oct(0.06), crack, 0, 0.12, -0.38, 0, 0, 0, 0.6, 1, 1.3);
  // fireball in the right hand
  const fb = grp(sk.haR, 0, -0.12, 0.02);
  fb.userData.anim = true;
  M(fb, G.ico(0.07, 0), pulsing(0xff8a2a, 3.2, 9, 0.3), 0, 0, 0);
  haloSprite(fb, 0xff6a1a, 0.55, 0.7);
  if (L) { h.flames = []; addFlames(h, sk.head, [[0, R * 1.9, 0, 1.2], [0.08, R * 1.8, -0.05, 0.8]]); }
  h.hooks.push((dt, rig) => {
    const t = rig.time;
    const f = 0.5 + 0.5 * sin(t * 9 + rig.ph0);
    wings[0].rotation.y = 0.5 * f - 0.2; wings[1].rotation.y = -0.5 * f + 0.2;
    tail.rotation.y = 0.35 * sin(t * 2.3 + rig.ph0); tail.rotation.x = 0.15 * sin(t * 3.1);
    const throwing = rig.act === 'shoot' || rig.act === 'cast' || rig.act === 'attack';
    const s = rig.dead ? 0 : throwing ? (rig.actP < 0.55 ? 1 + rig.actP * 1.5 : 0.01) : 0.8 + 0.15 * sin(t * 11);
    fb.scale.setScalar(max(0.01, s));
    if (rig.flames) updateFlames(rig, t);
  });
  h.dieDur = 0.8;
  bake(h, h.body);
  return h;
}

function makeGolem(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('golem', {
    thigh: 0.42, shin: 0.4, ankle: 0.1, legX: 0.26, spineLen: 0.95, shX: 0.62, shDrop: 0.2, upper: 0.5, fore: 0.55,
    chestW: 1.05, waistW: 0.75, hipW: 0.7, depth: 0.62, headR: 0.2, headZ: 0.16, neck: -0.12, limb: 2.0, hand: 2.4, lean: 0.12,
  }, { style: 'heavy', wtype: 'claw', fallDir: 1, ph0: r() * 6 });
  const v = pick(r);
  const brick = mat(tint(0x9a5638, v)), brick2 = mat(tint(0x7c432c, v)), mortar = mat(0x3a2a24), iron = metal(0x3a3a40, 0.6, 0.4);
  const sk = h.sk, P = h.P;
  const fire = pulsing(0xff6a1a, L ? 3.6 : 2.8, 3.2, 0.35, r() * 3);
  // pelvis & torso of stacked bricks
  M(sk.hips, G.box(0.72, 0.3, 0.55), brick2, 0, 0, 0);
  M(sk.spine, G.tbox(1.05, 0.8, 0.95, 0.66, 0.56), brick, 0, 0.5, 0);
  for (let i = 0; i < 3; i++) M(sk.spine, G.box(1.0 - i * 0.08, 0.04, 0.02), mortar, 0, 0.25 + i * 0.25, 0.3 + i * 0.012);
  M(sk.spine, G.box(0.95, 0.18, 0.62), brick2, 0, 0.98, 0);
  // furnace in the chest
  M(sk.spine, G.box(0.5, 0.42, 0.06), iron, 0, 0.55, 0.32);
  M(sk.spine, G.box(0.38, 0.3, 0.04), fire, 0, 0.55, 0.34);
  for (let i = -1; i <= 1; i++) M(sk.spine, G.box(0.035, 0.34, 0.04), iron, i * 0.1, 0.55, 0.37);
  haloSprite(sk.spine, 0xff7a20, L ? 2.2 : 1.6, 0.55).position.set(0, 0.55, 0.45);
  // chimney + small head sunk into shoulders
  M(sk.spine, G.cyl(0.09, 0.11, 0.35, 6), iron, 0.3, 1.15, -0.2);
  M(sk.spine, G.cyl(0.07, 0.07, 0.04, 6), fire, 0.3, 1.33, -0.2);
  M(sk.head, G.box(0.36, 0.3, 0.34), brick2, 0, 0.12, 0.02);
  M(sk.head, G.box(0.28, 0.05, 0.04), pulsing(0xffb040, 3, 2, 0.3), 0, 0.15, 0.2);
  M(sk.head, G.box(0.4, 0.06, 0.38), brick, 0, 0.29, 0.02);
  // arms: blocky segments, boulder fists
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? 1 : -1;
    M(sk['sh' + s], G.box(0.42, 0.34, 0.44), brick2, x * 0.06, 0.02, 0);
    M(sk['sh' + s], G.box(0.3, P.upper * 0.85, 0.3), brick, 0, -P.upper / 2, 0);
    M(sk['el' + s], G.box(0.34, P.fore * 0.8, 0.34), brick, 0, -P.fore / 2, 0);
    M(sk['el' + s], G.box(0.36, 0.04, 0.36), mortar, 0, -P.fore * 0.45, 0);
    M(sk['ha' + s], G.dod(0.24), brick2, 0, -0.12, 0.02);
    M(sk['lg' + s], G.box(0.32, P.thigh * 0.9, 0.32), brick, 0, -P.thigh / 2, 0);
    M(sk['kn' + s], G.box(0.3, P.shin * 0.9, 0.3), brick2, 0, -P.shin / 2, 0);
    M(sk['ft' + s], G.box(0.36, 0.14, 0.46), brick, 0, -P.ankle + 0.07, 0.06);
    if (L) M(sk['sh' + s], G.cone(0.07, 0.3, 4), iron, x * 0.12, 0.28, 0);
  }
  if (L) { h.flames = []; addFlames(h, sk.spine, [[0.3, 1.35, -0.2, 1.8]]); }
  h.specials = (a, p, t) => {
    // charge: lean hard forward, arms back, stomping in place
    const k = sseg(p, 0, 0.25) * (1 - sseg(p, 0.85, 1));
    a[SRX] += 0.65 * k; a[NRX] -= 0.4 * k;
    a[RSX] = lerp(a[RSX], 0.7, k); a[LSX] = lerp(a[LSX], 0.7, k); a[RSZ] -= 0.3 * k; a[LSZ] += 0.3 * k;
    a[REX] = -0.6 * k; a[LEX] = -0.6 * k;
    h.crouch(a, 0.3 * k);
    const st = sin(t * 16);
    a[LLX] += 0.25 * st * k; a[RLX] -= 0.25 * st * k; a[BY] += 0.03 * abs(st) * k;
  };
  if (L) h.hooks.push((dt, rig) => updateFlames(rig, rig.time));
  h.dieDur = 1.3;
  bake(h, h.body);
  return h;
}

function makeKnight(o) {
  const r = rng(o.seed), L = o.leader;
  const h = new Humanoid('knight', {
    chestW: 0.62, waistW: 0.46, hipW: 0.42, shX: 0.36, limb: 1.22, depth: 0.34, headR: 0.2, hand: 1.2, legX: 0.14, spineLen: 0.6,
  }, { style: 'heavy', wtype: 'melee', shield: true, fallDir: -1, ph0: r() * 6 });
  const arm = metal(0x2d2b30, 0.5, 0.45), arm2 = metal(0x45424a, 0.45, 0.45), seam = pulsing(0xff5a1a, L ? 2.8 : 2.0, 2.2, 0.35, r() * 3);
  fleshOut(h, { skin: arm, torso: arm, legs: arm2, feet: arm, sleeves: arm2, fore: arm, hands: arm });
  const sk = h.sk, P = h.P, R = P.headR;
  // greathelm with glowing visor
  M(sk.head, G.cyl(R * 1.15, R * 1.1, R * 2.1, 8), arm, 0, R * 0.9, 0);
  M(sk.head, G.cyl(R * 0.6, R * 1.15, R * 0.4, 8), arm, 0, R * 2.1, 0);
  M(sk.head, G.box(R * 1.6, 0.045, 0.05), pulsing(0xff7a2a, 3.2, 2.6, 0.25), 0, R * 1.0, R * 1.1);
  M(sk.head, G.box(0.04, R * 1.6, 0.04), arm2, 0, R * 0.9, R * 1.14);
  if (L) for (const x of [-1, 1]) M(sk.head, G.cone(0.07, 0.4, 5), mat(0x1a1818), x * R * 1.35, R * 2.0, 0, 0, 0, -x * 0.8);
  else M(sk.head, G.tbox(0.03, 0.05, 0.16, R * 1.2, R * 1.6), seam, 0, R * 2.35, -0.03);
  // plate: pauldrons, breastplate seams, faulds, gorget
  for (const x of [-1, 1]) {
    M(sk.spine, G.hemi(0.19, 8, 3), arm, x * (P.shX + 0.03), P.spineLen - 0.04, 0, 0, 0, -x * 0.35, 1.05, 0.85, 1.15);
    M(sk.spine, G.tor(0.18, 0.014, 3, 10, PI), seam, x * (P.shX + 0.03), P.spineLen - 0.04, 0, 0, PI / 2, x * 0.35 + PI / 2);
  }
  M(sk.spine, G.box(0.035, P.spineLen * 0.7, 0.02), seam, 0, P.spineLen * 0.45, P.depth / 2 + 0.01);
  M(sk.spine, G.box(P.chestW * 0.8, 0.03, 0.02), seam, 0, P.spineLen * 0.55, P.depth / 2 + 0.01);
  M(sk.hips, G.cyl(P.hipW * 0.62, P.hipW * 0.85, 0.26, 8), arm, 0, -0.1, 0);
  M(sk.spine, G.cyl(0.16, 0.22, 0.12, 8), arm2, 0, P.spineLen + 0.02, 0);
  // tattered ember cape
  const cape = grp(sk.spine, 0, P.spineLen - 0.04, -P.depth / 2 - 0.02);
  cape.userData.anim = true;
  M(cape, G.tbox(0.5, 0.62, 0.95, 0.04, 0.03), mat(L ? 0x5a1a10 : 0x2a1a18), 0, -0.47, -0.02);
  M(cape, G.box(0.6, 0.04, 0.035), seam, 0, -0.93, -0.02);
  // blade with ember edge
  h.flames = [];
  buildWeapon(h, sk.haR, { base: 'sword', tier: 1, rarity: 0 });
  const eg = grp(sk.haR, 0, -0.04, 0);
  M(eg, G.box(0.02, 0.03, 0.7), seam, 0, 0, 0.5);
  // tower shield
  const sh = grp(sk.elL, 0.02, -P.fore - 0.04, 0);
  M(sh, G.box(0.72, 0.06, 1.05), arm, 0, -0.04, 0.05);
  M(sh, G.box(0.78, 0.08, 0.06), arm2, 0, -0.04, 0.58);
  M(sh, G.box(0.78, 0.08, 0.06), arm2, 0, -0.04, -0.48);
  M(sh, G.box(0.06, 0.02, 0.6), seam, 0, -0.08, 0.08);
  M(sh, G.box(0.36, 0.02, 0.06), seam, 0, -0.08, 0.22);
  M(sh, G.oct(0.07), seam, 0, -0.09, 0.22);
  h.specials = (a, p, t) => {
    // brace behind the tower shield
    const k = sseg(p, 0, 0.2) * (1 - sseg(p, 0.85, 1));
    a[LSX] = lerp(a[LSX], -1.2, k); a[LEX] = lerp(a[LEX], -0.6, k); a[LSY] = lerp(a[LSY], -0.3, k);
    a[SRY] -= 0.35 * k; a[SRX] += 0.2 * k;
    h.crouch(a, 0.3 * k);
    a[RSX] = lerp(a[RSX], -0.9, k); a[REX] = -1.2 * k;
  };
  h.hooks.push((dt, rig) => {
    const b = rig.b;
    cape.rotation.x = -(b[SRX] + rig.P.lean) - 0.06 - 0.35 * rig.moveW - 0.04 * sin(rig.time * 1.7) - max(0, b[LLX], b[RLX]) * 0.5;
  });
  h.dieDur = 1.2;
  bake(h, h.body);
  return h;
}

// =====================================================================================
// Crow
// =====================================================================================
const crowGeos = [];
function crowWing(i) {
  if (crowGeos[i]) return crowGeos[i];
  const s = new THREE.Shape();
  if (i === 0) { s.moveTo(0, 0.1); s.lineTo(0.3, 0.12); s.lineTo(0.3, -0.1); s.lineTo(0.15, -0.16); s.lineTo(0, -0.12); }
  else { s.moveTo(0, 0.12); s.lineTo(0.2, 0.1); s.lineTo(0.42, 0.02); s.lineTo(0.36, -0.02); s.lineTo(0.4, -0.06); s.lineTo(0.3, -0.07); s.lineTo(0.33, -0.12); s.lineTo(0.18, -0.12); s.lineTo(0.2, -0.16); s.lineTo(0, -0.1); }
  const g = new THREE.ShapeGeometry(s).rotateX(PI / 2);
  g.userData.shared = true;
  return (crowGeos[i] = g);
}
class Crow extends Rig {
  constructor(o) {
    super('crow');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.55;
    this.radius = 0.35;
    this.flyH = 1.2;
    this.shadow = blobShadow(this.root, 0.3, 0.5);
    const fly = (this.fly = grp(this.body, 0, this.flyH, 0));
    fly.userData.bone = true;
    const black = mat(0x2a2733, { rough: 0.55 }), black2 = mat(0x3a3546, { rough: 0.55 }), beak = mat(0xb0a070);
    M(fly, G.ico(0.17, 1), black, 0, 0, 0, 0, 0, 0, 0.85, 0.8, 1.4);
    M(fly, G.ico(0.13, 0), black2, 0, -0.06, 0.04, 0, 0, 0, 1, 0.7, 1.3);
    const head = (this.head = grp(fly, 0, 0.08, 0.22));
    head.userData.bone = true;
    M(head, G.ico(0.105, 0), black, 0, 0, 0);
    M(head, G.cone(0.045, 0.18, 4), beak, 0, -0.015, 0.14, PI / 2);
    eyes(head, 0.06, 0.03, 0.05, 0.035, 0.035, pulsing(0xff3a20, L ? 3.5 : 2.6, 3, 0.3, this.ph0));
    if (L) { M(head, G.tbox(0.01, 0.04, 0.16, 0.02, 0.14), mat(0xb02020), 0, 0.1, -0.02, 0.3); }
    const tail = grp(fly, 0, 0.0, -0.22);
    tail.userData.bone = true;
    this.tail = tail;
    M(tail, G.tbox(0.24, 0.07, 0.28, 0.02, 0.03), black, 0, 0, -0.12, -PI / 2 + 0.15);
    // legs
    M(fly, G.box(0.02, 0.12, 0.02), beak, 0.05, -0.15, -0.02, 0.6);
    M(fly, G.box(0.02, 0.12, 0.02), beak, -0.05, -0.15, -0.02, 0.6);
    this.wings = [];
    const ws = L ? 1.25 : 1;
    const wm = mat(0x35313f, { side: THREE.DoubleSide, rough: 0.55 }), wm2 = mat(0x24212c, { side: THREE.DoubleSide, rough: 0.55 });
    for (const s of [1, -1]) {
      const sh = grp(fly, s * 0.08, 0.05, 0.04);
      sh.userData.bone = true;
      M(sh, crowWing(0), wm, 0, 0, 0, 0, 0, 0, s * ws, 1, ws);
      const el = grp(sh, s * 0.29 * ws, 0, 0);
      el.userData.bone = true;
      M(el, crowWing(1), wm2, 0, 0, 0, 0, 0, 0, s * ws, 1, ws);
      this.wings.push({ sh, el, s });
    }
    bake(this, this.body);
  }
  pose(dt, st) {
    const t = this.time + this.ph0, mw = this.moveW;
    const dead = this.dead, dp = this.deathP;
    let fy = this.flyH, fz = 0, pitch = 0.1 * mw, roll = 0, flap = 1, wingBias = 0, flapSpd = 15 + 5 * mw;
    fy += 0.1 * sin(t * 1.3) + 0.06 * sin(t * 2.9);
    let fx = 0.12 * sin(t * 1.7) + 0.06 * sin(t * 3.7);
    fz += 0.1 * sin(t * 1.1 + 1);
    roll = -0.5 * (0.12 * 1.7 * cos(t * 1.7));
    let headX = 0.15 * sin(t * 2.2), headY = 0.4 * sin(t * 0.9) * (1 - mw);
    if (this.act && !dead) {
      const p = this.actP, a = this.act;
      if (a === 'attack' || a === 'attack2' || a === 'slam' || a === 'leap') {
        const up = bump(p, 0, 0.45), dive = bump(p, 0.35, 0.8);
        fy += 0.2 * up - 0.7 * dive; fz += -0.15 * up + 0.45 * dive; pitch += -0.5 * up + 0.9 * dive;
        headX += 0.5 * dive; wingBias = 0.5 * dive; flap = 1 - 0.7 * dive;
      } else if (a === 'spawn') {
        const k = easeOut(seg(p, 0, 0.9));
        fy = lerp(0.15, fy, k); flapSpd = 26; pitch -= 0.4 * (1 - k);
      } else if (a === 'roll' || a === 'spin') {
        roll += TAU * sseg(p, 0, 1);
      } else {
        // caw: rear back, wings wide
        const k = bump(p, 0, 1);
        pitch -= 0.6 * k; headX -= 0.6 * k; wingBias = 0.4 * k; fy += 0.15 * k;
      }
    }
    const hw = this.hitW;
    if (hw > 0) { fy -= 0.15 * hw; roll += 0.6 * hw; pitch -= 0.4 * hw; }
    let wa = 0;
    if (dead) {
      const fall = easeIn(seg(dp, 0, 0.7));
      fy = lerp(fy, 0.1, fall); fx *= 1 - fall; fz *= 1 - fall;
      roll = lerp(roll, 1.2, fall); pitch = lerp(pitch, 0.3, fall);
      flap = 1 - min(1, dp * 2); wingBias = lerp(wingBias, -0.1, fall);
      flapSpd = 30;
    }
    wa = flap * sin(t * flapSpd);
    this.fly.position.set(fx, fy + 0.04 * wa * flap, fz);
    this.fly.rotation.set(pitch, 0, roll);
    this.head.rotation.set(headX, headY, 0);
    this.tail.rotation.x = 0.15 * sin(t * 2) - 0.2 * mw;
    for (const w of this.wings) {
      w.sh.rotation.z = w.s * (0.15 + wingBias + 0.75 * wa);
      w.el.rotation.z = w.s * (0.25 * flap * sin(t * flapSpd - 0.9) + (dead ? -0.2 : 0));
    }
    const sh = 1 - (fy - 0.1) / 2.5;
    this.shadow.scale.set(0.3 * sh, 1, 0.3 * sh);
    this.shadow.position.set(fx, 0.03, fz);
  }
}

// =====================================================================================
// Bloater
// =====================================================================================
class Bloater extends Rig {
  constructor(o) {
    super('bloater');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.3;
    this.radius = 0.6;
    this.strideLen = 1.1;
    const skin = mat(tint(0x5c7a38, pick(r))), belly = mat(0xb4ad6c), wart = mat(0x3e5a26), dark = C.dark();
    const pus = pulsing(0xd6ea50, L ? 1.8 : 1.2, 2.2, 0.45, r() * 5);
    const blob = (this.blob = grp(this.body, 0, 0.55, 0));
    blob.userData.bone = true;
    M(blob, G.ico(0.56, 1), skin, 0, 0, 0, 0, 0, 0, 1.05, 0.85, 1.1);
    M(blob, G.ico(0.46, 1), belly, 0, -0.14, 0.12, 0, 0, 0, 1.0, 0.62, 1.05);
    const n = L ? 11 : 7;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, e = 0.3 + r() * 0.9;
      const x = cos(a) * sin(e) * 0.56, y = cos(e) * 0.46 + 0.02, z = sin(a) * sin(e) * 0.6;
      M(blob, G.ico(0.05 + r() * 0.05 * (L ? 1.5 : 1), 0), pus, x, y, z);
    }
    for (let i = 0; i < 5; i++) { const a = r() * TAU; M(blob, G.ico(0.05, 0), wart, cos(a) * 0.45, 0.25 + r() * 0.15, sin(a) * 0.45); }
    if (L) for (let i = 0; i < 5; i++) M(blob, G.cone(0.05, 0.22, 4), mat(0xd8cfb8), (i - 2) * 0.13, 0.45 - abs(i - 2) * 0.05, -0.15, -0.4);
    // eyes on top
    for (const x of [-1, 1]) {
      M(blob, G.ico(0.11, 0), skin, x * 0.22, 0.38, 0.32);
      M(blob, G.box(0.09, 0.035, 0.04), pulsing(0xffe040, 2.6, 1.5, 0.2), x * 0.22, 0.41, 0.42);
    }
    // mouth: upper lip + hinged jaw
    M(blob, G.box(0.66, 0.07, 0.2), wart, 0, 0.02, 0.5, 0.1);
    M(blob, G.box(0.56, 0.1, 0.12), mat(0x3a0e10, { em: 0x2a0606 }), 0, -0.04, 0.5);
    const jaw = (this.jaw = grp(blob, 0, -0.04, 0.32));
    jaw.userData.bone = true;
    M(jaw, G.box(0.62, 0.08, 0.32), belly, 0, -0.05, 0.12);
    // legs
    this.legs = [];
    for (const [x, z, back] of [[0.34, 0.28, 0], [-0.34, 0.28, 0], [0.46, -0.22, 1], [-0.46, -0.22, 1]]) {
      const lg = grp(this.body, x, 0.32, z);
      lg.userData.bone = true;
      if (back) {
        M(lg, G.ico(0.17, 0), skin, 0, -0.05, -0.02, 0, 0, 0, 0.9, 1.2, 1.4);
        M(lg, G.box(0.16, 0.06, 0.3), wart, 0, -0.27, 0.12);
      } else {
        M(lg, G.cyl(0.07, 0.06, 0.3, 5), skin, 0, -0.15, 0);
        M(lg, G.box(0.14, 0.05, 0.16), wart, 0, -0.3, 0.05);
      }
      this.legs.push({ lg, back, x, z });
    }
    bake(this, this.body);
  }
  pose(dt) {
    const t = this.time + this.ph0, mw = this.moveW, ph = this.phase;
    let br = sin(t * 2.2), sx = 1 + 0.04 * br, sy = 1 - 0.03 * br, sz = sx;
    let by = 0.55, bz = 0, pitch = 0, roll = 0, jaw = 0.1 + 0.05 * sin(t * 1.3);
    const hop = abs(sin(ph));
    by += 0.12 * hop * mw; roll += 0.1 * sin(ph) * mw; pitch += 0.08 * mw;
    sy += -0.08 * (1 - hop) * mw; sx += 0.05 * (1 - hop) * mw; sz = sx;
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act, w = this.actW();
      if (a === 'special' || a === 'cast' || a === 'channel') {
        const k = bump(p, 0, 1) * w;
        sx += 0.25 * k; sy += 0.25 * k; sz += 0.25 * k; jaw += 0.3 * k;
      } else if (a === 'spawn') {
        by -= 1.0 * (1 - easeOut(seg(p, 0, 0.8)));
      } else if (a === 'shoot' || a === 'attack2') {
        const back = bump(p, 0, 0.45), fw = bump(p, 0.35, 0.8);
        pitch += -0.35 * back + 0.3 * fw; jaw += 0.7 * fw; sy += 0.1 * back; bz -= 0.1 * back - 0.1 * fw;
      } else {
        const back = bump(p, 0, 0.4), lunge = bump(p, 0.3, 0.75);
        bz += -0.1 * back + 0.45 * lunge; by += 0.2 * lunge; pitch += -0.3 * back + 0.35 * lunge; jaw += 0.9 * bump(p, 0.3, 0.8);
      }
    }
    const hw = this.hitW;
    if (hw > 0) { sx += 0.12 * hw; sy -= 0.12 * hw; sz += 0.12 * hw; bz -= 0.06 * hw; }
    if (this.dead) {
      const dp = this.deathP;
      const swell = sseg(dp, 0, 0.45), burst = easeOut3(seg(dp, 0.45, 0.6));
      const s = 1 + 0.4 * swell;
      sx = lerp(s, 1.5, burst); sz = sx; sy = lerp(s, 0.22, burst);
      by = lerp(0.55, 0.12, burst); jaw = lerp(0.2 + 0.5 * swell, 1.0, burst);
      pitch = 0; roll = 0; bz = 0;
    }
    this.blob.position.set(0, by, bz);
    this.blob.scale.set(sx, sy, sz);
    this.blob.rotation.set(pitch, 0, roll);
    this.jaw.rotation.x = jaw;
    for (let i = 0; i < 4; i++) {
      const L = this.legs[i];
      const s = sin(ph + (i % 2) * PI);
      L.lg.rotation.x = L.back ? -0.4 * hop * mw : 0.3 * s * mw;
      L.lg.position.y = this.dead ? 0.2 : 0.32 + (by - 0.55) * 0.5;
      L.lg.visible = !this.dead || this.deathP < 0.5;
    }
  }
}

// =====================================================================================
// Wisp
// =====================================================================================
class Wisp extends Rig {
  constructor(o) {
    super('wisp');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.85;
    this.radius = 0.35;
    this.hoverH = 1.3;
    this.shadow = blobShadow(this.root, 0.35, 0.35);
    this.groundGlow = groundGlow(this.root, 0x6aff7a, 1.2, 0.16);
    const orb = (this.orb = grp(this.body, 0, this.hoverH, 0));
    orb.userData.bone = true;
    this.coreMat = this.own(mat(0x0a0a0a, { em: 0xc8ffb0, ei: 2.0 }));
    this.core = M(orb, G.ico(0.17, 1), this.coreMat, 0, 0, 0);
    this.core.castShadow = false;
    this.shell = M(orb, G.ico(0.3, 1), addMat(0x7aff8a, 0.2), 0, 0, 0);
    const fl = (this.flame = grp(orb, 0, 0.18, -0.02));
    fl.userData.bone = true;
    M(fl, G.cone(0.16, 0.5, 6), addMat(0x8aff7a, 0.5), 0, 0.2, 0);
    M(fl, G.cone(0.09, 0.32, 5), addMat(0xe8ffd0, 0.7), 0, 0.12, 0);
    if (L) { M(orb, G.tor(0.42, 0.02, 3, 16), addMat(0xb8ff9a, 0.7), 0, 0, 0, PI / 2); }
    // hollow eyes
    M(orb, G.box(0.06, 0.08, 0.02), mat(0x0c1a10, { basic: true }), 0.06, 0.02, 0.17, 0, 0, 0.2);
    M(orb, G.box(0.06, 0.08, 0.02), mat(0x0c1a10, { basic: true }), -0.06, 0.02, 0.17, 0, 0, -0.2);
    this.halo = haloSprite(orb, 0x7aff7a, L ? 1.5 : 1.15, 0.4);
    // tendrils: chains of three segments
    this.tendrils = [];
    const tm = [addMat(0x7aff8a, 0.45), addMat(0x5ad86a, 0.35), addMat(0x3aa04a, 0.28)];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      let parent = grp(orb, cos(a) * 0.1, -0.12, sin(a) * 0.1 - 0.05);
      parent.userData.bone = true;
      const chain = [parent];
      for (let j = 0; j < 3; j++) {
        const len = 0.24 - j * 0.04;
        M(parent, G.cone(0.06 - j * 0.015, len, 4), tm[j], 0, -len / 2, 0, PI);
        if (j < 2) { const c = grp(parent, 0, -len, 0); c.userData.bone = true; chain.push(c); parent = c; }
      }
      this.tendrils.push({ chain, a });
    }
    this.root.traverse((o2) => { if (o2.isMesh) o2.castShadow = false; });
    bake(this, this.body);
  }
  pose(dt) {
    const t = this.time + this.ph0, mw = this.moveW;
    let y = this.hoverH + 0.12 * sin(t * 2.1), s = 1, ei = 2.0, lean = 0.25 * mw, vis = true;
    const fk = 0.85 + 0.1 * sin(t * 17) + 0.08 * sin(t * 29 + 1.3);
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act;
      if (a === 'special' || a === 'roll' || a === 'leap') {
        // blink flicker: collapse to a point, flicker, reappear
        const k = bump(p, 0.1, 0.9);
        s *= 1 - 0.95 * smooth(k * 1.6);
        vis = !(p > 0.3 && p < 0.7 && Math.floor(t * 30) % 2 === 0);
        ei += 3 * k;
      } else if (a === 'spawn') {
        s *= easeOut3(p); y -= 0.6 * (1 - p);
      } else {
        const k = bump(p, 0, 1);
        s *= 1 + 0.35 * k; ei += 4 * k; lean -= 0.3 * k;
      }
    }
    const hw = this.hitW;
    if (hw > 0) { s *= 1 - 0.2 * hw; ei += 3 * hw; }
    if (this.dead) {
      const dp = this.deathP;
      s *= dp < 0.2 ? 1 + dp * 2 : max(0.001, 1.4 * (1 - easeOut(seg(dp, 0.2, 0.8))));
      ei += 5 * (1 - dp);
      y -= 0.4 * dp;
    }
    this.orb.position.y = y;
    this.orb.scale.setScalar(s);
    this.orb.rotation.x = lean;
    this.orb.visible = vis && s > 0.01;
    this.coreMat.emissiveIntensity = ei * fk;
    this.core.scale.setScalar(0.9 + 0.12 * fk);
    this.flame.scale.set(1 + 0.15 * sin(t * 13), 0.8 + 0.35 * (0.5 + 0.5 * sin(t * 9 + 1)) + 0.1 * sin(t * 23), 1);
    this.flame.rotation.z = 0.15 * sin(t * 5);
    this.flame.rotation.x = -0.3 * mw - 0.1;
    for (const td of this.tendrils) {
      for (let j = 0; j < td.chain.length; j++) {
        const c = td.chain[j];
        c.rotation.x = (j === 0 ? -0.3 - 0.6 * mw : -0.25 * mw) + 0.35 * sin(t * 2.6 - j * 0.9 + td.a);
        c.rotation.z = 0.35 * sin(t * 2.1 - j * 0.8 + td.a * 2);
      }
    }
    const sh = this.dead ? 1 - this.deathP : 1;
    this.shadow.scale.set(0.35 * sh, 1, 0.35 * sh);
    const gg = max(0.01, 1.2 * s * sh * (0.9 + 0.1 * fk));
    this.groundGlow.scale.set(gg, 1, gg);
  }
}

// =====================================================================================
// Lurker
// =====================================================================================
class Lurker extends Rig {
  constructor(o) {
    super('lurker');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.1;
    this.radius = 0.5;
    this.strideLen = 2.0;
    const top = mat(tint(0x4c3442, pick(r)), { rough: 0.45 }), belly = mat(0x9a8676, { rough: 0.5 }), ring = mat(0x6a4a52, { rough: 0.45 });
    this.N = 7;
    this.segs = [];
    for (let i = 0; i < this.N; i++) {
      const rad = i === 0 ? 0.3 : 0.32 * (1 - (i / this.N) * 0.72);
      const g = grp(this.body);
      g.userData.anim = true;
      M(g, G.ico(rad, 1), i % 2 ? ring : top, 0, 0, 0, 0, 0, 0, 1, 0.82, 1.2);
      M(g, G.ico(rad * 0.85, 0), belly, 0, -rad * 0.3, 0, 0, 0, 0, 1, 0.6, 1.1);
      if (L && i > 0 && i < this.N - 1) M(g, G.cone(0.05, 0.22, 4), mat(0xd8cfb8), 0, rad * 0.8, 0, -0.5);
      this.segs.push({ g, rad });
    }
    // head: mouth ring of teeth facing +Z (segment 0)
    const hg = this.segs[0].g;
    M(hg, G.cyl(0.24, 0.3, 0.2, 9), top, 0, 0, 0.22, PI / 2);
    M(hg, G.circle(0.2, 9), mat(0x2a0608, { em: L ? 0x8a1010 : 0x4a0808, ei: 1.5 }), 0, 0, 0.325, PI / 2);
    const teeth = (this.teeth = grp(hg, 0, 0, 0.3));
    teeth.userData.anim = true;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const tg = grp(teeth, cos(a) * 0.19, sin(a) * 0.19, 0.02);
      tg.rotation.z = a + PI / 2;
      M(tg, G.cone(0.035, 0.14, 3), mat(0xe8e0c8), 0, 0.05, 0, 0.6);
    }
    // burrow mound (shown when hidden)
    const mound = (this.mound = grp(this.root));
    M(mound, G.hemi(0.6, 8, 3), mat(0x3a2e24), 0, -0.05, 0, 0, 0, 0, 1, 0.35, 1);
    M(mound, G.dod(0.1), mat(0x4a4038), 0.3, 0.08, 0.15);
    M(mound, G.dod(0.08), mat(0x4a4038), -0.25, 0.06, -0.2);
    this.ripple = M(mound, G.ring(0.6, 0.7, 20), addMat(0x8a9a7a, 0.25), 0, 0.03, 0);
    mound.visible = false;
    bake(this, this.body);
  }
  setHidden(b) {
    this.hidden = !!b;
    this.body.visible = !b;
    this.mound.visible = !!b;
  }
  pose(dt) {
    const t = this.time + this.ph0, mw = this.moveW;
    const und = t * (1.6 + 2.5 * mw) + this.phase * 0.0;
    let rear = 0.55 + 0.08 * sin(t * 1.3), headZ = 0.55, strike = 0, sinkHead = 0, sinkAll = 0, mouth = 0, amp = 0.12 + 0.1 * mw;
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act;
      if (a === 'special') {
        // burrow then emerge
        const dn = easeIn(seg(p, 0, 0.42)), up = easeOut(seg(p, 0.6, 0.95));
        sinkAll = 1.2 * (dn * (1 - up)); rear += 0.4 * bump(p, 0.55, 1);
        this.mound.visible = p > 0.3 && p < 0.75;
      } else if (a === 'spawn') {
        const up = easeOut(seg(p, 0, 0.7));
        sinkAll = 1.2 * (1 - up); rear += 0.5 * bump(p, 0.2, 1); mouth = 0.5 * bump(p, 0.3, 1);
      } else {
        const back = bump(p, 0, 0.45), fw = bump(p, 0.35, 0.8);
        rear += 0.45 * back - 0.4 * fw; headZ += -0.15 * back + 0.5 * fw; mouth = 1.0 * bump(p, 0.2, 0.75);
      }
    } else if (!this.hidden) this.mound.visible = false;
    const hw = this.hitW;
    if (hw > 0) { rear -= 0.25 * hw; amp += 0.15 * hw; }
    let flat = 0;
    if (this.dead) { const dp = this.deathP; flat = easeOut(dp); amp *= 1 - flat * 0.6; rear *= 1 - flat; mouth = 0.6 * flat; }
    const N = this.N, d = 0.3;
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i < N; i++) {
      const sg = this.segs[i];
      const sdist = i * d;
      const env = 0.3 + 0.7 * min(1, sdist / 1.2);
      const x = amp * sin(und - sdist * 3.2) * env + (this.dead ? 0.15 * sin(sdist * 3) * flat : 0);
      const z = headZ - sdist * (1 - 0.15 * rear * (i < 3 ? 1 : 0));
      const rf = max(0, 1 - sdist / 0.95);
      let y = sg.rad * 0.8 + rear * rf * rf * 0.75 + 0.03 * sin(t * 2 + i);
      const sink = sinkAll * clamp01(1.4 - i * 0.12) + sinkHead * (i === 0 ? 1 : 0);
      y -= sink;
      if (flat > 0) y = lerp(y, sg.rad * 0.6, flat);
      sg.g.position.set(x, y, z);
      if (i > 0) {
        const dx = px - x, dy = py - y, dz = pz - z;
        sg.g.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
      }
      sg.g.scale.setScalar(1 + 0.05 * sin(und * 2 - i));
      px = x; py = y; pz = z;
    }
    // head orientation follows the second segment
    const h0 = this.segs[0].g, h1 = this.segs[1].g;
    const dx = h0.position.x - h1.position.x, dy = h0.position.y - h1.position.y, dz = h0.position.z - h1.position.z;
    h0.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)) + 0.25 * (1 - flat), Math.atan2(dx, dz), 0);
    this.teeth.scale.setScalar(1 + 0.45 * mouth);
    this.teeth.rotation.z = 0.3 * mouth;
    if (this.mound.visible) { const u = (t * 0.8) % 1; this.ripple.scale.setScalar(0.8 + u * 1.2); this.ripple.material.opacity = 0.25; }
  }
}

// =====================================================================================
// Cocoon
// =====================================================================================
class Cocoon extends Rig {
  constructor(o) {
    super('cocoon');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.65;
    this.radius = 0.5;
    const silk = mat(0xd9d2c2), silk2 = mat(0xbdb4a2);
    this.glowMat = this.own(mat(0xb8b0a0, { em: 0xffc890, ei: 0.12 }));
    const prof = [[0.0, 0], [0.3, 0.05], [0.42, 0.3], [0.45, 0.6], [0.42, 0.75]];
    const top = [[0.42, 0], [0.38, 0.25], [0.3, 0.5], [0.18, 0.7], [0.06, 0.85], [0, 0.9]];
    const core = (this.core = grp(this.body, 0, 0, 0));
    core.userData.bone = true;
    M(core, G.lathe('cocoonBase', prof, 9), this.glowMat, 0, 0, 0);
    this.petals = [];
    for (let i = 0; i < 3; i++) {
      const pg = grp(core, 0, 0.75, 0);
      pg.userData.anim = true;
      pg.rotation.y = (i / 3) * TAU;
      const hinge = grp(pg, 0, 0, 0.36);
      hinge.userData.anim = true;
      M(hinge, cachedPetal(), this.glowMat, 0, 0, -0.36);
      this.petals.push(hinge);
    }
    // silk wraps and strands
    M(core, G.tor(0.43, 0.025, 3, 12), silk2, 0, 0.45, 0, PI / 2 + 0.25, 0, 0.1);
    M(core, G.tor(0.4, 0.022, 3, 12), silk2, 0, 0.95, 0, PI / 2 - 0.2, 0, -0.15);
    M(core, G.tor(0.3, 0.02, 3, 12), silk2, 0, 1.3, 0, PI / 2 + 0.15, 0.3, 0.1);
    strut(this.body, silk, 0.35, 0.3, 0.1, 0.75, 0.0, 0.3, 0.02);
    strut(this.body, silk, -0.3, 0.4, -0.2, -0.7, 0.0, -0.45, 0.02);
    strut(this.body, silk, 0.1, 0.35, -0.38, 0.2, 0.0, -0.8, 0.02);
    M(this.body, G.circle(0.8, 10), mat(0x6a6458, { opacity: 0.35 }), 0, 0.02, 0);
    // inner glow seam
    this.seam = M(core, G.box(0.05, 0.7, 0.02), pulsing(0xffd090, L ? 3 : 2.2, 2.2, 0.4, this.ph0), 0.0, 0.9, 0.4, -0.12);
    if (L) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; M(core, G.cone(0.05, 0.25, 4), mat(0x6a5a4a), cos(a) * 0.43, 0.6, sin(a) * 0.43, 0, -a, -PI / 2); }
    bake(this, this.body);
  }
  pose(dt) {
    const t = this.time + this.ph0;
    const hb = sin(t * 2.4), hb2 = max(0, sin(t * 2.4 * 2 - 0.6));
    let s = 1 + 0.03 * hb + 0.02 * hb2, open = 0.03 * hb2, ei = 0.1 + 0.12 * hb2, sy = 1, sway = 0.03 * sin(t * 0.8);
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act;
      if (a === 'spawn') { sy = easeOut3(p); s = 0.6 + 0.4 * p; }
      else {
        const k = bump(p, 0, 1);
        s += 0.12 * k; ei += 0.4 * k; open += 0.6 * bump(p, 0.35, 0.9);
        sway += 0.05 * sin(t * 30) * k;
      }
    }
    const hw = this.hitW;
    if (hw > 0) { sway += 0.12 * hw; s += 0.04 * hw; }
    if (this.dead) {
      const dp = this.deathP;
      open = lerp(open, 1.3, easeOut(seg(dp, 0, 0.5)));
      sy = lerp(1, 0.55, easeIn(seg(dp, 0.3, 1)));
      ei = lerp(1.5, 0.0, dp);
    }
    this.core.scale.set(s, s * sy, s);
    this.core.rotation.z = sway;
    for (const p of this.petals) p.rotation.x = open;
    this.glowMat.emissiveIntensity = ei;
  }
}
let petalGeo = null;
function cachedPetal() {
  if (!petalGeo) {
    const pts = [[0.42, 0], [0.38, 0.25], [0.3, 0.5], [0.18, 0.7], [0.06, 0.85], [0.0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y));
    petalGeo = new THREE.LatheGeometry(pts, 3, -PI / 3, (2 * PI) / 3);
    petalGeo.userData.shared = true;
    // pull vertices so that the hinge (rotation about local X at y=0) opens the petal outward (+Z)
  }
  return petalGeo;
}

// =====================================================================================
// Ash moth
// =====================================================================================
let mothWingGeo = null;
function mothWing() {
  if (mothWingGeo) return mothWingGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.1, 0.12, 0.24, 0.12, 0.27, 0.06);
  s.bezierCurveTo(0.26, -0.02, 0.18, -0.05, 0.1, -0.03);
  s.bezierCurveTo(0.16, -0.1, 0.12, -0.2, 0.05, -0.17);
  s.lineTo(0, -0.04);
  mothWingGeo = new THREE.ShapeGeometry(s, 3).rotateX(PI / 2);
  mothWingGeo.userData.shared = true;
  return mothWingGeo;
}
class Moth extends Rig {
  constructor(o) {
    super('moth');
    const r = rng(o.seed), L = o.leader;
    this.ph0 = r() * 10;
    this.height = 1.5;
    this.radius = 0.3;
    this.flyH = 1.3;
    this.shadow = blobShadow(this.root, 0.22, 0.4);
    const fly = (this.fly = grp(this.body, 0, this.flyH, 0));
    fly.userData.bone = true;
    const fur = mat(0xd8d0bc, { em: 0x1a1812 }), wingM = mat(L ? 0xe0d4b4 : 0xcfc6b0, { em: 0x2a2418, side: THREE.DoubleSide });
    M(fly, G.ico(0.06, 0), fur, 0, 0, 0.03, 0, 0, 0, 1, 1, 1.4);
    M(fly, G.ico(0.05, 0), fur, 0, -0.01, -0.08, 0, 0, 0, 0.9, 0.8, 1.6);
    M(fly, G.ico(0.04, 0), fur, 0, 0.01, 0.1);
    eyes(fly, 0.03, 0.02, 0.135, 0.025, 0.025, pulsing(L ? 0xffa0ff : 0xd8c0ff, 2.5, 3, 0.3));
    strut(fly, mat(0x8a8070), 0.02, 0.03, 0.12, 0.08, 0.1, 0.22, 0.012);
    strut(fly, mat(0x8a8070), -0.02, 0.03, 0.12, -0.08, 0.1, 0.22, 0.012);
    this.wings = [];
    const sc = L ? 1.25 : 1;
    for (const s of [1, -1]) {
      const g = grp(fly, s * 0.03, 0.02, 0.03);
      g.userData.bone = true;
      M(g, mothWing(), wingM, 0, 0, 0, 0, 0, 0, s * sc, 1, sc);
      M(g, G.circle(0.03, 6), glow(L ? 0xc070ff : 0x9a7a5a, L ? 1.5 : 0.6), s * 0.16 * sc, 0.004, 0.03 * sc);
      this.wings.push({ g, s });
    }
    bake(this, this.body);
  }
  pose(dt) {
    const t = this.time + this.ph0, mw = this.moveW;
    let y = this.flyH + 0.15 * sin(t * 2.3) + 0.08 * sin(t * 5.1), x = 0.15 * sin(t * 1.9) + 0.08 * sin(t * 4.3), z = 0.12 * sin(t * 1.6 + 2);
    let pitch = -0.2 + 0.2 * mw, roll = 0.25 * sin(t * 2.7), flap = 1, spd = 26;
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act;
      if (a === 'spawn') { const k = easeOut(p); y = lerp(0.6, y, k); this.fly.scale.setScalar(max(0.01, k)); }
      else { const dive = bump(p, 0.2, 0.8); y -= 0.6 * dive; z += 0.35 * dive; pitch += 0.6 * dive; spd = 34; }
    } else this.fly.scale.setScalar(1);
    const hw = this.hitW;
    if (hw > 0) { roll += 1.0 * hw; y += 0.1 * hw; }
    if (this.dead) {
      const dp = this.deathP, f = easeIn(seg(dp, 0, 0.8));
      y = lerp(y, 0.05, f); roll = lerp(roll, 0.2, f) + 4 * f * (1 - f); pitch = lerp(pitch, 0, f); flap = 1 - min(1, dp * 1.5);
      x *= 1 - f; z *= 1 - f;
    }
    this.fly.position.set(x, y, z);
    this.fly.rotation.set(pitch, 0.3 * sin(t * 0.7), roll);
    const wa = sin(t * spd);
    for (const w of this.wings) w.g.rotation.z = w.s * (this.dead ? -0.05 : 0.15 + 0.95 * wa * flap);
    this.shadow.position.set(x, 0.03, z);
  }
}

// =====================================================================================
const BUILDERS = {
  husk: makeHusk, strawman: makeStrawman, harvester: makeHarvester, hag: makeHag, imp: makeImp, golem: makeGolem, knight: makeKnight,
  crow: (o) => new Crow(o), bloater: (o) => new Bloater(o), wisp: (o) => new Wisp(o), lurker: (o) => new Lurker(o),
  cocoon: (o) => new Cocoon(o), moth: (o) => new Moth(o), matriarch: (o) => createMatriarch(o),
};

export function createMonster(kind, opts = {}) {
  const o = { seed: (opts.seed | 0) || 1, leader: !!opts.leader };
  const b = BUILDERS[kind] || BUILDERS.husk;
  const ch = b(o);
  ch.kind = kind;
  ch.leader = o.leader;
  return ch;
}
