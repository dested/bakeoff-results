// Types shared between simulation, renderer, audio and UI.

export type HairStyle =
  | 'bald' | 'buzz' | 'flattop' | 'afro' | 'cornrows' | 'ponytail' | 'mohawk' | 'curly' | 'dreads' | 'buns';

export interface Appearance {
  height: number;        // standing height in meters (1.80 .. 2.20)
  build: number;         // 0 = slim/wiry, 0.5 = athletic, 1 = heavy/broad
  skin: string;          // hex colour
  hair: HairStyle;
  hairColor: string;
  facialHair: 'none' | 'goatee' | 'beard' | 'mustache';
  headband?: string;     // hex colour if wearing one
  goggles?: boolean;
  armSleeve?: string;    // hex colour of a shooting sleeve (right arm)
  wristbands?: string;   // hex colour
  kneePads?: boolean;
  highSocks?: boolean;
  shoe: string;          // main shoe colour
  number: number;        // jersey number
  female?: boolean;      // slightly different proportions + hair
}

export interface TeamColors {
  primary: string;   // jersey + shorts main colour
  secondary: string; // trim, numbers
  accent: string;    // third colour (piping, shoe accents, paint on court)
  dark: boolean;     // true if primary is dark (numbers should be light)
}

export interface Stats {
  speed: number;   // 1..10
  shoot: number;   // 1..10 three-point / jump shot
  dunk: number;    // 1..10
  pass: number;    // 1..10
  power: number;   // 1..10 shove + resisting shoves
  steal: number;   // 1..10
  block: number;   // 1..10
}

export interface PlayerDef {
  id: string;
  name: string;       // display name, e.g. "Jett Calloway"
  short: string;      // short display e.g. "CALLOWAY"
  nick?: string;
  pos: 'G' | 'F' | 'C';
  stats: Stats;
  look: Appearance;
}

export interface TeamDef {
  id: string;
  city: string;
  name: string;       // mascot
  abbr: string;       // 3 letters
  colors: TeamColors;
  players: [PlayerDef, PlayerDef];
}

export type ActName =
  | 'none'        // locomotion: idle / run / dribble / defensive stance (decided from other fields)
  | 'jumpshot'    // gather -> jump -> release (see released/releaseT) -> land
  | 'layup'
  | 'dunk'        // see dunk type; the sim moves the body along the dunk path
  | 'hang'        // hanging on the rim after a dunk, then drop
  | 'pass'
  | 'steal'       // swipe at the ball
  | 'shove'       // two-hand push
  | 'stumble'     // got shoved, kept feet
  | 'knockdown'   // got shoved, fell, lies, gets up
  | 'block'       // vertical jump, arms up
  | 'rebound'     // jump, both arms up for the ball
  | 'tipoff'      // jump ball
  | 'celebrate'
  | 'inbound';    // holding ball over head out of bounds

export type DunkType =
  | 'twohand'     // simple power two-hand flush
  | 'tomahawk'    // one hand cocked behind head
  | 'windmill'    // full arm circle
  | 'spin360'     // body spins 360 degrees around vertical axis
  | 'reverse'     // back to rim, two hands over head backwards
  | 'doublepump'  // pump ball down and up twice in the air
  | 'betweenlegs' // ball passed under legs mid-air
  | 'flip'        // front somersault over the rim
  | 'rocket'      // superman: launched from far out, body horizontal, arms forward
  | 'oop';        // alley-oop catch & slam (ball arrives mid-air)

export const DUNK_NAMES: Record<DunkType, string> = {
  twohand: 'Two-Hand Hammer',
  tomahawk: 'Tomahawk',
  windmill: 'Windmill',
  spin360: '360 Spin',
  reverse: 'Reverse Jam',
  doublepump: 'Double Pump',
  betweenlegs: 'Between the Legs',
  flip: 'Somersault Slam',
  rocket: 'Rocket Launch',
  oop: 'Alley-Oop',
};

/**
 * Everything the renderer needs to pose one player for one frame.
 * Produced by the simulation each tick (and interpolated by the renderer).
 */
export interface PlayerRenderState {
  x: number; y: number; z: number; // feet position; y = height of the feet above the floor (0 when grounded)
  facing: number;     // yaw angle a: the player faces direction (cos a, 0, sin a) in world x/z
  vx: number; vz: number; // horizontal velocity, m/s (drives run cycle speed / lean)
  act: ActName;
  actT: number;       // seconds since the action started
  actDur: number;     // total planned duration of the action (seconds)
  dunk: DunkType | null; // set while act === 'dunk' (and 'hang')
  dunkSlamT: number;  // for dunks: actT at which the ball is slammed through (so the animation can hit it)
  hasBall: boolean;
  dribbling: boolean; // holds the ball and is allowed to dribble (not after picking up the dribble)
  defending: boolean; // team is on defence -> defensive stance when idle/running
  turbo: boolean;     // sprinting
  fire: boolean;      // on fire
  released: boolean;  // jumpshot/layup/pass: ball has left the hands
  releaseT: number;   // actT at release (valid when released)
  lookX: number; lookZ: number; // world point the head should turn towards (usually the ball)
  hoopX: number;      // x of the hoop this player attacks (z = 0, y = RIM_Y)
  fallDirX: number; fallDirZ: number; // knockdown/stumble: direction of the push (unit vector)
}
