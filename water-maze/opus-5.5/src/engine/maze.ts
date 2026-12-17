/**
 * Maze generation and world geometry.
 *
 * The world is a fine grid of W x H cells. One maze cell is exactly PITCH x PITCH
 * fine cells and is aligned to multiples of PITCH, so halving the grid five times
 * lands on a coarse grid where ONE coarse cell == ONE maze cell. The multigrid
 * pressure solver depends on that alignment: no coarsening step ever merges water
 * from two sides of a wall.
 */

export const PITCH = 32;
export const WALL = 4;
/** Cells per fluid step squared. */
export const GRAVITY = 0.06;
const HALF = WALL / 2;

/** Coarse rows above the maze (pouring basin) and below it (outlet). */
export const TOP_ROWS = 2;
export const BOTTOM_ROWS = 1;

export interface SizePreset {
  id: string;
  label: string;
  /** coarse grid, including the frame */
  cw: number;
  ch: number;
  /** visible part of the world in fine cells (16:9) */
  viewH: number;
  viewY: number;
  /** particles per fine cell at rest */
  ppc: number;
  /** solving time to aim for when choosing a maze */
  seconds: number;
  /** typical length of the way out, in halls */
  route: number;
  /** pouring strength */
  tapWidth: number;
}

export const SIZES: SizePreset[] = [
  { id: 'small', label: 'Small', cw: 24, ch: 14, viewH: 432, viewY: 10, ppc: 16, seconds: 14, route: 42, tapWidth: 22 },
  { id: 'medium', label: 'Medium', cw: 32, ch: 18, viewH: 576, viewY: 6, ppc: 16, seconds: 27, route: 62, tapWidth: 24 },
  { id: 'large', label: 'Large', cw: 40, ch: 23, viewH: 720, viewY: 10, ppc: 12, seconds: 48, route: 90, tapWidth: 26 },
  { id: 'huge', label: 'Huge', cw: 64, ch: 36, viewH: 1152, viewY: 6, ppc: 6, seconds: 120, route: 180, tapWidth: 26 },
];

export interface Maze {
  preset: SizePreset;
  seed: number;
  cols: number;
  rows: number;
  /** open[r*cols+c] bitmask: 1 right, 2 down */
  open: Uint8Array;
  entrance: number; // column
  exit: number; // column
  basin: [number, number]; // first and last coarse column of the basin
  /** cells of the unique route, entrance to exit (used for stats, never by the water) */
  path: number[];
  /** cells the water has to flood before it can reach the exit */
  predictedFill: number;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Growing-tree maze: mostly depth-first (long winding halls) with some random restarts (branches). */
export function generateMaze(preset: SizePreset, seed: number): Maze {
  const cols = preset.cw - 2;
  const rows = preset.ch - TOP_ROWS - BOTTOM_ROWS;
  const n = cols * rows;
  const rand = rng(seed * 7919 + 13);
  const open = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const start = Math.floor(rand() * n);
  const active = [start];
  seen[start] = 1;
  while (active.length) {
    const k = rand() < 0.86 ? active.length - 1 : Math.floor(rand() * active.length);
    const i = active[k];
    const c = i % cols;
    const r = (i / cols) | 0;
    const opts: number[] = [];
    if (c > 0 && !seen[i - 1]) opts.push(i - 1);
    if (c < cols - 1 && !seen[i + 1]) opts.push(i + 1);
    if (r > 0 && !seen[i - cols]) opts.push(i - cols);
    if (r < rows - 1 && !seen[i + cols]) opts.push(i + cols);
    if (!opts.length) {
      active.splice(k, 1);
      continue;
    }
    const j = opts[Math.floor(rand() * opts.length)];
    if (j === i + 1) open[i] |= 1;
    else if (j === i - 1) open[j] |= 1;
    else if (j === i + cols) open[i] |= 2;
    else open[j] |= 2;
    seen[j] = 1;
    active.push(j);
  }
  const entrance = Math.floor(cols * (0.36 + 0.28 * rand()));
  const exit = rand() < 0.5 ? Math.floor(cols * (0.05 + 0.2 * rand())) : Math.floor(cols * (0.75 + 0.2 * rand()));
  const half = Math.max(2, Math.round(cols * 0.09));
  const basin: [number, number] = [Math.max(1, entrance + 1 - half), Math.min(cols, entrance + 1 + half)];
  const maze: Maze = { preset, seed, cols, rows, open, entrance, exit, basin, path: [], predictedFill: 0 };
  maze.path = route(maze);
  maze.predictedFill = flood(maze).length;
  return maze;
}

function neighbours(m: Maze, i: number): number[] {
  const out: number[] = [];
  const c = i % m.cols;
  const r = (i / m.cols) | 0;
  if (m.open[i] & 1 && c < m.cols - 1) out.push(i + 1);
  if (c > 0 && m.open[i - 1] & 1) out.push(i - 1);
  if (m.open[i] & 2 && r < m.rows - 1) out.push(i + m.cols);
  if (r > 0 && m.open[i - m.cols] & 2) out.push(i - m.cols);
  return out;
}

export function route(m: Maze): number[] {
  const goal = (m.rows - 1) * m.cols + m.exit;
  const prev = new Int32Array(m.cols * m.rows).fill(-2);
  prev[m.entrance] = -1;
  const q = [m.entrance];
  for (let h = 0; h < q.length; h++) {
    if (q[h] === goal) break;
    for (const j of neighbours(m, q[h]))
      if (prev[j] === -2) {
        prev[j] = q[h];
        q.push(j);
      }
  }
  const path: number[] = [];
  for (let i = goal; i >= 0; i = prev[i]) path.push(i);
  return path.reverse();
}

/** The order ideal, slow water floods the maze: always into the lowest place it can reach. */
export function flood(m: Maze): number[] {
  const goal = (m.rows - 1) * m.cols + m.exit;
  const seen = new Uint8Array(m.cols * m.rows);
  const buckets: number[][] = Array.from({ length: m.rows }, () => []);
  seen[m.entrance] = 1;
  buckets[0].push(m.entrance);
  const order: number[] = [];
  for (;;) {
    let r = m.rows - 1;
    while (r >= 0 && !buckets[r].length) r--;
    if (r < 0) return order;
    const i = buckets[r].pop()!;
    order.push(i);
    if (i === goal) return order;
    for (const j of neighbours(m, i))
      if (!seen[j]) {
        seen[j] = 1;
        buckets[(j / m.cols) | 0].push(j);
      }
  }
}

/**
 * Solving time in simulated seconds, from a hydraulic network: halls are pipes, every
 * bend costs head, and all halls being filled share what the tap and the head can push
 * through. Used only to choose mazes that make a good run; the water never sees it.
 * BEND is fitted to full simulations (a maze that took 50.5 s comes out at 50).
 */
const BEND = 4.2;
const STRAIGHT = 0.1;
export function solveSeconds(m: Maze, limit: number): number {
  const { cols, entrance } = m;
  const n = cols * m.rows;
  const goal = (m.rows - 1) * cols + m.exit;
  const width = PITCH - WALL;
  const volume = width * (PITCH - 1);
  const supply = m.preset.tapWidth * 2.4;
  const perFlow = 1 / (width * width * 2 * GRAVITY * PITCH); // velocity head, in halls, per flow squared
  const parent = new Int32Array(n).fill(-1);
  const loss = new Float64Array(n);
  const q = new Float64Array(n).fill(supply * 0.2);
  const fill = new Float64Array(n);
  const A = new Float64Array(n);
  const B = new Float64Array(n);
  const G = new Float64Array(n);
  const head = new Float64Array(n);
  const seen = new Uint8Array(n);
  const full: number[] = []; // parents before children
  let front: number[] = [entrance];
  seen[entrance] = 1;
  loss[entrance] = BEND;
  const level = (i: number) => -Math.floor(i / cols);
  let t = 0;
  while (front.length) {
    for (let it = 0; it < 4; it++) {
      // outflow of each subtree as a straight line in the head above it, leaves first
      for (const i of full) A[i] = B[i] = 0;
      let a0 = 0;
      let b0 = 0;
      const add = (p: number, a: number, b: number) => {
        if (p < 0) {
          a0 += a;
          b0 += b;
        } else {
          A[p] += a;
          B[p] += b;
        }
      };
      for (const j of front) {
        G[j] = 1 / (perFlow * (loss[j] + 1) * Math.max(q[j], 0.3));
        add(parent[j], G[j], -G[j] * level(j));
      }
      for (let k = full.length - 1; k >= 0; k--) {
        const i = full[k];
        G[i] = 1 / (perFlow * loss[i] * Math.max(Math.abs(q[i]), 0.3));
        const s = G[i] / (G[i] + A[i]);
        add(parent[i], s * A[i], s * B[i]);
      }
      const source = Math.min(1.2, (supply - b0) / a0);
      const above = (i: number) => (parent[i] < 0 ? source : head[parent[i]]);
      for (const i of full) {
        head[i] = (G[i] * above(i) - B[i]) / (G[i] + A[i]);
        q[i] = 0.5 * (q[i] + G[i] * (above(i) - head[i]));
      }
      for (const j of front) q[j] = 0.5 * (q[j] + Math.max(0, G[j] * (above(j) - level(j))));
    }
    let dt = Infinity;
    for (const j of front) if (q[j] > 0.02) dt = Math.min(dt, ((1 - fill[j]) * volume) / q[j]);
    dt = Math.max(dt, 20);
    t += dt / 180;
    if (t > limit) break;
    const next: number[] = [];
    for (const j of front) {
      fill[j] += (q[j] * dt) / volume;
      if (fill[j] < 0.999) {
        next.push(j);
        continue;
      }
      if (j === goal) return t;
      full.push(j);
      const came = j - (parent[j] < 0 ? j - cols : parent[j]);
      for (const k of neighbours(m, j))
        if (!seen[k]) {
          seen[k] = 1;
          parent[k] = j;
          loss[k] = k - j === came ? STRAIGHT : BEND;
          next.push(k);
        }
    }
    front = next;
  }
  return limit;
}

/** How often the route has to climb: the part where pressure, not gravity, does the work. */
export function climbs(m: Maze): number {
  let up = 0;
  for (let k = 1; k < m.path.length; k++) if (m.path[k] < m.path[k - 1] - 1) up++;
  return up;
}

/** Deterministic search for a maze that makes a good run: long, with climbs, solved in reasonable time. */
export function pickMaze(preset: SizePreset, seed: number): Maze {
  const n = (preset.cw - 2) * (preset.ch - 3);
  const tries = preset.id === 'huge' ? 60 : 240;
  const rated: { m: Maze; score: number }[] = [];
  for (let k = 0; k < tries; k++) {
    const m = generateMaze(preset, seed * 1009 + k);
    rated.push({ m, score: Math.min(climbs(m) / n, 0.04) * 20 + Math.min(m.predictedFill / n, 0.5) * 4 - Math.abs(Math.log(m.path.length / preset.route)) * 3 });
  }
  rated.sort((a, b) => b.score - a.score);
  let best = rated[0].m;
  let bestScore = -Infinity;
  for (const { m, score } of rated.slice(0, preset.id === 'huge' ? 8 : 24)) {
    const total = score - 4 * Math.abs(Math.log(solveSeconds(m, preset.seconds * 2.5) / preset.seconds));
    if (total > bestScore) {
      bestScore = total;
      best = m;
    }
  }
  best.seed = seed;
  return best;
}

export const OPEN = 0;
export const SOLID = 1;
export const SINK = 2;

export interface World {
  maze: Maze;
  W: number;
  H: number;
  cw: number;
  ch: number;
  /** OPEN / SOLID / SINK per fine cell */
  cells: Uint8Array;
}

export function buildWorld(maze: Maze): World {
  const { cw, ch } = maze.preset;
  const W = cw * PITCH;
  const H = ch * PITCH;
  const cells = new Uint8Array(W * H).fill(SOLID);
  const fill = (x0: number, y0: number, x1: number, y1: number, v: number) => {
    for (let y = y0; y < y1; y++) cells.fill(v, y * W + x0, y * W + x1);
  };
  // maze cells and the openings between them
  for (let r = 0; r < maze.rows; r++)
    for (let c = 0; c < maze.cols; c++) {
      const x = (c + 1) * PITCH;
      const y = (r + TOP_ROWS) * PITCH;
      fill(x + HALF, y + HALF, x + PITCH - HALF, y + PITCH - HALF, OPEN);
      const o = maze.open[r * maze.cols + c];
      if (o & 1) fill(x + PITCH - HALF, y + HALF, x + PITCH + HALF, y + PITCH - HALF, OPEN);
      if (o & 2) fill(x + HALF, y + PITCH - HALF, x + PITCH - HALF, y + PITCH + HALF, OPEN);
    }
  // pouring basin, open to the sky (the top rows swallow overflow)
  const bx0 = maze.basin[0] * PITCH + HALF;
  const bx1 = (maze.basin[1] + 1) * PITCH - HALF;
  fill(bx0, 0, bx1, TOP_ROWS * PITCH - HALF, OPEN);
  fill(bx0, 0, bx1, 5, SINK);
  const ex = (maze.entrance + 1) * PITCH;
  fill(ex + HALF, TOP_ROWS * PITCH - HALF, ex + PITCH - HALF, TOP_ROWS * PITCH + HALF, OPEN);
  // outlet
  const ox = (maze.exit + 1) * PITCH;
  const oy = (TOP_ROWS + maze.rows) * PITCH;
  fill(ox + HALF, oy - HALF, ox + PITCH - HALF, H, OPEN);
  fill(ox + HALF, H - 5, ox + PITCH - HALF, H, SINK);
  return { maze, W, H, cw, ch, cells };
}

/**
 * Per fine cell: -1 solid, 0 sink, otherwise the fraction of the density kernel that
 * is open space, so water resting against a wall still measures density 1.
 */
export function restField(w: World, x0 = 0, y0 = 0, x1 = w.W, y1 = w.H): Float32Array<ArrayBuffer> {
  const { W, H, cells } = w;
  const open = (x: number, y: number) =>
    x < 0 || y < 0 || x >= W || y >= H ? 0 : cells[y * W + x] === SOLID ? 0 : 1;
  const faceU = (x: number, y: number) =>
    0.375 * (open(x - 1, y) + open(x, y)) + 0.0625 * (open(x - 1, y - 1) + open(x, y - 1) + open(x - 1, y + 1) + open(x, y + 1));
  const faceV = (x: number, y: number) =>
    0.375 * (open(x, y - 1) + open(x, y)) + 0.0625 * (open(x - 1, y - 1) + open(x - 1, y) + open(x + 1, y - 1) + open(x + 1, y));
  const out = new Float32Array((x1 - x0) * (y1 - y0));
  let i = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++, i++) {
      const c = cells[y * W + x];
      if (c === SOLID) out[i] = -1;
      else if (c === SINK) out[i] = 0;
      else out[i] = Math.max(0.2, (faceU(x, y) + faceU(x + 1, y) + faceV(x, y) + faceV(x, y + 1)) / 4);
    }
  return out;
}

/**
 * The coarsest pressure level as an elimination order. A perfect maze is a tree, and a
 * tree is solved exactly by one sweep from the leaves to the root and one back, so
 * pressure crosses the whole maze, however long the route, in a single step.
 * Extra loops (the basin, walls broken by the player) are left to the finer levels.
 */
export function coarseTree(w: World): { nodes: Uint32Array<ArrayBuffer>; count: number } {
  const { W, cw, ch, cells } = w;
  const linkX = (cx: number, cy: number) => {
    // between (cx-1,cy) and (cx,cy)
    const x = cx * PITCH;
    for (let y = cy * PITCH; y < (cy + 1) * PITCH; y++) if (!(cells[y * W + x] & 1) && !(cells[y * W + x - 1] & 1)) return true;
    return false;
  };
  const linkY = (cx: number, cy: number) => {
    const y = cy * PITCH;
    for (let x = cx * PITCH; x < (cx + 1) * PITCH; x++) if (!(cells[y * W + x] & 1) && !(cells[(y - 1) * W + x] & 1)) return true;
    return false;
  };
  const n = cw * ch;
  const parent = new Int32Array(n).fill(-2);
  const dir = new Uint8Array(n);
  const order: number[] = [];
  for (let s = 0; s < n; s++) {
    if (parent[s] !== -2) continue;
    parent[s] = -1;
    const base = order.length;
    order.push(s);
    for (let h = base; h < order.length; h++) {
      const i = order[h];
      const x = i % cw;
      const y = (i / cw) | 0;
      const visit = (j: number, d: number) => {
        if (parent[j] === -2) {
          parent[j] = i;
          dir[j] = d;
          order.push(j);
        }
      };
      // dir: where the parent sits as seen from the child
      if (x > 0 && linkX(x, y)) visit(i - 1, 1);
      if (x < cw - 1 && linkX(x + 1, y)) visit(i + 1, 0);
      if (y > 0 && linkY(x, y)) visit(i - cw, 3);
      if (y < ch - 1 && linkY(x, y + 1)) visit(i + cw, 2);
    }
  }
  // isolated blocks of plaster need no equation
  const alive = order.filter((i) => {
    if (parent[i] >= 0) return true;
    return order.some((j) => parent[j] === i);
  });
  const slot = new Int32Array(n).fill(-1);
  alive.forEach((i, k) => (slot[i] = k));
  const nodes = new Uint32Array(Math.max(1, alive.length) * 2);
  alive.forEach((i, k) => {
    nodes[k * 2] = i;
    nodes[k * 2 + 1] = parent[i] < 0 ? 0xffffffff : slot[parent[i]] | (dir[i] << 24);
  });
  return { nodes, count: alive.length };
}
