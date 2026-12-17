// Stress a table without a browser.
//   node scripts/sim.ts [tableId] [games] [--svg out.svg]
// Reports escapes, ball searches (stuck spots), how often each shot is made and game length.
import fs from 'node:fs';
import { playGame } from '../src/engine/headless.ts';
import { compileTable } from '../src/engine/table.ts';

const args = process.argv.slice(2);
const svgAt = args.indexOf('--svg');
const svgOut = svgAt >= 0 ? args.splice(svgAt, 2)[1] : null;
const id = args[0] ?? 'abyss';
const games = Number(args[1] ?? 100);
const def = JSON.parse(fs.readFileSync(new URL(`../tables/${id}.json`, import.meta.url), 'utf8'));
const table = compileTable(def);

const hits: Record<string, number> = {};
const stuck: [number, number][] = [];
const escapes: [number, number, number][] = [];
const heat = new Map<string, number>();
let seconds = 0;
let escaped = 0;
let drained = 0;
const scores: number[] = [];
const t0 = performance.now();
for (let seed = 1; seed <= games; seed++) {
  const r = playGame(table, seed, 3, (g) => {
    for (const f of g.fx) if (f.t === 'ev') void f;
    if (g.world.ticks % 50 === 0)
      for (const b of g.world.balls)
        if (b.mode === 0) {
          const k = `${Math.floor(b.x / 8)},${Math.floor(b.y / 8)}`;
          heat.set(k, (heat.get(k) ?? 0) + 1);
        }
  });
  seconds += r.seconds;
  escaped += r.escaped;
  drained += r.drained;
  scores.push(r.score);
  if (r.escaped) escapes.push([seed, r.escaped, r.score]);
}
const ms = performance.now() - t0;

// second pass with events on a sample, for shot statistics
import { Game } from '../src/engine/game.ts';
import { Flapper } from '../src/engine/headless.ts';
for (let seed = 1; seed <= Math.min(games, 60); seed++) {
  const g = new Game(table, seed);
  g.autoLaunch = true;
  const flap = new Flapper(g.world.rng.s);
  while (g.phase !== 'over' && g.world.ticks < 2_700_000) {
    flap.drive(g);
    g.step();
    for (const f of g.fx) {
      if (f.t === 'ev') {
        const e = f.e;
        if (e.k === 'ballSearch') stuck.push([Math.round(e.x), Math.round(e.y)]);
        if (['bumper', 'sling', 'target', 'drop', 'rollover', 'spinner', 'saucer', 'rampEnter', 'rampExit', 'rampFail', 'kickback', 'ballSearch', 'escape', 'sensor'].includes(e.k)) {
          const k = e.k.startsWith('ramp') ? `${e.k}:${e.i}` : e.k === 'target' || e.k === 'drop' || e.k === 'sensor' || e.k === 'rollover' ? `${e.k}:${e.i}` : e.k;
          hits[k] = (hits[k] ?? 0) + 1;
        }
      } else if (f.t === 'msg' && /MULTIBALL$|LOCKED|JACKPOT|SKILL|ORBIT|TRENCH|BLOOM|LOCK IS/.test(f.text)) hits[f.text] = (hits[f.text] ?? 0) + 1;
    }
    g.fx.length = 0;
  }
}

scores.sort((a, b) => a - b);
console.log(`${games} games in ${(ms / 1000).toFixed(1)}s (${(seconds / (ms / 1000)).toFixed(0)}x real time)`);
console.log(`avg game ${(seconds / games).toFixed(1)}s, drained ${(drained / games).toFixed(1)}/game, ESCAPED ${escaped}`);
console.log(`score median ${scores[scores.length >> 1]}, max ${scores[scores.length - 1]}`);
if (escapes.length) console.log('escapes (seed,count,score):', escapes.slice(0, 10));
console.log('hits over sample games:', hits);
console.log(`ball searches: ${stuck.length}`);
if (stuck.length) {
  const c = new Map<string, number>();
  for (const [x, y] of stuck) c.set(`${Math.round(x / 20) * 20},${Math.round(y / 20) * 20}`, (c.get(`${Math.round(x / 20) * 20},${Math.round(y / 20) * 20}`) ?? 0) + 1);
  console.log([...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10));
}

if (svgOut) {
  const W = table.w;
  const H = table.h;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 1.6}" height="${H * 1.6}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#111"/>`;
  const max = Math.max(...heat.values());
  for (const [k, v] of heat) {
    const [x, y] = k.split(',').map(Number);
    s += `<rect x="${x * 8}" y="${y * 8}" width="8" height="8" fill="#f80" opacity="${Math.min(0.9, Math.pow(v / max, 0.35))}"/>`;
  }
  for (const c of table.colliders) {
    const col = c.type === 0 ? '#ccc' : c.type === 1 ? '#f4a' : c.type === 2 ? '#4ff' : c.type === 5 ? '#0f0' : '#ff0';
    if (c.seg) s += `<line x1="${c.ax}" y1="${c.ay}" x2="${c.bx}" y2="${c.by}" stroke="${col}" stroke-width="${c.r * 2}" stroke-linecap="round"/>`;
    else s += `<circle cx="${c.ax}" cy="${c.ay}" r="${c.r}" fill="none" stroke="${col}" stroke-width="2"/>`;
  }
  for (const f of table.flippers)
    for (const a of [f.rest, f.up]) {
      const tx = f.px + Math.cos(a) * f.len;
      const ty = f.py + Math.sin(a) * f.len;
      s += `<line x1="${f.px}" y1="${f.py}" x2="${tx}" y2="${ty}" stroke="#f33" stroke-width="${f.r1 + f.r2}" stroke-linecap="round" opacity="${a === f.rest ? 1 : 0.4}"/>`;
    }
  for (const r of table.rails) {
    let d = '';
    for (let i = 0; i < r.n; i++) d += `${i ? 'L' : 'M'}${r.x[i].toFixed(0)} ${r.y[i].toFixed(0)}`;
    s += `<path d="${d}" fill="none" stroke="#a6f" stroke-width="4" opacity="0.8"/><line x1="${r.ma[0]}" y1="${r.ma[1]}" x2="${r.mb[0]}" y2="${r.mb[1]}" stroke="#a6f" stroke-width="3"/>`;
  }
  for (const list of [table.rollovers, table.saucers, table.kickbacks])
    for (const e of list) s += `<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${(e as any).r ?? 14}" fill="none" stroke="#0af" stroke-width="2"/>`;
  s += `<line x1="0" y1="${table.drainY}" x2="${W}" y2="${table.drainY}" stroke="#f00" stroke-dasharray="6 6"/>`;
  s += '</svg>';
  fs.writeFileSync(svgOut, s);
}
