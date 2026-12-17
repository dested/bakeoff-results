import { World, makeCircle, makePoly } from './physics';
import type { StaticCircle, StaticPoly, Flipper } from './physics';
import type { TableDef, WallDef, BumperDef, SlingDef, TargetDef, LaneDef, RampDef, SpinnerDef } from './table';
import { DEG, clamp, closestOnSegment, dist } from './math';
import type { Vec } from './math';

export interface BuiltBumper {
  def: BumperDef;
  collider: StaticCircle;
  flash: number;
}

export interface BuiltSling {
  def: SlingDef;
  collider: StaticPoly;
  flash: number;
}

export interface BuiltTarget {
  def: TargetDef;
  collider: StaticPoly | StaticCircle;
  down: boolean;
  flash: number;
  bank?: string;
}

export interface BuiltLane {
  def: LaneDef;
  inside: boolean;
  lit: boolean;
}

export interface BuiltSpinner {
  def: SpinnerDef;
  inside: boolean;
  spin: number;
  vel: number;
}

export interface BuiltRamp {
  def: RampDef;
  rails: StaticPoly[];
  kicker: { x: number; y: number; r: number; angle: number; power: number };
  zone: { min: Vec; max: Vec };
  used: boolean;
  cooldown: number;
}

export interface BuiltTable {
  def: TableDef;
  world: World;
  bumpers: BuiltBumper[];
  slings: BuiltSling[];
  targets: BuiltTarget[];
  lanes: BuiltLane[];
  spinners: BuiltSpinner[];
  ramps: BuiltRamp[];
  drain: { x: number; y: number; w: number; h: number };
  plunger: { x: number; y: number; len: number; power: number; min: number; max: number };
  ballR: number;
}

function offsetPolyline(pts: Vec[], half: number): Vec[] {
  const n = pts.length;
  const dirs: Vec[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const l = Math.hypot(dx, dy) || 1;
    dirs.push({ x: dx / l, y: dy / l });
  }
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const d0 = dirs[Math.max(0, i - 1)];
    const d1 = dirs[Math.min(dirs.length - 1, i)];
    let nx = -(d0.y + d1.y);
    let ny = d0.x + d1.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const cosHalf = Math.max(0.4, nx * -d0.y + ny * d0.x);
    const s = half / cosHalf;
    out.push({ x: pts[i].x + nx * s, y: pts[i].y + ny * s });
  }
  return out;
}

/** Build a playable world from a table definition. */
export function buildTable(def: TableDef): BuiltTable {
  const world = new World({ gravity: def.gravity ?? 980 });

  // Walls -----------------------------------------------------------------
  def.walls.forEach((w: WallDef, i: number) => {
    const pts = w.pts.map((p) => ({ x: p[0], y: p[1] }));
    const oneWay = w.oneWay ? { x: w.oneWay[0], y: w.oneWay[1] } : undefined;
    world.addCollider(
      makePoly(`wall:${i}`, pts, {
        e: w.e ?? 0.26,
        mu: w.mu ?? 0.05,
        oneWay,
        closed: w.closed,
        tag: w.style ?? 'rail',
      }),
    );
  });

  // Shooter lane gate: one-way, lets the ball leave upwards only.
  world.addCollider(
    makePoly('gate:shooter', [
      { x: 795, y: 440 },
      { x: 862, y: 398 },
    ], { e: 0.18, mu: 0.08, oneWay: { x: -0.526, y: -0.851 }, tag: 'gate' }),
  );

  // Posts ------------------------------------------------------------------
  def.posts.forEach((p, i) => {
    world.addCollider(makeCircle(`post:${i}`, p.x, p.y, p.r ?? 11, { e: 0.62, mu: 0.04, tag: 'post' }));
  });

  // Bumpers ----------------------------------------------------------------
  const bumpers: BuiltBumper[] = def.bumpers.map((b, i) => {
    const collider = world.addCollider(
      makeCircle(`bumper:${i}`, b.x, b.y, b.r, { e: 0.42, mu: 0.04, tag: 'bumper' }),
    ) as StaticCircle;
    return { def: b, collider, flash: 0 };
  });

  // Slingshots -------------------------------------------------------------
  const slings: BuiltSling[] = def.slings.map((s, i) => {
    const collider = world.addCollider(
      makePoly(`sling:${i}`, [], { e: 0.3, mu: 0.1, tag: 'sling', closed: true }),
    ) as StaticPoly;
    // The sling geometry is already in the walls list for most tables; here we
    // only need a scoring trigger, so use a thin poly at the sling centre.
    collider.pts = [
      { x: s.x, y: s.y },
      { x: s.x + Math.cos(s.angle + Math.PI / 2) * (s.len / 2), y: s.y + Math.sin(s.angle + Math.PI / 2) * (s.len / 2) },
      { x: s.x - Math.cos(s.angle) * (s.thick ?? 26), y: s.y - Math.sin(s.angle) * (s.thick ?? 26) },
      { x: s.x - Math.cos(s.angle + Math.PI / 2) * (s.len / 2), y: s.y - Math.sin(s.angle + Math.PI / 2) * (s.len / 2) },
    ];
    collider.min = { x: s.x - s.len, y: s.y - s.len };
    collider.max = { x: s.x + s.len, y: s.y + s.len };
    return { def: s, collider, flash: 0 };
  });

  // Targets ----------------------------------------------------------------
  const targets: BuiltTarget[] = [];
  def.targets.forEach((t, i) => {
    const id = `target:${i}`;
    let collider: StaticPoly | StaticCircle;
    if (t.w === t.h && t.w <= 30) {
      collider = world.addCollider(makeCircle(id, t.x, t.y, t.w / 2, { e: 0.6, mu: 0.04, tag: 'target' }));
    } else {
      const a = (t.angle ?? 0) * DEG;
      const hw = t.w / 2;
      const hh = t.h / 2;
      const corners: Vec[] = [
        { x: -hw, y: -hh },
        { x: hw, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ].map((c) => ({
        x: t.x + c.x * Math.cos(a) - c.y * Math.sin(a),
        y: t.y + c.x * Math.sin(a) + c.y * Math.sin(a),
      }));
      collider = world.addCollider(makePoly(id, corners, { e: 0.3, mu: 0.08, tag: 'target', closed: true }));
    }
    targets.push({ def: t, collider, down: false, flash: 0, bank: t.bank });
  });

  // Ramps ------------------------------------------------------------------
  const ramps: BuiltRamp[] = def.ramps.map((r, i) => {
    const centre = r.pts.map((p) => ({ x: p[0], y: p[1] }));
    const w = r.width ?? 56;
    const left = offsetPolyline(centre, w / 2);
    const right = offsetPolyline(centre, -w / 2);
    const rails: StaticPoly[] = [];
    const mk = (pts: Vec[]) => {
      // Emit each segment as its own 2 point collider for a smooth channel.
      for (let k = 0; k < pts.length - 1; k++) {
        const c = world.addCollider(
          makePoly(`ramp:${i}:rail:${rails.length}`, [pts[k], pts[k + 1]], { e: 0.18, mu: 0.04, tag: 'rail' }),
        ) as StaticPoly;
        rails.push(c);
      }
    };
    mk(left);
    mk(right);
    const exit = r.exit ?? { x: centre[centre.length - 1].x, y: centre[centre.length - 1].y, angle: -Math.PI / 2, power: 800 };
    let minx = Infinity;
    let miny = Infinity;
    let maxx = -Infinity;
    let maxy = -Infinity;
    for (const p of centre) {
      minx = Math.min(minx, p.x - w);
      miny = Math.min(miny, p.y - w);
      maxx = Math.max(maxx, p.x + w);
      maxy = Math.max(maxy, p.y + w);
    }
    if (r.slope) {
      world.gravityZones.push({ min: { x: minx, y: miny }, max: { x: maxx, y: maxy }, g: { x: r.slope[0], y: r.slope[1] } });
    }
    return {
      def: r,
      rails,
      kicker: { x: exit.x, y: exit.y, r: 24, angle: exit.angle, power: exit.power ?? 800 },
      zone: { min: { x: minx, y: miny }, max: { x: maxx, y: maxy } },
      used: false,
      cooldown: 0,
    };
  });

  // Flippers ---------------------------------------------------------------
  const f = def.flippers;
  const leftFlip = world.addFlipper(makeFlipper('left', f.left));
  const rightFlip = world.addFlipper(makeFlipper('right', f.right));

  const drain = { ...def.drain };
  const plunger = {
    x: def.plunger?.x ?? 830,
    y: def.plunger?.y ?? 1030,
    len: def.plunger?.len ?? 78,
    power: def.plunger?.power ?? 1500,
    min: def.plunger?.min ?? 420,
    max: def.plunger?.max ?? 1500,
  };

  return {
    def,
    world,
    bumpers,
    slings,
    targets,
    lanes: def.lanes.map((l) => ({ def: l, inside: false, lit: false })),
    spinners: def.spinners.map((s) => ({ def: s, inside: false, spin: 0, vel: 0 })),
    ramps,
    drain,
    plunger,
    ballR: 13,
  };
}

function makeFlipper(side: 'left' | 'right', d: { x: number; y: number; len: number; rest: number; active: number; rad?: number; kick?: number }): Flipper {
  const rest = d.rest * DEG;
  const active = d.active * DEG;
  return {
    id: side,
    side,
    px: d.x,
    py: d.y,
    len: d.len,
    rad: d.rad ?? 9,
    rest,
    active,
    angle: rest,
    angVel: 0,
    pressed: false,
    kick: d.kick ?? 17,
    maxAngVel: Math.abs(d.kick ?? 17) * 1.15,
  };
}

/** Distance from a point to a (rotated) segment, used for lane sensors. */
export function pointNearSegment(p: Vec, cx: number, cy: number, angleDeg: number, len: number): number {
  const a = angleDeg * DEG;
  const dx = Math.cos(a) * (len / 2);
  const dy = Math.sin(a) * (len / 2);
  const r = closestOnSegment(p, { x: cx - dx, y: cy - dy }, { x: cx + dx, y: cy + dy });
  return r.d;
}

export { clamp, dist };
