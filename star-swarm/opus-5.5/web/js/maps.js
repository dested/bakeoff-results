// Maps: seeded fair generators for 2-6 sides, and hand-made maps with an idea each.
// Fairness comes from symmetry: every side's surroundings are an exact rotation or mirror of every other side's.
import { RNG } from './rng.js';

const HOME = { size: 3, level: 2, units: 40 };

function finish(map) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of map.stars) {
    s.x = Math.round(s.x * 10) / 10; s.y = Math.round(s.y * 10) / 10;
    x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y);
  }
  const m = 90;
  map.bounds = { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m };
  return map;
}

function home(x, y, owner) { return { x, y, owner, ...HOME }; }
function star(x, y, size, garrison) { return { x, y, size, garrison, owner: 0, level: 1 }; }

function tooClose(stars, x, y, d) {
  for (const s of stars) { const dx = s.x - x, dy = s.y - y; if (dx * dx + dy * dy < d * d) return true; }
  return false;
}

// ---------------- generated maps ----------------
export function generateMap(seed, sides) {
  sides = Math.max(2, Math.min(6, sides | 0));
  const rng = new RNG(`${seed}:map:${sides}`);
  let map;
  if (sides === 2) map = genPoint(rng);
  else if (sides === 4) map = genMirror4(rng);
  else map = genRotational(rng, sides);
  map.seed = seed; map.players = sides; map.name = `Seed ${seed}`; map.idea = 'Generated: every side gets an identical neighbourhood.';
  return finish(map);
}

function sizeRoll(rng) { const r = rng.next(); return r < 0.45 ? 1 : r < 0.8 ? 2 : 3; }
function garrisonFor(rng, size, far) { return Math.round(size * 4 + rng.range(2, 8) + far * 7 * size); }

// 2 sides: point symmetry on a wide rectangle.
function genPoint(rng) {
  const W = 1500, H = 860;
  const stars = [];
  const hy = rng.range(-230, 230);
  stars.push(home(-620, hy, 1), home(620, -hy, 2));
  const add = (x, y, size, g) => { stars.push(star(x, y, size, g), star(-x, -y, size, g)); };
  // natural expansions near home
  for (let k = 0; k < 2; k++) {
    for (let t = 0; t < 50; t++) {
      const a = rng.range(-Math.PI * 0.8, Math.PI * 0.8), r = rng.range(145, 210);
      const x = -620 + Math.cos(a) * r, y = hy + Math.sin(a) * r;
      if (Math.abs(y) > H / 2 - 40 || x < -W / 2 + 30) continue;
      if (tooClose(stars, x, y, 125) || tooClose([{ x: -x, y: -y }], x, y, 125)) continue;
      add(x, y, k === 0 ? 1 : rng.chance(0.5) ? 1 : 2, Math.round(rng.range(6, 11)));
      break;
    }
  }
  if (rng.chance(0.65)) stars.push(star(0, 0, 3, Math.round(rng.range(35, 55))));
  const want = 5 + rng.int(4);
  for (let t = 0, n = 0; t < 2000 && n < want; t++) {
    const x = rng.range(-W / 2 + 40, W / 2 - 40), y = rng.range(-H / 2 + 40, H / 2 - 40);
    if (tooClose(stars, x, y, 130) || Math.hypot(x, y) < 70) continue;
    const size = sizeRoll(rng);
    const dh = Math.hypot(x + 620, y - hy), dt = Math.hypot(x - 620, y + hy);
    const far = Math.min(dh, dt) / 900;
    add(x, y, size, garrisonFor(rng, size, far));
    n++;
  }
  return { stars };
}

// 4 sides: mirror symmetry across both axes; one side per corner.
function genMirror4(rng) {
  const W = 1560, H = 960;
  const hx = -W / 2 + 140, hy = -H / 2 + 120;
  const stars = [];
  const add = (x, y, size, g, owner) => {
    const pts = [[x, y], [-x, y], [x, -y], [-x, -y]];
    pts.forEach(([px, py], i) => stars.push(owner ? home(px, py, i + 1) : star(px, py, size, g)));
  };
  add(hx, hy, 3, 0, true);
  // naturals
  for (let k = 0; k < 2; k++) {
    for (let t = 0; t < 80; t++) {
      const a = rng.range(0, Math.PI / 2), r = rng.range(145, 200);
      const x = hx + Math.cos(a) * r, y = hy + Math.sin(a) * r;
      if (x > -60 || y > -60) continue;
      if (tooClose(stars, x, y, 125)) continue;
      add(x, y, 1 + (k && rng.chance(0.5) ? 1 : 0), Math.round(rng.range(6, 11)));
      break;
    }
  }
  if (rng.chance(0.7)) stars.push(star(0, 0, 3, Math.round(rng.range(40, 60))));
  const want = 3 + rng.int(3);
  for (let t = 0, n = 0; t < 2000 && n < want; t++) {
    const x = rng.range(-W / 2 + 40, -55), y = rng.range(-H / 2 + 40, -55);
    if (tooClose(stars, x, y, 128) || Math.abs(x) < 64 || Math.abs(y) < 64) continue;
    // mirrored copies must not crowd each other
    if (Math.abs(x) * 2 < 128 || Math.abs(y) * 2 < 128) continue;
    const size = sizeRoll(rng);
    const far = Math.hypot(x - hx, y - hy) / 900;
    add(x, y, size, garrisonFor(rng, size, far));
    n++;
  }
  // a pair of contested stars on the long axis between neighbours
  if (rng.chance(0.6)) {
    const x = rng.range(-W / 2 + 150, -200);
    if (!tooClose(stars, x, 0, 128)) stars.push(star(x, 0, 2, Math.round(rng.range(16, 26))), star(-x, 0, 2, Math.round(rng.range(16, 26))));
  }
  return { stars };
}

// 3, 5, 6 sides: rotational symmetry on a disk.
function genRotational(rng, N) {
  const R = 380 + 75 * N;
  const th0 = -Math.PI / 2 + rng.range(-0.3, 0.3);
  const wedge = Math.PI * 2 / N;
  const stars = [];
  const rotAdd = (r, a, size, g, isHome) => {
    for (let i = 0; i < N; i++) {
      const aa = a + i * wedge;
      const x = Math.cos(aa) * r, y = Math.sin(aa) * r;
      stars.push(isHome ? home(x, y, i + 1) : star(x, y, size, g));
    }
  };
  const okRot = (r, a, d) => {
    for (let i = 0; i < N; i++) {
      const aa = a + i * wedge, x = Math.cos(aa) * r, y = Math.sin(aa) * r;
      if (tooClose(stars, x, y, d)) return false;
      if (i > 0 && Math.hypot(x - Math.cos(a) * r, y - Math.sin(a) * r) < d) return false;
    }
    return true;
  };
  const hr = R * 0.8;
  rotAdd(hr, th0, 3, 0, true);
  const hx = Math.cos(th0) * hr, hy = Math.sin(th0) * hr;
  for (let k = 0; k < 2; k++) {
    for (let t = 0; t < 200; t++) {
      const a = rng.range(0, Math.PI * 2), rr = rng.range(145, 200);
      const x = hx + Math.cos(a) * rr, y = hy + Math.sin(a) * rr;
      const r = Math.hypot(x, y), aa = Math.atan2(y, x);
      if (r > R) continue;
      if (!okRot(r, aa, 125)) continue;
      rotAdd(r, aa, 1 + (k && rng.chance(0.4) ? 1 : 0), Math.round(rng.range(6, 11)));
      break;
    }
  }
  if (rng.chance(0.75)) stars.push(star(0, 0, 3, Math.round(rng.range(40, 60))));
  const want = N >= 6 ? 2 + rng.int(2) : 3 + rng.int(2);
  for (let t = 0, n = 0; t < 3000 && n < want; t++) {
    const r = rng.range(R * 0.22, R), a = th0 + rng.range(-wedge / 2, wedge / 2);
    if (!okRot(r, a, 128)) continue;
    const size = sizeRoll(rng);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const far = Math.hypot(x - hx, y - hy) / 900;
    rotAdd(r, a, size, garrisonFor(rng, size, far));
    n++;
  }
  return { stars };
}

// ---------------- hand-made maps ----------------
function pointSym(list, homes) {
  const stars = [];
  for (const [x, y, size, g] of list) {
    stars.push(star(x, y, size, g));
    if (x !== 0 || y !== 0) stars.push(star(-x, -y, size, g));
  }
  stars.unshift(home(homes[0], homes[1], 1), home(-homes[0], -homes[1], 2));
  return stars;
}
function rotSym(N, list, homeR, a0 = -Math.PI / 2, centre = null) {
  const stars = [];
  const w = Math.PI * 2 / N;
  for (let i = 0; i < N; i++) {
    const a = a0 + i * w;
    stars.push(home(Math.cos(a) * homeR, Math.sin(a) * homeR, i + 1));
  }
  for (const [r, da, size, g] of list) {
    for (let i = 0; i < N; i++) {
      const a = a0 + i * w + da;
      stars.push(star(Math.cos(a) * r, Math.sin(a) * r, size, g));
    }
  }
  if (centre) stars.push(star(0, 0, centre[0], centre[1]));
  return stars;
}
function mirror4(list, homeXY) {
  const stars = [];
  const [hx, hy] = homeXY;
  [[hx, hy], [-hx, hy], [hx, -hy], [-hx, -hy]].forEach(([x, y], i) => stars.push(home(x, y, i + 1)));
  for (const [x, y, size, g] of list) {
    const pts = new Set();
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const key = `${x * sx},${y * sy}`;
      if (pts.has(key)) continue; pts.add(key);
      stars.push(star(x * sx, y * sy, size, g));
    }
  }
  return stars;
}

export const HAND_MAPS = [
  {
    key: 'bridge', name: 'The Bridge', players: 2,
    idea: 'Two clusters and one great star between them. Whoever holds the bridge sees every attack coming — and pays for it.',
    build: () => pointSym([
      [-520, -175, 1, 7], [-520, 175, 1, 9], [-700, -260, 2, 14], [-690, 250, 2, 16], [-380, 0, 2, 18],
      [-230, -300, 1, 12], [-230, 300, 1, 12], [0, 0, 3, 46],
    ], [-660, 0]),
  },
  {
    key: 'crown', name: 'Crown', players: 3,
    idea: 'A heavy crown jewel in the middle, ringed by cheap stars. Rush it and your neighbours eat your home; ignore it and someone else gets rich.',
    build: () => rotSym(3, [
      [430, 0.42, 1, 8], [430, -0.42, 1, 9], [610, 0.5, 2, 16],
      [200, Math.PI / 3, 1, 10], [200, 0, 1, 12],
    ], 560, -Math.PI / 2, [3, 70]),
  },
  {
    key: 'islands', name: 'Archipelago', players: 4,
    idea: 'Four rich islands across wide dark water. Every attack is seen long before it lands, so timing beats size.',
    build: () => mirror4([
      [-560, -220, 1, 8], [-430, -330, 1, 8], [-420, -190, 2, 14], [-660, -150, 2, 16],
      [-180, -120, 2, 22], [0, -360, 1, 16], [-300, 0, 1, 14],
    ], [-600, -350]),
  },
  {
    key: 'spiral', name: 'Pinwheel', players: 6,
    idea: 'Six arms curl inward. Your arm points straight at your neighbour’s flank — and theirs at yours.',
    build: () => rotSym(6, [
      [640, 0.38, 1, 7], [520, 0.62, 1, 10], [400, 0.82, 2, 16], [270, 0.98, 1, 14],
    ], 760, -Math.PI / 2, [3, 60]),
  },
  {
    key: 'gauntlet', name: 'Gauntlet', players: 2,
    idea: 'A long corridor of beads. No flanks, only a front line — so the stars behind it are where you get stronger.',
    build: () => pointSym([
      [-560, 0, 2, 12], [-440, -150, 1, 8], [-440, 150, 1, 8], [-300, 0, 2, 20], [-160, -150, 1, 14], [-160, 150, 1, 14],
      [0, 0, 3, 36], [-640, -190, 1, 10], [-640, 190, 1, 10],
    ], [-760, 0]),
  },
  {
    key: 'dust', name: 'Dust', players: 5,
    idea: 'Dozens of tiny cheap stars and nothing big. A pure tempo race: whoever spreads fastest without getting thin wins.',
    build: () => rotSym(5, [
      [520, 0.3, 1, 5], [520, -0.3, 1, 5], [400, 0.0, 1, 7], [300, 0.36, 1, 8], [430, 0.62, 1, 8], [180, 0.0, 1, 10], [650, 0.62, 1, 8],
    ], 660, -Math.PI / 2, [2, 30]),
  },
];

export function handMap(key) {
  const def = HAND_MAPS.find((m) => m.key === key) || HAND_MAPS[0];
  const map = { stars: def.build(), players: def.players, seed: def.key, name: def.name, idea: def.idea, key: def.key };
  return finish(map);
}
