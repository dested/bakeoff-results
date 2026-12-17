// Independent intersection audit. Project every vertex of both solids
// onto both sets of edge normals, including intermediate points on the sweep.
import { Colony } from '../sim.mjs'
import { outline, walls } from '../physics.mjs'
import assert from 'node:assert/strict'
const rects = walls.map(([l, t, r, b]) => [
  [l, t],
  [l, b],
  [r, b],
  [r, t],
])
const pieces = [
  [0, 1, 6, 7],
  [2, 3, 4, 5],
]
function distance(poly, box, c, s) {
  let best = -Infinity
  for (const [u, v] of [
    [1, 0],
    [0, 1],
    [c, s],
    [s, -c],
  ]) {
    let lo = Infinity,
      hi = -Infinity,
      min = Infinity,
      max = -Infinity
    for (const [x, y] of poly) {
      const d = u * x + v * y
      if (d < lo) lo = d
      if (d > hi) hi = d
    }
    for (const [x, y] of box) {
      const d = u * x + v * y
      if (d < min) min = d
      if (d > max) max = d
    }
    best = Math.max(best, min - hi, lo - max)
    if (best > 1) return best
  }
  return best
}
function check(x, y, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  let nearest = Infinity
  for (const indices of pieces) {
    const points = indices.map((i) => {
      const [u, v] = outline[i]
      return [x + c * u - s * v, y + s * u + c * v]
    })
    for (const rect of rects) nearest = Math.min(nearest, distance(points, rect, c, s))
  }
  assert(nearest >= 0, 'intersection or invalid geometry at ' + [x, y, a] + ' by ' + -nearest)
  return nearest
}
const [first = 1, n = 10, seconds = 600, substeps = 2] = process.argv.slice(2).map(Number)
let successes = 0,
  worst = Infinity
const control = new Colony(34, 0)
for (let i = 0; i < 240; i++) control.step()
assert.deepEqual([control.body.x, control.body.y, control.body.a], [211, 255, -0.24])
for (let i = first; i < first + n; i++) {
  const col = new Colony(i)
  const B = col.body
  let min = Infinity
  while (!col.done && col.time < seconds) {
    const { x, y, a } = B
    col.step()
    for (let m = 1; m <= substeps; m++) {
      const f = m / substeps
      min = Math.min(min, check(x + (B.x - x) * f, y + (B.y - y) * f, a + (B.a - a) * f))
    }
  }
  if (col.done) successes++
  worst = Math.min(worst, min)
  const times = col.times.map((t) => t.toFixed(3))
  console.log(i, times[0] || '-', times[1] || '-', col.done ? 'cleared' : 'timeout')
}
console.log(successes + '/' + n + ' complete. Minimum sampled SAT separation', worst)
