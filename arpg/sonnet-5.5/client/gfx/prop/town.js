// Town buildings: houses, inn, smithy.
import { def, shade, mix, TAU, flame } from './kit.js';
import { T, face, timberFrame, archPts, win, door, lantern, chimney, gableRoof, hipRoof } from './townlib.js';

const TOWN = { biome: 'town', solid: true, hasGlow: true, hasLights: true };

// ------------------------------------------------------------------ house_a: gable roof along X, dormer
def('house_a', { ...TOWN, name: 'Timber house', footprint: [8, 6], height: 6.5, variants: 3 }, (c) => {
  const { L, G } = c;
  const hx = 3.5, hz = 2.5, y0 = 0.6, yw = 3.3;
  const plaster = c.pick([T.plaster, 0xcdb88e, 0xc4bca5]), shut = c.pick([0x2b6d73, 0x7a3b3b, 0x3b6b45]);
  const roofC = c.pick([T.slate, T.slateD, T.slateP]);
  L.box(7.4, y0 + 0.1, 5.4, T.stone, { j: 0.12 });
  L.at(0, y0, 0, () => L.box(7.0, yw - y0, 5.0, plaster));
  for (const f of ['f', 'b', 'r', 'l']) face(c, f, hx, hz, () => timberFrame(c, f === 'f' || f === 'b' ? 7.0 : 5.0, y0 + 0.1, yw, { spacing: 1.9 }));
  face(c, 'f', hx, hz, () => { door(c, 0.9, 1.2, 2.1); win(c, -2.0, 1.5, 0.9, 1.0, { shut }); win(c, 2.7, 1.5, 0.9, 1.0, { shut }); lantern(c, 2.0, 1.9, 0.38, 1); });
  face(c, 'r', hx, hz, () => win(c, 0, 1.55, 0.9, 1.0, { shut }));
  face(c, 'l', hx, hz, () => win(c, -0.6, 1.55, 0.9, 1.0, { shut }));
  face(c, 'b', hx, hz, () => { win(c, -1.6, 1.55, 0.9, 1.0, { shut }); win(c, 1.6, 1.55, 0.9, 1.0, { shut }); });
  // roof
  gableRoof(c, 8.0, 3.0, 2.9, 5.3, roofC);
  for (const s of [-1, 1]) {
    face(c, s > 0 ? 'r' : 'l', hx, hz, () => {
      L.tri([-hz, yw - 0.02, 0], [hz, yw - 0.02, 0], [0, 5.2, 0], plaster, { j: 0.05 });
      L.quad([-0.08, yw, 0.05], [0.08, yw, 0.05], [0.08, 5.1, 0.05], [-0.08, 5.1, 0.05], T.timber, { j: 0.1 });
      L.quad([-1.2, 3.9, 0.05], [1.2, 3.9, 0.05], [1.2, 4.05, 0.05], [-1.2, 4.05, 0.05], T.timber, { j: 0.1 });
      win(c, 0, 3.55, 0.45, 0.6, { shut });
    });
    L.limb([s * 4.0, 2.88, 3.0], [s * 4.0, 5.35, 0], 0.07, 0.07, 4, T.timberD, { j: 0.05 });
    L.limb([s * 4.0, 2.88, -3.0], [s * 4.0, 5.35, 0], 0.07, 0.07, 4, T.timberD, { j: 0.05 });
  }
  // dormer on the front slope
  c.at(-1.9, 0, 0, 0, () => {
    L.at(0, 3.55, 1.35, () => L.box(1.3, 1.25, 1.3, plaster, { j: 0.05 }));
    L.at(0, 4.7, 1.4, () => L.frustum(1.7, 1.8, 0, 1.8, 0.65, roofC, { j: 0.08 }));
    L.at(0, 4.75, 1.4, () => L.box(1.74, 0.07, 1.86, T.timberD, { j: 0 }));
    c.at(0, 0, 2.0, 0, () => win(c, 0, 3.85, 0.55, 0.65, { shut }));
  });
  chimney(c, 2.5, -0.7, 3.2, 6.3, 0.9);
  c.light(2.0, 2.3, hz + 0.4, 0xffa84a, 1.0, 8);
  c.light(-2.0, 1.9, hz + 0.9, 0xffb050, 0.6, 6);
});

// ------------------------------------------------------------------ house_b: jettied two storeys, hip roof
def('house_b', { ...TOWN, name: 'Jettied house', footprint: [8, 6], height: 7.6, variants: 3 }, (c) => {
  const { L, G } = c;
  const shut = c.pick([0x2b6d73, 0x7a3b3b, 0x3b6b45]);
  const roofC = c.pick([T.slateD, T.slate, T.slateT]);
  const lowC = c.pick([0xb9b3a0, T.plaster, 0xc9b48c]), upC = c.pick([0x8a6a48, 0x7a5a3a, 0x9a7650]);
  const hx1 = 3.2, hz1 = 2.5, hx2 = 3.55, hz2 = 2.8, yA = 0.6, yB = 2.9, yC = 5.1;
  L.box(6.8, yA + 0.1, 5.4, T.stone, { j: 0.12 });
  L.at(0, yA, 0, () => L.box(hx1 * 2, yB - yA, hz1 * 2, lowC));
  L.at(0, yB, 0, () => L.box(hx2 * 2, yC - yB, hz2 * 2, upC, { j: 0.1 }));
  // jetty beams
  for (let i = -3; i <= 3; i++) L.at(i * 1.0, yB - 0.18, hz1 + 0.2, () => L.box(0.22, 0.2, 0.5, T.timberD, { j: 0.05 }));
  L.at(0, yB - 0.02, 0, () => L.box(hx2 * 2 + 0.1, 0.18, hz2 * 2 + 0.1, T.timberD, { j: 0.04 }));
  for (const f of ['f', 'b', 'r', 'l']) {
    face(c, f, hx1, hz1, () => timberFrame(c, f === 'f' || f === 'b' ? hx1 * 2 : hz1 * 2, yA + 0.1, yB - 0.1, { spacing: 2.1, braceP: 0.4 }));
  }
  // upper floor: vertical planks
  for (const f of ['f', 'b', 'r', 'l']) {
    face(c, f, hx2, hz2, () => {
      const len = f === 'f' || f === 'b' ? hx2 * 2 : hz2 * 2;
      for (let i = 0; i < 6; i++) { const x = -len / 2 + (len * (i + 0.5)) / 6; L.quad([x - 0.02, yB + 0.1, 0.02], [x + 0.02, yB + 0.1, 0.02], [x + 0.02, yC, 0.02], [x - 0.02, yC, 0.02], T.timberD, { j: 0.2 }); }
    });
  }
  face(c, 'f', hx1, hz1, () => { door(c, -1.5, 1.2, 2.0); win(c, 1.0, 1.4, 0.9, 1.0, { shut }); win(c, 2.5, 1.4, 0.6, 1.0, { shut }); lantern(c, -0.35, 1.8, 0.35, 1); });
  face(c, 'f', hx2, hz2, () => { win(c, -2.0, 3.5, 0.8, 1.0, { shut }); win(c, 0, 3.5, 0.8, 1.0, { shut }); win(c, 2.0, 3.5, 0.8, 1.0, { shut }); });
  face(c, 'r', hx1, hz1, () => win(c, 0, 1.4, 0.9, 1.0, { shut }));
  face(c, 'r', hx2, hz2, () => { win(c, -1.2, 3.5, 0.8, 1.0, { shut }); win(c, 1.2, 3.5, 0.8, 1.0, { shut }); });
  face(c, 'l', hx2, hz2, () => win(c, 0, 3.5, 0.8, 1.0, { shut }));
  face(c, 'b', hx2, hz2, () => { win(c, -1.4, 3.5, 0.8, 1.0, { shut }); win(c, 1.4, 3.5, 0.8, 1.0, { shut }); });
  // corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { L.at(sx * hx2, yB, sz * hz2, () => L.box(0.3, yC - yB, 0.3, T.timberD, { j: 0.05 })); L.at(sx * hx1, yA, sz * hz1, () => L.box(0.3, yB - yA, 0.3, T.timberD, { j: 0.05 })); }
  // hip roof
  hipRoof(c, 8.0, 6.0, yC - 0.05, 2.5, roofC, { rows: 4, ridge: 2.4 });
  // small gablet over the door
  L.at(-1.5, 2.7, 3.15, 0, () => { });
  chimney(c, -2.6, -1.2, 3.8, 7.0, 0.85);
  c.light(-0.35, 2.15, hz1 + 0.35, 0xffa84a, 1.0, 8);
  c.light(1.0, 1.9, hz1 + 0.9, 0xffb050, 0.6, 6);
});

// ------------------------------------------------------------------ house_c: front-gable cottage with side wing
def('house_c', { ...TOWN, name: 'Gabled cottage', footprint: [8, 6], height: 6.5, variants: 3 }, (c) => {
  const { L, G } = c;
  const shut = c.pick([0x2b6d73, 0x7a3b3b, 0x3b6b45]), roofC = c.pick([T.slateP, T.slate, T.slateT]);
  const plaster = c.pick([T.plasterD, 0xd2c4a0, 0xb8b09a]);
  const bx = -1.2, hxb = 2.5, hzb = 2.5, y0 = 0.6, yw = 3.0;
  c.at(bx, 0, 0, 0, () => {
    L.box(5.4, y0 + 0.1, 5.4, T.stone, { j: 0.12 });
    L.at(0, y0, 0, () => L.box(hxb * 2, yw - y0, hzb * 2, plaster));
    for (const f of ['f', 'b', 'r', 'l']) face(c, f, hxb, hzb, () => timberFrame(c, 5.0, y0 + 0.1, yw, { spacing: 1.7 }));
    face(c, 'f', hxb, hzb, () => { door(c, -0.8, 1.15, 2.05); win(c, 1.45, 1.5, 0.8, 1.0, { shut }); lantern(c, 0.1, 1.8, 0.36, 1); });
    face(c, 'l', hxb, hzb, () => win(c, 0, 1.5, 0.9, 1.0, { shut }));
    face(c, 'b', hxb, hzb, () => win(c, 0, 1.5, 0.9, 1.0, { shut }));
    // gable roof, ridge along Z (rotate the X-ridge helper by 90 deg)
    c.at(0, 0, 0, Math.PI / 2, () => gableRoof(c, 6.0, 2.9, 2.75, 5.5, roofC));
    // front/back gable ends
    for (const f of ['f', 'b']) face(c, f, hxb, hzb, () => {
      L.tri([-hxb, yw - 0.02, 0], [hxb, yw - 0.02, 0], [0, 5.4, 0], plaster, { j: 0.05 });
      L.quad([-0.08, yw, 0.05], [0.08, yw, 0.05], [0.08, 5.3, 0.05], [-0.08, 5.3, 0.05], T.timber, { j: 0.1 });
      L.quad([-1.5, 3.8, 0.05], [1.5, 3.8, 0.05], [1.5, 3.95, 0.05], [-1.5, 3.95, 0.05], T.timber, { j: 0.1 });
      L.quad([-hxb, yw, 0.05], [-hxb + 0.1, yw, 0.05], [-0.1, 5.3, 0.05], [-0.18, 5.3, 0.05], T.timber, { j: 0.1 });
      L.quad([hxb, yw, 0.05], [hxb - 0.1, yw, 0.05], [0.1, 5.3, 0.05], [0.18, 5.3, 0.05], T.timber, { j: 0.1 });
      win(c, 0, 3.95, 0.6, 0.7, { shut });
    });
    for (const s of [-1, 1]) for (const z of [-3.0, 3.0]) L.limb([s * 2.95, 2.72, z], [0, 5.55, z], 0.07, 0.07, 4, T.timberD, { j: 0.05 });
    chimney(c, -1.6, -1.0, 3.0, 6.3, 0.85);
  });
  // side wing with lean-to roof (slopes down to +x)
  c.at(2.55, 0, 0.3, 0, () => {
    L.box(2.6, y0 + 0.1, 3.4, T.stone, { j: 0.12 });
    L.at(0, y0, 0, () => L.box(2.4, 2.3 - y0, 3.2, plaster));
    face(c, 'f', 1.2, 1.6, () => { timberFrame(c, 2.4, y0 + 0.1, 2.3, { spacing: 1.2 }); win(c, 0, 1.45, 0.8, 0.9, { shut }); });
    face(c, 'r', 1.2, 1.6, () => { timberFrame(c, 3.2, y0 + 0.1, 2.3, { spacing: 1.6 }); win(c, 0.0, 1.4, 0.8, 0.9, { shut }); });
    const a = [-1.45, 3.4, -1.9], b = [-1.45, 3.4, 1.9], d = [1.55, 2.55, -1.9], e = [1.55, 2.55, 1.9];
    L.slab(e, d, a, b, 0.14, shade(roofC, 1.05), { j: 0.08 });
  });
  c.light(-1.4, 1.95, 2.9, 0xffa84a, 1.0, 8);
  c.light(2.55, 1.9, 2.4, 0xffb050, 0.6, 6);
});

// ------------------------------------------------------------------ inn: big two-storey tavern with porch and hanging sign
def('inn', { ...TOWN, name: 'The Last Candle inn', footprint: [12, 9], height: 9.2, variants: 2 }, (c) => {
  const { L, G } = c;
  const shut = c.v ? 0x2b6d73 : 0x7a3b3b, roofC = c.v ? T.slateD : T.slate, plaster = c.v ? 0xc9b48c : T.plaster;
  const zc = -1.0, hx1 = 5.2, hz1 = 2.8, hx2 = 5.45, hz2 = 3.05, yA = 0.6, yB = 3.1, yC = 5.5;
  c.at(0, 0, zc, 0, () => {
    L.box(10.8, yA + 0.1, 5.8, T.stone, { j: 0.12 });
    L.at(0, yA, 0, () => L.box(hx1 * 2, yB - yA, hz1 * 2, plaster));
    L.at(0, yB, 0, () => L.box(hx2 * 2, yC - yB, hz2 * 2, 0x8a6a48, { j: 0.1 }));
    L.at(0, yB - 0.02, 0, () => L.box(hx2 * 2 + 0.1, 0.18, hz2 * 2 + 0.1, T.timberD, { j: 0.04 }));
    for (let i = -1; i <= 1; i++) L.at(i * 3.6, yB - 0.18, hz1 + 0.15, () => L.box(0.2, 0.2, 0.4, T.timberD, { j: 0.05, noBack: true }));
    for (const f of ['f', 'b', 'r', 'l']) {
      const len1 = f === 'f' || f === 'b' ? hx1 * 2 : hz1 * 2, len2 = f === 'f' || f === 'b' ? hx2 * 2 : hz2 * 2;
      face(c, f, hx1, hz1, () => timberFrame(c, len1, yA + 0.1, yB - 0.1, { spacing: 2.7, braceP: 0.25 }));
      face(c, f, hx2, hz2, () => {
        for (let i = 0; i < 4; i++) { const x = -len2 / 2 + (len2 * (i + 0.5)) / 4; L.quad([x - 0.02, yB + 0.1, 0.02], [x + 0.02, yB + 0.1, 0.02], [x + 0.02, yC, 0.02], [x - 0.02, yC, 0.02], T.timberD, { j: 0.2 }); }
      });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { L.at(sx * hx2, yB, sz * hz2, () => L.box(0.32, yC - yB, 0.32, T.timberD, { j: 0.05 })); L.at(sx * hx1, yA, sz * hz1, () => L.box(0.32, yB - yA, 0.32, T.timberD, { j: 0.05 })); }
    // windows
    face(c, 'f', hx1, hz1, () => { door(c, -1.0, 1.5, 2.3); win(c, -3.6, 1.35, 1.1, 1.2, { shut }); win(c, 1.6, 1.35, 1.1, 1.2, { shut }); win(c, 3.6, 1.35, 1.1, 1.2, { shut }); });
    face(c, 'f', hx2, hz2, () => { for (const x of [-4, -2, 0, 2, 4]) win(c, x, 3.65, 0.8, 1.1, { shut }); });
    face(c, 'r', hx1, hz1, () => { win(c, -1.2, 1.35, 1.0, 1.2, { shut }); win(c, 1.2, 1.35, 1.0, 1.2, { shut }); });
    face(c, 'r', hx2, hz2, () => { for (const x of [-1.2, 1.2]) win(c, x, 3.65, 0.8, 1.1, { shut }); });
    face(c, 'l', hx2, hz2, () => { for (const x of [-1.2, 1.2]) win(c, x, 3.65, 0.8, 1.1, { shut }); });
    face(c, 'b', hx2, hz2, () => { for (const x of [-3, 0, 3]) win(c, x, 3.65, 0.8, 1.1, { shut }); });
    // roof: ridge along X
    gableRoof(c, 11.8, 3.65, 5.12, 7.95, roofC, { rows: 4 });
    for (const s of [-1, 1]) {
      face(c, s > 0 ? 'r' : 'l', hx2, hz2, () => {
        L.tri([-hz2, yC - 0.02, 0], [hz2, yC - 0.02, 0], [0, 7.85, 0], 0x8a6a48, { j: 0.05 });
        L.quad([-0.09, yC, 0.05], [0.09, yC, 0.05], [0.09, 7.8, 0.05], [-0.09, 7.8, 0.05], T.timberD, { j: 0.1 });
        L.quad([-1.5, 6.3, 0.05], [1.5, 6.3, 0.05], [1.5, 6.45, 0.05], [-1.5, 6.45, 0.05], T.timberD, { j: 0.1 });
        win(c, 0, 5.75, 0.5, 0.6, { shut });
      });
      for (const z of [-1, 1]) L.limb([s * 5.9, 5.1, z * 3.65], [s * 5.9, 8.0, 0], 0.08, 0.08, 4, T.timberD, { j: 0.05 });
    }
    // front dormers
    for (const dx of [-3.2, 3.0]) {
      L.at(dx, 5.2, 1.35, () => L.box(1.5, 1.45, 1.6, 0x8a6a48, { j: 0.05 }));
      L.at(dx, 6.6, 1.35, () => L.frustum(1.9, 2.1, 0, 2.1, 0.8, roofC, { j: 0.08 }));
      c.at(dx, 0, 2.15, 0, () => win(c, 0, 5.5, 0.6, 0.75, { shut }));
    }
    chimney(c, -3.9, -1.0, 6.0, 9.0, 1.0);
    chimney(c, 3.9, -0.4, 6.0, 8.7, 1.0);
  });
  // porch (door at x=-1.0)
  const px = -1.0;
  L.at(px, 0, 3.4, () => L.box(3.8, 0.2, 2.4, T.stoneM, { j: 0.1 }));
  for (const s of [-1, 1]) { L.at(px + s * 1.7, 0.2, 4.45, () => L.box(0.28, 2.7, 0.28, T.timberD, { j: 0.05 })); L.limb([px + s * 1.7, 2.1, 4.45], [px + s * 1.7, 2.9, 3.2], 0.08, 0.08, 4, T.timberD, { j: 0.05 }); }
  L.slab([px - 2.2, 2.9, 4.6], [px + 2.2, 2.9, 4.6], [px + 2.2, 3.55, 1.7], [px - 2.2, 3.55, 1.7], 0.16, roofC, { j: 0.08 });
  L.at(px, 3.3, 3.1, () => L.box(4.4, 0.12, 0.2, T.timberD, { j: 0 }));
  lantern(c, px + 1.7, 1.95, 4.45 + 0.35, 1.1);
  lantern(c, px - 1.7, 1.95, 4.45 + 0.35, 1.1);
  // barrels & bench at the front
  for (const [bx, bz, s] of [[3.8, 3.7, 1]]) L.at(bx, 0.1, bz, () => L.lathe([[0.4 * s, 0], [0.5 * s, 0.4 * s], [0.4 * s, 0.85 * s], [0, 0.85 * s]], 6, T.plank, { j: 0.1 }));
  L.at(-4.0, 0.0, 3.2, 0, () => { L.box(1.9, 0.12, 0.5, T.plank, { j: 0.1 }); L.at(0, 0, 0, () => { }); });
  // hanging sign on bracket (right front corner of the upper floor)
  c.at(4.2, 0, 1.05 + 0.1, 0, () => {
    L.at(0, 4.3, 0, () => L.box(0.14, 0.14, 1.9, T.iron, { j: 0 }));
    L.at(0, 4.3, 0.7, () => { });
    L.limb([0, 3.4, 0.2], [0, 4.4, 1.2], 0.05, 0.05, 4, T.iron, { j: 0 });
    for (const dz of [0.6, 1.5]) L.limb([0.0, 4.3, dz + 0.1], [0, 3.95, dz + 0.1], 0.025, 0.025, 4, T.iron, { j: 0 });
    L.at(0, 3.2, 1.1, 0, () => {
      L.box(0.16, 0.85, 1.35, 0x4a3022, { j: 0.05 });
      L.at(0.09, 0.2, 0, () => L.box(0.04, 0.5, 0.2, 0xe8dcb8, { j: 0.05 }));
    });
    G.at(0.14, 3.95, 1.1, () => flame(G, 0, 0, 0, 0.08, 0.25));
  });
  c.light(-1.0 + 1.7, 2.3, 4.8, 0xffa84a, 1.2, 9);
  c.light(0.5, 1.8, 4.6, 0xffb050, 0.8, 8);
});

// ------------------------------------------------------------------ smithy: open forge under a lean-to roof
def('smithy', { ...TOWN, name: 'Smithy', footprint: [8, 6], height: 7.1, variants: 2 }, (c) => {
  const { L, G } = c;
  const roofC = c.v ? T.slateD : T.slate;
  L.at(0, 0, 0.1, () => L.box(7.8, 0.14, 5.8, 0x5a574e, { j: 0.12, top: 0x4d4a43 }));
  // stone back wall + left wall
  L.at(0, 0.14, -2.65, () => L.box(7.6, 3.4, 0.6, T.stone, { j: 0.1 }));
  L.at(-3.65, 0.14, 0.0, () => L.box(0.6, 3.0, 5.0, T.stoneM, { j: 0.1 }));
  for (let i = 0; i < 3; i++) { L.at(-3.65, 0.6 + i * 0.9, 0, () => L.box(0.66, 0.07, 5.02, T.stoneD, { j: 0 })); L.at(0, 0.6 + i * 1.0, -2.65, () => L.box(7.62, 0.07, 0.66, T.stoneD, { j: 0 })); }
  // timber posts at the open front, beam
  for (const px of [-3.65, 0.2, 3.65]) L.at(px, 0.14, -0.3, () => L.box(0.34, 3.35, 0.34, T.timberD, { j: 0.06 }));
  L.at(0, 3.25, -0.3, () => L.box(7.9, 0.3, 0.34, T.timber, { j: 0.08 }));
  // lean-to roof: back (high) -> front (low)
  L.slab([-4.1, 3.5, -0.2], [4.1, 3.5, -0.2], [4.1, 5.0, -3.1], [-4.1, 5.0, -3.1], 0.2, roofC, { j: 0.08 });
  
  // hearth, hood and chimney stack
  L.at(-0.6, 0.14, -1.9, () => {
    L.box(3.2, 1.0, 1.7, T.stoneM, { j: 0.1, top: 0x4a4540 });
    L.at(0, 1.0, 0, () => L.box(3.2, 0.12, 1.7, T.stoneD, { j: 0 }));
    L.at(0, 1.12, -0.5, () => L.frustum(2.8, 0.8, 1.2, 0.8, 2.2, T.stone, { j: 0.1, oz: -0.1 }));
    L.at(0, 3.3, -0.55, () => L.box(1.2, 3.4, 0.8, T.stoneM, { j: 0.1 }));
    L.at(0, 6.7, -0.55, () => L.frustum(1.5, 1.1, 1.3, 0.9, 0.25, T.stoneD, { j: 0.05 }));
  });
  // glowing coals + flame + sparks
  for (let i = 0; i < 12; i++) G.at(-1.8 + (i % 4) * 0.7 + c.rr(-0.1, 0.1), 1.2, -2.5 + Math.floor(i / 4) * 0.45, c.r() * 3, () => G.box(0.4, 0.1 + c.r() * 0.12, 0.32, i % 2 ? 0xff6a1a : 0xffa030, { grad: 0xffe080, j: 0.06 }));
  flame(G, -0.8, 1.3, -2.1, 0.3, 0.7); flame(G, -1.6, 1.3, -2.2, 0.22, 0.45); flame(G, 0.0, 1.3, -2.15, 0.2, 0.4);
  // anvil on a stump, out in the yard
  L.at(1.9, 0.14, 1.3, 0.4, () => {
    L.cyl(0.4, 0.36, 0.72, 8, 0x6a4a30, { j: 0.12 });
    L.at(0, 0.72, 0, () => { L.box(0.5, 0.2, 0.3, T.ironL, { j: 0.05 }); L.at(0, 0.2, 0, () => L.box(1.0, 0.16, 0.4, T.iron, { j: 0.05 })); L.at(0.62, 0.2, 0, () => L.frustum(0.3, 0.4, 0.05, 0.1, 0.16, T.iron, { j: 0.05 })); });
    G.at(-0.1, 1.1, 0, () => G.box(0.28, 0.03, 0.16, 0xff7a24, { j: 0 }));
  });
  // bellows, quench barrel, coal pile, grindstone, tool rack, hammers
  L.at(1.0, 0.14, -2.0, 0, () => { L.box(0.7, 0.6, 0.6, T.timberD, { j: 0.08 }); L.at(0, 0.6, 0, () => L.frustum(0.8, 0.9, 0.25, 0.2, 0.4, 0x5a3a28, { j: 0.1, oz: 0.2 })); });
  L.at(-2.7, 0.14, 1.4, () => { L.lathe([[0.45, 0], [0.55, 0.45], [0.5, 0.95], [0.42, 0.95], [0.46, 0.8], [0, 0.8]], 8, T.plank, { j: 0.1 }); L.at(0, 0.78, 0, () => L.cyl(0.43, 0.43, 0.02, 8, 0x2a4a5a, { j: 0 })); });
  L.at(-3.0, 0.14, 0.2, () => { for (let i = 0; i < 6; i++) L.at(c.rr(-0.45, 0.45), 0, c.rr(-0.4, 0.4), () => L.blob(0.2 + c.r() * 0.14, 0x1c1a1c, { detail: 0, sy: 0.7, j: 0.2 })); });
  L.at(3.0, 0.14, -0.4, 0, () => { L.box(0.14, 0.9, 0.5, T.timberD, { j: 0 }); L.at(0.1, 0.75, 0, () => { L.lathe([[0.42, -0.06], [0.42, 0.06], [0, 0.06]], 10, 0x8a8a90, { j: 0.1 }); }); L.rot(0, 0, 0); });
  L.at(-3.3, 1.7, -0.9, () => { L.box(0.1, 0.07, 2.0, T.timberD, { j: 0 }); for (let i = 0; i < 4; i++) L.at(0.05, -0.7, -0.75 + i * 0.5, () => L.box(0.05, 0.7, 0.06, i % 2 ? T.ironL : T.iron, { j: 0.1 })); });
  // sign + lantern
  lantern(c, 0.2, 2.3, -0.05, 1.1, { posts: true });
  L.at(0.2, 2.95, -0.05, () => L.box(0.04, 0.3, 0.04, T.iron, { j: 0 }));
  c.light(-0.8, 1.9, -1.2, 0xff7a22, 1.8, 11);
  c.light(0.2, 2.7, 0.3, 0xffb050, 0.7, 7);
});
