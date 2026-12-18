import { Renderer } from './render.js';
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';
import { Film } from './film.js';
import { getZone, collideCircle, ZONE_ORDER } from '../../shared/zones.js';
import { getClass } from '../../shared/classes.js';
import { RARITY_INDEX } from '../../shared/items.js';

const LS_TOKEN = 'brimholt_token_v1';
const LS_SAVE = 'brimholt_save_v1';
const LS_MUTE = 'brimholt_mute_v1';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FILM_MODE = new URLSearchParams(location.search).has('film');

function rarNum(r) {
  if (typeof r === 'number') return r;
  if (typeof r === 'string') { const k = RARITY_INDEX[r.toLowerCase()]; if (k !== undefined) return k; const n = Number(r); if (Number.isFinite(n)) return n; }
  return 0;
}
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} }

(function softenSoftwareCanvas() {
  try {
    if (!/HeadlessChrome|HeadlessEdg/i.test(navigator.userAgent)) return;
    let gpu = false;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl.getParameter(gl.RENDERER) || ''));
      gpu = !!r && !/swiftshader|llvmpipe|software|basic render/i.test(r);
    }
    if (gpu) return;
    window.__softCanvas = true;
    const proto = CanvasRenderingContext2D.prototype;
    const d = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
    if (!d || !d.set) return;
    Object.defineProperty(proto, 'shadowBlur', {
      configurable: true,
      get() { return d.get.call(this); },
      set(v) { d.set.call(this, window.__softCanvas ? 0 : v); },
    });
  } catch {}
})();

const canvas = $('game');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();

const state = {
  token: lsGet(LS_TOKEN) || null,
  cid: null, cls: null, name: null,
  ingame: false, everJoined: false, kicked: false, filmMode: FILM_MODE,
  zoneId: 'town', zoneNpcs: [],
  you: null, myMeta: null, boss: null, bn: 0, party: null, oc: 0, hum: 0, ping: 0,
  snapWall: 0, snapAt: 0,
  ents: new Map(), projs: new Map(), loot: [], tels: [], pools: [],
  hover: null,
  near: { vendor: false, healer: false, lore: false, lootId: null, lootName: '', lootKind: '' },
  party: null, partyArr: [],
  lastCombatFxAt: -1e9, lastHeartbeat: 0, lastPing: 0, lastStatusAt: 0,
  muted: lsGet(LS_MUTE) === '1',
  optCd: {},
  save: null,
  titleShown: false,
  joinTries: 0,
};
state.save = loadSave();

const self = { x: 700, y: 575, rx: 700, ry: 575, d: 0.5, walk: 0, moving: false, init: false, castAt: -1e9 };
const cam = { x: 690, y: 548, zoom: 1.2 };
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, hidden: false, hot: false };
const keys = Object.create(null);
let inputSeq = 0, lastInputKey = '', lastInputSent = 0;
let lastFrame = performance.now();
let loopOn = false;

const app = {
  state, audio, renderer, self, cam, mouse, net: null, film: null, ui: null,
  saveInfo: null, actions: {},
};
app.saveInfo = state.save;

const ui = new UI(app);
app.ui = ui;

function loadSave() {
  const token = lsGet(LS_TOKEN);
  if (!token) return null;
  try {
    const raw = lsGet(LS_SAVE);
    const s = raw ? JSON.parse(raw) : {};
    return { token, name: s.name || 'Wayfarer', cls: s.cls || 'warden', level: s.level || 1, zone: s.zone || 'town' };
  } catch { return { token, name: 'Wayfarer', cls: 'warden', level: 1, zone: 'town' }; }
}
function storeSave() {
  if (!state.token) return;
  if (state.filmMode) return;
  const info = state.save || (state.save = { token: state.token });
  info.token = state.token;
  if (state.name) info.name = state.name;
  if (state.cls) info.cls = state.cls;
  if (state.you && state.you.lv) info.level = state.you.lv;
  info.zone = state.zoneId || info.zone || 'town';
  app.saveInfo = info;
  lsSet(LS_TOKEN, info.token);
  lsSet(LS_SAVE, JSON.stringify({ name: info.name, cls: info.cls, level: info.level, zone: info.zone }));
}
function clearSave() {
  state.token = null; state.save = null; app.saveInfo = null;
  lsSet(LS_TOKEN, null); lsSet(LS_SAVE, null);
}

const filmActive = () => !!(app.film && app.film.active);

// ============================================================ NETWORK
const net = {
  ws: null, pendingJoin: null, retryT: 0, wantRejoin: false,
  connect(joinMsg) {
    this.pendingJoin = joinMsg;
    this.open();
  },
  open() {
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) {
      if (this.ws.readyState === 1 && this.pendingJoin) this.rawSend(this.pendingJoin);
      return;
    }
    let ws;
    try {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    } catch { this.scheduleRetry(1500); return; }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      if (this.pendingJoin) this.rawSend(this.pendingJoin);
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      onMessage(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      onSocketClose();
    };
    ws.onerror = () => {};
  },
  rawSend(o) {
    try { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); return true; } catch { return false; }
  },
  send(o) { return this.rawSend(o); },
  scheduleRetry(ms) {
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => {
      if (!this.wantRejoin) return;
      if (state.token) this.pendingJoin = { t: 'join', token: state.token };
      this.open();
    }, ms || 1400);
  },
  close() {
    this.wantRejoin = false;
    clearTimeout(this.retryT);
    if (this.ws) { try { this.ws.onclose = null; this.ws.close(); } catch {} this.ws = null; }
  },
};
app.net = net;

function onSocketClose() {
  if (state.ingame && !state.kicked) {
    net.wantRejoin = true;
    ui.setDisconnected(true, 'Connection lost — reconnecting to the vale…');
    net.scheduleRetry(1300);
  }
}

function sendJoin(msg) {
  net.wantRejoin = true;
  net.connect(msg);
}

function onJoinErr(msg) {
  const text = msg.text || 'The gatekeepers turn you away.';
  if (msg.code === 'token' || msg.code === 'expired') {
    clearSave();
    net.wantRejoin = false; net.close();
    state.ingame = false;
    ui.showHud(); ui.showTitle(null, 'The vale does not remember you — begin anew.');
    ui.showTitle(null);
    return;
  }
  if (state.filmMode) {
    if (state.joinTries++ < 4) {
      sendJoin({ t: 'join', name: 'Mirelle ' + Math.floor(10 + Math.random() * 89), cls: 'embercaller', film: true });
    }
    return;
  }
  if (!state.ingame) {
    state.wantCreate = false;
    ui.showCreate();
    const el = $('create-error');
    if (el) el.textContent = text;
    net.wantRejoin = false;
  }
}

// ============================================================ MESSAGES
function onMessage(msg) {
  switch (msg.t) {
    case 'welcome': onWelcome(msg); break;
    case 'joinerr': onJoinErr(msg); break;
    case 'st': onState(msg); break;
    case 's': onSnapshot(msg); break;
    case 'fx': onFx(msg.e); break;
    case 'chat': ui.chat(msg); break;
    case 'toast': ui.toast(msg.kind, msg.text); break;
    case 'invite': ui.invite(msg); break;
    case 'tradeReq': ui.invite({ kind: 'trade', from: msg.from, cls: msg.cls, lvl: msg.lvl }); break;
    case 'party': {
      state.party = msg.party || null;
      state.partyArr = (state.party && state.party.members) ? state.party.members : [];
      ui.setParty(state.party);
      if (ui.panel === 'social') ui._renderPanel();
      break;
    }
    case 'who': ui.setWho(msg.players, msg.online, msg.humans); break;
    case 'trade': ui.setTrade(msg.trade); break;
    case 'tradeEnd': ui.tradeEnd(msg.text); break;
    case 'tradeDone': ui.tradeEnd(); ui.toast('loot', msg.text || 'Trade sealed.'); break;
    case 'sold': break;
    case 'looted': break;
    case 'zone': enterZone(msg.zone, msg.x, msg.y, msg.why || 'gate'); break;
    case 'pong': if (msg.t0) state.ping = Math.max(0, Date.now() - msg.t0); break;
    case 'film': if (app.film && app.film.onMsg) app.film.onMsg(msg); break;
    case 'victory': {
      ui.toast('level', `${msg.boss || 'The Gloamroot'} has fallen! ${msg.loot ? 'Spoils lie where it stood.' : ''}`, { life: 6000 });
      audio.sfx('victory', { vol: 0.8 });
      break;
    }
    case 'kicked': {
      state.kicked = true;
      state.ingame = false;
      net.wantRejoin = false; net.close();
      ui.resetSession();
      app.saveInfo = state.save;
      ui.showHud();
      showTitleScreen(msg.text || 'Your wayfarer has been resumed in another window.');
      break;
    }
    default: break;
  }
}

function onWelcome(msg) {
  const reconnect = state.ingame;
  const first = !state.everJoined;
  state.token = msg.token;
  state.cid = msg.cid; state.cls = msg.cls; state.name = msg.name;
  state.ingame = true; state.everJoined = true; state.kicked = false;
  state.pendingCreate = false;
  state.you = null; state.myMeta = null; state.optCd = {};
  state.party = null; state.partyArr = []; state.hover = null; state.ping = 0;
  if (!reconnect) { ui.resetSession(); ui.setParty(null); }
  inputSeq = 0; lastInputKey = '';
  storeSave();
  ui.setIdentity(msg);
  ui.showHud();
  ui.setSoundLabel(state.muted);
  if (!reconnect || first) {
    // fresh session vs reconnect
  }
  if (!reconnect) { state.optCd = {}; }
  net.wantRejoin = true;
  enterZone(msg.zone, msg.x, msg.y, 'welcome');
  if (audio.ready) audio.switchZone(msg.zone, true);
  if (state.muted) audio.setMuted(true);
  if (state.filmMode || msg.film) {
    if (!app.film) app.film = new Film(app);
    app.film.start(msg);
    ui.setFilm(true);
    audio.setFilm(true);
    unlockAudio();
  }
  if (!state.loopOn) startLoop();
  if (first) setTimeout(() => { if (state.ingame) sendPing(); }, 800);
  state.lastStatusAt = 0;
}

function onState(msg) {
  ui.onState(msg);
  if (msg.char) {
    if (msg.char.level) { state.save = state.save || {}; state.save.level = msg.char.level; }
    if (msg.char.zone) state.save = state.save || {};
    storeSave();
  }
  if (app.film && app.film.onState) app.film.onState(msg);
}

function enterZone(id, x, y, why) {
  const z = getZone(id);
  state.zoneId = id;
  state.zoneNpcs = (z.npcs || []).map(n => ({ k: 'npc', id: n.id, n: n.name, role: n.role, x: n.x, y: n.y, rx: n.x, ry: n.y }));
  state.ents.clear(); state.projs.clear();
  state.loot = []; state.tels = []; state.pools = []; state.boss = null; state.bn = 0; state.hover = null;
  state.optCd = {};
  self.x = x; self.y = y; self.rx = x; self.ry = y; self.d = self.d || 0.5; self.init = true; self.moving = false;
  cam.x = x; cam.y = y; cam.zoom = renderer.baseZoom();
  renderer.buildZone(id);
  renderer.cam = cam;
  renderer.zoneBannerT = 0;
  ui.banner(id);
  audio.setZone(id);
  document.title = `Brimholt — ${z.name}`;
  state.lastCombatFxAt = -1e9;
  state.expeditionStart = 0;
  if (app.film && app.film.onZone) app.film.onZone(id, why);
  storeSave();
}

function onSnapshot(s) {
  if (!state.ingame) return;
  const nowMs = performance.now();
  const snapGap = state.snapWall ? nowMs - state.snapWall : 50;
  state.snapWall = nowMs; state.snapAt = Date.now();
  if (s.zn && s.zn !== state.zoneId) enterZone(s.zn, s.you.x, s.you.y, 'gate');
  state.oc = s.oc || 0; state.hum = s.hum || 0;
  const you = s.you;
  state.you = you;
  state.boss = s.boss || null; state.bn = s.bn || 0;
  if (Array.isArray(s.pt)) {
    state.partyArr = s.pt;
    if (state.party) state.party.members = s.pt;
  } else if (state.partyArr && state.partyArr.length) {
    state.partyArr = []; state.party = null; ui.setParty(null);
    if (ui.panel === 'social') ui._renderPanel();
  }
  ui.onStateSoft(you);

  if (you.alive) {
    const err = Math.hypot(you.x - self.x, you.y - self.y);
    if (!self.init || err > 90) { self.x = you.x; self.y = you.y; if (err > 90) { self.rx = self.x; self.ry = self.y; } }
    else { const k = clamp(snapGap / 50 * 0.1, 0.1, 0.5); self.x += (you.x - self.x) * k; self.y += (you.y - self.y) * k; }
  } else {
    self.x = you.x; self.y = you.y; self.moving = false;
  }
  self.init = true;

  const seen = new Set();
  for (const e of s.ents || []) {
    if (e.k === 'p' && e.id === state.cid) { state.myMeta = e; continue; }
    seen.add(e.id);
    let v = state.ents.get(e.id);
    if (!v) {
      v = { rx: e.x, ry: e.y, walk: 0, moving: false, lastX: e.x, lastY: e.y };
      state.ents.set(e.id, v);
    }
    const dist = Math.hypot(e.x - v.lastX, e.y - v.lastY);
    if (dist > 0.3 && dist < 200) v.walk += dist * (e.k === 'p' ? 0.055 : 0.072);
    v.moving = dist > 1.0 || e.st === 'chase' || e.st === 'mv' || e.st === 'act';
    v.lastX = e.x; v.lastY = e.y;
    Object.assign(v, e);
    v._tx = e.x; v._ty = e.y;
  }
  for (const id of Array.from(state.ents.keys())) if (!seen.has(id)) state.ents.delete(id);

  state.loot = s.lt ? s.lt.map(l => (l.rar !== undefined && typeof l.rar !== 'number') ? { ...l, rar: rarNum(l.rar) } : l) : [];
  const pseen = new Set();
  for (const pr of s.pr || []) {
    pseen.add(pr.id);
    let v = state.projs.get(pr.id);
    if (!v) { v = { id: pr.id, x: pr.x, y: pr.y, _tx: pr.x, _ty: pr.y, vx: pr.vx, vy: pr.vy, sk: pr.sk, ot: pr.ot, c: pr.c }; state.projs.set(pr.id, v); }
    else { v._tx = pr.x; v._ty = pr.y; v.vx = pr.vx; v.vy = pr.vy; v.sk = pr.sk; v.c = pr.c; v.ot = pr.ot; }
  }
  for (const id of Array.from(state.projs.keys())) if (!pseen.has(id)) state.projs.delete(id);
  state.tels = (s.tel || []).map(t => ({ id: t.id, k: t.k, x: t.x, y: t.y, dir: t.d || 0, arc: t.a || 0, r: t.r, l: t.l, len: t.l, w: t.w, t: t.t, dur: t.dur, c: t.c, own: t.own, pl: !!t.pl }));
  state.pools = s.pl || [];
  state.snapReceivedAt = nowMs;
  if (app.film && app.film.onSnapshot) app.film.onSnapshot(s);
}

// ============================================================ FX
const COMBAT_FX = new Set(['hit', 'shield', 'nova', 'boom', 'slam', 'slash', 'mSlash', 'claw', 'spit']);
let lastHitSfxAt = 0;

function skillNameOf(clsId, sk) {
  const c = getClass(clsId);
  const s = c.skills.find(x => x.id === sk);
  return s ? s.name : '';
}

function onFx(e) {
  if (!e || !e.ty) return;
  if (typeof e.rar === 'string') e.rar = rarNum(e.rar);
  renderer.addFx(e);
  if (app.film && app.film.onFx) app.film.onFx(e);
  if (!state.ingame) return;
  const ty = e.ty;
  const nowMs = performance.now();
  const mine = (e.id === state.cid) || (e.tgt === state.cid) || (e.k === 'p' && e.tgt === state.cid);
  const pan = clamp(((e.x ?? e.tx ?? self.x) - cam.x) / 950, -0.7, 0.7);
  if (COMBAT_FX.has(ty)) state.lastCombatFxAt = nowMs;
  switch (ty) {
    case 'cast': {
      if (e.id === state.cid) ui.flashCast(skillNameOf(e.cls || state.cls, e.sk), getClass(e.cls || state.cls).color);
      audio.sfx(e.sk, { gain: e.id === state.cid ? 0.95 : 0.5, pan });
      state.lastCombatFxAt = nowMs;
      break;
    }
    case 'hit': {
      if (e.k === 'p') {
        const onMe = e.tgt === state.cid;
        if (onMe) { if (nowMs - lastHitSfxAt > 90) { audio.sfx('playerHurt', { gain: 0.85, pan: 0 }); lastHitSfxAt = nowMs; } }
        else audio.sfx('playerHurt', { gain: 0.28, pan });
      } else if (nowMs - lastHitSfxAt > 55) {
        audio.sfx('hit', { gain: e.crit ? 0.85 : 0.55, pan });
        lastHitSfxAt = nowMs;
      }
      break;
    }
    case 'shield': audio.sfx('wardBreak', { gain: 0.5, pan }); break;
    case 'die': {
      if (e.k === 'p') audio.sfx('playerDie', { gain: e.id === state.cid ? 0.9 : 0.4, pan });
      else if (e.boss) { audio.sfx('bossDie', { gain: 0.9 }); }
      else if (e.elite) audio.sfx('eliteDie', { gain: 0.7, pan });
      else audio.sfx('monsterDie', { gain: 0.55, pan });
      break;
    }
    case 'bossSlamCast': audio.sfx('bossRoar', { gain: 0.55 }); audio.sfx('telegraph', { gain: 0.6 }); break;
    case 'bossVolley': audio.sfx('telegraphWarn', { gain: 0.6 }); break;
    case 'bossBeams': audio.sfx('telegraphWarn', { gain: 0.55 }); break;
    case 'bossAdds': audio.sfx('bossRoar', { gain: 0.7 }); break;
    case 'bossPhase': audio.sfx('bossPhase', { gain: 0.85 }); break;
    case 'bossEnrage': audio.sfx('enrage', { gain: 0.8 }); break;
    case 'bloomPop': audio.sfx('bloomPop', { gain: 0.55, pan }); break;
    case 'wardBreak': audio.sfx('wardBreak', { gain: 0.7, pan }); break;
    case 'boom': case 'slam': if (nowMs - lastHitSfxAt > 70) { audio.sfx('meteorHit', { gain: 0.32, pan }); lastHitSfxAt = nowMs; } break;
    case 'smoke': audio.sfx('smoke', { gain: 0.6, pan }); break;
    case 'level': audio.sfx('levelUp', { gain: 0.8 }); break;
    case 'lvl': if (e.id === state.cid) audio.sfx('levelUp', { gain: 0.85 }); break;
    case 'drop': audio.sfx('drop', { gain: 0.45, pan }); break;
    case 'gold': if (e.id === state.cid) audio.sfx('gold', { gain: 0.6 }); break;
    case 'pick': audio.sfx('pick', { gain: 0.55 }); break;
    case 'equip': if (e.id === state.cid) audio.sfx('equip', { gain: 0.7 }); break;
    case 'buy': if (e.id === state.cid) audio.sfx('buy', { gain: 0.6 }); break;
    case 'sell': if (e.id === state.cid) audio.sfx('sell', { gain: 0.55 }); break;
    case 'potion': if (e.id === state.cid) audio.sfx('potion', { gain: 0.7 }); break;
    case 'talent': audio.sfx('talent', { gain: 0.7 }); break;
    case 'heal': if (e.potion && e.id !== state.cid) audio.sfx('potion', { gain: 0.35, pan }); break;
    case 'gate': audio.sfx('gate', { gain: 0.45 }); break;
    case 'fizzle': if (e.id === state.cid) audio.sfx('error', { gain: 0.3 }); break;
    default: break;
  }
}

// ============================================================ ACTIONS
function castSkill(idx) {
  if (!state.ingame || filmActive()) return;
  if (ui.panel) return;
  const you = state.you;
  if (!you || !you.alive) return;
  const cls = getClass(state.cls);
  const s = cls.skills[idx];
  if (!s) return;
  if ((you.lv || 1) < (s.unlock || 1)) {
    ui.skillDeny(idx);
    ui.toast('info', `${s.name} unlocks at level ${s.unlock}.`, { life: 1500 });
    return;
  }
  if (cdLeft(idx) > 0.05) { ui.skillDeny(idx); return; }
  if ((you.res + 0.5) < (s.cost || 0)) {
    ui.skillDeny(idx);
    ui.toast('warn', `Not enough ${cls.resName}.`, { life: 1400 });
    return;
  }
  const [wx, wy] = renderer.screenToWorld(mouse.x, mouse.y);
  let dx = wx - self.x, dy = wy - self.y;
  const m = Math.hypot(dx, dy);
  if (m < 2) { dx = Math.cos(self.d); dy = Math.sin(self.d); } else { dx /= m; dy /= m; }
  self.d = Math.atan2(dy, dx);
  self.castAt = performance.now();
  state.optCd[idx] = performance.now() + (s.cd || 0.4) * 1000 * 0.9;
  net.send({ t: 'cast', skill: idx, dx: Math.round(dx * 1000) / 1000, dy: Math.round(dy * 1000) / 1000, tx: Math.round(wx), ty: Math.round(wy) });
  ui.skillFlash(idx);
}

function cdLeft(idx) {
  let base = 0;
  const cds = state.you && state.you.cds;
  if (cds && cds[idx] !== undefined) {
    const since = (performance.now() - state.snapWall) / 1000;
    base = Math.max(0, cds[idx] - since);
  }
  const opt = state.optCd[idx] ? (state.optCd[idx] - performance.now()) / 1000 : 0;
  return Math.max(base, opt);
}

function usePotionAction() {
  if (!state.ingame || filmActive() || !state.you || !state.you.alive) return;
  net.send({ t: 'use' });
}

function pickupById(id) {
  if (!id) return;
  net.send({ t: 'pickup', id });
}

function pickupKey() {
  if (!state.ingame || filmActive() || ui.panel) return;
  if (state.near.lootId) { pickupById(state.near.lootId); return; }
  let best = null, bd = 1e9;
  for (const l of state.loot) {
    if (l.k === 'g') continue;
    const d = Math.hypot(l.x - self.x, l.y - self.y);
    const reach = l.k === 'p' ? 150 : 135;
    if (d <= reach && d < bd) { bd = d; best = l; }
  }
  if (best) pickupById(best.id);
}

function findNpc(id) { return state.zoneNpcs.find(n => n.id === id || n.role === id) || null; }

function talkTo(idOrRole) {
  const npc = findNpc(idOrRole);
  if (!npc) return;
  const d = Math.hypot(npc.x - self.x, npc.y - self.y);
  if (d > 255) return;
  if (npc.role === 'vendor') { ui.openPanel('shop'); }
  else if (npc.role === 'healer') { net.send({ t: 'heal' }); }
  else if (npc.role === 'lore') { ui.openPanel('lore'); }
}

function interactKey() {
  if (!state.ingame || filmActive() || ui.panel) return;
  const n = state.near;
  if (n.lore) talkTo('mira');
  else if (n.healer) talkTo('elowen');
  else if (n.vendor) talkTo('brann');
  else if (n.lootId) pickupById(n.lootId);
}

app.actions = {
  continue() {
    const save = app.saveInfo || state.save;
    if (!save || !save.token) { ui.showCreate(); return; }
    ui.setTitleOnline('Answering the lantern’s call…');
    state.joinTries = 0;
    sendJoin({ t: 'join', token: save.token });
  },
  create(name, cls) {
    if (state.filmMode) return;
    state.joinTries = 0;
    sendJoin({ t: 'join', name, cls });
  },
  toggleSound() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    lsSet(LS_MUTE, state.muted ? '1' : '0');
    ui.setSoundLabel(state.muted);
    return state.muted;
  },
  respawn() { net.send({ t: 'respawn' }); },
  cast(i) { castSkill(i); },
  usePotion() { usePotionAction(); },
  equip(id) { if (id) net.send({ t: 'equip', itemId: id }); },
  unequip(slot) { if (slot) net.send({ t: 'unequip', slot }); },
  sell(id) { if (id) net.send({ t: 'sell', itemId: id }); },
  sellJunk() { net.send({ t: 'sell_junk' }); },
  buyPotion() { net.send({ t: 'buy', what: 'potion' }); },
  chooseTalent(idx) { net.send({ t: 'choose_talent', idx: Number(idx) || 0 }); },
  who() { net.send({ t: 'who' }); },
  partyInvite(name) { if (name) net.send({ t: 'party', action: 'invite', name }); },
  partyLeave() { net.send({ t: 'party', action: 'leave' }); },
  tradeRequest(name) { if (name) net.send({ t: 'trade', action: 'request', name }); },
  tradeOffer(id) { if (id) net.send({ t: 'trade', action: 'offerItem', itemId: id }); },
  tradeRemove(id) { if (id) net.send({ t: 'trade', action: 'removeItem', itemId: id }); },
  tradeGold(g) { net.send({ t: 'trade', action: 'gold', gold: Math.max(0, Math.floor(Number(g) || 0)) }); },
  tradeLock() { net.send({ t: 'trade', action: 'lock' }); },
  tradeCancel(silent) { if (!silent || true) net.send({ t: 'trade', action: 'cancel' }); },
  acceptInvite() { net.send({ t: 'party', action: 'accept' }); },
  declineInvite() { net.send({ t: 'party', action: 'decline' }); },
  acceptTrade() { net.send({ t: 'trade', action: 'accept' }); },
  declineTrade() { net.send({ t: 'trade', action: 'decline' }); },
  chat(text) { if (text) net.send({ t: 'chat', text }); },
  skipFilm() { if (app.film && app.film.skip) app.film.skip(true); },
};

// ============================================================ INPUT
function sendPing() {
  state.lastPing = performance.now();
  net.send({ t: 'ping', t0: Date.now() });
}

const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (ui.isTyping()) return;
  if (e.code) keys[e.code] = true;
  if (e.repeat) { if (MOVE_CODES.has(e.code)) e.preventDefault(); return; }
  if (!state.everJoined && !state.ingame) return;
  if (e.code === 'Escape') {
    if (ui.panel) { ui.closePanel(); e.preventDefault(); return; }
    if (filmActive()) { app.actions.skipFilm(); e.preventDefault(); return; }
    return;
  }
  if (!state.ingame) return;
  if (e.code === 'Enter') {
    if (!ui.panel && !filmActive()) { ui.openChat(); e.preventDefault(); }
    return;
  }
  if (filmActive()) return;
  switch (e.code) {
    case 'KeyM': app.actions.toggleSound(); break;
    case 'KeyC': ui.togglePanel('char'); break;
    case 'KeyB': case 'KeyI': ui.togglePanel('bag'); break;
    case 'KeyT': ui.togglePanel('talent'); break;
    case 'KeyP': ui.togglePanel('social'); break;
    case 'KeyQ': usePotionAction(); e.preventDefault(); break;
    case 'KeyF': pickupKey(); break;
    case 'KeyE': interactKey(); break;
    default: {
      const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (m) { castSkill(Number(m[1]) - 1); e.preventDefault(); }
      else if (MOVE_CODES.has(e.code)) e.preventDefault();
    }
  }
});
window.addEventListener('keyup', (e) => { if (e.code) delete keys[e.code]; });
window.addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 && e.button !== 2) return;
  if (!state.ingame || filmActive() || ui.panel) return;
  if (e.button === 2) { castSkill(0); return; }
  const h = state.hover;
  if (h) {
    if (h.kind === 'loot') { pickupById(h.id); return; }
    if (h.kind === 'npc') { talkTo(h.id); return; }
  }
  castSkill(0);
});
window.addEventListener('contextmenu', (e) => { if (state.ingame) e.preventDefault(); });

function unlockAudio() {
  // safe to call repeatedly: creates the graph once, resumes if a gesture arrived late
  if (audio.ready && audio.ctx && audio.ctx.state === 'running') return;
  audio.setMuted(state.muted);
  audio.unlock().then(() => {
    if (state.ingame) audio.switchZone(state.zoneId, true);
    else audio.switchZone('town', true);
  });
}
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);

window.addEventListener('resize', () => { renderer.resize(); });

// ============================================================ TITLE STATUS
function refreshTitleStatus() {
  if (state.ingame) return;
  const now = Date.now();
  if (now - state.lastStatusAt < 5000) return;
  state.lastStatusAt = now;
  fetch('/api/status', { cache: 'no-store' }).then(r => r.json()).then((st) => {
    if (state.ingame) return;
    if (!st || !st.ok) { ui.setTitleOnline('The vale sleeps — server unreachable.'); return; }
    const on = st.online || 0, hum = st.humans || 0;
    ui.setTitleOnline(`${on} ${on === 1 ? 'soul' : 'souls'} in the vale · ${hum} ${hum === 1 ? 'wayfarer' : 'wayfarers'} playing now`);
    if (st.bots !== undefined && hum === 0 && on > 0) ui.setTitleOnline(`${on} souls wander the vale…`);
  }).catch(() => {
    if (!state.ingame) ui.setTitleOnline('The vale sleeps — server unreachable. Retrying…');
  });
}

function showTitleScreen(onlineText) {
  state.ingame = false;
  state.titleShown = true;
  ui.showHud();
  ui.showTitle(app.saveInfo || null, onlineText);
  refreshTitleStatus();
}

// ============================================================ SELF STEP
function stepSelf(dt, nowMs) {
  if (!state.ingame) return;
  const you = state.you;
  const control = !filmActive() && !ui.panel && !ui.isTyping();
  let ix = 0, iy = 0;
  if (control && you && you.alive) {
    if (keys.KeyD || keys.ArrowRight) { ix += 1; iy -= 1; }
    if (keys.KeyA || keys.ArrowLeft) { ix -= 1; iy += 1; }
    if (keys.KeyS || keys.ArrowDown) { ix += 1; iy += 1; }
    if (keys.KeyW || keys.ArrowUp) { ix -= 1; iy -= 1; }
  }
  const mag = Math.hypot(ix, iy);
  if (mag > 1) { ix /= mag; iy /= mag; }
  if (you && you.stun > 0.04) { ix = 0; iy = 0; }
  const dirKey = `${Math.round(ix * 100) / 100},${Math.round(iy * 100) / 100}`;
  if (you && you.alive) {
    const dirty = dirKey !== lastInputKey;
    const keep = (ix !== 0 || iy !== 0) && nowMs - lastInputSent > 140;
    if (dirty || keep) {
      inputSeq++;
      lastInputKey = dirKey; lastInputSent = nowMs;
      net.send({ t: 'in', x: ix, y: iy, seq: inputSeq });
    }
  }
  if (ix !== 0 || iy !== 0) {
    const speed = (you && you.spd) || getClass(state.cls).speed;
    const [nx, ny] = collideCircle(state.zoneId, self.x + ix * speed * dt, self.y + iy * speed * dt, 16);
    const moved = Math.hypot(nx - self.x, ny - self.y);
    self.x = nx; self.y = ny;
    if (moved > 0.01) { self.d = Math.atan2(iy, ix); self.moving = true; self.walk += speed * dt * 0.046; }
    else self.moving = false;
  } else {
    self.moving = false;
  }
}

// ============================================================ PER-FRAME
function stepRemote(dt) {
  const k = 1 - Math.exp(-dt * 17);
  for (const v of state.ents.values()) {
    if (v._tx !== undefined) {
      v.rx += (v._tx - v.rx) * k;
      v.ry += (v._ty - v.ry) * k;
    }
    v.x = v.rx; v.y = v.ry;
  }
  self.rx += (self.x - self.rx) * Math.min(1, dt * 24);
  self.ry += (self.y - self.ry) * Math.min(1, dt * 24);

  const pk = 1 - Math.exp(-dt * 11);
  for (const p of state.projs.values()) {
    p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
    if (p._tx !== undefined) { p.x += (p._tx - p.x) * pk; p.y += (p._ty - p.y) * pk; }
  }
}

function stepCamera(dt) {
  if (filmActive()) return;
  const base = renderer.baseZoom();
  let tx = self.rx, ty = self.ry - 6;
  if (state.ingame && !ui.panel && !ui.isTyping() && state.you && state.you.alive) {
    const hw = renderer.w / 2, hh = renderer.h / 2;
    tx += clamp((mouse.x - hw) / hw, -1, 1) * 58;
    ty += clamp((mouse.y - hh) / hh, -1, 1) * 38;
  }
  const k = 1 - Math.exp(-dt * 6.2);
  if (!cam.init) { cam.x = tx; cam.y = ty; cam.zoom = base; cam.init = true; }
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.zoom += (base - cam.zoom) * (1 - Math.exp(-dt * 3));
}

function computeHover(ents) {
  const z = cam.zoom, mx = mouse.x, my = mouse.y;
  let best = null, bestD = 1e9;
  const test = (kind, id, wx, wy, ox, oy, rx, ry, mul) => {
    const [sx, sy] = renderer.wp(wx, wy);
    const dx = (mx - (sx + ox * z)) / (rx * z);
    const dy = (my - (sy + oy * z)) / (ry * z);
    const d = dx * dx + dy * dy;
    if (d <= 1 && d * mul < bestD) { bestD = d * mul; best = { kind, id }; }
  };
  for (const l of state.loot) {
    const reach = l.k === 'g' ? 112 : 150;
    if (Math.hypot(l.x - self.x, l.y - self.y) > reach) continue;
    test('loot', l.id, l.x, l.y, 0, -15, 25, 25, 0.75);
  }
  for (const n of state.zoneNpcs) {
    if (Math.hypot(n.x - self.x, n.y - self.y) > 320) continue;
    test('npc', n.id, n.x, n.y, 0, -54, 32, 62, 1.0);
  }
  for (const e of ents) {
    if (e.k === 'm') {
      const sc = e.sc || 1;
      const top = (e.ty === 'gloamroot' ? 170 : 70) * sc;
      test('m', e.id, e.x, e.y, 0, -top * 0.5, Math.max(30, top * 0.44), top * 0.62, 1.05);
    } else if (e.k === 'p' && !e.isSelf) {
      test('p', e.id, e.x, e.y, 0, -48, 26, 50, 1.2);
    }
  }
  return best;
}

function computeNear() {
  const near = state.near;
  near.vendor = near.healer = near.lore = false; near.lootId = null; near.lootName = ''; near.lootKind = '';
  if (!state.ingame || filmActive()) { ui.showNear(near); return; }
  if (state.zoneId === 'town') {
    let bestN = null, bestNd = 250;
    for (const n of state.zoneNpcs) {
      const d = Math.hypot(n.x - self.x, n.y - self.y);
      if (d <= bestNd) { bestNd = d; bestN = n; }
    }
    if (bestN) near[bestN.role] = true;
  }
  let best = null, bd = 1e9;
  for (const l of state.loot) {
    if (l.k === 'g') continue;
    const d = Math.hypot(l.x - self.x, l.y - self.y);
    const maxD = l.k === 'p' ? 150 : 132;
    if (d <= maxD && d < bd) { bd = d; best = l; }
  }
  if (best) { near.lootId = best.id; near.lootKind = best.k; near.lootName = best.n || ''; }
  ui.showNear(near);
}

function buildSelfEnt(you) {
  const mm = state.myMeta;
  const casting = (performance.now() - self.castAt) < 300;
  return {
    k: 'p', id: state.cid, n: state.name, cl: state.cls, lv: you ? you.lv : 1,
    x: self.rx, y: self.ry, rx: self.rx, ry: self.ry, d: self.d,
    hp: you ? you.hp : 1, mhp: you ? you.mhp : 1,
    st: !you ? 'idle' : (!you.alive ? 'dead' : (self.moving ? 'mv' : (casting ? 'cast' : 'idle'))),
    bf: mm ? mm.bf : [], vis: mm ? mm.vis : [], sh: mm ? mm.sh : 0, film: 0,
    inv: you ? !!you.inv : false, isSelf: true, walk: self.walk, moving: self.moving,
  };
}

function buildView(dt) {
  const you = state.you;
  const ents = [];
  for (const v of state.ents.values()) ents.push(v);
  for (const n of state.zoneNpcs) ents.push(n);
  const meEnt = buildSelfEnt(you);
  if (you) ents.push(meEnt);
  const projs = Array.from(state.projs.values());
  const nowMs = performance.now();
  const snapsAge = (nowMs - state.snapWall) / 1000;
  const snapAge = clamp(snapsAge, 0, 0.3);
  const tels = state.tels.map(t => (t.t !== undefined ? { ...t, t: Math.max(0, t.t - snapAge) } : t));
  const pools = state.pools.map(p => (p.t !== undefined ? { ...p, t: Math.max(0, p.t - snapAge) } : p));
  renderer.cam = cam;
  const hover = (state.ingame && !filmActive() && !ui.panel) ? computeHover(ents) : null;
  state.hover = hover;
  mouse.hidden = !!ui.panel || ui.isTyping() || filmActive() || !state.ingame;
  mouse.hot = !!hover;
  const view = {
    title: false, zoneId: state.zoneId, cam,
    me: you ? meEnt : null, ents, loot: state.loot, projs, tels, pools,
    boss: state.boss, bn: state.bn, party: state.partyArr || [],
    hover, mouse: { x: mouse.x, y: mouse.y, down: false, hidden: mouse.hidden, hot: mouse.hot },
    film: filmActive(), w: renderer.w, h: renderer.h,
  };
  if (filmActive()) {
    view.me = meEnt;
    if (app.film && app.film.frame) app.film.frame(dt, view);
  }
  return view;
}

function updateMinimap(view) {
  const mm = $('minimap');
  if (!mm) return;
  const size = 156;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(size * dpr);
  if (mm.width !== px || mm.height !== px) { mm.width = px; mm.height = px; }
  const ctx = mm.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.drawMinimap(ctx, view, size);
}

function audioFrame(nowMs) {
  const you = state.you;
  if (state.ingame && nowMs - state.lastCombatFxAt < 3200) audio.setCombat(1); else audio.setCombat(0);
  const boss = state.boss;
  audio.setBoss(boss && boss.alive ? (boss.w ? 2 : boss.ph || 1) : 0);
  if (state.ingame && you && you.alive && you.mhp > 0 && you.hp / you.mhp < 0.28) {
    if (nowMs - state.lastHeartbeat > 1100) { state.lastHeartbeat = nowMs; audio.sfx('heartbeat', { vol: 0.45 }); }
  }
}

let mmT = 0, nearT = 0, uiT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastFrame) / 1000, 0.001, 0.1);
  lastFrame = now;
  const nowMs = performance.now();
  if (state.ingame) {
    stepSelf(dt, nowMs);
    stepRemote(dt);
    stepCamera(dt);
    if (state.you && nowMs - state.lastPing > 2500 && net.ws && net.ws.readyState === 1) sendPing();
  }
  let view;
  if (state.ingame) {
    view = buildView(dt);
    renderer.update(dt, view);
    renderer.draw(view);
    if (!filmActive()) {
      nearT += dt;
      if (nearT > 0.08) { nearT = 0; computeNear(); }
    }
    mmT += dt;
    if (mmT > 0.066 && !filmActive()) { mmT = 0; updateMinimap(view); }
    if (!filmActive() && state.you) {
      ui.updateFrame({
        you: state.you, buffs: state.myMeta ? state.myMeta.bf : [], party: state.partyArr || [],
        boss: state.boss, bn: state.bn, zoneId: state.zoneId, oc: state.oc, hum: state.hum, ping: state.ping,
      });
    }
    audioFrame(nowMs);
  } else {
    renderer.cam = cam;
    renderer.update(dt, null);
    renderer.draw({ title: true, w: renderer.w, h: renderer.h });
    uiT += dt;
    if (uiT > 0.5) { uiT = 0; refreshTitleStatus(); }
  }
}

function startLoop() {
  if (state.loopOn) return;
  state.loopOn = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

// ============================================================ BOOT
function boot() {
  renderer.resize();
  ui.setSoundLabel(state.muted);
  audio.setMuted(state.muted);
  if (state.filmMode) {
    // film: go straight into the world, no title screens
    ui.bootDone();
    sendJoin({ t: 'join', name: 'Mirelle', cls: 'embercaller', film: true });
    startLoop();
    return;
  }
  ui.bootDone();
  setTimeout(() => {
    ui.showTitle(app.saveInfo, 'Seeking the lantern-light…');
    refreshTitleStatus();
    startLoop();
  }, 260);
}
window.__bh = { state, self, cam, mouse, renderer, audio, ui, app, net };
boot();
