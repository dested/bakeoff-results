// RIMSHAKERS match simulation. Pure logic, fixed 60 Hz tick, fully deterministic for a seed.
// The renderer reads state from here; it never writes to it (except human pads).

import {
  BALL_R, BOARD_BOTTOM, BOARD_HALF_W, BOARD_THICK, BOARD_TOP, BOARD_X, COURT_HALF_L, COURT_HALF_W, DT, GRAVITY,
  HANG_DUR, HOOP_X, JS_AIR, JS_APEX, JS_GATHER, KNOCKDOWN_DUR, LAYUP_DUR, OT_SECONDS, PASS_DUR, QUARTER_SECONDS,
  RIM_R, RIM_TUBE, RIM_Y, SHOT_CLOCK, SHOVE_DUR, STEAL_DUR, STUMBLE_DUR, THREE_CORNER_Z, THREE_R, CELEBRATE_DUR,
} from './constants';
import { Rng } from './rng';
import type { ActName, DunkType, PlayerDef, PlayerRenderState, Stats, TeamDef } from './types';
import { AiBrain, Difficulty } from './ai';

export type Phase = 'pregame' | 'tipoff' | 'live' | 'scored' | 'inbound' | 'periodEnd' | 'break' | 'final';

export interface Pad {
  mx: number; mz: number;   // desired move direction in world x/z (length <= 1)
  turbo: boolean;
  shoot: boolean; pass: boolean;          // held
  shootDown: boolean; shootUp: boolean; passDown: boolean; // edges (latched until consumed by a tick)
}
export function emptyPad(): Pad {
  return { mx: 0, mz: 0, turbo: false, shoot: false, pass: false, shootDown: false, shootUp: false, passDown: false };
}

export type ShotKind = 'jumper' | 'three' | 'layup' | 'dunk' | 'tip';
export type ReleaseGrade = 'perfect' | 'good' | 'early' | 'late' | 'way-early' | 'way-late';

export type GameEvent =
  | { t: 'score'; team: number; player: number; pts: number; kind: ShotKind; dunk: DunkType | null; swish: boolean; buzzer: boolean; fire: boolean; oop: boolean; goaltend: boolean; lucky: boolean; assist: number }
  | { t: 'shot'; player: number; kind: ShotKind; grade: ReleaseGrade | null; contested: number; pct: number; dist: number; fire: boolean }
  | { t: 'rim'; side: number; strength: number }
  | { t: 'board'; side: number; strength: number }
  | { t: 'floor'; strength: number; x: number; z: number }
  | { t: 'net'; side: number; strength: number }
  | { t: 'miss'; player: number; airball: boolean; kind: ShotKind; why: string; side: number }
  | { t: 'block'; player: number; victim: number; dunk: boolean }
  | { t: 'goaltend'; player: number }
  | { t: 'steal'; player: number; victim: number }
  | { t: 'swipe'; player: number }
  | { t: 'shove'; player: number; victim: number; knockdown: boolean; hadBall: boolean }
  | { t: 'pass'; player: number; to: number; oop: boolean }
  | { t: 'catch'; player: number }
  | { t: 'intercept'; player: number; victim: number }
  | { t: 'dunkStart'; player: number; dunk: DunkType }
  | { t: 'slam'; player: number; dunk: DunkType; side: number }
  | { t: 'jump'; player: number }
  | { t: 'land'; player: number; hard: boolean }
  | { t: 'rebound'; player: number; offensive: boolean }
  | { t: 'warm'; player: number }
  | { t: 'fireOn'; player: number }
  | { t: 'fireOff'; player: number }
  | { t: 'shotClock'; team: number }
  | { t: 'periodEnd'; period: number }
  | { t: 'buzzer' }
  | { t: 'tipoff' }
  | { t: 'tipWon'; team: number }
  | { t: 'final'; winner: number }
  | { t: 'leadChange'; team: number }
  | { t: 'squeak'; player: number }
  | { t: 'turbo'; player: number }
  | { t: 'phase'; phase: Phase };

export interface HumanSlot { player: number; pad: Pad; }

export interface MatchConfig {
  seed: number;
  home: TeamDef;
  away: TeamDef;
  humans?: HumanSlot[];
  difficulty?: [Difficulty, Difficulty]; // AI skill for home/away team
  quarterSeconds?: number;
  pregameSeconds?: number;
  breakSeconds?: number;
}

export interface PlayerStatLine { pts: number; fgm: number; fga: number; tpm: number; tpa: number; dunks: number; blocks: number; steals: number; reb: number; ast: number; shoves: number; }

export class SimPlayer implements PlayerRenderState {
  i: number; team: number; def: PlayerDef; st: Stats;
  h: number; reach: number; radius: number;
  x = 0; y = 0; z = 0; vx = 0; vz = 0; vy = 0; facing = 0;
  act: ActName = 'none'; actT = 0; actDur = 0;
  dunk: DunkType | null = null; dunkSlamT = 0;
  hasBall = false; dribbling = true; defending = false; turbo = false; fire = false;
  released = false; releaseT = 0;
  lookX = 0; lookZ = 0; hoopX = 0; fallDirX = 1; fallDirZ = 0;
  // sim-only
  turboMeter = 1;
  heat = 0; fireBaskets = 0;
  stealCd = 0; shoveCd = 0; actCd = 0; noCatchT = 0;
  airborne = false;
  dk: { sx: number; sz: number; ex: number; ez: number; peak: number; slamY: number; side: number; caught: boolean; blocked: boolean } | null = null;
  layup: { sx: number; sz: number; ex: number; ez: number; make: boolean; done: boolean } | null = null;
  actionDone = false;   // one-shot check inside the current action (steal/shove/pass)
  human: Pad | null = null;
  brain: AiBrain | null = null;
  pad: Pad = emptyPad();
  prevShoot = false; prevPass = false;
  stats: PlayerStatLine = { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, dunks: 0, blocks: 0, steals: 0, reb: 0, ast: 0, shoves: 0 };
  blockTried = -1; // id of the shot this player already tried to block
  tapRelease = false;
  celebrateQueued = false;
  shotPct = 0; shotGrade: ReleaseGrade | null = null;

  constructor(i: number, team: number, def: PlayerDef) {
    this.i = i; this.team = team; this.def = def; this.st = def.stats;
    this.h = def.look.height;
    this.reach = this.h * 1.33;
    this.radius = 0.34 + def.look.build * 0.1;
  }
  get speedMax() { return 5.3 + 0.24 * this.st.speed; }
}

export interface ShotInfo {
  id: number; shooter: number; team: number; pts: number; kind: ShotKind; side: number;
  make: boolean; fire: boolean; buzzer: boolean; airball: boolean; assist: number; oop: boolean;
  why?: string; // planned miss reason, for on-screen feedback
}

export class Ball {
  x = 0; y = 1; z = 0; vx = 0; vy = 0; vz = 0;
  state: 'held' | 'pass' | 'shot' | 'loose' | 'dead' = 'dead';
  holder = -1;
  lastTouch = -1; lastTeam = -1;
  shot: ShotInfo | null = null;
  touchedRim = false; touchedBoard = false; touchedFloor = false;
  // pass
  passFrom = -1; passTo = -1; passT = 0; passDur = 0; passSx = 0; passSy = 0; passSz = 0; passArc = 0; oop = false;
  passTx = 0; passTy = 0; passTz = 0;
  noGrabT = 0;
  netT = 0; netSide = 0; // time since passing through a net (for net drag)
  spin = 0;
}

let shotIdCounter = 1;

export class Game {
  cfg: MatchConfig;
  rng: Rng;
  tick = 0;
  time = 0;                // seconds simulated
  teams: TeamDef[];
  score: [number, number] = [0, 0];
  quarterScores: [number, number][] = [];
  players: SimPlayer[] = [];
  ball = new Ball();
  phase: Phase = 'pregame';
  phaseT = 0;
  quarter = 1;
  clock: number;
  shotClock = SHOT_CLOCK;
  possession = -1;          // team with the ball (or that last had it)
  events: GameEvent[] = [];
  done = false;
  winner = -1;
  dunks = 0;
  quarterSeconds: number;
  tipWinner = -1;
  tipResolved = false;
  inboundTeam = -1;
  inbounder = -1;
  lastScorerTeam = -1;
  leader = -1;
  lastShot: ShotInfo | null = null;
  suddenDeath = false;
  buzzerSounded = false;
  periodEndPending = false;
  lastAssistCandidate = -1; lastAssistT = 0;
  highlight = 0;           // running excitement value (for crowd), not used for rules
  nextInboundZ: number | null = null;
  clockPlayed = 0;          // game-clock seconds elapsed over the whole match
  nextInbounder = [-1, -1];

  constructor(cfg: MatchConfig) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed);
    this.teams = [cfg.home, cfg.away];
    this.quarterSeconds = cfg.quarterSeconds ?? QUARTER_SECONDS;
    this.clock = this.quarterSeconds;
    const diff = cfg.difficulty ?? ['medium', 'medium'];
    for (let t = 0; t < 2; t++) {
      for (let k = 0; k < 2; k++) {
        const p = new SimPlayer(t * 2 + k, t, this.teams[t].players[k]);
        this.players.push(p);
      }
    }
    for (const p of this.players) {
      const h = cfg.humans?.find(s => s.player === p.i);
      if (h) p.human = h.pad;
      p.brain = new AiBrain(this, p, diff[p.team]);
    }
    this.quarterScores.push([0, 0]);
    this.placeForPregame();
    this.setPhase('pregame');
  }

  // ---------------------------------------------------------------- helpers
  /** -1..1: positive when this team trails (mild arcade comeback help). */
  catchup(team: number): number {
    const d = this.score[1 - team] - this.score[team];
    const late = this.quarter >= 3 ? 1 : 0.6;
    return Math.max(-1, Math.min(1, d / 10)) * late;
  }
  attackSide(team: number): number {
    const firstHalf = this.quarter <= 2;
    const s = team === 0 ? 1 : -1;
    return firstHalf ? s : -s;
  }
  emit(e: GameEvent) { this.events.push(e); }
  teammate(p: SimPlayer): SimPlayer { return this.players[p.i ^ 1]; }
  opponents(p: SimPlayer): [SimPlayer, SimPlayer] { const b = p.team === 0 ? 2 : 0; return [this.players[b], this.players[b + 1]]; }
  holder(): SimPlayer | null { return this.ball.holder >= 0 ? this.players[this.ball.holder] : null; }
  distToHoop(p: { x: number; z: number }, side: number) { return Math.hypot(p.x - side * HOOP_X, p.z); }
  isThree(x: number, z: number, side: number): boolean {
    const hx = side * HOOP_X;
    if (Math.abs(z) >= THREE_CORNER_Z) {
      // corner: three if beyond the straight line portion (x within ~4.3 m of baseline)
      const fromBase = COURT_HALF_L - Math.abs(x);
      if (fromBase < 4.27 && Math.sign(x) === side) return true;
    }
    return Math.hypot(x - hx, z) >= THREE_R;
  }
  get periodLabel(): string {
    if (this.quarter <= 4) return ['1ST', '2ND', '3RD', '4TH'][this.quarter - 1];
    return this.quarter === 5 ? 'OT' : `${this.quarter - 4}OT`;
  }

  private setPhase(ph: Phase) {
    this.phase = ph; this.phaseT = 0;
    this.emit({ t: 'phase', phase: ph });
  }

  // ---------------------------------------------------------------- placement
  private placeForPregame() {
    for (const p of this.players) {
      const s = this.attackSide(p.team);
      p.x = -s * (2.5 + (p.i & 1) * 2.2);
      p.z = (p.i & 1) ? 2.2 : -2.2;
      p.vx = p.vz = 0; p.y = 0; p.vy = 0;
      p.facing = s > 0 ? 0 : Math.PI;
      this.resetAct(p);
    }
    this.ball.state = 'dead'; this.ball.holder = -1;
    this.ball.x = 0; this.ball.y = BALL_R; this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
  }

  /** Index of the jumper for a team at tip-off: the better leaper/taller player. */
  jumperOf(team: number): SimPlayer {
    const a = this.players[team * 2], b = this.players[team * 2 + 1];
    const sa = a.h * 10 + a.st.block, sb = b.h * 10 + b.st.block;
    return sb > sa ? b : a;
  }

  private placeForTipoff() {
    for (let t = 0; t < 2; t++) {
      const s = this.attackSide(t);
      const j = this.jumperOf(t);
      const o = this.teammate(j);
      j.x = -s * 0.55; j.z = 0; j.facing = s > 0 ? 0 : Math.PI;
      o.x = -s * 3.2; o.z = t === 0 ? 2.8 : -2.8; o.facing = s > 0 ? 0 : Math.PI;
    }
    for (const p of this.players) { p.vx = p.vz = 0; p.y = 0; p.vy = 0; this.resetAct(p); }
    const b = this.ball;
    b.state = 'dead'; b.holder = -1; b.x = 0; b.y = 1.6; b.z = 0; b.vx = b.vy = b.vz = 0;
    b.shot = null;
  }

  private resetAct(p: SimPlayer) {
    p.act = 'none'; p.actT = 0; p.actDur = 0; p.dunk = null; p.dk = null; p.layup = null;
    p.released = false; p.airborne = p.y > 0.001; p.actionDone = false;
  }

  private startAct(p: SimPlayer, act: ActName, dur: number) {
    p.act = act; p.actT = 0; p.actDur = dur; p.released = false; p.releaseT = 0; p.actionDone = false; p.tapRelease = false;
  }

  /** Human matches only: skip the pre-game intro or a quarter break. */
  skipDeadTime(): boolean {
    if ((this.phase === 'pregame' || this.phase === 'break') && this.phaseT > 0.6) { this.phaseT = 999; return true; }
    return false;
  }

  // ---------------------------------------------------------------- main tick
  step() {
    this.tick++;
    this.time += DT;
    this.phaseT += DT;

    switch (this.phase) {
      case 'pregame':
        if (this.phaseT >= (this.cfg.pregameSeconds ?? 4.5)) this.beginTipoff();
        break;
      case 'tipoff': this.tipoffTick(); break;
      case 'live': this.liveClock(); break;
      case 'scored':
        this.liveClock();
        if (this.phase === 'scored' && this.phaseT >= 1.15) this.beginInbound(this.inboundTeam);
        break;
      case 'inbound':
        this.liveClock();
        break;
      case 'periodEnd':
        if (this.phaseT >= 2.2) this.endPeriod();
        break;
      case 'break':
        if (this.phaseT >= (this.cfg.breakSeconds ?? 5)) this.startNextPeriod();
        break;
      case 'final':
        break;
    }

    // inputs
    for (const p of this.players) this.readPad(p);
    // act on inputs
    if (this.phase === 'live' || this.phase === 'inbound' || this.phase === 'tipoff' || this.phase === 'scored') {
      for (const p of this.players) this.control(p);
    }
    for (const p of this.players) this.updatePlayer(p);
    this.separatePlayers();
    this.updateBall();
    this.updateLooks();
  }

  private liveClock() {
    if (this.periodEndPending) {
      // waiting for a shot in the air to resolve
      if (this.ball.state !== 'shot' && !this.anyDunkInProgress()) { this.periodEndPending = false; this.beginPeriodEnd(); }
      return;
    }
    this.clock -= DT;
    this.clockPlayed += DT + Math.min(0, this.clock); // never count time past the buzzer
    if (this.phase === 'live' && this.possession >= 0 && this.ball.state !== 'dead') {
      if (this.ball.state !== 'shot') this.shotClock -= DT;
      if (this.shotClock <= 0 && this.clock > 0) {
        const h = this.holder();
        const shooting = this.ball.state === 'shot' || (h !== null && (h.act === 'dunk' || h.act === 'layup' || (h.act === 'jumpshot' && !h.released)));
        if (!shooting) {
          this.shotClock = 0;
          this.emit({ t: 'shotClock', team: this.possession });
          this.turnover(1 - this.possession);
          return;
        }
      }
    }
    if (this.clock <= 0) {
      this.clock = 0;
      if (!this.buzzerSounded) { this.buzzerSounded = true; this.emit({ t: 'buzzer' }); }
      if (this.ball.state === 'shot' || this.anyDunkInProgress()) {
        if (this.ball.shot) this.ball.shot.buzzer = true;
        this.periodEndPending = true;
      } else this.beginPeriodEnd();
    }
  }

  private anyDunkInProgress() {
    for (const p of this.players) if (p.act === 'dunk' && p.dk && !p.dk.blocked && p.hasBall) return true;
    for (const p of this.players) if (p.act === 'layup' && !p.released && p.hasBall) return true;
    return false;
  }

  private beginPeriodEnd() {
    this.setPhase('periodEnd');
    this.emit({ t: 'periodEnd', period: this.quarter });
    const b = this.ball;
    if (b.state === 'held') { /* keep in hands */ } else if (b.state !== 'dead') b.state = 'loose';
    for (const p of this.players) { if (p.act !== 'knockdown' && p.y <= 0) this.resetAct(p); }
  }

  private endPeriod() {
    const tied = this.score[0] === this.score[1];
    if (this.quarter >= 4 && !tied) { this.finish(); return; }
    this.setPhase('break');
  }

  private finish() {
    this.done = true;
    this.winner = this.score[0] > this.score[1] ? 0 : 1;
    this.setPhase('final');
    this.emit({ t: 'final', winner: this.winner });
    const b = this.ball; b.state = 'dead'; b.holder = -1;
  }

  private startNextPeriod() {
    this.quarter++;
    this.quarterScores.push([0, 0]);
    this.clock = this.quarter <= 4 ? this.quarterSeconds : Math.max(20, this.quarterSeconds * (OT_SECONDS / QUARTER_SECONDS));
    if (this.quarter >= 8) this.suddenDeath = true; // after 3 overtimes: next basket wins
    this.buzzerSounded = false;
    this.shotClock = SHOT_CLOCK;
    for (const p of this.players) { p.turboMeter = 1; p.y = 0; p.vy = 0; this.resetAct(p); }
    if (this.quarter >= 5) { this.beginTipoff(); return; }
    // alternating possession: loser of the opening tip gets Q2 and Q3, winner gets Q4.
    const t = this.quarter === 4 ? this.tipWinner : 1 - this.tipWinner;
    this.beginInbound(t, true);
  }

  // ---------------------------------------------------------------- tip-off
  private beginTipoff() {
    this.tipWinner = this.quarter <= 1 ? -1 : this.tipWinner;
    this.tipResolved = false;
    this.placeForTipoff();
    this.setPhase('tipoff');
    this.possession = -1;
  }
  private tipoffTick() {
    const b = this.ball;
    const T0 = 1.2;
    if (this.phaseT < T0) { b.x = 0; b.z = 0; b.y = 1.6; return; }
    if (b.state === 'dead' && b.holder < 0 && this.phaseT < T0 + 0.05) {
      b.state = 'loose'; b.vx = 0; b.vz = 0; b.vy = 7.2; b.y = 1.7; b.noGrabT = 1.6;
      this.emit({ t: 'tipoff' });
    }
    // the jumpers' AI/humans jump (handled in control). Resolve the tap when the ball falls through ~3.3 m.
    if (b.state === 'loose' && b.vy < 0 && b.y < 3.35 && !this.tipResolved) {
      this.tipResolved = true;
      const j0 = this.jumperOf(0), j1 = this.jumperOf(1);
      const reachAt = (p: SimPlayer) => (p.act === 'tipoff' ? p.y : 0) + p.reach + (p.act === 'tipoff' ? 0.1 : -0.4);
      const r0 = reachAt(j0) + j0.st.block * 0.03 + this.rng.range(0, 0.35);
      const r1 = reachAt(j1) + j1.st.block * 0.03 + this.rng.range(0, 0.35);
      const w = r0 >= r1 ? 0 : 1;
      if (this.quarter <= 1) this.tipWinner = w;
      const jw = w === 0 ? j0 : j1;
      const recv = this.teammate(jw);
      this.emit({ t: 'tipWon', team: w });
      this.launchPass(jw, recv, false, true);
      this.setPhase('live');
      this.shotClock = SHOT_CLOCK;
    }
    if (this.phaseT > T0 + 3 && this.phase === 'tipoff') {
      // safety: nobody tipped, give it to team 0
      if (this.tipWinner < 0) this.tipWinner = 0;
      this.setPhase('live');
    }
  }

  // ---------------------------------------------------------------- inbound
  private beginInbound(team: number, newPeriod = false) {
    this.inboundTeam = team;
    const side = this.attackSide(team);
    // the inbounding team takes it from under the hoop it defends
    const baseX = -side * (COURT_HALF_L + 0.35);
    const inb = this.chooseInbounder(team);
    this.nextInbounder[team] = -1;
    const rec = this.teammate(inb);
    this.inbounder = inb.i;
    for (const p of [inb, rec]) { this.resetAct(p); p.y = 0; p.vy = 0; p.vx = p.vz = 0; }
    inb.x = baseX; inb.z = this.nextInboundZ !== null ? this.nextInboundZ : (this.rng.chance(0.5) ? 1 : -1) * this.rng.range(1.2, 2.4);
    this.nextInboundZ = null;
    inb.facing = side > 0 ? 0 : Math.PI;
    if (newPeriod) {
      rec.x = -side * (COURT_HALF_L - 4.5); rec.z = inb.z > 0 ? -3 : 3;
      for (const d of this.opponents(inb)) { this.resetAct(d); d.x = -side * (COURT_HALF_L - 6 - (d.i & 1) * 2); d.z = (d.i & 1) ? 2.5 : -2.5; d.vx = d.vz = 0; d.y = 0; }
    }
    this.startAct(inb, 'inbound', 2.0);
    const b = this.ball;
    b.state = 'held'; b.holder = inb.i; b.shot = null; b.lastTeam = team; b.lastTouch = inb.i;
    b.touchedRim = b.touchedBoard = b.touchedFloor = false;
    this.possession = team;
    this.shotClock = SHOT_CLOCK;
    this.setPhase('inbound');
  }

  chooseInbounder(team: number): SimPlayer {
    const a = this.players[team * 2], c = this.players[team * 2 + 1];
    if (this.nextInbounder[team] < 0) {
      // the player with fewer shots tends to get the ball (inbounder passes to them)
      const bias = (a.stats.fga - c.stats.fga) * 0.05;
      this.nextInbounder[team] = this.rng.chance(0.5 + Math.max(-0.3, Math.min(0.3, bias))) ? a.i : c.i;
    }
    let inb = this.players[this.nextInbounder[team]];
    if (inb.human && !this.teammate(inb).human) inb = this.teammate(inb);
    return inb;
  }
  /** Where the next inbound happens (so players can walk there during the celebration). */
  inboundSpot(team: number): { x: number; z: number } {
    const side = this.attackSide(team);
    if (this.nextInboundZ === null) this.nextInboundZ = (this.rng.chance(0.5) ? 1 : -1) * this.rng.range(1.2, 2.4);
    return { x: -side * (COURT_HALF_L + 0.35), z: this.nextInboundZ };
  }

  private inboundPass() {
    const inb = this.players[this.inbounder];
    const rec = this.teammate(inb);
    this.launchPass(inb, rec, false);
    this.setPhase('live');
  }

  // ---------------------------------------------------------------- turnovers / scoring
  private turnover(toTeam: number) {
    // give the ball to toTeam via inbound from their defensive baseline
    this.beginInbound(toTeam);
  }

  private registerScore(shot: ShotInfo | null, side: number, swish: boolean, goaltend = false) {
    const b = this.ball;
    // which team scores: the team attacking this side
    const team = this.attackSide(0) === side ? 0 : 1;
    let pts = 2;
    let kind: ShotKind = 'tip';
    let shooter = b.lastTouch >= 0 ? b.lastTouch : this.players[team * 2].i;
    let dunk: DunkType | null = null;
    let fire = false, buzzer = false, oop = false, assist = -1;
    let lucky = false;
    if (shot && shot.side === side && shot.team === team) {
      pts = shot.pts; kind = shot.kind; shooter = shot.shooter; fire = shot.fire; buzzer = shot.buzzer; oop = shot.oop; assist = shot.assist;
      if (kind === 'dunk') dunk = this.players[shooter].dunk;
      lucky = !shot.make;
    } else if (this.players[shooter].team !== team) {
      shooter = this.players[team * 2].i; // own-goal tip: credit someone on the scoring team
    }
    if (this.periodEndPending || this.clock <= 0) buzzer = buzzer || (shot?.buzzer ?? false);
    const sp = this.players[shooter];
    this.score[team] += pts;
    this.quarterScores[this.quarterScores.length - 1][team] += pts;
    sp.stats.pts += pts; sp.stats.fgm++;
    if (pts === 3) sp.stats.tpm++;
    if (kind === 'dunk') { sp.stats.dunks++; this.dunks++; }
    if (assist >= 0 && assist !== shooter) this.players[assist].stats.ast++;

    // heat / fire
    for (const o of this.opponents(sp)) {
      o.heat = 0;
      if (o.fire) { o.fire = false; this.emit({ t: 'fireOff', player: o.i }); }
    }
    sp.heat++;
    let fireOn = false;
    if (sp.fire) {
      sp.fireBaskets++;
      if (sp.fireBaskets >= 4) { sp.fire = false; sp.heat = 0; this.emit({ t: 'fireOff', player: sp.i }); }
    } else if (sp.heat >= 3) { sp.fire = true; sp.fireBaskets = 0; fireOn = true; }

    this.emit({ t: 'score', team, player: shooter, pts, kind, dunk, swish, buzzer, fire, oop, goaltend, lucky, assist });
    if (kind === 'dunk' || pts === 3 || buzzer) sp.celebrateQueued = true;
    if (fireOn) this.emit({ t: 'fireOn', player: sp.i });
    else if (sp.heat === 2 && !sp.fire) this.emit({ t: 'warm', player: sp.i });

    const newLeader = this.score[0] > this.score[1] ? 0 : this.score[1] > this.score[0] ? 1 : -1;
    if (newLeader >= 0 && this.leader >= 0 && newLeader !== this.leader) this.emit({ t: 'leadChange', team: newLeader });
    if (newLeader >= 0) this.leader = newLeader;

    this.lastScorerTeam = team;
    b.shot = null;
    if (this.suddenDeath) { this.finish(); return; }
    if (this.periodEndPending || this.clock <= 0) {
      this.periodEndPending = false;
      this.beginPeriodEnd();
      return;
    }
    this.inboundTeam = 1 - team;
    this.possession = 1 - team;
    this.inboundSpot(1 - team);
    this.setPhase('scored');
  }

  // ---------------------------------------------------------------- input
  private readPad(p: SimPlayer) {
    let pad: Pad;
    if (p.human) {
      pad = p.pad;
      const src = p.human;
      pad.mx = src.mx; pad.mz = src.mz; pad.turbo = src.turbo; pad.shoot = src.shoot; pad.pass = src.pass;
      pad.shootDown = src.shootDown; pad.shootUp = src.shootUp; pad.passDown = src.passDown;
      src.shootDown = false; src.shootUp = false; src.passDown = false;
    } else {
      pad = p.pad;
      p.brain!.think(pad);
    }
  }

  /** Human presses on behalf of the CPU teammate holding the ball. */
  private teammateCommand(p: SimPlayer) {
    const mate = this.teammate(p);
    if (!mate.hasBall || mate.human || mate.act !== 'none') return;
    if (p.pad.passDown) {
      this.tryPass(mate, p);
    } else if (p.pad.shootDown) {
      // alley-oop request if cutting to the rim, else the teammate shoots
      const side = this.attackSide(p.team);
      if (this.oopReady(p, side)) this.tryPass(mate, p);
      else mate.brain!.forceShoot = true;
    }
  }

  oopReady(r: SimPlayer, side: number): boolean {
    if (r.act !== 'none' || r.y > 0.01) return false;
    const d = this.distToHoop(r, side);
    if (d > 5.2 || d < 0.9) return false;
    // must be on the court side of the hoop
    if ((side * HOOP_X - r.x) * side < 0.2) return false;
    // and moving toward the rim
    const tx = side * HOOP_X - r.x, tz = -r.z;
    const vt = (r.vx * tx + r.vz * tz) / d;
    return vt > 2.2;
  }

  private control(p: SimPlayer) {
    const pad = p.pad;
    const live = this.phase === 'live';
    // movement intent is applied in updatePlayer; here we start actions
    if (this.phase === 'tipoff') {
      if (pad.shootDown && p.act === 'none' && p === this.jumperOf(p.team)) {
        this.startAct(p, 'tipoff', 1.0); p.vy = 4.9; p.airborne = true; this.emit({ t: 'jump', player: p.i });
      }
      return;
    }
    if (this.phase === 'inbound') {
      if (p.i === this.inbounder && p.hasBall) {
        const auto = p.human ? 1.6 : 0.75;
        if ((pad.passDown && this.phaseT > 0.25) || this.phaseT > auto) this.inboundPass();
      }
      return;
    }
    if (this.phase === 'scored') return;
    if (!live) return;

    // releasing a jump shot
    if (p.act === 'jumpshot' && !p.released && p.hasBall && (pad.shootUp || !pad.shoot)) {
      if (p.actT < JS_GATHER * 0.85 && p.human) p.tapRelease = true; // quick tap: auto release a bit late
      else if (!p.tapRelease) this.releaseJumpShot(p);
    }
    if (p.act !== 'none' || p.actCd > 0) { return; }

    const b = this.ball;
    if (p.hasBall) {
      if (pad.shootDown) { this.startShot(p); return; }
      if (pad.passDown) { this.tryPass(p, this.teammate(p)); return; }
      return;
    }
    const mate = this.teammate(p);
    if (mate.hasBall) {
      if (p.human) this.teammateCommand(p);
      return;
    }
    // defence or loose ball
    if (pad.passDown) {
      if (pad.turbo && p.turboMeter > 0.05 && p.shoveCd <= 0) this.startShove(p);
      else if (p.stealCd <= 0) this.startSteal(p);
      return;
    }
    if (pad.shootDown && p.y <= 0.001) {
      const ballHigh = (b.state === 'loose' || b.state === 'shot') && Math.hypot(b.x - p.x, b.z - p.z) < 3;
      this.startAct(p, ballHigh ? 'rebound' : 'block', ballHigh ? 0.9 : 1.0);
      p.vy = ballHigh ? 4.5 : 4.8 + p.st.block * 0.05; p.airborne = true;
      p.vx *= 0.5; p.vz *= 0.5;
      this.emit({ t: 'jump', player: p.i });
    }
  }

  // ---------------------------------------------------------------- actions
  dunkRange(p: SimPlayer) { return 2.4 + p.st.dunk * 0.42 + (p.fire ? 1.0 : 0); }

  private startShot(p: SimPlayer) {
    const side = this.attackSide(p.team);
    const d = this.distToHoop(p, side);
    const towardHoop = ((side * HOOP_X - p.x) * p.vx + (0 - p.z) * p.vz) / Math.max(0.01, d);
    const onCourtSide = (side * HOOP_X - p.x) * side > -0.3;
    if (p.pad.turbo && d < this.dunkRange(p) && onCourtSide && d > 0.6) { this.startDunk(p, d, side); return; }
    if (d < 2.8 && onCourtSide) {
      if (p.st.dunk >= 7 && d < 2.2 && d > 0.6) { this.startDunk(p, d, side); return; }
      if (towardHoop > 1.0 || d < 1.8) { this.startLayup(p, side); return; }
    }
    // jump shot
    this.startAct(p, 'jumpshot', JS_GATHER + JS_AIR);
    p.dribbling = false;
    p.vx *= 0.25; p.vz *= 0.25;
    p.facing = Math.atan2(-p.z, side * HOOP_X - p.x);
    p.stats.fga++;
  }

  private chooseDunk(p: SimPlayer, d: number): DunkType {
    const r = this.rng;
    const fancy = p.st.dunk >= 8 || p.fire;
    if (d > 5.6 && (p.st.dunk >= 9 || p.fire)) return r.pick(['rocket', 'rocket', 'flip'] as DunkType[]);
    if (d > 4.3) return fancy ? r.pick(['windmill', 'spin360', 'flip', 'tomahawk', 'betweenlegs'] as DunkType[]) : r.pick(['tomahawk', 'twohand', 'windmill'] as DunkType[]);
    if (d > 2.6) return fancy ? r.pick(['windmill', 'spin360', 'doublepump', 'betweenlegs', 'reverse', 'tomahawk'] as DunkType[]) : r.pick(['tomahawk', 'twohand', 'doublepump', 'reverse'] as DunkType[]);
    return r.pick(['twohand', 'tomahawk', 'reverse', 'twohand'] as DunkType[]);
  }

  private startDunk(p: SimPlayer, d: number, side: number, type?: DunkType) {
    const dt = type ?? this.chooseDunk(p, d);
    const hx = side * HOOP_X;
    // slam point: 0.32 m in front of the rim centre along the approach direction
    let ax = p.x - hx, az = p.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    if (ax * side > -0.2) { ax = -side; az = 0; }
    const off = dt === 'reverse' ? -0.05 : 0.3;
    const ex = hx + ax * off, ez = az * off;
    const slamY = RIM_Y + 0.22 - p.reach;
    const extra: Record<DunkType, number> = { twohand: 0, tomahawk: 0.06, windmill: 0.12, spin360: 0.16, reverse: 0.08, doublepump: 0.24, betweenlegs: 0.2, flip: 0.3, rocket: 0.18, oop: 0 };
    const slamT = 0.5 + d * 0.085 + extra[dt];
    const peak = Math.max(slamY + 0.25, slamY + 0.35 + d * 0.11 + (dt === 'flip' ? 0.6 : dt === 'rocket' ? 0.2 : 0.25));
    this.startAct(p, 'dunk', slamT + 0.08);
    p.dunk = dt; p.dunkSlamT = slamT;
    p.dk = { sx: p.x, sz: p.z, ex, ez, peak, slamY, side, caught: true, blocked: false };
    p.facing = dt === 'reverse' ? Math.atan2(p.z - 0, p.x - hx) : Math.atan2(-p.z, hx - p.x);
    p.airborne = true; p.dribbling = false;
    p.stats.fga++;
    for (const o of this.opponents(p)) o.blockTried = -1;
    this.emit({ t: 'dunkStart', player: p.i, dunk: dt });
    // the dunk is a "shot" for buzzer purposes
    this.ball.shot = { id: shotIdCounter++, shooter: p.i, team: p.team, pts: 2, kind: 'dunk', side, make: true, fire: p.fire, buzzer: false, airball: false, assist: this.recentAssist(p), oop: false };
  }

  private startLayup(p: SimPlayer, side: number) {
    const hx = side * HOOP_X;
    let ax = p.x - hx, az = p.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    if (ax * side > -0.15) { ax = -side; az = Math.sign(p.z || 1) * 0.3; }
    const dist = Math.min(al, 1.2);
    this.startAct(p, 'layup', LAYUP_DUR);
    p.layup = { sx: p.x, sz: p.z, ex: hx + ax * Math.max(0.55, dist * 0.6), ez: az * Math.max(0.55, dist * 0.6), make: false, done: false };
    p.facing = Math.atan2(-p.z, hx - p.x);
    p.dribbling = false;
    p.stats.fga++;
    // decide make now (contest at takeoff)
    const c = this.contest(p, side);
    let pct = (0.8 - c * 0.45 + (p.st.dunk - 5) * 0.01 + (p.fire ? 0.15 : 0)) * (1 + this.catchup(p.team) * 0.15);
    pct = Math.min(0.95, Math.max(0.15, pct));
    p.layup.make = this.rng.chance(pct);
    p.shotPct = pct;
    this.emit({ t: 'shot', player: p.i, kind: 'layup', grade: null, contested: c, pct, dist: al, fire: p.fire });
  }

  private recentAssist(p: SimPlayer): number {
    if (this.lastAssistCandidate >= 0 && this.players[this.lastAssistCandidate].team === p.team && this.time - this.lastAssistT < 4 && this.lastAssistCandidate !== p.i) return this.lastAssistCandidate;
    return -1;
  }

  /** 0..1 how contested a shooter is. */
  contest(p: SimPlayer, side: number): number {
    let c = 0;
    for (const o of this.opponents(p)) {
      if (o.act === 'knockdown') continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      let ci = Math.max(0, 1 - d / 2.6);
      // defender must be roughly between shooter and hoop, or very close
      const tx = side * HOOP_X - p.x, tz = -p.z; const tl = Math.hypot(tx, tz) || 1;
      const ahead = ((o.x - p.x) * tx + (o.z - p.z) * tz) / tl;
      if (ahead < -0.3 && d > 0.9) ci *= 0.4;
      if ((o.act === 'block' || o.act === 'rebound') && o.y > 0.1) ci *= 1.45;
      c = Math.max(c, ci);
    }
    return Math.min(1, c);
  }

  private releaseJumpShot(p: SimPlayer) {
    const side = this.attackSide(p.team);
    p.released = true; p.releaseT = p.actT;
    const t = p.actT;
    const err = t - JS_APEX;
    const ae = Math.abs(err);
    let grade: ReleaseGrade;
    let tm: number;
    if (ae <= 0.045) { grade = 'perfect'; tm = 1.2; }
    else if (ae <= 0.095) { grade = 'good'; tm = 1.05; }
    else if (ae <= 0.17) { grade = err < 0 ? 'early' : 'late'; tm = 0.8; }
    else { grade = err < 0 ? 'way-early' : 'way-late'; tm = 0.45; }
    const sx = p.x + Math.cos(p.facing) * 0.18, sz = p.z + Math.sin(p.facing) * 0.18;
    const sy = p.y + p.h * 1.2;
    const dist = Math.hypot(sx - side * HOOP_X, sz);
    const three = this.isThree(p.x, p.z, side);
    if (three) p.stats.tpa++;
    const base = shotBase(dist);
    const statMul = dist > 6 ? 0.55 + 0.085 * p.st.shoot : 0.8 + 0.04 * p.st.shoot;
    const c = this.contest(p, side);
    let pct = base * statMul * tm * (1 - 0.38 * c);
    if (p.fire) pct = pct * 1.45 + 0.12;
    if (this.clock <= 0) pct *= 0.85;
    pct *= 1 + this.catchup(p.team) * 0.2;
    pct = Math.min(0.95, Math.max(0.01, pct));
    const make = this.rng.chance(pct);
    p.shotPct = pct; p.shotGrade = grade;
    const shot: ShotInfo = { id: shotIdCounter++, shooter: p.i, team: p.team, pts: three ? 3 : 2, kind: three ? 'three' : 'jumper', side, make, fire: p.fire, buzzer: false, airball: false, assist: this.recentAssist(p), oop: false };
    this.emit({ t: 'shot', player: p.i, kind: shot.kind, grade, contested: c, pct, dist, fire: p.fire });
    this.launchShot(p, sx, sy, sz, shot, grade, c);
  }

  private launchShot(p: SimPlayer, sx: number, sy: number, sz: number, shot: ShotInfo, grade: ReleaseGrade | null, contest: number) {
    const b = this.ball;
    const side = shot.side;
    const hx = side * HOOP_X;
    let ux = hx - sx, uz = -sz; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const wx = -uz, wz = ux;
    let ax = hx, az = 0, ay = RIM_Y;
    const r = this.rng;
    if (shot.make) {
      const o = r.range(0, 0.05), a = r.range(0, Math.PI * 2);
      ax += Math.cos(a) * o; az += Math.sin(a) * o;
    } else {
      // miss mode follows the reason
      let mode: 'short' | 'long' | 'side' | 'air';
      if ((grade as string) === 'way-early' || (ul > 9 && r.chance(0.35)) || (contest > 0.85 && r.chance(0.25))) mode = 'air';
      else if (grade === 'early' || grade === 'way-early') mode = r.chance(0.75) ? 'short' : 'side';
      else if (grade === 'late' || grade === 'way-late') mode = r.chance(0.75) ? 'long' : 'side';
      else if (contest > 0.4) mode = r.chance(0.5) ? 'side' : r.chance(0.5) ? 'short' : 'long';
      else mode = r.pick(['short', 'long', 'side'] as const);
      shot.why = mode === 'air' ? 'AIR BALL' : mode === 'short' ? (grade === 'early' || grade === 'way-early' ? 'SHORT · EARLY RELEASE' : 'SHORT') : mode === 'long' ? (grade === 'late' || grade === 'way-late' ? 'LONG · LATE RELEASE' : 'LONG') : (contest > 0.4 ? 'OFF LINE · CONTESTED' : 'OFF LINE');
      if (mode === 'air') { const s = r.range(0.55, 1.0); ax -= ux * s; az -= uz * s; ax += wx * r.range(-0.4, 0.4); az += wz * r.range(-0.4, 0.4); shot.airball = true; }
      else if (mode === 'short') { const s = r.range(0.2, 0.3); ax -= ux * s; az -= uz * s; ax += wx * r.range(-0.08, 0.08); az += wz * r.range(-0.08, 0.08); }
      else if (mode === 'long') { const s = r.range(0.2, 0.3); ax += ux * s; az += uz * s; ax += wx * r.range(-0.08, 0.08); az += wz * r.range(-0.08, 0.08); }
      else { const s = r.range(0.2, 0.28) * (r.chance(0.5) ? 1 : -1); ax += wx * s; az += wz * s; ax += ux * r.range(-0.08, 0.1); az += uz * r.range(-0.08, 0.1); }
    }
    // arc: apex height above the higher of release / rim
    const hd = Math.hypot(ax - sx, az - sz);
    const H = Math.max(sy, ay) + 0.75 + hd * 0.13;
    const vy0 = Math.sqrt(2 * GRAVITY * (H - sy));
    const t1 = vy0 / GRAVITY;
    const t2 = Math.sqrt(2 * (H - ay) / GRAVITY);
    const T = t1 + t2;
    b.state = 'shot'; b.holder = -1; p.hasBall = false;
    b.x = sx; b.y = sy; b.z = sz;
    b.vx = (ax - sx) / T; b.vz = (az - sz) / T; b.vy = vy0;
    b.shot = shot; this.lastShot = shot;
    b.touchedRim = b.touchedBoard = b.touchedFloor = false;
    b.lastTouch = p.i; b.lastTeam = p.team;
    b.noGrabT = 0.25;
    b.spin = -8;
    for (const q of this.players) q.blockTried = -1;
    if (p.fire) this.emit({ t: 'turbo', player: p.i });
  }

  private tryPass(p: SimPlayer, to: SimPlayer) {
    if (!p.hasBall || to.act === 'knockdown') return;
    const side = this.attackSide(p.team);
    const oop = this.phase === 'live' && this.oopReady(to, side) && to.y <= 0.01 && Math.hypot(p.x - to.x, p.z - to.z) > 2.2 && to.st.dunk >= 4 && (!!p.human || !!to.human || this.rng.chance(0.45));
    this.startAct(p, 'pass', PASS_DUR);
    p.facing = Math.atan2(to.z - p.z, to.x - p.x);
    this.launchPass(p, to, oop);
  }

  private launchPass(p: SimPlayer, to: SimPlayer, oop: boolean, tip = false) {
    const b = this.ball;
    b.state = 'pass'; b.holder = -1; p.hasBall = false;
    b.passFrom = p.i; b.passTo = to.i; b.passT = 0; b.oop = oop;
    b.passSx = tip ? b.x : p.x + Math.cos(p.facing) * 0.35;
    b.passSy = tip ? b.y : p.y + p.h * 0.62;
    b.passSz = tip ? b.z : p.z + Math.sin(p.facing) * 0.35;
    b.lastTouch = p.i; b.lastTeam = p.team;
    b.shot = null;
    if (!tip && this.phase === 'live') { this.lastAssistCandidate = p.i; this.lastAssistT = this.time; }
    const side = this.attackSide(p.team);
    if (oop) {
      // lob to a point above the rim; the receiver jumps to meet it
      const hx = side * HOOP_X;
      let ax = to.x - hx, az = to.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
      if (ax * side > -0.2) { ax = -side; az = 0; }
      b.passTx = hx + ax * 0.45; b.passTz = az * 0.45; b.passTy = RIM_Y + 0.35;
      const d = Math.hypot(b.passTx - b.passSx, b.passTz - b.passSz);
      b.passDur = 0.55 + d * 0.045;
      b.passArc = 1.2 + d * 0.06;
      // receiver begins the oop dunk now so the catch happens at the top
      this.startOop(to, side, b.passDur, b.passTx, b.passTz);
    } else {
      const lead = 0.25;
      b.passTx = to.x + to.vx * lead; b.passTz = to.z + to.vz * lead; b.passTy = to.y + to.h * 0.62;
      const d = Math.hypot(b.passTx - b.passSx, b.passTz - b.passSz);
      b.passDur = tip ? 0.55 : Math.max(0.18, d / (13.5 + p.st.pass * 0.4));
      b.passArc = tip ? 0.8 : Math.min(0.6, d * 0.035);
    }
    if (!tip) this.emit({ t: 'pass', player: p.i, to: to.i, oop });
  }

  private startOop(to: SimPlayer, side: number, catchT: number, cx: number, cz: number) {
    const hx = side * HOOP_X;
    this.resetAct(to);
    this.startAct(to, 'dunk', catchT + 0.35);
    to.dunk = 'oop';
    const slamT = catchT + 0.27;
    to.dunkSlamT = slamT;
    const slamY = RIM_Y + 0.22 - to.reach;
    let ax = cx - hx, az = cz; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    to.dk = { sx: to.x, sz: to.z, ex: hx + ax * 0.32, ez: az * 0.32, peak: slamY + 0.55, slamY, side, caught: false, blocked: false };
    to.facing = Math.atan2(-to.z, hx - to.x);
    to.airborne = true;
    for (const o of this.opponents(to)) o.blockTried = -1;
    this.emit({ t: 'dunkStart', player: to.i, dunk: 'oop' });
  }

  private startSteal(p: SimPlayer) {
    this.startAct(p, 'steal', STEAL_DUR);
    p.stealCd = 0.55;
    // face the ball
    const b = this.ball;
    p.facing = Math.atan2(b.z - p.z, b.x - p.x);
    this.emit({ t: 'swipe', player: p.i });
  }

  private startShove(p: SimPlayer) {
    this.startAct(p, 'shove', SHOVE_DUR);
    p.shoveCd = 1.0;
    p.turboMeter = Math.max(0, p.turboMeter - 0.12);
    // face nearest opponent in front-ish
    let best: SimPlayer | null = null, bd = 2.2;
    for (const o of this.opponents(p)) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) p.facing = Math.atan2(best.z - p.z, best.x - p.x);
  }

  private resolveSteal(p: SimPlayer) {
    const b = this.ball;
    const fx = Math.cos(p.facing), fz = Math.sin(p.facing);
    const hx = p.x + fx * 0.55, hz = p.z + fz * 0.55;
    if (b.state === 'held' && b.holder >= 0) {
      const v = this.players[b.holder];
      if (v.team === p.team) return;
      const d = Math.hypot(b.x - hx, b.z - hz);
      if (d > 1.05 || v.act === 'dunk' || v.act === 'hang') return;
      let pr = 0.095 + 0.028 * (p.st.steal - 5) - 0.02 * (v.st.pass - 5);
      // easier to strip a player in the middle of a move or standing still holding
      if (v.act === 'jumpshot' && !v.released) pr += 0.12;
      if (v.act === 'layup') pr += 0.05;
      if (v.act === 'pass') pr += 0.1;
      // easier from the ball side / behind
      const vf = Math.cos(v.facing) * fx + Math.sin(v.facing) * fz; // >0 means stealer is behind (same facing)
      if (vf > 0.3) pr += 0.12;
      if (Math.hypot(v.vx, v.vz) > 7) pr -= 0.05;
      pr *= p.brain!.stealMul() * (1 + this.catchup(p.team) * 0.45);
      if (v.fire) pr *= 0.7;
      if (this.rng.chance(Math.max(0.04, Math.min(0.55, pr)))) {
        p.stats.steals++;
        this.emit({ t: 'steal', player: p.i, victim: v.i });
        v.hasBall = false;
        if (v.act === 'jumpshot' || v.act === 'layup') { v.released = true; }
        if (this.rng.chance(0.55)) {
          this.giveBall(p);
        } else {
          b.state = 'loose'; b.holder = -1;
          b.vx = fx * 3 + this.rng.range(-1, 1); b.vz = fz * 3 + this.rng.range(-1, 1); b.vy = 1.5;
          b.noGrabT = 0.15; b.lastTouch = p.i; b.lastTeam = p.team;
        }
      }
    } else if (b.state === 'pass') {
      const d = Math.hypot(b.x - hx, b.z - hz);
      if (d < 1.2 && b.y < p.y + p.reach + 0.2) {
        const from = this.players[b.passFrom];
        if (from.team === p.team) return;
        if (this.rng.chance(0.55 + 0.03 * (p.st.steal - 5))) {
          this.emit({ t: 'intercept', player: p.i, victim: b.passFrom });
          p.stats.steals++;
          if (b.oop) this.cancelOop(this.players[b.passTo]);
          this.giveBall(p);
        }
      }
    } else if (b.state === 'loose' && b.y < 2) {
      const d = Math.hypot(b.x - hx, b.z - hz);
      if (d < 0.9) this.giveBall(p);
    }
  }

  private cancelOop(r: SimPlayer) {
    if (r.act === 'dunk' && r.dunk === 'oop') {
      r.act = 'none'; r.dk = null; r.dunk = null; r.vy = Math.max(0, r.vy); r.airborne = r.y > 0;
    }
  }

  private resolveShove(p: SimPlayer) {
    const fx = Math.cos(p.facing), fz = Math.sin(p.facing);
    for (const o of this.opponents(p)) {
      if (o.act === 'knockdown' || o.y > 0.3) continue;
      const dx = o.x - p.x, dz = o.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.35) continue;
      const along = (dx * fx + dz * fz) / (d || 1);
      if (along < 0.25) continue;
      const hadBall = o.hasBall;
      const pk = 0.6 + (p.st.power - o.st.power) * 0.07 + (p.pad.turbo ? 0.05 : 0);
      const knock = this.rng.chance(Math.max(0.15, Math.min(0.95, pk)));
      const nx = dx / (d || 1), nz = dz / (d || 1);
      if (o.dk || o.layup) { o.dk = null; o.layup = null; o.dunk = null; }
      this.startAct(o, knock ? 'knockdown' : 'stumble', knock ? KNOCKDOWN_DUR : STUMBLE_DUR);
      o.fallDirX = nx; o.fallDirZ = nz;
      o.vx = nx * (knock ? 4.2 : 3.0); o.vz = nz * (knock ? 4.2 : 3.0);
      p.stats.shoves++;
      this.emit({ t: 'shove', player: p.i, victim: o.i, knockdown: knock, hadBall });
      if (hadBall) {
        const b = this.ball;
        o.hasBall = false;
        b.state = 'loose'; b.holder = -1;
        b.vx = nx * 2.5 + this.rng.range(-1, 1); b.vz = nz * 2.5 + this.rng.range(-1, 1); b.vy = 2.0;
        b.noGrabT = 0.2; b.lastTouch = o.i; b.lastTeam = o.team;
        b.shot = null;
      }
      // a shoved pass receiver can't catch for a moment
      o.noCatchT = 0.6;
      if (this.ball.state === 'pass' && this.ball.passTo === o.i && this.ball.oop) {
        // lob falls loose
        this.ball.state = 'loose';
        this.ball.vx = (this.ball.passTx - this.ball.x) * 1.5; this.ball.vz = (this.ball.passTz - this.ball.z) * 1.5; this.ball.vy = 0;
      }
      return;
    }
  }

  giveBall(p: SimPlayer) {
    const b = this.ball;
    const prevTeam = this.possession;
    for (const q of this.players) q.hasBall = false;
    b.state = 'held'; b.holder = p.i; p.hasBall = true; p.dribbling = true;
    b.lastTouch = p.i; b.lastTeam = p.team;
    b.shot = null;
    if (prevTeam !== p.team) this.shotClock = SHOT_CLOCK;
    this.possession = p.team;
  }

  // ---------------------------------------------------------------- player update
  private updatePlayer(p: SimPlayer) {
    const pad = p.pad;
    p.actT += DT;
    if (p.stealCd > 0) p.stealCd -= DT;
    if (p.shoveCd > 0) p.shoveCd -= DT;
    if (p.actCd > 0) p.actCd -= DT;
    if (p.noCatchT > 0) p.noCatchT -= DT;
    p.hasBall = this.ball.holder === p.i && this.ball.state === 'held';
    const side = this.attackSide(p.team);
    p.hoopX = side * HOOP_X;
    const myOff = this.possession === p.team;
    p.defending = !myOff && this.possession >= 0;

    // ----- action-specific motion
    let canMove = false;
    let moveScale = 1;
    switch (p.act) {
      case 'none': canMove = true; break;
      case 'jumpshot': {
        if (p.actT >= JS_GATHER && !p.airborne && p.y <= 0) {
          p.vy = JS_AIR * GRAVITY / 2; p.airborne = true;
          this.emit({ t: 'jump', player: p.i });
        }
        if (p.tapRelease && p.hasBall && !p.released && p.actT >= JS_APEX + 0.11) this.releaseJumpShot(p);
        // forced late release just before landing
        if (p.hasBall && !p.released && p.airborne && p.vy < 0 && p.y < 0.12) this.releaseJumpShot(p);
        break;
      }
      case 'layup': this.updateLayup(p); break;
      case 'dunk': this.updateDunk(p); break;
      case 'hang': {
        if (p.actT >= p.actDur) { p.act = 'none'; p.vy = 0; p.airborne = true; p.dk = null; }
        break;
      }
      case 'pass': canMove = true; moveScale = 0.5; if (p.actT >= p.actDur) p.act = 'none'; break;
      case 'steal':
        canMove = true; moveScale = 0.45;
        if (!p.actionDone && p.actT >= 0.1) { p.actionDone = true; this.resolveSteal(p); }
        if (p.actT >= p.actDur) p.act = 'none';
        break;
      case 'shove':
        canMove = false;
        if (!p.actionDone && p.actT >= 0.1) { p.actionDone = true; this.resolveShove(p); }
        if (p.actT < 0.15) { p.vx = Math.cos(p.facing) * 3.5; p.vz = Math.sin(p.facing) * 3.5; }
        if (p.actT >= p.actDur) p.act = 'none';
        break;
      case 'stumble': case 'knockdown':
        p.vx *= 0.9; p.vz *= 0.9;
        if (p.actT >= p.actDur) { p.act = 'none'; p.actCd = 0.05; }
        break;
      case 'block': case 'rebound': case 'tipoff':
        canMove = false;
        if (!p.airborne && p.actT > 0.1) p.act = 'none';
        break;
      case 'celebrate': canMove = true; moveScale = 0.3; if (p.actT >= p.actDur) p.act = 'none'; break;
      case 'inbound':
        if (!p.hasBall || this.phase !== 'inbound') p.act = 'none';
        break;
    }
    const frozen = this.phase === 'pregame' || this.phase === 'periodEnd' || this.phase === 'break' || this.phase === 'final';
    if (frozen) { pad.mx = 0; pad.mz = 0; pad.turbo = false; }
    if (p.celebrateQueued && p.act === 'none' && !p.airborne && p.y <= 0) {
      p.celebrateQueued = false;
      this.startAct(p, 'celebrate', CELEBRATE_DUR);
    }

    // ----- locomotion
    if (p.act !== 'dunk' && p.act !== 'hang') {
      if (!p.airborne && (canMove || p.act === 'none')) {
        let mx = pad.mx, mz = pad.mz;
        const ml = Math.hypot(mx, mz);
        if (ml > 1) { mx /= ml; mz /= ml; }
        let vmax = p.speedMax * moveScale;
        const wantTurbo = pad.turbo && ml > 0.2 && (p.turboMeter > 0.02 || p.fire);
        p.turbo = wantTurbo;
        if (wantTurbo) {
          vmax *= 1.42;
          if (!p.fire) p.turboMeter = Math.max(0, p.turboMeter - DT * 0.32);
        } else {
          p.turboMeter = Math.min(1, p.turboMeter + DT * (ml > 0.2 ? 0.14 : 0.22));
        }
        if (p.hasBall) vmax *= 0.94;
        if (this.phase === 'inbound' && p.i === this.inbounder) vmax = 0;
        const tvx = mx * vmax, tvz = mz * vmax;
        const accel = (ml > 0.1 ? 14 : 16) * DT;
        const ovx = p.vx, ovz = p.vz;
        p.vx += (tvx - p.vx) * Math.min(1, accel);
        p.vz += (tvz - p.vz) * Math.min(1, accel);
        // hard cut squeak
        const sp = Math.hypot(ovx, ovz);
        if (sp > 4 && ml > 0.5) {
          const dot = (ovx * mx + ovz * mz) / sp;
          if (dot < -0.2 && this.rng.next() < 0.12) this.emit({ t: 'squeak', player: p.i });
        }
        // facing
        const spd = Math.hypot(p.vx, p.vz);
        if (p.act === 'none' || p.act === 'celebrate') {
          let tf: number | null = null;
          if (spd > 0.6) tf = Math.atan2(p.vz, p.vx);
          else if (p.hasBall) tf = Math.atan2(-p.z, side * HOOP_X - p.x);
          else if (p.defending) { const b = this.ball; tf = Math.atan2(b.z - p.z, b.x - p.x); }
          if (p.defending && spd > 0.6 && spd < 6 && !p.turbo) {
            // defensive slide: keep facing the ball while moving slowly
            const b = this.ball; tf = Math.atan2(b.z - p.z, b.x - p.x);
          }
          if (tf !== null) p.facing = turnToward(p.facing, tf, (p.turbo ? 9 : 14) * DT);
        }
      } else if (!p.airborne) {
        // locked actions: decay speed
        const k = p.act === 'jumpshot' ? 0.8 : 0.88;
        if (p.act !== 'knockdown' && p.act !== 'stumble' && p.act !== 'shove') { p.vx *= k; p.vz *= k; }
        if (!p.fire) p.turboMeter = Math.min(1, p.turboMeter + DT * 0.2);
        p.turbo = false;
      } else {
        p.turbo = false;
      }
      // vertical
      if (p.airborne) {
        p.y += p.vy * DT; p.vy -= GRAVITY * DT;
        if (p.y <= 0) {
          const hard = p.vy < -5;
          p.y = 0; p.vy = 0; p.airborne = false;
          this.emit({ t: 'land', player: p.i, hard });
          if (p.act === 'jumpshot' || p.act === 'block' || p.act === 'rebound' || p.act === 'tipoff' || p.act === 'layup') {
            p.act = 'none'; p.actCd = p.hasBall ? 0.05 : 0.12;
          }
        }
      }
      p.x += p.vx * DT; p.z += p.vz * DT;
    }

    // bounds
    const lx = COURT_HALF_L + 0.6, lz = COURT_HALF_W + 0.6;
    if (p.x > lx) { p.x = lx; p.vx = Math.min(0, p.vx); } if (p.x < -lx) { p.x = -lx; p.vx = Math.max(0, p.vx); }
    if (p.z > lz) { p.z = lz; p.vz = Math.min(0, p.vz); } if (p.z < -lz) { p.z = -lz; p.vz = Math.max(0, p.vz); }
    // don't stand under/behind the backboard stanchion
    const bx = BOARD_X + 0.25;
    if (Math.abs(p.x) > bx && Math.abs(p.z) < 1.0 && !(this.phase === 'inbound' && p.i === this.inbounder) && p.y < 0.5) {
      p.z += (p.z >= 0 ? 1 : -1) * 3 * DT;
    }
  }

  private updateLayup(p: SimPlayer) {
    const L = p.layup!;
    const u = Math.min(1, p.actT / 0.5);
    const e = u * (2 - u);
    if (p.actT < 0.5) {
      const nx = L.sx + (L.ex - L.sx) * e, nz = L.sz + (L.ez - L.sz) * e;
      p.vx = (nx - p.x) / DT; p.vz = (nz - p.z) / DT;
    } else { p.vx *= 0.8; p.vz *= 0.8; }
    if (p.actT >= 0.2 && !p.airborne && p.y <= 0 && !L.done) { p.vy = 4.1; p.airborne = true; this.emit({ t: 'jump', player: p.i }); L.done = true; }
    if (p.actT >= 0.5 && !p.released && p.hasBall) {
      p.released = true; p.releaseT = p.actT;
      const side = this.attackSide(p.team);
      const sx = p.x + Math.cos(p.facing) * 0.25, sz = p.z + Math.sin(p.facing) * 0.25, sy = p.y + p.h * 1.25;
      const shot: ShotInfo = { id: shotIdCounter++, shooter: p.i, team: p.team, pts: 2, kind: 'layup', side, make: L.make, fire: p.fire, buzzer: false, airball: false, assist: this.recentAssist(p), oop: false };
      this.launchLayup(p, sx, sy, sz, shot);
    }
  }

  private launchLayup(p: SimPlayer, sx: number, sy: number, sz: number, shot: ShotInfo) {
    const b = this.ball;
    const hx = shot.side * HOOP_X;
    let ax = hx, az = 0;
    if (!shot.make) {
      const a = this.rng.range(0, Math.PI * 2);
      const s = this.rng.range(0.21, 0.28);
      ax += Math.cos(a) * s; az += Math.sin(a) * s;
      // never straight into the back of the board
    } else { ax += this.rng.range(-0.03, 0.03); az += this.rng.range(-0.03, 0.03); }
    const ay = RIM_Y;
    const H = Math.max(sy, ay) + 0.45;
    const vy0 = Math.sqrt(2 * GRAVITY * (H - sy));
    const T = vy0 / GRAVITY + Math.sqrt(2 * (H - ay) / GRAVITY);
    b.state = 'shot'; b.holder = -1; p.hasBall = false;
    b.x = sx; b.y = sy; b.z = sz;
    b.vx = (ax - sx) / T; b.vz = (az - sz) / T; b.vy = vy0;
    b.shot = shot; this.lastShot = shot;
    b.touchedRim = b.touchedBoard = b.touchedFloor = false;
    b.lastTouch = p.i; b.lastTeam = p.team; b.noGrabT = 0.2; b.spin = -4;
    for (const q of this.players) q.blockTried = -1;
  }

  private updateDunk(p: SimPlayer) {
    const D = p.dk!;
    const slamT = p.dunkSlamT;
    const t = p.actT;
    if (t <= slamT) {
      const u = Math.min(1, t / slamT);
      // horizontal: ease toward the slam point (rocket accelerates late)
      const e = p.dunk === 'rocket' ? u * u * (3 - 2 * u) : 1 - Math.pow(1 - u, 1.6);
      const nx = D.sx + (D.ex - D.sx) * e, nz = D.sz + (D.ez - D.sz) * e;
      // vertical: rise to the peak at a, then come down onto the rim
      const a = p.dunk === 'rocket' ? 0.55 : 0.62;
      const takeoff = 0.08;
      let ny: number;
      if (t < takeoff) ny = 0;
      else {
        const v = (t - takeoff) / (slamT - takeoff);
        if (v < a) ny = D.peak * (1 - Math.pow(1 - v / a, 2));
        else { const w = (v - a) / (1 - a); ny = D.peak - (D.peak - D.slamY) * w * w; }
      }
      p.vx = (nx - p.x) / DT; p.vz = (nz - p.z) / DT; p.vy = (ny - p.y) / DT;
      p.x = nx; p.z = nz; p.y = Math.max(0, ny);
      if (t < takeoff + DT && t >= takeoff) this.emit({ t: 'jump', player: p.i });
      // oop catch
      if (p.dunk === 'oop' && !D.caught) {
        const b = this.ball;
        if (b.state === 'pass' && b.passTo === p.i && b.passT >= b.passDur - 0.001) {
          D.caught = true; this.giveBall(p); p.dribbling = false;
          this.ball.shot = { id: shotIdCounter++, shooter: p.i, team: p.team, pts: 2, kind: 'dunk', side: D.side, make: true, fire: p.fire, buzzer: false, airball: false, assist: b.passFrom, oop: true };
          p.stats.fga++;
        } else if (b.state !== 'pass' || b.passTo !== p.i) {
          // lob was lost: abort into a fall
          if (t > 0.15) { p.act = 'none'; p.dk = null; p.dunk = null; p.airborne = true; p.vy = 0; return; }
        }
      }
      // blocked by a defender at the rim
      if (p.hasBall && t > 0.15 && !D.blocked) this.checkDunkBlock(p);
      if (t + DT > slamT && p.hasBall && !D.blocked) {
        // slam!
        const b = this.ball;
        p.hasBall = false;
        b.holder = -1; b.state = 'shot';
        b.x = D.side * HOOP_X + (D.ex - D.side * HOOP_X) * 0.2; b.z = D.ez * 0.2; b.y = RIM_Y + 0.28;
        b.vx = 0; b.vz = 0; b.vy = -7.5;
        b.touchedRim = true; b.noGrabT = 0.6;
        b.lastTouch = p.i; b.lastTeam = p.team;
        if (!b.shot || b.shot.kind !== 'dunk') b.shot = { id: shotIdCounter++, shooter: p.i, team: p.team, pts: 2, kind: 'dunk', side: D.side, make: true, fire: p.fire, buzzer: false, airball: false, assist: -1, oop: p.dunk === 'oop' };
        this.emit({ t: 'slam', player: p.i, dunk: p.dunk!, side: D.side });
        // hang on the rim
        this.startAct(p, 'hang', HANG_DUR);
        p.dunk = p.dunk;
        const hx = D.side * HOOP_X;
        let ax = p.x - hx, az = p.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        p.x = hx + ax * 0.42; p.z = az * 0.42; p.y = RIM_Y + 0.05 - p.h * 1.25;
        p.vx = p.vz = p.vy = 0;
      }
    } else {
      // after the slam window without slamming (blocked or lost ball): fall
      p.act = 'none'; p.dk = null; p.airborne = true; p.vy = Math.min(p.vy, 0);
      p.vx *= 0.3; p.vz *= 0.3;
    }
  }

  private checkDunkBlock(p: SimPlayer) {
    const b = this.ball;
    for (const o of this.opponents(p)) {
      if (o.act !== 'block' && o.act !== 'rebound') continue;
      if (o.blockTried === -2 - p.i) continue;
      const handY = o.y + o.reach;
      const d = Math.hypot(b.x - o.x, b.z - o.z);
      if (d < 0.85 && b.y < handY + 0.25 && b.y > o.y + o.h * 0.8) {
        o.blockTried = -2 - p.i;
        let pr = 0.42 + (o.st.block - p.st.dunk) * 0.05 + (o.h - p.h) * 0.6;
        if (p.fire) pr *= 0.5;
        pr *= o.brain!.blockMul();
        if (this.rng.chance(Math.max(0.05, Math.min(0.7, pr)))) {
          p.dk!.blocked = true;
          p.hasBall = false;
          const side = p.dk!.side;
          b.state = 'loose'; b.holder = -1;
          const ox = -side; // swat back toward the court
          b.vx = ox * this.rng.range(4, 7); b.vz = this.rng.range(-3, 3); b.vy = this.rng.range(1, 3.5);
          b.noGrabT = 0.25; b.lastTouch = o.i; b.lastTeam = o.team; b.shot = null;
          o.stats.blocks++;
          this.emit({ t: 'block', player: o.i, victim: p.i, dunk: true });
          return;
        }
      }
    }
  }

  // ---------------------------------------------------------------- ball update
  private updateBall() {
    const b = this.ball;
    if (b.noGrabT > 0) b.noGrabT -= DT;
    if (b.state === 'held') {
      const h = this.players[b.holder];
      if (!h) { b.state = 'loose'; return; }
      const fx = Math.cos(h.facing), fz = Math.sin(h.facing);
      b.x = h.x + fx * 0.3; b.z = h.z + fz * 0.3; b.y = h.y + (h.act === 'jumpshot' || h.act === 'dunk' || h.act === 'rebound' || h.act === 'inbound' ? h.h * 1.15 : h.h * 0.55);
      b.vx = h.vx; b.vz = h.vz; b.vy = 0;
      return;
    }
    if (b.state === 'pass') { this.updatePass(); return; }
    if (b.state === 'dead') return;

    // physics flight (shot or loose)
    const sub = 6, hdt = DT / sub;
    for (let k = 0; k < sub; k++) {
      const py = b.y;
      b.vy -= GRAVITY * hdt;
      // net drag
      if (b.netT > 0) {
        b.netT -= hdt;
        const hx = b.netSide * HOOP_X;
        b.vx *= 0.97; b.vz *= 0.97;
        b.vx += (hx - b.x) * 6 * hdt; b.vz += (0 - b.z) * 6 * hdt;
        if (b.vy < -2.5) b.vy *= 0.96;
      }
      b.x += b.vx * hdt; b.y += b.vy * hdt; b.z += b.vz * hdt;
      for (let s = -1; s <= 1; s += 2) {
        this.collideRim(s);
        this.collideBoard(s);
        // scoring: centre crosses the rim plane downward inside the ring
        if (py > RIM_Y && b.y <= RIM_Y) {
          const hd = Math.hypot(b.x - s * HOOP_X, b.z);
          if (hd < RIM_R - 0.035 && b.netT <= 0) {
            b.netT = 0.3; b.netSide = s;
            const swish = !b.touchedRim && !b.touchedBoard;
            this.emit({ t: 'net', side: s, strength: b.shot?.kind === 'dunk' ? 1 : swish ? 0.55 : 0.35 });
            if (this.phase === 'live' || this.phase === 'periodEnd' || this.periodEndPending || this.phase === 'scored' || this.phase === 'inbound') {
              if (this.phase === 'live' || this.periodEndPending) this.registerScore(b.shot, s, swish);
            }
          }
        }
      }
      // floor
      if (b.y < BALL_R) {
        b.y = BALL_R;
        if (b.vy < 0) {
          const s = -b.vy;
          b.vy = s * 0.72; b.vx *= 0.9; b.vz *= 0.9;
          if (s > 0.8) this.emit({ t: 'floor', strength: Math.min(1, s / 7), x: b.x, z: b.z });
          if (b.vy < 0.4) b.vy = 0;
          if (b.state === 'shot') {
            const sh = b.shot;
            if (sh && !b.touchedRim && !b.touchedBoard) { sh.airball = true; this.emit({ t: 'miss', player: sh.shooter, airball: true, kind: sh.kind, why: 'AIR BALL', side: sh.side }); }
            this.shotToLoose();
          }
          b.touchedFloor = true;
        }
        b.vx *= 0.995; b.vz *= 0.995;
      }
      // invisible arena walls (no out-of-bounds stoppages in this league)
      const wx = COURT_HALF_L + 1.2, wz = COURT_HALF_W + 1.0;
      if (b.x > wx) { b.x = wx; b.vx = -Math.abs(b.vx) * 0.6; } else if (b.x < -wx) { b.x = -wx; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.z > wz) { b.z = wz; b.vz = -Math.abs(b.vz) * 0.6; } else if (b.z < -wz) { b.z = -wz; b.vz = Math.abs(b.vz) * 0.6; }
      if (b.y > 9) { b.y = 9; b.vy = -Math.abs(b.vy) * 0.5; }
    }
    if ((b.state as string) === 'dead' || (b.state as string) === 'held') return;
    // rolling ball slows
    if (b.y <= BALL_R + 0.001 && Math.abs(b.vy) < 0.01) { b.vx *= 0.985; b.vz *= 0.985; }
    b.spin *= 0.99;

    // shot: blocks / goaltending
    if (b.state === 'shot') this.checkShotBlocks();
    // pickups
    if ((b.state === 'loose' || (b.state === 'shot' && (b.touchedRim || b.touchedBoard) && b.netT <= 0)) && b.noGrabT <= 0) this.checkPickup();
    // dead-ball after a made basket: let it bounce, nobody picks it up
  }

  private shotToLoose() {
    const b = this.ball;
    if (b.state === 'shot') {
      const sh = b.shot;
      if (sh && !sh.airball && b.netT <= 0) this.emit({ t: 'miss', player: sh.shooter, airball: false, kind: sh.kind, why: sh.make ? 'RIMMED OUT' : (sh.why ?? (sh.kind === 'layup' ? 'LAYUP OFF THE RIM' : 'MISSED')), side: sh.side });
      b.state = 'loose';
      this.shotClock = SHOT_CLOCK;
    }
  }

  private collideRim(s: number) {
    const b = this.ball;
    const hx = s * HOOP_X;
    const dx = b.x - hx, dz = b.z;
    if (Math.abs(dx) > 0.5 || Math.abs(dz) > 0.5 || Math.abs(b.y - RIM_Y) > 0.3) return;
    const L = Math.hypot(dx, dz) || 1e-6;
    const cx = hx + (dx / L) * RIM_R, cz = (dz / L) * RIM_R;
    let nx = b.x - cx, ny = b.y - RIM_Y, nz = b.z - cz;
    const d = Math.hypot(nx, ny, nz);
    const minD = RIM_TUBE + BALL_R;
    if (d < minD && d > 1e-6) {
      nx /= d; ny /= d; nz /= d;
      b.x = cx + nx * minD; b.y = RIM_Y + ny * minD; b.z = cz + nz * minD;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) {
        const e = 0.55;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vz -= (1 + e) * vn * nz;
        // tangential friction
        const vn2 = b.vx * nx + b.vy * ny + b.vz * nz;
        const tx = b.vx - vn2 * nx, ty = b.vy - vn2 * ny, tz = b.vz - vn2 * nz;
        b.vx = vn2 * nx + tx * 0.85; b.vy = vn2 * ny + ty * 0.85; b.vz = vn2 * nz + tz * 0.85;
        if (-vn > 0.4) this.emit({ t: 'rim', side: s, strength: Math.min(1, -vn / 6) });
        if (!b.touchedRim) { b.touchedRim = true; this.shotClock = SHOT_CLOCK; }
        b.spin *= 0.5;
      }
    }
  }

  private collideBoard(s: number) {
    const b = this.ball;
    const fx = s * BOARD_X;
    if (Math.abs(b.z) > BOARD_HALF_W + BALL_R || b.y < BOARD_BOTTOM - BALL_R || b.y > BOARD_TOP + BALL_R) return;
    // front face: court side
    const pen = s > 0 ? (b.x + BALL_R) - fx : fx - (b.x - BALL_R);
    const behind = s > 0 ? b.x - (fx + BOARD_THICK) : (fx - BOARD_THICK) - b.x;
    if (pen > 0 && behind < BALL_R) {
      if (s > 0) b.x = fx - BALL_R; else b.x = fx + BALL_R;
      const vn = b.vx * s;
      if (vn > 0) {
        b.vx = -b.vx * 0.62; b.vy *= 0.9; b.vz *= 0.9;
        if (vn > 0.4) this.emit({ t: 'board', side: s, strength: Math.min(1, vn / 7) });
        b.touchedBoard = true;
      }
    }
  }

  private checkShotBlocks() {
    const b = this.ball;
    const sh = b.shot; if (!sh) return;
    for (const o of this.players) {
      if (o.team === sh.team) continue;
      if (o.act !== 'block' && o.act !== 'rebound') continue;
      if (o.blockTried === sh.id) continue;
      if (o.y < 0.05) continue;
      if (b.touchedRim || b.touchedBoard) continue; // after the rim it's a live rebound
      // hand zone: from shoulders to max reach, slightly forward
      const fx = Math.cos(o.facing), fz = Math.sin(o.facing);
      const hx = o.x + fx * 0.25, hz = o.z + fz * 0.25;
      const top = o.y + o.reach + 0.12, bot = o.y + o.h * 0.85;
      const dxz = Math.hypot(b.x - hx, b.z - hz);
      if (dxz > 0.62 || b.y > top || b.y < bot) continue;
      o.blockTried = sh.id;
      const hoopD = Math.hypot(b.x - sh.side * HOOP_X, b.z);
      const goaltend = b.vy < 0 && b.y > RIM_Y && hoopD < 1.1;
      if (goaltend) {
        // defender touched a ball on its way down near the rim: basket counts
        this.emit({ t: 'goaltend', player: o.i });
        b.vx = -sh.side * 3; b.vy = 1; b.vz = this.rng.range(-2, 2);
        b.state = 'loose'; b.noGrabT = 0.4;
        this.registerScore(sh, sh.side, false, true);
        return;
      }
      const shooter = this.players[sh.shooter];
      let pr = 0.28 + (o.st.block - 5) * 0.045 + (o.h - shooter.h) * 0.5;
      if (sh.kind === 'layup') pr += 0.12;
      if (sh.fire) pr *= 0.5;
      pr *= o.brain!.blockMul() * (1 + this.catchup(o.team) * 0.3);
      if (this.rng.chance(Math.max(0.1, Math.min(0.9, pr)))) {
        o.stats.blocks++;
        const away = -sh.side;
        b.state = 'loose';
        b.vx = away * this.rng.range(3.5, 7) + o.vx * 0.3; b.vz = this.rng.range(-3.5, 3.5); b.vy = this.rng.range(-2, 3);
        b.noGrabT = 0.2; b.lastTouch = o.i; b.lastTeam = o.team;
        this.emit({ t: 'block', player: o.i, victim: sh.shooter, dunk: false });
        this.emit({ t: 'miss', player: sh.shooter, airball: false, kind: sh.kind, why: 'BLOCKED', side: sh.side });
        b.shot = null;
        this.shotClock = SHOT_CLOCK;
        return;
      }
    }
  }

  private checkPickup() {
    const b = this.ball;
    if (this.phase !== 'live' && this.phase !== 'tipoff') return;
    let best: SimPlayer | null = null, bestD = 1e9;
    for (const p of this.players) {
      if (p.act === 'knockdown' || p.act === 'stumble' || p.act === 'dunk' || p.act === 'hang' || p.act === 'shove') continue;
      if (p.noCatchT > 0) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      const reachTop = p.y + p.reach + (p.act === 'rebound' || p.act === 'block' ? 0.15 : -0.1);
      const reachR = p.radius + 0.42 + (p.act === 'rebound' ? 0.25 : 0);
      if (d < reachR && b.y < reachTop && b.y > p.y - 0.1) {
        // prefer the closest, slight bias to players jumping for it
        const score = d - (p.act === 'rebound' ? 0.3 : 0) + this.rng.range(0, 0.2);
        if (score < bestD) { bestD = score; best = p; }
      }
    }
    if (best) {
      const wasShot = this.lastShot && this.lastShot === b.shot;
      const offensive = b.lastTeam === best.team;
      if (b.state === 'shot') this.shotToLoose();
      this.giveBall(best);
      best.stats.reb += wasShot || b.touchedRim ? 1 : 0;
      if (b.touchedRim || b.touchedBoard) this.emit({ t: 'rebound', player: best.i, offensive });
      if (best.act === 'rebound' || best.act === 'block') { /* keep jumping, ball in hands */ }
      b.touchedRim = b.touchedBoard = false;
    }
  }

  private updatePass() {
    const b = this.ball;
    b.passT += DT;
    const to = this.players[b.passTo];
    // home in on the receiver (non-oop) so passes don't miss a moving teammate
    if (!b.oop) {
      const k = Math.min(1, DT * 6);
      b.passTx += (to.x + to.vx * 0.1 - b.passTx) * k;
      b.passTz += (to.z + to.vz * 0.1 - b.passTz) * k;
      b.passTy += (to.y + to.h * 0.62 - b.passTy) * k;
    }
    const u = Math.min(1, b.passT / b.passDur);
    const px = b.x, py = b.y, pz = b.z;
    b.x = b.passSx + (b.passTx - b.passSx) * u;
    b.z = b.passSz + (b.passTz - b.passSz) * u;
    b.y = b.passSy + (b.passTy - b.passSy) * u + 4 * b.passArc * u * (1 - u);
    b.vx = (b.x - px) / DT; b.vy = (b.y - py) / DT; b.vz = (b.z - pz) / DT;
    // passive interceptions: defenders standing in the lane
    if (u > 0.15 && u < 0.9) {
      for (const o of this.players) {
        if (o.team === this.players[b.passFrom].team || o.act === 'knockdown') continue;
        const d = Math.hypot(b.x - o.x, b.z - o.z);
        if (d < 0.55 && b.y < o.y + o.reach && b.y > o.y + 0.4) {
          const pr = (b.oop ? 0.05 : 0.02) * o.brain!.stealMul() * (o.st.steal / 6) * (o.act === 'steal' ? 6 : 1);
          if (this.rng.chance(pr)) {
            this.emit({ t: 'intercept', player: o.i, victim: b.passFrom });
            o.stats.steals++;
            if (b.oop) this.cancelOop(to);
            this.giveBall(o);
            return;
          }
        }
      }
    }
    if (u >= 1) {
      if (b.oop) {
        // the receiver's dunk handles the catch (checks passT >= passDur). If they aren't there, it drops loose.
        if (!(to.act === 'dunk' && to.dunk === 'oop')) {
          b.state = 'loose'; b.vx = (b.x - px) / DT * 0.5; b.vz = (b.z - pz) / DT * 0.5; b.vy = -1;
          b.noGrabT = 0.1;
        } else if (b.passT > b.passDur + 0.1) {
          b.state = 'loose'; b.vy = -1; b.noGrabT = 0.1;
        }
        return;
      }
      if (to.act === 'knockdown' || to.noCatchT > 0) {
        b.state = 'loose'; b.vx *= 0.4; b.vz *= 0.4; b.noGrabT = 0.1;
        return;
      }
      this.giveBall(to);
      this.emit({ t: 'catch', player: to.i });
      if (this.phase === 'inbound') this.setPhase('live');
    }
  }

  // ---------------------------------------------------------------- misc
  private separatePlayers() {
    const ps = this.players;
    for (let a = 0; a < 4; a++) for (let c = a + 1; c < 4; c++) {
      const p = ps[a], q = ps[c];
      if (p.y > 0.6 || q.y > 0.6) continue;
      if (p.act === 'dunk' || q.act === 'dunk' || p.act === 'hang' || q.act === 'hang') continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      const d = Math.hypot(dx, dz);
      const min = p.radius + q.radius;
      if (d < min && d > 1e-5) {
        const push = (min - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        // heavier players push lighter ones more
        const wp = 0.5 + (q.def.look.build - p.def.look.build) * 0.25;
        p.x -= nx * push * 2 * wp; p.z -= nz * push * 2 * wp;
        q.x += nx * push * 2 * (1 - wp); q.z += nz * push * 2 * (1 - wp);
      }
    }
  }

  private updateLooks() {
    const b = this.ball;
    for (const p of this.players) {
      if (p.hasBall) {
        p.lookX = p.hoopX; p.lookZ = 0;
      } else { p.lookX = b.x; p.lookZ = b.z; }
    }
  }
}

export function shotBase(dist: number): number {
  if (dist <= 1.6) return 0.78;
  if (dist <= 4) return 0.72 - (dist - 1.6) * 0.035;
  if (dist <= 7.1) return 0.64 - (dist - 4) * 0.03;
  if (dist <= 8.6) return 0.5 - (dist - 7.1) * 0.04;
  return Math.max(0.02, 0.44 - (dist - 8.6) * 0.1);
}

function turnToward(a: number, target: number, maxStep: number): number {
  let d = target - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) <= maxStep) return target;
  return a + Math.sign(d) * maxStep;
}

export { turnToward };
