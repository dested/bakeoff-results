// World props as instanced meshes built from primitives with baked vertex colours.
import * as THREE from 'three';
import { mulberry32 } from '../../../shared/util.js';
import { GeoBuilder, UNIT, TM, makeGlowTexture } from './util3.js';

const BARK = 0x3a3028, BARK2 = 0x2b2420, STONE = 0x7a7c84, STONE2 = 0x5c5e68, WOOD = 0x5a4530, WOOD2 = 0x3f3022, IRON = 0x3a3c44,
  BONE = 0xb9b3a0, FIRE = 0xff8a30, EMBER = 0xff5a18, COLD = 0x8fc0ff, TEAL = 0x45ffc8, WAY = 0x6fe6ff;

// prism: ridge along X, base 1x1, height 1
const prismGeo = (() => {
  const g = new THREE.BufferGeometry();
  const v = [
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0,   // south slope
    0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0, // north slope
    -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0,  // west gable
    0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0,     // east gable
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
})();

const BUILD = {
  deadtree(b, g, v, c) {
    const r = mulberry32(100 + v * 31);
    const lean = (r() - 0.5) * 0.25, h = 3.0 + r() * 1.4;
    b.p('taper', BARK, 0, h / 2, 0, 0.5, h, 0.5, lean, 0, lean * 0.6);
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + r(), y = h * (0.5 + r() * 0.5), len = 1.0 + r() * 1.3, tilt = 0.7 + r() * 0.5;
      const m = new THREE.Matrix4().makeRotationY(a).multiply(TM(0, y, 0, 1, 1, 1, 0, 0, -tilt)).multiply(TM(0, len / 2, 0, 0.13, len, 0.13));
      c.add(UNIT.taper, m, i % 2 ? BARK : BARK2);
      const m2 = new THREE.Matrix4().makeRotationY(a + 0.5).multiply(TM(0, y + Math.cos(tilt) * len * 0.7, 0, 1, 1, 1, 0, 0, -tilt - 0.6)).multiply(TM(Math.sin(tilt) * len * 0.5, len * 0.25, 0, 0.07, len * 0.6, 0.07));
      c.add(UNIT.taper, m2, BARK2);
    }
    b.p('cone', BARK2, 0, 0.15, 0, 1.0, 0.4, 1.0);
  },
  swamptree(b, g, v, c) {
    const r = mulberry32(200 + v * 17);
    const h = 3.8 + r() * 1.2;
    b.p('taper', 0x2a2e28, 0, h / 2, 0, 0.75, h, 0.75, (r() - 0.5) * 0.15, 0, (r() - 0.5) * 0.15);
    for (let i = 0; i < 5; i++) { const a = i * 1.256 + r(); b.add(UNIT.taper, new THREE.Matrix4().makeRotationY(a).multiply(TM(0.45, 0.3, 0, 0.22, 1.1, 0.22, 0, 0, -1.0)), 0x24282a); }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + r() * 1.2, d = 0.35 + r() * 0.5, y = h + 0.1 + r() * 0.9, s = 0.8 + r() * 0.5;
      c.p('ico1', i % 2 ? 0x1e3a34 : 0x24443a, Math.cos(a) * d, y, Math.sin(a) * d, s, s * 0.45, s, 0, a, 0);
      for (let k = 0; k < 2; k++) { const a2 = a + (r() - 0.5) * 1.2, d2 = d + 0.3 + r() * 0.3, l = 0.7 + r() * 1.1; c.p('box', 0x2f5548, Math.cos(a2) * d2, y - l / 2 - 0.1, Math.sin(a2) * d2, 0.05, l, 0.05); }
    }
  },
  deadpine(b, g, v, c) {
    const r = mulberry32(300 + v * 13);
    const h = 4.6 + r() * 1.5;
    b.p('taper', 0x2c2a2e, 0, h / 2, 0, 0.36, h, 0.36, (r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1);
    for (let i = 0; i < 4; i++) { const y = h * (0.5 + i * 0.14), s = 1.45 - i * 0.3; c.p('cone', i % 2 ? 0x2a3440 : 0x323d4a, 0, y, 0, s, 0.9, s, 0, r() * 3, 0); }
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; b.add(UNIT.taper, new THREE.Matrix4().makeRotationY(a).multiply(TM(0.35, 1 + i * 0.6, 0, 0.07, 0.8, 0.07, 0, 0, -1.3)), 0x2c2a2e); }
  },
  rock(b, g, v) {
    const r = mulberry32(400 + v * 7);
    b.p('ico', STONE2, 0, 0.3, 0, 1.1 + r() * 0.4, 0.8 + r() * 0.5, 0.9 + r() * 0.4, r(), r() * 3, r());
    if (v > 0) b.p('ico', 0x6a6c76, 0.45, 0.2, 0.3, 0.6, 0.5, 0.7, r() * 2, r() * 3, 0);
    if (v > 1) b.p('ico', 0x50525c, -0.4, 0.15, -0.25, 0.5, 0.4, 0.5, r() * 2, r() * 3, 0);
  },
  hearth(b, g) {
    const y0 = 0.55;
    b.p('cyl', 0x6b5548, 0, y0 + 0.25, 0, 3.3, 0.5, 3.3);
    b.p('cyl', 0x2a1c14, 0, y0 + 0.52, 0, 2.7, 0.06, 2.7);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; b.p('box', i % 2 ? 0x8a705c : 0x77604f, Math.cos(a) * 1.6, y0 + 0.5, Math.sin(a) * 1.6, 0.55, 0.5, 0.75, 0, -a, 0); }
    for (let i = 0; i < 5; i++) { const a = i * 1.256; b.p('cyl6', 0x2e2018, Math.cos(a) * 0.45, y0 + 0.95, Math.sin(a) * 0.45, 0.24, 1.7, 0.24, 0.55, -a, 0); }
    g.p('cyl', EMBER, 0, y0 + 0.58, 0, 2.3, 0.08, 2.3, 0, 0, 0, 1.5);
    g.p('ico', FIRE, 0, y0 + 0.9, 0, 0.9, 0.6, 0.9, 0, 0, 0, 1.5);
    // four iron posts with chains round the fire
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.785; b.p('box', IRON, Math.cos(a) * 2.25, 0.7, Math.sin(a) * 2.25, 0.14, 1.4, 0.14); }
  },
  torch(b, g) {
    b.p('cyl6', WOOD2, 0, 1.1, 0, 0.12, 2.2, 0.12);
    b.p('cyl6', IRON, 0, 2.25, 0, 0.32, 0.22, 0.32);
    g.p('ico', FIRE, 0, 2.5, 0, 0.3, 0.42, 0.3, 0, 0, 0, 2.6);
  },
  lantern(b, g) {
    b.p('cyl6', WOOD2, 0, 1.4, 0, 0.13, 2.8, 0.13);
    b.p('box', WOOD2, 0.3, 2.7, 0, 0.75, 0.09, 0.09);
    b.p('box', IRON, 0.6, 2.42, 0, 0.26, 0.06, 0.26); b.p('box', IRON, 0.6, 2.08, 0, 0.26, 0.05, 0.26);
    g.p('box', 0xffb060, 0.6, 2.25, 0, 0.2, 0.3, 0.2, 0, 0, 0, 2.4);
  },
  campfire(b, g) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; b.p('ico', i % 2 ? STONE : STONE2, Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62, 0.34, 0.26, 0.34, a, a, 0); }
    for (let i = 0; i < 4; i++) { const a = i * 1.57; b.p('cyl6', 0x2e2018, Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2, 0.13, 0.9, 0.13, 0.9, -a, 0); }
    g.p('cyl', EMBER, 0, 0.08, 0, 0.9, 0.06, 0.9, 0, 0, 0, 1.6);
    g.p('ico', FIRE, 0, 0.35, 0, 0.4, 0.4, 0.4, 0, 0, 0, 2.4);
  },
  wagon(b, g) {
    b.p('box', WOOD, 0, 0.75, 0, 2.3, 0.14, 1.3, 0, 0, 0.16);
    b.p('box', WOOD2, 0, 1.05, 0.62, 2.3, 0.5, 0.08, 0, 0, 0.16); b.p('box', WOOD2, 0, 1.05, -0.62, 2.3, 0.5, 0.08, 0, 0, 0.16);
    b.p('cyl', WOOD2, 0.7, 0.55, 0.75, 1.1, 0.1, 1.1, Math.PI / 2, 0, 0); b.p('cyl', WOOD2, 0.7, 0.55, -0.75, 1.1, 0.1, 1.1, Math.PI / 2, 0, 0);
    b.p('cyl', WOOD2, -1.0, 0.2, 0.9, 1.1, 0.1, 1.1, 0.3, 0, 0.2);
    b.p('box', WOOD, 1.7, 0.75, 0, 1.3, 0.08, 0.08, 0, 0, -0.3);
    g.p('ico', EMBER, 0.1, 0.95, 0, 0.9, 0.3, 0.7, 0, 0, 0.16, 1.6);
  },
  stall(b, g, v) {
    const cloth = v ? 0x5a3a6a : 0x8a3a24, cloth2 = v ? 0x7a5a8a : 0xb0603a;
    for (const [x, z] of [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]]) b.p('box', WOOD2, x, 1.2, z, 0.12, 2.4 + (z < 0 ? 0.5 : 0), 0.12);
    b.p('box', WOOD, 0, 0.95, 0.7, 2.8, 0.12, 0.7); b.p('box', WOOD2, 0, 0.5, 0.95, 2.7, 0.9, 0.1);
    for (let i = 0; i < 5; i++) b.p('box', i % 2 ? cloth : cloth2, -1.2 + i * 0.6, 2.62, 0, 0.6, 0.06, 2.3, 0.26, 0, 0);
    b.p('box', 0x8f8a7a, -0.7, 1.12, 0.7, 0.4, 0.22, 0.3); b.p('cyl', 0x6a3020, 0.4, 1.16, 0.7, 0.22, 0.3, 0.22); b.p('cyl', 0x2a5a66, 0.85, 1.13, 0.75, 0.16, 0.24, 0.16);
    g.p('box', 0xffb060, 1.3, 2.2, 0.9, 0.16, 0.22, 0.16, 0, 0, 0, 2.0);
  },
  anvil(b) {
    b.p('cyl', WOOD2, 0, 0.3, 0, 0.7, 0.6, 0.7); b.p('box', IRON, 0, 0.72, 0, 0.36, 0.26, 0.3); b.p('box', 0x4a4c56, 0, 0.94, 0, 0.9, 0.2, 0.36); b.p('cone', 0x4a4c56, 0.6, 0.94, 0, 0.3, 0.36, 0.2, 0, 0, -Math.PI / 2);
  },
  well(b) {
    b.p('cyl', STONE, 0, 0.45, 0, 1.7, 0.9, 1.7); b.p('cyl', 0x0a0a10, 0, 0.91, 0, 1.3, 0.02, 1.3);
    b.p('box', WOOD2, -0.8, 1.4, 0, 0.14, 2.0, 0.14); b.p('box', WOOD2, 0.8, 1.4, 0, 0.14, 2.0, 0.14); b.p('box', WOOD, 0, 2.3, 0, 1.9, 0.12, 0.2);
    b.add(prismGeo, TM(0, 2.4, 0, 2.2, 0.6, 1.4), WOOD2);
  },
  crate(b) { b.p('box', WOOD, 0, 0.4, 0, 0.8, 0.8, 0.8); b.p('box', WOOD2, 0, 0.4, 0, 0.84, 0.1, 0.84); b.p('box', WOOD2, 0, 0.78, 0, 0.84, 0.06, 0.84); },
  barrel(b) { b.p('cyl', WOOD, 0, 0.5, 0, 0.72, 1.0, 0.72); b.p('cyl', IRON, 0, 0.25, 0, 0.76, 0.07, 0.76); b.p('cyl', IRON, 0, 0.75, 0, 0.76, 0.07, 0.76); },
  banner(b, g) {
    b.p('cyl6', WOOD2, 0, 2.0, 0, 0.1, 4.0, 0.1); b.p('box', WOOD2, 0, 3.85, 0.3, 0.08, 0.08, 0.9);
    b.p('box', 0x9a3a18, 0, 2.9, 0.42, 0.04, 1.8, 0.62); b.p('box', 0x7a2a12, 0, 1.95, 0.42, 0.04, 0.3, 0.4);
    g.p('sph', 0xffb040, 0.03, 3.05, 0.42, 0.06, 0.34, 0.34, 0, 0, 0, 1.6);
  },
  gatearch(b, g, v) {
    const c1 = v ? 0x7f8592 : 0x7d7264, c2 = v ? 0x646a78 : 0x655c50;
    for (const sx of [-1, 1]) {
      b.p('box', c1, sx * 4.15, 2.3, 0, 1.3, 4.6, 2.3); b.p('box', c2, sx * 4.15, 4.75, 0, 1.6, 0.35, 2.6);
      b.p('cyl6', IRON, sx * 4.15, 5.05, 0, 0.6, 0.3, 0.6);
      g.p('ico', v ? COLD : FIRE, sx * 4.15, 5.4, 0, 0.5, 0.6, 0.5, 0, 0, 0, 2.4);
    }
    b.p('box', c2, 0, 4.6, 0, 7.2, 0.9, 1.5);
    for (let i = -3; i <= 3; i++) b.p('box', i % 2 ? c1 : c2, i * 1.0, 5.25, 0, 0.6, 0.5, 1.5);
    if (!v) { g.p('sph', 0xff9a40, 0, 4.6, 0.78, 0.9, 0.9, 0.06, 0, 0, 0, 1.4); for (let i = -3; i <= 3; i++) b.p('box', IRON, i * 0.95, 3.9, 0, 0.1, 0.6, 0.1); }
  },
  pillar(b) {
    b.p('box', STONE2, 0, 0.2, 0, 1.0, 0.4, 1.0); b.p('cyl', STONE, 0, 2.3, 0, 0.66, 3.9, 0.66); b.p('box', STONE2, 0, 4.4, 0, 1.0, 0.36, 1.0);
  },
  brokenpillar(b) {
    b.p('box', STONE2, 0, 0.2, 0, 1.0, 0.4, 1.0); b.p('cyl', STONE, 0, 1.0, 0, 0.66, 1.4, 0.66); b.p('cyl', STONE, 0.05, 1.75, 0, 0.66, 0.3, 0.66, 0.3, 0, 0.2);
    b.p('cyl', 0x70727c, 1.0, 0.33, 0.5, 0.66, 1.2, 0.66, Math.PI / 2, 0.6, 0);
  },
  statue(b, g) {
    b.p('box', STONE2, 0, 0.4, 0, 1.2, 0.8, 1.2);
    b.p('taper', STONE, 0, 1.7, 0, 0.9, 1.9, 0.9); b.p('sph', STONE, 0, 2.85, 0, 0.5, 0.56, 0.5); b.p('cone', STONE2, 0, 3.0, -0.05, 0.66, 0.6, 0.66);
    b.p('box', 0x8a8c94, 0, 1.6, 0.45, 0.12, 2.2, 0.06); b.p('box', 0x8a8c94, 0, 2.3, 0.45, 0.6, 0.1, 0.08);
    g.p('sph', COLD, 0, 2.86, 0.22, 0.2, 0.05, 0.05, 0, 0, 0, 1.2);
  },
  grave(b, g, v) {
    b.p('sph', 0x4e4c48, 0, 0, 0.5, 0.8, 0.22, 1.4);
    if (v === 0) { b.p('box', STONE, 0, 0.5, 0, 0.7, 1.0, 0.16); b.p('cyl', STONE, 0, 1.0, 0, 0.7, 0.16, 0.7, Math.PI / 2, 0, 0); }
    else if (v === 1) { b.p('box', STONE2, 0, 0.65, 0, 0.16, 1.3, 0.14); b.p('box', STONE2, 0, 0.92, 0, 0.62, 0.15, 0.14); }
    else { b.p('taper', STONE, 0, 0.7, 0, 0.5, 1.4, 0.5); b.p('cone4', STONE2, 0, 1.5, 0, 0.32, 0.3, 0.32); }
  },
  candles(b, g) {
    const r = mulberry32(5);
    for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.3, z = (r() - 0.5) * 1.3, h = 0.2 + r() * 0.45; b.p('cyl6', 0xc9c0a8, x, h / 2, z, 0.1, h, 0.1); g.p('ico', 0xa8c8ff, x, h + 0.09, z, 0.08, 0.16, 0.08, 0, 0, 0, 2.6); }
  },
  brazier(b, g, v) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(UNIT.box, new THREE.Matrix4().makeRotationY(a).multiply(TM(0.3, 0.6, 0, 0.09, 1.3, 0.09, 0, 0, 0.3)), IRON); }
    b.p('cyl', IRON, 0, 1.25, 0, 1.0, 0.3, 1.0); b.p('cyl', 0x25262c, 0, 1.4, 0, 0.84, 0.05, 0.84);
    g.p('ico', v ? COLD : FIRE, 0, 1.6, 0, 0.55, 0.5, 0.55, 0, 0, 0, 2.4);
  },
  altar(b, g) {
    b.p('box', 0x3a2428, 0, 0.2, 0, 6.5, 0.4, 3.6); b.p('box', 0x44292d, 0, 0.6, 0, 5.2, 0.4, 2.6); b.p('box', 0x2a1a1e, 0, 1.3, 0, 3.6, 1.0, 1.6);
    for (const sx of [-1, 1]) { b.p('taper', 0x2a1a1e, sx * 2.7, 2.2, 0, 0.7, 3.6, 0.7, 0, 0, -sx * 0.12); b.p('cone4', 0x1c1014, sx * 2.9, 4.4, 0, 0.44, 1.1, 0.44, 0, 0, -sx * 0.3); }
    g.p('torus', 0xff3a1a, 0, 2.9, 0, 2.2, 2.2, 1.0, 0, 0, 0, 1.8); g.p('sph', 0x000000, 0, 2.9, 0, 1.75, 1.75, 0.1);
    g.p('box', 0xff4a20, 0, 1.3, 0.81, 2.6, 0.08, 0.02, 0, 0, 0, 1.6);
  },
  waystone(b, g) {
    b.p('cyl', STONE2, 0, 0.1, 0, 2.6, 0.2, 2.6);
    b.p('taper', 0x4a5560, 0, 1.4, 0, 0.9, 2.6, 0.6); b.p('cone4', 0x3c4650, 0, 2.95, 0, 0.5, 0.6, 0.36);
    g.p('box', WAY, 0, 1.5, 0.27, 0.1, 1.3, 0.04, 0, 0, 0, 2.2); g.p('box', WAY, 0, 1.75, 0.27, 0.46, 0.09, 0.04, 0, 0, 0, 2.2);
    g.p('box', WAY, 0.36, 1.5, 0, 0.04, 1.3, 0.1, 0, 0, 0, 2.2); g.p('box', WAY, 0.36, 1.25, 0, 0.04, 0.09, 0.46, 0, 0, 0, 2.2);
    g.p('torus', WAY, 0, 0.24, 0, 2.2, 2.2, 0.6, Math.PI / 2, 0, 0, 1.5);
  },
  mushroom(b, g) {
    const r = mulberry32(9);
    for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.25 + r() * 0.5; b.p('cyl6', 0x9ad8c4, x, h / 2, z, 0.09, h, 0.09); g.p('sph', TEAL, x, h + 0.04, z, 0.3 + r() * 0.2, 0.16, 0.3 + r() * 0.2, 0, 0, 0, 1.5); }
  },
  reeds(b) { const r = mulberry32(11); for (let i = 0; i < 7; i++) b.p('box', i % 2 ? 0x55603a : 0x6a6a44, (r() - 0.5) * 0.7, 0.55, (r() - 0.5) * 0.7, 0.04, 1.0 + r() * 0.5, 0.04, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); },
  deadbush(b) { const r = mulberry32(13); for (let i = 0; i < 8; i++) b.p('box', i % 2 ? BARK : 0x4a4032, (r() - 0.5) * 0.3, 0.3, (r() - 0.5) * 0.3, 0.035, 0.7 + r() * 0.4, 0.035, (r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6); },
  bones(b) {
    b.p('sph', BONE, 0.4, 0.14, 0.1, 0.3, 0.26, 0.26); b.p('box', BONE, -0.1, 0.05, 0, 0.9, 0.06, 0.07, 0, 0.3, 0);
    for (let i = 0; i < 4; i++) b.p('torus', BONE, -0.35 + i * 0.16, 0.12, 0, 0.36, 0.36, 0.36, 0, Math.PI / 2, 0);
  },
  stump(b) { b.p('cyl', BARK, 0, 0.22, 0, 0.7, 0.45, 0.7); b.p('cyl', 0x5c4a38, 0, 0.455, 0, 0.6, 0.02, 0.6); b.p('cone', BARK2, 0, 0.1, 0, 1.1, 0.25, 1.1); },
  rubble(b) { const r = mulberry32(17); for (let i = 0; i < 5; i++) b.p('box', i % 2 ? STONE : STONE2, (r() - 0.5) * 1.0, 0.12, (r() - 0.5) * 1.0, 0.3 + r() * 0.3, 0.22 + r() * 0.2, 0.3 + r() * 0.3, r(), r() * 3, r()); },
};
const VARIANTS = { deadtree: 4, swamptree: 4, deadpine: 4, rock: 3, grave: 3, stall: 2, gatearch: 2, brazier: 2 };
const NO_SHADOW = new Set(['reeds', 'deadbush', 'bones', 'rubble', 'mushroom', 'candles', 'stump']);

export function buildProps(scene, world) {
  const group = new THREE.Group(); group.name = 'props'; scene.add(group);
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  // Tree crowns fade to a sparse dither near the player so they never hide actors (trunks stay solid).
  const canopyU = { value: new THREE.Vector3(0, 0, 0) };
  const canopyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  canopyMat.onBeforeCompile = (sh) => {
    sh.uniforms.uPlayer = canopyU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCanopyW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 cwp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncwp = instanceMatrix * cwp;\n#endif\ncwp = modelMatrix * cwp; vCanopyW = cwp.xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPlayer; varying vec3 vCanopyW;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float cd = distance(vCanopyW.xz, uPlayer.xz + vec2(1.5, 1.5)); float keep = clamp((cd - 5.5) / 4.5, 0.13, 1.0); float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (dth > keep) discard; }');
  };
  const buckets = new Map();
  for (const p of world.props) {
    if (!BUILD[p.t]) continue;
    const nv = VARIANTS[p.t] || 1; const v = nv > 1 ? ((p.v | 0) % nv + nv) % nv : 0;
    const key = p.t + ':' + v;
    let bk = buckets.get(key); if (!bk) buckets.set(key, (bk = { t: p.t, v, list: [] }));
    bk.list.push(p);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (const bk of buckets.values()) {
    const b = new GeoBuilder(), g = new GeoBuilder(), c = new GeoBuilder();
    BUILD[bk.t](b, g, bk.v, c);
    const n = bk.list.length;
    const meshes = [];
    if (!b.empty) { const im = new THREE.InstancedMesh(b.build(), bodyMat, n); im.castShadow = !NO_SHADOW.has(bk.t); im.receiveShadow = true; meshes.push(im); }
    if (!g.empty) { const im = new THREE.InstancedMesh(g.build(), glowMat, n); meshes.push(im); }
    if (!c.empty) { const im = new THREE.InstancedMesh(c.build(), canopyMat, n); im.castShadow = true; im.receiveShadow = true; meshes.push(im); }
    for (let i = 0; i < n; i++) {
      const p = bk.list[i];
      e.set(0, p.r || 0, 0); q.setFromEuler(e); const s = p.s || 1;
      m4.compose(pos.set(p.x, 0, p.y), q, scl.set(s, s, s));
      for (const im of meshes) im.setMatrixAt(i, m4);
    }
    for (const im of meshes) { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.matrixAutoUpdate = false; group.add(im); }
  }

  // houses: roofs, doors and lit windows on top of the WALL tiles
  {
    const b = new GeoBuilder(), g = new GeoBuilder();
    const roofs = [0x3d3432, 0x45342a, 0x34363e, 0x4a3a2e];
    for (const p of world.props) {
      if (p.t !== 'house') continue;
      const w = p.w, h = p.h, wallTop = 2.75, r = mulberry32(900 + (p.v | 0));
      const alongX = w >= h;
      const rc = roofs[(p.v | 0) % roofs.length];
      b.add(prismGeo, TM(p.x, wallTop, p.y, alongX ? w + 0.9 : h + 0.9, 2.0 + r() * 0.5, alongX ? h + 0.9 : w + 0.9, 0, alongX ? 0 : Math.PI / 2, 0), rc);
      b.p('box', 0x2a2422, p.x, wallTop + 0.05, p.y, w + 0.3, 0.12, h + 0.3);
      b.p('box', 0x554a44, p.x + (r() - 0.5) * w * 0.5, wallTop + 1.6, p.y + (r() - 0.5) * h * 0.3, 0.7, 2.2, 0.7);
      // south (+z) face and east (+x) face are the ones the camera sees
      const zs = p.y + h / 2 + 0.03, xe = p.x + w / 2 + 0.03;
      const nwin = Math.max(1, Math.floor(w / 3.2));
      for (let i = 0; i < nwin; i++) { const x = p.x - w / 2 + (i + 0.5) * (w / nwin) + (i === 0 && nwin > 1 ? -0.3 : 0.3); if (r() < 0.8) { g.p('box', 0xffa850, x, 1.55, zs, 0.55, 0.7, 0.05, 0, 0, 0, 1.7); b.p('box', WOOD2, x, 1.55, zs + 0.02, 0.07, 0.74, 0.05); b.p('box', WOOD2, x, 1.55, zs + 0.02, 0.6, 0.07, 0.05); } }
      b.p('box', WOOD2, p.x, 0.95, zs, 0.9, 1.9, 0.08);
      const nwe = Math.max(1, Math.floor(h / 3.2));
      for (let i = 0; i < nwe; i++) { const z = p.y - h / 2 + (i + 0.5) * (h / nwe); if (r() < 0.75) { g.p('box', 0xffa850, xe, 1.55, z, 0.05, 0.7, 0.55, 0, 0, 0, 1.7); b.p('box', WOOD2, xe + 0.02, 1.55, z, 0.05, 0.74, 0.07); } }
    }
    if (!b.empty) { const m = new THREE.Mesh(b.build(), bodyMat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
    if (!g.empty) { const m = new THREE.Mesh(g.build(), glowMat); m.matrixAutoUpdate = false; group.add(m); }
  }

  // one Points cloud of soft halos for every static light source
  const tex = makeGlowTexture(64);
  const L = world.lights, n = L.length;
  const gp = new Float32Array(n * 3), gc = new Float32Array(n * 3), gs = new Float32Array(n * 2);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const l = L[i];
    gp[i * 3] = l.x; gp[i * 3 + 1] = (l.h || 1) + (l.k === 'hearth' ? -1.6 : 0.1); gp[i * 3 + 2] = l.y;
    c.set(l.c); gc[i * 3] = c.r; gc[i * 3 + 1] = c.g; gc[i * 3 + 2] = c.b;
    gs[i * 2] = l.k === 'hearth' ? 9 : l.k === 'shroom' ? 2.2 : l.k === 'way' ? 4 : 3.2; gs[i * 2 + 1] = (i * 1.618) % 6.28;
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(gc, 3)); hg.setAttribute('info', new THREE.BufferAttribute(gs, 2));
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, time: { value: 0 }, scale: { value: 500 }, dim: { value: 1 } },
    vertexShader: `attribute vec2 info; uniform float time; uniform float scale; varying vec3 vC; varying float vF;
      void main(){ vC = color; float fl = 0.85 + 0.15 * sin(time * 9.0 + info.y * 7.0) * sin(time * 5.3 + info.y); vF = fl;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = info.x * fl * scale / -mv.z; }`,
    fragmentShader: `uniform sampler2D map; uniform float dim; varying vec3 vC; varying float vF; void main(){ float a = texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(vC * a * 0.5 * vF * dim, 1.0); }`,
    vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const halos = new THREE.Points(hg, haloMat); halos.frustumCulled = false; group.add(halos);

  // emitters for flame particles
  const emitters = [];
  for (const l of L) emitters.push({ x: l.x, y: (l.h || 1), z: l.y, k: l.k, i: l.i });

  return {
    group, emitters, glowMat,
    update(time, pxScale, px, pz) { haloMat.uniforms.time.value = time; haloMat.uniforms.scale.value = pxScale; if (px !== undefined) canopyU.value.set(px, 0, pz); },
  };
}
