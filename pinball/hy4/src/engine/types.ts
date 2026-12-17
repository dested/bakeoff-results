export type P = [number, number];

export interface ThemeCfg {
  bg: string;
  bg2: string;
  wall: string;
  accent: string;
  accent2: string;
  hot: string;
  text: string;
  glow: number;
  pattern: 'grid' | 'stars' | 'rings' | 'hex';
}

export interface WallCfg {
  id?: string;
  points: P[];
  restitution?: number;
  friction?: number;
  radius?: number;
  kind?: 'wall' | 'sling' | 'oneway' | 'guide' | 'bumper';
  boost?: number;
  score?: number;
  color?: string;
  glow?: boolean;
  sound?: string;
}

export interface BumperCfg {
  id?: string;
  x: number;
  y: number;
  r: number;
  boost?: number;
  score?: number;
  color?: string;
  kind?: 'bumper' | 'post' | 'target';
  restitution?: number;
  label?: string;
}

export interface WellCfg {
  id?: string;
  x: number;
  y: number;
  radius: number;
  strength: number;
  core?: number;
  color?: string;
  score?: number;
}

export interface FlipperCfg {
  id?: string;
  side: 'left' | 'right';
  x: number;
  y: number;
  length: number;
  radius?: number;
  restAngle: number;
  activeAngle: number;
  speed: number;
  color?: string;
}

export interface ZoneCfg {
  id?: string;
  x: number;
  y: number;
  r: number;
  score: number;
  kind: 'rollover' | 'spinner' | 'kicker' | 'teleport';
  color?: string;
  label?: string;
  to?: P;
  power?: number;
  cooldown?: number;
}

export interface LaunchCfg {
  x: number;
  y: number;
  angle: number;
  minPower: number;
  maxPower: number;
}

export interface TableCfg {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  gravity: number;
  ballRadius: number;
  drag: number;
  maxSpeed: number;
  balls: number;
  theme: ThemeCfg;
  walls: WallCfg[];
  bumpers: BumperCfg[];
  wells?: WellCfg[];
  flippers: FlipperCfg[];
  zones: ZoneCfg[];
  launch: LaunchCfg;
  drainY?: number;
  author?: string;
  notes?: string;
}

export interface SimEvent {
  kind: string;
  x: number;
  y: number;
  value?: number;
  strength?: number;
  color?: string;
  label?: string;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  id: number;
  trail: number[];
  alive: boolean;
  stall: number;
  born: number;
}

export interface FlipperState {
  cfg: FlipperCfg;
  angle: number;
  omega: number;
  active: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export type Controller = 'flap' | 'ai' | 'human';
