// MURMUR — maps. Seeded, symmetric generation for 2..6 sides, and hand-designed maps.
import { mulberry32 } from './sim.js';

const W = 1600, H = 900, CX = 800, CY = 450;
const S = 0, M = 1, L = 2;

function far(list, x, y, min) {
  for (const s of list) { const dx = s.x - x, dy = s.y - y; if (dx * dx + dy * dy < min * min) return false; }
  return true;
}
function inBounds(x, y, m) { return x >= m && x <= W - m && y >= m && y <= H - m; }

// images of a point under the symmetry group for n sides
function images(n, x, y) {
  if (n === 2) return [[x, y], [W - x, H - y]];
  if (n === 4) return [[x, y], [W - x, y], [W - x, H - y], [x, H - y]];
  const out = [];
  const dx = x - CX, dy = y - CY;
  for (let k = 0; k < n; k++) {
    const a = k * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a);
    out.push([CX + dx * c - dy * s, CY + dx * s + dy * c]);
  }
  return out;
}

// Which way each star's swarm turns. It has to respect the map's symmetry or one seat gets a (measurable) edge:
// rotations keep handedness, mirrors flip it.
function spin(n, stars) {
  for (const s of stars) s.dir = n === 4 && ((s.x < CX) !== (s.y < CY)) ? -1 : 1;
}

function pickSize(rng) { const v = rng(); return v < 0.5 ? S : v < 0.87 ? M : L; }

export function generateMap(seed, sides) {
  sides = Math.max(2, Math.min(6, sides | 0));
  const rng = mulberry32((seed * 2654435761) >>> 0 ^ (sides * 97));
  const stars = [];
  const minD = sides >= 5 ? 112 : 128, margin = 62;
  const per = sides === 2 ? 6 + ((rng() * 3) | 0) : sides === 3 ? 5 + ((rng() * 2) | 0) : sides === 4 ? 4 + ((rng() * 2) | 0) : sides === 5 ? 4 : 3 + ((rng() * 2) | 0);
  const rot = sides !== 2 && sides !== 4;
  const RMAX = 392;
  // home
  let hx, hy;
  if (sides === 2) { hx = 150 + rng() * 170; hy = 170 + rng() * 560; }
  else if (sides === 4) { hx = 150 + rng() * 150; hy = 130 + rng() * 110; }
  else { const a = rng() * 6.283, r = 300 + rng() * 70; hx = CX + Math.cos(a) * r; hy = CY + Math.sin(a) * r; }
  images(sides, hx, hy).forEach((p, k) => stars.push({ x: p[0], y: p[1], size: L, owner: k, units: 30 }));
  // centre star sometimes
  if (rng() < 0.6) stars.push({ x: CX, y: CY, size: rng() < 0.5 ? L : M, owner: -1 });
  // two guaranteed near neighbours for each home (so the opening is never starved)
  let tries = 0, placed = 0, near = 0;
  while (placed < per && tries < 4000) {
    tries++;
    let x, y;
    if (near < 2) {
      const a = rng() * 6.283, r = 135 + rng() * 80;
      x = hx + Math.cos(a) * r; y = hy + Math.sin(a) * r;
    } else if (rot) {
      const a = rng() * 6.283, r = 60 + Math.sqrt(rng()) * (RMAX - 60);
      x = CX + Math.cos(a) * r; y = CY + Math.sin(a) * r;
    } else if (sides === 2) { x = margin + rng() * (W - 2 * margin); y = margin + rng() * (H - 2 * margin); }
    else { x = margin + rng() * (CX - margin - minD / 2); y = margin + rng() * (CY - margin - minD / 2); }
    if (!inBounds(x, y, margin)) continue;
    if (rot) { const dx = x - CX, dy = y - CY; if (dx * dx + dy * dy > RMAX * RMAX) continue; }
    const im = images(sides, x, y);
    // images must not crowd each other or existing stars
    let ok = true;
    for (let a = 0; a < im.length && ok; a++) {
      if (!far(stars, im[a][0], im[a][1], minD)) ok = false;
      for (let b = a + 1; b < im.length && ok; b++) {
        const dx = im[a][0] - im[b][0], dy = im[a][1] - im[b][1];
        if (dx * dx + dy * dy < minD * minD) ok = false;
      }
    }
    if (!ok) continue;
    const size = near < 2 ? (near === 0 ? S : M) : pickSize(rng);
    for (const p of im) stars.push({ x: p[0], y: p[1], size, owner: -1 });
    placed++; if (near < 2) near++;
  }
  spin(sides, stars);
  return { name: 'Seed ' + seed, idea: 'Generated, symmetric', W, H, sides, stars, seed };
}

// ---------- hand-designed maps ----------
function sym(n, list) {
  const out = [];
  for (const s of list) {
    if (s.c) { out.push({ x: s.x, y: s.y, size: s.size, owner: -1 }); continue; }
    images(n, s.x, s.y).forEach((p, k) => out.push({ x: p[0], y: p[1], size: s.size, owner: s.home ? k : -1, units: s.home ? 30 : undefined, level: s.level }));
  }
  return out;
}
function polar(r, deg) { const a = deg * Math.PI / 180; return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r }; }

export const DESIGNED = [
  {
    id: 'narrows', name: 'The Narrows', sides: 2,
    idea: 'One road, and everything meets at the rich star in the middle. Far off the road each side has one quiet star that nobody is watching.',
    build: () => sym(2, [
      { x: 170, y: 450, size: L, home: 1 },
      { x: 330, y: 330, size: S }, { x: 330, y: 570, size: S },
      { x: 500, y: 450, size: M },
      { x: 650, y: 380, size: S },
      { x: 800, y: 450, size: L, c: 1 },
      { x: 420, y: 790, size: M },    // the quiet star, off the road
    ]),
  },
  {
    id: 'tworivers', name: 'Two Rivers', sides: 2,
    idea: 'Two lanes, far apart. You cannot be strong in both; show strength in one and strike in the other.',
    build: () => sym(2, [
      { x: 160, y: 450, size: L, home: 1 },
      { x: 300, y: 190, size: M }, { x: 300, y: 710, size: M },
      { x: 520, y: 120, size: S }, { x: 520, y: 780, size: S },
      { x: 720, y: 150, size: M }, { x: 720, y: 750, size: S },
      { x: 420, y: 450, size: S },
    ]),
  },
  {
    id: 'longdark', name: 'The Long Dark', sides: 2,
    idea: 'Rich homes, a wide empty gap, two small stepping stones. A strike takes a long time to arrive and everybody sees it coming.',
    build: () => sym(2, [
      { x: 150, y: 450, size: L, home: 1 },
      { x: 150, y: 250, size: M }, { x: 150, y: 650, size: M },
      { x: 330, y: 350, size: L }, { x: 330, y: 560, size: S },
      { x: 300, y: 130, size: S }, { x: 300, y: 770, size: S },
      { x: 700, y: 240, size: S },
    ]),
  },
  {
    id: 'crown', name: 'The Crown', sides: 3,
    idea: 'Three sides around three jewels. Whoever reaches for the crown turns their back on two neighbours.',
    build: () => sym(3, [
      { ...polar(370, -90), size: L, home: 1 },
      { ...polar(385, -62), size: S }, { ...polar(385, -118), size: S },
      { ...polar(250, -90), size: M },
      { ...polar(300, -30), size: M },
      { ...polar(95, -30), size: L },
    ]),
  },
  {
    id: 'crossroads', name: 'Crossroads', sides: 4,
    idea: 'A safe pocket in each corner and four gates between neighbours. The crossroads star pays the most and can be hit from everywhere.',
    build: () => sym(4, [
      { x: 150, y: 130, size: L, home: 1 },
      { x: 330, y: 110, size: S }, { x: 140, y: 310, size: S },
      { x: 360, y: 290, size: M },
      { x: 560, y: 180, size: S },
      { x: 800, y: 130, size: M, c: 1 }, { x: 800, y: 770, size: M, c: 1 },
      { x: 250, y: 450, size: M, c: 1 }, { x: 1350, y: 450, size: M, c: 1 },
      { x: 600, y: 400, size: S },
      { x: 800, y: 450, size: L, c: 1 },
    ]),
  },
  {
    id: 'wheel', name: 'The Wheel', sides: 6,
    idea: 'Six sides on a rim with a neighbour at each shoulder and a hub everyone can reach. Watch who is fighting whom.',
    build: () => sym(6, [
      { ...polar(375, -90), size: L, home: 1 },
      { ...polar(385, -60), size: S },
      { ...polar(250, -90), size: M },
      { ...polar(210, -60), size: S },
      { ...polar(110, -90), size: S },
      { x: CX, y: CY, size: L, c: 1 },
    ]),
  },
  {
    id: 'pinwheel', name: 'Pinwheel', sides: 5,
    idea: 'Five arms that curl toward the next side’s back. Your easiest prey is not the one who preys on you.',
    build: () => sym(5, [
      { ...polar(360, -90), size: L, home: 1 },
      { ...polar(385, -66), size: S },
      { ...polar(270, -70), size: M },
      { ...polar(245, -40), size: S },
      { ...polar(130, -60), size: M },
      { x: CX, y: CY, size: M, c: 1 },
    ]),
  },
];

export function designedMap(id) {
  const d = DESIGNED.find(m => m.id === id) || DESIGNED[0];
  const stars = d.build(); spin(d.sides, stars);
  return { name: d.name, idea: d.idea, id: d.id, W, H, sides: d.sides, stars };
}
