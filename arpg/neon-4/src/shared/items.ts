import { CLASSES } from './classes';
import type {
  ActiveBuff,
  ArmorVisual,
  ClassId,
  ComputedStats,
  ElementType,
  EquipSlot,
  HelmVisual,
  ItemAffix,
  ItemData,
  ItemStatKey,
  LegendaryPowerId,
  OffhandVisual,
  Rarity,
  StatKey,
  VisualGear,
  WeaponVisual,
} from './types';

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#b8b4aa',
  magic: '#5da6ff',
  rare: '#f5c542',
  epic: '#c36bff',
  legendary: '#ff7b24',
};

export const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  magic: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

interface BaseItemTemplate {
  baseType: string;
  slot: EquipSlot;
  visual: WeaponVisual | OffhandVisual | HelmVisual | ArmorVisual | 'ring' | 'amulet';
  classBias?: ClassId;
  powerScale: number;
}

const BASE_TEMPLATES: BaseItemTemplate[] = [
  // Weapons
  { baseType: 'Iron Broadsword', slot: 'weapon', visual: 'sword', classBias: 'ironbound', powerScale: 1.0 },
  { baseType: 'Vigil Claymore', slot: 'weapon', visual: 'greatsword', classBias: 'ironbound', powerScale: 1.15 },
  { baseType: 'Executioner Axe', slot: 'weapon', visual: 'axe', classBias: 'ironbound', powerScale: 1.12 },
  { baseType: 'Crusader Mace', slot: 'weapon', visual: 'mace', classBias: 'ironbound', powerScale: 1.05 },
  { baseType: 'Ashen Spire Staff', slot: 'weapon', visual: 'staff', classBias: 'weaver', powerScale: 1.12 },
  { baseType: 'Runed Wand', slot: 'weapon', visual: 'wand', classBias: 'weaver', powerScale: 1.02 },
  { baseType: 'Silver Crossbow', slot: 'weapon', visual: 'crossbow', classBias: 'nightstalker', powerScale: 1.08 },
  { baseType: 'Shadow Twinblades', slot: 'weapon', visual: 'daggers', classBias: 'nightstalker', powerScale: 1.06 },

  // Offhands
  { baseType: 'Heraldic Kite Shield', slot: 'offhand', visual: 'kite_shield', classBias: 'ironbound', powerScale: 1.05 },
  { baseType: 'Bastion Tower Shield', slot: 'offhand', visual: 'tower_shield', classBias: 'ironbound', powerScale: 1.2 },
  { baseType: 'Eclipse Grimoire', slot: 'offhand', visual: 'grimoire', classBias: 'weaver', powerScale: 1.05 },
  { baseType: 'Aetherial Orb', slot: 'offhand', visual: 'orb', classBias: 'weaver', powerScale: 1.1 },
  { baseType: 'Hunter Quiver', slot: 'offhand', visual: 'quiver', classBias: 'nightstalker', powerScale: 1.0 },
  { baseType: 'Parrying Dirk', slot: 'offhand', visual: 'dirk', classBias: 'nightstalker', powerScale: 1.08 },

  // Helms
  { baseType: 'Worn Hood', slot: 'helm', visual: 'hood', classBias: 'weaver', powerScale: 0.85 },
  { baseType: 'Iron Sallet', slot: 'helm', visual: 'iron_helm', classBias: 'ironbound', powerScale: 1.05 },
  { baseType: 'Horned Barbute', slot: 'helm', visual: 'horned_helm', classBias: 'ironbound', powerScale: 1.15 },
  { baseType: 'Crusader Greathelm', slot: 'helm', visual: 'greathelm', classBias: 'ironbound', powerScale: 1.22 },
  { baseType: 'Circlet of Embers', slot: 'helm', visual: 'crown', classBias: 'weaver', powerScale: 1.0 },
  { baseType: 'Witch-Hunter Brim', slot: 'helm', visual: 'witch_hat', classBias: 'nightstalker', powerScale: 0.98 },
  { baseType: 'Bone Visor', slot: 'helm', visual: 'skull_mask', classBias: 'nightstalker', powerScale: 1.08 },

  // Armors
  { baseType: 'Stalker Leather Jerkin', slot: 'armor', visual: 'tunic', classBias: 'nightstalker', powerScale: 0.95 },
  { baseType: 'Riveted Hauberk', slot: 'armor', visual: 'hauberk', classBias: 'ironbound', powerScale: 1.1 },
  { baseType: 'Gothic Warplate', slot: 'armor', visual: 'plate', classBias: 'ironbound', powerScale: 1.28 },
  { baseType: 'Archmage Vestments', slot: 'armor', visual: 'vestments', classBias: 'weaver', powerScale: 0.92 },
  { baseType: 'Demonhide Trenchcoat', slot: 'armor', visual: 'demonhide', classBias: 'nightstalker', powerScale: 1.12 },

  // Jewelry
  { baseType: 'Signet Ring', slot: 'ring', visual: 'ring', powerScale: 1.0 },
  { baseType: 'Obsidian Band', slot: 'ring', visual: 'ring', powerScale: 1.05 },
  { baseType: 'Reliquary Amulet', slot: 'amulet', visual: 'amulet', powerScale: 1.0 },
  { baseType: 'Vesper Medallion', slot: 'amulet', visual: 'amulet', powerScale: 1.08 },
];

const MAGIC_PREFIXES = [
  { name: 'Searing', element: 'fire' as ElementType },
  { name: 'Rimeforged', element: 'frost' as ElementType },
  { name: 'Stormtouched', element: 'lightning' as ElementType },
  { name: 'Venomous', element: 'venom' as ElementType },
  { name: 'Duskbound', element: 'shadow' as ElementType },
  { name: 'Tempered', element: undefined },
  { name: 'Vigilant', element: undefined },
  { name: 'Bloodied', element: undefined },
  { name: 'Gilded', element: undefined },
  { name: 'Grim', element: undefined },
];

const MAGIC_SUFFIXES = [
  'of Might',
  'of the Eclipse',
  'of Haste',
  'of Leeching',
  'of Precision',
  'of Fortune',
  'of the Titan',
  'of Arcana',
  'of Shadows',
  'of Warding',
];

const RARE_FIRST = [
  'Doom', 'Ash', 'Grave', 'Blood', 'Cinder', 'Frost', 'Night', 'Iron', 'Soul', 'Dread', 'Vesper', 'Storm', 'Bone', 'Raven',
];
const RARE_SECOND = [
  'fang', 'ward', 'render', 'veil', 'spire', 'crown', 'maw', 'oath', 'heart', 'reaver', 'song', 'crest', 'bane', 'whisper',
];

interface LegendaryTemplate {
  id: LegendaryPowerId;
  name: string;
  baseType: string;
  slot: EquipSlot;
  visual: string;
  element: ElementType;
  classBias?: ClassId;
  desc: string;
  flavor: string;
  bonusAffixes: ItemAffix[];
}

export const LEGENDARY_TEMPLATES: LegendaryTemplate[] = [
  {
    id: 'vesperbrand',
    name: 'Vesperbrand, Blade of the Eclipse',
    baseType: 'Eclipse Claymore',
    slot: 'weapon',
    visual: 'greatsword',
    element: 'fire',
    classBias: 'ironbound',
    desc: 'Strikes ignite foes and unleash twin arcs of eclipse fire every 2nd hit.',
    flavor: 'Forged in the last sunset before the Lantern fell silent.',
    bonusAffixes: [
      { stat: 'attackPower', value: 26 },
      { stat: 'critChance', value: 12 },
      { stat: 'attackSpeed', value: 14 },
      { stat: 'lifeOnHit', value: 14 },
    ],
  },
  {
    id: 'cindermaw',
    name: 'Cindermaw',
    baseType: 'Volcanic Executioner Axe',
    slot: 'weapon',
    visual: 'axe',
    element: 'fire',
    classBias: 'ironbound',
    desc: 'Whirlwind and Cleave launch molten fireballs outward every 1.1s.',
    flavor: 'Still hot from the heart of the Cinder Bastion.',
    bonusAffixes: [
      { stat: 'attackPower', value: 28 },
      { stat: 'might', value: 10 },
      { stat: 'critDamage', value: 35 },
    ],
  },
  {
    id: 'stormweaver_spire',
    name: "Stormweaver's Spire",
    baseType: 'Archmage Staff',
    slot: 'weapon',
    visual: 'staff',
    element: 'lightning',
    classBias: 'weaver',
    desc: 'Chain Lightning jumps to +3 additional enemies and refunds 12 Aether.',
    flavor: 'Lightning still remembers the spire that tamed it.',
    bonusAffixes: [
      { stat: 'spellPower', value: 30 },
      { stat: 'arcana', value: 11 },
      { stat: 'cdr', value: 12 },
      { stat: 'critChance', value: 10 },
    ],
  },
  {
    id: 'venomfang_blades',
    name: 'Venomfang Twinblades',
    baseType: 'Cursed Silver Daggers',
    slot: 'weapon',
    visual: 'daggers',
    element: 'venom',
    classBias: 'nightstalker',
    desc: 'Every strike applies corrosive venom shredding enemy armor by 25% and dealing bonus Poison.',
    flavor: 'Dip the blade once; the blight remembers forever.',
    bonusAffixes: [
      { stat: 'attackPower', value: 24 },
      { stat: 'agility', value: 11 },
      { stat: 'attackSpeed', value: 18 },
      { stat: 'critChance', value: 12 },
    ],
  },
  {
    id: 'aegis_dawn',
    name: 'Aegis of the First Lantern',
    baseType: 'Gilded Tower Shield',
    slot: 'offhand',
    visual: 'tower_shield',
    element: 'fire',
    classBias: 'ironbound',
    desc: 'Shield Bash and Aegis of Embers release a radiant wave healing nearby allies for 12% Max HP.',
    flavor: 'Carried by the captain who barred the Northern Gate alone.',
    bonusAffixes: [
      { stat: 'armor', value: 42 },
      { stat: 'maxHp', value: 95 },
      { stat: 'vitality', value: 10 },
    ],
  },
  {
    id: 'soulrender_focus',
    name: 'Soulrender Grimoire',
    baseType: 'Forbidden Tome',
    slot: 'offhand',
    visual: 'grimoire',
    element: 'shadow',
    classBias: 'weaver',
    desc: 'Casting Cinder Orb or Singularity surges your Spell Power by +22% for 5s.',
    flavor: 'Its inked margins rewrite themselves after every kill.',
    bonusAffixes: [
      { stat: 'spellPower', value: 24 },
      { stat: 'maxResource', value: 40 },
      { stat: 'cdr', value: 10 },
    ],
  },
  {
    id: 'frostcrown',
    name: 'Frostcrown of the Barrow',
    baseType: 'Rimeforged Crown',
    slot: 'helm',
    visual: 'crown',
    element: 'frost',
    desc: 'Enemies you chill or freeze shatter on death in an icy nova damaging nearby foes.',
    flavor: 'Cold enough to hush the whispers of the Ossuary.',
    bonusAffixes: [
      { stat: 'spellPower', value: 18 },
      { stat: 'armor', value: 22 },
      { stat: 'cdr', value: 12 },
      { stat: 'maxHp', value: 65 },
    ],
  },
  {
    id: 'fallen_king_crown',
    name: 'Crown of the Fallen Sovereign',
    baseType: 'Eclipse Greathelm',
    slot: 'helm',
    visual: 'greathelm',
    element: 'shadow',
    desc: 'Nearby party members gain +15% Damage and +20% Magic Find.',
    flavor: 'Taken from Malakor’s shattered dais.',
    bonusAffixes: [
      { stat: 'armor', value: 30 },
      { stat: 'maxHp', value: 85 },
      { stat: 'magicFind', value: 35 },
      { stat: 'critChance', value: 8 },
    ],
  },
  {
    id: 'nightveil_mantle',
    name: 'Nightveil Mantle',
    baseType: 'Shadowhide Coat',
    slot: 'armor',
    visual: 'demonhide',
    element: 'shadow',
    desc: 'Shadowstep, Phase Blink, and Earthshatter Leap grant +40% Move Speed and an absorb ward for 3s.',
    flavor: 'Woven from dusk mist and witch-hunter silk.',
    bonusAffixes: [
      { stat: 'armor', value: 36 },
      { stat: 'moveSpeed', value: 14 },
      { stat: 'agility', value: 10 },
      { stat: 'maxHp', value: 75 },
    ],
  },
  {
    id: 'vampiric_band',
    name: 'Sanguine Covenant Band',
    baseType: 'Bloodstone Ring',
    slot: 'ring',
    visual: 'ring',
    element: 'shadow',
    desc: 'Critical strikes heal you for 5% Max HP (1s internal cooldown) and boost Attack Speed.',
    flavor: 'A warm pulse beats inside the ruby bezel.',
    bonusAffixes: [
      { stat: 'critChance', value: 10 },
      { stat: 'lifeOnHit', value: 16 },
      { stat: 'attackPower', value: 14 },
      { stat: 'spellPower', value: 14 },
    ],
  },
  {
    id: 'galestrider_ring',
    name: 'Galestrider Loop',
    baseType: 'Tempest Ring',
    slot: 'ring',
    visual: 'ring',
    element: 'lightning',
    desc: 'Gain +18% Move Speed and +15% Attack & Cast Speed at all times.',
    flavor: 'Steps fall lighter than ash on wind.',
    bonusAffixes: [
      { stat: 'moveSpeed', value: 18 },
      { stat: 'attackSpeed', value: 15 },
      { stat: 'agility', value: 9 },
    ],
  },
  {
    id: 'eclipse_signet',
    name: 'Signet of the Blood Eclipse',
    baseType: 'Sovereign Amulet',
    slot: 'amulet',
    visual: 'amulet',
    element: 'fire',
    desc: 'Casting your Ultimate (R) immediately reduces all other skill cooldowns by 50%!',
    flavor: 'Two dark crescents orbit a core of living flame.',
    bonusAffixes: [
      { stat: 'attackPower', value: 18 },
      { stat: 'spellPower', value: 18 },
      { stat: 'cdr', value: 14 },
      { stat: 'critDamage', value: 30 },
    ],
  },
];

let itemCounter = 1;
export function nextItemId(): string {
  return `it_${Date.now().toString(36)}_${(itemCounter++).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRarity(magicFind: number, guaranteedMin?: Rarity, bossBoost: number = 0): Rarity {
  const mf = 1 + magicFind * 0.6 + bossBoost;
  const r = Math.random();
  let rolled: Rarity = 'common';
  if (r < Math.min(0.32, 0.032 * mf)) rolled = 'legendary';
  else if (r < Math.min(0.58, 0.12 * mf)) rolled = 'epic';
  else if (r < Math.min(0.82, 0.34 * mf)) rolled = 'rare';
  else if (r < Math.min(0.95, 0.68 * mf)) rolled = 'magic';
  else rolled = 'common';

  if (guaranteedMin && RARITY_ORDER[rolled] < RARITY_ORDER[guaranteedMin]) {
    return guaranteedMin;
  }
  return rolled;
}

const AFFIX_POOL_BY_SLOT: Record<EquipSlot, ItemStatKey[]> = {
  weapon: ['attackPower', 'spellPower', 'attackSpeed', 'critChance', 'critDamage', 'lifeOnHit', 'might', 'arcana', 'agility'],
  offhand: ['armor', 'maxHp', 'spellPower', 'attackPower', 'cdr', 'critChance', 'vitality', 'arcana', 'magicFind'],
  helm: ['armor', 'maxHp', 'maxResource', 'cdr', 'critChance', 'magicFind', 'vitality', 'arcana', 'might'],
  armor: ['armor', 'maxHp', 'moveSpeed', 'vitality', 'might', 'agility', 'cdr', 'magicFind'],
  ring: ['attackPower', 'spellPower', 'attackSpeed', 'critChance', 'critDamage', 'lifeOnHit', 'moveSpeed', 'magicFind'],
  amulet: ['attackPower', 'spellPower', 'cdr', 'critChance', 'critDamage', 'maxHp', 'moveSpeed', 'magicFind'],
};

function rollAffixValue(stat: ItemStatKey, itemLevel: number, rarityMult: number): number {
  const lvl = Math.max(1, itemLevel);
  switch (stat) {
    case 'attackPower':
    case 'spellPower':
      return Math.max(2, Math.round((3 + lvl * 2.1) * rarityMult * (0.85 + Math.random() * 0.35)));
    case 'armor':
      return Math.max(3, Math.round((4 + lvl * 2.6) * rarityMult * (0.85 + Math.random() * 0.35)));
    case 'maxHp':
      return Math.max(12, Math.round((16 + lvl * 9) * rarityMult * (0.85 + Math.random() * 0.35)));
    case 'maxResource':
      return Math.max(8, Math.round((10 + lvl * 3.5) * rarityMult));
    case 'attackSpeed':
      return Math.min(22, Math.max(3, Math.round((4 + lvl * 0.8) * rarityMult)));
    case 'moveSpeed':
      return Math.min(18, Math.max(3, Math.round((4 + lvl * 0.65) * rarityMult)));
    case 'critChance':
      return Math.min(15, Math.max(2, Math.round((2.5 + lvl * 0.55) * rarityMult)));
    case 'critDamage':
      return Math.min(45, Math.max(8, Math.round((10 + lvl * 1.9) * rarityMult)));
    case 'lifeOnHit':
      return Math.max(3, Math.round((3 + lvl * 1.4) * rarityMult));
    case 'cdr':
      return Math.min(14, Math.max(3, Math.round((3 + lvl * 0.55) * rarityMult)));
    case 'magicFind':
      return Math.min(40, Math.max(6, Math.round((8 + lvl * 1.8) * rarityMult)));
    case 'might':
    case 'vitality':
    case 'arcana':
    case 'agility':
      return Math.max(2, Math.round((2 + lvl * 0.9) * rarityMult));
  }
}

export function generateItem(options: {
  itemLevel: number;
  rarity?: Rarity;
  slot?: EquipSlot;
  classBias?: ClassId;
  magicFind?: number;
  guaranteedMin?: Rarity;
  bossBoost?: number;
  specificLegendary?: LegendaryPowerId;
}): ItemData {
  const lvl = Math.max(1, Math.min(15, Math.round(options.itemLevel)));
  const rarity = options.rarity ?? rollRarity(options.magicFind ?? 0, options.guaranteedMin, options.bossBoost ?? 0);

  // Legendary generation
  if (rarity === 'legendary' || options.specificLegendary) {
    let pool = LEGENDARY_TEMPLATES;
    if (options.specificLegendary) {
      pool = LEGENDARY_TEMPLATES.filter((t) => t.id === options.specificLegendary);
    } else if (options.slot) {
      const bySlot = LEGENDARY_TEMPLATES.filter((t) => t.slot === options.slot);
      if (bySlot.length > 0) pool = bySlot;
    } else if (options.classBias && Math.random() < 0.65) {
      const byCls = LEGENDARY_TEMPLATES.filter((t) => !t.classBias || t.classBias === options.classBias);
      if (byCls.length > 0) pool = byCls;
    }
    const tpl = pick(pool);
    const scale = 0.72 + lvl * 0.085;
    const basePower =
      tpl.slot === 'weapon'
        ? Math.round((16 + lvl * 4.8) * 1.25)
        : tpl.slot === 'armor' || tpl.slot === 'helm' || tpl.slot === 'offhand'
          ? Math.round((14 + lvl * 4.0) * 1.2)
          : Math.round(10 + lvl * 2.5);

    const affixes: ItemAffix[] = tpl.bonusAffixes.map((a) => ({
      stat: a.stat,
      value: Math.max(2, Math.round(a.value * scale)),
    }));

    return {
      id: nextItemId(),
      name: tpl.name,
      baseType: tpl.baseType,
      slot: tpl.slot,
      rarity: 'legendary',
      itemLevel: lvl,
      visual: tpl.visual,
      element: tpl.element,
      basePower,
      affixes,
      temper: 0,
      sellValue: Math.round(85 + lvl * 26),
      legendaryId: tpl.id,
      legendaryDesc: tpl.desc,
      flavor: tpl.flavor,
    };
  }

  // Standard item generation
  let candidates = BASE_TEMPLATES;
  if (options.slot) {
    candidates = candidates.filter((t) => t.slot === options.slot);
  }
  if (options.classBias && Math.random() < 0.68) {
    const classMatch = candidates.filter((t) => !t.classBias || t.classBias === options.classBias);
    if (classMatch.length > 0) candidates = classMatch;
  }
  const tpl = pick(candidates);

  const rarityMult =
    rarity === 'common' ? 0.85 : rarity === 'magic' ? 1.0 : rarity === 'rare' ? 1.18 : 1.38;
  const affixCount =
    rarity === 'common' ? 0 : rarity === 'magic' ? randInt(1, 2) : rarity === 'rare' ? randInt(3, 4) : randInt(4, 5);

  const basePower =
    tpl.slot === 'weapon'
      ? Math.round((10 + lvl * 4.2) * tpl.powerScale * rarityMult)
      : tpl.slot === 'armor'
        ? Math.round((11 + lvl * 3.8) * tpl.powerScale * rarityMult)
        : tpl.slot === 'helm' || tpl.slot === 'offhand'
          ? Math.round((8 + lvl * 2.9) * tpl.powerScale * rarityMult)
          : Math.round((5 + lvl * 2.0) * rarityMult);

  const pool = [...AFFIX_POOL_BY_SLOT[tpl.slot]];
  const affixes: ItemAffix[] = [];
  for (let i = 0; i < affixCount && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const stat = pool.splice(idx, 1)[0];
    affixes.push({ stat, value: rollAffixValue(stat, lvl, rarityMult) });
  }

  let name = tpl.baseType;
  let element: ElementType | undefined = undefined;
  if (rarity === 'magic') {
    const pre = pick(MAGIC_PREFIXES);
    element = pre.element;
    name = Math.random() < 0.55 ? `${pre.name} ${tpl.baseType}` : `${pre.name} ${tpl.baseType} ${pick(MAGIC_SUFFIXES)}`;
  } else if (rarity === 'rare' || rarity === 'epic') {
    const pre = pick(MAGIC_PREFIXES);
    element = pre.element ?? (rarity === 'epic' ? pick(['fire', 'frost', 'lightning', 'venom', 'shadow'] as ElementType[]) : undefined);
    name = `${pick(RARE_FIRST)}${pick(RARE_SECOND)}`;
  }

  const sellMult = rarity === 'common' ? 1 : rarity === 'magic' ? 2.1 : rarity === 'rare' ? 4.2 : 7.5;
  return {
    id: nextItemId(),
    name,
    baseType: tpl.baseType,
    slot: tpl.slot,
    rarity,
    itemLevel: lvl,
    visual: tpl.visual,
    element,
    basePower,
    affixes,
    temper: 0,
    sellValue: Math.round((10 + lvl * 5) * sellMult),
  };
}

export function createStarterGear(classId: ClassId): Partial<Record<EquipSlot, ItemData>> {
  if (classId === 'ironbound') {
    return {
      weapon: {
        id: nextItemId(),
        name: 'Vigil Broadsword',
        baseType: 'Iron Broadsword',
        slot: 'weapon',
        rarity: 'common',
        itemLevel: 1,
        visual: 'sword',
        basePower: 14,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      offhand: {
        id: nextItemId(),
        name: 'Lanternhold Buckler',
        baseType: 'Heraldic Kite Shield',
        slot: 'offhand',
        rarity: 'common',
        itemLevel: 1,
        visual: 'kite_shield',
        basePower: 10,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      armor: {
        id: nextItemId(),
        name: 'Watchman Hauberk',
        baseType: 'Riveted Hauberk',
        slot: 'armor',
        rarity: 'common',
        itemLevel: 1,
        visual: 'hauberk',
        basePower: 12,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      helm: {
        id: nextItemId(),
        name: 'Iron Cap',
        baseType: 'Iron Sallet',
        slot: 'helm',
        rarity: 'common',
        itemLevel: 1,
        visual: 'iron_helm',
        basePower: 8,
        affixes: [],
        temper: 0,
        sellValue: 6,
      },
    };
  }
  if (classId === 'weaver') {
    return {
      weapon: {
        id: nextItemId(),
        name: 'Apprentice Ash-Staff',
        baseType: 'Ashen Spire Staff',
        slot: 'weapon',
        rarity: 'common',
        itemLevel: 1,
        visual: 'staff',
        element: 'lightning',
        basePower: 14,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      offhand: {
        id: nextItemId(),
        name: 'Initiate Tome',
        baseType: 'Eclipse Grimoire',
        slot: 'offhand',
        rarity: 'common',
        itemLevel: 1,
        visual: 'grimoire',
        basePower: 8,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      armor: {
        id: nextItemId(),
        name: 'Ashen Robes',
        baseType: 'Archmage Vestments',
        slot: 'armor',
        rarity: 'common',
        itemLevel: 1,
        visual: 'vestments',
        basePower: 9,
        affixes: [],
        temper: 0,
        sellValue: 8,
      },
      helm: {
        id: nextItemId(),
        name: 'Acolyte Hood',
        baseType: 'Worn Hood',
        slot: 'helm',
        rarity: 'common',
        itemLevel: 1,
        visual: 'hood',
        basePower: 7,
        affixes: [],
        temper: 0,
        sellValue: 6,
      },
    };
  }
  return {
    weapon: {
      id: nextItemId(),
      name: 'Hunter Crossbow',
      baseType: 'Silver Crossbow',
      slot: 'weapon',
      rarity: 'common',
      itemLevel: 1,
      visual: 'crossbow',
      basePower: 14,
      affixes: [],
      temper: 0,
      sellValue: 8,
    },
    offhand: {
      id: nextItemId(),
      name: 'Silver Quiver',
      baseType: 'Hunter Quiver',
      slot: 'offhand',
      rarity: 'common',
      itemLevel: 1,
      visual: 'quiver',
      basePower: 8,
      affixes: [],
      temper: 0,
      sellValue: 8,
    },
    armor: {
      id: nextItemId(),
      name: 'Warden Coat',
      baseType: 'Stalker Leather Jerkin',
      slot: 'armor',
      rarity: 'common',
      itemLevel: 1,
      visual: 'tunic',
      basePower: 10,
      affixes: [],
      temper: 0,
      sellValue: 8,
    },
    helm: {
      id: nextItemId(),
      name: 'Stalker Brim',
      baseType: 'Witch-Hunter Brim',
      slot: 'helm',
      rarity: 'common',
      itemLevel: 1,
      visual: 'witch_hat',
      basePower: 7,
      affixes: [],
      temper: 0,
      sellValue: 6,
    },
  };
}

export function extractVisualGear(classId: ClassId, eq: Partial<Record<EquipSlot, ItemData>>): VisualGear {
  const defaultWeapon: WeaponVisual =
    classId === 'ironbound' ? 'sword' : classId === 'weaver' ? 'staff' : 'crossbow';
  const defaultArmor: ArmorVisual =
    classId === 'ironbound' ? 'hauberk' : classId === 'weaver' ? 'vestments' : 'tunic';

  const hasLegendary = Object.values(eq).some((it) => it && it.rarity === 'legendary');

  return {
    weapon: (eq.weapon?.visual as WeaponVisual) ?? defaultWeapon,
    weaponRarity: eq.weapon?.rarity ?? 'common',
    weaponElement: eq.weapon?.element,
    weaponTemper: eq.weapon?.temper ?? 0,
    offhand: (eq.offhand?.visual as OffhandVisual) ?? 'none',
    offhandRarity: eq.offhand?.rarity ?? 'common',
    helm: (eq.helm?.visual as HelmVisual) ?? 'none',
    helmRarity: eq.helm?.rarity ?? 'common',
    armor: (eq.armor?.visual as ArmorVisual) ?? defaultArmor,
    armorRarity: eq.armor?.rarity ?? 'common',
    hasLegendary,
  };
}

export function itemEffectivePower(item: ItemData): number {
  const temperMult = 1 + (item.temper || 0) * 0.14;
  return Math.round(item.basePower * temperMult);
}

export function temperCost(item: ItemData): number {
  const rMult = RARITY_ORDER[item.rarity] * 0.45 + 1;
  return Math.round((45 + item.itemLevel * 18) * Math.pow(1.65, item.temper) * rMult);
}

export function gambleCost(level: number, slot: EquipSlot): number {
  const slotMult = slot === 'weapon' ? 1.25 : slot === 'ring' || slot === 'amulet' ? 1.15 : 1.0;
  return Math.round((55 + level * 22) * slotMult);
}

export interface VendorOffer {
  id: string;
  name: string;
  description: string;
  cost: number;
  kind: 'hp_potion' | 'mp_potion' | 'elixir_fury' | 'elixir_iron' | 'elixir_fortune';
}

export const VENDOR_OFFERS: VendorOffer[] = [
  {
    id: 'buy_hp_pot',
    name: 'Crimson Flask (+2)',
    description: 'Restores 48% Max HP immediately.',
    cost: 30,
    kind: 'hp_potion',
  },
  {
    id: 'buy_mp_pot',
    name: 'Aether Vial (+2)',
    description: 'Restores 55% Max Resource immediately.',
    cost: 25,
    kind: 'mp_potion',
  },
  {
    id: 'buy_elixir_fury',
    name: 'Elixir of Fury (5 min)',
    description: '+18% Attack/Spell Power & +12% Attack Speed.',
    cost: 85,
    kind: 'elixir_fury',
  },
  {
    id: 'buy_elixir_iron',
    name: 'Elixir of Ironblood (5 min)',
    description: '+25% Armor & +18% Max HP.',
    cost: 85,
    kind: 'elixir_iron',
  },
  {
    id: 'buy_elixir_fortune',
    name: 'Elixir of Fortune (5 min)',
    description: '+40% Magic Find & +10% Move Speed.',
    cost: 95,
    kind: 'elixir_fortune',
  },
];

export function computeCharacterStats(
  classId: ClassId,
  level: number,
  allocatedStats: Record<StatKey, number>,
  talents: Record<string, number>,
  equipment: Partial<Record<EquipSlot, ItemData>>,
  buffs: ActiveBuff[] = [],
  now: number = Date.now()
): ComputedStats {
  const cls = CLASSES[classId];
  let might = cls.baseStats.might + (allocatedStats.might || 0);
  let vitality = cls.baseStats.vitality + (allocatedStats.vitality || 0);
  let arcana = cls.baseStats.arcana + (allocatedStats.arcana || 0);
  let agility = cls.baseStats.agility + (allocatedStats.agility || 0);

  let attackPower = 12 + level * 3.5;
  let spellPower = 12 + level * 3.5;
  let armor = 8 + level * 2.5;
  let maxHp = cls.baseHp + (level - 1) * cls.hpPerLevel;
  let maxResource = cls.baseResource + (level - 1) * cls.resourcePerLevel;
  let attackSpeedPct = 0;
  let moveSpeedPct = 0;
  let critChance = 8; // percent
  let critDamage = 165; // percent
  let lifeOnHit = 0;
  let cdr = 0;
  let magicFind = 0;
  let element: ElementType = 'physical';
  const legendaries: LegendaryPowerId[] = [];

  for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet'] as EquipSlot[]) {
    const it = equipment[slot];
    if (!it) continue;
    const eff = itemEffectivePower(it);
    if (slot === 'weapon') {
      attackPower += eff;
      spellPower += eff;
      if (it.element) element = it.element;
    } else if (slot === 'armor' || slot === 'helm' || slot === 'offhand') {
      armor += eff;
      if (slot === 'offhand' && (it.visual === 'grimoire' || it.visual === 'orb')) {
        spellPower += Math.round(eff * 0.9);
      } else if (slot === 'offhand' && (it.visual === 'quiver' || it.visual === 'dirk')) {
        attackPower += Math.round(eff * 0.85);
      }
    } else {
      attackPower += Math.round(eff * 0.5);
      spellPower += Math.round(eff * 0.5);
    }

    if (it.legendaryId) legendaries.push(it.legendaryId);

    for (const af of it.affixes) {
      switch (af.stat) {
        case 'attackPower': attackPower += af.value; break;
        case 'spellPower': spellPower += af.value; break;
        case 'armor': armor += af.value; break;
        case 'maxHp': maxHp += af.value; break;
        case 'maxResource': maxResource += af.value; break;
        case 'attackSpeed': attackSpeedPct += af.value; break;
        case 'moveSpeed': moveSpeedPct += af.value; break;
        case 'critChance': critChance += af.value; break;
        case 'critDamage': critDamage += af.value; break;
        case 'lifeOnHit': lifeOnHit += af.value; break;
        case 'cdr': cdr += af.value; break;
        case 'magicFind': magicFind += af.value; break;
        case 'might': might += af.value; break;
        case 'vitality': vitality += af.value; break;
        case 'arcana': arcana += af.value; break;
        case 'agility': agility += af.value; break;
      }
    }
  }

  // Primary stats contribution
  attackPower += might * 2.1 + agility * 1.4;
  spellPower += arcana * 2.6;
  maxHp += vitality * 13 + might * 2;
  maxResource += arcana * 3.5;
  armor += vitality * 1.2 + might * 0.8;
  critChance += agility * 0.55;
  attackSpeedPct += agility * 0.55;

  // Talent contributions
  const t = (id: string) => talents[id] || 0;
  if (classId === 'ironbound') {
    armor *= 1 + t('ib_jugg_1') * 0.15;
    maxHp += t('ib_jugg_1') * 25;
    attackSpeedPct += t('ib_exec_1') * 8;
    critChance += t('ib_exec_1') * 5;
  } else if (classId === 'weaver') {
    spellPower *= 1 + t('aw_pyro_1') * 0.1;
    critChance += t('aw_pyro_1') * 6;
    cdr += t('aw_cryo_1') * 7;
    maxResource += t('aw_cryo_1') * 18;
  } else if (classId === 'nightstalker') {
    critChance += t('ns_exec_1') * 7;
    critDamage += t('ns_exec_1') * 20;
    attackSpeedPct += t('ns_venom_1') * 10;
    lifeOnHit += t('ns_venom_1') * 12;
  }

  // Legendary passive bonuses
  if (legendaries.includes('galestrider_ring')) {
    moveSpeedPct += 18;
    attackSpeedPct += 15;
  }

  // Active buffs
  for (const b of buffs) {
    if (b.expiresAt <= now) continue;
    if (b.id === 'war_banner') {
      attackSpeedPct += 22;
      armor *= 1.25;
    } else if (b.id === 'shadow_cloak') {
      moveSpeedPct += 35;
    } else if (b.id === 'nightveil_speed') {
      moveSpeedPct += 40;
    } else if (b.id === 'night_stalking') {
      moveSpeedPct += 15;
    } else if (b.id === 'soulrender_surge') {
      spellPower *= 1.22;
    } else if (b.id === 'vampiric_haste') {
      attackSpeedPct += 18;
    } else if (b.id === 'crown_aura') {
      attackPower *= 1.15;
      spellPower *= 1.15;
      magicFind += 20;
    } else if (b.id === 'elixir_fury') {
      attackPower *= 1.18;
      spellPower *= 1.18;
      attackSpeedPct += 12;
    } else if (b.id === 'elixir_iron') {
      armor *= 1.25;
      maxHp *= 1.18;
    } else if (b.id === 'elixir_fortune') {
      magicFind += 40;
      moveSpeedPct += 10;
    }
  }

  const moveSpeed = Math.min(13.2, cls.baseMoveSpeed * (1 + Math.min(70, moveSpeedPct) / 100));

  return {
    maxHp: Math.round(maxHp),
    maxResource: Math.round(maxResource),
    resourceRegen: cls.resourceRegen + arcana * 0.25,
    hpRegen: 2.2 + vitality * 0.25,
    attackPower: Math.round(attackPower),
    spellPower: Math.round(spellPower),
    armor: Math.round(armor),
    attackSpeed: Math.min(2.3, 1 + attackSpeedPct / 100),
    moveSpeed,
    critChance: Math.min(0.75, critChance / 100),
    critDamage: critDamage / 100,
    lifeOnHit: Math.round(lifeOnHit),
    cdr: Math.min(0.45, cdr / 100),
    magicFind: Math.min(2.0, magicFind / 100),
    might: Math.round(might),
    vitality: Math.round(vitality),
    arcana: Math.round(arcana),
    agility: Math.round(agility),
    element,
    legendaries,
  };
}

export function itemScore(item: ItemData, classId: ClassId): number {
  let score = itemEffectivePower(item) * 2.2 + RARITY_ORDER[item.rarity] * 18;
  for (const a of item.affixes) {
    if (a.stat === 'attackPower') score += a.value * (classId === 'weaver' ? 0.3 : 2.1);
    else if (a.stat === 'spellPower') score += a.value * (classId === 'weaver' ? 2.2 : 0.3);
    else if (a.stat === 'armor') score += a.value * 1.1;
    else if (a.stat === 'maxHp') score += a.value * 0.35;
    else if (a.stat === 'critChance') score += a.value * 3.5;
    else if (a.stat === 'attackSpeed') score += a.value * 2.2;
    else if (a.stat === 'moveSpeed') score += a.value * 1.6;
    else score += a.value * 1.2;
  }
  if (item.legendaryId) score += 65;
  return Math.round(score);
}
