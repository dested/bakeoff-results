import { makeRng } from "./rng.js";

export const WORLD_W = 1600;
export const WORLD_H = 900;

export const PROD_BY_SIZE = [0, 3.3, 6.0, 9.8];
export const RADIUS_BY_SIZE = [0, 11, 15, 21];
export const START_GARRISON = 75;

function star(x, y, size, owner = -1, g = 0) {
  return { x, y, size, owner, g };
}

export function generateMap(seed, sides) {
  const rng = makeRng("gen:" + seed + ":" + sides);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const stars = [];
  const step = (Math.PI * 2) / sides;
  const baseA = rng() * Math.PI * 2;
  const startR = Math.min(WORLD_W, WORLD_H) * (0.36 + rng() * 0.05);

  for (let i = 0; i < sides; i++) {
    const a = baseA + i * step;
    stars.push(star(cx + Math.cos(a) * startR, cy + Math.sin(a) * startR * 0.92, 2, i, START_GARRISON));
  }

  const minDist = 78;
  const margin = 85;
  const placements = Math.max(3, Math.min(9, Math.round((sides * 5 + 4) / sides)));
  let placed = 0;
  let guard = 0;
  while (placed < placements && guard < 4000) {
    guard++;
    const a = rng() * Math.PI * 2;
    const r = 90 + Math.pow(rng(), 0.7) * (Math.min(WORLD_W, WORLD_H) * 0.46);
    let px = cx + Math.cos(a) * r;
    let py = cy + Math.sin(a) * r * 0.9;
    px = Math.max(margin, Math.min(WORLD_W - margin, px));
    py = Math.max(margin, Math.min(WORLD_H - margin, py));
    let ok = true;
    for (const s of stars) {
      const dx = s.x - px;
      const dy = s.y - py;
      if (dx * dx + dy * dy < minDist * minDist) { ok = false; break; }
    }
    if (!ok) continue;
    const sizeRoll = rng();
    const size = sizeRoll < 0.55 ? 1 : sizeRoll < 0.9 ? 2 : 3;
    const gBase = size === 1 ? 24 + rng() * 12 : size === 2 ? 42 + rng() * 18 : 78 + rng() * 26;
    for (let i = 0; i < sides; i++) {
      const ang = baseA + i * step;
      const dx = px - cx;
      const dy = py - cy;
      const rx = cx + dx * Math.cos(ang) - dy * Math.sin(ang);
      const ry = cy + dx * Math.sin(ang) + dy * Math.cos(ang);
      if (rx < margin - 30 || rx > WORLD_W - margin + 30 || ry < margin - 30 || ry > WORLD_H - margin + 30) { ok = false; break; }
      for (const s of stars) {
        const ddx = s.x - rx;
        const ddy = s.y - ry;
        if (ddx * ddx + ddy * ddy < minDist * minDist * 0.82) { ok = false; break; }
      }
      if (!ok) break;
    }
    if (!ok) continue;
    for (let i = 0; i < sides; i++) {
      const ang = baseA + i * step;
      const dx = px - cx;
      const dy = py - cy;
      const rx = cx + dx * Math.cos(ang) - dy * Math.sin(ang);
      const ry = cy + dx * Math.sin(ang) + dy * Math.cos(ang);
      stars.push(star(rx, ry, size, -1, Math.round(gBase)));
    }
    placed++;
  }
  return { name: "Generated", idea: "seeded, rotationally fair", w: WORLD_W, h: WORLD_H, stars };
}

function ringStars(list, cx, cy, r, n, a0, fn) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    list.push(fn(cx + Math.cos(a) * r, cy + Math.sin(a) * r, i, a));
  }
}

function buildHandmade() {
  const maps = [];
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  {
    const stars = [];
    const corners = [[240, 190], [1360, 190], [240, 710], [1360, 710]];
    corners.forEach(([x, y], i) => stars.push(star(x, y, 2, i, START_GARRISON)));
    ringStars(stars, cx, cy, 175, 8, Math.PI / 8, (x, y, i) => star(x, y, i % 2 === 0 ? 2 : 1, -1, i % 2 === 0 ? 16 : 9));
    corners.forEach(([x, y]) => stars.push(star(cx + (x - cx) * 0.52, cy + (y - cy) * 0.52, 1, -1, 8)));
    maps.push({ name: "Crossroads", idea: "four corners, one rich middle; whoever holds the ring feeds four fronts", w: WORLD_W, h: WORLD_H, stars });
  }

  {
    const stars = [];
    stars.push(star(140, cy, 2, 0, START_GARRISON));
    stars.push(star(WORLD_W - 140, cy, 2, 1, START_GARRISON));
    const cols = [520, 800, 1080];
    const rows = [230, cy, 670];
    cols.forEach((x, ci) => rows.forEach((y, ri) => {
      const size = ci === 1 ? 2 : 1;
      const g = ci === 1 ? (ri === 1 ? 22 : 14) : (ri === 1 ? 12 : 8);
      stars.push(star(x, y, size, -1, g));
    }));
    stars.push(star(cx, 120, 1, -1, 8));
    stars.push(star(cx, WORLD_H - 120, 1, -1, 8));
    maps.push({ name: "Two Rivers", idea: "three lanes between two homes; the middle column is richest and most watched", w: WORLD_W, h: WORLD_H, stars });
  }

  {
    const stars = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      stars.push(star(cx + Math.cos(a) * 385, cy + Math.sin(a) * 330, 2, i, START_GARRISON));
    }
    stars.push(star(cx, cy, 3, -1, 30));
    ringStars(stars, cx, cy, 120, 6, 0, (x, y) => star(x, y, 1, -1, 9));
    ringStars(stars, cx, cy, 385, 6, (Math.PI / 6) - Math.PI / 2, (x, y) => star(x, y * 0.86 + cy * 0.14, 1, -1, 7));
    maps.push({ name: "The Ring", idea: "six homes around a fat middle; neighbours are also your first enemies", w: WORLD_W, h: WORLD_H, stars });
  }

  {
    const stars = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      stars.push(star(cx + Math.cos(a) * 340, cy + Math.sin(a) * 300, 2, i, START_GARRISON));
    }
    stars.push(star(cx, cy, 3, -1, 28));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2 + Math.PI / 3;
      stars.push(star(cx + Math.cos(a) * 190, cy + Math.sin(a) * 165, 2, -1, 15));
      stars.push(star(cx + Math.cos(a) * 300, cy + Math.sin(a) * 262, 1, -1, 8));
    }
    maps.push({ name: "Anvil", idea: "a triangle of homes around one big prize; two gates in, one way out", w: WORLD_W, h: WORLD_H, stars });
  }

  {
    const stars = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      stars.push(star(cx + Math.cos(a) * 400, cy + Math.sin(a) * 345, 2, i, START_GARRISON));
    }
    stars.push(star(cx, cy, 3, -1, 26));
    ringStars(stars, cx, cy, 150, 5, -Math.PI / 2, (x, y) => star(x, y, 2, -1, 14));
    ringStars(stars, cx, cy, 285, 10, -Math.PI / 2 + Math.PI / 10, (x, y) => star(x, y, 1, -1, 7));
    maps.push({ name: "Shoals", idea: "five scattered homes, a rich archipelago between; long lanes get intercepted", w: WORLD_W, h: WORLD_H, stars });
  }

  {
    const stars = [];
    stars.push(star(130, cy, 2, 0, START_GARRISON));
    stars.push(star(WORLD_W - 130, cy, 2, 1, START_GARRISON));
    const chain = [[380, 620], [560, 700], [760, 640], [900, 500], [1060, 380], [1240, 300]];
    chain.forEach(([x, y], i) => stars.push(star(x, y, i === 2 || i === 3 ? 2 : 1, -1, i === 2 || i === 3 ? 15 : 9)));
    const detour = [[420, 250], [640, 170], [880, 170], [1120, 220], [1260, 430], [1180, 640], [960, 760], [700, 800], [460, 740]];
    detour.forEach(([x, y], i) => stars.push(star(x, y, i % 3 === 1 ? 2 : 1, -1, i % 3 === 1 ? 13 : 8)));
    maps.push({ name: "Gauntlet", idea: "a narrow S through the middle and two wide flanks around it", w: WORLD_W, h: WORLD_H, stars });
  }

  return maps;
}

export const HANDMADE = buildHandmade();

export function getMap(spec) {
  if (typeof spec === "string" && spec.startsWith("gen:")) {
    const [, seed, sides] = spec.split(":");
    return generateMap(seed, parseInt(sides, 10));
  }
  return spec;
}