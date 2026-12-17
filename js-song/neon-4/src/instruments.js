'use strict';

const {
  SR,
  TWO_PI,
  clamp,
  midiToFreq,
  blepSaw,
  blepPulse,
  triWave,
  SVF,
  LadderFilter,
  Biquad,
  ADSR,
  StereoChorus,
} = require('./dsp');

// Helper: constant-power stereo pan (-1 = left, 0 = center, +1 = right)
function panGains(pan) {
  const p = clamp(pan, -1.0, 1.0);
  const angle = (p + 1.0) * Math.PI * 0.25;
  return [Math.cos(angle), Math.sin(angle)];
}

// ============================================================================
// INSTRUMENT 1: 80s ANALOG DRUM MACHINE & PERCUSSION
// Voices: kick, snare, clap, hatClosed, hatOpen (with choke), shaker,
//         tomHi, tomMid, tomLo, crash, riser
// ============================================================================

function renderDrums(events, totalSamples, prng) {
  const kickL = new Float32Array(totalSamples);
  const kickR = new Float32Array(totalSamples);
  const snareTomL = new Float32Array(totalSamples);
  const snareTomR = new Float32Array(totalSamples);
  const percL = new Float32Array(totalSamples);
  const percR = new Float32Array(totalSamples);

  // Pre-sort events by time so hi-hat choke works accurately
  const sorted = events.slice().sort((a, b) => a.time - b.time);

  // Find next closed hat time for every open hat so pedal choke sounds real
  const nextClosedHatAfter = new Map();
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].type === 'hatOpen') {
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[j].type === 'hatClosed' || sorted[j].type === 'hatOpen') {
          nextClosedHatAfter.set(sorted[i], sorted[j].time);
          break;
        }
      }
    }
  }

  const rng = prng.fork('drums');

  for (let idx = 0; idx < sorted.length; idx++) {
    const ev = sorted[idx];
    const startIdx = Math.round(ev.time * SR);
    if (startIdx < 0 || startIdx >= totalSamples) continue;
    const vel = clamp(ev.vel ?? 0.9, 0.05, 1.2);

    if (ev.type === 'kick') {
      // Punchy 80s analog synthwave kick: two-stage pitch drop + sub body + crisp beater click
      const dur = 0.34;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const toneHz = ev.toneHz ?? 9500; // allows filtered kick during intro/build
      const lp = new Biquad();
      lp.setType('lowpass', toneHz, 0.72);
      const clickBp = new Biquad();
      clickBp.setType('bandpass', 2600, 1.4);

      let phase = 0.0;
      const basePitch = 46.5 + rng.range(-0.4, 0.4);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        // Fast punch sweep + warm chest settle
        const freq = basePitch + 124.0 * Math.exp(-t / 0.012) + 26.0 * Math.exp(-t / 0.052);
        phase += (TWO_PI * freq) / SR;

        // Smooth 1.2ms attack avoids DC click, controlled punchy decay
        const att = t < 0.0012 ? t / 0.0012 : 1.0;
        const bodyEnv = att * Math.exp(-t / 0.148) * (1.0 - Math.exp(-Math.max(dur - t, 0) / 0.014));
        const body = Math.sin(phase) + 0.12 * Math.sin(phase * 2.0) * Math.exp(-t / 0.030);

        // Controlled beater click (warm snap, never plastic)
        const clickEnv = Math.exp(-t / 0.0038);
        const click = clickBp.process(rng.signed()) * clickEnv * 0.44 + Math.sin(TWO_PI * 1750 * t) * Math.exp(-t / 0.0020) * 0.14;

        let s = (body * bodyEnv * 1.15 + click * (0.50 + 0.45 * vel)) * vel;
        s = Math.tanh(s * 1.24) * 0.88;
        if (toneHz < 9000) s = lp.process(s);

        kickL[startIdx + i] += s;
        kickR[startIdx + i] += s;
      }
    } else if (ev.type === 'snare') {
      // 80s LinnDrum / Analog Studio Snare: pitched shell + resonant snappy wires
      const isGhost = vel < 0.48;
      const dur = isGhost ? 0.15 : 0.29;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);

      const wireHp = new Biquad(); wireHp.setType('highpass', isGhost ? 1350 : 980, 0.707);
      const wirePeak = new Biquad(); wirePeak.setType('peaking', 2850, 1.2, isGhost ? 1.5 : 3.5);
      const wireLp = new Biquad(); wireLp.setType('lowpass', 7600, 0.707);

      let p1 = 0.0, p2 = 0.0;
      const shellBase = (ev.pitch ?? 172.0) + rng.range(-2.0, 2.0);
      const [gL, gR] = panGains(ev.pan ?? 0.0);

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const att = t < 0.0008 ? t / 0.0008 : 1.0;

        // Tuned shell thump (pitch sweep gives punch)
        const f1 = shellBase + 85.0 * Math.exp(-t / 0.011);
        const f2 = shellBase * 1.84 + 50.0 * Math.exp(-t / 0.009);
        p1 += (TWO_PI * f1) / SR;
        p2 += (TWO_PI * f2) / SR;
        const shellEnv = att * Math.exp(-t / (isGhost ? 0.042 : 0.068));
        const shell = (Math.sin(p1) * 0.78 + Math.sin(p2) * 0.25) * shellEnv;

        // Crisp snare wires (white noise shaped)
        const wireDecay = isGhost ? 0.048 : 0.115;
        const wireEnv = att * (0.45 * Math.exp(-t / 0.024) + 0.55 * Math.exp(-t / wireDecay));
        const nRaw = rng.signed();
        const wires = wireLp.process(wirePeak.process(wireHp.process(nRaw))) * wireEnv;

        // Subtle crack transient
        const crack = Math.sin(TWO_PI * 1180 * t) * Math.exp(-t / 0.0035) * 0.22;

        const mix = (shell * 0.88 + wires * 0.72 + crack) * vel;
        const shaped = Math.tanh(mix * (isGhost ? 1.0 : 1.38)) * 0.78;
        const endFade = t > dur - 0.015 ? (dur - t) / 0.015 : 1.0;

        snareTomL[startIdx + i] += shaped * endFade * gL;
        snareTomR[startIdx + i] += shaped * endFade * gR;
      }
    } else if (ev.type === 'clap') {
      // Classic 80s multi-tap stereo handclap
      const dur = 0.26;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const bpL = new Biquad(); bpL.setType('bandpass', 1420, 1.05);
      const bpR = new Biquad(); bpR.setType('bandpass', 1520, 1.05);
      const hpL = new Biquad(); hpL.setType('highpass', 720, 0.707);
      const hpR = new Biquad(); hpR.setType('highpass', 720, 0.707);

      const taps = [0.0, 0.0095, 0.019, 0.029];
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        let env = 0.0;
        for (let k = 0; k < taps.length; k++) {
          const dt = t - taps[k];
          if (dt >= 0) {
            const dec = k === taps.length - 1 ? 0.072 : 0.009;
            env += Math.exp(-dt / dec) * (k === taps.length - 1 ? 0.75 : 0.55);
          }
        }
        const sL = hpL.process(bpL.process(rng.signed())) * env * vel * 0.75;
        const sR = hpR.process(bpR.process(rng.signed())) * env * vel * 0.75;
        const endFade = t > dur - 0.02 ? (dur - t) / 0.02 : 1.0;
        snareTomL[startIdx + i] += Math.tanh(sL * 1.4) * 0.55 * endFade;
        snareTomR[startIdx + i] += Math.tanh(sR * 1.4) * 0.55 * endFade;
      }
    } else if (ev.type === 'hatClosed' || ev.type === 'hatOpen') {
      // 6-oscillator 808 metallic square cluster + crisp air noise + pedal choke
      const isOpen = ev.type === 'hatOpen';
      const maxDur = isOpen ? (ev.dur ?? 0.36) : (ev.dur ?? 0.062);
      const chokeTime = isOpen ? nextClosedHatAfter.get(ev) : null;
      const chokeRel = chokeTime != null ? Math.max(0.03, chokeTime - ev.time) : maxDur;
      const actualDur = Math.min(maxDur, chokeRel + 0.016);
      const len = Math.min(Math.round(actualDur * SR), totalSamples - startIdx);

      const hp = new Biquad(); hp.setType('highpass', 5800, 0.75);
      const bp = new Biquad(); bp.setType('peaking', 8400, 1.1, 2.2);
      const lp = new Biquad(); lp.setType('lowpass', 12000, 0.707);

      // 6 inharmonic metallic frequencies
      const freqs = [298.0, 421.5, 547.2, 628.8, 817.4, 1054.0];
      const ph = new Float64Array(6);
      for (let k = 0; k < 6; k++) ph[k] = rng.next();

      const [gL, gR] = panGains(ev.pan ?? 0.34);
      const decayTau = isOpen ? 0.145 : (0.019 + 0.016 * (ev.openness ?? 0.35));

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const att = t < 0.0012 ? t / 0.0012 : 1.0;
        let metal = 0.0;
        for (let k = 0; k < 6; k++) {
          ph[k] += freqs[k] / SR;
          if (ph[k] >= 1.0) ph[k] -= 1.0;
          metal += ph[k] < 0.5 ? 1.0 : -1.0;
        }
        metal *= 0.14;
        const src = metal * 0.58 + rng.signed() * 0.42;
        const filt = lp.process(bp.process(hp.process(src)));

        let env = att * Math.exp(-t / decayTau);
        // Smooth pedal choke if closed hat hits
        if (isOpen && t > chokeRel) {
          env *= Math.max(0.0, 1.0 - (t - chokeRel) / 0.014);
        }
        const endFade = t > actualDur - 0.008 ? Math.max(0.0, (actualDur - t) / 0.008) : 1.0;
        const out = filt * env * endFade * vel * (isOpen ? 0.36 : 0.32);

        percL[startIdx + i] += out * gL;
        percR[startIdx + i] += out * gR;
      }
    } else if (ev.type === 'shaker') {
      // Softly swelling bead shaker / tambourine shimmer
      const dur = 0.085;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const hp = new Biquad(); hp.setType('highpass', 5400, 0.707);
      const bp = new Biquad(); bp.setType('bandpass', 8800, 1.4);
      const [gL, gR] = panGains(ev.pan ?? -0.38);

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const att = t < 0.014 ? Math.pow(t / 0.014, 1.4) : 1.0;
        const dec = t >= 0.014 ? Math.exp(-(t - 0.014) / 0.024) : 1.0;
        const s = (bp.process(rng.signed()) * 0.75 + hp.process(rng.signed()) * 0.25) * att * dec * vel * 0.24;
        percL[startIdx + i] += s * gL;
        percR[startIdx + i] += s * gR;
      }
    } else if (ev.type === 'tomHi' || ev.type === 'tomMid' || ev.type === 'tomLo') {
      // Iconic 80s Simmons/Linn pitch-sweeping stereo toms!
      const cfg = ev.type === 'tomHi'
        ? { fStart: 255, fEnd: 152, pan: -0.45, dec: 0.18 }
        : ev.type === 'tomMid'
          ? { fStart: 192, fEnd: 112, pan: 0.02, dec: 0.22 }
          : { fStart: 138, fEnd: 74, pan: 0.48, dec: 0.27 };

      const dur = cfg.dec * 2.4;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const [gL, gR] = panGains(ev.pan ?? cfg.pan);
      const stickBp = new Biquad(); stickBp.setType('bandpass', 2200, 1.3);
      let ph = 0.0;

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const att = t < 0.0012 ? t / 0.0012 : 1.0;
        const freq = cfg.fEnd + (cfg.fStart - cfg.fEnd) * Math.exp(-t / 0.055);
        ph += (TWO_PI * freq) / SR;

        const bodyEnv = att * Math.exp(-t / cfg.dec);
        const body = (Math.sin(ph) * 0.85 + Math.sin(ph * 2.0) * 0.18 * Math.exp(-t / 0.06)) * bodyEnv;
        const stick = stickBp.process(rng.signed()) * Math.exp(-t / 0.012) * 0.42;
        const endFade = t > dur - 0.02 ? (dur - t) / 0.02 : 1.0;
        const s = Math.tanh((body + stick) * 1.35 * vel) * 0.68 * endFade;

        snareTomL[startIdx + i] += s * gL;
        snareTomR[startIdx + i] += s * gR;
      }
    } else if (ev.type === 'crash') {
      // Shimmering wide stereo metallic crash cymbal with natural high-frequency tail darkening
      const dur = ev.dur ?? 2.8;
      const attSec = ev.attackSec ?? 0.008;
      const startLp = ev.lpHz ?? 9800;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const hpL = new Biquad(); hpL.setType('highpass', 2400, 0.707);
      const hpR = new Biquad(); hpR.setType('highpass', 2550, 0.707);
      const lpL = new SVF();
      const lpR = new SVF();

      const freqs = [311.2, 437.8, 571.3, 694.1, 883.7, 1129.4, 1492.0, 1987.3];
      const ph = new Float64Array(8);
      for (let k = 0; k < 8; k++) ph[k] = rng.next();

      const [gL, gR] = panGains(ev.pan ?? -0.15);

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const att = t < attSec ? t / attSec : 1.0;
        let mL = 0.0, mR = 0.0;
        for (let k = 0; k < 8; k++) {
          ph[k] += freqs[k] / SR;
          if (ph[k] >= 1.0) ph[k] -= 1.0;
          const v = ph[k] < 0.5 ? 1.0 : -1.0;
          if (k & 1) mL += v; else mR += v;
        }
        if ((i & 31) === 0) {
          // Bronze cymbal warms up smoothly as it decays
          const fc = 3200 + (startLp - 3200) * Math.exp(-t / (dur * 0.42));
          lpL.setParams(fc, 0.72);
          lpR.setParams(fc * 1.03, 0.72);
        }
        const nL = rng.signed() * 0.48 + mL * 0.14;
        const nR = rng.signed() * 0.48 + mR * 0.14;
        const env = att * (0.32 * Math.exp(-t / 0.24) + 0.68 * Math.exp(-t / (dur * 0.34)));
        const endFade = t > dur - 0.18 ? Math.max(0.0, (dur - t) / 0.18) : 1.0;
        const outL = lpL.processLP(hpL.process(nL)) * env * endFade * vel * 0.26;
        const outR = lpR.processLP(hpR.process(nR)) * env * endFade * vel * 0.26;

        percL[startIdx + i] += outL * (0.7 + 0.3 * gL);
        percR[startIdx + i] += outR * (0.7 + 0.3 * gR);
      }
    } else if (ev.type === 'riser') {
      // Silky cinematic sweeping noise riser (gentle Q avoids whistling resonance)
      const dur = ev.dur ?? 2.0;
      const len = Math.min(Math.round(dur * SR), totalSamples - startIdx);
      const svfL = new SVF();
      const svfR = new SVF();

      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const p = t / dur; // 0 -> 1
        if ((i & 15) === 0) {
          const fc = 280.0 * Math.pow(20.0, p * p); // sweeps 280 Hz -> ~5.6 kHz
          const q = 0.95 + 1.05 * p;
          svfL.setParams(fc, q);
          svfR.setParams(fc * 1.05, q);
        }
        const env = Math.pow(p, 2.2) * (p > 0.97 ? (1.0 - p) / 0.03 : 1.0);
        const sL = svfL.processBP(rng.signed()) * env * vel * 0.22;
        const sR = svfR.processBP(rng.signed()) * env * vel * 0.22;
        percL[startIdx + i] += sL;
        percR[startIdx + i] += sR;
      }
    }
  }

  return { kickL, kickR, snareTomL, snareTomR, percL, percR };
}

// ============================================================================
// INSTRUMENT 2: ANALOG MOOG/PROPHET SUB-SAW BASS (Monophonic w/ Legato Glide)
// ============================================================================

function renderBass(notes, totalSamples, cutoffCurveFn, prng) {
  const outL = new Float32Array(totalSamples);
  const outR = new Float32Array(totalSamples);
  if (!notes.length) return { L: outL, R: outR };

  const sorted = notes.slice().sort((a, b) => a.time - b.time);
  const ladder = new LadderFilter();
  const rng = prng.fork('bass');

  let curFreq = midiToFreq(sorted[0].midi);
  let targetFreq = curFreq;
  let ph1 = 0.0, ph2 = 0.27, phSub = 0.0;
  let ampEnv = 0.0;
  let filtEnv = 0.0;
  let noteIdx = 0;
  let curNote = null;
  let curVel = 0.8;
  let noteEndSample = -1;
  let glideCoef = 0.0;

  const detuneRatio = Math.pow(2.0, 6.5 / 1200.0); // +6.5 cents analog richness
  const attCoef = Math.exp(-1.0 / (0.003 * SR));
  const relCoef = Math.exp(-1.0 / (0.042 * SR));

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SR;

    // Trigger next note(s)
    while (noteIdx < sorted.length && Math.round(sorted[noteIdx].time * SR) <= i) {
      const n = sorted[noteIdx++];
      const isLegato = n.glide && curNote && i <= noteEndSample + Math.round(0.03 * SR);
      curNote = n;
      targetFreq = midiToFreq(n.midi);
      curVel = clamp(n.vel ?? 0.85, 0.2, 1.15);
      noteEndSample = Math.round((n.time + n.dur) * SR);
      if (isLegato) {
        const gMs = n.glideMs ?? 55;
        glideCoef = Math.exp(-1.0 / ((gMs * 0.001) * SR));
      } else {
        curFreq = targetFreq;
        glideCoef = 0.0;
        // Re-trigger snappy filter pluck (keep oscillator phase free-running like analog!)
        filtEnv = 1.0;
      }
      // Subtle random analog pitch drift (±1.5 cents)
      targetFreq *= Math.pow(2.0, rng.range(-1.5, 1.5) / 1200.0);
    }

    if (glideCoef > 0.0) {
      curFreq = targetFreq + glideCoef * (curFreq - targetFreq);
    } else {
      curFreq = targetFreq;
    }

    const gate = curNote !== null && i < noteEndSample;
    if (gate) {
      ampEnv = 1.0 + attCoef * (ampEnv - 1.0);
    } else {
      ampEnv = ampEnv * relCoef;
    }

    // Filter decay envelope
    const filtDecSec = curNote && curNote.decay ? curNote.decay : 0.16;
    filtEnv *= Math.exp(-1.0 / (filtDecSec * SR));

    if (ampEnv < 1e-5) continue;

    const dt1 = curFreq / SR;
    const dt2 = (curFreq * detuneRatio) / SR;
    // Smart sub-octave reinforcement: stays firmly in the 42–95 Hz sweet spot!
    const subFreq = curFreq > 94.0 ? curFreq * 0.5 : curFreq;
    const dtSub = subFreq / SR;

    ph1 += dt1; if (ph1 >= 1.0) ph1 -= 1.0;
    ph2 += dt2; if (ph2 >= 1.0) ph2 -= 1.0;
    phSub += dtSub; if (phSub >= 1.0) phSub -= 1.0;

    const saw1 = blepSaw(ph1, dt1);
    const saw2 = blepSaw(ph2, dt2);
    const sub = Math.sin(TWO_PI * phSub);

    const raw = (saw1 * 0.42 + saw2 * 0.34 + sub * 0.58);

    const macroCut = cutoffCurveFn ? cutoffCurveFn(t) : 480.0;
    const envDepth = (curNote && curNote.envAmt ? curNote.envAmt : 980.0) * (0.50 + 0.55 * curVel);
    const cutoff = clamp(macroCut + filtEnv * envDepth, 80.0, 4400.0);
    const res = curNote && curNote.res != null ? curNote.res : 0.17;

    const filtered = ladder.process(raw, cutoff, res, 1.28);
    // Pure fundamental sub weight underneath post-filter for deep authoritative bottom
    const sig = (filtered * 0.80 + sub * 0.30) * ampEnv * (0.45 + 0.55 * curVel) * 0.74;

    outL[i] = sig;
    outR[i] = sig;
  }

  return { L: outL, R: outR };
}

// ============================================================================
// INSTRUMENT 3: JUNO-60 WARM STEREO CHORUSED PAD (Polyphonic Analog Polysynth)
// ============================================================================

function renderPad(notes, totalSamples, cutoffCurveFn, prng) {
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);
  const rng = prng.fork('pad');

  for (let idx = 0; idx < notes.length; idx++) {
    const n = notes[idx];
    const att = n.attack ?? 0.22;
    const rel = n.release ?? 0.95;
    const env = new ADSR(att, 0.45, 0.84, rel);
    const totalDur = n.dur + rel * 2.2;
    const startIdx = Math.max(0, Math.round(n.time * SR));
    const endIdx = Math.min(totalSamples, startIdx + Math.round(totalDur * SR));
    if (startIdx >= totalSamples) continue;

    const baseFreq = midiToFreq(n.midi) * Math.pow(2.0, rng.range(-3.5, 3.5) / 1200.0);
    const freq2 = baseFreq * Math.pow(2.0, rng.range(4.0, 8.0) / 1200.0);
    const vel = clamp(n.vel ?? 0.7, 0.15, 1.1);
    const [gL, gR] = panGains(n.pan ?? rng.range(-0.38, 0.38));

    let ph1 = rng.next();
    let ph2 = rng.next();
    let phSub = rng.next();
    let pwmPhase = rng.next() * TWO_PI;
    const pwmInc = (TWO_PI * rng.range(0.32, 0.58)) / SR;

    const svf = new SVF();
    // Pre-set filter
    const dt1 = baseFreq / SR;
    const dt2 = freq2 / SR;
    const dtSub = (baseFreq * 0.5) / SR;

    for (let i = startIdx; i < endIdx; i++) {
      const tLocal = (i - startIdx) / SR;
      const tAbs = i / SR;
      const e = env.eval(tLocal, n.dur);
      if (e <= 1e-5) continue;

      ph1 += dt1; if (ph1 >= 1.0) ph1 -= 1.0;
      ph2 += dt2; if (ph2 >= 1.0) ph2 -= 1.0;
      phSub += dtSub; if (phSub >= 1.0) phSub -= 1.0;
      pwmPhase += pwmInc;

      const pw = 0.5 + 0.24 * Math.sin(pwmPhase);
      const saw = blepSaw(ph1, dt1);
      const pulse = blepPulse(ph2, dt2, pw);
      const sub = triWave(phSub) * 0.22;

      const raw = (saw * 0.45 + pulse * 0.42 + sub);

      const macroCut = cutoffCurveFn ? cutoffCurveFn(tAbs) : 1450.0;
      // Gentle filter swell on chord entry
      const fCut = clamp(macroCut * (0.72 + 0.38 * e), 180.0, 7200.0);
      // Update filter params every 8 samples for speed (completely smooth!)
      if (((i - startIdx) & 7) === 0) {
        svf.setParams(fCut, 0.92);
      }

      const s = svf.processLP(raw) * e * vel * 0.21;
      L[i] += s * gL;
      R[i] += s * gR;
    }
  }

  // Signature Roland Juno-60 Stereo BBD Chorus!
  const chorus = new StereoChorus({ baseMs: 9.2, depthMs: 3.9, rateHz: 0.44, mix: 0.56, toneHz: 6400 });
  chorus.processBlock(L, R);

  return { L, R };
}

// ============================================================================
// INSTRUMENT 4: DX7-STYLE 4-OP FM ELECTRIC PIANO / CRYSTAL KEYS
// ============================================================================

function renderFMEP(notes, totalSamples, prng) {
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);
  const rng = prng.fork('fmep');

  for (let idx = 0; idx < notes.length; idx++) {
    const n = notes[idx];
    const rel = n.release ?? 0.65;
    const totalDur = n.dur + rel * 2.4;
    const startIdx = Math.max(0, Math.round(n.time * SR));
    const endIdx = Math.min(totalSamples, startIdx + Math.round(totalDur * SR));
    if (startIdx >= totalSamples) continue;

    const vel = clamp(n.vel ?? 0.78, 0.15, 1.15);
    const freq = midiToFreq(n.midi) * Math.pow(2.0, rng.range(-2.0, 2.0) / 1200.0);
    // Natural wide piano stereo spread (low left, high right) + slight organic drift
    const autoPan = clamp(((n.midi - 62) / 24.0) * 0.58 + rng.range(-0.08, 0.08), -0.68, 0.68);
    const [gL, gR] = panGains(n.pan ?? autoPan);

    // Pair A: Warm Rhodes/EP body (1:1 ratio)
    const fCarA = freq;
    const fModA = freq * 1.0;
    // Pair B: Shimmering DX7 crystalline tine (1:14 ratio, slight stereo detune!)
    const fCarB = freq + 0.75;
    const fModB = freq * 14.0;
    // Key scaling: higher notes decay faster and have softer high-harmonic tine index
    const keyScale = clamp(1.25 - (n.midi - 48) / 48.0, 0.45, 1.25);

    const idxA0 = (1.35 + 1.15 * vel) * keyScale;
    const idxB0 = (0.32 + 0.72 * vel * vel) * clamp(keyScale, 0.4, 1.0);

    let phCarA = 0.0, phModA = 0.0;
    let phCarB = 0.25, phModB = 0.0;
    const incCarA = (TWO_PI * fCarA) / SR;
    const incModA = (TWO_PI * fModA) / SR;
    const incCarB = (TWO_PI * fCarB) / SR;
    const incModB = (TWO_PI * fModB) / SR;

    const bodyTau = (1.85 * keyScale);
    const modATau = 0.92 * keyScale;
    const tineTau = 0.115 * keyScale;

    for (let i = startIdx; i < endIdx; i++) {
      const t = (i - startIdx) / SR;
      // Fast percussive hammer attack (2.5ms)
      const att = t < 0.0025 ? t / 0.0025 : 1.0;
      let amp;
      if (t <= n.dur) {
        amp = att * Math.exp(-t / bodyTau);
      } else {
        const atRel = Math.exp(-n.dur / bodyTau);
        amp = atRel * Math.exp(-(t - n.dur) / (rel * 0.35));
      }
      if (amp < 1e-5) continue;

      const idxA = idxA0 * Math.exp(-t / modATau);
      const idxB = idxB0 * Math.exp(-t / tineTau);

      const mA = Math.sin(phModA) * idxA;
      const mB = Math.sin(phModB) * idxB;

      const cA = Math.sin(phCarA + mA);
      const cB = Math.sin(phCarB + mB) * Math.exp(-t / (0.85 * keyScale));

      phCarA += incCarA; phModA += incModA;
      phCarB += incCarB; phModB += incModB;

      // Subtle classic electric piano stereo tremolo
      const trem = 1.0 + 0.06 * Math.sin(TWO_PI * 2.1 * (i / SR));
      const sig = (cA * 0.68 + cB * 0.34) * amp * vel * 0.24 * trem;

      L[i] += sig * gL;
      R[i] += sig * gR;
    }
  }

  // Warm gentle stereo chorus for shimmering 80s DX7 polish
  const chorus = new StereoChorus({ baseMs: 6.5, depthMs: 2.2, rateHz: 0.55, mix: 0.34, toneHz: 8500 });
  chorus.processBlock(L, R);

  return { L, R };
}

// ============================================================================
// INSTRUMENT 5: SPARKLING ANALOG 16TH-NOTE ARPEGGIATOR / PLUCK
// ============================================================================

function renderArp(notes, totalSamples, cutoffCurveFn, prng) {
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);
  const rng = prng.fork('arp');

  for (let idx = 0; idx < notes.length; idx++) {
    const n = notes[idx];
    const rel = n.release ?? 0.14;
    const env = new ADSR(0.0025, 0.11, 0.18, rel);
    const totalDur = n.dur + rel * 2.2;
    const startIdx = Math.max(0, Math.round(n.time * SR));
    const endIdx = Math.min(totalSamples, startIdx + Math.round(totalDur * SR));
    if (startIdx >= totalSamples) continue;

    const vel = clamp(n.vel ?? 0.75, 0.15, 1.15);
    const freq1 = midiToFreq(n.midi) * Math.pow(2.0, rng.range(-2.5, 2.5) / 1200.0);
    const freq2 = freq1 * Math.pow(2.0, 5.5 / 1200.0);
    const dt1 = freq1 / SR;
    const dt2 = freq2 / SR;

    // Expressive stereo dance centered left of center while ping-pong delay bounces right!
    const pan = n.pan ?? (-0.28 + 0.26 * Math.sin(idx * 0.85));
    const [gL, gR] = panGains(pan);

    let ph1 = rng.next();
    let ph2 = rng.next();
    const svf = new SVF();
    const filtTau = 0.068 + 0.055 * vel;

    for (let i = startIdx; i < endIdx; i++) {
      const tLocal = (i - startIdx) / SR;
      const tAbs = i / SR;
      const e = env.eval(tLocal, n.dur);
      if (e <= 1e-5) continue;

      ph1 += dt1; if (ph1 >= 1.0) ph1 -= 1.0;
      ph2 += dt2; if (ph2 >= 1.0) ph2 -= 1.0;

      const osc = blepSaw(ph1, dt1) * 0.56 + blepPulse(ph2, dt2, 0.34) * 0.44;
      const macroCut = cutoffCurveFn ? cutoffCurveFn(tAbs) : 1900.0;
      const fEnv = Math.exp(-tLocal / filtTau);
      const fc = clamp(macroCut * 0.42 + macroCut * 1.45 * fEnv * (0.55 + 0.55 * vel), 260.0, 9200.0);
      if (((i - startIdx) & 3) === 0) {
        svf.setParams(fc, 1.65);
      }

      const s = svf.processLP(osc) * e * vel * 0.27;
      L[i] += s * gL;
      R[i] += s * gR;
    }
  }

  return { L, R };
}

// ============================================================================
// INSTRUMENT 6: EXPRESSIVE SOARING ANALOG LEAD SYNTH (Monophonic Hook Voice)
// Features: Legato portamento, pitch-bend scoop, delayed vibrato, ladder filter
// ============================================================================

function renderLead(notes, totalSamples, prng, opts = {}) {
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);
  if (!notes.length) return { L, R };

  const sorted = notes.slice().sort((a, b) => a.time - b.time);
  const ladder = new LadderFilter();
  const rng = prng.fork(opts.seedTag ?? 'lead');

  const [gL, gR] = panGains(opts.pan ?? 0.0);
  const detuneCents = opts.detuneCents ?? 7.5;
  const detUp = Math.pow(2.0, detuneCents / 1200.0);
  const detDn = Math.pow(2.0, -detuneCents / 1200.0);
  const brightScale = opts.brightScale ?? 1.0;
  const gainScale = opts.gainScale ?? 1.0;

  let curFreq = midiToFreq(sorted[0].midi);
  let targetFreq = curFreq;
  let ph1 = 0.0, ph2 = 0.31, ph3 = 0.67;
  let vibPhase = 0.0;
  let ampEnv = 0.0;
  let filtEnv = 0.0;
  let noteAge = 0.0;
  let noteIdx = 0;
  let curNote = null;
  let curVel = 0.85;
  let noteEndSample = -1;
  let glideCoef = 0.0;
  let bendSemis = 0.0;
  let bendTau = 0.055;

  const attCoef = Math.exp(-1.0 / (0.014 * SR));
  const relCoef = Math.exp(-1.0 / (0.145 * SR));
  const vibInc = (TWO_PI * (opts.vibHz ?? 5.55)) / SR;

  for (let i = 0; i < totalSamples; i++) {
    while (noteIdx < sorted.length && Math.round(sorted[noteIdx].time * SR) <= i) {
      const n = sorted[noteIdx++];
      const wasActive = curNote !== null && i <= noteEndSample + Math.round(0.05 * SR);
      const isLegato = (n.glide || wasActive) && !n.staccato;
      curNote = n;
      targetFreq = midiToFreq(n.midi) * Math.pow(2.0, rng.range(-1.8, 1.8) / 1200.0);
      curVel = clamp(n.vel ?? 0.88, 0.25, 1.15);
      noteEndSample = Math.round((n.time + n.dur) * SR);
      noteAge = 0.0;
      bendSemis = n.bend ?? 0.0; // e.g., -2 semitones scooping up smoothly!
      bendTau = n.bendTau ?? 0.052;

      if (isLegato) {
        const gMs = n.glideMs ?? 62;
        glideCoef = Math.exp(-1.0 / ((gMs * 0.001) * SR));
        filtEnv = Math.max(filtEnv, 0.55);
      } else {
        curFreq = targetFreq;
        glideCoef = 0.0;
        filtEnv = 1.0;
      }
    }

    if (glideCoef > 0.0) {
      curFreq = targetFreq + glideCoef * (curFreq - targetFreq);
    } else {
      curFreq = targetFreq;
    }

    const gate = curNote !== null && i < noteEndSample;
    if (gate) {
      ampEnv = 1.0 + attCoef * (ampEnv - 1.0);
    } else {
      ampEnv *= relCoef;
    }

    filtEnv *= Math.exp(-1.0 / (0.28 * SR));
    noteAge += 1.0 / SR;

    if (ampEnv < 1e-5) continue;

    // Delayed expressive vibrato: fades in smoothly after 175ms like a real mod wheel (controlled depth!)
    const vibDelay = 0.175;
    const vibRamp = clamp((noteAge - vibDelay) / 0.36, 0.0, 1.0);
    const vibDepthCents = (curNote && curNote.vib != null ? curNote.vib : 12.0) * vibRamp * vibRamp;
    vibPhase += vibInc;
    const vibRatio = Math.pow(2.0, (Math.sin(vibPhase) * vibDepthCents) / 1200.0);

    // Expressive pitch-bend scoop on note attack
    const bendOffset = bendSemis * Math.exp(-noteAge / bendTau);
    const bendRatio = Math.pow(2.0, bendOffset / 12.0);

    const f = curFreq * vibRatio * bendRatio;
    const dt1 = (f * detUp) / SR;
    const dt2 = (f * detDn) / SR;
    const dt3 = f / SR;

    ph1 += dt1; if (ph1 >= 1.0) ph1 -= 1.0;
    ph2 += dt2; if (ph2 >= 1.0) ph2 -= 1.0;
    ph3 += dt3; if (ph3 >= 1.0) ph3 -= 1.0;

    // Creamy singing Prophet/Jupiter lead: twin detuned saws + warm vocal pulse + fundamental body
    const pw = 0.40 + 0.07 * Math.sin(vibPhase * 0.25);
    const raw = blepSaw(ph1, dt1) * 0.40 + blepSaw(ph2, dt2) * 0.38 + blepPulse(ph3, dt3, pw) * 0.24 + triWave(ph3) * 0.16;

    // Velocity + phrase swell brightness (silky & warm, never piercing on high notes!)
    const swell = 1.0 + 0.14 * vibRamp;
    const baseCut = (1350.0 + 1650.0 * curVel) * brightScale * swell;
    const fc = clamp(baseCut + filtEnv * 1850.0 * brightScale, 420.0, 7200.0);

    const filtered = ladder.process(raw, fc, 0.18, 1.22);
    const sig = filtered * ampEnv * (0.45 + 0.55 * curVel) * 0.46 * gainScale;

    L[i] += sig * gL;
    R[i] += sig * gR;
  }

  return { L, R };
}

// ============================================================================
// INSTRUMENT 7: HEROIC 80s ANALOG POLY-BRASS (OB-Xa / Prophet Brass Ensemble)
// ============================================================================

function renderBrass(notes, totalSamples, prng) {
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);
  const rng = prng.fork('brass');

  for (let idx = 0; idx < notes.length; idx++) {
    const n = notes[idx];
    const att = n.attack ?? 0.068;
    const rel = n.release ?? 0.36;
    const env = new ADSR(att, 0.25, 0.78, rel);
    const totalDur = n.dur + rel * 2.2;
    const startIdx = Math.max(0, Math.round(n.time * SR));
    const endIdx = Math.min(totalSamples, startIdx + Math.round(totalDur * SR));
    if (startIdx >= totalSamples) continue;

    const vel = clamp(n.vel ?? 0.85, 0.2, 1.15);
    const baseFreq = midiToFreq(n.midi) * Math.pow(2.0, rng.range(-3.0, 3.0) / 1200.0);
    const [gL, gR] = panGains(n.pan ?? rng.range(-0.55, 0.55));

    const det1 = Math.pow(2.0, -10.5 / 1200.0);
    const det2 = Math.pow(2.0, 10.5 / 1200.0);

    let ph0 = rng.next();
    let ph1 = rng.next();
    let ph2 = rng.next();
    const svf = new SVF();

    for (let i = startIdx; i < endIdx; i++) {
      const tLocal = (i - startIdx) / SR;
      const e = env.eval(tLocal, n.dur);
      if (e <= 1e-5) continue;

      // Iconic analog brass lip-buzz upward pitch scoop (~-32 cents -> 0 over 32ms)
      const scoopRatio = Math.pow(2.0, (-0.32 * Math.exp(-tLocal / 0.028)) / 12.0);
      const f = baseFreq * scoopRatio;
      const dt0 = f / SR;
      const dt1 = (f * det1) / SR;
      const dt2 = (f * det2) / SR;

      ph0 += dt0; if (ph0 >= 1.0) ph0 -= 1.0;
      ph1 += dt1; if (ph1 >= 1.0) ph1 -= 1.0;
      ph2 += dt2; if (ph2 >= 1.0) ph2 -= 1.0;

      const raw = (blepSaw(ph0, dt0) * 0.40 + blepSaw(ph1, dt1) * 0.30 + blepSaw(ph2, dt2) * 0.30);

      // Characteristic brassy filter bloom: opens over ~75ms then settles warm
      const bloom = (1.0 - Math.exp(-tLocal / 0.065)) * (0.65 + 0.35 * Math.exp(-tLocal / 0.35));
      const fc = clamp(520.0 + (2600.0 + 1800.0 * vel) * bloom * e, 300.0, 7400.0);
      if (((i - startIdx) & 3) === 0) {
        svf.setParams(fc, 1.35);
      }

      const s = Math.tanh(svf.processLP(raw) * 1.25) * e * vel * 0.19;
      L[i] += s * gL;
      R[i] += s * gR;
    }
  }

  // Light wide stereo chorus for OB-Xa ensemble glue
  const chorus = new StereoChorus({ baseMs: 7.5, depthMs: 2.8, rateHz: 0.38, mix: 0.38, toneHz: 7200 });
  chorus.processBlock(L, R);

  return { L, R };
}

module.exports = {
  renderDrums,
  renderBass,
  renderPad,
  renderFMEP,
  renderArp,
  renderLead,
  renderBrass,
};
