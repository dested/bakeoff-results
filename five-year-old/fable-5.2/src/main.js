import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadModels, models, part, toyMaterial, mood } from './world/toy.js';
import { Env } from './world/env.js';
import { Fx } from './world/fx.js';
import { Game } from './game.js';
import { GameAudio } from './audio/index.js';
import { loadSave } from './save.js';
import { monkey } from './monkey.js';
import { Film } from './film.js';
import { GrownUps } from './parent.js';
import { clamp, damp, smooth, lerp } from './util.js';

const qs = new URLSearchParams(location.search), film = qs.get('film') === '1';
const canvas = document.getElementById('c');

function pickQuality() {
  const ua = navigator.userAgent, pad = /iPad|iPhone|Android/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1); const forced = qs.get('q');
  const low = forced ? forced === 'low' : pad; const small = Math.min(innerWidth, innerHeight) < 500;
  return low ? { low: true, grass: small ? 9000 : 15000, grassSize: 1.5, grassTall: 1.12, shadow: 1024, dpr: Math.min(devicePixelRatio, small ? 2 : 1.75), bloom: true, msaa: 4 } : { low: false, grass: 56000, grassSize: 1.0, grassTall: 1.0, shadow: 2048, dpr: Math.min(devicePixelRatio, 2), bloom: true, msaa: 4 };
}

async function boot() {
  const q = pickQuality(); for (const k of ['msaa', 'grass', 'shadow', 'dpr']) if (qs.has(k)) q[k] = +qs.get(k); if (qs.get('bloom') === '0') q.bloom = false;
  const r = new THREE.WebGLRenderer({ canvas, antialias: !q.bloom, powerPreference: 'high-performance', alpha: false });
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(q.dpr);
  await loadModels(q.low ? './models-lo.bin' : './models.bin'); const save = loadSave(film); const env = new Env(r, q), fx = new Fx(env.scene, q), audio = new GameAudio();
  audio.setVolume(save.vol); audio.setMusicVolume(save.mus);
  const game = new Game({ env, fx, audio, quality: q, save }); game.layout(innerWidth, innerHeight);
  for (const t of game.things) t.build(env.scene); game.flowers.build(env.scene); game.start(); if (film) audio.unlock();

  // the hand that shows her what she could press
  const hand = new THREE.Group(); if (models.ghost_hand) { const h = part('ghost_hand', { rim: 1.5, rough: 0.5, shadow: false }); h.material.depthTest = false; h.material.transparent = true; h.renderOrder = 60; hand.add(h); hand.h = h; } hand.visible = false; env.scene.add(hand); let handA = 0;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false, opacity: 0 })); ring.renderOrder = 59; env.scene.add(ring);

  const view = game.cam.clone(); let comp, bloom, grade;
  const makePost = () => {
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: q.msaa }); comp = new EffectComposer(r, rt); comp.setPixelRatio(r.getPixelRatio()); comp.addPass(new RenderPass(env.scene, view)); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.75, 0.92); comp.addPass(bloom); comp.addPass(new OutputPass());
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, flash: { value: 0 }, vig: { value: 0.2 }, warm: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D tDiffuse; uniform float flash,vig; uniform vec3 warm; void main(){ vec3 c=texture2D(tDiffuse,v).rgb; vec2 q=v-.5; float d=dot(q,q); c=mix(c,c*c*(3.-2.*c),.18); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c*=1.-vig*smoothstep(.16,.62,d)*vec3(.9,1.1,.75); c+=flash*vec3(1.,.9,.6)*.5; gl_FragColor=vec4(c,1.); }' }); comp.addPass(grade);
  };
  if (q.bloom) makePost();
  const size = () => { const w = innerWidth, h = innerHeight; r.setSize(w, h, false); comp?.setSize(w, h); game.layout(w, h); view.fov = game.cam.fov; view.aspect = game.cam.aspect; view.position.copy(game.cam.position); view.quaternion.copy(game.cam.quaternion); view.updateProjectionMatrix(); fx.snowU.px.value = h * r.getPixelRatio(); };
  addEventListener('resize', size); size();

  // ── fingers ─────────────────────────────────────────────────────
  const grown = new GrownUps(game, audio, save); const opt = { passive: false };
  const on = (t, fn) => canvas.addEventListener(t, (e) => { e.preventDefault(); fn(e); }, opt); const ev = (fn) => (e) => { for (const c of (e.getCoalescedEvents?.().length ? [e] : [e])) fn(c); };
  on('pointerdown', (e) => { audio.unlock(); if (e.button > 0) return; try { canvas.setPointerCapture(e.pointerId); } catch { } grown.down(e); game.touch(e.pointerId, ...game.fromLens(e.clientX, e.clientY)); });
  on('pointermove', ev((e) => { if (game.ptrs.has(e.pointerId)) game.move(e.pointerId, ...game.fromLens(e.clientX, e.clientY)); else if (e.pointerType === 'mouse') { } grown.move(e); }));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(t, (e) => { if (t === 'pointerup') audio.unlock(); grown.up(e); game.lift(e.pointerId); });
  for (const t of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart']) document.addEventListener(t, (e) => { if (!e.target.closest?.('#grown')) e.preventDefault(); }, opt);
  for (const t of ['touchend', 'click', 'keydown']) document.addEventListener(t, () => audio.unlock(), { capture: true, passive: true }); // iPad only allows sound from some of these
  addEventListener('blur', () => game.liftAll()); document.addEventListener('visibilitychange', () => { if (document.hidden) game.liftAll(); last = performance.now(); });

  const director = film ? new Film(game, audio) : null; if (film) { const id = setInterval(() => audio.running ? clearInterval(id) : audio.unlock(), 400); }
  // ── the loop ────────────────────────────────────────────────────
  let last = performance.now(), acc = 0, slow = 0, T = 0, running = true, sway = 0; const STEP = 1 / 60;
  const pose = (dt) => {
    T += dt; env.update(dt); env.setTime(game.tod); const s = game.snowT; mood.uSnow.value = damp(mood.uSnow.value, s > 0 ? 1 : 0, 0.9, dt); fx.snowU.a.value = damp(fx.snowU.a.value, s > 3 ? 1 : 0, 1.2, dt);
    let i = 0; for (const u of game.herd) if (i < 8) { const b = u.y < 1 ? 1 : 0; env.pushers[i++].set(u.x, u.z, (0.75 + u.puff.x * 0.4) * u.s, b * (u.asleep ? 0.9 : 0.75)); } for (const p of game.ptrs.values()) if (i < 10 && p.ground) { const g = game.onGround(p.sx, p.sy); if (g) env.pushers[i++].set(g[0], g[2], 0.9, 0.8); } while (i < 10) env.pushers[i++].set(0, 0, 0.001, 0);
    for (const t of game.things) t.draw(dt, T); for (const u of game.herd) u.draw(dt, T); for (const f of game.foods) f.draw(dt, T); for (const d of game.ducks) d.draw(dt, T); for (const f of game.flies) f.draw(dt, T); game.flowers.draw(dt, T); game.birdsView.draw(dt, T);
    for (const b of game.bubbles) if (b.item) { if (!b.mesh) { b.mesh = part(b.item.n, { shadow: false }); const bb = b.mesh.geometry.boundingSphere; b.ms = 0.62 / bb.radius; b.mc = bb.center; env.scene.add(b.mesh); } const k = b.r * b.ms; b.mesh.scale.setScalar(k); b.mesh.rotation.set(0.1, Math.sin(T * 0.9 + b.seed) * 0.7, Math.sin(T * 1.3 + b.seed) * 0.15); b.mesh.position.set(b.x - b.mc.x * k, b.y - b.mc.y * k, b.z - b.mc.z * k); }
    fx.drawBubbles(game.bubbles); fx.update(dt, view);
    const H = game.hand; handA = damp(handA, H ? 1 : 0, 10, dt); hand.visible = handA > 0.02 && !!hand.h; if (H) { const press = H.p === 1 ? 1 : 0; hand.pr = damp(hand.pr ?? 0, press, 14, dt); const z = Math.max(H.z + 1, -6), [x, y] = (() => { const [sx, sy] = game.project(H.x, H.y, H.z); return game.onPlane(sx, sy, z); })(); const k = (13 - z) / 11 * (game.portrait ? 1.25 : 1) * 1.9; hand.position.set(x + (1 - hand.pr) * 0.35 * k, y - (1 - hand.pr) * 0.1 * k + Math.sin(T * 4) * 0.03 * k, z + (1 - hand.pr) * 0.7); hand.scale.setScalar(k * (0.8 + 0.2 * handA)); hand.rotation.set(0, -0.35, 0.28); ring.position.set(x, y, z); const f = H.p === 1 ? clamp((H.t - 0.9) / 1) : 0; ring.scale.setScalar(k * (0.1 + f * 0.3)); ring.material.opacity = H.p === 1 ? (1 - f) * 0.85 : 0; } else ring.material.opacity = 0; if (hand.h) hand.h.material.opacity = handA * 0.96;
    if (director) { const D = director.hand; D.a = damp(D.a ?? 0, D.on && director.t > 0.9 ? 1 : 0, 6, dt); hand.visible = D.a > 0.02 && !!hand.h; D.p = damp(D.p ?? 0, D.down ? 1 : 0, 24, dt); const z = 5.2, [x, y] = game.onPlane(D.x, D.y, z), k = 0.95 / Math.sqrt(game.lens?.z ?? 1); hand.position.set(x + (1 - D.p) * 0.1 * k, y, z + (1 - D.p) * 0.35); hand.scale.setScalar(k * (1 - D.p * 0.07)); hand.rotation.set(0, -0.3, 0.3); if (hand.h) hand.h.material.opacity = D.a * 0.97; }
    // a camera that breathes, and jumps when something enormous happens
    const sh = game.shake; view.position.copy(game.cam.position); view.quaternion.copy(game.cam.quaternion); if (!save.calm) { view.position.x += Math.sin(T * 0.21) * 0.07; view.position.y += Math.sin(T * 0.27) * 0.04; } if (sh > 0.01) { view.position.x += Math.sin(T * 61) * sh * 0.16; view.position.y += Math.sin(T * 73 + 1) * sh * 0.18; view.rotateZ(Math.sin(T * 47) * sh * 0.008); } const L = game.lens; if (L && L.z > 1.002) view.setViewOffset(game.W, game.H, L.ox, L.oy, game.W / L.z, game.H / L.z); else if (view.view) view.clearViewOffset(); view.updateMatrixWorld();
    game.flashSun = damp(game.flashSun, 0, 2.6, dt);
  };
  const render = (dt) => {
    if (comp) { bloom.strength = 0.17 + smooth(2, 3, game.tod) * 0.5; grade.uniforms.flash.value = save.calm ? 0 : game.flashSun * 0.35; comp.render(dt); } else r.render(env.scene, view);
  };
  const draw = (dt) => { pose(dt); render(dt); };
  const safe = (fn) => { try { fn(); } catch (e) { if (!window.__kid.error) { window.__kid.error = String(e.stack || e); console.warn(e); } } };
  const frame = (now) => {
    requestAnimationFrame(frame); if (!running) return; const raw = Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now; if (document.hidden) return;
    if (!grown.open) { acc = Math.min(acc + raw, 0.25); while (acc >= STEP) { acc -= STEP; safe(() => { director?.step(STEP); game.step(STEP); }); } } safe(() => draw(Math.min(raw, 0.05) || 0.001)); grown.tick(raw);
    // if the device struggles, quietly ask less of it
    if (!film && raw < 0.2) { slow = damp(slow, raw > 1 / 42 ? 1 : 0, 0.5, raw); if (slow > 0.75 && T > 5) { slow = 0; const p = r.getPixelRatio(); if (p > 1.05) { r.setPixelRatio(Math.max(1, p * 0.8)); comp?.setPixelRatio(r.getPixelRatio()); size(); } else if (env.grass.geometry.instanceCount > 6000) env.grass.geometry.instanceCount *= 0.6; else if (bloom) bloom.enabled = false; } }
  };
  window.__kid = { ready: false, game, env, fx, audio, view, r, models, THREE, info: () => r.info, monkey: (seed = 1, seconds = 60) => { running = false; acc = 0; try { return monkey(game, audio, fx, save, seed, seconds); } finally { running = true; last = performance.now(); } }, step: (s) => { running = false; for (let i = 0; i < s * 60; i++) { director?.step(STEP); game.step(STEP); if (i % 2) pose(STEP * 2); } render(STEP); render(STEP); }, draw, pose, sim: (s) => { for (let i = 0; i < s * 60; i++) { director?.step(STEP); game.step(STEP); } }, pause: (b) => { running = !b; last = performance.now(); } };
  // build every shader up front, off the main thread where the browser can, so nothing stutters later
  pose(0.016); if (comp) r.setRenderTarget(comp.renderTarget1); await Promise.race([r.compileAsync(env.scene, view).catch(() => { }), new Promise(f => setTimeout(f, 9000))]); r.setRenderTarget(null); draw(0.016); window.__kid.stage = 'drawn'; requestAnimationFrame((t) => { last = t; frame(t); setTimeout(() => { document.getElementById('load')?.classList.add('off'); window.__kid.ready = true; setTimeout(() => document.getElementById('load')?.remove(), 1000); }, 60); });
}
// nobody is there to press reload, so it looks after itself
const again = (ms) => { let n = 0; try { n = +(sessionStorage.getItem('again') || 0); sessionStorage.setItem('again', n + 1); } catch { } if (n < 4) setTimeout(() => location.reload(), ms); };
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); again(1200); });
boot().then(() => setTimeout(() => { try { sessionStorage.removeItem('again'); } catch { } }, 20000), (e) => { console.warn(e); again(2500); });
