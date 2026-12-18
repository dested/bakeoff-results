// SFX player: looks up a recipe, builds its graph at the right time, applies volume/pan/reverb send and enforces
// polyphony / rate limits so that calling audio.sfx() every frame is safe and cheap.
import { Builder } from './builder.js';
import { ballRecipes } from './recipes-ball.js';
import { bodyRecipes } from './recipes-body.js';
import { gameRecipes } from './recipes-game.js';
import { TRIM } from './levels.js';
import { clamp, warnOnce } from '../core/util.js';

// Per-sound settings: gap = min seconds between triggers, max = concurrent voices, verb = reverb send, essential = never dropped.
const META = {
  bounce: { gap: 0.03, max: 5, verb: 0.05 }, dribble: { gap: 0.05, max: 4, verb: 0.03 },
  swish: { gap: 0.1, max: 3, verb: 0.12 }, net: { gap: 0.1, max: 3, verb: 0.1 }, rim: { gap: 0.04, max: 4, verb: 0.2 },
  board: { gap: 0.05, max: 3, verb: 0.18 }, dunk: { gap: 0.2, max: 2, verb: 0.3, essential: true },
  dunkBig: { gap: 0.3, max: 2, verb: 0.35, essential: true }, shatter: { gap: 0.5, max: 1, verb: 0.35, essential: true },
  squeak: { gap: 0.06, max: 3, verb: 0.04 }, jump: { gap: 0.06, max: 3, verb: 0.04 }, land: { gap: 0.06, max: 3, verb: 0.05 },
  pass: { gap: 0.05, max: 3, verb: 0.05 }, catch: { gap: 0.05, max: 3, verb: 0.05 }, lob: { gap: 0.1, max: 2, verb: 0.15 },
  swipe: { gap: 0.06, max: 3, verb: 0.05 }, steal: { gap: 0.08, max: 2, verb: 0.08 }, shove: { gap: 0.08, max: 2, verb: 0.1 },
  body: { gap: 0.1, max: 2, verb: 0.1 }, block: { gap: 0.08, max: 2, verb: 0.12 }, rebound: { gap: 0.08, max: 2, verb: 0.06 },
  buzzer: { gap: 0.5, max: 1, verb: 0.25, essential: true }, shotclock: { gap: 0.4, max: 1, verb: 0.2, essential: true },
  beep: { gap: 0.04, max: 2, verb: 0.02 }, tip: { gap: 0.1, max: 2, verb: 0.1 }, whistle: { gap: 0.2, max: 2, verb: 0.25 },
  ui: { gap: 0.02, max: 3, verb: 0 }, uiok: { gap: 0.05, max: 2, verb: 0.05 }, uiback: { gap: 0.05, max: 2, verb: 0.03 },
  turboOn: { gap: 0.1, max: 2, verb: 0.05 }, turboEmpty: { gap: 0.15, max: 1, verb: 0.05 },
  fireOn: { gap: 0.4, max: 1, verb: 0.25, essential: true }, fireOut: { gap: 0.4, max: 1, verb: 0.15 },
  swishFire: { gap: 0.15, max: 2, verb: 0.2 }, cheerStab: { gap: 0.2, max: 2, verb: 0.2 },
  buzzerBeater: { gap: 0.4, max: 1, verb: 0.3, essential: true }, coin: { gap: 0.03, max: 3, verb: 0.05 },
  tick: { gap: 0.015, max: 3, verb: 0 }, perfect: { gap: 0.1, max: 2, verb: 0.12 },
};

const MAX_ACTIVE = 56;
// sounds that must cut through a crowd roar: they dip the crowd for a moment (depth, seconds)
const HIT_DUCK = { rim: [0.45, 0.14], board: [0.5, 0.14], swish: [0.5, 0.18], net: [0.5, 0.16], swishFire: [0.55, 0.22], steal: [0.45, 0.12], block: [0.45, 0.14],
  dunk: [0.6, 0.32], dunkBig: [0.65, 0.42], shatter: [0.6, 0.38], perfect: [0.3, 0.12] };

// Frequently triggered sounds are pre-rendered once (OfflineAudioContext, a few variants each) so that audio.sfx() costs only a
// buffer source + gain at runtime. `len` = seconds kept per variant; `strengths` = impact strengths rendered (timbre depends on vol).
// Until the cache is ready (first ~second) or when a sound is not listed, the live recipe is used.
const STR = [0.3, 0.6, 0.9, 1.25];
const CACHE = {
  bounce: { len: 0.5, strengths: STR }, dribble: { len: 0.35, n: 3 }, catch: { len: 0.25, n: 3 }, squeak: { len: 0.25, n: 4 },
  pass: { len: 0.35, n: 3 }, jump: { len: 0.35, n: 3 }, land: { len: 0.35, strengths: STR }, tick: { len: 0.12, n: 1 },
  rim: { len: 0.8, strengths: STR }, board: { len: 0.55, strengths: STR }, swish: { len: 0.6, n: 3 }, net: { len: 0.5, n: 3 },
  steal: { len: 0.35, n: 3 }, block: { len: 0.35, n: 3 }, rebound: { len: 0.35, n: 3 }, swipe: { len: 0.35, n: 3 },
  beep: { len: 0.15, n: 1 }, ui: { len: 0.15, n: 1 }, uiok: { len: 0.35, n: 1 }, uiback: { len: 0.2, n: 1 }, coin: { len: 0.5, n: 1 },
  tip: { len: 0.45, n: 2 }, body: { len: 0.6, strengths: STR }, shove: { len: 0.5, n: 3 }, perfect: { len: 0.9, n: 1 },
};

export const SFX_NAMES = [];
const RECIPES = {};
for (const group of [ballRecipes, bodyRecipes, gameRecipes]) {
  for (const k of Object.keys(group)) { RECIPES[k] = group[k]; SFX_NAMES.push(k); }
}

export function createSfx(engine) {
  const { ctx, noise } = engine;
  const lastAt = Object.create(null);
  const voices = Object.create(null);
  let active = 0;
  const cache = Object.create(null);   // name -> { buffer, slot, len, strengths|null, n, last, chan }

  /** Builds `name` into an arbitrary destination of `bctx` (live or offline context). */
  function buildIn(bctx, name, out, t0, o, done) {
    const v = new Builder(bctx, noise, out, t0, done);
    RECIPES[name](v, o);
    v.seal();
    return v;
  }
  const build = (name, out, t0, o, done) => buildIn(ctx, name, out, t0, o, done);

  // ---- pre-rendered cache -----------------------------------------------------------------------------------------------
  function* cacheTask() {
    for (const name of Object.keys(CACHE)) {
      if (!RECIPES[name] || engine.disposed) continue;
      const spec = CACHE[name];
      const variants = spec.strengths ? spec.strengths : Array.from({ length: spec.n }, () => 1);
      const slot = spec.len + 0.02;
      const sr = ctx.sampleRate;
      let off;
      try { off = new OfflineAudioContext(1, Math.ceil(sr * slot * variants.length), sr); } catch (e) { return; }
      for (let k = 0; k < variants.length; k++) {
        const g = off.createGain();
        g.gain.value = variants[k] * (TRIM[name] ?? 1);
        g.connect(off.destination);
        buildIn(off, name, g, k * slot + 0.004, { vol: variants[k], pitch: 1, pan: 0 });
        yield;                                  // one variant graph (about 1 ms) per slice
      }
      off.startRendering().then((buffer) => {    // rendering itself runs off the main thread
        const chan = ctx.createGain();
        chan.connect(engine.sfxBus);
        const verb = (META[name] || {}).verb;
        if (verb) { const send = ctx.createGain(); send.gain.value = verb; chan.connect(send).connect(engine.reverbIn); }
        cache[name] = { buffer, slot, len: spec.len, strengths: spec.strengths || null, n: variants.length, last: -1, chan };
      }, () => {});
    }
  }
  if (engine.sfxBus && !engine.offline && typeof OfflineAudioContext !== 'undefined') engine.idle.add(cacheTask());

  function playCached(c, name, vol, pitch, pan, t0) {
    let idx;
    if (c.strengths) {
      let best = 0;
      for (let k = 1; k < c.n; k++) if (Math.abs(c.strengths[k] - vol) < Math.abs(c.strengths[best] - vol)) best = k;
      idx = best;
    } else {
      idx = c.n > 1 ? (c.last + 1 + ((Math.random() * (c.n - 1)) | 0)) % c.n : 0;
    }
    c.last = idx;
    const s = c.strengths ? c.strengths[idx] : 1;
    const src = ctx.createBufferSource();
    src.buffer = c.buffer;
    src.playbackRate.value = pitch * (c.strengths ? 1 : 0.985 + Math.random() * 0.03);
    const g = ctx.createGain();
    g.gain.value = vol / s;
    src.connect(g);
    let tail = g, panner = null;
    if (Math.abs(pan) > 0.01 && ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      g.connect(panner);
      tail = panner;
    }
    tail.connect(c.chan);
    active++;
    voices[name] = (voices[name] | 0) + 1;
    src.onended = () => {
      active--;
      voices[name]--;
      g.disconnect();
      if (panner) panner.disconnect();
    };
    src.start(t0, idx * c.slot, c.len);
  }

  function play(name, opts) {
    const fn = RECIPES[name];
    if (!fn) { warnOnce('unknown sfx ' + name); return false; }
    if (!engine.running) return false;
    const o = opts || {};
    const meta = META[name] || {};
    const now = ctx.currentTime;
    if (!o.force && now - (lastAt[name] ?? -9) < (meta.gap ?? 0.02)) return false;
    if ((voices[name] | 0) >= (meta.max ?? 4)) return false;
    if (active >= MAX_ACTIVE && !meta.essential) return false;
    lastAt[name] = now;
    const vol = o.vol ?? 1;
    if (vol <= 0.003) return false;
    const pitch = clamp(o.pitch ?? o.rate ?? 1, 0.5, 2);
    const pan = clamp(o.pan ?? 0, -1, 1);
    const t0 = o.at ?? now + (o.delay || 0) + 0.004;
    const hd = HIT_DUCK[name];
    if (hd && engine.hitDuck && !o.delay && !o.at) engine.hitDuck(hd[0] * Math.min(1, 0.4 + vol * 0.6), hd[1]);

    const c = cache[name];
    if (c) { playCached(c, name, vol, pitch, pan, t0); return true; }

    const out = ctx.createGain();
    out.gain.value = vol * (TRIM[name] ?? 1);
    let tail = out, panner = null, send = null;
    if (Math.abs(pan) > 0.01 && ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      out.connect(panner);
      tail = panner;
    }
    tail.connect(engine.sfxBus);
    if (meta.verb) {
      send = ctx.createGain();
      send.gain.value = meta.verb;
      tail.connect(send).connect(engine.reverbIn);
    }
    active++;
    voices[name] = (voices[name] | 0) + 1;
    build(name, out, t0, { vol, pitch, pan }, () => {
      active--;
      voices[name]--;
      if (panner) panner.disconnect();
      if (send) send.disconnect();
      tail.disconnect();
    });
    return true;
  }

  return { play, build, names: SFX_NAMES, get active() { return active; }, get cached() { return Object.keys(cache); } };
}
