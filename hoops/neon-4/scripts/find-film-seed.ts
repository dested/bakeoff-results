import { FIXED_DT } from '../src/core/constants';
import { MatchEngine } from '../src/core/engine';

const matchups: Array<[string, string]> = [
  ['volts', 'phantoms'],
  ['volts', 'flares'],
  ['flares', 'jackals'],
  ['jackals', 'phantoms'],
];

interface Candidate {
  seed: number;
  teams: [string, string];
  rating: number;
  summary: string;
}

const best: Candidate[] = [];

for (const teams of matchups) {
  for (let seed = 2001; seed <= 2500; seed++) {
    const eng = new MatchEngine({
      seed,
      mode: 'film',
      difficulty: 'allstar',
      teamKeys: teams,
      headless: false,
      enableReplays: true,
      autoAdvanceBreaks: true,
    });

    let dunks = 0;
    let firstDunkSec = 999;
    let oops = 0;
    let threes = 0;
    let blocks = 0;
    let shoves = 0;
    let steals = 0;
    let fires = 0;
    let replays = 0;
    const dunkTypes = new Set<string>();

    for (let tick = 0; tick < 58 * 60; tick++) {
      const wallSec = tick / 60;
      eng.step(FIXED_DT);
      for (const ev of eng.state.events) {
        if (ev.type === 'dunk') {
          dunks++;
          if (firstDunkSec === 999) firstDunkSec = wallSec;
          if (ev.dunkId) dunkTypes.add(ev.dunkId);
        }
        if (ev.type === 'alley_oop') {
          oops++;
          dunks++;
          if (firstDunkSec === 999) firstDunkSec = wallSec;
          if (ev.dunkId) dunkTypes.add(ev.dunkId);
        }
        if (ev.type === 'score' && ev.points === 3) threes++;
        if (ev.type === 'block') blocks++;
        if (ev.type === 'shove') shoves++;
        if (ev.type === 'steal') steals++;
        if (ev.type === 'on_fire') fires++;
        if (ev.type === 'replay_start') replays++;
      }
    }

    const s = eng.state;
    const allFeaturesBonus =
      fires >= 1 && oops >= 1 && threes >= 1 && blocks >= 1 && shoves >= 1 && replays >= 2 ? 60 : 0;
    const closeBonus = Math.abs(s.score[0] - s.score[1]) <= 6 ? 12 : 0;
    const earlyDunkBonus = firstDunkSec < 9 ? 18 : firstDunkSec < 14 ? 8 : 0;
    const rating =
      allFeaturesBonus +
      dunks * 7 +
      dunkTypes.size * 10 +
      oops * 18 +
      fires * 28 +
      replays * 12 +
      Math.min(threes, 4) * 8 +
      Math.min(blocks, 4) * 7 +
      Math.min(shoves, 3) * 7 +
      Math.min(steals, 3) * 5 +
      closeBonus +
      earlyDunkBonus;

    if (rating >= 170) {
      best.push({
        seed,
        teams,
        rating,
        summary: `seed=${seed} ${teams[0]} vs ${teams[1]} | score=${s.score[0]}-${s.score[1]} | dunks=${dunks}(${dunkTypes.size} types, first@${firstDunkSec.toFixed(1)}s) | oops=${oops} | 3pt=${threes} | fire=${fires} | replays=${replays} | blk=${blocks} shv=${shoves} stl=${steals}`,
      });
    }
  }
}

best.sort((a, b) => b.rating - a.rating);
console.log('=== UNICORN 60s ?film=1 SEEDS ===');
for (const c of best.slice(0, 10)) {
  console.log(`[${c.rating}] ${c.summary}`);
}
