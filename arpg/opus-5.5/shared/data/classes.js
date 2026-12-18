// Classes, skills and talents. Numbers here are used by the server (authoritative) and the client (tooltips).

export const CLASSES = {
  warden: {
    id: 'warden', name: 'Warden', resource: 'Resolve', resColor: '#e0a040',
    blurb: 'Shield-bearer of the Wick. Wades into the dark, holds the line, and makes the pack come to him.',
    hp: 95, hpLvl: 15, mp: 50, mpLvl: 2, mpRegen: 1.5, mpOnHit: 4, armor: 12, speed: 5.0,
    start: { weapon: 'sword', offhand: 'shield', chest: 'mail' },
    skills: ['strike', 'bash', 'leap', 'warcry', 'whirl', 'quake'],
  },
  stalker: {
    id: 'stalker', name: 'Stalker', resource: 'Focus', resColor: '#7fd08a',
    blurb: 'A hunter who learned to see in the Gloam. Fast, fragile, deadly at range — never where the claws land.',
    hp: 82, hpLvl: 11, mp: 70, mpLvl: 3, mpRegen: 7, mpOnHit: 0, armor: 6, speed: 5.5,
    start: { weapon: 'bow', offhand: 'quiver', chest: 'leather' },
    skills: ['shot', 'multi', 'roll', 'trap', 'pierce', 'rain'],
  },
  lampwright: {
    id: 'lampwright', name: 'Lampwright', resource: 'Wick', resColor: '#6c8cff',
    blurb: 'Keeper of flame and light. Burns what crawls, mends what bleeds — the heart of any party.',
    hp: 78, hpLvl: 10, mp: 110, mpLvl: 7, mpRegen: 4.5, mpOnHit: 0, armor: 4, speed: 5.0,
    start: { weapon: 'wand', offhand: 'orb', chest: 'robe' },
    skills: ['ember', 'flare', 'mend', 'blink', 'pillar', 'sentinel'],
  },
};

// kind: 'melee' | 'ranged' | 'spell' — which damage source scales it.
// cast: seconds of action lock (scaled by attack speed). cd: cooldown seconds. cost: resource.
export const SKILLS = {
  // ---------------- Warden ----------------
  strike: { cls: 'warden', name: 'Cleaving Strike', unlock: 1, kind: 'melee', cast: 0.42, cd: 0, cost: 0, range: 2.7, arc: 2.2,
    target: 'dir', base: 1.0, perRank: 0.12, maxTargets: 5, dmgType: 'phys', sfx: 'strike',
    desc: 'Sweep your weapon in a wide arc, hitting up to 5 enemies. Builds Resolve on hit.' },
  bash: { cls: 'warden', name: 'Shield Bash', unlock: 2, kind: 'melee', cast: 0.4, cd: 3, cost: 12, range: 2.4,
    target: 'dir', base: 1.8, perRank: 0.2, stun: 1.4, stunRank: 0.1, dmgType: 'phys', sfx: 'bash',
    desc: 'Smash the enemy in front of you with your shield, stunning it. Doubles as an interrupt for charges and casts.' },
  leap: { cls: 'warden', name: 'Ironfall Leap', unlock: 3, kind: 'melee', cast: 0.6, cd: 7, cost: 18, range: 9, radius: 3,
    target: 'point', base: 1.5, perRank: 0.15, dmgType: 'phys', sfx: 'leap',
    desc: 'Leap to a point and crash down, damaging and knocking back everything nearby. Escape or engage.' },
  warcry: { cls: 'warden', name: 'Rallying Cry', unlock: 5, kind: 'melee', cast: 0.35, cd: 16, cost: 20, radius: 9,
    target: 'self', dur: 8, buff: 0.25, perRank: 0.03, dmgType: 'phys', sfx: 'warcry',
    desc: 'Roar: you and allies nearby deal more damage and take less for 8s. Nearby monsters are taunted to you.' },
  whirl: { cls: 'warden', name: 'Iron Whirl', unlock: 7, kind: 'melee', cast: 1.2, cd: 5, cost: 22, radius: 3.0,
    target: 'self', base: 0.85, perRank: 0.1, hits: 3, dmgType: 'phys', sfx: 'whirl',
    desc: 'Spin three times, striking every enemy around you on each turn.' },
  quake: { cls: 'warden', name: 'Earthsplitter', unlock: 9, kind: 'melee', cast: 0.6, cd: 9, cost: 26, range: 10, width: 2.4,
    target: 'dir', base: 2.6, perRank: 0.25, slow: 0.4, dmgType: 'phys', sfx: 'quake',
    desc: 'Split the earth in a line before you. Enemies caught are hurled up and slowed.' },

  // ---------------- Stalker ----------------
  shot: { cls: 'stalker', name: 'Quick Shot', unlock: 1, kind: 'ranged', cast: 0.36, cd: 0, cost: 0, range: 16, speed: 26,
    target: 'dir', base: 1.0, perRank: 0.12, proj: 'arrow', dmgType: 'phys', sfx: 'shot',
    desc: 'Loose a fast arrow. Your bread and butter.' },
  multi: { cls: 'stalker', name: 'Fan of Arrows', unlock: 2, kind: 'ranged', cast: 0.45, cd: 1.5, cost: 14, range: 14, speed: 24,
    target: 'dir', base: 0.7, perRank: 0.08, count: 5, spread: 0.7, proj: 'arrow', dmgType: 'phys', sfx: 'multi',
    desc: 'Fire five arrows in a fan. Shreds packs at close range.' },
  roll: { cls: 'stalker', name: 'Tumble', unlock: 3, kind: 'ranged', cast: 0.35, cd: 4, cost: 8, range: 5.5,
    target: 'point', dmgType: 'phys', sfx: 'roll',
    desc: 'Roll up to 5.5 units, untouchable while rolling. Your next shot within 3s is a guaranteed critical hit.' },
  trap: { cls: 'stalker', name: 'Snare Trap', unlock: 5, kind: 'ranged', cast: 0.4, cd: 8, cost: 18, range: 10, radius: 2.8,
    target: 'point', base: 0.6, perRank: 0.1, root: 2.5, dmgType: 'phys', sfx: 'trap',
    desc: 'Throw a trap. The first enemy to step near it springs it: everything nearby is rooted and bleeds.' },
  pierce: { cls: 'stalker', name: 'Gloam Bolt', unlock: 7, kind: 'ranged', cast: 0.75, cd: 5, cost: 24, range: 20, speed: 22,
    target: 'dir', base: 2.6, perRank: 0.25, proj: 'gloambolt', pierce: true, dmgType: 'gloom', sfx: 'pierce',
    desc: 'Charge a bolt of living dark that passes through every enemy in a line. Excellent against shields from the side.' },
  rain: { cls: 'stalker', name: 'Arrow Storm', unlock: 9, kind: 'ranged', cast: 0.5, cd: 10, cost: 30, range: 14, radius: 3.6,
    target: 'point', base: 0.55, perRank: 0.06, ticks: 6, dur: 2.0, dmgType: 'phys', sfx: 'rain',
    desc: 'Call down a storm of arrows on an area for 2 seconds.' },

  // ---------------- Lampwright ----------------
  ember: { cls: 'lampwright', name: 'Ember Bolt', unlock: 1, kind: 'spell', cast: 0.42, cd: 0, cost: 4, range: 15, speed: 17,
    target: 'dir', base: 1.0, perRank: 0.12, proj: 'ember', splash: 1.4, dmgType: 'fire', sfx: 'ember',
    desc: 'Hurl a bolt of flame that bursts on impact, scorching enemies next to the target.' },
  flare: { cls: 'lampwright', name: 'Flare', unlock: 2, kind: 'spell', cast: 0.4, cd: 6, cost: 18, radius: 4.5,
    target: 'self', base: 1.2, perRank: 0.12, stun: 1.6, dmgType: 'light', sfx: 'flare',
    desc: 'A blinding burst of light around you. Damages and stuns everything close. Gloam creatures take double.' },
  mend: { cls: 'lampwright', name: 'Kindle Life', unlock: 3, kind: 'spell', cast: 0.5, cd: 8, cost: 25, radius: 7,
    target: 'self', heal: 0.22, perRank: 0.025, dmgType: 'light', sfx: 'mend',
    desc: 'Heal yourself and every ally nearby for a share of their maximum life, plus a little over 4 seconds.' },
  blink: { cls: 'lampwright', name: 'Wick Step', unlock: 5, kind: 'spell', cast: 0.2, cd: 5, cost: 12, range: 8,
    target: 'point', base: 1.0, perRank: 0.1, dmgType: 'fire', sfx: 'blink',
    desc: 'Step through flame to a nearby point, leaving a burst of embers behind.' },
  pillar: { cls: 'lampwright', name: 'Sunpillar', unlock: 7, kind: 'spell', cast: 0.5, cd: 4, cost: 28, range: 13, radius: 2.4,
    target: 'point', base: 3.0, perRank: 0.3, delay: 0.6, dmgType: 'fire', sfx: 'pillar',
    desc: 'After a short delay, a column of sunfire crashes down on the target area. Huge damage, sets enemies alight.' },
  sentinel: { cls: 'lampwright', name: 'Lantern Sentinel', unlock: 9, kind: 'spell', cast: 0.5, cd: 14, cost: 35, range: 8,
    target: 'point', base: 0.55, perRank: 0.07, dur: 12, dmgType: 'fire', sfx: 'sentinel',
    desc: 'Raise a floating lantern that hurls embers at enemies for 12 seconds and lights the dark around it.' },
};

// Talents: at level 4, 8 and 12 pick one of two.
export const TALENT_LEVELS = [4, 8, 12];
export const TALENTS = {
  warden: [
    [{ id: 'bulwark', name: 'Bulwark', desc: '+25% armour and 15% chance to block attacks.' },
     { id: 'berserker', name: 'Berserker', desc: '+15% attack speed and 4% life steal.' }],
    [{ id: 'earthshaker', name: 'Earthshaker', desc: 'Ironfall Leap, Iron Whirl and Earthsplitter hit a 40% larger area.' },
     { id: 'avenger', name: 'Avenger', desc: 'Shield Bash stuns twice as long and its cooldown resets on kill.' }],
    [{ id: 'laststand', name: 'Last Stand', desc: 'Below 35% life you take 40% less damage.' },
     { id: 'warlord', name: 'Warlord', desc: 'Rallying Cry also heals allies for 20% of their life and lasts twice as long.' }],
  ],
  stalker: [
    [{ id: 'deadeye', name: 'Deadeye', desc: '+15% critical chance and +30% critical damage.' },
     { id: 'fleetfoot', name: 'Fleetfoot', desc: '+15% movement speed; Tumble cooldown -50%.' }],
    [{ id: 'splinter', name: 'Splinter', desc: 'Quick Shot splits into 3 arrows on hit.' },
     { id: 'barbed', name: 'Barbed', desc: 'All your arrows make enemies bleed for 60% extra damage over 3s.' }],
    [{ id: 'mark', name: "Hunter's Mark", desc: 'Your critical hits mark enemies: they take 25% more damage from everyone for 4s.' },
     { id: 'stormquiver', name: 'Storm Quiver', desc: 'Arrow Storm covers twice the area and Fan of Arrows fires 9 arrows.' }],
  ],
  lampwright: [
    [{ id: 'pyromancer', name: 'Pyromancer', desc: '+20% fire damage and your fire hits burn for 50% more over 3s.' },
     { id: 'lightkeeper', name: 'Lightkeeper', desc: 'Healing +50%, light radius +40%, and you (and anyone within 4 paces) are safe from the Matriarch\'s Gloom.' }],
    [{ id: 'twinember', name: 'Twin Ember', desc: 'Ember Bolt fires two bolts.' },
     { id: 'ward', name: 'Ward', desc: 'Kindle Life also shields allies for 20% of their max life for 6s.' }],
    [{ id: 'supernova', name: 'Supernova', desc: 'Flare radius and damage +60%.' },
     { id: 'choir', name: 'Lantern Choir', desc: 'You can keep two Lantern Sentinels at once, and they last 50% longer.' }],
  ],
};

export const MAX_LEVEL = 30;
export const MAX_SKILL_RANK = 10;
export function xpToNext(level) { return Math.round(40 * Math.pow(level, 1.7)); }

export function skillDamageMult(skill, rank) {
  return (skill.base || 0) + (skill.perRank || 0) * Math.max(0, rank - 1);
}

export const SKILL_SLOTS = ['LMB', 'RMB', 'Q', 'W', 'E', 'R'];
