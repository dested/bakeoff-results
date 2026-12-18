// The game: owns the world, the renderers and the presentation (audio, UI calls, replays, camera).
import * as THREE from 'three';
import { COURT } from '../shared/consts.js';
import { TEAMS, PLAYERS } from '../shared/teams.js';
import { World } from '../sim/world.js';
import { RNG } from '../sim/rng.js';
import { forceDunk } from '../sim/actions.js';
import { CameraDirector } from './camera.js';
import { ReplayBuffer } from './replay.js';
import { newSnapshot, lerpSnapshot, copySnapshot } from './interp.js';
import { handleEvent } from './events.js';
import { buildHud } from './hud.js';
import { createArena } from '../render/arena/index.js';
import { createPost } from '../render/arena/post.js';
import { createPlayerModel, createBallModel } from '../render/characters/index.js';

const STEP = 1 / 60;

// A module that may be missing an optional member must never take the game down: missing methods become no-ops.
function lenient(obj) {
  const noop = () => undefined;
  return new Proxy(obj, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'symbol') return undefined;
      return new Proxy(noop, { get: (_, kk) => (typeof kk === 'symbol' ? undefined : noop), apply: () => undefined });
    },
  });
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function colorDist(a, b) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

export class Game {
  constructor({ canvas, input, audio, ui, quality = 'high', speed = 1, mode = 'menu' }) {
    this.canvas = canvas; this.input = input; this.audio = audio; this.ui = ui; this.quality = quality;
    this.speed = speed; this.mode = mode; // 'menu' | 'play' | 'demo' | 'film'
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance', stencil: false });
    this.basePR = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 2);
    renderer.setPixelRatio(this.basePR);
    this.avgDt = 1 / 60; this.sinceAdapt = 0; this.resScale = 1; this.fixedRes = new URLSearchParams(location.search).has('fixedres');
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 200);
    this.director = new CameraDirector(this.camera);
    this.arena = lenient(createArena({ renderer, scene: this.scene, quality }));
    this.post = createPost(renderer, this.scene, this.camera, quality);
    this.models = []; this.ball = null;
    this.replayBuf = new ReplayBuffer(560);
    this.world = null; this.config = null;
    this.snapPrev = newSnapshot(); this.snapCur = newSnapshot(); this.snapView = newSnapshot(); this.snapTmp = newSnapshot();
    this.accum = 0; this.lastTs = 0; this.time = 0; this.frameCount = 0;
    this.state = 'idle';       // idle | intro | play | paused | replay
    this.slows = [];           // [{from, until, scale}] in sim time (slow motion / hit stops)
    this.excite = 0.3; this.exciteTarget = 0.3;
    this.sayCd = 0; this.lastReplayAt = -99; this.pending = [];
    this.clipQueue = []; this.replay = null; this.highlights = [];
    this.flash = 0; this.aberr = 0;
    this.hudObj = null;
    this.breakShown = false; this.finalShown = false; this.finalAt = -1;
    this.sparse = 0;
    this.prng = new RNG(20260101); // presentation-only randomness: never touches the simulation's RNG
    this.perf = { sim: 0, render: 0, frames: 0, max: 0, spikes: 0, sec: { models: 0, arena: 0, hud: 0, audio: 0, step: 0 } }; this.errCount = 0;
    this.noRender = new URLSearchParams(location.search).has('norender');
    this.manual = new URLSearchParams(location.search).has('manual');
    this._tmpV = new THREE.Vector3();
    this.mouseIdleHide = true;
    this.fireLoopOn = false; this.lastShotClockInt = -1;
    this.lastShotInfo = [null, null, null, null];
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.warn('WebGL context lost'); });
    canvas.addEventListener('webglcontextrestored', () => console.warn('WebGL context restored')); // three.js re-uploads its resources itself
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.loop = this.loop.bind(this);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.post && this.post.setSize) this.post.setSize(w, h);
    if (this.ui) this.ui.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
    this.director.aspect = w / h;
  }

  // ---------------------------------------------------------------- match set-up
  teamColors(config) {
    const t0 = TEAMS[config.teams[0]], t1 = TEAMS[config.teams[1]];
    const c0 = t0.home;
    let c1 = t1.home;
    if (config.teams[0] === config.teams[1] || colorDist(c0.primary, c1.primary) < 120) c1 = t1.away;
    return [c0, c1];
  }

  startMatch(config) {
    this.config = config;
    this.world = new World(config);
    this.colors = this.teamColors(config);
    // models
    for (const m of this.models) { this.scene.remove(m.root); m.dispose && m.dispose(); }
    this.models = [];
    for (let i = 0; i < 4; i++) {
      const p = this.world.players[i];
      const m = createPlayerModel({ look: p.pd.look, colors: this.colors[p.team], number: p.pd.number, name: p.pd.name });
      this.scene.add(m.root);
      this.arena.castShadows(m.root);
      this.models.push(m);
    }
    if (!this.ball) { this.ball = createBallModel(); this.scene.add(this.ball.mesh); this.arena.castShadows(this.ball.mesh); }
    this.arena.setTeams(this.colors[0], this.colors[1], TEAMS[config.teams[0]], TEAMS[config.teams[1]]);
    this.world.snapshot(this.snapCur); copySnapshot(this.snapCur, this.snapPrev);
    this.replayBuf = new ReplayBuffer(560);
    this.accum = 0; this.slows.length = 0; this.excite = 0.3; this.exciteTarget = 0.3;
    // delayed arena callbacks (backboard restore, rim-hang release) are dropped below: undo their effects now, or a match started
    // within ~3 s of a shattering dunk keeps a broken backboard / a bent rim for good
    const hoops = this.arena.hoops;
    if (hoops) for (let i = 0; i < 2; i++) { if (hoops[i] && hoops[i].isShattered && hoops[i].isShattered()) this.arena.restore(i); this.arena.hang(i, 0); }
    this.breakShown = false; this.finalShown = false; this.finalAt = -1; this.pending.length = 0;
    this.replay = null; this.clipQueue.length = 0; this.highlights.length = 0; this.lastReplayAt = -99;
    this.cutClip = null;
    this.state = 'play'; this.saidLastMinute = false;
    this.world.startMatch();
    if (config.intro && (config.humans || []).length && this.mode === 'play' && this.ui.showIntro) { this.state = 'intro'; this.ui.showIntro(config); }
    this.hudShowsReplay = false;
    this.director.fx = 0;
    if (this.mode === 'film' || this.mode === 'demo' || (config.intro && this.state !== 'intro')) this.director.startIntro();
    this.models.forEach((m, i) => m.update(this.snapCur.players[i], 0, 0));
  }

  // ---------------------------------------------------------------- main loop
  start() { requestAnimationFrame(this.loop); }

  loop(ts) {
    requestAnimationFrame(this.loop);
    if (this.virtual) { this.lastTs = 0; return; }
    if (!this.lastTs) this.lastTs = ts;
    let dt = (ts - this.lastTs) / 1000; this.lastTs = ts;
    this.adaptResolution(dt);
    dt = clamp(dt, 0, 0.1);
    if (Math.abs(dt - STEP) < 0.0017) dt = STEP;
    this.frame(dt);
  }

  // Insurance for slow machines: if frames take too long for a few seconds, render at a lower resolution.
  adaptResolution(rawDt) {
    if (this.fixedRes || this.virtual || this.manual || document.hidden || rawDt > 0.5) return;
    this.avgDt += (rawDt - this.avgDt) * 0.04;
    this.sinceAdapt += rawDt;
    if (this.sinceAdapt > 2.5 && this.avgDt > 0.025 && this.resScale > 0.55 && this.frameCount > 90) {
      this.resScale = Math.max(0.55, this.resScale * 0.8);
      this.sinceAdapt = 0; this.avgDt = 1 / 60;
      this.renderer.setPixelRatio(this.basePR * this.resScale);
      this.renderer.setSize(this.w, this.h, false);
      if (this.post && this.post.setSize) this.post.setSize(this.w, this.h);
    }
  }

  frame(dt) {
    this.frameCount++;
    if (this.frameCount === 1) this.firstFrameAt = performance.now();
    this.time += dt;
    const w = this.world;
    if (!w) return;
    const t0 = performance.now();
    this.audio.update && this.audio.update(dt);
    this.perf.sec.audio = Math.max(this.perf.sec.audio, performance.now() - t0);
    if (this.state === 'replay') this.updateReplay(dt);
    else if (this.state === 'paused') { /* frozen */ }
    else this.updateLive(dt);
    const t1 = performance.now();
    try { this.render(dt); } catch (err) { if (this.errCount++ < 8) console.error('render', err); }
    const t2 = performance.now();
    const pf = this.perf;
    pf.sim += ((t1 - t0) - pf.sim) * 0.05; pf.render += ((t2 - t1) - pf.render) * 0.05; pf.frames++;
    if (pf.frames === 400) { for (const k in pf.sec) pf.sec[k] = 0; pf.max = 0; pf.spikes = 0; }
    const ft = t2 - t0; pf.max = Math.max(ft, pf.max * 0.995); if (ft > 12 && pf.frames > 200) pf.spikes = (pf.spikes || 0) + 1;
  }

  updateLive(dt) {
    const w = this.world;
    const humans = this.config.humans || [];
    // --- inputs
    if (this.mode !== 'menu') {
      const single = humans.length === 1;
      for (const h of humans) {
        const idx = h.team * 2 + h.slot;
        const s = this.input.sample(h.pad, single);
        w.setInput(idx, s);
      }
    }
    // --- time scale (slow motion on spectacular moments)
    let scale = this.speed;
    for (let i = this.slows.length - 1; i >= 0; i--) {
      const sl = this.slows[i];
      if (w.t >= sl.until) this.slows.splice(i, 1);
      else if (w.t >= sl.from) scale = Math.min(scale, this.speed * sl.scale);
    }
    if (this.state === 'intro') scale = 0;
    if (this.world.phase === 'pregame' && this.director.introT >= 0 && false) scale = 1;
    if (this.manual) scale = 0;
    this.accum += dt * scale;
    let steps = 0;
    const maxSteps = Math.max(4, Math.ceil(this.speed * 3));
    while (this.accum >= STEP && steps < maxSteps) {
      this.stepOnce();
      this.accum -= STEP; steps++;
    }
    if (steps >= maxSteps) this.accum = 0;
    const alpha = clamp(this.accum / STEP, 0, 1);
    lerpSnapshot(this.snapPrev, this.snapCur, alpha, this.snapView);
    // replay clip finished recording?
    if (this.cutClip && w.t >= this.cutClip.endT) this.finishClip();
    if (this.clipQueue.length && w.phase !== 'final' && this.mode !== 'menu') this.maybeStartReplay();
    this.updateMeta(dt);
  }

  stepOnce() {
    const w = this.world;
    // swap snapshots
    const t = this.snapPrev; this.snapPrev = this.snapCur; this.snapCur = t;
    w.step(STEP);
    w.snapshot(this.snapCur);
    const evs = w.events;
    this.replayBuf.push(this.snapCur, evs.length ? evs.filter((e) => REPLAY_EVENTS.has(e.type)) : null);
    if (evs.length) {
      for (let i = 0; i < evs.length; i++) {
        try { handleEvent(this, evs[i]); } catch (err) { if (this.errCount++ < 5) console.error('event handler', evs[i].type, err); }
      }
      evs.length = 0;
    }
  }

  exciteSpike(v) { this.excite = Math.max(this.excite, v); }

  // Boot-time warm-up: compile every shader program (arena, post, fire/turbo effects) before the first real frame.
  async warm() {
    try {
      this.models.forEach((m, i) => { const P = Object.assign({}, this.snapCur.players[i], { fire: true, usingTurbo: true, hit: 1, speed: 7 }); m.update(P, 1 / 60, 0); });
      const b = Object.assign({}, this.snapCur.ball, { fire: true, speed: 9 });
      this.ball.update(b, 1 / 60);
      await this.arena.warm(this.camera);
      if (this.post.warm) this.post.warm();
      this.renderer.render(this.scene, this.camera);
      this.models.forEach((m, i) => m.update(this.snapCur.players[i], 1 / 60, 0));
      this.ball.update(this.snapCur.ball, 1 / 60);
    } catch (e) { console.warn('warm-up failed', e); }
  }

  // Virtual-time stepping (tools): run `seconds` of frames at exactly 1/60 s each, rendering only every k-th frame.
  advance(seconds, k = 30) {
    this.virtual = true;
    const n = Math.round(seconds * 60);
    const nr = this.noRender;
    for (let i = 0; i < n; i++) {
      this.noRender = (i % k) !== k - 1;
      this.frame(1 / 60);
    }
    this.noRender = nr;
  }

  // ---- debug / test hooks (used with ?manual=1)
  debugStep(n = 1) {
    for (let i = 0; i < n; i++) this.stepOnce();
    this.accum = 0;
    lerpSnapshot(this.snapCur, this.snapCur, 0, this.snapView);
  }
  debugDunk(id, idx = 0, dist = 3.4, zoff = 0) {
    this.director.introT = -1;
    forceDunk(this.world, this.world.players[idx], id, dist, zoff);
    this.world.events.length = 0;
    this.world.snapshot(this.snapCur); copySnapshot(this.snapCur, this.snapPrev);
    lerpSnapshot(this.snapCur, this.snapCur, 0, this.snapView);
  }

  introDone() {
    if (this.state !== 'intro') return;
    this.state = 'play'; this.director.startIntro();
  }

  setPaused(on) {
    if (this.input.flush) this.input.flush();   // keys pressed on the pause screen must not leak into the match
    if (on && this.state !== 'paused') {
      this._prevState = this.state; this.state = 'paused';
      this.ui.showPause && this.ui.showPause({ config: this.config });
      this.audio.sfx('ui');
    } else if (!on && this.state === 'paused') {
      this.state = this._prevState || 'play';
      this.ui.hidePause && this.ui.hidePause();
    }
  }
  skipReplay() { if (this.state === 'replay' && this.replay) this.replay.t = 1e9; }

  // ---------------------------------------------------------------- replays
  scheduleClip(e) {
    if (this.mode === 'menu') return;
    const w = this.world;
    if (w.t - this.lastReplayAt < 28 && !e.force) return;
    if (this.cutClip) return;
    this.cutClip = { t0: w.t - 2.1, endT: w.t + 1.0, double: !!e.double, side: w.players[e.p] ? Math.sign(w.players[e.p].x) || 1 : 1, label: e.label || 'SLAM', p: e.p, dunkId: e.dunkId };
  }

  finishClip() {
    const c = this.cutClip; this.cutClip = null;
    const frames = this.replayBuf.clip(c.t0, c.endT);
    if (frames.length > 30) {
      // side: the hoop the dunker attacked
      let slam = frames.findIndex((f) => f.evs && f.evs.some((x) => x.type === 'dunk' || x.type === 'score'));
      if (slam < 0) slam = Math.floor(frames.length * 0.65);
      this.clipQueue.push({ frames, side: c.side, label: c.label, p: c.p, slam, double: c.double, at: this.world.t });
      this.highlights.push({ frames, side: c.side, p: c.p, slam, double: false });
      if (this.highlights.length > 6) this.highlights.shift();
    }
  }

  maybeStartReplay() {
    const w = this.world;
    // start when the ball is dead (after a basket / between plays) so we do not interrupt live action
    while (this.clipQueue.length && w.t - this.clipQueue[0].at > 7) this.clipQueue.shift();   // stale
    if (!this.clipQueue.length) return;
    if (!((w.deadBall && w.phase === 'play') || (w.phase === 'periodEnd' && w.ball.mode === 'dead'))) return;
    if (this.state !== 'play') return;
    const clip = this.clipQueue.shift();
    this.startReplay(clip);
  }

  startReplay(clip) {
    this.replay = { clip, pass: 0, t: 0, i: 0, kinds: pickKinds(clip, this.prng), done: false };
    this.state = 'replay';
    this.lastReplayAt = this.world.t;
    this.audio.loop && this.audio.loop('replay', true);
    this.ui.clearCalls && this.ui.clearCalls();
    this.replayFrom = true;
  }

  updateReplay(dt) {
    const r = this.replay, frames = r.clip.frames;
    const skip = this.mode === 'play' && this.input && (this.skipPressed());
    const nFr = frames.length;
    if (r.pass === 1 && !r.second) { r.second = true; r.t = Math.max(0, r.clip.slam - 28); r.endAt = Math.min(nFr - 1, r.clip.slam + 22); }
    // slow right around the slam, brisk elsewhere
    const slam = r.clip.slam;
    const near = Math.abs(r.t - slam) < (r.pass === 0 ? 20 : 34);
    const speed = r.pass === 0 ? (near ? 0.34 : 0.85) : 0.32;
    r.t += dt * speed * 60;
    let f = r.t;
    const endAt = r.endAt ?? (nFr - 1);
    if (f >= endAt || skip) {
      if (r.pass === 0 && !skip && r.clip.double) { r.pass = 1; }
      else { this.endReplay(); return; }
    }
    f = clamp(r.t, 0, nFr - 1);
    const i0 = Math.floor(f), i1 = Math.min(nFr - 1, i0 + 1), a = f - i0;
    lerpSnapshot(frames[i0], frames[i1], a, this.snapView);
    // events recorded inside the clip: replay sounds/net/rim at lower volume
    if (r.lastI === undefined || r.lastI > i0) r.lastI = i0 - 1;
    for (let k = r.lastI + 1; k <= i0; k++) if (frames[k] && frames[k].evs) for (const e of frames[k].evs) handleEvent(this, e, true);
    r.lastI = i0;
    this.updateMeta(dt);
  }

  skipPressed() {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
    for (const g of pads) for (const i of [0, 1, 2, 9]) if (g.buttons[i] && g.buttons[i].pressed) return this._skipDebounce();
    return this.input.isDown('Enter') && this._skipDebounce();
  }
  _skipDebounce() { return this.replay && this.replay.t > 40; }

  endReplay() {
    if (this.input.flush) this.input.flush();   // presses made while the replay was showing (e.g. Space to skip it) are not game actions
    this.state = 'play'; this.replay = null;
    this.audio.loop && this.audio.loop('replay', false);
    this.director.blend = 1; this.director.fromPos.copy(this.camera.position);
    this.director.fromLook.copy(this.director._curLook || this.director.look); this.director.fromFov = this.camera.fov;
    lerpSnapshot(this.snapPrev, this.snapCur, 1, this.snapView);
    this.accum = 0;
  }

  // ---------------------------------------------------------------- meta per frame: excitement, loops, break/final panels
  updateMeta(dt) {
    const w = this.world;
    for (let i = this.pending.length - 1; i >= 0; i--) if (this.time >= this.pending[i].at) { const f = this.pending[i].fn; this.pending.splice(i, 1); f(); }
    this.sayCd = Math.max(0, this.sayCd - dt);
    this.exciteTarget = 0.28 + (w.phase === 'play' ? 0.1 : 0) + clamp((w.clock < 20 && w.phase === 'play' ? 0.2 : 0), 0, 0.2) + (Math.abs(w.score[0] - w.score[1]) < 6 ? 0.08 : 0);
    this.excite = Math.max(this.exciteTarget, this.excite - dt * 0.16);
    this.audio.crowd.setLevel(clamp(this.excite, 0, 1));
    this.audio.music.setIntensity(clamp(this.excite * 1.1, 0, 1));
    if (w.phase === 'play' && w.period === 4 && w.clock < 60 && !this.saidLastMinute) { this.saidLastMinute = true; this.audio.say('lastminute'); this.ui.call('lastMinute', {}); }
    // turbo ignition cue for human players
    for (const p of w.players) {
      if (p.human >= 0 && p.usingTurbo !== p._turboSeen) { p._turboSeen = p.usingTurbo; if (p.usingTurbo && this.state === 'play') this.audio.sfx('turboOn', { vol: 0.35 }); }
    }
    // fire loop
    const anyFire = w.players.some((p) => p.fire);
    if (anyFire !== this.fireLoopOn) { this.fireLoopOn = anyFire; this.audio.loop('fireLoop', anyFire); }
    // shot clock beeps in the last 5 seconds
    if (w.shotClockOn && w.shotClock != null && w.phase === 'play') {
      const s = Math.ceil(w.shotClock);
      if (s <= 5 && s !== this.lastShotClockInt && s > 0) { this.audio.sfx('beep', { vol: 0.5, pitch: 1.2 - s * 0.03 }); }
      this.lastShotClockInt = s;
    }
    // break & final panels
    if (w.phase === 'break' && !this.breakShown) {
      this.breakShown = true;
      this.showBreak();
    } else if (w.phase !== 'break' && this.breakShown) { this.breakShown = false; if (this.ui.hideBreak) this.ui.hideBreak(); }
    if (w.phase === 'final' && !this.finalShown) {
      if (this.finalAt < 0) this.finalAt = this.time + (this.mode === 'film' ? 3 : 2.6);
      if (this.time >= this.finalAt) { this.finalShown = true; this.showFinal(); }
    }
    if (w.phase === 'final') this.world.done = true;
  }

  showBreak() {
    const w = this.world;
    const info = this.matchInfo();
    info.seconds = w.breakT;
    const otNext = w.period >= 4 && w.score[0] === w.score[1];
    info.nextLabel = otNext ? 'OVERTIME' : w.period >= 4 ? 'NEXT' : 'NEXT QUARTER';
    if (w.period > 4) info.title = `END OF ${w.periodLabel()}`;
    this.audio.music.start('break');
    this.ui.showBreak && this.ui.showBreak(info);
  }

  matchInfo() {
    const w = this.world;
    return {
      teams: this.config.teams.slice(), colors: this.colors.map((c) => c.primary),
      score: [w.score[0], w.score[1]],
      byQuarter: [w.periodScores.map((a) => a[0]), w.periodScores.map((a) => a[1])],
      players: w.players.map((p) => ({ idx: p.idx, team: p.team, slot: p.slot, name: p.pd.name, short: p.pd.short, number: p.pd.number, human: p.human, stats: { ...p.stats } })),
      winner: w.winner, quarter: w.period, overtime: w.period > 4, config: this.config,
    };
  }

  showFinal() {
    const info = this.matchInfo();
    this.audio.music.start('final');
    this.ui.showFinal && this.ui.showFinal(info);
  }

  // ---------------------------------------------------------------- render
  render(dt) {
    const w = this.world;
    const view = this.snapView;
    const T0 = performance.now();
    // models
    for (let i = 0; i < 4; i++) this.models[i].update(view.players[i], dt, this.time);
    this.ball.update(view.ball, dt);
    const T1 = performance.now();
    // camera
    const ctx = { live: w.phase === 'play' || w.phase === 'tipoff', attackSide: w.poss >= 0 ? w.attackSide(w.poss) : 0, phase: w.phase };
    const wasReplay = this._wasReplay;
    if (this.state === 'replay') {
      const r = this.replay;
      const kind = r.kinds[r.pass];
      this.director.replay(kind, r.t / 60, r.clip.side, view);
    } else if (this.director.introT >= 0) this.director.intro(dt);
    else this.director.broadcast(dt, view, ctx);
    this.director.apply(dt, wasReplay && this.state !== 'replay');
    this._wasReplay = this.state === 'replay';
    // arena
    const b = view.ball;
    const fl = this.flash; this.flash = Math.max(0, this.flash - dt * 2.2);
    this.arena.update(dt, {
      time: this.time, excitement: this.excite, scores: w.score, clock: w.clock, shotClock: w.shotClockOn || w.shotClock != null ? w.shotClock : null, quarter: w.period,
      ballX: b.x, ballY: b.y, ballZ: b.z, focusX: this.director.fx, focusZ: 0, flash: fl,
      teamNames: this.config.teams.map((i) => TEAMS[i].abbr),
    });
    if (this.post.setFlash) this.post.setFlash(fl);
    this.aberr = Math.max(0, this.aberr - dt * 2.5);
    if (this.post.setAberration) this.post.setAberration(this.aberr);
    const T2 = performance.now();
    // HUD
    if (this.mode !== 'menu' || this.showHudInMenu) {
      const h = buildHud(this, view);
      this.ui.drawHUD(h, dt);
    } else this.ui.drawHUD(null, dt);
    const T3 = performance.now();
    const sm = this.perf.sec; sm.models = Math.max(sm.models, T1 - T0); sm.arena = Math.max(sm.arena, T2 - T1); sm.hud = Math.max(sm.hud, T3 - T2);
    this.renderer.info.reset();
    if (!this.noRender) this.post.render(dt);
  }
}

const REPLAY_EVENTS = new Set(['dunk', 'rim', 'board', 'swishNet', 'shatter', 'hang', 'land', 'block', 'shove', 'fall', 'steal', 'score', 'jump', 'lob', 'pass', 'catch']);

function pickKinds(clip, rng) {
  const sets = [['low', 'tele'], ['under', 'side'], ['corner', 'low'], ['side', 'under'], ['tele', 'corner'], ['low', 'corner'], ['side', 'tele']];
  return sets[rng.int(sets.length)];
}
