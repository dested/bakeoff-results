// Maze generation, rasterisation, signed-distance field and solution path.

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const N = 1, E = 2, S = 4, W = 8;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const BIT = [N, E, S, W];
const OPP = [S, W, N, E];

/** Perfect maze via iterative recursive-backtracker, then lightly braided. */
export function generateMaze(cols, rows, rand = Math.random) {
  const walls = new Uint8Array(cols * rows).fill(N | E | S | W);
  const visited = new Uint8Array(cols * rows);
  const stack = new Int32Array(cols * rows);
  let sp = 0;
  const start = ((rows / 2) | 0) * cols + ((cols / 2) | 0);
  stack[sp++] = start;
  visited[start] = 1;
  const nd = new Int32Array(4);
  const nn = new Int32Array(4);
  while (sp > 0) {
    const cur = stack[sp - 1];
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    let m = 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (!visited[ni]) { nd[m] = d; nn[m] = ni; m++; }
    }
    if (m === 0) { sp--; continue; }
    const pick = (rand() * m) | 0;
    const dir = nd[pick];
    const next = nn[pick];
    walls[cur] &= ~BIT[dir];
    walls[next] &= ~OPP[dir];
    visited[next] = 1;
    stack[sp++] = next;
  }
  // Braid: knock out a fraction of the remaining walls so the maze has loops.
  const braid = 0.14;
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx;
      if (cx + 1 < cols && (walls[i] & E) && rand() < braid) {
        const ni = cy * cols + cx + 1;
        walls[i] &= ~E;
        walls[ni] &= ~W;
      }
      if (cy + 1 < rows && (walls[i] & S) && rand() < braid) {
        const ni = (cy + 1) * cols + cx;
        walls[i] &= ~S;
        walls[ni] &= ~N;
      }
    }
  }
  return { cols, rows, walls };
}

export function makeWorld(cols, rows, opts = {}) {
  const BLOCK = opts.block ?? 20;
  const BW = cols * 2 + 1;
  const BH = rows * 2 + 1;
  const mazeW = BW * BLOCK;
  const mazeH = BH * BLOCK;
  const mx = opts.marginX ?? 40;
  const mt = opts.marginTop ?? 150;
  const mb = opts.marginBottom ?? 110;
  const DW = mazeW + mx * 2;
  const DH = mazeH + mt + mb;
  return {
    BLOCK, cols, rows, BW, BH, mazeW, mazeH,
    DW, DH, mx, mt, mb,
    mazeX: mx, mazeY: mb,
  };
}

/** Rasterise the maze into a solid mask at `cell` world-units per texel. */
export function rasterise(world, maze, inlet, exit, cell = 1) {
  const { BLOCK, BW, BH, DW, DH, mx } = world;
  const mw = Math.floor(DW / cell);
  const mh = Math.floor(DH / cell);
  const mask = new Uint8Array(mw * mh);
  const blockSolid = new Uint8Array(BW * BH).fill(1);
  const bx = (cx) => cx * 2 + 1;
  const by = (cy) => cy * 2 + 1;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      blockSolid[by(cy) * BW + bx(cx)] = 0;
      const w = maze.walls[cy * maze.cols + cx];
      if (!(w & E) && cx + 1 < maze.cols) blockSolid[by(cy) * BW + bx(cx) + 1] = 0;
      if (!(w & S) && cy + 1 < maze.rows) blockSolid[by(cy + 1) * BW + bx(cx)] = 0;
    }
  }
  const openBorder = (rowBy, col) => {
    for (let k = -1; k <= 1; k++) {
      const b = bx(col) + k * 2;
      if (b >= 0 && b < BW) blockSolid[rowBy * BW + b] = 0;
    }
  };
  openBorder(0, inlet.col);
  openBorder(BH - 1, exit.col);

  for (let bby = 0; bby < BH; bby++) {
    const wy1 = world.mazeY + (BH - bby) * BLOCK;
    const wy0 = wy1 - BLOCK;
    for (let bbx = 0; bbx < BW; bbx++) {
      if (!blockSolid[bby * BW + bbx]) continue;
      const wx0 = world.mx + bbx * BLOCK;
      const wx1 = wx0 + BLOCK;
      const ty0 = Math.max(0, Math.floor(wy0 / cell));
      const ty1 = Math.min(mh - 1, Math.ceil(wy1 / cell) - 1);
      const tx0 = Math.max(0, Math.floor(wx0 / cell));
      const tx1 = Math.min(mw - 1, Math.ceil(wx1 / cell) - 1);
      for (let ty = ty0; ty <= ty1; ty++) {
        const row = ty * mw;
        for (let tx = tx0; tx <= tx1; tx++) mask[row + tx] = 1;
      }
    }
  }
  return { mask, mw, mh, blockSolid, cell };
}

/** Felzenszwalb exact squared Euclidean distance transform. */
function edt1d(f, d, v, z, n) {
  const INF = 1e20;
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  let k2 = 0;
  for (let q = 0; q < n; q++) {
    while (z[k2 + 1] < q) k2++;
    const t = q - v[k2];
    d[q] = t * t + f[v[k2]];
  }
}

export function edtSquared(mask, w, h) {
  const INF = 1e20;
  const n = Math.max(w, h);
  const f = new Float32Array(n);
  const d = new Float32Array(n);
  const v = new Int32Array(n);
  const z = new Float32Array(n + 1);
  const out = new Float32Array(w * h);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = mask[y * w + x] ? 0 : INF;
    edt1d(f, d, v, z, h);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = out[row + x];
    edt1d(f, d, v, z, w);
    for (let x = 0; x < w; x++) out[row + x] = d[x];
  }
  return out;
}

/**
 * Build the wall texture data (RGBA16F-friendly float array) from a solid mask.
 * R = signed distance (world units, + in open space), GB = outward normal, A = 1.
 */
export function buildWallField(mask, w, h, cell) {
  const d2 = edtSquared(mask, w, h);
  const n = w * h;
  const sdf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    sdf[i] = Math.sqrt(d2[i]) * cell - cell * 0.5;
  }
  const out = new Float32Array(n * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const xm = x > 0 ? i - 1 : i;
      const xp = x < w - 1 ? i + 1 : i;
      const ym = y > 0 ? i - w : i;
      const yp = y < h - 1 ? i + w : i;
      let gx = (sdf[xp] - sdf[xm]) / ((xp - xm) * cell || 1);
      let gy = (sdf[yp] - sdf[ym]) / ((yp - ym) * cell || 1);
      const len = Math.hypot(gx, gy);
      if (len < 1e-6) { gx = 0; gy = 1; } else { gx /= len; gy /= len; }
      const o = i * 4;
      out[o] = sdf[i];
      out[o + 1] = gx;
      out[o + 2] = gy;
      out[o + 3] = 1;
    }
  }
  return out;
}

/** BFS shortest path through the maze graph, in world coordinates. */
export function solvePath(world, maze, inlet, exit) {
  const { cols, rows, walls } = maze;
  const prev = new Int32Array(cols * rows).fill(-1);
  const seen = new Uint8Array(cols * rows);
  const start = inlet.row * cols + inlet.col;
  const goal = exit.row * cols + exit.col;
  const q = new Int32Array(cols * rows);
  let qh = 0, qt = 0;
  q[qt++] = start;
  seen[start] = 1;
  while (qh < qt) {
    const cur = q[qh++];
    if (cur === goal) break;
    const cx = cur % cols, cy = (cur / cols) | 0;
    for (let d = 0; d < 4; d++) {
      if (walls[cur] & BIT[d]) continue;
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (seen[ni]) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      q[qt++] = ni;
    }
  }
  if (!seen[goal]) return [];
  const cells = [];
  let cur = goal;
  while (cur !== -1) {
    cells.push([cur % cols, (cur / cols) | 0]);
    cur = prev[cur];
  }
  cells.reverse();
  const B = world.BLOCK;
  return cells.map(([cx, cy]) => [
    world.mx + (cx * 2 + 1) * B + B / 2,
    world.mazeY + (world.BH - 1 - (cy * 2 + 1)) * B + B / 2,
  ]);
}
/** BFS distance-to-exit flow field over open cells. Returns Float32Array cols*rows*4
 *  with R = dist/maxdist, GB = unit direction toward the exit, A = 1. */
export function buildFlowField(world, maze, exit) {
  const { cols, rows, BLOCK: B, mx, mazeY, BH } = world;
  const center = (cx, cy) => [
    mx + (cx * 2 + 1) * B + B / 2,
    mazeY + (BH - 1 - (cy * 2 + 1)) * B + B / 2,
  ];
  const dist = new Int32Array(cols * rows).fill(-1);
  const start = exit.row * cols + exit.col;
  const q = [start];
  dist[start] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    const cx = i % cols, cy = (i / cols) | 0;
    const w = maze.walls[i];
    const push = (j, open) => {
      if (!open || dist[j] >= 0) return;
      dist[j] = dist[i] + 1;
      q.push(j);
    };
    if (cy > 0 && !(w & N)) push(i - cols, true);
    if (cx < cols - 1 && !(w & E)) push(i + 1, true);
    if (cy < rows - 1 && !(w & S)) push(i + cols, true);
    if (cx > 0 && !(w & W)) push(i - 1, true);
  }
  let maxd = 1;
  for (let i = 0; i < dist.length; i++) if (dist[i] > maxd) maxd = dist[i];
  const data = new Float32Array(cols * rows * 4);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx;
      const o = i * 4;
      data[o + 3] = 1;
      if (dist[i] < 0) { data[o] = 1; continue; }
      data[o] = dist[i] / maxd;
      if (dist[i] === 0) continue;
      const w = maze.walls[i];
      let best = -1, bd = dist[i];
      const cand = [];
      if (cy > 0 && !(w & N)) cand.push(i - cols);
      if (cx < cols - 1 && !(w & E)) cand.push(i + 1);
      if (cy < rows - 1 && !(w & S)) cand.push(i + cols);
      if (cx > 0 && !(w & W)) cand.push(i - 1);
      for (const j of cand) if (dist[j] >= 0 && dist[j] < bd) { bd = dist[j]; best = j; }
      if (best >= 0) {
        const [ax, ay] = center(cx, cy);
        const [bx2, by2] = center(best % cols, (best / cols) | 0);
        let dx = bx2 - ax, dy = by2 - ay;
        const l = Math.hypot(dx, dy) || 1;
        data[o + 1] = dx / l;
        data[o + 2] = dy / l;
      }
    }
  }
  return { data, cols, rows, maxd };
}
