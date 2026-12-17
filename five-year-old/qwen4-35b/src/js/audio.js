'use strict';
(function () {
  const G = window.G;
  const A = (G.audio = {});

  let ctx = null;
  let master = null;
  let comp = null;
  let wet = null;
  let conv = null;
  let noiseBuf = null;
  let started = false;
  let voices = 0;
  const MAX_VOICES = 24;
  let lastSoundAt = 0;

  A.ready = function () { return !!ctx && ctx.state === 'running'; };

  A.init = function () {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) { return; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    master = ctx.createGain();
    master.gain.value = G.volume * 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);

    conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.8);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      }
    }
    conv.buffer = buf;
    wet = ctx.createGain();
    wet.gain.value = 0.32;
    wet.connect(conv);
    conv.connect(master);

    const nlen = Math.floor(ctx.sampleRate * 1);
    noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;

    started = true;
  };

  A.resume = function () {
    if (!ctx) A.init();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
  };

  A.setVolume = function (v) {
    G.volume = v;
    if (master) master.gain.setTargetAtTime(v * 0.9, ctx.currentTime, 0.05);
  };

  function canPlay(minGap) {
    if (!ctx || ctx.state !== 'running' || !G.soundOn || G.simulating) return false;
    if (voices >= MAX_VOICES) return false;
    const now = ctx.currentTime;
    if (now - lastSoundAt < (minGap || 0.012)) return false;
    lastSoundAt = now;
    return true;
  }

  function track(node, dur) {
    voices++;
    node.onended = function () { voices = Math.max(0, voices - 1); };
    if (dur) setTimeout(function () {}, dur);
  }

  function out(gainNode, sendWet) {
    gainNode.connect(master);
    if (sendWet && wet) gainNode.connect(wet);
  }

  function tone(opts) {
    if (!canPlay(opts.gap)) return;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const o = ctx.createOscillator();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(opts.f0, t0);
    if (opts.f1 !== undefined) {
      if (opts.lin) o.frequency.linearRampToValueAtTime(opts.f1, t0 + opts.dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t0 + opts.dur);
    }
    const g = ctx.createGain();
    const vol = (opts.vol === undefined ? 0.2 : opts.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    o.connect(g);
    out(g, opts.wet !== false);
    o.start(t0);
    o.stop(t0 + opts.dur + 0.05);
    track(o, opts.dur);
    if (opts.detune) {
      const o2 = ctx.createOscillator();
      o2.type = o.type;
      o2.frequency.setValueAtTime(opts.f0 * 1.003, t0);
      if (opts.f1 !== undefined) o2.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1 * 1.003), t0 + opts.dur);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.exponentialRampToValueAtTime(vol * 0.5, t0 + (opts.attack || 0.008));
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
      o2.connect(g2);
      out(g2, opts.wet !== false);
      o2.start(t0);
      o2.stop(t0 + opts.dur + 0.05);
      track(o2, opts.dur);
    }
  }

  function noise(opts) {
    if (!canPlay(opts.gap)) return;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.filter || 'bandpass';
    f.frequency.setValueAtTime(opts.f0, t0);
    if (opts.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.f1), t0 + opts.dur);
    f.Q.value = opts.q === undefined ? 1 : opts.q;
    const g = ctx.createGain();
    const vol = (opts.vol === undefined ? 0.2 : opts.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    src.connect(f);
    f.connect(g);
    out(g, opts.wet !== false);
    src.start(t0);
    src.stop(t0 + opts.dur + 0.05);
    track(src, opts.dur);
  }

  const PENTA = [0, 2, 4, 7, 9];
  function noteFreq(deg, oct) {
    const semi = PENTA[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5);
    return 261.63 * Math.pow(2, (semi + 12 * (oct || 0)) / 12);
  }

  A.chime = function (deg, oct, vol) {
    const f = noteFreq(deg, oct || 1);
    tone({ type: 'sine', f0: f, dur: 1.1, vol: vol === undefined ? 0.16 : vol, attack: 0.005 });
    tone({ type: 'triangle', f0: f * 2, dur: 0.7, vol: (vol === undefined ? 0.16 : vol) * 0.4, attack: 0.005 });
    tone({ type: 'sine', f0: f * 3.01, dur: 0.4, vol: (vol === undefined ? 0.16 : vol) * 0.18, attack: 0.004 });
  };

  A.gliss = function (up) {
    if (!canPlay(0.02)) return;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const deg = (up ? i : n - 1 - i) + (up ? 5 : 7);
      tone({
        type: 'sine', f0: noteFreq(deg, 1), dur: 0.5, vol: 0.12,
        delay: i * 0.055, attack: 0.004,
      });
    }
  };

  A.pop = function (pitch) {
    const p = pitch || 1;
    tone({ type: 'sine', f0: 620 * p, f1: 180 * p, dur: 0.13, vol: 0.3, attack: 0.002, gap: 0.008 });
    noise({ filter: 'highpass', f0: 2500, dur: 0.06, vol: 0.12, attack: 0.001, gap: 0.008 });
  };

  A.bloop = function () {
    tone({ type: 'sine', f0: 300, f1: 620, dur: 0.16, vol: 0.14, attack: 0.01 });
  };

  A.sparkleSound = function (hue) {
    if (!canPlay(0.03)) return;
    const base = 4 + Math.floor(((hue || 0) / 60) % 5);
    for (let i = 0; i < 3; i++) {
      tone({
        type: 'sine', f0: noteFreq(base + i * 2, 2), dur: 0.45, vol: 0.07,
        delay: i * 0.045, attack: 0.003,
      });
    }
  };

  A.bloom = function () {
    tone({ type: 'triangle', f0: 240, f1: 480, dur: 0.22, vol: 0.16, attack: 0.012 });
    noise({ filter: 'bandpass', f0: 1800, f1: 3200, q: 2, dur: 0.18, vol: 0.05, attack: 0.02, delay: 0.03 });
  };

  A.puff = function () {
    noise({ filter: 'lowpass', f0: 1400, f1: 300, dur: 0.35, vol: 0.22, attack: 0.02 });
    tone({ type: 'sine', f0: 180, f1: 90, dur: 0.3, vol: 0.1, attack: 0.02 });
  };

  A.splash = function () {
    noise({ filter: 'bandpass', f0: 900, f1: 2400, q: 0.8, dur: 0.3, vol: 0.24, attack: 0.008 });
    for (let i = 0; i < 4; i++) {
      tone({ type: 'sine', f0: 500 + Math.random() * 700, f1: 200, dur: 0.12, vol: 0.06, delay: 0.05 + i * 0.05, attack: 0.003 });
    }
  };

  A.giggle = function () {
    if (!canPlay(0.05)) return;
    const n = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const f = 700 + i * 130 + Math.random() * 80;
      tone({ type: 'triangle', f0: f, f1: f * 1.25, dur: 0.09, vol: 0.11, delay: i * 0.085, attack: 0.006 });
    }
  };

  A.neigh = function () {
    if (!canPlay(0.1)) return;
    tone({ type: 'sawtooth', f0: 880, f1: 660, dur: 0.28, vol: 0.07, attack: 0.02 });
    tone({ type: 'sine', f0: 1320, f1: 990, dur: 0.3, vol: 0.09, attack: 0.02 });
    noise({ filter: 'bandpass', f0: 2000, q: 3, dur: 0.25, vol: 0.04, attack: 0.02 });
  };

  A.fart = function (kind) {
    if (!canPlay(0.06)) return;
    const kinds = kind === undefined ? Math.floor(Math.random() * 5) : kind;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    const lfoG = ctx.createGain();
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 6;
    const g = ctx.createGain();
    let dur, base, wob, wobDepth, vol;
    if (kinds === 0) { dur = 0.5; base = 110; wob = 26; wobDepth = 55; vol = 0.5; }
    else if (kinds === 1) { dur = 0.22; base = 220; wob = 40; wobDepth = 120; vol = 0.4; }
    else if (kinds === 2) { dur = 0.9; base = 70; wob = 14; wobDepth = 30; vol = 0.55; }
    else if (kinds === 3) { dur = 0.6; base = 150; wob = 60; wobDepth = 90; vol = 0.42; }
    else { dur = 0.35; base = 95; wob = 30; wobDepth = 45; vol = 0.5; }
    if (kinds === 4) {
      const bursts = 5;
      for (let i = 0; i < bursts; i++) {
        const bt = t0 + i * (dur / bursts);
        const bo = ctx.createOscillator();
        bo.type = 'square';
        bo.frequency.setValueAtTime(base * (1 + Math.random() * 0.4), bt);
        bo.frequency.exponentialRampToValueAtTime(base * 0.6, bt + dur / bursts * 0.9);
        const bf = ctx.createBiquadFilter();
        bf.type = 'lowpass'; bf.frequency.value = 900; bf.Q.value = 4;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.0001, bt);
        bg.gain.exponentialRampToValueAtTime(vol * 0.8, bt + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.0001, bt + dur / bursts * 0.85);
        bo.connect(bf); bf.connect(bg); out(bg, true);
        bo.start(bt); bo.stop(bt + dur / bursts);
        track(bo, dur);
      }
      noise({ filter: 'lowpass', f0: 500, f1: 150, dur: dur, vol: 0.1, attack: 0.01 });
      return;
    }
    o.frequency.setValueAtTime(base, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, base * 0.55), t0 + dur);
    lfo.frequency.value = wob;
    lfoG.gain.value = wobDepth;
    f.frequency.setValueAtTime(1200, t0);
    f.frequency.exponentialRampToValueAtTime(300, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.setValueAtTime(vol, t0 + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(f); f.connect(g); out(g, true);
    o.start(t0); o.stop(t0 + dur + 0.05);
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    track(o, dur);
    noise({ filter: 'lowpass', f0: 700, f1: 200, dur: dur * 0.9, vol: 0.12, attack: 0.015 });
    if (kinds === 2) {
      tone({ type: 'sine', f0: 55, f1: 40, dur: 1.0, vol: 0.2, attack: 0.05 });
    }
  };

  A.twinkle = function () {
    if (!canPlay(0.04)) return;
    const f = 1200 + Math.random() * 1400;
    tone({ type: 'sine', f0: f, f1: f * 1.5, dur: 0.5, vol: 0.06, attack: 0.005 });
  };

  let musicTimer = 0;
  let musicDeg = 7;
  A.music = function (dt, night) {
    if (!ctx || ctx.state !== 'running' || !G.soundOn) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    const slow = night ? 1.6 : 1;
    musicTimer = (0.55 + Math.random() * 0.75) * slow;
    if (Math.random() < (night ? 0.3 : 0.18)) return;
    musicDeg += G.randInt(-2, 2);
    musicDeg = G.clamp(musicDeg, 3, 14);
    const f = noteFreq(musicDeg, night ? 0 : 1);
    const vol = night ? 0.05 : 0.075;
    tone({ type: 'sine', f0: f, dur: night ? 2.2 : 1.4, vol: vol, attack: night ? 0.25 : 0.06 });
    tone({ type: 'triangle', f0: f * 2.001, dur: night ? 1.6 : 1.0, vol: vol * 0.3, attack: night ? 0.3 : 0.08 });
    if (Math.random() < 0.4) {
      tone({ type: 'sine', f0: noteFreq(musicDeg - 5, night ? -1 : 0), dur: 2.5, vol: vol * 0.7, attack: 0.4, delay: 0.1 });
    }
  };

  A.lullabyNote = function (i) {
    if (!ctx || ctx.state !== 'running' || !G.soundOn) return;
    const mel = [7, 9, 12, 9, 7, 5, 7, 2, 5, 7, 9, 7, 5, 2, 0];
    const f = noteFreq(mel[i % mel.length], 0);
    tone({ type: 'sine', f0: f, dur: 1.8, vol: 0.09, attack: 0.3 });
    tone({ type: 'triangle', f0: f * 2, dur: 1.2, vol: 0.025, attack: 0.35 });
  };

  A.celebrate = function () {
    if (!canPlay(0.05)) return;
    const seq = [5, 7, 9, 10, 12];
    for (let i = 0; i < seq.length; i++) {
      tone({ type: 'triangle', f0: noteFreq(seq[i], 1), dur: 0.8, vol: 0.13, delay: i * 0.09, attack: 0.01 });
      tone({ type: 'sine', f0: noteFreq(seq[i], 2), dur: 0.6, vol: 0.06, delay: i * 0.09, attack: 0.01 });
    }
    noise({ filter: 'highpass', f0: 3000, dur: 0.6, vol: 0.05, attack: 0.05, delay: 0.2 });
  };

  A.boing = function () {
    tone({ type: 'sine', f0: 150, f1: 420, dur: 0.25, vol: 0.2, attack: 0.005 });
    tone({ type: 'sine', f0: 420, f1: 180, dur: 0.2, vol: 0.1, attack: 0.01, delay: 0.18 });
  };
})();