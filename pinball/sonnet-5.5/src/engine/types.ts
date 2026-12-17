// The table JSON schema. A table is pure data: drop a new file in ./tables and it shows up.
// Units are millimetres. x grows to the right, y grows toward the player (the drain is at
// the bottom). Angles are degrees: 0 = +x (right), 90 = +y (down the table).

export type Vec = [number, number];
export type Vec3 = [number, number, number];

export type Material = 'metal' | 'rubber' | 'wood' | 'plastic';

export type ElementDef =
  | {
      type: 'wall';
      points: Vec[];
      smooth?: boolean; // Catmull-Rom through the points
      closed?: boolean;
      thickness?: number; // collision radius of the wall
      material?: Material;
      style?: 'rail' | 'rubber' | 'guide' | 'hidden' | 'plastic';
      height?: number;
      color?: string;
    }
  | {
      type: 'arc';
      center: Vec;
      r: number;
      from: number; // degrees
      to: number; // degrees, may be smaller than from (sweeps backwards)
      thickness?: number;
      material?: Material;
      style?: 'rail' | 'rubber' | 'guide' | 'hidden' | 'plastic';
      color?: string;
    }
  | { type: 'post'; at: Vec; r?: number; material?: Material; color?: string }
  | { type: 'bumper'; id: string; at: Vec; r?: number; kick?: number; score?: number; color?: string }
  | { type: 'sling'; id: string; points: [Vec, Vec, Vec]; kick?: number; score?: number; color?: string }
  | { type: 'target'; id: string; at: Vec; angle: number; width?: number; bank?: string; score?: number; color?: string }
  | { type: 'drop'; id: string; bank: string; at: Vec; angle: number; width?: number; score?: number; color?: string }
  | { type: 'rollover'; id: string; at: Vec; r?: number; group?: string; score?: number; color?: string }
  | { type: 'spinner'; id: string; at: Vec; angle: number; width?: number; score?: number; color?: string }
  | {
      type: 'saucer';
      id: string;
      at: Vec;
      r?: number;
      eject: { angle: number; speed: number };
      hold?: number; // seconds before auto-eject
      score?: number;
      color?: string;
    }
  | { type: 'gate'; id: string; a: Vec; b: Vec; allow: Vec } // one-way: balls pass moving along `allow`
  | { type: 'sensor'; id: string; a: Vec; b: Vec; score?: number } // invisible trip line
  | { type: 'kickback'; id: string; at: Vec; r?: number; angle: number; speed: number; color?: string };

export interface RampDef {
  id: string;
  name?: string;
  // Centre line: [x, y, height]. The first point is the mouth on the playfield.
  path: Vec3[];
  width?: number; // mouth width
  wireFrom?: number; // 0..1: fraction of the path where the plastic ramp becomes a wireform
  score?: number;
  color?: string;
}

export interface FlipperDef {
  id: string;
  side: 'left' | 'right';
  pivot: Vec;
  length?: number;
  rest?: number; // degrees
  up?: number; // degrees
  r1?: number; // radius at the pivot
  r2?: number; // radius at the tip
  button?: 'left' | 'right';
  color?: string;
}

export interface LampDef {
  id: string;
  at: Vec;
  shape?: 'circle' | 'arrow' | 'triangle' | 'diamond' | 'rect' | 'star';
  size?: number;
  angle?: number;
  color?: string;
  label?: string;
}

export type ArtLayer =
  | { type: 'circle'; at: Vec; r: number; fill?: string; stroke?: string; width?: number; glow?: number; alpha?: number }
  | { type: 'path'; d: string; fill?: string; stroke?: string; width?: number; glow?: number; alpha?: number }
  | { type: 'line'; points: Vec[]; stroke: string; width?: number; glow?: number; alpha?: number; smooth?: boolean }
  | {
      type: 'text';
      at: Vec;
      text: string;
      size?: number;
      angle?: number;
      fill?: string;
      glow?: number;
      font?: 'display' | 'ui' | 'script';
      spacing?: number;
      alpha?: number;
    };

export interface ToyDef {
  kind: 'jellyfish' | 'kraken' | 'orb' | 'ring' | 'crystal' | 'planet' | 'rocket' | 'tower' | 'coral';
  at: Vec;
  z?: number;
  scale?: number;
  color?: string;
  color2?: string;
  spin?: number; // radians per second
  bob?: number; // mm
  linkedTo?: string; // element id: the toy flashes when that element is hit
}

export interface ThemeDef {
  motif: 'abyss' | 'neon' | 'space' | 'foundry' | 'blank';
  bg: string; // playfield base colour
  bg2: string; // playfield gradient colour
  primary: string;
  secondary: string;
  accent: string;
  text?: string;
  music?: 'abyss' | 'neon' | 'none';
  seed?: number; // for procedural art
}

export type Condition =
  | { var: string; gte?: number; lte?: number; eq?: number }
  | { lit: string }
  | { unlit: string }
  | { mode: string }
  | { noMode: string }
  | { multiball: boolean };

export type Action =
  | { score: number; noMultiplier?: boolean }
  | { add: string; by?: number }
  | { set: string; to: number }
  | { light: string }
  | { off: string }
  | { blink: string }
  | { msg: string; sub?: string }
  | { sound: string }
  | { show: string } // light show: 'flash' | 'sweep' | 'storm' | 'jackpot'
  | { lock: true } // keep the ball that triggered the rule (saucer) and serve a new one
  | { multiball: number }
  | { jackpot: number; grow?: number }
  | { ballSave: number }
  | { extraBall: true }
  | { multiplier: number }
  | { resetBank: string; delay?: number }
  | { kickback: boolean }
  | { mode: string; seconds: number; msg?: string }
  | { endMode: string };

export interface RuleDef {
  // Event names: "bumper", "bumper:<id>", "sling", "target", "target:<id>", "drop", "drop:<id>",
  // "bank:<bank>" (all drop targets / targets of a bank done), "rollover:<id>",
  // "group:<group>" (every rollover of the group lit), "spinner:<id>", "saucer:<id>",
  // "ramp:<id>" (ramp completed), "sensor:<id>", "orbit" (see game.orbits), "var:<name>",
  // "launch", "drain", "ballStart", "multiballStart", "multiballEnd", "modeEnd:<mode>".
  on: string;
  if?: Condition | Condition[];
  every?: number; // fire only on every Nth occurrence
  do: Action[];
}

export interface GameDef {
  balls?: number;
  ballSave?: number; // seconds after launch
  bonusPerSwitch?: number;
  multiplierGroup?: string; // rollover group that raises the bonus multiplier
  skillShot?: { group: string; score: number };
  orbits?: { id: string; a: string; b: string; score?: number }[]; // sensor a then b (either way)
  extraBallAt?: number; // score
  goals?: { label: string; var: string; target: number }[]; // shown in the HUD
}

export interface PhysicsDef {
  incline?: number; // degrees
  flipperStrength?: number; // 1 = normal
  bumperStrength?: number;
  slingStrength?: number;
  plungerMin?: number; // mm/s
  plungerMax?: number;
}

export interface TableDef {
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  theme: ThemeDef;
  size: { width: number; height: number };
  outline: Vec[]; // closed boundary, always solid
  drainY: number;
  plunger: { at: Vec };
  flippers: FlipperDef[];
  elements: ElementDef[];
  ramps?: RampDef[];
  lamps?: LampDef[];
  art?: ArtLayer[];
  toys?: ToyDef[];
  rules?: RuleDef[];
  game?: GameDef;
  physics?: PhysicsDef;
}
