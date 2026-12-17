// npm run table -- <command> tables/<file>.json
//   check   validate, play 40 games, list problems, report what the ball can and can't reach
//   shots   fire the ball off each flipper at many timings and show where every shot goes
//   plan    draw a top-down blueprint (.png or .svg) with element ids
//   play    one game: npm run table -- play tables/x.json <seed> <balls>
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { compileLayout, type Layout } from '../src/sim/layout';
import { Program } from '../src/sim/game';
import { flapGame, play } from '../src/sim/headless';
import { validateTable } from '../src/sim/validate';
import { planSvg } from '../src/sim/plan';
import { shotMap } from '../src/sim/shots';
import { Autopilot } from '../src/sim/autopilot';
import { Game } from '../src/sim/game';

const [cmd, file, ...rest] = process.argv.slice(2);
if (!cmd || !file) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 6).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(2); }

const spec = (() => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error(`✗ ${file} is not valid JSON: ${(e as Error).message}`); process.exit(1); } })();
const dir = path.dirname(path.resolve(file));
const problems = validateTable(spec);
for (const a of ['playfield', 'backglass', 'cabinet', 'plastics']) { const v = spec.theme?.art?.[a]; if (typeof v === 'string' && /^[\w./-]+\.svg$/.test(v) && !fs.existsSync(path.join(dir, v))) problems.push(`theme.art.${a}: file "${v}" not found next to the table`); }
if (path.basename(file, '.json') !== spec.id) problems.push(`id "${spec.id}" must equal the file name "${path.basename(file, '.json')}"`);
const fatal = (list: string[]) => { for (const p of list) console.log('  ✗ ' + p); };
let L: Layout, P: Program;
try { L = compileLayout(spec); P = new Program(L); } catch (e) { fatal(problems); console.error('✗ cannot build the table:', e); process.exit(1); }
const name = (i: number) => L.els[i]?.id ?? `${L.els[i]?.type}#${i}`;

if (cmd === 'plan') {
  const out = rest[0] ?? path.join('/tmp', spec.id + '-plan.png');
  const svg = planSvg(L, dir && spec.theme?.art?.playfield && rest.includes('--art') ? art(spec.theme.art.playfield) : null);
  if (out.endsWith('.svg')) fs.writeFileSync(out, svg);
  else fs.writeFileSync(out, new Resvg(svg, { fitTo: { mode: 'height', value: 1500 }, font: { loadSystemFonts: true } }).render().asPng());
  console.log(out);
} else if (cmd === 'play') {
  console.log(JSON.stringify(play(P, rest[0] ?? '1', rest[1] ? +rest[1] : undefined)));
} else if (cmd === 'shots') {
  const m = shotMap(P);
  for (const f of m) {
    console.log(`\n${f.flipper} flipper — ball on a trapped-ball release, flipped at different moments (early shots go across, late shots go straight up)`);
    let last = '', from = 0; const flush = (to: number) => { if (last && last !== '(nothing)') console.log(`  ${String(from).padStart(4)}–${String(to).padEnd(4)} ms  ${last}`); };
    for (const s of f.shots) { const t = (s.hits.length ? s.hits.slice(0, 6).join(' → ') : '(nothing)') + (s.drained ? '  ⤓ drains' : ''); if (t !== last) { flush(s.delay - f.step); last = t; from = s.delay; } }
    flush(f.shots.length ? f.shots[f.shots.length - 1].delay : 0);
    const c = new Map<string, number>(); for (const s of f.shots) if (s.first) c.set(s.first, (c.get(s.first) ?? 0) + 1);
    console.log('  window (ms of timing that hits it first): ' + [...c].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v * f.step}`).join(', '));
  }
} else if (cmd === 'check') {
  const errs = [...problems, ...P.errors];
  if (errs.length) { console.log(`${errs.length} problem(s):`); fatal(errs); } else console.log('✓ valid');
  for (const w of L.warnings) console.log('  ! ' + w);
  const N = 40, hits = new Float64Array(L.els.length); let t = 0, esc = 0, resc = 0, wall = Date.now(); const ball: number[] = [], scores: number[] = [];
  const stuck: string[] = [];
  for (let s = 1; s <= N; s++) {
    const g = flapGame(P, s, 3, 1800);
    g.hits.forEach((h, i) => { hits[i] += h; }); t += g.seconds; esc += g.world.escaped; resc += g.world.rescues; ball.push(g.seconds / Math.max(1, g.drained)); scores.push(g.score);
    if (g.phase !== 'over') stuck.push(`seed ${s} never finished`);
  }
  wall = Date.now() - wall; scores.sort((a, b) => a - b);
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  console.log(`\n${N} games, flippers flapping at random (${(t / (wall / 1000)).toFixed(0)}× real time)`);
  console.log(`  ball time  median ${med(ball).toFixed(1)} s   score  median ${med(scores).toLocaleString('en')}  best ${scores[N - 1].toLocaleString('en')}`);
  console.log(`  escaped ${esc}   stuck balls rescued ${resc}${resc > 2 ? '   ✗ the ball gets stuck somewhere (see: npm run table -- stuck)' : ''}`);
  for (const s of stuck) console.log('  ✗ ' + s);
  const kinds = new Set(['bumper', 'sling', 'target', 'drops', 'rollover', 'spinner', 'kicker', 'ramp']);
  const per = L.els.map((e, i) => ({ i, e })).filter(({ e }) => kinds.has(e.type)).map(({ i }) => ({ n: name(i), h: hits[i] / N })).sort((a, b) => b.h - a.h);
  console.log('  hits per game: ' + per.map((q) => `${q.n} ${q.h < 1 ? q.h.toFixed(2) : q.h.toFixed(1)}`).join(', '));
  const never = per.filter((q) => q.h === 0); if (never.length) console.log('  ! never hit: ' + never.map((q) => q.n).join(', '));
  // and with somebody who can play
  const M = +(rest[0] ?? 4); let at = 0, ascore: number[] = []; const ah = new Float64Array(L.els.length);
  for (let s = 1; s <= M; s++) { const g = new Game(P, 'skilled' + s, { fx: false, balls: 3 }); const ap = new Autopilot(g); while (g.phase !== 'over' && g.seconds < 600) { ap.tick(); g.step(); } at += g.seconds; ascore.push(g.score); g.hits.forEach((h, i) => { ah[i] += h; }); esc += g.world.escaped; }
  console.log(`\n${M} games by the autopilot (a good player; capped at 10 min)\n  game time avg ${(at / M).toFixed(0)} s   score median ${med(ascore).toLocaleString('en')}   escaped ${esc}`);
  console.log('  hits per game: ' + per.map((q) => ({ n: q.n, h: ah[L.els.findIndex((_, i) => name(i) === q.n)] / M })).sort((a, b) => b.h - a.h).map((q) => `${q.n} ${q.h.toFixed(1)}`).join(', '));
  process.exit(errs.length || esc ? 1 : 0);
} else if (cmd === 'stuck') {
  // where do balls come to rest?
  const spots = new Map<string, number>();
  for (let s = 1; s <= 60; s++) {
    const g = new Game(P, s, { fx: false, autoPlunge: true });
    const old = g.world.listen; g.world.listen = (ev, el, part, b, v) => { if (ev === 10) { const k = `${Math.round(b.x / 5) * 5},${Math.round(b.y / 5) * 5} z${Math.round(b.z)}`; spots.set(k, (spots.get(k) ?? 0) + 1); } old(ev, el, part, b, v); };
    for (let t = 0; t < 900000 && g.phase !== 'over'; t++) { if (t % 400 === 0) { g.flip('left', true); g.flip('right', true); } if (t % 400 === 120) { g.flip('left', false); g.flip('right', false); } g.step(); }
  }
  console.log(spots.size ? [...spots].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${v}× at ${k}`).join('\n') : 'no stuck balls in 60 games');
} else { console.error('unknown command ' + cmd); process.exit(2); }

function art(a: string) { return a.trim().startsWith('<') ? a : fs.readFileSync(path.join(dir, a), 'utf8'); }
