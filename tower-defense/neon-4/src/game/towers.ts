import type { BranchKey, TowerDef, TowerId, TowerInstance, TowerUpgradeTier } from './types';

export const SELL_REFUND_RATIO = 0.72;
export const ELEVATED_RANGE_MULT = 1.15;

export const TOWER_LIST: TowerDef[] = [
  {
    id: 'sundew',
    name: 'Sundew Sprayer',
    shortName: 'Sundew',
    hotkey: '1',
    cost: 65,
    role: 'Sticky Resin Primer & Slow',
    weakness: 'Bounces off Armored Scarabs & Mirror Shields',
    description:
      'Spits rapid amber sap globs that stack Resin (up to 3×, slowing up to 36%). Primes targets for Kiln Ignite and Needle/Bramble bonus damage.',
    synergies: ['Kiln detonates Resin (Amber Ignite)', 'Needle & Bramble deal +30% to Resined'],
    color: '#d9822b',
    accent: '#ffcf6e',
    base: {
      range: 145,
      fireRate: 1.5,
      damage: 10,
      projectileSpeed: 420,
    },
    branches: {
      a: [
        {
          id: 'sundew:pitch',
          branch: 'a',
          tier: 2,
          name: 'Pitch Lobber',
          shortName: 'Pitch Lobber',
          cost: 85,
          summary: 'Lobs heavy resin bombs in AoE. Reaching 3 Resin stacks Snares enemies for 0.9s.',
          synergyNote: 'Massive AoE Resin spreader for Lantern Kiln & Bramble.',
          range: 168,
          fireRate: 0.78,
          damage: 22,
          splashRadius: 56,
          projectileSpeed: 290,
        },
        {
          id: 'sundew:mire',
          branch: 'a',
          tier: 3,
          name: 'Amber Mire',
          shortName: 'Amber Mire',
          cost: 145,
          summary: 'Impacts leave bubbling Resin Pools for 4.5s that coat, slow, and damage every bug crossing.',
          synergyNote: 'Turns choke points into permanent fuel traps for Solar Flare & Kilns.',
          range: 185,
          fireRate: 0.85,
          damage: 38,
          splashRadius: 68,
          projectileSpeed: 310,
        },
      ],
      b: [
        {
          id: 'sundew:lens',
          branch: 'b',
          tier: 2,
          name: 'Sun-Glass Focus',
          shortName: 'Sun-Glass',
          cost: 95,
          summary: 'Continuous magnifying heat-ray ramping to 2.4× DPS; detonates Resin stacks into Amber Ignite.',
          synergyNote: 'Needs Resin or Armor-Shred to melt heavy shells; cannot hit Cloaked Moths.',
          range: 165,
          fireRate: 1.0,
          damage: 28,
        },
        {
          id: 'sundew:helios',
          branch: 'b',
          tier: 3,
          name: 'Helios Beam',
          shortName: 'Helios Beam',
          cost: 155,
          summary: 'Searing lens beam ramps to 3.2× DPS and triggers Wildfire bursts when burning Resined/Shredded foes.',
          synergyNote: 'Cascading Wildfire burns pair with Pitch Lobber & Burrow-Root Shred.',
          range: 185,
          fireRate: 1.0,
          damage: 48,
        },
      ],
    },
  },

  {
    id: 'mist',
    name: 'Mist Atomizer',
    shortName: 'Mist',
    hotkey: '2',
    cost: 95,
    role: 'Drench Slow, Reveal & Conductive Aura',
    weakness: 'Very low direct DPS; cannot kill waves alone',
    description:
      'Sprays cool copper-sulfate mist rings that slow 22%, reveal Cloaked Veil-Moths, block Mole-Grub burrowing, and make bugs Conductive.',
    synergies: ['Voltaic chains +3 & +55% dmg vs Misted', 'Reveals Veil-Moths & waterlogs Mole-Grubs'],
    color: '#34b3b8',
    accent: '#9cf6f6',
    base: {
      range: 142,
      fireRate: 0.72,
      damage: 3,
    },
    branches: {
      a: [
        {
          id: 'mist:frost',
          branch: 'a',
          tier: 2,
          name: 'Frost-Dew Still',
          shortName: 'Frost-Dew',
          cost: 105,
          summary: 'Chills drenched bugs until they Crystallize (frozen 1.5s, taking +65% Shatter dmg from Needle/Bramble).',
          synergyNote: 'Sets up massive Shatter bursts with Glass Needle & Briar Cluster.',
          range: 158,
          fireRate: 0.85,
          damage: 5,
        },
        {
          id: 'mist:rime',
          branch: 'a',
          tier: 3,
          name: 'Rime Conservatory',
          shortName: 'Rime Still',
          cost: 150,
          summary: 'Rapidly freezes packs; Shattering a Crystallized bug detonates an Ice-Dew Nova chilling neighbors.',
          synergyNote: 'Chain-freezes entire late-game waves and interrupts bosses.',
          range: 175,
          fireRate: 1.05,
          damage: 8,
        },
      ],
      b: [
        {
          id: 'mist:lure',
          branch: 'b',
          tier: 2,
          name: 'Nectar Lure',
          shortName: 'Nectar Lure',
          cost: 100,
          summary: 'Intoxicating orchid vapor staggers bugs backward slightly and grants +35% Dew on kills inside mist.',
          synergyNote: 'Greed economy engine — pays for itself if placed near front kill-boxes.',
          range: 158,
          fireRate: 0.82,
          damage: 4,
        },
        {
          id: 'mist:sovereign',
          branch: 'b',
          tier: 3,
          name: 'Sovereign Perfume',
          shortName: 'Sovereign',
          cost: 145,
          summary: 'Disables enemy healing/regen (-100%), dissolves Prism Shields over time, and grants +50% bonus Dew.',
          synergyNote: 'Hard-counters Spore-Menders, Mirror Cicadas, and Goliath regeneration.',
          range: 176,
          fireRate: 0.95,
          damage: 7,
        },
      ],
    },
  },

  {
    id: 'bramble',
    name: 'Bramble Mortar',
    shortName: 'Bramble',
    hotkey: '3',
    cost: 115,
    role: 'Ground Artillery & Armor Shred',
    weakness: 'Ground-only shells miss Airborne Wasps & Moths (unless Briar Cluster)',
    description:
      'Lobs heavy thorny pods onto ground crawlers that burst in AoE and apply Shredded (-50% armor). Devastates packed Ironback Scarabs.',
    synergies: ['Shred exposes Scarabs for Sundew/Voltaic', '+30% dmg vs Resined, Shatters Crystallized'],
    color: '#6ea84f',
    accent: '#c7e88b',
    base: {
      range: 205,
      fireRate: 0.46,
      damage: 34,
      splashRadius: 58,
      projectileSpeed: 230,
    },
    branches: {
      a: [
        {
          id: 'bramble:roots',
          branch: 'a',
          tier: 2,
          name: 'Burrow-Root Trap',
          shortName: 'Burrow-Root',
          cost: 110,
          summary: 'Pods sprout thorny vine carpets on the canal that strip 100% armor, bleed, and surface Mole-Grubs.',
          synergyNote: 'Hard-counters Mole-Grubs & Armored Scarabs; stacks bleed inside slow zones.',
          range: 218,
          fireRate: 0.5,
          damage: 44,
          splashRadius: 62,
          projectileSpeed: 250,
        },
        {
          id: 'bramble:ironwood',
          branch: 'a',
          tier: 3,
          name: 'Ironwood Snare',
          shortName: 'Ironwood',
          cost: 165,
          summary: 'Snapping briar carpets deal +3.5% Max-HP shred per tick to heavy armored bugs & bosses.',
          synergyNote: 'Boss-shredder — pairs brilliantly with Amber Mire or Frost-Dew to hold bosses on vines.',
          range: 232,
          fireRate: 0.55,
          damage: 66,
          splashRadius: 72,
          projectileSpeed: 270,
        },
      ],
      b: [
        {
          id: 'bramble:cluster',
          branch: 'b',
          tier: 2,
          name: 'Briar Cluster',
          shortName: 'Briar Cluster',
          cost: 115,
          summary: 'Pods split into 4 seeking thorn-burrs that never miss Wasps and deal +40% dmg to Resined/Frozen.',
          synergyNote: 'Fixes mortar inaccuracy vs fast Wasps; shreds Crystallized & Resined packs.',
          range: 225,
          fireRate: 0.54,
          damage: 23, // per burr (x4)
          splashRadius: 30,
          projectileSpeed: 390,
        },
        {
          id: 'bramble:canopy',
          branch: 'b',
          tier: 3,
          name: 'Canopy Barrage',
          shortName: 'Canopy',
          cost: 170,
          summary: 'Launches twin salvos (7 homing burrs) across huge range, triggering violent Shatter bursts.',
          synergyNote: 'Map-sweeping anti-swarm & anti-wasp finisher with Frost-Dew or Pitch Lobber.',
          range: 250,
          fireRate: 0.62,
          damage: 33, // per burr (x7)
          splashRadius: 34,
          projectileSpeed: 430,
        },
      ],
    },
  },

  {
    id: 'voltaic',
    name: 'Voltaic Coil',
    shortName: 'Voltaic',
    hotkey: '4',
    cost: 125,
    role: 'Chain Lightning & Shield Breaker',
    weakness: 'Reduced damage (-40%) vs Armored Scarabs unless Misted/Shredded',
    description:
      'Fires instant galvanic arcs across 3 bugs. Deals 2.2× damage to Prism Shields and +55% damage (+3 jumps) vs Misted targets.',
    synergies: ['Misted targets trigger Galvanic Surge (+55% dmg, +3 chains)', 'Strips Mirror Cicada shields'],
    color: '#3ec6f0',
    accent: '#d6f8ff',
    base: {
      range: 162,
      fireRate: 0.88,
      damage: 25,
      chainCount: 3,
    },
    branches: {
      a: [
        {
          id: 'voltaic:spire',
          branch: 'a',
          tier: 2,
          name: 'Resonance Spire',
          shortName: 'Resonance',
          cost: 120,
          summary: 'Chains to 6 targets (10 if Misted) and applies Static Shock, interrupting heals, shields & spawns.',
          synergyNote: 'Devastating with Mist Atomizer; shuts down Spore-Menders & Matriarchs.',
          range: 180,
          fireRate: 0.98,
          damage: 34,
          chainCount: 6,
        },
        {
          id: 'voltaic:storm',
          branch: 'a',
          tier: 3,
          name: 'Storm Belljar',
          shortName: 'Storm Belljar',
          cost: 175,
          summary: 'Every 4th discharge arcs simultaneously to EVERY Misted enemy within 250px for massive surge.',
          synergyNote: 'Turns Mist coverage into screen-wide lightning clears.',
          range: 196,
          fireRate: 1.1,
          damage: 48,
          chainCount: 8,
        },
      ],
      b: [
        {
          id: 'voltaic:capacitor',
          branch: 'b',
          tier: 2,
          name: 'Arc Capacitor',
          shortName: 'Capacitor',
          cost: 130,
          summary: 'Stores charge and fires an armor-piercing Lightning Lance at Strongest bug (+50% execute <40% HP).',
          synergyNote: 'Ignores armor & obliterates Cicadas/Goliaths; Misted adds +55% lance damage.',
          range: 205,
          fireRate: 0.45,
          damage: 125,
          chainCount: 1,
        },
        {
          id: 'voltaic:fulminator',
          branch: 'b',
          tier: 3,
          name: 'Fulminator',
          shortName: 'Fulminator',
          cost: 185,
          summary: 'Vaporizes shields instantly, stuns elites/bosses 0.75s, and chains excess overkill to next Strongest.',
          synergyNote: 'Premier Wave 20 & Wave 30 boss-killer.',
          range: 228,
          fireRate: 0.5,
          damage: 225,
          chainCount: 2,
        },
      ],
    },
  },

  {
    id: 'needle',
    name: 'Glass Needle',
    shortName: 'Needle',
    hotkey: '5',
    cost: 130,
    role: 'Long-Range Piercing Railgun',
    weakness: 'Slow fire rate; weak against wide swarms unless lined down straightaways',
    description:
      'Pneumatic quartz rail that fires high-velocity needles piercing 3 bugs in a straight line. Punches through 50% of armor.',
    synergies: ['Align down straightaways (North Sluice!)', '+30% vs Resined, +65% Shatter vs Crystallized'],
    color: '#d94f70',
    accent: '#ffb3c6',
    base: {
      range: 255,
      fireRate: 0.58,
      damage: 46,
      pierceCount: 3,
      projectileSpeed: 980,
    },
    branches: {
      a: [
        {
          id: 'needle:syringe',
          branch: 'a',
          tier: 2,
          name: 'Hollow Syringe',
          shortName: 'Syringe',
          cost: 120,
          summary: 'Injects Venom-Bloom DoT; infected bugs explode on death for 22% of Max HP in armor-ignoring AoE.',
          synergyNote: 'Deletes Brood-Matriarch spawns & turns Scarabs into bombs for surrounding packs.',
          range: 278,
          fireRate: 0.62,
          damage: 64,
          pierceCount: 3,
          projectileSpeed: 1050,
        },
        {
          id: 'needle:plague',
          branch: 'a',
          tier: 3,
          name: 'Plague Orchid',
          shortName: 'Plague Orchid',
          cost: 175,
          summary: 'Venom-Bloom blasts (30% Max HP) spread infection to survivors and fire 3 bonus splinter needles.',
          synergyNote: 'Chain-reaction pack deleter on waves 22–30.',
          range: 300,
          fireRate: 0.7,
          damage: 94,
          pierceCount: 4,
          projectileSpeed: 1120,
        },
      ],
      b: [
        {
          id: 'needle:prism',
          branch: 'b',
          tier: 2,
          name: 'Prism Refractor',
          shortName: 'Prism',
          cost: 125,
          summary: 'Pierces 5 bugs, bypasses Prism Shields, and refracts into 3 splinter beams off Resined/Frozen targets.',
          synergyNote: 'Insane multiplier with Frost-Dew Still or Pitch Lobber down straightaways.',
          range: 280,
          fireRate: 0.66,
          damage: 58,
          pierceCount: 5,
          projectileSpeed: 1100,
        },
        {
          id: 'needle:crown',
          branch: 'b',
          tier: 3,
          name: 'Crown Spectrum',
          shortName: 'Spectrum',
          cost: 180,
          summary: 'Refracted beams refract a SECOND time off status-afflicted bugs, weaving deadly prismatic webs.',
          synergyNote: 'Peak AoE + single-target hybrid when paired with Mist/Resin coverage.',
          range: 310,
          fireRate: 0.74,
          damage: 82,
          pierceCount: 6,
          projectileSpeed: 1180,
        },
      ],
    },
  },

  {
    id: 'kiln',
    name: 'Lantern Kiln',
    shortName: 'Kiln',
    hotkey: '6',
    cost: 150,
    role: 'Thermal Detonator & Tower Buffer',
    weakness: 'Short range, cannot hit Cloaked Moths alone; Mirror Shields reflect solar heat (0.22×)',
    description:
      'Radiates ground heat waves that scorch crawlers, detonate Resin (Amber Ignite), and warm neighbor non-Kiln towers (+16% fire rate).',
    synergies: ['Ignites Sundew Resin into AoE blasts', 'Buffs adjacent non-Kiln towers (+16% to +34% rate)'],
    color: '#f28b30',
    accent: '#ffe399',
    base: {
      range: 132,
      fireRate: 0.6,
      damage: 21,
      auraRadius: 155,
      auraRateBonus: 0.16,
    },
    branches: {
      a: [
        {
          id: 'kiln:overdrive',
          branch: 'a',
          tier: 2,
          name: 'Greenhouse Hearth',
          shortName: 'Hearth',
          cost: 130,
          summary: 'Expands aura (205px): buffs neighbor fire rate +28% AND infuses their attacks with Ember Heat.',
          synergyNote: 'Lets adjacent Brambles/Sundews/Needles trigger Amber Ignite on their own shots!',
          range: 148,
          fireRate: 0.68,
          damage: 30,
          auraRadius: 205,
          auraRateBonus: 0.28,
        },
        {
          id: 'kiln:sunforge',
          branch: 'a',
          tier: 3,
          name: 'Sun-Forge Conservatory',
          shortName: 'Sun-Forge',
          cost: 185,
          summary: 'Neighbors gain +34% fire rate, +20% damage, +14% range, and periodic thermal cleanse vs Mildew.',
          synergyNote: 'Central Cloister force-multiplier that turns 4 towers into a furnace.',
          range: 165,
          fireRate: 0.8,
          damage: 44,
          auraRadius: 230,
          auraRateBonus: 0.34,
          auraDamageBonus: 0.2,
          auraRangeBonus: 0.14,
        },
      ],
      b: [
        {
          id: 'kiln:flare',
          branch: 'b',
          tier: 2,
          name: 'Solar Flare Lens',
          shortName: 'Solar Flare',
          cost: 135,
          summary: 'Sweeps a long-range searing beam that melts 40% armor and detonates all Resin with +60% blast.',
          synergyNote: 'Map-controlling Resin detonator paired with Pitch Lobber / Amber Mire.',
          range: 235,
          fireRate: 0.52,
          damage: 46,
          auraRadius: 155,
          auraRateBonus: 0.18,
        },
        {
          id: 'kiln:zenith',
          branch: 'b',
          tier: 3,
          name: 'Zenith Crucible',
          shortName: 'Zenith',
          cost: 195,
          summary: 'Detonates every Resined bug across huge range simultaneously and leaves molten glass embers.',
          synergyNote: 'Screen-clearing combo climax for Resin/Pitch builds.',
          range: 268,
          fireRate: 0.6,
          damage: 74,
          auraRadius: 170,
          auraRateBonus: 0.2,
        },
      ],
    },
  },
];

export const TOWER_MAP: Record<TowerId, TowerDef> = Object.fromEntries(
  TOWER_LIST.map((t) => [t.id, t])
) as Record<TowerId, TowerDef>;

export function getTowerStats(tower: TowerInstance): {
  name: string;
  range: number;
  fireRate: number;
  damage: number;
  splashRadius: number;
  chainCount: number;
  pierceCount: number;
  projectileSpeed: number;
  auraRadius: number;
  auraRateBonus: number;
  auraDamageBonus: number;
  auraRangeBonus: number;
} {
  const def = TOWER_MAP[tower.type];
  let name = def.name;
  let range = def.base.range;
  let fireRate = def.base.fireRate;
  let damage = def.base.damage;
  let splashRadius = def.base.splashRadius ?? 0;
  let chainCount = def.base.chainCount ?? 0;
  let pierceCount = def.base.pierceCount ?? 1;
  let projectileSpeed = def.base.projectileSpeed ?? 0;
  let auraRadius = def.base.auraRadius ?? 0;
  let auraRateBonus = def.base.auraRateBonus ?? 0;
  let auraDamageBonus = 0;
  let auraRangeBonus = 0;

  if (tower.tier >= 2 && tower.branch) {
    const up = def.branches[tower.branch][tower.tier - 2];
    name = up.name;
    range = up.range;
    fireRate = up.fireRate;
    damage = up.damage;
    splashRadius = up.splashRadius ?? splashRadius;
    chainCount = up.chainCount ?? chainCount;
    pierceCount = up.pierceCount ?? pierceCount;
    projectileSpeed = up.projectileSpeed ?? projectileSpeed;
    auraRadius = up.auraRadius ?? auraRadius;
    auraRateBonus = up.auraRateBonus ?? auraRateBonus;
    auraDamageBonus = up.auraDamageBonus ?? 0;
    auraRangeBonus = up.auraRangeBonus ?? 0;
  }

  const elevMult = tower.elevated ? ELEVATED_RANGE_MULT : 1;
  const jamMult = tower.jamTimer > 0 ? 0.65 : 1;

  return {
    name,
    range: range * elevMult * tower.buffRangeMult,
    fireRate: fireRate * tower.buffRateMult * jamMult,
    damage: damage * tower.buffDamageMult,
    splashRadius,
    chainCount,
    pierceCount,
    projectileSpeed,
    auraRadius,
    auraRateBonus,
    auraDamageBonus,
    auraRangeBonus,
  };
}

export function getNextUpgrades(tower: TowerInstance): TowerUpgradeTier[] {
  const def = TOWER_MAP[tower.type];
  if (tower.tier === 1) {
    return [def.branches.a[0], def.branches.b[0]];
  }
  if (tower.tier === 2 && tower.branch) {
    return [def.branches[tower.branch][1]];
  }
  return [];
}

/**
 * Resolves an order's `tower` / `branch` specification for an upgrade order.
 * Supports:
 *   - branch: 'a' | 'b'
 *   - tower: 'sundew:a', 'sundew:b', 'sundew:pitch', 'sundew:lens', 'pitch', 'lens'
 *   - tower: 'sundew' or undefined -> defaults to branch 'a' (or continues current branch at tier 2->3)
 */
export function resolveUpgradeOption(
  tower: TowerInstance,
  orderTower?: string,
  orderBranch?: BranchKey
): TowerUpgradeTier | null {
  const options = getNextUpgrades(tower);
  if (options.length === 0) return null;
  if (options.length === 1) return options[0];

  if (orderBranch === 'a') return options[0];
  if (orderBranch === 'b') return options[1];

  if (orderTower) {
    const low = orderTower.toLowerCase().trim();
    if (low.endsWith(':a') || low === 'a') return options[0];
    if (low.endsWith(':b') || low === 'b') return options[1];
    for (const opt of options) {
      const slug = opt.id.split(':')[1];
      if (low === opt.id || low === slug || low.endsWith(':' + slug)) {
        return opt;
      }
    }
    // Also match Tier 3 slug if someone passed it early
    const def = TOWER_MAP[tower.type];
    if (low.includes(def.branches.b[1].id.split(':')[1])) return options[1];
    if (low.includes(def.branches.a[1].id.split(':')[1])) return options[0];
  }

  return options[0];
}
