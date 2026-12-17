import { Vec } from './vec';
import { Prim } from './physics';

export interface Theme {
  bg0: string;
  bg1: string;
  accent: string;
  accent2: string;
  wall: string;
  wallGlow: string;
  ball: string;
  ballHi: string;
  bumper: string;
  flipper: string;
  text: string;
  grid: string;
}

export interface PhysicsConfig {
  gravity: number;
  drag: number;
  maxSpeed: number;
  ballRadius: number;
  restitution: number;
  friction: number;
  restThreshold: number;
  flipperSpeed: number;
  launchPower: number;
  plungerTime: number;
}

export interface WallDef {
  points: [number, number][];
  thickness?: number;
  restitution?: number;
  friction?: number;
  kick?: number;
  tag?: string;
  /** one-way gate: [dx,dy] direction the ball may pass through */
  oneWay?: [number, number];
}

export interface BumperDef {
  x: number;
  y: number;
  r: number;
  kick?: number;
  score?: number;
  color?: string;
  tag?: string;
}

export interface PostDef {
  x: number;
  y: number;
  r: number;
  score?: number;
}

export interface SlingDef {
  points: [[number, number], [number, number]];
  kick?: number;
  score?: number;
  color?: string;
}

export interface FlipperDef {
  pivot: [number, number];
  length: number;
  radius?: number;
  restAngle: number;
  flipAngle: number;
  side: 'left' | 'right';
  speed?: number;
}

export interface LaneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
  id: string;
  label?: string;
}

export interface TargetDef {
  x: number;
  y: number;
  r: number;
  score: number;
  id: string;
  color?: string;
}

export interface PlungerDef {
  x: number;
  y: number;
  laneTop: number;
  power: number;
}

export interface TableConfig {
  id: string;
  name: string;
  width: number;
  height: number;
  drainY: number;
  theme: Theme;
  physics: PhysicsConfig;
  walls: WallDef[];
  bumpers: BumperDef[];
  posts?: PostDef[];
  slings?: SlingDef[];
  flippers: FlipperDef[];
  lanes?: LaneDef[];
  targets?: TargetDef[];
  plunger: PlungerDef;
  balls: number;
  ballSaveTime?: number;
  /** decorative elements the renderer draws (no collision) */
  decor?: DecorDef[];
}

export interface DecorDef {
  type: 'text' | 'circle' | 'line' | 'ring';
  x: number;
  y: number;
  r?: number;
  x2?: number;
  y2?: number;
  text?: string;
  color?: string;
  size?: number;
  alpha?: number;
}

export interface BuiltTable {
  config: TableConfig;
  prims: Prim[];
  /** indices into prims for quick lookup */
  bumperIds: Set<string>;
  slingIds: Set<string>;
  targetIds: Set<string>;
}

const DEFAULT_PHYSICS: PhysicsConfig = {
  gravity: 2400,
  drag: 0.08,
  maxSpeed: 2600,
  ballRadius: 14,
  restitution: 0.55,
  friction: 0.25,
  restThreshold: 60,
  flipperSpeed: 22,
  launchPower: 2500,
  plungerTime: 1.2,
};

export function normalizeConfig(raw: any): TableConfig {
  const cfg: TableConfig = {
    id: raw.id ?? 'table',
    name: raw.name ?? 'Table',
    width: raw.width ?? 1000,
    height: raw.height ?? 1600,
    drainY: raw.drainY ?? raw.height ?? 1600,
    theme: raw.theme ?? {},
    physics: { ...DEFAULT_PHYSICS, ...(raw.physics ?? {}) },
    walls: raw.walls ?? [],
    bumpers: raw.bumpers ?? [],
    posts: raw.posts ?? [],
    slings: raw.slings ?? [],
    flippers: raw.flippers ?? [],
    lanes: raw.lanes ?? [],
    targets: raw.targets ?? [],
    plunger: raw.plunger ?? { x: 920, y: 1400, laneTop: 300, power: 2500 },
    balls: raw.balls ?? 3,
    ballSaveTime: raw.ballSaveTime ?? 6,
    decor: raw.decor ?? [],
  };
  return cfg;
}

/** Build collision primitives from a table config. */
export function buildTable(config: TableConfig): BuiltTable {
  const prims: Prim[] = [];
  const ph = config.physics;

  // walls -> segments
  for (const w of config.walls) {
    const thickness = w.thickness ?? 5;
    const rest = w.restitution ?? ph.restitution;
    const fric = w.friction ?? ph.friction;
    const pts = w.points;
    for (let i = 0; i < pts.length - 1; i++) {
      prims.push({
        kind: 'seg',
        a: { x: pts[i][0], y: pts[i][1] },
        b: { x: pts[i + 1][0], y: pts[i + 1][1] },
        r: thickness,
        rest,
        fric,
        kick: w.kick,
        tag: w.tag ?? 'wall',
        oneWay: w.oneWay ? { dx: w.oneWay[0], dy: w.oneWay[1] } : undefined,
      });
    }
  }

  // bumpers -> circles with kick
  for (let i = 0; i < config.bumpers.length; i++) {
    const b = config.bumpers[i];
    prims.push({
      kind: 'circ',
      a: { x: b.x, y: b.y },
      r: b.r,
      rest: 0.7,
      fric: 0.1,
      kick: b.kick ?? 900,
      score: b.score ?? 100,
      tag: 'bumper',
      id: `bumper${i}`,
      ref: b,
    });
  }

  // posts -> plain circles
  for (let i = 0; i < (config.posts ?? []).length; i++) {
    const p = config.posts![i];
    prims.push({
      kind: 'circ',
      a: { x: p.x, y: p.y },
      r: p.r,
      rest: 0.6,
      fric: 0.2,
      score: p.score ?? 25,
      tag: 'post',
      id: `post${i}`,
      ref: p,
    });
  }

  // slings -> kick segments
  for (let i = 0; i < (config.slings ?? []).length; i++) {
    const s = config.slings![i];
    prims.push({
      kind: 'seg',
      a: { x: s.points[0][0], y: s.points[0][1] },
      b: { x: s.points[1][0], y: s.points[1][1] },
      r: 6,
      rest: 0.5,
      fric: 0.2,
      kick: s.kick ?? 850,
      score: s.score ?? 50,
      tag: 'sling',
      id: `sling${i}`,
      ref: s,
    });
  }

  // targets -> small circles with score
  for (let i = 0; i < (config.targets ?? []).length; i++) {
    const t = config.targets![i];
    prims.push({
      kind: 'circ',
      a: { x: t.x, y: t.y },
      r: t.r,
      rest: 0.5,
      fric: 0.2,
      score: t.score,
      tag: 'target',
      id: t.id,
      ref: t,
    });
  }

  const bumperIds = new Set(prims.filter((p) => p.tag === 'bumper').map((p) => p.id!));
  const slingIds = new Set(prims.filter((p) => p.tag === 'sling').map((p) => p.id!));
  const targetIds = new Set(prims.filter((p) => p.tag === 'target').map((p) => p.id!));

  return { config, prims, bumperIds, slingIds, targetIds };
}

/** Generate points along a circular arc (for the top arch etc). */
export function arcPoints(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  segments: number
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startAngle + (endAngle - startAngle) * t;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}