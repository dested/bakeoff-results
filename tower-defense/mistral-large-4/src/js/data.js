/* REEFKEEP — game data: map, towers, enemies, waves. UMD so Node harness can require it. */
(function (root, factory) {
  const D = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.TD_DATA = D;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TILE = 80;
  const COLS = 18, ROWS = 13;
  const BOARD_W = COLS * TILE, BOARD_H = ROWS * TILE; // 1440 x 1040

  // Path waypoints in tile coords (col,row). Enemies swim this polyline left to right.
  const PATH_TILES = [
    [-1, 2], [3, 2], [3, 8], [6, 8], [6, 4], [9, 4],
    [9, 11], [13, 11], [13, 6], [16, 6], [17, 6]
  ];

  function tileCenter(c, r) { return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 }; }

  // Path cells (cells the polyline passes through; axis-aligned segments).
  function computePathCells() {
    const cells = new Set();
    for (let i = 0; i < PATH_TILES.length - 1; i++) {
      let [c1, r1] = PATH_TILES[i], [c2, r2] = PATH_TILES[i + 1];
      const dc = Math.sign(c2 - c1), dr = Math.sign(r2 - r1);
      let c = c1, r = r1;
      while (c !== c2 || r !== r2) {
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS) cells.add(c + ',' + r);
        c += dc; r += dr;
      }
      if (c2 >= 0 && c2 < COLS && r2 >= 0 && r2 < ROWS) cells.add(c2 + ',' + r2);
    }
    return cells;
  }
  const PATH_CELLS = computePathCells();

  // Build spots: a curated set of cells adjacent to the path (inner corners + key flanks).
  const SPOT_LIST = [
    [1, 1], [2, 1], [2, 3],
    [4, 3], [4, 5], [2, 5], [4, 7], [2, 7],
    [5, 7], [5, 9], [4, 9],
    [5, 5], [7, 5], [7, 3], [8, 3],
    [8, 5], [10, 5], [10, 7], [8, 7], [8, 9], [10, 9],
    [11, 10], [12, 10], [10, 12], [12, 12],
    [12, 7], [14, 7], [14, 9],
    [14, 5], [16, 5], [15, 7], [17, 5], [17, 7],
  ];
  const SPOTS = SPOT_LIST.map(([x, y]) => ({ x, y }));

  // Path polyline in pixels with cumulative length.
  const PATH_PTS = PATH_TILES.map(([c, r]) => tileCenter(c, r));
  const PATH_CUM = [0];
  for (let i = 1; i < PATH_PTS.length; i++) {
    const dx = PATH_PTS[i].x - PATH_PTS[i - 1].x, dy = PATH_PTS[i].y - PATH_PTS[i - 1].y;
    PATH_CUM.push(PATH_CUM[i - 1] + Math.hypot(dx, dy));
  }
  const PATH_LEN = PATH_CUM[PATH_CUM.length - 1];
  function posAt(dist) {
    dist = Math.max(0, Math.min(PATH_LEN, dist));
    let i = 1;
    while (i < PATH_CUM.length - 1 && PATH_CUM[i] < dist) i++;
    const l0 = PATH_CUM[i - 1], l1 = PATH_CUM[i];
    const t = l1 > l0 ? (dist - l0) / (l1 - l0) : 0;
    const a = PATH_PTS[i - 1], b = PATH_PTS[i];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  // ---------------- Towers ----------------
  // tiers[0] is the base build; tiers[1], tiers[2] are upgrades. tier3 changes behavior.
  const TOWERS = {
    bubbler: {
      name: 'Bubble Spitter', hotkey: '1', cost: 50, color: '#6fd3ff',
      desc: 'Cheap rapid bubbles. Weak alone, scales with friends.',
      tiers: [
        { cost: 50, range: 115, rate: 2.4, dmg: 7, projSpeed: 420 },
        { cost: 60, range: 125, rate: 3.2, dmg: 9, projSpeed: 460 },
        { cost: 115, range: 135, rate: 2.6, dmg: 8, projSpeed: 480, triple: true, note: 'Fires 3 bubbles at up to 3 targets.' },
      ]
    },
    anemone: {
      name: 'Anemone', hotkey: '2', cost: 70, color: '#ff8ad8',
      desc: 'Slows invaders in its aura. Jellyfish drift through it.',
      tiers: [
        { cost: 70, range: 105, slow: 0.38 },
        { cost: 85, range: 125, slow: 0.50, dot: 3, note: 'Aura also burns 3 dps.' },
        { cost: 160, range: 140, slow: 0.62, dot: 8, note: 'Venom bloom: much stronger slow + burn.' },
      ]
    },
    clam: {
      name: 'Clam Mortar', hotkey: '3', cost: 120, color: '#e8e3d0',
      desc: 'Lobs shells that burst on impact. Great vs rooted or slowed packs.',
      tiers: [
        { cost: 120, range: 135, rate: 0.85, dmg: 24, splash: 55, projSpeed: 300 },
        { cost: 145, range: 150, rate: 0.95, dmg: 38, splash: 70, projSpeed: 320 },
        { cost: 270, range: 165, rate: 1.0, dmg: 60, splash: 95, projSpeed: 340, stun: 0.7, note: 'Tidal Slam: burst also stuns 0.7s.' },
      ]
    },
    kelp: {
      name: 'Kelp Snare', hotkey: '4', cost: 100, color: '#7fe07f',
      desc: 'Periodically roots invaders in range. Bosses resist most of it.',
      tiers: [
        { cost: 100, range: 110, every: 4.0, root: 1.2, targets: 2, projSpeed: 0 },
        { cost: 125, range: 125, every: 3.4, root: 1.8, targets: 3, note: 'Longer roots, more targets.' },
        { cost: 245, range: 135, every: 3.0, root: 2.2, targets: 5, pull: 70, note: 'Abyssal Grasp: roots a crowd and drags them 70px back.' },
      ]
    },
    eel: {
      name: 'Electric Eel', hotkey: '5', cost: 150, color: '#ffe14d',
      desc: 'Lightning arcs between nearby invaders. Loves crowded, rooted packs.',
      tiers: [
        { cost: 150, range: 125, rate: 1.1, dmg: 20, chains: 3, chainRange: 95 },
        { cost: 175, range: 135, rate: 1.2, dmg: 28, chains: 4, chainRange: 105 },
        { cost: 330, range: 150, rate: 1.3, dmg: 36, chains: 6, chainRange: 120, note: 'Storm Eel: arcs through 6 invaders.' },
      ]
    },
    spire: {
      name: 'Coral Spire', hotkey: '6', cost: 180, color: '#ff9d6b',
      desc: 'Huge range, huge single shot, very slow. The sniper of the reef.',
      tiers: [
        { cost: 180, range: 420, rate: 0.38, dmg: 130, projSpeed: 700 },
        { cost: 210, range: 470, rate: 0.44, dmg: 210, projSpeed: 760 },
        { cost: 400, range: 520, rate: 0.5, dmg: 330, projSpeed: 0, beam: true, pierce: 6, crit: 0.25, note: 'Lance of Light: piercing beam, 25% crit x3.' },
      ]
    },
    puffer: {
      name: 'Puffer Battery', hotkey: '7', cost: 200, color: '#c9f24d',
      desc: 'Slow heavy shots. Counters armor with raw damage.',
      tiers: [
        { cost: 200, range: 145, rate: 0.65, dmg: 48, projSpeed: 380 },
        { cost: 235, range: 155, rate: 0.75, dmg: 75, projSpeed: 400, splash: 45 },
        { cost: 440, range: 165, rate: 0.85, dmg: 34, projSpeed: 520, volley: 5, spread: 0.5, pierce: 3, note: 'Spike Volley: 5 piercing spikes in a cone.' },
      ]
    },
  };
  const TOWER_ORDER = ['bubbler', 'anemone', 'clam', 'kelp', 'eel', 'spire', 'puffer'];

  // ---------------- Enemies ----------------
  const ENEMIES = {
    minnow:  { name: 'Minnow',    hp: 16,  speed: 95,  bounty: 4,   leak: 1, r: 9,  color: '#8fd8ff' },
    sardine: { name: 'Sardine',   hp: 8,   speed: 122, bounty: 2,   leak: 1, r: 6,  color: '#bfe9ff' },
    crab:    { name: 'Crab',      hp: 52,  speed: 56,  bounty: 8,   leak: 1, r: 12, color: '#ff7b5c', enrage: 2.3, enrageAt: 0.3 },
    turtle:  { name: 'Turtle',    hp: 210, speed: 32,  bounty: 18,  leak: 2, r: 16, color: '#9fd08a', armor: 4 },
    jelly:   { name: 'Jellyfish', hp: 85,  speed: 48,  bounty: 10,  leak: 1, r: 14, color: '#e0aaff', slowImmune: true },
    ray:     { name: 'Stingray',  hp: 115, speed: 52,  bounty: 14,  leak: 2, r: 13, color: '#7fb8d8', regen: 7 },
    octopus: { name: 'Octopus',   hp: 155, speed: 42,  bounty: 16,  leak: 2, r: 15, color: '#c98aff', splits: 'minnow', splitCount: 4 },
    puffer:  { name: 'Invader Puffer', hp: 75, speed: 50, bounty: 10, leak: 1, r: 13, color: '#e8d44d', deathStun: { r: 105, t: 1.6 } },
    star:    { name: 'Starfish',  hp: 95,  speed: 38,  bounty: 14,  leak: 2, r: 12, color: '#ff9df0', heal: { r: 135, amt: 10 } },
    shark:   { name: 'Shark',     hp: 980, speed: 27,  bounty: 140, leak: 5, r: 22, color: '#8899aa', armor: 8, boss: true },
  };

  // ---------------- Waves ----------------
  // group: [enemyId, count, intervalSec, delaySec, hpMul]
  function G(id, n, iv, delay, mul) { return { id, n, iv, delay: delay || 0, mul: mul || 1 }; }
  const BAL = (typeof globalThis !== 'undefined' && globalThis.TD_BAL) || {};
  function waveScale(w) {
    const lin = BAL.hpLin ?? 0.132, quad = BAL.hpQuad ?? 0.0078;
    return 1 + lin * (w - 1) + quad * (w - 1) * (w - 1);
  }
  const WAVES = [];
  for (let w = 1; w <= 30; w++) {
    const s = waveScale(w);
    let groups = [];
    switch (w) {
      case 1: groups = [G('minnow', 8, 1.1)]; break;
      case 2: groups = [G('minnow', 10, 0.9), G('sardine', 8, 0.7, 5)]; break;
      case 3: groups = [G('sardine', 18, 0.55), G('minnow', 8, 1.0, 6)]; break;
      case 4: groups = [G('crab', 6, 1.9)]; break;
      case 5: groups = [G('minnow', 10, 0.8), G('shark', 1, 0, 8, 0.2)]; break;
      case 6: groups = [G('jelly', 8, 1.5)]; break;
      case 7: groups = [G('crab', 8, 1.4), G('sardine', 12, 0.5, 7)]; break;
      case 8: groups = [G('turtle', 4, 2.8)]; break;
      case 9: groups = [G('ray', 6, 2.0)]; break;
      case 10: groups = [G('shark', 1, 0, 4, 0.75), G('crab', 6, 1.4, 2), G('minnow', 14, 0.6, 10)]; break;
      case 11: groups = [G('octopus', 5, 2.4)]; break;
      case 12: groups = [G('jelly', 10, 1.2), G('crab', 6, 1.3, 8)]; break;
      case 13: groups = [G('puffer', 8, 1.6)]; break;
      case 14: groups = [G('turtle', 5, 2.4), G('ray', 4, 2.0, 6)]; break;
      case 15: groups = [G('star', 4, 3.0), G('sardine', 22, 0.45, 4), G('minnow', 12, 0.8, 10)]; break;
      case 16: groups = [G('octopus', 6, 2.2), G('jelly', 6, 1.4, 6)]; break;
      case 17: groups = [G('turtle', 7, 2.0), G('crab', 8, 1.2, 8)]; break;
      case 18: groups = [G('shark', 1, 0, 6, 1.0), G('star', 3, 3.5, 0), G('crab', 8, 1.2, 12)]; break;
      case 19: groups = [G('puffer', 10, 1.3), G('ray', 6, 1.8, 5)]; break;
      case 20: groups = [G('shark', 1, 0, 5, 1.15), G('turtle', 4, 2.2, 0), G('minnow', 18, 0.55, 12)]; break;
      case 21: groups = [G('octopus', 7, 1.9), G('star', 4, 3.0, 3), G('sardine', 20, 0.45, 8)]; break;
      case 22: groups = [G('turtle', 8, 1.8), G('jelly', 8, 1.2, 7)]; break;
      case 23: groups = [G('ray', 8, 1.6), G('puffer', 8, 1.3, 4)]; break;
      case 24: groups = [G('crab', 12, 1.0), G('star', 4, 2.8, 2), G('minnow', 16, 0.5, 9)]; break;
      case 25: groups = [G('shark', 2, 8, 3, 1.25), G('octopus', 6, 2.0, 0), G('turtle', 5, 2.0, 10)]; break;
      case 26: groups = [G('star', 6, 2.4), G('sardine', 30, 0.4, 0), G('puffer', 10, 1.2, 6)]; break;
      case 27: groups = [G('turtle', 10, 1.5), G('ray', 8, 1.5, 6), G('jelly', 8, 1.1, 12)]; break;
      case 28: groups = [G('octopus', 9, 1.6), G('shark', 1, 0, 8, 1.45), G('crab', 12, 0.9, 4)]; break;
      case 29: groups = [G('star', 6, 2.2), G('turtle', 8, 1.6, 0), G('puffer', 12, 1.1, 5), G('sardine', 26, 0.4, 10)]; break;
      case 30: groups = [G('shark', 1, 0, 6, 2.3), G('shark', 1, 0, 22, 1.6), G('star', 6, 2.6, 0), G('octopus', 8, 1.8, 10), G('turtle', 6, 2.0, 14), G('minnow', 24, 0.5, 18)]; break;
    }
    // apply global wave scaling on top of per-group mul
    for (const g of groups) g.mul = g.mul * s;
    WAVES.push({ wave: w, groups });
  }

  const CONFIG = {
    startGold: (typeof globalThis !== 'undefined' && globalThis.TD_BAL && globalThis.TD_BAL.startGold) || 247,
    startLives: 20,
    waveBonus: (w) => ((typeof globalThis !== 'undefined' && globalThis.TD_BAL && globalThis.TD_BAL.bonusA) || 19.5) + ((typeof globalThis !== 'undefined' && globalThis.TD_BAL && globalThis.TD_BAL.bonusB) || 2.3) * w,
    sellRate: 0.7,
    dt: 1 / 60,
    maxWaves: 30,
    intermission: 0, // in scripted play; UI uses its own build phase
    slowCap: 0.35, // enemies can't be slowed below 35% speed
    rootBossFactor: 0.3,
  };

  return {
    TILE, COLS, ROWS, BOARD_W, BOARD_H,
    PATH_TILES, PATH_CELLS, SPOTS, PATH_PTS, PATH_CUM, PATH_LEN, posAt, tileCenter,
    TOWERS, TOWER_ORDER, ENEMIES, WAVES, CONFIG,
  };
});
