// npm test: does the physics obey physics, and are games reproducible?
import fs from 'node:fs';
import { BALL_R, compileLayout } from '../src/sim/layout';
import { Game, Program } from '../src/sim/game';
import { play } from '../src/sim/headless';
import { Rng } from '../src/sim/math';
import type { TableSpec } from '../src/sim/spec';

let bad = 0; const ok = (name: string, pass: boolean, note = '') => { if (!pass) bad++; console.log(`${pass ? '✓' : '✗'} ${name}${note ? '  ' + note : ''}`); };
const base: TableSpec = { id: 't', name: 't', theme: { colors: { base: '#000', primary: '#000', secondary: '#000', accent: '#000' } }, bottom: false, frame: { lane: false }, elements: [], rules: { on: [] } };
const world = (extra: Partial<TableSpec> = {}) => { const g = new Game(new Program(compileLayout({ ...base, ...extra })), 1, { fx: false }); g.pending = 0; g.phase = 'play'; return g.world; };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol * Math.abs(b);

{ // a solid sphere rolls down a slope at 5/7 g sin θ
  const w = world(), b = w.addBall(260, 200)!; for (let i = 0; i < 500; i++) w.step();
  const want = (5 / 7) * 9810 * Math.sin((6.5 * Math.PI) / 180) * 0.5; ok('rolls down the incline at 5/7 · g · sin θ', near(b.vy, want, 0.02), `${b.vy.toFixed(0)} vs ${want.toFixed(0)} mm/s after 0.5 s`);
  ok('rolls without slipping', near(Math.abs(b.wx) * BALL_R, b.vy, 0.02), `ω·r = ${(Math.abs(b.wx) * BALL_R).toFixed(0)}, v = ${b.vy.toFixed(0)}`);
}
{ // sliding ball ends up rolling with 5/7 of its speed on a level table
  const w = world({ slope: 0 }), b = w.addBall(40, 600)!; b.vx = 600; for (let i = 0; i < 400; i++) w.step(); ok('a sliding ball settles into rolling at 5/7 of its speed', near(b.vx, (600 * 5) / 7, 0.03), `${b.vx.toFixed(0)} vs ${((600 * 5) / 7).toFixed(0)} mm/s`);
}
{ // free fall
  const w = world({ slope: 0 }), b = w.addBall(260, 500, 80)!; let t = 0; while (b.z > BALL_R + 0.05 && t < 500) { w.step(); t++; } const want = Math.sqrt((2 * (80 - BALL_R)) / 9810) * 1000; ok('falls under gravity', near(t, want, 0.03), `${t} vs ${want.toFixed(0)} ms from 80 mm`);
}
{ // climbing a ramp: rolling energy 7/10 v² = g h, less a little friction
  const w = world({ slope: 0, elements: [{ type: 'ramp', path: [[260, 900, 0], [260, 700, 60], [260, 400, 60]] }] });
  const top = (v: number) => { for (const q of w.balls) w.removeBall(q); const b = w.addBall(260, 940)!; b.vy = -v; b.wx = v / BALL_R; let m = 0; for (let i = 0; i < 1500; i++) { w.step(); m = Math.max(m, b.z - BALL_R); } return m; };
  const h = top(700), want = ((0.7 * 700 * 700) / 9810); ok('climbs a ramp as high as its rolling energy allows', near(h, want, 0.12), `${h.toFixed(1)} vs ${want.toFixed(1)} mm at 0.7 m/s`);
}
{ // energy never appears from nowhere in a closed box with no coils
  const w = world({ slope: 0, elements: [{ type: 'post', at: [200, 500] }, { type: 'post', at: [330, 620] }, { type: 'wall', path: [[80, 300], [180, 360, 20], [300, 300]], material: 'rubber' }] }), r = new Rng(4); let worst = 0;
  for (let k = 0; k < 40; k++) { for (const q of w.balls) w.removeBall(q); const b = w.addBall(60 + r.next() * 400, 400 + r.next() * 500)!; b.vx = (r.next() - 0.5) * 8000; b.vy = (r.next() - 0.5) * 8000; const E = () => 0.5 * (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) + 0.2 * BALL_R ** 2 * (b.wx ** 2 + b.wy ** 2 + b.wz ** 2) + 9810 * (b.z - BALL_R); let e = E(); for (let i = 0; i < 800 && b.state; i++) { w.step(); const n = E(); worst = Math.max(worst, (n - e) / (e + 1000)); e = Math.min(e, n) === n ? n : n; } }
  ok('no bounce ever adds energy', worst < 0.004, `worst step gain ${(worst * 100).toFixed(3)} %`);
}
const files = fs.readdirSync('tables').filter((f) => f.endsWith('.json')).sort();
for (const f of files) {
  const L = compileLayout(JSON.parse(fs.readFileSync('tables/' + f, 'utf8'))), P = new Program(L); ok(`${f} compiles without problems`, !P.errors.length, P.errors[0] ?? '');
  const a = play(P, 77, 3), b = play(P, 77, 3), c = play(P, 78, 3); ok(`${f} same seed, same game`, JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c), JSON.stringify(a));
  // snapshots the autopilot relies on are exact
  const g = new Game(P, 5, { fx: false, autoPlunge: true }); for (let i = 0; i < 9000; i++) g.step(); const s = new Float64Array(g.snapSize()); g.save(s); for (let i = 0; i < 3000; i++) g.step(); const x = [g.score, ...g.world.balls.map((q) => q.x + q.y)].join(); g.load(s); for (let i = 0; i < 3000; i++) g.step(); ok(`${f} rewinds exactly`, x === [g.score, ...g.world.balls.map((q) => q.x + q.y)].join());
  // storm: six balls at up to 8.5 m/s in every direction, flippers hammering, for a minute
  const st = new Game(P, 9, { fx: false, autoPlunge: true }), r = new Rng(9); let shots = 0;
  for (let t = 0; t < 60000; t++) { if (t % 250 === 0) { st.flip('left', r.next() > 0.4); st.flip('right', r.next() > 0.4); } if (t % 180 === 0) { if (st.world.count() < 6) st.world.addBall(60 + r.next() * 360, 480 + r.next() * 180); for (const q of st.world.balls) if (q.state === 1) { const a1 = r.next() * 6.283, v = 2000 + r.next() * 6500; q.vx = Math.cos(a1) * v; q.vy = Math.sin(a1) * v; shots++; } } st.saveUntil = 1e9; st.step(); }
  ok(`${f} holds the ball in a storm`, st.world.escaped === 0, `${shots} shots at 2–8.5 m/s, ${st.world.escaped} escaped`);
}
console.log(bad ? `\n${bad} failed` : '\nall good'); process.exit(bad ? 1 : 0);
