// Dev page for the procedural player models.
// URL params:
//   act=   none|idle|dribble|triple|defend|run|rundribble|turbo|backpedal|slide|jumpshot|layup|dunk|hang|pass|steal|shove|stumble|knockdown|block|rebound|tipoff|celebrate|inbound|cycle
//   dunk=  dunk type (for act=dunk/hang); dunk=all spreads the 10 dunk types over the players
//   t=     freeze at this actT (omit for animation)
//   cam=   mid|far|close|top  (close uses p=<index>)   yaw=<deg> orbit
//   only=  index list "0,3,5" to show a subset;  sp= spacing (m)
//   fire=1 put everyone on fire
import * as THREE from 'three';
import { TEAMS } from '../src/sim/teams';
import type { PlayerRenderState, DunkType, ActName, PlayerDef, TeamDef } from '../src/sim/types';
import {
  RIM_Y, RIM_R, BALL_R, JS_GATHER, JS_AIR, JS_APEX, LAYUP_DUR, PASS_DUR, STEAL_DUR, SHOVE_DUR, BLOCK_DUR, REBOUND_DUR,
  KNOCKDOWN_DUR, STUMBLE_DUR, CELEBRATE_DUR, HANG_DUR,
} from '../src/sim/constants';
import { PlayerModel } from '../src/render/playerModel';

const Q = new URLSearchParams(location.search);
const ACT = Q.get('act') ?? 'idle';
const DUNK = (Q.get('dunk') ?? 'twohand') as DunkType | 'all';
const FREEZE = Q.has('t') ? parseFloat(Q.get('t')!) : null;
const CAM = Q.get('cam') ?? 'mid';
const SP = parseFloat(Q.get('sp') ?? '2.5');
const FIRE = Q.get('fire') === '1';
const ONLY = Q.get('only')?.split(',').map(Number) ?? null;
const YAW = parseFloat(Q.get('yaw') ?? '0') * Math.PI / 180;
const DUNKS: DunkType[] = ['twohand', 'tomahawk', 'windmill', 'spin360', 'reverse', 'doublepump', 'betweenlegs', 'flip', 'rocket', 'oop'];

// ---------------------------------------------------------------- scene
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#26303c');
scene.fog = new THREE.Fog('#26303c', 40, 90);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.05, 200);

scene.add(new THREE.HemisphereLight('#dfe8ff', '#5a4530', 1.1));
const sun = new THREE.DirectionalLight('#fff3e0', 2.4);
sun.position.set(-6, 14, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera as THREE.OrthographicCamera;
sc.left = -20; sc.right = 20; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(sun.target);

// floor (wood-ish canvas)
{
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#c8955a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(90,50,10,0.10)' : 'rgba(255,230,190,0.08)'; g.fillRect(0, i * 32, 512, 32); }
  g.strokeStyle = 'rgba(60,30,5,0.25)'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(512, i * 32); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10, 10); tex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // lines
  const lm = new THREE.MeshBasicMaterial({ color: '#f4f0e6' });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.05), lm); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.002, -1.5); scene.add(line);
}

// ball texture
function ballMaterial() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#d8641c'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
  g.strokeStyle = '#1a0d05'; g.lineWidth = 3;
  for (const x of [0, 64, 128, 192, 256]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
  g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
}
const ballMat = ballMaterial();
const ballGeo = new THREE.SphereGeometry(BALL_R, 24, 16);

function makeHoop(x: number) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, 0.012, 8, 32), new THREE.MeshStandardMaterial({ color: '#ff5a1f', roughness: 0.4 }));
  rim.rotation.x = Math.PI / 2; rim.position.set(x, RIM_Y, 0); rim.castShadow = true; g.add(rim);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.07, 1.83), new THREE.MeshStandardMaterial({ color: '#e8eef5', transparent: true, opacity: 0.55 }));
  board.position.set(x + RIM_R + 0.151 + 0.02, RIM_Y + 0.42, 0); g.add(board);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), new THREE.MeshStandardMaterial({ color: '#888' }));
  arm.position.set(x + RIM_R + 0.07, RIM_Y, 0); g.add(arm);
  scene.add(g);
  return g;
}

// ---------------------------------------------------------------- players
interface Entry { def: PlayerDef; team: TeamDef; model: PlayerModel; ball: THREE.Mesh; x: number; idx: number; hoop?: THREE.Group; marker: THREE.Mesh; tf: number; }
const entries: Entry[] = [];
const all: { def: PlayerDef; team: TeamDef }[] = [];
for (const t of TEAMS) for (const p of t.players) all.push({ def: p, team: t });
const STRIP = Q.get('ts')?.split(',').map(Number) ?? null; // filmstrip: one player, many times
let chosen = ONLY ? ONLY.map(i => all[i]).filter(Boolean) : all;
if (STRIP) chosen = STRIP.map(() => chosen[0]);
const t0 = performance.now();
chosen.forEach((e, k) => {
  const model = new PlayerModel(e.def, e.team);
  scene.add(model.root);
  const ball = new THREE.Mesh(ballGeo, ballMat); ball.castShadow = true; scene.add(ball);
  const x = (k - (chosen.length - 1) / 2) * SP;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#00ff88' }));
  marker.visible = Q.get('markers') === '1';
  scene.add(marker);
  entries.push({ def: e.def, team: e.team, model, ball, x, idx: k, marker, tf: STRIP ? STRIP[k] : (FREEZE ?? 0) });
});
const buildMs = (performance.now() - t0) / Math.max(1, entries.length);

const needsHoop = (a: string) => a === 'dunk' || a === 'hang' || a === 'layup' || a === 'cycle';
const HOOP_OFF = 0.55;
if (needsHoop(ACT)) for (const e of entries) e.hoop = makeHoop(e.x + HOOP_OFF);

// ---------------------------------------------------------------- fake sim
function baseState(): PlayerRenderState {
  return {
    x: 0, y: 0, z: 0, facing: Math.PI / 2, vx: 0, vz: 0, act: 'none', actT: 0, actDur: 1, dunk: null, dunkSlamT: 0.7,
    hasBall: false, dribbling: false, defending: false, turbo: false, fire: FIRE, released: false, releaseT: 0,
    lookX: 0, lookZ: 10, hoopX: 0, fallDirX: 0, fallDirZ: -1,
  };
}
const parab = (t: number, a: number, b: number, h: number) => (t <= a || t >= b) ? 0 : h * 4 * ((t - a) / (b - a)) * (1 - (t - a) / (b - a));

/** returns the state for entry e running `act` at time t */
function stateFor(e: Entry, act: string, t: number, dunk: DunkType): PlayerRenderState {
  const s = baseState();
  const H = e.def.look.height;
  s.x = e.x; s.z = 0;
  s.lookX = e.x; s.lookZ = 10;
  s.hoopX = e.x + HOOP_OFF;
  if (Q.has('face')) s.facing = parseFloat(Q.get('face')!) * Math.PI / 180;
  switch (act) {
    case 'idle': case 'none': break;
    case 'dribble': s.hasBall = true; s.dribbling = true; break;
    case 'triple': s.hasBall = true; break;
    case 'defend': s.defending = true; break;
    case 'run': case 'rundribble': case 'turbo': {
      const v = act === 'turbo' ? 9.5 : 6.5;
      s.facing = Q.has('face') ? s.facing : Math.PI / 2 - 0.6; s.vx = Math.cos(s.facing) * v; s.vz = Math.sin(s.facing) * v; s.turbo = act === 'turbo';
      if (act === 'rundribble' || act === 'turbo') { s.hasBall = true; s.dribbling = true; }
      break;
    }
    case 'backpedal': s.facing = Q.has('face') ? s.facing : Math.PI / 2; s.vx = -Math.cos(s.facing) * 4; s.vz = -Math.sin(s.facing) * 4; s.defending = true; break;
    case 'slide': s.facing = Q.has('face') ? s.facing : Math.PI / 2; s.vx = Math.sin(s.facing) * 3.5; s.vz = -Math.cos(s.facing) * 3.5; s.defending = true; break;
    case 'jumpshot': {
      s.act = 'jumpshot'; s.actT = t; s.actDur = JS_GATHER + JS_AIR + 0.15; s.facing = 0; s.hoopX = e.x + 6;
      s.y = parab(t, JS_GATHER, JS_GATHER + JS_AIR, 0.55);
      s.released = t >= JS_APEX; s.releaseT = JS_APEX; s.hasBall = !s.released; s.lookX = e.x + 6; s.lookZ = 0;
      break;
    }
    case 'layup': {
      s.act = 'layup'; s.actT = t; s.actDur = LAYUP_DUR; s.facing = 0;
      const take = 0.25, land = 0.82;
      const u = Math.min(1, t / land);
      s.x = s.hoopX - 2.3 + 1.5 * u;
      s.y = parab(t, take, land, 0.85);
      s.released = t >= 0.55; s.releaseT = 0.55; s.hasBall = !s.released;
      s.lookX = s.hoopX; s.lookZ = 0;
      break;
    }
    case 'dunk': {
      s.act = 'dunk'; s.dunk = dunk; s.actT = t; s.hasBall = true; s.facing = 0;
      const T = dunk === 'rocket' ? 0.95 : dunk === 'flip' || dunk === 'spin360' || dunk === 'windmill' || dunk === 'doublepump' || dunk === 'betweenlegs' ? 0.8 : 0.7;
      const Tq = Q.get('slam'); const T2 = Tq ? parseFloat(Tq) : T; void T2;
      s.dunkSlamT = T2; s.actDur = T2 + 0.04;
      const take = 0.12;
      const u = Math.max(0, Math.min(1, (t - take) / (T2 - take)));
      const yS = RIM_Y + 0.12 - 1.33 * H;
      const dist = dunk === 'rocket' ? 4.6 : 2.0;
      s.x = s.hoopX - 0.42 - dist * (1 - u);
      s.y = t < take ? 0 : yS * (1 - (1 - u) * (1 - u));
      if (dunk === 'oop') { s.hasBall = t > T * 0.55; }
      s.lookX = s.hoopX; s.lookZ = 0;
      break;
    }
    case 'hang': {
      s.act = 'hang'; s.dunk = dunk; s.actT = t; s.actDur = HANG_DUR; s.facing = 0;
      s.x = s.hoopX - 0.4; s.y = RIM_Y + 0.05 - 1.29 * H;
      if (t > HANG_DUR - 0.05) s.y = Math.max(0, s.y - (t - HANG_DUR + 0.05) * 5);
      s.lookX = s.hoopX; s.lookZ = 0;
      break;
    }
    case 'pass': s.act = 'pass'; s.actT = t; s.actDur = PASS_DUR; s.released = t >= 0.1; s.releaseT = 0.1; s.hasBall = !s.released; break;
    case 'steal': s.act = 'steal'; s.actT = t; s.actDur = STEAL_DUR; break;
    case 'shove': s.act = 'shove'; s.actT = t; s.actDur = SHOVE_DUR; break;
    case 'stumble': s.act = 'stumble'; s.actT = t; s.actDur = STUMBLE_DUR; s.fallDirX = -Math.cos(s.facing); s.fallDirZ = -Math.sin(s.facing); break;
    case 'knockdown': { s.act = 'knockdown'; s.actT = t; s.actDur = KNOCKDOWN_DUR; const fa = s.facing + Math.PI + parseFloat(Q.get('fd') ?? '0') * Math.PI / 180; s.fallDirX = Math.cos(fa); s.fallDirZ = Math.sin(fa); break; }
    case 'block': s.act = 'block'; s.actT = t; s.actDur = BLOCK_DUR; s.y = parab(t, 0.12, 0.72, 0.75); break;
    case 'rebound': s.act = 'rebound'; s.actT = t; s.actDur = REBOUND_DUR; s.y = parab(t, 0.12, 0.68, 0.6); s.hasBall = t > 0.38 && e.idx % 2 === 0; break;
    case 'tipoff': s.act = 'tipoff'; s.actT = t; s.actDur = 1.0; s.y = parab(t, 0.25, 0.9, 0.8); break;
    case 'celebrate': s.act = 'celebrate'; s.actT = t; s.actDur = CELEBRATE_DUR; break;
    case 'inbound': s.act = 'inbound'; s.actT = t; s.actDur = 3; s.hasBall = true; break;
  }
  return s;
}

const ACT_LEN: Record<string, number> = {
  jumpshot: JS_GATHER + JS_AIR + 0.4, layup: LAYUP_DUR + 0.3, dunk: 0.9, hang: HANG_DUR + 0.3, pass: PASS_DUR + 0.4, steal: STEAL_DUR + 0.4,
  shove: SHOVE_DUR + 0.4, stumble: STUMBLE_DUR + 0.4, knockdown: KNOCKDOWN_DUR + 0.4, block: BLOCK_DUR + 0.4, rebound: REBOUND_DUR + 0.4,
  tipoff: 1.3, celebrate: CELEBRATE_DUR + 0.4, inbound: 1.5, idle: 2, dribble: 2.5, triple: 1.5, defend: 2, run: 2, rundribble: 2, turbo: 2, backpedal: 2, slide: 2,
};
const CYCLE = ['idle', 'dribble', 'run', 'rundribble', 'turbo', 'defend', 'slide', 'backpedal', 'triple', 'jumpshot', 'layup', 'pass', 'steal', 'shove', 'stumble', 'knockdown', 'block', 'rebound', 'tipoff', 'celebrate', 'inbound',
  ...DUNKS.map(d => 'dunk:' + d)];

function dunkFor(e: Entry): DunkType { return DUNK === 'all' ? DUNKS[e.idx % DUNKS.length] : DUNK; }

// ---------------------------------------------------------------- camera
const cx = 0;
const span = (entries.length - 1) * SP;
function placeCamera() {
  let pos = new THREE.Vector3(), tgt = new THREE.Vector3();
  const pIdx = Math.min(entries.length - 1, parseInt(Q.get('p') ?? '0'));
  if (CAM === 'far') { pos.set(cx, 6, 15); tgt.set(cx, 1.0, 0); camera.fov = 40; }
  else if (CAM === 'close') { const e = entries[pIdx]; const h = Q.get('h') ? parseFloat(Q.get('h')!) : 1.15; pos.set(e.x, h + 0.25, 3.6); tgt.set(e.x, h, 0); camera.fov = 35; }
  else if (CAM === 'top') { pos.set(cx, 18, 4); tgt.set(cx, 0, 0); camera.fov = 50; }
  else { camera.fov = 30; const hf = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * (innerWidth / innerHeight)); const d = Q.get('dist') ? parseFloat(Q.get('dist')!) : Math.max(4.5, (span / 2 + 1.0) / Math.tan(hf / 2)); const th = Q.get('ty') ? parseFloat(Q.get('ty')!) : 1.05; pos.set(cx + parseFloat(Q.get('cxo') ?? '0'), th + 0.55, d); tgt.set(cx + parseFloat(Q.get('cxo') ?? '0'), th, 0); }
  // orbit by yaw around target
  const off = pos.clone().sub(tgt);
  off.applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
  camera.position.copy(tgt).add(off);
  camera.lookAt(tgt);
  camera.updateProjectionMatrix();
}
placeCamera();
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud')!;
const tmp = new THREE.Vector3();
let simT = 0;
let updMs = 0, updN = 0;
const isLoco = (a: string) => ['idle', 'none', 'dribble', 'triple', 'defend', 'run', 'rundribble', 'turbo', 'backpedal', 'slide'].includes(a);

function step(act: string, t: number, dt: number, dunkOverride?: DunkType) {
  const t1 = performance.now();
  for (const e of entries) {
    const s = stateFor(e, act, t, dunkOverride ?? dunkFor(e));
    if (isLoco(act)) {
      // let locomotion move in place: keep x but advance phases
      s.x = e.x; s.z = 0;
    }
    e.model.update(s, dt);
    e.ball.visible = s.hasBall;
    if (s.hasBall) { e.model.ballHoldPos(tmp); e.ball.position.copy(tmp); }
    e.model.consumeDribbleBounce();
    if (e.marker.visible) e.model.headPos(e.marker.position);
  }
  updMs += performance.now() - t1; updN += entries.length;
}

// freeze mode: run up to t (locomotion needs phase accumulation; acts need prior frames for blends)
let curAct = ACT, curDunk: DunkType | undefined;
if (FREEZE !== null && ACT !== 'cycle' && !STRIP) {
  // settle in idle (or with ball) first so blends are realistic, then run the act to t
  for (let i = 0; i < 30; i++) step(isLoco(ACT) ? ACT : 'idle', i / 60, 1 / 60);
  const N = Math.max(1, Math.round(FREEZE * 60));
  for (let i = 0; i <= N; i++) step(ACT, (i / N) * FREEZE, 1 / 60);
} else if (STRIP && isLoco(ACT)) {
  // locomotion: simulate each entry on its own so phases differ
  for (const e of entries) {
    const n = Math.round(e.tf * 60);
    for (let i = 0; i <= n; i++) {
      const s = stateFor(e, ACT, i / 60, dunkFor(e));
      e.model.update(s, 1 / 60);
      e.ball.visible = s.hasBall;
      if (s.hasBall) { e.model.ballHoldPos(tmp); e.ball.position.copy(tmp); }
    }
  }
} else if (STRIP) {
  for (let i = 0; i < 30; i++) step(isLoco(ACT) ? ACT : 'idle', i / 60, 1 / 60);
  const tmax = Math.max(...STRIP);
  const N = Math.max(1, Math.round(tmax * 60));
  for (let i = 0; i <= N; i++) stepEach(ACT, (e) => Math.min(e.tf, (i / N) * tmax), 1 / 60);
}
function stepEach(act: string, tf: (e: Entry) => number, dt: number) {
  for (const e of entries) {
    const s = stateFor(e, act, tf(e), dunkFor(e));
    e.model.update(s, dt);
    e.ball.visible = s.hasBall;
    if (s.hasBall) { e.model.ballHoldPos(tmp); e.ball.position.copy(tmp); }
  }
}

let last = performance.now();
let cycleI = 0, cycleT = 0;
function frame() {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (FREEZE === null && !STRIP) {
    if (ACT === 'cycle') {
      const [a, d] = CYCLE[cycleI].split(':');
      curAct = a; curDunk = d as DunkType | undefined;
      cycleT += dt;
      if (cycleT > (ACT_LEN[a] ?? 1.5)) { cycleT = 0; cycleI = (cycleI + 1) % CYCLE.length; }
      if ((a === 'dunk' || a === 'hang' || a === 'layup') && !entries[0].hoop) for (const e of entries) e.hoop = makeHoop(e.x + HOOP_OFF);
      step(curAct, cycleT, dt, curDunk);
    } else {
      simT += dt;
      const len = ACT_LEN[ACT] ?? 2;
      let t = simT % len;
      if (ACT === 'dunk') {
        // dunk then hang
        const T = 0.9;
        const tt = simT % (T + HANG_DUR + 0.6);
        if (tt < T) step('dunk', tt, dt); else if (tt < T + HANG_DUR + 0.1) step('hang', tt - T, dt); else step('idle', tt, dt);
        t = tt;
      } else step(ACT, t, dt);
    }
  }
  renderer.render(scene, camera);
  hud.textContent = `act=${ACT === 'cycle' ? CYCLE[cycleI] : ACT}${ACT === 'dunk' || ACT === 'hang' ? ' dunk=' + DUNK : ''}  t=${FREEZE ?? ''}  players=${entries.length}\n` +
    `build ${buildMs.toFixed(1)} ms/player   update ${(updMs / Math.max(1, updN) * 1000).toFixed(1)} us/player   draw calls ${renderer.info.render.calls}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// debug hooks for screenshot scripts
(window as unknown as Record<string, unknown>).__players = entries;
(window as unknown as Record<string, unknown>).__measure = () => {
  // reach: arms straight up
  const out: Record<string, unknown>[] = [];
  for (const e of entries) {
    const s = baseState(); s.x = e.x; s.act = '__reach' as ActName; s.actT = 0.45; s.actDur = 0.85; s.y = 0;
    for (let i = 0; i < 20; i++) e.model.update(s, 1 / 60);
    const v = new THREE.Vector3();
    e.model.fingertipPos(true, v);
    const hp = new THREE.Vector3(); e.model.handPos(true, hp);
    out.push({ id: e.def.id, H: e.def.look.height, reachRatio: +(v.y / e.def.look.height).toFixed(3), palmRatio: +(hp.y / e.def.look.height).toFixed(3) });
  }
  return out;
};
(window as unknown as Record<string, unknown>).__info = () => ({ buildMs, updUs: updMs / Math.max(1, updN) * 1000, calls: renderer.info.render.calls, tris: renderer.info.render.triangles });
(window as unknown as Record<string, unknown>).__bench = () => {
  const e = entries[0];
  const res: Record<string, number> = {};
  const acts = ['idle', 'dribble', 'run', 'dunk', 'jumpshot', 'knockdown'];
  for (const a of acts) {
    // warm
    for (let i = 0; i < 300; i++) { const s = stateFor(e, a, (i % 40) / 60, 'windmill'); e.model.update(s, 1 / 60); }
    const N = 2000;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) { const s = stateFor(e, a, (i % 40) / 60, 'windmill'); e.model.update(s, 1 / 60); }
    res[a] = +((performance.now() - t0) / N * 1000).toFixed(1);
  }
  // build cost
  const tb = performance.now();
  const M = 6;
  for (let i = 0; i < M; i++) { const m = new PlayerModel(all[i % all.length].def, all[i % all.length].team); m.dispose(); }
  res.buildMs = +((performance.now() - tb) / M).toFixed(1);
  return res;
};
(window as unknown as Record<string, unknown>).__dribbleTest = (act = 'dribble') => {
  const e = entries[0];
  let bounces = 0, maxJump = 0, minY = 9, maxY = -9;
  const prev = new THREE.Vector3(), cur = new THREE.Vector3();
  for (let i = 0; i < 360; i++) {
    const s = stateFor(e, act, i / 60, 'twohand');
    e.model.update(s, 1 / 60);
    e.model.ballHoldPos(cur);
    // remove root motion for running acts (state x is fixed in dev page)
    if (i > 30) { maxJump = Math.max(maxJump, cur.distanceTo(prev)); minY = Math.min(minY, cur.y); maxY = Math.max(maxY, cur.y); if (e.model.consumeDribbleBounce()) bounces++; }
    else e.model.consumeDribbleBounce();
    prev.copy(cur);
  }
  return { bouncesPerSec: +(bounces / (330 / 60)).toFixed(2), maxStep: +maxJump.toFixed(3), minY: +minY.toFixed(3), maxY: +maxY.toFixed(3) };
};
(window as unknown as Record<string, unknown>).__cycleTest = () => {
  // run every act + dunk type through update with transitions; report NaNs
  const e = entries[0];
  const out: string[] = [];
  const v = new THREE.Vector3();
  for (const item of CYCLE) {
    const [a, d] = item.split(':');
    const len = ACT_LEN[a] ?? 1.5;
    for (let t = 0; t < len; t += 1 / 60) {
      e.model.update(stateFor(e, a, t, (d as DunkType) ?? 'twohand'), 1 / 60);
      e.model.ballHoldPos(v);
      if (!Number.isFinite(v.x + v.y + v.z)) { out.push(item + '@' + t.toFixed(2)); break; }
      e.model.headPos(v); if (!Number.isFinite(v.x + v.y + v.z)) { out.push('head ' + item); break; }
    }
  }
  return out.length ? out : 'ok';
};
(window as unknown as Record<string, unknown>).__popTest = () => {
  // scripted sequences; measure max per-frame motion of hands/head relative to the root
  const e = entries[0];
  const seqs: [string, number, DunkType?][][] = [
    [['idle', 0.5], ['dribble', 1.0], ['jumpshot', 1.2], ['idle', 0.5]],
    [['rundribble', 0.8], ['layup', 1.1], ['idle', 0.5]],
    [['dribble', 0.6], ['pass', 0.4], ['defend', 0.6], ['steal', 0.4], ['slide', 0.6]],
    [['idle', 0.4], ['shove', 0.45], ['stumble', 0.55], ['knockdown', 1.6], ['idle', 0.5]],
    [['defend', 0.4], ['block', 0.9], ['rebound', 0.85], ['triple', 0.5], ['inbound', 0.5], ['celebrate', 1.3]],
    ...DUNKS.map(d => [['rundribble', 0.5], ['dunk', 0.0, d], ['hang', HANG_DUR], ['idle', 0.6]] as [string, number, DunkType?][]),
  ];
  const res: Record<string, string> = {};
  const lp = new THREE.Vector3(), rp = new THREE.Vector3(), hp = new THREE.Vector3();
  const plp = new THREE.Vector3(), prp = new THREE.Vector3(), php = new THREE.Vector3();
  for (const seq of seqs) {
    let worst = 0, where = '';
    let first = true;
    for (const [a, dur0, d] of seq) {
      const st0 = stateFor(e, a, 0, d ?? 'twohand');
      const dur = a === 'dunk' ? st0.dunkSlamT : dur0;
      for (let t = 0; t < dur; t += 1 / 60) {
        const s = stateFor(e, a, t, d ?? 'twohand');
        e.model.update(s, 1 / 60);
        e.model.handPos(false, lp).sub(e.model.root.position); e.model.handPos(true, rp).sub(e.model.root.position); e.model.headPos(hp).sub(e.model.root.position);
        if (!first && t > 0.5 / 60) {
          const m = Math.max(lp.distanceTo(plp), rp.distanceTo(prp), hp.distanceTo(php));
          if (m > worst) { worst = m; where = `${a}${d ? ':' + d : ''}@${t.toFixed(2)}`; }
        }
        first = false;
        plp.copy(lp); prp.copy(rp); php.copy(hp);
      }
    }
    res[seq.map(x => x[0] + (x[2] ? ':' + x[2] : '')).join('>')] = `${worst.toFixed(3)} m/frame at ${where}`;
  }
  return res;
};
(window as unknown as Record<string, unknown>).__trace = (a1: string, d1: number, a2: string, n = 8) => {
  const e = entries[0];
  const out: string[] = [];
  const lp = new THREE.Vector3(), rp = new THREE.Vector3(), hp = new THREE.Vector3();
  for (let t = 0; t < d1; t += 1 / 60) e.model.update(stateFor(e, a1, t, 'twohand'), 1 / 60);
  for (let i = 0; i < n; i++) {
    const s = stateFor(e, a2, i / 60, 'twohand');
    e.model.update(s, 1 / 60);
    e.model.handPos(false, lp); e.model.handPos(true, rp); e.model.headPos(hp);
    out.push(`${i} root(${s.x.toFixed(2)},${s.y.toFixed(2)},${s.facing.toFixed(2)}) L(${lp.toArray().map(v => v.toFixed(2))}) R(${rp.toArray().map(v => v.toFixed(2))}) H(${hp.toArray().map(v => v.toFixed(2))})`);
  }
  return out.join('\n');
};
