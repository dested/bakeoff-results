/* REEFKEEP — bootstrap, game loop, input, film mode, __td API. */
(function () {
  'use strict';
  const D = window.TD_DATA, E = window.TD_ENGINE;
  const audio = window.TD_AUDIO;
  const params = new URLSearchParams(location.search);
  const FILM = params.get('film') === '1';

  // ---------- __td scripting API ----------
  window.__td = {
    play: (seed, orders) => E.play(seed, orders || []),
    towers: D.TOWER_ORDER.map(id => ({ id, name: D.TOWERS[id].name, cost: D.TOWERS[id].cost, desc: D.TOWERS[id].desc, hotkey: D.TOWERS[id].hotkey })),
    spots: D.SPOTS.map(s => ({ x: s.x, y: s.y })),
    _game: () => game,
  };

  const canvas = document.getElementById('game');
  const renderer = new window.TD_RENDER.Renderer(canvas);
  const ui = new window.TD_UI.UI();
  const OY = window.TD_RENDER.OY;

  // ---------- state ----------
  let game = null;
  let running = false;      // menu shown or not
  let paused = false;
  let speed = 1;
  const SPEEDS = [1, 2, 4];
  let shopSel = null;        // tower id chosen in shop
  let selected = null;      // tower object selected on board
  let hoverSpot = null;
  let undoStack = [];
  let buildTimer = 0;       // countdown in build phase (UI mode)
  let filmOrders = null, filmIdx = 0, filmSeed = 1, filmRestart = 0;

  function newGame(seed) {
    game = new E.Game(seed);
    paused = false; shopSel = null; selected = null; hoverSpot = null;
    undoStack = []; buildTimer = FILM ? 1.2 : 9;
    filmIdx = 0;
    renderer.particles.length = 0; renderer.effects.length = 0; renderer.texts.length = 0;
    ui.hideGameOver(); ui.setShopSel(null); ui.logEl.innerHTML = '';
    ui.log(`Seed ${seed}. The channel is quiet... for now.`, 'info');
    ui.setUndoEnabled(false);
  }

  // ---------- orders / actions ----------
  function snapshot() {
    return {
      gold: game.gold,
      towers: [...game.towers.values()].map(t => ({ type: t.type, tier: t.tier, x: t.x, y: t.y, invested: t.invested, targetMode: t.targetMode, dmgDealt: t.dmgDealt })),
    };
  }
  function restore(s) {
    game.gold = s.gold;
    game.towers.clear();
    for (const t of s.towers) {
      game.towers.set(t.x + ',' + t.y, {
        id: 0, type: t.type, tier: t.tier, x: t.x, y: t.y,
        px: D.tileCenter(t.x, t.y).x, py: D.tileCenter(t.x, t.y).y,
        cd: 0, invested: t.invested, stun: 0, pulse: 0, targetMode: t.targetMode, flash: 0, dmgDealt: t.dmgDealt || 0, currentTarget: null,
      });
    }
    selected = null;
  }
  function canMutate() { return game && !game.over && (game.phase === 'build' || paused); }

  function doOrder(o) {
    if (!canMutate()) { ui.log('You can only build while paused or between waves.', 'bad'); return false; }
    if (paused) undoStack.push(snapshot());
    const ok = game.applyOrder(o);
    if (ok) {
      if (o.action === 'build') audio.build();
      else if (o.action === 'upgrade') audio.upgrade();
      else audio.sell();
      ui.setUndoEnabled(paused && undoStack.length > 0);
    } else if (paused) undoStack.pop();
    return ok;
  }

  function undo() {
    if (!paused || undoStack.length === 0) return;
    restore(undoStack.pop());
    audio.undo();
    ui.setUndoEnabled(undoStack.length > 0);
    ui.log('Undone.', 'info');
  }

  // ---------- input ----------
  function canvasPos(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (canvas.width / r.width), y: (ev.clientY - r.top) * (canvas.height / r.height) };
  }
  function spotAt(px, py) {
    const c = Math.floor(px / D.TILE), r = Math.floor((py - OY) / D.TILE);
    return D.SPOTS.find(s => s.x === c && s.y === r) || null;
  }
  canvas.addEventListener('mousemove', ev => {
    const p = canvasPos(ev);
    hoverSpot = p.x <= D.BOARD_W ? spotAt(p.x, p.y) : null;
  });
  canvas.addEventListener('mouseleave', () => hoverSpot = null);
  canvas.addEventListener('click', ev => {
    audio.ensure();
    if (!running || !game || game.over) return;
    const p = canvasPos(ev);
    if (p.x > D.BOARD_W) return;
    const spot = spotAt(p.x, p.y);
    if (!spot) { selected = null; shopSel = null; ui.setShopSel(null); return; }
    const tw = game.towerAt(spot.x, spot.y);
    if (tw) { selected = tw; shopSel = null; ui.setShopSel(null); audio.ui(); return; }
    if (shopSel) {
      if (doOrder({ action: 'build', tower: shopSel, x: spot.x, y: spot.y })) {
        ui.log(`Built ${D.TOWERS[shopSel].name} at (${spot.x},${spot.y}).`, 'good');
      } else if (game.phase !== 'build' && !paused) {
        ui.log('Can only build between waves or while paused.', 'bad');
      } else if (game.gold < D.TOWERS[shopSel].cost) {
        ui.log(`Need ${D.TOWERS[shopSel].cost}g for a ${D.TOWERS[shopSel].name} — you have ${Math.floor(game.gold)}g.`, 'bad');
      }
    } else {
      selected = null;
    }
  });

  function selectShop(id) {
    shopSel = shopSel === id ? null : id;
    selected = null;
    ui.setShopSel(shopSel);
    audio.ui();
  }

  window.addEventListener('keydown', ev => {
    if (ev.repeat) return;
    audio.ensure();
    const k = ev.key.toLowerCase();
    if (!running) {
      if (k === 'enter' || k === ' ') { startFromMenu(); }
      return;
    }
    if (game && game.over && (k === 'enter' || k === ' ')) { ui.onAction('restart'); return; }
    if (k >= '1' && k <= '7') { selectShop(D.TOWER_ORDER[+k - 1]); return; }
    switch (k) {
      case ' ': ev.preventDefault(); togglePause(); break;
      case 'enter': if (game.phase === 'build' && !game.over) { startWave(); } else togglePause(); break;
      case 'f': cycleSpeed(); break;
      case 'p': togglePause(); break;
      case 'z': if (ev.ctrlKey || ev.metaKey || true) undo(); break;
      case 'u': if (selected) doOrder({ action: 'upgrade', x: selected.x, y: selected.y }); break;
      case 'x': if (selected) { if (doOrder({ action: 'sell', x: selected.x, y: selected.y })) { ui.log(`Sold for ${Math.floor(selected.invested * D.CONFIG.sellRate)}g.`, 'info'); selected = null; } } break;
      case 't': if (selected) { const modes = ['first', 'last', 'strong', 'close']; selected.targetMode = modes[(modes.indexOf(selected.targetMode) + 1) % modes.length]; audio.ui(); } break;
      case 'm': toggleMute(); break;
      case 'escape': selected = null; shopSel = null; ui.setShopSel(null); break;
      case 'h': document.getElementById('how').classList.toggle('hidden'); break;
    }
  });

  function startFromMenu() {
    if (running) return;
    running = true;
    ui.hideMenu();
    newGame(FILM ? 1 : (parseInt(params.get('seed')) || 1));
    if (FILM) { ui.showFilmTag(); speed = 8; ui.setSpeedLabel(8); }
    audio.ensure();
  }

  function togglePause() {
    if (!game || game.over) return;
    paused = !paused;
    if (!paused) { undoStack = []; ui.setUndoEnabled(false); }
    audio.ui();
  }
  function cycleSpeed() {
    const i = SPEEDS.indexOf(speed);
    speed = SPEEDS[(i + 1) % SPEEDS.length];
    ui.setSpeedLabel(speed);
    audio.ui();
  }
  let muted = false;
  function toggleMute() { muted = !muted; audio.setMuted(muted); ui.setMute(muted); }

  function startWave() {
    if (!game || game.over || game.phase !== 'build') return;
    buildTimer = 0;
    game.startNextWave();
    const w = D.WAVES[game.wave - 1];
    const boss = w.groups.some(g => D.ENEMIES[g.id].boss);
    ui.banner(`WAVE ${game.wave}`, boss ? '⚠ SHARK INBOUND ⚠' : `${w.groups.reduce((a, g) => a + g.n, 0)} invaders`);
    audio.waveStart(boss);
    ui.log(`Wave ${game.wave} begins${boss ? ' — a shark leads it!' : '.'}`, boss ? 'bad' : 'info');
  }

  ui.onPickTower = id => { audio.ensure(); if (running) selectShop(id); };
  ui.onAction = (a) => {
    audio.ensure();
    if (a === 'pause') { if (running) togglePause(); else startFromMenu(); }
    else if (a === 'speed') cycleSpeed();
    else if (a === 'next') { if (running && game.phase === 'build') startWave(); }
    else if (a === 'mute') toggleMute();
    else if (a === 'undo') undo();
    else if (a === 'target') { if (selected) { const modes = ['first', 'last', 'strong', 'close']; selected.targetMode = modes[(modes.indexOf(selected.targetMode) + 1) % modes.length]; } }
    else if (a === 'upgrade') { if (selected) doOrder({ action: 'upgrade', x: selected.x, y: selected.y }); }
    else if (a === 'sell') { if (selected && doOrder({ action: 'sell', x: selected.x, y: selected.y })) selected = null; }
    else if (a === 'start') startFromMenu();
    else if (a === 'restart') { newGame(FILM ? filmSeed : (parseInt(params.get('seed')) || 1)); }
  };

  // ---------- event drain ----------
  function drainEvents() {
    for (const ev of game.events) {
      renderer.handleEvent(ev);
      switch (ev.t) {
        case 'shoot': audio.shoot(ev.kind); break;
        case 'zap': audio.zap(); break;
        case 'beam': audio.beam(); break;
        case 'burst': audio.burst(); break;
        case 'root': audio.root(); break;
        case 'stunBlast': audio.stunBlast(); ui.log('Invader puffer popped — nearby towers stunned!', 'bad'); break;
        case 'hit': audio.hit(); break;
        case 'crit': audio.crit(); break;
        case 'die': audio.die(ev.boss); if (ev.bounty >= 8) renderer.addText(ev.x, ev.y - 8, `+${ev.bounty}g`, '#ffd76b', 13); if (ev.boss) ui.log(`Boss ${D.ENEMIES[ev.type].name} destroyed! +${ev.bounty}g`, 'good'); break;
        case 'leak': audio.leak(ev.leak); ui.log(`${D.ENEMIES[ev.type].name} slipped through the gate — ${ev.leak} ${ev.leak === 1 ? 'life' : 'lives'} lost. ${game.lives} left.`, 'bad'); break;
        case 'waveClear': audio.waveClear(); ui.log(`Wave ${ev.wave} cleared. +${ev.bonus}g bonus.`, 'good'); ui.banner(`WAVE ${ev.wave} CLEAR`, `+${ev.bonus}g`); break;
        case 'waveStart': break;
        case 'win': audio.win(); ui.showGameOver(true, 30, game.lives); ui.log('The reef survives all 30 waves!', 'good'); break;
        case 'lose': audio.lose(); ui.showGameOver(false, game.wave, game.lives); ui.log('The garden is overrun...', 'bad'); break;
      }
    }
    game.events.length = 0;
  }

  // ---------- film ----------
  async function loadFilmOrders() {
    try {
      const r = await fetch('film.json').catch(() => fetch('win.json'));
      filmOrders = (await r.json()).slice().sort((a, b) => a.wave - b.wave);
    } catch (e) {
      filmOrders = [];
    }
  }

  // ---------- main loop ----------
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!running || !game) return;
    if (!paused && !game.over) {
      acc += dt * speed;
      const step = E.DT;
      let n = 0;
      while (acc >= step && n < 600) { game.step(step); acc -= step; n++; }
      if (game.phase === 'build' && !game.over) {
        if (FILM) {
          buildTimer -= dt;
          if (buildTimer <= 0) { applyFilmOrders(); startWave(); }
        } else {
          buildTimer -= dt;
          if (buildTimer <= 0) startWave();
        }
      }
    }
    drainEvents();
    if (FILM && game.over) {
      filmRestart -= dt;
      if (filmRestart <= 0) {
        filmRestart = 4;
        filmSeed = filmSeed >= 5 ? 1 : filmSeed + 1;
        newGame(filmSeed);
      }
    }
    renderer.draw(game, { hoverSpot, shopSel, selected, paused }, dt);
    ui.update(game, selected, paused);
    ui.setBuildTimer(game.phase === 'build' && !game.over ? (FILM ? '' : `next wave in ${Math.max(0, buildTimer).toFixed(0)}s — or press ▶`) : (game.over ? '' : 'wave in progress…'));
  }

  function applyFilmOrders() {
    if (!filmOrders) return;
    while (filmIdx < filmOrders.length && filmOrders[filmIdx].wave <= game.wave) {
      const o = filmOrders[filmIdx++];
      if (game.applyOrder(o)) {
        if (o.action === 'build') { audio.build(); renderer.handleEvent({ t: 'build', px: D.tileCenter(o.x, o.y).x, py: D.tileCenter(o.x, o.y).y }); }
        else if (o.action === 'upgrade') { audio.upgrade(); renderer.handleEvent({ t: 'upgrade', px: D.tileCenter(o.x, o.y).x, py: D.tileCenter(o.x, o.y).y }); }
      }
    }
  }

  // autoplay attempts for film mode (works when the browser allows autoplay; otherwise resumes on first gesture)
  if (FILM) {
    const tryResume = () => audio.ensure();
    tryResume();
    const iv = setInterval(() => { if (audio.ctx && audio.ctx.state === 'running') clearInterval(iv); else tryResume(); }, 500);
    setTimeout(() => clearInterval(iv), 15000);
    window.addEventListener('pointerdown', tryResume);
    window.addEventListener('keydown', tryResume);
    loadFilmOrders().then(() => { startFromMenu(); });
  }
  requestAnimationFrame(frame);
})();
