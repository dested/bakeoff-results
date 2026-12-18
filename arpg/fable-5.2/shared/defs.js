// LASTHEARTH - shared game data. Server is authoritative; client and bots read the same tables
// for prediction, tooltips and decision making.

export const TICK_HZ = 20;
export const DT = 1 / TICK_HZ;
export const PLAYER_R = 0.4;
export const BASE_MOVE = 6.2;       // units / second
export const VIEW_R = 34;           // interest radius for replication
export const PICKUP_R = 2.6;
export const INTERACT_R = 4.5;
export const INV_SIZE = 40;
export const MAX_LEVEL = 30;
export const MAX_RANK = 10;
export const MAX_FLASKS = 8;
export const PARTY_MAX = 5;
export const PARTY_XP_R = 36;

// Timing of basic attacks from attacks-per-second (server and client prediction use the same numbers).
export const basicLock = (aps) => 0.8 / aps;   // seconds the attacker is committed
export const basicCast = (aps) => 0.34 / aps;  // seconds until the blow lands / the projectile leaves
export const skillLock = (sk, aps) => (sk.basic ? basicLock(aps) : sk.lock);
export const skillCast = (sk, aps) => (sk.basic ? basicCast(aps) : sk.cast);
export const FLASK_CD = 8;         // seconds
export const FLASK_HEAL = 0.45;    // fraction of max life over FLASK_DUR
export const FLASK_DUR = 2.5;
export const RECALL_TIME = 3;
export const REVIVE_TIME = 3;

export const xpToNext = (lvl) => Math.round(50 * Math.pow(lvl, 1.6));
export const monsterHpScale = (lvl) => Math.pow(1.17, lvl - 1);
export const monsterDmgScale = (lvl) => Math.pow(1.12, lvl - 1);
export const itemScale = (ilvl) => Math.pow(1.11, ilvl - 1);

// state flag bits replicated for every entity ("st")
export const ST = {
  DEAD: 1, STUN: 2, SLOW: 4, BURN: 8, PHASED: 16, CHANNEL: 32, MARKED: 64, WARDED: 128,
  TAUNT: 256, BUFF: 512, ROOT: 1024, ENRAGE: 2048, INVULN: 4096, SHIELD: 8192, DOWNED: 16384,
};

// hit flags in ["hit", ...] events
export const HF = { CRIT: 1, DODGE: 2, BLOCK: 4, HEAL: 8, DOT: 16, FIRE: 32, FROST: 64, GLOAM: 128, MANA: 256 };

export const RARITY = ['Common', 'Kindled', 'Blazing', 'Sunforged'];
export const RARITY_COLOR = ['#cfc8b8', '#5aa9ff', '#ffd75a', '#ff7a2a'];

export const ATTRS = ['str', 'dex', 'vit', 'wil'];
export const ATTR_NAME = { str: 'Might', dex: 'Grace', vit: 'Vigor', wil: 'Will' };
export const ATTR_DESC = {
  str: 'Each point: +1% damage for Wardens, +1 armor.',
  dex: 'Each point: +1% damage for Nightjars, +0.15% critical chance, +0.2% dodge.',
  vit: 'Each point: +6 life.',
  wil: 'Each point: +1% damage for Kindlers, +2 spirit, faster spirit regeneration.',
};
export const ATTR_PER_LEVEL = 3;

export const CLASSES = {
  warden: {
    name: 'Warden', primary: 'str', color: '#d9a441',
    blurb: 'Shield-sworn keeper of the wall. Stands in the middle of the pack and does not move.',
    attrs: { str: 10, dex: 5, vit: 9, wil: 4 }, hp: 80, hpLvl: 11, mp: 30, mpLvl: 1.5, mpRegen: 1.2,
    weapons: ['sword', 'axe', 'mace'], offhand: 'shield',
    skills: ['cleave', 'bash', 'charge', 'rally', 'quake', 'whirl'],
    talents: [['ironhide', 'bloodletter'], ['unbroken', 'juggernaut'], ['laststand', 'executioner']],
  },
  kindler: {
    name: 'Kindler', primary: 'wil', color: '#ff7a3a',
    blurb: 'Carries a coal of the old sun. Burns what the Gloam sends, and warms those beside them.',
    attrs: { str: 3, dex: 5, vit: 6, wil: 12 }, hp: 52, hpLvl: 7, mp: 60, mpLvl: 4, mpRegen: 3.2,
    weapons: ['staff', 'wand'], offhand: 'focus',
    skills: ['bolt', 'flare', 'step', 'hearth', 'sunfall', 'lance'],
    talents: [['kindling', 'warmblood'], ['wildfire', 'guidinglight'], ['conflagrate', 'phoenix']],
  },
  nightjar: {
    name: 'Nightjar', primary: 'dex', color: '#7fd1b9',
    blurb: 'Hunter of the unlit roads. Never where the claws land; always where the arrows come from.',
    attrs: { str: 5, dex: 11, vit: 7, wil: 5 }, hp: 62, hpLvl: 8, mp: 40, mpLvl: 2.5, mpRegen: 2.2,
    weapons: ['bow'], offhand: 'quiver',
    skills: ['loose', 'volley', 'tumble', 'snare', 'mark', 'barrage'],
    talents: [['fleetfoot', 'deadeye'], ['barbed', 'piercing'], ['predator', 'ghost']],
  },
};
export const CLASS_IDS = Object.keys(CLASSES);

// Skill input slots: 0 = left mouse, 1 = right mouse, 2..5 = keys 1..4
export const SLOT_KEYS = ['LMB', 'RMB', '1', '2', '3', '4'];
export const TALENT_LEVELS = [3, 6, 9];

// kind: arc | melee | dash | shout | ground | channel | proj | cone | blink | zone | beam | fan | mark
// cast: seconds from start to effect. lock: seconds the caster is committed (null = from attack speed)
// mult: weapon damage multiplier at rank 1, +perRank each rank after.
export const SKILLS = {
  // ---------------- Warden ----------------
  cleave: { cls: 'warden', name: 'Cleave', slot: 0, lvl: 1, kind: 'arc', cost: 0, cd: 0, range: 2.7, arc: 2.3, mult: 1.0, perRank: 0.1, gain: 3, basic: true,
    desc: 'Sweep your weapon through everything in front of you. Each foe struck restores 3 spirit.' },
  bash: { cls: 'warden', name: 'Shield Bash', slot: 1, lvl: 1, kind: 'melee', cost: 8, cd: 4, range: 3.2, lunge: 2.0, arc: 1.4, mult: 1.7, perRank: 0.14, stun: 1.5, knock: 2.5, cast: 0.18, lock: 0.42,
    desc: 'Lunge and slam your shield into a foe, stunning it for 1.5s and hurling it back.' },
  charge: { cls: 'warden', name: 'Bulwark Charge', slot: 2, lvl: 2, kind: 'dash', cost: 12, cd: 7, range: 9, speed: 24, width: 1.5, mult: 1.4, perRank: 0.12, stun: 0.6, knock: 1.5, cast: 0.05, lock: 0.45,
    desc: 'Rush forward through the pack, battering aside and briefly stunning everything in your path.' },
  rally: { cls: 'warden', name: 'Rallying Cry', slot: 3, lvl: 4, kind: 'shout', cost: 15, cd: 14, radius: 9, taunt: 4, dur: 7, dr: 0.25, cast: 0.2, lock: 0.5, perRank: 0.02,
    desc: 'Taunt every foe within 9 yards for 4s. You and nearby allies take 25% less damage and mend 2% life per second for 7s.' },
  quake: { cls: 'warden', name: 'Hearthquake', slot: 4, lvl: 7, kind: 'ground', cost: 20, cd: 9, range: 6.5, radius: 3.6, mult: 2.6, perRank: 0.2, slow: 3, cast: 0.4, lock: 0.7,
    desc: 'Leap and split the ground at the target, dealing heavy damage and slowing survivors for 3s.' },
  whirl: { cls: 'warden', name: 'Cinderwhirl', slot: 5, lvl: 10, kind: 'channel', cost: 24, cd: 10, radius: 3.0, dur: 3, tick: 0.3, mult: 0.62, perRank: 0.05, cast: 0.05, lock: 0.1, moveMul: 0.85,
    desc: 'Become a wheel of burning steel for 3s, striking everything around you while you move.' },

  // ---------------- Kindler ----------------
  bolt: { cls: 'kindler', name: 'Ember Bolt', slot: 0, lvl: 1, kind: 'proj', cost: 0, cd: 0, range: 15, speed: 22, mult: 1.0, perRank: 0.1, basic: true, proj: 'ember', pr: 0.45,
    desc: 'Throw a coal of living fire at your foe.' },
  flare: { cls: 'kindler', name: 'Flare', slot: 1, lvl: 1, kind: 'cone', cost: 10, cd: 3, range: 6.8, arc: 1.25, mult: 1.5, perRank: 0.13, burn: 0.45, burnDur: 3, cast: 0.2, lock: 0.45,
    desc: 'Breathe a fan of flame that scorches and ignites everything before you.' },
  step: { cls: 'kindler', name: 'Cinder Step', slot: 2, lvl: 2, kind: 'blink', cost: 12, cd: 6, range: 9.5, radius: 2.8, mult: 0.9, perRank: 0.1, cast: 0.08, lock: 0.25,
    desc: 'Vanish in a burst of sparks and reappear at the target. The place you left explodes.' },
  hearth: { cls: 'kindler', name: 'Hearthfire', slot: 3, lvl: 4, kind: 'zone', cost: 22, cd: 16, range: 11, radius: 4.2, dur: 7, tick: 0.5, heal: 0.045, mult: 0.35, perRank: 0.05, cast: 0.3, lock: 0.55,
    desc: 'Light a hearth on the ground for 7s. Allies inside are healed; foes inside burn.' },
  sunfall: { cls: 'kindler', name: 'Sunfall', slot: 4, lvl: 7, kind: 'ground', cost: 26, cd: 8, range: 13, radius: 3.6, delay: 0.85, mult: 3.4, perRank: 0.28, stun: 1.0, cast: 0.25, lock: 0.5,
    desc: 'Call a shard of the dead sun out of the sky. It lands after a moment, stunning and devastating.' },
  lance: { cls: 'kindler', name: 'Sunlance', slot: 5, lvl: 10, kind: 'beam', cost: 32, cd: 11, range: 17, width: 1.3, mult: 4.4, perRank: 0.35, cast: 0.45, lock: 0.8,
    desc: 'Gather the light and loose it in a line that passes through everything.' },

  // ---------------- Nightjar ----------------
  loose: { cls: 'nightjar', name: 'Loose', slot: 0, lvl: 1, kind: 'proj', cost: 0, cd: 0, range: 16, speed: 32, mult: 1.0, perRank: 0.1, gain: 2, basic: true, proj: 'arrow', pr: 0.35,
    desc: 'Loose an arrow. Each hit restores 2 spirit.' },
  volley: { cls: 'nightjar', name: 'Volley', slot: 1, lvl: 1, kind: 'fan', cost: 8, cd: 2.5, range: 13, speed: 30, count: 5, arc: 0.7, mult: 0.8, perRank: 0.08, proj: 'arrow', pr: 0.35, cast: 0.15, lock: 0.4,
    desc: 'Loose five arrows in a fan.' },
  tumble: { cls: 'nightjar', name: 'Tumble', slot: 2, lvl: 2, kind: 'dash', cost: 8, cd: 5, range: 6.5, speed: 21, evade: true, critNext: 3, cast: 0.0, lock: 0.32, perRank: 0.0,
    desc: 'Roll clear of harm. You cannot be hit while tumbling, and your next shot within 3s is a critical hit.' },
  snare: { cls: 'nightjar', name: 'Snare', slot: 3, lvl: 4, kind: 'zone', cost: 12, cd: 9, range: 10, radius: 3.3, dur: 5, tick: 0.5, root: 1.5, slow: 2, mult: 0.3, perRank: 0.05, arm: 0.4, cast: 0.15, lock: 0.35,
    desc: 'Throw a snare of barbed wire. Foes who enter are rooted, then slowed, and bleed while inside.' },
  mark: { cls: 'nightjar', name: 'Deathmark', slot: 4, lvl: 7, kind: 'mark', cost: 10, cd: 10, range: 15, radius: 3.6, dur: 8, amp: 0.25, perRank: 0.02, cast: 0.1, lock: 0.3,
    desc: 'Mark every foe near the target for 8s. Marked foes take 25% more damage from everyone.' },
  barrage: { cls: 'nightjar', name: 'Nightfall', slot: 5, lvl: 10, kind: 'zone', cost: 28, cd: 12, range: 14, radius: 4.6, dur: 3, tick: 0.3, mult: 0.7, perRank: 0.06, cast: 0.3, lock: 0.55, rain: true,
    desc: 'Black arrows fall like rain on the target area for 3s.' },
};
export const SKILL_IDS = Object.keys(SKILLS);

export const TALENTS = {
  ironhide: { name: 'Ironhide', desc: '+25% armor and +10% life.' },
  bloodletter: { name: 'Bloodletter', desc: 'Cleave makes foes bleed for 40% more damage over 3s. +8% critical chance.' },
  unbroken: { name: 'Unbroken', desc: 'Rallying Cry instantly heals you and allies for 20% life and recharges 4s faster.' },
  juggernaut: { name: 'Juggernaut', desc: 'Bulwark Charge deals 60% more damage and recharges 3s faster.' },
  laststand: { name: 'Last Stand', desc: 'Below 35% life you take 40% less damage.' },
  executioner: { name: 'Executioner', desc: '+40% damage to foes below 35% life.' },
  kindling: { name: 'Kindling', desc: 'Ember Bolt deals 15% more damage and passes through the first foe it hits.' },
  warmblood: { name: 'Warm Blood', desc: '+20% spirit and +40% spirit regeneration.' },
  wildfire: { name: 'Wildfire', desc: 'Burning deals 60% more damage, and burning foes ignite their neighbours when they die.' },
  guidinglight: { name: 'Guiding Light', desc: 'Hearthfire heals 50% more and allies standing in it deal 15% more damage.' },
  conflagrate: { name: 'Conflagrate', desc: '+25% damage to burning foes.' },
  phoenix: { name: 'Phoenix', desc: 'Once every 90s, a killing blow instead restores you to 40% life.' },
  fleetfoot: { name: 'Fleetfoot', desc: '+12% movement speed and +10% dodge.' },
  deadeye: { name: 'Deadeye', desc: '+12% critical chance and +35% critical damage.' },
  barbed: { name: 'Barbed Heads', desc: 'Arrows make foes bleed for 35% more damage over 3s.' },
  piercing: { name: 'Bodkin Points', desc: 'Loose passes through up to two foes.' },
  predator: { name: 'Predator', desc: '+30% damage to marked, rooted or slowed foes.' },
  ghost: { name: 'Ghost', desc: 'Tumble recharges 2s faster and grants +30% movement speed for 2s.' },
};

// ---------------------------------------------------------------------------
// Monsters. Base numbers are for level 1 and scale with monsterHpScale/monsterDmgScale.
// ai: melee | leaper | swooper | bomber | ranged | shaman | swarm | brute | knight | wraith | chanter | turret | boss
// ---------------------------------------------------------------------------
export const MONSTERS = {
  husk: { name: 'Husk', ai: 'melee', hp: 20, dmg: [4, 7], spd: 2.9, r: 0.45, range: 1.6, windup: 0.5, atkCd: 1.4, xp: 10, scale: 1.0,
    tip: 'Slow and stupid. Dangerous only in numbers.' },
  hound: { name: 'Cinder Hound', ai: 'leaper', hp: 17, dmg: [3, 6], spd: 5.6, r: 0.45, range: 1.5, windup: 0.3, atkCd: 1.1, leapRange: 7, leapCd: 5, xp: 12, scale: 0.9,
    tip: 'Circles, then leaps. Step aside when it crouches.' },
  ashwing: { name: 'Ashwing', ai: 'swooper', hp: 11, dmg: [3, 5], spd: 7.0, r: 0.35, range: 1.3, windup: 0.2, atkCd: 2.2, xp: 9, scale: 0.8, flying: true,
    tip: 'Darts in, bites, darts out. Catch it on the way in.' },
  bloat: { name: 'Cinderbloat', ai: 'bomber', hp: 26, dmg: [13, 19], spd: 3.7, r: 0.55, range: 1.8, fuse: 0.9, blast: 3.2, xp: 14, scale: 1.1,
    tip: 'Bursts when it reaches you or dies. The blast burns its friends too.' },
  thorn: { name: 'Thornspitter', ai: 'ranged', hp: 22, dmg: [5, 8], spd: 3.3, r: 0.45, range: 10.5, windup: 0.45, atkCd: 2.0, proj: 'thorn', projSpd: 12, xp: 14, scale: 1.0, keep: 7,
    tip: 'Spits from afar and backs away. Its thorns are slow enough to sidestep.' },
  witch: { name: 'Mire Witch', ai: 'shaman', hp: 30, dmg: [4, 7], spd: 3.0, r: 0.45, range: 9, windup: 0.6, atkCd: 2.6, proj: 'hex', projSpd: 10, raiseCd: 7, xp: 24, scale: 1.05, keep: 8,
    tip: 'Raises the dead and mends the living. Kill her first.' },
  rootling: { name: 'Rootling', ai: 'swarm', hp: 7, dmg: [2, 4], spd: 5.8, r: 0.3, range: 1.2, windup: 0.2, atkCd: 0.9, xp: 4, scale: 0.55,
    tip: 'A carpet of teeth. Anything that hits an area clears them.' },
  brute: { name: 'Bog Brute', ai: 'brute', hp: 115, dmg: [12, 18], spd: 2.5, r: 0.9, range: 2.6, windup: 1.05, atkCd: 2.8, slam: 3.3, xp: 42, scale: 1.7, heavy: true,
    tip: 'Its slam flattens a wide circle. Walk out of the mark and punish the recovery.' },
  knight: { name: 'Vigil Knight', ai: 'knight', hp: 62, dmg: [8, 12], spd: 3.3, r: 0.5, range: 1.9, windup: 0.5, atkCd: 1.6, block: 0.8, xp: 30, scale: 1.15,
    tip: 'Its tower shield turns blows from the front. Flank it, stun it, or burn it.' },
  wraith: { name: 'Gloam Wraith', ai: 'wraith', hp: 34, dmg: [7, 11], spd: 4.6, r: 0.45, range: 1.7, windup: 0.45, atkCd: 1.2, phase: 2.2, xp: 28, scale: 1.1, flying: true,
    tip: 'Cannot be touched while faded. It appears behind you: strike in the moment it turns solid.' },
  chanter: { name: 'Bell Chanter', ai: 'chanter', hp: 44, dmg: [3, 5], spd: 2.7, r: 0.45, range: 9, windup: 0.7, atkCd: 3, proj: 'hex', projSpd: 9, aura: 8, xp: 34, scale: 1.1, keep: 9,
    tip: 'Its bell wards every monster nearby. Nothing else dies easily until it does.' },
  eye: { name: 'Gloam Eye', ai: 'turret', hp: 52, dmg: [9, 14], spd: 0, r: 0.6, range: 14, windup: 0.8, atkCd: 2.4, proj: 'orb', projSpd: 5.5, xp: 30, scale: 1.2, heavy: true, flying: true,
    tip: 'Rooted in place. Its orbs follow you slowly: lead them into a wall, or outrun them.' },
  suneater: { name: 'Oruun, the Sun-Eater', ai: 'boss', hp: 2600, dmg: [16, 24], spd: 3.4, r: 1.5, range: 3.6, windup: 0.8, atkCd: 2.2, xp: 900, scale: 3.0, heavy: true, boss: true,
    tip: 'When the light dies, run to the brazier that still burns.' },
};
export const MONSTER_IDS = Object.keys(MONSTERS);

// Elite pack leader affixes
export const AFFIXES = {
  molten: { name: 'Molten', color: '#ff5a1e', desc: 'Leaves burning ground and bursts on death.' },
  swift: { name: 'Swift', color: '#ffe36b', desc: 'Moves and strikes much faster.' },
  warding: { name: 'Warding', color: '#6bd5ff', desc: 'Its pack takes half damage while it lives.' },
  vampiric: { name: 'Vampiric', color: '#d4245a', desc: 'Heals when it wounds you.' },
  chilling: { name: 'Gloamtouched', color: '#9b7bff', desc: 'Releases rings of cold that slow.' },
};
export const AFFIX_IDS = Object.keys(AFFIXES);

export const ELITE_NAMES_A = ['Grave', 'Ash', 'Rot', 'Gloam', 'Cinder', 'Bone', 'Mire', 'Hollow', 'Wither', 'Soot', 'Dusk', 'Char', 'Thorn', 'Pale', 'Blight'];
export const ELITE_NAMES_B = ['maw', 'fang', 'hide', 'claw', 'gut', 'eye', 'tongue', 'rib', 'skull', 'heart', 'spine', 'shank', 'brow', 'grin'];
export const ELITE_TITLES = ['the Unlit', 'the Starved', 'Who Waits', 'the Patient', 'of the Long Night', 'the Lampbreaker', 'the Quiet', 'Sun-Forsaken', 'the Gnawer', 'the Last'];

// ---------------------------------------------------------------------------
// Zones (index = zone id). Geometry lives in world.js.
// ---------------------------------------------------------------------------
export const ZONES = [
  { id: 0, key: 'town', name: 'Lasthearth', sub: 'The last fire still burning', lvl: [0, 0], safe: true },
  { id: 1, key: 'fields', name: 'The Ashen Fields', sub: 'Where the harvest burned', lvl: [1, 4],
    table: [['husk', 5], ['hound', 3], ['ashwing', 2], ['bloat', 1.5]] },
  { id: 2, key: 'wood', name: 'The Drownwood', sub: 'The trees remember water', lvl: [5, 8],
    table: [['thorn', 3], ['rootling', 3], ['witch', 1.3], ['brute', 1.2], ['hound', 1.5], ['bloat', 1]] },
  { id: 3, key: 'abbey', name: 'The Sunless Abbey', sub: 'They prayed until it went dark', lvl: [9, 12],
    table: [['knight', 3], ['wraith', 2.5], ['chanter', 1.2], ['eye', 1.2], ['husk', 2], ['thorn', 1]] },
  { id: 4, key: 'altar', name: 'The Eclipse Altar', sub: 'Oruun waits', lvl: [13, 13] },
];

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------
export const SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'ring', 'amulet'];
export const SLOT_NAME = { weapon: 'Weapon', offhand: 'Off-hand', helm: 'Helm', chest: 'Armor', gloves: 'Gloves', boots: 'Boots', ring: 'Ring', amulet: 'Amulet' };

// Base types. dmg/spd for weapons (level 1 values), arm for armor. vis = model key for the renderer,
// tier = 0..2 (which variant model / name), min = minimum item level for the base to drop.
export const BASES = {
  // warden weapons
  shortsword: { slot: 'weapon', type: 'sword', name: 'Shortsword', dmg: [4, 7], spd: 1.35, vis: 'sword', tier: 0, min: 1, cls: 'warden' },
  longsword: { slot: 'weapon', type: 'sword', name: 'Longsword', dmg: [5, 8], spd: 1.3, vis: 'sword', tier: 1, min: 5, cls: 'warden' },
  warblade: { slot: 'weapon', type: 'sword', name: 'Vigil Blade', dmg: [5, 9], spd: 1.3, vis: 'sword', tier: 2, min: 9, cls: 'warden' },
  hatchet: { slot: 'weapon', type: 'axe', name: 'Hatchet', dmg: [5, 9], spd: 1.15, vis: 'axe', tier: 0, min: 1, cls: 'warden' },
  waraxe: { slot: 'weapon', type: 'axe', name: 'Reaver Axe', dmg: [6, 11], spd: 1.12, vis: 'axe', tier: 1, min: 6, cls: 'warden' },
  cudgel: { slot: 'weapon', type: 'mace', name: 'Cudgel', dmg: [6, 10], spd: 1.02, vis: 'mace', tier: 0, min: 1, cls: 'warden' },
  maul: { slot: 'weapon', type: 'mace', name: 'Bell Hammer', dmg: [8, 12], spd: 0.98, vis: 'mace', tier: 1, min: 7, cls: 'warden' },
  // kindler weapons
  ashstaff: { slot: 'weapon', type: 'staff', name: 'Ash Staff', dmg: [5, 9], spd: 1.15, vis: 'staff', tier: 0, min: 1, cls: 'kindler' },
  pyrestaff: { slot: 'weapon', type: 'staff', name: 'Pyre Staff', dmg: [6, 11], spd: 1.12, vis: 'staff', tier: 1, min: 6, cls: 'kindler' },
  wand: { slot: 'weapon', type: 'wand', name: 'Coal Wand', dmg: [3, 6], spd: 1.5, vis: 'wand', tier: 0, min: 1, cls: 'kindler' },
  sunwand: { slot: 'weapon', type: 'wand', name: 'Sunshard Wand', dmg: [4, 7], spd: 1.48, vis: 'wand', tier: 1, min: 7, cls: 'kindler' },
  // nightjar weapons
  shortbow: { slot: 'weapon', type: 'bow', name: 'Short Bow', dmg: [4, 8], spd: 1.25, vis: 'bow', tier: 0, min: 1, cls: 'nightjar' },
  longbow: { slot: 'weapon', type: 'bow', name: 'Yew Longbow', dmg: [5, 10], spd: 1.2, vis: 'bow', tier: 1, min: 5, cls: 'nightjar' },
  duskbow: { slot: 'weapon', type: 'bow', name: 'Dusk Recurve', dmg: [5, 9], spd: 1.35, vis: 'bow', tier: 2, min: 9, cls: 'nightjar' },
  // offhands
  buckler: { slot: 'offhand', type: 'shield', name: 'Buckler', arm: 6, vis: 'shield', tier: 0, min: 1, cls: 'warden', implicit: [['block', 8]] },
  towershield: { slot: 'offhand', type: 'shield', name: 'Wall Shield', arm: 9, vis: 'shield', tier: 1, min: 6, cls: 'warden', implicit: [['block', 12]] },
  focus: { slot: 'offhand', type: 'focus', name: 'Coal Lantern', arm: 1, vis: 'lantern', tier: 0, min: 1, cls: 'kindler', implicit: [['mp', 10]] },
  sunfocus: { slot: 'offhand', type: 'focus', name: 'Sunglass Lantern', arm: 2, vis: 'lantern', tier: 1, min: 6, cls: 'kindler', implicit: [['mp', 14], ['mpRegen', 10]] },
  quiver: { slot: 'offhand', type: 'quiver', name: 'Quiver', arm: 2, vis: 'quiver', tier: 0, min: 1, cls: 'nightjar', implicit: [['aspd', 4]] },
  barbquiver: { slot: 'offhand', type: 'quiver', name: 'Barbed Quiver', arm: 3, vis: 'quiver', tier: 1, min: 6, cls: 'nightjar', implicit: [['aspd', 5], ['crit', 2]] },
  // helms
  cap: { slot: 'helm', type: 'cloth', name: 'Hood', arm: 2, vis: 'hood', tier: 0, min: 1, implicit: [['mp', 6]] },
  leatherhelm: { slot: 'helm', type: 'hide', name: 'Hide Cowl', arm: 4, vis: 'cowl', tier: 0, min: 1, implicit: [['dodge', 2]] },
  helm: { slot: 'helm', type: 'plate', name: 'Kettle Helm', arm: 6, vis: 'helm', tier: 0, min: 1 },
  greathelm: { slot: 'helm', type: 'plate', name: 'Vigil Helm', arm: 8, vis: 'helm', tier: 1, min: 7 },
  circlet: { slot: 'helm', type: 'cloth', name: 'Ember Circlet', arm: 3, vis: 'circlet', tier: 1, min: 6, implicit: [['mp', 12]] },
  // chest
  robe: { slot: 'chest', type: 'cloth', name: 'Sootcloth Robe', arm: 4, vis: 'robe', tier: 0, min: 1, implicit: [['mp', 10]] },
  jerkin: { slot: 'chest', type: 'hide', name: 'Hide Jerkin', arm: 7, vis: 'hide', tier: 0, min: 1, implicit: [['dodge', 3]] },
  hauberk: { slot: 'chest', type: 'plate', name: 'Ring Hauberk', arm: 11, vis: 'plate', tier: 0, min: 1 },
  plate: { slot: 'chest', type: 'plate', name: 'Wallguard Plate', arm: 14, vis: 'plate', tier: 1, min: 7 },
  vestment: { slot: 'chest', type: 'cloth', name: 'Abbey Vestment', arm: 6, vis: 'robe', tier: 1, min: 7, implicit: [['mp', 18]] },
  stalker: { slot: 'chest', type: 'hide', name: 'Stalker Coat', arm: 9, vis: 'hide', tier: 1, min: 6, implicit: [['dodge', 5]] },
  // gloves / boots
  wraps: { slot: 'gloves', type: 'cloth', name: 'Wraps', arm: 2, vis: 'gloves', tier: 0, min: 1 },
  gauntlets: { slot: 'gloves', type: 'plate', name: 'Gauntlets', arm: 5, vis: 'gloves', tier: 1, min: 4 },
  shoes: { slot: 'boots', type: 'cloth', name: 'Road Shoes', arm: 2, vis: 'boots', tier: 0, min: 1 },
  greaves: { slot: 'boots', type: 'plate', name: 'Greaves', arm: 5, vis: 'boots', tier: 1, min: 4 },
  // jewellery
  ring: { slot: 'ring', type: 'jewel', name: 'Ring', arm: 0, vis: 'ring', tier: 0, min: 2 },
  amulet: { slot: 'amulet', type: 'jewel', name: 'Amulet', arm: 0, vis: 'amulet', tier: 0, min: 3 },
};
export const BASE_IDS = Object.keys(BASES);

// Affix (mod) table. v = [min,max] at item level 1; scale: how the roll grows with ilvl
// ('lin' = *(1+0.12*(ilvl-1)), 'flat' = none, 'slow' = *(1+0.04*(ilvl-1))). slots: where it can roll.
// pre / suf: name fragments. fmt: tooltip text with # replaced by the value.
export const MODS = {
  dmgPct: { v: [8, 16], scale: 'slow', slots: ['weapon', 'ring', 'amulet', 'gloves'], pre: 'Searing', fmt: '+#% damage' },
  flatDmg: { v: [1, 3], scale: 'lin', slots: ['weapon', 'ring', 'gloves'], pre: 'Jagged', fmt: '+# damage' },
  aspd: { v: [4, 9], scale: 'flat', slots: ['weapon', 'gloves', 'ring'], suf: 'of Haste', fmt: '+#% attack speed' },
  crit: { v: [2, 5], scale: 'flat', slots: ['weapon', 'gloves', 'ring', 'amulet', 'helm'], suf: 'of the Hawk', fmt: '+#% critical chance' },
  critDmg: { v: [12, 25], scale: 'slow', slots: ['weapon', 'ring', 'amulet'], suf: 'of Ruin', fmt: '+#% critical damage' },
  hp: { v: [8, 16], scale: 'lin', slots: ['chest', 'helm', 'gloves', 'boots', 'offhand', 'ring', 'amulet'], pre: 'Stout', fmt: '+# life' },
  mp: { v: [5, 10], scale: 'lin', slots: ['helm', 'chest', 'ring', 'amulet', 'offhand'], pre: 'Lucid', fmt: '+# spirit' },
  armor: { v: [3, 6], scale: 'lin', slots: ['chest', 'helm', 'gloves', 'boots', 'offhand'], pre: 'Warded', fmt: '+# armor' },
  regen: { v: [0.6, 1.2], scale: 'lin', slots: ['chest', 'helm', 'ring', 'amulet', 'boots'], suf: 'of Mending', fmt: '+# life per second', dec: 1 },
  mpRegen: { v: [8, 16], scale: 'flat', slots: ['helm', 'ring', 'amulet', 'offhand'], suf: 'of Embers', fmt: '+#% spirit regeneration' },
  loh: { v: [1, 2], scale: 'lin', slots: ['weapon', 'ring', 'gloves'], suf: 'of the Leech', fmt: '+# life on hit' },
  move: { v: [5, 9], scale: 'flat', slots: ['boots'], suf: 'of the Hare', fmt: '+#% movement speed' },
  cdr: { v: [4, 8], scale: 'flat', slots: ['helm', 'amulet', 'offhand'], suf: 'of the Hourglass', fmt: '-#% skill cooldowns' },
  str: { v: [2, 4], scale: 'lin', slots: SLOTS, pre: 'Mighty', fmt: '+# Might' },
  dex: { v: [2, 4], scale: 'lin', slots: SLOTS, pre: 'Graceful', fmt: '+# Grace' },
  vit: { v: [2, 4], scale: 'lin', slots: SLOTS, pre: 'Hale', fmt: '+# Vigor' },
  wil: { v: [2, 4], scale: 'lin', slots: SLOTS, pre: 'Wilful', fmt: '+# Will' },
  dodge: { v: [2, 4], scale: 'flat', slots: ['boots', 'chest', 'gloves'], suf: 'of the Moth', fmt: '+#% dodge' },
  block: { v: [3, 6], scale: 'flat', slots: ['offhand'], suf: 'of the Wall', fmt: '+#% block chance' },
  thorns: { v: [2, 4], scale: 'lin', slots: ['chest', 'offhand', 'helm'], pre: 'Barbed', fmt: '# damage to attackers' },
  mf: { v: [6, 14], scale: 'flat', slots: ['ring', 'amulet', 'helm', 'boots'], suf: 'of Fortune', fmt: '+#% better loot' },
  gf: { v: [10, 25], scale: 'flat', slots: ['ring', 'amulet', 'gloves', 'boots'], suf: 'of Avarice', fmt: '+#% gold found' },
  aoe: { v: [6, 12], scale: 'flat', slots: ['weapon', 'amulet', 'offhand'], suf: 'of the Pyre', fmt: '+#% skill area' },
  skill: { v: [1, 1], scale: 'flat', slots: ['weapon', 'helm', 'amulet', 'offhand'], suf: 'of Mastery', fmt: '+# to {skill}' },
  mpk: { v: [1, 3], scale: 'slow', slots: ['weapon', 'ring', 'amulet', 'helm'], suf: 'of the Reaper', fmt: '+# spirit on kill' },
};
export const MOD_IDS = Object.keys(MODS);

// Sunforged (unique) items: fixed base, guaranteed mods plus a rule-bending power `u`.
export const UNIQUES = {
  widowwail: { base: 'longbow', name: 'Widowwail', u: 'Loose fires two extra arrows.', mods: [['dmgPct', 22], ['aspd', 10], ['dex', 6]], min: 5 },
  lastcandle: { base: 'pyrestaff', name: 'The Last Candle', u: 'Ember Bolt bursts on impact, burning everything nearby.', mods: [['dmgPct', 24], ['wil', 6], ['mp', 20]], min: 6 },
  oathmaul: { base: 'maul', name: "Oathkeeper's Bell", u: 'Cleave strikes in a full circle and can stun.', mods: [['dmgPct', 26], ['str', 6], ['hp', 30]], min: 7 },
  stormglass: { base: 'sunwand', name: 'Stormglass', u: 'Ember Bolt forks to two more foes on impact.', mods: [['aspd', 12], ['crit', 6], ['wil', 5]], min: 7 },
  gravecleaver: { base: 'waraxe', name: 'Gravecleaver', u: 'Foes you kill burst, dealing 25% of their life to others nearby.', mods: [['dmgPct', 22], ['critDmg', 30], ['loh', 3]], min: 6 },
  duskfang: { base: 'duskbow', name: 'Duskfang', u: 'Arrows pass through foes and always crit marked targets.', mods: [['dmgPct', 20], ['crit', 6], ['critDmg', 25]], min: 9 },
  gloamstriders: { base: 'greaves', name: 'Gloamstriders', u: 'You leave a trail of fire where you walk.', mods: [['move', 14], ['dodge', 5], ['hp', 24]], min: 4 },
  deadsuncrown: { base: 'circlet', name: 'Crown of the Dead Sun', u: '+1 to all skills.', mods: [['cdr', 14], ['mp', 24], ['wil', 5], ['str', 5], ['dex', 5]], min: 6 },
  heartcoal: { base: 'amulet', name: 'Heartcoal', u: 'When you are struck there is a 25% chance to release a nova of flame.', mods: [['hp', 28], ['regen', 3], ['dmgPct', 12]], min: 4 },
  vowofashes: { base: 'ring', name: 'Vow of Ashes', u: 'Below 40% life you deal 50% more damage and your hits heal you.', mods: [['dmgPct', 14], ['crit', 5], ['hp', 16]], min: 4 },
  paleaegis: { base: 'towershield', name: 'Palewarden Aegis', u: 'Blocked blows are returned threefold to the attacker.', mods: [['block', 12], ['armor', 14], ['hp', 30], ['thorns', 6]], min: 6 },
  wallguard: { base: 'plate', name: 'The Unlit Vigil', u: 'While you stand still you take 30% less damage.', mods: [['armor', 16], ['hp', 40], ['vit', 6]], min: 7 },
  mothcoat: { base: 'stalker', name: 'Mothwing Coat', u: 'Dodging a blow makes your next attack a critical hit.', mods: [['dodge', 9], ['dex', 6], ['hp', 22], ['move', 6]], min: 6 },
  emberwraps: { base: 'gauntlets', name: 'Kindled Grasp', u: 'Your basic attacks set foes alight.', mods: [['aspd', 10], ['dmgPct', 12], ['crit', 4]], min: 4 },
};
export const UNIQUE_IDS = Object.keys(UNIQUES);

export const FLASK_PRICE = 30;
export const GAMBLE_SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'ring', 'amulet'];
export const gamblePrice = (lvl, slot) => Math.round((slot === 'ring' || slot === 'amulet' ? 90 : slot === 'weapon' ? 70 : 50) * (1 + lvl * 0.45));

// ---------------------------------------------------------------------------
// Quests: a single chain that points new players through the world.
// type: kill(target mtype|'any', n) | elite(n) | reach(waypoint id) | boss
// ---------------------------------------------------------------------------
export const QUESTS = [
  { id: 'q1', title: 'Beyond the Cinder Gate', text: 'Go out through the north gate and put down 8 Husks in the Ashen Fields.', type: 'kill', target: 'husk', n: 8, xp: 80, gold: 60, item: 1 },
  { id: 'q2', title: 'Break the Pack', text: 'Packs follow leaders with names. Kill a pack leader.', type: 'elite', n: 1, xp: 200, gold: 120, item: 2 },
  { id: 'q3', title: 'The Weeping Bridge', text: 'Follow the road north and wake the waystone at the Weeping Bridge.', type: 'reach', target: 'bridge', xp: 300, gold: 150, item: 1 },
  { id: 'q4', title: 'Witch-Hunt', text: 'The Mire Witches raise what you kill. Burn 4 of them in the Drownwood.', type: 'kill', target: 'witch', n: 4, xp: 700, gold: 250, item: 2 },
  { id: 'q5', title: 'The Abbey Doors', text: 'Cross the Drownwood and wake the waystone at the Abbey doors.', type: 'reach', target: 'abbey', xp: 900, gold: 300, item: 2 },
  { id: 'q6', title: 'Silence the Bells', text: 'Bell Chanters ward everything near them. Silence 4 in the Sunless Abbey.', type: 'kill', target: 'chanter', n: 4, xp: 1500, gold: 400, item: 2 },
  { id: 'q7', title: 'Eat the Sun-Eater', text: 'Oruun waits at the Eclipse Altar. Bring friends. When the light dies, run to the brazier that still burns.', type: 'boss', xp: 4000, gold: 1500, item: 3 },
];

export const NPCS = {
  quarter: { name: 'Marrow', title: 'Quartermaster', role: 'vendor',
    lines: ['Flasks, and coin for whatever you drag back. Nothing is wasted in Lasthearth.', 'If it glows, keep it. If it does not, I will melt it.'] },
  gambler: { name: 'Old Sable', title: 'Ragpicker', role: 'gamble',
    lines: ['I find things out there. I do not look at them too closely. Neither should you, until you have paid.', 'Could be rags. Could be sunforged. That is the fun of it.'] },
  keeper: { name: 'Ione', title: 'Hearthkeeper', role: 'healer',
    lines: ['Sit. Warm yourself. The Hearth has burned since the sun went out, and it will burn while one of us still feeds it.', 'Oruun ate the sun. Somewhere inside him it is still burning.', 'Forget what you have learned? The fire can do that, for a price.'] },
  smith: { name: 'Brannoch', title: 'Bellfounder', role: 'smith',
    lines: ['Bring me a thing worth the coal and I will make it sing a different note.', 'Reforging keeps the metal and changes the song.'] },
};
