export const VW = 800;
export const VH = 450;

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze({ cols = 10, rows = 6, seed = 1 } = {}) {
  const rand = mulberry32(seed);
  const openRight = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const openDown = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const tree = Array.from({ length: rows }, () => new Array(cols).fill(false));

  const connect = (c0, r0, c1, r1) => {
    if (r0 === r1) {
      openRight[r0][Math.min(c0, c1)] = true;
    } else {
      openDown[Math.min(r0, r1)][c0] = true;
    }
  };

  const cin = 1 + Math.floor(rand() * Math.max(1, Math.floor(cols * 0.32)));
  let cur = Math.min(cin, cols - 2);
  const pathCells = [];
  pathCells.push([cur, 0]);
  tree[0][cur] = true;

  for (let r = 0; r < rows; r++) {
    const leftHalf = cur < cols / 2;
    const lo = leftHalf ? Math.ceil(cols * 0.64) : 0;
    const hi = leftHalf ? cols - 1 : Math.floor(cols * 0.36);
    const target = lo + Math.floor(rand() * Math.max(1, hi - lo + 1));
    const step = target >= cur ? 1 : -1;
    for (let c = cur; c !== target; c += step) {
      connect(c, r, c + step, r);
      pathCells.push([c + step, r]);
      tree[r][c + step] = true;
    }
    cur = target;
    if (r < rows - 1) {
      connect(cur, r, cur, r + 1);
      openDown[r][cur] = true;
      pathCells.push([cur, r + 1]);
      tree[r + 1][cur] = true;
    }
  }

  const din = 0;
  const dout = pathCells.length - 1;
  const exitCol = cur;
  const exitRow = rows - 1;
  const W = cols * rows;
  const treeCount = tree.flat().filter(Boolean).length;

  const frontier = [];
  const pushFrontier = (c, r) => {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !tree[nr][nc]) {
        frontier.push([c, r, nc, nr]);
      }
    }
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (tree[r][c]) pushFrontier(c, r);
    }
  }

  let guard = 0;
  while (frontier.length && guard++ < 100000) {
    const idx = Math.floor(rand() * frontier.length);
    const [c, r, nc, nr] = frontier[idx];
    frontier[idx] = frontier[frontier.length - 1];
    frontier.pop();
    if (tree[nr][nc]) continue;
    connect(c, r, nc, nr);
    tree[nr][nc] = true;
    pushFrontier(nc, nr);
  }

  return {
    cols,
    rows,
    seed,
    cin: Math.min(cin, cols - 2),
    exitCol,
    exitRow,
    openRight,
    openDown,
    pathCells,
    treeCount,
    cellCount: W,
    din,
    dout,
  };
}

export function buildGeometry(maze, opts = {}) {
  const { cols, rows, openRight, openDown, pathCells } = maze;
  const cw = opts.cw ?? 48;
  const ch = opts.ch ?? 46;
  const wt = opts.wt ?? 7;
  const gapFrac = opts.gapFrac ?? 1.0;
  const totalW = cols * (cw + wt) + wt;
  const totalH = rows * (ch + wt) + wt;
  const mx0 = (VW - totalW) / 2;
  const my0 = 52;
  const mx1 = mx0 + totalW;
  const my1 = my0 + totalH;
  const xCell = (c) => mx0 + wt + c * (cw + wt);
  const yCell = (r) => my0 + wt + r * (ch + wt);
  const xCen = (c) => xCell(c) + cw / 2;
  const yCen = (r) => yCell(r) + ch / 2;
  const gapW = cw * gapFrac;
  const cin = maze.cin;
  const cout = maze.exitCol;
  const entranceX = xCen(cin);
  const exitX = xCen(cout);
  const chuteTop = my0 - 44;
  const basinH = 20;
  const wtc = 6;
  const chuteX0 = entranceX - gapW / 2;
  const chuteX1 = entranceX + gapW / 2;
  const basinW = gapW * 2.35;
  const basinX0 = exitX - basinW / 2;
  const basinX1 = exitX + basinW / 2;
  const basinY0 = my1 + 1;
  const basinY1 = my1 + 22;
  const wtb = 6;

  const rects = [];
  const addRect = (x0, y0, x1, y1, kind = 'wall') => rects.push({ x0, y0, x1, y1, kind });

  // outer walls
  addRect(mx0, my0, mx0 + wt, my1, 'outer');
  addRect(mx1 - wt, my0, mx1, my1, 'outer');
  addRect(mx0, my0, mx1, my0 + wt, 'outer');
  addRect(mx0, my1 - wt, mx1, my1, 'outer');

  // internal vertical walls
  for (let c = 1; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (!openRight[r][c - 1]) {
        const x = xCell(c) - wt;
        addRect(x, yCell(r) - wt, x + wt, yCell(r) + ch + wt, 'wall');
      }
    }
  }
  // internal horizontal walls
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!openDown[r - 1][c]) {
        const y = yCell(r) - wt;
        addRect(xCell(c) - wt, y, xCell(c) + cw + wt, y + wt, 'wall');
      }
    }
  }

  // chute walls (pouring spout) with a closed crown so the column keeps its head
  addRect(chuteX0 - wtc, chuteTop - 2, chuteX0, my0 + wt, 'chute');
  addRect(chuteX1, chuteTop - 2, chuteX1 + wtc, my0 + wt, 'chute');
  addRect(chuteX0 - wtc, chuteTop - 2 - wtc, chuteX1 + wtc, chuteTop - 2, 'chute');

  // basin walls (exit collector)
  addRect(basinX0 - wtb, my1 - wt, basinX0, basinY1 + wtb, 'basin');
  addRect(basinX1, my1 - wt, basinX1 + wtb, basinY1 + wtb, 'basin');
  addRect(basinX0, basinY1, basinX1, basinY1 + wtb, 'basin');

  const gaps = [
    // entrance gap through top outer wall
    { x0: chuteX0, y0: my0, x1: chuteX1, y1: my0 + wt + 0.01 },
    // exit gap through bottom outer wall
    { x0: exitX - gapW / 2, y0: my1 - wt - 0.01, x1: exitX + gapW / 2, y1: my1 + 0.01 },
  ];

  const sourceRect = {
    x0: chuteX0 + 2.5,
    y0: chuteTop + 22,
    x1: chuteX1 - 2.5,
    y1: chuteTop + 33,
  };
  const drainRect = {
    x0: basinX0 + 1,
    y0: basinY0,
    x1: basinX1 - 1,
    y1: basinY1 - 1,
  };

  const pathCoords = pathCells.map(([c, r]) => [xCen(c), yCen(r)]);
  const basinCenter = [(basinX0 + basinX1) / 2, (basinY0 + basinY1) / 2];

  return {
    cols,
    rows,
    cw,
    ch,
    wt,
    mx0,
    my0,
    mx1,
    my1,
    gapW,
    entranceX,
    exitX,
    chuteTop,
    chuteX0,
    chuteX1,
    basinX0,
    basinX1,
    basinY0,
    basinY1,
    rects,
    gaps,
    sourceRect,
    drainRect,
    pathCoords,
    basinCenter,
    xCell,
    yCell,
    xCen,
    yCen,
  };
}

export function rasterizeGeometry(geom, W, H) {
  const sx = W / VW;
  const sy = H / VH;
  const solid = new Uint8Array(W * H);
  const rounded = geom.rects.map((r) => ({
    ...r,
    x0: Math.round(r.x0 * sx),
    y0: Math.round(r.y0 * sy),
    x1: Math.round(r.x1 * sx),
    y1: Math.round(r.y1 * sy),
  }));
  const gapList = geom.gaps.map((g) => ({
    x0: Math.round(g.x0 * sx),
    y0: Math.round(g.y0 * sy),
    x1: Math.round(g.x1 * sx),
    y1: Math.round(g.y1 * sy),
  }));
  for (const r of rounded) {
    const x0 = Math.max(0, r.x0);
    const x1 = Math.min(W, r.x1);
    const y0 = Math.max(0, r.y0);
    const y1 = Math.min(H, r.y1);
    for (let y = y0; y < y1; y++) {
      const row = y * W;
      for (let x = x0; x < x1; x++) solid[row + x] = 1;
    }
  }
  for (const g of gapList) {
    const x0 = Math.max(0, g.x0);
    const x1 = Math.min(W, g.x1);
    const y0 = Math.max(0, g.y0);
    const y1 = Math.min(H, g.y1);
    for (let y = y0; y < y1; y++) {
      const row = y * W;
      for (let x = x0; x < x1; x++) solid[row + x] = 0;
    }
  }
  return solid;
}

function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dq = q - v[k];
    d[q] = dq * dq + f[v[k]];
  }
}

function edt2d(mask, W, H, targetValue) {
  const INF = 1e12;
  const n = Math.max(W, H);
  const f = new Float32Array(n);
  const d = new Float32Array(n);
  const v = new Int32Array(n);
  const z = new Float32Array(n + 1);
  const grid = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) grid[i] = mask[i] === targetValue ? 0 : INF;
  for (let y = 0; y < H; y++) {
    const off = y * W;
    for (let x = 0; x < W; x++) f[x] = grid[off + x];
    edt1d(f, W, d, v, z);
    for (let x = 0; x < W; x++) grid[off + x] = d[x];
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = grid[y * W + x];
    edt1d(f, H, d, v, z);
    for (let y = 0; y < H; y++) grid[y * W + x] = d[y];
  }
  return grid;
}

export function computeSdf(solid, W, H) {
  const dToSolid = edt2d(solid, W, H, 1);
  const dToFluid = edt2d(solid, W, H, 0);
  const out = new Float32Array(W * H);
  const cellPx = VW / W;
  for (let i = 0; i < W * H; i++) {
    let d;
    if (solid[i]) d = -(Math.sqrt(dToFluid[i]) - 0.5);
    else d = Math.sqrt(dToSolid[i]) - 0.5;
    out[i] = d * cellPx;
  }
  return out;
}

export function makeLevelSpec(levelIndex, seedBase = 1837) {
  const seed = (hashString(String(seedBase) + ':' + levelIndex) ^ (levelIndex * 2654435761)) >>> 0;
  return {
    seed: seed || 1,
    cols: 10,
    rows: 6,
    levelIndex,
  };
}
