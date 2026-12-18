import { CENTER_X, CENTER_Y, WORLD_W, WORLD_H } from './constants.js';
import { RNG, hashSeed } from './rng.js';

const TAU = Math.PI * 2;
const rad = (deg) => (deg * Math.PI) / 180;
const round2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function star(o) {
  return {
    x: 0,
    y: 0,
    r: 28,
    cap: 100,
    prod: 1.1,
    owner: -1,
    units: 10,
    ...o,
  };
}

function finalize(def) {
  const rng = new RNG(hashSeed(`${def.id}:${def.seed ?? 0}:finish`));
  const stars = def.stars.map((s, i) => ({
    ...s,
    id: i,
    x: Math.round(s.x * 10) / 10,
    y: Math.round(s.y * 10) / 10,
    units: Math.round(s.units),
    phase: rng.range(0, TAU),
    tilt: rng.range(-0.6, 0.6),
  }));
  return { ...def, stars };
}

export function validateMap(map) {
  const stars = map.stars;
  const errors = [];
  for (const s of stars) {
    if (s.x < s.r + 6 || s.x > WORLD_W - s.r - 6 || s.y < s.r + 6 || s.y > WORLD_H - s.r - 6) {
      errors.push(`star ${s.id} out of bounds (${s.x},${s.y})`);
    }
  }
  let minGap = Infinity;
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      const a = stars[i];
      const b = stars[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const gap = d - a.r - b.r;
      if (gap < minGap) minGap = gap;
      if (gap < 18) errors.push(`stars ${i},${j} too close: gap ${gap.toFixed(1)}`);
    }
  }
  return { ok: errors.length === 0, errors, minGap };
}

const NAME_A = [
  'Velvet', 'Quiet', 'Amber', 'Hollow', 'Silver', 'Wandering', 'Pale', 'Distant',
  'Gentle', 'Hidden', 'Golden', 'Drifting', 'Lucid', 'Fading', 'Northern', 'Glass',
];
const NAME_B = [
  'Wreath', 'Lattice', 'Orrery', 'Mirage', 'Chorus', 'Garden', 'Tide', 'Lanterns',
  'Atlas', 'Mosaic', 'Rosary', 'Meridian', 'Vigil', 'Aviary', 'Current', 'Reliquary',
];

function addCircleOrbit(stars, n, R, theta0, radius, data, sideBase = 0) {
  for (let k = 0; k < n; k++) {
    const a = theta0 + (TAU * k) / n;
    stars.push({
      x: CENTER_X + R * Math.cos(a),
      y: CENTER_Y + R * Math.sin(a),
      r: radius,
      ...(typeof data === 'function' ? data(k) : data),
    });
  }
}

function genRadial(rng, n) {
  const stars = [];
  const homeR = n === 3 ? rng.range(328, 346) : n === 5 ? rng.range(336, 352) : rng.range(350, 360);
  const homeTheta = rng.range(0, TAU);
  const home = { cap: 112, prod: 1.2, units: 40 };
  addCircleOrbit(stars, n, homeR, homeTheta, 34, (k) => ({ ...home, owner: k }));

  const bands =
    n === 3
      ? [
          [homeR - 88, homeR - 42],
          [262, 312],
          [192, 240],
          [128, 158],
        ]
      : n === 5
        ? [
            [homeR - 72, homeR - 36],
            [204, 244],
            [130, 158],
          ]
        : [
            [homeR - 58, homeR - 34],
            [196, 232],
            [130, 155],
          ];

  for (const [rLo, rHi] of bands) {
    let placed = null;
    for (let attempt = 0; attempt < 600 && !placed; attempt++) {
      const R = rng.range(rLo, rHi);
      const th = rng.range(0, TAU);
      const f = clamp(1 - R / 380, 0, 1);
      const radius = 24 + Math.round(f * 4 + rng.range(0, 1.4));
      const cand = [];
      for (let k = 0; k < n; k++) {
        const a = th + (TAU * k) / n;
        cand.push({ x: CENTER_X + R * Math.cos(a), y: CENTER_Y + R * Math.sin(a), r: radius });
      }
      let ok = true;
      for (const c of cand) {
        if (c.x < c.r + 16 || c.x > WORLD_W - c.r - 16 || c.y < c.r + 16 || c.y > WORLD_H - c.r - 16) ok = false;
        if (Math.hypot(c.x - CENTER_X, c.y - CENTER_Y) < 42 + c.r + 36) ok = false;
        for (const s of stars) {
          if (Math.hypot(c.x - s.x, c.y - s.y) < c.r + s.r + 30) ok = false;
        }
      }
      if (ok) placed = { R, th, radius, f };
    }
    if (!placed) {
      // Deterministic fallback scan; should never be needed for the bands above.
      outer: for (let ri = 0; ri <= 12; ri++) {
        for (let ti = 0; ti < 48; ti++) {
          const R = rLo + ((rHi - rLo) * ri) / 12;
          const th = homeTheta + (ti * 0.11) / 1;
          const radius = 26;
          let ok = true;
          for (let k = 0; k < n; k++) {
            const a = th + (TAU * k) / n;
            const c = { x: CENTER_X + R * Math.cos(a), y: CENTER_Y + R * Math.sin(a), r: radius };
            if (Math.hypot(c.x - CENTER_X, c.y - CENTER_Y) < 42 + c.r + 30) ok = false;
            for (const s of stars) if (Math.hypot(c.x - s.x, c.y - s.y) < c.r + s.r + 26) ok = false;
          }
          if (ok) {
            placed = { R, th, radius, f: clamp(1 - R / 380, 0, 1) };
            break outer;
          }
        }
      }
    }
    if (!placed) placed = { R: (rLo + rHi) / 2, th: rng.range(0, TAU), radius: 26, f: 0.3 };
    const { f } = placed;
    addCircleOrbit(stars, n, placed.R, placed.th, placed.radius, {
      cap: Math.round(88 + 14 * f + rng.int(0, 5)),
      prod: round2(1.0 + 0.16 * f + rng.range(0, 0.04)),
      units: Math.round(11 + 17 * f + rng.int(0, 4)),
    });
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 162, prod: 1.65, units: rng.int(48, 58) }));
  return stars;
}

function genMirror(rng) {
  const stars = [];
  const pts = [];
  const tryPlace = (isHome) => {
    for (let attempt = 0; attempt < 900; attempt++) {
      let x, y, r;
      if (isHome) {
        x = rng.range(175, 285);
        y = rng.range(285, 615);
        r = 34;
      } else {
        x = rng.range(145, 705);
        y = rng.range(95, 805);
        r = rng.range(24, 30);
      }
      const c = { x, y, r };
      const m = { x: WORLD_W - x, y: WORLD_H - y, r };
      if (c.x > WORLD_W - c.r - 20 || c.y > WORLD_H - c.r - 20) continue;
      if (Math.hypot(x - CENTER_X, y - CENTER_Y) < r + 42 + 46) continue;
      if (Math.hypot(m.x - CENTER_X, m.y - CENTER_Y) < r + 42 + 46) continue;
      if (Math.hypot(c.x - m.x, c.y - m.y) < r * 2 + 110) continue;
      if (isHome) {
        // Keep the home near the horizontal middle so lanes have room to breathe.
        if (Math.abs(y - 450) > 175) continue;
      } else {
        // Do not hug the home; leave a readable first hop.
        if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < 150)) continue;
      }
      let ok = true;
      for (const s of pts) {
        if (Math.hypot(s.x - x, s.y - y) < s.r + r + 34) ok = false;
        if (Math.hypot(s.x - m.x, s.y - m.y) < s.r + r + 34) ok = false;
      }
      if (!ok) continue;
      return c;
    }
    return null;
  };
  const homes = tryPlace(true);
  const homeC = homes || { x: 225, y: 450, r: 34 };
  for (let k = 0; k < 2; k++) {
    const a = k === 0 ? homeC : { x: WORLD_W - homeC.x, y: WORLD_H - homeC.y, r: homeC.r };
    stars.push(star({ x: a.x, y: a.y, r: 34, cap: 112, prod: 1.2, units: 40, owner: k }));
    pts.push(a);
  }
  for (let j = 0; j < 7; j++) {
    const base = tryPlace(false);
    if (!base) {
      // Safe fallback that still respects 180-degree fairness.
      let found = null;
      for (let gx = 160; gx <= 690 && !found; gx += 38) {
        for (let gy = 110; gy <= 800 && !found; gy += 38) {
          const r = 26;
          const m = { x: WORLD_W - gx, y: WORLD_H - gy, r };
          let ok = Math.hypot(gx - CENTER_X, gy - CENTER_Y) >= r + 90;
          for (const s of pts) {
            if (Math.hypot(s.x - gx, s.y - gy) < s.r + r + 34) ok = false;
            if (Math.hypot(s.x - m.x, s.y - m.y) < s.r + r + 34) ok = false;
          }
          if (ok) found = { x: gx, y: gy, r };
        }
      }
      if (!found) continue;
      const a = found;
      const b = { x: WORLD_W - a.x, y: WORLD_H - a.y, r: a.r };
      const d = Math.hypot(a.x - CENTER_X, a.y - CENTER_Y);
      const f = clamp(1 - d / 760, 0, 1);
      const data = {
        r: a.r,
        cap: Math.round(86 + 16 * f + rng.int(0, 5)),
        prod: round2(0.99 + 0.18 * f + rng.range(0, 0.04)),
        units: Math.round(11 + 17 * f + rng.int(0, 4)),
      };
      stars.push(star({ ...a, ...data }));
      stars.push(star({ ...b, ...data }));
      pts.push(a, b);
      continue;
    }
    const mirror = { x: WORLD_W - base.x, y: WORLD_H - base.y, r: base.r };
    const d = Math.hypot(base.x - CENTER_X, base.y - CENTER_Y);
    const f = clamp(1 - d / 760, 0, 1);
    const data = {
      r: base.r,
      cap: Math.round(86 + 16 * f + rng.int(0, 5)),
      prod: round2(0.99 + 0.18 * f + rng.range(0, 0.04)),
      units: Math.round(11 + 17 * f + rng.int(0, 4)),
    };
    stars.push(star({ ...base, ...data }));
    stars.push(star({ ...mirror, ...data }));
    pts.push(base, mirror);
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 165, prod: 1.62, units: rng.int(46, 60) }));
  return stars;
}

function genRect(rng) {
  const stars = [];
  const rect = (a, b, data) => {
    const corners = [
      { x: CENTER_X - a, y: CENTER_Y - b },
      { x: CENTER_X + a, y: CENTER_Y - b },
      { x: CENTER_X + a, y: CENTER_Y + b },
      { x: CENTER_X - a, y: CENTER_Y + b },
    ];
    for (let k = 0; k < 4; k++) stars.push(star({ ...corners[k], ...(typeof data === 'function' ? data(k) : data) }));
    return corners;
  };
  const ha = rng.range(495, 560);
  const hb = rng.range(295, 340);
  rect(ha, hb, (k) => ({ r: 34, cap: 112, prod: 1.2, units: 40, owner: k }));

  const bands = [
    [392 + rng.range(-16, 16), 232 + rng.range(-10, 10), 26],
    [602 + rng.range(-14, 14), 120 + rng.range(-16, 16), 26],
    [272 + rng.range(-14, 14), 156 + rng.range(-10, 10), 29],
    [134 + rng.range(-8, 8), 84 + rng.range(-6, 6), 27],
  ];
  for (const [a, b, r] of bands) {
    const corners = [
      { x: CENTER_X - a, y: CENTER_Y - b },
      { x: CENTER_X + a, y: CENTER_Y - b },
      { x: CENTER_X + a, y: CENTER_Y + b },
      { x: CENTER_X - a, y: CENTER_Y + b },
    ];
    const d = Math.hypot(a, b);
    const f = clamp(1 - d / 610, 0, 1);
    const data = {
      r,
      cap: Math.round(86 + 15 * f + rng.int(0, 5)),
      prod: round2(0.99 + 0.17 * f + rng.range(0, 0.04)),
      units: Math.round(11 + 16 * f + rng.int(0, 4)),
    };
    for (const c of corners) stars.push(star({ ...c, ...data }));
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 165, prod: 1.65, units: rng.int(50, 60) }));
  return stars;
}

export function seedMap(seed, sides) {
  const n = clamp(Math.round(sides), 2, 6);
  const root = new RNG(hashSeed(`map:${seed}:${n}`));
  const rng = new RNG(root.state);
  let stars;
  let shape;
  if (n === 2) {
    stars = genMirror(rng);
    shape = 'mirrored hourglass lanes';
  } else if (n === 4) {
    stars = genRect(rng);
    shape = 'four-cornered crossings';
  } else {
    stars = genRadial(rng, n);
    shape = `${n}-fold constellation`;
  }
  const name = `${NAME_A[root.int(0, NAME_A.length - 1)]} ${NAME_B[root.int(0, NAME_B.length - 1)]}`;
  return finalize({
    id: `seed-${n}-${String(seed)}`,
    name,
    idea: `A fair ${shape}, grown from seed “${seed}” for ${n} sides.`,
    source: 'seed',
    sides: n,
    seed: String(seed),
    stars,
  });
}

// ---------------------------------------------------------------------------
// Handcrafted maps. Each one is built around a single idea.
// ---------------------------------------------------------------------------

function handHourglass() {
  const stars = [];
  const pairs = [
    // x, y, owner0, units, r, cap, prod
    [190, 450, 0, 44, 34, 112, 1.2],
    [310, 290, -1, 14, 25, 88, 1.0],
    [310, 610, -1, 14, 25, 88, 1.0],
    [475, 450, -1, 26, 30, 104, 1.12],
    [620, 220, -1, 18, 27, 94, 1.06],
    [620, 680, -1, 18, 27, 94, 1.06],
    [700, 375, -1, 30, 29, 108, 1.15],
    [700, 525, -1, 30, 29, 108, 1.15],
  ];
  for (const [x, y, o, units, r, cap, prod] of pairs) {
    stars.push(star({ x, y, owner: o, units, r, cap, prod }));
    stars.push(star({ x: WORLD_W - x, y: WORLD_H - y, owner: o < 0 ? -1 : 1 - o, units, r, cap, prod }));
  }
  stars.push(star({ x: 800, y: 450, r: 42, cap: 165, prod: 1.68, units: 62 }));
  return stars;
}

function handCrownfall() {
  const stars = [];
  const orbits = [
    { R: 335, th: 90, ownerBase: true, units: 42, r: 34, cap: 112, prod: 1.2 },
    { R: 330, th: 150, units: 12, r: 24, cap: 86, prod: 1.0 },
    { R: 235, th: 90, units: 18, r: 27, cap: 94, prod: 1.05 },
    { R: 220, th: 30, units: 22, r: 28, cap: 100, prod: 1.08 },
    { R: 150, th: 330, units: 30, r: 29, cap: 110, prod: 1.14 },
  ];
  for (const o of orbits) {
    addCircleOrbit(stars, 3, o.R, rad(o.th), o.r, (k) => ({
      units: o.units,
      r: o.r,
      cap: o.cap,
      prod: o.prod,
      owner: o.ownerBase ? k : -1,
    }));
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 165, prod: 1.7, units: 58 }));
  return stars;
}

function handCrossroads() {
  const stars = [];
  const addRect = (a, b, data) => {
    const corners = [
      [CENTER_X - a, CENTER_Y - b],
      [CENTER_X + a, CENTER_Y - b],
      [CENTER_X + a, CENTER_Y + b],
      [CENTER_X - a, CENTER_Y + b],
    ];
    corners.forEach(([x, y], k) => stars.push(star({ x, y, ...(typeof data === 'function' ? data(k) : data) })));
  };
  addRect(505, 305, (k) => ({ owner: k, units: 42, r: 34, cap: 112, prod: 1.2 }));
  addRect(380, 225, { units: 14, r: 26, cap: 90, prod: 1.02 });
  addRect(275, 160, { units: 24, r: 29, cap: 100, prod: 1.1 });
  addRect(140, 85, { units: 26, r: 28, cap: 102, prod: 1.12 });
  addRect(585, 130, { units: 12, r: 24, cap: 86, prod: 1.0 });
  // Four arm stars on the cardinal axes.
  stars.push(star({ x: 800, y: 150, r: 31, cap: 118, prod: 1.24, units: 34 }));
  stars.push(star({ x: 800, y: 750, r: 31, cap: 118, prod: 1.24, units: 34 }));
  stars.push(star({ x: 430, y: 450, r: 30, cap: 112, prod: 1.2, units: 26 }));
  stars.push(star({ x: 1170, y: 450, r: 30, cap: 112, prod: 1.2, units: 26 }));
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 165, prod: 1.68, units: 56 }));
  return stars;
}

function handWreath() {
  const stars = [];
  const orbits = [
    { R: 340, th: 90, ownerBase: true, units: 42, r: 34, cap: 112, prod: 1.2 },
    { R: 345, th: 126, units: 14, r: 25, cap: 88, prod: 1.0 },
    { R: 230, th: 90, units: 22, r: 29, cap: 100, prod: 1.08 },
    { R: 160, th: 126, units: 30, r: 28, cap: 108, prod: 1.14 },
  ];
  for (const o of orbits) {
    addCircleOrbit(stars, 5, o.R, rad(o.th), o.r, (k) => ({
      units: o.units,
      r: o.r,
      cap: o.cap,
      prod: o.prod,
      owner: o.ownerBase ? k : -1,
    }));
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 43, cap: 165, prod: 1.66, units: 52 }));
  return stars;
}

function handHexad() {
  const stars = [];
  const orbits = [
    { R: 355, th: 0, ownerBase: true, units: 40, r: 34, cap: 112, prod: 1.2 },
    { R: 325, th: 30, units: 14, r: 26, cap: 90, prod: 1.02 },
    { R: 215, th: 0, units: 24, r: 29, cap: 102, prod: 1.1 },
    { R: 145, th: 30, units: 32, r: 28, cap: 110, prod: 1.16 },
  ];
  for (const o of orbits) {
    addCircleOrbit(stars, 6, o.R, rad(o.th), o.r, (k) => ({
      units: o.units,
      r: o.r,
      cap: o.cap,
      prod: o.prod,
      owner: o.ownerBase ? k : -1,
    }));
  }
  stars.push(star({ x: CENTER_X, y: CENTER_Y, r: 42, cap: 168, prod: 1.7, units: 54 }));
  return stars;
}

export const HAND_MAPS = [
  {
    id: 'hourglass',
    name: 'Hourglass',
    sides: 2,
    idea: 'Two gardens joined at a narrow waist. Whoever holds the middle holds both doors.',
    build: handHourglass,
  },
  {
    id: 'crownfall',
    name: 'Crownfall',
    sides: 3,
    idea: 'Three outer houses orbit one rich crown. The centre is worth a war; the outer flanks decide who can afford it.',
    build: handCrownfall,
  },
  {
    id: 'crossroads',
    name: 'Crossroads',
    sides: 4,
    idea: 'Four corner estates feed four cardinal roads that meet at a single bright prize.',
    build: handCrossroads,
  },
  {
    id: 'wreath',
    name: 'Wreath',
    sides: 5,
    idea: 'A five-petalled ring: quiet outer blooms hide a tight inner circle and a still, bright heart.',
    build: handWreath,
  },
  {
    id: 'hexad',
    name: 'Hexad',
    sides: 6,
    idea: 'Six houses on a hexagonal lattice, a honeycomb of stepping stones, and one hot core.',
    build: handHexad,
  },
];

export function handMap(id) {
  const def = HAND_MAPS.find((m) => m.id === id) || HAND_MAPS[0];
  return finalize({
    id: def.id,
    name: def.name,
    idea: def.idea,
    source: 'hand',
    sides: def.sides,
    seed: def.id,
    stars: def.build(),
  });
}

export function getMap({ seed = 'first-light', sides = 3, mapId = 'seed' } = {}) {
  if (mapId && mapId !== 'seed') {
    const hand = HAND_MAPS.find((m) => m.id === mapId);
    if (hand) return handMap(hand.id);
  }
  return seedMap(seed, sides);
}

export function listMaps() {
  return [
    { id: 'seed', name: 'Grown from seed', sides: null, idea: 'A fresh, fair constellation for any number of sides.' },
    ...HAND_MAPS.map((m) => ({ id: m.id, name: m.name, sides: m.sides, idea: m.idea })),
  ];
}
