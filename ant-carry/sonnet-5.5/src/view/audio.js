// All sound is made here from noise and oscillators, driven by what the
// simulation is doing: feet, the load scraping, knocks on walls, a note each
// time an ant takes hold, a creak while the crowd strains, and a chime per slit.

const LOUD = 1.7;
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77];

export function createAudio() {
  let ctx = null;
  let master, noise, scrapeGain, scrapeFilter, creakGain, creakOsc, padGain, rustleGain;
  let enabled = true;
  let clickBuf;
  let nextClick = 0;
  let lastKnock = 0;
  let lastNote = 0;
  let padVoices = [];

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = enabled ? LOUD : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let brown = 0;
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < d.length; i++) {
      const w = rand();
      brown = (brown + 0.04 * w) / 1.04;
      d[i] = brown * 2.2 + w * 0.25;
    }
    clickBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.018), ctx.sampleRate);
    const k = clickBuf.getChannelData(0);
    for (let i = 0; i < k.length; i++) k[i] = rand() * Math.exp(-i / (ctx.sampleRate * 0.0022));

    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master);
      src.start(0, Math.abs(rand()));
      return [gain, filter];
    };
    [scrapeGain, scrapeFilter] = loop('bandpass', 900, 0.8);
    [rustleGain] = loop('highpass', 3800, 0.3);
    const [air] = loop('lowpass', 380, 0.3);
    air.gain.value = 0.028;

    creakOsc = ctx.createOscillator();
    creakOsc.type = 'sawtooth';
    creakOsc.frequency.value = 46;
    const creakFilter = ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.value = 420;
    creakFilter.Q.value = 7;
    creakGain = ctx.createGain();
    creakGain.gain.value = 0;
    creakOsc.connect(creakFilter).connect(creakGain).connect(master);
    creakOsc.start();

    // a quiet bed of held tones that shifts as the load gets further
    padGain = ctx.createGain();
    padGain.gain.value = 0;
    padGain.connect(master);
    padVoices = [146.83, 220.0, 293.66, 349.23].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 5;
      const g = ctx.createGain();
      g.gain.value = [0.5, 0.3, 0.14, 0.1][i];
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.031;
      const depth = ctx.createGain();
      depth.gain.value = g.gain.value * 0.5;
      lfo.connect(depth).connect(g.gain);
      o.connect(g).connect(padGain);
      o.start();
      lfo.start();
      return o;
    });
    padGain.gain.setTargetAtTime(0.065, ctx.currentTime, 2.5);
  }

  function ready() {
    return ctx && ctx.state === 'running' && enabled;
  }

  function pluck(freq, when, level, length, pan = 0, type = 'sine') {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0002, when + length);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(master);
    o.start(when);
    o.stop(when + length + 0.05);
  }

  return {
    start() {
      try {
        if (!ctx) build();
        if (ctx.state !== 'running') ctx.resume();
      } catch { /* no audio device */ }
    },
    get running() {
      return !!ctx && ctx.state === 'running';
    },
    get enabled() {
      return enabled;
    },
    setEnabled(on) {
      enabled = on;
      if (ctx) master.gain.setTargetAtTime(on ? LOUD : 0, ctx.currentTime, 0.05);
    },

    // Called once a frame.
    frame({ loadSpeed, strain, movingAnts, rate }) {
      if (!ready()) return;
      const t = ctx.currentTime;
      const fast = rate > 1 ? Math.min(1.6, 1 + Math.log2(rate) * 0.14) : 1;
      scrapeGain.gain.setTargetAtTime(Math.min(0.34, loadSpeed * 0.11), t, 0.08);
      scrapeFilter.frequency.setTargetAtTime((420 + loadSpeed * 330) * fast, t, 0.1);
      creakGain.gain.setTargetAtTime(Math.min(0.11, Math.max(0, strain - 0.25) * 0.14), t, 0.15);
      creakOsc.frequency.setTargetAtTime(38 + strain * 26 + Math.sin(t * 7.3) * 5, t, 0.05);
      rustleGain.gain.setTargetAtTime(rate > 0 ? Math.min(0.03, movingAnts * 0.0003) : 0, t, 0.2);
      // feet
      const perSecond = rate > 0 ? Math.min(46, movingAnts * 0.34) * fast : 0;
      if (perSecond > 0) {
        if (nextClick < t) nextClick = t;
        while (nextClick < t + 0.08) {
          const src = ctx.createBufferSource();
          src.buffer = clickBuf;
          src.playbackRate.value = 0.7 + Math.random() * 1.3;
          const g = ctx.createGain();
          g.gain.value = 0.022 + Math.random() * Math.random() * 0.13;
          const p = ctx.createStereoPanner();
          p.pan.value = Math.random() * 1.4 - 0.7;
          src.connect(g).connect(p).connect(master);
          src.start(nextClick);
          nextClick += -Math.log(1 - Math.random()) / perSecond;
        }
      }
    },

    knock(strength, pan) {
      if (!ready()) return;
      const t = ctx.currentTime;
      if (t - lastKnock < 0.09) return;
      lastKnock = t;
      const level = Math.min(0.5, 0.08 + strength * 0.16);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(150 + Math.random() * 40, t);
      o.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(level, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      o.connect(g).connect(p).connect(master);
      o.start(t);
      o.stop(t + 0.25);
      const src = ctx.createBufferSource();
      src.buffer = clickBuf;
      src.playbackRate.value = 0.28;
      const ng = ctx.createGain();
      ng.gain.value = level * 0.55;
      src.connect(ng).connect(p);
      src.start(t);
    },

    // an ant takes hold: a soft wooden note
    grab(index, pan) {
      if (!ready()) return;
      const t = ctx.currentTime;
      if (t - lastNote < 0.16) return;
      lastNote = t;
      const f = SCALE[index % SCALE.length];
      pluck(f, t, 0.035, 0.5, pan);
      pluck(f * 3.01, t, 0.008, 0.16, pan);
    },

    slit(n) {
      if (!ready()) return;
      const t = ctx.currentTime;
      const notes = n === 1 ? [587.33, 739.99, 880.0] : [587.33, 739.99, 880.0, 1174.66, 1479.98];
      notes.forEach((f, i) => {
        pluck(f, t + i * 0.11, 0.17, 1.8, 0);
        pluck(f * 2, t + i * 0.11, 0.035, 0.9, 0);
      });
      // the bed turns major once the load is through everything
      const chord = n === 1 ? [164.81, 246.94, 329.63, 392.0] : [146.83, 220.0, 293.66, 369.99];
      padVoices.forEach((o, i) => o.frequency.setTargetAtTime(chord[i], t, 1.2));
      padGain.gain.setTargetAtTime(n === 2 ? 0.13 : 0.08, t, 0.8);
    },

    // the load has been brought home
    home() {
      if (!ready()) return;
      const t = ctx.currentTime;
      [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => pluck(f, t + i * 0.07, 0.12, 2.8, (i - 2.5) * 0.18));
      pluck(146.83, t, 0.2, 3.2, 0, 'triangle');
    },

    reset() {
      if (!ctx) return;
      const t = ctx.currentTime;
      [146.83, 220.0, 293.66, 349.23].forEach((f, i) => padVoices[i].frequency.setTargetAtTime(f, t, 0.6));
      padGain.gain.setTargetAtTime(0.065, t, 1);
    },
  };
}
