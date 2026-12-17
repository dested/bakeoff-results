// Coordinates in the 1600 x 800 plane, followed by class, initial population and side.
export function dice(seed) {
  let a = 1779033703;
  for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 3432918353);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mirror = (nodes) => [
  ...nodes,
  ...nodes.map(([x, y, k, n, o]) => [1600 - x, 800 - y, k, n, o === undefined ? undefined : 1 - o]),
];
export const atlas = [
  {
    name: 'First Light',
    sides: 2,
    idea: 'Two fronts and one prize in the middle.',
    nodes: [
      ...mirror([
        [180, 455, 3, 350, 0],
        [415, 170, 2, 146, 0],
        [550, 610, 2, 76],
        [686, 177, 1, 38],
        [282, 673, 1, 45],
      ]),
      [800, 400, 3, 182],
    ],
  },
  {
    name: 'Undertow',
    sides: 2,
    idea: 'Cheap stars run along the edges. Circle behind your rival.',
    nodes: [
      ...mirror([
        [155, 390, 3, 410, 0],
        [345, 135, 1, 42],
        [615, 210, 2, 94],
        [365, 640, 2, 124],
        [735, 680, 1, 31],
        [565, 428, 1, 80],
      ]),
    ],
  },
  {
    name: 'The Divide',
    sides: 2,
    idea: 'A long crossing separates two rich banks. Time your invasion.',
    nodes: mirror([
      [170, 215, 3, 380, 0],
      [382, 560, 2, 128, 0],
      [175, 713, 1, 32],
      [525, 95, 2, 119],
      [205, 464, 1, 54],
      [550, 338, 3, 198],
    ]),
  },
  {
    name: 'Crownfall',
    sides: 3,
    idea: 'Three rivals share a crown of small, vulnerable stars.',
    nodes: [
      [192, 530, 3, 358, 0],
      [1408, 530, 3, 358, 1],
      [800, 85, 3, 358, 2],
      [430, 700, 2, 77],
      [1170, 700, 2, 77],
      [480, 123, 2, 77],
      [1120, 123, 2, 77],
      [414, 368, 1, 53],
      [1186, 368, 1, 53],
      [800, 435, 3, 194],
      [800, 710, 1, 41],
    ],
  },
  {
    name: 'Crossfire',
    sides: 4,
    idea: 'A fleet on either side. Keep a reserve for the second wave.',
    nodes: [
      [158, 170, 3, 360, 0],
      [490, 94, 2, 217, 0],
      [1442, 630, 3, 360, 1],
      [1110, 706, 2, 217, 1],
      [158, 630, 3, 360, 2],
      [490, 706, 2, 217, 2],
      [1442, 170, 3, 360, 3],
      [1110, 94, 2, 217, 3],
      [800, 400, 3, 205],
      [800, 110, 2, 91],
      [800, 690, 2, 91],
      [315, 400, 1, 54],
      [1285, 400, 1, 54],
      [565, 345, 1, 73],
      [1035, 455, 1, 73],
    ],
  },
  {
    name: 'Afterglow',
    sides: 6,
    idea: 'Six colours in close quarters. Let your neighbours collide.',
    nodes: [
      [130, 375, 3, 420, 0],
      [1470, 425, 3, 420, 1],
      [520, 88, 3, 420, 2],
      [1080, 712, 3, 420, 3],
      [520, 712, 3, 420, 4],
      [1080, 88, 3, 420, 5],
      ...mirror([
        [310, 166, 1, 53],
        [315, 624, 1, 54],
        [567, 364, 2, 108],
        [800, 193, 1, 64],
      ]),
      [800, 400, 3, 220],
    ],
  },
];

export function generate(seed, sides) {
  const rng = dice('atlas' + seed),
    nodes = [];
  // Every off-centre point has an entire orbit of identical twins. For
  // 3+ sides we play on a disc projected to an ellipse for wide screens.
  const squash = sides === 2 ? 1 : 1.85;
  const add = (x, y, k, n, o) => {
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      nodes.push([
        800 + squash * (Math.cos(a) * x - Math.sin(a) * y),
        400 + Math.sin(a) * x + Math.cos(a) * y,
        k,
        n,
        o ? i : undefined,
      ]);
    }
  };
  if (sides === 2) {
    add(-615 + rng() * 105, rng() * 400 - 200, 3, 395, true);
    const big = rng() < 0.65;
    if (big) nodes.push([800, 400, 3, 155 + Math.floor(rng() * 75)]);
    const m = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < m; i++) {
      let best,
        score = 0;
      for (let j = 0; j < 50; j++) {
        const x = rng() * 675,
          y = rng() * 628 - 314;
        let d = 2 * Math.hypot(x, y);
        for (const p of nodes) d = Math.min(d, Math.hypot(800 + x - p[0], 400 + y - p[1]));
        const v = d * (0.72 + rng() * 0.28);
        if (v > score && d > 188) {
          score = v;
          best = [x, y];
        }
      }
      if (best) {
        const k = i === 0 ? 2 : i === 1 ? 1 : 1 + Math.floor(rng() * 2.2);
        add(...best, k, Math.round((24 + rng() * 32) * k ** 1.22));
      }
    }
  } else {
    const a = Math.PI + ((rng() - 0.5) * Math.PI) / sides,
      da = (2 * Math.PI) / sides;
    const ring = (r, t, k, n, o) => add(r * Math.cos(a + t), r * Math.sin(a + t), k, n, o);
    ring(321, 0, 3, 385, true);
    ring(
      300 + rng() * 15,
      da * (0.46 + 0.08 * rng()),
      1 + Math.floor(rng() * 2),
      45 + Math.floor(rng() * 56)
    );
    ring(149 + rng() * 13, da * (rng() - 0.5) * 0.48, 2, 80 + Math.floor(rng() * 56));
    if (sides === 3) ring(164, da * 0.5, 1, 36 + Math.floor(rng() * 24));
    if (rng() < 0.76) nodes.push([800, 400, 3, 145 + Math.floor(rng() * 80)]);
  }
  return { name: 'Starfield', seed, nodes, sides, squash };
}
