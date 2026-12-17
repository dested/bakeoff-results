// SPORELIGHT — all game data. Pure data + small helpers, no DOM.
// World is 1600x900 logical units.

export const WORLD = { w: 1600, h: 900 };

export const START_GOLD = 360;
export const START_LIVES = 20;
export const FINAL_WAVE = 30;
export const FIRST_PREP = 26;   // seconds before wave 1
export const PREP_TIME = 15;    // seconds between waves
export const SELL_RATIO = 0.7;

// ---------------------------------------------------------------- map
// The blight road: a serpentine through the terraced garden.
export const PATH = [
  { x: -60, y: 470 }, { x: 180, y: 470 }, { x: 180, y: 210 }, { x: 560, y: 210 },
  { x: 560, y: 660 }, { x: 900, y: 660 }, { x: 900, y: 170 }, { x: 1230, y: 170 },
  { x: 1230, y: 590 }, { x: 1450, y: 590 }, { x: 1450, y: 360 }, { x: 1535, y: 360 },
];
export const HEART = { x: 1535, y: 360 }; // the Heartwood

// Build spots, hand placed. Order roughly = value (early spots feed the most path).
export const SPOTS = [
  { x: 108, y: 388 }, { x: 108, y: 552 },
  { x: 262, y: 300 }, { x: 262, y: 445 },
  { x: 300, y: 128 }, { x: 435, y: 128 }, { x: 300, y: 292 }, { x: 435, y: 292 },
  { x: 478, y: 400 }, { x: 478, y: 560 },
  { x: 645, y: 320 }, { x: 645, y: 480 }, { x: 645, y: 620 },
  { x: 700, y: 585 }, { x: 820, y: 585 }, { x: 700, y: 742 }, { x: 820, y: 742 },
  { x: 820, y: 250 }, { x: 820, y: 410 },
  { x: 985, y: 300 }, { x: 985, y: 455 }, { x: 985, y: 600 },
  { x: 1000, y: 92 }, { x: 1125, y: 92 }, { x: 1000, y: 255 }, { x: 1125, y: 255 },
  { x: 1150, y: 360 }, { x: 1150, y: 510 },
  { x: 1315, y: 300 }, { x: 1315, y: 455 },
  { x: 1330, y: 672 }, { x: 1415, y: 505 },
  { x: 1520, y: 480 }, { x: 1520, y: 250 },
];

// ---------------------------------------------------------------- towers
// Every upgrade changes HOW a tower works, not just its numbers.
export const TOWERS = {
  thorn: {
    id: 'thorn', name: 'Thornvine', cost: 50, role: 'single target',
    desc: 'Cheap whipping vine. Hits one thing, fast enough.',
    dmg: 15, rate: 1.2, range: 150, shotSpeed: 460, kind: 'shot',
    upgrades: [
      { id: 'pierce', name: 'Barb Lances', cost: 70, desc: 'Shots pierce through 3 enemies.' },
      { id: 'poison', name: 'Blight Tip', cost: 90, desc: 'Poisons the target: 9 dmg/s for 4s.' },
      { id: 'volley', name: 'Bramble Volley', cost: 110, desc: 'Rate 2.0/s and +12% range.' },
    ],
  },
  frost: {
    id: 'frost', name: 'Frost Fern', cost: 70, role: 'slow',
    desc: 'Chills enemies, slowing their advance.',
    dmg: 7, rate: 1.0, range: 145, shotSpeed: 380, kind: 'shot',
    slowMul: 0.62, slowT: 2.2,
    upgrades: [
      { id: 'deepfreeze', name: 'Deep Freeze', cost: 90, desc: '12% of hits freeze solid for 0.9s.' },
      { id: 'rime', name: 'Rime Chains', cost: 100, desc: 'Slow spreads to enemies near the target.' },
      { id: 'whiteout', name: 'Whiteout', cost: 120, desc: 'Constant chill aura: 25% slow, radius 120.' },
    ],
  },
  acid: {
    id: 'acid', name: 'Acid Cap', cost: 90, role: 'splash, ground only',
    desc: 'Lobs spore blobs that burst on the ground. Cannot hit flyers.',
    dmg: 24, rate: 0.75, range: 165, shotSpeed: 330, kind: 'lob',
    splash: 55,
    upgrades: [
      { id: 'caustic', name: 'Caustic Bloom', cost: 100, desc: 'Burst radius 80 and +8 damage.' },
      { id: 'corrosive', name: 'Corrosive Spores', cost: 120, desc: 'Leaves a puddle that melts 60% of armor for 5s.' },
      { id: 'sky', name: 'Sky Spores', cost: 110, desc: 'Now able to hit flyers.' },
    ],
  },
  arc: {
    id: 'arc', name: 'Storm Bulb', cost: 110, role: 'chain',
    desc: 'Lightning leaps between packed enemies. Hits flyers.',
    dmg: 16, rate: 0.9, range: 155, kind: 'chain', chains: 3, jumpFall: 0.85,
    upgrades: [
      { id: 'fork', name: 'Forked Charge', cost: 100, desc: '+2 lightning jumps.' },
      { id: 'overcharge', name: 'Overcharge', cost: 130, desc: 'Struck enemies take +25% damage for 3s.' },
      { id: 'static', name: 'Static Field', cost: 120, desc: 'Shock aura: 5 dmg/s, radius 110.' },
    ],
  },
  hive: {
    id: 'hive', name: 'Wasp Nest', cost: 120, role: 'rapid, anti-air',
    desc: 'Fast stingers from long range. Hits flyers.',
    dmg: 9, rate: 2.6, range: 205, shotSpeed: 520, kind: 'shot',
    upgrades: [
      { id: 'twin', name: 'Twin Stingers', cost: 110, desc: 'Fires two stingers per shot.' },
      { id: 'venom', name: 'Venomous Brood', cost: 130, desc: 'Stingers mark targets: +25% damage taken, 4s.' },
      { id: 'jelly', name: 'Royal Jelly', cost: 150, desc: 'Range 245, rate 3.2/s, stingers home hard.' },
    ],
  },
  snare: {
    id: 'snare', name: 'Mycelial Snare', cost: 60, role: 'ground control',
    desc: 'A web of mycelium slowing everything that touches the ground. Flyers cross over it.',
    zone: 95, dps: 2, slowMul: 0.7,
    upgrades: [
      { id: 'entangle', name: 'Entangle', cost: 90, desc: 'Every 3.5s, roots everything in the web for 0.9s.' },
      { id: 'mines', name: 'Spore Mines', cost: 110, desc: 'Enemies dying in the web burst for 18 damage nearby.' },
      { id: 'leech', name: 'Leech Mycelium', cost: 120, desc: 'Drains 3% of enemy health/s in the web — the gold you steal becomes yours.' },
    ],
  },
  lantern: {
    id: 'lantern', name: 'Lantern Cap', cost: 80, role: 'support',
    desc: 'Burns away darkness: reveals burrowed enemies and gives nearby towers +5% damage.',
    reveal: 160, buffR: 150, buffDmg: 0.05,
    upgrades: [
      { id: 'warding', name: 'Warding Light', cost: 100, desc: 'Damage buff to nearby towers rises to +14%.' },
      { id: 'haste', name: 'Glow of Haste', cost: 120, desc: 'Nearby towers also fire 20% faster.' },
      { id: 'sunwell', name: 'Sunwell', cost: 130, desc: 'Pulses light every 1.1s: 8 damage to all enemies in 120.' },
    ],
  },
  mortar: {
    id: 'mortar', name: 'Bloom Mortar', cost: 140, role: 'heavy splash, ground only',
    desc: 'Slow, devastating shells. Cannot hit flyers or things too close.',
    dmg: 60, rate: 0.38, range: 270, shotSpeed: 300, kind: 'lob',
    splash: 65, minRange: 90,
    upgrades: [
      { id: 'cluster', name: 'Cluster Pods', cost: 150, desc: 'Shell splits into 3 bomblets on impact.' },
      { id: 'shrapnel', name: 'Shrapnel', cost: 140, desc: 'Impacts leave burning ground: 7 dmg/s for 4s.' },
      { id: 'siege', name: 'Siege Shot', cost: 170, desc: 'One huge shell: 130 damage that ignores all armor. Slower.' },
    ],
  },
};
export const TOWER_IDS = Object.keys(TOWERS);
export const CHEAPEST_TOWER = 'thorn';

// ---------------------------------------------------------------- enemies
export const ENEMIES = {
  crawler: {
    id: 'crawler', name: 'Blight Crawler', hp: 50, speed: 62, bounty: 4, leak: 1, r: 11,
    color: '#8fd45a', hint: 'Basic blight. Nothing special — until there are hundreds.',
  },
  skitter: {
    id: 'skitter', name: 'Skitterling', hp: 28, speed: 105, bounty: 3, leak: 1, r: 8,
    color: '#d8e86a', hint: 'Fast and numerous. Slow fields and webs hurt them most.',
  },
  husk: {
    id: 'husk', name: 'Husk Beetle', hp: 140, speed: 45, bounty: 11, leak: 2, r: 14, armor: 7,
    color: '#9a86c8', hint: 'Armored: every hit loses flat damage. Acid melts armor; heavy shells ignore it.',
  },
  moth: {
    id: 'moth', name: 'Gloom Moth', hp: 62, speed: 80, bounty: 6, leak: 1, r: 11, flying: true,
    color: '#7ec8f2', hint: 'Flies over webs and ground splash. You need towers that can hit air.',
  },
  leech: {
    id: 'leech', name: 'Blood Leech', hp: 120, speed: 55, bounty: 9, leak: 2, r: 12,
    healAura: { r: 90, pct: 0.009 },
    color: '#f27e9d', hint: 'Heals every enemy around it. Kill it before it becomes unkillable.',
  },
  burrower: {
    id: 'burrower', name: 'Dune Burrower', hp: 130, speed: 60, bounty: 10, leak: 2, r: 12,
    burrow: { cycle: 5, surface: 3 },
    color: '#d8a45a', hint: 'Untouchable while burrowed — unless a Lantern Cap reveals it.',
  },
  splitter: {
    id: 'splitter', name: 'Mitosis Slime', hp: 110, speed: 58, bounty: 8, leak: 2, r: 13,
    splits: { into: 'spite', count: 2, hpFrac: 0.4 },
    color: '#6cf2b0', hint: 'Splitting on death. Splash damage handles the pieces.',
  },
  spite: {
    id: 'spite', name: 'Slime Spite', hp: 45, speed: 95, bounty: 2, leak: 1, r: 8,
    color: '#a5f2d2', hint: '',
  },
  sporeling: {
    id: 'sporeling', name: 'Sporeling', hp: 60, speed: 75, bounty: 6, leak: 1, r: 10,
    deathBurst: { r: 120, stun: 2.5 },
    color: '#f2e05a', hint: 'Detonates on death, stunning nearby towers. Spread your garden out.',
  },
  wraith: {
    id: 'wraith', name: 'Ash Wraith', hp: 140, speed: 70, bounty: 11, leak: 2, r: 12,
    phase: { cycle: 5.5, duration: 1.6 },
    color: '#c8b4f2', hint: 'Phases out of reality regularly. Save your burst damage for when it returns.',
  },
  blightlord: {
    id: 'blightlord', name: 'Blightlord', hp: 2300, speed: 38, bounty: 120, leak: 6, r: 22, armor: 7,
    enrage: { below: 0.35, speedMul: 1.4, armorAdd: 2 },
    boss: true,
    color: '#f25a8a', hint: 'A lord of the blight. Enrages below a third health. Bring everything.',
  },
};

// ---------------------------------------------------------------- waves
// Explicit script for waves 1..30. Each entry: {type, count, gap} spawned in
// sequence; gap = seconds between members. hp/bounty/speed scale with wave.
const W = (type, count, gap) => ({ type, count, gap });
export const WAVES = [
  [W('crawler', 7, 1.0)],
  [W('crawler', 7, 0.85), W('skitter', 4, 0.5)],
  [W('crawler', 10, 0.8), W('skitter', 8, 0.45)],
  [W('crawler', 8, 0.8), W('husk', 3, 1.6), W('skitter', 8, 0.4)],
  [W('crawler', 12, 0.7), W('skitter', 10, 0.4), W('husk', 4, 1.5)],
  [W('crawler', 10, 0.7), W('moth', 4, 1.2), W('husk', 4, 1.4), W('skitter', 10, 0.35)],
  [W('crawler', 12, 0.6), W('moth', 5, 1.0), W('husk', 4, 1.3), W('skitter', 12, 0.3)],
  [W('husk', 5, 1.2), W('leech', 2, 2.0), W('crawler', 10, 0.6), W('moth', 4, 1.0)],
  [W('skitter', 14, 0.3), W('husk', 5, 1.2), W('leech', 3, 2.0), W('crawler', 10, 0.6)],
  [W('blightlord', 1, 0), W('crawler', 10, 0.7), W('skitter', 12, 0.35)],           // first lord
  [W('crawler', 14, 0.55), W('moth', 7, 0.9), W('husk', 6, 1.2)],
  [W('burrower', 5, 1.6), W('crawler', 12, 0.6), W('skitter', 12, 0.3)],            // burrowers in
  [W('husk', 7, 1.1), W('leech', 3, 1.8), W('moth', 6, 0.8)],
  [W('splitter', 6, 1.3), W('burrower', 5, 1.5), W('skitter', 14, 0.3)],            // splitters in
  [W('husk', 12, 0.9), W('crawler', 14, 0.5), W('leech', 4, 1.8)],                  // armor phalanx
  [W('sporeling', 7, 1.1), W('moth', 8, 0.8), W('husk', 7, 1.1)],                   // sporelings in
  [W('skitter', 20, 0.25), W('burrower', 6, 1.4), W('leech', 4, 1.8)],
  [W('wraith', 5, 1.8), W('husk', 8, 1.1), W('moth', 8, 0.8)],                      // wraiths in
  [W('crawler', 18, 0.45), W('splitter', 4, 1.2), W('sporeling', 5, 1.0), W('skitter', 12, 0.28)],
  [W('skitter', 11, 0.3), W('crawler', 8, 0.5), W('blightlord', 1, 0)],             // second lord
  [W('husk', 6, 1.0), W('leech', 2, 1.7), W('burrower', 2, 1.3), W('moth', 5, 1.1)],
  [W('sporeling', 9, 1.0), W('splitter', 6, 1.1), W('skitter', 18, 0.26)],
  [W('wraith', 7, 1.6), W('moth', 12, 0.7), W('husk', 9, 1.0)],
  [W('burrower', 9, 1.2), W('leech', 6, 1.6), W('crawler', 16, 0.5), W('sporeling', 8, 0.95)],
  [W('husk', 10, 0.85), W('wraith', 5, 1.6), W('splitter', 6, 1.1)],
  [W('skitter', 26, 0.22), W('moth', 12, 0.7), W('burrower', 8, 1.2), W('leech', 5, 1.7)],
  [W('husk', 10, 0.9), W('sporeling', 7, 0.9), W('wraith', 5, 1.5), W('splitter', 6, 1.0)],
  [W('crawler', 12, 0.4), W('skitter', 14, 0.26), W('moth', 6, 0.75), W('leech', 4, 1.6)],                     // breather before the storm
  [W('crawler', 16, 0.4), W('skitter', 18, 0.24), W('husk', 9, 0.9), W('leech', 4, 1.6), W('moth', 8, 0.75)],   // the storm
  [W('skitter', 18, 0.25), W('crawler', 12, 0.4), W('burrower', 4, 1.3), W('blightlord', 1, 0)], // final lord
];

// scaling curves
export function waveHpMul(n) { return 1 + 0.15 * (n - 1) + 0.010 * (n - 1) * (n - 1); }
export function waveBountyMul(n) { return 1 + 0.05 * (n - 1); }
export function waveSpeedMul(n) { return 1 + 0.008 * (n - 1); }
export function waveBonus(n) { return 35 + 7 * n; }

// first-appearance hints (for toasts), keyed by wave
export const FIRST_SEEN = {
  husk: 4, moth: 6, leech: 8, blightlord: 10, burrower: 12, splitter: 14,
  sporeling: 16, wraith: 18,
};

// ---------------------------------------------------------------- rng
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}