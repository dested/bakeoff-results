import { Game } from './game.js';
import { Sound } from './sound.js';
import { unpack } from './gfx/models.js';
import { Meadow } from './places/meadow.js';
import { parents } from './parents.js';
import { installMonkey } from './monkey.js';

const canvas = document.getElementById('c'), q = new URLSearchParams(location.search), film = q.has('film');
const sound = new Sound(), game = new Game(canvas, sound); game.film = film; window.__game = game;

// asked to play before everything has loaded? wait, then play
let loaded; const whenLoaded = new Promise((r) => { loaded = r; }); window.__kid = { monkey: (...a) => whenLoaded.then(() => window.__kid.monkey(...a)) };

async function boot() {
  const models = fetch('models.bin').then((r) => r.arrayBuffer()), snd = sound.load('sounds.bin').catch((e) => console.warn('no sound', e));
  unpack(await models);
  game.places.meadow = new Meadow(game);
  const more = [import('./places/bath.js'), import('./places/sky.js'), import('./places/concert.js'), import('./places/bed.js')];
  for (const [k, m] of ['bath', 'sky', 'concert', 'bed'].map((k, i) => [k, more[i]])) { const M = await m; game.places[k] = new M.default(game); }
  await Promise.race([snd, new Promise((r) => setTimeout(r, 2500))]);
  game.start(); const s = game.save.set; sound.volume = s.volume; sound.musicVolume = s.music;
  game.resize(); game.enter(q.get('place') || 'meadow', { first: true });
  addEventListener('resize', () => game.resize()); addEventListener('orientationchange', () => setTimeout(() => game.resize(), 250));
  hands(); parents(game); installMonkey(game); loaded();
  if (film) { const f = await import('./film.js'); f.film(game); }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game.store(); lost = setTimeout(() => location.reload(), 4000); }); canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); game.resize(); });
  // ask for every shader this place needs at once, so they compile side by side, then draw behind the bubble
  game.step(1 / 60); compile(); frame(); const l = document.getElementById('load'); requestAnimationFrame(() => requestAnimationFrame(() => { l.style.opacity = 0; setTimeout(() => l.remove(), 700); last = performance.now(); requestAnimationFrame(loop); warm(); }));
}

// ---- fingers: as many as she likes ----
function hands() {
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (film) return sound.unlock(); try { canvas.setPointerCapture(e.pointerId); } catch { } game.down(e.pointerId, ...pos(e)); }, { passive: false });
  canvas.addEventListener('pointermove', (e) => { e.preventDefault(); if (!film) game.move(e.pointerId, ...pos(e)); }, { passive: false });
  const up = (e) => { if (!film) game.up(e.pointerId); sound.unlock(); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  for (const t of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'wheel']) document.addEventListener(t, (e) => { if (!e.target.closest?.('#grown')) e.preventDefault(); }, { passive: false });
  addEventListener('blur', () => game.upAll()); document.addEventListener('visibilitychange', () => { game.upAll(); last = performance.now(); if (document.hidden) game.store(); });
}

function compile() { try { game.r.setRenderTarget(game.post.on ? game.post.main : null); game.r.compile(game.scene, game.camera); } catch { } game.r.setRenderTarget(null); }
// the other places get their shaders ready in the background, so nothing stutters on a first visit
function warm() {
  const l = Object.values(game.places).filter((p) => p !== game.place); const next = () => { const p = l.shift(); if (!p) return; if (!p.group.parent && !game.travelling) { p.group.visible = true; game.scene.add(p.group); compile(); p.group.removeFromParent(); } setTimeout(next, 400); }; setTimeout(next, 600);
}

let last = 0, lost = 0;
function frame() { game.beginHair(); for (const u of game.actors) u.hairStep(0); game.endHair(); game.draw(); }
function loop(now) {
  requestAnimationFrame(loop); const ms = now - last; last = now; if (document.hidden || window.__frozen) return; if (ms > 0 && ms < 400) game.tune(ms);
  const dt = Math.min(ms / 1000, .1);
  try { game.beginHair(); game.tick(dt); game.endHair(); game.draw(); loop.bad = 0; } catch (e) { if (!loop.said) { loop.said = true; console.error(e); } if ((loop.bad = (loop.bad || 0) + 1) === 5) game.rescue(); }
}
// hair is written by the last sub-step of a frame only
game.tick = (dt) => { const n = Math.max(1, Math.ceil(dt / (1 / 30))), h = dt / n; for (let i = 0; i < n; i++) { game.hair.begin(); game.step(h); } };
boot();
