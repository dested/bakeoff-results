// Arena test page. Keys: 1-8 cameras (main low back base over stands orbit look), arrows move the main cam, R rimHit, B board, S swish, D dunkShake, G dunk (swish+shake), X shatter, C restore,
// H cheer, J jump, K gasp, U boo, W wave, T sit, F camera flash burst, M ticker message, L hang on rim, E excitement +, P toggle post.
// Query: ?q=high|medium|low  ?cam=main|low|back|base|over|side|hoop  ?x=<focus x>  ?auto=0 (no animation loop, use window.__frames)
//        ?post=0|1  ?exc=0..1  ?teams=0,1  ?away=1   window.__warmTest(true|false) times arena.warm()
import * as THREE from 'three';
import { createArena } from '../render/arena/index.js';
import { createPost } from '../render/arena/post.js';
import { TEAMS } from '../shared/teams.js';
import { COURT } from '../shared/consts.js';

const qs = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: qs.get('post') !== '1', preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.info.autoReset = false; // count the planar-reflection pass too
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);

const quality = qs.get('q') || 'high';
const tt = performance.now();
const arena = createArena({ renderer, scene, quality });
const [ta, tb] = (qs.get('teams') || '0,1').split(',').map(Number);
const away = qs.get('away') === '1';
arena.setTeams(TEAMS[ta][away ? 'away' : 'home'], TEAMS[tb].home, TEAMS[ta], TEAMS[tb]);
window.__createMs = performance.now() - tt;

let post = null;
let usePost = qs.get('post') === '1';
post = createPost(renderer, scene, camera, quality);
post.setSize(innerWidth, innerHeight);

// ---- placeholder players / ball (capsules) so scale can be judged -------------------------------------------------------
const people = [];
const mkPerson = (x, z, color, h = 1.95) => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, h - 0.54, 4, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  m.position.set(x, h / 2, z);
  m.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc08060 }));
  head.position.y = h / 2 - 0.1;
  head.castShadow = true;
  m.add(head);
  scene.add(m);
  people.push(m);
  return m;
};
mkPerson(8.6, 1.8, TEAMS[ta].home.primary, 2.05);
mkPerson(7.2, -1.2, TEAMS[ta].home.primary, 1.85);
mkPerson(9.4, -0.3, TEAMS[tb].home.primary, 1.95);
mkPerson(6.1, 2.4, TEAMS[tb].home.primary, 1.8);
const ball = new THREE.Mesh(new THREE.SphereGeometry(COURT.BALL_R, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 }));
ball.castShadow = true;
ball.position.set(8.9, 1.2, 0.8);
scene.add(ball);

// ---- cameras ------------------------------------------------------------------------------------------------------------------
const CAMS = {
  main: (x) => ({ p: [x, 9, 17], t: [x, 0.5, -2.0], fov: 38 }),
  low: () => ({ p: [7.6, 1.3, 4.6], t: [10.5, 3.1, 0], fov: 46 }),
  back: () => ({ p: [13.4, 3.7, 3.4], t: [9.4, 3.0, -0.2], fov: 50 }),
  base: () => ({ p: [12.8, 1.5, 5.8], t: [6.5, 2.0, -1.0], fov: 55 }),
  over: () => ({ p: [0, 19, 26], t: [0, 2, -2], fov: 62 }),
  side: () => ({ p: [-3, 2.2, 10.5], t: [4, 2.2, 0], fov: 50 }),
  hoop: () => ({ p: [4.5, 3.4, 1.6], t: [11.0, 3.4, 0], fov: 40 }),
  stands: () => ({ p: [-6, 5.5, 4], t: [-2, 7, -20], fov: 60 }),
  orbit: () => { const a = env.time * 0.15; return { p: [Math.cos(a) * 20, 8 + Math.sin(a * 0.7) * 3, Math.sin(a) * 20], t: [0, 1.5, 0], fov: 48 }; },
  look: () => ({ p: [0, 3, 12], t: [0, 9, -6], fov: 70 }),
  floor: () => ({ p: [6.8, 1.3, 4.5], t: [9.0, 0.0, -0.5], fov: 50 }),
  net: () => ({ p: [8.6, 3.2, 1.6], t: [10.6, 2.85, 0], fov: 28 }),
  crowd: () => ({ p: [2, 3.2, 8], t: [2, 3.6, -16], fov: 30 }),
};
let camName = qs.get('cam') || 'main';
let camX = parseFloat(qs.get('x') || '5');
function applyCam() {
  const c = (CAMS[camName] || CAMS.main)(camX);
  camera.position.set(...c.p);
  camera.fov = c.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.lookAt(...c.t);
  camera.updateMatrixWorld();
}
applyCam();

// ---- sim-ish env -------------------------------------------------------------------------------------------------------------------
const env = {
  time: 0, excitement: parseFloat(qs.get('exc') || '0.4'), scores: [48, 51], clock: 83.4, shotClock: 14.3, quarter: 3,
  ballX: ball.position.x, ballY: ball.position.y, ballZ: ball.position.z, focusX: camX, focusZ: 0, flash: 0,
  teamNames: [TEAMS[ta].abbr, TEAMS[tb].abbr],
};
window.__env = env;
window.__arena = arena;
window.__post = post;
window.__people = people;
window.__setCam = (n, x) => { camName = n; if (x != null) camX = x; applyCam(); env.focusX = camX; };
window.__usePost = (b) => { usePost = b; };

function frame(dt) {
  env.time += dt;
  env.clock = Math.max(0, env.clock - dt);
  if (env.shotClock != null) env.shotClock = Math.max(0, env.shotClock - dt);
  env.focusX = camName === 'main' ? camX : env.focusX;
  if (camName === 'orbit') applyCam();
  arena.update(dt, env);
  renderer.info.reset();
  if (usePost) post.render(dt); else renderer.render(scene, camera);
}
window.__frame = frame;
window.__frames = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(dt); return window.__stats(); };
window.__stats = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, create: window.__createMs | 0, t: window.__arena.timings });

// ---- input ---------------------------------------------------------------------------------------------------------------------
let hangOn = false;
const act = {
  r: () => arena.rimHit(0, 1), b: () => arena.board(0, 1), s: () => arena.swish(0, 0.5), d: () => { arena.swish(0, 1); arena.dunkShake(0, 1); },
  g: () => { arena.swish(1, 1); arena.dunkShake(1, 1); }, x: () => arena.shatter(0), c: () => arena.restore(0),
  h: () => arena.crowd.react('cheer', 1), j: () => arena.crowd.react('jump', 1), k: () => arena.crowd.react('gasp', 1),
  u: () => arena.crowd.react('boo', 1), w: () => arena.crowd.react('wave', 1), t: () => arena.crowd.react('sit', 1),
  f: () => { env.flash = 1; }, m: () => arena.ticker('SLAM DUNK!'), l: () => arena.hang(0, hangOn = !hangOn), e: () => { env.excitement = Math.min(1, env.excitement + 0.2); }, p: () => { usePost = !usePost; },
};
const camKeys = { 1: 'main', 2: 'low', 3: 'back', 4: 'base', 5: 'over', 6: 'stands', 7: 'orbit', 8: 'look' };
addEventListener('keydown', (e) => {
  if (camKeys[e.key]) { camName = camKeys[e.key]; applyCam(); }
  else if (e.key === 'ArrowLeft') { camX -= 1; applyCam(); } else if (e.key === 'ArrowRight') { camX += 1; applyCam(); }
  else if (act[e.key.toLowerCase()]) act[e.key.toLowerCase()]();
});
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); applyCam(); });

const ui = document.getElementById('ui');
if (ui && qs.get('ui') !== '0') {
  ui.style.cssText = 'position:fixed;left:6px;top:6px;font:11px monospace;color:#fff;pointer-events:none;z-index:3';
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:3px;flex-wrap:wrap;max-width:60vw;pointer-events:auto';
  const info = document.createElement('div');
  info.style.cssText = 'text-shadow:0 0 3px #000;margin-bottom:3px';
  ui.append(info, bar);
  const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'font:10px monospace;padding:2px 5px;opacity:.8'; b.onclick = () => { fn(); b.blur(); }; bar.append(b); };
  Object.entries(camKeys).forEach(([k, n]) => add(k + ':' + n, () => { camName = n; applyCam(); }));
  [['rim', act.r], ['board', act.b], ['swish', act.s], ['dunk', act.d], ['shatter', act.x], ['restore', act.c], ['cheer', act.h], ['jump', act.j],
    ['gasp', act.k], ['boo', act.u], ['wave', act.w], ['sit', act.t], ['flash', act.f], ['ticker', act.m], ['hang', act.l], ['exc+', act.e], ['post', act.p]].forEach(([l, f]) => add(l, f));
  setInterval(() => { const s = window.__stats(); info.textContent = `${quality} cam=${camName} calls=${s.calls} tris=${(s.tris / 1000) | 0}k exc=${env.excitement.toFixed(2)} post=${usePost}`; }, 500);
}

if (qs.get('auto') !== '0') {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    env.flash = Math.max(0, env.flash - dt * 2);
    env.excitement = Math.max(0.05, env.excitement - dt * 0.03);
    frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  window.__frames(1);
}
window.__readRefl = () => {
  const rt = arena.court.reflRT;
  if (!rt) return 'no rt';
  const w = rt.width, h = rt.height;
  const buf = new Uint16Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  let nz = 0, mx = 0;
  for (let i = 0; i < buf.length; i += 4) { const v = buf[i] + buf[i + 1] + buf[i + 2]; if (v) nz++; mx = Math.max(mx, buf[i]); }
  return { w, h, nz, mx };
};
// half float -> float helper for debugging the reflection target
const h2f = (h) => { const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * Math.pow(2, -14) * (f / 1024) : e === 31 ? s * 65504 : s * Math.pow(2, e - 15) * (1 + f / 1024); };
window.__reflPng = () => {
  const rt = arena.court.reflRT;
  const w = rt.width, h = rt.height;
  const buf = new Uint16Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) { const v = h2f(buf[i + k]); id.data[o + k] = Math.min(255, Math.pow(v / (1 + v), 1 / 2.2) * 255 * 1.5); }
    id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  return c.toDataURL('image/png');
};
// CPU cost of arena.update (no rendering) and a garbage probe
window.__bench = (n = 600) => {
  const t = performance.now();
  for (let i = 0; i < n; i++) { env.time += 1 / 60; arena.update(1 / 60, env); }
  const ms = (performance.now() - t) / n;
  const m0 = performance.memory ? performance.memory.usedJSHeapSize : 0;
  for (let i = 0; i < n; i++) { env.time += 1 / 60; arena.update(1 / 60, env); }
  const m1 = performance.memory ? performance.memory.usedJSHeapSize : 0;
  return { msPerUpdate: +ms.toFixed(3), heapDeltaKB: Math.round((m1 - m0) / 1024) };
};
window.__dispose = () => { arena.dispose(); return 'disposed'; };
// ?warm=1 style test: time arena.warm()/post.warm() and the first real frame afterwards
window.__warmTest = async (doWarm = true) => {
  const t0 = performance.now();
  if (doWarm) { await arena.warm(camera, { post: usePost }); post.warm(); }
  const t1 = performance.now();
  frame(1 / 60); renderer.getContext().finish();
  const t2 = performance.now();
  frame(1 / 60); renderer.getContext().finish();
  const t3 = performance.now();
  return { warmMs: Math.round(t1 - t0), firstFrameMs: Math.round(t2 - t1), secondFrameMs: Math.round(t3 - t2) };
};
