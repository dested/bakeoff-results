import { play, SPOTS, TOWERS, UPG_FOR, Game, DT } from '../src/engine.js';

const seed = Number(process.argv[2] || 1);
const file = process.argv[3];
const orders = file ? JSON.parse((await import('node:fs')).readFileSync(file, 'utf8')) : [];
const t0 = Date.now();
const r = play(seed, orders);
const g = Game.last;
console.log('result', r, 'ms', Date.now() - t0, 'steps-ish', Math.round(g.t * 60));
console.log('kills', g.kills, 'credits', g.credits, 'spent', g.spent, 'towers', g.towers.length);
console.log('leaks', g.leaks.length, g.stats.leakedTypes);
console.log('top blocked', Object.entries(g.stats.blocked).sort((a, b) => b[1] - a[1]).slice(0, 8));
console.log('dmg', Object.entries(g.stats.byTower).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + Math.round(v)).join(' '));
console.log('wave credits', g.waveCredits.map((c) => c.wave + ':' + c.credits).join(' '));
console.log('failed orders', g.orderLog.filter((o) => !o.ok).slice(0, 10), 'total failed', g.orderLog.filter((o) => !o.ok).length);
console.log('last leaks', g.leaks.slice(-6));
