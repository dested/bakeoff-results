/**
 * THE TABLE FORMAT
 * ----------------
 * One JSON file = one pinball machine. Everything in here is plain data.
 *
 * Coordinates are millimetres, seen from above, like SVG:
 *   x -> right, y -> DOWN the table towards the player, z -> up out of the playfield.
 * A standard playfield is 514 wide and 1067 long. The ball is 27 across.
 * The same coordinates are used by the physics, the 3D models and the artwork.
 */

/** A point, with an optional corner radius that turns the corner into a true arc. */
export type Pt = [number, number] | [number, number, number];
/** A number, or an expression such as "500 * mult" evaluated against the table's vars. */
export type Expr = number | string | boolean;
/** "#rrggbb" or the name of a colour in theme.palette. */
export type Color = string;

// ---------------------------------------------------------------- parts
interface PartBase {
  id?: string;
  /** Points awarded each time it is hit / rolled over / completed. */
  score?: Expr;
  color?: Color;
  color2?: Color;
}

export type WallMaterial = 'metal' | 'wood' | 'rubber' | 'plastic' | 'wire';

export interface WallPart extends PartBase {
  type: 'wall';
  path: Pt[];
  closed?: boolean;
  material?: WallMaterial;
  /** Visual height, mm. */
  height?: number;
  /** Thickness of the rail, mm (default 3). */
  thickness?: number;
  /** Bounciness override 0..1 */
  bounce?: number;
  /** One-way: the ball passes when it crosses from the right-hand side of the path direction to the left. */
  oneWay?: boolean;
  /** false = physics only, nothing drawn */
  visible?: boolean;
}
export interface PostPart extends PartBase {
  type: 'post';
  at: [number, number];
  r?: number;
  material?: 'rubber' | 'metal' | 'plastic';
  bounce?: number;
}
export interface BumperPart extends PartBase {
  type: 'bumper';
  at: [number, number];
  r?: number;
  /** Kick speed, mm/s (default 1900) */
  power?: number;
  /** One or two characters or a symbol printed on the cap */
  label?: string;
}
export interface SlingPart extends PartBase {
  type: 'sling';
  /** Three corners. The edge from path[0] to path[1] is the live, kicking rubber. */
  path: [Pt, Pt, Pt];
  power?: number;
}
export interface FlipperPart extends PartBase {
  type: 'flipper';
  side: 'left' | 'right';
  at: [number, number];
  /** pivot to tip, mm (default 70) */
  length?: number;
  /** Degrees below horizontal at rest (default 28) / above horizontal when up (default 26). An upper flipper is aimed with these. */
  rest?: number;
  up?: number;
  /** strength multiplier, default 1 */
  power?: number;
}
export interface TargetPart extends PartBase {
  type: 'target';
  at: [number, number];
  /** Direction the face points, degrees. 0 = right, 90 = down towards the player, 180 = left, 270 = up. */
  facing?: number;
  width?: number;
  /** true = drops below the playfield when hit, until reset */
  drop?: boolean;
  /** Targets sharing a bank name fire `complete:<bank>` when every one is lit / down. */
  bank?: string;
  /** Once the bank is complete, keep it down / lit until a rule does {"reset": bank}. Otherwise it resets itself after a second. */
  hold?: boolean;
  label?: string;
}
export interface LanePart extends PartBase {
  /** Rollover switch: a wire in a slot that the ball rolls over. */
  type: 'lane';
  at: [number, number];
  /** Direction of the slot in degrees (default 90, vertical) */
  angle?: number;
  length?: number;
  bank?: string;
  hold?: boolean;
  /** Letter printed on its light */
  label?: string;
  /** When set, flipper buttons rotate the lit state through the bank */
  rotate?: boolean;
}
export interface SpinnerPart extends PartBase {
  type: 'spinner';
  at: [number, number];
  /** Direction the ball travels through it, degrees (default 90) */
  angle?: number;
  width?: number;
}
export interface GatePart extends PartBase {
  /** A one-way wire gate. The ball passes travelling in `angle`, and is blocked the other way. */
  type: 'gate';
  from: [number, number];
  to: [number, number];
  /** Any direction, degrees, on the passing side. */
  angle: number;
}
export interface HolePart extends PartBase {
  /** A saucer / scoop / kick-out hole. Grabs the ball, holds it, kicks it out. */
  type: 'hole';
  at: [number, number];
  r?: number;
  /** ms to hold the ball before kicking it out (default 900). Rules may hold it with {"lock": id}. */
  hold?: number;
  /** Kick-out direction in degrees and speed mm/s */
  kick?: { angle: number; speed: number; spread?: number };
  /** Instead of kicking from here: travel under the playfield and come out of another hole. */
  to?: string;
  /** Instead of kicking onto the playfield: shoot the ball up onto the start of this ramp */
  ramp?: string;
  style?: 'saucer' | 'scoop' | 'pit';
}
export interface RampPart extends PartBase {
  /**
   * A ramp. The ball enters at the first point and leaves at the last one, or rolls back
   * down if it was too slow. Points are [x, y, z] or [x, y, z, cornerRadius].
   * Ramps never collide with each other, and may cross over anything, including themselves.
   */
  type: 'ramp';
  path: ([number, number, number] | [number, number, number, number])[];
  width?: number;
  style?: 'plastic' | 'wire' | 'metal';
  /** From this distance along the ramp (mm) on, draw it as a wireform instead */
  wireFrom?: number;
  /** false: cannot be entered from the playfield (fed by a hole) */
  open?: boolean;
}
export interface KickbackPart extends PartBase {
  /** Sits in an outlane. While its light (same id) is lit, fires the ball back up into play. */
  type: 'kickback';
  at: [number, number];
  width?: number;
  angle?: number;
  power?: number;
  /** starts lit */
  lit?: boolean;
}
export interface DiscPart extends PartBase {
  /** A spinning disc set flush into the playfield. It drags the ball by friction. */
  type: 'disc';
  at: [number, number];
  r: number;
  /** rpm, positive = clockwise */
  rpm?: number;
  art?: 'spiral' | 'rays' | 'record' | 'rings';
}
export interface MagnetPart extends PartBase {
  /** Under-playfield magnet. Rules switch it with {"magnet": {"id": "on"}} */
  type: 'magnet';
  at: [number, number];
  r: number;
  /** pull at the centre, mm/s^2 (default 9000), negative pushes away */
  strength?: number;
  on?: boolean;
}
export interface PlungerPart extends PartBase {
  type: 'plunger';
  at: [number, number];
  /** Full-pull launch speed, mm/s (default 3400) */
  power?: number;
}
export interface LightPart extends PartBase {
  /** A light set into the playfield */
  type: 'light';
  at: [number, number];
  shape?: 'round' | 'arrow' | 'tri' | 'star' | 'bar' | 'diamond' | 'square' | 'ring';
  r?: number;
  /** arrow direction, degrees. 270 = pointing up the table */
  angle?: number;
  label?: string;
  on?: boolean | 'blink';
}
export interface ZonePart extends PartBase {
  /** Invisible sensor circle: fires `hit <id>` when a ball enters */
  type: 'zone';
  at: [number, number];
  r: number;
}

// ---- things without physics
export interface PlasticPart extends PartBase {
  /** A printed, edge-lit plastic sheet held above the playfield on posts. */
  type: 'plastic';
  path: Pt[];
  z?: number;
  art?: 'plain' | 'rays' | 'stripes' | 'scales' | 'dots' | 'waves' | 'checks';
  label?: string;
  /** Lettering size in mm, and its rotation in degrees */
  fontSize?: number;
  labelAngle?: number;
}
export interface Shape3D {
  shape: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'lathe' | 'tube' | 'extrude' | 'ring';
  /** [x, y, z] relative to the toy, z up */
  at?: [number, number, number];
  /** degrees about x, y, z; turned about x first, then y, then z. Positive x tips the top towards the player. `anim` moves a shape about its own `at`. */
  rot?: [number, number, number];
  /** box: [w, d, h]; sphere: [r] or [rx, ry, rz]; cylinder / cone: [rBottom, rTop, h]; torus / ring: [r, tube] */
  size?: number[];
  /** lathe: [radius, z] profile. tube: [x, y, z] points. extrude: [x, y] outline, size[0] = height */
  points?: number[][];
  color?: Color;
  finish?: 'paint' | 'metal' | 'glass' | 'glow' | 'matte' | 'gold' | 'chrome';
  /** Light id: glows when that light is on */
  light?: string;
  anim?: { kind: 'spin' | 'bob' | 'sway' | 'pulse'; speed?: number; amount?: number; axis?: 'x' | 'y' | 'z' };
}
export interface ToyPart extends PartBase {
  /** A 3D model standing on the table. Purely visual: put walls or targets around it for collision. */
  type: 'toy';
  at: [number, number] | [number, number, number];
  /** A built-in model, your own `shapes`, or both together. */
  model?: 'tentacle' | 'kraken' | 'lighthouse' | 'ship' | 'tree' | 'crystal' | 'ufo' | 'sign';
  shapes?: Shape3D[];
  scale?: number;
  angle?: number;
  label?: string;
  /** Moves the whole toy as one piece, about its foot */
  anim?: Shape3D['anim'];
  /** Raised when this expression is true (e.g. "multiball"); otherwise sunk by `sink` mm. */
  raise?: Expr;
  sink?: number;
  /** Id of a part: the toy jumps when it is hit */
  reactsTo?: string;
}

export type Part =
  | WallPart | PostPart | BumperPart | SlingPart | FlipperPart | TargetPart | LanePart | SpinnerPart | GatePart
  | HolePart | RampPart | KickbackPart | DiscPart | MagnetPart | PlungerPart | LightPart | ZonePart | PlasticPart | ToyPart;

// ---------------------------------------------------------------- rules
/**
 * Events a rule can listen to:
 *   "hit <id>"        any part was hit, rolled over, entered, spun
 *   "bumper", "sling", "target", "lane", "spinner", "ramp", "hole", "flipper"   any part of that type
 *   "lit <bank>"      one more of a bank is lit (fires for the last one too, just before complete)
 *   "complete <bank>" every target / lane in a bank is lit
 *   "ramp made": use "hit <rampId>" (fires at the top), "enter <rampId>" fires at the mouth
 *   "ball start", "ball launched", "ball drain", "ball saved", "multiball end", "game start"
 *   "timer <name>"    a timer ran out
 *   "<anything>"      sent by {"emit": "<anything>"}
 */
export interface Rule {
  on: string | string[];
  /** Condition, e.g. "locks >= 2 && !multiball" */
  if?: Expr;
  do: Action[];
  /** Runs when `if` is false */
  else?: Action[];
}

export type LightState = 'on' | 'off' | 'blink' | 'toggle';

export interface Action {
  score?: Expr;
  /** Added to the end-of-ball bonus */
  bonus?: Expr;
  /** Set vars: {"locks": "locks + 1"} */
  set?: Record<string, Expr>;
  light?: Record<string, LightState>;
  /** Big text on the display */
  show?: string;
  sub?: string;
  ms?: number;
  /** Display animation behind the text */
  fx?: 'burst' | 'waves' | 'zoom' | 'sparks' | 'shake' | 'rays' | 'rain';
  /**
   * chimeLow chimeMid chimeHigh lit complete modeStart lock multiball jackpot superJackpot ballSave bonusTick extraBall
   * roar splash zap bell laugh whoosh knocker magnet. They are played in key with the music.
   * Hits make their own mechanical noise; no need to add it.
   */
  sound?: string;
  /** Total number of balls to have in play */
  multiball?: Expr;
  /** Keep the ball that is in this hole locked until {"release": id} or multiball */
  lock?: string;
  release?: string;
  /** Raise drop targets and clear the lights of this bank */
  reset?: string;
  magnet?: Record<string, 'on' | 'off' | number>;
  /** Set a disc's rpm */
  disc?: Record<string, Expr>;
  /** Start a timer, seconds. Fires "timer <name>". 0 cancels it. */
  timer?: Record<string, Expr>;
  ballSave?: Expr;
  extraBall?: boolean;
  /** Playfield light show */
  lightshow?: 'flash' | 'sweep' | 'chase' | 'strobe' | 'spiral';
  shake?: number;
  emit?: string;
  /** Nested condition */
  if?: Expr;
  do?: Action[];
  else?: Action[];
}

// ---------------------------------------------------------------- art
/** Painted onto the playfield in order, in table millimetres. */
export interface ArtLayer {
  kind:
    | 'fill' | 'gradient' | 'sunburst' | 'rings' | 'spiral' | 'waves' | 'halftone' | 'stars' | 'grain' | 'grid' | 'stripes'
    | 'path' | 'circle' | 'rect' | 'text' | 'tentacle' | 'scales' | 'clouds' | 'mountains' | 'compass' | 'leaf';
  at?: [number, number];
  r?: number;
  r2?: number;
  /** SVG path data for kind "path". `color` fills it (leave it out for an outline only), `stroke` outlines it, `at` / `angle` / `width` move, turn and scale it. */
  d?: string;
  size?: [number, number];
  color?: Color;
  color2?: Color;
  stroke?: Color;
  strokeWidth?: number;
  opacity?: number;
  count?: number;
  angle?: number;
  spacing?: number;
  /** tentacle: width at the root. path: scale factor (default 1). spiral, halftone: thickness 0..1 */
  width?: number;
  width2?: number;
  points?: number[][];
  text?: string;
  font?: string;
  fontSize?: number;
  /** letter-spacing, mm */
  tracking?: number;
  /** bend text along an arc of this radius */
  arc?: number;
  seed?: number;
  flip?: boolean;
  /** Draw only inside this SVG path */
  clip?: string;
  blend?: 'multiply' | 'screen' | 'overlay' | 'lighten' | 'darken';
}

// ---------------------------------------------------------------- music (see docs/MUSIC.md)
export type { MusicDef } from '../audio/types';
import type { MusicDef } from '../audio/types';

// ---------------------------------------------------------------- table
export interface TableDef {
  id: string;
  name: string;
  tagline?: string;
  /** What to aim for, shown on the instruction card. 3-6 short lines. */
  howTo?: string[];
  /** Sorting in the menu */
  order?: number;
  theme: {
    /** Named colours usable everywhere a colour is expected. */
    palette: Record<string, Color>;
    /** Display face for the logo and artwork */
    font?: string;
    /** Colour of the main light strings ("general illumination") */
    gi?: Color;
    /** Cabinet side colour, trim */
    cabinet?: Color;
    trim?: 'chrome' | 'gold' | 'copper' | 'black';
    /** Dots on the display */
    display?: Color;
    /** Colours of the room around the machine */
    room?: [Color, Color];
    rubber?: Color;
    flipper?: Color;
    flipperRubber?: Color;
  };
  size?: [number, number];
  physics?: { slope?: number; friction?: number; flipperPower?: number; bounce?: number };
  balls?: number;
  /** Seconds of ball save after each launch (default 10) */
  ballSave?: number;
  /** "standard" supplies the outer walls, shooter lane, flippers, slingshots, inlanes and outlanes. */
  base?: 'standard' | 'none';
  /** Change parts of the standard base by id: {"slingL": {"power": 2000}}; null removes one */
  baseEdits?: Record<string, Record<string, unknown> | null>;
  parts: Part[];
  vars?: Record<string, number>;
  rules?: Rule[];
  art?: ArtLayer[];
  /** Art for the glass on the backbox, in a 600 x 400 space */
  backglass?: ArtLayer[];
  music?: MusicDef;
}
