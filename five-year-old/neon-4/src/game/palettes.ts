import type {
  CapeId,
  CoatColorId,
  GlassesId,
  HatId,
  HornStyleId,
  IngredientId,
  ManeColorId,
  PatternId,
  TreatId,
  WingId,
} from '../types';
import { lerp } from '../prng';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToCss(c: RGB, alpha: number = 1): string {
  const r = Math.round(c.r);
  const g = Math.round(c.g);
  const b = Math.round(c.b);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

export function lerpColor(hexA: string, hexB: string, t: number, alpha: number = 1): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToCss(
    {
      r: lerp(a.r, b.r, t),
      g: lerp(a.g, b.g, t),
      b: lerp(a.b, b.b, t),
    },
    alpha
  );
}

// Storybook Outline Ink (warm plum-cocoa, never harsh black!)
export const INK_COLOR = '#5a3b5c';
export const SOFT_SHADOW = 'rgba(78, 48, 96, 0.16)';

export const RAINBOW_BANDS = [
  '#ff6b9d', // strawberry rose
  '#ff9f68', // apricot coral
  '#ffe169', // buttercup sunshine
  '#7be495', // meadow mint
  '#6bcbfa', // sky cerulean
  '#b48cff', // lavender dream
];

export interface SkyPalette {
  top: string;
  mid: string;
  horizon: string;
  cloudFill: string;
  cloudShade: string;
  hillBack: string;
  hillMid: string;
  hillFront: string;
  hillFrontDeep: string;
  waterTop: string;
  waterBot: string;
  sunColor: string;
  sunGlow: string;
}

// 4 rich painted storybook times of day: Morning -> Afternoon -> Sunset -> Starlight Twilight
export const SKY_KEYFRAMES: SkyPalette[] = [
  {
    // 0: Morning Meadow
    top: '#7ecbff',
    mid: '#b8e8ff',
    horizon: '#fff3d6',
    cloudFill: '#fffdf9',
    cloudShade: '#e3e2f7',
    hillBack: '#9be0b5',
    hillMid: '#7fd69d',
    hillFront: '#92e087',
    hillFrontDeep: '#6ec473',
    waterTop: '#8be2ff',
    waterBot: '#5ec0f2',
    sunColor: '#ffe978',
    sunGlow: '#fff4b3',
  },
  {
    // 1: Golden Sunbeam Afternoon
    top: '#6ac4f7',
    mid: '#b8f0e8',
    horizon: '#ffe5bd',
    cloudFill: '#fff9ef',
    cloudShade: '#f5d4db',
    hillBack: '#8ed6ad',
    hillMid: '#78cc8e',
    hillFront: '#a6df7b',
    hillFrontDeep: '#77bc64',
    waterTop: '#7fdff5',
    waterBot: '#4daee0',
    sunColor: '#ffd95e',
    sunGlow: '#ffe896',
  },
  {
    // 2: Cotton-Candy Sunset
    top: '#7c6ec9',
    mid: '#e693c2',
    horizon: '#ffcca1',
    cloudFill: '#ffe7dc',
    cloudShade: '#c98bb8',
    hillBack: '#8b83bd',
    hillMid: '#798b9e',
    hillFront: '#7cb585',
    hillFrontDeep: '#568d6c',
    waterTop: '#f5b0d0',
    waterBot: '#8b85d6',
    sunColor: '#ffb16b',
    sunGlow: '#ffd4a3',
  },
  {
    // 3: Starlight Lullaby Twilight
    top: '#24235e',
    mid: '#3e3d87',
    horizon: '#7566b0',
    cloudFill: '#9a8fd1',
    cloudShade: '#5d5494',
    hillBack: '#464d85',
    hillMid: '#3a5378',
    hillFront: '#41697a',
    hillFrontDeep: '#2d4d61',
    waterTop: '#565ba3',
    waterBot: '#2d3373',
    sunColor: '#fff6c7',
    sunGlow: '#d7ddff',
  },
];

export function sampleSkyPalette(dayTime: number): SkyPalette {
  const t = Math.max(0, Math.min(1, dayTime)) * (SKY_KEYFRAMES.length - 1);
  const idx = Math.min(SKY_KEYFRAMES.length - 2, Math.floor(t));
  const frac = t - idx;
  const a = SKY_KEYFRAMES[idx];
  const b = SKY_KEYFRAMES[idx + 1];
  return {
    top: lerpColor(a.top, b.top, frac),
    mid: lerpColor(a.mid, b.mid, frac),
    horizon: lerpColor(a.horizon, b.horizon, frac),
    cloudFill: lerpColor(a.cloudFill, b.cloudFill, frac),
    cloudShade: lerpColor(a.cloudShade, b.cloudShade, frac),
    hillBack: lerpColor(a.hillBack, b.hillBack, frac),
    hillMid: lerpColor(a.hillMid, b.hillMid, frac),
    hillFront: lerpColor(a.hillFront, b.hillFront, frac),
    hillFrontDeep: lerpColor(a.hillFrontDeep, b.hillFrontDeep, frac),
    waterTop: lerpColor(a.waterTop, b.waterTop, frac),
    waterBot: lerpColor(a.waterBot, b.waterBot, frac),
    sunColor: lerpColor(a.sunColor, b.sunColor, frac),
    sunGlow: lerpColor(a.sunGlow, b.sunGlow, frac),
  };
}

export const COAT_PALETTES: Record<
  CoatColorId,
  { main: string; shade: string; belly: string; hoof: string; cheek: string }
> = {
  cream: { main: '#fff9f0', shade: '#f0dfcf', belly: '#ffffff', hoof: '#f2b8d4', cheek: '#ff9ebb' },
  cottonpink: { main: '#ffd6ea', shade: '#f0a6cb', belly: '#fff0f7', hoof: '#c48cf0', cheek: '#ff78a8' },
  lavender: { main: '#e4d4ff', shade: '#c2a6f2', belly: '#f5eeff', hoof: '#ff9ed2', cheek: '#ff96c5' },
  sky: { main: '#d2f0ff', shade: '#9fd6f7', belly: '#effaff', hoof: '#ffd27d', cheek: '#ff9ec2' },
  mint: { main: '#d4fae8', shade: '#9be3c2', belly: '#f0fff8', hoof: '#ffa8cc', cheek: '#ff9ab8' },
  butter: { main: '#fff3ba', shade: '#f5d97a', belly: '#fffbe6', hoof: '#ff9eb8', cheek: '#ff8da6' },
  peach: { main: '#ffdfd0', shade: '#f5b79c', belly: '#fff4ee', hoof: '#c79cf2', cheek: '#ff809a' },
  galaxy: { main: '#7b6ad6', shade: '#5443a8', belly: '#b5a6ff', hoof: '#ffdf78', cheek: '#ff8ec7' },
};

export const MANE_PALETTES: Record<ManeColorId, string[]> = {
  rainbow: ['#ff6fa8', '#ffa86b', '#ffe570', '#7ee6a0', '#70cfff', '#bc94ff'],
  berry: ['#ff5e9c', '#ff94c2', '#c875ff', '#ffbedb'],
  cotton: ['#ffaad4', '#a8e4ff', '#ffe999', '#d6baff'],
  ocean: ['#5cd1ff', '#7bf0d8', '#8ba8ff', '#ccfaff'],
  sunset: ['#ff6e8a', '#ffa46b', '#ffe078', '#e38cff'],
  gold: ['#ffe87a', '#ffc95c', '#fff7ba', '#ffa86e'],
  galaxy: ['#5647ba', '#a26bff', '#ff75c3', '#6ce5ff'],
};

export const COAT_LIST: CoatColorId[] = [
  'cream',
  'cottonpink',
  'lavender',
  'sky',
  'mint',
  'butter',
  'peach',
  'galaxy',
];

export const MANE_LIST: ManeColorId[] = [
  'rainbow',
  'berry',
  'cotton',
  'ocean',
  'sunset',
  'gold',
  'galaxy',
];

export const PATTERN_LIST: PatternId[] = ['solid', 'stars', 'hearts', 'dots', 'rainbow', 'galaxy'];
export const HORN_LIST: HornStyleId[] = ['classic', 'crystal', 'candycane', 'icecream', 'flower'];
export const HAT_LIST: HatId[] = [
  'none',
  'crown',
  'tiara',
  'frog',
  'cupcake',
  'ducky',
  'poopcrown',
  'flower',
  'wizard',
  'bow',
];
export const WING_LIST: WingId[] = ['none', 'pegasus', 'butterfly', 'fairy', 'rainbow'];
export const GLASSES_LIST: GlassesId[] = ['none', 'stars', 'hearts', 'rainbow', 'round'];
export const CAPE_LIST: CapeId[] = ['none', 'royal', 'starry', 'rainbow', 'tutu'];

export const TREAT_LIST: TreatId[] = [
  'bean',
  'soapberry',
  'chili',
  'soda',
  'cupcake',
  'giggleberry',
  'icecream',
  'crownapple',
  'marshmallow',
  'mooncookie',
];

export const INGREDIENT_LIST: IngredientId[] = [
  'rainbowDrop',
  'soapBubble',
  'chiliBean',
  'glitterStar',
  'giggleBerry',
  'cloudFluff',
  'musicNote',
  'crownJewel',
];

export const INGREDIENT_COLORS: Record<IngredientId, string> = {
  rainbowDrop: '#ff7ec3',
  soapBubble: '#7de3ff',
  chiliBean: '#ff6b57',
  glitterStar: '#ffe36b',
  giggleBerry: '#c77dff',
  cloudFluff: '#ffffff',
  musicNote: '#6ef2b8',
  crownJewel: '#ffbe47',
};
