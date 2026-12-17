// Midnight Market — ?film=1: the game plays win.json by itself, on the real engine and the real interface.
// Nothing here is drawn specially for the film. A pointer carries out the script's orders the way a hand would
// (pick the stall, click the plot, pick the recipe, send the wave), uses the game's own speed buttons, and looks in
// on stalls and ghosts through the same panels and tooltips a player gets.
//
// By default it shows the last wave of the night: the final purchases, the wave skimmed at 4x, then 2x for the
// Starving King's last stretch. ?from=N starts at another wave; ?pre=S joins that wave S seconds in instead.
(function () {
  const G = window.TDGame;
  if (!G || !G.film) return;
  const Sim = TDSim, D = TDData, A = G.A, ED = D.ENEMIES;
  const qs = new URLSearchParams(location.search);
  const START = Math.max(1, Math.min(30, parseInt(qs.get('from') || '30', 10) || 30));
  const PRE = qs.has('pre') ? Math.max(0, parseFloat(qs.get('pre')) || 0) : 0;
  const CLIMAX = parseFloat(qs.get('climax') || '47.5') || 47.5; // film second at which the wave's climax should land
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const now = () => performance.now() / 1000;
  const log = window.__film = []; const mark = m => log.push(now().toFixed(1) + ' ' + m);
  const cur = $('cursor'), cv = $('cv'), stage = $('stage');
  let cx = 1180, cy = 640;

  async function moveTo(x, y, ms) {
    cx = x; cy = y; cur.style.transitionDuration = (ms || 380) + 'ms';
    cur.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    await sleep((ms || 380) + 30);
  }
  function click() { cur.classList.remove('click'); void cur.offsetWidth; cur.classList.add('click'); }
  const spotXY = o => [(o.x + 0.5) * 64, 64 + (o.y + 0.5) * 64];
  function centre(el) { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = 1920 / s.width; return [(r.left - s.left + r.width / 2) * k, (r.top - s.top + r.height / 2) * k]; }
  // the pointer is a real pointer as far as the page can tell: hovering sends the same event a mouse would
  function hover(x, y) { const s = stage.getBoundingClientRect(), k = s.width / 1920; cv.dispatchEvent(new MouseEvent('mousemove', { clientX: s.left + x * k, clientY: s.top + y * k, bubbles: true })); }
  function unhover() { G.hover = null; $('tip').style.display = 'none'; }

  async function carryOut(o, quick) {
    const S = G.S, [x, y] = spotXY(o), ms = quick ? 230 : 380;
    if (o.action === 'build' && D.TOWER_ORDER.indexOf(o.tower) >= 0) {
      const b = document.querySelectorAll('#shopGrid .shop')[D.TOWER_ORDER.indexOf(o.tower)];
      if (!quick && b) { const c = centre(b); await moveTo(c[0], c[1], 320); click(); A.sfx('click'); }
      G.build = o.tower; G.sel = null; G.hover = { x: o.x, y: o.y };
      await moveTo(x, y, ms); click();
      if (G.act(o, true)) A.sfx('place');
      G.build = null; G.hover = null; G.sel = { x: o.x, y: o.y };
      await sleep(quick ? 80 : 240);
    } else if (o.action === 'upgrade') {
      await moveTo(x, y, ms); click(); G.sel = { x: o.x, y: o.y }; A.sfx('select');
      await sleep(quick ? 110 : 380);
      const tw = Sim.towerAt(S, o.x, o.y);
      const btn = document.querySelector('#info [data-up="' + (tw && tw.path || (/B/.test(o.tower) ? 'B' : 'A')) + '"]');
      if (btn && !quick) { const c = centre(btn); await moveTo(c[0] - 40, c[1], 300); click(); }
      if (G.act(o, true)) A.sfx('select');
      await sleep(quick ? 110 : 340);
    } else {
      await moveTo(x, y, ms); click(); G.act(o, true); await sleep(200);
    }
  }
  async function press(el, fn) { const c = centre(el); await moveTo(c[0], c[1], 360); click(); fn(); }

  // When does this wave's climax happen? Run a copy of the game ahead to find out (the game is deterministic).
  let known = null; // { wave, climax, end, boss } worked out when the game was built
  function lookAhead() {
    if (known && known.wave === G.S.wave) return known;
    const C = Sim.clone(G.S); let n = 0, king = -1, had = false;
    while (C.phase === 'wave' && n < 60 * 900) { Sim.tick(C); n++; const k = C.enemies.some(e => ED[e.type].boss); if (k) had = true; else if (had && king < 0) king = C.waveT; }
    return { wave: C.wave, climax: king > 0 ? king : C.waveT, end: C.waveT, boss: king > 0 };
  }

  // While the wave runs: choose the speed like a player with somewhere to be, and look in on the busiest stalls.
  let lastSel = null;
  async function watch(plan) {
    let look = 8, lastSpeed = G.speed, peek = 0;
    while (G.S.phase === 'wave') {
      const T = G.S, leftGame = plan.climax - T.waveT, leftFilm = CLIMAX - now();
      let want;
      if (leftGame > 0) want = leftGame <= 2.2 ? 1 : leftGame > 4 * leftFilm + 4 ? 8 : leftGame > 2 * leftFilm + 2 ? 4 : 2; // savour the last bite
      else want = 4;                                                                          // mop up
      if (want !== lastSpeed) {
        const b = document.querySelector('#speeds [data-speed="' + want + '"]');
        if (b && Math.abs(leftGame) > 3) await press(b, () => { G.speed = want; A.sfx('speed', { speed: want }); }); else G.speed = want;
        lastSpeed = want; look = 4; mark('speed ' + want + ' at wave second ' + T.waveT.toFixed(0));
      }
      const king = T.enemies.find(e => ED[e.type].boss);
      if (peek > 0) { // keep the pointer on the King so his tooltip stays live
        peek--;
        if (king) { const kx = king.x * 64 + 14, ky = 64 + (king.y - 0.2) * 64; cur.style.transitionDuration = '200ms'; cur.style.transform = 'translate(' + kx + 'px,' + ky + 'px)'; cx = kx; cy = ky; hover(kx - 14, ky); }
        if (!king || peek === 0) unhover();
      } else if (--look <= 0) {
        if (king && G.speed <= 2 && lastSel !== 'king' && king.hp < king.maxHp * 0.8) {
          lastSel = 'king'; G.sel = null; await moveTo(king.x * 64 + 14, 64 + (king.y - 0.2) * 64, 480); peek = 16; look = 6;
        } else {
          let best = null;
          for (const t of T.towers) if (t.st.kind !== 'eco' && (!best || t.dealtWave + (t.id === lastSel ? -1e9 : 0) > best.dealtWave + (best.id === lastSel ? -1e9 : 0))) best = t;
          if (best) { lastSel = best.id; await moveTo((best.x + 0.5) * 64 + 6, 64 + (best.y + 0.5) * 64 + 8, 500); click(); G.sel = { x: best.x, y: best.y }; A.sfx('select'); look = 15; }
        }
      }
      await sleep(180);
    }
    unhover(); G.speed = 1; mark('wave over: ' + G.S.phase);
  }

  async function director(by) {
    cur.style.display = 'block'; cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
    await sleep(250);
    for (;;) {
      if (G.S.phase === 'wave') await watch(lookAhead());
      const S = G.S;
      if (S.phase !== 'build') break;
      await sleep(300);
      const os = by[S.wave + 1] || [];
      for (let i = 0; i < os.length; i++) await carryOut(os[i], os.length > 3 && i >= 1);
      await sleep(200);
      await press($('bNext'), () => { G.sel = null; G.sendWave(); A.sfx('send'); mark('sent wave ' + G.S.wave); });
      await sleep(350);
    }
    G.sel = null; G.build = null; unhover(); cur.style.transition = 'opacity .6s'; cur.style.opacity = '0';
  }

  function hash(text) { let h = 0; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return h; }
  async function begin(text, pre) {
    let orders = []; try { orders = JSON.parse(text); } catch (e) {}
    const by = Sim.bucket(orders || []);
    let S = G.S;
    // Everything before the starting wave is played out unseen, on the same engine. ./build already did that for
    // the default start and saved the market it ended with; anything else is worked out here, a wave per frame.
    if (pre && pre.from === START && pre.seed === G.seed && pre.ordersHash === hash(text) && pre.state && pre.state.phase === 'build') {
      S = G.S = pre.state; G.coverSig = null; if (pre.hist) G.hist = pre.hist;
      known = { wave: START, climax: pre.climax, end: pre.end, boss: pre.boss };
      mark('market loaded from build');
    } else {
      S.fx = false;
      for (let w = 1; w < START; w++) {
        for (const o of by[w]) Sim.order(S, o);
        Sim.startWave(S);
        let guard = 0; while (S.phase === 'wave' && guard++ < 60 * 900) Sim.tick(S);
        for (const l of S.leaks) { const h = G.hist[l.code] || (G.hist[l.code] = { n: 0, lives: 0, type: l.type, text: l.text, wave: w }); h.n++; h.lives += l.lives; h.type = l.type; h.text = l.text; h.wave = w; }
        if (S.phase !== 'build') break;
        if (w % 3 === 0) await sleep(0);
      }
      mark('market replayed here');
    }
    if (S.phase === 'build' && PRE > 0) { // ?pre=S: join the starting wave S seconds in
      for (const o of by[S.wave + 1] || []) Sim.order(S, o);
      Sim.startWave(S);
      for (let i = 0; i < PRE * 60 && S.phase === 'wave'; i++) Sim.tick(S);
      G.speed = 2;
    }
    S.fx = true; S.ev = []; G.started = true; G.leakWave = S.wave; window.__filmReady = true;
    if (S.phase === 'won' || S.phase === 'lost') { G.over = true; G.showEnd(); return; }
    if (S.phase === 'wave') A.musicState(D.WAVES[S.wave - 1].some(g => ED[g[0]].boss) ? 'boss' : 'wave');
    director(by);
  }
  const get = (u, as) => fetch(u).then(r => (r.ok ? r[as]() : null)).catch(() => null);
  Promise.all([get('win.json', 'text'), get('film.json', 'json')]).then(([text, pre]) => begin(text || '[]', pre));
})();
