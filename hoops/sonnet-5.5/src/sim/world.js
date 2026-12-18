// The simulation world: 4 players, a ball, rules and game flow. Pure JS (no three.js, no DOM): runs headless.
import { COURT, MATCH } from '../shared/consts.js';
import { TEAMS, PLAYERS } from '../shared/teams.js';
import { DUNKS } from '../shared/dunks.js';
import { RNG } from './rng.js';
import { Player } from './player.js';
import { newBallState, stepBall, clearBallEvents } from './ballphys.js';
import { updatePlayer, heldBallPos, knockDown, startDash, startJump, clamp, angDiff } from './actions.js';
import { think } from './ai.js';

const { RIM_X, RIM_Y, HL, HW, BALL_R } = COURT;
const tmp = { x: 0, y: 0, z: 0 };

export class World {
  constructor(config = {}) {
    this.config = Object.assign({
      teams: [0, 1], humans: [], difficulty: 1, quarterSeconds: MATCH.QUARTER_SECONDS, overtimeSeconds: MATCH.OT_SECONDS,
      seed: 1, mateLevel: 1, shotClock: MATCH.SHOT_CLOCK, breakSeconds: 7, maxOvertimes: 4, film: false,
    }, config);
    this.rng = new RNG(this.config.seed);
    this.t = 0;
    this.events = [];
    this.players = [];
    for (let t = 0; t < 2; t++) {
      const team = TEAMS[this.config.teams[t]];
      for (let s = 0; s < 2; s++) {
        const pd = PLAYERS[team.players[s]];
        const p = new Player(t * 2 + s, t, s, pd);
        this.players.push(p);
      }
    }
    for (const h of this.config.humans) { const p = this.players[h.team * 2 + h.slot]; if (p) p.human = h.pad; }
    for (const p of this.players) {
      p.aiLevel = p.team === 0 && this.hasHumanOnTeam(0) || p.team === 1 && this.hasHumanOnTeam(1) ? this.config.mateLevel : this.config.difficulty;
      if (this.config.humans.length === 0) p.aiLevel = this.config.difficulty;
      if (this.config.humans.length > 0 && !this.hasHumanOnTeam(p.team)) p.aiLevel = this.config.difficulty;
      if (this.config.levels) p.aiLevel = this.config.levels[p.team];
    }
    this.ball = Object.assign(newBallState(), {
      mode: 'dead', owner: -1, passTo: -1, passT: 0, shotT: 0, lastShot: null, lob: false, fire: false, passer: -1,
      lastTouch: -1, lastTouchTeam: -1, tip: false, lastPassFrom: -1, lastPassT: -9,
    });
    // game state
    this.phase = 'pregame'; this.period = 1; this.clock = this.config.quarterSeconds; this.shotClock = null; this.shotClockOn = false;
    this.score = [0, 0]; this.periodScores = []; this.poss = -1; this.deadBall = true;
    this.pregameT = 3.4; this.tipT = 0; this.breakT = 0; this.endT = 0;
    this.actionsOn = false; this.done = false; this.winner = -1;
    this.tipWinner = -1; this.nextPoss = 0;
    this.inboundPending = null;
    this.live = false;
    this.lastScoreTeam = -1; this.possId = 0;
    this.dunkCount = 0; this.totalSeconds = 0;
    this.countdownShown = 4;
    this.fireClock = 0;
    this.slowmo = null;
    this.setupPeriod();
  }

  // Where was player p `secs` ago? (computer defenders react to this, so quick changes of direction beat them)
  lagged(p, secs, out) {
    const n = Math.min(47, Math.max(0, Math.round(secs * 60)));
    const k = (p.hi - n + 48) % 48;
    out.x = p.hx[k]; out.z = p.hz[k]; out.vx = p.hvx[k]; out.vz = p.hvz[k];
    return out;
  }

  hasHumanOnTeam(t) { return this.config.humans.some((h) => h.team === t); }
  ev(type, data) { const e = data || {}; e.type = type; e.t = this.t; this.events.push(e); return e; }
  attackSide(team) {
    const per = this.period;
    let flip;
    if (per <= 2) flip = 0; else if (per <= 4) flip = 1; else flip = per % 2 === 1 ? 0 : 1;
    // team 0 attacks +x when flip is 0
    return (team === 0 ? 1 : -1) * (flip ? -1 : 1);
  }
  hoopIdx(side) { return side > 0 ? 0 : 1; }
  setInput(idx, inp) { Object.assign(this.players[idx].input, inp); }
  periodLabel() { return this.period <= 4 ? `Q${this.period}` : this.period === 5 ? 'OT' : `${this.period - 4}OT`; }
  periodLength() { return this.period <= 4 ? this.config.quarterSeconds : this.config.overtimeSeconds; }

  // ------------------------------------------------------------------ period set-up
  setupPeriod() {
    const per = this.period;
    this.phase = 'pregame'; this.pregameT = 3.2; this.countdownShown = 4;
    this.clock = this.periodLength(); this.shotClock = null; this.shotClockOn = false; this.deadBall = true;
    this.actionsOn = false; this.live = false; this.inboundPending = null;
    const b = this.ball;
    b.mode = 'dead'; b.owner = -1; b.lastShot = null; b.scored = 0; b.fire = false; b.vx = b.vy = b.vz = 0;
    for (const p of this.players) {
      p.hasBall = false; p.st = 'free'; p.stT = 0; p.vx = p.vy = p.vz = 0; p.y = 0; p.sh = null; p.dk = null; p.air = null; p.oop = null;
      p.tipper = false; p.tipJumped = false; p.immune = 0; p.noCatch = 0; p.protectT = 0; p.celebT = 0; p.landT = 0;
      p.turbo = Math.max(p.turbo, 70); p.grip = 0; p.relT = -1; p.hit = 0;
      p.input.mx = p.input.mz = 0; p.input.turbo = p.input.shoot = false;
    }
    this.periodScores[per - 1] = [0, 0];
    const tipPeriod = per === 1 || per > 4;
    this.placeForPeriod(tipPeriod);
    this.ev('periodSetup', { period: per, label: this.periodLabel(), tip: tipPeriod });
  }

  placeForPeriod(tip) {
    const P = this.players;
    if (tip) {
      for (let t = 0; t < 2; t++) {
        const side = this.attackSide(t);
        const a = P[t * 2], c = P[t * 2 + 1];
        // jumper: the human of the team if any, else the taller one
        let jump = a.H >= c.H ? a : c;
        const hum = [a, c].find((q) => q.human >= 0);
        if (hum) jump = hum;
        const mate = jump === a ? c : a;
        jump.tipper = true;
        jump.x = -side * 0.75; jump.z = 0; jump.yaw = Math.atan2(side, 0);
        mate.x = -side * 3.6; mate.z = (t === 0 ? 1 : -1) * 3.0;
        mate.yaw = Math.atan2(-mate.x, -mate.z);
      }
      const b = this.ball;
      b.x = 0; b.y = 1.2; b.z = 0; b.mode = 'dead';
    } else {
      const t = this.nextPoss; const side = this.attackSide(t);
      const o = P[t * 2 + (P[t * 2].human >= 0 ? 0 : 1)] ; // prefer handing to the human else slot 1
      const handler = P[t * 2].human >= 0 ? P[t * 2] : (P[t * 2 + 1].human >= 0 ? P[t * 2 + 1] : P[t * 2]);
      const mate = handler === P[t * 2] ? P[t * 2 + 1] : P[t * 2];
      handler.x = -side * 1.4; handler.z = 0; handler.yaw = Math.atan2(side, 0);
      mate.x = -side * 4.2; mate.z = 3.4; mate.yaw = Math.atan2(side, 0);
      const d = 1 - t;
      P[d * 2].x = side * 0.6; P[d * 2].z = -0.3; P[d * 2].yaw = Math.atan2(-side, 0);
      P[d * 2 + 1].x = side * 3.4; P[d * 2 + 1].z = -2.8; P[d * 2 + 1].yaw = Math.atan2(-side, 0);
      this.pendingHandler = handler.idx;
      const b = this.ball; b.x = handler.x; b.y = 1; b.z = handler.z;
    }
  }

  beginLive() {
    this.actionsOn = true; this.live = true;
    this.ev('goLive', {});
    if (this.period === 1 || this.period > 4) {
      this.phase = 'tipoff'; this.tipT = 0;
      const b = this.ball;
      b.x = 0; b.y = 1.25; b.z = 0; b.vx = b.vy = b.vz = 0; b.vy = 8.0; b.mode = 'loose'; b.tip = true; b.lastShot = null;
      b.sx = 0; b.sy = 6; b.sz = 0;
      this.ev('tipoff', {});
    } else {
      this.phase = 'play'; this.deadBall = false;
      const h = this.players[this.pendingHandler];
      this.giveBall(h, false);
      this.poss = h.team; this.shotClock = this.config.shotClock; this.shotClockOn = true;
    }
  }

  // ------------------------------------------------------------------ ball ownership helpers
  giveBall(p, quiet) {
    const b = this.ball;
    for (const q of this.players) q.hasBall = false;
    const wasMode = b.mode;
    p.hasBall = true; p.holdT = 0.3;
    b.mode = 'held'; b.owner = p.idx; b.vx = b.vy = b.vz = 0; b.passTo = -1; b.tip = false; b.lob = false; b.frozen = false;
    b.fire = false; b.lastTouch = p.idx; b.lastTouchTeam = p.team;
    // rebound?
    const ls = b.lastShot;
    if (ls && ls.kind !== 'dunk' && !ls.scored && !ls.blocked && wasMode !== 'pass' && this.t - ls.t < 6) {
      this.missResolved();
      p.stats.reb++;
      this.ev('rebound', { p: p.idx, off: p.team === ls.team });
    }
    b.lastShot = null;
    if (p.team !== this.poss) {
      const prev = this.poss;
      this.poss = p.team; this.possId++; this.shotClock = this.config.shotClock; this.shotClockOn = true;
      if (prev >= 0 && wasMode !== 'dead') this.ev('possession', { team: p.team });
    } else if (ls && p.team === ls.team) {
      this.shotClock = Math.max(Math.min(this.shotClock ?? 0, 24), MATCH.SHOT_CLOCK_RESET_REBOUND); this.shotClockOn = true;
    } else if (this.shotClock == null) { this.shotClock = this.config.shotClock; this.shotClockOn = true; }
    if (wasMode !== 'dead' && !quiet) this.ev('catch', { p: p.idx });
    if (this.phase === 'tipoff') { this.phase = 'play'; this.deadBall = false; this.poss = p.team; this.shotClock = this.config.shotClock; this.shotClockOn = true; if (this.tipWinner < 0) this.tipWinner = p.team; }
    if (this.phase === 'play' && this.deadBall && !this.inboundPending) this.deadBall = false;
  }

  looseFrom(p, dx, dz, speed) {
    const b = this.ball;
    heldBallPos(this, p, tmp);
    b.x = tmp.x; b.y = Math.max(tmp.y, BALL_R); b.z = tmp.z;
    const a = this.rng.range(-0.7, 0.7);
    const c = Math.cos(a), s = Math.sin(a);
    b.vx = (dx * c - dz * s) * speed; b.vz = (dx * s + dz * c) * speed; b.vy = 2.2 + this.rng.range(0, 1.5);
    b.mode = 'loose'; b.owner = -1; b.lastShot = null; b.tip = false;
    p.hasBall = false; p.noCatch = 0.45;
    b.sx = this.rng.range(-5, 5); b.sz = this.rng.range(-5, 5);
    this.ev('loose', { p: p.idx });
  }

  afterRelease(p, isPass) {
    if (!isPass) { this.shotClockOn = false; }
  }

  // ------------------------------------------------------------------ steals and shoves
  trySteal(p) {
    const b = this.ball;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const hx = p.x + fx * 0.55, hz = p.z + fz * 0.55;
    if (b.mode === 'held') {
      const o = this.players[b.owner];
      if (o.team === p.team) return false;
      if (o.protectT > 0 || o.st === 'dunk' || o.st === 'fall') return false;
      const d = Math.hypot(b.x - hx, b.z - hz);
      const dBody = Math.hypot(o.x - p.x, o.z - p.z);
      const reach = p.a.stealR * 0.95;
      if (d > reach || dBody > reach + 0.5 || b.y > p.y + p.H * 1.3 || b.y < 0.0) return false;
      // in front?
      const ang = Math.abs(angDiff(p.yaw, Math.atan2(o.x - p.x, o.z - p.z)));
      if (ang > 1.2) return false;
      const behind = Math.abs(angDiff(o.yaw, Math.atan2(p.x - o.x, p.z - o.z))) > 1.7;
      let pr = 0.20 + 0.045 * p.pd.stats.steal - 0.035 * o.pd.stats.handle + (behind ? 0.2 : 0) + (o.speed < 0.6 ? 0.08 : 0) - (o.usingTurbo ? 0.08 : 0) + (b.y < 0.5 ? 0.12 : 0);
      if (p.human < 0) pr += [-0.1, 0, 0.07][clamp(p.aiLevel, 0, 2)];
      if (o.st === 'jshot' && !o.sh.released) pr += 0.1;
      pr = clamp(pr, 0.08, 0.72);
      if (this.rng.next() < pr) {
        const dx = (o.x - p.x), dz = (o.z - p.z), dl = Math.hypot(dx, dz) || 1;
        p.stats.stl++; o.stats.to++;
        this.ev('steal', { p: p.idx, from: o.idx });
        const keep = this.rng.next() < 0.3 + 0.05 * p.pd.stats.steal;
        this.looseFrom(o, dx / dl, dz / dl, 2.5 + this.rng.range(0, 2));
        o.noCatch = 0.5; o.hit = 0.7;
        if (o.st === 'jshot') { o.sh.released = true; o.sh.relTime = o.stT; }
        if (keep) { p.noCatch = 0; this.giveBall(p, true); }
        else p.noCatch = 0.1;
        return true;
      }
      return true; // swing connected nothing: counts as resolved
    }
    if (b.mode === 'loose' && !b.lastShot) {
      const d = Math.hypot(b.x - hx, b.z - hz);
      if (d < 0.9 && b.y < p.H * 1.2) { p.noCatch = 0; this.giveBall(p); return true; }
    }
    return false;
  }

  resolveShove(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    let best = null, bd = 9;
    for (const o of this.players) {
      if (o.team === p.team || o.st === 'fall') continue;
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      const reach = 1.55 + (o.y > 0.3 ? 0.35 : 0);
      if (d > reach) continue;
      const ang = Math.abs(angDiff(p.yaw, Math.atan2(dx, dz)));
      if (ang > 1.15) continue;
      if (Math.abs(o.y - p.y) > 1.6) continue;
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) { this.ev('shove', { p: p.idx, target: -1, hit: false }); return; }
    const o = best;
    const dx = o.x - p.x, dz = o.z - p.z, dl = Math.hypot(dx, dz) || 1;
    const sd = p.a.str - o.a.str;
    let power = 6.6 + 0.55 * sd + this.rng.range(-0.6, 1.0);
    if (o.st === 'jshot' || o.st === 'dunk' || o.st === 'layup' || o.st === 'hang' || o.y > 0.3) power += 2.2;
    power = clamp(power, 3.6, 12);
    const air = o.y > 0.3 || o.st === 'dunk' || o.st === 'hang' || o.st === 'jshot' || o.st === 'layup';
    p.stats.shv++;
    if (power >= 5.3 || air || o.hasBall) {
      knockDown(this, o, dx / dl, dz / dl, power, p);
      this.ev('shove', { p: p.idx, target: o.idx, hit: true, big: air || power > 8.5, air });
    } else {
      // stagger only
      o.vx = (dx / dl) * power; o.vz = (dz / dl) * power; o.landT = 0.45; o.hit = 1;
      this.ev('shove', { p: p.idx, target: o.idx, hit: true, big: false, air: false });
    }
    p.hit = Math.max(p.hit, 0.4);
  }

  // ------------------------------------------------------------------ scoring
  dunkScored(p, fl, power) {
    const b = this.ball;
    const side = fl.side;
    b.x = side * RIM_X - fl.dirx * 0.02; b.z = 0; b.y = RIM_Y + 0.03;
    b.vx = 0; b.vz = 0; b.vy = -5.5;
    b.mode = 'dead'; b.owner = -1; b.scored = side > 0 ? 1 : 2; b.rimHits = 0; b.boardHits = 0;
    b.lastShot = { p: p.idx, team: p.team, kind: 'dunk', pts: 2, three: false, t: this.t, side, made: true, resolved: true, scored: true, dunk: true };
    p.hasBall = false;
    p.stats.fga++; p.stats.dunks++;
    this.dunkCount++;
    const def = fl.def;
    const shatter = (def.show >= 4 && this.rng.chance(0.35)) || (p.fire && def.show >= 3 && this.rng.chance(0.5));
    this.ev('dunk', { p: p.idx, dunkId: def.id, hoop: this.hoopIdx(side), show: def.show, power, oop: !!def.oop, shatter, from: p.oop ? p.oop.from : -1 });
    this.onScore(side, p, 'dunk', 2, { dunkId: def.id, power, oop: !!def.oop });
  }

  onScore(side, shooter, kind, pts, extra = {}) {
    const team = (this.attackSide(0) === side) ? 0 : 1;
    const b = this.ball;
    const scoringPlayer = shooter;
    this.score[team] += pts;
    this.periodScores[this.period - 1][team] += pts;
    if (shooter) {
      shooter.stats.pts += pts; shooter.stats.fgm++; if (pts === 3) shooter.stats.threes++;
      shooter.streak++;
      if (!shooter.fire && shooter.streak >= (this.config.film ? 3 : 4)) this.ignite(shooter);
      shooter.celebT = kind === 'dunk' ? 1.6 : pts === 3 ? 1.3 : 0.8;
      shooter.celeb = shooter.fire && shooter.celebT > 1 ? 4 : this.rng.int(4);
      // assist
      if (this.t - b.lastPassT < 2.0 && b.lastPassFrom >= 0 && b.lastPassFrom !== shooter.idx && this.players[b.lastPassFrom].team === shooter.team) this.players[b.lastPassFrom].stats.ast++;
    }
    // the other team's fire is extinguished
    for (const q of this.players) if (q.team !== team && q.fire) { q.fire = false; q.fireT = 0; q.streak = 0; this.ev('fireOut', { p: q.idx }); }
    const swish = kind !== 'dunk' && b.rimHits === 0 && b.boardHits === 0;
    const buzzer = this.phase === 'periodEnd' || (b.lastShot && b.lastShot.buzzer);
    this.ev('score', {
      team, pts, p: shooter ? shooter.idx : -1, kind, swish, buzzer: !!buzzer, score: [this.score[0], this.score[1]],
      streak: shooter ? shooter.streak : 0, fire: shooter ? shooter.fire : false, quality: b.lastShot ? b.lastShot.quality : null,
      ...extra,
    });
    if (b.lastShot) { b.lastShot.scored = true; b.lastShot.resolved = true; }
    this.lastScoreTeam = team;
    this.shotClockOn = false;
    // sudden death (after the allowed overtimes): the first basket that breaks the tie ends the match
    if (this.period > 4 + this.config.maxOvertimes && this.score[0] !== this.score[1]) this.clock = Math.min(this.clock, 0.01);
    if (this.phase === 'play' || this.phase === 'tipoff') {
      this.deadBall = true;
      const delay = kind === 'dunk' ? 1.5 : 1.15;
      const sx = side * (HL + 0.7), sz = this.rng.sign() * 3.6;
      this.inboundPending = { team: 1 - team, t: delay, x: sx, z: sz };
    }
    b.mode = 'dead';
  }

  ignite(p) {
    p.fire = true; p.fireT = 0; p.turbo = 100;
    this.ev('fire', { p: p.idx });
  }

  missResolved() {
    // a shot is definitively a miss (once): reset the shooter's streak and tell everyone
    const b = this.ball; const ls = b.lastShot;
    if (ls && !ls.scored && !ls.missEmitted) {
      ls.missEmitted = true;
      const p = this.players[ls.p];
      p.streak = 0;
      this.ev('miss', { p: ls.p, kind: ls.kind, quality: ls.quality, style: ls.style, contest: ls.contest, chance: ls.chance, blocked: ls.blocked, dist: ls.dist });
    }
  }

  // ------------------------------------------------------------------ inbound
  startInbound(team, x, z) {
    // closest player of `team` to the spot goes there with the ball
    const P = this.players;
    const cand = [P[team * 2], P[team * 2 + 1]];
    cand.sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z));
    let who = cand[0];
    if (who.st === 'fall' && cand[1].st !== 'fall') who = cand[1];
    for (const q of P) q.hasBall = false;
    who.hasBall = false;
    who.dashing = true;
    startDash(this, who, x, z);
    this.inboundWho = who.idx;
    this.deadBall = true;
    const b = this.ball; b.mode = 'dead'; b.frozen = true; b.x = x; b.y = BALL_R; b.z = z; b.vx = b.vy = b.vz = 0;
    this.ev('inbound', { team, p: who.idx });
  }

  dashArrived(p) {
    const b = this.ball;
    this.deadBall = false; this.inboundWho = -1; p.dashing = false;
    p.noCatch = 0;
    this.giveBall(p, true);
    // face the court
    p.yaw = Math.atan2(-Math.sign(p.x), 0);
    p.protectT = 1.1;
    this.poss = p.team; this.shotClock = this.config.shotClock; this.shotClockOn = true;
    if (this.phase !== 'play') this.phase = 'play';
  }

  turnoverTo(team, x, z, why) {
    const b = this.ball;
    this.ev(why || 'turnover', { team: 1 - team });
    for (const q of this.players) { q.hasBall = false; }
    b.mode = 'dead'; b.vx = b.vy = b.vz = 0; b.owner = -1; b.lastShot = null;
    this.shotClockOn = false; this.shotClock = null;
    const sx = clamp(x, -HL + 1.5, HL - 1.5), sz = (z >= 0 ? 1 : -1) * (HW + 0.5);
    this.inboundPending = { team, t: 0.5, x: sx, z: sz };
    this.deadBall = true;
  }

  // ------------------------------------------------------------------ step
  step(dt) {
    if (this.phase === 'final') return;
    this.t += dt;
    const P = this.players, b = this.ball;
    // -------- phase machine (non-physical phases)
    if (this.phase === 'pregame') {
      this.pregameT -= dt;
      const n = Math.ceil(this.pregameT);
      if (n < this.countdownShown && n >= 1 && n <= 3) { this.countdownShown = n; this.ev('countdown', { n }); }
      if (this.pregameT <= 0) { this.countdownShown = 0; this.ev('countdown', { n: 0 }); this.beginLive(); }
    } else if (this.phase === 'break') {
      this.breakT -= dt;
      if (this.breakT <= 0) this.nextPeriod();
    }

    const active = this.phase === 'tipoff' || this.phase === 'play' || this.phase === 'periodEnd';
    if (this.phase === 'tipoff') this.tipT += dt;
    // -------- AI + players
    for (const p of P) {
      if (p.human < 0 && (active || this.phase === 'pregame')) think(this, p, dt);
      if (this.phase === 'break' || this.phase === 'pregame' || (this.phase === 'tipoff' && p.tipper && !p.tipJumped)) { p.input.mx = p.input.mz = 0; p.input.turbo = false; }
      updatePlayer(this, p, dt);
      const k = p.hi = (p.hi + 1) % 48; p.hx[k] = p.x; p.hz[k] = p.z; p.hvx[k] = p.vx; p.hvz[k] = p.vz;
    }
    if (active || this.phase === 'pregame' || this.phase === 'break') { this.separatePlayers(); this.avoidStanchions(); }
    // -------- ball
    this.updateBall(dt);
    if (active) this.interactBall(dt);
    // -------- timers / rules
    if (active) this.rules(dt);
    // fire countdown
    for (const p of P) if (p.fire) { p.fireT += dt; if (p.fireT > 45) { p.fire = false; p.streak = 0; this.ev('fireOut', { p: p.idx }); } }
  }

  // the hoop supports (pad + pole behind each baseline) are solid for players
  avoidStanchions() {
    for (const p of this.players) {
      if (p.st === 'dash' || p.st === 'hang' || p.y > 1.6) continue;
      const ax = Math.abs(p.x);
      if (ax < 12.0) continue;
      const r = 0.35;
      const hx0 = 12.5 - r, hx1 = 13.5 + r, hz = 0.78 + r;
      if (ax > hx0 && ax < hx1 && Math.abs(p.z) < hz) {
        // push out through the nearest face
        const dxIn = ax - hx0, dxOut = hx1 - ax, dz = hz - Math.abs(p.z);
        if (dz < Math.min(dxIn, dxOut)) p.z = (p.z >= 0 ? 1 : -1) * hz;
        else if (dxIn < dxOut) p.x = Math.sign(p.x) * hx0;
        else p.x = Math.sign(p.x) * hx1;
      }
    }
  }

  separatePlayers() {
    const P = this.players;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const a = P[i], c = P[j];
      if (a.st === 'dunk' || a.st === 'hang' || a.st === 'dash' || a.st === 'oopRun' || c.st === 'dunk' || c.st === 'hang' || c.st === 'dash' || c.st === 'oopRun') continue;
      if (Math.abs(a.y - c.y) > 0.9) continue;
      const ra = a.st === 'fall' ? 0.3 : a.a.radius, rc = c.st === 'fall' ? 0.3 : c.a.radius;
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), m = ra + rc;
      if (d < m && d > 1e-5) {
        const pen = m - d, nx = dx / d, nz = dz / d;
        const wa = c.a.mass / (a.a.mass + c.a.mass), wc = 1 - wa;
        a.x -= nx * pen * wa; a.z -= nz * pen * wa; c.x += nx * pen * wc; c.z += nz * pen * wc;
        // dampen closing speed
        const rv = (c.vx - a.vx) * nx + (c.vz - a.vz) * nz;
        if (rv < 0) { const k = -rv * 0.5; a.vx -= nx * k * wa * 2; a.vz -= nz * k * wa * 2; c.vx += nx * k * wc * 2; c.vz += nz * k * wc * 2; }
      }
    }
  }

  // ------------------------------------------------------------------ ball
  updateBall(dt) {
    const b = this.ball;
    if (b.mode === 'held') {
      const p = this.players[b.owner];
      heldBallPos(this, p, tmp);
      b.x = tmp.x; b.y = tmp.y; b.z = tmp.z; b.vx = p.vx; b.vz = p.vz; b.vy = 0;
      b.sx = p.vz * 2; b.sz = -p.vx * 2;
      return;
    }
    if (b.frozen) return;
    clearBallEvents(b);
    const hadScored = b.scored;
    stepBall(b, dt);
    // events
    if (b.evRim > 0.4) {
      this.ev('rim', { strength: clamp(b.evRim / 7, 0.1, 1), hoop: b.x > 0 ? 0 : 1 });
      if (b.mode === 'shot') { b.mode = 'loose'; }
    }
    if (b.evBoard > 0.5) {
      this.ev('board', { strength: clamp(b.evBoard / 8, 0.1, 1), hoop: b.x > 0 ? 0 : 1 });
      if (b.mode === 'shot') b.mode = 'loose';
    }
    if (b.evFloor > 1.0) {
      this.ev('bounce', { strength: clamp(b.evFloor / 8, 0.1, 1) });
      if (b.mode === 'shot') { this.missResolved(); b.mode = 'loose'; } else if (b.mode === 'pass') b.mode = 'loose';
    }
    if (b.scored && !hadScored) {
      const ls = b.lastShot;
      const side = b.scored === 1 ? 1 : -1;
      if (b.mode !== 'dead') {
        const shooter = ls && ls.p >= 0 ? this.players[ls.p] : null;
        const pts = ls ? ls.pts : 2;
        this.ev('swishNet', { hoop: b.scored - 1, strength: clamp(b.evScore / 8, 0.1, 1), swish: b.rimHits === 0 && b.boardHits === 0 });
        this.onScore(side, shooter, ls ? ls.kind : 'shot', pts);
      }
    }
    if (b.mode === 'pass' && b.evFloor > 0.5) b.mode = 'loose';
  }

  // ------------------------------------------------------------------ ball <-> player interaction
  interactBall(dt) {
    const b = this.ball;
    if (b.mode === 'held' || b.mode === 'dead') return;
    const P = this.players;
    b.shotT += dt; b.passT += dt;
    if (b.tip && this.tipT > 1.1) b.tip = false;
    const ls = b.lastShot;
    // ---- block / goaltend on a shot in flight
    if ((b.mode === 'shot') && ls && !b.scored) {
      const rimx = ls.side * RIM_X;
      const hrim = Math.hypot(b.x - rimx, b.z);
      const descending = b.vy < 0;
      const inCyl = descending && b.y > RIM_Y + 0.03 && hrim < 0.75 && b.rimHits === 0 && b.boardHits === 0;
      for (const p of P) {
        if (p.idx === ls.p || p.st === 'fall' || p.y < 0.1 || p.st === 'dunk') continue;
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        const hx = p.x + fx * 0.22, hy = p.y + p.a.reach + 0.22, hz = p.z + fz * 0.22;
        const d = Math.hypot(b.x - hx, b.y - hy, b.z - hz);
        if (d > p.a.blockR + BALL_R) continue;
        if (inCyl) {
          if (p.team !== ls.team) this.goaltend(p, ls, false);
          else this.goaltend(p, ls, true);
          return;
        }
        if (p.team === ls.team || p.blockTried === ls.t) continue;
        p.blockTried = ls.t;
        const pr = clamp(0.55 + 0.045 * p.pd.stats.block + (b.vy > 0 ? 0.15 : -0.1) - (p.human < 0 ? [0.12, 0, -0.06][clamp(p.aiLevel, 0, 2)] : 0), 0.25, 0.95);
        if (this.rng.next() < pr) { this.block(p, ls); return; }
      }
    }
    // ---- passes
    if (b.mode === 'pass') {
      const tgt = P[b.passTo];
      if (!b.lob && tgt) {
        // gentle homing so passes find the receiver
        const dx = tgt.x + tgt.vx * 0.05 - b.x, dz = tgt.z + tgt.vz * 0.05 - b.z;
        const d = Math.hypot(dx, dz);
        const sp = Math.max(8, Math.hypot(b.vx, b.vz));
        if (d > 0.5 && b.passT < 1.2) {
          const Tl = Math.max(0.06, d / sp);
          const ty = tgt.y + tgt.H * 0.65;
          const nvx = dx / Tl, nvz = dz / Tl, nvy = (ty - b.y + 0.5 * 15 * Tl * Tl) / Tl;
          const k = Math.min(1, dt * 7);
          b.vx += (nvx - b.vx) * k; b.vz += (nvz - b.vz) * k; b.vy += (nvy - b.vy) * k;
        }
      }
      for (const p of P) {
        if (p.st === 'fall' || p.st === 'dash') continue;
        const dh = Math.hypot(b.x - p.x, b.z - p.z);
        if (p.idx === b.passTo) {
          const grounded = p.y < 0.1;
          const reachY = grounded ? p.H * 1.35 : p.y + p.a.reach + 0.45;
          const rc = p.st === 'dunk' ? 99 : 1.0;
          if (p.st !== 'dunk' && dh < rc && b.y < reachY && b.y > p.y - 0.1 && p.noCatch <= 0) {
            b.lastPassFrom = b.passer; b.lastPassT = this.t;
            this.giveBall(p);
            return;
          }
        } else if (p.team !== P[b.passTo].team && p.noCatch <= 0) {
          // interception
          const reachY = p.y < 0.1 ? p.H * 1.25 : p.y + p.a.reach + 0.3;
          if (dh < 0.62 && b.y < reachY && b.y > p.y && p.intTried !== b.passId) {
            p.intTried = b.passId;
            const pr = clamp(0.10 + 0.03 * p.pd.stats.steal + (p.human < 0 ? [-0.08, 0, 0.06][clamp(p.aiLevel, 0, 2)] : 0), 0.08, 0.7);
            if (this.rng.next() < pr) {
              p.stats.stl++; const src = P[b.passer]; if (src) src.stats.to++;
              this.ev('steal', { p: p.idx, from: b.passer, intercept: true });
              this.giveBall(p, true);
              return;
            } else if (this.rng.next() < 0.5) {
              // deflection
              b.vx *= 0.4; b.vz *= 0.4; b.vy = 2.5; b.mode = 'loose';
              this.ev('deflect', { p: p.idx });
            }
          }
        }
      }
      if (b.passT > 3) b.mode = 'loose';
      return;
    }
    // ---- tip-off contacts
    if (this.phase === 'tipoff' && b.tip) {
      let best = null, bd = 9;
      for (const p of P) {
        if (!p.tipper || p.st !== 'air') continue;
        const hy = p.y + p.a.reach + 0.3;
        const d = Math.hypot(b.x - p.x, b.y - hy, b.z - p.z);
        if (d < 1.05 && (d + this.rng.range(0, 0.12) - p.pd.stats.jump * 0.02) < bd) { bd = d + this.rng.range(0, 0.12) - p.pd.stats.jump * 0.02; best = p; }
      }
      if (best) {
        const mate = P[best.team * 2 + (1 - best.slot)];
        const dx = mate.x - b.x, dz = mate.z - b.z, dl = Math.hypot(dx, dz) || 1;
        b.vx = (dx / dl) * 8.5; b.vz = (dz / dl) * 8.5; b.vy = 2.0; b.tip = false; b.lastTouch = best.idx;
        this.ev('tip', { p: best.idx });
        best.noCatch = 0.5;
        return;
      }
    }
    // ---- a ball nobody can get (rolled into a corner behind a hoop...) is put back in play
    if (b.mode === 'loose' && Math.hypot(b.vx, b.vz) < 0.4 && b.y < 0.3) {
      b.stuckT = (b.stuckT || 0) + dt;
      if (b.stuckT > 4) { b.stuckT = 0; b.x = clamp(b.x, -10.8, 10.8); b.z = clamp(b.z, -5.8, 5.8); b.y = 0.6; b.vy = 2; }
    } else b.stuckT = 0;
    // ---- loose ball pickups
    if (b.mode === 'loose' || b.mode === 'shot') {
      if (b.mode === 'shot') return;
      let best = null, bs = -9;
      const sp = Math.hypot(b.vx, b.vy, b.vz);
      for (const p of P) {
        if (p.noCatch > 0 || p.st === 'fall' || p.st === 'dunk' || p.st === 'hang' || p.st === 'dash' || p.st === 'oopRun') continue;
        if (this.phase === 'tipoff' && b.tip) continue;
        const dh = Math.hypot(b.x - p.x, b.z - p.z);
        const air = p.y > 0.12;
        const rc = air ? 0.85 : 0.62 + p.a.radius * 0.25;
        if (dh > rc) continue;
        const lo = air ? p.y + 0.5 : p.y, hi = air ? p.y + p.a.reach + 0.45 : p.y + p.H * 1.1;
        if (b.y < lo || b.y > hi) continue;
        if (sp > 12) continue;
        const sc = this.rng.next() * 0.8 + (air ? p.pd.stats.rebound * 0.12 : 0) + p.pd.stats.handle * 0.03 + (1 - dh / rc) * 0.5;
        if (sc > bs) { bs = sc; best = p; }
      }
      if (best) this.giveBall(best);
    }
  }

  block(p, ls) {
    const b = this.ball;
    ls.blocked = true; ls.resolved = true; ls.missEmitted = true;
    p.stats.blk++;
    const shooter = this.players[ls.p];
    shooter.streak = 0;
    // swat: away from the rim, toward the sideline, and down
    const rimx = ls.side * RIM_X;
    let dx = b.x - rimx, dz = b.z + this.rng.range(-0.6, 0.6); const dl = Math.hypot(dx, dz) || 1;
    dx /= dl; dz /= dl;
    const sp = 7 + this.rng.range(0, 4);
    b.vx = dx * sp; b.vz = dz * sp; b.vy = -2 + this.rng.range(-1, 1);
    b.mode = 'loose'; b.sx = this.rng.range(-8, 8); b.sz = this.rng.range(-8, 8);
    p.hit = 1; shooter.hit = Math.max(shooter.hit, 0.6);
    p.noCatch = 0.3;
    this.ev('block', { p: p.idx, shooter: ls.p, x: b.x, y: b.y, z: b.z });
    this.ev('miss', { p: ls.p, kind: ls.kind, quality: ls.quality, blocked: true, dist: ls.dist });
    this.shotClockOn = true;
  }

  goaltend(p, ls, offense) {
    const b = this.ball;
    ls.resolved = true;
    this.ev('goaltend', { p: p.idx, offense, shooter: ls.p });
    if (!offense) {
      // basket counts
      const shooter = this.players[ls.p];
      b.x = ls.side * RIM_X; b.z = 0; b.y = RIM_Y + 0.05; b.vx = b.vz = 0; b.vy = -3;
      b.scored = ls.side > 0 ? 1 : 2; b.rimHits = 0; b.boardHits = 0;
      this.ev('swishNet', { hoop: b.scored - 1, strength: 0.5, swish: true });
      this.onScore(ls.side, shooter, ls.kind, ls.pts, { goaltend: true });
    } else {
      b.mode = 'dead'; b.vx = b.vz = 0; b.vy = -1;
      this.players[ls.p].streak = 0;
      this.turnoverTo(1 - ls.team, b.x, b.z, 'turnover');
    }
  }

  // ------------------------------------------------------------------ clocks, violations, period flow
  rules(dt) {
    const b = this.ball;
    if (this.phase === 'play' || this.phase === 'tipoff') {
      // inbound scheduling
      if (this.inboundPending) {
        this.inboundPending.t -= dt;
        if (this.inboundPending.t <= 0) { const ip = this.inboundPending; this.inboundPending = null; this.startInbound(ip.team, ip.x, ip.z); }
      }
    }
    if (this.phase === 'play' && !this.deadBall) {
      this.clock -= dt; this.totalSeconds += dt;
      if (this.shotClockOn && this.shotClock != null) {
        this.shotClock -= dt;
        if (this.shotClock <= 0) {
          this.shotClock = 0;
          // violation unless a shot is in the air (handled by shotClockOn=false) or the ball is dead
          if (b.mode === 'held' || b.mode === 'pass') {
            const p = this.players[b.mode === 'held' ? b.owner : b.passTo];
            this.ev('shotclock', { team: this.poss });
            this.turnoverTo(1 - this.poss, p.x, p.z, 'turnover');
          } else if (b.mode === 'loose') {
            this.shotClockOn = false;
          }
        }
      }
      if (this.clock <= 0) {
        this.clock = 0;
        this.beginPeriodEnd();
      }
    } else if (this.phase === 'tipoff') {
      this.totalSeconds += dt;
    }
    if (this.phase === 'periodEnd') {
      this.endT -= dt;
      const shooting = b.mode === 'shot' || (b.mode === 'loose' && b.lastShot && !b.lastShot.resolved && this.t - b.lastShot.t < 3.2);
      const shooter = this.players.some((p) => (p.st === 'jshot' && p.sh && !p.sh.released) || (p.st === 'layup' && p.sh && !p.sh.released) || (p.st === 'dunk' && p.dk && !p.dk.slammed));
      if (this.endT <= 0 || (!shooting && !shooter && this.endT < 2.3)) this.finishPeriod();
    }
  }

  beginPeriodEnd() {
    this.phase = 'periodEnd'; this.endT = 2.8; this.shotClockOn = false; this.shotClock = null; this.actionsOn = false;
    this.ev('buzzer', { period: this.period });
  }

  finishPeriod() {
    const per = this.period;
    const tied = this.score[0] === this.score[1];
    const lastReg = per >= 4;
    const ot = per - 4;
    this.ev('periodEnd', { period: per, label: this.periodLabel(), score: [this.score[0], this.score[1]] });
    if (lastReg && (!tied || ot >= this.config.maxOvertimes + 2)) {
      if (tied) this.score[0] += 1; // hard guarantee of a result (never reached in normal play)
      this.phase = 'final'; this.done = true; this.live = false; this.actionsOn = false;
      this.winner = this.score[0] > this.score[1] ? 0 : 1;
      this.ev('final', { score: [this.score[0], this.score[1]], winner: this.winner });
      return;
    }
    this.phase = 'break'; this.live = false; this.actionsOn = false;
    this.breakT = per === 2 ? this.config.breakSeconds + 3 : this.config.breakSeconds;
    if (lastReg && tied) { this.breakT = 4; this.ev('overtimeNext', {}); }
    this.ev('breakStart', { period: per, seconds: this.breakT });
    for (const p of this.players) { p.input.mx = p.input.mz = 0; p.input.turbo = p.input.shoot = false; p.hasBall = false; }
    const b = this.ball; b.mode = 'dead'; b.owner = -1; b.vx = b.vy = b.vz = 0;
    if (!lastReg || (lastReg && tied)) {
      // alternate possession: who got the tip gives the next quarter to the other team
      if (per === 1) this.nextPoss = this.tipWinner === 0 ? 1 : 0;
      else if (per === 2) this.nextPoss = this.tipWinner === 0 ? 0 : 1;
      else if (per === 3) this.nextPoss = this.tipWinner === 0 ? 1 : 0;
    }
  }

  skipBreak() { if (this.phase === 'break' && this.breakT > 0.6) this.breakT = 0.6; }

  nextPeriod() {
    this.period++;
    this.setupPeriod();
    this.ev('periodStart', { period: this.period, label: this.periodLabel() });
  }

  startMatch() {
    this.ev('periodStart', { period: 1, label: 'Q1' });
  }

  // ------------------------------------------------------------------ snapshot for renderers
  snapshot(out) {
    if (!out) {
      out = { time: 0, players: [], ball: {} };
      for (let i = 0; i < 4; i++) out.players.push({});
    }
    out.time = this.t;
    for (let i = 0; i < 4; i++) {
      const p = this.players[i], o = out.players[i];
      o.team = p.team; o.slot = p.slot; o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = p.yaw; o.vx = p.vx; o.vy = p.vy; o.vz = p.vz;
      o.speed = p.speed; o.anim = p.anim; o.animT = p.animT; o.animDur = p.animDur; o.phase = p.phase; o.dunkId = p.dunkId;
      o.relT = p.relT; o.stance = p.stance; o.ballMode = p.ballMode; o.bx = p.bx; o.by = p.by; o.bz = p.bz;
      o.grip = p.grip; o.gx = p.gx; o.gy = p.gy; o.gz = p.gz; o.fallDir = p.fallDir; o.celeb = p.celeb;
      o.dribble = p.dribPh; o.turbo = p.turbo / 100; o.usingTurbo = p.usingTurbo; o.fire = p.fire; o.hit = p.hit; o.human = p.human; o.lean = p.lean;
      o.hasBall = p.hasBall;
    }
    const b = this.ball, ob = out.ball;
    ob.x = b.x; ob.y = b.y; ob.z = b.z; ob.sx = b.sx; ob.sy = b.sy; ob.sz = b.sz; ob.mode = b.mode; ob.owner = b.owner;
    ob.fire = !!(b.fire && (b.mode === 'shot' || b.mode === 'loose' || b.mode === 'pass')) || (b.mode === 'held' && this.players[b.owner] && this.players[b.owner].fire);
    ob.speed = Math.hypot(b.vx, b.vy, b.vz);
    return out;
  }
}
