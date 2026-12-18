// RIMFIRE — deterministic, headless 2-on-2 match simulator (no DOM, no three.js).
//
// API:
//   simulateMatch(seed, { home, away } = {}) -> {
//     score: [homePts, awayPts],   // final score, never tied
//     quarters: [[h, a], ...],     // per-period points, length 4 + overtimes
//     dunks,                       // successful dunks (incl. alley-oops) by both teams
//     seconds,                     // 480 + overtimes * 60
//     quarterCount, overtimes,
//     teams: [homeIndex, awayIndex],
//     wallMs,                      // real time spent simulating this match
//     threes,                      // successful 3-pointers by both teams
//     players: [{ id, name, team, pts, reb, ast, stl, blk, dunks, tpm, fga, tpa }, ...]
//   }
//
// Notes:
// - `seed` may be a string or number; it is hashed into a mulberry32 PRNG stream.
//   Math.random is never used. Only `wallMs` is non-deterministic.
// - `home` / `away` are indices into TEAMS (0..3). When both are omitted the matchup
//   is derived from the seed so default calls cover every club; when only one is
//   given the opponent is derived from the seed; when both are equal the away side
//   becomes the next team. Out-of-range / non-integer indices are ignored.
// - `options.speed` (and any other option) is ignored.
// - DIFFICULTIES.showtime is used as the CPU-vs-CPU tuning preset.
// - Typical output: ~83 pts/team (sd ~11), ~6% overtimes, ~9 dunks and ~16 threes
//   per game, ~30% of attempts from three. 50 sims run in a few milliseconds.

import { TEAMS, PLAYERS, RULES, DIFFICULTIES } from './data.js';

const DIFF = DIFFICULTIES.showtime;

// Headless interpretation of each TEAMS[i].style, keyed by team id.
const STYLE = {
  vipers: { pace: 1.08, three: 1.0, mid: 0.9, layup: 1.05, dunk: 1.22, oop: 1.35, steal: 0.95, block: 0.92, def: 0.96, reb: 0.95 },
  comets: { pace: 1.03, three: 1.1, mid: 1.12, layup: 1.0, dunk: 1.0, oop: 0.95, steal: 0.95, block: 0.95, def: 0.97, reb: 1.0 },
  krakens: { pace: 1.12, three: 1.15, mid: 1.05, layup: 1.16, dunk: 1.2, oop: 1.2, steal: 1.15, block: 1.08, def: 1.09, reb: 1.06 },
  jackals: { pace: 1.0, three: 1.03, mid: 1.02, layup: 0.98, dunk: 0.96, oop: 0.92, steal: 1.0, block: 1.12, def: 1.07, reb: 1.02 },
};

const TUNE = {
  // pace / clock
  baseTime: 2.0, passTime: 0.16, timeJitter: 1.5, paceSpeed: 0.026, paceHnd: 0.014,
  lateWindow: 40, heaveClock: 2.2, holdWindow: 15, leaveTime: 2.5,
  pushPace: 1.3, stallPace: 0.5, stallWinder: 0.65, violation: 0.4,
  // endgame clutch: trailing teams push and heat up, leaders stall and cool off
  pushBoost: 0.09, clampPush: 0.12, clampWindow: 12, stallPen: 0.06, clampStall: 0.05,
  clutchBoost: 0.06, holdPen: 0.06, push3: 2.2,
  shotTime: { dunk: -0.6, oop: -0.5, layup: -0.25, mid: 0.15, three: 0.2, heave: 0 },
  // shot selection weights
  wDunk: 0.026, oop: 0.35, wLayup: 0.16, wMid: 0.17, wThree: 0.125,
  // shot difficulty / defense
  contest: 1.0,
  // turnovers
  strip: 0.034, intercept: 0.028,
  // rebounding
  oreb: 0.22,
  // blocks by shot type (before multipliers)
  block: { dunk: 0.04, oop: 0.028, layup: 0.08, mid: 0.038, three: 0.006, heave: 0 },
};

// ---------- deterministic RNG ----------

function hashSeed(seed) {
  const s = typeof seed === 'string' ? seed : String(seed);
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(a) {
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- small helpers ----------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function pickIndex(rng, weights) {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += weights[i];
  let r = rng() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i;
  return 0;
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function rebStrength(p) {
  return p.stats.pwr * 0.38 + (p.height - 1.85) * 7 + p.stats.def * 0.12;
}

function pickRebounder(rng, players) {
  const w0 = Math.pow(rebStrength(players[0]), 1.3);
  const w1 = Math.pow(rebStrength(players[1]), 1.3);
  return rng() * (w0 + w1) < w0 ? players[0] : players[1];
}

function pickDefender(rng, players, defW, spdW) {
  const w0 = players[0].stats.def * defW + players[0].stats.speed * spdW;
  const w1 = players[1].stats.def * defW + players[1].stats.speed * spdW;
  return rng() * (w0 + w1) < w0 ? players[0] : players[1];
}

function stealAbility(d) {
  return 0.45 + d.stats.def * 0.055 + d.stats.speed * 0.025;
}

function careAbility(p) {
  return 1.35 - p.stats.hnd * 0.06;
}

// ---------- matchup / roster setup ----------

function resolveMatchup(seed, options) {
  const n = TEAMS.length;
  const valid = (v) => Number.isInteger(v) && v >= 0 && v < n;
  let home = valid(options.home) ? options.home : -1;
  let away = valid(options.away) ? options.away : -1;
  const pick = (tag) => mulberry32(hashSeed(tag + ':' + String(seed)));
  if (home < 0 && away < 0) {
    const r = pick('matchup');
    home = Math.floor(r() * n);
    away = Math.floor(r() * (n - 1));
    if (away >= home) away += 1;
  } else if (home < 0) {
    home = (away + 1 + Math.floor(pick('home')() * (n - 1))) % n;
  } else if (away < 0) {
    away = (home + 1 + Math.floor(pick('away')() * (n - 1))) % n;
  } else if (home === away) {
    away = (home + 1) % n;
  }
  return [home, away];
}

function makeSide(teamIndex, side) {
  const tm = TEAMS[teamIndex];
  const style = STYLE[tm.id] || STYLE.vipers;
  const players = PLAYERS.filter((p) => p.team === teamIndex).map((p) => ({
    id: p.id,
    name: p.name,
    team: teamIndex,
    pos: p.pos,
    height: p.height,
    stats: p.stats,
    box: { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, dunks: 0, tpm: 0, fga: 0, tpa: 0 },
  }));
  if (players.length !== 2) throw new Error(`Team ${tm.id} must have exactly 2 players`);
  const [a, b] = players;
  const avgSpeed = (a.stats.speed + b.stats.speed) / 2;
  const avgHnd = (a.stats.hnd + b.stats.hnd) / 2;
  const pace = (1 + (avgSpeed - 7) * TUNE.paceSpeed + (avgHnd - 7) * TUNE.paceHnd) * style.pace;
  return {
    index: teamIndex,
    side,
    style,
    players,
    pace,
    avgHnd,
    avgReb: (rebStrength(a) + rebStrength(b)) / 2,
    fast: false,
    score: 0,
  };
}

// ---------- shot model ----------

function baseMake(type, p, q) {
  const s = p.stats;
  switch (type) {
    case 'dunk': return 0.74 + (s.pwr - 6) * 0.022 + (s.speed - 6) * 0.01;
    case 'oop': return 0.76 + (s.pwr - 6) * 0.02 + q.stats.hnd * 0.004;
    case 'layup': return 0.6 + (s.sht - 6) * 0.018 + (s.speed - 6) * 0.014 + (s.pwr - 6) * 0.008;
    case 'mid': return 0.46 + (s.sht - 6) * 0.026 + (s.speed - 6) * 0.004;
    case 'three': return 0.335 + (s.tp - 6) * 0.026 + (s.sht - 6) * 0.006;
    default: return 0.05 + Math.max(0, s.tp - 5) * 0.013; // heave
  }
}

function chooseShot(off, ctx, rng) {
  const [a, b] = off.players;
  if (ctx.heave) {
    const wa = a.stats.tp + 2.5;
    const wb = b.stats.tp + 2.5;
    return rng() * (wa + wb) < wa
      ? { p: a, other: b, type: 'heave' }
      : { p: b, other: a, type: 'heave' };
  }
  const st = off.style;
  const push = ctx.mode === 'push';
  const push3 = push ? (ctx.diff <= -3 ? TUNE.push3 : 1.3) : 1;
  const push2 = push ? (ctx.diff >= -2 ? 1.35 : 0.85) : 1;
  const insideMul = (1 + 0.55 * (ctx.putback ? 1 : 0)) * (1 + 0.45 * (ctx.fastBreak ? 1 : 0)) * push2;
  const outsideMul = (1 - 0.45 * (ctx.putback ? 1 : 0)) * (1 + 0.05 * (ctx.fastBreak ? 1 : 0)) * push3;
  const buz = ctx.buzzer;
  const buz3 = buz ? (ctx.diff <= -3 ? 1.5 : ctx.diff < 0 ? 0.6 : 1.25) : 1;
  const buz2 = buz ? (ctx.diff < 0 && ctx.diff >= -2 ? 1.45 : 1.08) : 1;

  const weights = new Array(10);
  for (let i = 0; i < 2; i++) {
    const p = i === 0 ? a : b;
    const q = i === 0 ? b : a;
    const s = p.stats;
    const usage = p.pos === 'GUARD' ? 0.86 : 1.34;
    let wDunk = TUNE.wDunk * Math.pow(Math.max(0, s.pwr - 2), 1.5) * (0.55 + s.speed * 0.045)
      * (1 + (p.height - 1.85) * 0.7) * st.dunk * DIFF.dunkAggro * usage * insideMul * buz2;
    const oopShare = clamp(
      TUNE.oop * (0.25 + q.stats.hnd * 0.06 + s.speed * 0.03) * st.oop
      * (ctx.putback ? 0.25 : 1) * (buz ? 0.3 : 1) * (ctx.fastBreak ? 1.25 : 1),
      0, 0.6,
    );
    let wOop = wDunk * oopShare;
    wDunk *= 1 - oopShare;
    let wLayup = TUNE.wLayup * (s.speed * 0.85 + s.hnd * 0.85 + s.sht * 0.35 + s.pwr * 0.35)
      * (0.8 + s.pwr * 0.03) * st.layup * usage * insideMul * buz2;
    let wMid = TUNE.wMid * (s.sht * 1.15 + s.tp * 0.18 + s.speed * 0.22 + s.hnd * 0.25)
      * st.mid * usage * outsideMul * (p.height >= 2.0 ? 0.85 : 1.05) * buz2;
    let wThree = TUNE.wThree * Math.pow(s.tp, 1.65) * (0.75 + s.sht * 0.035)
      * st.three * usage * outsideMul * buz3;
    if (ctx.forced) {
      wDunk *= 0.15;
      wOop *= 0.1;
      wLayup *= 0.35;
      wMid *= 1.5;
      wThree *= 1.4;
    }
    weights[i * 5] = wDunk;
    weights[i * 5 + 1] = wOop;
    weights[i * 5 + 2] = wLayup;
    weights[i * 5 + 3] = wMid;
    weights[i * 5 + 4] = wThree;
  }
  const k = pickIndex(rng, weights);
  const gi = k < 5 ? 0 : 1;
  const type = ['dunk', 'oop', 'layup', 'mid', 'three'][k % 5];
  return gi === 0 ? { p: a, other: b, type } : { p: b, other: a, type };
}

// ---------- possession engine ----------

// Runs one team possession (possibly several attempts after offensive rebounds).
// Mutates state and returns the side index that owns the ball next.
function playSegment(off, def, st) {
  const rng = st.rng;
  let putback = st.putback;

  for (let iter = 0; iter < 24; iter++) {
    st.putback = false;
    const clock0 = st.clock;
    if (clock0 <= 0.001) return off.side;
    const diff = off.score - def.score;

    let mode = 'normal';
    if (st.period >= RULES.periods - 1 && clock0 <= TUNE.lateWindow) {
      if (diff < 0) mode = 'push';
      else if (diff > 0) mode = 'stall';
      else if (st.period === RULES.periods - 1 && clock0 <= TUNE.holdWindow) mode = 'hold';
    }
    const fastBreak = off.fast;
    off.fast = false;

    // 0-3 passes before the shot
    let passP = 0.62 * DIFF.passIQ + (off.avgHnd - 7) * 0.03
      - (mode === 'stall' ? 0.08 : 0) + (mode === 'push' ? 0.05 : 0)
      - (fastBreak ? 0.1 : 0) - (putback ? 0.2 : 0);
    passP = clamp(passP, 0.1, 0.72);
    let passes = 0;
    while (passes < 3 && rng() < passP) passes++;

    const ctx = { mode, diff, putback, fastBreak, buzzer: false, forced: false, heave: false };
    let shot = chooseShot(off, ctx, rng);

    // planned possession time
    const pace = off.pace
      * (mode === 'push' ? TUNE.pushPace : mode === 'stall' ? TUNE.stallPace : 1)
      * (fastBreak ? 1.28 : 1);
    let t = (TUNE.baseTime + passes * TUNE.passTime + rng() * TUNE.timeJitter + TUNE.shotTime[shot.type]) / pace;
    if (mode === 'hold') t = clock0;
    else if (mode === 'stall') {
      if (rng() < TUNE.stallWinder) t = st.shotClock + 0.01;
      const cap = clock0 - TUNE.leaveTime;
      if (cap > 1.5 && t > cap) t = cap;
    }
    t = Math.max(t, 1.0);

    let buzzer = false;
    let forced = false;
    let heave = false;
    if (t >= clock0) {
      t = clock0;
      buzzer = true;
      if (clock0 <= TUNE.heaveClock) heave = true;
    } else if (t >= st.shotClock) {
      t = st.shotClock;
      forced = true;
      if (st.shotClock <= 1.4) heave = true;
    }
    if (buzzer || forced || heave) {
      ctx.buzzer = buzzer;
      ctx.forced = forced;
      ctx.heave = heave;
      shot = chooseShot(off, ctx, rng);
    }

    // steals: on-ball strip or lane interception during one of the passes
    const hw0 = off.players[0].stats.hnd;
    const hw1 = off.players[1].stats.hnd;
    const handler = rng() * (hw0 + hw1) < hw0 ? off.players[0] : off.players[1];
    const dOn = pickDefender(rng, def.players, 0.7, 0.4);
    const dLane = pickDefender(rng, def.players, 0.8, 0.5);
    const stealMul = def.style.steal * DIFF.steal;
    const pStrip = TUNE.strip * stealAbility(dOn) * careAbility(handler) * stealMul * (mode === 'stall' ? 1.3 : 1);
    const laneP = TUNE.intercept * stealAbility(dLane) * careAbility(handler) * stealMul;
    let thief = null;
    let stealT = 0;
    if (rng() < pStrip) {
      thief = dOn;
      stealT = t * (0.12 + rng() * 0.45);
    } else {
      for (let i = 0; i < passes; i++) {
        if (rng() < laneP) {
          thief = dLane;
          stealT = t * (0.25 + rng() * 0.5);
          break;
        }
      }
    }
    if (thief) {
      if (stealT >= clock0 - 0.001) {
        st.clock = 0;
        return def.side;
      }
      st.clock = clock0 - stealT;
      thief.box.stl += 1;
      def.fast = true;
      return def.side;
    }

    // shot-clock violation on forced (stalled) possessions
    if (forced && rng() < TUNE.violation) {
      st.clock = clock0 - t;
      return def.side;
    }

    // ---- shot resolution ----
    const p = shot.p;
    const q = shot.other;
    const s = p.stats;
    const type = shot.type;
    const isThree = type === 'three' || type === 'heave';
    const isInside = type === 'dunk' || type === 'oop' || type === 'layup';
    const pts = isThree ? 3 : 2;

    const [d0, d1] = def.players;
    const rimVal = (d) => d.stats.def * 0.5 + d.stats.pwr * 0.35 + (d.height - 1.9) * 12;
    const perimVal = (d) => d.stats.def * 0.7 + d.stats.speed * 0.3;
    const rimA = rimVal(d0) >= rimVal(d1);
    const perimA = perimVal(d0) >= perimVal(d1);
    const dC = isInside ? (rimA ? d0 : d1) : (perimA ? d0 : d1);
    const blocker = rimA ? d0 : d1;
    const dEff = dC.stats.def * def.style.def;
    const heightEdge = clamp((dC.height - p.height) * 0.9, -0.6, 0.9);

    let contest;
    if (type === 'three') contest = (dEff - 6) * 0.0075 + 0.002 * def.style.def;
    else if (type === 'mid') contest = (dEff - 6) * 0.011;
    else if (type === 'layup') contest = (dEff - 6) * 0.0145 + heightEdge * 0.035;
    else if (type === 'dunk') contest = (dEff - 6) * 0.011 + heightEdge * 0.03;
    else if (type === 'oop') contest = (dEff - 6) * 0.008 + heightEdge * 0.02;
    else contest = 0;
    contest = Math.max(0, contest) * DIFF.contest * TUNE.contest;

    let makeP = baseMake(type, p, q) - contest * (0.45 + rng() * 0.85);
    if (passes >= 2) makeP += 0.015 * (DIFF.green / 0.88) + (DIFF.passIQ - 0.9) * 0.05;
    if (fastBreak && isInside) makeP += 0.035;
    if (putback) makeP -= 0.02;
    if (buzzer && !heave) makeP -= 0.02;
    if (forced) makeP -= 0.05;
    if (mode === 'push') makeP += TUNE.pushBoost + (clock0 <= TUNE.clampWindow ? TUNE.clampPush : 0);
    if (mode === 'stall') makeP -= TUNE.stallPen + (clock0 <= TUNE.clampWindow ? TUNE.clampStall : 0);
    if (mode === 'hold') makeP -= TUNE.holdPen;
    if (buzzer && mode === 'push') makeP += TUNE.clutchBoost;
    makeP *= 0.95 + DIFF.shotIQ * 0.08;
    if (heave) makeP = baseMake('heave', p, q);
    makeP = clamp(makeP, 0.02, 0.95);

    // block roll
    let blocked = false;
    const blkBase = TUNE.block[type] || 0;
    if (blkBase > 0) {
      const bs = blocker.stats;
      const pBlock = blkBase
        * (0.45 + bs.def * 0.055 + bs.pwr * 0.04)
        * clamp(1 - s.pwr * 0.045 + s.speed * 0.015, 0.35, 1.25)
        * clamp(1 + (blocker.height - p.height) * 0.9, 0.55, 1.5)
        * def.style.block * DIFF.block
        * (fastBreak ? 0.6 : 1);
      if (rng() < pBlock) blocked = true;
    }

    p.box.fga += 1;
    if (isThree) p.box.tpa += 1;
    st.clock = Math.max(0, clock0 - t);

    if (!blocked && rng() < makeP) {
      off.score += pts;
      st.q[off.side] += pts;
      p.box.pts += pts;
      if (isThree) {
        p.box.tpm += 1;
        st.threes += 1;
      }
      if (type === 'dunk' || type === 'oop') {
        p.box.dunks += 1;
        st.dunks += 1;
      }
      let assisted = type === 'oop';
      if (!assisted && passes > 0 && type !== 'heave') {
        const astBase = type === 'dunk' ? 0.8 : type === 'layup' ? 0.58 : type === 'mid' ? 0.48 : 0.68;
        const pAst = astBase * (0.55 + passes * 0.15) * (0.72 + DIFF.passIQ * 0.36 + (q.stats.hnd - 7) * 0.04);
        if (rng() < pAst) assisted = true;
      }
      if (assisted) q.box.ast += 1;
      return def.side;
    }

    // miss or block
    if (blocked) blocker.box.blk += 1;
    if (buzzer || st.clock <= 0.02) {
      st.clock = 0;
      return def.side;
    }

    const pOReb = clamp(
      TUNE.oreb + (putback ? 0.03 : 0) + (isThree ? 0.02 : 0) - (blocked ? 0.04 : 0)
      + (off.avgReb - def.avgReb) * 0.016,
      0.08, 0.46,
    );
    if (rng() < pOReb) {
      const rebT = 0.85 + rng() * 0.7;
      if (rebT >= st.clock) {
        st.clock = 0;
        return def.side;
      }
      st.clock -= rebT;
      pickRebounder(rng, off.players).box.reb += 1;
      st.shotClock = RULES.offReboundShotClock;
      putback = true;
      continue;
    }
    pickRebounder(rng, def.players).box.reb += 1;
    st.shotClock = RULES.shotClock;
    st.clock = Math.max(0, st.clock - (0.12 + rng() * 0.3));
    return def.side;
  }
  return off.side;
}

// After RULES.maxOvertimes tied periods, settle with a deterministic walk-off basket.
function resolveSuddenDeath(st) {
  const { rng, sides } = st;
  const weight = (sd) => sd.players.reduce(
    (a, p) => a + Math.pow(p.stats.sht + p.stats.tp * 0.4 + p.stats.speed * 0.2, 2), 0,
  );
  const w0 = weight(sides[0]);
  const w1 = weight(sides[1]);
  const win = rng() * (w0 + w1) < w0 ? 0 : 1;
  const sd = sides[win];
  const [a, b] = sd.players;
  const wa = a.stats.sht + a.stats.tp * 0.4;
  const wb = b.stats.sht + b.stats.tp * 0.4;
  const hero = rng() * (wa + wb) < wa ? a : b;
  hero.box.pts += 2;
  hero.box.fga += 1;
  sd.score += 2;
  st.q[win] += 2;
}

// ---------- public API ----------

export function simulateMatch(seed, options = {}) {
  const t0 = nowMs();
  const rng = mulberry32(hashSeed(seed));
  const opts = options && typeof options === 'object' ? options : {};
  const [homeIdx, awayIdx] = resolveMatchup(seed, opts);
  const sides = [makeSide(homeIdx, 0), makeSide(awayIdx, 1)];

  const st = {
    rng,
    clock: 0,
    shotClock: RULES.shotClock,
    period: 0,
    putback: false,
    q: [0, 0],
    quarters: [],
    dunks: 0,
    threes: 0,
    sides,
  };

  const reg = RULES.periods;
  const tip = rng() < 0.5 ? 0 : 1;
  let overtimes = 0;

  for (let period = 0; ; period++) {
    st.period = period;
    st.clock = period < reg ? RULES.quarterSeconds : RULES.overtimeSeconds;
    st.shotClock = RULES.shotClock;
    st.putback = false;
    st.q = [0, 0];
    sides[0].fast = false;
    sides[1].fast = false;

    let off = (tip + period) % 2;
    for (let n = 0; n < 2000 && st.clock > 0.001; n++) {
      st.shotClock = RULES.shotClock;
      off = playSegment(sides[off], sides[1 - off], st);
    }

    let done = period >= reg - 1;
    if (done && sides[0].score === sides[1].score) {
      overtimes += 1;
      if (overtimes >= RULES.maxOvertimes) resolveSuddenDeath(st);
      else done = false;
    }
    st.quarters.push([st.q[0], st.q[1]]);
    if (done) break;
  }

  const players = [];
  for (const sd of sides) {
    for (const p of sd.players) {
      players.push({
        id: p.id,
        name: p.name,
        team: p.team,
        pts: p.box.pts,
        reb: p.box.reb,
        ast: p.box.ast,
        stl: p.box.stl,
        blk: p.box.blk,
        dunks: p.box.dunks,
        tpm: p.box.tpm,
        fga: p.box.fga,
        tpa: p.box.tpa,
      });
    }
  }

  return {
    score: [sides[0].score, sides[1].score],
    quarters: st.quarters,
    dunks: st.dunks,
    seconds: RULES.periods * RULES.quarterSeconds + overtimes * RULES.overtimeSeconds,
    quarterCount: st.quarters.length,
    overtimes,
    teams: [homeIdx, awayIdx],
    wallMs: Math.max(0, nowMs() - t0),
    threes: st.threes,
    players,
  };
}
