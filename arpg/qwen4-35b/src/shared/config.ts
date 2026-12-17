// Cinderreach - shared game design data. Server and client both read this.

export type ClassId = 'warden' | 'emberwright' | 'nightblade';
export type AreaId = 'town' | 'fields' | 'hollow' | 'wastes' | 'throne';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type Slot = 'weapon' | 'offhand' | 'helm' | 'chest' | 'boots' | 'ring' | 'amulet';

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  blurb: string;
  color: string;
  color2: string;
  hp: number;
  mp: number;
  armor: number;
  dmg: [number, number];
  atkSpeed: number; // attacks per second
  moveSpeed: number; // units per second
  crit: number;
  critMult: number;
  hpPerLevel: number;
  mpPerLevel: number;
  armorPerLevel: number;
  dmgPerLevel: number;
  weapon: string; // rendered weapon type
  spawn: { x: number; y: number };
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warden: {
    id: 'warden', name: 'Warden', title: 'the Bulwark of Emberhold',
    blurb: 'Steel and oath. Stands in the way, hits like a falling gate, and keeps others alive.',
    color: '#c8a24a', color2: '#7d8794',
    hp: 160, mp: 60, armor: 14, dmg: [9, 14], atkSpeed: 1.15, moveSpeed: 5.2,
    crit: 0.05, critMult: 2.0, hpPerLevel: 26, mpPerLevel: 5, armorPerLevel: 2.4, dmgPerLevel: 1.7,
    weapon: 'sword', spawn: { x: 0, y: 6 },
  },
  emberwright: {
    id: 'emberwright', name: 'Emberwright', title: 'keeper of the last flame',
    blurb: 'Fire given a shape. Burns from across the room and turns the ground into a weapon.',
    color: '#ff7a33', color2: '#ffd166',
    hp: 110, mp: 140, armor: 5, dmg: [12, 17], atkSpeed: 0.95, moveSpeed: 5.0,
    crit: 0.06, critMult: 2.1, hpPerLevel: 15, mpPerLevel: 14, armorPerLevel: 1.0, dmgPerLevel: 2.2,
    weapon: 'staff', spawn: { x: 3, y: 6 },
  },
  nightblade: {
    id: 'nightblade', name: 'Nightblade', title: 'the quiet between heartbeats',
    blurb: 'Fast, dirty, and gone before the echo. Poisons what it cuts and vanishes into ash.',
    color: '#9d6bff', color2: '#3ef0c0',
    hp: 125, mp: 90, armor: 8, dmg: [8, 12], atkSpeed: 1.6, moveSpeed: 5.8,
    crit: 0.14, critMult: 2.2, hpPerLevel: 19, mpPerLevel: 8, armorPerLevel: 1.5, dmgPerLevel: 1.5,
    weapon: 'dagger', spawn: { x: -3, y: 6 },
  },
};

export interface SkillDef {
  id: string;
  cls: ClassId;
  name: string;
  level: number;      // unlock level
  cd: number;         // seconds
  mana: number;
  range: number;      // target acquisition range
  radius?: number;    // aoe radius
  cone?: number;      // radians
  cast?: number;      // cast time (seconds), 0 = instant
  kind: 'melee' | 'proj' | 'aoe' | 'buff' | 'heal' | 'dash' | 'summon';
  dmg: number;        // base damage
  scale: number;      // damage per character level
  hits?: number;
  fx: string;
  sfx: string;
  desc: string;
  status?: { kind: 'stun' | 'root' | 'slow' | 'burn' | 'poison' | 'knock' | 'shred'; dur: number; power: number };
  dot?: { dps: number; dur: number };
  healPct?: number;
  shield?: number;
  buff?: { stat: string; pct: number; dur: number };
  proj?: { speed: number; pierce?: number; life?: number };
  dashDist?: number;
  self?: boolean;     // no target needed
  aoeSelf?: boolean;  // centred on caster
  summons?: { id: string; count: number; life: number };
}

export const SKILLS: SkillDef[] = [
  // ---------------- WARDEN ----------------
  { id: 'w_bash', cls: 'warden', name: 'Shield Bash', level: 1, cd: 5, mana: 8, range: 2.6, kind: 'melee',
    dmg: 12, scale: 2.2, fx: 'bash', sfx: 'bash', desc: 'Slam the shield forward: damage in a short cone and a 1.2s stun.',
    status: { kind: 'stun', dur: 1.2, power: 1 } },
  { id: 'w_cleave', cls: 'warden', name: 'Cleave', level: 2, cd: 7, mana: 12, range: 3.0, cone: 1.9, kind: 'melee',
    dmg: 16, scale: 2.8, fx: 'cleave', sfx: 'swing', desc: 'A wide sweep that hits everything in front of you.' },
  { id: 'w_slam', cls: 'warden', name: 'Ground Slam', level: 4, cd: 12, mana: 20, range: 0, radius: 5.0, kind: 'aoe', aoeSelf: true,
    dmg: 26, scale: 3.4, cast: 0.5, fx: 'slam', sfx: 'slam', desc: 'Leap and crush the ground: heavy damage in a circle and a knockback.',
    status: { kind: 'knock', dur: 0.4, power: 9 } },
  { id: 'w_bulwark', cls: 'warden', name: 'Bulwark', level: 6, cd: 22, mana: 18, range: 0, kind: 'buff', self: true,
    dmg: 0, scale: 0, fx: 'bulwark', sfx: 'buff', desc: 'Raise the tower shield: 45% damage reduction and +15 armor for 8s.',
    buff: { stat: 'dr', pct: 0.45, dur: 8 }, status: { kind: 'shred', dur: 8, power: 15 } },
  { id: 'w_rally', cls: 'warden', name: 'Rally', level: 8, cd: 30, mana: 25, range: 9, kind: 'heal',
    dmg: 0, scale: 0, healPct: 0.28, fx: 'rally', sfx: 'heal', desc: 'Belt out a challenge: heals you and everyone nearby for 28% of their health.' },
  { id: 'w_verdict', cls: 'warden', name: 'Verdict', level: 10, cd: 45, mana: 35, range: 3.2, kind: 'melee',
    dmg: 60, scale: 6.0, fx: 'verdict', sfx: 'verdict', desc: 'One enormous overhead blow. Deals 60% more damage to targets below half health.',
    status: { kind: 'stun', dur: 1.6, power: 1 } },

  // ---------------- EMBERWRIGHT ----------------
  { id: 'e_bolt', cls: 'emberwright', name: 'Firebolt', level: 1, cd: 2.2, mana: 7, range: 14, kind: 'proj',
    dmg: 15, scale: 2.6, fx: 'firebolt', sfx: 'firebolt', desc: 'A searing bolt that leaves burning ground where it lands.',
    proj: { speed: 17, life: 1.2 }, status: { kind: 'burn', dur: 3, power: 4 } },
  { id: 'e_flame', cls: 'emberwright', name: 'Ashen Cone', level: 2, cd: 8, mana: 18, range: 8, cone: 0.9, kind: 'aoe',
    dmg: 9, scale: 1.5, hits: 5, fx: 'cone', sfx: 'flame', desc: 'Breathe a cone of flame: five ticks of burning damage.',
    status: { kind: 'burn', dur: 4, power: 5 } },
  { id: 'e_nova', cls: 'emberwright', name: 'Frost Nova', level: 4, cd: 14, mana: 22, range: 0, radius: 5.5, kind: 'aoe', aoeSelf: true,
    dmg: 20, scale: 2.6, fx: 'nova', sfx: 'nova', desc: 'A ring of cold that damages and roots everything around you.',
    status: { kind: 'root', dur: 2.2, power: 1 } },
  { id: 'e_meteor', cls: 'emberwright', name: 'Meteor', level: 6, cd: 20, mana: 34, range: 13, radius: 4.2, kind: 'aoe',
    dmg: 55, scale: 5.2, cast: 0.9, fx: 'meteor', sfx: 'meteor', desc: 'Call down a burning stone. Huge damage where it lands.',
    status: { kind: 'burn', dur: 5, power: 9 } },
  { id: 'e_chain', cls: 'emberwright', name: 'Chain Lightning', level: 8, cd: 11, mana: 26, range: 12, kind: 'proj',
    dmg: 22, scale: 3.0, fx: 'chain', sfx: 'chain', proj: { speed: 30, pierce: 4, life: 0.8 },
    desc: 'A bolt that arcs through up to four enemies.' },
  { id: 'e_ward', cls: 'emberwright', name: 'Ember Ward', level: 10, cd: 28, mana: 30, range: 0, kind: 'buff', self: true,
    dmg: 0, scale: 0, fx: 'ward', sfx: 'buff', desc: 'Wrap yourself in flame: reflects damage and burns attackers for 10s.',
    buff: { stat: 'thorns', pct: 0.35, dur: 10 }, status: { kind: 'burn', dur: 10, power: 6 } },

  // ---------------- NIGHTBLADE ----------------
  { id: 'n_strike', cls: 'nightblade', name: 'Shadow Strike', level: 1, cd: 4, mana: 8, range: 9, kind: 'dash',
    dmg: 18, scale: 2.4, fx: 'strike', sfx: 'strike', dashDist: 7, desc: 'Fade into shadow and reappear behind your target, cutting as you arrive.' },
  { id: 'n_fan', cls: 'nightblade', name: 'Fan of Knives', level: 2, cd: 8, mana: 16, range: 0, radius: 4.0, kind: 'aoe', aoeSelf: true,
    dmg: 13, scale: 2.0, fx: 'fan', sfx: 'knives', desc: 'Throw blades in every direction at once.' },
  { id: 'n_poison', cls: 'nightblade', name: 'Creeping Rot', level: 4, cd: 10, mana: 14, range: 3.0, kind: 'melee',
    dmg: 8, scale: 1.2, fx: 'poison', sfx: 'poison', desc: 'Cut for little, then let the poison do the work.',
    dot: { dps: 9, dur: 8 }, status: { kind: 'poison', dur: 8, power: 1 } },
  { id: 'n_veil', cls: 'nightblade', name: 'Smoke Veil', level: 6, cd: 24, mana: 20, range: 0, kind: 'buff', self: true,
    dmg: 0, scale: 0, fx: 'veil', sfx: 'veil', desc: 'Step into smoke: 50% evasion and +30% move speed for 6s.',
    buff: { stat: 'evasion', pct: 0.5, dur: 6 }, status: { kind: 'slow', dur: 6, power: 0 } },
  { id: 'n_mark', cls: 'nightblade', name: 'Marked for Death', level: 8, cd: 26, mana: 22, range: 12, kind: 'melee',
    dmg: 20, scale: 2.2, fx: 'mark', sfx: 'mark', desc: 'Mark a target: it takes 25% more damage from everyone for 10s.',
    status: { kind: 'shred', dur: 10, power: 25 } },
  { id: 'n_execute', cls: 'nightblade', name: 'Thousand Cuts', level: 10, cd: 40, mana: 32, range: 3.4, kind: 'melee',
    dmg: 11, scale: 1.6, hits: 8, fx: 'execute', sfx: 'execute', desc: 'Eight blindingly fast cuts. Each one crits if the target is below 30% health.' },
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map(s => [s.id, s]));

export interface BoonDef { id: string; cls: ClassId | 'any'; name: string; desc: string; mods: Partial<Mods>; }
export interface Mods {
  dmgPct: number; hpPct: number; armorFlat: number; atkSpeedPct: number; moveSpeedPct: number;
  critPct: number; critDmg: number; cdrPct: number; lifeSteal: number; regen: number;
  mpPct: number; firePct: number; shadowPct: number; frostPct: number; xpPct: number; goldPct: number;
  dr: number; thorns: number; evasion: number;
}
export const EMPTY_MODS: Mods = {
  dmgPct: 0, hpPct: 0, armorFlat: 0, atkSpeedPct: 0, moveSpeedPct: 0, critPct: 0, critDmg: 0,
  cdrPct: 0, lifeSteal: 0, regen: 0, mpPct: 0, firePct: 0, shadowPct: 0, frostPct: 0,
  xpPct: 0, goldPct: 0, dr: 0, thorns: 0, evasion: 0,
};

export const BOONS: BoonDef[] = [
  { id: 'b_w_power', cls: 'warden', name: 'Oathbreaker', desc: '+14% weapon damage, -6% max health', mods: { dmgPct: 0.14, hpPct: -0.06 } },
  { id: 'b_w_stone', cls: 'warden', name: 'Stonehide', desc: '+18% max health, +6 armor', mods: { hpPct: 0.18, armorFlat: 6 } },
  { id: 'b_w_tempo', cls: 'warden', name: 'Iron Tempo', desc: '+12% attack speed, +5% crit', mods: { atkSpeedPct: 0.12, critPct: 0.05 } },
  { id: 'b_w_jugg', cls: 'warden', name: 'Juggernaut', desc: '+10% damage reduction, +8% move speed', mods: { dr: 0.10, moveSpeedPct: 0.08 } },
  { id: 'b_e_pyre', cls: 'emberwright', name: 'Pyre', desc: '+20% fire damage, +8% crit damage', mods: { firePct: 0.20, critDmg: 0.25 } },
  { id: 'b_e_well', cls: 'emberwright', name: 'Deep Well', desc: '+25% mana, +8% cooldown reduction', mods: { mpPct: 0.25, cdrPct: 0.08 } },
  { id: 'b_e_soul', cls: 'emberwright', name: 'Soulfeed', desc: '+5% life steal, +10% damage', mods: { lifeSteal: 0.05, dmgPct: 0.10 } },
  { id: 'b_e_wind', cls: 'emberwright', name: 'Cinder Step', desc: '+12% move speed, +10% cast speed', mods: { moveSpeedPct: 0.12, cdrPct: 0.05 } },
  { id: 'b_n_venom', cls: 'nightblade', name: 'Creeping Venom', desc: '+18% shadow damage, poison lasts 3s longer', mods: { shadowPct: 0.18 } },
  { id: 'b_n_edge', cls: 'nightblade', name: 'Whetted Edge', desc: '+12% attack speed, +8% crit', mods: { atkSpeedPct: 0.12, critPct: 0.08 } },
  { id: 'b_n_shade', cls: 'nightblade', name: 'Second Shade', desc: '+15% evasion chance, +8% max health', mods: { evasion: 0.08, hpPct: 0.15 } },
  { id: 'b_n_hunt', cls: 'nightblade', name: 'The Hunt', desc: '+14% damage, +15% experience', mods: { dmgPct: 0.14, xpPct: 0.15 } },
  { id: 'b_any_ward', cls: 'any', name: 'Ashen Ward', desc: '+8% damage reduction, +4 armor', mods: { dr: 0.08, armorFlat: 4 } },
  { id: 'b_any_greed', cls: 'any', name: 'Gravedigger', desc: '+20% gold, +10% experience', mods: { goldPct: 0.20, xpPct: 0.10 } },
  { id: 'b_any_vit', cls: 'any', name: 'Deep Breath', desc: '+12% max health, +2 health per second', mods: { hpPct: 0.12, regen: 2 } },
];
export const BOON_MAP: Record<string, BoonDef> = Object.fromEntries(BOONS.map(b => [b.id, b]));

// ---------------------------------------------------------------- monsters

export type AggroKind = 'melee' | 'ranged' | 'charger' | 'caster' | 'swarm' | 'boss';

export interface MonsterDef {
  id: string; name: string; area: AreaId; level: number;
  hp: number; dmg: number; speed: number; armor: number;
  aggro: number; atkRange: number; atkCd: number; xp: number;
  kind: AggroKind; packChance?: number; packSize?: number; leader?: boolean;
  scale: number; color: string; color2: string;
  fx: string; sfx: string; desc: string;
  boss?: boolean; phases?: number;
  drops?: { gold: [number, number]; itemChance: number; potionChance: number };
  telegraph?: number; // seconds of wind-up before an attack lands
}

export const MONSTERS: MonsterDef[] = [
  // --- Ashen Fields ---
  { id: 'husk', name: 'Rustling Husk', area: 'fields', level: 1, hp: 42, dmg: 6, speed: 2.6, armor: 0,
    aggro: 6, atkRange: 1.5, atkCd: 1.6, xp: 9, kind: 'melee', packChance: 0.45, packSize: 3,
    scale: 1.0, color: '#8a7f6a', color2: '#4a4438', fx: 'claw', sfx: 'growl',
    desc: 'A walking bundle of old clothes and older teeth.', drops: { gold: [1, 4], itemChance: 0.10, potionChance: 0.10 } },
  { id: 'crawler', name: 'Thorn Crawler', area: 'fields', level: 2, hp: 30, dmg: 5, speed: 4.4, armor: 0,
    aggro: 7, atkRange: 1.3, atkCd: 1.0, xp: 10, kind: 'swarm', packChance: 0.6, packSize: 5,
    scale: 0.7, color: '#5f7a3a', color2: '#2f3d1c', fx: 'claw', sfx: 'skitter',
    desc: 'Fast, weak, and never alone.', drops: { gold: [1, 3], itemChance: 0.08, potionChance: 0.12 } },
  { id: 'toad', name: 'Bog Toad', area: 'fields', level: 3, hp: 55, dmg: 8, speed: 2.0, armor: 2,
    aggro: 9, atkRange: 8, atkCd: 2.2, xp: 14, kind: 'ranged',
    scale: 0.9, color: '#6b8f5e', color2: '#3b5230', fx: 'spit', sfx: 'spit',
    desc: 'Spits acid from a distance. Keep moving.', drops: { gold: [2, 6], itemChance: 0.14, potionChance: 0.10 } },
  { id: 'boar', name: 'Ashen Boar', area: 'fields', level: 4, hp: 90, dmg: 12, speed: 3.2, armor: 4,
    aggro: 7, atkRange: 1.6, atkCd: 2.0, xp: 20, kind: 'charger', telegraph: 0.7,
    scale: 1.15, color: '#7a6248', color2: '#3d2f22', fx: 'charge', sfx: 'boar',
    desc: 'Winds up, then charges in a straight line. Sidestep it.', drops: { gold: [3, 8], itemChance: 0.18, potionChance: 0.12 } },
  { id: 'wolf', name: 'Dire Wolf', area: 'fields', level: 3, hp: 60, dmg: 9, speed: 4.0, armor: 1,
    aggro: 8, atkRange: 1.5, atkCd: 1.2, xp: 15, kind: 'melee', packChance: 0.7, packSize: 4,
    scale: 1.0, color: '#9aa0a8', color2: '#4c5259', fx: 'claw', sfx: 'howl',
    desc: 'Hunts in packs with a leader that buffs them.', drops: { gold: [2, 7], itemChance: 0.16, potionChance: 0.10 } },
  { id: 'wolf_alpha', name: 'Wolf Alpha', area: 'fields', level: 6, hp: 220, dmg: 16, speed: 4.2, armor: 6,
    aggro: 10, atkRange: 1.8, atkCd: 1.3, xp: 70, kind: 'melee', leader: true,
    scale: 1.5, color: '#d8dee6', color2: '#6a737d', fx: 'claw', sfx: 'howl',
    desc: 'Pack leader. Nearby wolves hit harder while it lives.', drops: { gold: [12, 25], itemChance: 0.85, potionChance: 0.5 } },

  // --- Sunken Hollow ---
  { id: 'sentry', name: 'Bone Sentry', area: 'hollow', level: 7, hp: 95, dmg: 13, speed: 2.2, armor: 6,
    aggro: 10, atkRange: 11, atkCd: 2.0, xp: 26, kind: 'ranged',
    scale: 1.05, color: '#d9d2c2', color2: '#6d6656', fx: 'arrow', sfx: 'bow',
    desc: 'Still guarding a wall that fell a hundred years ago.', drops: { gold: [5, 12], itemChance: 0.22, potionChance: 0.14 } },
  { id: 'rot', name: 'Grave Rot', area: 'hollow', level: 8, hp: 180, dmg: 15, speed: 1.8, armor: 10,
    aggro: 6, atkRange: 1.7, atkCd: 2.2, xp: 34, kind: 'melee',
    scale: 1.25, color: '#5c6b46', color2: '#2c3521', fx: 'claw', sfx: 'groan',
    desc: 'Slow, heavily armoured, hits like a door.', drops: { gold: [6, 14], itemChance: 0.24, potionChance: 0.16 } },
  { id: 'leech', name: 'Cave Leech', area: 'hollow', level: 8, hp: 70, dmg: 11, speed: 4.6, armor: 2,
    aggro: 9, atkRange: 1.3, atkCd: 0.9, xp: 28, kind: 'melee', packChance: 0.5, packSize: 4,
    scale: 0.8, color: '#7d4a63', color2: '#3a2130', fx: 'bite', sfx: 'squish',
    desc: 'Fast and drains life with every bite.', drops: { gold: [4, 10], itemChance: 0.20, potionChance: 0.20 } },
  { id: 'wraith', name: 'Hollow Wraith', area: 'hollow', level: 10, hp: 120, dmg: 20, speed: 3.6, armor: 3,
    aggro: 11, atkRange: 6, atkCd: 1.8, xp: 46, kind: 'caster',
    scale: 1.1, color: '#8fb6d9', color2: '#33506b', fx: 'wraith', sfx: 'wail',
    desc: 'Phases through stone. Hard to hit, hurts a lot.', drops: { gold: [8, 18], itemChance: 0.30, potionChance: 0.18 } },
  { id: 'crypt_warden', name: 'Crypt Warden', area: 'hollow', level: 12, hp: 420, dmg: 24, speed: 2.4, armor: 14,
    aggro: 9, atkRange: 2.0, atkCd: 1.9, xp: 130, kind: 'melee', leader: true, telegraph: 0.6,
    scale: 1.6, color: '#b9a86a', color2: '#5a4f28', fx: 'smash', sfx: 'smash',
    desc: 'Keeper of the deep crypt. Leads the sentries and shrugs off arrows.', drops: { gold: [30, 60], itemChance: 1.0, potionChance: 0.8 } },

  // --- Cinder Wastes ---
  { id: 'wisp', name: 'Ash Wisp', area: 'wastes', level: 13, hp: 85, dmg: 16, speed: 5.0, armor: 0,
    aggro: 12, atkRange: 1.4, atkCd: 1.1, xp: 44, kind: 'swarm', packChance: 0.55, packSize: 5,
    scale: 0.75, color: '#ffb35c', color2: '#a34b12', fx: 'zap', sfx: 'zap',
    desc: 'Erratic, fast, explodes when it dies.', drops: { gold: [6, 14], itemChance: 0.24, potionChance: 0.14 } },
  { id: 'golem', name: 'Ember Golem', area: 'wastes', level: 15, hp: 320, dmg: 26, speed: 1.9, armor: 20,
    aggro: 7, atkRange: 2.0, atkCd: 2.4, xp: 78, kind: 'melee',
    scale: 1.5, color: '#8c4a2f', color2: '#3a1c10', fx: 'smash', sfx: 'golem',
    desc: 'Walking slag. Very armoured - burn it or bleed it.', drops: { gold: [14, 30], itemChance: 0.34, potionChance: 0.2 } },
  { id: 'brute', name: 'Slag Brute', area: 'wastes', level: 16, hp: 260, dmg: 30, speed: 3.0, armor: 10,
    aggro: 9, atkRange: 1.8, atkCd: 2.0, xp: 86, kind: 'charger', telegraph: 0.8,
    scale: 1.45, color: '#a35a34', color2: '#4a2413', fx: 'charge', sfx: 'boar',
    desc: 'Charges across the wastes. The wind-up is your warning.', drops: { gold: [12, 28], itemChance: 0.32, potionChance: 0.2 } },
  { id: 'cinderbat', name: 'Cinder Bat', area: 'wastes', level: 14, hp: 60, dmg: 14, speed: 5.2, armor: 0,
    aggro: 10, atkRange: 1.2, atkCd: 0.8, xp: 38, kind: 'swarm', packChance: 0.6, packSize: 6,
    scale: 0.6, color: '#c25a3c', color2: '#5c2415', fx: 'bite', sfx: 'screech',
    desc: 'Swarm flier. Kite them or burn them.', drops: { gold: [5, 12], itemChance: 0.20, potionChance: 0.16 } },
  { id: 'magma_hound', name: 'Magma Hound', area: 'wastes', level: 17, hp: 200, dmg: 28, speed: 4.4, armor: 8,
    aggro: 11, atkRange: 1.6, atkCd: 1.2, xp: 92, kind: 'melee', packChance: 0.4, packSize: 3,
    scale: 1.2, color: '#e0662c', color2: '#6b2408', fx: 'firebreath', sfx: 'howl',
    desc: 'Runs in packs and leaves fire where it runs.', drops: { gold: [12, 26], itemChance: 0.34, potionChance: 0.2 } },

  // --- Boss ---
  { id: 'hollow_king', name: 'The Hollow King', area: 'throne', level: 20, hp: 5200, dmg: 42, speed: 3.0, armor: 18,
    aggro: 16, atkRange: 3.0, atkCd: 1.7, xp: 2200, kind: 'boss', boss: true, phases: 3,
    scale: 2.6, color: '#c9b26a', color2: '#2a2438', fx: 'royal', sfx: 'king',
    desc: 'He remembers every group that ever tried him.',
    telegraph: 0.9, drops: { gold: [400, 900], itemChance: 1.0, potionChance: 1.0 } },
  { id: 'king_guard', name: 'Hollow Guard', area: 'throne', level: 18, hp: 300, dmg: 30, speed: 3.2, armor: 12,
    aggro: 12, atkRange: 1.8, atkCd: 1.4, xp: 120, kind: 'melee',
    scale: 1.3, color: '#a89a63', color2: '#3b3423', fx: 'smash', sfx: 'groan',
    desc: 'Summoned by the King in his third phase.', drops: { gold: [10, 24], itemChance: 0.4, potionChance: 0.3 } },
];
export const MONSTER_MAP: Record<string, MonsterDef> = Object.fromEntries(MONSTERS.map(m => [m.id, m]));

// ---------------------------------------------------------------- areas

export interface PortalDef { id: string; to: AreaId; x: number; y: number; label: string; level?: number; }
export interface AreaDef {
  id: AreaId; name: string; sub: string; minLevel: number; w: number; h: number;
  ground: string; ground2: string; fog: string; light: string; ambient: string;
  props: { type: string; count: number; scale?: number }[];
  spawns: { id: string; count: number; x: number; y: number; r: number }[];
  portals: PortalDef[];
  boss?: string;
  music?: string;
}

export const AREAS: Record<AreaId, AreaDef> = {
  town: {
    id: 'town', name: 'Emberhold', sub: 'the last town before the ash', minLevel: 0, w: 46, h: 46,
    ground: '#4a4034', ground2: '#5c5040', fog: '#1a1410', light: '#ffcf9a', ambient: '#2a2018',
    props: [
      { type: 'house', count: 14 }, { type: 'lamp', count: 10 }, { type: 'tree', count: 16 },
      { type: 'well', count: 2 }, { type: 'banner', count: 8 }, { type: 'crate', count: 20 },
      { type: 'barrel', count: 16 }, { type: 'rock', count: 10 }, { type: 'grass', count: 60 },
    ],
    spawns: [], portals: [{ id: 'gate', to: 'fields', x: 0, y: 20, label: 'North Gate' }],
  },
  fields: {
    id: 'fields', name: 'Ashen Fields', sub: 'where the road gives up', minLevel: 1, w: 90, h: 90,
    ground: '#4d4a33', ground2: '#5e5a3c', fog: '#221f16', light: '#e8c98a', ambient: '#2b2a1c',
    props: [
      { type: 'tree', count: 40 }, { type: 'rock', count: 40 }, { type: 'grass', count: 220 },
      { type: 'deadtree', count: 26 }, { type: 'ruin', count: 10 }, { type: 'bone', count: 24 },
    ],
    spawns: [
      { id: 'husk', count: 14, x: 0, y: -14, r: 14 },
      { id: 'crawler', count: 12, x: 18, y: -20, r: 14 },
      { id: 'wolf', count: 8, x: -22, y: -24, r: 14 },
      { id: 'toad', count: 8, x: 26, y: 8, r: 12 },
      { id: 'boar', count: 7, x: -26, y: 10, r: 14 },
      { id: 'wolf_alpha', count: 2, x: -22, y: -24, r: 10 },
    ],
    portals: [
      { id: 'back', to: 'town', x: 0, y: 42, label: 'Emberhold' },
      { id: 'toHollow', to: 'hollow', x: 40, y: -36, label: 'Sunken Hollow', level: 5 },
    ],
  },
  hollow: {
    id: 'hollow', name: 'Sunken Hollow', sub: 'a crypt with the roof taken off', minLevel: 5, w: 90, h: 90,
    ground: '#3a3a42', ground2: '#484852', fog: '#14141a', light: '#9ab6d8', ambient: '#1b1c24',
    props: [
      { type: 'pillar', count: 30 }, { type: 'ruin', count: 24 }, { type: 'bone', count: 60 },
      { type: 'crystal', count: 26 }, { type: 'rock', count: 30 }, { type: 'grave', count: 20 },
    ],
    spawns: [
      { id: 'sentry', count: 12, x: -18, y: -18, r: 16 },
      { id: 'rot', count: 10, x: 20, y: -22, r: 16 },
      { id: 'leech', count: 12, x: 0, y: 20, r: 18 },
      { id: 'wraith', count: 8, x: -28, y: 14, r: 16 },
      { id: 'crypt_warden', count: 2, x: 24, y: 24, r: 10 },
    ],
    portals: [
      { id: 'back', to: 'fields', x: -40, y: 36, label: 'Ashen Fields' },
      { id: 'toWastes', to: 'wastes', x: 40, y: -38, label: 'Cinder Wastes', level: 12 },
    ],
  },
  wastes: {
    id: 'wastes', name: 'Cinder Wastes', sub: 'the ground still remembers burning', minLevel: 12, w: 96, h: 96,
    ground: '#4a2c22', ground2: '#5e382a', fog: '#1c0f0a', light: '#ff9a5c', ambient: '#2a140c',
    props: [
      { type: 'deadtree', count: 24 }, { type: 'rock', count: 50 }, { type: 'lava', count: 22 },
      { type: 'obelisk', count: 12 }, { type: 'bone', count: 30 }, { type: 'ember', count: 80 },
    ],
    spawns: [
      { id: 'wisp', count: 14, x: -20, y: -20, r: 18 },
      { id: 'cinderbat', count: 12, x: 22, y: -18, r: 16 },
      { id: 'golem', count: 9, x: 0, y: 22, r: 16 },
      { id: 'brute', count: 8, x: -28, y: 16, r: 16 },
      { id: 'magma_hound', count: 8, x: 26, y: 24, r: 16 },
    ],
    portals: [
      { id: 'back', to: 'hollow', x: -42, y: 38, label: 'Sunken Hollow' },
      { id: 'throne', to: 'throne', x: 44, y: -40, label: 'The Hollow Throne', level: 18 },
    ],
  },
  throne: {
    id: 'throne', name: 'The Hollow Throne', sub: 'he is still holding court', minLevel: 18, w: 60, h: 60,
    ground: '#2e2a33', ground2: '#3a3440', fog: '#0d0b12', light: '#d8c88a', ambient: '#191522',
    props: [
      { type: 'pillar', count: 18 }, { type: 'throne', count: 1 }, { type: 'bone', count: 40 },
      { type: 'crystal', count: 14 }, { type: 'brazier', count: 10 },
    ],
    spawns: [], boss: 'hollow_king',
    portals: [{ id: 'back', to: 'wastes', x: -26, y: 26, label: 'Cinder Wastes' }],
  },
};

// ---------------------------------------------------------------- loot

export const RARITY: Record<Rarity, { name: string; color: string; affixes: number; mult: number; weight: number }> = {
  common: { name: 'Common', color: '#c9c9c9', affixes: 1, mult: 1.0, weight: 46 },
  uncommon: { name: 'Uncommon', color: '#5ad46a', affixes: 2, mult: 1.25, weight: 30 },
  rare: { name: 'Rare', color: '#4aa8ff', affixes: 3, mult: 1.6, weight: 16 },
  epic: { name: 'Epic', color: '#c07bff', affixes: 4, mult: 2.1, weight: 6.5 },
  legendary: { name: 'Legendary', color: '#ff9a2e', affixes: 5, mult: 2.9, weight: 1.5 },
};

export const SLOTS: Slot[] = ['weapon', 'offhand', 'helm', 'chest', 'boots', 'ring', 'amulet'];

export interface BaseDef { slot: Slot; name: string; weapon?: string; armor: number; dmg?: [number, number]; atk?: number; level: number; }
export const BASES: BaseDef[] = [
  // weapons
  { slot: 'weapon', name: 'Rusted Sword', weapon: 'sword', armor: 0, dmg: [6, 10], atk: 1.1, level: 1 },
  { slot: 'weapon', name: 'Ashwood Staff', weapon: 'staff', armor: 0, dmg: [8, 12], atk: 0.95, level: 1 },
  { slot: 'weapon', name: 'Notched Daggers', weapon: 'dagger', armor: 0, dmg: [5, 8], atk: 1.5, level: 1 },
  { slot: 'weapon', name: 'Iron Greatsword', weapon: 'sword', armor: 0, dmg: [11, 17], atk: 1.0, level: 6 },
  { slot: 'weapon', name: 'Emberglass Staff', weapon: 'staff', armor: 0, dmg: [14, 20], atk: 0.9, level: 10 },
  { slot: 'weapon', name: 'Whisperblades', weapon: 'dagger', armor: 0, dmg: [9, 13], atk: 1.7, level: 12 },
  { slot: 'weapon', name: 'Kingsplitter', weapon: 'sword', armor: 0, dmg: [18, 27], atk: 1.05, level: 18 },
  { slot: 'weapon', name: 'Pyreglass Rod', weapon: 'staff', armor: 0, dmg: [21, 30], atk: 0.92, level: 18 },
  { slot: 'weapon', name: 'Needlefangs', weapon: 'dagger', armor: 0, dmg: [13, 18], atk: 1.9, level: 18 },
  // offhand
  { slot: 'offhand', name: 'Buckler', armor: 5, level: 1 },
  { slot: 'offhand', name: 'Tower Shield', armor: 11, level: 8 },
  { slot: 'offhand', name: 'Bone Codex', armor: 2, level: 6 },
  { slot: 'offhand', name: 'Ash Lantern', armor: 3, level: 12 },
  // armour
  { slot: 'helm', name: 'Leather Cap', armor: 3, level: 1 },
  { slot: 'helm', name: 'Iron Helm', armor: 7, level: 6 },
  { slot: 'helm', name: 'Cinder Crown', armor: 12, level: 14 },
  { slot: 'chest', name: 'Padded Tunic', armor: 6, level: 1 },
  { slot: 'chest', name: 'Chainmail', armor: 13, level: 6 },
  { slot: 'chest', name: 'Emberplate', armor: 22, level: 14 },
  { slot: 'boots', name: 'Wrapped Boots', armor: 2, level: 1 },
  { slot: 'boots', name: 'Striders', armor: 5, level: 8 },
  { slot: 'boots', name: 'Cinderwalkers', armor: 9, level: 15 },
  // jewellery
  { slot: 'ring', name: 'Copper Ring', armor: 0, level: 1 },
  { slot: 'ring', name: 'Signet of Ash', armor: 1, level: 8 },
  { slot: 'amulet', name: 'Bone Charm', armor: 1, level: 1 },
  { slot: 'amulet', name: 'Hollow Pendant', armor: 2, level: 10 },
];

export type StatId =
  | 'dmgFlat' | 'dmgPct' | 'atkSpeedPct' | 'critPct' | 'critDmg' | 'hpFlat' | 'hpPct'
  | 'armorFlat' | 'mpFlat' | 'moveSpeedPct' | 'lifeSteal' | 'cdrPct' | 'regen'
  | 'firePct' | 'frostPct' | 'shadowPct' | 'xpPct' | 'goldPct' | 'thorns';

export interface AffixDef { stat: StatId; name: string; min: number; max: number; perLevel: number; }
export const AFFIXES: AffixDef[] = [
  { stat: 'dmgFlat', name: 'Sharpened', min: 1, max: 3, perLevel: 0.55 },
  { stat: 'dmgPct', name: 'Keen', min: 4, max: 9, perLevel: 0.25 },
  { stat: 'atkSpeedPct', name: 'Swift', min: 4, max: 10, perLevel: 0.15 },
  { stat: 'critPct', name: 'Precise', min: 2, max: 6, perLevel: 0.12 },
  { stat: 'critDmg', name: 'Brutal', min: 8, max: 18, perLevel: 0.3 },
  { stat: 'hpFlat', name: 'Sturdy', min: 6, max: 16, perLevel: 1.6 },
  { stat: 'hpPct', name: 'Vigorous', min: 4, max: 9, perLevel: 0.2 },
  { stat: 'armorFlat', name: 'Plate', min: 2, max: 6, perLevel: 0.35 },
  { stat: 'mpFlat', name: 'Deep', min: 8, max: 20, perLevel: 1.1 },
  { stat: 'moveSpeedPct', name: 'Fleet', min: 3, max: 8, perLevel: 0.1 },
  { stat: 'lifeSteal', name: 'Vampiric', min: 1, max: 3, perLevel: 0.06 },
  { stat: 'cdrPct', name: 'Channeling', min: 3, max: 8, perLevel: 0.14 },
  { stat: 'regen', name: 'Mending', min: 1, max: 3, perLevel: 0.12 },
  { stat: 'firePct', name: 'Blazing', min: 4, max: 10, perLevel: 0.2 },
  { stat: 'frostPct', name: 'Frostborn', min: 4, max: 10, perLevel: 0.2 },
  { stat: 'shadowPct', name: 'Umbral', min: 4, max: 10, perLevel: 0.2 },
  { stat: 'xpPct', name: 'Learned', min: 3, max: 8, perLevel: 0.12 },
  { stat: 'goldPct', name: 'Greedy', min: 5, max: 14, perLevel: 0.2 },
  { stat: 'thorns', name: 'Barbed', min: 2, max: 6, perLevel: 0.25 },
];
export const AFFIX_MAP: Record<string, AffixDef> = Object.fromEntries(AFFIXES.map(a => [a.stat, a]));

export const LEGENDARY_SPECIALS: { id: string; name: string; desc: string; mods: Partial<Mods> }[] = [
  { id: 'ls_cinder', name: 'Cinderheart', desc: 'Your burns deal 40% more damage', mods: { firePct: 0.4 } },
  { id: 'ls_king', name: 'Kingsorrow', desc: '+15% damage against bosses', mods: { dmgPct: 0.08 } },
  { id: 'ls_quicksilver', name: 'Quicksilver', desc: '+18% move speed, +10% attack speed', mods: { moveSpeedPct: 0.18, atkSpeedPct: 0.10 } },
  { id: 'ls_embercrown', name: 'Embercrown', desc: '+25% max health, regenerate 6/s', mods: { hpPct: 0.25, regen: 6 } },
  { id: 'ls_nightfall', name: 'Nightfall', desc: '+12% crit chance, +40% crit damage', mods: { critPct: 0.12, critDmg: 0.4 } },
];

export const VENDORS = [
  { id: 'smith', name: 'Hask the Smith', x: -8, y: -6, kind: 'buy', label: 'Weapons & Armour' },
  { id: 'alch', name: 'Mora the Apothecary', x: 8, y: -6, kind: 'potion', label: 'Potions' },
  { id: 'bank', name: 'Old Renn, Broker', x: 0, y: -10, kind: 'sell', label: 'Buy & Sell' },
];

export const POTION = { id: 'potion', name: 'Ember Draught', heal: 0.45, cd: 6, gold: 25 };

export interface AffixInst { stat: StatId; name: string; val: number; }
export interface ItemInst {
  uid: number;
  base: string;          // BaseDef.name
  slot: Slot;
  rarity: Rarity;
  ilvl: number;
  armor: number;
  dmg?: [number, number];
  atk?: number;
  weapon?: string;       // sword | staff | dagger
  affixes: AffixInst[];
  special?: string;      // legendary special id
  name: string;
  gold: number;          // sell value
  cls?: ClassId;         // class restriction for weapons
}

export const XP_TABLE = (level: number) => Math.floor(60 * Math.pow(level, 1.75) + 40 * level);
export const MAX_LEVEL = 20;
export const TICK = 20;           // server sim ticks per second
export const SNAP_HZ = 15;        // snapshots per second
export const RESEND_MS = 66;