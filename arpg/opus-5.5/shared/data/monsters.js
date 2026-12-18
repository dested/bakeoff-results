// Monster definitions. hp/dmg are at level 1 and scale with monster level.
// ai: behaviour id implemented in server/ai.js
export const MONSTERS = {
  husk: { name: 'Ash Husk', hp: 24, dmg: 5, speed: 2.3, radius: 0.5, ai: 'melee', xp: 1,
    atk: { range: 1.5, windup: 0.5, cd: 1.5, fx: 'm_claw', sfx: 'husk_aggro' }, gloam: true,
    tip: 'Slow and stupid, but they come in numbers.' },
  crow: { name: 'Carrion Crow', hp: 11, dmg: 3, speed: 6.0, radius: 0.35, ai: 'swarm', xp: 0.5, fly: true,
    atk: { range: 1.3, windup: 0.25, cd: 1.0, fx: 'm_peck', sfx: 'crow_caw' },
    tip: 'Fast and erratic. Area attacks shred the flock.' },
  strawman: { name: 'Strawman', hp: 38, dmg: 9, speed: 3.2, radius: 0.5, ai: 'leaper', xp: 1.5,
    atk: { range: 1.6, windup: 0.4, cd: 1.6, fx: 'm_claw', sfx: 'strawman_laugh' }, leap: { range: 9, windup: 0.7, radius: 2.2, cd: 6 },
    resist: { fire: -0.5 }, tip: 'Stands still until you get close. Watch for the leap — step out of the circle. Burns well.' },
  harvester: { name: 'Harvester', hp: 100, dmg: 15, speed: 2.6, radius: 0.8, ai: 'brute', xp: 4, scale: 1.25,
    atk: { range: 1.8, windup: 0.5, cd: 1.6, fx: 'm_claw', sfx: 'swing' }, sweep: { range: 4.2, arc: 2.4, windup: 1.0, cd: 5 },
    tip: 'Its scythe sweep is slow and wide: back off or get behind it.' },

  bloater: { name: 'Bloater', hp: 60, dmg: 10, speed: 1.7, radius: 0.7, ai: 'bloater', xp: 1.6, gloam: true,
    atk: { range: 1.6, windup: 0.6, cd: 1.8, fx: 'm_claw', sfx: 'bloater_pop' }, burst: { radius: 2.8, delay: 0.9, dmg: 2.2, pool: 5 },
    tip: 'Bursts into poison when it dies. Kill it from range or step away.' },
  wisp: { name: 'Mire Wisp', hp: 30, dmg: 9, speed: 3.4, radius: 0.4, ai: 'wisp', xp: 1.4, fly: true, gloam: true,
    atk: { range: 11, windup: 0.5, cd: 2.4, proj: 'wisporb', projSpeed: 5.5, fx: 'm_hex', sfx: 'wisp_whisper' },
    resist: { poison: 0.75 }, tip: 'Blinks away when you close in. Its orbs are slow — keep moving.' },
  hag: { name: 'Mire Hag', hp: 70, dmg: 8, speed: 2.6, radius: 0.5, ai: 'healer', xp: 3,
    atk: { range: 10, windup: 0.6, cd: 2.8, proj: 'hex', projSpeed: 9, fx: 'm_hex', sfx: 'hag_cackle', slow: 0.35 },
    heal: { range: 9, amount: 0.25, cd: 4 },
    tip: 'Heals her pack and hexes you. Kill her first.' },
  lurker: { name: 'Lurker', hp: 75, dmg: 16, speed: 3.6, radius: 0.6, ai: 'burrower', xp: 2,
    atk: { range: 1.8, windup: 0.45, cd: 1.6, fx: 'm_claw', sfx: 'lurker_emerge' }, emerge: { radius: 2.2, windup: 1.0, cd: 7 },
    tip: 'Moves underground and erupts beneath you. Keep moving when the ground cracks.' },

  imp: { name: 'Cinder Imp', hp: 46, dmg: 12, speed: 4.2, radius: 0.4, ai: 'ranged', xp: 1.6,
    atk: { range: 10, windup: 0.4, cd: 1.6, proj: 'firebolt', projSpeed: 13, fx: 'm_hex', sfx: 'imp_screech', dmgType: 'fire' },
    resist: { fire: 0.75, frost: -0.3 }, tip: 'Keeps its distance and throws fire. Corner it, or out-range it.' },
  golem: { name: 'Kiln Golem', hp: 240, dmg: 26, speed: 2.0, radius: 1.0, ai: 'charger', xp: 5, scale: 1.2, armor: 0.5,
    atk: { range: 2.0, windup: 0.7, cd: 2.2, fx: 'm_smash', sfx: 'golem_smash' }, charge: { range: 12, windup: 1.1, speed: 15, width: 1.8, cd: 6 },
    resist: { fire: 0.6 }, tip: 'Armoured: physical hits do half. Sidestep its charge — it staggers if it hits a wall.' },
  knight: { name: 'Ember Knight', hp: 150, dmg: 20, speed: 2.8, radius: 0.6, ai: 'knight', xp: 3.5, frontBlock: 0.85,
    atk: { range: 1.9, windup: 0.55, cd: 1.7, fx: 'm_shieldslam', sfx: 'knight_clang' },
    tip: 'Its tower shield blocks most damage from the front. Flank it, pierce it, or bring a friend.' },
  cocoon: { name: 'Ash Cocoon', hp: 110, dmg: 0, speed: 0, radius: 0.8, ai: 'spawner', xp: 2.5, gloam: true,
    spawn: { kind: 'moth', cd: 4.5, max: 5 }, resist: { fire: -0.5 },
    tip: 'Keeps birthing moths until destroyed.' },
  moth: { name: 'Ash Moth', hp: 16, dmg: 6, speed: 5.2, radius: 0.35, ai: 'swarm', xp: 0.4, fly: true, gloam: true,
    atk: { range: 1.3, windup: 0.3, cd: 1.1, fx: 'm_peck', sfx: 'moth_flutter' },
    tip: 'Drawn to light. Weak alone.' },

  matriarch: { name: 'The Pale Matriarch', hp: 2600, dmg: 22, speed: 3.0, radius: 2.2, ai: 'boss', xp: 60, boss: true, gloam: true,
    atk: { range: 3.6, windup: 0.6, cd: 1.8, fx: 'm_claw', sfx: 'moth_flutter' },
    resist: { poison: 0.3 }, tip: 'She eats light. When the braziers die, relight them — or the dark eats you.' },
};

// Zone monster rosters: [kind, weight]
export const ZONE_ROSTER = {
  fields: { level: [1, 4], packs: [['husk', 5], ['crow', 2], ['strawman', 2]], leader: ['harvester', 'husk', 'strawman'], extra: [['harvester', 1]] },
  mire: { level: [4, 8], packs: [['bloater', 3], ['wisp', 2], ['lurker', 2], ['husk', 2]], leader: ['hag', 'lurker', 'bloater'], extra: [['hag', 2]] },
  vaults: { level: [8, 12], packs: [['imp', 3], ['knight', 2], ['golem', 1], ['cocoon', 1]], leader: ['knight', 'golem', 'imp'], extra: [['moth', 1]] },
  cathedral: { level: [12, 12], packs: [['moth', 2], ['cocoon', 1]], leader: ['knight'], extra: [] },
};

// Leader affixes (champion modifiers)
export const LEADER_MODS = {
  fiery: { name: 'Fire-Touched', color: 0xff6a1a, desc: 'adds fire damage, burns' },
  frost: { name: 'Frostbound', color: 0x7fc8ff, desc: 'attacks slow' },
  swift: { name: 'Swift', color: 0xd8ff6a, desc: 'moves and attacks faster' },
  stone: { name: 'Stoneskin', color: 0xb0a090, desc: 'takes 40% less damage' },
  vamp: { name: 'Bloodthirsty', color: 0xff3050, desc: 'heals on hit' },
  aura: { name: 'Rallying', color: 0xffc040, desc: 'pack deals more damage' },
};

export const LEADER_NAMES_A = ['Grist', 'Mor', 'Vex', 'Hollow', 'Ash', 'Cinder', 'Pale', 'Rot', 'Gloam', 'Wither', 'Bram', 'Sorrow', 'Kettle', 'Mire', 'Old'];
export const LEADER_NAMES_B = ['maw', 'tooth', 'grin', 'wick', 'hide', 'thorn', 'bone', 'gut', 'eye', 'fang', 'jaw', 'claw', 'skull', 'heart', 'mother'];

export function monsterHp(def, level) { return Math.round(def.hp * (1 + 0.34 * (level - 1))); }
export function monsterDmg(def, level) { return def.dmg * (1 + 0.21 * (level - 1)); }
export function monsterXp(def, level) { return Math.round((8 + level * 4.2) * def.xp); }
