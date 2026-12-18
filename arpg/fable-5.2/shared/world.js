// Deterministic world generation shared by server, client and bots.
// One continuous map: Lasthearth (town, south) -> Ashen Fields -> Drownwood -> Sunless Abbey -> Eclipse Altar (north).
import { mulberry32, hash2, fbm, noise2, clamp, lerp } from './util.js';
import { ZONES } from './defs.js';

export const T = {
  CLIFF: 0, GRASS: 1, ROAD: 2, COBBLE: 3, MUD: 4, WATER: 5, STONE: 6, WALL: 7, TREE: 8, FENCE: 9,
  BRIDGE: 10, ARENA: 11, DIRT: 12, ROCK: 13, GRAVE: 14, PILLAR: 15, HEARTH: 16,
};
// 0 walkable, 1 blocks movement, 2 blocks movement + projectiles
export const T_SOLID = [2, 0, 0, 0, 0, 1, 0, 2, 2, 1, 0, 0, 0, 2, 1, 2, 2];

export const WORLD_W = 224, WORLD_H = 448;
export const WORLD_SEED = 90210;
const CX = 112;
export const TOWN = { x0: 86, x1: 138, y0: 384, y1: 436, cx: 112, cy: 410 };
export const ARENA = { x: 112, y: 30, r: 15 };
const RIVER_Y = 267, ABBEY_Y = 150, NAVE_Y0 = 46, NAVE_Y1 = 98;

let cached = null;
export function getWorld() { return cached || (cached = makeWorld(WORLD_SEED)); }

export function makeWorld(seed = WORLD_SEED) {
  const W = WORLD_W, H = WORLD_H;
  const tiles = new Uint8Array(W * H);
  const rnd = mulberry32(seed);
  const props = [], lights = [], camps = [];
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x, y, t) => { if (inb(x, y)) tiles[idx(x, y)] = t; };
  const get = (x, y) => (inb(x, y) ? tiles[idx(x, y)] : T.CLIFF);

  // meander amplitude: 0 near town and near the abbey nave
  const amp = (y) => clamp((372 - y) / 40, 0, 1) * clamp((y - 112) / 40, 0, 1);
  const cxAt = (y) => CX + (noise2(y * 0.012, 3.3, seed) - 0.5) * 2 * 30 * amp(y);
  const roadX = (y) => cxAt(y) + (noise2(y * 0.045, 9.1, seed + 5) - 0.5) * 2 * 9 * amp(y);
  const hwAt = (y) => {
    if (y >= TOWN.y0 - 4) return 40;
    if (y >= RIVER_Y) return lerp(46, 64, clamp((TOWN.y0 - y) / 30, 0, 1));
    if (y >= ABBEY_Y) return 58;
    if (y >= NAVE_Y1) return 48;
    return 26;
  };
  const zoneAt = (x, y) => {
    if (x >= TOWN.x0 && x <= TOWN.x1 && y >= TOWN.y0 && y <= TOWN.y1) return 0;
    if (y >= RIVER_Y) return 1;
    if (y > ABBEY_Y + 1) return 2;
    if (y >= NAVE_Y0 + 2) return 3;
    return 4;
  };

  // ---------------- base terrain ----------------
  for (let y = 0; y < H; y++) {
    const c = cxAt(y), hw = hwAt(y), rx = roadX(y);
    for (let x = 0; x < W; x++) {
      const edge = hw + (fbm(x * 0.07, y * 0.07, seed + 1) - 0.5) * 16;
      const d = Math.abs(x + 0.5 - c);
      if (d > edge || y < 8 || y > H - 6 || x < 3 || x > W - 4) { tiles[idx(x, y)] = T.CLIFF; continue; }
      const z = zoneAt(x, y);
      const h = hash2(x, y, seed + 2);
      const dRoad = Math.abs(x + 0.5 - rx);
      let t;
      if (z <= 1) {
        t = fbm(x * 0.11, y * 0.11, seed + 3) > 0.6 ? T.DIRT : T.GRASS;
        if (dRoad < 1.8 && y >= RIVER_Y) t = T.ROAD;
        else if (dRoad > 4 && h < 0.011) t = T.TREE;
        else if (dRoad > 3 && h > 0.996) t = T.ROCK;
      } else if (z === 2) {
        t = T.MUD;
        const pool = fbm(x * 0.075, y * 0.075, seed + 4);
        const dens = 0.02 + 0.09 * fbm(x * 0.05, y * 0.05, seed + 6);
        if (dRoad < 1.6) t = T.ROAD;
        else if (pool > 0.665 && dRoad > 5 && y < RIVER_Y - 8 && y > ABBEY_Y + 6) t = T.WATER;
        else if (dRoad > 3 && h < dens) t = T.TREE;
        else if (dRoad > 3 && h > 0.994) t = T.ROCK;
        else if (pool < 0.36) t = T.GRASS;
      } else {
        t = fbm(x * 0.1, y * 0.1, seed + 7) > 0.47 ? T.STONE : T.DIRT;
        if (dRoad < 2.2) t = T.STONE;
        else if (dRoad > 4 && h < 0.006) t = T.TREE;
        else if (dRoad > 4 && h > 0.995) t = T.ROCK;
      }
      tiles[idx(x, y)] = t;
    }
  }

  // ---------------- river + bridge ----------------
  const bridgeX = Math.round(roadX(RIVER_Y));
  for (let x = 0; x < W; x++) {
    const ry = RIVER_Y + (noise2(x * 0.05, 1.7, seed + 8) - 0.5) * 7;
    for (let y = RIVER_Y - 9; y <= RIVER_Y + 9; y++) {
      if (get(x, y) === T.CLIFF) continue;
      if (Math.abs(y + 0.5 - ry) < 3.4) set(x, y, T.WATER);
    }
  }
  for (let y = RIVER_Y - 9; y <= RIVER_Y + 9; y++) {
    for (let x = bridgeX - 3; x <= bridgeX + 3; x++) {
      const t = get(x, y);
      if (t === T.WATER) set(x, y, T.BRIDGE);
      else if (t === T.TREE || t === T.ROCK) set(x, y, T.ROAD);
    }
  }
  props.push({ t: 'bridge', x: bridgeX + 0.5, y: RIVER_Y + 0.5, r: 0, s: 1 });

  // ---------------- town ----------------
  const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t); };
  rect(TOWN.x0 - 6, TOWN.y0 - 2, TOWN.x1 + 6, TOWN.y1 + 6, T.GRASS);
  rect(TOWN.x0, TOWN.y0, TOWN.x1, TOWN.y1, T.COBBLE);
  for (let x = TOWN.x0; x <= TOWN.x1; x++) { set(x, TOWN.y0, T.WALL); set(x, TOWN.y0 + 1, T.WALL); set(x, TOWN.y1, T.WALL); set(x, TOWN.y1 - 1, T.WALL); }
  for (let y = TOWN.y0; y <= TOWN.y1; y++) { set(TOWN.x0, y, T.WALL); set(TOWN.x0 + 1, y, T.WALL); set(TOWN.x1, y, T.WALL); set(TOWN.x1 - 1, y, T.WALL); }
  rect(TOWN.x0 - 8, TOWN.y1 + 1, TOWN.x1 + 8, TOWN.y1 + 8, T.CLIFF);
  rect(109, TOWN.y0, 115, TOWN.y0 + 1, T.COBBLE); // the Cinder Gate
  for (let y = TOWN.y0 - 14; y < TOWN.y0; y++) for (let x = 110; x <= 114; x++) set(x, y, T.ROAD);
  props.push({ t: 'gatearch', x: 112.5, y: TOWN.y0 + 1, r: 0, s: 1 });
  // houses (solid blocks with roofs)
  const houses = [[90, 389, 99, 396], [125, 389, 134, 396], [90, 401, 97, 408], [127, 401, 134, 408], [90, 414, 98, 421], [126, 414, 134, 421], [99, 427, 106, 432], [118, 427, 125, 432], [90, 426, 95, 432], [129, 426, 134, 432]];
  houses.forEach(([x0, y0, x1, y1], i) => {
    rect(x0, y0, x1, y1, T.WALL);
    props.push({ t: 'house', x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, r: 0, s: 1, v: i });
  });
  // the Hearth
  rect(111, 409, 113, 411, T.HEARTH);
  props.push({ t: 'hearth', x: 112.5, y: 410.5, r: 0, s: 1 });
  lights.push({ x: 112.5, y: 410.5, c: 0xff8a3a, r: 26, i: 3.2, h: 3.2, k: 'hearth' });
  const torch = (x, y, k = 'torch') => { props.push({ t: k, x, y, r: 0, s: 1 }); lights.push({ x, y, c: 0xffa050, r: 11, i: 1.5, h: 2.4, k: 'torch' }); };
  torch(108.3, 386.6); torch(116.7, 386.6); torch(108.3, 383.2); torch(116.7, 383.2);
  torch(100.5, 398.5); torch(124.5, 398.5); torch(100.5, 423.5); torch(124.5, 423.5); torch(107.5, 433.5); torch(117.5, 433.5);
  torch(88.5, 411.5); torch(136.5, 411.5);
  props.push({ t: 'stall', x: 103.5, y: 406.5, r: Math.PI / 2, s: 1, v: 0 });
  props.push({ t: 'stall', x: 121.5, y: 406.5, r: -Math.PI / 2, s: 1, v: 1 });
  props.push({ t: 'anvil', x: 121.5, y: 417.5, r: 0, s: 1 });
  props.push({ t: 'well', x: 104.5, y: 419.5, r: 0, s: 1 });
  set(104, 419, T.ROCK); set(121, 417, T.FENCE);
  for (const [x, y] of [[100.5, 391.5], [101.5, 392.6], [123.5, 391.5], [98.6, 410.5], [125.6, 410.2], [116.5, 426], [108.5, 426.2]]) {
    props.push({ t: rnd() < 0.5 ? 'crate' : 'barrel', x, y, r: rnd() * 6.28, s: 0.9 + rnd() * 0.3 });
  }
  props.push({ t: 'banner', x: 107.5, y: 386.3, r: 0, s: 1 }); props.push({ t: 'banner', x: 117.5, y: 386.3, r: 0, s: 1 });

  const npcs = [
    { id: 'quarter', x: 104.5, y: 405.5, f: 0.3 },
    { id: 'gambler', x: 120.5, y: 405.5, f: Math.PI - 0.3 },
    { id: 'keeper', x: 112.5, y: 414.2, f: -Math.PI / 2 },
    { id: 'smith', x: 120.5, y: 418.6, f: Math.PI + 0.5 },
  ];

  // ---------------- abbey wall + nave + arena ----------------
  const gateX = Math.round(roadX(ABBEY_Y));
  for (let x = 0; x < W; x++) {
    if (get(x, ABBEY_Y) === T.CLIFF && get(x, ABBEY_Y + 1) === T.CLIFF) continue;
    if (Math.abs(x - gateX) <= 3) { set(x, ABBEY_Y, T.STONE); set(x, ABBEY_Y + 1, T.STONE); continue; }
    set(x, ABBEY_Y, T.WALL); set(x, ABBEY_Y + 1, T.WALL);
  }
  props.push({ t: 'gatearch', x: gateX + 0.5, y: ABBEY_Y + 1, r: 0, s: 1.15, v: 1 });
  // outer cliffs close around the nave
  for (let y = 8; y < NAVE_Y1; y++) for (let x = 0; x < W; x++) {
    const inNave = x >= 103 && x <= 121 && y >= NAVE_Y0 - 1;
    const inArena = Math.hypot(x + 0.5 - ARENA.x, y + 0.5 - ARENA.y) < ARENA.r + 2.2;
    if (!inNave && !inArena) set(x, y, T.CLIFF);
  }
  for (let y = NAVE_Y0 - 1; y < NAVE_Y1; y++) {
    for (let x = 103; x <= 121; x++) set(x, y, (x === 103 || x === 121) ? T.WALL : T.STONE);
    if (y % 6 === 2 && y < NAVE_Y1 - 3 && y > NAVE_Y0 + 2) { set(106, y, T.PILLAR); set(118, y, T.PILLAR); props.push({ t: 'pillar', x: 106.5, y: y + 0.5, r: 0, s: 1 }, { t: 'pillar', x: 118.5, y: y + 0.5, r: 0, s: 1 }); }
    if (y % 12 === 5) { for (const bx of [108.5, 116.5]) { props.push({ t: 'brazier', x: bx, y: y + 0.5, r: 0, s: 0.8, v: 1 }); lights.push({ x: bx, y: y + 0.5, c: 0x7fb4ff, r: 10, i: 1.3, h: 1.6, k: 'cold' }); } }
  }
  // widen the mouth of the nave into the abbey grounds
  for (let x = 97; x <= 127; x++) { if (get(x, NAVE_Y1) === T.CLIFF) set(x, NAVE_Y1, T.STONE); }
  for (let y = 0; y < 50; y++) for (let x = 80; x < 146; x++) {
    const d = Math.hypot(x + 0.5 - ARENA.x, y + 0.5 - ARENA.y);
    if (d < ARENA.r) set(x, y, T.ARENA);
    else if (d < ARENA.r + 2.2 && !(Math.abs(x + 0.5 - ARENA.x) < 3.5 && y > ARENA.y)) set(x, y, T.WALL);
    else if (d < ARENA.r + 2.2) set(x, y, T.ARENA);
  }
  const braziers = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    braziers.push({ x: ARENA.x + Math.cos(a) * 9.5, y: ARENA.y + Math.sin(a) * 9.5 });
  }
  props.push({ t: 'altar', x: ARENA.x, y: ARENA.y - 11, r: 0, s: 1 });

  // ---------------- abbey grounds: cloisters, graveyards ----------------
  const zr = mulberry32(seed + 99);
  const walkableT = (t) => T_SOLID[t] === 0;
  for (let n = 0; n < 9; n++) {
    const w = 9 + Math.floor(zr() * 8), h = 8 + Math.floor(zr() * 7);
    const y0 = 102 + Math.floor(zr() * 36), c = cxAt(y0);
    const side = zr() < 0.5 ? -1 : 1;
    const x0 = Math.round(c + side * (8 + zr() * 26)) - (side < 0 ? w : 0);
    if (Math.abs(x0 + w / 2 - roadX(y0 + h / 2)) < w / 2 + 4) continue;
    let ok = true;
    for (let y = y0 - 1; y <= y0 + h + 1 && ok; y++) for (let x = x0 - 1; x <= x0 + w + 1; x++) { const t = get(x, y); if (t === T.CLIFF || t === T.WALL) { ok = false; break; } }
    if (!ok) continue;
    if (n % 3 === 0) { // graveyard
      for (let y = y0; y < y0 + h; y += 3) for (let x = x0; x < x0 + w; x += 2) if (zr() < 0.62 && walkableT(get(x, y))) { set(x, y, T.GRAVE); props.push({ t: 'grave', x: x + 0.5, y: y + 0.5, r: (zr() - 0.5) * 0.5, s: 0.85 + zr() * 0.4, v: Math.floor(zr() * 3) }); }
      props.push({ t: 'candles', x: x0 + w / 2, y: y0 + h / 2 + 0.5, r: 0, s: 1 });
      lights.push({ x: x0 + w / 2, y: y0 + h / 2 + 0.5, c: 0x86a8ff, r: 9, i: 1.1, h: 0.8, k: 'cold' });
    } else { // ruined cloister: broken wall ring with wide gaps, pillars inside
      for (let x = x0; x < x0 + w; x++) for (const y of [y0, y0 + h - 1]) if (Math.abs(x - (x0 + w / 2)) > 2 && zr() < 0.72 && walkableT(get(x, y))) set(x, y, T.WALL);
      for (let y = y0; y < y0 + h; y++) for (const x of [x0, x0 + w - 1]) if (Math.abs(y - (y0 + h / 2)) > 2 && zr() < 0.72 && walkableT(get(x, y))) set(x, y, T.WALL);
      for (const [px, py] of [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) if (walkableT(get(px, py))) { set(px, py, T.PILLAR); props.push({ t: zr() < 0.5 ? 'pillar' : 'brokenpillar', x: px + 0.5, y: py + 0.5, r: zr() * 6.28, s: 1 }); }
      if (zr() < 0.7) { props.push({ t: 'statue', x: x0 + w / 2 + 0.5, y: y0 + h / 2 + 0.5, r: zr() * 6.28, s: 1 }); set(Math.floor(x0 + w / 2), Math.floor(y0 + h / 2), T.PILLAR); }
    }
  }

  // ---------------- fields: ruined cottages, fences, wrecks ----------------
  for (let n = 0; n < 9; n++) {
    const y0 = 282 + Math.floor(zr() * 86), c = roadX(y0);
    const side = zr() < 0.5 ? -1 : 1;
    const x0 = Math.round(c + side * (9 + zr() * 34));
    const w = 6 + Math.floor(zr() * 4), h = 5 + Math.floor(zr() * 3);
    let ok = true;
    for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w; x++) if (get(x, y) === T.CLIFF || get(x, y) === T.ROAD) { ok = false; break; }
    if (!ok) continue;
    if (n % 2 === 0) {
      for (let x = x0; x < x0 + w; x++) for (const y of [y0, y0 + h - 1]) if (zr() < 0.66 && Math.abs(x - x0 - w / 2) > 1) set(x, y, T.WALL);
      for (let y = y0; y < y0 + h; y++) for (const x of [x0, x0 + w - 1]) if (zr() < 0.66) set(x, y, T.WALL);
      props.push({ t: 'campfire', x: x0 + w / 2, y: y0 + h / 2, r: 0, s: 1 });
      lights.push({ x: x0 + w / 2, y: y0 + h / 2, c: 0xff7a30, r: 10, i: 1.5, h: 0.7, k: 'fire' });
    } else {
      const horiz = zr() < 0.5;
      for (let i = 0; i < 8 + Math.floor(zr() * 8); i++) { const x = horiz ? x0 + i : x0, y = horiz ? y0 : y0 + i; if (zr() < 0.8 && walkableT(get(x, y))) set(x, y, T.FENCE); }
      props.push({ t: 'wagon', x: x0 + 2.5, y: y0 + 2.5, r: zr() * 6.28, s: 1 });
      lights.push({ x: x0 + 2.5, y: y0 + 2.5, c: 0xff6a20, r: 9, i: 1.3, h: 1.0, k: 'fire' });
      set(x0 + 2, y0 + 2, T.FENCE);
    }
  }

  // ---------------- waypoints ----------------
  const waypoints = [
    { id: 'town', name: 'Lasthearth', x: 112.5, y: 398.5, zone: 0 },
    { id: 'bridge', name: 'The Weeping Bridge', x: bridgeX + 0.5, y: RIVER_Y - 12.5, zone: 2 },
    { id: 'abbey', name: 'The Abbey Doors', x: gateX + 0.5, y: ABBEY_Y - 6.5, zone: 3 },
    { id: 'altar', name: 'The Nave', x: 112.5, y: NAVE_Y1 - 6.5, zone: 3 },
  ];
  for (const w of waypoints) {
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const tx = Math.floor(w.x) + x, ty = Math.floor(w.y) + y; if (T_SOLID[get(tx, ty)] && get(tx, ty) !== T.CLIFF) set(tx, ty, w.zone === 0 ? T.COBBLE : T.STONE); else if (w.zone !== 0 && get(tx, ty) !== T.CLIFF && Math.abs(x) < 2 && Math.abs(y) < 2) set(tx, ty, T.STONE); }
    props.push({ t: 'waystone', x: w.x, y: w.y, r: 0, s: 1, id: w.id });
    lights.push({ x: w.x, y: w.y, c: 0x7fe0ff, r: 8, i: 1.1, h: 1.5, k: 'way' });
  }

  // ---------------- road lanterns, mushrooms ----------------
  for (let y = TOWN.y0 - 10; y > ABBEY_Y + 4; y -= 21) {
    if (Math.abs(y - RIVER_Y) < 12) continue;
    const x = Math.round(roadX(y)) + (Math.floor(y / 21) % 2 ? 3 : -3);
    if (T_SOLID[get(x, y)] === 0) { set(x, y, T.FENCE); props.push({ t: 'lantern', x: x + 0.5, y: y + 0.5, r: 0, s: 1 }); lights.push({ x: x + 0.5, y: y + 0.5, c: 0xffb060, r: 10, i: 1.2, h: 2.6, k: 'lantern' }); }
  }
  for (const by of [RIVER_Y - 8, RIVER_Y + 8]) for (const bx of [bridgeX - 3.5, bridgeX + 4.5]) { props.push({ t: 'lantern', x: bx, y: by + 0.5, r: 0, s: 1 }); lights.push({ x: bx, y: by + 0.5, c: 0xffb060, r: 9, i: 1.2, h: 2.6, k: 'lantern' }); }
  for (let n = 0; n < 70; n++) {
    const y = ABBEY_Y + 6 + Math.floor(zr() * (RIVER_Y - ABBEY_Y - 16)), x = Math.round(cxAt(y) + (zr() - 0.5) * 100);
    if (get(x, y) !== T.MUD && get(x, y) !== T.GRASS) continue;
    props.push({ t: 'mushroom', x: x + 0.5, y: y + 0.5, r: zr() * 6.28, s: 0.7 + zr() * 0.8 });
    if (n % 2 === 0) lights.push({ x: x + 0.5, y: y + 0.5, c: 0x3fffc0, r: 7, i: 0.9, h: 0.5, k: 'shroom' });
  }

  // ---------------- props from tiles ----------------
  const solid = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tiles[idx(x, y)];
    solid[idx(x, y)] = T_SOLID[t];
    const h = hash2(x, y, seed + 11), h2 = hash2(x, y, seed + 12);
    const z = zoneAt(x, y);
    if (t === T.TREE) props.push({ t: z === 2 ? 'swamptree' : z >= 3 ? 'deadpine' : 'deadtree', x: x + 0.5, y: y + 0.5, r: h * 6.28, s: 0.8 + h2 * 0.6, v: Math.floor(h * 4) });
    else if (t === T.ROCK && !(x === 104 && y === 419)) props.push({ t: 'rock', x: x + 0.5, y: y + 0.5, r: h * 6.28, s: 0.7 + h2 * 0.7, v: Math.floor(h * 3) });
    else if ((t === T.GRASS || t === T.DIRT) && z === 1 && h > 0.985) props.push({ t: h2 < 0.3 ? 'bones' : h2 < 0.6 ? 'stump' : 'deadbush', x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.5 });
    else if ((t === T.MUD || t === T.GRASS) && z === 2 && h > 0.975) props.push({ t: h2 < 0.6 ? 'reeds' : 'deadbush', x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.6 });
    else if ((t === T.STONE || t === T.DIRT) && z === 3 && h > 0.988) props.push({ t: h2 < 0.5 ? 'bones' : 'rubble', x: x + 0.5, y: y + 0.5, r: h2 * 6.28, s: 0.8 + h2 * 0.5 });
  }

  // ---------------- reachability ----------------
  const reach = new Uint8Array(W * H);
  const spawn = { x: 112.5, y: 403.5 };
  {
    const q = [idx(Math.floor(spawn.x), Math.floor(spawn.y))]; reach[q[0]] = 1;
    while (q.length) {
      const c = q.pop(); const x = c % W, y = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny);
        if (reach[ni] || solid[ni]) continue; reach[ni] = 1; q.push(ni);
      }
    }
  }
  const open3 = (x, y) => { for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!inb(x + ox, y + oy) || !reach[idx(x + ox, y + oy)]) return false; } return true; };

  // ---------------- monster camps ----------------
  const cr = mulberry32(seed + 7);
  const pick = (table) => { let tot = 0; for (const e of table) tot += e[1]; let r = cr() * tot; for (const e of table) { r -= e[1]; if (r <= 0) return e[0]; } return table[0][0]; };
  const bands = [[1, RIVER_Y + 8, TOWN.y0 - 17], [2, ABBEY_Y + 8, RIVER_Y - 20], [3, NAVE_Y1 + 4, ABBEY_Y - 12]];
  for (const [z, ya, yb] of bands) {
    const zone = ZONES[z];
    const cell = z === 1 ? 13 : 14;
    for (let gy = ya; gy < yb; gy += cell) for (let gx = 20; gx < W - 20; gx += cell) {
      let px = 0, py = 0, ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        px = Math.floor(gx + cr() * cell); py = Math.floor(gy + cr() * cell);
        ok = inb(px, py) && open3(px, py) && zoneAt(px, py) === z;
        if (ok) for (const w of waypoints) if (Math.hypot(px - w.x, py - w.y) < 12) ok = false;
      }
      if (!ok) continue;
      const prog = clamp((yb - py) / (yb - ya), 0, 1);
      let lvl = Math.round(lerp(zone.lvl[0], zone.lvl[1], prog) + (cr() - 0.5) * 0.9);
      lvl = clamp(lvl, zone.lvl[0], zone.lvl[1]);
      const near = z === 1 && py > TOWN.y0 - 46;
      if (near && cr() < 0.35) continue;
      const elite = !near && cr() < 0.24;
      let type = near ? (cr() < 0.75 ? 'husk' : 'hound') : pick(zone.table);
      if (elite && (type === 'bloat' || type === 'rootling' || type === 'eye')) type = z === 1 ? 'husk' : z === 2 ? 'brute' : 'knight';
      const second = !near && cr() < 0.45 ? pick(zone.table) : null;
      let n = near ? 2 + Math.floor(cr() * 2) : type === 'rootling' ? 7 + Math.floor(cr() * 4) : type === 'brute' || type === 'eye' ? 1 + Math.floor(cr() * 2) : type === 'witch' || type === 'chanter' ? 1 : 3 + Math.floor(cr() * 3);
      const mobs = [];
      if (elite) { mobs.push([type, 2]); const mt = type === 'brute' ? 'thorn' : type; for (let i = 0; i < 3 + Math.floor(cr() * 2); i++) mobs.push([mt, 1]); }
      else {
        for (let i = 0; i < n; i++) mobs.push([type, 0]);
        if (type === 'witch' || type === 'chanter') { const esc = z === 2 ? 'thorn' : 'knight'; for (let i = 0; i < 3; i++) mobs.push([i < 2 ? esc : (z === 2 ? 'hound' : 'husk'), 0]); }
        else if (second && second !== type) { const m = second === 'rootling' ? 4 : second === 'brute' || second === 'eye' || second === 'witch' || second === 'chanter' ? 1 : 2; for (let i = 0; i < m; i++) mobs.push([second, 0]); }
      }
      camps.push({ x: px + 0.5, y: py + 0.5, zone: z, lvl, elite, mobs });
    }
  }
  // the nave: fixed guard packs before the altar
  camps.push({ x: 112.5, y: 84.5, zone: 3, lvl: 12, elite: false, mobs: [['knight', 0], ['knight', 0], ['knight', 0], ['chanter', 0]] });
  camps.push({ x: 112.5, y: 70.5, zone: 3, lvl: 12, elite: true, mobs: [['knight', 2], ['wraith', 1], ['wraith', 1], ['knight', 1]] });
  camps.push({ x: 112.5, y: 58.5, zone: 3, lvl: 12, elite: false, mobs: [['eye', 0], ['eye', 0], ['wraith', 0], ['wraith', 0], ['wraith', 0]] });

  const road = [];
  for (let y = TOWN.y0 + 14; y >= NAVE_Y0; y -= 4) road.push([y > TOWN.y0 - 14 ? 112.5 : y < NAVE_Y1 + 6 ? 112.5 : Math.round(roadX(y)) + 0.5, y + 0.5]);

  const world = {
    W, H, seed, tiles, solid, props, lights, camps, road,
    pois: { spawn, hearth: { x: 112.5, y: 410.5 }, gate: { x: 112.5, y: TOWN.y0 + 1 }, outside: { x: 112.5, y: TOWN.y0 - 8 }, waypoints, npcs, arena: ARENA, braziers, bossSpawn: { x: ARENA.x, y: ARENA.y - 4 }, bridge: { x: bridgeX + 0.5, y: RIVER_Y + 0.5 }, abbeyGate: { x: gateX + 0.5, y: ABBEY_Y + 0.5 } },
    zoneAt, roadX, reach,
    tileAt: (x, y) => get(Math.floor(x), Math.floor(y)),
    inTown: (x, y) => x >= TOWN.x0 && x <= TOWN.x1 + 1 && y >= TOWN.y0 && y <= TOWN.y1 + 1,
  };
  return world;
}
