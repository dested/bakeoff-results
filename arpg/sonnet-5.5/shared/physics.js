// Grid collision + pathfinding shared by server, client prediction and bots.
// World units == grid cells. Cell (cx,cy) covers [cx,cx+1) x [cy,cy+1).
export function solidAt(map, grid, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= map.W || cy >= map.H) return true;
  return grid[cy * map.W + cx] !== 0;
}
export function circleBlocked(map, grid, x, y, r) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  const W = map.W, H = map.H;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx < 0 || cy < 0 || cx >= W || cy >= H || grid[cy * W + cx] !== 0) {
        const nx = x < cx ? cx : x > cx + 1 ? cx + 1 : x;
        const ny = y < cy ? cy : y > cy + 1 ? cy + 1 : y;
        const dx = x - nx, dy = y - ny;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
  }
  return false;
}
// Move a circle by (dx,dy) with wall sliding. Returns result in out[0],out[1].
const _out = [0, 0];
export function moveCircle(map, grid, x, y, dx, dy, r, out = _out) {
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len / 0.25));
  const sx = dx / steps, sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (!circleBlocked(map, grid, x + sx, y + sy, r)) { x += sx; y += sy; continue; }
    let moved = false;
    if (sx !== 0 && !circleBlocked(map, grid, x + sx, y, r)) { x += sx; moved = true; }
    if (sy !== 0 && !circleBlocked(map, grid, x, y + sy, r)) { y += sy; moved = true; }
    if (!moved) break;
  }
  out[0] = x; out[1] = y;
  return out;
}
// Push a circle out of any overlapping solid (used after teleports/spawns).
export function nearestOpen(map, grid, x, y, r) {
  if (!circleBlocked(map, grid, x, y, r)) return [x, y];
  for (let rad = 1; rad < 30; rad++) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
      if (!circleBlocked(map, grid, px, py, r)) return [px, py];
    }
  }
  return [x, y];
}
export function hasLOS(map, grid, x0, y0, x1, y1, r = 0.15) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const n = Math.ceil(len / 0.5);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (circleBlocked(map, grid, x0 + dx * t, y0 + dy * t, r)) return false;
  }
  return true;
}
// Walk-ability for a circle moving in a straight line (swept) — used for path smoothing
export function lineClear(map, grid, x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const n = Math.max(1, Math.ceil(len / 0.4));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (circleBlocked(map, grid, x0 + dx * t, y0 + dy * t, r)) return false;
  }
  return true;
}

// ---- A* over the cell grid (8-connected, no corner cutting, mild wall-hugging penalty) ----
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
let _g = null, _came = null, _closed = null, _gen = 0, _genArr = null, _heapIdx = null, _heapF = null;
function ensureBufs(n) {
  if (!_g || _g.length < n) {
    _g = new Float32Array(n); _came = new Int32Array(n); _closed = new Uint32Array(n); _genArr = new Uint32Array(n);
  }
}
export function findPath(map, grid, sx, sy, tx, ty, r = 0.42, maxNodes = 6000) {
  const W = map.W, H = map.H;
  let scx = Math.floor(sx), scy = Math.floor(sy), tcx = Math.floor(tx), tcy = Math.floor(ty);
  if (scx < 0 || scy < 0 || scx >= W || scy >= H) return null;
  // if target is blocked, search a nearby open cell
  if (solidAt(map, grid, tcx, tcy)) {
    let best = null, bd = 1e9;
    for (let ry = -3; ry <= 3; ry++) for (let rx = -3; rx <= 3; rx++) {
      const cx = tcx + rx, cy = tcy + ry;
      if (!solidAt(map, grid, cx, cy)) { const d = rx * rx + ry * ry; if (d < bd) { bd = d; best = [cx, cy]; } }
    }
    if (!best) return null;
    tcx = best[0]; tcy = best[1];
  }
  ensureBufs(W * H);
  _gen++;
  const open = []; // binary heap of [f, idx]
  const push = (f, i) => { open.push([f, i]); let c = open.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (open[p][0] <= open[c][0]) break; [open[p], open[c]] = [open[c], open[p]]; c = p; } };
  const pop = () => { const top = open[0]; const last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { let l = c * 2 + 1, rr = l + 1, m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (rr < open.length && open[rr][0] < open[m][0]) m = rr; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
  const si = scy * W + scx, ti = tcy * W + tcx;
  _g[si] = 0; _genArr[si] = _gen; _came[si] = -1;
  push(0, si);
  let nodes = 0, found = false;
  while (open.length && nodes < maxNodes) {
    const [, ci] = pop();
    if (_closed[ci] === _gen) continue;
    _closed[ci] = _gen; nodes++;
    if (ci === ti) { found = true; break; }
    const cx = ci % W, cy = (ci / W) | 0;
    for (let k = 0; k < 8; k++) {
      const nb = NB[k], nx = cx + nb[0], ny = cy + nb[1];
      if (solidAt(map, grid, nx, ny)) continue;
      if (k >= 4 && (solidAt(map, grid, cx + nb[0], cy) || solidAt(map, grid, cx, cy + nb[1]))) continue;
      const ni = ny * W + nx;
      if (_closed[ni] === _gen) continue;
      let cost = nb[2];
      // penalty for cells adjacent to solids (keeps paths off walls)
      if (solidAt(map, grid, nx + 1, ny) || solidAt(map, grid, nx - 1, ny) || solidAt(map, grid, nx, ny + 1) || solidAt(map, grid, nx, ny - 1)) cost += 0.6;
      const ng = _g[ci] + cost;
      if (_genArr[ni] !== _gen || ng < _g[ni]) {
        _g[ni] = ng; _genArr[ni] = _gen; _came[ni] = ci;
        const h = Math.hypot(nx - tcx, ny - tcy);
        push(ng + h * 1.05, ni);
      }
    }
  }
  if (!found) return null;
  const pts = [];
  let c = ti;
  while (c !== -1 && c !== si) { pts.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]); c = _came[c]; }
  pts.reverse();
  // snap exact target if the original target was open
  if (!solidAt(map, grid, Math.floor(tx), Math.floor(ty)) && pts.length) pts[pts.length - 1] = [tx, ty];
  // string-pull smoothing
  const out = [];
  let ax = sx, ay = sy, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !lineClear(map, grid, ax, ay, pts[j][0], pts[j][1], r)) j--;
    out.push(pts[j]); ax = pts[j][0]; ay = pts[j][1]; i = j + 1;
  }
  return out;
}
