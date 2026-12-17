// Maze generation and layout. A maze is carved into an M x N board of cells with a one-cell margin of solid stone:
//   a cup, two rows deep and open to the sky, where the water lands
//   the maze around and below it
//   a short outlet in the bottom margin; whatever passes it has left the maze
// Walls sit on the borders between cells, so a wall is either "right of" or "below" a cell.
export const STONE = 0, MAZE = 1, CUP = 2, OUTLET = 3;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeMaze({ M, N, seed = 1, wander = 0.5, loops = 0 }) {
  const R = rng(seed);
  const kind = new Uint8Array(M * N);
  const open = new Uint8Array(M * N);
  const sky = new Uint8Array(M);
  const right = new Uint8Array(M * N).fill(1); // wall between (i,j) and (i+1,j)
  const down = new Uint8Array(M * N).fill(1); // wall between (i,j) and (i,j+1)
  const x0 = 1, x1 = M - 2, y0 = 1, y1 = N - 2;
  const id = (i, j) => i + j * M;

  const half = Math.max(1, Math.round(M / 10));
  const mid = Math.round(M * (0.34 + 0.32 * R()));
  const c0 = Math.max(x0 + 1, mid - half), c1 = Math.min(x1 - 1, mid + half);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) kind[id(i, j)] = MAZE;
  for (let i = c0; i <= c1; i++) {
    sky[i] = 1; kind[id(i, 0)] = kind[id(i, 1)] = CUP; down[id(i, 0)] = 0;
    if (i < c1) right[id(i, 0)] = right[id(i, 1)] = 0;
  }

  // Growing tree: `wander` blends a depth-first maze (long winding corridors) with Prim's (short branches).
  const seen = new Uint8Array(M * N);
  const free = (i, j) => kind[id(i, j)] === MAZE && !seen[id(i, j)];
  const list = [[x0 + Math.floor(R() * (x1 - x0 + 1)), y1 - Math.floor(R() * (y1 - 2))]];
  seen[id(...list[0])] = 1;
  while (list.length) {
    const k = R() < wander ? list.length - 1 : Math.floor(R() * list.length);
    const [i, j] = list[k];
    const opts = [];
    if (free(i - 1, j)) opts.push([i - 1, j]);
    if (free(i + 1, j)) opts.push([i + 1, j]);
    if (free(i, j - 1)) opts.push([i, j - 1]);
    if (free(i, j + 1)) opts.push([i, j + 1]);
    if (!opts.length) { list.splice(k, 1); continue; }
    const [a, b] = opts[Math.floor(R() * opts.length)];
    if (a !== i) right[id(Math.min(a, i), j)] = 0; else down[id(i, Math.min(b, j))] = 0;
    seen[id(a, b)] = 1;
    list.push([a, b]);
  }

  // A few knocked-out walls turn the perfect maze into one with several routes.
  for (let n = Math.round(loops * (x1 - x0) * (y1 - y0)); n > 0; n--) {
    const i = x0 + Math.floor(R() * (x1 - x0)), j = y0 + Math.floor(R() * (y1 - y0));
    if (R() < 0.5) { if (kind[id(i, j)] === MAZE && kind[id(i + 1, j)] === MAZE) right[id(i, j)] = 0; } else if (kind[id(i, j)] === MAZE) down[id(i, j)] = 0;
  }
  for (let c = 0; c < M * N; c++) open[c] = kind[c] ? 1 : 0;

  const m = { M, N, kind, open, sky, right, down, seed, x0, x1, y0, y1, c0, c1 };
  // Entrance somewhere in the floor of the cup, exit near one end of the bottom row: the pair with the longest route.
  let best = -1, inX = c0, outX = x1;
  for (let b = x0; b <= x1; b++) {
    if (b > x0 + 1 && b < x1 - 1) continue; // keeps the outlet clear of the controls engraved along the bottom
    const d = distances(m, b, y1);
    for (let a = c0; a <= c1; a++) if (d[id(a, 2)] > best) { best = d[id(a, 2)]; inX = a; outX = b; }
  }
  down[id(inX, 1)] = 0;
  down[id(outX, y1)] = 0;
  down[id(outX, N - 1)] = 0;
  kind[id(outX, N - 1)] = OUTLET;
  open[id(outX, N - 1)] = 1;
  m.inX = inX; m.outX = outX;
  m.cells = kind.reduce((n, k) => n + (k === MAZE), 0);
  return m;
}

export function canPass(m, i, j, dir) { // 0 right, 1 down, 2 left, 3 up
  const { M, N, open, right, down } = m;
  if (dir === 2) { i--; dir = 0; } else if (dir === 3) { j--; dir = 1; }
  if (i < 0 || j < 0) return false;
  const a = i + j * M;
  if (dir === 0) return i + 1 < M && !!open[a] && !!open[a + 1] && !right[a];
  return j + 1 < N && !!open[a] && !!open[a + M] && !down[a];
}

export function distances(m, si, sj) {
  const d = new Int32Array(m.M * m.N).fill(-1);
  const q = [si + sj * m.M];
  d[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], i = c % m.M, j = (c / m.M) | 0;
    for (let k = 0; k < 4; k++) {
      if (!canPass(m, i, j, k)) continue;
      const n = c + [1, m.M, -1, -m.M][k];
      if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); }
    }
  }
  return d;
}

// The textbook answer (breadth-first search). Never used by the water; only to check it, in tests and in the HUD.
export function solution(m) {
  const d = distances(m, m.inX, 1);
  const path = [];
  let c = m.outX + (m.N - 1) * m.M;
  if (d[c] < 0) return path;
  while (d[c] > 0) {
    path.push(c);
    const i = c % m.M, j = (c / m.M) | 0;
    for (let k = 0; k < 4; k++) if (canPass(m, i, j, k)) { const n = c + [1, m.M, -1, -m.M][k]; if (d[n] === d[c] - 1) { c = n; break; } }
  }
  path.push(c);
  return path.reverse();
}

// Where water goes first: always on to the lowest cell it can reach. Returns how many cells are under water by the
// time it gets to the exit, which is a good forecast of how long a maze takes.
export function floodEstimate(m) {
  const seen = new Uint8Array(m.M * m.N);
  const front = [m.inX + 2 * m.M]; // first maze cell under the entrance
  seen[front[0]] = 1;
  const goal = m.outX + (m.N - 1) * m.M;
  let n = 0;
  while (front.length) {
    let b = 0;
    for (let k = 1; k < front.length; k++) if (((front[k] / m.M) | 0) > ((front[b] / m.M) | 0)) b = k;
    const c = front.splice(b, 1)[0];
    if (c === goal) return n;
    n++;
    const i = c % m.M, j = (c / m.M) | 0;
    for (let k = 0; k < 4; k++) if (canPass(m, i, j, k)) { const t = c + [1, m.M, -1, -m.M][k]; if (!seen[t] && m.kind[t] !== 2) { seen[t] = 1; front.push(t); } }
  }
  return n;
}
