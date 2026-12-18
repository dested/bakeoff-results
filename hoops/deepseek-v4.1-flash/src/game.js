import * as THREE from 'three';
import {
  TEAMS, RULES, COURT, DIFFICULTIES, DUNK_NAMES, VOICE_LINES, teamPlayers,
} from './data.js';
import { createRig, animateRig } from './player.js';
import { createFireAura, createIndicator } from './fx.js';
import {
  TAU, clamp, lerp, damp, smoothstep, easeOutCubic, mulberry32, hashSeed,
  pickOne, pickWeighted, formatClock, formatClockShort, dist2D,
} from './utils.js';
import { simulateMatch } from './sim.js';

const SHOT_WINDOWS = {
  jumper: { goodStart: 0.37, greenStart: 0.46, greenEnd: 0.62, goodEnd: 0.72, max: 1.0 },
  layup: { goodStart: 0.29, greenStart: 0.4, greenEnd: 0.57, goodEnd: 0.67, max: 0.86 },
};

const HUMAN_DIFF = {
  key: 'human', aiSpeed: 1, reaction: 0.15, green: 0.86, contest: 1, steal: 1, block: 1,
  passIQ: 1, shotIQ: 1, dunkAggro: 1, help: 1,
};

const TEAM_STYLE = {
  vipers: { drive: 0.45, three: 0.2, mid: 0.12, pass: 0.23 },
  comets: { drive: 0.33, three: 0.35, mid: 0.2, pass: 0.12 },
  krakens: { drive: 0.32, three: 0.22, mid: 0.2, pass: 0.26 },
  jackals: { drive: 0.2, three: 0.4, mid: 0.28, pass: 0.12 },
};

const THREE_SPOTS = [
  { x: 7.3, z: 0 }, { x: 5.0, z: 5.15 }, { x: 5.0, z: -5.15 },
  { x: 1.25, z: 6.95 }, { x: 1.25, z: -6.95 },
];
const MID_SPOTS = [
  { x: 5.25, z: 0 }, { x: 3.85, z: 2.85 }, { x: 3.85, z: -2.85 },
  { x: 2.2, z: 3.6 }, { x: 2.2, z: -3.6 },
];

const ZERO_PAD = Object.freeze({
  x: 0, y: 0, shoot: false, shootPressed: false, shootReleased: false,
  passPressed: false, hustlePressed: false, turbo: false, turboPressed: false,
});
const ZERO_CONTROLS = Object.freeze({ p1: ZERO_PAD, p2: ZERO_PAD });

const TURBO_DRAIN = 29;
const TURBO_REGEN = 15.5;
const TURBO_BOOST = 1.3;
const BALL_PICKUP_R = 1.12;
const BALL_PICKUP_Z = 0.78;

function otName(n) {
  return n <= 1 ? 'OT' : `${n}OT`;
}

function periodLabel(period, sudden) {
  if (sudden) return 'SUDDEN DEATH';
  if (period < RULES.periods) return ['1ST QUARTER', '2ND QUARTER', '3RD QUARTER', '4TH QUARTER'][period];
  return otName(period - RULES.periods + 1);
}

function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function applyRigPose(rig) {
  const s = rig.s;
  rig.body.position.y = s.bodyPY;
  rig.body.rotation.set(s.bodyX, s.bodyY, s.bodyZ);
  rig.spinner.rotation.y = s.spinY;
  rig.head.rotation.set(s.headX, s.headY, 0);
  rig.armL.shoulder.rotation.set(s.shLx, 0, s.shLz);
  rig.armL.elbow.rotation.x = s.elLx;
  rig.armR.shoulder.rotation.set(s.shRx, 0, s.shRz);
  rig.armR.elbow.rotation.x = s.elRx;
  rig.legL.hip.rotation.set(s.hipLx, 0, s.hipLz);
  rig.legL.knee.rotation.x = s.kneeLx;
  rig.legR.hip.rotation.set(s.hipRx, 0, s.hipRz);
  rig.legR.knee.rotation.x = s.kneeRx;
}

function makeBallMesh() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ff7a1c', roughness: 0.56, metalness: 0.02,
    emissive: '#ff4a00', emissiveIntensity: 0.16,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(COURT.ballR, 22, 16), mat);
  core.castShadow = true;
  group.add(core);
  const seamMat = new THREE.MeshStandardMaterial({ color: '#1b0c16', roughness: 0.7 });
  const seamGeo = new THREE.TorusGeometry(COURT.ballR * 1.004, 0.0085, 6, 36);
  const s1 = new THREE.Mesh(seamGeo, seamMat);
  const s2 = new THREE.Mesh(seamGeo, seamMat); s2.rotation.y = Math.PI / 2;
  const s3 = new THREE.Mesh(seamGeo, seamMat); s3.rotation.x = Math.PI / 2;
  group.add(s1, s2, s3);
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return { group, core, mat };
}

export class Game {
  constructor({ scene, world, fx, audio, ui }) {
    this.scene = scene;
    this.world = world;
    this.fx = fx;
    this.audio = audio;
    this.ui = ui;

    this.fastMode = false;
    this.paused = false;
    this.time = 0;
    this.stateTime = 0;

    this.phase = 'menu';
    this.sub = 'menu';
    this.clockLeft = 0;
    this.scores = [0, 0];
    this.period = 0;
    this.quarters = [];
    this.periodScore = [0, 0];
    this.shotClock = RULES.shotClock;
    this.possession = 0;
    this.suddenDeath = false;
    this.hornPending = false;
    this.endingPeriod = false;
    this.manualSwitch = [0, 0];
    this.manualTarget = [-1, -1];
    this.activeLocal = [0, 2];
    this.controllers = [-1, -1];
    this.selectedDiff = 'allstar';
    this.teamDiff = [DIFFICULTIES.allstar, DIFFICULTIES.allstar];
    this.teamStyle = [TEAM_STYLE.vipers, TEAM_STYLE.comets];
    this.config = null;
    this.homeIdx = 0;
    this.awayIdx = 1;
    this.showcaseTeams = [0, 1];
    this.players = [];
    this.rng = mulberry32(1);
    this.hype = 0.34;

    this.tip = null;
    this.dead = null;
    this.replay = null;
    this.finalInfo = null;
    this.pendingRebound = null;
    this._preReplay = null;
    this.snapshots = [];
    this._snapAcc = 0;
    this._prevClockSec = 99;
    this._hintText = '';
    this._confettiT = 0;
    this._menuT = 0;
    this._lastMeter = null;
    this._resultHold = 0;
    this._emberT = 0;
    this._rebKey = 0;
    this._defPrimary = [-1, -1];
    this._curControls = ZERO_CONTROLS;
    this._frameDt = 1 / 60;
    this._menuBallT = 0;
    this.breakT = 0;
    this.breakDur = 0;
    this.breakKind = 'quarter';

    this.camPos = new THREE.Vector3(0, 4.9, 13.2);
    this.camLook = new THREE.Vector3(0, 2.2, -1);
    this.camFov = 48;
    this._camPosT = new THREE.Vector3(0, 4.9, 13.2);
    this._camLookT = new THREE.Vector3(0, 2.2, -1);

    const bm = makeBallMesh();
    this.ball = {
      group: bm.group, core: bm.core, mat: bm.mat, state: 'hidden',
      vx: 0, vy: 0, vz: 0, shot: null, pass: null, holder: null, dunkP: null, looseT: 0,
      lastTeam: 0, hot: false, spinX: 0, spinZ: 0, trailT: 0,
      tipT: 0, tipFrom: new THREE.Vector3(), tipTo: new THREE.Vector3(), tipPeak: 3.8,
    };
    this.scene.add(this.ball.group);
    this.ballAura = createFireAura(0.55);
    this.ball.group.add(this.ballAura.group);
    this.ballAura.group.visible = false;

    this.indicator = createIndicator('#ffe14a');
    this.scene.add(this.indicator.group);

    this._enterMenuWithTeams(0, 1);
  }

  get quarter() {
    if (this.phase === 'menu') return 1;
    return this.period + 1;
  }

  get clock() {
    if (this.phase === 'menu' || this.phase === 'break' || this.phase === 'final') return 0;
    return Math.max(0, this.clockLeft);
  }

  get score() {
    return [this.scores[0], this.scores[1]];
  }

  get done() {
    return this.phase === 'final';
  }

  simulate(seed, options = {}) {
    return simulateMatch(seed, options);
  }

  _sfx(name, ...args) {
    if (this.fastMode) return;
    const fn = this.audio[name];
    if (typeof fn === 'function') fn(...args);
  }

  _fxRing(x, y, z, color, r0, r1, dur) { if (!this.fastMode) this.fx.ring(x, y, z, color, r0, r1, dur); }
  _fxSparks(pos, opts) { if (!this.fastMode) this.fx.sparks(pos, opts); }
  _fxFireBurst(pos, count) { if (!this.fastMode) this.fx.fireBurst(pos, count); }
  _fxEmbers(pos, count, hot) { if (!this.fastMode) this.fx.emberTrail(pos, count, hot); }
  _fxDust(pos, count, col) { if (!this.fastMode) this.fx.dust(pos, count, col); }
  _fxConfetti(origin, count) { if (!this.fastMode) this.fx.confetti(origin, count); }

  _callout(main, sub = '', opts = {}) {
    if (this.fastMode) return;
    this.ui.callout(main, sub, opts);
  }

  _feedback(main, sub = '', kind = 'neutral') {
    if (this.fastMode) return;
    this.ui.showShotFeedback(main, sub, kind);
  }

  _setHint(text) {
    if (this._hintText === text) return;
    this._hintText = text;
    if (!this.fastMode) this.ui.setHint(text);
  }

  /* ------------------------------------------------------------------ */
  /*  roster / menu                                                      */
  /* ------------------------------------------------------------------ */

  _makeRuntime(def, side, teamIdx, idx) {
    const team = TEAMS[teamIdx];
    const rig = createRig(def, team);
    const aura = createFireAura(1.05);
    aura.group.position.y = 1.28 * rig.heightScale;
    aura.group.visible = false;
    rig.outer.add(aura.group);
    this.scene.add(rig.outer);
    const p = {
      def, side, teamIdx, idx, local: idx % 2, rig, aura,
      x: 0, z: 0, y: 0, vx: 0, vz: 0, heading: 0, runPhase: 0,
      action: 'idle', actionT: 0, actionDur: 0, stance: 'idle',
      hasBall: false, dribblePhase: 0,
      chargeActive: false, chargeT: 0, chargeType: 'jumper', chargeForced: false, chargePct: 0,
      jump: null, jumpKind: null, passKind: null, dunkVariant: null, dunkScoreAt: 0.56, dunkData: null,
      oopTarget: null, oopPasser: null, oopPasserIdx: -1, passAnimT: 0,
      turbo: 100, turboLock: false, onFire: false, streak: 0, controlled: false,
      stumbleT: 0, spinT: 0, moveSpeed: 0, _moved: false,
      lastPassFrom: null, receiveT: -99,
      stats: { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, dunks: 0, tpm: 0, fga: 0, fgm: 0, tpa: 0 },
      ai: {
        plan: 'idle', planT: 0, spot: null, driveZ: 0, releaseAt: 0.5,
        oopCD: 0, cutT: 0, cutCD: 1 + Math.random() * 2, cutSide: 1, cutDrift: 0,
        rebKey: 0, rebZ: 0, laneCD: 0, afterPass: 0, stealTryCD: 0, shoveCD: 0,
        jumpCD: 0, thinkT: 0, switchCD: 0, holdT: 0, cutReady: false,
      },
    };
    rig.outer.position.set(0, 0, 0);
    rig.outer.rotation.y = 0;
    return p;
  }

  _disposeRoster() {
    for (const p of this.players) {
      if (p.rig) p.rig.dispose();
    }
    this.players = [];
  }

  _buildRoster(homeIdx, awayIdx) {
    this._disposeRoster();
    const teams = [homeIdx, awayIdx];
    const list = [];
    for (let side = 0; side < 2; side++) {
      const defs = teamPlayers(teams[side]);
      for (let l = 0; l < 2; l++) {
        list.push(this._makeRuntime(defs[l % defs.length], side, teams[side], side * 2 + l));
      }
    }
    this.players = list;
    this._byTeam = [list.slice(0, 2), list.slice(2, 4)];
  }

  _enterMenuWithTeams(home, away) {
    const n = TEAMS.length;
    let h = Number.isInteger(home) ? home : 0;
    let a = Number.isInteger(away) ? away : 1;
    h = clamp(h, 0, n - 1); a = clamp(a, 0, n - 1);
    if (a === h) a = (h + 1) % n;
    this.showcaseTeams = [h, a];
    this.homeIdx = h; this.awayIdx = a;
    this._buildRoster(h, a);
    const spots = [[-2.55, 2.0], [-1.05, 2.95], [1.35, 2.25], [2.95, 3.15]];
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      p.x = spots[i][0]; p.z = spots[i][1]; p.heading = 0.12 - i * 0.08;
      p.action = 'idle'; p.actionT = 0; p.actionDur = 0; p.stance = 'idle';
      p.rig.outer.position.set(p.x, 0, p.z);
      p.rig.outer.rotation.y = p.heading;
    }
    this.world.setTeams(h, a);
    this.phase = 'menu'; this.sub = 'menu';
    this.clockLeft = 0; this.scores = [0, 0]; this.period = 0; this.quarters = [];
    this.periodScore = [0, 0]; this.hornPending = false; this.endingPeriod = false;
    this.tip = null; this.dead = null; this.replay = null; this.finalInfo = null; this.pendingRebound = null;
    this.snapshots = []; this._preReplay = null;
    this.ball.state = 'menu'; this.ball.shot = null; this.ball.pass = null; this.ball.holder = null;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.group.visible = true; this.ball.group.scale.setScalar(1);
    this.ball.hot = false; this.ballAura.group.visible = false;
    this.ball.mat.emissiveIntensity = 0.16;
    this.hype = 0.34;
    this.indicator.group.visible = false;
    if (this.ui) {
      this.ui.showHUD(false);
      this.ui.setReplay(false);
      this.ui.hideBreak();
      this.ui.hideFinal();
      this.ui.setShotMeter(null);
      this.ui.clearCallout();
      this.ui.setHint('');
    }
    this._hintText = '';
  }

  enterMenu() {
    const teams = this.config ? [this.config.home, this.config.away] : this.showcaseTeams;
    this.config = null;
    this.paused = false;
    this._enterMenuWithTeams(teams[0], teams[1]);
  }

  previewTeams(home, away) {
    if (this.phase !== 'menu') return;
    if (this.homeIdx === home && this.awayIdx === away && this.showcaseTeams[0] === home) return;
    this._enterMenuWithTeams(home, away);
  }

  startMatch(options = {}) {
    const n = TEAMS.length;
    let home = Number.isInteger(options.home) ? options.home : 0;
    let away = Number.isInteger(options.away) ? options.away : 1;
    home = ((home % n) + n) % n; away = ((away % n) + n) % n;
    if (away === home) away = (home + 1) % n;
    let mode = options.mode === '2p' || options.mode === '1p' || options.mode === 'cpu' ? options.mode : '1p';
    if (options.cpu) mode = 'cpu';
    let diffKey = mode === 'cpu' ? 'showtime' : (DIFFICULTIES[options.difficulty] && options.difficulty !== 'showtime' ? options.difficulty : 'allstar');
    const controllers = mode === '2p' ? [0, 1] : mode === 'cpu' ? [-1, -1] : [0, -1];
    const selectedDiff = DIFFICULTIES[diffKey];
    this.selectedDiff = diffKey;
    this.controllers = controllers;
    this.teamDiff = [
      controllers[0] >= 0 ? DIFFICULTIES.allstar : selectedDiff,
      controllers[1] >= 0 ? DIFFICULTIES.allstar : selectedDiff,
    ];
    this.config = {
      home, away, mode, difficulty: diffKey, controllers,
      seed: options.seed ?? `${Date.now()}-${Math.random()}`,
      music: options.music || (mode === 'cpu' ? 'film' : 'game'),
      modeLabel: options.modeLabel || (mode === 'cpu' ? 'CPU SHOWCASE' : mode === '2p' ? '2P VERSUS' : '1P VS CPU'),
    };
    this.homeIdx = home; this.awayIdx = away;
    this.rng = mulberry32(hashSeed(this.config.seed));
    this.teamStyle = [TEAM_STYLE[TEAMS[home].id], TEAM_STYLE[TEAMS[away].id]];

    this.fastMode = false;
    this.paused = false;
    this.stateTime = 0;
    this.scores = [0, 0];
    this.period = 0;
    this.quarters = [];
    this.periodScore = [0, 0];
    this.clockLeft = RULES.quarterSeconds;
    this.shotClock = RULES.shotClock;
    this.possession = 0;
    this.suddenDeath = false;
    this.hornPending = false;
    this.endingPeriod = false;
    this.manualSwitch = [0, 0];
    this.activeLocal = [0, 2];
    this.tip = null; this.dead = null; this.replay = null; this.finalInfo = null; this.pendingRebound = null;
    this.snapshots = []; this._preReplay = null;
    this._prevClockSec = 99;
    this._lastMeter = null;
    this._resultHold = 0;
    this.hype = 0.42;

    this._buildRoster(home, away);
    this.world.setTeams(home, away);

    if (this.ui) {
      this.ui.hideMenus();
      this.ui.setReplay(false);
      this.ui.hideBreak();
      this.ui.hideFinal();
      this.ui.hidePause();
      this.ui.setShotMeter(null);
      this.ui.clearCallout();
      this.ui.setHint('');
      this._hintText = '';
      this.ui.configureMatch({
        home, away, mode, difficulty: diffKey, controllers,
        players: this.players.map((p) => p.def),
      });
      this.ui.showHUD(true);
    }
    this._sfx('startMusic', this.config.music);
    this._startTipOff();
    return this;
  }

  debugFastForward(seconds = 60, maxSteps = 60000) {
    const wasFast = this.fastMode;
    this.fastMode = true;
    const steps = Math.max(1, Math.min(maxSteps, Math.ceil(seconds * 30)));
    for (let i = 0; i < steps; i++) {
      if (this.phase === 'menu' || this.phase === 'final') break;
      this.update(1 / 30, ZERO_CONTROLS);
    }
    this.fastMode = wasFast;
    const muted = !!(this.ui && this.ui.muted);
    if (!wasFast) this.audio.setMuted(muted);
    if (this.fastMode) this.audio.setMuted(true);
    return { phase: this.phase, clock: this.clock, quarter: this.quarter, score: this.score };
  }

  /* ------------------------------------------------------------------ */
  /*  helpers: court / player math                                       */
  /* ------------------------------------------------------------------ */

  _dirOf(side) {
    return side === 0 ? 1 : -1;
  }

  _hoopOf(side) {
    return this._dirOf(side) * COURT.hoopX;
  }

  _sideOfHoopX(hx) {
    return hx >= 0 ? 0 : 1;
  }

  _attackX(p) {
    return this._dirOf(p.side) * COURT.hoopX;
  }

  _onOwnHalf(p) {
    return p.x * this._dirOf(p.side) < 0.1;
  }

  _isCourtSide(p) {
    const d = this._dirOf(p.side) * p.x;
    return d > 0.6;
  }

  _distToHoop(p) {
    return Math.hypot(this._hoopOf(p.side) - p.x, p.z);
  }

  _weightedPick(items) {
    return pickWeighted(this.rng, items);
  }

  _padFor(p) {
    if (!this.config) return null;
    const ctrl = this.controllers[p.side];
    if (ctrl < 0) return null;
    if (p.controlled) return ctrl === 1 ? this._curControls?.p2 || ZERO_PAD : this._curControls?.p1 || ZERO_PAD;
    return null;
  }

  _diffForAI(p) {
    return this.teamDiff[p.side];
  }

  _diffForActor(p) {
    return p.controlled ? HUMAN_DIFF : this.teamDiff[p.side];
  }

  /* ------------------------------------------------------------------ */
  /*  period / possession flow                                           */
  /* ------------------------------------------------------------------ */

  _resetPlayerStance(p) {
    p.hasBall = false;
    p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
    p.chargeActive = false; p.chargeT = 0; p.chargePct = 0;
    p.jump = null; p.jumpKind = null; p.dunkData = null; p.dunkVariant = null;
    p.passKind = null; p.oopTarget = null; p.oopPasser = null; p.oopPasserIdx = -1;
    p.oopRunStarted = false; p.chargeType = 'jumper';
    p.stumbleT = 0; p.vx = 0; p.vz = 0; p.y = 0;
    p.lastPassFrom = null; p.receiveT = -99;
    p.ai.plan = 'idle'; p.ai.planT = 0; p.ai.spot = null;
    p.rig.outer.position.y = 0;
  }

  _resetPlayersForStoppage() {
    for (const p of this.players) {
      this._resetPlayerStance(p);
      p.stance = 'idle';
    }
  }

  _startTipOff() {
    if (this.phase === 'break' && this.ui) this.ui.hideBreak();
    this.phase = 'tipoff';
    this.sub = 'tipoff';
    this.endingPeriod = false;
    this.hornPending = false;
    this.replay = null;
    this.dead = null;
    this.pendingRebound = null;
    this.ball.shot = null;
    this.ball.pass = null;
    this.ball.holder = null;
    this.ball.dunkP = null;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.looseT = 0;
    this.ballAura.group.visible = false;
    this.ball.hot = false;
    this.ball.group.visible = true;
    this.ball.group.scale.setScalar(1);
    this.ball.group.rotation.set(0, 0, 0);
    this.shotClock = RULES.shotClock;
    this.clockLeft = this.period < RULES.periods ? RULES.quarterSeconds : RULES.overtimeSeconds;
    this._prevClockSec = 99;
    this.snapshots = [];
    this._snapAcc = 0;
    this._preReplay = null;
    this.manualSwitch = [0, 0];
    this.manualTarget = [-1, -1];
    this._setHint('');
    this.indicator.group.visible = false;
    if (this.ui) {
      this.ui.setReplay(false);
      this.ui.setShotMeter(null);
      this.ui.clearCallout();
      this.ui.hideBreak();
    }

    for (const p of this.players) {
      this._resetPlayerStance(p);
      p.onFire = false; p.streak = 0; p.aura.group.visible = false;
      p.stance = 'idle';
    }
    const homeCenter = this.players[1], awayCenter = this.players[3];
    const homeGuard = this.players[0], awayGuard = this.players[2];
    homeGuard.x = -3.1; homeGuard.z = 1.25;
    awayGuard.x = 3.1; awayGuard.z = -1.25;
    homeCenter.x = -0.78; homeCenter.z = 0;
    awayCenter.x = 0.78; awayCenter.z = 0;
    for (const p of this.players) {
      const tx = (p === homeCenter || p === awayCenter) ? (p.side === 0 ? -0.78 : 0.78) : 0;
      const tz = (p === homeCenter || p === awayCenter) ? 0 : (p.side === 0 ? 0.4 : -0.4);
      p.heading = Math.atan2(tx - p.x, tz - p.z);
      p.rig.outer.position.set(p.x, 0, p.z);
      p.rig.outer.rotation.y = p.heading;
      p.rig.outer.position.y = 0;
    }
    this.activeLocal = [homeGuard.idx, awayGuard.idx];

    const wC = Math.pow(homeCenter.def.stats.pwr * 0.55 + homeCenter.def.height * 4 + this.rng() * 2.2, 1.0);
    const wA = Math.pow(awayCenter.def.stats.pwr * 0.55 + awayCenter.def.height * 4 + this.rng() * 2.2, 1.0);
    const winner = this.rng() * (wC + wA) < wC ? homeCenter : awayCenter;
    const receiver = winner === homeCenter ? homeGuard : awayGuard;
    this.possession = winner.side;
    this.tip = {
      t: 0, jumped: false, launched: false, winner, receiver,
      catchX: winner.side === 0 ? -1.45 : 1.45,
      catchZ: winner.side === 0 ? 0.55 : -0.55,
      recvX: receiver.x, recvZ: receiver.z,
      tipFrom: this.ball.tipFrom, tipTo: this.ball.tipTo,
    };
    this.ball.state = 'tip';
    this.ball.holder = null;
    this.ball.lastTeam = winner.side;
    this.ball.group.position.set(0, 2.95, 0);
    this.ball.group.rotation.set(0, 0, 0);
    this.hype = Math.max(this.hype, 0.5);
    this._sfx('tipWhistle');
    this._sfx('crowdCheer', 0.5);
  }

  _updateTipOff(dt) {
    const tip = this.tip;
    if (!tip) { this._startTipOff(); return; }
    tip.t += dt;
    const centers = [this.players[1], this.players[3]];
    if (tip.t >= 0.32 && !tip.jumped) {
      tip.jumped = true;
      for (const c of centers) {
        c.action = 'tip'; c.actionT = 0; c.actionDur = 0.92;
        c.jump = { kind: 'tip', t: 0, dur: 0.92, h: 1.02 };
      }
      this._sfx('jump');
    }
    for (const c of centers) {
      if (c.jump) {
        c.actionT += dt;
        c.jump.t += dt;
        const k = clamp(c.jump.t / c.jump.dur, 0, 1);
        c.y = 4 * c.jump.h * k * (1 - k);
        c.rig.outer.position.y = c.y;
        if (k >= 1) { c.jump = null; c.action = 'idle'; c.actionT = 0; c.actionDur = 0; c.y = 0; c.rig.outer.position.y = 0; }
      }
    }
    const recv = tip.receiver;
    if (tip.t >= 0.72 && !tip.launched) {
      tip.launched = true;
      tip.tipFrom.set(0, 3.05, 0);
      tip.tipTo.set(tip.catchX, 1.34 * recv.rig.heightScale, tip.catchZ);
      this.ball.state = 'tipFlight';
      recv.action = 'run'; recv.actionDur = 0; recv.actionT = 0;
      this._sfx('pass');
    }
    if (tip.launched) {
      const u = clamp((tip.t - 0.72) / 0.8, 0, 1);
      const e = easeOutCubic(u);
      recv.x = lerp(tip.recvX, tip.catchX, e);
      recv.z = lerp(tip.recvZ, tip.catchZ, e);
      recv.vx = 0; recv.vz = 0;
      recv.heading = Math.atan2(-recv.x, -recv.z);
      recv.rig.outer.position.set(recv.x, 0, recv.z);
      recv.rig.outer.rotation.y = recv.heading;
      const bp = this.ball.group.position;
      bp.x = lerp(tip.tipFrom.x, tip.tipTo.x, e);
      bp.z = lerp(tip.tipFrom.z, tip.tipTo.z, e);
      bp.y = lerp(tip.tipFrom.y, tip.tipTo.y, e) + 4 * 1.08 * u * (1 - u);
      this.ball.group.rotation.x -= dt * 9;
      this.ball.group.rotation.z += dt * 5;
    }
    if (tip.t >= 1.52) {
      recv.x = tip.catchX; recv.z = tip.catchZ;
      recv.heading = Math.atan2(-recv.x, -recv.z);
      recv.rig.outer.position.set(recv.x, 0, recv.z);
      recv.action = 'idle'; recv.actionT = 0; recv.actionDur = 0;
      recv.hasBall = true;
      recv.receiveT = -99;
      this.ball.state = 'held';
      this.ball.holder = recv;
      this.tip = null;
      this.possession = recv.side;
      this.activeLocal[recv.side] = recv.idx;
      this.phase = 'play';
      this.sub = 'live';
      this.shotClock = RULES.shotClock;
      this._callout('TIP-OFF!', `${TEAMS[this.homeIdx].abbr} vs ${TEAMS[this.awayIdx].abbr}`, {
        kind: 'generic', priority: 3, duration: 1.25, sound: 'none',
        voiceText: pickOne(this.rng, VOICE_LINES.tip),
      });
    }
  }

  _hasPendingAttempt() {
    if (this.ball.state === 'shot' || this.ball.state === 'dunk') return true;
    if (this.ball.state === 'pass' && this.ball.pass && this.ball.pass.oop) return true;
    for (const p of this.players) if (p.action === 'dunk' || (p.dunkData && !p.dunkData.resolved)) return true;
    return false;
  }

  _onHorn() {
    this._sfx('buzzer');
    if (this._hasPendingAttempt()) {
      this.hornPending = true;
      if (this.ball.shot) this.ball.shot.buzzer = true;
      return;
    }
    this._finishPeriod();
  }

  _checkClockAndShotClock(dt) {
    if (this.hornPending) return;
    this.clockLeft = Math.max(0, this.clockLeft - dt);
    const held = this.ball.state === 'held';
    const normalPass = this.ball.state === 'pass' && this.ball.pass && !this.ball.pass.oop;
    const ticks = held || normalPass;
    if (ticks) this.shotClock = Math.max(0, this.shotClock - dt);
    const cs = Math.ceil(this.clockLeft);
    if (this.clockLeft <= 5.02 && cs !== this._prevClockSec && cs > 0) {
      this._prevClockSec = cs;
      this._sfx('tick');
    }
    if (this.clockLeft <= 0) {
      this.clockLeft = 0;
      this._onHorn();
      return;
    }
    if (ticks && this.shotClock <= 0) {
      this.shotClock = 0;
      this._shotClockViolation();
    }
  }

  _shotClockViolation() {
    const holder = this.ball.holder;
    this._sfx('shotclockBuzzer');
    this._sfx('crowdOoh');
    this._callout('SHOT CLOCK VIOLATION!', 'TURNOVER', {
      kind: 'generic', priority: 5, duration: 1.45, sound: 'none',
      voiceText: pickOne(this.rng, VOICE_LINES.shotclock),
    });
    for (const p of this.players) {
      if (p.chargeActive) this._cancelCharge(p);
      if (p.action === 'charge') { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
    }
    const bx = holder ? holder.x : 0;
    const bz = holder ? holder.z : 0;
    this.ball.state = 'drop';
    this.ball.holder = null;
    this.ball.pass = null;
    this.ball.shot = null;
    this.ball.group.position.set(bx, 0.4, bz);
    this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
    for (const p of this.players) p.hasBall = false;
    this._beginDead('violation', 1 - this.possession, 1.05, null, false);
  }

  _beginDead(reason, nextTeam, duration, replayEvent = null, endGame = false) {
    this.sub = 'dead';
    this.dead = {
      t: 0, dur: duration, nextTeam, reason, replayEvent, replayStarted: false, endGame,
    };
    this.pendingRebound = null;
    this.ball.pass = null;
    this.ball.holder = null;
    for (const p of this.players) {
      p.hasBall = false;
      if (p.chargeActive) this._cancelCharge(p);
      if (p.action === 'charge') { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
    }
    if (this.ui) this.ui.setShotMeter(null);
    this._setHint('');
  }

  _updateDead(dt) {
    const d = this.dead;
    if (!d) { this._inbound(this.possession); return; }
    d.t += dt;
    if (this.ball.state !== 'loose' && this.ball.state !== 'drop') {
      if (this.ball.state === 'held') this.ball.state = 'drop';
    }
    this._advanceAll(dt, false);
    this._updateBall(dt, false);
    if (d.t >= 0.55 && d.replayEvent && !d.replayStarted) {
      d.replayStarted = true;
      if (this._tryStartReplay(d.replayEvent, 'dead')) return;
    }
    if (d.t >= d.dur) {
      if (d.endGame) { this._finishPeriod(); return; }
      this._inbound(d.nextTeam);
    }
  }

  _inbound(team) {
    team = team === 0 ? 0 : 1;
    this.phase = 'play';
    this.sub = 'live';
    this.dead = null;
    this.replay = null;
    this.pendingRebound = null;
    this.possession = team;
    this.shotClock = RULES.shotClock;
    this.endingPeriod = false;
    if (this.ui) {
      this.ui.setReplay(false);
      this.ui.setShotMeter(null);
      this.ui.hideBreak();
      this.ui.hideFinal();
    }
    this._setHint('');
    this.ball.shot = null;
    this.ball.pass = null;
    this.ball.holder = null;
    this.ball.dunkP = null;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.looseT = 0;
    this.ball.group.visible = true;
    this.ball.group.scale.setScalar(1);
    this.ball.state = 'held';
    this.ball.lastTeam = team;
    this.ball.hot = false;
    this.ballAura.group.visible = false;
    this.indicator.group.visible = false;
    this.manualTarget = [-1, -1];
    this.snapshots = [];
    this._snapAcc = 0;

    const off = this._byTeam[team], def = this._byTeam[1 - team];
    const dir = this._dirOf(team);
    const spotsOff = [[-11.0 * dir, 0.9 * dir], [-8.9 * dir, -2.35 * dir]];
    const spotsDef = [[2.4 * dir, 0.8 * dir], [4.8 * dir, -1.9 * dir]];
    for (const p of this.players) {
      this._resetPlayerStance(p);
      p.stance = 'idle';
      p.heading = Math.atan2(p.side === team ? 0.5 * dir - p.x : -1 * dir, 0);
    }
    for (let l = 0; l < 2; l++) {
      const po = off[l], pd = def[l];
      po.x = spotsOff[l][0]; po.z = clamp(spotsOff[l][1], -6.5, 6.5);
      pd.x = spotsDef[l][0]; pd.z = clamp(spotsDef[l][1], -6.5, 6.5);
      po.heading = Math.atan2(0.2 * dir - po.x, -po.z * 0.2);
      pd.heading = Math.atan2(-pd.x, -pd.z);
      po.rig.outer.position.set(po.x, 0, po.z);
      pd.rig.outer.position.set(pd.x, 0, pd.z);
      po.rig.outer.rotation.y = po.heading;
      pd.rig.outer.rotation.y = pd.heading;
    }
    const guard = off[0];
    guard.hasBall = true;
    guard.receiveT = -99;
    guard.heading = Math.atan2(dir, 0);
    guard.rig.outer.rotation.y = guard.heading;
    this.ball.holder = guard;
    this.activeLocal[team] = guard.idx;
    this.activeLocal[1 - team] = def[0].idx;
    this.manualSwitch = [0, 0];
  }

  _extinguishAllFire() {
    for (const p of this.players) {
      p.onFire = false; p.streak = 0;
      p.aura.group.visible = false;
    }
    this.ball.hot = false;
    this.ballAura.group.visible = false;
  }

  _finishPeriod() {
    if (this.phase === 'final') return;
    const q = this.period;
    this.quarters.push([this.periodScore[0], this.periodScore[1]]);
    this.endingPeriod = false;
    this.hornPending = false;
    this.dead = null; this.replay = null; this.tip = null; this.pendingRebound = null;
    this.ball.shot = null; this.ball.pass = null; this.ball.holder = null;
    this.ball.state = 'hidden'; this.ball.group.visible = false; this.ball.hot = false;
    this.ballAura.group.visible = false;
    this.indicator.group.visible = false;
    this.snapshots = []; this._preReplay = null;
    this._extinguishAllFire();
    this._resetPlayersForStoppage();
    if (this.ui) {
      this.ui.setReplay(false);
      this.ui.setShotMeter(null);
      this.ui.clearCallout();
      this.ui.setHint('');
    }
    this._hintText = '';

    const reg = RULES.periods;
    const tied = this.scores[0] === this.scores[1];
    if (q + 1 >= reg) {
      if (tied) {
        if (this.suddenDeath) {
          this.period = q + 1;
          this._beginBreak('sudden', q, RULES.maxOvertimes + 1);
          return;
        }
        const overtimesPlayed = q + 1 - reg;
        if (overtimesPlayed >= RULES.maxOvertimes) {
          this.suddenDeath = true;
          this.period = q + 1;
          this._beginBreak('sudden', q, RULES.maxOvertimes);
          return;
        }
        this.period = q + 1;
        this._beginBreak('ot', q, overtimesPlayed + 1);
        return;
      }
      this._beginFinal();
      return;
    }
    this.period = q + 1;
    this._beginBreak(q === 1 ? 'halftime' : 'quarter', q, 0);
  }

  _beginBreak(kind, endedPeriod, otIndex = 0) {
    this.phase = 'break';
    this.sub = 'break';
    this.breakT = 0;
    this.breakDur = kind === 'halftime' ? 3.9 : 3.35;
    this.breakKind = kind;
    this.hornPending = false;
    this.dead = null; this.replay = null;
    this.ball.state = 'hidden'; this.ball.group.visible = false;
    this._resetPlayersForStoppage();
    const th = TEAMS[this.homeIdx], ta = TEAMS[this.awayIdx];
    const hs = this.scores[0], as = this.scores[1];
    let kicker = '', title = '', nextText = '', sub = '';
    const lead = Math.abs(hs - as);
    const leadTeam = hs > as ? th : ta;
    if (kind === 'halftime') {
      kicker = 'AFTER 2 QUARTERS'; title = 'HALFTIME';
      nextText = 'NEXT · 3RD QUARTER';
    } else if (kind === 'quarter') {
      kicker = `AFTER ${ordinal(endedPeriod + 1)} QUARTER`;
      title = `END OF ${ordinal(endedPeriod + 1)} QUARTER`;
      nextText = `NEXT · ${periodLabel(endedPeriod + 1, false)}`;
    } else if (kind === 'ot') {
      const endedOt = endedPeriod - RULES.periods + 1;
      kicker = endedPeriod < RULES.periods ? 'TIED AFTER REGULATION' : 'EXTRA BASKETBALL';
      title = endedPeriod < RULES.periods ? 'END OF 4TH QUARTER' : `END OF ${otName(endedOt)}`;
      nextText = `NEXT · ${otName(otIndex)}`;
    } else {
      kicker = 'OVERTIME EXHAUSTED'; title = 'SUDDEN DEATH';
      nextText = 'NEXT BUCKET WINS';
    }
    if (hs === as) sub = 'TIED UP — FREE BASKETBALL!';
    else sub = `${leadTeam.city} ${leadTeam.name} LEAD BY ${lead}`;
    const top = [...this.players].sort((a, b) => b.stats.pts - a.stats.pts)[0];
    const stats = `THIS PERIOD · ${th.abbr} ${this.periodScore[0]} — ${this.periodScore[1]} ${ta.abbr} &nbsp;·&nbsp; TOP SCORER · ${top ? top.def.short : '—'} ${top ? top.stats.pts : 0} PTS`;
    const html = `
      <div class="break-kicker">${kicker}</div>
      <div class="break-title">${title}</div>
      <div class="break-score">
        <div class="br-team"><span class="br-abbr">${th.abbr}</span><span class="br-name">${th.name}</span></div>
        <div class="br-num">${hs}</div>
        <div class="br-dash">—</div>
        <div class="br-num">${as}</div>
        <div class="br-team away"><span class="br-abbr">${ta.abbr}</span><span class="br-name">${ta.name}</span></div>
      </div>
      <div class="break-sub">${sub}</div>
      <div class="break-stats">${stats}</div>
      <div class="break-next">${nextText}</div>
      <div class="break-bar"><i></i></div>
    `;
    if (this.ui) this.ui.showBreak(html);
    this.hype = Math.max(0.3, this.hype * 0.8);
  }

  _updateBreak(dt) {
    this.breakT += dt;
    const pct = clamp(this.breakT / this.breakDur, 0, 1);
    if (this.ui && this.ui.$break) {
      const bar = this.ui.$break.querySelector('.break-bar i');
      if (bar) bar.style.width = `${(1 - pct) * 100}%`;
    }
    for (const p of this.players) {
      p.vx = 0; p.vz = 0;
    }
    if (this.breakT >= this.breakDur) {
      if (this.ui) this.ui.hideBreak();
      this._startTipOff();
    }
  }

  _beginFinal() {
    this.phase = 'final';
    this.sub = 'final';
    this.endingPeriod = false;
    this.hornPending = false;
    this.dead = null; this.replay = null; this.tip = null;
    this.ball.state = 'hidden'; this.ball.group.visible = false;
    this.ballAura.group.visible = false;
    this.indicator.group.visible = false;
    this.snapshots = [];
    this._extinguishAllFire();
    this._resetPlayersForStoppage();
    const winnerSide = this.scores[0] > this.scores[1] ? 0 : 1;
    const winnerTeam = winnerSide === 0 ? this.homeIdx : this.awayIdx;
    const winRoster = this.players.filter((p) => p.side === winnerSide);
    const loseRoster = this.players.filter((p) => p.side !== winnerSide);
    for (let i = 0; i < winRoster.length; i++) {
      const p = winRoster[i];
      p.x = -1.5 + i * 2.6; p.z = 2.0 + i * 0.5; p.heading = 0.35 - i * 0.2;
      p.action = 'celebrate'; p.actionT = i * 0.3; p.actionDur = 99; p.stance = 'idle';
      p.rig.outer.position.set(p.x, 0, p.z); p.rig.outer.rotation.y = p.heading;
    }
    for (let i = 0; i < loseRoster.length; i++) {
      const p = loseRoster[i];
      p.x = -1.8 + i * 2.8; p.z = -1.8 - i * 0.4; p.heading = 0.2 + i * 0.3;
      p.action = 'dejected'; p.actionT = 0; p.actionDur = 99; p.stance = 'idle';
      p.rig.outer.position.set(p.x, 0, p.z); p.rig.outer.rotation.y = p.heading;
    }
    this.finalInfo = {
      home: this.homeIdx, away: this.awayIdx,
      score: [this.scores[0], this.scores[1]],
      quarters: this.quarters.map((q) => [q[0], q[1]]),
      players: this.players.map((p) => ({
        name: p.def.name, team: p.teamIdx,
        pts: p.stats.pts, reb: p.stats.reb, ast: p.stats.ast, stl: p.stats.stl,
        blk: p.stats.blk, dunks: p.stats.dunks, tpm: p.stats.tpm,
      })),
      winner: winnerTeam,
      winnerSide,
      modeLabel: this.config ? this.config.modeLabel : 'EXHIBITION',
    };
    this._confettiT = 0;
    this.hype = 0.82;
    if (this.ui) {
      this.ui.setReplay(false);
      this.ui.setShotMeter(null);
      this.ui.clearCallout();
      this.ui.setHint('');
      this.ui.hideBreak();
      this.ui.showFinal(this.finalInfo);
    }
    this._hintText = '';
    this._sfx('finalBuzzer');
    this._sfx('crowdCheer', 1);
    this._sfx('startMusic', 'final');
    this._fxConfetti({ x: 0, y: 8.5, z: 0, r: 5.5 }, 150);
  }

  _updateFinal(dt) {
    this._confettiT -= dt;
    if (this._confettiT <= 0) {
      this._confettiT = 1.3;
      const cx = (this.rng() - 0.5) * 8;
      this._fxConfetti({ x: cx, y: 8.5, z: 2.5, r: 4.2 }, 55);
    }
    for (const p of this.players) this._advanceActions(p, dt, false);
  }

  /* ------------------------------------------------------------------ */
  /*  movement & intents                                                 */
  /* ------------------------------------------------------------------ */

  _other(p) {
    return this.players[p.idx ^ 1] || null;
  }

  _hasTurbo(p) {
    return p.onFire || (!p.turboLock && p.turbo > 1);
  }

  _isLocked(p) {
    if (p.stumbleT > 0) return true;
    const a = p.action;
    return a === 'charge' || a === 'jumpshot' || a === 'layup' || a === 'jump' || a === 'tip'
      || a === 'dunk' || a === 'steal' || a === 'shove' || a === 'pass' || a === 'stumble' || a === 'oopRun';
  }

  _turboMult(p) {
    if (p.onFire) return 1.34;
    if (p.wantTurbo && !p.turboLock && p.turbo > 0) return TURBO_BOOST;
    return 1;
  }

  _setMove(p, dx, dz, opts = {}) {
    p._moved = true;
    p.wantTurbo = !!opts.turbo;
    if (this.sub !== 'live' || this.phase !== 'play') return;
    if (p.stumbleT > 0 || this._isLocked(p)) return;
    const mag = Math.hypot(dx || 0, dz || 0);
    if (mag < 0.06) {
      p.vx = 0; p.vz = 0; p.moveSpeed = 0;
      return;
    }
    const base = 4.55 + p.def.stats.speed * 0.22;
    const mult = this._turboMult(p);
    const nx = dx / mag, nz = dz / mag;
    p.vx = nx * base * mult;
    p.vz = nz * base * mult;
    p.moveSpeed = base * mult;
    if (p.action === 'idle' || p.action === 'run') { p.action = 'run'; p.actionT = 0; p.actionDur = 0; }
  }

  _autoOopRun(p) {
    const t = p.oopTarget;
    p._moved = true;
    p.wantTurbo = false;
    if (!t) { p.vx = 0; p.vz = 0; return; }
    const dx = t.x - p.x, dz = t.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.2) { p.vx = 0; p.vz = 0; return; }
    const base = 4.55 + p.def.stats.speed * 0.22;
    const mult = p.onFire ? 1.34 : 1.16;
    p.vx = (dx / d) * base * mult;
    p.vz = (dz / d) * base * mult;
    p.heading = Math.atan2(dx, dz);
    p.action = 'oopRun';
    if (!p.oopRunStarted) { p.actionT = 0; p.oopRunStarted = true; }
  }

  _ensureMoves(dt) {
    for (const p of this.players) {
      const air = p.action === 'jump' || p.action === 'dunk' || p.action === 'tip';
      if (!p._moved && !air) {
        p.vx = damp(p.vx, 0, 15, dt);
        p.vz = damp(p.vz, 0, 15, dt);
      }
      if (p.stumbleT > 0) {
        p.vx *= Math.exp(-4.2 * dt);
        p.vz *= Math.exp(-4.2 * dt);
      }
    }
  }

  _updateTurbo(p, dt) {
    if (p.onFire) { p.turbo = 100; p.turboLock = false; return; }
    p.turbo = clamp(p.turbo, 0, 100);
    const using = p.wantTurbo && p._moved && (p.action === 'run' || p.action === 'idle' || p.action === 'oopRun') && Math.hypot(p.vx, p.vz) > 1.2;
    if (p.turboLock) {
      p.turbo = Math.min(100, p.turbo + TURBO_REGEN * dt);
      if (p.turbo >= 22) p.turboLock = false;
    } else if (using) {
      p.turbo -= TURBO_DRAIN * dt;
      if (p.turbo <= 0) { p.turbo = 0; p.turboLock = true; }
    } else {
      p.turbo = Math.min(100, p.turbo + TURBO_REGEN * dt);
    }
  }

  _integratePlayers(dt) {
    const live = this.sub === 'live';
    for (const p of this.players) {
      if (p.action === 'dunk') {
        p.vx = 0; p.vz = 0;
        p.rig.outer.position.set(p.x, p.y, p.z);
        p.rig.outer.rotation.y = p.heading;
        p.stance = 'idle';
        continue;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.x = clamp(p.x, -13.35, 13.35);
      p.z = clamp(p.z, -7.05, 7.05);
      const sp = Math.hypot(p.vx, p.vz);
      if (p.stumbleT <= 0) p.moveSpeed = sp;
      if (sp > 0.25 && p.stumbleT <= 0) {
        const target = Math.atan2(p.vx, p.vz);
        let d = target - p.heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        p.heading += d * (1 - Math.exp(-14 * dt));
        p.runPhase += dt * (3.0 + sp * 1.7);
        if (p.action === 'idle' || p.action === 'run') p.action = 'run';
      } else if (p.action === 'run' && sp <= 0.25) {
        p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
      }
      const defending = live && !p.hasBall && (
        (this.ball.state === 'held' && this.ball.holder && this.ball.holder.side !== p.side)
        || (this.ball.state === 'pass' && this.ball.pass && this.ball.pass.team !== p.side)
      );
      p.stance = defending ? 'defense' : 'idle';
    }
  }

  _separatePlayers() {
    const ps = this.players;
    const R = 1.16;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.action === 'dunk' && b.action === 'dunk') continue;
        let dx = b.x - a.x, dz = b.z - a.z;
        let d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d < 0.0001) { dx = (i % 2 ? 1 : -1) * 0.01; dz = 0.01; d = 0.014; }
        const nx = dx / d, nz = dz / d;
        const push = (R - d);
        if (a.action === 'dunk') { b.x += nx * push; b.z += nz * push; }
        else if (b.action === 'dunk') { a.x -= nx * push; a.z -= nz * push; }
        else {
          a.x -= nx * push * 0.5; a.z -= nz * push * 0.5;
          b.x += nx * push * 0.5; b.z += nz * push * 0.5;
        }
        a.x = clamp(a.x, -13.35, 13.35); a.z = clamp(a.z, -7.05, 7.05);
        b.x = clamp(b.x, -13.35, 13.35); b.z = clamp(b.z, -7.05, 7.05);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  control assignment / human input                                   */
  /* ------------------------------------------------------------------ */

  _nearestToPoint(team, x, z) {
    let best = null, bd = Infinity;
    for (const p of team) {
      if (p.stumbleT > 0.4) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best || team[0];
  }

  _assignControl(dt) {
    if (!this.manualTarget) { this.manualTarget = [-1, -1]; this.manualSwitch = [0, 0]; }
    const b = this.ball;
    const holder = b.state === 'held' ? b.holder : null;
    for (let side = 0; side < 2; side++) {
      const team = this._byTeam[side];
      const hasHuman = this.controllers[side] >= 0;
      if (this.manualSwitch[side] > 0) {
        this.manualSwitch[side] = Math.max(0, this.manualSwitch[side] - (dt || 0));
        if (this.manualSwitch[side] <= 0) this.manualTarget[side] = -1;
      }
      if (!hasHuman) {
        for (const p of team) p.controlled = false;
        continue;
      }
      let desired = null;
      if (this.manualSwitch[side] > 0 && this.manualTarget[side] >= 0) {
        desired = team.find((p) => p.idx === this.manualTarget[side]) || null;
      }
      if (b.state === 'held' && holder && holder.side === side) desired = holder;
      else if (b.state === 'dunk' && b.dunkP && b.dunkP.side === side) desired = b.dunkP;
      else if (b.state === 'pass' && b.pass && b.pass.team === side) desired = b.pass.receiver;
      else if (!desired) {
        if (b.state === 'held' && holder) {
          desired = this._nearestToPoint(team, holder.x + holder.vx * 0.16, holder.z + holder.vz * 0.16);
        } else {
          desired = this._nearestToPoint(team, b.group.position.x, b.group.position.z);
        }
      }
      const looseLike = b.state === 'loose' || b.state === 'shot' || b.state === 'drop' || (b.state === 'pass' && b.pass && b.pass.team !== side);
      if (looseLike && !(this.manualSwitch[side] > 0)) {
        const cur = team.find((p) => p.idx === this.activeLocal[side]);
        if (cur && desired && cur !== desired) {
          const tx = b.group.position.x, tz = b.group.position.z;
          const dc = Math.hypot(cur.x - tx, cur.z - tz);
          const dd = Math.hypot(desired.x - tx, desired.z - tz);
          if (dc - dd < 0.42) desired = cur;
        }
      }
      if (desired) this.activeLocal[side] = desired.idx;
      for (const p of team) p.controlled = p.idx === this.activeLocal[side];
    }
  }

  _manualSwitch(p) {
    if (!this.players[p.idx]) return;
    const team = this._byTeam[p.side];
    if (this.controllers[p.side] < 0) return;
    const other = team[0] === p ? team[1] : team[0];
    if (!other) return;
    if (!this.manualTarget) { this.manualTarget = [-1, -1]; this.manualSwitch = [0, 0]; }
    this.activeLocal[p.side] = other.idx;
    this.manualSwitch[p.side] = 1.45;
    this.manualTarget[p.side] = other.idx;
    p.controlled = false;
    other.controlled = true;
    this._sfx('uiMove');
  }

  _isDefenseContext(p) {
    const b = this.ball;
    if (b.state === 'held') return !!(b.holder && b.holder.side !== p.side);
    if (b.state === 'dunk') return !!(b.dunkP && b.dunkP.side !== p.side);
    if (b.state === 'pass') return !!(b.pass && b.pass.team !== p.side);
    if (b.state === 'shot' || b.state === 'loose' || b.state === 'drop') return this.possession !== p.side;
    return false;
  }

  _jumpKindFor(p) {
    const b = this.ball;
    if (b.state === 'shot' && b.shot) return b.shot.flightT < 0.78 ? 'block' : 'rebound';
    if (b.state === 'loose' || b.state === 'drop') return 'rebound';
    return 'block';
  }

  _humanControl(p, pad, dt) {
    const b = this.ball;
    if (b.state === 'held' && b.holder === p) {
      if (pad.passPressed) {
        if (p.chargeActive) this._cancelCharge(p);
        this._tryPassHuman(p);
        return;
      }
      if (p.chargeActive) {
        p.wantTurbo = false;
        if (pad.shootReleased) { this._releaseShot(p); return; }
        if (pad.hustlePressed) { this._cancelCharge(p); this._tryShove(p, false); }
        return;
      }
      this._setMove(p, pad.x, pad.y, { turbo: pad.turbo });
      if (pad.shootPressed) {
        this._tryStartShot(p, { turbo: pad.turbo && this._hasTurbo(p) });
        return;
      }
      if (pad.hustlePressed) this._tryShove(p, false);
      return;
    }
    if (this._isDefenseContext(p)) {
      this._setMove(p, pad.x, pad.y, { turbo: pad.turbo });
      if (pad.passPressed) { this._manualSwitch(p); return; }
      if (pad.shootPressed) { this._tryJump(p, this._jumpKindFor(p)); return; }
      if (pad.hustlePressed) {
        if (pad.turbo) this._tryShove(p, true);
        else this._trySteal(p);
      }
      return;
    }
    this._setMove(p, pad.x, pad.y, { turbo: pad.turbo });
    if (pad.shootPressed) { this._tryJump(p, 'rebound'); return; }
    if (pad.hustlePressed) this._tryShove(p, false);
  }

  _updateLive(dt, controls) {
    this._curControls = controls || ZERO_CONTROLS;
    this._frameDt = dt;
    if (this.sub === 'dead') { this._updateDead(dt); return; }
    if (this.sub === 'replay') { this._updateReplay(dt); return; }
    if (this.sub !== 'live') return;

    this._checkClockAndShotClock(dt);
    if (this.phase !== 'play') return;
    if (this.sub !== 'live') {
      this._advanceAll(dt, false);
      this._updateBall(dt, false);
      return;
    }
    this._assignControl(dt);
    for (const p of this.players) { p._moved = false; p.wantTurbo = false; }

    const activeSet = new Set();
    for (let side = 0; side < 2; side++) {
      const ctrl = this.controllers[side];
      if (ctrl < 0) continue;
      const p = this.players[this.activeLocal[side]];
      if (!p || p.side !== side) continue;
      activeSet.add(p);
      p.controlled = true;
      const pad = (ctrl === 1 ? this._curControls.p2 : this._curControls.p1) || ZERO_PAD;
      if (p.action === 'oopRun' && p.oopTarget && this.ball.state === 'pass') {
        this._autoOopRun(p);
      } else {
        this._humanControl(p, pad, dt);
      }
    }
    for (const p of this.players) {
      if (this.controllers[p.side] < 0) p.controlled = false;
      if (activeSet.has(p)) continue;
      if (this.controllers[p.side] >= 0) {
        const active = this.players[this.activeLocal[p.side]];
        if (active && p.idx === active.idx) continue;
      }
      this._runAI(p, dt);
    }
    this._ensureMoves(dt);
    for (const p of this.players) this._updateTurbo(p, dt);
    this._advanceAll(dt, true);
    if (this.phase !== 'play' || this.sub === 'break') return;
    this._integratePlayers(dt);
    this._separatePlayers();
    this._updateBall(dt, true);

    this._emberT = (this._emberT || 0) - dt;
    if (this._emberT <= 0) {
      this._emberT = 0.07;
      for (const p of this.players) {
        if (p.onFire) this._fxEmbers({ x: p.x, y: 1.3 + p.y, z: p.z }, 1, true);
      }
      if (this.ball.hot) this._fxEmbers(this.ball.group.position, 1, true);
    }
  }

  /* ------------------------------------------------------------------ */
  /*  timers / actions                                                   */
  /* ------------------------------------------------------------------ */

  _airHeight(p) {
    if (p.action === 'jump' || p.action === 'tip') {
      if (!p.jump) return 0;
      const k = clamp(p.jump.t / p.jump.dur, 0, 1);
      return 4 * p.jump.h * k * (1 - k);
    }
    if (p.action === 'jumpshot') {
      const k = clamp(p.actionT / Math.max(0.01, p.actionDur), 0, 1);
      return 0.38 * Math.sin(Math.PI * k);
    }
    if (p.action === 'layup') {
      const k = clamp(p.actionT / Math.max(0.01, p.actionDur), 0, 1);
      return 0.52 * Math.sin(Math.PI * k);
    }
    if (p.action === 'dunk' && p.dunkData) {
      const d = p.dunkData;
      const k = clamp(p.actionT / d.dur, 0, 1);
      return 4 * d.peakH * k * (1 - k);
    }
    return 0;
  }

  _finishJump(p) {
    p.jump = null; p.jumpKind = null;
    p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
    p.y = 0; p.rig.outer.position.y = 0;
    this._sfx('land');
    if (!this.fastMode) this._fxDust({ x: p.x, y: 0.05, z: p.z }, 4);
  }

  _advanceActions(p, dt, live) {
    const ai = p.ai;
    ai.oopCD = Math.max(0, ai.oopCD - dt);
    ai.laneCD = Math.max(0, ai.laneCD - dt);
    ai.stealTryCD = Math.max(0, ai.stealTryCD - dt);
    ai.shoveCD = Math.max(0, ai.shoveCD - dt);
    ai.jumpCD = Math.max(0, ai.jumpCD - dt);
    ai.afterPass = Math.max(0, ai.afterPass - dt);
    ai.planT += dt;
    ai.cutCD = Math.max(0, ai.cutCD - dt);

    if (p.stumbleT > 0) {
      p.stumbleT = Math.max(0, p.stumbleT - dt);
      if (p.stumbleT <= 0 && p.action === 'stumble') {
        p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
      }
    }
    p.actionT += dt;

    if (p.chargeActive) {
      p.chargeT += dt;
      p.action = 'charge'; p.actionT = p.chargeT; p.actionDur = 0;
      const info = this._shotInfo(p, p.chargeType);
      const win = info.window;
      if (live && this.ball.state === 'held' && this.ball.holder === p) {
        if (!p.controlled && p.chargeT >= (p.ai.releaseT || win.max)) {
          this._releaseShot(p);
          return;
        }
        if (p.chargeT > win.max + 0.025) {
          this._releaseShot(p);
          return;
        }
      } else if (!live) {
        this._cancelCharge(p);
      }
    }

    switch (p.action) {
      case 'jump':
      case 'tip':
        if (p.jump) {
          p.jump.t = p.actionT;
          if (p.actionT >= p.actionDur) this._finishJump(p);
        } else if (p.actionT >= p.actionDur && p.actionDur > 0) {
          p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
        }
        break;
      case 'dunk':
        if (p.dunkData) this._advanceDunkPlayer(p);
        if (p.action === 'dunk' && p.actionT >= p.actionDur) {
          p.dunkData = null;
          p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
        }
        break;
      case 'jumpshot':
      case 'layup':
        if (p.actionT >= p.actionDur) { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
        break;
      case 'steal':
      case 'shove':
      case 'pass':
        if (p.actionDur > 0 && p.actionT >= p.actionDur) { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
        break;
      case 'charge':
        if (!p.chargeActive) { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
        break;
      case 'stumble':
        if (p.stumbleT <= 0) { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
        break;
      default:
        break;
    }
    p.y = this._airHeight(p);
    p.rig.outer.position.y = p.y;
  }

  _advanceAll(dt, live) {
    for (const p of this.players) this._advanceActions(p, dt, live);
  }

  /* ------------------------------------------------------------------ */
  /*  shooting                                                           */
  /* ------------------------------------------------------------------ */

  _shotInfo(p, type) {
    const s = p.def.stats;
    const dist = this._distToHoop(p);
    if (type === 'layup') {
      return {
        key: 'layup', label: 'LAY-UP', points: 2, cap: 0.34, window: SHOT_WINDOWS.layup,
        base: 0.64 + (s.sht - 6) * 0.016 + (s.speed - 6) * 0.012 + (s.pwr - 6) * 0.008, dist,
      };
    }
    const three = dist > COURT.threeR || (Math.abs(p.z) >= COURT.cornerZ && Math.abs(p.x) > 11);
    if (three) {
      return {
        key: 'three', label: 'THREE', points: 3, cap: 0.25, window: SHOT_WINDOWS.jumper,
        base: 0.35 + (s.tp - 6) * 0.026 + (s.sht - 6) * 0.006, dist,
      };
    }
    return {
      key: 'mid', label: 'MID-RANGE', points: 2, cap: 0.3, window: SHOT_WINDOWS.jumper,
      base: 0.47 + (s.sht - 6) * 0.024 + (s.speed - 6) * 0.004, dist,
    };
  }

  _timingForPct(pct, win) {
    if (pct >= win.greenStart && pct <= win.greenEnd) return { label: 'green', mod: 0.11 };
    if (pct >= win.goodStart && pct <= win.goodEnd) return { label: 'good', mod: 0.04 };
    if (pct < win.goodStart) return { label: 'early', mod: -0.12 };
    return { label: 'late', mod: -0.14 };
  }

  _computeContest(p) {
    let best = 0;
    const hx = this._hoopOf(p.side);
    const thx = hx - p.x, thz = -p.z;
    const thn = Math.hypot(thx, thz) || 1;
    for (const d of this.players) {
      if (d.side === p.side || d.stumbleT > 0) continue;
      const dx = d.x - p.x, dz = d.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.15) continue;
      const front = clamp((dx * thx + dz * thz) / (Math.max(dist, 0.01) * thn), -0.25, 1);
      let c = clamp(1 - dist / 3.15, 0, 1) * (0.32 + 0.68 * front) * (0.55 + d.def.stats.def * 0.06);
      const diff = this._diffForActor(d);
      c *= diff.contest;
      if (d.action === 'jump') c *= 1.32;
      if (c > best) best = c;
    }
    return clamp(best, 0, 1.45);
  }

  _shotProb(p, type, pct, contest) {
    const info = this._shotInfo(p, type);
    const tm = this._timingForPct(pct, info.window);
    let prob = info.base + tm.mod + (p.onFire ? 0.09 : 0);
    const spd = Math.hypot(p.vx, p.vz);
    if (type !== 'layup' && spd > 1.8) prob -= 0.05;
    if (info.key === 'three' && info.dist > 8.6) prob -= clamp(0.03 + (info.dist - 8.6) * 0.035, 0.03, 0.16);
    prob -= contest * info.cap;
    return { prob: clamp(prob, 0.04, 0.97), timing: tm.label, timingMod: tm.mod, contest, info };
  }

  _pickCpuRelease(p) {
    const info = this._shotInfo(p, p.chargeType);
    const win = info.window;
    const diff = this.teamDiff[p.side];
    const green = clamp(diff.green, 0.2, 0.97);
    const center = (win.greenStart + win.greenEnd) / 2;
    const gw = win.greenEnd - win.greenStart;
    let pct;
    if (this.rng() < green) {
      pct = center + (this.rng() - 0.5) * gw * 0.72;
    } else {
      const r = this.rng();
      if (r < 0.58) pct = lerp(win.goodStart, win.goodEnd, 0.12 + this.rng() * 0.76);
      else if (r < 0.8) pct = win.goodStart - 0.025 - this.rng() * Math.max(0.04, win.goodStart - 0.06);
      else pct = win.goodEnd + 0.025 + this.rng() * Math.max(0.05, win.max - win.goodEnd - 0.04);
    }
    pct = clamp(pct, 0.04, 0.985);
    if (this.shotClock <= 0.9) {
      const urg = Math.max(0.08, (this.shotClock - 0.15) / win.max);
      if (urg < pct) pct = urg;
    }
    return pct;
  }

  _startCharge(p, type) {
    const win = this._shotInfo(p, type).window;
    p.chargeActive = true;
    p.chargeT = 0;
    p.chargeType = type;
    p.chargePct = 0;
    p.action = 'charge'; p.actionT = 0; p.actionDur = 0;
    p.vx = 0; p.vz = 0;
    p.jump = null; p.jumpKind = null;
    const hx = this._hoopOf(p.side);
    p.heading = Math.atan2(hx - p.x, -p.z);
    if (!p.controlled) {
      const pct = this._pickCpuRelease(p);
      p.ai.releaseAt = pct;
      p.ai.releaseT = pct * win.max;
    } else {
      p.ai.releaseT = 999;
    }
  }

  _cancelCharge(p) {
    p.chargeActive = false;
    p.chargeT = 0; p.chargePct = 0; p.chargeForced = false;
    if (p.action === 'charge') { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
  }

  _dunkRange(p, hasTurbo) {
    if (hasTurbo) return 3.12 + p.def.stats.speed * 0.055 + (p.onFire ? 0.42 : 0);
    return 2.12 + (p.def.stats.pwr - 5) * 0.055 + (p.onFire ? 0.2 : 0);
  }

  _tryStartShot(p, opts = {}) {
    if (p.stumbleT > 0 || p.chargeActive) return false;
    if (this.ball.state !== 'held' || this.ball.holder !== p) return false;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const dist = this._distToHoop(p);
    const fwd = dir * p.x;
    const onSide = fwd > 0.8 && fwd < COURT.hoopX - 0.3;
    const hasTurbo = opts.turbo !== undefined ? opts.turbo : this._hasTurbo(p);
    if (!opts.forceJumper) {
      if (onSide && dist <= this._dunkRange(p, hasTurbo)) {
        this._startDunk(p, {});
        return true;
      }
      if (onSide && dist <= 4.65) {
        this._startCharge(p, 'layup');
        return true;
      }
    }
    this._startCharge(p, 'jumper');
    return true;
  }

  _chooseDunkVariant(p, opts = {}) {
    if (opts.oop) return 'oop';
    if (opts.poster) return 'poster';
    const s = p.def.stats;
    const pool = [];
    const base = p.def.dunkStyle;
    if (base) pool.push({ v: base, w: 4 });
    if (s.speed >= 8) pool.push({ v: 'windmill', w: 2 }, { v: 'spin360', w: 1.6 });
    if (s.pwr >= 8) pool.push({ v: 'tomahawk', w: 2 }, { v: 'twohand', w: 1.5 });
    if (p.def.pos === 'GUARD' || s.speed >= 9) pool.push({ v: 'reverse', w: 1.4 });
    if (p.def.pos === 'FORWARD' || p.def.pos === 'CENTER') pool.push({ v: 'poster', w: 0.7 });
    if (base === 'twohand') pool.push({ v: 'twohand', w: 1 });
    return this._weightedPick(pool);
  }

  _releaseShot(p) {
    if (!p.chargeActive) return null;
    if (this.ball.state !== 'held' || this.ball.holder !== p) { this._cancelCharge(p); return null; }
    const type = p.chargeType;
    const info = this._shotInfo(p, type);
    const win = info.window;
    const pct = clamp(p.chargeT / win.max, 0, 1.05);
    const contest = this._computeContest(p);
    const pr = this._shotProb(p, type, pct, contest);
    const willMake = this.rng() < pr.prob;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const dist = info.dist;
    const isThree = info.key === 'three';

    p.chargeActive = false;
    p.chargeT = 0; p.chargePct = 0; p.chargeForced = false;
    p.stats.fga += 1;
    if (isThree) p.stats.tpa += 1;
    const hx = hoopX;
    p.heading = Math.atan2(hx - p.x, -p.z);

    const forward = 0.28;
    const startX = p.x + Math.sin(p.heading) * forward;
    const startZ = p.z + Math.cos(p.heading) * forward;
    const startY = p.y + (type === 'layup' ? 1.66 : 1.92) * p.rig.heightScale;

    let targetX = hoopX - dir * 0.03;
    let targetY = COURT.rimY - 0.04;
    let targetZ = (this.rng() - 0.5) * 0.05;
    if (!willMake) {
      const sideSign = this.rng() < 0.5 ? -1 : 1;
      const hard = this.rng() < 0.3;
      let offZ = sideSign * (0.17 + this.rng() * 0.14);
      if (hard) offZ = sideSign * (0.29 + this.rng() * 0.11);
      if (isThree) offZ *= 1.16;
      targetX = hoopX - dir * (this.rng() < 0.35 ? 0.1 + this.rng() * 0.12 : 0.04);
      targetZ = offZ;
    }
    const flightDur = type === 'layup' ? 0.42 + dist * 0.032 : 0.58 + dist * 0.058 + (isThree ? 0.05 : 0);
    const arc = type === 'layup' ? 0.26 + dist * 0.028 : 0.66 + dist * 0.095 + (isThree ? 0.04 : 0);

    p.hasBall = false;
    p.vx = 0; p.vz = 0;
    p.jump = null; p.jumpKind = null;
    p.action = type === 'layup' ? 'layup' : 'jumpshot';
    p.actionT = 0; p.actionDur = type === 'layup' ? 0.62 : 0.64;
    p._moved = true;

    const b = this.ball;
    const s = {
      key: info.key, label: info.label, points: info.points, shooter: p, team: p.side,
      prob: pr.prob, timing: pr.timing, contest, dist, willMake, onFire: p.onFire,
      start: { x: startX, y: startY, z: startZ }, target: { x: targetX, y: targetY, z: targetZ },
      arc, flightDur, flightT: 0, resolved: false, releasedT: this.stateTime,
      buzzer: this.hornPending || this.clockLeft <= 0.012, blockTried: null,
    };
    b.state = 'shot'; b.holder = null; b.pass = null; b.dunkP = null; b.shot = s;
    b.vx = b.vy = b.vz = 0; b.looseT = 0; b.lastTeam = p.side;
    b.group.visible = true; b.group.scale.setScalar(1);
    b.group.position.set(startX, startY, startZ);
    if (this.ui) this.ui.setShotMeter(null);
    this._sfx(type === 'layup' ? 'layup' : 'shootRelease');
    return s;
  }

  _awardPoints(p, points, info = {}) {
    this.scores[p.side] += points;
    this.periodScore[p.side] += points;
    p.stats.pts += points;
    p.stats.fgm += 1;
    if (!info.noFga) p.stats.fga += 1;
    if (info.three) p.stats.tpm += 1;
    if (info.dunk) p.stats.dunks += 1;

    let assister = null;
    if (info.passer && info.passer !== p && info.passer.side === p.side) assister = info.passer;
    else if (p.lastPassFrom && p.lastPassFrom !== p && p.lastPassFrom.side === p.side && this.stateTime - p.receiveT < 4.6) assister = p.lastPassFrom;
    let assisted = false;
    if (assister && !info.noAssist) { assister.stats.ast += 1; assisted = true; }
    p.lastPassFrom = null;

    p.streak = (p.streak || 0) + 1;
    let heated = false, ignited = false;
    if (p.streak === 2) heated = true;
    if (p.streak >= 3) {
      if (!p.onFire) ignited = true;
      p.onFire = true;
    }
    return { assisted, assister, heated, ignited, streak: p.streak };
  }

  _breakStreak(p) {
    p.streak = 0;
    if (p.onFire) {
      p.onFire = false;
      p.aura.group.visible = false;
    }
  }

  _applyFireResult(p, res) {
    if (res.ignited) {
      p.turbo = 100; p.turboLock = false;
      p.aura.group.visible = true;
      this._sfx('fireIgnite');
      this._fxFireBurst({ x: p.x, y: 1.8 + p.y, z: p.z }, 46);
      this._fxRing(p.x, 0.08, p.z, '#ff8a1a', 0.5, 3.3, 0.65);
      this.hype = clamp(this.hype + 0.25, 0, 1);
      this._callout('ON FIRE!', `${p.def.name} IS COOKING`, {
        kind: 'fire', priority: 10, duration: 1.7, sound: 'fire',
        voiceText: pickOne(this.rng, VOICE_LINES.fire),
      });
    } else if (res.heated) {
      this._sfx('fireIgnite');
      this._callout('HEATING UP!', `${p.def.name} · 2 IN A ROW`, {
        kind: 'heating', priority: 7, duration: 1.3, sound: 'heating',
        voiceText: pickOne(this.rng, VOICE_LINES.heating),
      });
    }
  }

  _makeReplayEvent(p, opts = {}) {
    const f = opts.focus || { x: p.x, z: p.z };
    return {
      time: this.stateTime, span: opts.span ?? 1.2,
      focus: { x: f.x, z: f.z }, angle: opts.angle || 'COURTSIDE CAM',
      type: opts.type || 'play',
    };
  }

  /* ------------------------------------------------------------------ */
  /*  dunks                                                              */
  /* ------------------------------------------------------------------ */

  _startDunk(p, opts = {}) {
    const oop = !!opts.oop;
    if (p.stumbleT > 0) return false;
    if (!oop && !(this.ball.state === 'held' && this.ball.holder === p)) return false;
    if (p.chargeActive) this._cancelCharge(p);
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    let nearest = 9, nearestOpp = null;
    for (const q of this.players) {
      if (q.side === p.side) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < nearest) { nearest = d; nearestOpp = q; }
    }
    const poster = !oop && nearest < 1.95;
    const variant = this._chooseDunkVariant(p, { oop, poster });
    const targetX = hoopX - dir * (0.76 + this.rng() * 0.1);
    let targetZ = p.z * 0.24 + (this.rng() - 0.5) * 0.32;
    if (oop && p.oopTarget) targetZ = lerp(targetZ, p.oopTarget.z * 0.3, 0.7);
    targetZ = clamp(targetZ, -1.25, 1.25);
    const dur = oop ? 0.92 : 1.0;
    const scoreAt = 0.56;
    const peakH = 1.06 + clamp((p.def.height - 1.9) * 0.65, 0, 0.35) + (oop ? 0.12 : 0);

    p.action = 'dunk'; p.actionT = 0; p.actionDur = dur;
    p.dunkVariant = variant; p.dunkScoreAt = scoreAt;
    p.dunkData = {
      variant, oop, passer: opts.passer || null,
      fromX: p.x, fromZ: p.z, targetX, targetZ, peakH, dur, scoreAt,
      resolved: false, poster, blocker: null,
    };
    p.hasBall = false;
    p.vx = 0; p.vz = 0; p.jump = null; p.jumpKind = null;
    p.stumbleT = 0; p.oopTarget = null; p.oopPasser = null;
    p.stats.fga += 1;
    p.heading = Math.atan2(hoopX - p.x, -p.z);
    p._moved = true;
    if (p.controlled) this.activeLocal[p.side] = p.idx;

    const b = this.ball;
    b.state = 'dunk'; b.holder = null; b.shot = null; b.pass = null; b.dunkP = p;
    b.vx = b.vy = b.vz = 0; b.lastTeam = p.side; b.looseT = 0;
    b.group.visible = true; b.group.scale.setScalar(1);
    this.possession = p.side;
    if (this.ui) this.ui.setShotMeter(null);
    this._sfx('jump');
    this._fxDust({ x: p.x, y: 0.05, z: p.z }, 6);
    return true;
  }

  _advanceDunkPlayer(p) {
    const d = p.dunkData;
    if (!d) return;
    const k = clamp(p.actionT / d.dur, 0, 1);
    const u = easeOutCubic(clamp(k / d.scoreAt, 0, 1));
    p.x = lerp(d.fromX, d.targetX, u);
    p.z = lerp(d.fromZ, d.targetZ, u);
    p.y = this._airHeight(p);
    const hx = this._hoopOf(p.side);
    p.heading = Math.atan2(hx - p.x, -p.z);
    p.rig.outer.position.set(p.x, p.y, p.z);
    p.rig.outer.rotation.y = p.heading;
    if (!d.resolved && k >= d.scoreAt) this._resolveDunk(p);
  }

  _positionDunkBall(p) {
    const d = p.dunkData;
    const bp = this.ball.group.position;
    if (!d) return;
    const k = clamp(p.actionT / d.dur, 0, 1);
    const u = smoothstep(0.22, 0.6, k);
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const handX = p.x + Math.sin(p.heading) * 0.34;
    const handY = p.y + 1.92 * p.rig.heightScale;
    const handZ = p.z + Math.cos(p.heading) * 0.24;
    const rimY = COURT.rimY - 0.02;
    const rimX = hoopX - dir * 0.06;
    const rimZ = d.targetZ * 0.62;
    bp.x = lerp(handX, rimX, u);
    bp.z = lerp(handZ, rimZ, u);
    bp.y = lerp(handY, rimY, u) + Math.sin(Math.PI * u) * 0.18;
    this.ball.group.rotation.x -= 0.19;
    this.ball.group.rotation.z += 0.1;
  }

  _dropBallAt(x, y, z, vx, vy, vz, state = 'drop') {
    const b = this.ball;
    b.state = state;
    b.holder = null; b.shot = null; b.pass = null; b.dunkP = null;
    b.vx = vx; b.vy = vy; b.vz = vz; b.looseT = 0;
    b.group.position.set(x, y, z);
    b.group.visible = true; b.group.scale.setScalar(1);
  }

  _resolveDunk(p) {
    const d = p.dunkData;
    if (!d || d.resolved) return;
    d.resolved = true;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const hoopSide = dir > 0 ? 'right' : 'left';
    const b = this.ball;

    let blocker = null;
    for (const q of this.players) {
      if (q.side === p.side || q.stumbleT > 0) continue;
      if (q.action !== 'jump' || q.jumpKind !== 'block' || !q.jump) continue;
      const kk = q.jump.t / q.jump.dur;
      if (kk < 0.1 || kk > 0.95) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) > 1.9) continue;
      const diff = this._diffForActor(q);
      let chance = (0.07 + q.def.stats.def * 0.013 + q.def.stats.pwr * 0.004) * diff.block;
      if (d.oop) chance *= 1.1;
      if (d.poster) chance *= 0.45;
      chance = clamp(chance, 0.03, 0.45);
      if (this.rng() < chance) { blocker = q; break; }
    }

    if (blocker) {
      d.blocker = blocker;
      blocker.stats.blk += 1;
      const bx = p.x - hoopX, bz = p.z;
      const n = Math.hypot(bx, bz) || 1;
      b.state = 'loose'; b.holder = null; b.shot = null; b.pass = null; b.dunkP = null;
      b.group.position.set(p.x, Math.max(2.55, p.y + 1.25), p.z);
      b.vx = (bx / n) * 2.6 - dir * 1.1 + (this.rng() - 0.5) * 1.8;
      b.vz = (bz / n) * 2.4 + (this.rng() - 0.5) * 2.4 - Math.sign(p.z || 1) * 0.8;
      b.vy = 1.4 + this.rng() * 1.8;
      b.looseT = 0; b.lastTeam = p.side;
      this.pendingRebound = null;
      this._breakStreak(p);
      this._sfx('block'); this._sfx('crowdOoh');
      this._fxRing(p.x, Math.max(2.2, p.y + 1), p.z, TEAMS[blocker.teamIdx].primary, 0.3, 2.0, 0.45);
      this._fxSparks({ x: p.x, y: p.y + 1.2, z: p.z }, { count: 14, color: [1, 0.85, 0.5], speed: 3.0 });
      this._callout('REJECTED!', `${blocker.def.name} · ${TEAMS[blocker.teamIdx].abbr}`, {
        kind: 'block', priority: 7, duration: 1.35, sound: 'block',
        voiceText: pickOne(this.rng, VOICE_LINES.block),
      });
      this._feedback('BLOCKED!', 'DENIED AT THE RIM', 'block');
      this.hype = clamp(this.hype + 0.22, 0, 1);
      return;
    }

    const res = this._awardPoints(p, 2, { dunk: true, noFga: true, passer: d.passer });
    this._dropBallAt(hoopX - dir * 0.06, COURT.rimY - 0.04, 0, -dir * 0.35, -0.8, (this.rng() - 0.5) * 0.5, 'drop');
    this.world.kickNet(hoopSide, d.poster ? 1.8 : 1.45, 0);
    this.world.shakeHoop(hoopSide, d.poster ? 1.8 : 1.15);
    this._sfx('dunk');
    this._sfx('crowdCheer', 1);
    this._fxRing(hoopX, COURT.rimY + 0.05, 0, TEAMS[p.teamIdx].rimColor, 0.4, 3.8, 0.6);
    this._fxSparks({ x: hoopX - dir * 0.1, y: COURT.rimY, z: 0 }, { count: 24, color: [1, 0.65, 0.25], speed: 4.4 });
    this.hype = clamp(this.hype + 0.24, 0, 1);

    const main = d.oop ? 'ALLEY-OOP!' : (d.poster ? 'POSTERIZED!' : (DUNK_NAMES[d.variant] || 'SLAM DUNK!'));
    const sub = `${p.def.name} · ${TEAMS[p.teamIdx].abbr}${res.assisted ? ` · AST ${res.assister.def.short}` : ''}`;
    this._callout(main, sub, {
      kind: d.oop ? 'oop' : 'dunk',
      priority: d.poster ? 9 : 8,
      duration: 1.45,
      sound: 'dunk',
      voiceText: pickOne(this.rng, VOICE_LINES[d.oop ? 'oop' : 'dunk']),
    });
    this._applyFireResult(p, res);

    if (d.poster) {
      for (const q of this.players) {
        if (q.side === p.side || q.stumbleT > 0 || q.action === 'dunk') continue;
        const dx = q.x - p.x, dz = q.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.5) {
          const n = dist || 1;
          this._applyStumble(q, 0.55, (dx / n) * 2.8 + (this.rng() - 0.5) * 0.8, (dz / n) * 2.8);
          this._sfx('land');
        }
      }
    }

    const evt = this._makeReplayEvent(p, {
      type: 'dunk', span: 1.22, focus: { x: hoopX, z: 0 }, angle: 'RIM CAM',
    });
    const endGame = this.suddenDeath || this.hornPending;
    this._beginDead('dunk', 1 - p.side, 0.95, evt, endGame);
  }

  /* ------------------------------------------------------------------ */
  /*  shot flight / blocks / goaltending                                 */
  /* ------------------------------------------------------------------ */

  _updateShotFlight(dt) {
    const b = this.ball;
    const s = b.shot;
    if (!s) return;
    s.flightT += dt / s.flightDur;
    const u = clamp(s.flightT, 0, 1);
    const e = u;
    const bp = b.group.position;
    bp.x = lerp(s.start.x, s.target.x, e);
    bp.z = lerp(s.start.z, s.target.z, e);
    bp.y = lerp(s.start.y, s.target.y, e) + s.arc * 4 * e * (1 - e);
    b.group.rotation.x -= dt * 8.5;
    b.group.rotation.z += dt * 3.2;
    if (u > 0.03) this._checkBlockContact(s);
    if (s.resolved) return;
    if (u >= 1) this._resolveShot(s);
  }

  _checkBlockContact(s) {
    if (s.resolved) return;
    const b = this.ball;
    const bp = b.group.position;
    const k = s.flightT;
    if (k < 0.035) return;
    for (const d of this.players) {
      if (d.side === s.team || d.stumbleT > 0) continue;
      if (d.action !== 'jump' || !d.jump) continue;
      const j = d.jump;
      const kk = j.t / j.dur;
      if (kk < 0.06 || kk > 0.97) continue;
      const dx = bp.x - d.x, dz = bp.z - d.z;
      const horiz = Math.hypot(dx, dz);
      const handY = d.y + 2.42 * d.rig.heightScale;
      if (k > 0.8 && s.willMake && horiz < 1.0 && bp.y > 2.72 && bp.y < 3.72 && bp.y <= handY + 0.48) {
        this._goaltend(d, s);
        return;
      }
      if (j.kind !== 'block') continue;
      if (horiz > 1.16) continue;
      if (bp.y > handY + 0.28 || bp.y < d.y + 1.35) continue;
      if (!s.blockTried) s.blockTried = [];
      if (s.blockTried.includes(d.idx)) continue;
      s.blockTried.push(d.idx);
      const diff = this._diffForActor(d);
      const timing = clamp(1.08 - Math.abs(kk - 0.46) * 1.2, 0.4, 1.08);
      let chance = (0.17 + d.def.stats.def * 0.042 + d.def.stats.pwr * 0.004) * diff.block * timing;
      if (s.key === 'layup') chance *= 0.86;
      else if (s.key === 'three') chance *= 0.82;
      chance = clamp(chance, 0.03, 0.9);
      if (this.rng() < chance) {
        this._blockShot(d, s);
        return;
      }
    }
  }

  _blockShot(d, s) {
    s.resolved = true;
    const p = s.shooter;
    const b = this.ball;
    const bp = { x: b.group.position.x, y: b.group.position.y, z: b.group.position.z };
    const dir = this._dirOf(p.side);
    b.shot = null; b.holder = null; b.pass = null; b.dunkP = null;
    b.state = 'loose'; b.lastTeam = p.side; b.looseT = 0;
    b.vx = -dir * (1.4 + this.rng() * 2.6) + (this.rng() - 0.5) * 1.2;
    b.vy = 1.1 + this.rng() * 2.1;
    b.vz = (this.rng() - 0.5) * 4.4;
    b.group.position.set(bp.x, bp.y, bp.z);
    const wasFire = p.onFire;
    this._breakStreak(p);
    d.stats.blk += 1;
    this.pendingRebound = null;
    this._sfx('block'); this._sfx('crowdOoh');
    if (wasFire) this._sfx('crowdGroan');
    this._fxRing(bp.x, Math.max(1.2, bp.y), bp.z, TEAMS[d.teamIdx].primary, 0.25, 1.8, 0.4);
    this._fxSparks(bp, { count: 14, color: [1, 0.85, 0.5], speed: 3.2 });
    this._callout('REJECTED!', `${d.def.name} · ${TEAMS[d.teamIdx].abbr}`, {
      kind: 'block', priority: 7, duration: 1.35, sound: 'block',
      voiceText: pickOne(this.rng, VOICE_LINES.block),
    });
    this._feedback('BLOCKED!', wasFire ? 'FIRE EXTINGUISHED' : 'SHOT DENIED', 'block');
    this.hype = clamp(this.hype + 0.18, 0, 1);
    if (this.hornPending) this._finishPeriod();
  }

  _goaltend(d, s) {
    s.resolved = true;
    const p = s.shooter;
    const b = this.ball;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const hoopSide = dir > 0 ? 'right' : 'left';
    b.shot = null;
    const res = this._awardPoints(p, s.points, { three: s.key === 'three', noFga: true });
    this._callout('GOALTENDING!', `BASKET COUNTS · ${p.def.name}`, {
      kind: 'generic', priority: 8, duration: 1.55, sound: 'goaltend',
      voiceText: pickOne(this.rng, VOICE_LINES.goaltend),
    });
    this._applyFireResult(p, res);
    this._sfx('crowdGroan'); this._sfx('crowdOoh');
    this.world.kickNet(hoopSide, 0.7, 0);
    this._dropBallAt(hoopX - dir * 0.03, COURT.rimY - 0.05, (this.rng() - 0.5) * 0.04, -dir * 0.3, -0.8, 0.1, 'drop');
    this.hype = clamp(this.hype + 0.12, 0, 1);
    const evt = this._makeReplayEvent(p, { type: 'goaltend', span: 1.1, focus: { x: hoopX, z: 0 }, angle: 'RIM CAM' });
    const endGame = this.suddenDeath || this.hornPending;
    this._beginDead('goaltend', 1 - p.side, 0.95, evt, endGame);
  }

  _resolveShot(s) {
    if (s.resolved) return;
    s.resolved = true;
    const p = s.shooter;
    const b = this.ball;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const hoopSide = dir > 0 ? 'right' : 'left';
    b.shot = null;

    if (s.willMake) {
      const res = this._awardPoints(p, s.points, { three: s.key === 'three', noFga: true });
      this._dropBallAt(hoopX - dir * 0.04, COURT.rimY - 0.06, (this.rng() - 0.5) * 0.05, -dir * 0.3, -0.7, (this.rng() - 0.5) * 0.4, 'drop');
      this.world.kickNet(hoopSide, s.key === 'three' ? 1.2 : 1.0, 0);
      this.world.shakeHoop(hoopSide, s.key === 'three' ? 0.45 : 0.3);
      this._sfx('swish');
      this._sfx('crowdCheer', s.key === 'three' ? 1 : 0.72);
      this._fxRing(hoopX, COURT.rimY + 0.05, 0, TEAMS[p.teamIdx].rimColor, 0.35, s.key === 'three' ? 3.4 : 2.6, 0.55);
      this._fxSparks({ x: hoopX - dir * 0.1, y: COURT.rimY, z: 0 }, {
        count: s.key === 'three' ? 20 : 12,
        color: s.key === 'three' ? [1, 0.85, 0.3] : [1, 0.6, 0.25],
      });
      this.hype = clamp(this.hype + (s.key === 'three' ? 0.2 : 0.09) + (s.timing === 'green' ? 0.03 : 0), 0, 1);
      const nameSub = `${p.def.name}${res.assisted ? ` · AST ${res.assister.def.short}` : ''}`;
      const isBuzzer = s.buzzer || this.hornPending;
      if (isBuzzer) {
        this.hornPending = true;
        this._callout('BUZZER BEATER!', `${p.def.name} · ${TEAMS[p.teamIdx].abbr}`, {
          kind: 'buzzer', priority: 9, duration: 1.65, sound: 'buzzer',
          voiceText: pickOne(this.rng, VOICE_LINES.buzzer),
        });
      } else if (s.key === 'three') {
        this._callout('SPLASH!', `${nameSub} · FROM DOWNTOWN`, {
          kind: 'three', priority: 6, duration: 1.35, sound: 'three',
          voiceText: pickOne(this.rng, s.onFire ? VOICE_LINES.threeFire : VOICE_LINES.three),
        });
      } else {
        const main = s.timing === 'green' ? 'GREEN!' : (s.key === 'layup' ? 'LAY-UP!' : 'BUCKET!');
        const sub = `${s.timing === 'green' ? 'PERFECT RELEASE' : s.timing === 'good' ? 'GOOD RELEASE' : 'COUNT IT'} · ${nameSub}`;
        this._feedback(main, sub, s.timing === 'green' ? 'green' : 'good');
      }
      this._applyFireResult(p, res);

      let evt = null;
      if (isBuzzer) {
        evt = this._makeReplayEvent(p, { type: 'buzzer', span: 1.35, focus: { x: hoopX, z: 0 }, angle: 'COURTSIDE CAM' });
      } else if (s.key === 'three') {
        evt = this._makeReplayEvent(p, {
          type: 'three', span: 1.2, focus: { x: (p.x + hoopX) * 0.5, z: p.z * 0.5 }, angle: 'BASELINE CAM',
        });
      }
      const endGame = this.suddenDeath || this.hornPending;
      this._beginDead(s.key, 1 - p.side, 0.95, evt, endGame);
      return;
    }

    const hadFire = p.onFire;
    this._breakStreak(p);
    const timingSub = s.timing === 'early' ? 'EARLY RELEASE' : s.timing === 'late' ? 'LATE RELEASE' : 'IN AND OUT';
    this._feedback(hadFire ? 'FIRE PUT OUT' : 'NO GOOD', timingSub, 'bad');
    this._sfx('rim');
    if (this.rng() < 0.4) this._sfx('backboard');

    const outSign = this.rng() < 0.5 ? -1 : 1;
    const px = clamp(s.target.x + (this.rng() - 0.5) * 0.1, -13.9, 13.9);
    const pz = clamp(s.target.z + outSign * 0.12, -1.3, 1.3);
    b.state = 'loose'; b.holder = null; b.pass = null; b.shot = null; b.dunkP = null;
    b.lastTeam = p.side; b.looseT = 0;
    b.group.position.set(px, COURT.rimY + (this.rng() - 0.5) * 0.08, pz);
    b.vx = -dir * (0.8 + this.rng() * 2.3) + (this.rng() - 0.5) * 1.2;
    b.vy = 1.2 + this.rng() * 2.2;
    b.vz = outSign * (1.0 + this.rng() * 2.5) + (this.rng() - 0.5) * 0.8;
    this.pendingRebound = {
      key: (this._rebKey = (this._rebKey || 0) + 1), team: p.side, shooter: p, time: this.stateTime,
    };
    this._fxSparks({ x: hoopX - dir * 0.1, y: COURT.rimY, z: s.target.z * 0.8 }, { count: 7, color: [1, 0.6, 0.3], speed: 2.4 });
    this._sfx('crowdOoh');
    if (hadFire) this._sfx('crowdGroan');
    this.hype = Math.max(0.26, this.hype - 0.03);
    if (this.hornPending) { this._finishPeriod(); return; }
  }

  /* ------------------------------------------------------------------ */
  /*  passing / alley-oops                                               */
  /* ------------------------------------------------------------------ */

  _canOop(p, mate) {
    if (!mate || mate === p || mate.side !== p.side) return false;
    if (mate.stumbleT > 0 || mate.chargeActive) return false;
    if (!(mate.action === 'idle' || mate.action === 'run')) return false;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const distMate = Math.hypot(hoopX - mate.x, mate.z);
    if (distMate > 4.35 || distMate < 1.15) return false;
    const fwdM = dir * mate.x;
    if (!(fwdM > 0.6 && fwdM < COURT.hoopX - 0.45)) return false;
    const distPasser = Math.hypot(hoopX - p.x, p.z);
    if (distPasser < 2.8) return false;
    return true;
  }

  _tryPassHuman(p) {
    const mate = this._other(p);
    if (!mate) return false;
    const oop = this._canOop(p, mate);
    return this._doPass(p, mate, { oop });
  }

  _doPass(p, mate, opts = {}) {
    const b = this.ball;
    if (!mate || b.state !== 'held' || b.holder !== p) return false;
    if (p.chargeActive) this._cancelCharge(p);
    const oop = !!opts.oop;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const h = p.rig.heightScale;
    p.hasBall = false;
    p.vx = 0; p.vz = 0; p.jump = null; p.jumpKind = null;
    p.action = 'pass'; p.actionT = 0; p.actionDur = 0.22; p.passKind = oop ? 'oop' : 'chest';
    p._moved = true;
    const sx = p.x + Math.sin(p.heading) * 0.3;
    const sy = p.y + (oop ? 1.62 : 1.25) * h;
    const sz = p.z + Math.cos(p.heading) * 0.25;
    let tx, ty, tz, dur, arc;
    if (oop) {
      tx = hoopX - dir * 0.62;
      ty = COURT.rimY + 0.46;
      tz = clamp(mate.z * 0.2 + (this.rng() - 0.5) * 0.28, -0.5, 0.5);
      const d = Math.hypot(tx - p.x, tz - p.z);
      dur = clamp(0.58 + d * 0.03, 0.58, 0.84);
      arc = 0.5;
    } else {
      tx = clamp(mate.x + mate.vx * 0.16, -13.2, 13.2);
      ty = 1.3 * mate.rig.heightScale;
      tz = clamp(mate.z + mate.vz * 0.16, -7, 7);
      const d = Math.hypot(tx - p.x, tz - p.z);
      dur = clamp(0.24 + d * 0.045, 0.26, 0.58);
      arc = clamp(0.1 + d * 0.03, 0.1, 0.32);
    }
    p.heading = Math.atan2((oop ? hoopX : mate.x) - p.x, (oop ? 0 : mate.z) - p.z);
    const pass = {
      from: p, receiver: mate, team: p.side, oop,
      start: { x: sx, y: sy, z: sz }, target: { x: tx, y: ty, z: tz },
      dur, t: 0, arc, interceptTried: [],
    };
    b.state = 'pass'; b.holder = null; b.shot = null; b.pass = pass; b.dunkP = null;
    b.vx = b.vy = b.vz = 0; b.lastTeam = p.side; b.looseT = 0;
    b.group.visible = true; b.group.scale.setScalar(1);
    b.group.position.set(sx, sy, sz);
    if (oop) {
      mate.action = 'oopRun'; mate.actionT = 0; mate.actionDur = 0; mate.oopRunStarted = false;
      mate.oopTarget = { x: tx - dir * 0.15, z: tz };
      mate.oopPasser = p; mate.oopPasserIdx = p.idx;
    }
    if (this.controllers[p.side] >= 0) {
      p.controlled = false; mate.controlled = true;
      this.activeLocal[p.side] = mate.idx;
      this.manualSwitch[p.side] = 0;
      if (this.manualTarget) this.manualTarget[p.side] = -1;
    }
    this._sfx('pass');
    return true;
  }

  _updatePass(dt) {
    const pass = this.ball.pass;
    if (!pass) return;
    const b = this.ball;
    pass.t += dt / pass.dur;
    const u = clamp(pass.t, 0, 1);
    const recv = pass.receiver;
    let tx = pass.target.x, ty = pass.target.y, tz = pass.target.z;
    if (!pass.oop) {
      const k = smoothstep(0.22, 1, u);
      tx = lerp(pass.target.x, clamp(recv.x + recv.vx * 0.08, -13.2, 13.2), k);
      tz = lerp(pass.target.z, clamp(recv.z + recv.vz * 0.08, -7, 7), k);
      ty = lerp(pass.target.y, 1.28 * recv.rig.heightScale, k);
    }
    const bp = b.group.position;
    bp.x = lerp(pass.start.x, tx, u);
    bp.z = lerp(pass.start.z, tz, u);
    bp.y = lerp(pass.start.y, ty, u) + 4 * pass.arc * u * (1 - u);
    b.group.rotation.x -= dt * 7;
    b.group.rotation.z += dt * 2.5;
    if (u >= 0.12 && u <= 0.96) {
      if (this._checkPassInterception(pass)) return;
    }
    if (u >= 1) this._catchPass(pass);
  }

  _checkPassInterception(pass) {
    const bp = this.ball.group.position;
    for (const d of this.players) {
      if (d.side === pass.team || d.stumbleT > 0) continue;
      if (!(d.action === 'idle' || d.action === 'run' || d.action === 'jump')) continue;
      if (d.ai.laneCD > 0) continue;
      if (pass.interceptTried.includes(d.idx)) continue;
      const horiz = Math.hypot(d.x - bp.x, d.z - bp.z);
      const reach = 1.08 + clamp((d.def.height - 1.9) * 0.2, 0, 0.16);
      if (horiz > reach) continue;
      const baseY = (d.y || 0);
      if (bp.y < baseY + 0.55 || bp.y > baseY + 2.95) continue;
      pass.interceptTried.push(d.idx);
      let chance;
      if (d.controlled) chance = 0.38;
      else {
        const diff = this._diffForActor(d);
        chance = (0.09 + d.def.stats.def * 0.02 + d.def.stats.speed * 0.006) * diff.steal;
      }
      chance *= (1 - clamp(pass.from.def.stats.hnd * 0.026, 0, 0.3));
      if (pass.oop) chance *= 0.7;
      if (pass.from.onFire) chance *= 0.75;
      chance = clamp(chance, 0.02, 0.55);
      if (this.rng() < chance) {
        this._interceptPass(d, pass);
        return true;
      }
    }
    return false;
  }

  _interceptPass(d, pass) {
    const b = this.ball;
    const mate = pass.receiver;
    b.pass = null;
    b.state = 'held'; b.holder = d; b.shot = null; b.dunkP = null;
    d.hasBall = true; d.receiveT = -99; d.lastPassFrom = null;
    if (d.action === 'jump') { /* keep jump anim */ }
    else { d.action = 'idle'; d.actionT = 0; d.actionDur = 0; }
    if (mate && mate.action === 'oopRun') {
      mate.action = 'idle'; mate.actionT = 0; mate.actionDur = 0;
      mate.oopTarget = null; mate.oopPasser = null; mate.oopRunStarted = false;
    }
    d.stats.stl += 1;
    this.possession = d.side;
    this.shotClock = RULES.shotClock;
    this.pendingRebound = null;
    const hx = this._hoopOf(d.side);
    if (d.action !== 'jump') d.heading = Math.atan2(hx - d.x, -d.z);
    d.ai.plan = 'idle'; d.ai.planT = 0; d.ai.afterPass = 0.4;
    if (this.controllers[d.side] >= 0) {
      this.activeLocal[d.side] = d.idx;
      this.manualSwitch[d.side] = 0;
      if (this.manualTarget) this.manualTarget[d.side] = -1;
    }
    this._sfx('steal'); this._sfx('crowdOoh');
    this._fxRing(d.x, 0.08, d.z, TEAMS[d.teamIdx].primary, 0.35, 2.3, 0.5);
    this._fxSparks({ x: d.x, y: 1.3, z: d.z }, { count: 10, color: [0.6, 1, 0.75], speed: 2.6 });
    this._callout('PICKED OFF!', `${d.def.name} · ${TEAMS[d.teamIdx].abbr}`, {
      kind: 'steal', priority: 6, duration: 1.3, sound: 'steal',
      voiceText: pickOne(this.rng, VOICE_LINES.stealLane),
    });
    this.hype = clamp(this.hype + 0.16, 0, 1);
    if (this.hornPending) this._finishPeriod();
  }

  _catchPass(pass) {
    const b = this.ball;
    const recv = pass.receiver;
    const from = pass.from;
    b.pass = null;
    if (pass.oop) { this._completeOop(pass); return; }
    if (recv.action === 'oopRun') {
      recv.action = 'idle'; recv.actionT = 0; recv.actionDur = 0;
      recv.oopTarget = null; recv.oopRunStarted = false;
    }
    recv.hasBall = true;
    recv.receiveT = this.stateTime;
    recv.lastPassFrom = from;
    recv.ai.plan = 'idle'; recv.ai.planT = 0; recv.ai.afterPass = 0.85;
    from.ai.afterPass = 0;
    b.state = 'held'; b.holder = recv; b.lastTeam = recv.side; b.dunkP = null;
    this.possession = recv.side;
    if (this.controllers[recv.side] >= 0) {
      recv.controlled = true;
      if (from.side === recv.side) from.controlled = false;
      this.activeLocal[recv.side] = recv.idx;
      this.manualSwitch[recv.side] = 0;
      if (this.manualTarget) this.manualTarget[recv.side] = -1;
    }
  }

  _completeOop(pass) {
    const recv = pass.receiver;
    const from = pass.from;
    const b = this.ball;
    recv.oopTarget = null; recv.oopRunStarted = false;
    recv.lastPassFrom = from; recv.receiveT = this.stateTime;
    recv.ai.plan = 'idle'; recv.ai.planT = 0; recv.ai.afterPass = 0.85;
    from.ai.afterPass = 0;
    if (recv.stumbleT > 0 || recv.action === 'stumble') {
      recv.action = 'idle'; recv.actionT = 0; recv.actionDur = 0;
      recv.hasBall = true; b.state = 'held'; b.holder = recv; this.possession = recv.side;
      return;
    }
    recv.hasBall = false;
    const ok = this._startDunk(recv, { oop: true, passer: from });
    if (!ok) {
      recv.action = 'idle'; recv.actionT = 0; recv.actionDur = 0;
      recv.hasBall = true; b.state = 'held'; b.holder = recv; this.possession = recv.side;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  jumps / steals / shoves                                            */
  /* ------------------------------------------------------------------ */

  _tryJump(p, kind = 'block') {
    if (p.stumbleT > 0 || p.jump || p.chargeActive) return false;
    if (p.ai.jumpCD > 0) return false;
    const a = p.action;
    if (!(a === 'idle' || a === 'run')) return false;
    const dur = kind === 'block' ? 0.72 : 0.64;
    const h = kind === 'block'
      ? 0.74 + clamp((p.def.height - 1.9) * 0.25, 0, 0.16)
      : 0.82 + clamp((p.def.height - 1.9) * 0.3, 0, 0.2);
    p.jumpKind = kind;
    p.ai.jumpCD = kind === 'block' ? 0.78 : 0.66;
    p.jump = { kind, t: 0, dur, h };
    p.action = 'jump'; p.actionT = 0; p.actionDur = dur;
    p._moved = true;
    this._sfx('jump');
    this._fxDust({ x: p.x, y: 0.05, z: p.z }, 4);
    return true;
  }

  _applyStumble(p, duration, ix = 0, iz = 0) {
    if (!p || p.action === 'dunk') return;
    if (p.chargeActive) this._cancelCharge(p);
    p.jump = null; p.jumpKind = null;
    p.y = 0; p.rig.outer.position.y = 0;
    p.dunkData = null; p.dunkVariant = null;
    p.oopTarget = null; p.oopPasser = null; p.oopRunStarted = false;
    p.passKind = null;
    p.stumbleT = Math.max(p.stumbleT, duration);
    p.action = 'stumble'; p.actionT = 0; p.actionDur = duration;
    p.vx = ix; p.vz = iz; p._moved = true;
  }

  _knockBallLoose(holder, vx, vz) {
    const b = this.ball;
    if (b.state !== 'held' || b.holder !== holder) return false;
    holder.hasBall = false;
    if (holder.chargeActive) this._cancelCharge(holder);
    if (holder.action === 'charge') { holder.action = 'idle'; holder.actionT = 0; holder.actionDur = 0; }
    b.holder = null; b.shot = null; b.pass = null; b.dunkP = null;
    b.state = 'loose'; b.lastTeam = holder.side; b.looseT = 0;
    this.pendingRebound = null;
    const h = holder.rig.heightScale;
    b.group.visible = true; b.group.scale.setScalar(1);
    b.group.position.set(holder.x + Math.sin(holder.heading) * 0.3, 0.95 * h, holder.z + Math.cos(holder.heading) * 0.3);
    b.vx = vx; b.vz = vz; b.vy = 1.2 + this.rng() * 0.9;
    return true;
  }

  _stealBall(d, holder) {
    const b = this.ball;
    holder.hasBall = false;
    const dx = holder.x - d.x, dz = holder.z - d.z;
    const n = Math.hypot(dx, dz) || 1;
    this._applyStumble(holder, 0.3, (dx / n) * 1.5, (dz / n) * 1.5);
    d.hasBall = true; d.receiveT = -99; d.lastPassFrom = null;
    d.stats.stl += 1;
    d.oopTarget = null; d.oopPasser = null; d.oopRunStarted = false;
    d.ai.plan = 'idle'; d.ai.planT = 0; d.ai.afterPass = 0;
    b.state = 'held'; b.holder = d; b.shot = null; b.pass = null; b.dunkP = null;
    b.lastTeam = d.side; b.vx = b.vy = b.vz = 0; b.looseT = 0;
    this.possession = d.side;
    this.shotClock = RULES.shotClock;
    this.pendingRebound = null;
    if (this.controllers[d.side] >= 0) {
      this.activeLocal[d.side] = d.idx;
      this.manualSwitch[d.side] = 0;
      if (this.manualTarget) this.manualTarget[d.side] = -1;
    }
    this._sfx('steal'); this._sfx('crowdOoh');
    this._fxRing(d.x, 0.08, d.z, TEAMS[d.teamIdx].primary, 0.35, 2.4, 0.5);
    this._fxSparks({ x: d.x, y: 1.2, z: d.z }, { count: 10, color: [0.6, 1, 0.75], speed: 2.8 });
    this._callout('PICKED HIS POCKET!', `${d.def.name} · ${TEAMS[d.teamIdx].abbr}`, {
      kind: 'steal', priority: 6, duration: 1.3, sound: 'steal',
      voiceText: pickOne(this.rng, VOICE_LINES.steal),
    });
    this._feedback('STOLEN!', `${d.def.short} TAKES IT AWAY`, 'block');
    this.hype = clamp(this.hype + 0.16, 0, 1);
  }

  _trySteal(d) {
    if (d.stumbleT > 0) return false;
    if (d.ai.stealTryCD > 0) return false;
    if (!(d.action === 'idle' || d.action === 'run')) return false;
    const holder = this.ball.state === 'held' ? this.ball.holder : null;
    d.ai.stealTryCD = 0.5;
    d.action = 'steal'; d.actionT = 0; d.actionDur = 0.3;
    d.vx = 0; d.vz = 0; d._moved = true;
    if (!holder || holder.side === d.side || holder.action === 'dunk') return false;
    d.heading = Math.atan2(holder.x - d.x, holder.z - d.z);
    const dist = Math.hypot(holder.x - d.x, holder.z - d.z);
    if (dist > 1.8) return false;
    const diff = this._diffForActor(d);
    const handPenalty = 1 - clamp(holder.def.stats.hnd * 0.026, 0, 0.28);
    let chance;
    if (d.controlled) chance = (0.16 + d.def.stats.def * 0.014) * handPenalty;
    else chance = (0.075 + d.def.stats.def * 0.013) * diff.steal * handPenalty;
    if (holder.chargeActive) chance *= 1.25;
    if (holder.onFire) chance *= 0.82;
    chance = clamp(chance, 0.02, 0.62);
    if (this.rng() < chance) {
      this._stealBall(d, holder);
      return true;
    }
    if (dist < 1.55 && this.rng() < 0.07 + d.def.stats.pwr * 0.004) {
      const dx = holder.x - d.x, dz = holder.z - d.z;
      const n = Math.hypot(dx, dz) || 1;
      if (this._knockBallLoose(holder, (dx / n) * 1.9 + (this.rng() - 0.5) * 1.4, (dz / n) * 1.9 + (this.rng() - 0.5) * 1.4)) {
        this._sfx('bounce');
      }
    }
    return false;
  }

  _findShoveTarget(p, defensive) {
    const b = this.ball;
    let best = null, bs = Infinity;
    for (const q of this.players) {
      if (q.side === p.side || q.stumbleT > 0 || q.action === 'dunk') continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      const range = defensive && q === b.holder ? 2.15 : 1.95;
      if (d > range) continue;
      let score = d;
      if (defensive && b.holder && q === b.holder) score -= 2.0;
      if (b.state === 'held' && b.holder === q) score -= 1.0;
      if (score < bs) { bs = score; best = q; }
    }
    return best;
  }

  _tryShove(p, defensive = false) {
    if (p.stumbleT > 0 || p.ai.shoveCD > 0) return false;
    if (!(p.action === 'idle' || p.action === 'run')) return false;
    p.ai.shoveCD = 0.95;
    p.action = 'shove'; p.actionT = 0; p.actionDur = 0.34;
    p.vx = 0; p.vz = 0; p._moved = true;
    const target = this._findShoveTarget(p, defensive);
    if (!target) { this._sfx('pass'); return false; }
    p.heading = Math.atan2(target.x - p.x, target.z - p.z);
    const pwrDiff = (p.def.stats.pwr - target.def.stats.pwr) * 0.055;
    let chance = 0.28 + pwrDiff + (p.onFire ? 0.12 : 0) - (defensive ? target.def.stats.def * 0.012 : 0);
    if (target.chargeActive) chance += 0.12;
    if (target.turbo < 30) chance += 0.08;
    chance = clamp(chance, 0.08, 0.82);
    const dx = target.x - p.x, dz = target.z - p.z;
    const n = Math.hypot(dx, dz) || 1;
    const nx = dx / n, nz = dz / n;
    if (this.rng() < chance) {
      if (this.ball.state === 'held' && this.ball.holder === target) {
        this._knockBallLoose(target, nx * (2.8 + this.rng() * 1.2), nz * (2.8 + this.rng() * 1.2));
      }
      this._applyStumble(target, 0.72, nx * 3.6, nz * 3.6);
      this._sfx('shove'); this._sfx('crowdOoh');
      this._fxDust({ x: target.x, y: 0.05, z: target.z }, 10);
      this._callout('GET OFF ME!', `${p.def.name} · ${TEAMS[p.teamIdx].abbr}`, {
        kind: 'shove', priority: 5, duration: 1.25, sound: 'shove',
        voiceText: pickOne(this.rng, VOICE_LINES.shove),
      });
      this.hype = clamp(this.hype + 0.12, 0, 1);
    } else {
      target.x = clamp(target.x + nx * 0.35, -13.35, 13.35);
      target.z = clamp(target.z + nz * 0.35, -7.05, 7.05);
      if (target.stumbleT <= 0 && (target.action === 'idle' || target.action === 'run')) {
        target.vx += nx * 1.3; target.vz += nz * 1.3;
      }
      this._sfx('shove');
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /*  ball                                                               */
  /* ------------------------------------------------------------------ */

  _positionHeldBall(p, dt) {
    const b = this.ball;
    const bp = b.group.position;
    const h = p.rig.heightScale;
    const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
    const speed = Math.hypot(p.vx, p.vz);
    if (p.chargeActive) {
      const lay = p.chargeType === 'layup';
      bp.x = p.x + sinH * (lay ? 0.26 : 0.2);
      bp.z = p.z + cosH * (lay ? 0.26 : 0.2);
      bp.y = p.y + (lay ? 1.72 : 1.4) * h;
      b.group.rotation.set(0.25, p.heading, 0.15);
    } else if (p.action === 'jump') {
      const k = clamp(p.actionT / Math.max(0.01, p.actionDur), 0, 1);
      bp.x = p.x + sinH * 0.2;
      bp.z = p.z + cosH * 0.2;
      bp.y = p.y + (1.55 + 0.35 * k) * h;
    } else {
      p.dribblePhase += dt * (1.8 + speed * 0.22);
      const bounce = Math.abs(Math.sin(p.dribblePhase * TAU));
      const side = 0.34 + 0.04 * Math.sin(p.dribblePhase * TAU * 2);
      bp.x = p.x + cosH * side + sinH * 0.12;
      bp.z = p.z - sinH * side + cosH * 0.12;
      bp.y = p.y + 0.2 + bounce * 0.62;
      b.group.rotation.x += dt * (1.3 + speed * 0.55);
      b.group.rotation.z += dt * 0.7;
    }
  }

  _pickupLoose(p) {
    const b = this.ball;
    const wasShotReb = !!this.pendingRebound;
    const offReb = wasShotReb && this.pendingRebound.team === p.side;
    if (wasShotReb) {
      this.shotClock = offReb ? Math.max(this.shotClock, RULES.offReboundShotClock) : RULES.shotClock;
    } else {
      this.shotClock = RULES.shotClock;
    }
    p.hasBall = true; p.receiveT = -99; p.lastPassFrom = null;
    p.stats.reb += 1;
    p.ai.plan = 'idle'; p.ai.planT = 0; p.ai.afterPass = 0.3;
    p.oopTarget = null; p.oopPasser = null; p.oopRunStarted = false; p.dunkData = null;
    b.state = 'held'; b.holder = p; b.lastTeam = p.side;
    b.vx = b.vy = b.vz = 0; b.looseT = 0;
    b.group.visible = true; b.group.scale.setScalar(1);
    this.possession = p.side;
    this.pendingRebound = null;
    const hx = this._hoopOf(p.side);
    if (p.action === 'jump') {
      // catch in the air
    } else {
      p.heading = Math.atan2(hx - p.x, -p.z);
      p.action = 'idle'; p.actionT = 0; p.actionDur = 0;
    }
    if (this.controllers[p.side] >= 0) {
      this.activeLocal[p.side] = p.idx;
      this.manualSwitch[p.side] = 0;
      if (this.manualTarget) this.manualTarget[p.side] = -1;
    }
    this.hype = clamp(this.hype + 0.04, 0, 1);
  }

  _ballOut() {
    const b = this.ball;
    const last = b.lastTeam === 0 || b.lastTeam === 1 ? b.lastTeam : this.possession;
    const next = 1 - last;
    this._sfx('bounce'); this._sfx('crowdOoh');
    b.state = 'drop'; b.holder = null; b.shot = null; b.pass = null; b.dunkP = null;
    b.vx = b.vy = b.vz = 0; b.looseT = 0;
    b.group.position.x = clamp(b.group.position.x, -13.6, 13.6);
    b.group.position.z = clamp(b.group.position.z, -7.2, 7.2);
    b.group.position.y = Math.max(COURT.ballR, b.group.position.y);
    this.pendingRebound = null;
    this._beginDead('out', next, 0.55, null, false);
  }

  _updateLooseBall(dt, live) {
    const b = this.ball;
    const bp = b.group.position;
    b.looseT = (b.looseT || 0) + dt;
    b.vy -= 10.5 * dt;
    bp.x += b.vx * dt;
    bp.y += b.vy * dt;
    bp.z += b.vz * dt;
    b.group.rotation.x -= b.vx * dt * 2.2;
    b.group.rotation.z += b.vz * dt * 2.2;
    const floor = COURT.ballR;
    if (bp.y < floor) {
      bp.y = floor;
      if (b.vy < -0.7) {
        b.vy = -b.vy * 0.58;
        this._sfx('bounce');
      } else b.vy = 0;
      b.vx *= 0.84; b.vz *= 0.84;
    }
    if (bp.y <= floor + 0.015) {
      const fr = Math.exp(-2.0 * dt);
      b.vx *= fr; b.vz *= fr;
      if (Math.hypot(b.vx, b.vz) < 0.15) { b.vx = 0; b.vz = 0; }
    }
    const outX = Math.abs(bp.x) > COURT.halfL + 0.22;
    const outZ = Math.abs(bp.z) > COURT.halfW + 0.22;
    if (outX || outZ) {
      if (live && this.sub === 'live' && this.phase === 'play') { this._ballOut(); return; }
      bp.x = clamp(bp.x, -COURT.halfL - 0.2, COURT.halfL + 0.2);
      bp.z = clamp(bp.z, -COURT.halfW - 0.2, COURT.halfW + 0.2);
      b.vx *= -0.3; b.vz *= -0.3;
    }
    if (!live) return;
    if (b.looseT < 0.14) return;
    if (this.sub !== 'live' || this.phase !== 'play') return;
    let best = null, bestScore = Infinity;
    for (const p of this.players) {
      if (p.stumbleT > 0) continue;
      const a = p.action;
      if (!(a === 'idle' || a === 'run' || a === 'jump')) continue;
      const dx = bp.x - p.x, dz = bp.z - p.z;
      const d = Math.hypot(dx, dz);
      const reach = BALL_PICKUP_R + clamp((p.def.height - 1.9) * 0.22, 0, 0.18) + (a === 'jump' ? 0.16 : 0);
      if (d > reach) continue;
      const maxY = 1.95 * p.rig.heightScale + (a === 'jump' ? (p.y || 0) + 1.0 : Math.min((p.y || 0) * 0.5 + 0.12, 0.3));
      if (bp.y > maxY) continue;
      const score = d - clamp((p.def.height - 1.9) * 0.3, 0, 0.2);
      if (score < bestScore) { bestScore = score; best = p; }
    }
    if (best) this._pickupLoose(best);
  }

  _updateBallVisual() {
    const b = this.ball;
    const hot = (b.state === 'held' && b.holder && b.holder.onFire)
      || (b.state === 'shot' && b.shot && b.shot.onFire)
      || (b.state === 'pass' && b.pass && b.pass.from.onFire)
      || (b.state === 'dunk' && b.dunkP && b.dunkP.onFire);
    b.hot = !!hot;
    if (this.ballAura.group.visible !== !!hot) this.ballAura.group.visible = !!hot;
    b.mat.emissiveIntensity = hot ? 1.45 : 0.16;
  }

  _updateBall(dt, live) {
    const b = this.ball;
    switch (b.state) {
      case 'held': {
        const p = b.holder;
        if (!p) { b.state = 'loose'; b.looseT = 0; break; }
        this._positionHeldBall(p, dt);
        break;
      }
      case 'shot':
        if (b.shot) this._updateShotFlight(dt);
        break;
      case 'pass':
        if (b.pass) this._updatePass(dt);
        break;
      case 'dunk':
        if (b.dunkP && b.dunkP.dunkData && !b.dunkP.dunkData.resolved) this._positionDunkBall(b.dunkP);
        break;
      case 'loose':
        this._updateLooseBall(dt, live);
        break;
      case 'drop':
        this._updateLooseBall(dt, false);
        break;
      default:
        break;
    }
    this._updateBallVisual();
  }

  /* ------------------------------------------------------------------ */
  /*  CPU AI                                                             */
  /* ------------------------------------------------------------------ */

  _nearestOpponent(p) {
    let q = null, d = Infinity;
    for (const o of this.players) {
      if (o.side === p.side) continue;
      const dd = Math.hypot(o.x - p.x, o.z - p.z);
      if (dd < d) { d = dd; q = o; }
    }
    return { q, d };
  }

  _pickSpot(p, list) {
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const mate = this._other(p);
    const items = [];
    for (const sp of list) {
      const wx = hoopX - dir * sp.x, wz = sp.z;
      let w = 0.55 + this.rng() * 0.9;
      if (mate){
        const md = Math.hypot(mate.x - wx, mate.z - wz);
        if (md < 2.6) w *= 0.25;
      }
      const travel = Math.hypot(wx - p.x, wz - p.z);
      w *= 0.72 + 0.28 * Math.exp(-travel * 0.13);
      items.push({ v: { x: wx, z: wz }, w });
    }
    return this._weightedPick(items);
  }

  _aiDecideDrive(p) {
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const near = this._nearestOpponent(p);
    let z = p.z >= 0 ? -1 : 1;
    if (near.q && Math.abs(near.q.z) > 0.45) z = near.q.z > 0 ? -1 : 1;
    p.ai.plan = 'drive';
    p.ai.planT = 0;
    p.ai.spot = null;
    p.ai.driveZ = clamp(z * (0.55 + this.rng() * 0.7) + p.z * 0.15, -1.9, 1.9);
  }

  _aiDecidePlan(p) {
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const dist = this._distToHoop(p);
    const s = p.def.stats;
    const style = this.teamStyle[p.side] || TEAM_STYLE.vipers;
    const reg = this.period < RULES.periods;
    const late = this.suddenDeath || (reg && this.period === RULES.periods - 1 && this.clockLeft < 30) || !reg;
    const margin = this.scores[p.side] - this.scores[1 - p.side];

    let wDrive = style.drive * (0.8 + s.speed * 0.06 + s.pwr * 0.04);
    let wThree = style.three * (0.7 + s.tp * 0.1);
    let wMid = style.mid * (0.7 + s.sht * 0.11);
    let wPass = style.pass * (0.5 + s.hnd * 0.1);
    if (p.ai.afterPass > 0.05) wPass *= 0.1;
    if (this.shotClock < 5) { wDrive *= 1.25; wThree *= 1.1; wMid *= 1.15; wPass *= 0.3; }
    if (late && margin < 0) { wThree *= 1.45; wPass *= 0.55; wDrive *= 1.1; }
    if (late && margin > 4) { wThree *= 0.8; wPass *= 1.15; wDrive *= 1.05; }
    if (p.onFire) { wThree *= 1.3; wMid *= 1.15; }
    if (dist < 4.6) { wDrive *= 1.35; wMid *= 0.65; wThree *= 0.5; }
    if (s.tp <= 3) wThree *= 0.45;
    if (s.sht <= 4) { wMid *= 0.6; wThree *= 0.75; }

    let plan = this._weightedPick([
      { v: 'drive', w: wDrive }, { v: 'three', w: wThree },
      { v: 'mid', w: wMid }, { v: 'pass', w: wPass },
    ]);
    const mate = this._other(p);
    if (plan === 'pass' && (!mate || mate.stumbleT > 0)) plan = 'drive';
    if (plan === 'pass' && p.ai.afterPass > 0.25) plan = 'drive';
    if (plan === 'drive') { this._aiDecideDrive(p); return; }
    if (plan === 'three' || plan === 'mid') {
      p.ai.plan = plan;
      p.ai.planT = 0;
      p.ai.spot = this._pickSpot(p, plan === 'three' ? THREE_SPOTS : MID_SPOTS);
      return;
    }
    p.ai.plan = 'pass';
    p.ai.planT = 0;
    p.ai.spot = null;
  }

  _aiQuickShot(p) {
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const dist = this._distToHoop(p);
    const fwd = dir * p.x;
    const onSide = fwd > 0.8 && fwd < COURT.hoopX - 0.3;
    const hasTurbo = this._hasTurbo(p) && p.turbo > 25;
    if (onSide && dist <= this._dunkRange(p, hasTurbo) && (hasTurbo || p.def.stats.pwr >= 8 || p.onFire)) {
      this._startDunk(p, {});
      return;
    }
    if (onSide && dist <= 4.65) {
      this._startCharge(p, 'layup');
      return;
    }
    this._startCharge(p, 'jumper');
  }

  _aiOnBall(p, dt) {
    const b = this.ball;
    if (b.state !== 'held' || b.holder !== p) return;
    if (p.chargeActive) return;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const mate = this._other(p);
    const dist = this._distToHoop(p);

    if (this.shotClock <= 1.45) { this._aiQuickShot(p); return; }

    if (mate && p.ai.oopCD <= 0 && this._canOop(p, mate)) {
      if (this.rng() < 0.86) {
        p.ai.oopCD = 3.4;
        this._doPass(p, mate, { oop: true });
        return;
      }
      p.ai.oopCD = 1.3;
    }

    let plan = p.ai.plan;
    if (!plan || plan === 'idle') {
      this._aiDecidePlan(p);
      plan = p.ai.plan;
    }
    if ((plan === 'drive' && p.ai.planT > 5.2)
      || ((plan === 'three' || plan === 'mid') && p.ai.planT > 3.3)) {
      this._aiDecidePlan(p);
      plan = p.ai.plan;
    }

    if (plan === 'pass') {
      if (!mate || mate.stumbleT > 0) { this._aiDecidePlan(p); return; }
      if (p.ai.afterPass > 0.25) { this._aiDecideDrive(p); return; }
      const oop = this._canOop(p, mate) && p.ai.oopCD <= 0;
      if (oop && this.rng() < 0.86) p.ai.oopCD = 3.2;
      this._doPass(p, mate, { oop: oop && p.ai.oopCD === 3.2 });
      p.ai.plan = 'idle'; p.ai.planT = 0;
      return;
    }

    if (plan === 'three' || plan === 'mid') {
      const sp = p.ai.spot || { x: hoopX - dir * (plan === 'three' ? 7.3 : 5.0), z: 0 };
      const dSp = Math.hypot(sp.x - p.x, sp.z - p.z);
      this._aiMoveTo(p, sp.x, sp.z, { stopDist: 0.3, turbo: dSp > 3.4 && p.turbo > 25 && p.ai.planT < 2.0 });
      if (dSp < 0.42 || p.ai.planT > 2.25) {
        const contest = this._computeContest(p);
        const curDist = this._distToHoop(p);
        const inRange = plan === 'three'
          ? (curDist > 6.5 && curDist < 9.6)
          : (curDist <= 6.75);
        if (contest > 0.58 && this.shotClock > 3.6 && p.ai.planT < 2.0 && this.rng() < 0.045) {
          if (p.ai.afterPass > 0.2 || this.rng() < 0.55) this._aiDecideDrive(p);
          else { p.ai.plan = 'pass'; p.ai.planT = 0; }
          return;
        }
        if (inRange) { this._startCharge(p, 'jumper'); return; }
        if (p.ai.planT > 2.25) { this._startCharge(p, 'jumper'); return; }
      }
      return;
    }

    // drive
    const near = this._nearestOpponent(p);
    let aimZ = p.ai.driveZ || 0;
    if (near.q) {
      const ahead = dir * (near.q.x - p.x);
      if (ahead > -0.3 && ahead < 2.8 && Math.abs(near.q.z - p.z) < 1.6) {
        aimZ = clamp(aimZ + (near.q.z > aimZ ? -0.85 : 0.85), -2.4, 2.4);
      }
    }
    const tx = hoopX - dir * 1.45;
    const tz = aimZ;
    const hasTurbo = p.turbo > 26 && !p.turboLock;
    const fwd = dir * p.x;
    const onSide = fwd > 0.8 && fwd < COURT.hoopX - 0.3;
    const canFinish = onSide && (dist <= this._dunkRange(p, hasTurbo) + 0.15 || dist <= 4.4 || p.ai.planT > 4.2 || this.shotClock < 2.6);
    if (canFinish) {
      if (this.shotClock < 1.6 && dist > 5.0) { this._startCharge(p, 'jumper'); return; }
      this._tryStartShot(p, { turbo: hasTurbo });
      return;
    }
    if (near.q && near.d < 1.75 && p.def.stats.pwr >= 6 && p.ai.planT > 0.35 && this.rng() < dt * 1.5) {
      if (this._tryShove(p, false)) return;
    }
    this._aiMoveTo(p, tx, tz, { stopDist: 0.22, turbo: hasTurbo });
  }

  _aiMoveTo(p, tx, tz, opts = {}) {
    const dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    const stopDist = opts.stopDist ?? 0.2;
    if (d <= stopDist) {
      this._setMove(p, 0, 0, { turbo: false });
      return true;
    }
    const wantTurbo = !!opts.turbo && p.turbo > 24 && !p.turboLock && d > 2.0;
    this._setMove(p, dx / d, dz / d, { turbo: wantTurbo });
    return false;
  }

  _aiSpace(p, holder) {
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    let zSign;
    if (holder) {
      if (Math.abs(holder.z) > 0.9) p.ai.weakSide = holder.z > 0 ? -1 : 1;
      if (!p.ai.weakSide) p.ai.weakSide = p.local === 0 ? 1 : -1;
      zSign = p.ai.weakSide;
    } else {
      zSign = p.z >= 0 ? 1 : -1;
    }
    const tx = hoopX - dir * (p.local === 0 ? 5.25 : 6.0);
    const tz = clamp(zSign * (p.local === 0 ? 4.75 : 3.2), -6.7, 6.7);
    this._aiMoveTo(p, tx, tz, { stopDist: 0.3, turbo: false });
  }

  _aiReboundPosition(p, shot, hoopX, dirShot, offense) {
    const key = shot.releasedT;
    if (p.ai.rebKey !== key) {
      p.ai.rebKey = key;
      const sideSign = (p.local === 0 ? 1 : -1) * (offense ? -1 : 1);
      p.ai.rebX = hoopX - dirShot * (offense ? 1.25 + p.local * 0.55 : 1.12 + p.local * 0.45);
      p.ai.rebZ = sideSign * (offense ? 1.5 + this.rng() * 0.8 : 1.35 + this.rng() * 0.65);
    }
    const d = Math.hypot(p.ai.rebX - p.x, p.ai.rebZ - p.z);
    const fast = shot.key !== 'three' && d > 1.9 && p.turbo > 28;
    this._aiMoveTo(p, p.ai.rebX, p.ai.rebZ, { stopDist: 0.26, turbo: fast });
  }

  _aiOffBallOffense(p, dt) {
    const b = this.ball;
    const dir = this._dirOf(p.side);
    const hoopX = this._hoopOf(p.side);
    const holder = b.state === 'held' ? b.holder : null;

    if (!holder) {
      if (b.state === 'shot' && b.shot) {
        const s = b.shot;
        if (s.key !== 'three' || p.local === 1) {
          this._aiReboundPosition(p, s, hoopX, dir, true);
        } else {
          this._aiSpace(p, null);
        }
      } else {
        this._aiSpace(p, null);
      }
      return;
    }

    if (p.ai.cutT > 0) {
      p.ai.cutT -= dt;
      const tx = hoopX - dir * 1.15;
      const tz = clamp(p.ai.cutSide * 1.0, -2.2, 2.2);
      const d = Math.hypot(tx - p.x, tz - p.z);
      if (d > 0.35) this._aiMoveTo(p, tx, tz, { stopDist: 0.18, turbo: true });
      else {
        this._setMove(p, 0, 0, { turbo: false });
        p.heading = Math.atan2(hoopX - p.x, -p.z);
      }
      if (p.ai.cutT <= 0) p.ai.cutCD = 2.2 + this.rng() * 2.6;
      return;
    }
    if (p.ai.cutCD <= 0 && holder && !holder.chargeActive) {
      const dh = Math.hypot(hoopX - holder.x, holder.z);
      if (dh > 2.9 && this.rng() < dt * 0.55) {
        p.ai.cutT = 1.15 + this.rng() * 0.35;
        p.ai.cutSide = p.z >= 0 ? 1 : -1;
        p.ai.cutCD = 3.0;
        return;
      }
    }
    this._aiSpace(p, holder);
  }

  _aiPrimaryDefenderId(side, holder) {
    const team = this._byTeam[side];
    let best = team[0], bd = Infinity;
    for (const q of team) {
      const d = Math.hypot(q.x - holder.x, q.z - holder.z);
      if (d < bd) { bd = d; best = q; }
    }
    if (!this._defPrimary) this._defPrimary = [-1, -1];
    const cur = this._defPrimary[side];
    if (cur >= 0 && cur !== best.idx) {
      const q = team.find((x) => x.idx === cur);
      if (q && Math.hypot(q.x - holder.x, q.z - holder.z) - bd < 0.45) best = q;
    }
    this._defPrimary[side] = best.idx;
    return best.idx;
  }

  _aiOnBallDefense(p, holder, dt) {
    const diff = this.teamDiff[p.side];
    const ownHoopX = -this._hoopOf(p.side);
    const dxH = holder.x - ownHoopX, dzH = holder.z;
    const dh = Math.hypot(dxH, dzH) || 1;
    const charging = holder.chargeActive;
    const stand = charging ? 0.88 : 1.18 + p.def.stats.def * 0.035 + Math.max(0, p.def.height - 1.9) * 0.35;
    const tx = holder.x - (dxH / dh) * stand;
    const tz = holder.z - (dzH / dh) * stand;
    const dToHolder = Math.hypot(holder.x - p.x, holder.z - p.z);
    const far = Math.hypot(tx - p.x, tz - p.z);
    this._aiMoveTo(p, tx, tz, { stopDist: 0.12, turbo: far > 2.0 });
    if (dToHolder < 2.9 && (p.action === 'idle' || p.action === 'run')) {
      p.heading = Math.atan2(holder.x - p.x, holder.z - p.z);
    }
    if (charging && dToHolder < 2.15) {
      const react = holder.chargeType === 'layup' ? 0.18 : 0.2;
      if (holder.chargeT >= react + diff.reaction && p.ai.jumpCD <= 0) {
        if (this._tryJump(p, 'block')) return;
      }
    }
    if (!charging && dToHolder < 1.62 && holder.stumbleT <= 0 && p.ai.stealTryCD <= 0) {
      const rate = (0.65 + diff.steal * 0.5 + p.def.stats.def * 0.045) * 0.55;
      if (this.rng() < dt * rate) {
        this._trySteal(p);
      }
    }
  }

  _aiOffBallDefense(p, holder, dt) {
    const diff = this.teamDiff[p.side];
    const ownHoopX = -this._hoopOf(p.side);
    const mate = this._other(holder);
    let tx, tz;
    let helped = false;
    const holderHoopDist = Math.hypot(holder.x - ownHoopX, holder.z);
    if (holderHoopDist < 4.2) {
      const dx = holder.x - ownHoopX, dz = holder.z;
      const dh = Math.hypot(dx, dz) || 1;
      tx = holder.x - (dx / dh) * 1.5;
      tz = holder.z - (dz / dh) * 1.5;
      helped = true;
      if (holder.chargeActive && holder.chargeT >= 0.23 + diff.reaction && p.ai.jumpCD <= 0
        && Math.hypot(p.x - holder.x, p.z - holder.z) < 2.1) {
        if (this._tryJump(p, 'block')) return;
      }
    } else if (mate && Math.hypot(ownHoopX - mate.x, mate.z) < 6.2 && mate.action !== 'dunk') {
      const dx = mate.x - ownHoopX, dz = mate.z;
      const dh = Math.hypot(dx, dz) || 1;
      tx = mate.x - (dx / dh) * 1.3;
      tz = mate.z - (dz / dh) * 1.3;
    } else {
      const dx = holder.x - ownHoopX, dz = holder.z;
      const dh = Math.hypot(dx, dz) || 1;
      const sagDist = 2.9 - diff.help * 0.6;
      tx = ownHoopX + (dx / dh) * sagDist;
      tz = (dz / dh) * sagDist + (mate ? clamp(mate.z * 0.22, -1.6, 1.6) * (1 - diff.help * 0.4) : 0);
    }
    this._aiMoveTo(p, clamp(tx, -13.1, 13.1), clamp(tz, -6.8, 6.8), { stopDist: 0.24, turbo: helped && Math.hypot(tx - p.x, tz - p.z) > 2.4 });
  }

  _aiDefenseScramble(p, dt, kind) {
    const b = this.ball;
    if (kind === 'pass' && b.pass) {
      const pass = b.pass;
      const tx = clamp(lerp(pass.target.x, pass.receiver.x, 0.5), -13.2, 13.2);
      const tz = clamp(lerp(pass.target.z, pass.receiver.z, 0.5), -6.9, 6.9);
      this._aiMoveTo(p, tx, tz, { stopDist: 0.1, turbo: true });
      return;
    }
    if (kind === 'dunk' && b.dunkP) {
      const dunker = b.dunkP;
      const dd = dunker.dunkData;
      if (!dd || dd.resolved) return;
      const k = dunker.actionT / dd.dur;
      const team = this._byTeam[p.side];
      const myDist = Math.hypot(p.x - dunker.x, p.z - dunker.z);
      let otherNear = Infinity;
      for (const q of team) {
        if (q === p) continue;
        otherNear = Math.min(otherNear, Math.hypot(q.x - dunker.x, q.z - dunker.z));
      }
      if (myDist <= otherNear + 0.15) {
        if (k >= 0.1 && k < 0.32 && myDist < 2.15 && p.ai.jumpCD <= 0) {
          if (this._tryJump(p, 'block')) return;
        }
        const dirOff = this._dirOf(dunker.side);
        this._aiMoveTo(p, dunker.x - dirOff * 0.4, clamp(dunker.z * 0.4, -2, 2), { stopDist: 0.35, turbo: false });
      } else {
        const dirShot = this._dirOf(dunker.side);
        this._aiReboundPosition(p, { releasedT: 1000 + dunker.idx, key: 'dunk' }, this._hoopOf(dunker.side), dirShot, false);
      }
      return;
    }
    if (kind === 'shot' && b.shot) {
      const s = b.shot;
      const dirShot = this._dirOf(s.team);
      const hx = this._hoopOf(s.team);
      this._aiReboundPosition(p, s, hx, dirShot, false);
    }
  }

  _aiChaseLoose(p, dt) {
    const b = this.ball;
    const bp = b.group.position;
    if (b.state === 'drop') {
      this._setMove(p, 0, 0, { turbo: false });
      return;
    }
    const team = this._byTeam[p.side];
    let closest = team[0], bd = Infinity;
    for (const q of team) {
      const d = Math.hypot(q.x - bp.x, q.z - bp.z);
      if (d < bd) { bd = d; closest = q; }
    }
    if (closest === p) {
      const tx = clamp(bp.x + b.vx * 0.14, -13.2, 13.2);
      const tz = clamp(bp.z + b.vz * 0.14, -6.95, 6.95);
      const dist = Math.hypot(tx - p.x, tz - p.z);
      const futureY = bp.y + b.vy * 0.12;
      if ((bp.y > 2.05 || futureY > 2.2) && dist < 1.7 && p.ai.jumpCD <= 0) {
        this._tryJump(p, 'rebound');
      }
      this._aiMoveTo(p, tx, tz, { stopDist: 0.06, turbo: dist > 1.6 && p.turbo > 24 });
      return;
    }
    if (this.possession === p.side) {
      this._aiSpace(p, null);
    } else {
      const ownHoopX = -this._hoopOf(p.side);
      const sideDir = bp.x >= ownHoopX ? 1 : -1;
      const tx = ownHoopX + sideDir * 2.6;
      const tz = clamp(bp.z * 0.3 + (p.local === 0 ? 1.5 : -1.5), -5.5, 5.5);
      this._aiMoveTo(p, tx, tz, { stopDist: 0.3, turbo: false });
    }
  }

  _runAI(p, dt) {
    if (this.phase !== 'play' || this.sub !== 'live') return;
    const b = this.ball;
    if (p.stumbleT > 0) return;
    if (p.action === 'oopRun' && p.oopTarget && b.state === 'pass') {
      this._autoOopRun(p);
      return;
    }
    if (p.action === 'dunk' || p.action === 'jump' || p.action === 'tip' || p.action === 'steal'
      || p.action === 'shove' || p.action === 'pass' || p.action === 'charge' || p.action === 'stumble'
      || p.action === 'jumpshot' || p.action === 'layup') {
      return;
    }
    const holder = b.state === 'held' ? b.holder : null;
    if (holder === p) {
      this._aiOnBall(p, dt);
      return;
    }
    if (holder && holder.side !== p.side) {
      let guardBall;
      const humanCtrl = this.controllers[p.side] >= 0;
      if (humanCtrl) {
        const active = this.players[this.activeLocal[p.side]];
        if (active && active !== p && active.side === p.side) {
          const dh = Math.hypot(active.x - holder.x, active.z - holder.z);
          const dp = Math.hypot(p.x - holder.x, p.z - holder.z);
          guardBall = !(dh <= dp + 0.25);
        } else {
          guardBall = true;
        }
      } else {
        guardBall = this._aiPrimaryDefenderId(p.side, holder) === p.idx;
      }
      if (guardBall) this._aiOnBallDefense(p, holder, dt);
      else this._aiOffBallDefense(p, holder, dt);
      return;
    }
    if (b.state === 'pass' && b.pass) {
      if (b.pass.team === p.side) {
        if (b.pass.receiver === p) {
          this._aiMoveTo(p, b.pass.target.x, b.pass.target.z, { stopDist: 0.15, turbo: true });
        } else {
          this._aiOffBallOffense(p, dt);
        }
      } else {
        this._aiDefenseScramble(p, dt, 'pass');
      }
      return;
    }
    if (holder && holder.side === p.side) {
      this._aiOffBallOffense(p, dt);
      return;
    }
    if (b.state === 'shot' || b.state === 'dunk') {
      if (b.state === 'shot' && b.shot && b.shot.team === p.side) {
        this._aiOffBallOffense(p, dt);
      } else {
        this._aiDefenseScramble(p, dt, b.state);
      }
      return;
    }
    if (b.state === 'loose' || b.state === 'drop') {
      this._aiChaseLoose(p, dt);
      return;
    }
    this._setMove(p, 0, 0, { turbo: false });
  }

  /* ------------------------------------------------------------------ */
  /*  instant replay                                                     */
  /* ------------------------------------------------------------------ */

  _takeSnapshot() {
    const b = this.ball;
    return {
      t: this.stateTime,
      players: this.players.map((p) => ({
        x: p.x, y: p.y, z: p.z, heading: p.heading, onFire: !!p.onFire,
        s: { ...p.rig.s },
      })),
      ball: {
        x: b.group.position.x, y: b.group.position.y, z: b.group.position.z,
        rx: b.group.rotation.x, ry: b.group.rotation.y, rz: b.group.rotation.z,
        visible: b.group.visible, hot: !!b.hot,
      },
    };
  }

  _recordSnapshot(dt) {
    if (this.fastMode) return;
    this._snapAcc += dt;
    const step = 1 / 30;
    if (this._snapAcc < step) return;
    this._snapAcc = Math.min(this._snapAcc - step, step);
    this.snapshots.push(this._takeSnapshot());
    const cutoff = this.stateTime - 5.0;
    while (this.snapshots.length > 2 && this.snapshots[0].t < cutoff) this.snapshots.shift();
  }

  _tryStartReplay(evt, mode = 'dead') {
    if (this.fastMode || !evt || !this.snapshots || this.snapshots.length < 2) return false;
    const all = this.snapshots;
    const first = all[0], last = all[all.length - 1];
    const eventT = evt.time ?? this.stateTime;
    let t0 = Math.max(first.t, eventT - (evt.span ?? 1.15));
    let t1 = Math.min(last.t, eventT + 0.34);
    if (t1 - t0 < 0.24) {
      t0 = Math.max(first.t, eventT - (evt.span ?? 1.15));
      t1 = last.t;
      if (t1 - t0 < 0.24) return false;
    }
    const seq = all.filter((s) => s.t >= t0 - 0.1 && s.t <= t1 + 0.1);
    if (seq.length < 2) return false;
    t0 = Math.max(t0, seq[0].t);
    t1 = Math.min(t1, seq[seq.length - 1].t);
    if (t1 - t0 < 0.22) return false;

    const pre = {
      players: this.players.map((p) => ({
        s: { ...p.rig.s },
        pos: p.rig.outer.position.clone(),
        rot: p.rig.outer.rotation.y,
        aura: p.aura.group.visible,
      })),
      ball: {
        pos: this.ball.group.position.clone(),
        rot: this.ball.group.rotation.clone(),
        visible: this.ball.group.visible,
        scale: this.ball.group.scale.x,
        aura: this.ballAura.group.visible,
        emissive: this.ball.mat.emissiveIntensity,
      },
    };
    const focus = { x: evt.focus ? evt.focus.x : 0, z: evt.focus ? evt.focus.z : 0 };
    const side = focus.x >= 0 ? 1 : -1;
    const speed = 0.7;
    const leadIn = 0.1;
    this._preReplay = pre;
    this.replay = {
      mode, event: evt, snaps: seq, t0, t1, speed, leadIn,
      duration: (t1 - t0) / speed, t: 0, playT: 0, index: 0,
      focus, angle: evt.angle || 'COURTSIDE CAM',
      orbitBase: -0.38 * side, orbitDir: 0.95 * side, pre,
    };
    this.sub = 'replay';
    this.indicator.group.visible = false;
    if (this.ui) {
      this.ui.setShotMeter(null);
      this.ui.setReplay(true, this.replay.angle);
    }
    this._lastMeter = null;
    this._setHint('');
    this._applyReplayFrame(seq[0], seq[0], 0);
    return true;
  }

  _applyReplayFrame(a, b, k) {
    const kk = clamp(k, 0, 1);
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i], pa = a.players[i], pb = b.players[i];
      if (!pa || !pb) continue;
      const rig = p.rig;
      let dh = pb.heading - pa.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      rig.outer.position.set(lerp(pa.x, pb.x, kk), lerp(pa.y, pb.y, kk), lerp(pa.z, pb.z, kk));
      rig.outer.rotation.y = pa.heading + dh * kk;
      const sa = pa.s, sb = pb.s, s = rig.s;
      for (const key in sb) s[key] = sa[key] + (sb[key] - sa[key]) * kk;
      applyRigPose(rig);
      const fire = kk < 0.5 ? pa.onFire : pb.onFire;
      if (p.aura.group.visible !== !!fire) p.aura.group.visible = !!fire;
      if (fire) p.aura.update(this.time);
    }
    const bp = this.ball.group.position;
    bp.set(lerp(a.ball.x, b.ball.x, kk), lerp(a.ball.y, b.ball.y, kk), lerp(a.ball.z, b.ball.z, kk));
    this.ball.group.rotation.set(
      lerp(a.ball.rx, b.ball.rx, kk), lerp(a.ball.ry, b.ball.ry, kk), lerp(a.ball.rz, b.ball.rz, kk),
    );
    this.ball.group.visible = kk < 0.5 ? a.ball.visible : b.ball.visible;
    this.ball.group.scale.setScalar(1);
    const hot = kk < 0.5 ? a.ball.hot : b.ball.hot;
    this.ballAura.group.visible = !!hot;
    this.ball.mat.emissiveIntensity = hot ? 1.45 : 0.16;
    if (hot) this.ballAura.update(this.time);
  }

  _updateReplay(dt) {
    const r = this.replay;
    if (!r) { this.sub = 'dead'; return; }
    r.t += dt;
    const playT = clamp((r.t - r.leadIn) / Math.max(0.01, r.duration), 0, 1);
    r.playT = playT;
    const gt = r.t0 + (r.t1 - r.t0) * playT;
    const seq = r.snaps;
    let i = clamp(r.index | 0, 0, Math.max(0, seq.length - 2));
    while (i < seq.length - 2 && seq[i + 1].t < gt) i++;
    while (i > 0 && seq[i].t > gt) i--;
    r.index = i;
    const a = seq[i] || seq[seq.length - 1];
    const b = seq[Math.min(i + 1, seq.length - 1)] || a;
    const span = Math.max(1e-4, b.t - a.t);
    const k = a === b ? 0 : clamp((gt - a.t) / span, 0, 1);
    this._applyReplayFrame(a, b, r.t < r.leadIn ? 0 : k);
    if (r.t >= r.leadIn + r.duration + 0.03) this._endReplay();
  }

  _endReplay() {
    const r = this.replay;
    if (!r) return;
    const pre = r.pre || this._preReplay;
    if (pre) {
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i], q = pre.players[i];
        if (!q) continue;
        for (const key in q.s) p.rig.s[key] = q.s[key];
        applyRigPose(p.rig);
        p.rig.outer.position.copy(q.pos);
        p.rig.outer.rotation.y = q.rot;
        p.aura.group.visible = q.aura;
      }
      this.ball.group.position.copy(pre.ball.pos);
      this.ball.group.rotation.copy(pre.ball.rot);
      this.ball.group.visible = pre.ball.visible;
      this.ball.group.scale.setScalar(pre.ball.scale);
      this.ballAura.group.visible = pre.ball.aura;
      this.ball.mat.emissiveIntensity = pre.ball.emissive;
    }
    this.replay = null;
    this._preReplay = null;
    this.snapshots = [];
    this._snapAcc = 0;
    this.sub = 'dead';
    this.indicator.group.visible = false;
    if (this.ui) this.ui.setReplay(false);
    const d = this.dead;
    if (!d || d.endGame) {
      this._finishPeriod();
      return;
    }
    d.t = Math.max(d.t, d.dur - 0.05);
  }

  /* ------------------------------------------------------------------ */
  /*  camera                                                             */
  /* ------------------------------------------------------------------ */

  _updateCamera(dt) {
    const t = this.time;
    let tx, ty, tz, lx, ly, lz, fov, posRate, lookRate, fovRate;
    if (this.phase === 'menu') {
      const a = t * 0.13;
      tx = Math.sin(a) * 7.6; ty = 4.75 + Math.sin(t * 0.23) * 0.25; tz = 12.4 + Math.cos(a) * 1.3;
      lx = Math.sin(t * 0.09) * 0.9; ly = 2.2; lz = -1.5;
      fov = 48; posRate = 1.35; lookRate = 1.7; fovRate = 1.6;
    } else if (this.sub === 'replay' && this.replay) {
      const r = this.replay;
      const p = clamp((r.playT ?? 0), 0, 1);
      const ang = r.orbitBase + r.orbitDir * (p - 0.5) * 1.55;
      const isRim = r.event && (r.event.type === 'dunk' || r.event.type === 'goaltend');
      const radius = isRim ? 5.0 : 5.5;
      tx = clamp(r.focus.x + Math.sin(ang) * radius, -10.8, 10.8);
      ty = isRim ? 3.15 : 2.88;
      tz = clamp(r.focus.z + Math.cos(ang) * radius, 4.35, 13.2);
      lx = r.focus.x; ly = isRim ? 2.5 : 2.15; lz = clamp(r.focus.z * 0.4, -1.1, 1.1);
      fov = 39; posRate = 5.5; lookRate = 7.0; fovRate = 3.8;
    } else if (this.phase === 'break' || this.phase === 'final') {
      const fin = this.phase === 'final';
      const ang = Math.sin(t * (fin ? 0.2 : 0.16)) * (fin ? 0.95 : 0.85) + (fin ? 0.22 : 0);
      const rx = fin ? 7.0 : 8.2, rz = fin ? 8.0 : 9.0;
      tx = Math.sin(ang) * rx; ty = (fin ? 4.6 : 4.9) + Math.sin(t * 0.27) * 0.3; tz = 0.2 + Math.cos(ang) * rz;
      lx = 0; ly = fin ? 2.05 : 2.15; lz = fin ? 0.25 : 0.1;
      fov = fin ? 43 : 44.5; posRate = 1.6; lookRate = 2.0; fovRate = 1.6;
    } else if (this.phase === 'tipoff') {
      tx = 0; ty = 6.3; tz = 14.9;
      lx = 0; ly = 2.7; lz = -1.0;
      fov = 45.5; posRate = 2.3; lookRate = 2.9; fovRate = 2.4;
    } else {
      const bp = this.ball.group.position;
      const zoom = smoothstep(8.0, 11.9, Math.abs(bp.x));
      tx = clamp(bp.x * 0.5 + zoom * bp.x * 0.17, -10.8, 10.8);
      ty = Math.max(5.55, 7.35 - zoom * 1.25);
      tz = Math.max(12.75, 15.1 - zoom * 1.85);
      lx = bp.x * 0.9; ly = 2.15 + zoom * 0.5; lz = bp.z * 0.12 - 0.85;
      fov = 45.5 - zoom * 1.4; posRate = 3.1; lookRate = 5.2; fovRate = 2.6;
    }
    this._camPosT.set(tx, ty, tz);
    this._camLookT.set(lx, ly, lz);
    const kp = 1 - Math.exp(-posRate * dt);
    const kl = 1 - Math.exp(-lookRate * dt);
    this.camPos.x += (tx - this.camPos.x) * kp;
    this.camPos.y += (ty - this.camPos.y) * kp;
    this.camPos.z += (tz - this.camPos.z) * kp;
    this.camLook.x += (lx - this.camLook.x) * kl;
    this.camLook.y += (ly - this.camLook.y) * kl;
    this.camLook.z += (lz - this.camLook.z) * kl;
    this.camFov = damp(this.camFov, fov, fovRate, dt);
  }

  /* ------------------------------------------------------------------ */
  /*  visuals / animation                                                */
  /* ------------------------------------------------------------------ */

  _updateMenu(dt) {
    this._menuT += dt;
    for (const p of this.players) {
      p.vx = 0; p.vz = 0; p.y = 0; p.hasBall = false; p.controlled = false; p.stance = 'idle';
      if (p.action !== 'idle') { p.action = 'idle'; p.actionT = 0; p.actionDur = 0; }
      p.y = 0;
      if (p.onFire) p.onFire = false;
      if (p.aura.group.visible) p.aura.group.visible = false;
    }
    const b = this.ball;
    b.state = 'menu'; b.holder = null; b.shot = null; b.pass = null; b.dunkP = null; b.hot = false;
    const bp = b.group.position;
    bp.set(1.82, 0.12 + Math.abs(Math.sin(this.time * 3.0)) * 1.22, 2.35);
    b.group.rotation.set(this.time * 1.8, 0, this.time * 0.8);
    b.group.visible = true; b.group.scale.setScalar(1);
    this.ballAura.group.visible = false;
    b.mat.emissiveIntensity = 0.16;
    this.indicator.group.visible = false;
  }

  _animateAll(dt) {
    if (this.fastMode) return;
    const t = this.time;
    for (const p of this.players) {
      animateRig(p.rig, p, t, dt);
      p.rig.outer.position.set(p.x, p.y, p.z);
      p.rig.outer.rotation.y = p.heading;
      const auraOn = !!p.onFire && (this.phase === 'play' || this.phase === 'tipoff');
      if (p.aura.group.visible !== auraOn) p.aura.group.visible = auraOn;
      if (auraOn) p.aura.update(t);
    }
    if (this.ballAura.group.visible) this.ballAura.update(t);
    if (this.indicator.group.visible) {
      this.indicator.ring2.rotation.z = -t * 1.9;
      this.indicator.arrow.position.y = 2.42 + Math.sin(t * 4.6) * 0.08;
      this.indicator.ring.scale.setScalar(1 + Math.sin(t * 7.2) * 0.06);
    }
  }

  /* ------------------------------------------------------------------ */
  /*  HUD / hints                                                        */
  /* ------------------------------------------------------------------ */

  _buildHint() {
    if (this.phase !== 'play' || this.sub !== 'live') return '';
    let hasHuman = false, holderHuman = false, charging = false, offense = false, nearRim = false;
    const b = this.ball;
    for (let side = 0; side < 2; side++) {
      if (this.controllers[side] < 0) continue;
      const p = this.players[this.activeLocal[side]];
      if (!p || p.side !== side) continue;
      hasHuman = true;
      if (p.chargeActive) charging = true;
      if (b.state === 'held' && b.holder === p) {
        holderHuman = true; offense = true;
        const d = this._distToHoop(p);
        nearRim = d <= 4.65 || d <= this._dunkRange(p, this._hasTurbo(p));
      } else if (p.side === this.possession && b.state !== 'loose' && b.state !== 'drop') {
        offense = true;
      }
    }
    if (!hasHuman || charging) return '';
    if (holderHuman) {
      if (nearRim) return '<b>J</b> FINISH AT THE RIM <span class="sep">·</span> <b>K</b> PASS / ALLEY-OOP <span class="sep">·</span> <b>L</b> TURBO';
      return '<b>J</b> HOLD, RELEASE IN THE GREEN <span class="sep">·</span> <b>K</b> PASS <span class="sep">·</span> <b>L</b> TURBO';
    }
    if (b.state === 'loose' || b.state === 'drop') {
      return '<b>L</b> TURBO <span class="sep">·</span> <b>J</b> JUMP FOR THE REBOUND <span class="sep">·</span> <b>K</b> SWITCH';
    }
    if (offense) return '<b>L</b> TURBO <span class="sep">·</span> <b>J</b> JUMP FOR THE REBOUND <span class="sep">·</span> <b>K</b> SWITCH';
    return '<b>J</b> JUMP / BLOCK <span class="sep">·</span> <b>I</b> STEAL <span class="sep">·</span> <b>I</b>+<b>L</b> SHOVE <span class="sep">·</span> <b>K</b> SWITCH';
  }

  _quarterLabel() {
    if (this.phase === 'final') return 'FINAL';
    if (this.phase === 'menu') return '1ST QUARTER';
    if (this.suddenDeath) return 'SUDDEN DEATH';
    return periodLabel(Math.min(this.period, RULES.periods + RULES.maxOvertimes), false);
  }

  _updateUI(dt) {
    if (!this.ui) return;
    if (this.phase === 'menu') {
      if (this._lastMeter !== null) { this._lastMeter = null; this.ui.setShotMeter(null); }
      this._setHint('');
      this.indicator.group.visible = false;
      return;
    }
    const homeFire = this.players.some((p) => p.side === 0 && p.onFire);
    const awayFire = this.players.some((p) => p.side === 1 && p.onFire);
    const clockText = (this.phase === 'final' || this.phase === 'break') && this.clockLeft <= 0
      ? '0:00' : formatClock(this.clockLeft);
    const shotText = String(Math.max(0, Math.ceil(this.shotClock)));
    this.ui.updateHUD({
      score: [this.scores[0], this.scores[1]],
      quarterLabel: this._quarterLabel(),
      clockText,
      shotClockText: shotText,
      shotLow: this.shotClock <= 5 && this.phase === 'play' && this.sub === 'live',
      homeFire, awayFire, anyFire: homeFire || awayFire,
      players: this.players.map((p) => ({
        pts: p.stats.pts, turbo: p.turbo, onFire: !!p.onFire, controlled: !!p.controlled,
      })),
    });

    if (this.sub === 'replay') {
      if (this._lastMeter !== null) { this._lastMeter = null; this.ui.setShotMeter(null); }
      this._setHint('');
    } else {
      let chargingP = null;
      if (this.phase === 'play' && this.sub === 'live') {
        for (const p of this.players) {
          if (p.chargeActive && p.controlled) { chargingP = p; break; }
        }
      }
      if (chargingP) {
        const info = this._shotInfo(chargingP, chargingP.chargeType);
        const win = info.window;
        const raw = chargingP.chargeT / win.max;
        const progress = clamp(raw, 0, 1);
        const green = raw >= win.greenStart && raw <= win.greenEnd;
        const good = raw >= win.goodStart && raw <= win.goodEnd;
        const late = raw > win.goodEnd;
        const pct = Math.round(progress * 100);
        const label = chargingP.chargeType === 'layup' ? 'LAY-UP' : info.label;
        const sig = `${label}|${pct}|${green}|${good}|${late}`;
        if (sig !== this._lastMeter) {
          this._lastMeter = sig;
          this.ui.setShotMeter({
            label, pct, progress,
            goodStart: win.goodStart, greenStart: win.greenStart, greenEnd: win.greenEnd, goodEnd: win.goodEnd,
            good, green, late,
          });
        }
      } else {
        this._lastMeter = null;
        this.ui.setShotMeter(null);
      }
      this._setHint(this._buildHint());
    }

    let target = null;
    if (this.phase === 'play' && this.sub === 'live') {
      let bestD = Infinity;
      const bp = this.ball.group.position;
      for (let side = 0; side < 2; side++) {
        if (this.controllers[side] < 0) continue;
        const p = this.players[this.activeLocal[side]];
        if (!p || p.side !== side) continue;
        const d = Math.hypot(p.x - bp.x, p.z - bp.z);
        if (d < bestD) { bestD = d; target = p; }
      }
    } else if (this.phase === 'tipoff') {
      for (let side = 0; side < 2; side++) {
        if (this.controllers[side] < 0) continue;
        const p = this.players[this.activeLocal[side]];
        if (p && p.side === side) { target = p; break; }
      }
    }
    if (target) {
      this.indicator.group.visible = true;
      this.indicator.group.position.set(target.x, target.y, target.z);
    } else {
      this.indicator.group.visible = false;
    }
  }

  _updateHype(dt) {
    let floor, rate;
    if (this.phase === 'final') { floor = 0.72; rate = 0.05; }
    else if (this.phase === 'break') { floor = 0.36; rate = 0.1; }
    else if (this.phase === 'tipoff') { floor = 0.42; rate = 0.03; }
    else { floor = this.suddenDeath ? 0.56 : 0.3; rate = 0.038; }
    if (this.hype > floor) this.hype = Math.max(floor, this.hype - dt * rate);
  }

  /* ------------------------------------------------------------------ */
  /*  main update                                                        */
  /* ------------------------------------------------------------------ */

  update(dt, controls) {
    dt = clamp(Number.isFinite(dt) ? dt : 1 / 60, 0, 0.05);
    if (this.paused) return;
    this.time += dt;
    this._frameDt = dt;
    const ctl = controls || ZERO_CONTROLS;
    this._curControls = ctl;

    if (this.phase === 'menu') {
      this._menuT += dt;
      this._updateMenu(dt);
      this._updateCamera(dt);
      this._animateAll(dt);
      this._updateUI(dt);
      return;
    }

    if (this.phase === 'tipoff') {
      this._updateTipOff(dt);
    } else if (this.phase === 'play') {
      if (this.sub !== 'replay') this.stateTime += dt;
      this._updateLive(dt, ctl);
    } else if (this.phase === 'break') {
      this._updateBreak(dt);
    } else if (this.phase === 'final') {
      this._updateFinal(dt);
    }

    if (this.fastMode) return;

    this._updateCamera(dt);
    if (this.phase === 'play' && (this.sub === 'live' || this.sub === 'dead')) {
      this._recordSnapshot(dt);
    }
    if (this.sub !== 'replay') this._animateAll(dt);
    this._updateUI(dt);
    this._updateHype(dt);
    this.audio.setHype(this.hype);
    let fire = 0;
    for (const p of this.players) if (p.onFire) fire += 0.45;
    if (this.ball.hot) fire += 0.1;
    this.audio.setFire(clamp(fire, 0, 1));
  }
}
