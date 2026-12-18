// Computer players. They produce the same kind of input a person does (stick + three buttons),
// so everything they do goes through the same rules as a human.
import { COURT, DT, hoopX, attackDir } from './constants.js';

const hyp = Math.hypot;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const G = 12.5;
const REACH = 1.3;

export const LEVELS = {
  rookie: { think: 0.46, react: 0.36, steal: 0.2, shove: 0.035, block: 0.3, err: 0.13, gap: 2.0, turbo: 0.4, iq: 0.5, oop: 0.08, press: 0 },
  pro: { think: 0.28, react: 0.22, steal: 0.46, shove: 0.09, block: 0.58, err: 0.075, gap: 1.45, turbo: 0.8, iq: 0.85, oop: 0.3, press: 0.15 },
  legend: { think: 0.17, react: 0.13, steal: 0.8, shove: 0.16, block: 0.85, err: 0.042, gap: 1.2, turbo: 1.0, iq: 1.0, oop: 0.42, press: 0.4 },
  mate: { think: 0.24, react: 0.2, steal: 0.42, shove: 0.07, block: 0.6, err: 0.06, gap: 1.45, turbo: 0.85, iq: 0.9, oop: 0.35, press: 0.1, unselfish: true },
  show: { think: 0.2, react: 0.17, steal: 0.42, shove: 0.12, block: 0.55, err: 0.04, gap: 1.4, turbo: 1.0, iq: 1.0, oop: 0.75, press: 0.2, flair: true },
};

export function makeAI(g, p) {
  return {
    L: LEVELS[p.level] || LEVELS.pro,
    decide: 0, plan: 'drive', side: p.idx % 2 ? 1 : -1, sideT: 0,
    spot: null, spotT: 0, cut: false,
    relAt: 0, reacted: false, willJump: false, jumpAt: 0,
    lobNow: false, tipErr: 0, turboOn: false, rebJump: 0, gotBallAt: 0, hadBall: -9,
  };
}

function isThree(team, x, z) {
  return hyp(hoopX(team) - x, z) > COURT.threeR || Math.abs(z) > COURT.threeCornerZ;
}

function go(p, out, tx, tz, stop = 0.3) {
  const dx = tx - p.x, dz = tz - p.z; const d = hyp(dx, dz);
  if (d < stop) { out.mx = 0; out.mz = 0; return d; }
  const k = Math.min(1, d / 0.9) / d;
  out.mx = dx * k; out.mz = dz * k;
  return d;
}

// 1 = nobody between p and the rim, 0 = a body squarely in the way
function laneClear(g, p, hx) {
  const ax = hx - p.x, az = -p.z; const al = hyp(ax, az) || 1;
  let c = 1;
  for (const q of g.players) {
    if (q.team === p.team || q.state === 'fall') continue;
    const bx = q.x - p.x, bz = q.z - p.z;
    const along = (bx * ax + bz * az) / al;
    if (along < 0.2 || along > al + 0.3) continue;
    const perp = Math.abs(bx * az - bz * ax) / al;
    const v = clamp(perp / 1.5, 0, 1);
    if (v < c) c = v;
  }
  return c;
}

function passRisk(g, p, to) {
  const ax = to.x - p.x, az = to.z - p.z; const al = hyp(ax, az) || 1;
  let r = 0;
  for (const q of g.players) {
    if (q.team === p.team || q.state === 'fall') continue;
    const bx = q.x - p.x, bz = q.z - p.z;
    const along = (bx * ax + bz * az) / al;
    if (along < 0.5 || along > al - 0.3) continue;
    const perp = Math.abs(bx * az - bz * ax) / al;
    r = Math.max(r, clamp(1 - perp / 1.3, 0, 1));
  }
  return r;
}

export function aiInput(g, p, out) {
  out.mx = 0; out.mz = 0; out.turbo = false; out.shoot = false; out.pass = false; out.shove = false;
  out.shootDown = false; out.passDown = false; out.shoveDown = false;
  const a = p.ai;
  switch (g.phase) {
    case 'tipoff': tip(g, p, a, out); break;
    case 'live': live(g, p, a, out); break;
    case 'inbound': case 'scored': deadBall(g, p, a, out); break;
    default: break;
  }
}

function tip(g, p, a, out) {
  if (!p.isJumper || !g.tip) return;
  if (!g.tip.tossed) { a.tipErr = (g.rng() - 0.5) * a.L.err * 3.2; return; }
  if (p.state !== 'free') return;
  const b = g.ball;
  const jh = p.jumpH * 1.1;
  const reachMax = p.h * REACH + jh - 0.08;
  const dlt = b.y - reachMax;
  const t = dlt <= 0 && b.vy <= 0 ? 0 : (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * dlt))) / G;
  const tApex = Math.sqrt((2 * jh) / G);
  if (t <= tApex + a.tipErr) out.shootDown = true;
}

function deadBall(g, p, a, out) {
  if (p.state !== 'free') return;
  // who has it next?
  const next = g.phase === 'inbound' && g.inbound ? g.inbound.team : 1 - g.scoredTeam;
  const dir = attackDir(next); // direction the next offence attacks
  if (p.team === next) {
    if (g.inbound && g.inbound.rec === p.idx) go(p, out, g.inbound.recSpot.x, g.inbound.recSpot.z, 0.4);
    else if (!g.inbound) { // drift back toward our own end to take it out
      go(p, out, -dir * (COURT.halfL - 3.5 - (p.idx % 2) * 2.5), (p.idx % 2 ? -1.6 : 1.6), 0.6);
    }
  } else {
    // get back on defence
    const hx = hoopX(next);
    const first = (p.idx % 2) === 0;
    const press = a.L.press > 0.3;
    const tx = first ? hx - dir * (press ? 13 : 9.5) : hx - dir * 4.5;
    const tz = first ? 1.2 : -1.8;
    const d = go(p, out, tx, tz, 0.5);
    if (d > 5 && p.turbo > 0.4) out.turbo = true;
  }
}

function live(g, p, a, out) {
  const b = g.ball;
  if (p.state === 'shoot') { if (!p.released) out.shoot = p.st < a.relAt; return; }
  const h = g.holder();
  if (h === p) { offenseBall(g, p, a, out); return; }
  if (h) {
    if (h.team === p.team) offenseOff(g, p, a, out, h);
    else defense(g, p, a, out, h, true);
    return;
  }
  if (b.state === 'pass') {
    const to = g.players[b.to];
    if (to === p) {
      // keep the feet alive: drift toward the rim side while it arrives
      if (p.state === 'free') { const hx = hoopX(p.team); go(p, out, lerp(p.x, hx, 0.08), lerp(p.z, 0, 0.05), 0.2); }
    } else if (to.team === p.team) offenseOff(g, p, a, out, to);
    else defense(g, p, a, out, to, false);
    return;
  }
  rebound(g, p, a, out);
}

function beginShot(g, p, a, out) {
  // a jumper: hold the button until the top of the jump, give or take this player's nerves
  const apex = g.C.SHOOT_APEX;
  const e = (g.rng() + g.rng() - 1) * a.L.err;
  a.relAt = apex + e;
  out.shootDown = true; out.shoot = true;
}

function offenseBall(g, p, a, out) {
  const rng = g.rng, L = a.L, s = p.def.stats;
  const hx = hoopX(p.team), dir = attackDir(p.team);
  const d = hyp(hx - p.x, p.z);
  const mate = g.mateOf(p);
  if (p.state !== 'free') return;
  const mateDist = hyp(mate.x - p.x, mate.z - p.z);
  if (a.hadBall !== g.tick - 1) a.gotBallAt = g.time;
  a.hadBall = g.tick;
  if (p.callPass > 0 && mate.state !== 'fall') { p.callPass = 0; out.passDown = true; return; }
  if (a.lobNow) { a.lobNow = false; if (mate.state === 'oop') { out.passDown = true; return; } }
  if (p.callShoot > 0) {
    p.callShoot = 0;
    if (d < g.dunkRange(p) && (p.turbo > 0.1 || p.fire)) { out.turbo = true; out.shootDown = true; } else beginShot(g, p, a, out);
    return;
  }
  if (mate.state === 'oop' && mate.slamT - mate.st > 0.42 && rng() < 0.9) { out.passDown = true; return; }

  const frontOK = (hx - p.x) * dir > -0.2;
  const dr = g.dunkRange(p);
  const lane = laneClear(g, p, hx);
  const contest = g.contestOn(p);
  const no = g.nearestOpp(p);
  const front = p.x * dir > -0.5; // across half court (or nearly)

  // at the rim: finish
  if (frontOK && d < dr && d > 0.8) {
    const canTurbo = p.turbo > 0.1 || p.fire;
    const traffic = g.trafficOn(p);
    // is somebody waiting at the rim?
    let guard = false;
    for (const q of g.players) if (q.team !== p.team && q.state !== 'fall' && hyp(hx - q.x, q.z) < 1.7) guard = true;
    const go4 = !guard || p.fire || rng() < (L.flair ? 0.06 : 0.025) * (0.5 + s.dunk / 10);
    if (canTurbo && go4 && (traffic < 0.35 || p.fire || (L.flair && traffic < 0.5))) { out.turbo = true; out.shootDown = true; return; }
    if (d < 2.5 && traffic < 0.5 && (!guard || rng() < 0.04)) { out.shootDown = true; return; }
  } else if (frontOK && d <= 0.8) { out.shootDown = true; return; }

  // clock running out: let it fly
  if (g.shotClock < 1.9 || (g.clock < 1.5 && d < 16)) { beginShot(g, p, a, out); return; }

  a.decide -= DT;
  if (a.decide <= 0) {
    a.decide = L.think * (0.6 + rng() * 0.8);
    const three = isThree(p.team, p.x, p.z);
    const myPct = g.estimatePct(p, p.x, p.z, contest);
    const myEV = myPct * (three ? 3 : 2);
    let thresh = 0.86 + clamp((g.shotClock - 7) / 14, 0, 1) * 0.3;
    if (three && s.three >= 8) thresh -= 0.08;
    if (L.flair && !three) thresh += 0.12; // showmen want the rim
    if (g.clock < 7) thresh -= 0.25;
    let driveEV = front ? (0.42 + 1.15 * lane) * (0.8 + s.dunk * 0.028) : 1.2;
    if (d < 4 && lane < 0.3) driveEV -= 0.35;
    if (p.turbo < 0.15 && !p.fire) driveEV -= 0.2;
    // the pass
    let passEV = -1;
    if (mate.state === 'free' || mate.state === 'jump') {
      const mc = g.contestOn(mate);
      const mThree = isThree(mate.team, mate.x, mate.z);
      const md = hyp(hx - mate.x, mate.z);
      const mPct = g.estimatePct(mate, mate.x, mate.z, mc * 0.8);
      passEV = Math.max(mPct * (mThree ? 3 : 2), md < 4.2 ? 1.55 * (1 - mc * 0.7) : 0);
      if (md > 10) passEV = 0.9;
      passEV -= passRisk(g, p, mate) * 1.1 + 0.16;
      if (L.unselfish) passEV += 0.12;
      if (mate.fire) passEV += 0.5;
      if (mate.ctrl === 'human') passEV += 0.25;
      if (md > d + 3 && no.d > 1.6) passEV -= 0.35; // don't pass backwards for no reason
      if (no.d < 1.25) passEV += 0.25; // under pressure
      if (mateDist < 2.2) passEV -= 0.5;
    }
    const noise = () => (rng() - 0.5) * (0.5 - 0.3 * L.iq);
    a.plan = 'drive';
    const canOop = mate.ctrl !== 'human' && mate.state === 'free' && g.oopZone(mate) && mateDist > 3 && mateDist < 12 && g.contestOn(mate) < 0.55 && passRisk(g, p, mate) < 0.5 && (p.turbo > 0.05 || p.fire);
    if (canOop && rng() < L.oop * (0.03 + mate.def.stats.dunk * 0.022)) a.plan = 'oop';
    else if (front && d < 9.2 && myEV + noise() >= thresh && rng() < 0.5 + 0.5 * L.iq) a.plan = 'shoot';
    else if (passEV + noise() > driveEV + 0.05 && passEV > 0.7 && g.time - a.gotBallAt > 0.9) a.plan = 'pass';
    else if (front && d < 6.5 && lane < 0.3 && contest > 0.4) a.plan = rng() < 0.5 ? 'reset' : 'drive';
    if (a.plan === 'reset') { a.side = p.z >= 0 ? 1 : -1; if (Math.abs(p.z) < 1) a.side = rng() < 0.5 ? 1 : -1; }
  }

  switch (a.plan) {
    case 'shoot': a.plan = 'drive'; a.decide = 0; beginShot(g, p, a, out); return;
    case 'pass': a.plan = 'drive'; if (mate.state !== 'fall') { out.passDown = true; return; } break;
    case 'oop': a.plan = 'drive'; if (mate.state === 'free' && g.oopZone(mate)) { out.turbo = true; out.passDown = true; return; } break;
    default: break;
  }

  // move: drive (or back it out to the wing and look again)
  let tx = hx - dir * 0.7, tz = 0;
  if (a.plan === 'reset') { tx = hx - dir * 6.2; tz = a.side * 4.6; if (hyp(tx - p.x, tz - p.z) < 0.8) a.plan = 'drive'; }
  let mx = tx - p.x, mz = tz - p.z; const ml = hyp(mx, mz) || 1; mx /= ml; mz /= ml;
  if (no.d < 2.6 && a.plan !== 'reset') {
    const ox = no.q.x - p.x, oz = no.q.z - p.z;
    const along = ox * mx + oz * mz;
    if (along > -0.2) {
      a.sideT -= DT;
      if (a.sideT <= 0) { const cross = ox * -mz + oz * mx; a.side = cross > 0 ? -1 : 1; a.sideT = 0.5 + rng() * 0.5; if (Math.abs(p.z) > COURT.halfW - 1.2) a.side = p.z > 0 ? (dir > 0 ? 1 : -1) : (dir > 0 ? -1 : 1); }
      const w = (1 - no.d / 2.6) * 1.25;
      const px = -mz * a.side, pz = mx * a.side;
      mx += px * w; mz += pz * w;
      const l2 = hyp(mx, mz) || 1; mx /= l2; mz /= l2;
    }
  }
  out.mx = mx; out.mz = mz;
  // turbo with a little hysteresis; always keep a sip for the dunk
  if (a.turboOn) { if (p.turbo < 0.22 && !p.fire) a.turboOn = false; } else if (p.turbo > 0.55 || p.fire) a.turboOn = true;
  out.turbo = a.turboOn && (front ? rng() < 0.5 + L.turbo * 0.5 : no.d < 3 || L.turbo > 0.9) && (d > dr || p.fire);
  if (d < dr + 1.2 && p.turbo < 0.3 && !p.fire) out.turbo = false;
}

function pickSpot(g, p, a, h) {
  const rng = g.rng, s = p.def.stats;
  const hx = hoopX(p.team), dir = attackDir(p.team);
  const side = h.z >= 0 ? -1 : 1; // weak side
  const spots = [];
  const add = (x, z, w, cut) => spots.push({ x: hx - dir * x, z: side * z, w, cut: !!cut });
  const shooter = s.three >= 7, dunker = s.dunk >= 7;
  add(0.6, 6.25, shooter ? 3 : 0.6);
  add(4.6, 5.3, shooter ? 3 : 1);
  add(7.2, 1.6, shooter ? 1.5 : 0.8);
  add(1.9, 1.5, dunker ? 4 : 1.2, true);
  add(1.2, 3.3, dunker ? 2 : 0.8, true);
  add(4.6, 2.4, 1.2);
  if (a.L.flair) { spots[3].w *= 1.8; spots[4].w *= 1.4; }
  let tot = 0; for (const sp of spots) tot += sp.w;
  let r = rng() * tot;
  for (const sp of spots) { r -= sp.w; if (r <= 0) { a.spot = sp; break; } }
  if (!a.spot) a.spot = spots[0];
  a.cut = a.spot.cut;
  a.spotT = 1.5 + rng() * 2.2;
}

function offenseOff(g, p, a, out, h) {
  if (p.state !== 'free') return;
  const rng = g.rng, L = a.L;
  a.spotT -= DT;
  if (!a.spot || a.spotT <= 0 || a.spotTeamX !== hoopX(p.team)) { pickSpot(g, p, a, h); a.spotTeamX = hoopX(p.team); }
  const d = go(p, out, a.spot.x, a.spot.z, 0.35);
  if (d > 4.5 && p.turbo > 0.35) out.turbo = true;
  // call for the lob when the lane is there
  const hx = hoopX(p.team);
  const dh = hyp(hx - p.x, p.z);
  if (a.cut && h.ctrl !== 'human' && h.state === 'free' && g.holder() === h && g.oopZone(p) && dh < 4.8 && dh > 1.5 && (p.turbo > 0.25 || p.fire)) {
    const hd = hyp(h.x - p.x, h.z - p.z);
    if (hd > 3 && hd < 11 && g.contestOn(p) < 0.6 && rng() < L.oop * DT * 0.55 * (0.3 + p.def.stats.dunk / 9)) { out.turbo = true; out.shootDown = true; }
  }
}

function defense(g, p, a, out, h, held) {
  const rng = g.rng, L = a.L, s = p.def.stats;
  if (p.state !== 'free') return;
  const mateD = g.mateOf(p);
  const hoopx = hoopX(h.team); // the rim we protect
  const offDir = attackDir(h.team);
  const myD = hyp(h.x - p.x, h.z - p.z), mateDist = hyp(h.x - mateD.x, h.z - mateD.z);
  const natural = (p.idx % 2) === (h.idx % 2);
  let onBall;
  if (mateD.state === 'fall' || mateD.state === 'stumble') onBall = true;
  else onBall = natural ? myD < mateDist + 2.6 : myD + 2.6 < mateDist;
  const hd = hyp(hoopx - h.x, h.z);
  const tApex = Math.sqrt((2 * p.jumpH) / G);
  const rimD = hyp(hoopx - p.x, p.z);

  if (onBall) {
    let gx = hoopx - h.x, gz = -h.z; const gl = hyp(gx, gz) || 1; gx /= gl; gz /= gl;
    let gap = L.gap; if (hd > 9.5) gap = 2.4;
    gap = Math.min(gap, gl * 0.6);
    let tx = h.x + gx * gap, tz = h.z + gz * gap;
    // lead the dribbler a touch
    tx += h.vx * 0.2; tz += h.vz * 0.2;
    // pick up around half court unless this level presses
    if (h.x * offDir < -1.5 && L.press < 0.3) { tx = Math.max(tx * offDir, 1.0) * offDir; }
    const dT = go(p, out, tx, tz, 0.15);
    const beaten = hyp(hoopx - p.x, p.z) > hd + 0.3;
    if ((dT > 2.2 || beaten) && p.turbo > 0.2 && rng() < 0.4 + L.turbo * 0.6) out.turbo = true;

    if (held && h.state === 'shoot' && !h.released) {
      if (!a.reacted) { a.reacted = true; a.jumpAt = g.time + L.react * (0.7 + rng() * 0.6); a.willJump = rng() < L.block && myD < 1.8; }
      if (a.willJump && g.time >= a.jumpAt && p.cdJump <= 0) { out.shootDown = true; a.willJump = false; }
    } else if (held && (h.state === 'dunk' || h.state === 'layup' || h.state === 'oop')) {
      meetAtRim(g, p, a, out, h, hoopx, tApex, rimD);
    } else {
      a.reacted = false;
      if (held && h.state === 'free' && myD < 1.28 && p.cdSteal <= 0 && rng() < L.steal * DT * (0.45 + s.stl / 9) * 1.5) { out.passDown = true; return; }
      if (held && myD < 1.15 && p.cdShove <= 0 && p.turbo > 0.3 && h.invuln <= 0 && rng() < L.shove * DT * (0.4 + s.pwr / 8)) { out.shoveDown = true; return; }
    }
    return;
  }

  // off the ball: sag between our man and the rim, shade to the ball, rotate over when the drive gets loose
  const man = g.players[h.idx ^ 1];
  const sag = hd < 8 ? 0.46 : 0.34;
  let tx = lerp(man.x, hoopx, sag), tz = lerp(man.z, 0, sag);
  tx = lerp(tx, h.x, 0.14); tz = lerp(tz, h.z, 0.14);
  const ballDefRim = hyp(hoopx - mateD.x, mateD.z);
  const helping = hd < 6.5 && (ballDefRim > hd - 0.4 || mateD.state === 'fall') && L.iq > 0.6;
  if (helping) {
    let gx = h.x - hoopx, gz = h.z; const gl = hyp(gx, gz) || 1;
    tx = hoopx + (gx / gl) * 1.2; tz = (gz / gl) * 1.2;
  }
  const dT = go(p, out, tx, tz, 0.3);
  if (dT > 3 && p.turbo > 0.3) out.turbo = true;
  if (man.state === 'oop') meetAtRim(g, p, a, out, man, hoopx, tApex, rimD);
  else if (held && (h.state === 'dunk' || h.state === 'layup') && rimD < 2.8) meetAtRim(g, p, a, out, h, hoopx, tApex, rimD);
  else if (held && h.state === 'shoot' && !h.released && myD < 2.0) {
    if (!a.reacted) { a.reacted = true; a.jumpAt = g.time + L.react * (0.8 + rng() * 0.6); a.willJump = rng() < L.block * 0.7; }
    if (a.willJump && g.time >= a.jumpAt && p.cdJump <= 0) { out.shootDown = true; a.willJump = false; }
  } else a.reacted = false;
  // a shove on a cutter now and then
  const md = hyp(man.x - p.x, man.z - p.z);
  if (md < 1.1 && man.state === 'free' && p.cdShove <= 0 && p.turbo > 0.4 && man.invuln <= 0 && rng() < L.shove * DT * 0.35 * (0.4 + s.pwr / 8)) out.shoveDown = true;
}

function meetAtRim(g, p, a, out, h, hoopx, tApex, rimD) {
  const L = a.L, rng = g.rng;
  if (!a.reacted) { a.reacted = true; a.willJump = rng() < L.block * 0.85; a.jumpAt = (rng() - 0.5) * L.err * 2; }
  // slide under the flight path
  const dir = attackDir(h.team);
  go(p, out, hoopx - dir * 0.75, clamp(h.z * 0.3, -0.6, 0.6), 0.2);
  if (rimD > 2.2 && p.turbo > 0.1) out.turbo = true;
  const tTo = (h.state === 'layup' ? 0.42 : h.slamT) - h.st;
  if (a.willJump && rimD < 1.7 && tTo <= tApex + 0.04 + a.jumpAt && tTo > 0.05 && p.cdJump <= 0) { out.mx = 0; out.mz = 0; out.shootDown = true; a.willJump = false; }
}

function rebound(g, p, a, out) {
  const b = g.ball, rng = g.rng;
  if (p.state !== 'free') return;
  const mate = g.mateOf(p);
  let px, pz;
  if (b.state === 'shot') {
    // misses mostly come back toward the shooter
    let ux = b.ex - b.sx, uz = b.ez - b.sz; const l = hyp(ux, uz) || 1; ux /= l; uz /= l;
    const k = 1.4 + (p.idx % 2) * 0.9;
    px = b.ex - ux * k - uz * (p.team === 0 ? 0.7 : -0.7); pz = b.ez - uz * k + ux * (p.team === 0 ? 0.7 : -0.7);
    const shooter = g.players[b.shooter];
    if (shooter.team === p.team) {
      // offence: big bodies crash, the other one drops back
      const crash = p.def.stats.blk + p.def.stats.dunk * 0.5 >= mate.def.stats.blk + mate.def.stats.dunk * 0.5 ? p !== shooter || mate.state === 'fall' : false;
      if (!crash && p !== shooter) { px = hoopX(p.team) - attackDir(p.team) * 8; pz = p.z * 0.5; }
      else if (p === shooter && !crash) { px = lerp(p.x, b.ex, 0.25); pz = lerp(p.z, b.ez, 0.25); }
    }
    go(p, out, px, pz, 0.3);
    return;
  }
  if (b.state === 'net' || !b.live) return;
  // loose ball
  const tAir = b.y > 2 ? Math.min(0.7, Math.max(0, (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * (b.y - 1.8)))) / G)) : 0.25;
  px = clamp(b.x + b.vx * tAir, -COURT.halfL - 0.8, COURT.halfL + 0.8); pz = clamp(b.z + b.vz * tAir, -COURT.halfW - 0.5, COURT.halfW + 0.5);
  const myD = hyp(px - p.x, pz - p.z) / p.topSpeed;
  const mateD = (mate.state === 'fall' || mate.state === 'stumble') ? 99 : hyp(px - mate.x, pz - mate.z) / mate.topSpeed;
  if (myD <= mateD + (p.idx % 2) * 0.02 || myD < 0.35) {
    const d = go(p, out, px, pz, 0.1);
    if (d > 1.2 && (p.turbo > 0.1 || p.fire)) out.turbo = true;
    // go up for it
    const dh = hyp(b.x - p.x, b.z - p.z);
    if (b.vy < 0 && b.y > p.h * 1.2 && dh < 0.95 && p.cdJump <= 0) {
      const top = p.h * REACH + p.jumpH * 0.92;
      const tApex = Math.sqrt((2 * p.jumpH) / G);
      const dlt = b.y - top;
      const t = dlt <= 0 ? 0 : (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * dlt)) / G;
      if (t <= tApex * 0.9 && rng() < 0.25 + a.L.iq * 0.5) out.shootDown = true;
    }
  } else {
    // second man: stay on the safe side of the ball
    const own = -hoopX(p.team);
    go(p, out, lerp(b.x, own, 0.35), lerp(b.z, 0, 0.5) + (p.idx % 2 ? 1.5 : -1.5), 0.6);
  }
}
