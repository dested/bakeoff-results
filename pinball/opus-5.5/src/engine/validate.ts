import { atan, hypot } from './math';
import { checkExpr } from './expr';
import { pointInPoly } from './geometry';
import type { Action, TableDef } from './types';
import { Table } from './game';
import { R, segDist } from './world';

export interface Problem { level: 'error' | 'warning'; where: string; message: string }
const TYPES = ['wall', 'post', 'bumper', 'sling', 'flipper', 'target', 'lane', 'spinner', 'gate', 'hole', 'ramp', 'kickback', 'disc', 'magnet', 'plunger', 'light', 'zone', 'plastic', 'toy'];
const ART = ['fill', 'gradient', 'sunburst', 'rings', 'spiral', 'waves', 'halftone', 'stars', 'grain', 'grid', 'stripes', 'path', 'circle', 'rect', 'text', 'tentacle', 'scales', 'clouds', 'mountains', 'compass', 'leaf'];
const ACTIONS = ['score', 'bonus', 'set', 'light', 'show', 'sub', 'ms', 'fx', 'sound', 'multiball', 'lock', 'release', 'reset', 'magnet', 'disc', 'timer', 'ballSave', 'extraBall', 'lightshow', 'shake', 'emit', 'if', 'do', 'else'];
const NEEDS: Record<string, string[]> = { wall: ['path'], post: ['at'], bumper: ['at'], sling: ['path'], flipper: ['at', 'side'], target: ['at'], lane: ['at'], spinner: ['at'], gate: ['from', 'to', 'angle'], hole: ['at'], ramp: ['path'], kickback: ['at'], disc: ['at', 'r'], magnet: ['at', 'r'], plunger: ['at'], light: ['at'], zone: ['at', 'r'], plastic: ['path'], toy: ['at'] };
const SOUNDS = 'flipperUp flipperDown bumper sling rubber metal wood plastic target drop dropReset spinner rollover gate plungerPull plungerRelease autoLaunch holeIn holeOut rampEnter rampDone ballBall glass land drain trough kickback magnet tilt knocker nudge start chimeLow chimeMid chimeHigh lit complete modeStart lock multiball jackpot superJackpot ballSave bonusTick extraBall gameOver roar splash zap bell laugh whoosh'.split(' ');
const BUILTIN = new Set(['hit', 'enter', 'complete', 'lit', 'timer']);
const KINDS = new Set(['bumper', 'sling', 'target', 'lane', 'spinner', 'ramp', 'hole', 'flipper', 'kickback', 'zone', 'enter', 'ball start', 'ball launched', 'ball drain', 'ball saved', 'multiball end', 'game start', 'game over', 'tilt']);

/** Finds mistakes in a table before anyone plays it, and says how to fix them. */
export function validate(def: TableDef): Problem[] {
  const out: Problem[] = []; const err = (where: string, message: string) => void out.push({ level: 'error', where, message }), warn = (where: string, message: string) => void out.push({ level: 'warning', where, message });
  if (!def || typeof def !== 'object' || Array.isArray(def)) { err('table', 'Expected a JSON object.'); return out; }
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(def.id ?? '')) err('id', 'Needs an id: lowercase letters, digits and dashes, e.g. "haunted-greenhouse".');
  if (!def.name) err('name', 'Needs a name.');
  if (!def.theme?.palette || typeof def.theme.palette !== 'object') { err('theme.palette', 'Needs a palette of named colours, e.g. {"ink": "#101820", "paper": "#f3e6c8"}.'); return out; }
  const pal = def.theme.palette; for (const k in pal) if (!/^#[0-9a-f]{6}$/i.test(pal[k])) err(`theme.palette.${k}`, `"${pal[k]}" is not a #rrggbb colour.`);
  const col = (c: unknown, where: string) => { if (typeof c === 'string' && !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c) && !(c in pal)) warn(where, `Colour "${c}" is not in the palette.`); };
  if (!Array.isArray(def.parts)) { err('parts', 'Needs a list of parts.'); return out; }
  const ids = new Set<string>();
  def.parts.forEach((p: any, i) => {
    const w = `parts[${i}]`, name = p?.id ? `${p.id}` : `${p?.type}`;
    if (!p || !TYPES.includes(p.type)) { err(w, `Unknown part type "${p?.type}". Known: ${TYPES.join(', ')}.`); return; }
    if (p.id) { if (ids.has(p.id)) err(w, `Two parts are called "${p.id}".`); ids.add(p.id); if (!/^[A-Za-z_]\w*$/.test(p.id)) err(w, `Id "${p.id}" must be letters, digits or _ so that rules can refer to it.`); }
    for (const k of NEEDS[p.type]) if (p[k] === undefined) err(w, `${name} needs "${k}".`);
    for (const k of ['at', 'from', 'to']) if (Array.isArray(p[k]) && (p[k].length < 2 || p[k].some((v: unknown) => typeof v !== 'number' || !Number.isFinite(v)))) err(w, `${name}: "${k}" must be [x, y] numbers.`);
    if (p.path) { const min = p.type === 'sling' ? 3 : p.closed || p.type === 'plastic' ? 3 : 2; if (!Array.isArray(p.path) || p.path.length < min) err(w, `${name}: path needs at least ${min} points.`); else p.path.forEach((q: unknown, k: number) => { if (!Array.isArray(q) || q.length < (p.type === 'ramp' ? 3 : 2) || q.some((v) => typeof v !== 'number' || !Number.isFinite(v))) err(`${w}.path`, `${name}: point ${k} must be ${p.type === 'ramp' ? '[x, y, z] or [x, y, z, radius]' : '[x, y] or [x, y, radius]'}.`); }); if (p.type === 'sling' && p.path.length !== 3) err(w, `${name}: a sling has exactly three corners.`); }
    col(p.color, w); col(p.color2, w); const e = checkExpr(p.score) ?? checkExpr(p.raise); if (e) err(w, e);
    if (p.type === 'ramp' && Array.isArray(p.path)) for (const q of p.path) if (q[3] && q[3] < (p.width ?? 44) / 2 + 4) warn(w, `${name}: corner radius ${q[3]} is tighter than half the ramp width; use ${Math.ceil((p.width ?? 44) / 2 + 10)} or more.`);
  });
  for (const [k, l] of [['art', def.art], ['backglass', def.backglass]] as const) (l ?? []).forEach((a, i) => { if (!ART.includes(a?.kind)) err(`${k}[${i}]`, `Unknown art kind "${a?.kind}". Known: ${ART.join(', ')}.`); col(a.color, `${k}[${i}]`); col(a.color2, `${k}[${i}]`); col(a.stroke, `${k}[${i}]`); });
  if (out.some((p) => p.level === 'error')) return out;

  let T: Table; try { T = new Table(def); } catch (e) { err('table', `Could not build it: ${(e as Error).message}`); return out; }
  const all = new Set([...T.byId.keys()]), banks = new Set(T.banks.keys()), indexOf = new Map(def.parts.map((p, i) => [p.id, i])); const at = (id: string) => (indexOf.has(id) ? `parts[${indexOf.get(id)}]` : id);
  // rules
  const emits = new Set<string>(), timers = new Set<string>(); const walk = (l: Action[] | undefined, f: (a: Action) => void) => { for (const a of l ?? []) { f(a); walk(a.do, f); walk(a.else, f); } };
  for (const r of def.rules ?? []) { walk(r.do, (a) => { if (a.emit) emits.add(a.emit); for (const t in a.timer ?? {}) timers.add(t); }); walk(r.else, (a) => { if (a.emit) emits.add(a.emit); for (const t in a.timer ?? {}) timers.add(t); }); }
  (def.rules ?? []).forEach((r, i) => {
    const w = `rules[${i}]`; if (!r.on) { err(w, 'A rule needs "on".'); return; } if (!Array.isArray(r.do)) { err(w, 'A rule needs "do": a list of actions.'); return; }
    for (const on of Array.isArray(r.on) ? r.on : [r.on]) { const [verb, ...rest] = on.trim().split(/\s+/), id = rest.join(' '); if (KINDS.has(on) || emits.has(on)) continue; if (!BUILTIN.has(verb)) { warn(w, `Nothing ever sends the event "${on}".`); continue; } if ((verb === 'hit' || verb === 'enter') && !all.has(id)) err(w, `"${on}": there is no part called "${id}".`); if ((verb === 'complete' || verb === 'lit') && !banks.has(id)) err(w, `"${on}": no targets or lanes have bank "${id}".`); if (verb === 'timer' && !timers.has(id)) warn(w, `"${on}": no rule starts the timer "${id}".`); }
    const ex = (v: unknown) => { const e = checkExpr(v); if (e) err(w, e); }; ex(r.if);
    const act = (a: Action) => {
      for (const k of Object.keys(a)) if (!ACTIONS.includes(k)) err(w, `Unknown action "${k}". Known: ${ACTIONS.join(', ')}.`);
      if (a.sound && !SOUNDS.includes(a.sound)) warn(w, `There is no sound called "${a.sound}".`);
      ex(a.if); ex(a.score); ex(a.bonus); ex(a.multiball); ex(a.ballSave); for (const m of [a.set, a.disc, a.timer]) for (const k in m ?? {}) ex(m![k]);
      for (const k in a.light ?? {}) { if (!all.has(k) && !banks.has(k)) err(w, `light: there is no part or bank called "${k}".`); if (!['on', 'off', 'blink', 'toggle'].includes(a.light![k])) err(w, `light "${k}": use on, off, blink or toggle.`); }
      const need = (id: string | undefined, type: string) => { if (id !== undefined && !(all.has(id) && T.parts[T.byId.get(id)!].type === type)) err(w, `"${id}" is not a ${type}.`); }; need(a.lock, 'hole'); need(a.release, 'hole'); for (const k in a.magnet ?? {}) need(k, 'magnet'); for (const k in a.disc ?? {}) need(k, 'disc'); if (a.reset !== undefined && !banks.has(a.reset)) err(w, `reset: there is no bank "${a.reset}".`);
      for (const t of [a.show, a.sub]) for (const m of t?.match(/\{([^}]+)\}/g) ?? []) ex(m.slice(1, -1));
    }; walk(r.do, act); walk(r.else, act);
  });
  // geometry
  const inside = (x: number, y: number) => pointInPoly(x, y, T.outline) || y > T.H - 60;
  const clear = (x: number, y: number, skip = -1) => { let best = 1e9, who = -1; for (const c of T.cols) { if (c.part === skip || c.oneWay) continue; const q = T.parts[c.part] as any; if (q.type === 'target' && q.drop) continue; const d = (c.kind === 0 ? segDist(x, y, c.ax, c.ay, c.bx, c.by) : c.kind === 2 ? Math.max(0, hypot(x - c.cx, y - c.cy) - c.r) : 1e9) - c.h; if (d < best) { best = d; who = c.part; } } return { d: best, who: who >= 0 ? T.parts[who].id! : '' }; };
  const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 };
  for (const r of T.ramps) { const id = T.parts[r.part].id!; r.path.at(r.path.length, q); if (!inside(q.x, q.y)) err(at(id), `${id}: the end of the ramp is outside the table.`); else { const c = clear(q.x, q.y, r.part); if (c.d < R - 0.5) err(at(id), `${id}: the ball would drop onto "${c.who}" at the end of the ramp. Leave ${R} mm of clear space around [${Math.round(q.x)}, ${Math.round(q.y)}].`); } if (q.z < 8) warn(at(id), `${id}: end the ramp at z 15 to 40 so that the ball visibly drops off it.`); if (r.open) { r.path.at(0, q); if (q.z !== 0) err(at(id), `${id}: a ramp must start at z 0.`); let steep = 0; for (let s = 0; s < r.path.length; s += 5) { r.path.at(s, q); steep = Math.max(steep, q.dz); } if (steep > 0.75) warn(at(id), `${id}: very steep (${Math.round((atan(steep) * 180) / Math.PI)} degrees); most shots will roll back. Aim for 15 to 25.`); } }
  for (const p of T.parts as any[]) { if (['post', 'bumper', 'target', 'lane', 'spinner', 'hole', 'disc', 'magnet', 'light', 'zone', 'kickback'].includes(p.type) && !inside(p.at[0], p.at[1])) err(at(p.id), `${p.id} is outside the table.`); if (p.type === 'hole') { const c = clear(p.at[0], p.at[1]); if (c.d < R - 0.5) warn(at(p.id), `${p.id}: "${c.who}" is so close that the ball cannot sit in the hole.`); if (p.to && !T.parts.some((o) => o.id === p.to && o.type === 'hole')) err(at(p.id), `${p.id}: "to" must name another hole.`); if (p.ramp && !T.ramps.some((o) => T.parts[o.part].id === p.ramp)) err(at(p.id), `${p.id}: "ramp" must name a ramp.`); } }
  if (!T.parts.some((p) => p.type === 'flipper')) err('parts', 'A pinball table needs flippers. Use "base": "standard" to get them.');
  if (!T.hasPlunger) err('parts', 'There is no plunger, so the ball cannot be served.');
  for (const p of def.parts) if (p.type === 'target' && p.drop && !p.bank) warn(at(p.id ?? ''), `${p.id}: a drop target without a bank never comes back up.`);
  return out;
}
