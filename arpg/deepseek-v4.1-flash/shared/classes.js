export const LEVEL_CAP = 12;

export function xpToNext(level) {
  if (level >= LEVEL_CAP) return Infinity;
  return Math.round(62 + (level - 1) * 56 + Math.pow(level - 1, 2) * 4);
}

export const CLASS_ORDER = ['warden', 'embercaller', 'nightblade'];

export const CLASSES = {
  warden: {
    id: 'warden',
    name: 'Warden',
    epithet: 'Shield of the Last Hearth',
    role: 'Bulwark',
    color: '#e8b658',
    color2: '#c8553d',
    glow: '#ffbf5e',
    desc: 'A wall of lantern-forged plate. Holds the line, breaks packs and makes every party braver.',
    hp: 235,
    hpPerLevel: 24,
    resName: 'Valor',
    res: 100,
    resRegen: 4,
    armor: 26,
    armorPerLevel: 3.4,
    power: 28,
    powerPerLevel: 2.6,
    speed: 226,
    crit: 0.05,
    critDmg: 0.25,
    weaponType: 'melee',
    resourceColor: '#f0a23c',
    skills: [
      {
        id: 'cleave', name: 'Lantern Cleave', icon: 'cleave', unlock: 1, cost: 0, gain: 14, cd: 0.48,
        ratio: 1.25, range: 114, arc: 2.45, kind: 'arc', col: '#ffcf7a',
        desc: 'Sweep your blade in a wide arc, striking every foe in front of you. Builds 14 Valor.'
      },
      {
        id: 'shield_bash', name: 'Shield Bash', icon: 'shield_bash', unlock: 1, cost: 25, cd: 6,
        ratio: 1.6, dist: 150, radius: 46, stun: 1.25, kind: 'dash', col: '#ffd98a',
        desc: 'Charge forward with your shield raised. Stops on the first enemy, stunning it for 1.25s and granting a small shield.'
      },
      {
        id: 'whirlwind', name: 'Ember Whirl', icon: 'whirlwind', unlock: 2, cost: 35, cd: 4.5,
        ratio: 1.5, radius: 132, dr: 0.3, kind: 'nova', col: '#ffb14a',
        desc: 'Spin in a ring of fire, striking all nearby enemies and bracing against 30% damage for a moment.'
      },
      {
        id: 'iron_skin', name: 'Iron Skin', icon: 'iron_skin', unlock: 4, cost: 20, cd: 12,
        dur: 6, kind: 'buff', col: '#ffd27a',
        desc: 'Forge-light hardens your armor: +60% armor, 25% damage reduction and burning thorns for 6s.'
      },
      {
        id: 'warhorn', name: 'Hearth Horn', icon: 'warhorn', unlock: 6, cost: 30, cd: 16,
        ratio: 0.6, radius: 265, stun: 0.8, kind: 'shout', col: '#ffc46b',
        desc: 'A rallying blast: stuns nearby foes and grants you and nearby allies +25% damage and +20% speed for 6s.'
      },
      {
        id: 'dawnbreaker', name: 'Dawnbreaker', icon: 'dawnbreaker', unlock: 8, cost: 50, cd: 22,
        ratio: 3.0, radius: 165, range: 310, kind: 'slam', col: '#ffe6a3',
        desc: 'Shatter the ground at your aim (up to 310 away). Deals massive damage, heals allies for 15% health and leaves a hallowed fire for 4s.'
      }
    ],
    talents: [
      { id: 'bulwark', name: 'Bulwark', desc: '+38 maximum health and +12 armor.', stats: { maxHp: 38, armor: 12 } },
      { id: 'reaver', name: 'Reaver', desc: '+10% damage and 4% life steal.', stats: { damagePct: 0.10, lifeSteal: 0.04 } },
      { id: 'zeal', name: 'Unbroken Zeal', desc: '+8% cooldown recovery and +2 Valor regeneration.', stats: { cdr: 0.08, resRegen: 2 } },
      { id: 'retribution', name: 'Retribution', desc: 'Attacks deal 16 damage back to melee attackers. +8 armor.', stats: { thorns: 16, armor: 8 } },
      { id: 'unstoppable', name: 'Unstoppable', desc: '+8% maximum health and +6% movement speed.', stats: { maxHpPct: 0.08, movePct: 0.06 } },
      { id: 'executioner', name: 'Executioner', desc: '+10% critical chance and +15% critical damage.', stats: { crit: 0.10, critDmg: 0.15 } },
      { id: 'stoneblood', name: 'Stoneblood', desc: 'Regenerate 3 health per second and gain +10 armor.', stats: { hpRegen: 3, armor: 10 } },
      { id: 'hearthwarden', name: 'Hearthwarden', desc: '+10% area of effect and +8% skill power.', stats: { areaPct: 0.10, powerPct: 0.08 } }
    ]
  },

  embercaller: {
    id: 'embercaller',
    name: 'Embercaller',
    epithet: 'Keeper of the Dying Flame',
    role: 'Ember Mage',
    color: '#ff9a4d',
    color2: '#6b6fe8',
    glow: '#ffb35c',
    desc: 'A glass cannon who borrowed fire from the sun\'s corpse. Devastating at range, fragile up close.',
    hp: 138,
    hpPerLevel: 14,
    resName: 'Aether',
    res: 140,
    resRegen: 9,
    armor: 6,
    armorPerLevel: 1.4,
    power: 31,
    powerPerLevel: 3.0,
    speed: 222,
    crit: 0.06,
    critDmg: 0.35,
    weaponType: 'staff',
    resourceColor: '#6fb8ff',
    skills: [
      {
        id: 'ember_bolt', name: 'Ember Bolt', icon: 'ember_bolt', unlock: 1, cost: 0, cd: 0.42,
        ratio: 1.1, range: 560, speed: 930, radius: 15, kind: 'projectile', col: '#ff9d4a',
        desc: 'Hurl a mote of living flame at your aim. Cheap, fast and reliable.'
      },
      {
        id: 'cinder_lance', name: 'Cinder Lance', icon: 'cinder_lance', unlock: 1, cost: 20, cd: 3.2,
        ratio: 2.0, range: 560, width: 30, burn: 0.22, kind: 'beam', col: '#ffcf6b',
        desc: 'A searing spear of light pierces every enemy in a line and sets them burning.'
      },
      {
        id: 'flame_nova', name: 'Flame Nova', icon: 'flame_nova', unlock: 2, cost: 30, cd: 6,
        ratio: 1.7, radius: 175, knockback: 95, burn: 0.25, kind: 'nova', col: '#ff7b3a',
        desc: 'Detonate a ring of fire around you, blasting enemies back and igniting them.'
      },
      {
        id: 'blink', name: 'Cinder Step', icon: 'blink', unlock: 4, cost: 20, cd: 7,
        ratio: 1.0, dist: 275, radius: 96, kind: 'blink', col: '#ffb04d',
        desc: 'Dissolve into sparks and reappear up to 275 away. The embers left behind burst for damage.'
      },
      {
        id: 'meteor', name: 'Meteor', icon: 'meteor', unlock: 6, cost: 45, cd: 9,
        ratio: 2.9, range: 540, radius: 145, delay: 0.85, burn: 0.35, kind: 'meteor', col: '#ff8a3d',
        desc: 'Call a burning star down at your aim. After a short delay it erupts and leaves scorched earth.'
      },
      {
        id: 'dawnfall', name: 'Dawnfall', icon: 'dawnfall', unlock: 8, cost: 60, cd: 24,
        ratio: 2.2, range: 490, radius: 128, kind: 'dawnfall', col: '#ffe08c',
        desc: 'Tear five shards from the dawn and scatter them around your aim. Each detonates in a bloom of solar fire.'
      }
    ],
    talents: [
      { id: 'kindling', name: 'Kindling', desc: '+12% skill power.', stats: { powerPct: 0.12 } },
      { id: 'glass_cannon', name: 'Glass Cannon', desc: '+16% skill power but -22 maximum health.', stats: { powerPct: 0.16, maxHp: -22 } },
      { id: 'cinder_step', name: 'Cinder Step', desc: '+8% movement speed and +8% cooldown recovery.', stats: { movePct: 0.08, cdr: 0.08 } },
      { id: 'wellspring', name: 'Wellspring', desc: '+3 Aether regeneration and +20 maximum Aether.', stats: { resRegen: 3, resMax: 20 } },
      { id: 'focused', name: 'Focused Flame', desc: '+10% critical chance and +18% critical damage.', stats: { crit: 0.10, critDmg: 0.18 } },
      { id: 'ember_ward', name: 'Ember Ward', desc: '+34 maximum health, +8 armor and 2 health per second.', stats: { maxHp: 34, armor: 8, hpRegen: 2 } },
      { id: 'wildfire', name: 'Wildfire', desc: '+20% area of effect and +6% skill power.', stats: { areaPct: 0.20, powerPct: 0.06 } },
      { id: 'pyroclasm', name: 'Pyroclasm', desc: '+10% damage and +8% critical chance.', stats: { damagePct: 0.10, crit: 0.08 } }
    ]
  },

  nightblade: {
    id: 'nightblade',
    name: 'Nightblade',
    epithet: 'Whisper of the Gloam',
    role: 'Shadow Duelist',
    color: '#54e0b4',
    color2: '#8a5cd6',
    glow: '#66f0c2',
    desc: 'A fleet-footed duelist who trades blows, poisons and positions. Deadly alone, untouchable in motion.',
    hp: 165,
    hpPerLevel: 17,
    resName: 'Focus',
    res: 100,
    resRegen: 6,
    armor: 11,
    armorPerLevel: 2.0,
    power: 27,
    powerPerLevel: 2.7,
    speed: 252,
    crit: 0.10,
    critDmg: 0.35,
    weaponType: 'dagger',
    resourceColor: '#6fe8c0',
    skills: [
      {
        id: 'quick_cut', name: 'Quick Cut', icon: 'quick_cut', unlock: 1, cost: 0, gain: 11, cd: 0.34,
        ratio: 1.08, range: 99, arc: 2.0, kind: 'arc', col: '#8ff5d0',
        desc: 'A blindingly fast slash. Builds 11 Focus. Rewards staying close and picking your moment.'
      },
      {
        id: 'venom_edge', name: 'Venom Edge', icon: 'venom_edge', unlock: 1, cost: 20, cd: 4,
        ratio: 1.2, range: 480, speed: 1000, radius: 90, poison: 0.55, kind: 'venom', col: '#78f07a',
        desc: 'Throw a envenomed blade that bursts on impact, poisoning and slowing everything nearby.'
      },
      {
        id: 'fan_of_knives', name: 'Fan of Knives', icon: 'fan_of_knives', unlock: 2, cost: 28, cd: 4.2,
        ratio: 1.35, range: 330, arc: 1.25, bleed: 0.3, kind: 'fan', col: '#b9f7e2',
        desc: 'Unleash a cone of seven whirling blades that cut and cause bleeding.'
      },
      {
        id: 'shadowstep', name: 'Shadowstep', icon: 'shadowstep', unlock: 4, cost: 25, cd: 6,
        dist: 245, kind: 'shadowstep', col: '#9a7bff',
        desc: 'Slip through the shadows up to 245 away, briefly untouchable. Your next strike deals +70% damage and always crits.'
      },
      {
        id: 'smoke_veil', name: 'Smoke Veil', icon: 'smoke_veil', unlock: 6, cost: 30, cd: 14,
        radius: 155, dur: 5, kind: 'smoke', col: '#b9a6ff',
        desc: 'Blanket the area in choking smoke: enemies inside are slowed and weakened, while you and allies gain 30% evasion and speed.'
      },
      {
        id: 'nightfall', name: 'Nightfall', icon: 'nightfall', unlock: 8, cost: 50, cd: 22,
        ratio: 1.5, radius: 300, dur: 2.4, bleed: 0.3, kind: 'dance', col: '#86f7da',
        desc: 'Become one with the dark for 2.4s, flickering between nearby enemies with lethal strikes while untouchable.'
      }
    ],
    talents: [
      { id: 'serrated', name: 'Serrated Edges', desc: '+12% critical chance and +12% critical damage.', stats: { crit: 0.12, critDmg: 0.12 } },
      { id: 'venomous', name: 'Venomous', desc: '+12% skill power.', stats: { powerPct: 0.12 } },
      { id: 'shadowdancer', name: 'Shadowdancer', desc: '+9% movement speed and +8% cooldown recovery.', stats: { movePct: 0.09, cdr: 0.08 } },
      { id: 'bloodletter', name: 'Bloodletter', desc: '+5% life steal and +8% damage.', stats: { lifeSteal: 0.05, damagePct: 0.08 } },
      { id: 'evasion', name: 'Evasion', desc: '+8% evasion and +22 maximum health.', stats: { evade: 0.08, maxHp: 22 } },
      { id: 'precise', name: 'Precise', desc: '+6% critical chance and +20% critical damage.', stats: { crit: 0.06, critDmg: 0.20 } },
      { id: 'opportunist', name: 'Opportunist', desc: '+16% damage to elites and bosses and +8% skill power.', stats: { eliteDmg: 0.16, powerPct: 0.08 } },
      { id: 'fleet', name: 'Fleet', desc: '+6% movement speed and +28 maximum health.', stats: { movePct: 0.06, maxHp: 28 } }
    ]
  }
};

export const RESOURCE_NAMES = {
  warden: 'Valor',
  embercaller: 'Aether',
  nightblade: 'Focus'
};

export const SKILLS_BY_ID = {};
for (const c of Object.values(CLASSES)) {
  for (const s of c.skills) SKILLS_BY_ID[s.id] = s;
}

export function skillUnlocked(skill, level) {
  return level >= (skill.unlock || 1);
}

export function getClass(id) {
  return CLASSES[id] || CLASSES.warden;
}

export function getSkill(cls, idx) {
  const c = getClass(cls);
  return c.skills[idx] || null;
}

export function levelSkillCount(cls, level) {
  return getClass(cls).skills.filter(s => skillUnlocked(s, level)).length;
}

export function rollTalentChoice(cls, rng) {
  const pool = getClass(cls).talents;
  const a = Math.floor(rng() * pool.length);
  let b = Math.floor(rng() * (pool.length - 1));
  if (b >= a) b++;
  return [pool[a].id, pool[b].id];
}
