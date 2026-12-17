// The table format. A table is one JSON file in /tables that matches TableSpec.
// Units: millimetres, seconds, degrees. Real-world scale.
//
// Coordinates: x runs left→right, y runs from the BACK of the table (0) down to the
// PLAYER (1080). That is the same as SVG, so art lines up with geometry 1:1.
// z is height above the playfield.
//
// Headings are compass-style, seen from above: 0 = away from the player (up-table),
// 90 = right, 180 = toward the player, 270 = left.

export type Vec2 = [number, number];
/** [x, y] or [x, y, cornerRadius]. Corner radii become true arcs, not polylines. */
export type PathPoint = [number, number] | [number, number, number];
/** [x, y, z] or [x, y, z, cornerRadius]. */
export type RampPoint = [number, number, number] | [number, number, number, number];
/** A number or an expression such as "5000 * jackpots". */
export type Expr = number | string;
export type Color = string;

export type MaterialName = 'rubber' | 'metal' | 'wood' | 'plastic';

export interface TableSpec {
  id: string;
  name: string;
  tagline?: string;
  maker?: string;
  year?: string;
  /** Playfield size in mm. Default [520, 1080]. */
  size?: Vec2;
  /** Incline in degrees. Default 6.5. */
  slope?: number;
  /** Balls per game. Default 3. */
  balls?: number;
  /** Position in the row of machines, low first. */
  order?: number;
  physics?: PhysicsSpec;
  theme: ThemeSpec;
  frame?: FrameSpec;
  /** The standard lower third (flippers, slings, lanes). `false` to build your own. */
  bottom?: BottomSpec | false;
  elements: ElementSpec[];
  rules: RulesSpec;
}

export interface PhysicsSpec {
  /** Multiplier on real gravity (9.81 m/s²). Default 1. */
  gravity?: number;
  /** Multiplier on flipper coil power. Default 1. */
  flipperPower?: number;
  /** Multiplier on bumper and slingshot kicks. Default 1. */
  kickPower?: number;
}

// ---------------------------------------------------------------- theme

export interface ThemeSpec {
  colors: {
    /** Playfield paint under the art. */
    base: Color;
    primary: Color;
    secondary: Color;
    accent: Color;
    /** Translucent plastic (ramps, plastics). Default = primary. */
    plastic?: Color;
    rubber?: Color;
    /** Wireforms, rails and trim. */
    metal?: 'chrome' | 'brass' | 'copper' | 'black';
    /** General illumination: the bulbs under the plastics. */
    gi?: Color;
    cabinet?: Color;
    flipper?: Color;
    flipperRubber?: Color;
  };
  font?: { title?: string; label?: string };
  art?: {
    /** SVG markup, or the name of an .svg file next to the table. viewBox = "0 0 520 1080". */
    playfield?: string;
    /** Bare maple under the art instead of the base colour (older machines). */
    wood?: boolean;
    /** SVG markup or file. viewBox = "0 0 700 560". */
    backglass?: string;
    /** SVG markup or file for the cabinet sides. viewBox = "0 0 1300 420". */
    cabinet?: string;
    /** Text on the backglass (700×560) and the cabinet side (1300×420), drawn over their SVGs with the bundled fonts. */
    backglassText?: ArtText[];
    cabinetText?: ArtText[];
    /** SVG printed on the plastics; same viewBox as the playfield. */
    plastics?: string;
    /** Text printed on the playfield, drawn with the bundled fonts. */
    text?: ArtText[];
  };
  display?: { style?: 'dmd' | 'reels'; color?: Color; color2?: Color };
  /** Sound kit and music. See src/audio/README.md. */
  sound?: import('../audio/spec').SoundSpec;
  /** Mood of the room around the machine. */
  room?: { color?: Color; color2?: Color };
}

export interface ArtText {
  text: string;
  at: Vec2;
  size: number;
  color?: Color;
  outline?: Color;
  font?: string;
  /** Rotation in degrees, clockwise. */
  rotate?: number;
  /** Bend the text along a circle of this radius. Positive = smile up (arch), negative = cup. */
  arc?: number;
  spacing?: number;
  alpha?: number;
}

// ---------------------------------------------------------------- frame + bottom

export interface FrameSpec {
  /** Corner radius of the arch at the back. Default 225. */
  arch?: number;
  /** Plunger lane on the right. Default true. */
  lane?: boolean;
  /** Full-strength plunge speed in mm/s. Default 3100. */
  plungerSpeed?: number;
  /** y at which the lane divider ends and the ball joins the arch. Default 215. */
  laneTop?: number;
}

export interface BottomSpec {
  /** Distance between the flipper pivots. Default 190. */
  spread?: number;
  /** y of the flipper pivots. Default 905. */
  flipperY?: number;
  flipperLength?: number;
  /** Width of the outlanes. Default 37. Wider = meaner. */
  outlane?: number;
  /** Width of the inlanes. Default 38. */
  inlane?: number;
  slings?: boolean;
  /** Bulges above the outlanes that steer orbit returns toward the flippers. Default true. */
  deflectors?: boolean;
  /** Post between the flippers. Default false. */
  centerPost?: boolean;
  /** Printed colour of the sling plastics; default = secondary. */
  color?: Color;
}

// ---------------------------------------------------------------- elements

interface Base {
  /** Letters, digits and underscore. Needed if a rule refers to this element. */
  id?: string;
}

/** Any fixed wall: steel guides, wooden rails, rubber bands, solid islands. */
export interface WallSpec extends Base {
  type: 'wall';
  /** Corners with optional radius. Give this or `arc`. */
  path?: PathPoint[];
  /** A true circular arc, clockwise from heading `from` to heading `to` as seen from the centre. */
  arc?: { at: Vec2; r: number; from: number; to: number };
  /** Join the last point to the first and fill it in: a solid island with a plastic on top. */
  closed?: boolean;
  material?: MaterialName;
  /** Thickness of the wall line. Default depends on the material (2–8). */
  thickness?: number;
  /** Bottom and top of the wall. Default z 0, height 30. */
  z?: number;
  height?: number;
  /** Colour of the plastic on a closed wall, or of the rubber/wood. */
  color?: Color;
  /** Closed walls: leave off the plastic top. */
  bare?: boolean;
  hidden?: boolean;
}

export interface PostSpec extends Base {
  type: 'post';
  at: Vec2;
  /** Radius. Default 8 (post with rubber sleeve). Use 2–3 for a metal pin. */
  r?: number;
  material?: MaterialName;
  color?: Color;
}

/** Pop bumper. Event: <id>. */
export interface BumperSpec extends Base {
  type: 'bumper';
  at: Vec2;
  r?: number;
  /** Outgoing kick in mm/s. Default 1500. */
  kick?: number;
  color?: Color;
  label?: string;
}

/** Slingshot. The ball is kicked off the face a→b. Event: <id>. */
export interface SlingSpec extends Base {
  type: 'sling';
  a: Vec2;
  b: Vec2;
  back: Vec2;
  kick?: number;
  color?: Color;
}

export interface FlipperSpec extends Base {
  type: 'flipper';
  at: Vec2;
  /** Which way it points and which button works it. */
  side: 'left' | 'right';
  /** Pivot to tip end. Default 80. */
  length?: number;
  /** Degrees below horizontal at rest. Default 29. */
  rest?: number;
  /** Degrees it swings. Default 52. */
  swing?: number;
  color?: Color;
}

/** Standup target. Event: <id>. */
export interface TargetSpec extends Base {
  type: 'target';
  at: Vec2;
  /** Heading the face looks toward. Usually 180 (toward the player). */
  facing: number;
  width?: number;
  color?: Color;
  label?: string;
}

/** Row of drop targets. Events: <id>.1 … <id>.n, <id> (any), <id>.complete. */
export interface DropsSpec extends Base {
  type: 'drops';
  /** Centre of the bank. */
  at: Vec2;
  facing: number;
  count: number;
  width?: number;
  gap?: number;
  color?: Color;
  labels?: string;
  /** Seconds until the bank resets after completion. Default 0.8. -1 = only by rule. */
  resetAfter?: number;
}

/** Rollover switch in a lane. Event: <id>. */
export interface RolloverSpec extends Base {
  type: 'rollover';
  at: Vec2;
  heading?: number;
  style?: 'wire' | 'star';
  /** Radius of the sensitive zone. Default 14. */
  r?: number;
}

/** Spinner. Event <id> on every half turn. */
export interface SpinnerSpec extends Base {
  type: 'spinner';
  at: Vec2;
  /** Heading of travel through it. */
  heading: number;
  width?: number;
  color?: Color;
  label?: string;
}

/** One-way gate. Balls pass along `heading` only. Event: <id>. */
export interface GateSpec extends Base {
  type: 'gate';
  a: Vec2;
  b: Vec2;
  heading: number;
}

/** Saucer, scoop or vertical up-kicker. Event: <id> when a ball drops in, <id>.out when it leaves. */
export interface KickerSpec extends Base {
  type: 'kicker';
  at: Vec2;
  r?: number;
  /** Seconds the ball is held. -1 = until a rule does { "kick": "<id>" }. Default 0.9. */
  hold?: number;
  /** Where the ball goes out. */
  eject: {
    heading: number;
    /** mm/s */
    speed: number;
    /** ± degrees of randomness. Default 1.5. */
    jitter?: number;
    /** Come out somewhere else, e.g. on a wireform: [x, y, z]. */
    from?: [number, number, number];
    /** Upward speed. */
    lift?: number;
  };
  /** Balls faster than this skip over. Default 3200 mm/s. */
  maxSpeed?: number;
  color?: Color;
}

/** Ramp or wireform: a channel swept along a 3D path. Events: <id>.enter, <id> (made), <id>.exit. */
export interface RampSpec extends Base {
  type: 'ramp';
  path: RampPoint[];
  /** Inside width. Default 40. */
  width?: number;
  /** Wider mouth at the entrance. Default = width. */
  mouth?: number;
  style?: 'plastic' | 'wire' | 'metal';
  color?: Color;
  /** Fraction of the length at which the shot counts as made. Default 0.55. */
  made?: number;
}

/** Magnet under the playfield. Off until a rule does { "magnet": "<id>", "secs": 2 }. */
export interface MagnetSpec extends Base {
  type: 'magnet';
  at: Vec2;
  r?: number;
  strength?: number;
}

export type LightShape = 'circle' | 'arrow' | 'triangle' | 'rect' | 'star' | 'diamond' | 'bar' | 'hex';

/** Playfield insert. Controlled by rules. */
export interface LightSpec extends Base {
  type: 'light';
  at: Vec2;
  shape?: LightShape;
  /** Radius / half length in mm. Default 11. */
  size?: number;
  heading?: number;
  color?: Color;
  label?: string;
  /** Text next to (under) the insert. */
  caption?: string;
  /** Initial state at the start of a game. Default "off". */
  state?: LightState;
}

export type LightState = 'off' | 'on' | 'blink' | 'fast' | 'pulse';

/** Bright dome flasher. Fired with { "flash": "<id>" }. */
export interface FlasherSpec extends Base {
  type: 'flasher';
  at: Vec2;
  z?: number;
  color?: Color;
  size?: number;
}

/** Scenery. No physics. Built from simple solids so a whole toy can live in JSON. */
export interface PropSpec extends Base {
  type: 'prop';
  at: [number, number, number];
  /** Degrees about [x, y, z(up)]. */
  rotate?: [number, number, number];
  scale?: number;
  parts: PropPart[];
  /** Idle motion. */
  idle?: 'none' | 'bob' | 'sway' | 'spin' | 'breathe';
  /** Motion when a rule does { "prop": "<id>" }. */
  react?: 'shake' | 'lunge' | 'jump' | 'spin' | 'flash';
}

export interface PropPart {
  shape: 'sphere' | 'box' | 'cylinder' | 'cone' | 'torus' | 'lathe' | 'tube' | 'extrude' | 'plate';
  /** Offset in mm [x, y, z]. */
  at?: [number, number, number];
  rotate?: [number, number, number];
  scale?: [number, number, number];
  /** sphere/cylinder/cone/torus radius; tube radius. */
  r?: number;
  /** Tube: radius at the far end. Cylinder: top radius. Torus: tube radius. */
  r2?: number;
  /** Height of cylinder/cone/extrude; size of box is [w, d, h]. */
  h?: number;
  size?: [number, number, number];
  /** tube: 3D points. lathe: [radius, height] profile. extrude/plate: 2D outline. */
  points?: number[][];
  /** plate: SVG markup or file drawn on a flat cut-out. */
  svg?: string;
  color?: Color;
  metal?: number;
  rough?: number;
  glow?: number;
  glowColor?: Color;
  opacity?: number;
  /** Tube: make it writhe like a tentacle. */
  writhe?: number;
}

export type ElementSpec =
  | WallSpec | PostSpec | BumperSpec | SlingSpec | FlipperSpec | TargetSpec | DropsSpec
  | RolloverSpec | SpinnerSpec | GateSpec | KickerSpec | RampSpec | MagnetSpec
  | LightSpec | FlasherSpec | PropSpec;

// ---------------------------------------------------------------- rules

export interface RulesSpec {
  /** Your own numbers. Reset at the start of each game. */
  vars?: Record<string, number>;
  /** Names of vars that also reset at the start of each ball. */
  perBall?: string[];
  /** Spell-a-word sets: hit every member to fire "<set>.complete". */
  sets?: Record<string, SetSpec>;
  on: RuleSpec[];
  /** Shown to the player as what to do next. First one whose `if` holds wins. */
  goals?: GoalSpec[];
  /** End-of-ball bonus. */
  bonus?: Expr;
  /** Seconds of ball save after a plunge. Default 8. */
  ballSave?: number;
}

export interface SetSpec {
  /** Element ids, in order. */
  members: string[];
  /** Light ids, same order. They follow the set automatically. */
  lights?: string[];
  /** Flipper buttons rotate the lit ones. */
  laneChange?: boolean;
  /** Clear by itself after completing. Default true. */
  autoReset?: boolean;
}

export interface RuleSpec {
  /** Event name(s). See docs/TABLES.md for the full list. */
  on: string | string[];
  if?: Expr;
  do?: ActionSpec[];
  else?: ActionSpec[];
}

export interface GoalSpec {
  if?: Expr;
  text: string;
  /** 0..1 for a progress bar. */
  progress?: Expr;
}

export type ActionSpec =
  | { score: Expr }
  | { bonus: Expr }
  | { set: Record<string, Expr> }
  | { add: Record<string, Expr> }
  | { light: string | string[]; to?: LightState | 'toggle'; color?: Color; for?: number }
  | { say: string; sub?: string; secs?: number; big?: boolean }
  | { sound: string }
  | { music: string }
  | { kick: string }
  | { reset: string }
  | { multiball: Expr; save?: number }
  | { ballsave: Expr }
  | { timer: string; secs: Expr }
  | { stop: string }
  | { flash: string | string[]; times?: number }
  | { show: 'sweep' | 'strobe' | 'swirl' | 'rain' | 'pulse' }
  | { magnet: string; secs?: Expr }
  | { open: string }
  | { close: string }
  | { prop: string }
  | { shake: number }
  | { event: string }
  | { if: Expr; do: ActionSpec[]; else?: ActionSpec[] };
