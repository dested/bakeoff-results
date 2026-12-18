// Sustained effects started/stopped with audio.loop(name, on, opts). Every loop owns a few looping sources and fades in/out.
import { clamp, warnOnce } from '../core/util.js';

// Short rhythmic buffers (rendered once, looped with playbackRate = pulses per second).
function tickBuffer(ctx) {
  const sr = ctx.sampleRate, len = sr * 2, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const hit = (at, f, amp) => {
    const n = Math.floor(sr * 0.05);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      d[at + i] += (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 90) + (Math.random() * 2 - 1) * Math.exp(-t * 600) * 0.5) * amp;
    }
  };
  hit(0, 1900, 0.8);
  hit(sr, 1300, 0.5);
  return buf;
}
function heartBuffer(ctx) {
  const sr = ctx.sampleRate, len = sr, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const thump = (at, f, amp) => {
    const n = Math.floor(sr * 0.18);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      d[at + i] += Math.sin(2 * Math.PI * (f * (1 - 0.35 * t / 0.18)) * t) * Math.exp(-t * 22) * amp;
    }
  };
  thump(0, 62, 1);
  thump(Math.floor(sr * 0.2), 54, 0.7);
  return buf;
}

export function createLoops(engine) {
  const { ctx, noise } = engine;
  const buffers = {};
  const active = new Map();

  const src = (buf, loop = true) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    s.loopStart = 0;
    return s;
  };
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // LFO oscillator feeding an AudioParam; collected in `list` so loop() starts/stops it with the rest.
  const lfo = (list, rate, depth, target, type = 'sine') => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = rate;
    const g = gain(depth); o.connect(g).connect(target);
    list.push(o);
    return o;
  };

  // each def(out, o) builds nodes into `out` and returns { sources:[...], update(o, t) }
  const defs = {
    // crackling flames: roar + rumble + pops
    fireLoop(out) {
      const s = [];
      const roar = src(noise.pink); s.push(roar);
      const rg = gain(0.5);
      roar.connect(filt('bandpass', 420, 0.5)).connect(rg).connect(out);
      lfo(s, 5.5, 0.18, rg.gain); lfo(s, 1.7, 0.12, rg.gain);
      const rumble = src(noise.brown); s.push(rumble);
      rumble.connect(filt('lowpass', 170)).connect(gain(0.9)).connect(out);
      const crack = src(noise.crackle); s.push(crack);
      crack.connect(filt('highpass', 1400)).connect(gain(0.75)).connect(out);
      const crack2 = src(noise.crackle); s.push(crack2);
      crack2.playbackRate.value = 0.83;
      crack2.connect(filt('highpass', 2600)).connect(gain(0.35)).connect(out);
      const hiss = src(noise.white); s.push(hiss);
      const hg = gain(0.07);
      hiss.connect(filt('highpass', 5500)).connect(hg).connect(out);
      lfo(s, 9, 0.04, hg.gain);
      return { sources: s, update() {} };
    },
    // clock ticking: o.rate = ticks per second
    tick(out) {
      const s = src(buffers.tick ||= tickBuffer(ctx));
      s.noPhase = true;
      s.connect(out);
      return { sources: [s], update(o) { s.playbackRate.setTargetAtTime(clamp(o.rate ?? 1, 0.25, 8), ctx.currentTime, 0.02); } };
    },
    heartbeat(out) {
      const s = src(buffers.heart ||= heartBuffer(ctx));
      s.noPhase = true;
      s.connect(out);
      return { sources: [s], update(o) { s.playbackRate.setTargetAtTime(clamp(o.rate ?? 1, 0.4, 3), ctx.currentTime, 0.1); } };
    },
    // sustained turbo burn: airy rushing jet
    turbo(out) {
      const n = src(noise.pink), bp = filt('bandpass', 1100, 0.8);
      const g = gain(0.8);
      n.connect(filt('highpass', 380)).connect(bp).connect(g).connect(out);
      const list = [n];
      lfo(list, 14, 0.12, g.gain);
      const hiss = src(noise.white); hiss.connect(filt('highpass', 4500)).connect(gain(0.06)).connect(out);
      list.push(hiss);
      return { sources: list, update(o) { bp.frequency.setTargetAtTime(1100 * (o.pitch ?? 1), ctx.currentTime, 0.05); } };
    },
    // replay: low tape-whirr drone
    replay(out) {
      const n = src(noise.brown); n.connect(filt('lowpass', 420)).connect(gain(0.9)).connect(out);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = o2.type = 'sawtooth'; o1.frequency.value = 55; o2.frequency.value = 55.7;
      const lp = filt('lowpass', 260, 2); const g = gain(0.22);
      o1.connect(lp); o2.connect(lp); lp.connect(g).connect(out);
      const list = [n, o1, o2];
      lfo(list, 0.4, 90, lp.frequency);
      const w = src(noise.white); w.connect(filt('bandpass', 2200, 3)).connect(gain(0.05)).connect(out);
      list.push(w);
      return { sources: list, update() {} };
    },
  };

  function loop(name, on, o = {}) {
    const def = defs[name];
    if (!def) { warnOnce('unknown loop ' + name); return; }
    const cur = active.get(name);
    const now = ctx.currentTime;
    if (on) {
      const vol = (o.vol ?? 1) * (LOOP_GAIN[name] ?? 0.5);
      if (cur) {
        cur.out.gain.setTargetAtTime(vol, now, 0.05);
        cur.inst.update(o);
        cur.stopping = false;
        clearTimeout(cur.timer);
        return;
      }
      const out = gain(0.0001);
      out.connect(engine.sfxBus);
      const inst = def(out, o);
      for (const s of inst.sources) {
        if (s.buffer && !s.noPhase) s.start(now, Math.random() * Math.max(0.01, s.buffer.duration - 0.2)); // random phase
        else s.start(now);
      }
      out.gain.setTargetAtTime(vol, now, 0.06);
      inst.update(o);
      active.set(name, { out, inst, stopping: false, timer: 0 });
    } else if (cur) {
      cur.stopping = true;
      cur.out.gain.setTargetAtTime(0.0001, now, 0.07);
      cur.timer = setTimeout(() => {
        for (const s of cur.inst.sources) { try { s.stop(); } catch (e) { /* already stopped */ } }
        try { cur.out.disconnect(); } catch (e) { /* ignore */ }
        if (active.get(name) === cur) active.delete(name);
      }, 450);
    }
  }
  return { loop, names: Object.keys(defs), isOn: (n) => active.has(n) && !active.get(n).stopping };
}

const LOOP_GAIN = { fireLoop: 0.075, tick: 0.16, heartbeat: 0.1, turbo: 0.11, replay: 0.045 };
