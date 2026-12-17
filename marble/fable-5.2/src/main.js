import { World } from './world.js';
import { Sim } from './sim.js';
import { Bot } from './bot.js';
import { solve } from './solve.js';
import { DT, XLIM, plateX } from './rules.js';
import { clamp, lerp, hash } from './rng.js';
import { Gfx } from './render/gfx.js';
import { LOOKS } from './render/looks.js';
import { paintWare } from './render/paint.js';
import { PLACES } from './world.js';
import { Sound } from './audio.js';

const Q = new URLSearchParams(location.search), FILM = Q.has('film'), FIXED = Q.has('seed') ? Number(Q.get('seed')) >>> 0 : null, AUTO = FILM || Q.has('bot'), KEEP = !AUTO; // the bot's runs are not yours
const $ = (id) => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('china.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('china.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const FILM_SEED = Number(Q.get('film')) > 1 ? Number(Q.get('film')) : 892, FILM_ORDER = ['delft', 'oxblood', 'majolica', 'moon', 'turquoise', 'kiln', 'rose', 'raku', 'celadon', 'memphis', 'terracotta', 'bisque'];

// ------------------------------------------------------------------ state
let gfx, snd = null, ctx = null, world, sim, bot = null, mode = 'boot', clock = 0, last = 0, runAt = 0, idleAt = 0, idleBeat = -1, t = 0, best = store.get('best', 0), far = store.get('far', 0), seen = new Set(store.get('seen', [])), beatsDone = 0, deadAt = 0, deadPos = null, deadVel = null, newPlaces = [], passed = false, nextWorld = null, startWish = 0, muted = store.get('mute', false), runs = 0, target = 0, shown = -1, slow = 1;
const LEAD = 0.022; // every sound comes this much after its moment, so that none is ever late
let aOff = null;
const atAudio = (simT) => { // simulation time -> audio clock
  const now = performance.now() / 1000; return now + (aOff ?? 0) + (simT - t) / slow + LEAD; };
const sound = (name, o) => { if (snd && ctx.state === 'running') try { snd[name](o); } catch (e) { console.warn(name, e); } };
function audioOn() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: 'interactive' }); snd = new Sound(ctx); snd.setVolume(muted ? 0 : 1); }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function trackAudio() { if (!ctx || ctx.state !== 'running') { aOff = null; return; } const o = ctx.currentTime - performance.now() / 1000; aOff = aOff === null || Math.abs(o - aOff) > 0.06 ? o : aOff + (o - aOff) * 0.02; }

const newSeed = () => (FIXED !== null ? FIXED : FILM ? FILM_SEED : (Math.random() * 4294967296) >>> 0);
function makeWorld() {
  if (FILM) return new World(newSeed(), { tour: true, order: FILM_ORDER });
  if (FIXED === null && !best && !runs) for (let k = 0; k < 400; k++) { const w = new World(newSeed()); if (w.blocks[0].id === 'delft') return w; } // the very first run opens in blue and white
  return new World(newSeed());
}

// ------------------------------------------------------------------ score tiles
function tiles(el, n) { const s = String(n); while (el.children.length > s.length) el.lastChild.remove(); while (el.children.length < s.length) { const d = document.createElement('div'); d.className = 'tile'; el.append(d); } [...s].forEach((c, i) => { const d = el.children[i]; if (d.firstChild?.nodeValue !== c) { d.textContent = c; d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); } }); }
function inkFor(id) { const L = LOOKS[id], dark = { raku: ['#3a3133', '#f1e3cb'], kiln: ['#5a2014', '#ffe6bd'], moon: ['#2c3f7d', '#f3f5fb'], terracotta: ['#3a1a10', '#f6e3c4'], celadon: ['#2f6153', '#eef6ea'], bisque: ['#7d6f5c', '#f7f1e6'], rose: ['#b83a62', '#fff3ee'] }[id]; const r = document.documentElement.style; r.setProperty('--ink', dark ? dark[0] : L.c[0] === 'gold' ? L.c[1] : L.c[0]); r.setProperty('--gl', dark ? dark[1] : L.plate); }
function pop(text, dy = 0) { if (!gfx || !gfx.mp) return; const p = gfx.mp.clone().project(gfx.cam), d = document.createElement('div'); d.className = 'pop1'; d.textContent = text; d.style.left = (p.x * 0.5 + 0.5) * innerWidth + Math.min(90, innerWidth * 0.13) + 'px'; d.style.top = (0.5 - p.y * 0.5) * innerHeight - 26 + dy + 'px'; $('pops').append(d); setTimeout(() => d.remove(), 720); }
const minis = new Map();
function mini(id, known) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); if (known) { if (!minis.has(id)) { const a = document.createElement('canvas'), m = document.createElement('canvas'); a.width = a.height = m.width = m.height = 192; paintWare(a.getContext('2d'), m.getContext('2d'), 192, id, 0); minis.set(id, a); } x.drawImage(minis.get(id), 0, 0, 96, 96); } else { x.fillStyle = '#eee8dd'; x.fillRect(0, 0, 96, 96); x.strokeStyle = 'rgba(120,105,85,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(48, 48, 26, 0, 7); x.stroke(); } return c; }
function cabinet() { const el = $('cab'); el.textContent = ''; for (const id of PLACES) { const c = mini(id, seen.has(id)); if (newPlaces.includes(id)) c.className = 'new'; el.append(c); } }

// ------------------------------------------------------------------ a run
function reset(first) {
  world = nextWorld || makeWorld(); nextWorld = null; sim = new Sim(world); bot = AUTO ? new Bot(sim, { beads: true }) : null; gfx.setWorld(world); gfx.bestRow = far > 12 && !FILM ? far : 0; world.ensure(24);
  passed = best === 0; newPlaces = []; beatsDone = 0; deadPos = null; slow = 1; seen.add(world.blocks[0].id); idleBeat = -1; shown = -1;
  inkFor(world.blocks[0].id); $('end').classList.remove('show'); $('score').classList.remove('gold'); $('score').style.opacity = 1; $('best').style.opacity = best ? 1 : 0; tiles($('best').lastElementChild, best); t = 0; runs++; if (!byMouse) target = 0; if (drag) { drag.t = target; drag.x = drag.last; }
  if (first) { mode = 'idle'; idleAt = clock; $('name').classList.toggle('show', !FILM); } else { mode = 'idle'; idleAt = clock - 30 / world.blocks[0].bpm; startWish = 1; // half a beat to fall in, then off
    $('name').classList.remove('show'); }
  // the next world is ready before it is needed: that is why starting again takes no time
  setTimeout(() => { nextWorld = makeWorld(); gfx.nextOpener = nextWorld.blocks[0].id; gfx.pano(nextWorld.blocks[0].sky); }, 900);
}
const spb0 = () => 60 / world.blocks[0].bpm;
function go() { // first bounce of the run, exactly on a beat
  mode = 'run'; t = 0; sim.target = target; $('hint').classList.remove('show'); $('name').classList.remove('show'); strike(); sound('land', { time: atAudio(0), beat: 0, center: 1, streak: 0, kind: 'platter', pan: 0, strength: 0.8, place: world.blocks[0].id });
}
function want() { audioOn(); if (held) { held = false; last = 0; $('hint').classList.remove('show'); return; } if (mode === 'idle') startWish = 1; else if (mode === 'dead' && clock - deadAt > 0.42) reset(false); }

let struck = 0; // the band starts with the run, or as soon as the browser allows sound
function strike() { if (struck !== runs && snd && ctx.state === 'running') { struck = runs; sound('begin', { time: atAudio(t), seed: world.seed }); } }
function beats() { // tell the band about the coming beats a little ahead of time
  strike(); const R = world.rows, horizon = t + 0.13;
  for (let k = sim.i; k < sim.i + 4 && k < R.length; k++) { // hooves and steam are heard before they matter
    const a = R[k - 1], b = R[k], spb = (b.t - a.t) / b.db, mid = (a.t + b.t) / 2;
    for (const o of b.obs) if (o.model === 'bull' && !o.heard && mid - 1.6 * spb <= horizon) { o.heard = true; sound('rumble', { time: atAudio(Math.max(t, mid - 1.6 * spb)), dur: 3.2 * spb, pan: -Math.sign(o.mv.v) * 0.8 }); }
    if (b.wind && !b.heard && a.t - 0.25 * spb <= horizon) { b.heard = true; sound('wind', { time: atAudio(Math.max(t, a.t - 0.25 * spb)), dur: spb * 1.2, pan: -Math.sign(b.wind) * 0.7 }); }
  }
  for (;;) {
    let i = sim.i; while (i < R.length - 1 && R[i].beat < beatsDone) i++; const b = R[i], a = R[i - 1]; if (!b || !a) return; const spb = (b.t - a.t) / (b.beat - a.beat), at = a.t + (beatsDone - a.beat) * spb; if (at > horizon) return;
    const row = beatsDone >= b.beat ? b : a, blk = world.blocks[row.block]; sound('beat', { time: atAudio(at), dur: spb, beat: beatsDone, place: blk.id, placeBeat: beatsDone - blk.beat0, tension: b.tension, level: blk.index, streak: sim.streak, rest: b.rest }); beatsDone++;
  }
}

function handle(e) {
  const pan = clamp(e.x ?? sim.x, -3, 3) / 4.5, R = world.rows;
  if (e.type === 'land') {
    const blk = world.blocks[e.row.block], time = atAudio(e.t), place = blk.id, spb = (e.row.t - e.prev.t) / e.row.db;
    sound('land', { time, beat: e.row.beat, center: e.center, streak: e.streak, kind: e.row.kind === 'launch' ? 'launch' : ['saucer', 'bowl', 'platter'].includes(e.plate.kind) ? e.plate.kind : 'plate', pan, strength: Math.min(1, 0.65 + e.row.hop * 0.12), place });
    if (e.perfect && e.streak > 0 && e.streak % 5 === 0) sound('gold', { time, streak: e.streak, place }); if (e.perfect && e.streak && e.streak % 10 === 0) pop('×' + e.streak); if (e.rim) { sound('graze', { time, pan, place }); pop('+3'); } sound('crack', { time: time + 0.02, pan });
    if (e.row.kind === 'arrive') { sound('arrive', { time, place }); inkFor(place); if (!seen.has(place)) { seen.add(place); newPlaces.push(place); if (KEEP) store.set('seen', [...seen]); } }
    if (e.row.kind === 'launch') { const n = world.ensure(e.row.i + 1); sound('leap', { time, dur: n.t - e.row.t, place, nextPlace: world.blocks[n.block].id }); }
    { // it rings on the beat, goes to pieces as the marble leaves, and is heard crashing on the off-beat
      const p = e.row, n = world.ensure(p.i + 1), q = n.db >= 1 ? 0.5 : 0.25; p.gone = clock + q * 0.45 * spb; sound('shatter', { time: atAudio(e.t + q * spb), size: clamp(p.plates[0].r / 2, 0.2, 1), pan: pan * 0.6, distance: 0.3 + 0.3 * (p.seed % 100) / 100, place }); }
    if (e.row.i === 1) world.rows[0].gone = clock;
    if (far && !FILM && e.row.i === far) pop('★', -20);
    if (navigator.vibrate && touch && !FILM) navigator.vibrate(e.perfect ? 12 : 6);
  } else if (e.type === 'bead') sound('bead', { time: atAudio(e.t), index: e.index, beat: e.row.beat, place: world.blocks[e.row.block].id, pan });
  else if (e.type === 'graze') { sound('graze', { time: atAudio(e.t), pan, place: world.blocks[e.row.block].id }); pop('+3'); }
  else if (e.type === 'die') die(e);
  if (!passed && sim.score > best && mode === 'run') { passed = true; if (!FILM) { sound('best', { time: atAudio(t), place: world.blocks[R[sim.i].block].id }); $('score').classList.add('gold'); } }
  gfx.event(e, clock);
}
function keep() { const rec = sim.score > best; if (rec) best = sim.score; far = Math.max(far, sim.bounces); if (KEEP) { store.set('best', best); store.set('far', far); store.set('seen', [...seen]); } return rec; }
addEventListener('pagehide', () => { if (KEEP && mode === 'run') keep(); });
function die(e) {
  mode = 'dead'; deadAt = clock; const spb = 0.5, pan = clamp(sim.x, -3, 3) / 4.5; deadPos = gfx.mp.clone(); const f = gfx.frame(sim.i), b = world.rows[sim.i], a = world.rows[sim.i - 1], sp = (b.s - a.s) / (b.t - a.t);
  const back = e.reason === 'hit' ? -0.35 : 0.5, side = e.reason === 'hit' ? Math.sign(e.dx || 1) * 3 : sim.v * 0.5; deadVel = { x: Math.sin(f.h) * sp * back + Math.cos(f.h) * side, z: -Math.cos(f.h) * sp * back + Math.sin(f.h) * side, y: e.reason === 'hit' ? 4 : -5 };
  if (e.reason === 'hit') sound('smash', { time: atAudio(e.t), pan, size: 0.8, place: world.blocks[b.block].id }); else if (e.reason === 'cracked') sound('smash', { time: atAudio(e.t), pan, size: 0.45, place: world.blocks[b.block].id });
  sound('fall', { time: atAudio(e.t), reason: e.reason, pan }); if (navigator.vibrate && touch) navigator.vibrate([30, 40, 60]);
  const rec = keep();
  setTimeout(() => { if (mode !== 'dead') return; $('final').textContent = ''; $('final').classList.toggle('gold', rec); $('final').style.fontSize = Math.round(Math.min(96, innerHeight * 0.105, (innerWidth * 0.8) / (String(sim.score).length * 1.36))) + 'px'; tiles($('final'), sim.score); tiles($('best').lastElementChild, best); $('best').style.opacity = 1; cabinet(); $('score').style.opacity = 0; $('end').classList.add('show'); }, 520);
  if (AUTO) setTimeout(() => mode === 'dead' && reset(false), 2200);
}

// ------------------------------------------------------------------ hands
let drag = null, byMouse = false, held = false; const keys = { l: 0, r: 0 }, lim = () => Math.min(3.3, mode === 'run' && sim ? sim.lim : mode === 'idle' ? 1.5 : 3.3);
// the marble ends up right under the cursor once the camera, which follows it half way, has caught up
const reachX = () => { const port = clamp((1.25 - innerWidth / innerHeight) / 0.75, 0, 1); return port > 0.5 ? 7.2 : lerp(4.2 * (innerWidth / innerHeight) * 2, 7.2, port * 2); };
addEventListener('pointerdown', (e) => { if (e.target.closest?.('#mute')) return; byMouse = e.pointerType === 'mouse'; want(); if (!byMouse && !drag) drag = { id: e.pointerId, x: e.clientX, last: e.clientX, t: target }; });
addEventListener('pointermove', (e) => {
  if (AUTO) return;
  if (e.pointerType === 'mouse') { byMouse = true; target = clamp(((e.clientX / innerWidth) * 2 - 1) * reachX(), -XLIM, XLIM); moved(); }
  else if (drag && drag.id === e.pointerId) { drag.last = e.clientX; const perPx = (2 * 3.1) / (Math.min(innerWidth, 560) * 0.62); target = drag.t + (e.clientX - drag.x) * perPx; const c = clamp(target, -lim(), lim()); if (c !== target) { drag.t = c; drag.x = e.clientX; target = c; } }
}, { passive: true });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (drag && drag.id === e.pointerId) drag = null; if (e.pointerType !== 'mouse') audioOn(); });
let mouseT = 0; function moved() { if (mode === 'idle' && !startWish && !AUTO) { if (!mouseT) mouseT = clock; else if (clock - mouseT > 2.4) startWish = 1; } }
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if ([' ', 'enter', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat) return; if (k === 'arrowleft' || k === 'a') { keys.l = 1; byMouse = false; } else if (k === 'arrowright' || k === 'd') { keys.r = 1; byMouse = false; } else if (k === 'm') { mute(); return; } else if (![' ', 'enter', 'arrowup', 'arrowdown', 'r'].includes(k)) return; want(); });
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') keys.l = 0; if (k === 'arrowright' || k === 'd') keys.r = 0; });
addEventListener('blur', () => { keys.l = keys.r = 0; drag = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
function mute() { muted = !muted; store.set('mute', muted); $('mute').classList.toggle('off', muted); audioOn(); snd && snd.setVolume(muted ? 0 : 1); }
$('mute').addEventListener('click', () => { mute(); $('mute').blur(); }); $('mute').classList.toggle('off', muted);
addEventListener('resize', () => gfx && gfx.resize());
$('c').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
let away = false; document.addEventListener('visibilitychange', () => { away = document.hidden; if (!away && mode === 'run' && !AUTO) { held = true; $('hint').classList.add('show'); } if (ctx) (away ? ctx.suspend() : ctx.resume()).catch(() => {}); last = 0; aOff = null; });

// ------------------------------------------------------------------ the loop
let acc = 0, botTick = 0, frames = 0, slowFrames = 0, ft = 16;
function advance(dt) {
  clock += dt;
  if (mode === 'idle') {
    const spb = spb0(), p = (clock - idleAt) / spb, b = Math.floor(p), u = p - b; sim.x += clamp((target - sim.x) * 14, -15, 15) * dt; sim.x = clamp(sim.x, -1.5, 1.5); sim.v = 0;
    if (b !== idleBeat) { if (idleBeat >= 0 || startWish) { const pl = world.rows[0].plates[0]; if (b > 0) gfx.event({ type: 'land', row: world.rows[0], plate: pl, off: sim.x, center: 0.5, streak: 0, idle: true }, clock); sound('idle', { time: atAudio(t), beat: b, place: world.blocks[0].id }); } idleBeat = b; if (startWish && b > 0 && !(FILM && b < 2)) { startWish = 0; mouseT = 0; go(); acc = 0; return advance(1e-6); } }
    if (AUTO && b >= 1) startWish = 1;
    if (b >= 1 && !AUTO) $('hint').classList.add('show');
    view.idle = true; view.y = 4 * 1.25 * u * (1 - u) + (runs > 1 && b < 1 ? 7 * (1 - u) * (1 - u) : 0); view.beat = 0; view.phase = u; view.t = clock; return;
  }
  view.idle = false;
  if (mode === 'run') {
    acc += dt; if (keys.l || keys.r) target = clamp(target + (keys.r - keys.l) * 9.5 * dt, -lim(), lim());
    while (acc >= DT && sim.alive) { acc -= DT; if (bot) { if (botTick++ % 4 === 0) bot.update(DT * 4); } else sim.target = target; sim.step(DT); t = sim.t; if (sim.events.length) { const ev = sim.events.splice(0); for (const e of ev) { placeMarble(); handle(e); } } }
    if (mode === 'run') { beats(); view.t = clock; view.beat = sim.beat; view.phase = sim.beat % 1; }
  }
  if (mode === 'dead') { const since = clock - deadAt; slow = lerp(0.35, 1, clamp(since / 0.7, 0, 1)); const d = dt * slow; deadVel.y -= 20 * d; deadPos.x += deadVel.x * d; deadPos.y += deadVel.y * d; deadPos.z += deadVel.z * d; view.t = clock; view.beat += d * 1.2; view.dead = deadPos; view.deadK = clamp(since * 2, 0, 1); view.dim = clamp(since * 1.4, 0, 0.55); } else { view.dead = null; view.dim = 0; }
}
function placeMarble() { /* events want to know where the marble is now */ const si = Math.min(sim.i, world.rows.length - 1); gfx.mid(si, sim.u, sim.x, gfx.mp); gfx.mp.y = sim.y + 0.32; }
const view = { t: 0, beat: 0, dt: 0, idle: true, y: 0, dead: null, deadK: 0, dim: 0, streak: 0 };
function tick(dt) { // clock time is used for things that swing and fall; rows carry their own beat
  const before = clock; advance(dt); view.dt = clock - before; view.streak = sim.streak;
  gfx.render(sim, view); if (mode !== 'dead' && sim.score !== shown) { shown = sim.score; tiles($('score'), shown); }
}
function loop(now) {
  requestAnimationFrame(loop); if (away) return; now /= 1000; if (!last) { last = now; return; } const raw = now - last; last = now; trackAudio(); if (held) { view.dt = 0; gfx.render(sim, view); return; } tick(Math.min(raw, FILM ? 0.12 : 0.05));
  // keep it smooth on small machines: lower the resolution before dropping frames
  if (raw < 0.2) { ft += (raw * 1000 - ft) * 0.05; if (++frames > 90) { if (ft > (FILM ? 40 : 21) && gfx.scale > 0.55) { gfx.scale = Math.max(0.55, gfx.scale * 0.85); gfx.resize(); frames = 0; } else if (ft > 24 && !gfx.lite && !FILM) { gfx.lite = true; frames = 0; } } }
}

async function boot() {
  const T0 = performance.now(), lap = (k) => Q.has('laps') && console.log(k, Math.round(performance.now() - T0));
  const buf = await (await fetch('models.bin')).arrayBuffer(); const mobile = touch || Math.min(screen.width, screen.height) < 500, hq = Q.has('hq') ? Q.get('hq') !== '0' : !mobile;
  gfx = new Gfx($('c'), buf, { hq, film: FILM }); lap('gfx'); if (FILM) document.body.classList.add('film'); if (touch) document.body.classList.add('touch'); audioOn(); if (FILM) { const again = setInterval(() => (ctx && ctx.state !== 'running' ? audioOn() : clearInterval(again)), 250); }
  // the painters work on their own threads: meanwhile one hidden frame makes the driver compile the shaders
  nextWorld = makeWorld(); const first = nextWorld.blocks[0], ready = gfx.warm([first]); if (!Q.has('nopre')) await gfx.compileAll(); lap('handed over'); gfx.setWorld(nextWorld); reset(true); tick(1 / 60); lap('compiled');
  await Promise.all([ready, document.fonts.load('40px Abril').catch(() => {})]); lap('painted'); tick(1 / 60); lap('first frame'); document.body.classList.add('on'); setTimeout(() => $('load').remove(), 600); window.__marble.ready = true; if (!Q.has('manual')) requestAnimationFrame(loop);
}
window.__marble = { solve, tick, skip(sec) { for (let x = 0; x < sec; x += 1 / 60) { advance(1 / 60); view.dt = 1 / 60; } gfx.eye.snap = true; gfx.parts.length = gfx.debris.length = 0; }, get state() { return { mode, beat: sim?.beat, score: sim?.score, bounces: sim?.bounces, reason: sim?.reason, streak: sim?.streak, place: world?.blocks[world.rows[sim.i].block].id, sky: world?.blocks[world.rows[sim.i].block].sky, spec: world?.rows[sim.i].spec, x: sim?.x, target, scale: gfx?.scale, ft, audio: ctx?.state, pending: gfx?.uploads.length + gfx?.jobs.size, info: gfx?.r.info.render } ; }, set target(v) { target = v; }, want, get world() { return world; }, get sim() { return sim; }, get gfx() { return gfx; }, get ctx() { return ctx; }, get snd() { return snd; }, useBot() { bot = new Bot(sim, { beads: true }); } };
boot().catch((e) => { console.error(e); $('load').innerHTML = '<p style="font:18px Georgia,serif;color:#1b3c98;max-width:22em;text-align:center">China Shop needs WebGL 2, and this browser did not provide it.</p>'; });
