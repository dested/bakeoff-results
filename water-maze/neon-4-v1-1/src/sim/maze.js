import { NX, NY, NCELLS, MAZE_PRESETS } from './constants.js';

// Deterministic Mulberry32 PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1D exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher 2012)
function edt1d(f, d, v, z, n) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s;
    while (true) {
      const vk = v[k];
      s = ((f[q] + q * q) - (f[vk] + vk * vk)) / (2 * q - 2 * vk);
      if (s > z[k]) break;
      k--;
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

// Reusable scratch buffers for ultra-fast (<2.5ms) 2D exact Euclidean SDF updates
const maxDim = Math.max(NX, NY);
const edtF = new Float32Array(maxDim);
const edtD = new Float32Array(maxDim);
const edtV = new Int32Array(maxDim);
const edtZ = new Float32Array(maxDim + 1);
const edtTemp = new Float32Array(NCELLS);
const edtDistOut = new Float32Array(NCELLS);
const edtDistIn = new Float32Array(NCELLS);

function computeUnsignedEDT(solidMask, targetVal, outDist) {
  const INF = 1e12;
  // Pass 1: columns
  for (let x = 0; x < NX; x++) {
    for (let y = 0; y < NY; y++) {
      edtF[y] = solidMask[y * NX + x] === targetVal ? 0.0 : INF;
    }
    edt1d(edtF, edtD, edtV, edtZ, NY);
    for (let y = 0; y < NY; y++) {
      edtTemp[y * NX + x] = edtD[y];
    }
  }
  // Pass 2: rows
  for (let y = 0; y < NY; y++) {
    const rowOff = y * NX;
    for (let x = 0; x < NX; x++) {
      edtF[x] = edtTemp[rowOff + x];
    }
    edt1d(edtF, edtD, edtV, edtZ, NX);
    for (let x = 0; x < NX; x++) {
      outDist[rowOff + x] = Math.sqrt(edtD[x]);
    }
  }
}

/**
 * Compute exact Euclidean Signed Distance Field:
 *   sdf > 0 inside open fluid space (distance in cells to nearest solid wall)
 *   sdf < 0 inside solid walls (negative distance to open boundary)
 *   zero crossing sits cleanly between solid and fluid cells.
 */
export function computeWallSDF(solid, outSdf = new Float32Array(NCELLS)) {
  computeUnsignedEDT(solid, 1, edtDistOut); // distance from fluid to solid
  computeUnsignedEDT(solid, 0, edtDistIn);  // distance from solid to fluid
  for (let i = 0; i < NCELLS; i++) {
    outSdf[i] = solid[i] ? -(edtDistIn[i] - 0.5) : (edtDistOut[i] - 0.5);
  }
  return outSdf;
}

// Compute BFS room-level shortest path (strictly for maze quality metrics & optional verification overlay — NEVER used by physics!)
function solveRoomMazeBFS(cols, rows, passRight, passDown, startCol, endCol) {
  const n = cols * rows;
  const dist = new Int32Array(n).fill(-1);
  const parent = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);
  const startIdx = startCol;
  const endIdx = (rows - 1) * cols + endCol;
  let head = 0, tail = 0;
  dist[startIdx] = 0;
  queue[tail++] = startIdx;

  while (head < tail) {
    const cur = queue[head++];
    if (cur === endIdx) break;
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    const d = dist[cur] + 1;
    // Right
    if (cx + 1 < cols && passRight[cur] && dist[cur + 1] < 0) {
      dist[cur + 1] = d; parent[cur + 1] = cur; queue[tail++] = cur + 1;
    }
    // Left
    if (cx > 0 && passRight[cur - 1] && dist[cur - 1] < 0) {
      dist[cur - 1] = d; parent[cur - 1] = cur; queue[tail++] = cur - 1;
    }
    // Down
    if (cy + 1 < rows && passDown[cur] && dist[cur + cols] < 0) {
      dist[cur + cols] = d; parent[cur + cols] = cur; queue[tail++] = cur + cols;
    }
    // Up
    if (cy > 0 && passDown[cur - cols] && dist[cur - cols] < 0) {
      dist[cur - cols] = d; parent[cur - cols] = cur; queue[tail++] = cur - cols;
    }
  }

  const path = [];
  if (dist[endIdx] >= 0) {
    let cur = endIdx;
    while (cur !== -1) {
      path.push({ x: cur % cols, y: (cur / cols) | 0 });
      cur = parent[cur];
    }
    path.reverse();
  }
  return { path, length: dist[endIdx] };
}

function countUpwardClimbs(path) {
  let climbs = 0;
  let upRun = 0;
  for (let i = 1; i < path.length; i++) {
    if (path[i].y < path[i - 1].y) {
      upRun++;
      if (upRun === 2) climbs++;
    } else if (path[i].y > path[i - 1].y) {
      upRun = 0;
    }
  }
  return climbs;
}

function generateDFSGraph(cols, rows, rng, horizontalBias = 0.62) {
  const n = cols * rows;
  const visited = new Uint8Array(n);
  const passRight = new Uint8Array(n);
  const passDown = new Uint8Array(n);

  const stack = [];
  const start = ((rows >> 1) * cols) + (cols >> 1);
  visited[start] = 1;
  stack.push(start);

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    const cands = [];
    if (cx + 1 < cols && !visited[cur + 1]) cands.push({ next: cur + 1, dir: 'R', w: horizontalBias });
    if (cx > 0 && !visited[cur - 1]) cands.push({ next: cur - 1, dir: 'L', w: horizontalBias });
    if (cy + 1 < rows && !visited[cur + cols]) cands.push({ next: cur + cols, dir: 'D', w: 1.0 - horizontalBias });
    if (cy > 0 && !visited[cur - cols]) cands.push({ next: cur - cols, dir: 'U', w: 1.0 - horizontalBias });

    if (cands.length === 0) {
      stack.pop();
      continue;
    }
    let totalW = 0;
    for (let i = 0; i < cands.length; i++) totalW += cands[i].w;
    let r = rng() * totalW;
    let pick = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) {
      r -= cands[i].w;
      if (r <= 0) { pick = cands[i]; break; }
    }
    if (pick.dir === 'R') passRight[cur] = 1;
    else if (pick.dir === 'L') passRight[pick.next] = 1;
    else if (pick.dir === 'D') passDown[cur] = 1;
    else if (pick.dir === 'U') passDown[pick.next] = 1;

    visited[pick.next] = 1;
    stack.push(pick.next);
  }
  return { passRight, passDown };
}

function generateSpiralGraph(cols, rows, rng) {
  const n = cols * rows;
  const passRight = new Uint8Array(n);
  const passDown = new Uint8Array(n);
  // Build concentric spiral rings with staggered waterfall chutes & side pockets
  const rings = Math.min(Math.floor(cols / 2), Math.floor(rows / 2));
  const visited = new Uint8Array(n);

  for (let r = 0; r < rings; r++) {
    const x0 = r, x1 = cols - 1 - r;
    const y0 = r, y1 = rows - 1 - r;
    for (let x = x0; x < x1; x++) {
      passRight[y0 * cols + x] = 1;
      passRight[y1 * cols + x] = 1;
    }
    for (let y = y0; y < y1; y++) {
      passDown[y * cols + x0] = 1;
      passDown[y * cols + x1] = 1;
    }
    // Block one wall on each ring so water must traverse almost the full ring!
    if (r % 2 === 0) {
      // Block top-left return, force water clockwise around right -> bottom -> left
      if (x0 < x1) passRight[y0 * cols + x0] = 0;
      // Connect inward to ring r+1 near the end of the loop (top-left inner drop)
      if (r + 1 < rings) {
        const cx = x0 + 1;
        passDown[y0 * cols + cx] = 1;
        // Also seal a secondary lock so water rises up the left leg!
        if (y1 - 1 > y0) passDown[(y0 + 1) * cols + x0] = 0;
        passRight[y0 * cols + x0] = 1; // re-open top entry
        // Open inward portal on left-bottom or right-top
        passRight[(y0 + 1) * cols + x0] = 1;
      }
    } else {
      // Alternate direction on inner rings!
      if (x1 - 1 >= x0) passRight[y1 * cols + (x1 - 1)] = 0;
      if (r + 1 < rings) {
        passRight[(y1 - 1) * cols + (x1 - 1)] = 1;
      }
    }
  }
  // Connect innermost core smoothly using DFS spanning tree over any unvisited nodes
  // Better: run Kruskal/Union-Find over spiral edges so it's guaranteed 100% connected with crisp locks!
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra === rb) return false; parent[ra] = rb; return true; };

  passRight.fill(0);
  passDown.fill(0);
  // Carve an authentic spiraling snake with intentional side dead-end cisterns!
  const dirX = [1, 0, -1, 0];
  const dirY = [0, 1, 0, -1];
  let x = 0, y = 0, d = 0;
  visited[0] = 1;
  let totalVisited = 1;
  while (totalVisited < n) {
    const nx = x + dirX[d];
    const ny = y + dirY[d];
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[ny * cols + nx]) {
      const a = y * cols + x;
      const b = ny * cols + nx;
      if (nx === x + 1) passRight[a] = 1;
      else if (nx === x - 1) passRight[b] = 1;
      else if (ny === y + 1) passDown[a] = 1;
      else if (ny === y - 1) passDown[b] = 1;
      unite(a, b);
      visited[b] = 1;
      x = nx; y = ny;
      totalVisited++;
    } else {
      d = (d + 1) & 3;
      // safety escape if trapped
      let stuck = true;
      for (let k = 0; k < 4; k++) {
        const tx = x + dirX[k], ty = y + dirY[k];
        if (tx >= 0 && tx < cols && ty >= 0 && ty < rows && !visited[ty * cols + tx]) stuck = false;
      }
      if (stuck) break;
    }
  }
  // Now strategically break ~18% of spiral walls and insert cross-chambers + dead-end locks so water spirals AND cascades dramatically!
  for (let k = 0; k < Math.floor(n * 0.22); k++) {
    const rx = (rng() * (cols - 1)) | 0;
    const ry = (rng() * (rows - 1)) | 0;
    const idx = ry * cols + rx;
    // Close a spiral link occasionally if we open an adjacent ring drop so connectivity stays intact
    if (rng() < 0.55) {
      passDown[idx] = 1;
    } else {
      passRight[idx] = 1;
    }
  }
  // Re-ensure clean tree-like maze with ~6% loops using randomized Prim-style filtering?
  // Even cooler: keep ~5 deliberate spiral cuts so the outer spiral cascades straight into inner spiral chambers!
  passRight.fill(0);
  passDown.fill(0);
  for (let i = 0; i < n; i++) parent[i] = i;

  // Priority edges: spiral shell edges FIRST, with 1 deliberate gate per ring!
  const shellEdges = [];
  const crossEdges = [];
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const ringA = Math.min(rx, ry, cols - 1 - rx, rows - 1 - ry);
      if (rx + 1 < cols) {
        const ringB = Math.min(rx + 1, ry, cols - 1 - (rx + 1), rows - 1 - ry);
        const e = { a: ry * cols + rx, b: ry * cols + rx + 1, type: 'R', ring: Math.min(ringA, ringB), x: rx, y: ry };
        if (ringA === ringB) shellEdges.push(e); else crossEdges.push(e);
      }
      if (ry + 1 < rows) {
        const ringB = Math.min(rx, ry + 1, cols - 1 - rx, rows - 1 - (ry + 1));
        const e = { a: ry * cols + rx, b: (ry + 1) * cols + rx, type: 'D', ring: Math.min(ringA, ringB), x: rx, y: ry };
        if (ringA === ringB) shellEdges.push(e); else crossEdges.push(e);
      }
    }
  }
  // Shuffle within groups
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
  };
  shuffle(shellEdges);
  shuffle(crossEdges);

  // Add shell edges with ~88% probability first (creates strong concentric chambers!)
  for (const e of shellEdges) {
    if (rng() < 0.88 && unite(e.a, e.b)) {
      if (e.type === 'R') passRight[e.a] = 1; else passDown[e.a] = 1;
    }
  }
  // Connect rings via cross-ring spillways
  for (const e of crossEdges) {
    if (unite(e.a, e.b)) {
      if (e.type === 'R') passRight[e.a] = 1; else passDown[e.a] = 1;
    }
  }
  // Connect any remaining fragments
  for (const e of shellEdges) {
    if (unite(e.a, e.b)) {
      if (e.type === 'R') passRight[e.a] = 1; else passDown[e.a] = 1;
    }
  }
  return { passRight, passDown };
}

function generateCathedralGraph(cols, rows, rng) {
  // Dramatic cathedral siphons: vertical shafts + deep U-bends + perched cistern dead-ends!
  const n = cols * rows;
  const passRight = new Uint8Array(n);
  const passDown = new Uint8Array(n);
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra === rb) return false; parent[ra] = rb; return true; };

  // Build strong vertical columns separated by tall baffles (creates true hydrostatic U-bend siphons!)
  const vertEdges = [];
  const horizEdges = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (y + 1 < rows) vertEdges.push({ a: y * cols + x, b: (y + 1) * cols + x, x, y });
      if (x + 1 < cols) horizEdges.push({ a: y * cols + x, b: y * cols + x + 1, x, y });
    }
  }
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
  };
  shuffle(vertEdges);
  shuffle(horizEdges);

  // Carve long vertical drop shafts first (~80% vertical preference)
  for (const e of vertEdges) {
    if (rng() < 0.80 && unite(e.a, e.b)) {
      passDown[e.a] = 1;
    }
  }
  // Connect shafts primarily near bottom (y = rows-1) and upper crests (y = 0..2) so water must dive & climb!
  horizEdges.sort((a, b) => {
    const score = (e) => {
      const ext = (e.y === 0 || e.y === rows - 1) ? 0 : (e.y === 1 || e.y === rows - 2 ? 1 : 2);
      return ext + rng() * 0.6;
    };
    return score(a) - score(b);
  });
  for (const e of horizEdges) {
    if (unite(e.a, e.b)) passRight[e.a] = 1;
  }
  for (const e of vertEdges) {
    if (unite(e.a, e.b)) passDown[e.a] = 1;
  }
  return { passRight, passDown };
}

function fillRect(solid, x0, y0, x1, y1, val) {
  const cx0 = Math.max(0, x0 | 0);
  const cy0 = Math.max(0, y0 | 0);
  const cx1 = Math.min(NX, x1 | 0);
  const cy1 = Math.min(NY, y1 | 0);
  for (let y = cy0; y < cy1; y++) {
    const row = y * NX;
    for (let x = cx0; x < cx1; x++) {
      solid[row + x] = val;
    }
  }
}

/**
 * Generate a complete 512x288 hydraulic maze + exact Euclidean SDF + inlet/exit metadata.
 */
export function generateMaze(presetId = 'labyrinth', seed = null) {
  const preset = MAZE_PRESETS.find((p) => p.id === presetId) || MAZE_PRESETS[0];
  const baseSeed = seed !== null ? seed : preset.defaultSeed;
  const { cols, rows, corridor, wall, marginX, marginY } = preset;
  const stride = corridor + wall;

  const solid = new Uint8Array(NCELLS);

  // Determine inlet & exit room columns (inlet clear of top-left telemetry pill!)
  let inletCol = Math.max(1, Math.min(cols - 2, Math.floor(cols * 0.40)));
  let exitCol = Math.max(1, Math.min(cols - 2, Math.floor(cols * 0.84)));
  if (preset.id === 'spiral') {
    inletCol = Math.floor(cols * 0.50);
    exitCol = Math.floor(cols * 0.82);
  } else if (preset.id === 'cathedral') {
    inletCol = Math.floor(cols * 0.36);
    exitCol = cols - 2;
  } else if (preset.id === 'sandbox') {
    inletCol = Math.floor(cols * 0.42);
    exitCol = Math.floor(cols * 0.82);
  }

  let bestGraph = null;
  let bestBFS = null;
  let bestScore = -1;

  if (preset.id !== 'sandbox') {
    // Try up to 14 candidate seeds offset from baseSeed to guarantee a scenic hydraulic path with U-bends!
    const attempts = preset.id === 'megamaze' ? 4 : 14;
    for (let a = 0; a < attempts; a++) {
      const rng = mulberry32((baseSeed + a * 9973) >>> 0);
      let g;
      if (preset.id === 'cathedral') {
        g = generateCathedralGraph(cols, rows, rng);
      } else if (preset.id === 'spiral') {
        g = generateSpiralGraph(cols, rows, rng);
      } else {
        g = generateDFSGraph(cols, rows, rng, preset.id === 'aqueduct' ? 0.55 : 0.62);
        // For Braided Aqueduct, knock open ~9% of interior walls to create competing multi-path loops!
        if (preset.id === 'aqueduct') {
          const n = cols * rows;
          const loops = Math.floor(n * 0.09);
          for (let k = 0; k < loops; k++) {
            const rx = (rng() * (cols - 1)) | 0;
            const ry = (rng() * (rows - 1)) | 0;
            if (rng() < 0.5) g.passRight[ry * cols + rx] = 1;
            else g.passDown[ry * cols + rx] = 1;
          }
        }
      }
      const bfs = solveRoomMazeBFS(cols, rows, g.passRight, g.passDown, inletCol, exitCol);
      const climbs = countUpwardClimbs(bfs.path);
      // Ideal path length: substantial winding journey, not trivial, with genuine U-bend climbs!
      const targetLen = cols * rows * (preset.id === 'aqueduct' ? 0.24 : 0.34);
      const lenScore = 100 - Math.abs(bfs.length - targetLen) * 0.5;
      const climbScore = Math.min(climbs, 6) * 28;
      const score = bfs.length > 0 ? lenScore + climbScore : -1000;
      if (score > bestScore) {
        bestScore = score;
        bestGraph = g;
        bestBFS = bfs;
      }
    }
  }

  // Outer tank boundary frame: fills maze area solid, then carves rooms & passages!
  const mazeW = cols * stride + wall;
  const mazeH = rows * stride + wall;
  const x0 = marginX;
  const y0 = marginY;

  if (preset.id === 'sandbox') {
    // Open acrylic tank with sleek sculptural sluice shelves & catch-basins
    fillRect(solid, x0, y0, x0 + mazeW, y0 + wall, 1); // top wall
    fillRect(solid, x0, y0 + mazeH - wall, x0 + mazeW, y0 + mazeH, 1); // bottom wall
    fillRect(solid, x0, y0, x0 + wall, y0 + mazeH, 1); // left wall
    fillRect(solid, x0 + mazeW - wall, y0, x0 + mazeW, y0 + mazeH, 1); // right wall

    // Sculptural stepped cascade shelves (all aligned to 4-cell grid!)
    fillRect(solid, x0 + 64, y0 + 64, x0 + 208, y0 + 72, 1);
    fillRect(solid, x0 + 200, y0 + 48, x0 + 208, y0 + 72, 1); // small weir lip!
    fillRect(solid, x0 + 184, y0 + 128, x0 + 368, y0 + 136, 1);
    fillRect(solid, x0 + 184, y0 + 112, x0 + 192, y0 + 136, 1);
    fillRect(solid, x0 + 64, y0 + 188, x0 + 260, y0 + 196, 1);
    fillRect(solid, x0 + 300, y0 + 188, x0 + 440, y0 + 196, 1);
    fillRect(solid, x0 + 296, y0 + 172, x0 + 304, y0 + 228, 1);
    bestBFS = { path: [], length: 0 };
  } else {
    // Fill entire maze bounding box with solid walls
    fillRect(solid, x0, y0, x0 + mazeW, y0 + mazeH, 1);

    const { passRight, passDown } = bestGraph;
    // Carve rooms and open passages
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const px = x0 + wall + rx * stride;
        const py = y0 + wall + ry * stride;
        // Carve room interior
        fillRect(solid, px, py, px + corridor, py + corridor, 0);
        const idx = ry * cols + rx;
        if (rx + 1 < cols && passRight[idx]) {
          fillRect(solid, px + corridor, py, px + corridor + wall, py + corridor, 0);
        }
        if (ry + 1 < rows && passDown[idx]) {
          fillRect(solid, px, py + corridor, px + corridor, py + corridor + wall, 0);
        }
      }
    }
  }

  // Open Top Inlet Chute + Guiding Funnel Cheeks rising to y = 0 (gives guaranteed positive hydrostatic head!)
  // Narrow-corridor mazes (aqueduct 16-cell, megamaze 8-cell) get a 2-room hydraulic intake header weir!
  const inletSpanRooms = (preset.id === 'aqueduct' || preset.id === 'megamaze') ? 2 : 1;
  const inletX0 = x0 + wall + inletCol * stride;
  const inletX1 = inletX0 + inletSpanRooms * corridor + (inletSpanRooms - 1) * wall;
  const inletCenterX = (inletX0 + inletX1) * 0.5;
  // Open top wall of inlet room(s) and interior divider between paired intake rooms
  fillRect(solid, inletX0, 0, inletX1, y0 + wall + (inletSpanRooms > 1 ? corridor : 0), 0);
  // Build sleek funnel cheeks flanking the inlet chute from y = 0 down to top outer wall
  const cheekW = Math.max(4, wall);
  fillRect(solid, inletX0 - cheekW, 0, inletX0, y0 + wall, 1);
  fillRect(solid, inletX1, 0, inletX1 + cheekW, y0 + wall, 1);

  // Open Bottom Exit Spillway from bottom room all the way to y = NY
  const exitSpanRooms = preset.id === 'megamaze' ? 2 : 1;
  const exitX0 = x0 + wall + exitCol * stride;
  const exitX1 = exitX0 + exitSpanRooms * corridor + (exitSpanRooms - 1) * wall;
  const exitCenterX = (exitX0 + exitX1) * 0.5;
  fillRect(solid, exitX0, y0 + mazeH - wall - (exitSpanRooms > 1 ? corridor : 0), exitX1, NY, 0);
  // Subtle spillway nozzle cheeks extending slightly below bottom wall
  const spoutDrop = Math.min(8, NY - (y0 + mazeH));
  if (spoutDrop >= 4) {
    fillRect(solid, exitX0 - cheekW, y0 + mazeH - wall, exitX0, y0 + mazeH + spoutDrop, 1);
    fillRect(solid, exitX1, y0 + mazeH - wall, exitX1 + cheekW, y0 + mazeH + spoutDrop, 1);
  }

  // Compute exact Euclidean Wall SDF
  const sdf = computeWallSDF(solid);

  // Compute solution path polyline in grid coordinates (only for optional post-solve verification / film breach target!)
  const solutionPoints = (bestBFS?.path || []).map((pt) => ({
    x: x0 + wall + pt.x * stride + corridor * 0.5,
    y: y0 + wall + pt.y * stride + corridor * 0.5,
    rx: pt.x,
    ry: pt.y,
  }));

  // Also pick an awesome live-breach shortcut coordinate (a solid wall separating two distant rooms along the solution path!)
  let breachHint = null;
  if (bestBFS && bestBFS.path.length > 10 && bestGraph) {
    const pathIndex = new Int32Array(cols * rows).fill(-1);
    bestBFS.path.forEach((p, i) => { pathIndex[p.y * cols + p.x] = i; });
    let bestGain = 0;
    for (let i = 2; i < bestBFS.path.length - 4; i++) {
      const a = bestBFS.path[i];
      const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (const [dx, dy] of dirs) {
        const bx = a.x + dx, by = a.y + dy;
        if (bx < 0 || bx >= cols || by < 0 || by >= rows) continue;
        const j = pathIndex[by * cols + bx];
        if (j > i + 6) {
          const gain = j - i;
          if (gain > bestGain) {
            bestGain = gain;
            const ax = x0 + wall + a.x * stride + corridor * 0.5;
            const ay = y0 + wall + a.y * stride + corridor * 0.5;
            const wx = ax + dx * (stride * 0.5);
            const wy = ay + dy * (stride * 0.5);
            breachHint = { x: wx, y: wy, radius: Math.max(8, corridor * 0.45), gain };
          }
        }
      }
    }
  }

  // Count total open interior cells (to know approximate full-tank capacity)
  let openCells = 0;
  for (let y = y0; y < y0 + mazeH; y++) {
    for (let x = x0; x < x0 + mazeW; x++) {
      if (!solid[y * NX + x]) openCells++;
    }
  }

  return {
    presetId: preset.id,
    presetName: preset.name,
    seed: baseSeed,
    cols,
    rows,
    corridor,
    wall,
    stride,
    x0,
    y0,
    mazeW,
    mazeH,
    solid,
    sdf,
    inlet: { x0: inletX0, x1: inletX1, cx: inletCenterX, y: Math.min(8, y0 - 2), width: inletX1 - inletX0 },
    exit: { x0: exitX0, x1: exitX1, cx: exitCenterX, y: y0 + mazeH - wall, width: exitX1 - exitX0 },
    openCells,
    solutionPoints,
    solutionLength: bestBFS?.length || 0,
    breachHint,
  };
}

/**
 * Paint or erase a circular brush directly into the live maze solid mask (snapped cleanly, protecting outer borders),
 * then recompute the exact Euclidean SDF in ~2 ms.
 */
export function editMazeBrush(maze, gx, gy, radius, isSolid) {
  const xMin = Math.max(maze.x0 + maze.wall, Math.floor(gx - radius));
  const xMax = Math.min(maze.x0 + maze.mazeW - maze.wall - 1, Math.ceil(gx + radius));
  const yMin = Math.max(maze.y0 + maze.wall, Math.floor(gy - radius));
  const yMax = Math.min(maze.y0 + maze.mazeH - maze.wall - 1, Math.ceil(gy + radius));
  const r2 = radius * radius;
  let changed = false;
  const val = isSolid ? 1 : 0;

  for (let y = yMin; y <= yMax; y++) {
    const dy = y - gy;
    const row = y * NX;
    for (let x = xMin; x <= xMax; x++) {
      const dx = x - gx;
      if (dx * dx + dy * dy <= r2) {
        if (maze.solid[row + x] !== val) {
          maze.solid[row + x] = val;
          changed = true;
        }
      }
    }
  }
  if (changed) {
    computeWallSDF(maze.solid, maze.sdf);
  }
  return changed;
}
