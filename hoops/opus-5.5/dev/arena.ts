// Dev page for the arena: camera presets, excitement, triggers, perf readout.
// URL params: ?cam=broadcast|rim|baseline|crowd|overhead  ?ex=0..1|anim  ?x=<ball x>  ?pan=1  ?clean=1  ?home=<teamId>&away=<teamId>
import * as THREE from 'three';
import { Arena } from '../src/render/arena';
import { TEAMS, teamById } from '../src/sim/teams';
import { HOOP_X, RIM_Y, COURT_HALF_L, COURT_HALF_W } from '../src/sim/constants';

const params = new URLSearchParams(location.search);
if (params.get('clean')) document.body.classList.add('clean');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(params.get('dpr') ? Number(params.get('dpr')) : Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
renderer.info.autoReset = false; // the floor reflection renders inside the main render; count both passes

const scene = new THREE.Scene();
let homeIdx = TEAMS.findIndex(t => t.id === (params.get('home') ?? 'voltage'));
let awayIdx = TEAMS.findIndex(t => t.id === (params.get('away') ?? 'scorpions'));
if (homeIdx < 0) homeIdx = 0;
if (awayIdx < 0) awayIdx = 3;
const t0 = performance.now();
const arena = new Arena(renderer, scene, { home: TEAMS[homeIdx], away: TEAMS[awayIdx] });
const buildMs = performance.now() - t0;

// ---- stand-in players (capsules) to check shadows / reflections
const players: THREE.Mesh[] = [];
{
  const geo = new THREE.CapsuleGeometry(0.28, 1.4, 6, 12);
  geo.translate(0, 0.98, 0);
  const teams = [teamById(TEAMS[homeIdx].id), teamById(TEAMS[awayIdx].id)];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: teams[i >> 1].colors.primary, roughness: 0.6 }));
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = !params.get('noplayers');
    scene.add(m);
    players.push(m);
  }
}
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12), new THREE.MeshStandardMaterial({ color: 0xd8601a, roughness: 0.7 }));
ball.castShadow = true;
ball.visible = !params.get('noplayers');
scene.add(ball);

// ---- cameras
const persp = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 400);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
let camMode = params.get('cam') ?? 'broadcast';
let pan = params.get('pan') === '1';
let ballX = Number(params.get('x') ?? 0);
const look = new THREE.Vector3();

function placeCamera(time: number) {
  const aspect = innerWidth / innerHeight;
  persp.aspect = aspect;
  if (camMode === 'overhead') {
    const hw = COURT_HALF_L + 2.3, hh = COURT_HALF_W + 2.0;
    let w = hw, h = hw / aspect;
    if (h < hh) { h = hh; w = hh * aspect; }
    ortho.left = -w; ortho.right = w; ortho.top = h; ortho.bottom = -h;
    ortho.position.set(0, 60, 0);
    ortho.near = 52; // look below the rigging / jumbotron
    ortho.up.set(0, 0, -1);
    ortho.lookAt(0, 0, 0);
    ortho.updateProjectionMatrix();
    return ortho;
  }
  const bx = pan ? Math.sin(time * 0.25) * 12 : ballX;
  if (camMode === 'broadcast') {
    // matches the game's broadcast camera
    const fx = Math.max(-8.8, Math.min(8.8, bx));
    persp.fov = 37;
    persp.position.set(fx * 0.9, 8.4, 18.2);
    look.set(fx, 1.15, -0.6);
  } else if (camMode === 'dunk') {
    persp.fov = 37;
    persp.position.set(HOOP_X - 6.2, 4.3, 10.5);
    look.set(HOOP_X, RIM_Y - 0.3, 0);
  } else if (camMode === 'replay') {
    const a = Number(params.get('orbit') ?? time * 0.35);
    persp.fov = 45;
    persp.position.set(HOOP_X + Math.cos(a) * 5.2, 3.2, Math.sin(a) * 5.2);
    look.set(HOOP_X, RIM_Y, 0);
  } else if (camMode === 'replaylow') {
    persp.fov = 50;
    persp.position.set(HOOP_X - 0.6, 1.1, 4.6);
    look.set(HOOP_X, RIM_Y, 0);
  } else if (camMode === 'rim') {
    persp.fov = 48;
    persp.position.set(HOOP_X - 2.6, RIM_Y + 0.7, 2.7);
    look.set(HOOP_X + 0.15, RIM_Y - 0.15, 0);
  } else if (camMode === 'baseline') {
    persp.fov = 52;
    persp.position.set(-COURT_HALF_L - 0.6, 2.3, 4.2);
    look.set(0, 2.2, -0.5);
  } else if (camMode === 'crowd') {
    persp.fov = 55;
    persp.position.set(-2 + Math.sin(time * 0.1) * 0.5, 2.2, 4);
    look.set(2, 5.5, -25);
  } else if (camMode === 'wide') {
    persp.fov = 60;
    persp.position.set(-6, 15.5, 31);
    look.set(0, 3, 0);
  }
  persp.lookAt(look);
  persp.updateProjectionMatrix();
  return persp;
}

// ---- excitement / triggers
const exSlider = document.getElementById('ex') as HTMLInputElement;
const exAnim = document.getElementById('exAnim') as HTMLInputElement;
const exParam = params.get('ex');
if (exParam === 'anim') exAnim.checked = true;
else if (exParam !== null) exSlider.value = exParam;

let shot = 24;
let score = [0, 0];
function act(a: string) {
  if (a === 'swish') { arena.netImpulse(1, 0.3); arena.crowdJump(1, 0.7); }
  if (a === 'dunk') { arena.netImpulse(1, 1); arena.rimShake(1, 1); arena.crowdJump(0, 1); arena.flashes(1); score[0] += 2; }
  if (a === 'clank') arena.rimShake(1, 0.3);
  if (a === 'flash') arena.flashes(0.8);
  if (a === 'jumpL') arena.crowdJump(-1, 1);
  if (a === 'jumpR') arena.crowdJump(1, 1);
  if (a === 'jumpAll') arena.crowdJump(0, 1);
  if (a === 'pan') pan = !pan;
  if (a === 'teams') {
    homeIdx = (homeIdx + 1) % TEAMS.length;
    awayIdx = (homeIdx + 2) % TEAMS.length;
    arena.setTeams(TEAMS[homeIdx], TEAMS[awayIdx]);
  }
}
document.querySelectorAll<HTMLButtonElement>('button[data-cam]').forEach(b => b.onclick = () => { camMode = b.dataset.cam!; });
document.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach(b => b.onclick = () => act(b.dataset.act!));
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const cams: Record<string, string> = { '1': 'broadcast', '2': 'rim', '3': 'baseline', '4': 'crowd', '5': 'overhead', '6': 'wide', '7': 'dunk', '8': 'replay', '9': 'replaylow' };
  if (cams[k]) camMode = cams[k];
  const acts: Record<string, string> = { n: 'swish', d: 'dunk', c: 'clank', f: 'flash', j: 'jumpL', k: 'jumpR', a: 'jumpAll', t: 'teams', p: 'pan' };
  if (acts[k]) act(acts[k]);
  if (k === 'h') document.body.classList.toggle('clean');
});
addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));

// ---- GPU timer (if available)
const gl = renderer.getContext() as WebGL2RenderingContext;
const timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
let query: WebGLQuery | null = null;
let gpuMs = 0;

// ---- loop
const stats = document.getElementById('stats')!;
let last = performance.now();
let fpsAcc = 0, fpsN = 0, fps = 0, cpuMs = 0;
const startT = performance.now();
// deterministic stepping for automated captures: __pause(true); __step(n)
let paused = params.get('paused') === '1';
let simTime = 0;
let lastCam: THREE.Camera = persp;
let lastEx = 0;
(window as unknown as Record<string, unknown>).__pause = (p: boolean) => { paused = p; };
(window as unknown as Record<string, unknown>).__step = (n: number, dt = 1 / 60) => {
  for (let i = 0; i < n; i++) { simTime += dt; arena.update(dt, simTime, lastEx, lastCam); }
  // time a batch of updates to report CPU cost
  const c0 = performance.now();
  for (let i = 0; i < 200; i++) arena.update(0, simTime, lastEx, lastCam);
  return (performance.now() - c0) / 200;
};
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = (now - startT) / 1000;
  const ex = exAnim.checked ? 0.5 + 0.5 * Math.sin(time * 0.35) : Number(exSlider.value);

  // fake game: players + ball wander, shot clock counts down
  const bx = pan ? Math.sin(time * 0.25) * 12 : ballX;
  for (let i = 0; i < players.length; i++) {
    const a = time * (0.5 + i * 0.13) + i * 1.7;
    players[i].position.set(bx + Math.cos(a) * (2 + i * 0.6), 0, Math.sin(a * 1.3) * 4);
  }
  ball.position.set(bx + 0.4, 0.3 + Math.abs(Math.sin(time * 6)) * 0.9, 0.5);
  shot -= dt; if (shot < 0) shot = 24;
  arena.setShotClock(shot);
  const clockS = Math.max(0, 120 - (time % 120));
  arena.setScoreboard({
    homeAbbr: TEAMS[homeIdx].abbr, awayAbbr: TEAMS[awayIdx].abbr, homeScore: score[0], awayScore: score[1],
    period: 'Q2', clock: `${Math.floor(clockS / 60)}:${String(Math.floor(clockS % 60)).padStart(2, '0')}`,
  });

  const cam = placeCamera(paused ? simTime : time);
  if (!paused) {
    simTime = time;
    const c0 = performance.now();
    arena.update(dt, time, ex, cam);
    cpuMs = cpuMs * 0.95 + (performance.now() - c0) * 0.05;
  }
  lastCam = cam; lastEx = ex;

  let began = false;
  if (timerExt && !query) { query = gl.createQuery(); gl.beginQuery(timerExt.TIME_ELAPSED_EXT, query!); began = true; }
  renderer.info.reset();
  renderer.render(scene, cam);
  if (began) {
    gl.endQuery(timerExt!.TIME_ELAPSED_EXT);
    const q = query!;
    const poll = () => {
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { requestAnimationFrame(poll); return; }
      if (!gl.getParameter(timerExt!.GPU_DISJOINT_EXT)) gpuMs = gpuMs * 0.9 + (gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6) * 0.1;
      gl.deleteQuery(q);
      query = null;
    };
    requestAnimationFrame(poll);
  }

  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  const info = renderer.info.render;
  stats.textContent = `fps ${fps.toFixed(1)}  calls ${info.calls}  tris ${(info.triangles / 1e6).toFixed(2)}M\n` +
    `update ${cpuMs.toFixed(3)} ms  gpu ${timerExt ? gpuMs.toFixed(2) + ' ms' : 'n/a'}  build ${buildMs.toFixed(0)} ms  ex ${ex.toFixed(2)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// hooks for automated screenshots
(window as unknown as Record<string, unknown>).__arena = arena;
(window as unknown as Record<string, unknown>).__act = act;
(window as unknown as Record<string, unknown>).__cam = (m: string, x?: number) => { camMode = m; if (x !== undefined) ballX = x; pan = false; };
(window as unknown as Record<string, unknown>).__ex = (v: number) => { exAnim.checked = false; exSlider.value = String(v); };
(window as unknown as Record<string, unknown>).__info = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildMs, cpuMs, gpuMs, fps });
