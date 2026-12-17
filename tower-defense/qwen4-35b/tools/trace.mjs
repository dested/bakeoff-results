// Runs a strategy wave-by-wave with logging. usage: node tools/trace.mjs <strategyFile.mjs> [seed]
import path from 'node:path';
import { createGame, step, applyOrder } from '../js/sim.js';
import { ENEMIES } from '../js/data.js';

const mod = await import(path.resolve(process.argv[2]));
const seed = Number(process.argv[3] || 1);
const orders = mod.default || mod.orders;

const g = createGame(seed);
const byWave = new Map();
for (const o of orders) {
  const w = o.wave | 0;
  if (!byWave.has(w)) byWave.set(w, []);
  byWave.get(w).push(o);
}

const DT = 1 / 60;
let guard = 0;
const waveLog = [];
while (g.phase !== 'won' && g.phase !== 'lost' && guard++ < 60 * 60 * 45) {
  const w = g.wave + 1;
  const list = byWave.get(w);
  if (list) { for (const o of list) applyOrder(g, o); byWave.delete(w); }
  const livesBefore = g.lives;
  const goldBefore = g.gold;
  let leakTypes = {};
  // drain events for leak info
  let inner = 0;
  while (inner++ < 60 * 240) {
    step(g, DT);
    for (const e of g.events) if (e.kind === 'leak') leakTypes[e.type] = (leakTypes[e.type] || 0) + 1;
    g.events.length = 0;
    if (g.phase === 'lost' || g.phase === 'won') break;
    if (g.phase === 'prep' && g.wave >= w) break;
  }
  waveLog.push({
    wave: g.wave, livesLost: livesBefore - g.lives, lives: g.lives,
    gold: Math.floor(g.gold), goldGain: Math.floor(g.gold - goldBefore),
    towers: g.towers.length, kills: g.stats.kills,
    leaks: leakTypes,
  });
  if (g.phase === 'lost') break;
}

console.log(`seed ${seed} -> ${g.phase === 'won' ? 'WON' : 'LOST'} at wave ${g.wave}, lives ${g.lives}`);
for (const r of waveLog) {
  const leakStr = Object.entries(r.leaks).map(([t, n]) => `${ENEMIES[t]?.name || t}x${n}`).join(', ');
  console.log(`w${String(r.wave).padStart(2)} lives-${String(r.livesLost).padStart(2)} (${String(r.lives).padStart(2)})  gold+${String(r.goldGain).padStart(3)}=${String(r.gold).padStart(4)}  towers=${String(r.towers).padStart(2)}  kills=${String(r.kills).padStart(3)}  ${leakStr}`);
}