import { W, H } from './config.js'

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}

export function generateMaze(cols, rows, seed) {
  const rand = rng(seed)
  const solid = new Uint8Array(cols * rows).fill(1)
  const at = (x, y) => y * cols + x
  const RC = (cols - 1) >> 1
  const RR = (rows - 1) >> 1
  const n = RC * RR
  const ri = (rx, ry) => ry * RC + rx
  const cx = (r) => 2 * (r % RC) + 1
  const cy = (r) => 2 * ((r / RC) | 0) + 1

  const carve = (a, b) => {
    solid[at(cx(a), cy(a))] = 0
    solid[at(cx(b), cy(b))] = 0
    solid[at((cx(a) + cx(b)) >> 1, (cy(a) + cy(b)) >> 1)] = 0
  }

  const assigned = new Uint8Array(n)
  const pathRooms = [ri(0, 0)]
  assigned[ri(0, 0)] = 1
  let rx = 0
  for (let ry = 0; ry < RR; ry++) {
    const target = ry === RR - 1 ? RC - 1 : Math.floor(rand() * RC)
    while (rx !== target) {
      const nx = rx + Math.sign(target - rx)
      const c = ri(nx, ry)
      if (!assigned[c]) { assigned[c] = 1; pathRooms.push(c) }
      rx = nx
    }
    const c = ri(rx, ry)
    if (!assigned[c]) { assigned[c] = 1; pathRooms.push(c) }
    if (ry < RR - 1) {
      const d = ri(rx, ry + 1)
      pathRooms.push(d)
      assigned[d] = 1
    }
  }
  for (let i = 0; i + 1 < pathRooms.length; i++) carve(pathRooms[i], pathRooms[i + 1])

  const frontier = []
  const push = (p) => {
    const px = p % RC, py = (p / RC) | 0
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      const nx = px + dx, ny = py + dy
      if (nx < 0 || nx >= RC || ny < 0 || ny >= RR || ny > py) continue
      const c = ri(nx, ny)
      if (!assigned[c]) frontier.push([c, p])
    }
  }
  for (const p of pathRooms) push(p)
  while (frontier.length) {
    const k = (rand() * frontier.length) | 0
    const [c, p] = frontier[k]
    frontier[k] = frontier[frontier.length - 1]
    frontier.pop()
    if (assigned[c]) continue
    assigned[c] = 1
    carve(c, p)
    push(c)
  }

  const entrance = [1, 0]
  const exit = [cols - 2, rows - 1]
  solid[at(entrance[0], entrance[1])] = 0
  solid[at(exit[0], exit[1])] = 0

  const start = [1, 1]
  const goal = [cols - 2, rows - 2]
  const prev = new Int32Array(cols * rows).fill(-1)
  const queue = [start]
  prev[at(start[0], start[1])] = at(start[0], start[1])
  let head = 0
  while (head < queue.length) {
    const [x, y] = queue[head++]
    if (x === goal[0] && y === goal[1]) break
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue
      if (solid[at(nx, ny)] || prev[at(nx, ny)] !== -1) continue
      prev[at(nx, ny)] = at(x, y)
      queue.push([nx, ny])
    }
  }
  const path = []
  let cur = at(goal[0], goal[1])
  if (prev[cur] === -1) return { cols, rows, solid, path, entrance, exit, pitch: 0, ox: 0, oy: 0 }
  while (cur !== prev[cur]) {
    path.push([cur % cols, (cur / cols) | 0])
    cur = prev[cur]
  }
  path.push([cur % cols, (cur / cols) | 0])
  path.reverse()
  path.unshift(entrance)
  path.push(exit)

  const pitch = Math.min(W / cols, H / rows)
  return {
    cols, rows, solid, path, entrance, exit, pitch,
    ox: (W - cols * pitch) / 2,
    oy: (H - rows * pitch) / 2,
  }
}

export function cellToWorld(maze, gx, gy) {
  return [maze.ox + (gx + 0.5) * maze.pitch, maze.oy + (gy + 0.5) * maze.pitch]
}
