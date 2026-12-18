// Game-wide constants (shared).
export const TICK_HZ = 20;
export const TICK_MS = 1000 / TICK_HZ;
export const TICK_DT = 1 / TICK_HZ;
export const PLAYER_SPEED = 6.4;       // units / second (base)
export const PLAYER_RADIUS = 0.42;
export const VIEW_RADIUS = 48;          // interest radius (units)
export const MAX_LEVEL = 30;
export const SLOTS = ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet', 'amulet', 'ring1', 'ring2'];
export const INV_SIZE = 40;
export const STASH_SIZE = 40;
export const PARTY_MAX = 5;
export const RARITY = [
  { name: 'Common', color: '#d9d4c7', glow: 0xd9d4c7 },
  { name: 'Magic', color: '#6fa8ff', glow: 0x6fa8ff },
  { name: 'Rare', color: '#ffd24a', glow: 0xffd24a },
  { name: 'Relic', color: '#ff8a2a', glow: 0xff8a2a },
];
export const ELEMENTS = ['phys', 'fire', 'cold', 'light', 'poison'];
export const ELEM_COLOR = { phys: '#e8e0d0', fire: '#ff8a3a', cold: '#8fd6ff', light: '#fff27a', poison: '#9be05a', shadow: '#b48aff' };
export const ZONE = { VOID: 0, TOWN: 1, GLOAM: 2, REACH: 3, VAULTS: 4, LAIR: 5 };
export const ZONE_NAMES = ['', 'Candlewick', 'The Gloamwood', 'The Sunken Reach', 'The Cinder Vaults', "The Unlit Throne"];
export const ZONE_KEYS = ['', 'town', 'gloamwood', 'reach', 'vaults', 'lair'];
export const xpToNext = (L) => Math.round(32 * Math.pow(L, 1.45));
// Entity kinds
export const K = { PLAYER: 1, MONSTER: 2, NPC: 3, PROP: 4 };
// Monster states (sent in snapshots)
export const MS = { IDLE: 0, WALK: 1, WINDUP: 2, STRIKE: 3, CAST: 4, HIT: 5, STUN: 6, DIE: 7, RISE: 8, SPECIAL: 9, BURROWED: 10 };
// Player action anim ids (sent in snapshots)
export const PA = ['idle', 'attack', 'attack2', 'shoot', 'cast', 'slam', 'spin', 'dash', 'buff', 'hit', 'die', 'emote_wave', 'emote_dance', 'emote_cheer', 'emote_sit'];
export const PA_ID = Object.fromEntries(PA.map((n, i) => [n, i]));
export const CHAT_MAX = 160;
export const NAME_RE = /^[A-Za-z][A-Za-z0-9' _-]{2,15}$/;
