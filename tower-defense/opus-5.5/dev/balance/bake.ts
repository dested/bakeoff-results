// bun dev/balance/bake.ts <orders.json> <out.json>
// Plays a list of orders as fast as money allows, then writes each order back under the night it really happened in.
import { readFileSync, writeFileSync } from 'fs'; import { Sim, Script, play, type Order } from '../../src/sim/sim'; import { TOWER } from '../../src/sim/data';
const [, , src, out] = process.argv; const orders: Order[] = JSON.parse(readFileSync(src, 'utf8'));
const sim = new Sim(1), sc = new Script(orders); while (sim.phase !== 'won' && sim.phase !== 'lost') { sc.pump(sim); if (sim.phase === 'build') sim.startNight(); else sim.step(); }
const kindAt = new Map<string, string>(); const done = sim.log.map(o => { const k = o.x + ',' + o.y; if (o.action === 'build') { kindAt.set(k, o.tower); return { wave: o.wave, action: o.action, tower: o.tower, x: o.x, y: o.y }; } if (o.action === 'upgrade') { const kind = kindAt.get(k)!; return { wave: o.wave, action: o.action, tower: kind, x: o.x, y: o.y, path: TOWER[kind as 'pepper'].a.some(u => u.id === o.tower) ? 'a' : 'b' }; } return { wave: o.wave, action: o.action, tower: o.action === 'sell' ? kindAt.get(k)! : o.tower, x: o.x, y: o.y }; });
const res = play(1, done as Order[]); console.log('as given', sim.phase, sim.night, sim.lives, '| rewritten', JSON.stringify(res), done.length, 'orders, kinds', [...new Set(done.filter(o => o.action === 'build').map(o => o.tower))].join(' '), '| never reached', orders.length - done.length, '| skipped', sc.skipped.length);
writeFileSync(out, '[\n' + done.map(o => ' ' + JSON.stringify(o)).join(',\n') + '\n]\n');
