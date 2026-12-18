// RIM RIOT — UI / HUD overlay (DOM + canvas text, CSS injected from JS).
// createUI(root, { teams, league, onSound? }) — see docs/SPEC.md "UI". Design size 1920x1080, scaled uniformly:
// the HUD anchors to the window edges, menus stay centred in a 1920x1080 box. No key listeners: drive menus with nav().
//
//   const ui = createUI(document.getElementById('ui'), { teams: TEAMS, league: LEAGUE, onSound: (name) => audio.sfx(name) });
//     onSound gets 'uiMove' | 'uiOk' | 'uiBack' | 'uiStart' whenever a nav()/click actually did something.
//
// MENUS (one at a time, each call replaces the previous screen; ui.screen = 'title'|'menu'|'setup'|'controls'|'pause'|'break'|'final'|'intro'|null)
//   showTitle({ onStart })                      any nav action or a click starts
//   showMainMenu({ onChoose })                  onChoose('1p'|'2p'|'coop'|'demo'|'controls'); up/down/ok
//   showSetup({ mode:'1p'|'2p'|'coop'|'demo', onDone, onBack, onHover })
//        onDone({ teams:[homeIndex, awayIndex], difficulty:'rookie'|'pro'|'legend' })  (indices into `teams`; RANDOM is resolved; always 2 different teams;
//        difficulty is 'pro' for '2p'/'demo'). onHover(side 0|1, teamIndex | -1 for RANDOM) fires on every highlight change (+ once per side at open).
//        '1p'/'coop'/'demo': steps home -> away -> difficulty(1p/coop). left/right(up/down) change, ok locks, back steps back (onBack on step 1). Any slot.
//        '2p': slot 0 drives the left card, slot 1 the right one, at the same time; ok = ready, back = un-ready (or onBack when not ready).
//   showControls({ onBack })                    ok or back returns
//   showPause({ onResume, onRestart, onQuit, onControls })      up/down/ok, back = onResume
//   showBreak({ title, sub, teams:[t0,t1], score:[a,b], quarterScores:[[t0 per period],[t1 per period]], playerStats:[4 rows], seconds, onDone })
//        hides itself after `seconds` (or ok / click), then calls onDone.
//   showFinal({ teams, score, quarterScores, playerStats, mvp /* row | row index | name */, winner /* 0|1 */, onRematch, onMenu })   left/right/ok
//   showIntro({ teams:[t0,t1], seconds = 3.5, onDone })       slides out and hides itself (ok / click skips), then calls onDone.
//   hideScreen(), nav(action:'up'|'down'|'left'|'right'|'ok'|'back', slot 0|1)
//   teams may be team defs or indices; playerStats row = { name, team: 0|1 (or team def / id), pts, fgm, fga, tpm, tpa, dunks, reb, ast, stl, blk, shoves }
// HUD
//   hud.show(bool); hud.setMatch({ teams:[t0,t1], players:[{ def, team: 0|1 | teamDef, label:'P1'|'P2'|'CPU', human }] x4 })
//   hud.update({ score:[a,b], quarter, overtime, clock, shotClock, phase, possession:-1|0|1,
//                players:[{ turbo, fire, streak, hasBall, sx, sy, onScreen, y }] x4 })          sx/sy in CSS px of the window
//   hud.shotMeter(slot 0|1, null | { sx, sy, fill:0..1, sweet:[a,b] })
// FX
//   callout(text, { tier:1|2|3, color:'#hex', sub })   tag({ sx, sy, text, sub, tone:'perfect'|'good'|'bad'|'info' })
//   banner(text|null)   ticker(text|null, seconds = 3)   flash(color = '#fff', strength = 0.8)   clearFx()
//   setScale() (also automatic via ResizeObserver), scale (getter), dispose()
import { div, PLAYER_COLORS } from './dom.js';
import { setPixelRatio, rerenderAll } from './font.js';
import { createHud, HUD_CSS } from './hud.js';
import { createFx, FX_CSS } from './fx.js';
import { createScreens, SCREENS_CSS } from './screens.js';

const DW = 1920, DH = 1080;
const STYLE_ID = 'rr-ui-style';

const BASE_CSS = `
.rr-stage{position:absolute;left:0;top:0;width:${DW}px;height:${DH}px;transform-origin:0 0;pointer-events:none;overflow:hidden;
  font-family:'Arial Narrow','Helvetica Neue',Arial,sans-serif;font-weight:700;font-stretch:condensed;color:#fff;line-height:1.15;
  user-select:none;-webkit-user-select:none;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.rr-stage *{box-sizing:border-box}
.rr-layer{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none}
canvas.rr-t{display:block;flex:none;pointer-events:none}
`;

function injectCss() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = BASE_CSS + HUD_CSS + FX_CSS + SCREENS_CSS;
  document.head.appendChild(s);
}

export function createUI(root, opts = {}) {
  const teams = opts.teams || [];
  const league = opts.league || { name: 'THE RIOT CIRCUIT', game: 'RIM RIOT' };
  injectCss();

  const stage = div('rr-stage');
  const hudLayer = div('rr-layer'), markLayer = div('rr-layer'), fxLayer = div('rr-layer'), screenLayer = div('rr-layer'), flashLayer = div('rr-layer');
  // order: markers under the HUD chrome, calls above both, menus above calls, flash on top
  stage.append(markLayer, hudLayer, fxLayer, screenLayer, flashLayer);
  root.appendChild(stage);

  let scale = 1, dw = DW, dh = DH;
  const ctx = {
    teams, league, hudLayer, markLayer, fxLayer, screenLayer, flashLayer,
    scale: () => scale, dw: () => dw, dh: () => dh,
    sound: (name) => { if (opts.onSound) opts.onSound(name); },
    flash: (c, s) => fx.flash(c, s),
  };

  function setScale() {
    const w = root.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : DW) || DW;
    const h = root.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : DH) || DH;
    scale = Math.max(0.05, Math.min(w / DW, h / DH));
    dw = w / scale; dh = h / scale;
    stage.style.width = dw + 'px';
    stage.style.height = dh + 'px';
    stage.style.transform = 'scale(' + scale + ')';
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    if (setPixelRatio(scale * dpr)) rerenderAll(stage);
    return scale;
  }
  setScale();

  const hud = createHud(ctx);
  const fx = createFx(ctx);
  const screens = createScreens(ctx);

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => setScale());
    ro.observe(root);
  }

  const api = {
    showTitle: screens.showTitle,
    showMainMenu: screens.showMainMenu,
    showSetup: screens.showSetup,
    showControls: screens.showControls,
    showPause: screens.showPause,
    showBreak: screens.showBreak,
    showFinal: screens.showFinal,
    showIntro: screens.showIntro,
    hideScreen: screens.hideScreen,
    get screen() { return screens.screen; },
    nav: (action, slot) => screens.nav(action, slot),
    hud: { show: hud.show, setMatch: hud.setMatch, update: hud.update, shotMeter: hud.shotMeter },
    callout: fx.callout,
    tag: fx.tag,
    banner: fx.banner,
    ticker: fx.ticker,
    flash: fx.flash,
    clearFx: fx.clear,
    setScale,
    get scale() { return scale; },
    dispose() {
      if (ro) ro.disconnect();
      screens.dispose();
      fx.dispose();
      stage.remove();
    },
  };
  return api;
}

export { PLAYER_COLORS };
export default createUI;
