// Headless match runner + the configuration shared by demo mode and window.__hoops.sim(seed).
import { Game, MatchConfig } from './game';
import { TEAMS } from './teams';
import { Rng, hashSeed } from './rng';

export function demoConfig(seedIn: string | number): MatchConfig {
  const seed = hashSeed(seedIn);
  const r = new Rng(seed ^ 0x5bd1e995);
  const a = r.int(TEAMS.length);
  let b = r.int(TEAMS.length - 1); if (b >= a) b++;
  return { seed, home: TEAMS[a], away: TEAMS[b], difficulty: ['hard', 'hard'] };
}

export interface SimResult {
  score: [number, number];
  quarters: number;
  dunks: number;
  seconds: number;
  // extras
  periodScores: [number, number][];
  teams: [string, string];
  winner: number;
  clockSeconds: number;
  simSeconds: number;
  stats: Record<string, unknown>;
}

export function runToEnd(g: Game, maxTicks = 60 * 60 * 60): void {
  let n = 0;
  while (!g.done && n < maxTicks) { g.step(); g.events.length = 0; n++; }
}

export function simulate(seedIn: string | number, cfgOverride?: Partial<MatchConfig>): SimResult {
  const cfg = { ...demoConfig(seedIn), ...(cfgOverride ?? {}) };
  const g = new Game(cfg);
  runToEnd(g);
  // game-clock seconds actually played: 4 x 120 in regulation plus 60 per overtime
  const clockSeconds = Math.round(g.clockPlayed * 100) / 100;
  const stats: Record<string, unknown> = {};
  for (const p of g.players) stats[p.def.short] = { ...p.stats };
  return {
    score: [g.score[0], g.score[1]],
    quarters: g.quarter,
    dunks: g.dunks,
    seconds: clockSeconds,
    simSeconds: Math.round(g.time * 100) / 100,
    periodScores: g.quarterScores.map(q => [q[0], q[1]] as [number, number]),
    teams: [cfg.home.name, cfg.away.name],
    winner: g.winner,
    clockSeconds,
    stats,
  };
}
