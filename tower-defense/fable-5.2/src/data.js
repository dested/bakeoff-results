// Midnight Market — all game data (map, stalls, ghosts, waves). Pure data, shared by browser and node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TDData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const COLS = 24, ROWS = 14;

  // Main street (tile coords). Ghosts walk tile centres.
  const STREET = [[-1, 2], [6, 2], [6, 5], [2, 5], [2, 10], [10, 10], [10, 5], [15, 5], [15, 2], [21, 2], [21, 7], [15, 7], [15, 11], [24, 11]];
  // Rooftop draft: only Wisps ride it. Short, and it skirts the middle of the market entirely.
  const ROOFS = [[-1, 0], [23, 0], [23, 11], [24, 11]];

  const SPOT_ROWS = [
    '........................',
    '.o..o..o...o..o..o..o.o.',
    '........................',
    '..o..o.o......o.o.o.o.o.',
    '....o...o...o.....o.....',
    '.......o..............o.',
    '.o..o...o..o.o..o..o....',
    '....o..o....o.o.......o.',
    '.o......o..o....o.o.o...',
    '....o.o......o...o......',
    '............o....o..o.o.',
    '.o..o..o..o..o..........',
    '................o..o..o.',
    '........................',
  ];
  const SPOTS = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (SPOT_ROWS[y][x] === 'o') SPOTS.push({ x, y });

  // ---------------------------------------------------------------- stalls
  // Every stall: base stats, then a choice of two recipes (A or B), each with two tiers.
  const TOWERS = {
    dumpling: {
      name: 'Dumpling Cart', cost: 60, hue: '#f2e2bd', icon: 'dumpling',
      role: 'Fast single bites', blurb: 'Flicks dumplings at one ghost at a time. Cheap and quick, but every bite is small, so Picky Eaters wave most of it away.',
      base: { kind: 'bolt', range: 2.6, cd: 0.45, dmg: 9, speed: 15 },
      A: [
        { name: 'Soup Dumplings', cost: 70, desc: 'Bites burst: 55% damage splashes to ghosts nearby.', set: { splash: 0.95, splashF: 0.55, dmg: 10 } },
        { name: 'Scalding Broth', cost: 130, desc: 'Bigger burst, and everything splashed is scalded (slowed 25%).', set: { splash: 1.2, splashF: 0.7, dmg: 15, scald: 0.25 } },
      ],
      B: [
        { name: 'Twin Steamers', cost: 80, desc: 'Serves two different ghosts at once.', set: { multi: 2 } },
        { name: 'Lucky Coin', cost: 150, desc: 'Three ghosts at once. Every 4th dumpling hides a coin: 5x damage that ignores pickiness.', set: { multi: 3, critN: 4, critX: 5, dmg: 11 } },
      ],
    },
    wok: {
      name: 'Wok Station', cost: 120, hue: '#ff8a3c', icon: 'wok',
      role: 'Area damage', blurb: 'Lobs fried rice that feeds every ghost where it lands. Clears swarms. Slow against one big appetite.',
      base: { kind: 'lob', range: 2.5, cd: 1.5, dmg: 22, splash: 1.15, air: 0.5 },
      A: [
        { name: 'Chili Oil', cost: 110, desc: 'Each toss leaves burning oil for 3s. Burning ignores pickiness and reveals Shy ghosts.', set: { patchR: 1.15, patchDur: 3, patchDps: 10 } },
        { name: 'Ghost Pepper', cost: 190, desc: 'Oil burns hotter for 4s, and burning ghosts cannot be re-hungered by Mourners.', set: { patchR: 1.3, patchDur: 4, patchDps: 18, noHeal: true, dmg: 28 } },
      ],
      B: [
        { name: 'Wok Hei', cost: 120, desc: 'Swaps the toss for a constant cone of flame: hits everything in front, four times a second.', set: { kind: 'cone', cone: 0.55, cd: 0.25, dmg: 9, range: 2.4 } },
        { name: "Dragon's Breath", cost: 200, desc: 'A wider, hotter cone that singes ghosts (slowed 25%).', set: { cone: 0.85, dmg: 15, singe: 0.25, range: 2.7 } },
      ],
    },
    tea: {
      name: 'Tea House', cost: 90, hue: '#7fd6b4', icon: 'tea',
      role: 'Slows ghosts', blurb: 'Ghosts linger in its steam: everything in range moves 30% slower. Serves no food by itself.',
      base: { kind: 'aura', range: 2.2, slow: 0.3 },
      A: [
        { name: 'Bubble Tea', cost: 90, desc: 'Also fires a tapioca pearl every 2s that roots the lead ghost for 0.8s.', set: { pearl: { dmg: 12, stun: 0.8, n: 1, cd: 2.0, speed: 12 } } },
        { name: 'Brown Sugar Boba', cost: 150, desc: 'Three pearls at once, heavier, 1.1s root.', set: { pearl: { dmg: 32, stun: 1.1, n: 3, cd: 2.0, speed: 12 } } },
      ],
      B: [
        { name: 'Jasmine Calm', cost: 100, desc: 'Steam soothes: ghosts in range lose 60% of their pickiness. Slow 38%.', set: { strip: 0.6, slow: 0.38 } },
        { name: 'Sleepy Chamomile', cost: 160, desc: 'Pickiness gone entirely, slow 45%, and ghosts in the steam cannot be re-hungered.', set: { strip: 1, slow: 0.45, calm: true, range: 2.5 } },
      ],
    },
    lantern: {
      name: 'Lantern Post', cost: 70, hue: '#ffd35a', icon: 'lantern',
      role: 'Reveals, supports', blurb: 'Its light reveals Shy ghosts so stalls can serve them, and lit ghosts take 10% more. Serves no food.',
      base: { kind: 'light', range: 3.0, mark: 0.1 },
      A: [
        { name: 'Festival Lights', cost: 100, desc: 'Stalls within 2.6 tiles serve 20% faster and cannot be doused by Wailers.', set: { buffR: 2.6, buffRate: 1.2, ward: true } },
        { name: 'Grand Festival', cost: 170, desc: 'Nearby stalls serve 35% faster and reach 12% further.', set: { buffR: 2.6, buffRate: 1.35, buffRange: 1.12 } },
      ],
      B: [
        { name: 'Spirit Lantern', cost: 110, desc: 'Wider light. Lit ghosts take 25% more from everything.', set: { range: 3.5, mark: 0.25 } },
        { name: 'Moon Lantern', cost: 180, desc: 'Huge light, +40% damage taken, and moonlight itself feeds every lit ghost.', set: { range: 4.2, mark: 0.4, moon: 6 } },
      ],
    },
    skewer: {
      name: 'Skewer Grill', cost: 150, hue: '#e0563c', icon: 'skewer',
      role: 'Long range, big bites', blurb: 'Throws a long skewer in a straight line through up to 3 ghosts. Big bites shrug off pickiness. Line it up with a lane.',
      base: { kind: 'line', range: 4.5, cd: 2.6, dmg: 60, pierce: 3, len: 5.5 },
      A: [
        { name: 'Long Skewers', cost: 130, desc: 'Pierces every ghost on a longer line; each one after the first takes 15% more.', set: { pierce: 99, len: 7.5, ramp: 0.15, range: 5 } },
        { name: 'Kebab Line', cost: 220, desc: 'Heavier skewers that pin every ghost they pass through for 0.5s.', set: { dmg: 105, pin: 0.5 } },
      ],
      B: [
        { name: 'Honey Glaze', cost: 140, desc: 'One ghost only, but adds 6% of its full hunger per hit. Made for Gluttons.', set: { pierce: 1, dmg: 85, pct: 0.06, cd: 2.0 } },
        { name: 'Char Siu', cost: 240, desc: '150 + 10% of full hunger, and the glazed ghost is slowed 35% for 2s.', set: { dmg: 150, pct: 0.10, glaze: 0.35 } },
      ],
    },
    floss: {
      name: 'Candy Floss', cost: 110, hue: '#ff8ad0', icon: 'floss',
      role: 'Sticky damage over time', blurb: 'Winds sticky floss onto ghosts, up to 4 stacks, each feeding slowly. Ignores pickiness. Mourners can out-heal it.',
      base: { kind: 'bolt', range: 2.6, cd: 0.6, dmg: 2, speed: 11, sticky: 1, maxStacks: 4, stackDps: 5, stackDur: 4, spread: true },
      A: [
        { name: 'Caramel', cost: 110, desc: 'Up to 6 stacks, and each stack slows the ghost 6%.', set: { maxStacks: 6, stackSlow: 0.06 } },
        { name: 'Molasses', cost: 180, desc: 'Stacks feed harder and last 7s.', set: { stackDps: 9, stackDur: 7, stackSlow: 0.07 } },
      ],
      B: [
        { name: 'Pop Candy', cost: 120, desc: 'When a sticky ghost is fed it pops: 14 damage per stack to ghosts nearby, and passes a stack on.', set: { pop: 14, popR: 1.3 } },
        { name: 'Chain Pop', cost: 200, desc: 'Bigger, wider pops (26 per stack). Packed crowds go off like a string of crackers.', set: { pop: 26, popR: 1.6, maxStacks: 5 } },
      ],
    },
    cracker: {
      name: 'Firecracker Stand', cost: 160, hue: '#ff4d5e', icon: 'cracker',
      role: 'Chains through crowds', blurb: 'A string of crackers that jumps to 3 more ghosts nearby, losing a little each jump. Weak against one big appetite.',
      base: { kind: 'bolt', range: 2.8, cd: 1.4, dmg: 26, speed: 13, chain: 3, chainF: 0.8, chainR: 1.5 },
      A: [
        { name: 'Dragon Dance', cost: 140, desc: 'Jumps 6 times and loses nothing between jumps.', set: { chain: 6, chainF: 1, chainR: 1.8 } },
        { name: 'Long Dragon', cost: 230, desc: '10 jumps, heavier crackers, longer leaps.', set: { chain: 10, dmg: 34, chainR: 2.1 } },
      ],
      B: [
        { name: 'Thunderclap', cost: 150, desc: 'Every 6s a clap startles every ghost in range for 1s and reveals them.', set: { clapCd: 6, clapStun: 1.0 } },
        { name: 'Rolling Thunder', cost: 240, desc: 'Claps every 4.5s for 1.4s; startled ghosts take 20% more.', set: { clapCd: 4.5, clapStun: 1.4, clapVuln: 2.5, dmg: 34 } },
      ],
    },
    shrine: {
      name: 'Offering Shrine', cost: 100, hue: '#b79cff', icon: 'shrine',
      role: 'Earns coins', blurb: 'Serves nothing. Pays 12 coins every wave it stands. A bet that you can hold the street without those coins tonight.',
      base: { kind: 'eco', range: 0, pay: 12 },
      A: [
        { name: 'Incense', cost: 80, desc: 'Ghosts fed within 2.5 tiles leave 1 extra coin. Wants to sit in your busiest corner.', set: { incense: 1, range: 2.5 } },
        { name: 'Temple Bell', cost: 140, desc: '2 extra coins per ghost fed nearby, and 20 per wave.', set: { incense: 2, pay: 20, range: 2.8 } },
      ],
      B: [
        { name: 'Fortune Teller', cost: 90, desc: 'Each wave pays 3% interest on coins you have saved (up to 20). Only your best fortune teller pays interest.', set: { interest: 0.03, interestCap: 20 } },
        { name: 'Lucky Cat', cost: 150, desc: '5% interest (up to 40), and 18 per wave.', set: { interest: 0.05, interestCap: 40, pay: 18 } },
      ],
    },
  };
  const TOWER_ORDER = ['dumpling', 'lantern', 'tea', 'shrine', 'floss', 'wok', 'skewer', 'cracker'];

  // ---------------------------------------------------------------- ghosts
  // hp is a multiple of HP_BASE * hpMul(wave). speed is tiles per second.
  const ENEMIES = {
    wanderer: { name: 'Wanderer', hp: 1, speed: 1.1, bounty: 5, lives: 1, r: 0.3, hue: '#9fe8ff',
      trait: 'Just hungry.', answer: 'Anything works.' },
    sprite: { name: 'Sprite', hp: 0.34, speed: 2.0, bounty: 2, lives: 1, r: 0.19, hue: '#c8ff9a',
      trait: 'Tiny, quick, comes in crowds.', answer: 'One bite at a time is too slow: splash, chains, pops.' },
    glutton: { name: 'Glutton', hp: 6.5, speed: 0.62, bounty: 22, lives: 3, r: 0.46, hue: '#ffb36b',
      trait: 'Enormous appetite. Blows out 3 lanterns.', answer: 'Splash barely dents it: Honey Glaze, sticky floss, focused bites.' },
    picky: { name: 'Picky Eater', hp: 1.5, speed: 1.0, bounty: 8, lives: 1, r: 0.32, hue: '#d9c9ff', armor: 5, armorW: 0.55,
      trait: 'Waves away part of every bite. Small bites do almost nothing.', answer: 'Big bites (Skewer), burning or sticky damage, or Jasmine tea.' },
    shy: { name: 'Shy Ghost', hp: 1.1, speed: 1.25, bounty: 8, lives: 1, r: 0.28, hue: '#8f9bff', shy: true,
      trait: 'Invisible to stalls unless lit, burning, sticky or startled.', answer: 'Lantern light on their route. Splash only finds them next to something visible; a Thunderclap flushes them out.' },
    mourner: { name: 'Mourner', hp: 2.2, speed: 0.95, bounty: 12, lives: 2, r: 0.36, hue: '#6ee0c2', heal: 0.045, healR: 1.9,
      trait: 'Re-hungers every ghost near it, 4.5% a second.', answer: 'Burst it down first, or stop the healing (Ghost Pepper, Chamomile).' },
    nester: { name: 'Nesting Ghost', hp: 2.6, speed: 0.9, bounty: 6, lives: 2, r: 0.38, hue: '#ffe07a', brood: 4,
      trait: 'When fed, 4 Sprites spill out where it stood.', answer: 'Feed it early in the street, with splash close by. Never at the gate.' },
    gust: { name: 'Gust', hp: 0.9, speed: 2.35, bounty: 7, lives: 1, r: 0.26, hue: '#e8f6ff', slowRes: 1, stunRes: 0.6,
      trait: 'Very fast. Cannot be slowed, barely startled.', answer: 'Tea does nothing. Needs damage spread along the street, long range.' },
    wailer: { name: 'Wailer', hp: 3.2, speed: 0.85, bounty: 15, lives: 2, r: 0.4, hue: '#ff7a9c', wail: 5, wailR: 2.3, wailDur: 2.6,
      trait: 'Every 5s its wail douses all stalls within 2.3 tiles for 2.6s.', answer: 'Spread out, out-range it, or keep stalls under Festival Lights.' },
    wisp: { name: 'Wisp', hp: 0.6, speed: 1.45, bounty: 7, lives: 1, r: 0.22, hue: '#7cf5e6', fly: true,
      trait: 'Rides the rooftop draft around the edge, skipping the middle of the market.', answer: 'Keep something along the top row and the right edge.' },
    king: { name: 'Starving King', hp: 22, speed: 0.55, bounty: 150, lives: 10, r: 0.62, hue: '#ff5a4a', armor: 2, armorW: 0.15, slowRes: 0.5, stunRes: 0.75, boss: true, court: 5,
      trait: 'A bottomless boss. Resists slows and startles, spills Sprites at every quarter. Blows out 10 lanterns.', answer: 'Percent damage (Honey Glaze), sticky stacks, marks, and time.' },
  };

  const HP_BASE = 40;
  // steady growth, a steeper climb from wave 16, then the last three waves trade toughness for sheer numbers
  function hpMul(w) { return Math.pow(1.115, w - 1) * (1 + 0.15 * Math.max(0, w - 15)) * (w >= 28 ? 0.7 : 1); }
  function waveBonus(w) { return 24 + 3 * w; }

  // [type, count, gap seconds, start seconds, optional hunger multiplier]
  const WAVES = [
    [['wanderer', 8, 1.4, 0]],
    [['wanderer', 12, 1.1, 0]],
    [['wanderer', 6, 1.4, 0], ['sprite', 12, 0.45, 6]],
    [['wanderer', 14, 0.9, 0], ['sprite', 8, 0.4, 10]],
    [['glutton', 2, 6, 0], ['wanderer', 12, 1.0, 2]],
    [['sprite', 26, 0.35, 0], ['wanderer', 8, 1.2, 4]],
    [['picky', 6, 1.8, 0], ['wanderer', 10, 1.0, 3]],
    [['wisp', 4, 1.8, 0], ['wanderer', 12, 0.9, 2], ['picky', 4, 2, 8]],
    [['shy', 4, 1.8, 0], ['sprite', 18, 0.4, 5], ['glutton', 2, 5, 6]],
    [['king', 1, 0, 6, 0.6], ['wanderer', 14, 0.9, 0], ['sprite', 14, 0.4, 14]],
    [['nester', 5, 2.5, 0], ['picky', 8, 1.4, 3], ['wisp', 6, 1.0, 10]],
    [['gust', 12, 0.8, 0], ['wanderer', 10, 0.8, 1], ['shy', 9, 1.2, 22]],
    [['mourner', 3, 5, 2], ['glutton', 5, 3.5, 1], ['wanderer', 14, 0.8, 0], ['picky', 6, 1.5, 6]],
    [['wailer', 3, 6, 2], ['sprite', 34, 0.3, 0], ['wisp', 8, 1, 8]],
    [['shy', 11, 0.9, 0], ['picky', 14, 1.0, 13], ['wisp', 10, 0.9, 8], ['glutton', 3, 4, 16], ['mourner', 2, 6, 17]],
    [['glutton', 8, 2.5, 0], ['mourner', 3, 6, 3], ['gust', 10, 0.7, 12]],
    [['sprite', 50, 0.25, 0], ['nester', 8, 2, 2], ['gust', 10, 0.8, 10]],
    [['shy', 16, 0.9, 0], ['wailer', 4, 5, 2], ['wisp', 12, 0.8, 6]],
    [['picky', 20, 0.8, 0], ['mourner', 5, 4, 2], ['glutton', 6, 3, 6]],
    [['king', 1, 0, 8], ['shy', 10, 1.2, 0], ['gust', 12, 0.8, 4], ['nester', 6, 2.5, 10]],
    [['wanderer', 40, 0.35, 0], ['wailer', 4, 5, 3], ['picky', 10, 1.2, 6]],
    [['wisp', 24, 0.5, 0], ['glutton', 8, 2.5, 2], ['mourner', 4, 5, 5]],
    [['nester', 14, 1.5, 0], ['gust', 16, 0.6, 6], ['shy', 12, 1, 8]],
    [['picky', 24, 0.7, 0], ['wailer', 6, 4, 2], ['sprite', 40, 0.25, 10]],
    [['glutton', 14, 1.8, 0], ['mourner', 6, 4, 3], ['wisp', 14, 0.7, 10], ['shy', 10, 1, 12]],
    [['gust', 30, 0.45, 0], ['nester', 12, 1.6, 3], ['picky', 14, 1, 8]],
    [['shy', 24, 0.6, 0], ['wailer', 6, 4, 2], ['glutton', 10, 2.2, 6], ['wisp', 16, 0.6, 10]],
    [['sprite', 30, 0.4, 0], ['mourner', 5, 4, 2], ['picky', 18, 0.9, 6], ['nester', 5, 3, 10]],
    [['glutton', 14, 1.8, 0], ['wailer', 6, 4, 2], ['gust', 20, 0.55, 8], ['shy', 14, 0.9, 10], ['wisp', 14, 0.7, 14]],
    [['king', 1, 0, 10], ['picky', 20, 0.9, 0], ['mourner', 6, 4, 4], ['wailer', 5, 5, 6], ['shy', 12, 1, 12], ['gust', 12, 0.8, 16], ['wisp', 12, 0.8, 20], ['glutton', 8, 3, 24]],
  ];

  return {
    COLS, ROWS, STREET, ROOFS, SPOTS, TOWERS, TOWER_ORDER, ENEMIES, WAVES,
    HP_BASE, hpMul, waveBonus,
    START_COINS: 220, START_LIVES: 20, SELL: 0.75,
  };
});
