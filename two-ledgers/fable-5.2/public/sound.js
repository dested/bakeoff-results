'use strict';
/* Small sounds, made in the browser. Nothing is downloaded. */
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  const S = { on: true, ctx: null, out: null, n: 0 };
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function ctx() {
    if (!AC) return null;
    if (!S.ctx) {
      try {
        S.ctx = new AC();
        const comp = S.ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
        const g = S.ctx.createGain(); g.gain.value = 0.9; g.connect(comp); comp.connect(S.ctx.destination); S.out = g;
        // a little room
        const len = S.ctx.sampleRate * 1.3, buf = S.ctx.createBuffer(2, len, S.ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        const conv = S.ctx.createConvolver(); conv.buffer = buf; const wet = S.ctx.createGain(); wet.gain.value = 0.16; conv.connect(wet); wet.connect(comp); S.rev = conv;
      } catch (e) { S.ctx = null; }
    }
    if (S.ctx && S.ctx.state === 'suspended') S.ctx.resume().catch(() => {});
    return S.ctx;
  }
  function tone(freq, t0, dur, vol, type, wet) {
    const c = ctx(); if (!c || !S.on || !isFinite(freq) || !isFinite(vol)) return;
    const t = c.currentTime + (t0 || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(S.out); if (wet !== false && S.rev) g.connect(S.rev);
    o.start(t); o.stop(t + dur + 0.05);
  }
  // a wooden note: a sine with a soft upper partial, like a marimba bar
  function bar(semi, t0, vol, long) {
    const f = 220 * Math.pow(2, semi / 12);
    tone(f, t0, long || 0.5, vol, 'sine'); tone(f * 4, t0, 0.09, vol * 0.22, 'sine'); tone(f * 2.01, t0, 0.22, vol * 0.12, 'triangle');
  }
  function paper(t0, vol, dur, hp) {
    const c = ctx(); if (!c || !S.on) return;
    const t = c.currentTime + (t0 || 0), n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hp || 2600; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(S.out); src.start(t);
  }
  window.Sound = {
    get on() { return S.on; }, set on(v) { S.on = !!v; },
    wake() { ctx(); },
    state() { return S.ctx ? S.ctx.state : 'none'; },
    tick() { const now = performance.now(), gap = now - (S.lastTick || 0); S.lastTick = now; if (gap < 45) return; const v = gap < 160 ? 0.35 : 1; paper(0, 0.10 * v, 0.035, 3400); tone(1250, 0, 0.03, 0.018 * v, 'sine', false); },
    pick(onOff) { bar(onOff === false ? 7 : 12, 0, 0.11, 0.25); paper(0, 0.06, 0.03, 4000); },
    match() { S.n++; const i = S.n % 5; bar(scale[i], 0, 0.2); bar(scale[i + 2], 0.09, 0.2); bar(scale[i + 4], 0.18, 0.22, 0.9); paper(0, 0.12, 0.08, 1800); },
    settle() { bar(4, 0, 0.16); bar(9, 0.08, 0.16, 0.7); paper(0, 0.1, 0.06, 2200); },
    back() { bar(9, 0, 0.12, 0.3); bar(4, 0.07, 0.12, 0.4); },
    no() { tone(160, 0, 0.14, 0.12, 'triangle', false); tone(150, 0.1, 0.16, 0.1, 'triangle', false); },
    page() { paper(0, 0.16, 0.22, 1500); paper(0.05, 0.1, 0.18, 3000); },
    open() { [0, 4, 7, 12, 16].forEach((s, i) => bar(s - 12, i * 0.11, 0.17, 1.4)); paper(0, 0.14, 0.3, 1400); },
    grave() { tone(110, 0.05, 2.6, 0.2, 'sine'); tone(164.8, 0.05, 2.4, 0.11, 'sine'); tone(55, 0.05, 2.8, 0.2, 'sine'); tone(220 * Math.pow(2, 3 / 12), 0.6, 1.8, 0.07, 'triangle'); },
    done() { [0, 7, 12, 16, 19, 24].forEach((s, i) => bar(s, i * 0.1, 0.17, 1.6)); },
    count(i) { bar(scale[i % scale.length] - 12, 0, 0.08, 0.2); },
  };
  // try to be audible from the first moment (works where the browser allows it)
  if (new URLSearchParams(location.search).has('film')) { ctx(); let tries = 0; const iv = setInterval(() => { ctx(); if (++tries > 40 || (S.ctx && S.ctx.state === 'running')) clearInterval(iv); }, 250); }
})();
