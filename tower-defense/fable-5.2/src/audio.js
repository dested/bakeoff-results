// Midnight Market — sound. Everything is synthesized with WebAudio: no samples, no network.
// window.TDAudio: init, setMuted, muted, setVolume, sfx, handle, handleAll, setIntensity, musicState, setPaused, setSpeed.
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;
  var AC = W.AudioContext || W.webkitAudioContext;

  var ctx = null, master = null, comp = null;
  var sfxDry = null, sfxWet = null, musBus = null, musLP = null, musDry = null, musWet = null, delayIn = null;
  var noiseBuf = null;
  var muted = false, volume = 0.9, paused = false;
  var MUS_GAIN = 0.21;               // music sits about 14 dB under the effects
  var MAX_VOICES = 24;
  var voices = [];                   // end times of sounding effects
  var last = {};                     // last trigger time per kind

  var BPM = 96, STEP = 60 / BPM / 4;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function running() { return !!ctx && ctx.state === 'running'; }
  function pan01(x) { if (x == null || x !== x) return 0; return clamp((x / 24 - 0.5) * 1.3, -0.65, 0.65); }

  // ------------------------------------------------------------------ graph
  function build() {
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = muted ? 0 : volume;
    comp.connect(master); master.connect(ctx.destination);

    // one shared feedback delay for space
    delayIn = ctx.createGain(); delayIn.gain.value = 1;
    var delay = ctx.createDelay(1.5); delay.delayTime.value = STEP * 3;
    var fbLP = ctx.createBiquadFilter(); fbLP.type = 'lowpass'; fbLP.frequency.value = 2600;
    var fb = ctx.createGain(); fb.gain.value = 0.34;
    var ret = ctx.createGain(); ret.gain.value = 0.7;
    delayIn.connect(delay); delay.connect(fbLP); fbLP.connect(fb); fb.connect(delay); fbLP.connect(ret); ret.connect(comp);

    sfxDry = ctx.createGain(); sfxDry.connect(comp);
    sfxWet = ctx.createGain(); sfxWet.connect(comp);
    var sSend = ctx.createGain(); sSend.gain.value = 0.3; sfxWet.connect(sSend); sSend.connect(delayIn);

    musBus = ctx.createGain(); musBus.gain.value = MUS_GAIN; musBus.connect(comp);
    musLP = ctx.createBiquadFilter(); musLP.type = 'lowpass'; musLP.frequency.value = 5600; musLP.Q.value = 0.5; musLP.connect(musBus);
    musDry = ctx.createGain(); musDry.connect(musLP);
    musWet = ctx.createGain(); musWet.connect(musLP);
    var mSend = ctx.createGain(); mSend.gain.value = 0.3 * MUS_GAIN; musWet.connect(mSend); mSend.connect(delayIn);

    var n = Math.floor(ctx.sampleRate * 2), d;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); d = noiseBuf.getChannelData(0);
    var s = 22222;
    for (var i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
  }

  function tryResume() {
    if (ctx && ctx.state !== 'running') { try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }

  function init() {
    if (ctx || !AC) return api;
    try { ctx = new AC({ latencyHint: 'interactive' }); }
    catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return api; } }
    try { build(); } catch (e3) { try { ctx.close(); } catch (e4) {} ctx = null; return api; }
    tryResume();
    try {
      setInterval(tryResume, 500);
      setInterval(scheduler, 50);
      ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'click'].forEach(function (n) {
        W.addEventListener(n, tryResume, true);
      });
      if (W.document) W.document.addEventListener('visibilitychange', tryResume);
    } catch (e5) {}
    return api;
  }

  // ------------------------------------------------------------------ voices
  function finish(src, lastNode) { src.onended = function () { try { lastNode.disconnect(); } catch (e) {} }; }
  function route(node, o, wetDefault) {
    var dest = o.dest || ((o.wet === undefined ? wetDefault : o.wet) ? sfxWet : sfxDry);
    if (o.pan && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); node.connect(p); node = p;
    }
    node.connect(dest);
    return node;
  }
  function env(g, t, a, h, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (h) g.gain.setValueAtTime(peak, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + d);
  }
  // o: f, f2, ft (pitch glide time), type, t, a, hold, d, g, det, lp, lp2, q, pan, wet, dest
  function tone(o) {
    var t = o.t || ctx.currentTime, a = o.a || 0.004, h = o.hold || 0, d = o.d || 0.15;
    var osc = ctx.createOscillator(), g = ctx.createGain(), node = g;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + (o.ft || (a + h + d)));
    if (o.det) osc.detune.value = o.det;
    env(g, t, a, h, d, o.g);
    osc.connect(g);
    if (o.lp) {
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || 0.7;
      f.frequency.setValueAtTime(o.lp, t);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + a + h + d);
      g.connect(f); node = f;
    }
    node = route(node, o, false);
    osc.start(t); osc.stop(t + a + h + d + 0.03);
    finish(osc, node);
  }
  // o: ft (filter type), f, f2, q, t, a, hold, d, g, pan, wet, dest
  function noise(o) {
    var t = o.t || ctx.currentTime, a = o.a || 0.003, h = o.hold || 0, d = o.d || 0.1;
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.ft || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + a + h + d);
    env(g, t, a, h, d, o.g);
    src.connect(f); f.connect(g);
    var node = route(g, o, false);
    src.start(t, Math.random() * 1.7); src.stop(t + a + h + d + 0.03);
    finish(src, node);
  }
  // soft plucked string / electric-piano-ish note
  function pluck(f, t, g, dur, dest, pan, bright) {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    var lp = ctx.createBiquadFilter(), gn = ctx.createGain();
    o1.type = 'triangle'; o2.type = 'sawtooth';
    o1.frequency.value = f; o2.frequency.value = f; o2.detune.value = 8; o1.detune.value = -3;
    g2.gain.value = 0.24; o2.connect(g2); g2.connect(lp); o1.connect(lp);
    lp.type = 'lowpass'; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(Math.min(9000, f * (bright || 6)), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(280, f * 1.15), t + Math.min(0.4, dur * 0.8));
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(g, t + 0.006);
    gn.gain.exponentialRampToValueAtTime(g * 0.32, t + dur * 0.3);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(gn);
    var node = route(gn, { dest: dest, pan: pan }, false);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
    finish(o1, node);
  }

  function gate(key, gap) {
    var t = ctx.currentTime;
    if (t - (last[key] === undefined ? -9 : last[key]) < gap) return false;
    last[key] = t; return true;
  }
  function voice(dur, priority) {
    var t = ctx.currentTime, w = 0;
    for (var i = 0; i < voices.length; i++) if (voices[i] > t) voices[w++] = voices[i];
    voices.length = w;
    if (!priority && w >= MAX_VOICES) return false;
    voices.push(t + dur);
    return true;
  }

  // ------------------------------------------------------------------ music
  var MINOR = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84];   // D minor pentatonic, two octaves
  var MAJOR = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];   // D major pentatonic for the dawn
  var PROG = {
    minor: [
      { root: 38, pad: [53, 57, 60, 64] },   // Dm9
      { root: 34, pad: [53, 57, 58, 62] },   // Bbmaj7
      { root: 43, pad: [58, 62, 65, 69] },   // Gm9
      { root: 33, pad: [52, 55, 60, 62] },   // Am7add11
    ],
    boss: [
      { root: 38, pad: [53, 57, 60, 64] },   // Dm9
      { root: 38, pad: [53, 56, 59, 62] },   // Ddim7
      { root: 34, pad: [53, 57, 58, 62] },   // Bbmaj7
      { root: 33, pad: [49, 52, 55, 58] },   // A7b9
    ],
    won: [
      { root: 38, pad: [54, 57, 61, 64] },   // Dmaj9
      { root: 43, pad: [54, 59, 62, 66] },   // Gmaj7
      { root: 35, pad: [54, 57, 62, 66] },   // Bm7
      { root: 45, pad: [55, 57, 61, 64] },   // A7
    ],
  };
  // [step, scale index, length in steps]
  var MEL = [
    [[0, 5, 3], [3, 4, 1], [4, 3, 2], [7, 5, 3], [10, 6, 2], [12, 5, 4]],
    [[0, 3, 4], [6, 1, 2], [8, 3, 2], [10, 5, 2], [11, 4, 1], [12, 3, 4]],
    [[0, 2, 3], [3, 3, 1], [4, 5, 4], [8, 4, 2], [10, 3, 2], [12, 2, 2], [14, 1, 2]],
    [[0, 3, 6], [8, 4, 2], [10, 3, 2], [12, 4, 1], [13, 5, 1], [14, 4, 2]],
    [[0, 5, 2], [2, 6, 2], [4, 8, 4], [8, 7, 1], [9, 6, 1], [10, 5, 2], [12, 3, 2], [14, 5, 2]],
    [[0, 6, 4], [4, 5, 2], [6, 3, 2], [8, 5, 6]],
    [[0, 7, 2], [2, 6, 2], [4, 5, 2], [6, 4, 2], [8, 5, 3], [11, 2, 1], [12, 3, 4]],
    [[0, 4, 3], [3, 3, 1], [4, 2, 2], [6, 3, 2], [8, 0, 8]],
  ];
  var FORM = [0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 2, 3, 0, 1, 6, 7];
  var MELS = MEL.map(function (bar) { var m = {}; bar.forEach(function (n) { m[n[0]] = n; }); return m; });
  var DEF_I = { build: 0.12, wave: 0.55, boss: 1, won: 0.5, lost: 0 };

  var mus = { state: 'build', intensity: 0.12, cur: 0.12, step: 0, bar: 0, next: 0 };

  function curScale() { return mus.state === 'won' ? MAJOR : MINOR; }

  function pad(notes, t, dur, g) {
    var lp = ctx.createBiquadFilter(), gn = ctx.createGain(), first = null;
    lp.type = 'lowpass'; lp.frequency.value = 1150; lp.Q.value = 0.4;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(g, t + 0.45);
    gn.gain.setValueAtTime(g, t + dur - 0.7);
    gn.gain.linearRampToValueAtTime(0.0001, t + dur);
    lp.connect(gn); gn.connect(musWet);
    for (var i = 0; i < notes.length; i++) {
      for (var k = 0; k < 2; k++) {
        var o = ctx.createOscillator();
        o.type = k ? 'sine' : 'triangle';
        o.frequency.value = mtof(notes[i]); o.detune.value = k ? 6 : -6;
        o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
        if (!first) first = o;
      }
    }
    finish(first, gn);
  }
  function bass(m, t, dur, g) {
    var f = mtof(m);
    tone({ t: t, f: f, a: 0.012, hold: dur * 0.5, d: dur * 0.5, g: g, dest: musDry });
    tone({ t: t, f: f * 2, type: 'triangle', a: 0.008, d: Math.min(0.3, dur), g: g * 0.22, lp: 700, dest: musDry });
  }
  function kick(t, g) {
    tone({ t: t, f: 118, f2: 43, ft: 0.11, a: 0.002, d: 0.26, g: g, dest: musDry });
    noise({ t: t, ft: 'lowpass', f: 1200, a: 0.001, d: 0.02, g: g * 0.18, dest: musDry });
  }
  function snare(t, g) {
    noise({ t: t, f: 1900, q: 0.7, a: 0.002, d: 0.15, g: g, dest: musWet });
    noise({ t: t, ft: 'highpass', f: 4500, a: 0.004, d: 0.09, g: g * 0.35, dest: musDry });
    tone({ t: t, type: 'triangle', f: 205, f2: 150, a: 0.002, d: 0.08, g: g * 0.6, dest: musDry });
  }
  function hat(t, g, open) {
    noise({ t: t, ft: 'highpass', f: 7600, a: 0.002, d: open ? 0.17 : 0.035, g: g, dest: musDry, pan: 0.2 });
  }

  function playStep(step, bar, t) {
    var st = mus.state;
    mus.cur += clamp(mus.intensity - mus.cur, -0.12, 0.12);
    var I = mus.cur;
    var boss = st === 'boss';
    var prog = PROG[st === 'won' ? 'won' : boss ? 'boss' : 'minor'];
    var ch = prog[bar % 4];
    var sc = curScale();
    var tt = t + ((step & 1) ? STEP * 0.17 : 0);   // a little swing
    var vel = 0.9 + 0.1 * (((bar * 7 + step * 13) % 5) / 4);

    if (st === 'lost') {
      // the market goes dark: pad and a few low, slow notes
      if (step === 0) pad(PROG.minor[(bar % 2) ? 1 : 0].pad, t, STEP * 16 + 0.7, 0.06);
      if (step === 0) bass(bar % 2 ? 34 : 38, t, STEP * 12, 0.4);
      if (step === 4 || (step === 12 && bar % 2 === 0)) pluck(mtof(MINOR[step === 4 ? 3 : 1] - 12), tt, 0.3, 1.6, musWet, 0, 4);
      return;
    }

    if (step === 0) pad(ch.pad, t, STEP * 16 + 0.7, 0.042 + 0.03 * (1 - I));

    // bass
    var r = ch.root;
    if (I < 0.2) {
      if (step === 0) bass(r, t, STEP * 10, 0.5);
    } else if (!boss && I < 0.82) {
      if (step === 0) bass(r, tt, STEP * 5, 0.62);
      else if (step === 6) bass(r, tt, STEP * 2, 0.4);
      else if (step === 10) bass(r + 7, tt, STEP * 3, 0.5);
      else if (step === 14) bass(r + (bar % 2 ? 10 : 12), tt, STEP * 2, 0.42);
    } else if (step % 2 === 0) {
      bass(r + ((step === 6 || step === 14) ? 12 : step === 10 ? 7 : 0), tt, STEP * 1.8, step % 4 === 0 ? 0.62 : 0.46);
    }

    // kit
    if (I >= 0.2) {
      if (step === 0 || step === 10 || (I >= 0.6 && step === 7) || (boss && step === 14)) kick(tt, step === 0 ? 0.95 : 0.78);
      if (I >= 0.4 && (step === 4 || step === 12)) snare(tt, 0.34 * vel);
      if (I >= 0.75 && step === 15 && bar % 2) snare(tt, 0.12);
      if (I >= 0.7) hat(tt, (step & 1) ? 0.07 : (step % 4 === 2 ? 0.2 : 0.13), step === 14 && I >= 0.5);
      else if (step % 2 === 0) hat(tt, step % 4 === 2 ? 0.17 : 0.08, step === 14 && I >= 0.5);
    } else if (step === 4 || step === 12) {
      hat(tt, 0.07, false);   // just a pulse under the build phase
    }
    if (boss && (step === 8 || step === 12 || step === 13)) tone({ t: tt, f: 104, f2: 73, ft: 0.12, a: 0.003, d: 0.3, g: 0.42, dest: musWet });
    if (boss && step === 0) tone({ t: t, type: 'sawtooth', f: 73.42, a: 0.05, hold: STEP * 8, d: STEP * 7, g: 0.2, lp: 260, dest: musDry });

    // off-beat chord stabs
    if (I >= 0.35 && (step === 6 || step === 13)) {
      for (var i = 1; i < ch.pad.length; i++) pluck(mtof(ch.pad[i] + 12), tt + i * 0.008, 0.085 * vel, 0.3, musWet, -0.25, 4.5);
    }

    // melody
    var n = MELS[FORM[bar % 16]][step];
    if (n && (I >= 0.3 || step % 4 === 0)) {
      var sparse = I < 0.3;
      var m = sc[n[1]];
      if (boss && step === 14 && (bar % 2)) m = 68;            // the blue note leans in
      pluck(mtof(m), tt, (sparse ? 0.4 : 0.5) * vel, Math.max(0.35, n[2] * STEP * (sparse ? 2.6 : 1.5)), musWet, 0.12, sparse ? 5 : 6.5);
      if (I >= 0.65 && n[2] >= 3) pluck(mtof(m + 12), tt + 0.01, 0.12, n[2] * STEP * 1.2, musWet, 0.3, 5);
    }

    // fast arpeggio on top when it gets tense
    if (boss || I > 0.85) {
      var ai = [0, 1, 2, 3, 2, 1, 3, 2][step % 8];
      pluck(mtof(ch.pad[ai] + 24), tt, step % 4 === 0 ? 0.11 : 0.075, 0.15, musWet, ((step % 4) - 1.5) * 0.3, 5);
    }
  }

  function scheduler() {
    if (!running()) { mus.next = 0; return; }
    var t = ctx.currentTime;
    if (!mus.next || mus.next < t - 0.25) mus.next = t + 0.06;
    var guard = 0;
    while (mus.next < t + 0.22 && guard++ < 8) {
      try { playStep(mus.step, mus.bar, mus.next); } catch (e) {}
      mus.next += STEP;
      if (++mus.step >= 16) { mus.step = 0; mus.bar++; }
    }
  }

  function musicState(s) {
    if (!DEF_I.hasOwnProperty(s)) return;
    if (s === mus.state) return;
    mus.state = s; mus.intensity = DEF_I[s];
    if (!ctx) return;
    var t = ctx.currentTime;
    try {
      musBus.gain.cancelScheduledValues(t);
      musBus.gain.setTargetAtTime(s === 'lost' ? MUS_GAIN * 0.8 : s === 'won' ? MUS_GAIN * 1.15 : MUS_GAIN, t, 0.6);
      if (!paused) musLP.frequency.setTargetAtTime(s === 'lost' ? 1800 : 5600, t, 0.8);
    } catch (e) {}
    if (s === 'won' || s === 'lost') { mus.step = 0; mus.bar = 0; mus.cur = mus.intensity; }
  }
  function setIntensity(v) { mus.intensity = clamp(+v || 0, 0, 1); }
  function setPaused(b) {
    paused = !!b;
    if (!ctx) return;
    try {
      musLP.frequency.setTargetAtTime(paused ? 650 : (mus.state === 'lost' ? 1800 : 5600), ctx.currentTime, 0.09);
    } catch (e) {}
  }
  function duck(depth, dur) {
    var t = ctx.currentTime;
    try {
      musBus.gain.cancelScheduledValues(t);
      musBus.gain.setTargetAtTime(MUS_GAIN * depth, t, 0.02);
      musBus.gain.setTargetAtTime(MUS_GAIN, t + dur, 0.25);
    } catch (e) {}
  }

  // ------------------------------------------------------------------ game events
  var FED_DEG = { sprite: 7, wanderer: 5, picky: 6, shy: 8, wisp: 9, gust: 8, mourner: 3, nester: 2, wailer: 1, glutton: 0, king: 0 };
  var BUILD_DEG = { dumpling: 5, lantern: 8, tea: 4, shrine: 7, floss: 6, wok: 3, skewer: 2, cracker: 5 };
  var RUN = [0, 1, 2, 1, 3];
  var fedLast = -9, fedRun = 0;

  var H = {
    build: function (ev) {
      if (!gate('build', 0.05)) return; voice(0.4, true);
      var t = ctx.currentTime, p = pan01(ev.x), sc = curScale();
      noise({ ft: 'lowpass', f: 950, f2: 180, a: 0.002, d: 0.1, g: 0.24, pan: p });
      tone({ type: 'triangle', f: 196, f2: 98, a: 0.002, d: 0.12, g: 0.2, pan: p });
      var d = BUILD_DEG[ev.type] === undefined ? 5 : BUILD_DEG[ev.type];
      pluck(mtof(sc[d]), t + 0.07, 0.13, 0.5, sfxWet, p, 7);
      pluck(mtof(sc[Math.min(9, d + 2)]), t + 0.14, 0.09, 0.45, sfxWet, p, 7);
    },
    upgrade: function (ev) {
      if (!gate('upgrade', 0.05)) return; voice(0.6, true);
      var t = ctx.currentTime, p = pan01(ev.x), sc = curScale();
      var d = clamp((BUILD_DEG[ev.type] === undefined ? 5 : BUILD_DEG[ev.type]) - 2, 0, 5);
      for (var i = 0; i < 4; i++) pluck(mtof(sc[d + i] + (i === 3 ? 12 : 0)), t + i * 0.06, 0.12, 0.45, sfxWet, p, 8);
      noise({ t: t + 0.12, ft: 'highpass', f: 6500, a: 0.03, d: 0.3, g: 0.03, pan: p, wet: true });
    },
    sell: function (ev) {
      if (!gate('sell', 0.05)) return; voice(0.3, true);
      var t = ctx.currentTime, p = pan01(ev.x), fs = [2637, 2349, 2093, 1760];
      noise({ ft: 'lowpass', f: 700, f2: 200, d: 0.08, g: 0.12, pan: p });
      for (var i = 0; i < 4; i++) tone({ t: t + 0.03 + i * 0.045, f: fs[i], d: 0.09, g: 0.04, pan: p, wet: true });
    },
    wave: function (ev) {
      var n = ev.n | 0, boss = n > 0 && n % 10 === 0;
      musicState(boss ? 'boss' : 'wave');
      mus.intensity = boss ? 1 : clamp(0.42 + 0.45 * n / 30, 0, 0.9);
      if (!gate('wave', 0.4)) return; voice(1.5, true);
      var t = ctx.currentTime, f = boss ? 73.42 : 110;
      // a gong calls the street to order
      noise({ ft: 'lowpass', f: 700, f2: 150, a: 0.002, d: 0.12, g: 0.3 });
      var parts = [1, 2, 2.76, 4.07, 5.4], gs = [0.3, 0.14, 0.11, 0.05, 0.03], ds = [2.4, 1.8, 1.3, 0.9, 0.5];
      for (var i = 0; i < parts.length; i++) tone({ t: t, f: f * parts[i], f2: f * parts[i] * 0.985, a: 0.004, d: ds[i], g: gs[i], wet: true, det: i * 3 });
      if (boss) {
        tone({ t: t, type: 'sawtooth', f: 51.9, a: 0.08, hold: 0.5, d: 1.4, g: 0.22, lp: 320 });
        tone({ t: t + 0.25, type: 'triangle', f: 103.8, d: 1.6, g: 0.12, wet: true });
      } else {
        pluck(mtof(69), t + 0.16, 0.1, 0.4, sfxWet, 0, 6);
        pluck(mtof(74), t + 0.27, 0.1, 0.5, sfxWet, 0, 6);
      }
    },
    shoot: function (ev) {
      var p = pan01(ev.x);
      switch (ev.type) {
        case 'dumpling':
          if (!gate('s.d', 0.05) || !voice(0.07)) return;
          noise({ f: 1150, f2: 480, q: 1.2, a: 0.003, d: 0.05, g: ev.crit ? 0.07 : 0.042, pan: p });
          if (ev.crit) tone({ type: 'triangle', f: 1568, d: 0.1, g: 0.04, pan: p });
          break;
        case 'floss':
          if (!gate('s.f', 0.08) || !voice(0.1)) return;
          noise({ ft: 'highpass', f: 2400, f2: 6200, a: 0.02, d: 0.07, g: 0.024, pan: p });
          break;
        case 'cracker':
          if (!gate('s.c', 0.1) || !voice(0.12)) return;
          noise({ ft: 'highpass', f: 5200, a: 0.005, d: 0.1, g: 0.03, pan: p });
          tone({ type: 'triangle', f: 320, f2: 760, d: 0.07, g: 0.03, pan: p });
          break;
        case 'wok':
          if (!gate('s.w', 0.12) || !voice(0.3)) return;
          tone({ type: 'square', f: 587, d: 0.09, g: 0.03, lp: 3200, pan: p });
          tone({ type: 'square', f: 893, d: 0.07, g: 0.017, lp: 4200, pan: p });
          noise({ f: 650, f2: 1900, q: 0.8, a: 0.04, d: 0.26, g: 0.04, pan: p });
          break;
        case 'tea': case 'pearl':
          if (!gate('s.p', 0.08) || !voice(0.1)) return;
          tone({ f: 330, f2: 720, d: 0.09, g: 0.06, pan: p });
          break;
        default:
          if (!gate('s.x', 0.07) || !voice(0.05)) return;
          noise({ f: 1400, q: 1, d: 0.04, g: 0.03, pan: p });
      }
    },
    hit: function (ev) {
      var p = pan01(ev.x);
      switch (ev.type) {
        case 'dumpling':
          if (ev.crit) {
            if (!gate('h.dc', 0.06) || !voice(0.25)) return;
            tone({ f: 1760, d: 0.26, g: 0.06, pan: p, wet: true });
            tone({ f: 2637, d: 0.18, g: 0.035, pan: p, wet: true });
            noise({ f: 900, q: 1, d: 0.05, g: 0.06, pan: p });
          } else {
            if (!gate('h.d', 0.045) || !voice(0.06)) return;
            tone({ f: 360 + ((ev.x * 37) % 60), f2: 235, a: 0.002, d: 0.055, g: 0.05, pan: p });
          }
          break;
        case 'floss':
          if (!gate('h.f', 0.09) || !voice(0.05)) return;
          tone({ type: 'triangle', f: 1250, f2: 900, a: 0.002, d: 0.04, g: 0.018, pan: p });
          break;
        case 'cracker':
          if (!gate('h.c', 0.07) || !voice(0.06)) return;
          noise({ f: 2600, q: 0.9, a: 0.001, d: 0.045, g: 0.11, pan: p });
          tone({ f: 180, f2: 90, a: 0.001, d: 0.05, g: 0.06, pan: p });
          break;
        case 'pearl':
          if (!gate('h.p', 0.08) || !voice(0.12)) return;
          tone({ f: 540, f2: 250, a: 0.002, d: 0.11, g: 0.075, pan: p });
          tone({ f: 1080, f2: 700, a: 0.002, d: 0.05, g: 0.025, pan: p });
          break;
        default:
          if (!gate('h.x', 0.06) || !voice(0.05)) return;
          tone({ f: 400, f2: 260, d: 0.05, g: 0.04, pan: p });
      }
    },
    burst: function (ev) {
      var p = pan01(ev.x);
      if (ev.type === 'wok') {
        if (!gate('b.w', 0.1) || !voice(0.3)) return;
        noise({ f: 3300, f2: 1300, q: 0.7, a: 0.004, d: 0.27, g: 0.085, pan: p, wet: true });
        tone({ f: 125, f2: 55, a: 0.002, d: 0.15, g: 0.13, pan: p });
      } else {
        if (!gate('b.d', 0.07) || !voice(0.1)) return;
        noise({ f: 1500, f2: 650, q: 0.9, a: 0.003, d: 0.09, g: 0.045, pan: p });
      }
    },
    chain: function (ev) {
      if (!gate('chain', 0.08)) return;
      var pts = ev.pts || [], n = Math.min(10, Math.max(1, pts.length >> 1));
      if (voices.length > MAX_VOICES - 6) n = Math.min(n, 3);
      if (!voice(n * 0.034 + 0.05)) return;
      var t = ctx.currentTime;
      for (var i = 0; i < n; i++) {
        var p = pan01(pts[i * 2]), ti = t + i * 0.032 + ((i * 7) % 3) * 0.004;
        noise({ t: ti, f: 1800 + ((i * 733) % 2400), q: 1.1, a: 0.001, d: 0.036, g: 0.1 - i * 0.004, pan: p });
        if (!(i & 1)) tone({ t: ti, f: 170 + ((i * 53) % 60), f2: 80, a: 0.001, d: 0.035, g: 0.055, pan: p });
      }
    },
    clap: function (ev) {
      if (!gate('clap', 0.25)) return; voice(0.7, true);
      var p = pan01(ev.x);
      noise({ ft: 'highpass', f: 3000, a: 0.001, d: 0.045, g: 0.16, pan: p });
      noise({ ft: 'lowpass', f: 2400, f2: 140, q: 0.6, a: 0.002, d: 0.65, g: 0.3, pan: p, wet: true });
      tone({ f: 82, f2: 34, a: 0.002, d: 0.42, g: 0.3, pan: p });
    },
    flame: function (ev) {
      if (!gate('flame', 0.2) || !voice(0.2)) return;
      var p = pan01(ev.x);
      noise({ f: 430, f2: 290, q: 0.5, a: 0.08, d: 0.32, g: 0.05, pan: p });
      noise({ ft: 'highpass', f: 4200, a: 0.05, d: 0.2, g: 0.008, pan: p });
    },
    skewer: function (ev) {
      if (!gate('skewer', 0.07) || !voice(0.2)) return;
      var t = ctx.currentTime, p = pan01(ev.x), n = ev.n | 0;
      noise({ f: 900, f2: 5200, q: 1.4, a: 0.004, d: 0.08, g: 0.09, pan: p });
      tone({ t: t + 0.05, type: 'triangle', f: 265, f2: 105, a: 0.002, d: 0.09, g: 0.13, pan: p });
      if (n >= 2) tone({ t: t + 0.05, f: 2093, d: 0.2, g: 0.02 + 0.008 * Math.min(n, 5), pan: p, wet: true });
    },
    fed: function (ev) {
      var king = ev.type === 'king';
      var big = king || ev.type === 'glutton' || ev.type === 'wailer' || ev.type === 'mourner' || ev.type === 'nester';
      if (!gate(big ? 'fed.b' : 'fed', big ? 0.08 : 0.045)) return;
      if (!voice(big ? 0.7 : 0.35, big)) return;
      var t = ctx.currentTime, p = pan01(ev.x), sc = curScale();
      // feeds in quick succession climb the scale, so a good combo sings
      if (t - fedLast < 0.35) fedRun = (fedRun + 1) % RUN.length; else fedRun = 0;
      fedLast = t;
      var deg = FED_DEG[ev.type] === undefined ? 5 : FED_DEG[ev.type];
      if (king) {
        var ar = [50, 57, 62, 65, 69, 74, 81];
        for (var i = 0; i < ar.length; i++) pluck(mtof(ar[i]), t + i * 0.085, 0.2, 1.4, sfxWet, p * 0.5, 7);
        tone({ f: 73.42, f2: 72, a: 0.005, d: 2.6, g: 0.3, wet: true });
        tone({ f: 202.6, a: 0.005, d: 1.8, g: 0.1, wet: true });
        noise({ t: t + 0.3, ft: 'highpass', f: 6000, a: 0.3, d: 1.2, g: 0.04, wet: true });
        return;
      }
      var m = sc[clamp(deg + (big ? 0 : RUN[fedRun]), 0, 9)] + (big ? 0 : 12);
      var f = mtof(m);
      tone({ f: f * 0.972, f2: f, ft: 0.035, a: 0.004, d: big ? 0.5 : 0.3, g: big ? 0.075 : 0.05, pan: p, wet: true });
      tone({ f: f * 3, a: 0.003, d: 0.1, g: big ? 0.014 : 0.011, pan: p });
      if (big) {
        tone({ type: 'triangle', f: f / 2, a: 0.008, d: 0.6, g: 0.085, pan: p });
        tone({ t: t + 0.08, f: f * 1.5, a: 0.004, d: 0.4, g: 0.05, pan: p, wet: true });
        tone({ t: t + 0.16, f: f * 2, a: 0.004, d: 0.5, g: 0.045, pan: p, wet: true });
      }
      if ((ev.coins | 0) >= 10 && gate('coin', 0.12)) {
        tone({ t: t + 0.06, f: 2637, d: 0.08, g: 0.028, pan: p });
        tone({ t: t + 0.11, f: 3136, d: 0.11, g: 0.028, pan: p });
      }
    },
    pop: function (ev) {
      if (!gate('pop', 0.05) || !voice(0.08)) return;
      var p = pan01(ev.x), k = ((ev.x * 53 + ev.y * 31) % 7) / 7;
      tone({ f: 640 + 260 * k, f2: 1900 + 500 * k, ft: 0.03, a: 0.001, d: 0.055, g: 0.075, pan: p });
      noise({ ft: 'highpass', f: 3600, a: 0.001, d: 0.03, g: 0.06, pan: p });
    },
    wail: function (ev) {
      if (!gate('wail', 0.5)) return; voice(1.1, true);
      var t = ctx.currentTime, d = 1.0, p = pan01(ev.x);
      var bp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      bp.type = 'bandpass'; bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(1500, t); bp.frequency.exponentialRampToValueAtTime(480, t + d);
      lfo.frequency.value = 6.5; lg.gain.setValueAtTime(4, t); lg.gain.linearRampToValueAtTime(28, t + d);
      lfo.connect(lg);
      var first = null;
      for (var i = 0; i < 2; i++) {
        var o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(i ? 934 : 880, t);
        o.frequency.exponentialRampToValueAtTime(i ? 392 : 362, t + d);
        lg.connect(o.frequency); o.connect(bp); o.start(t); o.stop(t + d + 0.05);
        if (!first) first = o;
      }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.09);
      g.gain.setValueAtTime(0.13, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      bp.connect(g);
      var node = route(g, { pan: p, wet: true }, true);
      lfo.start(t); lfo.stop(t + d + 0.05);
      finish(first, node);
      noise({ f: 1900, f2: 600, q: 2, a: 0.1, d: 0.8, g: 0.03, pan: p, wet: true });
      if ((ev.n | 0) > 0) {   // stalls going dark
        noise({ t: t + 0.22, ft: 'lowpass', f: 700, f2: 110, a: 0.02, d: 0.32, g: 0.2, pan: p });
        tone({ t: t + 0.22, f: 196, f2: 82, a: 0.01, d: 0.3, g: 0.09, pan: p });
      }
    },
    warded: function (ev) {
      if (!gate('warded', 0.25) || !voice(0.25)) return;
      var p = pan01(ev.x);
      tone({ f: 1319, d: 0.22, g: 0.035, pan: p, wet: true });
      tone({ f: 1976, d: 0.16, g: 0.022, pan: p, wet: true });
    },
    court: function (ev) {
      if (!gate('court', 0.4)) return; voice(0.6, true);
      var t = ctx.currentTime, p = pan01(ev.x);
      tone({ type: 'sawtooth', f: 98, f2: 58, a: 0.01, d: 0.5, g: 0.17, lp: 520, pan: p });
      for (var i = 0; i < 5; i++) tone({ t: t + 0.08 + i * 0.05, f: 520 + i * 150, f2: (520 + i * 150) * 1.35, a: 0.002, d: 0.055, g: 0.05, pan: p });
    },
    leak: function (ev) {
      if (!gate('leak', 0.11)) return; voice(0.9, true);
      var t = ctx.currentTime, big = (ev.lives | 0) > 1, p = ev.x == null ? 0.45 : pan01(ev.x);
      duck(0.35, 0.5);
      // the breath that snuffs the flame
      noise({ ft: 'lowpass', f: 950, f2: 90, q: 0.9, a: 0.015, d: 0.42, g: big ? 0.5 : 0.38, pan: p });
      noise({ f: 2400, f2: 600, q: 0.8, a: 0.005, d: 0.12, g: 0.1, pan: p });
      // a sour low bell: D against E-flat, with the tritone above
      tone({ type: 'triangle', f: 146.83, a: 0.004, d: 0.95, g: 0.22, pan: p, wet: true });
      tone({ type: 'triangle', f: 155.56, a: 0.004, d: 0.95, g: 0.17, pan: p, wet: true });
      tone({ f: 207.65, a: 0.004, d: 0.6, g: 0.1, pan: p, wet: true });
      tone({ f: 72, f2: 38, a: 0.003, d: 0.3, g: big ? 0.4 : 0.26 });
      if (big) {
        noise({ t: t + 0.15, ft: 'lowpass', f: 700, f2: 80, a: 0.015, d: 0.4, g: 0.34, pan: p });
        tone({ t: t + 0.15, type: 'triangle', f: 110, a: 0.004, d: 0.9, g: 0.2, pan: p, wet: true });
        tone({ t: t + 0.15, type: 'triangle', f: 116.54, a: 0.004, d: 0.9, g: 0.15, pan: p, wet: true });
      }
    },
    waveEnd: function (ev) {
      if (mus.state !== 'won' && mus.state !== 'lost') musicState('build');
      if (!gate('waveEnd', 0.5)) return; voice(0.8, true);
      var t = ctx.currentTime, clean = !(ev.leaks | 0);
      var ns = clean ? [74, 81, 86] : [74, 77, 81];
      for (var i = 0; i < ns.length; i++) pluck(mtof(ns[i]), t + i * 0.09, 0.13, 0.7, sfxWet, 0, 7);
      if ((ev.pay | 0) > 0) for (var j = 0; j < 3; j++) tone({ t: t + 0.32 + j * 0.05, f: [2637, 3136, 3520][j], d: 0.1, g: 0.028, wet: true });
    },
    won: function () {
      musicState('won');
      if (!gate('won', 2)) return; voice(3, true);
      var t = ctx.currentTime, ns = [62, 66, 69, 74, 78, 81, 86];
      for (var i = 0; i < ns.length; i++) pluck(mtof(ns[i]), t + i * 0.11, 0.2, 1.6, sfxWet, (i - 3) * 0.12, 8);
      var ch = [50, 57, 62, 66, 69];
      for (var j = 0; j < ch.length; j++) tone({ t: t + 0.8, type: j ? 'sine' : 'triangle', f: mtof(ch[j]), a: 0.25, hold: 1.0, d: 2.2, g: 0.07, wet: true, det: j * 4 - 8 });
      noise({ t: t + 0.7, ft: 'highpass', f: 7000, a: 0.5, d: 2.0, g: 0.035, wet: true });
    },
    lost: function () {
      musicState('lost');
      if (!gate('lost', 2)) return; voice(3, true);
      var t = ctx.currentTime, ns = [74, 72, 69, 65, 62, 56];
      for (var i = 0; i < ns.length; i++) pluck(mtof(ns[i]), t + i * 0.24, 0.2, 1.4, sfxWet, 0, 4);
      tone({ t: t + 0.2, f: 73.42, f2: 70, a: 0.006, d: 3.2, g: 0.3, wet: true });
      tone({ t: t + 0.2, f: 73.42 * 2.76, a: 0.006, d: 2.0, g: 0.08, wet: true });
      noise({ t: t, ft: 'lowpass', f: 1800, f2: 70, q: 0.8, a: 0.3, d: 2.6, g: 0.2 });
    },
  };

  function handle(ev) {
    if (!ev || !running()) return;
    var h = H[ev.k];
    if (h) { try { h(ev); } catch (e) {} }
  }
  function handleAll(evs) { if (evs) for (var i = 0; i < evs.length; i++) handle(evs[i]); }

  // ------------------------------------------------------------------ interface sounds
  var UI = {
    click: function () { tone({ type: 'triangle', f: 720, f2: 540, a: 0.002, d: 0.04, g: 0.06 }); noise({ f: 2200, q: 1, a: 0.001, d: 0.015, g: 0.02 }); },
    hover: function () { tone({ f: 1200, a: 0.002, d: 0.025, g: 0.012 }); },
    select: function (t) { tone({ type: 'triangle', f: 880, a: 0.002, d: 0.06, g: 0.045 }); tone({ t: t + 0.035, f: 1320, a: 0.002, d: 0.07, g: 0.03 }); },
    cancel: function () { tone({ type: 'triangle', f: 520, f2: 380, a: 0.002, d: 0.07, g: 0.05 }); },
    deny: function (t) {
      tone({ type: 'square', f: 196, a: 0.003, d: 0.09, g: 0.07, lp: 900 });
      tone({ t: t + 0.1, type: 'square', f: 185, a: 0.003, d: 0.14, g: 0.07, lp: 900 });
    },
    pause: function (t) { tone({ type: 'triangle', f: 587.3, a: 0.003, d: 0.1, g: 0.07 }); tone({ t: t + 0.085, type: 'triangle', f: 440, a: 0.003, d: 0.16, g: 0.07, wet: true }); },
    resume: function (t) { tone({ type: 'triangle', f: 440, a: 0.003, d: 0.1, g: 0.07 }); tone({ t: t + 0.085, type: 'triangle', f: 587.3, a: 0.003, d: 0.16, g: 0.07, wet: true }); },
    speed: function (t, o) {
      var n = clamp(Math.round((o && (o.speed || o.n)) || 1), 1, 4);
      for (var i = 0; i < n; i++) tone({ t: t + i * 0.05, type: 'triangle', f: 660 * Math.pow(1.19, i), a: 0.002, d: 0.055, g: 0.05 });
    },
    undo: function () {
      tone({ type: 'triangle', f: 740, f2: 370, a: 0.004, d: 0.13, g: 0.07 });
      noise({ f: 3000, f2: 600, q: 1, a: 0.08, d: 0.04, g: 0.03 });
    },
    place: function () { noise({ ft: 'lowpass', f: 800, f2: 250, a: 0.002, d: 0.05, g: 0.08 }); },
    coin: function (t) { tone({ f: 2093, a: 0.002, d: 0.08, g: 0.04 }); tone({ t: t + 0.05, f: 2637, a: 0.002, d: 0.12, g: 0.04, wet: true }); },
    mode: function (t) { tone({ type: 'triangle', f: 620, a: 0.002, d: 0.05, g: 0.045 }); tone({ t: t + 0.04, type: 'triangle', f: 780, a: 0.002, d: 0.05, g: 0.04 }); },
    tick: function () { tone({ type: 'triangle', f: 990, a: 0.002, d: 0.035, g: 0.035 }); },
    send: function (t) { tone({ type: 'triangle', f: 392, a: 0.003, d: 0.08, g: 0.06 }); tone({ t: t + 0.06, type: 'triangle', f: 587.3, a: 0.003, d: 0.14, g: 0.06, wet: true }); },
  };
  UI.error = UI.deny; UI.target = UI.mode; UI.open = UI.select; UI.close = UI.cancel; UI.back = UI.cancel;

  function sfx(name, opts) {
    if (!running()) return;
    var f = UI[name] || UI.click;
    if (!gate('ui.' + name, 0.03)) return;
    voice(0.15, true);
    try { f(ctx.currentTime, opts || {}); } catch (e) {}
  }

  // ------------------------------------------------------------------ api
  function applyVolume() {
    if (!ctx) return;
    try { master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.03); } catch (e) {}
  }
  var api = {
    init: init,
    setMuted: function (b) { muted = !!b; applyVolume(); },
    toggleMuted: function () { muted = !muted; applyVolume(); return muted; },
    setVolume: function (v) { volume = clamp(+v || 0, 0, 1); applyVolume(); },
    sfx: sfx,
    handle: handle,
    handleAll: handleAll,
    setIntensity: setIntensity,
    musicState: musicState,
    setPaused: setPaused,
    setSpeed: function () {},
    resume: tryResume,
  };
  Object.defineProperty(api, 'muted', { get: function () { return muted; }, set: function (b) { muted = !!b; applyVolume(); } });
  Object.defineProperty(api, 'volume', { get: function () { return volume; } });
  Object.defineProperty(api, 'ready', { get: function () { return running(); } });
  Object.defineProperty(api, 'state', { get: function () { return ctx ? ctx.state : 'none'; } });
  W.TDAudio = api;
})();
