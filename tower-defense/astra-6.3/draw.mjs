export let c
export const PI = Math.PI,
  tau = 2 * PI,
  ink = '#0b2940'
export function context(ctx) {
  c = ctx
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
}
export function start(x = 0, y = 0, s = 1, r = 0, h = s) {
  c.save()
  c.translate(x, y)
  if (r) c.rotate(r)
  if (s !== 1 || h !== 1) c.scale(s, h)
}
export function stop() {
  c.restore()
}
export function alpha(a) {
  c.globalAlpha *= a
}
function finish(fill, stroke, w, p) {
  if (fill) {
    c.fillStyle = fill
    p ? c.fill(p) : c.fill()
  }
  if (stroke && w) {
    c.strokeStyle = stroke
    c.lineWidth = w
    p ? c.stroke(p) : c.stroke()
  }
}
const cache = new Map()
export function shape(path, fill, stroke, w = 2) {
  let p = cache.get(path)
  if (!p) {
    p = new Path2D(path)
    if (cache.size < 3000) cache.set(path, p)
  }
  finish(fill, stroke, w, p)
}
export function poly(coords, fill, stroke, w = 2) {
  c.beginPath()
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  if (fill) c.closePath()
  finish(fill, stroke, w)
}
export function oval(x, y, r, h, fill, stroke, w = 2, a = 0) {
  c.beginPath()
  c.ellipse(x, y, Math.max(0.01, r), Math.max(0.01, h), a, 0, tau)
  finish(fill, stroke, w)
}
export function dot(x, y, r, fill, stroke, w = 2) {
  oval(x, y, r, r, fill, stroke, w)
}
export function arc(x, y, r, a, b, col, w = 2) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  finish(null, col, w)
}
export function box(x, y, w, h, r, fill, stroke, size = 2) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  finish(fill, stroke, size)
}
export function grad(x, y, x2, y2, ...cols) {
  const g = c.createLinearGradient(x, y, x2, y2)
  cols.forEach((f, i) => g.addColorStop(i / (cols.length - 1), f))
  return g
}
export const vert = (y, h, ...cols) => grad(0, y, 0, y + h, ...cols)
export function glow(x, y, r, from, to = 'transparent') {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  dot(x, y, r, g)
}
export function print(
  str,
  x,
  y,
  size,
  col = 'white',
  stroke = null,
  w = 4,
  align = 'center',
  font = 'Lilita',
  max = 2000,
) {
  c.textAlign = align
  c.font = size + 'px ' + font
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.strokeText(str, x, y, max)
  }
  c.fillStyle = col
  c.fillText(str, x, y, max)
}
export function star(x, y, r, fill, stroke, w = 2, n = 5, inner = 0.54, rot = 0) {
  const pts = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i * PI) / n + rot,
      r0 = i % 2 ? r * inner : r
    pts.push(x + r0 * Math.sin(a), y - r0 * Math.cos(a))
  }
  poly(pts, fill, stroke, w)
}
export function surface(w, h, s, draw) {
  let old = c,
    cn = document.createElement('canvas')
  cn.width = Math.ceil(w * s)
  cn.height = Math.ceil(h * s)
  context(cn.getContext('2d'))
  c.scale(s, s)
  draw()
  c = old
  return cn
}
