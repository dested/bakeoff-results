import { width, height, outline } from './physics.mjs'
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const cx = width / 2,
  cy = height / 2
export class Camera {
  zoom = 1
  wanted = 1
  px = 0
  py = 0
  origin = 1
  duration = 1
  elapsed = 1
  to(zoom, duration = 1.45) {
    this.origin = this.zoom
    this.wanted = clamp(zoom, 1, 3)
    this.elapsed = 0
    this.duration = duration
  }
  update(elapsed, body) {
    // Track the middle of the visible object. This never feeds back to physics.
    let l = Infinity,
      r = -Infinity,
      t = Infinity,
      b = -Infinity
    for (const [x, y] of outline) {
      const u = body.x + x * body.c - y * body.s,
        v = body.y + x * body.s + y * body.c
      l = Math.min(l, u)
      r = Math.max(r, u)
      t = Math.min(t, v)
      b = Math.max(b, v)
    }
    const mix = 1 - Math.exp(-elapsed * 3)
    this.x = this.x == null ? (l + r) / 2 : this.x + ((l + r) / 2 - this.x) * mix
    this.y = this.y == null ? (b + t) / 2 : this.y + ((b + t) / 2 - this.y) * mix
    if (this.wanted === 1 && this.zoom === 1) return false
    this.elapsed += elapsed
    const s = Math.min(1, this.elapsed / this.duration)
    this.zoom =
      s < 1 ? this.origin + (this.wanted - this.origin) * s * s * (3 - 2 * s) : this.wanted
    const z = this.zoom
    this.px = clamp(cx - this.x * z, width * (1 - z), 0)
    this.py = clamp(cy - this.y * z, height * (1 - z), 0)
    return true
  }
  transform(c) {
    c.translate(this.px, this.py)
    c.scale(this.zoom, this.zoom)
  }
  css() {
    return (
      'translate(' +
      (100 * this.px) / width +
      '%,' +
      (100 * this.py) / height +
      '%) scale(' +
      this.zoom +
      ')'
    )
  }
}

// The unattended viewer operates the same camera and display switch.
// Only the viewer gets this list. Every seed uses the ordinary step loop.
export const shots = [
  [2.5, 'zoom', 1.6, 4.8],
  [7.9, 'forces', true],
  [13.0, 'forces', false],
  [13.1, 'zoom', 2.48, 4.2],
  [19.5, 'zoom', 1, 6.3],
  [35.2, 'zoom', 1.76, 5.6],
  [43.8, 'zoom', 2.1, 3.5],
  [48.5, 'zoom', 1, 6.1],
]
