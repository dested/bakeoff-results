// Zone generation. Deterministic per zone (fixed seeds) so the world is the same after restarts.
import { Grid } from '../shared/grid.js';
import { RNG } from '../shared/rng.js';

export const ZONES = {
  town: { id: 'town', name: 'Wickhollow', theme: 'town', level: 0, safe: true, music: 'town' },
  fields: { id: 'fields', name: 'The Ashen Furrows', theme: 'fields', level: 1, music: 'fields', next: 'mire', prev: 'town' },
  mire: { id: 'mire', name: 'The Weeping Mire', theme: 'mire', level: 4, music: 'mire', next: 'vaults', prev: 'fields' },
  vaults: { id: 'vaults', name: 'The Cinder Vaults', theme: 'vaults', level: 8, music: 'vaults', next: 'cathedral', prev: 'mire' },
  cathedral: { id: 'cathedral', name: 'The Moth Cathedral', theme: 'cathedral', level: 12, music: 'cathedral', prev: 'vaults' },
};
export const ZONE_ORDER = ['town', 'fields', 'mire', 'vaults', 'cathedral'];

function carveCircle(g, cx, cy, r, v = 0) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r && x > 1 && y > 1 && x < g.w - 2 && y < g.h - 2) g.set(x, y, v);
}

function floodFrom(g, sx, sy) {
  const seen = new Uint8Array(g.w * g.h);
  const st = [[sx, sy]];
  seen[sy * g.w + sx] = 1;
  while (st.length) {
    const [x, y] = st.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const i = ny * g.w + nx;
      if (seen[i] || g.t[i] !== 0) continue;
      seen[i] = 1; st.push([nx, ny]);
    }
  }
  return seen;
}

function genTown() {
  const W = 72, H = 72;
  const g = new Grid(W, H);
  const rng = new RNG(1234);
  const props = [], lights = [], npcs = [];
  // open interior
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) g.set(x, y, 0);
  const cx = 36, cy = 34;
  // town walls on border ring (props)
  for (let x = 2; x < W - 2; x += 2) { props.push(['town_wall', 0, x + 1, 2.5, 0, 1]); props.push(['town_wall', 0, x + 1, H - 2.5, 0, 1]); }
  for (let y = 2; y < H - 2; y += 2) { props.push(['town_wall', 0, 2.5, y + 1, Math.PI / 2, 1]); props.push(['town_wall', 0, W - 2.5, y + 1, Math.PI / 2, 1]); }
  for (let i = 0; i < W; i++) { g.set(i, 0, 1); g.set(i, 1, 1); g.set(i, 2, 1); g.set(i, H - 1, 1); g.set(i, H - 2, 1); g.set(i, H - 3, 1); g.set(0, i, 1); g.set(1, i, 1); g.set(2, i, 1); g.set(W - 1, i, 1); g.set(W - 2, i, 1); g.set(W - 3, i, 1); }
  // gate in the south wall
  const gateX = cx;
  for (let x = gateX - 3; x <= gateX + 3; x++) { g.set(x, H - 3, 0); g.set(x, H - 2, 0); }
  // remove wall props at the gate
  for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (p[0] === 'town_wall' && p[3] > H - 4 && Math.abs(p[2] - gateX) < 5) props.splice(i, 1); }
  props.push(['gate', 0, gateX, H - 2.5, 0, 1]);
  // Great Wick in the square
  props.push(['wick_tower', 0, cx, cy, 0, 1]);
  carveCircle(g, cx, cy, 2.6, 1);
  lights.push([cx, cy, 0xffa040, 3.0, 40, 12]);
  // houses around
  const houses = [[14, 12, 0], [26, 10, 0.1], [48, 11, -0.1], [59, 14, 0], [12, 26, Math.PI / 2], [61, 28, -Math.PI / 2], [12, 44, Math.PI / 2], [61, 45, -Math.PI / 2], [16, 58, Math.PI], [28, 61, Math.PI], [46, 61, Math.PI], [58, 57, Math.PI]];
  houses.forEach(([x, y, rot], i) => {
    props.push(['house', i % 4, x, y, rot, 1]);
    const horiz = Math.abs(Math.sin(rot)) < 0.5;
    const hw = horiz ? 3.2 : 2.7, hh = horiz ? 2.7 : 3.2;
    for (let yy = Math.floor(y - hh); yy < Math.ceil(y + hh); yy++) for (let xx = Math.floor(x - hw); xx < Math.ceil(x + hw); xx++) g.set(xx, yy, 1);
  });
  // lamp posts around the square and road
  const lamps = [[cx - 7, cy - 7], [cx + 7, cy - 7], [cx - 7, cy + 7], [cx + 7, cy + 7], [cx - 3, 50], [cx + 3, 50], [cx - 3, 62], [cx + 3, 62], [20, 34], [52, 34]];
  for (const [x, y] of lamps) { props.push(['lamp_post', 0, x, y, 0, 1]); g.set(Math.floor(x), Math.floor(y), 1); lights.push([x, y, 0xffb060, 1.6, 12, 3.2]); }
  // market stalls / decor
  const decor = [['stall', 25, 26, 0.3], ['stall', 47, 26, -0.3], ['well', 26, 44, 0], ['anvil', 49, 42, 0], ['stash', 40, 40, 0], ['barrel', 22, 27, 0], ['barrel', 23, 28.5, 0], ['crate', 50, 27, 0], ['crate', 51, 28, 0.5], ['cart', 30, 52, 0.4], ['banner', cx - 4, 66, 0], ['banner', cx + 4, 66, 0], ['bench', 31, 29, 0], ['bench', 41, 29, 0], ['barrel', 51, 43.5, 0], ['crate', 16, 36, 0.2]];
  for (const [k, x, y, rot] of decor) { props.push([k, 0, x, y, rot, 1]); if (k !== 'banner') { const r = k === 'stall' ? 1.4 : k === 'well' ? 1.2 : 0.5; for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) g.set(xx, yy, 1); } }
  // waypoint
  const waypoint = { x: cx - 9, y: cy + 7 };
  props.push(['waypoint', 0, waypoint.x, waypoint.y, 0, 1]);
  lights.push([waypoint.x, waypoint.y, 0x80b0ff, 1.5, 9, 1]);
  npcs.push({ kind: 'elder', name: 'Keeper Aldous', x: cx + 4.5, y: cy + 1, role: 'elder' });
  npcs.push({ kind: 'merchant', name: 'Bettany the Trader', x: 25, y: 29, role: 'merchant' });
  npcs.push({ kind: 'curio', name: 'Veiled Ysolde', x: 47, y: 29, role: 'curio' });
  npcs.push({ kind: 'smith', name: 'Harrow the Smith', x: 47.5, y: 42, role: 'smith' });
  npcs.push({ kind: 'guard', name: 'Gate Warden Tamsin', x: gateX - 4.5, y: H - 6, role: 'guard' });
  npcs.push({ kind: 'guard', name: 'Watchman Olt', x: gateX + 4.5, y: H - 6, role: 'guard' });
  // lamplighters and townsfolk who walk the square
  const lampRoute = lamps.map(([x, y]) => [x + 1, y + 1]);
  const townsfolk = [
    ['Old Ferris', 'lampwright', 0], ['Nell the Lamplighter', 'stalker', 3], ['Brother Cask', 'warden', 5], ['Little Pim', 'stalker', 7],
  ];
  for (const [name, cls, start] of townsfolk) {
    const route = [...lampRoute.slice(start), ...lampRoute.slice(0, start)];
    npcs.push({ kind: 'villager', name, x: route[0][0], y: route[0][1], role: 'villager', cls, route });
  }
  const stash = { x: 40, y: 40 };
  return { w: W, h: H, grid: g, props, lights, npcs, spawn: { x: cx + 1, y: cy + 6 }, waypoint, stash,
    exits: [{ x: gateX, y: H - 1.5, r: 3, to: 'fields', label: 'The Ashen Furrows' }], packs: [], braziers: [], pools: [] };
}

const THEME_PROPS = {
  fields: { wall: [['dead_tree', 4], ['ash_tree', 1.5], ['rock', 2], ['boulder', 1], ['fence', 1]], deep: [['dead_tree', 3], ['ash_tree', 2], ['boulder', 1]],
    low: [['rock', 3], ['boulder', 1], ['fence', 2], ['stump', 2], ['haystack', 1], ['grave', 1], ['wheat', 2]],
    decor: [['wheat', 6], ['bones', 1], ['grave', 1], ['stump', 1], ['scarepost', 0.6], ['haystack', 0.5]], obstacles: [['grave', 3], ['boulder', 2], ['haystack', 1], ['fence', 2], ['dead_tree', 2]] },
  mire: { wall: [['mire_rock', 3], ['log', 2], ['reed', 3], ['willow', 1.1], ['stump', 1]], deep: [['willow', 2], ['mire_rock', 1], ['reed', 2]],
    low: [['mire_rock', 3], ['log', 2], ['reed', 4], ['stump', 1], ['mushroom', 1]],
    decor: [['reed', 4], ['mushroom', 2], ['lily', 1], ['stump', 1], ['bones', 0.5]], obstacles: [['log', 2], ['willow', 2], ['mire_rock', 2], ['mushroom', 1]] },
  vaults: { wall: [['cave_rock', 7], ['stalagmite', 2], ['crystal', 0.7]], deep: [['cave_rock', 4], ['stalagmite', 1]],
    low: [['cave_rock', 4], ['crystal', 1], ['bones', 1]],
    decor: [['lava_crack', 2], ['bones', 1], ['chains', 0.5], ['crystal', 0.3]], obstacles: [['stalagmite', 3], ['kiln', 1], ['crystal', 1], ['cave_rock', 2]] },
};

function genWild(id, seed) {
  const Z = ZONES[id];
  const W = 128, H = 128;
  const rng = new RNG(seed);
  const g = new Grid(W, H);
  const TP = THEME_PROPS[Z.theme];
  // main path control points: start bottom-left-ish, end top-right-ish, meandering
  const start = { x: 12 + rng.int(0, 6), y: H - 14 };
  const end = { x: W - 16 - rng.int(0, 6), y: 14 };
  const ctrl = [start];
  const N = 7;
  for (let i = 1; i < N; i++) {
    const t = i / N;
    const bx = start.x + (end.x - start.x) * t, by = start.y + (end.y - start.y) * t;
    const off = (i % 2 ? 1 : -1) * rng.range(14, 26);
    ctrl.push({ x: Math.max(14, Math.min(W - 14, bx + off * 0.7)), y: Math.max(14, Math.min(H - 14, by + off * 0.7)) });
  }
  ctrl.push(end);
  const pathPts = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const a = ctrl[i], b = ctrl[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(d / 1.5);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const wob = Math.sin((i * 10 + k) * 0.35) * 2.2;
      const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
      pathPts.push({ x: a.x + (b.x - a.x) * t + nx * wob, y: a.y + (b.y - a.y) * t + ny * wob });
    }
  }
  pathPts.push(end);
  for (const p of pathPts) carveCircle(g, p.x, p.y, rng.range(2.6, 4.0));
  // clearings along path
  const clearings = [];
  for (let i = 18; i < pathPts.length - 10; i += rng.int(14, 20)) {
    const p = pathPts[i];
    const r = rng.range(5.5, 8.5);
    carveCircle(g, p.x + rng.range(-2, 2), p.y + rng.range(-2, 2), r);
    clearings.push({ x: p.x, y: p.y, r, prog: i / pathPts.length });
  }
  // side branches
  for (let b = 0; b < 5; b++) {
    const i = rng.int(20, pathPts.length - 20);
    let { x, y } = pathPts[i];
    let ang = rng.range(0, Math.PI * 2);
    const len = rng.int(14, 26);
    for (let k = 0; k < len; k++) {
      ang += rng.range(-0.35, 0.35);
      x += Math.cos(ang) * 1.2; y += Math.sin(ang) * 1.2;
      x = Math.max(8, Math.min(W - 8, x)); y = Math.max(8, Math.min(H - 8, y));
      carveCircle(g, x, y, rng.range(2.2, 3.2));
    }
    const r = rng.range(5, 7.5);
    carveCircle(g, x, y, r);
    clearings.push({ x, y, r, prog: i / pathPts.length, branch: true });
  }
  carveCircle(g, start.x, start.y, 6);
  carveCircle(g, end.x, end.y, 6);
  // roughen edges with CA
  for (let it = 0; it < 2; it++) {
    const nt = g.t.slice();
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && g.t[(y + dy) * W + x + dx] === 0) n++;
      const i = y * W + x;
      if (g.t[i] === 0 && n <= 2) nt[i] = 1;
      else if (g.t[i] !== 0 && n >= 6 && rng.chance(0.6)) nt[i] = 0;
      else if (g.t[i] === 0 && n <= 5 && rng.chance(0.08)) nt[i] = 1;
    }
    g.t = nt;
  }
  // re-clear key spots (and the guardian's clearing by the far exit)
  carveCircle(g, start.x, start.y, 5);
  carveCircle(g, end.x, end.y, 5);
  carveCircle(g, end.x - 6, end.y + 6, 6);
  for (const p of pathPts) carveCircle(g, p.x, p.y, 1.6);
  // distance-to-path field (coarse) for safe hazards
  const nearPath = new Uint8Array(W * H);
  for (const p of pathPts) for (let y = Math.floor(p.y - 3); y <= p.y + 3; y++) for (let x = Math.floor(p.x - 3); x <= p.x + 3; x++) if (x >= 0 && y >= 0 && x < W && y < H) nearPath[y * W + x] = 1;
  const props = [], lights = [], pools = [];
  // hazards: water (mire) and lava (vaults) blobs away from the path
  if (Z.theme === 'mire' || Z.theme === 'vaults') {
    const v = Z.theme === 'mire' ? 2 : 3;
    for (let k = 0; k < (Z.theme === 'mire' ? 45 : 22); k++) {
      const x = rng.int(6, W - 6), y = rng.int(6, H - 6);
      if (g.get(x, y) !== 0 || nearPath[y * W + x]) continue;
      const r = rng.range(1.5, Z.theme === 'mire' ? 4.5 : 3);
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if ((xx - x) ** 2 + (yy - y) ** 2 > r * r) continue;
        if (g.get(xx, yy) === 0 && !nearPath[yy * W + xx]) g.set(xx, yy, v);
      }
    }
  }
  // connectivity: keep only floor reachable from start
  const seen = floodFrom(g, Math.floor(start.x), Math.floor(start.y));
  for (let i = 0; i < W * H; i++) if (g.t[i] === 0 && !seen[i]) g.t[i] = 1;
  // obstacles inside clearings
  const occupied = new Set();
  for (const c of clearings) {
    const n = rng.int(1, 3);
    for (let k = 0; k < n; k++) {
      const a = rng.range(0, Math.PI * 2), d = rng.range(2, c.r - 1.5);
      const x = Math.floor(c.x + Math.cos(a) * d), y = Math.floor(c.y + Math.sin(a) * d);
      if (g.get(x, y) !== 0 || nearPath[y * W + x]) continue;
      g.set(x, y, 1); occupied.add(y * W + x);
      props.push([rng.weighted(TP.obstacles), rng.int(0, 3), x + 0.5, y + 0.5, rng.range(0, 6.28), rng.range(0.85, 1.15)]);
    }
  }
  // wall props on boundary tiles
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = g.get(x, y);
    if (v === 0) {
      if (rng.chance(Z.theme === 'vaults' ? 0.035 : 0.06)) props.push([rng.weighted(TP.decor), rng.int(0, 3), x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), rng.range(0, 6.28), rng.range(0.7, 1.2), 1]);
      continue;
    }
    if (v !== 1) continue;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (g.get(x + dx, y + dy) === 0) { edge = true; break; }
    if (occupied.has(y * W + x)) continue;
    // the camera looks from +x+y toward -x-y: anything standing between it and walkable ground must stay short
    let camSide = false;
    for (let d = 1; d <= 5 && !camSide; d++) for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) if (g.get(x - d + ox, y - d + oy) === 0) { camSide = true; break; }
    if (camSide) {
      if (rng.chance(edge ? 0.5 : 0.12)) {
        const k = rng.weighted(TP.low);
        props.push([k, rng.int(0, 3), x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), rng.range(0, 6.28), k === 'cave_rock' ? rng.range(0.4, 0.6) : rng.range(0.7, 1.0)]);
      }
      continue;
    }
    if (edge) {
      if (rng.chance(Z.theme === 'vaults' ? 0.6 : 0.6)) props.push([rng.weighted(TP.wall), rng.int(0, 3), x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), rng.range(0, 6.28), Z.theme === 'vaults' ? rng.range(0.6, 0.95) : rng.range(0.8, 1.3)]);
    } else {
      // near edge (2 tiles) denser, far sparse
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3; dx++) if (g.get(x + dx, y + dy) === 0) { near = true; break; }
      if (rng.chance(near ? (Z.theme === 'vaults' ? 0.22 : 0.3) : 0.03)) props.push([rng.weighted(TP.deep), rng.int(0, 3), x + rng.range(0.2, 0.8), y + rng.range(0.2, 0.8), rng.range(0, 6.28), Z.theme === 'vaults' ? rng.range(0.8, 1.2) : rng.range(0.9, 1.5)]);
    }
  }
  for (const p of props) if (p[0] === 'willow') p[5] *= 0.72;
  // lights: glowing props provide them on the client; add path lanterns in fields
  if (Z.theme === 'fields') {
    for (let i = 30; i < pathPts.length; i += 40) { const p = pathPts[i]; const x = Math.floor(p.x + 2.5), y = Math.floor(p.y); if (g.get(x, y) === 0) { g.set(x, y, 1); props.push(['lamp_post', 1, x + 0.5, y + 0.5, 0, 1]); lights.push([x + 0.5, y + 0.5, 0xff9a50, 1.4, 11, 3]); } }
  }
  // packs: in clearings beyond the start area
  const packs = [];
  const [lv0, lv1] = Z.id === 'fields' ? [1, 4] : Z.id === 'mire' ? [4, 8] : [8, 12];
  for (const c of clearings) {
    if (Math.hypot(c.x - start.x, c.y - start.y) < 16) continue;
    const lvl = Math.round(lv0 + (lv1 - lv0) * Math.min(1, c.prog * 1.1));
    const early = c.prog < (Z.id === 'fields' ? 0.5 : 0.25);
    packs.push({ x: c.x, y: c.y, r: c.r, level: lvl, leader: !early && (c.branch || rng.chance(0.45)), size: early ? rng.int(3, 4) : rng.int(4, 7), early });
  }
  // extra wandering small packs along path
  for (let i = 25; i < pathPts.length - 8; i += rng.int(9, 14)) {
    const p = pathPts[i];
    if (Math.hypot(p.x - start.x, p.y - start.y) < 18) continue;
    if (packs.some(k => Math.hypot(k.x - p.x, k.y - p.y) < 9)) continue;
    const lvl = Math.round(lv0 + (lv1 - lv0) * Math.min(1, i / pathPts.length * 1.1));
    packs.push({ x: p.x, y: p.y, r: 3, level: lvl, leader: false, size: rng.int(2, 4), early: i / pathPts.length < (Z.id === 'fields' ? 0.5 : 0.3) });
  }
  // the zone guardian waits near the far exit
  packs.push({ x: end.x - 6, y: end.y + 6, r: 5, level: lv1 + 1, leader: true, size: 4, guardian: Z.id });
  const waypoint = { x: start.x + 3, y: start.y - 1 };
  g.set(Math.floor(waypoint.x), Math.floor(waypoint.y), 0);
  props.push(['waypoint', 0, waypoint.x, waypoint.y, 0, 1]);
  lights.push([waypoint.x, waypoint.y, 0x80b0ff, 1.5, 9, 1]);
  const exits = [
    { x: start.x - 3, y: start.y + 3, r: 2.5, to: Z.prev, label: ZONES[Z.prev].name },
    { x: end.x, y: end.y, r: 2.5, to: Z.next, label: ZONES[Z.next].name },
  ];
  for (const e of exits) carveCircle(g, e.x, e.y, 2.2);
  return { w: W, h: H, grid: g, props, lights, npcs: [], spawn: { x: start.x, y: start.y }, waypoint, exits, packs, braziers: [], pools, pathPts: pathPts.filter((_, i) => i % 4 === 0).map(p => [Math.round(p.x), Math.round(p.y)]) };
}

function genCathedral() {
  const W = 64, H = 72;
  const g = new Grid(W, H);
  const rng = new RNG(777);
  const props = [], lights = [];
  const cx = 32, cy = 26, R = 17;
  carveCircle(g, cx, cy, R);
  // entry corridor from the south
  for (let y = cy; y < H - 6; y++) for (let x = cx - 3; x <= cx + 3; x++) g.set(x, y, 0);
  carveCircle(g, cx, H - 10, 6);
  // pillars ring (blocking)
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.26;
    const x = cx + Math.cos(a) * (R - 3.2), y = cy + Math.sin(a) * (R - 3.2);
    if (y > cy + 10 && Math.abs(x - cx) < 6) continue;
    props.push([i % 3 === 0 ? 'broken_pillar' : 'pillar', i % 4, x, y, a, 1]);
    g.set(Math.floor(x), Math.floor(y), 1);
  }
  // walls of arena
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g.get(x, y) !== 1) continue;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (g.get(x + dx, y + dy) === 0) { edge = true; break; }
    let camSide = false;
    for (let d = 1; d <= 5 && !camSide; d++) for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) if (g.get(x - d + ox, y - d + oy) === 0) { camSide = true; break; }
    if (camSide) { if (edge && rng.chance(0.35)) props.push([rng.pick(['bones', 'cocoon_cluster', 'pew']), rng.int(0, 3), x + 0.5, y + 0.5, rng.range(0, 6.28), rng.range(0.6, 0.9)]); continue; }
    if (edge && rng.chance(0.55)) props.push([rng.pick(['cave_rock', 'arch', 'broken_pillar', 'cocoon_cluster']), rng.int(0, 3), x + 0.5, y + 0.5, rng.range(0, 6.28), rng.range(0.9, 1.3)]);
  }
  for (let k = 0; k < 40; k++) { const a = rng.range(0, 6.28), d = rng.range(3, R - 2); const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; props.push([rng.pick(['bones', 'pew', 'cocoon_cluster']), rng.int(0, 3), x, y, rng.range(0, 6.28), rng.range(0.8, 1.1), 1]); }
  props.push(['altar', 0, cx, cy - R + 2.5, 0, 1]);
  const braziers = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4;
    const x = cx + Math.cos(a) * 10.5, y = cy + Math.sin(a) * 10.5;
    braziers.push({ x, y });
    g.set(Math.floor(x), Math.floor(y), 1);
  }
  const waypoint = { x: cx + 4, y: H - 10 };
  props.push(['waypoint', 0, waypoint.x, waypoint.y, 0, 1]);
  lights.push([waypoint.x, waypoint.y, 0x80b0ff, 1.5, 9, 1]);
  return { w: W, h: H, grid: g, props, lights, npcs: [], spawn: { x: cx, y: H - 10 }, waypoint, braziers, arena: { x: cx, y: cy, r: R },
    exits: [{ x: cx - 4, y: H - 7, r: 2.2, to: 'vaults', label: ZONES.vaults.name }], packs: [
      { x: cx, y: H - 24, r: 3, level: 11, leader: false, size: 3, kinds: ['knight', 'moth'] },
    ], pools: [], boss: { kind: 'matriarch', x: cx, y: cy - 2, level: 11 } };
}

export function generateZone(id) {
  if (id === 'town') return genTown();
  if (id === 'cathedral') return genCathedral();
  return genWild(id, { fields: 101, mire: 202, vaults: 303 }[id]);
}
