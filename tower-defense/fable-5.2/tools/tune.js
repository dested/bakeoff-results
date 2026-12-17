// node tools/tune.js script.json  — how many lanterns does the script keep as the last waves get hungrier?
const fs = require('fs');
const { T, D } = require('./lib.js');
const o = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const from = +(process.argv[3] || 24);
const base = D.hpMul;
for (const F of [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.13, 0.16, 0.2, 0.25, 0.3]) {
  D.hpMul = w => base(w) * (1 + F * Math.max(0, w - from));
  const lv = [];
  const r = T.play(1, o, { onWave: (w, S) => lv.push(S.lives) });
  console.log('F', F, JSON.stringify({ wave: r.wave, lives: r.lives, won: r.won, coins: r.coins }), 'lives by wave from 20:', lv.slice(19).join(','));
}
D.hpMul = base;
