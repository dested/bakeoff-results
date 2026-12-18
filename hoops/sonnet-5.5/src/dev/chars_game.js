// "Real sim" character test page: runs the actual simulation (src/sim) headlessly, records every tick, then replays the
// recording through the character models and renders contact strips from the real game cameras (broadcast / replay).
//   window.__cg.scenario(name, opts)  -> records (match | dunk:ID | jshot | layup | pass | swipe | shove | block | defend | ...)
//   window.__cg.find(type)            -> recorded sim events [{type, tick, p, ...}]
//   window.__cg.strip({tick, span, n, cols, cam, focus, zoom, pre})   -> renders a contact strip
//   window.__cg.bench()               -> ms/frame of model.update for the 4 players over the whole recording
// URL: ?w=1280&h=720 sets the viewport. Everything is deterministic (seeded sim, fixed 1/60 s steps).
import * as THREE from 'three';
import { TEAMS } from '../shared/teams.js';
import { World } from '../sim/world.js';
import { configForSeed } from '../sim/match.js';
import { forceDunk } from '../sim/actions.js';
import { CameraDirector } from '../game/camera.js';
import { createPlayerModel, createBallModel } from '../render/characters/index.js';
import { createStage } from './chars_stage.js';
import { CH } from '../render/characters/pose.js';

const q = new URLSearchParams(location.search);
const W = q.has('w') ? +q.get('w') : window.innerWidth, HGT = q.has('h') ? +q.get('h') : window.innerHeight;
const DT = 1 / 60;

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.get('aa') === '1', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, HGT, false);
canvas.style.width = W + 'px'; canvas.style.height = HGT + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x232940);
createStage(scene);
const labels = document.createElement('div');
labels.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:11px monospace;color:#fff';
document.body.appendChild(labels);

// ----------------------------------------------------------------------------------------------------- recording
let REC = null;

function clonePlain(o) { const r = {}; for (const k in o) r[k] = o[k]; return r; }
function snap(world) {
  const s = world.snapshot();
  return s;
}

function startWorld(seed, opts = {}) {
  const cfg = Object.assign(configForSeed(seed, { difficulty: 1, mode: 'cpu' }), opts.config || {});
  const w = new World(cfg);
  w.startMatch();
  return w;
}

/** put the world straight into live play with player `idx` holding the ball at (x,z) facing the attacked rim */
function liveWith(w, idx, x, z) {
  const p = w.players[idx];
  const side = w.attackSide(p.team);
  w.phase = 'play'; w.actionsOn = true; w.deadBall = false; w.poss = p.team; w.shotClock = 24; w.shotClockOn = true; w.pregameT = 0; w.live = true;
  p.x = x; p.z = z; p.vx = p.vz = 0; p.y = 0; p.st = 'free';
  p.yaw = Math.atan2(side * 10.5 - x, -z);
  w.ball.mode = 'dead';
  w.giveBall(p, true);
  return p;
}

function record(w, ticks, script) {
  const frames = [], events = [];
  for (let i = 0; i < ticks; i++) {
    if (script) script(w, i);
    w.step(DT);
    frames.push(w.snapshot());
    for (const e of w.events) { const c = clonePlain(e); c.tick = i; events.push(c); }
    w.events.length = 0;
  }
  REC = { frames, events, world: w, colors: null };
  return REC;
}

const SCEN = {
  match(o) { const w = startWorld(o.seed ?? 21); return record(w, Math.round((o.seconds ?? 100) * 60)); },
  tipoff(o) { const w = startWorld(o.seed ?? 21); return record(w, Math.round((o.seconds ?? 9) * 60)); },
  dunk(o) {
    const w = startWorld(o.seed ?? 21);
    w.step(DT);
    forceDunk(w, w.players[o.idx ?? 1], o.id, o.dist ?? 3.6, o.z ?? 0.8);
    w.events.length = 0;
    return record(w, Math.round((o.seconds ?? 3.2) * 60));
  },
  // human-like scripted actions (player 0 is the actor, player 2 is a human-controlled opponent so the AI leaves both alone)
  jshot(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, o.x ?? 4.2, o.z ?? 1.5);
    return record(w, 150, (ww, i) => {
      const inp = p.input;
      inp.shoot = i > 30 && i < 30 + (o.hold ?? 26); inp.shootP = i === 30;
    });
  },
  layup(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, 6.3, 1.4);
    p.vx = 5.5; p.vz = -1;
    return record(w, 150, (ww, i) => { const inp = p.input; inp.mx = i < 24 ? 1 : 0.3; inp.mz = i < 24 ? -0.3 : 0; inp.shootP = i === 24; inp.shoot = i >= 24 && i < 28; });
  },
  pass(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, 2, 0);
    return record(w, 120, (ww, i) => { p.input.pass = i === 40; });
  },
  lob(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, 4.5, 3);
    const m = w.players[1]; m.x = 8; m.z = -2; m.st = 'free';
    return record(w, 180, (ww, i) => { p.input.pass = i === 40; p.input.turbo = i >= 36 && i < 46; });
  },
  swipe(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const holder = liveWith(w, 2, 3.4, 0.2);                 // team 1 attacks -x
    const d = w.players[0]; d.x = 1.9; d.z = 0.2; d.yaw = -Math.PI / 2; d.vx = d.vz = 0;
    return record(w, 120, (ww, i) => { holder.input.mx = -0.25; d.input.pass = i === 30; });
  },
  shove(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const victim = liveWith(w, 2, 3.6, 0.2);
    const d = w.players[0]; d.x = 2.0; d.z = 0.2; d.yaw = -Math.PI / 2; d.vx = d.vz = 0;
    return record(w, 150, (ww, i) => { victim.input.mx = 0; d.input.shove = i === 30; });
  },
  block(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const sh = liveWith(w, 2, -4.2, 0.4);                    // team 1 shoots at -x
    const d = w.players[0]; d.x = -5.4; d.z = 0.3; d.yaw = Math.PI / 2; d.vx = d.vz = 0;
    return record(w, 160, (ww, i) => { sh.input.shoot = i > 30 && i < 30 + 20; sh.input.shootP = i === 30; d.input.shootP = i === 36; d.input.shoot = i >= 36 && i < 60; });
  },
  rebound(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const sh = liveWith(w, 0, 6.2, 0.4);
    const r = w.players[1]; r.x = 9.0; r.z = -1.2; r.yaw = Math.PI / 2;
    return record(w, 220, (ww, i) => { sh.input.shootP = i === 20; sh.input.shoot = i >= 20 && i < 40; if (i === 78) { r.input.shootP = true; r.input.shoot = true; } else if (i > 78) r.input.shoot = i < 100; });
  },
  celeb(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, 2, 3);
    p.hasBall = false; w.ball.mode = 'loose'; w.ball.owner = -1; w.ball.x = -8; w.ball.z = 4; w.ball.y = 0.125;
    return record(w, 200, (ww, i) => { if (i === 10) { p.celebT = 3.2; p.celeb = o.v ?? 0; } if (i < 10) { p.vx = p.vz = 0; } p.celebT = i >= 10 && i < 190 ? 3.2 : 0; });
  },
  dribble(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const p = liveWith(w, 0, -3, 0);
    return record(w, 240, (ww, i) => {
      const inp = p.input;
      if (i < 60) { inp.mx = 0; inp.mz = 0; } else if (i < 120) { inp.mx = 1; inp.mz = 0; } else if (i < 170) { inp.mx = 1; inp.mz = 0; inp.turbo = true; } else { inp.turbo = false; inp.mx = 0.3; inp.mz = 1; }
    });
  },
  defend(o) {
    const w = startWorld(o.seed ?? 21, { config: { humans: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 0, pad: 1 }] } });
    const holder = liveWith(w, 2, 3, 0);
    const d = w.players[0]; d.x = 1.3; d.z = 0; d.yaw = -Math.PI / 2;
    return record(w, 240, (ww, i) => {
      const s = Math.sin(i / 40);
      holder.input.mx = -0.2; holder.input.mz = s * 0.9;
      d.input.mx = 0; d.input.mz = s * 0.9;
    });
  },
};

function scenario(name, opts = {}) {
  const [kind, id] = name.split(':');
  const fn = SCEN[kind];
  if (!fn) throw new Error('unknown scenario ' + name);
  const rec = fn(Object.assign({ id }, opts));
  const w = rec.world;
  const t0 = TEAMS[w.config.teams[0]], t1 = TEAMS[w.config.teams[1]];
  const clash = (a, b) => Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
  rec.colors = [t0.home, clash(t0.home.primary, t1.home.primary) < 120 ? t1.away : t1.home];
  return { frames: rec.frames.length, events: rec.events.length };
}

function find(type) { return REC.events.filter((e) => e.type === type); }

// ----------------------------------------------------------------------------------------------------- models + strip rendering
let models = [], ball = null;
function freshModels() {
  for (const m of models) { scene.remove(m.root); m.dispose(); }
  models = REC.world.players.map((p, i) => {
    const m = createPlayerModel({ look: p.pd.look, colors: REC.colors[p.team], number: p.pd.number, name: p.pd.name });
    scene.add(m.root); return m;
  });
  if (!ball) { ball = createBallModel(); scene.add(ball.mesh); }
}

const _v = new THREE.Vector3();
function frameCam(cam, director, kind, focusSnap, tickRel, aspect, zoom, tgt) {
  // base camera from the real director, then optionally zoom in on the target while keeping the viewing position
  director.apply(DT, false);
  cam.aspect = aspect;
  if (zoom && zoom !== 1) {
    const f = cam.fov;
    cam.fov = (2 * Math.atan(Math.tan((f * Math.PI) / 360) / zoom) * 180) / Math.PI;
    cam.lookAt(tgt);
  }
  cam.updateProjectionMatrix();
  void kind; void focusSnap; void tickRel;
}

function strip(o) {
  const { frames } = REC;
  const tick = Math.max(0, o.tick ?? 0), span = o.span ?? 60, n = o.n ?? 8, cols = o.cols ?? 4, pre = o.pre ?? 70;
  const focus = o.focus ?? 0, zoom = o.zoom ?? 1;
  const camKind = o.cam ?? 'bcast';
  const [rx0, ry0, rw, rh] = o.region ?? [0, 0, W, HGT];
  const rows = Math.ceil(n / cols), cw = Math.floor(rw / cols), ch = Math.floor(rh / rows);
  freshModels();
  const cam = new THREE.PerspectiveCamera(36, cw / ch, 0.1, 200);
  const director = new CameraDirector(cam);
  director.fx = frames[Math.max(0, tick - pre)].ball.x;
  renderer.setScissorTest(true);
  if (!o.keep) { renderer.setViewport(0, 0, W, HGT); renderer.setScissor(0, 0, W, HGT); renderer.setClearColor(0x232940); renderer.clear(); labels.innerHTML = ''; }
  const times = [];
  for (let i = 0; i < n; i++) times.push(Math.round(tick + (span * i) / Math.max(1, n - 1)));
  let ci = 0;
  const start = Math.max(0, tick - pre), end = Math.min(frames.length - 1, tick + span);
  const side0 = Math.sign(frames[Math.min(frames.length - 1, tick + (o.sideAt ?? 0))].players[focus].x) || 1;
  for (let t = start; t <= end; t++) {
    const s = frames[t];
    for (let i = 0; i < 4; i++) models[i].update(s.players[i], DT, t * DT);
    ball.update(s.ball, DT);
    const P = s.players[focus];
    const ctx = { live: true, attackSide: side0, phase: 'play' };
    if (camKind === 'bcast') director.broadcast(DT, s, ctx);
    else director.replay(camKind, (t - tick) / 60, side0, s);
    director.apply(DT, false);
    while (ci < n && t >= times[ci]) {
      const col = ci % cols, row = Math.floor(ci / cols);
      const x = rx0 + col * cw, y = HGT - ry0 - (row + 1) * ch;
      const H = models[focus].height;
      _v.set(P.x, Math.max(P.y, 0) * 0.85 + H * (o.ty ?? 0.62), P.z);
      frameCam(cam, director, camKind, s, t - tick, cw / ch, zoom, _v);
      renderer.setViewport(x, y, cw, ch); renderer.setScissor(x, y, cw, ch);
      renderer.clearDepth();
      renderer.render(scene, cam);
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;left:${x + 3}px;top:${ry0 + row * ch + 2}px;background:rgba(0,0,0,0.55);padding:1px 4px;border-radius:3px`;
      d.textContent = `${t} ${P.anim} ph=${(+P.phase).toFixed(2)} bm${P.ballMode}${P.grip ? ' G' : ''}${P.relT >= 0 ? ' rel' + P.relT.toFixed(2) : ''}`;
      labels.appendChild(d);
      ci++;
      // the director keeps damping towards its target between cells; re-apply the unzoomed camera next tick
      cam.fov = 36; cam.updateProjectionMatrix();
    }
  }
  return true;
}

function bench() {
  freshModels();
  const { frames } = REC;
  const per = [];
  for (let pass = 0; pass < 2; pass++) {
    per.length = 0;
    for (let t = 0; t < frames.length; t++) {
      const s = frames[t];
      let sum = 0;
      for (let i = 0; i < 4; i++) { const t0 = performance.now(); models[i].update(s.players[i], DT, t * DT); sum += performance.now() - t0; }
      per.push(sum);
    }
  }
  per.sort((a, b) => a - b);
  const mean = per.reduce((a, b) => a + b, 0) / per.length;
  return { mean4: +mean.toFixed(4), p50: +per[per.length >> 1].toFixed(4), p99: +per[Math.floor(per.length * 0.99)].toFixed(4), max: +per[per.length - 1].toFixed(3), frames: per.length };
}

// head position check: how far is headPos() from the real head (head joint world pos) per recorded frame
function headCheck(idx) {
  freshModels();
  const { frames } = REC;
  const out = [], v = new THREE.Vector3();
  for (let t = 0; t < frames.length; t++) {
    const s = frames[t];
    for (let i = 0; i < 4; i++) models[i].update(s.players[i], DT, t * DT);
    if (t % 6) continue;
    const m = models[idx];
    m.headPos(v);
    out.push([t, s.players[idx].anim, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]);
  }
  return out;
}

// first contiguous run [start, end] of player idx being in anim (optionally from tick `from`)
function run(idx, anim, from = 0) {
  const f = REC.frames;
  let a = -1;
  for (let t = from; t < f.length; t++) {
    const on = f[t].players[idx].anim === anim;
    if (on && a < 0) a = t;
    if (!on && a >= 0) return [a, t - 1];
  }
  return a >= 0 ? [a, f.length - 1] : null;
}

// reach-assist (body lift to keep hands on the ball) statistics per anim over the recording, in H units
function assistStats() {
  freshModels();
  const { frames } = REC, st = {};
  for (let t = 0; t < frames.length; t++) {
    const s = frames[t];
    for (let i = 0; i < 4; i++) {
      models[i].update(s.players[i], DT, t * DT);
      const M = models[i]._M, a = s.players[i].anim + (s.players[i].anim === 'dunk' ? ':' + s.players[i].dunkId : '');
      const m = Math.hypot(M.assist.x, M.assist.y, M.assist.z);
      const r = st[a] || (st[a] = { n: 0, sum: 0, max: 0 });
      r.n++; r.sum += m; if (m > r.max) r.max = m;
    }
  }
  for (const k in st) st[k] = { n: st[k].n, mean: +(st[k].sum / st[k].n).toFixed(3), max: +st[k].max.toFixed(3) };
  return st;
}

// foot sliding in the real sim: world speed of a planted ankle relative to the player's own speed, bucketed by speed
function slideStats() {
  freshModels();
  const { frames } = REC;
  const prev = models.map(() => [new THREE.Vector3(), new THREE.Vector3()]), v = new THREE.Vector3();
  const buckets = {}; for (const a of ['1-3', '3-5', '5-7', '7+']) for (const b of ['D', 'o']) buckets[a + b] = [0, 0];
  for (let t = 0; t < frames.length; t++) {
    const s = frames[t];
    for (let i = 0; i < 4; i++) {
      const P = s.players[i];
      models[i].update(P, DT, t * DT);
      const M = models[i]._M;
      for (let k = 0; k < 2; k++) {
        M.rig.an[k].getWorldPosition(v);
        if (t > 60 && P.anim === 'loco' && P.speed > 1 && P.y < 0.01) {
          const planted = M.out[k === 0 ? CH.Lfy : CH.Rfy] < 0.0475 && M.out[k === 0 ? CH.Lfw : CH.Rfw] > 0.9;
          if (planted) {
            const sp = Math.hypot(v.x - prev[i][k].x, v.z - prev[i][k].z) / DT;
            const b = (P.speed < 3 ? '1-3' : P.speed < 5 ? '3-5' : P.speed < 7 ? '5-7' : '7+') + (P.stance === 'defend' ? 'D' : 'o');
            buckets[b][0] += sp / P.speed; buckets[b][1]++;
          }
        }
        prev[i][k].copy(v);
      }
    }
  }
  const out = {};
  for (const k in buckets) out[k] = { n: buckets[k][1], slideRatio: +(buckets[k][0] / Math.max(1, buckets[k][1])).toFixed(2) };
  return out;
}

// NaN / blow-up scan over the whole recording
function nanCheck() {
  freshModels();
  const { frames } = REC, bad = [];
  for (let t = 0; t < frames.length && bad.length < 5; t++) {
    const s = frames[t];
    for (let i = 0; i < 4; i++) {
      models[i].update(s.players[i], DT, t * DT);
      const M = models[i]._M;
      let ok = true;
      for (let k = 0; k < M.out.length; k++) if (!Number.isFinite(M.out[k])) ok = false;
      const e = M.rig.head.matrixWorld.elements;
      if (!Number.isFinite(e[12] + e[13] + e[14]) || Math.abs(e[12]) > 60 || Math.abs(e[13]) > 12) ok = false;
      if (!ok) bad.push([t, i, s.players[i].anim]);
    }
  }
  return bad;
}

window.__cg = { nanCheck, CHN: CH, slideStats, assistStats, run, scenario, find, strip, bench, headCheck, rec: () => REC, models: () => models, THREE };
window.__cgReady = true;
