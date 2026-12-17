// TRENCH — deterministic deep-sea tower defense simulation.
// Works in browser and Node. No DOM.

// ---------------------------------------------------------------------------
// RNG
// ---------------------------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------
export const WORLD = { w: 1920, h: 1080 };

export const PATH = [
  [-60, 220], [420, 220], [420, 520], [180, 520], [180, 820], [700, 820],
  [700, 420], [1180, 420], [1180, 780], [1560, 780], [1560, 280], [1980, 280],
];

// Manta "air" route — skips several trench bends.
export const FLIGHT_PATH = [
  [-60, 220], [420, 360], [720, 640], [1180, 600], [1560, 500], [1980, 280],
];

function buildPathMeta(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    segs.push({ x: a[0], y: a[1], dx: dx / len, dy: dy / len, len, start: total });
    total += len;
  }
  return { segs, total, pts };
}

export const PATH_META = buildPathMeta(PATH);
export const FLIGHT_META = buildPathMeta(FLIGHT_PATH);

export function pointAt(meta, t) {
  if (t <= 0) {
    const s = meta.segs[0];
    return { x: s.x + s.dx * t, y: s.y + s.dy * t };
  }
  if (t >= meta.total) {
    const s = meta.segs[meta.segs.length - 1];
    const over = t - meta.total;
    return { x: s.x + s.dx * (s.len + over), y: s.y + s.dy * (s.len + over) };
  }
  for (let i = 0; i < meta.segs.length; i++) {
    const s = meta.segs[i];
    if (t <= s.start + s.len) {
      const d = t - s.start;
      return { x: s.x + s.dx * d, y: s.y + s.dy * d };
    }
  }
  const s = meta.segs[meta.segs.length - 1];
  return { x: s.x + s.dx * s.len, y: s.y + s.dy * s.len };
}

export function tangentAt(meta, t) {
  for (let i = 0; i < meta.segs.length; i++) {
    const s = meta.segs[i];
    if (t <= s.start + s.len || i === meta.segs.length - 1) return s;
  }
  return meta.segs[0];
}

// Buildable pads — fixed list, ~80 units off the trench wall.
export const SPOTS = [
  { x: 75, y: 298 }, { x: 170, y: 142 }, { x: 265, y: 298 }, { x: 360, y: 142 },
  { x: 498, y: 255 }, { x: 342, y: 445 }, { x: 210, y: 598 }, { x: 102, y: 775 },
  { x: 230, y: 898 }, { x: 325, y: 742 }, { x: 420, y: 898 }, { x: 515, y: 742 },
  { x: 610, y: 898 }, { x: 778, y: 815 }, { x: 778, y: 625 }, { x: 622, y: 530 },
  { x: 778, y: 435 }, { x: 970, y: 498 }, { x: 1065, y: 342 }, { x: 1160, y: 498 },
  { x: 1102, y: 685 }, { x: 1258, y: 780 }, { x: 1465, y: 858 }, { x: 1560, y: 702 },
  { x: 1638, y: 495 }, { x: 1482, y: 400 }, { x: 1638, y: 305 }, { x: 1820, y: 358 },
];

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------
// kind: how the tower fights. upgrades: array of tier option ids.
export const TOWER_TYPES = {
  vent: {
    id: 'vent', name: 'Vent', role: 'burn',
    cost: 80, range: 150, damage: 15, rate: 1.15, color: '#ff7a45',
    blurb: 'Cheap hydrothermal jet. Burns stack over time — ignores armor.',
    upgrades: {
      superheated: { id: 'vent.superheated', name: 'Superheated', cost: 90, blurb: 'Burn stacks up to 4x.' },
      geyser: { id: 'vent.geyser', name: 'Geyser', cost: 110, blurb: 'Every 4th shot splashes in an area.' },
      inferno: { id: 'vent.inferno', name: 'Inferno', cost: 150, from: 'vent.superheated', blurb: 'Kills spread burn to nearby foes.' },
      eruption: { id: 'vent.eruption', name: 'Eruption', cost: 170, from: 'vent.geyser', blurb: 'Passive eruption pulses all around it.' },
    },
  },
  anemone: {
    id: 'anemone', name: 'Anemone', role: 'slow',
    cost: 120, range: 150, damage: 8, rate: 1.9, color: '#c58cff',
    blurb: 'Stinging curtain. Slows everything it touches.',
    upgrades: {
      nematocyst: { id: 'anemone.nematocyst', name: 'Nematocyst', cost: 105, blurb: '18% chance to stun briefly.' },
      colony: { id: 'anemone.colony', name: 'Colony', cost: 160, from: 'anemone.nematocyst', blurb: 'Stun hits every foe in range.' },
      hypothermia: { id: 'anemone.hypothermia', name: 'Hypothermia', cost: 115, blurb: 'Slow deepens to 50%.' },
      glacial: { id: 'anemone.glacial', name: 'Glacial', cost: 185, from: 'anemone.hypothermia', blurb: 'Chill: +35% damage from harpoon & jelly.' },
    },
  },
  sonar: {
    id: 'sonar', name: 'Sonar', role: 'mark',
    cost: 150, range: 210, damage: 22, rate: 1.15, color: '#5ce1ff',
    blurb: 'Marks targets (+25% damage) and reveals stealth.',
    upgrades: {
      resonance: { id: 'sonar.resonance', name: 'Resonance', cost: 135, blurb: 'Mark amplifies to +50%.' },
      cascade: { id: 'sonar.cascade', name: 'Cascade', cost: 210, from: 'sonar.resonance', blurb: 'Marked foes share 20% of damage taken.' },
      disruption: { id: 'sonar.disruption', name: 'Disruption', cost: 145, blurb: 'Shuts off enemy abilities, melts shields.' },
      nullfield: { id: 'sonar.nullfield', name: 'Null Field', cost: 205, from: 'sonar.disruption', blurb: 'Permanent reveal + 25% faster firing.' },
    },
  },
  jelly: {
    id: 'jelly', name: 'Jelly', role: 'chain',
    cost: 180, range: 165, damage: 22, rate: 1.4, color: '#3dffd0',
    blurb: 'Arcs between targets. Answers swarms.',
    upgrades: {
      storm: { id: 'jelly.storm', name: 'Storm', cost: 155, blurb: 'Chains to 6 targets.' },
      tempest: { id: 'jelly.tempest', name: 'Tempest', cost: 220, from: 'jelly.storm', blurb: 'Chains to 9, +30% damage.' },
      stasis: { id: 'jelly.stasis', name: 'Stasis', cost: 170, blurb: '22% chance to freeze.' },
      absolute: { id: 'jelly.absolute', name: 'Absolute Zero', cost: 240, from: 'jelly.stasis', blurb: 'Freeze 1.6s. Frozen foes take +45%.' },
    },
  },
  harpoon: {
    id: 'harpoon', name: 'Harpoon', role: 'burst',
    cost: 220, range: 260, damage: 95, rate: 0.65, color: '#ffd166',
    blurb: 'Long-range single shot. Heavy vs armor.',
    upgrades: {
      barbed: { id: 'harpoon.barbed', name: 'Barbed', cost: 175, blurb: 'Bleed 14 dps for 3.5s.' },
      harvest: { id: 'harpoon.harvest', name: 'Harvest', cost: 255, from: 'harpoon.barbed', blurb: 'Executes foes under 18% health.' },
      rail: { id: 'harpoon.rail', name: 'Rail', cost: 195, blurb: 'Pierces every foe in a line.' },
      gauss: { id: 'harpoon.gauss', name: 'Gauss', cost: 275, from: 'harpoon.rail', blurb: '+60% damage at long range.' },
    },
  },
  lure: {
    id: 'lure', name: 'Lure', role: 'displace',
    cost: 240, range: 185, damage: 10, rate: 1.2, color: '#ff5c8a',
    blurb: 'Drags prey back down the trench.',
    upgrades: {
      whirlpool: { id: 'lure.whirlpool', name: 'Whirlpool', cost: 185, blurb: 'AoE drag every 5s.' },
      maelstrom: { id: 'lure.maelstrom', name: 'Maelstrom', cost: 260, from: 'lure.whirlpool', blurb: 'Constant drag + 25% slow.' },
      terror: { id: 'lure.terror', name: 'Terror', cost: 195, blurb: 'Fear: foe runs backward 1s.' },
      abyss: { id: 'lure.abyss', name: 'Abyss', cost: 270, from: 'lure.terror', blurb: 'Feared foes take +55% damage.' },
    },
  },
  kelp: {
    id: 'kelp', name: 'Kelp', role: 'support',
    cost: 110, range: 155, damage: 0, rate: 0, color: '#7dff8a',
    blurb: 'No attacks. Boosts nearby towers and pays out.',
    upgrades: {
      canopy: { id: 'kelp.canopy', name: 'Canopy', cost: 125, blurb: '+18% damage, +12% range to towers.' },
      grove: { id: 'kelp.grove', name: 'Grove', cost: 195, from: 'kelp.canopy', blurb: '+28% damage, +22% range, +15% rate.' },
      spore: { id: 'kelp.spore', name: 'Spore', cost: 110, blurb: 'Poisons everything in range.' },
      bloom: { id: 'kelp.bloom', name: 'Bloom', cost: 175, from: 'kelp.spore', blurb: 'Heavier poison + slow + more credits.' },
    },
  },
};

// Flattened purchase list (base + upgrades).
export const PURCHASES = (() => {
  const list = [];
  for (const t of Object.values(TOWER_TYPES)) {
    list.push({ id: t.id, name: t.name, cost: t.cost, kind: 'build', role: t.role, blurb: t.blurb, color: t.color });
    for (const u of Object.values(t.upgrades)) {
      list.push({ id: u.id, name: u.name, cost: u.cost, kind: 'upgrade', role: t.role, blurb: u.blurb, color: t.color, from: u.from || null, base: t.id });
    }
  }
  return list;
})();

const PURCHASE_BY_ID = Object.fromEntries(PURCHASES.map((p) => [p.id, p]));

function upgradeState(typeId, upgradeId) {
  const st = {
    burnMax: 1, burnDps: 4, burnDur: 2.8,
    splash: false, eruption: false, spreadBurn: false,
    stunChance: 0, stunDur: 0, stunAll: false, slowPct: 0.3, chill: false,
    markPct: 0.25, cascade: false, disableAbilities: false, revealAlways: false, rateMult: 1,
    chain: 3, freezeChance: 0, freezeDur: 0, frozenAmp: 0,
    bleed: false, execute: false, pierce: false, rangeBonus: false,
    pull: 12, pullAura: false, fear: false, fearDur: 0, fearAmp: 0,
    dmgAura: 0, slowAura: 0, creditTick: 1.5, dmgBoost: 0, rangeBoost: 0,
  };
  const chain = [];
  let cur = upgradeId;
  const seen = new Set();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    chain.push(cur);
    const p = PURCHASE_BY_ID[cur];
    cur = p && p.from ? p.from : null;
    if (p && p.kind === 'upgrade' && p.base) {
      // chain includes base's upgrade ids; stop when we hit a base-only id
    }
  }
  // chain is [latest, ..., earliest] of upgrade ids
  for (const id of chain) {
    switch (id) {
      case 'vent.superheated': st.burnMax = 4; st.burnDps = 4.5; break;
      case 'vent.geyser': st.splash = true; break;
      case 'vent.inferno': st.burnMax = 5; st.burnDps = 5; st.spreadBurn = true; break;
      case 'vent.eruption': st.splash = true; st.eruption = true; st.burnDps = 5.5; break;
      case 'anemone.nematocyst': st.stunChance = 0.18; st.stunDur = 0.55; break;
      case 'anemone.colony': st.stunChance = 0.18; st.stunDur = 0.9; st.stunAll = true; break;
      case 'anemone.hypothermia': st.slowPct = 0.5; break;
      case 'anemone.glacial': st.slowPct = 0.55; st.chill = true; break;
      case 'sonar.resonance': st.markPct = 0.5; break;
      case 'sonar.cascade': st.markPct = 0.55; st.cascade = true; break;
      case 'sonar.disruption': st.disableAbilities = true; break;
      case 'sonar.nullfield': st.disableAbilities = true; st.revealAlways = true; st.rateMult = 1.25; break;
      case 'jelly.storm': st.chain = 6; break;
      case 'jelly.tempest': st.chain = 9; st.frozenAmp = st.frozenAmp; break;
      case 'jelly.stasis': st.freezeChance = 0.22; st.freezeDur = 1.1; break;
      case 'jelly.absolute': st.freezeChance = 0.3; st.freezeDur = 1.6; st.frozenAmp = 0.45; break;
      case 'harpoon.barbed': st.bleed = true; break;
      case 'harpoon.harvest': st.bleed = true; st.execute = true; break;
      case 'harpoon.rail': st.pierce = true; break;
      case 'harpoon.gauss': st.pierce = true; st.rangeBonus = true; break;
      case 'lure.whirlpool': st.pullAura = true; break;
      case 'lure.maelstrom': st.pullAura = true; st.pull = 18; st.slowAura = 0.25; break;
      case 'lure.terror': st.fear = true; st.fearDur = 1.0; break;
      case 'lure.abyss': st.fear = true; st.fearDur = 1.5; st.fearAmp = 0.55; break;
      case 'kelp.canopy': st.dmgBoost = 0.18; st.rangeBoost = 0.12; break;
      case 'kelp.grove': st.dmgBoost = 0.28; st.rangeBoost = 0.22; break;
      case 'kelp.spore': st.dmgAura = 6; break;
      case 'kelp.bloom': st.dmgAura = 14; st.slowAura = 0.2; st.creditTick = 4.5; break;
      default: break;
    }
  }
  return st;
}

export function towerUpgradeOptions(typeId, currentLevel) {
  const t = TOWER_TYPES[typeId];
  if (!t) return [];
  const all = Object.values(t.upgrades);
  if (currentLevel === 1) return all.filter((u) => !u.from).map((u) => u.id);
  if (currentLevel === 2) return all.filter((u) => u.from).map((u) => u.id);
  return [];
}

export function nextUpgradeIds(tower) {
  const t = TOWER_TYPES[tower.type];
  if (!t || tower.level >= 3) return [];
  const all = Object.values(t.upgrades);
  if (tower.level === 1) return all.filter((u) => !u.from).map((u) => u.id);
  return all.filter((u) => u.from === tower.upgrade).map((u) => u.id);
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------
export const ENEMY_TYPES = {
  drifter: {
    id: 'drifter', name: 'Drifter', hp: 55, speed: 92, bounty: 7, armor: 0, radius: 15,
    color: '#7fd8ff', leak: 1,
  },
  swarmling: {
    id: 'swarmling', name: 'Swarmling', hp: 20, speed: 155, bounty: 2, armor: 0, radius: 9,
    color: '#b8ffe8', leak: 1,
  },
  crawler: {
    id: 'crawler', name: 'Crawler', hp: 185, speed: 62, bounty: 12, armor: 5, radius: 19,
    color: '#e8a26a', leak: 2,
  },
  medusa: {
    id: 'medusa', name: 'Medusa', hp: 105, speed: 82, bounty: 10, armor: 0, radius: 16,
    color: '#ff8fe0', leak: 2, slowImmune: true, regen: 7,
  },
  angler: {
    id: 'angler', name: 'Angler', hp: 95, speed: 92, bounty: 11, armor: 0, radius: 16,
    color: '#2b3a67', leak: 2, stealth: true,
  },
  runner: {
    id: 'runner', name: 'Runner', hp: 70, speed: 78, bounty: 9, armor: 0, radius: 13,
    color: '#ffe066', leak: 1, burst: true,
  },
  boiler: {
    id: 'boiler', name: 'Boiler', hp: 210, speed: 68, bounty: 15, armor: 2, radius: 19,
    color: '#ff6b4a', leak: 2, split: true,
  },
  guardian: {
    id: 'guardian', name: 'Guardian', hp: 95, speed: 80, bounty: 16, armor: 0, radius: 17,
    color: '#8affc1', leak: 2, shield: 140,
  },
  manta: {
    id: 'manta', name: 'Manta', hp: 135, speed: 125, bounty: 13, armor: 0, radius: 21,
    color: '#9be7ff', leak: 2, flying: true,
  },
  leviathan: {
    id: 'leviathan', name: 'Leviathan', hp: 4600, speed: 55, bounty: 220, armor: 11, radius: 36,
    color: '#ff3d6e', leak: 8, boss: true, shieldPulse: true, regen: 12,
  },
};

// ---------------------------------------------------------------------------
// Waves
// ---------------------------------------------------------------------------
function g(enemy, count, interval, delay = 0) {
  return { enemy, count, interval, delay };
}

export const WAVES = [
  // 1-5 gentle opening
  { groups: [g('drifter', 4, 1.4)], reward: 34 },
  { groups: [g('drifter', 6, 1.15)], reward: 35 },
  { groups: [g('drifter', 5, 1.0), g('swarmling', 6, 0.5, 4)], reward: 38 },
  { groups: [g('drifter', 6, 0.95), g('swarmling', 8, 0.42, 3)], reward: 40 },
  { groups: [g('crawler', 2, 1.6), g('drifter', 8, 0.8, 1)], reward: 44 },
  // 6-10 pressure
  { groups: [g('swarmling', 14, 0.35), g('drifter', 8, 0.8, 2)], reward: 49 },
  { groups: [g('runner', 5, 1.0), g('drifter', 10, 0.75, 1)], reward: 53 },
  { groups: [g('crawler', 3, 1.4), g('swarmling', 12, 0.35, 2)], reward: 57 },
  { groups: [g('drifter', 10, 0.7), g('runner', 5, 0.9, 3), g('crawler', 2, 1.5, 6)], reward: 60 },
  { groups: [g('boiler', 2, 2.2), g('crawler', 3, 1.3, 1), g('drifter', 10, 0.7, 2)], reward: 74 },
  // 11-15 the wall
  { groups: [g('medusa', 4, 1.3), g('drifter', 10, 0.65, 1)], reward: 68 },
  { groups: [g('angler', 5, 1.2), g('swarmling', 16, 0.3, 1)], reward: 73 },
  { groups: [g('crawler', 5, 1.1), g('medusa', 3, 1.2, 2), g('runner', 4, 0.9, 5)], reward: 79 },
  { groups: [g('boiler', 3, 1.8), g('angler', 3, 1.2, 1), g('drifter', 12, 0.6, 3)], reward: 85 },
  { groups: [g('manta', 3, 1.5), g('crawler', 4, 1.1, 1), g('medusa', 4, 1.1, 3), g('swarmling', 16, 0.28, 5)], reward: 96 },
  // 16-20 escalation
  { groups: [g('guardian', 3, 1.5), g('drifter', 12, 0.55, 1), g('angler', 3, 1.2, 4)], reward: 93 },
  { groups: [g('runner', 8, 0.7), g('boiler', 3, 1.6, 2), g('swarmling', 18, 0.28, 3)], reward: 97 },
  { groups: [g('manta', 4, 1.2), g('medusa', 5, 1.0, 1), g('crawler', 5, 1.0, 4)], reward: 104 },
  { groups: [g('guardian', 4, 1.3), g('angler', 4, 1.1, 1), g('boiler', 3, 1.5, 4), g('drifter', 12, 0.5, 6)], reward: 111 },
  {
    groups: [
      g('leviathan', 1, 1), g('swarmling', 20, 0.3, 3), g('crawler', 4, 1.2, 6),
      g('guardian', 3, 1.4, 10),
    ],
    reward: 161,
  },
  // 21-25 answer every plan
  { groups: [g('angler', 6, 0.9), g('medusa', 6, 0.9, 1), g('runner', 6, 0.7, 3)], reward: 120 },
  { groups: [g('manta', 5, 1.0), g('boiler', 4, 1.3, 1), g('swarmling', 22, 0.25, 3)], reward: 127 },
  { groups: [g('guardian', 5, 1.1), g('crawler', 7, 0.9, 1), g('angler', 4, 1.0, 5)], reward: 133 },
  { groups: [g('leviathan', 1, 1), g('medusa', 6, 0.9, 4), g('manta', 4, 1.1, 8)], reward: 186 },
  { groups: [g('runner', 12, 0.45), g('boiler', 5, 1.1, 1), g('guardian', 4, 1.1, 4), g('swarmling', 24, 0.22, 6)], reward: 142 },
  // 26-29 the grind
  { groups: [g('crawler', 10, 0.7), g('medusa', 8, 0.8, 1), g('angler', 5, 0.9, 4)], reward: 155 },
  { groups: [g('manta', 8, 0.75), g('guardian', 6, 0.9, 1), g('boiler', 5, 1.0, 4)], reward: 164 },
  { groups: [g('leviathan', 1, 1), g('angler', 6, 0.8, 2), g('runner', 10, 0.5, 5), g('swarmling', 28, 0.2, 8)], reward: 210 },
  { groups: [g('crawler', 12, 0.55), g('medusa', 10, 0.7, 1), g('guardian', 6, 0.8, 3), g('manta', 6, 0.8, 6), g('boiler', 6, 0.9, 9)], reward: 186 },
  // 30 — the trench answers
  {
    groups: [
      g('leviathan', 2, 6), g('guardian', 8, 0.7, 2), g('manta', 8, 0.7, 4),
      g('boiler', 6, 0.9, 6), g('angler', 8, 0.6, 8), g('swarmling', 32, 0.18, 10),
      g('medusa', 8, 0.7, 14), g('runner', 10, 0.45, 16),
    ],
    reward: 310,
  },
];

// ---------------------------------------------------------------------------
// Sim
// ---------------------------------------------------------------------------
const DT = 1 / 60;

export class Sim {
  constructor(seed, opts = {}) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.lives = opts.lives ?? 20;
    this.credits = opts.credits ?? 460;
    this.wave = 0; // 0 = pre-game
    this.maxWaves = WAVES.length;
    this.time = 0;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.floaters = [];
    this.pending = []; // scheduled spawns
    this.waveActive = false;
    this.waveTimer = 0;
    this.betweenTimer = 2.0;
    this.status = 'playing'; // playing | won | lost
    this.orders = opts.orders ? ordersByWave(opts.orders) : new Map();
    this.kills = 0;
    this.leaks = 0;
    this.totalDamage = 0;
    this.shake = 0;
    this.stats = { towerDamage: {}, leaksByEnemy: {} };
    this._nextId = 1;
    this._kelpTimer = 0;
    this._applied = new Set();
    this._towerIndex = new Map(); // "x,y" -> tower
    this._orderLog = [];
    this.pendingOrders = [];
    this.scheduledOrders = [];
    this.waveStartTime = 0;
    this._film = opts.film || false;
  }

  spotKey(x, y) {
    return `${Math.round(x)},${Math.round(y)}`;
  }

  towerAt(x, y) {
    return this._towerIndex.get(this.spotKey(x, y)) || null;
  }

  applyOrder(order) {
    const { action, tower, x, y } = order;
    const key = this.spotKey(x, y);
    if (action === 'build') {
      const def = TOWER_TYPES[tower];
      if (!def) return { ok: false, reason: 'unknown tower' };
      if (this.towerAt(x, y)) return { ok: false, reason: 'occupied' };
      if (this.credits < def.cost) return { ok: false, reason: 'cannot afford' };
      // must be near a spot
      const near = SPOTS.some((s) => Math.hypot(s.x - x, s.y - y) < 8);
      if (!near) return { ok: false, reason: 'not a build spot' };
      this.credits -= def.cost;
      const t = {
        id: this._nextId++,
        type: def.id,
        x, y,
        level: 1,
        upgrade: null,
        cd: 0,
        pulse: 0,
        kills: 0,
        damage: 0,
        shots: 0,
        target: null,
        aim: 0,
        flash: 0,
        invested: def.cost,
        state: upgradeState(def.id, null),
      };
      this.towers.push(t);
      this._towerIndex.set(key, t);
      this.effects.push({ kind: 'build', x, y, t: 0, dur: 0.6, color: def.color });
      this._orderLog.push(order);
      return { ok: true };
    }
    if (action === 'upgrade') {
      const existing = this.towerAt(x, y);
      if (!existing) return { ok: false, reason: 'no tower' };
      const pur = PURCHASE_BY_ID[tower];
      if (!pur || pur.kind !== 'upgrade') return { ok: false, reason: 'not an upgrade' };
      if (pur.base !== existing.type) return { ok: false, reason: 'wrong type' };
      // chain check
      const optsHere = existing.level === 1
        ? Object.values(TOWER_TYPES[existing.type].upgrades).filter((u) => !u.from)
        : existing.level === 2
          ? Object.values(TOWER_TYPES[existing.type].upgrades).filter((u) => u.from === existing.upgrade)
          : [];
      if (!optsHere.some((u) => u.id === tower)) return { ok: false, reason: 'invalid upgrade step' };
      if (this.credits < pur.cost) return { ok: false, reason: 'cannot afford' };
      this.credits -= pur.cost;
      existing.level += 1;
      existing.upgrade = tower;
      existing.invested += pur.cost;
      existing.state = upgradeState(existing.type, tower);
      existing.flash = 0.45;
      this.effects.push({ kind: 'upgrade', x, y, t: 0, dur: 0.8, color: pur.color || TOWER_TYPES[existing.type].color });
      this._orderLog.push(order);
      return { ok: true };
    }
    if (action === 'sell') {
      const existing = this.towerAt(x, y);
      if (!existing) return { ok: false, reason: 'no tower' };
      const refund = Math.floor(existing.invested * 0.7);
      this.credits += refund;
      this.towers = this.towers.filter((t) => t !== existing);
      this._towerIndex.delete(key);
      this.effects.push({ kind: 'sell', x, y, t: 0, dur: 0.5, color: '#ffd166' });
      this._orderLog.push(order);
      return { ok: true };
    }
    return { ok: false, reason: 'bad action' };
  }

  applyOrdersForWave(w) {
    const list = this.orders.get(w);
    if (list) {
      for (const o of list) {
        if (typeof o.at === 'number' && o.at > this.time + 1e-9) {
          this.scheduledOrders.push({ ...o, at: o.at });
        } else if (o.delay && o.delay > 0 && this.waveStartTime + o.delay > this.time + 1e-9) {
          this.scheduledOrders.push({ ...o, at: this.waveStartTime + o.delay });
        } else {
          this.pendingOrders.push({ ...o });
        }
      }
    }
    this.scheduledOrders.sort((a, b) => a.at - b.at);
    this.flushOrders();
  }

  flushOrders() {
    if (!this.pendingOrders.length) return;
    const remain = [];
    for (const o of this.pendingOrders) {
      const r = this.applyOrder(o);
      if (!r.ok) {
        const retry = r.reason === 'cannot afford'
          || r.reason === 'no tower'
          || r.reason === 'invalid upgrade step';
        if (retry) remain.push(o);
        else this._orderLog.push({ ...o, failed: r.reason });
      }
    }
    this.pendingOrders = remain;
  }

  startWave() {
    if (this.wave >= this.maxWaves) {
      if (this.status === 'playing') this.status = 'won';
      return;
    }
    this.wave += 1;
    this.waveStartTime = this.time;
    if (this.beforeOrders) this.beforeOrders(this);
    this.applyOrdersForWave(this.wave);
    const def = WAVES[this.wave - 1];
    this.waveActive = true;
    this.pending = [];
    for (const grp of def.groups) {
      for (let i = 0; i < grp.count; i++) {
        this.pending.push({
          at: this.time + grp.delay + i * grp.interval,
          type: grp.enemy,
        });
      }
    }
    this.pending.sort((a, b) => a.at - b.at);
    this.waveBanner = 1.8;
  }

  spawn(typeId) {
    const d = ENEMY_TYPES[typeId];
    const meta = d.flying ? FLIGHT_META : PATH_META;
    // late-game HP ramp — the trench gets nastier
    const hpScale = 1 + Math.max(0, this.wave - 1) * 0.039;
    const jitter = 0;
    const e = {
      id: this._nextId++,
      type: typeId,
      t: 0,
      hp: d.hp * hpScale,
      maxHp: d.hp * hpScale,
      shield: d.shield || 0,
      maxShield: d.shield || 0,
      shieldCd: 0,
      slow: 0,
      slowDur: 0,
      burn: 0,
      burnDur: 0,
      burnStacks: 0,
      markDur: 0,
      markPct: 0,
      stun: 0,
      freeze: 0,
      fear: 0,
      chill: 0,
      bleed: 0,
      bleedDur: 0,
      revealed: 0,
      burstCd: 2 + this.rng() * 1.5,
      burstActive: 0,
      pulseCd: 4,
      dead: false,
      leaked: false,
      x: 0, y: 0,
      meta,
      bob: this.rng() * Math.PI * 2,
      hitFlash: 0,
      spawnScale: 0,
    };
    const p = pointAt(meta, e.t);
    e.x = p.x; e.y = p.y;
    this.enemies.push(e);
    return e;
  }

  // ---- combat helpers ----
  effSpeed(e) {
    const d = ENEMY_TYPES[e.type];
    let sp = d.speed;
    if (d.burst && e.burstActive > 0) sp *= 2.05;
    if (e.stun > 0 || e.freeze > 0) return 0;
    if (d.slowImmune && e.slowDur > 0 && e.freeze <= 0 && e.stun <= 0) {
      // slow-immune ignores slow, still moves
    } else if (e.slowDur > 0) {
      sp *= (1 - e.slow);
    }
    if (e.fear > 0) sp = -d.speed * 0.85;
    return sp;
  }

  applyDamage(e, amount, source, opts = {}) {
    if (e.dead) return 0;
    let dmg = amount;
    const d = ENEMY_TYPES[e.type];
    if (e.freeze > 0) dmg *= 1 + (opts.frozenAmp || 0);
    if (e.fear > 0 && opts.fearAmp) dmg *= 1 + opts.fearAmp;
    if (e.chill > 0 && opts.chillBonus) dmg *= 1.35;
    if (e.markDur > 0) dmg *= 1 + e.markPct;
    if (opts.armorPierce !== true && d.armor > 0 && !opts.trueDamage) {
      dmg = Math.max(1, dmg - d.armor);
    }
    // shield first
    let dealt = 0;
    if (e.shield > 0) {
      const s = Math.min(e.shield, dmg);
      e.shield -= s;
      dmg -= s;
      dealt += s;
      e.shieldCd = 3.2;
    }
    if (dmg > 0) {
      e.hp -= dmg;
      dealt += dmg;
    }
    e.hitFlash = 0.14;
    if (source) {
      source.damage += dealt;
      this.stats.towerDamage[source.type] = (this.stats.towerDamage[source.type] || 0) + dealt;
    }
    this.totalDamage += dealt;

    // cascade (sonar)
    if (opts.cascade && e.markDur > 0) {
      const share = dealt * 0.2;
      let nearest = null, nd = 1e9;
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        if (o.markDur <= 0) continue;
        const dd = Math.hypot(o.x - e.x, o.y - e.y);
        if (dd < nd) { nd = dd; nearest = o; }
      }
      if (nearest && share > 0) {
        nearest.hp -= share;
        nearest.hitFlash = 0.1;
        this.effects.push({ kind: 'cascade', x1: e.x, y1: e.y, x2: nearest.x, y2: nearest.y, t: 0, dur: 0.25, color: '#5ce1ff' });
      }
    }

    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      this.killEnemy(e, source);
    }
    return dealt;
  }

  killEnemy(e, source) {
    const d = ENEMY_TYPES[e.type];
    this.credits += d.bounty;
    this.kills += 1;
    if (source) source.kills += 1;
    this.effects.push({ kind: 'die', x: e.x, y: e.y, t: 0, dur: 0.55, color: d.color, size: d.radius });
    this.floaters.push({ x: e.x, y: e.y, t: 0, dur: 0.8, text: `+${d.bounty}`, color: '#ffd166' });

    // burn spread (vent.inferno)
    if (source && source.state && source.state.spreadBurn && !d.boss) {
      for (const o of this.enemies) {
        if (o.dead || o === e) continue;
        if (Math.hypot(o.x - e.x, o.y - e.y) < 110) {
          o.burn = source.state.burnDps;
          o.burnStacks = Math.max(o.burnStacks, 2);
          o.burnDur = Math.max(o.burnDur, 2.2);
        }
      }
    }

    // split (boiler)
    if (d.split) {
      for (let i = 0; i < 2; i++) {
        const child = this.spawn('swarmling');
        child.hp = 55;
        child.maxHp = 55;
        child.t = Math.max(0, e.t - 10 - i * 8);
        const p = pointAt(child.meta, child.t);
        child.x = p.x; child.y = p.y;
        child.bountyOverride = 4;
      }
    }
  }

  leakEnemy(e) {
    const d = ENEMY_TYPES[e.type];
    e.leaked = true;
    e.dead = true;
    const lives = d.leak;
    this.lives -= lives;
    this.leaks += 1;
    this.stats.leaksByEnemy[e.type] = (this.stats.leaksByEnemy[e.type] || 0) + 1;
    this.shake = Math.max(this.shake, 0.6);
    this.effects.push({ kind: 'leak', x: 1860, y: e.y, t: 0, dur: 1.0, color: '#ff3d6e' });
    this.floaters.push({ x: 1860, y: 280, t: 0, dur: 1.4, text: `-${lives} lives`, color: '#ff3d6e' });
    this.floaters.push({ x: 1820, y: 310, t: 0, dur: 1.6, text: `LEAK: ${d.name}`, color: '#ff8fa0' });
    this.leakLog = this.leakLog || [];
    this.leakLog.push({ wave: this.wave, type: d.name, lives });
    if (this.lives <= 0) {
      this.lives = 0;
      this.status = 'lost';
    }
  }

  // ---- main step ----
  step(dt = DT) {
    if (this.status !== 'playing') return;
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.waveBanner > 0) this.waveBanner = Math.max(0, this.waveBanner - dt);

    // spawn
    while (this.pending.length && this.pending[0].at <= this.time) {
      const s = this.pending.shift();
      this.spawn(s.type);
    }

    // wave control
    if (!this.waveActive) {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.startWave();
    } else if (!this.pending.length) {
      const alive = this.enemies.some((e) => !e.dead && !e.leaked);
      if (!alive) {
        this.waveActive = false;
        this.betweenTimer = 3.2;
        this.credits += WAVES[this.wave - 1].reward + this.wave * 2;
        this.effects.push({ kind: 'waveclear', x: 960, y: 80, t: 0, dur: 1.2, color: '#7dff8a' });
        if (this.wave >= this.maxWaves) {
          this.status = 'won';
          return;
        }
      }
    }

    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = ENEMY_TYPES[e.type];

      // timers
      if (e.slowDur > 0) e.slowDur -= dt;
      if (e.markDur > 0) e.markDur -= dt;
      if (e.stun > 0) e.stun -= dt;
      if (e.freeze > 0) e.freeze -= dt;
      if (e.fear > 0) e.fear -= dt;
      if (e.chill > 0) e.chill -= dt;
      if (e.revealed > 0) e.revealed -= dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.spawnScale < 1) e.spawnScale = Math.min(1, e.spawnScale + dt * 3);

      // burn
      if (e.burnDur > 0 && e.burn > 0) {
        e.burnDur -= dt;
        const tick = e.burn * e.burnStacks * dt;
        e.hp -= tick;
        this.totalDamage += tick;
        if (this.rng() < dt * 8) {
          this.effects.push({ kind: 'spark', x: e.x + (this.rng() - 0.5) * 18, y: e.y + (this.rng() - 0.5) * 18, t: 0, dur: 0.35, color: '#ff8a45' });
        }
        if (e.hp <= 0 && !e.dead) {
          e.dead = true;
          this.killEnemy(e, null);
          continue;
        }
      }

      // bleed
      if (e.bleedDur > 0 && e.bleed > 0) {
        e.bleedDur -= dt;
        e.hp -= e.bleed * dt;
        this.totalDamage += e.bleed * dt;
        if (e.hp <= 0 && !e.dead) {
          e.dead = true;
          this.killEnemy(e, null);
          continue;
        }
      }

      // regen
      if (d.regen && e.hp < e.maxHp && e.hp > 0) {
        e.hp = Math.min(e.maxHp, e.hp + d.regen * dt);
      }

      // shield
      if (d.shieldPulse) {
        e.pulseCd -= dt;
        if (e.pulseCd <= 0) {
          e.pulseCd = 8.5;
          e.shield = 420;
          e.maxShield = 420;
          e.shieldCd = 3.5;
          this.effects.push({ kind: 'pulse', x: e.x, y: e.y, t: 0, dur: 0.9, color: '#ff3d6e', size: 90 });
        }
      }
      if (e.shieldCd > 0) e.shieldCd -= dt;
      else if (e.shield < e.maxShield && !d.shieldPulse) {
        e.shield = Math.min(e.maxShield, e.shield + 12 * dt);
      }

      // runner burst
      if (d.burst) {
        e.burstCd -= dt;
        if (e.burstCd <= 0) {
          e.burstCd = 4.2;
          e.burstActive = 1.1;
          this.effects.push({ kind: 'burstup', x: e.x, y: e.y, t: 0, dur: 0.4, color: '#ffe066' });
        }
        if (e.burstActive > 0) e.burstActive -= dt;
      }

      // move
      const sp = this.effSpeed(e);
      e.t += sp * dt;
      if (e.t < 0) e.t = 0;
      const p = pointAt(e.meta, e.t);
      e.x = p.x; e.y = p.y;
      e.bob += dt * 3;

      if (e.t >= e.meta.total) {
        this.leakEnemy(e);
      }
    }

    // compact dead
    if (this.enemies.length > 40) {
      this.enemies = this.enemies.filter((e) => !e.dead);
    } else {
      // keep dead briefly for effects but stop simulating
      this.enemies = this.enemies.filter((e) => !e.dead || e.hitFlash > -0.2);
    }

    // kelp auras + credit ticks
    this._kelpTimer += dt;
    const kelpTick = 2.0;
    if (this._kelpTimer >= kelpTick) {
      this._kelpTimer -= kelpTick;
      for (const t of this.towers) {
        if (t.type !== 'kelp') continue;
        this.credits += t.state.creditTick;
      }
    }

    // towers
    const kelpBoosts = this.computeKelpBoosts();
    for (const t of this.towers) {
      t.cd -= dt;
      if (t.flash > 0) t.flash -= dt;
      const def = TOWER_TYPES[t.type];
      const kb = kelpBoosts.get(t) || { dmg: 0, range: 0, rate: 0 };
      const range = def.range * (1 + kb.range + t.state.rangeBoost);
      const rateMult = (1 + kb.rate) * t.state.rateMult;

      if (t.type === 'kelp') {
        // aura damage + slow
        if (t.state.dmgAura > 0) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - t.x, e.y - t.y) <= range) {
              this.applyDamage(e, t.state.dmgAura * kelpTick * 0.5, t, { trueDamage: true });
              if (t.state.slowAura > 0 && e.slowDur < 0.5) {
                e.slow = Math.max(e.slow, t.state.slowAura);
                e.slowDur = 1.2;
              }
            }
          }
        }
        continue;
      }

      if (t.state.eruption) {
        t.pulse -= dt;
        if (t.pulse <= 0) {
          t.pulse = 3.4;
          let hits = 0;
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - t.x, e.y - t.y) <= range) {
              this.applyDamage(e, def.damage * 1.1, t, { trueDamage: true });
              e.burn = t.state.burnDps;
              e.burnStacks = Math.min(t.state.burnMax, e.burnStacks + 1);
              e.burnDur = 2.4;
              hits++;
            }
          }
          if (hits) {
            this.effects.push({ kind: 'pulse', x: t.x, y: t.y, t: 0, dur: 0.7, color: '#ff7a45', size: range });
          }
        }
      }

      if (t.state.pullAura) {
        t.pulse -= dt;
        if (t.pulse <= 0) {
          t.pulse = 5.0;
          let any = false;
          for (const e of this.enemies) {
            if (e.dead || e.leaked) continue;
            if (ENEMY_TYPES[e.type].boss) continue;
            if (Math.hypot(e.x - t.x, e.y - t.y) <= range) {
              e.t = Math.max(0, e.t - 28);
              any = true;
              this.effects.push({ kind: 'pull', x: e.x, y: e.y, t: 0, dur: 0.5, color: '#ff5c8a' });
            }
          }
          if (any) this.effects.push({ kind: 'pulse', x: t.x, y: t.y, t: 0, dur: 0.8, color: '#ff5c8a', size: range * 0.7 });
        }
      }

      if (t.cd > 0) continue;
      if (def.damage <= 0 && t.type !== 'lure') continue;

      // find target
      const target = this.pickTarget(t, range);
      if (!target) continue;

      t.cd = 1 / (def.rate * rateMult);
      t.shots += 1;
      t.flash = 0.18;
      t.aim = Math.atan2(target.y - t.y, target.x - t.x);

      const baseDmg = def.damage * (1 + kb.dmg);
      this.fire(t, target, baseDmg, range);
    }

    // projectile visual-less resolution is immediate; effects animate
    for (const fx of this.effects) fx.t += dt;
    this.effects = this.effects.filter((fx) => fx.t < fx.dur);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < f.dur);

    while (this.scheduledOrders.length && this.scheduledOrders[0].at <= this.time + 1e-9) {
      this.pendingOrders.push(this.scheduledOrders.shift());
    }
    this.flushOrders();
  }

  computeKelpBoosts() {
    const map = new Map();
    if (!this.towers.some((t) => t.type === 'kelp')) return map;
    for (const k of this.towers) {
      if (k.type !== 'kelp') continue;
      const range = TOWER_TYPES.kelp.range * (1 + k.state.rangeBoost);
      for (const t of this.towers) {
        if (t === k || t.type === 'kelp') continue;
        if (Math.hypot(t.x - k.x, t.y - k.y) <= range + 10) {
          const cur = map.get(t) || { dmg: 0, range: 0, rate: 0 };
          cur.dmg += k.state.dmgBoost;
          cur.range += k.state.rangeBoost;
          if (k.state.dmgBoost >= 0.28) cur.rate += 0.15;
          map.set(t, cur);
        }
      }
    }
    return map;
  }

  isRevealed(e) {
    const d = ENEMY_TYPES[e.type];
    if (!d.stealth) return true;
    if (e.revealed > 0) return true;
    for (const t of this.towers) {
      if (t.type !== 'sonar') continue;
      const def = TOWER_TYPES.sonar;
      const kb = 0;
      const range = def.range * (1 + t.state.rangeBoost + kb);
      if (Math.hypot(e.x - t.x, e.y - t.y) <= range) return true;
    }
    return false;
  }

  pickTarget(t, range) {
    let best = null, bestT = -1, bestBoss = false;
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      if (!this.isRevealed(e)) continue;
      const dist = Math.hypot(e.x - t.x, e.y - t.y);
      if (dist > range) continue;
      const isBoss = !!ENEMY_TYPES[e.type].boss;
      if (isBoss && !bestBoss) {
        best = e; bestT = e.t; bestBoss = true;
        continue;
      }
      if (bestBoss && !isBoss) continue;
      if (e.t > bestT) {
        bestT = e.t;
        best = e;
      }
    }
    return best;
  }

  fire(t, target, baseDmg, range) {
    const def = TOWER_TYPES[t.type];
    const st = t.state;
    const opts = {
      frozenAmp: st.frozenAmp,
      fearAmp: st.fearAmp,
      chillBonus: st.chill,
      cascade: st.cascade,
      trueDamage: false,
    };

    const dist = Math.hypot(target.x - t.x, target.y - t.y);
    this.effects.push({
      kind: 'shot', x1: t.x, y1: t.y, x2: target.x, y2: target.y,
      t: 0, dur: 0.18, color: def.color, thick: t.type === 'harpoon' ? 3.2 : 1.6,
    });

    if (t.type === 'harpoon') {
      let dmg = baseDmg;
      const d = ENEMY_TYPES[target.type];
      if (d.armor > 0) dmg *= 1.65;
      if (st.rangeBonus && dist > range * 0.45) dmg *= 1.6;
      const dealt = this.applyDamage(target, dmg, t, opts);
      if (st.bleed && !target.dead) {
        target.bleed = 14;
        target.bleedDur = 3.5;
      }
      if (st.execute && !ENEMY_TYPES[target.type].boss && target.hp < target.maxHp * 0.18 && target.hp > 0) {
        this.applyDamage(target, 99999, t, { ...opts, trueDamage: true });
      }
      if (st.pierce) {
        // hit everyone along the shot line
        const ang = Math.atan2(target.y - t.y, target.x - t.x);
        for (const e of this.enemies) {
          if (e.dead || e === target) continue;
          const dx = e.x - t.x, dy = e.y - t.y;
          const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
          if (proj < 0 || proj > range + 40) continue;
          const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
          if (perp < 26 + ENEMY_TYPES[e.type].radius) {
            this.applyDamage(e, dmg * 0.75, t, opts);
            this.effects.push({ kind: 'shot', x1: t.x, y1: t.y, x2: e.x, y2: e.y, t: 0, dur: 0.16, color: def.color, thick: 1.2 });
          }
        }
      }
      return;
    }

    if (t.type === 'jelly') {
      const hit = new Set();
      let cur = target;
      let dmg = baseDmg * (t.upgrade === 'jelly.tempest' ? 1.3 : 1);
      let chain = st.chain;
      let prev = { x: t.x, y: t.y };
      while (cur && chain > 0) {
        hit.add(cur.id);
        this.effects.push({ kind: 'chain', x1: prev.x, y1: prev.y, x2: cur.x, y2: cur.y, t: 0, dur: 0.22, color: '#3dffd0' });
        this.applyDamage(cur, dmg, t, opts);
        if (st.freezeChance > 0 && this.rng() < st.freezeChance && !ENEMY_TYPES[cur.type].slowImmune) {
          cur.freeze = Math.max(cur.freeze, st.freezeDur);
          this.effects.push({ kind: 'freeze', x: cur.x, y: cur.y, t: 0, dur: 0.5, color: '#9be7ff' });
        }
        prev = { x: cur.x, y: cur.y };
        dmg *= 0.72;
        chain--;
        // next nearest
        let next = null, nd = 1e9;
        for (const e of this.enemies) {
          if (e.dead || hit.has(e.id)) continue;
          const dd = Math.hypot(e.x - prev.x, e.y - prev.y);
          if (dd < 170 && dd < nd) { nd = dd; next = e; }
        }
        cur = next;
      }
      return;
    }

    if (t.type === 'sonar') {
      this.applyDamage(target, baseDmg, t, opts);
      target.markDur = 3.2;
      target.markPct = st.markPct;
      if (st.disableAbilities) {
        target.burstActive = 0;
        target.burstCd = Math.max(target.burstCd, 3);
        if (target.shield > 0) {
          target.shield = Math.max(0, target.shield - 45);
          target.shieldCd = 4;
          this.effects.push({ kind: 'drain', x: target.x, y: target.y, t: 0, dur: 0.35, color: '#5ce1ff' });
        }
      }
      if (ENEMY_TYPES[target.type].stealth) target.revealed = 3.5;
      this.effects.push({ kind: 'mark', x: target.x, y: target.y, t: 0, dur: 0.4, color: '#5ce1ff' });
      return;
    }

    if (t.type === 'anemone') {
      this.applyDamage(target, baseDmg, t, opts);
      if (!ENEMY_TYPES[target.type].slowImmune) {
        target.slow = Math.max(target.slow, st.slowPct);
        target.slowDur = 1.65;
      }
      if (st.chill) target.chill = 2.2;
      if (st.stunChance > 0 && this.rng() < st.stunChance) {
        if (st.stunAll) {
          for (const e of this.enemies) {
            if (e.dead || ENEMY_TYPES[e.type].slowImmune) continue;
            if (Math.hypot(e.x - t.x, e.y - t.y) <= range) {
              e.stun = Math.max(e.stun, st.stunDur);
            }
          }
          this.effects.push({ kind: 'pulse', x: t.x, y: t.y, t: 0, dur: 0.5, color: '#c58cff', size: range * 0.8 });
        } else {
          target.stun = Math.max(target.stun, st.stunDur);
          this.effects.push({ kind: 'stun', x: target.x, y: target.y, t: 0, dur: 0.35, color: '#c58cff' });
        }
      }
      return;
    }

    if (t.type === 'lure') {
      this.applyDamage(target, baseDmg, t, opts);
      if (!ENEMY_TYPES[target.type].boss) {
        const before = target.t;
        target.t = Math.max(0, target.t - st.pull);
        if (target.t < before) {
          this.effects.push({ kind: 'pull', x: target.x, y: target.y, t: 0, dur: 0.4, color: '#ff5c8a' });
        }
      }
      if (st.fear && !ENEMY_TYPES[target.type].boss) {
        if (this.rng() < 0.55) {
          target.fear = st.fearDur;
          this.effects.push({ kind: 'fear', x: target.x, y: target.y, t: 0, dur: 0.45, color: '#ff5c8a' });
        }
      }
      return;
    }

    // vent
    this.applyDamage(target, baseDmg, t, opts);
    target.burn = st.burnDps;
    target.burnStacks = Math.min(st.burnMax, (target.burnStacks || 0) + 1);
    target.burnDur = Math.max(target.burnDur, st.burnDur);
    if (st.splash && t.shots % 4 === 0) {
      for (const e of this.enemies) {
        if (e.dead || e === target) continue;
        if (Math.hypot(e.x - target.x, e.y - target.y) < 95) {
          this.applyDamage(e, baseDmg * 0.7, t, opts);
          e.burn = st.burnDps;
          e.burnStacks = Math.min(st.burnMax, (e.burnStacks || 0) + 1);
          e.burnDur = 2.0;
        }
      }
      this.effects.push({ kind: 'pulse', x: target.x, y: target.y, t: 0, dur: 0.45, color: '#ff7a45', size: 95 });
    }
  }

  // run to completion (script mode)
  run(maxSeconds = 60 * 55) {
    const steps = Math.ceil(maxSeconds / DT);
    for (let i = 0; i < steps; i++) {
      this.step(DT);
      if (this.status !== 'playing') break;
    }
    return this.result();
  }

  result() {
    return {
      wave: this.wave,
      lives: this.lives,
      won: this.status === 'won',
      status: this.status,
      credits: Math.floor(this.credits),
      kills: this.kills,
      leaks: this.leaks,
      time: this.time,
    };
  }
}

function ordersByWave(orders) {
  const map = new Map();
  for (const o of orders) {
    const w = o.wave | 0;
    if (!map.has(w)) map.set(w, []);
    map.get(w).push(o);
  }
  for (const list of map.values()) {
    list.sort((a, b) => {
      const rank = (x) => (x.action === 'build' ? 0 : x.action === 'upgrade' ? 1 : 2);
      return rank(a) - rank(b);
    });
  }
  return map;
}

// ---------------------------------------------------------------------------
// Public script API payload
// ---------------------------------------------------------------------------
export function publicTowers() {
  return PURCHASES.map((p) => ({
    id: p.id,
    name: p.name,
    cost: p.cost,
    kind: p.kind,
    role: p.role,
    blurb: p.blurb,
    from: p.from || null,
    base: p.base || p.id,
    color: p.color,
    ...(TOWER_TYPES[p.id] ? {
      range: TOWER_TYPES[p.id].range,
      damage: TOWER_TYPES[p.id].damage,
      rate: TOWER_TYPES[p.id].rate,
    } : {}),
  }));
}

export function publicSpots() {
  return SPOTS.map((s) => ({ x: s.x, y: s.y }));
}

export function play(seed, orders = []) {
  const sim = new Sim(seed, { orders });
  return sim.run();
}

export function playVerbose(seed, orders = []) {
  const sim = new Sim(seed, { orders });
  const res = sim.run();
  return { ...res, log: sim._orderLog, leaksByEnemy: sim.stats.leaksByEnemy };
}
