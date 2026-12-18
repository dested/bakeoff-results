// Seating bowl structure, ceiling + rigging, LED ad boards, jumbotron, courtside props, rafter banners.
import * as THREE from 'three';
import { BOWL, bowlPath, lowerTreadH, upperTreadH, type PathPt } from './layout';
import { GeoBuilder, rng } from './util';
import type { Seat } from './crowd';

// ---------------------------------------------------------------------------------------------
// Structure (risers, walls, ceiling, rigging, jumbotron body): baked vertex colours, unlit.
// ---------------------------------------------------------------------------------------------
function bakeFalloff(g: THREE.BufferGeometry, minK = 0.3) {
  const P = g.getAttribute('position');
  const Cc = g.getAttribute('color');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const d = Math.hypot(x * 0.8, z);
    let k = 1 - Math.min(1, Math.max(0, (d - 12) / 30)) * (1 - minK);
    k *= 1 - Math.min(1, Math.max(0, (y - 6) / 26)) * 0.55;
    Cc.setXYZ(i, Cc.getX(i) * k, Cc.getY(i) * k, Cc.getZ(i) * k);
  }
}

function pathSegs(p: PathPt[], clipZ: number | null, f: (a: PathPt, b: PathPt, i: number) => void) {
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    if (clipZ !== null && (a.z > clipZ || b.z > clipZ)) continue;
    f(a, b, i);
  }
}

/** Adds a scrolling LED band along a bowl path (inward facing) to the LED builder. */
function ledAlongPath(led: GeoBuilder, d: number, y0: number, y1: number, clipZ: number | null, row0: number) {
  const p = bowlPath(d, 1.0, 16);
  const h = y1 - y0;
  const scale = 1 / (16 * h);
  let seg = 0;
  let lastN = '';
  pathSegs(p, clipZ, (a, b) => {
    const key = a.nx.toFixed(2) + a.nz.toFixed(2);
    if (Math.abs(a.nx) > 0.999 || Math.abs(a.nz) > 0.999) { if (key !== lastN) seg++; lastN = key; }
    const row = (row0 + seg) & 1;
    const v0 = 1 - (row + 1) / 4 + 0.004, v1 = 1 - row / 4 - 0.004;
    led.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z], [-a.nx, 0, -a.nz],
      [a.s * scale, v0, b.s * scale, v1]);
  });
}

function ledQuad(led: GeoBuilder, a: [number, number, number], b: [number, number, number], h: number, n: [number, number, number], row: number, u0 = 0) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const v0 = 1 - (row + 1) / 4 + 0.004, v1 = 1 - row / 4 - 0.004;
  led.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], n, [u0, v0, u0 + len / (16 * h), v1]);
}

export interface BowlBuild {
  structure: THREE.BufferGeometry;   // basic, vertex colours
  fixtures: THREE.BufferGeometry;    // emissive light panels
  led: THREE.BufferGeometry;         // LED ad boards (scrolling texture)
  props: THREE.BufferGeometry;       // lit props near the court (chairs, table, photographers)
  screens: THREE.BufferGeometry;     // jumbotron faces
  banners: THREE.BufferGeometry;
  photographerCams: THREE.Vector3[];
}

export function buildBowl(seats: Seat[]): BowlBuild {
  const S = new GeoBuilder();
  const led = new GeoBuilder();
  const R = rng(31337);
  const clip = BOWL.nearClipZ;

  // ---- lower bowl
  const seatCol = '#2a3350', riserCol = '#141824', wallCol = '#0f1220';
  S.color(wallCol);
  pathSegs(bowlPath(0), null, (a, b) => {
    S.quad([a.x, 0, a.z], [b.x, 0, b.z], [b.x, BOWL.lowerH0, b.z], [a.x, BOWL.lowerH0, a.z], [-a.nx, 0, -a.nz]);
  });
  for (let k = 0; k < BOWL.lowerRows; k++) {
    const d0 = k * BOWL.lowerDepth, d1 = d0 + BOWL.lowerDepth;
    const p0 = bowlPath(d0), p1 = bowlPath(d1);
    const h = lowerTreadH(k);
    const shade = 0.85 + R() * 0.3;
    for (let i = 0; i < p0.length - 1; i++) {
      const a0 = p0[i], b0 = p0[i + 1], a1 = p1[i], b1 = p1[i + 1];
      if (Math.max(a0.z, b0.z, a1.z, b1.z) > clip) continue;
      S.color(seatCol, shade);
      S.quad([a0.x, h, a0.z], [b0.x, h, b0.z], [b1.x, h, b1.z], [a1.x, h, a1.z], [0, 1, 0]);
      // seat backs: a darker strip at the back of each tread
      S.color(riserCol);
      S.quad([a1.x, h, a1.z], [b1.x, h, b1.z], [b1.x, h + BOWL.lowerRise, b1.z], [a1.x, h + BOWL.lowerRise, a1.z], [-a1.nx, 0, -a1.nz]);
    }
  }
  const hLowTop = lowerTreadH(BOWL.lowerRows);
  // cross aisle + upper front wall (fascia carrying the ribbon board)
  {
    const p0 = bowlPath(BOWL.lowerRows * BOWL.lowerDepth), p1 = bowlPath(BOWL.upperD0);
    S.color('#1a1e2a');
    for (let i = 0; i < p0.length - 1; i++) {
      const a0 = p0[i], b0 = p0[i + 1], a1 = p1[i], b1 = p1[i + 1];
      S.quad([a0.x, hLowTop, a0.z], [b0.x, hLowTop, b0.z], [b1.x, hLowTop, b1.z], [a1.x, hLowTop, a1.z], [0, 1, 0]);
      S.color('#0c0e16');
      S.quad([a1.x, hLowTop, a1.z], [b1.x, hLowTop, b1.z], [b1.x, BOWL.upperH0, b1.z], [a1.x, BOWL.upperH0, a1.z], [-a1.nx, 0, -a1.nz]);
      S.color('#1a1e2a');
    }
  }
  // camera-side: the cut lower bowl is closed by a low wall, behind it a deck (broadcast cameras live here)
  const deckY = 4.4;
  {
    const xw = BOWL.AX + 18;
    const zU = BOWL.BZ + BOWL.upperD0;
    S.color('#0d1019');
    S.quad([-xw, 0, clip], [xw, 0, clip], [xw, deckY, clip], [-xw, deckY, clip], [0, 0, -1]);
    S.color('#10131c');
    S.quad([-xw, deckY, clip], [xw, deckY, clip], [xw, deckY, zU], [-xw, deckY, zU], [0, 1, 0]);
    S.color('#0b0d15');
    S.quad([-xw, deckY, zU - 0.01], [xw, deckY, zU - 0.01], [xw, hLowTop, zU - 0.01], [-xw, hLowTop, zU - 0.01], [0, 0, -1]);
  }
  // ---- upper bowl
  for (let k = 0; k < BOWL.upperRows; k++) {
    const d0 = BOWL.upperD0 + k * BOWL.upperDepth, d1 = d0 + BOWL.upperDepth;
    const p0 = bowlPath(d0), p1 = bowlPath(d1);
    const h = upperTreadH(k);
    const shade = 0.8 + R() * 0.3;
    for (let i = 0; i < p0.length - 1; i++) {
      const a0 = p0[i], b0 = p0[i + 1], a1 = p1[i], b1 = p1[i + 1];
      S.color('#262b40', shade);
      S.quad([a0.x, h, a0.z], [b0.x, h, b0.z], [b1.x, h, b1.z], [a1.x, h, a1.z], [0, 1, 0]);
      S.color('#10131c');
      S.quad([a1.x, h, a1.z], [b1.x, h, b1.z], [b1.x, h + BOWL.upperRise, b1.z], [a1.x, h + BOWL.upperRise, a1.z], [-a1.nx, 0, -a1.nz]);
    }
  }
  // back wall up to the roof + roof
  {
    const dEnd = BOWL.upperD0 + BOWL.upperRows * BOWL.upperDepth;
    const hEnd = upperTreadH(BOWL.upperRows);
    const p = bowlPath(dEnd);
    S.color('#0b0d14');
    pathSegs(p, null, (a, b) => {
      S.quad([a.x, hEnd, a.z], [b.x, hEnd, b.z], [b.x, BOWL.ceilingY, b.z], [a.x, BOWL.ceilingY, a.z], [-a.nx, 0, -a.nz]);
    });
    const ex = BOWL.AX + dEnd + 1, ez = BOWL.BZ + dEnd + 1;
    S.color('#07080d');
    S.quad([-ex, BOWL.ceilingY, -ez], [ex, BOWL.ceilingY, -ez], [ex, BOWL.ceilingY, ez], [-ex, BOWL.ceilingY, ez], [0, -1, 0]);
  }

  // ---- rigging: truss grid over the court + catwalk ring
  S.color('#2a2e38');
  const ty = 24.5;
  for (const z of [-11, -5.5, 0, 5.5, 11]) S.box(0, ty, z, 36, 0.5, 0.5);
  for (const x of [-18, -9, 0, 9, 18]) S.box(x, ty, 0, 0.5, 0.5, 22.5);
  for (const [x, z] of [[-18, -11], [18, -11], [-18, 11], [18, 11]]) S.box(x, (ty + BOWL.ceilingY) / 2, z, 0.12, BOWL.ceilingY - ty, 0.12);
  // light fixtures (housings in structure, glowing faces in fixtures)
  const fix = new GeoBuilder();
  fix.rgb(1, 1, 1);
  const fixtureAt = (x: number, y: number, z: number, tx: number, tz: number) => {
    // a can pointing at (tx, 0, tz)
    const dx = tx - x, dy = -y, dz = tz - z;
    const l = Math.hypot(dx, dy, dz);
    const nx = dx / l, ny = dy / l, nz = dz / l;
    S.color('#1c1f27');
    S.box(x, y + 0.25, z, 0.7, 0.5, 0.7);
    // emissive lens as a quad facing the target
    const ux = -nz, uz = nx; // horizontal perpendicular
    const ul = Math.hypot(ux, uz) || 1;
    const px = ux / ul * 0.3, pz = uz / ul * 0.3;
    // second perpendicular = cross(n, u)
    const vx = ny * (uz / ul) * 0.3, vy = (nz * (ux / ul) - nx * (uz / ul)) * 0.3, vz = -ny * (ux / ul) * 0.3;
    const cx = x + nx * 0.02, cy = y + ny * 0.02, cz = z + nz * 0.02;
    fix.quad([cx - px - vx, cy - vy, cz - pz - vz], [cx + px - vx, cy - vy, cz + pz - vz], [cx + px + vx, cy + vy, cz + pz + vz], [cx - px + vx, cy + vy, cz - pz + vz], [nx, ny, nz]);
  };
  for (const z of [-11, -5.5, 5.5, 11]) for (let x = -16; x <= 16; x += 4) {
    fixtureAt(x, ty - 0.3, z, x * 0.9, z * 0.6);
  }
  // crowd lights along the outer catwalk (aimed into the stands)
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = Math.cos(a) * 26, z = Math.sin(a) * 18;
    fixtureAt(x, BOWL.ceilingY - 2.5, z, Math.cos(a) * 34, Math.sin(a) * 26);
  }

  // ---- jumbotron (centre hung)
  const JY0 = 11.0, JY1 = 14.6, JH = 3.2;
  S.color('#0a0c12');
  S.box(0, (JY0 + JY1) / 2, 0, JH * 2 - 0.02, JY1 - JY0 + 0.1, JH * 2 - 0.02);
  S.color('#1c2030');
  S.box(0, JY1 + 0.95, 0, JH * 2 + 0.5, 0.25, JH * 2 + 0.5);       // top cap
  S.box(0, JY0 - 0.85, 0, JH * 2 - 0.4, 0.2, JH * 2 - 0.4);        // underbelly
  S.color('#0a0c12');
  S.box(0, JY1 + 0.4, 0, JH * 2 + 0.3, 0.9, JH * 2 + 0.3);
  S.box(0, JY0 - 0.4, 0, JH * 2 - 0.5, 0.9, JH * 2 - 0.5);
  S.color('#3a3e48');
  for (const [x, z] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]]) S.box(x, (JY1 + 1.1 + ty) / 2, z, 0.05, ty - JY1 - 1.1, 0.05);
  // jumbotron LED rings
  const ringQuads = (half: number, y0: number, h: number, row: number) => {
    ledQuad(led, [-half, y0, half + 0.01], [half, y0, half + 0.01], h, [0, 0, 1], row);
    ledQuad(led, [half, y0, -half - 0.01], [-half, y0, -half - 0.01], h, [0, 0, -1], row);
    ledQuad(led, [half + 0.01, y0, half], [half + 0.01, y0, -half], h, [1, 0, 0], row ^ 1);
    ledQuad(led, [-half - 0.01, y0, -half], [-half - 0.01, y0, half], h, [-1, 0, 0], row ^ 1);
  };
  ringQuads(JH + 0.15, JY1 + 0.05, 0.7, 0);
  ringQuads(JH - 0.25, JY0 - 0.75, 0.6, 1);
  const scr = new GeoBuilder();
  const e = JH + 0.005;
  scr.quad([-JH, JY0, e], [JH, JY0, e], [JH, JY1, e], [-JH, JY1, e], [0, 0, 1]);
  scr.quad([JH, JY0, -e], [-JH, JY0, -e], [-JH, JY1, -e], [JH, JY1, -e], [0, 0, -1]);
  scr.quad([e, JY0, JH], [e, JY0, -JH], [e, JY1, -JH], [e, JY1, JH], [1, 0, 0]);
  scr.quad([-e, JY0, -JH], [-e, JY0, JH], [-e, JY1, JH], [-e, JY1, -JH], [-1, 0, 0]);

  // ---- LED boards: lower bowl front wall, ribbon fascia, camera-side fascia, scorer's table
  ledAlongPath(led, -0.015, 1.06, 1.82, clip, 0);
  ledAlongPath(led, BOWL.upperD0 - 0.015, 10.25, 11.55, null, 1);
  ledQuad(led, [30, deckY - 1.15, clip - 0.015], [-30, deckY - 1.15, clip - 0.015], 0.9, [0, 0, -1], 0, 0.37);
  ledQuad(led, [36, hLowTop - 1.6, BOWL.BZ + BOWL.upperD0 - 0.03], [-36, hLowTop - 1.6, BOWL.BZ + BOWL.upperD0 - 0.03], 1.2, [0, 0, -1], 1, 0.2);
  ledQuad(led, [-4.4, 0.1, -9.28], [4.4, 0.1, -9.28], 0.66, [0, 0, 1], 1, 0.11);
  ledQuad(led, [4.4, 0.1, -9.28], [4.4, 0.1, -10.0], 0.66, [1, 0, 0], 0, 0.6);
  ledQuad(led, [-4.4, 0.1, -10.0], [-4.4, 0.1, -9.28], 0.66, [-1, 0, 0], 0, 0.3);

  // ---- props near the court (lit)
  const P = new GeoBuilder();
  // scorer's table
  P.color('#0c0d12'); P.box(0, 0.42, -9.65, 8.8, 0.84, 0.72);
  P.color('#e9e9ee'); P.box(0, 0.86, -9.7, 9.0, 0.05, 0.9);
  P.color('#111317');
  for (let x = -3.6; x <= 3.6; x += 1.2) { P.box(x, 1.02, -9.85, 0.45, 0.3, 0.04, -0.25); }
  // courtside risers for the second row
  P.color('#16181f');
  P.box(-10.85, 0.11, -11.0, 11.5, 0.22, 0.85); P.box(10.85, 0.11, -11.0, 11.5, 0.22, 0.85);
  // chairs under courtside fans
  for (const s of seats) {
    if (s.zone !== 0 && s.zone !== 3) continue;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    P.color(s.zone === 3 ? '#202020' : '#7a0f18');
    P.box(s.x, s.y + 0.42, s.z, 0.5, 0.08, 0.46, 0, s.yaw);
    P.box(s.x - fx * 0.24, s.y + 0.72, s.z - fz * 0.24, 0.5, 0.55, 0.07, 0, s.yaw);
    P.color('#202227');
    P.box(s.x, s.y + 0.2, s.z, 0.42, 0.4, 0.04, 0, s.yaw);
  }
  // photographers along both baselines
  const cams: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-5.2, -4.1, -3.0, -1.9, 1.9, 3.0, 4.1, 5.2]) {
      if (R() < 0.15) continue;
      const x = side * (15.05 + R() * 0.35);
      const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;  // facing the court
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const shirt = ['#15161a', '#20232c', '#2b2b2b', '#3a3f4a'][Math.floor(R() * 4)];
      const skin = ['#e8b98f', '#9a6440', '#5c3823', '#c68642', '#f1c9a5'][Math.floor(R() * 5)];
      const lean = 0.15;
      P.color('#1b1c22'); P.box(x + fx * 0.15, 0.12, z + fz * 0.15, 0.42, 0.24, 0.55, 0, yaw);       // folded legs
      P.color(shirt); P.box(x - fx * 0.05, 0.55, z - fz * 0.05, 0.42, 0.6, 0.26, lean, yaw);           // torso
      P.color(skin); P.box(x + fx * 0.04, 0.98, z + fz * 0.04, 0.2, 0.24, 0.21, 0, yaw);              // head
      P.color('#101010'); P.box(x + fx * 0.04, 1.08, z + fz * 0.03, 0.22, 0.08, 0.23, 0, yaw);        // cap
      P.color('#0b0b0d'); P.box(x + fx * 0.22, 0.98, z + fz * 0.22, 0.16, 0.13, 0.12, 0, yaw);        // camera body
      P.color('#1a1a1a'); P.box(x + fx * 0.42, 0.97, z + fz * 0.42, 0.1, 0.1, 0.3, 0, yaw);           // lens
      P.color('#d8d8d8'); P.box(x + fx * 0.25, 1.08, z + fz * 0.25, 0.06, 0.06, 0.05, 0, yaw);        // flash head
      P.color(shirt); P.box(x + fx * 0.25, 0.85, z + fz * 0.25 + 0.15, 0.08, 0.08, 0.35, 0, yaw);    // arm
      cams.push(new THREE.Vector3(x + fx * 0.25, 1.1, z + fz * 0.25));
    }
  }

  // ---- rafter banners at both ends
  const BN = new GeoBuilder();
  BN.rgb(1, 1, 1);
  let bi = 0;
  for (const side of [-1, 1]) {
    for (const z of [-6.6, -2.2, 2.2, 6.6]) {
      const x = side * 33.5, y0 = 19.6, y1 = 24.2, w = 1.15;
      const cell = bi % 8; bi++;
      const u0 = cell / 8, u1 = (cell + 1) / 8;
      // faces the court
      if (side > 0) BN.quad([x, y0, z + w], [x, y0, z - w], [x, y1, z - w], [x, y1, z + w], [-1, 0, 0], [u0, 0, u1, 1]);
      else BN.quad([x, y0, z - w], [x, y0, z + w], [x, y1, z + w], [x, y1, z - w], [1, 0, 0], [u0, 0, u1, 1]);
    }
  }

  const structure = S.build();
  bakeFalloff(structure);
  return {
    structure,
    fixtures: fix.build(),
    led: led.build(),
    props: P.build(),
    screens: scr.build(),
    banners: BN.build(),
    photographerCams: cams,
  };
}
