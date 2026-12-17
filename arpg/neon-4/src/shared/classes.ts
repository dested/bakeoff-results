import type { ClassId, ElementType, SkillSlot, StatKey } from './types';

export interface SkillDef {
  slot: SkillSlot;
  id: string;
  name: string;
  keyLabel: string;
  icon: string;
  unlockLevel: number;
  cooldownMs: number;
  resourceCost: number;
  range: number;
  element: ElementType;
  description: string;
}

export interface TalentDef {
  id: string;
  classId: ClassId;
  path: 'A' | 'B';
  pathName: string;
  tier: 1 | 2 | 3;
  name: string;
  maxRank: number;
  reqLevel: number;
  icon: string;
  description: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  resourceName: string;
  resourceColor: string;
  accentColor: string;
  description: string;
  baseHp: number;
  hpPerLevel: number;
  baseResource: number;
  resourcePerLevel: number;
  resourceRegen: number;
  baseMoveSpeed: number;
  baseStats: Record<StatKey, number>;
  primaryStat: StatKey;
  skills: Record<SkillSlot, SkillDef>;
  talents: TalentDef[];
}

export function xpForLevel(level: number): number {
  // Fast, exciting pacing tailored for a 30-minute multiplayer session
  return Math.round(90 * Math.pow(level, 1.55) + 40 * level);
}

export const MAX_LEVEL = 20;

export const CLASSES: Record<ClassId, ClassDef> = {
  ironbound: {
    id: 'ironbound',
    name: 'Ironbound',
    title: 'Oathsworn Juggernaut',
    resourceName: 'Resolve',
    resourceColor: '#e07b28',
    accentColor: '#d98a36',
    description:
      'Armored frontline titan who leaps into hordes, stuns and sunders foes, rallies allies with battle banners, and cleaves through steel.',
    baseHp: 185,
    hpPerLevel: 26,
    baseResource: 100,
    resourcePerLevel: 6,
    resourceRegen: 9,
    baseMoveSpeed: 7.4,
    baseStats: { might: 10, vitality: 10, arcana: 4, agility: 6 },
    primaryStat: 'might',
    skills: {
      lmb: {
        slot: 'lmb',
        id: 'cleave_strike',
        name: 'Cleave Strike',
        keyLabel: 'LMB',
        icon: 'cleave',
        unlockLevel: 1,
        cooldownMs: 560,
        resourceCost: 0,
        range: 3.1,
        element: 'physical',
        description:
          'Wide steel arc cleaving up to 3 foes for 105% Attack Power and restoring 10 Resolve. Every 3rd strike crushes for +35% damage.',
      },
      rmb: {
        slot: 'rmb',
        id: 'shield_bash',
        name: 'Shield Bash',
        keyLabel: 'RMB',
        icon: 'bash',
        unlockLevel: 1,
        cooldownMs: 3600,
        resourceCost: 18,
        range: 3.6,
        element: 'physical',
        description:
          'Slam enemies in a frontal cone for 145% Attack Power, stunning them for 1.5s and applying Sunder (-25% Armor for 5s).',
      },
      q: {
        slot: 'q',
        id: 'whirlwind',
        name: 'Whirlwind',
        keyLabel: 'Q',
        icon: 'whirlwind',
        unlockLevel: 1,
        cooldownMs: 5200,
        resourceCost: 28,
        range: 3.4,
        element: 'physical',
        description:
          'Become a spinning cyclone of steel for 2.2s while moving, slashing all nearby enemies every 0.3s for 68% Attack Power.',
      },
      w: {
        slot: 'w',
        id: 'earthshatter_leap',
        name: 'Earthshatter Leap',
        keyLabel: 'W',
        icon: 'leap',
        unlockLevel: 2,
        cooldownMs: 6500,
        resourceCost: 22,
        range: 10.5,
        element: 'fire',
        description:
          'Vault to the target location and shatter the earth for 195% Attack Power in a 4.2u radius, knocking enemies back.',
      },
      e: {
        slot: 'e',
        id: 'war_banner',
        name: "Warlord's Banner",
        keyLabel: 'E',
        icon: 'banner',
        unlockLevel: 3,
        cooldownMs: 14000,
        resourceCost: 25,
        range: 9.0,
        element: 'fire',
        description:
          'Plant a gilded battle standard for 12s. Nearby allies gain +22% Attack Speed, +25% Armor, and steady HP regeneration.',
      },
      r: {
        slot: 'r',
        id: 'aegis_embers',
        name: 'Aegis of Embers',
        keyLabel: 'R',
        icon: 'aegis',
        unlockLevel: 3,
        cooldownMs: 18000,
        resourceCost: 35,
        range: 4.5,
        element: 'fire',
        description:
          'Ignite your armor for 8s, gaining an absorb shield equal to 45% Max HP and pulsing burning shockwaves every 1.4s.',
      },
    },
    talents: [
      {
        id: 'ib_jugg_1',
        classId: 'ironbound',
        path: 'A',
        pathName: 'Juggernaut',
        tier: 1,
        name: 'Bulwark Plating',
        maxRank: 3,
        reqLevel: 2,
        icon: 'shield',
        description: '+15% Armor and +25 Max HP per rank.',
      },
      {
        id: 'ib_jugg_2',
        classId: 'ironbound',
        path: 'A',
        pathName: 'Juggernaut',
        tier: 2,
        name: 'Vanguard Rally',
        maxRank: 2,
        reqLevel: 4,
        icon: 'banner',
        description: "Warlord's Banner heals nearby allies twice as fast and Earthshatter Leap pulls enemies inward instead of pushing.",
      },
      {
        id: 'ib_jugg_3',
        classId: 'ironbound',
        path: 'A',
        pathName: 'Juggernaut',
        tier: 3,
        name: 'Molten Thorns',
        maxRank: 2,
        reqLevel: 6,
        icon: 'aegis',
        description: 'Aegis of Embers shield is +35% stronger and reflects scorching fire back at attackers.',
      },
      {
        id: 'ib_exec_1',
        classId: 'ironbound',
        path: 'B',
        pathName: 'Executioner',
        tier: 1,
        name: 'Brutal Momentum',
        maxRank: 3,
        reqLevel: 2,
        icon: 'cleave',
        description: '+8% Attack Speed and +5% Crit Chance per rank.',
      },
      {
        id: 'ib_exec_2',
        classId: 'ironbound',
        path: 'B',
        pathName: 'Executioner',
        tier: 2,
        name: 'Searing Cyclone',
        maxRank: 2,
        reqLevel: 4,
        icon: 'whirlwind',
        description: 'Whirlwind ignites enemies and deals +25% bonus damage per rank.',
      },
      {
        id: 'ib_exec_3',
        classId: 'ironbound',
        path: 'B',
        pathName: 'Executioner',
        tier: 3,
        name: "Reaper's Verdict",
        maxRank: 2,
        reqLevel: 6,
        icon: 'bash',
        description: 'Deal +35% bonus damage to enemies below 40% HP and restore 6% Max HP on kills.',
      },
    ],
  },

  weaver: {
    id: 'weaver',
    name: 'Ashen Weaver',
    title: 'Eclipse Arcanist',
    resourceName: 'Aether',
    resourceColor: '#3f84f4',
    accentColor: '#69a6ff',
    description:
      'Master of fire, frost, and void storms. Freezes charging packs solid, chains lightning through brittle foes, blinks past peril, and bends gravity.',
    baseHp: 132,
    hpPerLevel: 18,
    baseResource: 140,
    resourcePerLevel: 12,
    resourceRegen: 15,
    baseMoveSpeed: 7.7,
    baseStats: { might: 4, vitality: 7, arcana: 12, agility: 7 },
    primaryStat: 'arcana',
    skills: {
      lmb: {
        slot: 'lmb',
        id: 'aether_bolt',
        name: 'Aether Bolt',
        keyLabel: 'LMB',
        icon: 'bolt',
        unlockLevel: 1,
        cooldownMs: 490,
        resourceCost: 0,
        range: 14.5,
        element: 'lightning',
        description:
          'Fire a crisp arcane shard dealing 100% Spell Power in a small splash and restoring 9 Aether.',
      },
      rmb: {
        slot: 'rmb',
        id: 'cinder_orb',
        name: 'Cinder Orb',
        keyLabel: 'RMB',
        icon: 'fireball',
        unlockLevel: 1,
        cooldownMs: 3200,
        resourceCost: 26,
        range: 14.0,
        element: 'fire',
        description:
          'Hurl a blazing molten sphere that detonates for 185% Spell Power and leaves burning scorched ground for 4s.',
      },
      q: {
        slot: 'q',
        id: 'frost_nova',
        name: 'Frost Nova',
        keyLabel: 'Q',
        icon: 'frostnova',
        unlockLevel: 1,
        cooldownMs: 5800,
        resourceCost: 28,
        range: 5.4,
        element: 'frost',
        description:
          'Erupt jagged ice around you for 135% Spell Power, freezing nearby enemies solid for 2.3s and making them Brittle (+25% damage taken).',
      },
      w: {
        slot: 'w',
        id: 'chain_lightning',
        name: 'Chain Lightning',
        keyLabel: 'W',
        icon: 'lightning',
        unlockLevel: 2,
        cooldownMs: 4600,
        resourceCost: 30,
        range: 13.5,
        element: 'lightning',
        description:
          'Unleash an electric arc jumping across up to 5 enemies for 155% Spell Power (+35% bonus damage to Frozen or Chilled targets!).',
      },
      e: {
        slot: 'e',
        id: 'phase_blink',
        name: 'Phase Blink',
        keyLabel: 'E',
        icon: 'blink',
        unlockLevel: 3,
        cooldownMs: 6200,
        resourceCost: 20,
        range: 10.5,
        element: 'shadow',
        description:
          'Teleport instantly through space to your cursor, detonating an Aether Decoy behind you that damages and chills pursuers.',
      },
      r: {
        slot: 'r',
        id: 'eclipse_singularity',
        name: 'Eclipse Singularity',
        keyLabel: 'R',
        icon: 'singularity',
        unlockLevel: 3,
        cooldownMs: 16500,
        resourceCost: 48,
        range: 13.0,
        element: 'shadow',
        description:
          'Tear open a void vortex for 4.2s that pulls enemies inward and pulses devastating arcane waves every 0.6s.',
      },
    },
    talents: [
      {
        id: 'aw_pyro_1',
        classId: 'weaver',
        path: 'A',
        pathName: 'Pyromancer',
        tier: 1,
        name: 'Kindled Core',
        maxRank: 3,
        reqLevel: 2,
        icon: 'fireball',
        description: '+10% Spell Power and +6% Crit Chance per rank.',
      },
      {
        id: 'aw_pyro_2',
        classId: 'weaver',
        path: 'A',
        pathName: 'Pyromancer',
        tier: 2,
        name: 'Volcanic Wake',
        maxRank: 2,
        reqLevel: 4,
        icon: 'fireball',
        description: 'Cinder Orb scorched ground is 40% wider and deals +35% burning damage per rank.',
      },
      {
        id: 'aw_pyro_3',
        classId: 'weaver',
        path: 'A',
        pathName: 'Pyromancer',
        tier: 3,
        name: 'Combustion Surge',
        maxRank: 2,
        reqLevel: 6,
        icon: 'lightning',
        description: 'Critical spell hits ignite enemies and restore 12 Aether.',
      },
      {
        id: 'aw_cryo_1',
        classId: 'weaver',
        path: 'B',
        pathName: 'Cryo-Void',
        tier: 1,
        name: 'Aether Flow',
        maxRank: 3,
        reqLevel: 2,
        icon: 'frostnova',
        description: '+7% Cooldown Reduction and +18 Max Aether per rank.',
      },
      {
        id: 'aw_cryo_2',
        classId: 'weaver',
        path: 'B',
        pathName: 'Cryo-Void',
        tier: 2,
        name: 'Shatter Resonance',
        maxRank: 2,
        reqLevel: 4,
        icon: 'frostnova',
        description: 'Frost Nova range +1.5u and killing a Frozen enemy reduces Frost Nova cooldown by 1.5s.',
      },
      {
        id: 'aw_cryo_3',
        classId: 'weaver',
        path: 'B',
        pathName: 'Cryo-Void',
        tier: 3,
        name: 'Event Horizon',
        maxRank: 2,
        reqLevel: 6,
        icon: 'singularity',
        description: 'Eclipse Singularity chills all enemies inside and pulses +30% stronger arcane damage.',
      },
    ],
  },

  nightstalker: {
    id: 'nightstalker',
    name: 'Nightstalker',
    title: 'Witch-Hunter Assassin',
    resourceName: 'Focus',
    resourceColor: '#36c779',
    accentColor: '#48e08e',
    description:
      'Relentless mobile slayer blending piercing silver bolts, blade volleys, shadow ambushes, toxic snares, and team-amplifying prey marks.',
    baseHp: 152,
    hpPerLevel: 21,
    baseResource: 100,
    resourcePerLevel: 6,
    resourceRegen: 16,
    baseMoveSpeed: 8.3,
    baseStats: { might: 7, vitality: 7, arcana: 5, agility: 12 },
    primaryStat: 'agility',
    skills: {
      lmb: {
        slot: 'lmb',
        id: 'silver_shot',
        name: 'Silver Shot',
        keyLabel: 'LMB',
        icon: 'arrow',
        unlockLevel: 1,
        cooldownMs: 430,
        resourceCost: 0,
        range: 13.5,
        element: 'physical',
        description:
          'Fire a fast silver-tipped bolt dealing 96% Attack Power with +10% bonus Crit Chance and restoring 8 Focus.',
      },
      rmb: {
        slot: 'rmb',
        id: 'fan_daggers',
        name: 'Fan of Daggers',
        keyLabel: 'RMB',
        icon: 'daggers',
        unlockLevel: 1,
        cooldownMs: 2800,
        resourceCost: 22,
        range: 9.5,
        element: 'venom',
        description:
          'Throw 7 piercing cursed blades in a wide fan. Close-range shotgun hits shred single targets and inflict Poison.',
      },
      q: {
        slot: 'q',
        id: 'shadowstep',
        name: 'Shadowstep',
        keyLabel: 'Q',
        icon: 'shadowstep',
        unlockLevel: 1,
        cooldownMs: 5400,
        resourceCost: 18,
        range: 9.5,
        element: 'shadow',
        description:
          'Vanish in dark mist and reappear at target point, gaining 1.8s Shadow Cloak (+35% speed, sheds aggro) and guaranteed next Crit!',
      },
      w: {
        slot: 'w',
        id: 'blight_snare',
        name: 'Blight Snare',
        keyLabel: 'W',
        icon: 'trap',
        unlockLevel: 2,
        cooldownMs: 6200,
        resourceCost: 24,
        range: 10.5,
        element: 'venom',
        description:
          'Hurl an alchemical venom flask creating a 5s toxic cloud that slows enemies by 45% and inflicts heavy stacking Poison.',
      },
      e: {
        slot: 'e',
        id: 'mark_prey',
        name: 'Mark of the Prey',
        keyLabel: 'E',
        icon: 'mark',
        unlockLevel: 3,
        cooldownMs: 8500,
        resourceCost: 15,
        range: 15.0,
        element: 'shadow',
        description:
          'Brand a target for 10s: ALL players deal +25% bonus damage to it. When it dies, it bursts to heal nearby allies for 14% Max HP!',
      },
      r: {
        slot: 'r',
        id: 'phantom_barrage',
        name: 'Phantom Barrage',
        keyLabel: 'R',
        icon: 'barrage',
        unlockLevel: 3,
        cooldownMs: 15000,
        resourceCost: 38,
        range: 14.0,
        element: 'shadow',
        description:
          'Unleash a relentless storm of 16 piercing spectral arrows toward your cursor over 2.2s while strafing freely!',
      },
    },
    talents: [
      {
        id: 'ns_exec_1',
        classId: 'nightstalker',
        path: 'A',
        pathName: 'Shadow Executioner',
        tier: 1,
        name: 'Lethal Precision',
        maxRank: 3,
        reqLevel: 2,
        icon: 'arrow',
        description: '+7% Crit Chance and +20% Crit Damage per rank.',
      },
      {
        id: 'ns_exec_2',
        classId: 'nightstalker',
        path: 'A',
        pathName: 'Shadow Executioner',
        tier: 2,
        name: 'Night Stalking',
        maxRank: 2,
        reqLevel: 4,
        icon: 'shadowstep',
        description: 'Kills reduce Shadowstep cooldown by 2.0s and grant +15% Move Speed for 3s.',
      },
      {
        id: 'ns_exec_3',
        classId: 'nightstalker',
        path: 'A',
        pathName: 'Shadow Executioner',
        tier: 3,
        name: 'Phantom Fury',
        maxRank: 2,
        reqLevel: 6,
        icon: 'barrage',
        description: 'Phantom Barrage fires piercing shadow lances for +30% damage per rank.',
      },
      {
        id: 'ns_venom_1',
        classId: 'nightstalker',
        path: 'B',
        pathName: 'Venom Warden',
        tier: 1,
        name: 'Alchemical Edge',
        maxRank: 3,
        reqLevel: 2,
        icon: 'trap',
        description: '+10% Attack Speed and +12 Life on Hit per rank.',
      },
      {
        id: 'ns_venom_2',
        classId: 'nightstalker',
        path: 'B',
        pathName: 'Venom Warden',
        tier: 2,
        name: 'Virulent Cloud',
        maxRank: 2,
        reqLevel: 4,
        icon: 'trap',
        description: 'Blight Snare radius +35% and Poison ticks deal +40% damage per rank.',
      },
      {
        id: 'ns_venom_3',
        classId: 'nightstalker',
        path: 'B',
        pathName: 'Venom Warden',
        tier: 3,
        name: "Hunter's Feast",
        maxRank: 2,
        reqLevel: 6,
        icon: 'mark',
        description: 'Mark of the Prey increases all damage by +35% and triggers a poison burst on death.',
      },
    ],
  },
};

export function getTalentDef(talentId: string): TalentDef | undefined {
  for (const cls of Object.values(CLASSES)) {
    const found = cls.talents.find((t) => t.id === talentId);
    if (found) return found;
  }
  return undefined;
}
