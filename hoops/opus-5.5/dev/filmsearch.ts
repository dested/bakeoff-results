// Scans seeds for the most highlight-dense opening minute of the film (runs in the browser's V8 for exact determinism).
// Mirrors the film's replay rules so it can estimate real (wall-clock) time: real = sim time + replay time.
import { Game } from '../src/sim/game';
import { demoConfig } from '../src/sim/sim';
const q = new URLSearchParams(location.search);
const from = +(q.get('from') ?? 1), to = +(q.get('to') ?? 300), realBudget = +(q.get('secs') ?? 56);
const REPLAY_LEN = 4.6, GAP = 7.5;
const out: { seed: string; score: number; desc: string }[] = [];
for (let s = from; s <= to; s++) {
  const seed = 'film-' + s;
  const cfg = demoConfig(seed); cfg.pregameSeconds = 4.6;
  const g = new Game(cfg);
  let sc = 0; const dunkTypes = new Set<string>(); const tags: string[] = [];
  let lastScoreT = 0, maxGap = 0, replayTotal = 0, lastReplay = -999, fire = false;
  while (!g.done && g.time + replayTotal < realBudget) {
    g.step();
    const real = g.time + replayTotal;
    for (const e of g.events) {
      if (e.t === 'score') {
        maxGap = Math.max(maxGap, g.time - lastScoreT); lastScoreT = g.time;
        let prio = 0;
        if (e.kind === 'dunk') {
          const d = e.oop ? 'oop' : e.dunk!;
          prio = d === 'twohand' ? 1 : d === 'tomahawk' || d === 'reverse' ? 2 : 3; if (e.oop) prio = 4;
          if (!dunkTypes.has(d)) { sc += d === 'twohand' ? 1 : 3.2; dunkTypes.add(d); } else sc += 0.6;
          tags.push(d + '@' + real.toFixed(0));
        } else if (e.pts === 3) { sc += 2.5; tags.push('3@' + real.toFixed(0)); } else { sc += 0.5; tags.push('2'); }
        if (e.buzzer) prio = 5;
        if (prio >= 2 && g.time - lastReplay > GAP && g.clock > 3) { lastReplay = g.time; replayTotal += REPLAY_LEN; tags.push('[R]'); sc += 1; }
      } else if (e.t === 'fireOn') {
        if (lastReplay !== g.time && g.time - lastReplay > 5 && g.clock > 3) { lastReplay = g.time; replayTotal += REPLAY_LEN; tags.push('[R]'); }
        sc += 12; fire = true; tags.push('FIRE@' + real.toFixed(0)); if (real > realBudget - 12) sc -= 6; }
      else if (e.t === 'warm') { sc += 1.5; }
      else if (e.t === 'block') { sc += e.dunk ? 5 : 2.5; tags.push(e.dunk ? 'STUFF' : 'blk'); }
      else if (e.t === 'shove' && e.knockdown) { sc += 0.8; tags.push('kd'); }
      else if (e.t === 'steal') { sc += 0.5; }
    }
    g.events.length = 0;
  }
  sc -= Math.max(0, maxGap - 10) * 1.0;
  // the opening action should come quickly
  const firstScore = tags.length ? 0 : 1;
  sc -= firstScore * 5;
  sc -= Math.max(0, Math.abs(g.score[0] - g.score[1]) - 4) * 0.4;
  if (!fire) sc -= 3;
  out.push({ seed, score: Math.round(sc * 10) / 10, desc: `${cfg.home.abbr}-${cfg.away.abbr} ${g.score.join('-')} gap${maxGap.toFixed(0)} ${tags.join(' ')}` });
}
out.sort((a, b) => b.score - a.score);
(window as any).__result = out.slice(0, 15);
document.title = 'done';
