// RIM RIOT — boot, game flow and the frame loop.
import { createView } from './render/view.js';
import { createInput } from './input.js';
import { createDirector } from './director.js';
import { createAudio, createUI } from './modules.js';
import { createGame, simulateMatch, matchSetup, SHOOT_APEX, SHOOT_LAND } from './sim/game.js';
import { TEAMS, LEAGUE } from './sim/teams.js';
import { DT, RULES } from './sim/constants.js';

const params = new URLSearchParams(location.search);
const DEMO = params.has('demo') ? (params.get('demo') || '1') : null;
const FILM = params.has('film');
const ADAPT = !params.has('noadapt');
const SPEED = Math.max(0.1, Number(params.get('speed')) || 1); // debug: fast-forward
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- public hooks (available before anything loads)
const app = {
  mode: 'boot', game: null, cfg: null, paused: false, timeScale: 1, freeze: 0, acc: 0,
  snapA: null, snapB: null, replay: null, ring: [], ringN: 0, ringHead: 0, evRing: [],
  lastReplayAt: -99, replayKind: 0, finalShown: false, introOn: false, meterShown: [false, false],
  adapt: { slowT: 0, probe: null, off: false },
  slots: [], labels: ['CPU', 'CPU', 'CPU', 'CPU'], humanIdx: [], attractTimer: 0, time: 0, frames: 0, fps: 60,
};
const real = () => (app.game && app.cfg && app.cfg.mode !== 'attract' ? app.game : null);
window.__hoops = {
  get quarter() { const g = real(); return g ? g.quarter : 1; },
  get clock() { const g = real(); return g ? Math.max(0, g.clock) : RULES.quarterLen; },
  get score() { const g = real(); return g ? [g.score[0], g.score[1]] : [0, 0]; },
  get phase() { const g = real(); return g ? g.phase : app.mode; },
  get done() { const g = real(); return !!(g && g.done); },
  sim(seed, opts) { return simulateMatch(seed === undefined ? 1 : seed, opts); },
  get teams() { const g = real(); return g ? g.teams.map((t) => t.city + ' ' + t.name) : []; },
  get fps() { return Math.round(app.fps); },
  get quality() { return view.quality; },
  app,
  get info() { const r = view.stats(); return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures, programs: r.programs ? r.programs.length : 0 }; },
};

// ---------------------------------------------------------------- modules
const BOOTLOG = params.has('bootlog');
const mark = (m) => { if (BOOTLOG) console.log('[boot] ' + m + ' @' + performance.now().toFixed(0)); };
mark('start');
const stage = document.getElementById('stage');
const uiRoot = document.getElementById('ui');
const audio = params.has('noaudio') ? new Proxy({}, { get: () => () => null }) : createAudio();
try { audio.init(); } catch (e) { console.warn('audio init', e); }
const view = createView(stage, { teams: [TEAMS[0], TEAMS[1]], nopost: params.has('nopost'), samples: params.has('samples') ? Number(params.get('samples')) : 4 });
mark('view');
const ui = createUI(uiRoot, { teams: TEAMS, league: LEAGUE, onSound: (n) => audio.sfx(n, { vol: 0.8 }) });
mark('ui');
const input = createInput();
const director = createDirector({ view, audio, ui });
const ctx = { attract: false, film: false, demo: false };
const scr = { x: 0, y: 0, on: false, behind: false };
const hudState = { score: [0, 0], quarter: 1, overtime: 0, clock: 0, shotClock: 24, phase: '', possession: -1, players: [0, 1, 2, 3].map(() => ({ turbo: 1, fire: false, streak: 0, hasBall: false, sx: 0, sy: 0, onScreen: false, y: 0 })) };

const RING = 450; // ~7.5 s of history at 60 Hz for replays

function copySnap(dst, src) {
  for (let i = 0; i < 4; i++) {
    const a = src.players[i], b = dst.players[i];
    const tg = b._tgt;
    Object.assign(b, a);
    b._tgt = tg;
    if (a.target) { tg.x = a.target.x; tg.y = a.target.y; tg.z = a.target.z; b.target = tg; } else b.target = null;
  }
  Object.assign(dst.ball, src.ball);
  dst.time = src.time; dst.phase = src.phase; dst.quarter = src.quarter; dst.clock = src.clock; dst.shotClock = src.shotClock;
  dst.score[0] = src.score[0]; dst.score[1] = src.score[1]; dst.possession = src.possession;
}

// ---------------------------------------------------------------- match set-up
function startMatch(cfg) {
  app.cfg = cfg;
  const mode = cfg.mode;
  const controllers = ['cpu', 'cpu', 'cpu', 'cpu'];
  const levels = ['pro', 'pro', 'pro', 'pro'];
  app.labels = ['CPU', 'CPU', 'CPU', 'CPU'];
  app.humanIdx = [];
  if (mode === '1p') { controllers[0] = 'human'; app.humanIdx = [0]; levels[1] = 'mate'; levels[2] = levels[3] = cfg.difficulty || 'pro'; }
  else if (mode === '2p') { controllers[0] = 'human'; controllers[2] = 'human'; app.humanIdx = [0, 2]; levels[1] = levels[3] = 'mate'; }
  else if (mode === 'coop') { controllers[0] = 'human'; controllers[1] = 'human'; app.humanIdx = [0, 1]; levels[2] = levels[3] = cfg.difficulty || 'pro'; }
  else if (mode === 'attract' || mode === 'film') { levels.fill('show'); }
  app.humanIdx.forEach((idx, slot) => { app.labels[idx] = 'P' + (slot + 1); });
  input.setMode(app.humanIdx.length > 1 ? '2p' : '1p');
  const interactive = app.humanIdx.length > 0;
  const g = createGame({
    seed: cfg.seed, teams: cfg.teams, controllers, levels,
    breakLen: interactive ? 900 : (mode === 'film' ? 3 : 5),
    quarterLen: cfg.quarterLen,
  });
  app.game = g; app.paused = false; app.replay = null; app.acc = 0; app.finalShown = false; app.timeScale = 1; app.freeze = 0;
  app.snapA = g.blankSnap(); app.snapB = g.blankSnap();
  app.ring = []; for (let i = 0; i < RING; i++) app.ring.push(g.blankSnap());
  app.ringN = 0; app.ringHead = 0; app.evRing = []; app.lastReplayAt = -99;
  ctx.attract = mode === 'attract'; ctx.film = mode === 'film'; ctx.demo = mode === 'demo';
  director.reset(); director.quiet = ctx.attract; director.muted = ctx.attract || SPEED > 2;
  const P1 = '#19e0ff', P2 = '#b8ff2a';
  const players = g.players.map((p, i) => ({ def: p.def, team: p.team, human: p.ctrl === 'human', label: app.labels[i], color: p.ctrl === 'human' ? (app.labels[i] === 'P1' ? P1 : P2) : g.teams[p.team].colors.primary }));
  view.setMatch(g.teams, players);
  ui.hud.setMatch({ teams: g.teams, players });
  ui.hud.show(!ctx.attract);
  ui.banner(null);
  // put everyone where the tip will happen so the intro has something to look at
  g.start(); g.phase = 'pregame';
  g.snapshot(app.snapA); g.snapshot(app.snapB);
  view.snapRigs();
  app.mode = 'match';
  if (ctx.attract) { g.phase = 'tipoff'; view.camRig.setMode('attract', { snap: true }); audio.music('title'); return; }
  // versus splash, then the jump ball
  const introLen = cfg.introLen ?? (interactive ? 4.2 : 3.2);
  app.introOn = true; app.introStart = app.time;
  view.camRig.setMode('intro', { dur: introLen + 0.4, snap: true, force: true });
  audio.music('game');
  audio.cheer(0.6);
  ui.showIntro({ teams: g.teams, seconds: introLen, onDone: beginTip });
  const t = g.teams;
  setTimeout(() => { if (app.introOn) audio.say('team_' + t[0].id, { priority: 1 }); }, 350);
}

function beginTip() {
  if (!app.introOn) return;
  app.introOn = false; app.introEndAt = app.time;
  ui.hideScreen();
  if (app.game && app.game.phase === 'pregame') { app.game.phase = 'tipoff'; app.game.phaseT = 0; view.camRig.setMode('tip', { snap: false, force: true }); }
}

function boxStats(g) { return g.boxScore().map((b) => ({ name: b.name, team: b.team, pts: b.pts, fgm: b.fgm, fga: b.fga, tpm: b.tpm, tpa: b.tpa, dunks: b.dunks, reb: b.reb, ast: b.ast, stl: b.stl, blk: b.blk, shoves: b.shoves })); }
function mvpOf(g) {
  let best = 0, bv = -1;
  g.players.forEach((p, i) => { const s = p.stats; const v = s.pts + s.reb * 0.7 + s.ast * 0.7 + s.stl * 1.2 + s.blk * 1.2 + s.dunks * 0.5 + (p.team === g.winner ? 4 : 0); if (v > bv) { bv = v; best = i; } });
  const p = g.players[best];
  return { name: p.def.name, short: p.def.short, team: p.team, index: best, pts: p.stats.pts, line: `${p.stats.pts} PTS · ${p.stats.dunks} DUNKS · ${p.stats.stl} STL · ${p.stats.blk} BLK` };
}

function showBreak(e) {
  const g = app.game;
  const interactive = app.humanIdx.length > 0;
  const half = e.quarter === 2;
  const title = e.overtimeNext ? (e.quarter >= RULES.quarters ? (e.quarter === RULES.quarters ? 'END OF REGULATION' : 'END OF OVERTIME ' + (e.quarter - RULES.quarters)) : '') : (half ? 'HALFTIME' : 'END OF Q' + e.quarter);
  if (half) audio.say('halftime', { priority: 2 });
  ui.showBreak({
    title, sub: e.overtimeNext ? 'ALL SQUARE — OVERTIME NEXT' : (half ? 'TWO QUARTERS TO PLAY' : ''),
    teams: g.teams, score: [g.score[0], g.score[1]], quarterScores: g.quarterScores.map((q) => q.slice()), playerStats: boxStats(g),
    seconds: interactive ? (half ? 12 : 8) : (ctx.film ? 2.6 : 4.2),
    onDone: () => { ui.hideScreen(); g.skipBreak(); },
  });
}

function showFinal() {
  const g = app.game;
  app.finalShown = true;
  audio.music('victory');
  ui.hud.show(false);
  ui.showFinal({
    teams: g.teams, score: [g.score[0], g.score[1]], quarterScores: g.quarterScores.map((q) => q.slice()), playerStats: boxStats(g), mvp: mvpOf(g).index, winner: g.winner,
    onRematch: () => { ui.hideScreen(); startMatch(Object.assign({}, app.cfg, { seed: (Math.random() * 1e9) | 0 })); },
    onMenu: () => { ui.hideScreen(); goTitle(true); },
  });
}

// ---------------------------------------------------------------- menus
function randomTeams() { const a = (Math.random() * TEAMS.length) | 0; let b = (Math.random() * (TEAMS.length - 1)) | 0; if (b >= a) b++; return [a, b]; }

function goTitle(toMenu) {
  startMatch({ mode: 'attract', teams: randomTeams(), seed: (Math.random() * 1e9) | 0 });
  app.mode = 'title';
  input.setNavSplit(false);
  if (toMenu) openMenu(); else ui.showTitle({ onStart: openMenu });
}
function openMenu() {
  app.mode = 'menu';
  audio.sfx('uiStart');
  input.setNavSplit(false);
  ui.showMainMenu({
    onChoose: (m) => {
      if (m === 'controls') { ui.showControls({ onBack: openMenu }); return; }
      if (m === 'demo') { ui.hideScreen(); startMatch({ mode: 'demo', ...matchSetup((Math.random() * 1e9) | 0) }); return; }
      input.setNavSplit(m === '2p'); input.setMode(m === '2p' || m === 'coop' ? '2p' : '1p');
      ui.showSetup({
        mode: m,
        onDone: (r) => { input.setNavSplit(false); ui.hideScreen(); startMatch({ mode: m, teams: r.teams, difficulty: r.difficulty || 'pro', seed: (Math.random() * 1e9) | 0 }); },
        onBack: () => { input.setMode('1p'); openMenu(); },
        onHover: () => {},
      });
    },
  });
}

input.onNav((action, slot) => {
  if (!ui.screen) return;
  if (performance.now() - (app.titleLeftAt || -1e9) < 80) return; // the key that left the title must not also pick a menu item
  ui.nav(action, slot);
});
input.onAny((src) => {
  // "press any button" really means any key or pad button
  if (!FILM && ui.screen === 'title' && (src === 'key' || src === 'pad')) { app.titleLeftAt = performance.now(); ui.nav('ok', 0); return; }
  if (app.replay) { endReplay(); return; }
  if (app.introOn && app.humanIdx.length > 0 && app.time - app.introStart > 0.6) { beginTip(); }
});
input.onPause((code) => {
  if (app.mode !== 'match' || !app.game || app.game.done || ctx.attract) return false;
  if (app.introOn || app.time - (app.introEndAt || -9) < 0.4 || app.replay) return false;
  if (app.paused) {
    if (code === 'Enter') return false; // Enter picks the highlighted pause option
    resume(); return true;
  }
  if (ui.screen && ui.screen !== 'intro') return false;
  if (app.humanIdx.length === 0 && code === 'Enter') return false;
  pause(); return true;
});
function pause() {
  app.paused = true; audio.pause(true); audio.sfx('uiBack');
  ui.showPause({
    onResume: resume,
    onRestart: () => { resume(); startMatch(Object.assign({}, app.cfg, { seed: (Math.random() * 1e9) | 0 })); },
    onQuit: () => { resume(); goTitle(true); },
    onControls: () => { ui.showControls({ onBack: () => { if (app.paused) pause(); } }); },
  });
}
function resume() { app.paused = false; audio.pause(false); ui.hideScreen(); }

// ---------------------------------------------------------------- replays
function startReplay(req) {
  const t0 = req.at - 1.35, t1 = req.at + 0.62;
  // is the window still in the buffer?
  const oldest = app.ring[(app.ringHead - app.ringN + RING * 2) % RING];
  if (app.ringN < 60 || oldest.time > t0 + 0.4) return false;
  app.replay = { t: Math.max(t0, oldest.time + 0.02), t0, t1, speed: 0.45, who: req.who, rimX: req.rimX, evIdx: 0, slam: req.at, i: 0 };
  app.replayKind = (app.replayKind + 1) % 3;
  const span = (t1 - app.replay.t) / 0.45;
  view.camRig.startReplay({ who: req.who, rimX: req.rimX, kind: [3, 1, 0][app.replayKind], dur: span });
  view.snapRigs(); view.fx.clear();
  view.flash(0xffffff, 0.5);
  if (ui.clearFx) ui.clearFx();
  ui.banner('REPLAY');
  audio.sfx('replayIn');
  app.lastReplayAt = app.game.time;
  for (const e of app.evRing) e.done = e.time < app.replay.t;
  return true;
}
function endReplay() {
  if (!app.replay) return;
  app.replay = null;
  view.camRig.setMode('broadcast', { snap: true, force: true });
  view.snapRigs(); view.fx.clear();
  view.flash(0xffffff, 0.4);
  ui.banner(null);
  audio.sfx('replayOut');
}
function ringAt(t, R) {
  // find the two recorded frames around time t
  const n = app.ringN;
  const at = (k) => app.ring[(app.ringHead - n + k + RING * 2) % RING];
  let i = clamp(R.i, 0, n - 2);
  while (i < n - 2 && at(i + 1).time < t) i++;
  while (i > 0 && at(i).time > t) i--;
  R.i = i;
  const a = at(i), b = at(i + 1);
  const span = b.time - a.time;
  return { a, b, alpha: span > 1e-6 ? clamp((t - a.time) / span, 0, 1) : 0 };
}
const REPLAY_FX = { dunk: 1, swish: 1, rim: 1, land: 1, fall: 1, shove: 1, block: 1 };

// ---------------------------------------------------------------- frame loop
const inputs = [null, null, null, null];
let last = performance.now();
let errCount = 0;

function tickGame() {
  const g = app.game;
  const tmp = app.snapA; app.snapA = app.snapB; app.snapB = tmp;
  for (let i = 0; i < 4; i++) inputs[i] = null;
  app.humanIdx.forEach((idx, slot) => { inputs[idx] = input.player(slot); });
  g.step(inputs);
  g.snapshot(app.snapB);
  if ((g.tick & 1) === 0) { copySnap(app.ring[app.ringHead], app.snapB); app.ringHead = (app.ringHead + 1) % RING; if (app.ringN < RING) app.ringN++; }
  for (const e of g.events) {
    director.handle(e, g, ctx);
    if (REPLAY_FX[e.type]) { app.evRing.push(Object.assign({}, e)); if (app.evRing.length > 80) app.evRing.shift(); }
    if (e.type === 'period_end' && !ctx.attract) showBreak(e);
    if (e.type === 'final') app.finalAt = app.time;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const rdt = clamp((now - last) / 1000, 0, 0.1); last = now;
  app.time += rdt; app.frames++;
  if (rdt > 0) app.fps += (1 / rdt - app.fps) * 0.05;
  // safety net: if the frame rate stays under 50 for two seconds, render at a lower resolution
  // (and put it back for good if that did not help, e.g. when the display itself runs at 30 Hz)
  const A = app.adapt;
  if (ADAPT && !A.off && app.time > 4) {
    if (A.probe) {
      A.probe.t += rdt;
      if (A.probe.t > 2.5) {
        if (app.fps < A.probe.f0 * 1.12) { view.setQuality(A.probe.q0); A.off = true; }
        A.probe = null; A.slowT = 0;
      }
    } else {
      if (app.fps < 50) A.slowT += rdt; else A.slowT = Math.max(0, A.slowT - rdt * 2);
      if (A.slowT > 2 && view.quality > 0.62) { A.probe = { t: 0, f0: app.fps, q0: view.quality }; view.setQuality(view.quality * 0.85); A.slowT = 0; }
    }
  }
  if (app.frames < 4) mark('frame ' + app.frames);
  try { step(rdt); } catch (e) { if (errCount++ < 5) console.error(e); }
  if (app.frames < 4) mark('frame done ' + app.frames);
}

function step(rdt) {
  input.poll();
  if (FILM) filmDirector(rdt);
  const g = app.game;
  if (!g) { director.update(rdt, 0, null, null, ctx); return; }
  let S;
  if (app.replay) {
    const R = app.replay;
    // ease into super slow-mo around the slam
    const near = Math.abs(R.t - R.slam);
    const sp = near < 0.16 ? 0.24 : near < 0.36 ? 0.4 : 0.7;
    R.speed += (sp - R.speed) * (1 - Math.exp(-rdt * 8));
    const adv = rdt * R.speed;
    R.t += adv;
    const fr = ringAt(R.t, R);
    for (const e of app.evRing) {
      if (!e.done && e.time <= R.t) {
        e.done = true;
        if (e.type === 'dunk') { const save = director.quiet; director.quiet = true; director.handle(e, g, { attract: true }); director.quiet = save; director.replayReq = null; director.freezeReq = 0; director.slowReq = 0; }
        else if (e.type === 'swish' || e.type === 'rim' || e.type === 'land' || e.type === 'fall') director.handle(e, g, ctx);
      }
    }
    S = view.frame(fr.a, fr.b, fr.alpha, adv, rdt, { hideMarkers: true });
    if (R.t >= R.t1) endReplay();
  } else {
    if (app.paused) S = view.frame(app.snapA, app.snapB, 1, 0, rdt, null);
    else {
      // time scale: hit-stop and slow motion on the biggest moments
      if (director.freezeReq > 0) { app.freeze = Math.max(app.freeze, director.freezeReq); director.freezeReq = 0; }
      let target = 1;
      if (director.slowReq > 0) { director.slowReq -= rdt; target = 0.38; }
      for (let i = 0; i < 4; i++) { const v = app.snapB.players[i]; if (v.anim === 'dunk' && v.variant >= 4 && v.t > v.slamT - 0.3 && v.t < v.slamT + 0.1) target = Math.min(target, 0.5); }
      if (ctx.attract) target = 1;
      app.timeScale += (target - app.timeScale) * (1 - Math.exp(-rdt * (target < app.timeScale ? 30 : 6)));
      let sdt = rdt * app.timeScale * SPEED;
      if (app.freeze > 0) { app.freeze -= rdt; sdt = 0; }
      if (app.introOn) sdt = 0;
      app.acc += sdt;
      let n = 0;
      const maxN = SPEED > 1 ? 14 * SPEED : 14;
      while (app.acc >= DT && n < maxN) { tickGame(); app.acc -= DT; n++; if (director.freezeReq > 0 && SPEED <= 1) break; }
      if (n >= maxN) app.acc = 0;
      const fin = g.done ? centroid(g) : null;
      S = view.frame(app.snapA, app.snapB, clamp(app.acc / DT, 0, 1), sdt, rdt, fin ? { final: fin } : null);
      // replay of the dunk we just saw, once the play is dead
      const rq = director.replayReq;
      if (rq && !ctx.attract) {
        if (g.time - rq.at > 1.2) {
          director.replayReq = null;
          const gap = ctx.film ? 8 : 26;
          const okClock = g.phase === 'scored' || g.phase === 'inbound' || g.phase === 'break' || g.phase === 'final';
          // the film only replays the very biggest dunks so that more of the match fits in its minute
          const since = g.time - app.lastReplayAt;
          if (okClock && since > gap && (rq.power >= (ctx.film ? 2.5 : 2) || (!ctx.film && since > gap * 2))) startReplay(rq);
        }
      }
      if (g.done && !app.finalShown && !ctx.attract && app.time - app.finalAt > 3.2 && !app.replay) showFinal();
      if (g.done && view.camRig.mode !== 'final' && !app.replay && app.time - app.finalAt > 1.2) view.camRig.setMode('final');
      if (g.done && ctx.attract && app.time - app.finalAt > 6) { goTitleKeep(); }
    }
  }
  director.update(rdt, app.replay || app.paused ? 0 : rdt * app.timeScale, g, S, ctx);
  updateHud(g, S);
}

function centroid(g) { const a = g.players[g.winner * 2], b = g.players[g.winner * 2 + 1]; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; }

// keep the title/menu up but start a fresh background match
function goTitleKeep() {
  const scrn = ui.screen;
  const keep = app.mode;
  const cfg = { mode: 'attract', teams: randomTeams(), seed: (Math.random() * 1e9) | 0 };
  // startMatch does not touch the open menu screen
  startMatch(cfg); app.mode = keep;
  void scrn;
}

function updateHud(g, S) {
  if (ctx.attract) return;
  const hs = hudState;
  hs.score[0] = g.score[0]; hs.score[1] = g.score[1]; hs.quarter = g.quarter; hs.overtime = Math.max(0, g.quarter - RULES.quarters);
  hs.clock = Math.max(0, g.clock); hs.shotClock = Math.max(0, g.shotClock); hs.phase = g.phase; hs.possession = g.possession;
  for (let i = 0; i < 4; i++) {
    const v = S.players[i], o = hs.players[i], rig = view.rigs[i];
    o.turbo = v.meter; o.fire = v.fire; o.streak = v.streak; o.hasBall = v.hasBall; o.y = v.y;
    if (rig) { view.project(rig.headPos, scr); o.sx = scr.x; o.sy = scr.y; o.onScreen = scr.on && !app.replay; o.behind = scr.behind; }
  }
  ui.hud.update(hs);
  // release-timing meter for human shooters
  app.humanIdx.forEach((idx, slot) => {
    const v = S.players[idx], o = hs.players[idx];
    const on = v.anim === 'shoot' && v.relT < 0 && !app.replay;
    if (on) {
      const a = 0.1, span = SHOOT_LAND - a;
      ui.hud.shotMeter(slot, { sx: o.sx, sy: o.sy, fill: clamp((v.t - a) / span, 0, 1), sweet: [(SHOOT_APEX - 0.04 - a) / span, (SHOOT_APEX + 0.04 - a) / span], good: [(SHOOT_APEX - 0.1 - a) / span, (SHOOT_APEX + 0.1 - a) / span] });
      app.meterShown[slot] = true;
    } else if (app.meterShown[slot]) { ui.hud.shotMeter(slot, null); app.meterShown[slot] = false; }
  });
}

// ---------------------------------------------------------------- the 60 second film (?film=1): the real game, playing itself
const film = { t: 0, stage: 0 };
function filmDirector(rdt) {
  film.t += rdt;
  if (film.stage === 0) {
    film.stage = 1;
    startMatch({ mode: 'attract', teams: [1, 4], seed: 7 });
    app.mode = 'title';
    ui.showTitle({ onStart: () => {} });
  } else if (film.stage === 1 && !film.said && film.t > 0.8) {
    film.said = true; audio.say('rimriot', { priority: 3 }); // once the audio context has had time to start
  } else if (film.stage === 1 && film.t > 2.4) {
    film.stage = 2;
    ui.hideScreen();
    startMatch({ mode: 'film', teams: FILM_MATCH.teams, seed: FILM_MATCH.seed, introLen: 2.4 });
  }
}
const FILM_MATCH = { teams: [1, 4], seed: Number(params.get('fseed')) || 871 };

// ---------------------------------------------------------------- boot
app.introStart = 0;
const _startMatch = startMatch;
function boot() {
  mark('boot');
  if (FILM) { /* filmDirector drives everything */ }
  else if (DEMO !== null) startMatch({ mode: 'demo', ...matchSetup(DEMO), quarterLen: Number(params.get('qlen')) || undefined }); // qlen: debug aid, shorter quarters
  else goTitle(false);
  mark('booted');
  requestAnimationFrame((t) => { mark('first raf'); last = t; requestAnimationFrame(frame); });
}
boot();
