// FX preview: bundle with
//   cd /w/project && npx esbuild tools/preview-fx.js --bundle --format=esm --outfile=/tmp/fx-preview/app.js && cp tools/preview-fx.html /tmp/fx-preview/index.html
// URL params:
//   ?fx=<name>          loop one effect (play names, or proj:<kind>, aura:<kind>, hit:<kind>, loot:<rarity>, tele:<shape>, amb:<theme>)
//   ?all=1              cycle every effect in a grid      ?proj=1  fire every projectile kind
//   ?deaths=1           gallery of every death_<kind> (matriarch: ?fx=death_matriarch)
//   ?mats=1             gallery of material hitSpark kinds   ?pops=1  loot_pop rarities 0-4 + step_dust
//   (in grids, 'pop:<r>' plays loot_pop with that rarity, 'steps' walks step_dust)
//   ?manual=1           no RAF; window.__step(seconds) advances (fixed 1/60 steps) and renders once (for screenshots)
//   ?dist=25 ?amb=<theme> ?period=<s> ?bloom=0.8 ?yaw=45 ?nodummy=1
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FX, FX_NAMES, PROJECTILE_KINDS, AURA_KINDS, HIT_KINDS } from '../client/render/fx.js';

const Q = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!Q.get('manual') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d17);
scene.fog = new THREE.Fog(0x0b0d17, 30, 70);
const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 300);
const dist = +(Q.get('dist') ?? 25);
const pitch = 55 * Math.PI / 180, yaw = +(Q.get('yaw') ?? (Q.get('deaths') || Q.get('mats') || Q.get('pops') ? 0 : 45)) * Math.PI / 180;
function placeCamera(fx_, fy_) {
  camera.position.set(fx_ + dist * Math.cos(pitch) * Math.sin(yaw), dist * Math.sin(pitch), fy_ + dist * Math.cos(pitch) * Math.cos(yaw));
  camera.lookAt(fx_, 0, fy_);
}
placeCamera(0, 0);

scene.add(new THREE.AmbientLight(0xffffff, 0.25));
const moon = new THREE.DirectionalLight(0x8090c0, 0.6); moon.position.set(-10, 20, 5); scene.add(moon);
{ const L = new THREE.PointLight(0xffc080, 25, 16, 1.6); L.position.set(0, 4, 0); scene.add(L); }
for (const [x, z] of [[-9, -6], [8, 7]]) { const L = new THREE.PointLight(0xffa040, 30, 14, 2); L.position.set(x, 2.5, z); scene.add(L); }

// ground with subtle noise texture
const gc = document.createElement('canvas'); gc.width = gc.height = 256;
const g2 = gc.getContext('2d');
g2.fillStyle = '#2b2a2e'; g2.fillRect(0, 0, 256, 256);
for (let i = 0; i < 3000; i++) { const v = 30 + Math.random() * 30; g2.fillStyle = `rgba(${v},${v - 2},${v + 4},0.5)`; g2.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5); }
const gt = new THREE.CanvasTexture(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(12, 12); gt.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, metalness: 0 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
// grid lines every 1 unit faint (for scale)
const grid = new THREE.GridHelper(40, 40, 0x334, 0x223); grid.position.y = 0.005; grid.material.transparent = true; grid.material.opacity = 0.25; scene.add(grid);

const dummyMat = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.8 });
const dummies = [];
function dummy(x, y) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.0, 4, 10), dummyMat);
  m.position.set(x, 0.88, y); scene.add(m);
  if (Q.get('nodummy')) m.visible = false;
  const root = new THREE.Object3D(); root.position.set(0, -0.88, 0); m.add(root); // feet anchor
  dummies.push(m); m.userData.feet = root;
  return m;
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), +(Q.get('bloom') ?? 0.8), 0.55, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const fx = new FX(scene, camera);
window.fx = fx;
const hud = document.getElementById('hud');

const DEF = {
  strike: { a: 0 }, bash: { a: 0 }, leap_land: {}, warcry: {}, whirl: { dur: 1.2 }, quake: { a: 0, x: -4.5 },
  shot: { a: 0 }, multi: { a: 0 }, roll: { x: -2.5, tx: 2.5, ty: 0 }, trap_throw: { x: -3, tx: 2.5, ty: 0 }, trap: {}, pierce_charge: { a: 0 }, rain: {},
  ember_cast: { a: 0 }, flare: {}, mend: {}, blink_out: { x: -1.5 }, blink_in: { x: 1.5 }, pillar_warn: {}, pillar: {}, sentinel_summon: {},
  m_claw: { a: 0 }, m_peck: { a: 0 }, m_sweep: { a: 0 }, m_leap_land: {}, m_explode: {}, poison_pool: { dur: 3, r: 2.2 }, m_blink: {},
  m_heal: { x: -3, tx: 2, ty: 0.5 }, m_hex: {}, m_burrow: {}, m_emerge: {}, m_charge: { x: -4, tx: 4, ty: 0 }, m_smash: {}, m_spawn: {}, m_shieldslam: { a: 0 },
  b_buffet: { a: 0, x: -4.5 }, b_dust: {}, b_dive: {}, b_eclipse: {}, b_scream: {}, b_phase: {}, b_death: {},
  death_crow: { z: 1.1 }, death_moth: { z: 1.3 }, death_wisp: { z: 1.2 }, death_matriarch: { r: 2.2 }, loot_pop: { rarity: +(Q.get('rarity') ?? 4) },
  levelup: {}, death: {}, spawn: {}, waypoint: {}, potion_hp: {}, potion_mp: {}, revive: {}, pickup: {}, brazier_light: {}, gold: {},
};
const DEATH_KINDS = ['husk', 'crow', 'strawman', 'harvester', 'bloater', 'wisp', 'hag', 'lurker', 'imp', 'golem', 'knight', 'cocoon', 'moth'];
const MAT_KINDS = ['ash', 'straw', 'feather', 'slime', 'stone', 'metal', 'ember', 'ichor', 'dust'];
const PERIOD = { b_death: 5, death_matriarch: 5.5, rain: 3, poison_pool: 3.6, b_eclipse: 2.6, whirl: 1.8, levelup: 2.4 };
const SPEED = { arrow: 22, gloambolt: 16, ember: 13, firebolt: 10, wisporb: 4, hex: 8, dust: 7, poison: 8 };

let tasks = []; // {every, t, fn}
function every(sec, fn, first = 0.2) { tasks.push({ every: sec, t: sec - first, fn }); }
let pid = 1;
function shoot(kind, x, y, a, md) {
  const id = pid++;
  fx.addProjectile(id, kind, x, y, a, SPEED[kind] ?? 10, md ?? 12, kind === 'wisporb' ? { homingTarget: () => ({ x: 4, y: -2 }) } : {});
  return id;
}

const one = Q.get('fx');
const labels = [];
function label(text, x, y) {
  const d = document.createElement('div'); d.className = 'lbl'; d.textContent = text; document.body.appendChild(d);
  const v = new THREE.Vector3(x, 0, y + 1.2).project(camera);
  d.style.left = ((v.x + 1) / 2 * W) + 'px'; d.style.top = ((1 - v.y) / 2 * H) + 'px';
  labels.push(d); return d;
}

if (Q.get('amb')) { fx.ambient(Q.get('amb')); }
fx.setFocus(0, 0);

if (one) {
  const [kind, arg] = one.includes(':') ? one.split(':') : [null, one];
  if (!kind) {
    dummy(2.2, 0); dummy(-1.5, 2.5);
    const p = { x: 0, y: 0, ...(DEF[one] || {}) };
    if (one === 'whirl') { const d = dummy(0, 0); d.visible = false; p.src = d; }
    every(+(Q.get('period') ?? PERIOD[one] ?? 2.2), () => fx.play(one, { ...p }));
    hud.textContent = one;
  } else if (kind === 'proj') {
    dummy(6, 0);
    every(+(Q.get('period') ?? 1.2), () => { const id = shoot(arg, -6, 0, 0, 12); });
    hud.textContent = 'projectile ' + arg;
  } else if (kind === 'aura') {
    const d = dummy(0, 0); dummy(3, 1);
    fx.attachAura(arg === 'lantern' || arg === 'leader' || arg === 'root' || arg === 'slow' || arg === 'heal' || arg === 'poison' || arg === 'burn' || arg === 'warcry' ? d.userData.feet : d.userData.feet, arg, { height: 2.0, color: Q.get('color') ?? undefined });
    hud.textContent = 'aura ' + arg;
  } else if (kind === 'hit') {
    dummy(0, 0);
    every(0.5, () => fx.hitSpark(0, 0, 1.1, arg));
    hud.textContent = 'hit ' + arg;
  } else if (kind === 'loot') {
    fx.lootBeam(0, 0, +arg); fx.lootBeam(-3, 1, 2); fx.lootBeam(3, -1, 4);
    hud.textContent = 'loot ' + arg;
  } else if (kind === 'tele') {
    dummy(0, 0);
    every(2.0, () => fx.telegraph({ shape: arg, x: arg === 'line' || arg === 'cone' ? -3 : 0, y: 0, r: arg === 'cone' ? 6 : 3.5, a: 0, arc: Math.PI / 2, len: 8, w: 2, dur: 1.4 }));
    hud.textContent = 'telegraph ' + arg;
  } else if (kind === 'amb') {
    fx.ambient(arg); dummy(0, 0); hud.textContent = 'ambient ' + arg;
  }
} else if (Q.get('auras')) {
  AURA_KINDS.forEach((k, i) => {
    const cx = ((i % 5) - 2) * 4.2, cy = (Math.floor(i / 5) - 0.5) * 6;
    const d = dummy(cx, cy);
    fx.attachAura(d.userData.feet, k, { height: 2.0 });
    label(k, cx, cy);
  });
  hud.textContent = 'auras';
} else if (Q.get('loot')) {
  [2, 3, 4].forEach((r, i) => { fx.lootBeam((i - 1) * 4, 0, r); label('rarity ' + r, (i - 1) * 4, 0); });
  hud.textContent = 'loot';
} else if (Q.get('proj')) {
  dummy(6, 0);
  PROJECTILE_KINDS.forEach((k, i) => {
    const y = -5.25 + i * 1.5;
    every(1.6, () => shoot(k, -7, y, 0, 13), 0.1 + i * 0.05);
    label(k, -8.5, y - 1.0);
  });
  hud.textContent = 'projectiles';
} else if (Q.get('all') || Q.get('deaths') || Q.get('mats') || Q.get('pops')) {
  // grid cycle (presets: deaths / mats / pops)
  const names = [...FX_NAMES];
  const extra = [...HIT_KINDS.map((k) => 'hit:' + k), 'tele:circle', 'tele:ring', 'tele:cone', 'tele:line', 'loot:4'];
  const preset = Q.get('deaths') ? { list: DEATH_KINDS.map((k) => 'death_' + k), cols: 5, rows: 3, sp: 5.2 }
    : Q.get('mats') ? { list: MAT_KINDS.map((k) => 'hit:' + k), cols: 5, rows: 2, sp: 4.5 }
    : Q.get('pops') ? { list: ['pop:0', 'pop:1', 'pop:2', 'pop:3', 'pop:4', 'steps'], cols: 3, rows: 2, sp: 6 } : null;
  const list = Q.get('list') ? Q.get('list').split(',') : preset ? preset.list : names.concat(extra);
  const cols = +(Q.get('cols') ?? preset?.cols ?? 3), rows = +(Q.get('rows') ?? preset?.rows ?? 2), sp = +(Q.get('sp') ?? preset?.sp ?? 9);
  const per = cols * rows;
  let page = +(Q.get('page') ?? 0);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([(c - (cols - 1) / 2) * sp, (r - (rows - 1) / 2) * sp]);
  const runPage = () => {
    for (const l of labels) l.remove(); labels.length = 0;
    for (let i = 0; i < per; i++) {
      if (preset && page * per + i >= list.length) break;
      const name = list[(page * per + i) % list.length];
      const [cx, cy] = cells[i];
      label(name, cx, cy);
      if (name.startsWith('hit:')) { for (let k = 0; k < 4; k++) setTimeoutSim(k * 0.4, () => fx.hitSpark(cx, cy, 1.1, name.slice(4))); }
      else if (name.startsWith('tele:')) { const s = name.slice(5); fx.telegraph({ shape: s, x: cx - (s === 'line' || s === 'cone' ? 3 : 0), y: cy, r: s === 'cone' ? 5 : 3, a: 0, arc: Math.PI / 2, len: 6, w: 1.6, dur: 1.4 }); }
      else if (name.startsWith('loot:')) { const b = fx.lootBeam(cx, cy, +name.slice(5)); setTimeoutSim(2.5, () => b.remove()); }
      else if (name.startsWith('pop:')) fx.play('loot_pop', { x: cx, y: cy, rarity: +name.slice(4) });
      else if (name === 'steps') { for (let k = 0; k < 8; k++) setTimeoutSim(k * 0.3, () => fx.play('step_dust', { x: cx - 2 + k * 0.5, y: cy + (k % 2 ? 0.3 : -0.3) })); }
      else {
        const d = DEF[name] || {};
        const p = { ...d, x: cx + (d.x ?? 0) * 0.6, y: cy + (d.y ?? 0) };
        if (d.tx !== undefined) { p.tx = cx + d.tx * 0.6; p.ty = cy + d.ty; }
        if (name === 'quake' || name === 'b_buffet') { p.len = 6; p.r = 6; }
        if (name === 'warcry') p.r = 4.5;
        if (name === 'b_dust' || name === 'b_scream') p.r = 4.5;
        fx.play(name, p);
      }
    }
    hud.textContent = `page ${page} / ${Math.ceil(list.length / per)}`;
    page++;
    if (preset && page * per >= list.length) page = 0;
  };
  every(+(Q.get('period') ?? 3), runPage);
}

// simulated-time timeouts (work in manual mode too)
const simTimeouts = [];
function setTimeoutSim(t, fn) { simTimeouts.push({ t, fn }); }

let time = 0;
function step(dt) {
  time += dt;
  for (const t of tasks) { t.t += dt; if (t.t >= t.every) { t.t -= t.every; t.fn(); } }
  for (let i = simTimeouts.length - 1; i >= 0; i--) { simTimeouts[i].t -= dt; if (simTimeouts[i].t <= 0) { const f = simTimeouts[i].fn; simTimeouts.splice(i, 1); f(); } }
  fx.update(dt, time);
}
function render() {
  // camera shake
  const s = fx.shake;
  placeCamera(0, 0);
  if (s > 0) { camera.position.x += (Math.random() - 0.5) * s * 0.6; camera.position.y += (Math.random() - 0.5) * s * 0.6; camera.position.z += (Math.random() - 0.5) * s * 0.6; }
  if (Q.get('nobloom')) renderer.render(scene, camera); else composer.render();
}

if (Q.get('manual')) {
  window.__step = (sec) => {
    const n = Math.max(1, Math.round(sec * 60));
    for (let i = 0; i < n; i++) step(sec / n);
    render();
    renderer.getContext().finish();
    return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(fx.stats()))));
  };
  render();
  window.__ready = true;
} else {
  let last = performance.now(), frames = 0, acc = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t0 = performance.now();
    step(dt); render();
    frames++; acc += performance.now() - t0;
    if (frames % 30 === 0) { const st = fx.stats(); hud.dataset.stats = JSON.stringify(st); hud.title = `${(acc / 30).toFixed(1)}ms`; acc = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__ready = true;
}
