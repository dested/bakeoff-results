import { W, H, FIELD_W, FIELD_H, TEXEL } from './config.js'
import { cellToWorld } from './maze.js'

const INF = 1e20

function edt1d(f, n, d, v, z) {
  let k = 0
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const dx = q - v[k]
    d[q] = dx * dx + f[v[k]]
  }
}

function edt2d(src, w, h) {
  const out = new Float64Array(w * h)
  const maxn = Math.max(w, h)
  const f = new Float64Array(maxn)
  const d = new Float64Array(maxn)
  const v = new Int32Array(maxn)
  const z = new Float64Array(maxn + 1)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = src[y * w + x]
    edt1d(f, w, d, v, z)
    for (let x = 0; x < w; x++) out[y * w + x] = d[x]
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x]
    edt1d(f, h, d, v, z)
    for (let y = 0; y < h; y++) out[y * w + x] = d[y]
  }
  return out
}

function hash2(i, j) {
  let n = (i * 374761393 + j * 668265263) | 0
  n = (n ^ (n >>> 13)) * 1274126177 | 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function buildField(maze) {
  const { cols, rows, solid, ox, oy, pitch, path } = maze
  const n = FIELD_W * FIELD_H
  const mask = new Float64Array(n)
  const maskInv = new Float64Array(n)
  for (let j = 0; j < FIELD_H; j++) {
    const wy = (1 - (j + 0.5) / FIELD_H) * H
    const gy = Math.floor((wy - oy) / pitch)
    for (let i = 0; i < FIELD_W; i++) {
      const wx = ((i + 0.5) / FIELD_W) * W
      const gx = Math.floor((wx - ox) / pitch)
      let s = 1
      if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) s = solid[gy * cols + gx] ? 1 : 0
      else if (gy >= rows) s = 0
      const k = j * FIELD_W + i
      mask[k] = s ? 0 : INF
      maskInv[k] = s ? INF : 0
    }
  }
  const dFree = edt2d(mask, FIELD_W, FIELD_H)
  const dSolid = edt2d(maskInv, FIELD_W, FIELD_H)
  const sdf = new Float32Array(n)
  for (let k = 0; k < n; k++) sdf[k] = (Math.sqrt(dFree[k]) - Math.sqrt(dSolid[k])) * TEXEL

  const data = new Uint8Array(n * 4)
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  for (let j = 0; j < FIELD_H; j++) {
    const jm = Math.max(0, j - 1), jp = Math.min(FIELD_H - 1, j + 1)
    for (let i = 0; i < FIELD_W; i++) {
      const im = Math.max(0, i - 1), ip = Math.min(FIELD_W - 1, i + 1)
      const gx = sdf[j * FIELD_W + ip] - sdf[j * FIELD_W + im]
      const gy = sdf[jp * FIELD_W + i] - sdf[jm * FIELD_W + i]
      const len = Math.hypot(gx, gy) || 1
      const k = (j * FIELD_W + i) * 4
      const sd = sdf[j * FIELD_W + i]
      const nx = gx / len, ny = -gy / len
      data[k] = Math.round(Math.min(1, Math.max(0, sd / 128 + 0.5)) * 255)
      data[k + 1] = Math.round((nx * 0.5 + 0.5) * 255)
      data[k + 2] = Math.round((ny * 0.5 + 0.5) * 255)
      data[k + 3] = Math.round(Math.min(1, Math.max(0, 1 - smooth(0, pitch * 0.7, Math.max(0, sd)) + hash2(i, j) * 0.025)) * 255)
    }
  }

  const pts = path.map(([gx, gy]) => cellToWorld(maze, gx, gy))
  const segLen = []
  let total = 0
  for (let k = 0; k + 1 < pts.length; k++) {
    const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1])
    segLen.push(l)
    total += l
  }
  const pdata = new Uint8Array(n * 4)
  const radius = pitch * 0.62
  let acc = 0
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1]
    const l = segLen[s]
    const minX = Math.max(0, Math.floor(((Math.min(ax, bx) - radius) / W) * FIELD_W))
    const maxX = Math.min(FIELD_W - 1, Math.ceil(((Math.max(ax, bx) + radius) / W) * FIELD_W))
    const minJ = Math.max(0, Math.floor((1 - (Math.max(ay, by) + radius) / H) * FIELD_H))
    const maxJ = Math.min(FIELD_H - 1, Math.ceil((1 - (Math.min(ay, by) - radius) / H) * FIELD_H))
    const dx = bx - ax, dy = by - ay
    for (let j = minJ; j <= maxJ; j++) {
      const wy = (1 - (j + 0.5) / FIELD_H) * H
      for (let i = minX; i <= maxX; i++) {
        const wx = ((i + 0.5) / FIELD_W) * W
        const t = Math.min(1, Math.max(0, ((wx - ax) * dx + (wy - ay) * dy) / (l * l || 1)))
        const px = ax + t * dx, py = ay + t * dy
        const d = Math.hypot(wx - px, wy - py)
        if (d > radius) continue
        const fall = 1 - d / radius
        const prox = fall * fall * (3 - 2 * fall)
        const param = (acc + t * l) / total
        const k = (j * FIELD_W + i) * 4
        const val = Math.round(prox * 255)
        if (val > pdata[k]) { pdata[k] = val; pdata[k + 1] = Math.round(param * 255) }
      }
    }
    acc += l
  }
  for (let k = 3; k < pdata.length; k += 4) pdata[k] = 255

  const checkpoints = []
  const nc = 28
  for (let k = 0; k < nc; k++) {
    const f = (k + 0.5) / nc * (pts.length - 1)
    const s = Math.min(pts.length - 2, Math.floor(f))
    const t = f - s
    checkpoints.push([pts[s][0] * (1 - t) + pts[s + 1][0] * t, pts[s][1] * (1 - t) + pts[s + 1][1] * t])
  }
  const inlet = [pts[0][0], Math.max(2, pts[0][1] - pitch * 0.35)]
  const exitPoint = [pts[pts.length - 1][0], H - pitch * 0.18]
  return { fieldData: data, pathData: pdata, checkpoints, inlet, exitPoint, pathLength: total, pathPoints: pts }
}
