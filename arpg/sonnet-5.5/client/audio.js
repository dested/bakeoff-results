// Candlewick audio engine - everything is synthesised with the Web Audio API (no samples).
// See docs/AUDIO_CONTRACT.md.  Helper modules live in ./audio/.
import { getNoise, makeIR, softClipCurve, makeV, mulberry32, hashStr, clamp, dbToGain } from './audio/toolbox.js';
import { SFX, META, NAMES } from './audio/sfx.js';
import { Music, ZONES } from './audio/music.js';
import { TRIM } from './audio/trims.js';

const MAX_VOICES = 40;
const MIN_GAP_MS = 35;
const DEFAULT_VOL = { master: 0.8, music: 0.55, sfx: 0.9, ambience: 0.6 };
// per-zone sfx reverb return (stronger in the vaults / lair)
const ZONE_REV = { title: 1.0, town: 0.9, gloamwood: 1.1, reach: 1.3, vaults: 1.5, lair: 1.7 };

// ------------------------------------------------------------------ engine (works on live and offline contexts)
function createEngine(ctx, opt = {}) {
  const vol = { ...DEFAULT_VOL, ...(opt.vol || {}) };
  const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const E = { ctx, offline: !!opt.offline, raw: !!opt.raw, noise: getNoise(ctx), stats: { started: 0, ended: 0 }, voices: [], vol, listener: { x: 0, y: 0 }, listenerSet: false };

  E.sfxBus = g(vol.sfx); E.musicBus = g(vol.music); E.ambBus = g(vol.ambience);
  E.sfxRevIn = g(vol.sfx); E.musicRevIn = g(vol.music); E.ambRevIn = g(vol.ambience);
  E.muffle = filt('lowpass', 20000, 0.5);
  const pre = filt('highpass', 22, 0.6); // removes DC / sub-sonic rumble before the dynamics
  E.sfxBus.connect(pre);
  E.musicBus.connect(E.muffle); E.ambBus.connect(E.muffle); E.muffle.connect(pre);

  // convolution reverbs (procedural impulse responses)
  const convS = ctx.createConvolver();
  convS.buffer = makeIR(ctx, { seconds: 1.5, decay: 4.1, bright: 0.85, damp: 2.0, seed: 11, pre: 0.008 });
  E.sfxRevRet = g(ZONE_REV.town);
  E.sfxRevIn.connect(convS); convS.connect(filt('highpass', 140)).connect(filt('lowpass', 8500)).connect(E.sfxRevRet); E.sfxRevRet.connect(pre);
  const convM = ctx.createConvolver();
  convM.buffer = makeIR(ctx, { seconds: 3.4, decay: 1.9, bright: 0.6, damp: 0.9, seed: 23, pre: 0.02 });
  E.musicRevRet = g(1);
  E.musicRevIn.connect(convM); E.ambRevIn.connect(convM);
  convM.connect(filt('highpass', 160)).connect(filt('lowpass', 7000)).connect(E.musicRevRet); E.musicRevRet.connect(E.muffle);

  // master: compressor -> limiter -> soft clip -> master gain -> mute -> destination
  E.masterGain = g(vol.master);
  E.muteGain = g(1);
  const clip = ctx.createWaveShaper(); clip.curve = softClipCurve();
  if (E.raw) {
    pre.connect(E.masterGain);
  } else {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.22;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    pre.connect(comp); comp.connect(lim); lim.connect(clip); clip.connect(E.masterGain);
  }
  E.masterGain.connect(E.muteGain); E.muteGain.connect(ctx.destination);

  E.music = new Music(E);

  // ---- sfx voices
  E.playSfx = (name, opts, t) => {
    const def = SFX[name];
    if (!def) return null;
    const meta = META[name] || {};
    const now = ctx.currentTime;
    const rate = clamp(+opts.rate || 1, 0.25, 4);
    const rng = mulberry32(opts.seed !== undefined ? opts.seed >>> 0 : (Math.random() * 4294967296) >>> 0);
    let att = 1, pan = 0, lpf = 0;
    if (opts.x !== undefined && opts.y !== undefined) {
      const lx = opts.lx ?? E.listener.x, ly = opts.ly ?? E.listener.y;
      const dx = opts.x - lx, dy = opts.y - ly;
      pan = clamp((dx - dy) / 26, -1, 1);
      const d = Math.hypot(dx, dy);
      att = Math.pow(1 - clamp((d - 6) / 36, 0, 1), 1.35);
      if (d > 8) lpf = 17000 * Math.pow(1 - clamp((d - 8) / 36, 0, 1), 1.6) + 1500;
    }
    const trim = E.raw ? 1 : dbToGain((TRIM[name] || 0) + (meta.lvl || 0));
    const v = (opts.vol ?? 1) * att * trim;
    if (att < 0.01) return null;
    // voice limiting: drop the quietest / oldest voice (or the new one if it is the quietest)
    let active = 0; for (const o of E.voices) if (!o.killAt) active++;
    if (active >= MAX_VOICES) {
      let vi = -1, vs = 1e9;
      for (let i = 0; i < E.voices.length; i++) {
        const o = E.voices[i];
        if (o.killAt) continue;
        const rem = clamp((o.end - now) / Math.max(0.05, o.end - o.t0), 0, 1);
        const sc = o.vol * (0.4 + 0.6 * rem);
        if (sc < vs) { vs = sc; vi = i; }
      }
      if (vi < 0 || v < vs * 0.5) return null;
      killVoice(E.voices[vi], now);
    }
    const out = g(v);
    let node = out; const chain = [out];
    if (lpf) { const lp = filt('lowpass', lpf, 0.5); node.connect(lp); node = lp; chain.push(lp); }
    if (pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; node.connect(pn); node = pn; chain.push(pn); }
    node.connect(E.sfxBus);
    const revG = g(v * (1 + 0.5 * (1 - att)));
    revG.connect(E.sfxRevIn); chain.push(revG);
    const V = makeV(E, out, revG, { p: rate * (1 + (rng() * 2 - 1) * (meta.var ?? 0.05)), s: 1 / rate, rng, wet: meta.rev ?? 1, st: { end: 0 } });
    def(V, t);
    const end = Math.max(V.st.end, t + 0.05) + 0.08;
    const voice = { name, t0: t, end, vol: v, chain, killAt: 0 };
    E.voices.push(voice);
    return voice;
  };
  function killVoice(vc, now) {
    vc.killAt = now + 0.1;
    try { vc.chain[0].gain.cancelScheduledValues(now); vc.chain[0].gain.setTargetAtTime(0, now, 0.012); } catch (e) { /* */ }
  }
  E.sweep = (now) => {
    const vs = E.voices;
    for (let i = vs.length - 1; i >= 0; i--) {
      const vc = vs[i];
      if (now > vc.end || (vc.killAt && now > vc.killAt)) {
        for (const n of vc.chain) { try { n.disconnect(); } catch (e) { /* */ } }
        vs.splice(i, 1);
      }
    }
  };
  E.setZoneMood = (key, now) => {
    const m = ZONE_REV[key] ?? 1;
    E.sfxRevRet.gain.cancelScheduledValues(now);
    E.sfxRevRet.gain.setTargetAtTime(m, now, 1.0);
  };
  return E;
}

// ------------------------------------------------------------------ public singleton
const S = {
  E: null, failed: false, sfxPlayed: 0, last: Object.create(null), warned: Object.create(null),
  vol: { ...DEFAULT_VOL }, muted: false, timer: null, unlockTimer: null, armed: false, handler: null,
  pending: { zone: null, intensity: 0, boss: false, lowHealth: 0, listener: null },
};
const hasWin = typeof window !== 'undefined';

function init() {
  if (S.E) return true;
  if (S.failed || !hasWin) return false;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { S.failed = true; return false; }
    let ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    const E = createEngine(ctx, { vol: S.vol });
    S.E = E;
    if (S.pending.listener) { E.listener.x = S.pending.listener[0]; E.listener.y = S.pending.listener[1]; E.listenerSet = true; }
    if (S.muted) E.muteGain.gain.value = 0;
    E.music.setIntensity(S.pending.intensity);
    E.music.setLowHealth(S.pending.lowHealth);
    if (S.pending.zone) { E.music.setZone(S.pending.zone); E.setZoneMood(S.pending.zone, ctx.currentTime); }
    if (S.pending.boss) E.music.setBoss(true);
    S.timer = setInterval(tick, 100);
    ctx.onstatechange = () => { if (ctx.state !== 'running' && S.armed === 'done') armUnlock(); };
    return true;
  } catch (e) {
    S.failed = true;
    console.warn('[audio] Web Audio unavailable:', e && e.message);
    return false;
  }
}
function tick() {
  const E = S.E; if (!E) return;
  try { const now = E.ctx.currentTime; E.music.tick(now); E.sweep(now); } catch (e) { if (!S.tickErr) { S.tickErr = 1; console.warn('[audio] tick error', e); } }
}
function tryResume() {
  const E = S.E; if (!E) return false;
  const ctx = E.ctx;
  if (ctx.state === 'running') return true;
  try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ }
  return false;
}
const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'mousedown', 'wheel', 'mousemove'];
function disarmUnlock() {
  if (!hasWin) return;
  if (S.handler) for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, S.handler, true);
  if (S.unlockTimer) { clearInterval(S.unlockTimer); S.unlockTimer = null; }
  S.handler = null; S.armed = 'done';
}
function armUnlock() {
  if (!hasWin || (S.armed && S.armed !== 'done')) return;
  S.armed = true;
  const handler = () => { if (tryResume()) disarmUnlock(); else setTimeout(() => { if (S.E && S.E.ctx.state === 'running') disarmUnlock(); }, 60); };
  S.handler = handler;
  for (const ev of UNLOCK_EVENTS) window.addEventListener(ev, handler, { capture: true, passive: true });
  S.unlockTimer = setInterval(() => { if (tryResume()) disarmUnlock(); }, 250);
}
if (hasWin && typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (S.E && !document.hidden) tryResume(); });
}

function warnOnce(k, msg) { if (!S.warned[k]) { S.warned[k] = 1; console.warn(msg); } }

function playLive(name, opts) {
  const E = S.E;
  const ctx = E.ctx;
  if (ctx.state !== 'running') { tryResume(); return false; }
  const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (nowMs - (S.last[name] ?? -1e9) < MIN_GAP_MS) return false;
  const vc = E.playSfx(name, opts, ctx.currentTime + 0.004);
  if (!vc) return false;
  S.last[name] = nowMs;
  S.sfxPlayed++;
  return true;
}

export const Sound = {
  names: NAMES.slice(),
  zones: Object.keys(ZONES),

  init() { init(); return !!S.E; },

  unlock() {
    if (!init()) return false;
    tryResume();
    armUnlock();
    return true;
  },

  getState() {
    const E = S.E;
    return { running: !!E && E.ctx.state === 'running', ctxState: E ? E.ctx.state : 'none', sfxPlayed: S.sfxPlayed };
  },

  setListener(x, y) {
    S.pending.listener = [x, y];
    if (S.E) { S.E.listener.x = x; S.E.listener.y = y; S.E.listenerSet = true; }
  },

  sfx(name, opts) {
    try {
      if (!SFX[name]) { warnOnce('sfx:' + name, '[audio] unknown sfx: ' + name); return false; }
      if (!S.E && !init()) return false;
      return playLive(name, opts || {});
    } catch (e) { warnOnce('sfxerr', '[audio] sfx error: ' + (e && e.message)); return false; }
  },

  music: {
    setZone(key) {
      S.pending.zone = key;
      if (!S.E) return;
      try { if (S.E.music.setZone(key)) S.E.setZoneMood(key, S.E.ctx.currentTime); } catch (e) { warnOnce('zoneerr', '[audio] setZone error: ' + (e && e.message)); }
    },
    setIntensity(v) { S.pending.intensity = clamp(+v || 0, 0, 1); if (S.E) S.E.music.setIntensity(v); },
    getZone() { return S.pending.zone; },
  },

  setLowHealth(v) { S.pending.lowHealth = clamp(+v || 0, 0, 1); if (S.E) S.E.music.setLowHealth(v); },
  setBossMode(on) {
    S.pending.boss = !!on;
    if (S.E) { try { S.E.music.setBoss(!!on); } catch (e) { warnOnce('bosserr', '[audio] boss error: ' + (e && e.message)); } }
  },

  setVolumes(v = {}) {
    for (const k of ['master', 'music', 'sfx', 'ambience']) if (typeof v[k] === 'number') S.vol[k] = clamp(v[k], 0, 1);
    if (typeof v.ambient === 'number') S.vol.ambience = clamp(v.ambient, 0, 1);
    const E = S.E; if (!E) return;
    const now = E.ctx.currentTime, tc = 0.03;
    E.masterGain.gain.setTargetAtTime(S.vol.master, now, tc);
    E.musicBus.gain.setTargetAtTime(S.vol.music, now, tc); E.musicRevIn.gain.setTargetAtTime(S.vol.music, now, tc);
    E.sfxBus.gain.setTargetAtTime(S.vol.sfx, now, tc); E.sfxRevIn.gain.setTargetAtTime(S.vol.sfx, now, tc);
    E.ambBus.gain.setTargetAtTime(S.vol.ambience, now, tc); E.ambRevIn.gain.setTargetAtTime(S.vol.ambience, now, tc);
  },

  mute(on) {
    S.muted = !!on;
    const E = S.E; if (!E) return;
    E.muteGain.gain.setTargetAtTime(S.muted ? 0 : 1, E.ctx.currentTime, 0.03);
  },
  isMuted() { return S.muted; },
  _ctx() { return S.E ? S.E.ctx : null; }, // test hook
  // optional: a MediaStream carrying the final mix (for MediaRecorder-based film capture)
  getAudioStream() {
    if (!init()) return null;
    const E = S.E;
    if (!E.capture && E.ctx.createMediaStreamDestination) { E.capture = E.ctx.createMediaStreamDestination(); E.muteGain.connect(E.capture); }
    return E.capture ? E.capture.stream : null;
  },

  // debug: active voice / node counters (should stay bounded)
  debug() {
    const E = S.E;
    if (!E) return { voices: 0, sources: 0, zones: 0, ctxState: 'none', sfxPlayed: S.sfxPlayed };
    const m = E.music;
    return {
      voices: E.voices.length, sources: E.stats.started - E.stats.ended, started: E.stats.started, ended: E.stats.ended,
      zones: [m.zone, m.boss, ...m.dying].filter(Boolean).length, dying: m.dying.length, zoneKey: m.zone ? m.zone.key : null,
      zoneSources: m.zone ? m.zone.reg.size : 0, intensity: +m.int.toFixed(3), boss: !!m.boss,
      ctxState: E.ctx.state, time: +E.ctx.currentTime.toFixed(2), sfxPlayed: S.sfxPlayed,
    };
  },

  // ---- offline rendering (testing / tools): returns Promise<AudioBuffer>
  async renderOffline(name, seconds = 2, opts = {}) {
    if (!SFX[name]) throw new Error('unknown sfx ' + name);
    const OAC = (typeof OfflineAudioContext !== 'undefined' && OfflineAudioContext) || (typeof webkitOfflineAudioContext !== 'undefined' && webkitOfflineAudioContext);
    const sr = opts.sampleRate || 44100;
    const ctx = new OAC(2, Math.max(128, Math.ceil(sr * seconds)), sr);
    const E = createEngine(ctx, { offline: true, raw: !!opts.raw, vol: { master: opts.master ?? DEFAULT_VOL.master } });
    if (opts.zone) E.setZoneMood(opts.zone, 0);
    E.playSfx(name, opts, opts.at ?? 0.02);
    return ctx.startRendering();
  },

  async renderMusicOffline(zone, seconds = 14, o = {}) {
    if (!ZONES[zone]) throw new Error('unknown zone ' + zone);
    const OAC = (typeof OfflineAudioContext !== 'undefined' && OfflineAudioContext) || (typeof webkitOfflineAudioContext !== 'undefined' && webkitOfflineAudioContext);
    const sr = o.sampleRate || 44100;
    const ctx = new OAC(2, Math.max(128, Math.ceil(sr * seconds)), sr);
    const vol = { master: o.master ?? DEFAULT_VOL.master, music: o.music ?? DEFAULT_VOL.music, ambience: o.ambienceVol ?? DEFAULT_VOL.ambience, sfx: DEFAULT_VOL.sfx };
    const E = createEngine(ctx, { offline: true, raw: !!o.raw, vol });
    const M = E.music;
    M.setSeed(o.seed ?? hashStr('candlewick:' + zone));
    M.bossSolo = o.bossSolo;
    if (o.trace) M.trace = [];
    M.setZone(zone, { now: 0, t0: 0.05, instant: o.instant !== false, ambience: o.ambience, solo: o.solo, calib: o.calib });
    E.setZoneMood(zone, 0);
    if (o.boss) M.setBoss(true, 0);
    if (o.lowHealth) M.setLowHealth(o.lowHealth);
    const ifn = typeof o.intensity === 'function' ? o.intensity : () => o.intensity ?? 0;
    for (let tm = 0; tm < seconds; tm += 0.1) { M.setIntensity(ifn(tm)); M.tick(tm); }
    const labels = M.zone.layers.map((l) => l.label), bossLabels = M.boss ? M.boss.layers.map((l) => l.label) : [];
    const buf = await ctx.startRendering();
    buf.layerLabels = labels; buf.bossLabels = bossLabels; buf.trace = M.trace;
    buf.layerLvls = M.zone.layers.map((l) => l.lvl); buf.bossLvls = M.boss ? M.boss.layers.map((l) => l.lvl) : [];
    return buf;
  },
};

export default Sound;
