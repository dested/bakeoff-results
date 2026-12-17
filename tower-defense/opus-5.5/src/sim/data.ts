import type { EnemyKind, TowerKind } from './kinds';

export const TICK = 1 / 30;
export const NIGHTS = 30;
export const START_SUGAR = 230;
export const START_LIVES = 20;
export const SELL_BACK = 0.7;

// ───────────────────────────── towers

export interface UpgradeDef { id: string; name: string; cost: number; text: string }
export interface TowerDef {
  id: TowerKind; name: string; cost: number; range: number;
  air: boolean; ground: boolean; role: string; text: string; key: string;
  a: [UpgradeDef, UpgradeDef]; b: [UpgradeDef, UpgradeDef];
}

export const TOWERS: TowerDef[] = [
  {
    id: 'pepper', name: 'Pepper Mill', cost: 60, range: 3.0, air: true, ground: true, key: '1',
    role: 'Quick single shots',
    text: 'Cracks corns at one pest at a time, ground or air. Many small hits: good at breaking shells, useless against armour.',
    a: [
      { id: 'coarse', name: 'Coarse Grind', cost: 75, text: 'Fires a fan of 5 corns that spreads over everything in front of it.' },
      { id: 'ricochet', name: 'Ricochet', cost: 170, text: 'Every corn that hits bounces on to another pest nearby.' },
    ],
    b: [
      { id: 'longpepper', name: 'Long Pepper', cost: 100, text: 'One heavy shot every 2 s at the toughest pest, almost twice the reach. Punches through half of any armour.' },
      { id: 'sneeze', name: 'Sneezing Powder', cost: 190, text: 'Hits stun for a moment, and hit Pickled pests twice as hard.' },
    ],
  },
  {
    id: 'honey', name: 'Honey Pot', cost: 70, range: 1.7, air: false, ground: true, key: '2',
    role: 'Slows the trail',
    text: 'Coats the trail. Walkers turn Sticky and move 40% slower. No damage of its own. Mice cannot resist it.',
    a: [
      { id: 'comb', name: 'Wax Comb', cost: 100, text: 'Every 3 s seals the toughest pest in wax: it stops dead for 2 s and takes 40% more damage.' },
      { id: 'amber', name: 'Amber', cost: 190, text: 'Seals three at once, and the seal shatters for a fifth of the health they have left.' },
    ],
    b: [
      { id: 'flypaper', name: 'Flypaper', cost: 90, text: 'Catches flyers too. They drop to the table, where ground-only jars can reach them.' },
      { id: 'royal', name: 'Royal Jelly', cost: 170, text: 'Sticky lasts 4 s longer and spreads to every pest that touches a Sticky one.' },
    ],
  },
  {
    id: 'brine', name: 'Brine Crock', cost: 85, range: 2.0, air: false, ground: true, key: '3',
    role: 'Splashes all round',
    text: 'Sloshes over every walker near it. Salted pests take 15% more damage and cannot heal. Murder on slugs. Puts fires out.',
    a: [
      { id: 'crystal', name: 'Salt Crust', cost: 95, text: 'Grows sharp crystals on the trail, up to 5, that wait for the next pest to step on them.' },
      { id: 'shatter', name: 'Fleur de Sel', cost: 170, text: 'Holds 8 crystals, and each one shatters over everything close by.' },
    ],
    b: [
      { id: 'cold', name: 'Cold Brine', cost: 100, text: 'Salted pests are 20% slower and cannot sprint, web, breed or squeal.' },
      { id: 'cure', name: 'Deep Cure', cost: 190, text: 'Salt never wears off and builds up five deep: 12% more damage for each layer.' },
    ],
  },
  {
    id: 'candle', name: 'Beeswax Candle', cost: 90, range: 2.5, air: true, ground: true, key: '4',
    role: 'Light and warmth',
    text: 'Shows what hides in the dark. Jars standing next to it work 20% faster. Moths fly to it and put it out.',
    a: [
      { id: 'hearth', name: 'Hearth', cost: 120, text: 'Warms jars two cells away, and makes them work 40% faster.' },
      { id: 'bain', name: 'Bain-marie', cost: 200, text: 'Pickle, Caramel and Froth that happen in its light are twice as strong.' },
    ],
    b: [
      { id: 'lantern', name: 'Storm Lantern', cost: 110, text: 'Lights far more of the table, lit pests take 10% more damage, and moths burn on the glass.' },
      { id: 'lens', name: 'Burning Glass', cost: 240, text: 'Bends its light into a hot beam that ignores armour and sets pests alight, in the air too.' },
    ],
  },
  {
    id: 'fizz', name: 'Ginger Beer', cost: 100, range: 2.6, air: true, ground: true, key: '5',
    role: 'Pops under pressure',
    text: 'Pressure builds while nothing is in reach, then the cork goes. The longer the wait, the bigger the blast.',
    a: [
      { id: 'shaken', name: 'Shaken', cost: 120, text: 'The cork skips from pest to pest, one more for every 2 of pressure, instead of one blast.' },
      { id: 'case', name: 'Case Lot', cost: 190, text: 'When it pops, every other Ginger Beer within reach goes off at the same target.' },
    ],
    b: [
      { id: 'cellared', name: 'Cellared', cost: 130, text: 'Waits for full pressure, then a huge blast that throws pests back down the trail.' },
      { id: 'vintage', name: 'Vintage', cost: 180, text: 'Every night it stands adds 1 to its full pressure for good, up to 14 more, and it fills as fast as ever. Plant early.' },
    ],
  },
  {
    id: 'koji', name: 'Koji Tray', cost: 110, range: 2.4, air: true, ground: true, key: '6',
    role: 'Turns kills into sugar',
    text: 'Pests that die near it are worth 50% more sugar. One tray counts per kill.',
    a: [
      { id: 'amazake', name: 'Amazake', cost: 90, text: 'After each night pays 10% of the sugar you saved, up to 45 a tray.' },
      { id: 'tonic', name: 'Tonic', cost: 220, text: 'The Mother heals 1 life after every night when nothing got through. One tray is enough.' },
    ],
    b: [
      { id: 'bloom', name: 'Bloom', cost: 130, text: 'Pests that die near it burst into spores: 12% of their full health to everything close, through armour.' },
      { id: 'red', name: 'Red Koji', cost: 210, text: 'Each death near it makes the jars beside it 0.5% stronger for good, up to 50%.' },
    ],
  },
  {
    id: 'vinegar', name: 'Vinegar Carboy', cost: 120, range: 2.5, air: false, ground: true, key: '7',
    role: 'Eats armour',
    text: 'A steady stream on one walker. Dissolves armour for good and leaves it Soured, so slugs cannot heal. Cannot reach flyers.',
    a: [
      { id: 'mist', name: 'Atomiser', cost: 130, text: 'Sprays a cone of mist that hits everything in it, flyers too.' },
      { id: 'fog', name: 'Fog Bank', cost: 220, text: 'The mist hangs over the trail as sour clouds that keep working.' },
    ],
    b: [
      { id: 'balsamic', name: 'Balsamic', cost: 140, text: 'Thicker the longer it stays on one pest: up to 5 times the damage after 4 s.' },
      { id: 'reduction', name: 'Reduction', cost: 250, text: 'Keeps its thickness when the target dies, and adds 1.2% of full health a second.' },
    ],
  },
  {
    id: 'chili', name: 'Chili Mortar', cost: 140, range: 4.2, air: false, ground: true, key: '8',
    role: 'Lobs burning oil',
    text: 'Slow, long reach, splashes and burns a crowd. Cannot hit flyers or anything right beside it.',
    a: [
      { id: 'crisp', name: 'Chili Crisp', cost: 140, text: 'Each lob leaves a slick of burning oil on the trail for 4 s.' },
      { id: 'scorpion', name: 'Scorpion', cost: 240, text: 'Burning pests burst when they die and set their neighbours alight.' },
    ],
    b: [
      { id: 'breath', name: "Dragon's Breath", cost: 140, text: 'Stops lobbing and breathes a short cone of fire, at flyers too.' },
      { id: 'flashpoint', name: 'Flash Point', cost: 230, text: 'Its fire stacks: up to 6 burns at once on the same pest.' },
    ],
  },
];
export const TOWER: Record<TowerKind, TowerDef> = Object.fromEntries(TOWERS.map(t => [t.id, t])) as any;

export function rangeOf(kind: TowerKind, branch: '' | 'a' | 'b', level: number): number {
  if (kind === 'pepper' && branch === 'b') return 5.4;
  if (kind === 'pepper' && branch === 'a') return 2.9;
  if (kind === 'honey' && branch === 'b') return 2.1;
  if (kind === 'candle' && branch === 'b') return 3.7;
  if (kind === 'chili' && branch === 'b') return 2.3;
  if (kind === 'fizz' && branch === 'b') return 3.0;
  return TOWER[kind].range;
}
export function hitsAir(kind: TowerKind, branch: '' | 'a' | 'b'): boolean {
  if (kind === 'honey') return branch === 'b';
  if (kind === 'vinegar') return branch === 'a';
  if (kind === 'chili') return branch === 'b';
  return TOWER[kind].air;
}
export const MINRANGE = 1.15; // chili mortar

// ───────────────────────────── pests

export interface EnemyDef {
  id: EnemyKind; name: string; plural: string; hp: number; speed: number; armour: number; bounty: number; bite: number;
  air: boolean; radius: number; boss?: boolean; elite?: boolean;
  trait: string; tip: string;
}
const E = (id: EnemyKind, name: string, plural: string, hp: number, speed: number, armour: number, bounty: number, bite: number, radius: number, trait: string, tip: string, x: Partial<EnemyDef> = {}): EnemyDef =>
  ({ id, name, plural, hp, speed, armour, bounty, bite, air: false, radius, trait, tip, ...x });

export const ENEMY: Record<EnemyKind, EnemyDef> = {
  ant: E('ant', 'Ant', 'Ants', 44, 1.15, 0, 6, 1, 0.24, 'Marches in a line.', 'Anything works.'),
  mite: E('mite', 'Mite', 'Mites', 15, 1.45, 0, 1.6, 1, 0.12, 'Comes in dozens.', 'One shot at a time is not enough. Splash them.'),
  fly: E('fly', 'Fruit Fly', 'Fruit Flies', 30, 1.55, 0, 4, 1, 0.18, 'Flies straight over the table.', 'Pepper, Ginger Beer, Mist and Flypaper reach it.', { air: true }),
  weevil: E('weevil', 'Weevil', 'Weevils', 95, 0.85, 7, 12, 2, 0.28, 'Armour takes 7 off every hit.', 'Small hits bounce off. Dissolve it with vinegar, or hit hard.'),
  slug: E('slug', 'Slug', 'Slugs', 330, 0.55, 0, 22, 3, 0.4, 'Regrows 4% of its health a second. Too wet to burn, and honey does nothing.', 'Salt or vinegar stops the healing. Salt also hurts it four times as much.'),
  moth: E('moth', 'Moth', 'Moths', 130, 1.1, 0, 11, 2, 0.32, 'Flies to the nearest candle and puts it out.', 'A candle buys time. A Storm Lantern kills it.', { air: true }),
  roach: E('roach', 'Cockroach', 'Cockroaches', 135, 1.3, 0, 13, 2, 0.32, 'No jar can aim at it in the dark. Sprints when hurt. Shrugs off half of fire and acid.', 'Light it with a candle, or get anything on it: brine, honey, a splash.'),
  pillbug: E('pillbug', 'Pill Bug', 'Pill Bugs', 110, 1.6, 0, 13, 2, 0.28, 'Rolled up it ignores everything until hit 14 times.', 'Many quick hits crack it. One big hit is wasted.'),
  puffball: E('puffball', 'Puffball', 'Puffballs', 190, 0.75, 0, 12, 2, 0.32, 'Bursts into 5 spores when it dies.', 'Dies clean if it is burning or Pickled.'),
  spore: E('spore', 'Spore', 'Spores', 30, 1.35, 0, 1, 1, 0.12, 'Floats out of a puffball.', 'Splash them.'),
  spider: E('spider', 'Spider', 'Spiders', 620, 0.75, 2, 45, 5, 0.48, 'Webs the nearest jar shut for 6 s. Walks on honey.', 'Do not rely on one jar. Cold Brine stops the webs.', { elite: true }),
  queen: E('queen', 'Ant Queen', 'Ant Queens', 1250, 0.5, 2, 80, 6, 0.5, 'Breeds ants as she walks and drives them faster.', 'Kill her early on the trail, or Cold Brine her.', { elite: true }),
  mouse: E('mouse', 'Mouse', 'Mice', 1150, 0.72, 0, 120, 10, 0.7, 'Huge. Stops to lick every honey pot dry.', 'Use the honey as bait and hit it while it eats.', { boss: true }),
  rat: E('rat', 'The Rat', 'Rats', 3100, 0.52, 4, 400, 20, 1.0, 'Squeals when hurt: the cellar answers.', 'Everything you have. Pickle it.', { boss: true }),
};

// hp multiplier by night
export function hpMul(w: number): number {
  const k = w - 1;
  return 1 + 0.045 * k + 0.0056 * k * k + (w > 18 ? 0.052 * (w - 18) * (w - 18) : 0);
}
export function bountyMul(w: number): number { return w < 11 ? 1 : w < 21 ? 0.85 : 0.75; }
export function nightBonus(w: number): number { return 24 + 3 * w; }

// ───────────────────────────── nights
// [kind, count, gap s, start s, route] route 0 = door, 1 = crack in the wall; flyers always take the draught.
export type Group = [EnemyKind, number, number, number, (0 | 1)?];
export const NIGHT: { name: string; g: Group[] }[] = [
  { name: 'Scouts', g: [['ant', 8, 1.2, 0]] },
  { name: 'The word spreads', g: [['ant', 13, 0.9, 0]] },
  { name: 'Dust that moves', g: [['mite', 18, 0.3, 0], ['ant', 8, 0.9, 7]] },
  { name: 'Draught', g: [['fly', 10, 0.8, 0], ['ant', 6, 1.0, 6]] },
  { name: 'Hard backs', g: [['ant', 10, 0.8, 0], ['weevil', 4, 1.8, 6]] },
  { name: 'Flour mites', g: [['mite', 40, 0.22, 0], ['ant', 8, 0.8, 9]] },
  { name: 'Rice weevils', g: [['weevil', 9, 1.3, 0], ['fly', 8, 0.6, 8]] },
  { name: 'Silver trails', g: [['slug', 2, 5, 0], ['ant', 16, 0.6, 4]] },
  { name: 'Marbles', g: [['pillbug', 5, 2.0, 0], ['mite', 26, 0.22, 9]] },
  { name: 'The mouse', g: [['ant', 12, 0.7, 0], ['mouse', 1, 1, 7], ['fly', 10, 0.6, 12]] },
  { name: 'Lights out', g: [['roach', 7, 1.3, 0], ['mite', 24, 0.22, 8]] },
  { name: 'A crack in the wall', g: [['ant', 14, 0.6, 0, 0], ['ant', 12, 0.7, 4, 1], ['weevil', 6, 1.2, 9, 1]] },
  { name: 'Wings', g: [['moth', 3, 2.4, 0], ['fly', 13, 0.6, 5], ['ant', 12, 0.7, 9]] },
  { name: 'Blue mould', g: [['puffball', 8, 1.4, 0], ['weevil', 8, 1.1, 7], ['pillbug', 4, 1.6, 9], ['puffball', 2, 2, 12, 1]] },
  { name: 'Her Majesty', g: [['queen', 1, 1, 0], ['slug', 2, 3.0, 5, 1], ['pillbug', 4, 1.5, 9], ['fly', 12, 0.5, 13], ['roach', 5, 1.3, 15]] },
  { name: 'Rolling in the dark', g: [['pillbug', 9, 1.1, 0], ['roach', 9, 1.0, 6, 1]] },
  { name: 'Silk', g: [['spider', 2, 6, 0], ['mite', 60, 0.14, 5], ['moth', 6, 1.2, 14]] },
  { name: 'Wet boards', g: [['slug', 7, 1.9, 0], ['slug', 3, 2.4, 7, 1], ['fly', 22, 0.3, 11]] },
  { name: 'Iron backs', g: [['weevil', 20, 0.7, 0], ['weevil', 8, 1.0, 9, 1], ['puffball', 5, 1.2, 15]] },
  { name: 'Two mice', g: [['mouse', 1, 1, 0, 0], ['mouse', 1, 1, 13, 1], ['ant', 34, 0.3, 3], ['roach', 9, 0.8, 16]] },
  { name: 'Under the skirting', g: [['roach', 19, 0.5, 0, 0], ['roach', 11, 0.8, 7, 1], ['moth', 8, 0.9, 13]] },
  { name: 'Spore fall', g: [['puffball', 15, 0.8, 0], ['pillbug', 8, 1.0, 6, 1], ['fly', 24, 0.28, 14]] },
  { name: 'Webbed', g: [['spider', 2, 5, 0, 0], ['spider', 2, 5, 9, 1], ['slug', 7, 1.5, 4], ['mite', 50, 0.14, 13, 1]] },
  { name: 'Dust storm', g: [['moth', 12, 0.8, 0], ['mite', 90, 0.11, 3], ['fly', 26, 0.25, 12]] },
  { name: 'Sisters', g: [['queen', 1, 1, 0, 0], ['queen', 1, 1, 6, 1], ['weevil', 18, 0.6, 8], ['roach', 10, 0.7, 18, 1]] },
  { name: 'Salt weather', g: [['slug', 9, 1.3, 0], ['slug', 4, 2.0, 5, 1], ['pillbug', 14, 0.6, 10]] },
  { name: 'Everything that crawls', g: [['spider', 3, 4, 0], ['puffball', 12, 0.8, 4, 1], ['weevil', 18, 0.5, 10], ['roach', 14, 0.6, 17]] },
  { name: 'Everything that flies', g: [['fly', 48, 0.24, 0], ['moth', 14, 0.8, 4], ['ant', 30, 0.3, 10, 1], ['fly', 24, 0.24, 19]] },
  { name: 'Three blind mice', g: [['mouse', 1, 1, 0, 0], ['mouse', 1, 1, 7, 1], ['mouse', 1, 1, 15, 0], ['pillbug', 12, 0.6, 5], ['weevil', 12, 0.8, 8, 1], ['mite', 70, 0.12, 16, 1]] },
  { name: 'The Rat', g: [['ant', 20, 0.4, 0], ['rat', 1, 1, 6], ['queen', 1, 1, 16, 1], ['moth', 10, 0.8, 18], ['weevil', 14, 0.7, 22], ['roach', 10, 0.8, 30, 1]] },
];

// ───────────────────────────── the table

export const MOTHER = { x: 22.6, y: 4 };
const WAY: [number, number][][] = [
  [[-1.8, 2], [6, 2], [6, 6], [2, 6], [2, 10], [10, 10], [10, 4], [14, 4], [14, 9], [19, 9], [19, 4], [22.0, 4]],
  [[10, -1.8], [10, 4], [14, 4], [14, 9], [19, 9], [19, 4], [22.0, 4]],
  [[-1.8, 12.4], [6, 9.2], [15, 6.4], [22.2, 4]],
];
export interface Path { len: number; n: number; x: Float64Array; y: Float64Array; tx: Float64Array; ty: Float64Array }
export const STEP = 0.05;
function makePath(w: [number, number][], r: number): Path {
  // polyline with arc-rounded corners, resampled evenly
  const raw: [number, number][] = [w[0]];
  for (let i = 1; i < w.length - 1; i++) {
    const p = w[i], a = w[i - 1], b = w[i + 1];
    const la = Math.sqrt((a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2), lb = Math.sqrt((b[0] - p[0]) ** 2 + (b[1] - p[1]) ** 2);
    const q = Math.min(r, la / 2, lb / 2);
    const s: [number, number] = [p[0] + (a[0] - p[0]) / la * q, p[1] + (a[1] - p[1]) / la * q];
    const e: [number, number] = [p[0] + (b[0] - p[0]) / lb * q, p[1] + (b[1] - p[1]) / lb * q];
    for (let k = 0; k <= 16; k++) { const t = k / 16, u = 1 - t; raw.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); }
  }
  raw.push(w[w.length - 1]);
  const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.sqrt((raw[i][0] - raw[i - 1][0]) ** 2 + (raw[i][1] - raw[i - 1][1]) ** 2));
  const len = cum[cum.length - 1], n = Math.floor(len / STEP) + 2;
  const X = new Float64Array(n), Y = new Float64Array(n), TX = new Float64Array(n), TY = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.min(len, i * STEP);
    while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const seg = cum[j + 1] - cum[j] || 1, f = (d - cum[j]) / seg;
    X[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f; Y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
    const dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.sqrt(dx * dx + dy * dy) || 1;
    TX[i] = dx / l; TY[i] = dy / l;
  }
  return { len, n, x: X, y: Y, tx: TX, ty: TY };
}
export const PATHS: Path[] = [makePath(WAY[0], 0.95), makePath(WAY[1], 0.95), makePath(WAY[2], 4)];

export interface Spot { x: number; y: number }
export const SPOTS: Spot[] = ([
  // by the door
  [1, 1], [4, 1], [1, 4], [3, 3], [5, 3], [4, 4], [5, 5], [7, 2], [8, 4],
  // the long shelf
  [1, 7], [3, 7], [4, 8], [3, 9], [6, 8], [7, 7], [8, 8], [9, 9], [6, 11], [9, 6],
  // under the crack
  [9, 1], [11, 1], [9, 3], [11, 3], [13, 3],
  // the middle
  [11, 5], [12, 6], [13, 5], [11, 7], [13, 8], [12, 10],
  // the last bend
  [15, 5], [15, 8], [16, 7], [17, 8], [18, 6], [17, 10], [20, 5], [20, 7], [21, 3], [18, 3],
] as [number, number][]).map(([x, y]) => ({ x, y }));
const SPOT_AT = new Map(SPOTS.map((s, i) => [s.x * 100 + s.y, i]));
export const spotIndex = (x: number, y: number) => { const i = SPOT_AT.get(x * 100 + y); return i !== undefined && SPOTS[i].x === x ? i : -1; };
