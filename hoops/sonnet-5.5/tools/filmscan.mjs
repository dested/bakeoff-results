// Finds a good seed for the self-playing film (?film=1): runs the film configuration headless and rates the first ~60 s of
// *film time* (game time + the pauses replays add) by how many highlights land in it.
//   node tools/filmscan.mjs [firstSeed] [count] [quarterSeconds]
import { World } from '../src/sim/world.js';
import { configForSeed } from '../src/sim/match.js';

const s0 = +(process.argv[2] || 1), n = +(process.argv[3] || 60), quarter = +(process.argv[4] || 32);
const FILM_LOAD = 1.8, FILM_LEN = 60, REPLAY_LEN = 5.2;

export function scanSeed(seed, quarterSeconds = quarter, teams = null) {
  const cfg = configForSeed(seed, { difficulty: 2, film: true, quarterSeconds, breakSeconds: 3 });
  if (teams) cfg.teams = teams;
  const w = new World(cfg);
  w.startMatch();
  let tf = FILM_LOAD, lastReplay = -99, pendingReplay = -1;
  let slowUntil = -1;
  const hits = [];
  const types = new Set();
  let guard = 0;
  while (tf < FILM_LEN && !w.done && guard++ < 60 * 400) {
    w.step(1 / 60);
    const slow = w.t < slowUntil ? 2 : 1;
    tf += (1 / 60) * slow;
    for (const e of w.events) {
      if (e.type === 'slowmo') slowUntil = Math.max(slowUntil, w.t + (e.delay || 0) + (e.dur || 0.5));
      if (e.type === 'dunk') {
        hits.push({ t: tf, k: 'dunk', show: e.show, oop: e.oop, shatter: e.shatter, id: e.dunkId });
        types.add(e.dunkId);
        if ((e.show >= 4 || e.oop || e.shatter) && w.t - lastReplay >= 28) { pendingReplay = w.t + 1.0; lastReplay = w.t; }
      } else if (['block', 'steal', 'fire', 'goaltend', 'shotclock'].includes(e.type)) hits.push({ t: tf, k: e.type });
      else if (e.type === 'score' && e.pts === 3) hits.push({ t: tf, k: 'three', buzzer: e.buzzer });
      else if (e.type === 'shove' && e.big) hits.push({ t: tf, k: 'bigshove' });
      else if (e.type === 'buzzer') hits.push({ t: tf, k: 'buzzer' });
    }
    w.events.length = 0;
    if (pendingReplay > 0 && w.t >= pendingReplay && w.deadBall) { tf += REPLAY_LEN; pendingReplay = -1; hits.push({ t: tf, k: 'replay' }); }
  }
  let score = 0;
  const cnt = {};
  for (const h of hits) {
    cnt[h.k] = (cnt[h.k] || 0) + 1;
    if (h.t > FILM_LEN - 1) continue;
    const early = h.t < 12 ? 1.3 : 1;
    if (h.k === 'dunk') score += (1 + h.show * 0.8 + (h.oop ? 3 : 0) + (h.shatter ? 4 : 0)) * early;
    else if (h.k === 'fire') score += 6;
    else if (h.k === 'block') score += 2.5; else if (h.k === 'steal') score += 1.5; else if (h.k === 'three') score += 2.5;
    else if (h.k === 'bigshove') score += 2; else if (h.k === 'buzzer') score += 2;
    else if (h.k === 'goaltend' || h.k === 'shotclock') score -= 2;
  }
  score += types.size * 1.5;
  const replays = cnt.replay || 0;
  if (replays > 2) score -= (replays - 2) * 6;
  if (replays === 0) score -= 4;
  // a closer game reads better on screen; so does fire early enough to see it burn
  const diff = Math.abs(w.score[0] - w.score[1]);
  if (diff <= 4 && w.score[0] > 0 && w.score[1] > 0) score += 5;
  else if (w.score[0] === 0 || w.score[1] === 0) score -= 6;
  const fireHit = hits.find((h) => h.k === 'fire');
  if (fireHit && fireHit.t < 47) score += 4;
  if (hits.some((h) => h.k === 'dunk' && h.oop && h.t < 52)) score += 9;
  return { seed, score, cnt, types: types.size, firstDunk: (hits.find((h) => h.k === 'dunk') || {}).t, teams: cfg.teams, end: w.score.join('-'), oopT: (hits.find((h) => h.k === 'dunk' && h.oop) || {}).t | 0, shatT: (hits.find((h) => h.k === 'dunk' && h.shatter) || {}).t | 0, fireT: fireHit ? Math.round(fireHit.t) : null };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = [];
  for (let s = s0; s < s0 + n; s++) res.push(scanSeed(s));
  res.sort((a, b) => b.score - a.score);
  for (const r of res.slice(0, 12)) console.log(JSON.stringify(r));
}
