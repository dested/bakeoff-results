const UI = {
  canvas: null, ctx: null, dpr: 1, scale: 1, ox: 0, oy: 0,
  game: null, film: false, filmSpeed: 27.5, mode: 'title', paused: true,
  speed: 1, shop: null, selectedTower: null, hover: null, hoverBtn: null,
  undoStack: [], upgradeRows: [], help: false, buttons: [], message: '', messageT: 0,
  lastFrame: 0, acc: 0, running: true, startedAt: 0,
};

function snapshot() {
  const g = UI.game;
  return {
    credits: g.credits, spent: g.spent,
    towers: g.towers.map((t) => ({ id: t.id, x: t.x, y: t.y, ups: [...t.ups], cd: t.cd, damage: t.damage, shots: t.shots })),
  };
}
function restore(s) {
  const g = UI.game;
  g.credits = s.credits; g.spent = s.spent;
  g.towers = s.towers.map((z) => ({
    id: z.id, def: TD[z.id], x: z.x, y: z.y, px: cx(z.x), py: cy(z.y),
    ups: new Set(z.ups), cd: z.cd, fireMul: 1, dmgMul: 1, rangeMul: 1, linked: 0,
    grove: 0, suppressed: false, pulse: 0, flash: 0, target: null, shots: z.shots, damage: z.damage,
  }));
  g.bySpot = new Map(g.towers.map((t) => [t.x + ',' + t.y, t]));
  g.nets = [];
  UI.selectedTower = null;
}
function say(s) { UI.message = s; UI.messageT = 2.2; }
function pushUndo() { if (UI.paused && !UI.film) UI.undoStack.push(snapshot()); }
function doOrder(o) {
  const g = UI.game;
  if (o.action === 'build' || o.action === 'upgrade' || o.action === 'sell') pushUndo();
  const r = g.order(o);
  if (!r.ok) { Sound.cue('deny'); say('CANNOT: ' + r.why); }
  else if (o.action === 'build') { UI.selectedTower = g.bySpot.get(o.x + ',' + o.y); }
  return r;
}
function undo() {
  if (UI.film) return;
  if (!UI.paused) { say('UNDO ONLY WHILE PAUSED'); Sound.cue('deny'); return; }
  if (!UI.undoStack.length) { say('NOTHING TO UNDO THIS PAUSE'); Sound.cue('deny'); return; }
  restore(UI.undoStack.pop());
  Sound.cue('undo'); say('UNDONE');
}
function buildButtons() {
  const B = [];
  const add = (id, x, y, w, h, label, opt) => B.push(Object.assign({ id, x, y, w, h, label, zone: 'hud', size: 12 }, opt || {}));
  add('pause', 900, 20, 96, 32, UI.paused && !UI.film ? '▶  RUN' : '⏸  PAUSE', { active: UI.paused && !UI.film });
  add('s1', 1004, 20, 44, 32, '1×', { active: UI.speed === 1 && !UI.film });
  add('s2', 1052, 20, 44, 32, '2×', { active: UI.speed === 2 && !UI.film });
  add('s4', 1100, 20, 44, 32, '4×', { active: UI.speed === 4 && !UI.film });
  add('undo', 1152, 20, 96, 32, '↶  UNDO', { active: UI.undoStack.length > 0 });
  add('next', 900, 60, 112, 32, 'NEXT  ▶', { active: UI.game.phase === 'ready' });
  add('mute', 1020, 60, 96, 32, Sound.muted ? '♪  OFF' : '♪  SOUND', { active: !Sound.muted });
  add('help', 1124, 60, 124, 32, '?  CODEX');
  UI.buttons = B;
}
function setSpeed(s) { if (!UI.film) { UI.speed = s; Sound.cue('select'); } }
function togglePause() {
  if (UI.film || UI.mode !== 'play') return;
  if (UI.game.phase === 'ready') { nextWave(); return; }
  UI.paused = !UI.paused;
  if (!UI.paused) UI.undoStack = [];
  Sound.cue('select');
}
function nextWave() {
  const g = UI.game;
  if (UI.film) return;
  if (g.phase === 'ready') { g.startWave(); UI.paused = false; UI.undoStack = []; Sound.cue('wave'); }
  else if (UI.paused) { UI.paused = false; UI.undoStack = []; }
}
function restart() {
  const opts = { captureEvents: true, autoAdvance: UI.film };
  if (UI.film) opts.orders = window.__FILM_ORDERS || [];
  UI.game = new Game(1, opts);
  UI.paused = UI.film ? false : true;
  UI.mode = 'play'; UI.speed = UI.film ? UI.filmSpeed : 1;
  UI.undoStack = []; UI.selectedTower = null; UI.shop = null; UI.acc = 0; UI.help = false;
  FX.shots.length = 0; FX.rings.length = 0; FX.parts.length = 0; FX.texts.length = 0;
  FX.waveBanner = 0;
}
function begin() {
  if (UI.mode !== 'title') return;
  UI.mode = 'play';
  UI.paused = true;
  Sound.init(); Sound.unlock();
}
function gridAt(lx, ly) {
  if (lx < FIELD_X || ly < FIELD_Y || lx >= FIELD_X + FIELD_W || ly >= FIELD_Y + FIELD_H) return null;
  return { x: Math.floor((lx - FIELD_X) / CELL), y: Math.floor((ly - FIELD_Y) / CELL) };
}
function logical(e) {
  const r = UI.canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - UI.ox) / UI.scale, y: (e.clientY - r.top - UI.oy) / UI.scale };
}
function hitBtn(l) { for (const b of UI.buttons) if (l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h) return b; return null; }
function clickBtn(b) {
  switch (b.id) {
    case 'pause': togglePause(); break;
    case 's1': setSpeed(1); break;
    case 's2': setSpeed(2); break;
    case 's4': setSpeed(4); break;
    case 'undo': undo(); break;
    case 'next': nextWave(); break;
    case 'mute': Sound.setMuted(!Sound.muted); break;
    case 'help': UI.help = !UI.help; Sound.cue('select'); break;
  }
}
function onClick(e) {
  Sound.init(); Sound.unlock();
  if (UI.mode === 'title') { begin(); return; }
  if (UI.mode === 'over') return;
  const l = logical(e);
  const b = hitBtn(l);
  if (b) { clickBtn(b); return; }
  if (UI.help) { UI.help = false; return; }
  if (l.x >= 1250 && l.x <= 1592 && l.y >= 120 && l.y <= 840) {
    for (let i = 0; i < TOWERS.length; i++) {
      const y = 242 + i * 32;
      if (l.y >= y && l.y <= y + 29 && l.x >= 1262 && l.x <= 1578) {
        UI.shop = UI.shop === TOWERS[i].id ? null : TOWERS[i].id;
        UI.selectedTower = null;
        Sound.cue('select');
        return;
      }
    }
    for (const r of UI.upgradeRows) {
      if (l.x >= r.x && l.x <= r.x + r.w && l.y >= r.y && l.y <= r.y + r.h) {
        if (r.tower.ups.has(r.id)) { say('ALREADY OWNED'); return; }
        doOrder({ action: 'upgrade', tower: r.id, x: r.tower.x, y: r.tower.y });
        return;
      }
    }
    return;
  }
  const g = gridAt(l.x, l.y);
  if (!g) { UI.selectedTower = null; return; }
  const k = g.x + ',' + g.y;
  const t = UI.game.bySpot.get(k);
  if (UI.shop && !t) { doOrder({ action: 'build', tower: UI.shop, x: g.x, y: g.y }); return; }
  if (t) { UI.selectedTower = t; UI.shop = null; Sound.cue('select'); }
  else { UI.selectedTower = null; }
}
function onMove(e) {
  const l = logical(e);
  UI.hover = gridAt(l.x, l.y);
  UI.hoverBtn = hitBtn(l) ? hitBtn(l).id : null;
}
function onContext(e) {
  e.preventDefault();
  if (UI.mode !== 'play' || UI.film) return;
  const l = logical(e), g = gridAt(l.x, l.y);
  if (!g) return;
  const t = UI.game.bySpot.get(g.x + ',' + g.y);
  if (t) { doOrder({ action: 'sell', tower: t.id, x: t.x, y: t.y }); UI.selectedTower = null; }
}
function onKey(e) {
  Sound.init(); Sound.unlock();
  const k = e.key;
  if (UI.mode === 'title') { if (k === 'Enter' || k === ' ') { e.preventDefault(); begin(); } return; }
  if (k === 'r' || k === 'R') { restart(); return; }
  if (k === 'h' || k === 'H' || k === '?') { UI.help = !UI.help; return; }
  if (k === 'Escape') { UI.help = false; UI.shop = null; UI.selectedTower = null; return; }
  if (k === 'm' || k === 'M') { Sound.setMuted(!Sound.muted); return; }
  if (e.ctrlKey && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; }
  if (UI.film) return;
  if (k === ' ') { e.preventDefault(); togglePause(); return; }
  if (k === 'n' || k === 'N') { nextWave(); return; }
  if (k === 'u' || k === 'U') {
    const t = UI.selectedTower;
    if (!t) { say('SELECT A TOWER FIRST'); return; }
    const u = UPG_FOR(t.id).find((z) => !t.ups.has(z.id));
    if (!u) { say('NO UPGRADES LEFT'); return; }
    doOrder({ action: 'upgrade', tower: u.id, x: t.x, y: t.y });
    return;
  }
  if (k === 's' || k === 'S' || k === 'Delete' || k === 'Backspace') {
    const t = UI.selectedTower;
    if (t) { doOrder({ action: 'sell', tower: t.id, x: t.x, y: t.y }); UI.selectedTower = null; }
    return;
  }
  if (k === '[') { setSpeed(UI.speed === 4 ? 2 : UI.speed === 2 ? 1 : 1); return; }
  if (k === ']') { setSpeed(UI.speed === 1 ? 2 : 4); return; }
  if (k >= '1' && k <= '7') {
    const t = TOWERS[+k - 1];
    UI.shop = UI.shop === t.id ? null : t.id;
    UI.selectedTower = null;
    Sound.cue('select');
  }
}
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  UI.dpr = dpr;
  UI.canvas.width = Math.round(w * dpr);
  UI.canvas.height = Math.round(h * dpr);
  UI.canvas.style.width = w + 'px'; UI.canvas.style.height = h + 'px';
  UI.scale = Math.min(w / VW, h / VH);
  UI.ox = (w - VW * UI.scale) / 2;
  UI.oy = (h - VH * UI.scale) / 2;
}
function frame(ts) {
  const dt = Math.min(UI.film ? 0.25 : 0.08, (ts - UI.lastFrame) / 1000 || 0);
  UI.lastFrame = ts;
  Render.time += dt;
  Sound.pulse *= 0.92;
  UI.messageT = Math.max(0, UI.messageT - dt);
  if (UI.film && Sound.ctx && Sound.ctx.state !== 'running' && ts - UI.startedAt < 8000) Sound.unlock();
  const g = UI.game;
  if (UI.mode === 'play' && !UI.paused && !UI.help && !g.over) {
    UI.acc += dt * (UI.film ? UI.filmSpeed : UI.speed);
    let steps = 0;
    const maxSteps = UI.film ? 600 : 30;
    while (UI.acc >= DT && steps < maxSteps) {
      g.step(DT);
      FX.handle(g.events, g, UI);
      g.events.length = 0;
      UI.acc -= DT;
      steps++;
      if (g.over) break;
    }
    if (steps === maxSteps) UI.acc = 0;
    for (const e of g.events) FX.handle([e], g, UI);
    g.events.length = 0;
  } else {
    FX.handle(g.events, g, UI);
    g.events.length = 0;
  }
  if (g.over && UI.mode === 'play') UI.mode = 'over';
  for (const e of g.events) FX.handle([e], g, UI);
  FX.update(dt);
  buildButtons();
  UI.upgradeRows = [];

  const c = UI.ctx;
  c.setTransform(UI.dpr, 0, 0, UI.dpr, 0, 0);
  c.fillStyle = '#030e0e';
  c.fillRect(0, 0, UI.canvas.width, UI.canvas.height);
  c.translate(UI.ox, UI.oy);
  c.scale(UI.scale, UI.scale);
  c.save();
  c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
  Render.background(c);
  Render.field(c, g, UI);
  Render.towers(c, g, UI);
  Render.clouds(c, g);
  FX.draw(c);
  Render.enemies(c, g);
  const forecast = Render.danger(c, g);
  Render.hoverGhost(c, g, UI);
  Render.hud(c, g, UI, UI.buttons);
  Render.panel(c, g, UI, forecast);
  Render.bottom(c, g, UI);
  if (UI.help) Render.codex(c);
  Render.overlay(c, g, UI);
  if (UI.messageT > 0) {
    c.globalAlpha = Math.min(1, UI.messageT);
    fillRR(c, FIELD_X + 400, 790, 400, 34, 8, 'rgba(8,30,28,0.9)');
    txt(c, UI.message, FIELD_X + 600, 807, 12, PAL.gold, 'center', 700);
    c.globalAlpha = 1;
  }
  c.restore();
  requestAnimationFrame(frame);
}
function init() {
  const params = new URLSearchParams(location.search);
  UI.film = params.get('film') === '1';
  UI.filmSpeed = Number(window.__FILM_SPEED) || 27.5;
  UI.canvas = document.getElementById('screen');
  UI.ctx = UI.canvas.getContext('2d', { alpha: false });
  resize();
  window.addEventListener('resize', resize);
  UI.canvas.addEventListener('mousemove', onMove);
  UI.canvas.addEventListener('click', onClick);
  UI.canvas.addEventListener('contextmenu', onContext);
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', () => { Sound.init(); Sound.unlock(); }, { once: true });
  const opts = { captureEvents: true, autoAdvance: UI.film };
  if (UI.film) opts.orders = window.__FILM_ORDERS || [];
  UI.game = new Game(1, opts);
  UI.mode = 'title';
  UI.paused = !UI.film;
  UI.speed = UI.film ? UI.filmSpeed : 1;
  UI.startedAt = performance.now();
  Sound.init(); Sound.unlock();
  if (UI.film) setTimeout(() => { if (UI.mode === 'title') { UI.mode = 'play'; UI.paused = false; Sound.cue('wave'); } }, 1400);
  window.__td = {
    play,
    towers: towerInfo(),
    spots: SPOTS.map((s) => ({ x: s.x, y: s.y })),
    towerIds: TOWERS.map((t) => t.id),
    costs: Object.fromEntries(TOWERS.map((t) => [t.id, t.cost])),
    towersById: Object.fromEntries(towerInfo().map((t) => [t.id, t])),
    upgrades: UPGRADES.map((u) => ({ id: u.id, tower: u.tower, name: u.name, cost: u.cost, desc: u.desc })),
    enemies: Object.keys(ENEMIES),
    waves: WAVES.length,
    seed: 1,
    state: () => ({ wave: UI.game.wave, lives: UI.game.lives, credits: UI.game.credits, won: UI.game.won, over: UI.game.over, towers: UI.game.towers.length, phase: UI.game.phase }),
    debug: () => ({ renderTime: Render.time, simTime: UI.game.t, acc: UI.acc, filmSpeed: UI.filmSpeed, paused: UI.paused, mode: UI.mode, enemies: UI.game.enemies.length, shots: FX.shots.length, parts: FX.parts.length, rings: FX.rings.length, audio: Sound.ctx ? Sound.ctx.state : 'none', muted: Sound.muted }),
    lastRun: () => {
      const g = Game.last;
      if (!g) return null;
      return { wave: g.wave, lives: g.lives, won: g.won, kills: g.kills, leaks: g.leaks, waveCredits: g.waveCredits, orderLog: g.orderLog, stats: g.stats, time: g.t };
    },
    ui,
  };
  requestAnimationFrame(frame);
}
const ui = UI;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
