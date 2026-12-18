// Deterministic world generator. Same code runs on the server (collision, spawns) and the client (rendering).
import { mulberry32, hash2, fbm, vnoise, clamp } from './util.js';
import { ZONE } from './consts.js';

export const W = 320, H = 540;
export const WORLD_SEED = 7331;

// Footprints used for collision (radius in cells). Authoritative for gameplay; art may differ slightly.
const SOLID_R = {
  tree_dead: 0.7, tree_gnarled: 0.9, tree_pine: 0.8, bush: 0.6, mushroom_big: 0.8, rock_a: 0.6, rock_b: 1.0, rock_c: 1.5, boulder: 1.6,
  log: 0.9, stump: 0.5, grave: 0.7, grave_cross: 0.6, fence: 0.6, scarecrow_post: 0.5, ruin_wall: 1.5, ruin_pillar: 0.8, lantern_post: 0.4, signpost: 0.4,
  tree_mangrove: 1.2, tree_dead_water: 0.7, water_rock: 0.9, broken_column: 0.8, sunken_statue: 1.0, skull_pile: 0.8, wreck_boat: 1.6,
  wisp_pole: 0.4, basalt_column: 1.2, lava_rock: 1.0, obsidian_spike: 0.8, ember_crystal: 0.8, bone_pile: 0.8, ribcage: 1.2, statue_knight: 1.0, statue_broken: 0.9,
  iron_gate: 1.6, chain_hang: 0.4, banner_torn: 0.4, brazier: 0.6, pillar_big: 1.5, altar: 1.2, throne: 2.0, tree_town: 0.6,
};
// rectangular town solids [w,d]
const TOWN_RECT_SOLID = { house_a: [8, 6], house_b: [8, 6], house_c: [8, 6], inn: [12, 9], smithy: [8, 6], stall_a: [4, 3], stall_b: [4, 3], stall_c: [4, 3], well: [2.5, 2.5], lamp_tower: [3.4, 3.4],
  barrel: [1, 1], crate_stack: [1.6, 1.6], cart: [3, 2], bench: [1.8, 0.8], anvil: [1, 1], shrine: [3, 3], notice_board: [2, 0.8], stash_chest: [1.6, 1], tent: [4, 4], haystack: [2, 2], waypoint_stone: [1.4, 1.4], banner_pole: [0.4, 0.4], wall_seg: [4, 1.2], wall_corner: [3, 3], wall_tower: [4, 4] };

export const TOWN = { x0: 114, y0: 455, x1: 206, y1: 514, cx: 160, cy: 484 };
export const GATE = { x: 160, y: 452 };
export const SPAWN = { x: 160, y: 470 };
export const LAIR = { cx: 160, cy: 31, r: 26 };

export const ZONE_LEVELS = {
  [ZONE.GLOAM]: { y0: 434, y1: 310, l0: 1, l1: 6 },
  [ZONE.REACH]: { y0: 285, y1: 175, l0: 6, l1: 12 },
  [ZONE.VAULTS]: { y0: 150, y1: 63, l0: 12, l1: 18 },
  [ZONE.LAIR]: { y0: 56, y1: 4, l0: 20, l1: 20 },
};
export function levelAt(zone, y) {
  const z = ZONE_LEVELS[zone];
  if (!z) return 1;
  const t = clamp((z.y0 - y) / (z.y0 - z.y1), 0, 1);
  return z.l0 + (z.l1 - z.l0) * t;
}

let _cache = null;
export function getMap() {
  if (!_cache) _cache = buildMap(WORLD_SEED);
  return _cache;
}

function buildMap(seed) {
  const rng = mulberry32(seed);
  const N = W * H;
  const zone = new Uint8Array(N);
  const open = new Uint8Array(N);      // 1 = carved/open
  const solid = new Uint8Array(N);     // final collision
  const terrain = new Uint8Array(N);   // 0 ground, 1 water, 2 lava
  const trail = new Uint8Array(N);     // visual trail / keep-clear
  const keep = new Uint8Array(N);      // keep-clear for props
  const props = [];
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  function carveBlob(cx, cy, rx, ry, z, warp, nseed) {
    for (let y = Math.max(0, Math.floor(cy - ry * 1.5)); y < Math.min(H, Math.ceil(cy + ry * 1.5)); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx * 1.5)); x < Math.min(W, Math.ceil(cx + rx * 1.5)); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        const thr = 1 + warp * (fbm(x * 0.04, y * 0.04, nseed, 3) - 0.5) * 2;
        if (dx * dx + dy * dy < thr * thr) { const i = idx(x, y); open[i] = 1; if (!zone[i]) zone[i] = z; }
      }
    }
  }
  function carveDisc(cx, cy, r, z) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (!inb(x, y)) continue;
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) { const i = idx(x, y); open[i] = 1; if (!zone[i]) zone[i] = z; }
    }
  }
  function carveCorridor(pts, width, z, nseed, markTrail) {
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, y0] = pts[s], [x1, y1] = pts[s + 1];
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len);
      const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const off = (fbm((s * 50 + i) * 0.06, 3.3, nseed, 2) - 0.5) * width * 0.5;
        const cx = x0 + (x1 - x0) * t + nx * off, cy = y0 + (y1 - y0) * t + ny * off;
        const rr = width / 2 + (vnoise((s * 50 + i) * 0.15, 9.1, nseed) - 0.5) * 2;
        carveDisc(cx, cy, rr, z);
        if (markTrail) markDisc(trail, cx, cy, 2.1);
        markDisc(keep, cx, cy, Math.max(3.4, (markTrail ? 3.6 : width * 0.5)));
      }
    }
  }
  function markDisc(arr, cx, cy, r) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (inb(x, y) && (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) arr[idx(x, y)] = 1;
    }
  }

  // ---------------- carve the world ----------------
  // Town
  for (let y = TOWN.y0; y <= TOWN.y1; y++) for (let x = TOWN.x0; x <= TOWN.x1; x++) { open[idx(x, y)] = 1; zone[idx(x, y)] = ZONE.TOWN; }
  // Lair
  carveDisc(LAIR.cx, LAIR.cy, LAIR.r, ZONE.LAIR);
  markDisc(keep, LAIR.cx, LAIR.cy, LAIR.r - 2);
  // Zones
  carveBlob(160, 372, 92, 64, ZONE.GLOAM, 0.34, 11);
  carveBlob(100, 400, 46, 34, ZONE.GLOAM, 0.4, 12);
  carveBlob(158, 230, 94, 56, ZONE.REACH, 0.34, 21);
  carveBlob(218, 262, 40, 30, ZONE.REACH, 0.4, 22);
  carveBlob(160, 106, 92, 44, ZONE.VAULTS, 0.32, 31);
  carveBlob(100, 90, 44, 30, ZONE.VAULTS, 0.4, 32);
  // Corridors (+ trails)
  carveCorridor([[160, 456], [160, 440], [158, 428]], 11, ZONE.GLOAM, 41, true);
  carveCorridor([[158, 428], [128, 402], [168, 372], [206, 346], [214, 318], [196, 292]], 9, ZONE.GLOAM, 42, true);
  carveCorridor([[196, 292], [188, 270], [150, 258], [186, 232], [128, 214], [112, 186]], 9, ZONE.REACH, 43, true);
  carveCorridor([[112, 186], [118, 162], [150, 142], [196, 118], [140, 96], [160, 70]], 9, ZONE.VAULTS, 44, true);
  carveCorridor([[160, 70], [160, 58]], 10, ZONE.VAULTS, 45, true);
  // extra side branches for exploration
  carveCorridor([[128, 402], [86, 410], [64, 396]], 7, ZONE.GLOAM, 46, false);
  carveCorridor([[188, 232], [232, 260], [250, 280]], 7, ZONE.REACH, 47, false);
  carveCorridor([[140, 96], [96, 84], [70, 92]], 7, ZONE.VAULTS, 48, false);

  // Terrain features: water in Reach, lava in Vaults (noise ponds away from trails)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (!open[i] || keep[i] || trail[i]) continue;
    if (zone[i] === ZONE.REACH) {
      const n = fbm(x * 0.045 + 40, y * 0.06, 91, 3);
      if (n > 0.6) terrain[i] = 1;
    } else if (zone[i] === ZONE.VAULTS) {
      const n = fbm(x * 0.05 + 70, y * 0.05, 92, 3);
      if (n > 0.64) terrain[i] = 2;
    }
  }
  // Collision: not-open => solid; water/lava => solid
  for (let i = 0; i < N; i++) solid[i] = open[i] && !terrain[i] ? 0 : 1;

  // ---------------- props ----------------
  function addProp(t, x, y, extra) {
    const p = { t, v: Math.floor(rng() * 4), x, y, r: rng() * Math.PI * 2, s: 0.9 + rng() * 0.3, ...extra };
    props.push(p);
    return p;
  }
  function markSolidCircle(x, y, r) {
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      if (!inb(cx, cy)) continue;
      const nx = clamp(x, cx, cx + 1), ny = clamp(y, cy, cy + 1);
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) solid[idx(cx, cy)] = 1;
    }
  }
  function markSolidRect(x, y, w, d) {
    for (let cy = Math.floor(y - d / 2); cy <= Math.floor(y + d / 2 - 0.001); cy++) for (let cx = Math.floor(x - w / 2); cx <= Math.floor(x + w / 2 - 0.001); cx++) if (inb(cx, cy)) solid[idx(cx, cy)] = 1;
  }

  // ---- Town layout ----
  const T = [];
  const townProp = (t, x, y, o = {}) => { const p = addProp(t, x, y, { r: o.r ?? 0, s: o.s ?? 1, v: o.v ?? 0 }); if (o.solid !== false && TOWN_RECT_SOLID[t]) { const [w, d] = TOWN_RECT_SOLID[t]; const rot = Math.abs(Math.sin(p.r)) > 0.7; if (o.nosolid !== true) rot ? markSolidRect(x, y, d, w) : markSolidRect(x, y, w, d); } T.push(p); return p; };
  // walls: north (with gate gap), south, west, east
  const wx0 = TOWN.x0 - 1.0, wx1 = TOWN.x1 + 2.0, wy0 = TOWN.y0 - 1.2, wy1 = TOWN.y1 + 1.8;
  const wallRow = (y, x0, x1, rot) => { for (let x = x0 + 2; x < x1; x += 4) { const p = addProp('wall_seg', x, y, { r: rot, s: 1, v: 0 }); } };
  const wallCol = (x, y0, y1, rot) => { for (let y = y0 + 2; y < y1; y += 4) { addProp('wall_seg', x, y, { r: rot, s: 1, v: 0 }); } };
  wallRow(wy0, wx0, GATE.x - 7, 0); wallRow(wy0, GATE.x + 7, wx1, 0);
  wallRow(wy1, wx0, wx1, Math.PI);
  wallCol(wx0, wy0, wy1, Math.PI / 2 * 3); wallCol(wx1, wy0, wy1, Math.PI / 2);
  for (const [cx, cy] of [[wx0, wy0], [wx1, wy0], [wx0, wy1], [wx1, wy1]]) addProp('wall_corner', cx, cy, { r: 0, s: 1, v: 0 });
  addProp('wall_tower', GATE.x - 8, wy0, { r: 0, s: 1, v: 0 });
  addProp('wall_tower', GATE.x + 8, wy0, { r: 0, s: 1, v: 0 });
  addProp('gate_arch', GATE.x, wy0, { r: 0, s: 1, v: 0 });
  // central beacon and plaza
  townProp('lamp_tower', 160, 481);
  townProp('banner_pole', 150, 458, { solid: false }); townProp('banner_pole', 170, 458, { solid: false });
  // west side
  townProp('house_a', 124, 466, { r: Math.PI / 2 }); townProp('smithy', 124, 486, { r: Math.PI / 2 }); townProp('house_c', 124, 506, { r: Math.PI / 2 });
  // east side
  townProp('inn', 196, 468, { r: -Math.PI / 2 }); townProp('stall_a', 193, 486, { r: -Math.PI / 2 }); townProp('house_b', 194, 505, { r: -Math.PI / 2 });
  // south plaza details
  townProp('shrine', 160, 508, { r: Math.PI });
  townProp('stall_b', 140, 500, { r: 0 }); townProp('tent', 180, 500, { r: 0 });
  townProp('stash_chest', 146, 510, { r: Math.PI });
  townProp('notice_board', 148, 463, { r: 0 }); townProp('waypoint_stone', 172, 463);
  townProp('well', 144, 478); townProp('fountain', 176, 478, { solid: false }); markSolidCircle(176, 478, 2.8);
  townProp('anvil', 131, 481); townProp('barrel', 132, 492); townProp('barrel', 133.5, 492.5); townProp('crate_stack', 186, 494); townProp('cart', 135, 462, { r: 0.3 });
  townProp('bench', 152, 489, { r: 0 }); townProp('bench', 168, 489, { r: 0 });
  townProp('haystack', 186, 512); townProp('haystack', 133, 512);
  townProp('tree_town', 120, 458); townProp('tree_town', 200, 458); townProp('tree_town', 150, 472); townProp('tree_town', 170, 472);
  for (const [x, y] of [[142, 458], [178, 458], [142, 470], [178, 470], [142, 494], [178, 494], [152, 505], [168, 505], [160, 462], [136, 470], [184, 478]]) {
    addProp('lantern_post', x, y, { r: 0, v: 0 }); markSolidCircle(x, y, 0.35);
  }
  for (const [x, y] of [[155, 496], [165, 496], [150, 484], [170, 484]]) addProp('candle_cluster', x, y, {});
  addProp('campfire', 187, 488, {});

  const npcs = [
    { id: 'smith', name: 'Odo Brassfist', role: 'Blacksmith', x: 131, y: 486, shop: 'gear', face: 0 },
    { id: 'alch', name: 'Maren the Mender', role: 'Apothecary', x: 186, y: 486, shop: 'potions', face: Math.PI },
    { id: 'gamb', name: 'Lucky Pell', role: 'Gambler', x: 180, y: 497, shop: 'gamble', face: Math.PI },
    { id: 'stash', name: 'Hollow Chest', role: 'Stash', x: 146, y: 507, stash: true, face: 0 },
    { id: 'board', name: 'Hall of Heroes', role: 'Notice Board', x: 148, y: 461, board: true, face: 0 },
    { id: 'captain', name: 'Captain Hale', role: 'Gate Warden', x: 165, y: 459, lore: 0, face: 0 },
    { id: 'shrine', name: "Lamplighter's Shrine", role: 'Shrine', x: 160, y: 505, shrine: true, face: 0 },
  ];
  const waypoints = [
    { id: 'wp_town', name: 'Candlewick', x: 172, y: 465, zone: ZONE.TOWN },
    { id: 'wp_gloam', name: 'Hollow Cross', x: 210, y: 326, zone: ZONE.GLOAM },
    { id: 'wp_reach', name: "Drowner's Rest", x: 114, y: 192, zone: ZONE.REACH },
    { id: 'wp_vaults', name: 'Ashen Stair', x: 154, y: 74, zone: ZONE.VAULTS },
  ];
  for (const wp of waypoints) if (wp.id !== 'wp_town') { addProp('waypoint_stone', wp.x, wp.y, {}); markSolidCircle(wp.x, wp.y, 0.7); markDisc(keep, wp.x, wp.y, 5); }
  // npc keep-clear
  for (const n of npcs) markDisc(keep, n.x, n.y, 2);
  markDisc(keep, SPAWN.x, SPAWN.y, 4);
  markDisc(keep, 160, 498, 4);

  // ---- Lair ----
  const braziers = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = LAIR.cx + Math.cos(a) * 14, by = LAIR.cy + Math.sin(a) * 14;
    braziers.push({ x: bx, y: by });
    addProp('brazier_big', bx, by, {}); markSolidCircle(bx, by, 0.9);
  }
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    const px = LAIR.cx + Math.cos(a) * (LAIR.r - 2.2), py = LAIR.cy + Math.sin(a) * (LAIR.r - 2.2);
    if (Math.abs(px - 160) < 6 && py > LAIR.cy + 12) continue; // entrance gap in the south
    addProp('pillar_big', px, py, {}); markSolidCircle(px, py, 1.5);
  }
  addProp('throne', LAIR.cx, LAIR.cy - 20, { r: 0 }); markSolidCircle(LAIR.cx, LAIR.cy - 21, 2.2);

  // ---- Natural scatter ----
  const PAL = {
    [ZONE.GLOAM]: { solid: [['tree_dead', 3], ['tree_gnarled', 1.6], ['tree_pine', 1.8], ['rock_a', 1], ['rock_b', 1], ['rock_c', 0.6], ['boulder', 0.5], ['mushroom_big', 1.2], ['bush', 1.5], ['ruin_pillar', 0.3], ['ruin_wall', 0.3], ['grave', 0.5], ['grave_cross', 0.3], ['log', 0.6], ['stump', 0.6], ['fence', 0.25], ['scarecrow_post', 0.15]],
      deco: [['tallgrass', 4], ['fern', 3], ['mushroom_small', 1.6], ['bones', 0.5]], dens: 0.15, clump: 0.58 },
    [ZONE.REACH]: { solid: [['tree_mangrove', 3], ['tree_dead_water', 2], ['water_rock', 1.5], ['broken_column', 0.8], ['sunken_statue', 0.35], ['skull_pile', 0.3], ['wreck_boat', 0.12], ['rock_b', 0.6], ['bush', 0.5], ['ruin_wall', 0.4]],
      deco: [['reed_clump', 5], ['lilypads', 1], ['driftwood', 1], ['crab_shell', 0.3], ['tallgrass', 1.5], ['mushroom_small', 0.8]], dens: 0.16, clump: 0.55 },
    [ZONE.VAULTS]: { solid: [['basalt_column', 3], ['lava_rock', 2], ['obsidian_spike', 2], ['ember_crystal', 1.4], ['statue_knight', 0.5], ['statue_broken', 0.5], ['iron_gate', 0.2], ['ribcage', 0.2], ['banner_torn', 0.4], ['chain_hang', 0.4], ['bone_pile', 0.5]],
      deco: [['ash_pile', 3], ['bones', 1.2]], dens: 0.17, clump: 0.5 },
  };
  const pick = (list) => { let tot = 0; for (const e of list) tot += e[1]; let r = rng() * tot; for (const e of list) { r -= e[1]; if (r <= 0) return e[0]; } return list[0][0]; };
  const placed = []; // spatial hash for min spacing among solid props
  const cellKey = (x, y) => ((x >> 2) << 16) | (y >> 2);
  const buckets = new Map();
  const nearSolidProp = (x, y, r) => { for (let by = (y - 4) >> 2; by <= (y + 4) >> 2; by++) for (let bx = (x - 4) >> 2; bx <= (x + 4) >> 2; bx++) { const b = buckets.get((bx << 16) | by); if (b) for (const p of b) if ((p.x - x) ** 2 + (p.y - y) ** 2 < (p.r + r) ** 2) return true; } return false; };
  const regSolid = (x, y, r) => { const k = cellKey(x | 0, y | 0); let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push({ x, y, r }); };

  for (let by = 0; by < H; by += 2) for (let bx = 0; bx < W; bx += 2) {
    const x = bx + rng() * 2, y = by + rng() * 2;
    const ci = idx(Math.floor(x), Math.floor(y));
    if (!open[ci]) continue;
    const z = zone[ci];
    const pal = PAL[z];
    if (!pal || terrain[ci] || keep[ci]) continue;
    const n = fbm(x * 0.055, y * 0.055, 200 + z, 3);
    const clump = clamp((n - pal.clump + 0.2) * 3.5, 0, 1);
    const wet = z === ZONE.REACH ? 1 : 1;
    // solid scatter
    if (rng() < (pal.dens * 0.35 + pal.dens * 2.4 * clump) * wet) {
      const t = pick(pal.solid), r = SOLID_R[t] || 0.8;
      if (!nearSolidProp(x, y, r + 0.3)) {
        // do not block the whole open cell around the player start of zones
        addProp(t, x, y, {}); markSolidCircle(x, y, r); regSolid(x, y, r);
        continue;
      }
    }
    // deco (non-solid)
    if (rng() < 0.5 + clump * 0.4) { const t = pick(pal.deco); addProp(t, x + (rng() - 0.5), y + (rng() - 0.5), { deco: 1 }); }
  }
  // ---- Lantern caches (treasure chests) ----
  const chests = [];
  { const want = { [ZONE.GLOAM]: 10, [ZONE.REACH]: 8, [ZONE.VAULTS]: 7 };
    for (const [zid, cnt] of Object.entries(want)) {
      let tries = 0, got = 0;
      while (got < cnt && tries++ < 4000) {
        const x = 20 + rng() * (W - 40), y = 20 + rng() * (H - 40), i = idx(Math.floor(x), Math.floor(y));
        if (zone[i] !== +zid || !open[i] || solid[i] || terrain[i]) continue;
        if (nearSolidProp(x, y, 1.6) || trail[i] && rng() < 0.5) continue;
        if (chests.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < 26 * 26)) continue;
        if (Math.hypot(x - 160, y - 440) < 30) continue;
        const c = { id: 'c' + chests.length, x, y, zone: +zid }; chests.push(c);
        addProp('stash_chest', x, y, { r: rng() * 6.28, s: 1.15 }); markSolidCircle(x, y, 0.9); regSolid(x, y, 0.9); markDisc(keep, x, y, 3); got++;
      }
    } }
  // lamp posts / wisp poles / braziers along the trails
  const trailLamp = (type, zoneId, step) => {
    let last = -999;
    for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (!trail[i] || zone[i] !== zoneId) continue;
      if (hash2(x, y, 5) < 0.012 && (last - y > step || last === -999)) {
        // place at trail edge: step out until solid-free near trail boundary
        const ox = x + (hash2(x, y, 6) < 0.5 ? -3 : 3);
        if (inb(ox, y) && open[idx(ox, y)] && !solid[idx(ox, y)]) { addProp(type, ox + 0.5, y + 0.5, { v: 0, lamp: 1 }); markSolidCircle(ox + 0.5, y + 0.5, 0.35); last = y; }
      }
    }
  };
  trailLamp('lantern_post', ZONE.GLOAM, 18);
  trailLamp('wisp_pole', ZONE.REACH, 20);
  trailLamp('brazier', ZONE.VAULTS, 20);

  // ---- Flood fill reachability from spawn; seal off isolated pockets ----
  const reach = new Uint8Array(N);
  const stack = [idx(Math.floor(SPAWN.x), Math.floor(SPAWN.y))];
  reach[stack[0]] = 1;
  while (stack.length) {
    const c = stack.pop(); const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!inb(nx, ny)) continue; const ni = idx(nx, ny);
      if (reach[ni] || solid[ni]) continue;
      reach[ni] = 1; stack.push(ni);
    }
  }
  for (let i = 0; i < N; i++) if (!solid[i] && !reach[i]) solid[i] = 1;

  // ---- Border props (treeline / cliffs) on solid cells next to open space ----
  const dist = new Uint8Array(N).fill(255);
  const q = [];
  for (let i = 0; i < N; i++) if (!solid[i]) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const c = q[h], d = dist[c]; if (d >= 9) continue;
    const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny);
      if (dist[ni] > d + 1) { dist[ni] = d + 1; q.push(ni); }
    }
  }
  const BORDER = {
    [ZONE.GLOAM]: ['tree_dead', 'tree_gnarled', 'tree_pine', 'tree_gnarled', 'rock_c', 'boulder'],
    [ZONE.REACH]: ['tree_mangrove', 'tree_dead_water', 'tree_mangrove', 'rock_c', 'water_rock'],
    [ZONE.VAULTS]: ['basalt_column', 'basalt_column', 'obsidian_spike', 'lava_rock', 'basalt_column'],
    [ZONE.LAIR]: ['basalt_column', 'obsidian_spike', 'basalt_column'],
    [ZONE.TOWN]: ['tree_pine', 'tree_dead', 'rock_c'],
  };
  const zoneNear = new Uint8Array(N); // nearest open zone for border cells
  { const qq = []; for (let i = 0; i < N; i++) if (!solid[i] && zone[i]) { zoneNear[i] = zone[i]; qq.push(i); }
    for (let h = 0; h < qq.length; h++) { const c = qq[h]; const cx = c % W, cy = (c / W) | 0; if (dist[c] >= 9) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny); if (!zoneNear[ni] && solid[ni]) { zoneNear[ni] = zoneNear[c]; qq.push(ni); } } } }
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = idx(x, y);
    if (!solid[i] || terrain[i] || open[i]) continue;
    const d = dist[i]; if (d === 255 || d > 8) continue;
    const z = zoneNear[i] || ZONE.GLOAM;
    const list = BORDER[z]; if (!list) continue;
    // water/lava edges: skip props on terrain; also thin out distant rows
    const keepP = d <= 2 ? 0.95 : d <= 5 ? 0.7 : 0.45;
    if (hash2(x, y, 77) > keepP) continue;
    const t = list[Math.floor(hash2(x, y, 78) * list.length)];
    const px = x + hash2(x, y, 79) * 2, py = y + hash2(x, y, 80) * 2;
    if (!solid[idx(Math.floor(px), Math.floor(py))]) continue;
    addProp(t, px, py, { border: 1, s: 1.0 + hash2(x, y, 81) * 0.5 + (d > 4 ? 0.35 : 0) });
  }

  // ---- Projectile/LOS grid: only the walls of the world and town block shots (trees and rocks are low cover) ----
  const pgrid = new Uint8Array(N);
  for (let i = 0; i < N; i++) pgrid[i] = open[i] && !terrain[i] ? 0 : (terrain[i] ? 0 : 1);
  for (let y = TOWN.y0 - 2; y <= TOWN.y1 + 2; y++) for (let x = TOWN.x0 - 2; x <= TOWN.x1 + 2; x++) if (inb(x, y) && solid[idx(x, y)] && !open[idx(x, y)]) pgrid[idx(x, y)] = 1;
  // ---- Monster-solid grid: town interior is forbidden for monsters ----
  const msolid = new Uint8Array(solid);
  for (let y = TOWN.y0 - 2; y <= TOWN.y1 + 2; y++) for (let x = TOWN.x0 - 2; x <= TOWN.x1 + 2; x++) if (inb(x, y)) msolid[idx(x, y)] = 1;
  // gate corridor cells right at the wall line are forbidden too (monsters stop at the gate)
  const safeLine = TOWN.y0 - 2;

  return { W, H, solid, msolid, pgrid, zone, terrain, trail, props, chests, npcs, waypoints, braziers, spawn: SPAWN, gate: GATE, town: TOWN, lair: LAIR, safeLine, seed };
}

export function zoneAtPos(map, x, y) {
  const cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= map.W || cy >= map.H) return 0;
  return map.zone[cy * map.W + cx];
}
export function inTown(x, y) { return x >= TOWN.x0 - 1 && x <= TOWN.x1 + 1 && y >= TOWN.y0 - 1 && y <= TOWN.y1 + 1; }
