// Classes, skills (with ranks, mods) and talents. Pure data + a few helpers (shared by server/client/bots).
// Skill params are interpreted by server/skills.js. Percent-style multipliers are fractions (1.1 = 110% weapon damage).

export const CLASSES = {
  warden: {
    id: 'warden', name: 'Warden', title: 'Lamp Warden', color: '#e0a64a',
    blurb: 'Armoured bulwark of Candlewick. Builds Fury by cleaving and taking hits, spends it on stuns, leaps and whirlwinds, and shields the party.',
    role: 'Frontline / Support', resource: 'fury', resName: 'Fury', resColor: '#d8452e',
    hp: 130, hpPerLvl: 20, res: 100, resPerLvl: 0, resRegen: 0, resDecay: 4, resFloor: 25, startRes: 25,
    armorBase: 4, moveBase: 0,
    start: { weapon: ['sword', 0], offhand: ['shield', 0], head: null, chest: ['plate', 0], hands: null, feet: ['boots', 0] },
    skills: ['cleave', 'bash', 'leap', 'whirl', 'aegis', 'rally'],
    bar: ['cleave', 'bash', 'leap', 'whirl', 'aegis', 'rally'],
  },
  stalker: {
    id: 'stalker', name: 'Stalker', title: 'Duskrunner', color: '#7fc46a',
    blurb: 'Swift hunter of the Gloam. Fires arrows from range, rolls out of trouble, snares packs and marks prey so the whole party hits harder.',
    role: 'Ranged DPS / Control', resource: 'focus', resName: 'Focus', resColor: '#e8c24a',
    hp: 100, hpPerLvl: 15, res: 100, resPerLvl: 0, resRegen: 12, resDecay: 0, startRes: 100,
    armorBase: 2, moveBase: 6,
    start: { weapon: ['bow', 0], offhand: ['quiver', 0], head: ['hood', 0], chest: ['leather', 0], hands: null, feet: ['boots', 0] },
    skills: ['shot', 'volley', 'roll', 'snare', 'rain', 'mark'],
    bar: ['shot', 'volley', 'roll', 'snare', 'rain', 'mark'],
  },
  emberist: {
    id: 'emberist', name: 'Emberist', title: 'Emberist', color: '#a07cff',
    blurb: 'Keeper of the cinder-flame. Burns, freezes and chains lightning across crowds, blinks away from danger and mends allies with candle-light.',
    role: 'Caster DPS / Healer', resource: 'mana', resName: 'Mana', resColor: '#4aa0ff',
    hp: 85, hpPerLvl: 12, res: 110, resPerLvl: 6, resRegen: 5.2, resDecay: 0, startRes: 110,
    armorBase: 0, moveBase: 0,
    start: { weapon: ['staff', 0], offhand: null, head: ['cap', 0], chest: ['robe', 0], hands: null, feet: ['boots', 0] },
    skills: ['firebolt', 'frost_nova', 'chain', 'blink', 'meteor', 'ward'],
    bar: ['firebolt', 'frost_nova', 'chain', 'blink', 'meteor', 'ward'],
  },
};

// rank deltas: value added per rank above the first (strings are unused here); `mods` patch params: number=set, '*x'=multiply, '+x'=add
export const SKILLS = {
  // ---------------- WARDEN ----------------
  cleave: { id: 'cleave', cls: 'warden', name: 'Lantern Cleave', unlock: 1, kind: 'arc', el: 'phys', basic: true, icon: 'cleave', anim: 'attack', sfx: 'swing_light', hitsfx: 'hit_metal',
    base: { dmg: 1.05, cost: 0, cd: 0.55, range: 2.7, reach: 2.7, arc: 130, maxT: 4, gen: 9, delay: 0.14, knock: 0.6 },
    rk: { dmg: 0.1 },
    desc: (p) => `Sweep your lantern-blade in a ${p.arc}° arc for ${pc(p.dmg)} weapon damage to up to ${p.maxT} enemies. Generates ${p.gen} Fury per enemy hit.`,
    mods: [
      { id: 'wide', name: 'Wide Arc', desc: '200° arc, +0.7 reach, -10% damage.', patch: { arc: 200, reach: '+0.7', range: '+0.7', dmg: '*0.9' } },
      { id: 'rend', name: 'Rending Cut', desc: 'Wounds bleed for 70% weapon damage over 4s.', patch: { dot: { dmg: 0.7, dur: 4, el: 'phys' } } },
    ] },
  bash: { id: 'bash', cls: 'warden', name: 'Shield Bash', unlock: 2, kind: 'arc', el: 'phys', icon: 'bash', anim: 'slam', sfx: 'shield_bash', hitsfx: 'hit_metal',
    base: { dmg: 1.5, cost: 22, cd: 6, range: 2.6, reach: 2.6, arc: 70, maxT: 2, delay: 0.16, stun: 1.0, knock: 3.5 },
    rk: { dmg: 0.12, stun: 0.12, cd: -0.3 },
    desc: (p) => `Smash enemies ahead for ${pc(p.dmg)} weapon damage, stunning them ${p.stun.toFixed(1)}s and knocking them back. Costs ${p.cost} Fury.`,
    mods: [
      { id: 'concuss', name: 'Concussive', desc: 'Stun +0.7s and hits 2 more enemies.', patch: { stun: '+0.7', maxT: '+2' } },
      { id: 'bulwark', name: 'Bulwark', desc: 'Gain a barrier worth 18% of max life when you connect.', patch: { barrierPct: 0.18 } },
    ] },
  leap: { id: 'leap', cls: 'warden', name: 'Lamplit Leap', unlock: 4, kind: 'dash', el: 'phys', icon: 'leap', anim: 'dash', sfx: 'dash', landsfx: 'leap_land',
    base: { dmg: 1.8, cost: 25, cd: 10, range: 11, dist: 11, dur: 0.38, invuln: 0.38, delay: 0, land: { radius: 3.6, slow: 0.4, slowDur: 2.5, knock: 1.5 } },
    rk: { dmg: 0.15, cd: -0.5 },
    desc: (p) => `Leap up to ${p.dist} units and land for ${pc(p.dmg)} weapon damage in a ${p.land.radius}-unit radius, slowing enemies. Costs ${p.cost} Fury.`,
    mods: [
      { id: 'quake', name: 'Quake', desc: 'Landing stuns enemies for 1.2s and widens the impact.', patch: { land: { radius: 4.6, stun: 1.2, slow: 0, knock: 2 } } },
      { id: 'short', name: 'Shortstep', desc: '-45% cooldown, 6 range, -20% damage.', patch: { cd: '*0.55', range: 6, dist: 6, dmg: '*0.8' } },
    ] },
  whirl: { id: 'whirl', cls: 'warden', name: 'Whirlwind', unlock: 6, kind: 'channel', el: 'phys', icon: 'whirl', anim: 'spin', sfx: 'whirlwind', hitsfx: 'hit_metal',
    base: { dmg: 0.72, cost: 38, cd: 8, range: 0, radius: 3.1, dur: 1.9, tick: 0.3, moveMul: 0.65, delay: 0, knock: 0.4 },
    rk: { dmg: 0.07, dur: 0.1 },
    desc: (p) => `Spin for ${p.dur.toFixed(1)}s, striking all nearby enemies every 0.3s for ${pc(p.dmg)} weapon damage. You can move while spinning. Costs ${p.cost} Fury.`,
    mods: [
      { id: 'storm', name: 'Bladestorm', desc: '+1.6 radius and drags enemies inward.', patch: { radius: '+1.6', pull: 1.2 } },
      { id: 'cyclone', name: 'Cyclone', desc: 'Move at full speed while spinning; hits grow stronger each pulse.', patch: { moveMul: 1.0, ramp: 0.12, dmg: '*0.85' } },
    ] },
  aegis: { id: 'aegis', cls: 'warden', name: 'Lantern Aegis', unlock: 8, kind: 'buff', el: 'phys', icon: 'aegis', anim: 'buff', sfx: 'barrier_up',
    base: { cost: 30, cd: 20, range: 0, radius: 12, dur: 8, dr: 0.22, taunt: 7, party: true, delay: 0.1 },
    rk: { dr: 0.025, dur: 0.5, cd: -0.5 },
    desc: (p) => `Raise the lantern: you and allies within ${p.radius} take ${pc(p.dr)} less damage for ${p.dur.toFixed(1)}s, and nearby enemies are taunted onto you. Costs ${p.cost} Fury.`,
    mods: [
      { id: 'beacon', name: 'Beacon', desc: 'Allies also regenerate 2.5% max life per second.', patch: { regenPct: 0.025 } },
      { id: 'mirror', name: 'Mirrored Light', desc: 'Reflect 40% of damage taken back at attackers.', patch: { reflect: 0.4 } },
    ] },
  rally: { id: 'rally', cls: 'warden', name: 'Dusk Rally', unlock: 10, kind: 'buff', el: 'phys', icon: 'rally', anim: 'buff', sfx: 'warcry',
    base: { cost: 20, cd: 24, range: 0, radius: 14, dur: 10, dmgUp: 0.2, resGive: 35, weaken: 0.2, party: true, delay: 0.12 },
    rk: { dmgUp: 0.03, dur: 0.6, cd: -0.8 },
    desc: (p) => `A battle shout: you and allies within ${p.radius} deal +${pc(p.dmgUp)} damage for ${p.dur.toFixed(0)}s and gain ${p.resGive} resource. Enemies deal ${pc(p.weaken)} less damage. Costs ${p.cost} Fury.`,
    mods: [
      { id: 'battle', name: 'Battle Cry', desc: '+15% more damage bonus and +4s duration.', patch: { dmgUp: '+0.15', dur: '+4' } },
      { id: 'dread', name: 'Dread Cry', desc: 'Nearby enemies flee in terror for 2.5s.', patch: { fear: 2.5 } },
    ] },

  // ---------------- STALKER ----------------
  shot: { id: 'shot', cls: 'stalker', name: 'Quick Shot', unlock: 1, kind: 'proj', el: 'phys', basic: true, icon: 'shot', anim: 'shoot', sfx: 'arrow_release', hitsfx: 'arrow_hit', fx: 'arrow',
    base: { dmg: 1.0, cost: 0, cd: 0.5, range: 19, speed: 30, count: 1, spread: 0, pierce: 0, rad: 0.35, delay: 0.16, gen: 0 },
    rk: { dmg: 0.1 },
    desc: (p) => `Loose an arrow for ${pc(p.dmg)} weapon damage. No cost.`,
    mods: [
      { id: 'pierce', name: 'Piercing Shot', desc: 'Arrows pierce 2 enemies.', patch: { pierce: 2, dmg: '*0.9' } },
      { id: 'twin', name: 'Twin Shot', desc: 'Fire two arrows in a narrow spread at 75% damage each.', patch: { count: 2, spread: 8, dmg: '*0.75' } },
    ] },
  volley: { id: 'volley', cls: 'stalker', name: 'Fan of Arrows', unlock: 2, kind: 'proj', el: 'phys', icon: 'volley', anim: 'shoot', sfx: 'arrow_release', hitsfx: 'arrow_hit', fx: 'arrow',
    base: { dmg: 0.62, cost: 22, cd: 3.2, range: 14, speed: 28, count: 5, spread: 44, pierce: 0, rad: 0.4, delay: 0.18 },
    rk: { dmg: 0.07, cd: -0.15 },
    desc: (p) => `Fire ${p.count} arrows in a fan, each for ${pc(p.dmg)} weapon damage. Costs ${p.cost} Focus.`,
    mods: [
      { id: 'wide', name: 'Wide Fan', desc: '9 arrows over a wider arc.', patch: { count: 9, spread: 80, dmg: '*0.85' } },
      { id: 'barbed', name: 'Barbed Arrows', desc: 'Arrows cause bleeding for 60% weapon damage over 4s.', patch: { dot: { dmg: 0.6, dur: 4, el: 'phys' } } },
    ] },
  roll: { id: 'roll', cls: 'stalker', name: 'Shadow Roll', unlock: 4, kind: 'dash', el: 'phys', icon: 'roll', anim: 'dash', sfx: 'dash',
    base: { dmg: 0, cost: 15, cd: 5, range: 7, dist: 7, dur: 0.3, invuln: 0.3, delay: 0 },
    rk: { cd: -0.3 },
    desc: (p) => `Roll ${p.dist} units, untouchable while rolling. Costs ${p.cost} Focus.`,
    mods: [
      { id: 'shoot', name: 'Roll & Shoot', desc: 'Fire an arrow at the nearest enemy when you land.', patch: { thenShot: 1.2 } },
      { id: 'fleet', name: 'Fleetfoot', desc: '+45% movement speed for 2.5s after rolling.', patch: { haste: 0.45, hasteDur: 2.5 } },
    ] },
  snare: { id: 'snare', cls: 'stalker', name: 'Hexed Snare', unlock: 6, kind: 'trap', el: 'phys', icon: 'snare', anim: 'cast', sfx: 'trap_set', hitsfx: 'trap_trigger',
    base: { dmg: 1.6, cost: 18, cd: 7, range: 11, radius: 3.2, root: 2.5, arm: 0.6, maxActive: 3, life: 40, delay: 0.1 },
    rk: { dmg: 0.2, root: 0.2, cd: -0.3 },
    desc: (p) => `Plant a snare. The first enemy to step on it takes ${pc(p.dmg)} weapon damage in ${p.radius} radius and is rooted ${p.root.toFixed(1)}s. Up to ${p.maxActive} at once. Costs ${p.cost} Focus.`,
    mods: [
      { id: 'spike', name: 'Spike Trap', desc: '+110% damage but no root.', patch: { dmg: '*2.1', root: 0 } },
      { id: 'net', name: 'Weighted Net', desc: '+2 radius, +1.2s root.', patch: { radius: '+2', root: '+1.2' } },
    ] },
  rain: { id: 'rain', cls: 'stalker', name: 'Rain of Arrows', unlock: 8, kind: 'zone', el: 'phys', icon: 'rain', anim: 'shoot', sfx: 'arrow_release', hitsfx: 'arrow_hit', fx: 'rain',
    base: { dmg: 0.5, cost: 34, cd: 12, range: 15, radius: 4.2, dur: 3.2, tick: 0.25, delay: 0.2 },
    rk: { dmg: 0.06, dur: 0.2, cd: -0.4 },
    desc: (p) => `Call down a volley zone for ${p.dur.toFixed(1)}s, hitting enemies inside for ${pc(p.dmg)} weapon damage every 0.25s. Costs ${p.cost} Focus.`,
    mods: [
      { id: 'fire', name: 'Fire Arrows', desc: 'Fire damage, +25% damage, enemies ignite.', patch: { el: 'fire', dmg: '*1.25', dot: { dmg: 0.5, dur: 3, el: 'fire' } } },
      { id: 'storm', name: 'Arrow Storm', desc: '+2 radius, but 25% less damage.', patch: { radius: '+2', dmg: '*0.75' } },
    ] },
  mark: { id: 'mark', cls: 'stalker', name: "Hunter's Mark", unlock: 10, kind: 'mark', el: 'phys', icon: 'mark', anim: 'cast', sfx: 'debuff',
    base: { dmg: 0, cost: 12, cd: 12, range: 22, dur: 10, vuln: 0.25, delay: 0.1 },
    rk: { vuln: 0.03, dur: 0.6, cd: -0.4 },
    desc: (p) => `Mark an enemy for ${p.dur.toFixed(0)}s: it takes +${pc(p.vuln)} damage from you and every ally. Killing it refunds 30 Focus. Costs ${p.cost} Focus.`,
    mods: [
      { id: 'dead', name: 'Deadeye', desc: 'Your crits against the marked prey are guaranteed.', patch: { alwaysCrit: 1 } },
      { id: 'spread', name: 'Prey Spreads', desc: 'When the marked enemy dies, the mark leaps to a nearby enemy.', patch: { spread: 10 } },
    ] },

  // ---------------- EMBERIST ----------------
  firebolt: { id: 'firebolt', cls: 'emberist', name: 'Cinder Bolt', unlock: 1, kind: 'proj', el: 'fire', basic: true, icon: 'firebolt', anim: 'cast', sfx: 'fire_cast', hitsfx: 'fire_hit', fx: 'fireball',
    base: { dmg: 1.2, cost: 3, cd: 0.6, range: 18, speed: 20, count: 1, spread: 0, pierce: 0, rad: 0.5, explode: 0, delay: 0.2 },
    rk: { dmg: 0.12 },
    desc: (p) => `Hurl a bolt of cinder-flame for ${pc(p.dmg)} weapon damage as fire. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'flare', name: 'Flare', desc: 'Bolt bursts for 70% damage in a 2.4 radius.', patch: { explode: 2.4 } },
      { id: 'seek', name: 'Wisp Seeker', desc: 'Bolts home in on enemies and cost 2 less.', patch: { homing: 1, cost: '+-2', speed: 17 } },
    ] },
  frost_nova: { id: 'frost_nova', cls: 'emberist', name: 'Hoarfrost Ring', unlock: 2, kind: 'nova', el: 'cold', icon: 'nova', anim: 'cast', sfx: 'frost_nova', hitsfx: 'ice_shatter',
    base: { dmg: 1.15, cost: 18, cd: 7, range: 0, radius: 6.2, slow: 0.5, slowDur: 3.5, delay: 0.12 },
    rk: { dmg: 0.12, cd: -0.3, radius: 0.25 },
    desc: (p) => `A ring of frost bursts around you: ${pc(p.dmg)} weapon damage as cold in ${p.radius.toFixed(1)} radius, slowing enemies ${pc(p.slow)} for ${p.slowDur.toFixed(1)}s. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'deep', name: 'Deep Freeze', desc: 'Enemies are frozen solid for 1.5s instead of slowed.', patch: { stun: 1.5, slow: 0 } },
      { id: 'brittle', name: 'Brittle', desc: 'Chilled enemies take +25% fire and lightning damage for 6s.', patch: { brittle: 0.25 } },
    ] },
  chain: { id: 'chain', cls: 'emberist', name: 'Chain Lightning', unlock: 4, kind: 'chain', el: 'light', icon: 'chain', anim: 'cast', sfx: 'chain_lightning', hitsfx: 'lightning_zap', fx: 'lightning',
    base: { dmg: 1.0, cost: 16, cd: 2.2, range: 15, jumps: 4, jr: 7.5, decay: 0.88, delay: 0.16 },
    rk: { dmg: 0.1, jumps: 0.5 },
    desc: (p) => `Lightning strikes a target for ${pc(p.dmg)} weapon damage and leaps to ${Math.floor(p.jumps)} more enemies. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'fork', name: 'Forked', desc: 'Splits into 3 bolts at the first target; 2 fewer jumps.', patch: { fork: 3, jumps: '+-2' } },
      { id: 'static', name: 'Static Charge', desc: 'Struck enemies are stunned 0.7s.', patch: { stun: 0.7 } },
    ] },
  blink: { id: 'blink', cls: 'emberist', name: 'Ember Step', unlock: 6, kind: 'dash', el: 'fire', icon: 'blink', anim: 'dash', sfx: 'blink',
    base: { dmg: 0.7, cost: 14, cd: 6, range: 10, dist: 10, dur: 0.05, invuln: 0.25, teleport: true, delay: 0, burst: { radius: 3, dmg: 0.7 } },
    rk: { cd: -0.35, dmg: 0.1 },
    desc: (p) => `Vanish in a flash of embers and reappear up to ${p.dist} units away, scorching enemies at both ends for ${pc(p.dmg)} weapon damage. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'trail', name: 'Scorched Path', desc: 'Leaves a trail of flame between the two points for 3s.', patch: { trail: 1 } },
      { id: 'decoy', name: 'Cinder Double', desc: 'Leaves a decoy that draws enemy attention for 3s.', patch: { decoy: 3 } },
    ] },
  meteor: { id: 'meteor', cls: 'emberist', name: 'Dusk Meteor', unlock: 8, kind: 'ground', el: 'fire', icon: 'meteor', anim: 'cast', sfx: 'meteor_fall', hitsfx: 'meteor_impact', fx: 'meteor',
    base: { dmg: 3.8, cost: 38, cd: 10, range: 17, radius: 4.4, delay: 0.2, fall: 1.1, burn: { dmg: 0.8, dur: 3, el: 'fire' }, count: 1 },
    rk: { dmg: 0.4, cd: -0.4 },
    desc: (p) => `Call a meteor to strike a target area after ${p.fall}s: ${pc(p.dmg)} weapon damage as fire in ${p.radius} radius, plus burning. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'shower', name: 'Meteor Shower', desc: 'Three smaller meteors (55% damage each) scatter around the target.', patch: { count: 3, dmg: '*0.55', radius: 3.4 } },
      { id: 'sunfall', name: 'Sunfall', desc: 'Stuns for 1.8s and widens the impact +1.',  patch: { stun: 1.8, radius: '+1' } },
    ] },
  ward: { id: 'ward', cls: 'emberist', name: 'Candle Ward', unlock: 10, kind: 'heal', el: 'light', icon: 'ward', anim: 'buff', sfx: 'heal',
    base: { cost: 34, cd: 14, range: 0, radius: 11, pct: 0.28, dur: 4, barrier: 0, delay: 0.15 },
    rk: { pct: 0.03, cd: -0.5 },
    desc: (p) => `Candle-light mends you and allies within ${p.radius}: restores ${pc(p.pct)} of max life over ${p.dur}s. Costs ${p.cost} Mana.`,
    mods: [
      { id: 'flash', name: 'Guttering Flash', desc: 'Heals instantly and adds a barrier equal to 10% max life.', patch: { dur: 0, barrier: 0.1 } },
      { id: 'sanct', name: 'Lantern Sanctuary', desc: 'Leaves a pool of light for 8s that heals 4% max life per second.', patch: { pct: '*0.5', pool: 8 } },
    ] },
};

// Talents: choose 1 of 2 at each tier (character levels 4, 8, 12, 16, 20)
export const TALENT_LEVELS = [4, 8, 12, 16, 20];
export const TALENTS = {
  warden: [
    [{ id: 'w_hard', name: 'Hardened', desc: '+15% armor, +8% max life.', st: { armorPct: 15, lifePct: 8 } }, { id: 'w_brawl', name: 'Brawler', desc: '+10% damage, +8% haste.', st: { dmgPct: 10, haste: 8 } }],
    [{ id: 'w_fury', name: 'Furious', desc: '+50% Fury generated.', st: { furyGain: 50 } }, { id: 'w_unyield', name: 'Unyielding', desc: 'Below 35% life, gain a barrier worth 30% max life (once per 25s).', st: { unyielding: 1 } }],
    [{ id: 'w_thorn', name: 'Thornmail', desc: 'Attackers take 15 + 4/level damage.', st: { thornsLvl: 1 } }, { id: 'w_exec', name: 'Executioner', desc: '+35% damage to enemies below 30% life.', st: { execute: 35 } }],
    [{ id: 'w_pack', name: 'Pack Leader', desc: 'Allies within 12 gain +10% damage and +10% armor.', st: { auraDmg: 10, auraArmor: 10 } }, { id: 'w_bers', name: 'Berserker', desc: '+25% damage, +25% crit damage, but -10% armor.', st: { dmgPct: 25, critD: 25, armorPct: -10 } }],
    [{ id: 'w_flame', name: 'Immortal Flame', desc: 'Once per 90s, a killing blow instead leaves you at 40% life.', st: { immortal: 1 } }, { id: 'w_whirl', name: 'Whirling Fury', desc: '-20% skill cooldowns, +10% move speed.', st: { cdr: 20, moveP: 10 } }],
  ],
  stalker: [
    [{ id: 's_eye', name: 'Keen Eyes', desc: '+8% critical chance.', st: { critC: 8 } }, { id: 's_hands', name: 'Quick Hands', desc: '+12% haste.', st: { haste: 12 } }],
    [{ id: 's_foot', name: 'Fleet Foot', desc: '+10% movement speed.', st: { moveP: 10 } }, { id: 's_tips', name: 'Poison Tips', desc: 'Attacks poison for 40% weapon damage over 3s.', st: { poisonTips: 1 } }],
    [{ id: 's_aim', name: 'Deadly Aim', desc: '+35% critical damage.', st: { critD: 35 } }, { id: 's_path', name: 'Pathfinder', desc: '+40% Focus regeneration, +6% movement.', st: { resRegenP: 40, moveP: 6 } }],
    [{ id: 's_pack', name: 'Pack Hunter', desc: 'Allies within 12 gain +10% damage and +5% crit.', st: { auraDmg: 10, auraCrit: 5 } }, { id: 's_evade', name: 'Evasion', desc: '+14% chance to dodge attacks.', st: { dodge: 14 } }],
    [{ id: 's_hail', name: 'Hail of Arrows', desc: '+1 projectile on arrow skills.', st: { projAdd: 1 } }, { id: 's_shadow', name: 'Shadowstep', desc: 'Rolling grants 2s of +20% damage; -25% roll cooldown.', st: { rollBonus: 1 } }],
  ],
  emberist: [
    [{ id: 'e_mind', name: 'Quickened Mind', desc: '+10% haste, +5% crit.', st: { haste: 10, critC: 5 } }, { id: 'e_res', name: 'Deep Reserves', desc: '+30% max Mana, +25% Mana regeneration.', st: { resPct: 30, resRegenP: 25 } }],
    [{ id: 'e_pyro', name: 'Pyromaniac', desc: '+20% fire damage.', st: { fireP: 20 } }, { id: 'e_frost', name: 'Frostbound', desc: '+20% cold damage; cold hits chill enemies.', st: { coldP: 20, chillTouch: 1 } }],
    [{ id: 'e_barrier', name: 'Cinder Barrier', desc: 'Killing an enemy grants a barrier worth 4% max life.', st: { barrierKill: 4 } }, { id: 'e_siphon', name: 'Soul Siphon', desc: 'Kills restore 6 Mana and 2% max life.', st: { siphon: 1 } }],
    [{ id: 'e_light', name: 'Lightbringer', desc: '+30% healing; allies within 12 gain +10% damage.', st: { healP: 30, auraDmg: 10 } }, { id: 'e_elem', name: 'Elementalist', desc: '+12% to all damage, +10% area.', st: { dmgPct: 12, area: 10 } }],
    [{ id: 'e_echo', name: 'Spell Echo', desc: '15% chance for skills to be cast twice (second at 60% power).', st: { echo: 15 } }, { id: 'e_arch', name: 'Archmage', desc: '+1 to all skills, +15% cooldown reduction.', st: { skillAll: 1, cdr: 15 } }],
  ],
};

export function pc(v) { return Math.round(v * 100) + '%'; }

// Merge a mod patch onto params
export function applyPatch(p, patch) {
  for (const k in patch) {
    const v = patch[k];
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && typeof p[k] === 'object' && p[k] !== null) { p[k] = { ...p[k], ...v }; continue; }
    if (typeof v === 'string') {
      if (v[0] === '*') p[k] = (p[k] ?? 1) * parseFloat(v.slice(1));
      else if (v[0] === '+') p[k] = (p[k] ?? 0) + parseFloat(v.slice(1));
    } else p[k] = v && typeof v === 'object' ? { ...v } : v;
  }
  return p;
}
// Effective params for a skill at a rank (1..) with chosen mod id and a stat object (can be null)
export function skillParams(id, rank, modId, S) {
  const def = SKILLS[id];
  if (!def) return null;
  const p = JSON.parse(JSON.stringify(def.base));
  p.el = def.el;
  const r = Math.max(1, rank) - 1;
  for (const k in def.rk) p[k] = (p[k] ?? 0) + def.rk[k] * r;
  if (modId) { const m = def.mods.find((x) => x.id === modId); if (m) applyPatch(p, m.patch); }
  if (p.cd < 0.25) p.cd = 0.25;
  if (S) {
    if (def.kind === 'proj' && S.projAdd && def.cls === 'stalker') p.count += S.projAdd;
    else if (def.kind === 'proj' && S.projAdd) p.count += S.projAdd;
    if (S.pierceAdd) p.pierce = (p.pierce || 0) + S.pierceAdd;
    if (S.area) { if (p.radius) p.radius *= 1 + S.area / 100; if (p.land) p.land.radius *= 1 + S.area / 100; if (p.explode) p.explode *= 1 + S.area / 100; }
    const cd = (S.haste || 0) / 100 + (def.basic ? 0 : (S.cdr || 0) / 100);
    if (p.cd > 0) p.cd = p.cd / (1 + (S.haste || 0) / 100) * (1 - Math.min(0.6, def.basic ? 0 : (S.cdr || 0) / 100));
    void cd;
  }
  return p;
}
export function skillByCls(cls) { return CLASSES[cls].skills.map((id) => SKILLS[id]); }
export function talentById(cls, id) { for (const tier of TALENTS[cls] || []) for (const t of tier) if (t.id === id) return t; return null; }
