// ---------------------------------------------------------------------------
// Table definition schema.  Tables live in src/tables/*.json and are loaded
// verbatim; adding a table is just adding a JSON file that matches this shape.
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number;
  y: number;
}

export type ColliderKind = 'wall' | 'sling' | 'target' | 'lane' | 'gate' | 'rubber';

/** A polyline; every consecutive pair becomes a capsule collider. */
export interface WallDef {
  pts: Vec2[];
  /** capsule radius around the polyline (half-thickness of the wall) */
  radius?: number;
  restitution?: number;
  friction?: number;
  kind?: ColliderKind;
  /** score awarded when hit (targets / rubbers) */
  points?: number;
  /** extra impulse applied along the collision normal on hit */
  kick?: number;
  /** 'up' => only collide when the ball moves downward (one-way gate) */
  oneWay?: 'up';
  color?: string;
  /** dash pattern for decorative inlays, 0 = solid */
  dash?: number;
}

export interface BumperDef {
  x: number;
  y: number;
  r: number;
  points: number;
  restitution?: number;
  /** minimum outgoing normal speed after a hit */
  kick?: number;
  color?: string;
  ring?: string;
}

export interface FlipperDef {
  x: number;
  y: number;
  length: number;
  radius: number;
  side: 'left' | 'right';
  /** rest angle in radians (0 = pointing +x, positive = clockwise on screen) */
  restAngle: number;
  /** pressed angle in radians */
  upAngle: number;
  /** rad/s */
  upSpeed?: number;
  downSpeed?: number;
  color?: string;
}

export interface PlungerDef {
  x: number;
  /** y of the ball at rest on the plunger */
  y: number;
  /** max launch speed, px/s */
  maxPower: number;
  minPower: number;
}

export interface ThemeDef {
  bg: [string, string, string];
  playfield: [string, string, string];
  wall: string;
  wallGlow: string;
  flipper: string;
  ball: string;
  bumper: string;
  bumperRing: string;
  accent: string;
  text: string;
  trail: string;
}

export interface TableDef {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  gravity: number;
  ballRadius: number;
  airDrag: number;
  /** anything below this y is drained */
  drainY: number;
  /** x window of the drain opening (informational / rendering) */
  drainX: [number, number];
  walls: WallDef[];
  bumpers: BumperDef[];
  flippers: FlipperDef[];
  plunger: PlungerDef;
  theme: ThemeDef;
  score?: Record<string, number>;
}

export type GameEventKind =
  | 'wall'
  | 'sling'
  | 'target'
  | 'bumper'
  | 'flipper'
  | 'launch'
  | 'drain'
  | 'gameover'
  | 'ballstart';

export interface GameEvent {
  kind: GameEventKind;
  x: number;
  y: number;
  power: number;
  points?: number;
  color?: string;
}
