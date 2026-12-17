// HADAL BREACH - static game data: map, towers, enemies, waves.
// Pure data + tiny geometry helpers. No DOM, no side effects (importable by Node).

export const GRID = { w: 39, h: 25, cell: 40 };
export const CELL = GRID.cell;

// Trench route in grid cells. Last point sits one cell outside the right edge (the hatchery).
export const PATH_CELLS = [
  [0, 6], [8, 6], [8, 14], [16, 14], [16, 4],
  [24, 4], [24, 18], [31, 18], [31, 10], [39, 10],
];

export const START_LIVES = 20;
export const START_GOLD = 320;

export function gx(x) { return x * CELL + CELL / 2; }
export function gy(y) { return y * CELL + CELL / 2; }

// Build the polyline (world pixels) + cumulative length, so enemies can travel smoothly.
export function buildPath() {
  const pts = PATH_CELLS.map(([x, y]) => ({ x: gx(x), y: gy(y) }));
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  const cells = [];
  const seen = new Set();
  for (let i = 1; i < PATH_CELLS.length; i++) {
    const [ax, ay] = PATH_CELLS[i - 1], [bx, by] = PATH_CELLS[i];
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
    const steps = Math.abs(bx - ax) + Math.abs(by - ay);
    let cx = ax, cy = ay;
    for (let k = 0; ; k++) {
      const key = cx + ',' + cy;
      if (!seen.has(key)) { seen.add(key); cells.push({ x: cx, y: cy, sx: gx(cx), sy: gy(cy), d: cum[i - 1] + k * CELL }); }
      if (cx === bx && cy === by) break;
      cx += dx; cy += dy;
    }
  }
  return { pts, cum, total, cells, cellSet: seen };
}

export const PATH = buildPath();

// Every buildable cell: orthogonal neighbours of the trench that are not trench itself.
export function buildSpots() {
  const spots = [];
  const seen = new Set();
  for (const c of PATH.cells) {
    const nbrs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of nbrs) {
      const x = c.x + dx, y = c.y + dy;
      if (x < 0 || y < 0 || x >= GRID.w || y >= GRID.h) continue;
      const key = x + ',' + y;
      if (PATH.cellSet.has(key) || seen.has(key)) continue;
      seen.add(key);
      spots.push({ id: spots.length, x, y, sx: gx(x), sy: gy(y), prog: c.d / Math.max(1, PATH.total) });
    }
  }
  return spots;
}

export const SPOTS = buildSpots();
export const SPOT_AT = new Map(SPOTS.map(s => [s.x + ',' + s.y, s]));

// ---------------------------------------------------------------------------
// Damage types and how armour eats them.
//   physical : full armour subtracts
//   thermal  : half armour subtracts
//   shock    : quarter armour subtracts
//   pierce   : ignores armour entirely
export const ARMOR_FACTOR = { physical: 1.0, thermal: 0.5, shock: 0.25, pierce: 0 };

export const TOWERS = {
  polyp: {
    id: 'polyp', name: 'Polyp Spitter', hotkey: '1', cost: 60, color: '#ff8f6b', accent: '#ffd2a8',
    role: 'Single target',
    blurb: 'Coral lance. Reliable damage, hates armour.',
    levels: [
      { name: 'Polyp Spitter', behavior: 'bolt', dmg: 18, rate: 1.15, range: 8.0, dmgType: 'physical', bypass: 0, targets: 1,
        upName: 'Barbed Spines', upCost: 70, upDesc: 'Spines punch through 5 armour. +40% damage.' },
      { name: 'Barbed Spitter', behavior: 'bolt', dmg: 26, rate: 1.25, range: 8.4, dmgType: 'physical', bypass: 5, targets: 1,
        upName: 'Split Bloom', upCost: 130, upDesc: 'Splits into two spines, hitting 2 targets.' },
      { name: 'Split Bloom', behavior: 'bolt', dmg: 34, rate: 1.35, range: 8.8, dmgType: 'physical', bypass: 5, targets: 2,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  salt: {
    id: 'salt', name: 'Salt Snare', hotkey: '2', cost: 70, color: '#c7d7ff', accent: '#ffffff',
    role: 'Control',
    blurb: 'Brine trap. No damage - it grinds armour off and holds the line.',
    levels: [
      { name: 'Salt Snare', behavior: 'snare', dmg: 0, rate: 0, range: 4.0, dmgType: 'physical', slow: 0.6, corrode: 0.25,
        upName: 'Brine Bloom', upCost: 90, upDesc: 'Slow 80%, strips 45% armour, wider field.' },
      { name: 'Brine Bloom', behavior: 'snare', dmg: 0, rate: 0, range: 4.5, dmgType: 'physical', slow: 0.8, corrode: 0.45,
        upName: 'Deadweight', upCost: 150, upDesc: 'Roots targets solid and bleeds 22 damage/s.' },
      { name: 'Deadweight', behavior: 'snare', dmg: 24, rate: 0, range: 5.0, dmgType: 'physical', slow: 1, corrode: 0.6, root: true, dot: 22,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  frost: {
    id: 'frost', name: 'Frost Polyp', hotkey: '3', cost: 90, color: '#7fd7ff', accent: '#dcf6ff',
    role: 'Control / debuff',
    blurb: 'Darts of supercooled brine. Chills targets, and chilled things break easier.',
    levels: [
      { name: 'Frost Polyp', behavior: 'dart', dmg: 11, rate: 0.95, range: 7.0, dmgType: 'thermal', slow: 0.35, slowTime: 1.6,
        upName: 'Rime Glands', upCost: 85, upDesc: 'Chill 50%, and chilled targets take +18% damage.' },
      { name: 'Rime Polyp', behavior: 'dart', dmg: 14, rate: 1.05, range: 7.4, dmgType: 'thermal', slow: 0.5, slowTime: 2.0, brittle: 0.18,
        upName: 'Deep Chill', upCost: 145, upDesc: 'Becomes an aura: chills everything in range.' },
      { name: 'Deep Chill', behavior: 'chillaura', dmg: 0, rate: 0, range: 8.0, dmgType: 'thermal', slow: 0.45, slowTime: 99, brittle: 0.14,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  pearl: {
    id: 'pearl', name: 'Pearl Vault', hotkey: '4', cost: 100, color: '#ffd76b', accent: '#fff3c4',
    role: 'Economy',
    blurb: 'Cultured clam. Pays out every few breaths and hoards interest.',
    levels: [
      { name: 'Pearl Vault', behavior: 'economy', dmg: 0, rate: 0, range: 0, interval: 9, income: 13,
        upName: 'Bigger Lode', upCost: 110, upDesc: '+18 income per cycle, and 5% interest on your gold.' },
      { name: 'Lode Vault', behavior: 'economy', dmg: 0, rate: 0, range: 0, interval: 9, income: 22, interest: 0.05,
        upName: 'Tithe', upCost: 160, upDesc: 'Kills within range pay 4 extra gold.' },
      { name: 'Tithe Vault', behavior: 'economy', dmg: 0, rate: 0, range: 5.6, interval: 9, income: 46, interest: 0.05, tithe: 4,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  anemone: {
    id: 'anemone', name: 'Static Anemone', hotkey: '5', cost: 110, color: '#b78bff', accent: '#e6d8ff',
    role: 'Chain damage',
    blurb: 'Arcs through water. Chains between bodies - useless against iron.',
    levels: [
      { name: 'Static Anemone', behavior: 'zap', dmg: 28, rate: 0.85, range: 7.0, dmgType: 'shock', chains: 3, falloff: 0.72,
        upName: 'Long Reach', upCost: 120, upDesc: 'Chains to 5 bodies.' },
      { name: 'Deep Static', behavior: 'zap', dmg: 28, rate: 0.95, range: 7.4, dmgType: 'shock', chains: 5, falloff: 0.78,
        upName: 'Conduct', upCost: 170, upDesc: '+35% damage, shocked targets conduct to more.' },
      { name: 'Conduct Anemone', behavior: 'zap', dmg: 39, rate: 1.0, range: 7.8, dmgType: 'shock', chains: 5, falloff: 0.82, conduct: true,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  vent: {
    id: 'vent', name: 'Vent Scalder', hotkey: '6', cost: 120, color: '#ff6a3d', accent: '#ffd08a',
    role: 'Area damage',
    blurb: 'Taps the black smoker. Scalds a whole knot of bodies at once.',
    levels: [
      { name: 'Vent Scalder', behavior: 'burst', dmg: 38, rate: 0.5, range: 8.0, dmgType: 'thermal', radius: 1.0,
        upName: 'Smoke Ring', upCost: 115, upDesc: 'Bigger blast and leaves a scalding pool.' },
      { name: 'Smoke Scalder', behavior: 'burst', dmg: 48, rate: 0.55, range: 8.4, dmgType: 'thermal', radius: 1.45, pool: { dps: 22, time: 3.2, radius: 1.3 },
        upName: 'Boiling Sea', upCost: 185, upDesc: 'Pool lasts longer, wider, and slows what swims in it.' },
      { name: 'Boiling Scalder', behavior: 'burst', dmg: 60, rate: 0.6, range: 8.8, dmgType: 'thermal', radius: 1.7, pool: { dps: 30, time: 6, radius: 1.7, slow: 0.3 },
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  censer: {
    id: 'censer', name: 'Resonant Censer', hotkey: '7', cost: 130, color: '#8fffc4', accent: '#dcffee',
    role: 'Support',
    blurb: 'Sings in a pressure tone. Nearby towers fire faster.',
    levels: [
      { name: 'Resonant Censer', behavior: 'censer', dmg: 0, rate: 0, range: 5.0, dmgType: 'physical', rateBoost: 0.22,
        upName: 'Harmonic', upCost: 120, upDesc: 'Also grants +14% damage.' },
      { name: 'Harmonic Censer', behavior: 'censer', dmg: 0, rate: 0, range: 5.4, dmgType: 'physical', rateBoost: 0.28, dmgBoost: 0.14,
        upName: 'Harmonic Apex', upCost: 190, upDesc: 'Nearby towers gain +25% critical chance.' },
      { name: 'Apex Censer', behavior: 'censer', dmg: 0, rate: 0, range: 5.8, dmgType: 'physical', rateBoost: 0.3, dmgBoost: 0.16, critBoost: 0.25,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
  harpoon: {
    id: 'harpoon', name: 'Nacre Harpoon', hotkey: '8', cost: 150, color: '#ffe9a8', accent: '#fffbe8',
    role: 'Heavy single target',
    blurb: 'Shell-cracker gun. Ignores armour. Slow, expensive, decisive.',
    levels: [
      { name: 'Nacre Harpoon', behavior: 'harpoon', dmg: 95, rate: 0.5, range: 13.0, dmgType: 'pierce', pierce: 1,
        upName: 'Twin Load', upCost: 140, upDesc: 'Loads two harpoons, two targets, +25% damage.' },
      { name: 'Twin Harpoon', behavior: 'harpoon', dmg: 96, rate: 0.55, range: 12.5, dmgType: 'pierce', pierce: 1, shots: 2,
        upName: 'Line Lance', upCost: 210, upDesc: 'Harpoons skewer up to 3 bodies in a line.' },
      { name: 'Line Lance', behavior: 'harpoon', dmg: 112, rate: 0.58, range: 13.0, dmgType: 'pierce', pierce: 2, shots: 2,
        upName: null, upCost: 0, upDesc: '' },
    ],
  },
};

export const TOWER_LIST = Object.values(TOWERS);
export const TOWER_COSTS = Object.fromEntries(TOWER_LIST.map(t => [t.id, t.cost]));

// ---------------------------------------------------------------------------
// Enemies
export const ENEMIES = {
  brinworm: {
    id: 'brinworm', name: 'Brinworm', hp: 58, speed: 2.4, armor: 0, bounty: 5, leak: 1, r: 11,
    blurb: 'Segmented scavenger. Numerous and cheap.',
  },
  medusa: {
    id: 'medusa', name: 'Jet Medusa', hp: 72, speed: 3.6, armor: 0, bounty: 5, leak: 1, r: 10, erratic: true,
    blurb: 'Drifts fast and weaves. Outruns slow towers.',
  },
  crab: {
    id: 'crab', name: 'Hadal Crab', hp: 135, speed: 1.7, armor: 9, bounty: 10, leak: 1, r: 13,
    blurb: 'Plated. Flat armour blunts raw damage.',
  },
  squid: {
    id: 'squid', name: 'Siphon Squid', hp: 95, speed: 2.1, armor: 2, bounty: 7, leak: 1, r: 12, shield: 75, shieldRegen: 7,
    blurb: 'Shielded. Armor soaks bursts - break it fast or not at all.',
  },
  anglerling: {
    id: 'anglerling', name: 'Anglerling', hp: 130, speed: 1.85, armor: 3, bounty: 10, leak: 1, r: 12, heal: 16, healRadius: 2.6,
    blurb: 'Mends nearby swarm. Kill it first.',
  },
  drifter: {
    id: 'drifter', name: 'Spore Drifter', hp: 105, speed: 1.9, armor: 1, bounty: 8, leak: 1, r: 13, split: { type: 'brinling', count: 2 },
    blurb: 'Bursts into a pair of brinlings when killed.',
  },
  crawler: {
    id: 'crawler', name: 'Thermal Crawler', hp: 215, speed: 1.8, armor: 6, bounty: 12, leak: 1, r: 13,
    immune: ['thermal'], slowResist: 0.5,
    blurb: 'Lives in hot water. Immune to heat.',
  },
  gulper: {
    id: 'gulper', name: 'Iron Gulper', hp: 290, speed: 1.55, armor: 8, bounty: 15, leak: 2, r: 14,
    immune: ['shock'], slowResist: 0.25,
    blurb: 'Iron-scaled. Arcs pass straight through it.',
  },
  ghostray: {
    id: 'ghostray', name: 'Ghost Ray', hp: 155, speed: 2.6, armor: 0, bounty: 12, leak: 1, r: 13,
    phase: 0.35, phaseSlowImmune: true,
    blurb: 'Phases in and out of the water. Hard to hold still.',
  },
  broodmother: {
    id: 'broodmother', name: 'Broodmother', hp: 350, speed: 1.6, armor: 5, bounty: 18, leak: 2, r: 15,
    spawns: { type: 'brinling', every: 3.4, max: 9 },
    blurb: 'Broadcasts brinlings while it lives.',
  },
  hulk: {
    id: 'hulk', name: 'Barnacle Hulk', hp: 560, speed: 1.05, armor: 18, bounty: 22, leak: 3, r: 17,
    slowResist: 0.4,
    blurb: 'A walking reef. Armoured and slow to be stopped.',
  },
  brinling: {
    id: 'brinling', name: 'Brinling', hp: 34, speed: 2.8, armor: 0, bounty: 2, leak: 1, r: 8,
    blurb: 'Spawn. Fast, fragile, everywhere.',
  },
  leviathan: {
    id: 'leviathan', name: 'Leviathan', hp: 4200, speed: 0.9, armor: 14, bounty: 150, leak: 10, r: 26,
    slowResist: 0.8, immune: ['shock'], summons: { type: 'medusa', every: 4.5, max: 8 },
    blurb: 'Something enormous is coming up the trench.',
  },
};

// ---------------------------------------------------------------------------
// Waves. group: { type, count, gap (seconds between), delay (seconds before first), hp? }
// hp multiplier rises with the wave number; bosses override it.
// Difficulty knobs - swept by tools/sweep.mjs to hit the target curve.
export const TUNING = { hpA: 0.08, hpB: 0.027, bountyK: 0.15, startGold: 320, lives: 20, rangeK: 1.0 };

export function hpMul(w) {
  return 1 + TUNING.hpA * (w - 1) + TUNING.hpB * (w - 1) * (w - 1);
}

const W = (groups, extra = {}) => Object.assign({ groups }, extra);

export const WAVES = [
  W([{ type: 'brinworm', count: 8, gap: 1.1 }]),
  W([{ type: 'brinworm', count: 10, gap: 1.0 }, { type: 'medusa', count: 2, gap: 1.6, delay: 6 }]),
  W([{ type: 'brinworm', count: 12, gap: 0.9 }]),
  W([{ type: 'brinworm', count: 14, gap: 0.8 }, { type: 'medusa', count: 3, gap: 1.5, delay: 5 }]),
  W([{ type: 'crab', count: 4, gap: 1.7 }, { type: 'brinworm', count: 8, gap: 0.7, delay: 3 }]),
  W([{ type: 'crab', count: 6, gap: 1.4 }, { type: 'squid', count: 3, gap: 1.6, delay: 4 }, { type: 'brinworm', count: 6, gap: 0.6, delay: 9 }]),
  W([{ type: 'drifter', count: 6, gap: 1.4 }, { type: 'brinworm', count: 10, gap: 0.6, delay: 3 }]),
  W([{ type: 'crab', count: 8, gap: 1.1 }, { type: 'medusa', count: 8, gap: 0.6, delay: 4 }, { type: 'anglerling', count: 2, gap: 3, delay: 8 }]),
  W([{ type: 'crawler', count: 5, gap: 1.4 }, { type: 'brinworm', count: 10, gap: 0.5, delay: 3 }, { type: 'squid', count: 4, gap: 1.2, delay: 9 }]),
  W([{ type: 'leviathan', count: 1, hp: 2600, leak: 4 }, { type: 'brinworm', count: 10, gap: 0.6, delay: 6 }]),
  W([{ type: 'crawler', count: 7, gap: 1.0 }, { type: 'crab', count: 9, gap: 0.9, delay: 4 }]),
  W([{ type: 'ghostray', count: 7, gap: 0.8 }, { type: 'anglerling', count: 3, gap: 2.4, delay: 4 }, { type: 'brinworm', count: 9, gap: 0.6, delay: 9 }]),
  W([{ type: 'hulk', count: 2, gap: 4.5 }, { type: 'crab', count: 10, gap: 0.8, delay: 3 }, { type: 'drifter', count: 5, gap: 1.2, delay: 9 }]),
  W([{ type: 'gulper', count: 6, gap: 1.4 }, { type: 'squid', count: 7, gap: 1.0, delay: 4 }, { type: 'medusa', count: 7, gap: 0.6, delay: 10 }]),
  W([{ type: 'hulk', count: 3, gap: 3.6 }, { type: 'anglerling', count: 3, gap: 2.4, delay: 4 }, { type: 'crab', count: 10, gap: 0.7, delay: 8 }]),
  W([{ type: 'crawler', count: 10, gap: 0.8 }, { type: 'broodmother', count: 4, gap: 2.8, delay: 4 }, { type: 'ghostray', count: 6, gap: 1.0, delay: 10 }]),
  W([{ type: 'squid', count: 11, gap: 0.8 }, { type: 'gulper', count: 6, gap: 1.2, delay: 3 }, { type: 'drifter', count: 8, gap: 0.8, delay: 8 }]),
  W([{ type: 'hulk', count: 4, gap: 2.8 }, { type: 'crawler', count: 10, gap: 0.7, delay: 4 }, { type: 'medusa', count: 9, gap: 0.5, delay: 9 }]),
  W([{ type: 'ghostray', count: 9, gap: 0.6 }, { type: 'broodmother', count: 5, gap: 2.5, delay: 3 }, { type: 'crab', count: 11, gap: 0.7, delay: 9 }]),
  W([{ type: 'leviathan', count: 1, hp: 12000, leak: 6 }, { type: 'gulper', count: 8, gap: 1.0, delay: 5 }, { type: 'hulk', count: 4, gap: 3.0, delay: 12 }]),
  W([{ type: 'anglerling', count: 8, gap: 1.6 }, { type: 'squid', count: 16, gap: 0.6, delay: 3 }, { type: 'crawler', count: 14, gap: 0.7, delay: 9 }]),
  W([{ type: 'hulk', count: 8, gap: 2.4 }, { type: 'ghostray', count: 14, gap: 0.45, delay: 4 }, { type: 'drifter', count: 14, gap: 0.6, delay: 10 }]),
  W([{ type: 'gulper', count: 12, gap: 0.9 }, { type: 'broodmother', count: 7, gap: 2.0, delay: 3 }, { type: 'crab', count: 18, gap: 0.5, delay: 9 }]),
  W([{ type: 'anglerling', count: 10, gap: 1.4 }, { type: 'squid', count: 18, gap: 0.5, delay: 3 }, { type: 'medusa', count: 18, gap: 0.35, delay: 8 }]),
  W([{ type: 'hulk', count: 10, gap: 2.0 }, { type: 'crawler', count: 16, gap: 0.5, delay: 4 }, { type: 'ghostray', count: 12, gap: 0.5, delay: 10 }]),
  W([{ type: 'gulper', count: 14, gap: 0.8 }, { type: 'broodmother', count: 8, gap: 1.8, delay: 3 }, { type: 'drifter', count: 18, gap: 0.5, delay: 9 }]),
  W([{ type: 'hulk', count: 12, gap: 1.8 }, { type: 'anglerling', count: 10, gap: 1.2, delay: 4 }, { type: 'squid', count: 20, gap: 0.45, delay: 9 }]),
  W([{ type: 'gulper', count: 16, gap: 0.7 }, { type: 'anglerling', count: 12, gap: 1.0, delay: 4 }, { type: 'squid', count: 22, gap: 0.4, delay: 10 }]),
  W([{ type: 'hulk', count: 14, gap: 1.7 }, { type: 'crawler', count: 18, gap: 0.45, delay: 4 }, { type: 'ghostray', count: 14, gap: 0.4, delay: 10 }]),
  W([{ type: 'leviathan', count: 2, hp: 34000, leak: 8 }, { type: 'hulk', count: 8, gap: 2.2, delay: 6 }, { type: 'crawler', count: 18, gap: 0.5, delay: 12 }]),
];

export const TOTAL_WAVES = WAVES.length;
