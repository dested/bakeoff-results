import { runPolicy, TOWER_ORDER } from './lib.mjs';
import { mono, novice } from './bots.mjs';
const seed = +process.argv[2] || 1;
const row = (name, r, ms) => console.log(name.padEnd(22), JSON.stringify(r.result), ms + 'ms');
for (const t of TOWER_ORDER) for (const m of ['none', 'first', 'after']) {
  const t0 = Date.now(); const r = runPolicy(seed, mono(t, m)); row('mono ' + t + ' ' + m, r, Date.now() - t0);
}
{ const t0 = Date.now(); const r = runPolicy(seed, novice()); row('novice', r, Date.now() - t0); }
