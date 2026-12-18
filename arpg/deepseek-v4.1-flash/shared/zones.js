export const AX = 0.84;
export const AY = 0.48;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return dist(px, py, ax, ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return dist(px, py, ax + dx * t, ay + dy * t);
}

function distToPaths(x, y, paths) {
  let best = 1e9;
  for (const p of paths || []) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const d = distToSegment(x, y, p.pts[i][0], p.pts[i][1], p.pts[i + 1][0], p.pts[i + 1][1]) - (p.width || 60) / 2;
      if (d < best) best = d;
    }
  }
  return best;
}

const TOWN_TREES = [
  [150, 540, 24], [585, 200, 22], [760, 845, 24], [1270, 690, 25], [1005, 890, 22],
  [1280, 770, 22], [125, 885, 24], [640, 895, 20], [520, 345, 19], [1180, 250, 21],
  [205, 300, 22], [1310, 520, 20], [330, 930, 20], [900, 900, 22]
];

function makeTown() {
  const props = [];
  props.push({ ty: 'house', kind: 'tavern', x: 295, y: 235, w: 255, h: 165, seed: 11 });
  props.push({ ty: 'house', kind: 'smithy', x: 835, y: 175, w: 215, h: 145, seed: 22 });
  props.push({ ty: 'house', kind: 'chapel', x: 225, y: 650, w: 225, h: 155, seed: 33 });
  props.push({ ty: 'house', kind: 'cottage', x: 1085, y: 155, w: 180, h: 130, seed: 44 });
  props.push({ ty: 'monument', x: 690, y: 455, r: 46, seed: 5 });
  props.push({ ty: 'stall', x: 950, y: 325, w: 124, h: 76, kind: 'red', seed: 7 });
  props.push({ ty: 'stall', x: 1035, y: 495, w: 116, h: 72, kind: 'teal', seed: 8 });
  for (const [x, y, r] of TOWN_TREES) props.push({ ty: 'tree', x, y, r, seed: (x * 3 + y) % 997 });
  const clutter = [
    ['barrel', 320, 420], ['barrel', 350, 435], ['crate', 880, 345], ['crate', 900, 360],
    ['bench', 600, 560], ['bench', 790, 410], ['bench', 680, 610], ['lantern', 560, 480],
    ['lantern', 840, 640], ['lantern', 760, 360], ['lantern', 1080, 610], ['lantern', 550, 810],
    ['lantern', 1010, 790], ['lantern', 390, 525], ['banner', 1000, 290], ['banner', 560, 585],
    ['flowers', 520, 500], ['flowers', 880, 500], ['flowers', 640, 640], ['flowers', 780, 300],
    ['cart', 1130, 620], ['wheelbarrow', 420, 840], ['crate', 1120, 280], ['barrel', 1170, 360],
    ['signpost', 1080, 740], ['anvil', 895, 300], ['crate', 860, 380]
  ];
  for (const [ty, x, y] of clutter) props.push({ ty, x, y, seed: Math.floor(x * 7 + y * 3) % 997 });
  props.push({ ty: 'gate', x: 1185, y: 850, to: 'mirefen', dir: 0.45, seed: 3 });
  const obstacles = [];
  for (const p of props) {
    if (p.ty === 'house') obstacles.push({ k: 'r', x: p.x, y: p.y, w: p.w, h: p.h });
    else if (p.ty === 'monument') obstacles.push({ k: 'c', x: p.x, y: p.y, r: p.r });
    else if (p.ty === 'stall') obstacles.push({ k: 'r', x: p.x, y: p.y, w: p.w, h: p.h });
    else if (p.ty === 'tree') obstacles.push({ k: 'c', x: p.x, y: p.y, r: 14 });
  }
  return {
    id: 'town', name: 'Lanternrest', subtitle: 'The Last Hearth', safe: true, tier: 'Haven', seed: 1337,
    ambient: 'town', size: [1400, 1000], bounds: { x0: 55, y0: 80, x1: 1345, y1: 935 }, spawn: [700, 575],
    obstacles, props,
    gates: [{ x: 1185, y: 850, r: 62, to: 'mirefen', label: 'Mirefen Gate', dir: 0.55 }],
    npcs: [
      { id: 'brann', name: 'Brann', title: 'Quartermaster', x: 855, y: 560, role: 'vendor' },
      { id: 'elowen', name: 'Sister Elowen', title: 'Hearthkeeper', x: 505, y: 690, role: 'healer' },
      { id: 'mira', name: 'Keeper Mira', title: 'Lantern Keeper', x: 770, y: 400, role: 'lore' }
    ],
    paths: [
      { pts: [[690, 520], [700, 575], [860, 640], [1000, 725], [1120, 805], [1185, 850]], width: 118 },
      { pts: [[690, 500], [680, 380], [640, 300], [520, 320]], width: 78 },
      { pts: [[660, 540], [580, 610], [565, 650], [505, 690]], width: 76 },
      { pts: [[760, 500], [840, 520], [855, 560]], width: 70 },
      { pts: [[700, 500], [700, 850]], width: 76 },
      { pts: [[700, 500], [1000, 430], [1060, 450], [1120, 520]], width: 66 }
    ],
    plaza: { x: 690, y: 505, rx: 305, ry: 205 },
    lights: [
      { x: 690, y: 450, r: 400, col: '#ffbf66', i: 1.0 },
      { x: 560, y: 480, r: 250, col: '#ffb85c', i: 0.85 }, { x: 840, y: 640, r: 250, col: '#ffb85c', i: 0.85 },
      { x: 760, y: 360, r: 250, col: '#ffb85c', i: 0.85 }, { x: 1080, y: 610, r: 250, col: '#ffb85c', i: 0.85 },
      { x: 550, y: 810, r: 250, col: '#ffb85c', i: 0.85 }, { x: 1010, y: 790, r: 250, col: '#ffb85c', i: 0.85 },
      { x: 390, y: 525, r: 250, col: '#ffb85c', i: 0.85 },
      { x: 420, y: 380, r: 310, col: '#ff9d4d', i: 0.8 }, { x: 945, y: 310, r: 300, col: '#ff7b3d', i: 0.85 },
      { x: 335, y: 790, r: 300, col: '#ffe0a0', i: 0.75 }, { x: 1175, y: 280, r: 270, col: '#ffb85c', i: 0.75 },
      { x: 1185, y: 820, r: 330, col: '#7fe0d0', i: 0.9 },
      { x: 855, y: 560, r: 170, col: '#ffbf66', i: 0.6 }, { x: 505, y: 690, r: 170, col: '#ffe6b8', i: 0.6 }
    ],
    camps: [], bossSpawn: null, respawn: 0
  };
}

function scatter(seed, zone, cfg, rng) {
  const props = [];
  const poles = [...zone.gates, ...zone.camps.map(c => ({ x: c.x, y: c.y, r: c.radius + 70 }))];
  const placed = [];
  const pickPoint = (minGap) => {
    for (let tries = 0; tries < 80; tries++) {
      const x = zone.bounds.x0 + 60 + rng() * (zone.bounds.x1 - zone.bounds.x0 - 120);
      const y = zone.bounds.y0 + 60 + rng() * (zone.bounds.y1 - zone.bounds.y0 - 120);
      let ok = true;
      for (const p of poles) { if (dist(x, y, p.x, p.y) < (p.r || 58) + 150) { ok = false; break; } }
      if (!ok) continue;
      for (const p of placed) { if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; } }
      if (!ok) continue;
      if (distToPaths(x, y, zone.paths) < 46) continue;
      return [x, y];
    }
    return null;
  };
  for (let i = 0; i < cfg.solid.length; i++) {
    const spec = cfg.solid[i];
    const pt = pickPoint(92);
    if (!pt) continue;
    const [x, y] = pt;
    placed.push({ x, y });
    const r = spec.rMin + rng() * (spec.rMax - spec.rMin);
    props.push({ ty: spec.ty, x, y, r, variant: Math.floor(rng() * 3), seed: Math.floor(rng() * 100000), solid: true });
  }
  for (let i = 0; i < cfg.soft.length; i++) {
    const spec = cfg.soft[i];
    for (let n = 0; n < spec.count; n++) {
      const pt = pickPoint(spec.gap || 60);
      if (!pt) continue;
      const [x, y] = pt;
      placed.push({ x, y });
      props.push({ ty: spec.ty, x, y, r: 0, variant: Math.floor(rng() * 4), seed: Math.floor(rng() * 100000), solid: false });
    }
  }
  return props;
}

function decorateZone(zone, solidSpec, softSpec) {
  const rng = mulberry32(zone.seed);
  const extra = scatter(zone.seed, zone, { solid: solidSpec, soft: softSpec }, rng);
  zone.props = [...zone.props, ...extra];
  for (const p of extra) if (p.solid) zone.obstacles.push({ k: 'c', x: p.x, y: p.y, r: p.r * 0.7 });
  // gate props
  for (const g of zone.gates) zone.props.push({ ty: 'gate', x: g.x, y: g.y, to: g.to, label: g.label, dir: g.dir || 0, seed: 3 });
  // gate lights
  for (const g of zone.gates) zone.lights.push({ x: g.x, y: g.y, r: 310, col: zone.id === 'sanctum' ? '#b78bff' : '#ffbe6a', i: 0.9 });
  return zone;
}

function makeMirefen() {
  const zone = {
    id: 'mirefen', name: 'Mirefen', subtitle: 'Where the Lanterns Sink', safe: false, tier: 'Levels 1–4', seed: 4242,
    ambient: 'mirefen', size: [1600, 1200], bounds: { x0: 60, y0: 80, x1: 1540, y1: 1120 }, spawn: [255, 965],
    obstacles: [], props: [], camps: [], lights: [
      { x: 1000, y: 560, r: 300, col: '#57d8c4', i: 0.5 }, { x: 640, y: 760, r: 280, col: '#66e0a8', i: 0.4 },
      { x: 1180, y: 300, r: 280, col: '#7ad8b8', i: 0.45 }
    ],
    paths: [{ pts: [[230, 985], [480, 890], [720, 900], [960, 830], [1150, 700], [1280, 520], [1400, 360], [1445, 325]], width: 68 }],
    gates: [
      { x: 150, y: 1020, r: 58, to: 'town', spawn: [1105, 800], label: 'Lanternrest', dir: -0.4 },
      { x: 1450, y: 320, r: 58, to: 'wolds', spawn: [275, 1055], label: 'Ashen Wolds', dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: 'm1', x: 520, y: 870, radius: 105, members: [['bog_skitter', 4]], leaderChance: 0.65, respawn: 4.5 },
      { id: 'm2', x: 900, y: 660, radius: 115, members: [['mire_thrall', 2], ['sporeling', 2]], leaderChance: 0.6, respawn: 5 },
      { id: 'm3', x: 545, y: 520, radius: 110, members: [['fen_stalker', 3], ['sporeling', 1]], leaderChance: 0.65, respawn: 5 },
      { id: 'm4', x: 1035, y: 430, radius: 115, members: [['bog_skitter', 3], ['fen_stalker', 2]], leaderChance: 0.65, respawn: 5 },
      { id: 'm5', x: 800, y: 290, radius: 105, members: [['mire_thrall', 2], ['bog_skitter', 2]], leaderChance: 0.7, respawn: 5.5 },
      { id: 'm6', x: 1255, y: 640, radius: 110, members: [['sporeling', 2], ['fen_stalker', 2], ['mire_thrall', 1]], leaderChance: 0.65, respawn: 5.5 },
      { id: 'm7', x: 410, y: 270, radius: 100, members: [['bog_skitter', 4]], leaderChance: 0.55, respawn: 4.5 }
    ],
    bossSpawn: null, respawn: 5
  };
  return decorateZone(zone,
    [{ ty: 'mire_tree', rMin: 22, rMax: 30 }, { ty: 'mire_tree', rMin: 20, rMax: 26 }, { ty: 'mire_tree', rMin: 22, rMax: 30 }, { ty: 'mire_tree', rMin: 20, rMax: 28 },
     { ty: 'mire_tree', rMin: 22, rMax: 30 }, { ty: 'mire_tree', rMin: 22, rMax: 28 }, { ty: 'rock', rMin: 16, rMax: 24 }, { ty: 'rock', rMin: 16, rMax: 22 },
     { ty: 'ruin', rMin: 26, rMax: 32 }, { ty: 'ruin', rMin: 24, rMax: 30 }, { ty: 'mire_tree', rMin: 22, rMax: 30 }, { ty: 'rock', rMin: 16, rMax: 22 }],
    [{ ty: 'mushrooms', count: 16, gap: 40 }, { ty: 'reeds', count: 14, gap: 36 }, { ty: 'lilypad', count: 8, gap: 36 }, { ty: 'bones', count: 6, gap: 50 }, { ty: 'mire_flower', count: 10, gap: 30 }]
  );
}

function makeWolds() {
  const zone = {
    id: 'wolds', name: 'Ashen Wolds', subtitle: 'Fields of the Burned Harvest', safe: false, tier: 'Levels 4–7', seed: 7771,
    ambient: 'wolds', size: [1700, 1300], bounds: { x0: 60, y0: 80, x1: 1640, y1: 1220 }, spawn: [275, 1055],
    obstacles: [], props: [], camps: [], lights: [
      { x: 780, y: 700, r: 360, col: '#ffb066', i: 0.45 }, { x: 1250, y: 620, r: 330, col: '#ff9452', i: 0.4 },
      { x: 480, y: 380, r: 330, col: '#ffc27a', i: 0.35 }
    ],
    paths: [{ pts: [[245, 1080], [480, 985], [720, 900], [960, 860], [1090, 660], [1260, 530], [1420, 425], [1545, 360]], width: 72 }],
    gates: [
      { x: 165, y: 1090, r: 58, to: 'mirefen', spawn: [1380, 360], label: 'Mirefen', dir: -0.4 },
      { x: 1550, y: 350, r: 58, to: 'reach', spawn: [300, 1120], label: 'Cinder Reach', dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: 'w1', x: 520, y: 980, radius: 110, members: [['ashen_hound', 4]], leaderChance: 0.65, respawn: 6.5 },
      { id: 'w2', x: 900, y: 880, radius: 115, members: [['carrion_rook', 3], ['wickerman', 1]], leaderChance: 0.6, respawn: 6.5 },
      { id: 'w3', x: 560, y: 640, radius: 115, members: [['wickerman', 2], ['ashen_hound', 2]], leaderChance: 0.65, respawn: 7 },
      { id: 'w4', x: 1030, y: 560, radius: 120, members: [['hollow_reaver', 1], ['carrion_rook', 2], ['ashen_hound', 1]], leaderChance: 0.8, respawn: 7 },
      { id: 'w5', x: 800, y: 370, radius: 115, members: [['hollow_reaver', 2], ['ashen_hound', 2]], leaderChance: 0.7, respawn: 7 },
      { id: 'w6', x: 1290, y: 700, radius: 115, members: [['carrion_rook', 2], ['wickerman', 2]], leaderChance: 0.65, respawn: 7 },
      { id: 'w7', x: 1360, y: 490, radius: 110, members: [['ashen_hound', 3], ['hollow_reaver', 1]], leaderChance: 0.7, respawn: 7 }
    ],
    bossSpawn: null, respawn: 7
  };
  return decorateZone(zone,
    [{ ty: 'dead_tree', rMin: 20, rMax: 28 }, { ty: 'dead_tree', rMin: 20, rMax: 28 }, { ty: 'dead_tree', rMin: 20, rMax: 28 }, { ty: 'dead_tree', rMin: 22, rMax: 28 },
     { ty: 'dead_tree', rMin: 20, rMax: 26 }, { ty: 'dead_tree', rMin: 20, rMax: 28 }, { ty: 'rock', rMin: 16, rMax: 24 }, { ty: 'rock', rMin: 16, rMax: 24 },
     { ty: 'ruin', rMin: 26, rMax: 32 }, { ty: 'ruin', rMin: 24, rMax: 30 }, { ty: 'wheatstack', rMin: 22, rMax: 26 }, { ty: 'scarecrow', rMin: 16, rMax: 20 },
     { ty: 'scarecrow', rMin: 16, rMax: 20 }, { ty: 'rock', rMin: 18, rMax: 24 }],
    [{ ty: 'grass', count: 22, gap: 30 }, { ty: 'bones', count: 8, gap: 44 }, { ty: 'ashpile', count: 12, gap: 36 }, { ty: 'wheat', count: 12, gap: 34 }, { ty: 'ember_bush', count: 9, gap: 40 }]
  );
}

function makeReach() {
  const zone = {
    id: 'reach', name: 'Cinder Reach', subtitle: 'The Sun\'s Open Grave', safe: false, tier: 'Levels 7–10', seed: 9001,
    ambient: 'reach', size: [1800, 1400], bounds: { x0: 60, y0: 80, x1: 1740, y1: 1315 }, spawn: [300, 1120],
    obstacles: [], props: [], camps: [], lights: [
      { x: 1000, y: 760, r: 360, col: '#ff6a35', i: 0.55 }, { x: 620, y: 980, r: 300, col: '#ff8040', i: 0.45 },
      { x: 1360, y: 500, r: 320, col: '#ff5a2e', i: 0.5 }, { x: 820, y: 400, r: 300, col: '#ffb060', i: 0.35 }
    ],
    paths: [{ pts: [[280, 1140], [540, 1070], [780, 1020], [960, 960], [1080, 760], [1140, 640], [1000, 500], [1180, 420], [1400, 350], [1585, 285]], width: 74 }],
    gates: [
      { x: 175, y: 1185, r: 58, to: 'wolds', spawn: [1470, 390], label: 'Ashen Wolds', dir: -0.4 },
      { x: 1600, y: 265, r: 60, to: 'sanctum', spawn: [550, 820], label: 'Gloamroot Sanctum', dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: 'r1', x: 560, y: 1040, radius: 115, members: [['cinder_wraith', 3], ['pyre_acolyte', 1]], leaderChance: 0.6, respawn: 7.5 },
      { id: 'r2', x: 930, y: 980, radius: 120, members: [['magma_golem', 1], ['pyre_acolyte', 2], ['cinder_wraith', 1]], leaderChance: 0.7, respawn: 8 },
      { id: 'r3', x: 620, y: 720, radius: 115, members: [['obsidian_sentinel', 2], ['cinder_wraith', 2]], leaderChance: 0.7, respawn: 8 },
      { id: 'r4', x: 1120, y: 700, radius: 125, members: [['magma_golem', 2], ['pyre_acolyte', 1], ['obsidian_sentinel', 1]], leaderChance: 0.8, respawn: 8.5 },
      { id: 'r5', x: 880, y: 480, radius: 115, members: [['cinder_wraith', 2], ['obsidian_sentinel', 2]], leaderChance: 0.7, respawn: 8 },
      { id: 'r6', x: 1360, y: 560, radius: 120, members: [['pyre_acolyte', 2], ['magma_golem', 1], ['cinder_wraith', 2]], leaderChance: 0.7, respawn: 8.5 },
      { id: 'r7', x: 1280, y: 330, radius: 110, members: [['obsidian_sentinel', 2], ['magma_golem', 1]], leaderChance: 0.75, respawn: 8.5 }
    ],
    bossSpawn: null, respawn: 8
  };
  return decorateZone(zone,
    [{ ty: 'spire', rMin: 22, rMax: 30 }, { ty: 'spire', rMin: 22, rMax: 30 }, { ty: 'spire', rMin: 24, rMax: 32 }, { ty: 'spire', rMin: 22, rMax: 30 },
     { ty: 'spire', rMin: 22, rMax: 30 }, { ty: 'spire', rMin: 24, rMax: 32 }, { ty: 'rock', rMin: 18, rMax: 26 }, { ty: 'rock', rMin: 18, rMax: 26 },
     { ty: 'ruin', rMin: 26, rMax: 32 }, { ty: 'ruin', rMin: 26, rMax: 32 }, { ty: 'crystal', rMin: 18, rMax: 24 }, { ty: 'crystal', rMin: 18, rMax: 24 }],
    [{ ty: 'lava_crack', count: 12, gap: 40 }, { ty: 'bones', count: 8, gap: 44 }, { ty: 'ember_bush', count: 12, gap: 36 }, { ty: 'ashpile', count: 10, gap: 36 }, { ty: 'obsidian_shard', count: 12, gap: 34 }]
  );
}

function makeSanctum() {
  const props = [];
  const pillars = [[240, 300], [860, 300], [210, 640], [890, 640], [390, 190], [710, 190], [180, 840], [920, 840]];
  for (const [x, y] of pillars) props.push({ ty: 'pillar', x, y, r: 30, seed: Math.floor(x + y) });
  const obstacles = pillars.map(([x, y]) => ({ k: 'c', x, y, r: 23 }));
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of props) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const zone = {
    id: 'sanctum', name: 'Gloamroot Sanctum', subtitle: 'The Root Beneath the World', safe: false, tier: 'Boss · Level 10', seed: 6666,
    ambient: 'sanctum', size: [1100, 1000], bounds: { x0: 110, y0: 110, x1: 990, y1: 930 }, spawn: [550, 820],
    obstacles, props, camps: [],
    lights: [
      { x: 550, y: 400, r: 520, col: '#72e0b0', i: 0.75 }, { x: 550, y: 820, r: 300, col: '#b085ff', i: 0.7 },
      { x: 280, y: 470, r: 280, col: '#66e0a8', i: 0.4 }, { x: 820, y: 470, r: 280, col: '#66e0a8', i: 0.4 }
    ],
    paths: [],
    gates: [{ x: 550, y: 895, r: 54, to: 'reach', spawn: [1560, 325], label: 'Cinder Reach', dir: -0.5 }],
    npcs: [], bossSpawn: [550, 395], bossRespawn: 75, respawn: 0
  };
  for (const g of zone.gates) zone.props.push({ ty: 'gate', x: g.x, y: g.y, to: g.to, label: g.label, dir: g.dir, seed: 3 });
  return zone;
}

export const ZONES = {
  town: makeTown(),
  mirefen: makeMirefen(),
  wolds: makeWolds(),
  reach: makeReach(),
  sanctum: makeSanctum()
};

export const ZONE_ORDER = ['town', 'mirefen', 'wolds', 'reach', 'sanctum'];

export function getZone(id) {
  return ZONES[id] || ZONES.town;
}

export function collideCircle(zoneId, x, y, r = 16) {
  const z = getZone(zoneId);
  const b = z.bounds;
  if (!Number.isFinite(x) || !Number.isFinite(y)) { x = z.spawn[0]; y = z.spawn[1]; }
  x = Math.max(b.x0 + r, Math.min(b.x1 - r, x));
  y = Math.max(b.y0 + r, Math.min(b.y1 - r, y));
  for (let iter = 0; iter < 2; iter++) {
    for (const o of z.obstacles) {
      if (o.k === 'c') {
        const dx = x - o.x, dy = y - o.y;
        const rr = o.r + r;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.0001;
          x = o.x + (dx / d) * rr;
          y = o.y + (dy / d) * rr;
        }
      } else {
        const nx = Math.max(o.x, Math.min(o.x + o.w, x));
        const ny = Math.max(o.y, Math.min(o.y + o.h, y));
        let dx = x - nx, dy = y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            x = nx + (dx / d) * r;
            y = ny + (dy / d) * r;
          } else {
            const left = x - o.x, right = o.x + o.w - x, top = y - o.y, bottom = o.y + o.h - y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) x = o.x - r; else if (m === right) x = o.x + o.w + r;
            else if (m === top) y = o.y - r; else y = o.y + o.h + r;
          }
        }
      }
    }
    x = Math.max(b.x0 + r, Math.min(b.x1 - r, x));
    y = Math.max(b.y0 + r, Math.min(b.y1 - r, y));
  }
  return [x, y];
}

export function hitsObstacle(zoneId, x, y, r = 4) {
  const z = getZone(zoneId);
  const b = z.bounds;
  if (x < b.x0 + r || x > b.x1 - r || y < b.y0 + r || y > b.y1 - r) return true;
  for (const o of z.obstacles) {
    if (o.k === 'c') {
      const dx = x - o.x, dy = y - o.y, rr = o.r + r;
      if (dx * dx + dy * dy < rr * rr) return true;
    } else if (x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r) return true;
  }
  return false;
}

export function inGate(zoneId, x, y) {
  for (const g of getZone(zoneId).gates) {
    if (dist(x, y, g.x, g.y) <= g.r) return g;
  }
  return null;
}

export function projectDelta(dx, dy) {
  return [(dx - dy) * AX, (dx + dy) * AY];
}

export function toScreen(x, y, cx, cy, zoom, w, h) {
  return [
    w / 2 + ((x - cx) - (y - cy)) * AX * zoom,
    h * 0.5 + ((x - cx) + (y - cy)) * AY * zoom
  ];
}

export function toWorld(sx, sy, cx, cy, zoom, w, h) {
  const u = (sx - w / 2) / (AX * zoom);
  const v = (sy - h * 0.5) / (AY * zoom);
  return [cx + (u + v) / 2, cy + (v - u) / 2];
}

export function zoneCenter(zoneId) {
  const z = getZone(zoneId);
  return [z.size[0] / 2, z.size[1] / 2];
}

export function dist2(ax, ay, bx, by) { return (ax - bx) * (ax - bx) + (ay - by) * (ay - by); }
