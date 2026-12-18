// Puff's Bubble Party: app shell, DOM renderer, input, audio, film and monkey hooks.

import {
  Game, LAND_ORDER, LANDS, clamp, WIND_TUCK_AT, PARENT_HOLD_TIME,
} from './core.js';
import { puffSVG, starPath, heartPath } from './puff.js';
import { landSVG, iconSVG, landIconSVG } from './scenes.js';
import { FX } from './fx.js';
import { AudioEngine } from './audio.js';
import { createFilm } from './film.js';
import { createKidApi } from './monkey.js';

const byId = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
if (FILM) document.body.classList.add('film');

const stage = byId('stage');
const sceneA = byId('scene-a');
const sceneB = byId('scene-b');
const puffLayer = byId('puff-layer');
const puffEl = byId('puff');
const friendEls = [byId('friend-0'), byId('friend-1')];
const uiLayer = byId('ui-layer');
const wishbar = byId('wishbar');
const portalEl = byId('portal');
const newLandEl = byId('newland');
const atlasEl = byId('atlas');
const atlasInner = byId('atlas-inner');
const hintEl = byId('hint');
const parentGate = byId('parent-gate');
const parentPanel = byId('parent-panel');
const fadeEl = byId('fade');

// ---------- storage ----------
const storage = (() => {
  try {
    const k = 'puff.probe';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch (e) { return null; }
})();

function loadUnlocked() {
  if (!storage) return ['meadow'];
  try {
    const raw = JSON.parse(storage.getItem('puff.unlocked.v1') || 'null');
    if (Array.isArray(raw)) {
      const list = raw.filter((l) => LAND_ORDER.includes(l));
      if (list.length) return list;
    }
  } catch (e) { /* ignore */ }
  return ['meadow'];
}
let muted = false;
try { muted = !!storage && storage.getItem('puff.muted.v1') === '1'; } catch (e) { /* ignore */ }

// ---------- game + systems ----------
const W0 = Math.max(1, window.innerWidth || 1180);
const H0 = Math.max(1, window.innerHeight || 820);
const game = new Game({
  W: W0, H: H0, film: FILM, visual: true, persist: !FILM, storage,
  unlocked: FILM ? undefined : loadUnlocked(),
  seed: (Date.now() ^ 0x9e3779b9) >>> 0,
});
const fx = new FX(byId('fx'), byId('overlay-fx'), game);
const audio = new AudioEngine();
audio.game = game;
audio.setMuted(muted);
audio.setLand(game.state.land);

let filmObj = null;
if (FILM) {
  filmObj = createFilm(game);
  window.__film = filmObj;
  try { audio.init(); audio.unlock(); audio.kick(); } catch (e) { /* ignore */ }
  const retry = setInterval(() => {
    if (audio.unlocked) { clearInterval(retry); return; }
    try { audio.unlock(); audio.kick(); } catch (e) { /* ignore */ }
  }, 250);
  window.addEventListener('pointerdown', () => { try { audio.kick(); } catch (e) { /* ignore */ } }, true);
}

// ---------- Puff + friends + bed art ----------
puffEl.innerHTML = puffSVG('puff', 'main');
puffEl.dataset.land = game.state.land;
puffEl.dataset.expr = 'idle';
friendEls.forEach((el, i) => {
  el.innerHTML = puffSVG('friend' + i, i === 0 ? 'peach' : 'mint');
  el.dataset.land = 'disco';
  el.dataset.expr = 'happy';
});

function bedBackSVG() {
  const s1 = starPath(96, 176, 13, 6);
  const s2 = starPath(150, 154, 9, 4);
  return `<svg viewBox="0 0 520 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="bed-halo" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#fff3c4" stop-opacity="0.55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="bed-cloud" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#f4ecff"/><stop offset="1" stop-color="#d9c9ff"/>
      </linearGradient>
      <linearGradient id="bed-pillow" x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe4f4"/>
      </linearGradient>
    </defs>
    <ellipse cx="260" cy="240" rx="250" ry="68" fill="url(#bed-halo)"/>
    <ellipse cx="260" cy="262" rx="205" ry="34" fill="#3b2a8f" opacity="0.22"/>
    <g fill="url(#bed-cloud)">
      <ellipse cx="118" cy="222" rx="98" ry="58"/>
      <ellipse cx="260" cy="226" rx="132" ry="64"/>
      <ellipse cx="404" cy="220" rx="102" ry="58"/>
      <ellipse cx="182" cy="196" rx="82" ry="50"/>
      <ellipse cx="336" cy="196" rx="88" ry="50"/>
    </g>
    <g fill="#ffffff" opacity="0.75">
      <ellipse cx="170" cy="176" rx="42" ry="22"/>
      <ellipse cx="338" cy="170" rx="46" ry="22"/>
      <ellipse cx="252" cy="182" rx="38" ry="20"/>
    </g>
    <g transform="rotate(-7 392 146)">
      <ellipse cx="392" cy="146" rx="82" ry="46" fill="url(#bed-pillow)" stroke="#c9b4ff" stroke-width="6"/>
      <ellipse cx="392" cy="142" rx="62" ry="29" fill="none" stroke="#ffffff" stroke-width="6" opacity="0.9"/>
      <path d="${s1}" fill="#ffe27a" opacity="0.9"/>
      <path d="${s2}" fill="#ffb3e2" opacity="0.9"/>
      <path d="${heartPath(430, 164, 8)}" fill="#ff9fd4" opacity="0.85"/>
    </g>
    <path d="M48,206 C110,192 150,214 208,208 C268,200 308,222 366,212 C418,204 448,198 478,212" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
  </svg>`;
}

function blanketSVG() {
  const s1 = starPath(86, 150, 17, 8);
  const s2 = starPath(190, 186, 13, 6);
  const s3 = starPath(292, 142, 18, 8);
  const s4 = starPath(338, 190, 11, 5);
  return `<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="bl-grad" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stop-color="#bda6ff"/><stop offset="0.55" stop-color="#9a85f7"/><stop offset="1" stop-color="#7f6be8"/>
      </linearGradient>
      <linearGradient id="bl-hem" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff4ff"/><stop offset="1" stop-color="#f0dcff"/>
      </linearGradient>
    </defs>
    <path d="M24,66 C64,36 112,48 154,58 C204,70 244,38 298,52 C334,60 362,52 378,66 L378,190 C378,218 356,234 328,234 L68,234 C40,234 22,216 22,190 Z" fill="url(#bl-grad)" stroke="#f2e8ff" stroke-width="8" stroke-linejoin="round"/>
    <path d="M24,66 C64,36 112,48 154,58 C204,70 244,38 298,52 C334,60 362,52 378,66 L378,100 C350,88 322,98 286,90 C240,78 202,106 150,94 C106,82 62,74 24,100 Z" fill="url(#bl-hem)" stroke="#f2e8ff" stroke-width="7" stroke-linejoin="round"/>
    <g opacity="0.95">
      <path d="${s1}" fill="#fff2a8"/><path d="${s2}" fill="#ffe27a"/>
      <path d="${s3}" fill="#ffd0f0"/><path d="${s4}" fill="#aef2ff"/>
      <path d="M146,132 A16,16 0 1 0 164,152 A12,12 0 0 1 146,132 Z" fill="#fff2a8"/>
      <path d="M246,120 A14,14 0 1 0 262,138 A10,10 0 0 1 246,120 Z" fill="#c9f6ff"/>
      <circle cx="124" cy="190" r="6" fill="#fff" opacity="0.75"/><circle cx="230" cy="204" r="5" fill="#fff" opacity="0.7"/><circle cx="352" cy="116" r="5" fill="#fff" opacity="0.75"/>
    </g>
    <path d="M24,196 C70,186 104,204 156,198 C214,190 256,210 310,200 C340,194 362,196 378,188" fill="none" stroke="#6a56d6" stroke-width="4" stroke-linecap="round" opacity="0.35"/>
  </svg>`;
}

const bedBack = document.createElement('div');
bedBack.id = 'bed-back';
bedBack.className = 'bed-deco';
bedBack.innerHTML = bedBackSVG();
const blanket = document.createElement('div');
blanket.id = 'blanket';
blanket.className = 'bed-deco';
blanket.innerHTML = blanketSVG();
puffLayer.insertBefore(bedBack, puffEl);
puffLayer.appendChild(blanket);

const fingerSVG = `<svg viewBox="0 0 64 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M20 79 C15 70 16 61 18 52 L20 36 C20 29 29 28 30 35 L31 45 L31 18 C31 10 41 10 41 18 L41 41 L42 27 C42 20 51 20 51 27 L51 43 L52 33 C52 26 60 27 60 34 L59 57 C59 69 52 79 42 80 Z" fill="#fff7fb" stroke="#a44c94" stroke-width="4.2" stroke-linejoin="round"/>
  <path d="M30 35 C29 28 20 29 20 36" fill="none" stroke="#a44c94" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
  <rect x="15" y="70" width="36" height="14" rx="7" fill="#ff8fcf" stroke="#a44c94" stroke-width="4"/>
  <path d="M31 45 L31 56 M41 41 L41 54 M51 43 L51 54" stroke="#e7b6dc" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
</svg>`;

// ---------- scenes ----------
let sceneLand = null;
let activeScene = 0;
function setScene(land, instant = false) {
  if (sceneLand === land) return;
  sceneLand = land;
  const layers = [sceneA, sceneB];
  const cur = layers[activeScene];
  const next = layers[1 - activeScene];
  next.innerHTML = landSVG(land);
  if (instant) {
    next.classList.add('active');
    cur.classList.remove('active');
  } else {
    void next.offsetWidth;
    next.classList.add('active');
    cur.classList.remove('active');
  }
  activeScene = 1 - activeScene;
  stage.dataset.land = land;
}
setScene(game.state.land, true);
// clear the unused layer once the first scene is in place
sceneA.classList.add('instant');
sceneB.classList.add('instant');
requestAnimationFrame(() => { sceneA.classList.remove('instant'); sceneB.classList.remove('instant'); });

// ---------- UI builders ----------
const wishEls = new Map();
let wishesLand = null;
function buildWishes(land) {
  wishesLand = land;
  wishEls.clear();
  wishbar.innerHTML = '';
  for (const w of LANDS[land].wishes) {
    const el = document.createElement('div');
    el.className = 'wish-btn';
    el.dataset.id = w.id;
    el.style.setProperty('--c', w.color);
    el.innerHTML = `<span class="wish-inner"><span class="wish-glass"></span><span class="wish-icon">${iconSVG(w.icon, { color: w.color })}</span></span>`;
    wishbar.appendChild(el);
    wishEls.set(w.id, el);
  }
}

let newLandBuilt = null;
function buildNewLand(land) {
  newLandBuilt = land;
  newLandEl.innerHTML = `<span class="nl-glow"></span><span class="nl-burst"><i></i><i></i><i></i><i></i></span><span class="nl-icon">${landIconSVG(land)}</span>`;
}

const atlasTileEls = new Map();
let atlasBuiltKey = '';
let atlasWasOpen = false;
let atlasSerial = 0;
function buildAtlas(tiles, key) {
  atlasBuiltKey = key;
  atlasTileEls.clear();
  atlasInner.innerHTML = '';
  tiles.forEach((t, i) => {
    const el = document.createElement('div');
    el.className = 'atlas-tile';
    el.dataset.land = t.land;
    el.style.animationDelay = (0.05 + i * 0.07).toFixed(2) + 's';
    el.innerHTML = `<span class="atlas-glow"></span><span class="atlas-bubble">${landIconSVG(t.land)}</span><span class="atlas-spark"></span>`;
    atlasInner.appendChild(el);
    atlasTileEls.set(t.land, el);
  });
}

portalEl.innerHTML = `<span class="portal-ring"></span><span class="portal-icon">${iconSVG('portal')}</span>`;
parentGate.innerHTML = `<span class="pg-ring"><i class="pg-fill"></i></span><span class="pg-glyph"><svg viewBox="0 0 24 24"><path d="M12 1.6 Q13 9.4 22.4 12 Q13 14.6 12 22.4 Q11 14.6 1.6 12 Q11 9.4 12 1.6 Z" fill="#fff6c9"/></svg></span>`;

// ---------- parent panel ----------
parentPanel.innerHTML = `
  <div class="pp-card" role="document">
    <div class="pp-top">
      <span class="pp-badge">For grown-ups</span>
      <button class="pp-x" id="pp-close" type="button" aria-label="Close grown-up panel">×</button>
    </div>
    <h1>Puff's Bubble Party</h1>
    <p class="pp-sub">A calm, word-free play world made for little hands. Puff the unicorn lives in a meadow and opens new magical lands as you play together. There is nothing to lose, nothing to buy, and no way to get stuck.</p>
    <div class="pp-stats">
      <div class="pp-stat"><span class="pp-stat-label">Play time this visit</span><strong id="pp-time">under a minute</strong></div>
      <div class="pp-stat"><span class="pp-stat-label">Lands discovered</span><strong id="pp-lands">1 of 5</strong></div>
      <div class="pp-stat"><span class="pp-stat-label">Bubbles popped</span><strong id="pp-pops">0</strong></div>
      <div class="pp-stat"><span class="pp-stat-label">Toots &amp; giggles</span><strong id="pp-toots">0</strong></div>
      <div class="pp-stat"><span class="pp-stat-label">Trips to dreamland</span><strong id="pp-cycles">0</strong></div>
    </div>
    <div class="pp-lands" id="pp-land-row"></div>
    <div class="pp-actions">
      <button class="pp-btn primary" id="pp-back" type="button">Back to play</button>
      <button class="pp-btn" id="pp-sound" type="button">Sound: On</button>
      <button class="pp-btn" id="pp-sleepy" type="button">Start sleepy time now</button>
      <button class="pp-btn danger" id="pp-reset" type="button">Reset progress</button>
    </div>
    <div class="pp-note">
      <p><strong>How it works:</strong> Everything in the play area is pictures and sound — no reading, counting, timers, scores or streaks. Puff taps, bubbles, wishes and new lands all give gentle reactions, and quiet stretches bring a soft pointing hand after a few seconds.</p>
      <p><strong>Sleepy time:</strong> After about 18 minutes of play, Puff naturally winds down, tucks into bed in the moonlit castle and falls asleep. Tapping Puff or the sunrise wakes the meadow for a fresh adventure. You can also start sleepy time yourself from this screen.</p>
      <p><strong>Private by design:</strong> No ads, no purchases, no links, no accounts, no network requests and no analytics. Progress and the sound preference are stored only on this device. The little star in the top-left corner opens this screen after a 3½-second hold, so little fingers don't find it by accident.</p>
    </div>
  </div>`;

const ppTime = byId('pp-time');
const ppLands = byId('pp-lands');
const ppPops = byId('pp-pops');
const ppToots = byId('pp-toots');
const ppCycles = byId('pp-cycles');
const ppLandRow = byId('pp-land-row');
const ppSound = byId('pp-sound');
const ppSleepy = byId('pp-sleepy');
const ppReset = byId('pp-reset');
const ppBack = byId('pp-back');
const ppClose = byId('pp-close');

function refreshParent() {
  const st = game.state;
  const mins = Math.round(playSeconds / 60);
  ppTime.textContent = mins < 1 ? 'under a minute' : mins + (mins === 1 ? ' minute' : ' minutes');
  ppLands.textContent = `${game.unlocked.size} of ${LAND_ORDER.length}`;
  ppPops.textContent = String(st.pops);
  ppToots.textContent = String(st.toots);
  ppCycles.textContent = String(st.cycle);
  ppLandRow.innerHTML = LAND_ORDER.map((l) => `<span class="pp-land ${game.unlocked.has(l) ? 'on' : ''} ${game.unlocked.has(l) ? '' : 'locked'}" title="${LANDS[l].name}">${landIconSVG(l)}</span>`).join('');
  ppSound.textContent = muted ? 'Sound: Off' : 'Sound: On';
  ppSound.classList.toggle('off', muted);
  if (st.windStage === 0) {
    ppSleepy.disabled = false;
    ppSleepy.textContent = 'Start sleepy time now';
  } else if (st.windStage === 1) {
    ppSleepy.disabled = true;
    ppSleepy.textContent = 'Puff is settling down…';
  } else {
    ppSleepy.disabled = true;
    ppSleepy.textContent = 'Puff is asleep';
  }
  ppReset.textContent = 'Reset progress';
}

function openParent() {
  if (FILM) return;
  game.parentOpen = true;
  game.cancelAllPointers();
  game.state.parentHold = null;
  game.state.parentHoldT = 0;
  try { audio.pause(); } catch (e) { /* ignore */ }
  refreshParent();
  parentPanel.classList.add('open');
  parentGate.classList.remove('holding');
  setTimeout(() => { try { ppBack.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 60);
}

function closeParent(resumeAudio = true) {
  parentPanel.classList.remove('open');
  game.parentOpen = false;
  game.state.parentHold = null;
  game.state.parentHoldT = 0;
  if (resumeAudio) {
    try { audio.resume(); audio.kick(); } catch (e) { /* ignore */ }
  }
  try { ppBack.blur(); } catch (e) { /* ignore */ }
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  if (!muted) { try { audio.kick(); } catch (e) { /* ignore */ } }
  try { if (storage) storage.setItem('puff.muted.v1', muted ? '1' : '0'); } catch (e) { /* ignore */ }
  refreshParent();
}

ppBack.addEventListener('click', () => closeParent(true));
ppClose.addEventListener('click', () => closeParent(true));
ppSound.addEventListener('click', toggleMute);
ppSleepy.addEventListener('click', () => {
  if (game.state.windStage !== 0) return;
  closeParent(false);
  try { audio.resume(); audio.kick(); } catch (e) { /* ignore */ }
  game.triggerWindDown('parent');
});
ppReset.addEventListener('click', () => {
  game.resetProgress();
  try { audio.kick(); } catch (e) { /* ignore */ }
  closeParent(true);
  refreshParent();
});
for (const evName of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'wheel']) {
  parentPanel.addEventListener(evName, (e) => e.stopPropagation(), { passive: true });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && parentPanel.classList.contains('open')) { e.preventDefault(); closeParent(true); }
});

// ---------- events ----------
function applyEvent(ev) {
  switch (ev.type) {
    case 'parentOpen':
      openParent();
      return;
    case 'travel':
      audio.setLand(ev.to);
      setScene(ev.to);
      break;
    case 'arrive':
      audio.setLand(ev.land);
      if (sceneLand !== ev.land) setScene(ev.land);
      break;
    case 'windDown':
      audio.setSleepy(true);
      break;
    case 'asleep':
      audio.setSleepy(true);
      break;
    case 'wake':
      audio.setSleepy(false);
      audio.setLand('meadow');
      if (sceneLand !== 'meadow') setScene('meadow');
      break;
    case 'friend': {
      const fe = friendEls[ev.index];
      if (fe) {
        fe.classList.remove('hop');
        void fe.offsetWidth;
        fe.classList.add('hop');
        setTimeout(() => fe.classList.remove('hop'), 620);
      }
      break;
    }
    case 'reset':
      audio.setSleepy(false);
      audio.setLand('meadow');
      if (sceneLand !== 'meadow') setScene('meadow');
      fx.clearAll();
      break;
    default:
      break;
  }
  fx.handle(ev);
  audio.handle(ev);
}
game.onEvent = applyEvent;

// ---------- resize ----------
function resize() {
  const W = Math.max(1, stage.clientWidth || window.innerWidth || 1);
  const H = Math.max(1, stage.clientHeight || window.innerHeight || 1);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  game.resize(W, H);
  fx.resize(W, H, dpr);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 140));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

// ---------- pointer input ----------
function localPoint(e) {
  const r = stage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
stage.addEventListener('pointerdown', (e) => {
  if (FILM) return;
  if (game.parentOpen || parentPanel.classList.contains('open')) return;
  if (e.target && e.target.closest && e.target.closest('#parent-panel')) return;
  e.preventDefault();
  try { audio.kick(); } catch (err) { /* ignore */ }
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const p = localPoint(e);
  game.pointerDown(e.pointerId, p.x, p.y);
}, { passive: false });
stage.addEventListener('pointermove', (e) => {
  if (FILM || game.parentOpen) return;
  const p = localPoint(e);
  game.pointerMove(e.pointerId, p.x, p.y);
}, { passive: true });
const endPointer = (e, cancelled) => {
  if (FILM || game.parentOpen) return;
  const p = localPoint(e);
  try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  if (cancelled) game.pointerCancel(e.pointerId);
  else game.pointerUp(e.pointerId, p.x, p.y);
};
stage.addEventListener('pointerup', (e) => endPointer(e, false));
stage.addEventListener('pointercancel', (e) => endPointer(e, true));
window.addEventListener('blur', () => { if (!FILM) game.cancelAllPointers(); });
window.addEventListener('contextmenu', (e) => { if (!parentPanel.classList.contains('open')) e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (FILM) return;
  if (document.hidden) {
    game.cancelAllPointers();
    try { audio.pause(); } catch (e) { /* ignore */ }
  } else if (!game.parentOpen) {
    try { audio.resume(); } catch (e) { /* ignore */ }
  }
});

// ---------- hint builder ----------
let hintKey = '';
let hintEls = null;
function buildHint(h) {
  if (h.kind === 'drag' && h.dragPath && h.dragPath.length > 1) {
    const d = h.dragPath.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    hintEl.innerHTML = `<svg class="hint-drag-svg" viewBox="0 0 ${game.W} ${game.H}" width="${game.W}" height="${game.H}"><path class="hint-drag-glow" d="${d}"/><path class="hint-drag-line" d="${d}"/><circle class="hint-drag-dot" cx="${h.dragPath[0].x}" cy="${h.dragPath[0].y}" r="10"/></svg><div class="hint-finger hint-finger-drag">${fingerSVG}</div>`;
    hintEls = { drag: h.dragPath, finger: hintEl.querySelector('.hint-finger') };
  } else {
    hintEl.innerHTML = `<div class="hint-ring"></div><div class="hint-finger">${fingerSVG}</div>`;
    hintEls = { ring: hintEl.querySelector('.hint-ring'), finger: hintEl.querySelector('.hint-finger') };
  }
}

// ---------- per-frame UI sync ----------
const setAttr = (el, k, v) => { if (el.getAttribute(k) !== v) el.setAttribute(k, v); };
function setBox(el, l, t, w, h) {
  const key = `${l.toFixed(2)},${t.toFixed(2)},${w.toFixed(2)},${h.toFixed(2)}`;
  if (el.__box === key) return;
  el.__box = key;
  el.style.left = l.toFixed(2) + 'px';
  el.style.top = t.toFixed(2) + 'px';
  el.style.width = w.toFixed(2) + 'px';
  el.style.height = h.toFixed(2) + 'px';
}

let playSeconds = 0;
let blinkT = 2.4, blinkHold = 0;
let lastHoldP = -1;

function syncUI(dt, now) {
  const st = game.state;
  const L = game.layout;
  const S = L.puff.size;

  // Puff
  setBox(puffEl, L.puff.cx - S / 2, L.puff.cy - S / 2, S, S);
  const p = st.puff;
  const tf = `translate3d(${p.ox.toFixed(2)}px,${p.oy.toFixed(2)}px,0) rotate(${p.rot.toFixed(4)}rad) scale(${p.sx.toFixed(3)},${p.sy.toFixed(3)})`;
  if (puffEl.__tf !== tf) { puffEl.__tf = tf; puffEl.style.transform = tf; }
  setAttr(puffEl, 'data-land', st.land);
  setAttr(puffEl, 'data-expr', p.expr);
  setAttr(puffEl, 'data-anim', (p.anim && p.anim.type) || '');
  if (blinkHold > 0) {
    blinkHold -= dt;
    if (blinkHold <= 0) setAttr(puffEl, 'data-blink', '0');
  } else if (p.expr === 'idle' && st.windStage === 0 && !game.parentOpen) {
    blinkT -= dt;
    if (blinkT <= 0) { setAttr(puffEl, 'data-blink', '1'); blinkHold = 0.13; blinkT = 2.3 + Math.random() * 2.9; }
  } else if (puffEl.getAttribute('data-blink') === '1') {
    setAttr(puffEl, 'data-blink', '0');
  }

  // friends
  const showFriends = st.land === 'disco' && !L.winding && L.friends.length > 0;
  for (let i = 0; i < friendEls.length; i++) {
    const el = friendEls[i];
    const f = L.friends[i];
    if (showFriends && f) {
      setBox(el, f.cx - f.size / 2, f.cy - f.size / 2, f.size, f.size);
      if (!el.classList.contains('show')) el.classList.add('show');
    } else if (el.classList.contains('show')) {
      el.classList.remove('show');
    }
  }

  // bed + blanket
  let bedOp = 0, blankOp = 0;
  if (st.windStage === 1) {
    bedOp = clamp((st.windT - 0.35) / 1.1, 0, 1);
    blankOp = clamp((st.windT - (WIND_TUCK_AT - 0.5)) / 0.55, 0, 1);
  } else if (st.windStage === 2) {
    bedOp = 1; blankOp = 1;
  }
  if (bedOp > 0.005) {
    setBox(bedBack, L.puff.cx - S * 0.67, L.puff.cy + S * 0.02, S * 1.34, S * 0.80);
    bedBack.style.opacity = bedOp.toFixed(3);
    bedBack.style.transform = `translateY(${((1 - bedOp) * 26).toFixed(1)}px) scale(${(0.94 + 0.06 * bedOp).toFixed(3)})`;
  } else if (bedBack.style.opacity !== '0') {
    bedBack.style.opacity = '0';
  }
  if (blankOp > 0.005) {
    setBox(blanket, L.puff.cx - S * 0.50, L.puff.cy + S * 0.04, S, S * 0.62);
    blanket.style.opacity = blankOp.toFixed(3);
    blanket.style.transform = `translateY(${((1 - blankOp) * 18).toFixed(1)}px)`;
  } else if (blanket.style.opacity !== '0') {
    blanket.style.opacity = '0';
  }

  // wishes
  if (wishesLand !== st.land) buildWishes(st.land);
  const showWishes = L.wishes.length > 0 && !L.winding;
  wishbar.classList.toggle('hidden', !showWishes);
  if (showWishes) {
    for (const w of L.wishes) {
      const el = wishEls.get(w.id);
      if (!el) continue;
      setBox(el, w.x, w.y, w.r * 2, w.r * 2);
      const press = st.uiPress['wish:' + w.id] || 0;
      const sc = 1 - 0.14 * clamp(press / 0.22, 0, 1);
      el.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)})`;
      const pr = press > 0;
      if (el.classList.contains('pressed') !== pr) el.classList.toggle('pressed', pr);
    }
  }

  // portal
  const showPortal = !L.winding && (st.atlasOpen || game.unlocked.size > 1);
  if (portalEl.classList.contains('hidden') === showPortal) portalEl.classList.toggle('hidden', !showPortal);
  if (showPortal) {
    setBox(portalEl, L.portal.x, L.portal.y, L.portal.r * 2, L.portal.r * 2);
    const pulse = clamp(st.portalPulse, 0, 1);
    const sc = 1 + 0.16 * pulse + (st.atlasOpen ? 0.045 * Math.sin(now * 5) : 0);
    portalEl.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)})`;
    portalEl.classList.toggle('atlas-open', !!st.atlasOpen);
  }

  // new land announcement
  if (L.newLand && st.newLand) {
    if (newLandBuilt !== st.newLand) buildNewLand(st.newLand);
    setBox(newLandEl, L.newLand.x, L.newLand.y, L.newLand.r * 2, L.newLand.r * 2);
    if (!newLandEl.classList.contains('show')) newLandEl.classList.add('show');
  } else if (newLandEl.classList.contains('show')) {
    newLandEl.classList.remove('show');
  }

  // atlas
  if (st.atlasOpen) {
    if (!atlasWasOpen) { atlasWasOpen = true; atlasSerial++; atlasBuiltKey = ''; }
    if (!atlasEl.classList.contains('open')) atlasEl.classList.add('open');
    const tiles = L.atlas ? L.atlas.tiles : [];
    const key = atlasSerial + '|' + tiles.map((t) => t.land).join(',') + '|' + Math.round(game.W) + 'x' + Math.round(game.H);
    if (atlasBuiltKey !== key) buildAtlas(tiles, key);
    for (const t of tiles) {
      const el = atlasTileEls.get(t.land);
      if (!el) continue;
      setBox(el, t.x, t.y, t.r * 2, t.r * 2);
      el.classList.toggle('current', t.land === st.land);
      el.classList.toggle('visited', st.visitedCycle.has(t.land));
    }
    if (!uiLayer.classList.contains('atlas-mode')) uiLayer.classList.add('atlas-mode');
  } else {
    if (atlasWasOpen) { atlasWasOpen = false; atlasBuiltKey = ''; }
    if (atlasEl.classList.contains('open')) atlasEl.classList.remove('open');
    if (uiLayer.classList.contains('atlas-mode')) uiLayer.classList.remove('atlas-mode');
  }

  // hint
  const h = st.hint;
  if (h.visible) {
    const key = (h.targetKey || h.kind || 'h') + '|' + Math.round(game.W) + 'x' + Math.round(game.H);
    if (key !== hintKey) {
      hintKey = key;
      buildHint(h);
    }
    if (!hintEl.classList.contains('show')) hintEl.classList.add('show');
    if (h.kind === 'drag' && hintEls && hintEls.drag) {
      const path = hintEls.drag;
      const u = clamp(h.progress || 0, 0, 0.999);
      const fi = u * (path.length - 1);
      const i0 = Math.floor(fi), i1 = Math.min(path.length - 1, i0 + 1);
      const px = path[i0].x + (path[i1].x - path[i0].x) * (fi - i0);
      const py = path[i0].y + (path[i1].y - path[i0].y) * (fi - i0);
      hintEls.finger.style.transform = `translate3d(${(px - 26).toFixed(1)}px,${(py - 74).toFixed(1)}px,0) rotate(-6deg)`;
    } else if (hintEls && hintEls.ring) {
      const size = Math.max(88, h.r * 2 + 28);
      hintEls.ring.style.left = (h.x - size / 2).toFixed(1) + 'px';
      hintEls.ring.style.top = (h.y - size / 2).toFixed(1) + 'px';
      hintEls.ring.style.width = size.toFixed(0) + 'px';
      hintEls.ring.style.height = size.toFixed(0) + 'px';
      hintEls.finger.style.left = (h.x + Math.min(22, size * 0.16) - 32).toFixed(1) + 'px';
      hintEls.finger.style.top = (h.y - Math.max(36, h.r) - 66).toFixed(1) + 'px';
    }
  } else {
    if (hintKey) { hintKey = ''; hintEls = null; hintEl.innerHTML = ''; }
    if (hintEl.classList.contains('show')) hintEl.classList.remove('show');
  }

  // parent gate progress
  const holdP = st.parentHold ? clamp(st.parentHoldT / PARENT_HOLD_TIME, 0, 1) : 0;
  if (holdP !== lastHoldP) {
    lastHoldP = holdP;
    parentGate.style.setProperty('--p', holdP.toFixed(3));
    parentGate.classList.toggle('holding', holdP > 0.01);
  }
}

// ---------- main loop ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.5, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!game.parentOpen) {
    playSeconds += dt;
    let rem = dt;
    let guard = 0;
    while (rem > 1e-5 && guard++ < 12) {
      const d = Math.min(rem, 0.05);
      if (filmObj) filmObj.step(d);
      game.step(d);
      rem -= d;
    }
    fx.step(dt);
  }
  syncUI(dt, now / 1000);
  fx.draw();
  requestAnimationFrame(frame);
}

// ---------- boot ----------
buildWishes(game.state.land);
syncUI(0, performance.now() / 1000);
fx.draw();
requestAnimationFrame((t) => { lastFrame = t; requestAnimationFrame(frame); });

// tests / movie hooks
window.__game = game;
window.__fx = fx;
window.__audio = audio;
window.__kid = createKidApi(() => game);
