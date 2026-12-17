export const classes = ['Vanguard', 'Wayfarer', 'Oracle']
export const tints = ['#ffb353', '#6bffbf', '#cb9aff']
export const kits = [
  [
    ['Sundercut', 0, 0.48, 2.9, 'Sweep the blade through nearby foes. Restore 8 focus.', 'blade'],
    ['Sunwheel', 18, 2.6, 4.4, 'Spin once, dealing heavy damage all around you.', 'whirl'],
    ['Breakwater', 15, 4, 6, 'Rush your target, stunning foes on impact.', 'lance'],
    ['Oath of Iron', 20, 10, 6, 'Shield nearby allies and draw enemy attention for 5s.', 'shield'],
    ['Daybreak', 42, 12, 6, 'Shatter the ground with holy fire. Stun for 2s.', 'sun'],
  ],
  [
    ['Thornshot', 0, 0.34, 9, 'Shoot an arrow. Restore 6 focus.', 'bow'],
    ['Split Sky', 17, 2.4, 9, 'Send a fan of piercing thorns through the pack.', 'fan'],
    ['Briar Trap', 14, 5, 9, 'Root enemies at your target in a tangle of thorns.', 'trap'],
    ['Hunting Moon', 22, 10, 7, 'Hasten allies and boost critical chance for 5s.', 'moon'],
    ['Starfall', 40, 11, 10, 'Rain arrows on the target area for 3s.', 'rain'],
  ],
  [
    ['Wisp', 0, 0.56, 8.5, 'Blast a foe with a spark that jumps once. Restore 9 focus.', 'spark'],
    ['Void Bloom', 20, 2.8, 9, 'Detonate a star at your target.', 'bloom'],
    ['Winter Tide', 16, 5, 5, 'Freeze surrounding enemies for 2s.', 'snow'],
    ['Vespers', 25, 9, 8, 'Heal yourself and nearby allies.', 'heal'],
    ['Tempest', 45, 12, 10, 'Call lightning down four times around a target.', 'storm'],
  ],
]
export const zones = ['Lantern Rest', 'Honeywood', 'The Violet Cairns', 'Cinder Abbey', 'Choir of Ash']
export const zone = (x) => (x < 10 ? 0 : x < 42 ? 1 : x < 74 ? 2 : x < 103 ? 3 : 4)
export const road = (x) => -2.9 * Math.sin(x * 0.15) + 1.45 * Math.sin(x * 0.31)
export const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
export const dist = (p, b) => Math.hypot(p.x - b.x, p.y - b.y)
export function walk(p, x, y) {
  x = clamp(x, -8, 122)
  if (Math.min(x, p.x) <= 10.6 && Math.max(x, p.x) >= 9.4) {
    if (Math.abs(y - road(10)) > 2.5) x = p.x < 10 ? Math.min(9.39, x) : Math.max(10.61, x)
    if (x > 9.39 && x < 10.61) y = clamp(y, road(10) - 2.5, road(10) + 2.5)
  }
  const bound = clamp((x - 3) * 1.35 + 12, 12, 22)
  p.x = x
  p.y = clamp(y, -bound, bound)
}
export const slots = ['Weapon', 'Mantle', 'Crown', 'Band', 'Boots']
export const colors = ['#e1dbcb', '#64e6b1', '#72baff', '#d39aff', '#ffb84f']
export const grades = ['Worn', 'Enchanted', 'Rare', 'Mythic', 'Relic']
export const stats = [
  'Power',
  'Vitality',
  'Armor',
  'Critical %',
  'Haste %',
  'Leech %',
  'Stride %',
  'Focus / s',
]
export const need = (l) => Math.floor(62 + 17 * l + 4 * l * l)
export const beasts = [
  // name, hp, speed, dmg, range, cooldown, tell, radius, behavior
  ['Russet fang', 52, 3.6, 9, 1.6, 1.55, 0.38, 1.6, 'bite'],
  ['Quill imp', 48, 2, 8, 7, 2.2, 0.74, 1.35, 'shot'],
  ['Honey brute', 125, 1.75, 24, 2.4, 2.8, 1.1, 2.9, 'smash'],
  ['Lantern moth', 44, 3, 8, 5.5, 2.4, 0.9, 1.9, 'pool'],
  ['Thorn king', 242, 2.5, 24, 6.5, 3, 0.96, 2.4, 'rush'],
  ['Carrion knight', 135, 2.5, 19, 2, 1.8, 0.58, 2.2, 'bite'],
  ['Bone chanter', 83, 1.9, 16, 7, 2.7, 0.94, 2.2, 'mend'],
  ['Glass widow', 77, 4.7, 15, 2, 1.6, 0.5, 1.8, 'snare'],
  ['Violet eye', 82, 2.4, 18, 6, 2, 0.9, 1.7, 'shot'],
  ['Cairn mother', 420, 2, 26, 6, 3, 0.95, 2.5, 'spawn'],
  ['Furnace hound', 122, 4, 23, 6, 2.2, 0.75, 1.8, 'rush'],
  ['Ash deacon', 138, 2.4, 24, 6, 2.3, 0.8, 2, 'pool'],
  ['Bell guard', 250, 2.2, 38, 2.8, 2.5, 0.9, 3.2, 'smash'],
  ['Cinder wraith', 122, 4.3, 17, 2, 1.25, 0.45, 2.2, 'drain'],
  ['Pyre bishop', 660, 2.6, 32, 7, 2.6, 1, 3, 'volley'],
  ['Veyr, the Hollow Sun', 2550, 2.35, 59, 7, 2, 1, 3.4, 'boss'],
]
export const shrines = [
  [0, 0],
  [35, 8],
  [66, -8],
  [97, 8],
]
export const leaders = [4, 9, 14, 15]
export function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export const blessings = [
  [
    ['Rush of sap', 'Dodge restores 22 focus and hastens you for 1s.'],
    ['Oakheart', 'Flask also shields you for 4s.'],
  ],
  [
    ['Refrain', 'Every fourth basic attack hits for double damage.'],
    ['Cracked glass', 'Specials deal 22% more damage to wounded foes below half life.'],
  ],
  [
    ['Inspiration', 'Casting your support skill refreshes Sunwheel, Split Sky or Void Bloom.'],
    ['Afterglow', 'Using your ultimate heals you for 24% of max life.'],
  ],
]
export const tollNames = ['Dusk', 'Smoke', 'Cinders', 'Embers', 'Nightfall', 'Hollow Sky', 'Black Sun']
export const vigils = [
  [23, -17, 'Stag Lantern'],
  [31, 17, 'Fox Lantern'],
  [51, -17, 'Owl Lantern'],
  [63, 17, 'Moth Lantern'],
  [83, -17, 'Coal Lantern'],
  [94, 17, 'Ember Lantern'],
]
export const relic = [
  'Echo blade · Every sixth basic attack deals triple damage.',
  'Sun mantle · Each kill restores 3% of your life.',
  'Prism crest · Dodge cuts 1s from your ultimate cooldown.',
  'Solstice · Critical hits restore 3 focus.',
  'Drift · Your dodge recharges 35% sooner.',
]
