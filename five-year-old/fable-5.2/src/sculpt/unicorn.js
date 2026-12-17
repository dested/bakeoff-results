// The unicorns. One recipe, six very different people.
import { Sculpt, hex } from './sdf.js';

export const BONES = ['spine', 'belly', 'neck', 'head', 'earL', 'earR', 'legFL', 'legFR', 'legBL', 'legBR', 'tail0', 'tail1', 'tail2', 'tail3', 'mane', 'lock'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

export const UNICORNS = {
  poppy: { skin: '#ffe3ee', skin2: '#ffbcd6', muzzle: '#ffc2d8', hoof: '#f0719f', mane: ['#ff5d8f', '#ff9d4d', '#ffd84d', '#6fdc8c', '#58c4ff', '#b08cff'], horn: '#ffd257', eye: '#3a1c4a', mark: 'heart', markColor: '#ff5d8f', fat: 1, head: 1, leg: 1, neck: 1, style: 'curls', size: 1 },
  tuba: { skin: '#bda4f7', skin2: '#9f82ee', muzzle: '#e6d9ff', hoof: '#6a4fb8', mane: ['#5b3fb0', '#7a5bd6', '#5b3fb0', '#9479ea', '#5b3fb0', '#7a5bd6'], horn: '#ffe08a', eye: '#24123d', mark: 'note', markColor: '#6a4fb8', fat: 1.34, head: 0.95, leg: 0.82, neck: 0.8, style: 'bob', size: 1.14 },
  squeak: { skin: '#ffec96', skin2: '#ffd95c', muzzle: '#ffd9a8', hoof: '#ff9e57', mane: ['#ff9e57', '#ffc04d', '#ff9e57', '#ffc04d', '#ff9e57', '#ffc04d'], horn: '#ff8fb4', eye: '#40210f', mark: 'star', markColor: '#ff9e57', fat: 0.9, head: 1.2, leg: 0.72, neck: 0.5, style: 'tuft', size: 0.62 },
  pickle: { skin: '#a4eba0', skin2: '#79d181', muzzle: '#dcf9cf', hoof: '#3f9a63', mane: ['#2fa56b', '#8fd14f', '#2fa56b', '#c7e04e', '#2fa56b', '#8fd14f'], horn: '#fff0a8', eye: '#12351f', mark: 'spots', markColor: '#5fbf78', fat: 1.16, head: 1, leg: 0.9, neck: 0.85, style: 'messy', size: 0.96 },
  duchess: { skin: '#f3f7ff', skin2: '#cfe1ff', muzzle: '#dbe8ff', hoof: '#5a86e0', mane: ['#7fb2ff', '#c9b8ff', '#ffc4e4', '#7fb2ff', '#c9b8ff', '#ffc4e4'], horn: '#d9e8ff', eye: '#1b2a5c', mark: 'gem', markColor: '#6fa3ff', fat: 0.88, head: 0.96, leg: 1.22, neck: 1.35, style: 'updo', size: 1.06, lash: true },
  rocket: { skin: '#ffa07c', skin2: '#ff7c58', muzzle: '#ffdcc8', hoof: '#b23a2e', mane: ['#ff3d3d', '#ff7a1f', '#ffc21f', '#ff3d3d', '#ff7a1f', '#ffc21f'], horn: '#7fe9ff', eye: '#3b0f12', mark: 'bolt', markColor: '#ffd23d', fat: 0.96, head: 0.98, leg: 1, neck: 0.95, style: 'mohawk', size: 0.92 },
};

export function sculptUnicorn(spec, cell = 0.023) {
  const s = new Sculpt({ cell, k: 0.1, aoScale: 1.1, aoStrength: 0.9 });
  const { fat, head: H, leg: L, neck: N } = spec, M = spec.mane;
  const legH = 0.4 * L, by = legH + 0.27 * fat; // body centre height
  const skin = { color: spec.skin };
  // torso, all on the belly bone so it can inflate as one balloon
  s.egg([0, by, 0.02], [0.33 * fat, 0.32 * fat, 0.42], { ...skin, bone: B.belly });
  s.egg([0, by + 0.03, -0.24], [0.33 * fat, 0.32 * fat, 0.29 * Math.sqrt(fat)], { ...skin, bone: B.belly, k: 0.14 });
  s.egg([0, by + 0.04, 0.24], [0.27 * fat, 0.28 * fat, 0.24], { ...skin, bone: B.belly, k: 0.14 });
  // bottom cheeks, because of what this game is about
  s.ball([0.135 * fat, by + 0.02, -0.4 * Math.sqrt(fat)], 0.185 * fat, { ...skin, bone: B.belly, k: 0.05, mirror: true });
  // legs
  const lx = 0.185 * Math.sqrt(fat);
  for (const [z, b1, b2] of [[0.26, B.legFL, B.legFR], [-0.27, B.legBL, B.legBR]]) {
    s.rod([lx, by - 0.1, z], [lx + 0.015, 0.16, z + 0.01], 0.145, 0.125, { ...skin, bone: b1, bone2: b2, k: 0.1, mirror: true });
    s.cyl([lx + 0.018, 0.075, z + 0.015], 0.15, 0.075, 0.05, { color: spec.hoof, bone: b1, bone2: b2, k: 0.025, kc: 0.02, mirror: true });
  }
  // neck and head
  const nb = [0, by + 0.16, 0.27], hy = by + 0.3 + 0.3 * N + 0.12 * H, hz = 0.43 + 0.04 * N;
  s.rod(nb, [0, hy - 0.06, hz - 0.06], 0.2, 0.18, { ...skin, bone: B.neck, k: 0.14 });
  const R = 0.36 * H;
  s.egg([0, hy, hz], [R, R * 0.95, R * 0.98], { ...skin, bone: B.head, k: 0.12 });
  s.egg([0, hy - R * 0.36, hz + R * 0.72], [R * 0.66, R * 0.5, R * 0.52], { color: spec.muzzle, bone: B.head, k: 0.1, kc: 0.05 });
  s.ball([R * 0.23, hy - R * 0.17, hz + R * 1.2], R * 0.075, { sub: true, k: 0.03, mirror: true });   // nostrils
  s.paint([R * 0.23, hy - R * 0.17, hz + R * 1.2], R * 0.09, spec.markColor, { soft: 0.02, mirror: true, amount: 0.7 });
  s.paint([R * 0.72, hy - R * 0.3, hz + R * 0.62], [R * 0.24, R * 0.18, R * 0.24], '#ff8fb0', { soft: 0.07, mirror: true, amount: 0.75 }); // blush
  // ears
  s.egg([R * 0.62, hy + R * 0.95, hz - R * 0.1], [R * 0.2, R * 0.4, R * 0.13], { ...skin, bone: B.earL, bone2: B.earR, rot: [-0.1, 0.2, -0.42], k: 0.05, mirror: true });
  s.paint([R * 0.645, hy + R * 0.97, hz + R * 0.04], [R * 0.11, R * 0.27, R * 0.09], '#ff9dbd', { rot: [-0.1, 0.2, -0.42], soft: 0.025, mirror: true });
  // soft tummy and darker top-line
  s.paint([0, by - 0.22 * fat, 0.05], [0.27 * fat, 0.24 * fat, 0.42], '#fffdf8', { soft: 0.14, amount: 0.75 });
  s.paint([0, by + 0.42 * fat, -0.2], [0.3 * fat, 0.2 * fat, 0.5], spec.skin2, { soft: 0.2, amount: 0.8 });

  // mane: fat locks, each its own colour, with crisp seams
  const lock = (c, r, i, bone, o = {}) => s.egg(c, r, { color: M[((i % 6) + 6) % 6], bone, k: 0.02, kc: 0.018, ...o });
  const back = (t) => { // a path from the top of the head down the back of the neck
    const a = -0.35 + t * 1.5;
    const py = hy + Math.cos(a + 0.25) * R * 1.0 - t * t * (0.18 + 0.26 * N) , pz = hz - Math.sin(a + 0.25) * R * 1.02 - t * 0.05;
    return [0, py, pz];
  };
  if (spec.style === 'curls' || spec.style === 'messy') {
    const messy = spec.style === 'messy';
    for (let i = 0; i < 6; i++) {
      const t = i / 5, [x, y, z] = back(t), w = 0.5 + Math.sin(t * 2.6) * 0.5;
      const j = messy ? Math.sin(i * 12.9) * 0.5 : 0;
      for (const sd of [-1, 1]) lock([sd * (0.07 + 0.07 * w), y + j * 0.05, z], [0.1 + 0.035 * w, 0.125 + 0.02 * w, 0.115], i + (sd > 0 ? 0 : 1), B.mane, { rot: [0.3 + t * 0.6, 0, sd * (0.35 + j * 0.6)] });
    }
    lock([0.02, hy + R * 0.98, hz + R * 0.38], [0.12, 0.09, 0.14], 0, B.lock, { rot: [0.5, 0, messy ? 0.8 : 0.2] });
    lock([-0.11, hy + R * 0.82, hz + R * 0.6], [0.085, 0.13, 0.075], 1, B.lock, { rot: [0.35, 0, messy ? -1.1 : -0.55] });
    lock([0.12, hy + R * 0.84, hz + R * 0.56], [0.08, 0.12, 0.075], 2, B.lock, { rot: [0.35, 0, messy ? 1.2 : 0.6] });
  } else if (spec.style === 'bob') { // a solemn bowl cut
    for (let i = 0; i < 6; i++) { const a = -2.35 + i * 0.94; lock([Math.cos(a + Math.PI / 2) * R * 0.72, hy + R * 0.42, hz - R * 0.12 - Math.sin(a + Math.PI / 2) * R * 0.0 + Math.cos(a) * R * 0.62], [0.16, 0.24, 0.15], i, B.mane); }
    lock([0, hy + R * 0.86, hz - R * 0.05], [R * 0.84, R * 0.36, R * 0.86], 1, B.mane);
    for (const x of [-0.2, -0.07, 0.07, 0.2]) lock([x, hy + R * 0.62, hz + R * 0.72 - Math.abs(x) * 0.3], [0.075, 0.12, 0.06], x > 0 ? 3 : 0, B.lock, { rot: [0.25, 0, -x] });
    for (let i = 0; i < 3; i++) { const [x, y, z] = back(0.75 + i * 0.16); lock([0, y, z - 0.02], [0.17, 0.12, 0.12], i, B.mane); }
  } else if (spec.style === 'tuft') { // one ridiculous baby tuft
    lock([0, hy + R * 1.08, hz + R * 0.2], [0.1, 0.15, 0.1], 0, B.lock, { rot: [0.3, 0, 0.15] });
    lock([0.09, hy + R * 1.02, hz + R * 0.12], [0.07, 0.13, 0.07], 1, B.lock, { rot: [0.1, 0, -0.7] });
    lock([-0.09, hy + R * 1.02, hz + R * 0.12], [0.07, 0.13, 0.07], 1, B.lock, { rot: [0.1, 0, 0.7] });
    for (let i = 1; i < 5; i++) { const [x, y, z] = back(i / 4.6); lock([0, y, z], [0.09, 0.1, 0.09], i, B.mane); }
  } else if (spec.style === 'updo') { // a tower
    lock([0, hy + R * 1.02, hz - R * 0.35], [0.24, 0.17, 0.22], 0, B.mane);
    lock([0, hy + R * 1.45, hz - R * 0.42], [0.185, 0.15, 0.175], 1, B.mane);
    lock([0, hy + R * 1.82, hz - R * 0.42], [0.125, 0.12, 0.12], 2, B.mane);
    s.ball([0, hy + R * 2.1, hz - R * 0.42], 0.05, { color: '#ffd257', bone: B.mane, k: 0.01, kc: 0.002 });
    for (let i = 2; i < 6; i++) { const [x, y, z] = back(i / 5); lock([0, y, z], [0.12, 0.12, 0.1], i, B.mane); }
    lock([0.14, hy + R * 0.78, hz + R * 0.55], [0.09, 0.15, 0.07], 0, B.lock, { rot: [0.3, 0, 0.75] });
    lock([-0.14, hy + R * 0.78, hz + R * 0.55], [0.09, 0.15, 0.07], 2, B.lock, { rot: [0.3, 0, -0.75] });
  } else if (spec.style === 'mohawk') {
    for (let i = 0; i < 7; i++) { const [x, y, z] = back(i / 6 - 0.12); const up = 0.17 + 0.05 * Math.sin(i * 1.1 + 0.6); const a = -0.35 + i / 6 * 1.7; lock([0, y + Math.cos(a) * 0.07, z - Math.sin(a) * 0.07], [0.075, up, 0.1], i, i < 2 ? B.lock : B.mane, { rot: [-a * 0.9 + 0.1, 0, 0] }); }
  }
  // tail
  const tz = -0.52 * Math.sqrt(fat), ty = by + 0.2 * fat, T = [[0, ty, tz, 0.075], [0, ty + 0.07, tz - 0.13, 0.12], [0, ty + 0.02, tz - 0.29, 0.15], [0, ty - 0.15, tz - 0.38, 0.14], [0, ty - 0.31, tz - 0.35, 0.09]];
  T.forEach(([x, y, z, r], i) => {
    const bone = B['tail' + Math.max(0, i - 1)];
    if (i === 0) s.ball([x, y, z], r, { color: M[0], bone, k: 0.05, kc: 0.01 });
    else { lock([x + r * 0.45, y, z], [r * 0.75, r * 1.1, r], i, bone); lock([x - r * 0.45, y, z], [r * 0.75, r * 1.1, r], i + 1, bone); }
  });
  // the mark on each flank
  const fx = 0.315 * fat, fy = by + 0.07, fz = -0.3, mc = spec.markColor, P = (dy, dz, r) => s.paint([fx, fy + dy, fz + dz], [0.12, r, r], mc, { soft: 0.012, mirror: true });
  if (spec.mark === 'heart') { P(0.03, 0.034, 0.045); P(0.03, -0.034, 0.045); P(-0.005, 0, 0.045); P(-0.04, 0, 0.026); }
  if (spec.mark === 'star') for (let i = 0; i < 5; i++) { const a = i * 1.2566; P(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.03); }
  if (spec.mark === 'note') { P(-0.04, -0.03, 0.035); for (let i = 0; i < 6; i++) P(-0.03 + i * 0.025, 0, 0.012); P(0.09, 0.025, 0.02); }
  if (spec.mark === 'gem') for (let i = 0; i < 5; i++) s.paint([fx, fy + 0.05 - i * 0.025, fz], [0.12, 0.016, 0.055 - i * 0.011], mc, { soft: 0.012, mirror: true });
  if (spec.mark === 'bolt') { for (let i = 0; i < 4; i++) P(0.08 - i * 0.022, 0.02 - i * 0.014, 0.02); for (let i = 0; i < 4; i++) P(0.0 - i * 0.022, 0.022 - i * 0.014, 0.02); }
  if (spec.mark === 'spots') for (const [a, b, r] of [[0, 0, 0.05], [0.12, 0.09, 0.035], [0.1, -0.08, 0.028], [-0.1, 0.1, 0.032], [-0.06, -0.1, 0.03], [0.02, 0.24, 0.03]]) P(a, b, r);

  const E = spec.style === 'squeak' ? 0.5 : 0.46;
  s.anchor('eyeL', [R * E, hy + R * 0.12, hz + 2], [0, 0, -1]).anchor('eyeR', [-R * E, hy + R * 0.12, hz + 2], [0, 0, -1]);
  s.anchor('mouth', [0, hy - R * 0.5, hz + 2], [0, 0, -1]).anchor('horn', [0, hy + 2, hz + R * 0.22], [0, -1, 0]).anchor('bum', [0, by + 0.0, -3], [0, 0, 1]);
  s.anchor('hat', [0, hy + 2, hz - R * 0.05], [0, -1, 0]);
  const joints = {
    spine: [0, by, 0], belly: [0, by - 0.02, -0.04], neck: [0, by + 0.14, 0.22], head: [0, hy - R * 0.55, hz - R * 0.35],
    earL: [R * 0.55, hy + R * 0.68, hz - R * 0.1], earR: [-R * 0.55, hy + R * 0.68, hz - R * 0.1],
    legFL: [lx, by - 0.05, 0.26], legFR: [-lx, by - 0.05, 0.26], legBL: [lx, by - 0.05, -0.27], legBR: [-lx, by - 0.05, -0.27],
    tail0: T[0].slice(0, 3), tail1: T[1].slice(0, 3), tail2: T[2].slice(0, 3), tail3: T[3].slice(0, 3), mane: [0, hy + R * 0.3, hz - R * 0.7], lock: [0, hy + R * 0.85, hz + R * 0.1],
  };
  return { sculpt: s, joints, meta: { R, hy, hz, by, lx, legH, fat, size: spec.size, hornLen: 0.42 * Math.sqrt(H), tall: hy + R } };
}

// spiral horn, along +y from the origin
export function sculptHorn() {
  const s = new Sculpt({ cell: 0.011, k: 0.01, aoStrength: 0.6, aoScale: 0.4 });
  s.fn([0, 0, 0], 0.48, (x, y, z) => {
    const t = y / 0.46, a = Math.atan2(z, x), r0 = 0.082 * (1 - t) + 0.012;
    const g = Math.pow(Math.abs(Math.sin((a + y * 34) * 0.5)), 0.7);
    const r = Math.sqrt(x * x + z * z) - r0 * (0.8 + 0.26 * g);
    return Math.max(r * 0.75, y - 0.46, -y - 0.05);
  }, { color: '#ffffff' });
  return s;
}
