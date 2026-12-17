// Maze generation + O(W*H) Exact Euclidean 2D Signed Distance Field (Felzenszwalb & Huttenlocher)

export const GRID_W = 384;
export const GRID_H = 320;

export const MAZE_SIZES = {
  small: { cols: 11, rows: 9, wallRatio: 0.27, label: "Small (11×9)" },
  medium: { cols: 15, rows: 12, wallRatio: 0.27, label: "Medium (15×12)" },
  large: { cols: 21, rows: 17, wallRatio: 0.28, label: "Large (21×17)" },
};

// Seeded PRNG (mulberry32) so mazes are reproducible if desired
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher, 2012)
 */
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

/**
 * Computes exact 2D signed distance field in grid-cell units:
 *  > 0 inside open fluid space (distance to nearest solid cell center)
 *  < 0 inside solid walls (negative distance to nearest open cell center)
 * Runs in ~1.5ms for 384x320.
 */
export function computeSDF(solidMask, width = GRID_W, height = GRID_H, outSdf = null) {
  const size = width * height;
  const sdf = outSdf || new Float32Array(size);
  const INF = 1e12;

  const maxDim = Math.max(width, height);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);

  const distOpen = new Float32Array(size);
  const distSolid = new Float32Array(size);

  // Initialize: for open cells, distance to nearest solid
  for (let i = 0; i < size; i++) {
    if (solidMask[i]) {
      distOpen[i] = 0;
      distSolid[i] = INF;
    } else {
      distOpen[i] = INF;
      distSolid[i] = 0;
    }
  }

  // Helper to run 2D EDT in-place on `grid`
  const run2D = (grid) => {
    // Columns
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) f[y] = grid[y * width + x];
      edt1d(f, height, d, v, z);
      for (let y = 0; y < height; y++) grid[y * width + x] = d[y];
    }
    // Rows
    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      for (let x = 0; x < width; x++) f[x] = grid[rowOff + x];
      edt1d(f, width, d, v, z);
      for (let x = 0; x < width; x++) grid[rowOff + x] = d[x];
    }
  };

  run2D(distOpen);
  run2D(distSolid);

  // Signed distance shifted by 0.5 so the zero contour lies cleanly on the wall boundary
  for (let i = 0; i < size; i++) {
    if (solidMask[i]) {
      sdf[i] = -(Math.sqrt(distSolid[i]) - 0.5);
    } else {
      sdf[i] = Math.sqrt(distOpen[i]) - 0.5;
    }
  }

  return sdf;
}

/**
 * Generates a maze bitmap (`solidMask`: Uint8Array of 0=open, 1=solid)
 * Coordinate convention (WebGL y-up!):
 *   y = 0 is the BOTTOM of the canvas (exit basin)
 *   y = GRID_H - 1 is the TOP of the canvas (inlet faucet)
 */
export function generateMaze({
  sizeKey = "medium",
  style = "classic",
  seed = Date.now(),
} = {}) {
  const cfg = MAZE_SIZES[sizeKey] || MAZE_SIZES.medium;
  const { cols, rows, wallRatio } = cfg;
  const rng = createRng(seed);

  // Reserve a small exit basin at bottom (y in [0, bottomMargin)) and sleek outer frame
  const bottomBasin = 14;
  const topMargin = 4;
  const sideMargin = 6;

  const usableW = GRID_W - sideMargin * 2;
  const usableH = GRID_H - bottomBasin - topMargin;

  // Room cell dimensions
  const pitchX = usableW / cols;
  const pitchY = usableH / rows;
  const wallT = Math.max(4, Math.round(Math.min(pitchX, pitchY) * wallRatio));

  // Graph connectivity: rightOpen[r][c], downOpen[r][c]
  // Note: r = 0 is TOP row of maze, r = rows - 1 is BOTTOM row of maze
  const rightOpen = Array.from({ length: rows }, () => new Uint8Array(cols));
  const downOpen = Array.from({ length: rows }, () => new Uint8Array(cols));

  let entryCol = Math.floor(cols * 0.25 + rng() * cols * 0.5);
  let exitCol = Math.floor(cols * 0.25 + rng() * cols * 0.5);
  if (cols >= 6 && Math.abs(entryCol - exitCol) < 2) {
    exitCol = (entryCol + Math.floor(cols / 2)) % cols;
  }

  if (style === "open") {
    // Open sandbox tank: all interior walls open
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c < cols - 1) rightOpen[r][c] = 1;
        if (r < rows - 1) downOpen[r][c] = 1;
      }
    }
    entryCol = Math.floor(cols / 2);
    exitCol = Math.floor(cols / 2);
  } else if (style === "ubend") {
    // Hydraulic U-Bend / Siphon showcase maze:
    // Guarantees dramatic vertical U-bends where water MUST build hydrostatic head to climb upward!
    entryCol = 0;
    exitCol = cols - 1;

    // Carve a controlled serpentine with side dead-ends & vertical climbs
    const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
    // Carve main vertical siphon columns first, then branch off with randomized DFS
    const stripeWidth = Math.max(2, Math.floor(cols / 4));
    let curC = 0;
    let curR = 0;
    visited[0][0] = 1;

    // Helper to open between (r1,c1) and (r2,c2)
    const openEdge = (r1, c1, r2, c2) => {
      if (r1 === r2) {
        rightOpen[r1][Math.min(c1, c2)] = 1;
      } else {
        downOpen[Math.min(r1, r2)][c1] = 1;
      }
    };

    let goingDown = true;
    while (curC < cols - 1) {
      const targetR = goingDown
        ? Math.min(rows - 1, Math.max(2, rows - 1 - Math.floor(rng() * 2)))
        : Math.max(0, Math.min(rows - 3, Math.floor(rng() * 2)));
      while (curR !== targetR) {
        const nextR = curR + (targetR > curR ? 1 : -1);
        openEdge(curR, curC, nextR, curC);
        curR = nextR;
        visited[curR][curC] = 1;
      }
      const stepC = Math.min(cols - 1 - curC, Math.max(2, stripeWidth));
      for (let s = 0; s < stepC; s++) {
        openEdge(curR, curC, curR, curC + 1);
        curC++;
        visited[curR][curC] = 1;
      }
      goingDown = !goingDown;
    }
    // Finish down to bottom-right exit
    while (curR < rows - 1) {
      openEdge(curR, curC, curR + 1, curC);
      curR++;
      visited[curR][curC] = 1;
    }

    // Fill remaining unvisited cells as authentic dead-end chambers branching from visited cells
    const frontier = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (visited[r][c]) frontier.push([r, c]);
      }
    }
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];
    while (frontier.length > 0) {
      const idx = Math.floor(rng() * frontier.length);
      const [r, c] = frontier[idx];
      const unvisited = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) {
          unvisited.push([nr, nc]);
        }
      }
      if (unvisited.length === 0) {
        frontier.splice(idx, 1);
      } else {
        const [nr, nc] = unvisited[Math.floor(rng() * unvisited.length)];
        openEdge(r, c, nr, nc);
        visited[nr][nc] = 1;
        frontier.push([nr, nc]);
      }
    }
  } else {
    // Classic, Braided, or Cascade (biased Growing Tree / Recursive Backtracker)
    const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
    const stack = [[0, entryCol]];
    visited[0][entryCol] = 1;

    const dirs = [
      { dr: 0, dc: 1, w: style === "cascade" ? 2.2 : 1.15 },
      { dr: 0, dc: -1, w: style === "cascade" ? 2.2 : 1.15 },
      { dr: 1, dc: 0, w: style === "cascade" ? 1.5 : 1.0 },
      { dr: -1, dc: 0, w: style === "cascade" ? 0.55 : 0.9 },
    ];

    while (stack.length > 0) {
      // Mix newest (backtracker) with occasional random pick for rich branching
      const pickIdx =
        rng() < (style === "cascade" ? 0.8 : 0.88)
          ? stack.length - 1
          : Math.floor(rng() * stack.length);
      const [r, c] = stack[pickIdx];

      const candidates = [];
      let totalW = 0;
      for (const d of dirs) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) {
          candidates.push({ nr, nc, dr: d.dr, dc: d.dc, w: d.w });
          totalW += d.w;
        }
      }

      if (candidates.length === 0) {
        stack.splice(pickIdx, 1);
        continue;
      }

      let pick = rng() * totalW;
      let chosen = candidates[0];
      for (const cand of candidates) {
        pick -= cand.w;
        if (pick <= 0) {
          chosen = cand;
          break;
        }
      }

      if (chosen.dc === 1) rightOpen[r][c] = 1;
      else if (chosen.dc === -1) rightOpen[r][chosen.nc] = 1;
      else if (chosen.dr === 1) downOpen[r][c] = 1;
      else if (chosen.dr === -1) downOpen[chosen.nr][c] = 1;

      visited[chosen.nr][chosen.nc] = 1;
      stack.push([chosen.nr, chosen.nc]);
    }

    // For braided style, remove ~22% of dead-end walls to create competing multi-path water currents!
    if (style === "braided") {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (c < cols - 1 && !rightOpen[r][c] && rng() < 0.2) {
            rightOpen[r][c] = 1;
          }
          if (r < rows - 1 && !downOpen[r][c] && rng() < 0.16) {
            downOpen[r][c] = 1;
          }
        }
      }
    }
  }

  // Rasterize maze into solidMask (1 = solid wall, 0 = open fluid corridor)
  const solidMask = new Uint8Array(GRID_W * GRID_H);
  // Start with everything solid, then carve out rooms, passages, inlet, and exit basin!
  solidMask.fill(1);

  const carveRect = (x0, y0, x1, y1) => {
    const ix0 = Math.max(2, Math.floor(x0));
    const ix1 = Math.min(GRID_W - 2, Math.ceil(x1));
    const iy0 = Math.max(0, Math.floor(y0));
    const iy1 = Math.min(GRID_H - 2, Math.ceil(y1));
    for (let y = iy0; y < iy1; y++) {
      const off = y * GRID_W;
      for (let x = ix0; x < ix1; x++) {
        solidMask[off + x] = 0;
      }
    }
  };

  // Map maze cell (r, c) where r=0 is TOP to WebGL grid coordinates (y=0 is BOTTOM)
  const cellBox = (r, c) => {
    const x0 = sideMargin + c * pitchX + wallT * 0.5;
    const x1 = sideMargin + (c + 1) * pitchX - wallT * 0.5;
    const topY = GRID_H - topMargin - r * pitchY;
    const botY = GRID_H - topMargin - (r + 1) * pitchY;
    const y0 = botY + wallT * 0.5;
    const y1 = topY - wallT * 0.5;
    return { x0, y0, x1, y1, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5 };
  };

  // Carve rooms and open connections
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const b = cellBox(r, c);
      carveRect(b.x0, b.y0, b.x1, b.y1);

      if (c < cols - 1 && rightOpen[r][c]) {
        const nb = cellBox(r, c + 1);
        carveRect(b.x1 - 1, b.y0, nb.x0 + 1, b.y1);
      }
      if (r < rows - 1 && downOpen[r][c]) {
        const nb = cellBox(r + 1, c);
        carveRect(b.x0, nb.y1 - 1, b.x1, b.y0 + 1);
      }
    }
  }

  // Carve Inlet pocket at top of entry cell (keep top 2px border sealed so pressurized zero-G never escapes upward!)
  const entryBox = cellBox(0, entryCol);
  const inletW = Math.max(8, (entryBox.x1 - entryBox.x0) * 0.72);
  const inletCx = entryBox.cx;
  const inletY = Math.min(GRID_H - 5, entryBox.y1 - 1);
  carveRect(inletCx - inletW * 0.5, entryBox.y0, inletCx + inletW * 0.5, GRID_H - 2);

  // Carve Exit chute through bottom outer wall down into open catch basin at bottom
  const exitBox = cellBox(rows - 1, exitCol);
  const exitW = Math.max(8, (exitBox.x1 - exitBox.x0) * 0.78);
  const exitCx = exitBox.cx;
  // Chute from bottom room down to y = 0
  carveRect(exitCx - exitW * 0.5, 0, exitCx + exitW * 0.5, exitBox.y0 + 2);
  // Open flared drain basin across the bottom below the maze wall so exiting water waterfalls out beautifully
  carveRect(sideMargin + wallT, 0, GRID_W - sideMargin - wallT, bottomBasin - 2);

  // Ensure crisp outer side walls (2px minimum) and top seal
  for (let y = 0; y < GRID_H; y++) {
    solidMask[y * GRID_W + 0] = 1;
    solidMask[y * GRID_W + 1] = 1;
    solidMask[y * GRID_W + GRID_W - 2] = 1;
    solidMask[y * GRID_W + GRID_W - 1] = 1;
  }
  for (let x = 0; x < GRID_W; x++) {
    solidMask[(GRID_H - 1) * GRID_W + x] = 1;
    solidMask[(GRID_H - 2) * GRID_W + x] = 1;
  }

  const sdf = computeSDF(solidMask, GRID_W, GRID_H);

  return {
    width: GRID_W,
    height: GRID_H,
    cols,
    rows,
    solidMask,
    sdf,
    inlet: {
      x: inletCx,
      y: inletY,
      radius: Math.max(3.0, inletW * 0.34),
      cellCol: entryCol,
    },
    exit: {
      x: exitCx,
      y: bottomBasin - 1,
      minX: exitCx - exitW * 0.65,
      maxX: exitCx + exitW * 0.65,
      detectY: bottomBasin + 2,
      cellCol: exitCol,
    },
  };
}

/**
 * Paint or erase circular brush into solidMask and recompute exact SDF in ~1.5ms.
 */
export function editMazeMask(maze, gx, gy, radius, isSolid) {
  const { width, height, solidMask, sdf, inlet, exit } = maze;
  const r2 = radius * radius;
  const x0 = Math.max(2, Math.floor(gx - radius));
  const x1 = Math.min(width - 3, Math.ceil(gx + radius));
  const y0 = Math.max(3, Math.floor(gy - radius));
  const y1 = Math.min(height - 3, Math.ceil(gy + radius));

  let changed = false;
  for (let y = y0; y <= y1; y++) {
    const dy = y - gy;
    const off = y * width;
    for (let x = x0; x <= x1; x++) {
      const dx = x - gx;
      if (dx * dx + dy * dy <= r2) {
        // Protect inlet nozzle interior so user doesn't accidentally plug the faucet solid
        const di = (x - inlet.x) ** 2 + (y - inlet.y) ** 2;
        if (isSolid && di < (inlet.radius + 1.5) ** 2) continue;
        // Protect bottom exit detector strip
        if (isSolid && y < exit.detectY - 4 && x > exit.minX && x < exit.maxX) continue;
        const val = isSolid ? 1 : 0;
        if (solidMask[off + x] !== val) {
          solidMask[off + x] = val;
          changed = true;
        }
      }
    }
  }
  if (changed) {
    computeSDF(solidMask, width, height, sdf);
  }
  return changed;
}
