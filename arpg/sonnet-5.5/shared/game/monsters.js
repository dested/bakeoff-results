// Monster definitions, pack templates, champion affixes and scaling (shared).
import { ZONE } from '../consts.js';

export const monsterHp = (def, lvl) => Math.round(def.hp * (24 + 15 * lvl + 0.55 * lvl * lvl));
export const monsterDmg = (def, lvl) => def.dmg * (4 + 2.6 * lvl);
export const monsterXp = (def, lvl) => Math.max(1, Math.round(def.xp * (7 + 3.4 * lvl)));
export const monsterArmor = (def, lvl) => (def.armor || 0) * (4 + 6 * lvl);

// ability types are interpreted by server/monsters.js
export const MONSTERS = {
  // ------------------------------------ Gloamwood
  jackal: { name: 'Dusk Jackal', family: 'beast', zone: ZONE.GLOAM, hp: 0.75, dmg: 0.45, speed: 5.2, rad: 0.45, aggro: 12, xp: 0.8, ai: 'swarm',
    tip: 'Fast pack animals that circle and bite.', abilities: [{ type: 'melee', cd: 1.0, range: 1.0, windup: 0.3, dmg: 1.0, arc: 140 }] },
  jackal_alpha: { name: 'Howling Alpha', family: 'beast', zone: ZONE.GLOAM, hp: 2.8, dmg: 0.8, speed: 5.5, rad: 0.62, aggro: 14, xp: 3.5, ai: 'melee', leaderOnly: true,
    tip: 'Its howl drives the pack into a frenzy. Kill it first.', abilities: [{ type: 'buff', cd: 14, windup: 1.0, radius: 14, dur: 7, spd: 0.3, dmgUp: 0.25, id: 'howl' }, { type: 'melee', cd: 1.3, range: 1.2, windup: 0.4, dmg: 1.2, arc: 130 }] },
  scarecrow: { name: 'Hollow Scarecrow', family: 'undead', zone: ZONE.GLOAM, hp: 0.9, dmg: 0.9, speed: 3.0, rad: 0.45, aggro: 16, xp: 1.0, ai: 'ranged', kite: [7, 13],
    tip: 'Archer. Keeps its distance — close in or break line of sight.', abilities: [{ type: 'shoot', cd: 2.4, range: 15, windup: 0.85, dmg: 1.0, speed: 14, rad: 0.3, fx: 'arrow', id: 'arrow' }] },
  bloatcap: { name: 'Bloatcap', family: 'plant', zone: ZONE.GLOAM, hp: 1.1, dmg: 0, speed: 2.5, rad: 0.7, aggro: 12, xp: 1.0, ai: 'bomber',
    tip: 'Swells and bursts. Kill it from range, or step back.', abilities: [{ type: 'explode', range: 2.4, windup: 1.25, dmg: 2.4, radius: 3.8, id: 'burst' }], deathExplode: { windup: 0.9, dmg: 1.6, radius: 3.4 } },
  moss_troll: { name: 'Barrow Brute', family: 'beast', zone: ZONE.GLOAM, hp: 5.0, dmg: 1.5, speed: 2.7, rad: 1.1, aggro: 14, xp: 3.0, ai: 'melee', armor: 0.5,
    tip: 'Slow, huge, and its slam is telegraphed — sidestep it.', abilities: [{ type: 'cone', cd: 3.8, range: 3.6, windup: 1.25, dmg: 1.7, arc: 150, knock: 3.5, id: 'smash' }, { type: 'melee', cd: 1.9, range: 1.6, windup: 0.6, dmg: 0.9, arc: 120 }] },
  wick_witch: { name: 'Wickwitch', family: 'spirit', zone: ZONE.GLOAM, hp: 1.4, dmg: 0.9, speed: 3.2, rad: 0.45, aggro: 15, xp: 2.0, ai: 'caster', kite: [9, 13],
    tip: 'Summons wisps endlessly. Priority target.', abilities: [{ type: 'summon', cd: 11, windup: 1.0, kind: 'wisp', count: 2, max: 4, id: 'summon' }, { type: 'shoot', cd: 3.2, range: 14, windup: 0.8, dmg: 0.8, speed: 12, rad: 0.35, el: 'poison', fx: 'greenorb', id: 'hex' }] },
  dusk_moth: { name: 'Lantern Moth', family: 'insect', zone: ZONE.GLOAM, hp: 0.7, dmg: 0.5, speed: 4.2, rad: 0.4, aggro: 14, xp: 1.2, ai: 'support', kite: [5, 9], flying: true,
    tip: 'Mends its allies with glowing dust. Kill it first.', abilities: [{ type: 'heal', cd: 3.2, range: 11, windup: 0.7, pct: 0.2, id: 'mend' }, { type: 'melee', cd: 2.0, range: 1.0, windup: 0.4, dmg: 0.8, arc: 140 }] },
  wisp: { name: 'Pale Wisp', family: 'spirit', zone: ZONE.GLOAM, hp: 0.35, dmg: 0.55, speed: 5.0, rad: 0.3, aggro: 18, xp: 0.15, ai: 'swarm', flying: true, summoned: true, life: 22,
    tip: 'Summoned. Fragile but fast.', abilities: [{ type: 'melee', cd: 1.2, range: 0.9, windup: 0.35, dmg: 1.0, arc: 160 }] },
  // ------------------------------------ Sunken Reach
  drowned: { name: 'Drowned Wretch', family: 'undead', zone: ZONE.REACH, hp: 1.8, dmg: 1.0, speed: 2.6, rad: 0.5, aggro: 8, xp: 1.2, ai: 'ambush',
    tip: 'Rises from the mud when you pass. Its touch drags you down.', abilities: [{ type: 'melee', cd: 1.7, range: 1.2, windup: 0.6, dmg: 1.0, arc: 140, slow: 0.3, slowDur: 2.5 }] },
  reed_crab: { name: 'Reedshell Crab', family: 'insect', zone: ZONE.REACH, hp: 2.2, dmg: 1.1, speed: 3.6, rad: 0.9, aggro: 7, xp: 1.6, ai: 'ambush', armor: 0.6,
    tip: 'Raises its claws to block almost all damage — wait for them to drop.', abilities: [{ type: 'guard', cd: 6.5, windup: 0.3, dur: 2.6, dr: 0.88, id: 'guard' }, { type: 'melee', cd: 1.4, range: 1.5, windup: 0.5, dmg: 1.1, arc: 140 }] },
  mire_wisp: { name: 'Mire Wisp', family: 'spirit', zone: ZONE.REACH, hp: 1.0, dmg: 1.0, speed: 3.8, rad: 0.45, aggro: 15, xp: 1.6, ai: 'caster', kite: [8, 13], flying: true,
    tip: 'Fires slow green orbs and blinks away when cornered.', abilities: [{ type: 'shoot', cd: 2.8, range: 15, windup: 0.85, dmg: 1.1, speed: 8.5, rad: 0.5, el: 'poison', fx: 'greenorb', id: 'orb' }, { type: 'blink', cd: 7, range: 9, mode: 'away', trigger: 4.2, windup: 0.3, id: 'blink' }] },
  tide_caller: { name: 'Tidecaller', family: 'spirit', zone: ZONE.REACH, hp: 1.5, dmg: 1.0, speed: 3.0, rad: 0.5, aggro: 15, xp: 2.0, ai: 'caster', kite: [10, 14],
    tip: 'Calls tidal bursts onto where you stand — keep moving.', abilities: [{ type: 'lob', cd: 4.2, range: 16, windup: 1.15, dmg: 1.7, radius: 3.0, el: 'cold', id: 'burst', fx: 'tide' }] },
  bog_leech: { name: 'Bog Leech', family: 'slime', zone: ZONE.REACH, hp: 0.6, dmg: 0.7, speed: 4.4, rad: 0.35, aggro: 12, xp: 0.6, ai: 'swarm',
    tip: 'Swarms. Lunges in straight lines and drains life.', abilities: [{ type: 'charge', cd: 4.5, range: 7, minRange: 2.4, windup: 0.7, speed: 13, dmg: 1.0, width: 1.0, leech: 0.6, id: 'lunge' }, { type: 'melee', cd: 1.0, range: 0.9, windup: 0.3, dmg: 0.8, arc: 160 }] },
  drowned_knight: { name: 'Drowned Knight', family: 'undead', zone: ZONE.REACH, hp: 4.5, dmg: 1.5, speed: 3.2, rad: 0.7, aggro: 14, xp: 3.0, ai: 'melee', armor: 0.9,
    tip: 'Braces, then charges in a line. Sidestep and punish.', abilities: [{ type: 'charge', cd: 9, range: 13, minRange: 5, windup: 1.0, speed: 14, dmg: 1.5, width: 1.9, stun: 0.9, id: 'charge' }, { type: 'melee', cd: 1.8, range: 1.4, windup: 0.6, dmg: 1.2, arc: 120 }] },
  // ------------------------------------ Cinder Vaults
  ember_imp: { name: 'Ember Imp', family: 'demon', zone: ZONE.VAULTS, hp: 1.0, dmg: 1.1, speed: 4.4, rad: 0.4, aggro: 16, xp: 1.4, ai: 'ranged', kite: [6, 11], flying: true, res: { fire: 0.6 },
    tip: 'Hurls fireballs and teleports away when you close in.', abilities: [{ type: 'shoot', cd: 2.3, range: 15, windup: 0.7, dmg: 1.2, speed: 15, rad: 0.4, el: 'fire', fx: 'fireball', id: 'fireball' }, { type: 'blink', cd: 6, range: 8, mode: 'away', trigger: 3.5, windup: 0.3, id: 'blink' }] },
  cinder_hound: { name: 'Cinder Hound', family: 'beast', zone: ZONE.VAULTS, hp: 1.6, dmg: 1.1, speed: 6.2, rad: 0.6, aggro: 16, xp: 1.6, ai: 'swarm', res: { fire: 0.7 }, trail: { dps: 0.35, dur: 3, every: 1.1, radius: 1.4 },
    tip: 'Pounces from afar and leaves burning ground behind.', abilities: [{ type: 'charge', cd: 6, range: 10, minRange: 3, windup: 0.6, speed: 17, dmg: 1.2, width: 1.3, id: 'pounce' }, { type: 'melee', cd: 1.0, range: 1.1, windup: 0.35, dmg: 1.0, arc: 140 }] },
  ash_sentinel: { name: 'Ashen Sentinel', family: 'construct', zone: ZONE.VAULTS, hp: 8.0, dmg: 2.0, speed: 2.3, rad: 1.4, aggro: 14, xp: 5.0, ai: 'melee', armor: 1.0, res: { fire: 0.8, poison: 1 },
    tip: 'Ground slam sends a ring outward — step out of it. Slow but brutal.', abilities: [{ type: 'nova', cd: 6, range: 5, windup: 1.45, dmg: 2.2, radius: 6.5, knock: 4, id: 'slam' }, { type: 'cone', cd: 3.6, range: 4.6, windup: 1.1, dmg: 1.5, arc: 160, knock: 2, id: 'sweep' }] },
  slag_spitter: { name: 'Slag Spitter', family: 'demon', zone: ZONE.VAULTS, hp: 1.8, dmg: 1.0, speed: 2.8, rad: 0.8, aggro: 16, xp: 2.0, ai: 'caster', kite: [9, 14], res: { fire: 0.9 },
    tip: 'Lobs molten slag that pools on the ground.', abilities: [{ type: 'lob', cd: 4.0, range: 17, windup: 1.3, dmg: 1.3, radius: 2.7, el: 'fire', zone: { dur: 4.5, dps: 0.45 }, id: 'slag', fx: 'slag' }, { type: 'melee', cd: 2.0, range: 1.5, windup: 0.5, dmg: 0.8, arc: 120 }] },
  lampless_priest: { name: 'Lampless Priest', family: 'undead', zone: ZONE.VAULTS, hp: 2.0, dmg: 0.8, speed: 3.0, rad: 0.5, aggro: 15, xp: 3.0, ai: 'caster', kite: [9, 13],
    tip: 'Shields its allies and snuffs your light. Priority target.', abilities: [{ type: 'shield', cd: 8, range: 12, windup: 0.8, amount: 0.35, dur: 6, id: 'ward' }, { type: 'curse', cd: 9, range: 14, windup: 0.9, slow: 0.35, dur: 3.5, dmg: 0.6, id: 'snuff', el: 'cold' }] },
  cinder_wraith: { name: 'Cinder Wraith', family: 'spirit', zone: ZONE.VAULTS, hp: 2.2, dmg: 1.3, speed: 5.0, rad: 0.5, aggro: 15, xp: 2.5, ai: 'melee', flying: true,
    tip: 'Phases out — nearly immune for a moment. Hit it when it solidifies.', abilities: [{ type: 'phase', cd: 9, dur: 2.5, id: 'phase' }, { type: 'blink', cd: 7, range: 9, mode: 'toward', trigger: 6, windup: 0.3, id: 'blink' }, { type: 'melee', cd: 1.3, range: 1.2, windup: 0.45, dmg: 1.2, arc: 140 }] },
  // ------------------------------------ Lair
  unlit_sentry: { name: 'Unlit Sentry', family: 'construct', zone: ZONE.LAIR, hp: 2.2, dmg: 1.2, speed: 3.6, rad: 0.55, aggro: 30, xp: 1.0, ai: 'melee', armor: 0.5, summoned: true,
    tip: 'Hollow armour raised by the King.', abilities: [{ type: 'melee', cd: 1.7, range: 1.6, windup: 0.7, dmg: 1.2, arc: 110 }] },
  shade: { name: 'Shade', family: 'spirit', zone: ZONE.LAIR, hp: 0.5, dmg: 0.8, speed: 6.2, rad: 0.4, aggro: 40, xp: 0.5, ai: 'swarm', flying: true, summoned: true,
    tip: 'They race to snuff the braziers.', abilities: [{ type: 'melee', cd: 1.0, range: 0.9, windup: 0.3, dmg: 1.0, arc: 160 }] },
  orvane: { name: 'Orvane, the Unlit King', family: 'undead', zone: ZONE.LAIR, hp: 70, dmg: 1.8, speed: 3.8, rad: 2.0, aggro: 30, xp: 120, ai: 'boss', boss: true, armor: 1.2, res: { fire: 0.3, cold: 0.3, light: 0.3, poison: 0.5 },
    tip: 'The King who snuffed the First Flame.', abilities: [] },
};
export const MONSTER_KINDS = Object.keys(MONSTERS);

// Champion/elite affixes for pack leaders
export const ELITE_AFFIXES = {
  hasted: { name: 'Hasted', color: '#ffd24a', desc: '+35% speed', speed: 1.35 },
  vampiric: { name: 'Vampiric', color: '#e0405a', desc: 'Heals when hitting', leech: 0.6 },
  shielded: { name: 'Warded', color: '#6fb7ff', desc: 'Periodically shields itself', shield: true },
  molten: { name: 'Molten', color: '#ff7a2a', desc: 'Leaves fire and explodes on death', molten: true },
  frenzied: { name: 'Frenzied', color: '#ff5a5a', desc: 'Followers attack 30% faster', frenzy: true },
  thorned: { name: 'Thorned', color: '#9be05a', desc: 'Reflects damage', thorns: 0.12 },
};
export const CHAMP_FIRST = ['Skarn', 'Mog', 'Velka', 'Brannoch', 'Ulric', 'Thessa', 'Garrow', 'Nim', 'Orsk', 'Hesper', 'Marl', 'Dredge', 'Calla', 'Rook', 'Venn', 'Ashka', 'Brix', 'Morrow', 'Sable', 'Tamsin'];

// pack templates per zone. members: [kind, min, max]. leader: kind or null (champion of the first member kind)
export const PACKS = {
  [ZONE.GLOAM]: [
    { w: 4, minLvl: 1.9, leader: 'jackal_alpha', members: [['jackal', 3, 4]], name: 'jackal pack' },
    { w: 3, minLvl: 0, leader: 'jackal_alpha', members: [['jackal', 1, 2]], name: 'small pack' },
    { w: 3, minLvl: 0, leader: null, members: [['jackal', 2, 3]], name: 'strays' },
    { w: 2, minLvl: 1.3, leader: null, members: [['jackal', 2, 2], ['scarecrow', 1, 1]], name: 'stray hunters' },
    { w: 3, minLvl: 2.4, leader: 'scarecrow', champ: true, members: [['scarecrow', 1, 2], ['bloatcap', 1, 2]], name: 'scarecrow squad' },
    { w: 2.4, minLvl: 3.2, leader: 'moss_troll', champ: true, members: [['dusk_moth', 1, 2]], name: 'troll and moths' },
    { w: 2.4, minLvl: 2.6, leader: 'wick_witch', champ: true, members: [['jackal', 2, 3], ['dusk_moth', 0, 1]], name: 'coven' },
    { w: 1.6, minLvl: 1.4, leader: null, members: [['bloatcap', 3, 5]], name: 'bloatcap field' },
    { w: 1.0, minLvl: 3.8, leader: 'moss_troll', champ: true, members: [], name: 'lone brute' },
  ],
  [ZONE.REACH]: [
    { w: 3, leader: 'drowned_knight', champ: true, members: [['drowned', 3, 5]], name: 'drowned horde' },
    { w: 2.4, leader: 'tide_caller', champ: true, members: [['reed_crab', 2, 3]], name: 'crab nest' },
    { w: 2.2, leader: 'tide_caller', champ: false, members: [['mire_wisp', 2, 3]], name: 'wisp circle' },
    { w: 2.2, leader: 'bog_leech', champ: true, members: [['bog_leech', 5, 8]], name: 'leech swarm' },
    { w: 1.6, leader: 'drowned_knight', champ: true, members: [['drowned_knight', 1, 1], ['tide_caller', 1, 1]], name: 'knight patrol' },
  ],
  [ZONE.VAULTS]: [
    { w: 3, leader: 'lampless_priest', champ: true, members: [['ember_imp', 3, 4]], name: 'imp choir' },
    { w: 3, leader: 'cinder_hound', champ: true, members: [['cinder_hound', 3, 4]], name: 'hound pack' },
    { w: 2, leader: 'ash_sentinel', champ: true, members: [['slag_spitter', 1, 2]], name: 'sentinel guard' },
    { w: 2, leader: 'cinder_wraith', champ: true, members: [['cinder_wraith', 1, 2], ['lampless_priest', 1, 1]], name: 'wraith court' },
    { w: 1.5, leader: 'slag_spitter', champ: true, members: [['slag_spitter', 2, 3], ['ember_imp', 1, 2]], name: 'spitters' },
  ],
};
