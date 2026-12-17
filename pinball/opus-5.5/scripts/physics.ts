// npm run physics : checks the physics against pencil-and-paper answers, then tries hard to break it.
import { readdirSync, readFileSync } from 'node:fs';
import { pointInPoly } from '../src/engine/geometry';
import { Game, Table } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import { flapGame } from '../src/engine/sim';
import type { TableDef } from '../src/engine/types';
import { R, World } from '../src/engine/world';
let bad = 0; const ok = (name: string, v: boolean, info = '') => { console.log(`${v ? 'ok  ' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`); if (!v) bad++; };
const base = { id: 'lab', name: 'Lab', theme: { palette: { a: '#000000' } } } as any; const quiet = { hit() {}, fx() {}, onDrain() {} };
const lab = (parts: any[], extra: any = {}) => new World(new Table({ ...base, base: 'none', parts: [{ type: 'wall', id: 'outline', path: [[0, 0], [514, 0], [514, 1067], [0, 1067]], closed: true, thickness: 0 }, ...parts], ...extra } as TableDef), quiet, new Rng(1));
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= Math.abs(b) * tol;
{ // a rolling ball accelerates at 5/7 g sin(slope), less a little rolling resistance
  const w = lab([]), b = w.addBall(250, 100); for (let i = 0; i < 700; i++) w.step(); const want = (5 / 7) * 9810 * Math.sin((6.5 * Math.PI) / 180) * 0.7 - 0.7 * 26; ok('rolls downhill at 5/7 g sin(slope)', near(b.vy, want, 0.03), `${b.vy.toFixed(0)} mm/s, expected ${want.toFixed(0)}`); ok('rolls without slipping', Math.abs(b.vy + R * b.wx) < 3); }
{ // a ball struck without spin skids, then settles at 5/7 of its speed
  const w = lab([], { physics: { slope: 0.0001 } }), b = w.addBall(100, 500, 1500, 0); let t = 0; while (Math.abs(b.vx - R * b.wy) > 5 && t < 3000) { w.step(); t++; } ok('skid turns into roll at 5/7 of the speed', near(b.vx, 1500 * (5 / 7), 0.04), `${b.vx.toFixed(0)} mm/s after ${t} ms`); }
{ // head-on ball against ball: the cue ball stops
  const w = lab([], { physics: { slope: 0.0001, friction: 0 } }), a = w.addBall(150, 500, 1000, 0), b = w.addBall(250, 500); for (let i = 0; i < 100; i++) w.step(); ok('ball hits ball: momentum kept', near(a.vx + b.vx, 1000, 0.02) && b.vx > 900, `${a.vx.toFixed(0)} + ${b.vx.toFixed(0)}`); }
{ // a bounce never adds energy
  const w = lab([{ type: 'wall', path: [[400, 300], [400, 700]], material: 'rubber' }], { physics: { slope: 0.0001 } }), b = w.addBall(200, 500, 2000, 300); b.wx = -300 / R; b.wy = 2000 / R; const E = () => b.vx ** 2 + b.vy ** 2 + b.vz ** 2 + 0.4 * R * R * (b.wx ** 2 + b.wy ** 2 + b.wz ** 2); const e0 = E(); for (let i = 0; i < 160; i++) w.step(); ok('rubber returns less than it gets', E() < e0 && b.vx < 0, `${((E() / e0) * 100).toFixed(0)}% of the energy left, spin picked up ${b.wz.toFixed(0)} rad/s`); }
{ // rolling along a curved rail keeps touching it and keeps its speed
  const w = lab([{ type: 'wall', path: [[60, 700], [60, 300, 180], [460, 300]], material: 'metal' }], { physics: { slope: 0.0001 } }), b = w.addBall(60 + 1.5 + R, 650, 0, -2000); b.wx = 2000 / R; let gap = 0; for (let i = 0; i < 260; i++) { w.step(); if (b.x > 240 && b.y < 480) break; } const d = Math.hypot(b.x - 240, b.y - 480); gap = Math.abs(d - (180 - 1.5 - R)); ok('rides a curved rail smoothly', Math.hypot(b.vx, b.vy) > 2000 * (5 / 7) && Math.hypot(b.vx, b.vy) < 1990 && gap < 8, `${Math.hypot(b.vx, b.vy).toFixed(0)} of 2000 mm/s after the bend: a little goes into spin, 5/7 is the floor`); }
{ // flippers: a resting ball is thrown hard, a held flipper holds the ball
  const T = new Table({ ...base, parts: [] } as TableDef); const g = new Game(T, 1, { quiet: true }); g.start(); g.world.balls.length = 0; g.phase = 'live'; const b = g.world.addBall(190, 880); for (let i = 0; i < 60; i++) g.step(); g.input.left = true; let vmax = 0; for (let i = 0; i < 80; i++) { g.step(); vmax = Math.max(vmax, Math.hypot(b.vx, b.vy)); } ok('flipper shot speed is in the real range', vmax > 2200 && vmax < 5200, `${(vmax / 1000).toFixed(1)} m/s`);
  const h = new Game(T, 1, { quiet: true }); h.start(); h.world.balls.length = 0; h.phase = 'live'; h.input.left = true; for (let i = 0; i < 100; i++) h.step(); const c = h.world.addBall(190, 790); for (let i = 0; i < 4000; i++) h.step(); ok('a raised flipper cradles the ball', Math.hypot(c.vx, c.vy) < 20 && c.y < 890 && c.mode === 0, `${Math.hypot(c.vx, c.vy).toFixed(1)} mm/s at ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`); }
for (const f of readdirSync('tables').filter((q) => q.endsWith('.json'))) {
  let def: TableDef; try { def = JSON.parse(readFileSync(`tables/${f}`, 'utf8')); } catch { continue; } const T = new Table(def), rng = new Rng(99); let out = 0, deep = 0, n = 0, maxv = 0; const g = new Game(T, 3, { quiet: true, balls: 99 }); g.start(); g.phase = 'live'; const w = g.world;
  for (let round = 0; round < 60; round++) { w.balls.length = 0; g.pending = 0; for (let k = 0; k < 6; k++) { let x = 0, y = 0, tries = 0; do { x = rng.range(20, 450); y = rng.range(30, 840); tries++; } while (tries < 400 && (!pointInPoly(x, y, T.outline) || w.balls.some((b) => Math.hypot(b.x - x, b.y - y) < 2 * R + 1) || overlap(T, x, y) > 0)); const a = rng.range(0, 6.28), v = rng.range(2000, 8400); w.addBall(x, y, Math.cos(a) * v, Math.sin(a) * v).launched = true; }
    for (let i = 0; i < 1500; i++) { if (i % 37 === 0) g.input.left = !g.input.left; if (i % 53 === 0) g.input.right = !g.input.right; if (i % 300 === 0) for (const b of w.balls) { const a = rng.range(0, 6.28); b.vx = Math.cos(a) * 8000; b.vy = Math.sin(a) * 8000; } w.step(); for (const b of w.balls) { if (b.mode > 1) continue; n++; maxv = Math.max(maxv, Math.hypot(b.vx, b.vy)); if (!Number.isFinite(b.x + b.y) || (!pointInPoly(b.x, b.y, T.outline) && b.y < T.H - 1)) out++; if (b.mode === 0) deep = Math.max(deep, overlap(T, b.x, b.y, w)); } } }
  ok(`${f}: 6 balls at up to ${(maxv / 1000).toFixed(1)} m/s, ${(n / 1e6).toFixed(1)} million ball-steps, none outside`, out === 0, `deepest overlap with a wall ${deep.toFixed(3)} mm`);
  const a = flapGame(T, 'same', 3), b = flapGame(new Table(def), 'same', 3); ok(`${f}: same seed, same game`, a.score === b.score && a.seconds === b.seconds, `${a.score}`);
}
function overlap(T: Table, x: number, y: number, w?: World) { let d = -1e9; for (const c of T.grid[T.cell(x, y)]) { if (c.oneWay || c.off || T.parts[c.part].type === 'target' || (w && w.down[c.part])) continue; let q = 1e9; if (c.kind === 0) { const u = (x - c.ax) * c.tx + (y - c.ay) * c.ty; if (u >= 0 && u <= c.len) q = Math.abs((x - c.ax) * c.nx + (y - c.ay) * c.ny); } else if (c.kind === 2) q = Math.hypot(x - c.cx, y - c.cy) - c.r; d = Math.max(d, R + c.h - q); } return d; }
console.log(bad ? `${bad} failed` : 'all good'); process.exitCode = bad ? 1 : 0;
