// Shared helpers: deterministic RNG, noise, collision/movement, pathfinding.
// Used by server, client (prediction) and bots, so everything here must be deterministic.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

// value noise in [0,1]
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, seed = 0, oct = 3) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += noise2(x * f, y * f, seed + i * 17) * amp; n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

// ---------------------------------------------------------------------------
// Collision. world.solid is a Uint8Array(W*H): 0 walkable, 1 blocks movement,
// 2 blocks movement and projectiles / line of sight.
// ---------------------------------------------------------------------------
export function solidAt(world, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= world.W || ty >= world.H) return 2;
  return world.solid[ty * world.W + tx];
}

export function boxBlocked(world, x, y, r) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  const W = world.W, H = world.H, s = world.solid;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
      if (s[ty * W + tx]) return true;
    }
  }
  return false;
}

// Move a circle (treated as an AABB of half-size r) by (dx,dy) with sliding. Mutates e.x/e.y.
// Returns the distance actually moved.
export function moveCircle(world, e, dx, dy, r) {
  const ox = e.x, oy = e.y;
  // subdivide long steps so we never tunnel through 1-tile walls
  const len = Math.max(Math.abs(dx), Math.abs(dy));
  const n = Math.max(1, Math.ceil(len / 0.45));
  const sx = dx / n, sy = dy / n;
  for (let i = 0; i < n; i++) {
    if (sx !== 0) { if (!boxBlocked(world, e.x + sx, e.y, r)) e.x += sx; }
    if (sy !== 0) { if (!boxBlocked(world, e.x, e.y + sy, r)) e.y += sy; }
  }
  return Math.hypot(e.x - ox, e.y - oy);
}

// Step e toward (tx,ty). Returns true when arrived or stuck.
export function stepToward(world, e, tx, ty, speed, dt, r) {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.03) return true;
  const step = Math.min(d, speed * dt);
  const moved = moveCircle(world, e, (dx / d) * step, (dy / d) * step, r);
  if (d - step < 0.03) return true;
  return moved < step * 0.2;
}

// Follow a path (array of [x,y]) deterministically. e.path / e.pi mutate. Returns true while still moving.
// Identical on server and client so prediction matches.
export function followPath(world, e, speed, dt, r) {
  let budget = speed * dt;
  let guard = 0;
  while (e.path && e.pi < e.path.length && budget > 1e-6 && guard++ < 8) {
    const p = e.path[e.pi];
    const dx = p[0] - e.x, dy = p[1] - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.03) { e.pi++; continue; }
    const step = Math.min(d, budget);
    const moved = moveCircle(world, e, (dx / d) * step, (dy / d) * step, r);
    budget -= step;
    if (d - step < 0.03) { e.pi++; continue; }
    if (moved < step * 0.2) { e.pi++; budget = 0; } // stuck on this leg: skip to the next waypoint
  }
  if (!e.path || e.pi >= e.path.length) { e.path = null; e.pi = 0; return false; }
  return true;
}

// Where a blink from (x,y) toward (tx,ty) with max range lands. Shared so the client can predict it.
export function blinkDest(world, x, y, tx, ty, range, r = 0.4) {
  let dx = tx - x, dy = ty - y; const d = Math.hypot(dx, dy);
  if (d < 0.01) return [x, y];
  const len = Math.min(d, range); dx /= d; dy /= d;
  for (let l = len; l > 0.2; l -= 0.25) {
    const px = x + dx * l, py = y + dy * l;
    if (!boxBlocked(world, px, py, r)) return [px, py];
  }
  return [x, y];
}

// One tick of a dash: e.dash = {dx, dy, left, speed}. Returns false when the dash is over.
export function dashStep(world, e, dt, r = 0.4) {
  const d = e.dash; if (!d) return false;
  const step = Math.min(d.left, d.speed * dt);
  const moved = moveCircle(world, e, d.dx * step, d.dy * step, r);
  d.left -= step;
  if (d.left <= 0.001 || moved < step * 0.3) { e.dash = null; return false; }
  return true;
}

// Ray march for line of sight (level 2 solids block). Returns true if clear.
export function losClear(world, ax, ay, bx, by, level = 2) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 0.4);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (solidAt(world, ax + dx * t, ay + dy * t) >= level) return false;
  }
  return true;
}

// Can a body of radius r walk straight from a to b?
export function walkClear(world, ax, ay, bx, by, r = 0.4) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 0.4);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (boxBlocked(world, ax + dx * t, ay + dy * t, r)) return false;
  }
  return true;
}

// Find the nearest walkable point to (x,y) (spiral search). Returns [x,y] or null.
export function nearestOpen(world, x, y, r = 0.4, maxR = 8) {
  if (!boxBlocked(world, x, y, r)) return [x, y];
  const cx = Math.floor(x) + 0.5, cy = Math.floor(y) + 0.5;
  for (let rad = 1; rad <= maxR; rad++) {
    let best = null, bd = 1e9;
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== rad) continue;
        const px = cx + ox, py = cy + oy;
        if (!boxBlocked(world, px, py, r)) {
          const d = dist2(px, py, x, y);
          if (d < bd) { bd = d; best = [px, py]; }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

// ---------------------------------------------------------------------------
// A* on the tile grid (8-neighbour, no corner cutting), with string-pulling.
// Returns an array of [x,y] waypoints ending at the goal (or the closest reachable
// node if the goal is unreachable within maxNodes), or null.
// ---------------------------------------------------------------------------
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v; const top = v[0]; const lk = k.pop(), lv = v.pop(); const n = k.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}

const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

export function findPath(world, sx, sy, gx, gy, maxNodes = 6000, r = 0.4) {
  if (walkClear(world, sx, sy, gx, gy, r)) return [[gx, gy]];
  const W = world.W, H = world.H, solid = world.solid;
  const s0x = Math.floor(sx), s0y = Math.floor(sy);
  let g0x = Math.floor(gx), g0y = Math.floor(gy);
  if (g0x < 0 || g0y < 0 || g0x >= W || g0y >= H) return null;
  let goalExact = true;
  if (solid[g0y * W + g0x]) {
    const o = nearestOpen(world, gx, gy, 0.1, 6);
    if (!o) return null;
    g0x = Math.floor(o[0]); g0y = Math.floor(o[1]); goalExact = false;
  }
  const start = s0y * W + s0x, goal = g0y * W + g0x;
  const gScore = new Map(); const from = new Map(); const closed = new Set();
  const open = new Heap();
  gScore.set(start, 0); open.push(0, start);
  let best = start, bestH = Math.hypot(g0x - s0x, g0y - s0y), nodes = 0, found = false;
  while (open.size) {
    const cur = open.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    if (cur === goal) { found = true; best = cur; break; }
    if (++nodes > maxNodes) break;
    const cx = cur % W, cy = (cur / W) | 0, cg = gScore.get(cur);
    for (let i = 0; i < 8; i++) {
      const nx = cx + NB[i][0], ny = cy + NB[i][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (solid[ni] || closed.has(ni)) continue;
      if (i >= 4 && (solid[cy * W + nx] || solid[ny * W + cx])) continue;
      const ng = cg + NB[i][2];
      const og = gScore.get(ni);
      if (og !== undefined && og <= ng) continue;
      gScore.set(ni, ng); from.set(ni, cur);
      const h = Math.hypot(g0x - nx, g0y - ny);
      if (h < bestH) { bestH = h; best = ni; }
      open.push(ng + h * 1.05, ni);
    }
  }
  // reconstruct
  const pts = [];
  let c = best;
  while (c !== undefined && c !== start) { pts.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]); c = from.get(c); }
  pts.reverse();
  if (found && goalExact) { if (pts.length) pts[pts.length - 1] = [gx, gy]; else pts.push([gx, gy]); }
  if (!pts.length) return null;
  // string pulling
  const out = [];
  let ax = sx, ay = sy, i = 0;
  while (i < pts.length) {
    let j = Math.min(pts.length - 1, i + 24);
    while (j > i && !walkClear(world, ax, ay, pts[j][0], pts[j][1], r)) j--;
    out.push(pts[j]); ax = pts[j][0]; ay = pts[j][1]; i = j + 1;
  }
  return out;
}
