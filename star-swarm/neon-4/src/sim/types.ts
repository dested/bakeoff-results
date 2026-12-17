export const WORLD_W = 1600;
export const WORLD_H = 900;
export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
export const UNIT_SPEED = 152;
export const MAX_UNITS = 16384;
export const MAX_SIDES = 6;

export type ControllerKind = 'human' | 'random' | 'easy' | 'medium' | 'hard';
export type AIKind = 'random' | 'easy' | 'medium' | 'hard';

export interface FactionPalette {
  id: number;
  name: string;
  hex: string;
  coreHex: string;
  glowHex: string;
  rgb: [number, number, number];
  coreRgb: [number, number, number];
  glowRgb: [number, number, number];
}

// Curated luminous palette: warm champagne gold, glacier cerulean, coral rose,
// celadon emerald, iris violet, apricot copper — high contrast and serene.
export const NEUTRAL_PALETTE: FactionPalette = {
  id: -1,
  name: 'Dormant',
  hex: '#9da9bf',
  coreHex: '#dde5f2',
  glowHex: '#5e6b82',
  rgb: [0.62, 0.67, 0.76],
  coreRgb: [0.87, 0.90, 0.96],
  glowRgb: [0.36, 0.42, 0.52],
};

export const FACTIONS: readonly FactionPalette[] = [
  {
    id: 0,
    name: 'Sol',
    hex: '#f5c767',
    coreHex: '#fff8e2',
    glowHex: '#d98c2b',
    rgb: [0.97, 0.79, 0.40],
    coreRgb: [1.0, 0.97, 0.89],
    glowRgb: [0.88, 0.54, 0.16],
  },
  {
    id: 1,
    name: 'Vela',
    hex: '#57d2eb',
    coreHex: '#e6fbff',
    glowHex: '#2189b5',
    rgb: [0.34, 0.83, 0.93],
    coreRgb: [0.90, 0.98, 1.0],
    glowRgb: [0.13, 0.54, 0.72],
  },
  {
    id: 2,
    name: 'Cygnus',
    hex: '#f06c86',
    coreHex: '#ffe9ef',
    glowHex: '#ba3454',
    rgb: [0.95, 0.42, 0.53],
    coreRgb: [1.0, 0.92, 0.94],
    glowRgb: [0.75, 0.20, 0.34],
  },
  {
    id: 3,
    name: 'Virgo',
    hex: '#5edba0',
    coreHex: '#e6fff3',
    glowHex: '#249964',
    rgb: [0.37, 0.86, 0.63],
    coreRgb: [0.90, 1.0, 0.95],
    glowRgb: [0.14, 0.61, 0.39],
  },
  {
    id: 4,
    name: 'Draco',
    hex: '#b685f7',
    coreHex: '#f3ebff',
    glowHex: '#7342c7',
    rgb: [0.72, 0.52, 0.98],
    coreRgb: [0.95, 0.92, 1.0],
    glowRgb: [0.46, 0.25, 0.79],
  },
  {
    id: 5,
    name: 'Cetus',
    hex: '#f29157',
    coreHex: '#fff1e6',
    glowHex: '#c4581d',
    rgb: [0.96, 0.57, 0.34],
    coreRgb: [1.0, 0.95, 0.90],
    glowRgb: [0.78, 0.34, 0.11],
  },
];

export function getPalette(owner: number): FactionPalette {
  if (owner < 0 || owner >= FACTIONS.length) return NEUTRAL_PALETTE;
  return FACTIONS[owner];
}

export interface StarTierSpec {
  tier: number;
  label: string;
  radius: number;
  prodRate: number; // units per second
  softCap: number;
  defaultNeutral: number;
}

export const STAR_TIERS: readonly StarTierSpec[] = [
  { tier: 0, label: 'Ember', radius: 17, prodRate: 5.5, softCap: 155, defaultNeutral: 24 },
  { tier: 1, label: 'Main', radius: 23, prodRate: 9.5, softCap: 265, defaultNeutral: 52 },
  { tier: 2, label: 'Beacon', radius: 30, prodRate: 15.0, softCap: 410, defaultNeutral: 96 },
  { tier: 3, label: 'Nexus', radius: 38, prodRate: 22.0, softCap: 600, defaultNeutral: 155 },
];

export interface StarDef {
  x: number;
  y: number;
  tier: number; // 0..3
  owner: number; // -1 neutral, 0..N-1 home star
  initialUnits: number;
}

export interface MapSpec {
  id: string;
  name: string;
  subtitle: string;
  handcrafted: boolean;
  minSides: number;
  maxSides: number;
  seed: number | string;
  stars: StarDef[];
}

export interface StarState {
  id: number;
  x: number;
  y: number;
  tier: number;
  radius: number;
  prodRate: number;
  softCap: number;
  owner: number; // -1 neutral, 0..N-1
  orbitCount: number;
  prodAccum: number;
  chirality: number; // +1 or -1
  contested: boolean;
  captureFlash: number; // 0..1 visual ripple timer
  captureColor: number;
  pulsePhase: number;
  recentThreat: number; // smoothed combat heat around star
}

export interface SparkEvent {
  x: number;
  y: number;
  ownerA: number;
  ownerB: number;
}

export interface LaunchEvent {
  side: number;
  fromId: number;
  toId: number;
  count: number;
  x: number;
  y: number;
}

export interface CaptureEvent {
  starId: number;
  prevOwner: number;
  newOwner: number;
  tier: number;
  x: number;
  y: number;
}

export interface SimCallbacks {
  onSpark?: (e: SparkEvent) => void;
  onLaunch?: (e: LaunchEvent) => void;
  onCapture?: (e: CaptureEvent) => void;
  onVictory?: (winner: number) => void;
}

export interface PlayResult {
  winner: number;
  seconds: number;
  orders: number;
  ordersBySide: number[];
}
