import { getClass } from './classes.js';

export const RARITIES = [
  { id: 'common', name: 'Common', color: '#c6ccd2', mult: 1.0, affixes: 0, valueMult: 1, glow: 0 },
  { id: 'uncommon', name: 'Uncommon', color: '#62d47c', mult: 1.2, affixes: 2, valueMult: 2.2, glow: 1 },
  { id: 'rare', name: 'Rare', color: '#56a8ff', mult: 1.45, affixes: 3, valueMult: 4.6, glow: 2 },
  { id: 'epic', name: 'Epic', color: '#bd7dff', mult: 1.75, affixes: 4, valueMult: 9, glow: 3 },
  { id: 'legendary', name: 'Legendary', color: '#ff9a3c', mult: 2.05, affixes: 4, valueMult: 20, glow: 4 }
];

export const RARITY_INDEX = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));

export const SLOT_INFO = {
  weapon: { name: 'Weapon', plural: 'Weapons' },
  armor: { name: 'Armor', plural: 'Armor' },
  helm: { name: 'Helm', plural: 'Helm' },
  boots: { name: 'Boots', plural: 'Boots' },
  trinket: { name: 'Trinket', plural: 'Trinket' }
};
export const EQUIP_SLOTS = ['weapon', 'armor', 'helm', 'boots', 'trinket'];

export const STAT_INFO = {
  power: { label: 'Power', fmt: 'flat', order: 1 },
  armor: { label: 'Armor', fmt: 'flat', order: 2 },
  maxHp: { label: 'Maximum Health', fmt: 'flat', order: 3 },
  maxHpPct: { label: 'Maximum Health', fmt: 'pct', order: 4 },
  maxRes: { label: 'Maximum Resource', fmt: 'flat', order: 5 },
  resRegen: { label: 'Resource Regeneration', fmt: 'flat', order: 6, suffix: '/s' },
  hpRegen: { label: 'Health Regeneration', fmt: 'flat', order: 7, suffix: '/s' },
  powerPct: { label: 'Skill Power', fmt: 'pct', order: 8 },
  damagePct: { label: 'Damage', fmt: 'pct', order: 9 },
  crit: { label: 'Critical Chance', fmt: 'pct', order: 10 },
  critDmg: { label: 'Critical Damage', fmt: 'pct', order: 11 },
  lifeSteal: { label: 'Life Steal', fmt: 'pct', order: 12 },
  movePct: { label: 'Movement Speed', fmt: 'pct', order: 13 },
  cdr: { label: 'Cooldown Recovery', fmt: 'pct', order: 14 },
  moveSkillCdr: { label: 'Movement Skill Recovery', fmt: 'pct', order: 15 },
  areaPct: { label: 'Area of Effect', fmt: 'pct', order: 16 },
  evade: { label: 'Evasion', fmt: 'pct', order: 17 },
  eliteDmg: { label: 'Damage to Elites', fmt: 'pct', order: 18 },
  goldPct: { label: 'Gold Find', fmt: 'pct', order: 19 },
  magicFind: { label: 'Magic Find', fmt: 'pct', order: 20 },
  pickup: { label: 'Pickup Radius', fmt: 'flat', order: 21 },
  thorns: { label: 'Thorns', fmt: 'flat', order: 22 }
};

export function fmtStat(key, val) {
  const info = STAT_INFO[key];
  if (!info) return `${key}: ${val}`;
  const num = info.fmt === 'pct' ? `${Math.round(val * 100)}%` : `${Math.round(val * 10) / 10}${info.suffix || ''}`;
  return `+${num} ${info.label}`;
}

export function statLine(key, val) {
  const info = STAT_INFO[key];
  if (!info) return '';
  const num = info.fmt === 'pct' ? `${Math.round(val * 100)}%` : `${Math.round(val * 10) / 10}${info.suffix || ''}`;
  return `+${num} ${info.label}`;
}

const WEAPON_BASES = {
  warden: [
    { name: 'Iron Longsword', art: 'sword', lvl: 1 },
    { name: 'Lantern Glaive', art: 'glaive', lvl: 4 },
    { name: 'Hearthsteel Maul', art: 'maul', lvl: 7 },
    { name: 'Dawnbreak Blade', art: 'greatsword', lvl: 10 }
  ],
  embercaller: [
    { name: 'Cinderwood Staff', art: 'staff', lvl: 1 },
    { name: 'Ember Scepter', art: 'scepter', lvl: 4 },
    { name: 'Sun-Glass Rod', art: 'rod', lvl: 7 },
    { name: 'Dawnstar Staff', art: 'sunstaff', lvl: 10 }
  ],
  nightblade: [
    { name: 'Twin Mire Daggers', art: 'daggers', lvl: 1 },
    { name: 'Fang Kris', art: 'kris', lvl: 4 },
    { name: 'Gloam Cleavers', art: 'cleavers', lvl: 7 },
    { name: 'Nightfang Pair', art: 'nightfang', lvl: 10 }
  ]
};

const ARMOR_BASES = [
  { name: "Wayfarer's Jerkin", art: 'light', lvl: 1 },
  { name: 'Lantern Mail', art: 'medium', lvl: 2 },
  { name: 'Mireweave Robe', art: 'robe', lvl: 4 },
  { name: 'Ashen Brigandine', art: 'heavy', lvl: 6 },
  { name: 'Cinderplate Cuirass', art: 'plate', lvl: 8 },
  { name: 'Gloamcloth Mantle', art: 'robe', lvl: 10 }
];

const HELM_BASES = [
  { name: 'Trail Hood', art: 'hood', lvl: 1 },
  { name: 'Kettle Helm', art: 'helm', lvl: 2 },
  { name: 'Ember Circlet', art: 'circlet', lvl: 4 },
  { name: 'Antler Crown', art: 'crown', lvl: 6 },
  { name: 'Cinder Visor', art: 'visor', lvl: 8 },
  { name: 'Gloam Diadem', art: 'diadem', lvl: 10 }
];

const BOOT_BASES = [
  { name: 'Mudboots', art: 'boots', lvl: 1 },
  { name: 'Mirestriders', art: 'boots', lvl: 3 },
  { name: 'Woldsrunner Boots', art: 'boots', lvl: 5 },
  { name: 'Embertread Greaves', art: 'boots', lvl: 7 },
  { name: 'Gloamstep Boots', art: 'boots', lvl: 9 }
];

const TRINKET_BASES = [
  { name: 'Mire Totem', art: 'totem', lvl: 1 },
  { name: 'Lantern Charm', art: 'charm', lvl: 2 },
  { name: 'Cinder Eye', art: 'eye', lvl: 5 },
  { name: 'Oathband', art: 'band', lvl: 7 },
  { name: 'Gloam Reliquary', art: 'reliquary', lvl: 10 }
];

export const AFFIXES = [
  { key: 'powerPct', pre: ['Ember', 'Runic', 'Kindled'], suf: ['of the Ember', 'of Flame'], min: 0.04, max: 0.08, per: 0.003 },
  { key: 'damagePct', pre: ['Sharp', 'Cruel', 'Fierce'], suf: ['of Ruin', 'of Fury'], min: 0.04, max: 0.08, per: 0.003 },
  { key: 'maxHp', pre: ['Stalwart', 'Lion', 'Hale'], suf: ['of the Bear', 'of Vigor'], min: 16, max: 26, per: 5.5 },
  { key: 'armor', pre: ['Warded', 'Iron', 'Rune-Sealed'], suf: ['of Warding', 'of Stone'], min: 6, max: 12, per: 1.5 },
  { key: 'crit', pre: ['Keen', 'Hawk', 'Piercing'], suf: ['of the Fox', 'of Precision'], min: 0.03, max: 0.055, per: 0.0025 },
  { key: 'critDmg', pre: ['Brutal', 'Cruel', 'Dread'], suf: ['of Havoc', 'of Slaughter'], min: 0.12, max: 0.22, per: 0.006 },
  { key: 'lifeSteal', pre: ['Leeching', 'Thirsting'], suf: ['of the Leech', 'of Thirst'], min: 0.02, max: 0.035, per: 0.001 },
  { key: 'movePct', pre: ['Fleet', 'Windwalk', 'Swift'], suf: ['of the Hare', 'of the Gale'], min: 0.03, max: 0.06, per: 0.0015 },
  { key: 'cdr', pre: ['Swift', 'Quickened', 'Hasty'], suf: ['of Haste', 'of Readiness'], min: 0.04, max: 0.07, per: 0.0015 },
  { key: 'areaPct', pre: ['Wide', 'Reverberating', 'Expansive'], suf: ['of Reach', 'of Echoes'], min: 0.07, max: 0.14, per: 0.003 },
  { key: 'resRegen', pre: ['Vivid', 'Focused', 'Clear'], suf: ['of Clarity', 'of the Well'], min: 1, max: 2, per: 0.18, perStep: 0.5 },
  { key: 'hpRegen', pre: ['Renewing', 'Mending', 'Verdant'], suf: ['of Mending', 'of Bloom'], min: 1, max: 2, per: 0.18, perStep: 0.5 },
  { key: 'goldPct', pre: ['Gilded', 'Lucky', 'Avaricious'], suf: ['of Fortune', 'of Coin'], min: 0.1, max: 0.22, per: 0.005 },
  { key: 'pickup', pre: ['Magnetic', 'Grasping'], suf: ['of Gathering'], min: 20, max: 40, per: 2 },
  { key: 'evade', pre: ['Elusive', 'Flickering', 'Wraith'], suf: ['of Shadows', 'of Mist'], min: 0.03, max: 0.05, per: 0.0015 },
  { key: 'eliteDmg', pre: ['Bane', 'Giant-Slaying'], suf: ['of Banes', 'of the Titan'], min: 0.07, max: 0.13, per: 0.003 },
  { key: 'maxRes', pre: ['Vivid', 'Deep', 'Font-Touched'], suf: ['of the Font', 'of Tides'], min: 10, max: 18, per: 1.8 },
  { key: 'thorns', pre: ['Barbed', 'Thorned', 'Spiked'], suf: ['of Spite', 'of Thorns'], min: 6, max: 12, per: 1.1 },
  { key: 'magicFind', pre: ['Seer\'s', 'Savant\'s', 'Fated'], suf: ['of the Seer', 'of Fate'], min: 0.05, max: 0.10, per: 0.003 }
];

export const LEGENDARIES = {
  emberbrand: {
    id: 'emberbrand', slot: 'weapon', name: 'Emberbrand',
    desc: 'Your damaging skills ignite enemies, burning them for 20% of the hit over 3s.',
    stats: { powerPct: 0.12, damagePct: 0.06 }
  },
  windstep: {
    id: 'windstep', slot: 'boots', name: 'Windstep',
    desc: 'Movement skills recover 30% faster. +10% movement speed.',
    stats: { moveSkillCdr: 0.30, movePct: 0.10 }
  },
  giantkiller: {
    id: 'giantkiller', slot: 'trinket', name: 'Giantkiller',
    desc: 'Deal 25% more damage to pack leaders, elites and bosses.',
    stats: { eliteDmg: 0.25, powerPct: 0.06 }
  },
  oathkeeper: {
    id: 'oathkeeper', slot: 'trinket', name: 'Oathkeeper',
    desc: 'Cooldowns recover 12% faster and resources return 2 per second.',
    stats: { cdr: 0.12, resRegen: 2 }
  },
  bloodpact: {
    id: 'bloodpact', slot: 'armor', name: 'Bloodpact',
    desc: 'Steal 6% of all damage dealt as health. +12% maximum health.',
    stats: { lifeSteal: 0.06, maxHpPct: 0.12 }
  },
  lootcaller: {
    id: 'lootcaller', slot: 'helm', name: 'Lootcaller\'s Lantern',
    desc: 'Fortune favors you: +30% gold, +25% magic find and +45 pickup radius.',
    stats: { goldPct: 0.30, magicFind: 0.25, pickup: 45 }
  }
};

function rand(rng, a, b) { return a + rng() * (b - a); }
function randInt(rng, a, b) { return Math.floor(rand(rng, a, b + 1)); }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function roundStat(key, v) {
  const info = STAT_INFO[key];
  if (info && info.fmt === 'pct') return Math.round(v * 1000) / 1000;
  return Math.round(v * 10) / 10;
}
function makeId(rng) {
  let s = 'i';
  for (let i = 0; i < 10; i++) s += Math.floor(rng() * 36).toString(36);
  return s;
}

function rollRarity(rng, luck = 0, minRarity = 0) {
  const common = Math.max(3, 55 - luck * 1.25);
  const uncommon = 27 + luck * 0.25;
  const rare = 12 + luck * 0.42;
  const epic = 4 + luck * 0.28;
  const legendary = 1.2 + luck * 0.09;
  const total = common + uncommon + rare + epic + legendary;
  let roll = rng() * total;
  let idx = 0;
  for (const w of [common, uncommon, rare, epic, legendary]) {
    if (roll < w) break;
    roll -= w;
    idx++;
  }
  return Math.max(idx, minRarity);
}

export function generateItem(rng = Math.random, ilvl = 1, cls = 'warden', opts = {}) {
  ilvl = Math.max(1, Math.min(14, Math.round(ilvl)));
  const luck = (opts.luck || 0) + (opts.magicFind || 0) * 100;
  let rarityIdx = rollRarity(rng, luck, opts.minRarity || 0);
  const slotRoll = opts.slot ? EQUIP_SLOTS.indexOf(opts.slot) : pick(rng, [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  const slot = EQUIP_SLOTS[slotRoll] || 'weapon';
  const rarity = RARITIES[rarityIdx];
  let legendary = null;
  if (rarityIdx === 4) {
    const matching = Object.values(LEGENDARIES).filter(l => l.slot === slot);
    legendary = matching.length ? pick(rng, matching) : null;
    if (!legendary) rarityIdx = 3;
  }
  const rar = RARITIES[rarityIdx];

  let base;
  if (slot === 'weapon') {
    const list = WEAPON_BASES[cls] || WEAPON_BASES.warden;
    const avail = list.filter(b => b.lvl <= ilvl + 1);
    const top = avail.slice(-2);
    base = pick(rng, top.length ? top : [list[0]]);
    if (legendary) base = { name: base.name, art: base.art, lvl: base.lvl };
  } else {
    const lists = { armor: ARMOR_BASES, helm: HELM_BASES, boots: BOOT_BASES, trinket: TRINKET_BASES };
    const list = lists[slot];
    const avail = list.filter(b => b.lvl <= ilvl + 1);
    const top = avail.slice(-2);
    base = pick(rng, top.length ? top : [list[0]]);
  }

  const stats = {};
  if (slot === 'weapon') stats.power = Math.round((6 + ilvl * 2.25) * rar.mult * 10) / 10;
  else if (slot === 'armor') stats.armor = Math.round((9 + ilvl * 3.1) * rar.mult * 10) / 10;
  else if (slot === 'helm') stats.armor = Math.round((4 + ilvl * 1.9) * rar.mult * 10) / 10;
  else if (slot === 'boots') {
    stats.armor = Math.round((3 + ilvl * 1.2) * rar.mult * 10) / 10;
    stats.movePct = 0.02 + ilvl * 0.002;
  } else if (slot === 'trinket') stats.power = Math.round((2 + ilvl * 0.9) * rar.mult * 10) / 10;

  const affixCount = legendary ? 4 : rar.affixes;
  const chosen = [];
  const pool = AFFIXES.slice();
  for (let i = 0; i < affixCount && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    const aff = pool.splice(idx, 1)[0];
    let val = rand(rng, aff.min, aff.max) + (aff.per || 0) * (ilvl - 1);
    if (aff.perStep) val = Math.round(val / aff.perStep) * aff.perStep;
    val = roundStat(aff.key, val);
    if (stats[aff.key] !== undefined) stats[aff.key] = roundStat(aff.key, stats[aff.key] + val);
    else stats[aff.key] = val;
    chosen.push({ key: aff.key, val, pre: aff.pre, suf: aff.suf });
  }

  if (legendary) {
    for (const [k, v] of Object.entries(legendary.stats)) {
      stats[k] = roundStat(k, (stats[k] || 0) + v);
    }
  }

  let name;
  if (legendary) name = legendary.name;
  else if (chosen.length >= 3) name = `${pick(rng, chosen[0].pre)} ${base.name} ${pick(rng, chosen[1].suf)}`;
  else if (chosen.length >= 1) name = `${base.name} ${pick(rng, chosen[chosen.length - 1].suf)}`;
  else name = base.name;

  const value = Math.max(2, Math.round((7 + ilvl * 3.8) * rar.valueMult * rand(rng, 0.82, 1.22)));

  return {
    id: opts.id || makeId(rng),
    base: base.name,
    name,
    slot,
    rarity: rar.id,
    ilvl,
    cls: slot === 'weapon' ? cls : null,
    art: base.art,
    stats,
    value,
    unique: legendary ? legendary.id : null
  };
}

export function itemScore(item, cls = 'warden') {
  if (!item) return 0;
  if (item.slot === 'weapon' && item.cls && item.cls !== cls) return -1;
  const st = item.stats || {};
  let s = 0;
  s += (st.power || 0) * 4.2;
  s += (st.powerPct || 0) * 260;
  s += (st.damagePct || 0) * 240;
  s += (st.crit || 0) * 320;
  s += (st.critDmg || 0) * 150;
  s += (st.armor || 0) * 1.6;
  s += (st.maxHp || 0) * 0.55 + (st.maxHpPct || 0) * 170;
  s += (st.lifeSteal || 0) * 420;
  s += (st.movePct || 0) * 260;
  s += (st.cdr || 0) * 280 + (st.moveSkillCdr || 0) * 160;
  s += (st.areaPct || 0) * 110;
  s += (st.eliteDmg || 0) * 160;
  s += (st.magicFind || 0) * 100 + (st.goldPct || 0) * 40;
  s += (st.resRegen || 0) * 16 + (st.maxRes || 0) * 0.7 + (st.hpRegen || 0) * 14;
  s += (st.evade || 0) * 230 + (st.thorns || 0) * 1.2 + (st.pickup || 0) * 0.3;
  if (item.unique) s += 55;
  return s;
}

export function emptyEquipment() {
  return { weapon: null, armor: null, helm: null, boots: null, trinket: null };
}

export function computeStats(clsId, level, equipment, talents = {}) {
  const c = getClass(clsId);
  const stats = {
    power: c.power + (level - 1) * c.powerPerLevel,
    armor: c.armor + (level - 1) * c.armorPerLevel,
    maxHp: c.hp + (level - 1) * c.hpPerLevel,
    maxHpPct: 0, maxRes: c.res, resRegen: c.resRegen, hpRegen: 0.6,
    powerPct: 0, damagePct: 0, crit: c.crit, critDmg: c.critDmg,
    lifeSteal: 0, movePct: 0, cdr: 0, moveSkillCdr: 0, areaPct: 0,
    evade: 0, eliteDmg: 0, goldPct: 0, magicFind: 0, pickup: 0, thorns: 0,
    speedBase: c.speed, resName: c.resName, resColor: c.resourceColor
  };
  const uniques = [];
  const apply = (st) => {
    for (const [k, v] of Object.entries(st)) {
      if (k in stats && typeof v === 'number') stats[k] += v;
      else if (typeof v === 'number') stats[k] = (stats[k] || 0) + v;
    }
  };
  for (const slot of EQUIP_SLOTS) {
    const item = equipment && equipment[slot];
    if (item && item.stats) {
      apply(item.stats);
      if (item.unique) uniques.push(item.unique);
    }
  }
  if (talents) {
    const pool = c.talents;
    for (const t of pool) {
      const count = talents[t.id] || 0;
      if (count > 0) {
        for (const [k, v] of Object.entries(t.stats)) {
          stats[k] = (stats[k] || 0) + v * count;
        }
      }
    }
  }
  stats.maxHp = Math.round((stats.maxHp + 0) * (1 + stats.maxHpPct));
  stats.maxRes = Math.round(stats.maxRes);
  stats.power = Math.round(stats.power * 10) / 10;
  stats.uniques = uniques;
  return stats;
}

export function itemTooltipLines(item) {
  const lines = [];
  const keys = Object.keys(item.stats || {}).sort((a, b) => (STAT_INFO[a]?.order || 99) - (STAT_INFO[b]?.order || 99));
  for (const k of keys) lines.push({ key: k, text: statLine(k, item.stats[k]) });
  return lines;
}

export const ITEM_ICON_GLYPH = {
  weapon: '⚔', armor: '🛡', helm: '♜', boots: '➤', trinket: '✦'
};
