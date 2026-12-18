// Builds the skeleton + single skinned mesh for one player, in normalised units
// (standing height = 1). The caller scales the whole rig by the player's height.
import * as THREE from 'three';
import type { PlayerDef, TeamDef } from '../../sim/types';
import { GeoBuilder, limbRings, tubeRings, sampleKeys, type Ring, type V3, AX, add, scl, nrm, sub } from './geom';
import { paintAtlas, uvH, uvJ, uvL, uvS, hairlineY } from './atlas';

export const B = {
  PELVIS: 0, SPINE: 1, CHEST: 2, NECK: 3, HEAD: 4,
  CLAV_L: 5, UARM_L: 6, FARM_L: 7, HAND_L: 8,
  CLAV_R: 9, UARM_R: 10, FARM_R: 11, HAND_R: 12,
  THIGH_L: 13, SHIN_L: 14, FOOT_L: 15,
  THIGH_R: 16, SHIN_R: 17, FOOT_R: 18,
  HAIR: 19,
} as const;
export const BONE_COUNT = 20;

export interface Dims {
  b: number; fem: number;
  ankleY: number; kneeY: number; hipY: number; pelvisY: number; spineY: number; chestY: number; neckY: number; headY: number;
  hipX: number; shoulderX: number; clavX: number; shoulderY: number; // shoulderY relative to chest bone
  UA: number; FA: number; TH: number; SH: number;
  comY: number;
  palm: V3;   // palm centre in (left) hand-bone space; mirror x for right
  headTop: number; // top of hair above head bone
  neckR: number;
}

export function makeDims(def: PlayerDef): Dims {
  const b = Math.max(0, Math.min(1, def.look.build));
  const fem = def.look.female ? 1 : 0;
  const d: Dims = {
    b, fem,
    ankleY: 0.048, kneeY: 0.285, hipY: 0.515, pelvisY: 0.53, spineY: 0.59, chestY: 0.69, neckY: 0.83, headY: 0.875,
    hipX: 0.052 + 0.012 * b + 0.004 * fem,
    shoulderX: 0.112 + 0.028 * b - 0.012 * fem,
    clavX: 0.018, shoulderY: 0.125,
    UA: 0.188, FA: 0.162, TH: 0, SH: 0,
    comY: 0.56,
    palm: [-0.013, -0.058, 0.002],
    headTop: 0.13,
    neckR: 0.03 + 0.012 * b,
  };
  d.TH = d.hipY - d.kneeY;
  d.SH = d.kneeY - d.ankleY;
  const hair = def.look.hair;
  d.headTop = hair === 'afro' ? 0.215 : hair === 'flattop' ? 0.183 : hair === 'mohawk' ? 0.2 : hair === 'buns' ? 0.15 : hair === 'curly' ? 0.15 : 0.135;
  return d;
}

const col = (hex: string) => new THREE.Color(hex);
/** weight of the neighbouring bone near a joint: 0 far away .. 0.5 at the joint .. 1 past it (x = distance-from-far-edge, width = blend band) */
const jointW = (x: number, width: number) => { const t = Math.min(1, Math.max(0, x / width)); return t * t * (3 - 2 * t); };

export interface BuiltRig {
  dims: Dims;
  bones: THREE.Bone[];
  mesh: THREE.SkinnedMesh;
  material: THREE.MeshStandardMaterial;
  texture: THREE.CanvasTexture;
  geometry: THREE.BufferGeometry;
  fire: { value: number };
  fireTime: { value: number };
}

function lumOf(hex: string) { const c = new THREE.Color(hex); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }
function contrastPick(base: string, cands: string[]): string {
  let best = cands[0], bs = -1;
  for (const c of cands) { const s = Math.abs(lumOf(c) - lumOf(base)) + (c.toLowerCase() === base.toLowerCase() ? -1 : 0); if (s > bs) { bs = s; best = c; } }
  return best;
}

// head profile keys: [y, halfWidth, halfDepth, zCentre]  (head-bone space)
function headKeys(b: number, fem: number): number[][] {
  const jw = 0.004 * b - 0.003 * fem;
  return [
    [-0.017, 0.0, 0.0, 0.034],
    [-0.0155, 0.013 + jw * 0.5, 0.011, 0.034],
    [-0.009, 0.026 + jw, 0.027, 0.027],
    [0.002, 0.036 + jw, 0.041, 0.017],
    [0.02, 0.043 + jw, 0.05, 0.009],
    [0.045, 0.047 + jw * 0.5, 0.056, 0.004],
    [0.07, 0.049, 0.058, 0.0],
    [0.09, 0.049, 0.058, -0.003],
    [0.105, 0.045, 0.054, -0.005],
    [0.117, 0.035, 0.043, -0.006],
    [0.1245, 0.02, 0.025, -0.006],
    [0.127, 0.0, 0.0, -0.006],
  ];
}
const HEAD_Y0 = -0.017, HEAD_Y1 = 0.127;

export function buildRig(def: PlayerDef, team: TeamDef): BuiltRig {
  const L = def.look;
  const D = makeDims(def);
  const { b, fem } = D;
  const gb = new GeoBuilder();

  // ---------------- skeleton ----------------
  const bones: THREE.Bone[] = [];
  for (let i = 0; i < BONE_COUNT; i++) { const bn = new THREE.Bone(); bones.push(bn); }
  const setP = (i: number, parent: number, x: number, y: number, z: number) => {
    bones[i].position.set(x, y, z);
    if (parent >= 0) bones[parent].add(bones[i]);
  };
  bones[B.PELVIS].position.set(0, D.pelvisY, 0);
  setP(B.SPINE, B.PELVIS, 0, D.spineY - D.pelvisY, -0.005);
  setP(B.CHEST, B.SPINE, 0, D.chestY - D.spineY, 0);
  setP(B.NECK, B.CHEST, 0, D.neckY - D.chestY, -0.008);
  setP(B.HEAD, B.NECK, 0, D.headY - D.neckY, 0.006);
  setP(B.HAIR, B.HEAD, 0, 0.09, -0.06);
  for (const side of [1, -1]) {
    const L_ = side > 0;
    const cl = L_ ? B.CLAV_L : B.CLAV_R, ua = L_ ? B.UARM_L : B.UARM_R, fa = L_ ? B.FARM_L : B.FARM_R, hd = L_ ? B.HAND_L : B.HAND_R;
    setP(cl, B.CHEST, side * D.clavX, D.shoulderY - 0.013, -0.004);
    setP(ua, cl, side * (D.shoulderX - D.clavX), 0.013, 0.004);
    setP(fa, ua, 0, -D.UA, 0);
    setP(hd, fa, 0, -D.FA, 0);
    const th = L_ ? B.THIGH_L : B.THIGH_R, sh = L_ ? B.SHIN_L : B.SHIN_R, ft = L_ ? B.FOOT_L : B.FOOT_R;
    setP(th, B.PELVIS, side * D.hipX, D.hipY - D.pelvisY, 0);
    setP(sh, th, 0, -D.TH, 0);
    setP(ft, sh, 0, -D.SH, 0);
  }
  bones.forEach((bn, i) => { bn.name = 'b' + i; });

  // ---------------- colours ----------------
  const cSkin = col(L.skin);
  const cHair = col(L.hairColor);
  const cShoe = col(L.shoe);
  const shoeAccentHex = contrastPick(L.shoe, [team.colors.accent, team.colors.secondary, team.colors.primary, '#ffffff', '#111111']);
  const cShoeAcc = col(shoeAccentHex);
  const cSole = col(lumOf(L.shoe) > 0.85 ? '#d9d9d9' : '#f4f4f4');
  const cLace = col(lumOf(L.shoe) > 0.7 ? shoeAccentHex : '#f4f4f4');
  const cSock = col('#f6f6f6');
  const cSockStripe = col(team.colors.secondary);
  const cSockStripe2 = col(team.colors.primary);
  const cPad = col('#1c1c1e');
  const cWhite = col('#ffffff');
  const cBand = L.headband ? col(L.headband) : cWhite;
  const cWrist = L.wristbands ? col(L.wristbands) : cWhite;
  const cSleeve = L.armSleeve ? col(L.armSleeve) : cSkin;
  const cTie = col(team.colors.accent);

  // ---------------- torso / jersey ----------------
  const waistW = 0.08 + 0.034 * b + 0.006 * fem, waistD = 0.056 + 0.03 * b, waistZ = 0.004 + 0.012 * b;
  const chestW = 0.106 + 0.034 * b - 0.01 * fem, chestD = 0.062 + 0.022 * b;
  const hipW = 0.098 + 0.026 * b + 0.01 * fem;
  const nR = D.neckR;
  const torsoKeys = [
    [0.57, waistW - 0.004, waistD - 0.004, waistZ],
    [0.61, waistW, waistD, waistZ + 0.004 * b],
    [0.655, waistW + 0.006 + 0.002 * b, waistD + 0.004 + 0.008 * b, waistZ + 0.012 * b],
    [0.70, chestW - 0.008, chestD - 0.002, 0.01 + 0.008 * b],
    [0.74, chestW, chestD + 0.004 * fem, 0.012 + 0.004 * b + 0.004 * fem],
    [0.775, chestW + 0.004, chestD - 0.004, 0.007],
    [0.802, chestW - 0.012, chestD - 0.014, 0.0],
    [0.824, nR + 0.04 + 0.01 * b, nR + 0.012, -0.006],
    [0.838, nR + 0.012, nR + 0.004, -0.008],
  ];
  {
    const rings: Ring[] = [];
    const y0 = 0.57, y1 = 0.838, N = 16;
    for (let i = 0; i <= N; i++) {
      const y = y0 + (y1 - y0) * (i / N);
      const [w, d, zc] = sampleKeys(torsoKeys, y);
      rings.push({ c: [0, y, zc], a1: AX.X, a2: AX.Z, r1: w, r2: d, n: 2.5 });
    }
    // inner neck lip + close
    rings.push({ c: [0, 0.83, -0.008], a1: AX.X, a2: AX.Z, r1: nR * 0.9, r2: nR * 0.8, n: 2 });
    rings.push({ c: [0, 0.82, -0.008], a1: AX.X, a2: AX.Z, r1: 0, r2: 0, n: 2 });
    // bottom close (inside shorts)
    rings.unshift({ c: [0, 0.565, waistZ], a1: AX.X, a2: AX.Z, r1: 0, r2: 0, n: 2 });
    gb.rings(rings, 36, {
      color: cWhite,
      theta0: -Math.PI / 2,
      uv: (u, v) => uvJ(u, (v * (rings.length - 1) - 1) / N),
      bone: (p) => {
        const y = p[1];
        const w = Math.min(1, Math.max(0, (y - 0.62) / 0.09));
        return [B.SPINE, B.CHEST, w * w * (3 - 2 * w)];
      },
    });
  }

  // ---------------- shorts ----------------
  {
    const rt = 0.068 + 0.022 * b + 0.006 * fem, rm = 0.071 + 0.022 * b, rh = 0.076 + 0.022 * b;
    const legC = D.hipX + 0.008;
    const rings: Ring[] = [];
    const R = (y: number, w: number, d: number, zc: number) => rings.push({ c: [0, y, zc], a1: AX.X, a2: AX.Z, r1: w, r2: d, n: 2.6 });
    const wz = waistZ + 0.004 * b;
    R(0.452, 0, 0, 0);
    R(0.46, D.hipX * 0.9, 0.04, 0);
    R(0.472, legC + rt * 0.72, rt * 0.92, 0.002);
    R(0.495, legC + rt + 0.007, rt + 0.01, 0.003);
    R(0.54, Math.max(legC + rt + 0.005, hipW + 0.01), Math.max(rt + 0.012, 0.078 + 0.022 * b), 0.004);
    R(0.585, Math.max(waistW + 0.018, legC + rt - 0.01), waistD + 0.016, wz);
    R(0.616, waistW + 0.016, waistD + 0.014, wz);
    R(0.626, waistW + 0.011, waistD + 0.009, wz);
    R(0.619, waistW + 0.0, waistD + 0.0, wz);
    R(0.61, 0, 0, wz);
    const ys = rings.map(r => r.c[1]);
    gb.rings(rings, 32, {
      color: cWhite, theta0: -Math.PI / 2,
      uv: (u, v) => {
        const i = Math.round(v * (rings.length - 1));
        const y = ys[i];
        return uvS(u, (Math.min(y, 0.626) - 0.452) / (0.626 - 0.452));
      },
      bone: B.PELVIS,
    });
    // leg tubes
    for (const side of [1, -1]) {
      const thigh = side > 0 ? B.THIGH_L : B.THIGH_R;
      const cx = side * legC;
      const rThigh = 0.04 + 0.01 * b;
      const lr: Ring[] = [];
      const R2 = (y: number, r: number, zc = 0.004) => lr.push({ c: [cx, y, zc], a1: AX.X, a2: AX.Z, r1: r, r2: r * 0.98, n: 2.2 });
      R2(0.535, 0.0);
      R2(0.53, rt * 0.8);
      R2(0.505, rt);
      R2(0.45, rm);
      R2(0.38, rm + 0.003);
      R2(0.312, rh);
      R2(0.302, rh - 0.003);
      R2(0.305, rh - 0.01);
      R2(0.315, rThigh + 0.004);
      R2(0.33, 0.0);
      const ys2 = lr.map(r => r.c[1]);
      gb.rings(lr, 24, {
        color: cWhite,
        theta0: side > 0 ? -Math.PI / 2 : Math.PI / 2,
        uv: (u, v) => { const i = Math.round(v * (lr.length - 1)); const y = ys2[i]; return uvL(u, (y - 0.302) / (0.535 - 0.302)); },
        bone: (p) => {
          const y = p[1];
          const t = Math.min(1, Math.max(0, (y - 0.44) / (0.53 - 0.44)));
          return [thigh, B.PELVIS, t * t * (3 - 2 * t) * 0.85];
        },
      });
    }
  }

  // ---------------- neck + head ----------------
  const hk = headKeys(b, fem);
  const headY = D.headY;
  // head profile lookup table (avoids per-vertex spline evaluation)
  const LUT_N = 192, lutW = new Float32Array(LUT_N + 1), lutD = new Float32Array(LUT_N + 1), lutZ = new Float32Array(LUT_N + 1);
  for (let i = 0; i <= LUT_N; i++) {
    const [w, d, z] = sampleKeys(hk, HEAD_Y0 + (HEAD_Y1 - HEAD_Y0) * (i / LUT_N));
    lutW[i] = w; lutD[i] = d; lutZ[i] = z;
  }
  const headOut: [number, number, number] = [0, 0, 0];
  /** [halfWidth, halfDepth, zCentre] of the head at head-local y. Returns a shared array: copy if you keep it. */
  const headAt = (y: number): [number, number, number] => {
    const f = Math.min(LUT_N, Math.max(0, (y - HEAD_Y0) / (HEAD_Y1 - HEAD_Y0) * LUT_N));
    const i = Math.min(LUT_N - 1, Math.floor(f)), t = f - i;
    headOut[0] = lutW[i] + (lutW[i + 1] - lutW[i]) * t;
    headOut[1] = lutD[i] + (lutD[i + 1] - lutD[i]) * t;
    headOut[2] = lutZ[i] + (lutZ[i + 1] - lutZ[i]) * t;
    return headOut;
  };
  {
    // neck (abs coords)
    const nz = -0.006;
    gb.rings(limbRings([0, 0.805, nz], [0, 0.905, nz + 0.004], [[0, nR + 0.004], [0.5, nR], [1, nR - 0.002]], { cap0: false, capSegs: 2 }).concat([]), 20, {
      color: cSkin, bone: (p) => [B.NECK, B.HEAD, Math.min(1, Math.max(0, (p[1] - 0.86) / 0.04))],
    });
    // head
    const rings: Ring[] = [];
    const N = 22;
    for (let i = 0; i <= N; i++) {
      const y = HEAD_Y0 + (HEAD_Y1 - HEAD_Y0) * (i / N);
      const [w, d, zc] = i === 0 || i === N ? [0, 0, headAt(y)[2]] : headAt(y);
      rings.push({ c: [0, headY + y, zc], a1: AX.X, a2: AX.Z, r1: Math.max(0, w), r2: Math.max(0, d), n: 2 });
    }
    gb.rings(rings, 36, { color: cWhite, uv: (u, v) => uvH(u, v), bone: B.HEAD, glow: 0.25 });
    // ears
    for (const sx of [1, -1]) {
      const er: Ring[] = [];
      const c: V3 = [sx * 0.0485, headY + 0.055, -0.008];
      for (let i = 0; i <= 6; i++) {
        const a = -Math.PI / 2 + (i / 6) * Math.PI;
        const s = Math.cos(a);
        er.push({ c: [c[0], c[1] + Math.sin(a) * 0.017, c[2]], a1: AX.X, a2: AX.Z, r1: 0.0075 * s, r2: 0.0115 * s });
      }
      gb.rings(er, 10, { color: cSkin, bone: B.HEAD });
    }
    // nose
    {
      const nr: Ring[] = [];
      for (let i = 0; i <= 6; i++) {
        const a = -Math.PI / 2 + (i / 6) * Math.PI;
        const s = Math.cos(a);
        const t = i / 6;
        nr.push({ c: [0, headY + 0.033 + t * 0.03, 0.054 + 0.006 * (1 - t) - 0.004 * t], a1: AX.X, a2: AX.Z, r1: (0.0105 - 0.004 * t) * s, r2: (0.011 - 0.003 * t) * s });
      }
      gb.rings(nr, 10, { color: cSkin, bone: B.HEAD });
    }
  }

  // shell around the head surface with offset function off(theta, y) (y head-local)
  const shell = (y0: number, y1: number, rows: number, cols: number, off: (th: number, y: number) => number, color: THREE.Color, glow = 0.8, boneFn?: (p: V3) => [number, number, number]) => {
    // ring stack following the head surface, then each vertex is pushed along its normal
    const tmp = new GeoBuilder();
    const rs: Ring[] = [];
    for (let i = 0; i <= rows; i++) {
      const y = y0 + (y1 - y0) * (i / rows);
      const [w, d, zc] = headAt(y);
      rs.push({ c: [0, y, zc], a1: AX.X, a2: AX.Z, r1: Math.max(1e-4, w), r2: Math.max(1e-4, d) });
    }
    tmp.rings(rs, cols, { color, bone: B.HEAD, glow });
    // displace each vertex along its (horizontal) normal by off(theta, y)
    const P = tmp.pos, Nn = tmp.nrm;
    for (let k = 0; k < tmp.vcount; k++) {
      const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
      const zc = headAt(y)[2];
      const th = Math.atan2(x, z - zc);
      const o = off(th, y);
      const nx = Nn[k * 3], ny = Nn[k * 3 + 1], nz = Nn[k * 3 + 2];
      P[k * 3] = x + nx * o; P[k * 3 + 1] = y + ny * o + headY; P[k * 3 + 2] = z + nz * o;
      if (boneFn) {
        const [b0, b1, w1] = boneFn([P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]);
        tmp.si[k * 4] = b0; tmp.si[k * 4 + 1] = b1; tmp.sw[k * 4] = 1 - w1; tmp.sw[k * 4 + 1] = w1;
      }
    }
    merge(gb, tmp);
  };
  const sstep = (a: number, b2: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b2 - a))); return t * t * (3 - 2 * t); };
  const capOff = (thick: number, raise = 0) => (th: number, y: number) => {
    const hl = hairlineY(Math.abs(th)) + raise;
    return -0.006 + (thick + 0.006) * sstep(hl - 0.003, hl + 0.004, y);
  };

  // ---------------- hair ----------------
  const hairStyle = L.hair;
  const HG = 0.55; // glow mask for hair
  const hairLoft = (keys: number[][], y0: number, y1: number, N: number, n: number, noise?: (th: number, y: number) => number, bone: number = B.HEAD) => {
    const tmp = new GeoBuilder();
    const rs: Ring[] = [];
    for (let i = 0; i <= N; i++) {
      const y = y0 + (y1 - y0) * (i / N);
      const [w, d, zc] = i === 0 || i === N ? [0, 0, sampleKeys(keys, y)[2]] : sampleKeys(keys, y);
      rs.push({ c: [0, y + headY, zc], a1: AX.X, a2: AX.Z, r1: Math.max(0, w), r2: Math.max(0, d), n });
    }
    tmp.rings(rs, 32, { color: cHair, bone, glow: HG, rough: 0.15 });
    if (noise) {
      const P = tmp.pos;
      for (let k = 0; k < tmp.vcount; k++) {
        const x = P[k * 3], y = P[k * 3 + 1] - headY, z = P[k * 3 + 2];
        const zc = sampleKeys(keys, y)[2];
        const th = Math.atan2(x, z - zc);
        const m = 1 + noise(th, y);
        P[k * 3] = x * m; P[k * 3 + 2] = zc + (z - zc) * m;
      }
    }
    merge(gb, tmp);
  };
  const ball = (c: V3, rx: number, ry: number, rz: number, color: THREE.Color, bone: number | ((p: V3) => [number, number, number]), rows = 6, cols = 10, glow = 0, rough = 0) => {
    const rs: Ring[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = -Math.PI / 2 + (i / rows) * Math.PI;
      const s = Math.cos(a);
      rs.push({ c: [c[0], c[1] + Math.sin(a) * ry, c[2]], a1: AX.X, a2: AX.Z, r1: rx * s, r2: rz * s });
    }
    gb.rings(rs, cols, { color, bone, glow, rough });
  };
  const hasBand = !!L.headband;
  switch (hairStyle) {
    case 'flattop': {
      shell(0.0, 0.127, 16, 32, capOff(0.003), cHair, HG);
      const yb = hasBand ? 0.1 : 0.088;
      hairLoft([[yb, 0.044, 0.052, -0.004], [yb + 0.012, 0.0505, 0.0595, -0.005], [0.14, 0.0525, 0.0605, -0.007], [0.172, 0.053, 0.061, -0.008], [0.179, 0.05, 0.058, -0.008], [0.182, 0.04, 0.047, -0.008]], yb - 0.002, 0.182, 12, 3.4);
      break;
    }
    case 'afro': {
      shell(0.0, 0.127, 16, 32, capOff(0.004), cHair, HG);
      hairLoft([[0.035, 0.0, 0.0, -0.045], [0.042, 0.05, 0.04, -0.045], [0.062, 0.076, 0.062, -0.036], [0.092, 0.089, 0.076, -0.026], [0.122, 0.094, 0.085, -0.02], [0.152, 0.091, 0.084, -0.02], [0.182, 0.078, 0.073, -0.021], [0.205, 0.05, 0.05, -0.022], [0.218, 0.0, 0.0, -0.022]],
        0.035, 0.218, 16, 2, (th, y) => 0.045 * Math.sin(th * 7 + y * 90) * Math.sin(y * 160 + th * 3) + 0.02 * Math.sin(th * 13 - y * 210));
      break;
    }
    case 'curly': {
      shell(0.0, 0.127, 16, 32, capOff(0.011), cHair, HG);
      // lumps over the top
      let k = 0;
      for (const [th, y, r] of [[0, 0.112, 0.024], [0.7, 0.105, 0.022], [-0.7, 0.105, 0.022], [1.5, 0.095, 0.02], [-1.5, 0.095, 0.02], [2.3, 0.09, 0.021], [-2.3, 0.09, 0.021], [Math.PI, 0.09, 0.022], [0.35, 0.124, 0.022], [-0.35, 0.124, 0.022], [1.2, 0.12, 0.021], [-1.2, 0.12, 0.021], [2.0, 0.118, 0.021], [-2.0, 0.118, 0.021], [Math.PI, 0.12, 0.02], [0, 0.13, 0.022]] as number[][]) {
        const [w, d, zc] = headAt(Math.min(y, 0.124));
        const sx = Math.sin(th), cz = Math.cos(th);
        const out = 0.008;
        const p: V3 = [sx * (w + out), headY + y + 0.004, zc + cz * (d + out)];
        ball(p, r, r * 0.85, r, cHair, B.HEAD, 5, 8, HG, 0.15);
        k++;
      }
      break;
    }
    case 'ponytail': {
      shell(0.0, 0.127, 16, 32, capOff(0.006), cHair, HG);
      const long = fem > 0;
      const pts: V3[] = long
        ? [[0, 0.112, -0.048], [0, 0.108, -0.075], [0, 0.07, -0.094], [0, 0.01, -0.097], [0, -0.05, -0.088], [0, -0.085, -0.08]]
        : [[0, 0.1, -0.055], [0, 0.088, -0.08], [0, 0.045, -0.09], [0, 0.0, -0.085]];
      const radii = long ? [0.016, 0.02, 0.018, 0.014, 0.009, 0.004] : [0.015, 0.018, 0.014, 0.006];
      const P = pts.map(p => add(p, [0, headY, 0]));
      const hairBonePos: V3 = [0, headY + 0.09, -0.06];
      gb.rings(tubeRings(P, radii), 10, {
        color: cHair, glow: HG, rough: 0.15,
        bone: (p) => [B.HEAD, B.HAIR, Math.min(1, Math.max(0, (hairBonePos[1] + 0.01 - p[1]) / 0.06))],
      });
      // hair tie
      const tieC = add(P[0], scl(nrm(sub(P[1], P[0])), 0.012));
      gb.rings(limbRings(add(tieC, [0, 0.004, 0.004]), add(tieC, [0, -0.004, -0.004]), [[0, 0.019], [1, 0.019]], { capSegs: 2 }), 10, { color: cTie, bone: B.HEAD });
      break;
    }
    case 'mohawk': {
      // crest along the mid-sagittal arc
      const rs: Ring[] = [];
      const cy = 0.055, cz = -0.004, ry = 0.072, rz = 0.06;
      const f0 = 0.95, f1 = Math.PI + 0.95; // radians: front-high -> back-low (angle from +z towards +y)
      const N = 28;
      const pt = (f: number): V3 => [0, headY + cy + ry * Math.sin(f), cz + rz * Math.cos(f)];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const f = f0 + (f1 - f0) * t;
        const p = pt(f);
        const nrmv = nrm([0, Math.sin(f) / ry, Math.cos(f) / rz]);
        const spike = 1 + 0.35 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 7)), 3);
        let h = (0.036 + 0.04 * Math.sin(Math.PI * Math.min(1, t * 1.2))) * spike;
        if (i === 0 || i === N) h = 0.0;
        const thick = (i === 0 || i === N) ? 0 : 0.011 + 0.004 * Math.sin(Math.PI * t);
        rs.push({ c: add(p, scl(nrmv, h * 0.5 - 0.002)), a1: AX.X, a2: nrmv, r1: thick, r2: Math.max(0.0005, h * 0.5 + 0.002), n: 2.2 });
      }
      gb.rings(rs, 10, { color: cHair, bone: B.HEAD, glow: HG, rough: 0.15 });
      break;
    }
    case 'dreads': {
      shell(0.0, 0.127, 16, 32, capOff(0.007), cHair, HG);
      const n = 16;
      const hb: V3 = [0, headY + 0.09, -0.06];
      for (let i = 0; i < n; i++) {
        const th = (i / (n - 1) - 0.5) * 2 * 2.7 + (i % 2 ? 0.08 : -0.08);
        if (Math.abs(th) < 0.75) continue;
        const front = Math.abs(th) < 1.4;
        const y = front ? 0.095 : 0.085 + 0.01 * Math.cos(th * 3);
        const [w, d, zc] = headAt(y);
        const sx = Math.sin(th), cz = Math.cos(th);
        const root: V3 = [sx * (w + 0.004), headY + y, zc + cz * (d + 0.004)];
        const out: V3 = nrm([sx, 0, cz]);
        const Ln = front ? 0.09 : 0.13 + 0.03 * ((i * 37) % 5) / 5;
        const pts: V3[] = [root];
        for (let k = 1; k <= 4; k++) {
          const t = k / 4;
          pts.push(add(root, add(scl(out, 0.022 * Math.sin(t * 1.6) + 0.012 * t), [0, -Ln * t, -0.012 * t])));
        }
        gb.rings(tubeRings(pts, [0.009, 0.0088, 0.0085, 0.008, 0.0065]), 6, {
          color: cHair, glow: HG, rough: 0.15,
          bone: (p) => [B.HEAD, B.HAIR, Math.min(1, Math.max(0, (headY + y - 0.02 - p[1]) / 0.08)) * 0.9],
        });
      }
      void hb;
      break;
    }
    case 'buns': {
      shell(0.0, 0.127, 16, 32, capOff(0.006), cHair, HG);
      if (fem) {
        for (const sx of [1, -1]) ball([sx * 0.042, headY + 0.124, -0.014], 0.026, 0.024, 0.026, cHair, B.HEAD, 6, 12, HG, 0.15);
      } else {
        ball([0, headY + 0.128, -0.038], 0.027, 0.024, 0.027, cHair, B.HEAD, 6, 12, HG, 0.15);
        gb.rings(limbRings([0, headY + 0.112, -0.032], [0, headY + 0.118, -0.036], [[0, 0.017], [1, 0.017]], { capSegs: 2 }), 10, { color: cTie, bone: B.HEAD });
      }
      break;
    }
    case 'cornrows': {
      shell(0.0, 0.127, 16, 36, (th, y) => {
        const hl = hairlineY(Math.abs(th));
        const ridge = 0.0025 * Math.max(0, Math.cos(th * 9)) ;
        return -0.006 + (0.0035 + ridge + 0.006) * sstep(hl - 0.003, hl + 0.004, y);
      }, cHair, HG);
      // short braid tails at the nape
      for (let i = 0; i < 6; i++) {
        const th = Math.PI + (i - 2.5) * 0.22;
        const y = 0.03;
        const [w, d, zc] = headAt(y);
        const root: V3 = [Math.sin(th) * (w + 0.002), headY + y, zc + Math.cos(th) * (d + 0.002)];
        const pts: V3[] = [root, add(root, [0, -0.025, -0.008]), add(root, [0, -0.055, -0.01])];
        gb.rings(tubeRings(pts, [0.0055, 0.005, 0.004]), 6, { color: cHair, bone: (p) => [B.HEAD, B.HAIR, Math.min(1, Math.max(0, (headY + y - p[1]) / 0.05)) * 0.7], glow: HG });
      }
      break;
    }
    case 'buzz':
    case 'bald':
    default:
      break;
  }

  // ---------------- facial hair ----------------
  const fh = L.facialHair;
  if (fh !== 'none') {
    const mouthHole = (th: number, y: number) => Math.abs(th) < 0.33 && y > 0.014 && y < 0.029;
    let off: (th: number, y: number) => number;
    if (fh === 'beard') {
      off = (th, y) => {
        if (mouthHole(th, y)) return -0.004;
        const a = Math.abs(th);
        if (a > 1.45) return -0.006;
        const top = a < 0.5 ? (Math.abs(th) < 0.42 ? 0.04 : 0.036) : a < 1.05 ? 0.036 + (a - 0.5) * 0.02 : 0.05 + (a - 1.05) * 0.06;
        const inside = sstep(top + 0.004, top - 0.003, y) * sstep(1.5, 1.35, a);
        const chin = 0.004 * sstep(0.03, 0.0, y) * Math.max(0, Math.cos(th));
        return -0.006 + (0.012 + chin) * inside;
      };
    } else if (fh === 'goatee') {
      off = (th, y) => {
        if (mouthHole(th, y)) return -0.004;
        const a = Math.abs(th);
        const inBand = sstep(0.52, 0.4, a) * sstep(0.04, 0.033, y);
        const chin = 0.003 * sstep(0.02, 0.0, y);
        return -0.006 + (0.01 + chin) * inBand;
      };
    } else {
      off = (th, y) => {
        const a = Math.abs(th);
        const inBand = sstep(0.48, 0.36, a) * sstep(0.026, 0.03, y) * sstep(0.042, 0.037, y);
        return -0.006 + 0.0115 * inBand;
      };
    }
    shell(-0.016, 0.07, 18, 44, off, cHair, 0.3);
  }

  // ---------------- headband / goggles ----------------
  if (hasBand) {
    const y0 = 0.085, y1 = 0.103;
    const rs: Ring[] = [];
    const R = (y: number, o: number) => { const [w, d, zc] = headAt(y); rs.push({ c: [0, headY + y, zc], a1: AX.X, a2: AX.Z, r1: w + o, r2: d + o }); };
    const extra = hairStyle === 'afro' ? 0.003 : 0;
    R(y0 + 0.001, 0.0); R(y0 + 0.003, 0.006 + extra); R(y1 - 0.003, 0.006 + extra); R(y1 - 0.001, 0.0);
    gb.rings(rs, 32, { color: cBand, bone: B.HEAD });
  }
  if (L.goggles) {
    const rs: Ring[] = [];
    const R = (y: number, o: number) => { const [w, d, zc] = headAt(y); rs.push({ c: [0, headY + y, zc], a1: AX.X, a2: AX.Z, r1: w + o, r2: d + o }); };
    R(0.061, 0.0); R(0.062, 0.004); R(0.071, 0.004); R(0.072, 0.0);
    gb.rings(rs, 32, { color: col('#151515'), bone: B.HEAD });
    for (const sx of [1, -1]) {
      ball([sx * 0.021, headY + 0.069, 0.052], 0.019, 0.014, 0.011, col('#111111'), B.HEAD, 5, 12);
      ball([sx * 0.021, headY + 0.069, 0.055], 0.0155, 0.0105, 0.01, col('#3a5560'), B.HEAD, 5, 12, 0, -0.5);
    }
  }

  // ---------------- arms ----------------
  const sy = D.chestY + D.shoulderY;
  for (const side of [1, -1]) {
    const Lft = side > 0;
    const ua = Lft ? B.UARM_L : B.UARM_R, fa = Lft ? B.FARM_L : B.FARM_R, hd = Lft ? B.HAND_L : B.HAND_R;
    const sx = side * D.shoulderX;
    const sleeve = !Lft && !!L.armSleeve;
    const p0: V3 = [sx, sy + 0.008, 0], p1: V3 = [sx, sy - D.UA, 0];
    const elbowY = sy - D.UA;
    gb.rings(limbRings(p0, p1, [[0, 0.034 + 0.011 * b], [0.15, 0.033 + 0.011 * b], [0.4, 0.028 + 0.01 * b, 0.003], [0.6, 0.027 + 0.009 * b, 0.003], [0.88, 0.023 + 0.006 * b], [1, 0.0215 + 0.005 * b]], { capSegs: 4 }), 16, {
      color: (p) => (sleeve && (sy - p[1]) > 0.05) ? cSleeve : cSkin,
      bone: (p) => [ua, fa, jointW(elbowY + 0.022 - p[1], 0.044)],
    });
    const e0: V3 = [sx, sy - D.UA, 0], e1: V3 = [sx, sy - D.UA - D.FA, 0];
    gb.rings(limbRings(e0, e1, [[0, 0.0225 + 0.005 * b], [0.25, 0.025 + 0.007 * b, -0.002], [0.6, 0.021 + 0.004 * b], [1, 0.0165 + 0.003 * b]], { capSegs: 3, flat: 0.88 }), 14, {
      color: sleeve ? cSleeve : cSkin,
      bone: (p) => [fa, ua, jointW(p[1] - (elbowY - 0.022), 0.044)],
    });
    if (L.wristbands) {
      const wy = sy - D.UA - D.FA;
      gb.rings(limbRings([sx, wy + 0.042, 0], [sx, wy + 0.006, 0], [[0, 0.025 + 0.005 * b], [1, 0.024 + 0.005 * b]], { capSegs: 2 }), 14, { color: cWrist, bone: fa });
    }
    // hand (mitten + thumb); palm faces medially
    const m = -side; // medial x sign
    const wy = sy - D.UA - D.FA;
    const hk2 = [
      [0.006, 0.0, 0.0, 0],
      [0.0, 0.015, 0.0115, 0],
      [-0.015, 0.0235, 0.0128, 0.001],
      [-0.045, 0.0275, 0.0128, 0.0],
      [-0.06, 0.028, 0.0118, -0.001],
      [-0.08, 0.0255, 0.0108, 0.003],
      [-0.097, 0.0225, 0.0098, 0.008],
      [-0.108, 0.0175, 0.0082, 0.013],
      [-0.1135, 0.0, 0.0, 0.016],
    ];
    const hr: Ring[] = hk2.map(([y, hz, hx, c]) => ({ c: [sx + m * c, wy + y, 0] as V3, a1: AX.X, a2: AX.Z, r1: hx, r2: hz, n: 2.6 }));
    gb.rings(hr, 14, { color: cSkin, bone: hd, glow: 1 });
    const tp: V3[] = [[sx + m * 0.004, wy - 0.016, 0.016], [sx + m * 0.009, wy - 0.035, 0.027], [sx + m * 0.014, wy - 0.052, 0.031]];
    gb.rings(tubeRings(tp, [0.0098, 0.0088, 0.0078]), 8, { color: cSkin, bone: hd, glow: 1 });
  }

  // ---------------- legs ----------------
  for (const side of [1, -1]) {
    const Lft = side > 0;
    const th = Lft ? B.THIGH_L : B.THIGH_R, sh = Lft ? B.SHIN_L : B.SHIN_R, ft = Lft ? B.FOOT_L : B.FOOT_R;
    const x = side * D.hipX;
    gb.rings(limbRings([x, D.hipY + 0.02, 0], [x, D.kneeY, 0], [[0, 0.056 + 0.02 * b], [0.4, 0.05 + 0.018 * b, 0.004], [0.85, 0.04 + 0.01 * b], [1, 0.037 + 0.008 * b]], { capSegs: 3 }), 16, {
      color: cSkin, bone: (p) => [th, sh, jointW(D.kneeY + 0.03 - p[1], 0.06)],
    });
    const shinProf = [[0, 0.036 + 0.007 * b], [0.25, 0.04 + 0.011 * b, -0.008], [0.6, 0.031 + 0.006 * b, -0.003], [1, 0.022 + 0.003 * b]];
    gb.rings(limbRings([x, D.kneeY, 0], [x, D.ankleY, 0], shinProf, { capSegs: 3 }), 16, {
      color: cSkin, bone: (p) => [sh, th, jointW(p[1] - (D.kneeY - 0.03), 0.06)],
    });
    // socks
    const sockTop = L.highSocks ? 0.235 : 0.115;
    const shinR = (y: number) => {
      const t = (D.kneeY - y) / (D.kneeY - D.ankleY);
      const prof = sampleKeys(shinProf.map(p => [p[0], p[1], p[2] ?? 0]), t);
      return prof;
    };
    {
      const rs: Ring[] = [];
      const N = L.highSocks ? 10 : 5;
      for (let i = 0; i <= N; i++) {
        const y = D.ankleY - 0.012 + (sockTop - D.ankleY + 0.012) * (i / N);
        const [r, bz] = shinR(Math.max(y, D.ankleY));
        rs.push({ c: [x, y, bz], a1: AX.X, a2: AX.Z, r1: r + 0.0035, r2: r + 0.0035 });
      }
      const top = rs[rs.length - 1];
      rs.push({ c: [x, sockTop - 0.002, top.c[2]], a1: AX.X, a2: AX.Z, r1: top.r1 - 0.004, r2: top.r2 - 0.004 });
      gb.rings(rs, 16, {
        bone: sh,
        color: (p) => {
          if (!L.highSocks) return cSock;
          const y = p[1];
          if (y > sockTop - 0.03 && y < sockTop - 0.018) return cSockStripe;
          if (y > sockTop - 0.048 && y < sockTop - 0.036) return cSockStripe2;
          return cSock;
        },
      });
    }
    if (L.kneePads) {
      const rs: Ring[] = [];
      const kr = 0.044 + 0.01 * b;
      const R = (y: number, r: number) => rs.push({ c: [x, y, 0.004], a1: AX.X, a2: AX.Z, r1: r, r2: r * 1.02, n: 2.4 });
      R(0.335, kr - 0.008); R(0.33, kr); R(0.3, kr + 0.002); R(0.255, kr - 0.002); R(0.25, kr - 0.01);
      gb.rings(rs, 16, { color: cPad, bone: (p) => [sh, th, p[1] > D.kneeY + 0.015 ? 0.6 : 0] });
    }
    // shoe (foot bone; rest ankle at (x, ankleY, 0))
    {
      const sole: Ring[] = [];
      const soleK = [[-0.054, 0, 0], [-0.052, 0.026, 0.011], [-0.042, 0.034, 0.013], [0.0, 0.037, 0.013], [0.06, 0.0445, 0.013], [0.1, 0.041, 0.012], [0.124, 0.03, 0.0105], [0.133, 0.0, 0.0]];
      for (const [z, w, h] of soleK) sole.push({ c: [x + side * 0.004, 0.0135, z], a1: AX.X, a2: AX.Y, r1: w, r2: h, n: 3.6 });
      gb.rings(sole, 18, { color: cSole, bone: ft, glow: 1 });
      const up: Ring[] = [];
      const upK = [[-0.05, 0, 0, 0.05], [-0.048, 0.025, 0.03, 0.05], [-0.036, 0.032, 0.037, 0.053], [0.0, 0.0355, 0.041, 0.053], [0.04, 0.039, 0.031, 0.045], [0.08, 0.04, 0.021, 0.037], [0.108, 0.035, 0.0145, 0.032], [0.122, 0.022, 0.009, 0.03], [0.127, 0, 0, 0.03]];
      for (const [z, w, h, yc] of upK) up.push({ c: [x + side * 0.004, yc, z], a1: AX.X, a2: AX.Y, r1: w, r2: h, n: 2.6 });
      gb.rings(up, 18, { color: cShoe, bone: ft, glow: 1 });
      // collar
      const cr: Ring[] = [];
      const C = (y: number, r: number, z = -0.008) => cr.push({ c: [x + side * 0.003, y, z], a1: AX.X, a2: AX.Z, r1: r * 0.92, r2: r });
      C(0.078, 0.033); C(0.092, 0.036); C(0.101, 0.031); C(0.099, 0.024); C(0.09, 0.0);
      gb.rings(cr, 16, { color: cShoeAcc, bone: ft, glow: 1 });
      // side stripes
      for (const s2 of [1, -1]) {
        const sr: Ring[] = [];
        for (let i = 0; i <= 5; i++) {
          const a = -Math.PI / 2 + (i / 5) * Math.PI;
          const s = Math.cos(a);
          const zz = 0.035 + Math.sin(a) * 0.045;
          sr.push({ c: [x + side * 0.004 + s2 * 0.0385, 0.04 + (zz - 0.035) * -0.12, zz], a1: AX.X, a2: AX.Y, r1: 0.003 * s, r2: 0.009 * s });
        }
        gb.rings(sr, 8, { color: cShoeAcc, bone: ft, glow: 1 });
      }
      // laces strip
      const lr: Ring[] = [];
      for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + (i / 5) * Math.PI;
        const s = Math.cos(a);
        const zz = 0.03 + Math.sin(a) * 0.04;
        const yTop = 0.053 + 0.041 - (zz + 0.0) * 0.38;
        lr.push({ c: [x + side * 0.004, yTop - 0.002, zz], a1: AX.X, a2: AX.Y, r1: 0.013 * s, r2: 0.004 * s });
      }
      gb.rings(lr, 8, { color: cLace, bone: ft, glow: 1 });
    }
  }

  // ---------------- material / mesh ----------------
  const geometry = gb.build();
  const canvas = paintAtlas(def, team, { y0: HEAD_Y0, y1: HEAD_Y1 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;

  const fire = { value: 0 };
  const fireTime = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.66, metalness: 0.0 });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uFire = fire;
    sh.uniforms.uFireT = fireTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aux;\nvarying vec2 vAux;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAux;\nuniform float uFire;\nuniform float uFireT;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + vAux.y, 0.04, 1.0);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uFire > 0.001) {
        float rim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        rim = pow(rim, 2.2);
        float pulse = 0.75 + 0.25 * sin(uFireT * 11.0) + 0.12 * sin(uFireT * 27.0 + vAux.x * 4.0);
        vec3 fc = mix(vec3(1.0, 0.32, 0.02), vec3(1.0, 0.85, 0.2), 0.5 + 0.5 * sin(uFireT * 7.0));
        float g = vAux.x;
        totalEmissiveRadiance += fc * uFire * pulse * (g * g * g * 1.25 + rim * (0.35 + 1.4 * g));
      }`);
  };
  material.customProgramCacheKey = () => 'rimshakers-player-v1';

  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1.6);
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1.6, -1, -1.6), new THREE.Vector3(1.6, 2.2, 1.6));

  return { dims: D, bones, mesh, material, texture, geometry, fire, fireTime };
}

function merge(dst: GeoBuilder, src: GeoBuilder) {
  const base = dst.vcount;
  dst.pos.push(...src.pos); dst.nrm.push(...src.nrm); dst.uv.push(...src.uv); dst.col.push(...src.col);
  dst.si.push(...src.si); dst.sw.push(...src.sw); dst.aux.push(...src.aux);
  for (const i of src.idx) dst.idx.push(i + base);
}
