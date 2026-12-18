// Ground / loot item models: createItemModel(slot, type, tier, rarity) -> THREE.Group (<= 0.7 units, origin = centre bottom).
import * as THREE from 'three';
import { GB, acquire, release } from './geo.js';
import { LIT, GLOW } from './mats.js';
import { TIER, RAR } from './pal.js';
import { buildWeapon, quiver } from './weapons.js';
import { buildHead } from './body.js';

const T_ = (t) => TIER[Math.max(0, Math.min(4, t | 0))];
const EDGE = RAR.edge, CORE = RAR.core;
const PI = Math.PI;

// how each weapon-type is laid out: rotation applied to the weapon-local frame
const WROT = {
  sword: [0, 0, PI / 2], greatsword: [0, 0, PI / 2], axe: [0, 0, PI / 2], greataxe: [0, 0, PI / 2], mace: [0, 0, PI / 2],
  staff: [0, 0, PI / 2], wand: [0, 0, PI / 2], bow: [0, 0, PI / 2], longbow: [0, 0, PI / 2], crossbow: [0, 0, 0],
  shield: [-PI / 2 + 0.25, 0, 0], buckler: [-PI / 2 + 0.25, 0, 0], orb: [0, 0, 0], tome: [0.0, 0, 0],
};

// fit builder output into maxDim, centred on XZ, resting on y=0, after rotating by rot
function fit(fill, rot, maxDim, lift) {
  const b1 = new GB();
  b1.push(null, rot); fill(b1); b1.pop();
  const bb = b1.build().geo.boundingBox;
  const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
  const s = Math.min(1.25, maxDim / Math.max(sx, sy, sz, 0.01));
  const cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const b2 = new GB();
  b2.push([-cx * s, -bb.min.y * s + (lift || 0), -cz * s], null, s);
  b2.push(null, rot); fill(b2); b2.pop(); b2.pop();
  return b2;
}

function ground(b, r0, r1, col, k) { b.lathe([[r1, 0.012], [r0, 0.012]], 14, { c: col, g: 1, k: k || 1.2 }); }
function halo(b, r, rar) {
  if (rar >= 2) ground(b, 0.31, 0.36, EDGE[rar === 3 ? 3 : 2], 1.3);
}

// ------------------------------------------------------------------ armour pieces
function chestItem(b, type, tier, r) {
  const T = T_(tier);
  if (type === 'plate') {
    b.tbox(0.3, 0.2, 0.38, 0.24, 0.34, { p: [0, 0.2, 0], c: T.metal, c2: T.metalD });
    b.box(0.04, 0.3, 0.05, { p: [0, 0.22, 0.12], c: T.metalL, ao: 0 });
    b.box(0.34, 0.04, 0.24, { p: [0, 0.05, 0], c: T.trim, ao: 0 });
    for (const s of [1, -1]) {
      b.sph(0.12, 0.08, 0.12, { p: [s * 0.25, 0.33, 0], c: T.metal, c2: T.metalD }, 6, 3);
      if (tier >= 3) b.cone(0.035, 0.14, 4, { p: [s * 0.3, 0.42, 0], r: [0, 0, -s * 0.5], c: T.trim });
    }
    b.cyl(0.09, 0.12, 0.06, 7, { p: [0, 0.4, 0], c: T.metalL, oe: 1 });
    if (r >= 1) for (const s of [1, -1]) b.box(0.012, 0.28, 0.012, { p: [s * 0.1, 0.2, 0.125], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3 });
    if (r >= 2) b.ico(0.035, { p: [0, 0.28, 0.14], c: EDGE[2], g: 1, k: 1.7 });
  } else if (type === 'leather') {
    b.tbox(0.28, 0.18, 0.34, 0.2, 0.34, { p: [0, 0.2, 0], c: T.leather, c2: T.leatherD });
    b.box(0.07, 0.4, 0.02, { p: [0.02, 0.22, 0.105], r: [0, 0, 0.6], c: T.leatherD, ao: 0 });
    b.box(0.07, 0.4, 0.02, { p: [-0.02, 0.22, 0.105], r: [0, 0, -0.6], c: T.leatherD, ao: 0 });
    for (const s of [1, -1]) b.sph(0.1, 0.05, 0.1, { p: [s * 0.2, 0.36, 0], c: T.leather, c2: T.leatherD });
    b.cyl(0.09, 0.12, 0.06, 7, { p: [0, 0.38, 0], c: T.leatherD, oe: 1 });
    if (tier >= 2) b.box(0.3, 0.03, 0.2, { p: [0, 0.35, 0], c: T.trim, ao: 0 });
    if (r >= 1) b.box(0.012, 0.26, 0.012, { p: [0, 0.2, 0.12], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3 });
    if (r >= 2) b.ico(0.035, { p: [0, 0.3, 0.12], c: EDGE[2], g: 1, k: 1.7 });
  } else {
    b.cyl(0.13, 0.24, 0.42, 8, { p: [0, 0.21, 0], c: T.cloth, c2: T.clothD, oe: 1 });
    b.cyl(0.13, 0.13, 0.06, 8, { p: [0, 0.42, 0], c: T.clothD });
    b.cyl(0.245, 0.25, 0.05, 8, { p: [0, 0.03, 0], c: tier >= 2 ? T.trim : T.clothD, ao: 0, oe: 1 });
    b.box(0.3, 0.07, 0.2, { p: [0, 0.3, 0], c: tier >= 2 ? T.trim : T.leatherD, ao: 0.1 });
    for (const s of [1, -1]) b.cyl(0.05, 0.08, 0.26, 6, { p: [s * 0.2, 0.28, 0], r: [0, 0, s * 0.7], c: T.cloth, c2: T.clothD, oe: 1 });
    if (r >= 1) b.cyl(0.252, 0.252, 0.014, 8, { p: [0, 0.015, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3, oe: 1 });
    if (r >= 2) b.ico(0.035, { p: [0, 0.36, 0.1], c: EDGE[2], g: 1, k: 1.7 });
  }
  if (r >= 3) b.cone(0.04, 0.16, 5, { p: [0, 0.5, 0], c: EDGE[3], g: 1, k: 1.5 });
}

function handsItem(b, type, tier, r) {
  const T = T_(tier);
  for (const s of [1, -1]) {
    b.push([s * 0.12, 0, 0], [0, s * 0.25, 0]);
    if (type === 'gauntlets') {
      b.cyl(0.085, 0.07, 0.15, 6, { p: [0, 0.075, 0], c: T.metal, c2: T.metalD });
      b.box(0.12, 0.11, 0.15, { p: [0, 0.2, 0.02], c: T.metal, c2: T.metalD });
      b.box(0.13, 0.03, 0.13, { p: [0, 0.15, 0], c: T.trim, ao: 0 });
      b.box(0.05, 0.08, 0.05, { p: [s * 0.075, 0.2, 0.0], c: T.metalL });
      if (tier >= 3) for (const x of [-0.035, 0.035]) b.cone(0.016, 0.06, 4, { p: [x, 0.24, 0.1], r: [1.2, 0, 0], c: T.trim });
      if (r >= 1) b.box(0.13, 0.012, 0.13, { p: [0, 0.165, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
      if (r >= 2) b.ico(0.025, { p: [0, 0.2, 0.1], c: EDGE[2], g: 1, k: 1.7 });
    } else {
      b.cyl(0.075, 0.06, 0.14, 6, { p: [0, 0.07, 0], c: T.leather, c2: T.leatherD });
      b.box(0.1, 0.12, 0.05, { p: [0, 0.19, 0], c: T.leather, c2: T.leatherD });
      b.box(0.04, 0.09, 0.04, { p: [s * 0.065, 0.16, 0.02], r: [0, 0, -s * 0.5], c: T.leather });
      b.cyl(0.082, 0.082, 0.03, 6, { p: [0, 0.14, 0], c: tier >= 2 ? T.trim : T.leatherD, ao: 0, oe: 1 });
      if (r >= 1) b.box(0.1, 0.01, 0.1, { p: [0, 0.155, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
      if (r >= 2) b.ico(0.022, { p: [0, 0.2, 0.03], c: EDGE[2], g: 1, k: 1.7 });
    }
    b.pop();
  }
}

function feetItem(b, type, tier, r) {
  const T = T_(tier);
  for (const s of [1, -1]) {
    b.push([s * 0.1, 0, 0], [0, s * 0.12, 0]);
    if (type === 'greaves') {
      b.cyl(0.09, 0.075, 0.24, 6, { p: [0, 0.17, 0], c: T.metal, c2: T.metalD });
      b.tbox(0.15, 0.13, 0.15, 0.27, 0.1, { p: [0, 0.05, 0.06], c: T.metal, c2: T.metalD });
      b.cone(0.055, 0.12, 4, { p: [0, 0.05, 0.2], r: [PI / 2, 0, 0], c: T.metalL });
      b.sph(0.09, 0.08, 0.09, { p: [0, 0.3, 0.02], c: T.metalL, c2: T.metal });
      b.box(0.2, 0.025, 0.2, { p: [0, 0.11, 0], c: T.trim, ao: 0 });
      if (tier >= 3) b.cone(0.03, 0.1, 4, { p: [0, 0.3, 0.12], r: [PI / 2, 0, 0], c: T.trim });
      if (r >= 1) b.box(0.01, 0.22, 0.01, { p: [0.05, 0.17, 0.085], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
      if (r >= 2) b.ico(0.028, { p: [0, 0.3, 0.1], c: EDGE[2], g: 1, k: 1.7 });
    } else {
      b.cyl(0.085, 0.075, 0.26, 6, { p: [0, 0.18, 0], c: T.leather, c2: T.leatherD });
      b.tbox(0.15, 0.13, 0.14, 0.25, 0.1, { p: [0, 0.05, 0.06], c: T.leather, c2: T.leatherD });
      b.cyl(0.095, 0.095, 0.05, 6, { p: [0, 0.3, 0], c: T.leatherD, ao: 0 });
      if (tier >= 2) b.cyl(0.097, 0.097, 0.03, 6, { p: [0, 0.26, 0], c: T.trim, ao: 0, oe: 1 });
      if (r >= 1) b.box(0.2, 0.01, 0.01, { p: [0, 0.14, 0.07], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
      if (r >= 2) b.ico(0.024, { p: [0, 0.22, 0.09], c: EDGE[2], g: 1, k: 1.7 });
    }
    b.pop();
  }
}

// ------------------------------------------------------------------ jewellery & consumables
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const GEMS = [0xff3a4a, 0x3a8aff, 0x3aff8a, 0xffd23a, 0xb04aff, 0x3affe8, 0xff8a2a];

function amulet(b, type, tier, r) {
  const T = T_(tier);
  const gc = GEMS[hash(type || 'a') % GEMS.length];
  b.lathe([[0.17, 0.02], [0.13, 0.02]], 12, { c: T.trim, ao: 0 });
  b.lathe([[0.13, 0.017], [0.17, 0.017]], 12, { c: T.trim, ao: 0 });
  b.cyl(0.07, 0.08, 0.035, 8, { p: [0, 0.03, 0.2], c: T.trim, ao: 0.1 });
  b.ico(0.06, { p: [0, 0.08, 0.2], c: gc, ao: 0.3 });
  b.ico(0.022, { p: [0.02, 0.12, 0.22], c: 0xffffff, g: 1, k: 1.9 });
  if (r >= 1) ground(b, 0.22, 0.26, EDGE[r], 1.3);
}
function ringItem(b, type, tier, r) {
  const T = T_(tier);
  const gc = GEMS[hash(type || 'r') % GEMS.length];
  b.push([0, 0.12, 0], [0.4, 0, 0]);
  b.ring(0.1, 0.03, { c: T.trim, ao: 0.1 }, 4, 10);
  b.oct(0.04, 0.05, 0.04, { p: [0, 0.115, 0], c: gc, ao: 0.3 });
  b.ico(0.015, { p: [0.015, 0.145, 0.02], c: 0xffffff, g: 1, k: 1.9 });
  b.box(0.06, 0.03, 0.05, { p: [0, 0.1, 0], c: T.trim });
  b.pop();
  if (r >= 1) ground(b, 0.16, 0.2, EDGE[r], 1.3);
}
function potion(b, mp, tier, r) {
  const liq = mp ? 0x3a7aff : 0xff2a3a, core = mp ? 0xa8d0ff : 0xffa0a0;
  const s = 0.85 + tier * 0.07;
  b.push(null, null, s);
  b.sph(0.14, 0.14, 0.14, { p: [0, 0.14, 0], c: liq, c2: mp ? 0x1f4fb0 : 0xa01020, ao: 0.25 }, 8, 6);
  b.sph(0.05, 0.05, 0.05, { p: [0.04, 0.2, 0.09], c: core, g: 1, k: 1.9 });
  b.sph(0.1, 0.1, 0.1, { p: [0, 0.14, 0], c: liq, g: 1, k: 0.55 });
  b.cyl(0.045, 0.06, 0.12, 7, { p: [0, 0.31, 0], c: 0xc8d4dc, c2: 0x8a9aa8 });
  b.cyl(0.055, 0.055, 0.02, 7, { p: [0, 0.37, 0], c: 0xc8d4dc, ao: 0 });
  b.cyl(0.04, 0.035, 0.07, 6, { p: [0, 0.41, 0], c: 0x7a5a3a });
  b.cyl(0.075, 0.07, 0.025, 8, { p: [0, 0.012, 0], c: 0x8a9aa8, ao: 0 });
  if (tier >= 2) b.ring(0.06, 0.012, { p: [0, 0.35, 0], r: [PI / 2, 0, 0], c: 0xf0c050, ao: 0 }, 3, 8);
  b.pop();
  if (r >= 1) ground(b, 0.17, 0.21, mp ? 0x58b0ff : 0xff6a58, 1.3);
}
function gold(b, type, tier, r) {
  const n = [3, 6, 10, 15, 22][Math.max(0, Math.min(4, tier | 0))];
  const gcol = 0xf2c230, gcol2 = 0xb88a14;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rad = 0.06 + tier * 0.012;
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(Math.sqrt(i * 0.9));
    const a = rnd() * 6.28, d = Math.min(0.28, 0.04 + layer * 0.055) * (0.4 + rnd() * 0.8);
    const y = 0.015 + Math.max(0, (3 - layer)) * 0.018 + (i % 3) * 0.006;
    b.cyl(rad, rad, 0.026, 8, { p: [Math.cos(a) * d, y, Math.sin(a) * d], r: [rnd() * 0.5 - 0.25, 0, rnd() * 0.5 - 0.25], c: i % 2 ? gcol : 0xffd84a, c2: gcol2, ao: 0.15 });
  }
  b.ico(0.02, { p: [0.05, 0.12 + tier * 0.02, 0.0], c: 0xfff4b0, g: 1, k: 1.8 });
  if (tier >= 2) b.ico(0.016, { p: [-0.08, 0.1, 0.06], c: 0xfff4b0, g: 1, k: 1.8 });
}
function scroll(b, type, tier, r) {
  const T = T_(tier);
  b.push([0, 0.07, 0], [0, 0, PI / 2]);
  b.cyl(0.07, 0.07, 0.4, 8, { c: 0xe9dcb4, c2: 0xc9b98a, ao: 0.2 });
  b.cyl(0.05, 0.05, 0.46, 6, { c: T.wood, ao: 0.1 });
  b.cyl(0.08, 0.08, 0.025, 8, { p: [0, 0.2, 0], c: T.trim, ao: 0 });
  b.cyl(0.08, 0.08, 0.025, 8, { p: [0, -0.2, 0], c: T.trim, ao: 0 });
  b.pop();
  b.box(0.04, 0.14, 0.17, { p: [0, 0.07, 0], c: 0xb02a2a, ao: 0 });   // ribbon
  b.sph(0.045, 0.02, 0.045, { p: [0, 0.145, 0], c: 0xd04040, ao: 0 });
  b.box(0.01, 0.01, 0.08, { p: [0.0, 0.155, 0], c: 0xfff0c0, g: 1, k: 1.5 });
  if (r >= 1) ground(b, 0.24, 0.28, EDGE[r], 1.3);
}
function gem(b, type, tier, r) {
  const gc = GEMS[hash(type || 'g') % GEMS.length];
  const s = 0.8 + tier * 0.1;
  b.push([0, 0.2 * s, 0], [0.0, 0.4, 0.3], s);
  b.oct(0.12, 0.2, 0.12, { c: gc, ao: 0.35 });
  b.ico(0.035, { p: [0.04, 0.12, 0.07], c: 0xffffff, g: 1, k: 1.9 });
  b.oct(0.07, 0.11, 0.07, { c: gc, g: 1, k: 0.7 });
  b.pop();
  b.cyl(0.1, 0.12, 0.025, 6, { p: [0, 0.012, 0], c: 0x6a6a76 });
  if (r >= 1) ground(b, 0.17, 0.21, EDGE[r], 1.3);
}

function buildItem(slot, type, tier, r) {
  let b;
  const W = ['weapon', 'offhand'];
  if (W.includes(slot)) {
    const rot = WROT[type] || [0, 0, 0];
    if (type === 'quiver') {
      b = fit((bb) => quiver(bb, tier, r, 'stalker'), [0, 0, PI / 2 - 0.3], 0.62, 0.0);
    } else {
      const lift = (type === 'orb') ? 0 : 0.0;
      b = fit((bb) => buildWeapon(bb, type, tier, r), rot, 0.66, lift);
    }
    halo(b, 0.33, r);
  } else if (slot === 'head') {
    b = fit((bb) => buildHead(bb, type === 'hood' ? 'stalker' : 'emberist', { gearOnly: true, skin: 0, hair: 0 }, { type, tier, rarity: r }), [0, 0, 0], 0.5, 0);
    halo(b, 0.33, r);
  } else if (slot === 'chest') { b = fit((bb) => chestItem(bb, type, tier, r), [0, 0, 0], 0.6, 0); halo(b, 0.33, r); }
  else if (slot === 'hands') { b = fit((bb) => handsItem(bb, type, tier, r), [0, 0, 0], 0.46, 0); halo(b, 0.33, r); }
  else if (slot === 'feet') { b = fit((bb) => feetItem(bb, type, tier, r), [0, 0, 0], 0.5, 0); halo(b, 0.33, r); }
  else if (slot === 'amulet') b = fit((bb) => amulet(bb, type, tier, r), [0, 0, 0], 0.5, 0);
  else if (slot === 'ring') b = fit((bb) => ringItem(bb, type, tier, r), [0, 0, 0], 0.4, 0);
  else if (slot === 'potion_hp') b = fit((bb) => potion(bb, false, tier, r), [0, 0, 0], 0.46, 0);
  else if (slot === 'potion_mp') b = fit((bb) => potion(bb, true, tier, r), [0, 0, 0], 0.46, 0);
  else if (slot === 'gold') b = fit((bb) => gold(bb, type, tier, r), [0, 0, 0], 0.56, 0);
  else if (slot === 'scroll') b = fit((bb) => scroll(bb, type, tier, r), [0, 0, 0], 0.5, 0);
  else if (slot === 'gem') b = fit((bb) => gem(bb, type, tier, r), [0, 0, 0], 0.4, 0);
  else { b = new GB(); b.sph(0.12, 0.12, 0.12, { p: [0, 0.12, 0], c: 0xff00ff, g: 1 }, 6, 4); }
  return b.build();
}

export function createItemModel(slot, type, tier, rarity) {
  tier = Math.max(0, Math.min(4, tier | 0)); rarity = Math.max(0, Math.min(3, rarity | 0));
  const key = 'I|' + slot + '|' + type + '|' + tier + '|' + rarity;
  const e = acquire(key, () => buildItem(slot, type, tier, rarity));
  release(e);   // ground items are never 'owned': cached geometry may be purged (and lazily re-uploaded) when the cache grows
  const g = new THREE.Group();
  g.name = 'item_' + slot;
  const m = new THREE.Mesh(e.geo, e.hasGlow ? [LIT, GLOW] : LIT);
  m.castShadow = true;
  g.add(m);
  g.userData.item = { slot, type, tier, rarity };
  return g;
}
