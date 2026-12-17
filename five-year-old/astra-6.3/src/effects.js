import { T, cos, sin, pi, tau, min, max, smooth, rgb, randGen, palette, sprinkles } from './art.js'
import { scene, overlay } from './render.js'
import { toy } from './toys.js'

const vs = `
attribute vec3 tint;
attribute float alpha;
varying float a;
varying vec3 c;
void main(){
 c=tint;a=alpha;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fs = `
varying vec3 c;
varying float a;
void main(){gl_FragColor=vec4(c,a);}
`
function stream(scene, limit, order) {
  const g = new T.BufferGeometry(),
    mat = new T.ShaderMaterial({
      vertexShader: vs,
      fragmentShader: fs,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  const m = new T.Mesh(g, mat)
  m.frustumCulled = false
  m.renderOrder = order
  scene.add(m)
  function attr(n, key) {
    let buf = new T.BufferAttribute(new Float32Array(limit * n), n)
    buf.setUsage(T.DynamicDrawUsage)
    g.setAttribute(key, buf)
    return buf
  }
  let v = attr(3, 'position'),
    tint = attr(3, 'tint'),
    alpha = attr(1, 'alpha'),
    i = 0
  return {
    vertex(x, y, c, a = 1) {
      v.setXYZ(i, x, y, 0)
      tint.setXYZ(i, c.r, c.g, c.b)
      alpha.setX(i, a)
      i++
    },
    send() {
      g.setDrawRange(0, min(limit, i))
      m.visible = !!i
      if (i > 0)
        for (let a of [v, tint, alpha]) {
          a.clearUpdateRanges()
          a.addUpdateRange(0, min(limit, i) * a.itemSize)
          a.needsUpdate = true
        }
      i = 0
    },
  }
}
const white = rgb(0xffffff)
const colors = sprinkles.map(rgb)
const bands = palette.map((c) => rgb(c).lerp(white, 0.064))
export function effects() {
  let bits = [],
    lines = [],
    objs = [],
    r = randGen(33114)
  let confetti = stream(overlay, 60000, 4)
  let stripe = stream(overlay, 59000, 1)
  let ring = stream(overlay, 18000, 5)
  let t = 0
  function ribbon(x, y, u, v, rd) {
    let len = Math.hypot(x - u, y - v)
    if (len < 0.005) return
    let old = null
    // Match even when different fingers weave together.
    for (let i = lines.length - 1; i >= 0 && i > lines.length - 13; i--) {
      let l = lines[i]
      if (l.u === x && l.v === y && t - l.t < 0.18) {
        old = l
        break
      }
    }
    let dx = (v - y) / len,
      dy = (x - u) / len
    let ax = dx,
      ay = dy
    if (old) {
      let a = (old.dx + dx) / 2,
        b = (old.dy + dy) / 2
      let f = 1 / max(0.72, Math.hypot(a, b))
      old.dx = ax = a * f
      old.dy = ay = b * f
    }
    lines.push({ x, y, u, v, t, t0: old ? old.t : t, rd, ax, ay, dx, dy })
    if (lines.length > 750) lines.shift()
  }
  function scatter(type, x, y, n = 1, id) {
    let count =
      type === 'toot'
        ? 24
        : type === 'pop'
          ? 16
          : type === 'star'
            ? 32
            : type === 'dust'
              ? 4
              : type === 'jet'
                ? 4
                : type === 'love'
                  ? 7
                  : type === 'puff'
                    ? 5
                    : 9
    let big = type === 'toot' || type === 'star'
    if (!['fling', 'whisper', 'jet', 'love', 'taste', 'dust'].includes(type)) {
      bits.push({ k: 'ring', x, y, t, f: type === 'pop' ? 0.381 : 0.481, rd: n, c: white })
    }
    if (type !== 'whisper')
      for (let j = 0; j < count; j++) {
        let angle = (tau * (j + r() * 0.607)) / count,
          l = (0.64 + r() * 0.84) * n * (big ? 2.284 : 1.36)
        bits.push({
          k: r() < 0.45 ? 'star' : r() < 0.521 ? 'dot' : 'paper',
          x,
          y,
          t,
          c: r() < 0.287 ? white : colors[(r() * colors.length) | 0],
          f: (0.461 + r() * 0.464) * (big ? 1.384 : 1),
          g: big ? 2.742 : 0.867,
          s: angle,
          vx: l * cos(angle),
          vy: l * sin(angle) + (big ? 1.239 : 0.617),
          rd: (0.048 + r() * 0.116) * min(n, 1.053),
        })
      }
    if (bits.length > 760) bits.splice(0, bits.length - 760)
    const piece = (id, u, v, rd, f, g = 0, back = false) => {
      let o = toy(id)
      scene.add(o)
      objs.push({ x, y, u, v, rd, o, t, f, g, s: r() - 0.5, back })
    }
    if (type === 'whisper') piece(id, r() * 0.84 - 0.42, 1.98, n * 0.641, 2.85)
    if (type === 'bloom') piece(id, 0, 1.201, n * 0.837, 3.87)
    if (type === 'love') piece('heart', r() - 0.5, 1.362, n * 0.601, 0.789)
    if (type === 'taste')
      for (let i = 0; i < 3; i++) piece(id, r() * 1.86 - 0.93, 0.536 + r(), 0.16, 0.514, 1.31)
    if (type === 'fling') piece(id, r() * 1.533 - 0.766, 1.762, n, 0.845, 0.314)
    if (type === 'jet') piece(id || 'poof', r() * 0.9 - 0.45, -1.338, n, 0.66, 0, true)
    if (big) {
      for (let j = 0; j < (type === 'toot' ? 6 : 7); j++) {
        let a = (tau * j) / 7
        piece(
          j % 2 === 0 ? id || 'star' : type === 'toot' ? 'poof' : 'heart',
          cos(a) * n * 1.568,
          1.13 + sin(a) * n * 1.376,
          n * (0.21 + r() * 0.244),
          0.731 + r() * 0.585,
          0.61
        )
      }
    }
    while (objs.length > 65) objs.shift().o.removeFromParent()
  }
  function animate(time) {
    t = time
    let p = stripe.vertex
    lines = lines.filter((l) => t - l.t < 0.894)
    for (let l of lines) {
      let u = (t - l.t) / 0.894,
        a = 1 - smooth((u - 0.38) / 0.61),
        width = l.rd * (1.14 - u * u)
      let { x, y, ax, ay, dx, dy } = l,
        xx = l.u,
        yy = l.v
      let prev = (t - l.t0) / 0.894
      let w0 = l.rd * (1.14 - prev * prev)
      y += 0.334 * prev
      yy += 0.334 * u
      for (let j = 0; j < 7; j++) {
        let c = bands[j],
          s = ((j - 3.5) * width) / 3.5,
          e = s + width * 0.294,
          from = ((j - 3.5) * w0) / 3.5,
          end = from + w0 * 0.294
        p(x + ax * from, y + ay * from, c, a)
        p(xx + dx * s, yy + dy * s, c, a)
        p(x + ax * end, y + ay * end, c, a)
        p(xx + dx * s, yy + dy * s, c, a)
        p(x + ax * end, y + ay * end, c, a)
        p(xx + dx * e, yy + dy * e, c, a)
      }
    }
    stripe.send()
    bits = bits.filter((b) => t - b.t < b.f)
    p = confetti.vertex
    for (let b of bits) {
      let u = (t - b.t) / b.f,
        q = 1 - (1 - u) ** 2,
        a = 1 - smooth((u - 0.391) / 0.609)
      if (b.k === 'ring') {
        let rd = b.rd * (0.376 + 0.827 * q)
        let s = ring.vertex
        for (let j = 0; j < 32; j++) {
          let f = (j * tau) / 32,
            h = ((j + 1) * tau) / 32,
            k = rd + 0.069 * a
          function put(angle, r) {
            s(b.x + cos(angle) * r, b.y + sin(angle) * r, b.c, a * 0.79)
          }
          put(f, rd)
          put(f, k)
          put(h, rd)
          put(h, rd)
          put(h, k)
          put(f, k)
        }
        continue
      }
      let x = b.x + q * b.vx,
        y = b.y + q * b.vy - u * u * b.g
      let rd = b.rd * (1 - u * 0.514),
        w = rd,
        h = rd
      let n = b.k === 'paper' ? 4 : 8
      if (n === 4) {
        w *= 0.653 * cos(u * 7 + b.s)
        h *= 1.23
      }
      let spin = b.s + u * (n === 4 ? 7 : 1.56)
      let mark = (j) => {
        let v = j % 2 && b.k === 'star' ? 0.31 : 1
        let dx = cos((j * tau) / n) * w * v,
          dy = sin((j * tau) / n) * h * v
        p(x + dx * cos(spin) - dy * sin(spin), y + dy * cos(spin) + dx * sin(spin), b.c, a)
      }
      for (let j = 0; j < n; j++) {
        p(x, y, b.c, a)
        mark(j)
        mark(j + 1)
      }
    }
    confetti.send()
    ring.send()
    for (let j = objs.length - 1; j >= 0; j--) {
      let b = objs[j],
        u = (t - b.t) / b.f
      if (u >= 1) {
        b.o.removeFromParent()
        objs.splice(j, 1)
        continue
      }
      let w = 1 - (1 - u) ** 2
      b.o.position.set(b.x + w * b.u, b.y + w * b.v - u * u * b.g, b.back ? -1.94 : 7.031)
      b.o.rotation.set(0.154, sin(u * pi) * b.s * 2, b.s * (0.6 + u * 3.1))
      b.o.scale.setScalar(b.rd * (0.2 + 0.82 * smooth(u * 4.7)) * smooth((1 - u) * 2.74))
    }
  }
  function clear() {
    for (const b of objs) b.o.removeFromParent()
    objs.length = bits.length = lines.length = 0
  }
  return { fx: scatter, ribbon, animate, clear }
}
