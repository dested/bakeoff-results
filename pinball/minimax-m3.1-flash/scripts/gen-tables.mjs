/**
 * Table generator.
 *
 * Builds pinball tables as JSON documents (the format the game loads).
 * Run with:  node scripts/gen-tables.mjs
 *
 * Every table is described declaratively here; the JSON in src/tables is the
 * artefact that ships, so a new table can also be hand-edited or generated
 * from a prompt later on.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../src/tables');

const R = (d) => (d * Math.PI) / 180;
const pt = (x, y) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100];

/** Sample an arc into points. Angles in degrees, screen space (y down). */
function arc(cx, cy, r, a0, a1, stepDeg = 6) {
  const out = [];
  const total = a1 - a0;
  const n = Math.max(2, Math.ceil(Math.abs(total) / stepDeg));
  for (let i = 0; i <= n; i++) {
    const a = R(a0 + (total * i) / n);
    out.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return out;
}

/** Offset a polyline left/right by half-width, mitred at the joints. */
function offset(pts, half) {
  const p = pts.map(([x, y]) => ({ x, y }));
  const n = p.length;
  const dirs = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[i + 1].x - p[i].x;
    const dy = p[i + 1].y - p[i].y;
    const l = Math.hypot(dx, dy) || 1;
    dirs.push({ x: dx / l, y: dy / l });
  }
  const res = [];
  for (let i = 0; i < n; i++) {
    const d0 = dirs[Math.max(0, i - 1)];
    const d1 = dirs[Math.min(dirs.length - 1, i)];
    let nx = -(d0.y + d1.y);
    let ny = d0.x + d1.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const cosHalf = Math.max(0.35, nx * -(d0.y) + ny * d0.x);
    const scale = half / cosHalf;
    res.push(pt(p[i].x + nx * scale, p[i].y + ny * scale));
  }
  return res;
}

/** A channel: two rails either side of a centre line. */
function channel(centre, width) {
  return { left: offset(centre, width / 2), right: offset(centre, -width / 2) };
}

const W = 920;
const H = 1120;
const CX = 460;
const CY = 430;
const R_OUT = 405; // outer dome radius
const R_IN = 360; // gutter inner wall radius
const LEFT = 55;
const RIGHT = 865;
const DIV = 795; // shooter lane divider (playfield right wall)

const VARIANTS = {
  requiem: {
    name: 'NEON REQUIEM',
    subtitle: 'A requiem for the last arcade',
    blurb: 'Cold chrome, violet haze and three pop bumpers that never stop singing.',
    theme: {
      bg: '#0b0716',
      bg2: '#1d1040',
      accent: '#ff3d9a',
      accent2: '#39e6ff',
      accent3: '#ffd447',
      metal: '#dfe7f2',
      rail: '#a9bdd4',
      glow: '#8b5cf6',
    },
    bumpers: [
      { x: 460, y: 600, r: 40 },
      { x: 345, y: 700, r: 38 },
      { x: 575, y: 700, r: 38 },
    ],
    rampY: 820,
    bank: { x: 460, y: 500, n: 3, gap: 60, w: 36, h: 16 },
    lanes: 5,
    accentTargets: [
      { x: 268, y: 604, r: 13 },
      { x: 652, y: 604, r: 13 },
    ],
    art: { style: 'neon', caption: 'REQUIEM // 1994' },
  },
  orchard: {
    name: 'IRON ORCHARD',
    subtitle: 'Harvest season, permanently',
    blurb: 'Rust, brass and a bumper cluster growing out of a dead orchard.',
    theme: {
      bg: '#0d1207',
      bg2: '#22330f',
      accent: '#ffb03a',
      accent2: '#7dff9b',
      accent3: '#ff5f4d',
      metal: '#e8e2cf',
      rail: '#b9a37a',
      glow: '#8fbf4d',
    },
    bumpers: [
      { x: 460, y: 585, r: 44 },
      { x: 330, y: 705, r: 36 },
      { x: 590, y: 705, r: 36 },
    ],
    rampY: 830,
    bank: { x: 460, y: 470, n: 4, gap: 56, w: 34, h: 16 },
    lanes: 4,
    accentTargets: [
      { x: 258, y: 596, r: 13 },
      { x: 662, y: 596, r: 13 },
    ],
    art: { style: 'organic', caption: 'ORCHARD // HARVEST' },
  },
  vesper: {
    name: 'VESPER BELL',
    subtitle: 'The bell tolls for the third ball',
    blurb: 'Deep indigo, a silver bell and a gutter that rings all the way around.',
    theme: {
      bg: '#060a18',
      bg2: '#152a5c',
      accent: '#ffd447',
      accent2: '#7aa8ff',
      accent3: '#ff5f8f',
      metal: '#e6ecff',
      rail: '#9fb2d8',
      glow: '#3f6dff',
    },
    bumpers: [
      { x: 460, y: 610, r: 38 },
      { x: 360, y: 690, r: 40 },
      { x: 560, y: 690, r: 40 },
    ],
    rampY: 812,
    bank: { x: 460, y: 520, n: 3, gap: 64, w: 38, h: 16 },
    lanes: 6,
    accentTargets: [
      { x: 274, y: 612, r: 13 },
      { x: 646, y: 612, r: 13 },
    ],
    art: { style: 'sacred', caption: 'VESPER // TOLL' },
  },
  static: {
    name: 'STATIC CATHEDRAL',
    subtitle: 'Every sound is a signal',
    blurb: 'Magenta cathedrals of light, four ramps and far too much reverb.',
    theme: {
      bg: '#12061a',
      bg2: '#3b0b52',
      accent: '#ff2e88',
      accent2: '#00f0ff',
      accent3: '#b6ff2e',
      metal: '#f0e6ff',
      rail: '#c9a3e8',
      glow: '#e0298f',
    },
    bumpers: [
      { x: 460, y: 595, r: 39 },
      { x: 330, y: 660, r: 39 },
      { x: 590, y: 660, r: 39 },
      { x: 460, y: 715, r: 33 },
    ],
    rampY: 826,
    bank: { x: 460, y: 505, n: 3, gap: 58, w: 34, h: 15 },
    lanes: 5,
    accentTargets: [
      { x: 264, y: 600, r: 13 },
      { x: 656, y: 600, r: 13 },
    ],
    art: { style: 'cathedral', caption: 'STATIC // SIGNAL' },
  },
};

function buildTable(key, v) {
  const walls = [];
  const bumpers = [];
  const slings = [];
  const targets = [];
  const lanes = [];
  const posts = [];
  const ramps = [];
  const spinners = [];

  // --- outer shell -------------------------------------------------------
  // Dome over the top (the arc that closes the table).
  walls.push({ pts: arc(CX, CY, R_OUT, 180, 360, 5), style: 'rail', e: 0.16, mu: 0.03 });
  // Left outer wall.
  walls.push({ pts: [pt(LEFT, CY), pt(LEFT, 860)], style: 'rail', e: 0.26, mu: 0.05 });
  // Left return guide: catches the orbit return and feeds the left flipper.
  walls.push({
    pts: [pt(LEFT, 780), pt(112, 878), pt(180, 924), pt(260, 945), pt(330, 953), pt(392, 957), pt(392, 986)],
    style: 'rail',
    e: 0.2,
    mu: 0.05,
  });
  // Right outer wall of the shooter lane.
  walls.push({ pts: [pt(RIGHT, CY), pt(RIGHT, 1062)], style: 'rail', e: 0.26, mu: 0.05 });
  // Shooter lane divider (playfield right wall) - stops at the right guide.
  walls.push({ pts: [pt(DIV, 470), pt(DIV, 860)], style: 'wall', e: 0.26, mu: 0.05 });
  // Right return guide: feeds the right flipper.
  walls.push({
    pts: [pt(DIV, 862), pt(740, 906), pt(670, 934), pt(600, 947), pt(558, 952), pt(528, 956), pt(528, 986)],
    style: 'rail',
    e: 0.2,
    mu: 0.05,
  });
  // Bottom of the shooter lane (the plunger sits in front of it).
  walls.push({ pts: [pt(DIV, 1062), pt(RIGHT, 1062)], style: 'wall', e: 0.16, mu: 0.06 });

  // Gutter inner wall: the top orbit lane.
  const gutter = arc(CX, CY, R_IN, -15, -170, 5);
  walls.push({ pts: gutter, style: 'rail', e: 0.14, mu: 0.03 });

  // --- bottom ------------------------------------------------------------
  // Slingshots
  const sl = [
    { x: 295, y: 855, angle: -58, len: 94, thick: 26 },
    { x: 625, y: 855, angle: -122, len: 94, thick: 26 },
  ];
  for (const s of sl) {
    const a = R(s.angle);
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    const edge = { x: -dir.y, y: dir.x };
    const p1 = pt(s.x - edge.x * (s.len / 2), s.y - edge.y * (s.len / 2));
    const p2 = pt(s.x + edge.x * (s.len / 2), s.y + edge.y * (s.len / 2));
    const p3 = pt(s.x - dir.x * s.thick, s.y - dir.y * s.thick);
    walls.push({ pts: [p1, p2, p3], style: 'rubber', e: 0.34, mu: 0.12, closed: true });
    slings.push({ x: s.x, y: s.y, angle: s.angle, len: s.len, thick: s.thick, power: 620, points: 120 });
  }

  // Pop bumpers
  for (const b of v.bumpers) {
    bumpers.push({ x: b.x, y: b.y, r: b.r, power: 880, points: 520, color: v.theme.accent });
  }

  // Drop target bank
  const b = v.bank;
  for (let i = 0; i < b.n; i++) {
    const x = b.x + (i - (b.n - 1) / 2) * b.gap;
    targets.push({
      x,
      y: b.y,
      w: b.w,
      h: b.h,
      angle: 0,
      points: 2500,
      drop: true,
      bank: 'main',
      color: v.theme.accent2,
      label: 'X',
    });
  }

  // Standup targets
  for (const t of v.accentTargets) {
    posts.push({ x: t.x, y: t.y, r: t.r });
    targets.push({
      x: t.x,
      y: t.y,
      w: t.r * 2,
      h: t.r * 2,
      angle: 0,
      points: 1500,
      drop: false,
      color: v.theme.accent3,
      label: 'T',
    });
  }

  // --- ramps (wire ramps that feed the bumper nest) ----------------------
  function wireRamp(id, mouth, mid, top, exitAngle, colour) {
    const centre = [mouth, mid, top];
    const w = 58;
    const { left, right } = channel(centre, w);
    walls.push({ pts: left, style: 'rail', e: 0.2, mu: 0.04 });
    walls.push({ pts: right, style: 'rail', e: 0.2, mu: 0.04 });
    ramps.push({
      id,
      pts: centre.map(([x, y]) => pt(x, y)),
      width: w,
      points: 15000,
      label: id.toUpperCase(),
      exit: { x: top[0], y: top[1], angle: exitAngle, power: 900 },
      slope: [0, 170],
      color: colour,
    });
  }

  const ry = v.rampY;
  wireRamp('left', pt(214, ry), pt(196, ry - 170), pt(320, 430), 46, v.theme.accent2);
  wireRamp('right', pt(706, ry), pt(724, ry - 170), pt(600, 430), 134, v.theme.accent);

  // --- top orbit lanes ----------------------------------------------------
  const laneCount = v.lanes;
  for (let i = 0; i < laneCount; i++) {
    const a = -35 - (125 * i) / Math.max(1, laneCount - 1);
    const rad = R(a);
    const x = CX + Math.cos(rad) * 382;
    const y = CY + Math.sin(rad) * 382;
    const tangent = rad + Math.PI / 2;
    lanes.push({
      x,
      y,
      angle: (tangent * 180) / Math.PI,
      len: 74,
      width: 46,
      points: 1200,
      label: String(i + 1),
      group: 'orbit',
    });
  }

  // Spinner in the gutter
  spinners.push({ x: 460, y: 47, angle: 0, len: 120, points: 900 });

  // --- posts / rubbers ----------------------------------------------------
  posts.push({ x: 214, y: 430, r: 9 }); // ramp mouth post
  posts.push({ x: 706, y: 430, r: 9 });

  const table = {
    id: key,
    name: v.name,
    subtitle: v.subtitle,
    blurb: v.blurb,
    author: 'OpenCode',
    width: W,
    height: H,
    theme: v.theme,
    gravity: 940,
    drain: { x: 40, y: 1068, w: 750, h: 52 },
    plunger: { x: 830, y: 1030, len: 78, power: 1950, min: 420, max: 1950 },
    flippers: {
      left: { x: 320, y: 995, len: 84, rest: 30, active: -30, rad: 9, kick: 17 },
      right: { x: 600, y: 995, len: 84, rest: 150, active: 210, rad: 9, kick: 17 },
    },
    walls,
    bumpers,
    slings,
    targets,
    lanes,
    posts,
    ramps,
    spinners,
    rules: {
      ballSaver: 6,
      bonusTiers: [1, 2, 3, 4, 6, 8, 10],
      extraBalls: [1500000, 4000000],
      comboWindow: 2.2,
      startMult: 1,
      maxMult: 12,
    },
    art: v.art,
  };
  return table;
}

mkdirSync(OUT, { recursive: true });
for (const [key, v] of Object.entries(VARIANTS)) {
  const table = buildTable(key, v);
  const file = resolve(OUT, `${key}.json`);
  writeFileSync(file, JSON.stringify(table, null, 1));
  console.log(`wrote ${file}`);
}
