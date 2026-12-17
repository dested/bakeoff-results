import type { TableDef, Pt } from './types'

export const TAU = Math.PI * 2

export function normAngle(a: number): number {
  a = a % TAU
  if (a < 0) a += TAU
  return a
}

export interface Seg {
  kind: 'wall' | 'gate' | 'sensor' | 'target' | 'sling'
  ax: number
  ay: number
  bx: number
  by: number
  r: number
  e: number
  mu: number
  allowX?: number
  allowY?: number
  kick?: number
  score?: number
  hp?: number
  color?: string
  idx: number
  minX: number
  minY: number
  maxX: number
  maxY: number
  // render helpers
  poly?: Pt[]
}

export interface Circ {
  kind: 'post' | 'bumper'
  cx: number
  cy: number
  r: number
  e: number
  kick: number
  score: number
  color?: string
  idx: number
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface ArcC {
  cx: number
  cy: number
  r: number
  a0: number
  span: number
  inner: boolean
  e: number
  color?: string
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface FlipperC {
  px: number
  py: number
  len: number
  r: number
  rest: number
  active: number
  speed: number
  side: 'left' | 'right'
}

export interface PlungerC {
  x: number
  y: number
  max: number
  minLaunch: number
  maxLaunch: number
}

export interface CompiledTable {
  def: TableDef
  w: number
  h: number
  gravity: number
  ballR: number
  drainY: number
  defaultBalls: number
  segs: Seg[]
  circles: Circ[]
  arcs: ArcC[]
  flippers: FlipperC[]
  plunger: PlungerC
  wallPolys: { points: Pt[]; r: number; color?: string }[]
  slingPolys: { points: Pt[]; kick: number; score: number; color?: string; idx: number }[]
  targetPolys: { ax: number; ay: number; bx: number; by: number; r: number; color?: string; idx: number }[]
  sensorPolys: { id: string; ax: number; ay: number; bx: number; by: number; score: number; color?: string; repeat: boolean; idx: number }[]
  arcDefs: ArcC[]
}

function segAABB(ax: number, ay: number, bx: number, by: number, r: number) {
  return {
    minX: Math.min(ax, bx) - r,
    minY: Math.min(ay, by) - r,
    maxX: Math.max(ax, bx) + r,
    maxY: Math.max(ay, by) + r,
  }
}

export function compileTable(def: TableDef): CompiledTable {
  const w = def.w
  const h = def.h
  const gravity = def.gravity ?? 2000
  const ballR = def.ballRadius ?? 9
  const drainY = def.drainY ?? h - 38
  const defaultBalls = def.balls ?? 3

  const segs: Seg[] = []
  const wallPolys: CompiledTable['wallPolys'] = []
  let targetIdx = 0
  let sensorIdx = 0

  for (const wall of def.walls) {
    const r = wall.r ?? 3
    const e = wall.e ?? 0.32
    wallPolys.push({ points: wall.points, r, color: wall.color })
    for (let i = 0; i < wall.points.length - 1; i++) {
      const [ax, ay] = wall.points[i]
      const [bx, by] = wall.points[i + 1]
      segs.push({
        kind: 'wall', ax, ay, bx, by, r, e, mu: 0.12, idx: -1,
        ...segAABB(ax, ay, bx, by, r),
      })
    }
  }

  const slingPolys: CompiledTable['slingPolys'] = []
  for (const sling of def.slings ?? []) {
    const kick = sling.kick ?? 620
    const score = sling.score ?? 10
    const idx = slingPolys.length
    slingPolys.push({ points: sling.points, kick, score, color: sling.color, idx })
    for (let i = 0; i < sling.points.length; i++) {
      const [ax, ay] = sling.points[i]
      const [bx, by] = sling.points[(i + 1) % sling.points.length]
      const isFront = i === 0
      segs.push({
        kind: isFront ? 'sling' : 'wall', ax, ay, bx, by, r: 3, e: isFront ? 0.35 : 0.3, mu: 0.1,
        kick: isFront ? kick : undefined, score: isFront ? score : undefined, color: sling.color,
        idx: isFront ? idx : -1,
        ...segAABB(ax, ay, bx, by, 3),
      })
    }
  }

  const targetPolys: CompiledTable['targetPolys'] = []
  for (const t of def.targets ?? []) {
    const r = t.r ?? 4
    const idx = targetIdx++
    targetPolys.push({ ax: t.a[0], ay: t.a[1], bx: t.b[0], by: t.b[1], r, color: t.color, idx })
    segs.push({
      kind: 'target', ax: t.a[0], ay: t.a[1], bx: t.b[0], by: t.b[1], r,
      e: 0.25, mu: 0.1, score: t.score ?? 500, hp: t.hp ?? 300, idx,
      ...segAABB(t.a[0], t.a[1], t.b[0], t.b[1], r),
    })
  }

  const sensorPolys: CompiledTable['sensorPolys'] = []
  for (const s of def.sensors ?? []) {
    const idx = sensorIdx++
    sensorPolys.push({
      id: s.id, ax: s.a[0], ay: s.a[1], bx: s.b[0], by: s.b[1],
      score: s.score ?? 250, color: s.color, repeat: s.repeat ?? true, idx,
    })
    segs.push({
      kind: 'sensor', ax: s.a[0], ay: s.a[1], bx: s.b[0], by: s.b[1], r: 2, e: 0, mu: 0,
      score: s.score ?? 250, idx,
      ...segAABB(s.a[0], s.a[1], s.b[0], s.b[1], 2),
    })
  }

  for (const g of def.gates ?? []) {
    const len = Math.hypot(g.allow[0], g.allow[1]) || 1
    segs.push({
      kind: 'gate', ax: g.a[0], ay: g.a[1], bx: g.b[0], by: g.b[1], r: 3, e: 0.1, mu: 0.2,
      allowX: g.allow[0] / len, allowY: g.allow[1] / len, idx: -1,
      ...segAABB(g.a[0], g.a[1], g.b[0], g.b[1], 3),
    })
  }

  const circles: Circ[] = []
  for (const c of def.circles ?? []) {
    const circ: Circ = {
      kind: c.kind, cx: c.c[0], cy: c.c[1], r: c.r,
      e: c.e ?? (c.kind === 'bumper' ? 1 : 0.55),
      kick: c.kick ?? 700, score: c.score ?? 100, color: c.color, idx: circles.length,
      minX: c.c[0] - c.r, minY: c.c[1] - c.r, maxX: c.c[0] + c.r, maxY: c.c[1] + c.r,
    }
    circles.push(circ)
  }

  const arcs: ArcC[] = []
  for (const a of def.arcs ?? []) {
    let a0 = normAngle(a.a0)
    let span = normAngle(a.a1) - a0
    if (span <= 0) span += TAU
    const pad = 0.02
    const minX = a.c[0] - a.r - 2, minY = a.c[1] - a.r - 2
    const maxX = a.c[0] + a.r + 2, maxY = a.c[1] + a.r + 2
    arcs.push({
      cx: a.c[0], cy: a.c[1], r: a.r, a0, span: span + pad, inner: a.side === 'inner',
      e: a.e ?? 0.35, color: a.color,
      minX, minY, maxX, maxY,
    })
  }

  const flippers: FlipperC[] = def.flippers.map((f) => ({
    px: f.pivot[0], py: f.pivot[1], len: f.length, r: f.r ?? 8,
    rest: f.rest, active: f.active, speed: f.speed ?? 14, side: f.side,
  }))

  const plunger: PlungerC = {
    x: def.plunger.x, y: def.plunger.y,
    max: def.plunger.max ?? 18,
    minLaunch: def.plunger.minLaunch ?? 1000,
    maxLaunch: def.plunger.maxLaunch ?? 2350,
  }

  return {
    def, w, h, gravity, ballR, drainY, defaultBalls,
    segs, circles, arcs, flippers, plunger,
    wallPolys, slingPolys, targetPolys, sensorPolys, arcDefs: arcs,
  }
}
