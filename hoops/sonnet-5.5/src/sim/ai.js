// Computer players. The AI produces exactly the same input struct a human does (stick, turbo, shoot, pass, shove),
// so the simulation never needs to know who is steering.
import { COURT, PHYS } from '../shared/consts.js';
import { eligibleOop, dunkRangeOf, isThreeAt, clamp, angDiff } from './actions.js';

const { RIM_X, RIM_Y, HL, HW } = COURT;
const GP = PHYS.G_PLAYER;

// difficulty tables: 0 ROOKIE, 1 PRO, 2 LEGEND
const LV = [
  { react: 0.26, relSig: 0.08, steal: 0.6, shove: 0.4, block: 0.4, turbo: 0.65, dunk: 0.85, gap: 2.0, passIq: 0.6, eager: 0.85, open: 1.5, lob: 0.3, help: 0.4, reb: 0.75 },
  { react: 0.17, relSig: 0.055, steal: 1.0, shove: 0.75, block: 0.65, turbo: 0.8, dunk: 1.0, gap: 1.7, passIq: 0.75, eager: 1.0, open: 1.7, lob: 0.5, help: 0.6, reb: 0.9 },
  { react: 0.07, relSig: 0.030, steal: 1.6, shove: 1.25, block: 0.95, turbo: 1.0, dunk: 1.0, gap: 1.3, passIq: 1.0, eager: 1.2, open: 2.0, lob: 0.7, help: 0.9, reb: 1.0 },
];

const hyp = Math.hypot;
const _lag = { x: 0, z: 0, vx: 0, vz: 0 };

function moveTo(p, tx, tz, stopR = 0.25) {
  const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz);
  if (d < stopR) { p.input.mx = 0; p.input.mz = 0; return d; }
  const k = clamp((d - stopR) / 1.1, 0.0, 1);
  p.input.mx = (dx / d) * k; p.input.mz = (dz / d) * k;
  return d;
}

function openness(w, x, z, team, cap = 5) {
  let m = cap;
  for (const o of w.players) { if (o.team === team || o.st === 'fall') continue; const d = hyp(o.x - x, o.z - z); if (d < m) m = d; }
  return m;
}

function nearestOpp(w, p) {
  let best = null, bd = 99;
  for (const o of w.players) { if (o.team === p.team) continue; const d = hyp(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = o; } }
  return { o: best, d: bd };
}

export function think(w, p, dt) {
  const inp = p.input;
  inp.mx = 0; inp.mz = 0; inp.turbo = false;
  const ai = p.ai;
  const L = LV[clamp(p.aiLevel | 0, 0, 2)];
  ai.t += dt;
  ai.stealCd = Math.max(0, ai.stealCd - dt);
  ai.shoveCd = Math.max(0, ai.shoveCd - dt);
  ai.planT -= dt;
  if (ai.blockT >= 0) ai.blockT -= dt;
  if (ai.noPassT > 0) ai.noPassT -= dt;

  if (w.phase === 'pregame' || w.phase === 'break') { inp.shoot = false; return; }
  const b = w.ball;
  if (w.phase === 'tipoff') {
    inp.shoot = false;
    if (p.tipper && !p.tipJumped) {
      if (ai.tipFor !== w.period) { ai.tipFor = w.period; ai.jumpT = 0.20 + w.rng.gauss() * (0.02 + 0.03 * (2 - p.aiLevel)) - p.pd.stats.jump * 0.002; }
      if (w.tipT >= ai.jumpT) inp.shootP = true;
    } else if (!p.tipper) {
      // hold roughly in place, drift to the side the tip is likely to go
    }
    if (p.st === 'air') { return; }
    return;
  }

  switch (p.st) {
    case 'jshot': {
      const sh = p.sh;
      if (!sh.released) {
        if (ai.releaseFor !== p.stT - dt && p.stT <= dt * 1.5) {
          const { contest } = quickContest(w, p);
          ai.releaseAt = sh.apexT + w.rng.gauss() * L.relSig * (1 + contest * 0.5) - contest * 0.02;
          if (w.config.film) ai.releaseAt = sh.apexT + w.rng.gauss() * 0.012;
        }
        inp.shoot = p.stT < ai.releaseAt;
      }
      return;
    }
    case 'air': {
      // steer toward the ball when reaching
      const ball = w.ball;
      if (ball.mode === 'loose' || ball.mode === 'shot') {
        const dx = ball.x - p.x, dz = ball.z - p.z, d = hyp(dx, dz);
        if (d > 0.3) { inp.mx = dx / d * Math.min(1, d); inp.mz = dz / d * Math.min(1, d); }
      }
      return;
    }
    case 'free': break;
    default: return;
  }

  // ------------------------------------------------------------ free: decide
  const holder = b.mode === 'held' ? w.players[b.owner] : null;
  inp.shoot = false;
  if (p.hasBall) offenseWithBall(w, p, L, dt);
  else if (holder && holder.team === p.team) offenseOffBall(w, p, holder, L, dt);
  else if (holder) defend(w, p, holder, L, dt);
  else loose(w, p, L, dt);
}

function quickContest(w, p) {
  let best = 0;
  const side = w.attackSide(p.team);
  const dx = side * RIM_X - p.x, dz = -p.z, dl = hyp(dx, dz) || 1;
  for (const o of w.players) {
    if (o.team === p.team) continue;
    const vx = o.x - p.x, vz = o.z - p.z, d = hyp(vx, vz);
    if ((vx * dx + vz * dz) / (d * dl + 1e-6) < 0.2) continue;
    const c = clamp(1 - d / 2.5, 0, 1);
    if (c > best) best = c;
  }
  return { contest: best };
}

// ------------------------------------------------------------------ offense with the ball
function offenseWithBall(w, p, L, dt) {
  const inp = p.input, ai = p.ai;
  const side = w.attackSide(p.team);
  const rx = side * RIM_X;
  const dRim = hyp(rx - p.x, p.z);
  const mate = w.players[p.team * 2 + (1 - p.slot)];
  const { o: nearest, d: openD } = nearestOpp(w, p);
  const dMate = hyp(mate.x - p.x, mate.z - p.z);
  const mateOpen = openness(w, mate.x, mate.z, p.team);
  const mateRim = hyp(rx - mate.x, mate.z);
  const front = p.x * side < RIM_X + 0.2;
  const sc = w.shotClock ?? 24;
  const range = (p.pd.stats.three >= 7 ? 7.6 : p.pd.stats.three >= 5 ? 6.9 : 6.0);
  const fire = p.fire;
  const film = w.config.film;

  // per-possession intent: attack the rim, pull up from range, or move it
  if (ai.intentPoss !== w.possId) {
    ai.intentPoss = w.possId;
    const st = p.pd.stats;
    const wA = 0.35 + 0.05 * st.dunk + 0.02 * st.speed, wS = 0.15 + 0.075 * Math.max(st.three, st.shoot), wP = 0.12 + 0.05 * st.pass;
    let r = w.rng.next() * (wA + wS + wP);
    ai.intent = (r -= wA) < 0 ? 'attack' : (r -= wS) < 0 ? 'shoot' : 'pass';
    ai.intentT = 0;
    ai.dunkMood = w.rng.next() < (0.08 + 0.04 * st.dunk) * L.dunk;
    ai.lobMood = w.rng.next() < (0.06 + 0.012 * st.pass) * L.lob * (w.config.film ? 3 : 1);
  }
  ai.intentT += dt;
  // plan refresh
  if (ai.planT <= 0 || !ai.plan) {
    ai.planT = L.react * 0.6 + w.rng.range(0.12, 0.3);
    let plan = 'drive';
    const dunkLane = dunkLaneClear(w, p, rx, side);
    const canDunk = front && (p.turbo > 12 || fire) && dRim <= dunkRangeOf(p, true) * 0.96 && p.pd.stats.dunk >= 3;
    const wantDunk = canDunk && (dunkLane || fire || p.pd.stats.dunk >= 9) && (ai.dunkMood || film) && (ai.intent !== 'shoot' || dRim < 3);
    const pressured = openD < 1.15 && dRim > 3.3;
    const shootOK = dRim <= range && dRim > 3.1 && openD > L.open - (fire ? 0.8 : 0) - (sc < 7 ? 0.5 : 0);
    const lobOK = ai.noPassT <= 0 && mate.st === 'free' && eligibleOop(w, p, mate) && mateOpen > 1.4 && mateRim < 5.8 && dMate > 3.0 && !laneBlocked(w, p, mate);
    if (sc < 3.2) plan = dRim < 8 ? 'shoot' : 'drive';
    else if (lobOK && ai.lobMood && w.rng.next() < 0.6) plan = 'lob';
    else if (wantDunk) plan = 'dunk';
    else if (front && dRim < 3.0 && openD > 1.0 && !(p.pd.stats.dunk >= 6 && dunkLane && p.turbo > 12 && w.rng.chance(0.4))) plan = 'layup';
    else if (ai.noPassT <= 0 && ai.intentT > 0.5 && canPassTo(w, p, mate, mateOpen, mateRim, dRim, openD, L)) plan = 'pass';
    else if (ai.intent === 'pass' && ai.noPassT <= 0 && ai.intentT > 0.35 && !laneBlocked(w, p, mate) && dMate > 2.4) plan = 'pass';
    else if (shootOK && (ai.intent === 'shoot' || (ai.intent === 'attack' && ai.intentT > 2.2) || fire)) plan = 'shoot';
    else if (ai.intent === 'shoot' && dRim > range) plan = 'drive';
    else if (pressured && ai.noPassT <= 0 && w.rng.chance(0.6 * L.passIq)) plan = 'pass';
    else plan = 'drive';
    if (plan === 'shoot' && p.pd.stats.shoot < 4 && p.pd.stats.three < 4 && dRim > 5.0 && sc > 6) plan = 'drive';
    if (ai.plan !== plan) ai.react = L.react * (plan === 'drive' ? 0 : 0.5);
    ai.plan = plan;
  }
  ai.react -= dt;

  // movement toward the plan
  let tx = rx, tz = 0;
  const plan = ai.plan;
  if (plan === 'drive' || plan === 'dunk' || plan === 'layup' || plan === 'pass' || plan === 'lob') {
    // approach the rim with a lateral swerve away from the nearest defender
    let off = 0;
    if (nearest && openD < 3.2) {
      const cross = (nearest.x - p.x) * (-p.z) - (nearest.z - p.z) * (rx - p.x);
      off = (cross > 0 ? -1 : 1) * clamp(2.6 - openD * 0.6, 0.4, 1.8);
    }
    tz = off * (dRim > 3 ? 1 : 0.4);
    tx = rx - side * (plan === 'dunk' ? 0.6 : 1.1);
    if (plan === 'pass') { tx = p.x + side * 1.5; tz = clamp(p.z * 0.9, -4, 4); }
  } else if (plan === 'shoot') {
    // square up where we are (a small step back from the defender)
    if (nearest && openD < 2) { tx = p.x - (nearest.x - p.x) * 1.5; tz = p.z - (nearest.z - p.z) * 1.5; }
    else { tx = p.x; tz = p.z; }
  }
  if (ai.react <= 0 || plan === 'drive') {
    const d = moveTo(p, tx, tz, plan === 'shoot' ? 0.0 : 0.3);
    if (plan === 'shoot' && (!nearest || openD >= 2)) { inp.mx = 0; inp.mz = 0; }
    // turbo: far from the rim in the open floor, or driving past
    const wantTurbo = (plan === 'drive' || plan === 'dunk') && (p.turbo > 15 || fire) && (dRim > 3.8 || plan === 'dunk') && w.rng.next() < 0.97 * L.turbo + 0.02;
    inp.turbo = wantTurbo || (plan === 'dunk' && (p.turbo > 8 || fire));
    if (nearest && openD < 1.6 && dRim > 4) inp.turbo = inp.turbo || (p.turbo > 20 && L.turbo > 0.6);
  }
  // execute
  if (ai.react <= 0) {
    if (plan === 'dunk') {
      if (front && dRim <= dunkRangeOf(p, true) * 0.97 && (p.turbo > 8 || fire)) { inp.turbo = true; inp.shootP = true; ai.plan = null; }
    } else if (plan === 'layup') {
      if (dRim < 3.0 && front) { inp.shootP = true; ai.plan = null; }
    } else if (plan === 'shoot') {
      if (w.rng.next() < 0.5 || sc < 3.2) { inp.shootP = true; inp.shoot = true; ai.plan = null; }
    } else if (plan === 'lob') {
      if (mate.st === 'free' && eligibleOop(w, p, mate)) { inp.pass = true; inp.turbo = true; ai.noPassT = 1.6 + w.rng.range(0, 0.8); }
      ai.plan = null;
    } else if (plan === 'pass') {
      if (mate.st === 'free' || mate.st === 'oopRun') {
        const lob = ai.lobMood && eligibleOop(w, p, mate) && mateOpen > 1.3 && p.hasBall;
        inp.pass = true; inp.turbo = !!lob;
        ai.plan = null; ai.noPassT = 1.1 + w.rng.range(0, 0.8);
      }
    }
    // opportunistic: a shove on a defender who is right on top of us
    if (nearest && openD < 1.25 && ai.shoveCd <= 0 && p.shoveCd <= 0 && w.rng.next() < 0.003 * L.shove) { inp.shove = true; ai.shoveCd = 3.5; }
  }
  // desperation
  if (sc < 1.4 && p.st === 'free') { inp.shootP = true; inp.shoot = true; }
  if (p.protectT > 0.2 && dRim > 8 && plan === 'drive') inp.turbo = inp.turbo && false;
}

// Is there a defender standing between the ball handler and the rim?
function dunkLaneClear(w, p, rx, side) {
  const dx = rx - p.x, dz = -p.z, dl = hyp(dx, dz) || 1;
  for (const o of w.players) {
    if (o.team === p.team || o.st === 'fall') continue;
    const vx = o.x - p.x, vz = o.z - p.z;
    const t = (vx * dx + vz * dz) / (dl * dl);
    if (t < 0.15 || t > 1.05) continue;
    const px = vx - dx * t, pz = vz - dz * t;
    if (hyp(px, pz) < 1.5) return false;
  }
  return true;
}

function canPassTo(w, p, mate, mateOpen, mateRim, dRim, openD, L) {
  if (mate.st !== 'free' && mate.st !== 'oopRun') return false;
  const dm = hyp(mate.x - p.x, mate.z - p.z);
  if (dm < 2.0) return false;
  const advantage = mateOpen - openD;
  const closer = mateRim < dRim - 0.8;
  const side = w.attackSide(p.team);
  const mateFront = mate.x * side < RIM_X;
  if (!mateFront) return false;
  // pass lane blocked?
  const blocked = laneBlocked(w, p, mate);
  if (blocked) return false;
  if (closer && mateOpen > 1.6 && w.rng.next() < 0.22 * L.passIq) return true;
  if (advantage > 1.3 && mateOpen > 2.0 && w.rng.next() < 0.2 * L.passIq) return true;
  return false;
}

function laneBlocked(w, p, mate) {
  const ax = p.x, az = p.z, bx = mate.x, bz = mate.z;
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  for (const o of w.players) {
    if (o.team === p.team) continue;
    const t = clamp(((o.x - ax) * dx + (o.z - az) * dz) / l2, 0, 1);
    const px = ax + dx * t, pz = az + dz * t;
    if (hyp(o.x - px, o.z - pz) < 0.75) return true;
  }
  return false;
}

// ------------------------------------------------------------------ offense without the ball
function offenseOffBall(w, p, h, L, dt) {
  const ai = p.ai, inp = p.input;
  const side = w.attackSide(p.team);
  const rx = side * RIM_X;
  const hRim = hyp(rx - h.x, h.z);
  if (ai.spotT <= 0 || !ai.spot) {
    ai.spotT = 0.9 + w.rng.range(0, 0.6);
    const zs = h.z >= 0 ? -1 : 1;
    const cands = [
      [rx - side * 5.2, zs * 4.4], [rx - side * 2.2, zs * 2.8], [rx - side * 6.6, zs * 0.8], [rx - side * 1.7, zs * 1.2],
      [rx - side * 4.0, -zs * 3.2],
    ];
    let best = null, bs = -99;
    for (const c of cands) {
      const open = openness(w, c[0], c[1], p.team);
      let s = 2.0 * open - 0.28 * hyp(c[0] - p.x, c[1] - p.z) - (hyp(c[0] - h.x, c[1] - h.z) < 3.0 ? 3.5 : 0) + 0.55 * Math.min(7, hyp(c[0] - h.x, c[1] - h.z)) + w.rng.range(0, 1.0);
      if (hRim < 8 && hyp(c[0] - rx, c[1]) < 3.0) s += 1.5;                // cut to the basket when the ball is near it
      if (hRim > 9 && hyp(c[0] - rx, c[1]) < 3.0) s += 0.8;                  // run ahead on the break
      if (hyp(c[0] - rx, c[1]) < 2.4 && h.human < 0 && hRim > 3.5) s += 1.6;  // be there for the lob
      if (s > bs) { bs = s; best = c; }
    }
    ai.spot = best;
  }
  ai.spotT -= dt;
  const d = moveTo(p, ai.spot[0], ai.spot[1], 0.35);
  inp.turbo = d > 5 && (p.turbo > 25) && w.rng.next() < L.turbo;
  // face the ball when standing around (handled by the sim)
  // opportunistic put-back/jump to receive near the rim is automatic via lob logic of the passer
}

// ------------------------------------------------------------------ defense
function defend(w, p, h, L, dt) {
  const ai = p.ai, inp = p.input;
  const aSide = w.attackSide(h.team);           // the hoop h attacks
  const rx = aSide * RIM_X;
  const mate = w.players[p.team * 2 + (1 - p.slot)];
  const other = w.players[h.team * 2 + (1 - h.slot)]; // the attacker without the ball
  const dMe = hyp(h.x - p.x, h.z - p.z);
  const dMate = hyp(h.x - mate.x, h.z - mate.z);
  // who is on the ball? the closer defender (humans keep guarding whoever they like; the computer covers the rest)
  let onBall = dMe < dMate - (ai.onBall ? -0.6 : 0.6);
  if (mate.human >= 0 && dMate < dMe + 0.4) onBall = false;
  ai.onBall = onBall;
  const hRim = hyp(rx - h.x, h.z);
  let tx, tz, gap = L.gap;
  if (onBall) {
    // react to where the ball handler *was* a moment ago: a hard cut or a burst of turbo beats the defender
    w.lagged(h, L.react * 0.9, _lag);
    const ux = (rx - _lag.x), uz = -_lag.z, ul = hyp(ux, uz) || 1;
    const lead = 0.2;
    gap = hRim < 4 ? Math.min(gap, 1.2) : gap;
    tx = _lag.x + (ux / ul) * gap + _lag.vx * lead; tz = _lag.z + (uz / ul) * gap + _lag.vz * lead;
  } else {
    // deny the other attacker, shading toward the ball and the paint
    const ux = rx - other.x, uz = -other.z, ul = hyp(ux, uz) || 1;
    tx = other.x + (ux / ul) * 1.8; tz = other.z + (uz / ul) * 1.8;
    const help = L.help * clamp((8 - hRim) / 8, 0, 1);
    tx += (h.x - tx) * 0.08; tz += (h.z - tz) * 0.08;
    if (help > 0.2) { tx += (rx - side0(aSide) - tx) * help * 0.15; tz *= (1 - help * 0.35); }
    // stay between the ball and the hoop (never behind the baseline)
    tx = clamp(tx, -HL + 0.8, HL - 0.8);
  }
  const d = moveTo(p, tx, tz, 0.2);
  inp.turbo = d > 2.6 && p.turbo > 18 && w.rng.next() < L.turbo * 0.9;

  if (onBall) {
    // steal / shove / block decisions
    const dist = dMe;
    if (dist < 1.5 && ai.stealCd <= 0 && p.swipeCd <= 0 && h.protectT <= 0 && p.st === 'free') {
      // only commit when the swipe has a real chance (ball is in front and within reach)
      if (w.rng.next() < (0.014 + 0.003 * p.pd.stats.steal) * L.steal) { inp.pass = true; ai.stealCd = 1.3 + w.rng.range(0, 1.2) * (3 - p.aiLevel) * 0.5; }
    }
    if (dist < 1.35 && ai.shoveCd <= 0 && p.shoveCd <= 0 && h.protectT <= 0 && (p.turbo > 12 || p.fire)) {
      let chance = 0.0035 * L.shove;
      if (h.st === 'jshot' || h.st === 'layup' || h.st === 'dunk') chance = 0.02 * L.shove;
      else if (h.speed > 5.5) chance *= 1.4;
      if (w.rng.next() < chance) { inp.shove = true; ai.shoveCd = 1.6 + w.rng.range(0, 1.6); }
    }
  } else if (hyp(other.x - p.x, other.z - p.z) < 1.3 && ai.shoveCd <= 0 && p.shoveCd <= 0 && w.rng.next() < 0.0012 * L.shove) {
    inp.shove = true; ai.shoveCd = 3.5;
  }
  // block: a shooter has started a jump shot / layup near me
  for (const o of w.players) {
    if (o.team === p.team) continue;
    const shooting = (o.st === 'jshot' && o.sh && !o.sh.released) || (o.st === 'layup' && o.sh && !o.sh.released);
    if (!shooting) continue;
    const d = hyp(o.x - p.x, o.z - p.z);
    if (d > 2.4 || p.st !== 'free') continue;
    if (ai.blockFor !== o.stT && ai.blockT < 0 && ai.blockSeen !== o) {
      ai.blockSeen = o;
      if (w.rng.next() < L.block * (0.35 + p.pd.stats.block * 0.045)) ai.blockT = L.react + w.rng.range(0, 0.08) - (o.st === 'layup' ? 0.0 : 0.0);
      else ai.blockT = -1;
    }
    if (ai.blockT >= 0 && ai.blockT < dt * 1.01 && ai.blockSeen === o) {
      // face the shooter and jump
      inp.shootP = true; inp.shoot = true; ai.blockT = -1; ai.blockSeen = null;
    }
  }
  if (ai.blockSeen && !(ai.blockSeen.st === 'jshot' || ai.blockSeen.st === 'layup')) { ai.blockSeen = null; ai.blockT = -1; }
}
const side0 = (s) => s * 0;

// ------------------------------------------------------------------ loose ball / pass in flight / shot in flight
function loose(w, p, L, dt) {
  const b = w.ball, inp = p.input, ai = p.ai;
  const P = w.players;
  const mate = P[p.team * 2 + (1 - p.slot)];
  if (b.mode === 'dead') {
    // after a basket: get back/forward toward a sensible spot
    const side = w.attackSide(p.team);
    const tx = -side * 3 + (p.slot === 0 ? 0 : -side * 1.5), tz = p.slot === 0 ? 2.5 : -2.5;
    moveTo(p, tx, tz, 0.5);
    return;
  }
  if (b.mode === 'pass') {
    const tgt = P[b.passTo];
    if (tgt && tgt.team !== p.team) {
      // intercept: step toward the ball's path
      moveTo(p, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 0.2);
    } else if (tgt === p) { moveTo(p, b.x + b.vx * 0.1, b.z + b.vz * 0.1, 0.1); }
    else {
      const side = w.attackSide(p.team); moveTo(p, p.x + side * 0.5, p.z, 0.2);
    }
    return;
  }
  if (b.mode === 'shot' && b.lastShot) {
    const ls = b.lastShot;
    const rx = ls.side * RIM_X;
    const mine = ls.team === p.team;
    // rebound positions: crash the glass (offense slot 1) or box out (defense)
    if (mine) {
      if (p.idx !== ls.p) { moveTo(p, rx - ls.side * 1.6, (p.z > 0 ? 1 : -1) * 0.9, 0.3); inp.turbo = p.turbo > 20; }
      else moveTo(p, rx - ls.side * 2.8, p.z * 0.5, 0.4);
    } else {
      moveTo(p, rx - ls.side * 1.5, (p.slot === 0 ? 1 : -1) * 1.0, 0.3);
      inp.turbo = p.turbo > 20 && hyp(rx - p.x, p.z) > 3;
    }
    return;
  }
  // loose ball: closest of my team chases, the other holds a useful spot
  const dMe = hyp(b.x - p.x, b.z - p.z) + (p.st === 'free' ? 0 : 3);
  const dMate = hyp(b.x - mate.x, b.z - mate.z) + (mate.st === 'free' ? 0 : 3);
  const chase = dMe <= dMate + 0.4 || mate.human >= 0 && false;
  if (chase) {
    const lead = 0.28;
    const tx = b.x + b.vx * lead, tz = b.z + b.vz * lead;
    const d = moveTo(p, tx, tz, 0.0);
    inp.turbo = d > 2.5 && p.turbo > 12;
    // jump for a high ball falling near us
    const dh = hyp(b.x - p.x, b.z - p.z);
    if (b.y > 2.0 && b.y < 4.4 && b.vy < 0.5 && dh < 1.1 && p.st === 'free' && ai.jumpCd !== w.t && w.rng.next() < 0.35 * L.reb + 0.08) {
      inp.shootP = true; inp.shoot = true; ai.jumpCd = w.t;
    }
    // if an opponent is on the ball, shove them
    const o = nearestOpp(w, p);
    if (o.d < 1.2 && ai.shoveCd <= 0 && p.shoveCd <= 0 && w.rng.next() < 0.006 * L.shove) { inp.shove = true; ai.shoveCd = 3; }
  } else {
    const side = w.attackSide(p.team);
    moveTo(p, b.x - side * 2.0, b.z * 0.5, 0.5);
  }
}
