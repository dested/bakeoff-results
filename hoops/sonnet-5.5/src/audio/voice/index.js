// Announcer voice manager: renders every line once (pure-JS formant synth + arcade-PA stylisation, in small idle chunks),
// then plays them with priorities, a 1-deep queue and automatic ducking of music/crowd.
import { LINES, LINE_KEYS, LINE_TEXT } from './lines.js';
import { renderLine, renderLineIter } from './pipeline.js';
import { warnOnce } from '../core/util.js';

export { LINE_KEYS, LINE_TEXT };
/** Samples of one stylised line (used by dev tools). */
export function renderLineSamples(key, o) { return renderLine(key, o); }

// lines worth having ready first (match intro / countdown / first plays)
const WARM = ['tipoff', 'ready', 'fight', 'go', 'c3', 'c2', 'c1', 'team0', 'team1', 'team2', 'team3', 'wins', 'dunk1', 'dunk2', 'swish', 'three1'];
const GAIN = 0.66;          // master trim of the (peak-normalised) voice buffers
const MAX_QUEUE_AGE = 1.8;  // seconds a queued line stays valid

export function createVoice(engine) {
  const { ctx } = engine;
  const out = ctx.createGain();
  out.connect(engine.voiceBus);
  const send = ctx.createGain();
  send.gain.value = 0.16;
  out.connect(send).connect(engine.reverbIn);

  const buffers = new Map();
  const pending = [...WARM, ...LINE_KEYS.filter((k) => !WARM.includes(k))];
  let current = null;   // { key, pri, src, gain, end }
  let queued = null;    // { key, o, pri, expire }  (1-deep queue used by normal say())
  const fifo = [];      // say(key, {queue:true}) sequence (e.g. team name -> WINS!), max 5
  const lastSaid = Object.create(null);

  function buffer(key) {
    let b = buffers.get(key);
    if (!b) {
      const r = renderLine(key);
      b = ctx.createBuffer(1, r.samples.length, r.sr);
      b.copyToChannel(r.samples, 0);
      buffers.set(key, b);
    }
    return b;
  }

  // background rendering: time-sliced (core/idle.js), so no frame ever loses more than ~2 ms to it
  function* warmTask() {
    while (pending.length) {
      const key = pending.shift();
      if (buffers.has(key)) continue;
      const r = yield* renderLineIter(key);
      if (!buffers.has(key)) {
        const b = ctx.createBuffer(1, r.samples.length, r.sr);
        b.copyToChannel(r.samples, 0);
        buffers.set(key, b);
      }
      yield;
    }
  }
  engine.idle.add(warmTask());

  function stopCurrent(t) {
    if (!current) return;
    try {
      current.gain.gain.cancelScheduledValues(t);
      current.gain.gain.setTargetAtTime(0, t, 0.012);
      current.src.stop(t + 0.08);
    } catch (e) { /* already ended */ }
    current = null;
  }

  function start(key, o, pri) {
    const t = Math.max(ctx.currentTime, 0) + 0.035 + (o.delay || 0);   // slight lead so the music/crowd duck is already down
    const buf = buffer(key);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = o.pitch ?? 1;
    const g = ctx.createGain();
    g.gain.value = (o.vol ?? 1) * GAIN;
    src.connect(g).connect(out);
    src.start(t);
    const dur = buf.duration / (o.pitch ?? 1);
    // `end` = when the speech itself is over; the echo/hiss tail of the buffer (~0.22 s) may overlap the next line
    current = { key, pri, src, gain: g, end: t + Math.max(0.2, dur - 0.22) };
    src.onended = () => { g.disconnect(); if (current && current.src === src) current = null; };
    lastSaid[key] = ctx.currentTime;
    engine.duck(0.66, dur + 0.14);
  }

  /** Returns true when the line starts or is queued. */
  function say(key, o = {}) {
    const def = LINES[key];
    if (!def) { warnOnce('unknown line ' + key); return false; }
    if (!engine.running) return false;
    const now = ctx.currentTime;
    const pri = o.priority ?? def.pri;
    if (o.queue) {   // strict sequence: plays after everything before it
      if (fifo.length >= 5) return false;
      fifo.push({ key, o, pri, expire: now + 8 });
      tick();
      return true;
    }
    if ((lastSaid[key] ?? -9) + 1.0 > now && !o.force) return false;   // no machine-gunning the same line
    if (current && now < current.end - 0.02) {
      if (o.interrupt || pri > current.pri) {
        stopCurrent(now);
        queued = null;
        start(key, o, pri);
        return true;
      }
      if (!queued || pri >= queued.pri) queued = { key, o, pri, expire: now + MAX_QUEUE_AGE };
      else return false;
      return true;
    }
    start(key, o, pri);
    return true;
  }

  function tick() {
    const now = ctx.currentTime;
    const idle = !current || now >= current.end - 0.02;
    if (queued) {
      if (now > queued.expire) queued = null;
      else if (idle) {
        const q = queued;
        queued = null;
        start(q.key, q.o, q.pri);
        return;
      }
    }
    while (fifo.length && now > fifo[0].expire) fifo.shift();
    if (fifo.length && idle && !queued) {
      const q = fifo.shift();
      start(q.key, { ...q.o, delay: (q.o.delay || 0) + 0.08 }, q.pri);
    }
  }

  return {
    say, tick, lines: LINE_KEYS,
    get speaking() { return !!current && ctx.currentTime < current.end; },
    get ready() { return pending.length === 0; },
    /** Force-render every remaining line now (used by offline tools). */
    warmAll() { while (pending.length) buffer(pending.shift()); },
  };
}
