// Static architecture: tiered stands (treads, risers, stairways with step lights), concourse + fascia, tunnel mouths,
// the hall's walls/ceiling with neon bands and the dark pit floor. One merged mesh, lit analytically (see stdlight.js).
import * as THREE from 'three';
import { TIERS, ROOM, AISLE_PITCH, rowInfo } from './layout.js';
import { createStandMaterial } from './stdlight.js';
import { GeoBuilder } from './geo.js';

/** Tunnel mouths cut into the lower bowl. axis 'z' = in a side stand, 'x' = in an end stand. c = centre along the stand. */
export const PORTALS = [
  { axis: 'z', sgn: -1, c: -9.5 }, { axis: 'z', sgn: -1, c: 9.5 },
  { axis: 'x', sgn: -1, c: 0 }, { axis: 'x', sgn: 1, c: 0 },
];
export const PORTAL_W = 3.6, PORTAL_ROWS = 6;

const TREAD = [0.1, 0.105, 0.19], TREAD2 = [0.085, 0.09, 0.165], RISER = [0.055, 0.06, 0.12], STAIR = [0.24, 0.24, 0.3];
const CYAN = [0.0, 0.7, 0.9], MAGENTA = [0.95, 0.12, 0.6];

export function createShell({ group }) {
  const b = new GeoBuilder();
  const { X: RX, Z: RZ, H: RH } = ROOM;


  // ---- stands -------------------------------------------------------------------------------------------------------------
  for (const t of TIERS) {
    for (let r = 0; r < t.rows; r++) {
      const { h, zf, xf, XE, ZE } = rowInfo(t, r);
      const D = t.depth;
      const tc = r % 2 ? TREAD : TREAD2;
      const y0 = r === 0 ? (t.name === 'lower' ? -0.02 : h - t.rise) : h - t.rise;
      for (const sgn of [-1, 1]) {
        // side stand (z)
        b.quad([-XE, h, sgn * zf], [XE, h, sgn * zf], [XE, h, sgn * (zf + D)], [-XE, h, sgn * (zf + D)], [0, 1, 0], tc);
        b.quad([-XE, y0, sgn * zf], [XE, y0, sgn * zf], [XE, h, sgn * zf], [-XE, h, sgn * zf], [0, 0, -sgn], RISER);
        // end stand (x)
        b.quad([sgn * xf, h, -ZE], [sgn * xf, h, ZE], [sgn * (xf + D), h, ZE], [sgn * (xf + D), h, -ZE], [0, 1, 0], tc);
        b.quad([sgn * xf, y0, -ZE], [sgn * xf, y0, ZE], [sgn * xf, h, ZE], [sgn * xf, h, -ZE], [-sgn, 0, 0], RISER);
      }
      // stairways with lit step edges
      const nA = Math.floor(XE / AISLE_PITCH + 0.5);
      for (let k = -nA - 1; k <= nA; k++) {
        const a = k * AISLE_PITCH + AISLE_PITCH / 2;
        const em = (k & 1) ? CYAN : MAGENTA;
        if (Math.abs(a) < XE - 0.6) {
          for (const sgn of [-1, 1]) {
            b.quad([a - 0.5, h + 0.004, sgn * zf], [a + 0.5, h + 0.004, sgn * zf], [a + 0.5, h + 0.004, sgn * (zf + D)], [a - 0.5, h + 0.004, sgn * (zf + D)], [0, 1, 0], STAIR);
            b.quad([a - 0.5, h - 0.07, sgn * (zf - 0.004)], [a + 0.5, h - 0.07, sgn * (zf - 0.004)], [a + 0.5, h, sgn * (zf - 0.004)], [a - 0.5, h, sgn * (zf - 0.004)], [0, 0, -sgn], [0, 0, 0], em);
          }
        }
        if (Math.abs(a) < ZE - 0.6) {
          for (const sgn of [-1, 1]) {
            b.quad([sgn * xf, h + 0.004, a - 0.5], [sgn * xf, h + 0.004, a + 0.5], [sgn * (xf + D), h + 0.004, a + 0.5], [sgn * (xf + D), h + 0.004, a - 0.5], [0, 1, 0], STAIR);
            b.quad([sgn * (xf - 0.004), h - 0.07, a - 0.5], [sgn * (xf - 0.004), h - 0.07, a + 0.5], [sgn * (xf - 0.004), h, a + 0.5], [sgn * (xf - 0.004), h, a - 0.5], [-sgn, 0, 0], [0, 0, 0], em);
          }
        }
      }
    }
  }

  // ---- concourse + fascia between the bowls --------------------------------------------------------------------------------
  const L = TIERS[0], U = TIERS[1];
  const lb = rowInfo(L, L.rows - 1), ub = rowInfo(U, 0);
  const hTop = lb.h, hU = U.h0;
  const zb = lb.zf + L.depth, xb = lb.xf + L.depth; // back edge of the lower bowl
  const FAS = [0.045, 0.05, 0.1];
  for (const sgn of [-1, 1]) {
    // concourse floors
    b.quad([-ub.XE, hTop, sgn * zb], [ub.XE, hTop, sgn * zb], [ub.XE, hTop, sgn * ub.zf], [-ub.XE, hTop, sgn * ub.zf], [0, 1, 0], [0.07, 0.075, 0.13]);
    b.quad([sgn * xb, hTop, -ub.ZE], [sgn * xb, hTop, ub.ZE], [sgn * ub.xf, hTop, ub.ZE], [sgn * ub.xf, hTop, -ub.ZE], [0, 1, 0], [0.07, 0.075, 0.13]);
    // fascia (front of the upper bowl)
    b.quad([-ub.XE, hTop, sgn * ub.zf], [ub.XE, hTop, sgn * ub.zf], [ub.XE, hU - U.rise, sgn * ub.zf], [-ub.XE, hU - U.rise, sgn * ub.zf], [0, 0, -sgn], FAS);
    b.quad([sgn * ub.xf, hTop, -ub.ZE], [sgn * ub.xf, hTop, ub.ZE], [sgn * ub.xf, hU - U.rise, ub.ZE], [sgn * ub.xf, hU - U.rise, -ub.ZE], [-sgn, 0, 0], FAS);
    // neon rails: along the lower bowl back edge and the fascia foot
    b.box(0, hTop + 0.55, sgn * (zb + 0.08), 2 * ub.XE, 0.04, 0.04, [0, 0, 0], sgn > 0 ? CYAN : MAGENTA);
    b.box(sgn * (xb + 0.08), hTop + 0.55, 0, 0.04, 0.04, 2 * ub.ZE, [0, 0, 0], sgn > 0 ? MAGENTA : CYAN);
    b.box(0, hTop + 0.06, sgn * (ub.zf - 0.06), 2 * ub.XE, 0.07, 0.05, [0, 0, 0], [0.9, 0.55, 0.15]);
    b.box(sgn * (ub.xf - 0.06), hTop + 0.06, 0, 0.05, 0.07, 2 * ub.ZE, [0, 0, 0], [0.9, 0.55, 0.15]);
  }

  // ---- tunnel mouths in the lower bowl -----------------------------------------------------------------------------------------
  const r5 = rowInfo(L, PORTAL_ROWS - 1);
  const ph = r5.h + 0.05;
  for (const p of PORTALS) {
    const w = PORTAL_W;
    const depth = r5.zf - L.Z0 + 0.9;
    const face = p.axis === 'z' ? L.Z0 : L.X0;
    const mid = face + depth / 2;
    const dark = [0.012, 0.014, 0.026];
    if (p.axis === 'z') {
      b.box(p.c, ph / 2, p.sgn * mid, w, ph, depth, dark, null, 1 | 2 | 4 | 8 | (p.sgn > 0 ? 16 : 32)); // open mouth: no face towards the court
      // glowing frame + floor strip
      const zf0 = p.sgn * (face - 0.03);
      b.box(p.c - w / 2, ph / 2, zf0, 0.1, ph, 0.06, [0, 0, 0], CYAN);
      b.box(p.c + w / 2, ph / 2, zf0, 0.1, ph, 0.06, [0, 0, 0], MAGENTA);
      b.box(p.c, ph - 0.04, zf0, w, 0.1, 0.06, [0, 0, 0], [0.9, 0.7, 0.3]);
      b.box(p.c, 0.05, zf0, w - 0.2, 0.05, 0.06, [0, 0, 0], [0.5, 0.5, 0.6]);
      b.box(p.c, ph * 0.5, p.sgn * (face + 1.6), w - 0.3, ph - 0.5, 0.05, [0.02, 0.02, 0.04], [0.03, 0.045, 0.09]); // dim back wall
    } else {
      b.box(p.sgn * mid, ph / 2, p.c, depth, ph, w, dark, null, 4 | 8 | 16 | 32 | (p.sgn > 0 ? 1 : 2));
      const xf0 = p.sgn * (face - 0.03);
      b.box(xf0, ph / 2, p.c - w / 2, 0.06, ph, 0.1, [0, 0, 0], CYAN);
      b.box(xf0, ph / 2, p.c + w / 2, 0.06, ph, 0.1, [0, 0, 0], MAGENTA);
      b.box(xf0, ph - 0.04, p.c, 0.06, 0.1, w, [0, 0, 0], [0.9, 0.7, 0.3]);
      b.box(xf0, 0.05, p.c, 0.06, 0.05, w - 0.2, [0, 0, 0], [0.5, 0.5, 0.6]);
      b.box(p.sgn * (face + 1.6), ph * 0.5, p.c, 0.05, ph - 0.5, w - 0.3, [0.02, 0.02, 0.04], [0.03, 0.045, 0.09]);
    }
  }

  // ---- hall walls, ceiling, neon bands ---------------------------------------------------------------------------------------
  const WALL = [0.03, 0.033, 0.06];
  const hWall = hU + U.rows * U.rise;
  for (const sgn of [-1, 1]) {
    b.quad([-RX, 0, sgn * RZ], [RX, 0, sgn * RZ], [RX, RH, sgn * RZ], [-RX, RH, sgn * RZ], [0, 0, -sgn], WALL);
    b.quad([sgn * RX, 0, -RZ], [sgn * RX, 0, RZ], [sgn * RX, RH, RZ], [sgn * RX, RH, -RZ], [-sgn, 0, 0], WALL);
    for (const [y, col] of [[hWall + 1.2, CYAN], [hWall + 2.0, MAGENTA]]) {
      b.box(0, y, sgn * (RZ - 0.05), 2 * RX, 0.12, 0.05, [0, 0, 0], col);
      b.box(sgn * (RX - 0.05), y, 0, 0.05, 0.12, 2 * RZ, [0, 0, 0], col);
    }
  }
  b.quad([-RX, RH, -RZ], [RX, RH, -RZ], [RX, RH, RZ], [-RX, RH, RZ], [0, -1, 0], [0.02, 0.022, 0.04]);

  const geo = b.build();
  const mat = createStandMaterial();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'shell';
  mesh.frustumCulled = false;
  group.add(mesh);
  // dark pit floor under everything (the court mesh sits on top). Front-face only so the planar reflection can see through it.
  const pitGeo = new THREE.PlaneGeometry(2 * RX, 2 * RZ);
  pitGeo.rotateX(-Math.PI / 2);
  const pitMat = new THREE.MeshBasicMaterial({ color: 0x090a14 });
  const pit = new THREE.Mesh(pitGeo, pitMat);
  pit.position.y = -0.02;
  group.add(pit);
  return { mesh, pit, concourse: { hTop, hU, zb, xb, ub }, dispose() { geo.dispose(); mat.dispose(); pitGeo.dispose(); pitMat.dispose(); group.remove(mesh, pit); } };
}
