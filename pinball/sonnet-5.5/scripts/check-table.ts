// Friendly table validator: static checks on the JSON, then physics probes and many headless games.
//   node scripts/check-table.ts <tableId | path.json> [games=200] [--png out.png] [--threads N]
// games=0 runs only the static checks and physics probes (a few seconds).
// Ends with PASS or FAIL; exit code 0 or 1. See docs/TABLES.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Game } from '../src/engine/game.ts';
import { Flapper } from '../src/engine/headless.ts';
import { FREE, HELD, PLUNGER, RAIL, World } from '../src/engine/physics.ts';
import { BALL_R, compileTable, distSeg, insidePolygon, type Collider, type Compiled } from '../src/engine/table.ts';
import type { TableDef, Vec } from '../src/engine/types.ts';

const R = BALL_R;
const BALL_CAP = 10 * 60 * 1000; // ticks per ball in the game, the same safety net as headless.ts

// ------------------------------------------------------------------------------------------------
// static checks

const errors: string[] = [];
const warnings: string[] = [];
const notes: string[] = [];
let broken = false; // the structure is too wrong to simulate
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);
const fatal = (m: string) => {
  broken = true;
  errors.push(m);
};

type Kind = 'num' | 'str' | 'bool' | 'vec' | 'vecs' | 'path' | 'obj' | 'arr' | 'cond' | readonly string[];
type Spec = Record<string, Kind>; // a trailing ! on the key marks it required

const MATERIALS = ['metal', 'rubber', 'wood', 'plastic'] as const;
const STYLES = ['rail', 'rubber', 'guide', 'hidden', 'plastic'] as const;
const SIDES = ['left', 'right'] as const;
const SHAPES = ['circle', 'arrow', 'triangle', 'diamond', 'rect', 'star'] as const;
const TOYS = ['jellyfish', 'kraken', 'orb', 'ring', 'crystal', 'planet', 'rocket', 'tower', 'coral'] as const;
const SHOWS = ['flash', 'sweep', 'storm', 'jackpot'];

const ELEMENTS: Record<string, Spec> = {
  wall: { 'points!': 'vecs', smooth: 'bool', closed: 'bool', thickness: 'num', material: MATERIALS, style: STYLES, height: 'num', color: 'str' },
  arc: { 'center!': 'vec', 'r!': 'num', 'from!': 'num', 'to!': 'num', thickness: 'num', material: MATERIALS, style: STYLES, color: 'str' },
  post: { 'at!': 'vec', r: 'num', material: MATERIALS, color: 'str' },
  bumper: { 'id!': 'str', 'at!': 'vec', r: 'num', kick: 'num', score: 'num', color: 'str' },
  sling: { 'id!': 'str', 'points!': 'vecs', kick: 'num', score: 'num', color: 'str' },
  target: { 'id!': 'str', 'at!': 'vec', 'angle!': 'num', width: 'num', bank: 'str', score: 'num', color: 'str' },
  drop: { 'id!': 'str', 'bank!': 'str', 'at!': 'vec', 'angle!': 'num', width: 'num', score: 'num', color: 'str' },
  rollover: { 'id!': 'str', 'at!': 'vec', r: 'num', group: 'str', score: 'num', color: 'str' },
  spinner: { 'id!': 'str', 'at!': 'vec', 'angle!': 'num', width: 'num', score: 'num', color: 'str' },
  saucer: { 'id!': 'str', 'at!': 'vec', r: 'num', 'eject!': 'obj', hold: 'num', score: 'num', color: 'str' },
  gate: { 'id!': 'str', 'a!': 'vec', 'b!': 'vec', 'allow!': 'vec' },
  sensor: { 'id!': 'str', 'a!': 'vec', 'b!': 'vec', score: 'num' },
  kickback: { 'id!': 'str', 'at!': 'vec', r: 'num', 'angle!': 'num', 'speed!': 'num', color: 'str' },
};
const ART: Record<string, Spec> = {
  circle: { 'at!': 'vec', 'r!': 'num', fill: 'str', stroke: 'str', width: 'num', glow: 'num', alpha: 'num' },
  path: { 'd!': 'str', fill: 'str', stroke: 'str', width: 'num', glow: 'num', alpha: 'num' },
  line: { 'points!': 'vecs', 'stroke!': 'str', width: 'num', glow: 'num', alpha: 'num', smooth: 'bool' },
  text: { 'at!': 'vec', 'text!': 'str', size: 'num', angle: 'num', fill: 'str', glow: 'num', font: ['display', 'ui', 'script'], spacing: 'num', alpha: 'num' },
};
// the first key of each action is its verb
const ACTIONS: Record<string, Spec> = {
  score: { 'score!': 'num', noMultiplier: 'bool' },
  add: { 'add!': 'str', by: 'num' },
  set: { 'set!': 'str', 'to!': 'num' },
  light: { 'light!': 'str' },
  off: { 'off!': 'str' },
  blink: { 'blink!': 'str' },
  mode: { 'mode!': 'str', 'seconds!': 'num', msg: 'str' },
  msg: { 'msg!': 'str', sub: 'str' },
  sound: { 'sound!': 'str' },
  show: { 'show!': SHOWS },
  lock: { 'lock!': 'bool' },
  multiball: { 'multiball!': 'num' },
  jackpot: { 'jackpot!': 'num', grow: 'num' },
  ballSave: { 'ballSave!': 'num' },
  extraBall: { 'extraBall!': 'bool' },
  multiplier: { 'multiplier!': 'num' },
  resetBank: { 'resetBank!': 'str', delay: 'num' },
  kickback: { 'kickback!': 'bool' },
  endMode: { 'endMode!': 'str' },
};
const EVENTS = ['bumper', 'sling', 'target', 'drop', 'bank', 'rollover', 'group', 'spinner', 'saucer', 'ramp', 'sensor', 'orbit', 'var', 'launch', 'drain', 'ballStart', 'multiballStart', 'multiballEnd', 'modeEnd', 'kickback'];

function near(word: string, options: readonly string[]): string {
  const d = (a: string, b: string) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  };
  const best = options.map((o) => [d(word, o), o] as const).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(2, word.length / 3) ? ` (did you mean "${best[1]}"?)` : '';
}

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isVec = (v: unknown, n = 2) => Array.isArray(v) && v.length === n && v.every(isNum);

/** check one object against a spec; returns false if a required field is missing or has the wrong type */
function shape(o: any, spec: Spec, where: string, extra: string[] = []): boolean {
  if (!o || typeof o !== 'object' || Array.isArray(o)) {
    fatal(`${where}: expected an object, got ${JSON.stringify(o)}`);
    return false;
  }
  let ok = true;
  const keys = Object.keys(spec).map((k) => k.replace('!', ''));
  for (const k of Object.keys(o))
    if (!keys.includes(k) && !extra.includes(k)) warn(`${where}: unknown field "${k}" is ignored${near(k, keys)}`);
  for (const [raw, kind] of Object.entries(spec)) {
    const k = raw.replace('!', '');
    const v = o[k];
    if (v === undefined) {
      if (raw.endsWith('!')) {
        fatal(`${where}: missing required field "${k}"`);
        ok = false;
      }
      continue;
    }
    let good = true;
    let want = String(kind);
    if (Array.isArray(kind)) {
      good = kind.includes(v);
      want = `one of ${kind.join(', ')}`;
    } else if (kind === 'num') (good = isNum(v)), (want = 'a number');
    else if (kind === 'str') (good = typeof v === 'string'), (want = 'a string');
    else if (kind === 'bool') (good = typeof v === 'boolean'), (want = 'true or false');
    else if (kind === 'vec') (good = isVec(v)), (want = '[x, y]');
    else if (kind === 'vecs') (good = Array.isArray(v) && v.length >= 2 && v.every((p) => isVec(p))), (want = 'a list of at least two [x, y] points');
    else if (kind === 'path') (good = Array.isArray(v) && v.length >= 2 && v.every((p) => isVec(p, 3))), (want = 'a list of at least two [x, y, height] points');
    else if (kind === 'obj') (good = !!v && typeof v === 'object' && !Array.isArray(v)), (want = 'an object');
    else if (kind === 'arr') (good = Array.isArray(v)), (want = 'a list');
    if (!good) {
      fatal(`${where}: "${k}" must be ${want}, got ${JSON.stringify(v).slice(0, 60)}`);
      ok = false;
    }
  }
  return ok;
}

const label = (e: any, i: number) => {
  const p = e.at ?? e.center ?? e.a ?? e.points?.[0];
  return e.id ? `${e.type} "${e.id}"` : `${e.type} #${i}${p ? ` at (${p[0]},${p[1]})` : ''}`;
};

function parse(file: string): any {
  const text = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    const m = /position (\d+)/.exec((e as Error).message);
    let where = '';
    if (m) {
      const before = text.slice(0, Number(m[1])).split('\n');
      where = ` (line ${before.length}, column ${before[before.length - 1].length + 1})`;
    }
    throw new Error(`not valid JSON${where}: ${(e as Error).message}`);
  }
}

function checkStructure(def: any, file: string) {
  const top: Spec = {
    'id!': 'str', 'name!': 'str', tagline: 'str', description: 'str', 'theme!': 'obj', 'size!': 'obj', 'outline!': 'vecs',
    'drainY!': 'num', 'plunger!': 'obj', 'flippers!': 'arr', 'elements!': 'arr', ramps: 'arr', lamps: 'arr', art: 'arr',
    toys: 'arr', rules: 'arr', game: 'obj', physics: 'obj',
  };
  shape(def, top, 'table');
  if (!def || typeof def !== 'object') return;
  const base = path.basename(file, '.json');
  if (def.id !== base) err(`id is "${def.id}" but the file is ${base}.json: they must match`);
  if (def.theme) shape(def.theme, { 'motif!': ['abyss', 'neon', 'space', 'foundry', 'blank'], 'bg!': 'str', 'bg2!': 'str', 'primary!': 'str', 'secondary!': 'str', 'accent!': 'str', text: 'str', music: ['abyss', 'neon', 'none'], seed: 'num' }, 'theme');
  if (def.size) shape(def.size, { 'width!': 'num', 'height!': 'num' }, 'size');
  if (def.plunger) shape(def.plunger, { 'at!': 'vec' }, 'plunger');
  const listOf = (v: unknown): any[] => (Array.isArray(v) ? v : []);
  listOf(def.flippers).forEach((f: any, i: number) => shape(f, { 'id!': 'str', 'side!': SIDES, 'pivot!': 'vec', length: 'num', rest: 'num', up: 'num', r1: 'num', r2: 'num', button: SIDES, color: 'str' }, `flipper #${i} "${f?.id}"`));
  listOf(def.elements).forEach((e: any, i: number) => {
    const spec = ELEMENTS[e?.type];
    if (!spec) return fatal(`element #${i}: unknown type "${e?.type}"${near(String(e?.type), Object.keys(ELEMENTS))}`);
    if (!shape(e, spec, label(e, i), ['type'])) return;
    if (e.type === 'sling' && e.points.length !== 3) fatal(`${label(e, i)}: needs exactly 3 points [top, bottom-inner, bottom-outer]; the first edge is the kicking face`);
    if (e.type === 'saucer') shape(e.eject, { 'angle!': 'num', 'speed!': 'num' }, `${label(e, i)} eject`);
  });
  listOf(def.ramps).forEach((r: any, i: number) => shape(r, { 'id!': 'str', name: 'str', 'path!': 'path', width: 'num', wireFrom: 'num', score: 'num', color: 'str' }, `ramp #${i} "${r?.id}"`));
  listOf(def.lamps).forEach((l: any, i: number) => shape(l, { 'id!': 'str', 'at!': 'vec', shape: SHAPES, size: 'num', angle: 'num', color: 'str', label: 'str' }, `lamp #${i} "${l?.id}"`));
  listOf(def.art).forEach((a: any, i: number) => {
    const spec = ART[a?.type];
    if (!spec) return err(`art #${i}: unknown type "${a?.type}"${near(String(a?.type), Object.keys(ART))}`);
    shape(a, spec, `art #${i} (${a.type})`, ['type']);
  });
  listOf(def.toys).forEach((t: any, i: number) => shape(t, { 'kind!': TOYS, 'at!': 'vec', z: 'num', scale: 'num', color: 'str', color2: 'str', spin: 'num', bob: 'num', linkedTo: 'str' }, `toy #${i} (${t?.kind})`));
  if (def.game) {
    shape(def.game, { balls: 'num', ballSave: 'num', bonusPerSwitch: 'num', multiplierGroup: 'str', skillShot: 'obj', orbits: 'arr', extraBallAt: 'num', goals: 'arr' }, 'game');
    if (def.game.skillShot) shape(def.game.skillShot, { 'group!': 'str', 'score!': 'num' }, 'game.skillShot');
    (def.game.orbits ?? []).forEach((o: any, i: number) => shape(o, { 'id!': 'str', 'a!': 'str', 'b!': 'str', score: 'num' }, `game.orbits[${i}]`));
    (def.game.goals ?? []).forEach((g: any, i: number) => shape(g, { 'label!': 'str', 'var!': 'str', 'target!': 'num' }, `game.goals[${i}]`));
  }
  if (def.physics) shape(def.physics, { incline: 'num', flipperStrength: 'num', bumperStrength: 'num', slingStrength: 'num', plungerMin: 'num', plungerMax: 'num' }, 'physics');
  listOf(def.rules).forEach((r: any, i: number) => {
    const where = `rule #${i} (on "${r?.on}")`;
    if (!shape(r, { 'on!': 'str', if: 'cond', every: 'num', 'do!': 'arr' }, where)) return;
    if (!r.do.length) warn(`${where}: "do" is empty`);
    for (const a of r.do) {
      // same priority the engine uses: a mode may carry a msg
      const verb = a && typeof a === 'object' ? ('mode' in a ? 'mode' : Object.keys(ACTIONS).find((k) => k in a)) : undefined;
      if (!verb) err(`${where}: unknown action ${JSON.stringify(a)}${near(Object.keys(a ?? {})[0] ?? '', Object.keys(ACTIONS))}`);
      else shape(a, ACTIONS[verb], `${where} action ${verb}`);
    }
    for (const c of r.if ? [r.if].flat() : []) {
      const verbs = ['var', 'lit', 'unlit', 'mode', 'noMode', 'multiball'].filter((k) => c && k in c);
      if (verbs.length !== 1) err(`${where}: each condition needs exactly one of var, lit, unlit, mode, noMode, multiball; got ${JSON.stringify(c)} (use a list for several)`);
      else if (verbs[0] === 'var') shape(c, { 'var!': 'str', gte: 'num', lte: 'num', eq: 'num' }, `${where} condition`);
    }
  });
}

/** every solid piece of the table with a readable name (drop targets and gates are listed separately) */
function solids(def: TableDef): { name: string; c: Collider; soft: boolean }[] {
  const far: Vec[] = [[-9e3, -9e3], [-9e3 + 1, -9e3], [-9e3, -9e3 + 1]];
  const out: { name: string; c: Collider; soft: boolean }[] = [];
  const bare = { ...def, flippers: [], ramps: [], outline: far };
  def.elements.forEach((e, i) => {
    for (const c of compileTable({ ...bare, elements: [e] }).colliders.slice(3))
      out.push({ name: label(e, i), c, soft: e.type === 'drop' || e.type === 'gate' });
  });
  for (const r of def.ramps ?? [])
    for (const c of compileTable({ ...bare, elements: [], ramps: [r] }).colliders.slice(3)) out.push({ name: `side wall of ramp "${r.id}"`, c, soft: false });
  def.outline.forEach((a, i) => {
    const b = def.outline[(i + 1) % def.outline.length];
    out.push({ name: 'the outline', soft: false, c: { seg: true, ax: a[0], ay: a[1], bx: b[0], by: b[1], r: 2, e: 0, mu: 0, type: 0, el: -1, gx: 0, gy: 0 } });
  });
  return out;
}

/** distance from a point to the surface of a solid */
const gap = (x: number, y: number, c: Collider) => distSeg(x, y, c.ax, c.ay, c.bx, c.by) - c.r;

/** grid flood fill from the plunger: where can the centre of a ball ever be? */
function reachable(def: TableDef, list: ReturnType<typeof solids>) {
  const S = 4;
  const nx = Math.ceil(def.size.width / S) + 1;
  const ny = Math.ceil(def.size.height / S) + 1;
  const blocked = new Uint8Array(nx * ny);
  for (const { c, soft } of list) {
    if (soft) continue;
    const pad = R + c.r - 0.6;
    for (let j = Math.max(0, Math.floor((Math.min(c.ay, c.by) - pad) / S)); j <= Math.min(ny - 1, Math.ceil((Math.max(c.ay, c.by) + pad) / S)); j++)
      for (let i = Math.max(0, Math.floor((Math.min(c.ax, c.bx) - pad) / S)); i <= Math.min(nx - 1, Math.ceil((Math.max(c.ax, c.bx) + pad) / S)); i++)
        if (distSeg(i * S, j * S, c.ax, c.ay, c.bx, c.by) < pad) blocked[j * nx + i] = 1;
  }
  const seen = new Uint8Array(nx * ny);
  const start = Math.round(def.plunger.at[1] / S) * nx + Math.round(def.plunger.at[0] / S);
  const todo = [start];
  seen[start] = 1;
  while (todo.length) {
    const k = todo.pop()!;
    const i = k % nx;
    const j = (k / nx) | 0;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const n = b * nx + a;
      if (seen[n] || blocked[n] || !insidePolygon(a * S, b * S, def.outline)) continue;
      seen[n] = 1;
      todo.push(n);
    }
  }
  return (x: number, y: number, within = 0) => {
    for (let j = Math.floor((y - within) / S); j <= Math.ceil((y + within) / S); j++)
      for (let i = Math.floor((x - within) / S); i <= Math.ceil((x + within) / S); i++)
        if (i >= 0 && j >= 0 && i < nx && j < ny && seen[j * nx + i] && Math.hypot(i * S - x, j * S - y) <= Math.max(within, S)) return true;
    return false;
  };
}

function checkReferences(def: TableDef) {
  const els = def.elements;
  const of = <T extends TableDef['elements'][number]['type']>(t: T) => els.filter((e): e is Extract<typeof e, { type: T }> => e.type === t);
  const ids = new Map<string, string>();
  const claim = (id: string | undefined, what: string) => {
    if (!id) return;
    if (ids.has(id)) err(`duplicate id "${id}" (${ids.get(id)} and ${what}); ids must be unique across elements, ramps and flippers`);
    ids.set(id, what);
  };
  els.forEach((e) => claim((e as { id?: string }).id, e.type));
  (def.ramps ?? []).forEach((r) => claim(r.id, 'ramp'));
  def.flippers.forEach((f) => claim(f.id, 'flipper'));
  const lamps = new Set<string>();
  for (const l of def.lamps ?? []) {
    if (lamps.has(l.id)) err(`duplicate lamp id "${l.id}"`);
    lamps.add(l.id);
    if (l.at[0] < 0 || l.at[0] > def.size.width || l.at[1] < 0 || l.at[1] > def.size.height) err(`lamp "${l.id}" at (${l.at}) is off the table`);
  }

  // positions
  const inside = (p: Vec) => insidePolygon(p[0], p[1], def.outline) || def.outline.some((a, i) => distSeg(p[0], p[1], a[0], a[1], def.outline[(i + 1) % def.outline.length][0], def.outline[(i + 1) % def.outline.length][1]) <= 3);
  const mustBeIn = (p: Vec, what: string) => {
    if (!inside(p)) err(`${what}: point (${p[0]}, ${p[1]}) is outside the outline`);
  };
  els.forEach((e, i) => {
    const pts: Vec[] = [];
    if ('at' in e) pts.push(e.at);
    if ('points' in e) pts.push(...e.points);
    if (e.type === 'gate' || e.type === 'sensor') pts.push(e.a, e.b);
    for (const p of pts) mustBeIn(p, label(e, i));
  });
  mustBeIn(def.plunger.at, 'plunger');
  if (def.drainY > def.size.height) err(`drainY ${def.drainY} is below the table (height ${def.size.height}): balls would never drain`);
  for (const f of def.flippers) {
    mustBeIn(f.pivot, `flipper "${f.id}" pivot`);
    if (f.pivot[1] + (f.length ?? 74) > def.drainY + 20) warn(`flipper "${f.id}" reaches below drainY`);
  }
  for (const s of SIDES)
    if (!def.flippers.some((f) => (f.button ?? f.side) === s)) err(`no flipper answers the ${s} button`);

  const list = solids(def);
  const at = reachable(def, list);
  const blocker = (p: Vec, slack: number) => list.find((s) => !s.soft && gap(p[0], p[1], s.c) < R - slack);

  els.forEach((e, i) => {
    if (e.type === 'rollover' && !at(e.at[0], e.at[1], (e.r ?? 14) - 1)) err(`${label(e, i)}: a ball can never reach it (inside or walled off by ${blocker(e.at, 0.5)?.name ?? 'walls'})`);
    if (e.type === 'saucer' && !at(e.at[0], e.at[1], (e.r ?? 17) - 1)) err(`${label(e, i)}: a ball can never reach it (${blocker(e.at, 0.5)?.name ?? 'walled off'})`);
    if (e.type === 'kickback' && !at(e.at[0], e.at[1], (e.r ?? 16) - 1)) err(`${label(e, i)}: a ball can never reach it`);
    if ((e.type === 'target' || e.type === 'drop' || e.type === 'bumper') && !at(e.at[0], e.at[1], (e.type === 'bumper' ? (e.r ?? 28) : 4) + R + 6))
      err(`${label(e, i)}: walled off, a ball can never touch it`);
  });

  // ramps
  for (const r of def.ramps ?? []) {
    const a = r.path[0];
    const z = r.path[r.path.length - 1];
    const what = `ramp "${r.id}"`;
    if (a[2] > 2) err(`${what}: the first path point is the mouth on the playfield, its height must be 0 (is ${a[2]})`);
    if (z[2] > 25) warn(`${what}: the exit is ${z[2]} mm above the playfield; end the path near height 0`);
    mustBeIn([a[0], a[1]], `${what} mouth`);
    mustBeIn([z[0], z[1]], `${what} exit`);
    if (z[1] >= def.drainY - 20) err(`${what}: the exit (${z[0]}, ${z[1]}) is at the drain`);
    if (r.path.some((p) => p[0] < -5 || p[0] > def.size.width + 5 || p[1] < -40 || p[1] > def.size.height)) warn(`${what}: path leaves the cabinet`);
    for (const [p, end, slack] of [[a, 'mouth', 1], [z, 'exit', 3]] as const) {
      const hit = list.find((s) => !s.soft && s.name !== `side wall of ramp "${r.id}"` && gap(p[0], p[1], s.c) < R - slack);
      if (hit) err(`${what}: the ${end} (${p[0]}, ${p[1]}) is blocked by ${hit.name}`);
    }
    if ((r.width ?? 48) < 2 * R + 8) warn(`${what}: width ${r.width} is barely wider than the ball (${2 * R} mm); 46-56 works`);
  }

  // game settings
  const groups = new Set(of('rollover').map((r) => r.group).filter(Boolean) as string[]);
  const banks = new Set([...of('target').map((t) => t.bank), ...of('drop').map((t) => t.bank)].filter(Boolean) as string[]);
  const g = def.game ?? {};
  if (g.multiplierGroup && !groups.has(g.multiplierGroup)) err(`game.multiplierGroup "${g.multiplierGroup}" is not a rollover group${near(g.multiplierGroup, [...groups])}`);
  if (g.skillShot && !groups.has(g.skillShot.group)) err(`game.skillShot.group "${g.skillShot.group}" is not a rollover group${near(g.skillShot.group, [...groups])}`);
  const sensors = of('sensor').map((s) => s.id);
  for (const o of g.orbits ?? [])
    for (const s of [o.a, o.b]) if (!sensors.includes(s)) err(`orbit "${o.id}": "${s}" is not a sensor id${near(s, sensors)}`);

  // rules
  const rules = def.rules ?? [];
  const actions = rules.flatMap((r) => r.do as any[]);
  const vars = new Set(actions.flatMap((a) => (a.add ? [a.add] : a.set ? [a.set] : [])));
  const added = new Set(actions.flatMap((a) => (a.add ? [a.add] : [])));
  const modes = new Set(actions.flatMap((a) => (a.mode ? [a.mode] : [])));
  for (const q of g.goals ?? []) if (!vars.has(q.var)) warn(`goal "${q.label}": no rule ever changes var "${q.var}"`);
  const idsOf: Record<string, string[]> = {
    bumper: of('bumper').map((e) => e.id), sling: of('sling').map((e) => e.id), target: of('target').map((e) => e.id),
    drop: of('drop').map((e) => e.id), rollover: of('rollover').map((e) => e.id), spinner: of('spinner').map((e) => e.id),
    saucer: of('saucer').map((e) => e.id), sensor: sensors, ramp: (def.ramps ?? []).map((r) => r.id),
    orbit: (g.orbits ?? []).map((o) => o.id), bank: [...banks], group: [...groups], var: [...added], modeEnd: [...modes],
  };
  const usedLamps = new Set<string>();
  const lampRef = (id: string, where: string) => {
    usedLamps.add(id);
    if (!lamps.has(id)) err(`${where}: no lamp with id "${id}"${near(id, [...lamps])}`);
  };
  const modeRef = (id: string, where: string) => {
    if (!modes.has(id)) err(`${where}: no rule starts a mode called "${id}"${near(id, [...modes])}`);
  };
  rules.forEach((r, i) => {
    const where = `rule #${i} (on "${r.on}")`;
    const at = r.on.indexOf(':');
    const kind = at < 0 ? r.on : r.on.slice(0, at);
    const id = at < 0 ? '' : r.on.slice(at + 1);
    if (!EVENTS.includes(kind)) err(`${where}: unknown event "${kind}"${near(kind, EVENTS)}`);
    else if (id && !(kind in idsOf)) err(`${where}: "${kind}" takes no ":id"`);
    else if (['bank', 'group', 'var', 'modeEnd'].includes(kind) && !id) err(`${where}: needs a name, like "${kind}:something"`);
    else if (id && !idsOf[kind].includes(id))
      err(`${where}: there is no ${kind === 'var' ? 'rule that does {"add": "' + id + '"} (var: events fire on add, not set)' : kind === 'modeEnd' ? `mode "${id}"` : `${kind} "${id}"`}${near(id, idsOf[kind])}`);
    else if (!id && kind in idsOf && !idsOf[kind].length) err(`${where}: the table has no ${kind}`);
    if (r.every !== undefined && (!Number.isInteger(r.every) || r.every < 1)) err(`${where}: "every" must be a positive whole number`);
    for (const c of (r.if ? [r.if].flat() : []) as any[]) {
      if ('lit' in c) lampRef(c.lit, where);
      if ('unlit' in c) lampRef(c.unlit, where);
      if ('mode' in c) modeRef(c.mode, where);
      if ('noMode' in c) modeRef(c.noMode, where);
      if ('var' in c && !vars.has(c.var)) warn(`${where}: condition reads var "${c.var}" which no rule changes`);
    }
    for (const a of r.do as any[]) {
      for (const k of ['light', 'off', 'blink']) if (k in a) lampRef(a[k], where);
      if (a.endMode) modeRef(a.endMode, where);
      if (a.resetBank && !of('drop').some((d) => d.bank === a.resetBank)) err(`${where}: resetBank "${a.resetBank}" is not a drop target bank${near(a.resetBank, [...banks])}`);
      if (a.lock && kind !== 'saucer') warn(`${where}: {"lock"} only does something on a saucer event`);
      if (a.multiball !== undefined && (a.multiball < 2 || a.multiball > 6)) warn(`${where}: multiball is the total number of balls in play, use 2-6`);
      if (a.kickback && !of('kickback').length) warn(`${where}: lights the kickback but the table has no kickback element`);
    }
  });
  if (of('kickback').length && !actions.some((a) => a.kickback === true)) warn('there is a kickback element but no rule ever does {"kickback": true}');

  // state the engine resets on drain without telling the rules
  const offOn = (event: string) => new Set(rules.filter((r) => r.on === event && !r.if).flatMap((r) => (r.do as any[]).flatMap((a) => (a.off ? [a.off] : []))));
  const offOnDrain = offOn('drain');
  const offOnStart = offOn('ballStart');
  for (const r of rules) {
    if (!r.on.startsWith('modeEnd:')) continue;
    for (const a of r.do as any[])
      if (a.off && !offOnDrain.has(a.off) && !offOnStart.has(a.off))
        warn(`lamp "${a.off}" is switched off on "${r.on}", but a drain cancels modes without that event: also {"off": "${a.off}"} on "drain"`);
  }
  if (actions.some((a) => a.light === 'kickLamp') && !offOnDrain.has('kickLamp') && !offOnStart.has('kickLamp'))
    warn('rules light "kickLamp" but never switch it off on "drain" (a drain unlights the kickback itself)');

  for (const id of lamps)
    if (!usedLamps.has(id) && !/^(x[2-6]|shootAgain|kickLamp)$/.test(id)) notes.push(`lamp "${id}" is never touched by a rule: it stays dark`);
  const linkable = new Set([...ids.keys()]);
  for (const t of def.toys ?? []) if (t.linkedTo && !linkable.has(t.linkedTo)) err(`toy ${t.kind}: linkedTo "${t.linkedTo}" is not an element id${near(t.linkedTo, [...linkable])}`);

  // a canary for an engine ordering bug that once turned {mode, msg} into a plain message
  if (actions.some((a) => a.mode && a.msg)) {
    const probe = new Game(compileTable(def), 1);
    (probe as any).act({ mode: '__canary', seconds: 1, msg: 'x' });
    if (!('__canary' in probe.modes)) err('the engine ignores "mode" when the same action has a "msg": split it into two actions');
  }
}

// ------------------------------------------------------------------------------------------------
// physics probes

/** lowest speed at the mouth that gets a ball to the far end of a ramp */
function rampSpeed(t: Compiled, i: number): number | null {
  const makes = (v: number) => {
    const w = new World(t, 1);
    const b = w.addBall();
    b.mode = RAIL;
    b.rail = i;
    b.s = 0;
    b.sv = v * 0.95; // what rampEnter does
    for (let k = 0; k < 20000 && b.mode === RAIL; k++) w.step();
    return w.events.some((e) => e.k === 'rampExit');
  };
  let lo = 0;
  let hi = 5000;
  if (!makes(hi)) return null;
  while (hi - lo > 10) {
    const m = (lo + hi) / 2;
    if (makes(m)) hi = m;
    else lo = m;
  }
  return Math.round(hi);
}

/**
 * Put a motionless ball every 2 mm along a ramp. It must roll off one end. Where it does not, a shot
 * that runs out of speed there stays on the ramp for ever (rail balls get no ball search). A sharp
 * crest always holds a ball over a few mm, which real shots almost never hit; long stretches do get hit.
 */
function rampStalls(t: Compiled, i: number): { length: number; from: Spot; to: Spot } | null {
  const rail = t.rails[i];
  let worst: { length: number; from: Spot; to: Spot } | null = null;
  let from: (Spot & { s: number }) | null = null;
  for (let s = 4; s < rail.len - 4; s += 2) {
    const w = new World(t, 1);
    const b = w.addBall();
    b.mode = RAIL;
    b.rail = i;
    b.s = s;
    b.sv = 0;
    for (let k = 0; k < 8000 && b.mode === RAIL; k++) w.step(); // long enough for an engine-side rescue to count
    if (b.mode !== RAIL || Math.abs(b.s - s) > 4) {
      from = null;
      continue;
    }
    const here = { x: b.x, y: b.y, how: `${Math.round(s)} mm along`, s };
    from ??= here;
    if (!worst || s - from.s + 2 > worst.length) worst = { length: s - from.s + 2, from, to: here };
  }
  return worst;
}

/** plunge at several strengths; returns the strengths that fail to leave the shooter lane */
function plungerTest(t: Compiled): number[] {
  const bad: number[] = [];
  const px = t.def.plunger.at[0];
  for (const power of [0, 0.25, 0.5, 0.75, 1]) {
    for (let seed = 1; seed <= 4; seed++) {
      const w = new World(t, seed);
      const b = w.addBall();
      w.plunge(power);
      let out = false;
      let back = false;
      for (let k = 0; k < 7000 && b.mode !== 4; k++) {
        w.step();
        if (b.mode === FREE && Math.abs(b.x - px) > 45) out = true;
        if (out && Math.abs(b.x - px) < 12 && b.y > t.def.plunger.at[1] - 150) back = true;
      }
      if (!out || back) {
        bad.push(power);
        break;
      }
    }
  }
  return bad;
}

interface Spot {
  x: number;
  y: number;
  how: string;
}

/** drop a ball everywhere it can be, flippers at rest: anything that does not come down is a trap */
function dropTest(t: Compiled): { tried: number; stuck: Spot[]; escapes: Spot[] } {
  const list = solids(t.def);
  const at = reachable(t.def, list);
  const stuck: Spot[] = [];
  const escapes: Spot[] = [];
  let tried = 0;
  const px = t.def.plunger.at[0];
  const states = t.drops.length ? [false, true] : [false];
  for (const down of states) {
    for (let y = 24; y < t.drainY - 10; y += 17) {
      for (let x = R; x < t.w - 2; x += 17) {
        if (Math.abs(x - px) < 30 || !at(x, y)) continue;
        if (list.some((s) => !(down && s.c.type === 4) && s.c.type !== 5 && gap(x, y, s.c) < R)) continue;
        if (t.flippers.some((f) => distSeg(x, y, f.px, f.py, f.px + Math.cos(f.rest) * f.len, f.py + Math.sin(f.rest) * f.len) < f.r1 + R)) continue;
        const w = new World(t, ++tried);
        if (down) w.dropDown.fill(1);
        const b = w.addBall();
        b.mode = FREE;
        b.x = x;
        b.y = y;
        b.vx = w.rng.range(-20, 20);
        let done = false;
        for (let k = 0; k < 20000 && !done; k++) {
          w.step();
          for (const e of w.events) {
            if (e.k === 'drain' || e.k === 'saucer') done = true;
            else if (e.k === 'escape') (done = true), escapes.push({ x, y, how: `dropped at (${x | 0}, ${y | 0}), left the table at (${e.x | 0}, ${e.y | 0})` });
            else if (e.k === 'ballSearch') (done = true), stuck.push({ x: e.x, y: e.y, how: 'rests' });
          }
          w.events.length = 0;
          if (b.mode === PLUNGER) done = true;
        }
        if (!done) stuck.push({ x: b.x, y: b.y, how: b.mode === RAIL ? `still on ramp "${t.rails[b.rail].def.id}" after 20 s` : 'still bouncing after 20 s' });
      }
    }
  }
  return { tried, stuck, escapes };
}

/** let a ball roll down each flipper and flip at many moments: what can each flipper shoot? */
function shotTest(t: Compiled) {
  const out: { id: string; trials: number; hits: Record<string, number> }[] = [];
  for (const [fi, f] of t.flippers.entries()) {
    const hits: Record<string, number> = {};
    let trials = 0;
    let connected = 0; // flips that actually struck the ball
    const ux = Math.cos(f.rest);
    const uy = Math.sin(f.rest);
    const up = ux > 0 ? 1 : -1; // normal pointing up the table
    const nx = uy * up;
    const ny = -ux * up;
    for (const d0 of [0.2, 0.45]) {
      for (const v0 of [0, 250, 500]) {
        for (let press = 0; press < 390; press += 10) {
          const w = new World(t, ++trials);
          const b = w.addBall();
          const rr = f.r1 + (f.r2 - f.r1) * d0;
          b.mode = FREE;
          b.x = f.px + ux * f.len * d0 + nx * (R + rr + 0.3);
          b.y = f.py + uy * f.len * d0 + ny * (R + rr + 0.3);
          b.vx = ux * v0;
          b.vy = uy * v0;
          const seen = new Set<string>();
          let struck = false;
          for (let k = 0; k < press + 2200; k++) {
            if (k === press) w.setFlipper(f.button, true);
            if (k === press + 260) w.setFlipper(f.button, false);
            w.step();
            for (const e of w.events) {
              if (e.k === 'flipperHit' && e.i === fi) struck = true;
              if (!struck) continue;
              if (e.k === 'bumper') seen.add(`bumper:${t.bumpers[e.i].id}`);
              else if (e.k === 'target') seen.add(`target:${t.targets[e.i].id}`);
              else if (e.k === 'drop') seen.add(`drop:${t.drops[e.i].id}`);
              else if (e.k === 'rollover') seen.add(`rollover:${t.rollovers[e.i].id}`);
              else if (e.k === 'spinner') seen.add(`spinner:${t.spinners[e.i].id}`);
              else if (e.k === 'saucer') seen.add(`saucer:${t.saucers[e.i].id}`);
              else if (e.k === 'sensor') seen.add(`sensor:${t.sensors[e.i].id}`);
              else if (e.k === 'rampExit') seen.add(`ramp:${t.rails[e.i].def.id}`);
              else if (e.k === 'rampFail') seen.add(`miss:${t.rails[e.i].def.id}`);
            }
            w.events.length = 0;
            if (!w.balls.length || b.mode === HELD) break;
          }
          if (struck) connected++;
          for (const s of seen) hits[s] = (hits[s] ?? 0) + 1;
        }
      }
    }
    out.push({ id: f.id, trials: Math.max(1, connected), hits });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// many games

interface Stats {
  games: number;
  seconds: number[];
  scores: number[];
  count: Record<string, number>; // events by name, exactly as rules see them ("bumper:id", "bank:x"...)
  rules: number[];
  modes: Record<string, number>;
  searches: Spot[];
  escapes: Spot[];
  drains: { left: number; centre: number; right: number; total: number };
  multiballGames: number;
  endless: string[];
  feeds: Record<string, { n: number; lost: number }>; // does a saucer / ramp spit straight into the drain?
  heat: Record<string, number>;
}

const emptyStats = (rules: number): Stats => ({
  games: 0, seconds: [], scores: [], count: {}, rules: new Array(rules).fill(0), modes: {}, searches: [], escapes: [],
  drains: { left: 0, centre: 0, right: 0, total: 0 }, multiballGames: 0, endless: [], feeds: {}, heat: {},
});

function playMany(def: TableDef, seeds: number[], wantHeat: boolean): Stats {
  // tag every rule with a marker action so we can tell which ones run
  const tagged = structuredClone(def) as TableDef;
  (tagged.rules ?? []).forEach((r, i) => (r.do as any[]).push({ __rule: i }));
  const t = compileTable(tagged);
  const st = emptyStats(tagged.rules?.length ?? 0);
  const proto = Game.prototype as any;
  const act = proto.act;
  const fire = proto.fire;
  proto.act = function (this: Game, a: any, ball: unknown) {
    if (a.__rule !== undefined) st.rules[a.__rule]++;
    else {
      if (a.mode && a.seconds) st.modes[a.mode] = (st.modes[a.mode] ?? 0) + 1;
      act.call(this, a, ball);
    }
  };
  proto.fire = function (this: Game, kind: string, id?: string, ball?: unknown) {
    const k = id ? `${kind}:${id}` : kind;
    st.count[k] = (st.count[k] ?? 0) + 1;
    fire.call(this, kind, id, ball);
  };
  const leftX = Math.min(...t.flippers.filter((f) => f.side === 'left').map((f) => f.px));
  const rightX = Math.max(...t.flippers.filter((f) => f.side === 'right' && f.py > t.h * 0.75).map((f) => f.px));
  for (const seed of seeds) {
    const g = new Game(t, seed);
    g.autoLaunch = true;
    const flap = new Flapper(g.world.rng.s);
    const from = new Map<number, { what: string; t: number }>();
    const before = st.count.multiballStart ?? 0;
    const feed = (what: string) => (st.feeds[what] ??= { n: 0, lost: 0 });
    while (g.phase !== 'over' && g.world.ticks < BALL_CAP * g.ballsPerGame) {
      flap.drive(g);
      g.step();
      for (const f of g.fx) {
        if (f.t !== 'ev') continue;
        const e = f.e;
        if (e.k === 'ballSearch') st.searches.push({ x: e.x, y: e.y, how: `seed ${seed}` });
        else if (e.k === 'escape') st.escapes.push({ x: e.x, y: e.y, how: `seed ${seed}` });
        else if (e.k === 'eject' || e.k === 'rampExit') {
          const what = e.k === 'eject' ? `saucer "${t.saucers[e.i].id}"` : `ramp "${t.rails[e.i].def.id}"`;
          feed(what).n++;
          from.set(e.ball, { what, t: g.time });
        } else if (e.k === 'flipperHit') from.delete(e.ball);
        else if (e.k === 'drain') {
          st.drains.total++;
          st.drains[e.x < leftX - 40 ? 'left' : e.x > rightX + 40 ? 'right' : 'centre']++;
          const src = from.get(e.ball);
          if (src && g.time - src.t < 2.5) feed(src.what).lost++;
        }
      }
      g.fx.length = 0;
      if (wantHeat && g.world.ticks % 40 === 0)
        for (const b of g.world.balls)
          if (b.mode === FREE) {
            const k = `${(b.x / 6) | 0},${(b.y / 6) | 0}`;
            st.heat[k] = (st.heat[k] ?? 0) + 1;
          }
    }
    st.games++;
    if (g.phase !== 'over') {
      const where = g.world.balls.map((b) => `${b.mode === RAIL ? `on ramp "${t.rails[b.rail].def.id}"` : 'ball'} at (${b.x | 0}, ${b.y | 0})`);
      st.endless.push(`seed ${seed}: ${where.join(', ') || 'no ball in play'}`);
    }
    if ((st.count.multiballStart ?? 0) > before) st.multiballGames++;
    st.seconds.push(g.time);
    st.scores.push(g.score);
  }
  proto.act = act;
  proto.fire = fire;
  return st;
}

function merge(into: Stats, s: Stats) {
  const add = (a: Record<string, number>, b: Record<string, number>) => {
    for (const k in b) a[k] = (a[k] ?? 0) + b[k];
  };
  into.games += s.games;
  into.seconds.push(...s.seconds);
  into.scores.push(...s.scores);
  add(into.count, s.count);
  add(into.modes, s.modes);
  add(into.heat, s.heat);
  s.rules.forEach((n, i) => (into.rules[i] += n));
  into.searches.push(...s.searches);
  into.escapes.push(...s.escapes);
  for (const k of ['left', 'centre', 'right', 'total'] as const) into.drains[k] += s.drains[k];
  into.multiballGames += s.multiballGames;
  into.endless.push(...s.endless);
  for (const k in s.feeds) {
    const f = (into.feeds[k] ??= { n: 0, lost: 0 });
    f.n += s.feeds[k].n;
    f.lost += s.feeds[k].lost;
  }
}

async function runGames(def: TableDef, games: number, threads: number, heat: boolean): Promise<Stats> {
  const seeds = Array.from({ length: games }, (_, i) => i + 1);
  const total = emptyStats(def.rules?.length ?? 0);
  if (threads <= 1) {
    merge(total, playMany(def, seeds, heat));
    return total;
  }
  const parts = await Promise.all(
    Array.from({ length: threads }, (_, k) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { def, seeds: seeds.filter((_, i) => i % threads === k), heat } });
      return new Promise<Stats>((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }),
  );
  for (const p of parts) merge(total, p);
  return total;
}

// ------------------------------------------------------------------------------------------------
// layout image (tiny software rasteriser + PNG writer, so it works with no extra tools)

const FONT: Record<string, string> = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010',
  G: '0E11101711110F', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211',
  S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
  Y: '11110A04040404', Z: '1F01020408101F', '0': '0E11131519110E', '1': '040C040404040E', '2': '0E11010204081F', '3': '1F02040201110E',
  '4': '02060A121F0202', '5': '1F101E0101110E', '6': '0608101E11110E', '7': '1F010204080808', '8': '0E11110E11110E', '9': '0E11110F01020C',
  '-': '0000001F000000', _: '0000000000001F', '.': '00000000000C0C', ':': '000C0C000C0C00', '/': '01010204081010', '?': '0E110102040004',
};

function layoutPng(t: Compiled, heat: Record<string, number>, marks: Spot[], file: string) {
  const K = 1.6; // pixels per mm
  const W = Math.round(t.w * K);
  const H = Math.round(t.h * K);
  const px = new Uint8Array(W * H * 3).fill(18);
  const dot = (x: number, y: number, c: number[], a: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
    const o = (y * W + x) * 3;
    for (let i = 0; i < 3; i++) px[o + i] = px[o + i] + (c[i] - px[o + i]) * Math.min(1, a);
  };
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** thick line with round caps, table units; a === b draws a disc, ring > 0 draws its outline */
  const line = (ax: number, ay: number, bx: number, by: number, r: number, color: string, alpha = 1, ring = 0) => {
    const c = rgb(color);
    const pad = r + 2;
    for (let y = Math.floor((Math.min(ay, by) - pad) * K); y <= (Math.max(ay, by) + pad) * K; y++)
      for (let x = Math.floor((Math.min(ax, bx) - pad) * K); x <= (Math.max(ax, bx) + pad) * K; x++) {
        let d = (distSeg(x / K, y / K, ax, ay, bx, by) - r) * K;
        if (ring) d = Math.abs(d) - (ring * K) / 2;
        dot(x, y, c, (0.5 - d) * alpha);
      }
  };
  const text = (x: number, y: number, s: string, color: string, size = 1, centre = true) => {
    const c = rgb(color);
    let cx = Math.round(x * K - (centre ? s.length * 3 * size : 0));
    const cy = Math.round(y * K - 3.5 * size);
    for (const ch of s.toUpperCase()) {
      const g = FONT[ch];
      if (g)
        for (let row = 0; row < 7; row++) {
          const bits = parseInt(g.slice(row * 2, row * 2 + 2), 16);
          for (let col = 0; col < 5; col++)
            if (bits & (16 >> col))
              for (let i = 0; i < size; i++)
                for (let j = 0; j < size; j++) {
                  dot(cx + col * size + i + 1, cy + row * size + j + 1, [0, 0, 0], 0.9);
                  dot(cx + col * size + i, cy + row * size + j, c, 1);
                }
        }
      cx += 6 * size;
    }
  };

  const max = Math.max(1, ...Object.values(heat));
  for (const [k, v] of Object.entries(heat)) {
    const [i, j] = k.split(',').map(Number);
    const c = rgb('#ff8800');
    for (let y = Math.round(j * 6 * K); y < (j + 1) * 6 * K; y++)
      for (let x = Math.round(i * 6 * K); x < (i + 1) * 6 * K; x++) dot(x, y, c, Math.min(0.85, Math.pow(v / max, 0.4)));
  }
  for (let x = 100; x < t.w; x += 100) line(x, 0, x, t.h, 0.3, '#444444'), text(x, t.h - 8, String(x), '#777777');
  for (let y = 100; y < t.h; y += 100) line(0, y, t.w, y, 0.3, '#444444'), text(2, y - 7, String(y), '#777777', 1, false);
  line(0, t.drainY, t.w, t.drainY, 0.6, '#ff0000');

  for (const l of t.def.lamps ?? []) line(l.at[0], l.at[1], l.at[0], l.at[1], (l.size ?? 14) * 0.6, '#9999ff', 0.45, 1), text(l.at[0], l.at[1] + 5, l.id, '#8888cc');
  const colors = ['#cccccc', '#ff44aa', '#44ffff', '#ffff00', '#ff9933', '#33ff55'];
  for (const c of t.colliders) line(c.ax, c.ay, c.bx, c.by, c.r, colors[c.type], c.type === 1 ? 0.55 : 1);
  for (const f of t.flippers)
    for (const [a, alpha] of [[f.up, 0.35], [f.rest, 1]])
      line(f.px, f.py, f.px + Math.cos(a) * f.len, f.py + Math.sin(a) * f.len, (f.r1 + f.r2) / 2, '#ff3333', alpha);
  for (const s of t.sensors) line(s.a[0], s.a[1], s.b[0], s.b[1], 1, '#00aa88'), text((s.a[0] + s.b[0]) / 2, s.a[1] + 8, s.id, '#00cc99');
  for (const s of t.spinners) {
    const a = (s.angle * Math.PI) / 180;
    const hw = (s.width ?? 40) / 2;
    line(s.at[0] - Math.cos(a) * hw, s.at[1] - Math.sin(a) * hw, s.at[0] + Math.cos(a) * hw, s.at[1] + Math.sin(a) * hw, 2.5, '#ffaa00');
    text(s.at[0], s.at[1] + 10, s.id, '#ffcc44');
  }
  for (const list of [t.rollovers, t.saucers, t.kickbacks])
    for (const e of list as { id: string; at: Vec; r?: number }[]) line(e.at[0], e.at[1], e.at[0], e.at[1], e.r ?? 14, '#00aaff', 1, 1.5), text(e.at[0], e.at[1], e.id, '#66ccff');
  for (const r of t.rails) {
    for (let i = 0; i + 1 < r.n; i++) line(r.x[i], r.y[i], r.x[i + 1], r.y[i + 1], 2, '#aa66ff', 0.8);
    line(r.ma[0], r.ma[1], r.mb[0], r.mb[1], 1.5, '#ffffff');
    const e = r.n - 1;
    line(r.x[e], r.y[e], r.x[e], r.y[e], 6, '#aa66ff');
    text(r.x[0], r.y[0] + 12, `${r.def.id} in`, '#cc99ff', 2);
    text(r.x[e], r.y[e] + 14, `${r.def.id} out`, '#cc99ff');
  }
  for (const e of [...t.bumpers, ...t.targets, ...t.drops]) text(e.at[0], e.at[1], e.id, '#ffffff');
  for (const s of t.slings) text((s.points[0][0] + s.points[1][0] + s.points[2][0]) / 3, (s.points[0][1] + s.points[1][1] + s.points[2][1]) / 3, s.id, '#ffffff');
  for (const f of t.def.flippers) text(f.pivot[0], f.pivot[1] - 16, f.id, '#ff8888');
  for (const m of marks) {
    line(m.x - 9, m.y - 9, m.x + 9, m.y + 9, 2, '#ff0000');
    line(m.x - 9, m.y + 9, m.x + 9, m.y - 9, 2, '#ff0000');
  }

  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// ------------------------------------------------------------------------------------------------

/** merge nearby spots so one trap is reported once */
function cluster(spots: Spot[]) {
  const out: (Spot & { n: number })[] = [];
  for (const s of spots) {
    const c = out.find((o) => Math.hypot(o.x - s.x, o.y - s.y) < 30);
    if (c) c.n++;
    else out.push({ ...s, n: 1 });
  }
  return out.sort((a, b) => b.n - a.n);
}

function whatIsAt(def: TableDef, list: ReturnType<typeof solids>, x: number, y: number) {
  const hit = [...new Set(list.filter((s) => gap(x, y, s.c) < R + 3).map((s) => s.name))];
  for (const f of def.flippers) if (Math.hypot(x - f.pivot[0], y - f.pivot[1]) < (f.length ?? 74) + R) hit.push(`flipper "${f.id}"`);
  return hit.length ? `touching ${hit.join(' and ')}` : 'touching nothing';
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const png = opt('--png');
  const threads = Math.max(1, Number(opt('--threads') ?? Math.min(3, os.availableParallelism() - 1)));
  if (!args[0]) {
    console.log('usage: node scripts/check-table.ts <tableId | path.json> [games=200] [--png out.png] [--threads N]');
    process.exit(2);
  }
  const file = args[0].endsWith('.json') || args[0].includes('/') ? path.resolve(args[0]) : path.resolve(import.meta.dirname, '../tables', `${args[0]}.json`);
  const games = Number(args[1] ?? 200);
  const out = console.log;
  const f1 = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 0.1 || n === 0 ? n.toFixed(1) : n.toFixed(2));

  const finish = () => {
    if (errors.length) out(`\nERRORS\n${errors.map((e) => `  x ${e}`).join('\n')}`);
    if (warnings.length) out(`\nWARNINGS\n${warnings.map((e) => `  ! ${e}`).join('\n')}`);
    if (notes.length) out(`\nNOTES\n${notes.map((e) => `  - ${e}`).join('\n')}`);
    out(`\n${errors.length ? 'FAIL' : 'PASS'}  (${errors.length} errors, ${warnings.length} warnings)`);
    process.exit(errors.length ? 1 : 0);
  };

  if (!fs.existsSync(file)) {
    const dir = path.dirname(file);
    const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
    err(`there is no file ${file}${have.length ? ` (tables here: ${have.join(', ')})` : ''}`);
    return finish();
  }
  let def: TableDef;
  try {
    def = parse(file);
  } catch (e) {
    err((e as Error).message);
    return finish();
  }
  out(`Checking ${file}`);
  checkStructure(def, file);
  if (broken) return finish();
  let t: Compiled;
  try {
    t = compileTable(def);
    checkReferences(def);
  } catch (e) {
    err(`the table does not compile: ${(e as Error).message}`);
    return finish();
  }
  const list = solids(def);
  const marks: Spot[] = [];

  // ---- physics probes
  out('\nPHYSICS');
  for (const [i, r] of t.rails.entries()) {
    const v = rampSpeed(t, i);
    out(`  ramp "${r.def.id}": ${Math.round(r.len)} mm long, needs ${v ?? '?'} mm/s at the mouth`);
    if (v === null) err(`ramp "${r.def.id}" cannot be climbed at any speed: lower it (path heights) or shorten the climb`);
    else if (v > 1700) warn(`ramp "${r.def.id}" needs ${v} mm/s, very hard; flipper shots are typically 1000-2000 (abyss ramps need about 1200)`);
    const stall = rampStalls(t, i);
    if (stall && stall.length >= 10) {
      const { from, to } = stall;
      err(`ramp "${r.def.id}": a slow ball stays on it for ever between (${from.x | 0}, ${from.y | 0}) and (${to.x | 0}, ${to.y | 0}) (${from.how} to ${to.how}): that stretch is too flat. Make a sharp crest, then keep it dropping (a few mm of height per 50 mm) or running down the table`);
      marks.push(from, to);
    }
  }
  const weak = plungerTest(t);
  if (weak.length) err(`plunger: at power ${weak.join(', ')} the ball does not leave the shooter lane or falls back into it; raise physics.plungerMin / check the lane and gate`);
  else out('  plunger: every strength leaves the shooter lane');

  const drop = dropTest(t);
  const traps = cluster(drop.stuck);
  out(`  stuck test: ${drop.tried} balls dropped all over the playfield, ${drop.stuck.length} never came down`);
  for (const s of traps.slice(0, 8)) {
    err(`trap at (${s.x | 0}, ${s.y | 0}): ${s.n} dropped ball(s) ${s.how === 'rests' ? 'come to rest' : 'are ' + s.how} there, ${whatIsAt(def, list, s.x, s.y)}`);
    marks.push(s);
  }
  if (drop.escapes.length) err(`${drop.escapes.length} dropped balls escaped the table, e.g. ${drop.escapes[0].how}`);

  const shots = shotTest(t);
  out('\nFLIPPER SHOTS  (of the flips that strike the ball, how many go on to reach each thing)');
  for (const s of shots) {
    const show = Object.entries(s.hits)
      .filter(([k]) => !k.startsWith('miss:') && !k.startsWith('sensor:'))
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k.replace(/^\w+:/, k.startsWith('ramp') ? 'RAMP ' : '')} ${Math.max(1, Math.round((100 * v) / s.trials))}%`);
    out(`  ${s.id.padEnd(8)} ${show.join(', ') || 'nothing'}`);
  }
  for (const r of def.ramps ?? [])
    if (!shots.some((s) => s.hits[`ramp:${r.id}`])) err(`ramp "${r.id}" is never completed by any flipper shot: move or turn its mouth into a shot line (see the shots above), or lower it`);
  const unshot = def.elements.flatMap((e) => (['target', 'drop', 'saucer', 'spinner'].includes(e.type) && !shots.some((s) => s.hits[`${e.type}:${(e as { id: string }).id}`]) ? [(e as { id: string }).id] : []));
  if (unshot.length) notes.push(`not reachable directly off a flipper (only by bounces): ${unshot.join(', ')}`);

  if (games <= 0) {
    notes.push('games skipped (games=0)');
    if (png) layoutPng(t, {}, marks, png), out(`\nlayout image: ${path.resolve(png)}`);
    return finish();
  }

  // ---- games
  const t0 = performance.now();
  const s = await runGames(def, games, Math.min(threads, games), !!png);
  s.seconds.sort((a, b) => a - b);
  s.scores.sort((a, b) => a - b);
  const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
  const avg = s.seconds.reduce((a, b) => a + b, 0) / s.games;
  const per = (k: string) => (s.count[k] ?? 0) / s.games;
  out(`\nGAMES  (${s.games} with random flapping, ${((performance.now() - t0) / 1000).toFixed(0)}s)`);
  out(`  length  average ${avg.toFixed(0)}s, median ${q(s.seconds, 0.5).toFixed(0)}s, 10-90%: ${q(s.seconds, 0.1).toFixed(0)}-${q(s.seconds, 0.9).toFixed(0)}s   (abyss averages about 120s)`);
  out(`  score   median ${q(s.scores, 0.5).toLocaleString('en-US')}, 90% ${q(s.scores, 0.9).toLocaleString('en-US')}`);
  const dr = s.drains;
  const pct = (n: number) => `${Math.round((100 * n) / Math.max(1, dr.total))}%`;
  out(`  drains  ${f1(dr.total / s.games)} per game: left outlane ${pct(dr.left)}, middle ${pct(dr.centre)}, right outlane ${pct(dr.right)}`);
  out(`  escapes ${s.escapes.length}, ball searches ${s.searches.length}, endless games ${s.endless.length}`);

  if (s.escapes.length) {
    const e = s.escapes[0];
    err(`${s.escapes.length} balls escaped the table (first: ${e.how}, at ${e.x | 0}, ${e.y | 0})`);
  }
  if (s.searches.length) {
    const where = cluster(s.searches).slice(0, 5);
    for (const w of where) marks.push(w);
    const msg = `${s.searches.length} ball searches (stuck balls) in ${s.games} games: ${where.map((w) => `(${w.x | 0}, ${w.y | 0}) x${w.n} ${whatIsAt(def, list, w.x, w.y)}, ${w.how}`).join('; ')}`;
    (s.searches.length > s.games * 0.01 ? err : warn)(msg);
  }
  if (s.endless.length) err(`${s.endless.length} games never ended (10 minutes per ball); ${s.endless.slice(0, 3).join('; ')}`);
  if (avg < 30 || avg > 400) err(`average game is ${avg.toFixed(0)}s; aim for 60-150s`);
  else if (avg < 60 || avg > 180) warn(`average game is ${avg.toFixed(0)}s; aim for 60-150s`);
  if (dr.total && (dr.left + dr.right) / dr.total > 0.55) warn(`${pct(dr.left + dr.right)} of drains go down the outlanes: something (an orbit or lane exit?) is feeding them`);

  out('\nHITS PER GAME');
  const things: [string, string, string][] = [];
  for (const e of def.elements) if (['bumper', 'sling', 'target', 'drop', 'rollover', 'spinner', 'saucer', 'sensor'].includes(e.type)) things.push([e.type, (e as { id: string }).id, `${e.type}:${(e as { id: string }).id}`]);
  const byType = new Map<string, string[]>();
  for (const [type, id, key] of things) {
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type)!.push(`${id} ${f1(per(key))}`);
    const n = per(key);
    if (type === 'sensor') {
      if (!n) warn(`sensor "${id}" was never crossed`);
    } else if (!n) err(`${type} "${id}" was never hit in ${s.games} games`);
    else if (n < 0.1) warn(`${type} "${id}" is hit in fewer than 1 game in ${Math.floor(1 / n)}`);
  }
  for (const [type, l] of byType) out(`  ${type.padEnd(8)} ${l.join(', ')}`);
  for (const r of def.ramps ?? []) {
    const n = per(`ramp:${r.id}`);
    const tries = (s.feeds[`ramp "${r.id}"`]?.n ?? 0) / s.games;
    out(`  ramp     ${r.id} completed ${f1(tries)}`);
    if (!n) err(`ramp "${r.id}" was never completed in ${s.games} games`);
    else if (n < 0.2) warn(`ramp "${r.id}" is completed only ${f1(n)} times per game`);
  }
  for (const o of def.game?.orbits ?? []) {
    out(`  orbit    ${o.id} ${f1(per(`orbit:${o.id}`))}`);
    if (!per(`orbit:${o.id}`)) warn(`orbit "${o.id}" was never completed`);
  }
  if (def.elements.some((e) => e.type === 'kickback')) out(`  kickback used ${f1(per('kickback'))}`);
  for (const [what, v] of Object.entries(s.feeds))
    if (v.n > 20 && v.lost / v.n > 0.35) warn(`${what}: ${Math.round((100 * v.lost) / v.n)}% of the balls it releases drain without touching a flipper`);

  out('\nRULES');
  const hasMultiball = (def.rules ?? []).some((r) => (r.do as any[]).some((a) => a.multiball));
  out(`  multiball in ${Math.round((100 * s.multiballGames) / s.games)}% of games (${f1(per('multiballStart'))} per game)`);
  const banks = Object.keys(s.count).filter((k) => /^(bank|group):/.test(k));
  if (banks.length) out(`  completed per game: ${banks.map((k) => `${k} ${f1(per(k))}`).join(', ')}`);
  const modes = [...new Set((def.rules ?? []).flatMap((r) => (r.do as any[]).flatMap((a) => (a.mode ? [a.mode as string] : []))))];
  if (modes.length) out(`  modes started per game: ${modes.map((m) => `${m} ${f1((s.modes[m] ?? 0) / s.games)}`).join(', ')}`);
  if (hasMultiball && !s.multiballGames) err('a rule starts multiball but it never happened: its conditions are too hard or wrong');
  else if (hasMultiball && s.multiballGames < s.games * 0.08) warn(`multiball happens in only ${Math.round((100 * s.multiballGames) / s.games)}% of games`);
  for (const m of modes) if (!s.modes[m]) warn(`mode "${m}" never started in ${s.games} games`);
  (def.rules ?? []).forEach((r, i) => {
    if (!s.rules[i]) warn(`rule #${i} (on "${r.on}"${r.if ? `, if ${JSON.stringify(r.if)}` : ''}) never fired`);
  });

  if (png) {
    layoutPng(t, s.heat, marks, png);
    out(`\nlayout image (heat map of where balls went): ${path.resolve(png)}`);
  }
  finish();
}

if (!isMainThread) parentPort!.postMessage(playMany(workerData.def, workerData.seeds, workerData.heat));
else await main();
