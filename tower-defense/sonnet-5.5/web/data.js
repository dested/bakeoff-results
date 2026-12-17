// LAST REEF — static game data (towers, enemies, waves, map).
// Everything here is plain data + tiny pure functions so the same module runs in Node (tuning) and in the browser.

export const CFG = {
  dt: 1 / 60,
  lives: 25,
  startGold: 260,
  firstWaveDelay: 18,   // seconds of build time before wave 1 spawns
  waveInterval: 25,     // seconds between wave starts
  sellRate: 0.7,
  totalWaves: 30,
  waveBonus: (n) => 30 + 3 * n,
  maxTime: 4000,
};

// Late-game difficulty knob (waves 25+). Tuned so the best known plan wins by a hair.
const envn = (k, d) => (typeof process !== 'undefined' && process.env && process.env[k]) ? +process.env[k] : d;
export const TUNE = { late: envn('LATE', 0.92), mid: envn('MID', 1) };
export const hpScale = (n) => (n >= 25 ? TUNE.late : n >= 15 ? TUNE.mid : 1) * Math.pow(1.07, n - 1) * (1 + 0.012 * (n - 1)) * (n > 18 ? Math.pow(1.075, n - 18) : 1);
export const bountyScale = (n) => 1 + 0.04 * (n - 1);

// ---------------------------------------------------------------- MAP (world 1600 x 900)
export const MAP = {
  w: 1600,
  h: 900,
  // Ground current: where everything swims. Enters left, ends at the Coral Heart (bottom right).
  ground: [[-50, 170], [1200, 170], [1200, 430], [380, 430], [380, 690], [1500, 690]],
  // Surface drift: bags and other floaters ride the surface straight at the Heart.
  air: [[-50, 300], [420, 300], [820, 440], [1220, 560], [1500, 690]],
  heart: [1530, 690],
  roadWidth: 46,
  // Pads are listed best-covered first (index 0 is the strongest all-round pad).
  spots: [
    [980, 570], [470, 360], [750, 360], [1120, 610], [470, 250], [600, 340],
    [1120, 520], [840, 520], [880, 340], [1030, 360], [1330, 600], [150, 260],
    [700, 570], [740, 250], [840, 610], [1420, 620], [1010, 250], [560, 610],
    [1330, 775], [560, 520], [1010, 90], [470, 90], [740, 90], [200, 90],
    [520, 775], [790, 775], [1060, 775], [260, 360], [1450, 560], [270, 560],
    [1310, 250], [1310, 360], [270, 650], [1330, 520], [160, 480], [1420, 300],
    [160, 600],
  ].map(([x, y], i) => ({ id: i, x, y })),
};

// ---------------------------------------------------------------- TOWERS
// Upgrade tree: tier 1 (single) -> tier 2 fork (a | b) -> tier 3 capstone for the chosen branch.
// Codes: '1', '2a', '2b', '3a', '3b'. `apply(s)` mutates a copy of the tower's stats.
const mul = (s, k, v) => { s[k] *= v; };

export const TOWERS = {
  shrimp: {
    id: 'shrimp', name: 'Pistol Shrimp', short: 'Shrimp', cost: 55, color: '#ff6b4a', key: '1',
    role: 'Rapid single target',
    blurb: 'Cheap and quick. Snaps cavitation bubbles at the first thing it sees. Hits surface and seabed.',
    combos: [['lantern', 'Light speeds the snap rate +20–65% and reveals Glass Shrimp.'], ['cone', "A Cone Snail's mark makes every snap hit +25–40% harder."], ['jelly', 'Slowed targets stay inside snap range longer.']],
    base: { range: 165, cd: 0.5, dmg: 10, pierce: 0, ground: true, air: true,
      multi: 1, multiDmg: 0.7, splash: 0, splashDmg: 0.6, nth: 0, nthMul: 2.5, nthR: 95, nthStun: 0.7, crit: 0, critMul: 3, exec: 0 },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Twin Snap', cost: 50, desc: 'Fires at TWO targets per snap (second at 70%). +10% damage.',
        apply: (s) => { s.multi = 2; s.dmg *= 1.1; s.range += 10; } },
      '2a': { name: 'Cavitation', cost: 95, desc: 'Bubbles burst: 60% splash around every hit. Great vs. swarms.',
        apply: (s) => { s.splash = 55; s.dmg *= 1.1; } },
      '3a': { name: 'Sonic Boom', cost: 175, desc: 'Every 4th snap is a shockwave: x2.5 damage, wide blast, ignores armor, stuns 0.7s.',
        apply: (s) => { s.nth = 4; s.cd *= 0.9; } },
      '2b': { name: 'Crack Shot', cost: 95, desc: 'Slow, heavy single snaps: x3.3 damage, 50% armor piercing, +40 range, one target.',
        apply: (s) => { s.multi = 1; s.cd *= 1.9; s.dmg *= 3.3; s.pierce = 0.5; s.range += 40; } },
      '3b': { name: 'Mantis Heart', cost: 175, desc: '30% crits for x3.5. Finishes non-boss enemies under 20% health.',
        apply: (s) => { s.crit = 0.3; s.critMul = 3.5; s.exec = 0.2; s.pierce = 0.7; } },
    },
  },

  urchin: {
    id: 'urchin', name: 'Sea Urchin', short: 'Urchin', cost: 75, color: '#a05cf0', key: '2',
    role: 'Close-range area',
    blurb: 'A ring of spines that hits EVERY seabed enemy nearby, seen or not. Cannot reach the surface.',
    combos: [['jelly', 'Whirlpool drags enemies into the ring: every spine hits the whole clump.'], ['cone', 'Marked enemies take extra from every spine and mine.'], ['lantern', 'Faster pulses; also lights Glass Shrimp for your other towers.']],
    base: { range: 100, cd: 1.0, dmg: 12, pierce: 0, ground: true, air: false,
      venom: 0, venomMax: 4, venomDur: 4, volley: 0, volleyRange: 205, volleyDmg: 10, mine: 0, mineMax: 0, mineDmg: 0, mineR: 70, mineStun: 0 },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Barbed Spines', cost: 60, desc: 'Spines inject venom: stacks to x4, 6 dmg/s each, ignores armor.',
        apply: (s) => { s.venom = 6; } },
      '2a': { name: 'Spine Storm', cost: 115, desc: 'Also launches spines at up to 5 enemies out to 205 range, each venomous.',
        apply: (s) => { s.volley = 5; } },
      '3a': { name: 'Thornfield', cost: 210, desc: 'Pulses twice as fast, 40% armor piercing, ring grows by 25.',
        apply: (s) => { s.cd *= 0.5; s.pierce = 0.4; s.range += 25; s.volley = 7; } },
      '2b': { name: 'Mine Layer', cost: 115, desc: 'Plants a spike mine on the road every 5s (max 3). Mines blast and slow.',
        apply: (s) => { s.mine = 5; s.mineMax = 3; s.mineDmg = 75; s.range += 45; } },
      '3b': { name: 'Sea Mines', cost: 210, desc: 'Six big mines, every 3s, x2 blast, stuns 0.8s. Bosses barely notice stuns.',
        apply: (s) => { s.mine = 3; s.mineMax = 6; s.mineDmg = 160; s.mineR = 95; s.mineStun = 0.8; } },
    },
  },

  cone: {
    id: 'cone', name: 'Cone Snail', short: 'Cone', cost: 130, color: '#f2b04a', key: '3',
    role: 'Long-range armor piercer',
    blurb: 'A harpoon sniper. Slow, huge hits, mostly ignores armor. Targets the toughest enemy it can see.',
    combos: [['lantern', 'Light lets it snipe Glass Shrimp, and speeds the reload.'], ['jelly', "Man-o'-War strips armor so every harpoon bites deeper."], ['urchin', 'Marks amplify urchin spines and mines: tag first, burn after.']],
    base: { range: 330, cd: 2.0, dmg: 85, pierce: 0.6, ground: true, air: true,
      mark: 0, markDur: 5, line: 0, twin: 0, bane: 0, markSlow: 0, spread: 0 },
    mode: 'strong',
    upgrades: {
      '1':  { name: 'Venom Barb', cost: 100, desc: 'Harpoons MARK the target: it takes +25% damage from every tower for 5s.',
        apply: (s) => { s.mark = 0.25; } },
      '2a': { name: 'Harpoon Line', cost: 185, desc: 'The harpoon pierces everything in a line behind the target.',
        apply: (s) => { s.line = 420; s.dmg *= 1.1; } },
      '3a': { name: 'Twin Harpoons', cost: 320, desc: 'Two harpoons per volley at different targets, 20% faster.',
        apply: (s) => { s.twin = 1; s.cd *= 0.8; } },
      '2b': { name: 'Giant Bane', cost: 185, desc: 'x1.7 damage vs. bosses and armored (4+) enemies; full armor piercing.',
        apply: (s) => { s.bane = 0.7; s.pierce = 1; } },
      '3b': { name: 'Paralytic Toxin', cost: 320, desc: 'Marked enemies are slowed 40% and +40% vulnerable. A marked kill spreads the mark.',
        apply: (s) => { s.mark = 0.4; s.markSlow = 0.4; s.spread = 3; } },
    },
  },

  jelly: {
    id: 'jelly', name: 'Moon Jelly', short: 'Jelly', cost: 95, color: '#8fd3ff', key: '4',
    role: 'Slow & soak',
    blurb: 'Pulses a drifting field that slows everything and leaves it DRENCHED: eels shock drenched foes harder, and invisible enemies glisten visible while slimed.',
    combos: [['eel', 'DRENCHED enemies take +80% from zaps (x2 when stunned): the classic pair.'], ['urchin', 'Whirlpool clumps enemies for rings, mines and chains.'], ['cone', 'Armor strip + slow makes harpoons land every time.']],
    base: { range: 130, cd: 1.2, slow: 0.35, dur: 1.6, wet: 3.2, dps: 0, shred: 0, clump: 0, stunEvery: 0, stunDur: 1.5 },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Gossamer Veil', cost: 80, desc: 'Slow 50%, +25 range. Heavier slime.',
        apply: (s) => { s.slow = 0.5; s.range += 25; } },
      '2a': { name: 'Whirlpool', cost: 150, desc: 'Drags enemies together into a clump (perfect for urchins, eels and snaps).',
        apply: (s) => { s.clump = 70; s.slow = 0.55; } },
      '3a': { name: 'Maelstrom', cost: 265, desc: 'Every 6s a pulse freezes the whole clump for 1.6s. Stronger drag.',
        apply: (s) => { s.stunEvery = 6; s.clump = 130; } },
      '2b': { name: 'Stinging Bell', cost: 150, desc: 'The field now burns: 16 dmg/s, and strips 3 armor from everything inside.',
        apply: (s) => { s.dps = 16; s.shred = 3; } },
      '3b': { name: "Man-o'-War", cost: 265, desc: '42 dmg/s, strips 7 armor, slow 60%. Armor-breaker for the whole defense.',
        apply: (s) => { s.dps = 42; s.shred = 7; s.slow = 0.6; } },
    },
  },

  eel: {
    id: 'eel', name: 'Electric Eel', short: 'Eel', cost: 140, color: '#ffe75a', key: '5',
    role: 'Chain lightning',
    blurb: 'Zaps arc between up to five enemies, jumping even to invisible ones. +80% vs. DRENCHED foes.',
    combos: [['jelly', 'Wet targets: +80% damage, and a clump gives the chain more to jump to.'], ['lantern', 'Biowire reveals what it shocks; light also speeds the zap rate.'], ['urchin', 'Urchin venom keeps the crowd packed and weak for the arcs.']],
    base: { range: 215, cd: 1.3, dmg: 30, pierce: 0.6, ground: true, air: true,
      chain: 4, jumpR: 105, decay: 0.8, wetMul: 1.8, reveal: 0, stormEvery: 0, stormN: 8, stormMul: 0.7, stun: 0, stunN: 2, pool: 0 },
    mode: 'strong',
    upgrades: {
      '1':  { name: 'Biowire', cost: 120, desc: '+2 chain jumps, +25 jump reach. Shocked enemies are revealed for 3s.',
        apply: (s) => { s.chain += 2; s.jumpR += 25; s.reveal = 3; } },
      '2a': { name: 'Storm Surge', cost: 225, desc: 'Every 4th zap calls a lightning storm: 8 strikes on random enemies in range.',
        apply: (s) => { s.stormEvery = 4; } },
      '3a': { name: 'Leviathan Coil', cost: 390, desc: 'Arcs never weaken, +4 jumps, 20% faster. Everything in a crowd gets the full dose.',
        apply: (s) => { s.decay = 1; s.chain += 4; s.cd *= 0.8; } },
      '2b': { name: 'Stun Current', cost: 225, desc: 'The first two enemies hit are stunned 0.4s. Wet ones take x2 damage while stunned.',
        apply: (s) => { s.stun = 0.4; s.stunN = 2; } },
      '3b': { name: 'Tesla Pool', cost: 390, desc: 'Each zap leaves an electrified pool (3.5s, 24 dmg/s, drenches) on the road.',
        apply: (s) => { s.pool = 3.5; s.dmg *= 1.15; } },
    },
  },

  archer: {
    id: 'archer', name: 'Archerfish', short: 'Archer', cost: 85, color: '#46d7c6', key: '6',
    role: 'Anti-surface',
    blurb: 'Spits jets of water at the SURFACE. Floating plastic falls apart. Cannot hit the seabed (until upgraded).',
    combos: [['lantern', 'Tracer + light makes surface fleets a shooting gallery.'], ['jelly', 'Slowed, clumped bags die to one Flak Burst.'], ['shrimp', 'Shrimp cover the seabed while archers own the surface.']],
    base: { range: 275, cd: 0.7, dmg: 24, pierce: 0, ground: false, air: true,
      knock: 12, groundMul: 0.6, splash: 0, reveal: 0, ramp: 0, rampMax: 3, flak: 0 },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Long Spit', cost: 70, desc: '+40 range, +30% damage; jets shove floaters back 30px.',
        apply: (s) => { s.range += 40; s.dmg *= 1.3; s.knock = 30; } },
      '2a': { name: 'Torrent', cost: 135, desc: 'Learns to hit the SEABED too (60% damage) and hurls enemies back 40px per shot (up to 90px per enemy).',
        apply: (s) => { s.ground = true; s.knock = 40; } },
      '3a': { name: 'Fire Hose', cost: 245, desc: 'Keeps the jet on one target: damage ramps up to x3. 40% faster.',
        apply: (s) => { s.ramp = 0.5; s.cd *= 0.6; } },
      '2b': { name: 'Tracer Spit', cost: 135, desc: 'Shots splash (r50) and reveal invisible enemies for 4s.',
        apply: (s) => { s.splash = 50; s.reveal = 4; } },
      '3b': { name: 'Flak Burst', cost: 245, desc: 'Huge flak bursts (r100), +40% damage: erases whole bag fleets.',
        apply: (s) => { s.splash = 100; s.dmg *= 1.4; s.cd *= 1.2; } },
    },
  },

  lantern: {
    id: 'lantern', name: 'Lanternfish', short: 'Lantern', cost: 110, color: '#fff08a', key: '7',
    role: 'Support light',
    blurb: 'No attack. Its glow speeds up allied towers in range by 20% and REVEALS invisible enemies.',
    combos: [['shrimp', 'Fast attackers gain the most from +fire rate.'], ['eel', 'Place it where 3+ towers overlap: every tower in the glow is buffed.'], ['cone', 'Reveals invisible enemies for snipers; lingers ~2.5s after they leave the light.']],
    base: { range: 165, rate: 0.2, dmgB: 0, rangeB: 0, dazzle: 0, dazzleSlow: 0, flashEvery: 0, flashStun: 1 },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Bright Bulb', cost: 90, desc: '+30 range, allies +30% fire rate.',
        apply: (s) => { s.range += 30; s.rate = 0.3; } },
      '2a': { name: 'Deep Glow', cost: 150, desc: 'Allies also gain +15% damage and +10% range. +40% fire rate.',
        apply: (s) => { s.rate = 0.4; s.dmgB = 0.15; s.rangeB = 0.1; } },
      '3a': { name: 'Choir of Light', cost: 285, desc: 'Allies +65% fire rate, +30% damage, +20% range.',
        apply: (s) => { s.rate = 0.65; s.dmgB = 0.3; s.rangeB = 0.2; } },
      '2b': { name: 'Lure Glow', cost: 150, desc: 'Enemies in the light are DAZZLED: +15% damage taken, 15% slower.',
        apply: (s) => { s.dazzle = 0.15; s.dazzleSlow = 0.15; } },
      '3b': { name: 'Blinding Flash', cost: 285, desc: 'Every 8s a flash stuns everything in range 1s. Dazzle +25%.',
        apply: (s) => { s.dazzle = 0.25; s.dazzleSlow = 0.2; s.flashEvery = 8; } },
    },
  },

  clam: {
    id: 'clam', name: 'Giant Clam', short: 'Clam', cost: 100, color: '#f6d6e8', key: '8',
    role: 'Economy',
    blurb: 'Grows pearls: pays gold at the start of every wave. An investment that takes a while to pay off.',
    combos: [['lantern', 'Titan Clam snaps faster in the glow.'], ['jelly', 'Slowed enemies stay in snap range.'], ['urchin', 'Early clams pay for themselves in ~5 waves: build them before the walls arrive.']],
    base: { range: 110, income: 20, interest: 0, interestCap: 0, snapCd: 0, snapDmg: 0, snapR: 100, snapStun: 0, ground: true, air: true },
    mode: 'first',
    upgrades: {
      '1':  { name: 'Nacre Layers', cost: 85, desc: 'Pearl income 36 per wave.',
        apply: (s) => { s.income = 36; } },
      '2a': { name: 'Pearl Farm', cost: 155, desc: 'Income 64 per wave. A pure bank.',
        apply: (s) => { s.income = 64; } },
      '3a': { name: 'Oyster Bank', cost: 290, desc: 'Income 90, plus 3% interest on banked gold (up to +70).',
        apply: (s) => { s.income = 90; s.interest = 0.03; s.interestCap = 70; } },
      '2b': { name: 'Open Maw', cost: 155, desc: 'Snaps shut every 4s on nearby enemies (60 splash). Income 40.',
        apply: (s) => { s.income = 40; s.snapCd = 4; s.snapDmg = 60; } },
      '3b': { name: 'Titan Clam', cost: 290, desc: 'Snaps every 3.5s: 190 splash, r130, stuns 1s. Income 55.',
        apply: (s) => { s.income = 55; s.snapCd = 3.5; s.snapDmg = 190; s.snapR = 130; s.snapStun = 1; s.range = 130; } },
    },
  },
};

export const TOWER_ORDER = ['shrimp', 'urchin', 'cone', 'jelly', 'eel', 'archer', 'lantern', 'clam'];

// ---------------------------------------------------------------- ENEMIES
// route: 'ground' | 'air'. tags are shown to the player.
export const ENEMIES = {
  slick:   { id: 'slick', name: 'Oil Slick', hp: 55, speed: 62, armor: 0, bounty: 4, leak: 1, route: 'ground', r: 15, color: '#3a3552',
    blurb: 'A crawling blob of crude. Slow, soft, everywhere.' },
  bead:    { id: 'bead', name: 'Microbead Swarm', hp: 12, speed: 100, armor: 0, bounty: 1, leak: 1, route: 'ground', r: 7, color: '#f4a6c8',
    blurb: 'Tiny and fast and countless. Single-target towers drown in them.' },
  bag:     { id: 'bag', name: 'Drift Bag', hp: 45, speed: 72, armor: 0, bounty: 4, leak: 1, route: 'air', r: 15, color: '#d9f0ff',
    blurb: 'Plastic bags riding the SURFACE. Urchins and mines cannot touch them.' },
  lion:    { id: 'lion', name: 'Lionfish', hp: 70, speed: 118, armor: 1, bounty: 7, leak: 2, route: 'ground', r: 13, color: '#e8553a', slowResist: 0.6,
    blurb: 'Invasive and fast. Shrugs off 60% of every slow.' },
  star:    { id: 'star', name: 'Thorn Starfish', hp: 380, speed: 40, armor: 7, bounty: 18, leak: 3, route: 'ground', r: 20, color: '#ff8c3a', regen: 0.015,
    blurb: 'Armor 7: weak hits do almost nothing. Regrows when left alone.' },
  tide:    { id: 'tide', name: 'Red Tide', hp: 150, speed: 50, armor: 0, bounty: 14, leak: 2, route: 'ground', r: 17, color: '#d22b4a', heal: 0.045,
    blurb: 'A toxic bloom that heals everything around it 4.5% per second. Kill it first.' },
  net:     { id: 'net', name: 'Ghost Net', hp: 280, speed: 46, armor: 3, bounty: 16, leak: 3, route: 'ground', r: 19, color: '#8aa0a8',
    blurb: 'Drifting net that ENTANGLES the nearest tower for 4.5s until it is cut free.' },
  ghost:   { id: 'ghost', name: 'Glass Shrimp', hp: 30, speed: 85, armor: 0, bounty: 8, leak: 3, route: 'ground', r: 11, color: '#bfeaf2', camo: true,
    blurb: 'Transparent. Only targetable while lit by a Lanternfish, slimed by a Jelly, or shocked/tagged (stays exposed ~2.5s). Urchin spines and mines still hit it.' },
  split:   { id: 'split', name: 'Sludge Mother', hp: 260, speed: 44, armor: 0, bounty: 14, leak: 3, route: 'ground', r: 21, color: '#5b4a2a', splits: 3,
    blurb: 'Bursts into three Oil Slicks when it dies. Kill it early.' },
  trawler: { id: 'trawler', name: 'Rogue Trawler', hp: 900, speed: 30, armor: 8, bounty: 120, leak: 7, route: 'ground', r: 34, color: '#7a8590', boss: true, stunResist: 0.75, slowResist: 0.4,
    blurb: 'BOSS. Armor 8, tows nets that entangle towers, releases bycatch swarms.' },
  leviathan: { id: 'leviathan', name: 'Leviathan Dredger', hp: 1800, speed: 26, armor: 11, bounty: 400, leak: 25, route: 'ground', r: 46, color: '#4a3a4e', boss: true, stunResist: 0.85, slowResist: 0.5,
    blurb: 'FINAL BOSS. Armor 11, tows nets, spawns swarms. Do not let it reach the Heart.' },
};

// Tags shown on the wave preview.
export function enemyTags(e) {
  const t = [];
  if (e.route === 'air') t.push('surface');
  if (e.camo) t.push('invisible');
  if (e.armor >= 3) t.push('armor ' + e.armor);
  if (e.speed >= 100) t.push('fast');
  if (e.heal) t.push('healer');
  if (e.splits) t.push('splits');
  if (e.regen) t.push('regrows');
  if (e.id === 'net' || e.boss) t.push('entangles');
  if (e.boss) t.push('boss');
  if (e.id === 'bead') t.push('swarm');
  return t;
}

// ---------------------------------------------------------------- WAVES
// group: [type, count, gap(sec), delay(sec), hpMul]
const G = (type, count, gap, delay = 0, hpMul = 1) => ({ type, count, gap, delay, hpMul });

export const WAVES = [
  null,
  /* 1 */ [G('slick', 8, 1.8)],
  /* 2 */ [G('slick', 12, 1.4)],
  /* 3 */ [G('bead', 16, 0.45), G('slick', 6, 1.5, 9)],
  /* 4 */ [G('slick', 10, 1.2), G('lion', 3, 1.5, 6)],
  /* 5 */ [G('bag', 8, 1.3), G('slick', 8, 1.2, 6)],
  /* 6 */ [G('bead', 26, 0.35), G('lion', 4, 1.2, 8)],
  /* 7 */ [G('star', 2, 3), G('slick', 12, 1.0, 4)],
  /* 8 */ [G('bag', 14, 0.9), G('bead', 20, 0.4, 6)],
  /* 9 */ [G('ghost', 8, 1.1), G('slick', 10, 1.0, 5)],
  /* 10 */ [G('trawler', 1, 1, 0, 1.0), G('bead', 14, 0.5, 10)],
  /* 11 */ [G('tide', 2, 4), G('lion', 6, 0.8, 3), G('bag', 8, 1.0, 8)],
  /* 12 */ [G('ghost', 10, 1.0), G('split', 3, 3, 4)],
  /* 13 */ [G('bag', 14, 0.8), G('star', 3, 2.5, 3), G('bead', 16, 0.35, 8)],
  /* 14 */ [G('star', 4, 2.5), G('tide', 2, 3, 5), G('lion', 5, 0.9, 8)],
  /* 15 */ [G('net', 2, 4), G('bag', 16, 0.9, 2), G('slick', 10, 1.0, 6)],
  /* 16 */ [G('ghost', 12, 0.9), G('lion', 6, 0.7, 6)],
  /* 17 */ [G('split', 5, 2.5), G('tide', 3, 3, 6), G('bead', 30, 0.3, 4)],
  /* 18 */ [G('star', 7, 2.0), G('net', 3, 3.5, 6)],
  /* 19 */ [G('bag', 30, 0.55), G('ghost', 8, 1.0, 6), G('tide', 3, 3, 8)],
  /* 20 */ [G('trawler', 1, 1, 0, 2.1), G('star', 6, 2.5, 8), G('tide', 3, 3, 12)],
  /* 21 */ [G('lion', 14, 0.5), G('bead', 40, 0.25, 6)],
  /* 22 */ [G('split', 6, 2.2), G('net', 3, 3), G('ghost', 10, 0.9, 8)],
  /* 23 */ [G('star', 10, 1.6), G('tide', 4, 2.5, 6)],
  /* 24 */ [G('bag', 32, 0.5), G('lion', 8, 0.6, 5), G('ghost', 10, 0.8, 9)],
  /* 25 */ [G('trawler', 2, 8, 0, 1.5), G('bead', 30, 0.3, 4)],
  /* 26 */ [G('split', 8, 1.8), G('star', 8, 2.0, 4), G('tide', 4, 2.5, 8)],
  /* 27 */ [G('ghost', 18, 0.6), G('lion', 12, 0.5, 4), G('net', 4, 3, 6)],
  /* 28 */ [G('bag', 34, 0.45), G('star', 8, 1.6, 4), G('tide', 4, 2.5, 8)],
  /* 29 */ [G('split', 8, 1.6), G('lion', 12, 0.45, 3), G('bead', 44, 0.2, 6), G('net', 3, 3, 8)],
  /* 30 */ [G('leviathan', 1, 1, 0, 1.1), G('trawler', 2, 6, 6, 1.0), G('star', 5, 2, 8), G('ghost', 12, 0.7, 10), G('tide', 4, 2.5, 14)],
];

// A human-readable summary of what wave n contains (for the preview panel).
export function waveSummary(n) {
  const w = WAVES[n];
  if (!w) return [];
  const out = [];
  for (const g of w) out.push({ type: g.type, count: g.count });
  return out;
}
