// Maze generation and the geometry the fluid solver needs.
// Coordinates are in simulation grid cells, y pointing DOWN (with gravity).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// hWall[r*cols + c]  : wall on the TOP side of cell (c,r), r in [0, rows]
// vWall[r*(cols+1)+c]: wall on the LEFT side of cell (c,r), c in [0, cols]
function carve(cols, rows, rnd) {
  const hWall = new Uint8Array((rows + 1) * cols).fill(1);
  const vWall = new Uint8Array(rows * (cols + 1)).fill(1);
  const visited = new Uint8Array(cols * rows);
  // Growing-tree: mostly depth-first (long corridors) with some random picks
  // (more branches / dead ends), which reads well and floods interestingly.
  const stack = [Math.floor(rnd() * cols * rows)];
  visited[stack[0]] = 1;
  while (stack.length) {
    const pick = rnd() < 0.86 ? stack.length - 1 : Math.floor(rnd() * stack.length);
    const cell = stack[pick];
    const c = cell % cols;
    const r = (cell / cols) | 0;
    const n = [];
    if (c > 0 && !visited[cell - 1]) n.push(0);
    if (c < cols - 1 && !visited[cell + 1]) n.push(1);
    if (r > 0 && !visited[cell - cols]) n.push(2);
    if (r < rows - 1 && !visited[cell + cols]) n.push(3);
    if (!n.length) {
      stack.splice(pick, 1);
      continue;
    }
    const d = n[Math.floor(rnd() * n.length)];
    let next;
    if (d === 0) { next = cell - 1; vWall[r * (cols + 1) + c] = 0; }
    else if (d === 1) { next = cell + 1; vWall[r * (cols + 1) + c + 1] = 0; }
    else if (d === 2) { next = cell - cols; hWall[r * cols + c] = 0; }
    else { next = cell + cols; hWall[(r + 1) * cols + c] = 0; }
    visited[next] = 1;
    stack.push(next);
  }
  return { hWall, vWall };
}

export function neighbours(maze, cell) {
  const { cols, rows, hWall, vWall } = maze;
  const c = cell % cols;
  const r = (cell / cols) | 0;
  const out = [];
  if (c > 0 && !vWall[r * (cols + 1) + c]) out.push(cell - 1);
  if (c < cols - 1 && !vWall[r * (cols + 1) + c + 1]) out.push(cell + 1);
  if (r > 0 && !hWall[r * cols + c]) out.push(cell - cols);
  if (r < rows - 1 && !hWall[(r + 1) * cols + c]) out.push(cell + cols);
  return out;
}

// Shortest route between two cells. Used only for camera moves and to check the
// water's answer; the simulation never sees it.
export function solve(maze, from, to) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  prev[from] = from;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const cell = q[h];
    if (cell === to) break;
    for (const n of neighbours(maze, cell)) {
      if (prev[n] < 0) {
        prev[n] = cell;
        q.push(n);
      }
    }
  }
  if (prev[to] < 0) return [];
  const path = [to];
  while (path[0] !== from) path.unshift(prev[path[0]]);
  return path;
}

// Rough count of cells that must hold water before it can leave through the
// exit: water always occupies the lowest reachable cell first.
export function floodEstimate(maze, from, to) {
  const n = maze.cols * maze.rows;
  const seen = new Uint8Array(n);
  const frontier = [from];
  seen[from] = 1;
  let filled = 0;
  while (frontier.length) {
    let best = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (((frontier[i] / maze.cols) | 0) > ((frontier[best] / maze.cols) | 0)) best = i;
    }
    const cell = frontier.splice(best, 1)[0];
    filled++;
    if (cell === to) return filled / n;
    for (const nb of neighbours(maze, cell)) {
      if (!seen[nb]) {
        seen[nb] = 1;
        frontier.push(nb);
      }
    }
  }
  return 1;
}

function describe(cols, rows, seed) {
  const rnd = mulberry32(seed);
  const maze = { cols, rows, seed, ...carve(cols, rows, rnd) };
  let best = null;
  const lo = Math.floor(cols * 0.12);
  const hi = Math.ceil(cols * 0.88);
  for (let k = 0; k < 14; k++) {
    const entrance = lo + Math.floor(rnd() * (hi - lo));
    const exit = lo + Math.floor(rnd() * (hi - lo));
    const path = solve(maze, entrance, (rows - 1) * cols + exit);
    const fill = floodEstimate(maze, entrance, (rows - 1) * cols + exit);
    let climbs = 0;
    for (let i = 1; i < path.length; i++) if (path[i] === path[i - 1] - cols) climbs++;
    // The water has to rise as high as the highest point the route climbs back
    // to after first going low. 0 = bottom row, 1 = the very top.
    let low = false;
    let rise = 0;
    for (const cell of path) {
      const r = (cell / cols) | 0;
      if (r >= rows * 0.6) low = true;
      if (low) rise = Math.max(rise, 1 - r / (rows - 1));
    }
    // Long winding route with a few climbs, that does not need a brim-full maze.
    const score =
      (path.length / (cols * rows)) * 4 +
      Math.min(climbs, rows) / rows -
      Math.abs(fill - 0.34) * 5 -
      Math.max(0, rise - 0.5) * 8;
    if (!best || score > best.score) best = { entrance, exit, path, fill, rise, climbs, score };
  }
  return { ...maze, ...best };
}

// Try several seeds and keep the most interesting maze.
export function generateMaze(cols, rows, seed, tries = 40) {
  let best = null;
  for (let i = 0; i < tries; i++) {
    const m = describe(cols, rows, (seed * 7919 + i * 104729) >>> 0);
    if (!best || m.score > best.score) best = m;
  }
  return best;
}

// Lay the maze on a W x H grid: pitch P cells per maze cell, walls T thick.
export function buildGeometry(maze, layout) {
  const { W, H, P, T, ox, oy } = layout;
  const { cols, rows, hWall, vWall, entrance, exit } = maze;
  const half = T / 2;
  const mazeW = cols * P;
  const mazeH = rows * P;

  // Wall segments (capsules), bucketed per maze cell for fast distance queries.
  const segs = [];
  const add = (x0, y0, x1, y1) => segs.push([x0, y0, x1, y1]);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!hWall[r * cols + c]) continue;
      if (r === 0 && c === entrance) continue;
      if (r === rows && c === exit) continue;
      add(ox + c * P, oy + r * P, ox + (c + 1) * P, oy + r * P);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (vWall[r * (cols + 1) + c]) add(ox + c * P, oy + r * P, ox + c * P, oy + (r + 1) * P);
    }
  }
  // Inlet chute above the entrance.
  add(ox + entrance * P, -P, ox + entrance * P, oy);
  add(ox + (entrance + 1) * P, -P, ox + (entrance + 1) * P, oy);

  const bw = Math.ceil(W / P) + 2;
  const bh = Math.ceil(H / P) + 2;
  const buckets = Array.from({ length: bw * bh }, () => []);
  const reach = half + 6;
  for (const s of segs) {
    const bx0 = Math.max(0, Math.floor((s[0] - reach) / P) + 1);
    const bx1 = Math.min(bw - 1, Math.floor((s[2] + reach) / P) + 1);
    const by0 = Math.max(0, Math.floor((s[1] - reach) / P) + 1);
    const by1 = Math.min(bh - 1, Math.floor((s[3] + reach) / P) + 1);
    for (let by = by0; by <= by1; by++)
      for (let bx = bx0; bx <= bx1; bx++) buckets[by * bw + bx].push(s);
  }

  // Signed distance to solid, sampled at cell centres. Positive = open.
  const sdf = new Float32Array(W * H);
  const solid = new Uint32Array(W * H);
  const sideL = ox - half;
  const sideR = ox + mazeW + half;
  const basinTop = oy + mazeH;
  for (let j = 0; j < H; j++) {
    const y = j + 0.5;
    for (let i = 0; i < W; i++) {
      const x = i + 0.5;
      let d = 64;
      const list = buckets[(Math.floor(y / P) + 1) * bw + Math.floor(x / P) + 1];
      for (let k = 0; k < list.length; k++) {
        const s = list[k];
        const dx = x < s[0] ? s[0] - x : x > s[2] ? x - s[2] : 0;
        const dy = y < s[1] ? s[1] - y : y > s[3] ? y - s[3] : 0;
        const dist = Math.sqrt(dx * dx + dy * dy) - half;
        if (dist < d) d = dist;
      }
      if (y < basinTop) {
        // Outside the maze and above the basin everything is solid,
        // except the inlet chute.
        const inChute = y < oy && x > ox + entrance * P && x < ox + (entrance + 1) * P;
        if (!inChute) {
          if (y < oy) {
            const dxc = x < ox + entrance * P ? ox + entrance * P - x : x - ox - (entrance + 1) * P;
            d = Math.min(d, -Math.min(Math.abs(dxc), oy - y) - 0.01);
          } else {
            d = Math.min(d, Math.min(x - sideL, sideR - x));
          }
        }
      } else {
        // Basin floor.
        d = Math.min(d, H - 2 - y);
      }
      // Domain frame (the basin drains through the sides, handled by particles).
      d = Math.min(d, x - 1, W - 1 - x, y - 1);
      const k = j * W + i;
      sdf[k] = d;
      solid[k] = d < 0 ? 1 : 0;
    }
  }
  return { sdf, solid };
}

// The coarsest multigrid level has one node per maze cell (plus the chute and
// basin blocks). Because the maze is a tree, that level can be solved exactly by
// eliminating leaves towards the root. This precomputes the elimination order.
export function buildCoarseTree(solid, layout, offx, offy) {
  const { W, H, P } = layout;
  const cw = Math.ceil((W + offx) / P);
  const ch = Math.ceil((H + offy) / P);
  const openE = new Uint8Array(cw * ch);
  const openS = new Uint8Array(cw * ch);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      if (solid[j * W + i]) continue;
      const ci = ((i + offx) / P) | 0;
      const cj = ((j + offy) / P) | 0;
      if (i + 1 < W && !solid[j * W + i + 1] && (((i + 1 + offx) / P) | 0) !== ci) openE[cj * cw + ci] = 1;
      if (j + 1 < H && !solid[(j + 1) * W + i] && (((j + 1 + offy) / P) | 0) !== cj) openS[cj * cw + ci] = 1;
    }
  }
  const n = cw * ch;
  const seen = new Uint8Array(n);
  const data = new Int32Array(n * 4);
  let count = 0;
  const push = (node, parent, edgeCell, comp) => {
    seen[node] = 1;
    data.set([node, parent, edgeCell, comp], count * 4);
    count++;
  };
  for (let root = 0; root < n; root++) {
    if (seen[root]) continue;
    let head = count;
    push(root, -1, 0, 0);
    while (head < count) {
      const a = data[head * 4];
      head++;
      const x = a % cw;
      const y = (a / cw) | 0;
      if (x + 1 < cw && openE[a] && !seen[a + 1]) push(a + 1, a, a, 1);
      if (x > 0 && openE[a - 1] && !seen[a - 1]) push(a - 1, a, a - 1, 1);
      if (y + 1 < ch && openS[a] && !seen[a + cw]) push(a + cw, a, a, 2);
      if (y > 0 && openS[a - cw] && !seen[a - cw]) push(a - cw, a, a - cw, 2);
    }
  }
  return { cw, ch, data };
}

export const MAZE_SIZES = {
  classic: { cols: 19, rows: 10, pitch: 64, label: 'Classic 19×10' },
  large: { cols: 26, rows: 13, pitch: 48, label: 'Large 26×13' },
  huge: { cols: 39, rows: 20, pitch: 32, label: 'Huge 39×20' },
};

// Grid layout for a maze size. `scale` 1 = 1280x720 cells.
export function makeLayout(sizeKey, scale = 1) {
  const s = MAZE_SIZES[sizeKey];
  const W = Math.round(1280 * scale);
  const H = Math.round(720 * scale);
  const P = Math.round(s.pitch * scale);
  const T = Math.max(4, 2 * Math.round(P / 12));
  const ox = Math.floor((W - s.cols * P) / 2);
  const free = H - s.rows * P;
  const oy = Math.round(free * 0.46);
  return { W, H, P, T, ox, oy, cols: s.cols, rows: s.rows };
}

// Factorise the pitch into multigrid coarsening steps: 2,2,...,m
export function mgFactors(P) {
  const f = [];
  let rest = P;
  while (rest % 2 === 0 && rest > 3) {
    f.push(2);
    rest /= 2;
  }
  if (rest > 1) f.push(rest);
  return f;
}
