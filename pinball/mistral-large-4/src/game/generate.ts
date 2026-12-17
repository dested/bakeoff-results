import type { TableDef, Theme, Pt } from './types'
import { RNG } from './rng'

const PI = Math.PI

const THEMES: Theme[] = [
  { bg0: '#04050e', bg1: '#0a1030', frame: '#1a2350', wall: '#6ef3ff', accent: '#ff2ea6', accent2: '#ffe14d', ball: '#ffffff', flipper: '#cdd6ff', text: '#aef4ff' },
  { bg0: '#120503', bg1: '#2b0d05', frame: '#4a1c0c', wall: '#ffb35c', accent: '#ff4d2e', accent2: '#ffe14d', ball: '#fff4e0', flipper: '#ffd9a8', text: '#ffd9a8' },
  { bg0: '#08040f', bg1: '#170a33', frame: '#2c1a5e', wall: '#b78bff', accent: '#8b2eff', accent2: '#4dffd2', ball: '#f2eaff', flipper: '#d9ccff', text: '#cdb4ff' },
  { bg0: '#031007', bg1: '#0a2b16', frame: '#14522c', wall: '#6bff9e', accent: '#d2ff4d', accent2: '#4dd2ff', ball: '#f4fff8', flipper: '#d6ffe4', text: '#b8ffd0' },
  { bg0: '#0d0310', bg1: '#2b0a24', frame: '#571247', wall: '#ff8ad8', accent: '#ff2e88', accent2: '#8affff', ball: '#fff', flipper: '#ffd6ef', text: '#ffc4e8' },
  { bg0: '#050a12', bg1: '#0a1a2b', frame: '#14324a', wall: '#7cc7ff', accent: '#2e6bff', accent2: '#ffd24d', ball: '#fff', flipper: '#d6e4ff', text: '#c4e0ff' },
]

const NAME_A = ['NEON', 'SOLAR', 'VOID', 'COMET', 'PULSAR', 'QUASAR', 'NOVA', 'ZENITH', 'ECLIPSE', 'HYPER', 'LUNAR', 'COSMIC']
const NAME_B = ['RUNNER', 'CIRCUIT', 'DRIFT', 'STORM', 'RUSH', 'PARK', 'ALLEY', 'EXPRESS', 'LANES', 'REACTOR', 'VORTEX', 'CASCADE']

function baseFrame(): Pick<TableDef, 'w' | 'h' | 'walls' | 'arcs'> {
  return {
    w: 420,
    h: 800,
    walls: [
      { points: [[10, 60], [10, 788]], r: 3 },
      { points: [[60, 10], [360, 10]], r: 3 },
      { points: [[410, 60], [410, 788]], r: 3 },
      { points: [[10, 788], [40, 788]], r: 3 },
      { points: [[380, 788], [410, 788]], r: 3 },
      { points: [[357, 150], [357, 772]], r: 3 },
      { points: [[10, 636], [54, 674]], r: 3 },
      { points: [[357, 636], [320, 672]], r: 3 },
    ],
    arcs: [
      { c: [60, 60], r: 50, a0: PI, a1: (3 * PI) / 2, side: 'inner' },
      { c: [360, 60], r: 50, a0: (3 * PI) / 2, a1: 2 * PI, side: 'inner' },
    ],
  }
}

function clearOf(x: number, y: number, r: number, others: { x: number; y: number; r: number }[], minDist: number): boolean {
  for (const o of others) {
    const d = Math.hypot(x - o.x, y - o.y)
    if (d < r + o.r + minDist) return false
  }
  return true
}

export function generateTable(seed: number): TableDef {
  const rng = new RNG(seed)
  const frame = baseFrame()
  const walls = frame.walls.map((w) => ({ points: w.points.map((p) => [...p] as Pt), r: w.r }))
  const arcs = frame.arcs!.map((a) => ({ ...a, c: [...a.c] as Pt }))
  const circles: TableDef['circles'] = []
  const sensors: TableDef['sensors'] = []
  const targets: TableDef['targets'] = []
  const slings: TableDef['slings'] = [
    { points: [[62, 606], [162, 562], [162, 644]], kick: 600 + rng.range(0, 120), score: 10 },
    { points: [[358, 606], [258, 562], [258, 644]], kick: 600 + rng.range(0, 120), score: 10 },
  ]
  const placed: { x: number; y: number; r: number }[] = []
  const keepClear = [
    { x: 160, y: 712, r: 70 }, // left flipper
    { x: 260, y: 712, r: 70 }, // right flipper
    { x: 383, y: 700, r: 60 }, // plunger lane
    { x: 383, y: 100, r: 60 },
    { x: 210, y: 22, r: 40 }, // top
  ]

  // bumpers: 2-4 in the upper half
  const nBumpers = rng.int(2, 4)
  for (let i = 0; i < nBumpers; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.range(60, 350)
      const y = rng.range(140, 300)
      const r = rng.range(20, 26)
      if (!clearOf(x, y, r, [...placed, ...keepClear], 26)) continue
      circles.push({ c: [x, y], r, kind: 'bumper', kick: rng.range(680, 820), score: 100 })
      placed.push({ x, y, r })
      break
    }
  }

  // posts: 1-4
  const nPosts = rng.int(1, 4)
  for (let i = 0; i < nPosts; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.range(50, 360)
      const y = rng.range(320, 620)
      const r = rng.range(4, 7)
      if (!clearOf(x, y, r, [...placed, ...keepClear], 30)) continue
      circles.push({ c: [x, y], r, kind: 'post', e: 0.6 })
      placed.push({ x, y, r })
      break
    }
  }

  // island arcs (outer): 0-2
  const nIslands = rng.int(0, 2)
  for (let i = 0; i < nIslands; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.range(90, 320)
      const y = rng.range(340, 520)
      const r = rng.range(28, 48)
      if (!clearOf(x, y, r, [...placed, ...keepClear], 30)) continue
      arcs.push({ c: [x, y], r, a0: 0, a1: 2 * PI, side: 'outer', e: 0.5 })
      placed.push({ x, y, r })
      break
    }
  }

  // drop targets row: 2-4
  const nTargets = rng.int(2, 4)
  const ty = rng.range(330, 440)
  const tx0 = rng.range(140, 210 - nTargets * 20)
  for (let i = 0; i < nTargets; i++) {
    const cx = tx0 + i * (nTargets > 1 ? 40 : 0) + 20
    targets.push({
      a: [cx - 14, ty],
      b: [cx + 14, ty],
      score: 500,
      hp: rng.range(280, 340),
      respawn: rng.range(6, 10),
    })
  }

  // sensors across the top: 3-5
  const nSensors = rng.int(3, 5)
  const sy = rng.range(80, 115)
  for (let i = 0; i < nSensors; i++) {
    const x0 = 50 + (i * 310) / nSensors + rng.range(-8, 8)
    sensors.push({
      id: 'gen' + i,
      a: [x0, sy],
      b: [x0 + 310 / nSensors - 12, sy],
      score: 250,
      repeat: true,
    })
  }

  // optional funnel walls
  if (rng.chance(0.7)) {
    walls.push({ points: [[10, rng.range(300, 420)], [rng.range(70, 110), rng.range(370, 470)]], r: 3 })
  }
  if (rng.chance(0.7)) {
    walls.push({ points: [[352, rng.range(280, 420)], [rng.range(300, 340), rng.range(360, 470)]], r: 3 })
  }

  const flRest = rng.range(0.44, 0.6)
  const flAct = rng.range(-0.65, -0.45)
  const flLen = rng.range(52, 58)
  const px = rng.range(156, 164)
  const flippers: TableDef['flippers'] = [
    { pivot: [px, 712], length: flLen, r: 8, rest: flRest, active: flAct, speed: rng.range(13, 17), side: 'left' },
    { pivot: [420 - px, 712], length: flLen, r: 8, rest: PI - flRest, active: PI - flAct, speed: rng.range(13, 17), side: 'right' },
  ]

  return {
    id: 'gen-' + seed.toString(36),
    name: rng.pick(NAME_A) + ' ' + rng.pick(NAME_B),
    w: 420,
    h: 800,
    gravity: rng.range(1850, 2150),
    ballRadius: 9,
    drainY: 762,
    balls: 3,
    walls,
    arcs,
    circles,
    flippers,
    slings,
    targets,
    sensors,
    gates: [],
    plunger: { x: 383, y: 758, max: 17, minLaunch: 1000, maxLaunch: rng.range(2250, 2450) },
    theme: rng.pick(THEMES),
  }
}
