// MURMUR — sound.
// Everything here is synthesised with the Web Audio API: no samples, no network.
//
//   bed    a slow, breathing drone in a suspended D colour (D E G A C) that shifts harmony over minutes
//   rain   every cancellation is a glint; many of them become rain on glass
//   bells  every star has a note; taking it rings it
//
// Graph:  voices -> buses -> (dry + convolution reverb) -> compressor (safety) -> master -> out

const SCALE = [0, 2, 5, 7, 10];                    // D E G A C, semitones above D
const D2 = 73.416;
// step 0 = D2, 5 = D3, 10 = D4, 15 = D5, 20 = D6, 25 = D7 ...
const stepHz = (step) => D2 * Math.pow(2, (12 * Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5]) / 12);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOOP = () => {};
function silentAudio(ctx) {
  return {
    ctx: ctx || null,
    resume: () => Promise.resolve(false),
    running: () => false,
    setVolume: NOOP, setMuted: NOOP, startAmbient: NOOP, tick: NOOP,
    capture: NOOP, fall: NOOP, level: NOOP, launch: NOOP, absorb: NOOP,
    win: NOOP, lose: NOOP, ui: NOOP, reset: NOOP,
  };
}

export function createAudio(ctxArg) {
  let ctx = ctxArg || null;
  try {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return silentAudio(null);
      ctx = new AC({ latencyHint: 'interactive' });
    }
    return build(ctx);
  } catch (e) {
    try { console.warn('[audio] unavailable:', e && e.message); } catch (_) { /* nothing */ }
    return silentAudio(ctx);
  }
}

function build(ctx) {
  const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  const sr = ctx.sampleRate;
  const rnd = mulberry32(0x51ab07);

  // ------------------------------------------------------------------ master
  let volume = 0.8, muted = false;
  const master = ctx.createGain();
  master.gain.value = volume;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 10;
  comp.attack.value = 0.004; comp.release.value = 0.28;
  const trim = ctx.createGain();           // undoes the compressor's built-in make-up gain
  trim.gain.value = 0.78;                 // (lead: raised from 0.42 so the film is audible at normal playback level; stress peak stays under about -5 dBFS)
  const pre = ctx.createGain();
  pre.connect(comp); comp.connect(trim); trim.connect(master); master.connect(ctx.destination);

  const dry = ctx.createGain(); dry.connect(pre);
  const revIn = ctx.createGain();
  const revOut = ctx.createGain(); revOut.gain.value = 0.9;
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse();
  revIn.connect(conv); conv.connect(revOut); revOut.connect(pre);

  function makeImpulse() {
    const len = Math.floor(sr * 3.2);
    const buf = ctx.createBuffer(2, len, sr);
    const r = mulberry32(0xbe11);
    const pre0 = Math.floor(sr * 0.012);
    const tau = 2.7 / 6.9;                  // RT60 ~2.7 s
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let y = 0, lo = 0;
      const hpA = 1 - Math.exp((-2 * Math.PI * 170) / sr);
      for (let i = pre0; i < len; i++) {
        const t = (i - pre0) / sr;
        const x = (r() * 2 - 1) * Math.exp(-t / tau);
        const a = 0.75 * Math.exp(-t / 0.9) + 0.1;   // the tail gets darker as it decays
        y += a * (x - y);
        lo += hpA * (y - lo);                        // keep the lows out of the tail: no mud under the drone
        const fadeIn = Math.min(1, t / 0.035);       // no hard first reflection: a wash, not a slap
        d[i] = (y - lo) * fadeIn * fadeIn;
      }
    }
    return buf;
  }

  function bus(dryAmt, wetAmt) {
    const g = ctx.createGain();
    const d = ctx.createGain(); d.gain.value = dryAmt; g.connect(d); d.connect(dry);
    const w = ctx.createGain(); w.gain.value = wetAmt; g.connect(w); w.connect(revIn);
    return g;
  }
  const bedBus = bus(1.0, 0.14);
  const bellBus = bus(1.0, 0.6);
  const grainBus = bus(1.0, 0.5);
  const whooshBus = bus(1.0, 0.35);

  const mkPan = (v) => {
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = v || 0; return p; }
    const g = ctx.createGain();
    g.pan = { value: 0, setValueAtTime: NOOP, setTargetAtTime: NOOP, cancelScheduledValues: NOOP };
    return g;
  };
  const panOf = (x01) => clamp(((x01 == null ? 0.5 : x01) - 0.5) * 1.5, -0.8, 0.8);

  // one shared noise source feeds the rain, the breaths and the air
  const noise = ctx.createBufferSource();
  {
    const len = Math.floor(sr * 4);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const r = mulberry32(0x9015e);
    for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
    noise.buffer = buf; noise.loop = true; noise.start();
  }

  const now = () => ctx.currentTime;
  // One-shots are dropped while a real context is still suspended, otherwise they would
  // all pile up at the frozen clock and go off together the moment it starts.
  const canPlay = () => offline || ctx.state === 'running';

  // ------------------------------------------------------------------ pooled voices (no node churn)
  function sinePool(n, out) {
    const vs = [];
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      const p = mkPan(0);
      o.connect(g); g.connect(p); p.connect(out); o.start();
      vs.push({ o, g, p });
    }
    let k = 0;
    return (t, f, amp, tau, pan, bend) => {
      const v = vs[k]; k = (k + 1) % n;
      const fp = v.o.frequency;
      fp.cancelScheduledValues(t); fp.setValueAtTime(f, t);
      if (bend) fp.exponentialRampToValueAtTime(f * bend, t + tau * 4);
      v.p.pan.setValueAtTime(pan, t);
      const g = v.g.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(amp, t + 0.003);
      g.setTargetAtTime(0, t + 0.003, tau);
    };
  }
  function noisePool(n, out, q) {
    const vs = [];
    for (let i = 0; i < n; i++) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.value = 1000;
      const g = ctx.createGain(); g.gain.value = 0;
      const p = mkPan(0);
      noise.connect(bp); bp.connect(g); g.connect(p); p.connect(out);
      vs.push({ bp, g, p });
    }
    let k = 0;
    return () => { const v = vs[k]; k = (k + 1) % n; return v; };
  }

  const glint = sinePool(18, grainBus);          // pitched glints
  const nextDrop = noisePool(6, grainBus, 16);    // resonant noise ticks: drops on glass
  const nextWhoosh = noisePool(5, whooshBus, 1.3);

  function drop(t, f, amp, tau, pan) {
    const v = nextDrop();
    v.bp.frequency.setValueAtTime(f, t);
    v.p.pan.setValueAtTime(pan, t);
    const g = v.g.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(amp, t + 0.002);
    g.setTargetAtTime(0, t + 0.002, tau);
  }

  // continuous rain layer: noise through three tuned resonators, so the hiss has a pitch and a sheen
  const rainGain = ctx.createGain(); rainGain.gain.value = 0;
  const rainPan = mkPan(0);
  const rainTone = ctx.createBiquadFilter(); rainTone.type = 'lowpass'; rainTone.frequency.value = 3800; rainTone.Q.value = 0.4;
  {
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    noise.connect(hp);
    const mix = ctx.createGain();
    for (const [st, g] of [[25, 1.0], [28, 0.8], [31, 0.55]]) {   // D7, A7, E8
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = stepHz(st); bp.Q.value = 7;
      const pg = ctx.createGain(); pg.gain.value = g;
      hp.connect(bp); bp.connect(pg); pg.connect(mix);
    }
    mix.connect(rainTone); rainTone.connect(rainGain); rainGain.connect(rainPan); rainPan.connect(grainBus);
  }

  // ------------------------------------------------------------------ bells
  const BELL_PARTIALS = [[1, 1.0, 1.0], [1.004, 0.32, 0.9], [2.0, 0.16, 0.5], [3.01, 0.05, 0.28], [5.43, 0.03, 0.1]];
  const DARK_PARTIALS = [[1, 1.0, 1.0], [2.0, 0.1, 0.4]];
  const MAX_BELLS = 12;
  const bells = [];

  // amp: peak of the fundamental. t60: seconds to -60 dB. opts: { dark: lowpass Hz, bend: ratio, bendTime }
  function bell(t, f, amp, t60, pan, opts) {
    opts = opts || {};
    if (bells.length >= MAX_BELLS) {                 // steal the oldest
      const old = bells.shift();
      old.kill(t);
    }
    const out = ctx.createGain(); out.gain.value = 1;
    const pn = mkPan(pan);
    const nodes = [out, pn];
    let last = out;
    if (opts.dark) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opts.dark; lp.Q.value = 0.3;
      out.connect(lp); last = lp; nodes.push(lp);
    }
    last.connect(pn); pn.connect(bellBus);
    const a = amp * clamp(Math.pow(330 / f, 0.35), 0.55, 1.4);   // even out loudness across the range
    const parts = opts.dark ? DARK_PARTIALS : BELL_PARTIALS;
    const oscs = [];
    const end = t + t60 + 0.15;
    for (const [ratio, g, d] of parts) {
      const fr = f * ratio;
      if (fr > 9000) continue;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(fr, t);
      if (opts.bend) o.frequency.exponentialRampToValueAtTime(fr * opts.bend, t + (opts.bendTime || 0.8));
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0, t);
      pg.gain.linearRampToValueAtTime(a * g, t + 0.005);
      pg.gain.setTargetAtTime(0, t + 0.005, (t60 * d) / 6.9);
      o.connect(pg); pg.connect(out);
      o.start(t); o.stop(end);
      oscs.push(o); nodes.push(o, pg);
    }
    const rec = {
      kill(at) {
        out.gain.cancelScheduledValues(at);
        out.gain.setTargetAtTime(0, at, 0.02);
        for (const o of oscs) { try { o.stop(at + 0.15); } catch (_) { /* already stopped */ } }
      },
    };
    oscs[0].onended = () => {
      for (const nd of nodes) { try { nd.disconnect(); } catch (_) { /* nothing */ } }
      const i = bells.indexOf(rec); if (i >= 0) bells.splice(i, 1);
    };
    bells.push(rec);
  }

  const PERM = [0, 3, 5, 1, 4, 6, 2];
  const SIZE_BASE = [11, 8, 5];                       // small: E4..G5, medium: A3..C5, large: D3..E4
  function starHz(index, size) {
    const s = clamp(size | 0, 0, 2);
    const i = ((index | 0) % 7 + 7) % 7;
    return stepHz(SIZE_BASE[s] + PERM[i]);
  }

  // a small token bucket so a burst of events (a fast-forward, a collapse) cannot stack into a shout
  let tokens = 5, tokenT = 0;
  function allowEvent(t) {
    tokens = Math.min(5, tokens + (t - tokenT) * 12); tokenT = t;
    if (tokens < 1) return false;
    tokens -= 1; return true;
  }

  // ------------------------------------------------------------------ bed
  const BED_NOTES = { A1: 55, D2: 73.416, E2: 82.407, G2: 97.999, A2: 110, C3: 130.813, D3: 146.832, E3: 164.814, G3: 195.998, A3: 220, D4: 293.665, E4: 329.628 };
  const CHORDS = [
    { D2: 0.6, A2: 0.7, D3: 0.7, E3: 0.5, A3: 0.5, D4: 0.3 },        // D sus2 — home
    { D2: 0.55, G2: 0.65, D3: 0.6, G3: 0.5, A3: 0.4, D4: 0.26 },     // G over D
    { D2: 0.6, A2: 0.7, D3: 0.7, E3: 0.5, A3: 0.5, E4: 0.24 },
    { A1: 0.45, E2: 0.6, A2: 0.7, E3: 0.5, G3: 0.46, D4: 0.24 },     // A sus7 — the far side
    { G2: 0.62, C3: 0.66, D3: 0.4, E3: 0.5, G3: 0.46, E4: 0.24 },    // C add9 — a little light
  ];
  let bed = null, chordIdx = 0, nextChordT = 0;
  let tension = 0, tensionSet = -1, tensionT = -1;

  function startAmbient() {
    if (bed) return;
    const t = now();
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 560; filt.Q.value = 0.5;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(BED_LEVEL, t + 3.2);
    filt.connect(out); out.connect(bedBus);
    const voices = {};
    let i = 0;
    for (const name in BED_NOTES) {
      const f = BED_NOTES[name];
      const cg = ctx.createGain(); cg.gain.value = CHORDS[0][name] || 0;
      const breath = ctx.createGain(); breath.gain.value = 0.68;
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.031 + 0.0137 * ((i * 5) % 7);
      const lg = ctx.createGain(); lg.gain.value = 0.3;
      lfo.connect(lg); lg.connect(breath.gain); lfo.start(t);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f; o1.detune.value = -3;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 4.5;
      const g2 = ctx.createGain(); g2.gain.value = 0.5;
      o1.connect(cg); o2.connect(g2); g2.connect(cg);
      cg.connect(breath); breath.connect(filt);
      o1.start(t); o2.start(t);
      voices[name] = cg;
      i++;
    }
    // a high, thin shimmer that only comes forward when the map is tense
    const shimmer = ctx.createGain(); shimmer.gain.value = 0.03;
    {
      const trem = ctx.createGain(); trem.gain.value = 0.6;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
      const lg = ctx.createGain(); lg.gain.value = 0.4;
      lfo.connect(lg); lg.connect(trem.gain); lfo.start(t);
      for (const [f, g] of [[440, 1], [659.26, 0.6], [587.33, 0.35]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = (f % 7) - 3;
        const og = ctx.createGain(); og.gain.value = g;
        o.connect(og); og.connect(trem); o.start(t);
      }
      trem.connect(shimmer); shimmer.connect(out);
    }
    // air
    {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.5;
      const ag = ctx.createGain(); ag.gain.value = 0.045;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 0.02;
      lfo.connect(lg); lg.connect(ag.gain); lfo.start(t);
      noise.connect(bp); bp.connect(ag); ag.connect(out);
    }
    bed = { filt, out, voices, shimmer };
    chordIdx = 0;
    nextChordT = t + 38;
    if (!offline && typeof setInterval === 'function') setInterval(() => housekeep(now()), 2000);
  }

  function housekeep(t) {
    if (!bed) return;
    if (t >= nextChordT) {
      chordIdx = (chordIdx + 1) % CHORDS.length;
      const ch = CHORDS[chordIdx];
      for (const name in bed.voices) bed.voices[name].gain.setTargetAtTime(ch[name] || 0, t, 5.5);
      nextChordT = t + 44 + rnd() * 20;
    }
    if (t - tensionT > 0.3 && Math.abs(tension - tensionSet) > 0.01) {
      tensionT = t; tensionSet = tension;
      bed.filt.frequency.setTargetAtTime(560 + 1000 * tension, t, 1.4);
      bed.shimmer.gain.setTargetAtTime(0.03 + 0.2 * tension, t, 1.8);
    }
  }

  // ------------------------------------------------------------------ rain state
  let lastTickT = -1, burst = 0, pending = 0, pendX = 0;
  let rate = 0, rainX = 0.5, grainDebt = 0, rainSet = 0, toneSet = 0;

  function tick(info) {
    const t = now();
    const kills = (info && info.kills) || 0;
    if (info && typeof info.tension === 'number') tension = clamp(info.tension, 0, 1);
    const dt = t - lastTickT;
    if (dt < 0.005) {
      // several ticks inside one instant: a fast-forward (or a suspended clock). Keep a little, drop the rest.
      burst++;
      if (burst > 3) { pending = 0; pendX = 0; } else if (kills > 0) { pending += kills; pendX += kills * (info.killX == null ? 0.5 : info.killX); }
      return;
    }
    burst = 0;
    lastTickT = t;
    if (kills > 0) { pending += kills; pendX += kills * (info.killX == null ? 0.5 : info.killX); }
    const step = Math.min(dt, 0.1);
    const inst = Math.min(3000, pending / Math.max(step, 1 / 30));     // cancellations per second
    if (pending > 0) rainX += (pendX / pending - rainX) * 0.35;
    pending = 0; pendX = 0;
    rate += (inst - rate) * (1 - Math.exp(-step / 0.22));
    if (rate < 0.05) rate = 0;
    housekeep(t);

    if (rate > 0 || rainSet > 0) {
      const g = RAIN_LEVEL * (1 - Math.exp(-rate / 240));
      if (Math.abs(g - rainSet) > RAIN_LEVEL * 0.01 || (g === 0 && rainSet !== 0)) {
        rainSet = g;
        rainGain.gain.setTargetAtTime(g, t, 0.14);
        rainPan.pan.setTargetAtTime(panOf(rainX) * 0.6, t, 0.3);
      }
      const tone = 2600 + 3400 * (1 - Math.exp(-rate / 300));
      if (Math.abs(tone - toneSet) > 120) { toneSet = tone; rainTone.frequency.setTargetAtTime(tone, t, 0.25); }
    }
    if (rate <= 0) { grainDebt = 0; return; }

    // grains: about one per cancellation when it is sparse, saturating near 40 a second
    const grainRate = 40 * (1 - Math.exp(-rate / 45));
    grainDebt = Math.min(3, grainDebt + grainRate * step);
    const bright = Math.min(1, rate / 250);
    let made = 0;
    while (grainDebt >= 1 && made < 4) {
      grainDebt -= 1; made++;
      const gt = t + 0.008 + rnd() * step;
      const st = 20 + Math.floor(Math.pow(rnd(), 1.7 - 0.9 * bright) * 10);   // D6 .. C8, brighter when heavy
      const f = stepHz(st) * (1 + (rnd() - 0.5) * 0.018);
      const pan = clamp(panOf(rainX) + (rnd() - 0.5) * 0.6, -0.95, 0.95);
      const amp = GRAIN_LEVEL * (0.5 + 0.9 * rnd()) * (0.75 + 0.45 * bright) * clamp(Math.pow(1800 / f, 0.5), 0.6, 1.2);
      if (rnd() < 0.68) glint(gt, f, amp, 0.018 + rnd() * 0.05, pan, 0);
      else drop(gt, f * 0.5, amp * 14, 0.012 + rnd() * 0.03, pan);
    }
  }

  // ------------------------------------------------------------------ events
  function capture(starIndex, x01, size, mine) {
    if (!canPlay()) return;
    const t = now() + 0.01;
    if (!allowEvent(t)) return;
    const f = starHz(starIndex, size), pan = panOf(x01);
    if (mine) {
      bell(t, f, BELL_LEVEL, 2.8, pan);
      bell(t + 0.09, f * 1.5, BELL_LEVEL * 0.5, 2.4, pan * 0.7);
    } else {
      bell(t, f, BELL_LEVEL * 0.6, 2.4, pan);
    }
  }

  function fall(starIndex, x01, size, mine) {
    if (!canPlay()) return;
    const t = now() + 0.01;
    if (!allowEvent(t)) return;
    const f = starHz(starIndex, size);
    bell(t, f, BELL_LEVEL * (mine ? 0.85 : 0.55), 1.5, panOf(x01), { dark: Math.max(480, f * 2.2), bend: 0.962, bendTime: 0.9 });
  }

  function level(starIndex, x01, size, mine) {
    if (!canPlay()) return;
    const t = now() + 0.01;
    if (!allowEvent(t)) return;
    const f = starHz(starIndex, size), pan = panOf(x01);
    const a = BELL_LEVEL * (mine ? 0.6 : 0.36);
    bell(t, f, a, 1.3, pan);
    bell(t + 0.15, f * 2, a * 0.85, 1.9, pan);
  }

  let lastWhoosh = -1;
  function launch(x01, count, mine) {
    if (!canPlay()) return;
    const t = now() + 0.005;
    if (t - lastWhoosh < (mine ? 0.03 : 0.07)) return;
    lastWhoosh = t;
    const v = nextWhoosh();
    const n = Math.max(1, count || 1);
    const amp = (0.25 + 0.75 * Math.min(1, Math.sqrt(n / 220))) * WHOOSH_LEVEL * (mine ? 1.5 : 0.8);
    const f0 = 420 + rnd() * 160, f1 = 1000 + rnd() * 500 + 300 * Math.min(1, n / 300);
    const fp = v.bp.frequency;
    fp.cancelScheduledValues(t); fp.setValueAtTime(f0, t); fp.exponentialRampToValueAtTime(f1, t + 0.3);
    v.p.pan.setValueAtTime(panOf(x01), t);
    const g = v.g.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(amp, t + 0.11);
    g.setTargetAtTime(0, t + 0.11, 0.075);
  }

  let lastAbsorb = -1;
  function absorb(x01) {
    if (!canPlay()) return;
    const t = now();
    if (t - lastAbsorb < 0.09) return;
    lastAbsorb = t;
    glint(t + 0.005, stepHz(6 + Math.floor(rnd() * 3)), ABSORB_LEVEL, 0.03, panOf(x01), 0.9);
  }

  function ui(kind) {
    if (!canPlay()) return;
    const t = now() + 0.003;
    if (kind === 'select') glint(t, 880, UI_LEVEL, 0.03, 0, 0);
    else if (kind === 'target') glint(t, 1318.5, UI_LEVEL * 0.85, 0.025, 0, 0);
    else if (kind === 'cancel') glint(t, 587.33, UI_LEVEL * 0.85, 0.04, 0, 0.8);
    else glint(t, 1174.7, UI_LEVEL * 0.7, 0.015, 0, 0);
  }

  // a sustained voice for the endings: sine + soft triangle through an opening lowpass
  function pad(t, freqs, amp, attack, hold, tauRel, lp0, lp1, bend) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(lp0, t);
    lp.frequency.linearRampToValueAtTime(lp1, t + attack + hold * 0.5);
    lp.frequency.setTargetAtTime(lp0, t + attack + hold, tauRel);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(amp, t + attack);
    out.gain.setTargetAtTime(0, t + attack + hold, tauRel);
    lp.connect(out); out.connect(bellBus);
    const end = t + attack + hold + tauRel * 7;
    const nodes = [lp, out];
    let first = null;
    freqs.forEach(([f, g], i) => {
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.setValueAtTime(f, t); o1.detune.value = -4 + (i % 3) * 3;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(f, t); o2.detune.value = 5 - (i % 2) * 3;
      if (bend) {
        o1.frequency.exponentialRampToValueAtTime(f * bend, end);
        o2.frequency.exponentialRampToValueAtTime(f * bend, end);
      }
      const g1 = ctx.createGain(); g1.gain.value = g;
      const g2 = ctx.createGain(); g2.gain.value = g * 0.35;
      o1.connect(g1); o2.connect(g2); g1.connect(lp); g2.connect(lp);
      o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
      nodes.push(o1, o2, g1, g2);
      if (!first) first = o1;
    });
    first.onended = () => { for (const nd of nodes) { try { nd.disconnect(); } catch (_) { /* nothing */ } } };
  }

  let lastEnding = -10;
  function win() {
    if (!canPlay()) return;
    const t = now() + 0.02;
    if (t - lastEnding < 2) return;
    lastEnding = t;
    // the suspended colour finally resolves: D major, add 9
    pad(t, [[73.416, 0.5], [110, 0.6], [146.83, 0.8], [185.0, 0.6], [220, 0.6], [293.66, 0.42], [329.63, 0.28], [440, 0.14]],
      PAD_LEVEL, 1.8, 1.4, 0.85, 420, 2000, 0);
    const arp = [293.66, 440, 587.33, 739.99];
    for (let i = 0; i < arp.length; i++) bell(t + 0.45 + i * 0.27, arp[i], BELL_LEVEL * 0.5, 3.0, (i - 1.5) * 0.25);
  }

  function lose() {
    if (!canPlay()) return;
    const t = now() + 0.02;
    if (t - lastEnding < 2) return;
    lastEnding = t;
    // an open, hollow fifth that sags
    pad(t, [[73.416, 0.8], [110, 0.7], [146.83, 0.5], [220, 0.3]], PAD_LEVEL * 0.9, 0.5, 0.6, 1.1, 220, 380, 0.975);
    bell(t + 0.05, 146.83, BELL_LEVEL * 0.6, 2.2, 0, { dark: 420, bend: 0.955, bendTime: 1.6 });
  }

  function reset() {
    const t = now();
    rate = 0; pending = 0; pendX = 0; grainDebt = 0; burst = 0; rainX = 0.5;
    rainSet = 0;
    rainGain.gain.cancelScheduledValues(t);
    rainGain.gain.setTargetAtTime(0, t, 0.12);
    tension = 0;
    lastEnding = -10;
    tokens = 5;
  }

  // ------------------------------------------------------------------ transport
  function resume() {
    if (offline) return Promise.resolve(true);
    try {
      if (ctx.state === 'running') return Promise.resolve(true);
      const p = ctx.resume();
      // Without a user gesture Chrome leaves this pending forever; never make the caller wait on it.
      const settled = p && p.then ? p.then(() => {}, () => {}) : Promise.resolve();
      const timeout = new Promise((res) => setTimeout(res, 250));
      return Promise.race([settled, timeout]).then(() => ctx.state === 'running');
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function applyVolume() {
    const t = now();
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(muted ? 0 : volume, t, 0.05);
  }

  return {
    ctx,
    resume,
    running: () => ctx.state === 'running',
    setVolume(v) { volume = clamp(+v || 0, 0, 1); applyVolume(); },
    setMuted(m) { muted = !!m; applyVolume(); },
    startAmbient, tick, capture, fall, level, launch, absorb, win, lose, ui, reset,
  };
}

// Levels, measured against an offline render (see dev/audio-test.html).
const BED_LEVEL = 0.031;
const RAIN_LEVEL = 0.5;
const GRAIN_LEVEL = 0.05;
const BELL_LEVEL = 0.2;
const WHOOSH_LEVEL = 0.3;
const PAD_LEVEL = 0.07;
const ABSORB_LEVEL = 0.02;
const UI_LEVEL = 0.05;
