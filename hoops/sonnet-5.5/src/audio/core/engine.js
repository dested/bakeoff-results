// Audio engine core: AudioContext, mixer buses, master compressor/limiter, reverb, ducking, autoplay-unlock logic and
// a single housekeeping timer. Every other part (sfx, voice, crowd, music) connects to the buses created here.
import { createNoiseBank } from './noise.js';
import { createIdleQueue } from './idle.js';
import { clamp, rng } from './util.js';

export const DEFAULT_VOLUMES = { master: 0.9, music: 0.5, sfx: 1.0, crowd: 0.45, voice: 1.0 };

/** Arena reverb impulse response, generated in small slices (yielding) and assigned to the convolver when finished. */
function* reverbTask(ctx, convolver, secs = 1.25) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * secs);
  const ir = ctx.createBuffer(2, len, sr);
  const r = rng(0xa11ce);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    const pre = Math.floor(sr * 0.012);
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const env = Math.exp(-t * 3.6) * (1 - Math.exp(-t * 90));
      // darken over time (one-pole low-pass whose cutoff falls)
      const k = 0.55 - 0.45 * Math.min(1, t / 0.9);
      lp += k * ((r() * 2 - 1) - lp);
      d[i] = lp * env * 1.4;
      if ((i & 8191) === 0) yield;
    }
  }
  convolver.buffer = ir;   // until now the reverb send is simply silent
}

/**
 * @param {{ctx?:BaseAudioContext, latencyHint?:string}} [opts] pass an OfflineAudioContext to render to a buffer (dev tools)
 */
export function createEngine(opts = {}) {
  const T0 = performance.now(), marks = {};
  const mark = (k) => { marks[k] = +(performance.now() - T0).toFixed(1); };
  const Ctor = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!opts.ctx && !Ctor) return null;
  const ctx = opts.ctx || new Ctor({ latencyHint: opts.latencyHint || 'interactive' });
  const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  mark('ctx');
  const noise = createNoiseBank(ctx);
  mark('noise');
  const idle = createIdleQueue({ sync: offline });

  const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };

  // ---- buses ----------------------------------------------------------------------------------------------------------
  const sfxBus = g(), voiceBus = g(), musicBus = g(), crowdBus = g();
  const musicDuck = g(), crowdDuck = g(), crowdHit = g();
  const mix = g();
  musicBus.connect(musicDuck).connect(mix);
  // crowd: gentle high-shelf cut (the crowd's hiss would otherwise mask swish/net/rim), announcer duck, sfx "hit" duck
  const crowdShelf = ctx.createBiquadFilter();
  crowdShelf.type = 'highshelf'; crowdShelf.frequency.value = 3200; crowdShelf.gain.value = -5;
  crowdBus.connect(crowdShelf).connect(crowdDuck).connect(crowdHit).connect(mix);
  sfxBus.connect(mix);
  voiceBus.connect(mix);

  // reverb (shared "arena" space); sources feed `reverbIn` through their own send gains
  const reverbIn = g(1);
  const convolver = ctx.createConvolver();
  idle.add(reverbTask(ctx, convolver));
  const reverbOut = g(0.7);
  reverbIn.connect(convolver).connect(reverbOut).connect(mix);

  // master chain: glue compressor -> brick-wall-ish limiter -> soft clipper -> master volume -> destination
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -17; comp.knee.value = 10; comp.ratio.value = 3.2; comp.attack.value = 0.008; comp.release.value = 0.22;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.09;
  const clipper = ctx.createWaveShaper();
  {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = 0.97 * Math.tanh(x * 1.05) / Math.tanh(1.05); }
    clipper.curve = c;
  }
  const master = g(DEFAULT_VOLUMES.master);
  mix.connect(comp).connect(limiter).connect(clipper).connect(master).connect(ctx.destination);

  const volumes = { ...DEFAULT_VOLUMES };
  const applyVolumes = () => {
    const t = ctx.currentTime;
    const set = (node, v) => node.gain.setTargetAtTime(v, t, 0.02);
    set(master, volumes.master); set(sfxBus, volumes.sfx); set(voiceBus, volumes.voice);
    set(musicBus, volumes.music); set(crowdBus, volumes.crowd);
  };
  // set instantly on creation (no ramp from the default)
  sfxBus.gain.value = volumes.sfx; voiceBus.gain.value = volumes.voice; musicBus.gain.value = volumes.music; crowdBus.gain.value = volumes.crowd;

  const engine = {
    ctx, offline, noise, marks, idle,
    sfxBus, voiceBus, musicBus, crowdBus, reverbIn, mix, master, comp, limiter,
    volumes,
    ticks: [],      // housekeeping callbacks (called ~every 25 ms and from audio.update)
    disposed: false,

    get running() { return offline || ctx.state === 'running'; },
    get now() { return ctx.currentTime; },

    setVolumes(v) {
      for (const k of Object.keys(DEFAULT_VOLUMES)) if (v && typeof v[k] === 'number') volumes[k] = clamp(v[k], 0, 1.5);
      applyVolumes();
    },

    /** Lower music + crowd by `amount` (0..1) for `secs`, then release smoothly. Overlapping ducks keep the deepest. */
    duck(amount, secs) {
      const t = ctx.currentTime;
      const a = clamp(amount, 0, 0.95);
      const hold = Math.max(0.05, secs);
      for (const [node, k] of [[musicDuck, 1], [crowdDuck, 0.85]]) {
        const target = 1 - a * k;
        const p = node.gain;
        const until = node._duckUntil || 0;
        const cur = node._duckTarget ?? 1;
        if (t < until && target > cur) {
          // an existing deeper duck is active: just extend it if needed
          if (t + hold > until) { p.cancelScheduledValues(t); p.setTargetAtTime(cur, t, 0.02); p.setTargetAtTime(1, t + hold, 0.22); node._duckUntil = t + hold; }
          continue;
        }
        p.cancelScheduledValues(t);
        p.setTargetAtTime(target, t, 0.03);
        p.setTargetAtTime(1, t + hold, 0.22);
        node._duckUntil = t + hold;
        node._duckTarget = target;
      }
    },

    /** Very short crowd-only dip when an important sound effect hits (a sidechain), so rim/swish/dunk are never buried by a roar. */
    hitDuck(depth = 0.45, secs = 0.14) {
      const t = ctx.currentTime, p = crowdHit.gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(1 - depth, t, 0.01);
      p.setTargetAtTime(1, t + secs, 0.16);
    },

    // ---- autoplay unlock ----------------------------------------------------------------------------------------------
    unlock() {
      if (offline || ctx.state === 'running') return Promise.resolve(true);
      let p;
      try { p = ctx.resume(); } catch (e) { return Promise.resolve(false); }
      return Promise.resolve(p).then(() => ctx.state === 'running', () => false);
    },

    dispose() {
      if (engine.disposed) return;
      engine.disposed = true;
      idle.cancel();
      clearInterval(timer);
      for (const [ev, fn, cap] of listeners) window.removeEventListener(ev, fn, cap);
      try { if (!offline) ctx.close(); } catch (e) { /* ignore */ }
    },
  };

  // ---- unlock listeners + timers (live contexts only) --------------------------------------------------------------------
  const listeners = [];
  let timer = 0;
  if (!offline && typeof window !== 'undefined') {
    const poke = () => { if (ctx.state !== 'running') engine.unlock(); };
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'click', 'touchstart', 'touchend', 'keydown', 'keyup', 'gamepadconnected']) {
      const cap = { capture: true, passive: true };
      window.addEventListener(ev, poke, cap);
      listeners.push([ev, poke, cap]);
    }
    document.addEventListener('visibilitychange', poke);
    ctx.addEventListener('statechange', () => { if (ctx.state !== 'running') engine.unlock(); });
    engine.unlock(); // attempt immediately (works when the browser allows autoplay)

    let lastUnlockTry = 0;
    const gamepadActive = () => {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const p of pads) if (p) { for (const b of p.buttons) if (b.pressed) return true; for (const a of p.axes) if (Math.abs(a) > 0.5) return true; }
      } catch (e) { /* ignore */ }
      return false;
    };
    timer = setInterval(() => {
      const now = performance.now();
      if (ctx.state !== 'running' && now - lastUnlockTry > 400) {
        lastUnlockTry = now;
        engine.unlock();
        if (gamepadActive()) engine.unlock();
      }
      engine.tick();
    }, 25);
  }

  engine.tick = () => {
    if (engine.disposed) return;
    for (let i = 0; i < engine.ticks.length; i++) engine.ticks[i]();
  };

  return engine;
}
