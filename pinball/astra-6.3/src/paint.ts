import type { Point } from './table'
export type Paint = string | CanvasGradient | CanvasPattern
export type Ctx = CanvasRenderingContext2D
export const C = '#21edff',
  P = '#ff2288',
  G = '#ffb426',
  V = '#966aff'
export const colors = { cyan: C, pink: P, gold: G }
export const PI = Math.PI,
  TAU = PI * 2
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export function layer(w: number, h: number, res = 1) {
  const el = document.createElement('canvas')
  el.width = Math.round(w * res)
  el.height = Math.round(h * res)
  const c = el.getContext('2d')!
  c.scale(res, res)
  c.lineCap = c.lineJoin = 'round'
  return c
}
export function gradient(g: CanvasGradient, stops: (string | [number, string])[]) {
  stops.forEach((s, i) =>
    typeof s === 'string' ? g.addColorStop(i / (stops.length - 1), s) : g.addColorStop(...s),
  )
  return g
}
export function lin(
  c: Ctx,
  x: number,
  y: number,
  X: number,
  Y: number,
  ...stops: (string | [number, string])[]
) {
  return gradient(c.createLinearGradient(x, y, X, Y), stops)
}
export function rad(c: Ctx, x: number, y: number, r: number, ...stops: (string | [number, string])[]) {
  return gradient(c.createRadialGradient(x, y, 0, x, y, r), stops)
}
const flares = new Map<string, HTMLCanvasElement>()
export function halo(c: Ctx, x: number, y: number, r: number, color: string, power = 0.6, stretch = 1) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= power
  let sprite = flares.get(color)
  if (!sprite) {
    const b = layer(160, 160)
    b.fillStyle = rad(b, 80, 80, 80, color, [0.28, color + '84'], [0.66, color + '22'], color + '00')
    b.fillRect(0, 0, 160, 160)
    sprite = b.canvas
    flares.set(color, sprite)
  }
  c.drawImage(sprite, x - r, y - r * stretch, 2 * r, 2 * r * stretch)
  c.restore()
}
export function fill(c: Ctx, f?: Paint, s?: Paint, w = 1, p?: Path2D) {
  if (f) {
    c.fillStyle = f
    if (p) c.fill(p)
    else c.fill()
  }
  if (s) {
    c.strokeStyle = s
    c.lineWidth = w
    if (p) c.stroke(p)
    else c.stroke()
  }
}
export function path(c: Ctx, d: string, f?: Paint, s?: Paint, w = 1) {
  fill(c, f, s, w, new Path2D(d))
}
export function curve(c: Ctx, d: string, s: Paint, w = 1) {
  path(c, d, undefined, s, w)
}
export function poly(c: Ctx, points: Point[], f?: Paint, s?: Paint, w = 1, close = false) {
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  if (close) c.closePath()
  fill(c, f, s, w)
}
export function circle(c: Ctx, x: number, y: number, r: number, f?: Paint, s?: Paint, w = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  fill(c, f, s, w)
}
export function box(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  f?: Paint,
  s?: Paint,
  lw = 1,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  fill(c, f, s, lw)
}
export function label(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: Paint,
  font = 'Russo One',
  weight = 400,
  stroke?: Paint,
  sw = 1,
) {
  c.font = weight + ' ' + size + 'px "' + font + '"'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = sw
    c.strokeText(s, x, y)
  }
  c.fillStyle = color
  c.fillText(s, x, y)
}
export function sparkle(c: Ctx, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  halo(c, 0, 0, r * 1.65, color, 0.52)
  c.beginPath()
  for (let j = 0; j < 4; j++) {
    c.rotate(PI / 2)
    c.lineTo(0, -r)
    c.quadraticCurveTo(0, 0, r, 0)
  }
  fill(c, '#ffffff')
  c.restore()
}
export function glow(c: Ctx, color: string, blur: number) {
  c.shadowBlur = blur * c.getTransform().a
  c.shadowColor = color
}
export const unglow = (c: Ctx) => {
  c.shadowBlur = 0
  c.shadowColor = 'transparent'
}
export function sun(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.beginPath()
  c.arc(0, 0, 1, 0, TAU)
  c.clip()
  c.fillStyle = lin(c, 0, -1, 0, 1, '#fff598', '#ffb926', '#ff6043', '#ff1768', '#ea169b')
  c.fillRect(-1, -1, 2, 0.61)
  for (let i = 0; i < 12; i++) c.fillRect(-1, -0.38 + i * 0.13, 2, 0.117 - 0.007 * i)
  c.restore()
}
export function palm(c: Ctx, x: number, y: number, s: number, lean: number, seed: number, color = '#0c0626') {
  const rand = rng(seed)
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.beginPath()
  c.moveTo(-8, 0)
  c.quadraticCurveTo(-2, -127, lean - 3, -233)
  c.lineTo(lean + 3, -233)
  c.quadraticCurveTo(6, -125, 8, 0)
  fill(c, color)
  c.translate(lean, -232)
  for (let i = 0; i < 14; i++) {
    c.save()
    const side = i % 2 === 1 ? -1 : 1
    const len = 65 + rand() * 35
    c.scale(side, 1)
    c.rotate(-1.13 + Math.floor(i / 2) * 0.35 + rand() * 0.3)
    const arch = 15 + rand() * 23
    const h = (t: number) => arch * (t * t * 2.8 - t * 2)
    c.beginPath()
    c.moveTo(0, 0)
    for (let j = 1; j <= 26; j++) {
      const t = j / 26
      c.lineTo(t * len, h(t) - Math.sin(PI * t) * (5 + rand() * 4))
    }
    for (let j = 26; j >= 0; j--) {
      const t = j / 26
      c.lineTo(t * len, h(t) + Math.sin(PI * t) * (12 + rand() * 10))
      c.lineTo(t * len - 5, h(t) + Math.sin(PI * t) * (rand() * 10 - 2))
    }
    fill(c, color)
    c.restore()
  }
  c.restore()
}
