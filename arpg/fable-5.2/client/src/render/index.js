// Lasthearth world renderer (three.js). Contract: see PROTOCOL.md "Module entry points".
import * as THREE from 'three';
import { ST } from '../../../shared/defs.js';
import { buildTerrain } from './terrain.js';
import { buildProps } from './props.js';
import { initLights } from './lights.js';
import { initPost } from './post.js';
import { initActors } from './actors.js';
import { initFx } from './fx.js';
import { initOverlay } from './overlay.js';

const FOV = 30, PITCH = (51 * Math.PI) / 180, YAW = Math.PI / 4, DIST = 37;

// per-zone mood. Colours are sRGB hex; values are blended as the camera crosses zones.
const LOOK = [
  { fog: 0x0c0b12, near: 46, far: 120, sky: 0x8094cc, gnd: 0x3c2c22, hemi: 0.62, moonC: 0x9db8ff, moon: 1.25, tint: [1.05, 1.0, 0.95], bloom: 0.58, amb: 0 },
  { fog: 0x16151c, near: 44, far: 112, sky: 0x8f9ecf, gnd: 0x3e372a, hemi: 0.72, moonC: 0xaec0ff, moon: 1.55, tint: [1.03, 1.0, 0.96], bloom: 0.5, amb: 1 },
  { fog: 0x0c2420, near: 36, far: 92, sky: 0x62b8a4, gnd: 0x1d2c24, hemi: 0.66, moonC: 0x86e0c8, moon: 1.15, tint: [0.93, 1.04, 1.0], bloom: 0.6, amb: 2 },
  { fog: 0x10152a, near: 44, far: 110, sky: 0x9cb0f0, gnd: 0x2c2e3e, hemi: 0.74, moonC: 0xc4d4ff, moon: 1.7, tint: [0.94, 0.99, 1.08], bloom: 0.52, amb: 3 },
  { fog: 0x0b080b, near: 46, far: 118, sky: 0x8088aa, gnd: 0x241c20, hemi: 0.62, moonC: 0xb4bce6, moon: 1.3, tint: [1.02, 0.98, 0.98], bloom: 0.55, amb: 4 },
];

let S = null; // renderer state
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _c1 = new THREE.Color(), _c2 = new THREE.Color();

export function initRender(canvas, G) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass does tone mapping + gamma itself
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LOOK[0].fog);
  scene.fog = new THREE.Fog(LOOK[0].fog, LOOK[0].near, LOOK[0].far);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 4, 400);

  const world = G.world;
  const terrain = buildTerrain(scene, world);
  const props = buildProps(scene, world);
  const lights = initLights(scene, world);
  const post = initPost(renderer, scene, camera);

  const hearth = world.pois.hearth;
  S = {
    G, canvas, renderer, scene, camera, world, terrain, props, lights, post,
    time: 0, w: 1, h: 1, pr: 1,
    tx: hearth.x, tz: hearth.y, hasTarget: false,
    look: { fog: new THREE.Color(LOOK[0].fog), near: LOOK[0].near, far: LOOK[0].far, sky: new THREE.Color(LOOK[0].sky), gnd: new THREE.Color(LOOK[0].gnd), hemi: LOOK[0].hemi, moonC: new THREE.Color(LOOK[0].moonC), moon: LOOK[0].moon, tint: [...LOOK[0].tint], bloom: LOOK[0].bloom },
    zone: 0, trauma: 0, eclipse: 0, eclipseTarget: 0, sunrise: 0, sunriseT: -1, flash: 0, flashC: [1, 1, 1],
    shake(a) { S.trauma = Math.min(1, S.trauma + a); },
    screenFlash(r, g, b, a) { S.flash = Math.max(S.flash, a); S.flashC = [r, g, b]; },
    lanterns: [],
  };
  S.fx = initFx(S);
  S.actors = initActors(S);
  S.overlay = initOverlay(S);

  G.on('ev', (ev) => {
    try {
      if (ev[0] === 'boss') {
        if (ev[1] === 'eclipse') S.eclipseTarget = 1;
        else if (ev[1] === 'eclipse_end' || ev[1] === 'reset') S.eclipseTarget = 0;
        else if (ev[1] === 'dead') { S.eclipseTarget = 0; S.sunriseT = S.time; S.shake(0.8); }
        else if (ev[1] === 'phase') S.shake(0.5);
      }
      S.actors.onEvent(ev); S.fx.onEvent(ev); S.overlay.onEvent(ev);
    } catch (e) { console.error('render ev', ev && ev[0], e); }
  });
  G.on('add', (e) => { try { S.actors.add(e); } catch (err) { console.error('render add', err); } });
  G.on('remove', (e) => { try { S.actors.remove(e); } catch (err) { console.error('render remove', err); } });
  G.on('localcast', (id, dir, tx, ty, lock) => { try { S.actors.onLocalCast(id, dir, tx, ty, lock); S.fx.onLocalCast(id, dir, tx, ty, lock); } catch (err) { console.error('render localcast', err); } });
  for (const e of G.entities.values()) { try { S.actors.add(e); } catch (err) { console.error(err); } }

  resize();
  window.addEventListener('resize', resize);
  window.__lhRender = S; // debug handle (scene / renderer.info) for tests
  return S;
}

export function resize() {
  if (!S) return;
  const w = S.canvas.clientWidth || window.innerWidth, h = S.canvas.clientHeight || window.innerHeight;
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  S.w = w; S.h = h; S.pr = pr;
  S.renderer.setPixelRatio(pr); S.renderer.setSize(w, h, false);
  S.post.setSize(w, h, pr);
  S.camera.aspect = w / h; S.camera.updateProjectionMatrix();
  S.overlay.resize(w, h);
}

function lerpLook(dt) {
  const L = LOOK[S.zone] || LOOK[0], k = 1 - Math.exp(-dt * 1.4), lk = S.look;
  lk.fog.lerp(_c1.set(L.fog), k); lk.sky.lerp(_c1.set(L.sky), k); lk.gnd.lerp(_c1.set(L.gnd), k); lk.moonC.lerp(_c1.set(L.moonC), k);
  lk.near += (L.near - lk.near) * k; lk.far += (L.far - lk.far) * k; lk.hemi += (L.hemi - lk.hemi) * k; lk.moon += (L.moon - lk.moon) * k; lk.bloom += (L.bloom - lk.bloom) * k;
  for (let i = 0; i < 3; i++) lk.tint[i] += (L.tint[i] - lk.tint[i]) * k;
}

export function renderFrame(dt) {
  if (!S) return;
  dt = Math.min(0.1, Math.max(0, dt || 0.016));
  const G = S.G; S.time += dt; const time = S.time;
  const cam = G.cam || {};
  const me = G.me;
  // ---- camera target ----
  let yaw = YAW + (cam.yaw || 0), zoom = cam.zoom || 1, gx, gz;
  if (me) {
    gx = me.x + (cam.lookX || 0); gz = me.y + (cam.lookY || 0);
    if (!S.hasTarget || Math.hypot(gx - S.tx, gz - S.tz) > 25) { S.tx = gx; S.tz = gz; S.hasTarget = true; }
  } else {
    const h = S.world.pois.hearth; gx = h.x; gz = h.y - 4; yaw = YAW + time * 0.05; zoom = 0.82; S.hasTarget = false;
  }
  const kf = 1 - Math.exp(-dt * 12);
  S.tx += (gx - S.tx) * kf; S.tz += (gz - S.tz) * kf;
  S.zone = S.world.zoneAt(S.tx, S.tz);
  lerpLook(dt);

  // ---- boss drama ----
  S.eclipse += (S.eclipseTarget - S.eclipse) * (1 - Math.exp(-dt * 1.8));
  let sun = 0;
  if (S.sunriseT >= 0) { const t = time - S.sunriseT; sun = t < 1.5 ? t / 1.5 : t < 5.5 ? 1 : Math.max(0, 1 - (t - 5.5) / 3); if (t > 8.5) S.sunriseT = -1; }
  S.sunrise = sun;
  const dark = S.eclipse * 0.93, lk = S.look;
  const sc = S.scene;
  _c1.copy(lk.fog).multiplyScalar(1 - dark); if (sun > 0) _c1.lerp(_c2.set(0x4a3420), sun * 0.6);
  sc.fog.color.copy(_c1); sc.background.copy(_c1); sc.fog.near = lk.near / Math.min(1.2, zoom) + 0; sc.fog.far = lk.far / Math.min(1.1, zoom);
  const Lg = S.lights;
  Lg.hemi.color.copy(lk.sky); Lg.hemi.groundColor.copy(lk.gnd); Lg.hemi.intensity = lk.hemi * (1 - dark) + sun * 0.5;
  if (sun > 0) Lg.hemi.color.lerp(_c2.set(0xffd9a0), sun * 0.65);
  Lg.moon.color.copy(lk.moonC); Lg.moon.intensity = lk.moon * (1 - dark) * (1 - sun * 0.3);
  Lg.sun.intensity = sun * 2.8;
  Lg.rim.intensity = 0.75 * (1 - dark);

  // ---- camera ----
  S.trauma = Math.max(0, S.trauma - dt * 1.6);
  const shakeOn = !G.settings || G.settings.shake !== false;
  const sh = shakeOn ? (S.trauma * S.trauma * 0.9 + (cam.shake || 0)) : 0;
  const d = DIST / zoom;
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  const cx = S.tx + Math.sin(yaw) * cp * d, cz = S.tz + Math.cos(yaw) * cp * d, cy = sp * d + 1.0;
  const sxo = sh ? Math.sin(time * 71.3) * sh : 0, syo = sh ? Math.sin(time * 87.7 + 1.3) * sh : 0, szo = sh ? Math.sin(time * 59.1 + 2.1) * sh : 0;
  S.camera.position.set(cx + sxo, cy + syo, cz + szo);
  S.camera.lookAt(S.tx + sxo * 0.6, 1.0 + syo * 0.6, S.tz + szo * 0.6);
  S.camera.updateMatrixWorld();

  // ---- world ----
  S.lanterns.length = 0;
  try { S.actors.update(dt, time); } catch (e) { if (!S.errA) { S.errA = 1; console.error('actors.update', e); } }
  try { S.fx.update(dt, time); } catch (e) { if (!S.errF) { S.errF = 1; console.error('fx.update', e); } }
  S.terrain.update(time);
  const pxScale = (S.h * S.pr) / (2 * Math.tan((FOV * Math.PI) / 360));
  S.pxScale = pxScale;
  S.props.update(time, pxScale, me ? me.x : S.tx, me ? me.y : S.tz);
  Lg.update(dt, time, S.tx, S.tz, S.lanterns, 1 - dark * 0.9);

  // ---- post ----
  const gu = S.post.grade.uniforms;
  gu.tint.value.set(lk.tint[0] + sun * 0.12, lk.tint[1] + sun * 0.05, lk.tint[2] - sun * 0.08);
  gu.exposure.value = 1.0 + sun * 0.08 - S.eclipse * 0.3; gu.dark.value = dark;
  S.flash = Math.max(0, S.flash - dt * 2.5);
  gu.flash.value.set(S.flashC[0] * S.flash, S.flashC[1] * S.flash, S.flashC[2] * S.flash);
  S.post.bloom.strength = lk.bloom + S.eclipse * 0.2 + sun * 0.1;
  S.post.render(dt, time);
  try { S.overlay.draw(dt, time); } catch (e) { if (!S.errO) { S.errO = 1; console.error('overlay.draw', e); } }
}

export function screenToWorld(sx, sy) {
  if (!S) return { x: 0, y: 0 };
  const cam = S.camera;
  _v.set((sx / S.w) * 2 - 1, -(sy / S.h) * 2 + 1, 0.5).unproject(cam);
  _v.sub(cam.position);
  const t = _v.y < -1e-6 ? -cam.position.y / _v.y : 0;
  return { x: cam.position.x + _v.x * t, y: cam.position.z + _v.z * t };
}

const _w2s = { x: 0, y: 0, on: false };
export function worldToScreen(x, y, h = 0, out) {
  const o = out || { x: 0, y: 0, on: false };
  if (!S) return o;
  _v2.set(x, h, y).project(S.camera);
  o.x = (_v2.x * 0.5 + 0.5) * S.w; o.y = (-_v2.y * 0.5 + 0.5) * S.h;
  o.on = _v2.z < 1 && _v2.x > -1.15 && _v2.x < 1.15 && _v2.y > -1.2 && _v2.y < 1.2;
  return o;
}

const _a = { x: 0, y: 0, on: false }, _b = { x: 0, y: 0, on: false };
export function pickEntity(sx, sy) {
  if (!S) return 0;
  const G = S.G; let best = 0, bestScore = 1e9;
  for (const e of G.entities.values()) {
    if (e.id === G.myId) continue;
    const dead = e.dead || (e.st & ST.DEAD);
    if (e.k === 'm' && dead) continue;
    let h = 1.9, bonus = 0, minR = 16;
    if (e.k === 'm') { h = S.actors.heightOf(e); bonus = 26; minR = 20; }
    else if (e.k === 'l') { h = 0.5; bonus = 12; minR = 26; }
    else if (e.k === 'n') { bonus = 8; minR = 22; }
    else if (e.k === 'o') { h = 1.6; minR = 20; }
    else if (e.k === 'p') { bonus = dead ? 10 : 0; if (dead) h = 0.6; }
    worldToScreen(e.x, e.y, 0, _a); if (!_a.on) continue;
    worldToScreen(e.x, e.y, h, _b);
    const len = Math.max(1, _a.y - _b.y), rad = Math.max(minR, len * 0.38);
    // distance from the cursor to the segment feet->head
    let t = ((sx - _a.x) * (_b.x - _a.x) + (sy - _a.y) * (_b.y - _a.y)) / ((_b.x - _a.x) ** 2 + (_b.y - _a.y) ** 2 || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dd = Math.hypot(sx - (_a.x + (_b.x - _a.x) * t), sy - (_a.y + (_b.y - _a.y) * t));
    if (dd > rad) continue;
    const score = dd - bonus;
    if (score < bestScore) { bestScore = score; best = e.id; }
  }
  return best;
}

export function getRenderState() { return S; }
