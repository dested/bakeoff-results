// Validation harness for src/sim.js — run with: node scripts/sim-test.mjs
import { simulateMatch } from '../src/sim.js';
import { TEAMS, RULES, PLAYERS } from '../src/data.js';

const N = 500;
const failures = [];
const fail = (msg) => {
  failures.push(msg);
  if (failures.length <= 25) console.error('FAIL:', msg);
};

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);
const stripTiming = (r) => JSON.stringify({ ...r, wallMs: 0 });

function deepCheckNoNaN(v, path) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return `${path} is not finite (${v})`;
  } else if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      const e = deepCheckNoNaN(v[i], `${path}[${i}]`);
      if (e) return e;
    }
  } else if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) {
      const e = deepCheckNoNaN(v[k], `${path}.${k}`);
      if (e) return e;
    }
  }
  return null;
}

const PLAYER_KEYS = ['id', 'name', 'team', 'pts', 'reb', 'ast', 'stl', 'blk', 'dunks', 'tpm'];

function checkMatch(r, label, opts = {}) {
  if (!r || typeof r !== 'object') return fail(`${label}: result is not an object`);
  for (const k of ['score', 'quarters', 'dunks', 'seconds', 'quarterCount', 'overtimes', 'teams', 'wallMs']) {
    if (!(k in r)) return fail(`${label}: missing field ${k}`);
  }
  const nan = deepCheckNoNaN({ ...r, wallMs: 0 }, label);
  if (nan) return fail(nan);

  if (!Array.isArray(r.score) || r.score.length !== 2) return fail(`${label}: score not a pair`);
  const [hp, ap] = r.score;
  if (!isInt(hp) || !isInt(ap)) return fail(`${label}: non-integer score ${hp}-${ap}`);
  if (hp <= 0 || ap <= 0) return fail(`${label}: non-positive score ${hp}-${ap}`);
  if (hp === ap) return fail(`${label}: tied final score ${hp}-${ap}`);

  const q = r.quarters;
  if (!Array.isArray(q) || q.length < 4) return fail(`${label}: quarters length ${q && q.length}`);
  if (r.quarterCount !== q.length) return fail(`${label}: quarterCount ${r.quarterCount} != ${q.length}`);
  if (r.overtimes !== q.length - 4) return fail(`${label}: overtimes ${r.overtimes} != len-4`);
  if (r.overtimes < 0 || r.overtimes > RULES.maxOvertimes) return fail(`${label}: bad overtimes ${r.overtimes}`);
  if (r.seconds !== 480 + r.overtimes * 60) return fail(`${label}: seconds ${r.seconds} != 480+60*OT`);
  if (r.seconds !== RULES.periods * RULES.quarterSeconds + r.overtimes * RULES.overtimeSeconds) {
    return fail(`${label}: seconds not tied to RULES`);
  }

  let hs = 0;
  let as = 0;
  q.forEach((p, i) => {
    if (!Array.isArray(p) || p.length !== 2) return fail(`${label}: quarter ${i} malformed`);
    if (!isInt(p[0]) || !isInt(p[1]) || p[0] < 0 || p[1] < 0) return fail(`${label}: quarter ${i} bad values ${p}`);
    hs += p[0];
    as += p[1];
  });
  if (hs !== hp || as !== ap) return fail(`${label}: quarter sum ${hs}-${as} != score ${hp}-${ap}`);

  // play may only continue past the 4th period, or past an OT period, when tied
  for (let i = 3; i < 4 + r.overtimes - 1; i++) {
    const tiedAfter = q.slice(0, i + 1).reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
    if (tiedAfter[0] !== tiedAfter[1]) return fail(`${label}: period ${i + 1} ended with lead but play continued`);
  }
  if (r.overtimes > 0) {
    const after4 = q.slice(0, 4).reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
    if (after4[0] !== after4[1]) return fail(`${label}: OT played but regulation not tied`);
  }

  const [th, ta] = r.teams;
  if (!isInt(th) || !isInt(ta) || th < 0 || th >= TEAMS.length || ta < 0 || ta >= TEAMS.length || th === ta) {
    return fail(`${label}: bad teams ${r.teams}`);
  }
  if (opts.home != null && th !== opts.home) return fail(`${label}: home ${th} != requested ${opts.home}`);
  if (opts.away != null && ta !== opts.away) return fail(`${label}: away ${ta} != requested ${opts.away}`);

  if (!isInt(r.dunks) || r.dunks < 0) return fail(`${label}: bad dunks ${r.dunks}`);
  if (!isInt(r.threes) || r.threes < 0) return fail(`${label}: bad threes ${r.threes}`);
  if (!isNum(r.wallMs) || r.wallMs < 0) return fail(`${label}: bad wallMs ${r.wallMs}`);

  // players box: exactly the 2 players of each team, points reconcile with the team score
  if (!Array.isArray(r.players) || r.players.length !== 4) {
    return fail(`${label}: players length ${r.players && r.players.length}`);
  }
  const ids = new Set();
  const teamIdx = [th, ta];
  const sumPts = [0, 0];
  let sumDunks = 0;
  let sumTpm = 0;
  for (const p of r.players) {
    for (const k of PLAYER_KEYS) if (!(k in p)) return fail(`${label}: player missing ${k}`);
    const src = PLAYERS.find((x) => x.id === p.id);
    if (!src) return fail(`${label}: unknown player ${p.id}`);
    if (p.name !== src.name) return fail(`${label}: player name mismatch ${p.id}`);
    if (p.team !== src.team) return fail(`${label}: player team mismatch ${p.id}`);
    if (ids.has(p.id)) return fail(`${label}: duplicate player ${p.id}`);
    ids.add(p.id);
    const side = teamIdx.indexOf(p.team);
    if (side < 0) return fail(`${label}: player ${p.id} team not in match`);
    for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'dunks', 'tpm', 'fga', 'tpa']) {
      if (!isInt(p[k]) || p[k] < 0) return fail(`${label}: player ${p.id} bad ${k}=${p[k]}`);
    }
    if (p.tpm > p.tpa || p.tpa > p.fga) return fail(`${label}: player ${p.id} tpm<=tpa<=fga violated`);
    if (p.dunks > p.fga) return fail(`${label}: player ${p.id} dunks > fga`);
    if (p.pts > 3 * p.fga) return fail(`${label}: player ${p.id} pts > 3*fga`);
    sumPts[side] += p.pts;
    sumDunks += p.dunks;
    sumTpm += p.tpm;
  }
  for (const side of [0, 1]) {
    const count = r.players.filter((p) => p.team === teamIdx[side]).length;
    if (count !== 2) return fail(`${label}: side ${side} has ${count} players`);
  }
  if (sumPts[0] !== hp || sumPts[1] !== ap) return fail(`${label}: player pts ${sumPts} != team score ${r.score}`);
  if (sumDunks !== r.dunks) return fail(`${label}: player dunks ${sumDunks} != dunks ${r.dunks}`);
  if (sumTpm !== r.threes) return fail(`${label}: player tpm ${sumTpm} != threes ${r.threes}`);
}

// ---------- 500-match sweep over every ordered matchup ----------
const pairings = [];
for (let h = 0; h < TEAMS.length; h++) {
  for (let a = 0; a < TEAMS.length; a++) if (h !== a) pairings.push([h, a]);
}

const results = [];
const tSweepStart = performance.now();
for (let i = 0; i < N; i++) {
  const [home, away] = pairings[i % pairings.length];
  const seed = `sweep-${i}`;
  const r = simulateMatch(seed, { home, away, speed: i % 2 ? 0.5 : 99 });
  checkMatch(r, `sweep#${i} seed=${seed} ${home}v${away}`, { home, away });
  results.push(r);
}
const sweepMs = performance.now() - tSweepStart;

// ---------- 50-sim wall time (pure sim calls) ----------
const sims50 = [];
const t50a = performance.now();
for (let i = 0; i < 50; i++) {
  const [home, away] = pairings[i % pairings.length];
  sims50.push(simulateMatch(1000 + i, { home, away }));
}
const t50 = performance.now() - t50a;
sims50.forEach((r, i) => checkMatch(r, `timing#${i}`, pairings[i % pairings.length] && {
  home: pairings[i % pairings.length][0], away: pairings[i % pairings.length][1],
}));

// ---------- default-options seeds (no options argument), at least 20 ----------
const DEFAULT_SEEDS = 30;
const defaultTeams = new Set();
const defaultHomeCounts = [0, 0, 0, 0];
for (let i = 0; i < DEFAULT_SEEDS; i++) {
  const seed = i % 3 === 0 ? i + 1 : i % 3 === 1 ? `seed-${i}` : `#${i}:${TEAMS[i % 4].id}`;
  const r = simulateMatch(seed);
  checkMatch(r, `default seed=${seed}`);
  defaultTeams.add(r.teams.join('v'));
  defaultHomeCounts[r.teams[0]] += 1;
  const again = simulateMatch(seed);
  if (stripTiming(r) !== stripTiming(again)) fail(`default seed=${seed}: non-deterministic`);
}
if (defaultTeams.size < 8) fail(`default seeds cover only ${defaultTeams.size} matchups`);
for (let t = 0; t < TEAMS.length; t++) {
  if (defaultHomeCounts[t] === 0) fail(`default seeds never chose team ${t} as home`);
}

// ---------- determinism / option handling ----------
{
  const a = simulateMatch('det-seed', { home: 3, away: 1 });
  const b = simulateMatch('det-seed', { home: 3, away: 1 });
  const c = simulateMatch('det-seed', { home: 3, away: 1, speed: 1e9 });
  if (stripTiming(a) !== stripTiming(b) || stripTiming(a) !== stripTiming(c)) {
    fail('determinism / speed-ignored failed');
  }
  const d = simulateMatch('det-seed', { home: 1, away: 3 });
  if (d.teams[0] !== 1 || d.teams[1] !== 3) fail('explicit matchup not respected');
  if (stripTiming(a) === stripTiming(d)) fail('home/away swap produced identical match');
  if (stripTiming(simulateMatch(42)) !== stripTiming(simulateMatch('42'))) {
    fail('numeric vs string seed should hash the same');
  }
  if (stripTiming(simulateMatch('x', { home: 0, away: 1 })) === stripTiming(simulateMatch('y', { home: 0, away: 1 }))) {
    fail('different seeds produced identical match');
  }
  const variants = [
    ['equal home/away', simulateMatch('det-seed', { home: 2, away: 2 }), {}],
    ['invalid home/away', simulateMatch('det-seed', { home: 9, away: -4 }), {}],
    ['fractional home', simulateMatch('det-seed', { home: 1.5, away: 2 }), { away: 2 }],
    ['null options', simulateMatch('det-seed', null), {}],
    ['no seed', simulateMatch(), {}],
    ['float seed', simulateMatch(1.5), {}],
    ['home only', simulateMatch('det-seed', { home: 2 }), { home: 2 }],
    ['away only', simulateMatch('det-seed', { away: 2 }), { away: 2 }],
  ];
  for (const [name, r, opt] of variants) checkMatch(r, name, opt);
  const g = variants[0][1];
  const h = variants[1][1];
  const i1 = variants[6][1];
  const i2 = variants[7][1];
  if (g.teams[0] === g.teams[1]) fail('equal home/away not sanitized');
  if (h.teams[0] === h.teams[1]) fail('invalid home/away not sanitized');
  if (i1.teams[0] !== 2 || i1.teams[0] === i1.teams[1]) fail('home-only option failed');
  if (i2.teams[1] !== 2 || i2.teams[0] === i2.teams[1]) fail('away-only option failed');
  if (stripTiming(simulateMatch()) !== stripTiming(simulateMatch())) fail('undefined seed not deterministic');
}

// ---------- stats ----------
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
};
const pct = (x) => (100 * x).toFixed(1) + '%';
const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);

const homeScores = results.map((r) => r.score[0]);
const awayScores = results.map((r) => r.score[1]);
const allScores = [...homeScores, ...awayScores];
const combined = results.map((r) => r.score[0] + r.score[1]);
const margins = results.map((r) => Math.abs(r.score[0] - r.score[1]));
const otMatches = results.filter((r) => r.overtimes > 0);
const otCounts = [0, 0, 0, 0, 0];
for (const r of otMatches) otCounts[Math.min(r.overtimes, 4)]++;

const sum = (fn) => results.reduce((s, r) => s + fn(r), 0);
const allPlayers = results.flatMap((r) => r.players);
const sumP = (fn) => allPlayers.reduce((s, p) => s + fn(p), 0);
const fga = sumP((p) => p.fga);
const tpa = sumP((p) => p.tpa);
const tpm = sum((r) => r.threes);
const fgm = sumP((p) => p.pts - 3 * p.tpm) / 2 + tpm;
const dunks = sum((r) => r.dunks);
const reb = sumP((p) => p.reb);
const ast = sumP((p) => p.ast);
const stl = sumP((p) => p.stl);
const blk = sumP((p) => p.blk);

console.log(`\n=== RIMFIRE sim-test: ${N} matches (${pairings.length} ordered matchups, ${N / pairings.length} sims each) ===`);
console.log(`Invariant failures: ${failures.length}`);

console.log('\n-- Scoring (per team score; sd is population stdev) --');
console.log(`Home:     avg ${f1(mean(homeScores))}  min ${Math.min(...homeScores)}  max ${Math.max(...homeScores)}  sd ${f2(sd(homeScores))}  (n=${homeScores.length})`);
console.log(`Away:     avg ${f1(mean(awayScores))}  min ${Math.min(...awayScores)}  max ${Math.max(...awayScores)}  sd ${f2(sd(awayScores))}  (n=${awayScores.length})`);
console.log(`All:      avg ${f1(mean(allScores))}  min ${Math.min(...allScores)}  max ${Math.max(...allScores)}  sd ${f2(sd(allScores))}  (n=${allScores.length})`);
console.log(`Combined: avg ${f1(mean(combined))}  min ${Math.min(...combined)}  max ${Math.max(...combined)}  sd ${f2(sd(combined))}`);
console.log(`Margin:   avg ${f1(mean(margins))}  min ${Math.min(...margins)}  max ${Math.max(...margins)}  sd ${f2(sd(margins))}`);
console.log(`OT rate:  ${pct(otMatches.length / N)}  (${otMatches.length}/${N} games; 1OT=${otCounts[1]}, 2OT=${otCounts[2]}, 3OT=${otCounts[3]}, 4+OT=${otCounts[4]})`);

const bucketEdges = [0, 45, 55, 65, 75, 85, 95, 105, 115, 1e9];
console.log('\n-- Team score distribution --');
for (let i = 0; i < bucketEdges.length - 1; i++) {
  const n = allScores.filter((s) => s >= bucketEdges[i] && s < bucketEdges[i + 1]).length;
  const label = bucketEdges[i + 1] > 1e8 ? `${bucketEdges[i]}+` : `${bucketEdges[i]}-${bucketEdges[i + 1] - 1}`;
  console.log(`  ${label.padStart(7)}: ${String(n).padStart(4)}  ${'#'.repeat(Math.round((n / allScores.length) * 50))}`);
}
const inRange = allScores.filter((s) => s >= 55 && s <= 110).length;
console.log(`  55-110: ${pct(inRange / allScores.length)} of team scores`);

console.log('\n-- Quarter scores (avg home-away) --');
for (let q = 0; q < 4; q++) {
  const h = mean(results.map((r) => r.quarters[q][0]));
  const a = mean(results.map((r) => r.quarters[q][1]));
  const t = mean(results.map((r) => r.quarters[q][0] + r.quarters[q][1]));
  console.log(`  Q${q + 1}: home ${f1(h)}  away ${f1(a)}  total ${f1(t)}`);
}
const otPeriods = results.flatMap((r) => r.quarters.slice(4));
if (otPeriods.length) {
  const otTotals = otPeriods.map((p) => p[0] + p[1]);
  console.log(`  OT: avg total per OT period ${f1(mean(otTotals))} (${otPeriods.length} OT periods in ${otMatches.length} games, avg OTs/game ${f1(otPeriods.length / otMatches.length)})`);
  console.log(`      OT periods by index avg total: ${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const ps = otMatches.filter((r) => r.quarters.length > 4 + k).map((r) => r.quarters[4 + k][0] + r.quarters[4 + k][1]);
    return ps.length ? `${k + 1}OT ${f1(mean(ps))} (n=${ps.length})` : null;
  }).filter(Boolean).join(', ')}`);
}
let zeroQuarters = 0;
let highQuarters = 0;
let qTotal = 0;
for (const r of results) {
  for (let q = 0; q < 4; q++) {
    const tot = r.quarters[q][0] + r.quarters[q][1];
    qTotal++;
    if (r.quarters[q][0] === 0 || r.quarters[q][1] === 0) zeroQuarters++;
    if (tot > 70) highQuarters++;
  }
}
console.log(`  Quarter checks: team shutout quarters ${zeroQuarters}/${qTotal}, quarters > 70 combined pts ${highQuarters}/${qTotal}`);

console.log('\n-- Shooting / events (per game, both teams) --');
console.log(`FGA ${f1(fga / N)}  FG% ${pct(fgm / fga)}  3PA ${f1(tpa / N)}  3PA share ${pct(tpa / fga)}  3P% ${pct(tpm / tpa)}  3PM ${f1(tpm / N)}`);
console.log(`Dunks ${f1(dunks / N)} (${pct(dunks / fgm)} of makes)  REB ${f1(reb / N)}  AST ${f1(ast / N)}  STL ${f1(stl / N)}  BLK ${f1(blk / N)}`);
console.log(`Points per FGA ${f2(sum((r) => r.score[0] + r.score[1]) / fga)}  FGA per team ${f1(fga / N / 2)}  assists per made FG ${pct(ast / fgm)}`);

console.log('\n-- Per team averages (pts / dunks / 3PM / 3PA / FGA / AST / STL / BLK) --');
for (let t = 0; t < TEAMS.length; t++) {
  const rs = results.filter((r) => r.teams.includes(t));
  const n = rs.length;
  let pts = 0;
  let fg = 0;
  let tp3 = 0;
  let td = 0;
  let ta = 0;
  let tas = 0;
  let ts = 0;
  let tb = 0;
  for (const r of rs) {
    pts += r.score[r.teams[0] === t ? 0 : 1];
    for (const p of r.players) {
      if (p.team !== t) continue;
      fg += p.fga;
      tp3 += p.tpm;
      ta += p.tpa;
      td += p.dunks;
      tas += p.ast;
      ts += p.stl;
      tb += p.blk;
    }
  }
  console.log(`  ${TEAMS[t].abbr} ${TEAMS[t].name.padEnd(8)} pts ${f1(pts / n)}  dunks ${f1(td / n)}  3PM ${f1(tp3 / n)}  3PA ${f1(ta / n)} (${pct(ta / fg)} of FGA)  FGA ${f1(fg / n)}  ast ${f1(tas / n)}  stl ${f1(ts / n)}  blk ${f1(tb / n)}`);
}

console.log('\n-- Per player averages (pts / reb / ast / stl / blk / dunks / 3PM / 3PA / FGA) --');
for (const src of PLAYERS) {
  const ps = allPlayers.filter((p) => p.id === src.id);
  const n = ps.length;
  const avg = (k) => f1(ps.reduce((s, p) => s + p[k], 0) / n);
  console.log(`  ${src.name.padEnd(12)} pts ${avg('pts').padStart(5)}  reb ${avg('reb').padStart(4)}  ast ${avg('ast').padStart(4)}  stl ${avg('stl').padStart(4)}  blk ${avg('blk').padStart(4)}  dunks ${avg('dunks').padStart(4)}  3PM ${avg('tpm').padStart(4)}  3PA ${avg('tpa').padStart(5)}  FGA ${avg('fga').padStart(5)}`);
}

console.log('\n-- Default no-options seeds --');
console.log(`Sims: ${DEFAULT_SEEDS}, distinct matchups: ${defaultTeams.size}, home team counts: ${defaultHomeCounts.join('/')}`);
console.log(`  matchups: ${[...defaultTeams].sort().join(', ')}`);

console.log('\n-- Speed --');
console.log(`50 sims: ${f2(t50)} ms (${f2(t50 / 50)} ms/sim)  |  ${N} sims incl. checks: ${f1(sweepMs)} ms (${f2(sweepMs / N)} ms/sim)`);

// machine-readable line for quick tuning diffs
console.log('\nSUMMARY ' + JSON.stringify({
  avgTeam: +f1(mean(allScores)),
  sdTeam: +f2(sd(allScores)),
  minTeam: Math.min(...allScores),
  maxTeam: Math.max(...allScores),
  combinedAvg: +f1(mean(combined)),
  combinedSd: +f2(sd(combined)),
  otRate: +(otMatches.length / N).toFixed(3),
  dunks: +f1(dunks / N),
  threes: +f1(tpm / N),
  threeShare: +(tpa / fga).toFixed(3),
  threePct: +(tpm / tpa).toFixed(3),
  fga: +f1(fga / N),
  fgPct: +(fgm / fga).toFixed(3),
  reb: +f1(reb / N),
  ast: +f1(ast / N),
  stl: +f1(stl / N),
  blk: +f1(blk / N),
  wall50: +f2(t50),
  failures: failures.length,
}));

if (failures.length) {
  console.error(`\n${failures.length} invariant failure(s)`);
  process.exit(1);
}
console.log('\nALL INVARIANTS PASSED');
