// lazy.json: only the cheapest stall, as often as it can be afforded, best street coverage first. No upgrades.
const { T, D, rankSpots, runBot } = require('./lib.js');
const cheapest = T.towerList.slice().sort((a, b) => a.cost - b.cost)[0];
function lazyBot(api) {
  const { S } = api;
  const spots = rankSpots(D.TOWERS[cheapest.id].base.range, 0.3);
  for (const s of spots) {
    if (S.coins < cheapest.cost) break;
    if (!T.towerAt(S, s.x, s.y)) api.try({ action: 'build', tower: cheapest.id, x: s.x, y: s.y });
  }
}
module.exports = { lazyBot, cheapest };
if (require.main === module) {
  const r = runBot(1, lazyBot);
  const chk = T.play(1, r.orders);
  console.log('cheapest', cheapest.id, cheapest.cost, 'orders', r.orders.length, 'result', JSON.stringify(chk), 'leaks/wave', r.hist.join(','));
  for (const s of [2, 3, 4, 5]) console.log(' seed', s, JSON.stringify(T.play(s, r.orders)));
  if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(r.orders).replace(/\},/g, '},\n'));
}
