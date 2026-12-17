import { FIXED_DT } from '../src/core/constants';
import { MatchEngine, simulateMatch } from '../src/core/engine';
import { hashSeed, PRNG } from '../src/core/prng';

const N = 100;
const tStart = performance.now();

let finished = 0;
let tied = 0;
let otGames = 0;
let totalPts = 0;
let minTeamScore = Infinity;
let maxTeamScore = -Infinity;
let totalDunks = 0;
let totalAlleyOops = 0;
let totalFGM = 0;
let totalFGA = 0;
let totalTPM = 0;
let totalTPA = 0;
let totalReb = 0;
let totalAst = 0;
let totalStl = 0;
let totalBlk = 0;
let totalShv = 0;
let totalFire = 0;
let totalGoaltend = 0;
let totalShotClock = 0;
let closeGames = 0;
const teamKeys = ['volts', 'flares', 'jackals', 'phantoms'];

for (let i = 1; i <= N; i++) {
  const numSeed = hashSeed(i);
  const rng = new PRNG(numSeed ^ 0x51a7b3);
  const t0 = rng.int(0, 3);
  let t1 = rng.int(0, 2);
  if (t1 >= t0) t1++;

  const engine = new MatchEngine({
    seed: numSeed,
    mode: 'demo',
    difficulty: 'allstar',
    teamKeys: [teamKeys[t0], teamKeys[t1]],
    headless: true,
    enableReplays: false,
    autoAdvanceBreaks: true,
  });

  let ticks = 0;
  while (!engine.state.done && ticks < 180000) {
    engine.step(FIXED_DT);
    for (const ev of engine.state.events) {
      if (ev.type === 'on_fire') totalFire++;
      if (ev.type === 'goaltend') totalGoaltend++;
      if (ev.type === 'shot_clock_violation') totalShotClock++;
    }
    ticks++;
  }

  const s = engine.state;
  if (s.done) finished++;
  if (s.score[0] === s.score[1]) tied++;
  if (s.quarter > 4) otGames++;
  if (Math.abs(s.score[0] - s.score[1]) <= 6) closeGames++;

  totalPts += s.score[0] + s.score[1];
  minTeamScore = Math.min(minTeamScore, s.score[0], s.score[1]);
  maxTeamScore = Math.max(maxTeamScore, s.score[0], s.score[1]);
  totalDunks += s.totalDunks;

  for (const p of s.players) {
    totalFGM += p.box.fgm;
    totalFGA += p.box.fga;
    totalTPM += p.box.tpm;
    totalTPA += p.box.tpa;
    totalAlleyOops += p.box.alleyOops;
    totalReb += p.box.rebounds;
    totalAst += p.box.assists;
    totalStl += p.box.steals;
    totalBlk += p.box.blocks;
    totalShv += p.box.shoves;
  }

  if (i <= 10) {
    console.log(
      `Game #${i.toString().padStart(2)}: ${s.teams[0].shortName} ${s.score[0]} - ${s.score[1]} ${s.teams[1].shortName} | Q=${s.quarter} | Dunks=${s.totalDunks} | Sec=${Math.round(s.elapsedGameSeconds)}`
    );
  }
}

const elapsedMs = performance.now() - tStart;
const simCheck = simulateMatch(42);
const simCheck2 = simulateMatch(42);
const deterministic =
  simCheck.score[0] === simCheck2.score[0] &&
  simCheck.score[1] === simCheck2.score[1] &&
  simCheck.dunks === simCheck2.dunks;

console.log('\n=== 100-MATCH MONTE CARLO REPORT ===');
console.log(`Elapsed: ${elapsedMs.toFixed(1)} ms (${(elapsedMs / N).toFixed(2)} ms/match)`);
console.log(`Finished: ${finished}/${N} | Tied: ${tied} | Deterministic: ${deterministic}`);
console.log(`Avg Team Score: ${(totalPts / (N * 2)).toFixed(1)} (min ${minTeamScore}, max ${maxTeamScore})`);
console.log(`Close games (<=6 pts): ${closeGames}/${N} | OT games: ${otGames}/${N}`);
console.log(`FG%: ${((totalFGM / Math.max(1, totalFGA)) * 100).toFixed(1)}% (${(totalFGM / N).toFixed(1)}/${(totalFGA / N).toFixed(1)} per game)`);
console.log(`3PT%: ${((totalTPM / Math.max(1, totalTPA)) * 100).toFixed(1)}% (${(totalTPM / N).toFixed(1)}/${(totalTPA / N).toFixed(1)} per game)`);
console.log(`Avg Dunks/game: ${(totalDunks / N).toFixed(1)} | Alley-Oops/game: ${(totalAlleyOops / N).toFixed(2)}`);
console.log(`Avg Rebounds: ${(totalReb / N).toFixed(1)} | Assists: ${(totalAst / N).toFixed(1)} | Steals: ${(totalStl / N).toFixed(1)} | Blocks: ${(totalBlk / N).toFixed(1)} | Shoves: ${(totalShv / N).toFixed(1)}`);
console.log(`ON FIRE activations/game: ${(totalFire / N).toFixed(2)} | Goaltends/game: ${(totalGoaltend / N).toFixed(2)} | ShotClockViol/game: ${(totalShotClock / N).toFixed(2)}`);
