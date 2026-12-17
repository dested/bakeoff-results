/* Tern Street Bindery — film score and cues.
 * Everything here is synthesized in the browser with Web Audio: no files,
 * no network, no samples. The score follows the film section by section.
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function silentScore() {
  const noop = () => {};
  return {
    start: async () => false, section: noop, click: noop, key: noop, match: noop, accept: noop,
    navigate: noop, drawer: noop, scroll: noop, revealOwner: noop, finish: noop, stop: noop,
    get running() { return false; },
  };
}

export function createScore() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return silentScore();

  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let revIn = null;
  let noiseBuf = null;
  let keyTick = 0;
  let ended = false;

  function makeImpulse(seconds = 2.8) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      const rnd = seeded(ch === 0 ? 9041 : 1733);
      let lp = 0;
      for (let i = 0; i < len; i += 1) {
        const t = i / len;
        const white = rnd() * 2 - 1;
        lp += (white - lp) * 0.34;
        data[i] = lp * Math.pow(1 - t, 2.7) * (1 - Math.exp(-i / 180));
      }
    }
    return buf;
  }

  function makeNoise(seconds = 2.2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    const rnd = seeded(44117);
    for (let i = 0; i < len; i += 1) data[i] = rnd() * 2 - 1;
    return buf;
  }

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new AC({ latencyHint: 'playback' });
    } catch (err) {
      try { ctx = new AC(); } catch (err2) { return false; }
    }
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master.connect(comp);
    comp.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.82;
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.95;
    sfxBus.connect(master);

    noiseBuf = makeNoise(2.2);
    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(2.9);
    revIn = ctx.createGain();
    revIn.gain.value = 1;
    const revOut = ctx.createGain();
    revOut.gain.value = 0.85;
    revIn.connect(conv);
    conv.connect(revOut);
    revOut.connect(master);

    const now = ctx.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(1.55, now + 0.8);
    return true;
  }

  async function resume() {
    if (!ensure()) return false;
    if (ctx.state !== 'running') {
      try { await ctx.resume(); } catch (err) { /* waiting for a gesture */ }
    }
    return ctx.state === 'running';
  }

  function now() { return ctx.currentTime + 0.035; }

  function route(node, bus, pan = 0, wet = 0.25) {
    let tail = node;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p);
      tail = p;
    }
    tail.connect(bus);
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = wet;
      tail.connect(send);
      send.connect(revIn);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Voices                                                            */
  /* ---------------------------------------------------------------- */

  function noise(t, dur, { type = 'bandpass', f0 = 1200, f1 = f0, q = 0.8, gain = 0.05, pan = 0, wet = 0.2, bus = sfxBus, swell = false } = {}) {
    if (!noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(Math.max(30, f0), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    const peak = Math.max(0.0002, gain);
    g.gain.setValueAtTime(0.0001, t);
    if (swell) {
      g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.38);
      g.gain.exponentialRampToValueAtTime(peak * 0.72, t + dur * 0.66);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    src.connect(filt);
    filt.connect(g);
    route(g, bus, pan, wet);
    const offset = (Math.abs(Math.sin((t + 1.37) * 12.9898)) * 1.9) % 1.9;
    src.start(t, offset);
    src.stop(t + dur + 0.03);
  }

  function thump(t, { vel = 0.08, f0 = 85, f1 = 45, dur = 0.28, pan = 0, wet = 0.08, bus = musicBus } = {}) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    route(g, bus, pan, wet);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function bass(t, midi, dur, vel = 0.2, pan = 0) {
    const f = mtof(midi);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = Math.min(520, Math.max(240, f * 4.5));
    filt.Q.value = 0.35;
    const g = ctx.createGain();
    const peak = Math.max(0.0003, vel * 0.86);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.035);
    g.gain.exponentialRampToValueAtTime(peak * 0.68, t + Math.min(dur * 0.5, 1.2));
    g.gain.setValueAtTime(peak * 0.68, Math.max(t + 0.05, t + dur - 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filt.connect(g);
    route(g, musicBus, pan, 0.05);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = f;
    const g1 = ctx.createGain();
    g1.gain.value = 0.82;
    o1.connect(g1);
    g1.connect(filt);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f;
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;
    o2.connect(g2);
    g2.connect(filt);
    [o1, o2].forEach((o) => { o.start(t); o.stop(t + dur + 0.04); });
  }

  function piano(t, midi, vel = 0.45, dur = 2.8, pan = 0, wet = 0.4) {
    const f = mtof(midi);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 0.3;
    filt.frequency.setValueAtTime(Math.min(5600, f * 9 + 900), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(420, f * 2.8), t + Math.min(1.5, dur * 0.7));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vel * 0.7), t + 0.013);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel * 0.23), t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filt.connect(g);
    route(g, musicBus, pan, wet);
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = f;
    o1.detune.value = -2;
    const g1 = ctx.createGain();
    g1.gain.value = 1;
    o1.connect(g1);
    g1.connect(filt);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.003;
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;
    o2.connect(g2);
    g2.connect(filt);
    const o3 = ctx.createOscillator();
    o3.type = 'sine';
    o3.frequency.value = f * 4.01;
    const g3 = ctx.createGain();
    g3.gain.value = 0.07;
    o3.connect(g3);
    g3.connect(filt);
    [o1, o2, o3].forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
    noise(t, 0.045, { type: 'bandpass', f0: Math.min(2400, f * 4.2), f1: Math.max(280, f * 1.4), q: 0.9, gain: vel * 0.055, pan, wet: 0.1, bus: musicBus });
  }

  function pad(t, midis, dur, { gain = 0.06, cutoff = 1200, attack = 0.8, release = 1.3, pan = 0, wet = 0.45 } = {}) {
    const a = Math.min(attack, dur * 0.4);
    const r = Math.min(release, dur * 0.45);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 112;
    hp.Q.value = 0.5;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cutoff;
    filt.Q.value = 0.45;
    const env = ctx.createGain();
    const peak = Math.max(0.0003, gain * 0.94);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(peak, t + Math.max(0.05, a));
    env.gain.setValueAtTime(peak, Math.max(t + a + 0.01, t + dur - r));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    hp.connect(filt);
    filt.connect(env);
    route(env, musicBus, pan, wet);
    midis.forEach((midi, i) => {
      const f = mtof(midi);
      [
        { type: 'sawtooth', detune: -5, g: 0.18 },
        { type: 'triangle', detune: 5, g: 0.46 },
        { type: 'triangle', detune: 0, g: 0.115, oct: 2 },
      ].forEach((v) => {
        const o = ctx.createOscillator();
        o.type = v.type;
        o.frequency.value = f * (v.oct || 1);
        o.detune.value = v.detune;
        const og = ctx.createGain();
        og.gain.value = v.g * (1 - i * 0.055);
        o.connect(og);
        og.connect(hp);
        o.start(t);
        o.stop(t + dur + 0.06);
      });
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11 + (midis.length % 3) * 0.017;
    const lg = ctx.createGain();
    lg.gain.value = cutoff * 0.16;
    lfo.connect(lg);
    lg.connect(filt.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.06);
  }

  function pluck(t, midi, vel = 0.1, dur = 0.65, pan = 0, wet = 0.28) {
    const f = mtof(midi);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(4200, f * 5.5 + 500), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(500, f * 1.8), t + dur);
    filt.Q.value = 0.5;
    const g = ctx.createGain();
    const peak = Math.max(0.0003, vel * 0.95);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filt.connect(g);
    route(g, musicBus, pan, wet);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = f;
    const g1 = ctx.createGain();
    g1.gain.value = 0.8;
    o1.connect(g1);
    g1.connect(filt);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(1, t);
    env2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.5);
    g2.gain.value = 0.4;
    o2.connect(g2);
    g2.connect(env2);
    env2.connect(filt);
    [o1, o2].forEach((o) => { o.start(t); o.stop(t + dur + 0.03); });
  }

  function bell(t, midi, { vel = 0.1, dur = 2.0, pan = 0, wet = 0.45, bus = musicBus } = {}) {
    const f = mtof(midi);
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = f * 3.007;
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(Math.min(1900, f * 1.75), t);
    modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + Math.min(0.45, dur * 0.4));
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    const g = ctx.createGain();
    const peak = Math.max(0.0003, vel * 0.78);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    carrier.connect(g);
    route(g, bus, pan, wet);
    const partial = ctx.createOscillator();
    partial.type = 'sine';
    partial.frequency.value = f * 2.004;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.0001, t);
    pg.gain.exponentialRampToValueAtTime(peak * 0.3, t + 0.012);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.62);
    partial.connect(pg);
    route(pg, bus, -pan * 0.5, wet * 0.8);
    [carrier, mod, partial].forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
  }

  function cello(t, midi, dur, vel = 0.12, pan = 0) {
    const f = mtof(midi);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = Math.min(900, Math.max(420, f * 5.4));
    filt.Q.value = 0.5;
    const g = ctx.createGain();
    const peak = Math.max(0.0003, vel);
    const a = Math.min(0.34, dur * 0.35);
    const r = Math.min(0.75, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak * 0.86, Math.max(t + a + 0.01, t + dur - r));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filt.connect(g);
    route(g, musicBus, pan, 0.42);
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = f;
    o1.detune.value = -5;
    const g1 = ctx.createGain();
    g1.gain.value = 0.2;
    o1.connect(g1);
    g1.connect(filt);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f;
    o2.detune.value = 4;
    const g2 = ctx.createGain();
    g2.gain.value = 0.55;
    o2.connect(g2);
    g2.connect(filt);
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.7;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(5.5, t + Math.min(0.8, dur * 0.4));
    vib.connect(vg);
    vg.connect(o1.detune);
    vg.connect(o2.detune);
    [o1, o2, vib].forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
  }

  /* ---------------------------------------------------------------- */
  /* The score, in six short movements                                 */
  /* ---------------------------------------------------------------- */

  function secCover(dur) {
    const t = now();
    const len = Math.max(dur, 5.6);
    pad(t, [50, 57, 62, 66, 64], len, { gain: 0.08, cutoff: 1450, attack: 1.4, release: 1.7, wet: 0.5 });
    bass(t + 0.2, 38, 5.2, 0.16);
    [[0.55, 62, 0.5], [1.3, 69, 0.4], [2.0, 66, 0.4], [2.65, 64, 0.38], [3.3, 62, 0.4], [3.95, 69, 0.36], [4.6, 74, 0.42]]
      .forEach(([o, m, v], i) => piano(t + o, m, v, 3.3, (i % 3 - 1) * 0.08, 0.4));
    bell(t + 2.75, 83, { vel: 0.06, dur: 2.8, pan: 0.25, wet: 0.6 });
    bell(t + 4.5, 81, { vel: 0.05, dur: 2.4, pan: -0.2, wet: 0.6 });
    noise(t, 4.8, { type: 'bandpass', f0: 420, f1: 920, q: 0.55, gain: 0.02, wet: 0.35, bus: musicBus, swell: true });
  }

  function secDesk(dur) {
    const t = now();
    const len = Math.max(dur, 5.2);
    pad(t, [50, 57, 61, 64, 66], 2.95, { gain: 0.064, cutoff: 1350, attack: 0.7, release: 1.0, wet: 0.42 });
    pad(t + 2.65, [47, 54, 57, 61, 62], Math.max(2.6, len - 2.55), { gain: 0.064, cutoff: 1300, attack: 0.7, release: 1.2, wet: 0.42 });
    bass(t + 0.1, 38, 2.6, 0.18);
    bass(t + 2.7, 35, 2.55, 0.17);
    const arp = [62, 69, 66, 73, 69, 74, 66, 73, 59, 66, 62, 71, 66, 69, 62, 66];
    arp.forEach((m, i) => {
      const at = t + 0.14 + i * 0.3125;
      if (at < t + len - 0.2) pluck(at, m, 0.092, 0.68, i % 2 ? 0.22 : -0.22, 0.3);
    });
    [0, 2, 4, 6].forEach((n) => thump(t + 0.14 + n * 1.25, { vel: 0.05, f0: 82, f1: 48, dur: 0.26 }));
    [[0.65, 69, 0.4], [1.45, 71, 0.34], [2.7, 66, 0.38], [3.5, 64, 0.34], [4.35, 62, 0.36]]
      .forEach(([o, m, v], i) => piano(t + o, m, v, 2.8, i % 2 ? 0.08 : -0.08, 0.4));
    bell(t + 4.15, 86, { vel: 0.05, dur: 2.8, pan: 0.22, wet: 0.62 });
  }

  function secWork(dur) {
    const t = now();
    const len = Math.max(dur, 12);
    const chords = [
      { bass: 38, pad: [50, 57, 62, 64, 66], arp: [62, 69, 66, 74, 69, 73, 66, 69] },
      { bass: 35, pad: [47, 54, 57, 62, 64], arp: [59, 66, 62, 71, 66, 69, 62, 66] },
      { bass: 43, pad: [43, 50, 55, 59, 62, 66], arp: [55, 62, 59, 66, 62, 67, 59, 62] },
      { bass: 45, pad: [45, 52, 57, 61, 64], arp: [57, 64, 61, 69, 64, 73, 61, 64] },
    ];
    const bar = 3.0;
    for (let k = 0; k * bar < len - 0.5; k += 1) {
      const ch = chords[k % chords.length];
      const bt = t + k * bar;
      const d = Math.min(bar + 0.45, len - k * bar);
      const end = t + len - 0.2;
      pad(bt, ch.pad, d, { gain: 0.052, cutoff: 1200, attack: 0.65, release: 1.05, wet: 0.36 });
      bass(bt, ch.bass, Math.min(bar * 0.86, d), 0.165);
      for (let j = 0; j < 8; j += 1) {
        const nt = bt + j * (bar / 8);
        if (nt > end) break;
        pluck(nt, ch.arp[j], 0.086, 0.58, j % 2 ? 0.22 : -0.22, 0.3);
        if (j % 2 === 0) thump(nt, { vel: 0.048, f0: 84, f1: 48, dur: 0.22 });
        else noise(nt, 0.13, { type: 'highpass', f0: 3400, q: 0.6, gain: 0.012, pan: 0.16, wet: 0.1, bus: musicBus });
      }
      if (bt + 0.7 < end) piano(bt + 0.7, ch.arp[3] + 12, 0.24, 2.2, 0.1, 0.36);
      if (bt + 2.05 < end) piano(bt + 2.05, ch.arp[1] + 12, 0.2, 2.0, -0.1, 0.36);
    }
  }

  function secProof(dur) {
    const t = now();
    const len = Math.max(dur, 10.2);
    const chords = [
      { bass: 43, pad: [43, 50, 55, 59, 62, 66], arp: [55, 62, 66, 71, 74, 71, 66, 62] },
      { bass: 42, pad: [42, 50, 57, 62, 64, 66], arp: [54, 62, 66, 69, 74, 69, 66, 62] },
      { bass: 40, pad: [40, 47, 55, 62, 64, 66], arp: [52, 59, 64, 67, 71, 67, 64, 59] },
      { bass: 45, pad: [45, 52, 57, 62, 64, 67], arp: [57, 64, 67, 69, 74, 69, 67, 64] },
    ];
    const bar = 2.72;
    piano(t + 0.1, 38, 0.46, 3.6, 0, 0.42);
    bell(t + 0.48, 86, { vel: 0.055, dur: 3.2, pan: -0.2, wet: 0.65 });
    for (let k = 0; k * bar < len - 0.5; k += 1) {
      const ch = chords[k % chords.length];
      const bt = t + k * bar;
      const d = Math.min(bar + 0.5, len - k * bar);
      const end = t + len - 0.2;
      pad(bt, ch.pad, d, { gain: 0.07, cutoff: 1750, attack: 0.55, release: 1.25, wet: 0.46 });
      bass(bt, ch.bass, Math.min(bar * 0.9, d), 0.175);
      for (let j = 0; j < 8; j += 1) {
        const nt = bt + 0.02 + j * (bar / 8);
        if (nt > end) break;
        const lift = (j === 0 || j === 4) ? 12 : 0;
        pluck(nt, ch.arp[j] + lift, 0.098, 0.82, Math.sin(j * 1.7) * 0.28, 0.4);
      }
      if (bt + 0.95 < end) piano(bt + 0.95, ch.arp[2] + 12, 0.32, 2.5, -0.08, 0.42);
      if (bt + 1.98 < end) piano(bt + 1.98, ch.arp[4], 0.26, 2.3, 0.1, 0.42);
      if ((k === 0 || k === 2) && bt + 1.35 < t + len) bell(bt + 1.35, ch.arp[5] + 12, { vel: 0.05, dur: 2.6, pan: 0.3, wet: 0.62 });
    }
  }

  function secHandover(dur) {
    const t = now();
    const len = Math.max(dur, 8.8);
    const chords = [
      { bass: 35, pad: [47, 54, 57, 62, 64], arp: [66, 69, 71, 74, 71, 69, 66, 62] },
      { bass: 43, pad: [43, 50, 54, 59, 62, 66], arp: [62, 67, 71, 74, 71, 67, 62, 59] },
      { bass: 38, pad: [38, 50, 57, 62, 64, 66], arp: [62, 66, 69, 74, 69, 66, 64, 62] },
      { bass: 45, pad: [45, 52, 57, 59, 64, 66], arp: [64, 69, 71, 76, 71, 69, 66, 64] },
    ];
    const bar = 2.22;
    for (let k = 0; k * bar < len - 0.5; k += 1) {
      const ch = chords[k % chords.length];
      const bt = t + k * bar;
      const d = Math.min(bar + 0.5, len - k * bar);
      const end = t + len - 0.2;
      pad(bt, ch.pad, d, { gain: 0.06, cutoff: 1280, attack: 0.6, release: 1.2, wet: 0.42 });
      bass(bt, ch.bass, Math.min(bar * 0.9, d), 0.16);
      for (let j = 0; j < 8; j += 1) {
        const nt = bt + j * (bar / 8);
        if (nt > end) break;
        if (j % 2 === 0 || j === 5) pluck(nt, ch.arp[j], 0.062, 0.72, j % 2 ? 0.2 : -0.2, 0.34);
      }
      if (bt + 0.3 < end) piano(bt + 0.3, ch.arp[1], 0.25, 2.5, -0.06, 0.4);
      if (bt + 1.38 < end) piano(bt + 1.38, ch.arp[3], 0.21, 2.3, 0.08, 0.4);
      if (k % 2 === 0) bell(bt + 1.72, ch.arp[4] + 12, { vel: 0.04, dur: 2.6, pan: 0.28, wet: 0.62 });
    }
  }

  function secOwner(dur) {
    const t = now();
    const len = Math.max(dur, 9.8);
    const chords = [
      { bass: 35, pad: [35, 47, 54, 59, 62], cello: [59, 54], mel: [59, 62, 66] },
      { bass: 43, pad: [43, 50, 54, 59, 62, 66], cello: [59, 55], mel: [59, 62, 67] },
      { bass: 40, pad: [40, 47, 52, 55, 62, 66], cello: [59, 52], mel: [59, 64, 67] },
      { bass: 42, pad: [42, 49, 54, 57, 61, 64], cello: [57, 54], mel: [61, 64, 69] },
    ];
    const bar = 2.5;
    piano(t + 0.14, 35, 0.42, 4.2, 0, 0.46);
    piano(t + 0.44, 47, 0.32, 4.0, -0.1, 0.46);
    bell(t + 0.58, 59, { vel: 0.055, dur: 3.6, pan: 0.15, wet: 0.7 });
    for (let k = 0; k * bar < len - 0.5; k += 1) {
      const ch = chords[k % chords.length];
      const bt = t + k * bar;
      const d = Math.min(bar + 0.65, len - k * bar);
      const end = t + len - 0.15;
      pad(bt, ch.pad, d, { gain: 0.08, cutoff: 940, attack: 1.0, release: 1.4, wet: 0.45 });
      bass(bt, ch.bass, Math.min(bar, d), 0.19);
      ch.cello.forEach((m, i) => {
        const at = bt + (i === 0 ? 0.12 : 1.24);
        if (at < end) cello(at, m, Math.min(i === 0 ? 1.55 : 1.7, end - at + 0.25), i === 0 ? 0.14 : 0.105, i === 0 ? -0.15 : 0.12);
      });
      thump(bt + 0.15, { vel: 0.07, f0: 68, f1: 40, dur: 0.5 });
      thump(bt + bar / 2, { vel: 0.04, f0: 62, f1: 38, dur: 0.45 });
      [[0.52, ch.mel[0], 0.28], [1.5, ch.mel[1], 0.24], [2.12, ch.mel[2], 0.2]].forEach(([o, m, v], i) => {
        if (bt + o < end) piano(bt + o, m, v, 2.7, i % 2 ? 0.08 : -0.06, 0.42);
      });
    }
  }

  function secResolve(dur) {
    const t = now();
    const len = Math.max(dur, 6.2);
    pad(t, [38, 45, 50, 54, 57, 62, 64], len, { gain: 0.082, cutoff: 1550, attack: 1.0, release: 3.1, wet: 0.52 });
    bass(t + 0.05, 38, len - 0.5, 0.19);
    [[0.35, 62, 0.4], [1.05, 69, 0.33], [1.65, 66, 0.33], [2.25, 76, 0.34], [2.95, 74, 0.3], [3.65, 78, 0.26], [4.45, 74, 0.28], [5.2, 69, 0.22], [5.9, 62, 0.22]]
      .forEach(([o, m, v], i) => piano(t + o, m, v, 3.1, i % 2 ? 0.1 : -0.1, 0.44));
    bell(t + 2.25, 86, { vel: 0.055, dur: 3.4, pan: 0.2, wet: 0.68 });
    cello(t + 0.2, 50, 4.5, 0.075, -0.15);
    cello(t + 0.9, 45, 4.1, 0.065, 0.15);
  }

  const sections = {
    cover: secCover, desk: secDesk, work: secWork, proof: secProof,
    handover: secHandover, owner: secOwner, resolve: secResolve,
  };

  function section(name, duration = 6) {
    if (!ctx || ended) return;
    const fn = sections[name];
    if (!fn) return;
    try { fn(duration); } catch (err) { /* the film must keep going even if one cue fails */ }
  }

  /* ---------------------------------------------------------------- */
  /* Small cues                                                        */
  /* ---------------------------------------------------------------- */

  function click() {
    if (!ctx) return;
    const t = now();
    thump(t, { vel: 0.115, f0: 420, f1: 170, dur: 0.065, bus: sfxBus, wet: 0.14 });
    noise(t, 0.04, { type: 'bandpass', f0: 2300, f1: 900, q: 0.9, gain: 0.055, wet: 0.16 });
  }

  function key() {
    if (!ctx) return;
    keyTick += 1;
    const t = now();
    const pitch = 1560 + (keyTick % 5) * 170;
    noise(t, 0.028, { type: 'bandpass', f0: pitch, f1: pitch * 0.72, q: 1.3, gain: 0.022, pan: ((keyTick % 3) - 1) * 0.15, wet: 0.1 });
  }

  function match(level = 1) {
    if (!ctx) return;
    const t = now() + 0.01;
    const sets = {
      1: [74, 78, 81],
      2: [76, 81, 85],
      3: [74, 78, 81, 86],
    };
    const notes = sets[level] || sets[1];
    notes.forEach((m, i) => {
      bell(t + i * 0.075, m, { vel: 0.155, dur: 1.9, pan: i % 2 ? 0.24 : -0.24, wet: 0.5, bus: sfxBus });
    });
    thump(t, { vel: 0.1, f0: 190, f1: 92, dur: 0.22, bus: sfxBus, wet: 0.15 });
    if (level >= 3) {
      noise(t + 0.04, 1.5, { type: 'highpass', f0: 4200, q: 0.5, gain: 0.032, wet: 0.6, swell: true });
      bell(t + 0.33, 93, { vel: 0.06, dur: 3.2, pan: 0.05, wet: 0.65, bus: sfxBus });
    }
  }

  function accept() {
    if (!ctx) return;
    const t = now() + 0.01;
    [78, 81, 85].forEach((m, i) => {
      bell(t + i * 0.065, m, { vel: 0.13, dur: 1.7, pan: i % 2 ? 0.2 : -0.2, wet: 0.48, bus: sfxBus });
    });
    thump(t, { vel: 0.08, f0: 180, f1: 95, dur: 0.2, bus: sfxBus, wet: 0.14 });
  }

  function navigate() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.44, { type: 'bandpass', f0: 520, f1: 1900, q: 0.7, gain: 0.042, wet: 0.4, swell: true });
    thump(t + 0.1, { vel: 0.065, f0: 160, f1: 72, dur: 0.25, bus: sfxBus, wet: 0.12 });
  }

  function drawer() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.36, { type: 'bandpass', f0: 1700, f1: 520, q: 0.8, gain: 0.045, wet: 0.3, swell: true });
    thump(t + 0.21, { vel: 0.07, f0: 220, f1: 95, dur: 0.2, bus: sfxBus, wet: 0.12 });
  }

  function scroll() {
    if (!ctx) return;
    noise(now(), 0.95, { type: 'bandpass', f0: 620, f1: 1450, q: 0.6, gain: 0.026, wet: 0.3, swell: true });
  }

  function revealOwner() {
    if (!ctx) return;
    const t = now();
    piano(t, 35, 0.44, 4.8, 0, 0.5);
    piano(t + 0.26, 47, 0.34, 4.5, -0.08, 0.5);
    bell(t + 0.36, 59, { vel: 0.07, dur: 3.8, pan: 0.12, wet: 0.7, bus: sfxBus });
    thump(t, { vel: 0.15, f0: 90, f1: 36, dur: 0.95, bus: sfxBus, wet: 0.22 });
    noise(t, 2.7, { type: 'lowpass', f0: 240, f1: 420, q: 0.5, gain: 0.04, wet: 0.45, swell: true });
  }

  function finish() {
    if (!ctx || !master) return;
    ended = true;
    const t = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
      master.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
    } catch (err) { /* noop */ }
  }

  function stop() {
    if (!ctx) return;
    try { ctx.close(); } catch (err) { /* noop */ }
    ctx = null;
  }

  function unlock() {
    if (ctx && ctx.state !== 'running') resume();
  }

  async function start() {
    if (!ensure()) return false;
    const ok = await resume();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    const retry = window.setInterval(() => {
      if (!ctx || ctx.state === 'running') { window.clearInterval(retry); return; }
      resume();
    }, 350);
    return ok;
  }

  return {
    start, section, click, key, match, accept, navigate, drawer, scroll, revealOwner, finish, stop,
    get running() { return !!(ctx && ctx.state === 'running'); },
    get context() { return ctx; },
  };
}
