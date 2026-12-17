// node tools/check.js — verifies the balance claims with plain TDSim.play(seed, orders) calls.
const fs = require('fs'), path = require('path');
const { T, D, monoVariants, mixOrders, runBot } = require('./lib.js');
const { firstTimer } = require('./bots.js');
const root = path.join(__dirname, '..');
let fails = 0;
const say = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS  ' : 'FAIL  ') + msg); };
const t0 = Date.now();

// 1. lazy.json: cheapest stall only, bought whenever affordable, loses
{
  const lazy = JSON.parse(fs.readFileSync(path.join(root, 'lazy.json'), 'utf8'));
  const cheapest = T.towerList.slice().sort((a, b) => a.cost - b.cost)[0];
  const only = lazy.every(o => o.action === 'build' && o.tower === cheapest.id);
  // replay: after each wave's orders there must be no coins left for another one
  const S = T.create(1), by = T.bucket(lazy);
  let greedy = true, skipped = 0;
  for (let w = 1; w <= 30 && S.phase === 'build'; w++) {
    for (const o of by[w]) if (!T.order(S, o)) skipped++;
    if (S.coins >= cheapest.cost && S.towers.length < T.spots.length) greedy = false;
    T.startWave(S); T.runWave(S);
  }
  const r = T.play(1, lazy);
  say(only && greedy && !r.won, `lazy.json: only "${cheapest.id}" (${cheapest.cost}), ${lazy.length} orders, bought whenever affordable=${greedy}, loses on wave ${r.wave}`);
  for (const s of [2, 3, 4, 5]) { const q = T.play(s, lazy); if (q.won) say(false, 'lazy.json wins on seed ' + s); }
}

// 2. one stall type everywhere loses by wave 15
{
  let worst = 0;
  for (const id of D.TOWER_ORDER) {
    let best = 0, bn = '';
    for (const [name, o] of monoVariants(id)) for (const s of [1, 2, 3, 4, 5]) { const r = T.play(s, o); const w = r.won ? 99 : r.wave; if (w > best) { best = w; bn = name + ' seed ' + s; } }
    worst = Math.max(worst, best);
    say(best <= 15, `only ${id}: best of ${monoVariants(id).length} scripts x 5 seeds reaches wave ${best} (${bn})`);
  }
  let mb = 0, mn = '';
  for (const a of ['skewer', 'cracker', 'wok', 'dumpling', 'floss']) for (const b of ['lantern', 'tea', 'skewer', 'wok']) if (a !== b) for (const up of [null, 'A', 'B']) {
    const r = T.play(1, mixOrders(a, b, 3, up)); const w = r.won ? 99 : r.wave; if (w > mb) { mb = w; mn = a + '+' + b + (up ? ' +' + up : ''); }
  }
  say(mb < 99, `lazy two-stall mixes never win (best: ${mn} reaches wave ${mb})`);
}

// 3. thoughtful first-timer loses around wave 20
{
  const ws = [1, 2, 3, 4, 5].map(s => { const r = runBot(s, firstTimer()); return r.res.won ? 99 : r.res.wave; });
  say(ws.every(w => w >= 17 && w <= 23), 'first-timer bot loses on waves ' + ws.join(', ') + ' (seeds 1-5)');
}

// 4. win.json wins seed 1, only just
{
  const win = JSON.parse(fs.readFileSync(path.join(root, 'win.json'), 'utf8'));
  const r = T.play(1, win);
  say(r.won, `win.json on seed 1: ${JSON.stringify({ wave: r.wave, lives: r.lives, won: r.won })} (${win.length} orders)`);
  say(r.won && r.lives <= 10, `win.json only just wins: ${r.lives}/20 lanterns left`);
  console.log('      other seeds: ' + [2, 3, 4, 5, 6, 7].map(s => { const q = T.play(s, win); return s + ':' + (q.won ? 'won/' + q.lives : 'lost@' + q.wave); }).join('  '));
  // drop two purchases at random: how often does it still win?
  let rs = 12345, won = 0, N = 24, lives = 0;
  const rnd = () => (rs = (rs * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < N; i++) {
    const a = Math.floor(rnd() * win.length), b = Math.floor(rnd() * win.length);
    const q = T.play(1, win.filter((o, j) => j !== a && j !== b));
    if (q.won) { won++; lives += q.lives; }
  }
  console.log(`      with 2 random purchases dropped: still wins ${won}/${N}` + (won ? ` (avg ${(lives / won).toFixed(1)} lanterns)` : ''));
  const used = {}; win.forEach(o => { const k = o.action === 'build' ? o.tower : o.action + ' ' + o.tower; used[k] = (used[k] || 0) + 1; });
  console.log('      plan: ' + Object.entries(used).map(e => e[0] + ' x' + e[1]).join(', '));
}
console.log((fails ? fails + ' FAILED' : 'ALL PASS') + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)');
process.exit(fails ? 1 : 0);
