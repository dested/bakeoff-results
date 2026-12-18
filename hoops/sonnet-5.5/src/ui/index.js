// RIM RIOT UI module. All 2D UI is drawn on one overlay canvas in a 1920x1080 reference space.
// See README.md in this folder for the full API.
import { view, setView } from './view.js';
import { pinSprites, cacheStats } from './text.js';
import { lum, icon, ICON_NAMES } from './gfx.js';
import { portrait, crest } from './art.js';
import { createHudState, drawHUDLayer, hudWarmTasks } from './hud.js';
import { createCalls, callWarmTasks } from './calls.js';
import { createFeedback, warmFeedback } from './feedback.js';
import { createMenus, menuWarmTasks } from './menus.js';
import { createScreens, screensWarmTasks } from './screens.js';

export { createMenuInput } from './menuinput.js';

export function createUI({ canvas, audio = null, teams, players }) {
  const ctx = canvas.getContext('2d');
  const hudState = createHudState();
  const calls = createCalls();
  const feedback = createFeedback();
  const menus = createMenus({ teams, players, audio, onStart: (cfg) => { if (ui.onStart) ui.onStart(cfg); } });
  const screens = createScreens({ teams, players, audio });
  const rectsFor = (h, out, focus) => {
    // footprints (reference units) of what the banners should not cover: every player's head + body, the ball carrier,
    // and optional h.ball / h.hoops screen points (CSS px) when the game provides them. Weight 3 for the named player.
    let n = 0;
    const S = view.S;
    const add = (x, y, hw, up, down, w) => { if (n < 8) { const o = n++ * 5; out[o] = x - hw; out[o + 1] = y - up; out[o + 2] = x + hw; out[o + 3] = y + down; out[o + 4] = w; } };
    for (let k = 0; k < h.players.length; k++) {
      const p = h.players[k];
      if (!p.head || p.head.visible === false) continue;
      add(p.head.x / S, p.head.y / S, 95, 150, 280, k === focus ? 4 : p.hasBall ? 2 : 1);
    }
    if (h.ball && h.ball.visible !== false) add(h.ball.x / S, h.ball.y / S, 110, 110, 110, 3);
    if (h.hoops) for (let k = 0; k < h.hoops.length; k++) { const q = h.hoops[k]; if (q && q.visible !== false) add(q.x / S, q.y / S, 170, 150, 150, 4); }
    return n;
  };
  const probe = {
    live: () => !!lastH && !lastH.replay && (lastH.phase === 'play' || lastH.phase === 'tipoff' || lastH.phase === 'pregame'),
    avoid: (out, focus) => (lastH ? rectsFor(lastH, out, focus) : 0),
  };
  calls.setProbe(probe);
  let lastH = null, replayOn = false;
  let flashAlpha = 0, flashColor = '#fff';
  let lastWall = performance.now() / 1000;
  let warmPromise = null, warmDev = 0, rewarmTimer = 0;

  const ui = {
    onStart: null, onIntroDone: null, onBreakDone: null, onFinal: null, onPause: null,
    teams, players,

    // true while any menu / intro / break / final / pause screen is up (the lead should feed menuInput then)
    get menuActive() { return menus.active; },
    get pauseActive() { return screens.pz.active; },
    get blocking() { return menus.active || screens.intro.active || screens.brk.active || screens.fin.active || screens.pz.active; },

    resize(w, h, dpr = 1) {
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      setView(w, h, dpr);
      // the sprite cache is keyed to the device scale and is dropped when it changes: refill it (debounced) if we had warmed it
      if (warmPromise && Math.abs(view.dev - warmDev) > 1e-4) {
        warmPromise = null;
        clearTimeout(rewarmTimer);
        rewarmTimer = setTimeout(() => ui.warm(), 350);
      }
    },

    /**
     * Pre-render everything that is otherwise built lazily (call banners, HUD digits / names / chips, feedback texts, menus,
     * intro / break / final / pause screens, portraits, crests, icons) so nothing hitches the first time it appears.
     * Call after `resize()`. Returns a Promise that resolves when done; the work runs in ~10 ms slices (it takes a few hundred ms
     * in total) unless `{ sync: true }` is passed (blocks until finished). Calling it again is harmless and returns the same promise.
     */
    warm(opts = {}) {
      if (warmPromise && Math.abs(view.dev - warmDev) < 1e-4) return warmPromise;
      warmDev = view.dev;
      const t0 = performance.now();
      const cv = document.createElement('canvas');
      cv.width = 96; cv.height = 96;
      const wctx = cv.getContext('2d');
      const tasks = [];
      tasks.push(() => { for (const n of ICON_NAMES) icon(n); });
      tasks.push(() => {
        for (const t of teams) for (const kit of [t.home, t.away]) crest(t, kit);
        for (const t of teams) for (const id of t.players) for (const kit of [t.home, t.away]) { const p = players[id]; if (p) portrait(p.look, kit, p.number, p.id); }
      });
      tasks.push(warmFeedback);
      const tag = (name, list) => { list.forEach((f, n) => { f.tag = name + n; tasks.push(f); }); };
      tag('call', callWarmTasks(teams, players)); tag('hud', hudWarmTasks(teams, players));
      tag('menu', menuWarmTasks(teams, players)); tag('screen', screensWarmTasks(teams, players));
      const run = (fn) => {
        wctx.setTransform(1, 0, 0, 1, 0, 0);
        wctx.clearRect(0, 0, 96, 96);
        wctx.setTransform(view.dev, 0, 0, view.dev, 0, 0);
        wctx.imageSmoothingEnabled = false;
        fn(wctx);
      };
      const finish = () => { pinSprites(false); ui.warmStats = Object.assign({ ms: Math.round(performance.now() - t0), tasks: tasks.length }, cacheStats()); };
      if (opts.sync) {
        pinSprites(true);
        try { for (const fn of tasks) run(fn); } finally { finish(); }
        warmPromise = Promise.resolve(ui.warmStats);
        return warmPromise;
      }
      const budget = opts.sliceMs || 10;
      let k = 0;
      warmPromise = new Promise((resolve) => {
        const slice = () => {
          const s0 = performance.now();
          pinSprites(true);
          try {
            while (k < tasks.length && performance.now() - s0 < budget) {
              try { const q0 = performance.now(); run(tasks[k]); if (opts.profile) (ui.warmProfile || (ui.warmProfile = []))[k] = [tasks[k].tag || 'misc' + k, Math.round((performance.now() - q0) * 10) / 10]; } catch (e) { console.warn('ui.warm task failed', e); }
              k++;
            }
          } finally { pinSprites(false); }
          if (k < tasks.length) setTimeout(slice, 0);
          else { finish(); resolve(ui.warmStats); }
        };
        slice();
      });
      return warmPromise;
    },

    // ---- in-game ----------------------------------------------------------------------------------------------
    drawHUD(h, dt = 1 / 60) {
      const now = performance.now() / 1000;
      const wallDt = Math.min(0.1, Math.max(0, now - lastWall));
      lastWall = now;
      view.wall += wallDt;
      dt = Math.min(0.1, Math.max(0, dt));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view.dev, 0, 0, view.dev, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (menus.active) {
        menus.draw(ctx, wallDt, view.wall);
      } else {
        if (h) { lastH = h; replayOn = !!h.replay; }
        // while the pause panel is up keep drawing the last HUD underneath even if no state is passed
        const hh = h || (screens.pz.active ? lastH : null);
        hudState.paused = screens.pz.active;
        if (hh) drawHUDLayer(ctx, hh, dt, hudState, view.wall);
        calls.update(dt);
        calls.draw(ctx, view.W, view.H);
        feedback.update(dt);
        feedback.draw(ctx);
        screens.replay = replayOn;
        screens.draw(ctx, view.wall, wallDt);
      }
      if (flashAlpha > 0) {
        ctx.globalAlpha = Math.min(1, flashAlpha); ctx.fillStyle = flashColor; ctx.fillRect(0, 0, view.W, view.H); ctx.globalAlpha = 1;
        flashAlpha = Math.max(0, flashAlpha - wallDt * 2.2);
      }
    },

    // ---- menus & screens --------------------------------------------------------------------------------------
    showMenu(screen = 'title', opts = {}) { screens.hideAll(); calls.clear(); menus.show(screen, opts, view.wall); },
    hideMenu() { menus.hide(); },
    menuInput(ev) {
      if (screens.pz.active) return screens.pz.input(ev);
      if (menus.active) return menus.input(ev);
      if (screens.fin.active) return screens.fin.input(ev);
      if (screens.brk.active) return screens.brk.input(ev);
      if (screens.intro.active) return screens.intro.input(ev);
      return false;
    },
    pauseInput(ev) { return screens.pz.active ? screens.pz.input(ev) : ui.menuInput(ev); },
    showIntro(info) { screens.showIntro(info, view.wall); },
    showBreak(info) { screens.showBreak(info, view.wall); },
    showFinal(info) { screens.showFinal(info, view.wall); },
    showPause(opts) { screens.showPause(opts || {}, view.wall); },
    hidePause() { screens.pz.active = false; },
    hideIntro() { screens.intro.active = false; },
    hideBreak() { screens.brk.active = false; },
    hideFinal() { screens.fin.active = false; },
    hideAll() { menus.hide(); screens.hideAll(); },

    call(key, data = {}) {
      if (replayOn) return; // call banners are dropped silently while a replay is showing
      const info = resolveInfo(data);
      calls.push(key, info);
    },
    feedback(x, y, text, tone) { feedback.add(x, y, text, tone); },
    setOverlayFlash(color, alpha = 0.6) { flashColor = color; flashAlpha = Math.max(flashAlpha, alpha); },
    clearCalls() { calls.clear(); feedback.clear(); },
    /** true while a call banner is on screen (handy to delay e.g. a replay start) */
    get callsBusy() { return calls.busy(); },
  };

  // screens report back through the ui.on* callbacks
  screens.onIntroDone = () => { if (ui.onIntroDone) ui.onIntroDone(); };
  screens.onBreakDone = () => { if (ui.onBreakDone) ui.onBreakDone(); };
  screens.onFinal = (c) => { if (ui.onFinal) ui.onFinal(c); };
  screens.onPause = (c) => { if (ui.onPause) ui.onPause(c); };

  function resolveInfo(data) {
    const info = { focus: -1, text: data.text || null, sub: data.sub || null, pname: null, abbr: null, teamHex: 0xffd21a, teamLum: 0.6 };
    let team = data.team;
    let pl = data.player;
    if (typeof pl === 'number' && lastH && lastH.players[pl]) {
      const p = lastH.players[pl];
      info.focus = pl;
      if (team == null) team = p.team;
      info.pname = p.short || p.name;
    } else if (typeof pl === 'string') info.pname = pl.toUpperCase();
    else if (pl && typeof pl === 'object') { info.pname = (pl.short || pl.name || '').toUpperCase(); if (team == null && pl.team != null) team = pl.team; }
    if (team != null && typeof team === 'object') team = teams.indexOf(team);
    if (typeof team === 'number' && team >= 0 && lastH) {
      info.teamHex = lastH.colors[team];
      info.abbr = lastH.teams[team].abbr;
      info.teamLum = lum(info.teamHex);
    }
    return info;
  }

  return ui;
}
