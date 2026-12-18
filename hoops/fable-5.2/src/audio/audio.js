// RIM RIOT — all sound, synthesized with WebAudio. No audio files.
//   core.js   context kit, shared noise/impulse buffers, mixer (buses -> compressor -> limiter -> soft clip, reverb send)
//   sfx.js    one-shot effects          crowd.js  arena crowd bed / cheers / chants
//   music.js  step-sequenced songs      voice.js  formant-synth announcer     lines.js  announcer lines (LINES)
// Every method is safe to call at any time (before init, while the context is suspended, with bad arguments).
import { makeKit, buildMix, clamp, rnd } from './core.js';
import { SFX, SFX_NAMES, playSfx } from './sfx.js';
import { createCrowd } from './crowd.js';
import { createSongPlayer, SONGS, SONG_NAMES } from './music.js';
import { buildVoiceChain, buildFire } from './fx.js';
import { lineToBuffer } from './voice.js';
import { LINES } from './lines.js';

export { LINES };
export const DEFAULT_VOLUMES = { master: 0.9, sfx: 0.9, music: 0.5, crowd: 0.75, voice: 0.85 };

// minimum seconds between two plays of the same effect (keeps rapid-fire calls from piling up)
const MIN_GAP = { dribble: 0.05, bounce: 0.04, squeak: 0.06, tick: 0.06, uiMove: 0.03, whoosh: 0.05, catch: 0.04, land: 0.04, jump: 0.04,
  dunk: 0.15, dunkBig: 0.3, buzzer: 0.5, shotclock: 0.4, whistle: 0.3, glass: 0.2, fireOn: 0.3 };
const CHANT = { stomp: 'S.S.SSC.', clap: 'C.C.CCC.' };
const MAX_LIVE = 56;

export function createAudio() {
  let ctx = null, k = null, mix = null, crowdEng = null, voiceIn = null;
  let tries = 0;
  let inited = false, disabled = false, wasRunning = false, timer = null, lastTry = -1e9, lastCtxTry = 0, paused = false, warned = false;
  const vol = { ...DEFAULT_VOLUMES };
  const live = []; // one-shots waiting to be disconnected: { end, nodes }
  const lastPlayed = {};
  // music
  let wantMusic = null, current = null;
  const players = [];
  // crowd
  let crowdTarget = 0, crowdLevel = 0, crowdBoost = 0, nextCrowdEvent = 0, lastCrowdT = 0, lastCheer = -10, lastGroan = -10;
  const cheerEnds = [];
  // chant
  let chantKind = null, chantStep = 0, chantNext = 0, chantCount = 0;
  // announcer
  const voiceCache = new Map();
  const lastPick = {};
  let speaking = null, warmQueue = null, warmTimer = null;
  // fire
  let fire = null, fireWanted = false;
  // ducking
  let cheerDuckUntil = 0, duckNow = 1;

  const warn = (e) => { if (!warned) { warned = true; try { console.warn('[audio]', e); } catch (x) { /* ignore */ } } };
  const running = () => !!ctx && !!mix && ctx.state === 'running';

  // ---- context + autoplay ------------------------------------------------------------------------------------------
  function createContext() {
    try {
      // opt-out for tooling (e.g. headless screenshot runs): ?noaudio=1 or window.RIMRIOT_NO_AUDIO = true
      if (window.RIMRIOT_NO_AUDIO || /[?&]noaudio(=1|=true|&|$)/.test(String(location.search))) { disabled = true; return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' });
      k = makeKit(ctx);
      mix = buildMix(k);
      mix.setNow(vol);
      crowdEng = createCrowd(k, mix.crowdIn, null); // its looping sources are started once the context runs
      voiceIn = buildVoiceChain(k, mix);
      try { ctx.addEventListener('statechange', () => { try { tick(); } catch (e) { warn(e); } }); } catch (e) { /* ignore */ }
    } catch (e) { warn(e); if (!mix) { ctx = null; } }
  }

  function tryResume() {
    try {
      if (!ctx) return;
      if (ctx.state !== 'running' && ctx.state !== 'closed') {
        const p = ctx.resume();
        if (p && p.then) p.then(() => { try { tick(); } catch (e) { warn(e); } }, () => {});
      }
    } catch (e) { /* blocked: the timer keeps trying */ }
  }

  function gamepadActive() {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) { if (!p) continue; for (const b of p.buttons) if (b && (b.pressed || b.value > 0.3)) return true; }
    } catch (e) { /* ignore */ }
    return false;
  }

  function init() {
    try {
      if (!inited) {
        inited = true;
        createContext();
        const ev = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'keydown', 'keyup', 'wheel',
          'gamepadconnected', 'focus', 'pageshow'];
        for (const e of ev) window.addEventListener(e, tryResume, { capture: true, passive: true });
        document.addEventListener('visibilitychange', tryResume);
        timer = setInterval(() => { try { tick(); } catch (e) { warn(e); } }, 25);
        startWarm();
      }
      tryResume();
      tick();
    } catch (e) { warn(e); }
    return api;
  }

  // ---- main control tick (25 ms) -----------------------------------------------------------------------------------
  function tick() {
    const nowMs = performance.now();
    if (!ctx || ctx.state === 'closed') {
      if (inited && !disabled && nowMs - lastCtxTry > 1000) { lastCtxTry = nowMs; ctx = null; mix = null; createContext(); }
      return;
    }
    if (ctx.state !== 'running') {
      wasRunning = false;
      // timer retry with back-off (each blocked resume() logs a console warning); gestures and gamepads retry immediately
      const every = tries < 12 ? 250 : tries < 40 ? 1000 : 3000;
      if (nowMs - lastTry > every || (gamepadActive() && nowMs - lastTry > 100)) { lastTry = nowMs; tries++; tryResume(); }
      return;
    }
    if (!mix) return;
    const t = ctx.currentTime;
    if (!wasRunning) { wasRunning = true; tries = 0; onRunning(t); }
    const look = (typeof document !== 'undefined' && document.hidden) ? 1.3 : 0.22;

    // music
    for (let i = players.length - 1; i >= 0; i--) {
      const p = players[i];
      if (t > p.stopAt + 0.3) { p.dispose(); players.splice(i, 1); if (current === p) current = null; continue; }
      p.resync(t); p.schedule(t + look);
    }
    // chant
    if (chantKind && !paused) {
      const eighth = current ? current.stepDur * 2 : 60 / 112 / 2;
      if (chantNext < t) chantNext += Math.ceil((t - chantNext) / eighth) * eighth;
      let n = 0;
      while (chantNext < t + look && n++ < 32) {
        const c = CHANT[chantKind][chantStep % 8], ramp = Math.min(1, 0.4 + chantCount / 20);
        if (c === 'S') crowdEng.stomp(chantNext, ramp, 4);
        else if (c === 'C') crowdEng.clap(chantNext, ramp, 7);
        chantStep++; chantCount++; chantNext += eighth;
      }
    }
    // crowd bed
    const dt = Math.min(0.5, t - lastCrowdT);
    if (dt >= 0.04) {
      lastCrowdT = t;
      const tau = crowdTarget > crowdLevel ? 0.3 : 1.2;
      crowdLevel += (crowdTarget - crowdLevel) * (1 - Math.exp(-dt / tau));
      crowdBoost *= Math.exp(-dt / 1.1);
      const wob = 1 + 0.07 * Math.sin(t * 0.37) + 0.05 * Math.sin(t * 0.91 + 1.3) + 0.03 * Math.sin(t * 2.3);
      const eff = crowdLevel < 0.004 ? 0 : clamp(crowdLevel * wob + crowdBoost, 0, 1);
      crowdEng.setLevel(eff, t, 0.1);
      if (eff > 0.05 && t >= nextCrowdEvent && !paused) {
        const r = Math.random(), tt = t + 0.02, v = 0.5 + eff * 0.9;
        if (r < 0.3 && eff > 0.2) crowdEng.whoo(tt, v);
        else if (r < 0.6) crowdEng.shout(tt, v * 0.8);
        else if (r < 0.72 && eff > 0.35) crowdEng.whistle(tt, v);
        else { const m = 2 + Math.floor(rnd(4)), gap = rnd(0.13, 0.2); for (let i = 0; i < m; i++) crowdEng.clap(tt + i * gap, 0.04 + 0.05 * eff, 1, 0); }
        nextCrowdEvent = t + rnd(0.25, 1.5) / (0.35 + eff * 1.6);
      }
      // music ducking under the announcer and big cheers
      if (speaking && t > speaking.end) speaking = null;
      const want = (speaking ? 0.5 : 1) * (t < cheerDuckUntil ? 0.72 : 1) * (paused ? 0.55 : 1);
      if (Math.abs(want - duckNow) > 0.001) { duckNow = want; mix.musicDuck.gain.setTargetAtTime(want, t, want < 1 ? 0.05 : 0.25); }
      while (cheerEnds.length && cheerEnds[0] < t) cheerEnds.shift();
      // fire bed teardown
      if (fire && !fireWanted && t > fire.stopAt) { fire.stop(t); try { fire.out.disconnect(); } catch (e) { /* ok */ } fire = null; }
    }
    // free finished one-shots
    for (let i = live.length - 1; i >= 0; i--) {
      if (live[i].end < t) { for (const nd of live[i].nodes) { try { nd.disconnect(); } catch (e) { /* ok */ } } live.splice(i, 1); }
    }
  }

  // the context just started (first time, or after an interruption): bring the beds back cleanly
  function onRunning(t) {
    crowdEng.build(t); // no-op after the first time
    crowdEng.setLevel(crowdLevel < 0.004 ? 0 : crowdLevel, t, 0.05);
    lastCrowdT = t; nextCrowdEvent = t + 0.5; chantNext = t + 0.1;
    speaking = null;
    applyMusic(t);
    applyFire(t);
    applyPause(t);
  }

  // ---- sfx ---------------------------------------------------------------------------------------------------------
  function sfx(name, o) {
    try {
      if (!running() || !SFX[name]) return;
      const t = ctx.currentTime;
      const gap = MIN_GAP[name] === undefined ? 0.02 : MIN_GAP[name];
      if (t - (lastPlayed[name] === undefined ? -10 : lastPlayed[name]) < gap) return;
      if (live.length >= MAX_LIVE) return;
      lastPlayed[name] = t;
      const r = playSfx(k, mix, name, t + 0.004, o || {});
      if (r) live.push({ end: t + r.dur + 0.35, nodes: r.nodes });
      if (name === 'dunkBig') cheerDuckUntil = Math.max(cheerDuckUntil, t + 1.2);
    } catch (e) { warn(e); }
  }

  // ---- crowd -------------------------------------------------------------------------------------------------------
  function crowd(level) { const l = +level; crowdTarget = isFinite(l) ? clamp(l, 0, 1) : 0; }

  function cheer(strength = 0.6) {
    try {
      if (!running()) return;
      const t = ctx.currentTime, s = clamp(+strength || 0, 0.05, 1);
      if (t - lastCheer < 0.15 || cheerEnds.length >= 3) return;
      lastCheer = t;
      const dur = crowdEng.cheer(s, t + 0.01);
      cheerEnds.push(t + dur * 0.6); cheerEnds.sort((a, b) => a - b);
      crowdBoost = Math.max(crowdBoost, 0.22 * s);
      if (s > 0.55) cheerDuckUntil = Math.max(cheerDuckUntil, t + 0.8 + s);
    } catch (e) { warn(e); }
  }

  function groan(strength = 0.6) {
    try {
      if (!running()) return;
      const t = ctx.currentTime, s = clamp(+strength || 0, 0.05, 1);
      if (t - lastGroan < 0.25) return;
      lastGroan = t;
      crowdEng.groan(s, t + 0.01);
    } catch (e) { warn(e); }
  }

  function chant(kind) {
    try {
      const kd = CHANT[kind] ? kind : null;
      if (kd === chantKind) return;
      chantKind = kd; chantStep = 0; chantCount = 0;
      if (running()) chantNext = current ? current.nextBeat() : ctx.currentTime + 0.06;
    } catch (e) { warn(e); }
  }

  // ---- music -------------------------------------------------------------------------------------------------------
  function music(name) {
    try {
      const nm = name && SONGS[name] ? name : null;
      if (nm === wantMusic) return;
      wantMusic = nm;
      if (running()) applyMusic(ctx.currentTime);
    } catch (e) { warn(e); }
  }

  function applyMusic(t) {
    if (current && current.name === wantMusic) return;
    for (const p of players) if (p.stopAt === Infinity) p.fadeOut(t, 0.7);
    current = null;
    if (!wantMusic) return;
    let p = players.find((q) => q.name === wantMusic);
    if (p) p.fadeIn(t, 0.4);
    else {
      p = createSongPlayer(k, mix.musicIn, wantMusic);
      if (!p) return;
      players.push(p);
      p.start(t + 0.08, 0.3);
    }
    current = p;
    if (chantKind) chantNext = p.nextBeat();
  }

  // ---- announcer ---------------------------------------------------------------------------------------------------
  function bufferFor(line) {
    let b = voiceCache.get(line);
    if (b === undefined) {
      try { b = lineToBuffer(line); } catch (e) { warn(e); b = null; }
      voiceCache.set(line, b);
    }
    return b;
  }

  // render lines in the background, one per timer slice, so the first say() never hitches
  function startWarm() {
    try {
      warmQueue = [];
      for (const key of Object.keys(LINES)) for (const ln of LINES[key]) warmQueue.push(ln);
      const step = () => {
        warmTimer = null;
        const ln = warmQueue && warmQueue.shift();
        if (!ln) { warmQueue = null; return; }
        bufferFor(ln);
        warmTimer = setTimeout(step, 30);
      };
      warmTimer = setTimeout(step, 400);
    } catch (e) { warn(e); }
  }

  function say(key, o) {
    try {
      const alts = LINES[key];
      if (!alts || !alts.length) return null;
      if (!running()) return null;
      const pr = o && typeof o.priority === 'number' ? o.priority : 1;
      const t = ctx.currentTime;
      if (speaking && t < speaking.end - 0.06) {
        if (pr <= speaking.priority) return null;
        const s = speaking;
        s.g.gain.setTargetAtTime(0, t, 0.012);
        try { s.src.stop(t + 0.08); } catch (e) { /* ok */ }
        speaking = null;
      }
      let idx = Math.floor(Math.random() * alts.length);
      if (alts.length > 1 && idx === lastPick[key]) idx = (idx + 1) % alts.length;
      lastPick[key] = idx;
      const line = alts[idx];
      const buf = bufferFor(line);
      if (!buf) return null;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const g = k.gain(1);
      src.connect(g); g.connect(voiceIn);
      src.start(t + 0.02);
      const rec = { src, g, end: t + 0.02 + buf.duration, priority: pr, key, text: line.text };
      speaking = rec;
      live.push({ end: rec.end + 0.2, nodes: [g] });
      duckNow = 0.5 * (paused ? 0.55 : 1);
      mix.musicDuck.gain.setTargetAtTime(duckNow, t, 0.04);
      return line.text;
    } catch (e) { warn(e); return null; }
  }

  // ---- fire bed ----------------------------------------------------------------------------------------------------
  function applyFire(t) {
    if (fireWanted) {
      if (!fire) { fire = buildFire(k, mix.sfx, t); }
      fire.stopAt = Infinity;
      fire.out.gain.cancelScheduledValues(t);
      fire.out.gain.setTargetAtTime(paused ? 0.12 : 0.42, t, 0.12);
    } else if (fire) {
      fire.out.gain.cancelScheduledValues(t);
      fire.out.gain.setTargetAtTime(0, t, 0.25);
      fire.stopAt = t + 1.6;
    }
  }
  function setFire(on) {
    try { fireWanted = !!on; if (running()) applyFire(ctx.currentTime); } catch (e) { warn(e); }
  }

  // ---- pause -------------------------------------------------------------------------------------------------------
  function applyPause(t) {
    mix.musicLP.frequency.setTargetAtTime(paused ? 700 : 20000, t, paused ? 0.08 : 0.15);
    mix.crowdDuck.gain.setTargetAtTime(paused ? 0.3 : 1, t, 0.12);
    if (fire && fireWanted) fire.out.gain.setTargetAtTime(paused ? 0.12 : 0.42, t, 0.12);
  }
  function pause(on) {
    try { paused = !!on; if (running()) applyPause(ctx.currentTime); } catch (e) { warn(e); }
  }

  function setVolumes(v) {
    try {
      if (!v) return;
      for (const key of Object.keys(vol)) if (typeof v[key] === 'number' && isFinite(v[key])) vol[key] = clamp(v[key], 0, 1);
      if (mix) mix.setVolumes(vol);
    } catch (e) { warn(e); }
  }

  // output meter (debug / VU): { peak, rms } of the last ~46 ms of the master output
  let analyser = null, meterBuf = null;
  function level() {
    try {
      if (!running()) return { peak: 0, rms: 0 };
      if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 2048; mix.out.connect(analyser); meterBuf = new Float32Array(2048); }
      analyser.getFloatTimeDomainData(meterBuf);
      let pk = 0, sum = 0;
      for (let i = 0; i < meterBuf.length; i++) { const a = Math.abs(meterBuf[i]); if (a > pk) pk = a; sum += a * a; }
      return { peak: pk, rms: Math.sqrt(sum / meterBuf.length) };
    } catch (e) { return { peak: 0, rms: 0 }; }
  }

  // render every announcer line now (optional; lines are otherwise rendered lazily / in the background)
  function preload() { try { for (const key of Object.keys(LINES)) for (const ln of LINES[key]) bufferFor(ln); } catch (e) { warn(e); } }

  // silence everything that loops (menus -> hard reset)
  function stopAll() { music(null); chant(null); setFire(false); crowd(0); }

  function dispose() {
    try {
      if (timer) clearInterval(timer); timer = null;
      if (warmTimer) clearTimeout(warmTimer);
      for (const e of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'keydown', 'keyup', 'wheel', 'gamepadconnected', 'focus', 'pageshow']) window.removeEventListener(e, tryResume, { capture: true });
      document.removeEventListener('visibilitychange', tryResume);
      if (ctx && ctx.state !== 'closed') ctx.close();
    } catch (e) { /* ignore */ }
    ctx = null; mix = null; inited = false;
  }

  const api = {
    init,
    get ready() { return running(); },
    setVolumes, sfx, crowd, cheer, groan, chant, music, say, setFire, pause,
    // --- additions ---
    preload, stopAll, dispose, level,
    get debug() { return { live: live.length, players: players.length, crowdLevel, speaking: !!speaking, fire: !!fire, warm: warmQueue ? warmQueue.length : 0 }; },
    get ctx() { return ctx; },
    get state() { return ctx ? ctx.state : 'none'; },
    get volumes() { return { ...vol }; },
    get speaking() { return !!(speaking && ctx && ctx.currentTime < speaking.end); },
    get musicName() { return wantMusic; },
    lineText(key) { const a = LINES[key]; return a && a[0] ? a[0].text : ''; },
    sfxNames: SFX_NAMES, songNames: SONG_NAMES, LINES,
  };
  return api;
}
