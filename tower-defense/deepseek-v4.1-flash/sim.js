// Trenchlight: The Last Lantern — deterministic game simulation.
// Pure JS, no DOM. Shared by the browser game, film mode and window.__td.play().

export const TICK = 1 / 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const PLAY_W = 1520;
export const TOP_H = 70;
export const START_GOLD = 270;
export const START_LIVES = 20;
export const TOTAL_WAVES = 30;
export const SELL_RATE = 0.7;

export const PATH = [
  [-70, 220], [270, 220], [270, 590], [620, 590], [620, 290],
  [1010, 290], [1010, 680], [1300, 680], [1300, 420], [1455, 420],
];

export const PATH_SEGS = [];
export const PATH_LEN = (() => {
  let acc = 0;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [x1, y1] = PATH[i];
    const [x2, y2] = PATH[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    PATH_SEGS.push({ x1, y1, x2, y2, len, start: acc, ang: Math.atan2(y2 - y1, x2 - x1) });
    acc += len;
  }
  return acc;
})();

export function posAt(dist) {
  if (dist <= 0) {
    const s = PATH_SEGS[0];
    return { x: s.x1 + (s.x2 - s.x1) * (dist / s.len), y: s.y1 + (s.y2 - s.y1) * (dist / s.len), ang: s.ang };
  }
  for (const s of PATH_SEGS) {
    if (dist <= s.start + s.len) {
      const k = (dist - s.start) / s.len;
      return { x: s.x1 + (s.x2 - s.x1) * k, y: s.y1 + (s.y2 - s.y1) * k, ang: s.ang };
    }
  }
  const s = PATH_SEGS[PATH_SEGS.length - 1];
  return { x: s.x2, y: s.y2, ang: s.ang };
}

export const CORE = { x: 1455, y: 420 };

// Every place that can be built on.
export const SPOTS = [
  { id: 1, x: 90, y: 115 },
  { id: 2, x: 190, y: 135 },
  { id: 3, x: 365, y: 140 },
  { id: 4, x: 175, y: 315 },
  { id: 5, x: 385, y: 305 },
  { id: 6, x: 165, y: 475 },
  { id: 7, x: 200, y: 655 },
  { id: 8, x: 355, y: 495 },
  { id: 9, x: 440, y: 690 },
  { id: 10, x: 530, y: 180 },
  { id: 11, x: 570, y: 490 },
  { id: 12, x: 715, y: 175 },
  { id: 13, x: 700, y: 480 },
  { id: 14, x: 840, y: 160 },
  { id: 15, x: 820, y: 395 },
  { id: 16, x: 915, y: 170 },
  { id: 17, x: 920, y: 400 },
  { id: 18, x: 1125, y: 190 },
  { id: 19, x: 895, y: 575 },
  { id: 20, x: 925, y: 790 },
  { id: 21, x: 1100, y: 780 },
  { id: 22, x: 1120, y: 450 },
  { id: 23, x: 1205, y: 585 },
  { id: 24, x: 1375, y: 745 },
  { id: 25, x: 1400, y: 570 },
  { id: 26, x: 1420, y: 310 },
];

// ---------------------------------------------------------------------------
// Towers (ordered cheapest first). Hotkeys 1..7 follow this order.
// ---------------------------------------------------------------------------
export const TOWER_ORDER = ['anemone', 'kelp', 'lantern', 'mortar', 'puffer', 'urchin', 'eel'];

export const TOWER_DEFS = {
  anemone: {
    id: 'anemone', name: 'Sting Anemone', cost: 60, color: '#ff6f9f', accent: '#ffd0e0',
    role: 'Rapid ground DPS', targets: 'Ground · first',
    blurb: 'Cheap tentacle lashes. Melts swarms, struggles against armor, cannot touch drifters or hidden foes.',
    levels: [
      { cost: 60, range: 122, cd: 0.42, dmg: 9, hits: 1, ethereal: false,
        desc: 'Lashes one ground enemy with stinging tentacles.' },
      { cost: 65, range: 126, cd: 0.42, dmg: 9, hits: 2, ethereal: false,
        desc: 'Twin Crown — strikes 2 enemies at once, or the same enemy twice.' },
      { cost: 130, range: 132, cd: 0.40, dmg: 11, hits: 2, ethereal: false, slow: 0.25, slowDur: 1.4, vsCtrl: 0.4,
        desc: 'Numbing Venom — hits slow by 25% for 1.4s, and deal +40% damage to slowed, rooted or stunned enemies.' },
    ],
  },
  kelp: {
    id: 'kelp', name: 'Kelp Snare', cost: 70, color: '#5fe08a', accent: '#d6ffd0',
    role: 'Economy + slow zones', targets: 'Ground · first',
    blurb: 'Roots slowing thickets on the path and harvests gold at the end of every wave. Weak damage on its own.',
    levels: [
      { cost: 70, range: 130, cd: 3.0, zoneR: 48, zoneDur: 3.0, zoneSlow: 0.30, income: 5, ethereal: false,
        desc: 'Roots a slowing thicket (30%) on the path. Earns +5 gold at the end of every wave.' },
      { cost: 75, range: 140, cd: 2.8, zoneR: 55, zoneDur: 3.0, zoneSlow: 0.40, zoneDps: 10, income: 11, ethereal: false,
        desc: 'Thorn Weave — thicket grows, slows 40%, and deals 10 damage/s. Earns +11 gold each wave.' },
      { cost: 155, range: 150, cd: 2.6, zoneR: 60, zoneDur: 3.2, zoneSlow: 0.50, zoneDps: 16, income: 18, rootEvery: 6, rootDur: 1.0, bonusGold: 3, reveal: true, ethereal: false,
        desc: "Strangler's Grasp — slows 50%, deals 16 dmg/s, reveals hidden enemies, roots them 1s every 6s, +3 gold for kills inside. Earns +18 gold each wave." },
    ],
  },
  lantern: {
    id: 'lantern', name: 'Lantern Jelly', cost: 80, color: '#ffd45e', accent: '#fff3c4',
    role: 'Light support · reveals', targets: 'Aura · all in light',
    blurb: 'Lights the darkness: reveals hidden enemies and makes everything in the glow take more damage. Powers up nearby towers at higher levels.',
    levels: [
      { cost: 80, range: 180, cd: 1.5, pulse: 3, aura: 0.12, ethereal: true,
        desc: 'Light reveals hidden enemies. Enemies in the aura take +12% damage from all sources; pulses deal 3 true damage.' },
      { cost: 95, range: 200, cd: 1.4, pulse: 4, aura: 0.25, slow: 0.20, rate: 0.15, ethereal: true,
        desc: 'Prism Bloom — light grows: Illuminated becomes +25%, enemies in the aura are slowed 20%, and towers inside attack 15% faster.' },
      { cost: 175, range: 225, cd: 1.3, pulse: 6, aura: 0.40, slow: 0.30, rate: 0.25, dmgBuff: 0.20, ethereal: true,
        desc: 'Sunfire Bloom — Illuminated +40%, slow 30%, pulses deal 6 true damage; towers in the aura gain +25% attack speed and +20% damage.' },
    ],
  },
  mortar: {
    id: 'mortar', name: 'Barnacle Mortar', cost: 85, color: '#ff9a4d', accent: '#ffe0b0',
    role: 'Lobbed area damage', targets: 'Ground · densest cluster',
    blurb: 'Lobs shells at the thickest crowd. Great against packs and armor, useless against drifters and hidden lurkers until upgraded.',
    levels: [
      { cost: 85, range: 205, cd: 2.3, dmg: 28, radius: 62, ethereal: false,
        desc: 'Lobs a pearl shell at the densest cluster. Explosive splash (halves armor); ground only.' },
      { cost: 85, range: 215, cd: 2.2, dmg: 30, radius: 60, bomblets: 3, bombDmg: 16, bombRadius: 38, ethereal: false,
        desc: 'Cluster Shell — impact scatters 3 bomblets (16 dmg each) across a wider area.' },
      { cost: 170, range: 225, cd: 2.1, dmg: 38, radius: 64, bomblets: 3, bombDmg: 18, bombRadius: 40, pool: { r: 62, dur: 3.5, dps: 14 }, reveal: true, ethereal: false,
        desc: 'Brinefire — shells leave a scalding brine pool (14 dmg/s, 3.5s); the blast reveals hidden enemies.' },
    ],
  },
  puffer: {
    id: 'puffer', name: 'Tide Puffer', cost: 90, color: '#6ee0c8', accent: '#d0fff4',
    role: 'Knockback + clustering', targets: 'Ground · around itself',
    blurb: 'Inflates to shove crowds back along the path and set them up for area attacks. Bosses and Darts ignore the shove.',
    levels: [
      { cost: 90, range: 115, cd: 3.2, dmg: 14, kb: 30, ethereal: false,
        desc: 'Puffs a pressure wave that damages and knocks nearby ground enemies 30px back.' },
      { cost: 90, range: 130, cd: 3.0, dmg: 20, kb: 50, expose: 0.25, exposeDur: 2.5, ethereal: false,
        desc: 'Chain Puff — knocks enemies back 50px and leaves them Exposed (+25% damage taken for 2.5s).' },
      { cost: 165, range: 135, cd: 2.8, dmg: 26, kb: 55, expose: 0.25, exposeDur: 3.0, vortexEvery: 7, vortexRange: 160, vortexR: 95, vortexDur: 2.5, vortexDrag: 28, vortexDps: 12, ethereal: false,
        desc: 'Undertow — every 7s opens a whirlpool within range 160 that drags enemies backward 28px/s for 2.5s, bunching them up for area attacks.' },
    ],
  },
  urchin: {
    id: 'urchin', name: 'Spine Urchin', cost: 95, color: '#b48cff', accent: '#e8dcff',
    role: 'Long range · armor piercer', targets: 'Ground (L2: all) · strongest',
    blurb: 'Sniper spines that ignore armor and pick the biggest threat. Upgrades reach drifters, pierce lines, mark targets and shred Heavy enemies.',
    levels: [
      { cost: 95, range: 240, cd: 1.5, dmg: 34, ethereal: false, pierce: 0,
        desc: 'Hurls armor-piercing spines at the strongest enemy in range (highest max HP).' },
      { cost: 95, range: 250, cd: 1.4, dmg: 40, ethereal: true, pierce: 2, pierceMul: 0.7,
        desc: 'Skyward Spines — can hit ethereal drifters; spines pierce 2 more enemies in a line for 70% damage.' },
      { cost: 185, range: 260, cd: 1.35, dmg: 48, ethereal: true, pierce: 2, pierceMul: 0.8, mark: true, vsHeavy: 0.35,
        desc: "Predator's Gaze — spines pierce deeper (80%), Mark every target hit (+25% damage taken from all sources, 4s), and deal +35% damage to Heavy enemies." },
    ],
  },
  eel: {
    id: 'eel', name: 'Voltaic Eel', cost: 100, color: '#5ed7ff', accent: '#d6f6ff',
    role: 'Chain lightning · anti-ethereal', targets: 'Ground + ethereal · best chain',
    blurb: 'Lightning ignores armor and leaps between nearby enemies. Hits ethereal drifters; weak against lone tanks.',
    levels: [
      { cost: 100, range: 140, cd: 0.95, dmg: 18, chains: 2, jump: 100, falloff: 0.7, ethereal: true,
        desc: 'Arcs lightning that ignores armor and chains to 2 nearby enemies. Hits ethereal drifters.' },
      { cost: 100, range: 150, cd: 0.85, dmg: 22, chains: 4, jump: 115, falloff: 0.8, ethereal: true,
        desc: 'Forked Storm — chains to 4 extra enemies with stronger jumps (80%).' },
      { cost: 180, range: 155, cd: 0.80, dmg: 26, chains: 5, jump: 120, falloff: 0.85, ethereal: true, novaEvery: 3, novaDmg: 45, novaStun: 0.5,
        desc: 'Tidecaller Nova — every 3rd strike blasts ALL enemies in range for 45 lightning damage and stuns non-heavy enemies for 0.5s.' },
    ],
  },
};

export const TOWER_LIST = TOWER_ORDER.map((id) => {
  const d = TOWER_DEFS[id];
  let total = 0;
  const upgrades = d.levels.slice(1).map((l) => { total += l.cost; return total; });
  return { id: d.id, name: d.name, cost: d.cost, role: d.role, upgradeCosts: d.levels.slice(1).map((l) => l.cost), hotkey: TOWER_ORDER.indexOf(id) + 1 };
});

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------
export const ENEMY_DEFS = {
  minnow: {
    name: 'Lantern Minnow', short: 'Minnow', hp: 28, speed: 66, armor: 0, bounty: 2, leak: 1, r: 11, color: '#7fe7ff',
    traits: ['swarm'], hint: 'Comes in schools. Area damage and fast tentacles clear them.',
  },
  crab: {
    name: 'Crab Husk', short: 'Crab', hp: 100, speed: 44, armor: 8, bounty: 4, leak: 1, r: 17, color: '#ffb15c',
    armored: true,
    hint: 'Armored: subtracts 8 from every physical hit. Use pierce spines, lightning or explosive shells.',
  },
  drifter: {
    name: 'Drifter Jelly', short: 'Drifter', hp: 60, speed: 56, armor: 0, bounty: 3, leak: 1, r: 14, color: '#c89bff', ethereal: true,
    traits: ['ethereal'],
    hint: 'Ethereal: Anemones, Mortars, Kelp and Puffers cannot touch it. Use Voltaic Eels, Lanterns, or Spine Urchins upgraded to level 2.',
  },
  stalker: {
    name: 'Ink Stalker', short: 'Stalker', hp: 75, speed: 88, armor: 0, bounty: 4, leak: 1, r: 14, color: '#93a0ff', hidden: true,
    traits: ['hidden'],
    hint: 'Hidden: untargetable in darkness. Reveal it with Lantern Jelly light, Urchin L3 Predator\u2019s Gaze, Kelp L3 vines, or Mortar L3 brine.',
  },
  golem: {
    name: 'Brine Golem', short: 'Golem', hp: 480, speed: 32, armor: 5, bounty: 9, leak: 2, r: 23, color: '#7fa6a0', heavy: true,
    traits: ['heavy', 'armored'],
    hint: 'Heavy and armored: immune to knockback and drag, halved slows and stuns. Armor-piercing damage works best.',
  },
  mender: {
    name: 'Mender Wrasse', short: 'Mender', hp: 150, speed: 48, armor: 0, bounty: 5, leak: 1, r: 15, color: '#7dffb3', healer: true, healing: 0.03, healR: 150,
    traits: ['healer'],
    hint: 'Healer: restores 3% max HP per second to nearby allies. Kill it first or burst the pack down.',
  },
  splitter: {
    name: 'Spore Puffer', short: 'Splitter', hp: 170, speed: 40, armor: 2, bounty: 4, leak: 1, r: 18, color: '#d6e86b', splits: 2,
    traits: ['splitter'],
    hint: 'Splitter: bursts into two fast Sporelings when killed. Finish it far from the Core.',
  },
  sporeling: {
    name: 'Sporeling', short: 'Sporeling', hp: 24, speed: 84, armor: 0, bounty: 1, leak: 1, r: 9, color: '#e9f58f', noCodex: true,
    traits: ['swarm'], hint: 'Fast spawn of a Spore Puffer.',
  },
  dart: {
    name: 'Dart Siphon', short: 'Dart', hp: 48, speed: 150, armor: 0, bounty: 3, leak: 1, r: 11, color: '#ff8f6b', ctrlImmune: true,
    traits: ['ctrlImmune'],
    hint: 'Uncontrollable: immune to slows, roots, knockback and drag. Needs raw damage along the whole path.',
  },
  squid: {
    name: 'Shield Squid', short: 'Squid', hp: 120, speed: 50, armor: 0, bounty: 5, leak: 1, r: 15, color: '#6bd5ff', shield: 90, shieldRegen: 3.5,
    traits: ['shield'],
    hint: 'Regenerating shield: absorbs 90 damage and recharges after 3.5s without damage. Burst it quickly.',
  },
  boss_gulper: {
    name: 'The Gulper', short: 'Gulper', hp: 1150, speed: 34, armor: 5, bounty: 35, leak: 4, r: 34, color: '#ffcf5c', heavy: true, boss: true, spawner: { every: 6, type: 'minnow', count: 2 },
    traits: ['boss', 'heavy', 'armored', 'spawner'],
    hint: 'Boss: heavy and armored. Spits two minnows every 5 seconds.',
  },
  boss_warden: {
    name: 'Tide Warden', short: 'Warden', hp: 3600, speed: 30, armor: 8, bounty: 65, leak: 6, r: 38, color: '#ff9d5c', heavy: true, boss: true, shield: 250,
    shieldPulse: { every: 7, amount: 350, cap: 750 },
    traits: ['boss', 'heavy', 'armored', 'shield'],
    hint: 'Boss: armored heavy with a shield bubble. Every 7s it gains +350 shield (max 750). Piercing spines, marks and focused burst crack it.',
  },
  boss_sovereign: {
    name: 'Ink Sovereign', short: 'Sovereign', hp: 6000, speed: 36, armor: 4, bounty: 85, leak: 6, r: 38, color: '#b08cff', heavy: true, boss: true, hidden: true, spawner: { every: 8, type: 'stalker', count: 2 },
    traits: ['boss', 'heavy', 'hidden', 'spawner'],
    hint: 'Boss: hidden in darkness and untargetable until revealed. Bring Lantern light (or L3 reveal towers). Summons Ink Stalkers every 8s.',
  },
  boss_moon: {
    name: 'The Drowned Moon', short: 'Drowned Moon', hp: 13500, speed: 26, armor: 10, bounty: 140, leak: 10, r: 48, color: '#ffe9a8', heavy: true, boss: true, enrageAt: 0.5, enrageSpeed: 1.35, spawner: { every: 8, type: 'splitter', count: 2 },
    traits: ['boss', 'heavy', 'armored', 'enrage', 'spawner'],
    hint: 'Final boss: enormous health and armor. Enrages at 50% HP (+35% speed) and spawns Spore Puffers every 8s.',
  },
};

export const ENEMY_ORDER = ['minnow', 'crab', 'drifter', 'stalker', 'golem', 'mender', 'splitter', 'dart', 'squid', 'boss_gulper', 'boss_warden', 'boss_sovereign', 'boss_moon'];

// ---------------------------------------------------------------------------
// Waves: groups are [type, count, gap, delay]
// ---------------------------------------------------------------------------
const wave = (hint, groups) => ({ hint, groups });

export const WAVES = [
  wave('Minnows only. Build a cheap tower and start the wave.', [['minnow', 8, 0.75, 0]]),
  wave('A bigger school. One Anemone is not enough.', [['minnow', 12, 0.55, 0]]),
  wave('Crab Husks arrive: armored enemies shrug off weak physical hits.', [['minnow', 10, 0.5, 0], ['crab', 2, 1.4, 5]]),
  wave('More crabs and minnows. Armor-piercing or lightning pays off.', [['minnow', 12, 0.45, 0], ['crab', 4, 1.2, 2]]),
  wave('Drifter Jellies: ethereal enemies. Only Eels, Lanterns and upgraded Urchins can hit them.', [['minnow', 10, 0.5, 0], ['drifter', 5, 1.0, 3]]),
  wave('Crabs screen for drifters. Keep answers to both in range.', [['crab', 5, 1.0, 0], ['drifter', 6, 0.9, 2], ['minnow', 10, 0.45, 6]]),
  wave('Ink Stalkers: hidden while in darkness. Light them up with a Lantern Jelly.', [['minnow', 12, 0.45, 0], ['stalker', 3, 1.3, 4]]),
  wave('Stalkers, drifters and crabs at once. Do you have light, anti-ethereal and armor piercing?', [['stalker', 4, 1.2, 0], ['drifter', 6, 0.8, 2], ['crab', 4, 1.0, 5]]),
  wave('Brine Golems: heavy, armored walls. Knockback will not move them.', [['minnow', 14, 0.4, 0], ['golem', 1, 0, 4], ['crab', 3, 1.1, 8]]),
  wave('BOSS: The Gulper. Armored, heavy, and spits minnows every 5s.', [['boss_gulper', 1, 0, 0], ['minnow', 10, 0.6, 2], ['crab', 3, 1.2, 8]]),
  wave('Dart Siphons: too fast and immune to all control. Raw damage must stop them.', [['dart', 6, 0.9, 0], ['minnow', 14, 0.45, 2]]),
  wave('Mender Wrasses heal nearby allies. Kill them before the Golems.', [['mender', 4, 1.5, 0], ['golem', 2, 4.0, 2], ['minnow', 12, 0.45, 6]]),
  wave('Spore Puffers split into Sporelings when killed. Finish them early.', [['splitter', 6, 1.1, 0], ['drifter', 8, 0.8, 3], ['crab', 5, 1.0, 7]]),
  wave('Hidden Stalkers screened by Menders and Spore Puffers. Reveal, then burst.', [['stalker', 8, 1.0, 0], ['mender', 4, 1.3, 3], ['splitter', 5, 1.1, 6]]),
  wave('THE WALL: Darts, Crabs and Stalkers together. No single tower answers this.', [['dart', 11, 0.65, 0], ['crab', 7, 1.0, 2], ['stalker', 6, 1.15, 6]]),
  wave('Shield Squids: regenerating shields. Burst them or they heal back.', [['squid', 7, 1.2, 0], ['golem', 3, 3.5, 2], ['minnow', 18, 0.35, 5]]),
  wave('Squids and Menders sustain each other. Focus fire or use marks.', [['squid', 7, 1.05, 0], ['mender', 5, 1.2, 2], ['drifter', 10, 0.7, 5]]),
  wave('Splitters, Stalkers and Darts. Control the ground, light the dark, shoot the fast ones.', [['splitter', 9, 0.95, 0], ['stalker', 8, 0.95, 2], ['dart', 8, 0.75, 6]]),
  wave('A full combined-arms wave. Check your leak log and shore up weak spots.', [['golem', 5, 2.8, 0], ['mender', 5, 1.15, 2], ['squid', 6, 1.05, 4], ['minnow', 16, 0.4, 8]]),
  wave('BOSS: Tide Warden. Armored, heavy, and pulses a fresh shield every 7s.', [['boss_warden', 1, 0, 0], ['crab', 8, 0.85, 3], ['squid', 6, 1.15, 8], ['drifter', 10, 0.7, 12]]),
  wave('Darts and Splitters with a Crab screen. Watch your kill zone.', [['dart', 14, 0.55, 0], ['splitter', 8, 0.95, 3], ['crab', 8, 0.85, 8]]),
  wave('Stalkers, Golems and Menders. Reveal the lurkers before they slip through.', [['stalker', 12, 0.75, 0], ['golem', 4, 2.8, 2], ['mender', 5, 1.15, 5], ['squid', 5, 1.15, 9]]),
  wave('A drifting swarm shielded by Squids. AoE, light and chain lightning shine here.', [['drifter', 18, 0.5, 0], ['squid', 10, 0.95, 3], ['mender', 4, 1.3, 5], ['minnow', 24, 0.3, 7]]),
  wave('Everything heavy: Golems, Splitters, Menders and Darts.', [['golem', 6, 2.4, 0], ['splitter', 10, 0.85, 2], ['mender', 6, 1.05, 5], ['dart', 10, 0.65, 9]]),
  wave('BOSS: Ink Sovereign. Hidden until lit, summons Stalkers. Light is mandatory.', [['boss_sovereign', 1, 0, 0], ['stalker', 10, 0.8, 2], ['mender', 5, 1.2, 8]]),
  wave('Shielded Squids, Darts, Golems and a minnow flood.', [['squid', 12, 0.75, 0], ['dart', 12, 0.55, 3], ['golem', 5, 2.4, 6], ['minnow', 24, 0.3, 9]]),
  wave('Splitters, Menders, Stalkers and Drifters. Every counter you own will be tested.', [['splitter', 12, 0.75, 0], ['mender', 7, 0.95, 2], ['stalker', 10, 0.75, 5], ['drifter', 12, 0.6, 9]]),
  wave('Golems, Squids, Darts and Stalkers. A punishing combined-arms wave.', [['golem', 8, 2.1, 0], ['squid', 10, 0.85, 2], ['dart', 14, 0.5, 5], ['stalker', 10, 0.75, 9]]),
  wave('The last gauntlet before the Drowned Moon: Golems, Menders, Splitters, Drifters and Darts.', [['golem', 7, 1.9, 0], ['mender', 7, 0.95, 2], ['splitter', 12, 0.75, 4], ['drifter', 14, 0.5, 7], ['dart', 12, 0.55, 10]]),
  wave('FINAL BOSS: The Drowned Moon. Enrages at 50% HP and spawns Spore Puffers.', [['boss_moon', 1, 0, 0], ['golem', 3, 2.8, 4], ['squid', 8, 0.95, 8], ['mender', 5, 1.15, 12], ['stalker', 8, 0.85, 16], ['dart', 10, 0.55, 20]]),
];

export function waveHpMul(w) { return 1 + 0.032 * (w - 1) + 0.05 * Math.max(0, w - 17); }
export function waveReward(w) { return 20 + 2 * w; }

export function wavePreview(w) {
  const wd = WAVES[w - 1];
  if (!wd) return [];
  const totals = new Map();
  for (const g of wd.groups) {
    const [type, count] = g;
    totals.set(type, (totals.get(type) || 0) + count);
  }
  return [...totals.entries()].map(([type, count]) => {
    const d = ENEMY_DEFS[type];
    return { type, count, name: d.name, short: d.short, color: d.color, boss: !!d.boss, traits: d.traits || [], hint: d.hint };
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function d2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
export class Sim {
  constructor(seed = 1, opts = {}) {
    this.seed = seed;
    this.rand = mulberry32(seed);
    this.eventsOn = opts.events !== false;
    this.events = [];
    this.time = 0;
    this.waveTime = 0;
    this.wave = 1;
    this.state = 'build'; // build | wave | won | lost
    this.gold = START_GOLD;
    this.lives = START_LIVES;
    this.towers = [];
    this.enemies = [];
    this.zones = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.spawnIdx = 0;
    this.nextEnemyId = 1;
    this.nextTowerId = 1;
    this.waveLeaks = [];
    this.lastWaveReport = null;
    this.stats = {
      kills: 0, leaks: 0, leakedLives: 0, goldEarned: 0, leakLog: [],
      byTower: {}, wavesCleared: 0,
    };
    for (const id of TOWER_ORDER) this.stats.byTower[id] = { dmg: 0, kills: 0, built: 0 };
  }

  _ev(ev) {
    if (!this.eventsOn) return;
    ev.t = this.time;
    if (this.events.length < 6000) this.events.push(ev);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // --- building -----------------------------------------------------------
  _findSpot(ref) {
    if (ref && typeof ref === 'object' && 'id' in ref && ref.x === undefined) ref = ref.id;
    if (typeof ref === 'number' || typeof ref === 'string') {
      const id = Number(ref);
      return SPOTS.find((s) => s.id === id) || null;
    }
    if (ref && typeof ref === 'object' && typeof ref.x === 'number') {
      let best = null, bd = 36 * 36;
      for (const s of SPOTS) {
        const d = d2(s.x, s.y, ref.x, ref.y);
        if (d <= bd) { bd = d; best = s; }
      }
      return best;
    }
    return null;
  }

  towerAt(ref) {
    const s = this._findSpot(ref);
    if (!s) return null;
    return this.towers.find((t) => t.spotId === s.id) || null;
  }

  build(towerId, ref) {
    if (this.state === 'won' || this.state === 'lost') return null;
    const def = TOWER_DEFS[towerId];
    if (!def) return null;
    const spot = this._findSpot(ref);
    if (!spot) return null;
    if (this.towers.some((t) => t.spotId === spot.id)) return null;
    if (this.gold < def.cost) return null;
    this.gold -= def.cost;
    const t = {
      id: this.nextTowerId++, spotId: spot.id, spot, defId: towerId, def, level: 1,
      cd: 0, invested: def.cost, dmgTotal: 0, dmgWave: 0, kills: 0,
      x: spot.x, y: spot.y, novaCount: 0, rootCd: 2.0, vortexCd: 2.0,
      buffRate: 0, buffDmg: 0, buffedBy: null, targetId: 0, aimAng: -Math.PI / 2, flash: 0,
    };
    this.towers.push(t);
    const st = this.stats.byTower[towerId];
    if (st) st.built++;
    this._ev({ type: 'build', tower: towerId, x: t.x, y: t.y, spotId: spot.id });
    return t;
  }

  upgrade(ref) {
    if (this.state === 'won' || this.state === 'lost') return null;
    const t = this.towerAt(ref);
    if (!t || t.level >= 3) return null;
    const cost = t.def.levels[t.level].cost;
    if (this.gold < cost) return null;
    this.gold -= cost;
    const oldLevel = t.level;
    t.level++;
    t.invested += cost;
    if (t.defId === 'kelp' && oldLevel < 3 && t.level >= 3) t.rootCd = Math.min(t.rootCd, 1.5);
    this._ev({ type: 'upgrade', tower: t.defId, x: t.x, y: t.y, spotId: t.spotId, level: t.level });
    return t;
  }

  sell(ref) {
    if (this.state === 'won' || this.state === 'lost') return 0;
    const t = this.towerAt(ref);
    if (!t) return 0;
    const refund = Math.floor(t.invested * SELL_RATE);
    this.gold += refund;
    this.towers = this.towers.filter((x) => x !== t);
    this._ev({ type: 'sell', tower: t.defId, x: t.x, y: t.y, spotId: t.spotId, refund });
    return refund;
  }

  // Used by pause-undo: restores a tower object saved at sell time.
  restoreTower(tower) {
    if (this.towers.some((t) => t.spotId === tower.spotId)) return false;
    this.towers.push(tower);
    this.towers.sort((a, b) => a.id - b.id);
    return true;
  }

  applyOrder(o) {
    if (!o || typeof o !== 'object') return false;
    const ref = { x: o.x, y: o.y };
    if (o.action === 'build') return !!this.build(o.tower, ref);
    if (o.action === 'upgrade') return !!this.upgrade(ref);
    if (o.action === 'sell') return this.sell(ref) > 0;
    return false;
  }

  // --- waves --------------------------------------------------------------
  waveHpMul() { return waveHpMul(this.wave); }

  startWave() {
    if (this.state !== 'build') return false;
    const wdef = WAVES[this.wave - 1];
    if (!wdef) return false;
    this.waveLeaks = [];
    this.waveTime = 0;
    this.state = 'wave';
    const q = [];
    let order = 0;
    const mul = this.waveHpMul();
    for (const g of wdef.groups) {
      const [type, count, gap, delay] = g;
      for (let i = 0; i < count; i++) q.push({ t: (delay || 0) + i * (gap || 0), type, hpMul: mul, order: order++ });
    }
    q.sort((a, b) => (a.t - b.t) || (a.order - b.order));
    this.spawnQueue = q;
    this.spawnIdx = 0;
    this._ev({ type: 'waveStart', wave: this.wave });
    return true;
  }

  _endWave() {
    const w = this.wave;
    const reward = waveReward(w);
    this.gold += reward;
    this.stats.goldEarned += reward;
    let kelpIncome = 0;
    for (const t of this.towers) {
      if (t.defId === 'kelp') kelpIncome += t.def.levels[t.level - 1].income;
    }
    this.gold += kelpIncome;
    this.stats.goldEarned += kelpIncome;
    this.stats.wavesCleared = w;
    const leaks = this.waveLeaks.slice();
    this.lastWaveReport = { wave: w, reward, kelpIncome, leaks };
    this._ev({ type: 'waveEnd', wave: w, reward, kelpIncome, leakCount: leaks.length });
    this.waveLeaks = [];
    for (const t of this.towers) t.dmgWave = 0;
    if (w >= TOTAL_WAVES) {
      this.state = 'won';
      this._ev({ type: 'won' });
    } else {
      this.wave = w + 1;
      this.state = 'build';
    }
  }

  // --- spawning -----------------------------------------------------------
  _spawnEnemy(type, dist = 0, opts = {}) {
    const def = ENEMY_DEFS[type];
    const mul = opts.hpMul != null ? opts.hpMul : this.waveHpMul();
    const hp = Math.max(1, Math.round(def.hp * mul));
    const p = posAt(dist);
    const shieldMul = Math.min(1.3, mul);
    const shield = def.shield ? Math.round(def.shield * shieldMul) : 0;
    const e = {
      id: this.nextEnemyId++, type, def, hp, maxHp: hp, shield, maxShield: shield,
      dist, x: p.x, y: p.y, ang: p.ang, alive: true, leaked: false,
      slowMain: null, slowTmp: null, zoneSlow: 0, rootUntil: 0,
      illumUntil: 0, illumBonus: 0, exposedUntil: 0, markedUntil: 0, revealedUntil: 0,
      lastDamagedAt: -999, rootImmuneUntil: 0,
      enraged: false, nextHeal: def.healer ? this.time + 0.5 : 0,
      nextSpawn: def.spawner ? this.time + def.spawner.every : 0,
      nextShieldPulse: def.shieldPulse ? this.time + def.shieldPulse.every : 0,
      spawnT: this.time, speedNow: def.speed, wasHit: false,
    };
    this.enemies.push(e);
    this._ev({ type: 'spawn', id: e.id, etype: type, x: e.x, y: e.y, boss: !!def.boss, ethereal: !!def.ethereal });
    return e;
  }

  // --- damage / status ----------------------------------------------------
  _targetable(e, now) {
    return e.alive && (!e.def.hidden || e.revealedUntil > now);
  }

  _isControlled(e, now) {
    if (e.rootUntil > now) return true;
    if (e.slowMain && e.slowMain.until > now) return true;
    if (e.slowTmp && e.slowTmp.until > now) return true;
    if (e.zoneSlow > 0) return true;
    return false;
  }

  _applySlow(e, factor, dur, now) {
    if (e.def.ctrlImmune) return;
    const cur = e.slowMain;
    if (!cur || cur.until <= now || factor >= cur.factor) e.slowMain = { factor, until: now + dur };
  }

  _applyRoot(e, dur, now) {
    if (e.def.ctrlImmune) return;
    if (e.def.heavy) dur *= 0.5;
    if (e.rootUntil < now + dur) e.rootUntil = now + dur;
  }

  _reveal(e, until) {
    if (e.revealedUntil < until) e.revealedUntil = until;
  }

  _damage(e, amount, kind, tower) {
    if (!e.alive) return 0;
    const now = this.time;
    let amp = 1;
    if (e.illumUntil > now) amp += e.illumBonus || 0;
    if (e.exposedUntil > now) amp += 0.25;
    if (e.markedUntil > now) amp += 0.25;
    if (tower && tower.buffDmg) amp *= 1 + tower.buffDmg;
    amount *= amp;
    const armor = e.def.armor || 0;
    if (kind === 'physical') amount = Math.max(amount * 0.2, amount - armor);
    else if (kind === 'explosive') amount = Math.max(amount * 0.35, amount - armor * 0.5);
    if (amount <= 0) return 0;
    let dealt = 0;
    if (e.shield > 0) {
      const s = Math.min(e.shield, amount);
      e.shield -= s;
      amount -= s;
      dealt += s;
      if (e.shield <= 0) {
        e.shield = 0;
        this._ev({ type: 'shieldBreak', x: e.x, y: e.y, id: e.id });
      }
    }
    if (amount > 0) {
      e.hp -= amount;
      dealt += amount;
    }
    e.lastDamagedAt = now;
    e.wasHit = true;
    if (tower) {
      tower.dmgTotal += dealt;
      tower.dmgWave += dealt;
      const bt = this.stats.byTower[tower.defId];
      if (bt) bt.dmg += dealt;
    }
    if (e.hp <= 0) this._kill(e, tower);
    return dealt;
  }

  _kill(e, tower) {
    if (!e.alive) return;
    e.alive = false;
    const now = this.time;
    const def = e.def;
    this.stats.kills++;
    let bonus = 0;
    for (const z of this.zones) {
      if (z.kind === 'kelp' && z.bonusGold && z.until > now && d2(e.x, e.y, z.x, z.y) <= z.r * z.r) bonus += z.bonusGold;
    }
    const gold = (def.bounty || 0) + bonus;
    this.gold += gold;
    this.stats.goldEarned += gold;
    if (tower) {
      tower.kills++;
      const bt = this.stats.byTower[tower.defId];
      if (bt) bt.kills++;
    }
    this._ev({ type: 'death', x: e.x, y: e.y, id: e.id, etype: e.type, gold, r: def.r, boss: !!def.boss, ethereal: !!def.ethereal });
    if (def.splits) {
      for (let i = 0; i < def.splits; i++) {
        this._spawnEnemy('sporeling', Math.max(0, e.dist - 6 - i * 12));
      }
    }
  }

  _leak(e) {
    if (!e.alive) return;
    e.alive = false;
    e.leaked = true;
    const def = e.def;
    this.lives -= def.leak;
    this.stats.leaks++;
    this.stats.leakedLives += def.leak;
    const entry = {
      wave: this.wave, type: e.type, name: def.name, leak: def.leak, lives: Math.max(0, this.lives),
      hidden: !!def.hidden, wasRevealed: e.revealedUntil > this.time, ethereal: !!def.ethereal,
      armored: (def.armor || 0) > 0, armor: def.armor || 0, heavy: !!def.heavy, ctrlImmune: !!def.ctrlImmune,
      healer: !!def.healer, boss: !!def.boss, shieldLeft: e.shield > 0, shield: Math.round(e.shield),
      damaged: e.wasHit, time: this.time, hpLeft: Math.max(0, Math.round(e.hp)), hpFrac: Math.max(0, e.hp / e.maxHp), maxHp: Math.round(e.maxHp),
    };
    this.stats.leakLog.push(entry);
    this.waveLeaks.push(entry);
    this._ev({ type: 'leak', ...entry, x: e.x, y: e.y, id: e.id });
    if (this.lives <= 0) {
      this.lives = 0;
      this.state = 'lost';
      this._ev({ type: 'lost', wave: this.wave });
    }
  }

  // --- buffs / auras ------------------------------------------------------
  _computeTowerBuffs() {
    for (const t of this.towers) {
      t.buffRate = 0;
      t.buffDmg = 0;
      t.buffedBy = null;
      if (t.defId === 'lantern') continue;
      let rate = 0, dmg = 0, src = null;
      for (const l of this.towers) {
        if (l === t || l.defId !== 'lantern' || l.level < 2) continue;
        const LL = l.def.levels[l.level - 1];
        if (d2(t.x, t.y, l.x, l.y) <= LL.range * LL.range) {
          if (LL.rate > rate) { rate = LL.rate; src = l; }
          if ((LL.dmgBuff || 0) > dmg) dmg = LL.dmgBuff;
        }
      }
      t.buffRate = rate;
      t.buffDmg = dmg;
      t.buffedBy = src;
    }
  }

  _updateAuras(now) {
    for (const t of this.towers) {
      if (t.defId !== 'lantern') continue;
      const L = t.def.levels[t.level - 1];
      const r2 = L.range * L.range;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (d2(e.x, e.y, t.x, t.y) <= r2) {
          this._reveal(e, now + 0.7);
          if (e.illumUntil < now + 0.1) {
            e.illumUntil = now + 0.1;
            e.illumBonus = L.aura;
          } else if (e.illumBonus < L.aura) {
            e.illumBonus = L.aura;
            e.illumUntil = now + 0.1;
          }
          if (L.slow && !e.def.ctrlImmune && e.zoneSlow < L.slow) e.zoneSlow = L.slow;
        }
      }
    }
  }

  // --- zones (continuous part) -------------------------------------------
  _updateZonesContinuous(dt, now) {
    for (const z of this.zones) {
      if (z.kind === 'kelp') {
        const r2 = z.r * z.r;
        for (const e of this.enemies) {
          if (!e.alive || e.def.ethereal) continue;
          if (d2(e.x, e.y, z.x, z.y) > r2) continue;
          if (z.reveal) this._reveal(e, now + 0.25);
          if (!this._targetable(e, now)) continue;
          if (!e.def.ctrlImmune && e.zoneSlow < z.slow) e.zoneSlow = z.slow;
        }
        if (z.dotDps > 0 && now >= z.nextTick) {
          z.nextTick += 0.5;
          for (const e of [...this.enemies]) {
            if (!e.alive || e.def.ethereal) continue;
            if (d2(e.x, e.y, z.x, z.y) > r2) continue;
            if (!this._targetable(e, now)) continue;
            this._damage(e, z.dotDps * 0.5, 'physical', z.owner);
          }
        }
      } else if (z.kind === 'brine') {
        const r2 = z.r * z.r;
        if (z.reveal) {
          for (const e of this.enemies) {
            if (!e.alive || e.def.ethereal) continue;
            if (d2(e.x, e.y, z.x, z.y) <= r2) this._reveal(e, now + 0.3);
          }
        }
        if (now >= z.nextTick) {
          z.nextTick += 0.5;
          for (const e of [...this.enemies]) {
            if (!e.alive || e.def.ethereal) continue;
            if (d2(e.x, e.y, z.x, z.y) > r2) continue;
            if (!this._targetable(e, now)) continue;
            this._damage(e, z.dps * 0.5, 'true', z.owner);
          }
        }
      } else if (z.kind === 'vortex') {
        const r2 = z.r * z.r;
        for (const e of [...this.enemies]) {
          if (!e.alive || e.def.ethereal) continue;
          if (d2(e.x, e.y, z.x, z.y) > r2) continue;
          if (!this._targetable(e, now)) continue;
          if (!e.def.heavy && !e.def.ctrlImmune) {
            e.dist = Math.max(0, e.dist - z.drag * dt);
            const p = posAt(e.dist);
            e.x = p.x; e.y = p.y; e.ang = p.ang;
          }
        }
        if (now >= z.nextTick) {
          z.nextTick += 0.5;
          for (const e of [...this.enemies]) {
            if (!e.alive || e.def.ethereal) continue;
            if (d2(e.x, e.y, z.x, z.y) > r2) continue;
            if (!this._targetable(e, now)) continue;
            this._damage(e, z.dps * 0.5, 'physical', z.owner);
          }
        }
      }
    }
  }

  // --- targeting helpers --------------------------------------------------
  _groundTargets(t, L, now, includeEthereal = false) {
    const r2 = L.range * L.range;
    const out = [];
    for (const e of this.enemies) {
      if (!this._targetable(e, now)) continue;
      if (e.def.ethereal && !includeEthereal) continue;
      if (d2(e.x, e.y, t.x, t.y) <= r2) out.push(e);
    }
    return out;
  }

  _firstTarget(list) {
    let best = null;
    for (const e of list) {
      if (!best || e.dist > best.dist || (e.dist === best.dist && e.id < best.id)) best = e;
    }
    return best;
  }

  // --- tower attacks ------------------------------------------------------
  _updateTower(t, dt, now) {
    const L = t.def.levels[t.level - 1];
    t.flash = Math.max(0, t.flash - dt);
    t.cd -= dt;
    switch (t.defId) {
      case 'anemone': {
        if (t.cd > 0) return;
        const cands = this._groundTargets(t, L, now, false);
        if (!cands.length) { t.cd = 0; return; }
        cands.sort((a, b) => (b.dist - a.dist) || (a.id - b.id));
        const hits = L.hits;
        const struck = [];
        const pts = [];
        for (let h = 0; h < hits; h++) {
          let e = null;
          for (const c of cands) {
            if (!c.alive || !this._targetable(c, now)) continue;
            if (struck.includes(c) && (cands.length > 1 && h > 0 && struck.length < Math.min(hits, cands.length))) continue;
            if (struck.includes(c) && h > 0 && struck.length >= hits) continue;
            e = c; break;
          }
          if (!e) {
            if (struck.length) e = struck[struck.length - 1];
            else break;
          }
          if (!e.alive) break;
          let dmg = L.dmg;
          if (L.vsCtrl && this._isControlled(e, now)) dmg *= 1 + L.vsCtrl;
          pts.push({ x: e.x, y: e.y });
          this._damage(e, dmg, 'physical', t);
          if (L.slow && e.alive) this._applySlow(e, L.slow, L.slowDur, now);
          struck.push(e);
        }
        if (!pts.length) { t.cd = 0; return; }
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.12;
        t.targetId = struck[0] ? struck[0].id : 0;
        t.aimAng = Math.atan2(pts[0].y - t.y, pts[0].x - t.x);
        this._ev({ type: 'shot', tower: 'anemone', x: t.x, y: t.y, to: pts, level: t.level });
        return;
      }
      case 'urchin': {
        if (L.reveal) {
          for (const e of this.enemies) {
            if (e.alive && e.def.hidden && d2(e.x, e.y, t.x, t.y) <= L.range * L.range) this._reveal(e, now + 0.2);
          }
        }
        if (t.cd > 0) return;
        const cands = this._groundTargets(t, L, now, L.ethereal);
        if (!cands.length) { t.cd = 0; return; }
        let target = null;
        for (const e of cands) {
          if (!target || e.maxHp > target.maxHp || (e.maxHp === target.maxHp && (e.dist > target.dist || (e.dist === target.dist && e.id < target.id)))) target = e;
        }
        if (!target) { t.cd = 0; return; }
        const hitList = [target];
        if (L.pierce > 0) {
          const dx = target.x - t.x, dy = target.y - t.y;
          const dl = Math.hypot(dx, dy) || 1;
          const ux = dx / dl, uy = dy / dl;
          const extra = [];
          for (const e of this.enemies) {
            if (e === target || !this._targetable(e, now)) continue;
            if (e.def.ethereal && !L.ethereal) continue;
            const ex = e.x - t.x, ey = e.y - t.y;
            const along = ex * ux + ey * uy;
            if (along <= dl + 4 || along > dl + 260) continue;
            const perp = Math.abs(ex * -uy + ey * ux);
            if (perp <= 26) extra.push({ e, along });
          }
          extra.sort((a, b) => (a.along - b.along) || (a.e.id - b.e.id));
          for (let i = 0; i < extra.length && i < L.pierce; i++) hitList.push(extra[i].e);
        }
        const pts = [{ x: t.x, y: t.y }];
        let mul = 1;
        for (let i = 0; i < hitList.length; i++) {
          const e = hitList[i];
          if (!e.alive || !this._targetable(e, now)) { mul *= L.pierceMul || 1; continue; }
          if (L.mark) e.markedUntil = Math.max(e.markedUntil, now + 4.0);
          let dmgU = L.dmg * mul;
          if (L.vsHeavy && e.def.heavy) dmgU *= 1 + L.vsHeavy;
          this._damage(e, dmgU, 'pierce', t);
          pts.push({ x: e.x, y: e.y });
          mul *= L.pierceMul || 1;
        }
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.16;
        t.targetId = target.id;
        t.aimAng = Math.atan2(target.y - t.y, target.x - t.x);
        this._ev({ type: 'spine', x: t.x, y: t.y, pts, level: t.level });
        return;
      }
      case 'mortar': {
        if (t.cd > 0) return;
        const cands = this._groundTargets(t, L, now, false);
        if (!cands.length) { t.cd = 0; return; }
        const R = L.radius;
        let best = null, bestScore = -1;
        for (const e of cands) {
          let score = 0;
          for (const o of this.enemies) {
            if (!o.alive || o.def.ethereal || !this._targetable(o, now)) continue;
            if (d2(o.x, o.y, e.x, e.y) <= R * R) score += 1 + o.maxHp / 200;
          }
          if (score > bestScore || (score === bestScore && e.dist > best.dist) || (score === bestScore && e.dist === best.dist && e.id < best.id)) {
            best = e; bestScore = score;
          }
        }
        if (!best) { t.cd = 0; return; }
        const p = { kind: 'shell', x0: t.x, y0: t.y, tx: best.x, ty: best.y, t: 0, dur: 0.55, L, owner: t };
        this.projectiles.push(p);
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.18;
        t.targetId = best.id;
        t.aimAng = Math.atan2(best.y - t.y, best.x - t.x);
        this._ev({ type: 'mortarFire', x: t.x, y: t.y, tx: best.x, ty: best.y, dur: p.dur });
        return;
      }
      case 'eel': {
        if (t.cd > 0) return;
        const cands = this._groundTargets(t, L, now, true);
        if (!cands.length) { t.cd = 0; return; }
        let target = null, bestScore = -1;
        const jr2 = L.jump * L.jump;
        for (const e of cands) {
          let score = 0;
          for (const o of this.enemies) {
            if (o === e || !this._targetable(o, now)) continue;
            if (d2(o.x, o.y, e.x, e.y) <= jr2) score += 1;
          }
          if (score > bestScore || (score === bestScore && (e.dist > target.dist || (e.dist === target.dist && e.id < target.id)))) {
            target = e; bestScore = score;
          }
        }
        if (!target) { t.cd = 0; return; }
        const chain = [target];
        const seen = new Set([target.id]);
        let cur = target;
        for (let k = 0; k < L.chains; k++) {
          let best = null, bd = jr2;
          for (const e of this.enemies) {
            if (!this._targetable(e, now) || seen.has(e.id)) continue;
            const dd = d2(e.x, e.y, cur.x, cur.y);
            if (dd <= bd && (!best || dd < bd || (dd === bd && e.id < best.id))) { best = e; bd = dd; }
          }
          if (!best) break;
          chain.push(best);
          seen.add(best.id);
          cur = best;
        }
        const pts = [{ x: t.x, y: t.y }];
        let mul = 1;
        for (const e of chain) {
          if (!e.alive || !this._targetable(e, now)) { mul *= L.falloff; continue; }
          pts.push({ x: e.x, y: e.y });
          this._damage(e, L.dmg * mul, 'lightning', t);
          mul *= L.falloff;
        }
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.14;
        t.targetId = target.id;
        t.aimAng = Math.atan2(target.y - t.y, target.x - t.x);
        this._ev({ type: 'lightning', x: t.x, y: t.y, pts, level: t.level });
        t.novaCount++;
        if (L.novaEvery && t.novaCount % L.novaEvery === 0) {
          const r2 = L.range * L.range;
          const ring = [];
          for (const e of [...this.enemies]) {
            if (!e.alive || !this._targetable(e, now)) continue;
            if (d2(e.x, e.y, t.x, t.y) > r2) continue;
            ring.push({ x: e.x, y: e.y });
            if (L.novaStun) this._applyRoot(e, L.novaStun, now);
            this._damage(e, L.novaDmg, 'lightning', t);
          }
          this._ev({ type: 'nova', x: t.x, y: t.y, r: L.range, hits: ring });
          t.flash = 0.3;
        }
        return;
      }
      case 'lantern': {
        if (t.cd > 0) return;
        const r2 = L.range * L.range;
        const hits = [];
        for (const e of [...this.enemies]) {
          if (!e.alive || !this._targetable(e, now)) continue;
          if (d2(e.x, e.y, t.x, t.y) > r2) continue;
          hits.push({ x: e.x, y: e.y });
          this._damage(e, L.pulse, 'true', t);
        }
        if (hits.length) {
          t.cd = L.cd / (1 + t.buffRate);
          t.flash = 0.25;
          this._ev({ type: 'pulse', tower: 'lantern', x: t.x, y: t.y, r: L.range, level: t.level, hits });
        } else {
          t.cd = 0;
        }
        return;
      }
      case 'kelp': {
        if (L.rootEvery) {
          t.rootCd -= dt;
          if (t.rootCd <= 0) {
            let any = false;
            for (const z of this.zones) {
              if (z.kind !== 'kelp' || z.owner !== t || z.until <= now) continue;
              const r2 = z.r * z.r;
              for (const e of this.enemies) {
                if (!e.alive || e.def.ethereal || e.def.heavy || e.def.ctrlImmune) continue;
                if (!this._targetable(e, now)) continue;
                if (d2(e.x, e.y, z.x, z.y) <= r2) {
                  e.rootUntil = Math.max(e.rootUntil, now + L.rootDur);
                  any = true;
                }
              }
              if (any) break;
            }
            if (any) {
              t.rootCd = L.rootEvery;
              this._ev({ type: 'rootBurst', x: t.x, y: t.y, spotId: t.spotId });
              t.flash = 0.2;
            } else {
              t.rootCd = 0.2;
            }
          }
        }
        if (t.cd > 0) return;
        const target = this._firstTarget(this._groundTargets(t, L, now, false));
        if (!target) { t.cd = 0; return; }
        this.zones.push({
          kind: 'kelp', x: target.x, y: target.y, r: L.zoneR, until: now + L.zoneDur, slow: L.zoneSlow,
          dotDps: L.zoneDps || 0, bonusGold: L.bonusGold || 0, reveal: !!L.reveal, owner: t,
          nextTick: now + 0.5, born: now, level: t.level,
        });
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.16;
        t.targetId = target.id;
        t.aimAng = Math.atan2(target.y - t.y, target.x - t.x);
        this._ev({ type: 'zonePlace', x: target.x, y: target.y, r: L.zoneR, level: t.level });
        return;
      }
      case 'puffer': {
        if (L.vortexEvery) {
          t.vortexCd -= dt;
          if (t.vortexCd <= 0) {
            const vr2 = L.vortexRange * L.vortexRange;
            const cands = this._groundTargets(t, { range: L.vortexRange }, now, false);
            if (cands.length) {
              const cr2 = 65 * 65;
              let best = null, bestScore = -1;
              for (const e of cands) {
                let score = 0;
                for (const o of this.enemies) {
                  if (!o.alive || o.def.ethereal || !this._targetable(o, now)) continue;
                  if (d2(o.x, o.y, e.x, e.y) <= cr2) score += 1;
                }
                if (score > bestScore || (score === bestScore && e.dist > best.dist) || (score === bestScore && e.dist === best.dist && e.id < best.id)) { best = e; bestScore = score; }
              }
              if (best) {
                this.zones.push({
                  kind: 'vortex', x: best.x, y: best.y, dist: best.dist, r: L.vortexR, until: now + L.vortexDur,
                  drag: L.vortexDrag, dps: L.vortexDps, owner: t, nextTick: now + 0.5, born: now, level: 3,
                });
                t.vortexCd = L.vortexEvery;
                this._ev({ type: 'vortex', x: best.x, y: best.y, r: L.vortexR, dur: L.vortexDur });
              } else t.vortexCd = 0.3;
            } else t.vortexCd = 0.2;
          }
        }
        if (t.cd > 0) return;
        const r2 = L.range * L.range;
        const cands = [];
        for (const e of this.enemies) {
          if (!this._targetable(e, now) || e.def.ethereal) continue;
          if (d2(e.x, e.y, t.x, t.y) <= r2) cands.push(e);
        }
        if (!cands.length) { t.cd = 0; return; }
        const hits = [];
        for (const e of cands) {
          if (!e.alive) continue;
          hits.push({ x: e.x, y: e.y, id: e.id });
          this._damage(e, L.dmg, 'physical', t);
          if (e.alive && L.expose) e.exposedUntil = Math.max(e.exposedUntil, now + L.exposeDur);
          if (e.alive && L.kb && !e.def.heavy && !e.def.ctrlImmune) {
            e.dist = Math.max(0, e.dist - L.kb);
            const p = posAt(e.dist);
            e.x = p.x; e.y = p.y; e.ang = p.ang;
            this._ev({ type: 'knock', x: e.x, y: e.y, id: e.id });
          }
        }
        t.cd = L.cd / (1 + t.buffRate);
        t.flash = 0.3;
        this._ev({ type: 'pufferPulse', x: t.x, y: t.y, r: L.range, level: t.level, hits });
        return;
      }
    }
  }

  // --- projectiles --------------------------------------------------------
  _updateProjectiles(dt, now) {
    const keep = [];
    for (const p of this.projectiles) {
      p.t += dt;
      if (p.t >= p.dur) {
        if (p.kind === 'shell') this._explodeShell(p, now);
      } else keep.push(p);
    }
    this.projectiles = keep;
  }

  _explodeShell(p, now) {
    const L = p.L;
    const ox = p.owner;
    const applyBlast = (x, y, r, dmg, reveal) => {
      const r2 = r * r;
      if (reveal) {
        for (const e of this.enemies) {
          if (e.alive && e.def.hidden && !e.def.ethereal && d2(e.x, e.y, x, y) <= (r * 1.35) * (r * 1.35)) this._reveal(e, now + 1.6);
        }
      }
      for (const e of [...this.enemies]) {
        if (!e.alive || e.def.ethereal) continue;
        if (!this._targetable(e, now)) continue;
        if (d2(e.x, e.y, x, y) <= r2) this._damage(e, dmg, 'explosive', ox);
      }
    };
    applyBlast(p.tx, p.ty, L.radius, L.dmg, !!L.reveal);
    if (L.bomblets) {
      const offs = [[-46, -30], [46, -26], [0, 52]];
      const pts = [];
      for (let i = 0; i < L.bomblets; i++) {
        const bx = p.tx + offs[i % 3][0];
        const by = p.ty + offs[i % 3][1];
        applyBlast(bx, by, L.bombRadius, L.bombDmg, false);
        pts.push({ x: bx, y: by, r: L.bombRadius });
      }
      this._ev({ type: 'explosion', x: p.tx, y: p.ty, r: L.radius, bombs: pts, level: L.bomblets ? 3 : 1 });
    } else {
      this._ev({ type: 'explosion', x: p.tx, y: p.ty, r: L.radius, bombs: [], level: 1 });
    }
    if (L.pool) {
      this.zones.push({
        kind: 'brine', x: p.tx, y: p.ty, r: L.pool.r, until: now + L.pool.dur, dps: L.pool.dps,
        reveal: true, owner: ox, nextTick: now + 0.4, born: now, level: 3,
      });
    }
  }

  // --- enemies ------------------------------------------------------------
  _updateEnemy(e, dt, now) {
    if (!e.alive) return;
    const def = e.def;
    if (def.healer && now >= e.nextHeal) {
      e.nextHeal += 0.5;
      const r2 = def.healR * def.healR;
      let healed = false;
      for (const o of this.enemies) {
        if (o === e || !o.alive || o.hp >= o.maxHp) continue;
        if (d2(o.x, o.y, e.x, e.y) <= r2) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * def.healing * 0.5);
          healed = true;
        }
      }
      if (healed) this._ev({ type: 'heal', x: e.x, y: e.y, id: e.id });
    }
    if (def.spawner && now >= e.nextSpawn) {
      e.nextSpawn += def.spawner.every;
      for (let i = 0; i < def.spawner.count; i++) {
        this._spawnEnemy(def.spawner.type, Math.max(1, e.dist - 18 - i * 14), { hpMul: this.waveHpMul() });
      }
      this._ev({ type: 'bossSpawn', x: e.x, y: e.y, id: e.id, etype: def.spawner.type });
    }
    if (def.shieldPulse && now >= e.nextShieldPulse) {
      e.nextShieldPulse += def.shieldPulse.every;
      e.shield = Math.min(def.shieldPulse.cap, e.shield + def.shieldPulse.amount);
      this._ev({ type: 'shieldPulse', x: e.x, y: e.y, id: e.id, shield: e.shield });
    }
    if (def.shieldRegen && e.maxShield > 0 && e.shield < e.maxShield && now - e.lastDamagedAt >= def.shieldRegen) {
      e.shield = e.maxShield;
      this._ev({ type: 'shieldRegen', x: e.x, y: e.y, id: e.id });
    }
    if (def.enrageAt && !e.enraged && e.hp <= e.maxHp * def.enrageAt) {
      e.enraged = true;
      this._ev({ type: 'enrage', x: e.x, y: e.y, id: e.id });
    }
    let slow = 0;
    if (!def.ctrlImmune) {
      if (e.slowMain && e.slowMain.until > now) slow = Math.max(slow, e.slowMain.factor);
      if (e.slowTmp && e.slowTmp.until > now) slow = Math.max(slow, e.slowTmp.factor);
      if (e.zoneSlow > 0) slow = Math.max(slow, e.zoneSlow);
      if (def.heavy) slow *= 0.5;
    }
    if (slow > 0.85) slow = 0.85;
    let speed = def.speed * (1 - slow) * (e.enraged ? (def.enrageSpeed || 1.35) : 1);
    if (e.rootUntil > now && !def.ctrlImmune) speed = 0;
    e.speedNow = speed;
    e.dist += speed * dt;
    if (e.dist >= PATH_LEN) {
      e.dist = PATH_LEN;
      const p = posAt(PATH_LEN);
      e.x = p.x; e.y = p.y;
      this._leak(e);
      return;
    }
    const p = posAt(e.dist);
    e.x = p.x; e.y = p.y; e.ang = p.ang;
  }

  // --- main step ----------------------------------------------------------
  step(dt) {
    if (this.state !== 'wave') return;
    this.time += dt;
    this.waveTime += dt;
    const now = this.time;
    for (const e of this.enemies) e.zoneSlow = 0;
    while (this.spawnIdx < this.spawnQueue.length && this.spawnQueue[this.spawnIdx].t <= this.waveTime) {
      const s = this.spawnQueue[this.spawnIdx++];
      this._spawnEnemy(s.type, 0, { hpMul: s.hpMul });
      if (this.state === 'lost') break;
    }
    this._computeTowerBuffs();
    this._updateAuras(now);
    this._updateZonesContinuous(dt, now);
    for (const t of [...this.towers]) this._updateTower(t, dt, now);
    this._updateProjectiles(dt, now);
    for (const e of [...this.enemies]) {
      if (e.alive) this._updateEnemy(e, dt, now);
      if (this.state === 'lost') break;
    }
    this.enemies = this.enemies.filter((e) => e.alive);
    this.zones = this.zones.filter((z) => z.until > now);
    this.projectiles = this.projectiles.filter((p) => p.t < p.dur);
    if (this.state === 'wave' && this.spawnIdx >= this.spawnQueue.length && this.enemies.length === 0) {
      this._endWave();
    }
  }
}

// ---------------------------------------------------------------------------
// Headless play: runs a whole game synchronously and returns { wave, lives, won }.
// `orders` is a list of { wave, action: "build"|"upgrade"|"sell", tower, x, y }.
// Orders are applied at the start of the given wave, in order.
// ---------------------------------------------------------------------------
export function play(seed, orders) {
  const sim = new Sim(seed, { events: false });
  const byWave = new Map();
  if (Array.isArray(orders)) {
    for (const o of orders) {
      if (!o || typeof o !== 'object' || typeof o.wave !== 'number') continue;
      if (!byWave.has(o.wave)) byWave.set(o.wave, []);
      byWave.get(o.wave).push(o);
    }
  }
  let guardWaves = 0;
  while (sim.state === 'build' && guardWaves++ < 200) {
    const w = sim.wave;
    const list = byWave.get(w);
    if (list) for (const o of list) sim.applyOrder(o);
    if (!sim.startWave()) break;
    let guard = 0;
    while (sim.state === 'wave' && guard++ < 500000) sim.step(TICK);
    if (sim.state === 'lost') break;
  }
  return { wave: sim.wave, lives: sim.lives, won: sim.state === 'won' };
}

export function towerInfo() {
  return TOWER_ORDER.map((id) => ({ id, name: TOWER_DEFS[id].name, cost: TOWER_DEFS[id].cost, role: TOWER_DEFS[id].role }));
}

export function spotList() {
  return SPOTS.map((s) => ({ id: s.id, x: s.x, y: s.y }));
}
