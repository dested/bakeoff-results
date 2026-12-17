export type Point = [number, number]
export type Hue = 'cyan' | 'pink' | 'gold'
export type Kind = 'sling' | 'outer' | 'post' | 'return' | 'rubber' | 'island' | 'bank'
export type Rail = { kind: Kind; path: string; pair?: boolean }
export type Scored = { points: number }
export type Locator = { x: number; y: number; label: string } & Scored
export interface Table {
  name: string
  id: string
  balls: number
  multiballAt: number
  rules: {
    saveSeconds: number
    jackpot: number
    skillShot: number
    bankBonus: number
    sling: number
    extraBalls: number
  }
  physics: {
    gravity: number
    drag: number
    launch: number
    rubber: number
    flipperTime: number
    bumperPower: number
  }
  flippers: { x: number; y: number; length: number; rest: number; raised: number }
  rails: Rail[]
  gate: [number, number, number, number]
  bumpers: ({ x: number; y: number; radius: number; color: Hue } & Scored)[]
  targets: ({ a: Point; b: Point; color: Hue } & Scored)[]
  lanes: Locator[]
  scoops: (Locator & { vx: number; vy: number })[]
  ramps: ({ path: string; label: string } & Scored)[]
  posts: Point[]
  switches: Locator[]
}
export const W = 720,
  H = 1140,
  MID = 335.5,
  R = 13.5,
  SHOOTER = 663.5,
  START = 951
export const sizes: Record<Kind, number> = {
  outer: 6,
  return: 6,
  sling: 9,
  post: 7,
  rubber: 7,
  island: 6,
  bank: 5,
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

// Small absolute path dialect. Both graphics and collision geometry use these samples.
export function sample(path: string, mirror = false): Point[] {
  const tokens = path.trim().split(/[ ,]+/)
  let i = 0
  const number = () => {
    const n = Number(tokens[i++])
    if (!Number.isFinite(n) || Math.abs(n) > 2500) throw Error('Invalid path coordinate')
    return n
  }
  const pts: Point[] = []
  while (i < tokens.length) {
    const m = tokens[i++]
    if (m === 'M' || m === 'L') pts.push([number(), number()])
    else if (m === 'Z') pts.push([...pts[0]])
    else if (m === 'Q' || m === 'C') {
      const [x, y] = pts[pts.length - 1],
        a = number(),
        b = number(),
        c = number(),
        d = number()
      const e = m === 'C' ? number() : 0,
        f = m === 'C' ? number() : 0
      for (let j = 1; j <= 32; j++) {
        const t = j / 32,
          u = 1 - t
        const at = (v: number, g: number, h: number, k: number) =>
          m === 'Q'
            ? u * u * v + 2 * u * t * g + t * t * h
            : u * u * u * v + 3 * u * u * t * g + 3 * u * t * t * h + t * t * t * k
        pts.push([at(x, a, c, e), at(y, b, d, f)])
      }
    } else throw Error('Use absolute M, L, Q, C and Z path commands')
  }
  if (pts.length < 2) throw Error('Empty path')
  if (mirror) for (const p of pts) p[0] = 2 * MID - p[0]
  return pts
}

export function geometry(t: Table) {
  return t.rails.flatMap((r) =>
    (r.pair ? [false, true] : [false]).map((mirror) => ({
      kind: r.kind,
      mirror,
      pts: sample(r.path, mirror),
      radius: sizes[r.kind],
    })),
  )
}
export class Track {
  pts: Point[]
  d = [0]
  length = 0
  constructor(public ramp: Table['ramps'][0]) {
    this.pts = sample(ramp.path)
    for (let i = 1; i < this.pts.length; i++) {
      const [x, y] = this.pts[i],
        p = this.pts[i - 1]
      this.d.push((this.length += Math.hypot(x - p[0], y - p[1])))
    }
  }
  at(s: number): Point {
    let i = 1
    while (this.d[i] < s && i < this.d.length - 1) i++
    const t = clamp((s - this.d[i - 1]) / (this.d[i] - this.d[i - 1] || 1), 0, 1)
    const [x, y] = this.pts[i - 1],
      [a, b] = this.pts[i]
    return [x + (a - x) * t, y + (b - y) * t]
  }
}
