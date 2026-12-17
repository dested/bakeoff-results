export function generateMaze(cols, rows, seed = 42) {
  const rng = mulberry32(seed);
  const grid = new Uint8Array(cols * rows); // 1 = wall, 0 = open

  // Start all walls
  grid.fill(1);

  // Carve passages using recursive backtracker (iterative)
  const stack = [];
  const startC = Math.floor(cols / 2);
  const startR = 0;
  const idx = (c, r) => r * cols + c;

  grid[idx(startC, startR)] = 0;
  stack.push([startC, startR]);

  const dirs = [
    [0, -2],
    [0, 2],
    [-2, 0],
    [2, 0],
  ];

  while (stack.length > 0) {
    const [c, r] = stack[stack.length - 1];
    const shuffled = dirs.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let found = false;
    for (const [dc, dr] of shuffled) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && grid[idx(nc, nr)] === 1) {
        grid[idx(c + dc / 2, r + dr / 2)] = 0;
        grid[idx(nc, nr)] = 0;
        stack.push([nc, nr]);
        found = true;
        break;
      }
    }
    if (!found) stack.pop();
  }

  // Open entrance (top) and exit (bottom)
  const entranceC = startC;
  grid[idx(entranceC, 0)] = 0;
  grid[idx(entranceC, 1)] = 0;

  // Find exit: open bottom cell connected to a passage
  let exitC = entranceC;
  for (let c = 0; c < cols; c++) {
    if (grid[idx(c, rows - 2)] === 0) {
      exitC = c;
      break;
    }
  }
  grid[idx(exitC, rows - 1)] = 0;
  grid[idx(exitC, rows - 2)] = 0;

  return { grid, cols, rows, entranceC, exitC };
}

export function computeSDF(maze, cellSize, subRes = 4) {
  const { grid, cols, rows } = maze;
  const w = cols * subRes;
  const h = rows * subRes;
  const sdf = new Float32Array(w * h);

  // Mark solid regions (dilate wall cells to sub-grid)
  const solid = new Uint8Array(w * h);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r * cols + c] === 1) {
        for (let sy = 0; sy < subRes; sy++) {
          for (let sx = 0; sx < subRes; sx++) {
            solid[(r * subRes + sy) * w + (c * subRes + sx)] = 1;
          }
        }
      }
    }
  }

  // Compute distance transform (two-pass chamfer)
  const INF = 1e9;
  for (let i = 0; i < w * h; i++) {
    sdf[i] = solid[i] ? 0 : INF;
  }

  // Forward pass
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) { sdf[i] = 0; continue; }
      let d = sdf[i];
      if (x > 0) d = Math.min(d, sdf[i - 1] + 1);
      if (y > 0) d = Math.min(d, sdf[i - w] + 1);
      if (x > 0 && y > 0) d = Math.min(d, sdf[i - w - 1] + 1.414);
      if (x < w - 1 && y > 0) d = Math.min(d, sdf[i - w + 1] + 1.414);
      sdf[i] = d;
    }
  }

  // Backward pass
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (solid[i]) { sdf[i] = 0; continue; }
      let d = sdf[i];
      if (x < w - 1) d = Math.min(d, sdf[i + 1] + 1);
      if (y < h - 1) d = Math.min(d, sdf[i + w] + 1);
      if (x < w - 1 && y < h - 1) d = Math.min(d, sdf[i + w + 1] + 1.414);
      if (x > 0 && y < h - 1) d = Math.min(d, sdf[i + w - 1] + 1.414);
      sdf[i] = d;
    }
  }

  // Scale to world units and make signed (positive inside open space)
  const scale = cellSize / subRes;
  for (let i = 0; i < w * h; i++) {
    sdf[i] *= scale;
    if (solid[i]) sdf[i] = -sdf[i]; // negative inside walls... actually we'll handle differently
  }

  // For collision: we want positive distance to nearest wall when in open space
  // Recompute properly: distance from open cell to nearest solid
  // The above gives distance to nearest solid for open cells (positive)
  // and 0 for solid cells. Let's make solid cells have negative values.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) {
        // Distance to nearest open cell (approximate: use inverted)
        sdf[i] = -1.0 * scale; // small negative inside walls
      }
    }
  }

  return { sdf, width: w, height: h, cellSize: cellSize / subRes, subRes };
}

export function drawMazeToImageData(maze, cellSize, width, height) {
  const { grid, cols, rows, entranceC, exitC } = maze;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = Math.floor(x / cellSize);
      const r = Math.floor(y / cellSize);
      const isWall = c < cols && r < rows ? grid[r * cols + c] === 1 : true;
      const i = (y * width + x) * 4;

      // Multi-octave noise for texture
      const n1 = hash2(x * 0.05, y * 0.05);
      const n2 = hash2(x * 0.15, y * 0.15);
      const n3 = hash2(x * 0.4, y * 0.4);
      const noise = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;

      if (isWall) {
        // Stone wall with brick-like pattern
        const brickRow = Math.floor(y / (cellSize * 0.5));
        const brickOff = (brickRow % 2) * (cellSize * 0.5);
        const bx = (x + brickOff) % cellSize;
        const by = y % (cellSize * 0.5);
        const mortar = (bx < 2 || by < 2) ? 0.6 : 1.0;
        const base = (52 + noise * 30) * mortar;
        data[i] = base;
        data[i + 1] = base * 0.88;
        data[i + 2] = base * 1.18;
        data[i + 3] = 255;
      } else {
        // Floor with subtle texture
        const base = 22 + noise * 14;
        data[i] = base;
        data[i + 1] = base * 1.12;
        data[i + 2] = base * 1.55;
        data[i + 3] = 255;
      }
    }
  }

  // Wall edge lighting and ambient occlusion
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isWallCell = grid[r * cols + c] === 1;
      const x0 = c * cellSize;
      const y0 = r * cellSize;
      for (let dy = -2; dy < cellSize + 2; dy++) {
        for (let dx = -2; dx < cellSize + 2; dx++) {
          const x = x0 + dx;
          const y = y0 + dy;
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const i = (y * width + x) * 4;

          // Distance to nearest wall edge
          let minDist = 999;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
              const isNWall = grid[nr * cols + nc] === 1;
              if (isNWall !== isWallCell) {
                // Edge between wall and open
                const edgeX = nc * cellSize + (dc === 0 ? (isWallCell ? 0 : cellSize) : (dc > 0 ? 0 : cellSize));
                const edgeY = nr * cellSize + (dr === 0 ? (isWallCell ? 0 : cellSize) : (dr > 0 ? 0 : cellSize));
                const d = Math.sqrt((x - edgeX) * (x - edgeX) + (y - edgeY) * (y - edgeY));
                minDist = Math.min(minDist, d);
              }
            }
          }

          if (minDist < 4) {
            const glow = Math.max(0, 1 - minDist / 4);
            if (isWallCell) {
              // Wall edge: brighter
              data[i] = Math.min(255, data[i] + glow * 80);
              data[i + 1] = Math.min(255, data[i + 1] + glow * 75);
              data[i + 2] = Math.min(255, data[i + 2] + glow * 95);
            } else {
              // Floor near wall: darker (AO)
              const ao = 1 - glow * 0.35;
              data[i] *= ao;
              data[i + 1] *= ao;
              data[i + 2] *= ao;
            }
          }
        }
      }
    }
  }

  // Entrance/exit glow
  const markGlow = (mc, mr, color) => {
    const cx = mc * cellSize + cellSize / 2;
    const cy = mr * cellSize + cellSize / 2;
    for (let dy = -cellSize; dy < cellSize * 2; dy++) {
      for (let dx = -cellSize; dx < cellSize * 2; dx++) {
        const x = Math.floor(cx + dx);
        const y = Math.floor(cy + dy);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > cellSize * 1.5) continue;
        const glow = Math.max(0, 1 - dist / (cellSize * 1.5)) * 0.6;
        const i = (y * width + x) * 4;
        data[i] = Math.min(255, data[i] + color[0] * glow);
        data[i + 1] = Math.min(255, data[i + 1] + color[1] * glow);
        data[i + 2] = Math.min(255, data[i + 2] + color[2] * glow);
      }
    }
  };
  markGlow(entranceC, 0, [40, 80, 120]);
  markGlow(exitC, rows - 1, [60, 120, 80]);

  return data;
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
