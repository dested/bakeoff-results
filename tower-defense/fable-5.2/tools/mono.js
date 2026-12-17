const { T, D, monoVariants, mixOrders } = require('./lib.js');
const seeds = process.env.QUICK ? [1, 3] : [1, 2, 3, 4, 5];
let worstAll = 0;
for (const id of D.TOWER_ORDER) {
  let worst = 0, wn = '';
  for (const [name, o] of monoVariants(id)) for (const s of seeds) { const r = T.play(s, o); const w = r.won ? 99 : r.wave; if (w > worst) { worst = w; wn = name + ' s' + s; } }
  console.log(id.padEnd(9), 'best mono reaches wave', worst, '(' + wn + ')');
  worstAll = Math.max(worstAll, worst);
}
if (process.env.QUICK) process.exit(0);
const ids = D.TOWER_ORDER;
let mixBest = 0, mn = '';
for (const a of ids) for (const b of ids) if (a !== b) for (const ev of [2, 3, 4]) for (const up of [null, 'A', 'B']) {
  const r = T.play(1, mixOrders(a, b, ev, up)); const w = r.won ? 99 : r.wave;
  if (w > mixBest) { mixBest = w; mn = a + '+' + b + '/' + ev + (up || ''); }
  if (w >= 22) console.log('  mix', a, b, ev, up, '->', w);
}
console.log('best 2-mix', mixBest, mn, ' worst mono', worstAll);
