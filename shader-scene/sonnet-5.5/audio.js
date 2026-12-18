// The cave's sound, synthesised with WebAudio: no samples, no files.
// Fire, dripping water, flint, a bone flute, a frame drum, hooves, and the
// "pfff" of ochre blown round a hand. None of this touches the picture; it only
// reads the same clock as the shader.

// ---- the shader's timeline, mirrored (see section 3 of scene.glsl) ----------
const WAKE = 8, CYCLE = 50;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const cycleOf = t => { const c = Math.max(t - WAKE, 0); const k = Math.floor(c / CYCLE); return [c - k * CYCLE, k]; };
const gaitAt = tc => smooth(0.3, 4.5, tc) * (1 - smooth(25, 31, tc));
function runDist(tc) {
  const UP0 = 1, UPD = 5, DN0 = 23, DND = 8;
  const x = clamp((tc - UP0) / UPD);
  let d = UPD * (x ** 3 - 0.5 * x ** 4);
  d += clamp(tc - UP0 - UPD, 0, DN0 - UP0 - UPD);
  const y = clamp((tc - DN0) / DND);
  return d + DND * (y - y ** 3 + 0.5 * y ** 4);
}
function fireAt(t) {
  const [tc] = cycleOf(t);
  let s = smooth(1.45, 3.5, t);
  if (t > WAKE) s *= (1 + 0.22 * gaitAt(tc)) * (1 - 0.42 * smooth(27, 33, tc) * (1 - smooth(34, 39, tc)));
  return s;
}

export function createAudio(now, pointer) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return { resume() {}, toggleMute() {}, restart() {} };

  let ctx, master, dry, wet, white, brown, loops = {}, cursor = 0, muted = false;
  let wasDown = false, downAt = 0, lastPtr = [0, 0], whoosh = 0;

  function noiseBuffer(seconds, colour) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (colour === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    return b;
  }
  // a stone chamber: decaying, darkening noise with a few early slaps
  function caveImpulse() {
    const sr = ctx.sampleRate, len = Math.ceil(sr * 3.4);
    const b = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 * Math.exp(-t * 1.6) + 0.06);
        d[i] = lp * Math.exp(-t * 2.1) * (t < 0.012 ? 0 : 1);
      }
      for (const at of [0.023, 0.041, 0.067, 0.11]) d[Math.floor((at + c * 0.006) * sr)] += 0.55 * Math.exp(-at * 6);
    }
    return b;
  }

  function init() {
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.008; comp.release.value = 0.25;
    master = ctx.createGain();
    master.gain.value = 1.3;
    master.connect(comp).connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    wet = ctx.createConvolver(); wet.buffer = caveImpulse();
    const wg = ctx.createGain(); wg.gain.value = 0.55;
    wet.connect(wg).connect(master);
    white = noiseBuffer(3, 'white');
    brown = noiseBuffer(5, 'brown');

    // continuous beds
    loops.roar = bed(brown, 'lowpass', 320, 0.7, 0);
    loops.hiss = bed(white, 'highpass', 5200, 0.5, 0);
    loops.air = bed(brown, 'bandpass', 180, 1.4, 0.05);
    loops.spray = bed(white, 'bandpass', 2300, 0.8, 0, 0.6);
    loops.whoosh = bed(brown, 'bandpass', 520, 0.9, 0, 0.35);
    for (const [f, g] of [[73.4, 0.030], [110.2, 0.016], [146.5, 0.006]]) {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const a = ctx.createGain(); a.gain.setValueAtTime(0, ctx.currentTime);
      a.gain.linearRampToValueAtTime(g, ctx.currentTime + 6);
      const l = ctx.createOscillator(); l.frequency.value = 0.05 + f / 2400;
      const lg = ctx.createGain(); lg.gain.value = g * 0.45;
      l.connect(lg).connect(a.gain);
      o.connect(a).connect(dry); o.start(); l.start();
    }
    setInterval(tick, 25);
  }

  function bed(buffer, type, freq, q, gain, send = 0.2) {
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g); g.connect(dry);
    const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet);
    src.start(0, Math.random() * buffer.duration);
    return g;
  }
  function out(node, pan = 0, send = 0.5) {
    const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    node.connect(p); p.connect(dry);
    const s = ctx.createGain(); s.gain.value = send; p.connect(s).connect(wet);
  }
  // one filtered burst of noise with an attack/decay envelope
  function burst(at, { dur = 0.1, type = 'bandpass', freq = 1000, q = 1, gain = 0.1, attack = 0.002,
                       pan = 0, send = 0.4, to = null, buf = white }) {
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g); out(g, pan, send);
    src.start(at, Math.random() * Math.max(0, buf.duration - dur - 0.1), dur + 0.05);
  }
  function thump(at, f0, f1, dur, gain, pan = 0, send = 0.5) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.6);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); out(g, pan, send);
    o.start(at); o.stop(at + dur + 0.05);
  }
  function drum(at, gain) {
    thump(at, 118, 62, 0.55, gain, -0.1, 0.7);
    burst(at, { dur: 0.13, type: 'lowpass', freq: 900, gain: gain * 0.5, pan: -0.1, send: 0.7 });
  }
  function drip(at) {
    const f = 900 + Math.random() * 900;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, at + 0.05);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.028, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    o.connect(g); out(g, Math.random() * 1.6 - 0.8, 1.6);
    o.start(at); o.stop(at + 0.15);
  }
  // a vulture-bone flute: two partials, a wavering pitch and plenty of breath
  function flute(at, freq, dur, gain = 0.075) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.11);
    env.gain.linearRampToValueAtTime(gain * 0.75, at + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.25);
    const vib = ctx.createOscillator(), depth = ctx.createGain();
    vib.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(freq * 0.009, at + Math.min(dur, 0.8));
    vib.connect(depth);
    for (const [mult, amp] of [[1, 1], [2.003, 0.13], [3.01, 0.04]]) {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.frequency.setValueAtTime(freq * mult * 0.975, at);
      o.frequency.exponentialRampToValueAtTime(freq * mult, at + 0.09);
      depth.connect(o.frequency);
      a.gain.value = amp;
      o.connect(a).connect(env);
      o.start(at); o.stop(at + dur + 0.3);
    }
    out(env, 0.22, 0.9);
    burst(at, { dur: dur + 0.15, freq, q: 14, gain: gain * 1.1, attack: 0.05, pan: 0.22, send: 0.9 });
    vib.start(at); vib.stop(at + dur + 0.3);
  }
  const D5 = 587.33, F5 = 698.46, G5 = 783.99, A5 = 880, C6 = 1046.5, A4 = 440, C5 = 523.25;
  const phrase = (at, notes) => { let t = at; for (const [f, d] of notes) { if (f) flute(t, f, d); t += d + 0.04; } };

  // ---- everything that happens at a fixed moment ------------------------------
  const intro = [
    [0.30, at => drip(at)],
    [0.55, at => flint(at, 0.8)],
    [1.30, at => flint(at, 1.0)],
    [1.55, at => { burst(at, { dur: 1.9, type: 'lowpass', freq: 160, to: 2200, q: 0.8, gain: 0.42, attack: 0.5, buf: brown });
                   thump(at + 0.05, 90, 40, 0.9, 0.22); }],
    [3.20, at => phrase(at, [[D5, 0.9], [F5, 0.35], [G5, 0.35], [A5, 1.5], [G5, 0.4], [D5, 0.9]])],
  ];
  const cycle = [ // seconds after the herd stirs
    [0.00, at => burst(at, { dur: 1.6, type: 'lowpass', freq: 220, to: 1500, gain: 0.4, attack: 0.35, buf: brown })],
    [0.30, at => drum(at, 0.20)], [0.62, at => drum(at, 0.12)],
    [1.50, at => drum(at, 0.26)], [1.82, at => drum(at, 0.16)],
    [2.55, at => drum(at, 0.32)], [2.87, at => drum(at, 0.20)],
    [14.0, at => phrase(at, [[A5, 0.3], [C6, 0.3], [A5, 0.7], [G5, 0.3], [A5, 1.2]])],
    [19.0, at => phrase(at, [[A5, 0.3], [C6, 0.3], [A5, 0.3], [G5, 0.3], [F5, 0.7], [G5, 1.2]])],
    [31.2, at => phrase(at, [[A5, 0.8], [G5, 0.4], [F5, 0.4], [D5, 1.8]])],
    [34.7, at => { thump(at, 130, 55, 0.3, 0.28, 0.35); burst(at, { dur: 0.09, type: 'lowpass', freq: 700, gain: 0.2, pan: 0.35 }); }],
    [35.3, at => puff(at)], [37.6, at => puff(at)], [39.9, at => puff(at)],
    [42.6, at => burst(at, { dur: 0.7, freq: 400, to: 900, gain: 0.07, attack: 0.3, pan: 0.35 })],
    [43.6, at => phrase(at, [[D5, 0.7], [F5, 0.35], [A5, 1.4], [C6, 0.35], [A5, 0.35], [G5, 0.6], [D5, 1.6]])],
  ];
  function flint(at, g) {
    burst(at, { dur: 0.05, type: 'highpass', freq: 3500, gain: 0.55 * g, send: 1.0 });
    for (const [f, a] of [[3150, 0.07], [4720, 0.05], [6900, 0.03]]) thump(at, f, f * 0.98, 0.11, a * g, 0, 1.0);
    for (let i = 1; i < 6; i++) burst(at + i * 0.028 + Math.random() * 0.02, { dur: 0.012, freq: 5000, gain: 0.14 * g / i });
  }
  function puff(at) {
    burst(at, { dur: 1.15, freq: 1900, to: 1200, q: 0.7, gain: 0.20, attack: 0.12, pan: 0.35, send: 0.6 });
    for (let i = 0; i < 24; i++) burst(at + 0.1 + Math.random() * 0.85, { dur: 0.015, freq: 3000 + Math.random() * 3000, gain: 0.035, pan: 0.35 });
  }

  // whose hooves you hear: delay and stride match drawBeast() in the shader
  const runners = [
    { delay: 0.00, stride: 1.55, freq: 620, gain: 0.20, pan: -0.45, beats: [0, 0.11, 0.5, 0.61] },
    { delay: 0.25, stride: 1.75, freq: 850, gain: 0.11, pan: 0.10, beats: [0.05, 0.16, 0.55, 0.66] },
    { delay: 0.55, stride: 1.30, freq: 330, gain: 0.30, pan: 0.30, beats: [0, 0.11, 0.5, 0.61] },
  ];
  const phaseAt = (r, t) => { const [tc] = cycleOf(t); return runDist(tc - r.delay) * r.stride + r.delay; };

  function schedule(a, b, toAudio) {
    for (const [t, fn] of intro) if (t >= a && t < b) fn(toAudio(t));
    for (let k = Math.max(0, Math.floor((a - WAKE) / CYCLE)); WAKE + k * CYCLE < b; k++) {
      for (const [tc, fn] of cycle) { const t = WAKE + k * CYCLE + tc; if (t >= a && t < b) fn(toAudio(t)); }
    }
    if (a >= WAKE && cycleOf(a)[1] === cycleOf(b)[1]) {
      const g = gaitAt(cycleOf(a)[0]);
      if (g > 0.03) {
        for (const r of runners) {
          const p0 = phaseAt(r, a), p1 = phaseAt(r, b);
          r.beats.forEach((off, i) => {
            if (Math.floor(p1 - off) <= Math.floor(p0 - off)) return;
            const at = toAudio(a + (b - a) * (Math.floor(p1 - off) + off - p0) / Math.max(p1 - p0, 1e-6));
            const v = r.gain * g * g * (i === 3 ? 1.25 : 0.85 + Math.random() * 0.2);
            burst(at, { dur: 0.085, type: 'lowpass', freq: r.freq * (0.85 + Math.random() * 0.3), q: 1.4, gain: v * 1.5, pan: r.pan, send: 0.45 });
            thump(at, r.freq * 0.24, r.freq * 0.12, 0.12, v * 0.55, r.pan, 0.3);
          });
        }
        // the drummer follows the great bison
        const r = runners[2], p0 = phaseAt(r, a), p1 = phaseAt(r, b);
        for (const [off, v] of [[0.0, 0.46], [0.5, 0.18], [0.75, 0.14]]) {
          if (Math.floor(p1 - off) > Math.floor(p0 - off)) drum(toAudio(a), v * g);
        }
      }
    }
    // random but steady: crackling wood and water somewhere in the dark
    const fire = fireAt(a), span = b - a;
    for (let n = 11 * fire * span; Math.random() < n; n--) {
      const big = Math.random() < 0.08;
      burst(toAudio(a + Math.random() * span), {
        dur: big ? 0.05 : 0.006 + Math.random() * 0.016, freq: 900 + Math.random() * 4200, q: 1 + Math.random() * 3,
        gain: (big ? 0.34 : 0.04 + Math.random() * 0.13) * fire, pan: Math.random() * 0.5 - 0.25, send: 0.25 });
    }
    if (Math.random() < span * 0.16) drip(toAudio(a));
  }

  function tick() {
    const t = now();
    if (ctx.state !== 'running') { cursor = t; return; }
    if (cursor < t - 0.3 || cursor > t + 1) cursor = t;      // tab was asleep, or restarted
    const horizon = t + 0.18, at0 = ctx.currentTime;
    const toAudio = s => at0 + Math.max(0.005, s - t);
    while (cursor < horizon) {
      const next = Math.min(cursor + 0.05, horizon);
      schedule(cursor, next, toAudio);
      cursor = next;
    }
    const set = (g, v, tau = 0.08) => g.gain.setTargetAtTime(v, at0, tau);
    const fire = fireAt(t);
    set(loops.roar, fire * (0.20 + 0.07 * Math.random() + 0.10 * gaitAt(cycleOf(t)[0]) * (t > WAKE)));
    set(loops.hiss, fire * (0.006 + 0.008 * Math.random()), 0.04);

    // your own hand and torch
    if (pointer.down && !wasDown) { downAt = t; thump(at0 + 0.02, 130, 55, 0.25, 0.22); }
    wasDown = pointer.down;
    const spraying = pointer.down && t - downAt > 0.3;
    set(loops.spray, spraying ? 0.07 + 0.07 * Math.max(0, Math.sin((t - downAt) * 7)) + 0.03 * Math.random() : 0, 0.05);
    const speed = pointer.here ? Math.hypot(pointer.x - lastPtr[0], pointer.y - lastPtr[1]) / Math.max(1, innerHeight) : 0;
    lastPtr = [pointer.x, pointer.y];
    whoosh += (Math.min(speed * 12, 0.5) - whoosh) * 0.25;
    set(loops.whoosh, whoosh * fire, 0.05);
  }

  init();
  return {
    resume() { if (ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; master.gain.setTargetAtTime(muted ? 0 : 1.3, ctx.currentTime, 0.05); },
    restart() { cursor = now(); this.resume(); },
  };
}
