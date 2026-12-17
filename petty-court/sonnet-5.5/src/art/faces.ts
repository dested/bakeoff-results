// Face specs for every avatar in Pettifog. Pure data + tiny helpers: no React in here.
// Rendering lives in Avatar.tsx. `FaceSpec` is the *resting* face; moods override eyes/brows/mouth at draw time.
import type { PersonId } from '@/types';

export type HeadShape = 'round' | 'oval' | 'square' | 'heart';
export type HairStyle =
  | 'bald' | 'buzz' | 'short' | 'spiky' | 'swoop' | 'sidepart' | 'bob' | 'long'
  | 'puff' | 'bunBraids' | 'asym' | 'curly' | 'coils' | 'pony';
export type EyeStyle = 'dot' | 'big' | 'sparkle' | 'beady';
export type BrowStyle = 'soft' | 'thick' | 'thin' | 'bushy' | 'arch';
export type NoseStyle = 'dot' | 'button' | 'long' | 'round' | 'tiny';
export type MouthStyle = 'smile' | 'grin' | 'flat' | 'smirk' | 'cat' | 'rascal' | 'open';
export type TopStyle = 'tee' | 'hoodie' | 'blazer' | 'cardigan' | 'vest' | 'velvet' | 'denim' | 'stripe' | 'turtle' | 'sweater';
export type GlassesStyle = 'round' | 'square' | 'cat';
export type EarringStyle = 'stud' | 'hoop' | 'drop';
export type ClipStyle = 'flower' | 'star' | 'bar';

export interface FaceSpec {
  skin: string;
  head: HeadShape;
  hair: HairStyle;
  hairColor: string;
  /** second hair colour: dyed tips (asym) / bun tie etc. */
  hairTip?: string;
  eyes: EyeStyle;
  /** resting eyelid droop 0..1 (0.5 = half-lidded) */
  lids?: number;
  brows: BrowStyle;
  nose: NoseStyle;
  mouth: MouthStyle;
  /** mouth stays a flat line in EVERY mood (Otis) */
  deadpan?: boolean;
  blush?: boolean;
  freckles?: boolean;
  stubble?: boolean;
  mustache?: boolean;
  lashes?: boolean;
  /** lipstick colour for smile-type mouths */
  lips?: string;
  glasses?: GlassesStyle;
  glassColor?: string;
  earrings?: EarringStyle;
  earColor?: string;
  /** both ears get studs/cuffs in this colour (extra piercing detail) */
  multiStud?: boolean;
  hat?: 'beanie' | 'cap';
  hatColor?: string;
  headphones?: 'neck' | 'on';
  headphoneColor?: string;
  clip?: ClipStyle;
  clipColor?: string;
  pen?: boolean;
  piercing?: 'brow' | 'nose';
  top: TopStyle;
  topColor: string;
  /** collar / lapel / trim colour */
  accent: string;
  bowTie?: string;
  scarf?: string;
  crumbs?: boolean;
}

// ---------------------------------------------------------------- colour helpers
function hex(c: string): [number, number, number] {
  const h = c.replace('#', '');
  const n = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}
const h2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
/** linear mix of two #rrggbb colours (t=0 -> a, t=1 -> b) */
export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t);
}
/** warm darker version (skin shadow, hair lowlight, clothes shade) */
export const shade = (c: string, t = 0.2) => mix(c, '#3A1530', t);
/** lighter version (highlights) */
export const tint = (c: string, t = 0.3) => mix(c, '#FFFFFF', t);

// ---------------------------------------------------------------- palettes (also used by the "edit your face" UI)
export const SKIN_TONES = ['#FFDCBA', '#F6C294', '#E9A872', '#D69260', '#C98A56', '#A8683C', '#7C4A2A', '#5A3420'];
export const HAIR_COLORS = [
  '#241628', '#3A2218', '#5A3320', '#8B4A2B', '#B2763C', '#E2A83F', '#C8601F', '#CFCFD8',
  '#2FD0C0', '#FF6BA8', '#8E6BFF', '#7DDB3B',
];
export const HAIR_STYLES: HairStyle[] = [
  'short', 'spiky', 'swoop', 'sidepart', 'bob', 'long', 'puff', 'bunBraids', 'asym', 'curly', 'coils', 'pony', 'buzz', 'bald',
];
export const HEAD_SHAPES: HeadShape[] = ['round', 'oval', 'square', 'heart'];
export const TOP_COLORS = ['#FF7BAC', '#5B83FF', '#27C281', '#FFC83D', '#EF3E36', '#3CC8D4', '#C77DFF', '#FF9A3C', '#2F3B66', '#8B6FB3'];
export const TOP_STYLES: TopStyle[] = ['tee', 'hoodie', 'cardigan', 'blazer', 'vest', 'denim', 'stripe', 'sweater', 'turtle', 'velvet'];

// ---------------------------------------------------------------- the cast
const INK = '#1B1026';

export const FACES: Record<PersonId, FaceSpec> = {
  // The Prosecutor: round glasses, braided bun, navy blazer, pen behind the ear.
  mags: {
    skin: '#F6C294', head: 'oval', hair: 'bunBraids', hairColor: '#3A2218', hairTip: '#FF7BAC',
    eyes: 'dot', brows: 'thin', nose: 'button', mouth: 'smirk', lashes: true,
    glasses: 'round', glassColor: '#FFC83D', pen: true,
    top: 'blazer', topColor: '#2F3B66', accent: '#FFF1D6',
  },
  // The Fry Bandit: messy spikes, enormous grin, orange hoodie, a crumb.
  dev: {
    skin: '#B87444', head: 'round', hair: 'spiky', hairColor: '#241628',
    eyes: 'big', brows: 'thick', nose: 'round', mouth: 'grin', blush: true,
    top: 'hoodie', topColor: '#FF9A3C', accent: '#FFF1D6', crumbs: true,
  },
  // The Softie: honey bob, flower clip, blush, mint cardigan.
  juno: {
    skin: '#FFD6B8', head: 'heart', hair: 'bob', hairColor: '#E2A83F',
    eyes: 'dot', brows: 'soft', nose: 'tiny', mouth: 'cat', blush: true, lashes: true,
    clip: 'flower', clipColor: '#FF7BAC',
    top: 'cardigan', topColor: '#7BE0B4', accent: '#FF7BAC',
  },
  // The Pedant: ginger side part, square glasses, sweater vest, bow tie.
  tobe: {
    skin: '#F2B791', head: 'square', hair: 'sidepart', hairColor: '#C8601F',
    eyes: 'dot', brows: 'arch', nose: 'long', mouth: 'smile', freckles: true,
    glasses: 'square', glassColor: INK,
    top: 'vest', topColor: '#5B83FF', accent: '#FFFFFF', bowTie: '#EF3E36',
  },
  // The Drama: big puff, dramatic brows, gold hoops, velvet collar.
  roz: {
    skin: '#9A5F36', head: 'round', hair: 'puff', hairColor: '#2B1B2A',
    eyes: 'big', brows: 'arch', nose: 'button', mouth: 'smile', lips: '#EF3E36', lashes: true,
    earrings: 'hoop', earColor: '#FFC83D',
    top: 'velvet', topColor: '#8E1F5B', accent: '#5B1745',
  },
  // The Snack: beanie, half-lidded, plum hoodie, crumbs.
  cal: {
    skin: '#FFDCBA', head: 'round', hair: 'short', hairColor: '#B2763C',
    eyes: 'dot', lids: 0.55, brows: 'soft', nose: 'round', mouth: 'smile', blush: true,
    hat: 'beanie', hatColor: '#FFD23C',
    top: 'hoodie', topColor: '#8B6FB3', accent: '#FFF1D6', crumbs: true,
  },
  // The Receipts: long straight hair, statement earrings, sparkly eyes.
  pri: {
    skin: '#C98A56', head: 'oval', hair: 'long', hairColor: '#241628',
    eyes: 'sparkle', brows: 'arch', nose: 'tiny', mouth: 'smile', lashes: true, lips: '#FF5C8A',
    earrings: 'drop', earColor: '#3CC8D4',
    top: 'turtle', topColor: '#FF7BAC', accent: '#FF9CC4',
  },
  // The Deadpan: buzz cut, stubble + mustache, permanently flat, denim jacket.
  otis: {
    skin: '#7C4A2A', head: 'square', hair: 'buzz', hairColor: '#3A3040',
    eyes: 'beady', brows: 'thick', nose: 'round', mouth: 'flat', deadpan: true, stubble: true, mustache: true,
    top: 'denim', topColor: '#4F78B8', accent: '#7FA0D6',
  },
  // The Repeat Offender: messy short hair, headphones round the neck, rascal grin.
  nads: {
    skin: '#E9A872', head: 'heart', hair: 'swoop', hairColor: '#8B4A2B',
    eyes: 'dot', brows: 'soft', nose: 'button', mouth: 'rascal', freckles: true,
    headphones: 'neck', headphoneColor: '#FF6B5B',
    top: 'tee', topColor: '#1F8A70', accent: '#FFF1D6',
  },
  // The Wildcard: asymmetric lime cut, piercing, breton stripes.
  kit: {
    skin: '#FFE3CC', head: 'oval', hair: 'asym', hairColor: '#7DDB3B', hairTip: '#2FD0C0',
    eyes: 'dot', brows: 'thin', nose: 'dot', mouth: 'smirk', piercing: 'brow', multiStud: true, earColor: '#E8E8F0',
    top: 'stripe', topColor: '#FFFFFF', accent: '#2B2F5E',
  },
  // default player look (the app lets you edit it)
  you: {
    skin: '#E9A872', head: 'round', hair: 'short', hairColor: '#3A2218',
    eyes: 'dot', brows: 'soft', nose: 'button', mouth: 'smile', blush: true,
    top: 'tee', topColor: '#FFC83D', accent: '#FFF1D6',
  },
};

/** The bailiff's look (used by Judge.tsx). */
export const BAILIFF_FACE: FaceSpec = {
  skin: '#D69260', head: 'square', hair: 'buzz', hairColor: '#2A2128',
  eyes: 'dot', brows: 'thick', nose: 'round', mouth: 'flat', mustache: true,
  hat: 'cap', hatColor: '#2B3A6B',
  top: 'blazer', topColor: '#2B3A6B', accent: '#FFC83D',
};

// ---------------------------------------------------------------- random + "edit your face"
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hashStr(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(r: () => number, xs: readonly T[]): T {
  return xs[Math.floor(r() * xs.length) % xs.length];
}

const NATURAL_HAIR = HAIR_COLORS.slice(0, 8);
const EYES: EyeStyle[] = ['dot', 'dot', 'big', 'sparkle'];
const BROWS: BrowStyle[] = ['soft', 'thick', 'thin', 'arch'];
const NOSES: NoseStyle[] = ['dot', 'button', 'long', 'round', 'tiny'];
const MOUTHS: MouthStyle[] = ['smile', 'smile', 'grin', 'smirk', 'cat', 'open'];

/** Deterministic, pleasant random face. Same seed -> same face. */
export function makeFace(seed: string): FaceSpec {
  const r = rng(seed);
  const skin = pick(r, SKIN_TONES);
  const hair = pick(r, HAIR_STYLES.filter((h) => h !== 'bald'));
  const dyed = r() < 0.2;
  const hairColor = dyed ? pick(r, HAIR_COLORS.slice(8)) : pick(r, NATURAL_HAIR);
  const topColor = pick(r, TOP_COLORS);
  const top = pick(r, TOP_STYLES.filter((t) => t !== 'velvet'));
  const f: FaceSpec = {
    skin,
    head: pick(r, HEAD_SHAPES),
    hair,
    hairColor,
    eyes: pick(r, EYES),
    brows: pick(r, BROWS),
    nose: pick(r, NOSES),
    mouth: pick(r, MOUTHS),
    top,
    topColor,
    accent: top === 'stripe' ? '#2B2F5E' : '#FFF1D6',
    blush: r() < 0.4,
    freckles: r() < 0.2,
    lashes: r() < 0.3,
  };
  if (top === 'stripe') f.topColor = '#FFFFFF';
  if (r() < 0.28) {
    f.glasses = pick(r, ['round', 'square', 'cat'] as GlassesStyle[]);
    f.glassColor = pick(r, [INK, '#FFC83D', '#EF3E36', '#3CC8D4']);
  }
  if (r() < 0.25) {
    f.earrings = pick(r, ['stud', 'hoop', 'drop'] as EarringStyle[]);
    f.earColor = pick(r, ['#FFC83D', '#3CC8D4', '#FF7BAC']);
  }
  if (r() < 0.12 && hair !== 'puff') {
    f.hat = 'beanie';
    f.hatColor = pick(r, TOP_COLORS);
  }
  if (r() < 0.12) {
    f.clip = pick(r, ['flower', 'star', 'bar'] as ClipStyle[]);
    f.clipColor = pick(r, ['#FF7BAC', '#FFC83D', '#3CC8D4']);
  }
  if (r() < 0.1) f.stubble = true;
  if (hair === 'bunBraids') f.hairTip = pick(r, ['#FF7BAC', '#FFC83D', '#3CC8D4']);
  if (hair === 'asym') f.hairTip = pick(r, ['#FF6BA8', '#2FD0C0', '#8E6BFF']);
  return f;
}

function cycle<T>(xs: readonly T[], cur: T | undefined, by = 1): T {
  const i = cur === undefined ? -1 : xs.indexOf(cur);
  return xs[(((i < 0 ? -1 : i) + by) % xs.length + xs.length) % xs.length];
}

const MUTATORS: ((f: FaceSpec, round: number) => FaceSpec)[] = [
  (f) => ({ ...f, hair: cycle(HAIR_STYLES, f.hair), hat: f.hat === 'cap' ? undefined : f.hat }),
  (f) => ({ ...f, skin: cycle(SKIN_TONES, f.skin) }),
  (f) => ({ ...f, hairColor: cycle(HAIR_COLORS, f.hairColor) }),
  (f) => ({ ...f, top: cycle(TOP_STYLES, f.top), accent: f.top === 'stripe' ? '#FFF1D6' : f.accent, topColor: f.top === 'stripe' ? '#FF7BAC' : f.topColor }),
  (f) => ({ ...f, glasses: f.glasses ? (f.glasses === 'cat' ? undefined : cycle(['round', 'square', 'cat'] as GlassesStyle[], f.glasses)) : 'round', glassColor: f.glassColor ?? INK }),
  (f) => ({ ...f, topColor: f.top === 'stripe' ? f.topColor : cycle(TOP_COLORS, f.topColor) }),
  (f) => ({ ...f, head: cycle(HEAD_SHAPES, f.head) }),
  (f) => ({ ...f, eyes: cycle(['dot', 'big', 'sparkle'] as EyeStyle[], f.eyes), brows: cycle(BROWS, f.brows) }),
  (f) => ({ ...f, mouth: cycle(['smile', 'grin', 'smirk', 'cat', 'open', 'rascal'] as MouthStyle[], f.mouth), deadpan: false }),
  (f) => ({ ...f, earrings: f.earrings ? (f.earrings === 'drop' ? undefined : cycle(['stud', 'hoop', 'drop'] as EarringStyle[], f.earrings)) : 'stud', earColor: f.earColor ?? '#FFC83D' }),
  (f) => ({ ...f, nose: cycle(NOSES, f.nose), freckles: !f.freckles }),
  (f) => ({ ...f, blush: !f.blush, hat: f.hat ? undefined : 'beanie', hatColor: f.hatColor ?? '#FF7BAC' }),
];

/** One tap of "edit your face": each step changes a different feature, cycling through the options. */
export function mutateFace(f: FaceSpec, step: number): FaceSpec {
  const n = MUTATORS.length;
  const i = ((step % n) + n) % n;
  return MUTATORS[i](f, Math.floor(step / n));
}
