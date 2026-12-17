export type Seed = number | string;

export type ColorKey = 'primary' | 'secondary' | 'accent' | 'danger' | 'white' | 'wall';
export type BallState = 'ready' | 'inPlay' | 'saucer' | 'drained';

export interface ThemeColors {
  bgTop: string;
  bgBottom: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  secondary: string;
  accent: string;
  danger: string;
  wall: string;
  wallGlow: string;
  text: string;
  muted: string;
  panel: string;
  panelBorder: string;
  ball: string;
}

export interface ThemeConfig {
  art: 'synthwave' | 'abyss' | 'solar' | 'custom';
  tagline?: string;
  emblem?: string;
  colors: ThemeColors;
  music?: {
    bpm?: number;
    root?: number;
    mode?: 'minor' | 'major';
  };
}

export interface PhysicsConfig {
  gravity: number;
  drag: number;
  maxSpeed: number;
  ballRadius: number;
  wallBounce: number;
  bumperBounce: number;
  slingBounce: number;
  flipperBounce: number;
  flipperUpSpeed: number;
  flipperDownSpeed: number;
  launchSpeed: number;
  launchJitter: number;
  nextBallDelay: number;
  ballSearchDelay: number;
}

export interface BumperElement {
  type: 'bumper';
  id?: string;
  x: number;
  y: number;
  r?: number;
  label?: string;
  color?: ColorKey;
  points?: number;
  kick?: number;
  bounce?: number;
}

export interface PostElement {
  type: 'post';
  x: number;
  y: number;
  r?: number;
  color?: ColorKey;
  bounce?: number;
}

export interface SlingshotElement {
  type: 'slingshot';
  face: [[number, number], [number, number]];
  back: [number, number];
  kick?: number;
  points?: number;
  color?: ColorKey;
}

export interface DropTargetElement {
  type: 'dropTarget';
  x: number;
  y: number;
  angle?: number;
  length?: number;
  thickness?: number;
  bank?: string;
  points?: number;
  color?: ColorKey;
  label?: string;
}

export interface StandupElement {
  type: 'standup';
  x: number;
  y: number;
  angle?: number;
  length?: number;
  thickness?: number;
  points?: number;
  color?: ColorKey;
  label?: string;
}

export interface SpinnerElement {
  type: 'spinner';
  x: number;
  y: number;
  angle?: number;
  width?: number;
  points?: number;
  color?: ColorKey;
  label?: string;
}

export interface LaneElement {
  type: 'lane';
  x: number;
  y: number;
  r?: number;
  points?: number;
  color?: ColorKey;
  label?: string;
}

export interface SaucerElement {
  type: 'saucer';
  id?: string;
  x: number;
  y: number;
  r?: number;
  hold?: number;
  points?: number;
  ejectAngle?: number;
  ejectSpeed?: number;
  jackpotEvery?: number;
  jackpot?: number;
  color?: ColorKey;
  label?: string;
}

export interface WallElement {
  type: 'wall';
  id?: string;
  points: [number, number][];
  color?: ColorKey;
  style?: 'neon' | 'rubber' | 'metal';
  thickness?: number;
  bounce?: number;
}

export type TableElement =
  | BumperElement
  | PostElement
  | SlingshotElement
  | DropTargetElement
  | StandupElement
  | SpinnerElement
  | LaneElement
  | SaucerElement
  | WallElement;

export interface TableConfig {
  schema?: number;
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  theme: ThemeConfig;
  physics?: Partial<PhysicsConfig>;
  elements: TableElement[];
}

export interface TableMeta {
  id: string;
  name: string;
  tagline: string;
  builtIn: boolean;
}

export const DEFAULT_PHYSICS: PhysicsConfig = {
  gravity: 1500,
  drag: 0.16,
  maxSpeed: 3000,
  ballRadius: 12.5,
  wallBounce: 0.38,
  bumperBounce: 0.55,
  slingBounce: 0.42,
  flipperBounce: 0.48,
  flipperUpSpeed: 34,
  flipperDownSpeed: 18,
  launchSpeed: 2740,
  launchJitter: 38,
  nextBallDelay: 1.35,
  ballSearchDelay: 6,
};

export const DEFAULT_THEME: ThemeConfig = {
  art: 'synthwave',
  tagline: 'A neon pinball dream',
  colors: {
    bgTop: '#090516',
    bgBottom: '#1a0a2e',
    surface: '#150b2e',
    surfaceAlt: '#24104a',
    primary: '#ff2bd6',
    secondary: '#21e6ff',
    accent: '#ffe45c',
    danger: '#ff4d6d',
    wall: '#7cf7ff',
    wallGlow: '#26c9ff',
    text: '#f7f1ff',
    muted: '#a695c9',
    panel: '#0d0820',
    panelBorder: '#3b2268',
    ball: '#e9eefb',
  },
};
