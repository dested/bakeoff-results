// UI dev page: fake HUD feed over a dark gradient that stands in for the 3D scene, plus keys to trigger
// every call / screen. Query params: ?screen=title|mode|team|controls|intro|break|final|pause|hud  &call=slam
// &replay=1 &fire=1 &mode=1p|versus|coop  &help=1.  `window.__ui` exposes { ui, dev } for screenshot scripts.
import { createUI, createMenuInput } from '../ui/index.js';
import { TEAMS, PLAYERS } from '../shared/teams.js';

const params = new URLSearchParams(location.search);
const bg = document.getElementById('gl');
const bgx = bg.getContext('2d');
document.getElementById('ui')?.remove(); // the bundler's placeholder div
const uiCanvas = document.createElement('canvas');
uiCanvas.id = 'ui';
uiCanvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none';
document.body.appendChild(uiCanvas);

const ui = createUI({ canvas: uiCanvas, audio: null, teams: TEAMS, players: PLAYERS });
let W = 0, H = 0;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  const dpr = +(params.get('dpr') || window.devicePixelRatio || 1);
  bg.width = W; bg.height = H;
  ui.resize(W, H, dpr);
}
window.addEventListener('resize', resize);
resize();

// ---- fake match state --------------------------------------------------------------------------------------------
const dev = {
  mode: params.get('mode') || 'versus',
  quarter: 2, clock: 87.3, shotClock: 14.6, score: [48, 44], possession: 0,
  fire: params.get('fire') != null ? +params.get('fire') : -1,
  dunk: params.get('dunk') != null ? +params.get('dunk') : -1, oop: params.get('oop') != null ? +params.get('oop') : -1,
  tipper: params.get('tipper') != null ? +params.get('tipper') : -1, phase: params.get('phase') || 'play',
  replay: params.get('replay') === '1', film: false, hud: params.get('screen') ? params.get('screen') === 'hud' : true,
  paused: false, freeze: false, tt: 0,
  shooter: params.get('meter') !== '0', meterT: 0, relFrames: 0, relQ: 'GOOD', mtFixed: params.get('mt') != null ? +params.get('mt') : null,
};
dev.meterRelease = (q) => { dev.relFrames = 3; dev.relQ = q; };

const t0 = 0, t1 = 2;
const colors = [TEAMS[t0].home.primary, TEAMS[t1].home.primary];
const hp = [
  { team: 0, slot: 0, ax: 0.34, ay: 0.62, r: 0.04 }, { team: 0, slot: 1, ax: 0.5, ay: 0.74, r: 0.05 },
  { team: 1, slot: 0, ax: 0.62, ay: 0.58, r: 0.03 }, { team: 1, slot: 1, ax: 0.72, ay: 0.7, r: 0.05 },
];
const players = hp.map((p, i) => {
  const id = TEAMS[i < 2 ? t0 : t1].players[p.slot], pl = PLAYERS[id];
  return {
    idx: i, team: p.team, slot: p.slot, name: pl.name, short: pl.short, number: pl.number, turbo: 0.8, fire: false, hasBall: i === 0,
    human: -1, head: { x: 0, y: 0, visible: true }, stats: { pts: 0, dunks: 0, reb: 0, stl: 0, blk: 0, shv: 0, threes: 0 },
  };
});
const meters = [];
const h = {
  phase: 'play', quarter: 2, quarterLabel: 'Q2', clock: 87.3, shotClock: 14.6, score: [48, 44], teams: [TEAMS[t0], TEAMS[t1]], colors,
  possession: 0, players, shotMeters: meters, replay: false, film: false,
};
function setModeHumans() {
  const m = dev.mode;
  players.forEach((p) => { p.human = -1; });
  if (m === '1p') players[0].human = 0;
  else if (m === 'versus') { players[0].human = 0; players[2].human = 1; }
  else if (m === 'coop') { players[0].human = 0; players[1].human = 1; }
}
setModeHumans();

function feed(dt) {
  dev.tt += dt;
  const t = dev.tt;
  if (!dev.freeze) {
    dev.clock -= dt; if (dev.clock < 0) dev.clock = 119.9;
    dev.shotClock -= dt; if (dev.shotClock < 0) dev.shotClock = 24;
  }
  h.clock = dev.clock; h.shotClock = dev.shotClock; h.score = dev.score; h.possession = dev.possession; h.replay = dev.replay; h.film = dev.film;
  h.phase = dev.phase; h.quarter = dev.quarter; h.quarterLabel = dev.quarter > 4 ? 'OT' : 'Q' + dev.quarter;
  for (let i = 0; i < 4; i++) {
    const p = players[i], c = hp[i];
    const px = (c.ax + Math.sin(t * (0.5 + i * 0.13) + i) * c.r * 1.5) * W;
    const py = (c.ay + Math.cos(t * (0.4 + i * 0.1) + i * 2) * c.r * 0.6) * H;
    p._px = px; p._py = py;
    p.head.x = px; p.head.y = py - H * 0.2; p.head.visible = true;
    p.turbo = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.7);
    if (i === 1) p.turbo = Math.max(0, 1 - ((t * 0.12) % 1));
    p.fire = dev.fire === i;
    p.dunkReady = dev.dunk === i; p.oopReady = dev.oop === i; p.tipper = dev.tipper === i;
    p.hasBall = i === dev.possession * 2;
  }
  // fake shot meter on player 0: auto cycle, a frozen cursor (?mt=0.5) or an explicit release (dev.meterRelease('PERFECT'))
  meters.length = 0;
  const hd = players[0].head;
  if (dev.relFrames > 0) {
    dev.relFrames--;
    meters.push({ idx: 0, head: hd, t: 0.5, good0: 0.44, good1: 0.58, released: true, quality: dev.relQ });
  } else if (dev.mtFixed != null) {
    meters.push({ idx: 0, head: hd, t: dev.mtFixed, good0: 0.44, good1: 0.58, released: false, quality: null });
  } else if (dev.shooter) {
    dev.meterT += dt;
    const cyc = 3.2, k = dev.meterT % cyc;
    if (k < 0.9) meters.push({ idx: 0, head: hd, t: k / 0.9, good0: 0.44, good1: 0.58, released: false, quality: null });
    else if (k < 1.0) {
      const q = ['PERFECT', 'GOOD', 'EARLY', 'LATE'][Math.floor(dev.meterT / cyc) % 4];
      meters.push({ idx: 0, head: hd, t: 0.5, good0: 0.44, good1: 0.58, released: true, quality: q });
    }
  }
}

function paintScene(c, w, hh, t) {
  const g = c.createLinearGradient(0, 0, 0, hh);
  g.addColorStop(0, '#0d1230'); g.addColorStop(0.42, '#1b2250'); g.addColorStop(0.43, '#8a5a2a'); g.addColorStop(1, '#4a2e14');
  c.fillStyle = g; c.fillRect(0, 0, w, hh);
  // stands glow
  for (let i = 0; i < 90; i++) { c.fillStyle = `hsl(${(i * 47) % 360},60%,${20 + (i * 13) % 25}%)`; c.fillRect((i * 97) % w, hh * 0.18 + ((i * 53) % (hh * 0.22)), 12, 10); }
  // court lines
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(w * 0.12, hh * 0.45); c.lineTo(w * 0.88, hh * 0.45); c.lineTo(w * 1.0, hh * 0.98); c.lineTo(0, hh * 0.98); c.closePath(); c.stroke();
  c.beginPath(); c.moveTo(w * 0.5, hh * 0.45); c.lineTo(w * 0.5, hh * 0.98); c.stroke();
  // hoops
  c.fillStyle = '#ddd'; c.fillRect(w * 0.12, hh * 0.28, 8, hh * 0.17); c.fillRect(w * 0.87, hh * 0.28, 8, hh * 0.17);
  c.fillStyle = '#ff6a00'; c.fillRect(w * 0.12 + 8, hh * 0.38, 26, 5); c.fillRect(w * 0.87 - 26, hh * 0.38, 26, 5);
  // players as capsules
  for (let i = 0; i < 4; i++) {
    const p = players[i];
    const x = p._px || 0, y = p._py || 0, ph = hh * 0.2;
    const col = '#' + colors[p.team].toString(16).padStart(6, '0');
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x, y, ph * 0.28, ph * 0.08, 0, 0, 7); c.fill();
    c.fillStyle = col; c.fillRect(x - ph * 0.14, y - ph * 0.75, ph * 0.28, ph * 0.5);
    c.fillStyle = '#c68a5e'; c.beginPath(); c.arc(x, y - ph * 0.88, ph * 0.11, 0, 7); c.fill();
    c.fillStyle = '#222'; c.fillRect(x - ph * 0.12, y - ph * 0.25, ph * 0.09, ph * 0.25); c.fillRect(x + ph * 0.03, y - ph * 0.25, ph * 0.09, ph * 0.25);
  }
}

// ---- triggers --------------------------------------------------------------------------------------------------------
const CALLS = {
  1: ['slam', { team: 0, player: 0, text: 'WINDMILL' }], 2: ['three', { team: 1, player: 2 }], 3: ['block', { team: 0, player: 1 }],
  4: ['steal', { team: 1, player: 3, text: 'STOLEN!' }], 5: ['shove', { team: 0, player: 0 }], 6: ['fire', { team: 0, player: 0, text: 'ANVIL IS ON FIRE!' }],
  7: ['buzzerBeater', { team: 1, player: 2 }], 8: ['oop', { team: 0, player: 1 }], 9: ['shatter', { team: 0, player: 0 }], 0: ['final', {}],
};
const CALLS2 = {
  q: ['swish', {}], w: ['fireOut', { team: 0, player: 0 }], e: ['goaltend', {}], r: ['shotclock', {}], t: ['overtime', {}], y: ['tipoff', { text: "LET'S RIOT!" }],
  u: ['quarterStart', { text: 'QUARTER 2' }], i: ['quarterEnd', { text: 'END OF Q1' }], o: ['streak', { text: '3 IN A ROW', team: 0, player: 0 }], p: ['comeback', { team: 1 }],
  a: ['brick', {}], s: ['reb', {}], d: ['perfect', {}], f: ['bigshove', { team: 0, player: 0 }], g: ['lastMinute', { text: '1 MINUTE LEFT' }],
  h: ['readygo', { text: '3' }], j: ['readygo', { text: 'GO!' }],
};
dev.call = (k, d) => ui.call(k, d || {});
dev.callIndex = (name) => { const e = CALLS[name] || CALLS2[name]; if (e) ui.call(e[0], e[1]); };

const sampleInfo = (over = {}) => {
  const ps = players.map((p, i) => ({ idx: i, team: p.team, slot: p.slot, name: p.name, short: p.short, number: p.number, stats: { pts: 4 + i * 5, dunks: i, reb: 2 + i, stl: i % 2, blk: i === 1 ? 2 : 0, shv: i === 3 ? 1 : 0, threes: i === 2 ? 3 : 0 } }));
  return Object.assign({
    teams: [TEAMS[t0], TEAMS[t1]], colors, score: [48, 44], byQuarter: [[12, 14, 10, 12], [9, 11, 12, 12]], players: ps, quarter: 2, title: 'HALFTIME',
    seconds: 12, config: sampleConfig(), winner: 0, overtime: false,
  }, over);
};
function sampleConfig() {
  const humans = dev.mode === '1p' ? [{ team: 0, slot: 0, pad: 0 }] : dev.mode === 'versus' ? [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 1, pad: 1 }] : [{ team: 0, slot: 0, pad: 0 }, { team: 0, slot: 1, pad: 1 }];
  return { mode: dev.mode, difficulty: 1, teams: [t0, t1], humans, seed: 1, quarterSeconds: 120, overtimeSeconds: 60 };
}

const screens = {
  title: () => { ui.showMenu('title'); },
  mode: () => { ui.showMenu('mode'); },
  team: () => { ui.showMenu('team'); },
  controls: () => { ui.showMenu('controls'); },
  intro: () => ui.showIntro({ config: sampleConfig() }),
  break: () => ui.showBreak(sampleInfo()),
  final: () => ui.showFinal(sampleInfo({ title: 'FINAL', score: [96, 88], winner: 0 })),
  pause: () => ui.showPause({ config: sampleConfig() }),
  hud: () => {},
};
dev.show = (name) => { ui.hideMenu(); ui.hideAll && ui.hideAll(); (screens[name] || (() => {}))(); };

// feed menu-nav events from keyboard/gamepads via the helper (what the lead will do)
ui.onStart = (cfg) => { console.log('onStart', JSON.stringify(cfg)); dev.lastConfig = cfg; };
ui.onIntroDone = () => console.log('intro done');
ui.onBreakDone = () => console.log('break done');
ui.onFinal = (c) => console.log('final choice', c);
ui.onPause = (c) => console.log('pause choice', c);
const mi = createMenuInput({ onEvent: (ev) => { if (ui.blocking) { if (ui.pauseActive) ui.pauseInput(ev); else ui.menuInput(ev); } } });
dev.press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));

window.addEventListener('keydown', (e) => {
  if (ui.blocking) return;
  if (e.altKey || e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (e.shiftKey && k === 'm') { dev.show('title'); return; }
  if (CALLS[k]) ui.call(CALLS[k][0], CALLS[k][1]);
  else if (CALLS2[k]) ui.call(CALLS2[k][0], CALLS2[k][1]);
  else if (k === 'z') dev.score[0] += 3;
  else if (k === 'x') dev.score[1] += 2;
  else if (k === 'c') dev.fire = dev.fire < 0 ? 0 : -1;
  else if (k === 'v') dev.replay = !dev.replay;
  else if (k === 'b') dev.show('break');
  else if (k === 'n') dev.show('final');
  else if (k === 'm') dev.show('pause');
  else if (k === ',') dev.show('intro');
  else if (k === '.') ui.feedback(players[0].head.x, players[0].head.y - 120, ['PERFECT RELEASE', 'CONTESTED', 'BLOCKED', '+3'][(Math.random() * 4) | 0], ['good', 'bad', 'info'][(Math.random() * 3) | 0]);
  else if (k === '/') { dev.mode = dev.mode === '1p' ? 'versus' : dev.mode === 'versus' ? 'coop' : '1p'; setModeHumans(); }
  else if (k === 'l') ui.setOverlayFlash('#ffffff', 0.7);
  else if (k === 'k') dev.film = !dev.film;
});

const first = params.get('screen');
if (first && first !== 'hud') screens[first] && screens[first]();
if (params.get('call')) for (const c of params.get('call').split(',')) { if (CALLS[c] || CALLS2[c]) dev.callIndex(c); else ui.call(c, { team: 0, player: 0, text: params.get('text') || undefined }); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  paintScene(bgx, W, H, now / 1000);
  feed(dev.paused ? 0 : dt);
  ui.drawHUD(ui.menuActive ? null : (dev.hud ? h : null), dev.paused ? 0 : dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__ui = { ui, dev, h, players, mi };
// frame counter for perf checks (window.__ui.dev.fps)
{ let n = 0, t0 = performance.now(); const loop = () => { n++; const t = performance.now(); if (t - t0 > 1000) { dev.fps = Math.round((n * 1000) / (t - t0)); n = 0; t0 = t; } requestAnimationFrame(loop); }; loop(); }

// CPU cost of drawHUD (ms per frame, averaged) with a banner active: window.__ui.dev.bench(300)
dev.bench = (n = 300) => {
  ui.hideAll();
  ui.call('slam', { team: 0, player: 0, text: 'WINDMILL' });
  const t0 = performance.now();
  for (let i = 0; i < n; i++) { feed(1 / 60); ui.drawHUD(h, 1 / 60); }
  uiCanvas.getContext('2d').getImageData(0, 0, 1, 1); // flush
  return (performance.now() - t0) / n;
};
