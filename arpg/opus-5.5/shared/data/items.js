// Item bases, affixes, uniques, and text helpers (shared by server and client).

export const RARITY = [
  { id: 0, name: 'Common', color: '#c8c8c8' },
  { id: 1, name: 'Charmed', color: '#6c8cff' },
  { id: 2, name: 'Rare', color: '#ffd54a' },
  { id: 3, name: 'Fabled', color: '#c070ff' },
  { id: 4, name: 'Wickforged', color: '#ff8a2a' },
];

export const SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'amulet', 'ring1', 'ring2'];
export const SLOT_NAMES = { weapon: 'Weapon', offhand: 'Off-hand', helm: 'Head', chest: 'Body', gloves: 'Hands', boots: 'Feet', amulet: 'Neck', ring1: 'Ring', ring2: 'Ring' };

// tiers: item level at which tier unlocks: 0 -> 1, 1 -> 5, 2 -> 10
export const TIER_LEVEL = [1, 5, 10];

export const BASES = {
  sword: { slot: 'weapon', wkind: 'melee', names: ['Notched Sword', 'Longsword', 'Wickblade'], dmg: [[5, 9], [8, 15], [15, 28]] },
  axe: { slot: 'weapon', wkind: 'melee', names: ['Hatchet', 'Bearded Axe', 'Ember Cleaver'], dmg: [[3, 12], [6, 19], [11, 36]] },
  mace: { slot: 'weapon', wkind: 'melee', names: ['Cudgel', 'Flanged Mace', 'Bell Hammer'], dmg: [[6, 8], [10, 13], [19, 25]] },
  bow: { slot: 'weapon', wkind: 'ranged', names: ['Short Bow', "Hunter's Bow", 'Gloam Longbow'], dmg: [[4, 8], [7, 14], [13, 27]] },
  crossbow: { slot: 'weapon', wkind: 'ranged', names: ['Light Crossbow', 'Arbalest', 'Moonlit Repeater'], dmg: [[5, 10], [9, 18], [18, 33]] },
  staff: { slot: 'weapon', wkind: 'spell', twoHand: true, names: ['Walking Staff', 'Lantern Staff', 'Sunwood Staff'], dmg: [[2, 5], [4, 9], [7, 14]], spell: [[5, 9], [12, 20], [23, 38]] },
  wand: { slot: 'weapon', wkind: 'spell', names: ['Ember Wand', 'Wick Wand', 'Cinder Rod'], dmg: [[1, 3], [2, 5], [4, 8]], spell: [[3, 7], [8, 15], [16, 28]] },
  shield: { slot: 'offhand', names: ['Buckler', 'Kite Shield', 'Tower Shield'], armor: [5, 12, 22], block: [10, 15, 20] },
  orb: { slot: 'offhand', names: ['Glass Orb', 'Lantern Orb', 'Sun Orb'], spellPct: [8, 14, 22], mana: [10, 20, 35] },
  quiver: { slot: 'offhand', names: ['Quiver', "Hunter's Quiver", 'Gloam Quiver'], dmgPct: [6, 10, 16], crit: [2, 3, 4] },
  cap: { slot: 'helm', names: ['Leather Cap', 'Riveted Cap', 'Warden Cap'], armor: [3, 8, 15] },
  helm: { slot: 'helm', names: ['Iron Helm', 'Barbute', 'Wick Helm'], armor: [5, 12, 22] },
  greathelm: { slot: 'helm', names: ['Pot Helm', 'Great Helm', 'Bellward Helm'], armor: [7, 16, 28] },
  hood: { slot: 'helm', names: ['Cloth Hood', 'Hunter Hood', 'Gloam Cowl'], armor: [2, 6, 11], crit: [1, 2, 3] },
  circlet: { slot: 'helm', names: ['Copper Circlet', 'Silver Circlet', 'Sun Circlet'], armor: [1, 4, 8], mana: [8, 16, 28] },
  robe: { slot: 'chest', names: ['Ash Robe', 'Wickweave Robe', 'Sunthread Robe'], armor: [4, 10, 18], mana: [10, 20, 35] },
  leather: { slot: 'chest', names: ['Jerkin', 'Studded Leather', 'Gloamhide'], armor: [8, 18, 30] },
  mail: { slot: 'chest', names: ['Ring Mail', 'Chain Hauberk', 'Ember Mail'], armor: [12, 26, 44] },
  plate: { slot: 'chest', names: ['Breastplate', 'Wick Plate', 'Bellward Plate'], armor: [16, 34, 58] },
  gloves: { slot: 'gloves', names: ['Wraps', 'Leather Gloves', 'Hunter Gloves'], armor: [1, 4, 8] },
  gauntlets: { slot: 'gloves', names: ['Mitts', 'Gauntlets', 'Ember Gauntlets'], armor: [3, 7, 13] },
  boots: { slot: 'boots', names: ['Shoes', 'Leather Boots', 'Wayfarer Boots'], armor: [1, 4, 8] },
  greaves: { slot: 'boots', names: ['Sabatons', 'Greaves', 'Ember Greaves'], armor: [3, 7, 13] },
  amulet: { slot: 'amulet', names: ['Amulet', 'Amulet', 'Amulet'] },
  ring: { slot: 'ring', names: ['Ring', 'Ring', 'Ring'] },
};

// Affix definitions. range: [min,max] at ilvl 1 scaled by (1 + ilvl*k). slots: where it can roll.
const W = ['weapon'], ARM = ['helm', 'chest', 'gloves', 'boots', 'offhand'], JEW = ['amulet', 'ring'], ALL = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'amulet', 'ring'];
export const AFFIXES = {
  life: { name: 'Life', fmt: '+{v} Life', r: [6, 12], k: 0.18, slots: [...ARM, ...JEW], w: 10, pre: 'Sturdy', suf: 'of Life' },
  mana: { name: 'Mana', fmt: '+{v} Resource', r: [5, 10], k: 0.15, slots: [...ARM, ...JEW, 'weapon'], w: 6, pre: 'Bright', suf: 'of the Wick' },
  dmgPct: { name: 'Damage', fmt: '+{v}% Attack Damage', r: [8, 15], k: 0.08, slots: [...W, 'gloves', ...JEW, 'offhand'], w: 9, pre: 'Cruel', suf: 'of Ruin' },
  spellPct: { name: 'Spell', fmt: '+{v}% Spell Damage', r: [8, 15], k: 0.08, slots: [...W, 'helm', ...JEW, 'offhand'], w: 7, pre: 'Kindled', suf: 'of Embers' },
  flatDmg: { name: 'Flat', fmt: '+{v} Damage', r: [2, 4], k: 0.2, slots: [...W, 'gloves', 'ring'], w: 7, pre: 'Jagged', suf: 'of Teeth' },
  fireDmg: { name: 'Fire', fmt: '+{v} Fire Damage to Attacks', r: [2, 5], k: 0.2, slots: [...W, 'gloves', 'amulet'], w: 4, pre: 'Smouldering', suf: 'of Cinders' },
  armor: { name: 'Armour', fmt: '+{v} Armour', r: [4, 9], k: 0.2, slots: ARM, w: 9, pre: 'Riveted', suf: 'of the Wall' },
  crit: { name: 'Crit', fmt: '+{v}% Critical Chance', r: [2, 4], k: 0.04, slots: [...W, 'helm', 'gloves', ...JEW, 'offhand'], w: 6, pre: 'Keen', suf: 'of Precision' },
  critDmg: { name: 'CritDmg', fmt: '+{v}% Critical Damage', r: [10, 20], k: 0.05, slots: [...W, ...JEW, 'gloves'], w: 4, pre: 'Savage', suf: 'of Slaughter' },
  atkSpeed: { name: 'Speed', fmt: '+{v}% Attack & Cast Speed', r: [5, 9], k: 0.03, slots: [...W, 'gloves', 'ring'], w: 5, pre: 'Quick', suf: 'of Haste' },
  moveSpeed: { name: 'Move', fmt: '+{v}% Movement Speed', r: [6, 12], k: 0.03, slots: ['boots'], w: 10, pre: 'Fleet', suf: 'of the Wind' },
  resFire: { name: 'ResF', fmt: '+{v}% Fire Resistance', r: [8, 16], k: 0.05, slots: [...ARM, ...JEW], w: 5, pre: 'Ashen', suf: 'of the Kiln' },
  resPoison: { name: 'ResP', fmt: '+{v}% Venom Resistance', r: [8, 16], k: 0.05, slots: [...ARM, ...JEW], w: 5, pre: 'Mossy', suf: 'of the Mire' },
  resGloom: { name: 'ResG', fmt: '+{v}% Gloom Resistance', r: [8, 16], k: 0.05, slots: [...ARM, ...JEW], w: 4, pre: 'Lit', suf: 'of Dawn' },
  resAll: { name: 'ResAll', fmt: '+{v}% All Resistances', r: [4, 8], k: 0.04, slots: ['amulet', 'chest', 'offhand'], w: 2, pre: 'Warded', suf: 'of Warding' },
  lifeSteal: { name: 'Leech', fmt: '{v}% Life Steal', r: [2, 4], k: 0.02, slots: [...W, 'ring', 'gloves'], w: 3, pre: 'Vampiric', suf: 'of the Leech' },
  lifeRegen: { name: 'Regen', fmt: '+{v} Life per Second', r: [1, 2], k: 0.12, slots: [...ARM, ...JEW], w: 4, pre: 'Hale', suf: 'of Mending' },
  manaRegen: { name: 'MRegen', fmt: '+{v} Resource per Second', r: [1, 2], k: 0.08, slots: ['helm', 'offhand', ...JEW, 'weapon'], w: 4, pre: 'Glowing', suf: 'of Kindling' },
  thorns: { name: 'Thorns', fmt: 'Attackers take {v} Damage', r: [3, 6], k: 0.25, slots: ['chest', 'offhand', 'helm'], w: 3, pre: 'Spiked', suf: 'of Thorns' },
  magicFind: { name: 'MF', fmt: '+{v}% Better Loot Chance', r: [6, 12], k: 0.04, slots: [...JEW, 'helm', 'boots', 'gloves'], w: 4, pre: 'Lucky', suf: 'of Fortune' },
  goldFind: { name: 'GF', fmt: '+{v}% Gold Found', r: [10, 25], k: 0.05, slots: [...JEW, 'boots', 'gloves'], w: 4, pre: 'Gilded', suf: 'of Greed' },
  cdr: { name: 'CDR', fmt: '{v}% Faster Cooldowns', r: [4, 7], k: 0.02, slots: ['helm', 'amulet', 'offhand'], w: 3, pre: 'Tireless', suf: 'of Focus' },
  light: { name: 'Light', fmt: '+{v}% Light Radius', r: [10, 20], k: 0.02, slots: ['helm', 'amulet', 'offhand', 'chest'], w: 3, pre: 'Radiant', suf: 'of the Lamp' },
  block: { name: 'Block', fmt: '+{v}% Block Chance', r: [4, 8], k: 0.02, slots: ['offhand'], w: 4, pre: 'Stalwart', suf: 'of Deflection' },
  skill: { name: 'Skill', fmt: '+{v} to {skill}', r: [1, 1], k: 0.015, slots: [...W, 'helm', 'amulet', 'offhand', 'gloves'], w: 5, pre: 'Adept', suf: 'of Mastery' },
  allSkills: { name: 'AllSkills', fmt: '+{v} to All Skills', r: [1, 1], k: 0.0, slots: ['amulet', 'weapon'], w: 1, pre: 'Masterful', suf: 'of the Wickwright', minIlvl: 7 },
};

// Powers: special effects that change how you play (Fabled & Wickforged)
export const POWERS = {
  chain: 'Your projectiles chain to 1 additional enemy',
  burn: 'Your hits set enemies ablaze for 50% damage over 3s',
  frostbite: 'Your hits slow enemies by 30%',
  novaOnKill: 'Kills release a fire nova that hits nearby enemies',
  extraProj: 'Your projectile skills fire 2 extra projectiles',
  thornburst: 'When hit, 15% chance to release a burst of iron thorns',
  vampiric: 'Heal 1% of max life whenever you kill an enemy',
  phoenix: 'A killing blow instead leaves you at 40% life (once per 60s)',
  lightbearer: 'Allies near you take 12% less damage',
  berserk: 'Deal up to 50% more damage the lower your life is',
  sprint: 'Kills grant +30% movement speed for 2s',
  shadowstep: 'Tumble, Wick Step and Ironfall Leap recharge 50% faster',
  echo: 'Skills have a 15% chance to be cast twice',
  dodge: '15% chance to dodge attacks entirely',
};

export const UNIQUES = [
  { uid: 'gristlemaw', name: 'Gristlemaw', base: 'axe', tier: 1, ilvl: 4, affixes: { dmgPct: 60, lifeSteal: 5, flatDmg: 6 }, powers: ['vampiric', 'berserk'],
    lore: 'It was a butcher\'s axe, once. It remembers the work.' },
  { uid: 'lastember', name: 'The Last Ember', base: 'wand', tier: 1, ilvl: 4, affixes: { spellPct: 50, manaRegen: 4, crit: 6 }, powers: ['extraProj', 'burn'],
    lore: 'Lit from the Wick the night the sun failed.' },
  { uid: 'mothwing', name: 'Mothwing Mantle', base: 'leather', tier: 1, ilvl: 5, affixes: { armor: 40, life: 40, moveSpeed: 10 }, powers: ['dodge', 'sprint'],
    lore: 'Soft as dust. Nothing quite touches you.' },
  { uid: 'wickcrown', name: 'Crown of the Wick', base: 'circlet', tier: 2, ilvl: 8, affixes: { allSkills: 2, mana: 40, light: 40 }, powers: ['lightbearer'],
    lore: 'Worn by the first Keeper. It is warm to the touch.' },
  { uid: 'bellmaul', name: "Bellwright's Maul", base: 'mace', tier: 2, ilvl: 8, affixes: { dmgPct: 80, atkSpeed: 10, life: 50 }, powers: ['novaOnKill'],
    lore: 'Each blow rings a note no one living has heard.' },
  { uid: 'widowstring', name: "Widow's String", base: 'bow', tier: 1, ilvl: 5, affixes: { dmgPct: 55, crit: 8, atkSpeed: 12 }, powers: ['chain'],
    lore: 'Strung with a hair from the Matriarch\'s brood.' },
  { uid: 'kindlewood', name: 'Kindlewood', base: 'staff', tier: 2, ilvl: 9, affixes: { spellPct: 90, mana: 60, cdr: 12 }, powers: ['echo', 'burn'],
    lore: 'A branch from the last tree that saw the sun.' },
  { uid: 'ironvow', name: 'Ironvow', base: 'shield', tier: 1, ilvl: 5, affixes: { armor: 60, block: 12, life: 50, thorns: 20 }, powers: ['thornburst', 'phoenix'],
    lore: 'The oath is written on the inside, where only you can read it.' },
  { uid: 'ashwalkers', name: 'Ashwalkers', base: 'greaves', tier: 1, ilvl: 3, affixes: { moveSpeed: 20, resAll: 15, armor: 20 }, powers: ['sprint', 'shadowstep'],
    lore: 'They have walked every furrow of the dead fields.' },
  { uid: 'gloamcatcher', name: 'Gloamcatcher', base: 'ring', tier: 0, ilvl: 6, affixes: { crit: 8, critDmg: 40, lifeSteal: 3, resGloom: 30 }, powers: ['frostbite'],
    lore: 'A drop of the dark, caught in silver. It is always cold.' },
  { uid: 'matriarchseye', name: "Matriarch's Eye", base: 'amulet', tier: 2, ilvl: 12, affixes: { allSkills: 2, life: 80, magicFind: 40 }, powers: ['echo', 'lightbearer'],
    lore: 'It still watches. It still hungers for light.', bossOnly: true },
];

export function itemDisplayName(it) {
  if (it.name) return it.name;
  return BASES[it.base].names[it.tier || 0];
}

export function affixLine(key, v, it) {
  const a = AFFIXES[key];
  if (!a) return `${key} ${v}`;
  let s = a.fmt.replace('{v}', v);
  if (key === 'skill' && it && it.skill) s = s.replace('{skill}', it.skillName || it.skill);
  return s;
}

// Lines describing an item (base stats + affixes + powers). Shared for tooltips.
export function itemLines(it) {
  const b = BASES[it.base];
  const lines = [];
  const t = it.tier || 0;
  if (b.dmg) lines.push({ t: `Damage: ${it.dmg ? it.dmg[0] : b.dmg[t][0]}-${it.dmg ? it.dmg[1] : b.dmg[t][1]}`, c: 'base' });
  if (b.spell) lines.push({ t: `Spell Power: ${b.spell[t][0]}-${b.spell[t][1]}`, c: 'base' });
  if (b.armor) lines.push({ t: `Armour: ${b.armor[t]}`, c: 'base' });
  if (b.block) lines.push({ t: `Block: ${b.block[t]}%`, c: 'base' });
  if (b.spellPct) lines.push({ t: `+${b.spellPct[t]}% Spell Damage`, c: 'base' });
  if (b.dmgPct) lines.push({ t: `+${b.dmgPct[t]}% Attack Damage`, c: 'base' });
  if (b.crit) lines.push({ t: `+${b.crit[t]}% Critical Chance`, c: 'base' });
  if (b.mana) lines.push({ t: `+${b.mana[t]} Resource`, c: 'base' });
  if (b.twoHand) lines.push({ t: 'Two-handed', c: 'base' });
  for (const [k, v] of Object.entries(it.affixes || {})) lines.push({ t: affixLine(k, v, it), c: 'affix' });
  for (const p of it.powers || []) lines.push({ t: POWERS[p], c: 'power' });
  return lines;
}

export function itemValue(it) {
  const n = Object.keys(it.affixes || {}).length + (it.powers || []).length * 2;
  return Math.round((4 + (it.ilvl || 1) * 1.5) * (1 + n * 0.6) * [1, 1.6, 3, 6, 12][it.rarity || 0]);
}

export const POTION_PRICE = { hp: 8, mp: 6 };
export const POTION_MAX = 12;
export const INV_SIZE = 40;
export const STASH_SIZE = 40;
