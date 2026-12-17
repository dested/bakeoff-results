// Procedural maze generation + wall masks + signed distance field.
//
// World layout (1920 x 1080 px):
//   y 0    .. 64      header tank (open water reservoir)
//   y 64   .. 80      tank floor (solid, except one orifice)
//   y 80   .. 1024    the maze  (39 x 19 passages, 32px wide, 16px walls)
//   y 1024 .. 1080    outfall channel (open, water leaves to the right)
//
// Maze passages are laid out on a 48px pitch starting at (24, 96) so that
// everything lines up with the 4px simulation grid.

export const WORLD_W = 1920
export const WORLD_H = 1080

export const CELL = 4 // simulation cell size in px
export const GRID_W = WORLD_W / CELL // 480
export const GRID_H = WORLD_H / CELL // 270

export const MAZE_COLS = 39
export const MAZE_ROWS = 19
export const PASSAGE = 32
export const PITCH = 48
export const MAZE_X0 = 8 // outer wall left edge
export const MAZE_X1 = 1912 // outer wall right edge
export const PASS_X0 = 24 // left edge of passage column 0
export const PASS_Y0 = 96 // top edge of passage row 0
export const TANK_BOTTOM = 64 // water surface area of the tank ends here
export const TANK_FLOOR_Y0 = 64
export const TANK_FLOOR_Y1 = 80
export const CHANNEL_Y0 = 1024
export const TANK_X0 = 8
export const TANK_X1 = 1912
export const INLET_X0 = 24 // where drained water is pumped back into the tank
export const INLET_X1 = 72

export function passageRect(c, r) {
  return [PASS_X0 + c * PITCH, PASS_Y0 + r * PITCH, PASSAGE, PASSAGE]
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// maze carving
// ---------------------------------------------------------------------------

const N = 1, E = 2, S = 4, W = 8

function carveMaze(rng) {
  const cols = MAZE_COLS, rows = MAZE_ROWS
  const walls = new Uint8Array(cols * rows).fill(15)
  const visited = new Uint8Array(cols * rows)
  const idx = (c, r) => r * cols + c

  const startC = Math.floor(rng() * cols)
  const startR = Math.floor(rng() * rows)
  const stack = [idx(startC, startR)]
  visited[stack[0]] = 1

  while (stack.length) {
    const cur = stack[stack.length - 1]
    const c = cur % cols, r = (cur / cols) | 0
    // Weighted neighbour choice: strongly prefers descending.
    const opts = []
    if (r + 1 < rows) opts.push([S, c, r + 1, 4.0])
    if (c + 1 < cols) opts.push([E, c + 1, r, 2.0])
    if (c - 1 >= 0) opts.push([W, c - 1, r, 2.0])
    if (r - 1 >= 0) opts.push([N, c, r - 1, 1.0])
    const cand = []
    let total = 0
    for (const o of opts) {
      if (visited[idx(o[1], o[2])]) continue
      total += o[3]
      cand.push([o, total])
    }
    if (!cand.length) { stack.pop(); continue }
    let pick = rng() * total
    let chosen = cand[cand.length - 1][0]
    for (const [o, acc] of cand) {
      if (pick <= acc) { chosen = o; break }
      pick -= acc
    }
    walls[cur] &= ~chosen[0]
    walls[idx(chosen[1], chosen[2])] &= ~({ [S]: N, [N]: S, [E]: W, [W]: E })[chosen[0]]
    visited[idx(chosen[1], chosen[2])] = 1
    stack.push(idx(chosen[1], chosen[2]))
  }

  // braid: open a few extra walls so there are loops and alternate routes.
  // Kept small on purpose - with loops the water splits into side branches
  // and stalls; a nearly perfect tree forces it down the single route.
  const braid = 0.06
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = idx(c, r)
      if (c + 1 < cols && rng() < braid) {
        walls[i] &= ~E
        walls[idx(c + 1, r)] &= ~W
      }
      if (r + 1 < rows && rng() < braid) {
        walls[i] &= ~S
        walls[idx(c, r + 1)] &= ~N
      }
    }
  }
  return walls
}

function neighboursOpen(walls, c, r) {
  const cols = MAZE_COLS
  const w = walls[r * cols + c]
  const out = []
  if (!(w & N) && r > 0) out.push([c, r - 1])
  if (!(w & S) && r < MAZE_ROWS - 1) out.push([c, r + 1])
  if (!(w & W) && c > 0) out.push([c - 1, r])
  if (!(w & E) && c < MAZE_COLS - 1) out.push([c + 1, r])
  return out
}

// BFS from a cell; returns the predecessor map for path reconstruction.
function bfs(walls, c0, r0) {
  const cols = MAZE_COLS
  const prev = new Int32Array(cols * MAZE_ROWS).fill(-1)
  const seen = new Uint8Array(cols * MAZE_ROWS)
  const q = [r0 * cols + c0]
  seen[q[0]] = 1
  for (let head = 0; head < q.length; head++) {
    const cur = q[head]
    const c = cur % cols, r = (cur / cols) | 0
    for (const [nc, nr] of neighboursOpen(walls, c, r)) {
      const ni = nr * cols + nc
      if (seen[ni]) continue
      seen[ni] = 1
      prev[ni] = cur
      q.push(ni)
    }
  }
  return { prev, seen }
}

function pathTo(prev, c0, r0, c1, r1) {
  const cols = MAZE_COLS
  const target = r1 * cols + c1
  if (prev[target] === -1 && target !== r0 * cols + c0) return null
  const path = []
  let cur = target
  while (cur !== -1) {
    path.push([cur % cols, (cur / cols) | 0])
    if (cur === r0 * cols + c0) break
    cur = prev[cur]
  }
  path.reverse()
  return path
}

/**
 * Generates a maze together with a guaranteed route from the tank orifice
 * (entry column) down to the outfall (exit column).  The route is chosen to
 * descend rather than climb, so water naturally runs downhill through it.
 */
export function createMaze(seed) {
  const rng = mulberry32(seed >>> 0)
  let best = null

  for (let attempt = 0; attempt < 14; attempt++) {
    const walls = carveMaze(rng)
    for (let e = 0; e < 7; e++) {
      const entryCol = Math.floor(rng() * MAZE_COLS)
      const { prev } = bfs(walls, entryCol, 0)
      for (let x = 0; x < MAZE_COLS; x++) {
        const path = pathTo(prev, entryCol, 0, x, MAZE_ROWS - 1)
        if (!path) continue
        let ups = 0
        for (let i = 1; i < path.length; i++) {
          if (path[i][1] < path[i - 1][1]) ups++
        }
        const score = ups * 1000 + Math.abs(path.length - 40)
        if (!best || score < best.score) {
          best = { score, ups, walls, entryCol, exitCol: x, path, attempt }
        }
      }
    }
    if (best && best.ups === 0) break
  }
  best.seed = seed >>> 0
  return best
}

// ---------------------------------------------------------------------------
// rasterising the maze into a solid mask
// ---------------------------------------------------------------------------

/**
 * Rasterises the solid (wall) mask at the given resolution.
 * 1 = solid wall, 0 = open space.
 */
export function buildSolidMask(maze, w, h) {
  const solid = new Uint8Array(w * h)
  const sx = w / WORLD_W, sy = h / WORLD_H
  const orificeX0 = PASS_X0 + maze.entryCol * PITCH
  const orificeX1 = orificeX0 + PASSAGE
  const exitX0 = PASS_X0 + maze.exitCol * PITCH
  const exitX1 = exitX0 + PASSAGE

  for (let y = 0; y < h; y++) {
    const wy = y / sy
    let rowBase = 0
    let rowKind = 0 // 0 = open, 1 = tank floor, 2 = maze, 3 = channel
    if (wy < TANK_FLOOR_Y0) rowKind = 0
    else if (wy < TANK_FLOOR_Y1) rowKind = 1
    else if (wy < CHANNEL_Y0) rowKind = 2
    else rowKind = 3

    for (let x = 0; x < w; x++) {
      const wx = x / sx
      let s = 0
      if (rowKind === 0) {
        s = (wx < TANK_X0 || wx >= TANK_X1 || wy < 4) ? 1 : 0
      } else if (rowKind === 1) {
        s = 1
        if (wx >= orificeX0 && wx < orificeX1) s = 0
      } else if (rowKind === 2) {
        // inside the maze region
        if (wx >= MAZE_X0 && wx < MAZE_X1) {
          const c = Math.floor((wx - PASS_X0) / PITCH)
          const r = Math.floor((wy - PASS_Y0) / PITCH)
          if (c >= 0 && c < MAZE_COLS && r >= 0 && r < MAZE_ROWS) {
            const ox = wx - (PASS_X0 + c * PITCH)
            const oy = wy - (PASS_Y0 + r * PITCH)
            const bw = maze.walls[r * MAZE_COLS + c]
            if (ox < PASSAGE && oy < PASSAGE) {
              s = 0 // passage interior
            } else if (ox >= PASSAGE && oy < PASSAGE) {
              // horizontal connection to the next column
              if (c + 1 < MAZE_COLS && !(bw & E)) s = 0
            } else if (ox < PASSAGE && oy >= PASSAGE) {
              // vertical connection to the next row
              if (r + 1 < MAZE_ROWS && !(bw & S)) s = 0
              // the outfall: the exit column drops straight into the channel
              if (r === MAZE_ROWS - 1 && c === maze.exitCol) s = 0
            }
          }
        }
      } else {
        s = 0 // open outfall channel
      }
      solid[y * w + x] = s
    }
    rowBase = 0
  }
  return { solid, orificeX0, orificeX1, exitX0, exitX1 }
}

// ---------------------------------------------------------------------------
// exact euclidean distance transform (Felzenszwalb & Huttenlocher)
// ---------------------------------------------------------------------------

const INF = 1e20

function edt1d(f, n, d, v, z) {
  let k = 0
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const dq = q - v[k]
    d[q] = dq * dq + f[v[k]]
  }
}

/** 2d squared euclidean distance transform; `f` holds 0 at seeds and INF elsewhere. */
function edt2d(f, w, h) {
  const d = new Float64Array(w * h)
  const n = Math.max(w, h)
  const col = new Float64Array(n)
  const dcol = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) col[y] = f[y * w + x]
    edt1d(col, h, dcol, v, z)
    for (let y = 0; y < h; y++) d[y * w + x] = dcol[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) col[x] = d[y * w + x]
    edt1d(col, w, dcol, v, z)
    for (let x = 0; x < w; x++) d[y * w + x] = dcol[x]
  }
  return d
}

/**
 * Signed distance field (px) of the maze walls, plus a unit normal that points
 * away from the wall.  `scale` is the number of world px per mask texel.
 */
export function buildSDF(maskData, w, h, scale) {
  const fOut = new Float64Array(w * h)
  const fIn = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (maskData[i]) { fOut[i] = 0; fIn[i] = INF } else { fOut[i] = INF; fIn[i] = 0 }
  }
  const dOut = edt2d(fOut, w, h) // distance from open cells to nearest wall
  const dIn = edt2d(fIn, w, h) // distance from wall cells to nearest open cell

  const dist = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const s = maskData[i] ? -1 : 1
    dist[i] = s * Math.sqrt(Math.max(dOut[i], dIn[i])) * scale
  }

  // gradients (central differences) -> unit normal pointing into the open space
  const rgba = new Float32Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const xm = x > 0 ? i - 1 : i, xp = x < w - 1 ? i + 1 : i
      const ym = y > 0 ? i - w : i, yp = y < h - 1 ? i + w : i
      let gx = dist[xp] - dist[xm]
      let gy = dist[yp] - dist[ym]
      const len = Math.hypot(gx, gy)
      if (len > 1e-6) { gx /= len; gy /= len } else { gx = 0; gy = 0 }
      rgba[i * 4 + 0] = gx
      rgba[i * 4 + 1] = gy
      rgba[i * 4 + 2] = dist[i]
      rgba[i * 4 + 3] = maskData[i] ? 1 : 0
    }
  }
  return { rgba, dist }
}

/** Coarse solid mask for the pressure solver (1 = wall). */
export function downsampleMask(mask, w, h, factor) {
  const ow = w / factor, oh = h / factor
  const out = new Uint8Array(ow * oh)
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      let s = 0
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          if (mask[(y * factor + dy) * w + (x * factor + dx)]) { s = 1; break }
        }
        if (s) break
      }
      out[y * ow + x] = s
    }
  }
  return out
}
