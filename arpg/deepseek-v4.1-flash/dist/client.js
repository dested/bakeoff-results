// shared/zones.js
var AX = 0.84;
var AY = 0.48;
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0)
    return dist(px, py, ax, ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return dist(px, py, ax + dx * t, ay + dy * t);
}
function distToPaths(x, y, paths) {
  let best = 1e9;
  for (const p of paths || []) {
    for (let i = 0;i < p.pts.length - 1; i++) {
      const d = distToSegment(x, y, p.pts[i][0], p.pts[i][1], p.pts[i + 1][0], p.pts[i + 1][1]) - (p.width || 60) / 2;
      if (d < best)
        best = d;
    }
  }
  return best;
}
var TOWN_TREES = [
  [150, 540, 24],
  [585, 200, 22],
  [760, 845, 24],
  [1270, 690, 25],
  [1005, 890, 22],
  [1280, 770, 22],
  [125, 885, 24],
  [640, 895, 20],
  [520, 345, 19],
  [1180, 250, 21],
  [205, 300, 22],
  [1310, 520, 20],
  [330, 930, 20],
  [900, 900, 22]
];
function makeTown() {
  const props = [];
  props.push({ ty: "house", kind: "tavern", x: 295, y: 235, w: 255, h: 165, seed: 11 });
  props.push({ ty: "house", kind: "smithy", x: 835, y: 175, w: 215, h: 145, seed: 22 });
  props.push({ ty: "house", kind: "chapel", x: 225, y: 650, w: 225, h: 155, seed: 33 });
  props.push({ ty: "house", kind: "cottage", x: 1085, y: 155, w: 180, h: 130, seed: 44 });
  props.push({ ty: "monument", x: 690, y: 455, r: 46, seed: 5 });
  props.push({ ty: "stall", x: 950, y: 325, w: 124, h: 76, kind: "red", seed: 7 });
  props.push({ ty: "stall", x: 1035, y: 495, w: 116, h: 72, kind: "teal", seed: 8 });
  for (const [x, y, r] of TOWN_TREES)
    props.push({ ty: "tree", x, y, r, seed: (x * 3 + y) % 997 });
  const clutter = [
    ["barrel", 320, 420],
    ["barrel", 350, 435],
    ["crate", 880, 345],
    ["crate", 900, 360],
    ["bench", 600, 560],
    ["bench", 790, 410],
    ["bench", 680, 610],
    ["lantern", 560, 480],
    ["lantern", 840, 640],
    ["lantern", 760, 360],
    ["lantern", 1080, 610],
    ["lantern", 550, 810],
    ["lantern", 1010, 790],
    ["lantern", 390, 525],
    ["banner", 1000, 290],
    ["banner", 560, 585],
    ["flowers", 520, 500],
    ["flowers", 880, 500],
    ["flowers", 640, 640],
    ["flowers", 780, 300],
    ["cart", 1130, 620],
    ["wheelbarrow", 420, 840],
    ["crate", 1120, 280],
    ["barrel", 1170, 360],
    ["signpost", 1080, 740],
    ["anvil", 895, 300],
    ["crate", 860, 380]
  ];
  for (const [ty, x, y] of clutter)
    props.push({ ty, x, y, seed: Math.floor(x * 7 + y * 3) % 997 });
  props.push({ ty: "gate", x: 1185, y: 850, to: "mirefen", dir: 0.45, seed: 3 });
  const obstacles = [];
  for (const p of props) {
    if (p.ty === "house")
      obstacles.push({ k: "r", x: p.x, y: p.y, w: p.w, h: p.h });
    else if (p.ty === "monument")
      obstacles.push({ k: "c", x: p.x, y: p.y, r: p.r });
    else if (p.ty === "stall")
      obstacles.push({ k: "r", x: p.x, y: p.y, w: p.w, h: p.h });
    else if (p.ty === "tree")
      obstacles.push({ k: "c", x: p.x, y: p.y, r: 14 });
  }
  return {
    id: "town",
    name: "Lanternrest",
    subtitle: "The Last Hearth",
    safe: true,
    tier: "Haven",
    seed: 1337,
    ambient: "town",
    size: [1400, 1000],
    bounds: { x0: 55, y0: 80, x1: 1345, y1: 935 },
    spawn: [700, 575],
    obstacles,
    props,
    gates: [{ x: 1185, y: 850, r: 62, to: "mirefen", label: "Mirefen Gate", dir: 0.55 }],
    npcs: [
      { id: "brann", name: "Brann", title: "Quartermaster", x: 855, y: 560, role: "vendor" },
      { id: "elowen", name: "Sister Elowen", title: "Hearthkeeper", x: 505, y: 690, role: "healer" },
      { id: "mira", name: "Keeper Mira", title: "Lantern Keeper", x: 770, y: 400, role: "lore" }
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
      { x: 690, y: 450, r: 400, col: "#ffbf66", i: 1 },
      { x: 560, y: 480, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 840, y: 640, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 760, y: 360, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 1080, y: 610, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 550, y: 810, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 1010, y: 790, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 390, y: 525, r: 250, col: "#ffb85c", i: 0.85 },
      { x: 420, y: 380, r: 310, col: "#ff9d4d", i: 0.8 },
      { x: 945, y: 310, r: 300, col: "#ff7b3d", i: 0.85 },
      { x: 335, y: 790, r: 300, col: "#ffe0a0", i: 0.75 },
      { x: 1175, y: 280, r: 270, col: "#ffb85c", i: 0.75 },
      { x: 1185, y: 820, r: 330, col: "#7fe0d0", i: 0.9 },
      { x: 855, y: 560, r: 170, col: "#ffbf66", i: 0.6 },
      { x: 505, y: 690, r: 170, col: "#ffe6b8", i: 0.6 }
    ],
    camps: [],
    bossSpawn: null,
    respawn: 0
  };
}
function scatter(seed, zone, cfg, rng) {
  const props = [];
  const poles = [...zone.gates, ...zone.camps.map((c) => ({ x: c.x, y: c.y, r: c.radius + 70 }))];
  const placed = [];
  const pickPoint = (minGap) => {
    for (let tries = 0;tries < 80; tries++) {
      const x = zone.bounds.x0 + 60 + rng() * (zone.bounds.x1 - zone.bounds.x0 - 120);
      const y = zone.bounds.y0 + 60 + rng() * (zone.bounds.y1 - zone.bounds.y0 - 120);
      let ok = true;
      for (const p of poles) {
        if (dist(x, y, p.x, p.y) < (p.r || 58) + 150) {
          ok = false;
          break;
        }
      }
      if (!ok)
        continue;
      for (const p of placed) {
        if (dist(x, y, p.x, p.y) < minGap) {
          ok = false;
          break;
        }
      }
      if (!ok)
        continue;
      if (distToPaths(x, y, zone.paths) < 46)
        continue;
      return [x, y];
    }
    return null;
  };
  for (let i = 0;i < cfg.solid.length; i++) {
    const spec = cfg.solid[i];
    const pt = pickPoint(92);
    if (!pt)
      continue;
    const [x, y] = pt;
    placed.push({ x, y });
    const r = spec.rMin + rng() * (spec.rMax - spec.rMin);
    props.push({ ty: spec.ty, x, y, r, variant: Math.floor(rng() * 3), seed: Math.floor(rng() * 1e5), solid: true });
  }
  for (let i = 0;i < cfg.soft.length; i++) {
    const spec = cfg.soft[i];
    for (let n = 0;n < spec.count; n++) {
      const pt = pickPoint(spec.gap || 60);
      if (!pt)
        continue;
      const [x, y] = pt;
      placed.push({ x, y });
      props.push({ ty: spec.ty, x, y, r: 0, variant: Math.floor(rng() * 4), seed: Math.floor(rng() * 1e5), solid: false });
    }
  }
  return props;
}
function decorateZone(zone, solidSpec, softSpec) {
  const rng = mulberry32(zone.seed);
  const extra = scatter(zone.seed, zone, { solid: solidSpec, soft: softSpec }, rng);
  zone.props = [...zone.props, ...extra];
  for (const p of extra)
    if (p.solid)
      zone.obstacles.push({ k: "c", x: p.x, y: p.y, r: p.r * 0.7 });
  for (const g of zone.gates)
    zone.props.push({ ty: "gate", x: g.x, y: g.y, to: g.to, label: g.label, dir: g.dir || 0, seed: 3 });
  for (const g of zone.gates)
    zone.lights.push({ x: g.x, y: g.y, r: 310, col: zone.id === "sanctum" ? "#b78bff" : "#ffbe6a", i: 0.9 });
  return zone;
}
function makeMirefen() {
  const zone = {
    id: "mirefen",
    name: "Mirefen",
    subtitle: "Where the Lanterns Sink",
    safe: false,
    tier: "Levels 1–4",
    seed: 4242,
    ambient: "mirefen",
    size: [1600, 1200],
    bounds: { x0: 60, y0: 80, x1: 1540, y1: 1120 },
    spawn: [255, 965],
    obstacles: [],
    props: [],
    camps: [],
    lights: [
      { x: 1000, y: 560, r: 300, col: "#57d8c4", i: 0.5 },
      { x: 640, y: 760, r: 280, col: "#66e0a8", i: 0.4 },
      { x: 1180, y: 300, r: 280, col: "#7ad8b8", i: 0.45 }
    ],
    paths: [{ pts: [[230, 985], [480, 890], [720, 900], [960, 830], [1150, 700], [1280, 520], [1400, 360], [1445, 325]], width: 68 }],
    gates: [
      { x: 150, y: 1020, r: 58, to: "town", spawn: [1105, 800], label: "Lanternrest", dir: -0.4 },
      { x: 1450, y: 320, r: 58, to: "wolds", spawn: [275, 1055], label: "Ashen Wolds", dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: "m1", x: 520, y: 870, radius: 105, members: [["bog_skitter", 4]], leaderChance: 0.65, respawn: 4.5 },
      { id: "m2", x: 900, y: 660, radius: 115, members: [["mire_thrall", 2], ["sporeling", 2]], leaderChance: 0.6, respawn: 5 },
      { id: "m3", x: 545, y: 520, radius: 110, members: [["fen_stalker", 3], ["sporeling", 1]], leaderChance: 0.65, respawn: 5 },
      { id: "m4", x: 1035, y: 430, radius: 115, members: [["bog_skitter", 3], ["fen_stalker", 2]], leaderChance: 0.65, respawn: 5 },
      { id: "m5", x: 800, y: 290, radius: 105, members: [["mire_thrall", 2], ["bog_skitter", 2]], leaderChance: 0.7, respawn: 5.5 },
      { id: "m6", x: 1255, y: 640, radius: 110, members: [["sporeling", 2], ["fen_stalker", 2], ["mire_thrall", 1]], leaderChance: 0.65, respawn: 5.5 },
      { id: "m7", x: 410, y: 270, radius: 100, members: [["bog_skitter", 4]], leaderChance: 0.55, respawn: 4.5 }
    ],
    bossSpawn: null,
    respawn: 5
  };
  return decorateZone(zone, [
    { ty: "mire_tree", rMin: 22, rMax: 30 },
    { ty: "mire_tree", rMin: 20, rMax: 26 },
    { ty: "mire_tree", rMin: 22, rMax: 30 },
    { ty: "mire_tree", rMin: 20, rMax: 28 },
    { ty: "mire_tree", rMin: 22, rMax: 30 },
    { ty: "mire_tree", rMin: 22, rMax: 28 },
    { ty: "rock", rMin: 16, rMax: 24 },
    { ty: "rock", rMin: 16, rMax: 22 },
    { ty: "ruin", rMin: 26, rMax: 32 },
    { ty: "ruin", rMin: 24, rMax: 30 },
    { ty: "mire_tree", rMin: 22, rMax: 30 },
    { ty: "rock", rMin: 16, rMax: 22 }
  ], [{ ty: "mushrooms", count: 16, gap: 40 }, { ty: "reeds", count: 14, gap: 36 }, { ty: "lilypad", count: 8, gap: 36 }, { ty: "bones", count: 6, gap: 50 }, { ty: "mire_flower", count: 10, gap: 30 }]);
}
function makeWolds() {
  const zone = {
    id: "wolds",
    name: "Ashen Wolds",
    subtitle: "Fields of the Burned Harvest",
    safe: false,
    tier: "Levels 4–7",
    seed: 7771,
    ambient: "wolds",
    size: [1700, 1300],
    bounds: { x0: 60, y0: 80, x1: 1640, y1: 1220 },
    spawn: [275, 1055],
    obstacles: [],
    props: [],
    camps: [],
    lights: [
      { x: 780, y: 700, r: 360, col: "#ffb066", i: 0.45 },
      { x: 1250, y: 620, r: 330, col: "#ff9452", i: 0.4 },
      { x: 480, y: 380, r: 330, col: "#ffc27a", i: 0.35 }
    ],
    paths: [{ pts: [[245, 1080], [480, 985], [720, 900], [960, 860], [1090, 660], [1260, 530], [1420, 425], [1545, 360]], width: 72 }],
    gates: [
      { x: 165, y: 1090, r: 58, to: "mirefen", spawn: [1380, 360], label: "Mirefen", dir: -0.4 },
      { x: 1550, y: 350, r: 58, to: "reach", spawn: [300, 1120], label: "Cinder Reach", dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: "w1", x: 520, y: 980, radius: 110, members: [["ashen_hound", 4]], leaderChance: 0.65, respawn: 6.5 },
      { id: "w2", x: 900, y: 880, radius: 115, members: [["carrion_rook", 3], ["wickerman", 1]], leaderChance: 0.6, respawn: 6.5 },
      { id: "w3", x: 560, y: 640, radius: 115, members: [["wickerman", 2], ["ashen_hound", 2]], leaderChance: 0.65, respawn: 7 },
      { id: "w4", x: 1030, y: 560, radius: 120, members: [["hollow_reaver", 1], ["carrion_rook", 2], ["ashen_hound", 1]], leaderChance: 0.8, respawn: 7 },
      { id: "w5", x: 800, y: 370, radius: 115, members: [["hollow_reaver", 2], ["ashen_hound", 2]], leaderChance: 0.7, respawn: 7 },
      { id: "w6", x: 1290, y: 700, radius: 115, members: [["carrion_rook", 2], ["wickerman", 2]], leaderChance: 0.65, respawn: 7 },
      { id: "w7", x: 1360, y: 490, radius: 110, members: [["ashen_hound", 3], ["hollow_reaver", 1]], leaderChance: 0.7, respawn: 7 }
    ],
    bossSpawn: null,
    respawn: 7
  };
  return decorateZone(zone, [
    { ty: "dead_tree", rMin: 20, rMax: 28 },
    { ty: "dead_tree", rMin: 20, rMax: 28 },
    { ty: "dead_tree", rMin: 20, rMax: 28 },
    { ty: "dead_tree", rMin: 22, rMax: 28 },
    { ty: "dead_tree", rMin: 20, rMax: 26 },
    { ty: "dead_tree", rMin: 20, rMax: 28 },
    { ty: "rock", rMin: 16, rMax: 24 },
    { ty: "rock", rMin: 16, rMax: 24 },
    { ty: "ruin", rMin: 26, rMax: 32 },
    { ty: "ruin", rMin: 24, rMax: 30 },
    { ty: "wheatstack", rMin: 22, rMax: 26 },
    { ty: "scarecrow", rMin: 16, rMax: 20 },
    { ty: "scarecrow", rMin: 16, rMax: 20 },
    { ty: "rock", rMin: 18, rMax: 24 }
  ], [{ ty: "grass", count: 22, gap: 30 }, { ty: "bones", count: 8, gap: 44 }, { ty: "ashpile", count: 12, gap: 36 }, { ty: "wheat", count: 12, gap: 34 }, { ty: "ember_bush", count: 9, gap: 40 }]);
}
function makeReach() {
  const zone = {
    id: "reach",
    name: "Cinder Reach",
    subtitle: "The Sun's Open Grave",
    safe: false,
    tier: "Levels 7–10",
    seed: 9001,
    ambient: "reach",
    size: [1800, 1400],
    bounds: { x0: 60, y0: 80, x1: 1740, y1: 1315 },
    spawn: [300, 1120],
    obstacles: [],
    props: [],
    camps: [],
    lights: [
      { x: 1000, y: 760, r: 360, col: "#ff6a35", i: 0.55 },
      { x: 620, y: 980, r: 300, col: "#ff8040", i: 0.45 },
      { x: 1360, y: 500, r: 320, col: "#ff5a2e", i: 0.5 },
      { x: 820, y: 400, r: 300, col: "#ffb060", i: 0.35 }
    ],
    paths: [{ pts: [[280, 1140], [540, 1070], [780, 1020], [960, 960], [1080, 760], [1140, 640], [1000, 500], [1180, 420], [1400, 350], [1585, 285]], width: 74 }],
    gates: [
      { x: 175, y: 1185, r: 58, to: "wolds", spawn: [1470, 390], label: "Ashen Wolds", dir: -0.4 },
      { x: 1600, y: 265, r: 60, to: "sanctum", spawn: [550, 820], label: "Gloamroot Sanctum", dir: -0.5 }
    ],
    npcs: [],
    camps: [
      { id: "r1", x: 560, y: 1040, radius: 115, members: [["cinder_wraith", 3], ["pyre_acolyte", 1]], leaderChance: 0.6, respawn: 7.5 },
      { id: "r2", x: 930, y: 980, radius: 120, members: [["magma_golem", 1], ["pyre_acolyte", 2], ["cinder_wraith", 1]], leaderChance: 0.7, respawn: 8 },
      { id: "r3", x: 620, y: 720, radius: 115, members: [["obsidian_sentinel", 2], ["cinder_wraith", 2]], leaderChance: 0.7, respawn: 8 },
      { id: "r4", x: 1120, y: 700, radius: 125, members: [["magma_golem", 2], ["pyre_acolyte", 1], ["obsidian_sentinel", 1]], leaderChance: 0.8, respawn: 8.5 },
      { id: "r5", x: 880, y: 480, radius: 115, members: [["cinder_wraith", 2], ["obsidian_sentinel", 2]], leaderChance: 0.7, respawn: 8 },
      { id: "r6", x: 1360, y: 560, radius: 120, members: [["pyre_acolyte", 2], ["magma_golem", 1], ["cinder_wraith", 2]], leaderChance: 0.7, respawn: 8.5 },
      { id: "r7", x: 1280, y: 330, radius: 110, members: [["obsidian_sentinel", 2], ["magma_golem", 1]], leaderChance: 0.75, respawn: 8.5 }
    ],
    bossSpawn: null,
    respawn: 8
  };
  return decorateZone(zone, [
    { ty: "spire", rMin: 22, rMax: 30 },
    { ty: "spire", rMin: 22, rMax: 30 },
    { ty: "spire", rMin: 24, rMax: 32 },
    { ty: "spire", rMin: 22, rMax: 30 },
    { ty: "spire", rMin: 22, rMax: 30 },
    { ty: "spire", rMin: 24, rMax: 32 },
    { ty: "rock", rMin: 18, rMax: 26 },
    { ty: "rock", rMin: 18, rMax: 26 },
    { ty: "ruin", rMin: 26, rMax: 32 },
    { ty: "ruin", rMin: 26, rMax: 32 },
    { ty: "crystal", rMin: 18, rMax: 24 },
    { ty: "crystal", rMin: 18, rMax: 24 }
  ], [{ ty: "lava_crack", count: 12, gap: 40 }, { ty: "bones", count: 8, gap: 44 }, { ty: "ember_bush", count: 12, gap: 36 }, { ty: "ashpile", count: 10, gap: 36 }, { ty: "obsidian_shard", count: 12, gap: 34 }]);
}
function makeSanctum() {
  const props = [];
  const pillars = [[240, 300], [860, 300], [210, 640], [890, 640], [390, 190], [710, 190], [180, 840], [920, 840]];
  for (const [x, y] of pillars)
    props.push({ ty: "pillar", x, y, r: 30, seed: Math.floor(x + y) });
  const obstacles = pillars.map(([x, y]) => ({ k: "c", x, y, r: 23 }));
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of props) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const zone = {
    id: "sanctum",
    name: "Gloamroot Sanctum",
    subtitle: "The Root Beneath the World",
    safe: false,
    tier: "Boss · Level 10",
    seed: 6666,
    ambient: "sanctum",
    size: [1100, 1000],
    bounds: { x0: 110, y0: 110, x1: 990, y1: 930 },
    spawn: [550, 820],
    obstacles,
    props,
    camps: [],
    lights: [
      { x: 550, y: 400, r: 520, col: "#72e0b0", i: 0.75 },
      { x: 550, y: 820, r: 300, col: "#b085ff", i: 0.7 },
      { x: 280, y: 470, r: 280, col: "#66e0a8", i: 0.4 },
      { x: 820, y: 470, r: 280, col: "#66e0a8", i: 0.4 }
    ],
    paths: [],
    gates: [{ x: 550, y: 895, r: 54, to: "reach", spawn: [1560, 325], label: "Cinder Reach", dir: -0.5 }],
    npcs: [],
    bossSpawn: [550, 395],
    bossRespawn: 75,
    respawn: 0
  };
  for (const g of zone.gates)
    zone.props.push({ ty: "gate", x: g.x, y: g.y, to: g.to, label: g.label, dir: g.dir, seed: 3 });
  return zone;
}
var ZONES = {
  town: makeTown(),
  mirefen: makeMirefen(),
  wolds: makeWolds(),
  reach: makeReach(),
  sanctum: makeSanctum()
};
function getZone(id) {
  return ZONES[id] || ZONES.town;
}
function collideCircle(zoneId, x, y, r = 16) {
  const z = getZone(zoneId);
  const b = z.bounds;
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    x = z.spawn[0];
    y = z.spawn[1];
  }
  x = Math.max(b.x0 + r, Math.min(b.x1 - r, x));
  y = Math.max(b.y0 + r, Math.min(b.y1 - r, y));
  for (let iter = 0;iter < 2; iter++) {
    for (const o of z.obstacles) {
      if (o.k === "c") {
        const dx = x - o.x, dy = y - o.y;
        const rr = o.r + r;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.0001;
          x = o.x + dx / d * rr;
          y = o.y + dy / d * rr;
        }
      } else {
        const nx = Math.max(o.x, Math.min(o.x + o.w, x));
        const ny = Math.max(o.y, Math.min(o.y + o.h, y));
        let dx = x - nx, dy = y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            x = nx + dx / d * r;
            y = ny + dy / d * r;
          } else {
            const left = x - o.x, right = o.x + o.w - x, top = y - o.y, bottom = o.y + o.h - y;
            const m = Math.min(left, right, top, bottom);
            if (m === left)
              x = o.x - r;
            else if (m === right)
              x = o.x + o.w + r;
            else if (m === top)
              y = o.y - r;
            else
              y = o.y + o.h + r;
          }
        }
      }
    }
    x = Math.max(b.x0 + r, Math.min(b.x1 - r, x));
    y = Math.max(b.y0 + r, Math.min(b.y1 - r, y));
  }
  return [x, y];
}
function toScreen(x, y, cx, cy, zoom, w, h) {
  return [
    w / 2 + (x - cx - (y - cy)) * AX * zoom,
    h * 0.5 + (x - cx + (y - cy)) * AY * zoom
  ];
}
function toWorld(sx, sy, cx, cy, zoom, w, h) {
  const u = (sx - w / 2) / (AX * zoom);
  const v = (sy - h * 0.5) / (AY * zoom);
  return [cx + (u + v) / 2, cy + (v - u) / 2];
}

// shared/classes.js
var LEVEL_CAP = 12;
var CLASS_ORDER = ["warden", "embercaller", "nightblade"];
var CLASSES = {
  warden: {
    id: "warden",
    name: "Warden",
    epithet: "Shield of the Last Hearth",
    role: "Bulwark",
    color: "#e8b658",
    color2: "#c8553d",
    glow: "#ffbf5e",
    desc: "A wall of lantern-forged plate. Holds the line, breaks packs and makes every party braver.",
    hp: 235,
    hpPerLevel: 24,
    resName: "Valor",
    res: 100,
    resRegen: 4,
    armor: 26,
    armorPerLevel: 3.4,
    power: 28,
    powerPerLevel: 2.6,
    speed: 226,
    crit: 0.05,
    critDmg: 0.25,
    weaponType: "melee",
    resourceColor: "#f0a23c",
    skills: [
      {
        id: "cleave",
        name: "Lantern Cleave",
        icon: "cleave",
        unlock: 1,
        cost: 0,
        gain: 14,
        cd: 0.48,
        ratio: 1.25,
        range: 114,
        arc: 2.45,
        kind: "arc",
        col: "#ffcf7a",
        desc: "Sweep your blade in a wide arc, striking every foe in front of you. Builds 14 Valor."
      },
      {
        id: "shield_bash",
        name: "Shield Bash",
        icon: "shield_bash",
        unlock: 1,
        cost: 25,
        cd: 6,
        ratio: 1.6,
        dist: 150,
        radius: 46,
        stun: 1.25,
        kind: "dash",
        col: "#ffd98a",
        desc: "Charge forward with your shield raised. Stops on the first enemy, stunning it for 1.25s and granting a small shield."
      },
      {
        id: "whirlwind",
        name: "Ember Whirl",
        icon: "whirlwind",
        unlock: 2,
        cost: 35,
        cd: 4.5,
        ratio: 1.5,
        radius: 132,
        dr: 0.3,
        kind: "nova",
        col: "#ffb14a",
        desc: "Spin in a ring of fire, striking all nearby enemies and bracing against 30% damage for a moment."
      },
      {
        id: "iron_skin",
        name: "Iron Skin",
        icon: "iron_skin",
        unlock: 4,
        cost: 20,
        cd: 12,
        dur: 6,
        kind: "buff",
        col: "#ffd27a",
        desc: "Forge-light hardens your armor: +60% armor, 25% damage reduction and burning thorns for 6s."
      },
      {
        id: "warhorn",
        name: "Hearth Horn",
        icon: "warhorn",
        unlock: 6,
        cost: 30,
        cd: 16,
        ratio: 0.6,
        radius: 265,
        stun: 0.8,
        kind: "shout",
        col: "#ffc46b",
        desc: "A rallying blast: stuns nearby foes and grants you and nearby allies +25% damage and +20% speed for 6s."
      },
      {
        id: "dawnbreaker",
        name: "Dawnbreaker",
        icon: "dawnbreaker",
        unlock: 8,
        cost: 50,
        cd: 22,
        ratio: 3,
        radius: 165,
        range: 310,
        kind: "slam",
        col: "#ffe6a3",
        desc: "Shatter the ground at your aim (up to 310 away). Deals massive damage, heals allies for 15% health and leaves a hallowed fire for 4s."
      }
    ],
    talents: [
      { id: "bulwark", name: "Bulwark", desc: "+38 maximum health and +12 armor.", stats: { maxHp: 38, armor: 12 } },
      { id: "reaver", name: "Reaver", desc: "+10% damage and 4% life steal.", stats: { damagePct: 0.1, lifeSteal: 0.04 } },
      { id: "zeal", name: "Unbroken Zeal", desc: "+8% cooldown recovery and +2 Valor regeneration.", stats: { cdr: 0.08, resRegen: 2 } },
      { id: "retribution", name: "Retribution", desc: "Attacks deal 16 damage back to melee attackers. +8 armor.", stats: { thorns: 16, armor: 8 } },
      { id: "unstoppable", name: "Unstoppable", desc: "+8% maximum health and +6% movement speed.", stats: { maxHpPct: 0.08, movePct: 0.06 } },
      { id: "executioner", name: "Executioner", desc: "+10% critical chance and +15% critical damage.", stats: { crit: 0.1, critDmg: 0.15 } },
      { id: "stoneblood", name: "Stoneblood", desc: "Regenerate 3 health per second and gain +10 armor.", stats: { hpRegen: 3, armor: 10 } },
      { id: "hearthwarden", name: "Hearthwarden", desc: "+10% area of effect and +8% skill power.", stats: { areaPct: 0.1, powerPct: 0.08 } }
    ]
  },
  embercaller: {
    id: "embercaller",
    name: "Embercaller",
    epithet: "Keeper of the Dying Flame",
    role: "Ember Mage",
    color: "#ff9a4d",
    color2: "#6b6fe8",
    glow: "#ffb35c",
    desc: "A glass cannon who borrowed fire from the sun's corpse. Devastating at range, fragile up close.",
    hp: 138,
    hpPerLevel: 14,
    resName: "Aether",
    res: 140,
    resRegen: 9,
    armor: 6,
    armorPerLevel: 1.4,
    power: 31,
    powerPerLevel: 3,
    speed: 222,
    crit: 0.06,
    critDmg: 0.35,
    weaponType: "staff",
    resourceColor: "#6fb8ff",
    skills: [
      {
        id: "ember_bolt",
        name: "Ember Bolt",
        icon: "ember_bolt",
        unlock: 1,
        cost: 0,
        cd: 0.42,
        ratio: 1.1,
        range: 560,
        speed: 930,
        radius: 15,
        kind: "projectile",
        col: "#ff9d4a",
        desc: "Hurl a mote of living flame at your aim. Cheap, fast and reliable."
      },
      {
        id: "cinder_lance",
        name: "Cinder Lance",
        icon: "cinder_lance",
        unlock: 1,
        cost: 20,
        cd: 3.2,
        ratio: 2,
        range: 560,
        width: 30,
        burn: 0.22,
        kind: "beam",
        col: "#ffcf6b",
        desc: "A searing spear of light pierces every enemy in a line and sets them burning."
      },
      {
        id: "flame_nova",
        name: "Flame Nova",
        icon: "flame_nova",
        unlock: 2,
        cost: 30,
        cd: 6,
        ratio: 1.7,
        radius: 175,
        knockback: 95,
        burn: 0.25,
        kind: "nova",
        col: "#ff7b3a",
        desc: "Detonate a ring of fire around you, blasting enemies back and igniting them."
      },
      {
        id: "blink",
        name: "Cinder Step",
        icon: "blink",
        unlock: 4,
        cost: 20,
        cd: 7,
        ratio: 1,
        dist: 275,
        radius: 96,
        kind: "blink",
        col: "#ffb04d",
        desc: "Dissolve into sparks and reappear up to 275 away. The embers left behind burst for damage."
      },
      {
        id: "meteor",
        name: "Meteor",
        icon: "meteor",
        unlock: 6,
        cost: 45,
        cd: 9,
        ratio: 2.9,
        range: 540,
        radius: 145,
        delay: 0.85,
        burn: 0.35,
        kind: "meteor",
        col: "#ff8a3d",
        desc: "Call a burning star down at your aim. After a short delay it erupts and leaves scorched earth."
      },
      {
        id: "dawnfall",
        name: "Dawnfall",
        icon: "dawnfall",
        unlock: 8,
        cost: 60,
        cd: 24,
        ratio: 2.2,
        range: 490,
        radius: 128,
        kind: "dawnfall",
        col: "#ffe08c",
        desc: "Tear five shards from the dawn and scatter them around your aim. Each detonates in a bloom of solar fire."
      }
    ],
    talents: [
      { id: "kindling", name: "Kindling", desc: "+12% skill power.", stats: { powerPct: 0.12 } },
      { id: "glass_cannon", name: "Glass Cannon", desc: "+16% skill power but -22 maximum health.", stats: { powerPct: 0.16, maxHp: -22 } },
      { id: "cinder_step", name: "Cinder Step", desc: "+8% movement speed and +8% cooldown recovery.", stats: { movePct: 0.08, cdr: 0.08 } },
      { id: "wellspring", name: "Wellspring", desc: "+3 Aether regeneration and +20 maximum Aether.", stats: { resRegen: 3, resMax: 20 } },
      { id: "focused", name: "Focused Flame", desc: "+10% critical chance and +18% critical damage.", stats: { crit: 0.1, critDmg: 0.18 } },
      { id: "ember_ward", name: "Ember Ward", desc: "+34 maximum health, +8 armor and 2 health per second.", stats: { maxHp: 34, armor: 8, hpRegen: 2 } },
      { id: "wildfire", name: "Wildfire", desc: "+20% area of effect and +6% skill power.", stats: { areaPct: 0.2, powerPct: 0.06 } },
      { id: "pyroclasm", name: "Pyroclasm", desc: "+10% damage and +8% critical chance.", stats: { damagePct: 0.1, crit: 0.08 } }
    ]
  },
  nightblade: {
    id: "nightblade",
    name: "Nightblade",
    epithet: "Whisper of the Gloam",
    role: "Shadow Duelist",
    color: "#54e0b4",
    color2: "#8a5cd6",
    glow: "#66f0c2",
    desc: "A fleet-footed duelist who trades blows, poisons and positions. Deadly alone, untouchable in motion.",
    hp: 165,
    hpPerLevel: 17,
    resName: "Focus",
    res: 100,
    resRegen: 6,
    armor: 11,
    armorPerLevel: 2,
    power: 27,
    powerPerLevel: 2.7,
    speed: 252,
    crit: 0.1,
    critDmg: 0.35,
    weaponType: "dagger",
    resourceColor: "#6fe8c0",
    skills: [
      {
        id: "quick_cut",
        name: "Quick Cut",
        icon: "quick_cut",
        unlock: 1,
        cost: 0,
        gain: 11,
        cd: 0.34,
        ratio: 1.08,
        range: 99,
        arc: 2,
        kind: "arc",
        col: "#8ff5d0",
        desc: "A blindingly fast slash. Builds 11 Focus. Rewards staying close and picking your moment."
      },
      {
        id: "venom_edge",
        name: "Venom Edge",
        icon: "venom_edge",
        unlock: 1,
        cost: 20,
        cd: 4,
        ratio: 1.2,
        range: 480,
        speed: 1000,
        radius: 90,
        poison: 0.55,
        kind: "venom",
        col: "#78f07a",
        desc: "Throw a envenomed blade that bursts on impact, poisoning and slowing everything nearby."
      },
      {
        id: "fan_of_knives",
        name: "Fan of Knives",
        icon: "fan_of_knives",
        unlock: 2,
        cost: 28,
        cd: 4.2,
        ratio: 1.35,
        range: 330,
        arc: 1.25,
        bleed: 0.3,
        kind: "fan",
        col: "#b9f7e2",
        desc: "Unleash a cone of seven whirling blades that cut and cause bleeding."
      },
      {
        id: "shadowstep",
        name: "Shadowstep",
        icon: "shadowstep",
        unlock: 4,
        cost: 25,
        cd: 6,
        dist: 245,
        kind: "shadowstep",
        col: "#9a7bff",
        desc: "Slip through the shadows up to 245 away, briefly untouchable. Your next strike deals +70% damage and always crits."
      },
      {
        id: "smoke_veil",
        name: "Smoke Veil",
        icon: "smoke_veil",
        unlock: 6,
        cost: 30,
        cd: 14,
        radius: 155,
        dur: 5,
        kind: "smoke",
        col: "#b9a6ff",
        desc: "Blanket the area in choking smoke: enemies inside are slowed and weakened, while you and allies gain 30% evasion and speed."
      },
      {
        id: "nightfall",
        name: "Nightfall",
        icon: "nightfall",
        unlock: 8,
        cost: 50,
        cd: 22,
        ratio: 1.5,
        radius: 300,
        dur: 2.4,
        bleed: 0.3,
        kind: "dance",
        col: "#86f7da",
        desc: "Become one with the dark for 2.4s, flickering between nearby enemies with lethal strikes while untouchable."
      }
    ],
    talents: [
      { id: "serrated", name: "Serrated Edges", desc: "+12% critical chance and +12% critical damage.", stats: { crit: 0.12, critDmg: 0.12 } },
      { id: "venomous", name: "Venomous", desc: "+12% skill power.", stats: { powerPct: 0.12 } },
      { id: "shadowdancer", name: "Shadowdancer", desc: "+9% movement speed and +8% cooldown recovery.", stats: { movePct: 0.09, cdr: 0.08 } },
      { id: "bloodletter", name: "Bloodletter", desc: "+5% life steal and +8% damage.", stats: { lifeSteal: 0.05, damagePct: 0.08 } },
      { id: "evasion", name: "Evasion", desc: "+8% evasion and +22 maximum health.", stats: { evade: 0.08, maxHp: 22 } },
      { id: "precise", name: "Precise", desc: "+6% critical chance and +20% critical damage.", stats: { crit: 0.06, critDmg: 0.2 } },
      { id: "opportunist", name: "Opportunist", desc: "+16% damage to elites and bosses and +8% skill power.", stats: { eliteDmg: 0.16, powerPct: 0.08 } },
      { id: "fleet", name: "Fleet", desc: "+6% movement speed and +28 maximum health.", stats: { movePct: 0.06, maxHp: 28 } }
    ]
  }
};
var SKILLS_BY_ID = {};
for (const c of Object.values(CLASSES)) {
  for (const s of c.skills)
    SKILLS_BY_ID[s.id] = s;
}
function getClass(id) {
  return CLASSES[id] || CLASSES.warden;
}

// shared/items.js
var RARITIES = [
  { id: "common", name: "Common", color: "#c6ccd2", mult: 1, affixes: 0, valueMult: 1, glow: 0 },
  { id: "uncommon", name: "Uncommon", color: "#62d47c", mult: 1.2, affixes: 2, valueMult: 2.2, glow: 1 },
  { id: "rare", name: "Rare", color: "#56a8ff", mult: 1.45, affixes: 3, valueMult: 4.6, glow: 2 },
  { id: "epic", name: "Epic", color: "#bd7dff", mult: 1.75, affixes: 4, valueMult: 9, glow: 3 },
  { id: "legendary", name: "Legendary", color: "#ff9a3c", mult: 2.05, affixes: 4, valueMult: 20, glow: 4 }
];
var RARITY_INDEX = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
var SLOT_INFO = {
  weapon: { name: "Weapon", plural: "Weapons" },
  armor: { name: "Armor", plural: "Armor" },
  helm: { name: "Helm", plural: "Helm" },
  boots: { name: "Boots", plural: "Boots" },
  trinket: { name: "Trinket", plural: "Trinket" }
};
var EQUIP_SLOTS = ["weapon", "armor", "helm", "boots", "trinket"];
var STAT_INFO = {
  power: { label: "Power", fmt: "flat", order: 1 },
  armor: { label: "Armor", fmt: "flat", order: 2 },
  maxHp: { label: "Maximum Health", fmt: "flat", order: 3 },
  maxHpPct: { label: "Maximum Health", fmt: "pct", order: 4 },
  maxRes: { label: "Maximum Resource", fmt: "flat", order: 5 },
  resRegen: { label: "Resource Regeneration", fmt: "flat", order: 6, suffix: "/s" },
  hpRegen: { label: "Health Regeneration", fmt: "flat", order: 7, suffix: "/s" },
  powerPct: { label: "Skill Power", fmt: "pct", order: 8 },
  damagePct: { label: "Damage", fmt: "pct", order: 9 },
  crit: { label: "Critical Chance", fmt: "pct", order: 10 },
  critDmg: { label: "Critical Damage", fmt: "pct", order: 11 },
  lifeSteal: { label: "Life Steal", fmt: "pct", order: 12 },
  movePct: { label: "Movement Speed", fmt: "pct", order: 13 },
  cdr: { label: "Cooldown Recovery", fmt: "pct", order: 14 },
  moveSkillCdr: { label: "Movement Skill Recovery", fmt: "pct", order: 15 },
  areaPct: { label: "Area of Effect", fmt: "pct", order: 16 },
  evade: { label: "Evasion", fmt: "pct", order: 17 },
  eliteDmg: { label: "Damage to Elites", fmt: "pct", order: 18 },
  goldPct: { label: "Gold Find", fmt: "pct", order: 19 },
  magicFind: { label: "Magic Find", fmt: "pct", order: 20 },
  pickup: { label: "Pickup Radius", fmt: "flat", order: 21 },
  thorns: { label: "Thorns", fmt: "flat", order: 22 }
};
function statLine(key, val) {
  const info = STAT_INFO[key];
  if (!info)
    return "";
  const num = info.fmt === "pct" ? `${Math.round(val * 100)}%` : `${Math.round(val * 10) / 10}${info.suffix || ""}`;
  return `+${num} ${info.label}`;
}
var LEGENDARIES = {
  emberbrand: {
    id: "emberbrand",
    slot: "weapon",
    name: "Emberbrand",
    desc: "Your damaging skills ignite enemies, burning them for 20% of the hit over 3s.",
    stats: { powerPct: 0.12, damagePct: 0.06 }
  },
  windstep: {
    id: "windstep",
    slot: "boots",
    name: "Windstep",
    desc: "Movement skills recover 30% faster. +10% movement speed.",
    stats: { moveSkillCdr: 0.3, movePct: 0.1 }
  },
  giantkiller: {
    id: "giantkiller",
    slot: "trinket",
    name: "Giantkiller",
    desc: "Deal 25% more damage to pack leaders, elites and bosses.",
    stats: { eliteDmg: 0.25, powerPct: 0.06 }
  },
  oathkeeper: {
    id: "oathkeeper",
    slot: "trinket",
    name: "Oathkeeper",
    desc: "Cooldowns recover 12% faster and resources return 2 per second.",
    stats: { cdr: 0.12, resRegen: 2 }
  },
  bloodpact: {
    id: "bloodpact",
    slot: "armor",
    name: "Bloodpact",
    desc: "Steal 6% of all damage dealt as health. +12% maximum health.",
    stats: { lifeSteal: 0.06, maxHpPct: 0.12 }
  },
  lootcaller: {
    id: "lootcaller",
    slot: "helm",
    name: "Lootcaller's Lantern",
    desc: "Fortune favors you: +30% gold, +25% magic find and +45 pickup radius.",
    stats: { goldPct: 0.3, magicFind: 0.25, pickup: 45 }
  }
};
function itemScore(item, cls = "warden") {
  if (!item)
    return 0;
  if (item.slot === "weapon" && item.cls && item.cls !== cls)
    return -1;
  const st = item.stats || {};
  let s = 0;
  s += (st.power || 0) * 4.2;
  s += (st.powerPct || 0) * 260;
  s += (st.damagePct || 0) * 240;
  s += (st.crit || 0) * 320;
  s += (st.critDmg || 0) * 150;
  s += (st.armor || 0) * 1.6;
  s += (st.maxHp || 0) * 0.55 + (st.maxHpPct || 0) * 170;
  s += (st.lifeSteal || 0) * 420;
  s += (st.movePct || 0) * 260;
  s += (st.cdr || 0) * 280 + (st.moveSkillCdr || 0) * 160;
  s += (st.areaPct || 0) * 110;
  s += (st.eliteDmg || 0) * 160;
  s += (st.magicFind || 0) * 100 + (st.goldPct || 0) * 40;
  s += (st.resRegen || 0) * 16 + (st.maxRes || 0) * 0.7 + (st.hpRegen || 0) * 14;
  s += (st.evade || 0) * 230 + (st.thorns || 0) * 1.2 + (st.pickup || 0) * 0.3;
  if (item.unique)
    s += 55;
  return s;
}

// client/src/icons.js
var cache = new Map;
function mk(w = 64, h = 64) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  return [c, x];
}
function roundRect(x, X, Y, W, H, R) {
  x.beginPath();
  x.moveTo(X + R, Y);
  x.arcTo(X + W, Y, X + W, Y + H, R);
  x.arcTo(X + W, Y + H, X, Y + H, R);
  x.arcTo(X, Y + H, X, Y, R);
  x.arcTo(X, Y, X + W, Y, R);
  x.closePath();
}
function iconBg(x, tintA = "#2b3148", tintB = "#0c0f18", glow = null) {
  const g = x.createLinearGradient(0, 0, 64, 64);
  g.addColorStop(0, tintA);
  g.addColorStop(1, tintB);
  roundRect(x, 1.5, 1.5, 61, 61, 12);
  x.fillStyle = g;
  x.fill();
  if (glow) {
    const rg = x.createRadialGradient(32, 34, 2, 32, 34, 34);
    rg.addColorStop(0, glow);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    x.save();
    roundRect(x, 1.5, 1.5, 61, 61, 12);
    x.clip();
    x.fillStyle = rg;
    x.fillRect(0, 0, 64, 64);
    x.restore();
  }
  roundRect(x, 2.5, 2.5, 59, 59, 11);
  x.strokeStyle = "rgba(255,225,160,0.28)";
  x.lineWidth = 1.2;
  x.stroke();
  roundRect(x, 5, 5, 54, 54, 9);
  x.strokeStyle = "rgba(0,0,0,0.55)";
  x.lineWidth = 1.5;
  x.stroke();
}
function glowStroke(x, color, blur, width, fn) {
  x.save();
  x.strokeStyle = color;
  x.shadowColor = color;
  x.shadowBlur = blur;
  x.lineWidth = width;
  x.lineCap = "round";
  x.lineJoin = "round";
  fn();
  x.restore();
}
function glowFill(x, color, blur, fn) {
  x.save();
  x.fillStyle = color;
  x.shadowColor = color;
  x.shadowBlur = blur;
  fn();
  x.restore();
}
function star(x, cx, cy, r, spikes = 4, inner = 0.42) {
  x.beginPath();
  for (let i = 0;i < spikes * 2; i++) {
    const a = Math.PI / spikes * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath();
}
function drawSword(x, col = "#f4e6c4", gem = "#ffd27a", style = 0) {
  x.save();
  x.translate(32, 32);
  x.rotate(-Math.PI / 4);
  if (style === 1) {
    glowFill(x, col, 8, () => {
      x.beginPath();
      x.moveTo(0, -26);
      x.lineTo(5, -16);
      x.lineTo(4, 8);
      x.lineTo(-4, 8);
      x.lineTo(-5, -16);
      x.closePath();
      x.fill();
    });
    x.fillStyle = "#6b5a48";
    x.fillRect(-5, 8, 10, 3);
    x.fillStyle = "#3a2c22";
    x.fillRect(-1.8, 11, 3.6, 10);
    glowFill(x, gem, 6, () => {
      x.beginPath();
      x.arc(0, 18, 3, 0, 7);
      x.fill();
    });
  } else {
    glowFill(x, col, 7, () => {
      x.beginPath();
      x.moveTo(0, -25);
      x.lineTo(4.2, -18);
      x.lineTo(3.2, 7);
      x.lineTo(-3.2, 7);
      x.lineTo(-4.2, -18);
      x.closePath();
      x.fill();
    });
    x.fillStyle = "#d7a54a";
    x.fillRect(-8, 6, 16, 3.4);
    x.fillStyle = "#4a3624";
    x.fillRect(-1.7, 9, 3.4, 9);
    glowFill(x, gem, 6, () => {
      x.beginPath();
      x.arc(0, 18.5, 2.6, 0, 7);
      x.fill();
    });
  }
  x.restore();
}
function drawShield(x, cx, cy, s, col = "#e9c069", inner = "#3a2a22", glow = 9) {
  x.save();
  x.translate(cx, cy);
  x.scale(s, s);
  const path = () => {
    x.beginPath();
    x.moveTo(0, -15);
    x.lineTo(12, -10);
    x.lineTo(11, 3);
    x.quadraticCurveTo(6, 12, 0, 16);
    x.quadraticCurveTo(-6, 12, -11, 3);
    x.lineTo(-12, -10);
    x.closePath();
  };
  glowFill(x, col, glow, () => {
    path();
    x.fill();
  });
  path();
  x.fillStyle = inner;
  x.save();
  x.scale(0.8, 0.8);
  x.fill();
  x.restore();
  x.strokeStyle = col;
  x.lineWidth = 1.6;
  x.save();
  x.scale(0.6, 0.6);
  path();
  x.stroke();
  x.restore();
  x.restore();
}
function drawFlame(x, cx, cy, s, c1, c2) {
  x.save();
  x.translate(cx, cy);
  x.scale(s, s);
  const g = x.createLinearGradient(0, -18, 0, 16);
  g.addColorStop(0, c1);
  g.addColorStop(0.55, c2);
  g.addColorStop(1, "rgba(255,255,255,0.25)");
  x.fillStyle = g;
  x.shadowColor = c2;
  x.shadowBlur = 12;
  x.beginPath();
  x.moveTo(0, -18);
  x.bezierCurveTo(3, -11, 11, -7, 9, 4);
  x.bezierCurveTo(8, 11, 4, 15, 0, 15);
  x.bezierCurveTo(-4, 15, -8, 11, -9, 4);
  x.bezierCurveTo(-10, -3, -4, -7, -2, -12);
  x.bezierCurveTo(-1, -9, -0.5, -14, 0, -18);
  x.closePath();
  x.fill();
  x.shadowBlur = 0;
  x.fillStyle = "rgba(255,250,220,0.9)";
  x.beginPath();
  x.moveTo(0, -4);
  x.bezierCurveTo(2, 1, 5, 3, 4, 8);
  x.bezierCurveTo(2, 12, -2, 12, -4, 8);
  x.bezierCurveTo(-5, 4, -1, 1, 0, -4);
  x.fill();
  x.restore();
}
function drawStaff(x, col = "#e8c074", orb = "#ffb347", style = 0) {
  x.save();
  x.translate(32, 32);
  x.rotate(Math.PI / 5);
  const g = x.createLinearGradient(-2, 0, 2, 0);
  g.addColorStop(0, "#3b2a1e");
  g.addColorStop(0.5, "#9a7a52");
  g.addColorStop(1, "#3b2a1e");
  x.fillStyle = g;
  x.fillRect(-2, -14, 4, 42);
  glowFill(x, col, 5, () => {
    x.beginPath();
    x.arc(0, -17, 7, 0.3, Math.PI * 2 - 0.3);
    x.lineWidth = 2.5;
    x.strokeStyle = col;
    x.stroke();
  });
  glowFill(x, orb, 14, () => {
    x.beginPath();
    x.arc(0, -17, style === 1 ? 5.5 : 4.4, 0, 7);
    x.fillStyle = orb;
    x.fill();
  });
  if (style === 1) {
    x.strokeStyle = orb;
    x.lineWidth = 1.4;
    x.shadowColor = orb;
    x.shadowBlur = 8;
    for (let i = 0;i < 8; i++) {
      const a = i * Math.PI / 4;
      x.beginPath();
      x.moveTo(Math.cos(a) * 8, -17 + Math.sin(a) * 8);
      x.lineTo(Math.cos(a) * 11, -17 + Math.sin(a) * 11);
      x.stroke();
    }
  }
  x.restore();
}
function drawDaggers(x, col = "#d9f4ee", glow = "#63e3bb") {
  const one = (dx, rot) => {
    x.save();
    x.translate(32 + dx, 32);
    x.rotate(rot);
    glowFill(x, col, 7, () => {
      x.beginPath();
      x.moveTo(0, -22);
      x.lineTo(4, -12);
      x.lineTo(2.4, 6);
      x.lineTo(-2.4, 6);
      x.lineTo(-4, -12);
      x.closePath();
      x.fill();
    });
    x.fillStyle = "#3f7a70";
    x.fillRect(-6, 6, 12, 2.6);
    x.fillStyle = "#2c2a38";
    x.fillRect(-1.6, 8.6, 3.2, 9);
    x.restore();
  };
  one(-7, -0.5);
  one(7, 0.5);
}
function itemGlowColor(rar) {
  return ["#b9c2cc", "#62d47c", "#56a8ff", "#bd7dff", "#ff9a3c"][Math.max(0, Math.min(4, rar || 0))];
}
function drawArt(x, art, rar = 0) {
  const col = itemGlowColor(rar);
  x.save();
  const rg = x.createRadialGradient(32, 33, 2, 32, 33, 30);
  rg.addColorStop(0, col + "55");
  rg.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = rg;
  x.fillRect(0, 0, 64, 64);
  x.restore();
  switch (art) {
    case "sword":
      drawSword(x, "#efe3c9", col);
      break;
    case "glaive":
      x.save();
      x.translate(32, 32);
      x.rotate(0.6);
      x.fillStyle = "#5b4631";
      x.fillRect(-2, -26, 4, 54);
      glowFill(x, "#f1e6cd", 8, () => {
        x.beginPath();
        x.moveTo(2, -26);
        x.quadraticCurveTo(18, -22, 14, -6);
        x.quadraticCurveTo(8, -12, 2, -10);
        x.closePath();
        x.fill();
      });
      x.restore();
      break;
    case "maul":
      x.save();
      x.translate(32, 32);
      x.rotate(0.7);
      x.fillStyle = "#6a5038";
      x.fillRect(-2.5, -8, 5, 38);
      const mg = x.createLinearGradient(-14, 0, 14, 0);
      mg.addColorStop(0, "#6f7784");
      mg.addColorStop(0.5, "#d7dee6");
      mg.addColorStop(1, "#5c6370");
      x.fillStyle = mg;
      x.fillRect(-15, -25, 30, 19);
      x.strokeStyle = "#2a2e36";
      x.lineWidth = 1.5;
      x.strokeRect(-15, -25, 30, 19);
      glowFill(x, col, 6, () => {
        x.fillRect(-3, -19, 6, 7);
      });
      x.restore();
      break;
    case "greatsword":
      drawSword(x, "#f4ead2", col, 1);
      break;
    case "staff":
      drawStaff(x, "#c9a15c", col, 0);
      break;
    case "scepter":
      x.save();
      x.translate(32, 32);
      x.rotate(0.6);
      x.fillStyle = "#7c5a2c";
      x.fillRect(-2.5, -10, 5, 38);
      glowFill(x, col, 8, () => {
        x.beginPath();
        x.moveTo(-9, -12);
        x.lineTo(0, -25);
        x.lineTo(9, -12);
        x.lineTo(0, -3);
        x.closePath();
        x.fill();
      });
      x.fillStyle = "#fff3cf";
      x.beginPath();
      x.arc(0, -14, 3.2, 0, 7);
      x.fill();
      x.restore();
      break;
    case "rod":
      drawStaff(x, "#e4d4a8", col, 0);
      break;
    case "sunstaff":
      drawStaff(x, "#ffe19a", col, 1);
      break;
    case "daggers":
      drawDaggers(x, "#e3f7f0", col);
      break;
    case "kris":
      drawDaggers(x, "#e0fff3", col);
      glowFill(x, "#78f07a", 8, () => {
        x.beginPath();
        x.arc(40, 44, 3, 0, 7);
        x.fill();
      });
      break;
    case "cleavers":
      x.save();
      x.translate(32, 32);
      x.rotate(-0.5);
      x.fillStyle = "#473a33";
      x.fillRect(-2, -6, 4, 28);
      glowFill(x, "#e8d9c4", 6, () => {
        x.beginPath();
        x.moveTo(2, -24);
        x.lineTo(17, -18);
        x.lineTo(17, -2);
        x.lineTo(2, -8);
        x.closePath();
        x.fill();
      });
      x.restore();
      x.save();
      x.translate(32, 32);
      x.rotate(2.3);
      x.fillStyle = "#473a33";
      x.fillRect(-2, -6, 4, 28);
      glowFill(x, "#e8d9c4", 6, () => {
        x.beginPath();
        x.moveTo(2, -24);
        x.lineTo(17, -18);
        x.lineTo(17, -2);
        x.lineTo(2, -8);
        x.closePath();
        x.fill();
      });
      x.restore();
      break;
    case "nightfang":
      drawDaggers(x, "#b6ffe4", "#9b7bff");
      star(x, 46, 16, 5, 4);
      x.fillStyle = "#c8fff0";
      x.fill();
      break;
    case "light":
    case "medium":
    case "robe":
    case "heavy":
    case "plate":
      x.save();
      x.translate(32, 32);
      const arm = art === "robe" ? "#5b3f8a" : art === "plate" ? "#8a939f" : art === "heavy" ? "#6b4a3d" : art === "medium" ? "#6d5a48" : "#4c6448";
      const arm2 = art === "robe" ? "#2e2348" : "#2b2f38";
      glowFill(x, arm, 5, () => {
        x.beginPath();
        x.moveTo(-13, -18);
        x.lineTo(-22, -10);
        x.lineTo(-17, 2);
        x.lineTo(-12, 0);
        x.lineTo(-11, 13);
        x.lineTo(0, art === "robe" ? 25 : 20);
        x.lineTo(11, 13);
        x.lineTo(12, 0);
        x.lineTo(17, 2);
        x.lineTo(22, -10);
        x.lineTo(13, -18);
        x.lineTo(7, -21);
        x.lineTo(0, -14);
        x.lineTo(-7, -21);
        x.closePath();
        x.fill();
      });
      x.fillStyle = arm2;
      x.beginPath();
      x.moveTo(-11, 2);
      x.lineTo(11, 2);
      x.lineTo(11, 14);
      x.lineTo(0, art === "robe" ? 25 : 20);
      x.lineTo(-11, 14);
      x.closePath();
      x.fill();
      x.strokeStyle = col;
      x.lineWidth = 2;
      x.shadowColor = col;
      x.shadowBlur = 6;
      if (art === "plate" || art === "heavy") {
        x.beginPath();
        x.moveTo(0, -13);
        x.lineTo(0, 10);
        x.moveTo(-9, -6);
        x.lineTo(9, -6);
        x.stroke();
      } else if (art === "robe") {
        x.beginPath();
        x.moveTo(0, -13);
        x.lineTo(0, 20);
        x.stroke();
      } else {
        x.beginPath();
        x.moveTo(-11, 5);
        x.lineTo(11, 5);
        x.stroke();
      }
      x.restore();
      break;
    case "hood":
    case "helm":
    case "circlet":
    case "crown":
    case "visor":
    case "diadem":
      x.save();
      x.translate(32, 32);
      if (art === "hood") {
        glowFill(x, "#4c5a44", 4, () => {
          x.beginPath();
          x.moveTo(0, -20);
          x.quadraticCurveTo(19, -16, 16, 10);
          x.lineTo(9, 17);
          x.lineTo(-9, 17);
          x.lineTo(-16, 10);
          x.quadraticCurveTo(-19, -16, 0, -20);
          x.fill();
        });
        x.fillStyle = "#181a20";
        x.beginPath();
        x.ellipse(0, 0, 8, 10, 0, 0, 7);
        x.fill();
      } else {
        const mc = art === "circlet" || art === "diadem" ? col : "#c2c9d2";
        glowFill(x, mc, 6, () => {
          x.beginPath();
          x.moveTo(-15, 8);
          x.quadraticCurveTo(-14, -12, 0, -17);
          x.quadraticCurveTo(14, -12, 15, 8);
          x.lineTo(11, 15);
          x.lineTo(-11, 15);
          x.closePath();
          x.fill();
        });
        x.fillStyle = "#1a1d26";
        x.beginPath();
        x.moveTo(-10, 2);
        x.lineTo(10, 2);
        x.lineTo(8, 12);
        x.lineTo(-8, 12);
        x.closePath();
        x.fill();
        x.fillStyle = col;
        if (art === "helm") {
          x.fillRect(-1.5, -15, 3, 16);
          x.fillRect(-8, 6, 16, 2);
        }
        if (art === "crown") {
          for (let i = -1;i <= 1; i++) {
            x.beginPath();
            x.moveTo(i * 9 - 4, -10);
            x.lineTo(i * 9, -22);
            x.lineTo(i * 9 + 4, -10);
            x.fill();
          }
        }
        if (art === "visor") {
          x.fillRect(-9, 0, 18, 3);
          x.fillStyle = "#ffb04d";
          x.fillRect(-8, 4, 16, 2);
        }
        if (art === "circlet" || art === "diadem") {
          x.beginPath();
          x.arc(0, -9, 3, 0, 7);
          x.fill();
          if (art === "diadem") {
            x.beginPath();
            x.moveTo(0, -20);
            x.lineTo(3, -12);
            x.lineTo(-3, -12);
            x.fill();
          }
        }
      }
      x.restore();
      break;
    case "boots":
      x.save();
      x.translate(32, 32);
      glowFill(x, "#6b543f", 5, () => {
        x.beginPath();
        x.moveTo(-9, -18);
        x.lineTo(3, -18);
        x.lineTo(4, 2);
        x.lineTo(16, 6);
        x.quadraticCurveTo(20, 8, 19, 14);
        x.lineTo(17, 17);
        x.lineTo(-8, 17);
        x.closePath();
        x.fill();
      });
      x.fillStyle = col;
      x.fillRect(-8, 14, 26, 3);
      x.fillStyle = "#2c2420";
      x.fillRect(-9, 8, 8, 3);
      x.restore();
      break;
    case "totem":
    case "charm":
    case "eye":
    case "band":
    case "reliquary":
      x.save();
      x.translate(32, 32);
      if (art === "charm" || art === "band") {
        glowStroke(x, "#c9a15c", 4, 2.4, () => {
          x.beginPath();
          x.arc(0, -6, 12, 0.2, Math.PI - 0.2);
          x.stroke();
        });
        glowFill(x, col, 9, () => {
          x.beginPath();
          x.arc(0, 6, 8, 0, 7);
          x.fill();
        });
        x.fillStyle = "#fff1c9";
        star(x, 0, 6, 4.5, 4);
        x.fill();
      } else if (art === "eye") {
        x.fillStyle = "#2a1f2e";
        x.beginPath();
        x.ellipse(0, 0, 20, 13, 0, 0, 7);
        x.fill();
        glowFill(x, col, 10, () => {
          x.beginPath();
          x.ellipse(0, 0, 12, 8, 0, 0, 7);
          x.fill();
        });
        x.fillStyle = "#1a1014";
        x.beginPath();
        x.ellipse(0, 0, 4.5, 8, 0, 0, 7);
        x.fill();
        x.fillStyle = "#fff";
        x.beginPath();
        x.arc(-4, -3, 1.6, 0, 7);
        x.fill();
      } else if (art === "reliquary") {
        glowFill(x, "#c9a15c", 6, () => {
          x.beginPath();
          x.moveTo(-8, -12);
          x.lineTo(8, -12);
          x.lineTo(11, 4);
          x.lineTo(0, 19);
          x.lineTo(-11, 4);
          x.closePath();
          x.fill();
        });
        x.fillStyle = "#1c1626";
        x.beginPath();
        x.moveTo(-5, -9);
        x.lineTo(5, -9);
        x.lineTo(7, 2);
        x.lineTo(0, 13);
        x.lineTo(-7, 2);
        x.closePath();
        x.fill();
        glowFill(x, col, 8, () => star(x, 0, 0, 6, 4));
      } else {
        glowFill(x, "#8a6a48", 4, () => {
          x.fillRect(-4, -4, 8, 24);
          x.beginPath();
          x.moveTo(-12, -8);
          x.lineTo(12, -8);
          x.lineTo(7, -20);
          x.lineTo(-7, -20);
          x.closePath();
          x.fill();
        });
        x.fillStyle = col;
        x.beginPath();
        x.arc(0, 6, 2.6, 0, 7);
        x.fill();
        x.beginPath();
        x.arc(0, -12, 2.6, 0, 7);
        x.fill();
      }
      x.restore();
      break;
    default:
      glowFill(x, col, 8, () => star(x, 32, 32, 16, 5));
      break;
  }
}
var SKILL_TINTS = {
  warden: ["#4a2f1b", "#120d0b", "rgba(255,180,80,0.35)"],
  embercaller: ["#4b1f1a", "#130b10", "rgba(255,120,50,0.38)"],
  nightblade: ["#163332", "#0a1014", "rgba(90,230,190,0.30)"]
};
function drawSkill(x, id, cls) {
  const t = SKILL_TINTS[cls] || SKILL_TINTS.warden;
  iconBg(x, t[0], t[1], t[2]);
  const W = "#ffe2a6", F = "#ffb347", O = "#ff7b3a", G = "#7df0c8", P = "#b18cff";
  switch (id) {
    case "cleave":
      glowStroke(x, W, 10, 5, () => {
        x.beginPath();
        x.arc(14, 40, 34, -1.45, -0.15);
        x.stroke();
      });
      glowStroke(x, "#fff6dd", 4, 1.8, () => {
        x.beginPath();
        x.arc(14, 40, 28, -1.35, -0.25);
        x.stroke();
      });
      glowFill(x, "#e8c074", 5, () => {
        x.beginPath();
        x.moveTo(12, 30);
        x.lineTo(48, 10);
        x.lineTo(50, 14);
        x.lineTo(16, 34);
        x.closePath();
        x.fill();
      });
      break;
    case "shield_bash":
      drawShield(x, 27, 34, 1.25, "#f0c873", "#3a2a22", 8);
      glowStroke(x, W, 8, 2.4, () => {
        x.beginPath();
        x.moveTo(42, 18);
        x.lineTo(54, 12);
        x.moveTo(44, 25);
        x.lineTo(57, 24);
        x.moveTo(44, 32);
        x.lineTo(55, 37);
        x.stroke();
      });
      star(x, 44, 25, 8, 4);
      x.fillStyle = "rgba(255,240,200,0.8)";
      x.fill();
      break;
    case "whirlwind":
      glowStroke(x, F, 9, 4.5, () => {
        x.beginPath();
        x.arc(32, 32, 19, 0.2, 4.4);
        x.stroke();
      });
      glowStroke(x, W, 7, 3, () => {
        x.beginPath();
        x.arc(32, 32, 12, 2.8, 6.7);
        x.stroke();
      });
      glowFill(x, "#fff0c0", 8, () => {
        x.beginPath();
        x.arc(32, 32, 5, 0, 7);
        x.fill();
      });
      drawFlame(x, 44, 18, 0.42, "#fff0b8", O);
      break;
    case "iron_skin":
      drawShield(x, 32, 32, 1.35, "#ffd784", "#4a3524", 10);
      glowStroke(x, "#fff1c9", 6, 2, () => {
        x.beginPath();
        x.moveTo(32, 18);
        x.lineTo(32, 46);
        x.moveTo(20, 30);
        x.lineTo(44, 30);
        x.stroke();
      });
      star(x, 49, 16, 6, 4);
      x.fillStyle = W;
      x.fill();
      break;
    case "warhorn":
      glowFill(x, "#e9c06c", 8, () => {
        x.beginPath();
        x.moveTo(14, 38);
        x.quadraticCurveTo(26, 44, 43, 24);
        x.lineTo(50, 17);
        x.quadraticCurveTo(53, 24, 48, 31);
        x.lineTo(51, 41);
        x.quadraticCurveTo(35, 38, 20, 45);
        x.closePath();
        x.fill();
      });
      x.fillStyle = "#6b4a2b";
      x.beginPath();
      x.arc(48, 37, 7, 0, 7);
      x.fill();
      glowStroke(x, F, 7, 2.4, () => {
        x.beginPath();
        x.arc(48, 37, 12, -1.2, 1.2);
        x.stroke();
        x.beginPath();
        x.arc(48, 37, 18, -1, 1);
        x.stroke();
      });
      break;
    case "dawnbreaker":
      glowFill(x, "#ffe9b5", 10, () => {
        star(x, 32, 44, 15, 8);
      });
      glowFill(x, "#fff5da", 8, () => {
        x.beginPath();
        x.moveTo(32, 8);
        x.lineTo(37, 30);
        x.lineTo(34, 46);
        x.lineTo(30, 46);
        x.lineTo(27, 30);
        x.closePath();
        x.fill();
      });
      x.strokeStyle = "#d59a45";
      x.lineWidth = 2.5;
      x.beginPath();
      x.moveTo(24, 44);
      x.lineTo(40, 44);
      x.stroke();
      break;
    case "ember_bolt":
      glowFill(x, O, 12, () => {
        x.beginPath();
        x.arc(40, 26, 11, 0, 7);
        x.fill();
      });
      glowFill(x, "#ffe8a3", 8, () => {
        x.beginPath();
        x.arc(41, 25, 6, 0, 7);
        x.fill();
      });
      glowStroke(x, O, 8, 4, () => {
        x.beginPath();
        x.moveTo(33, 33);
        x.quadraticCurveTo(22, 44, 12, 50);
        x.stroke();
      });
      glowStroke(x, "#ffd27a", 5, 1.6, () => {
        x.beginPath();
        x.moveTo(30, 28);
        x.quadraticCurveTo(20, 34, 10, 40);
        x.stroke();
        x.moveTo(35, 35);
        x.lineTo(24, 54);
        x.stroke();
      });
      star(x, 20, 20, 4, 4);
      x.fillStyle = F;
      x.fill();
      break;
    case "cinder_lance":
      glowStroke(x, O, 12, 9, () => {
        x.beginPath();
        x.moveTo(9, 55);
        x.lineTo(56, 8);
        x.stroke();
      });
      glowStroke(x, "#fff3cf", 8, 3.4, () => {
        x.beginPath();
        x.moveTo(10, 54);
        x.lineTo(54, 10);
        x.stroke();
      });
      glowFill(x, W, 8, () => {
        x.beginPath();
        x.moveTo(54, 10);
        x.lineTo(40, 14);
        x.lineTo(50, 24);
        x.closePath();
        x.fill();
      });
      break;
    case "flame_nova":
      glowStroke(x, O, 10, 4, () => {
        x.beginPath();
        x.arc(32, 34, 19, 0, 7);
        x.stroke();
      });
      glowStroke(x, W, 7, 2.4, () => {
        x.beginPath();
        x.arc(32, 34, 12, 0.6, 5.6);
        x.stroke();
      });
      drawFlame(x, 32, 32, 0.7, "#fff3c4", O);
      drawFlame(x, 14, 44, 0.3, "#fff3c4", O);
      drawFlame(x, 50, 44, 0.3, "#fff3c4", O);
      break;
    case "blink":
      x.save();
      x.globalAlpha = 0.4;
      glowFill(x, F, 8, () => {
        x.beginPath();
        x.ellipse(18, 42, 8, 14, 0.3, 0, 7);
        x.fill();
      });
      x.restore();
      glowFill(x, "#ffe8b0", 10, () => {
        x.beginPath();
        x.moveTo(42, 14);
        x.lineTo(47, 30);
        x.lineTo(42, 48);
        x.lineTo(36, 46);
        x.lineTo(38, 30);
        x.lineTo(34, 20);
        x.closePath();
        x.fill();
      });
      for (const [sx, sy, r] of [[16, 22, 3.5], [24, 14, 2.5], [50, 22, 2.5], [48, 48, 3], [20, 52, 2], [12, 34, 2]]) {
        glowFill(x, "#ffd684", 6, () => star(x, sx, sy, r, 4));
      }
      break;
    case "meteor":
      glowStroke(x, O, 10, 6, () => {
        x.beginPath();
        x.moveTo(14, 12);
        x.quadraticCurveTo(28, 28, 40, 42);
        x.stroke();
      });
      glowStroke(x, "#ffe2a0", 7, 2.2, () => {
        x.beginPath();
        x.moveTo(15, 13);
        x.quadraticCurveTo(28, 28, 39, 41);
        x.stroke();
      });
      glowFill(x, "#ff8a3d", 12, () => {
        x.beginPath();
        x.arc(43, 43, 9, 0, 7);
        x.fill();
      });
      glowFill(x, "#fff1c2", 8, () => {
        x.beginPath();
        x.arc(43, 42, 5, 0, 7);
        x.fill();
      });
      glowStroke(x, F, 6, 2.2, () => {
        x.beginPath();
        x.arc(43, 43, 15, 0.2, 1.4);
        x.stroke();
        x.beginPath();
        x.arc(43, 43, 15, 2.2, 3);
        x.stroke();
      });
      break;
    case "dawnfall":
      glowFill(x, "#ffe9a8", 12, () => {
        star(x, 32, 30, 17, 8, 0.36);
      });
      x.fillStyle = "#fffbe8";
      star(x, 32, 30, 8, 8, 0.4);
      x.fill();
      for (const [sx, sy, r] of [[13, 15, 3], [52, 18, 2.5], [16, 48, 2.5], [50, 49, 3.5], [32, 56, 2]]) {
        glowFill(x, F, 6, () => star(x, sx, sy, r, 4));
      }
      break;
    case "quick_cut":
      glowStroke(x, G, 10, 5, () => {
        x.beginPath();
        x.moveTo(10, 20);
        x.quadraticCurveTo(34, 10, 56, 26);
        x.stroke();
      });
      glowStroke(x, "#eafff8", 6, 2.2, () => {
        x.beginPath();
        x.moveTo(12, 22);
        x.quadraticCurveTo(34, 13, 54, 26);
        x.stroke();
      });
      glowStroke(x, G, 8, 4, () => {
        x.beginPath();
        x.moveTo(12, 46);
        x.quadraticCurveTo(30, 54, 54, 40);
        x.stroke();
      });
      glowFill(x, "#fff", 6, () => star(x, 20, 18, 3, 4));
      break;
    case "venom_edge":
      x.save();
      x.translate(32, 32);
      x.rotate(0.8);
      glowFill(x, "#d9ffef", 8, () => {
        x.beginPath();
        x.moveTo(0, -25);
        x.lineTo(5, -12);
        x.lineTo(3, 8);
        x.lineTo(-3, 8);
        x.lineTo(-5, -12);
        x.closePath();
        x.fill();
      });
      x.fillStyle = "#3b8a5a";
      x.fillRect(-7, 8, 14, 3);
      x.fillStyle = "#243038";
      x.fillRect(-1.7, 11, 3.4, 10);
      x.restore();
      glowFill(x, "#78f07a", 10, () => {
        x.beginPath();
        x.arc(45, 46, 6, 0, 7);
        x.fill();
      });
      glowFill(x, "#c8ffb0", 4, () => {
        x.beginPath();
        x.arc(44, 45, 2.4, 0, 7);
        x.fill();
      });
      glowFill(x, "#78f07a", 6, () => {
        x.beginPath();
        x.arc(15, 50, 3.4, 0, 7);
        x.fill();
        x.beginPath();
        x.arc(50, 16, 2.6, 0, 7);
        x.fill();
      });
      break;
    case "fan_of_knives":
      for (const [ang, len] of [[-0.75, 1], [-0.38, 1.08], [0, 1.15], [0.38, 1.08], [0.75, 1]]) {
        x.save();
        x.translate(18, 46);
        x.rotate(ang - 0.65);
        glowFill(x, "#d6fff3", 6, () => {
          x.beginPath();
          x.moveTo(0, 0);
          x.lineTo(-3.4, 5);
          x.lineTo(-2.6, 12);
          x.lineTo(-1.4, 12 + 26 * len);
          x.lineTo(0, 16 + 28 * len);
          x.lineTo(1.4, 12 + 26 * len);
          x.lineTo(2.6, 12);
          x.lineTo(3.4, 5);
          x.closePath();
          x.fill();
        });
        x.restore();
      }
      glowStroke(x, G, 8, 2, () => {
        x.beginPath();
        x.arc(18, 46, 33, -1.25, 0.05);
        x.stroke();
      });
      break;
    case "shadowstep":
      glowStroke(x, P, 10, 7, () => {
        x.beginPath();
        x.moveTo(12, 48);
        x.quadraticCurveTo(28, 34, 48, 14);
        x.stroke();
      });
      glowStroke(x, "#e6dcff", 6, 2.2, () => {
        x.beginPath();
        x.moveTo(16, 46);
        x.quadraticCurveTo(30, 33, 46, 16);
        x.stroke();
      });
      x.save();
      x.globalAlpha = 0.45;
      glowFill(x, P, 8, () => {
        x.beginPath();
        x.arc(18, 44, 8, 0, Math.PI * 1.3);
        x.lineTo(18, 44);
        x.fill();
      });
      x.restore();
      glowFill(x, "#cdb8ff", 8, () => {
        x.beginPath();
        x.moveTo(48, 10);
        x.lineTo(53, 18);
        x.lineTo(46, 22);
        x.lineTo(43, 16);
        x.closePath();
        x.fill();
      });
      break;
    case "smoke_veil":
      glowFill(x, "#7b6bb5", 8, () => {
        for (const [cx, cy, r] of [[22, 38, 12], [36, 30, 15], [48, 40, 10], [30, 46, 11], [42, 48, 9]]) {
          x.beginPath();
          x.arc(cx, cy, r, 0, 7);
          x.fill();
        }
      });
      glowStroke(x, "#d6c8ff", 6, 2, () => {
        x.beginPath();
        x.arc(32, 38, 9, 0.4, 2.4);
        x.stroke();
        x.beginPath();
        x.arc(44, 34, 7, 2.9, 5.1);
        x.stroke();
      });
      glowFill(x, "#d6c8ff", 6, () => {
        x.beginPath();
        x.arc(24, 20, 2.2, 0, 7);
        x.fill();
        x.beginPath();
        x.arc(50, 22, 1.8, 0, 7);
        x.fill();
      });
      break;
    case "nightfall":
      glowFill(x, "#0c1a24", 0, () => {
        x.beginPath();
        x.arc(36, 28, 15, 0.5, 5.6);
        x.fill();
      });
      glowStroke(x, G, 8, 4, () => {
        x.beginPath();
        x.moveTo(12, 50);
        x.lineTo(50, 12);
        x.stroke();
      });
      glowStroke(x, "#e6fff8", 6, 1.8, () => {
        x.beginPath();
        x.moveTo(14, 49);
        x.lineTo(49, 14);
        x.stroke();
      });
      glowStroke(x, P, 8, 3, () => {
        x.beginPath();
        x.arc(40, 30, 12, -0.9, 0.6);
        x.stroke();
      });
      glowFill(x, G, 6, () => {
        star(x, 18, 18, 4, 4);
        star(x, 52, 46, 3, 4);
      });
      break;
    default:
      glowFill(x, W, 8, () => star(x, 32, 32, 15, 5));
  }
}
function skillIconURL(id, cls) {
  const key = "sk:" + id + ":" + cls;
  if (cache.has(key))
    return cache.get(key);
  const [c, x] = mk(64, 64);
  drawSkill(x, id, cls);
  const u = c.toDataURL("image/png");
  cache.set(key, u);
  return u;
}
function emblemURL(cls) {
  const key = "em:" + cls;
  if (cache.has(key))
    return cache.get(key);
  const [c, x] = mk(128, 128);
  const info = { warden: ["#5a3a1c", "#170f0c", "#ffc76b", "warden"], embercaller: ["#5a241c", "#160b11", "#ff9a4d", "embercaller"], nightblade: ["#163c3a", "#091014", "#6ff0c8", "nightblade"] }[cls] || ["#333", "#111", "#ccc", "warden"];
  x.fillStyle = "#0a0c12";
  x.beginPath();
  x.arc(64, 64, 62, 0, 7);
  x.fill();
  const g = x.createRadialGradient(48, 40, 4, 64, 64, 62);
  g.addColorStop(0, info[0]);
  g.addColorStop(1, info[1]);
  x.fillStyle = g;
  x.beginPath();
  x.arc(64, 64, 58, 0, 7);
  x.fill();
  x.save();
  x.translate(32, 32);
  x.scale(1, 1);
  const [mc, mx] = mk(64, 64);
  if (cls === "warden") {
    mx.save();
    mx.translate(0, 0);
    drawShield(mx, 32, 34, 1.75, info[2], "#3b2415", 12);
    drawFlame(mx, 32, 34, 0.75, "#fff1bf", "#ff9d3c");
    mx.restore();
  } else if (cls === "embercaller") {
    drawFlame(mx, 32, 36, 1.6, "#fff0b0", "#ff7b3a");
    mx.strokeStyle = info[2];
    mx.lineWidth = 2.6;
    mx.shadowColor = info[2];
    mx.shadowBlur = 8;
    mx.beginPath();
    mx.arc(32, 34, 24, 0.2, Math.PI * 1.35);
    mx.stroke();
  } else {
    mx.save();
    mx.translate(32, 32);
    mx.rotate(-0.7);
    glowFill(mx, info[2], 10, () => {
      mx.beginPath();
      mx.moveTo(0, -24);
      mx.lineTo(5, -12);
      mx.lineTo(3, 6);
      mx.lineTo(-3, 6);
      mx.lineTo(-5, -12);
      mx.closePath();
      mx.fill();
    });
    mx.fillStyle = "#27313e";
    mx.fillRect(-7, 6, 14, 3);
    mx.fillRect(-1.8, 9, 3.6, 11);
    mx.restore();
    mx.strokeStyle = "#b18cff";
    mx.lineWidth = 3;
    mx.shadowColor = "#b18cff";
    mx.shadowBlur = 8;
    mx.beginPath();
    mx.arc(32, 32, 20, -0.6, 3.2);
    mx.stroke();
  }
  x.drawImage(mc, 0, 0);
  x.restore();
  x.strokeStyle = "rgba(240,200,120,0.8)";
  x.lineWidth = 2.5;
  x.shadowColor = info[2];
  x.shadowBlur = 8;
  x.beginPath();
  x.arc(64, 64, 59, 0, 7);
  x.stroke();
  x.shadowBlur = 0;
  x.strokeStyle = "rgba(255,240,200,0.35)";
  x.lineWidth = 1;
  x.beginPath();
  x.arc(64, 64, 53, 0, 7);
  x.stroke();
  for (let i = 0;i < 12; i++) {
    const a = i * Math.PI / 6;
    x.beginPath();
    x.arc(64 + Math.cos(a) * 59, 64 + Math.sin(a) * 59, 1.8, 0, 7);
    x.fillStyle = "#ffe2a0";
    x.fill();
  }
  const u = c.toDataURL("image/png");
  cache.set(key, u);
  return u;
}
function itemIconURL(item, size = 64) {
  const rar = typeof item === "string" ? 0 : ["common", "uncommon", "rare", "epic", "legendary"].indexOf(item.rarity);
  const art = typeof item === "string" ? item : item.art;
  const key = "it:" + art + ":" + rar;
  if (cache.has(key))
    return cache.get(key);
  const [c, x] = mk(64, 64);
  const cols = [["#2b313c", "#11141b"], ["#1d3a2a", "#0c1410"], ["#1a2f4e", "#0b111c"], ["#2f1f4c", "#100b1a"], ["#4c2a13", "#180d08"]];
  const col = cols[Math.max(0, Math.min(4, rar))] || cols[0];
  iconBg(x, col[0], col[1], null);
  drawArt(x, art, rar);
  const u = c.toDataURL("image/png");
  cache.set(key, u);
  return u;
}
function potionIconURL() {
  const key = "potion";
  if (cache.has(key))
    return cache.get(key);
  const [c, x] = mk(64, 64);
  iconBg(x, "#3a1a1e", "#140b0e", "rgba(255,90,80,0.35)");
  const g = x.createRadialGradient(28, 36, 2, 32, 38, 18);
  g.addColorStop(0, "#ffd9b0");
  g.addColorStop(0.4, "#ff6a4d");
  g.addColorStop(1, "#8a1f2a");
  x.fillStyle = g;
  x.shadowColor = "#ff5a3c";
  x.shadowBlur = 12;
  x.beginPath();
  x.arc(32, 38, 15, 0, 7);
  x.fill();
  x.shadowBlur = 0;
  x.fillStyle = "#d9d2c0";
  x.fillRect(27, 15, 10, 9);
  roundRect(x, 25, 11, 14, 6, 2);
  x.fillStyle = "#9a7444";
  x.fill();
  x.fillStyle = "rgba(255,255,255,0.55)";
  x.beginPath();
  x.ellipse(26, 34, 3.4, 5.5, 0.5, 0, 7);
  x.fill();
  glowFill(x, "#fff1c0", 6, () => star(x, 46, 20, 4, 4));
  const u = c.toDataURL("image/png");
  cache.set(key, u);
  return u;
}

// client/src/render.js
var TAU = Math.PI * 2;
var SQ2 = Math.SQRT2;
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
var lerp = (a, b, t) => a + (b - a) * t;
var ease = (t) => t * t * (3 - 2 * t);
function mulberry322(a) {
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0;i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function hashNum(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function rr(g, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function ell(g, x, y, rx, ry) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
}
function poly(g, pts) {
  g.beginPath();
  for (let i = 0;i < pts.length; i++) {
    if (i === 0)
      g.moveTo(pts[i][0], pts[i][1]);
    else
      g.lineTo(pts[i][0], pts[i][1]);
  }
  g.closePath();
}
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops)
    gr.addColorStop(p, c);
  return gr;
}
function rad(g, x0, y0, r0, x1, y1, r1, stops) {
  const gr = g.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [p, c] of stops)
    gr.addColorStop(p, c);
  return gr;
}
function glowFill2(g, col, blur, fn) {
  g.save();
  g.fillStyle = col;
  g.shadowColor = col;
  g.shadowBlur = blur;
  fn(g);
  g.restore();
}
function starPath(g, cx, cy, r, spikes = 4, inner = 0.42) {
  g.beginPath();
  for (let i = 0;i < spikes * 2; i++) {
    const a = Math.PI / spikes * i - Math.PI / 2;
    const rr2 = i % 2 === 0 ? r : r * inner;
    const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2;
    if (i === 0)
      g.moveTo(x, y);
    else
      g.lineTo(x, y);
  }
  g.closePath();
}
function shadow(g, rx, ry, a = 0.42) {
  g.save();
  g.translate(0, 2);
  g.scale(1, ry / rx);
  g.fillStyle = rad(g, 0, 0, rx * 0.2, 0, 0, rx, [[0, `rgba(0,0,0,${a})`], [0.65, `rgba(0,0,0,${a * 0.55})`], [1, "rgba(0,0,0,0)"]]);
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}
function zName(id) {
  return { town: "Lanternrest", mirefen: "Mirefen", wolds: "Ashen Wolds", reach: "Cinder Reach", sanctum: "Gloam Sanctum" }[id] || id;
}
var imgCache = new Map;
function getImg(url) {
  if (imgCache.has(url))
    return imgCache.get(url);
  const im = new Image;
  im.src = url;
  imgCache.set(url, im);
  return im;
}
var RAR_COL = ["#c6ccd2", "#62d47c", "#56a8ff", "#bd7dff", "#ff9a3c"];
var RAR_GLOW = ["rgba(200,210,220,0.5)", "rgba(98,212,124,0.7)", "rgba(86,168,255,0.8)", "rgba(189,125,255,0.9)", "rgba(255,154,60,1)"];
var THEMES = {
  town: {
    out: "#070a0d",
    groundA: "#33432f",
    groundB: "#1f2c20",
    groundC: "#3e4f35",
    pathEdge: "#332d25",
    pathBase: "#7b6f5c",
    pathHi: "#a2957c",
    wall: "#4c473c",
    wallHi: "#857b67",
    wallOut: "#14120f",
    dark: "8,10,22",
    darkness: 0.4,
    haze: "rgba(36,28,52,0.22)",
    tint: "#ffbf66",
    particle: "motes",
    particleCols: ["#ffd98a", "#ffe9b8", "#ffb866"],
    horizon: "#1a1b2d"
  },
  mirefen: {
    out: "#050b0d",
    groundA: "#233d35",
    groundB: "#122522",
    groundC: "#2c4a3a",
    pathEdge: "#1d1d13",
    pathBase: "#514e35",
    pathHi: "#726c4a",
    wall: "#2d3f3a",
    wallHi: "#587568",
    wallOut: "#081010",
    dark: "3,12,18",
    darkness: 0.52,
    haze: "rgba(16,58,56,0.24)",
    tint: "#68e0c4",
    particle: "fireflies",
    particleCols: ["#8ff2d6", "#c8ffe9", "#5fe0b8"],
    horizon: "#0b1c1d"
  },
  wolds: {
    out: "#0b0706",
    groundA: "#4b3e2c",
    groundB: "#2a2218",
    groundC: "#5d4a32",
    pathEdge: "#2a2119",
    pathBase: "#705e46",
    pathHi: "#94805f",
    wall: "#403327",
    wallHi: "#6e5941",
    wallOut: "#120c08",
    dark: "16,8,9",
    darkness: 0.44,
    haze: "rgba(80,36,18,0.22)",
    tint: "#ffb066",
    particle: "embers",
    particleCols: ["#ffb066", "#ff7a3a", "#ffd28a"],
    horizon: "#21110c"
  },
  reach: {
    out: "#070405",
    groundA: "#30272a",
    groundB: "#171214",
    groundC: "#3d3033",
    pathEdge: "#1a1416",
    pathBase: "#453a3d",
    pathHi: "#65565a",
    wall: "#2d2528",
    wallHi: "#594a4e",
    wallOut: "#0c0708",
    dark: "14,5,5",
    darkness: 0.5,
    haze: "rgba(96,28,12,0.24)",
    tint: "#ff8a4a",
    particle: "embers",
    particleCols: ["#ff8a3a", "#ffc06a", "#ff5a2a"],
    horizon: "#1f0b08"
  },
  sanctum: {
    out: "#05040b",
    groundA: "#272243",
    groundB: "#131024",
    groundC: "#322b55",
    pathEdge: "#171226",
    pathBase: "#443b68",
    pathHi: "#665a94",
    wall: "#2c2748",
    wallHi: "#5d548a",
    wallOut: "#08060f",
    dark: "6,4,18",
    darkness: 0.55,
    haze: "rgba(40,24,80,0.28)",
    tint: "#b78bff",
    particle: "spores",
    particleCols: ["#c39bff", "#7ff0e0", "#ffe08c"],
    horizon: "#0d0a1e"
  }
};

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 1280;
    this.h = 720;
    this.dpr = 1;
    this.GS = 1.25;
    this.zoneId = "town";
    this.zone = getZone("town");
    this.theme = THEMES.town;
    this.ground = null;
    this.ox = 0;
    this.oy = 0;
    this.gw = 0;
    this.gh = 0;
    this.lightCanvas = document.createElement("canvas");
    this.cam = { x: 690, y: 560, zoom: 1.2 };
    this.time = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.particles = [];
    this.texts = [];
    this.fx = [];
    this.dynLights = [];
    this.ambient = [];
    this.titleBirds = [];
    this.flash = null;
    this.hitFlash = 0;
    this.bossFlash = 0;
    this.minimapBase = new Map;
    this.projTrailT = 0;
    this.zoneBannerT = 0;
    this.bossDieT = 0;
    this.camWorld = null;
    this.buildZone("town");
  }
  resize() {
    const w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.rebuildAmbient();
    this.lightCanvas.width = Math.max(2, Math.round(w * 0.5));
    this.lightCanvas.height = Math.max(2, Math.round(h * 0.5));
  }
  baseZoom() {
    return clamp(Math.min(this.w / 1380, this.h / 800) * 1.08, 0.82, 1.55);
  }
  buildZone(id) {
    this.zoneId = id;
    this.zone = getZone(id);
    this.theme = THEMES[this.zone.ambient] || THEMES.town;
    this.buildGround();
    this.rebuildAmbient();
    this.particles = [];
    this.fx = [];
    this.texts = [];
    this.dynLights = [];
    this.titleBirds = [];
    const rng = mulberry322(99);
    for (let i = 0;i < 7; i++)
      this.titleBirds.push({ x: rng() * 1600 - 400, y: 80 + rng() * 260, sp: 18 + rng() * 26, ph: rng() * 10, s: 0.7 + rng() * 0.5 });
  }
  P(x, y) {
    return [(x - y) * AX + this.ox, (x + y) * AY + this.oy];
  }
  wp(x, y) {
    const [sx, sy] = toScreen(x, y, this.cam.x, this.cam.y, this.cam.zoom, this.w, this.h);
    return [sx + this.shakeX, sy + this.shakeY];
  }
  screenToWorld(sx, sy) {
    return toWorld(sx, sy, this.cam.x, this.cam.y, this.cam.zoom, this.w, this.h);
  }
  buildGround() {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.ox = b.y1 * AX + 170;
    this.oy = 130;
    const wW = Math.ceil((b.x1 + b.y1) * AX + 460);
    const wH = Math.ceil((b.x1 + b.y1) * AY + 360);
    this.gw = wW;
    this.gh = wH;
    const c = document.createElement("canvas");
    c.width = Math.ceil(wW * this.GS);
    c.height = Math.ceil(wH * this.GS);
    const g = c.getContext("2d");
    g.scale(this.GS, this.GS);
    g.fillStyle = th.out;
    g.fillRect(0, 0, wW, wH);
    const rng = mulberry322(z.seed || 1234);
    g.save();
    g.transform(AX, AY, -AX, AY, this.ox, this.oy);
    const paint = { town: this.paintTown, mirefen: this.paintMirefen, wolds: this.paintWolds, reach: this.paintReach, sanctum: this.paintSanctum }[z.ambient] || this.paintTown;
    paint.call(this, g, rng);
    g.restore();
    g.fillStyle = rad(g, wW * 0.5, wH * 0.52, Math.min(wW, wH) * 0.32, wW * 0.5, wH * 0.52, Math.max(wW, wH) * 0.72, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]);
    g.fillRect(0, 0, wW, wH);
    this.ground = c;
  }
  gLand(g, th, b) {
    const ex = 78;
    rr(g, b.x0 - ex, b.y0 - ex, b.x1 - b.x0 + ex * 2, b.y1 - b.y0 + ex * 2, 70);
    g.fillStyle = lin(g, b.x0, b.y0, b.x1, b.y1, [[0, th.groundA], [0.5, th.groundB], [1, th.groundA]]);
    g.fill();
    g.save();
    rr(g, b.x0 - ex, b.y0 - ex, b.x1 - b.x0 + ex * 2, b.y1 - b.y0 + ex * 2, 70);
    g.clip();
    const rng = mulberry322(b.x1 * 3 + b.y0 | 0);
    for (let i = 0;i < 70; i++) {
      const x = lerp(b.x0 - ex, b.x1 + ex, rng()), y = lerp(b.y0 - ex, b.y1 + ex, rng());
      const r = 70 + rng() * 190;
      g.fillStyle = rad(g, x, y, 0, x, y, r, [[0, rng() < 0.5 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.045)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  gPath(g, path, th, rng, style = 0) {
    const pts = path.pts;
    const drawLine = (w, col, alpha = 1) => {
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      for (let i = 0;i < pts.length; i++) {
        if (i === 0)
          g.moveTo(pts[i][0], pts[i][1]);
        else
          g.lineTo(pts[i][0], pts[i][1]);
      }
      g.stroke();
      g.restore();
    };
    drawLine(path.width + 12, th.pathEdge, 0.9);
    drawLine(path.width, th.pathBase, 1);
    drawLine(path.width * 0.55, th.pathHi, 0.32);
    drawLine(path.width * 0.16, th.pathHi, 0.18);
    const n = Math.floor(path.width * 0.55);
    for (let i = 0;i < n; i++) {
      const seg = Math.floor(rng() * (pts.length - 1));
      const t = rng();
      const x = lerp(pts[seg][0], pts[seg + 1][0], t) + (rng() - 0.5) * path.width * 0.82;
      const y = lerp(pts[seg][1], pts[seg + 1][1], t) + (rng() - 0.5) * path.width * 0.82;
      const r = 1.6 + rng() * (style === 0 ? 4.2 : 2.2);
      g.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.22)" : "rgba(255,240,200,0.12)";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      if (style === 0 && rng() < 0.6) {
        g.strokeStyle = "rgba(20,16,12,0.35)";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(x, y, r + 0.5, 0, TAU);
        g.stroke();
      }
    }
  }
  gCamps(g, rng, th, dirtCol = "rgba(18,14,8,0.45)") {
    for (const c of this.zone.camps || []) {
      const r = c.radius * 0.9;
      g.fillStyle = rad(g, c.x, c.y, r * 0.15, c.x, c.y, r, [[0, dirtCol], [0.7, dirtCol.replace(/[\d.]+\)$/, "0.22)")], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(c.x, c.y, r, 0, TAU);
      g.fill();
      for (let i = 0;i < 16; i++) {
        const a = rng() * TAU, rr2 = r * (0.35 + rng() * 0.6);
        const x = c.x + Math.cos(a) * rr2, y = c.y + Math.sin(a) * rr2;
        g.strokeStyle = "rgba(0,0,0,0.22)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rng() - 0.5) * 16, y + (rng() - 0.5) * 16);
        g.stroke();
      }
      for (let i = 0;i < 10; i++) {
        const a = i / 10 * TAU + rng() * 0.3;
        const x = c.x + Math.cos(a) * (r * 0.78), y = c.y + Math.sin(a) * (r * 0.78);
        g.fillStyle = "rgba(0,0,0,0.35)";
        g.beginPath();
        g.arc(x + 2, y + 3, 5 + rng() * 3, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(120,115,100,0.5)";
        g.beginPath();
        g.arc(x, y, 4 + rng() * 2.5, 0, TAU);
        g.fill();
      }
    }
  }
  gBorder(g, th, b, kind = 0) {
    const { x0, y0, x1, y1 } = b;
    const eg = 130;
    g.fillStyle = lin(g, x0, y0, x0 + eg, y0, [[0, "rgba(0,0,0,0.55)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(x0 - 20, y0 - 20, eg + 20, y1 - y0 + 40);
    g.fillStyle = lin(g, x1, y1, x1 - eg, y1, [[0, "rgba(0,0,0,0.55)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(x1 - eg, y0 - 20, eg + 20, y1 - y0 + 40);
    g.fillStyle = lin(g, x0, y0, x0, y0 + eg, [[0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(x0 - 20, y0 - 20, x1 - x0 + 40, eg + 20);
    g.fillStyle = lin(g, x1, y1, x1, y1 - eg, [[0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(x0 - 20, y1 - eg, x1 - x0 + 40, eg + 20);
    const wallPath = (inset) => {
      rr(g, x0 - 26 + inset, y0 - 26 + inset, x1 - x0 + 52 - inset * 2, y1 - y0 + 52 - inset * 2, 46);
    };
    g.save();
    wallPath(0);
    g.strokeStyle = th.wallOut;
    g.lineWidth = 40;
    g.stroke();
    wallPath(0);
    g.strokeStyle = th.wall;
    g.lineWidth = 28;
    g.stroke();
    wallPath(2);
    g.strokeStyle = th.wallHi;
    g.lineWidth = 4;
    g.globalAlpha = 0.55;
    g.stroke();
    g.restore();
    if (kind !== 2) {
      g.save();
      g.strokeStyle = "rgba(0,0,0,0.3)";
      g.lineWidth = 2;
      const step = 46;
      for (let x = x0;x <= x1; x += step) {
        g.beginPath();
        g.moveTo(x, y0 - 36);
        g.lineTo(x, y0 - 14);
        g.stroke();
        g.beginPath();
        g.moveTo(x, y1 + 14);
        g.lineTo(x, y1 + 36);
        g.stroke();
      }
      for (let y = y0;y <= y1; y += step) {
        g.beginPath();
        g.moveTo(x0 - 36, y);
        g.lineTo(x0 - 14, y);
        g.stroke();
        g.beginPath();
        g.moveTo(x1 + 14, y);
        g.lineTo(x1 + 36, y);
        g.stroke();
      }
      g.restore();
    }
    for (const [cx, cy] of [[x0 - 26, y0 - 26], [x1 + 26, y0 - 26], [x1 + 26, y1 + 26], [x0 - 26, y1 + 26]]) {
      g.fillStyle = th.wallOut;
      g.beginPath();
      g.arc(cx, cy + 4, 24, 0, TAU);
      g.fill();
      g.fillStyle = th.wall;
      g.beginPath();
      g.arc(cx, cy, 20, 0, TAU);
      g.fill();
      g.fillStyle = th.wallHi;
      g.beginPath();
      g.arc(cx - 3, cy - 4, 13, 0, TAU);
      g.fill();
    }
  }
  groundTufts(g, rng, b, count, cols, size = 1) {
    for (let i = 0;i < count; i++) {
      const x = lerp(b.x0 + 14, b.x1 - 14, rng()), y = lerp(b.y0 + 14, b.y1 - 14, rng());
      const c = cols[Math.floor(rng() * cols.length)];
      g.strokeStyle = c;
      g.lineWidth = 1.8 + rng() * 1.2;
      g.lineCap = "round";
      for (let k = 0;k < 4; k++) {
        const a = -0.9 - rng() * 1.2, len = (6 + rng() * 9) * size;
        g.beginPath();
        g.moveTo(x + (k - 1.5) * 3, y);
        g.quadraticCurveTo(x + (k - 1.5) * 3 + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.6, x + (k - 1.5) * 3 + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
    }
  }
  paintTown(g, rng) {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.gLand(g, th, b);
    for (let i = 0;i < 26; i++) {
      const x = lerp(b.x0 + 40, b.x1 - 40, rng()), y = lerp(b.y0 + 40, b.y1 - 40, rng());
      const r = 40 + rng() * 90;
      g.fillStyle = rad(g, x, y, 0, x, y, r, [[0, i % 3 === 0 ? "rgba(108,140,70,0.2)" : "rgba(20,36,20,0.25)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    const pl = z.plaza;
    g.save();
    ell(g, pl.x, pl.y, pl.rx + 16, pl.ry + 16);
    g.fillStyle = "#3a342b";
    g.fill();
    ell(g, pl.x, pl.y, pl.rx, pl.ry);
    g.fillStyle = rad(g, pl.x - 60, pl.y - 60, 20, pl.x, pl.y, pl.rx, [[0, "#a2947e"], [0.6, "#877a66"], [1, "#5f5648"]]);
    g.fill();
    for (const k of [0.88, 0.7, 0.52, 0.34]) {
      ell(g, pl.x, pl.y, pl.rx * k, pl.ry * k);
      g.strokeStyle = "rgba(38,32,26,0.5)";
      g.lineWidth = 5;
      g.stroke();
      ell(g, pl.x, pl.y, pl.rx * k, pl.ry * k);
      g.strokeStyle = "rgba(230,205,150,0.2)";
      g.lineWidth = 1.5;
      g.stroke();
    }
    for (let i = 0;i < 28; i++) {
      const a = i / 28 * TAU;
      g.strokeStyle = "rgba(36,30,24,0.38)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(pl.x + Math.cos(a) * pl.rx * 0.34, pl.y + Math.sin(a) * pl.ry * 0.34);
      g.lineTo(pl.x + Math.cos(a) * pl.rx * 0.88, pl.y + Math.sin(a) * pl.ry * 0.88);
      g.stroke();
    }
    g.save();
    g.translate(pl.x, pl.y);
    for (let i = 0;i < 16; i++) {
      g.save();
      g.rotate(i / 16 * TAU);
      g.fillStyle = i % 2 === 0 ? "rgba(232,188,108,0.5)" : "rgba(120,80,42,0.42)";
      g.beginPath();
      g.moveTo(0, -22);
      g.lineTo(44, -8);
      g.lineTo(22, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    ell(g, 0, 0, 36, 36);
    g.fillStyle = "#3b3024";
    g.fill();
    ell(g, 0, 0, 30, 30);
    g.strokeStyle = "#e6b95c";
    g.lineWidth = 4;
    g.stroke();
    ell(g, 0, 0, 16, 16);
    g.fillStyle = "#ffcf7a";
    g.fill();
    g.restore();
    for (let i = 0;i < 420; i++) {
      const a = rng() * TAU, rr2 = Math.sqrt(rng());
      const x = pl.x + Math.cos(a) * pl.rx * rr2 * 0.95, y = pl.y + Math.sin(a) * pl.ry * rr2 * 0.95;
      g.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.14)" : "rgba(255,240,205,0.1)";
      g.beginPath();
      g.arc(x, y, 2 + rng() * 5, 0, TAU);
      g.fill();
    }
    g.restore();
    for (const p of z.paths)
      this.gPath(g, p, th, rng, 0);
    for (let r = 0;r < 3; r++) {
      const yy = 745 + r * 24;
      g.strokeStyle = "rgba(38,26,16,0.5)";
      g.lineWidth = 12;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(285, yy);
      g.quadraticCurveTo(380, yy + 8, 465, yy + 2);
      g.stroke();
      for (let x = 295;x < 460; x += 17) {
        g.fillStyle = ["#d98a5a", "#e8c069", "#c46a7a", "#9ac06a"][Math.floor(rng() * 4)];
        g.beginPath();
        g.arc(x + rng() * 5, yy + (rng() - 0.5) * 6, 3 + rng() * 2.5, 0, TAU);
        g.fill();
      }
    }
    for (let i = 0;i < 260; i++) {
      const x = lerp(b.x0 + 30, b.x1 - 30, rng()), y = lerp(b.y0 + 30, b.y1 - 30, rng());
      const dpx = (x - pl.x) / pl.rx, dpy = (y - pl.y) / pl.ry;
      if (dpx * dpx + dpy * dpy < 1.05)
        continue;
      let onPath = false;
      for (const p of z.paths)
        for (let k = 0;k < p.pts.length - 1; k++)
          if (distToSegment(x, y, p.pts[k][0], p.pts[k][1], p.pts[k + 1][0], p.pts[k + 1][1]) < p.width * 0.48) {
            onPath = true;
            break;
          }
      if (onPath)
        continue;
      if (rng() < 0.55) {
        g.fillStyle = ["#e8c069", "#d97a6a", "#b9d47a", "#e6e0d0", "#c48ad9"][Math.floor(rng() * 5)];
        g.beginPath();
        g.arc(x, y, 2.6 + rng() * 3, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(0,0,0,0.2)";
        g.beginPath();
        g.arc(x + 2, y + 2, 2.2 + rng() * 2, 0, TAU);
        g.fill();
      } else {
        g.strokeStyle = rng() < 0.5 ? "#4d6b3c" : "#3a5630";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 4, y - 8, x + 7, y - 12);
        g.stroke();
        g.beginPath();
        g.moveTo(x + 2, y);
        g.quadraticCurveTo(x - 2, y - 7, x - 5, y - 10);
        g.stroke();
      }
    }
    g.save();
    g.strokeStyle = "#24371f";
    g.lineWidth = 18;
    g.setLineDash([62, 16]);
    g.lineCap = "round";
    g.strokeRect(b.x0 + 8, b.y0 + 8, b.x1 - b.x0 - 16, b.y1 - b.y0 - 16);
    g.strokeStyle = "rgba(96,134,64,0.5)";
    g.lineWidth = 8;
    g.setLineDash([52, 26]);
    g.strokeRect(b.x0 + 8, b.y0 + 8, b.x1 - b.x0 - 16, b.y1 - b.y0 - 16);
    g.restore();
    this.gBorder(g, th, b, 0);
    for (const gt of z.gates) {
      g.fillStyle = rad(g, gt.x, gt.y, 10, gt.x, gt.y, 95, [[0, "rgba(120,220,205,0.4)"], [0.6, "rgba(60,110,100,0.2)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(gt.x, gt.y, 95, 0, TAU);
      g.fill();
    }
  }
  paintMirefen(g, rng) {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.gLand(g, th, b);
    for (let i = 0;i < 36; i++) {
      const x = lerp(b.x0 + 40, b.x1 - 40, rng()), y = lerp(b.y0 + 40, b.y1 - 40, rng());
      const r = 40 + rng() * 110;
      g.fillStyle = rad(g, x, y, 0, x, y, r, [[0, rng() < 0.5 ? "rgba(86,140,104,0.18)" : "rgba(8,20,16,0.3)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    const pools = [
      [330, 560, 150, 100],
      [700, 520, 130, 86],
      [1110, 890, 170, 100],
      [1230, 420, 120, 84],
      [880, 150, 150, 80],
      [220, 250, 110, 72],
      [1420, 900, 110, 86],
      [610, 1060, 120, 64],
      [1040, 610, 84, 56]
    ];
    for (const [px, py, rx, ry] of pools) {
      let near = false;
      for (const p of z.paths)
        for (let k = 0;k < p.pts.length - 1; k++)
          if (distToSegment(px, py, p.pts[k][0], p.pts[k][1], p.pts[k + 1][0], p.pts[k + 1][1]) < p.width) {
            near = true;
            break;
          }
      g.fillStyle = "rgba(22,26,16,0.55)";
      ell(g, px, py, rx + 18, ry + 14);
      g.fill();
      g.fillStyle = rad(g, px - rx * 0.2, py - ry * 0.2, 4, px, py, rx, [[0, "#1d5a55"], [0.55, "#123f40"], [1, "#0a2628"]]);
      ell(g, px, py, rx, ry);
      g.fill();
      g.strokeStyle = "rgba(110,220,190,0.22)";
      g.lineWidth = 3;
      ell(g, px, py, rx - 4, ry - 4);
      g.stroke();
      for (let k = 0;k < 3; k++) {
        g.strokeStyle = "rgba(150,235,215,0.16)";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(px + (rng() - 0.5) * rx * 0.6, py + (rng() - 0.5) * ry * 0.4, rx * (0.2 + rng() * 0.25), ry * (0.12 + rng() * 0.16), 0, rng() * 2, 2.4 + rng() * 1.6);
        g.stroke();
      }
      for (let k = 0;k < 14; k++) {
        const a = rng() * TAU;
        g.fillStyle = "rgba(70,110,70,0.45)";
        g.beginPath();
        g.arc(px + Math.cos(a) * rx * (0.98 + rng() * 0.1), py + Math.sin(a) * ry * (0.98 + rng() * 0.1), 3 + rng() * 5, 0, TAU);
        g.fill();
      }
    }
    for (const p of z.paths)
      this.gPath(g, p, th, rng, 1);
    this.gCamps(g, rng, th, "rgba(14,16,8,0.55)");
    this.groundTufts(g, rng, b, 260, ["#3f6a4c", "#2d533e", "#56855a", "#3a5c48"], 1.1);
    for (let i = 0;i < 160; i++) {
      const x = lerp(b.x0 + 20, b.x1 - 20, rng()), y = lerp(b.y0 + 20, b.y1 - 20, rng());
      g.fillStyle = rng() < 0.5 ? "rgba(120,230,200,0.22)" : "rgba(170,255,220,0.14)";
      g.beginPath();
      g.arc(x, y, 1.5 + rng() * 2.5, 0, TAU);
      g.fill();
    }
    for (const gt of z.gates) {
      g.fillStyle = rad(g, gt.x, gt.y, 10, gt.x, gt.y, 90, [[0, "rgba(255,190,100,0.34)"], [0.6, "rgba(90,120,90,0.16)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(gt.x, gt.y, 90, 0, TAU);
      g.fill();
    }
    this.gBorder(g, th, b, 1);
  }
  paintWolds(g, rng) {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.gLand(g, th, b);
    for (let i = 0;i < 44; i++) {
      const x = lerp(b.x0 + 30, b.x1 - 30, rng()), y = lerp(b.y0 + 30, b.y1 - 30, rng());
      const r = 50 + rng() * 130;
      g.fillStyle = rad(g, x, y, 0, x, y, r, [[0, rng() < 0.45 ? "rgba(22,16,10,0.35)" : rng() < 0.5 ? "rgba(160,128,80,0.14)" : "rgba(70,90,40,0.14)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    const fields = [[560, 380, 220, 140, -0.25], [1220, 880, 240, 150, 0.35], [980, 220, 190, 120, 0.1], [420, 860, 180, 120, -0.5]];
    for (const [fx, fy, fw, fh, rot] of fields) {
      g.save();
      g.translate(fx, fy);
      g.rotate(rot);
      for (let i = -8;i <= 8; i++) {
        const yy = i / 8 * fh;
        g.strokeStyle = i % 2 === 0 ? "rgba(22,15,10,0.45)" : "rgba(190,150,92,0.16)";
        g.lineWidth = 9;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(-fw, yy);
        g.quadraticCurveTo(0, yy + 18, fw, yy);
        g.stroke();
      }
      g.restore();
    }
    for (const p of z.paths)
      this.gPath(g, p, th, rng, 1);
    this.gCamps(g, rng, th, "rgba(16,10,6,0.55)");
    this.groundTufts(g, rng, b, 300, ["#8a7446", "#6a5a38", "#a58a52", "#5a5632"], 1.2);
    for (let i = 0;i < 260; i++) {
      const x = lerp(b.x0 + 20, b.x1 - 20, rng()), y = lerp(b.y0 + 20, b.y1 - 20, rng());
      g.fillStyle = rng() < 0.82 ? "rgba(20,14,10,0.28)" : "rgba(255,140,60,0.5)";
      g.beginPath();
      g.arc(x, y, 1.2 + rng() * 2.6, 0, TAU);
      g.fill();
    }
    for (const gt of z.gates) {
      g.fillStyle = rad(g, gt.x, gt.y, 10, gt.x, gt.y, 90, [[0, "rgba(255,170,90,0.3)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(gt.x, gt.y, 90, 0, TAU);
      g.fill();
    }
    this.gBorder(g, th, b, 1);
  }
  paintReach(g, rng) {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.gLand(g, th, b);
    for (let i = 0;i < 36; i++) {
      const x = lerp(b.x0 + 30, b.x1 - 30, rng()), y = lerp(b.y0 + 30, b.y1 - 30, rng());
      const r = 46 + rng() * 130;
      g.fillStyle = rad(g, x, y, 0, x, y, r, [[0, rng() < 0.5 ? "rgba(90,60,60,0.16)" : "rgba(0,0,0,0.32)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    const crack = (sx, sy, len, hue = 0) => {
      let x = sx, y = sy, a = rng() * TAU;
      const pts = [[x, y]];
      const n = 6 + Math.floor(rng() * 6);
      for (let i = 0;i < n; i++) {
        a += (rng() - 0.5) * 1.2;
        const st = len / n * (0.6 + rng() * 0.8);
        x += Math.cos(a) * st;
        y += Math.sin(a) * st;
        pts.push([x, y]);
      }
      const stroke = (w, col, blur, alpha = 1) => {
        g.save();
        g.globalAlpha = alpha;
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.shadowColor = "#ff6a2a";
        g.shadowBlur = blur;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1;i < pts.length; i++)
          g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
        g.restore();
      };
      stroke(22, "rgba(255,110,40,0.14)", 26);
      stroke(11, "rgba(255,120,40,0.5)", 16);
      stroke(4.2, "#ff9a4a", 10);
      stroke(1.6, "#ffe0a0", 6);
      for (let k = 1;k < pts.length - 1; k++)
        if (rng() < 0.5) {
          let bx = pts[k][0], by = pts[k][1], ba = rng() * TAU;
          g.save();
          g.strokeStyle = "rgba(255,140,60,0.6)";
          g.shadowColor = "#ff7a2a";
          g.shadowBlur = 8;
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(bx, by);
          for (let j = 0;j < 3; j++) {
            ba += (rng() - 0.5) * 1.4;
            bx += Math.cos(ba) * 18;
            by += Math.sin(ba) * 18;
            g.lineTo(bx, by);
          }
          g.stroke();
          g.restore();
        }
    };
    for (let i = 0;i < 11; i++) {
      const x = lerp(b.x0 + 90, b.x1 - 90, rng()), y = lerp(b.y0 + 90, b.y1 - 90, rng());
      let onPath = false;
      for (const p of z.paths)
        for (let k = 0;k < p.pts.length - 1; k++)
          if (distToSegment(x, y, p.pts[k][0], p.pts[k][1], p.pts[k + 1][0], p.pts[k + 1][1]) < p.width) {
            onPath = true;
            break;
          }
      if (onPath)
        continue;
      crack(x, y, 160 + rng() * 180);
    }
    for (let i = 0;i < 120; i++) {
      const x = lerp(b.x0 + 20, b.x1 - 20, rng()), y = lerp(b.y0 + 20, b.y1 - 20, rng());
      g.save();
      g.translate(x, y);
      g.rotate(rng() * TAU);
      g.fillStyle = rng() < 0.5 ? "rgba(10,8,12,0.4)" : "rgba(90,70,100,0.22)";
      g.beginPath();
      g.moveTo(-8, 0);
      g.lineTo(0, -4 - rng() * 4);
      g.lineTo(8, 0);
      g.lineTo(2, 5);
      g.closePath();
      g.fill();
      g.restore();
    }
    for (const p of z.paths)
      this.gPath(g, p, th, rng, 1);
    this.gCamps(g, rng, th, "rgba(10,6,6,0.6)");
    this.groundTufts(g, rng, b, 150, ["#5a4a44", "#3f3330", "#6a554a"], 0.9);
    for (const gt of z.gates) {
      g.fillStyle = rad(g, gt.x, gt.y, 10, gt.x, gt.y, 90, [[0, "rgba(255,130,80,0.32)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(gt.x, gt.y, 90, 0, TAU);
      g.fill();
    }
    this.gBorder(g, th, b, 1);
  }
  paintSanctum(g, rng) {
    const z = this.zone, th = this.theme, b = z.bounds;
    this.gLand(g, th, b);
    const bx = z.bossSpawn[0], by = z.bossSpawn[1];
    const root = (x0, y0, ang, len, w0) => {
      let x = x0, y = y0, a = ang;
      const pts = [[x, y]];
      const n = 10;
      for (let i = 0;i < n; i++) {
        a += (rng() - 0.5) * 0.6;
        x += Math.cos(a) * len / n;
        y += Math.sin(a) * len / n;
        pts.push([x, y]);
      }
      const stroke = (w, col, blur, alpha = 1) => {
        g.save();
        g.globalAlpha = alpha;
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.shadowColor = "#8a6aff";
        g.shadowBlur = blur;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1;i < pts.length; i++)
          g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
        g.restore();
      };
      stroke(w0 + 12, "rgba(10,8,18,0.6)", 0, 0.8);
      stroke(w0, "#211b33", 0);
      stroke(w0 * 0.55, "#332a4e", 0);
      stroke(Math.max(1.4, w0 * 0.2), "rgba(140,110,255,0.55)", 10);
      stroke(1.2, "rgba(170,255,235,0.55)", 6);
    };
    for (let i = 0;i < 10; i++)
      root(bx, by, i / 10 * TAU + rng() * 0.3, 420 + rng() * 260, 15 + rng() * 12);
    for (const [r, a, w] of [[155, 0.5, 5], [250, 0.32, 3], [350, 0.26, 4], [450, 0.18, 3]]) {
      g.save();
      ell(g, bx, by, r, r);
      g.strokeStyle = `rgba(150,120,255,${a})`;
      g.lineWidth = w;
      g.shadowColor = "#8a6aff";
      g.shadowBlur = 14;
      g.stroke();
      ell(g, bx, by, r - 12, r - 12);
      g.strokeStyle = `rgba(120,240,220,${a * 0.5})`;
      g.lineWidth = 1.6;
      g.shadowBlur = 6;
      g.stroke();
      g.restore();
      const ticks = Math.floor(r / 9);
      for (let i = 0;i < ticks; i++) {
        const an = i / ticks * TAU + r * 0.01;
        const x = bx + Math.cos(an) * r, y = by + Math.sin(an) * r;
        g.save();
        g.translate(x, y);
        g.rotate(an);
        g.fillStyle = `rgba(200,170,255,${a * 1.1})`;
        if (i % 3 === 0) {
          g.fillRect(-2, -7, 4, 14);
        } else {
          g.beginPath();
          g.arc(0, 0, 2.4, 0, TAU);
          g.fill();
        }
        g.restore();
      }
    }
    g.save();
    g.translate(bx, by);
    for (let k = 0;k < 3; k++) {
      g.save();
      g.rotate(k * Math.PI / 3);
      g.strokeStyle = "rgba(160,130,255,0.22)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-240, 0);
      g.lineTo(240, 0);
      g.stroke();
      g.restore();
    }
    g.restore();
    for (let i = 0;i < 40; i++) {
      const x = lerp(b.x0 + 20, b.x1 - 20, rng()), y = lerp(b.y0 + 20, b.y1 - 20, rng());
      g.save();
      g.translate(x, y);
      g.rotate(Math.round(rng() * 4) * Math.PI / 2);
      g.strokeStyle = "rgba(0,0,0,0.22)";
      g.lineWidth = 2.4;
      g.strokeRect(-30 - rng() * 30, -22 - rng() * 20, 60 + rng() * 40, 44 + rng() * 30);
      g.restore();
    }
    for (const p of z.paths)
      this.gPath(g, p, th, rng, 1);
    for (let i = 0;i < 16; i++) {
      let x = lerp(b.x0 + 40, b.x1 - 40, rng()), y = lerp(b.y0 + 40, b.y1 - 40, rng()), an = rng() * TAU;
      g.save();
      g.strokeStyle = i % 3 === 0 ? "rgba(120,240,220,0.4)" : "rgba(150,110,255,0.45)";
      g.shadowColor = i % 3 === 0 ? "#6ff0e0" : "#9a6aff";
      g.shadowBlur = 10;
      g.lineWidth = 2.2;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0;k < 5; k++) {
        an += (rng() - 0.5) * 1.6;
        x += Math.cos(an) * (26 + rng() * 30);
        y += Math.sin(an) * (26 + rng() * 30);
        g.lineTo(x, y);
      }
      g.stroke();
      g.restore();
    }
    for (let i = 0;i < 220; i++) {
      const x = lerp(b.x0 + 20, b.x1 - 20, rng()), y = lerp(b.y0 + 20, b.y1 - 20, rng());
      g.fillStyle = rng() < 0.5 ? "rgba(150,110,255,0.2)" : "rgba(110,240,220,0.16)";
      g.beginPath();
      g.arc(x, y, 1.4 + rng() * 3, 0, TAU);
      g.fill();
    }
    for (const gt of z.gates) {
      g.fillStyle = rad(g, gt.x, gt.y, 10, gt.x, gt.y, 95, [[0, "rgba(185,140,255,0.35)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(gt.x, gt.y, 95, 0, TAU);
      g.fill();
    }
    this.gBorder(g, th, b, 2);
  }
  rebuildAmbient() {
    const th = this.theme;
    const count = th.particle === "motes" ? 46 : th.particle === "fireflies" ? 40 : th.particle === "embers" ? 56 : 42;
    const rng = mulberry322(77 + this.zoneId.length * 13);
    this.ambient = [];
    for (let i = 0;i < count; i++) {
      this.ambient.push({
        x: rng() * this.w,
        y: rng() * this.h,
        vx: (rng() - 0.5) * (th.particle === "embers" ? 14 : 10),
        vy: th.particle === "embers" ? -(12 + rng() * 24) : (rng() - 0.5) * 8,
        r: th.particle === "spores" ? 1.2 + rng() * 2.2 : th.particle === "motes" ? 1 + rng() * 1.8 : 1.2 + rng() * 2.2,
        ph: rng() * TAU,
        sp: 0.6 + rng() * 1.6,
        col: th.particleCols[Math.floor(rng() * th.particleCols.length)],
        a: 0.35 + rng() * 0.6
      });
    }
  }
  addShake(amt) {
    this.shake = Math.min(26, Math.max(this.shake, amt));
  }
  addFlash(col, a, dur = 0.3) {
    this.flash = { col, a, t: 0, dur };
  }
  addLight(x, y, r, col, i = 1, dur = 0.5) {
    this.dynLights.push({ x, y, r, col, i, age: 0, dur });
  }
  addParticles(x, y, n, o = {}) {
    for (let i = 0;i < n; i++) {
      const ang = o.ang !== undefined ? o.ang + (Math.random() - 0.5) * (o.spread ?? 0.9) : Math.random() * TAU;
      const sp = lerp(o.spMin ?? 20, o.spMax ?? 120, Math.random());
      const jit = o.jitter ?? 4;
      const life = lerp(o.lifeMin ?? 0.35, o.lifeMax ?? 0.8, Math.random());
      this.particles.push({
        x: x + (Math.random() - 0.5) * jit * 2,
        y: y + (Math.random() - 0.5) * jit * 2,
        vx: Math.cos(ang) * sp + (o.vx ?? 0),
        vy: Math.sin(ang) * sp + (o.vy ?? 0),
        age: 0,
        life,
        size: lerp(o.sizeMin ?? 1.6, o.sizeMax ?? 4, Math.random()),
        col: Array.isArray(o.col) ? o.col[Math.floor(Math.random() * o.col.length)] : o.col || "#ffcf7a",
        kind: o.kind || "dot",
        grav: o.grav ?? 0,
        drag: o.drag ?? 0.9,
        add: o.add !== false,
        shrink: o.shrink ?? true,
        a: o.a ?? 1,
        spin: Math.random() * TAU,
        vspin: (Math.random() - 0.5) * 8,
        glow: o.glow ?? false
      });
      if (this.particles.length > 900)
        this.particles.shift();
    }
  }
  addText(x, y, text, col = "#fff1d6", o = {}) {
    this.texts.push({
      x,
      y: y + (o.dy ?? 0),
      text,
      col,
      age: 0,
      dur: o.dur ?? 1,
      size: o.size ?? 16,
      vy: o.vy ?? -48,
      vx: o.vx ?? (Math.random() - 0.5) * 22,
      crit: !!o.crit,
      big: !!o.big,
      shadow: o.shadow ?? true,
      delay: o.delay ?? 0
    });
    if (this.texts.length > 90)
      this.texts.shift();
  }
  addFx(e) {
    if (!e || !e.ty)
      return;
    const ty = e.ty;
    const x = e.x ?? 0, y = e.y ?? 0;
    const col = e.col || "#ffcf7a";
    const rnd = Math.random;
    const S = (o, d) => {
      this.fx.push({ e, age: 0, dur: d, seed: rnd() * 100 });
    };
    switch (ty) {
      case "hit": {
        const kPlayer = e.k === "p";
        const tc = e.col || (kPlayer ? "#ff6f5e" : e.crit ? "#ffe08a" : "#fff1d6");
        this.addText(x, y - 8, String(e.amt ?? 0), tc, { size: e.crit ? 27 : e.dot ? 13 : kPlayer ? 17 : 16, crit: e.crit, big: e.crit, vy: e.crit ? -74 : -48, dur: e.crit ? 1.15 : 0.92 });
        this.addParticles(x, y + 14, e.crit ? 10 : 4, { col: [tc, "#ffb86a", "#ffffff"], spMin: 40, spMax: e.crit ? 190 : 110, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 1.2, sizeMax: e.crit ? 3.6 : 2.4, kind: "spark", grav: 90, glow: e.crit });
        if (e.crit) {
          S({}, 0.24);
          this.addLight(x, y, 150, "#ffd98a", 0.8, 0.25);
        }
        break;
      }
      case "heal":
        this.addText(x, y - 36, `+${e.amt ?? 0}`, "#8df2a3", { size: 17, dur: 1.05 });
        this.addParticles(x, y, 12, { col: ["#9bf2a8", "#e2ffd9", "#62d47c"], spMin: 14, spMax: 52, vy: -44, lifeMin: 0.5, lifeMax: 0.95, sizeMin: 1.6, sizeMax: 3, kind: "sparkle", grav: -30 });
        this.addLight(x, y, 120, "#7ee08e", 0.6, 0.5);
        break;
      case "shieldHit":
        this.addText(x, y - 10, `-${e.amt ?? 0}`, "#8fc8ff", { size: 14, dur: 0.85 });
        this.addParticles(x, y + 10, 5, { col: ["#8fc8ff", "#d6ecff"], spMin: 30, spMax: 110, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 1.4, sizeMax: 2.6, kind: "spark" });
        break;
      case "evade":
      case "immune":
        this.addText(x, y, e.text || (ty === "immune" ? "Immune" : "Evaded"), ty === "immune" ? "#b8c0cc" : "#d8ffe9", { size: 14, dur: 0.8, vy: -36, vx: 0 });
        break;
      case "slash":
      case "mSlash": {
        S(e, ty === "mSlash" ? 0.3 : 0.26);
        if (ty === "mSlash")
          this.addLight(x, y, 110, col, 0.45, 0.25);
        this.addParticles(x + Math.cos(e.d || 0) * (e.range || 70), y + Math.sin(e.d || 0) * (e.range || 70), 4, { col: [col, "#ffffff"], spMin: 30, spMax: 110, ang: e.d || 0, spread: (e.arc || 2) * 1.2, lifeMin: 0.15, lifeMax: 0.34, sizeMin: 1.2, sizeMax: 2.8, kind: "spark", glow: true });
        break;
      }
      case "fan":
        S(e, 0.34);
        break;
      case "cleave":
        S(e, 0.34);
        break;
      case "nova":
        S(e, 0.56);
        this.addShake(ty === "nova" && (e.r || 0) > 150 ? 2.5 : 1.2);
        this.addParticles(x, y, 16, { col: [col, "#ffe6b0", "#ffffff"], spMin: 80, spMax: (e.r || 100) * 3.6, lifeMin: 0.25, lifeMax: 0.55, sizeMin: 1.4, sizeMax: 3.4, kind: "spark", drag: 2.2, glow: true });
        this.addLight(x, y, (e.r || 100) * 2, col, 0.9, 0.4);
        break;
      case "boom": {
        const en = !!e.enemy;
        const rr2 = e.r || 70;
        S(e, en ? 0.52 : 0.48);
        this.addShake(Math.min(10, rr2 / 18));
        this.addLight(x, y, rr2 * 2.2, col, 1, 0.45);
        this.addParticles(x, y, Math.min(34, Math.round(rr2 / 2.5) + 8), { col: en ? [col, "#ffb36a", "#ff6a4a", "#3a2018"] : [col, "#ffe9b8", "#ffffff", "#ff9a3d"], spMin: 60, spMax: rr2 * 5.5, lifeMin: 0.3, lifeMax: 0.85, sizeMin: 1.8, sizeMax: 5.2, kind: "flame", grav: en ? 30 : -40, drag: 2.6, glow: true });
        this.addParticles(x, y, 10, { col: ["#2a2420", "#4a3a30", "#141210"], spMin: 50, spMax: rr2 * 3, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 2.4, sizeMax: 5, kind: "rock", grav: 320, drag: 0.6, add: false });
        break;
      }
      case "ring":
      case "buff": {
        S(e, 0.6);
        this.addLight(x, y, (e.r || 150) * 1.5, col, 0.7, 0.5);
        const n = ty === "buff" ? 12 : 8;
        this.addParticles(x, y, n, { col: [col, "#fff1c9"], spMin: 15, spMax: 60, vy: -70, lifeMin: 0.4, lifeMax: 0.85, sizeMin: 1.4, sizeMax: 2.8, kind: "sparkle", grav: -40 });
        break;
      }
      case "slam": {
        S(e, 0.7);
        const rr2 = e.r || 160;
        this.addShake(7);
        this.addLight(x, y, rr2 * 2.3, col, 1.1, 0.6);
        this.addParticles(x, y, 26, { col: [col, "#fff3cf", "#ffb347", "#ffffff"], spMin: 70, spMax: rr2 * 5, lifeMin: 0.35, lifeMax: 0.9, sizeMin: 1.8, sizeMax: 4.6, kind: "flame", grav: -30, drag: 2.4, glow: true });
        this.addParticles(x, y, 14, { col: ["#4a3a2a", "#2a221c", "#6a5540"], spMin: 50, spMax: rr2 * 2.6, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 2.4, sizeMax: 5.4, kind: "rock", grav: 380, drag: 0.5, add: false });
        break;
      }
      case "dash":
      case "blink":
      case "shadowstep": {
        const dark = ty === "shadowstep";
        S(e, dark ? 0.42 : 0.36);
        this.addLight(e.x1, e.y1, 150, col, 0.8, 0.35);
        this.addParticles(e.x1, e.y1, 12, { col: dark ? ["#b18cff", "#7b5cff", "#e6dcff"] : [col, "#ffe9b8", "#ffffff"], spMin: 20, spMax: 120, lifeMin: 0.25, lifeMax: 0.6, sizeMin: 1.4, sizeMax: 3.4, kind: dark ? "smoke" : "sparkle", glow: !dark });
        if (ty === "blink")
          this.addParticles(e.x0, e.y0, 8, { col: [col, "#ffd98a"], spMin: 20, spMax: 90, vy: -30, lifeMin: 0.2, lifeMax: 0.5, sizeMin: 1.2, sizeMax: 3, kind: "sparkle" });
        break;
      }
      case "beam":
      case "beamEnemy":
      case "castBeam":
      case "healBeam": {
        S(e, ty === "healBeam" ? 0.5 : 0.34);
        const ex = e.ex ?? e.x1 ?? x, ey = e.ey ?? e.y1 ?? y;
        const mx = (x + ex) / 2, my = (y + ey) / 2;
        const len = Math.hypot(ex - x, ey - y) || 10;
        this.addLight(mx, my, Math.min(420, len * 0.6 + 90), col, 0.9, 0.32);
        this.addParticles(mx, my, 8, { col: [col, "#ffffff"], spMin: 30, spMax: len * 1.2, lifeMin: 0.2, lifeMax: 0.5, sizeMin: 1.4, sizeMax: 3.2, kind: "spark", glow: true, jitter: 0 });
        if (ty === "healBeam")
          this.addText(ex, ey - 44, `+${e.amt ?? 0}`, "#8df2a3", { size: 15 });
        break;
      }
      case "meteorCast":
        S(e, (e.dur || 0.85) + 0.05);
        this.addLight(x, y, (e.r || 140) * 1.2, col, 0.5, e.dur || 0.85);
        break;
      case "meteorHit": {
        S(e, 0.75);
        const rr2 = e.r || 140;
        this.addShake(8.5);
        this.addFlash("#ffb060", 0.22, 0.28);
        this.addLight(x, y, rr2 * 2.4, col, 1.2, 0.6);
        this.addParticles(x, y, 34, { col: [col, "#ffe6a8", "#ff9a3d", "#ffffff"], spMin: 80, spMax: rr2 * 5.4, lifeMin: 0.35, lifeMax: 0.95, sizeMin: 1.8, sizeMax: 5.4, kind: "flame", grav: -30, drag: 2.3, glow: true });
        this.addParticles(x, y, 16, { col: ["#2a221c", "#4a3a30", "#6a5540"], spMin: 60, spMax: rr2 * 3, lifeMin: 0.5, lifeMax: 1.2, sizeMin: 2.4, sizeMax: 5.6, kind: "rock", grav: 360, drag: 0.5, add: false });
        break;
      }
      case "dawnCast":
        S(e, 0.9);
        this.addLight(x, y, 340, col, 0.9, 0.9);
        break;
      case "dawnHit": {
        S(e, 0.62);
        const rr2 = e.r || 120;
        this.addShake(5);
        this.addLight(x, y, rr2 * 2, col, 1.1, 0.5);
        this.addParticles(x, y, 20, { col: ["#ffe9a8", "#fff8e0", "#ffc46b", "#ffffff"], spMin: 60, spMax: rr2 * 4.5, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 1.6, sizeMax: 4.4, kind: "sparkle", grav: -20, drag: 2, glow: true });
        break;
      }
      case "smoke":
        S(e, e.dur || 5);
        this.addParticles(x, y, 22, { col: ["#b9a6ff", "#8d7ad6", "#5b4a94", "#d9ccff"], spMin: 10, spMax: 110, lifeMin: 0.8, lifeMax: 2.2, sizeMin: 5, sizeMax: 13, kind: "smoke", drag: 1.2, a: 0.4 });
        break;
      case "nightfall":
        S(e, 0.6);
        this.addLight(x, y, 300, col, 1, 0.6);
        this.addParticles(x, y, 22, { col: ["#86f7da", "#b18cff", "#eafff8"], spMin: 40, spMax: 220, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 1.4, sizeMax: 3.4, kind: "spark", glow: true });
        break;
      case "danceHit":
        S(e, 0.34);
        this.addLight(e.tx ?? e.x1, e.ty ?? e.y1, 140, col, 0.8, 0.3);
        break;
      case "drop":
        S(e, 0.7);
        this.addLight(x, y, 150, RAR_COL[e.rar ?? 0], 0.8, 0.7, 0.6);
        this.addParticles(x, y, 10, { col: [RAR_COL[e.rar ?? 0], "#ffffff"], spMin: 15, spMax: 80, vy: -50, lifeMin: 0.35, lifeMax: 0.8, sizeMin: 1.4, sizeMax: 3, kind: "sparkle" });
        break;
      case "pick":
        S(e, 0.5);
      case "pickup":
        this.addParticles(x, y, 8, { col: [RAR_COL[e.rar ?? 0], "#ffffff"], spMin: 20, spMax: 90, vy: -60, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 1.2, sizeMax: 2.8, kind: "sparkle" });
        break;
      case "gold":
        this.addText(x, y - 24, `+${e.amt ?? 0}`, "#ffd76a", { size: 14, dur: 0.9 });
        this.addParticles(x, y, 6, { col: ["#ffd76a", "#fff1b8"], spMin: 20, spMax: 80, vy: -50, lifeMin: 0.3, lifeMax: 0.65, sizeMin: 1.4, sizeMax: 2.8, kind: "sparkle" });
        break;
      case "die": {
        S(e, e.k === "p" ? 1.2 : 0.8);
        if (e.k === "m") {
          const isBig = e.boss || e.elite || ["mire_thrall", "magma_golem", "obsidian_sentinel", "hollow_reaver", "wickerman"].includes(e.ty2);
          this.addParticles(x, y, isBig ? 26 : 14, { col: ["#4a4a3a", "#2a2c26", "#7a8a6a", "#d8b07a"], spMin: 30, spMax: isBig ? 190 : 130, lifeMin: 0.35, lifeMax: 0.9, sizeMin: 2, sizeMax: isBig ? 5.4 : 4, kind: "smoke", drag: 1.6, a: 0.5 });
          this.addParticles(x, y, isBig ? 18 : 8, { col: ["#ffcf7a", "#fff1cf", "#ff9a4d"], spMin: 40, spMax: 160, vy: -50, lifeMin: 0.35, lifeMax: 0.85, sizeMin: 1.4, sizeMax: 3.2, kind: "sparkle", grav: -20 });
          if (e.boss) {
            this.addShake(14);
            this.addFlash("#b6ffcf", 0.5, 0.9);
            this.bossFlash = 1;
          } else if (e.elite) {
            this.addShake(5);
            this.addParticles(x, y, 16, { col: ["#ffd76a", "#fff1c9"], spMin: 50, spMax: 220, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 1.6, sizeMax: 3.8, kind: "sparkle" });
          }
        } else {
          this.addParticles(x, y, 14, { col: ["#c8d0e0", "#8a94a8", "#fff1d6"], spMin: 20, spMax: 100, vy: -50, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 1.8, sizeMax: 3.6, kind: "smoke", a: 0.45 });
        }
        break;
      }
      case "slayElite":
        S(e, 0.5);
        this.addText(x, y - 80, `${e.name} slain`, "#ffd98a", { size: 15, dur: 1.8, vy: -22, vx: 0 });
        break;
      case "lvl":
        S(e, 1.7);
        this.addLight(x, y, 420, "#ffd76a", 1.2, 1.5);
        this.addParticles(x, y, 34, { col: ["#ffe08a", "#fff3cf", "#ffb347", "#ffffff"], spMin: 30, spMax: 190, vy: -120, lifeMin: 0.6, lifeMax: 1.5, sizeMin: 1.6, sizeMax: 3.8, kind: "sparkle", grav: -40, drag: 0.8 });
        break;
      case "bossPhase":
        S(e, 2.4);
        this.addShake(16);
        this.addFlash(e.ph === 3 ? "#ffb060" : "#9affd8", 0.3, 0.5);
        this.addLight(x, y, 620, e.ph === 3 ? "#ff9a4d" : "#7ff0d0", 1, 1.5);
        this.addParticles(x, y, 48, { col: e.ph === 3 ? ["#ffb060", "#ff7a3a", "#ffe6b0"] : ["#9be86a", "#7ff0d0", "#e6fff5"], spMin: 80, spMax: 420, lifeMin: 0.5, lifeMax: 1.4, sizeMin: 2, sizeMax: 5.4, kind: "spark", drag: 1.6, glow: true });
        break;
      case "bossDie":
        S(e, 3.2);
        this.addShake(22);
        this.addFlash("#fff1c9", 0.42, 0.8);
        this.bossFlash = 0.9;
        this.addLight(x, y, 680, "#ffe6a8", 1, 1.8);
        this.addParticles(x, y - 80, 80, { col: ["#ffe08a", "#fff8e0", "#b6ffcf", "#ffb347", "#ffffff"], spMin: 60, spMax: 620, vy: -70, lifeMin: 0.8, lifeMax: 2.4, sizeMin: 2, sizeMax: 6, kind: "sparkle", grav: 60, drag: 1.1, glow: true });
        break;
      case "bossReset":
        S(e, 1.2);
        break;
      case "bossSlamCast":
        S(e, 0.7);
        this.addLight(x, y, 420, col, 0.9, 0.7);
        break;
      case "bossVolley":
      case "bossAdds":
        S(e, 0.6);
        this.addLight(x, y, 360, col, 0.9, 0.55);
        break;
      case "bossBeams":
        S(e, 0.7);
        this.addShake(6);
        this.addLight(x, y, 420, col, 1, 0.7);
        break;
      case "bloomPop":
      case "wardBreak": {
        S(e, 0.65);
        this.addLight(x, y, 260, ty === "wardBreak" ? "#c8b0ff" : "#9be86a", 1, 0.55);
        this.addParticles(x, y, 22, { col: ty === "wardBreak" ? ["#d9ccff", "#ffffff", "#b18cff"] : ["#9be86a", "#d8ffb0", "#5fbf4a"], spMin: 40, spMax: 200, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 1.6, sizeMax: 3.8, kind: "sparkle", glow: true });
        break;
      }
      case "enrage":
        S(e, 0.9);
        this.addLight(x, y, 200, "#ff5a4a", 0.9, 0.8);
        this.addText(x, y - 70, "Enraged", "#ff7a5a", { size: 15, dur: 1.2, vy: -26, vx: 0 });
        this.addParticles(x, y, 14, { col: ["#ff7a5a", "#ffb060"], spMin: 40, spMax: 150, vy: -40, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 1.4, sizeMax: 3, kind: "flame" });
        break;
      case "enemyDash":
      case "wraithBlink": {
        S(e, 0.34);
        this.addLight(e.x1 ?? x, e.y1 ?? y, 120, col, 0.7, 0.3);
        this.addParticles(e.x1 ?? x, e.y1 ?? y, 6, { col: [col, "#ffffff"], spMin: 20, spMax: 90, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 1.2, sizeMax: 2.6, kind: "spark", glow: true });
        break;
      }
      case "wraithVolley":
      case "enrage2":
        S(e, 0.35);
        break;
      case "gate":
        S(e, 0.7);
        this.addLight(x, y, 260, "#7fe0d0", 1, 0.65);
        this.addParticles(x, y, 18, { col: ["#8ff2e0", "#e6fffa", "#5fc4b8"], spMin: 20, spMax: 110, vy: -50, lifeMin: 0.45, lifeMax: 1, sizeMin: 1.4, sizeMax: 3.2, kind: "sparkle", grav: -30 });
        break;
      case "respawn":
      case "join":
        S(e, 0.9);
        this.addLight(x, y, 220, ty === "join" ? "#ffcf7a" : "#8ff2e0", 0.9, 0.8);
        this.addParticles(x, y, 16, { col: ty === "join" ? ["#ffe0a0", "#fff5da"] : ["#8ff2e0", "#ffffff"], spMin: 14, spMax: 80, vy: -60, lifeMin: 0.5, lifeMax: 1, sizeMin: 1.4, sizeMax: 3, kind: "sparkle", grav: -20 });
        break;
      case "fizzle":
        S(e, 0.3);
        this.addParticles(x, y, 5, { col: ["#b8c0cc", "#8a94a8"], spMin: 10, spMax: 50, vy: -20, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 1.4, sizeMax: 2.6, kind: "smoke", a: 0.4 });
        break;
      default:
        break;
    }
  }
  spawnProjTrail(pr) {
    const col = pr.c || "#ffb060";
    const sp = { ember_bolt: ["#ffb060", "#ffe6b0", "#ff7a3a"], venom_edge: ["#78f07a", "#d8ffb0", "#3fa85a"], spore: ["#9be86a", "#e6ffb0", "#5a9a3a"], feather: ["#d8d2e0", "#8a84a0", "#ffffff"], wraithbolt: ["#ff5d7a", "#ffb0c0", "#7a2a4a"], boss_spore: [col, "#e6ffb0", "#ffffff"] }[pr.sk] || [col, "#ffffff"];
    this.particles.push({
      x: pr.x + (Math.random() - 0.5) * 8,
      y: pr.y + (Math.random() - 0.5) * 6,
      vx: -(pr.vx || 0) * 0.08 + (Math.random() - 0.5) * 16,
      vy: -(pr.vy || 0) * 0.08 + (Math.random() - 0.5) * 16,
      age: 0,
      life: 0.28 + Math.random() * 0.22,
      size: (pr.sk === "spore" || pr.sk === "boss_spore" ? 3.6 : 2.4) + Math.random() * 1.8,
      col: sp[Math.floor(Math.random() * sp.length)],
      kind: pr.sk === "feather" ? "dot" : "flame",
      grav: 0,
      drag: 1.4,
      add: true,
      shrink: true,
      a: 0.85,
      spin: 0,
      vspin: 0,
      glow: true
    });
  }
  update(dt, view) {
    const d = Math.min(dt, 0.05);
    this.dt = d;
    this.time += d;
    this.shake *= Math.exp(-d * 7);
    if (this.shake < 0.08)
      this.shake = 0;
    this.shakeX = this.shake ? (Math.random() * 2 - 1) * this.shake : 0;
    this.shakeY = this.shake ? (Math.random() * 2 - 1) * this.shake * 0.7 : 0;
    this.hitFlash = Math.max(0, this.hitFlash - d * 2.4);
    this.bossFlash = Math.max(0, this.bossFlash - d * 0.5);
    if (this.flash) {
      this.flash.t += d;
      if (this.flash.t >= this.flash.dur)
        this.flash = null;
    }
    for (const f of this.fx)
      f.age += d;
    if (this.fx.length && this.fx[0].age >= this.fx[0].dur)
      this.fx = this.fx.filter((f) => f.age < f.dur);
    for (const t of this.texts) {
      t.age += d;
      if (t.age < (t.delay || 0))
        continue;
      t.x += t.vx * d;
      t.y += t.vy * d;
      t.vy *= Math.exp(-d * 1.1);
      t.vy += 26 * d;
    }
    if (this.texts.length && this.texts[0].age >= this.texts[0].dur)
      this.texts = this.texts.filter((t) => t.age < t.dur);
    for (const p of this.particles) {
      p.age += d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.spin += p.vspin * d;
      const dr = Math.exp(-(p.drag || 0) * d);
      p.vx *= dr;
      p.vy = p.vy * dr + (p.grav || 0) * d;
    }
    if (this.particles.length > 0)
      this.particles = this.particles.filter((p) => p.age < p.life);
    for (const l of this.dynLights)
      l.age += d;
    if (this.dynLights.length)
      this.dynLights = this.dynLights.filter((l) => l.age < l.dur);
    const th = this.theme;
    for (const m of this.ambient) {
      m.ph += d * m.sp;
      m.x += (m.vx + Math.sin(m.ph) * 8) * d;
      m.y += (m.vy + Math.cos(m.ph * 0.7) * 6) * d;
      if (m.x < -20)
        m.x = this.w + 20;
      else if (m.x > this.w + 20)
        m.x = -20;
      if (m.y < -20)
        m.y = this.h + 20;
      else if (m.y > this.h + 20)
        m.y = -20;
    }
    for (const b of this.titleBirds) {
      b.ph += d;
      b.x += b.sp * d * 2.2;
      if (b.x > 1900)
        b.x = -500;
    }
    this.projTrailT += d;
    if (this.projTrailT > 0.034 && view && view.projs) {
      this.projTrailT = 0;
      for (const pr of view.projs)
        if (pr.x !== undefined && pr.rx !== undefined || pr.x !== undefined)
          this.spawnProjTrail(pr);
    }
  }
  draw(rawView) {
    const view = rawView.title ? this.titleView(rawView) : rawView;
    this.view = view;
    if (view.cam)
      this.cam = view.cam;
    this.shakeX = this.shake ? (Math.random() * 2 - 1) * this.shake : 0;
    this.shakeY = this.shake ? (Math.random() * 2 - 1) * this.shake * 0.7 : 0;
    const g = this.ctx;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, this.w, this.h);
    if (!this.ground)
      return;
    this.drawGroundLayer(g);
    this.drawGroundDecals(g, view);
    this.drawSprites(g, view);
    this.drawLighting(g, view);
    this.drawAtmosphere(g, view);
    this.drawFxLayer(g, view);
    this.drawProjectiles(g, view);
    this.drawParticles(g);
    this.drawBarsAndNames(g, view);
    this.drawFloatingTexts(g);
    this.drawScreenFx(g, view);
    this.drawCursor(g, view);
  }
  drawGroundLayer(g) {
    const gr = this.ground;
    if (!gr)
      return;
    g.save();
    g.translate(this.w / 2 + this.shakeX, this.h / 2 + this.shakeY);
    g.scale(this.cam.zoom / this.GS, this.cam.zoom / this.GS);
    const cgx = (this.cam.x - this.cam.y) * AX + this.ox;
    const cgy = (this.cam.x + this.cam.y) * AY + this.oy;
    g.translate(-cgx * this.GS, -cgy * this.GS);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(gr, 0, 0);
    g.restore();
  }
  onScreen(sx, sy, pad = 160) {
    return sx > -pad && sx < this.w + pad && sy > -pad - 160 && sy < this.h + pad;
  }
  drawGroundDecals(g, view) {
    const time = this.time, zoom = this.cam.zoom, z = this.zone;
    for (const gt of z.gates) {
      const [sx, sy] = this.wp(gt.x, gt.y);
      if (!this.onScreen(sx, sy, 200))
        continue;
      g.save();
      g.translate(sx, sy);
      g.scale(zoom, zoom);
      const rx = gt.r * SQ2 * AX, ry = gt.r * SQ2 * AY;
      g.globalCompositeOperation = "lighter";
      const grd = rad(g, 0, 0, rx * 0.1, 0, 0, rx, [[0, "rgba(130,235,220,0.35)"], [0.55, "rgba(80,180,180,0.22)"], [1, "rgba(0,0,0,0)"]]);
      g.save();
      g.scale(1, ry / rx);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = "rgba(170,250,235,0.6)";
      g.lineWidth = 2.4;
      g.setLineDash([14, 10]);
      g.lineDashOffset = -time * 26;
      ell(g, 0, 0, rx * 0.83, ry * 0.83);
      g.stroke();
      g.strokeStyle = "rgba(170,250,235,0.28)";
      g.lineWidth = 1.6;
      g.setLineDash([5, 9]);
      g.lineDashOffset = time * 18;
      ell(g, 0, 0, rx * 0.62, ry * 0.62);
      g.stroke();
      g.restore();
    }
    for (const po of view.pools || []) {
      const [sx, sy] = this.wp(po.x, po.y);
      if (!this.onScreen(sx, sy, 180))
        continue;
      const baseCol = { poison: ["#8be36a", "rgba(60,140,50,"], molten: ["#ff8a3d", "rgba(200,70,20,"], fire: ["#ff9a4a", "rgba(190,70,15,"], hallowed: ["#ffe08a", "rgba(180,140,50,"], smoke: ["#b9a6ff", "rgba(80,60,130,"] }[po.k] || [po.c || "#ff8a3d", "rgba(160,60,20,"];
      const fade = clamp(Math.min((po.dur - po.t) / 0.35, po.t / 0.6), 0, 1);
      g.save();
      g.translate(sx, sy);
      g.scale(zoom, zoom);
      const rx = po.r * SQ2 * AX, ry = po.r * SQ2 * AY;
      const grd = rad(g, 0, 0, rx * 0.15, 0, 0, rx, [[0, baseCol[1] + 0.46 * fade + ")"], [0.7, baseCol[1] + 0.3 * fade + ")"], [1, baseCol[1] + "0)"]]);
      g.save();
      g.scale(1, ry / rx);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = baseCol[0];
      g.globalAlpha = 0.55 * fade;
      g.lineWidth = 2.2;
      ell(g, 0, 0, rx * 0.96, ry * 0.96);
      g.stroke();
      g.globalAlpha = 0.32 * fade;
      g.setLineDash([10, 8]);
      g.lineDashOffset = time * 20;
      ell(g, 0, 0, rx * 0.72, ry * 0.72);
      g.stroke();
      g.setLineDash([]);
      const seed = hashStr(po.id || "x") % 100;
      for (let k = 0;k < 5; k++) {
        const ph = (time * (0.4 + k * 0.07) + seed * 0.13 + k * 0.3) % 1;
        const a = seed + k * 1.7 + ph * 2;
        const bx = Math.cos(a) * rx * 0.5 * (0.3 + 0.5 * (k % 3) / 2), by = Math.sin(a) * ry * 0.5 * (0.3 + 0.5 * ((k + 1) % 3) / 2);
        g.globalAlpha = (1 - ph) * 0.7 * fade;
        g.fillStyle = baseCol[0];
        g.beginPath();
        g.arc(bx, by, 1.8 + k * 0.5 + ph * 1.6, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    for (const t of view.tels || [])
      this.drawTele(g, t);
    for (const l of view.loot || []) {
      const [sx, sy] = this.wp(l.rx ?? l.x, l.ry ?? l.y);
      if (!this.onScreen(sx, sy, 100))
        continue;
      const c = l.k === "g" ? "#ffd76a" : l.k === "p" ? "#7ff0a0" : RAR_COL[l.rar ?? 0];
      const pulse = 0.65 + 0.35 * Math.sin(time * 3.2 + hashStr(l.id || "l") % 100);
      g.save();
      g.translate(sx, sy);
      g.scale(zoom, zoom);
      g.globalCompositeOperation = "lighter";
      const R = (l.k === "i" ? 34 + (l.rar || 0) * 5 : 22) * pulse;
      g.save();
      g.scale(1, 0.56);
      g.fillStyle = rad(g, 0, 0, 1, 0, 0, R, [[0, c], [0.35, c + "66"], [1, "rgba(0,0,0,0)"]]);
      g.globalAlpha = 0.4;
      g.beginPath();
      g.arc(0, 0, R, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = c;
      g.globalAlpha = 0.55;
      g.lineWidth = 1.6;
      ell(g, 0, 0, R * 0.62, R * 0.35);
      g.stroke();
      g.restore();
    }
  }
  drawTele(g, t) {
    const [sx, sy] = this.wp(t.x, t.y);
    const pad = Math.max(t.r, t.l, 40) * 1.4 * this.cam.zoom + 60;
    if (!this.onScreen(sx, sy, pad))
      return;
    const time = this.time, zoom = this.cam.zoom;
    const prog = clamp(1 - t.t / Math.max(0.05, t.dur), 0, 1);
    const fade = clamp(t.t / 0.14, 0, 1) * clamp((t.dur - t.t) / 0.08 + 0.3, 0, 1);
    const col = t.c || "#ff5a4a";
    const ally = !!t.pl;
    g.save();
    g.translate(sx, sy);
    g.scale(zoom, zoom);
    const project = (dx, dy) => [(dx - dy) * AX, (dx + dy) * AY];
    if (t.k === "circle") {
      const rx = t.r * SQ2 * AX, ry = t.r * SQ2 * AY;
      g.globalAlpha = fade;
      g.fillStyle = rad(g, 0, 0, rx * 0.1, 0, 0, rx, ally ? [[0, "rgba(140,230,255,0.06)"], [0.75, "rgba(140,230,255,0.16)"], [1, "rgba(160,240,255,0.42)"]] : [[0, col + "14"], [0.7, col + "33"], [1, col + "74"]]);
      g.save();
      g.scale(1, ry / rx);
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 10;
      g.strokeStyle = col;
      g.globalAlpha = fade * (0.6 + 0.35 * prog);
      g.lineWidth = 2.6;
      ell(g, 0, 0, rx, ry);
      g.stroke();
      g.restore();
      if (!ally) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = fade * (0.12 + 0.22 * prog);
        g.fillStyle = col;
        g.scale(1, ry / rx);
        g.beginPath();
        g.arc(0, 0, rx * (0.35 + 0.6 * prog), 0, TAU);
        g.fill();
        g.restore();
      }
      g.save();
      g.globalAlpha = fade * 0.55;
      g.strokeStyle = col;
      g.lineWidth = 1.6;
      g.setLineDash([8, 9]);
      g.lineDashOffset = time * 28;
      ell(g, 0, 0, rx * 0.86, ry * 0.86);
      g.stroke();
      g.restore();
      g.save();
      g.strokeStyle = ally ? "#c8f4ff" : prog > 0.72 ? "#fff1d6" : col;
      g.lineWidth = 3.4;
      g.globalAlpha = fade * 0.95;
      g.shadowColor = col;
      g.shadowBlur = 8;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - prog));
      g.stroke();
      g.restore();
      g.save();
      g.globalAlpha = fade * 0.5;
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-rx * 0.12, 0);
      g.lineTo(rx * 0.12, 0);
      g.moveTo(0, -ry * 0.12);
      g.lineTo(0, ry * 0.12);
      g.stroke();
      g.restore();
    } else if (t.k === "line") {
      const ca = Math.cos(t.dir), sa = Math.sin(t.dir);
      const L = t.l, W = t.w / 2;
      const pts = [project(-sa * W, ca * W), project(ca * L - sa * W, sa * L + ca * W), project(ca * L + sa * W, sa * L - ca * W), project(sa * W, -ca * W)];
      const e = project(ca * L, sa * L);
      g.globalAlpha = fade;
      const grd = lin(g, 0, 0, e[0], e[1], ally ? [[0, "rgba(150,235,255,0.05)"], [1, "rgba(160,240,255,0.34)"]] : [[0, col + "18"], [0.7, col + "4a"], [1, col + "9a"]]);
      g.fillStyle = grd;
      poly(g, pts);
      g.fill();
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 9;
      g.strokeStyle = col;
      g.globalAlpha = fade * (0.62 + 0.3 * prog);
      g.lineWidth = 2.4;
      g.lineJoin = "round";
      poly(g, pts);
      g.stroke();
      g.restore();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = ally ? "#d6f6ff" : "#fff0e0";
      g.lineWidth = 2.2;
      g.globalAlpha = fade * (0.35 + 0.3 * prog);
      const count = Math.max(2, Math.floor(L / 62));
      for (let k = 0;k < count; k++) {
        const tt = (k / count + time * 0.75 % (1 / count)) % 1;
        const dist = tt * L;
        if (dist < 12 || dist > L - 8)
          continue;
        const left = project(ca * dist - sa * W * 0.7, sa * dist + ca * W * 0.7);
        const mid = project(ca * (dist + 22), sa * (dist + 22));
        const right = project(ca * dist + sa * W * 0.7, sa * dist - ca * W * 0.7);
        g.beginPath();
        g.moveTo(left[0], left[1]);
        g.lineTo(mid[0], mid[1]);
        g.lineTo(right[0], right[1]);
        g.stroke();
      }
      g.restore();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = fade * 0.22 * prog;
      g.fillStyle = col;
      poly(g, pts);
      g.fill();
      g.restore();
    } else if (t.k === "cone") {
      const half = (t.arc || 1.8) / 2, L = t.len || 120;
      g.globalAlpha = fade;
      g.beginPath();
      g.moveTo(0, 0);
      const steps = 14;
      for (let i = 0;i <= steps; i++) {
        const a = t.dir - half + i / steps * half * 2;
        const p = project(Math.cos(a) * L, Math.sin(a) * L);
        g.lineTo(p[0], p[1]);
      }
      g.closePath();
      const ep = project(Math.cos(t.dir) * L, Math.sin(t.dir) * L);
      g.fillStyle = lin(g, 0, 0, ep[0], ep[1], ally ? [[0, "rgba(150,235,255,0.1)"], [1, "rgba(160,240,255,0.38)"]] : [[0, col + "22"], [0.65, col + "44"], [1, col + "80"]]);
      g.fill();
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 8;
      g.strokeStyle = col;
      g.lineWidth = 2.4;
      g.globalAlpha = fade * (0.65 + 0.3 * prog);
      g.stroke();
      g.restore();
      const fillHalf = half * clamp(prog * 1.05, 0.05, 1);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = fade * 0.2 * prog;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 0);
      for (let i = 0;i <= 10; i++) {
        const a = t.dir - fillHalf + i / 10 * fillHalf * 2;
        const p = project(Math.cos(a) * L, Math.sin(a) * L);
        g.lineTo(p[0], p[1]);
      }
      g.closePath();
      g.fill();
      g.restore();
      g.save();
      g.strokeStyle = ally ? "#d6f6ff" : "#fff0e0";
      g.lineWidth = 2;
      g.globalAlpha = fade * 0.5;
      for (let k = 1;k <= 2; k++) {
        g.beginPath();
        for (let i = 0;i <= 10; i++) {
          const a = t.dir - half + i / 10 * half * 2;
          const p = project(Math.cos(a) * L * (k / 3 + 0.12), Math.sin(a) * L * (k / 3 + 0.12));
          if (i === 0)
            g.moveTo(p[0], p[1]);
          else
            g.lineTo(p[0], p[1]);
        }
        g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  drawLighting(g, view) {
    const th = this.theme, lc = this.lightCanvas, lg = lc.getContext("2d");
    const { width: lw, height: lh } = lc, scale = 0.5;
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.globalCompositeOperation = "source-over";
    lg.clearRect(0, 0, lw, lh);
    let dark = th.darkness;
    if (view.me && view.me.inCombat)
      dark = Math.min(0.68, dark + 0.05);
    lg.fillStyle = `rgba(${th.dark},${dark})`;
    lg.fillRect(0, 0, lw, lh);
    lg.globalCompositeOperation = "destination-out";
    const punch = (wx, wy, wr, wi) => {
      const [sx, sy] = toScreen(wx, wy, this.cam.x, this.cam.y, this.cam.zoom, this.w, this.h);
      const x = (sx + this.shakeX) * scale, y = (sy + this.shakeY) * scale, r = Math.max(14, wr * this.cam.zoom * scale);
      if (x < -r || y < -r || x > lw + r || y > lh + r)
        return;
      const gr = lg.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${wi})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${wi * 0.55})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      lg.fillStyle = gr;
      lg.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const L of this.zone.lights)
      punch(L.x, L.y, L.r, L.i * 0.95);
    if (view.me)
      punch(view.me.x, view.me.y - 20, 310 + Math.sin(this.time * 2.1) * 8, 0.97);
    for (const e of view.ents || []) {
      if (e.k === "p")
        punch(e.x, e.y - 20, 190, 0.72);
      else if (e.k === "m" && (e.el || e.ty === "gloamroot" || e.ty === "wickerman" || e.ty === "magma_golem" || e.ty === "pyre_acolyte" || e.ty === "cinder_wraith"))
        punch(e.x, e.y - 30, e.ty === "gloamroot" ? 420 : 150, 0.7);
    }
    for (const l of view.loot || [])
      punch(l.rx ?? l.x, l.ry ?? l.y, l.k === "i" ? 120 + (l.rar || 0) * 25 : 80, 0.7);
    for (const t of view.tels || [])
      punch(t.x, t.y, Math.max(t.r || 0, (t.l || 0) * 0.7, 60), 0.7);
    for (const po of view.pools || [])
      punch(po.x, po.y, po.r * 1.2, 0.55);
    for (const L of this.dynLights) {
      const k = 1 - L.age / L.dur;
      punch(L.x, L.y, L.r, clamp(k * L.i, 0, 1) * 0.95);
    }
    if (this.bossFlash > 0) {
      lg.globalCompositeOperation = "source-over";
      lg.fillStyle = `rgba(0,0,0,${clamp(this.bossFlash * 0.25, 0, 0.3)})`;
      lg.fillRect(0, 0, lw, lh);
    }
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(lc, 0, 0, this.w, this.h);
    g.restore();
    g.save();
    g.globalCompositeOperation = "lighter";
    const glowAt = (wx, wy, wr, col, a) => {
      const [sx, sy] = this.wp(wx, wy);
      const r = wr * this.cam.zoom;
      if (!this.onScreen(sx, sy, r + 40))
        return;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r);
      gr.addColorStop(0, col);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = a;
      g.fillStyle = gr;
      g.fillRect(sx - r, sy - r, r * 2, r * 2);
    };
    const wt = (hex, a) => {
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
    };
    if (view.me) {
      glowAt(view.me.x, view.me.y - 10, 120, "rgba(255,190,100,0.2)", 1);
    }
    for (const L of this.zone.lights)
      glowAt(L.x, L.y, L.r * 0.56, wt(L.col || "#ffbf66", 0.12 * L.i), 1);
    for (const L of this.dynLights) {
      const k = 1 - L.age / L.dur;
      glowAt(L.x, L.y, L.r * 0.6, wt(L.col.startsWith("#") ? L.col : "#ffcf7a", 0.22 * k), 1);
    }
    g.restore();
  }
  drawAtmosphere(g, view) {
    const th = this.theme, w = this.w, h = this.h;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const m of this.ambient) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(m.ph * 1.7));
      g.globalAlpha = m.a * tw * (th.particle === "motes" ? 0.55 : 0.85);
      g.fillStyle = m.col;
      g.shadowColor = m.col;
      g.shadowBlur = th.particle === "spores" ? 8 : 10;
      g.beginPath();
      g.arc(m.x + Math.sin(m.ph * 0.6) * 14, m.y + Math.cos(m.ph * 0.5) * 10, m.r * (th.particle === "fireflies" ? 0.9 + 0.5 * tw : 1), 0, TAU);
      g.fill();
    }
    g.restore();
    g.save();
    const hz = g.createLinearGradient(0, 0, 0, h);
    hz.addColorStop(0, th.haze);
    hz.addColorStop(0.35, "rgba(0,0,0,0)");
    hz.addColorStop(0.75, "rgba(0,0,0,0)");
    hz.addColorStop(1, "rgba(0,0,0,0.28)");
    g.fillStyle = hz;
    g.fillRect(0, 0, w, h);
    g.restore();
    if (view.title) {
      g.save();
      g.strokeStyle = "rgba(12,12,18,0.75)";
      g.lineWidth = 2;
      g.lineCap = "round";
      for (const b of this.titleBirds) {
        const flap = Math.sin(b.ph * 6) * 5 * b.s;
        g.beginPath();
        g.moveTo(b.x - 9 * b.s, b.y - flap);
        g.quadraticCurveTo(b.x - 3 * b.s, b.y - 3 * b.s, b.x, b.y);
        g.quadraticCurveTo(b.x + 3 * b.s, b.y - 3 * b.s, b.x + 9 * b.s, b.y - flap);
        g.stroke();
      }
      g.restore();
    }
  }
  drawSprites(g, view) {
    const z = this.zone, zoom = this.cam.zoom;
    const items = [];
    for (const p of z.props) {
      let dep = p.x + p.y;
      const ty = p.ty;
      if (ty === "grass" || ty === "mushrooms" || ty === "reeds" || ty === "lilypad" || ty === "mire_flower" || ty === "flowers" || ty === "bones" || ty === "ashpile" || ty === "lava_crack" || ty === "wheat" || ty === "obsidian_shard" || ty === "ember_bush")
        dep -= 44;
      else if (ty === "house" || ty === "stall")
        dep += ((p.w || 0) + (p.h || 0)) * 0.42;
      else if (ty === "monument")
        dep += 40;
      else if (ty === "gate")
        dep += 26;
      else if (ty === "tree" || ty === "mire_tree" || ty === "dead_tree" || ty === "scarecrow" || ty === "wheatstack")
        dep += 8;
      items.push({ kind: "prop", o: p, depth: dep });
    }
    for (const e of view.ents || []) {
      let dep = e.x + e.y;
      if (e.k === "m") {
        if (e.ty === "gloamroot")
          dep += 70;
        else if (e.ty === "blight_bloom")
          dep -= 6;
      }
      items.push({ kind: e.k, o: e, depth: dep });
    }
    for (const l of view.loot || [])
      items.push({ kind: "loot", o: l, depth: (l.rx ?? l.x) + (l.ry ?? l.y) - 8 });
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) {
      const o = it.o;
      const wx = o.rx ?? o.x, wy = o.ry ?? o.y;
      if (wx === undefined || wy === undefined)
        continue;
      const [sx, sy] = this.wp(wx, wy);
      let pad = 150;
      if (it.kind === "prop")
        pad = o.ty === "house" ? 340 : o.ty === "gate" ? 220 : o.ty === "monument" ? 240 : 170;
      if (it.kind === "m" && o.ty === "gloamroot")
        pad = 380;
      if (!this.onScreen(sx, sy, pad * zoom))
        continue;
      g.save();
      g.translate(sx, sy);
      g.scale(zoom, zoom);
      if (it.kind === "prop")
        this.drawProp(g, o);
      else if (it.kind === "m")
        this.drawMonster(g, o);
      else if (it.kind === "p")
        this.drawPlayer(g, o);
      else if (it.kind === "npc")
        this.drawNpc(g, o);
      else if (it.kind === "loot")
        this.drawLoot(g, o);
      g.restore();
    }
  }
  drawProp(g, p) {
    switch (p.ty) {
      case "house":
        this.propHouse(g, p);
        break;
      case "stall":
        this.propStall(g, p);
        break;
      case "monument":
        this.propMonument(g, p);
        break;
      case "gate":
        this.propGate(g, p);
        break;
      case "tree":
        this.propTree(g, p);
        break;
      case "mire_tree":
        this.propMireTree(g, p);
        break;
      case "dead_tree":
        this.propDeadTree(g, p);
        break;
      case "rock":
        this.propRock(g, p);
        break;
      case "ruin":
        this.propRuin(g, p);
        break;
      case "spire":
        this.propSpire(g, p);
        break;
      case "crystal":
        this.propCrystal(g, p);
        break;
      case "pillar":
        this.propPillar(g, p);
        break;
      case "lantern":
        this.propLantern(g, p);
        break;
      case "banner":
        this.propBanner(g, p);
        break;
      case "barrel":
        this.propBarrel(g, p);
        break;
      case "crate":
        this.propCrate(g, p);
        break;
      case "bench":
        this.propBench(g, p);
        break;
      case "cart":
        this.propCart(g, p);
        break;
      case "wheelbarrow":
        this.propWheelbarrow(g, p);
        break;
      case "signpost":
        this.propSignpost(g, p);
        break;
      case "anvil":
        this.propAnvil(g, p);
        break;
      case "flowers":
        this.propFlowers(g, p);
        break;
      case "bones":
        this.propBones(g, p);
        break;
      case "mushrooms":
        this.propMushrooms(g, p);
        break;
      case "reeds":
        this.propReeds(g, p);
        break;
      case "lilypad":
        this.propLilypad(g, p);
        break;
      case "mire_flower":
        this.propLittleFlower(g, p, "#9fe8ff", "#d6fbff");
        break;
      case "ashpile":
        this.propAshpile(g, p);
        break;
      case "grass":
        this.propGrass(g, p);
        break;
      case "wheat":
        this.propWheat(g, p);
        break;
      case "wheatstack":
        this.propWheatstack(g, p);
        break;
      case "scarecrow":
        this.propScarecrow(g, p);
        break;
      case "ember_bush":
        this.propEmberBush(g, p);
        break;
      case "lava_crack":
        this.propLavaCrack(g, p);
        break;
      case "obsidian_shard":
        this.propObsidianShard(g, p);
        break;
      default:
        break;
    }
  }
  propHouse(g, p) {
    const kind = p.kind || "cottage";
    const w = p.w || 200, h = p.h || 140;
    const kindCfg = {
      tavern: { wh: 84, rh: 58, lw: "#9b7c56", rw: "#c4a374", timber: "#3c291b", roofA: "#8a4433", roofB: "#5f2b22", ridge: "#d09a62", stone: "#6f675b", roofStyle: "shingle" },
      smithy: { wh: 76, rh: 54, lw: "#776e63", rw: "#9d9284", timber: "#2f251d", roofA: "#48505d", roofB: "#2c333d", ridge: "#8f98a8", stone: "#5f5a54", roofStyle: "slate" },
      chapel: { wh: 92, rh: 62, lw: "#8f8d86", rw: "#c2bdb0", timber: "#5a5146", roofA: "#46646c", roofB: "#2a4048", ridge: "#b9c9c4", stone: "#77746d", roofStyle: "slate" },
      cottage: { wh: 70, rh: 56, lw: "#9d815d", rw: "#c9aa7c", timber: "#3f2d1e", roofA: "#93703c", roofB: "#6b4e27", ridge: "#d6b073", stone: "#756c5c", roofStyle: "thatch" }
    }[kind] || {};
    const cfg = kindCfg;
    const { wh, rh } = cfg;
    const q = (dx, dy) => [(dx - dy) * AX, (dx + dy) * AY];
    const T = q(-w / 2, -h / 2), R = q(w / 2, -h / 2), B = q(w / 2, h / 2), L = q(-w / 2, h / 2);
    const up = (pt, d) => [pt[0], pt[1] - d];
    const seed = hashNum(p.seed || 1);
    const time = this.time;
    shadow(g, (w + h) * 0.44, (w + h) * 0.17, 0.5);
    const wallPt = (face, u, hf) => {
      const a = face === "L" ? B : B, b = face === "L" ? L : R;
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - wh * hf];
    };
    const quadOnWall = (face, u0, u1, v0, v1) => [wallPt(face, u0, v0), wallPt(face, u1, v0), wallPt(face, u1, v1), wallPt(face, u0, v1)];
    const fillQuad = (pts, style) => {
      poly(g, pts);
      g.fillStyle = style;
      g.fill();
    };
    fillQuad([L, B, up(B, wh), up(L, wh)], lin(g, L[0], L[1], B[0], B[1], [[0, cfg.lw], [1, cfg.lw]]));
    fillQuad([B, R, up(R, wh), up(B, wh)], cfg.rw);
    g.save();
    poly(g, [L, B, up(B, wh), up(L, wh)]);
    g.clip();
    for (let i = 0;i < 16; i++) {
      const u = seed * 7 + i * 0.37, v = 0.1 + (i * 0.23 + seed) % 0.8;
      const pt = wallPt("L", u, v);
      g.fillStyle = i % 2 ? "rgba(0,0,0,0.08)" : "rgba(255,240,210,0.06)";
      g.beginPath();
      g.arc(pt[0], pt[1], 6 + i % 4 * 5, 0, TAU);
      g.fill();
    }
    g.restore();
    g.save();
    poly(g, [B, R, up(R, wh), up(B, wh)]);
    g.clip();
    for (let i = 0;i < 16; i++) {
      const u = (seed * 3 + i * 0.41) % 1, v = 0.1 + (i * 0.29 + seed) % 0.8;
      const pt = wallPt("R", u, v);
      g.fillStyle = i % 2 ? "rgba(0,0,0,0.07)" : "rgba(255,240,210,0.07)";
      g.beginPath();
      g.arc(pt[0], pt[1], 6 + i % 4 * 5, 0, TAU);
      g.fill();
    }
    g.fillStyle = lin(g, B[0], B[1], B[0] + 60, B[1] - wh, [[0, "rgba(255,190,100,0.0)"], [0.5, "rgba(255,190,100,0.14)"], [1, "rgba(255,190,100,0.0)"]]);
    g.fillRect(-200, -wh - 10, 400, wh + 20);
    g.restore();
    g.strokeStyle = "rgba(20,14,10,0.5)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(B[0], B[1]);
    g.lineTo(B[0], B[1] - wh);
    g.stroke();
    const baseQuad = (face) => [face === "L" ? [L, B] : [B, R]].flatMap(([a, b]) => [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] - wh * 0.16], [a[0], a[1] - wh * 0.16]]);
    g.save();
    poly(g, [[L[0], L[1] - 2], [B[0], B[1] - 2], [B[0], B[1] - wh * 0.16], [R[0], R[1] - wh * 0.16], [R[0], R[1] - 2], [B[0], B[1] + 6]]);
    g.fillStyle = cfg.stone;
    g.fill();
    g.strokeStyle = "rgba(20,16,12,0.35)";
    g.lineWidth = 1.5;
    for (let face = 0;face < 2; face++)
      for (let i = 0;i < 6; i++) {
        const u = (i + 0.4 + face * 0.3) / 6;
        const a = wallPt(face === 0 ? "L" : "R", u, 0.02), b = wallPt(face === 0 ? "L" : "R", u, 0.155);
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.stroke();
      }
    g.restore();
    const beam = (face, u0, v0, u1, v1, wLine = 5) => {
      const a = wallPt(face, u0, v0), b = wallPt(face, u1, v1);
      g.strokeStyle = cfg.timber;
      g.lineWidth = wLine;
      g.lineCap = "butt";
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
      g.strokeStyle = "rgba(255,220,170,0.12)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(a[0] - 1, a[1]);
      g.lineTo(b[0] - 1, b[1]);
      g.stroke();
    };
    if (kind !== "smithy") {
      for (const face of ["L", "R"]) {
        for (const u of [0.04, 0.33, 0.66, 0.96])
          beam(face, u, 0.055, u, 0.99, 6);
      }
      beam("R", 0.04, 0.56, 0.96, 0.56, 6);
      beam("L", 0.04, 0.56, 0.96, 0.56, 6);
      beam("R", 0.04, 0.955, 0.96, 0.955, 6);
      beam("L", 0.04, 0.955, 0.96, 0.955, 6);
      beam("L", 0.04, 0.16, 0.33, 0.55, 4);
      beam("R", 0.66, 0.16, 0.96, 0.55, 4);
      beam("R", 0.66, 0.94, 0.96, 0.58, 4);
    } else {
      for (const face of ["L", "R"]) {
        beam(face, 0.04, 0.05, 0.04, 0.98, 7);
        beam(face, 0.96, 0.05, 0.96, 0.98, 7);
        beam(face, 0.04, 0.95, 0.96, 0.95, 7);
      }
      beam("R", 0.04, 0.56, 0.96, 0.56, 6);
    }
    const windowAt = (face, u, vBot, vTop, wHalf = 0.075, glow = 0.9) => {
      const pts = quadOnWall(face, u - wHalf, u + wHalf, vBot, vTop);
      const cx = (pts[0][0] + pts[2][0]) / 2, cy = (pts[0][1] + pts[2][1]) / 2;
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = rad(g, cx, cy, 2, cx, cy, 58, [[0, `rgba(255,190,95,${0.32 * glow})`], [1, "rgba(0,0,0,0)"]]);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, 58, 0, TAU);
      g.fill();
      g.restore();
      poly(g, pts);
      g.fillStyle = "#241811";
      g.fill();
      const ins = (k) => pts.map((pt) => [cx + (pt[0] - cx) * k, cy + (pt[1] - cy) * k]);
      poly(g, ins(0.84));
      g.fillStyle = lin(g, cx, cy - 16, cx, cy + 16, [[0, "#fff3c2"], [0.45, "#ffc76b"], [1, "#e07f32"]]);
      g.fill();
      const m1 = wallPt(face, u, (vBot + vTop) / 2), m2 = wallPt(face, u, vBottom(pts, face, u, vBot, vTop) ? (vBot + vTop) / 2 : 0);
      g.strokeStyle = "#2a1b12";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(pts[0][0] * 0.84 + cx * 0.16, pts[0][1] * 0.84 + cy * 0.16);
      g.lineTo(pts[1][0] * 0.84 + cx * 0.16, pts[1][1] * 0.84 + cy * 0.16);
      g.stroke();
      g.beginPath();
      g.moveTo(pts[3][0] * 0.84 + cx * 0.16, pts[3][1] * 0.84 + cy * 0.16);
      g.lineTo(pts[2][0] * 0.84 + cx * 0.16, pts[2][1] * 0.84 + cy * 0.16);
      g.stroke();
      g.beginPath();
      g.moveTo(m1[0], m1[1]);
      g.lineTo(wallPt(face, u, vBot)[0], wallPt(face, u, vBot)[1]);
      g.stroke();
      g.strokeStyle = cfg.timber;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(pts[0][0] - 3, pts[0][1] + 1);
      g.lineTo(pts[1][0] + 3, pts[1][1] + 1);
      g.stroke();
    };
    const vBottom = () => true;
    if (kind === "tavern") {
      windowAt("R", 0.2, 0.24, 0.48, 0.085);
      windowAt("R", 0.82, 0.24, 0.48, 0.07, 0.7);
      windowAt("L", 0.2, 0.26, 0.48, 0.085, 0.8);
      windowAt("L", 0.8, 0.26, 0.48, 0.075, 0.7);
      windowAt("L", 0.5, 0.66, 0.84, 0.07, 0.6);
    } else if (kind === "smithy") {
      const fu = 0.56;
      const pts = quadOnWall("R", fu - 0.17, fu + 0.17, 0.1, 0.56);
      const cx = (pts[0][0] + pts[2][0]) / 2, cy = (pts[0][1] + pts[2][1]) / 2;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, cx, cy, 2, cx, cy, 86, [[0, "rgba(255,150,50,0.55)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(cx, cy, 86, 0, TAU);
      g.fill();
      g.restore();
      poly(g, pts);
      g.fillStyle = "#1c110c";
      g.fill();
      const insPts = pts.map((pt) => [cx + (pt[0] - cx) * 0.86, cy + (pt[1] - cy) * 0.86]);
      poly(g, insPts);
      g.fillStyle = rad(g, cx, cy + 8, 2, cx, cy, 38, [[0, "#fff0a8"], [0.4, "#ff9a3c"], [0.8, "#a3341a"], [1, "#3a140c"]]);
      g.fill();
      for (let k = 0;k < 5; k++) {
        const fx = cx - 18 + k * 9, ph = this.time * (6 + k * 0.4) + k;
        const fh = 12 + Math.sin(ph) * 5 + k % 2 * 4;
        g.fillStyle = k % 2 ? "rgba(255,220,120,0.9)" : "rgba(255,150,50,0.85)";
        g.beginPath();
        g.moveTo(fx - 4, cy + 14);
        g.quadraticCurveTo(fx - 3, cy - fh * 0.4, fx, cy - fh);
        g.quadraticCurveTo(fx + 4, cy - fh * 0.3, fx + 4, cy + 14);
        g.fill();
      }
      g.strokeStyle = "#2a1c12";
      g.lineWidth = 5;
      poly(g, pts);
      g.stroke();
      windowAt("L", 0.5, 0.3, 0.54, 0.085, 0.6);
    } else if (kind === "chapel") {
      const pts = quadOnWall("L", 0.4, 0.6, 0.2, 0.66);
      const cx = (pts[0][0] + pts[2][0]) / 2, cy = (pts[0][1] + pts[2][1]) / 2;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, cx, cy, 2, cx, cy, 76, [[0, "rgba(255,215,140,0.4)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(cx, cy, 76, 0, TAU);
      g.fill();
      g.restore();
      poly(g, pts);
      g.fillStyle = "#201812";
      g.fill();
      const insPts = pts.map((pt) => [cx + (pt[0] - cx) * 0.84, cy + (pt[1] - cy) * 0.84]);
      poly(g, insPts);
      g.fillStyle = lin(g, cx, cy - 30, cx, cy + 30, [[0, "#ffe9a8"], [0.33, "#ffb65c"], [0.66, "#7fd8c8"], [1, "#6a7fd8"]]);
      g.fill();
      g.strokeStyle = "rgba(30,20,14,0.8)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, insPts[3][1]);
      g.lineTo(cx, insPts[2][1]);
      g.stroke();
      g.beginPath();
      g.moveTo(insPts[0][0], (insPts[0][1] + insPts[3][1]) / 2);
      g.lineTo(insPts[1][0], (insPts[1][1] + insPts[2][1]) / 2);
      g.stroke();
      g.beginPath();
      g.moveTo(insPts[3][0], (insPts[3][1] + insPts[0][1]) / 2);
      g.lineTo(insPts[2][0], (insPts[2][1] + insPts[1][1]) / 2);
      g.stroke();
      g.fillStyle = "rgba(255,230,160,0.85)";
      g.beginPath();
      g.arc(cx, cy - 12, 6, 0, TAU);
      g.fill();
      windowAt("R", 0.24, 0.34, 0.62, 0.065, 0.65);
      windowAt("R", 0.8, 0.34, 0.62, 0.065, 0.65);
    } else {
      windowAt("R", 0.2, 0.28, 0.52, 0.085);
      windowAt("L", 0.2, 0.3, 0.52, 0.08, 0.7);
      windowAt("L", 0.8, 0.3, 0.52, 0.08, 0.7);
      const fb = wallPt("L", 0.2, 0.24);
      g.fillStyle = "#4a3220";
      g.fillRect(fb[0] - 16, fb[1], 32, 6);
      for (let k = 0;k < 5; k++) {
        g.fillStyle = ["#e8c069", "#d97a6a", "#e6e0d0"][k % 3];
        g.beginPath();
        g.arc(fb[0] - 13 + k * 6.5, fb[1] - 3 - k % 2 * 3, 3.2, 0, TAU);
        g.fill();
      }
    }
    const du = kind === "smithy" ? 0.28 : 0.52;
    const doorPts = [[du - 0.1, 0.02], [du + 0.1, 0.02], [du + 0.1, 0.44], [du + 0.055, 0.52], [du - 0.055, 0.52], [du - 0.1, 0.44]].map(([u, v]) => wallPt("R", u, v));
    poly(g, doorPts);
    g.fillStyle = "#2a1a11";
    g.fill();
    const doorIn = doorPts.map((pt, i) => {
      const c = wallPt("R", du, 0.3);
      return [c[0] + (pt[0] - c[0]) * 0.82, c[1] + (pt[1] - c[1]) * 0.82];
    });
    poly(g, doorIn);
    g.fillStyle = lin(g, doorIn[0][0], doorIn[0][1], doorIn[2][0], doorIn[2][1], [[0, "#6b4426"], [0.5, "#8a5a33"], [1, "#4a2e1a"]]);
    g.fill();
    g.strokeStyle = "rgba(20,12,8,0.6)";
    g.lineWidth = 1.6;
    g.beginPath();
    const dm = wallPt("R", du, 0.3);
    g.moveTo(dm[0], wallPt("R", du, 0.03)[1]);
    g.lineTo(dm[0], wallPt("R", du, 0.5)[1]);
    g.stroke();
    g.fillStyle = "#ffd27a";
    g.beginPath();
    g.arc(dm[0] + 7, dm[1] + 4, 2, 0, TAU);
    g.fill();
    const lp = wallPt("R", du + 0.14, 0.54);
    g.fillStyle = "#20140e";
    g.fillRect(lp[0] - 1, lp[1], 2, 8);
    g.save();
    g.shadowColor = "#ffc46b";
    g.shadowBlur = 12;
    g.fillStyle = "#ffd98a";
    rr(g, lp[0] - 4, lp[1] + 6, 8, 11, 2);
    g.fill();
    g.restore();
    if (kind === "chapel") {
      const tc = q(0, -h * 0.1);
      const tw = 42, th2 = wh + 54;
      const c0 = [tc[0] - tw * 0.8, tc[1] - th2], c1 = [tc[0] + tw * 0.8, tc[1] - th2], c2 = [tc[0] + tw * 0.8, tc[1] - 10], c3 = [tc[0] - tw * 0.8, tc[1] - 10];
      fillQuad([c3, c2, [c2[0], tc[1] - th2], [c3[0], tc[1] - th2]], "#7b7872");
      fillQuad([[tc[0], tc[1] - 6], [tc[0] + tw * 0.8, tc[1] - 34], [tc[0] + tw * 0.8, tc[1] - th2 - 28], [tc[0], tc[1] - th2]], "#aaa598");
      const tip = [tc[0], tc[1] - th2 - 96];
      poly(g, [[tc[0] - tw * 0.9, tc[1] - th2 + 4], [tc[0], tc[1] - th2 - 12], [tc[0] + tw * 0.86, tc[1] - th2 - 20], tip]);
      g.fillStyle = "#31474e";
      g.fill();
      poly(g, [[tc[0] - tw * 0.9, tc[1] - th2 + 4], [tc[0], tc[1] - th2 - 12], tip]);
      g.fillStyle = "#3f5a63";
      g.fill();
      g.strokeStyle = "#b9c9c4";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(tc[0], tc[1] - th2 - 12);
      g.lineTo(tip[0], tip[1]);
      g.stroke();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, tip[0], tip[1] - 8, 1, tip[0], tip[1] - 8, 56, [[0, "rgba(255,210,120,0.85)"], [0.4, "rgba(255,170,80,0.3)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(tip[0], tip[1] - 8, 56, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.shadowColor = "#ffd98a";
      g.shadowBlur = 16;
      g.fillStyle = "#ffe9b5";
      g.beginPath();
      g.arc(tip[0], tip[1] - 8, 6.5, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = "#c9a15c";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(tip[0], tip[1] - 4);
      g.lineTo(tip[0], tip[1] - 24);
      g.moveTo(tip[0] - 6, tip[1] - 17);
      g.lineTo(tip[0] + 6, tip[1] - 17);
      g.stroke();
    }
    const o = 12;
    const Rn = [q(-w / 2 - 2, 0)[0], q(-w / 2, 0)[1] - (wh + rh)];
    const Rs = [q(w / 2 + 2, 0)[0], q(w / 2, 0)[1] - (wh + rh)];
    const eL = [q(-w / 2 - o, h / 2 + o)[0], q(-w / 2 - o, h / 2 + o)[1] - (wh - 4)];
    const eB = [q(w / 2 + o, h / 2 + o)[0], q(w / 2 + o, h / 2 + o)[1] - (wh - 4)];
    const BU = up(B, wh), RU = up(R, wh);
    poly(g, [BU, RU, Rs]);
    g.fillStyle = cfg.lw;
    g.fill();
    g.strokeStyle = cfg.timber;
    g.lineWidth = 4;
    poly(g, [BU, RU, Rs]);
    g.stroke();
    const gc = [(BU[0] + RU[0] + Rs[0]) / 3, (BU[1] + RU[1] + Rs[1]) / 3];
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, gc[0], gc[1], 1, gc[0], gc[1], 30, [[0, "rgba(255,200,110,0.6)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(gc[0], gc[1], 30, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#231710";
    g.beginPath();
    g.arc(gc[0], gc[1], 9, 0, TAU);
    g.fill();
    g.fillStyle = "#ffd98a";
    g.beginPath();
    g.arc(gc[0], gc[1], 6, 0, TAU);
    g.fill();
    g.strokeStyle = "#231710";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(gc[0] - 6, gc[1]);
    g.lineTo(gc[0] + 6, gc[1]);
    g.moveTo(gc[0], gc[1] - 6);
    g.lineTo(gc[0], gc[1] + 6);
    g.stroke();
    const roofPts = [eL, eB, Rs, Rn];
    poly(g, roofPts);
    g.fillStyle = lin(g, eL[0], eL[1], Rn[0], Rn[1], [[0, cfg.roofB], [0.45, cfg.roofA], [1, cfg.roofA]]);
    g.fill();
    g.save();
    poly(g, roofPts);
    g.clip();
    if (cfg.roofStyle === "thatch") {
      for (let i = 0;i < 80; i++) {
        const u = (i * 0.618 + seed) % 1, v = i * 0.37 % 1;
        const x = lerp(lerp(eL[0], eB[0], u), lerp(Rn[0], Rs[0], u), v), y = lerp(lerp(eL[1], eB[1], u), lerp(Rn[1], Rs[1], u), v);
        g.strokeStyle = i % 3 === 0 ? "rgba(255,225,160,0.22)" : "rgba(50,30,12,0.3)";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (u - 0.5) * 10, y + 10 + v * 6);
        g.stroke();
      }
      poly(g, [eL, eB, [eB[0], eB[1] + 5], [eL[0], eL[1] + 6]]);
      g.fillStyle = "rgba(54,34,14,0.5)";
      g.fill();
    } else {
      const rows = 5;
      for (let i = 1;i <= rows; i++) {
        const tt = i / (rows + 0.5);
        const a = [lerp(eL[0], eB[0], 0.02), lerp(eL[1], eB[1], 0.02)];
        const b2 = [lerp(eL[0], eB[0], 0.98), lerp(eL[1], eB[1], 0.98)];
        const c = [lerp(Rn[0], Rs[0], 0.98), lerp(Rn[1], Rs[1], 0.98)];
        const d2 = [lerp(Rn[0], Rs[0], 0.02), lerp(Rn[1], Rs[1], 0.02)];
        const p0 = [lerp(eL[0], Rn[0], tt), lerp(eL[1], Rn[1], tt)];
        const p1 = [lerp(eB[0], Rs[0], tt), lerp(eB[1], Rs[1], tt)];
        g.strokeStyle = "rgba(12,8,8,0.34)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(p0[0], p0[1]);
        g.lineTo(p1[0], p1[1]);
        g.stroke();
        g.strokeStyle = "rgba(255,220,180,0.1)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(p0[0], p0[1] - 2);
        g.lineTo(p1[0], p1[1] - 2);
        g.stroke();
        const tiles = Math.round(w / 26);
        for (let k = 0;k < tiles; k++) {
          const u = (k + i % 2 * 0.5) / tiles;
          const x = lerp(p0[0], p1[0], u), y = lerp(p0[1], p1[1], u);
          g.strokeStyle = "rgba(12,8,8,0.22)";
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 7);
          g.stroke();
        }
      }
    }
    g.restore();
    g.strokeStyle = "rgba(18,12,10,0.75)";
    g.lineWidth = 3;
    g.lineJoin = "round";
    poly(g, roofPts);
    g.stroke();
    g.strokeStyle = cfg.ridge;
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(Rn[0], Rn[1]);
    g.lineTo(Rs[0], Rs[1]);
    g.stroke();
    g.strokeStyle = "rgba(255,240,210,0.35)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(Rn[0], Rn[1] - 2);
    g.lineTo(Rs[0], Rs[1] - 2);
    g.stroke();
    g.strokeStyle = "rgba(255,220,170,0.22)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(eL[0], eL[1]);
    g.lineTo(eB[0], eB[1]);
    g.stroke();
    if (kind !== "chapel") {
      const chBase = q(w * 0.18, -h * 0.16);
      const chX = chBase[0], chTop = chBase[1] - (wh + rh + 14);
      g.fillStyle = cfg.stone;
      g.fillRect(chX - 9, chTop, 18, 38);
      g.fillStyle = "rgba(255,220,170,0.18)";
      g.fillRect(chX - 9, chTop, 5, 38);
      g.fillStyle = "#3a332c";
      g.fillRect(chX - 12, chTop - 5, 24, 7);
      if (kind === "smithy") {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, chX, chTop - 4, 1, chX, chTop - 4, 30, [[0, "rgba(255,150,60,0.7)"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(chX, chTop - 4, 30, 0, TAU);
        g.fill();
        g.restore();
      }
      for (let k = 0;k < 4; k++) {
        const ph = (this.time * 0.16 + k / 4 + seed) % 1;
        const sx2 = chX + Math.sin(ph * 5 + k * 1.7 + seed * 6) * (5 + ph * 14) + ph * 16;
        const sy2 = chTop - 10 - ph * 58;
        g.fillStyle = `rgba(190,185,180,${(1 - ph) * 0.22})`;
        g.beginPath();
        g.arc(sx2, sy2, 6 + ph * 16, 0, TAU);
        g.fill();
      }
    }
    if (kind === "tavern") {
      const s0 = wallPt("R", 0.36, 0.82);
      g.strokeStyle = "#241810";
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(s0[0], s0[1]);
      g.lineTo(s0[0] + 30, s0[1]);
      g.stroke();
      g.strokeStyle = "#3c2a1a";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(s0[0] + 22, s0[1]);
      g.lineTo(s0[0] + 22, s0[1] + 9);
      g.stroke();
      g.fillStyle = "#4a2f1c";
      rr(g, s0[0] + 8, s0[1] + 9, 30, 20, 3);
      g.fill();
      g.strokeStyle = "#d0a764";
      g.lineWidth = 1.5;
      rr(g, s0[0] + 8, s0[1] + 9, 30, 20, 3);
      g.stroke();
      glowFill2(g, "#ffd98a", 6, () => {
        g.beginPath();
        g.arc(s0[0] + 23, s0[1] + 19, 4.4, 0, TAU);
        g.fill();
      });
    }
    if (kind === "smithy") {
      const ax = B[0] + 44, ay = B[1] - 4;
      g.fillStyle = "#1a1c20";
      g.beginPath();
      g.moveTo(ax - 12, ay - 14);
      g.lineTo(ax + 10, ay - 14);
      g.lineTo(ax + 8, ay - 8);
      g.lineTo(ax + 2, ay - 8);
      g.lineTo(ax + 5, ay);
      g.lineTo(ax - 7, ay);
      g.lineTo(ax - 4, ay - 8);
      g.lineTo(ax - 14, ay - 8);
      g.closePath();
      g.fill();
    }
  }
  propStall(g, p) {
    const w = p.w || 120, h = p.h || 74;
    const col = p.kind === "teal" ? ["#2f8a8a", "#1b5a60", "#e8d9b0"] : ["#a23f33", "#6f251f", "#f0dcb4"];
    const q = (dx, dy) => [(dx - dy) * AX, (dx + dy) * AY];
    const T = q(-w / 2, -h / 2), R = q(w / 2, -h / 2), B = q(w / 2, h / 2), L = q(-w / 2, h / 2);
    shadow(g, (w + h) * 0.46, (w + h) * 0.17, 0.42);
    const hgt = 26;
    poly(g, [L, B, [B[0], B[1] - hgt], [L[0], L[1] - hgt]]);
    g.fillStyle = "#5a3f28";
    g.fill();
    poly(g, [B, R, [R[0], R[1] - hgt], [B[0], B[1] - hgt]]);
    g.fillStyle = "#7a5738";
    g.fill();
    const g0 = [B[0] - 20, B[1] - hgt - 4];
    for (let k = 0;k < 4; k++) {
      g.fillStyle = ["#c26a4a", "#d9b25f", "#7f9e6a", "#8d6a9e"][k];
      g.beginPath();
      g.arc(g0[0] - 28 + k * 17, g0[1] - k % 2 * 3, 6, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.25)";
      g.beginPath();
      g.arc(g0[0] - 30 + k * 17, g0[1] - 2 - k % 2 * 3, 2, 0, TAU);
      g.fill();
    }
    const topY = -62;
    for (const [px, py, hh] of [[L[0], L[1], 74], [B[0] + 10, B[1] - 8, 70], [R[0], R[1], 68]]) {
      g.strokeStyle = "#3d2a1b";
      g.lineWidth = 5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px, py - hh);
      g.stroke();
      g.strokeStyle = "rgba(255,220,170,0.16)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(px - 1, py);
      g.lineTo(px - 1, py - hh);
      g.stroke();
    }
    const a0 = [L[0] - 8, L[1] - 78], a1 = [B[0] + 8, B[1] - 74], a2 = [R[0] + 6, R[1] - 72], a3 = [R[0] + 2, R[1] - 112], a4 = [B[0] - 14, B[1] - 102], a5 = [L[0] - 14, L[1] - 108];
    poly(g, [a0, a1, a4, a5]);
    g.fillStyle = col[0];
    g.fill();
    g.save();
    poly(g, [a0, a1, a4, a5]);
    g.clip();
    for (let k = 0;k < 7; k++) {
      const u0 = k / 7, u1 = (k + 0.5) / 7;
      poly(g, [[lerp(a0[0], a1[0], u0), lerp(a0[1], a1[1], u0)], [lerp(a0[0], a1[0], u1), lerp(a0[1], a1[1], u1)], [lerp(a5[0], a4[0], u1), lerp(a5[1], a4[1], u1)], [lerp(a5[0], a4[0], u0), lerp(a5[1], a4[1], u0)]]);
      g.fillStyle = col[2];
      g.globalAlpha = 0.9;
      g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
    poly(g, [a1, a2, a3, a4]);
    g.fillStyle = col[1];
    g.fill();
    g.strokeStyle = "rgba(20,12,10,0.55)";
    g.lineWidth = 2.4;
    poly(g, [a0, a1, a4, a5]);
    g.stroke();
    for (let k = 0;k < 7; k++) {
      const x0 = lerp(a0[0], a1[0], k / 7), y0 = lerp(a0[1], a1[1], k / 7);
      g.fillStyle = k % 2 ? col[2] : col[0];
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + (a1[0] - a0[0]) / 7, y0 + (a1[1] - a0[1]) / 7);
      g.quadraticCurveTo(x0 + (a1[0] - a0[0]) / 14, y0 + 13, x0, y0);
      g.fill();
    }
    g.strokeStyle = "#20140e";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(a1[0] - 14, a4[1] + 12);
    g.lineTo(a1[0] - 14, a4[1] + 26);
    g.stroke();
    g.save();
    g.shadowColor = "#ffc46b";
    g.shadowBlur = 14;
    g.fillStyle = "#ffe2a0";
    rr(g, a1[0] - 19, a4[1] + 26, 10, 13, 2.5);
    g.fill();
    g.restore();
    g.fillStyle = "#2a1c12";
    g.fillRect(a1[0] - 20, a4[1] + 23, 12, 4);
  }
  propMonument(g, p) {
    const time = this.time;
    shadow(g, 70, 26, 0.5);
    for (let i = 3;i >= 0; i--) {
      const rx = 64 - i * 11, ry = rx * 0.5, yy = -i * 5;
      g.fillStyle = i % 2 ? "#6c6558" : "#7a7263";
      ell(g, 0, yy, rx, ry);
      g.fill();
      g.strokeStyle = "rgba(20,16,12,0.45)";
      g.lineWidth = 2;
      ell(g, 0, yy, rx, ry);
      g.stroke();
      g.fillStyle = "rgba(255,230,190,0.12)";
      ell(g, 0, yy - 2, rx * 0.86, ry * 0.8);
      g.fill();
    }
    const baseY = -20;
    g.fillStyle = "#4e463b";
    g.fillRect(-22, baseY - 26, 44, 28);
    g.fillStyle = "#6b6152";
    g.beginPath();
    g.moveTo(-22, baseY - 26);
    g.lineTo(0, baseY - 34);
    g.lineTo(22, baseY - 26);
    g.lineTo(22, baseY - 22);
    g.lineTo(-22, baseY - 22);
    g.closePath();
    g.fill();
    g.fillStyle = "#3c352d";
    g.fillRect(-24, baseY - 30, 48, 6);
    g.fillStyle = lin(g, -12, 0, 12, 0, [[0, "#4f483e"], [0.5, "#8a8070"], [1, "#4a433a"]]);
    g.fillRect(-11, baseY - 88, 22, 62);
    for (let k = -2;k <= 2; k++) {
      g.strokeStyle = "rgba(0,0,0,0.22)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(k * 4.4, baseY - 84);
      g.lineTo(k * 4.4, baseY - 30);
      g.stroke();
    }
    const cy = baseY - 128;
    g.fillStyle = "#3b3229";
    g.beginPath();
    g.moveTo(-24, baseY - 88);
    g.lineTo(-17, baseY - 98);
    g.lineTo(17, baseY - 98);
    g.lineTo(24, baseY - 88);
    g.closePath();
    g.fill();
    g.fillStyle = "#4a4034";
    g.fillRect(-18, baseY - 104, 36, 8);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, cy, 2, 0, cy, 110, [[0, "rgba(255,205,110,0.75)"], [0.35, "rgba(255,160,70,0.28)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, cy, 110, 0, TAU);
    g.fill();
    g.restore();
    g.strokeStyle = "#8a6a3a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-15, baseY - 104);
    g.quadraticCurveTo(-19, cy, -12, cy + 22);
    g.moveTo(15, baseY - 104);
    g.quadraticCurveTo(19, cy, 12, cy + 22);
    g.stroke();
    g.beginPath();
    g.moveTo(-17, cy);
    g.lineTo(17, cy);
    g.stroke();
    g.fillStyle = "#4a4034";
    g.fillRect(-15, cy + 20, 30, 7);
    g.save();
    g.shadowColor = "#ffd27a";
    g.shadowBlur = 20;
    g.fillStyle = rad(g, -3, cy - 4, 1, 0, cy, 15, [[0, "#fffbe6"], [0.45, "#ffd98a"], [1, "#ff9d3c"]]);
    g.beginPath();
    g.arc(0, cy, 14 + Math.sin(time * 2.4) * 0.8, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#3f372d";
    g.beginPath();
    g.moveTo(-20, cy + 20);
    g.lineTo(0, cy - 46);
    g.lineTo(20, cy + 20);
    g.lineTo(12, cy + 22);
    g.lineTo(0, cy - 30);
    g.lineTo(-12, cy + 22);
    g.closePath();
    g.fill();
    g.fillStyle = "#8a6a3a";
    g.beginPath();
    g.arc(0, cy - 46, 4, 0, TAU);
    g.fill();
    for (const sx of [-1, 1]) {
      g.fillStyle = "#7a2f2a";
      poly(g, [[sx * 30, baseY - 60], [sx * 50, baseY - 54], [sx * 48, baseY - 10], [sx * 39, baseY - 18], [sx * 30, baseY - 8]]);
      g.fill();
      g.strokeStyle = "#e2b45c";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(sx * 38, baseY - 44);
      g.lineTo(sx * 38, baseY - 22);
      g.stroke();
    }
  }
  propGate(g, p) {
    const to = p.to || "mirefen";
    const pal = { town: ["#ffcf7a", "#b86a3a", "#ffe9b5"], mirefen: ["#6fe0c8", "#2f7f8a", "#d6fff5"], wolds: ["#ffb066", "#a34a2a", "#ffe0b0"], reach: ["#ff8a4a", "#8a2a2a", "#ffd0a8"], sanctum: ["#b78bff", "#5a3a9a", "#eadcff"] }[to] || ["#ffcf7a", "#b86a3a", "#ffe9b5"];
    const time = this.time;
    shadow(g, 78, 26, 0.5);
    ell(g, 0, 0, 64, 24);
    g.fillStyle = "#3a352e";
    g.fill();
    ell(g, 0, -4, 56, 20);
    g.fillStyle = "#554d42";
    g.fill();
    g.save();
    ell(g, 0, -66, 34, 66);
    g.fillStyle = rad(g, 0, -60, 4, 0, -66, 68, [[0, pal[2]], [0.28, pal[0]], [0.7, pal[1]], [1, "#0a0a12"]]);
    g.fill();
    g.clip();
    g.globalCompositeOperation = "lighter";
    for (let k = 0;k < 3; k++) {
      g.strokeStyle = k === 1 ? pal[2] : pal[0];
      g.globalAlpha = 0.45 - k * 0.1;
      g.lineWidth = 3.4 - k * 0.6;
      g.beginPath();
      for (let i = 0;i < 26; i++) {
        const tt = i / 25, a = tt * 5.2 + time * (0.9 + k * 0.35) + k * 2.1, rr2 = 6 + tt * 34 - k * 7;
        const x = Math.cos(a) * rr2 * 0.62, y = -66 + Math.sin(a) * rr2 * 1.58;
        if (i === 0)
          g.moveTo(x, y);
        else
          g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let k = 0;k < 10; k++) {
      const ph = (time * 0.35 + k / 10) % 1;
      const x = Math.sin(k * 2.3 + time * 0.6) * 24, y = -10 - ph * 106;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.fillStyle = pal[2];
      g.beginPath();
      g.arc(x, y, 1.6 + k % 2, 0, TAU);
      g.fill();
    }
    g.restore();
    const drawPillar = (sx) => {
      const px = sx * 46;
      g.fillStyle = lin(g, px - 13, 0, px + 13, 0, [[0, "#4a443b"], [0.45, "#8c8271"], [1, "#3f3a32"]]);
      rr(g, px - 13, -102, 26, 106, 3);
      g.fill();
      g.fillStyle = "#332e28";
      rr(g, px - 17, -110, 34, 12, 3);
      g.fill();
      g.fillStyle = "#7f7564";
      rr(g, px - 16, -8, 32, 12, 3);
      g.fill();
      g.strokeStyle = "rgba(20,16,12,0.4)";
      g.lineWidth = 1.6;
      for (let k = 0;k < 6; k++) {
        const yy = -92 + k * 16;
        g.beginPath();
        g.moveTo(px - 12, yy);
        g.lineTo(px + 12, yy);
        g.stroke();
      }
      g.save();
      g.strokeStyle = pal[0];
      g.shadowColor = pal[0];
      g.shadowBlur = 8;
      g.lineWidth = 2;
      g.globalAlpha = 0.7 + 0.3 * Math.sin(time * 2.2 + sx);
      g.beginPath();
      g.moveTo(px, -84);
      g.lineTo(px, -70);
      g.moveTo(px - 5, -78);
      g.lineTo(px + 5, -74);
      g.stroke();
      g.restore();
      g.fillStyle = "#7a7365";
      rr(g, px - 17, -122, 34, 13, 3);
      g.fill();
      g.fillStyle = "#2a1e14";
      g.fillRect(px - 2, -132, 4, 10);
      g.save();
      g.shadowColor = pal[0];
      g.shadowBlur = 12;
      g.fillStyle = pal[2];
      rr(g, px - 6, -142, 12, 12, 3);
      g.fill();
      g.restore();
      g.fillStyle = "#2a1e14";
      g.fillRect(px - 8, -145, 16, 4);
    };
    drawPillar(-1);
    drawPillar(1);
    for (let k = 0;k < 9; k++) {
      const a = Math.PI * (k / 8), x = Math.cos(a) * 46, y = -112 - Math.sin(a) * 26;
      g.save();
      g.translate(x, y);
      g.rotate(a - Math.PI / 2);
      g.fillStyle = k % 2 ? "#7e7463" : "#8f8573";
      rr(g, -12, -7, 24, 15, 3);
      g.fill();
      g.strokeStyle = "rgba(20,16,12,0.45)";
      g.lineWidth = 1.5;
      rr(g, -12, -7, 24, 15, 3);
      g.stroke();
      g.restore();
    }
    g.save();
    g.shadowColor = pal[0];
    g.shadowBlur = 12;
    g.strokeStyle = pal[2];
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(0, -140, 5, 0, TAU);
    g.moveTo(0, -135);
    g.lineTo(0, -128);
    g.stroke();
    g.restore();
    for (const sx of [-1, 1]) {
      const bx = sx * 62, sway = Math.sin(time * 1.6 + sx) * 3;
      g.fillStyle = "#7c2f2a";
      poly(g, [[bx, -108], [bx + sx * 14, -104], [bx + sx * 14 + sway, -62], [bx + sx * 7 + sway, -70], [bx + sway, -58]]);
      g.fill();
      g.strokeStyle = pal[0];
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(bx + sx * 7 + sway * 0.6, -94);
      g.lineTo(bx + sx * 7 + sway * 0.8, -74);
      g.stroke();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -4, 2, 0, -4, 70, [[0, pal[0] + "55"], [1, "rgba(0,0,0,0)"]]);
    ell(g, 0, -4, 70, 22);
    g.fill();
    g.restore();
    const label = p.label || zName(to);
    g.save();
    g.font = '600 12px "URW Gothic", "Nimbus Sans", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    const tw = g.measureText(label).width + 26;
    g.fillStyle = "rgba(10,12,18,0.82)";
    rr(g, -tw / 2, -182, tw, 22, 11);
    g.fill();
    g.strokeStyle = pal[0] + "99";
    g.lineWidth = 1.2;
    rr(g, -tw / 2, -182, tw, 22, 11);
    g.stroke();
    g.fillStyle = pal[2];
    g.fillText(label, 0, -170.5);
    g.restore();
  }
  propTree(g, p) {
    const r = p.r || 22, seed = hashNum(p.seed || 1), time = this.time;
    const sway = Math.sin(time * 0.9 + seed * 9) * 2.4;
    shadow(g, r * 2, r * 0.8, 0.4);
    const trW = r * 0.34;
    g.fillStyle = lin(g, -trW, 0, trW, 0, [[0, "#3a2a1d"], [0.55, "#6a4a30"], [1, "#2f2218"]]);
    g.beginPath();
    g.moveTo(-trW, 0);
    g.quadraticCurveTo(-trW * 0.7, -r * 1.2, -trW * 0.5 + sway * 0.4, -r * 2.1);
    g.lineTo(trW * 0.5 + sway * 0.4, -r * 2.1);
    g.quadraticCurveTo(trW * 0.7, -r * 1.2, trW, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = "#3a2a1d";
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-trW * 0.6, 0);
    g.quadraticCurveTo(-r * 0.7, 2, -r * 0.85, 6);
    g.moveTo(trW * 0.6, 0);
    g.quadraticCurveTo(r * 0.7, 2, r * 0.85, 6);
    g.stroke();
    g.strokeStyle = "#4a3422";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -r * 1.7);
    g.quadraticCurveTo(-r * 0.8, -r * 2.2, -r * 1.2 + sway, -r * 2.9);
    g.moveTo(0, -r * 1.7);
    g.quadraticCurveTo(r * 0.7, -r * 2.3, r * 1.1 + sway, -r * 3);
    g.stroke();
    const cy = -r * 3.2;
    const blobs = [[-r * 0.9 + sway * 0.5, cy + r * 0.5, r * 1.15, "#2f4a2b"], [r * 0.95 + sway * 0.6, cy + r * 0.45, r * 1.25, "#2c4529"], [0 + sway, cy - r * 0.55, r * 1.45, "#35552f"], [-r * 0.55 + sway * 0.8, cy - r * 0.15, r * 1.1, "#466a38"], [r * 0.45 + sway * 0.8, cy - r * 0.3, r * 1.15, "#3f6134"]];
    for (const [cx, cy2, cr, col] of blobs) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, cy2, cr, 0, TAU);
      g.fill();
      for (let k = 0;k < 5; k++) {
        const a = seed * 4 + k * 1.3;
        g.beginPath();
        g.arc(cx + Math.cos(a) * cr * 0.7, cy2 + Math.sin(a) * cr * 0.7, cr * 0.42, 0, TAU);
        g.fill();
      }
    }
    for (const [ox, oy, cr, col] of [[-r * 0.55 + sway * 0.8, cy - r * 0.75, r * 0.92, "rgba(150,188,92,0.85)"], [-r * 1 + sway * 0.6, cy + r * 0.25, r * 0.62, "rgba(116,152,78,0.7)"], [r * 0.35 + sway * 0.8, cy - r * 1, r * 0.62, "rgba(170,196,96,0.65)"]]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(ox, oy, cr, 0, TAU);
      g.fill();
    }
    for (let k = 0;k < 7; k++) {
      const a = seed * 9 + k * 2.1, rad2 = r * (0.4 + k % 3 * 0.35);
      g.fillStyle = k % 2 ? "rgba(210,196,110,0.4)" : "rgba(24,40,24,0.35)";
      g.beginPath();
      g.arc(Math.cos(a) * rad2 + sway, cy - r * 0.3 + Math.sin(a) * rad2 * 0.7, r * 0.16, 0, TAU);
      g.fill();
    }
  }
  propMireTree(g, p) {
    const r = p.r || 24, seed = hashNum(p.seed || 1), time = this.time;
    const sway = Math.sin(time * 0.7 + seed * 8) * 3;
    shadow(g, r * 2.1, r * 0.8, 0.45);
    g.fillStyle = "#242a22";
    for (const sx of [-1, 0.2, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.2, -r * 0.9);
      g.quadraticCurveTo(sx * r * 0.8, -r * 0.3, sx * r * 1.25, 4);
      g.lineTo(sx * r * 0.55, 4);
      g.quadraticCurveTo(sx * r * 0.4, -r * 0.4, 0, -r * 0.8);
      g.closePath();
      g.fill();
    }
    g.fillStyle = lin(g, -r * 0.35, 0, r * 0.35, 0, [[0, "#20281f"], [0.5, "#465042"], [1, "#1c221c"]]);
    g.beginPath();
    g.moveTo(-r * 0.55, 0);
    g.quadraticCurveTo(-r * 0.3, -r * 1.4, -r * 0.4 + sway * 0.4, -r * 2.4);
    g.lineTo(r * 0.35 + sway * 0.4, -r * 2.5);
    g.quadraticCurveTo(r * 0.35, -r * 1.3, r * 0.55, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(130,150,110,0.3)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-r * 0.2, -r * 0.3);
    g.quadraticCurveTo(-r * 0.1, -r * 1.2, -r * 0.15 + sway * 0.4, -r * 2.2);
    g.stroke();
    g.strokeStyle = "#28332a";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -r * 2.1);
    g.quadraticCurveTo(-r * 1.1, -r * 2.5, -r * 1.5 + sway, -r * 3.4);
    g.moveTo(0, -r * 2.2);
    g.quadraticCurveTo(r * 1, -r * 2.8, r * 1.4 + sway, -r * 3.6);
    g.stroke();
    const cy = -r * 3.4;
    for (const [cx, cy2, cr, col] of [[-r * 1 + sway * 0.5, cy + r * 0.1, r * 1.05, "#1d3730"], [r * 1 + sway * 0.6, cy + r * 0.15, r * 1.15, "#1a322c"], [sway, cy - r * 0.5, r * 1.3, "#244440"], [-r * 0.45 + sway * 0.8, cy - r * 0.6, r * 0.9, "#2d5450"], [r * 0.5 + sway * 0.8, cy - r * 0.5, r * 0.95, "#28504a"]]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, cy2, cr, 0, TAU);
      g.fill();
      for (let k = 0;k < 4; k++) {
        const a = k * 1.4 + seed * 3;
        g.beginPath();
        g.arc(cx + Math.cos(a) * cr * 0.72, cy2 + Math.sin(a) * cr * 0.5, cr * 0.45, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = "rgba(104,170,140,0.34)";
    g.beginPath();
    g.arc(-r * 0.4 + sway * 0.8, cy - r * 0.9, r * 0.62, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(150,205,160,0.26)";
    g.beginPath();
    g.arc(-r * 0.8 + sway * 0.8, cy - r * 0.6, r * 0.36, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(110,160,110,0.55)";
    g.lineWidth = 2;
    g.lineCap = "round";
    for (let k = 0;k < 9; k++) {
      const a = seed * 5 + k * 0.73, mx = Math.cos(a) * r * 1.4 + sway, my = cy + Math.sin(a * 1.3) * r * 0.5 + r * 0.4;
      const len = r * (0.7 + (k * 0.37 + seed) % 0.8);
      const sw = Math.sin(time * 1.1 + k) * 2.4;
      g.beginPath();
      g.moveTo(mx, my);
      g.quadraticCurveTo(mx + sw, my + len * 0.5, mx + sw * 1.6, my + len);
      g.stroke();
      if (k % 2 === 0) {
        g.fillStyle = "rgba(140,200,220,0.28)";
        g.beginPath();
        g.arc(mx + sw * 1.6, my + len, 2.4, 0, TAU);
        g.fill();
      }
    }
  }
  propDeadTree(g, p) {
    const r = p.r || 24, seed = hashNum(p.seed || 1), time = this.time;
    shadow(g, r * 1.6, r * 0.55, 0.4);
    g.fillStyle = "#1c1615";
    const trunk = () => {
      g.beginPath();
      g.moveTo(-r * 0.42, 0);
      g.quadraticCurveTo(-r * 0.25, -r * 1.1, -r * 0.3, -r * 2);
      g.lineTo(r * 0.25, -r * 2);
      g.quadraticCurveTo(r * 0.3, -r * 1.1, r * 0.42, 0);
      g.closePath();
      g.fill();
    };
    trunk();
    g.strokeStyle = "#1c1615";
    g.lineCap = "round";
    g.lineJoin = "round";
    const branch = (x0, y0, ang, len, w, depth) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + Math.cos(ang + 0.25) * len * 0.5, y0 + Math.sin(ang + 0.25) * len * 0.5, x1, y1);
      g.stroke();
      if (depth > 0) {
        branch(x1, y1, ang - 0.55 - seed * 0.2, len * 0.62, w * 0.65, depth - 1);
        branch(x1, y1, ang + 0.4 + seed * 0.2, len * 0.58, w * 0.6, depth - 1);
      }
    };
    branch(0, -r * 1.9, -Math.PI / 2 - 0.45, r * 1.1, r * 0.2, 2);
    branch(0, -r * 1.8, -Math.PI / 2 + 0.5, r * 1.2, r * 0.2, 2);
    branch(0, -r * 1.5, -Math.PI / 2 + 0.05, r * 1.25, r * 0.17, 2);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "#ff8a3a";
    g.shadowColor = "#ff7a2a";
    g.shadowBlur = 8;
    g.lineWidth = 1.8;
    g.globalAlpha = 0.65 + 0.25 * Math.sin(time * 2 + seed * 5);
    g.beginPath();
    g.moveTo(-r * 0.1, -r * 0.25);
    g.lineTo(r * 0.08, -r * 0.65);
    g.lineTo(-r * 0.05, -r * 0.95);
    g.lineTo(r * 0.08, -r * 1.3);
    g.stroke();
    g.beginPath();
    g.moveTo(r * 0.05, -r * 1.5);
    g.lineTo(r * 0.4, -r * 2);
    g.stroke();
    g.restore();
    for (let k = 0;k < 4; k++) {
      const a = seed * 7 + k * 1.4;
      g.fillStyle = "rgba(160,80,40,0.5)";
      g.save();
      g.translate(Math.cos(a) * r * 1.2, -r * 2.4 + Math.sin(a) * r * 0.5);
      g.rotate(a);
      g.beginPath();
      g.ellipse(0, 0, 3.4, 1.6, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  propRock(g, p) {
    const r = p.r || 20, seed = hashNum(p.seed || 1);
    shadow(g, r * 1.35, r * 0.5, 0.4);
    const pts = [];
    for (let k = 0;k < 7; k++) {
      const a = k / 7 * TAU, rr2 = r * (0.75 + (k * 0.618 + seed) % 0.45);
      pts.push([Math.cos(a) * rr2 * 1.15, -r * 0.55 + Math.sin(a) * rr2 * 0.72 - (k % 3 === 0 ? r * 0.15 : 0)]);
    }
    poly(g, pts);
    g.fillStyle = lin(g, -r, -r, r, 0, [[0, "#6f6c66"], [0.5, "#4c4a47"], [1, "#2c2b2c"]]);
    g.fill();
    g.strokeStyle = "rgba(16,14,14,0.6)";
    g.lineWidth = 2;
    poly(g, pts);
    g.stroke();
    g.fillStyle = "rgba(190,185,175,0.28)";
    poly(g, [[-r * 0.55, -r * 0.75], [r * 0.05, -r * 1.12], [r * 0.55, -r * 0.7], [r * 0.1, -r * 0.48]]);
    g.fill();
    g.strokeStyle = "rgba(10,10,10,0.5)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-r * 0.1, -r * 0.5);
    g.lineTo(r * 0.12, -r * 0.25);
    g.lineTo(-r * 0.05, 0);
    g.stroke();
    g.fillStyle = "rgba(82,120,66,0.55)";
    g.beginPath();
    g.ellipse(-r * 0.4, -r * 0.15, r * 0.3, r * 0.14, -0.3, 0, TAU);
    g.fill();
  }
  propRuin(g, p) {
    const r = p.r || 28, seed = hashNum(p.seed || 1), teal = this.zone.ambient === "mirefen" || this.zone.ambient === "sanctum";
    const glowC = this.zone.ambient === "sanctum" ? "#b78bff" : this.zone.ambient === "reach" ? "#ff8a4a" : "#6fe0c8";
    shadow(g, r * 1.5, r * 0.55, 0.45);
    g.fillStyle = "#5b574f";
    rr(g, -r * 1.05, -r * 0.34, r * 2.1, r * 0.42, 3);
    g.fill();
    g.fillStyle = "#777265";
    rr(g, -r * 0.95, -r * 0.5, r * 1.9, r * 0.24, 3);
    g.fill();
    for (const [ox, hh, ww] of [[-r * 0.62, r * 1.5, r * 0.32], [r * 0.55, r * 0.9, r * 0.36]]) {
      g.fillStyle = lin(g, ox - ww, 0, ox + ww, 0, [[0, "#4a4842"], [0.5, "#8a8678"], [1, "#3f3d39"]]);
      g.beginPath();
      g.moveTo(ox - ww, -r * 0.42);
      g.lineTo(ox - ww * 0.9, -hh);
      g.lineTo(ox - ww * 0.2 + seed * 8 % 10, -hh - 5);
      g.lineTo(ox + ww * 0.75, -hh + 8);
      g.lineTo(ox + ww, -r * 0.42);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(20,18,16,0.45)";
      g.lineWidth = 1.6;
      g.stroke();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.beginPath();
      g.moveTo(ox - ww * 0.3, -r * 0.5);
      g.lineTo(ox - ww * 0.25, -hh + 6);
      g.moveTo(ox + ww * 0.3, -r * 0.5);
      g.lineTo(ox + ww * 0.3, -hh + 8);
      g.stroke();
    }
    g.fillStyle = "#63605a";
    g.save();
    g.translate(r * 0.1, -r * 0.42);
    g.rotate(-0.16);
    rr(g, -r * 0.8, -r * 0.24, r * 1.6, r * 0.26, 3);
    g.fill();
    g.restore();
    g.save();
    g.strokeStyle = glowC;
    g.shadowColor = glowC;
    g.shadowBlur = 8;
    g.lineWidth = 2;
    g.globalAlpha = 0.7 + 0.25 * Math.sin(this.time * 1.8 + seed * 4);
    g.beginPath();
    g.moveTo(-r * 0.62, -r * 0.9);
    g.lineTo(-r * 0.62, -r * 1.2);
    g.moveTo(-r * 0.74, -r * 1.1);
    g.lineTo(-r * 0.5, -r * 1.02);
    g.stroke();
    g.restore();
    g.fillStyle = "rgba(80,112,64,0.5)";
    g.beginPath();
    g.ellipse(-r * 0.4, -r * 0.46, r * 0.55, r * 0.14, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(r * 0.6, -r * 0.85, r * 0.3, r * 0.12, -0.3, 0, TAU);
    g.fill();
  }
  propSpire(g, p) {
    const r = p.r || 26, seed = hashNum(p.seed || 1);
    shadow(g, r * 1.5, r * 0.55, 0.45);
    for (const [ox, hh, ww] of [[-r * 0.5, r * 1.6, r * 0.34], [r * 0.45, r * 2.2, r * 0.38], [0, r * 3, r * 0.48]]) {
      const pts = [[ox - ww, 0], [ox - ww * 0.6, -hh * 0.5], [ox + (seed - 0.5) * ww, -hh], [ox + ww * 0.55, -hh * 0.55], [ox + ww, 0]];
      poly(g, pts);
      g.fillStyle = lin(g, ox - ww, 0, ox + ww, 0, [[0, "#14111c"], [0.5, "#352c48"], [1, "#0d0b14"]]);
      g.fill();
      g.strokeStyle = "rgba(160,120,230,0.35)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(ox - ww * 0.55, -hh * 0.45);
      g.lineTo(ox, -hh);
      g.stroke();
      g.strokeStyle = "rgba(255,140,70,0.3)";
      g.beginPath();
      g.moveTo(ox + ww * 0.5, -hh * 0.4);
      g.lineTo(ox + 1, -hh * 0.92);
      g.stroke();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -r * 0.9, 2, 0, -r * 0.9, r * 2.2, [[0, "rgba(160,110,255,0.16)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -r * 0.9, r * 2.2, 0, TAU);
    g.fill();
    g.restore();
  }
  propCrystal(g, p) {
    const r = p.r || 22, seed = hashNum(p.seed || 1), time = this.time;
    shadow(g, r * 1.2, r * 0.45, 0.35);
    const cols = this.zone.ambient === "reach" ? ["#b78bff", "#7a5aff", "#ffd6ff"] : ["#b78bff", "#7a5aff", "#e6d9ff"];
    const pulse = 0.7 + 0.3 * Math.sin(time * 2 + seed * 6);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -r * 0.8, 2, 0, -r * 0.8, r * 2.2, [[0, "rgba(170,120,255," + 0.34 * pulse + ")"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -r * 0.8, r * 2.2, 0, TAU);
    g.fill();
    g.restore();
    for (const [ox, hh, ww, tilt] of [[-r * 0.45, r * 1.15, r * 0.28, -0.22], [r * 0.5, r * 1, r * 0.24, 0.3], [0, r * 2, r * 0.36, 0.05]]) {
      g.save();
      g.translate(ox, 0);
      g.rotate(tilt);
      poly(g, [[-ww, 0], [-ww * 0.9, -hh * 0.7], [0, -hh], [ww * 0.85, -hh * 0.62], [ww, 0]]);
      g.fillStyle = lin(g, -ww, 0, ww, -hh * 0.5, [[0, "#3a2a6e"], [0.5, cols[1]], [1, cols[2]]]);
      g.fill();
      poly(g, [[0, 0], [-ww * 0.9, -hh * 0.7], [0, -hh], [ww * 0.2, -hh * 0.4]]);
      g.fillStyle = "rgba(255,255,255,0.2)";
      g.fill();
      g.strokeStyle = cols[2];
      g.lineWidth = 1.2;
      g.globalAlpha = 0.7;
      poly(g, [[-ww, 0], [-ww * 0.9, -hh * 0.7], [0, -hh], [ww * 0.85, -hh * 0.62], [ww, 0]]);
      g.stroke();
      g.restore();
    }
    for (let k = 0;k < 4; k++) {
      const ph = (time * 0.4 + k * 0.27 + seed) % 1;
      g.fillStyle = cols[2];
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.beginPath();
      g.arc(Math.sin(k * 2 + seed * 9) * r * 0.7, -r * (0.5 + ph * 1.8), 1.8, 0, TAU);
      g.fill();
    }
  }
  propPillar(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, hh = 112 + seed * 30;
    shadow(g, 34, 13, 0.45);
    g.fillStyle = "#332e52";
    rr(g, -22, -14, 44, 18, 3);
    g.fill();
    g.fillStyle = "#443d6a";
    rr(g, -18, -24, 36, 12, 2);
    g.fill();
    g.fillStyle = lin(g, -15, 0, 15, 0, [[0, "#241f3e"], [0.4, "#5a5188"], [0.75, "#3e3764"], [1, "#1f1b36"]]);
    g.beginPath();
    g.moveTo(-13, -24);
    g.lineTo(-11, -hh);
    g.lineTo(11, -hh);
    g.lineTo(13, -24);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(10,8,20,0.5)";
    g.lineWidth = 1.8;
    for (const x of [-6, 0, 6]) {
      g.beginPath();
      g.moveTo(x, -28);
      g.lineTo(x * 0.86, -hh + 4);
      g.stroke();
    }
    g.strokeStyle = "rgba(0,0,0,0.4)";
    g.beginPath();
    g.moveTo(-12, -hh * 0.55);
    g.lineTo(-2, -hh * 0.62);
    g.lineTo(4, -hh * 0.5);
    g.stroke();
    g.fillStyle = "#4c4576";
    rr(g, -18, -hh - 12, 36, 13, 3);
    g.fill();
    g.fillStyle = "#625a94";
    rr(g, -22, -hh - 20, 44, 9, 2);
    g.fill();
    g.save();
    g.strokeStyle = "#b78bff";
    g.shadowColor = "#9a6aff";
    g.shadowBlur = 10;
    g.lineWidth = 2;
    g.globalAlpha = 0.65 + 0.3 * Math.sin(time * 1.8 + seed * 8);
    g.beginPath();
    g.moveTo(0, -hh * 0.78);
    g.lineTo(-6, -hh * 0.68);
    g.lineTo(6, -hh * 0.64);
    g.lineTo(0, -hh * 0.52);
    g.moveTo(-6, -hh * 0.78);
    g.lineTo(6, -hh * 0.56);
    g.stroke();
    g.restore();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -hh - 26, 1, 0, -hh - 26, 40, [[0, "rgba(185,140,255,0.75)"], [0.4, "rgba(130,240,220,0.25)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -hh - 26, 40, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.shadowColor = "#b78bff";
    g.shadowBlur = 12;
    g.fillStyle = "#d6c4ff";
    poly(g, [[0, -hh - 34], [5, -hh - 26], [0, -hh - 18], [-5, -hh - 26]]);
    g.fill();
    g.restore();
    g.fillStyle = "rgba(100,200,180,0.35)";
    g.beginPath();
    g.ellipse(-14, -30, 7, 14, 0.3, 0, TAU);
    g.fill();
  }
  propLantern(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time;
    shadow(g, 16, 6, 0.35);
    g.fillStyle = lin(g, -3, 0, 3, 0, [[0, "#241a12"], [0.5, "#5c4732"], [1, "#241a12"]]);
    rr(g, -2.6, -74, 5.2, 76, 2);
    g.fill();
    g.fillStyle = "#3a2c1e";
    rr(g, -6, -8, 12, 8, 2);
    g.fill();
    g.strokeStyle = "#3a2c1e";
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -70);
    g.quadraticCurveTo(10, -80, 17, -72);
    g.stroke();
    const lx = 17, ly = -64 + Math.sin(time * 1.4 + seed * 6) * 1.2;
    g.strokeStyle = "#22170f";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(17, -72);
    g.lineTo(lx, ly - 10);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, lx, ly, 2, lx, ly, 64, [[0, "rgba(255,196,100,0.62)"], [0.4, "rgba(255,160,70,0.22)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(lx, ly, 64, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#2a1d12";
    rr(g, lx - 7, ly - 11, 14, 4, 1.5);
    g.fill();
    rr(g, lx - 6, ly + 7, 12, 4, 1.5);
    g.fill();
    g.save();
    g.shadowColor = "#ffcf7a";
    g.shadowBlur = 12;
    g.fillStyle = rad(g, lx - 1, ly - 2, 0.5, lx, ly, 8, [[0, "#fff8dc"], [0.5, "#ffd27a"], [1, "#ff9d3c"]]);
    rr(g, lx - 5, ly - 8, 10, 15, 2.5);
    g.fill();
    g.restore();
    g.strokeStyle = "#2a1d12";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(lx, ly - 8);
    g.lineTo(lx, ly + 7);
    g.moveTo(lx - 5, ly);
    g.lineTo(lx + 5, ly);
    g.stroke();
    g.fillStyle = "rgba(255,250,220,0.95)";
    g.beginPath();
    g.ellipse(lx, ly + 1 + Math.sin(time * 9 + seed) * 0.8, 2, 4, 0, 0, TAU);
    g.fill();
  }
  propBanner(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time;
    shadow(g, 14, 5, 0.3);
    g.fillStyle = "#3a2a1c";
    rr(g, -2.4, -98, 4.8, 100, 2);
    g.fill();
    g.fillStyle = "#c9a15c";
    g.beginPath();
    g.arc(0, -99, 4, 0, TAU);
    g.fill();
    g.strokeStyle = "#3a2a1c";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(-14, -90);
    g.lineTo(16, -90);
    g.stroke();
    const sw = Math.sin(time * 2 + seed * 8) * 4, sw2 = Math.sin(time * 2.3 + seed * 8 + 1) * 5;
    const cloth = [[-12, -90], [14, -90], [13, -44], [7 + sw2, -36], [1 + sw2 * 0.5, -44], [-5 + sw2, -35], [-12, -42]];
    poly(g, cloth);
    g.fillStyle = lin(g, -12, -90, 12, -40, [[0, "#8f332c"], [0.6, "#6e2622"], [1, "#4c1a18"]]);
    g.fill();
    g.strokeStyle = "rgba(20,10,10,0.5)";
    g.lineWidth = 1.6;
    poly(g, cloth);
    g.stroke();
    g.save();
    g.translate(1 + sw * 0.3, -66);
    g.strokeStyle = "#e8c069";
    g.fillStyle = "#e8c069";
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, 6, 0, TAU);
    g.stroke();
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(0, -6);
    g.moveTo(-3, -3);
    g.lineTo(3, -3);
    g.moveTo(-3, 3);
    g.lineTo(3, 3);
    g.stroke();
    g.fillStyle = "rgba(255,225,160,0.9)";
    g.beginPath();
    g.arc(0, 0, 2.6, 0, TAU);
    g.fill();
    g.restore();
    g.strokeStyle = "rgba(232,192,105,0.75)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-11, -85);
    g.lineTo(13, -85);
    g.stroke();
  }
  propBarrel(g, p) {
    shadow(g, 17, 6.5, 0.4);
    const cx = 14, cy = 28, hh = 30;
    g.fillStyle = lin(g, -cx, 0, cx, 0, [[0, "#3c2a1a"], [0.35, "#7b5734"], [0.7, "#5c3f26"], [1, "#2e2014"]]);
    rr(g, -cx, -hh, cx * 2, hh, 7);
    g.fill();
    g.fillStyle = "#8a633c";
    ell(g, 0, -hh, cx, 6);
    g.fill();
    g.fillStyle = "#5a3e24";
    ell(g, 0, -hh, cx * 0.82, 4.2);
    g.fill();
    g.strokeStyle = "rgba(20,12,8,0.5)";
    g.lineWidth = 1.2;
    for (const x of [-7, 0, 7]) {
      g.beginPath();
      g.moveTo(x, -hh + 3);
      g.lineTo(x, -3);
      g.stroke();
    }
    g.strokeStyle = "#2c2a2c";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-cx, -hh + 8);
    g.quadraticCurveTo(0, -hh + 12, cx, -hh + 8);
    g.moveTo(-cx, -9);
    g.quadraticCurveTo(0, -5, cx, -9);
    g.stroke();
    g.strokeStyle = "rgba(200,200,210,0.25)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-cx + 3, -hh + 6);
    g.quadraticCurveTo(0, -hh + 10, cx - 3, -hh + 6);
    g.stroke();
  }
  propCrate(g, p) {
    const seed = hashNum(p.seed || 1), s = 15 + seed * 3;
    shadow(g, s * 1.5, s * 0.55, 0.4);
    const q = (dx, dy) => [(dx - dy) * AX, (dx + dy) * AY];
    const T = q(-s, -s), R = q(s, -s), B = q(s, s), L = q(-s, s), h = s * 1.5;
    poly(g, [L, B, [B[0], B[1] - h], [L[0], L[1] - h]]);
    g.fillStyle = "#5c4228";
    g.fill();
    poly(g, [B, R, [R[0], R[1] - h], [B[0], B[1] - h]]);
    g.fillStyle = "#7d5b37";
    g.fill();
    poly(g, [[L[0], L[1] - h], [B[0], B[1] - h], R ? [R[0], R[1] - h] : [0, 0], T ? [T[0], T[1] - h] : [0, 0]]);
    g.fillStyle = "#98744a";
    g.fill();
    g.strokeStyle = "rgba(28,18,10,0.55)";
    g.lineWidth = 1.6;
    poly(g, [L, B, [B[0], B[1] - h], [L[0], L[1] - h]]);
    g.stroke();
    poly(g, [B, R, [R[0], R[1] - h], [B[0], B[1] - h]]);
    g.stroke();
    g.beginPath();
    g.moveTo(L[0], L[1] - h * 0.5);
    g.lineTo(B[0], B[1] - h * 0.5);
    g.lineTo(R[0], R[1] - h * 0.5);
    g.stroke();
    g.beginPath();
    g.moveTo(B[0], B[1] - 2);
    g.lineTo(B[0], B[1] - h);
    g.stroke();
    g.strokeStyle = "rgba(40,26,14,0.65)";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(B[0] + 2, B[1] - h + 4);
    g.lineTo(R[0] - 2, R[1] - 4);
    g.stroke();
  }
  propBench(g, p) {
    shadow(g, 30, 8, 0.32);
    g.strokeStyle = "#3a2a1c";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-20, 0);
    g.lineTo(-20, -12);
    g.moveTo(20, 4);
    g.lineTo(20, -8);
    g.moveTo(-6, 3);
    g.lineTo(-6, -10);
    g.stroke();
    g.save();
    g.rotate(-0.18);
    g.fillStyle = "#6f5032";
    rr(g, -30, -16, 60, 9, 2);
    g.fill();
    g.fillStyle = "#8a6743";
    rr(g, -30, -19, 60, 5, 2);
    g.fill();
    g.fillStyle = "#5a3f28";
    rr(g, -30, -36, 60, 7, 2);
    g.fill();
    g.fillStyle = "#7b5a38";
    rr(g, -30, -38, 60, 4, 2);
    g.fill();
    g.strokeStyle = "#3a2a1c";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(-24, -16);
    g.lineTo(-24, -36);
    g.moveTo(24, -12);
    g.lineTo(24, -34);
    g.stroke();
    g.restore();
  }
  propCart(g, p) {
    const seed = hashNum(p.seed || 1);
    shadow(g, 48, 15, 0.42);
    for (const [wx, wy, wr] of [[-26, -1, 15], [26, 5, 14]]) {
      g.strokeStyle = "#2c1e14";
      g.lineWidth = 3.6;
      g.fillStyle = "rgba(30,20,14,0.3)";
      g.beginPath();
      g.arc(wx, wy - wr, wr, 0, TAU);
      g.fill();
      g.stroke();
      g.strokeStyle = "#6b4e33";
      g.lineWidth = 2;
      for (let k = 0;k < 6; k++) {
        const a = k * Math.PI / 6;
        g.beginPath();
        g.moveTo(wx - Math.cos(a) * wr * 0.85, wy - wr - Math.sin(a) * wr * 0.85);
        g.lineTo(wx + Math.cos(a) * wr * 0.85, wy - wr + Math.sin(a) * wr * 0.85);
        g.stroke();
      }
    }
    g.fillStyle = "#5c4228";
    poly(g, [[-40, -24], [8, -42], [44, -28], [-4, -10]]);
    g.fill();
    g.fillStyle = "#7c5b38";
    poly(g, [[-40, -24], [-4, -10], [-4, -2], [-40, -16]]);
    g.fill();
    g.fillStyle = "#94714a";
    poly(g, [[-4, -10], [44, -28], [44, -20], [-4, -2]]);
    g.fill();
    g.fillStyle = "#b39a6e";
    g.beginPath();
    g.ellipse(-14, -34, 13, 10, -0.2, 0, TAU);
    g.fill();
    g.fillStyle = "#cdb485";
    g.beginPath();
    g.ellipse(-16, -37, 8, 6, -0.2, 0, TAU);
    g.fill();
    g.fillStyle = "#8a6a45";
    g.beginPath();
    g.ellipse(10, -38, 11, 9, 0.1, 0, TAU);
    g.fill();
    g.fillStyle = "#6f5636";
    rr(g, 22, -46, 13, 22, 4);
    g.fill();
    g.fillStyle = "#2c2a2c";
    rr(g, 22, -42, 13, 3, 1);
    g.fill();
    rr(g, 22, -32, 13, 3, 1);
    g.fill();
    g.strokeStyle = "#3a2a1c";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-36, -16);
    g.lineTo(-56, -8);
    g.stroke();
  }
  propWheelbarrow(g, p) {
    shadow(g, 28, 9, 0.35);
    g.strokeStyle = "#3a2a1c";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(22, -28);
    g.lineTo(46, -20);
    g.moveTo(4, -14);
    g.lineTo(4, -18);
    g.stroke();
    g.strokeStyle = "#2c1e14";
    g.lineWidth = 3.4;
    g.beginPath();
    g.arc(8, -9, 9, 0, TAU);
    g.stroke();
    g.fillStyle = "#6b4d32";
    poly(g, [[-28, -28], [16, -32], [22, -14], [-14, -8]]);
    g.fill();
    g.fillStyle = "#8a6642";
    poly(g, [[-28, -28], [16, -32], [17, -28], [-27, -24]]);
    g.fill();
    g.fillStyle = "#9a8a6a";
    g.beginPath();
    g.ellipse(-4, -26, 16, 5, -0.1, 0, TAU);
    g.fill();
    g.strokeStyle = "#4a3522";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-28, -28);
    g.lineTo(-14, -8);
    g.lineTo(22, -14);
    g.stroke();
  }
  propSignpost(g, p) {
    shadow(g, 13, 5, 0.32);
    g.fillStyle = lin(g, -3, 0, 3, 0, [[0, "#33241a"], [0.5, "#6a4e34"], [1, "#33241a"]]);
    rr(g, -3, -60, 6, 64, 2);
    g.fill();
    const board = (y, dir, col) => {
      g.save();
      g.translate(0, y);
      g.rotate(dir);
      g.fillStyle = col;
      rr(g, -22, -8, 44, 15, 2);
      g.fill();
      g.strokeStyle = "rgba(20,12,8,0.5)";
      g.lineWidth = 1.4;
      rr(g, -22, -8, 44, 15, 2);
      g.stroke();
      g.fillStyle = "rgba(255,235,200,0.55)";
      g.fillRect(-16, -3, 26, 1.8);
      g.fillRect(-16, 1.5, 18, 1.8);
      g.restore();
    };
    board(-48, -0.12, "#9a7648");
    board(-28, 0.1, "#84633c");
  }
  propAnvil(g, p) {
    shadow(g, 22, 7, 0.4);
    g.fillStyle = "#4f3826";
    rr(g, -16, -16, 32, 18, 5);
    g.fill();
    g.fillStyle = "#7b5c3c";
    ell(g, 0, -16, 16, 5.5);
    g.fill();
    g.fillStyle = "#272b31";
    g.beginPath();
    g.moveTo(-20, -36);
    g.lineTo(16, -36);
    g.lineTo(15, -30);
    g.lineTo(5, -29);
    g.lineTo(8, -22);
    g.lineTo(12, -18);
    g.lineTo(-12, -18);
    g.lineTo(-8, -22);
    g.lineTo(-5, -29);
    g.lineTo(-26, -29);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(190,200,215,0.32)";
    g.fillRect(-19, -36, 34, 2.2);
    g.strokeStyle = "#14161a";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(8, -30);
    g.lineTo(8, -18);
    g.stroke();
  }
  propFlowers(g, p) {
    const seed = hashNum(p.seed || 1);
    for (let k = 0;k < 9; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 34, y = ((k * 0.37 + seed * 2) % 1 - 0.5) * 16;
      g.strokeStyle = "#4f7038";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (k % 3 - 1) * 2, y - 9 - k % 2 * 4);
      g.stroke();
      g.fillStyle = ["#f0cd75", "#e88a7a", "#f2ead8", "#c993e0", "#f0a25c"][k % 5];
      g.beginPath();
      g.arc(x + (k % 3 - 1) * 2, y - 12 - k % 2 * 4, 3.4, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,245,200,0.8)";
      g.beginPath();
      g.arc(x + (k % 3 - 1) * 2, y - 12 - k % 2 * 4, 1.3, 0, TAU);
      g.fill();
    }
    g.fillStyle = "rgba(40,70,34,0.7)";
    g.beginPath();
    g.ellipse(0, 2, 20, 7, 0, 0, TAU);
    g.fill();
  }
  propBones(g, p) {
    const seed = hashNum(p.seed || 1);
    g.save();
    g.rotate((seed - 0.5) * 1.2);
    g.fillStyle = "rgba(212,204,184,0.72)";
    g.beginPath();
    g.ellipse(-6, -4, 7, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#2a2824";
    g.beginPath();
    g.arc(-8, -4, 1.7, 0, TAU);
    g.arc(-3.6, -4, 1.7, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(212,204,184,0.72)";
    g.fillRect(-8, 1, 5, 2.4);
    g.strokeStyle = "rgba(212,204,184,0.62)";
    g.lineWidth = 2;
    g.lineCap = "round";
    for (let k = 0;k < 3; k++) {
      g.beginPath();
      g.moveTo(4 + k * 5, -6 - k);
      g.quadraticCurveTo(10 + k * 5, -2, 4 + k * 5, 4 + k * 0.5);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(6, 6);
    g.lineTo(26, 10);
    g.stroke();
    g.restore();
  }
  propMushrooms(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time;
    g.fillStyle = "rgba(20,40,34,0.5)";
    g.beginPath();
    g.ellipse(0, 1, 17, 6, 0, 0, TAU);
    g.fill();
    for (let k = 0;k < 4; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 26, hh = 6 + (k * 0.37 + seed) % 1 * 9, capR = 3.6 + (k * 0.23 + seed) % 1 * 3.4;
      g.fillStyle = "#b8c2a2";
      g.fillRect(x - 1.2, -hh - 1, 2.4, hh + 1);
      g.save();
      g.shadowColor = k % 2 ? "#7ff0e0" : "#b9a6ff";
      g.shadowBlur = 8;
      g.fillStyle = k % 2 ? "#63c9b8" : "#9179d6";
      g.beginPath();
      g.ellipse(x, -hh - 1, capR, capR * 0.62, 0, Math.PI, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "rgba(255,255,255,0.45)";
      g.beginPath();
      g.arc(x - capR * 0.3, -hh - capR * 0.4, capR * 0.2, 0, TAU);
      g.fill();
      const ph = 0.6 + 0.4 * Math.sin(time * 1.8 + k + seed * 5);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = `rgba(120,230,215,${0.14 * ph})`;
      g.beginPath();
      g.arc(x, -hh - 2, capR * 2.2, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  propReeds(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, sway = Math.sin(time * 1.4 + seed * 9) * 3;
    for (let k = 0;k < 8; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 28, hh = 20 + (k * 0.37 + seed) % 1 * 24;
      g.strokeStyle = k % 3 === 0 ? "#7a8a52" : "#4a6a48";
      g.lineWidth = 2;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + sway * 0.4, -hh * 0.5, x + sway + (k % 2 ? 4 : -3), -hh);
      g.stroke();
      if (k % 3 === 0) {
        g.fillStyle = "#5c4630";
        g.beginPath();
        g.ellipse(x + sway, -hh + 2, 2.4, 6, 0.1, 0, TAU);
        g.fill();
      }
    }
  }
  propLilypad(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time;
    g.save();
    g.translate(0, 0);
    g.rotate(seed * 3);
    g.fillStyle = "rgba(56,112,84,0.85)";
    g.beginPath();
    g.ellipse(0, 0, 12, 7, 0, 0.3, TAU - 0.15);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(150,220,170,0.4)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(10, -3);
    g.stroke();
    if (seed > 0.55) {
      g.fillStyle = "#e8b0c8";
      g.beginPath();
      g.arc(-2 + Math.sin(time + seed * 9) * 0.6, -3, 3.4, 0, TAU);
      g.fill();
      g.fillStyle = "#ffe08a";
      g.beginPath();
      g.arc(-2, -3, 1.3, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  propLittleFlower(g, p, c1, c2) {
    const seed = hashNum(p.seed || 1), time = this.time, pulse = 0.65 + 0.35 * Math.sin(time * 2 + seed * 10);
    g.strokeStyle = "#3f6a5a";
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -12);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -13, 0.5, 0, -13, 20, [[0, c1 + "77"], [1, "rgba(0,0,0,0)"]]);
    g.globalAlpha = pulse;
    g.beginPath();
    g.arc(0, -13, 20, 0, TAU);
    g.fill();
    g.restore();
    for (let k = 0;k < 5; k++) {
      const a = k / 5 * TAU + seed;
      g.fillStyle = c1;
      g.beginPath();
      g.ellipse(Math.cos(a) * 4, -13 + Math.sin(a) * 4 * 0.8, 3.2, 2.2, a, 0, TAU);
      g.fill();
    }
    g.fillStyle = c2;
    g.beginPath();
    g.arc(0, -13, 2.2, 0, TAU);
    g.fill();
  }
  propAshpile(g, p) {
    const seed = hashNum(p.seed || 1);
    g.fillStyle = "rgba(14,10,8,0.4)";
    g.beginPath();
    g.ellipse(0, 1, 17, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#4a4542";
    g.beginPath();
    g.ellipse(0, -2, 13 + seed * 4, 5.5, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#69625c";
    g.beginPath();
    g.ellipse(-3, -4, 8, 3.2, 0, 0, TAU);
    g.fill();
    for (let k = 0;k < 3; k++) {
      const ph = (this.time * 0.5 + k * 0.33 + seed) % 1;
      g.fillStyle = `rgba(255,140,60,${(1 - ph) * 0.9})`;
      g.shadowColor = "#ff7a2a";
      g.shadowBlur = 6;
      g.beginPath();
      g.arc(((k * 0.6 + seed) % 1 - 0.5) * 16, -5 - ph * 12, 1.5, 0, TAU);
      g.fill();
      g.shadowBlur = 0;
    }
  }
  propGrass(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, sway = Math.sin(time * 1.6 + seed * 8) * 2;
    for (let k = 0;k < 7; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 22, hh = 9 + (k * 0.37 + seed) % 1 * 12;
      g.strokeStyle = ["#6b6136", "#877a44", "#52482a", "#9a8a52"][k % 4];
      g.lineWidth = 1.8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + 1, -hh * 0.5, x + sway * (0.5 + k % 3 * 0.2) + (k % 2 ? 3 : -3), -hh);
      g.stroke();
    }
  }
  propWheat(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, sway = Math.sin(time * 1.5 + seed * 10) * 2.4;
    for (let k = 0;k < 9; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 26, hh = 22 + (k * 0.37 + seed) % 1 * 14;
      g.strokeStyle = k % 2 ? "#c9a85c" : "#a88944";
      g.lineWidth = 2;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + 1, -hh * 0.6, x + sway * 0.6 + (k % 2 ? 3 : -2), -hh);
      g.stroke();
      g.fillStyle = "#e2bf6c";
      g.beginPath();
      g.ellipse(x + sway * 0.6 + (k % 2 ? 3 : -2), -hh - 3, 2.2, 5, k % 2 ? 0.3 : -0.3, 0, TAU);
      g.fill();
    }
  }
  propWheatstack(g, p) {
    const seed = hashNum(p.seed || 1);
    shadow(g, 34, 11, 0.4);
    g.fillStyle = "#8f6f3a";
    g.beginPath();
    g.moveTo(-30, 0);
    g.quadraticCurveTo(-22, -46, 0, -64);
    g.quadraticCurveTo(22, -46, 30, 0);
    g.closePath();
    g.fill();
    g.fillStyle = "#b28d4e";
    g.beginPath();
    g.moveTo(-28, -4);
    g.quadraticCurveTo(-16, -40, 2, -62);
    g.quadraticCurveTo(8, -36, -6, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(60,38,16,0.4)";
    g.lineWidth = 1.6;
    for (let k = 0;k < 14; k++) {
      const x = -28 + k * 4.2;
      g.beginPath();
      g.moveTo(x, -2);
      g.quadraticCurveTo(x * 0.6, -30, (k - 7) * 1.2, -56 + Math.abs(k - 7) * 4);
      g.stroke();
    }
    g.fillStyle = "#d6b46a";
    g.beginPath();
    g.moveTo(-4, -60);
    g.lineTo(2, -72);
    g.lineTo(8, -60);
    g.closePath();
    g.fill();
    g.strokeStyle = "#6a4a26";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-20, -24);
    g.quadraticCurveTo(0, -18, 20, -24);
    g.stroke();
  }
  propScarecrow(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, sway = Math.sin(time * 1.2 + seed * 8) * 1.4;
    shadow(g, 22, 7, 0.36);
    g.strokeStyle = "#3f2d1c";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(sway * 0.3, -62);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-30 + sway, -44);
    g.lineTo(30 + sway, -40);
    g.stroke();
    const cloth = [[-16 + sway, -50], [16 + sway, -50], [22 + sway * 1.3, -16], [6 + sway * 1.3, -22], [-4 + sway * 1.3, -12], [-14 + sway * 1.3, -22], [-24 + sway, -14]];
    poly(g, cloth);
    g.fillStyle = "#6b5640";
    g.fill();
    g.strokeStyle = "rgba(20,12,8,0.5)";
    g.lineWidth = 1.6;
    poly(g, cloth);
    g.stroke();
    g.fillStyle = "#8d7454";
    g.fillRect(-8 + sway, -40, 9, 9);
    g.strokeStyle = "#3f2d1c";
    g.lineWidth = 1;
    g.strokeRect(-8 + sway, -40, 9, 9);
    g.strokeStyle = "#d6b46a";
    g.lineWidth = 2;
    for (const sx of [-1, 1])
      for (let k = 0;k < 3; k++) {
        g.beginPath();
        g.moveTo(sx * 29 + sway, -42);
        g.lineTo(sx * (35 + k * 2) + sway, -42 + (k - 1) * 5);
        g.stroke();
      }
    g.fillStyle = "#c7ab7c";
    g.beginPath();
    g.ellipse(sway * 0.5, -60, 11, 12, 0.08, 0, TAU);
    g.fill();
    g.strokeStyle = "#6a4a26";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-9 + sway * 0.5, -53);
    g.lineTo(9 + sway * 0.5, -53);
    g.stroke();
    g.fillStyle = "#2a2018";
    g.beginPath();
    g.arc(-4 + sway * 0.5, -61, 1.8, 0, TAU);
    g.arc(4 + sway * 0.5, -61, 1.8, 0, TAU);
    g.fill();
    g.strokeStyle = "#2a2018";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-3 + sway * 0.5, -56);
    g.lineTo(3 + sway * 0.5, -56);
    g.stroke();
    g.fillStyle = "#4f3d2c";
    g.beginPath();
    g.ellipse(sway * 0.5, -70, 17, 4.5, 0.05, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-10 + sway * 0.5, -70);
    g.lineTo(-6 + sway * 0.5, -84);
    g.lineTo(4 + sway * 0.5, -82);
    g.lineTo(10 + sway * 0.5, -70);
    g.closePath();
    g.fill();
    if (seed > 0.3) {
      g.fillStyle = "#16161c";
      g.beginPath();
      g.ellipse(29 + sway, -48, 6, 4, 0.2, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(34 + sway, -51, 2.8, 0, TAU);
      g.fill();
      g.fillStyle = "#d9a24a";
      g.beginPath();
      g.moveTo(36 + sway, -51);
      g.lineTo(41 + sway, -50);
      g.lineTo(36 + sway, -49);
      g.fill();
    }
  }
  propEmberBush(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time;
    g.fillStyle = "rgba(20,10,8,0.45)";
    g.beginPath();
    g.ellipse(0, 1, 19, 6.5, 0, 0, TAU);
    g.fill();
    for (const [ox, oy, rr2, col] of [[-8, -8, 10, "#4a2a20"], [8, -9, 11, "#3d221b"], [0, -15, 11, "#5a3024"]]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(ox, oy, rr2, 0, TAU);
      g.fill();
    }
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + seed * 9);
    for (let k = 0;k < 6; k++) {
      const x = ((k * 0.618 + seed) % 1 - 0.5) * 26, y = -5 - (k * 0.37 + seed) % 1 * 18;
      g.save();
      g.shadowColor = "#ff7a2a";
      g.shadowBlur = 9;
      g.fillStyle = k % 2 ? "#ff8a3a" : "#ffc46b";
      g.globalAlpha = pulse;
      g.beginPath();
      g.ellipse(x, y, 2.6, 1.7, k, 0, TAU);
      g.fill();
      g.restore();
    }
    for (let k = 0;k < 3; k++) {
      const ph = (time * 0.5 + k * 0.33 + seed) % 1;
      g.fillStyle = `rgba(255,160,80,${(1 - ph) * 0.8})`;
      g.beginPath();
      g.arc(Math.sin(k * 2 + seed * 8) * 8, -18 - ph * 22, 1.4, 0, TAU);
      g.fill();
    }
  }
  propLavaCrack(g, p) {
    const seed = hashNum(p.seed || 1), time = this.time, pulse = 0.65 + 0.3 * Math.sin(time * 1.8 + seed * 9);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "#ff8a3a";
    g.shadowColor = "#ff6a2a";
    g.shadowBlur = 14;
    g.lineWidth = 5.5;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.globalAlpha = 0.75 * pulse;
    g.beginPath();
    g.moveTo(-28, 3);
    g.lineTo(-14, -4);
    g.lineTo(-2, 2);
    g.lineTo(10, -6);
    g.lineTo(26, 0);
    g.stroke();
    g.strokeStyle = "#ffe0a0";
    g.lineWidth = 2;
    g.globalAlpha = 0.9 * pulse;
    g.beginPath();
    g.moveTo(-20, 1);
    g.lineTo(-13, -3);
    g.lineTo(-2, 2);
    g.lineTo(10, -5);
    g.lineTo(20, -1);
    g.stroke();
    g.restore();
  }
  propObsidianShard(g, p) {
    const seed = hashNum(p.seed || 1);
    g.fillStyle = "rgba(0,0,0,0.4)";
    g.beginPath();
    g.ellipse(0, 1, 12, 4.5, 0, 0, TAU);
    g.fill();
    for (const [ox, hh, ww] of [[-5, 9 + seed * 8, 4.5], [5, 14 + seed * 10, 5.5], [0, 7 + seed * 5, 4]]) {
      poly(g, [[ox - ww, 0], [ox + (seed - 0.5) * 3, -hh], [ox + ww, 0]]);
      g.fillStyle = lin(g, ox - ww, 0, ox + ww, -hh, [[0, "#17131f"], [0.6, "#3d3350"], [1, "#0e0c14"]]);
      g.fill();
      g.strokeStyle = "rgba(255,140,70,0.45)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(ox + (seed - 0.5) * 3, -hh);
      g.lineTo(ox + ww * 0.4, -hh * 0.3);
      g.stroke();
    }
  }
  drawNpc(g, n) {
    const t = this.time;
    const role = n.role || "lore";
    shadow(g, 21, 8, 0.42);
    const bob = Math.sin(t * 1.8 + (n.id ? n.id.length : 0)) * 1.1;
    g.save();
    g.translate(0, -bob);
    if (role === "vendor") {
      g.fillStyle = "#3a2a1e";
      rr(g, -13, -24, 11, 24, 4);
      g.fill();
      rr(g, 2, -24, 11, 24, 4);
      g.fill();
      g.fillStyle = "#5a4129";
      rr(g, -30, -56, 22, 34, 6);
      g.fill();
      g.fillStyle = "#7b5b3a";
      rr(g, -30, -56, 22, 12, 6);
      g.fill();
      g.strokeStyle = "#2f2115";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-20, -44);
      g.lineTo(-20, -24);
      g.stroke();
      g.fillStyle = "#8d4a3a";
      rr(g, -31, -64, 25, 9, 4.5);
      g.fill();
      g.fillStyle = "#c9a15c";
      rr(g, -27, -64, 3, 9, 1);
      g.fill();
      rr(g, -14, -64, 3, 9, 1);
      g.fill();
      g.fillStyle = lin(g, -16, 0, 16, 0, [[0, "#7d2f2a"], [0.55, "#a84a3c"], [1, "#5c211d"]]);
      rr(g, -16, -51, 32, 32, 10);
      g.fill();
      g.fillStyle = "#d9c8a2";
      poly(g, [[-10, -46], [11, -46], [14, -14], [-13, -14]]);
      g.fill();
      g.strokeStyle = "rgba(60,40,20,0.4)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-12, -20);
      g.lineTo(13, -20);
      g.stroke();
      g.fillStyle = "#8a6a3f";
      rr(g, -11, -33, 9, 9, 2);
      g.fill();
      g.fillStyle = "#b8965a";
      g.beginPath();
      g.arc(12, -22, 5, 0, TAU);
      g.fill();
      g.strokeStyle = "#8a3a30";
      g.lineWidth = 7.5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-14, -44);
      g.lineTo(-19, -30);
      g.lineTo(-12, -24);
      g.stroke();
      g.beginPath();
      g.moveTo(14, -44);
      g.lineTo(21, -36);
      g.lineTo(24, -28);
      g.stroke();
      const lsw = Math.sin(t * 1.6) * 2;
      g.strokeStyle = "#c9a15c";
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(24, -28);
      g.lineTo(24 + lsw * 0.4, -19);
      g.stroke();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 24 + lsw * 0.5, -11, 1, 24 + lsw * 0.5, -11, 46, [[0, "rgba(255,200,110,0.6)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(24 + lsw * 0.5, -11, 46, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "#ffe2a0";
      rr(g, 19 + lsw * 0.5, -17, 10, 13, 3);
      g.fill();
      g.fillStyle = "#33251a";
      rr(g, 18 + lsw * 0.5, -19, 12, 4, 1.5);
      g.fill();
      rr(g, 18 + lsw * 0.5, -5, 12, 3, 1.5);
      g.fill();
      g.fillStyle = "#e2b58c";
      g.beginPath();
      g.arc(0, -62, 10.5, 0, TAU);
      g.fill();
      g.fillStyle = "#8a5a34";
      g.beginPath();
      g.moveTo(-10, -60);
      g.quadraticCurveTo(-12, -46, 0, -45);
      g.quadraticCurveTo(12, -46, 10, -60);
      g.quadraticCurveTo(5, -52, 0, -53);
      g.quadraticCurveTo(-5, -52, -10, -60);
      g.fill();
      g.fillStyle = "#e2b58c";
      g.beginPath();
      g.ellipse(0, -58, 7.5, 5.5, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#2a1c14";
      g.beginPath();
      g.arc(-3.4, -63, 1.4, 0, TAU);
      g.arc(3.4, -63, 1.4, 0, TAU);
      g.fill();
      g.fillStyle = "#5c3a24";
      g.beginPath();
      g.ellipse(0, -71, 12, 5, -0.05, 0, TAU);
      g.fill();
      g.fillStyle = "#7a4f30";
      g.beginPath();
      g.ellipse(-1, -75, 10, 6.5, 0, Math.PI, TAU);
      g.fill();
      g.fillStyle = "#c9a15c";
      rr(g, -10, -72, 20, 3, 1.5);
      g.fill();
    } else if (role === "healer") {
      g.fillStyle = lin(g, -22, 0, 22, 0, [[0, "#7e9a96"], [0.5, "#d9e6df"], [1, "#8aa5a0"]]);
      g.beginPath();
      g.moveTo(-12, -44);
      g.quadraticCurveTo(-22, -22, -24, -3 + Math.sin(t * 1.5) * 1.5);
      g.quadraticCurveTo(0, 3, 24, -3 + Math.sin(t * 1.5 + 1) * 1.5);
      g.quadraticCurveTo(22, -22, 12, -44);
      g.closePath();
      g.fill();
      g.fillStyle = "#3f7d7a";
      poly(g, [[-10, -42], [10, -42], [16, -10], [-16, -10]]);
      g.fill();
      g.strokeStyle = "#e2c079";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -42);
      g.lineTo(0, -9);
      g.stroke();
      g.fillStyle = "#e8f2ec";
      rr(g, -15, -48, 30, 12, 6);
      g.fill();
      g.strokeStyle = "#cfded8";
      g.lineWidth = 8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-14, -41);
      g.quadraticCurveTo(-21, -31, -6, -28);
      g.stroke();
      g.beginPath();
      g.moveTo(14, -41);
      g.quadraticCurveTo(21, -31, 6, -28);
      g.stroke();
      g.fillStyle = "#e6bb92";
      g.beginPath();
      g.arc(0, -27, 4.5, 0, TAU);
      g.fill();
      g.strokeStyle = "#6f5336";
      g.lineWidth = 3.6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-23, 2);
      g.lineTo(-25, -62);
      g.stroke();
      g.strokeStyle = "#d8b36e";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(-25, -68, 7, 0.4, Math.PI * 2 - 0.4);
      g.stroke();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, -25, -68, 1, -25, -68, 64, [[0, "rgba(255,225,160,0.72)"], [0.4, "rgba(255,190,110,0.25)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(-25, -68, 64, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.shadowColor = "#ffe2a0";
      g.shadowBlur = 14;
      g.fillStyle = "#fff3cf";
      g.beginPath();
      g.arc(-25, -68, 6, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "#e6bb92";
      g.beginPath();
      g.arc(0, -57, 9.5, 0, TAU);
      g.fill();
      g.fillStyle = "#33443f";
      g.beginPath();
      g.arc(-3.4, -58, 1.4, 0, TAU);
      g.arc(3.4, -58, 1.4, 0, TAU);
      g.fill();
      g.strokeStyle = "#a6705a";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-2.5, -52.5);
      g.quadraticCurveTo(0, -51, 2.5, -52.5);
      g.stroke();
      g.fillStyle = "#dfece6";
      g.beginPath();
      g.moveTo(-11, -62);
      g.quadraticCurveTo(0, -78, 11, -62);
      g.quadraticCurveTo(13, -50, 14, -36);
      g.lineTo(8, -44);
      g.quadraticCurveTo(9, -56, 0, -66);
      g.quadraticCurveTo(-9, -56, -8, -44);
      g.lineTo(-14, -36);
      g.quadraticCurveTo(-13, -50, -11, -62);
      g.fill();
      g.fillStyle = "#e2c079";
      rr(g, -9, -67, 18, 3, 1.5);
      g.fill();
      g.fillStyle = "#ffd98a";
      g.beginPath();
      g.arc(0, -68, 2.2, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = lin(g, -24, 0, 24, 0, [[0, "#1c2444"], [0.5, "#3a4a80"], [1, "#161c36"]]);
      g.beginPath();
      g.moveTo(-13, -42);
      g.quadraticCurveTo(-24, -20, -27, -2 + Math.sin(t * 1.4) * 1.6);
      g.quadraticCurveTo(0, 4, 27, -2 + Math.sin(t * 1.4 + 1.2) * 1.6);
      g.quadraticCurveTo(24, -20, 13, -42);
      g.closePath();
      g.fill();
      g.fillStyle = "#e2b45c";
      g.beginPath();
      g.arc(-10, -16, 1.6, 0, TAU);
      g.arc(7, -24, 1.4, 0, TAU);
      g.arc(14, -11, 1.8, 0, TAU);
      g.arc(-2, -8, 1.3, 0, TAU);
      g.arc(3, -32, 1.3, 0, TAU);
      g.fill();
      g.strokeStyle = "#e2b45c";
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(0, -42);
      g.lineTo(0, -6);
      g.stroke();
      g.fillStyle = "#2a3560";
      rr(g, -16, -47, 32, 12, 6);
      g.fill();
      g.strokeStyle = "#e2b45c";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-16, -42);
      g.lineTo(16, -42);
      g.stroke();
      g.strokeStyle = "#3c3144";
      g.lineWidth = 3.6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(23, 2);
      g.lineTo(25, -70);
      g.stroke();
      const orbP = 0.75 + 0.25 * Math.sin(t * 2.2);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 25, -76, 1, 25, -76, 60, [[0, "rgba(170,150,255," + 0.7 * orbP + ")"], [0.4, "rgba(100,120,255,0.24)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(25, -76, 60, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.shadowColor = "#b9a6ff";
      g.shadowBlur = 14;
      g.fillStyle = "#e6dcff";
      g.beginPath();
      g.arc(25, -76, 6.5, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "#e8c2a0";
      g.beginPath();
      g.arc(0, -57, 9.5, 0, TAU);
      g.fill();
      g.fillStyle = "#2a1f3a";
      g.beginPath();
      g.moveTo(-10, -60);
      g.quadraticCurveTo(-12, -48, -7, -44);
      g.quadraticCurveTo(0, -50, 7, -44);
      g.quadraticCurveTo(12, -48, 10, -60);
      g.fill();
      g.fillStyle = "#ffd98a";
      g.beginPath();
      g.arc(-3.4, -58, 1.6, 0, TAU);
      g.arc(3.4, -58, 1.6, 0, TAU);
      g.fill();
      g.fillStyle = "#232c56";
      g.beginPath();
      g.ellipse(0, -66, 22, 6, -0.06, 0, TAU);
      g.fill();
      g.fillStyle = "#2e3a6e";
      g.beginPath();
      g.moveTo(-12, -67);
      g.quadraticCurveTo(-8, -84, 2, -94);
      g.quadraticCurveTo(4, -80, 12, -66);
      g.closePath();
      g.fill();
      g.strokeStyle = "#e2b45c";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(-11, -68);
      g.quadraticCurveTo(0, -64, 12, -67);
      g.stroke();
      g.fillStyle = "#ffe6a8";
      starPath(g, 2, -76, 3.6, 4, 0.4);
      g.fill();
      for (let k = 0;k < 3; k++) {
        const ph = (t * 0.3 + k * 0.33) % 1;
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
        g.fillStyle = "#c9b8ff";
        g.beginPath();
        g.arc(-26 + k * 26 + Math.sin(t + k) * 4, -56 - ph * 34, 1.8, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    g.restore();
  }
  headgearDefault(g, cls, pal, trimCol) {
    if (cls === "warden") {
      g.fillStyle = lin(g, -10, -68, 10, -52, [[0, "#d5dbe5"], [0.5, "#9aa2b0"], [1, "#596170"]]);
      g.beginPath();
      g.arc(0, -60, 10.6, Math.PI * 0.98, Math.PI * 2.02);
      g.lineTo(10.5, -55);
      g.quadraticCurveTo(6, -52.5, 4, -55);
      g.lineTo(2, -56);
      g.lineTo(2, -49);
      g.lineTo(-2, -49);
      g.lineTo(-2, -56);
      g.lineTo(-4, -55);
      g.quadraticCurveTo(-6, -52.5, -10.5, -55);
      g.closePath();
      g.fill();
      g.fillStyle = trimCol;
      rr(g, -10.4, -63, 20.8, 3, 1.5);
      g.fill();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(-2, -70);
      g.quadraticCurveTo(-10, -80, -20, -72);
      g.quadraticCurveTo(-12, -72, -5, -66);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.beginPath();
      g.ellipse(-6, -64, 5, 1.6, -0.3, 0, TAU);
      g.fill();
    } else if (cls === "embercaller") {
      g.fillStyle = lin(g, -14, -70, 12, -48, [[0, pal.armorHi], [0.5, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-13, -51);
      g.quadraticCurveTo(-16, -68, -4, -74);
      g.quadraticCurveTo(8, -79, 18, -68);
      g.quadraticCurveTo(10, -68, 11, -58);
      g.quadraticCurveTo(11, -49, 8, -45);
      g.quadraticCurveTo(0, -50, -8, -45);
      g.quadraticCurveTo(-12, -47, -13, -51);
      g.closePath();
      g.fill();
      g.fillStyle = "#120d1c";
      g.beginPath();
      g.ellipse(1, -58, 7.6, 8.6, 0.1, 0, TAU);
      g.fill();
      g.save();
      g.shadowColor = "#ffcf7a";
      g.shadowBlur = 8;
      g.fillStyle = "#ffe2a0";
      g.beginPath();
      g.ellipse(-1.8, -59.5, 1.7, 1.2, 0.2, 0, TAU);
      g.ellipse(4.2, -59.5, 1.7, 1.2, -0.2, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = trimCol;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(-11, -64);
      g.quadraticCurveTo(1, -69, 11, -64);
      g.stroke();
      g.fillStyle = "#ffb04d";
      g.save();
      g.shadowColor = "#ffb04d";
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(0.5, -67, 2.2, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = "rgba(200,180,255,0.3)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-11, -55);
      g.quadraticCurveTo(-12, -68, -3, -72);
      g.stroke();
    } else {
      g.fillStyle = lin(g, -13, -68, 12, -46, [[0, pal.armorHi], [0.55, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-12.5, -52);
      g.quadraticCurveTo(-15, -68, -2, -73);
      g.quadraticCurveTo(11, -72, 13, -58);
      g.quadraticCurveTo(9, -56, 8, -46);
      g.lineTo(2, -50);
      g.lineTo(-4, -46);
      g.lineTo(-8, -50);
      g.closePath();
      g.fill();
      g.fillStyle = "#161d22";
      g.beginPath();
      g.ellipse(1, -57.5, 7.4, 7, 0.05, 0, TAU);
      g.fill();
      g.save();
      g.shadowColor = "#6ff0c8";
      g.shadowBlur = 8;
      g.fillStyle = "#a8ffea";
      g.beginPath();
      g.ellipse(-1.8, -59, 2, 1.1, 0.25, 0, TAU);
      g.ellipse(4, -59, 2, 1.1, -0.25, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(-8, -54);
      g.quadraticCurveTo(1, -50, 9, -55);
      g.lineTo(10, -47);
      g.quadraticCurveTo(0, -43, -8, -47);
      g.closePath();
      g.fill();
      g.fillStyle = pal.clothD;
      g.beginPath();
      g.moveTo(-8, -48);
      g.quadraticCurveTo(-18, -44, -24 + Math.sin(this.time * 3) * 2, -36);
      g.quadraticCurveTo(-16, -40, -7, -44);
      g.closePath();
      g.fill();
    }
  }
  headgearArt(g, art, cls, pal, trimCol, rarCol) {
    const c = rarCol || trimCol;
    if (art === "hood") {
      g.fillStyle = pal.clothD;
      g.beginPath();
      g.moveTo(-13, -50);
      g.quadraticCurveTo(-16, -70, 0, -74);
      g.quadraticCurveTo(15, -70, 13, -50);
      g.quadraticCurveTo(0, -42, -13, -50);
      g.closePath();
      g.fill();
      g.fillStyle = "#15131a";
      g.beginPath();
      g.ellipse(0, -58, 7, 8, 0, 0, TAU);
      g.fill();
      g.fillStyle = pal.eye;
      g.beginPath();
      g.arc(-2.8, -59, 1.4, 0, TAU);
      g.arc(3.4, -59, 1.4, 0, TAU);
      g.fill();
    } else if (art === "helm") {
      g.fillStyle = lin(g, -9, -70, 9, -52, [[0, "#d8dee8"], [0.5, "#9aa3b2"], [1, "#586070"]]);
      g.beginPath();
      g.arc(0, -62, 9.4, Math.PI, TAU);
      g.lineTo(9, -60);
      g.lineTo(-9, -60);
      g.closePath();
      g.fill();
      g.beginPath();
      g.ellipse(0, -59.5, 15, 3.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = c;
      rr(g, -9.6, -63, 19.2, 2.6, 1.2);
      g.fill();
      g.fillStyle = "#7f8898";
      g.fillRect(-1.4, -60, 2.8, 11);
    } else if (art === "circlet") {
      g.strokeStyle = c;
      g.lineWidth = 3;
      g.shadowColor = c;
      g.shadowBlur = 6;
      g.beginPath();
      g.moveTo(-9.6, -62);
      g.quadraticCurveTo(0, -67, 9.6, -62);
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, -70);
      g.lineTo(3, -64.4);
      g.lineTo(0, -61);
      g.lineTo(-3, -64.4);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.6)";
      g.beginPath();
      g.arc(-0.8, -66, 1, 0, TAU);
      g.fill();
    } else if (art === "crown") {
      g.fillStyle = lin(g, -11, -74, 11, -62, [[0, "#ffe6a3"], [0.5, "#c9a15c"], [1, "#8f6f35"]]);
      g.beginPath();
      g.moveTo(-11, -62);
      g.lineTo(-13, -74);
      g.lineTo(-6, -68);
      g.lineTo(-3, -79);
      g.lineTo(1, -69);
      g.lineTo(5, -80);
      g.lineTo(8, -68);
      g.lineTo(13, -75);
      g.lineTo(11, -62);
      g.closePath();
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(1, -66, 2.2, 0, TAU);
      g.fill();
      g.fillStyle = "#8f2f2f";
      g.beginPath();
      g.arc(-6, -64.5, 1.6, 0, TAU);
      g.arc(8, -64.5, 1.6, 0, TAU);
      g.fill();
    } else if (art === "visor") {
      g.fillStyle = lin(g, -11, -72, 11, -50, [[0, "#4a3f48"], [0.5, "#2a232c"], [1, "#151218"]]);
      g.beginPath();
      g.moveTo(-11, -54);
      g.quadraticCurveTo(-12, -69, 0, -73);
      g.quadraticCurveTo(12, -69, 11, -54);
      g.lineTo(8, -46);
      g.lineTo(2, -52);
      g.lineTo(-4, -47);
      g.lineTo(-9, -52);
      g.closePath();
      g.fill();
      g.save();
      g.shadowColor = "#ff9a3d";
      g.shadowBlur = 10;
      g.fillStyle = "#ffb04d";
      g.beginPath();
      g.moveTo(-8, -61);
      g.lineTo(-1, -58.5);
      g.lineTo(-8, -57.5);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(8, -61);
      g.lineTo(1, -58.5);
      g.lineTo(8, -57.5);
      g.closePath();
      g.fill();
      g.restore();
      g.strokeStyle = c;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -73);
      g.lineTo(0, -65);
      g.stroke();
    } else if (art === "diadem") {
      g.strokeStyle = c;
      g.lineWidth = 2.4;
      g.shadowColor = c;
      g.shadowBlur = 7;
      g.beginPath();
      g.moveTo(-10, -64);
      g.quadraticCurveTo(0, -70, 10, -64);
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = c;
      starPath(g, 0, -72, 4.8, 4, 0.38);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.arc(0, -72, 1.3, 0, TAU);
      g.fill();
    }
  }
  drawWeaponArt(g, art, col, glowCol, casting, pal, trimCol) {
    const sway = casting ? -0.2 : 0;
    g.save();
    const blade = (len, wide = 3.4, tipY = null) => {
      g.save();
      g.shadowColor = glowCol;
      g.shadowBlur = 8;
      g.fillStyle = lin(g, -wide, 0, wide, -len, [[0, "#8a8f9c"], [0.4, col], [1, "#ffffff"]]);
      g.beginPath();
      g.moveTo(0, -(len + 6));
      g.lineTo(wide, -(len - 6));
      g.lineTo(wide * 0.7, 0);
      g.lineTo(-wide * 0.7, 0);
      g.lineTo(-wide, -(len - 6));
      g.closePath();
      g.fill();
      g.restore();
      g.strokeStyle = trimCol;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-wide * 2.2, 0);
      g.lineTo(wide * 2.2, 0);
      g.stroke();
      g.fillStyle = "#3a2a1e";
      g.fillRect(-1.7, 0, 3.4, 9);
      g.fillStyle = trimCol;
      g.beginPath();
      g.arc(0, 10, 2.2, 0, TAU);
      g.fill();
    };
    switch (art) {
      case "sword":
        g.rotate(0.45 + sway);
        blade(30, 3.6);
        break;
      case "greatsword":
        g.rotate(0.5 + sway);
        blade(46, 5.4);
        break;
      case "glaive":
        g.rotate(0.2 + sway);
        g.strokeStyle = "#5a4130";
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(0, 26);
        g.lineTo(0, -38);
        g.stroke();
        g.save();
        g.shadowColor = glowCol;
        g.shadowBlur = 8;
        g.fillStyle = lin(g, 0, -38, 14, -52, [[0, col], [1, "#ffffff"]]);
        g.beginPath();
        g.moveTo(0, -38);
        g.quadraticCurveTo(16, -42, 14, -60);
        g.quadraticCurveTo(5, -50, 0, -46);
        g.closePath();
        g.fill();
        g.restore();
        g.fillStyle = trimCol;
        g.fillRect(-3, -39, 6, 4);
        break;
      case "maul":
        g.rotate(0.45 + sway);
        g.strokeStyle = "#5a4130";
        g.lineWidth = 3.8;
        g.beginPath();
        g.moveTo(0, 12);
        g.lineTo(0, -38);
        g.stroke();
        g.save();
        g.shadowColor = glowCol;
        g.shadowBlur = 8;
        g.fillStyle = lin(g, -13, -48, 13, -28, [[0, "#8f98a8"], [0.5, col], [1, "#3d4552"]]);
        rr(g, -13, -48, 26, 18, 4);
        g.fill();
        g.restore();
        g.fillStyle = trimCol;
        rr(g, -4, -44, 8, 10, 2);
        g.fill();
        break;
      case "staff":
      case "rod": {
        g.rotate(0.06 + sway);
        g.strokeStyle = "#5a4130";
        g.lineWidth = 3.4;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(2, 22);
        g.lineTo(0, -44);
        g.stroke();
        g.strokeStyle = trimCol;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -49, 6.5, 0.4, Math.PI * 2 - 0.4);
        g.stroke();
        const pulse = 0.8 + 0.2 * Math.sin(this.time * 4);
        g.save();
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, -49, 1, 0, -49, 24 * pulse, [[0, glowCol], [0.4, "rgba(255,160,70,0.4)"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, -49, 24, 0, TAU);
        g.fill();
        g.restore();
        g.save();
        g.shadowColor = glowCol;
        g.shadowBlur = 12;
        g.fillStyle = rad(g, -2, -51, 0.5, 0, -49, 6, [[0, "#fffbe8"], [0.5, col], [1, "#ff9a3c"]]);
        g.beginPath();
        g.arc(0, -49, 5.4, 0, TAU);
        g.fill();
        g.restore();
        break;
      }
      case "sunstaff": {
        g.rotate(0.06 + sway);
        g.strokeStyle = "#c9a15c";
        g.lineWidth = 3.4;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(2, 22);
        g.lineTo(0, -42);
        g.stroke();
        g.save();
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, -50, 2, 0, -50, 34, [[0, "rgba(255,225,150,0.8)"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, -50, 34, 0, TAU);
        g.fill();
        g.restore();
        g.save();
        g.strokeStyle = col;
        g.shadowColor = glowCol;
        g.shadowBlur = 10;
        g.lineWidth = 2.4;
        for (let k = 0;k < 8; k++) {
          const a = k * Math.PI / 4 + this.time * 0.8;
          g.beginPath();
          g.moveTo(Math.cos(a) * 9, -50 + Math.sin(a) * 9);
          g.lineTo(Math.cos(a) * 14, -50 + Math.sin(a) * 14);
          g.stroke();
        }
        g.fillStyle = "#fff5d6";
        g.beginPath();
        g.arc(0, -50, 7.4, 0, TAU);
        g.fill();
        g.restore();
        break;
      }
      case "scepter":
        g.rotate(0.2 + sway);
        g.strokeStyle = "#8a6a3a";
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(0, 8);
        g.lineTo(0, -30);
        g.stroke();
        g.save();
        g.shadowColor = glowCol;
        g.shadowBlur = 10;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -42);
        g.lineTo(8, -30);
        g.lineTo(0, -20);
        g.lineTo(-8, -30);
        g.closePath();
        g.fill();
        g.fillStyle = "#fff5d6";
        g.beginPath();
        g.arc(0, -31, 2.8, 0, TAU);
        g.fill();
        g.restore();
        g.fillStyle = trimCol;
        g.beginPath();
        g.arc(0, -18, 3, 0, TAU);
        g.fill();
        break;
      case "daggers":
      case "kris":
      case "cleavers":
      case "nightfang": {
        const dcol = art === "nightfang" ? "#b6ffe4" : col;
        const dglow = art === "nightfang" ? "#9b7bff" : glowCol;
        g.rotate(0.72 + sway);
        g.save();
        g.shadowColor = dglow;
        g.shadowBlur = 8;
        g.fillStyle = lin(g, -2.4, 0, 2.4, -24, [[0, "#8a8f9c"], [0.5, dcol], [1, "#ffffff"]]);
        if (art === "cleavers") {
          g.beginPath();
          g.moveTo(-2, -30);
          g.lineTo(9, -27);
          g.lineTo(8, -6);
          g.lineTo(1.6, -2);
          g.lineTo(1.6, 0);
          g.lineTo(-1.6, 0);
          g.lineTo(-1.6, -22);
          g.closePath();
          g.fill();
        } else if (art === "kris") {
          g.beginPath();
          g.moveTo(0, -28);
          g.lineTo(2.6, -22);
          g.lineTo(0.4, -17);
          g.lineTo(2.6, -12);
          g.lineTo(1.6, 0);
          g.lineTo(-1.6, 0);
          g.lineTo(-2.6, -12);
          g.lineTo(-0.4, -17);
          g.lineTo(-2.6, -22);
          g.closePath();
          g.fill();
        } else if (art === "nightfang") {
          g.beginPath();
          g.moveTo(0, -27);
          g.quadraticCurveTo(5, -18, 3, -6);
          g.lineTo(1.4, 0);
          g.lineTo(-1.4, 0);
          g.lineTo(-2.6, -14);
          g.closePath();
          g.fill();
        } else {
          g.beginPath();
          g.moveTo(0, -26);
          g.lineTo(2.8, -18);
          g.lineTo(2, 0);
          g.lineTo(-2, 0);
          g.lineTo(-2.8, -18);
          g.closePath();
          g.fill();
        }
        g.restore();
        g.fillStyle = art === "kris" ? "#3b8a5a" : trimCol;
        g.fillRect(-3.6, 0, 7.2, 2.6);
        g.fillStyle = "#2a2228";
        g.fillRect(-1.5, 2.6, 3, 8);
        break;
      }
      default:
        g.rotate(0.3 + sway);
        blade(28, 3.2);
        break;
    }
    g.restore();
  }
  drawCharacter(g, c) {
    const t = this.time;
    const cls = c.cl || c.cls || "warden";
    const pal = {
      warden: { armor: "#8f96a3", armorD: "#565d6b", armorHi: "#c7ced9", trim: "#e6b95c", cloth: "#8e2f2f", clothD: "#5a1c1c", skin: "#e8bd94", boot: "#4a3a30", eye: "#ffe6b0" },
      embercaller: { armor: "#5c3f90", armorD: "#322457", armorHi: "#8365c4", trim: "#ffb04d", cloth: "#e5833a", clothD: "#8f4a1e", skin: "#eec6a4", boot: "#3a2a34", eye: "#ffe6a0" },
      nightblade: { armor: "#2f4a45", armorD: "#1a2c2a", armorHi: "#4d756d", trim: "#c9a15c", cloth: "#3fd2ad", clothD: "#1e7f6e", skin: "#ddb792", boot: "#1c2428", eye: "#a8ffea" }
    }[cls] || {};
    const vis = c.vis || [];
    const wArt = vis[0] || (cls === "embercaller" ? "staff" : cls === "nightblade" ? "daggers" : "sword");
    const wr = vis[1] || 0, ar = vis[3] || 0, helmArt = vis[4] || "", hr = vis[5] || 0, trArt = vis[6] || "", tr = vis[7] || 0;
    const wCol = wr > 0 ? RAR_COL[wr - 1] : cls === "embercaller" ? "#ffb85c" : cls === "nightblade" ? "#b8f0e0" : "#e9e6de";
    const wGlow = wr > 0 ? RAR_GLOW[wr - 1] : cls === "embercaller" ? "rgba(255,170,80,0.75)" : cls === "nightblade" ? "rgba(110,240,200,0.6)" : "rgba(255,220,160,0.4)";
    const trimCol = ar > 0 ? RAR_COL[ar - 1] : pal.trim;
    const seed = c.id ? hashStr(String(c.id)) % 1000 : 7;
    const moving = c.st === "mv" || c.moving;
    const ph = (c.walk || 0) + seed * 0.07;
    const sw = moving ? Math.sin(ph) : 0;
    const bob = moving ? Math.abs(Math.sin(ph)) * 1.9 : Math.sin(t * 2 + seed) * 0.75;
    const casting = c.st === "cast" || c.casting;
    const flip = Math.cos(c.d ?? 0.35) < 0 ? -1 : 1;
    shadow(g, 22, 8, 0.42);
    if (c.isSelf) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 0, 0, 2, 0, 0, 30, [[0, "rgba(255,200,110,0.28)"], [1, "rgba(0,0,0,0)"]]);
      g.save();
      g.scale(1, 0.5);
      g.beginPath();
      g.arc(0, 0, 30, 0, TAU);
      g.fill();
      g.restore();
      g.restore();
    }
    g.save();
    g.translate(0, -bob);
    g.scale(flip, 1);
    const capeSw = moving ? Math.sin(ph * 0.5) * 3 + 2 : Math.sin(t * 1.4 + seed) * 1.6;
    if (cls === "warden") {
      g.fillStyle = lin(g, -18, -46, -8, -8, [[0, pal.cloth], [1, pal.clothD]]);
      g.beginPath();
      g.moveTo(-12, -46);
      g.quadraticCurveTo(-27, -36, -24 + capeSw, -8);
      g.lineTo(-8, -14);
      g.quadraticCurveTo(-10, -30, -5, -43);
      g.closePath();
      g.fill();
      g.strokeStyle = trimCol;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-13, -45);
      g.quadraticCurveTo(-26, -35, -23 + capeSw, -10);
      g.stroke();
    } else if (cls === "embercaller") {
      g.fillStyle = pal.armorD;
      g.beginPath();
      g.moveTo(-10, -44);
      g.quadraticCurveTo(-24, -28, -25 + capeSw, -2);
      g.quadraticCurveTo(-12, 2, -1, -6);
      g.lineTo(-4, -42);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = pal.clothD;
      g.beginPath();
      g.moveTo(-8, -44);
      g.quadraticCurveTo(-22, -36, -26 + capeSw * 1.4, -20);
      g.quadraticCurveTo(-16, -24, -4, -36);
      g.closePath();
      g.fill();
    }
    const leg = (hx, off, col, bootCol, wide = 8.5, lift = 0) => {
      const fx = hx + off * 7, fy = -lift * 3.4;
      g.lineCap = "round";
      g.strokeStyle = "rgba(12,10,12,0.55)";
      g.lineWidth = wide + 2.4;
      g.beginPath();
      g.moveTo(hx, -25);
      g.quadraticCurveTo(hx + off * 3.4, -13, fx, fy - 2);
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(hx, -25);
      g.quadraticCurveTo(hx + off * 3.4, -13, fx, fy - 2);
      g.stroke();
      g.fillStyle = bootCol;
      g.beginPath();
      g.ellipse(fx + 2, fy - 2 + 0, 7.2, 4 + lift * 0.4, 0, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.beginPath();
      g.ellipse(fx + 1, fy - 4.4, 4, 1.2, 0, 0, TAU);
      g.fill();
    };
    if (cls === "embercaller") {
      leg(-5, sw * 0.45, pal.armorD, pal.boot, 6.5, Math.max(0, sw));
      leg(5, -sw * 0.45, pal.armorD, pal.boot, 6.5, Math.max(0, -sw));
    } else {
      leg(-5.5, sw * 0.7, cls === "warden" ? pal.armorD : pal.armorD, pal.boot, cls === "warden" ? 9 : 7.6, Math.max(0, sw));
      leg(5.5, -sw * 0.7, pal.armor, pal.boot, cls === "warden" ? 9 : 7.6, Math.max(0, -sw));
    }
    if (cls === "embercaller") {
      const hem = Math.sin(t * 2 + seed) * 1.5 + sw * 2;
      g.fillStyle = lin(g, -24, -36, 22, -2, [[0, pal.armorHi], [0.45, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-12, -34);
      g.quadraticCurveTo(-22, -18, -25 + hem, -3);
      g.quadraticCurveTo(-13, 2, -2 + hem * 0.5, -4);
      g.quadraticCurveTo(10, 2, 24 + hem, -3);
      g.quadraticCurveTo(21, -18, 12, -34);
      g.closePath();
      g.fill();
      g.strokeStyle = trimCol;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-24 + hem, -4);
      g.quadraticCurveTo(-13, 1, -2 + hem * 0.5, -5);
      g.quadraticCurveTo(10, 1, 23 + hem, -4);
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.1)";
      poly(g, [[-8, -32], [-14, -8], [-8, -5], [-4, -30]]);
      g.fill();
    }
    const armSw = sw * 4;
    g.lineCap = "round";
    const armCol = cls === "embercaller" ? pal.armor : pal.armorD;
    g.strokeStyle = "rgba(12,10,12,0.5)";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(-11, -42);
    g.quadraticCurveTo(-17, -34 - armSw * 0.3, -16 - armSw * 0.4, -24);
    g.stroke();
    g.strokeStyle = armCol;
    g.lineWidth = 6.6;
    g.beginPath();
    g.moveTo(-11, -42);
    g.quadraticCurveTo(-17, -34 - armSw * 0.3, -16 - armSw * 0.4, -24);
    g.stroke();
    g.fillStyle = cls === "embercaller" ? pal.skin : pal.armorD;
    g.beginPath();
    g.arc(-16 - armSw * 0.4, -23, 3.4, 0, TAU);
    g.fill();
    if (cls === "nightblade") {
      g.save();
      g.translate(-16 - armSw * 0.4, -23);
      g.scale(-1, 1);
      g.rotate(0.6 + sw * 0.2);
      g.scale(0.82, 0.82);
      g.save();
      g.shadowColor = wGlow;
      g.shadowBlur = 7;
      g.fillStyle = lin(g, -2.4, 0, 2.4, -22, [[0, "#8a8f9c"], [0.5, wCol], [1, "#ffffff"]]);
      g.beginPath();
      g.moveTo(0, -24);
      g.lineTo(2.6, -16);
      g.lineTo(1.8, 0);
      g.lineTo(-1.8, 0);
      g.lineTo(-2.6, -16);
      g.closePath();
      g.fill();
      g.restore();
      g.restore();
    }
    if (cls === "warden") {
      g.fillStyle = lin(g, -16, -48, 16, -22, [[0, pal.armorHi], [0.4, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-14, -46);
      g.quadraticCurveTo(-18, -36, -12, -22);
      g.lineTo(12, -22);
      g.quadraticCurveTo(18, -36, 14, -46);
      g.quadraticCurveTo(0, -50, -14, -46);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(20,20,26,0.5)";
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-4, -46);
      g.lineTo(0, -38);
      g.lineTo(4, -46);
      g.stroke();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(-7, -44);
      g.lineTo(7, -44);
      g.lineTo(8, -20);
      g.lineTo(0, -15);
      g.lineTo(-8, -20);
      g.closePath();
      g.fill();
      g.fillStyle = trimCol;
      g.beginPath();
      g.arc(0, -34, 4.6, 0, TAU);
      g.fill();
      g.fillStyle = pal.clothD;
      g.beginPath();
      g.arc(0, -34, 2.6, 0, TAU);
      g.fill();
      g.fillStyle = "#3a2a20";
      rr(g, -13, -26, 26, 5.5, 2);
      g.fill();
      g.fillStyle = trimCol;
      rr(g, -3.5, -26.6, 7, 6.6, 1.6);
      g.fill();
      for (const sx of [-1, 1]) {
        g.fillStyle = lin(g, sx * 10, -52, sx * 20, -38, [[0, pal.armorHi], [0.5, pal.armor], [1, pal.armorD]]);
        g.beginPath();
        g.ellipse(sx * 14, -44, 9.2, 7.2, sx * 0.35, 0, TAU);
        g.fill();
        g.strokeStyle = trimCol;
        g.lineWidth = 1.8;
        g.beginPath();
        g.ellipse(sx * 14, -44, 8, 6, sx * 0.35, 0.2, Math.PI - 0.4 + 0);
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.22)";
        g.beginPath();
        g.ellipse(sx * 13, -47, 4.4, 2, sx * 0.3, 0, TAU);
        g.fill();
      }
      if (ar > 0) {
        g.strokeStyle = trimCol;
        g.lineWidth = 2;
        g.shadowColor = trimCol;
        g.shadowBlur = 6;
        g.beginPath();
        g.moveTo(-13, -40);
        g.quadraticCurveTo(0, -43, 13, -40);
        g.stroke();
        g.shadowBlur = 0;
      }
      g.save();
      g.translate(-18, -33 - sw * 2);
      g.rotate(-0.12);
      const sc = ar > 0 ? trimCol : "#c9a15c";
      g.save();
      g.shadowColor = sc;
      g.shadowBlur = ar > 0 ? 8 : 3;
      g.fillStyle = lin(g, -10, -16, 10, 14, [[0, pal.armorHi], [0.5, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(0, -16);
      g.quadraticCurveTo(11, -14, 11, -2);
      g.quadraticCurveTo(9, 10, 0, 16);
      g.quadraticCurveTo(-9, 10, -11, -2);
      g.quadraticCurveTo(-11, -14, 0, -16);
      g.fill();
      g.restore();
      g.strokeStyle = sc;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -15);
      g.quadraticCurveTo(10, -13, 10, -2);
      g.quadraticCurveTo(8, 9, 0, 15);
      g.quadraticCurveTo(-8, 9, -10, -2);
      g.quadraticCurveTo(-10, -13, 0, -15);
      g.stroke();
      g.fillStyle = sc;
      g.beginPath();
      g.arc(0, -2, 4.2, 0, TAU);
      g.fill();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.arc(0, -2, 2.4, 0, TAU);
      g.fill();
      g.restore();
    } else if (cls === "embercaller") {
      g.fillStyle = lin(g, -14, -47, 14, -28, [[0, pal.armorHi], [0.5, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-11, -45);
      g.lineTo(11, -45);
      g.quadraticCurveTo(14, -36, 11, -28);
      g.lineTo(-11, -28);
      g.quadraticCurveTo(-14, -36, -11, -45);
      g.closePath();
      g.fill();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(-6, -46);
      g.lineTo(0, -36);
      g.lineTo(6, -46);
      g.closePath();
      g.fill();
      g.fillStyle = trimCol;
      rr(g, -12, -32, 24, 4.4, 2);
      g.fill();
      g.save();
      g.shadowColor = trimCol;
      g.shadowBlur = 8;
      g.fillStyle = "#ffe6a8";
      starPath(g, 0, -39, 4.4, 4, 0.4);
      g.fill();
      g.restore();
      g.fillStyle = pal.armorD;
      g.beginPath();
      g.moveTo(-13, -44);
      g.lineTo(-19, -36);
      g.lineTo(-10, -38);
      g.lineTo(0, -34);
      g.lineTo(10, -38);
      g.lineTo(19, -36);
      g.lineTo(13, -44);
      g.quadraticCurveTo(0, -48, -13, -44);
      g.closePath();
      g.fill();
      g.strokeStyle = trimCol;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-18, -37);
      g.lineTo(-10, -39);
      g.lineTo(0, -35);
      g.lineTo(10, -39);
      g.lineTo(18, -37);
      g.stroke();
      if (ar > 0) {
        g.strokeStyle = trimCol;
        g.lineWidth = 1.8;
        g.shadowColor = trimCol;
        g.shadowBlur = 6;
        g.beginPath();
        g.moveTo(-11, -30);
        g.lineTo(11, -30);
        g.stroke();
        g.shadowBlur = 0;
      }
    } else {
      g.fillStyle = lin(g, -13, -47, 13, -24, [[0, pal.armorHi], [0.5, pal.armor], [1, pal.armorD]]);
      g.beginPath();
      g.moveTo(-10, -45);
      g.quadraticCurveTo(-14, -36, -10, -24);
      g.lineTo(10, -24);
      g.quadraticCurveTo(14, -36, 10, -45);
      g.closePath();
      g.fill();
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(-11, -46);
      g.quadraticCurveTo(0, -40, 12, -45);
      g.lineTo(11, -39);
      g.quadraticCurveTo(0, -35, -10, -40);
      g.closePath();
      g.fill();
      g.fillStyle = pal.clothD;
      g.beginPath();
      g.moveTo(3, -42);
      g.quadraticCurveTo(8, -36, 5, -29);
      g.lineTo(1, -32);
      g.quadraticCurveTo(3, -36, -1, -40);
      g.closePath();
      g.fill();
      g.strokeStyle = "#6f5336";
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(-9, -43);
      g.lineTo(8, -27);
      g.stroke();
      g.fillStyle = "#2a201a";
      rr(g, -11, -27, 22, 4.6, 2);
      g.fill();
      g.fillStyle = trimCol;
      g.beginPath();
      g.arc(0, -24.6, 2.2, 0, TAU);
      g.fill();
      if (ar > 0) {
        g.strokeStyle = trimCol;
        g.lineWidth = 1.8;
        g.shadowColor = trimCol;
        g.shadowBlur = 6;
        g.beginPath();
        g.moveTo(-10, -32);
        g.lineTo(10, -32);
        g.stroke();
        g.shadowBlur = 0;
      }
    }
    g.fillStyle = pal.skin;
    g.beginPath();
    g.arc(1, -58, 8.8, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.14)";
    g.beginPath();
    g.ellipse(1, -53, 6, 3.4, 0, 0, TAU);
    g.fill();
    if (!helmArt && cls === "warden") {
      g.fillStyle = "#2a1c14";
      g.beginPath();
      g.arc(-2, -58.4, 1.3, 0, TAU);
      g.arc(4.2, -58.4, 1.3, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(60,30,20,0.55)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-1, -53.4);
      g.quadraticCurveTo(1.4, -52.2, 4, -53.4);
      g.stroke();
    }
    if (cls === "nightblade" && !helmArt) {
      g.fillStyle = "#1c181c";
      g.beginPath();
      g.arc(-6, -63, 4.4, 0, TAU);
      g.fill();
    }
    if (helmArt)
      this.headgearArt(g, helmArt, cls, pal, trimCol, hr > 0 ? RAR_COL[hr - 1] : null);
    else
      this.headgearDefault(g, cls, pal, trimCol);
    const handY = casting ? -43 : -36;
    const handX = casting ? 19 : 16;
    g.strokeStyle = "rgba(12,10,12,0.5)";
    g.lineWidth = 9.4;
    g.beginPath();
    g.moveTo(11, -42);
    g.quadraticCurveTo(19, -36 - (casting ? 5 : 0), handX, handY);
    g.stroke();
    g.strokeStyle = cls === "embercaller" ? pal.armor : pal.armor;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(11, -42);
    g.quadraticCurveTo(19, -36 - (casting ? 5 : 0), handX, handY);
    g.stroke();
    g.strokeStyle = trimCol;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(handX - 3, handY - 2.4);
    g.lineTo(handX + 2.4, handY + 2);
    g.stroke();
    if (cls === "warden") {
      g.fillStyle = pal.armor;
      g.beginPath();
      g.ellipse(15, -42, 6.8, 5.4, 0.3, 0, TAU);
      g.fill();
      g.strokeStyle = trimCol;
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.save();
    g.translate(handX, handY + 1);
    this.drawWeaponArt(g, wArt, wCol, wGlow, casting, pal, trimCol);
    g.restore();
    g.fillStyle = cls === "warden" ? pal.armorD : pal.skin;
    g.beginPath();
    g.arc(handX, handY - 1, 3.6, 0, TAU);
    g.fill();
    if (casting) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const fl = 0.65 + 0.35 * Math.sin(t * 24);
      g.fillStyle = rad(g, handX, handY - 4, 1, handX, handY - 4, 30, [[0, cls === "embercaller" ? `rgba(255,200,110,${0.7 * fl})` : `rgba(255,240,200,${0.45 * fl})`], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(handX, handY - 4, 30, 0, TAU);
      g.fill();
      g.restore();
    }
    if (trArt) {
      const tc = tr > 0 ? RAR_COL[tr - 1] : "#c9a15c";
      const orbY = -68 + Math.sin(t * 2.2 + seed) * 2.4;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 20, orbY, 0.5, 20, orbY, 16, [[0, tc], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(20, orbY, 16, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.shadowColor = tc;
      g.shadowBlur = 8;
      g.fillStyle = tc;
      starPath(g, 20, orbY, 3.8, 4, 0.4);
      g.fill();
      g.restore();
    }
    g.restore();
    const bf = c.bf || [];
    const has = (id) => bf.some((b) => (Array.isArray(b) ? b[0] : b) === id);
    if (has("iron_skin")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(255,214,130,0.75)";
      g.lineWidth = 2;
      g.shadowColor = "#ffcf7a";
      g.shadowBlur = 10;
      g.beginPath();
      g.ellipse(0, -36, 27, 38, 0, 0, TAU);
      g.stroke();
      g.globalAlpha = 0.16;
      g.fillStyle = "#ffcf7a";
      g.beginPath();
      g.ellipse(0, -36, 27, 38, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    if (has("warhorn") || has("empower")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(255,190,90,0.55)";
      g.lineWidth = 2;
      const rr2 = 24 + t * 34 % 24;
      g.globalAlpha = 1 - (rr2 - 24) / 24;
      g.beginPath();
      g.ellipse(0, -2, rr2, rr2 * 0.45, 0, 0, TAU);
      g.stroke();
      g.restore();
      for (let k = 0;k < 3; k++) {
        const ph = (t * 0.9 + k / 3) % 1;
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = (1 - ph) * 0.7;
        g.fillStyle = "#ffd98a";
        g.beginPath();
        g.arc(Math.sin(ph * 6 + k * 2) * 16, -20 - ph * 46, 2, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    if (has("dance")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 16);
      g.fillStyle = rad(g, 0, -34, 3, 0, -34, 48, [[0, "rgba(134,247,218,0.6)"], [0.6, "rgba(140,100,255,0.25)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(0, -34, 48, 0, TAU);
      g.fill();
      g.restore();
    }
    if (has("evade") || has("smoke")) {
      g.save();
      g.globalAlpha = 0.26;
      g.fillStyle = "#b9a6ff";
      for (let k = 0;k < 3; k++) {
        g.beginPath();
        g.ellipse(-14 + k * 14, -20 - k * 10 + Math.sin(t * 2 + k) * 3, 14, 10, 0, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("stun")) {
      for (let k = 0;k < 3; k++) {
        const a = t * 4 + k * 2.1;
        g.save();
        g.fillStyle = "#ffe08a";
        g.shadowColor = "#ffe08a";
        g.shadowBlur = 6;
        starPath(g, Math.cos(a) * 14, -76 + Math.sin(a) * 4, 4, 5, 0.45);
        g.fill();
        g.restore();
      }
    }
    if (has("slow") || has("weaken")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(140,200,255,0.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, -1, 24, 10, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (has("burn")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 2 + k * 0.33) % 1;
        g.globalAlpha = (1 - ph) * 0.75;
        g.fillStyle = "#ff9a3d";
        g.beginPath();
        g.ellipse(-8 + k * 8 + Math.sin(t * 8 + k) * 2, -34 - ph * 26, 3.4 - ph * 1.6, 6 - ph * 3, 0, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("poison")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 1.6 + k * 0.33) % 1;
        g.globalAlpha = (1 - ph) * 0.7;
        g.fillStyle = "#8be36a";
        g.beginPath();
        g.arc(-9 + k * 9, -24 - ph * 34, 2.4 + k * 0.4, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("bleed")) {
      g.save();
      g.fillStyle = "rgba(220,70,70,0.8)";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 1.4 + k * 0.33) % 1;
        g.globalAlpha = 1 - ph;
        g.beginPath();
        g.ellipse(-6 + k * 7, -26 + ph * 26, 1.8, 3.4, 0, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (c.sh > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 0, -34, 8, 0, -34, 42, [[0, "rgba(120,190,255,0.05)"], [0.75, "rgba(130,200,255,0.2)"], [1, "rgba(170,225,255,0.6)"]]);
      g.beginPath();
      g.ellipse(0, -36, 29, 40, 0, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(190,235,255,0.75)";
      g.lineWidth = 1.8;
      g.shadowColor = "#9fd6ff";
      g.shadowBlur = 8;
      g.beginPath();
      g.ellipse(0, -36, 29, 40, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (c.inv && !c.isSelf) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(255,225,160,0.5)";
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.lineDashOffset = -t * 30;
      g.beginPath();
      g.ellipse(0, -1, 28, 11, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
  }
  drawPlayer(g, p) {
    this.drawCharacter(g, p);
    if (p.isSelf || p.film) {
      const t = this.time, lx = p.isSelf ? -24 : -22, ly = -34 + Math.sin(t * 2.2 + (p.x || 0)) * 1.6;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, lx, ly, 1, lx, ly, 42, [[0, "rgba(255,205,120,0.55)"], [0.4, "rgba(255,170,80,0.2)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(lx, ly, 42, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "#2a1d12";
      rr(g, lx - 5, ly - 8, 10, 15, 3);
      g.fill();
      g.save();
      g.shadowColor = "#ffd27a";
      g.shadowBlur = 10;
      g.fillStyle = "#ffe6a8";
      rr(g, lx - 3.6, ly - 6, 7.2, 11, 2);
      g.fill();
      g.restore();
      g.strokeStyle = "#c9a15c";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(lx, ly - 8);
      g.quadraticCurveTo(lx + 8, ly - 16, lx + 16, ly - 10);
      g.stroke();
    }
  }
  drawLoot(g, l) {
    const t = this.time, id = hashStr(String(l.id || "l"));
    const bob = Math.sin(t * 2.2 + id % 10) * 2.2;
    const k = l.k || "i";
    if (k === "g") {
      shadow(g, 12, 4.4, 0.35);
      for (const [cx, cy, rr2] of [[-6, -4, 5], [5, -5, 5.2], [0, -8, 5.6], [-2, -12, 4.4], [7, -9, 3.6]]) {
        g.fillStyle = "#8f6a24";
        g.beginPath();
        g.ellipse(cx + 0.8, cy + 1.4, rr2, rr2 * 0.52, 0, 0, TAU);
        g.fill();
        g.fillStyle = "#f0c95c";
        g.beginPath();
        g.ellipse(cx, cy, rr2, rr2 * 0.52, 0, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(255,250,210,0.65)";
        g.beginPath();
        g.ellipse(cx - rr2 * 0.25, cy - rr2 * 0.16, rr2 * 0.42, rr2 * 0.2, 0, 0, TAU);
        g.fill();
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = rad(g, 0, -5 + bob * 0.4, 1, 0, -5 + bob * 0.4, 34, [[0, "rgba(255,205,100,0.42)"], [1, "rgba(0,0,0,0)"]]);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, -5 + bob * 0.4, 34, 0, TAU);
      g.fill();
      for (let i = 0;i < 3; i++) {
        const ph = (t * 0.8 + i * 0.33 + id % 7 * 0.1) % 1;
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
        g.fillStyle = "#fff1b8";
        starPath(g, -12 + i * 12 + Math.sin(ph * 5 + i) * 4, -16 - ph * 22, 3.2, 4, 0.35);
        g.fill();
      }
      g.restore();
      return;
    }
    if (k === "p") {
      shadow(g, 11, 4, 0.35);
      const im = getImg(potionIconURL());
      const y = -30 + bob;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 0, y, 1, 0, y, 34, [[0, "rgba(255,120,90,0.4)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(0, y, 34, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "rgba(12,14,20,0.85)";
      rr(g, -18, y - 18, 36, 36, 8);
      g.fill();
      g.strokeStyle = "rgba(255,140,110,0.8)";
      g.lineWidth = 2;
      rr(g, -18, y - 18, 36, 36, 8);
      g.stroke();
      if (im.complete)
        g.drawImage(im, -16, y - 16, 32, 32);
      else {
        g.fillStyle = "#ff6a4d";
        g.beginPath();
        g.arc(0, y + 3, 9, 0, TAU);
        g.fill();
      }
      return;
    }
    const rar = l.rar ?? 0;
    const col = RAR_COL[rar] || RAR_COL[0];
    const h = 74 + rar * 16;
    g.save();
    g.globalCompositeOperation = "lighter";
    const bg = lin(g, 0, -h, 0, 0, [[0, "rgba(0,0,0,0)"], [0.35, col + "30"], [1, col + "a8"]]);
    g.fillStyle = bg;
    const bw = 9 + rar * 2.6, tw = 5 + rar * 1.6;
    g.beginPath();
    g.moveTo(-tw, -h);
    g.lineTo(tw, -h);
    g.lineTo(bw, 0);
    g.lineTo(-bw, 0);
    g.closePath();
    g.fill();
    const bg2 = lin(g, 0, -h * 0.85, 0, 0, [[0, "rgba(255,255,255,0)"], [1, col + "cc"]]);
    g.fillStyle = bg2;
    g.beginPath();
    g.moveTo(-tw * 0.4, -h * 0.85);
    g.lineTo(tw * 0.4, -h * 0.85);
    g.lineTo(bw * 0.45, 0);
    g.lineTo(-bw * 0.45, 0);
    g.closePath();
    g.fill();
    for (let i = 0;i < 3 + rar; i++) {
      const ph = (t * (0.4 + i * 0.03) + i * 0.27 + id % 13 * 0.07) % 1;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
      g.fillStyle = col;
      g.beginPath();
      g.arc(Math.sin(i * 2.3 + t * 1.4) * (6 + rar * 2), -ph * h * 0.9, 1.4 + i % 3 * 0.7, 0, TAU);
      g.fill();
    }
    g.restore();
    const iy = -32 + bob;
    const size = 34 + (rar >= 3 ? 4 : 0);
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 8 + rar * 3;
    g.fillStyle = "rgba(10,12,18,0.9)";
    rr(g, -size / 2, iy - size / 2, size, size, 8);
    g.fill();
    g.restore();
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.globalAlpha = 0.95;
    rr(g, -size / 2, iy - size / 2, size, size, 8);
    g.stroke();
    g.globalAlpha = 1;
    const im = getImg(itemIconURL({ art: l.ar || "sword", rarity: RARITIES[rar] ? RARITIES[rar].id : "common" }));
    if (im.complete)
      g.drawImage(im, -size / 2 + 3, iy - size / 2 + 3, size - 6, size - 6);
    else {
      g.fillStyle = col;
      starPath(g, 0, iy, 7, 4, 0.4);
      g.fill();
    }
    if (rar >= 2) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = "#ffffff";
      const ph = (t * 1.1 + id % 9 * 0.13) % 1;
      g.globalAlpha = Math.sin(ph * Math.PI);
      starPath(g, size / 2 - 2, iy - size / 2 + 2 - ph * 8, 3.6 + rar * 0.5, 4, 0.32);
      g.fill();
      g.restore();
    }
    const v = this.view;
    const near = v && v.me && Math.hypot((v.me.rx ?? v.me.x) - (l.rx ?? l.x), (v.me.ry ?? v.me.y) - (l.ry ?? l.y)) < 170;
    const hovered = v && v.hover && v.hover.kind === "loot" && v.hover.id === l.id;
    if (l.n && (rar >= 2 || near || hovered)) {
      g.save();
      g.font = '600 11px "URW Gothic", "Nimbus Sans", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      const tw2 = g.measureText(l.n).width + 14;
      g.fillStyle = "rgba(8,10,16,0.82)";
      rr(g, -tw2 / 2, iy - size / 2 - 22, tw2, 17, 8);
      g.fill();
      g.strokeStyle = col + "88";
      g.lineWidth = 1;
      rr(g, -tw2 / 2, iy - size / 2 - 22, tw2, 17, 8);
      g.stroke();
      g.fillStyle = col;
      g.fillText(l.n, 0, iy - size / 2 - 13.2);
      g.restore();
    }
  }
  monTop(ty) {
    return { bog_skitter: 48, sporeling: 84, mire_thrall: 102, fen_stalker: 66, ashen_hound: 74, carrion_rook: 106, wickerman: 142, hollow_reaver: 130, cinder_wraith: 114, pyre_acolyte: 130, obsidian_sentinel: 152, magma_golem: 158, gloamroot: 306, blight_bloom: 112 }[ty] || 72;
  }
  drawMonster(g, m) {
    const t = this.time, ty = m.ty;
    const sc = (m.sc || 1) * (m.el ? 1.16 : 1);
    const flip = Math.cos(m.d ?? 0.35) < 0 ? -1 : 1;
    const seed = hashStr(String(m.id || ty)) % 1000;
    const wk = m.walk ?? t * 8 + seed;
    const moving = m.st === "chase" || m.st === "mv";
    const S = {
      t,
      ty,
      wk,
      seed,
      moving,
      flip,
      sc,
      boss: ty === "gloamroot",
      acting: m.st === "act",
      trans: m.st === "trans",
      a: m.a || "",
      en: !!m.en,
      ph: m.ph || 0,
      hp: m.hp / Math.max(1, m.mhp)
    };
    if (m.el && ty !== "gloamroot") {
      g.save();
      g.globalCompositeOperation = "lighter";
      const rx = 34 * sc, pul = 0.78 + 0.22 * Math.sin(t * 2.6 + seed);
      g.fillStyle = rad(g, 0, 0, 2, 0, 0, rx * 1.5, [[0, "rgba(255,205,110,0.26)"], [0.6, "rgba(255,170,70,0.1)"], [1, "rgba(0,0,0,0)"]]);
      g.save();
      g.scale(1, 0.5);
      g.beginPath();
      g.arc(0, 0, rx * 1.5, 0, TAU);
      g.fill();
      g.restore();
      g.strokeStyle = "rgba(255,214,130,0.6)";
      g.lineWidth = 1.8;
      g.setLineDash([7, 7]);
      g.lineDashOffset = t * 22;
      g.beginPath();
      g.ellipse(0, 0, rx * pul, rx * 0.48 * pul, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }
    switch (ty) {
      case "bog_skitter":
        this.monSkitter(g, S);
        break;
      case "sporeling":
        this.monSporeling(g, S);
        break;
      case "mire_thrall":
        this.monThrall(g, S);
        break;
      case "fen_stalker":
        this.monStalker(g, S);
        break;
      case "ashen_hound":
        this.monHound(g, S);
        break;
      case "carrion_rook":
        this.monRook(g, S);
        break;
      case "wickerman":
        this.monWickerman(g, S);
        break;
      case "hollow_reaver":
        this.monReaver(g, S);
        break;
      case "cinder_wraith":
        this.monWraith(g, S);
        break;
      case "pyre_acolyte":
        this.monAcolyte(g, S);
        break;
      case "obsidian_sentinel":
        this.monSentinel(g, S);
        break;
      case "magma_golem":
        this.monGolem(g, S);
        break;
      case "gloamroot":
        this.monGloamroot(g, S);
        break;
      case "blight_bloom":
        this.monBloom(g, S);
        break;
      default:
        this.monSkitter(g, S);
        break;
    }
    if (m.inv) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(255,225,160,0.55)";
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.lineDashOffset = -t * 30;
      g.beginPath();
      g.ellipse(0, 0, 28 * sc, 11 * sc, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (ty === "gloamroot")
      this.bossAura(g, m, S);
    this.monsterBuffs(g, m);
  }
  bossAura(g, m, S) {
    const t = this.time, v = this.view;
    const pc = S.ph === 3 ? "#ff8a3a" : S.ph === 2 ? "#6ff0e0" : "#b9f26a";
    const mx = m.x ?? m.rx, my = m.y ?? m.ry;
    if (v && v.boss && v.boss.w) {
      for (const e of v.ents || []) {
        if (e.k !== "m" || e.ty !== "blight_bloom")
          continue;
        const dx = (e.x ?? e.rx) - mx, dy = (e.y ?? e.ry) - my;
        const ex = (dx - dy) * AX, ey = (dx + dy) * AY - 36 - 50;
        const pulse = 0.55 + 0.45 * Math.sin(t * 5 + e.id % 9);
        g.save();
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = `rgba(155,232,106,${0.32 + 0.3 * pulse})`;
        g.lineWidth = 3.6;
        g.shadowColor = "#9be86a";
        g.shadowBlur = 10;
        g.beginPath();
        g.moveTo(4, -110);
        g.quadraticCurveTo(ex * 0.42 + Math.sin(t * 3 + e.id % 7) * 18, ey * 0.5 - 70, ex, ey);
        g.stroke();
        g.strokeStyle = `rgba(230,255,190,${0.55 * pulse})`;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(4, -110);
        g.quadraticCurveTo(ex * 0.42 + Math.sin(t * 3 + e.id % 7) * 18, ey * 0.5 - 70, ex, ey);
        g.stroke();
        const k = (t * 0.7 + e.id % 10 * 0.1) % 1;
        const cx = ex * 0.42 + Math.sin(t * 3 + e.id % 7) * 18, cy = ey * 0.5 - 70;
        const bx = (1 - k) * (1 - k) * 4 + 2 * (1 - k) * k * cx + k * k * ex;
        const by = (1 - k) * (1 - k) * -110 + 2 * (1 - k) * k * cy + k * k * ey;
        g.fillStyle = "#d8ffb0";
        g.shadowColor = "#9be86a";
        g.shadowBlur = 8;
        g.beginPath();
        g.arc(bx, by, 3.4, 0, TAU);
        g.fill();
        g.restore();
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      const cy = -126, rx = 106, ry = 128;
      g.fillStyle = rad(g, -26, cy - 34, 8, 0, cy, ry, [[0, "rgba(140,240,220,0.04)"], [0.72, "rgba(140,240,220,0.11)"], [1, "rgba(190,255,240,0.4)"]]);
      g.beginPath();
      g.ellipse(0, cy, rx, ry, 0, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(190,255,240,0.62)";
      g.lineWidth = 2.6;
      g.shadowColor = "#8ff2e0";
      g.shadowBlur = 12;
      g.setLineDash([16, 12]);
      g.lineDashOffset = -t * 30;
      g.beginPath();
      g.ellipse(0, cy, rx, ry, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = "rgba(140,240,220,0.22)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(0, cy, rx * 0.86, ry * 0.9, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (S.trans) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const pu = 0.6 + 0.4 * Math.sin(t * 16);
      g.fillStyle = rad(g, 0, -128, 10, 0, -128, 190, [[0, "rgba(255,255,255," + 0.26 * pu + ")"], [0.5, "rgba(160,240,200," + 0.18 * pu + ")"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.ellipse(0, -128, 190, 170, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    if (S.ph === 3) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 10; k++) {
        const ph = (t * 0.6 + k * 0.137 + S.seed % 7 * 0.03) % 1;
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
        g.fillStyle = k % 3 === 0 ? "#ffe08a" : "#ff8a3a";
        g.shadowColor = "#ff7a2a";
        g.shadowBlur = 8;
        g.beginPath();
        g.arc(-84 + k * 19 + Math.sin(t * 1.7 + k * 2.1) * 14, -60 - ph * 170, 2.6 + k % 3, 0, TAU);
        g.fill();
      }
      g.restore();
    } else {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 8; k++) {
        const ph = (t * 0.45 + k * 0.16 + S.seed % 7 * 0.03) % 1;
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
        g.fillStyle = k % 2 ? pc : "#f0ffcf";
        g.shadowColor = pc;
        g.shadowBlur = 7;
        g.beginPath();
        g.arc(-76 + k * 21 + Math.sin(t * 1.4 + k * 2.3) * 12, -70 - ph * 140, 2 + k % 3 * 0.7, 0, TAU);
        g.fill();
      }
      g.restore();
    }
  }
  monsterBuffs(g, m) {
    const bf = m.bf || [];
    if (!bf.length && !m.en)
      return;
    const has = (id) => bf.includes(id);
    const t = this.time, top = this.monTop(m.ty) * (m.sc || 1) * (m.el ? 1.16 : 1);
    if (has("burn")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 2.4 + k * 0.33 + m.id % 5 * 0.1) % 1;
        g.globalAlpha = (1 - ph) * 0.85;
        g.fillStyle = k % 2 ? "#ff9a3d" : "#ffd76a";
        g.shadowColor = "#ff8a3a";
        g.shadowBlur = 8;
        g.beginPath();
        g.ellipse(-top * 0.16 + k * top * 0.16 + Math.sin(t * 9 + k) * 3, -top * 0.42 - ph * top * 0.45, 3.2 * (1 - ph * 0.5), 7 * (1 - ph * 0.5), 0, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("poison")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 1.5 + k * 0.33) % 1;
        g.globalAlpha = (1 - ph) * 0.8;
        g.fillStyle = "#8be36a";
        g.beginPath();
        g.arc(-top * 0.14 + k * top * 0.14, -top * 0.3 - ph * top * 0.45, 2.6 + k * 0.5, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("bleed")) {
      g.save();
      g.fillStyle = "rgba(225,70,70,0.85)";
      for (let k = 0;k < 3; k++) {
        const ph = (t * 1.5 + k * 0.33) % 1;
        g.globalAlpha = 1 - ph;
        g.beginPath();
        g.ellipse(-top * 0.08 + k * top * 0.08, -top * 0.36 + ph * top * 0.34, 2, 3.6, 0, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (has("stun")) {
      for (let k = 0;k < 3; k++) {
        const a = t * 4 + k * 2.1;
        g.save();
        g.fillStyle = "#ffe08a";
        g.shadowColor = "#ffe08a";
        g.shadowBlur = 6;
        starPath(g, Math.cos(a) * 15, -top - 8 + Math.sin(a) * 4, 4.2, 5, 0.45);
        g.fill();
        g.restore();
      }
    }
    if (has("slow")) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(140,200,255,0.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 0, 26 * (m.sc || 1) + 8, 10 * (m.sc || 1) + 3, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (m.en) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const pu = 0.5 + 0.5 * Math.sin(t * 8);
      g.strokeStyle = `rgba(255,90,60,${0.3 + 0.3 * pu})`;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(0, -top * 0.46, top * 0.34, top * 0.46, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
  }
  monSkitter(g, s) {
    const { t, wk, moving, acting, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 23, 8, 0.42);
    const bob = Math.sin(wk * 2.2) * 1.6 + Math.sin(t * 3 + s.seed) * 1.2;
    const lunge = acting ? 5 : 0;
    g.save();
    g.translate(lunge * 0.6, -13 - bob);
    const fl = Math.sin(t * 46 + s.seed);
    for (const [ox, oy, ang, len, colA] of [[-3, -8, -0.78, 27, 0.3], [3, -6, -0.22, 23, 0.24]]) {
      g.save();
      g.translate(ox, oy);
      g.rotate(ang + fl * 0.22);
      g.fillStyle = rad(g, 0, 0, 1, -len * 0.4, -5, len, [[0, "rgba(210,255,238," + colA + ")"], [0.7, "rgba(150,235,210," + colA * 0.5 + ")"], [1, "rgba(120,220,200,0)"]]);
      g.beginPath();
      g.ellipse(-len * 0.45, -5, len * 0.62, 8, 0.15, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(200,255,240,0.35)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-len, -6);
      g.stroke();
      g.restore();
    }
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let k = 0;k < 3; k++) {
      const sw = Math.sin(wk + k * 2.1) * (moving ? 4.5 : 1.5);
      for (const sd of [-1, 1]) {
        const bx = sd * 4 + (k - 1) * 3, by = 2;
        const kx = bx + sd * (9 + k * 2), ky = by - 13 - k * 1.5;
        const fx = bx + sd * (16 + k * 4) + sw * (k % 2 ? 1 : -1), fy = 14 + k * 1.4;
        g.strokeStyle = "#16241f";
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(kx, ky);
        g.lineTo(fx, fy);
        g.stroke();
        g.strokeStyle = "#3c6a5c";
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(kx, ky);
        g.lineTo(fx, fy);
        g.stroke();
      }
    }
    g.fillStyle = lin(g, -24, -14, 0, 4, [[0, "#0f2a26"], [0.5, "#1f5448"], [1, "#0b1a18"]]);
    g.beginPath();
    g.ellipse(-11, -6, 15, 11, -0.35, 0, TAU);
    g.fill();
    g.save();
    g.strokeStyle = "rgba(124,242,192,0.85)";
    g.lineWidth = 2;
    g.shadowColor = "#7cf2c0";
    g.shadowBlur = 8;
    for (let k = 0;k < 3; k++) {
      g.beginPath();
      g.ellipse(-11 - k * 1.5, -6, 11 - k * 3, 1.4, -0.35 + k * 0.12, 0, Math.PI);
      g.stroke();
    }
    g.restore();
    g.fillStyle = lin(g, -10, -18, 12, -2, [[0, "#2c6a5a"], [0.5, "#1a463c"], [1, "#0d2620"]]);
    g.beginPath();
    g.ellipse(2, -4, 11, 9, 0.2, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(160,255,225,0.25)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(-1, -7, 6, 3, 0.2, 0, Math.PI);
    g.stroke();
    const hx = 13 + (acting ? 3 : 0), hy = -9;
    g.fillStyle = lin(g, hx - 6, hy - 7, hx + 6, hy + 7, [[0, "#3a8070"], [1, "#123029"]]);
    g.beginPath();
    g.arc(hx, hy, 7, 0, TAU);
    g.fill();
    g.save();
    g.translate(hx + 4, hy + 1);
    g.rotate(0.18 + (acting ? Math.sin(t * 30) * 0.08 : 0));
    g.fillStyle = "#d8e8e0";
    g.beginPath();
    g.moveTo(0, -2);
    g.lineTo(22, -0.6);
    g.lineTo(0, 2.4);
    g.closePath();
    g.fill();
    g.restore();
    g.save();
    g.shadowColor = en ? "#ff7a5a" : "#9bff7a";
    g.shadowBlur = 9;
    g.fillStyle = en ? "#ff9a7a" : "#b6ff8a";
    g.beginPath();
    g.ellipse(hx + 2, hy - 3.4, 2.6, 2, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(hx + 4.6, hy + 0.6, 2, 1.6, 0, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
  }
  monSporeling(g, s) {
    const { t, wk, moving, acting, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 24, 9, 0.42);
    const bob = Math.sin(wk * 1.6 + s.seed) * 2 + Math.sin(t * 2.2 + s.seed) * 1.2;
    const bounce = acting ? Math.abs(Math.sin(t * 9)) * 6 : 0;
    const sq = 1 + (moving ? Math.sin(wk * 2) * 0.04 : 0) + (acting ? -0.08 : 0);
    g.save();
    g.translate(0, -bob - bounce);
    for (const sd of [-1, 1]) {
      const lift = moving ? Math.max(0, Math.sin(wk + (sd > 0 ? Math.PI : 0))) * 4 : 0;
      g.fillStyle = lin(g, sd * 9 - 6, -6, sd * 9 + 6, 0, [[0, "#d8cfa8"], [1, "#8a7d5a"]]);
      g.beginPath();
      g.ellipse(sd * 10, -3 - lift, 8, 5, sd * 0.2, 0, TAU);
      g.fill();
    }
    g.fillStyle = lin(g, -14, -48, 14, -8, [[0, "#efe6c8"], [0.45, "#cfc39c"], [1, "#8f8462"]]);
    g.beginPath();
    g.moveTo(-12, -44);
    g.quadraticCurveTo(-17 * sq, -24, -15, -5);
    g.quadraticCurveTo(0, 1, 15, -5);
    g.quadraticCurveTo(17 * sq, -24, 12, -44);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(90,76,48,0.35)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-5, -40);
    g.quadraticCurveTo(-8, -24, -6, -8);
    g.stroke();
    g.beginPath();
    g.moveTo(6, -40);
    g.quadraticCurveTo(8, -24, 6, -8);
    g.stroke();
    for (const sd of [-1, 1]) {
      g.strokeStyle = "#b8ab84";
      g.lineWidth = 4;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sd * 13, -34);
      g.quadraticCurveTo(sd * 22, -30 + Math.sin(t * 3 + sd) * 2, sd * 24, -22 + (acting ? -8 : 0));
      g.stroke();
    }
    g.fillStyle = "#2a2a1c";
    g.beginPath();
    g.ellipse(-4.4, -29, 2.4, 3.2, 0, 0, TAU);
    g.ellipse(4.4, -29, 2.4, 3.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#fff8d8";
    g.beginPath();
    g.arc(-3.8, -30.2, 1, 0, TAU);
    g.arc(5, -30.2, 1, 0, TAU);
    g.fill();
    g.strokeStyle = "#4a3a22";
    g.lineWidth = 1.8;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-4, -23);
    g.quadraticCurveTo(0, -20.6, 4, -23);
    g.stroke();
    g.save();
    g.translate(0, -42);
    g.scale(1 / Math.sqrt(sq), sq);
    g.fillStyle = lin(g, -30, -24, 30, 10, [[0, "#a8d060"], [0.4, "#6f9c3c"], [0.8, "#3f6428"], [1, "#2a441c"]]);
    g.beginPath();
    g.moveTo(-32, 4);
    g.quadraticCurveTo(-34, -16, -14, -28);
    g.quadraticCurveTo(0, -36, 14, -28);
    g.quadraticCurveTo(34, -16, 32, 4);
    g.quadraticCurveTo(16, 10, 0, 10);
    g.quadraticCurveTo(-16, 10, -32, 4);
    g.closePath();
    g.fill();
    g.fillStyle = "#d8e8b0";
    g.beginPath();
    g.moveTo(-28, 4);
    g.quadraticCurveTo(-14, 11, 0, 12);
    g.quadraticCurveTo(14, 11, 28, 4);
    g.quadraticCurveTo(0, 16, -28, 4);
    g.fill();
    const spots = [[-17, -12, 5.5], [-3, -21, 4.4], [12, -16, 6], [20, -4, 3.6], [-24, 0, 3.4], [3, -5, 3]];
    for (const [sx, sy, r] of spots) {
      g.fillStyle = "rgba(232,255,176,0.92)";
      g.beginPath();
      g.ellipse(sx, sy, r, r * 0.7, 0, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(160,230,120,0.5)";
      g.beginPath();
      g.ellipse(sx + 1, sy + 1.4, r * 0.55, r * 0.32, 0, 0, TAU);
      g.fill();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.32 + 0.14 * Math.sin(t * 2 + s.seed);
    g.fillStyle = rad(g, 0, -14, 4, 0, -14, 42, [[0, en ? "rgba(255,150,90,0.5)" : "rgba(170,240,110,0.5)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -14, 42, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    for (let k = 0;k < 4; k++) {
      const ph = (t * 0.5 + k * 0.27 + s.seed * 0.01) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
      g.fillStyle = en ? "#ff9a5a" : "#c8ff8a";
      g.shadowColor = g.fillStyle;
      g.shadowBlur = 6;
      g.beginPath();
      g.arc(-20 + k * 13 + Math.sin(t * 2 + k * 2) * 6, -50 - ph * 30, 1.8 + k * 0.4, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monThrall(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 34, 11, 0.46);
    const br = Math.sin(t * 1.7 + s.seed) * 1.6;
    const sw = moving ? Math.sin(wk) : 0;
    const wind = acting && (a === "slam" || a === "strike" || a === "swipe");
    g.save();
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, sw * (sd > 0 ? 1 : -1)) * 5;
      g.strokeStyle = "rgba(10,12,8,0.5)";
      g.lineWidth = 17;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sd * 12, -26);
      g.quadraticCurveTo(sd * 15, -14, sd * 14, -6 - lift);
      g.stroke();
      g.strokeStyle = lin(g, sd * 12 - 8, 0, sd * 12 + 8, 0, [[0, "#3a4a26"], [0.5, "#5c6e3a"], [1, "#26331a"]]);
      g.lineWidth = 13;
      g.beginPath();
      g.moveTo(sd * 12, -26);
      g.quadraticCurveTo(sd * 15, -14, sd * 14, -6 - lift);
      g.stroke();
      g.fillStyle = "#1f2a14";
      g.beginPath();
      g.ellipse(sd * 15, -3 - lift, 10, 5.4, 0, 0, TAU);
      g.fill();
    }
    g.translate(0, br * 0.5);
    g.strokeStyle = "#2a3719";
    g.lineWidth = 12;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-20, -58);
    g.quadraticCurveTo(-32, -46, -30 + sw * 3, -26);
    g.stroke();
    g.fillStyle = "#3f5028";
    g.beginPath();
    g.arc(-30 + sw * 3, -24, 7.5, 0, TAU);
    g.fill();
    g.fillStyle = lin(g, -26, -72, 28, -18, [[0, "#7c8a4c"], [0.4, "#55683a"], [1, "#2a3a1e"]]);
    g.beginPath();
    g.moveTo(-24, -62);
    g.quadraticCurveTo(-34, -44, -24, -22);
    g.quadraticCurveTo(0, -14, 26, -22);
    g.quadraticCurveTo(32, -46, 22, -64);
    g.quadraticCurveTo(0, -76, -24, -62);
    g.closePath();
    g.fill();
    g.fillStyle = rad(g, 4, -38, 2, 4, -38, 26, [[0, "rgba(178,180,110,0.85)"], [1, "rgba(120,130,70,0)"]]);
    g.beginPath();
    g.ellipse(6, -38, 19, 16, 0.1, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(60,90,40,0.7)";
    for (const [mx, my, mr] of [[-16, -58, 7], [-22, -48, 5], [18, -62, 6], [-6, -66, 6]]) {
      g.beginPath();
      g.ellipse(mx, my, mr, mr * 0.6, 0.4, 0, TAU);
      g.fill();
    }
    g.fillStyle = "rgba(160,170,90,0.55)";
    for (const [mx, my, mr] of [[-8, -30, 2.2], [16, -34, 2.6], [22, -46, 2], [-15, -40, 1.8], [8, -52, 2]]) {
      g.beginPath();
      g.arc(mx, my, mr, 0, TAU);
      g.fill();
    }
    g.fillStyle = "#4a3222";
    g.beginPath();
    g.moveTo(-20, -26);
    g.lineTo(22, -26);
    g.lineTo(19, -12);
    g.lineTo(8, -16);
    g.lineTo(2, -8);
    g.lineTo(-6, -15);
    g.lineTo(-17, -10);
    g.closePath();
    g.fill();
    g.strokeStyle = "#8a6a3f";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-21, -26);
    g.lineTo(23, -26);
    g.stroke();
    g.fillStyle = "#3a4c24";
    g.beginPath();
    g.ellipse(-22, -60, 11, 9, -0.3, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(20, -64, 10, 8, 0.3, 0, TAU);
    g.fill();
    g.strokeStyle = "#6a8a3a";
    g.lineWidth = 2.4;
    g.lineCap = "round";
    for (let k = 0;k < 4; k++) {
      const bx = -22 + k * 8, sw2 = Math.sin(t * 2 + k) * 3;
      g.beginPath();
      g.moveTo(bx, -68);
      g.quadraticCurveTo(bx + 4 + sw2, -80 - k * 2, bx + 9 + sw2, -88 - k % 2 * 5);
      g.stroke();
      g.fillStyle = "#7a5a34";
      g.beginPath();
      g.ellipse(bx + 9 + sw2, -90 - k % 2 * 5, 2.6, 5, 0.3, 0, TAU);
      g.fill();
    }
    const hx = 12, hy = -70;
    g.fillStyle = lin(g, hx - 14, hy - 12, hx + 14, hy + 12, [[0, "#7c8a4c"], [0.5, "#4a5c30"], [1, "#243018"]]);
    g.beginPath();
    g.moveTo(hx - 14, hy - 2);
    g.quadraticCurveTo(hx - 12, hy - 15, hx + 2, hy - 15);
    g.quadraticCurveTo(hx + 16, hy - 12, hx + 15, hy + 2);
    g.quadraticCurveTo(hx + 12, hy + 13, hx, hy + 14);
    g.quadraticCurveTo(hx - 12, hy + 10, hx - 14, hy - 2);
    g.closePath();
    g.fill();
    g.fillStyle = "#2c3a1c";
    g.beginPath();
    g.ellipse(hx + 2, hy - 8, 13, 4.4, 0.08, 0, TAU);
    g.fill();
    g.save();
    g.shadowColor = en ? "#ff5a3a" : "#ffe07a";
    g.shadowBlur = 8;
    g.fillStyle = en ? "#ff8a5a" : "#ffe08a";
    g.beginPath();
    g.ellipse(hx - 2, hy - 2.4, 2.6, 2, 0, 0, TAU);
    g.ellipse(hx + 8, hy - 1.6, 2.4, 2, 0, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#26331a";
    g.beginPath();
    g.ellipse(hx + 3, hy + 7, 10, 5.4, 0.05, 0, TAU);
    g.fill();
    g.fillStyle = "#e8e0c0";
    g.beginPath();
    g.moveTo(hx - 4, hy + 8);
    g.lineTo(hx - 2, hy + 1);
    g.lineTo(hx + 1, hy + 7);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(hx + 8, hy + 7);
    g.lineTo(hx + 10, hy + 0.6);
    g.lineTo(hx + 12, hy + 6);
    g.closePath();
    g.fill();
    const ang = wind ? a === "strike" ? -0.5 : -1.85 + Math.sin(t * 12) * 0.05 : 0.25 + Math.sin(t * 1.8 + 1) * 0.06;
    g.save();
    g.translate(24, -56);
    g.rotate(ang);
    g.strokeStyle = "rgba(10,12,8,0.45)";
    g.lineWidth = 14.5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(12, 6, 20, 22);
    g.stroke();
    g.strokeStyle = lin(g, 0, 0, 20, 24, [[0, "#7c8a4c"], [1, "#3a4c24"]]);
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(12, 6, 20, 22);
    g.stroke();
    g.save();
    g.translate(20, 22);
    g.rotate(-0.35);
    g.fillStyle = "#3a2a1a";
    g.beginPath();
    g.moveTo(-4, 6);
    g.lineTo(-6, -22);
    g.quadraticCurveTo(0, -30, 8, -22);
    g.lineTo(5, 6);
    g.closePath();
    g.fill();
    g.fillStyle = lin(g, -7, -22, 9, -8, [[0, "#8a6a44"], [0.5, "#5c4228"], [1, "#33241a"]]);
    g.beginPath();
    g.moveTo(-6, -4);
    g.lineTo(-8, -24);
    g.quadraticCurveTo(0, -33, 10, -24);
    g.lineTo(7, -4);
    g.closePath();
    g.fill();
    g.fillStyle = "#c9c2b0";
    for (const [nx, ny] of [[-6, -16], [6, -10], [1, -26], [-3, -8]]) {
      g.beginPath();
      g.moveTo(nx - 3, ny);
      g.lineTo(nx, ny - 6);
      g.lineTo(nx + 3, ny);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.fillStyle = "#4a5c30";
    g.beginPath();
    g.arc(21, 24, 8, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
  }
  monStalker(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 30, 9, 0.44);
    const crouch = acting && a === "pounce" ? 5 : 0;
    const sw = moving ? Math.sin(wk * 1.25) : 0;
    const glow = en ? "#ff8a5a" : "#7ff0c8";
    g.save();
    g.translate(0, crouch * 0.6);
    const leg = (hx, ph, dark) => {
      for (const sd of [-1, 1]) {
        const l = Math.sin(wk * 1.25 + ph + (sd > 0 ? Math.PI : 0));
        const lift = moving ? Math.max(0, l) * 6 : 0;
        const fx = hx + (moving ? Math.cos(wk * 1.25 + ph + (sd > 0 ? Math.PI : 0)) * 7 : 0) + sd * 3;
        g.strokeStyle = dark ? "#0e211e" : "#193832";
        g.lineWidth = dark ? 6 : 6.8;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.beginPath();
        g.moveTo(hx + sd * 4, -28);
        g.lineTo(hx + sd * 2 - 3, -16 - lift * 0.4);
        g.lineTo(fx, -3 - lift);
        g.stroke();
        g.fillStyle = "#0c1a18";
        g.beginPath();
        g.ellipse(fx + 2, -2 - lift, 6, 2.8, 0, 0, TAU);
        g.fill();
      }
    };
    leg(-16, 0, true);
    g.strokeStyle = "#16332e";
    g.lineWidth = 7;
    g.lineCap = "round";
    const tw = Math.sin(t * 2.4 + s.seed) * 8;
    g.beginPath();
    g.moveTo(-20, -32);
    g.quadraticCurveTo(-38, -36, -44 - sw * 3, -52 + tw * 0.6);
    g.quadraticCurveTo(-48, -62, -54, -56 + tw);
    g.stroke();
    g.save();
    g.strokeStyle = glow;
    g.globalAlpha = 0.5;
    g.lineWidth = 2;
    g.shadowColor = glow;
    g.shadowBlur = 7;
    g.beginPath();
    g.moveTo(-44 - sw * 3, -52 + tw * 0.6);
    g.quadraticCurveTo(-48, -62, -54, -56 + tw);
    g.stroke();
    g.restore();
    g.fillStyle = lin(g, -24, -22, 22, -40, [[0, "#0f2420"], [0.45, "#21473e"], [1, "#3a6a5c"]]);
    g.beginPath();
    g.ellipse(-2, -33, 25, 12, -0.1, 0, TAU);
    g.fill();
    g.fillStyle = "#1c3f38";
    g.beginPath();
    g.ellipse(-16, -30, 12, 10, -0.2, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(14, -32, 10, 9, 0.2, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(10,24,22,0.6)";
    g.lineWidth = 2.6;
    for (let k = 0;k < 4; k++) {
      g.beginPath();
      g.moveTo(-12 + k * 8, -44 + k * 0.6);
      g.quadraticCurveTo(-10 + k * 8, -36, -13 + k * 8, -28);
      g.stroke();
    }
    leg(14, Math.PI, false);
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let k = 0;k < 6; k++) {
      const fx = -18 + k * 7, fy = -43.5 - Math.sin(k / 5 * Math.PI) * 4 + k * 0.5;
      g.fillStyle = glow;
      g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + k * 0.8);
      g.beginPath();
      g.moveTo(fx - 3, fy);
      g.lineTo(fx, fy - 7 - (k === 2 || k === 3 ? 3 : 0));
      g.lineTo(fx + 3.4, fy + 0.4);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.fillStyle = "#20463d";
    g.beginPath();
    g.moveTo(12, -38);
    g.quadraticCurveTo(22, -46, 30, -43);
    g.lineTo(30, -32);
    g.quadraticCurveTo(20, -28, 12, -28);
    g.closePath();
    g.fill();
    const hx = 30 + (acting ? 4 : 0), hy = -40;
    g.fillStyle = lin(g, hx - 6, hy - 10, hx + 14, hy + 6, [[0, "#3a6e60"], [0.6, "#20463d"], [1, "#122a25"]]);
    g.beginPath();
    g.moveTo(hx - 8, hy - 6);
    g.quadraticCurveTo(hx + 4, hy - 12, hx + 16, hy - 4);
    g.quadraticCurveTo(hx + 20, hy + 0.6, hx + 15, hy + 4);
    g.quadraticCurveTo(hx + 2, hy + 8, hx - 8, hy + 5);
    g.closePath();
    g.fill();
    g.fillStyle = "#16332e";
    g.beginPath();
    g.moveTo(hx - 5, hy - 7);
    g.lineTo(hx - 12, hy - 19);
    g.lineTo(hx - 0.5, hy - 10);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(hx + 1, hy - 9);
    g.lineTo(hx - 3, hy - 20);
    g.lineTo(hx + 6, hy - 10);
    g.closePath();
    g.fill();
    g.fillStyle = "#0e211e";
    g.beginPath();
    g.moveTo(hx + 2, hy + 5);
    g.lineTo(hx + 16, hy + 4);
    g.lineTo(hx + 11, hy + 8 + (acting ? 3 : 0));
    g.lineTo(hx + 2, hy + 8);
    g.closePath();
    g.fill();
    g.fillStyle = "#f0f4e8";
    g.beginPath();
    g.moveTo(hx + 11, hy + 4.4);
    g.lineTo(hx + 12, hy + 8.4);
    g.lineTo(hx + 14, hy + 4.2);
    g.closePath();
    g.fill();
    g.save();
    g.shadowColor = en ? "#ff7a4a" : "#ffe07a";
    g.shadowBlur = 9;
    g.fillStyle = en ? "#ff9a6a" : "#ffe486";
    g.beginPath();
    g.ellipse(hx + 5, hy - 2.2, 3.1, 1.9, -0.2, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#1a1208";
    g.beginPath();
    g.ellipse(hx + 5.8, hy - 2.2, 0.9, 1.8, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(160,240,210,0.55)";
    g.lineWidth = 1.2;
    for (let k = 0;k < 2; k++) {
      g.beginPath();
      g.moveTo(hx + 6, hy + 7 + k * 2);
      g.quadraticCurveTo(hx + 2, hy + 13 + k * 3 + Math.sin(t * 3 + k) * 2, hx - 4, hy + 15 + k * 3);
      g.stroke();
    }
    g.restore();
  }
  monHound(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 29, 9, 0.44);
    const leap = acting && a === "leap" ? -Math.abs(Math.sin(t * 9)) * 14 : 0;
    const ember = en ? "#ff6a4a" : "#ff9a3d";
    g.save();
    g.translate(0, leap * 0.8);
    const leg = (hx, ph, near) => {
      for (const sd of [-1, 1]) {
        const l = Math.sin(wk * 1.35 + ph + (sd > 0 ? Math.PI : 0));
        const lift = moving || leap ? Math.max(0, l) * 6 : 0;
        const fx = hx + (moving ? Math.cos(wk * 1.35 + ph + (sd > 0 ? Math.PI : 0)) * 6 : 0) + sd * 2;
        g.strokeStyle = near ? "#332a26" : "#1c1715";
        g.lineWidth = near ? 8.5 : 7.5;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.beginPath();
        g.moveTo(hx + sd * 5, -30);
        g.lineTo(hx + sd * 3 - 2, -16 - lift * 0.4);
        g.lineTo(fx, -4 - lift);
        g.stroke();
        g.save();
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = ember;
        g.globalAlpha = 0.45;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(hx + sd * 4, -26);
        g.lineTo(hx + sd * 2.4, -16 - lift * 0.4);
        g.stroke();
        g.restore();
        g.fillStyle = "#151110";
        g.beginPath();
        g.ellipse(fx + 2, -2.4 - lift, 6.4, 3, 0, 0, TAU);
        g.fill();
      }
    };
    leg(-18, 0, false);
    const tw = Math.sin(t * 5 + s.seed) * 5;
    g.strokeStyle = "#3a2a24";
    g.lineWidth = 5.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-24, -34);
    g.quadraticCurveTo(-36, -42, -40, -54 + tw);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let k = 0;k < 4; k++) {
      const ph = (t * 1.6 + k * 0.25 + s.seed * 0.01) % 1;
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillStyle = k % 2 ? ember : "#ffd76a";
      g.beginPath();
      g.arc(-40 - ph * 6, -54 + tw - ph * 16, 3.4 - ph * 2.2, 0, TAU);
      g.fill();
    }
    g.restore();
    g.fillStyle = lin(g, -22, -44, 20, -22, [[0, "#4c3c36"], [0.45, "#302724"], [1, "#181312"]]);
    g.beginPath();
    g.ellipse(-2, -36, 26, 13, -0.06, 0, TAU);
    g.fill();
    g.fillStyle = "#1a1514";
    g.beginPath();
    g.moveTo(-20, -46);
    g.quadraticCurveTo(-4, -54, 16, -46);
    g.quadraticCurveTo(4, -48, -4, -46);
    g.quadraticCurveTo(-12, -48, -20, -46);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = ember;
    g.shadowColor = ember;
    g.shadowBlur = 7;
    g.lineWidth = 2.2;
    g.lineCap = "round";
    g.globalAlpha = 0.65 + 0.35 * Math.sin(t * 3 + s.seed);
    g.beginPath();
    g.moveTo(-12, -42);
    g.quadraticCurveTo(-9, -35, -13, -29);
    g.moveTo(-4, -44);
    g.quadraticCurveTo(-1, -36, -5, -28);
    g.moveTo(5, -43);
    g.quadraticCurveTo(7, -36, 4, -30);
    g.stroke();
    g.beginPath();
    g.moveTo(-15, -37);
    g.lineTo(-1, -36);
    g.lineTo(8, -37);
    g.stroke();
    g.restore();
    leg(14, 0.5, true);
    leg(-16, 3.6, true);
    const nx = 18, ny = -44;
    g.fillStyle = "#6a2a22";
    g.beginPath();
    g.moveTo(nx - 10, ny - 2);
    g.lineTo(nx - 4, ny - 10);
    g.lineTo(nx + 6, ny - 6);
    g.lineTo(nx + 2, ny + 6);
    g.lineTo(nx - 8, ny + 4);
    g.closePath();
    g.fill();
    g.fillStyle = "#c9c2b0";
    for (const [sx, sy] of [[-6, -9], [1, -12], [7, -7], [-9, 1]]) {
      g.beginPath();
      g.moveTo(nx + sx - 2.4, ny + sy);
      g.lineTo(nx + sx, ny + sy - 6);
      g.lineTo(nx + sx + 2.4, ny + sy);
      g.closePath();
      g.fill();
    }
    g.save();
    g.translate(nx + 2, ny - 2);
    g.fillStyle = lin(g, -10, -10, 14, 8, [[0, "#4c3c36"], [0.5, "#2c2320"], [1, "#151110"]]);
    g.beginPath();
    g.moveTo(-9, -6);
    g.quadraticCurveTo(2, -12, 14, -4);
    g.lineTo(20, 3);
    g.quadraticCurveTo(14, 8, 6, 7);
    g.lineTo(-8, 7);
    g.closePath();
    g.fill();
    g.fillStyle = "#231c19";
    g.beginPath();
    g.moveTo(-6, -8);
    g.lineTo(-9, -19);
    g.lineTo(0, -10);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(2, -10);
    g.lineTo(3, -20);
    g.lineTo(9, -9);
    g.closePath();
    g.fill();
    g.fillStyle = "#181312";
    g.beginPath();
    g.ellipse(17, 3, 5, 3.6, 0.2, 0, TAU);
    g.fill();
    g.fillStyle = "#0c0a0a";
    g.beginPath();
    g.arc(20, 2.4, 2, 0, TAU);
    g.fill();
    g.fillStyle = "#0e0c0b";
    g.beginPath();
    g.moveTo(2, 6);
    g.lineTo(17, 5);
    g.lineTo(12, 11 + (acting ? 3 : 0));
    g.lineTo(2, 10);
    g.closePath();
    g.fill();
    g.fillStyle = "#e8e0c8";
    for (let k = 0;k < 4; k++) {
      const tx = 4 + k * 3.4;
      g.beginPath();
      g.moveTo(tx, 6.4);
      g.lineTo(tx + 1.3, 10.4);
      g.lineTo(tx + 2.6, 6.4);
      g.closePath();
      g.fill();
    }
    g.beginPath();
    g.moveTo(8, 5);
    g.lineTo(9.4, 1);
    g.lineTo(10.8, 5);
    g.closePath();
    g.fill();
    g.save();
    g.shadowColor = ember;
    g.shadowBlur = 10;
    g.fillStyle = en ? "#ff5a3a" : "#ffb04d";
    g.beginPath();
    g.ellipse(5, -2.4, 3, 1.9, -0.25, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    for (let k = 0;k < 3; k++) {
      const ph = (t * 0.7 + k * 0.33 + s.seed * 0.013) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - ph) * 0.7;
      g.fillStyle = ember;
      g.beginPath();
      g.arc(-14 + k * 14 + Math.sin(t * 2 + k) * 4, -52 - ph * 26, 1.8, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monRook(g, s) {
    const { t, acting, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 24, 8, 0.3);
    const bob = Math.sin(t * 2.4 + s.seed) * 4;
    const flap = Math.sin(t * 5.6 + s.seed) * 0.5 + (acting ? 0.55 : 0);
    const glowC = en ? "#ff6a4a" : "#b18cff";
    g.save();
    g.translate(0, -66 - bob);
    const wing = (sd, far) => {
      g.save();
      g.translate(sd * 6, -5);
      g.rotate(-flap + 0.12);
      g.scale(sd, 1);
      const len = 62;
      g.beginPath();
      g.moveTo(0, -3);
      g.quadraticCurveTo(len * 0.45, -22, len, -8);
      const tips = [[len * 0.86, 4], [len * 0.78, -2], [len * 0.64, 12], [len * 0.55, 4], [len * 0.4, 17], [len * 0.3, 8], [len * 0.16, 17], [len * 0.06, 8], [0, 6]];
      for (const [px, py] of tips)
        g.lineTo(px, py);
      g.closePath();
      g.fillStyle = far ? "#141118" : lin(g, 0, -14, len, 12, [[0, "#2c2634"], [0.5, "#1c1822"], [1, "#0e0c12"]]);
      g.fill();
      g.strokeStyle = "rgba(130,118,155,0.34)";
      g.lineWidth = 1.2;
      for (let k = 0;k < 4; k++) {
        g.beginPath();
        g.moveTo(8 + k * 4, -2 + k);
        g.lineTo(len * (0.55 + k * 0.1), k * 3);
        g.stroke();
      }
      g.strokeStyle = "rgba(170,160,200,0.38)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -3);
      g.quadraticCurveTo(len * 0.45, -22, len, -8);
      g.stroke();
      g.restore();
    };
    wing(-1, true);
    g.fillStyle = "#141118";
    for (let k = 0;k < 5; k++) {
      const a = 1.1 + k * 0.26;
      g.save();
      g.translate(0, 16);
      g.rotate(a - Math.PI / 2);
      g.beginPath();
      g.moveTo(-4, 0);
      g.lineTo(0, 22 + k % 2 * 5);
      g.lineTo(4, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.fillStyle = lin(g, -14, -12, 14, 24, [[0, "#332c3c"], [0.5, "#1f1a26"], [1, "#100d15"]]);
    g.beginPath();
    g.ellipse(0, 6, 15, 19, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#191520";
    for (let k = 0;k < 4; k++) {
      const bx = -10 + k * 6.6;
      g.beginPath();
      g.moveTo(bx - 3.4, 20);
      g.lineTo(bx + Math.sin(t * 3 + k) * 1.5, 33 + k % 2 * 4);
      g.lineTo(bx + 3.4, 20);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = "#2a2430";
    g.lineWidth = 2.6;
    g.lineCap = "round";
    for (const sd of [-1, 1]) {
      const sw2 = Math.sin(t * 3 + sd) * 2.5;
      g.beginPath();
      g.moveTo(sd * 5, 22);
      g.lineTo(sd * 6 + sw2, 36);
      g.lineTo(sd * 10 + sw2, 39);
      g.stroke();
      g.beginPath();
      g.moveTo(sd * 6 + sw2, 36);
      g.lineTo(sd * 3 + sw2, 40);
      g.stroke();
    }
    g.fillStyle = "#221d2c";
    g.beginPath();
    g.arc(2, -16, 11.5, 0, TAU);
    g.fill();
    g.fillStyle = "#15111c";
    for (let k = 0;k < 4; k++) {
      const a = -1.9 + k * 0.34;
      g.beginPath();
      g.moveTo(2 + Math.cos(a) * 8, -16 + Math.sin(a) * 8);
      g.lineTo(2 + Math.cos(a) * 23, -16 + Math.sin(a) * 23 + Math.sin(t * 4 + k) * 2);
      g.lineTo(2 + Math.cos(a + 0.3) * 9, -16 + Math.sin(a + 0.3) * 9);
      g.closePath();
      g.fill();
    }
    g.fillStyle = lin(g, 8, -22, 34, -8, [[0, "#6a5a70"], [0.5, "#3f3448"], [1, "#1e1826"]]);
    g.beginPath();
    g.moveTo(8, -20);
    g.quadraticCurveTo(22, -20, 32, -11);
    g.quadraticCurveTo(22, -10, 9, -11);
    g.closePath();
    g.fill();
    g.fillStyle = "#2a2232";
    g.beginPath();
    g.moveTo(9, -11);
    g.lineTo(30, -10);
    g.quadraticCurveTo(20, -4, 8, -6);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(200,190,220,0.4)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(10, -19);
    g.quadraticCurveTo(21, -19, 30, -12);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = glowC;
    g.shadowBlur = 10;
    g.fillStyle = en ? "#ffb09a" : "#e0d0ff";
    g.beginPath();
    g.ellipse(6, -18.4, 2.8, 2, -0.15, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#0c0a10";
    g.beginPath();
    g.arc(6.6, -18.4, 0.9, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(140,128,170,0.4)";
    g.lineWidth = 1.6;
    for (let k = 0;k < 3; k++) {
      g.beginPath();
      g.moveTo(-6 + k * 5, -2);
      g.quadraticCurveTo(-4 + k * 5, 6, -6 + k * 5, 12);
      g.stroke();
    }
    wing(1, false);
    if (acting) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 2, -8, 2, 2, -8, 44, [[0, "rgba(200,150,255,0.5)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(2, -8, 44, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monWickerman(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 34, 11, 0.46);
    const charge = acting && a === "charge";
    const sw = moving ? Math.sin(wk * 0.9) : 0;
    const lean = charge ? 0.2 : 0;
    g.save();
    g.rotate(lean);
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, sw * (sd > 0 ? 1 : -1)) * 4;
      g.strokeStyle = "#2a1c12";
      g.lineWidth = 10;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sd * 10, -44);
      g.lineTo(sd * 12, -20 - lift);
      g.lineTo(sd * 11, -4 - lift);
      g.stroke();
      g.strokeStyle = "#6a4a2c";
      g.lineWidth = 6.4;
      g.beginPath();
      g.moveTo(sd * 10, -44);
      g.lineTo(sd * 12, -20 - lift);
      g.lineTo(sd * 11, -4 - lift);
      g.stroke();
      g.fillStyle = "#3a2a1a";
      g.beginPath();
      g.ellipse(sd * 12, -2 - lift, 9, 4.4, 0, 0, TAU);
      g.fill();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = "rgba(255,140,60," + (0.5 + 0.3 * Math.sin(t * 5 + sd)) + ")";
      g.beginPath();
      g.arc(sd * 11, -22 - lift, 3.4, 0, TAU);
      g.fill();
      g.restore();
    }
    g.translate(0, Math.sin(t * 2 + s.seed) * 1.2);
    g.fillStyle = lin(g, -24, -88, 24, -36, [[0, "#a87a44"], [0.4, "#7a5630"], [1, "#3a2716"]]);
    g.beginPath();
    g.moveTo(-22, -86);
    g.quadraticCurveTo(-30, -62, -20, -40);
    g.quadraticCurveTo(0, -32, 20, -40);
    g.quadraticCurveTo(30, -62, 22, -86);
    g.quadraticCurveTo(0, -94, -22, -86);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(40,24,12,0.55)";
    g.lineWidth = 2.2;
    for (let k = 0;k < 5; k++) {
      const yy = -82 + k * 9.4, w = 20 + Math.sin(k / 4 * Math.PI) * 6;
      g.beginPath();
      g.moveTo(-w, yy);
      g.quadraticCurveTo(0, yy + 4.5, w, yy);
      g.stroke();
    }
    g.strokeStyle = "rgba(220,170,110,0.32)";
    g.lineWidth = 1.4;
    for (let k = 0;k < 5; k++) {
      const xx = -18 + k * 9;
      g.beginPath();
      g.moveTo(xx, -86 + Math.abs(k - 2) * 2);
      g.quadraticCurveTo(xx + (k - 2) * 1.4, -62, xx * 0.86, -40);
      g.stroke();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    const pu = 0.7 + 0.3 * Math.sin(t * 6 + s.seed);
    g.fillStyle = rad(g, 0, -62, 1, 0, -62, 26, [[0, `rgba(255,210,120,${0.85 * pu})`], [0.4, `rgba(255,130,50,${0.5 * pu})`], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -62, 26, 0, TAU);
    g.fill();
    g.strokeStyle = `rgba(255,170,80,${0.7 * pu})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, -62, 9, 0, TAU);
    g.stroke();
    g.restore();
    g.strokeStyle = "rgba(255,140,60,0.7)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-14, -76);
    g.lineTo(-8, -66);
    g.lineTo(-13, -56);
    g.moveTo(12, -80);
    g.lineTo(7, -70);
    g.lineTo(12, -58);
    g.stroke();
    const armY = -82;
    const raise = acting ? a === "swipe" || a === "charge" ? 0.9 : 0.3 : 0;
    g.save();
    g.translate(-20, armY + 4);
    g.rotate(-0.35 + sw * 0.08 - raise * 0.5);
    g.strokeStyle = "#5a3d22";
    g.lineWidth = 8;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-26, 12);
    g.stroke();
    g.strokeStyle = "#8a6238";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-6, -1);
    g.lineTo(-24, 6);
    g.moveTo(-8, 3);
    g.lineTo(-22, 11);
    g.stroke();
    g.strokeStyle = "#d8b25a";
    g.lineWidth = 1.8;
    for (let k = 0;k < 4; k++) {
      g.beginPath();
      g.moveTo(-26, 12);
      g.lineTo(-32 - k, 22 + k * 2 + Math.sin(t * 4 + k) * 1.6);
      g.stroke();
    }
    g.restore();
    g.save();
    g.translate(20, armY + 4);
    g.rotate(0.3 + sw * 0.08 + raise * 0.7);
    g.strokeStyle = "#5a3d22";
    g.lineWidth = 8.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(26, -8);
    g.lineTo(34, -24);
    g.stroke();
    g.strokeStyle = "#8a6238";
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(6, -2);
    g.lineTo(26, -8);
    g.stroke();
    const fx = 34, fy = -32;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, fx, fy, 1, fx, fy, 36, [[0, "rgba(255,220,140,0.75)"], [0.4, "rgba(255,140,60,0.35)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(fx, fy, 36, 0, TAU);
    g.fill();
    g.fillStyle = "#ff9a3d";
    g.beginPath();
    g.moveTo(fx - 8, fy + 8);
    g.quadraticCurveTo(fx - 10 + Math.sin(t * 12) * 3, fy - 8, fx + Math.sin(t * 9) * 4, fy - 22 - Math.sin(t * 14) * 3);
    g.quadraticCurveTo(fx + 10 + Math.sin(t * 11) * 3, fy - 6, fx + 8, fy + 8);
    g.closePath();
    g.fill();
    g.fillStyle = "#ffe08a";
    g.beginPath();
    g.moveTo(fx - 4, fy + 7);
    g.quadraticCurveTo(fx - 3 + Math.sin(t * 15) * 2, fy - 4, fx + Math.sin(t * 13) * 2, fy - 11);
    g.quadraticCurveTo(fx + 5, fy - 2, fx + 4, fy + 7);
    g.closePath();
    g.fill();
    g.restore();
    g.restore();
    g.fillStyle = "#3a2716";
    g.beginPath();
    g.ellipse(0, -90, 13, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = lin(g, -16, -122, 16, -94, [[0, "#d8b070"], [0.5, "#a37a44"], [1, "#5c3f22"]]);
    g.beginPath();
    g.moveTo(-17, -106);
    g.quadraticCurveTo(-19, -126, -4, -128);
    g.quadraticCurveTo(10, -128, 16, -114);
    g.quadraticCurveTo(20, -102, 14, -96);
    g.quadraticCurveTo(0, -90, -12, -96);
    g.closePath();
    g.fill();
    g.strokeStyle = "#2a1a0e";
    g.lineWidth = 2;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-11, -102);
    g.lineTo(-4, -100);
    g.moveTo(-2, -102);
    g.lineTo(5, -100);
    g.moveTo(7, -102);
    g.lineTo(13, -100.5);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = "#ff9a3d";
    g.shadowBlur = 12;
    g.fillStyle = en ? "#ff6a4a" : "#ffb85c";
    g.beginPath();
    g.ellipse(-6, -112, 4, 2.8, 0.2, 0, TAU);
    g.ellipse(6.4, -112, 4, 2.8, -0.2, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let k = 0;k < 5; k++) {
      const bx = -12 + k * 6, h = 10 + Math.sin(t * 10 + k * 1.7 + s.seed) * 4 + (k === 2 ? 6 : 0);
      g.fillStyle = k % 2 ? "#ff8a3d" : "#ffc060";
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(bx - 5, -124);
      g.quadraticCurveTo(bx - 5 + Math.sin(t * 12 + k) * 4, -124 - h * 0.6, bx + Math.sin(t * 9 + k * 2) * 5, -124 - h);
      g.quadraticCurveTo(bx + 6 + Math.sin(t * 11 + k) * 3, -124 - h * 0.5, bx + 5, -124);
      g.closePath();
      g.fill();
    }
    g.restore();
    for (let k = 0;k < 4; k++) {
      const ph = (t * 1.1 + k * 0.25 + s.seed * 0.01) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillStyle = k % 2 ? "#ffb060" : "#ffe08a";
      g.beginPath();
      g.arc(Math.sin(t * 2 + k * 2.4) * 20 + (k - 1.5) * 6, -70 - ph * 70, 2.2 - ph, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
    g.restore();
  }
  monReaver(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 31, 10, 0.46);
    const sw = moving ? Math.sin(wk * 0.85) : 0;
    const wind = acting && (a === "cleave" || a === "swipe");
    const glow = en ? "#ff7a5a" : "#b98cff";
    g.save();
    g.translate(0, Math.sin(t * 1.6 + s.seed) * 1.1);
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, sw * (sd > 0 ? 1 : -1)) * 4;
      g.strokeStyle = "#1a1c24";
      g.lineWidth = 12.5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sd * 9, -42);
      g.lineTo(sd * 11, -22 - lift);
      g.lineTo(sd * 10, -5 - lift);
      g.stroke();
      g.strokeStyle = lin(g, sd * 9 - 6, 0, sd * 9 + 6, 0, [[0, "#5c6478"], [0.5, "#343a48"], [1, "#1a1e28"]]);
      g.lineWidth = 9.4;
      g.beginPath();
      g.moveTo(sd * 9, -42);
      g.lineTo(sd * 11, -22 - lift);
      g.lineTo(sd * 10, -5 - lift);
      g.stroke();
      g.fillStyle = "#22262f";
      g.beginPath();
      g.ellipse(sd * 11, -3 - lift, 9.4, 4.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#4a5162";
      g.beginPath();
      g.ellipse(sd * 11, -42, 7.4, 6, 0, 0, TAU);
      g.fill();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = glow;
      g.globalAlpha = 0.7;
      g.beginPath();
      g.arc(sd * 11, -24 - lift, 1.8, 0, TAU);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#4a1f28";
    g.beginPath();
    g.moveTo(-11, -46);
    g.lineTo(11, -46);
    g.lineTo(12, -16);
    g.lineTo(6, -22);
    g.lineTo(2, -12);
    g.lineTo(-3, -21);
    g.lineTo(-9, -14);
    g.closePath();
    g.fill();
    const armA = wind ? -1.75 + Math.sin(t * 10) * 0.06 : -0.25 + Math.sin(t * 1.7) * 0.06;
    g.save();
    g.translate(-16, -78);
    g.rotate(armA * 0.6);
    g.strokeStyle = "#2a2f3b";
    g.lineWidth = 10;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-16, 20);
    g.stroke();
    g.save();
    g.translate(-16, 20);
    g.rotate(0.55);
    g.fillStyle = "#3a3020";
    g.beginPath();
    g.moveTo(-3, 8);
    g.lineTo(3, 8);
    g.lineTo(3, -12);
    g.lineTo(-3, -12);
    g.closePath();
    g.fill();
    g.fillStyle = lin(g, -10, -56, 16, -12, [[0, "#aeb6c6"], [0.45, "#6e7688"], [1, "#353b4a"]]);
    g.beginPath();
    g.moveTo(-6, -12);
    g.lineTo(-11, -46);
    g.quadraticCurveTo(2, -60, 18, -46);
    g.lineTo(14, -14);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(220,225,240,0.6)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-8, -44);
    g.quadraticCurveTo(2, -56, 16, -46);
    g.stroke();
    g.save();
    g.strokeStyle = glow;
    g.shadowColor = glow;
    g.shadowBlur = 7;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-2, -20);
    g.lineTo(2, -36);
    g.lineTo(8, -30);
    g.stroke();
    g.restore();
    g.restore();
    g.restore();
    g.fillStyle = lin(g, -22, -88, 22, -44, [[0, "#6a7288"], [0.45, "#3c4354"], [1, "#1c2029"]]);
    g.beginPath();
    g.moveTo(-20, -84);
    g.quadraticCurveTo(-24, -66, -14, -48);
    g.lineTo(14, -48);
    g.quadraticCurveTo(24, -66, 20, -84);
    g.quadraticCurveTo(0, -92, -20, -84);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(15,18,24,0.6)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -84);
    g.lineTo(0, -48);
    g.moveTo(-16, -68);
    g.quadraticCurveTo(0, -62, 16, -68);
    g.stroke();
    g.save();
    g.shadowColor = glow;
    g.shadowBlur = 8;
    g.strokeStyle = glow;
    g.lineWidth = 2;
    g.globalAlpha = 0.8 + 0.2 * Math.sin(t * 3 + s.seed);
    g.beginPath();
    g.moveTo(-6, -72);
    g.lineTo(0, -64);
    g.lineTo(6, -72);
    g.moveTo(0, -64);
    g.lineTo(0, -54);
    g.stroke();
    g.restore();
    for (const sd of [-1, 1]) {
      g.fillStyle = lin(g, sd * 12, -92, sd * 28, -72, [[0, "#7a8298"], [0.5, "#434a5e"], [1, "#1e222c"]]);
      g.beginPath();
      g.moveTo(sd * 10, -84);
      g.quadraticCurveTo(sd * 26, -94, sd * 30, -74);
      g.quadraticCurveTo(sd * 22, -66, sd * 12, -70);
      g.closePath();
      g.fill();
      g.fillStyle = "#8a92a8";
      g.beginPath();
      g.moveTo(sd * 20, -86);
      g.lineTo(sd * 26, -100);
      g.lineTo(sd * 27, -82);
      g.closePath();
      g.fill();
    }
    g.save();
    g.translate(-2, -62 + Math.sin(t * 1.7) * 0.8);
    g.rotate(-0.06 + sw * 0.03);
    g.fillStyle = "#2a2f3c";
    g.beginPath();
    g.moveTo(-20, -30);
    g.lineTo(18, -30);
    g.quadraticCurveTo(23, 0, 20, 26);
    g.quadraticCurveTo(0, 36, -22, 26);
    g.quadraticCurveTo(-25, 0, -20, -30);
    g.closePath();
    g.fill();
    g.strokeStyle = "#8a92a8";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(-17, -27);
    g.lineTo(15, -27);
    g.quadraticCurveTo(19.4, 0, 16.6, 23);
    g.quadraticCurveTo(0, 31.6, -18.6, 23);
    g.quadraticCurveTo(-21.4, 0, -17, -27);
    g.stroke();
    g.fillStyle = "#333a4a";
    g.beginPath();
    g.moveTo(-13, -23);
    g.lineTo(11, -23);
    g.quadraticCurveTo(15, 0, 12.4, 19);
    g.quadraticCurveTo(0, 26, -14.4, 19);
    g.quadraticCurveTo(-17, 0, -13, -23);
    g.closePath();
    g.fill();
    g.save();
    g.shadowColor = glow;
    g.shadowBlur = 8;
    g.strokeStyle = glow;
    g.lineWidth = 2.2;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(0, -2, 7.4, 0, TAU);
    g.stroke();
    g.fillStyle = glow;
    g.beginPath();
    g.arc(-2.8, -3, 1.8, 0, TAU);
    g.arc(2.8, -3, 1.8, 0, TAU);
    g.fill();
    g.fillRect(-1.2, 4, 2.4, 5);
    g.restore();
    g.fillStyle = "#9aa2b8";
    for (const [rx2, ry2] of [[-14, -22], [12, -22], [-16, 16], [14, 16], [0, 24]]) {
      g.beginPath();
      g.arc(rx2, ry2, 1.5, 0, TAU);
      g.fill();
    }
    g.restore();
    g.save();
    g.translate(4, -96);
    g.fillStyle = lin(g, -12, -16, 12, 14, [[0, "#7a8298"], [0.5, "#3e4557"], [1, "#1b1f29"]]);
    g.beginPath();
    g.moveTo(-11, 10);
    g.lineTo(-12, -6);
    g.quadraticCurveTo(-8, -18, 2, -19);
    g.quadraticCurveTo(12, -17, 13, -5);
    g.lineTo(11, 10);
    g.quadraticCurveTo(0, 15, -11, 10);
    g.closePath();
    g.fill();
    g.fillStyle = "#5a5162";
    g.beginPath();
    g.moveTo(-9, -14);
    g.quadraticCurveTo(-22, -20, -24, -34);
    g.quadraticCurveTo(-14, -24, -4, -17);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(8, -15);
    g.quadraticCurveTo(18, -22, 20, -34);
    g.quadraticCurveTo(12, -24, 4, -17);
    g.closePath();
    g.fill();
    g.fillStyle = "#0c0d12";
    rr(g, -9, -6, 19, 8.4, 3.4);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = glow;
    g.shadowBlur = 10;
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(-3.4, -1.8, 2.4, 1.5, 0.1, 0, TAU);
    g.ellipse(4.4, -1.8, 2.4, 1.5, -0.1, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#3a4152";
    g.fillRect(-1.4, 2, 2.8, 8);
    g.restore();
    g.restore();
  }
  monWraith(g, s) {
    const { t, acting, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 20, 7, 0.32);
    const bob = Math.sin(t * 2.2 + s.seed) * 4;
    const glow = en ? "#ff7a5a" : "#ff9a4a";
    const cast = acting;
    const wav = (k) => Math.sin(t * 3.2 + k * 1.3 + s.seed) * 5;
    g.save();
    g.translate(0, -12 - bob);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -42, 2, 0, -42, 50, [[0, "rgba(255,120,70,0.34)"], [0.5, "rgba(190,60,80,0.16)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -42, 50, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#2a1220";
    g.beginPath();
    g.moveTo(-16, -26);
    g.quadraticCurveTo(-22 + wav(0), -8, -14 + wav(1), 4);
    g.quadraticCurveTo(-8 + wav(2), -4, -4 + wav(3), 6);
    g.quadraticCurveTo(2 + wav(4), -6, 6 + wav(5), 5);
    g.quadraticCurveTo(12 + wav(6), -4, 18 + wav(7), 2);
    g.quadraticCurveTo(22 + wav(8), -10, 16, -26);
    g.closePath();
    g.fill();
    g.fillStyle = lin(g, -20, -78, 20, -8, [[0, "#7a2c3e"], [0.4, "#4a1a2c"], [0.8, "#260e1a"], [1, "#140812"]]);
    g.beginPath();
    g.moveTo(-15, -70);
    g.quadraticCurveTo(-24, -44, -19, -20);
    g.quadraticCurveTo(-14, -12, -10 + wav(1) * 0.5, -4);
    g.quadraticCurveTo(-2, 2, 4 + wav(4) * 0.5, -5);
    g.quadraticCurveTo(10, 2, 16 + wav(7) * 0.5, -6);
    g.quadraticCurveTo(22, -18, 19, -42);
    g.quadraticCurveTo(18, -62, 14, -72);
    g.quadraticCurveTo(0, -80, -15, -70);
    g.closePath();
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = glow;
    g.shadowColor = glow;
    g.shadowBlur = 7;
    g.lineWidth = 1.8;
    g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3 + s.seed);
    g.beginPath();
    g.moveTo(-6, -58);
    g.lineTo(-2, -46);
    g.lineTo(-8, -34);
    g.lineTo(-3, -22);
    g.moveTo(8, -52);
    g.lineTo(5, -40);
    g.lineTo(10, -30);
    g.stroke();
    g.restore();
    for (const sd of [-1, 1]) {
      const hx = sd * (26 + (cast ? 6 : 0)), hy = -48 + (cast ? -24 : 8) + Math.sin(t * 2.4 + sd) * 2;
      g.strokeStyle = "#3a1426";
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sd * 14, -62);
      g.quadraticCurveTo(sd * 25, -58 + (cast ? -8 : 2), hx, hy);
      g.stroke();
      g.strokeStyle = "#d8b0a0";
      g.lineWidth = 2;
      for (let k = 0;k < 3; k++) {
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(hx + sd * (5 - k * 2), hy + (cast ? -9 : 7) + k * 2);
        g.stroke();
      }
      if (cast) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const pu = 0.7 + 0.3 * Math.sin(t * 6 + sd * 2 + s.seed);
        g.fillStyle = rad(g, hx, hy - 8, 0.5, hx, hy - 8, 28, [[0, `rgba(255,220,160,${0.9 * pu})`], [0.35, `rgba(255,120,70,${0.6 * pu})`], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(hx, hy - 8, 28, 0, TAU);
        g.fill();
        g.fillStyle = "#ffe0a8";
        g.beginPath();
        g.arc(hx, hy - 8, 5, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    g.fillStyle = "#2a1020";
    g.beginPath();
    g.moveTo(-18, -66);
    g.lineTo(-22, -80);
    g.lineTo(-12, -72);
    g.lineTo(-8, -88);
    g.lineTo(-1, -74);
    g.lineTo(6, -90);
    g.lineTo(11, -74);
    g.lineTo(20, -82);
    g.lineTo(18, -66);
    g.quadraticCurveTo(0, -58, -18, -66);
    g.closePath();
    g.fill();
    g.fillStyle = lin(g, -14, -100, 12, -64, [[0, "#6a2436"], [0.5, "#3e1526"], [1, "#1c0a14"]]);
    g.beginPath();
    g.moveTo(-14, -66);
    g.quadraticCurveTo(-19, -86, -5, -98);
    g.quadraticCurveTo(4, -104, 12, -92);
    g.quadraticCurveTo(16, -80, 13, -66);
    g.quadraticCurveTo(0, -58, -14, -66);
    g.closePath();
    g.fill();
    g.fillStyle = "#0e0710";
    g.beginPath();
    g.ellipse(1.4, -79, 8.4, 10.4, 0.06, 0, TAU);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = glow;
    g.shadowBlur = 10;
    g.fillStyle = en ? "#ffb09a" : "#ffb47a";
    g.beginPath();
    g.ellipse(-1.6, -80.6, 2.8, 1.9, 0.2, 0, TAU);
    g.ellipse(4.6, -80.6, 2.8, 1.9, -0.2, 0, TAU);
    g.fill();
    g.restore();
    for (let k = 0;k < 3; k++) {
      const ph = (t * 0.7 + k * 0.33 + s.seed * 0.01) % 1, a = t * 1.5 + k * 2.1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - ph) * 0.85;
      g.fillStyle = k === 1 ? "#ffe08a" : glow;
      g.shadowColor = glow;
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(Math.cos(a) * (10 + k * 4), -104 - ph * 14, 2.6 - ph, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monAcolyte(g, s) {
    const { t, wk, moving, acting, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 25, 8, 0.44);
    const sw = moving ? Math.sin(wk * 0.95) : 0;
    const bob = Math.sin(t * 2 + s.seed) * 1.4;
    const cast = acting;
    const glow = en ? "#ff5a3a" : "#ffb04d";
    g.save();
    g.translate(0, -bob);
    if (cast) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = rad(g, 0, -20, 2, 0, -20, 56, [[0, "rgba(255,140,70,0.32)"], [1, "rgba(0,0,0,0)"]]);
      g.beginPath();
      g.arc(0, -20, 56, 0, TAU);
      g.fill();
      g.restore();
    }
    g.fillStyle = lin(g, -24, -40, 24, 0, [[0, "#7a2620"], [0.45, "#b8432e"], [0.8, "#5a1c18"], [1, "#2c0e0c"]]);
    g.beginPath();
    g.moveTo(-12, -42);
    g.quadraticCurveTo(-22, -22, -24 + sw * 3, -2);
    g.quadraticCurveTo(-12, 3, -2 + sw * 2, -3);
    g.quadraticCurveTo(10, 3, 23 + sw * 3, -2);
    g.quadraticCurveTo(22, -22, 12, -42);
    g.closePath();
    g.fill();
    g.strokeStyle = "#e2b45c";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-23 + sw * 3, -4);
    g.quadraticCurveTo(-12, 1, -2 + sw * 2, -5);
    g.quadraticCurveTo(10, 1, 22 + sw * 3, -4);
    g.stroke();
    g.strokeStyle = "rgba(255,150,70,0.5)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-6, -36);
    g.lineTo(-10, -10);
    g.moveTo(4, -36);
    g.lineTo(8, -12);
    g.stroke();
    g.fillStyle = lin(g, -14, -68, 14, -40, [[0, "#d85a3a"], [0.5, "#a2382a"], [1, "#5a1c18"]]);
    g.beginPath();
    g.moveTo(-12, -66);
    g.lineTo(12, -66);
    g.quadraticCurveTo(15, -52, 12, -40);
    g.lineTo(-12, -40);
    g.quadraticCurveTo(-15, -52, -12, -66);
    g.closePath();
    g.fill();
    g.fillStyle = "#e2b45c";
    g.beginPath();
    g.moveTo(-13, -48);
    g.lineTo(13, -44);
    g.lineTo(13, -38);
    g.lineTo(-13, -42);
    g.closePath();
    g.fill();
    g.save();
    g.shadowColor = glow;
    g.shadowBlur = 7;
    g.fillStyle = "#ffe08a";
    g.beginPath();
    g.moveTo(0, -63);
    g.quadraticCurveTo(5, -56, 0, -51);
    g.quadraticCurveTo(-5, -56, 0, -63);
    g.fill();
    g.restore();
    g.fillStyle = "#3a1414";
    g.beginPath();
    g.moveTo(-14, -68);
    g.lineTo(-24, -56);
    g.lineTo(-12, -58);
    g.lineTo(0, -52);
    g.lineTo(12, -58);
    g.lineTo(24, -56);
    g.lineTo(14, -68);
    g.quadraticCurveTo(0, -72, -14, -68);
    g.closePath();
    g.fill();
    g.strokeStyle = "#e2b45c";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-23, -57);
    g.lineTo(-12, -59);
    g.lineTo(0, -53);
    g.lineTo(12, -59);
    g.lineTo(23, -57);
    g.stroke();
    const lx = -20, ly = -48 + (cast ? -10 : 0);
    g.strokeStyle = "#8a2c22";
    g.lineWidth = 7.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-11, -62);
    g.quadraticCurveTo(-20, -58, lx, ly);
    g.stroke();
    g.fillStyle = "#e6bb92";
    g.beginPath();
    g.arc(lx, ly, 3.6, 0, TAU);
    g.fill();
    const fls = cast ? 1.7 : 1;
    g.save();
    g.globalCompositeOperation = "lighter";
    const fpu = 0.75 + 0.25 * Math.sin(t * 9 + s.seed);
    g.fillStyle = rad(g, lx, ly - 10 * fls, 1, lx, ly - 10 * fls, 26 * fls, [[0, `rgba(255,220,150,${0.85 * fpu})`], [0.4, "rgba(255,130,60,0.4)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(lx, ly - 10 * fls, 26 * fls, 0, TAU);
    g.fill();
    g.fillStyle = "#ffb04d";
    g.beginPath();
    g.moveTo(lx - 4.6 * fls, ly - 2);
    g.quadraticCurveTo(lx - 6 * fls + Math.sin(t * 12) * 2, ly - 8 * fls, lx + Math.sin(t * 10 + 1) * 2.4, ly - 15 * fls);
    g.quadraticCurveTo(lx + 6 * fls + Math.sin(t * 11) * 2, ly - 7 * fls, lx + 4.6 * fls, ly - 2);
    g.closePath();
    g.fill();
    g.restore();
    g.fillStyle = lin(g, -14, -96, 12, -64, [[0, "#c84c32"], [0.5, "#8a2c22"], [1, "#4a1614"]]);
    g.beginPath();
    g.moveTo(-13, -64);
    g.quadraticCurveTo(-19, -86, -5, -96);
    g.quadraticCurveTo(6, -102, 12, -90);
    g.quadraticCurveTo(16, -80, 14, -66);
    g.quadraticCurveTo(0, -58, -13, -64);
    g.closePath();
    g.fill();
    g.fillStyle = "#170a0a";
    g.beginPath();
    g.ellipse(1.6, -78, 8.2, 10.4, 0.08, 0, TAU);
    g.fill();
    g.save();
    g.shadowColor = glow;
    g.shadowBlur = 9;
    g.fillStyle = en ? "#ff6a4a" : "#ffbe6a";
    g.beginPath();
    g.ellipse(-0.8, -79.4, 2.2, 1.5, 0.16, 0, TAU);
    g.ellipse(4.8, -79.4, 2.2, 1.5, -0.16, 0, TAU);
    g.fill();
    g.restore();
    g.strokeStyle = "#e2b45c";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-11, -86);
    g.quadraticCurveTo(1, -92, 11, -86);
    g.stroke();
    g.strokeStyle = "#8a2c22";
    g.lineWidth = 7.2;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(11, -62);
    g.quadraticCurveTo(20, -62, 21, -54);
    g.stroke();
    g.fillStyle = "#e6bb92";
    g.beginPath();
    g.arc(21, -53, 3.6, 0, TAU);
    g.fill();
    g.save();
    g.translate(21, -53);
    g.rotate(cast ? -0.12 : 0.06);
    g.strokeStyle = "#3a2618";
    g.lineWidth = 3.6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 2);
    g.lineTo(0, -50);
    g.stroke();
    g.strokeStyle = "#e2b45c";
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-5, -12);
    g.lineTo(5, -12);
    g.moveTo(-3, -22);
    g.lineTo(3, -22);
    g.stroke();
    g.fillStyle = "#6a4a2a";
    g.beginPath();
    g.moveTo(-10, -58);
    g.quadraticCurveTo(-8, -46, 0, -45);
    g.quadraticCurveTo(8, -46, 10, -58);
    g.closePath();
    g.fill();
    g.fillStyle = "#c9a15c";
    g.beginPath();
    g.ellipse(0, -58, 11, 3.4, 0, 0, TAU);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    const bfp = 0.8 + 0.2 * Math.sin(t * 11 + s.seed);
    g.fillStyle = rad(g, 0, -72, 2, 0, -72, 40, [[0, `rgba(255,215,140,${0.8 * bfp})`], [0.4, "rgba(255,130,60,0.35)"], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -72, 40, 0, TAU);
    g.fill();
    const fh = (cast ? 30 : 20) + Math.sin(t * 10 + s.seed) * 3;
    g.fillStyle = "#ff9a3d";
    g.beginPath();
    g.moveTo(-8, -58);
    g.quadraticCurveTo(-12 + Math.sin(t * 13) * 3, -68 - fh * 0.4, Math.sin(t * 10) * 4, -58 - fh);
    g.quadraticCurveTo(11 + Math.sin(t * 12) * 3, -68 - fh * 0.4, 8, -58);
    g.closePath();
    g.fill();
    g.fillStyle = "#ffe08a";
    g.beginPath();
    g.moveTo(-4, -58);
    g.quadraticCurveTo(-4 + Math.sin(t * 15) * 2, -64 - fh * 0.25, Math.sin(t * 12) * 2, -58 - fh * 0.62);
    g.quadraticCurveTo(5, -64 - fh * 0.2, 4, -58);
    g.closePath();
    g.fill();
    g.restore();
    g.restore();
    g.restore();
  }
  monSentinel(g, s) {
    const { t, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 32, 10, 0.48);
    const hover = Math.sin(t * 1.8 + s.seed) * 3;
    const glow = en ? "#ff8a4a" : "#b98cff";
    const beam = acting && a === "beam";
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.6 + s.seed);
    g.save();
    g.translate(0, -hover - 4);
    g.fillStyle = "#1b1826";
    poly(g, [[-16, 12], [-8, -4], [4, 2], [0, 14]]);
    g.fill();
    poly(g, [[6, 6], [16, -6], [20, 8], [10, 14]]);
    g.fill();
    g.fillStyle = "rgba(185,140,255,0.28)";
    poly(g, [[-12, 8], [-8, 0], [-2, 3]]);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -6, 2, 0, -6, 36, [[0, `rgba(185,140,255,${0.28 * pulse})`], [1, "rgba(0,0,0,0)"]]);
    g.save();
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(0, 4, 36, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    g.fillStyle = lin(g, -18, -70, 18, -8, [[0, "#4a4166"], [0.4, "#221d33"], [1, "#0d0b16"]]);
    g.beginPath();
    g.moveTo(-17, -64);
    g.lineTo(17, -64);
    g.lineTo(10, -4);
    g.lineTo(2, 4);
    g.lineTo(-6, -4);
    g.lineTo(-11, -24);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(140,120,200,0.3)";
    poly(g, [[-15, -62], [-4, -64], [-8, -20], [-11, -26]]);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.35)";
    poly(g, [[8, -62], [16, -62], [9, -14], [3, -8]]);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = glow;
    g.lineWidth = 2;
    g.shadowColor = glow;
    g.shadowBlur = 8;
    g.globalAlpha = pulse;
    g.beginPath();
    g.moveTo(0, -58);
    g.lineTo(0, -18);
    for (let k = 0;k < 3; k++) {
      const yy = -50 + k * 12;
      g.moveTo(-5, yy);
      g.lineTo(0, yy + 4);
      g.lineTo(5, yy);
      g.moveTo(0, yy + 4);
      g.lineTo(0, yy + 9);
    }
    g.stroke();
    g.restore();
    g.fillStyle = lin(g, -26, -108, 26, -62, [[0, "#5a5078"], [0.35, "#2c2542"], [0.75, "#181428"], [1, "#0c0a14"]]);
    poly(g, [[-25, -100], [-8, -110], [10, -110], [26, -98], [22, -70], [10, -61], [-10, -61], [-22, -72]]);
    g.fill();
    g.fillStyle = "rgba(150,130,215,0.25)";
    poly(g, [[-23, -98], [-8, -108], [-4, -88], [-16, -76]]);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.3)";
    poly(g, [[10, -108], [24, -97], [20, -72], [9, -63], [3, -84]]);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = glow;
    g.shadowColor = glow;
    g.shadowBlur = 9;
    g.lineWidth = 2.2;
    g.globalAlpha = pulse;
    g.beginPath();
    g.moveTo(-6, -98);
    g.lineTo(6, -98);
    g.lineTo(0, -86);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(0, -86);
    g.lineTo(0, -68);
    g.moveTo(-7, -74);
    g.lineTo(7, -74);
    g.stroke();
    g.restore();
    for (const sd of [-1, 1]) {
      g.fillStyle = lin(g, sd * 16, -116, sd * 40, -86, [[0, "#6a5f8f"], [0.45, "#2f2848"], [1, "#0f0c1a"]]);
      poly(g, [[sd * 16, -108], [sd * 34, -114], [sd * 42, -98], [sd * 34, -82], [sd * 18, -88]]);
      g.fill();
      g.fillStyle = "rgba(160,140,230,0.3)";
      poly(g, [[sd * 18, -107], [sd * 33, -112], [sd * 36, -102], [sd * 22, -96]]);
      g.fill();
      g.fillStyle = "#38305a";
      poly(g, [[sd * 28, -112], [sd * 34, -128], [sd * 37, -108]]);
      g.fill();
      g.fillStyle = "#241e3c";
      poly(g, [[sd * 20, -108], [sd * 20, -122], [sd * 28, -111]]);
      g.fill();
    }
    g.save();
    g.translate(0, -124 + Math.sin(t * 2.2 + s.seed) * 1.2);
    g.fillStyle = lin(g, -11, -16, 11, 12, [[0, "#6a5f8f"], [0.45, "#2c2542"], [1, "#100d1c"]]);
    poly(g, [[-9, 8], [-12, -6], [-6, -16], [2, -20], [10, -12], [11, 2], [4, 10]]);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.4)";
    poly(g, [[2, -19], [10, -12], [10, 2], [3, 8], [0, -6]]);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = glow;
    g.shadowBlur = 12;
    g.fillStyle = en ? "#ffb08a" : "#d9c4ff";
    g.beginPath();
    g.moveTo(-5.5, -3);
    g.lineTo(4.5, -5);
    g.lineTo(6, -1.4);
    g.lineTo(-4.6, 0.8);
    g.closePath();
    g.fill();
    g.restore();
    g.fillStyle = "#3a3260";
    poly(g, [[-3, -20], [2, -30], [7, -19]]);
    g.fill();
    g.restore();
    const armSwing = acting && a === "chop" ? 1.2 : 0;
    g.save();
    g.translate(26, -92);
    g.rotate(-armSwing);
    g.fillStyle = lin(g, -6, 0, 10, 40, [[0, "#4a4166"], [1, "#14111f"]]);
    poly(g, [[-7, -2], [8, -4], [11, 16], [4, 30], [-4, 26], [-8, 10]]);
    g.fill();
    g.fillStyle = "rgba(160,140,230,0.25)";
    poly(g, [[-5, 0], [2, -2], [1, 22], [-4, 20]]);
    g.fill();
    if (beam) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.translate(2, 26);
      const lg = lin(g, -96, 0, 48, 0, [[0, "rgba(185,140,255,0)"], [0.5, "rgba(200,160,255,0.85)"], [1, "rgba(255,255,255,1)"]]);
      g.fillStyle = lg;
      g.shadowColor = "#b98cff";
      g.shadowBlur = 14;
      g.beginPath();
      g.moveTo(-100, -2.4);
      g.lineTo(34, -4.8);
      g.lineTo(48, 0);
      g.lineTo(34, 4.8);
      g.lineTo(-100, 2.4);
      g.closePath();
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(-60, -1);
      g.lineTo(34, -2);
      g.lineTo(44, 0);
      g.lineTo(34, 2);
      g.lineTo(-60, 1);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.restore();
    for (let k = 0;k < 4; k++) {
      const ph = (t * 0.45 + k * 0.25 + s.seed * 0.01) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.fillStyle = glow;
      g.shadowColor = glow;
      g.shadowBlur = 6;
      g.beginPath();
      g.arc(-24 + k * 16 + Math.sin(t * 1.6 + k * 2) * 5, -30 - ph * 46, 2.2, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monGolem(g, s) {
    const { t, wk, moving, acting, a, en } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 40, 13, 0.5);
    const sw = moving ? Math.sin(wk * 0.7) : 0;
    const slam = acting && (a === "golemSlam" || a === "strike");
    const pulse = 0.65 + 0.35 * Math.sin(t * 3.2 + s.seed);
    const hot = en ? "#ff5a2a" : "#ff8a3a";
    g.save();
    g.translate(0, Math.sin(t * 1.4 + s.seed) * 1.4);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -4, 4, 0, -4, 58, [[0, `rgba(255,120,50,${0.3 * pulse})`], [1, "rgba(0,0,0,0)"]]);
    g.save();
    g.scale(1, 0.45);
    g.beginPath();
    g.arc(0, -8, 58, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, sw * (sd > 0 ? 1 : -1)) * 5;
      g.fillStyle = lin(g, sd * 14 - 12, -46, sd * 14 + 12, -4, [[0, "#5a4a48"], [0.45, "#332a2c"], [1, "#161214"]]);
      g.beginPath();
      g.moveTo(sd * 9, -48);
      g.lineTo(sd * 27, -46);
      g.lineTo(sd * 26, -18 - lift);
      g.lineTo(sd * 30, -6 - lift);
      g.lineTo(sd * 10, -4 - lift);
      g.lineTo(sd * 6, -20 - lift);
      g.closePath();
      g.fill();
      g.fillStyle = "#1c1719";
      g.beginPath();
      g.ellipse(sd * 19, -4 - lift, 14, 6, 0, 0, TAU);
      g.fill();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = hot;
      g.lineWidth = 2;
      g.shadowColor = hot;
      g.shadowBlur = 8;
      g.globalAlpha = pulse;
      g.beginPath();
      g.moveTo(sd * 12, -36);
      g.lineTo(sd * 18, -28 - lift * 0.5);
      g.lineTo(sd * 15, -18 - lift);
      g.stroke();
      g.restore();
    }
    g.fillStyle = lin(g, -34, -126, 34, -44, [[0, "#6a5652"], [0.35, "#3c3032"], [0.75, "#221b1e"], [1, "#120e10"]]);
    g.beginPath();
    g.moveTo(-30, -112);
    g.quadraticCurveTo(-40, -86, -32, -54);
    g.quadraticCurveTo(-18, -38, 4, -40);
    g.quadraticCurveTo(26, -38, 34, -56);
    g.quadraticCurveTo(42, -88, 28, -114);
    g.quadraticCurveTo(10, -128, -12, -122);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(170,140,130,0.16)";
    poly(g, [[-26, -110], [-4, -122], [-10, -92], [-30, -80]]);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.28)";
    poly(g, [[12, -120], [26, -110], [30, -80], [12, -70], [6, -96]]);
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = hot;
    g.shadowColor = hot;
    g.shadowBlur = 14;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 3.4;
    g.globalAlpha = pulse;
    g.beginPath();
    g.moveTo(-14, -110);
    g.lineTo(-4, -92);
    g.lineTo(-12, -76);
    g.lineTo(2, -60);
    g.lineTo(10, -44);
    g.stroke();
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-4, -92);
    g.lineTo(14, -88);
    g.lineTo(22, -72);
    g.moveTo(-12, -76);
    g.lineTo(-26, -68);
    g.moveTo(2, -60);
    g.lineTo(20, -54);
    g.stroke();
    g.fillStyle = rad(g, 0, -82, 2, 0, -82, 34, [[0, `rgba(255,210,130,${0.75 * pulse})`], [0.4, `rgba(255,110,40,${0.5 * pulse})`], [1, "rgba(0,0,0,0)"]]);
    g.beginPath();
    g.arc(0, -82, 34, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = lin(g, -14, -122, 16, -96, [[0, "#7a6460"], [0.5, "#3c3032"], [1, "#1a1416"]]);
    g.beginPath();
    g.moveTo(-12, -116);
    g.quadraticCurveTo(-2, -128, 12, -120);
    g.quadraticCurveTo(20, -112, 16, -100);
    g.lineTo(8, -96);
    g.lineTo(2, -102);
    g.lineTo(-4, -96);
    g.lineTo(-10, -104);
    g.closePath();
    g.fill();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = hot;
    g.shadowBlur = 10;
    g.fillStyle = "#ffd27a";
    g.globalAlpha = pulse;
    g.beginPath();
    g.ellipse(-1, -110, 3, 2.2, 0.2, 0, TAU);
    g.ellipse(8, -110, 3, 2.2, -0.2, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "rgba(255,120,50,0.8)";
    g.beginPath();
    g.moveTo(0, -101);
    g.lineTo(10, -101);
    g.lineTo(6, -97);
    g.closePath();
    g.fill();
    const armRot = slam ? -2.45 : -0.16 + sw * 0.06;
    const arm = (sd, rot, near) => {
      g.save();
      g.translate(sd * 30, -100);
      g.rotate(sd * rot);
      g.fillStyle = lin(g, -10, 0, 14, 56, [[0, near ? "#6a5652" : "#4a3c3c"], [0.5, "#332a2c"], [1, "#181315"]]);
      g.beginPath();
      g.moveTo(-12, -6);
      g.quadraticCurveTo(8, -12, 16, 2);
      g.lineTo(18, 30);
      g.lineTo(26, 50);
      g.lineTo(16, 64);
      g.lineTo(-2, 62);
      g.lineTo(-12, 40);
      g.lineTo(-14, 14);
      g.closePath();
      g.fill();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = hot;
      g.lineWidth = 2.4;
      g.shadowColor = hot;
      g.shadowBlur = 10;
      g.globalAlpha = pulse;
      g.beginPath();
      g.moveTo(0, 10);
      g.lineTo(8, 20);
      g.lineTo(2, 32);
      g.moveTo(8, 20);
      g.lineTo(16, 28);
      g.stroke();
      g.restore();
      g.fillStyle = "rgba(170,140,130,0.16)";
      poly(g, [[-10, 2], [2, -2], [4, 26], [-8, 30]]);
      g.fill();
      g.restore();
    };
    arm(-1, slam ? 2.35 : -0.2 - sw * 0.06, false);
    arm(1, armRot, true);
    for (let k = 0;k < 5; k++) {
      const ph = (t * 0.9 + k * 0.21 + s.seed * 0.01) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillStyle = k % 2 ? hot : "#ffd27a";
      g.beginPath();
      g.arc(-26 + k * 13 + Math.sin(t * 2 + k * 2.1) * 7, -100 - ph * 46, 2.4 - ph, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  monGloamroot(g, s) {
    const { t, ph, seed } = s;
    const pc = ph === 3 ? "#ff8a3a" : ph === 2 ? "#6ff0e0" : "#b9f26a";
    const pc2 = ph === 3 ? "#ffe08a" : ph === 2 ? "#d6fffa" : "#f0ffcf";
    const pulse = 0.72 + 0.28 * Math.sin(t * (ph === 3 ? 4.2 : 2.2) + seed);
    g.save();
    shadow(g, 98, 31, 0.5);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, 0, 10, 0, 0, 156, [[0, ph === 3 ? "rgba(255,120,50,0.34)" : "rgba(150,232,110,0.28)"], [0.55, "rgba(80,140,90,0.1)"], [1, "rgba(0,0,0,0)"]]);
    g.save();
    g.scale(1, 0.46);
    g.beginPath();
    g.arc(0, 0, 156, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    const root = (x0, y0, cx, cy, x1, y1, w) => {
      g.lineCap = "round";
      g.strokeStyle = "#1a130e";
      g.lineWidth = w + 3;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx, cy, x1, y1);
      g.stroke();
      g.strokeStyle = "#46341f";
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx, cy, x1, y1);
      g.stroke();
      g.strokeStyle = "rgba(190,150,90,0.22)";
      g.lineWidth = Math.max(1.4, w * 0.18);
      g.beginPath();
      g.moveTo(x0, y0 - w * 0.24);
      g.quadraticCurveTo(cx, cy - w * 0.24, x1, y1 - 1);
      g.stroke();
    };
    root(-34, -18, -72, -6, -122, 8, 16);
    root(-24, -8, -52, 14, -88, 22, 12);
    root(36, -18, 76, -8, 130, 6, 17);
    root(26, -8, 60, 15, 94, 24, 12);
    root(-6, -6, -12, 16, -36, 28, 13);
    root(8, -6, 22, 19, 50, 30, 12);
    root(0, 10, 4, 21, -2, 32, 9);
    const raise = s.acting ? 1.9 + Math.sin(t * 10) * 0.06 : 0;
    const arm = (sd) => {
      g.save();
      g.translate(sd * 52, -180);
      g.rotate(sd * (0.1 - raise));
      g.lineCap = "round";
      g.strokeStyle = "#1c150f";
      g.lineWidth = 30;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(sd * 36, 6, sd * 46, 44);
      g.stroke();
      g.strokeStyle = lin(g, 0, -8, sd * 46, 48, [[0, "#6a5034"], [0.5, "#3f2f1e"], [1, "#221810"]]);
      g.lineWidth = 25;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(sd * 36, 6, sd * 46, 44);
      g.stroke();
      g.strokeStyle = "#1c150f";
      g.lineWidth = 24;
      g.beginPath();
      g.moveTo(sd * 46, 44);
      g.quadraticCurveTo(sd * 52, 66, sd * 44, 92);
      g.stroke();
      g.strokeStyle = "#4a3622";
      g.lineWidth = 19;
      g.beginPath();
      g.moveTo(sd * 46, 44);
      g.quadraticCurveTo(sd * 52, 66, sd * 44, 92);
      g.stroke();
      g.strokeStyle = "rgba(200,160,100,0.25)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(sd * 4, -3);
      g.quadraticCurveTo(sd * 36, 1, sd * 44, 36);
      g.stroke();
      const hx = sd * 44, hy = 92;
      for (let k = 0;k < 4; k++) {
        const a = (k - 1.5) * 0.34 + Math.sin(t * 2 + k + sd) * 0.05;
        const mx = hx + sd * 8 + Math.sin(a) * 8, my = hy + 14;
        const ex = hx + sd * 12 + Math.sin(a) * 24, ey = hy + 28;
        g.strokeStyle = "#2f2216";
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(hx, hy);
        g.quadraticCurveTo(mx, my, ex, ey);
        g.stroke();
        g.strokeStyle = "#5a4128";
        g.lineWidth = 4.2;
        g.beginPath();
        g.moveTo(hx, hy);
        g.quadraticCurveTo(mx, my, ex, ey);
        g.stroke();
      }
      g.fillStyle = "rgba(90,130,70,0.65)";
      g.beginPath();
      g.ellipse(sd * 50, 54, 12, 6, 0.3 * sd, 0, TAU);
      g.fill();
      g.restore();
    };
    arm(-1);
    arm(1);
    const trunk = () => {
      g.beginPath();
      g.moveTo(-66, 0);
      g.quadraticCurveTo(-76, -34, -62, -74);
      g.quadraticCurveTo(-54, -104, -70, -138);
      g.quadraticCurveTo(-90, -172, -66, -202);
      g.quadraticCurveTo(-48, -222, -16, -232);
      g.quadraticCurveTo(8, -244, 34, -232);
      g.quadraticCurveTo(62, -220, 72, -188);
      g.quadraticCurveTo(86, -152, 66, -118);
      g.quadraticCurveTo(58, -86, 72, -52);
      g.quadraticCurveTo(80, -22, 62, 0);
      g.quadraticCurveTo(30, 10, 0, 6);
      g.quadraticCurveTo(-34, 12, -66, 0);
      g.closePath();
    };
    trunk();
    g.fillStyle = lin(g, -70, -230, 76, 10, [[0, "#6e5536"], [0.3, "#4a3824"], [0.65, "#32251a"], [1, "#18110c"]]);
    g.fill();
    g.save();
    trunk();
    g.clip();
    g.fillStyle = rad(g, -40, -190, 10, -40, -190, 150, [[0, "rgba(255,225,170,0.22)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(-140, -260, 280, 280);
    g.fillStyle = lin(g, 10, 0, 90, 0, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.42)"]]);
    g.fillRect(-90, -260, 200, 280);
    for (let k = 0;k < 9; k++) {
      const bx = -58 + k * 15, off = k - 4;
      g.strokeStyle = "rgba(18,12,8,0.5)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(bx, -8);
      g.bezierCurveTo(bx + off * 3, -70, bx - off * 4, -150, bx * 0.5 + off * 5, -228 + Math.abs(off) * 9);
      g.stroke();
      g.strokeStyle = "rgba(200,160,100,0.16)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(bx + 3, -12);
      g.bezierCurveTo(bx + 3 + off * 3, -70, bx + 3 - off * 4, -150, bx * 0.5 + 3 + off * 5, -224 + Math.abs(off) * 9);
      g.stroke();
    }
    g.fillStyle = "rgba(70,105,55,0.6)";
    for (const [mx, my, mr] of [[-50, -178, 16], [-58, -146, 12], [-28, -222, 13], [48, -200, 11], [-44, -90, 12], [52, -70, 10]]) {
      g.beginPath();
      g.ellipse(mx, my, mr, mr * 0.55, 0.3, 0, TAU);
      g.fill();
    }
    if (ph === 3) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "#ff9a4d";
      g.shadowColor = "#ff7a2a";
      g.shadowBlur = 12;
      g.lineWidth = 2.6;
      g.globalAlpha = pulse;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-44, -206);
      g.lineTo(-28, -178);
      g.lineTo(-38, -150);
      g.lineTo(-18, -128);
      g.moveTo(-28, -178);
      g.lineTo(-6, -170);
      g.moveTo(52, -190);
      g.lineTo(38, -162);
      g.lineTo(50, -136);
      g.lineTo(34, -96);
      g.moveTo(38, -162);
      g.lineTo(18, -150);
      g.moveTo(-52, -110);
      g.lineTo(-36, -86);
      g.lineTo(-44, -56);
      g.stroke();
      g.restore();
    }
    g.restore();
    const eye = (ex, ey, rot, sd) => {
      g.fillStyle = "#080605";
      g.beginPath();
      g.ellipse(ex, ey, 16, 12, rot, 0, TAU);
      g.fill();
      g.save();
      g.globalCompositeOperation = "lighter";
      g.shadowColor = pc;
      g.shadowBlur = 18;
      g.fillStyle = pc2;
      g.globalAlpha = 0.72 + 0.28 * pulse;
      g.beginPath();
      g.ellipse(ex + sd * 1.5, ey + 1, 8.4, 5.6, rot, 0, TAU);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.ellipse(ex + sd * 2, ey + 1, 3.4, 2.4, rot, 0, TAU);
      g.fill();
      g.restore();
      g.fillStyle = "#241a12";
      g.save();
      g.translate(ex, ey);
      g.rotate(rot);
      g.beginPath();
      g.moveTo(-19, -14);
      g.lineTo(19, -9);
      g.lineTo(19, -3);
      g.lineTo(-19, -8);
      g.closePath();
      g.fill();
      g.restore();
    };
    eye(-18, -197, 0.22, 1);
    eye(22, -199, -0.22, -1);
    g.strokeStyle = "#241a12";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(4, -196);
    g.quadraticCurveTo(8, -184, 3, -172);
    g.stroke();
    g.strokeStyle = "rgba(200,160,100,0.25)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(6, -194);
    g.quadraticCurveTo(10, -184, 5, -174);
    g.stroke();
    const mouth = () => {
      g.beginPath();
      g.moveTo(-32, -172);
      g.quadraticCurveTo(-12, -180, 6, -176);
      g.quadraticCurveTo(26, -180, 42, -170);
      g.quadraticCurveTo(34, -152, 18, -148);
      g.quadraticCurveTo(2, -142, -14, -148);
      g.quadraticCurveTo(-28, -152, -32, -172);
      g.closePath();
    };
    mouth();
    g.fillStyle = "#0a0605";
    g.fill();
    g.save();
    mouth();
    g.clip();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 6, -148, 2, 6, -160, 44, [[0, ph === 3 ? `rgba(255,150,60,${0.7 * pulse})` : `rgba(170,240,120,${0.6 * pulse})`], [0.5, "rgba(90,140,70,0.25)"], [1, "rgba(0,0,0,0)"]]);
    g.fillRect(-40, -186, 90, 50);
    g.restore();
    g.fillStyle = "#d8c89c";
    for (const [tx, tw2, th] of [[-22, 8, 13], [-9, 9, 16], [6, 8, 12], [20, 9, 15], [31, 7, 10]]) {
      g.beginPath();
      g.moveTo(tx - tw2 / 2, -178);
      g.lineTo(tx, -178 + th);
      g.lineTo(tx + tw2 / 2, -178);
      g.closePath();
      g.fill();
    }
    for (const [tx, tw2, th] of [[-16, 8, 12], [-2, 9, 15], [13, 8, 11], [26, 8, 12]]) {
      g.beginPath();
      g.moveTo(tx - tw2 / 2, -146);
      g.lineTo(tx, -146 - th);
      g.lineTo(tx + tw2 / 2, -146);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.strokeStyle = "rgba(96,140,72,0.85)";
    g.lineWidth = 3;
    g.lineCap = "round";
    for (const [bx, len, phs] of [[-28, 22, 0.2], [-14, 30, 1.3], [2, 26, 2.4], [18, 32, 3.6], [32, 22, 4.8]]) {
      const sw2 = Math.sin(t * 1.6 + phs + seed) * 4;
      g.beginPath();
      g.moveTo(bx, -148 + Math.abs(bx - 2) * 0.3);
      g.quadraticCurveTo(bx + sw2 * 0.4, -140 + len * 0.5, bx + sw2, -140 + len);
      g.stroke();
    }
    const cx = 4, cy = -108;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, cx, cy, 2, cx, cy, 60, [[0, pc2], [0.25, pc], [0.6, ph === 3 ? "rgba(255,120,50,0.3)" : "rgba(130,220,110,0.28)"], [1, "rgba(0,0,0,0)"]]);
    g.globalAlpha = 0.5 * pulse;
    g.beginPath();
    g.arc(cx, cy, 60, 0, TAU);
    g.fill();
    g.restore();
    g.strokeStyle = "#2a1e14";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(cx - 6, cy - 38);
    g.quadraticCurveTo(cx - 34, cy - 14, cx - 24, cy + 20);
    g.quadraticCurveTo(cx - 14, cy + 38, cx, cy + 34);
    g.stroke();
    g.beginPath();
    g.moveTo(cx + 6, cy - 38);
    g.quadraticCurveTo(cx + 34, cy - 14, cx + 24, cy + 20);
    g.quadraticCurveTo(cx + 14, cy + 38, cx, cy + 34);
    g.stroke();
    g.strokeStyle = "#6a5034";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(cx - 5, cy - 38);
    g.quadraticCurveTo(cx - 30, cy - 14, cx - 21, cy + 18);
    g.stroke();
    g.beginPath();
    g.moveTo(cx + 5, cy - 38);
    g.quadraticCurveTo(cx + 30, cy - 14, cx + 21, cy + 18);
    g.stroke();
    g.save();
    g.shadowColor = pc;
    g.shadowBlur = 18;
    g.fillStyle = rad(g, cx - 5, cy - 6, 1, cx, cy, 19, [[0, "#ffffff"], [0.35, pc2], [0.8, pc], [1, ph === 3 ? "#b84a1c" : "#3a6a2c"]]);
    g.beginPath();
    g.arc(cx, cy, 18, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = pc;
    g.shadowColor = pc;
    g.shadowBlur = 8;
    g.lineWidth = 2;
    g.globalAlpha = 0.75;
    for (let k = 0;k < 6; k++) {
      const a = t * 0.5 + k * Math.PI / 3, rx = cx + Math.cos(a) * 32, ry = cy + Math.sin(a) * 32 * 0.94;
      g.save();
      g.translate(rx, ry);
      g.rotate(a);
      g.beginPath();
      g.moveTo(-3.4, -3.4);
      g.lineTo(3.4, 0);
      g.lineTo(-3.4, 3.4);
      g.stroke();
      g.restore();
    }
    g.restore();
    const branch = (pts, w) => {
      const draw = (col, lw, ox = 0, oy = 0) => {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.beginPath();
        g.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let i = 1;i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2 + ox, my = (pts[i][1] + pts[i + 1][1]) / 2 + oy;
          g.quadraticCurveTo(pts[i][0] + ox, pts[i][1] + oy, mx, my);
        }
        const l = pts[pts.length - 1];
        g.lineTo(l[0] + ox, l[1] + oy);
        g.stroke();
      };
      draw("#150f0a", w + 3);
      draw("#4a3622", w);
      draw("rgba(210,170,110,0.32)", Math.max(1.4, w * 0.24), -1.4, -1.8);
    };
    branch([[-12, -230], [-28, -254], [-50, -268], [-78, -284], [-104, -298]], 11);
    branch([[-28, -254], [-38, -284], [-56, -304], [-72, -324]], 8);
    branch([[-38, -284], [-48, -304], [-52, -318]], 5.4);
    branch([[-78, -284], [-86, -302], [-90, -318]], 6);
    branch([[30, -230], [44, -254], [68, -264], [94, -282], [112, -300]], 11);
    branch([[44, -254], [52, -284], [66, -306], [76, -326]], 8);
    branch([[52, -284], [44, -302], [40, -314]], 5.4);
    branch([[68, -264], [86, -276], [100, -290]], 6);
    const lantern = (ax, ay, i, len) => {
      const ang = Math.sin(t * 1.25 + i * 1.7 + seed) * 0.16 + (ph === 3 ? Math.sin(t * 2.6 + i) * 0.05 : 0);
      const lx = ax + Math.sin(ang) * len, ly = ay + Math.cos(ang) * len;
      g.strokeStyle = "#1c140e";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(lx, ly);
      g.stroke();
      g.strokeStyle = "rgba(200,170,110,0.35)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ax - 0.7, ay);
      g.lineTo(lx - 0.7, ly);
      g.stroke();
      const lc = ph === 3 ? "#ff9a4d" : ph === 2 ? "#8ff2e6" : "#ffd98a";
      g.save();
      g.globalCompositeOperation = "lighter";
      const pu = 0.75 + 0.25 * Math.sin(t * 3.1 + i * 1.3 + seed);
      g.fillStyle = rad(g, lx, ly, 1, lx, ly, 42, [[0, lc + "cc"], [0.35, lc + "55"], [1, "rgba(0,0,0,0)"]]);
      g.globalAlpha = pu;
      g.beginPath();
      g.arc(lx, ly, 42, 0, TAU);
      g.fill();
      g.restore();
      g.save();
      g.translate(lx, ly);
      g.rotate(-ang * 0.7);
      g.fillStyle = "#241a12";
      rr(g, -6.4, -9, 12.8, 18, 4);
      g.fill();
      g.save();
      g.shadowColor = lc;
      g.shadowBlur = 10;
      g.fillStyle = lc;
      rr(g, -4, -6.6, 8, 13.2, 3);
      g.fill();
      g.restore();
      g.strokeStyle = "#3a2a1a";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-6.4, -3);
      g.lineTo(6.4, -3);
      g.moveTo(-6.4, 3);
      g.lineTo(6.4, 3);
      g.moveTo(0, -9);
      g.lineTo(0, 9);
      g.stroke();
      g.fillStyle = "#2a1e14";
      rr(g, -7.4, -11.4, 14.8, 4, 1.6);
      g.fill();
      g.restore();
    };
    lantern(-58, -302, 0, 30);
    lantern(-90, -293, 1, 36);
    lantern(-106, -300, 2, 26);
    lantern(64, -298, 3, 32);
    lantern(92, -284, 4, 38);
    lantern(112, -302, 5, 28);
    lantern(4, -250, 6, 0);
    if (ph === 2) {
      const bloom = (bx, by, sc2) => {
        g.save();
        g.translate(bx, by);
        g.scale(sc2, sc2);
        g.save();
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, 26, [[0, "rgba(111,240,224,0.6)"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, 26, 0, TAU);
        g.fill();
        g.restore();
        for (let k = 0;k < 5; k++) {
          const a = k * TAU / 5 + t * 0.2;
          g.fillStyle = k % 2 ? "#8ff2e6" : "#d6fffa";
          g.beginPath();
          g.ellipse(Math.cos(a) * 7, Math.sin(a) * 5, 7, 3.6, a, 0, TAU);
          g.fill();
        }
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(0, 0, 3.6, 0, TAU);
        g.fill();
        g.restore();
      };
      bloom(-50, -204, 1.1);
      bloom(-28, -224, 0.9);
      bloom(50, -202, 1.1);
      bloom(40, -222, 0.85);
      bloom(70, -150, 0.8);
    }
    g.strokeStyle = "rgba(70,100,55,0.9)";
    g.lineWidth = 3;
    g.lineCap = "round";
    for (const [vx, vy, vl, phs] of [[-64, -198, 52, 0.3], [-56, -150, 44, 1.4], [62, -190, 50, 2.2], [70, -140, 38, 3.1], [-70, -112, 30, 4.1], [74, -86, 26, 5.2]]) {
      const sw2 = Math.sin(t * 1.4 + phs + seed) * 5;
      g.beginPath();
      g.moveTo(vx, vy);
      g.quadraticCurveTo(vx + sw2 * 0.4 + 5, vy + vl * 0.5, vx + sw2, vy + vl);
      g.stroke();
      g.fillStyle = "rgba(110,160,80,0.85)";
      for (let k = 1;k <= 3; k++) {
        const tt = k / 3.4;
        g.beginPath();
        g.ellipse(vx + sw2 * tt * tt + (k % 2 ? 4 : -4), vy + vl * tt, 5, 2.4, k % 2 ? 0.6 : -0.6, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  }
  monBloom(g, s) {
    const { t, seed } = s;
    g.scale(s.flip * s.sc, s.sc);
    shadow(g, 32, 10, 0.42);
    const pulse = 0.72 + 0.28 * Math.sin(t * 4.4 + seed);
    const open = 0.75 + 0.25 * Math.sin(t * 1.6 + seed);
    for (let k = 0;k < 7; k++) {
      const a = -Math.PI * 0.9 + k / 6 * Math.PI * 1.8 + Math.sin(t * 1.4 + k) * 0.05;
      const len = 34 + k % 2 * 9;
      const tx = Math.cos(a) * len, ty = Math.sin(a) * len * 0.42;
      g.fillStyle = lin(g, 0, 0, tx, ty, [[0, "#1c3324"], [0.6, "#2f5a38"], [1, "#1a2c1c"]]);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(tx * 0.5, ty * 0.5 - 12, tx, ty);
      g.quadraticCurveTo(tx * 0.5, ty * 0.5 + 7, 0, 0);
      g.fill();
      g.strokeStyle = "rgba(140,210,130,0.35)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(tx * 0.5, ty * 0.5 - 8, tx, ty);
      g.stroke();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = rad(g, 0, -20, 2, 0, -20, 62, [[0, `rgba(155,232,106,${0.3 * pulse})`], [1, "rgba(0,0,0,0)"]]);
    g.save();
    g.scale(1, 0.6);
    g.beginPath();
    g.arc(0, -34, 62, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    g.strokeStyle = lin(g, 0, -80, 0, 0, [[0, "#4a7a3c"], [1, "#1f3a24"]]);
    g.lineWidth = 10;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -2);
    g.quadraticCurveTo(Math.sin(t * 1.3 + seed) * 5, -30, 0, -52);
    g.stroke();
    const by = -56 - Math.sin(t * 2 + seed) * 2;
    for (const sd of [-1, 1]) {
      g.save();
      g.translate(0, by);
      g.rotate(sd * (0.55 + 0.25 * open));
      g.fillStyle = lin(g, 0, 0, sd * 40, -18, [[0, "#2a4a2c"], [0.5, "#4a8a44"], [1, "#8fdc6a"]]);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(sd * 24, -26, sd * 46, -22);
      g.quadraticCurveTo(sd * 30, 2, 0, 8);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(210,255,170,0.45)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(4, 0);
      g.quadraticCurveTo(sd * 24, -14, sd * 42, -20);
      g.stroke();
      g.restore();
    }
    g.fillStyle = rad(g, -10, by - 12, 2, 0, by, 36, [[0, "#d8ffb0"], [0.35, "#8be36a"], [0.72, "#3f7a38"], [1, "#1c3a20"]]);
    g.beginPath();
    g.moveTo(0, by - 34);
    g.quadraticCurveTo(28, by - 28, 26, by + 2);
    g.quadraticCurveTo(20, by + 24, 0, by + 30);
    g.quadraticCurveTo(-20, by + 24, -26, by + 2);
    g.quadraticCurveTo(-28, by - 28, 0, by - 34);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(230,255,180,0.65)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-8, by + 18);
    g.quadraticCurveTo(-12, by, -2, by - 12);
    g.moveTo(4, by + 20);
    g.quadraticCurveTo(12, by + 2, 6, by - 14);
    g.moveTo(-18, by + 2);
    g.quadraticCurveTo(0, by + 8, 18, by);
    g.stroke();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.shadowColor = "#b6ff8a";
    g.shadowBlur = 14;
    g.fillStyle = `rgba(240,255,200,${0.55 + 0.4 * pulse})`;
    g.beginPath();
    g.arc(0, by + 2, 7 + 2 * pulse, 0, TAU);
    g.fill();
    g.restore();
    for (let k = 0;k < 3; k++) {
      const a = -Math.PI / 2 + (k - 1) * 0.8;
      const px = Math.cos(a) * 22, py = by - 30 + Math.sin(a) * 14;
      g.fillStyle = k === 1 ? "#b6ff8a" : "#6fc95a";
      g.beginPath();
      g.ellipse(px * 0.8, py, 8, 12, a + Math.PI / 2, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(30,70,30,0.5)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(px * 0.3, by - 26);
      g.lineTo(px * 1.1, py - 8);
      g.stroke();
    }
    for (let k = 0;k < 6; k++) {
      const ph = (t * 0.55 + k * 0.18 + seed * 0.01) % 1;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
      g.fillStyle = k % 2 ? "#d8ffb0" : "#8be36a";
      g.shadowColor = "#9be86a";
      g.shadowBlur = 6;
      g.beginPath();
      g.arc(Math.sin(k * 2.2 + t * 1.2) * (16 + k * 3), by - 20 - ph * 56, 1.8 + k % 3 * 0.7, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  drawBarsAndNames(g, view) {
    if (view.title)
      return;
    const zoom = this.cam.zoom;
    const hover = view.hover || null;
    const party = view.party || [];
    const inParty = (id) => party.some((x) => (x && typeof x === "object" ? x.cid || x.id : x) === id);
    const ents = view.ents || [];
    for (const e of ents) {
      if (e.k !== "m" || e.ty === "gloamroot")
        continue;
      const wx = e.rx ?? e.x, wy = e.ry ?? e.y;
      if (wx === undefined)
        continue;
      const [sx, sy] = this.wp(wx, wy);
      if (!this.onScreen(sx, sy, 140))
        continue;
      const sc = (e.sc || 1) * (e.el ? 1.16 : 1);
      const top = sy - (this.monTop(e.ty) * sc + 10) * zoom;
      const elite = !!e.el;
      const hov = hover && hover.kind === "m" && hover.id === e.id;
      const hpPct = clamp((e.hp ?? 0) / Math.max(1, e.mhp || 1), 0, 1);
      const w = (elite ? 72 : e.ty === "mine_thrall" ? 54 : 46) * clamp(zoom, 0.82, 1.22);
      const h = elite ? 7 : 5;
      const bx = sx - w / 2;
      g.save();
      g.fillStyle = "rgba(6,8,12,0.78)";
      rr(g, bx - 1.5, top - 1.5, w + 3, h + 3, 3);
      g.fill();
      g.strokeStyle = elite ? "rgba(255,214,130,0.8)" : "rgba(255,255,255,0.16)";
      g.lineWidth = 1;
      rr(g, bx - 1.5, top - 1.5, w + 3, h + 3, 3);
      g.stroke();
      const barCol = elite ? "#f0b44c" : e.ty === "blight_bloom" ? "#8be36a" : e.en ? "#ff7a4a" : "#e0574c";
      if (hpPct > 0) {
        g.fillStyle = barCol;
        rr(g, bx, top, Math.max(2, w * hpPct), h, 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.25)";
        rr(g, bx, top, Math.max(2, w * hpPct), h * 0.42, 1.5);
        g.fill();
      }
      if (elite) {
        g.fillStyle = "#ffe08a";
        g.shadowColor = "#ffcf7a";
        g.shadowBlur = 6;
        starPath(g, bx - 10, top + h / 2 + 0.5, 5.4, 5, 0.45);
        g.fill();
        g.shadowBlur = 0;
      }
      if (e.en) {
        g.fillStyle = "#ff8a5a";
        g.font = '800 9px "URW Gothic", "Nimbus Sans", sans-serif';
        g.textAlign = "right";
        g.textBaseline = "middle";
        g.fillText("ENRAGED", bx + w, top + h + 8);
      }
      const showName = elite || hov || e.ty === "blight_bloom";
      if (showName) {
        const label = e.n || "";
        g.font = `${elite ? "800 13px" : "600 12px"} "URW Gothic", "Nimbus Sans", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.lineJoin = "round";
        g.lineWidth = 3;
        g.strokeStyle = "rgba(6,8,12,0.88)";
        g.strokeText(label, sx, top - 7);
        g.fillStyle = elite ? "#ffd98a" : hov ? "#fff1d6" : "#d8e6c8";
        g.fillText(label, sx, top - 7);
        if (elite || hov) {
          const lv = `Lv ${e.lv}${elite ? " · Elite" : ""}`;
          g.font = '600 10.5px "URW Gothic", "Nimbus Sans", sans-serif';
          g.strokeText(lv, sx, top - 21);
          g.fillStyle = elite ? "#ffe9b8" : "#c8c2b2";
          g.fillText(lv, sx, top - 21);
        }
      }
      g.restore();
    }
    for (const e of ents) {
      if (e.k !== "p" || e.isSelf)
        continue;
      const wx = e.rx ?? e.x, wy = e.ry ?? e.y;
      if (wx === undefined)
        continue;
      const [sx, sy] = this.wp(wx, wy);
      if (!this.onScreen(sx, sy, 120))
        continue;
      const topY = sy - 94 * zoom;
      const isParty = inParty(e.id);
      const nameCol = e.film ? "#ffd98a" : isParty ? "#a6f0b0" : "#efe8d8";
      const w = 58, h = 6, bx = sx - w / 2;
      const pct = clamp((e.hp ?? 0) / Math.max(1, e.mhp || 1), 0, 1);
      g.save();
      if (isParty || e.film || hover && hover.kind === "p" && hover.id === e.id) {
        g.fillStyle = "rgba(8,10,16,0.62)";
        rr(g, bx - 1.5, topY - 1.5, w + 3, h + 3, 3.5);
        g.fill();
        if (pct > 0) {
          g.fillStyle = isParty ? "#59c96e" : e.film ? "#e8b95c" : "#c9564e";
          rr(g, bx, topY, Math.max(2, w * pct), h, 2.5);
          g.fill();
          g.fillStyle = "rgba(255,255,255,0.24)";
          rr(g, bx, topY, Math.max(2, w * pct), h * 0.45, 2);
          g.fill();
        }
      }
      g.font = '700 12.5px "URW Gothic", "Nimbus Sans", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.lineJoin = "round";
      g.lineWidth = 3;
      g.strokeStyle = "rgba(6,8,12,0.88)";
      const nm = e.n || "Wanderer";
      g.strokeText(nm, sx, topY - 6);
      g.fillStyle = nameCol;
      g.fillText(nm, sx, topY - 6);
      if (isParty) {
        g.font = '700 9.5px "URW Gothic", "Nimbus Sans", sans-serif';
        g.strokeText(`Lv ${e.lv}`, sx, topY - 19);
        g.fillStyle = "#bfe8c6";
        g.fillText(`Lv ${e.lv}`, sx, topY - 19);
      }
      g.restore();
    }
    for (const e of ents) {
      if (e.k !== "npc")
        continue;
      const wx = e.rx ?? e.x, wy = e.ry ?? e.y;
      const [sx, sy] = this.wp(wx, wy);
      if (!this.onScreen(sx, sy, 160))
        continue;
      const info = { vendor: ["Brann", "Quartermaster"], healer: ["Sister Elowen", "Healer"], lore: ["Keeper Mira", "Lorekeeper"] }[e.role] || ["", ""];
      const nm = e.n || info[0], sub = info[1];
      const topY = sy - 104 * zoom;
      const hov = hover && hover.kind === "npc" && hover.id === e.id;
      g.save();
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.lineJoin = "round";
      g.font = '700 15px "P052", "Palatino Linotype", serif';
      const tw = Math.max(g.measureText(nm).width, 72) + 26;
      g.fillStyle = hov ? "rgba(24,18,10,0.78)" : "rgba(8,10,16,0.5)";
      rr(g, sx - tw / 2, topY - 18, tw, 39, 9);
      g.fill();
      g.strokeStyle = hov ? "rgba(255,210,130,0.6)" : "rgba(255,210,130,0.2)";
      g.lineWidth = 1;
      rr(g, sx - tw / 2, topY - 18, tw, 39, 9);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(6,8,12,0.85)";
      g.strokeText(nm, sx, topY);
      g.fillStyle = "#ffe2a0";
      g.fillText(nm, sx, topY);
      g.font = '600 10.5px "URW Gothic", "Nimbus Sans", sans-serif';
      g.strokeText(sub, sx, topY + 14.5);
      g.fillStyle = "#d8cdb4";
      g.fillText(sub, sx, topY + 14.5);
      g.restore();
    }
  }
  drawFloatingTexts(g) {
    const zoom = clamp(this.cam.zoom, 0.85, 1.35);
    for (const t of this.texts) {
      if (t.age < (t.delay || 0))
        continue;
      const age = t.age - (t.delay || 0);
      const k = clamp(age / t.dur, 0, 1);
      const [sx, sy0] = this.wp(t.x, t.y);
      const sy = sy0 - 12 * zoom;
      if (!this.onScreen(sx, sy, 90))
        continue;
      const alpha = k < 0.68 ? 1 : clamp(1 - (k - 0.68) / 0.32, 0, 1);
      const pop = t.crit ? 1 + 0.45 * Math.max(0, 1 - age * 7) : 1 + 0.2 * Math.max(0, 1 - age * 9);
      const size = Math.round(t.size * zoom * pop * (t.big ? 1.08 : 1));
      g.save();
      g.globalAlpha = alpha;
      g.translate(sx, sy);
      g.scale(t.crit ? 1 + 0.06 * Math.sin(age * 22) : 1, 1);
      g.font = `italic 800 ${size}px "URW Bookman", "C059", Georgia, serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      if (t.crit) {
        g.shadowColor = t.col;
        g.shadowBlur = 12;
      }
      if (t.shadow) {
        g.lineWidth = Math.max(3, size * 0.2);
        g.strokeStyle = "rgba(8,7,10,0.9)";
        g.strokeText(t.text, 0, 0);
      }
      g.fillStyle = t.col;
      g.fillText(t.text, 0, 0);
      if (t.crit) {
        g.shadowBlur = 0;
        g.globalAlpha = alpha * 0.4;
        g.fillStyle = "#ffffff";
        g.fillText(t.text, -0.8, -0.8);
      }
      g.restore();
    }
  }
  drawFxLayer(g, view) {
    const zoom = this.cam.zoom, time = this.time;
    const P2 = (dx, dy) => [(dx - dy) * AX, (dx + dy) * AY];
    const wt = (hex, a) => {
      if (typeof hex !== "string")
        return `rgba(255,207,122,${a})`;
      if (hex[0] !== "#")
        return hex;
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
    };
    for (const f of this.fx) {
      const e = f.e, ty = e.ty, k = clamp(f.age / f.dur, 0, 1), inv = 1 - k, seed = f.seed;
      const col = e.col || "#ffcf7a";
      const x = e.x ?? e.x0 ?? 0, y = e.y ?? e.y0 ?? 0;
      const [sx, sy] = this.wp(x, y);
      if (!this.onScreen(sx, sy, 560 * zoom))
        continue;
      g.save();
      g.translate(sx, sy);
      const add = () => {
        g.globalCompositeOperation = "lighter";
      };
      switch (ty) {
        case "hit": {
          if (!e.crit)
            break;
          g.scale(zoom, zoom);
          add();
          const r = 24 + 42 * k;
          g.globalAlpha = inv * 0.9;
          g.strokeStyle = "#fff3cf";
          g.lineWidth = 3.4 * inv + 1;
          g.shadowColor = col;
          g.shadowBlur = 10;
          starPath(g, 0, 0, r, 6, 0.5);
          g.stroke();
          g.fillStyle = `rgba(255,240,200,${0.35 * inv})`;
          g.beginPath();
          g.arc(0, 0, r * 0.5, 0, TAU);
          g.fill();
          break;
        }
        case "slash":
        case "mSlash":
        case "cleave": {
          g.scale(zoom, zoom);
          add();
          const d = e.d ?? 0, arc = e.arc ?? 1.9, R = e.range ?? 74;
          const enemy = ty === "mSlash";
          const cc = enemy ? col || "#ff8a6a" : col;
          const a0 = d - arc / 2;
          const head = a0 + arc * (0.25 + 0.75 * ease(Math.min(1, k * 1.35)));
          const tail = Math.max(a0, head - arc * 0.72);
          const steps = 10, outer = [], inner = [];
          for (let i = 0;i <= steps; i++) {
            const a = tail + (head - tail) * (i / steps);
            const rr = R * (0.92 + 0.08 * Math.sin(i / steps * Math.PI));
            outer.push(P2(Math.cos(a) * rr, Math.sin(a) * rr));
            inner.push(P2(Math.cos(a) * rr * 0.42, Math.sin(a) * rr * 0.42));
          }
          g.globalAlpha = Math.min(1, inv * 1.6);
          g.fillStyle = lin(g, 0, 0, outer[steps][0], outer[steps][1], [[0, wt(cc, 0.05)], [0.6, wt(cc, 0.4)], [1, wt(cc, 0.85)]]);
          g.beginPath();
          g.moveTo(inner[0][0], inner[0][1]);
          for (const p of outer)
            g.lineTo(p[0], p[1]);
          for (let i = steps;i >= 0; i--)
            g.lineTo(inner[i][0], inner[i][1]);
          g.closePath();
          g.fill();
          g.strokeStyle = "#fff8e6";
          g.lineWidth = (e.big ? 4.6 : 3.2) * (0.5 + inv * 0.7);
          g.shadowColor = cc;
          g.shadowBlur = 14;
          g.lineCap = "round";
          g.lineJoin = "round";
          g.beginPath();
          for (let i = 0;i <= steps; i++) {
            const a = tail + (head - tail) * (i / steps);
            const p = P2(Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97);
            if (i === 0)
              g.moveTo(p[0], p[1]);
            else
              g.lineTo(p[0], p[1]);
          }
          g.stroke();
          g.strokeStyle = wt(cc, 0.7);
          g.lineWidth = 2;
          g.shadowBlur = 8;
          g.beginPath();
          for (let i = 0;i <= steps; i++) {
            const a = tail + (head - tail) * (i / steps);
            const p = P2(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5);
            if (i === 0)
              g.moveTo(p[0], p[1]);
            else
              g.lineTo(p[0], p[1]);
          }
          g.stroke();
          if (e.big || enemy) {
            g.globalAlpha = inv * 0.13;
            g.fillStyle = cc;
            g.shadowBlur = 0;
            g.beginPath();
            g.moveTo(0, 0);
            for (let i = 0;i <= 16; i++) {
              const a = a0 + arc * i / 16;
              const p = P2(Math.cos(a) * R, Math.sin(a) * R);
              g.lineTo(p[0], p[1]);
            }
            g.closePath();
            g.fill();
          }
          g.globalAlpha = 1;
          break;
        }
        case "fan": {
          g.scale(zoom, zoom);
          add();
          const d = e.d ?? 0, arc = e.arc ?? 1.5, R = e.range ?? 240;
          g.globalAlpha = inv * 0.2;
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(0, 0);
          for (let i = 0;i <= 14; i++) {
            const a = d - arc / 2 + arc * i / 14;
            const p = P2(Math.cos(a) * R * (0.3 + 0.7 * k), Math.sin(a) * R * (0.3 + 0.7 * k));
            g.lineTo(p[0], p[1]);
          }
          g.closePath();
          g.fill();
          const n = 5;
          for (let i = 0;i < n; i++) {
            const a = d - arc / 2 + arc * (i + 0.5) / n;
            const dist = R * (0.18 + 0.86 * ease(Math.min(1, k * 1.25)));
            const len = 30 + i % 2 * 8;
            const c = Math.cos(a), s2 = Math.sin(a);
            const tip = P2(c * (dist + len), s2 * (dist + len)), base = P2(c * dist, s2 * dist);
            const nx = -s2, ny = c;
            const l = P2(c * (dist + len * 0.35) + nx * 4.4, s2 * (dist + len * 0.35) + ny * 4.4);
            const r2 = P2(c * (dist + len * 0.35) - nx * 4.4, s2 * (dist + len * 0.35) - ny * 4.4);
            g.globalAlpha = Math.min(1, inv * 1.8);
            g.fillStyle = "#eafff6";
            g.shadowColor = col;
            g.shadowBlur = 10;
            g.beginPath();
            g.moveTo(tip[0], tip[1]);
            g.lineTo(l[0], l[1]);
            g.lineTo(base[0], base[1]);
            g.lineTo(r2[0], r2[1]);
            g.closePath();
            g.fill();
            g.strokeStyle = col;
            g.lineWidth = 3;
            g.globalAlpha = Math.min(1, inv * 1.4) * 0.8;
            g.beginPath();
            g.moveTo(base[0], base[1]);
            g.lineTo(tip[0], tip[1]);
            g.stroke();
          }
          g.globalAlpha = 1;
          break;
        }
        case "nova": {
          g.scale(zoom, zoom);
          add();
          const R = e.r || 110, grow = 1 - Math.pow(1 - k, 2);
          const rr = R * (0.2 + 0.82 * grow);
          const g1 = g.createRadialGradient(0, 0, rr * 0.55, 0, 0, rr * 1.04);
          g1.addColorStop(0, wt(col, 0));
          g1.addColorStop(0.82, wt(col, 0.26 * inv));
          g1.addColorStop(1, wt(col, 0.75 * inv));
          g.save();
          g.scale(1, 0.56);
          g.fillStyle = g1;
          g.beginPath();
          g.arc(0, 0, rr * 1.04, 0, TAU);
          g.fill();
          g.restore();
          g.strokeStyle = `rgba(255,248,228,${0.85 * inv})`;
          g.lineWidth = 4.2 * inv + 1;
          g.shadowColor = col;
          g.shadowBlur = 14;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          if (e.sk === "whirlwind") {
            for (let i = 0;i < 3; i++) {
              const a0 = time * 14 + i * (TAU / 3), r = R * 0.84;
              g.strokeStyle = `rgba(255,245,220,${0.8 * inv})`;
              g.lineWidth = 3.4;
              g.lineCap = "round";
              g.beginPath();
              for (let j = 0;j <= 6; j++) {
                const a = a0 + j / 6 * 1.1, rr2 = r * (j === 0 || j === 6 ? 0.8 : 1);
                const p = P2(Math.cos(a) * rr2, Math.sin(a) * rr2);
                if (j === 0)
                  g.moveTo(p[0], p[1]);
                else
                  g.lineTo(p[0], p[1]);
              }
              g.stroke();
            }
          } else if (e.sk === "flame_nova") {
            for (let i = 0;i < 8; i++) {
              const a = i / 8 * TAU + 0.3, r = rr * (0.82 + 0.12 * Math.sin(i * 2.3));
              const p = P2(Math.cos(a) * r, Math.sin(a) * r);
              g.fillStyle = `rgba(255,200,110,${0.55 * inv})`;
              g.shadowColor = col;
              g.shadowBlur = 10;
              g.save();
              g.translate(p[0], p[1]);
              g.rotate(Math.atan2(p[1], p[0]));
              g.beginPath();
              g.ellipse(0, 0, 9 * inv + 3, 4.6 * inv + 1.6, 0, 0, TAU);
              g.fill();
              g.restore();
            }
          }
          break;
        }
        case "ring": {
          g.scale(zoom, zoom);
          add();
          const R = e.r || 180;
          for (let j = 0;j < 2; j++) {
            const kk = clamp(k - j * 0.16, 0, 1);
            if (kk <= 0)
              break;
            const rr = R * (0.22 + 0.8 * (1 - Math.pow(1 - kk, 2)));
            g.strokeStyle = wt(col, (1 - kk) * 0.75);
            g.lineWidth = 6 * (1 - kk) + 1;
            g.shadowColor = col;
            g.shadowBlur = 12;
            g.beginPath();
            g.ellipse(0, -6, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
            g.stroke();
          }
          g.strokeStyle = `rgba(255,235,190,${0.55 * inv})`;
          g.lineWidth = 2.4;
          for (let i = 0;i < 3; i++) {
            const rr = R * (0.4 + 0.22 * i) * (0.4 + 0.6 * k);
            g.beginPath();
            g.ellipse(0, -20 * k, rr * 0.8, rr * 0.34, 0, Math.PI * 1.1, Math.PI * 1.9);
            g.stroke();
          }
          break;
        }
        case "buff": {
          g.scale(zoom, zoom);
          add();
          const hgt = 96 * ease(Math.min(1, k * 1.8));
          const w = 22 + 8 * Math.sin(k * Math.PI);
          g.fillStyle = lin(g, 0, 0, 0, -hgt, [[0, wt(col, 0.5 * inv + 0.1)], [0.5, wt(col, 0.24 * inv)], [1, wt(col, 0)]]);
          g.beginPath();
          g.moveTo(-w, 0);
          g.lineTo(-w * 0.62, -hgt);
          g.lineTo(w * 0.62, -hgt);
          g.lineTo(w, 0);
          g.closePath();
          g.fill();
          g.strokeStyle = `rgba(255,240,210,${0.6 * inv})`;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, 0, 20 + 34 * k, (20 + 34 * k) * 0.5, 0, 0, TAU);
          g.stroke();
          for (let i = 0;i < 5; i++) {
            const ph = (k * 1.4 + i * 0.23 + seed) % 1;
            const p = P2(Math.cos(i * 2.3 + seed) * 18, Math.sin(i * 2.3 + seed) * 18);
            g.globalAlpha = (1 - ph) * inv;
            g.fillStyle = "#fff5da";
            starPath(g, p[0], p[1] - ph * 80, 3.4, 4, 0.35);
            g.fill();
          }
          g.globalAlpha = 1;
          break;
        }
        case "boom":
        case "slam":
        case "meteorHit": {
          g.scale(zoom, zoom);
          add();
          const isSlam = ty === "slam", isMeteor = ty === "meteorHit";
          const R = e.r || 70;
          const durK = isMeteor ? Math.min(1, k * 1.15) : k;
          const grow = 1 - Math.pow(1 - clamp(durK, 0, 1), 2.2);
          const radPx = R * (0.3 + 0.78 * grow);
          const ccol = col || "#ffb060";
          const aCore = inv * (isSlam || isMeteor ? 1 : 0.85);
          const fg = g.createRadialGradient(0, -4, 1, 0, -4, radPx * 1.1);
          fg.addColorStop(0, `rgba(255,250,230,${0.85 * aCore})`);
          fg.addColorStop(0.28, wt(ccol, 0.75 * aCore));
          fg.addColorStop(0.62, wt(ccol, 0.34 * aCore));
          fg.addColorStop(1, wt(ccol, 0));
          g.save();
          g.scale(1, 0.6);
          g.fillStyle = fg;
          g.beginPath();
          g.arc(0, -8, radPx * 1.1, 0, TAU);
          g.fill();
          g.restore();
          g.strokeStyle = `rgba(255,244,220,${0.85 * inv})`;
          g.lineWidth = (isSlam ? 5 : 3.6) * inv + 1;
          g.shadowColor = ccol;
          g.shadowBlur = 16;
          const ringR = radPx * 1.22;
          g.beginPath();
          g.ellipse(0, 0, ringR * SQ2 * AX, ringR * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          if (k < 0.6) {
            const r2 = R * (0.25 + 0.6 * k);
            g.strokeStyle = wt(ccol, 0.55 * (1 - k / 0.6));
            g.lineWidth = 2.4;
            g.beginPath();
            g.ellipse(0, 0, r2 * SQ2 * AX, r2 * SQ2 * AY, 0, 0, TAU);
            g.stroke();
          }
          if (isSlam || isMeteor || e.sk === "flame_nova") {
            const spikes = isMeteor ? 20 : 14;
            g.strokeStyle = `rgba(255,240,200,${0.8 * inv})`;
            g.lineWidth = 3 * inv + 0.8;
            g.lineCap = "round";
            g.shadowColor = ccol;
            g.shadowBlur = 10;
            for (let i = 0;i < spikes; i++) {
              const a = i / spikes * TAU + seed;
              const r1 = R * (0.35 + 0.75 * grow), r2 = r1 + R * (0.16 + 0.12 * ((i * 7 + seed) % 3) / 2) * (0.5 + inv);
              const p1 = P2(Math.cos(a) * r1, Math.sin(a) * r1), p2 = P2(Math.cos(a) * r2, Math.sin(a) * r2);
              g.beginPath();
              g.moveTo(p1[0], p1[1]);
              g.lineTo(p2[0], p2[1]);
              g.stroke();
            }
          }
          if (isSlam || isMeteor) {
            g.strokeStyle = wt(ccol, 0.55 * inv);
            g.lineWidth = 2;
            for (let i = 0;i < 7; i++) {
              const a = i / 7 * TAU + seed * 1.7;
              const p1 = P2(Math.cos(a) * radPx * 0.5, Math.sin(a) * radPx * 0.5);
              const a2 = a + (i % 2 ? 0.3 : -0.3);
              const p2 = P2(Math.cos(a) * radPx * 1.02, Math.sin(a) * radPx * 1.02);
              const p3 = P2(Math.cos(a2) * radPx * 1.38, Math.sin(a2) * radPx * 1.38);
              g.beginPath();
              g.moveTo(p1[0], p1[1]);
              g.lineTo(p2[0], p2[1]);
              g.lineTo(p3[0], p3[1]);
              g.stroke();
            }
          }
          break;
        }
        case "dash":
        case "blink":
        case "shadowstep":
        case "enemyDash":
        case "wraithBlink": {
          g.scale(zoom, zoom);
          add();
          const dx = (e.x1 ?? x) - x, dy = (e.y1 ?? y) - y;
          const T = P2(dx, dy);
          const dark = ty === "shadowstep", enemy = ty === "enemyDash";
          g.lineCap = "round";
          g.strokeStyle = wt(col, 0.32 * inv);
          g.lineWidth = dark ? 16 : 12;
          g.shadowColor = col;
          g.shadowBlur = 12;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(T[0], T[1]);
          g.stroke();
          const hp = Math.min(1, k * 1.7);
          g.strokeStyle = dark ? `rgba(220,200,255,${0.85 * inv})` : `rgba(255,248,230,${0.9 * inv})`;
          g.lineWidth = 3.4 + 2.4 * inv;
          g.beginPath();
          g.moveTo(T[0] * Math.max(0, hp - 0.45), T[1] * Math.max(0, hp - 0.45));
          g.lineTo(T[0] * hp, T[1] * hp);
          g.stroke();
          for (let i = 0;i < 3; i++) {
            const tt = (i + 1) / 4, px = T[0] * tt, py = T[1] * tt - 26;
            g.globalAlpha = inv * (dark ? 0.42 : 0.3) * (1 - i * 0.22);
            g.fillStyle = dark ? "#6a4cc0" : enemy ? col : "#fff1d0";
            g.beginPath();
            g.ellipse(px, py, 11, 22 - i * 2, 0, 0, TAU);
            g.fill();
          }
          g.globalAlpha = 1;
          g.fillStyle = rad(g, T[0], T[1], 1, T[0], T[1], 44 * inv + 10, [[0, wt(col, 0.7 * inv)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(T[0], T[1], 44 * inv + 10, 0, TAU);
          g.fill();
          break;
        }
        case "beam":
        case "castBeam":
        case "beamEnemy":
        case "healBeam": {
          g.scale(zoom, zoom);
          add();
          const ex = e.ex ?? e.x1 ?? x, ey = e.ey ?? e.y1 ?? y;
          const T = P2(ex - x, ey - y);
          const enemyBeam = ty === "beamEnemy";
          const heal = ty === "healBeam" || ty === "castBeam";
          const lance = ty === "beam" && e.sk === "cinder_lance";
          const wBase = (e.w || (lance ? 26 : 16)) * (lance ? 1.05 : 0.9);
          const alpha = enemyBeam ? Math.min(1, inv * 1.8) : inv * 0.95 + 0.05;
          g.lineCap = "round";
          g.strokeStyle = wt(col, 0.34 * alpha);
          g.lineWidth = wBase * 1.5;
          g.shadowColor = col;
          g.shadowBlur = 18;
          g.beginPath();
          g.moveTo(0, -26);
          g.lineTo(T[0], T[1] - 26);
          g.stroke();
          g.strokeStyle = wt(col, 0.75 * alpha);
          g.lineWidth = wBase * 0.62;
          g.beginPath();
          g.moveTo(0, -26);
          g.lineTo(T[0], T[1] - 26);
          g.stroke();
          g.strokeStyle = `rgba(255,252,240,${0.92 * alpha})`;
          g.lineWidth = wBase * 0.24 + (heal ? 1 : 2);
          g.beginPath();
          g.moveTo(0, -26);
          g.lineTo(T[0], T[1] - 26);
          g.stroke();
          if (enemyBeam) {
            g.strokeStyle = `rgba(255,200,160,${0.75 * alpha})`;
            g.lineWidth = 2.4;
            const L = Math.hypot(T[0], T[1]) || 1, nx = -T[1] / L, ny = T[0] / L;
            for (const off of [-wBase * 0.55, wBase * 0.55]) {
              g.beginPath();
              g.moveTo(nx * off, ny * off - 26);
              g.lineTo(T[0] + nx * off * 0.25, T[1] + ny * off * 0.25 - 26);
              g.stroke();
            }
          }
          if (heal) {
            for (let i = 0;i < 4; i++) {
              const tt = (time * 1.8 + i * 0.25) % 1;
              const px = T[0] * tt, py = T[1] * tt - 26 + Math.sin(tt * 9 + i) * 7;
              g.globalAlpha = Math.sin(tt * Math.PI) * alpha;
              g.fillStyle = "#fff8dc";
              g.shadowColor = col;
              g.shadowBlur = 8;
              g.beginPath();
              g.arc(px, py, 5.5, 0, TAU);
              g.fill();
            }
            g.globalAlpha = 1;
          }
          const er = (lance ? 30 : 22) * (0.6 + 0.4 * inv);
          g.fillStyle = rad(g, T[0], T[1] - 26, 1, T[0], T[1] - 26, er * 1.8, [[0, `rgba(255,250,235,${0.85 * alpha})`], [0.4, wt(col, 0.5 * alpha)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(T[0], T[1] - 26, er * 1.8, 0, TAU);
          g.fill();
          g.fillStyle = rad(g, 0, -26, 1, 0, -26, er * 1.4, [[0, wt(col, 0.6 * alpha)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(0, -26, er * 1.4, 0, TAU);
          g.fill();
          break;
        }
        case "meteorCast": {
          g.scale(zoom, zoom);
          add();
          const R = e.r || 140, kk = ease(k);
          const alpha = Math.sin(k * Math.PI) * 0.75 + k * 0.25;
          g.globalAlpha = 0.55 * alpha;
          g.fillStyle = lin(g, 0, -560, 0, 0, [[0, "rgba(255,160,80,0)"], [0.5, wt(col, 0.35)], [1, wt(col, 0.75)]]);
          g.beginPath();
          g.moveTo(-18 - 22 * k, -560);
          g.lineTo(18 + 22 * k, -560);
          g.lineTo(40 + 30 * k, 0);
          g.lineTo(-40 - 30 * k, 0);
          g.closePath();
          g.fill();
          g.globalAlpha = 1;
          const my = -520 * (1 - kk);
          g.fillStyle = rad(g, 0, my, 2, 0, my, 54, [[0, "rgba(255,250,230,0.95)"], [0.3, wt(col, 0.85)], [0.65, wt(col, 0.35)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(0, my, 54, 0, TAU);
          g.fill();
          g.fillStyle = "#fff8e6";
          g.beginPath();
          g.arc(0, my, 13, 0, TAU);
          g.fill();
          g.strokeStyle = wt(col, 0.6);
          g.lineWidth = 12;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(0, my - 12);
          g.lineTo(14, my - 90);
          g.stroke();
          g.strokeStyle = wt(col, 0.5 + 0.4 * k);
          g.lineWidth = 2.6;
          g.setLineDash([12, 10]);
          g.lineDashOffset = -time * 40;
          g.beginPath();
          g.ellipse(0, 0, R * SQ2 * AX, R * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = rad(g, 0, 0, 4, 0, 0, R * SQ2 * AX * 0.5, [[0, `rgba(255,170,90,${0.3 * k})`], [1, "rgba(0,0,0,0)"]]);
          g.save();
          g.scale(1, 0.56);
          g.beginPath();
          g.arc(0, 0, R * 1.3, 0, TAU);
          g.fill();
          g.restore();
          break;
        }
        case "dawnCast": {
          g.scale(zoom, zoom);
          add();
          const R = e.r || 290, kk = ease(Math.min(1, k * 1.4));
          g.globalAlpha = 0.9 * (0.4 + 0.6 * Math.sin(Math.min(1, k) * Math.PI * 0.9));
          const wP = 46 + 64 * kk;
          g.fillStyle = lin(g, 0, -620, 0, 10, [[0, "rgba(255,220,140,0)"], [0.35, "rgba(255,225,150,0.32)"], [0.8, "rgba(255,240,200,0.6)"], [1, "rgba(255,250,225,0.85)"]]);
          g.beginPath();
          g.moveTo(-wP * 0.5, -620);
          g.lineTo(wP * 0.5, -620);
          g.lineTo(wP, 4);
          g.lineTo(-wP, 4);
          g.closePath();
          g.fill();
          g.fillStyle = lin(g, 0, -620, 0, 4, [[0, "rgba(255,255,255,0)"], [0.6, "rgba(255,252,230,0.4)"], [1, "rgba(255,255,255,0.85)"]]);
          g.beginPath();
          g.moveTo(-wP * 0.16, -620);
          g.lineTo(wP * 0.16, -620);
          g.lineTo(wP * 0.34, 4);
          g.lineTo(-wP * 0.34, 4);
          g.closePath();
          g.fill();
          g.globalAlpha = 0.85 * Math.sin(k * Math.PI);
          g.fillStyle = rad(g, 0, 0, 4, 0, 0, R * SQ2 * AX, [[0, "rgba(255,250,220,0.6)"], [0.5, "rgba(255,220,140,0.28)"], [1, "rgba(0,0,0,0)"]]);
          g.save();
          g.scale(1, 0.56);
          g.beginPath();
          g.arc(0, 0, R, 0, TAU);
          g.fill();
          g.restore();
          g.strokeStyle = "rgba(255,244,206,0.55)";
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0;i < 6; i++) {
            const a = i / 6 * TAU + time * 0.6;
            const p1 = P2(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5), p2 = P2(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78);
            g.beginPath();
            g.moveTo(p1[0], p1[1]);
            g.lineTo(p2[0], p2[1]);
            g.stroke();
          }
          g.globalAlpha = 1;
          break;
        }
        case "dawnHit": {
          g.scale(zoom, zoom);
          add();
          const R = e.r || 120;
          const grow = 1 - Math.pow(1 - k, 2.2);
          g.globalAlpha = 0.72 * inv;
          g.fillStyle = rad(g, 0, 0, 2, 0, 0, R * SQ2 * AX, [[0, "rgba(255,250,220,0.78)"], [0.45, "rgba(255,215,130,0.36)"], [1, "rgba(0,0,0,0)"]]);
          g.save();
          g.scale(1, 0.56);
          g.beginPath();
          g.arc(0, 0, R, 0, TAU);
          g.fill();
          g.restore();
          const rr = R * (0.25 + 0.8 * grow);
          g.globalAlpha = inv * 0.92;
          g.strokeStyle = "rgba(255,244,206,0.92)";
          g.lineWidth = 5 * inv + 1.2;
          g.shadowColor = "#ffd27a";
          g.shadowBlur = 16;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.strokeStyle = "rgba(255,205,110,0.6)";
          g.lineWidth = 2;
          g.setLineDash([10, 8]);
          g.lineDashOffset = -time * 30;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX * 0.66, rr * SQ2 * AY * 0.66, 0, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          const colH = 380 * (0.45 + 0.55 * inv) + 40;
          g.globalAlpha = 0.5 * inv;
          g.fillStyle = lin(g, 0, -colH, 0, 0, [[0, "rgba(255,220,140,0)"], [0.55, "rgba(255,232,170,0.45)"], [1, "rgba(255,250,225,0.9)"]]);
          g.beginPath();
          g.moveTo(-14 - 20 * (1 - k), -colH);
          g.lineTo(14 + 20 * (1 - k), -colH);
          g.lineTo(32 + 22 * k, 0);
          g.lineTo(-32 - 22 * k, 0);
          g.closePath();
          g.fill();
          g.globalAlpha = inv;
          g.strokeStyle = "#fff1c4";
          g.shadowColor = "#ffcf7a";
          g.shadowBlur = 12;
          g.lineWidth = 3 * inv + 0.8;
          g.lineCap = "round";
          for (let i = 0;i < 8; i++) {
            const a = i / 8 * TAU + 0.35 + seed * 0.05, r0 = R * 0.3 + 16 * k, r1 = R * (0.55 + 0.52 * grow) * (i % 2 ? 0.8 : 1);
            const p0 = P2(Math.cos(a) * r0, Math.sin(a) * r0), p1 = P2(Math.cos(a) * r1, Math.sin(a) * r1);
            g.beginPath();
            g.moveTo(p0[0], p0[1]);
            g.lineTo(p1[0], p1[1]);
            g.stroke();
          }
          g.globalAlpha = inv * 0.9;
          g.fillStyle = rad(g, 0, -18, 2, 0, -18, 46 + 30 * k, [[0, "rgba(255,255,245,0.95)"], [0.35, "rgba(255,225,150,0.7)"], [1, "rgba(255,170,80,0)"]]);
          g.beginPath();
          g.arc(0, -18, 46 + 30 * k, 0, TAU);
          g.fill();
          g.globalAlpha = 1;
          break;
        }
        case "smoke": {
          g.scale(zoom, zoom);
          const R = e.r || 130;
          const alpha = clamp(f.age / 0.5, 0, 1) * clamp((f.dur - f.age) / 1.4, 0, 1);
          for (let i = 0;i < 16; i++) {
            const a = hashNum(seed + i * 3.1) * TAU + time * 0.07 * (i % 2 ? 1 : -1);
            const rr = R * (0.2 + 0.74 * hashNum(seed + i * 7.7));
            const p = P2(Math.cos(a) * rr + Math.sin(time * 0.6 + i) * 8, Math.sin(a) * rr * 0.8);
            const pr = 24 + hashNum(seed + i * 1.9) * 30;
            const yy = p[1] - 20 + Math.sin(time * 0.8 + i * 1.3) * 6;
            const gg = g.createRadialGradient(p[0], yy, 1, p[0], yy, pr);
            gg.addColorStop(0, `rgba(190,170,255,${0.3 * alpha})`);
            gg.addColorStop(0.6, `rgba(120,96,200,${0.2 * alpha})`);
            gg.addColorStop(1, "rgba(60,40,110,0)");
            g.fillStyle = gg;
            g.beginPath();
            g.arc(p[0], yy, pr, 0, TAU);
            g.fill();
          }
          add();
          for (let i = 0;i < 8; i++) {
            const ph = (time * 0.5 + i * 0.19 + seed) % 1, a = i * 2.4 + seed;
            const p = P2(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.5);
            g.globalAlpha = Math.sin(ph * Math.PI) * alpha * 0.8;
            g.fillStyle = "#d9ccff";
            g.beginPath();
            g.arc(p[0], p[1] - 18 - ph * 36, 2, 0, TAU);
            g.fill();
          }
          g.globalAlpha = 1;
          break;
        }
        case "nightfall": {
          g.scale(zoom, zoom);
          add();
          const rr = 130 * (0.25 + 0.75 * ease(k));
          for (let i = 0;i < 2; i++) {
            const ang = i * Math.PI / 2 + 0.5 + time * 3;
            const p1 = P2(Math.cos(ang) * rr, Math.sin(ang) * rr), p2 = P2(-Math.cos(ang) * rr, -Math.sin(ang) * rr);
            g.strokeStyle = i === 0 ? `rgba(134,247,218,${0.85 * inv})` : `rgba(177,140,255,${0.8 * inv})`;
            g.lineWidth = 4.4 * inv + 1;
            g.lineCap = "round";
            g.shadowColor = i === 0 ? "#86f7da" : "#b18cff";
            g.shadowBlur = 12;
            g.beginPath();
            g.moveTo(p1[0], p1[1] - 24);
            g.lineTo(p2[0], p2[1] - 24);
            g.stroke();
          }
          g.strokeStyle = `rgba(134,247,218,${0.6 * inv})`;
          g.lineWidth = 2.6;
          g.shadowColor = "#86f7da";
          g.shadowBlur = 10;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          break;
        }
        case "danceHit": {
          g.scale(zoom, zoom);
          add();
          const x0 = e.x0 ?? x, y0 = e.y0 ?? y;
          const x1 = e.tx ?? e.x1 ?? x, y1 = e.ty ?? e.y1 ?? y;
          const A = P2(x0 - x, y0 - y), B = P2(x1 - x, y1 - y);
          const hp = Math.min(1, k * 1.6);
          g.strokeStyle = `rgba(134,247,218,${0.8 * inv})`;
          g.lineWidth = 3.6 * inv + 1;
          g.shadowColor = "#86f7da";
          g.shadowBlur = 12;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(A[0], A[1] - 30);
          g.lineTo(A[0] + (B[0] - A[0]) * hp, A[1] + (B[1] - A[1]) * hp - 30);
          g.stroke();
          g.strokeStyle = `rgba(255,255,255,${0.85 * inv})`;
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(A[0], A[1] - 30);
          g.lineTo(A[0] + (B[0] - A[0]) * hp, A[1] + (B[1] - A[1]) * hp - 30);
          g.stroke();
          if (B[0] !== 0 || B[1] !== 0) {
            g.strokeStyle = `rgba(177,140,255,${0.7 * inv})`;
            g.lineWidth = 2.2;
            g.shadowColor = "#b18cff";
            g.shadowBlur = 10;
            g.beginPath();
            g.moveTo(A[0] + 6, A[1] - 40);
            g.lineTo(A[0] + (B[0] - A[0]) * hp + 6, A[1] + (B[1] - A[1]) * hp - 40);
            g.stroke();
          } else {
            g.fillStyle = `rgba(200,255,240,${0.7 * inv})`;
            starPath(g, 0, -28, 12 + 20 * k, 5, 0.4);
            g.fill();
          }
          break;
        }
        case "drop": {
          g.scale(zoom, zoom);
          add();
          const c = RAR_COL[e.rar ?? 0] || "#c6ccd2";
          const rr = 20 + 46 * ease(k);
          g.strokeStyle = wt(c, 0.8 * inv);
          g.lineWidth = 2.6;
          g.shadowColor = c;
          g.shadowBlur = 10;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.fillStyle = lin(g, 0, -120 * (0.4 + 0.6 * k), 0, 0, [[0, wt(c, 0)], [1, wt(c, 0.5 * inv)]]);
          g.beginPath();
          g.moveTo(-5, 0);
          g.lineTo(-2, -110 * (0.4 + 0.6 * k));
          g.lineTo(2, -110 * (0.4 + 0.6 * k));
          g.lineTo(5, 0);
          g.closePath();
          g.fill();
          g.fillStyle = `rgba(255,255,255,${0.8 * inv})`;
          starPath(g, 0, -30, 5 + 8 * inv, 4, 0.3);
          g.fill();
          break;
        }
        case "pick":
        case "pickup": {
          g.scale(zoom, zoom);
          add();
          const c = RAR_COL[e.rar ?? 0] || "#c6ccd2";
          const rr = 12 + 42 * ease(k);
          g.strokeStyle = wt(c, 0.8 * inv);
          g.lineWidth = 3 * inv + 0.8;
          g.shadowColor = c;
          g.shadowBlur = 10;
          g.beginPath();
          g.ellipse(0, -30, rr, rr, 0, 0, TAU);
          g.stroke();
          g.fillStyle = `rgba(255,255,255,${0.85 * inv})`;
          starPath(g, 0, -36, 4 + 7 * inv, 4, 0.3);
          g.fill();
          break;
        }
        case "lvl": {
          g.scale(zoom, zoom);
          add();
          const hgt = 240;
          g.globalAlpha = inv * 0.85;
          g.fillStyle = lin(g, 0, 0, 0, -hgt, [[0, "rgba(255,225,140,0.7)"], [0.5, "rgba(255,210,120,0.3)"], [1, "rgba(255,210,120,0)"]]);
          g.beginPath();
          g.moveTo(-54, 0);
          g.lineTo(-30, -hgt);
          g.lineTo(30, -hgt);
          g.lineTo(54, 0);
          g.closePath();
          g.fill();
          g.fillStyle = lin(g, 0, 0, 0, -hgt, [[0, "rgba(255,255,240,0.6)"], [1, "rgba(255,255,240,0)"]]);
          g.beginPath();
          g.moveTo(-18, 0);
          g.lineTo(-10, -hgt);
          g.lineTo(10, -hgt);
          g.lineTo(18, 0);
          g.closePath();
          g.fill();
          for (let i = 0;i < 4; i++) {
            const kk = clamp(k * 1.5 - i * 0.18, 0, 1);
            if (kk <= 0 || kk >= 1)
              continue;
            const yy = -kk * 130, rw = 60 * (1 - kk * 0.45);
            g.globalAlpha = (1 - kk) * inv * 0.9;
            g.strokeStyle = "#ffe9a8";
            g.lineWidth = 3.4;
            g.shadowColor = "#ffd76a";
            g.shadowBlur = 12;
            g.beginPath();
            g.ellipse(0, yy, rw, rw * 0.42, 0, 0, TAU);
            g.stroke();
          }
          g.globalAlpha = inv;
          g.strokeStyle = "rgba(255,240,190,0.9)";
          g.lineWidth = 4 * inv + 1;
          g.shadowColor = "#ffd76a";
          g.shadowBlur = 16;
          const br = 40 + 80 * ease(k);
          g.beginPath();
          g.ellipse(0, 0, br * SQ2 * AX, br * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.strokeStyle = `rgba(255,240,190,${0.55 * inv})`;
          g.lineWidth = 2.4;
          for (let i = 0;i < 8; i++) {
            const a = i / 8 * TAU + time * 0.8;
            g.beginPath();
            g.moveTo(Math.cos(a) * 34, -30 + Math.sin(a) * 14);
            g.lineTo(Math.cos(a) * (70 + 40 * k), -30 + Math.sin(a) * (70 + 40 * k) * 0.5);
            g.stroke();
          }
          g.globalAlpha = 1;
          break;
        }
        case "bossPhase": {
          g.scale(zoom, zoom);
          add();
          const pc = e.ph === 3 ? "#ffb060" : "#9affd8";
          for (let i = 0;i < 3; i++) {
            const kk = clamp(k * 1.25 - i * 0.12, 0, 1);
            if (kk <= 0)
              continue;
            const rr = 90 + 420 * ease(kk);
            g.strokeStyle = wt(pc, (1 - kk) * 0.85);
            g.lineWidth = 7 * (1 - kk) + 1.5;
            g.shadowColor = pc;
            g.shadowBlur = 18;
            g.beginPath();
            g.ellipse(0, -30, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
            g.stroke();
          }
          const hgt = 560;
          g.globalAlpha = inv * 0.8;
          g.fillStyle = lin(g, 0, -hgt, 0, 0, [[0, wt(pc, 0)], [0.6, wt(pc, 0.4)], [1, wt(pc, 0.85)]]);
          g.beginPath();
          g.moveTo(-70 * inv - 10, 0);
          g.lineTo(-22, -hgt);
          g.lineTo(22, -hgt);
          g.lineTo(70 * inv + 10, 0);
          g.closePath();
          g.fill();
          g.strokeStyle = `rgba(255,255,255,${0.7 * inv})`;
          g.lineWidth = 3 * inv + 1;
          g.shadowColor = pc;
          g.shadowBlur = 12;
          g.lineCap = "round";
          for (let i = 0;i < 16; i++) {
            const a = i / 16 * TAU + seed, r1 = 80 + 170 * ease(k), r2 = r1 + (60 + i % 3 * 26) * inv;
            const p1 = P2(Math.cos(a) * r1, Math.sin(a) * r1), p2 = P2(Math.cos(a) * r2, Math.sin(a) * r2);
            g.beginPath();
            g.moveTo(p1[0], p1[1] - 30);
            g.lineTo(p2[0], p2[1] - 30);
            g.stroke();
          }
          g.globalAlpha = 1;
          break;
        }
        case "bossDie": {
          g.scale(zoom, zoom);
          add();
          const grow = 1 - Math.pow(1 - Math.min(1, k * 1.6), 2.2);
          const rr = 80 + 300 * grow;
          const fg = rad(g, 0, -50, 2, 0, -50, rr, [[0, `rgba(255,255,245,${0.95 * inv})`], [0.3, `rgba(255,230,160,${0.8 * inv})`], [0.6, `rgba(180,255,207,${0.42 * inv})`], [1, "rgba(0,0,0,0)"]]);
          g.fillStyle = fg;
          g.beginPath();
          g.arc(0, -50, rr, 0, TAU);
          g.fill();
          for (let i = 0;i < 3; i++) {
            const kk = clamp(k * 0.85 - i * 0.16, 0, 1);
            if (kk <= 0)
              continue;
            const R = 100 + 520 * ease(kk);
            g.strokeStyle = `rgba(255,240,200,${(1 - kk) * 0.85})`;
            g.lineWidth = 8 * (1 - kk) + 1.4;
            g.shadowColor = "#ffe08a";
            g.shadowBlur = 20;
            g.beginPath();
            g.ellipse(0, -10, R * SQ2 * AX, R * SQ2 * AY, 0, 0, TAU);
            g.stroke();
          }
          g.strokeStyle = `rgba(255,246,214,${0.85 * inv})`;
          g.lineWidth = 4 * inv + 1;
          g.shadowColor = "#ffe08a";
          g.shadowBlur = 16;
          g.lineCap = "round";
          for (let i = 0;i < 24; i++) {
            const a = i / 24 * TAU + seed, r1 = 50 + 130 * grow, r2 = r1 + (120 + i % 4 * 40) * inv;
            g.beginPath();
            g.moveTo(Math.cos(a) * r1, -50 + Math.sin(a) * r1);
            g.lineTo(Math.cos(a) * r2, -50 + Math.sin(a) * r2);
            g.stroke();
          }
          g.globalAlpha = inv * 0.7;
          g.fillStyle = lin(g, 0, -620, 0, -10, [[0, "rgba(255,240,200,0)"], [0.6, "rgba(255,236,180,0.5)"], [1, "rgba(255,255,240,0.9)"]]);
          g.beginPath();
          g.moveTo(-110 * (0.5 + 0.5 * grow), -10);
          g.lineTo(-34, -620);
          g.lineTo(34, -620);
          g.lineTo(110 * (0.5 + 0.5 * grow), -10);
          g.closePath();
          g.fill();
          g.globalAlpha = 1;
          break;
        }
        case "bossReset": {
          g.scale(zoom, zoom);
          add();
          const rr = 60 + 100 * ease(k);
          g.strokeStyle = `rgba(160,220,190,${0.5 * inv})`;
          g.lineWidth = 3;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          break;
        }
        case "bossSlamCast":
        case "bossVolley":
        case "bossBeams":
        case "bossAdds": {
          g.scale(zoom, zoom);
          add();
          const cc = col || "#ff5a4a";
          const grow = ease(k);
          const rr = ty === "bossSlamCast" ? 220 * (1 - 0.55 * grow) : 70 + 170 * grow;
          g.strokeStyle = wt(cc, 0.85 * inv);
          g.lineWidth = 5 * inv + 1.2;
          g.shadowColor = cc;
          g.shadowBlur = 14;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          const oy = -110;
          g.fillStyle = rad(g, 0, oy, 2, 0, oy, 70 + 40 * grow, [[0, `rgba(255,250,235,${0.8 * inv})`], [0.35, wt(cc, 0.6 * inv)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(0, oy, 70 + 40 * grow, 0, TAU);
          g.fill();
          const n = ty === "bossBeams" ? 7 : ty === "bossVolley" ? 6 : ty === "bossAdds" ? 5 : 4;
          for (let i = 0;i < n; i++) {
            const a = i / n * TAU + seed + (ty === "bossBeams" ? time * 0.4 : 0);
            const r0 = 30 + 40 * grow, r1 = r0 + 40 + 90 * grow;
            const p1 = P2(Math.cos(a) * r0, Math.sin(a) * r0), p2 = P2(Math.cos(a) * r1, Math.sin(a) * r1);
            g.strokeStyle = `rgba(255,245,220,${0.7 * inv})`;
            g.lineWidth = 3.4;
            g.lineCap = "round";
            g.shadowColor = cc;
            g.shadowBlur = 10;
            g.beginPath();
            g.moveTo(p1[0], p1[1] - 20);
            g.lineTo(p2[0], p2[1] - 20);
            g.stroke();
            g.fillStyle = wt(cc, 0.8 * inv);
            g.beginPath();
            g.arc(p2[0], p2[1] - 20, 5 + 3 * inv, 0, TAU);
            g.fill();
          }
          g.globalAlpha = 1;
          break;
        }
        case "bloomPop":
        case "wardBreak": {
          g.scale(zoom, zoom);
          add();
          const cc = ty === "wardBreak" ? "#c8b0ff" : "#9be86a";
          const grow = 1 - Math.pow(1 - k, 2);
          const rr = 20 + 150 * grow;
          g.strokeStyle = wt(cc, 0.85 * inv);
          g.lineWidth = 4.4 * inv + 1;
          g.shadowColor = cc;
          g.shadowBlur = 14;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          const n = ty === "wardBreak" ? 9 : 7;
          for (let i = 0;i < n; i++) {
            const a = i / n * TAU + seed;
            const dist = 18 + (ty === "wardBreak" ? 150 : 90) * grow;
            const p = P2(Math.cos(a) * dist, Math.sin(a) * dist);
            g.save();
            g.translate(p[0], p[1] - 22 - 20 * grow);
            g.rotate(a + time * 2);
            g.fillStyle = ty === "wardBreak" ? `rgba(220,205,255,${0.85 * inv})` : `rgba(190,255,150,${0.85 * inv})`;
            g.beginPath();
            if (ty === "wardBreak") {
              g.moveTo(-7, 0);
              g.lineTo(0, -4);
              g.lineTo(7, 0);
              g.lineTo(0, 4);
              g.closePath();
            } else {
              g.ellipse(0, 0, 8, 4, 0, 0, TAU);
            }
            g.fill();
            g.restore();
          }
          break;
        }
        case "enrage": {
          g.scale(zoom, zoom);
          add();
          const rr = 30 + 70 * ease(k);
          g.strokeStyle = `rgba(255,90,60,${0.8 * inv})`;
          g.lineWidth = 4 * inv + 1;
          g.shadowColor = "#ff5a3a";
          g.shadowBlur = 12;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.fillStyle = rad(g, 0, -36, 2, 0, -36, 60, [[0, `rgba(255,140,90,${0.4 * inv})`], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(0, -36, 60, 0, TAU);
          g.fill();
          break;
        }
        case "wraithVolley":
        case "enrage2": {
          g.scale(zoom, zoom);
          add();
          const cc = ty === "wraithVolley" ? "#ff6a8a" : col;
          const rr = 20 + 50 * k;
          g.strokeStyle = wt(cc, 0.75 * inv);
          g.lineWidth = 3.4 * inv + 1;
          g.shadowColor = cc;
          g.shadowBlur = 10;
          g.beginPath();
          g.ellipse(0, 0, rr * SQ2 * AX, rr * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.fillStyle = rad(g, 0, -56, 1, 0, -56, 46, [[0, wt(cc, 0.6 * inv)], [1, "rgba(0,0,0,0)"]]);
          g.beginPath();
          g.arc(0, -56, 46, 0, TAU);
          g.fill();
          break;
        }
        case "gate":
        case "respawn":
        case "join": {
          g.scale(zoom, zoom);
          add();
          const cc = ty === "join" ? "#ffcf7a" : "#8ff2e0";
          const grow = ease(Math.min(1, k * 1.4)), hgt = 180 + 60 * grow;
          g.globalAlpha = inv * 0.85;
          g.fillStyle = lin(g, 0, -hgt, 0, 0, [[0, wt(cc, 0)], [0.55, wt(cc, 0.35)], [1, wt(cc, 0.8)]]);
          g.beginPath();
          g.moveTo(-34 - 10 * inv, 0);
          g.lineTo(-16, -hgt);
          g.lineTo(16, -hgt);
          g.lineTo(34 + 10 * inv, 0);
          g.closePath();
          g.fill();
          for (let i = 0;i < 3; i++) {
            const kk = clamp(k * 1.3 - i * 0.18, 0, 1);
            if (kk <= 0)
              continue;
            const rw = 34 * (1 - kk * 0.4);
            g.globalAlpha = (1 - kk) * inv;
            g.strokeStyle = cc;
            g.lineWidth = 2.6;
            g.shadowColor = cc;
            g.shadowBlur = 10;
            g.beginPath();
            g.ellipse(0, -kk * 120, rw, rw * 0.42, 0, 0, TAU);
            g.stroke();
          }
          g.globalAlpha = inv * 0.9;
          g.strokeStyle = cc;
          g.lineWidth = 3;
          const br = 26 + 44 * grow;
          g.beginPath();
          g.ellipse(0, 0, br * SQ2 * AX, br * SQ2 * AY, 0, 0, TAU);
          g.stroke();
          g.globalAlpha = 1;
          break;
        }
        case "fizzle": {
          g.scale(zoom, zoom);
          const rr = 8 + 20 * k;
          g.strokeStyle = `rgba(190,196,210,${0.5 * inv})`;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, 0, rr, rr * 0.6, 0, 0, TAU);
          g.stroke();
          break;
        }
        default:
          break;
      }
      g.restore();
    }
  }
  drawProjectiles(g, view) {
    const projs = view.projs || [];
    if (!projs.length)
      return;
    const zoom = this.cam.zoom, t = this.time;
    const wt = (hex, a) => {
      if (typeof hex !== "string")
        return `rgba(255,207,122,${a})`;
      if (hex[0] !== "#")
        return hex;
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
    };
    for (const pr of projs) {
      const wx = pr.x ?? 0, wy = pr.y ?? 0;
      if (pr.rx !== undefined) {}
      const [sx, sy] = this.wp(wx, wy);
      if (!this.onScreen(sx, sy, 130))
        continue;
      const col = pr.c || "#ffb060";
      const id = hashStr(String(pr.id || "p"));
      const vx = pr.vx || 0, vy = pr.vy || 0;
      const rot = Math.atan2((vx + vy) * AY, (vx - vy) * AX);
      g.save();
      g.translate(sx, sy - 28 * zoom);
      g.scale(zoom, zoom);
      if (pr.sk === "ember_bolt") {
        g.globalCompositeOperation = "lighter";
        const fl = 0.8 + 0.2 * Math.sin(t * 26 + id);
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, 30 * fl, [[0, "rgba(255,245,220,0.95)"], [0.3, wt(col, 0.75)], [0.65, wt(col, 0.3)], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, 30 * fl, 0, TAU);
        g.fill();
        g.save();
        g.rotate(rot);
        g.fillStyle = wt("#ff7a3a", 0.6);
        g.beginPath();
        g.moveTo(-4, -5);
        g.quadraticCurveTo(-22, -3, -40 - 8 * fl, 0);
        g.quadraticCurveTo(-22, 3, -4, 5);
        g.closePath();
        g.fill();
        g.fillStyle = "#fff3d6";
        g.beginPath();
        g.arc(0, 0, 6, 0, TAU);
        g.fill();
        g.restore();
      } else if (pr.sk === "venom_edge") {
        g.save();
        g.rotate(t * 16 + id);
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, 26, [[0, "rgba(160,255,140,0.6)"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, 26, 0, TAU);
        g.fill();
        g.globalCompositeOperation = "source-over";
        g.fillStyle = lin(g, -15, 0, 16, 0, [[0, "#3fa85a"], [0.5, "#d8ffb0"], [1, "#78f07a"]]);
        g.beginPath();
        g.moveTo(-15, 0);
        g.lineTo(0, -4.6);
        g.lineTo(16, 0);
        g.lineTo(0, 4.6);
        g.closePath();
        g.fill();
        g.fillStyle = "#2a5a32";
        g.fillRect(-17, -2, 5, 4);
        g.restore();
      } else if (pr.sk === "spore" || pr.sk === "boss_spore") {
        const big = pr.sk === "boss_spore";
        const r0 = big ? 12 : 8.5, wob = Math.sin(t * 12 + id) * 0.08;
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, r0 * 3.2, [[0, wt(col, 0.6)], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, r0 * 3.2, 0, TAU);
        g.fill();
        g.globalCompositeOperation = "source-over";
        g.fillStyle = rad(g, -r0 * 0.3, -r0 * 0.3, 0.5, 0, 0, r0, [[0, "#f0ffd6"], [0.45, "#9be86a"], [0.85, "#4a8a3a"], [1, "#2a4a22"]]);
        g.beginPath();
        g.ellipse(0, 0, r0 * (1 + wob), r0 * (1 - wob), 0, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(40,80,30,0.6)";
        g.beginPath();
        g.arc(-r0 * 0.3, r0 * 0.2, r0 * 0.24, 0, TAU);
        g.arc(r0 * 0.34, -r0 * 0.16, r0 * 0.2, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.55)";
        g.beginPath();
        g.arc(-r0 * 0.32, -r0 * 0.36, r0 * 0.2, 0, TAU);
        g.fill();
        g.save();
        g.rotate(rot);
        g.fillStyle = wt(col, 0.35);
        g.beginPath();
        g.arc(-r0 * 1.7, 0, r0 * 0.55, 0, TAU);
        g.arc(-r0 * 2.8, 2, r0 * 0.36, 0, TAU);
        g.fill();
        g.restore();
      } else if (pr.sk === "feather") {
        g.save();
        g.rotate(rot + Math.sin(t * 8 + id) * 0.18);
        g.fillStyle = "rgba(20,16,26,0.5)";
        g.beginPath();
        g.ellipse(-3, 4, 13, 4, 0.1, 0, TAU);
        g.fill();
        g.fillStyle = lin(g, -18, 0, 16, 0, [[0, "#3a3348"], [0.5, "#8a84a0"], [1, "#d8d2e0"]]);
        g.beginPath();
        g.moveTo(-18, 0);
        g.quadraticCurveTo(-4, -8, 16, -2);
        g.quadraticCurveTo(4, 3, -18, 0);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(-18, 0);
        g.quadraticCurveTo(-4, 3, 12, 2);
        g.quadraticCurveTo(-2, 6, -18, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = "rgba(240,236,255,0.7)";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(-18, 0);
        g.lineTo(15, -1);
        g.stroke();
        g.restore();
      } else if (pr.sk === "wraithbolt") {
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, 26, [[0, "rgba(255,235,235,0.95)"], [0.3, wt(col, 0.8)], [0.7, "#ff5d7a55"], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, 26, 0, TAU);
        g.fill();
        g.save();
        g.rotate(rot);
        g.fillStyle = wt("#ff5d7a", 0.65);
        g.beginPath();
        g.moveTo(2, -7);
        g.quadraticCurveTo(-16, -8, -36, Math.sin(t * 20 + id) * 4);
        g.quadraticCurveTo(-16, 8, 2, 7);
        g.closePath();
        g.fill();
        g.fillStyle = "#fff0f0";
        g.beginPath();
        g.ellipse(3, 0, 8, 5, 0, 0, TAU);
        g.fill();
        g.restore();
        g.globalAlpha = 0.35;
        g.fillStyle = "#ff8aa0";
        g.beginPath();
        g.arc(-14, 3, 5, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
      } else {
        g.globalCompositeOperation = "lighter";
        g.fillStyle = rad(g, 0, 0, 1, 0, 0, 20, [[0, wt(col, 0.9)], [1, "rgba(0,0,0,0)"]]);
        g.beginPath();
        g.arc(0, 0, 20, 0, TAU);
        g.fill();
      }
      g.restore();
    }
  }
  drawParticles(g) {
    if (!this.particles.length)
      return;
    const zoom = this.cam.zoom;
    for (const p of this.particles) {
      const [sx, sy] = this.wp(p.x, p.y);
      if (!this.onScreen(sx, sy, 80))
        continue;
      const k = clamp(p.age / p.life, 0, 1);
      const alpha = p.a * (1 - k);
      const size = p.size * (p.shrink ? 1 - k * 0.72 : 1) * clamp(zoom, 0.82, 1.3);
      if (alpha <= 0.01)
        continue;
      g.save();
      if (p.add)
        g.globalCompositeOperation = "lighter";
      g.globalAlpha = clamp(alpha, 0, 1);
      if (p.kind === "spark") {
        g.strokeStyle = p.col;
        g.lineWidth = Math.max(1, size * 0.8);
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx - p.vx * 0.035 * zoom, sy - p.vy * 0.035 * zoom);
        g.stroke();
      } else if (p.kind === "flame") {
        g.fillStyle = p.col;
        g.beginPath();
        g.arc(sx, sy, size, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(255,250,230,0.6)";
        g.beginPath();
        g.arc(sx, sy, size * 0.42, 0, TAU);
        g.fill();
      } else if (p.kind === "sparkle") {
        g.fillStyle = p.col;
        starPath(g, sx, sy, size * 2.1, 4, 0.32);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.85)";
        g.beginPath();
        g.arc(sx, sy, size * 0.45, 0, TAU);
        g.fill();
      } else if (p.kind === "smoke") {
        g.fillStyle = p.col;
        g.globalAlpha = clamp(alpha * 0.42, 0, 1);
        g.beginPath();
        g.arc(sx, sy, size, 0, TAU);
        g.fill();
        g.globalAlpha = clamp(alpha * 0.5, 0, 1);
        g.beginPath();
        g.arc(sx - size * 0.18, sy - size * 0.2, size * 0.56, 0, TAU);
        g.fill();
      } else if (p.kind === "rock") {
        g.translate(sx, sy);
        g.rotate(p.spin);
        g.fillStyle = p.col;
        g.beginPath();
        g.moveTo(-size, -size * 0.4);
        g.lineTo(size * 0.3, -size);
        g.lineTo(size, size * 0.2);
        g.lineTo(-size * 0.4, size);
        g.closePath();
        g.fill();
      } else {
        g.fillStyle = p.col;
        g.beginPath();
        g.arc(sx, sy, size, 0, TAU);
        g.fill();
      }
      g.restore();
    }
  }
  drawScreenFx(g, view) {
    const w = this.w, h = this.h, t = this.time;
    if (view.me && !view.title) {
      const hp = view.me.hp ?? 1;
      if (this._lastHp !== undefined && hp < this._lastHp - 0.5 && hp > 0) {
        this.hitFlash = Math.min(1, this.hitFlash + Math.min(0.85, (this._lastHp - hp) / Math.max(1, view.me.mhp || 100) * 3 + 0.35));
      }
      this._lastHp = hp;
    } else
      this._lastHp = undefined;
    const vg = g.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.36, w / 2, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.72, "rgba(0,0,0,0.16)");
    vg.addColorStop(1, "rgba(4,4,8,0.62)");
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    if (view.title)
      return;
    const me = view.me;
    const hpPct = me ? clamp((me.hp ?? 1) / Math.max(1, me.mhp || 1), 0, 1) : 1;
    const dead = me && (me.hp ?? 1) <= 0;
    if (me && !dead && hpPct < 0.32) {
      const p = (0.32 - hpPct) / 0.32, pulse = 0.55 + 0.45 * Math.sin(t * (5 + p * 4));
      const lv = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
      lv.addColorStop(0, "rgba(160,10,16,0)");
      lv.addColorStop(0.7, `rgba(170,16,20,${0.16 + 0.22 * p * pulse})`);
      lv.addColorStop(1, `rgba(120,6,10,${0.34 + 0.3 * p * pulse})`);
      g.fillStyle = lv;
      g.fillRect(0, 0, w, h);
    }
    if (dead) {
      g.fillStyle = "rgba(10,6,10,0.4)";
      g.fillRect(0, 0, w, h);
      const dv = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.7);
      dv.addColorStop(0, "rgba(40,10,14,0)");
      dv.addColorStop(1, "rgba(58,8,12,0.66)");
      g.fillStyle = dv;
      g.fillRect(0, 0, w, h);
    }
    if (this.hitFlash > 0.01) {
      const a = clamp(this.hitFlash, 0, 1);
      const hv = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
      hv.addColorStop(0, "rgba(255,40,30,0)");
      hv.addColorStop(0.75, `rgba(220,32,26,${0.3 * a})`);
      hv.addColorStop(1, `rgba(255,60,40,${0.55 * a})`);
      g.fillStyle = hv;
      g.fillRect(0, 0, w, h);
    }
    if (this.flash) {
      const f = this.flash, a = clamp(f.a * (1 - f.t / f.dur), 0, 1);
      if (a > 0.004) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = a;
        g.fillStyle = f.col;
        g.fillRect(0, 0, w, h);
        g.restore();
      }
    }
    if (this.bossFlash > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = clamp(this.bossFlash * 0.16, 0, 0.3);
      g.fillStyle = "#ffe6a8";
      g.fillRect(0, 0, w, h);
      g.restore();
    }
  }
  drawCursor(g, view) {
    if (view.title)
      return;
    const ms = view.mouse;
    if (!ms || ms.hidden)
      return;
    const { x: mx, y: my } = ms, t = this.time;
    const hot = !!view.hover || !!ms.hot;
    const col = hot ? "#ffd98a" : "#fff1d6";
    g.save();
    g.translate(mx, my);
    if (hot) {
      const r0 = 11 + Math.sin(t * 5) * 1.2;
      g.shadowColor = "#ffcf7a";
      g.shadowBlur = 10;
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, r0, 0, TAU);
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = "#ffe6a8";
      starPath(g, 0, 0, 4.6, 4, 0.34);
      g.fill();
    } else {
      g.lineCap = "round";
      for (let pass = 0;pass < 2; pass++) {
        g.strokeStyle = pass ? col : "rgba(8,8,12,0.75)";
        g.lineWidth = pass ? 1.8 : 4;
        g.globalAlpha = pass ? 1 : 0.85;
        g.beginPath();
        g.arc(0, 0, 6.5, 0, TAU);
        g.stroke();
        for (let i = 0;i < 4; i++) {
          const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
          g.beginPath();
          g.moveTo(c * 10.5, s * 10.5);
          g.lineTo(c * 16, s * 16);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = col;
      g.beginPath();
      g.arc(0, 0, 1.6, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  mmMap(zone, size) {
    const b = zone.bounds, pad = Math.max(8, size * 0.075);
    const u0 = (b.x0 - b.y1) * AX, u1 = (b.x1 - b.y0) * AX;
    const v0 = (b.x0 + b.y0) * AY, v1 = (b.x1 + b.y1) * AY;
    const k = Math.min((size - pad * 2) / (u1 - u0), (size - pad * 2) / (v1 - v0));
    const ox = (size - (u1 - u0) * k) / 2 - u0 * k, oy = (size - (v1 - v0) * k) / 2 - v0 * k;
    return [(x, y) => [(x - y) * AX * k + ox, (x + y) * AY * k + oy], k];
  }
  minimapBaseFor(zoneId, size) {
    const key = zoneId + "|" + size;
    if (this.minimapBase.has(key))
      return this.minimapBase.get(key);
    const z = getZone(zoneId), b = z.bounds;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const [M, k] = this.mmMap(z, size);
    const R = size * 0.11;
    const diamond = () => {
      const p0 = M(b.x0, b.y0), p1 = M(b.x1, b.y0), p2 = M(b.x1, b.y1), p3 = M(b.x0, b.y1);
      g.beginPath();
      g.moveTo(p0[0], p0[1]);
      g.lineTo(p1[0], p1[1]);
      g.lineTo(p2[0], p2[1]);
      g.lineTo(p3[0], p3[1]);
      g.closePath();
    };
    g.save();
    rr(g, 0.5, 0.5, size - 1, size - 1, R);
    g.fillStyle = "rgba(7,9,14,0.8)";
    g.fill();
    g.clip();
    const tint = { town: "#2c3b2d", mirefen: "#1c3a34", wolds: "#3c3224", reach: "#33262a", sanctum: "#241f42" }[zoneId] || "#2c3b2d";
    diamond();
    g.fillStyle = tint;
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.1)";
    g.lineWidth = 1;
    g.stroke();
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const p of z.paths || []) {
      g.strokeStyle = "rgba(178,160,128,0.34)";
      g.lineWidth = Math.max(2, (p.width || 60) * AX * k * 1.15);
      g.beginPath();
      for (let i = 0;i < p.pts.length; i++) {
        const q = M(p.pts[i][0], p.pts[i][1]);
        if (i === 0)
          g.moveTo(q[0], q[1]);
        else
          g.lineTo(q[0], q[1]);
      }
      g.stroke();
    }
    for (const cp of z.camps || []) {
      const q = M(cp.x, cp.y);
      g.fillStyle = "rgba(210,84,70,0.16)";
      g.beginPath();
      g.arc(q[0], q[1], Math.max(5, cp.radius * k * 0.9), 0, TAU);
      g.fill();
    }
    if (z.bossSpawn) {
      const q = M(z.bossSpawn[0], z.bossSpawn[1]);
      g.fillStyle = "rgba(150,110,230,0.22)";
      g.beginPath();
      g.arc(q[0], q[1], 170 * AX * k, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(185,140,255,0.5)";
      g.lineWidth = 1.6;
      g.stroke();
    }
    for (const o of z.obstacles || []) {
      g.fillStyle = "rgba(8,10,14,0.62)";
      if (o.k === "c") {
        const q = M(o.x, o.y);
        g.beginPath();
        g.ellipse(q[0], q[1], Math.max(1.6, o.r * SQ2 * AX * k), Math.max(1.2, o.r * SQ2 * AY * k), 0, 0, TAU);
        g.fill();
      } else {
        const a = M(o.x, o.y), bb = M(o.x + o.w, o.y), cc = M(o.x + o.w, o.y + o.h), dd = M(o.x, o.y + o.h);
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(bb[0], bb[1]);
        g.lineTo(cc[0], cc[1]);
        g.lineTo(dd[0], dd[1]);
        g.closePath();
        g.fill();
      }
    }
    for (const gt of z.gates || []) {
      const q = M(gt.x, gt.y);
      g.strokeStyle = "rgba(143,242,224,0.65)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(q[0], q[1], 6, 0, TAU);
      g.stroke();
      g.save();
      g.shadowColor = "#7fe0d0";
      g.shadowBlur = 6;
      g.fillStyle = "#8ff2e0";
      g.beginPath();
      g.arc(q[0], q[1], 3, 0, TAU);
      g.fill();
      g.restore();
    }
    for (const n of z.npcs || []) {
      const q = M(n.x, n.y);
      g.fillStyle = "#ffd98a";
      g.beginPath();
      g.arc(q[0], q[1], 2.3, 0, TAU);
      g.fill();
    }
    const sh = g.createLinearGradient(0, 0, 0, size);
    sh.addColorStop(0, "rgba(0,0,0,0.26)");
    sh.addColorStop(0.4, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,0.3)");
    g.fillStyle = sh;
    g.fillRect(0, 0, size, size);
    g.restore();
    g.save();
    rr(g, 0.5, 0.5, size - 1, size - 1, R);
    g.strokeStyle = "rgba(255,220,160,0.42)";
    g.lineWidth = 1.6;
    g.stroke();
    rr(g, 3.5, 3.5, size - 7, size - 7, R - 3);
    g.strokeStyle = "rgba(255,220,160,0.1)";
    g.lineWidth = 1;
    g.stroke();
    g.restore();
    this.minimapBase.set(key, c);
    return c;
  }
  drawMinimap(g, view, size = 156) {
    if (!view)
      return;
    const zid = view.zoneId || this.zoneId;
    const z = getZone(zid);
    const [M] = this.mmMap(z, size);
    const t = this.time;
    g.save();
    g.clearRect(0, 0, size, size);
    g.drawImage(this.minimapBaseFor(zid, size), 0, 0, size, size);
    const R = size * 0.11;
    rr(g, 0.5, 0.5, size - 1, size - 1, R);
    g.clip();
    for (const l of view.loot || []) {
      const wx = l.rx ?? l.x, wy = l.ry ?? l.y;
      if (wx === undefined)
        continue;
      const q = M(wx, wy);
      g.fillStyle = l.k === "g" ? "#ffd76a" : l.k === "p" ? "#7ff0a0" : RAR_COL[l.rar ?? 0];
      g.beginPath();
      g.arc(q[0], q[1], l.k === "i" ? 2.1 : 1.5, 0, TAU);
      g.fill();
    }
    for (const e of view.ents || []) {
      if (e.k !== "m")
        continue;
      const wx = e.rx ?? e.x, wy = e.ry ?? e.y;
      if (wx === undefined)
        continue;
      const q = M(wx, wy);
      if (e.ty === "gloamroot") {
        const pr = 6.4 + Math.sin(t * 3.4) * 0.9;
        g.save();
        g.shadowColor = "#9be86a";
        g.shadowBlur = 8;
        g.fillStyle = e.en ? "#ff8a4a" : "#b6ff8a";
        starPath(g, q[0], q[1], pr, 5, 0.46);
        g.fill();
        g.restore();
      } else if (e.ty === "blight_bloom") {
        g.fillStyle = "#8be36a";
        g.beginPath();
        g.arc(q[0], q[1], 2.3, 0, TAU);
        g.fill();
      } else if (e.el) {
        g.fillStyle = "rgba(8,8,10,0.8)";
        g.beginPath();
        g.arc(q[0], q[1], 3.4, 0, TAU);
        g.fill();
        g.fillStyle = "#ffd76a";
        g.beginPath();
        g.arc(q[0], q[1], 2.5, 0, TAU);
        g.fill();
      } else {
        g.fillStyle = "rgba(8,8,10,0.55)";
        g.beginPath();
        g.arc(q[0], q[1], 2.5, 0, TAU);
        g.fill();
        g.fillStyle = "#ff6a5e";
        g.beginPath();
        g.arc(q[0], q[1], 1.8, 0, TAU);
        g.fill();
      }
    }
    const party = view.party || [];
    const inParty = (id) => party.some((x) => (x && typeof x === "object" ? x.cid || x.id : x) === id);
    for (const e of view.ents || []) {
      if (e.k !== "p" || e.isSelf)
        continue;
      const wx = e.rx ?? e.x, wy = e.ry ?? e.y;
      if (wx === undefined)
        continue;
      const q = M(wx, wy), isP = inParty(e.id);
      g.fillStyle = "rgba(8,8,10,0.7)";
      g.beginPath();
      g.arc(q[0], q[1], isP ? 3.1 : 2.2, 0, TAU);
      g.fill();
      g.fillStyle = isP ? "#66e07e" : "rgba(240,236,224,0.72)";
      g.beginPath();
      g.arc(q[0], q[1], isP ? 2.1 : 1.4, 0, TAU);
      g.fill();
    }
    const me = view.me;
    if (me && me.x !== undefined) {
      const q = M(me.rx ?? me.x, me.ry ?? me.y);
      const d = me.d ?? 0, fx = Math.cos(d), fy = Math.sin(d);
      const ux = (fx - fy) * AX, uy = (fx + fy) * AY, ul = Math.hypot(ux, uy) || 1;
      g.save();
      g.translate(q[0], q[1]);
      g.fillStyle = "rgba(255,210,120,0.18)";
      g.beginPath();
      g.arc(0, 0, 8 + Math.sin(t * 3) * 1.2, 0, TAU);
      g.fill();
      g.rotate(Math.atan2(uy / ul, ux / ul));
      g.fillStyle = "rgba(8,8,10,0.85)";
      g.beginPath();
      g.moveTo(6.4, 0);
      g.lineTo(-4.6, 4.6);
      g.lineTo(-2, 0);
      g.lineTo(-4.6, -4.6);
      g.closePath();
      g.fill();
      g.fillStyle = "#ffe08a";
      g.beginPath();
      g.moveTo(4.4, 0);
      g.lineTo(-3, 3);
      g.lineTo(-1.2, 0);
      g.lineTo(-3, -3);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.restore();
  }
  titleView(rawView) {
    if (this.zoneId !== "town")
      this.buildZone("town");
    const t = this.time, bw = rawView.w || this.w, bh = rawView.h || this.h;
    const HEROES = [
      { id: "film-warden", n: "Ser Aldric", cl: "warden", lv: 9, vis: ["greatsword", 3, "plate", 3, "helm", 2, "cape", 3], cx: 690, cy: 585, rx: 150, ry: 92, sp: 0.17, ph: 0.4 },
      { id: "film-mage", n: "Mirelle", cl: "embercaller", lv: 8, vis: ["sunstaff", 4, "robe", 3, "hood", 3, "", 0], cx: 660, cy: 540, rx: 120, ry: 74, sp: -0.21, ph: 2.3 },
      { id: "film-rogue", n: "Kael", cl: "nightblade", lv: 8, vis: ["nightfang", 4, "leather", 3, "mask", 3, "cloak", 3], cx: 720, cy: 560, rx: 172, ry: 104, sp: 0.145, ph: 4.1 }
    ];
    const ents = [];
    for (const h of HEROES) {
      const a = h.ph + t * h.sp;
      const x = h.cx + Math.cos(a) * h.rx + Math.sin(a * 2.3 + h.ph) * 12;
      const y = h.cy + Math.sin(a) * h.ry + Math.cos(a * 1.7 + h.ph) * 8;
      const dx = -Math.sin(a) * h.rx + Math.cos(a * 2.3 + h.ph) * 12 * 2.3;
      const dy = Math.cos(a) * h.ry - Math.sin(a * 1.7 + h.ph) * 8 * 1.7;
      const dir = h.sp < 0 ? -1 : 1;
      ents.push({
        k: "p",
        id: h.id,
        n: h.n,
        cl: h.cl,
        lv: h.lv,
        vis: h.vis,
        film: true,
        isSelf: false,
        x,
        y,
        rx: x,
        ry: y,
        d: Math.atan2(dy * dir, dx * dir),
        st: "mv",
        moving: true,
        walk: t * Math.abs(h.sp) * 7.4 + h.ph * 3,
        hp: 100,
        mhp: 100,
        inv: false,
        casting: false,
        bf: []
      });
    }
    ents.push({ k: "npc", id: "brann", role: "vendor", x: 855, y: 560, rx: 855, ry: 560 });
    ents.push({ k: "npc", id: "elowen", role: "healer", x: 505, y: 690, rx: 505, ry: 690 });
    ents.push({ k: "npc", id: "mira", role: "lore", x: 770, y: 400, rx: 770, ry: 400 });
    const zoom = clamp(Math.min(bw / 1850, bh / 1080), 0.82, 1.25) * (1.02 + 0.04 * Math.sin(t * 0.07));
    const cam = { x: 690 + Math.sin(t * 0.085) * 46, y: 548 + Math.cos(t * 0.064) * 26, zoom };
    if (this._titleFxT === undefined)
      this._titleFxT = 1.2;
    this._titleFxT -= this.dt || 0.016;
    if (this._titleFxT <= 0) {
      this._titleFxT = 3.4 + hashNum(t * 7.3) * 2.2;
      const hero = HEROES[Math.floor(hashNum(t * 13.1) * HEROES.length) % HEROES.length];
      const he = ents.find((e) => e.id === hero.id);
      if (he) {
        if (hero.cl === "embercaller") {
          this.addFx({ ty: "buff", x: he.x, y: he.y, col: "#ffb060", r: 90 });
          this.addParticles(he.x, he.y, 10, { col: ["#ffb060", "#ffe6b0", "#ff7a3a"], spMin: 10, spMax: 46, vy: -46, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 1.4, sizeMax: 2.8, kind: "sparkle", grav: -26 });
        } else if (hero.cl === "warden") {
          this.addFx({ ty: "ring", x: he.x, y: he.y, col: "#ffe0a0", r: 80 });
        } else {
          this.addFx({ ty: "buff", x: he.x, y: he.y, col: "#7ff0d0", r: 70 });
          this.addParticles(he.x, he.y, 8, { col: ["#7ff0d0", "#d9fff6"], spMin: 14, spMax: 60, vy: -36, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 1.2, sizeMax: 2.6, kind: "sparkle", grav: -20 });
        }
      }
    }
    return { title: true, cam, me: null, ents, loot: [], projs: [], tels: [], pools: [], hover: null, party: [], zoneId: "town" };
  }
}

// client/src/audio.js
var midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
var clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));
var SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10]
};
var CHORD_Q = {
  maj: [0, 4, 7, 12, 16],
  min: [0, 3, 7, 12, 15],
  maj7: [0, 4, 7, 11, 14],
  min7: [0, 3, 7, 10, 14],
  sus: [0, 5, 7, 12, 17]
};
var TRACKS = {
  town: {
    bpm: 84,
    root: 50,
    scale: "mixo",
    prog: [[0, "maj"], [7, "maj"], [9, "min7"], [5, "maj"]],
    pad: { gain: 0.42, cutoff: 1150, type: "triangle", oct: 0, bright: 0.2 },
    sub: 0.22,
    bassPat: [0, 0, 7, 0, 5, 0, 7, 4],
    arp: 0.34,
    arpPat: [0, 2, 4, 2, 1, 3, 5, 4, 2, 4, 3, 1, 0, 2, 4, 6],
    arpOct: 24,
    lead: 0.24,
    leadStyle: "flute",
    drum: "soft",
    drumGain: 0.22,
    bell: 0.16,
    amb: "town"
  },
  mirefen: {
    bpm: 72,
    root: 48,
    scale: "minor",
    prog: [[0, "min"], [8, "maj"], [3, "maj"], [10, "maj"]],
    pad: { gain: 0.46, cutoff: 760, type: "sawtooth", oct: 0, bright: 0.1 },
    sub: 0.34,
    bassPat: [0, -1, 0, 7, -1, 0, -1, 5],
    arp: 0.22,
    arpPat: [-1, -1, 2, -1, 4, -1, 0, 3, -1, 5, -1, 2, -1, -1, 4, -1],
    arpOct: 24,
    lead: 0.16,
    leadStyle: "glass",
    drum: "none",
    drumGain: 0.08,
    bell: 0.2,
    amb: "mirefen"
  },
  wolds: {
    bpm: 94,
    root: 52,
    scale: "minor",
    prog: [[0, "min"], [8, "maj"], [10, "maj"], [7, "maj"]],
    pad: { gain: 0.4, cutoff: 1050, type: "sawtooth", oct: 0, bright: 0.12 },
    sub: 0.28,
    bassPat: [0, 0, 0, 7, 0, 0, 5, 7],
    arp: 0.32,
    arpPat: [0, 2, 1, 4, 2, 5, 3, 4, 0, 2, 4, 6, 5, 4, 2, 1],
    arpOct: 12,
    lead: 0.24,
    leadStyle: "horn",
    drum: "war",
    drumGain: 0.3,
    bell: 0.1,
    amb: "wolds"
  },
  reach: {
    bpm: 106,
    root: 45,
    scale: "minor",
    prog: [[0, "min"], [8, "maj"], [5, "min"], [7, "maj"]],
    pad: { gain: 0.36, cutoff: 1300, type: "sawtooth", oct: 0, bright: 0.16 },
    sub: 0.32,
    bassPat: [0, 0, 0, 0, 0, 0, 7, 5],
    arp: 0.28,
    arpPat: [0, 0, 3, 0, 4, 0, 3, 2, 0, 0, 5, 4, 3, 2, 0, 1],
    arpOct: 12,
    lead: 0.2,
    leadStyle: "horn",
    drum: "drive",
    drumGain: 0.34,
    bell: 0.06,
    amb: "reach"
  },
  sanctum: {
    bpm: 68,
    root: 48,
    scale: "minor",
    prog: [[0, "min"], [8, "maj"], [7, "maj"], [10, "maj"]],
    pad: { gain: 0.55, cutoff: 860, type: "sawtooth", oct: -12, bright: 0.12 },
    sub: 0.42,
    bassPat: [0, -1, -1, -1, 0, -1, 7, -1],
    arp: 0.12,
    arpPat: [-1, -1, -1, 4, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, 5, -1],
    arpOct: 24,
    lead: 0.26,
    leadStyle: "choir",
    drum: "doom",
    drumGain: 0.3,
    bell: 0.26,
    amb: "sanctum"
  }
};
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.masterVol = 0.85;
    this.zone = "town";
    this.pendingZone = null;
    this.track = TRACKS.town;
    this.combat = 0;
    this.combatTarget = 0;
    this.boss = 0;
    this.film = false;
    this.reverb = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambGain = null;
    this.uiGain = null;
    this.noise = null;
    this.nextStep = 0;
    this.step = 0;
    this.timer = null;
    this.zoneFadeAt = 0;
    this.ambNodes = [];
    this.nextAmb = 0;
    this.throttle = new Map;
    this.rngState = 12345;
    this.chatT = 0;
  }
  rng() {
    this.rngState = this.rngState * 1664525 + 1013904223 >>> 0;
    return this.rngState / 4294967296;
  }
  async unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC)
          return;
        this.ctx = new AC({ latencyHint: "interactive" });
        this.buildGraph();
        this.ready = true;
        this.applyMute();
        this.switchZone(this.zone, true);
        this.nextStep = this.ctx.currentTime + 0.08;
        this.timer = setInterval(() => this.tick(), 25);
      }
      if (this.ctx.state === "suspended")
        await this.ctx.resume();
    } catch (e) {}
  }
  buildGraph() {
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.masterVol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(c.destination);
    const len = Math.floor(c.sampleRate * 2.8);
    const imp = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0;ch < 2; ch++) {
      const d = imp.getChannelData(ch);
      for (let i = 0;i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (1 - 0.3 * Math.sin(t * 18 + ch));
      }
    }
    const conv = c.createConvolver();
    conv.buffer = imp;
    const convGain = c.createGain();
    convGain.gain.value = 0.55;
    conv.connect(convGain);
    convGain.connect(this.master);
    this.reverb = conv;
    this.musicDry = c.createGain();
    this.musicDry.gain.value = 0.78;
    this.musicWet = c.createGain();
    this.musicWet.gain.value = 0.42;
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0.0001;
    this.musicGain.connect(this.musicDry);
    this.musicGain.connect(this.musicWet);
    this.musicDry.connect(this.master);
    this.musicWet.connect(conv);
    this.sfxGain = c.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    const sfxWet = c.createGain();
    sfxWet.gain.value = 0.16;
    this.sfxGain.connect(sfxWet);
    sfxWet.connect(conv);
    this.uiGain = c.createGain();
    this.uiGain.gain.value = 0.55;
    this.uiGain.connect(this.master);
    this.ambGain = c.createGain();
    this.ambGain.gain.value = 0.55;
    this.ambGain.connect(this.master);
    const ambWet = c.createGain();
    ambWet.gain.value = 0.2;
    this.ambGain.connect(ambWet);
    ambWet.connect(conv);
    const nlen = Math.floor(c.sampleRate * 2.2);
    const nb = c.createBuffer(1, nlen, c.sampleRate);
    const nd = nb.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0;i < nlen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      nd[i] = w * 0.35 + (b0 + b1 + b2) * 0.12;
    }
    this.noise = nb;
  }
  applyMute() {
    if (!this.ctx)
      return;
    const target = this.muted ? 0.0001 : this.masterVol;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }
  setMuted(m) {
    this.muted = !!m;
    this.applyMute();
  }
  setZone(zone) {
    if (zone === this.zone && !this.pendingZone)
      return;
    if (!this.ready) {
      this.zone = zone;
      return;
    }
    this.pendingZone = zone;
    this.zoneFadeAt = this.ctx.currentTime + 1.1;
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
    this.stopAmbience(0.8);
  }
  switchZone(zone, instant = false) {
    this.zone = zone;
    this.pendingZone = null;
    this.track = TRACKS[zone] || TRACKS.town;
    this.step = 0;
    this.nextStep = this.ctx.currentTime + 0.12;
    this.startAmbience();
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.75, now + 0.25, 0.8);
  }
  setCombat(level) {
    this.combatTarget = clamp2(level, 0, 1);
  }
  setBoss(phase) {
    this.boss = phase || 0;
  }
  setFilm(f) {
    this.film = !!f;
  }
  bus(name) {
    return name === "ui" ? this.uiGain : name === "amb" ? this.ambGain : name === "music" ? this.musicGain : name === "musicdry" ? this.musicDry : this.sfxGain;
  }
  tone(o) {
    const c = this.ctx;
    if (!c)
      return;
    const t = o.t ?? c.currentTime + 0.005;
    const osc = c.createOscillator();
    osc.type = o.type || "sine";
    const f0 = Math.max(15, o.f0 || 440), f1 = o.f1 !== undefined ? Math.max(15, o.f1) : null;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== null)
      osc.frequency.exponentialRampToValueAtTime(f1, t + (o.fdur || o.dur || 0.2));
    if (o.detune)
      osc.detune.value = o.detune;
    const g = c.createGain();
    const dur = o.dur || 0.2, atk = o.attack ?? 0.005, gain = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    if (o.hold)
      g.gain.setValueAtTime(gain, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter();
      f.type = o.filter;
      f.frequency.setValueAtTime(o.cutoff || 1200, t);
      f.Q.value = o.q || 0.7;
      if (o.cutoff1)
        f.frequency.exponentialRampToValueAtTime(o.cutoff1, t + dur);
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    let out = g;
    if (o.pan) {
      const p = c.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      out = p;
    }
    out.connect(this.bus(o.bus));
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
  noiseHit(o) {
    const c = this.ctx;
    if (!c)
      return;
    const t = o.t ?? c.currentTime + 0.005;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter();
    f.type = o.type || "bandpass";
    f.frequency.setValueAtTime(Math.max(40, o.f0 || 1200), t);
    if (o.f1)
      f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t + (o.fdur || o.dur || 0.2));
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    const dur = o.dur || 0.2, atk = o.attack ?? 0.004, gain = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    if (o.hold)
      g.gain.setValueAtTime(gain, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    let out = g;
    if (o.pan) {
      const p = c.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      out = p;
    }
    src.connect(f);
    f.connect(g);
    out.connect(this.bus(o.bus || "sfx"));
    src.start(t, this.rng() * 1.5);
    src.stop(t + dur + 0.05);
  }
  bell(freq, t, dur, gain, bus = "music", pan = 0) {
    const ratios = [1, 2.76, 5.4], amps = [1, 0.32, 0.12];
    for (let i = 0;i < ratios.length; i++) {
      this.tone({ t, type: "sine", f0: freq * ratios[i], dur: dur * (i === 0 ? 1 : 0.55), gain: gain * amps[i], attack: 0.004, bus, pan });
    }
  }
  pluck(freq, t, dur, gain, bus = "music", type = "triangle", pan = 0) {
    this.tone({ t, type, f0: freq, dur, gain, attack: 0.004, bus, pan, filter: "lowpass", cutoff: Math.min(5200, freq * 6), cutoff1: Math.min(1400, freq * 2) });
    this.tone({ t, type: "sine", f0: freq * 2, dur: dur * 0.5, gain: gain * 0.25, attack: 0.003, bus, pan });
  }
  flute(freq, t, dur, gain, bus = "music", pan = 0) {
    const c = this.ctx;
    this.tone({ t, type: "sine", f0: freq, dur, gain, attack: 0.07, hold: Math.max(0.01, dur - 0.16), bus, pan });
    this.tone({ t, type: "triangle", f0: freq * 2, dur, gain: gain * 0.16, attack: 0.09, hold: Math.max(0.01, dur - 0.18), bus, pan });
    this.noiseHit({ t, dur: Math.min(dur, 0.3), gain: gain * 0.12, type: "bandpass", f0: freq * 2.2, q: 1.4, bus, attack: 0.04 });
  }
  horn(freq, t, dur, gain, bus = "music", pan = 0, bright = 0.3) {
    const cut = 400 + bright * 1400;
    this.tone({ t, type: "sawtooth", f0: freq, dur, gain: gain * 0.55, attack: 0.09, hold: Math.max(0.01, dur - 0.22), bus, pan, filter: "lowpass", cutoff: cut * 0.6, cutoff1: cut, q: 1.2 });
    this.tone({ t, type: "sawtooth", f0: freq * 1.004, dur, gain: gain * 0.35, attack: 0.12, hold: Math.max(0.01, dur - 0.24), bus, pan, detune: 5, filter: "lowpass", cutoff: cut * 0.5, cutoff1: cut * 0.9, q: 0.8 });
    this.tone({ t, type: "triangle", f0: freq * 0.5, dur, gain: gain * 0.3, attack: 0.1, hold: Math.max(0.01, dur - 0.2), bus, pan });
  }
  padChord(freqs, t, dur, gain, cutoff = 1000, type = "sawtooth", pan = 0, bus = "music") {
    for (const f of freqs) {
      this.tone({ t, type, f0: f, dur, gain: gain / Math.sqrt(freqs.length), attack: Math.min(1.2, dur * 0.35), hold: Math.max(0.05, dur * 0.3), bus, pan, filter: "lowpass", cutoff: cutoff * 0.7, cutoff1: cutoff, q: 0.8, detune: -4 });
      this.tone({ t, type, f0: f * 1.003, dur, gain: gain * 0.55 / Math.sqrt(freqs.length), attack: Math.min(1.4, dur * 0.4), hold: Math.max(0.05, dur * 0.25), bus, pan, filter: "lowpass", cutoff: cutoff * 0.6, cutoff1: cutoff * 0.95, q: 0.6, detune: 5 });
    }
  }
  drum(kind, t, gain = 0.3, bus = "music") {
    if (kind === "kick" || kind === "taiko" || kind === "tom") {
      const f0 = kind === "kick" ? 130 : kind === "taiko" ? 92 : 165;
      const f1 = kind === "kick" ? 44 : kind === "taiko" ? 42 : 84;
      const dur = kind === "kick" ? 0.26 : 0.42;
      this.tone({ t, type: "sine", f0, f1, dur, gain, attack: 0.003, bus });
      if (kind !== "kick")
        this.noiseHit({ t, dur: dur * 0.5, gain: gain * 0.4, type: "lowpass", f0: 380, f1: 120, q: 0.8, bus });
    } else if (kind === "frame") {
      this.tone({ t, type: "sine", f0: 108, f1: 72, dur: 0.22, gain: gain * 0.9, attack: 0.003, bus });
      this.noiseHit({ t, dur: 0.12, gain: gain * 0.55, type: "bandpass", f0: 420, f1: 190, q: 1.1, bus });
    } else if (kind === "shaker") {
      this.noiseHit({ t, dur: 0.075, gain: gain * 0.4, type: "highpass", f0: 5200, q: 0.7, bus, rate: 1.2 });
    } else if (kind === "hat") {
      this.noiseHit({ t, dur: 0.045, gain: gain * 0.34, type: "highpass", f0: 7600, q: 0.6, bus });
    } else if (kind === "gong") {
      this.tone({ t, type: "sine", f0: 82, f1: 68, dur: 3.2, gain, attack: 0.02, bus });
      this.tone({ t, type: "sine", f0: 131, dur: 2.6, gain: gain * 0.4, attack: 0.02, bus });
      this.tone({ t, type: "sine", f0: 197, dur: 2, gain: gain * 0.24, attack: 0.02, bus });
      this.noiseHit({ t, dur: 1.6, gain: gain * 0.35, type: "bandpass", f0: 900, f1: 240, q: 0.7, bus });
    }
  }
  chordNotes(rootMidi, offset, quality, octShift = 0) {
    const q = CHORD_Q[quality] || CHORD_Q.maj;
    return q.map((iv) => midi(rootMidi + offset + iv + octShift));
  }
  tick() {
    if (!this.ready || !this.ctx)
      return;
    const c = this.ctx;
    if (c.state !== "running")
      return;
    const now = c.currentTime;
    this.combat += (this.combatTarget - this.combat) * 0.08;
    if (this.pendingZone && now >= this.zoneFadeAt) {
      this.switchZone(this.pendingZone);
    }
    const tr = this.track;
    const spb = 60 / tr.bpm;
    const stepDur = spb / 4;
    let guard = 0;
    while (this.nextStep < now + 0.14 && guard++ < 16) {
      this.scheduleStep(this.step, this.nextStep, stepDur);
      this.nextStep += stepDur;
      this.step++;
    }
    if (now >= this.nextAmb) {
      this.ambEvent(now);
      const base = { town: 2.6, mirefen: 2, wolds: 2.8, reach: 2.2, sanctum: 3.4 }[tr.amb] || 2.5;
      this.nextAmb = now + base * (0.5 + this.rng());
    }
  }
  scheduleStep(step, t, stepDur) {
    const tr = this.track;
    const rng = () => this.rng();
    const bar = Math.floor(step / 16);
    const s16 = step % 16;
    const beat = s16 / 4;
    const prog = tr.prog[bar % tr.prog.length];
    const [off, qual] = prog;
    const barDur = stepDur * 16;
    const rootM = tr.root;
    if (s16 === 0) {
      const notes = this.chordNotes(rootM, off, qual, tr.pad.oct);
      this.padChord(notes, t, barDur * 1.06, tr.pad.gain, tr.pad.cutoff, tr.pad.type);
      if (tr.sub > 0) {
        this.tone({ t, type: "sine", f0: midi(rootM - 12 + off), dur: barDur * 0.95, gain: tr.sub * 0.55, attack: 0.05, hold: barDur * 0.55, bus: "music" });
        this.tone({ t, type: "triangle", f0: midi(rootM + off), dur: barDur * 0.85, gain: tr.sub * 0.22, attack: 0.08, hold: barDur * 0.45, bus: "music", filter: "lowpass", cutoff: 320 });
      }
    }
    if (tr.bassPat && s16 % 2 === 0) {
      const bi = Math.floor(s16 / 2) % tr.bassPat.length;
      const bv = tr.bassPat[bi];
      if (bv >= 0 && rng() > 0.08) {
        const f = midi(rootM - 12 + off + bv);
        const dur = stepDur * (tr.amb === "reach" ? 1.2 : 2.4);
        this.pluck(f, t, dur, (tr.sub * 0.55 + 0.08) * (bi % 2 === 0 ? 1 : 0.72), "music", "triangle", -0.1);
        if (tr.amb === "reach" || tr.amb === "sanctum")
          this.tone({ t, type: "sawtooth", f0: f, dur: dur * 0.8, gain: tr.sub * 0.18, attack: 0.005, bus: "music", filter: "lowpass", cutoff: 520, q: 1.2 });
      }
    }
    if (tr.arp > 0) {
      const pat = tr.arpPat;
      const v = pat[s16 % pat.length];
      if (v >= 0) {
        const scale = SCALES[tr.scale] || SCALES.minor;
        const deg = v;
        const oct = Math.floor(deg / scale.length);
        const semi = scale[(deg % scale.length + scale.length) % scale.length];
        const shift = tr.arpOct === 12 ? 12 : 24;
        const f = midi(rootM + off + semi + shift + oct * 12);
        const accent = s16 % 4 === 0 ? 1 : 0.7;
        const pg = tr.arp * accent * (0.85 + rng() * 0.3);
        this.pluck(f, t, stepDur * 2.4, pg, "music", tr.amb === "reach" ? "sawtooth" : "triangle", (rng() - 0.5) * 0.5);
        if (tr.amb === "town" && rng() < 0.3)
          this.bell(f * 2, t + stepDur * 0.5, 1.2, tr.arp * 0.25, "music", 0.3);
      }
    }
    if (tr.lead > 0) {
      if (s16 === 0 && bar % 2 === 0)
        this.leadPhrase(bar, t, stepDur, barDur);
    }
    if (tr.bell > 0) {
      if (s16 === 0 && bar % 4 === 0) {
        const scale = SCALES[tr.scale] || SCALES.minor;
        const f = midi(rootM + off + scale[4] + 24);
        this.bell(f, t + stepDur * 2, 3.6, tr.bell, "music", 0.35);
      }
      if (tr.amb === "mirefen" && s16 === 8 && rng() < 0.5) {
        const scale = SCALES[tr.scale];
        this.bell(midi(rootM + off + scale[Math.floor(rng() * 7)] + 24), t, 2.4, tr.bell * 0.55, "music", -0.4);
      }
    }
    const dg = tr.drumGain;
    if (tr.drum === "soft") {
      if (s16 === 0 || s16 === 10)
        this.drum("frame", t, dg * 0.7);
      if (s16 % 2 === 0)
        this.drum("shaker", t, dg * 0.35);
    } else if (tr.drum === "war") {
      if (s16 === 0 || s16 === 6 || s16 === 10)
        this.drum("frame", t, dg);
      if (s16 === 8)
        this.drum("tom", t, dg * 0.8);
      if (s16 % 2 === 0)
        this.drum("shaker", t, dg * 0.42);
      if (s16 === 14 && bar % 2 === 1)
        this.drum("tom", t, dg * 0.6);
    } else if (tr.drum === "drive") {
      if (s16 % 4 === 0)
        this.drum("kick", t, dg * 0.95);
      if (s16 === 4 || s16 === 12)
        this.drum("taiko", t, dg * 0.7);
      if (s16 % 2 === 1)
        this.drum("hat", t, dg * 0.42);
      if (s16 === 10 || s16 === 15)
        this.drum("tom", t, dg * 0.55);
    } else if (tr.drum === "doom") {
      if (s16 === 0)
        this.drum("taiko", t, dg);
      if (s16 === 8 && bar % 2 === 0)
        this.drum("frame", t, dg * 0.6);
      if (this.boss && s16 === 12)
        this.drum("kick", t, dg * 0.6);
    }
    if (this.combat > 0.08)
      this.scheduleCombat(s16, t, stepDur, off, bar);
    if (this.boss && tr.amb === "sanctum")
      this.scheduleBoss(s16, t, stepDur, bar);
  }
  leadPhrase(bar, t, stepDur, barDur) {
    const tr = this.track;
    const scale = SCALES[tr.scale] || SCALES.minor;
    const prog = tr.prog[(bar + 2) % tr.prog.length];
    const [off] = prog;
    const ph = bar / 2 % 4;
    const motifs = [
      [[0, 4, 4], [1, 3, 4], [2, 3, 6], [4, 2, 8]],
      [[4, 3, 2], [3, 4, 4], [2, 6, 6], [1, 3, 4]],
      [[2, 4, 4], [4, 3, 6], [3, 3, 4], [1, 4, 8]],
      [[0, 3, 2], [2, 4, 4], [4, 3, 6], [3, 2, 8]]
    ];
    const motif = motifs[Math.floor(ph) % motifs.length];
    let pos = 0;
    for (const [deg, len, wait] of motif) {
      if (pos >= 16)
        break;
      const semi = scale[deg % scale.length] + 12 * (Math.floor(deg / scale.length) + 1);
      const f = midi(tr.root + off + semi);
      const when = t + pos * stepDur;
      const dur = len * stepDur;
      const g = tr.lead * (0.85 + this.rng() * 0.25);
      if (tr.leadStyle === "flute")
        this.flute(f, when, dur * 1.25, g, "music", 0.15);
      else if (tr.leadStyle === "horn")
        this.horn(f, when, dur * 1.1, g, "music", -0.15, 0.3);
      else if (tr.leadStyle === "glass")
        this.bell(f, when, dur * 2.2, g * 0.9, "music", -0.2);
      else if (tr.leadStyle === "choir") {
        this.tone({ t: when, type: "sine", f0: f, dur: dur * 1.5, gain: g * 0.7, attack: Math.min(0.6, dur * 0.4), hold: dur * 0.6, bus: "music", pan: 0.2 });
        this.tone({ t: when, type: "triangle", f0: f * 0.5, dur: dur * 1.5, gain: g * 0.35, attack: Math.min(0.7, dur * 0.4), bus: "music" });
      }
      pos += wait;
    }
  }
  scheduleCombat(s16, t, stepDur, off, bar) {
    const tr = this.track;
    const inten = this.combat;
    const dg = 0.3 * inten;
    if (s16 % 2 === 0) {
      const rootM = tr.root - 12 + off;
      this.tone({ t, type: "sawtooth", f0: midi(rootM + (s16 % 4 === 0 ? 0 : 7)), dur: stepDur * 1.5, gain: 0.14 * inten, attack: 0.006, bus: "music", filter: "lowpass", cutoff: 320, cutoff1: 160, q: 2 });
    }
    if (s16 % 4 === 0)
      this.drum("kick", t, dg);
    if (s16 % 4 === 2)
      this.drum("shaker", t, dg * 0.8);
    if (s16 === 6 || s16 === 11 || s16 === 14)
      this.drum("tom", t, dg * 0.62);
    if (s16 === 8 && bar % 2 === 1)
      this.drum("taiko", t, dg * 0.8);
    if (s16 === 4 || s16 === 12) {
      const f = midi(tr.root + off + 12 + 7);
      this.tone({ t, type: "sawtooth", f0: f, f1: f * 1.01, dur: stepDur * 2.2, gain: 0.08 * inten, attack: 0.015, bus: "music", filter: "lowpass", cutoff: 1700, q: 1.4 });
      this.tone({ t, type: "sawtooth", f0: f * 1.06, dur: stepDur * 2, gain: 0.05 * inten, attack: 0.02, bus: "music", filter: "lowpass", cutoff: 1500, q: 1.2 });
    }
  }
  scheduleBoss(s16, t, stepDur, bar) {
    const tr = this.track;
    const ph = this.boss;
    if (s16 % 4 === 0)
      this.drum("kick", t, ph >= 3 ? 0.4 : 0.3);
    if (ph >= 2) {
      if (s16 === 0) {
        const f = midi(tr.root + 12 + 1);
        this.tone({ t, type: "sawtooth", f0: f * 0.5, dur: stepDur * 14, gain: 0.16, attack: 0.5, hold: stepDur * 8, bus: "music", filter: "lowpass", cutoff: 600, q: 1.5 });
        this.tone({ t, type: "sine", f0: f, dur: stepDur * 14, gain: 0.1, attack: 0.6, hold: stepDur * 8, bus: "music" });
      }
    }
    if (ph >= 3) {
      if (s16 % 2 === 1)
        this.drum("shaker", t, 0.24);
      if (s16 === 6 || s16 === 13)
        this.drum("taiko", t, 0.3);
      if (s16 === 0 && bar % 2 === 0)
        this.bell(midi(tr.root + 24 + 1), t, 2.8, 0.2, "music", -0.3);
    }
  }
  startAmbience() {
    const c = this.ctx;
    if (!c)
      return;
    const tr = this.track;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    const g = c.createGain();
    const bedCfg = {
      town: { type: "lowpass", freq: 340, gain: 0.1, q: 0.5 },
      mirefen: { type: "bandpass", freq: 260, gain: 0.14, q: 0.6 },
      wolds: { type: "bandpass", freq: 520, gain: 0.18, q: 0.5 },
      reach: { type: "lowpass", freq: 130, gain: 0.24, q: 0.6 },
      sanctum: { type: "bandpass", freq: 170, gain: 0.16, q: 0.7 }
    }[tr.amb] || { type: "lowpass", freq: 400, gain: 0.1, q: 0.5 };
    f.type = bedCfg.type;
    f.frequency.value = bedCfg.freq;
    f.Q.value = bedCfg.q;
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(bedCfg.gain, c.currentTime + 0.3, 0.9);
    src.connect(f);
    f.connect(g);
    g.connect(this.ambGain);
    src.start();
    const lfo = c.createOscillator();
    lfo.frequency.value = tr.amb === "reach" || tr.amb === "town" ? 0.09 : 0.16;
    const lg = c.createGain();
    lg.gain.value = bedCfg.freq * 0.35;
    lfo.connect(lg);
    lg.connect(f.frequency);
    lfo.start();
    this.ambNodes.push({ src, g, lfo });
  }
  stopAmbience(fade = 0.6) {
    const c = this.ctx;
    if (!c)
      return;
    for (const n of this.ambNodes) {
      try {
        n.g.gain.cancelScheduledValues(c.currentTime);
        n.g.gain.setTargetAtTime(0.0001, c.currentTime, fade / 3);
        n.src.stop(c.currentTime + fade + 0.2);
        n.lfo.stop(c.currentTime + fade + 0.2);
      } catch {}
    }
    this.ambNodes = [];
  }
  ambEvent(t) {
    const amb = this.track.amb;
    const r = this.rng();
    if (amb === "town") {
      if (r < 0.45) {
        this.noiseHit({ t, dur: 1.1, gain: 0.04, type: "bandpass", f0: 480 + this.rng() * 220, q: 2.2, bus: "amb", attack: 0.25 });
      } else if (r < 0.8) {
        for (let i = 0;i < 4; i++)
          this.noiseHit({ t: t + i * 0.07 + this.rng() * 0.04, dur: 0.03, gain: 0.07, type: "highpass", f0: 2400, q: 0.8, bus: "amb" });
      } else {
        this.bell(midi(74 + Math.floor(this.rng() * 3) * 2), t, 1.6, 0.045, "amb", 0.5);
      }
    } else if (amb === "mirefen") {
      if (r < 0.55) {
        const base = 150 + this.rng() * 130;
        for (let i = 0;i < 3; i++)
          this.tone({ t: t + i * 0.13, type: "sawtooth", f0: base, f1: base * 1.35, dur: 0.09, gain: 0.05, attack: 0.01, bus: "amb", filter: "bandpass", cutoff: base * 1.8, q: 4, pan: (this.rng() - 0.5) * 1.2 });
      } else if (r < 0.82) {
        this.tone({ t, type: "sine", f0: 620 + this.rng() * 500, f1: 1300 + this.rng() * 400, dur: 0.09, gain: 0.04, attack: 0.004, bus: "amb", pan: this.rng() - 0.5 });
      } else {
        this.tone({ t, type: "sawtooth", f0: midi(36), dur: 3.2, gain: 0.05, attack: 1.4, hold: 0.6, bus: "amb", filter: "lowpass", cutoff: 180, q: 1.5 });
      }
    } else if (amb === "wolds") {
      if (r < 0.5) {
        this.noiseHit({ t, dur: 1.8, gain: 0.11, type: "bandpass", f0: 380, f1: 760, q: 1.6, bus: "amb", attack: 0.7 });
      } else if (r < 0.78) {
        for (let i = 0;i < 5; i++)
          this.noiseHit({ t: t + i * 0.05, dur: 0.03, gain: 0.055, type: "highpass", f0: 3200, bus: "amb" });
      } else {
        this.tone({ t, type: "sawtooth", f0: 1500, f1: 900, dur: 0.5, gain: 0.025, attack: 0.04, bus: "amb", filter: "bandpass", cutoff: 1600, q: 5, pan: 0.6 });
      }
    } else if (amb === "reach") {
      if (r < 0.48) {
        this.tone({ t, type: "sine", f0: 46, f1: 32, dur: 2.2, gain: 0.12, attack: 0.5, hold: 0.5, bus: "amb" });
        this.noiseHit({ t, dur: 2, gain: 0.06, type: "lowpass", f0: 160, q: 0.7, bus: "amb", attack: 0.6 });
      } else if (r < 0.8) {
        this.noiseHit({ t, dur: 0.4, gain: 0.08, type: "bandpass", f0: 700, f1: 240, q: 0.7, bus: "amb" });
      } else {
        for (let i = 0;i < 6; i++)
          this.noiseHit({ t: t + i * 0.045, dur: 0.025, gain: 0.07, type: "highpass", f0: 2600, bus: "amb" });
      }
    } else if (amb === "sanctum") {
      if (r < 0.45) {
        this.noiseHit({ t, dur: 1.4, gain: 0.06, type: "bandpass", f0: 900 + this.rng() * 600, f1: 500, q: 5, bus: "amb", attack: 0.5, pan: this.rng() - 0.5 });
      } else if (r < 0.75) {
        this.bell(midi(72 + Math.floor(this.rng() * 3) * 3), t, 3, 0.055, "amb", (this.rng() - 0.5) * 1.2);
      } else {
        this.tone({ t, type: "sawtooth", f0: midi(31), dur: 3.4, gain: 0.07, attack: 1.2, hold: 1, bus: "amb", filter: "lowpass", cutoff: 150, q: 2 });
      }
    }
  }
  sfx(name, opts = {}) {
    const c = this.ctx;
    if (!c || c.state !== "running" || this.muted)
      return;
    const now = c.currentTime;
    const gap = name === "uiHover" ? 30 : name === "hit" ? 35 : 45;
    const last = this.throttle.get(name) || 0;
    if (now - last < gap / 1000)
      return;
    this.throttle.set(name, now);
    const g = clamp2((opts.gain ?? 1) * (opts.vol ?? 1), 0, 2.5);
    if (g <= 0.01)
      return;
    let t = now + 0.005;
    if (opts.delay)
      t += opts.delay;
    const pan = opts.pan || 0;
    const S = (o) => o.t = t;
    switch (name) {
      case "cleave":
        this.noiseHit({ t, dur: 0.2, gain: 0.36 * g, type: "bandpass", f0: 2400, f1: 600, q: 0.9, pan });
        this.tone({ t: t + 0.02, type: "sine", f0: 1500, f1: 900, dur: 0.14, gain: 0.12 * g, pan });
        break;
      case "shield_bash":
        this.tone({ t, type: "sine", f0: 150, f1: 48, dur: 0.24, gain: 0.55 * g });
        this.noiseHit({ t, dur: 0.16, gain: 0.3 * g, type: "lowpass", f0: 900, f1: 180, q: 0.8 });
        this.tone({ t, type: "square", f0: 420, f1: 300, dur: 0.14, gain: 0.1 * g, filter: "bandpass", cutoff: 700, q: 2 });
        break;
      case "whirlwind":
        this.noiseHit({ t, dur: 0.26, gain: 0.3 * g, type: "bandpass", f0: 500, f1: 1900, q: 1.2, pan });
        this.noiseHit({ t: t + 0.13, dur: 0.3, gain: 0.3 * g, type: "bandpass", f0: 2000, f1: 420, q: 1, pan });
        this.tone({ t, type: "sine", f0: 90, f1: 55, dur: 0.35, gain: 0.28 * g });
        break;
      case "iron_skin":
        this.bell(330, t, 0.8, 0.22 * g, "sfx");
        this.bell(495, t + 0.03, 0.6, 0.14 * g, "sfx");
        this.noiseHit({ t, dur: 0.35, gain: 0.16 * g, type: "highpass", f0: 2600, f1: 5200, q: 1, attack: 0.08 });
        break;
      case "warhorn":
        this.horn(midi(50), t, 1, 0.42 * g, "sfx", pan, 0.55);
        this.horn(midi(57), t + 0.05, 0.92, 0.28 * g, "sfx", pan, 0.5);
        this.horn(midi(62), t + 0.1, 0.82, 0.2 * g, "sfx", pan, 0.5);
        break;
      case "dawnbreaker":
        this.tone({ t, type: "sine", f0: 115, f1: 38, dur: 0.65, gain: 0.55 * g });
        this.noiseHit({ t, dur: 0.7, gain: 0.3 * g, type: "lowpass", f0: 1600, f1: 140, q: 0.8 });
        this.bell(midi(74), t + 0.02, 1.4, 0.2 * g, "sfx");
        this.bell(midi(81), t + 0.06, 1.2, 0.14 * g, "sfx");
        this.noiseHit({ t, dur: 0.4, gain: 0.12 * g, type: "highpass", f0: 3000, f1: 6000, q: 1 });
        break;
      case "ember_bolt":
      case "emberBolt":
        this.noiseHit({ t, dur: 0.12, gain: 0.26 * g, type: "bandpass", f0: 1900, f1: 650, q: 1.1, pan });
        this.tone({ t, type: "triangle", f0: 760, f1: 320, dur: 0.12, gain: 0.16 * g, pan });
        break;
      case "cinder_lance":
        this.noiseHit({ t, dur: 0.32, gain: 0.36 * g, type: "highpass", f0: 700, f1: 3400, q: 0.9, pan });
        this.tone({ t, type: "sawtooth", f0: 1900, f1: 520, dur: 0.28, gain: 0.14 * g, filter: "lowpass", cutoff: 2400, pan });
        this.tone({ t, type: "sine", f0: 130, f1: 55, dur: 0.3, gain: 0.32 * g });
        break;
      case "flame_nova":
        this.noiseHit({ t, dur: 0.4, gain: 0.4 * g, type: "lowpass", f0: 1100, f1: 160, q: 0.9 });
        this.tone({ t, type: "sine", f0: 120, f1: 40, dur: 0.4, gain: 0.45 * g });
        break;
      case "blink":
        [880, 1175, 1568].forEach((f, i) => this.bell(f, t + i * 0.035, 0.35, 0.13 * g, "sfx"));
        this.noiseHit({ t, dur: 0.2, gain: 0.14 * g, type: "highpass", f0: 500, f1: 4500, q: 1.2, attack: 0.06 });
        break;
      case "meteorCast":
        this.tone({ t, type: "sine", f0: 1500, f1: 280, dur: 0.8, gain: 0.12 * g, attack: 0.1, pan });
        this.noiseHit({ t, dur: 0.85, gain: 0.16 * g, type: "bandpass", f0: 1800, f1: 380, q: 2.5, attack: 0.1, pan });
        break;
      case "meteorHit":
      case "meteor":
        this.tone({ t, type: "sine", f0: 110, f1: 32, dur: 0.8, gain: 0.7 * g });
        this.noiseHit({ t, dur: 0.95, gain: 0.5 * g, type: "lowpass", f0: 1800, f1: 90, q: 0.8 });
        this.noiseHit({ t: t + 0.04, dur: 0.35, gain: 0.22 * g, type: "bandpass", f0: 2600, f1: 700, q: 1.4 });
        break;
      case "dawnfall":
      case "dawnfallCast":
        [523, 659, 784, 1047].forEach((f, i) => this.bell(f, t + i * 0.05, 0.9, 0.14 * g, "sfx"));
        this.noiseHit({ t, dur: 0.5, gain: 0.16 * g, type: "highpass", f0: 2600, f1: 6500, q: 0.8, attack: 0.1 });
        break;
      case "quick_cut":
      case "quickCut":
        this.noiseHit({ t, dur: 0.09, gain: 0.3 * g, type: "bandpass", f0: 3600, f1: 1400, q: 1.1, pan });
        this.tone({ t, type: "sine", f0: 2100, f1: 1500, dur: 0.07, gain: 0.08 * g, pan });
        break;
      case "venom_edge":
      case "venomEdge":
        this.noiseHit({ t, dur: 0.2, gain: 0.24 * g, type: "bandpass", f0: 1400, f1: 420, q: 3, pan });
        this.tone({ t, type: "sine", f0: 240, f1: 90, dur: 0.2, gain: 0.2 * g, pan });
        break;
      case "fan_of_knives":
      case "fanOfKnives":
        for (let i = 0;i < 3; i++)
          this.noiseHit({ t: t + i * 0.04, dur: 0.1, gain: 0.22 * g, type: "bandpass", f0: 2800 + i * 500, f1: 1200, q: 1.5, pan: pan + (i - 1) * 0.2 });
        break;
      case "shadowstep":
        this.noiseHit({ t, dur: 0.32, gain: 0.26 * g, type: "bandpass", f0: 180, f1: 1100, q: 1.5, attack: 0.06, pan });
        this.tone({ t, type: "sine", f0: 900, f1: 220, dur: 0.26, gain: 0.1 * g, pan });
        break;
      case "smoke_veil":
      case "smoke":
        this.noiseHit({ t, dur: 1, gain: 0.24 * g, type: "highpass", f0: 4000, f1: 500, q: 0.8, attack: 0.25, pan });
        this.tone({ t, type: "sine", f0: 110, f1: 70, dur: 0.8, gain: 0.16 * g, attack: 0.2, pan });
        break;
      case "nightfall":
        this.tone({ t, type: "sawtooth", f0: 70, f1: 50, dur: 0.9, gain: 0.22 * g, filter: "lowpass", cutoff: 400, attack: 0.1 });
        for (let i = 0;i < 4; i++) {
          this.noiseHit({ t: t + 0.08 + i * 0.13, dur: 0.11, gain: 0.24 * g, type: "bandpass", f0: 3000 - i * 300, f1: 1100, q: 1.2, pan });
          this.tone({ t: t + 0.08 + i * 0.13, type: "sine", f0: 1600 - i * 180, f1: 900, dur: 0.1, gain: 0.08 * g });
        }
        break;
      case "cast":
        this.tone({ t, type: "sine", f0: 700, f1: 1100, dur: 0.09, gain: 0.06 * g, pan });
        break;
      case "hit": {
        const crit = opts.crit;
        this.tone({ t, type: "sine", f0: crit ? 190 : 160, f1: 62, dur: 0.1, gain: (crit ? 0.5 : 0.32) * g, pan });
        this.noiseHit({ t, dur: 0.055, gain: (crit ? 0.3 : 0.2) * g, type: "bandpass", f0: crit ? 1900 : 950, f1: 500, q: 1, pan });
        if (crit) {
          this.tone({ t, type: "sine", f0: 2300, f1: 1700, dur: 0.14, gain: 0.14 * g, pan });
          this.tone({ t: t + 0.02, type: "triangle", f0: 320, f1: 190, dur: 0.16, gain: 0.16 * g, pan });
        }
        break;
      }
      case "playerHurt":
        this.tone({ t, type: "sine", f0: 140, f1: 60, dur: 0.15, gain: 0.45 * g });
        this.tone({ t, type: "sawtooth", f0: 250, f1: 140, dur: 0.16, gain: 0.12 * g, filter: "lowpass", cutoff: 700 });
        break;
      case "playerDie":
        [146.8, 174.6, 220, 293.7].forEach((f, i) => this.tone({ t: t + i * 0.12, type: "triangle", f0: f, dur: 1.6, gain: 0.2 * g, attack: 0.1, hold: 0.5, filter: "lowpass", cutoff: 900 }));
        this.tone({ t, type: "sine", f0: 80, f1: 36, dur: 1, gain: 0.4 * g });
        break;
      case "monsterDie":
        this.noiseHit({ t, dur: 0.26, gain: 0.26 * g, type: "lowpass", f0: 900, f1: 180, q: 0.8, pan });
        this.tone({ t, type: "triangle", f0: 280, f1: 80, dur: 0.25, gain: 0.14 * g, pan });
        break;
      case "eliteDie":
        this.noiseHit({ t, dur: 0.4, gain: 0.34 * g, type: "lowpass", f0: 1300, f1: 150, q: 0.8, pan });
        this.tone({ t, type: "sine", f0: 100, f1: 36, dur: 0.5, gain: 0.45 * g });
        this.bell(midi(76), t + 0.06, 1.2, 0.16 * g, "sfx", pan);
        break;
      case "bossRoar":
      case "enrage":
        this.tone({ t, type: "sawtooth", f0: 62, f1: 38, dur: 1.3, gain: 0.45 * g, attack: 0.08, hold: 0.3, filter: "lowpass", cutoff: 420, q: 2.5 });
        this.tone({ t: t + 0.05, type: "sawtooth", f0: 93, f1: 55, dur: 1, gain: 0.24 * g, attack: 0.1, filter: "lowpass", cutoff: 600, q: 2, detune: 14 });
        this.noiseHit({ t, dur: 1.3, gain: 0.3 * g, type: "lowpass", f0: 520, f1: 140, q: 1.2, attack: 0.1 });
        break;
      case "bossPhase":
        this.sfx("bossRoar", { gain: g * 1.1 });
        this.drum("gong", t + 0.05, 0.42 * g, "sfx");
        this.tone({ t: t + 0.1, type: "sine", f0: 115, f1: 32, dur: 1.2, gain: 0.45 * g });
        [midi(50), midi(57), midi(62)].forEach((f, i) => this.tone({ t: t + 0.2, type: "sawtooth", f0: f, dur: 1.6, gain: 0.09 * g, attack: 0.3, filter: "lowpass", cutoff: 900 }));
        break;
      case "bossDie":
        this.tone({ t, type: "sine", f0: 120, f1: 26, dur: 1.4, gain: 0.8 * g });
        this.noiseHit({ t, dur: 1.6, gain: 0.5 * g, type: "lowpass", f0: 2200, f1: 70, q: 0.8 });
        this.drum("gong", t + 0.1, 0.5 * g, "sfx");
        [midi(62), midi(66), midi(69), midi(74)].forEach((f, i) => this.bell(f, t + 0.5 + i * 0.15, 2.6, 0.16 * g, "sfx"));
        break;
      case "telegraph":
        this.tone({ t, type: "sine", f0: 96, f1: 70, dur: 0.1, gain: 0.12 * (opts.gain ?? 1), pan });
        break;
      case "wardBreak":
      case "bloomPop":
        this.noiseHit({ t, dur: 0.3, gain: 0.3 * g, type: "highpass", f0: 3000, f1: 1200, q: 1.2, pan });
        [1320, 1760, 2200].forEach((f, i) => this.tone({ t: t + i * 0.03, type: "sine", f0: f, dur: 0.3, gain: 0.12 * g, pan }));
        break;
      case "levelUp":
        [midi(62), midi(66), midi(69), midi(74), midi(78), midi(81)].forEach((f, i) => this.bell(f, t + i * 0.07, 1.5, 0.18 * g, "sfx"));
        this.padChord([midi(50), midi(57), midi(62), midi(66)], t + 0.1, 2.2, 0.24 * g, 1800, "triangle", 0, "sfx");
        this.noiseHit({ t: t + 0.2, dur: 0.8, gain: 0.1 * g, type: "highpass", f0: 4200, f1: 7600, q: 0.8, attack: 0.3 });
        break;
      case "talent":
        this.bell(midi(74), t, 1.2, 0.2 * g, "sfx");
        this.bell(midi(81), t + 0.09, 1.2, 0.16 * g, "sfx");
        this.noiseHit({ t, dur: 0.3, gain: 0.1 * g, type: "highpass", f0: 3600, q: 0.8, attack: 0.08 });
        break;
      case "potion":
        for (let i = 0;i < 3; i++)
          this.tone({ t: t + i * 0.07, type: "sine", f0: 280 + i * 75, f1: 520 + i * 80, dur: 0.08, gain: 0.16 * g });
        this.bell(midi(79), t + 0.25, 0.8, 0.1 * g, "sfx");
        break;
      case "drop": {
        const rar = opts.rar ?? 0;
        const notes = [[midi(74)], [midi(74), midi(78)], [midi(74), midi(78), midi(81)], [midi(74), midi(78), midi(81), midi(86)], [midi(62), midi(69), midi(74), midi(78), midi(86)]][Math.max(0, Math.min(4, rar))];
        notes.forEach((f, i) => this.bell(f, t + i * 0.06, rar >= 3 ? 1.6 : 0.8, (0.07 + rar * 0.028) * g, "sfx"));
        break;
      }
      case "pick":
        this.bell(midi(79), t, 0.5, 0.12 * g, "sfx");
        this.bell(midi(86), t + 0.05, 0.5, 0.09 * g, "sfx");
        this.noiseHit({ t, dur: 0.08, gain: 0.1 * g, type: "bandpass", f0: 2400, q: 1.2 });
        break;
      case "gold":
        this.tone({ t, type: "sine", f0: 2400, f1: 2900, dur: 0.08, gain: 0.08 * g, pan: pan - 0.1 });
        this.tone({ t: t + 0.05, type: "sine", f0: 3000, f1: 2600, dur: 0.09, gain: 0.07 * g, pan: pan + 0.1 });
        break;
      case "buy":
        this.tone({ t, type: "sine", f0: 1900, f1: 2300, dur: 0.07, gain: 0.1 * g });
        this.tone({ t: t + 0.06, type: "sine", f0: 2600, dur: 0.12, gain: 0.08 * g });
        this.noiseHit({ t: t + 0.04, dur: 0.1, gain: 0.12 * g, type: "lowpass", f0: 600, q: 0.8 });
        break;
      case "sell":
      case "sell_junk":
        this.tone({ t, type: "sine", f0: 2200, dur: 0.07, gain: 0.08 * g });
        this.tone({ t: t + 0.05, type: "sine", f0: 1750, dur: 0.12, gain: 0.09 * g });
        break;
      case "equip":
      case "unequip":
        this.noiseHit({ t, dur: 0.12, gain: 0.16 * g, type: "bandpass", f0: 1300, f1: 500, q: 1.4 });
        this.tone({ t: t + 0.05, type: "square", f0: 520, f1: 380, dur: 0.06, gain: 0.05 * g, filter: "lowpass", cutoff: 900 });
        break;
      case "gate":
      case "zone":
        this.noiseHit({ t, dur: 1.2, gain: 0.3 * g, type: "bandpass", f0: 300, f1: 2400, q: 1.4, attack: 0.2 });
        this.padChord([midi(62), midi(69), midi(74)], t + 0.1, 1.8, 0.24 * g, 1600, "triangle", 0, "sfx");
        [midi(74), midi(81), midi(86)].forEach((f, i) => this.bell(f, t + 0.35 + i * 0.1, 1.6, 0.12 * g, "sfx"));
        break;
      case "respawn":
        this.noiseHit({ t, dur: 0.7, gain: 0.14 * g, type: "highpass", f0: 1200, f1: 4200, q: 0.8, attack: 0.25 });
        [midi(57), midi(62), midi(69), midi(74)].forEach((f, i) => this.bell(f, t + i * 0.09, 1.4, 0.12 * g, "sfx"));
        break;
      case "victory":
        [midi(50), midi(57), midi(62), midi(66), midi(69), midi(74)].forEach((f, i) => this.horn(f, t + i * 0.03, 2.2, 0.2 * g, "sfx", (i - 2.5) * 0.12, 0.55));
        [midi(74), midi(78), midi(81), midi(86)].forEach((f, i) => this.bell(f, t + 0.33 + i * 0.1, 2.6, 0.18 * g, "sfx"));
        this.drum("taiko", t, 0.45 * g, "sfx");
        this.drum("taiko", t + 0.45, 0.4 * g, "sfx");
        break;
      case "uiClick":
        this.tone({ t, type: "sine", f0: 780, f1: 560, dur: 0.055, gain: 0.12 * g, bus: "ui" });
        break;
      case "uiHover":
        this.tone({ t, type: "sine", f0: 1050, dur: 0.03, gain: 0.035 * g, bus: "ui" });
        break;
      case "uiOpen":
        this.pluck(midi(72), t, 0.22, 0.1 * g, "ui");
        this.pluck(midi(77), t + 0.04, 0.25, 0.08 * g, "ui");
        break;
      case "uiClose":
        this.pluck(midi(77), t, 0.16, 0.08 * g, "ui");
        this.pluck(midi(69), t + 0.04, 0.2, 0.07 * g, "ui");
        break;
      case "error":
        this.tone({ t, type: "square", f0: 190, f1: 140, dur: 0.16, gain: 0.08 * g, filter: "lowpass", cutoff: 520, bus: "ui" });
        break;
      case "chat":
        this.tone({ t, type: "sine", f0: 920, f1: 760, dur: 0.05, gain: 0.05 * g, bus: "ui" });
        break;
      case "invite":
        [midi(76), midi(81)].forEach((f, i) => this.bell(f, t + i * 0.09, 0.6, 0.11 * g, "ui"));
        break;
      case "roll":
        this.drum("frame", t, 0.2 * g, "ui");
        break;
      case "telegraphWarn":
        this.tone({ t, type: "triangle", f0: 520, f1: 380, dur: 0.16, gain: 0.06 * g, bus: "ui" });
        break;
      case "heartbeat":
        this.tone({ t, type: "sine", f0: 65, f1: 42, dur: 0.14, gain: 0.22 * g, bus: "ui" });
        break;
      case "join":
        this.bell(midi(69), t, 0.9, 0.1 * g, "ui");
        break;
      default:
        break;
    }
  }
}

// client/src/ui.js
var RAR_COL2 = RARITIES.map((r) => r.color);
var BUFF_META = {
  iron_skin: ["Iron Skin", "◆", "#ffd27a"],
  warhorn: ["Hearth Horn", "▲", "#ffc46b"],
  empower: ["Empowered", "✦", "#ffcf6b"],
  evade: ["Smoke Veil", "◇", "#b9a6ff"],
  dance: ["Nightfall", "✧", "#86f7da"],
  brace: ["Bracing", "▣", "#ffd27a"],
  burn: ["Burning", "▲", "#ff9a4a", 1],
  poison: ["Poisoned", "●", "#7be06a", 1],
  bleed: ["Bleeding", "▼", "#ff5a5a", 1],
  slow: ["Slowed", "▼", "#9fb8d8", 1],
  stun: ["Stunned", "✖", "#ffd27a", 1],
  weaken: ["Weakened", "▽", "#c8a6ff", 1],
  res_up: ["Aether Surge", "◈", "#6fb8ff"],
  hallowed: ["Hallowed", "✦", "#ffe08a"],
  haste: ["Hasted", "»", "#8ff5d0"],
  shield: ["Shielded", "⬢", "#8fc8ff"],
  retribution: ["Retribution", "◈", "#ffb86a"]
};
var ZONE_BLURB = {
  town: "The Last Hearth",
  mirefen: "Where the Lanterns Sink",
  wolds: "Fields of the Burned Harvest",
  reach: "The Sun's Open Grave",
  sanctum: "The Root Beneath the World"
};
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function fmtNum(n) {
  return Math.round(n).toLocaleString("en-US");
}
function pct(v) {
  return `${Math.round((v || 0) * 100)}%`;
}
function fmtCd(sec) {
  return sec >= 10 ? String(Math.ceil(sec)) : (Math.ceil(sec * 10) / 10).toFixed(1);
}

class UI {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.char = null;
    this.stats = null;
    this.hp = 0;
    this.res = 0;
    this.panel = null;
    this.trade = null;
    this.who = null;
    this.party = null;
    this.pending = [];
    this.near = { vendor: false, healer: false, lore: false, lootId: null, lootName: "", lootKind: "" };
    this._cache = {};
    this._tipItem = null;
    this._hoverTip = null;
    this._film = false;
    this._inviteSeq = 0;
    this._bind();
  }
  _bind() {
    const $ = this.$;
    const click = (id, fn) => {
      const el = $(id);
      if (el)
        el.addEventListener("click", (e) => {
          e.preventDefault();
          fn(e);
        });
    };
    click("btn-new", () => {
      this.app.audio && this.app.audio.sfx("uiClick");
      this.showCreate();
    });
    click("btn-continue", () => {
      this.app.audio && this.app.audio.sfx("uiClick");
      this.app.actions.continue();
    });
    click("btn-howto", () => {
      this.app.audio && this.app.audio.sfx("uiClick");
      this.panel = "lore";
      this._renderPanel();
    });
    click("btn-sound", () => {
      const m = this.app.actions.toggleSound();
      this.setSoundLabel(m);
    });
    click("btn-create-back", () => {
      this.showTitle(this.app.saveInfo || null);
    });
    click("btn-create-go", () => this._submitCreate());
    $("char-name").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this._submitCreate();
      }
    });
    click("btn-respawn", () => this.app.actions.respawn());
    click("btn-reload", () => {
      location.href = location.pathname;
    });
    $("pending-talent").addEventListener("click", () => {
      this.app.audio && this.app.audio.sfx("uiClick");
      this.openPanel("talent");
    });
    const cards = $("class-cards");
    cards.addEventListener("click", (e) => {
      const c = e.target.closest(".class-card");
      if (!c)
        return;
      this.selectedClass = c.dataset.cls;
      for (const el of cards.querySelectorAll(".class-card"))
        el.classList.toggle("sel", el === c);
      this.app.audio && this.app.audio.sfx("uiClick");
    });
    cards.addEventListener("dblclick", (e) => {
      if (e.target.closest(".class-card")) {
        const el = $("char-name");
        el.focus();
      }
    });
    const host = $("panel-host");
    host.addEventListener("click", (e) => this._onPanelClick(e));
    host.addEventListener("mouseover", (e) => this._onTipOver(e));
    host.addEventListener("mousemove", (e) => this._moveTip(e));
    host.addEventListener("mouseout", (e) => this._onTipOut(e));
    $("panel-scrim").addEventListener("click", () => this.closePanel());
    const bar = $("action-bar");
    bar.addEventListener("click", (e) => {
      const sk = e.target.closest(".skill");
      if (!sk)
        return;
      if (sk.classList.contains("potion"))
        this.app.actions.usePotion();
      else
        this.app.actions.cast(Number(sk.dataset.skill));
    });
    bar.addEventListener("mouseover", (e) => this._onTipOver(e));
    bar.addEventListener("mousemove", (e) => this._moveTip(e));
    bar.addEventListener("mouseout", (e) => this._onTipOut(e));
    const toasts = $("toasts");
    toasts.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tact]");
      if (!b)
        return;
      const act = b.dataset.tact;
      e.target.closest(".toast").remove();
      if (act === "invite-accept")
        this.app.actions.acceptInvite();
      else if (act === "invite-decline")
        this.app.actions.declineInvite();
      else if (act === "trade-accept")
        this.app.actions.acceptTrade();
      else if (act === "trade-decline")
        this.app.actions.declineTrade();
      else if (act === "open-talents")
        this.openPanel("talent");
    });
    const chat = $("chat-input");
    chat.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        const text = chat.value.trim();
        chat.value = "";
        this.closeChat();
        if (text)
          this.app.actions.chat(text);
      } else if (e.key === "Escape") {
        e.preventDefault();
        chat.value = "";
        this.closeChat();
      }
    });
    chat.addEventListener("blur", () => {
      if (!chat.value)
        this.closeChat();
    });
  }
  _submitCreate() {
    const name = this.$("char-name").value.trim();
    const cls = this.selectedClass || "warden";
    const err = this.$("create-error");
    if (!/^[A-Za-z][A-Za-z0-9 '\-]{1,13}$/.test(name)) {
      err.textContent = "Names must be 2–14 characters, begin with a letter, and use only letters, digits, spaces, apostrophes or dashes.";
      this.$("char-name").focus();
      return;
    }
    err.textContent = "";
    this.app.audio && this.app.audio.sfx("uiClick");
    this.app.actions.create(name, cls);
  }
  setSoundLabel(muted) {
    const b = this.$("btn-sound");
    if (b)
      b.textContent = muted ? "Sound: Off" : "Sound: On";
  }
  bootDone() {
    const b = this.$("boot");
    if (!b)
      return;
    b.classList.add("gone");
    setTimeout(() => b.remove(), 650);
  }
  showTitle(save, onlineText) {
    this.$("title").classList.remove("hidden");
    this.$("create").classList.add("hidden");
    this.$("hud").classList.add("hidden");
    this.closePanel(true);
    const sc = this.$("btn-continue"), si = this.$("title-save");
    if (save && save.token) {
      sc.classList.remove("hidden");
      si.classList.remove("hidden");
      const cls = getClass(save.cls);
      si.innerHTML = `Welcome back, <b>${esc(save.name || "Wayfarer")}</b> — ${esc(cls.name)} · Level ${save.level || 1} · ${esc(getZone(save.zone || "town").name)}`;
    } else {
      sc.classList.add("hidden");
      si.classList.add("hidden");
    }
    if (onlineText !== undefined)
      this.setTitleOnline(onlineText);
  }
  setTitleOnline(text) {
    const el = this.$("title-online");
    if (el)
      el.textContent = text;
  }
  showCreate() {
    this.$("title").classList.add("hidden");
    this.$("create").classList.remove("hidden");
    this.$("create-error").textContent = "";
    const cards = this.$("class-cards");
    if (!cards.dataset.built) {
      cards.dataset.built = "1";
      cards.innerHTML = CLASS_ORDER.map((id) => {
        const c = CLASSES[id];
        const pills = [
          `${c.hp} Health`,
          `${c.res} ${c.resName}`,
          `${c.armor} Armor`,
          `${c.power} Power`,
          `${Math.round(c.speed)} Speed`
        ].map((p) => `<span class="cc-pill">${esc(p)}</span>`).join("");
        const skills = c.skills.map((s) => `<div class="cc-skill ${s.unlock > 1 ? "lock" : ""}"><img src="${skillIconURL(s.id, id)}" alt=""><b>${esc(s.name)}</b>${s.unlock > 1 ? `<span class="lv">Lv ${s.unlock}</span>` : '<span class="lv">Start</span>'}</div>`).join("");
        return `<div class="class-card ${id === "warden" ? "sel" : ""}" data-cls="${id}" style="--cc:${c.color}">
          <img class="cc-emblem" src="${emblemURL(id)}" alt="">
          <div class="cc-name">${esc(c.name)}</div>
          <div class="cc-role">${esc(c.role)}</div>
          <div class="cc-epithet">${esc(c.epithet)}</div>
          <div class="cc-desc">${esc(c.desc)}</div>
          <div class="cc-stats">${pills}</div>
          <div class="cc-skills">${skills}</div>
        </div>`;
      }).join("");
    }
    if (!this.selectedClass)
      this.selectedClass = "warden";
    for (const el of cards.querySelectorAll(".class-card"))
      el.classList.toggle("sel", el.dataset.cls === this.selectedClass);
    const inp = this.$("char-name");
    inp.value = "";
    setTimeout(() => inp.focus(), 60);
  }
  showHud() {
    this.$("title").classList.add("hidden");
    this.$("create").classList.add("hidden");
    this.$("hud").classList.remove("hidden");
    this.$("disc-text").textContent = "Reconnecting to the vale…";
    this.$("btn-reload").classList.add("hidden");
    this.$("disconnect-overlay").classList.add("hidden");
    this._cache = {};
  }
  setIdentity(w) {
    this.cls = w.cls;
    this.cid = w.cid;
    this.name = w.name;
    const c = getClass(w.cls);
    this.$("unit-emblem").src = emblemURL(w.cls);
    this.$("unit-name").textContent = w.name;
    this.$("unit-cls").textContent = c.name;
    const frame = document.querySelector(".unit-frame");
    frame.style.setProperty("--cls", c.color);
    frame.style.setProperty("--res", c.resourceColor);
    this._buildSkillBar(c);
  }
  _buildSkillBar(c) {
    const bar = this.$("action-bar");
    const html = c.skills.map((s, i) => `<button class="skill" data-skill="${i}" style="--sc:${s.col || c.color}" aria-label="${esc(s.name)}">
        <img class="sk-ic" src="${skillIconURL(s.id, c.id)}" alt="" draggable="false">
        <span class="key">${i + 1}</span>
        <span class="cost">${s.cost ? s.cost : "+" + (s.gain || 0)}</span>
        <span class="cd hidden"></span>
      </button>`).join("") + `<button class="skill potion sep" data-potion="1" aria-label="Hearth Elixir" style="--sc:#ff8a6a">
        <img class="sk-ic" src="${potionIconURL()}" alt="" draggable="false">
        <span class="key">Q</span>
        <span class="cost">Elixir</span>
        <span class="count">0</span>
        <span class="cd hidden"></span>
      </button>`;
    bar.innerHTML = html;
    this._slots = Array.from(bar.querySelectorAll(".skill"));
    this._slotCache = {};
  }
  onState(msg) {
    const ch = msg.char;
    this.char = ch;
    this.stats = msg.stats;
    this.hp = msg.hp;
    this.res = msg.res;
    this.pending = ch.pendingChoices || [];
    this.inv = ch.inventory || [];
    this.eq = ch.equipment || {};
    const pt = this.$("pending-talent");
    if (this.pending.length) {
      pt.classList.remove("hidden");
      pt.textContent = `✦ Talent choice awaits — press T (${this.pending.length})`;
    } else
      pt.classList.add("hidden");
    if (this.panel)
      this._renderPanel();
    if (this._film)
      return;
  }
  onStateSoft(you) {
    if (this.char) {
      this.char.xp = you.xp;
      this.char.xpNext = you.xn;
      if (this.char.level !== you.lv) {
        this.char.level = you.lv;
        if (this.panel === "char" || this.panel === "talent")
          this._renderPanel();
      }
    }
  }
  updateFrame(f) {
    const c = this._cache;
    const you = f.you;
    if (!you || !this.char)
      return;
    const hp = Math.max(0, you.hp), mhp = Math.max(1, you.mhp), res = Math.max(0, you.res), mr = Math.max(1, you.mr);
    const hpKey = `${hp}|${mhp}`;
    if (c.hpKey !== hpKey) {
      c.hpKey = hpKey;
      this.$("bar-hp").style.width = `${Math.max(0, Math.min(100, hp / mhp * 100))}%`;
      this.$("txt-hp").textContent = `${fmtNum(hp)} / ${fmtNum(mhp)}`;
    }
    const resKey = `${Math.round(res)}|${mr}`;
    if (c.resKey !== resKey) {
      c.resKey = resKey;
      this.$("bar-res").style.width = `${Math.max(0, Math.min(100, res / mr * 100))}%`;
      this.$("txt-res").textContent = `${Math.round(res)} / ${mr}`;
    }
    const xpKey = `${you.xp}|${you.xn}|${you.lv}`;
    if (c.xpKey !== xpKey) {
      c.xpKey = xpKey;
      const frac = you.xn > 0 ? Math.max(0, Math.min(1, you.xp / you.xn)) : 1;
      this.$("bar-xp").style.width = `${frac * 100}%`;
      this.$("txt-xp").textContent = you.lv >= LEVEL_CAP ? "Level 12 · Maximum" : `${fmtNum(you.xp)} / ${fmtNum(you.xn)} XP`;
      this.$("unit-lv").textContent = `Lv ${you.lv}`;
    }
    const cls = getClass(this.cls);
    const skills = cls.skills;
    for (let i = 0;i < skills.length; i++) {
      const s = skills[i], el = this._slots && this._slots[i];
      if (!el)
        continue;
      const sc = this._slotCache[i] || (this._slotCache[i] = { cls: "", cd: null, num: null, poor: null });
      const locked = you.lv < (s.unlock || 1);
      const cd = Math.max(0, you.cds && you.cds[i] || 0);
      const poor = !locked && cd <= 0 && res + 0.5 < (s.cost || 0);
      const cdC = el.querySelector(".cd");
      const stateCls = locked ? "locked" : "";
      if (sc.cls !== stateCls) {
        sc.cls = stateCls;
        el.classList.toggle("locked", locked);
      }
      if (sc.poor !== poor) {
        sc.poor = poor;
        el.classList.toggle("poor", poor);
      }
      if (locked) {
        const key = "L" + (s.unlock || 1);
        if (sc.num !== key) {
          sc.num = key;
          sc.cd = null;
          cdC.classList.remove("hidden");
          cdC.innerHTML = `<span class="lk">Lv ${s.unlock || 1}</span>`;
          cdC.style.background = "";
        }
      } else if (cd > 0.04) {
        const frac = Math.min(1, cd / Math.max(0.05, s.cd || 1));
        cdC.classList.remove("hidden");
        cdC.style.background = `conic-gradient(rgba(4,6,10,0.8) ${frac * 360}deg, rgba(4,6,10,0.3) 0)`;
        const txt = fmtCd(cd);
        if (sc.num !== txt) {
          sc.num = txt;
          cdC.textContent = txt;
        }
      } else if (sc.num !== null) {
        sc.num = null;
        cdC.classList.add("hidden");
        cdC.textContent = "";
        cdC.style.background = "";
      }
    }
    const pel = this._slots && this._slots[skills.length];
    if (pel) {
      const pc = this._slotCache.potion || (this._slotCache.potion = {});
      const potions = this.char.potions || 0;
      if (pc.n !== potions) {
        pc.n = potions;
        pel.querySelector(".count").textContent = potions;
        pel.classList.toggle("empty", potions <= 0);
      }
      const pt = you.pt || 0;
      const pcd = pel.querySelector(".cd");
      if (pt > 0.04) {
        pcd.classList.remove("hidden");
        pcd.style.background = `conic-gradient(rgba(4,6,10,0.8) ${Math.min(1, pt / 3.5) * 360}deg, rgba(4,6,10,0.3) 0)`;
        const txt = fmtCd(pt);
        if (pc.cd !== txt) {
          pc.cd = txt;
          pcd.textContent = txt;
        }
      } else if (pc.cd !== null) {
        pc.cd = null;
        pcd.classList.add("hidden");
        pcd.textContent = "";
        pcd.style.background = "";
      }
    }
    const buffs = f.buffs || [];
    const bkey = buffs.map((b) => `${b[0]}:${Math.ceil(b[1])}`).join(",");
    if (c.bkey !== bkey) {
      c.bkey = bkey;
      this.$("buffs").innerHTML = buffs.map(([id, t]) => {
        const m = BUFF_META[id] || [id, "◆", "#ffd98a"];
        return `<span class="buff-chip ${m[3] ? "debuff" : ""}" style="--bc:${m[2]}"><i>${m[1]}</i>${esc(m[0])} <span class="bt">${Math.ceil(t)}s</span></span>`;
      }).join("");
    }
    const party = f.party || [];
    const pkey = party.map((m) => `${m.cid}:${m.hp}:${m.mhp}:${m.online}:${m.dead}:${m.zone}`).join("|");
    if (c.pkey !== pkey) {
      c.pkey = pkey;
      this.$("party-hud").innerHTML = party.length < 1 ? "" : party.map((m) => {
        if (m.cid === this.cid)
          return "";
        const cls = getClass(m.cls);
        const frac = m.online && !m.dead ? Math.max(0, Math.min(100, m.hp / Math.max(1, m.mhp) * 100)) : 0;
        return `<div class="party-card ${m.online ? "" : "off"} ${m.dead ? "dead" : ""}">
          <img class="pc-emblem" src="${emblemURL(m.cls)}" alt="">
          <div class="pc-main">
            <div class="pc-row"><span class="pc-name">${esc(m.name)}</span><span class="pc-lv">${esc(cls.name)} · Lv ${m.level}${m.online ? "" : " · offline"}${m.dead ? " · fallen" : ""}</span></div>
            <div class="pc-bar"><div class="pc-fill" style="width:${frac}%"></div></div>
          </div>
        </div>`;
      }).join("");
    }
    this._updateBoss(f.boss, f.bn || 0);
    const onlineKey = `${f.oc}|${f.hum}|${f.ping}`;
    if (c.onlineKey !== onlineKey) {
      c.onlineKey = onlineKey;
      this.$("online-widget").innerHTML = `<span class="dot"></span><span>${f.oc} in the vale</span>${f.hum !== undefined ? `<span class="ping">· ${f.hum} wayfarer${f.hum === 1 ? "" : "s"}</span>` : ""}${f.ping ? `<span class="ping">· ${f.ping} ms</span>` : ""}`;
    }
    if (c.miniKey !== f.zoneId) {
      c.miniKey = f.zoneId;
      this.$("mini-zone").textContent = getZone(f.zoneId).name;
      this.$("mini-online").textContent = getZone(f.zoneId).safe ? "Safe haven" : f.zoneId === "sanctum" ? "Boss" : "Hunt";
    }
    const dead = you.alive === 0;
    if (c.dead !== dead) {
      c.dead = dead;
      this.$("death-overlay").classList.toggle("hidden", !dead);
    }
    if (dead) {
      const rsp = you.rsp || 0;
      const key = rsp > 0 ? `t${Math.ceil(rsp * 10)}` : "ready";
      if (c.rspKey !== key) {
        c.rspKey = key;
        this.$("death-timer").textContent = rsp > 0 ? `Your body reforms in ${rsp.toFixed(1)}s` : "The lantern-light is ready to take you back.";
        const btn = this.$("btn-respawn");
        btn.disabled = rsp > 0;
        btn.textContent = rsp > 0 ? "Rise Again" : "Rise Again";
      }
    }
  }
  _updateBoss(boss, bn) {
    const c = this._cache;
    const bar = this.$("boss-bar");
    if (boss) {
      if (c.bossShown !== true) {
        c.bossShown = true;
        bar.classList.remove("hidden");
      }
      const ph = boss.ph || 1;
      const key = `${boss.hp}|${boss.mhp}|${ph}|${boss.w}|${boss.tr}|${boss.n}`;
      if (c.bossKey !== key) {
        c.bossKey = key;
        bar.classList.toggle("ph2", ph === 2);
        bar.classList.toggle("ph3", ph >= 3);
        this.$("boss-name").textContent = boss.n || "The Gloamroot";
        this.$("boss-phase").textContent = ph === 3 ? "Phase III · Withering Crown" : ph === 2 ? "Phase II · Blight Bloom" : "Phase I · Rootbound";
        const frac = Math.max(0, Math.min(100, boss.hp / Math.max(1, boss.mhp) * 100));
        this.$("boss-fill").style.width = `${frac}%`;
        this.$("boss-text").textContent = `${fmtNum(boss.hp)} / ${fmtNum(boss.mhp)}`;
        let note = "";
        if (boss.tr > 0.05)
          note = "The Gloamroot is stirring…";
        else if (ph === 2 && boss.w)
          note = "Warded by the Blight Blooms — cut them down to break the ward!";
        else if (ph === 2)
          note = "The blooms are spent — strike now!";
        else if (ph >= 3)
          note = "Withering Crown: the root lashes out in fury.";
        this.$("boss-note").textContent = note;
      }
    } else {
      if (c.bossShown !== false) {
        c.bossShown = false;
        c.bossKey = "";
        if (bn > 0.5 && bn < 900) {
          bar.classList.remove("hidden");
          bar.classList.remove("ph2", "ph3");
          this.$("boss-name").textContent = "The Gloamroot";
          this.$("boss-phase").textContent = "Slain";
          this.$("boss-fill").style.width = "0%";
          this.$("boss-text").textContent = "Felled";
          this.$("boss-note").textContent = `The root will regrow in ${Math.floor(bn / 60)}:${String(Math.floor(bn % 60)).padStart(2, "0")}`;
        } else {
          bar.classList.add("hidden");
        }
      } else if (bn > 0.5 && c.bossCount !== Math.floor(bn)) {
        c.bossCount = Math.floor(bn);
        this.$("boss-note").textContent = `The root will regrow in ${Math.floor(bn / 60)}:${String(Math.floor(bn % 60)).padStart(2, "0")}`;
      }
    }
  }
  chat(msg) {
    const log = this.$("chat-log");
    const line = document.createElement("div");
    const ch = msg.ch || "world";
    line.className = `chat-line ${ch}${msg.roll ? " roll" : ""}`;
    let who = "";
    if (ch === "world")
      who = `<span class="ch">[World]</span><span class="from">${esc(msg.from || "")}:</span> `;
    else if (ch === "party")
      who = msg.sys ? `<span class="ch">[Party]</span>` : `<span class="ch">[Party]</span><span class="from">${esc(msg.from || "")}:</span> `;
    else if (ch === "whisper") {
      if (msg.self)
        who = `<span class="ch">To ${esc(msg.to || "")}:</span> `;
      else
        who = `<span class="from">${esc(msg.from || "")}</span> <span class="ch">whispers:</span> `;
    } else if (ch === "zone")
      who = `<span class="from">${esc(msg.from || "")}</span> <span class="ch">[${esc(msg.zone || "")}]:</span> `;
    else
      who = "";
    line.innerHTML = who + esc(msg.text || "");
    log.appendChild(line);
    while (log.children.length > 28)
      log.removeChild(log.firstChild);
  }
  toast(kind, text, o = {}) {
    const box = this.$("toasts");
    const el = document.createElement("div");
    el.className = `toast ${kind || "info"}`;
    el.innerHTML = `${o.icon ? `<span class="ti">${o.icon} </span>` : ""}${esc(text)}`;
    box.appendChild(el);
    while (box.children.length > 5)
      box.removeChild(box.firstChild);
    const life = o.life || (kind === "level" ? 5200 : 3400);
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 420);
    }, life);
  }
  invite(msg) {
    const box = this.$("toasts");
    const el = document.createElement("div");
    el.className = "toast level";
    el.style.pointerEvents = "auto";
    const isParty = msg.kind === "party";
    el.innerHTML = `<div style="margin-bottom:6px">${isParty ? `<b>${esc(msg.from)}</b> (${esc(getClass(msg.cls).name)}, Lv ${msg.lvl || 1}) invites you to join their party.` : `<b>${esc(msg.from)}</b> (${esc(getClass(msg.cls).name)}, Lv ${msg.lvl || 1}) wishes to trade.`}</div>
      <div style="display:flex;gap:6px"><button class="btn-sm gold" data-tact="${isParty ? "invite-accept" : "trade-accept"}">Accept</button><button class="btn-sm danger" data-tact="${isParty ? "invite-decline" : "trade-decline"}">Decline</button></div>`;
    box.appendChild(el);
    setTimeout(() => {
      if (el.isConnected) {
        el.classList.add("out");
        setTimeout(() => el.remove(), 420);
      }
    }, 14000);
    this.app.audio && this.app.audio.sfx("invite", { vol: 0.7 });
  }
  banner(zoneId) {
    const z = getZone(zoneId);
    const el = this.$("zone-banner");
    this.$("zone-name").textContent = z.name;
    this.$("zone-sub").textContent = z.subtitle || ZONE_BLURB[zoneId] || "";
    el.classList.remove("show");
    el.offsetWidth;
    el.classList.add("show");
    if (this._film)
      return;
  }
  flashCast(name, col) {
    const el = this.$("cast-label");
    el.textContent = name;
    el.style.color = col || "";
    el.classList.remove("show");
    el.offsetWidth;
    el.classList.add("show");
  }
  skillDeny(i) {
    const el = this._slots && this._slots[i];
    if (!el)
      return;
    el.classList.remove("deny");
    el.offsetWidth;
    el.classList.add("deny");
  }
  skillFlash(i) {
    const el = this._slots && this._slots[i];
    if (!el || el.classList.contains("potion"))
      return;
    el.classList.remove("flash");
    el.offsetWidth;
    el.classList.add("flash");
  }
  showNear(near) {
    this.near = near;
    const el = this.$("interact-prompt");
    let key = null, html = "";
    if (near.lore) {
      key = "E";
      html = `Speak with <b>Keeper Mira</b> · Lorekeeper`;
    } else if (near.healer) {
      key = "E";
      html = `Seek healing from <b>Sister Elowen</b>`;
    } else if (near.vendor) {
      key = "E";
      html = `Trade with <b>Brann</b> · Quartermaster`;
    }
    if (near.lootId && (near.lootKind === "i" || near.lootKind === "p")) {
      const lk = "F";
      const lh = near.lootKind === "i" ? `Pick up <b>${esc(near.lootName || "item")}</b>` : `Pick up <b>Hearth Elixir</b>`;
      if (!key) {
        key = lk;
        html = lh;
      }
    }
    const sig = key ? key + html : "";
    if (this._cache.nearSig !== sig) {
      this._cache.nearSig = sig;
      if (!key)
        el.classList.add("hidden");
      else {
        el.innerHTML = `<span class="key">${key}</span><span>${html}</span>`;
        el.classList.remove("hidden");
      }
    }
  }
  setDisconnected(show, text) {
    const el = this.$("disconnect-overlay");
    if (!show) {
      el.classList.add("hidden");
      return;
    }
    if (text)
      this.$("disc-text").textContent = text;
    const retry = this.app.state && this.app.state.everJoined;
    this.$("btn-reload").classList.toggle("hidden", !retry);
    el.classList.remove("hidden");
  }
  openChat() {
    const inp = this.$("chat-input");
    inp.classList.remove("hidden");
    this.$("chat-hint").classList.add("hidden");
    inp.focus();
  }
  closeChat() {
    const inp = this.$("chat-input");
    inp.classList.add("hidden");
    inp.blur();
  }
  chatIsOpen() {
    return !this.$("chat-input").classList.contains("hidden");
  }
  isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA");
  }
  setFilm(on) {
    this._film = !!on;
    this.$("film-overlay").classList.toggle("hidden", !on);
    this.$("hud").classList.toggle("filming", !!on);
    if (on)
      this.closePanel(true);
  }
  filmTitle(main, sub) {
    const el = this.$("film-title");
    if (!main) {
      el.classList.remove("show");
      return;
    }
    el.innerHTML = `<div class="ft-main">${esc(main)}</div>${sub ? `<div class="ft-sub">${esc(sub)}</div>` : ""}`;
    el.classList.add("show");
  }
  filmCaption(text) {
    const el = this.$("film-caption");
    if (!text) {
      el.classList.remove("show");
      return;
    }
    el.textContent = text;
    el.classList.add("show");
  }
  filmHint(text) {
    const el = this.$("film-hint");
    if (el)
      el.textContent = text;
  }
  openPanel(name) {
    if (this.panel === name) {
      this.closePanel();
      return;
    }
    this._openPanel(name);
  }
  _openPanel(name) {
    this.panel = name;
    if (name === "social")
      this.app.actions.who();
    this._renderPanel();
  }
  closePanel(silent) {
    if (!this.panel)
      return;
    const wasTrade = this.panel === "trade";
    this.panel = null;
    this._renderPanel();
    this._hideTip();
    if (wasTrade && !silent)
      this.app.actions.tradeCancel(true);
    if (!silent)
      this.app.audio && this.app.audio.sfx("uiClose", { vol: 0.5 });
  }
  togglePanel(name) {
    if (this.panel === name)
      this.closePanel();
    else
      this._openPanel(name);
  }
  setTrade(trade) {
    this.trade = trade;
    if (trade) {
      if (this.panel !== "trade")
        this._openPanel("trade");
      else
        this._renderPanel();
    } else if (this.panel === "trade")
      this.closePanel(true);
  }
  tradeEnd(text) {
    this.trade = null;
    if (this.panel === "trade")
      this.closePanel(true);
  }
  setWho(players, online, humans) {
    this.who = { players: players || [], online: online || 0, humans: humans || 0 };
    if (this.panel === "social")
      this._renderPanel();
  }
  setParty(party) {
    this.party = party;
  }
  _shell(name, title, sub, body, foot, o = {}) {
    const tabs = ["char", "bag", "talent", "social"];
    const tabHtml = o.noTabs ? "" : `<div class="tabs">${tabs.map((t) => `<button class="tab ${this.panel === t ? "on" : ""}" data-tab="${t}">${{ char: "Character", bag: "Satchel", talent: "Talents", social: "Social" }[t]}</button>`).join("")}</div>`;
    const cls = ["panel-window", o.center ? "center" : "", o.tall ? "tall" : ""].filter(Boolean).join(" ");
    return `<div class="${cls}" data-panel="${name}">
      <div class="panel-head"><h3 class="panel-title">${title}${sub ? `<small>${sub}</small>` : ""}</h3><button class="panel-x" data-close="1" aria-label="Close">×</button></div>
      ${tabHtml}
      <div class="panel-body">${body}</div>
      ${foot ? `<div class="panel-foot">${foot}</div>` : ""}
    </div>`;
  }
  _renderPanel() {
    const host = this.$("panel-host");
    const scrim = this.$("panel-scrim");
    const body = document.body;
    if (!this.panel) {
      host.innerHTML = "";
      scrim.classList.add("hidden");
      body.classList.remove("ui-open");
      return;
    }
    scrim.classList.remove("hidden");
    body.classList.add("ui-open");
    let html = "";
    if (this.panel === "char")
      html = this._charPanel();
    else if (this.panel === "bag")
      html = this._bagPanel();
    else if (this.panel === "talent")
      html = this._talentPanel();
    else if (this.panel === "social")
      html = this._socialPanel();
    else if (this.panel === "shop")
      html = this._shopPanel();
    else if (this.panel === "trade")
      html = this._tradePanel();
    else if (this.panel === "lore")
      html = this._lorePanel();
    host.innerHTML = html;
    this._hideTip();
  }
  _itemIcon(item, size) {
    return itemIconURL(item, size || 64);
  }
  _rarCol(item) {
    return RAR_COL2[RARITY_INDEX[item.rarity] ?? 0] || RAR_COL2[0];
  }
  _charPanel() {
    const ch = this.char, st = this.stats;
    if (!ch || !st)
      return "";
    const cls = getClass(ch.cls);
    const slotsHtml = EQUIP_SLOTS.map((slot) => {
      const it = this.eq[slot];
      if (!it)
        return `<div class="eq-slot empty"><div class="eq-ph">·</div><div class="eq-info"><span class="eq-slotname">${SLOT_INFO[slot].name}</span><span class="eq-name">— empty —</span></div></div>`;
      const col = this._rarCol(it);
      return `<button class="eq-slot" data-unequip="${slot}" data-tt-item="${esc(it.id)}" data-tt-ctx="equip" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="">
        <span class="eq-info"><span class="eq-slotname">${SLOT_INFO[slot].name}</span><span class="eq-name">${esc(it.name)}</span></span>
      </button>`;
    }).join("");
    const resName = cls.resName;
    const rows = [
      ["Power", Math.round(st.power), 1],
      ["Armor", Math.round(st.armor), 1],
      ["Health", fmtNum(st.maxHp), 1],
      [resName, fmtNum(st.maxRes), 1],
      ["Critical Chance", pct(st.crit), 0],
      ["Critical Damage", `+${pct(st.critDmg)}`, 0],
      ["Cooldown Recovery", pct(st.cdr), 0],
      ["Movement Speed", `+${pct(st.movePct)}`, 0],
      ["Skill Power", `+${pct(st.powerPct)}`, 0],
      ["Damage", `+${pct(st.damagePct)}`, 0],
      ["Life Steal", pct(st.lifeSteal), 0],
      ["Evasion", pct(st.evade), 0],
      ["Area of Effect", `+${pct(st.areaPct)}`, 0],
      ["Damage to Elites", `+${pct(st.eliteDmg)}`, 0],
      ["Health Regen", `${Math.round((st.hpRegen || 0) * 10) / 10}/s`, 0],
      [`${resName} Regen`, `${Math.round((st.resRegen || 0) * 10) / 10}/s`, 0],
      ["Magic Find", `+${pct(st.magicFind)}`, 0],
      ["Gold Find", `+${pct(st.goldPct)}`, 0],
      ["Thorns", Math.round(st.thorns || 0), 0],
      ["Pickup Radius", Math.round(st.pickup || 0), 0]
    ].filter((r) => !(String(r[1]) === "0" || r[1] === "+0%" || r[1] === "0/s")).map(([k, v, hi]) => `<div class="stat-row ${hi ? "hi" : ""}"><span class="k">${k}</span><span class="v">${v}</span></div>`).join("");
    const learned = Object.entries(ch.talents || {});
    const tmap = Object.fromEntries(cls.talents.map((t) => [t.id, t]));
    const talHtml = learned.length ? `<div class="talent-mini">${learned.map(([id, n]) => `<span class="tm">${esc(tmap[id] && tmap[id].name || id)}${n > 1 ? ` <b>×${n}</b>` : ""}</span>`).join("")}</div>` : `<div class="talent-none">No talents chosen yet. You earn a choice at every new level.</div>`;
    const body = `<div class="equip-layout">
      <div><div class="section-h">Equipment</div><div class="equip-slots">${slotsHtml}</div></div>
      <div>
        <div class="hero-line"><span class="hl-name">${esc(ch.name)}</span><span class="hl-sub">${esc(cls.name)} · ${esc(cls.epithet)}</span></div>
        <div class="section-h">Attributes</div>
        <div class="stat-grid">${rows}</div>
        <div class="section-h">Talents</div>
        ${talHtml}
      </div>
    </div>
    <div class="section-h">Record</div>
    <div class="pill-row">
      <span class="pill">Level <b>${ch.level}</b> / ${LEVEL_CAP}</span>
      <span class="pill">Gold <b>${fmtNum(ch.gold)}</b></span>
      <span class="pill">Elixirs <b>${ch.potions}</b></span>
      <span class="pill">Kills <b>${fmtNum(ch.flags && ch.flags.kills || 0)}</b></span>
      <span class="pill">Deaths <b>${fmtNum(ch.flags && ch.flags.deaths || 0)}</b></span>
      <span class="pill">Gloamroot felled <b>${fmtNum(ch.flags && ch.flags.bossKills || 0)}</b></span>
    </div>`;
    const foot = `<span>Click an equipped item to <b>unequip</b> it.</span><span>Level ${ch.level} ${esc(cls.name)}</span>`;
    return this._shell("char", "Wayfarer", "Character", body, foot, { tall: true });
  }
  _bagPanel() {
    const ch = this.char;
    if (!ch)
      return "";
    const inv = this.inv || [];
    const cells = [];
    for (let i = 0;i < 24; i++) {
      const it = inv[i];
      if (!it) {
        cells.push('<div class="bag-cell empty"></div>');
        continue;
      }
      const col = this._rarCol(it);
      cells.push(`<button class="bag-cell" data-equip="${esc(it.id)}" data-tt-item="${esc(it.id)}" data-tt-ctx="bag" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="" draggable="false"><span class="ilvl">${it.ilvl}</span>
      </button>`);
    }
    const nearVendor = this.near.vendor;
    const body = `<div class="bag-meta">
        <span class="bm-info">Gold <b>${fmtNum(ch.gold)}</b> · Elixirs <b>${ch.potions}</b> / 5 · Satchel <b>${inv.length}</b> / 24</span>
        <span style="display:flex;gap:6px">
          <button class="btn-sm" data-use="1">Drink Elixir (Q)</button>
          ${nearVendor ? '<button class="btn-sm" data-selljunk="1">Sell Junk</button>' : ""}
        </span>
      </div>
      <div class="bag-grid">${cells.join("")}</div>
      <div class="bag-hint">Click an item to equip it. Hover to inspect.${nearVendor ? " Brann is close — sell items from the shop or use <b>Sell Junk</b>." : " Brann the Quartermaster in Lanternrest buys spare gear."}</div>`;
    return this._shell("bag", "Satchel", "Inventory", body, `<span>${inv.length} of 24 slots used</span><span>Gold <b>${fmtNum(ch.gold)}</b></span>`, { tall: true });
  }
  _talentPanel() {
    const ch = this.char;
    if (!ch)
      return "";
    const cls = getClass(ch.cls);
    let body = `<div class="talent-intro">At every new level you choose one of two callings. Choices are permanent — but you will earn ${LEVEL_CAP - 1} in all.</div>`;
    if (this.pending.length) {
      body += `<div class="talent-pending">${this.pending.map((pair, pi) => `<div class="tp-banner"><b>${pi === 0 ? "Choose your reward" : "Next choice"}</b> · pick one</div>
        <div class="talent-pair">${pair.map((t, ti) => `<button class="talent-card" data-talent="${ti}" ${pi > 0 ? 'disabled style="opacity:.6"' : ""}>
          <span class="tc-key">${ti === 0 ? "Path A" : "Path B"}${pair.length < 2 ? " · only choice" : ""}</span>
          <span class="tc-name">${esc(t.name)}</span>
          <span class="tc-desc">${esc(t.desc)}</span>
          ${pi === 0 ? '<span class="tc-take">Choose this path</span>' : ""}
        </button>`).join("")}</div>`).join("")}</div>`;
    }
    const learned = Object.entries(ch.talents || {});
    const tmap = Object.fromEntries(cls.talents.map((t) => [t.id, t]));
    body += `<div class="section-h">Your Talents</div>`;
    body += learned.length ? `<div class="talent-list">${learned.map(([id, n]) => {
      const t = tmap[id] || { name: id, desc: "" };
      return `<div class="talent-row"><span class="tr-rank">${n > 1 ? `×${n}` : "✦"}</span><span class="tr-name">${esc(t.name)}</span><span class="tr-desc">${esc(t.desc)}</span></div>`;
    }).join("")}</div>` : `<div class="talent-none">No talents earned yet — level up by felling monsters and completing hunts.</div>`;
    const foot = `<span>Next choice: ${this.pending.length ? "<b>available now</b>" : `level ${ch.level + 1}`}</span><span>Level ${ch.level} ${esc(cls.name)}</span>`;
    return this._shell("talent", "Talents", "Callings", body, foot, { center: true });
  }
  _socialPanel() {
    const ch = this.char;
    if (!ch)
      return "";
    const party = this.party;
    const pid = party && party.id;
    let partyHtml = "";
    if (party && party.members && party.members.length) {
      partyHtml = `<div class="party-list">${party.members.map((m) => {
        const c = getClass(m.cls);
        const isLead = m.cid === party.leaderCid;
        return `<div class="party-row"><b>${esc(m.name)}</b> <span class="who-tag">${esc(c.name)} · Lv ${m.level} · ${esc(getZone(m.zone).name)}</span>${isLead ? '<span class="pr-lead">Leader</span>' : ""}<span class="sp"></span>${m.cid === ch.cid && party.leaderCid !== ch.cid ? `<button class="btn-sm danger" data-party-leave="1">Leave</button>` : ""}</div>`;
      }).join("")}</div>
      <div class="inline-row" style="margin-bottom:8px">
        ${party.leaderCid === ch.cid ? `<input class="input" id="invite-name" maxlength="14" placeholder="Invite a wayfarer by name…" autocomplete="off"><button class="btn-sm gold" data-party-invite="1">Invite</button>` : ""}
        <button class="btn-sm danger" data-party-leave="1">Leave Party</button>
      </div>
      <div class="chat-cmds">Party members share <b>+10% experience</b> and each earns boss spoils. Talk with <code>/p message</code>.</div>`;
    } else {
      partyHtml = `<div class="inline-row"><input class="input" id="invite-name" maxlength="14" placeholder="Wayfarer's name…" autocomplete="off"><button class="btn-sm gold" data-party-invite="1">Invite to Party</button></div>
        <div class="chat-cmds" style="margin-top:6px">Parties hold up to 5 wayfarers. You can also type <code>/invite Name</code> in chat and accept with <code>/accept</code>.</div>`;
    }
    const who = this.who;
    let whoHtml = "";
    if (who) {
      whoHtml = `<div class="section-h">Wayfarers Online · ${who.online}${who.humans !== undefined ? ` (${who.humans} playing)` : ""}</div>
        <div class="who-list">${who.players.map((p) => `<div class="who-row ${p.cid === ch.cid ? "self" : ""}">
          <span class="who-name">${esc(p.name)}</span><span class="who-tag">${esc(getClass(p.cls).name)}</span><span class="who-tag lv">Lv ${p.level}</span><span class="who-tag">· ${esc(getZone(p.zone).name)}</span>${p.party ? '<span class="who-tag">· party</span>' : ""}${p.bot ? '<span class="who-tag">· bot</span>' : ""}
          <span class="sp"></span>
          ${p.cid !== ch.cid ? `<button class="btn-sm" data-who-invite="${esc(p.name)}">Invite</button><button class="btn-sm" data-who-trade="${esc(p.name)}">Trade</button>` : ""}
        </div>`).join("")}</div>`;
    } else
      whoHtml = `<div class="empty-note">Asking around the vale…</div>`;
    const body = `<div class="soc-section"><div class="section-h">Your Party</div>${partyHtml}</div>
      <div class="soc-section"><div class="section-h">Trade</div>
        <div class="inline-row"><input class="input" id="trade-name" maxlength="14" placeholder="Trade with a nearby wayfarer…" autocomplete="off"><button class="btn-sm gold" data-trade-request="1">Request Trade</button></div>
        <div class="chat-cmds" style="margin-top:6px">Trades work when you stand near each other. Both sides offer items and gold, then lock in. Command: <code>/trade Name</code>.</div>
      </div>
      <div class="soc-section" style="display:flex;align-items:center;justify-content:space-between"><div class="section-h" style="margin:0">Wayfarers</div><button class="btn-sm" data-who-refresh="1">Refresh</button></div>
      ${whoHtml}`;
    const foot = `<span>Chat commands: <code>/help</code></span><span><code>/p</code> party · <code>/w Name</code> whisper · <code>/who</code></span>`;
    return this._shell("social", "Social", "Party & Trade", body, foot, { tall: true });
  }
  _shopPanel() {
    const ch = this.char;
    if (!ch)
      return "";
    const inv = this.inv || [];
    const sellRows = inv.map((it) => {
      const col = this._rarCol(it);
      return `<div class="shop-row" data-tt-item="${esc(it.id)}" data-tt-ctx="shop" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="">
        <div class="sr-info"><span class="sr-name">${esc(it.name)}</span><span class="sr-sub">${RARITIES[RARITY_INDEX[it.rarity] || 0].name} ${SLOT_INFO[it.slot].name} · ilvl ${it.ilvl}${it.slot === "weapon" && it.cls && it.cls !== ch.cls ? " · other calling" : ""}</span></div>
        <span class="sr-price">${it.value} g</span>
        <button class="btn-sm" data-sell="${esc(it.id)}">Sell</button>
      </div>`;
    }).join("");
    const body = `<div class="merchant-head"><div class="mh-avatar">B</div><div class="mh-txt"><b>Brann the Quartermaster</b>“Steel for the road, elixirs for the dark. What'll it be, wayfarer?”</div></div>
      <div class="section-h">Buy</div>
      <div class="shop-row" style="--rc:#ff8a6a">
        <img src="${potionIconURL()}" alt="">
        <div class="sr-info"><span class="sr-name">Hearth Elixir</span><span class="sr-sub">Restores 48% of maximum health · Pouch ${ch.potions} / 5</span></div>
        <span class="sr-price">18 g</span>
        <button class="btn-sm gold" data-buy="potion" ${ch.potions >= 5 || ch.gold < 18 ? "disabled" : ""}>Buy</button>
      </div>
      <div class="section-h" style="margin-top:14px">Sell from Satchel <button class="btn-sm" data-selljunk="1" style="margin-left:auto">Sell Junk</button></div>
      ${inv.length ? sellRows : '<div class="empty-note">Your satchel is empty — Brann looks disappointed.</div>'}
      <div class="bag-hint">Items are sold for their full value. Grey and green gear that is worse than what you wear can be cleared with <b>Sell Junk</b>.</div>`;
    const foot = `<span>Your gold: <b>${fmtNum(ch.gold)} g</b></span><span>Purchases and sales happen instantly.</span>`;
    return this._shell("shop", "Brann's Stall", "Quartermaster", body, foot, { center: true, noTabs: true });
  }
  _tradePanel() {
    const tr = this.trade;
    if (!tr)
      return "";
    const ch = this.char;
    const mine = tr.mine || { items: [], gold: 0, locked: false };
    const theirs = tr.theirs || { items: [], gold: 0, locked: false };
    const other = tr.other || { name: "Wayfarer", cls: "warden", level: 1 };
    const itemHtml = (items, side) => items.length ? items.map((it) => {
      const col = this._rarCol(it);
      return `<button class="trade-item ${side === "mine" ? "mine" : ""}" ${side === "mine" ? `data-trade-remove="${esc(it.id)}"` : ""} data-tt-item="${esc(it.id)}" data-tt-ctx="trade" style="--rc:${col}" title="${side === "mine" ? "Click to remove" : esc(it.name)}"><img src="${this._itemIcon(it)}" alt="" draggable="false"></button>`;
    }).join("") : `<div class="empty-note">${side === "mine" ? "Offer items below." : "Nothing offered yet."}</div>`;
    const inv = this.inv || [];
    const offerable = inv.filter((it) => !mine.items.some((x) => x.id === it.id));
    const offerHtml = mine.locked ? "" : `<div class="section-h">Add from satchel</div>
      <div class="trade-pick"><div class="tp-grid">${offerable.length ? offerable.map((it) => `<button class="trade-item mine" data-trade-offer="${esc(it.id)}" data-tt-item="${esc(it.id)}" data-tt-ctx="bag" style="--rc:${this._rarCol(it)}"><img src="${this._itemIcon(it)}" alt="" draggable="false"></button>`).join("") : '<div class="empty-note" style="width:100%">Nothing left to offer.</div>'}</div></div>`;
    const bothLocked = mine.locked && theirs.locked;
    const body = `<div class="trade-cols">
        <div class="trade-col"><h4>Your Offer ${mine.locked ? '<span class="lk">Locked</span>' : ""}</h4><div class="trade-items">${itemHtml(mine.items, "mine")}</div>
          <div class="trade-gold"><span>Gold</span>${mine.locked ? `<b>${mine.gold} g</b>` : `<input class="input" id="trade-gold-input" type="number" min="0" max="${ch ? ch.gold : 0}" value="${mine.gold}"><button class="btn-sm" data-trade-gold="1">Set</button>`}<span style="margin-left:auto;color:#8f98a6">You hold ${ch ? fmtNum(ch.gold) : 0} g</span></div>
        </div>
        <div class="trade-col"><h4>${esc(other.name)}'s Offer ${theirs.locked ? '<span class="lk">Locked</span>' : ""} <small>${esc(getClass(other.cls).name)} · Lv ${other.level}</small></h4><div class="trade-items">${itemHtml(theirs.items, "theirs")}</div>
          <div class="trade-gold"><span>Gold</span><b>${theirs.gold} g</b></div>
        </div>
      </div>
      ${offerHtml}
      <div class="trade-actions">
        <span class="trade-status">${bothLocked ? "<b>Sealing the trade…</b>" : mine.locked ? `Waiting for <b>${esc(other.name)}</b> to lock in…` : theirs.locked ? `<b>${esc(other.name)}</b> has locked in — review and lock your offer.` : "Changes reset both locks. Lock in when you are ready."}</span>
        ${mine.locked ? "" : '<button class="btn-sm gold" data-trade-lock="1">Lock In</button>'}
        <button class="btn-sm danger" data-trade-cancel="1">Cancel</button>
      </div>`;
    return this._shell("trade", "Trade", `with ${esc(other.name)}`, body, `<span>Click your own offered items to take them back.</span><span>Max 8 items each</span>`, { center: true, noTabs: true });
  }
  _lorePanel() {
    const body = `<div class="lore-body">
      <p class="lore-lead">“Once, a thousand lanterns hung from the eaves of Brimholt, and the dark kept to the corners of the world. Now only ours still burns — and the Gloamroot beneath the vale has begun to dream.”</p>
      <p><b>The vale.</b> Lanternrest is the last safe hearth. Beyond its gate lie four lands: the drowned fens of <b>Mirefen</b> (levels 1–4), the burnt fields of the <b>Ashen Wolds</b> (4–7), the shattered wastes of <b>Cinder Reach</b> (7–10), and the <b>Gloam Sanctum</b>, where The Gloamroot waits. Every gate is a ring of teal light at the edge of a land.</p>
      <div class="section-h">Controls</div>
      <div class="lore-keys">
        <div class="lk-row"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Move</span></div>
        <div class="lk-row"><kbd>1</kbd>–<kbd>6</kbd><span>Cast skills at your cursor</span></div>
        <div class="lk-row"><kbd>Click</kbd><span>Primary attack / pick up loot</span></div>
        <div class="lk-row"><kbd>Q</kbd><span>Drink a Hearth Elixir</span></div>
        <div class="lk-row"><kbd>F</kbd><span>Pick up nearby loot</span></div>
        <div class="lk-row"><kbd>E</kbd><span>Speak with townsfolk</span></div>
        <div class="lk-row"><kbd>C</kbd><kbd>B</kbd><kbd>T</kbd><kbd>P</kbd><span>Character · Satchel · Talents · Social</span></div>
        <div class="lk-row"><kbd>Enter</kbd><span>Chat</span></div>
        <div class="lk-row"><kbd>Esc</kbd><span>Close panels or chat</span></div>
      </div>
      <p><b>Growing stronger.</b> Foes grant experience; every level brings a choice of two talents and new skills at levels 2, 4, 6 and 8. Loot drops with five rarities and item levels — click an item in your satchel to equip it. Brann buys spare gear, and Sister Elowen restores health for free in Lanternrest.</p>
      <p><b>Fighting as a party.</b> Press <kbd>P</kbd> to invite wayfarers, or type <code>/invite Name</code> and <code>/accept</code>. Party members share +10% experience and stand near each other to trade with <code>/trade Name</code>. Bosses scale with the size of your band.</p>
      <div class="lore-tip"><b>Warden's counsel:</b> red sigils on the ground are attacks about to land — step out. The Gloamroot's second phase is warded while its Blight Blooms live; the third leaves nowhere safe for long.</div>
    </div>`;
    return this._shell("lore", "Keeper Mira", "How to Play", body, `<span>Lanternrest · The Last Hearth</span><span>Press <b>Esc</b> to close</span>`, { center: true, noTabs: true });
  }
  _onPanelClick(e) {
    const t = e.target;
    const hit = (attr) => {
      const el = t.closest(`[${attr}]`);
      return el ? el.getAttribute(attr) : null;
    };
    if (t.closest("[data-close]")) {
      this.closePanel();
      return;
    }
    const tab = t.closest("[data-tab]");
    if (tab) {
      this._openPanel(tab.dataset.tab);
      this.app.audio && this.app.audio.sfx("uiClick", { vol: 0.5 });
      return;
    }
    const act = (attr, fn) => {
      const v = hit(attr);
      if (v !== null && v !== undefined) {
        fn(v);
        return true;
      }
      return false;
    };
    if (t.closest("[data-talent]")) {
      this.app.actions.chooseTalent(Number(t.closest("[data-talent]").dataset.talent));
      return;
    }
    if (t.closest("[data-use]")) {
      this.app.actions.usePotion();
      return;
    }
    if (t.closest("[data-selljunk]")) {
      this.app.actions.sellJunk();
      return;
    }
    if (act("data-equip", (id) => this.app.actions.equip(id)))
      return;
    if (act("data-unequip", (slot) => this.app.actions.unequip(slot)))
      return;
    if (act("data-sell", (id) => this.app.actions.sell(id)))
      return;
    if (act("data-buy", () => this.app.actions.buyPotion()))
      return;
    if (t.closest("[data-party-invite]")) {
      const inp = this.$("invite-name");
      const name = inp ? inp.value.trim() : "";
      if (name)
        this.app.actions.partyInvite(name);
      return;
    }
    if (t.closest("[data-party-leave]")) {
      this.app.actions.partyLeave();
      return;
    }
    if (t.closest("[data-who-refresh]")) {
      this.app.actions.who();
      return;
    }
    if (act("data-who-invite", (name) => this.app.actions.partyInvite(name)))
      return;
    if (act("data-who-trade", (name) => this.app.actions.tradeRequest(name)))
      return;
    if (t.closest("[data-trade-request]")) {
      const inp = this.$("trade-name");
      const name = inp ? inp.value.trim() : "";
      if (name)
        this.app.actions.tradeRequest(name);
      return;
    }
    if (act("data-trade-offer", (id) => this.app.actions.tradeOffer(id)))
      return;
    if (act("data-trade-remove", (id) => this.app.actions.tradeRemove(id)))
      return;
    if (t.closest("[data-trade-gold]")) {
      const inp = this.$("trade-gold-input");
      const g = Math.max(0, Math.floor(Number(inp ? inp.value : 0) || 0));
      this.app.actions.tradeGold(g);
      return;
    }
    if (t.closest("[data-trade-lock]")) {
      this.app.actions.tradeLock();
      return;
    }
    if (t.closest("[data-trade-cancel]")) {
      this.app.actions.tradeCancel();
      return;
    }
  }
  _itemById(id) {
    if (!id)
      return null;
    for (const slot of EQUIP_SLOTS)
      if (this.eq && this.eq[slot] && this.eq[slot].id === id)
        return { item: this.eq[slot], where: "equip" };
    for (const it of this.inv || [])
      if (it.id === id)
        return { item: it, where: "bag" };
    if (this.trade) {
      for (const it of this.trade.mine && this.trade.mine.items || [])
        if (it.id === id)
          return { item: it, where: "trade" };
      for (const it of this.trade.theirs && this.trade.theirs.items || [])
        if (it.id === id)
          return { item: it, where: "trade" };
    }
    return null;
  }
  _itemTipHTML(item, where) {
    const ch = this.char || {};
    const ri = RARITY_INDEX[item.rarity] ?? 0, col = RAR_COL2[ri];
    const rar = RARITIES[ri];
    const lines = [];
    for (const k of Object.keys(item.stats || {}).sort((a, b) => (STAT_INFO[a] && STAT_INFO[a].order || 99) - (STAT_INFO[b] && STAT_INFO[b].order || 99)))
      lines.push(statLine(k, item.stats[k]));
    let compare = "";
    const equipped = this.eq && this.eq[item.slot];
    if (equipped && equipped.id !== item.id && where === "bag") {
      const d = Math.round(itemScore(item, ch.cls) - itemScore(equipped, ch.cls));
      compare = `<div class="tt-row"><span>Compared to ${esc(equipped.name)}</span><b style="color:${d >= 0 ? "#8ff0a8" : "#ff9d8f"}">${d >= 0 ? "+" : ""}${d} score</b></div>`;
    }
    const unique = item.unique && LEGENDARIES[item.unique] ? `<div class="tt-flavor">${esc(LEGENDARIES[item.unique].desc)}</div>` : "";
    let hint = "";
    if (where === "bag") {
      const wrongCls = item.slot === "weapon" && item.cls && item.cls !== ch.cls;
      hint = wrongCls ? `<b>${esc(getClass(item.cls).name)} only</b> — you lack the training to wield this.` : "Click to <b>equip</b>.";
      if (this.panel === "trade")
        hint = "Trade is open — click the item inside the trade window to offer it.";
    } else if (where === "equip")
      hint = "Click to <b>unequip</b> into your satchel.";
    else if (where === "trade")
      hint = "Offered in the current trade.";
    else if (where === "shop")
      hint = `Sell to Brann for <b>${item.value} g</b>.`;
    return `<div style="--rc:${col}">
      <div class="tt-name">${esc(item.name)}</div>
      <div class="tt-sub">${rar.name} ${SLOT_INFO[item.slot] ? SLOT_INFO[item.slot].name : item.slot} · Item Level ${item.ilvl}${item.cls ? ` · ${esc(getClass(item.cls).name)} only` : ""}</div>
      <div class="tt-stats">${lines.map((l) => `<div class="tt-stat">${esc(l)}</div>`).join("") || '<div class="tt-stat">No bonuses</div>'}</div>
      ${unique}
      ${compare}
      <div class="tt-row"><span>Value</span><b>${item.value} g</b></div>
      ${hint ? `<div class="tt-hint">${hint}</div>` : ""}
    </div>`;
  }
  _skillTipHTML(idx) {
    const cls = getClass(this.cls);
    const s = cls.skills[idx];
    if (!s)
      return "";
    const lv = this.char && this.char.level || 1;
    const locked = lv < (s.unlock || 1);
    return `<div style="--rc:${s.col || cls.color}">
      <div class="tt-name">${esc(s.name)}</div>
      <div class="tt-sub">${esc(cls.name)} skill · ${locked ? `Unlocks at level ${s.unlock}` : "Unlocked"}</div>
      <div class="tt-stats"><div class="tt-stat">${esc(s.desc)}</div></div>
      <div class="tt-row"><span>Key</span><b>${idx + 1}</b></div>
      <div class="tt-row"><span>Cost</span><b>${s.cost ? `${s.cost} ${cls.resName}` : `Generates ${s.gain || 0} ${cls.resName}`}</b></div>
      <div class="tt-row"><span>Cooldown</span><b>${s.cd}s</b></div>
      ${s.range || s.dist ? `<div class="tt-row"><span>Range</span><b>${s.range || s.dist}</b></div>` : ""}
      ${locked ? "" : '<div class="tt-hint">Press the key or click the slot to cast toward your cursor.</div>'}
    </div>`;
  }
  _onTipOver(e) {
    const it = e.target.closest("[data-tt-item]");
    if (it) {
      const found = this._itemById(it.dataset.ttItem);
      if (found) {
        const ctx = it.dataset.ttCtx || found.where;
        this._showTip(this._itemTipHTML(found.item, ctx), e.clientX, e.clientY);
      }
      return;
    }
    const sk = e.target.closest(".skill");
    if (sk) {
      if (sk.classList.contains("potion"))
        this._showTip(`<div style="--rc:#ff8a6a"><div class="tt-name">Hearth Elixir</div><div class="tt-sub">Consumable · Key Q</div><div class="tt-stats"><div class="tt-stat">Restores 48% of maximum health.</div></div><div class="tt-row"><span>In pouch</span><b>${this.char ? this.char.potions : 0} / 5</b></div><div class="tt-hint">4 second cooldown. Brann sells more for 18 g.</div></div>`, e.clientX, e.clientY);
      else
        this._showTip(this._skillTipHTML(Number(sk.dataset.skill)), e.clientX, e.clientY);
    }
  }
  _moveTip(e) {
    const tip = this.$("tooltip");
    if (tip.classList.contains("hidden"))
      return;
    this._placeTip(e.clientX, e.clientY);
  }
  _onTipOut(e) {
    if (e.relatedTarget && e.relatedTarget.closest && (e.relatedTarget.closest("[data-tt-item]") || e.relatedTarget.closest(".skill")))
      return;
    this._hideTip();
  }
  _showTip(html, x, y) {
    const tip = this.$("tooltip");
    if (!html) {
      this._hideTip();
      return;
    }
    tip.innerHTML = html;
    tip.classList.remove("hidden");
    this._placeTip(x, y);
  }
  _placeTip(x, y) {
    const tip = this.$("tooltip");
    const w = tip.offsetWidth || 300, h = tip.offsetHeight || 160;
    let px = x + 18, py = y + 16;
    if (px + w > window.innerWidth - 8)
      px = x - w - 14;
    if (py + h > window.innerHeight - 8)
      py = Math.max(8, window.innerHeight - h - 8);
    if (py < 8)
      py = 8;
    tip.style.left = `${px}px`;
    tip.style.top = `${py}px`;
  }
  _hideTip() {
    const tip = this.$("tooltip");
    if (tip)
      tip.classList.add("hidden");
  }
  resetSession() {
    this.char = null;
    this.stats = null;
    this.trade = null;
    this.who = null;
    this.party = null;
    this.pending = [];
    this.panel = null;
    this._renderPanel();
    this._cache = {};
    this.$("chat-log").innerHTML = "";
    this.$("toasts").innerHTML = "";
    this.selectedClass = null;
  }
}

// client/src/film.js
class Film {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.t = 0;
    this.shotT = 0;
    this.zoneId = "town";
    this.cam = { x: 700, y: 560, zoom: 1.15 };
    this.camInit = false;
    this.timers = [];
    this.look = { x: 0, y: 0 };
    this.zoomBias = 1;
    this.zoomBiasT = 1;
    this.zoomBiasAt = 0;
    this.drift = 0;
    this.ended = false;
    this.hints = [];
  }
  start(welcome) {
    this.active = true;
    this.ended = false;
    this.t = 0;
  }
  clearTimers() {
    for (const t of this.timers)
      clearTimeout(t);
    this.timers = [];
  }
  after(ms, fn) {
    const t = setTimeout(() => {
      if (this.active)
        fn();
    }, ms);
    this.timers.push(t);
    return t;
  }
  onZone(id) {
    this.zoneId = id;
    this.camInit = false;
    this.shotT = 0;
  }
  onState() {}
  onSnapshot() {}
  onFx(e) {
    if (!this.active || !e)
      return;
    if (e.ty === "bossPhase" || e.ty === "bossDie" || e.ty === "bossSlamCast" || e.ty === "bossEnrage") {
      const r = this.app.renderer;
      if (r)
        r.shake = Math.max(r.shake || 0, e.ty === "bossDie" ? 16 : 7);
    }
  }
  onMsg(m) {
    if (!this.active)
      return;
    const ui = this.app.ui;
    switch (m.ev) {
      case "title":
        ui.filmTitle(m.main || "", m.sub || "");
        if (this.app.audio && this.app.audio.sfx)
          this.app.audio.sfx("invite", { gain: 0.7 });
        if (m.dur)
          this.after(Math.max(200, m.dur * 1000 - 500), () => ui.filmTitle(""));
        break;
      case "caption":
        ui.filmCaption(m.text || "");
        if (m.dur !== 0)
          this.after((m.dur || 4.2) * 1000, () => {
            if (ui._film)
              ui.filmCaption("");
          });
        break;
      case "hint":
        ui.filmHint(m.text || "");
        break;
      case "zoom": {
        const r = this.app.renderer;
        this.zoomBias = Math.max(0.7, Math.min(1.5, Number(m.z) || 1));
        this.zoomBiasAt = performance.now();
        if (m.shake && r)
          r.shake = Math.max(r.shake || 0, Number(m.shake) || 0);
        break;
      }
      case "end":
        this.after(Number(m.hold || 0) * 1000, () => this.finish());
        break;
      default:
        break;
    }
  }
  finish() {
    if (this.ended)
      return;
    this.ended = true;
    const ui = this.app.ui;
    ui.filmTitle("Brimholt", "The Last Lantern Burns On");
    this.after(3500, () => {
      ui.filmTitle("");
      ui.filmCaption("");
    });
    this.after(4300, () => {
      this.active = false;
      this.ended = false;
      ui.filmHint("");
      ui.setFilm(false);
      if (this.app.audio && this.app.audio.setFilm)
        this.app.audio.setFilm(false);
    });
  }
  skip(force) {
    if (force) {
      this.clearTimers();
      this.finish();
    }
  }
  frame(dt, view) {
    if (!this.active)
      return;
    this.t += dt;
    this.shotT += dt;
    const me = view.me;
    const r = this.app.renderer;
    const base = r ? r.baseZoom() : 1.1;
    view.film = true;
    view.hover = null;
    view.mouse.hidden = true;
    view.mouse.hot = false;
    if (!me)
      return;
    const now = performance.now();
    const sinceBias = (now - this.zoomBiasAt) / 1000;
    const bias = sinceBias < 2.4 ? this.zoomBias : 1;
    const targetZoom = base * bias * 1.04;
    const c = this.cam;
    if (!this.camInit) {
      c.x = me.x;
      c.y = me.y - 8;
      c.zoom = targetZoom;
      this.camInit = true;
    } else {
      const k = 1 - Math.exp(-dt * 3.4);
      const sway = Math.sin(this.t * 0.55) * 14;
      const swayY = Math.cos(this.t * 0.41) * 9;
      c.x += (me.x + sway - c.x) * k;
      c.y += (me.y - 10 + swayY - c.y) * k;
      c.zoom += (targetZoom - c.zoom) * (1 - Math.exp(-dt * 2.2));
    }
    view.cam = c;
  }
}

// client/src/main.js
var LS_TOKEN = "brimholt_token_v1";
var LS_SAVE = "brimholt_save_v1";
var LS_MUTE = "brimholt_mute_v1";
var $ = (id) => document.getElementById(id);
var clamp3 = (v, a, b) => v < a ? a : v > b ? b : v;
var FILM_MODE = new URLSearchParams(location.search).has("film");
function rarNum(r) {
  if (typeof r === "number")
    return r;
  if (typeof r === "string") {
    const k = RARITY_INDEX[r.toLowerCase()];
    if (k !== undefined)
      return k;
    const n = Number(r);
    if (Number.isFinite(n))
      return n;
  }
  return 0;
}
function lsGet(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function lsSet(k, v) {
  try {
    if (v === null || v === undefined)
      localStorage.removeItem(k);
    else
      localStorage.setItem(k, v);
  } catch {}
}
(function softenSoftwareCanvas() {
  try {
    if (!/HeadlessChrome|HeadlessEdg/i.test(navigator.userAgent))
      return;
    let gpu = false;
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
      gpu = !!r && !/swiftshader|llvmpipe|software|basic render/i.test(r);
    }
    if (gpu)
      return;
    window.__softCanvas = true;
    const proto = CanvasRenderingContext2D.prototype;
    const d = Object.getOwnPropertyDescriptor(proto, "shadowBlur");
    if (!d || !d.set)
      return;
    Object.defineProperty(proto, "shadowBlur", {
      configurable: true,
      get() {
        return d.get.call(this);
      },
      set(v) {
        d.set.call(this, window.__softCanvas ? 0 : v);
      }
    });
  } catch {}
})();
var canvas = $("game");
var renderer = new Renderer(canvas);
var audio = new AudioEngine;
var state = {
  token: lsGet(LS_TOKEN) || null,
  cid: null,
  cls: null,
  name: null,
  ingame: false,
  everJoined: false,
  kicked: false,
  filmMode: FILM_MODE,
  zoneId: "town",
  zoneNpcs: [],
  you: null,
  myMeta: null,
  boss: null,
  bn: 0,
  party: null,
  oc: 0,
  hum: 0,
  ping: 0,
  snapWall: 0,
  snapAt: 0,
  ents: new Map,
  projs: new Map,
  loot: [],
  tels: [],
  pools: [],
  hover: null,
  near: { vendor: false, healer: false, lore: false, lootId: null, lootName: "", lootKind: "" },
  party: null,
  partyArr: [],
  lastCombatFxAt: -1e9,
  lastHeartbeat: 0,
  lastPing: 0,
  lastStatusAt: 0,
  muted: lsGet(LS_MUTE) === "1",
  optCd: {},
  save: null,
  titleShown: false,
  joinTries: 0
};
state.save = loadSave();
var self = { x: 700, y: 575, rx: 700, ry: 575, d: 0.5, walk: 0, moving: false, init: false, castAt: -1e9 };
var cam = { x: 690, y: 548, zoom: 1.2 };
var mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, hidden: false, hot: false };
var keys = Object.create(null);
var inputSeq = 0;
var lastInputKey = "";
var lastInputSent = 0;
var lastFrame = performance.now();
var app = {
  state,
  audio,
  renderer,
  self,
  cam,
  mouse,
  net: null,
  film: null,
  ui: null,
  saveInfo: null,
  actions: {}
};
app.saveInfo = state.save;
var ui = new UI(app);
app.ui = ui;
function loadSave() {
  const token = lsGet(LS_TOKEN);
  if (!token)
    return null;
  try {
    const raw = lsGet(LS_SAVE);
    const s = raw ? JSON.parse(raw) : {};
    return { token, name: s.name || "Wayfarer", cls: s.cls || "warden", level: s.level || 1, zone: s.zone || "town" };
  } catch {
    return { token, name: "Wayfarer", cls: "warden", level: 1, zone: "town" };
  }
}
function storeSave() {
  if (!state.token)
    return;
  if (state.filmMode)
    return;
  const info = state.save || (state.save = { token: state.token });
  info.token = state.token;
  if (state.name)
    info.name = state.name;
  if (state.cls)
    info.cls = state.cls;
  if (state.you && state.you.lv)
    info.level = state.you.lv;
  info.zone = state.zoneId || info.zone || "town";
  app.saveInfo = info;
  lsSet(LS_TOKEN, info.token);
  lsSet(LS_SAVE, JSON.stringify({ name: info.name, cls: info.cls, level: info.level, zone: info.zone }));
}
function clearSave() {
  state.token = null;
  state.save = null;
  app.saveInfo = null;
  lsSet(LS_TOKEN, null);
  lsSet(LS_SAVE, null);
}
var filmActive = () => !!(app.film && app.film.active);
var net = {
  ws: null,
  pendingJoin: null,
  retryT: 0,
  wantRejoin: false,
  connect(joinMsg) {
    this.pendingJoin = joinMsg;
    this.open();
  },
  open() {
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) {
      if (this.ws.readyState === 1 && this.pendingJoin)
        this.rawSend(this.pendingJoin);
      return;
    }
    let ws;
    try {
      ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
    } catch {
      this.scheduleRetry(1500);
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws)
        return;
      if (this.pendingJoin)
        this.rawSend(this.pendingJoin);
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws)
        return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      onMessage(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws)
        return;
      this.ws = null;
      onSocketClose();
    };
    ws.onerror = () => {};
  },
  rawSend(o) {
    try {
      if (this.ws && this.ws.readyState === 1)
        this.ws.send(JSON.stringify(o));
      return true;
    } catch {
      return false;
    }
  },
  send(o) {
    return this.rawSend(o);
  },
  scheduleRetry(ms) {
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => {
      if (!this.wantRejoin)
        return;
      if (state.token)
        this.pendingJoin = { t: "join", token: state.token };
      this.open();
    }, ms || 1400);
  },
  close() {
    this.wantRejoin = false;
    clearTimeout(this.retryT);
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
};
app.net = net;
function onSocketClose() {
  if (state.ingame && !state.kicked) {
    net.wantRejoin = true;
    ui.setDisconnected(true, "Connection lost — reconnecting to the vale…");
    net.scheduleRetry(1300);
  }
}
function sendJoin(msg) {
  net.wantRejoin = true;
  net.connect(msg);
}
function onJoinErr(msg) {
  const text = msg.text || "The gatekeepers turn you away.";
  if (msg.code === "token" || msg.code === "expired") {
    clearSave();
    net.wantRejoin = false;
    net.close();
    state.ingame = false;
    ui.showHud();
    ui.showTitle(null, "The vale does not remember you — begin anew.");
    ui.showTitle(null);
    return;
  }
  if (state.filmMode) {
    if (state.joinTries++ < 4) {
      sendJoin({ t: "join", name: "Mirelle " + Math.floor(10 + Math.random() * 89), cls: "embercaller", film: true });
    }
    return;
  }
  if (!state.ingame) {
    state.wantCreate = false;
    ui.showCreate();
    const el = $("create-error");
    if (el)
      el.textContent = text;
    net.wantRejoin = false;
  }
}
function onMessage(msg) {
  switch (msg.t) {
    case "welcome":
      onWelcome(msg);
      break;
    case "joinerr":
      onJoinErr(msg);
      break;
    case "st":
      onState(msg);
      break;
    case "s":
      onSnapshot(msg);
      break;
    case "fx":
      onFx(msg.e);
      break;
    case "chat":
      ui.chat(msg);
      break;
    case "toast":
      ui.toast(msg.kind, msg.text);
      break;
    case "invite":
      ui.invite(msg);
      break;
    case "tradeReq":
      ui.invite({ kind: "trade", from: msg.from, cls: msg.cls, lvl: msg.lvl });
      break;
    case "party": {
      state.party = msg.party || null;
      state.partyArr = state.party && state.party.members ? state.party.members : [];
      ui.setParty(state.party);
      if (ui.panel === "social")
        ui._renderPanel();
      break;
    }
    case "who":
      ui.setWho(msg.players, msg.online, msg.humans);
      break;
    case "trade":
      ui.setTrade(msg.trade);
      break;
    case "tradeEnd":
      ui.tradeEnd(msg.text);
      break;
    case "tradeDone":
      ui.tradeEnd();
      ui.toast("loot", msg.text || "Trade sealed.");
      break;
    case "sold":
      break;
    case "looted":
      break;
    case "zone":
      enterZone(msg.zone, msg.x, msg.y, msg.why || "gate");
      break;
    case "pong":
      if (msg.t0)
        state.ping = Math.max(0, Date.now() - msg.t0);
      break;
    case "film":
      if (app.film && app.film.onMsg)
        app.film.onMsg(msg);
      break;
    case "victory": {
      ui.toast("level", `${msg.boss || "The Gloamroot"} has fallen! ${msg.loot ? "Spoils lie where it stood." : ""}`, { life: 6000 });
      audio.sfx("victory", { vol: 0.8 });
      break;
    }
    case "kicked": {
      state.kicked = true;
      state.ingame = false;
      net.wantRejoin = false;
      net.close();
      ui.resetSession();
      app.saveInfo = state.save;
      ui.showHud();
      showTitleScreen(msg.text || "Your wayfarer has been resumed in another window.");
      break;
    }
    default:
      break;
  }
}
function onWelcome(msg) {
  const reconnect = state.ingame;
  const first = !state.everJoined;
  state.token = msg.token;
  state.cid = msg.cid;
  state.cls = msg.cls;
  state.name = msg.name;
  state.ingame = true;
  state.everJoined = true;
  state.kicked = false;
  state.pendingCreate = false;
  state.you = null;
  state.myMeta = null;
  state.optCd = {};
  state.party = null;
  state.partyArr = [];
  state.hover = null;
  state.ping = 0;
  if (!reconnect) {
    ui.resetSession();
    ui.setParty(null);
  }
  inputSeq = 0;
  lastInputKey = "";
  storeSave();
  ui.setIdentity(msg);
  ui.showHud();
  ui.setSoundLabel(state.muted);
  if (!reconnect || first) {}
  if (!reconnect) {
    state.optCd = {};
  }
  net.wantRejoin = true;
  enterZone(msg.zone, msg.x, msg.y, "welcome");
  if (audio.ready)
    audio.switchZone(msg.zone, true);
  if (state.muted)
    audio.setMuted(true);
  if (state.filmMode || msg.film) {
    if (!app.film)
      app.film = new Film(app);
    app.film.start(msg);
    ui.setFilm(true);
    audio.setFilm(true);
    unlockAudio();
  }
  if (!state.loopOn)
    startLoop();
  if (first)
    setTimeout(() => {
      if (state.ingame)
        sendPing();
    }, 800);
  state.lastStatusAt = 0;
}
function onState(msg) {
  ui.onState(msg);
  if (msg.char) {
    if (msg.char.level) {
      state.save = state.save || {};
      state.save.level = msg.char.level;
    }
    if (msg.char.zone)
      state.save = state.save || {};
    storeSave();
  }
  if (app.film && app.film.onState)
    app.film.onState(msg);
}
function enterZone(id, x, y, why) {
  const z = getZone(id);
  state.zoneId = id;
  state.zoneNpcs = (z.npcs || []).map((n) => ({ k: "npc", id: n.id, n: n.name, role: n.role, x: n.x, y: n.y, rx: n.x, ry: n.y }));
  state.ents.clear();
  state.projs.clear();
  state.loot = [];
  state.tels = [];
  state.pools = [];
  state.boss = null;
  state.bn = 0;
  state.hover = null;
  state.optCd = {};
  self.x = x;
  self.y = y;
  self.rx = x;
  self.ry = y;
  self.d = self.d || 0.5;
  self.init = true;
  self.moving = false;
  cam.x = x;
  cam.y = y;
  cam.zoom = renderer.baseZoom();
  renderer.buildZone(id);
  renderer.cam = cam;
  renderer.zoneBannerT = 0;
  ui.banner(id);
  audio.setZone(id);
  document.title = `Brimholt — ${z.name}`;
  state.lastCombatFxAt = -1e9;
  state.expeditionStart = 0;
  if (app.film && app.film.onZone)
    app.film.onZone(id, why);
  storeSave();
}
function onSnapshot(s) {
  if (!state.ingame)
    return;
  const nowMs = performance.now();
  const snapGap = state.snapWall ? nowMs - state.snapWall : 50;
  state.snapWall = nowMs;
  state.snapAt = Date.now();
  if (s.zn && s.zn !== state.zoneId)
    enterZone(s.zn, s.you.x, s.you.y, "gate");
  state.oc = s.oc || 0;
  state.hum = s.hum || 0;
  const you = s.you;
  state.you = you;
  state.boss = s.boss || null;
  state.bn = s.bn || 0;
  if (Array.isArray(s.pt)) {
    state.partyArr = s.pt;
    if (state.party)
      state.party.members = s.pt;
  } else if (state.partyArr && state.partyArr.length) {
    state.partyArr = [];
    state.party = null;
    ui.setParty(null);
    if (ui.panel === "social")
      ui._renderPanel();
  }
  ui.onStateSoft(you);
  if (you.alive) {
    const err = Math.hypot(you.x - self.x, you.y - self.y);
    if (!self.init || err > 90) {
      self.x = you.x;
      self.y = you.y;
      if (err > 90) {
        self.rx = self.x;
        self.ry = self.y;
      }
    } else {
      const k = clamp3(snapGap / 50 * 0.1, 0.1, 0.5);
      self.x += (you.x - self.x) * k;
      self.y += (you.y - self.y) * k;
    }
  } else {
    self.x = you.x;
    self.y = you.y;
    self.moving = false;
  }
  self.init = true;
  const seen = new Set;
  for (const e of s.ents || []) {
    if (e.k === "p" && e.id === state.cid) {
      state.myMeta = e;
      continue;
    }
    seen.add(e.id);
    let v = state.ents.get(e.id);
    if (!v) {
      v = { rx: e.x, ry: e.y, walk: 0, moving: false, lastX: e.x, lastY: e.y };
      state.ents.set(e.id, v);
    }
    const dist = Math.hypot(e.x - v.lastX, e.y - v.lastY);
    if (dist > 0.3 && dist < 200)
      v.walk += dist * (e.k === "p" ? 0.055 : 0.072);
    v.moving = dist > 1 || e.st === "chase" || e.st === "mv" || e.st === "act";
    v.lastX = e.x;
    v.lastY = e.y;
    Object.assign(v, e);
    v._tx = e.x;
    v._ty = e.y;
  }
  for (const id of Array.from(state.ents.keys()))
    if (!seen.has(id))
      state.ents.delete(id);
  state.loot = s.lt ? s.lt.map((l) => l.rar !== undefined && typeof l.rar !== "number" ? { ...l, rar: rarNum(l.rar) } : l) : [];
  const pseen = new Set;
  for (const pr of s.pr || []) {
    pseen.add(pr.id);
    let v = state.projs.get(pr.id);
    if (!v) {
      v = { id: pr.id, x: pr.x, y: pr.y, _tx: pr.x, _ty: pr.y, vx: pr.vx, vy: pr.vy, sk: pr.sk, ot: pr.ot, c: pr.c };
      state.projs.set(pr.id, v);
    } else {
      v._tx = pr.x;
      v._ty = pr.y;
      v.vx = pr.vx;
      v.vy = pr.vy;
      v.sk = pr.sk;
      v.c = pr.c;
      v.ot = pr.ot;
    }
  }
  for (const id of Array.from(state.projs.keys()))
    if (!pseen.has(id))
      state.projs.delete(id);
  state.tels = (s.tel || []).map((t) => ({ id: t.id, k: t.k, x: t.x, y: t.y, dir: t.d || 0, arc: t.a || 0, r: t.r, l: t.l, len: t.l, w: t.w, t: t.t, dur: t.dur, c: t.c, own: t.own, pl: !!t.pl }));
  state.pools = s.pl || [];
  state.snapReceivedAt = nowMs;
  if (app.film && app.film.onSnapshot)
    app.film.onSnapshot(s);
}
var COMBAT_FX = new Set(["hit", "shield", "nova", "boom", "slam", "slash", "mSlash", "claw", "spit"]);
var lastHitSfxAt = 0;
function skillNameOf(clsId, sk) {
  const c = getClass(clsId);
  const s = c.skills.find((x) => x.id === sk);
  return s ? s.name : "";
}
function onFx(e) {
  if (!e || !e.ty)
    return;
  if (typeof e.rar === "string")
    e.rar = rarNum(e.rar);
  renderer.addFx(e);
  if (app.film && app.film.onFx)
    app.film.onFx(e);
  if (!state.ingame)
    return;
  const ty = e.ty;
  const nowMs = performance.now();
  const mine = e.id === state.cid || e.tgt === state.cid || e.k === "p" && e.tgt === state.cid;
  const pan = clamp3(((e.x ?? e.tx ?? self.x) - cam.x) / 950, -0.7, 0.7);
  if (COMBAT_FX.has(ty))
    state.lastCombatFxAt = nowMs;
  switch (ty) {
    case "cast": {
      if (e.id === state.cid)
        ui.flashCast(skillNameOf(e.cls || state.cls, e.sk), getClass(e.cls || state.cls).color);
      audio.sfx(e.sk, { gain: e.id === state.cid ? 0.95 : 0.5, pan });
      state.lastCombatFxAt = nowMs;
      break;
    }
    case "hit": {
      if (e.k === "p") {
        const onMe = e.tgt === state.cid;
        if (onMe) {
          if (nowMs - lastHitSfxAt > 90) {
            audio.sfx("playerHurt", { gain: 0.85, pan: 0 });
            lastHitSfxAt = nowMs;
          }
        } else
          audio.sfx("playerHurt", { gain: 0.28, pan });
      } else if (nowMs - lastHitSfxAt > 55) {
        audio.sfx("hit", { gain: e.crit ? 0.85 : 0.55, pan });
        lastHitSfxAt = nowMs;
      }
      break;
    }
    case "shield":
      audio.sfx("wardBreak", { gain: 0.5, pan });
      break;
    case "die": {
      if (e.k === "p")
        audio.sfx("playerDie", { gain: e.id === state.cid ? 0.9 : 0.4, pan });
      else if (e.boss) {
        audio.sfx("bossDie", { gain: 0.9 });
      } else if (e.elite)
        audio.sfx("eliteDie", { gain: 0.7, pan });
      else
        audio.sfx("monsterDie", { gain: 0.55, pan });
      break;
    }
    case "bossSlamCast":
      audio.sfx("bossRoar", { gain: 0.55 });
      audio.sfx("telegraph", { gain: 0.6 });
      break;
    case "bossVolley":
      audio.sfx("telegraphWarn", { gain: 0.6 });
      break;
    case "bossBeams":
      audio.sfx("telegraphWarn", { gain: 0.55 });
      break;
    case "bossAdds":
      audio.sfx("bossRoar", { gain: 0.7 });
      break;
    case "bossPhase":
      audio.sfx("bossPhase", { gain: 0.85 });
      break;
    case "bossEnrage":
      audio.sfx("enrage", { gain: 0.8 });
      break;
    case "bloomPop":
      audio.sfx("bloomPop", { gain: 0.55, pan });
      break;
    case "wardBreak":
      audio.sfx("wardBreak", { gain: 0.7, pan });
      break;
    case "boom":
    case "slam":
      if (nowMs - lastHitSfxAt > 70) {
        audio.sfx("meteorHit", { gain: 0.32, pan });
        lastHitSfxAt = nowMs;
      }
      break;
    case "smoke":
      audio.sfx("smoke", { gain: 0.6, pan });
      break;
    case "level":
      audio.sfx("levelUp", { gain: 0.8 });
      break;
    case "lvl":
      if (e.id === state.cid)
        audio.sfx("levelUp", { gain: 0.85 });
      break;
    case "drop":
      audio.sfx("drop", { gain: 0.45, pan });
      break;
    case "gold":
      if (e.id === state.cid)
        audio.sfx("gold", { gain: 0.6 });
      break;
    case "pick":
      audio.sfx("pick", { gain: 0.55 });
      break;
    case "equip":
      if (e.id === state.cid)
        audio.sfx("equip", { gain: 0.7 });
      break;
    case "buy":
      if (e.id === state.cid)
        audio.sfx("buy", { gain: 0.6 });
      break;
    case "sell":
      if (e.id === state.cid)
        audio.sfx("sell", { gain: 0.55 });
      break;
    case "potion":
      if (e.id === state.cid)
        audio.sfx("potion", { gain: 0.7 });
      break;
    case "talent":
      audio.sfx("talent", { gain: 0.7 });
      break;
    case "heal":
      if (e.potion && e.id !== state.cid)
        audio.sfx("potion", { gain: 0.35, pan });
      break;
    case "gate":
      audio.sfx("gate", { gain: 0.45 });
      break;
    case "fizzle":
      if (e.id === state.cid)
        audio.sfx("error", { gain: 0.3 });
      break;
    default:
      break;
  }
}
function castSkill(idx) {
  if (!state.ingame || filmActive())
    return;
  if (ui.panel)
    return;
  const you = state.you;
  if (!you || !you.alive)
    return;
  const cls = getClass(state.cls);
  const s = cls.skills[idx];
  if (!s)
    return;
  if ((you.lv || 1) < (s.unlock || 1)) {
    ui.skillDeny(idx);
    ui.toast("info", `${s.name} unlocks at level ${s.unlock}.`, { life: 1500 });
    return;
  }
  if (cdLeft(idx) > 0.05) {
    ui.skillDeny(idx);
    return;
  }
  if (you.res + 0.5 < (s.cost || 0)) {
    ui.skillDeny(idx);
    ui.toast("warn", `Not enough ${cls.resName}.`, { life: 1400 });
    return;
  }
  const [wx, wy] = renderer.screenToWorld(mouse.x, mouse.y);
  let dx = wx - self.x, dy = wy - self.y;
  const m = Math.hypot(dx, dy);
  if (m < 2) {
    dx = Math.cos(self.d);
    dy = Math.sin(self.d);
  } else {
    dx /= m;
    dy /= m;
  }
  self.d = Math.atan2(dy, dx);
  self.castAt = performance.now();
  state.optCd[idx] = performance.now() + (s.cd || 0.4) * 1000 * 0.9;
  net.send({ t: "cast", skill: idx, dx: Math.round(dx * 1000) / 1000, dy: Math.round(dy * 1000) / 1000, tx: Math.round(wx), ty: Math.round(wy) });
  ui.skillFlash(idx);
}
function cdLeft(idx) {
  let base = 0;
  const cds = state.you && state.you.cds;
  if (cds && cds[idx] !== undefined) {
    const since = (performance.now() - state.snapWall) / 1000;
    base = Math.max(0, cds[idx] - since);
  }
  const opt = state.optCd[idx] ? (state.optCd[idx] - performance.now()) / 1000 : 0;
  return Math.max(base, opt);
}
function usePotionAction() {
  if (!state.ingame || filmActive() || !state.you || !state.you.alive)
    return;
  net.send({ t: "use" });
}
function pickupById(id) {
  if (!id)
    return;
  net.send({ t: "pickup", id });
}
function pickupKey() {
  if (!state.ingame || filmActive() || ui.panel)
    return;
  if (state.near.lootId) {
    pickupById(state.near.lootId);
    return;
  }
  let best = null, bd = 1e9;
  for (const l of state.loot) {
    if (l.k === "g")
      continue;
    const d = Math.hypot(l.x - self.x, l.y - self.y);
    const reach = l.k === "p" ? 150 : 135;
    if (d <= reach && d < bd) {
      bd = d;
      best = l;
    }
  }
  if (best)
    pickupById(best.id);
}
function findNpc(id) {
  return state.zoneNpcs.find((n) => n.id === id || n.role === id) || null;
}
function talkTo(idOrRole) {
  const npc = findNpc(idOrRole);
  if (!npc)
    return;
  const d = Math.hypot(npc.x - self.x, npc.y - self.y);
  if (d > 255)
    return;
  if (npc.role === "vendor") {
    ui.openPanel("shop");
  } else if (npc.role === "healer") {
    net.send({ t: "heal" });
  } else if (npc.role === "lore") {
    ui.openPanel("lore");
  }
}
function interactKey() {
  if (!state.ingame || filmActive() || ui.panel)
    return;
  const n = state.near;
  if (n.lore)
    talkTo("mira");
  else if (n.healer)
    talkTo("elowen");
  else if (n.vendor)
    talkTo("brann");
  else if (n.lootId)
    pickupById(n.lootId);
}
app.actions = {
  continue() {
    const save = app.saveInfo || state.save;
    if (!save || !save.token) {
      ui.showCreate();
      return;
    }
    ui.setTitleOnline("Answering the lantern’s call…");
    state.joinTries = 0;
    sendJoin({ t: "join", token: save.token });
  },
  create(name, cls) {
    if (state.filmMode)
      return;
    state.joinTries = 0;
    sendJoin({ t: "join", name, cls });
  },
  toggleSound() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    lsSet(LS_MUTE, state.muted ? "1" : "0");
    ui.setSoundLabel(state.muted);
    return state.muted;
  },
  respawn() {
    net.send({ t: "respawn" });
  },
  cast(i) {
    castSkill(i);
  },
  usePotion() {
    usePotionAction();
  },
  equip(id) {
    if (id)
      net.send({ t: "equip", itemId: id });
  },
  unequip(slot) {
    if (slot)
      net.send({ t: "unequip", slot });
  },
  sell(id) {
    if (id)
      net.send({ t: "sell", itemId: id });
  },
  sellJunk() {
    net.send({ t: "sell_junk" });
  },
  buyPotion() {
    net.send({ t: "buy", what: "potion" });
  },
  chooseTalent(idx) {
    net.send({ t: "choose_talent", idx: Number(idx) || 0 });
  },
  who() {
    net.send({ t: "who" });
  },
  partyInvite(name) {
    if (name)
      net.send({ t: "party", action: "invite", name });
  },
  partyLeave() {
    net.send({ t: "party", action: "leave" });
  },
  tradeRequest(name) {
    if (name)
      net.send({ t: "trade", action: "request", name });
  },
  tradeOffer(id) {
    if (id)
      net.send({ t: "trade", action: "offerItem", itemId: id });
  },
  tradeRemove(id) {
    if (id)
      net.send({ t: "trade", action: "removeItem", itemId: id });
  },
  tradeGold(g) {
    net.send({ t: "trade", action: "gold", gold: Math.max(0, Math.floor(Number(g) || 0)) });
  },
  tradeLock() {
    net.send({ t: "trade", action: "lock" });
  },
  tradeCancel(silent) {
    if (!silent || true)
      net.send({ t: "trade", action: "cancel" });
  },
  acceptInvite() {
    net.send({ t: "party", action: "accept" });
  },
  declineInvite() {
    net.send({ t: "party", action: "decline" });
  },
  acceptTrade() {
    net.send({ t: "trade", action: "accept" });
  },
  declineTrade() {
    net.send({ t: "trade", action: "decline" });
  },
  chat(text) {
    if (text)
      net.send({ t: "chat", text });
  },
  skipFilm() {
    if (app.film && app.film.skip)
      app.film.skip(true);
  }
};
function sendPing() {
  state.lastPing = performance.now();
  net.send({ t: "ping", t0: Date.now() });
}
var MOVE_CODES = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA"))
    return;
  if (ui.isTyping())
    return;
  if (e.code)
    keys[e.code] = true;
  if (e.repeat) {
    if (MOVE_CODES.has(e.code))
      e.preventDefault();
    return;
  }
  if (!state.everJoined && !state.ingame)
    return;
  if (e.code === "Escape") {
    if (ui.panel) {
      ui.closePanel();
      e.preventDefault();
      return;
    }
    if (filmActive()) {
      app.actions.skipFilm();
      e.preventDefault();
      return;
    }
    return;
  }
  if (!state.ingame)
    return;
  if (e.code === "Enter") {
    if (!ui.panel && !filmActive()) {
      ui.openChat();
      e.preventDefault();
    }
    return;
  }
  if (filmActive())
    return;
  switch (e.code) {
    case "KeyM":
      app.actions.toggleSound();
      break;
    case "KeyC":
      ui.togglePanel("char");
      break;
    case "KeyB":
    case "KeyI":
      ui.togglePanel("bag");
      break;
    case "KeyT":
      ui.togglePanel("talent");
      break;
    case "KeyP":
      ui.togglePanel("social");
      break;
    case "KeyQ":
      usePotionAction();
      e.preventDefault();
      break;
    case "KeyF":
      pickupKey();
      break;
    case "KeyE":
      interactKey();
      break;
    default: {
      const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (m) {
        castSkill(Number(m[1]) - 1);
        e.preventDefault();
      } else if (MOVE_CODES.has(e.code))
        e.preventDefault();
    }
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code)
    delete keys[e.code];
});
window.addEventListener("blur", () => {
  for (const k in keys)
    delete keys[k];
});
window.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
canvas.addEventListener("mousedown", (e) => {
  if (e.button !== 0 && e.button !== 2)
    return;
  if (!state.ingame || filmActive() || ui.panel)
    return;
  if (e.button === 2) {
    castSkill(0);
    return;
  }
  const h = state.hover;
  if (h) {
    if (h.kind === "loot") {
      pickupById(h.id);
      return;
    }
    if (h.kind === "npc") {
      talkTo(h.id);
      return;
    }
  }
  castSkill(0);
});
window.addEventListener("contextmenu", (e) => {
  if (state.ingame)
    e.preventDefault();
});
function unlockAudio() {
  if (audio.ready && audio.ctx && audio.ctx.state === "running")
    return;
  audio.setMuted(state.muted);
  audio.unlock().then(() => {
    if (state.ingame)
      audio.switchZone(state.zoneId, true);
    else
      audio.switchZone("town", true);
  });
}
window.addEventListener("pointerdown", unlockAudio, true);
window.addEventListener("keydown", unlockAudio, true);
window.addEventListener("resize", () => {
  renderer.resize();
});
function refreshTitleStatus() {
  if (state.ingame)
    return;
  const now = Date.now();
  if (now - state.lastStatusAt < 5000)
    return;
  state.lastStatusAt = now;
  fetch("/api/status", { cache: "no-store" }).then((r) => r.json()).then((st) => {
    if (state.ingame)
      return;
    if (!st || !st.ok) {
      ui.setTitleOnline("The vale sleeps — server unreachable.");
      return;
    }
    const on = st.online || 0, hum = st.humans || 0;
    ui.setTitleOnline(`${on} ${on === 1 ? "soul" : "souls"} in the vale · ${hum} ${hum === 1 ? "wayfarer" : "wayfarers"} playing now`);
    if (st.bots !== undefined && hum === 0 && on > 0)
      ui.setTitleOnline(`${on} souls wander the vale…`);
  }).catch(() => {
    if (!state.ingame)
      ui.setTitleOnline("The vale sleeps — server unreachable. Retrying…");
  });
}
function showTitleScreen(onlineText) {
  state.ingame = false;
  state.titleShown = true;
  ui.showHud();
  ui.showTitle(app.saveInfo || null, onlineText);
  refreshTitleStatus();
}
function stepSelf(dt, nowMs) {
  if (!state.ingame)
    return;
  const you = state.you;
  const control = !filmActive() && !ui.panel && !ui.isTyping();
  let ix = 0, iy = 0;
  if (control && you && you.alive) {
    if (keys.KeyD || keys.ArrowRight) {
      ix += 1;
      iy -= 1;
    }
    if (keys.KeyA || keys.ArrowLeft) {
      ix -= 1;
      iy += 1;
    }
    if (keys.KeyS || keys.ArrowDown) {
      ix += 1;
      iy += 1;
    }
    if (keys.KeyW || keys.ArrowUp) {
      ix -= 1;
      iy -= 1;
    }
  }
  const mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
  }
  if (you && you.stun > 0.04) {
    ix = 0;
    iy = 0;
  }
  const dirKey = `${Math.round(ix * 100) / 100},${Math.round(iy * 100) / 100}`;
  if (you && you.alive) {
    const dirty = dirKey !== lastInputKey;
    const keep = (ix !== 0 || iy !== 0) && nowMs - lastInputSent > 140;
    if (dirty || keep) {
      inputSeq++;
      lastInputKey = dirKey;
      lastInputSent = nowMs;
      net.send({ t: "in", x: ix, y: iy, seq: inputSeq });
    }
  }
  if (ix !== 0 || iy !== 0) {
    const speed = you && you.spd || getClass(state.cls).speed;
    const [nx, ny] = collideCircle(state.zoneId, self.x + ix * speed * dt, self.y + iy * speed * dt, 16);
    const moved = Math.hypot(nx - self.x, ny - self.y);
    self.x = nx;
    self.y = ny;
    if (moved > 0.01) {
      self.d = Math.atan2(iy, ix);
      self.moving = true;
      self.walk += speed * dt * 0.046;
    } else
      self.moving = false;
  } else {
    self.moving = false;
  }
}
function stepRemote(dt) {
  const k = 1 - Math.exp(-dt * 17);
  for (const v of state.ents.values()) {
    if (v._tx !== undefined) {
      v.rx += (v._tx - v.rx) * k;
      v.ry += (v._ty - v.ry) * k;
    }
    v.x = v.rx;
    v.y = v.ry;
  }
  self.rx += (self.x - self.rx) * Math.min(1, dt * 24);
  self.ry += (self.y - self.ry) * Math.min(1, dt * 24);
  const pk = 1 - Math.exp(-dt * 11);
  for (const p of state.projs.values()) {
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (p._tx !== undefined) {
      p.x += (p._tx - p.x) * pk;
      p.y += (p._ty - p.y) * pk;
    }
  }
}
function stepCamera(dt) {
  if (filmActive())
    return;
  const base = renderer.baseZoom();
  let tx = self.rx, ty = self.ry - 6;
  if (state.ingame && !ui.panel && !ui.isTyping() && state.you && state.you.alive) {
    const hw = renderer.w / 2, hh = renderer.h / 2;
    tx += clamp3((mouse.x - hw) / hw, -1, 1) * 58;
    ty += clamp3((mouse.y - hh) / hh, -1, 1) * 38;
  }
  const k = 1 - Math.exp(-dt * 6.2);
  if (!cam.init) {
    cam.x = tx;
    cam.y = ty;
    cam.zoom = base;
    cam.init = true;
  }
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.zoom += (base - cam.zoom) * (1 - Math.exp(-dt * 3));
}
function computeHover(ents) {
  const z = cam.zoom, { x: mx, y: my } = mouse;
  let best = null, bestD = 1e9;
  const test = (kind, id, wx, wy, ox, oy, rx, ry, mul) => {
    const [sx, sy] = renderer.wp(wx, wy);
    const dx = (mx - (sx + ox * z)) / (rx * z);
    const dy = (my - (sy + oy * z)) / (ry * z);
    const d = dx * dx + dy * dy;
    if (d <= 1 && d * mul < bestD) {
      bestD = d * mul;
      best = { kind, id };
    }
  };
  for (const l of state.loot) {
    const reach = l.k === "g" ? 112 : 150;
    if (Math.hypot(l.x - self.x, l.y - self.y) > reach)
      continue;
    test("loot", l.id, l.x, l.y, 0, -15, 25, 25, 0.75);
  }
  for (const n of state.zoneNpcs) {
    if (Math.hypot(n.x - self.x, n.y - self.y) > 320)
      continue;
    test("npc", n.id, n.x, n.y, 0, -54, 32, 62, 1);
  }
  for (const e of ents) {
    if (e.k === "m") {
      const sc = e.sc || 1;
      const top = (e.ty === "gloamroot" ? 170 : 70) * sc;
      test("m", e.id, e.x, e.y, 0, -top * 0.5, Math.max(30, top * 0.44), top * 0.62, 1.05);
    } else if (e.k === "p" && !e.isSelf) {
      test("p", e.id, e.x, e.y, 0, -48, 26, 50, 1.2);
    }
  }
  return best;
}
function computeNear() {
  const near = state.near;
  near.vendor = near.healer = near.lore = false;
  near.lootId = null;
  near.lootName = "";
  near.lootKind = "";
  if (!state.ingame || filmActive()) {
    ui.showNear(near);
    return;
  }
  if (state.zoneId === "town") {
    let bestN = null, bestNd = 250;
    for (const n of state.zoneNpcs) {
      const d = Math.hypot(n.x - self.x, n.y - self.y);
      if (d <= bestNd) {
        bestNd = d;
        bestN = n;
      }
    }
    if (bestN)
      near[bestN.role] = true;
  }
  let best = null, bd = 1e9;
  for (const l of state.loot) {
    if (l.k === "g")
      continue;
    const d = Math.hypot(l.x - self.x, l.y - self.y);
    const maxD = l.k === "p" ? 150 : 132;
    if (d <= maxD && d < bd) {
      bd = d;
      best = l;
    }
  }
  if (best) {
    near.lootId = best.id;
    near.lootKind = best.k;
    near.lootName = best.n || "";
  }
  ui.showNear(near);
}
function buildSelfEnt(you) {
  const mm = state.myMeta;
  const casting = performance.now() - self.castAt < 300;
  return {
    k: "p",
    id: state.cid,
    n: state.name,
    cl: state.cls,
    lv: you ? you.lv : 1,
    x: self.rx,
    y: self.ry,
    rx: self.rx,
    ry: self.ry,
    d: self.d,
    hp: you ? you.hp : 1,
    mhp: you ? you.mhp : 1,
    st: !you ? "idle" : !you.alive ? "dead" : self.moving ? "mv" : casting ? "cast" : "idle",
    bf: mm ? mm.bf : [],
    vis: mm ? mm.vis : [],
    sh: mm ? mm.sh : 0,
    film: 0,
    inv: you ? !!you.inv : false,
    isSelf: true,
    walk: self.walk,
    moving: self.moving
  };
}
function buildView(dt) {
  const you = state.you;
  const ents = [];
  for (const v of state.ents.values())
    ents.push(v);
  for (const n of state.zoneNpcs)
    ents.push(n);
  const meEnt = buildSelfEnt(you);
  if (you)
    ents.push(meEnt);
  const projs = Array.from(state.projs.values());
  const nowMs = performance.now();
  const snapsAge = (nowMs - state.snapWall) / 1000;
  const snapAge = clamp3(snapsAge, 0, 0.3);
  const tels = state.tels.map((t) => t.t !== undefined ? { ...t, t: Math.max(0, t.t - snapAge) } : t);
  const pools = state.pools.map((p) => p.t !== undefined ? { ...p, t: Math.max(0, p.t - snapAge) } : p);
  renderer.cam = cam;
  const hover = state.ingame && !filmActive() && !ui.panel ? computeHover(ents) : null;
  state.hover = hover;
  mouse.hidden = !!ui.panel || ui.isTyping() || filmActive() || !state.ingame;
  mouse.hot = !!hover;
  const view = {
    title: false,
    zoneId: state.zoneId,
    cam,
    me: you ? meEnt : null,
    ents,
    loot: state.loot,
    projs,
    tels,
    pools,
    boss: state.boss,
    bn: state.bn,
    party: state.partyArr || [],
    hover,
    mouse: { x: mouse.x, y: mouse.y, down: false, hidden: mouse.hidden, hot: mouse.hot },
    film: filmActive(),
    w: renderer.w,
    h: renderer.h
  };
  if (filmActive()) {
    view.me = meEnt;
    if (app.film && app.film.frame)
      app.film.frame(dt, view);
  }
  return view;
}
function updateMinimap(view) {
  const mm = $("minimap");
  if (!mm)
    return;
  const size = 156;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(size * dpr);
  if (mm.width !== px || mm.height !== px) {
    mm.width = px;
    mm.height = px;
  }
  const ctx = mm.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.drawMinimap(ctx, view, size);
}
function audioFrame(nowMs) {
  const you = state.you;
  if (state.ingame && nowMs - state.lastCombatFxAt < 3200)
    audio.setCombat(1);
  else
    audio.setCombat(0);
  const boss = state.boss;
  audio.setBoss(boss && boss.alive ? boss.w ? 2 : boss.ph || 1 : 0);
  if (state.ingame && you && you.alive && you.mhp > 0 && you.hp / you.mhp < 0.28) {
    if (nowMs - state.lastHeartbeat > 1100) {
      state.lastHeartbeat = nowMs;
      audio.sfx("heartbeat", { vol: 0.45 });
    }
  }
}
var mmT = 0;
var nearT = 0;
var uiT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp3((now - lastFrame) / 1000, 0.001, 0.1);
  lastFrame = now;
  const nowMs = performance.now();
  if (state.ingame) {
    stepSelf(dt, nowMs);
    stepRemote(dt);
    stepCamera(dt);
    if (state.you && nowMs - state.lastPing > 2500 && net.ws && net.ws.readyState === 1)
      sendPing();
  }
  let view;
  if (state.ingame) {
    view = buildView(dt);
    renderer.update(dt, view);
    renderer.draw(view);
    if (!filmActive()) {
      nearT += dt;
      if (nearT > 0.08) {
        nearT = 0;
        computeNear();
      }
    }
    mmT += dt;
    if (mmT > 0.066 && !filmActive()) {
      mmT = 0;
      updateMinimap(view);
    }
    if (!filmActive() && state.you) {
      ui.updateFrame({
        you: state.you,
        buffs: state.myMeta ? state.myMeta.bf : [],
        party: state.partyArr || [],
        boss: state.boss,
        bn: state.bn,
        zoneId: state.zoneId,
        oc: state.oc,
        hum: state.hum,
        ping: state.ping
      });
    }
    audioFrame(nowMs);
  } else {
    renderer.cam = cam;
    renderer.update(dt, null);
    renderer.draw({ title: true, w: renderer.w, h: renderer.h });
    uiT += dt;
    if (uiT > 0.5) {
      uiT = 0;
      refreshTitleStatus();
    }
  }
}
function startLoop() {
  if (state.loopOn)
    return;
  state.loopOn = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
function boot() {
  renderer.resize();
  ui.setSoundLabel(state.muted);
  audio.setMuted(state.muted);
  if (state.filmMode) {
    ui.bootDone();
    sendJoin({ t: "join", name: "Mirelle", cls: "embercaller", film: true });
    startLoop();
    return;
  }
  ui.bootDone();
  setTimeout(() => {
    ui.showTitle(app.saveInfo, "Seeking the lantern-light…");
    refreshTitleStatus();
    startLoop();
  }, 260);
}
window.__bh = { state, self, cam, mouse, renderer, audio, ui, app, net };
boot();
