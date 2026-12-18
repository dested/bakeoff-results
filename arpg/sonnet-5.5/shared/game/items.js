// Items: base types, affixes, relics (named uniques), generation & text helpers. Shared by server/client/bots.
import { RARITY } from '../consts.js';
import { lerp, weightedPick } from '../util.js';

export const TIER_NAMES = ['Rough', 'Fine', 'Gilded', 'Ebon', 'Radiant'];
export const tierOf = (ilvl) => (ilvl < 6 ? 0 : ilvl < 12 ? 1 : ilvl < 18 ? 2 : ilvl < 24 ? 3 : 4);

const T5 = (a, b, c, d, e) => [a, b, c, d, e];
// slot: weapon, offhand, head, chest, hands, feet, amulet, ring. type = visual model key. cls = restriction (null = any)
export const BASES = {
  sword: { slot: 'weapon', type: 'sword', cls: 'warden', hands: 1, dmgF: 1.0, names: T5('Rusted Sword', 'Steel Sword', 'Gilded Longsword', 'Ebon Edge', 'Radiant Brand') },
  axe: { slot: 'weapon', type: 'axe', cls: 'warden', hands: 1, dmgF: 1.1, names: T5('Hand Axe', 'Battle Axe', 'Gilded Axe', 'Ebon Hatchet', 'Radiant Cleaver') },
  mace: { slot: 'weapon', type: 'mace', cls: 'warden', hands: 1, dmgF: 1.05, names: T5('Wooden Club', 'Flanged Mace', 'Gilded Mace', 'Ebon Maul', 'Radiant Hammer') },
  greatsword: { slot: 'weapon', type: 'greatsword', cls: 'warden', hands: 2, dmgF: 1.8, names: T5('Rough Greatsword', 'Steel Greatsword', 'Gilded Claymore', 'Ebon Zweihander', 'Radiant Greatblade') },
  greataxe: { slot: 'weapon', type: 'greataxe', cls: 'warden', hands: 2, dmgF: 1.9, names: T5('Woodsman Axe', 'Great Axe', 'Gilded Greataxe', 'Ebon Headsman', 'Radiant Reaver') },
  bow: { slot: 'weapon', type: 'bow', cls: 'stalker', hands: 2, dmgF: 1.25, names: T5('Hunter Bow', 'Yew Bow', 'Gilded Bow', 'Ebon Bow', 'Radiant Bow') },
  longbow: { slot: 'weapon', type: 'longbow', cls: 'stalker', hands: 2, dmgF: 1.45, names: T5('Plain Longbow', 'War Bow', 'Gilded Longbow', 'Ebon Longbow', 'Radiant Longbow') },
  crossbow: { slot: 'weapon', type: 'crossbow', cls: 'stalker', hands: 2, dmgF: 1.55, names: T5('Hand Crossbow', 'Steel Crossbow', 'Gilded Crossbow', 'Ebon Crossbow', 'Radiant Crossbow') },
  staff: { slot: 'weapon', type: 'staff', cls: 'emberist', hands: 2, dmgF: 1.6, names: T5('Gnarled Staff', 'Oak Staff', 'Gilded Staff', 'Ebon Staff', 'Radiant Staff') },
  wand: { slot: 'weapon', type: 'wand', cls: 'emberist', hands: 1, dmgF: 1.0, names: T5('Twig Wand', 'Bone Wand', 'Gilded Wand', 'Ebon Wand', 'Radiant Wand') },
  shield: { slot: 'offhand', type: 'shield', cls: 'warden', arF: 0.9, names: T5('Round Shield', 'Kite Shield', 'Gilded Shield', 'Ebon Bulwark', 'Radiant Aegis'), block: 1 },
  buckler: { slot: 'offhand', type: 'buckler', cls: 'warden', arF: 0.55, names: T5('Wooden Buckler', 'Steel Buckler', 'Gilded Buckler', 'Ebon Buckler', 'Radiant Buckler'), block: 0.8 },
  quiver: { slot: 'offhand', type: 'quiver', cls: 'stalker', names: T5('Leather Quiver', 'Hunter Quiver', 'Gilded Quiver', 'Ebon Quiver', 'Radiant Quiver'), crit: 1 },
  orb: { slot: 'offhand', type: 'orb', cls: 'emberist', names: T5('Dim Orb', 'Glass Orb', 'Gilded Orb', 'Ebon Orb', 'Radiant Orb'), res: 1 },
  tome: { slot: 'offhand', type: 'tome', cls: 'emberist', names: T5('Worn Tome', 'Bound Tome', 'Gilded Tome', 'Ebon Tome', 'Radiant Tome'), dmg: 1 },
  cap: { slot: 'head', type: 'cap', cls: null, arF: 0.3, wt: 'cloth', names: T5('Cloth Cap', 'Wool Cap', 'Gilded Cap', 'Ebon Cap', 'Radiant Cap') },
  hood: { slot: 'head', type: 'hood', cls: null, arF: 0.5, wt: 'light', names: T5('Ragged Hood', 'Leather Hood', 'Gilded Hood', 'Ebon Hood', 'Radiant Hood') },
  helm: { slot: 'head', type: 'helm', cls: null, arF: 1.0, wt: 'heavy', names: T5('Iron Helm', 'Steel Helm', 'Gilded Helm', 'Ebon Helm', 'Radiant Helm') },
  crown: { slot: 'head', type: 'crown', cls: null, arF: 0.7, wt: 'heavy', minTier: 1, names: T5('Tin Crown', 'Silver Circlet', 'Gilded Crown', 'Ebon Crown', 'Radiant Crown') },
  robe: { slot: 'chest', type: 'robe', cls: null, arF: 0.55, wt: 'cloth', names: T5('Tattered Robe', 'Wool Robe', 'Gilded Robe', 'Ebon Robe', 'Radiant Robe') },
  leather: { slot: 'chest', type: 'leather', cls: null, arF: 0.9, wt: 'light', names: T5('Worn Jerkin', 'Leather Jerkin', 'Gilded Jerkin', 'Ebon Jerkin', 'Radiant Jerkin') },
  plate: { slot: 'chest', type: 'plate', cls: null, arF: 1.5, wt: 'heavy', names: T5('Iron Cuirass', 'Steel Cuirass', 'Gilded Cuirass', 'Ebon Cuirass', 'Radiant Cuirass') },
  gloves: { slot: 'hands', type: 'gloves', cls: null, arF: 0.4, wt: 'light', names: T5('Cloth Gloves', 'Leather Gloves', 'Gilded Gloves', 'Ebon Gloves', 'Radiant Gloves') },
  gauntlets: { slot: 'hands', type: 'gauntlets', cls: null, arF: 0.75, wt: 'heavy', names: T5('Iron Gauntlets', 'Steel Gauntlets', 'Gilded Gauntlets', 'Ebon Gauntlets', 'Radiant Gauntlets') },
  boots: { slot: 'feet', type: 'boots', cls: null, arF: 0.4, wt: 'light', names: T5('Worn Boots', 'Leather Boots', 'Gilded Boots', 'Ebon Boots', 'Radiant Boots') },
  greaves: { slot: 'feet', type: 'greaves', cls: null, arF: 0.75, wt: 'heavy', names: T5('Iron Greaves', 'Steel Greaves', 'Gilded Greaves', 'Ebon Greaves', 'Radiant Greaves') },
  amulet: { slot: 'amulet', type: 'amulet', cls: null, names: T5('Tarnished Amulet', 'Silver Amulet', 'Gilded Amulet', 'Ebon Amulet', 'Radiant Amulet') },
  ring: { slot: 'ring', type: 'ring', cls: null, names: T5('Tin Ring', 'Silver Ring', 'Gilded Ring', 'Ebon Ring', 'Radiant Ring') },
};
export const BASE_IDS = Object.keys(BASES);
export const slotOfBase = (b) => BASES[b]?.slot;
// the equip slot names an item can occupy
export function equipSlotsFor(item) { const s = BASES[item.b]?.slot; return s === 'ring' ? ['ring1', 'ring2'] : s ? [s] : []; }

// affix table. slots string: W weapon O offhand H head C chest G hands F feet A amulet R ring
// v0=[lo,hi] at ilvl 1, v1=[lo,hi] at ilvl 30
export const AFFIXES = {
  dmgPct: { slots: 'WGRAO', v0: [3, 6], v1: [18, 34], w: 10, text: (v) => `+${v}% Damage`, pre: 'Brutal', suf: 'of Might' },
  flat: { slots: 'WGR', v0: [1, 3], v1: [14, 28], w: 8, text: (v, v2) => `Adds ${v}–${v2} Damage`, pre: 'Jagged', suf: 'of Edges', pair: true },
  haste: { slots: 'WGRF', v0: [3, 6], v1: [10, 20], w: 6, text: (v) => `+${v}% Skill Haste`, pre: 'Swift', suf: 'of Haste' },
  critC: { slots: 'WGRAO', v0: [2, 3], v1: [5, 9], w: 6, text: (v) => `+${v}% Critical Chance`, pre: 'Keen', suf: 'of Precision' },
  critD: { slots: 'WAGR', v0: [8, 14], v1: [30, 60], w: 6, text: (v) => `+${v}% Critical Damage`, pre: 'Cruel', suf: 'of Ruin' },
  fireP: { slots: 'WRA', v0: [6, 10], v1: [24, 40], w: 3, text: (v) => `+${v}% Fire Damage`, pre: 'Blazing', suf: 'of Embers' },
  coldP: { slots: 'WRA', v0: [6, 10], v1: [24, 40], w: 3, text: (v) => `+${v}% Cold Damage`, pre: 'Frozen', suf: 'of the Frost' },
  lightP: { slots: 'WRA', v0: [6, 10], v1: [24, 40], w: 3, text: (v) => `+${v}% Lightning Damage`, pre: 'Shocking', suf: 'of Storms' },
  poisonP: { slots: 'WRA', v0: [6, 10], v1: [24, 40], w: 3, text: (v) => `+${v}% Poison Damage`, pre: 'Venomous', suf: 'of Venom' },
  leech: { slots: 'WR', v0: [1, 2], v1: [3, 5], w: 3, text: (v) => `${v}% of Damage Leeched as Life`, pre: 'Vampiric', suf: 'of Thirst' },
  lifeKill: { slots: 'WCA', v0: [2, 4], v1: [12, 22], w: 4, text: (v) => `+${v} Life on Kill`, pre: 'Bloody', suf: 'of Harvest' },
  resKill: { slots: 'WA', v0: [2, 3], v1: [6, 10], w: 3, text: (v) => `+${v} Resource on Kill`, pre: 'Hungry', suf: 'of Plenty' },
  projAdd: { slots: 'WA', v0: [1, 1], v1: [1, 1], w: 1.0, text: (v) => `+${v} Projectile`, pre: 'Splitting', suf: 'of Many', minL: 6, wp: ['bow', 'longbow', 'crossbow', 'staff', 'wand'] },
  area: { slots: 'WAH', v0: [5, 8], v1: [18, 28], w: 3, text: (v) => `+${v}% Area of Effect`, pre: 'Wide', suf: 'of Reach' },
  cdr: { slots: 'AGH', v0: [3, 5], v1: [10, 18], w: 3, text: (v) => `+${v}% Cooldown Reduction`, pre: 'Quickened', suf: 'of Patience' },
  skillAll: { slots: 'AH', v0: [1, 1], v1: [1, 2], w: 0.7, text: (v) => `+${v} to All Skills`, pre: 'Masterful', suf: 'of the Adept', minL: 8 },
  skillCls: { slots: 'WAH', v0: [1, 1], v1: [2, 3], w: 1.2, text: (v, v2, it) => `+${v} to ${clsName(it)} Skills`, pre: 'Adept', suf: 'of the Craft', minL: 4, needCls: true },
  armor: { slots: 'HCGFO', v0: [3, 6], v1: [25, 45], w: 10, text: (v) => `+${v} Armor`, pre: 'Sturdy', suf: 'of the Wall' },
  armorPct: { slots: 'HCGFO', v0: [6, 10], v1: [24, 40], w: 5, text: (v) => `+${v}% Armor`, pre: 'Reinforced', suf: 'of Bastions' },
  life: { slots: 'HCGFARO', v0: [10, 18], v1: [60, 110], w: 10, text: (v) => `+${v} Life`, pre: 'Hardy', suf: 'of Vigor' },
  lifePct: { slots: 'CHA', v0: [3, 5], v1: [8, 14], w: 3, text: (v) => `+${v}% Maximum Life`, pre: 'Stalwart', suf: 'of the Colossus' },
  lifeRegen: { slots: 'CFAR', v0: [0.5, 1], v1: [4, 8], w: 5, text: (v) => `+${v} Life per Second`, pre: 'Mending', suf: 'of Renewal', dec: 1 },
  resAll: { slots: 'CHOAR', v0: [3, 5], v1: [8, 14], w: 4, text: (v) => `+${v}% All Resistances`, pre: 'Warded', suf: 'of Warding' },
  rFire: { slots: 'CHFGORA', v0: [8, 12], v1: [20, 32], w: 2.5, text: (v) => `+${v}% Fire Resistance`, pre: 'Ashen', suf: 'of Cinders' },
  rCold: { slots: 'CHFGORA', v0: [8, 12], v1: [20, 32], w: 2.5, text: (v) => `+${v}% Cold Resistance`, pre: 'Frostproof', suf: 'of Winter' },
  rLight: { slots: 'CHFGORA', v0: [8, 12], v1: [20, 32], w: 2.5, text: (v) => `+${v}% Lightning Resistance`, pre: 'Grounded', suf: 'of the Lightning Rod' },
  rPoison: { slots: 'CHFGORA', v0: [8, 12], v1: [20, 32], w: 2.5, text: (v) => `+${v}% Poison Resistance`, pre: 'Purified', suf: 'of Antidotes' },
  dodge: { slots: 'FCGH', v0: [2, 3], v1: [6, 10], w: 3, text: (v) => `+${v}% Dodge`, pre: 'Nimble', suf: 'of the Fox' },
  block: { slots: 'O', v0: [5, 8], v1: [12, 22], w: 8, text: (v) => `+${v}% Block Chance`, pre: 'Guarding', suf: 'of Blocking', only: ['shield', 'buckler'] },
  thorns: { slots: 'COG', v0: [3, 6], v1: [20, 40], w: 3, text: (v) => `Attackers take ${v} Damage`, pre: 'Thorned', suf: 'of Thorns' },
  moveP: { slots: 'F', v0: [4, 6], v1: [10, 18], w: 8, text: (v) => `+${v}% Movement Speed`, pre: 'Fleet', suf: 'of the Wind' },
  resMax: { slots: 'AHC', v0: [5, 8], v1: [20, 35], w: 3, text: (v) => `+${v} Maximum Resource`, pre: 'Deep', suf: 'of Reserves' },
  resRegenP: { slots: 'ARH', v0: [8, 12], v1: [30, 50], w: 3, text: (v) => `+${v}% Resource Regeneration`, pre: 'Flowing', suf: 'of the Spring' },
  gf: { slots: 'RAGF', v0: [5, 10], v1: [25, 50], w: 4, text: (v) => `+${v}% Gold Find`, pre: 'Gilded', suf: 'of Fortune' },
  mf: { slots: 'RAHG', v0: [4, 8], v1: [14, 26], w: 3, text: (v) => `+${v}% Magic Find`, pre: 'Lucky', suf: 'of Luck' },
  xpP: { slots: 'AH', v0: [2, 3], v1: [6, 10], w: 2, text: (v) => `+${v}% Experience`, pre: 'Scholar\'s', suf: 'of Lore' },
  potP: { slots: 'GFA', v0: [8, 12], v1: [30, 50], w: 2, text: (v) => `+${v}% Potion Effect`, pre: 'Healer\'s', suf: 'of Remedies' },
  allyDmg: { slots: 'RGA', v0: [1, 2], v1: [3, 5], w: 2.5, text: (v) => `+${v}% Damage per Nearby Ally (max 4)`, pre: 'Allied', suf: 'of Fellowship' },
  auraRegen: { slots: 'AH', v0: [1, 1], v1: [4, 6], w: 1.5, text: (v) => `Allies within 12 regain ${v} Life per Second`, pre: 'Lantern', suf: 'of the Lamplighter' },
};
function clsName(it) { const c = BASES[it?.b]?.cls; return c ? c[0].toUpperCase() + c.slice(1) : 'Class'; }
const SLOT_CODE = { weapon: 'W', offhand: 'O', head: 'H', chest: 'C', hands: 'G', feet: 'F', amulet: 'A', ring: 'R' };

export const RELIC_POWERS = {
  shockwave: 'Cleave and Shield Bash have a 20% chance to unleash a shockwave, stunning nearby enemies for 1.5s.',
  shadowarrows: 'Arrows are wreathed in shadow: +20% damage and they pierce one extra enemy.',
  firetrail: 'Fire skills ignite the ground beneath struck enemies for 3 seconds.',
  lanternaura: 'Allies within 12 units regenerate 1.5% of their maximum life per second.',
  cindernova: '30% chance for slain enemies to explode for 200% weapon damage as fire.',
  reviver: 'You revive fallen allies in 1.5 seconds instead of 4, and they return with 60% life.',
  tidal: 'Enemies that strike you are slowed 30% for 2s, and 12% of damage taken is reflected.',
  bloodshare: 'Allies within 10 units are healed for 40% of the life you leech.',
  echo: 'Skills have a 20% chance to be cast a second time at 60% power.',
  resetkill: 'Slaying a champion or boss resets all your cooldowns.',
  stormcrit: 'Critical hits release a chain of lightning.',
  hushbarrier: 'Drinking a potion grants a barrier worth 50% of the life restored.',
  partybanner: '+5% damage and +5% armor for every ally within 12 units (up to 4).',
  unlitdrain: '20% chance on hit to unleash the Unlight: 220% damage in 4 units, healing you for 6% of max life.',
  lastlight: 'Below 50% life you take 15% less damage and deal 15% more.',
};
// Named relic items. aff: [statId, [lo,hi]]
export const RELICS = {
  wickbreaker: { name: 'Wickbreaker', base: 'mace', minL: 5, aff: [['dmgPct', [18, 26]], ['haste', [8, 12]], ['critC', [4, 6]]], pw: 'shockwave' },
  gloamfang: { name: 'Gloamfang', base: 'longbow', minL: 5, aff: [['projAdd', [1, 1]], ['dmgPct', [12, 18]], ['critC', [4, 7]]], pw: 'shadowarrows' },
  emberheart: { name: 'Emberheart', base: 'staff', minL: 6, aff: [['fireP', [28, 40]], ['area', [10, 16]], ['resMax', [15, 25]]], pw: 'firetrail' },
  lantern_lost: { name: 'Lantern of the Lost', base: 'amulet', minL: 8, aff: [['life', [40, 70]], ['xpP', [6, 10]], ['resAll', [6, 10]]], pw: 'lanternaura' },
  crown_embers: { name: 'Crown of Embers', base: 'crown', minL: 12, aff: [['armor', [20, 35]], ['fireP', [15, 25]], ['rFire', [20, 30]]], pw: 'cindernova' },
  gravedigger: { name: "Gravedigger's Treads", base: 'greaves', minL: 9, aff: [['moveP', [14, 18]], ['life', [30, 60]], ['dodge', [4, 6]]], pw: 'reviver' },
  tidebreaker: { name: 'Tidebreaker', base: 'plate', minL: 10, aff: [['armorPct', [25, 35]], ['resAll', [8, 12]], ['lifePct', [8, 12]]], pw: 'tidal' },
  bloodlamp: { name: 'Bloodlamp Band', base: 'ring', minL: 7, aff: [['leech', [3, 4]], ['dmgPct', [10, 16]], ['life', [20, 40]]], pw: 'bloodshare' },
  whisper_wand: { name: 'Whisper Wand', base: 'wand', minL: 8, aff: [['dmgPct', [16, 24]], ['haste', [8, 14]], ['critC', [5, 8]]], pw: 'echo' },
  hourglass: { name: 'Hourglass Locket', base: 'amulet', minL: 12, aff: [['cdr', [8, 12]], ['life', [40, 70]], ['critD', [20, 30]]], pw: 'resetkill' },
  stormgrips: { name: "Stormcaller's Grips", base: 'gloves', minL: 10, aff: [['lightP', [25, 35]], ['haste', [8, 12]], ['critC', [5, 8]]], pw: 'stormcrit' },
  hush: { name: 'Mantle of Hush', base: 'robe', minL: 11, aff: [['resMax', [20, 30]], ['resAll', [8, 12]], ['lifeRegen', [3, 5]]], pw: 'hushbarrier' },
  hollow_banner: { name: 'Banner of the Hollow', base: 'buckler', minL: 9, aff: [['armor', [20, 30]], ['block', [10, 14]], ['lifePct', [6, 10]]], pw: 'partybanner' },
  orvane_edge: { name: "Orvane's Edge", base: 'greatsword', minL: 20, boss: 1, aff: [['dmgPct', [40, 55]], ['critD', [40, 60]], ['leech', [4, 6]]], pw: 'unlitdrain' },
  unlit_crown: { name: 'The Unlit Crown', base: 'crown', minL: 20, boss: 1, aff: [['skillAll', [1, 1]], ['life', [80, 120]], ['resAll', [10, 14]]], pw: 'lastlight' },
};

export function affixRange(id, ilvl) {
  const a = AFFIXES[id]; const t = Math.min(1, Math.max(0, (ilvl - 1) / 29));
  return [lerp(a.v0[0], a.v1[0], t), lerp(a.v0[1], a.v1[1], t)];
}
function rollAffixValue(rng, id, ilvl, relicRange) {
  const a = AFFIXES[id];
  let [lo, hi] = relicRange || affixRange(id, ilvl);
  if (!relicRange) { const spread = (hi - lo); lo = lo - spread * 0.1; hi = hi + spread * 0.0; }
  const v = lo + rng() * (hi - lo);
  if (a.dec) return Math.round(v * 10) / 10;
  return Math.max(1, Math.round(v));
}

export function weaponAvg(ilvl, base) { return (3 + ilvl * 1.7) * base.dmgF; }
export function armorFor(ilvl, base) { return Math.round(base.arF * (2 + ilvl * 0.95)); }
const RARITY_NAMES_RARE = {
  pre: ['Gloom', 'Ash', 'Dusk', 'Wick', 'Hollow', 'Cinder', 'Marrow', 'Veil', 'Mire', 'Ember', 'Thorn', 'Dire', 'Pale', 'Gall', 'Soot', 'Rime', 'Bile', 'Crow', 'Dirge', 'Vesper'],
  weapon: ['Fang', 'Bane', 'Reaver', 'Edge', 'Cleaver', 'Spire', 'Talon', 'Song', 'Whisper', 'Thirst', 'Gnaw', 'Needle'],
  offhand: ['Ward', 'Bastion', 'Aegis', 'Lantern', 'Charm', 'Covenant'],
  head: ['Visage', 'Crest', 'Cowl', 'Brow', 'Halo', 'Mask'], chest: ['Carapace', 'Shroud', 'Bulwark', 'Vestment', 'Wrap', 'Coat'],
  hands: ['Grasp', 'Fist', 'Claws', 'Grips', 'Touch'], feet: ['Stride', 'Treads', 'Steps', 'Tread', 'Heels'],
  amulet: ['Locket', 'Pendant', 'Token', 'Eye', 'Charm'], ring: ['Band', 'Coil', 'Loop', 'Signet', 'Knot'],
};

let _uid = 0;
export function newUid() { return Date.now().toString(36).slice(-5) + (_uid++).toString(36) + Math.floor(Math.random() * 1679616).toString(36); }

// Generate an item. opts: {rarity, slot, base, cls (class bias), mf}
export function genItem(rng, ilvl, opts = {}) {
  ilvl = Math.max(1, Math.min(30, Math.round(ilvl)));
  let rarity = opts.rarity;
  if (rarity === undefined) rarity = rollRarity(rng, opts.mf || 0, opts.src);
  // relic?
  if (rarity >= 3) {
    const pool = Object.entries(RELICS).filter(([, r]) => r.minL <= ilvl + 2 && (!r.boss || opts.boss) && (!opts.cls || !BASES[r.base].cls || BASES[r.base].cls === opts.cls || rng() < 0.4));
    if (pool.length) {
      let pick = pool;
      if (opts.boss && rng() < 0.6) { const bp = pool.filter(([, r]) => r.boss); if (bp.length) pick = bp; }
      const [id] = pick[Math.floor(rng() * pick.length)]; return genRelic(rng, id, ilvl);
    }
    rarity = 2;
  }
  // choose base
  let baseId = opts.base;
  if (!baseId) {
    const wantCls = opts.cls;
    let list = BASE_IDS.filter((b) => {
      const B = BASES[b];
      if (opts.slot && B.slot !== opts.slot) return false;
      if (B.minTier && tierOf(ilvl) < B.minTier) return false;
      return true;
    });
    // weight: class-appropriate gear 3x, others 1x
    const entries = list.map((b) => ({ b, w: slotWeight(BASES[b].slot) * (wantCls && BASES[b].cls === wantCls ? 3.2 : BASES[b].cls && wantCls ? 0.5 : 1) }));
    baseId = weightedPick(rng, entries).b;
  }
  const B = BASES[baseId];
  const tier = tierOf(ilvl);
  const it = { u: newUid(), b: baseId, n: B.names[tier], r: rarity, l: ilvl, rq: Math.max(1, ilvl - 2), a: [] };
  if (B.slot === 'weapon') { const avg = weaponAvg(ilvl, B); it.dm = [Math.max(1, Math.round(avg * 0.78)), Math.max(2, Math.round(avg * 1.22))]; }
  if (B.arF) it.ar = armorFor(ilvl, B);
  if (B.block) it.bk = Math.round((B.block * (10 + ilvl * 0.35)));
  // affixes
  const nAff = rarity === 0 ? 0 : rarity === 1 ? 1 + (rng() < 0.45 ? 1 : 0) : 3 + (rng() < 0.55 ? 1 : 0) + (rng() < 0.18 ? 1 : 0);
  const code = SLOT_CODE[B.slot];
  const have = new Set();
  for (let i = 0; i < nAff; i++) {
    const cands = Object.entries(AFFIXES).filter(([id, a]) => a.slots.includes(code) && !have.has(id) && (!a.minL || ilvl >= a.minL) && (!a.only || a.only.includes(baseId)) && (!a.wp || a.wp.includes(baseId)) && (!a.needCls || B.cls)).map(([id, a]) => ({ id, w: a.w }));
    if (!cands.length) break;
    const id = weightedPick(rng, cands).id; have.add(id);
    const A = AFFIXES[id];
    if (A.pair) { const r1 = rollAffixValue(rng, id, ilvl); const r2 = Math.round(r1 * (1.5 + rng() * 0.8)); it.a.push([id, r1, r2]); }
    else it.a.push([id, rollAffixValue(rng, id, ilvl)]);
  }
  // naming
  if (rarity === 1 && it.a.length) {
    const p = AFFIXES[it.a[0][0]].pre, s = it.a[1] ? AFFIXES[it.a[1][0]].suf : null;
    it.n = `${p} ${B.names[tier]}${s ? ' ' + s : ''}`;
  } else if (rarity === 2) {
    const pre = RARITY_NAMES_RARE.pre[Math.floor(rng() * RARITY_NAMES_RARE.pre.length)];
    const nl = RARITY_NAMES_RARE[B.slot] || RARITY_NAMES_RARE.weapon;
    it.n = `${pre} ${nl[Math.floor(rng() * nl.length)]}`;
  }
  it.v = itemValue(it);
  return it;
}
function slotWeight(s) { return { weapon: 1.6, offhand: 0.8, head: 1, chest: 1, hands: 0.9, feet: 0.9, amulet: 0.55, ring: 0.8 }[s] || 1; }

export function genRelic(rng, relicId, ilvl) {
  const R = RELICS[relicId], B = BASES[R.base];
  ilvl = Math.max(ilvl, R.minL);
  const tier = Math.max(2, tierOf(ilvl));
  const it = { u: newUid(), b: R.base, n: R.name, r: 3, l: ilvl, rq: Math.max(1, ilvl - 2), a: [], pw: R.pw, rid: relicId };
  if (B.slot === 'weapon') { const avg = weaponAvg(ilvl, B) * 1.15; it.dm = [Math.round(avg * 0.8), Math.round(avg * 1.2)]; }
  if (B.arF) it.ar = Math.round(armorFor(ilvl, B) * 1.2);
  if (B.block) it.bk = Math.round(B.block * (10 + ilvl * 0.35));
  const scale = Math.min(1.4, 0.7 + ilvl / 30 * 0.8);
  for (const [id, [lo, hi]] of R.aff) {
    const A = AFFIXES[id];
    const sc = (id === 'projAdd' || id === 'skillAll') ? 1 : scale;
    const v = Math.max(1, Math.round((lo + rng() * (hi - lo)) * sc * (A.dec ? 1 : 1)));
    it.a.push([id, A.dec ? Math.round((lo + rng() * (hi - lo)) * sc * 10) / 10 : v]);
  }
  it._tier = tier;
  delete it._tier;
  it.v = itemValue(it);
  return it;
}

export function rollRarity(rng, mf = 0, src = 'normal') {
  const m = 1 + mf / 100;
  let w;
  if (src === 'boss') w = [0, 25, 60, 18 * m];
  else if (src === 'champion') w = [25, 48, 24 * m, 2.6 * m];
  else if (src === 'chest') w = [38, 40, 18 * m, 1.2 * m];
  else w = [72, 22 * m, 5 * m, 0.22 * m];
  let tot = w[0] + w[1] + w[2] + w[3], r = rng() * tot;
  for (let i = 0; i < 4; i++) { r -= w[i]; if (r <= 0) return i; }
  return 0;
}
export function itemValue(it) {
  const B = BASES[it.b]; if (!B) return 1;
  const rm = [1, 2.6, 7, 22][it.r] || 1;
  let aff = 0; for (const a of it.a) aff += 1;
  return Math.max(1, Math.round((6 + it.l * 4.2) * rm * (1 + aff * 0.12)));
}
export const buyPrice = (it) => Math.round(itemValue(it) * 3.2);
export const sellPrice = (it) => Math.max(1, Math.round((it.v || itemValue(it)) * 0.5));

// Text for tooltips. Returns array of {t, c} lines (c = css class hint)
export function itemLines(it) {
  const B = BASES[it.b]; const out = [];
  if (!B) return out;
  if (it.dm) out.push({ t: `Damage ${it.dm[0]}–${it.dm[1]}`, c: 'base' });
  if (it.ar) out.push({ t: `Armor ${it.ar}`, c: 'base' });
  if (it.bk) out.push({ t: `Block ${it.bk}% chance`, c: 'base' });
  if (B.crit) out.push({ t: '+3% Critical Chance (quiver)', c: 'base' });
  for (const a of it.a) { const A = AFFIXES[a[0]]; if (A) out.push({ t: A.text(a[1], a[2], it), c: 'aff' }); }
  if (it.pw) out.push({ t: RELIC_POWERS[it.pw] || it.pw, c: 'power' });
  return out;
}
export function describeSlot(it) { const B = BASES[it.b]; if (!B) return ''; const hand = B.hands === 2 ? 'Two-Handed ' : B.hands === 1 ? 'One-Handed ' : ''; return `${hand}${B.type[0].toUpperCase()}${B.type.slice(1)}${B.cls ? ' · ' + B.cls[0].toUpperCase() + B.cls.slice(1) : ''}`; }
export const visualOf = (it) => it ? { type: BASES[it.b]?.type || 'sword', tier: tierOf(it.l), rarity: it.r } : null;
export { RARITY };
