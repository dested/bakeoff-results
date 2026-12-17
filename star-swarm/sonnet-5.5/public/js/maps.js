// Maps: a seeded generator for 2..6 sides and hand-designed maps. All maps are built from a symmetry
// group, so every side sees exactly the same surroundings (rotations / reflections are isometries).
import { makeRng } from './rng.js';

export const W = 1600, H = 900;

// ---- symmetry groups: arrays of point transforms (first is identity) ----
function groupFor(kind, n) {
  const cx = W / 2, cy = H / 2;
  if (kind === 'rot') {
    const g = [];
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a);
      g.push((x, y) => { const dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; });
    }
    return g;
  }
  if (kind === 'flipx') return [(x, y) => [x, y], (x, y) => [W - x, y]];
  if (kind === 'rot180') return [(x, y) => [x, y], (x, y) => [W - x, H - y]];
  if (kind === 'quad') return [(x, y) => [x, y], (x, y) => [W - x, y], (x, y) => [W - x, H - y], (x, y) => [x, H - y]];
  throw new Error('bad group ' + kind);
}

// snap points that are almost on a mirror axis / the centre exactly onto it, so images never merge sloppily
function snap(kind, p) {
  const cx = W / 2, cy = H / 2;
  if (kind === 'flipx' || kind === 'quad') { if (Math.abs(p[0] - cx) < 14) p[0] = cx; }
  if (kind === 'quad') { if (Math.abs(p[1] - cy) < 14) p[1] = cy; }
  if (kind === 'rot' || kind === 'rot180') { if (Math.hypot(p[0] - cx, p[1] - cy) < 14) { p[0] = cx; p[1] = cy; } }
  return p;
}

function images(group, x, y) {
  const out = [];
  for (const f of group) {
    const p = f(x, y);
    if (!out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3)) out.push(p);
  }
  return out;
}

// Build a map from base stars. base: [{x,y,level,guard,home}] ; group images are all generated.
// The home star's images are assigned to sides 0..n-1 in group order.
export function buildFromBase(name, sides, kind, base, extra = {}) {
  const group = groupFor(kind, sides);
  const stars = [];
  const homeBase = base.find((b) => b.home);
  const homes = images(group, homeBase.x, homeBase.y);
  if (homes.length !== sides) throw new Error(`${name}: home images ${homes.length} != sides ${sides}`);
  homes.forEach((p, i) => stars.push({ x: p[0], y: p[1], level: 2, owner: i, units: 30 }));
  for (const b of base) {
    if (b.home) continue;
    for (const p of images(group, b.x, b.y)) stars.push({ x: p[0], y: p[1], level: b.level || 1, owner: -1, guard: b.guard || 0 });
  }
  return { id: extra.id, name, idea: extra.idea || '', w: W, h: H, sides, stars, symmetry: kind };
}

// ---------- generated maps ----------
function kindFor(n, rng) {
  if (n === 2) return rng() < 0.5 ? 'rot180' : 'flipx';
  if (n === 4) return 'quad';
  return 'rot';
}

// region in which base points may be generated (a fundamental domain, loosely)
function randomPoint(kind, n, rng) {
  const cx = W / 2, cy = H / 2;
  if (kind === 'rot') {
    const R = 400;
    const a = rng() * (2 * Math.PI / n), r = Math.sqrt(rng()) * R;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  }
  if (kind === 'quad') return [90 + rng() * (W / 2 - 90), 80 + rng() * (H / 2 - 80)];
  if (kind === 'flipx') return [90 + rng() * (W / 2 - 90), 80 + rng() * (H - 160)];
  return [90 + rng() * (W - 180), 80 + rng() * (H - 160)];
}

export function genMap(seed, sides) {
  sides = Math.max(2, Math.min(6, sides | 0));
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = makeRng(`map:${seed}:${sides}:${attempt}`);
    const kind = kindFor(sides, rng);
    const group = groupFor(kind, sides);
    const placed = []; // all stars (x,y,r)
    const minGap = 64;
    const fits = (pts, r, stars) => {
      for (const p of pts) {
        if (p[0] < 70 || p[0] > W - 70 || p[1] < 60 || p[1] > H - 60) return false;
        if (kind === 'rot' && Math.hypot(p[0] - W / 2, p[1] - H / 2) > 420) return false;
        for (const q of stars) if (Math.hypot(p[0] - q.x, p[1] - q.y) < r + q.r + minGap) return false;
      }
      // images vs one another
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++)
        if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 2 * r + minGap) return false;
      return true;
    };
    // homes
    let home = null;
    for (let t = 0; t < 400 && !home; t++) {
      let p;
      if (kind === 'rot') { const a = rng() * 0.3 - 0.15, r = 300 + rng() * 100; p = [W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r]; if (sides === 2) p = [W / 2 + 300 + rng() * 300, H / 2 + (rng() - 0.5) * 300]; }
      else if (kind === 'quad') p = [180 + rng() * 260, 150 + rng() * 150];
      else if (kind === 'flipx') p = [150 + rng() * 250, 200 + rng() * 500];
      else p = [150 + rng() * 300, 200 + rng() * 500];
      const imgs = images(group, p[0], p[1]);
      if (imgs.length === sides && fits(imgs, 23, [])) home = p;
    }
    if (!home) continue;
    const homeImgs = images(group, home[0], home[1]);
    homeImgs.forEach((p) => placed.push({ x: p[0], y: p[1], r: 23 }));
    const base = [{ x: home[0], y: home[1], home: true }];
    const totalTarget = [0, 0, 15, 19, 23, 26, 29][sides] + rng.int(-1, 2);
    let count = 0;
    // guaranteed neighbours near home
    const nearHome = 2;
    for (let t = 0; t < 4000 && placed.length < totalTarget; t++) {
      let p;
      if (count < nearHome) {
        const a = rng() * Math.PI * 2, r = 150 + rng() * 140;
        p = [home[0] + Math.cos(a) * r, home[1] + Math.sin(a) * r];
      } else p = randomPoint(kind, sides, rng);
      const lvRoll = rng();
      const level = count < nearHome ? (rng() < 0.7 ? 1 : 2) : lvRoll < 0.5 ? 1 : lvRoll < 0.85 ? 2 : lvRoll < 0.97 ? 3 : 4;
      const r = [0, 17, 23, 30, 38][level];
      snap(kind, p);
      const imgs = images(group, p[0], p[1]);
      if (!fits(imgs, r, placed)) continue;
      const guard = count >= nearHome && level >= 2 && rng() < 0.45 ? [0, 0, 12, 24, 40][level] + rng.int(0, 8) : 0;
      imgs.forEach((q) => placed.push({ x: q[0], y: q[1], r }));
      base.push({ x: p[0], y: p[1], level, guard });
      count++;
    }
    if (placed.length < totalTarget - 3) continue;
    // fairness / connectivity: every star must have a neighbour within 330, homes within 300 of 2 stars
    const m = buildFromBase(`Seed ${seed}`, sides, kind, base, { id: 'gen' });
    if (!connected(m, 340)) continue;
    m.idea = 'Generated from the seed: every side sees the same surroundings (' + kind + ' symmetry).';
    m.seed = seed;
    return m;
  }
  // fallback: simple known-good map
  return HAND_MAPS[0].build(sides === 2 ? 2 : 2);
}

function connected(m, reach) {
  const st = m.stars;
  const seen = new Set([0]);
  const q = [0];
  while (q.length) {
    const a = q.pop();
    for (let b = 0; b < st.length; b++) {
      if (seen.has(b)) continue;
      if (Math.hypot(st[a].x - st[b].x, st[a].y - st[b].y) <= reach) { seen.add(b); q.push(b); }
    }
  }
  if (seen.size !== st.length) return false;
  // each home needs two stars within 330
  for (let h = 0; h < m.sides; h++) {
    let c = 0;
    for (let b = 0; b < st.length; b++) if (b !== h && Math.hypot(st[h].x - st[b].x, st[h].y - st[b].y) < 330) c++;
    if (c < 2) return false;
  }
  return true;
}

// polar coordinates around the centre, measured from the 'home' direction (home sits at the top)
const pol = (r, rel, extra = {}) => ({ x: W / 2 + r * Math.cos(((-90 + rel) * Math.PI) / 180), y: H / 2 + r * Math.sin(((-90 + rel) * Math.PI) / 180), ...extra });

// ---------- hand-designed maps ----------
// Each has a single idea. Coordinates are one fundamental piece; symmetry does the rest.
export const HAND_MAPS = [
  {
    id: 'twin-suns', name: 'Twin Suns', sides: [2],
    idea: 'Two giant guarded suns hang above and below the middle. Whoever takes both snowballs; whoever takes one must hold the other off.',
    build: () => buildFromBase('Twin Suns', 2, 'rot180', [
      { x: 230, y: 450, home: true },
      { x: 400, y: 250, level: 1 }, { x: 400, y: 650, level: 1 },
      { x: 560, y: 450, level: 2 },
      { x: 800, y: 215, level: 4, guard: 70 },
      { x: 640, y: 120, level: 1 }, { x: 330, y: 95, level: 1 },
    ], { id: 'twin-suns' }),
  },
  {
    id: 'long-road', name: 'The Long Road', sides: [2],
    idea: 'A causeway of small stars from one end to the other, with a few side pockets. A war of lanes: cut the road and the far end starves.',
    build: () => buildFromBase('The Long Road', 2, 'flipx', [
      { x: 120, y: 450, home: true },
      { x: 300, y: 450, level: 1 }, { x: 480, y: 450, level: 2 }, { x: 640, y: 450, level: 1 },
      { x: 360, y: 230, level: 2 }, { x: 360, y: 670, level: 2 },
      { x: 560, y: 150, level: 1, guard: 10 }, { x: 560, y: 750, level: 1, guard: 10 },
      { x: 800, y: 450, level: 3, guard: 35 },
    ], { id: 'long-road' }),
  },
  {
    id: 'triangle', name: 'Three Rivers', sides: [3],
    idea: 'Three homes in a ring; each one\'s richest nearby star sits right beside the next player. Hit your neighbour and the third profits.',
    build: () => buildFromBase('Three Rivers', 3, 'rot', [
      pol(365, 0, { home: true }),
      pol(300, 38, { level: 1 }), pol(300, 82, { level: 1 }),
      pol(345, 100, { level: 3, guard: 28 }),
      pol(190, 60, { level: 2, guard: 10 }),
      pol(0, 0, { level: 4, guard: 90 }),
    ], { id: 'triangle' }),
  },
  {
    id: 'four-corners', name: 'Four Corners', sides: [4],
    idea: 'Four homes, one in each corner, a bridge star between each neighbour pair and a guarded jewel in the middle. Nobody faces anyone across the board; everyone has two neighbours to fear.',
    build: () => buildFromBase('Four Corners', 4, 'quad', [
      { x: 170, y: 150, home: true },
      { x: 340, y: 260, level: 1 }, { x: 160, y: 330, level: 1 },
      { x: 420, y: 100, level: 1 },
      { x: 800, y: 110, level: 2, guard: 14 },
      { x: 580, y: 330, level: 2 },
      { x: 800, y: 450, level: 4, guard: 100 },
    ], { id: 'four-corners' }),
  },
  {
    id: 'hive', name: 'The Hive', sides: [6],
    idea: 'Six homes around a wheel. Each neighbour is one hop away; the hub in the centre is worth four stars and costs a hundred units to open.',
    build: () => buildFromBase('The Hive', 6, 'rot', [
      pol(380, 0, { home: true }),
      pol(315, 22, { level: 1 }), pol(315, 38, { level: 1 }),
      pol(230, 30, { level: 2, guard: 16 }),
      pol(230, 0, { level: 1 }),
      pol(0, 0, { level: 4, guard: 110 }),
    ], { id: 'hive' }),
  },
  {
    id: 'pinwheel', name: 'Pinwheel', sides: [5],
    idea: 'Spiral arms: each home sits at the tip of an arm of ever-larger stars that curls toward the centre — and into the neighbour\'s arm. Rich ground is always near someone else.',
    build: () => buildFromBase('Pinwheel', 5, 'rot', [
      pol(375, 0, { home: true }),
      pol(305, 13, { level: 1 }), pol(240, 29, { level: 1 }),
      pol(172, 50, { level: 2, guard: 10 }),
      pol(335, 52, { level: 1 }),
      pol(250, 70, { level: 3, guard: 40 }),
      pol(0, 0, { level: 4, guard: 80 }),
    ], { id: 'pinwheel' }),
  },
  {
    id: 'hourglass', name: 'Hourglass', sides: [2],
    idea: 'Each home is wrapped in a rich cluster of its own, but the only way across is a narrow neck of small stars. Turtle and grow, or rush the neck before they\'re ready.',
    build: () => buildFromBase('Hourglass', 2, 'flipx', [
      { x: 160, y: 450, home: true },
      { x: 150, y: 270, level: 2 }, { x: 150, y: 640, level: 2 },
      { x: 330, y: 350, level: 3, guard: 30 }, { x: 330, y: 560, level: 1 },
      { x: 330, y: 150, level: 1 }, { x: 330, y: 760, level: 1 },
      { x: 560, y: 450, level: 1 },
      { x: 740, y: 330, level: 2, guard: 20 }, { x: 740, y: 570, level: 2, guard: 20 },
    ], { id: 'hourglass' }),
  },
];

export function listMaps() {
  return HAND_MAPS.map((m) => ({ id: m.id, name: m.name, idea: m.idea, sides: m.sides }));
}
export function handMap(id) {
  const m = HAND_MAPS.find((h) => h.id === id);
  return m ? m.build() : null;
}
