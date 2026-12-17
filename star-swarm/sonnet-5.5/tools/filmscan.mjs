// usage: node tools/filmscan.mjs <sidesCount> <from> <to>   -> one line per seed with drama metrics
import { createMatch, stepMatch } from '../public/js/match.js';
import { handMap } from '../public/js/maps.js';
const mapId = process.argv[5] || null;
const n = +process.argv[2], from = +process.argv[3], to = +process.argv[4];
for (let seed = from; seed <= to; seed++) {
  const m = createMatch(seed, Array(n).fill('hard'), { events: false, map: mapId ? handMap(mapId) : undefined });
  const sim = m.sim; const samples = []; let kills0 = 0; let peak = 0, leadChanges = 0, lastLead = -1;
  while (!sim.ended && sim.time < 330) {
    stepMatch(m);
    if (sim.tick % 150 === 0) {
      const t = Math.round(sim.time);
      sim.computeStats();
      let lead = 0; for (let i = 1; i < n; i++) if (sim.sideStars[i] > sim.sideStars[lead]) lead = i;
      if (lead !== lastLead && lastLead >= 0) leadChanges++; lastLead = lead;
      const kr = (sim.killsTotal - kills0) / 5; kills0 = sim.killsTotal;
      samples.push(`${t}:${sim.n}/${Math.round(kr)}`);
      if (sim.n > peak) peak = sim.n;
    }
  }
  console.log(JSON.stringify({ seed, n, end: Math.round(sim.time), ended: sim.ended, winner: sim.winner, peak, leadChanges, samples: samples.filter((_, i) => i % 3 === 2).join(' ') }));
}
