// Candlewick client entry: boot, main loop.
import * as THREE from 'three';
import { G, on, emit, nowMs, FLAG } from './state.js';
import { initRenderer, R, updateOcclusion, setCameraTarget, updateMood, updateLamps, updateWorldAnim, setMood, resize } from './render.js';
import { initOverlay, drawOverlay, OV } from './overlay.js';
import { E, initMyModel, initNpcs, updateEntities, updateDrops } from './entities.js';
import { initFx, updateFx, updateEntityFx, updateAmbient, processEvents, queueEventsImmediate, FX, resetFx, shake } from './fx.js';
import { initInput, updateInput, getMoveDir, IN } from './input.js';
import { Pred, stepInput, decayCorrection, renderServerTime, connect, send } from './net.js';
import { initUI, updateGuide, updateHud, showHud, updateDeadState, updateBigMap } from './ui.js';
import { showLogin } from './login.js';
import { Sound } from './audio.js';
import { ZONE } from '../shared/consts.js';
import { Film } from './film.js';

G.film = G.params.get('film') === '1';
G.lowfx = G.params.get('q') === 'low';
G.auto = G.params.get('auto') === '1';
G.norender = G.params.get('norender') === '1';
const LAG = parseInt(G.params.get('lag') || '0', 10);
G.lag = LAG;
window.__G = G; window.__snd = () => ({ ...Sound.getState(), dbg: Sound.debug ? Sound.debug() : null }); import('./overlay.js').then((m) => { window.__OV = m.OV; }); import('./entities.js').then((m) => { window.__E = m.E; }); window.__R = () => import('./render.js').then((m) => m.R); import('./input.js').then((m) => { window.__IN = m.IN; }); import('./net.js').then((m) => { window.__Pred = m.Pred; });

let ready = false;
function boot() {
  Sound.unlock();
  const gl = document.getElementById('gl'), ov = document.getElementById('ov');
  initRenderer(gl); initOverlay(ov); initFx(); initInput(document.getElementById('game')); initUI();
  const hudZoom = () => { const hz = Math.max(1, Math.min(1.5, innerHeight / 900)); document.getElementById('hud').style.zoom = hz; };
  hudZoom();
  window.addEventListener('resize', () => { resize(); hudZoom(); });
  window.addEventListener('keydown', () => Sound.unlock(), { once: false });
  if (LAG) installLag(LAG);
  ready = true; G.bootMs = Math.round(performance.now());
  on('welcome', () => {
    resetFx(); initMyModel(); initNpcs(); showHud(true);
    G.zone = 0; Pred.f = Math.PI / 2;
    setMood(ZONE.TOWN, true);
    Sound.music.setZone('town'); G.zone = 1;
    G.hasWelcome = true;
    if (G.film || G.auto) Film.onWelcome();
  });
  on('ch', (m) => { if (G.hasWelcome && m.level) { /* level change handled by events */ } });
  if (G.film) { Film.start(); }
  else showLogin();
  requestAnimationFrame(frame);
}
function installLag(ms) {
  const ws = WebSocket.prototype.send;
  let lastOut = 0, lastIn = 0;   // order-preserving delay line, like a real TCP connection
  WebSocket.prototype.send = function (d) { const due = Math.max(lastOut + 0.05, performance.now() + ms / 2 + Math.random() * 6); lastOut = due; setTimeout(() => ws.call(this, d), due - performance.now()); };
  const desc = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
  // delay incoming by wrapping addEventListener-less onmessage assignment
  Object.defineProperty(WebSocket.prototype, 'onmessage', { set(fn) { desc.set.call(this, fn ? (e) => { const due = Math.max(lastIn + 0.05, performance.now() + ms / 2 + Math.random() * 6); lastIn = due; setTimeout(() => fn(e), due - performance.now()); } : fn); }, get() { return desc.get.call(this); } });
}

let last = performance.now(), fpsT = 0, fpsN = 0, errT = 0;
const safe = (name, fn) => { try { fn(); } catch (e) { if (performance.now() - errT > 3000) { errT = performance.now(); console.error('frame step failed:', name, e); } } };
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  fpsT += dt; fpsN++; if (fpsT > 1) { G.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  G.time += dt;
  if (!G.joined || !E.my) {
    // idle backdrop: slow camera drift over the town
    updateWorldAnim(dt);
    R.camAz = Math.PI / 4;
    setCameraTarget(160 + Math.sin(now * 0.0001) * 8, 482 + Math.cos(now * 0.00013) * 5, dt);
    if (G.film && !G.joined) { /* film waits for join */ }
    R.composer.render();
    return;
  }
  const tA = performance.now();
  // fixed-step input at 20Hz
  Pred.acc += dt;
  let steps = 0;
  while (Pred.acc >= 0.05 && steps < 4) {
    Pred.acc -= 0.05; steps++;
    safe('input', () => { const dir = (G.film || G.auto) ? Film.moveDir() : getMoveDir(); stepInput(dir[0], dir[1]); });
  }
  if (Pred.acc > 0.2) Pred.acc = 0;
  const alpha = Math.min(1, Pred.acc / 0.05);
  decayCorrection(dt);
  safe('film/input', () => { if (G.film || G.auto) Film.update(dt, now); if (!G.film) updateInput(dt, now); });
  safe('events', () => { queueEventsImmediate(); processEvents(renderServerTime(now)); });
  safe('entities', () => { updateEntities(dt, now, alpha); updateDrops(dt, now); });
  const mx = E.my.rx, my = E.my.ry;
  // footsteps
  if (E.my.speed > 1.2 && !(G.me.fl & FLAG.DEAD)) { G.stepT = (G.stepT || 0) - dt * (E.my.speed / 6.4); if (G.stepT <= 0) { G.stepT = 0.36; Sound.sfx(G.zone === 1 || G.zone === 4 || G.zone === 5 ? 'footstep_stone' : G.zone === 3 ? 'footstep_water' : 'footstep_grass', { vol: 0.32 }); } } else G.stepT = 0.05;
  setCameraTarget(mx, my, dt + Math.min(0, FX.shakeBoost));
  R.camera.updateMatrixWorld(); updateOcclusion(mx, my);
  Sound.setListener(mx, my);
  safe('world fx', () => { updateMood(dt); updateLamps(dt); updateWorldAnim(dt); updateFx(dt); updateEntityFx(dt); updateAmbient(dt, mx, my, G.zone); });
  // post-fx / audio coupling
  const hpf = G.me.hp / G.me.maxHp;
  const low = Math.max(0, Math.min(1, (0.35 - hpf) / 0.35)) * (G.me.fl & FLAG.DEAD ? 0 : 1);
  const gp = R.gradePass.uniforms;
  gp.uRed.value += (low - gp.uRed.value) * Math.min(1, dt * 4);
  gp.uFlash.value = Math.max(0, gp.uFlash.value - dt * 1.8); if (gp.uFlash.value <= 0) gp.uFlashCol.value.set(1, 0.2, 0.1);
  const dark = G.zone === ZONE.LAIR && G.boss.phase >= 2 ? 1 : 0; gp.uDark.value += (dark - gp.uDark.value) * Math.min(1, dt * 2);
  if ((G.tick = (G.tick || 0) + 1) % 6 === 0) {
    Sound.setLowHealth(low);
    let near = 0; for (const e of G.ents.values()) if (e.k === 'm' && e.st !== 7 && e.st !== 10 && Math.hypot(e.x - G.me.x, e.y - G.me.y) < 16 && (e.hp < e.mh || e.st === 2 || e.st === 3)) near++;
    const recent = nowMs() - Math.max(G.lastHitAt || 0, FX.flashT || 0) < 5000;
    const inten = Math.min(1, (recent ? 0.35 : 0) + near * 0.1);
    Sound.music.setIntensity(inten);
    Sound.setBossMode(G.zone === ZONE.LAIR && [...G.ents.values()].some((e) => e.d === 'orvane' && Math.hypot(e.x - G.me.x, e.y - G.me.y) < 40 && e.hp < e.mh));
  }
  updateDeadState();
  const tB = performance.now();
  safe('hud', () => { updateHud(dt, now); if ((G.tick % 20) === 0) updateGuide(); });
  const tC = performance.now();
  if (!G.norender) R.composer.render();
  const tD = performance.now();
  safe('overlay', () => drawOverlay(now));
  if (G.frameHook) G.frameHook(now);
  const tE = performance.now();
  const pf = (G.prof ||= { n: 0, upd: 0, hud: 0, ren: 0, ov: 0 }); pf.n++; pf.upd += tB - tA; pf.hud += tC - tB; pf.ren += tD - tC; pf.ov += tE - tD;
  if (OV.interactables) { /* reserved */ }
  if ((G.tick % 15) === 0) updateBigMap();
}
boot();
