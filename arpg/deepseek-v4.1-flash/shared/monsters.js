export const MONSTERS = {
  bog_skitter: {
    id: 'bog_skitter', name: 'Bog Skitter', level: 2, hp: 44, dmg: 7, speed: 172, radius: 19, attackRange: 48,
    attackCd: 1.0, aggro: 310, xp: 26, gold: [2, 6], scale: 0.82, ai: 'skitter', dr: 0, drop: 0.62,
    desc: 'They come in a scuttling wave. Fast, fragile, and fond of surrounding lone travellers.'
  },
  sporeling: {
    id: 'sporeling', name: 'Sporeling', level: 2, hp: 52, dmg: 9, speed: 116, radius: 22, attackRange: 300,
    attackCd: 2.4, aggro: 370, xp: 30, gold: [3, 7], scale: 0.92, ai: 'sporeling', dr: 0.04, drop: 0.62,
    desc: 'Keeps its distance and lobs choking spores. Close the gap or break line of sight.'
  },
  mire_thrall: {
    id: 'mire_thrall', name: 'Mire Thrall', level: 3, hp: 108, dmg: 16, speed: 100, radius: 28, attackRange: 70,
    attackCd: 2.3, aggro: 330, xp: 38, gold: [4, 10], scale: 1.1, ai: 'thrall', dr: 0.16, drop: 0.65,
    desc: 'A lumbering bog-brute. Its overhead slam is telegraphed on the ground, and it rages when wounded.'
  },
  fen_stalker: {
    id: 'fen_stalker', name: 'Fen Stalker', level: 2, hp: 64, dmg: 11, speed: 190, radius: 22, attackRange: 58,
    attackCd: 2.0, aggro: 370, xp: 34, gold: [3, 8], scale: 0.92, ai: 'stalker', dr: 0.05, drop: 0.62,
    desc: 'Circles you like a patient hunter, then pounces along a marked line. Sidestep the leap.'
  },
  ashen_hound: {
    id: 'ashen_hound', name: 'Ashen Hound', level: 5, hp: 100, dmg: 15, speed: 210, radius: 24, attackRange: 54,
    attackCd: 1.8, aggro: 390, xp: 68, gold: [7, 14], scale: 0.96, ai: 'hound', dr: 0.08, drop: 0.6,
    desc: 'Charred pack hunters that leap at range and leave bleeding wounds. Never let them flank you.'
  },
  carrion_rook: {
    id: 'carrion_rook', name: 'Carrion Rook', level: 5, hp: 88, dmg: 13, speed: 152, radius: 24, attackRange: 300,
    attackCd: 2.2, aggro: 430, xp: 72, gold: [8, 15], scale: 1.0, ai: 'rook', dr: 0.04, drop: 0.6,
    desc: 'A ragged storm-bird that fans volleys of black feathers and flaps away from melee.'
  },
  wickerman: {
    id: 'wickerman', name: 'Wickerman', level: 6, hp: 190, dmg: 20, speed: 112, radius: 30, attackRange: 78,
    attackCd: 2.6, aggro: 390, xp: 86, gold: [10, 18], scale: 1.2, ai: 'wickerman', dr: 0.18, drop: 0.66,
    desc: 'A burning effigy that lowers its shoulders and charges in a straight line, sowing fire behind it.'
  },
  hollow_reaver: {
    id: 'hollow_reaver', name: 'Hollow Reaver', level: 6, hp: 220, dmg: 24, speed: 105, radius: 30, attackRange: 80,
    attackCd: 2.0, aggro: 370, xp: 96, gold: [12, 20], scale: 1.22, ai: 'reaver', dr: 0.24, projResist: 0.45, drop: 0.7,
    desc: 'A shield-bearing knight with a sweeping cleaver. Its tower shield turns aside most missiles—get behind it or break it in melee.'
  },
  cinder_wraith: {
    id: 'cinder_wraith', name: 'Cinder Wraith', level: 8, hp: 180, dmg: 22, speed: 146, radius: 24, attackRange: 300,
    attackCd: 2.1, aggro: 440, xp: 150, gold: [16, 28], scale: 1.0, ai: 'wraith', dr: 0.08, drop: 0.62,
    desc: 'Blinks around the battlefield and looses fans of ember bolts. Fragile, but hard to pin down.'
  },
  pyre_acolyte: {
    id: 'pyre_acolyte', name: 'Pyre Acolyte', level: 8, hp: 210, dmg: 20, speed: 114, radius: 24, attackRange: 320,
    attackCd: 2.6, aggro: 430, xp: 160, gold: [18, 30], scale: 1.05, ai: 'acolyte', dr: 0.1, drop: 0.66,
    desc: 'A cultist who mends its allies and drops pillars of flame on yours. Kill it first.'
  },
  obsidian_sentinel: {
    id: 'obsidian_sentinel', name: 'Obsidian Sentinel', level: 9, hp: 380, dmg: 26, speed: 108, radius: 32, attackRange: 88,
    attackCd: 2.2, aggro: 410, xp: 185, gold: [20, 34], scale: 1.25, ai: 'sentinel', dr: 0.28, drop: 0.7,
    desc: 'A rune-carved idol that charges a long spear of obsidian light. Dodge sideways, not backwards.'
  },
  magma_golem: {
    id: 'magma_golem', name: 'Magma Golem', level: 9, hp: 460, dmg: 30, speed: 78, radius: 36, attackRange: 80,
    attackCd: 3.0, aggro: 370, xp: 195, gold: [22, 36], scale: 1.42, ai: 'golem', dr: 0.34, drop: 0.72,
    desc: 'A walking furnace. Slow and heavily armored; its molten slam leaves burning ground.'
  },
  gloamroot: {
    id: 'gloamroot', name: 'The Gloamroot', level: 10, hp: 15000, dmg: 26, speed: 82, radius: 78, attackRange: 150,
    attackCd: 3.2, aggro: 560, xp: 1100, gold: [260, 380], scale: 1.0, ai: 'boss', dr: 0.2, drop: 1, boss: true,
    desc: 'The old god of the fen, crowned in lanterns and rot. It fights in three phases: Rootbound, Blight Bloom and the Withering Crown.'
  },
  blight_bloom: {
    id: 'blight_bloom', name: 'Blight Bloom', level: 8, hp: 320, dmg: 0, speed: 0, radius: 34, attackRange: 0,
    attackCd: 99, aggro: 0, xp: 45, gold: [0, 2], scale: 1.0, ai: 'bloom', dr: -0.25, drop: 0.2, add: true,
    desc: 'A pulsing heart of blight. While any Bloom lives, the Gloamroot shrugs off most damage.'
  }
};

export const ZONE_MONSTERS = {
  mirefen: ['bog_skitter', 'sporeling', 'mire_thrall', 'fen_stalker'],
  wolds: ['ashen_hound', 'carrion_rook', 'wickerman', 'hollow_reaver'],
  reach: ['cinder_wraith', 'pyre_acolyte', 'obsidian_sentinel', 'magma_golem'],
  sanctum: ['gloamroot']
};

export const ELITE_PREFIXES = {
  mirefen: ['Elder', 'Gloam-Touched', 'Bog-Chieftain'],
  wolds: ['Cinder-Chief', 'Ashen', 'Dread'],
  reach: ['Pyre-Lord', 'Abyssal', 'Molten'],
  sanctum: ['Elder']
};

export function getMonster(id) {
  return MONSTERS[id];
}
