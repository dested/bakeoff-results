// Character test page.
//   ?mode=lineup  [&anim=idle|run|...]                       all 8 players side by side (front view by default)
//   ?mode=anim&player=zip&anim=dunk:windmill&cam=side         one player looping an animation (live)   [&t=1.2 freezes at t]
//   ?mode=sheet&anim=dunk:windmill&player=sting&n=12&cam=side contact sheet: n frames across the animation timeline
//        [&t0=0.5&t1=1.4] time range, [&cols=4], [&tag=name], [&rimcam=1]
//   &w=960&h=540 override the viewport, &ui=0 hides the HTML controls
// window.__chars exposes helpers for screenshots (sheet(), freeze(), ready flag).
import * as THREE from 'three';
import { PLAYERS, TEAMS } from '../shared/teams.js';
import { COURT } from '../shared/consts.js';
import { DUNKS } from '../shared/dunks.js';
import { createPlayerModel, createBallModel } from '../render/characters/index.js';
import { createStage } from './chars_stage.js';
import { makeDriver, newPlayer, newBall, DRIVER_NAMES, RIM } from './chars_sim.js';
import { CH_NAMES, IS_ANGLE, CH as CH_IDX } from '../render/characters/pose.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d);
const MODE = q.get('mode') || 'lineup';
const W = num('w', window.innerWidth), HGT = num('h', window.innerHeight);

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.get('aa') !== '0', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, HGT, false);
canvas.style.width = W + 'px'; canvas.style.height = HGT + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x1b1f2e);
if (q.get('shadows') === '1') { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x232940);
scene.fog = new THREE.Fog(0x232940, 30, 70);

createStage(scene);

// ----------------------------------------------------------------------------------------------------- models
function teamIdxOf(id) { return TEAMS.findIndex((t) => t.id === PLAYERS[id].team); }
function makeModel(id, away = false) {
  const pl = PLAYERS[id], ti = teamIdxOf(id), T = TEAMS[ti];
  const m = createPlayerModel({ look: pl.look, colors: away ? T.away : T.home, number: pl.number, name: pl.short });
  scene.add(m.root);
  return m;
}
const ball = createBallModel();
scene.add(ball.mesh);
ball.mesh.position.set(0, -5, 0);

// ----------------------------------------------------------------------------------------------------- cameras
function camFor(kind, focus, aspect, H = 1.9) {
  const fov = { rimzoom: 36, track: 34, trackfront: 36, trackback: 36, side: 30, side34: 32, front: 32, back: 32, closeup: 24, main: 38, rimside: 36, rimlow: 40, rimfront: 40, rimback: 40, top: 40 }[kind] ?? 32;
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 120);
  const [fx, fy, fz] = focus;
  const set = (x, y, z) => cam.position.set(x, y, z);
  switch (kind) {
    case 'side': set(fx, fy + 0.2, fz + 7.2); break;
    case 'track': set(fx, fy + 0.2, fz + 5.2); break;
    case 'rimzoom': set(fx, fy + 0.0, fz + 5.8); break;
    case 'trackfront': set(fx + 4.6, fy - 0.3, fz + 2.2); break;
    case 'trackback': set(fx - 4.2, fy + 0.2, fz + 3.2); break;
    case 'side34': set(fx - 2.6, fy + 0.9, fz + 5.6); break;
    case 'front': set(fx + 5.4, fy - 0.5, fz + 2.2); break;
    case 'back': set(fx - 5.4, fy + 0.3, fz + 1.2); break;
    case 'closeup': set(fx + 1.0, fy, fz + 1.9); break;
    case 'main': set(fx, 9, 17); break;
    case 'rimside': set(fx, fy + 0.2, fz + 7.4); break;
    case 'rimlow': set(RIM.x + 3.6, 0.6, 3.4); break;
    case 'rimfront': set(RIM.x + 2.6, 1.2, 4.2); break;
    case 'rimback': set(RIM.x - 6.2, 1.8, 3.8); break;
    case 'top': set(fx, fy + 6, fz + 0.5); break;
    default: set(fx, fy + 0.2, fz + 6.4);
  }
  if (kind === 'main') cam.lookAt(fx, 0.9, 0); else if (kind === 'rimlow') cam.lookAt(RIM.x - 1.0, 2.3, 0); else if (kind === 'rimfront') cam.lookAt(RIM.x - 1.0, 2.2, 0); else cam.lookAt(fx, fy, fz);
  cam.updateMatrixWorld();
  return cam;
}

// ----------------------------------------------------------------------------------------------------- stepping
const DT = 1 / 60;
function stepActor(a, t) {
  a.driver.step(t, a.P, a.B);
  a.P.speed = a.P.speed ?? 0;
  a.model.update(a.P, DT, t);
  // derive anim/ball flags for the ball model
  a.ballM = a.B;
  ball.update(a.B, DT);
}
function makeActor(id, animName, away) {
  const look = PLAYERS[id].look;
  const a = { id, anim: animName, look, model: makeModel(id, away), P: newPlayer(teamIdxOf(id) & 1, 0), B: newBall(), t: 0, driver: null };
  a.driver = makeDriver(animName, look);
  return a;
}
function setAnim(a, animName) { a.anim = animName; a.driver = makeDriver(animName, a.look); a.t = 0; }

function simulateTo(a, tEnd) {
  const n = Math.round(tEnd / DT);
  for (let i = a.t === 0 ? 0 : Math.round(a.t / DT) + 1; i <= n; i++) { stepActor(a, i * DT); a.t = i * DT; }
}

const focusOf = (a, kind) => {
  const H = a.look.height, P = a.P;
  if (kind === 'track' || kind === 'trackfront' || kind === 'trackback') return [P.x + (kind === 'track' ? 0.3 : 0), P.y + H * 0.62, P.z];
  if (a.anim.startsWith('dunk:') || a.anim.startsWith('hang') || a.anim === 'layup' || (kind && kind.startsWith('rim'))) {
    if (a.anim.startsWith('dunk:') || a.anim.startsWith('hang')) return [RIM.x - 0.9, 2.15, 0];
    return [P.x, 1.7, P.z];
  }
  if (q.get('track') === 'x') return [P.x, 1.1 + 0.55 * P.y, P.z];
  if (kind === 'closeup' || kind === 'head') return [P.x, P.y + H * (q.has('fy') ? num('fy', 0.9) : 0.88), P.z];
  return [P.x, 1.15 + 0.5 * P.y, P.z];
};

// ----------------------------------------------------------------------------------------------------- modes
const labels = document.createElement('div');
labels.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:11px monospace;color:#fff';
document.body.appendChild(labels);
function label(x, y, text) {
  const d = document.createElement('div');
  d.style.cssText = `position:absolute;left:${x + 4}px;top:${y + 2}px;background:rgba(0,0,0,0.55);padding:1px 4px;border-radius:3px`;
  d.textContent = text; labels.appendChild(d);
}

const ids = Object.keys(PLAYERS);
let actors = [];
window.__chars = {
  ready: false, scene, renderer, DRIVER_NAMES, actors: () => actors,
  // CPU cost of model.update for 4 players doing different things (ms per frame for all four, driver cost excluded)
  bench(n = 3000) {
    const names = ['dribbleRun', 'dunk:windmill', 'sprintFire', 'fallB'];
    const rows = names.map((nm, i) => { const id = ids[i * 2]; const a = makeActor(id, nm, false); a.model.setVisible(false); return a; });
    let acc = 0;
    for (let pass = 0; pass < 2; pass++) {
      acc = 0;
      for (let i = 0; i < n; i++) {
        for (const a of rows) {
          const t = (i * DT) % a.driver.dur;
          a.driver.step(t, a.P, a.B);
          const t0 = performance.now();
          a.model.update(a.P, DT, t);
          acc += performance.now() - t0;
        }
      }
    }
    rows.forEach((a) => a.model.dispose());
    return { msPerFrame4: +(acc / n).toFixed(4) };
  },
  // step every driver with every player and report NaN / exploding transforms
  soak() {
    const bad = [];
    for (const nm of DRIVER_NAMES) {
      for (const id of ['anvil', 'zip', 'longarms']) {
        const a = makeActor(id, nm, false); a.model.setVisible(false);
        let worst = 0;
        for (let t = 0; t <= a.driver.dur; t += DT) {
          a.driver.step(t, a.P, a.B); a.model.update(a.P, DT, t);
          const M = a.model._M;
          for (let i = 0; i < M.out.length; i++) if (!Number.isFinite(M.out[i])) { bad.push(nm + '/' + id + ' NaN ch ' + CH_NAMES[i] + ' t=' + t.toFixed(2)); t = 1e9; break; }
          const e = M.rig.wr[0].matrixWorld.elements; worst = Math.max(worst, Math.abs(e[12]), Math.abs(e[13]), Math.abs(e[14]));
          if (!Number.isFinite(worst) || worst > 60) { bad.push(nm + '/' + id + ' transform blown ' + worst); break; }
        }
        a.model.dispose();
      }
    }
    return bad;
  },
  // foot sliding check: world speed of an ankle while it is on the floor (should be ~0)
  footSlide(name = 'run', id = 'zip') {
    const a = makeActor(id, name, false); a.model.setVisible(false);
    const v = new THREE.Vector3(), prev = [new THREE.Vector3(), new THREE.Vector3()];
    let n = 0, slide = 0, planted = 0, maxS = 0;
    for (let t = 0; t < 3; t += DT) {
      a.driver.step(t, a.P, a.B); a.model.update(a.P, DT, t);
      const M = a.model._M;
      for (let k = 0; k < 2; k++) {
        M.rig.an[k].getWorldPosition(v);
        if (t > 1) {
          const sp = Math.hypot(v.x - prev[k].x, v.z - prev[k].z) / DT;
          const fy = M.out[k === 0 ? CH_IDX.Lfy : CH_IDX.Rfy];
          if (fy < 0.0475) { planted++; slide += sp; if (sp > maxS) maxS = sp; }
          n++;
        }
        prev[k].copy(v);
      }
    }
    return { plantedFrac: +(planted / n).toFixed(2), meanSlideMps: +(slide / Math.max(1, planted)).toFixed(2), maxSlideMps: +maxS.toFixed(2) };
  },
  // dump the final pose channels (degrees) of an actor: __chars.dump(0, 'L')  (prefix filter)
  dump(i = 0, prefix = '') {
    const o = actors[i].model._M.out, r = {};
    CH_NAMES.forEach((n, k) => { if (n.startsWith(prefix)) r[n] = +(IS_ANGLE[k] ? o[k] * 180 / Math.PI : o[k]).toFixed(1); });
    return r;
  },
};

function renderFull(cam) {
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W, HGT);
  renderer.render(scene, cam);
}

if (MODE === 'lineup') {
  const animName = q.get('anim') || 'idle';
  const away = q.get('away') === '1';
  const yawMode = q.get('yaw') || 'front';
  const only = q.get('player');
  const set = q.has('set') ? num('set', 0) : -1;
  const list = only ? [only] : set >= 0 ? ids.slice(set * 4, set * 4 + 4) : ids;
  actors = list.map((id, i) => {
    const a = makeActor(id, animName, away);
    a.slot = i;
    return a;
  });
  const spacing = 1.45;
  const place = (a, t) => {
    const x0 = (a.slot - (actors.length - 1) / 2) * spacing;
    a.driver.step(t, a.P, a.B);
    const run = a.P.speed > 0.1;
    if (!run) { a.P.x = x0; a.P.z = 0; }
    else { a.P.x = x0 + (a.P.x + 6); a.P.z = (a.slot % 2) * 1.2 - 0.6; }
    if (yawMode === 'front') a.P.yaw = 0; else if (yawMode === 'back') a.P.yaw = Math.PI; else if (yawMode === 'side') a.P.yaw = Math.PI / 2;
    a.model.update(a.P, DT, t);
  };
  const tFreeze = q.has('t') ? num('t', 0) : -1;
  const camKind = q.get('cam') || (yawMode === 'side' ? 'side' : 'front');
  const aspect = W / HGT;
  const cam = new THREE.PerspectiveCamera(36, aspect, 0.1, 100);
  cam.position.set(0, 1.5, 11.5 * (actors.length > 2 ? 1 : 0.5)); cam.lookAt(0, 1.0, 0);
  if (q.get('zoom') === 'bust') { cam.fov = 22; cam.updateProjectionMatrix(); cam.position.set(0, 1.55, 7.5); cam.lookAt(0, 1.45, 0); }
  if (q.get('zoom') === 'bustback') { cam.fov = 22; cam.updateProjectionMatrix(); cam.position.set(0, 1.55, -7.5); cam.lookAt(0, 1.45, 0); }
  if (camKind === 'back') { cam.position.set(0, 1.5, -11.5); cam.lookAt(0, 1.0, 0); }
  let t = 0;
  const frame = () => {
    for (const a of actors) place(a, t);
    renderFull(cam);
  };
  if (tFreeze >= 0) { for (; t <= tFreeze; t += DT) for (const a of actors) place(a, t); frame(); window.__chars.ready = true; }
  else {
    let last = performance.now(), acc = 0;
    const loop = (now) => {
      acc += Math.min(0.1, (now - last) / 1000); last = now;
      while (acc >= DT) { for (const a of actors) place(a, t % 3.2); t += DT; acc -= DT; }
      renderFull(cam); window.__chars.ready = true; requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
} else if (MODE === 'anim') {
  const id = q.get('player') || 'zip';
  const animName = q.get('anim') || 'run';
  const a = makeActor(id, animName, q.get('away') === '1');
  actors = [a];
  const camKind = q.get('cam') || 'side';
  const tFreeze = q.has('t') ? num('t', 0) : -1;
  const aspect = W / HGT;
  if (tFreeze >= 0) { simulateTo(a, tFreeze); renderFull(camFor(camKind, focusOf(a, camKind), aspect)); window.__chars.ready = true; }
  else {
    let last = performance.now(), acc = 0, t = 0;
    const loop = (now) => {
      acc += Math.min(0.1, (now - last) / 1000); last = now;
      while (acc >= DT) { stepActor(a, t % a.driver.dur); t += DT; acc -= DT; }
      renderFull(camFor(camKind, focusOf(a, camKind), aspect)); window.__chars.ready = true; requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
} else if (MODE === 'sheet') {
  const id = q.get('player') || 'zip';
  const animName = (q.get('sheet') ? (DUNKS[q.get('sheet')] ? 'dunk:' + q.get('sheet') : q.get('sheet')) : q.get('anim')) || 'dunk:windmill';
  const a = makeActor(id, animName, q.get('away') === '1');
  actors = [a];
  const n = Math.round(num('n', 12));
  const cols = Math.round(num('cols', n <= 8 ? 4 : n <= 12 ? 4 : 6));
  const rows = Math.ceil(n / cols);
  const cw = Math.floor(W / cols), ch = Math.floor(HGT / rows);
  const camKind = q.get('cam') || (animName.startsWith('dunk:') || animName.startsWith('hang') ? 'rimside' : 'side');
  const dur = a.driver.dur;
  const isDunk = animName.startsWith('dunk:');
  const t0 = num('t0', isDunk ? 0.5 : 0), t1 = num('t1', isDunk ? Math.min(dur, 0.5 + 0.48 + (a.driver.def?.hang ? a.driver.def.hangTime + 0.12 : 0.55)) : dur);
  renderer.setScissorTest(true);
  renderer.autoClear = false;
  renderer.setViewport(0, 0, W, HGT); renderer.setScissor(0, 0, W, HGT); renderer.clear();
  const times = []; for (let i = 0; i < n; i++) times.push(t0 + (t1 - t0) * (n === 1 ? 0 : i / (n - 1)));
  let ci = 0;
  for (let i = 0; i <= Math.round(t1 / DT); i++) {
    const t = i * DT;
    stepActor(a, t);
    while (ci < n && t + 1e-6 >= times[ci]) {
      const col = ci % cols, row = Math.floor(ci / cols);
      const x = col * cw, y = HGT - (row + 1) * ch;
      renderer.setViewport(x, y, cw, ch); renderer.setScissor(x, y, cw, ch);
      renderer.clear();
      const cam = camFor(camKind, focusOf(a, camKind), cw / ch);
      renderer.render(scene, cam);
      label(x, row * ch, `${ci} t=${t.toFixed(2)} p=${a.P.phase.toFixed(2)} ${a.P.anim}${a.P.ballMode ? ' bm' + a.P.ballMode : ''}${a.P.grip ? ' G' : ''}`);
      ci++;
    }
  }
  window.__chars.ready = true;
}

// ----------------------------------------------------------------------------------------------------- tiny control panel
if (q.get('ui') !== '0' && MODE !== 'sheet' && q.get('t') === null) {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;top:6px;right:6px;background:rgba(0,0,0,0.6);color:#fff;font:12px monospace;padding:6px;pointer-events:auto;z-index:5';
  const mk = (label, opts, cur, fn) => {
    const l = document.createElement('label'); l.textContent = label + ' ';
    const s = document.createElement('select'); for (const o of opts) { const e = document.createElement('option'); e.value = e.textContent = o; if (o === cur) e.selected = true; s.appendChild(e); }
    s.onchange = () => fn(s.value); l.appendChild(s); p.appendChild(l); p.appendChild(document.createElement('br'));
  };
  const nav = (k, v) => { const u = new URLSearchParams(location.search); u.set(k, v); location.search = u.toString(); };
  mk('mode', ['lineup', 'anim', 'sheet'], MODE, (v) => nav('mode', v));
  mk('anim', DRIVER_NAMES, q.get('anim') || 'run', (v) => nav('anim', v));
  mk('player', ids, q.get('player') || 'zip', (v) => nav('player', v));
  mk('cam', ['side', 'side34', 'front', 'back', 'closeup', 'main', 'track', 'trackfront', 'trackback', 'rimside', 'rimzoom', 'rimlow', 'rimfront', 'rimback'], q.get('cam') || 'side', (v) => nav('cam', v));
  document.body.appendChild(p);
}
