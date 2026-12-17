// HADAL BREACH - browser front end: loop, input, HUD, film mode, script API.
import { Sim, play, DT } from './sim.js';
import { TOWERS, TOWER_LIST, SPOTS, WAVES, TOTAL_WAVES, ENEMIES, CELL, TUNING } from './data.js';
import { initRender, render, CANVAS_W, CANVAS_H } from './render.js';
import { initAudio, resumeAudio, sfx, toggleMute, isMuted, audioState } from './audio.js';
import { planWave } from './ai.js';

const $ = (s) => document.querySelector(s);

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
const SEED = Number(params.get('seed') || (FILM ? 1 : Math.floor(Math.random() * 1e9)));

const cv = $('#cv');
initRender(cv);

const sim = new Sim(SEED, { prepTime: FILM ? 0 : 14 });
if (!FILM) sim.prepTimer = 12;
const ui = {
  buildType: null,
  hoverSpot: null,
  selectedTower: null,
  spots: SPOTS,
  speed: FILM ? 2 : 1,
  paused: false,
  undoStack: [],
  lastLogLen: 0,
  film: FILM,
  autopilot: FILM,
};

let fx = [];

// ---------------------------------------------------------------- helpers
function spotFromEvent(ev) {
  const r = cv.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / (r.width / GRID_COLS));
  const y = Math.floor((ev.clientY - r.top) / (r.height / GRID_ROWS));
  return SPOTS.find(s => s.x === x && s.y === y) || null;
}
const GRID_COLS = 39, GRID_ROWS = 25;

function towerAtCanvas(x, y) {
  for (const t of sim.towers) {
    if (Math.hypot(t.sx - x, t.sy - y) < 22) return t;
  }
  return null;
}

function snapshot() {
  return {
    gold: sim.gold,
    towers: sim.towers.map(t => ({ type: t.type, x: t.x, y: t.y, lvl: t.lvl, spent: t.spent, priority: t.priority })),
  };
}

function restore(snap) {
  sim.gold = snap.gold;
  sim.towers = snap.towers.map((t, i) => ({
    id: i, type: t.type, x: t.x, y: t.y,
    sx: t.x * CELL + CELL / 2, sy: t.y * CELL + CELL / 2,
    lvl: t.lvl, cd: 0, angle: -Math.PI / 2, spent: t.spent, kills: 0, dealt: 0,
    target: null, anim: 0, priority: t.priority || 'first',
    buffRate: 0, buffDmg: 0, buffCrit: 0, buffed: false, born: sim.time,
  }));
  sim.refreshBuffs();
  ui.selectedTower = sim.towers.find(t => t === ui.selectedTower) || null;
}

function pushUndo() {
  ui.undoStack.push(snapshot());
  if (ui.undoStack.length > 40) ui.undoStack.shift();
}

function undo() {
  if (!ui.undoStack.length) { sfx('deny'); return; }
  restore(ui.undoStack.pop());
  sfx('sell');
  refreshInspector();
}

function toast(msg) {
  const h = $('#hint');
  h.textContent = msg;
}

// ------------------------------------------------------------- building
function tryBuild(spot, type) {
  const def = TOWERS[type];
  if (!spot) return;
  if (sim.towerAt(spot.x, spot.y)) { sfx('deny'); toast('That site is already built on.'); return; }
  if (!sim.canAfford(def.cost)) { sfx('deny'); toast(`${def.name} costs ${def.cost} gold - you have ${sim.gold}.`); return; }
  pushUndo();
  const ok = sim.applyOrder({ wave: sim.wave, action: 'build', tower: type, x: spot.x, y: spot.y });
  if (ok === 'ok') {
    sfx('build');
    ui.selectedTower = sim.towers[sim.towers.length - 1];
    ui.buildType = null;
    refreshPalette();
    refreshInspector();
  }
}

function tryUpgrade(tw) {
  if (!tw) return;
  const L = TOWERS[tw.type].levels[tw.lvl];
  if (!L.upCost) { sfx('deny'); toast('Already at maximum depth.'); return; }
  if (!sim.canAfford(L.upCost)) { sfx('deny'); toast(`${L.upName} costs ${L.upCost} gold - you have ${sim.gold}.`); return; }
  pushUndo();
  const ok = sim.applyOrder({ wave: sim.wave, action: 'upgrade', tower: tw.type, x: tw.x, y: tw.y });
  if (ok === 'ok') { sfx('upgrade'); refreshInspector(); refreshPalette(); }
}

function trySell(tw) {
  if (!tw) return;
  pushUndo();
  const ok = sim.applyOrder({ wave: sim.wave, action: 'sell', tower: tw.type, x: tw.x, y: tw.y });
  if (ok === 'ok') {
    sfx('sell');
    ui.selectedTower = null;
    refreshPalette(); refreshInspector();
  }
}

// ------------------------------------------------------------------- HUD
function buildPalette() {
  const el = $('#palette');
  el.innerHTML = '';
  for (const def of TOWER_LIST) {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.id = def.id;
    card.innerHTML = `<span class="sw" style="background:${def.color};color:${def.color}"></span>
      <span class="tx"><span class="nm">${def.name}</span><br><span class="pr">${def.cost}g</span></span>
      <span class="hk">${def.hotkey}</span>`;
    card.addEventListener('click', () => {
      ui.buildType = ui.buildType === def.id ? null : def.id;
      ui.selectedTower = null;
      sfx('click');
      refreshPalette(); refreshInspector();
    });
    el.appendChild(card);
  }
}

function refreshPalette() {
  for (const card of document.querySelectorAll('#palette .card')) {
    const def = TOWERS[card.dataset.id];
    card.classList.toggle('sel', ui.buildType === def.id);
    card.classList.toggle('cant', sim.gold < def.cost);
  }
}

function refreshInspector() {
  const body = $('#inspector-body');
  const title = $('#inspector-title');
  const tw = ui.selectedTower;
  if (!tw) {
    title.textContent = ui.buildType ? `BUILDING ${TOWERS[ui.buildType].name.toUpperCase()}` : 'SELECT A TOWER';
    if (ui.buildType) {
      const def = TOWERS[ui.buildType];
      body.innerHTML = `<p class="muted">${def.blurb}</p>
        <div class="kv"><span>Cost</span><b style="color:var(--gold)">${def.cost}g</b></div>
        <div class="kv"><span>Role</span><b>${def.role}</b></div>
        <div class="kv"><span>Damage</span><b>${def.levels[0].dmg || 'aura'}</b></div>
        <p class="muted" style="margin-top:8px">Click a glowing site on the trench to build. ESC cancels.</p>`;
    } else {
      body.innerHTML = `<p class="muted">Click a card, then a glowing site on the trench. Click a built tower to inspect it.</p>
        <div class="chipline">
          <span class="chip">1-8 pick</span><span class="chip">Space pause</span><span class="chip">F speed</span>
          <span class="chip">Enter call wave</span><span class="chip">U upgrade</span><span class="chip">X sell</span>
          <span class="chip">Z undo (paused)</span><span class="chip">T target</span>
        </div>`;
    }
    return;
  }
  const def = TOWERS[tw.type];
  const L = def.levels[tw.lvl];
  const st = sim.stats4(tw);
  title.textContent = def.name.toUpperCase() + '  LV' + (tw.lvl + 1);
  const dps = L.behavior === 'aura' || L.behavior === 'censer' || L.behavior === 'snare'
    ? 'aura' : (st.dmg * st.rate).toFixed(1);
  let html = `<div class="kv"><span>Role</span><b>${def.role}</b></div>
    <div class="kv"><span>Damage</span><b>${L.dmg || '-'} ${L.dmgType || ''}</b></div>
    <div class="kv"><span>Rate</span><b>${L.rate ? L.rate.toFixed(2) + '/s' : '-'}</b></div>
    <div class="kv"><span>Range</span><b>${L.range ? L.range.toFixed(1) + ' cells' : '-'}</b></div>
    <div class="kv"><span>Effective dps</span><b>${dps}</b></div>
    <div class="kv"><span>Kills</span><b>${tw.kills || 0}</b></div>
    <div class="kv"><span>Damage dealt</span><b>${Math.round(tw.dealt || 0)}</b></div>`;
  if (tw.buffed) html += `<div class="kv"><span>Censer buff</span><b style="color:var(--green)">active</b></div>`;
  if (L.upCost) {
    const nx = def.levels[tw.lvl + 1];
    html += `<div class="updesc"><b>${nx.upName} (${L.upCost}g)</b><br>${nx.upDesc}</div>`;
  } else {
    html += `<div class="updesc"><b>Fully upgraded</b></div>`;
  }
  html += `<div class="chipline">`;
  for (const p of [['first', 'First'], ['last', 'Last'], ['strong', 'Strong'], ['close', 'Close']]) {
    html += `<span class="chip ${tw.priority === p[0] ? 'on' : ''}" data-pri="${p[0]}">${p[1]}</span>`;
  }
  html += `</div>`;
  html += `<div class="btnrow">
      <button class="btn" id="btn-up" ${L.upCost ? '' : 'disabled'}>UPGRADE ${L.upCost ? '(' + L.upCost + 'g)' : ''}</button>
      <button class="btn warn" id="btn-sell">SELL (${Math.floor((tw.spent || 0) * 0.6)}g)</button>
    </div>`;
  body.innerHTML = html;
  const up = $('#btn-up'); if (up) up.addEventListener('click', () => tryUpgrade(tw));
  const sell = $('#btn-sell'); if (sell) sell.addEventListener('click', () => trySell(tw));
  for (const chip of body.querySelectorAll('[data-pri]')) {
    chip.addEventListener('click', () => {
      tw.priority = chip.dataset.pri;
      sfx('click');
      refreshInspector();
    });
  }
}

function refreshStats() {
  $('#stat-lives').querySelector('b').textContent = sim.lives;
  $('#stat-lives').classList.toggle('low', sim.lives <= 5);
  $('#stat-gold').querySelector('b').textContent = sim.gold;
  $('#stat-wave').querySelector('b').textContent = `${sim.wave}/${TOTAL_WAVES}`;
  $('#stat-kills').querySelector('b').textContent = sim.stats.kills;
}

function refreshLog() {
  const el = $('#log');
  const evs = sim.events;
  if (evs.length === ui.lastLogLen) return;
  for (let i = ui.lastLogLen; i < evs.length; i++) {
    const e = evs[i];
    const d = document.createElement('div');
    d.className = e.type;
    d.textContent = e.text;
    el.insertBefore(d, el.firstChild);
  }
  ui.lastLogLen = evs.length;
  while (el.children.length > 60) el.removeChild(el.lastChild);
}

const ENEMY_COLOR = {
  brinworm: '#d79ad8', brinling: '#c98cc8', medusa: '#b79bff', crab: '#c2724a',
  squid: '#9b6fd8', anglerling: '#8fe0a8', drifter: '#b6e884', crawler: '#ff8a4a',
  gulper: '#9fb0c4', ghostray: '#c8f4ff', broodmother: '#b07fd0', hulk: '#c8d6e0', leviathan: '#ff6a4a',
};

function refreshPreview() {
  const next = Math.min(sim.maxWave, sim.wave + (sim.state === 'wave' ? 1 : 1));
  const def = WAVES[next - 1];
  const el = $('#preview');
  if (!def) { el.innerHTML = '<div class="title">NO MORE WAVES</div>'; return; }
  const counts = new Map();
  for (const g of def.groups) counts.set(g.type, (counts.get(g.type) || 0) + g.count);
  let html = `<div class="title">WAVE ${next}</div>`;
  for (const [type, n] of counts) {
    const c = ENEMY_COLOR[type] || '#9fd4e6';
    html += `<div class="row"><span class="dot" style="background:${c};color:${c}"></span>` +
      `${ENEMIES[type].name} <span class="ct">x${n}</span></div>`;
  }
  el.innerHTML = html;
}

function banner(text, danger) {
  const b = $('#wave-banner');
  b.textContent = text;
  b.className = danger ? 'show danger' : 'show';
  setTimeout(() => { b.className = ''; }, 2400);
}

// ------------------------------------------------------------------ input
cv.addEventListener('mousemove', (ev) => {
  ui.hoverSpot = spotFromEvent(ev);
  const r = cv.getBoundingClientRect();
  ui.hoverTower = towerAtCanvas((ev.clientX - r.left) / (r.width / CANVAS_W), (ev.clientY - r.top) / (r.height / CANVAS_H));
});
cv.addEventListener('mouseleave', () => { ui.hoverSpot = null; ui.hoverTower = null; });
cv.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  ui.buildType = null; ui.selectedTower = null;
  refreshPalette(); refreshInspector();
});
cv.addEventListener('click', (ev) => {
  resumeAudio();
  const r = cv.getBoundingClientRect();
  const px = (ev.clientX - r.left) / (r.width / CANVAS_W);
  const py = (ev.clientY - r.top) / (r.height / CANVAS_H);
  const tw = towerAtCanvas(px, py);
  if (tw) {
    ui.selectedTower = tw;
    ui.buildType = null;
    refreshPalette(); refreshInspector();
    sfx('click');
    return;
  }
  if (ui.buildType) {
    const spot = spotFromEvent(ev);
    if (spot) tryBuild(spot, ui.buildType);
  } else {
    ui.selectedTower = null;
    refreshInspector();
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  resumeAudio();
  const k = ev.key.toLowerCase();
  const byKey = Object.values(TOWERS).find(t => t.hotkey === k);
  if (byKey) {
    ui.buildType = ui.buildType === byKey.id ? null : byKey.id;
    ui.selectedTower = null;
    sfx('click');
    refreshPalette(); refreshInspector();
    return;
  }
  switch (k) {
    case ' ': ev.preventDefault(); togglePause(); break;
    case 'escape': ui.buildType = null; ui.selectedTower = null; refreshPalette(); refreshInspector(); break;
    case 'f': cycleSpeed(); break;
    case 'enter': startWaveNow(); break;
    case 'u': tryUpgrade(ui.selectedTower); break;
    case 'x': trySell(ui.selectedTower); break;
    case 'z': undo(); break;
    case 't': {
      if (!ui.selectedTower) break;
      const order = ['first', 'last', 'strong', 'close'];
      ui.selectedTower.priority = order[(order.indexOf(ui.selectedTower.priority) + 1) % 4];
      sfx('click'); refreshInspector();
      break;
    }
    case 'm': {
      const m = toggleMute();
      $('#btn-sound').classList.toggle('off', m);
      $('#btn-sound').textContent = m ? 'MUTED' : 'SOUND';
      break;
    }
  }
});

$('#btn-pause').addEventListener('click', togglePause);
$('#btn-speed').addEventListener('click', cycleSpeed);
$('#btn-start').addEventListener('click', startWaveNow);
$('#btn-undo').addEventListener('click', undo);
$('#btn-sound').addEventListener('click', () => {
  const m = toggleMute();
  $('#btn-sound').classList.toggle('off', m);
  $('#btn-sound').textContent = m ? 'MUTED' : 'SOUND';
});

function togglePause() {
  ui.paused = !ui.paused;
  if (!ui.paused) ui.undoStack.length = 0;   // undo only lives inside one pause
  $('#btn-pause').classList.toggle('on', ui.paused);
  $('#btn-pause').textContent = ui.paused ? 'RESUME' : 'PAUSE';
  toast(ui.paused ? 'PAUSED - build, upgrade, sell. Z undoes inside this pause.' : 'Running.');
}
function cycleSpeed() {
  ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 3 : 1;
  $('#btn-speed').innerHTML = ui.speed + '&times;';
  $('#btn-speed').classList.toggle('on', ui.speed > 1);
  sfx('click');
}
function startWaveNow() {
  if (sim.state === 'prep') {
    sim.prepTimer = 0;
    sfx('wave');
  }
}

// ------------------------------------------------------------------ loop
let acc = 0, last = performance.now(), rafId = 0;

function frame(now) {
  rafId = requestAnimationFrame(frame);
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;

  if (!ui.paused) {
    const scaled = dt * ui.speed;
    acc += scaled;
    let steps = 0;
    while (acc >= DT && steps < 12) {
      sim.step(DT);
      acc -= DT;
      steps++;
    }
    if (steps >= 12) acc = 0;
  }

  // drain effects
  if (sim.fx.length) {
    for (const f of sim.fx) handleFx(f);
    fx.push(...sim.fx);
    sim.fx.length = 0;
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    fx[i].life = (fx[i].life || 0.6) - dt;
    if (fx[i].life <= 0) fx.splice(i, 1);
  }

  render(sim, ui, fx, now / 1000);
  refreshStats();
  refreshLog();
  refreshPalette();
  refreshPreview();

  if (ui.autopilot) autopilotTick();
}

let lastWaveSeen = 0;
function handleFx(f) {
  switch (f.kind) {
    case 'shot': sfx('shot'); break;
    case 'zap': sfx('zap'); break;
    case 'boom': sfx('boom'); break;
    case 'harpoon': sfx('harpoon'); break;
    case 'kill': sfx('kill'); break;
    case 'leak': sfx('leak'); banner('LEAK', true); break;
    case 'build': sfx('build'); break;
    case 'upgrade': sfx('upgrade'); break;
    case 'wave': {
      const isBoss = WAVES[f.wave - 1] && WAVES[f.wave - 1].groups.some(g => ENEMIES[g.type] && ENEMIES[g.type].hp > 2000);
      banner(isBoss ? `WAVE ${f.wave} - LEVIATHAN` : `WAVE ${f.wave}`, isBoss);
      sfx(isBoss ? 'boss' : 'wave');
      break;
    }
    case 'lost': sfx('lose'); banner('HATCHERY BREACHED', true); break;
    case 'won': sfx('win'); banner('HATCHERY HELD', false); break;
  }
}

// ------------------------------------------------------------- autopilot
let autoWave = 0;
function autopilotTick() {
  if (sim.state === 'prep' && autoWave < sim.wave + 1) autoWave = sim.wave + 1;
  if (sim.state === 'prep' && autoWave === sim.wave + 1) {
    const orders = planWave(sim, autoWave) || [];
    for (const o of orders) sim.applyOrder(o);
    autoWave++;
  }
  if (sim.state === 'won' || sim.state === 'lost') {
    // restart for the next loop of the film
    setTimeout(() => location.reload(), 6000);
  }
}

// ------------------------------------------------------------------ boot
// Keep the 1920x1080 layout intact on any window size.
function fitScreen() {
  const app = $('#app');
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080, 1);
  app.style.transform = `scale(${s})`;
  const w = 1920 * s, h = 1080 * s;
  app.style.marginLeft = Math.max(0, (window.innerWidth - w) / 2) + 'px';
  app.style.marginTop = Math.max(0, (window.innerHeight - h) / 2) + 'px';
}
window.addEventListener('resize', fitScreen);
fitScreen();

buildPalette();
refreshInspector();
refreshStats();

initAudio();
resumeAudio();
setTimeout(resumeAudio, 400);
setTimeout(resumeAudio, 1500);
window.addEventListener('pointerdown', resumeAudio);
window.addEventListener('keydown', resumeAudio);
document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeAudio(); });

if (FILM) {
  // Fast-forward the real simulation to a busy moment, then play it live.
  const target = 18;
  for (let w = 1; w <= target; w++) {
    if (sim.state === 'lost' || sim.state === 'won') break;
    sim.startWave(w);
    for (const o of planWave(sim, w) || []) sim.applyOrder(o);
    let guard = 0;
    while (sim.state === 'wave' && guard++ < 60 * 90) sim.step(DT);
  }
  autoWave = sim.wave + 1;
  $('#btn-speed').innerHTML = ui.speed + '&times;';
  toast(' ');
}

requestAnimationFrame(frame);

// ------------------------------------------------------------- script API
window.__td = {
  version: 1,
  play: (seed, orders) => play(seed, orders || []),
  towers: TOWER_LIST.map(t => ({
    id: t.id, name: t.name, cost: t.cost, hotkey: t.hotkey, role: t.role, blurb: t.blurb,
    upgrades: t.levels.slice(0, -1).map((l, i) => ({
      name: t.levels[i + 1].upName, cost: l.upCost, desc: t.levels[i + 1].upDesc,
    })),
  })),
  spots: SPOTS.map(s => ({ id: s.id, x: s.x, y: s.y })),
  towerCosts: Object.fromEntries(TOWER_LIST.map(t => [t.id, t.cost])),
  waveCount: TOTAL_WAVES,
  audio: audioState,
  state: () => ({ wave: sim.wave, lives: sim.lives, gold: sim.gold, towers: sim.towers.length, paused: ui.paused }),
};
