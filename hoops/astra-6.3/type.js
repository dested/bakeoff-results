// Hand-cut display alphabet. Coordinates on a six by nine sign-painter's grid.
const glyphs = {
  A: 'M0 9V2L1.5 0H4.5L6 2V9H3.85V6.8H2.15V9ZM2.15 5H3.85V2.42L3.43 1.95H2.57L2.15 2.42Z',
  B: 'M0 9V0H4.9L6 1.1V3.6L5.12 4.36L6 5.14V7.9L4.9 9ZM2.2 3.54H3.85V1.88H2.2ZM2.2 7.12H3.85V5.32H2.2Z',
  C: 'M1.22 0H5L6 1V3.37H3.78V2H2.2V7H3.78V5.63H6V8L5 9H1.22L0 7.78V1.22Z',
  D: 'M0 0H4.45L6 1.55V7.45L4.45 9H0ZM2.2 2V7H3.38L3.8 6.58V2.42L3.38 2Z',
  E: 'M0 0H6V2H2.25V3.58H5.4V5.38H2.25V7H6V9H0Z',
  F: 'M0 0H6V2H2.25V3.83H5.4V5.77H2.25V9H0Z',
  G: 'M1.2 0H5L6 1V3H3.83V1.95H2.2V7.1H3.88V5.68H3V4H6V8L5 9H1.2L0 7.8V1.2Z',
  H: 'M0 0H2.2V3.5H3.8V0H6V9H3.8V5.5H2.2V9H0Z',
  I: 'M0 0H2.4V9H0Z',
  J: 'M3.78 0H6V7.8L4.8 9H1L0 8V5.3H2.16V7H3.78Z',
  K: 'M0 0H2.2V3.6L3.99 0H6.4L4 4.2L6.48 9H4L2.2 5.25V9H0Z',
  L: 'M0 0H2.25V7H5.6V9H0Z',
  M: 'M0 0H2.6L4 4.02L5.4 0H8V9H5.9V4.15L4.5 7.68H3.5L2.1 4.15V9H0Z',
  N: 'M0 0H2.25L4.13 4.39V0H6.18V9H4L2.06 4.45V9H0Z',
  O: 'M1.22 0H4.78L6 1.22V7.78L4.78 9H1.22L0 7.78V1.22ZM2.21 2V7H3.79V2Z',
  P: 'M0 0H4.95L6 1.05V5L4.95 6.05H2.21V9H0ZM2.21 1.9V4.13H3.8V1.9Z',
  Q: 'M1.22 0H4.78L6 1.22V7.45L6.75 8.32L5.5 9.7L4.7 9H1.22L0 7.78V1.22ZM2.2 2V7H3.8V2Z',
  R: 'M0 0H4.95L6 1.05V4.54L4.79 5.67L6.48 9H3.97L2.5 5.91H2.21V9H0ZM2.21 1.9V4H3.8V1.9Z',
  S: 'M1.11 0H5L6 1V2.84H3.78V1.85H2.2V3.35L5 3.78L6 4.78V7.9L4.9 9H1L0 8V6.05H2.2V7.15H3.8V5.56L1 5.11L0 4.11V1.11Z',
  T: 'M0 0H6V2H4.15V9H1.85V2H0Z',
  U: 'M0 0H2.21V7H3.79V0H6V7.8L4.8 9H1.2L0 7.8Z',
  V: 'M0 0H2.22L3.15 6.02L4.08 0H6.3L4.48 9H1.82Z',
  W: 'M0 0H2.1L2.44 5.13L3.43 1.48H4.57L5.56 5.13L5.9 0H8L7.15 9H5.05L4 5.44L2.95 9H.85Z',
  X: 'M0 0H2.45L3.25 2.7L4.11 0H6.53L4.56 4.3L6.68 9H4.18L3.25 6.04L2.33 9H-.18L1.97 4.3Z',
  Y: 'M0 0H2.38L3.25 3.1L4.17 0H6.55L4.38 5.94V9H2.12V5.94Z',
  Z: 'M0 0H6V1.71L2.54 7H6V9H0V7.25L3.49 2H0Z',
  0: 'M1.25 0H4.75L6 1.25V7.75L4.75 9H1.25L0 7.75V1.25ZM2.1 1.92V7.08H3.9V1.92Z',
  1: 'M.53 1.31L2.74 0H4.62V7.1H6V9H.5V7.1H2.31V2.62L.53 3.37Z',
  2: 'M0 1.06L1.06 0H4.9L6 1.1V4.34L2.2 6.55V7H6V9H0V5.47L3.8 3.25V1.89H2.2V3.08H0Z',
  3: 'M0 1L1 0H5L6 1V3.67L5.1 4.5L6 5.33V8L5 9H1L0 8V6H2.17V7.12H3.8V5.38H1.69V3.62H3.8V1.88H2.17V3H0Z',
  4: 'M0 0H2.2V4.7H3.47V0H5.65V4.7H6.35V6.62H5.65V9H3.47V6.62H0Z',
  5: 'M0 0H6V1.93H2.16V3.37H4.92L6 4.44V7.96L4.96 9H1L0 8V6.04H2.2V7.11H3.8V5.13H0Z',
  6: 'M1.2 0H5L6 1V2.61H3.8V1.86H2.16V3.38H5L6 4.38V7.9L4.9 9H1.1L0 7.9V1.2ZM2.16 5.14V7.17H3.8V5.14Z',
  7: 'M0 0H6V1.77L3.05 9H.58L3.6 2H0Z',
  8: 'M1 0H5L6 1V3.6L5.1 4.46L6 5.31V8L5 9H1L0 8V5.31L.9 4.46L0 3.6V1ZM2.19 3.6H3.81V1.84H2.19ZM2.19 7.16H3.81V5.33H2.19Z',
  9: 'M1.2 0H4.8L6 1.2V7.9L4.9 9H1L0 8V6.36H2.2V7.13H3.8V5.65H1L0 4.65V1.2ZM2.2 1.88V3.92H3.8V1.88Z',
  '!': 'M0 0H2.54L2.2 6.06H.34ZM.15 6.88H2.39V9H.15Z',
  ':': 'M0 1.48H2.11V3.57H0ZM0 5.43H2.11V7.52H0Z',
  '.': 'M0 6.93H2.11V9H0Z',
  '-': 'M0 3.51H4.4V5.49H0Z',
  '+': 'M0 3.48H2V1.48H4V3.48H6V5.52H4V7.52H2V5.52H0Z',
  '/': 'M3 0H4.88L1.89 9H0Z',
  ' ': '',
}
const width = { I: 2.4, M: 8, W: 8, '!': 2.54, ':': 2.11, '.': 2.11, '-': 4.4, ' ': 2.54, '/': 4.88 }
const letters = {}
const paths = new Map()
export function word(
  g,
  str,
  x,
  y,
  h,
  color = '#fff',
  skew = 0.13,
  stroke = 0,
  outline = '#100f29',
  max = Infinity,
  spacing = 0.85,
) {
  str = String(str).toUpperCase()
  let key = str + ',' + spacing
  let obj = paths.get(key)
  if (!obj) {
    let w = 0,
      path = new Path2D()
    for (let c of str) {
      let letter = (letters[c] ??= new Path2D(glyphs[c] || ''))
      path.addPath(letter, new DOMMatrix().translate(w, 0))
      w += (width[c] || 6) + spacing
    }
    obj = { path, w: w - spacing }
    if (paths.size > 1000) paths.clear()
    paths.set(key, obj)
  }
  const k = h / 9,
    s = Math.min(k, max / obj.w)
  g.save()
  g.translate(x, y)
  g.transform(s, 0, -k * skew, k, 0, 0)
  g.translate(-obj.w / 2, -4.5)
  if (stroke) {
    g.strokeStyle = outline
    g.lineWidth = stroke
    g.lineJoin = 'round'
    g.stroke(obj.path)
  }
  g.fillStyle = color
  g.fill(obj.path, 'evenodd')
  g.restore()
}
export function poly(g, c, ...v) {
  g.fillStyle = c
  g.beginPath()
  g.moveTo(v[0], v[1])
  for (let i = 2; i < v.length; i += 2) g.lineTo(v[i], v[i + 1])
  g.closePath()
  g.fill()
}
export function disc(g, x, y, r, c) {
  g.fillStyle = c
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}
export function grad(g, y, h, ...colors) {
  let a = g.createLinearGradient(0, y, 0, y + h)
  colors.forEach((c, i) => a.addColorStop(i / (colors.length - 1), c))
  return a
}
export function bolt(g, x, y, h, c) {
  g.save()
  g.translate(x, y)
  g.scale(h / 100, h / 100)
  poly(g, c, 5, -50, 37, -50, 2, -8, 32, -8, -31, 55, -9, 10, -36, 10)
  g.restore()
}
export function logo(g, x, y, w) {
  g.save()
  g.translate(x, y)
  g.scale(w / 540, w / 540)
  g.rotate(-0.074)
  const ink = '#120f30'
  for (let i = 0; i < 3; i++) {
    const y = -82 + i * 52
    poly(g, ink, -310 + 18 * i, y, -114, y - 8, -127, y + 44, -221, y + 41)
    poly(g, ['#24fff2', '#fff', '#ff3164'][i], -282 + i * 18, y + 7, -127, y, -131, y + 33, -219, y + 31)
  }
  for (let i = 0; i < 2; i++) {
    const x = i ? 24 : -11,
      y = i ? 49 : -54,
      t = i ? 'RIOT' : 'RIM'
    word(g, t, x, y + 12, 111, ink, 0.24, 2.2, ink, 310, 0.6)
    word(g, t, x, y + 7, 111, i ? '#bb1158' : '#0786cd', 0.24, 0.65, ink, 310, 0.6)
    word(
      g,
      t,
      x,
      y,
      111,
      i
        ? grad(g, y - 55, 110, '#fff855', '#ffb520', '#ff482e')
        : grad(g, y - 55, 110, 'white', '#ffffff', '#38fff8'),
      0.24,
      0.48,
      ink,
      310,
      0.6,
    )
  }
  g.restore()
}
