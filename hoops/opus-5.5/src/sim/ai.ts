// Computer players. Each AI player gets a brain that fills its Pad every tick, exactly like a human would.
import { DT, GRAVITY, HOOP_X, JS_APEX, RIM_Y } from './constants';
import type { Game, Pad, SimPlayer } from './game';
import { shotBase } from './game';

export type Difficulty = 'easy' | 'medium' | 'hard';

interface Profile {
  react: number;      // seconds before reacting to a shot (block jump etc.)
  stealRate: number;  // steal attempts per second when in range
  shoveRate: number;  // shoves per second when the situation calls for it
  releaseSD: number;  // std-dev of jump shot release timing error (s)
  shotIQ: number;     // 0..1 how picky about shot quality
  decision: number;   // seconds between offensive decisions
  blockMul: number;   // multiplies block success
  stealMul: number;   // multiplies steal success
  gap: number;        // on-ball defensive cushion
  turbo: number;      // how much it uses turbo
}

const PROFILES: Record<Difficulty, Profile> = {
  easy:   { react: 0.34, stealRate: 0.2, shoveRate: 0.04, releaseSD: 0.095, shotIQ: 0.45, decision: 0.34, blockMul: 0.75, stealMul: 0.7, gap: 1.45, turbo: 0.45 },
  medium: { react: 0.22, stealRate: 0.32, shoveRate: 0.05, releaseSD: 0.065, shotIQ: 0.7, decision: 0.24, blockMul: 0.92, stealMul: 0.92, gap: 1.15, turbo: 0.75 },
  hard:   { react: 0.13, stealRate: 0.45, shoveRate: 0.07, releaseSD: 0.042, shotIQ: 0.9, decision: 0.16, blockMul: 1.05, stealMul: 1.05, gap: 0.95, turbo: 1.0 },
};

export class AiBrain {
  g: Game; p: SimPlayer; prof: Profile; diff: Difficulty;
  decT = 0;
  mode: 'advance' | 'drive' | 'probe' | 'hold' = 'probe';
  tx = 0; tz = 0; turbo = false;
  releaseAt = JS_APEX;
  jumpAt = -1;
  watchedShot = -1; watchedAct = '';
  forceShoot = false;
  probeUntil = 0;
  cut = false; cutUntil = 0;
  spotIdx = 0;
  markIdx = -1;
  holdUntil = 0;
  lastHolder = -1;
  attackRim = false;
  oopRolled = -1;

  constructor(g: Game, p: SimPlayer, diff: Difficulty) {
    this.g = g; this.p = p; this.diff = diff; this.prof = PROFILES[diff];
  }
  stealMul() { return this.p.human ? 1 : this.prof.stealMul; }
  blockMul() { return this.p.human ? 1 : this.prof.blockMul; }

  think(pad: Pad) {
    pad.shootDown = false; pad.shootUp = false; pad.passDown = false;
    const g = this.g, p = this.p;
    const prevShoot = pad.shoot;
    pad.shoot = false; pad.pass = false; pad.turbo = false;
    switch (g.phase) {
      case 'tipoff': this.tipoff(pad); break;
      case 'live': this.live(pad); break;
      case 'inbound': case 'scored': this.setup(pad); break;
      case 'pregame': case 'periodEnd': case 'break': case 'final':
        pad.mx = 0; pad.mz = 0; break;
    }
    if (pad.shoot && !prevShoot) pad.shootDown = true;
    if (!pad.shoot && prevShoot) pad.shootUp = true;
    void p;
  }

  // ------------------------------------------------------------------ movement helper
  private moveTo(pad: Pad, x: number, z: number, turbo = false, slowR = 0.8) {
    const p = this.p;
    const dx = x - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) { pad.mx = 0; pad.mz = 0; return d; }
    const m = Math.min(1, d / slowR);
    pad.mx = dx / d * m; pad.mz = dz / d * m;
    pad.turbo = turbo && d > 1.2;
    return d;
  }

  // ------------------------------------------------------------------ tip-off
  private tipoff(pad: Pad) {
    const g = this.g, p = this.p, b = g.ball;
    pad.mx = 0; pad.mz = 0;
    if (g.jumperOf(p.team) !== p) return;
    if (b.state === 'loose' && p.act === 'none') {
      // jump so that the hands peak as the ball comes down through ~3.4 m
      const tJump = 0.5 + this.prof.react * 0.4 * (g.rng.next() - 0.3);
      // time until ball reaches 3.4 m on the way down
      const a = -0.5 * GRAVITY, bq = b.vy, c = b.y - 3.4;
      const disc = bq * bq - 4 * a * c;
      if (disc > 0) {
        const tDown = (-bq - Math.sqrt(disc)) / (2 * a);
        if (tDown <= tJump) pad.shoot = true;
      }
    }
  }

  // ------------------------------------------------------------------ dead-ball setup (inbound / after score)
  private setup(pad: Pad) {
    const g = this.g, p = this.p;
    const offTeam = g.phase === 'inbound' ? g.inboundTeam : g.inboundTeam;
    const side = g.attackSide(p.team);
    if (p.team === offTeam) {
      if (p.i === g.inbounder && g.phase === 'inbound') { pad.mx = 0; pad.mz = 0; return; }
      if (g.phase === 'scored' && g.chooseInbounder(p.team) === p) {
        const spot = g.inboundSpot(p.team);
        this.moveTo(pad, spot.x, spot.z, true, 0.3);
        return;
      }
      // receiver: get open a few meters in from the baseline we inbound from
      const baseX = -side * HOOP_X;
      const tz = (p.i & 1) ? 3.2 : -3.2;
      this.moveTo(pad, baseX + side * 4.5, tz, false);
    } else {
      // defenders: get back toward own hoop, between the opponents and the basket
      const ownX = -side * HOOP_X; // hoop the opponents attack... (we defend the hoop opposite to our attack side)
      void ownX;
      const defHoop = -side * HOOP_X;
      const opp = g.opponents(p)[p.i & 1];
      const tx = opp.x + (defHoop - opp.x) * 0.35;
      const tz = opp.z * 0.7;
      this.moveTo(pad, tx, tz, Math.abs(p.x - tx) > 6);
    }
  }

  // ------------------------------------------------------------------ live play
  private live(pad: Pad) {
    const g = this.g, p = this.p, b = g.ball;
    // finishing a jump shot: hold the button until our chosen release time
    if (p.act === 'jumpshot' && p.hasBall && !p.released) {
      pad.shoot = p.actT < this.releaseAt;
      pad.mx = 0; pad.mz = 0;
      return;
    }
    if (p.act !== 'none') { pad.mx = 0; pad.mz = 0; return; }

    // scheduled jump (block / rebound)
    if (p.hasBall || g.possession === p.team && b.state === 'held') this.jumpAt = -1;
    if (this.jumpAt > 0 && g.time >= this.jumpAt) {
      this.jumpAt = -1;
      if (p.y <= 0.001) { pad.shoot = true; pad.mx = 0; pad.mz = 0; return; }
    }

    if (b.state === 'held') {
      const h = g.players[b.holder];
      if (h === p) this.handler(pad);
      else if (h.team === p.team) this.offBall(pad, h);
      else this.defend(pad, h);
    } else if (b.state === 'pass') {
      const from = g.players[b.passFrom];
      if (from.team === p.team) {
        if (b.passTo === p.i) { this.moveTo(pad, b.passTx, b.passTz, false, 0.4); }
        else this.offBall(pad, g.players[b.passTo]);
      } else {
        const to = g.players[b.passTo];
        // try to jump the passing lane
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < 1.4 && p.stealCd <= 0 && g.rng.chance(this.prof.stealRate * 0.25 * DT * 10)) { pad.pass = true; pad.passDown = true; }
        this.defend(pad, to);
      }
    } else if (b.state === 'shot') {
      this.rebound(pad, true);
    } else if (b.state === 'loose') {
      this.rebound(pad, false);
    } else {
      pad.mx = 0; pad.mz = 0;
    }
  }

  // ------------------------------------------------------------------ offence: ball handler
  private handler(pad: Pad) {
    const g = this.g, p = this.p, prof = this.prof;
    const side = g.attackSide(p.team);
    const hx = side * HOOP_X;
    const dH = Math.hypot(p.x - hx, p.z);
    const mate = g.teammate(p);
    const [o1, o2] = g.opponents(p);
    const d1 = Math.hypot(o1.x - p.x, o1.z - p.z), d2 = Math.hypot(o2.x - p.x, o2.z - p.z);
    const nd = Math.min(d1 + (o1.act === 'knockdown' ? 9 : 0), d2 + (o2.act === 'knockdown' ? 9 : 0));
    const lane = this.laneOpen(p.x, p.z, hx, 0, 1.55);
    const dunkR = g.dunkRange(p);

    if (this.lastHolder !== p.i) { this.lastHolder = p.i; this.attackRim = g.rng.chance(0.12 + p.st.dunk * 0.05 + (p.fire ? 0.3 : 0)); this.decT = 0.12 + g.rng.range(0, prof.decision); this.mode = dH > 13 ? 'advance' : 'probe'; this.holdUntil = g.time + g.rng.range(0.1, 0.5); }

    // human teammate asked us to shoot
    if (this.forceShoot) {
      this.forceShoot = false;
      this.shoot(pad, dH < dunkR && lane);
      return;
    }

    this.decT -= DT;
    if (this.decT <= 0) {
      this.decT = prof.decision * g.rng.range(0.7, 1.3);
      const sc = g.shotClock;
      const urgent = sc < 3.2 || (g.clock < 3.5 && g.clock > 0);
      const est = this.estimateJumper(p);
      const three = g.isThree(p.x, p.z, side);
      const want = (three ? 0.27 + 0.1 * prof.shotIQ : 0.32 + 0.12 * prof.shotIQ) - Math.max(0, 16 - sc) * 0.012;
      const mateOpen = this.openness(mate);
      const myOpen = nd;
      const mateOop = g.oopReady(mate, side) && mateOpen > 1.0 && Math.hypot(mate.x - p.x, mate.z - p.z) > 2.4;

      if (dH < dunkR && (lane || g.rng.chance(0.03 + p.st.power * 0.01)) && p.x * side < hx * side + 0.3 && (this.attackRim || dH < 2.5) && g.rng.chance(0.5 + p.st.dunk * 0.04)) {
        this.shoot(pad, true); return;
      }
      if (mateOop && (mate.brain!.cut || mate.human) && this.oopRolled !== mate.brain!.cutUntil) {
        this.oopRolled = mate.brain!.cutUntil;
        if (g.rng.chance(0.18 + p.st.pass * 0.025 + (mate.human ? 0.2 : 0))) { pad.pass = true; pad.passDown = true; return; }
      }
      if (urgent) {
        if (dH < dunkR + 1.5 && lane) { this.mode = 'drive'; }
        else if (dH < 8.5 || sc < 1.1 || (g.clock < 1.6 && g.clock > 0)) { this.shoot(pad, false); return; }
        else this.mode = 'drive';
      }
      if (myOpen > 1.7 && est > want && dH < 9.5 && g.rng.chance(0.55 + 0.35 * prof.shotIQ)) { this.shoot(pad, false); return; }
      if (myOpen > 1.1 && est > want + 0.12 && g.rng.chance(0.4)) { this.shoot(pad, false); return; }
      // pass if the teammate is clearly better placed or we're being hounded
      const mateBetter = mateOpen > myOpen + 1.2 && Math.hypot(mate.x - hx, mate.z) < dH - 0.5;
      // a human team-mate who is open wants the ball
      if (mate.human && mateOpen > 1.6 && Math.hypot(mate.x - hx, mate.z) < 10 && !urgent && this.passLaneOpen(p, mate) && g.rng.chance(0.22)) { pad.pass = true; pad.passDown = true; return; }
      const share = Math.max(0, Math.min(0.25, (p.stats.fga - mate.stats.fga - 3) * 0.03));
      if ((mateBetter && g.rng.chance(0.12 + p.st.pass * 0.015 + share)) || (myOpen < 0.8 && g.rng.chance(0.05)) || (mateOpen > 1.8 && g.rng.chance(share * 0.4))) {
        if (this.passLaneOpen(p, mate)) { pad.pass = true; pad.passDown = true; return; }
      }
      // choose movement mode
      if (dH > 12.5) this.mode = 'advance';
      else if ((lane || sc < 12) && (this.attackRim || sc < 14) && dH < dunkR + 5 && g.rng.chance(0.25 + p.st.dunk * 0.03)) this.mode = 'drive';
      else if (this.mode !== 'probe' || g.time > this.probeUntil) {
        this.mode = 'probe';
        this.probeUntil = g.time + g.rng.range(0.6, 1.4);
        // pick a spot in range, away from defenders
        const ang = g.rng.range(-1.25, 1.25);
        const r = p.st.shoot >= 7 ? g.rng.range(3, 7.8) : g.rng.range(1.5, 6);
        this.tx = hx - side * Math.cos(ang) * r;
        this.tz = Math.sin(ang) * r;
        this.turbo = g.rng.chance(0.35 * prof.turbo);
      }
    }

    // execute mode
    if (this.mode === 'advance') {
      const tx = hx - side * 6.5, tz = p.z * 0.6;
      this.steer(pad, tx, tz, p.turboMeter > 0.35 && g.rng.next() < 0.97 * prof.turbo);
      if (Math.hypot(p.x - hx, p.z) < 9.5) this.mode = 'probe';
    } else if (this.mode === 'drive') {
      const tx = hx - side * 0.8, tz = 0;
      this.steer(pad, tx, tz, p.turboMeter > 0.08 || p.fire);
      if (dH < dunkR - 0.3 && (lane || g.rng.chance(0.08))) {
        this.shoot(pad, true);
      } else if (!lane && dH < 3) {
        // blocked near the rim: pull up or kick out
        if (this.passLaneOpen(p, mate) && g.rng.chance(0.08)) { pad.pass = true; pad.passDown = true; }
        else if (g.rng.chance(0.06)) this.shoot(pad, false);
      }
    } else {
      this.steer(pad, this.tx, this.tz, this.turbo && p.turboMeter > 0.3);
    }
  }

  private shoot(pad: Pad, dunk: boolean) {
    const g = this.g, p = this.p;
    pad.shoot = true;
    const side = g.attackSide(p.team);
    const dH = Math.hypot(p.x - side * HOOP_X, p.z);
    if (dunk && !(dH < 2.7 && p.st.dunk < 7 && g.rng.chance(0.55))) { pad.turbo = true; }
    // pick a release time around the apex
    const err = g.rng.gauss() * this.prof.releaseSD + (p.st.shoot - 5) * 0.0;
    this.releaseAt = JS_APEX + err;
  }

  /** Move toward a target, curving around defenders in the way. */
  private steer(pad: Pad, tx: number, tz: number, turbo: boolean) {
    const g = this.g, p = this.p;
    let dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    for (const o of g.opponents(p)) {
      const ox = o.x - p.x, oz = o.z - p.z;
      const od = Math.hypot(ox, oz);
      if (od > 2.2 || od < 0.01) continue;
      const ahead = (ox * dx + oz * dz) / od;
      if (ahead < 0.3) continue;
      // sidestep perpendicular, away from the defender
      const cross = dx * oz - dz * ox;
      const s = cross > 0 ? -1 : 1;
      const w = (2.2 - od) / 2.2 * 0.9;
      const ndx = dx - dz * s * w, ndz = dz + dx * s * w;
      dx = ndx; dz = ndz;
    }
    const l = Math.hypot(dx, dz) || 1;
    const m = Math.min(1, d / 0.6);
    pad.mx = dx / l * m; pad.mz = dz / l * m;
    pad.turbo = turbo;
  }

  private laneOpen(x: number, z: number, hx: number, hz: number, w: number) {
    const g = this.g, p = this.p;
    const dx = hx - x, dz = hz - z; const L = Math.hypot(dx, dz) || 1;
    for (const o of g.opponents(p)) {
      if (o.act === 'knockdown' || o.act === 'stumble') continue;
      const ox = o.x - x, oz = o.z - z;
      const t = (ox * dx + oz * dz) / L;
      if (t < 0 || t > L + 0.5) continue;
      const perp = Math.abs(ox * dz - oz * dx) / L;
      if (perp < w) return false;
    }
    return true;
  }

  private passLaneOpen(p: SimPlayer, m: SimPlayer) {
    const g = this.g;
    const dx = m.x - p.x, dz = m.z - p.z; const L = Math.hypot(dx, dz) || 1;
    for (const o of g.opponents(p)) {
      const ox = o.x - p.x, oz = o.z - p.z;
      const t = (ox * dx + oz * dz) / L;
      if (t < 0.5 || t > L - 0.4) continue;
      const perp = Math.abs(ox * dz - oz * dx) / L;
      if (perp < 0.6) return false;
    }
    return true;
  }

  openness(q: SimPlayer) {
    const g = this.g;
    let nd = 99;
    for (const o of g.opponents(q)) {
      if (o.act === 'knockdown') continue;
      nd = Math.min(nd, Math.hypot(o.x - q.x, o.z - q.z));
    }
    return nd;
  }

  /** Rough expected make chance of a jumper from here with a good release. */
  estimateJumper(p: SimPlayer) {
    const g = this.g;
    const side = g.attackSide(p.team);
    const dist = Math.hypot(p.x - side * HOOP_X, p.z);
    const base = shotBase(dist);
    const statMul = dist > 6 ? 0.55 + 0.085 * p.st.shoot : 0.8 + 0.04 * p.st.shoot;
    let pct = base * statMul * 1.05 * (1 - 0.38 * g.contest(p, side));
    if (p.fire) pct = pct * 1.45 + 0.12;
    return pct;
  }

  // ------------------------------------------------------------------ offence: off the ball
  private offBall(pad: Pad, handler: SimPlayer) {
    const g = this.g, p = this.p, prof = this.prof;
    const side = g.attackSide(p.team);
    const hx = side * HOOP_X;
    const myDef = this.closestOpp(p);
    const defD = myDef ? Math.hypot(myDef.x - p.x, myDef.z - p.z) : 9;
    const handlerD = Math.hypot(handler.x - hx, handler.z);

    // in transition: run ahead
    if (Math.abs(p.x - hx) > 16) {
      this.moveTo(pad, hx - side * 5, p.z > 0 ? 4 : -4, p.turboMeter > 0.4 && prof.turbo > 0.5);
      return;
    }
    if (this.cut && g.time > this.cutUntil) this.cut = false;
    if (!this.cut && handlerD < 11 && g.rng.chance(DT * (0.12 + (defD > 2.5 ? 0.25 : 0) + p.st.dunk * 0.02))) {
      this.cut = true; this.cutUntil = g.time + g.rng.range(1.0, 1.8);
    }
    if (this.cut) {
      // cut hard to the rim from the weak side (sets up alley-oops)
      const tz = p.z > 0 ? 0.9 : -0.9;
      this.moveTo(pad, hx - side * 1.6, tz, p.turboMeter > 0.1 || p.fire, 0.3);
      // human holding the ball? they decide. AI handler checks oopReady.
      return;
    }
    // spot up away from the ball handler
    const spots = SPOTS;
    if (g.rng.chance(DT * 0.5) || this.spotIdx < 0) this.spotIdx = -1;
    if (this.spotIdx < 0) {
      let best = 0, bestS = -1e9;
      for (let i = 0; i < spots.length; i++) {
        const sx = hx - side * spots[i][0], sz = spots[i][1];
        const dh = Math.hypot(sx - handler.x, sz - handler.z);
        let s = Math.min(dh, 6) * 1.0;
        for (const o of g.opponents(p)) s += Math.min(3, Math.hypot(o.x - sx, o.z - sz)) * 0.6;
        if (p.st.shoot < 6 && spots[i][2]) s -= 3;
        s += g.rng.range(0, 1.5);
        if (s > bestS) { bestS = s; best = i; }
      }
      this.spotIdx = best;
    }
    const sp = spots[this.spotIdx];
    this.moveTo(pad, hx - side * sp[0], sp[1], Math.abs(p.x - (hx - side * sp[0])) > 6 && p.turboMeter > 0.5);
  }

  private closestOpp(p: SimPlayer) {
    const [a, b] = this.g.opponents(p);
    return Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b;
  }

  // ------------------------------------------------------------------ defence
  private defend(pad: Pad, ballHandler: SimPlayer) {
    const g = this.g, p = this.p, prof = this.prof;
    const side = g.attackSide(p.team);
    const defHoop = -side * HOOP_X;
    const mate = g.teammate(p);
    // assignment: whoever is closer to the ball handler takes him
    const dMe = Math.hypot(ballHandler.x - p.x, ballHandler.z - p.z);
    const dMate = Math.hypot(ballHandler.x - mate.x, ballHandler.z - mate.z) + (mate.act === 'knockdown' ? 8 : 0);
    const onBall = dMe <= dMate + 0.3 && !(mate.human && dMate < dMe + 1.5 && !p.human);
    const mark = onBall ? ballHandler : g.teammate(ballHandler);
    const markIsBall = mark === ballHandler && g.ball.holder === mark.i;

    // react to shots/dunks by anyone near
    this.watchShots(ballHandler);
    if (this.jumpAt > 0) { pad.mx = 0; pad.mz = 0; if (g.time >= this.jumpAt) { this.jumpAt = -1; pad.shoot = true; } return; }

    if (markIsBall) {
      const mx = mark.x, mz = mark.z;
      let ux = defHoop - mx, uz = -mz; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      const far = Math.abs(mx - defHoop) > 15;
      const gap = far ? prof.gap + 2 : prof.gap;
      const tx = mx + ux * gap + mark.vx * 0.12, tz = mz + uz * gap + mark.vz * 0.12;
      const d = this.moveTo(pad, tx, tz, false, 0.5);
      pad.turbo = d > 1.6 && p.turboMeter > 0.1 && g.rng.next() < prof.turbo + 0.2;
      const dist = Math.hypot(mx - p.x, mz - p.z);
      // shove a driver or a shooter
      const driving = Math.hypot(mark.x - defHoop, mark.z) < 5.5;
      if (dist < 1.25 && p.shoveCd <= 0 && p.turboMeter > 0.1) {
        const rate = prof.shoveRate * (0.5 + p.st.power / 10) * (driving ? 1.6 : 0.6);
        if (g.rng.chance(rate * DT)) { pad.turbo = true; pad.pass = true; pad.passDown = true; return; }
      }
      if (dist < 1.15 && p.stealCd <= 0) {
        const rate = prof.stealRate * (0.45 + p.st.steal / 10);
        if (g.rng.chance(rate * DT)) { pad.pass = true; pad.passDown = true; pad.turbo = false; }
      }
    } else {
      // deny / help position
      const b = g.ball;
      const mx = mark.x, mz = mark.z;
      let tx = mx + (b.x - mx) * 0.3 + (defHoop - mx) * 0.2;
      let tz = mz + (b.z - mz) * 0.3 - mz * 0.2;
      // help on a driver close to the rim
      const handlerToRim = Math.hypot(ballHandler.x - defHoop, ballHandler.z);
      if (handlerToRim < 5.5 && g.ball.holder === ballHandler.i) {
        tx = defHoop + (ballHandler.x - defHoop) * 0.45; tz = ballHandler.z * 0.45;
      }
      const d = this.moveTo(pad, tx, tz, false, 0.6);
      pad.turbo = d > 2.5 && p.turboMeter > 0.3;
      // opportunistic shove of the off-ball man (arcade!)
      const dist = Math.hypot(mx - p.x, mz - p.z);
      if (dist < 1.2 && p.shoveCd <= 0 && p.turboMeter > 0.2 && g.rng.chance(prof.shoveRate * 0.25 * DT)) {
        pad.turbo = true; pad.pass = true; pad.passDown = true;
      }
    }
  }

  /** Schedule a block jump when an opponent near us starts a shot or dunk. */
  private watchShots(h: SimPlayer) {
    const g = this.g, p = this.p, prof = this.prof;
    if (p.y > 0 || this.jumpAt > 0) return;
    for (const o of g.opponents(p)) {
      if (o.act !== 'jumpshot' && o.act !== 'layup' && o.act !== 'dunk') continue;
      const key = o.i * 1000 + Math.round((g.time - o.actT) * 60);
      if (this.watchedShot === key) continue;
      this.watchedShot = key;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      const range = o.act === 'dunk' ? 3.2 : 2.6;
      if (d > range) continue;
      // chance we even try
      const tryP = (o.act === 'dunk' ? 0.5 + p.st.block * 0.04 : 0.08 + p.st.block * 0.04) + (this.diff === 'hard' ? 0.1 : this.diff === 'easy' ? -0.15 : 0);
      if (!g.rng.chance(tryP)) continue;
      const react = prof.react * g.rng.range(0.7, 1.4);
      let ideal: number;
      const myApex = 0.48;
      if (o.act === 'jumpshot') ideal = Math.max(0, 0.5 - myApex - o.actT + 0.05);
      else if (o.act === 'layup') ideal = Math.max(0, 0.55 - myApex - o.actT);
      else ideal = Math.max(0, o.dunkSlamT - o.actT - myApex - 0.05);
      this.jumpAt = g.time + Math.max(react, ideal + g.rng.gauss() * prof.react * 0.4);
      void h;
      return;
    }
  }

  // ------------------------------------------------------------------ rebounds / loose balls
  private rebound(pad: Pad, inAir: boolean) {
    const g = this.g, p = this.p, b = g.ball;
    // predict where the ball will be reachable (~2.2 m high on the way down, or on the floor)
    const target = this.predictBall(2.4);
    const mate = g.teammate(p);
    const dMe = Math.hypot(target.x - p.x, target.z - p.z);
    const dMate = Math.hypot(target.x - mate.x, target.z - mate.z);
    let tx = target.x, tz = target.z;
    if (inAir && b.shot) {
      // crash toward the rim area
      const hx = b.shot.side * HOOP_X;
      if (!b.touchedRim) {
        const r = dMe < dMate ? 1.5 : 2.6;
        let ux = p.x - hx, uz = p.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
        tx = hx + ux * r; tz = uz * r;
      }
      // block attempt on the shot in the air if close to the shooter at release
      if (b.shot.team !== p.team && this.jumpAt < 0) {
        const s = g.players[b.shot.shooter];
        void s;
      }
    } else if (!inAir && dMe > dMate + 1.5 && !p.human) {
      // teammate will get it; position for the next play
      const side = g.attackSide(p.team);
      tx = (target.x + side * HOOP_X) * 0.5; tz = target.z * 0.5;
    }
    this.moveTo(pad, tx, tz, dMe > 2 && p.turboMeter > 0.2, 0.3);
    // jump for it when it comes down near us
    const hd = Math.hypot(b.x - p.x, b.z - p.z);
    if (p.y <= 0 && hd < 1.4 && b.vy < 1 && b.y > p.reach - 0.1 && b.y < p.reach + 1.1 && (b.touchedRim || !inAir || b.touchedBoard)) {
      if (g.rng.chance(0.25)) pad.shoot = true;
    }
  }

  private predictBall(h: number) {
    const b = this.g.ball;
    if (b.y <= h) return { x: b.x + b.vx * 0.2, z: b.z + b.vz * 0.2 };
    // time to fall to h
    const a = -0.5 * GRAVITY, bq = b.vy, c = b.y - h;
    const disc = bq * bq - 4 * a * c;
    const t = disc > 0 ? (-bq - Math.sqrt(disc)) / (2 * a) : 0.3;
    const tt = Math.min(1.5, Math.max(0, t));
    return { x: b.x + b.vx * tt, z: b.z + b.vz * tt };
  }
}

// Offensive spots relative to the attacked hoop: [distance out from hoop along x, z, isThree]
const SPOTS: [number, number, boolean][] = [
  [7.6, 0, true], [6.4, 4.2, true], [6.4, -4.2, true], [1.0, 6.9, true], [1.0, -6.9, true],
  [4.6, 2.6, false], [4.6, -2.6, false], [2.2, 3.6, false], [2.2, -3.6, false], [5.4, 0, false],
];

void RIM_Y;
