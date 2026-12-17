import { WAVES, ENEMIES, hpScale, bountyScale, CFG } from '../web/data.js';
let cum = CFG.startGold, cumB = 0;
for (let n = 1; n <= 30; n++) {
  let hp = 0, b = 0, c = 0;
  for (const g of WAVES[n]) { const d = ENEMIES[g.type]; hp += d.hp * hpScale(n) * g.hpMul * g.count; b += Math.max(1, Math.round(d.bounty * bountyScale(n))) * g.count; c += g.count; }
  cum += b + CFG.waveBonus(n);
  console.log(`w${String(n).padStart(2)} n=${String(c).padStart(3)} HP ${String(Math.round(hp)).padStart(7)} bounty ${String(b).padStart(5)} +bonus ${CFG.waveBonus(n)} cumGold ${Math.round(cum)}  hp/gold ${(hp / (cum)).toFixed(1)}`);
}
