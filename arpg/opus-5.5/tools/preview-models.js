// Preview lineup for client/render/models.js
// Build: npx esbuild tools/preview-models.js --bundle --format=esm --outfile=/tmp/models-preview/app.js
// URL params:
//   rows=players,monsters,npcs,boss   which rows to show (default all but boss shown at back)
//   action=attack  every=1.5          play action on loop (die: once)
//   moving=1 speed=3                  walk/run
//   t=2.3                             simulate deterministically to time t and render a still frame
//   cam=game|close|front|top  focus=<index or kind>  dist=  elev=  yaw=   camera
//   rot=0.6                           rotate every model (radians)
//   hidden=1  dead=1  bloom=0  shadows=1  flash=1
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createCharacter, createMonster, createNpc, createSentinel } from '../client/render/models.js';

const Q = new URLSearchParams(location.search);
const num = (k, d) => (Q.has(k) ? parseFloat(Q.get(k)) : d);
const W = innerWidth, H = innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = num('exposure', 1.0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (Q.get('shadows') === '1') { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d17);
scene.fog = new THREE.Fog(0x0b0d17, 22, 60);
scene.add(new THREE.AmbientLight(0x9aa4c8, 0.25 * num('amb', 1)));
scene.add(new THREE.HemisphereLight(0x5a6890, 0x1a1410, 0.35));
const moon = new THREE.DirectionalLight(0xa8b8e8, 0.7);
moon.position.set(-12, 20, 8);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
scene.add(moon);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: 0x2b2a2e, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// faint tile grid
const grid = new THREE.GridHelper(120, 120, 0x3a3a44, 0x303038);
grid.position.y = 0.005;
scene.add(grid);

const R = (base, rarity = 0, tier = 0) => ({ base, rarity, tier });
const players = [
  ['warden', { cls: 'warden' }],
  ['warden common', { cls: 'warden', weapon: R('sword'), offhand: R('shield'), helm: R('helm'), chest: R('mail'), gloves: R('gloves'), boots: R('boots') }],
  ['warden rare', { cls: 'warden', weapon: R('mace', 2, 1), offhand: R('shield', 1, 1), helm: R('greathelm', 2, 1), chest: R('plate', 2, 1), gloves: R('gauntlets', 1, 1), boots: R('greaves', 2, 1) }],
  ['warden wickforged', { cls: 'warden', weapon: R('axe', 4, 2), offhand: R('shield', 3, 2), helm: R('greathelm', 3, 2), chest: R('plate', 4, 2), gloves: R('gauntlets', 2, 2), boots: R('greaves', 3, 2) }],
  ['stalker', { cls: 'stalker' }],
  ['stalker common', { cls: 'stalker', weapon: R('bow'), offhand: R('quiver'), helm: R('hood'), chest: R('leather'), gloves: R('gloves'), boots: R('boots') }],
  ['stalker rare', { cls: 'stalker', weapon: R('bow', 2, 1), offhand: R('quiver', 1, 1), helm: R('cap', 1, 1), chest: R('mail', 2, 1), gloves: R('gloves', 1, 1), boots: R('boots', 2, 1) }],
  ['stalker wickforged', { cls: 'stalker', weapon: R('crossbow', 4, 2), offhand: R('quiver', 3, 2), helm: R('hood', 2, 2), chest: R('leather', 3, 2), gloves: R('gloves', 1, 1), boots: R('boots', 4, 2) }],
  ['lampwright', { cls: 'lampwright' }],
  ['lampwright common', { cls: 'lampwright', weapon: R('staff'), offhand: R('orb'), chest: R('robe'), boots: R('boots') }],
  ['lampwright rare', { cls: 'lampwright', weapon: R('wand', 3, 1), offhand: R('orb', 2, 1), helm: R('hood', 1, 1), chest: R('robe', 3, 1), gloves: R('gloves', 1, 0), boots: R('boots', 1, 1) }],
  ['lampwright wickforged', { cls: 'lampwright', weapon: R('staff', 4, 2), offhand: R('orb', 3, 2), helm: R('circlet', 2, 2), chest: R('robe', 4, 2), gloves: R('gloves', 2, 1), boots: R('greaves', 1, 1) }],
];
const monsterKinds = ['husk', 'crow', 'strawman', 'harvester', 'bloater', 'wisp', 'hag', 'lurker', 'imp', 'golem', 'knight', 'cocoon', 'moth'];
const npcKinds = ['elder', 'merchant', 'smith', 'curio', 'guard'];

const rowsSel = (Q.get('rows') || 'players,monsters,npcs,boss').split(',');
const entries = [];
const SOLO = Q.get('solo');
const FRAMES = num('frames', 0);
function makeByName(name) {
  const p = players.find(([n]) => n === name);
  if (p) return createCharacter(p[1]);
  const leader = name.endsWith(' leader');
  const k = name.replace(' leader', '');
  if (npcKinds.includes(k)) return createNpc(k);
  if (k === 'sentinel') return createSentinel();
  const c = createMonster(k, { seed: num('seed', 1), leader });
  if (leader) c.root.scale.setScalar(1.3);
  return c;
}
function place(name, ch, x, z) {
  ch.root.position.set(x, 0, z);
  ch.root.rotation.y = num('rot', 0);
  scene.add(ch.root);
  entries.push({ name, ch, x, z });
}
let z = 0;
if (Q.has('pick')) {
  const names = Q.get('pick').split(',');
  const sp = num('spacing', 2.2);
  names.forEach((nm, i) => place(nm, makeByName(nm), (i - (names.length - 1) / 2) * sp, 0));
  rowsSel.length = 0;
  window.__pickMode = true;
}
if (SOLO) {
  const n = Math.max(1, FRAMES || 1);
  const probe = makeByName(SOLO);
  const sp = num('spacing', Math.max(1.6, probe.radius * 2.6));
  for (let i = 0; i < n; i++) {
    const ch = i === 0 ? probe : makeByName(SOLO);
    place(SOLO + (n > 1 ? ' #' + i : ''), ch, (i - (n - 1) / 2) * sp, 0);
    entries[entries.length - 1].frac = n > 1 ? i / (n - 1) : 0;
  }
  rowsSel.length = 0;
}
if (rowsSel.includes('players')) {
  players.forEach(([n, app], i) => place(n, createCharacter(app), (i - (players.length - 1) / 2) * 2.1, z));
  z -= 4;
}
if (rowsSel.includes('monsters')) {
  let x = -13;
  for (const k of monsterKinds) {
    const big = k === 'harvester' || k === 'golem';
    if (big) x += 0.6;
    place(k, createMonster(k, { seed: 1 }), x, z);
    x += big ? 2.8 : 2.1;
  }
  z -= 4;
  if (Q.get('leaders') !== '0') {
    let x2 = -13;
    for (const k of monsterKinds) {
      const big = k === 'harvester' || k === 'golem';
      if (big) x2 += 0.6;
      const ch = createMonster(k, { seed: 7, leader: true });
      ch.root.scale.setScalar(1.3);
      place(k + ' leader', ch, x2, z);
      x2 += big ? 2.8 : 2.1;
    }
    z -= 4.5;
  }
}
if (rowsSel.includes('npcs')) {
  npcKinds.forEach((k, i) => place(k, createNpc(k), -6 + i * 2.2, z));
  place('sentinel', createSentinel(), -6 + 5 * 2.2 + 0.5, z);
  z -= 5;
}
if (rowsSel.includes('boss')) {
  place('matriarch', createMonster('matriarch', { seed: 1 }), 0, z - 4);
}

// lights along rows
const lightZs = [...new Set(entries.map((e) => e.z))];
for (const lz of lightZs) {
  for (let lx = -12; lx <= 12; lx += 6) {
    const L = new THREE.PointLight(0xffb347, 16 * num('warm', 1), 14, 1.6);
    L.position.set(lx, 2.6, lz + 1.4);
    scene.add(L);
  }
}

// camera
const camera = new THREE.PerspectiveCamera(num('fov', 35), W / H, 0.1, 200);
let focus = new THREE.Vector3(num('cx', 0), num('cy', 0.8), num('cz', window.__pickMode ? 0 : z / 2 + 2));
let dist = num('dist', 25), elev = num('elev', 55) * Math.PI / 180, yaw = num('yaw', 0) * Math.PI / 180;
const camMode = Q.get('cam') || 'game';
if (SOLO && !Q.has('focus')) {
  const e = entries[0];
  focus.set(0, e.ch.height * 0.5, 0);
  if (!Q.has('dist')) dist = Math.max(4.5, e.ch.height * 2.4) * (FRAMES > 1 ? Math.max(1, FRAMES * 0.42) : 1);
  if (!Q.has('elev')) elev = 30 * Math.PI / 180;
}
if (Q.has('focus')) {
  const f = Q.get('focus');
  const e = /^\d+$/.test(f) ? entries[+f] : entries.find((en) => en.name === f) || entries.find((en) => en.name.startsWith(f));
  if (e) {
    focus.set(e.x, e.ch.height * 0.55, e.z);
    if (!Q.has('dist')) dist = Math.max(4, e.ch.height * 2.6);
    if (!Q.has('elev')) elev = (camMode === 'game' ? 55 : 25) * Math.PI / 180;
  }
}
if (camMode === 'front') elev = num('elev', 8) * Math.PI / 180;
if (camMode === 'top') elev = num('elev', 85) * Math.PI / 180;
camera.position.set(focus.x + Math.sin(yaw) * Math.cos(elev) * dist, focus.y + Math.sin(elev) * dist, focus.z + Math.cos(yaw) * Math.cos(elev) * dist);
camera.lookAt(focus);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
if (Q.get('bloom') !== '0') composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.45, 0.82));
composer.addPass(new OutputPass());

// labels
if (Q.get('labels') !== '0') {
  const lab = document.createElement('div');
  lab.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;font:11px sans-serif;color:#cfd6ee';
  document.body.appendChild(lab);
  const v = new THREE.Vector3();
  for (const e of entries) {
    v.set(e.x, 0, e.z + 0.9).project(camera);
    if (v.z > 1) continue;
    const d = document.createElement('div');
    d.textContent = e.name;
    d.style.cssText = `position:absolute;left:${((v.x + 1) / 2) * W}px;top:${((1 - v.y) / 2) * H}px;transform:translate(-50%,0);white-space:nowrap;text-shadow:0 0 3px #000`;
    lab.appendChild(d);
  }
}

const action = Q.get('action');
const DEFAULT_D = { attack: 0.5, attack2: 0.55, shoot: 0.6, cast: 0.6, channel: 1.5, slam: 0.8, spin: 1.2, roll: 0.5, leap: 0.7, hit: 0.3, die: 1.0, special: 1.0, spawn: 1.0, emote: 1.4 };
const every = num('every', 1.5);
const dur = Q.has('dur') ? num('dur', 0) : undefined;
const state = { moving: Q.get('moving') === '1', speed: num('speed', 3), time: 0 };
if (Q.get('dead') === '1') entries.forEach((e) => e.ch.setDead(true));
if (Q.get('hidden') === '1') entries.forEach((e) => e.ch.setHidden(true));
let simT = 0, nextAct = num('delay', 0.3), errors = 0;
function step(dt) {
  simT += dt;
  state.time = simT;
  if (action && FRAMES > 1) {
    const D = dur || DEFAULT_D[action] || 0.6;
    const T = num('t', 2);
    for (const e of entries) {
      const at = T - e.frac * D * 0.98 - 1e-4;
      if (!e.played && simT >= at) { e.ch.play(action, dur); e.played = true; }
    }
  } else if (action && simT >= nextAct) {
    for (const e of entries) e.ch.play(action, dur);
    if (Q.get('flash') === '1') for (const e of entries) e.ch.flash(0xffffff);
    nextAct = action === 'die' ? 1e9 : nextAct + every;
  }
  for (const e of entries) {
    try { e.ch.update(dt, state); } catch (err) { if (errors++ < 5) console.error(e.name, err.stack); }
  }
}
window.__entries = entries;
if (Q.has('t')) {
  const T = num('t', 1);
  const dt = 1 / 60;
  while (simT < T - 1e-6) step(Math.min(dt, T - simT));
  composer.render();
  let tris = 0, meshes = 0;
  for (const e of entries) { let m = 0, t = 0; e.ch.root.traverse((o) => { if (o.isMesh || o.isSprite) { m++; const g = o.geometry; t += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } }); e.meshes = m; e.tris = t; meshes += m; tris += t; }
  console.warn('stats', JSON.stringify(entries.map((e) => [e.name, e.meshes, Math.round(e.tris)])));
  document.title = 'done';
} else {
  let last = performance.now();
  (function loop() {
    const now = performance.now();
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    composer.render();
    requestAnimationFrame(loop);
  })();
}
