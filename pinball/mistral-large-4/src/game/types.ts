export type Pt = [number, number]

export interface WallDef {
  points: Pt[]
  r?: number
  e?: number
  color?: string
}

export interface ArcDef {
  c: Pt
  r: number
  a0: number
  a1: number
  side: 'inner' | 'outer'
  e?: number
  color?: string
}

export interface CircleDef {
  c: Pt
  r: number
  kind: 'post' | 'bumper'
  e?: number
  score?: number
  kick?: number
  color?: string
}

export interface FlipperDef {
  pivot: Pt
  length: number
  r?: number
  rest: number
  active: number
  speed?: number
  side: 'left' | 'right'
}

export interface SlingDef {
  points: Pt[]
  kick?: number
  score?: number
  color?: string
}

export interface TargetDef {
  a: Pt
  b: Pt
  r?: number
  hp?: number
  score?: number
  respawn?: number
  color?: string
}

export interface SensorDef {
  id: string
  a: Pt
  b: Pt
  score?: number
  color?: string
  repeat?: boolean
}

export interface GateDef {
  a: Pt
  b: Pt
  allow: Pt
}

export interface PlungerDef {
  x: number
  y: number
  max?: number
  minLaunch?: number
  maxLaunch?: number
}

export interface Theme {
  bg0: string
  bg1: string
  frame: string
  wall: string
  accent: string
  accent2: string
  ball: string
  flipper: string
  text: string
}

export interface TableDef {
  id: string
  name: string
  w: number
  h: number
  gravity?: number
  ballRadius?: number
  drainY?: number
  balls?: number
  walls: WallDef[]
  arcs?: ArcDef[]
  circles?: CircleDef[]
  flippers: FlipperDef[]
  slings?: SlingDef[]
  targets?: TargetDef[]
  sensors?: SensorDef[]
  gates?: GateDef[]
  plunger: PlungerDef
  theme: Theme
}
