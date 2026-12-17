// Midnight Market — controller and interface. The sim does the game; this file lets a person play it.
(function () {
  const Sim = TDSim, D = TDData, R = TDRender, ED = D.ENEMIES, TW = D.TOWERS, ORDER = D.TOWER_ORDER;
  const A = window.TDAudio || { init() {}, handle() {}, sfx() {}, setMuted() {}, setIntensity() {}, musicState() {}, muted: false };
  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const FILM = qs.get('film') === '1';
  const INTER = 20; // seconds between waves when playing by hand

  // The scripted interface asked for: deterministic, headless, as fast as it will go.
  window.__td = {
    play: (seed, orders) => { const r = Sim.play(seed, orders); return { wave: r.wave, lives: r.lives, won: r.won }; },
    towers: Sim.towerList.map(t => ({ id: t.id, cost: t.cost, name: t.name, role: t.role, upgrades: t.upgrades })),
    spots: Sim.spots,
    waves: D.WAVES.length,
  };

  const G = {
    S: null, seed: parseInt(qs.get('seed') || '1', 10) || 1, paused: false, speed: 1, acc: 0, inter: 0, started: false,
    build: null, sel: null, selSpot: null, hover: null, undo: [], showRanges: false, cover: [-1, -1], coverSig: null,
    leakNow: [], leakWave: 0, hist: {}, over: false, film: FILM, muted: false, bannerT: 0, lastT: 0, hooks: {},
  };
  window.TDGame = G;
  const firstSeen = {};
  D.WAVES.forEach((w, i) => w.forEach(g => { if (!(g[0] in firstSeen)) firstSeen[g[0]] = i + 1; }));

  // ------------------------------------------------------------ layout
  const stage = $('stage');
  let scale = 1, offX = 0, offY = 0;
  function fit() {
    scale = Math.min(innerWidth / 1920, innerHeight / 1080);
    offX = (innerWidth - 1920 * scale) / 2; offY = (innerHeight - 1080 * scale) / 2;
    stage.style.transform = 'translate(' + offX + 'px,' + offY + 'px) scale(' + scale + ')';
  }
  addEventListener('resize', fit); fit();
  const toStage = e => ({ x: (e.clientX - offX) / scale, y: (e.clientY - offY) / scale });

  // ------------------------------------------------------------ game flow
  function newGame(seed) {
    G.S = Sim.create(seed === undefined ? G.seed : (G.seed = seed)); G.S.fx = true;
    G.paused = false; G.acc = 0; G.inter = 0; G.started = false; G.build = null; G.sel = null; G.selSpot = null; G.undo = [];
    G.leakNow = []; G.leakWave = 0; G.hist = {}; G.over = false; G.coverSig = null;
    R.reset(); $('overlay').classList.remove('show', 'won'); G.help = false; stage.classList.remove('paused'); renderLeaks(); A.musicState('build'); A.setIntensity(0.1);
    sig = {}; renderShop(); renderWaves(); renderInfo(true);
  }
  function sendWave() {
    const S = G.S;
    if (S.phase !== 'build') return false;
    G.started = true; G.inter = 0; G.undo.length = 0; G.acc = 0;
    Sim.startWave(S);
    G.leakNow = []; G.leakWave = S.wave; renderLeaks();
    return true;
  }
  function act(o, quiet) {
    const S = G.S, snap = Sim.clone(S);
    if (Sim.order(S, o)) { G.undo.push(snap); if (G.undo.length > 40) G.undo.shift(); return true; }
    if (!quiet) { A.sfx('deny'); why(o); }
    return false;
  }
  function why(o) {
    const S = G.S;
    if (o.action === 'build') { const c = TW[o.tower].cost; if (S.coins < c) toast('Need ' + (c - S.coins) + ' more coins for a ' + TW[o.tower].name, 'bad'); }
    else if (o.action === 'upgrade') { const tw = Sim.towerAt(S, o.x, o.y), up = tw && Sim.nextUpgrade(tw, o.tower); if (!up) toast('Already fully upgraded', 'bad'); else if (S.coins < up.cost) toast('Need ' + (up.cost - S.coins) + ' more coins for ' + up.node.name, 'bad'); }
  }
  function undo() {
    if (!G.undo.length) { A.sfx('deny'); toast('Nothing to undo — undo covers what you did since time last moved', 'bad'); return; }
    const snap = G.undo.pop(); snap.fx = true; snap.ev = []; G.S = snap; G.coverSig = null; sig = {};
    A.sfx('undo'); toast('Undone, coins refunded', 'good');
  }
  function setPaused(p) { if (G.over || (G.help && !p)) return; G.paused = p; stage.classList.toggle('paused', p); A.sfx(p ? 'pause' : 'resume'); if (A.setPaused) A.setPaused(p); }
  function setSpeed(s) { if (G.help) return; G.speed = s; if (G.paused) setPaused(false); A.sfx('speed'); }
  function selTower() { return G.sel ? Sim.towerAt(G.S, G.sel.x, G.sel.y) : null; }
  function upgrade(path) {
    const tw = selTower(); if (!tw) return;
    if (tw.path && path && tw.path !== path) { A.sfx('deny'); toast('This stall already cooks recipe ' + tw.path + '. Sell it to change.', 'bad'); return; }
    if (act({ action: 'upgrade', tower: tw.path || path || 'A', x: tw.x, y: tw.y })) A.sfx('select');
  }
  function sell() { const tw = selTower(); if (tw && act({ action: 'sell', x: tw.x, y: tw.y })) { G.sel = null; } }
  function cycleMode() { const tw = selTower(); if (!tw) return; const m = ['first', 'strong', 'weak', 'last']; tw.mode = m[(m.indexOf(tw.mode) + 1) % 4]; A.sfx('click'); sig.info = ''; }
  function buildAt(type, s) {
    if (Sim.towerAt(G.S, s.x, s.y)) return false;
    if (act({ action: 'build', tower: type, x: s.x, y: s.y })) { G.sel = { x: s.x, y: s.y }; G.selSpot = null; return true; }
    return false;
  }

  // Which stretch of each route can any food reach? Ghosts past it are going to slip through.
  function coverage() {
    const S = G.S; let s = '';
    for (const t of S.towers) s += t.id + ':' + t.tier + t.rangeMul + ',';
    if (s === G.coverSig) return; G.coverSig = s;
    const p = { x: 0, y: 0 };
    for (let ri = 0; ri < 2; ri++) {
      let far = -1; const len = Sim.ROUTES[ri].len;
      for (const t of S.towers) {
        const st = t.st, k = st.kind;
        if (!(k === 'bolt' || k === 'lob' || k === 'cone' || k === 'line' || (k === 'aura' && st.pearl) || (k === 'light' && st.moon))) continue;
        const r = st.range * t.rangeMul + (k === 'lob' ? st.splash * 0.5 : 0);
        for (let d = len; d > far; d -= 0.2) { Sim.posAt(ri, d, 0, p); const dx = p.x - t.cx, dy = p.y - t.cy; if (dx * dx + dy * dy <= r * r) { far = d; break; } }
      }
      G.cover[ri] = far;
    }
  }

  // ------------------------------------------------------------ events from the sim
  function onEv(ev) {
    const S = G.S;
    switch (ev.k) {
      case 'leak': {
        let it = G.leakNow.find(l => l.type === ev.type && l.code === ev.code);
        if (!it) G.leakNow.push(it = { type: ev.type, code: ev.code, text: ev.text, n: 0, lives: 0 });
        it.n++; it.lives += ev.lives; it.text = ev.text;
        const h = G.hist[ev.code] || (G.hist[ev.code] = { n: 0, lives: 0, type: ev.type, text: ev.text, wave: S.wave });
        h.n++; h.lives += ev.lives; h.type = ev.type; h.text = ev.text; h.wave = S.wave;
        renderLeaks(); $('livesBox').classList.remove('hit'); void $('livesBox').offsetWidth; $('livesBox').classList.add('hit');
        break;
      }
      case 'wave': {
        const boss = D.WAVES[ev.n - 1].some(g => ED[g[0]].boss);
        A.musicState(boss ? 'boss' : 'wave'); G.bannerT = 5;
        toast(boss ? 'Wave ' + ev.n + ' — the Starving King is coming' : 'Wave ' + ev.n, boss ? 'bad' : '');
        break;
      }
      case 'waveEnd':
        if (S.phase !== 'won') { G.inter = INTER; A.musicState('build'); }
        toast('Wave ' + ev.n + ' fed  ·  +' + ev.pay + ' coins' + (ev.interest ? ' (' + ev.interest + ' interest)' : '') + (ev.leaks ? '  ·  ' + ev.leaks + ' slipped through' : '  ·  nobody slipped through'), ev.leaks ? 'bad' : 'good');
        renderLeaks(); break;
      case 'lost': G.over = true; A.musicState('lost'); setTimeout(showEnd, G.film ? 400 : 900); break;
      case 'won': G.over = true; A.musicState('won'); setTimeout(showEnd, G.film ? 600 : 1400); break;
    }
  }

  // ------------------------------------------------------------ frame loop
  function frame(ts) {
    const S0 = G.S; let dt = Math.min(0.25, (ts - G.lastT) / 1000 || 0.016); G.lastT = ts;
    if (G.hooks.pre) G.hooks.pre(dt);
    if (!G.paused && !G.over) {
      G.acc += dt * G.speed; let n = 0;
      while (G.acc >= Sim.DT && n < 64) {
        G.acc -= Sim.DT; n++;
        const S = G.S;
        if (S.phase === 'wave') { Sim.tick(S); if (G.undo.length) G.undo.length = 0; if (S.phase !== 'wave') { G.inter = INTER; G.acc = 0; break; } }
        else if (S.phase === 'build' && G.started && !G.film) { G.inter -= Sim.DT; if (G.inter <= 0) { sendWave(); G.acc = 0; break; } }
        else { G.acc = 0; break; }
      }
      if (G.acc > 1) G.acc = 0;
    }
    const S = G.S;
    if (S.ev.length) { const evs = S.ev; S.ev = []; for (const ev of evs) { R.onEvent(ev); A.handle(ev); onEv(ev); } }
    coverage();
    const next = D.WAVES[Math.min(D.WAVES.length - 1, S.phase === 'wave' ? S.wave - 1 : S.wave)];
    const adt = dt; // effects age in real time even when frames are slow, so they cannot pile up
    const out = R.draw(S, { build: G.build, hover: G.hover, selTower: selTower(), selSpot: G.selSpot, showRanges: G.showRanges || !!G.build, paused: G.paused, cover: S.phase === 'wave' ? G.cover : null, wispSoon: next.some(g => g[0] === 'wisp') }, G.paused ? adt * 0.25 : adt);
    G.risk = out.risk;
    if (S.phase === 'wave') A.setIntensity(Math.min(1, 0.3 + S.enemies.length / 70 + S.wave / 80));
    else A.setIntensity(0.12);
    hud(dt);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ HUD
  let sig = {};
  function set(id, v) { if (sig[id] !== v) { sig[id] = v; $(id).textContent = v; } }
  function hud(dt) {
    const S = G.S;
    if (sig.coinsN !== undefined && S.coins > sig.coinsN && !$('coins').classList.contains('bump')) { $('coins').classList.add('bump'); setTimeout(() => $('coins').classList.remove('bump'), 180); }
    sig.coinsN = S.coins;
    set('coins', S.coins); set('lives', S.lives); set('wave', S.phase === 'wave' || S.wave === 0 ? Math.max(1, S.wave) : Math.min(30, S.wave + (S.phase === 'build' ? 1 : 0)));
    let inc = D.waveBonus(Math.min(D.WAVES.length, Math.max(1, S.phase === 'build' ? S.wave + 1 : S.wave)));
    let intr = 0;
    for (const t of S.towers) if (t.st.kind === 'eco') { inc += t.st.pay; if (t.st.interest) intr = Math.max(intr, Math.min(t.st.interestCap, Math.floor(S.coins * t.st.interest))); }
    inc += intr;
    set('income', S.phase === 'won' || S.phase === 'lost' ? 'coins' : '+' + inc + ' when this wave is fed');
    const ls = S.lives + ':' + (G.risk || 0);
    if (sig.lan !== ls) { sig.lan = ls; const el = $('lanterns'); let h = ''; for (let i = 0; i < D.START_LIVES; i++) h += '<i class="' + (i >= S.lives ? 'out' : i >= S.lives - (G.risk || 0) ? 'risk' : '') + '"></i>'; el.innerHTML = h; }
    // next-wave button
    const b = $('bNext'); let lbl, sub = 'N', busy = false, bar = 0;
    if (S.phase === 'wave') { const left = S.enemies.length + S.spawnQ.length - S.spawnI; lbl = 'Wave ' + S.wave + '  ·  ' + left + ' ghosts left'; busy = true; sub = ''; }
    else if (S.phase === 'build') { if (!G.started) lbl = 'Open the market'; else { lbl = 'Send wave ' + (S.wave + 1); sub = G.film ? 'N' : 'N · ' + Math.ceil(Math.max(0, G.inter)) + 's'; bar = 1 - G.inter / INTER; } }
    else { lbl = S.phase === 'won' ? 'Dawn' : 'Market closed'; busy = true; sub = ''; }
    const bs = lbl + '|' + sub + '|' + busy;
    if (sig.next !== bs) { sig.next = bs; b.classList.toggle('busy', busy); b.innerHTML = '<span>' + lbl + '</span>' + (sub ? '<em>' + sub + '</em>' : '') + '<div class="bar" id="nbar"></div>'; }
    const nb = $('nbar'); if (nb) nb.style.width = (S.phase === 'build' && G.started && !G.film ? Math.max(0, bar) * 100 : 0) + '%';
    const sp = (G.paused ? 'p' : '') + G.speed;
    if (sig.sp !== sp) { sig.sp = sp; $('bPause').classList.toggle('on', G.paused); document.querySelectorAll('#speeds [data-speed]').forEach(x => x.classList.toggle('on', !G.paused && +x.dataset.speed === G.speed)); }
    const us = G.undo.length; if (sig.undo !== us) { sig.undo = us; $('bUndo').disabled = !us; $('bUndo').textContent = us ? 'Undo (' + us + ')' : 'Undo'; }
    // shop affordability
    const cs = S.coins + '|' + G.build;
    if (sig.shop !== cs) {
      sig.shop = cs;
      ORDER.forEach((id, i) => { const el = shopEls[i], c = TW[id].cost, poor = S.coins < c; el.classList.toggle('poor', poor); el.classList.toggle('sel', G.build === id); el.lastChild.style.width = poor ? Math.round(100 * S.coins / c) + '%' : '0'; });
    }
    renderInfo(false);
    // wave strip
    const cur = Math.max(1, S.phase === 'build' ? S.wave + 1 : S.wave);
    if (sig.wv !== cur + S.phase) { sig.wv = cur + S.phase; renderWaves(); }
    const pr = $('wprog'); if (pr) pr.style.width = (S.phase === 'wave' && S.spawnQ.length ? 100 * (1 - (S.enemies.length + S.spawnQ.length - S.spawnI) / Math.max(1, S.spawnQ.length)) : 0) + '%';
    // boss meter
    let king = null; for (const e of S.enemies) if (ED[e.type].boss) { king = e; break; }
    const kp = king ? Math.ceil(100 * king.hp / king.maxHp) : -1;
    if (sig.king !== kp) { sig.king = kp; $('boss').classList.toggle('show', !!king); if (king) { $('bossPct').textContent = 'still ' + kp + '% hungry'; $('bossBar').style.width = kp + '%'; } }
    // new-ghost banner
    if (G.bannerT > 0 && S.phase === 'wave') G.bannerT -= dt * (G.paused ? 0 : 1);
    const wv = Math.min(D.WAVES.length, cur), fresh = D.WAVES[wv - 1].map(g => g[0]).filter((t, i, a) => firstSeen[t] === wv && a.indexOf(t) === i);
    const show = fresh.length && (S.phase === 'build' || G.bannerT > 0) && !G.over;
    const bsig = show ? wv + '' : '';
    if (sig.ban !== bsig) {
      sig.ban = bsig; const el = $('banner'); el.classList.toggle('show', !!show);
      if (show) el.innerHTML = fresh.map(t => '<img src="' + R.ghostURL(t, 108) + '"><div><span class="new">NEW</span><b>' + ED[t].name + '</b> — ' + ED[t].trait + '<br><span class="ans">' + ED[t].answer + '</span></div>').join('');
    }
  }
  let toastT = 0;
  function toast(msg, cls) { const el = $('toast'); el.textContent = msg; el.className = 'show ' + (cls || ''); clearTimeout(toastT); toastT = setTimeout(() => { el.className = ''; }, 2600); }

  // ------------------------------------------------------------ shop
  const shopEls = [];
  function tipTower(id) {
    const d = TW[id];
    return '<div class="tt">' + d.name + ' · <b>' + d.cost + '</b></div>' + d.blurb + '<hr><span class="ra">A · ' + d.A[0].name + '</span> — ' + d.A[0].desc + '<br><span class="ra">then ' + d.A[1].name + '</span> — ' + d.A[1].desc + '<hr><span class="rb">B · ' + d.B[0].name + '</span> — ' + d.B[0].desc + '<br><span class="rb">then ' + d.B[1].name + '</span> — ' + d.B[1].desc;
  }
  function renderShop() {
    const grid = $('shopGrid'); grid.innerHTML = ''; shopEls.length = 0;
    ORDER.forEach((id, i) => {
      const d = TW[id], b = document.createElement('button');
      b.className = 'shop'; b.dataset.tower = id; b.dataset.tipTower = id;
      b.innerHTML = '<img src="' + R.stallURL(id) + '"><div><div class="n">' + d.name + '</div><div class="r">' + d.role + '</div><div class="c"><i class="coin s"></i>' + d.cost + '</div></div><kbd>' + (i + 1) + '</kbd><div class="need"></div>';
      b.addEventListener('click', () => pickBuild(id));
      grid.appendChild(b); shopEls.push(b);
    });
  }
  function pickBuild(id) {
    if (G.selSpot && !Sim.towerAt(G.S, G.selSpot.x, G.selSpot.y)) { if (buildAt(id, G.selSpot)) A.sfx('place'); return; }
    G.build = G.build === id ? null : id; G.sel = null; A.sfx('click');
  }

  // ------------------------------------------------------------ info panel
  const MODE = { first: 'First in line', strong: 'Hungriest', weak: 'Nearly fed', last: 'Last in line' };
  function chips(tw, st) {
    const c = [], k = st.kind, f = (n, v) => c.push('<span>' + n + ' <b>' + v + '</b></span>');
    const rm = tw ? tw.rangeMul : 1, rate = tw ? tw.rateMul : 1;
    if (st.range) f('Range', (st.range * rm).toFixed(1));
    if (k === 'bolt' || k === 'lob' || k === 'line' || k === 'cone') { f(st.sticky ? 'Touch' : 'Bite', st.dmg + (st.pct ? ' + ' + Math.round(st.pct * 100) + '%' : '')); f('Every', (st.cd / rate).toFixed(2) + 's'); }
    if (st.multi) f('Targets', st.multi);
    if (st.splash) f('Splash', st.splash.toFixed(1));
    if (st.patchDps) f('Oil', st.patchDps + '/s for ' + st.patchDur + 's');
    if (st.slow) f('Slow', Math.round(st.slow * 100) + '%');
    if (st.strip) f('Pickiness', '−' + Math.round(st.strip * 100) + '%');
    if (st.pearl) f('Pearls', st.pearl.n + ' × ' + st.pearl.stun + 's root');
    if (st.mark) f('Lit ghosts take', '+' + Math.round(st.mark * 100) + '%');
    if (st.buffRate) f('Nearby stalls', '+' + Math.round((st.buffRate - 1) * 100) + '% speed');
    if (st.moon) f('Moonlight', st.moon + '/s');
    if (k === 'line') f('Pierces', st.pierce > 50 ? 'all' : st.pierce);
    if (st.sticky) f('Stacks', st.maxStacks + ' × ' + st.stackDps + '/s');
    if (st.pop) f('Pop', st.pop + ' per stack');
    if (st.chain) f('Jumps', st.chain);
    if (st.clapCd) f('Clap', 'every ' + st.clapCd + 's');
    if (st.pay) f('Pays', st.pay + ' a wave');
    if (st.incense) f('Incense', '+' + st.incense + ' per ghost');
    if (st.interest) f('Interest', Math.round(st.interest * 100) + '% (max ' + st.interestCap + ')');
    return '<div class="stats">' + c.join('') + '</div>';
  }
  let workT = 0;
  function renderInfo(force) {
    const S = G.S, tw = selTower(), el = $('info');
    const nu = tw && Sim.nextUpgrade(tw, 'A'), nb = tw && !tw.path ? Sim.nextUpgrade(tw, 'B') : null;
    const s = tw ? 't' + tw.id + tw.tier + tw.path + tw.mode + (tw.doused > 0) + tw.rateMul + tw.rangeMul + tw.spent + '|' + (nu ? S.coins >= nu.cost : '') + (nb ? S.coins >= nb.cost : '') : G.build ? 'b' + G.build : G.selSpot ? 's' + G.selSpot.x + ',' + G.selSpot.y : 'none' + G.started;
    if (force || sig.info !== s) {
      sig.info = s; let h = '';
      if (tw) {
        const d = TW[tw.type], st = tw.st;
        const rec = tw.path ? d[tw.path][tw.tier - 1].name + ' (recipe ' + tw.path + ', tier ' + tw.tier + ')' : 'plain — no recipe chosen yet';
        h += '<div class="hd"><img src="' + R.stallURL(tw.type) + '"><div><div class="t">' + d.name + '</div><div class="s">' + rec + '</div></div></div>';
        h += chips(tw, st);
        h += '<div class="work" id="work"></div>';
        if (tw.tier === 0) {
          for (const p of ['A', 'B']) { const n = d[p][0], poor = S.coins < n.cost; h += '<button class="up ' + p + (poor ? ' poor' : '') + '" data-up="' + p + '"><div class="un">' + p + ' · ' + n.name + '<kbd>' + (p === 'A' ? 'Q' : 'E') + '</kbd></div><div class="uc">' + n.cost + '</div><div class="ud">' + n.desc + '<br><i style="opacity:.65">then ' + d[p][1].name + ' (' + d[p][1].cost + ')</i></div></button>'; }
        } else if (tw.tier === 1) {
          const n = d[tw.path][1], poor = S.coins < n.cost;
          h += '<button class="up ' + tw.path + (poor ? ' poor' : '') + '" data-up="' + tw.path + '"><div class="un">' + n.name + '<kbd>Q</kbd></div><div class="uc">' + n.cost + '</div><div class="ud">' + n.desc + '</div></button>';
        } else h += '<div class="up done"><div class="un">Fully upgraded</div><div class="ud">' + d[tw.path][1].desc + '</div></div>';
        h += '<div class="acts">' + (st.kind === 'eco' || st.kind === 'light' || (st.kind === 'aura' && !st.pearl) ? '' : '<button class="act" data-act="mode">Serve: ' + MODE[tw.mode] + '<kbd>T</kbd></button>') + '<button class="act sell" data-act="sell">Sell +' + Math.floor(tw.spent * D.SELL) + '<kbd>X</kbd></button></div>';
      } else if (G.build) {
        const d = TW[G.build];
        h += '<div class="hd"><img src="' + R.stallURL(G.build) + '"><div><div class="t">' + d.name + '</div><div class="s">' + d.role + ' · ' + d.cost + ' coins · click a plot</div></div></div><p>' + d.blurb + '</p>' + chips(null, d.base);
        for (const p of ['A', 'B']) h += '<div class="up then ' + p + '"><div class="un">' + p + ' · ' + d[p][0].name + ' → ' + d[p][1].name + '</div><div class="ud">' + d[p][0].desc + '</div></div>';
      } else if (G.selSpot) {
        h += '<div class="hd"><div><div class="t">Empty plot</div><div class="s">press 1–8 or pick a stall above to build here</div></div></div>';
      } else {
        h += '<div class="hd"><div><div class="t">Tonight</div><div class="s">30 waves until dawn</div></div></div><p>Ghosts walk the street from the mist on the left to the gate on the right. Feed each one before it gets there.</p><p><b style="color:#ffd35a">Click a stall</b> to see what it is doing and to pick its recipe. Every stall chooses A or B once — they play differently.</p><p>Hover a ghost in the strip below to see what it punishes and what answers it. <b style="color:#ff8a8a">Red rings</b> mark ghosts nothing ahead can reach.</p><p>The <b style="color:#ffd35a">gold bar</b> under a stall is its share of the feeding this wave. An empty bar is a stall in the wrong place.</p><p style="color:#a79fc4">Space pause · F speed · N next wave · Z undo · R ranges · H help</p>';
      }
      el.innerHTML = h; workT = 0;
    }
    if (tw && --workT <= 0) {
      workT = 12; const w = $('work'); if (!w) return;
      let top = 1; for (const t of S.towers) if (t.dealtWave > top) top = t.dealtWave;
      const st = tw.st; let txt;
      if (tw.doused > 0) txt = '<b style="color:#ff8ab0">Doused by a Wailer</b> for ' + tw.doused.toFixed(1) + 's — serving nothing';
      else if (st.kind === 'eco') txt = 'Earned <b>' + tw.earned + '</b> coins so far (cost ' + tw.spent + ')';
      else if (st.kind === 'light') { let n = 0; for (const e of S.enemies) if (e.lit) n++; txt = 'Lighting <b>' + n + '</b> ghosts right now' + (st.moon ? ' · moonlight fed <b>' + Math.round(tw.dealt) + '</b>' : ''); }
      else if (st.kind === 'aura' && !st.pearl) { let n = 0; for (const e of S.enemies) { const dx = e.x - tw.cx, dy = e.y - tw.cy; if (dx * dx + dy * dy <= st.range * st.range) n++; } txt = 'Slowing <b>' + n + '</b> ghosts right now'; }
      else txt = 'This wave: <b>' + Math.round(tw.dealtWave) + '</b> hunger fed · all night: <b>' + Math.round(tw.dealt) + '</b>, finished <b>' + tw.kills + '</b>' + (tw.rateMul > 1 ? ' · <b style="color:#ffd35a">Festival Lights +' + Math.round((tw.rateMul - 1) * 100) + '%</b>' : '') + '<div class="barw"><i style="width:' + Math.round(100 * tw.dealtWave / top) + '%"></i></div>';
      w.innerHTML = txt;
    }
  }
  $('info').addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const u = e.target.closest('[data-up]'); if (u) { upgrade(u.dataset.up); return; }
    const a = e.target.closest('[data-act]'); if (a) { if (a.dataset.act === 'sell') sell(); else cycleMode(); }
  });

  // ------------------------------------------------------------ leak list
  function renderLeaks() {
    const el = $('leakList'), S = G.S;
    if (!G.leakNow.length) { el.innerHTML = G.leakWave && S && S.phase !== 'wave' ? '<div class="lk ok">Wave ' + G.leakWave + ': every ghost was fed.</div>' : '<p class="empty">Nothing has slipped through' + (G.leakWave ? ' this wave.' : '.') + '</p>'; return; }
    el.innerHTML = G.leakNow.slice().sort((a, b) => b.lives - a.lives).slice(0, 3).map(l => '<div class="lk"><img src="' + R.ghostURL(l.type, 64) + '"><div><b>' + l.n + '× ' + ED[l.type].name + '</b> (−' + l.lives + ' lantern' + (l.lives > 1 ? 's' : '') + ')<br>' + l.text + '</div></div>').join('');
  }

  // ------------------------------------------------------------ wave strip
  function renderWaves() {
    const S = G.S, cur = Math.max(1, Math.min(D.WAVES.length, S.phase === 'build' ? S.wave + 1 : S.wave)); let h = '';
    for (let w = cur; w < cur + 6 && w <= D.WAVES.length; w++) {
      const agg = {}, mul = {}; for (const g of D.WAVES[w - 1]) { agg[g[0]] = (agg[g[0]] || 0) + g[1]; if (g[4]) mul[g[0]] = g[4]; }
      const boss = 'king' in agg;
      h += '<div class="wv' + (w === cur ? ' cur' : '') + (boss ? ' boss' : '') + '"><div class="wt"><span>' + (w === cur ? (S.phase === 'build' ? 'Next · ' : 'Now · ') : '') + 'Wave ' + w + '</span>' + (boss ? '<em>BOSS</em>' : '') + '</div><div class="gs">';
      for (const t in agg) h += '<div class="g' + (firstSeen[t] === w ? ' new' : '') + '" data-ghost="' + t + '" data-w="' + w + '" data-m="' + (mul[t] || 1) + '"><img src="' + R.ghostURL(t, 92) + '">×' + agg[t] + '</div>';
      h += '</div>' + (w === cur ? '<div class="prog" id="wprog"></div>' : '') + '</div>';
    }
    $('waves').innerHTML = h;
  }

  // ------------------------------------------------------------ tooltips
  const tip = $('tip');
  function tipFor(t) {
    let el = t.closest('[data-ghost]'); if (el) { const d = ED[el.dataset.ghost], w = +el.dataset.w; return '<div class="tt">' + d.name + '</div>' + d.trait + '<br><span class="ans">' + d.answer + '</span><hr>Hunger <b>' + Math.round(d.hp * D.HP_BASE * D.hpMul(w) * (+el.dataset.m || 1)) + '</b> on wave ' + w + ' · speed <b>' + d.speed + '</b>' + (d.armor ? ' · waves away <b>' + Math.round(d.armor + d.armorW * w) + '</b> per bite' : '') + ' · costs <b>' + d.lives + '</b> lantern' + (d.lives > 1 ? 's' : ''); }
    el = t.closest('[data-tip-tower]'); if (el) return tipTower(el.dataset.tipTower);
    el = t.closest('[data-tip]'); if (el) return el.dataset.tip;
    return null;
  }
  stage.addEventListener('mousemove', e => {
    const h = tipFor(e.target);
    if (!h) { tip.style.display = 'none'; return; }
    tip.innerHTML = h; tip.style.display = 'block';
    const p = toStage(e), w = tip.offsetWidth, hh = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(1920 - w - 8, p.x - w - 14 < 8 ? p.x + 18 : p.x - w - 14)) + 'px';
    tip.style.top = Math.max(8, Math.min(1080 - hh - 8, p.y - hh - 12 < 70 ? p.y + 20 : p.y - hh - 12)) + 'px';
  });
  stage.addEventListener('mouseleave', () => { tip.style.display = 'none'; });

  // ------------------------------------------------------------ overlays
  function hideOverlay() { $('overlay').classList.remove('show'); G.help = false; if (G.over) { showEnd(); return; } if (G.helpPaused) { G.helpPaused = false; if (G.paused) setPaused(false); } }
  function showHelp() {
    if (G.over) return;
    $('overlay').classList.remove('won'); G.help = true; G.helpPaused = false; if (G.started && !G.paused) { setPaused(true); G.helpPaused = true; }
    $('overlay').innerHTML = '<div class="card"><h1>MIDNIGHT <b>MARKET</b></h1><p>Tonight the hungry ghosts come down the market street. Feed every one before it reaches the town gate; each that gets through hungry blows out your lanterns. Hold for 30 waves and the sun comes up.</p>' +
      '<h2>WHAT TO TRY FIRST</h2><ul><li>Open with two or three <b>Dumpling Carts</b> where the street doubles back, so each one sees the ghosts twice.</li><li>Read the strip along the bottom. Every new ghost breaks one lazy plan, and the tooltip tells you which.</li><li>Click a stall and pick a <b>recipe</b> (A or B). Recipes change what the stall does, not just how hard it hits.</li><li>Pause with <kbd>Space</kbd> whenever you like. You can build while paused and <kbd>Z</kbd> undoes it for a full refund.</li><li>When something slips through, the panel on the right says why.</li></ul>' +
      '<h2>KEYS</h2><div class="keys"><p><kbd>1</kbd>–<kbd>8</kbd> pick a stall, click a plot (Shift keeps it)</p><p><kbd>Space</kbd> pause / resume</p><p><kbd>Q</kbd> <kbd>E</kbd> upgrade recipe A / B</p><p><kbd>F</kbd> speed 1× 2× 4× 8×</p><p><kbd>X</kbd> sell &nbsp; <kbd>T</kbd> who to serve first</p><p><kbd>N</kbd> send the next wave now</p><p><kbd>Z</kbd> undo (until time moves again)</p><p><kbd>R</kbd> hold: show every range</p><p><kbd>Esc</kbd> cancel &nbsp; <kbd>M</kbd> sound</p><p><kbd>H</kbd> this page</p></div>' +
      '<button class="go" id="goBtn">' + (G.started ? 'Back to the market' : 'Light the lanterns') + '</button></div>';
    $('overlay').classList.add('show');
    $('goBtn').onclick = () => { hideOverlay(); A.init(); A.sfx('select'); };
  }
  const FIX = {
    unseen: 'Shy ghosts walked past in the dark. One Lantern Post lighting the stretch your best stalls cover fixes most of it.',
    roofs: 'Wisps skip the street. One or two stalls on the top row or right edge is enough early; it needs more later.',
    picky: 'Small bites bounce off Picky Eaters. Skewers, burning oil, sticky floss, or a Jasmine tea house beside your dumpling carts.',
    healed: 'Mourners undid your work. Set one long-range stall to serve the Hungriest, or stop the healing with Ghost Pepper oil or Chamomile.',
    brood: 'Nesting Ghosts were fed too late and their Sprites hatched at the gate. Feed them early, with splash nearby.',
    fast: 'Gusts ignore tea. They need damage spread along the whole street, and long range.',
    boss: 'The King needs percent damage (Honey Glaze skewers), sticky stacks and a marked kill zone, not more splash.',
    tank: 'Gluttons soak area damage. Honey Glaze, floss stacks and focused bites feed them.',
    close: 'You were nearly there. One more stall near the gate, or a tea house in your best kill zone, turns these.',
    dps: 'Not enough food on the street. Fewer shrines, more stalls where the street doubles back, and upgrade recipes rather than adding plain carts.',
  };
  function showEnd() {
    const S = G.S, won = S.phase === 'won'; G.help = false;
    const hs = Object.entries(G.hist).sort((a, b) => b[1].lives - a[1].lives).slice(0, 3);
    let h = '<div class="card">';
    if (won) h += '<h1>DAWN. <b>EVERY TABLE CLEARED.</b></h1><p>You fed ' + S.fed + ' ghosts across 30 waves and kept <b style="color:#ffd35a">' + S.lives + ' of ' + D.START_LIVES + '</b> lanterns lit.</p>';
    else h += '<h1>THE MARKET <b>GOES DARK</b></h1><p>The last lantern went out on <b style="color:#ffd35a">wave ' + S.wave + '</b> of 30. You fed ' + S.fed + ' ghosts.</p>';
    if (hs.length) { h += '<h2>' + (won ? 'WHAT GOT THROUGH' : 'WHAT TO CHANGE') + '</h2><div class="why">'; for (const [code, v] of hs) h += '<img src="' + R.ghostURL(v.type, 88) + '"><p><b style="color:#ff8a8a">' + v.lives + ' lantern' + (v.lives > 1 ? 's' : '') + '</b> lost to ' + v.n + ' ghost' + (v.n > 1 ? 's' : '') + ' like the ' + ED[v.type].name + '. ' + FIX[code] + '</p>'; h += '</div>'; }
    const by = {}; let tot = 0;
    for (const t of S.towers) { by[t.type] = (by[t.type] || 0) + t.dealt; tot += t.dealt; }
    const rows = Object.entries(by).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
    if (rows.length) { h += '<h2>WHO DID THE FEEDING</h2><div class="fedby">'; for (const [id, v] of rows) h += '<img src="' + R.stallURL(id) + '"><span>' + TW[id].name + '</span><div class="barw"><i style="width:' + Math.round(100 * v / rows[0][1]) + '%;background:' + TW[id].hue + '"></i></div><b>' + Math.round(100 * v / tot) + '%</b>'; h += '</div>'; }
    h += '<button class="go" id="goBtn">Play again <span style="opacity:.6;font-size:14px">(same night)</span></button><button class="go alt" id="goNew">A different night</button></div>';
    $('overlay').innerHTML = h; $('overlay').classList.add('show'); $('overlay').classList.toggle('won', won);
    $('goBtn').onclick = () => { newGame(G.seed); A.sfx('select'); };
    $('goNew').onclick = () => { newGame(1 + Math.floor(Math.random() * 99999)); A.sfx('select'); };
  }

  // ------------------------------------------------------------ input
  const cv = $('cv');
  function spotAt(e) {
    const r = cv.getBoundingClientRect(), tx = (e.clientX - r.left) / r.width * D.COLS, ty = (e.clientY - r.top) / r.height * D.ROWS;
    let best = null, bd = 0.62 * 0.62;
    for (const s of D.SPOTS) { const dx = s.x + 0.5 - tx, dy = s.y + 0.5 - ty, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function ghostAt(e) {
    const r = cv.getBoundingClientRect(), tx = (e.clientX - r.left) / r.width * D.COLS, ty = (e.clientY - r.top) / r.height * D.ROWS;
    let best = null, bd = 0.55 * 0.55;
    for (const g of G.S.enemies) { const dx = g.x - tx, dy = g.y - 0.2 - ty, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = g; } }
    return best;
  }
  function ghostTip(g) {
    const d = ED[g.type], st = [];
    if (g.hidden) st.push('<b style="color:#8f9bff">unseen</b> — no stall can serve it');
    else if (g.shy) st.push('revealed');
    if (g.armor > 0) st.push('waves away <b>' + Math.round(g.armor * (1 - g.strip)) + '</b> per bite' + (g.strip ? ' (soothed)' : ''));
    if (g.sticky) st.push('<b style="color:#ff8ad0">sticky ×' + g.sticky + '</b>');
    if (g.burnT > 0) st.push('<b style="color:#ffae42">burning</b>');
    if (g.stunT > 0) st.push('startled');
    const sl = Math.max(g.aSlow, g.slowT > 0 ? g.slowF : 0, g.sticky * g.stackSlow); if (sl > 0) st.push(d.slowRes >= 1 ? 'ignores slow' : 'slowed ' + Math.round(sl * (1 - (d.slowRes || 0)) * 100) + '%');
    if (g.mark > 0) st.push('lit: takes +' + Math.round(g.mark * 100) + '%');
    if (g.healed > 1) st.push('<b style="color:#6ee0c2">re-hungered ' + Math.round(g.healed) + '</b>');
    return '<div class="tt">' + d.name + '</div>Still <b>' + Math.ceil(100 * g.hp / g.maxHp) + '%</b> hungry (' + Math.ceil(g.hp) + ' of ' + Math.round(g.maxHp) + ')' + (st.length ? '<br>' + st.join(' · ') : '') + '<hr>' + d.trait + '<br><span class="ans">' + d.answer + '</span>';
  }
  cv.addEventListener('mousemove', e => {
    G.hover = spotAt(e);
    const g = G.hover && Sim.towerAt(G.S, G.hover.x, G.hover.y) ? null : ghostAt(e);
    if (g) { e.stopPropagation(); tip.innerHTML = ghostTip(g); tip.style.display = 'block'; const p = toStage(e); tip.style.left = Math.min(1920 - tip.offsetWidth - 8, p.x + 22) + 'px'; tip.style.top = Math.max(70, Math.min(1080 - tip.offsetHeight - 8, p.y - tip.offsetHeight / 2)) + 'px'; }
  });
  cv.addEventListener('mouseleave', () => { G.hover = null; });
  cv.addEventListener('contextmenu', e => { e.preventDefault(); G.build = null; G.sel = null; G.selSpot = null; });
  cv.addEventListener('mousedown', e => {
    if (e.button !== 0) return; A.init();
    const s = spotAt(e);
    if (!s) { G.sel = null; G.selSpot = null; if (!e.shiftKey) G.build = null; return; }
    const tw = Sim.towerAt(G.S, s.x, s.y);
    if (tw) { G.sel = { x: s.x, y: s.y }; G.selSpot = null; G.build = null; A.sfx('select'); return; }
    if (G.build) { if (buildAt(G.build, s)) { A.sfx('place'); if (!e.shiftKey) G.build = null; } return; }
    G.selSpot = { x: s.x, y: s.y }; G.sel = null; A.sfx('click');
  });
  $('bNext').addEventListener('mousedown', e => { if (e.button !== 0) return; A.init(); if (G.help) hideOverlay(); if (sendWave()) A.sfx('select'); });
  $('bPause').addEventListener('click', () => setPaused(!G.paused));
  document.querySelectorAll('#speeds [data-speed]').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
  $('bUndo').addEventListener('click', undo);
  $('bMute').addEventListener('click', mute);
  $('bHelp').addEventListener('click', () => (G.help ? hideOverlay() : showHelp()));
  function mute() { G.muted = !G.muted; A.setMuted(G.muted); $('bMute').textContent = G.muted ? 'Muted' : 'Sound'; }
  addEventListener('keydown', e => {
    if (e.repeat && e.key !== 'r') return; A.init();
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey || e.altKey) && k !== 'z') return;
    if (k >= '1' && k <= '8') { pickBuild(ORDER[+k - 1]); return; }
    switch (k) {
      case ' ': e.preventDefault(); if (G.help) hideOverlay(); else setPaused(!G.paused); break;
      case 'f': case 'tab': e.preventDefault(); setSpeed(G.speed === 1 ? 2 : G.speed === 2 ? 4 : G.speed === 4 ? 8 : 1); break;
      case 'n': case 'enter': e.preventDefault(); if (G.help) hideOverlay(); else if (sendWave()) A.sfx('select'); break;
      case 'q': upgrade(selTower() && selTower().path || 'A'); break;
      case 'e': upgrade('B'); break;
      case 'x': case 'delete': case 'backspace': sell(); break;
      case 't': cycleMode(); break;
      case 'z': case 'u': undo(); break;
      case 'r': G.showRanges = true; break;
      case 'm': mute(); break;
      case 'h': case '?': G.help ? hideOverlay() : showHelp(); break;
      case 'escape': if (G.help) hideOverlay(); G.build = null; G.sel = null; G.selSpot = null; break;
    }
  });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
  addEventListener('keyup', e => { if (e.key.toLowerCase() === 'r') G.showRanges = false; });

  // ------------------------------------------------------------ boot
  Object.assign(G, { newGame, sendWave, act, undo, setPaused, setSpeed, toast, showHelp, hideOverlay, showEnd, upgrade, sell, A });
  A.init();
  newGame(G.seed);
  if (!FILM) showHelp();
  const go = () => { R.init(cv); requestAnimationFrame(t => { G.lastT = t; requestAnimationFrame(frame); }); };
  // the film waits a moment for its market to be in place, so the first frame drawn is the real one
  const start = () => { if (!FILM) return go(); const t0 = performance.now(); (function wait() { if (window.__filmReady || performance.now() - t0 > 1500) go(); else setTimeout(wait, 8); })(); };
  if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('700 16px Fredoka'), new Promise(r => setTimeout(r, 600))]).then(start, start); else start();
})();
