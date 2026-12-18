// Boot: login screen, input, main loop.
import { Scene3D } from './render/scene.js';
import { EntityViews } from './render/entities.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { CLASSES, SKILLS } from '../shared/data/classes.js';
import { MONSTERS, LEADER_MODS } from '../shared/data/monsters.js';
import { startFilm } from './film.js';
import { Grid, decodeTiles } from '../shared/grid.js';
import { createCharacter, createMonster, createNpc, createSentinel } from './render/models.js';
import { FX_NAMES, PROJECTILE_KINDS } from './render/fx.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
let savedQuality = null;
try { savedQuality = JSON.parse(localStorage.getItem('wick_settings') || '{}').quality || null; } catch {}
const HQ = params.get('hq') === '1' || savedQuality === 'high';
const perf = { t: 0, win: [] };

audio.init();

const s3d = new Scene3D($('#game'));
const views = new EntityViews(s3d, $('#labels'));
const ui = new UI();
const game = new Game(s3d, views, ui);
ui.game = game;
window.__game = game;

// ---------------- login ----------------
let selCls = 'warden';
function buildLogin() {
  const cl = $('#classes');
  cl.innerHTML = '';
  for (const c of Object.values(CLASSES)) {
    const d = document.createElement('div');
    d.className = 'cls' + (c.id === selCls ? ' sel' : '');
    d.innerHTML = `<div class="cn">${c.name}</div><div class="cr">${c.id === 'warden' ? 'MELEE · SHIELD · TANK' : c.id === 'stalker' ? 'RANGED · TRAPS · AGILE' : 'FIRE · LIGHT · HEALER'}</div><div class="cb">${c.blurb}</div>`;
    d.onclick = () => { selCls = c.id; buildLogin(); audio.play('ui_click'); };
    cl.appendChild(d);
  }
  const chars = $('#chars');
  chars.innerHTML = '';
  const toks = ui.tokens();
  const list = Object.values(toks).sort((a, b) => b.t - a.t).slice(0, 8);
  if (list.length) {
    for (const t of list) {
      const d = document.createElement('div');
      d.className = 'ch';
      d.innerHTML = `${t.name} <span class="sub">${t.cls ? CLASSES[t.cls] ? CLASSES[t.cls].name : '' : ''} · continue</span>`;
      d.onclick = () => { $('#nameIn').value = t.name; enter(); };
      chars.appendChild(d);
    }
  }
}

async function enter() {
  const name = $('#nameIn').value.trim();
  if (!name) { $('#loginErr').textContent = 'Type a name.'; return; }
  const tok = ui.tokens()[name.toLowerCase()];
  ui.loginCls = tok && tok.cls ? tok.cls : selCls;
  $('#loginErr').textContent = '';
  audio.play('ui_click');
  if (enter.busy) return;
  enter.busy = true; $('#enterBtn').textContent = 'Kindling…';
  try {
    await game.connect({ name, cls: selCls, token: tok ? tok.token : undefined });
    startGame();
  } catch (e) { $('#loginErr').textContent = e.message; }
  enter.busy = false; $('#enterBtn').textContent = 'Enter Wickhollow';
}

function startGame() {
  clearTitle();
  try { ui.applySettings(); } catch {}
  $('#login').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  try { localStorage.setItem('wick_last', game.myName || ''); } catch {}
}

$('#enterBtn').onclick = enter;
$('#nameIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); e.stopPropagation(); });
$('#respawnbtn').onclick = () => { game.send({ t: 'respawn' }); };

// ---------------- input ----------------
const mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false, shift: false };
let hover = null;
let hoverItemId = 0;
const canvas = s3d.renderer.domElement;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.shift = e.shiftKey; });
canvas.addEventListener('mousedown', (e) => {
  if (FILM) return;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  if (e.button === 0) { mouse.left = true; mouse.shift = e.shiftKey; onLeftDown(e); }
  if (e.button === 2) { mouse.right = true; useSlot(1); }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
canvas.addEventListener('wheel', (e) => { s3d.zoomTarget = Math.max(14, Math.min(32, s3d.zoomTarget + Math.sign(e.deltaY) * 2)); }, { passive: true });
$('#labels').addEventListener('mousedown', (e) => {
  const el = e.target.closest('.lbl.item');
  if (el && e.button === 0) { e.stopPropagation(); game.pending = { type: 'pick', id: +el.dataset.id }; mouse.left = false; }
});
$('#labels').addEventListener('mouseover', (e) => { const el = e.target.closest('.lbl.item'); hoverItemId = el ? +el.dataset.id : 0; });
$('#labels').addEventListener('mouseout', (e) => { hoverItemId = 0; });

function primarySkill() { const c = game.char; return c ? (c.bar && c.bar[0]) || CLASSES[c.cls].skills[0] : null; }
function slotSkill(i) { const c = game.char; return c ? (c.bar && c.bar[i]) || CLASSES[c.cls].skills[i] : null; }

function cursorTarget() {
  if (hover && hover.k === 'm' && !hover.dead) return { x: hover.x, y: hover.y, id: hover.id };
  const g = s3d.groundAt(mouse.x, mouse.y);
  return { x: g.x, y: g.y, id: 0 };
}

function useSlot(i) {
  const id = slotSkill(i);
  if (!id || !game.char) return;
  if (!(game.char.skills[id] > 0)) { ui.toast(`${SKILLS[id].name} is not learned yet (K).`, 'err'); return; }
  const t = cursorTarget();
  if (game.castSkill(id, t.x, t.y, t.id)) { game.path = null; if (game.pending && game.pending.type === 'move') game.pending = null; }
  else if (!game.zone.safe && game.me.mp >= SKILLS[id].cost) game.queued = { i, until: game.clock + 0.4 };
}

function onLeftDown(e) {
  if (!game.zone) return;
  const g = s3d.groundAt(mouse.x, mouse.y);
  if (hover) {
    if (hover.k === 'm' && !hover.dead) { game.pending = { type: 'attack', id: hover.id }; return; }
    if (hover.k === 'n') { game.pending = { type: 'npc', id: hover.id }; return; }
    if (hover.k === 'p' && hover.id !== game.me.id) { ui.playerMenu(hover.id, hover.info.name); return; }
  }
  if (mouse.shift) { const id = primarySkill(); if (id) game.castSkill(id, g.x, g.y); return; }
  const z = game.zone;
  if (z.waypoint && Math.hypot(g.x - z.waypoint.x, g.y - z.waypoint.y) < 2.6) { game.pending = { type: 'wp' }; return; }
  if (z.stash && Math.hypot(g.x - z.stash.x, g.y - z.stash.y) < 1.6) { game.pending = { type: 'stash' }; return; }
  for (const ex of z.exits) if (Math.hypot(g.x - ex.x, g.y - ex.y) < ex.r + 0.5) { game.pending = { type: 'exit', x: ex.x, y: ex.y, r: ex.r }; game.moveTo(ex.x, ex.y); return; }
  game.pending = { type: 'move' };
  game.moveTo(g.x, g.y);
}

window.addEventListener('keydown', (e) => {
  if (FILM) return;
  if (document.activeElement && (document.activeElement.tagName === 'INPUT')) return;
  if (!game.char) return;
  const k = e.key.toLowerCase();
  if (k === 'enter') { ui.focusChat(); e.preventDefault(); return; }
  if (k === 'escape') { if (!ui.closeAll()) {} return; }
  if (k === 'q') useSlot(2); else if (k === 'w') useSlot(3); else if (k === 'e') useSlot(4); else if (k === 'r') useSlot(5);
  else if (k === '1') game.send({ t: 'pot', k: 'hp' });
  else if (k === '2') game.send({ t: 'pot', k: 'mp' });
  else if (k === 't') { if (!game.zone.safe) game.send({ t: 'recall' }); }
  else if (k === 'i' || k === 'b') ui.togglePanel('inv');
  else if (k === 'k' || k === 's') ui.togglePanel('skills');
  else if (k === 'c') ui.togglePanel('char');
  else if (k === 'h' || k === '?') ui.togglePanel('help');
  else if (k === 'l') ui.togglePanel('roll');
  else if (k === 'o') ui.togglePanel('settings');
  else if (k === 'alt') { if (!ui.open.npc && !e.repeat) document.body.classList.toggle('nolabels'); e.preventDefault(); }
  else if (k === 'g') game.send({ t: 'emote' });
});

// ---------------- hover & intents ----------------
const tmp = {};
function updateHover() {
  let best = null, bd = 1e9;
  for (const v of views.views.values()) {
    if (v.k === 'i' || v.k === 's' || v.id === game.me.id) continue;
    if (v.k === 'm' && (v.dead || (v.f & 4))) continue;
    if (v.k === 'o') continue;
    const h = ((v.model && v.model.height) || 1.6) * (v.scale || 1);
    s3d.project(v.x, v.y, h * 0.5, tmp);
    const r = Math.max(28, h * 22) * (v.info.boss ? 2.2 : 1);
    const d = Math.hypot(tmp.x - mouse.x, tmp.y - mouse.y);
    if (d < r && d / r < bd) { bd = d / r; best = v; }
  }
  if (hover && hover !== best) hover.hover = false;
  hover = best;
  if (hover) hover.hover = true;
  canvas.style.cursor = hover && (hover.k === 'm' || hover.k === 'n' || hover.k === 'p') ? 'pointer' : 'default';
  const tf = $('#target');
  if (hover && hover.k === 'm' && !hover.info.boss) {
    tf.classList.remove('hidden');
    const def = MONSTERS[hover.info.kind];
    tf.querySelector('.tname').innerHTML = `<span style="color:${hover.info.leader ? '#ffb070' : '#e0d0c0'}">${hover.info.name}</span> <span style="color:#8a7f70;font-size:12px">lv ${hover.info.lvl}</span>`;
    tf.querySelector('.tfill').style.width = hover.hp + '%';
    tf.querySelector('.tmods').textContent = (hover.info.mods || []).map(m => LEADER_MODS[m].name).join(' · ') + (def && def.tip ? (hover.info.mods && hover.info.mods.length ? ' — ' : '') + def.tip : '');
  } else tf.classList.add('hidden');
}

function attackRange(id) { const sk = SKILLS[id]; return sk.kind === 'melee' ? sk.range : Math.min(sk.range - 1, 13); }

function processIntent(dt) {
  const p = game.pending;
  const me = game.me;
  if (game.queued && game.clock < game.queued.until && game.canAct()) { const q = game.queued; game.queued = null; useSlot(q.i); }
  if (!p) {
    // hold-to-move
    if (mouse.left && !hover && game.zone && (game._holdT = (game._holdT || 0) + dt) > 0.12) {
      game._holdT = 0;
      const g = s3d.groundAt(mouse.x, mouse.y);
      if (Math.hypot(g.x - me.x, g.y - me.y) > 0.6) game.moveTo(g.x, g.y);
    }
    return;
  }
  if (p.type === 'move') {
    if (mouse.left && (game._holdT = (game._holdT || 0) + dt) > 0.1) {
      game._holdT = 0;
      if (hover && hover.k === 'm' && !hover.dead) { game.pending = { type: 'attack', id: hover.id }; return; }
      const g = s3d.groundAt(mouse.x, mouse.y);
      if (Math.hypot(g.x - me.x, g.y - me.y) > 0.6) game.moveTo(g.x, g.y);
    }
    if (!mouse.left && !game.path) game.pending = null;
    return;
  }
  const near = (x, y, r) => Math.hypot(x - me.x, y - me.y) <= r;
  const approach = (x, y) => { if ((game._repath = (game._repath || 0) - dt) <= 0 || !game.path) { game._repath = 0.25; game.moveTo(x, y); } };
  if (p.type === 'attack') {
    const v = views.views.get(p.id);
    if (!v || v.dead || (v.f & 4)) { game.pending = mouse.left ? { type: 'move' } : null; return; }
    const id = primarySkill();
    const r = attackRange(id) + (v.info.boss ? 1.6 : 0.3);
    const los = game.grid.los(me.x, me.y, v.x, v.y);
    if (!near(v.x, v.y, r) || (SKILLS[id].kind !== 'melee' && !los)) { approach(v.x, v.y); return; }
    game.path = null;
    if (game.canAct()) {
      if (game.castSkill(id, v.x, v.y, v.id)) { if (!mouse.left) game.pending = null; }
      else if (game.me.mp < SKILLS[id].cost) game.pending = null;
    }
    return;
  }
  if (p.type === 'pick') {
    const v = views.views.get(p.id);
    if (!v) { game.pending = null; return; }
    if (near(v.x, v.y, 1.3)) { game.send({ t: 'pick', id: p.id }); game.pending = null; game.path = null; return; }
    approach(v.x, v.y); return;
  }
  if (p.type === 'npc') {
    const v = views.views.get(p.id);
    if (!v) { game.pending = null; return; }
    if (near(v.x, v.y, 3)) { game.send({ t: 'npc', id: p.id }); game.pending = null; game.path = null; me.facing = Math.atan2(v.y - me.y, v.x - me.x); return; }
    approach(v.x, v.y); return;
  }
  if (p.type === 'wp') {
    const w = game.zone.waypoint;
    if (near(w.x, w.y, 2.4)) { ui.waypoint(); game.pending = null; game.path = null; return; }
    approach(w.x, w.y); return;
  }
  if (p.type === 'stash') {
    const w = game.zone.stash;
    if (near(w.x, w.y, 2.6)) { ui.stash(); game.pending = null; game.path = null; return; }
    approach(w.x, w.y + 1.2); return;
  }
  if (p.type === 'exit') {
    if (near(p.x, p.y, p.r + 1.5)) { game.send({ t: 'exit' }); game.pending = null; game.path = null; return; }
    approach(p.x, p.y); return;
  }
}

// ---------------- main loop ----------------
let last = performance.now();
let filmCtl = null;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  const rawDt = Math.min(dt, 1);
  if (dt > 0.2) dt = 0.2;
  if (dt <= 0) return;
  const tj0 = performance.now();
  game.update(dt);
  if (filmCtl) filmCtl.update(dt);
  // adaptive quality
  if (!HQ && !FILM && game.zone) {
    // judge by the median frame of the last ~2 seconds, so loading hitches don't count
    perf.t += rawDt; perf.win.push(rawDt); if (perf.win.length > 120) perf.win.shift();
    if (perf.t > 8 && perf.win.length >= 60 && (s3d.quality || 0) < 2) {
      const med = [...perf.win].sort((a, b) => a - b)[perf.win.length >> 1];
      if (med > 1 / 28) { s3d.setQuality((s3d.quality || 0) + 1); perf.t = 4; perf.win.length = 0; }
    }
  }
  if (game.zone) {
    if (!FILM) { updateHover(); processIntent(dt); }
    const renderT = game.serverTimeNow() - 0.13;
    views.update(dt, renderT, game.me);
    const light = game.char ? game.char.stats.light || 0 : 0;
    const camOpts = filmCtl ? filmCtl.camera(dt) : {};
    s3d.render(dt, camOpts.fx !== undefined ? camOpts.fx : game.me.x, camOpts.fy !== undefined ? camOpts.fy : game.me.y,
      { lantern: game.me, lanternI: 40 * (1 + light / 200), lanternR: 15 * (1 + light / 100), dead: game.me.dead, ...camOpts });
    ui.frame(dt);
    const tj = performance.now() - tj0;
    game.jsMs = (game.jsMs || tj) * 0.95 + tj * 0.05;
    // close vendor panels when walking away
    if (ui.open.npc && ui.npcState) { const v = views.views.get(ui.npcState.id); if (!v || Math.hypot(v.x - game.me.x, v.y - game.me.y) > 6) { ui.closePanel('npc'); } }
    if (ui.open.stash && game.zone.stash && Math.hypot(game.zone.stash.x - game.me.x, game.zone.stash.y - game.me.y) > 6) ui.closePanel('stash');
    if (ui.open.wp && Math.hypot(game.zone.waypoint.x - game.me.x, game.zone.waypoint.y - game.me.y) > 5) ui.closePanel('wp');
  } else {
    // title backdrop: slow orbit around the Wick and the three classes
    for (const m of titleModels) { try { m.update(dt, { moving: false, speed: 0, time: s3d.time }); } catch {} }
    if (titleModels.length && Math.random() < dt * 0.4) { const m = titleModels[Math.floor(Math.random() * 3)]; try { m.play(['attack', 'cast', 'emote', 'shoot'][Math.floor(Math.random() * 4)], 1); } catch {} }
    s3d.render(dt, 35.2, 40.2, { yawOffset: Math.sin(s3d.time * 0.08) * 0.35, distMul: 0.6, pitchOffset: -0.38, lantern: { x: 37, y: 42 }, lanternI: 30 });
  }
}

// Compile every shader we will need up front (asynchronously where the browser supports it), so the first
// flare, the first golem or the boss don't hitch the frame when they appear.
let warmed = false;
function warmUp() {
  if (warmed) return; warmed = true;
  const r = s3d.renderer, sc = s3d.scene;
  const tmp = [];
  try {
    for (const k of Object.keys(MONSTERS)) { const m = createMonster(k, { leader: k === 'husk' }); tmp.push(m); }
    for (const c of ['warden', 'stalker', 'lampwright']) tmp.push(createCharacter({ cls: c, weapon: { base: c === 'warden' ? 'axe' : c === 'stalker' ? 'bow' : 'staff', rarity: 4, tier: 2 }, chest: { base: 'plate', rarity: 3, tier: 2 }, helm: { base: 'helm', rarity: 2, tier: 1 } }));
    for (const n of ['elder', 'merchant', 'smith', 'curio', 'guard']) tmp.push(createNpc(n));
    tmp.push(createSentinel());
  } catch (e) { console.warn('warm models', e); }
  tmp.forEach((m, i) => { m.root.position.set(-300 - i * 3, 0, -300); sc.add(m.root); });
  for (const n of FX_NAMES) { try { s3d.fx.play(n, { x: -300, y: -320, r: 3, a: 0, tx: -297, ty: -320, dur: 0.3, rarity: 3 }); } catch {} }
  PROJECTILE_KINDS.forEach((k, i) => { try { s3d.fx.addProjectile(-90000 - i, k, -300, -330, 0, 1, 1); } catch {} });
  const done = () => { for (const m of tmp) { sc.remove(m.root); try { m.dispose(); } catch {} } try { s3d.fx.clear(); } catch {} };
  try {
    if (r.compileAsync) r.compileAsync(sc, s3d.camera).then(done, done);
    else { r.compile(sc, s3d.camera); done(); }
  } catch (e) { done(); }
}
window.__warmUp = warmUp;

async function boot() {
  if (FILM) {
    document.body.classList.add('film');
    $('#login').classList.add('hidden');
    filmCtl = await startFilm(game, ui, s3d, views);
    $('#hud').classList.remove('hidden');
  } else {
    buildLogin();
    try { const last = localStorage.getItem('wick_last'); if (last) $('#nameIn').value = last; } catch {}
    audio.music('title');
    fetch('/status').then(r => r.json()).then(s => { const el = document.createElement('div'); el.className = 'online'; el.textContent = s.players ? `${s.players} lamplighter${s.players > 1 ? 's' : ''} burning tonight` : 'No one is out there tonight. Be the first light.'; document.querySelector('#login .form').prepend(el); }).catch(() => {});
    // show the town behind the title screen
    fetchTitleZone();
  }
  requestAnimationFrame(frame);
}

let titleModels = [];
async function fetchTitleZone() {
  // the town behind the title screen, with the three classes standing at the Wick
  try {
    const z = await (await fetch('/zone/town')).json();
    if (game.zone) return;
    const grid = new Grid(z.w, z.h, decodeTiles(z.tiles, z.w * z.h));
    s3d.setZone(z, grid);
    const app = { warden: { weapon: { base: 'axe', rarity: 2, tier: 1 }, offhand: { base: 'shield', rarity: 1, tier: 1 }, helm: { base: 'greathelm', rarity: 2, tier: 1 }, chest: { base: 'plate', rarity: 1, tier: 1 }, gloves: { base: 'gauntlets', rarity: 0, tier: 1 }, boots: { base: 'greaves', rarity: 0, tier: 1 } },
      stalker: { weapon: { base: 'bow', rarity: 3, tier: 1 }, offhand: { base: 'quiver', rarity: 1, tier: 1 }, helm: { base: 'hood', rarity: 1, tier: 1 }, chest: { base: 'leather', rarity: 2, tier: 1 }, gloves: { base: 'gloves', rarity: 0, tier: 0 }, boots: { base: 'boots', rarity: 1, tier: 1 } },
      lampwright: { weapon: { base: 'staff', rarity: 4, tier: 2 }, helm: { base: 'circlet', rarity: 2, tier: 1 }, chest: { base: 'robe', rarity: 3, tier: 1 }, gloves: { base: 'gloves', rarity: 0, tier: 0 }, boots: { base: 'boots', rarity: 0, tier: 0 } } };
    [['warden', 34.5, 42.5], ['stalker', 36, 41], ['lampwright', 37.5, 39.5]].forEach(([cls, x, y]) => {
      const m = createCharacter({ cls, ...app[cls] });
      m.root.position.set(x, 0, y);
      m.root.rotation.y = Math.atan2(1, 1);
      s3d.scene.add(m.root);
      titleModels.push(m);
    });
    window.__titleT = 0;
  } catch (e) { console.warn('title zone', e); }
}
function clearTitle() { for (const m of titleModels) { s3d.scene.remove(m.root); try { m.dispose(); } catch {} } titleModels = []; }

boot();
