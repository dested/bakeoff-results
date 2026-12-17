// Midnight Crossing — Synchronized Procedural Web Audio Soundscape
// Pure synthesis (zero external samples/files), locked to scene.glsl's 33s cycle:
//   - Cold winter mountain wind & snow-wake gusts
//   - Subtle 60Hz sodium streetlamp hum (left)
//   - Resonant cast-iron railway crossing bell synced to alternating red lamps
//   - Gate motor servo whir & horizontal stop settle thud
//   - Singing steel rails & distant warm valley train horn as headlights appear
//   - Stereo-panned heavy night train rumble & rhythmic bogie wheel clack-clack
//   - Electric high-voltage pantograph spark crackle
//   - Delicate crystalline chime on the post-train shooting star

const CYCLE_LEN = 33.0;
const CAR_PITCH = 11.75;
const TRAIN_CARS = 6;
const TRAIN_LEN = TRAIN_CARS * CAR_PITCH - 0.55;
const TRAIN_SPEED = 13.2;

function clamp(x, a, b) {
  return Math.max(a, Math.min(b, x));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash11(p) {
  p = ((p * 0.1031) % 1 + 1) % 1;
  p *= p + 33.33;
  p *= p + p;
  return ((p % 1) + 1) % 1;
}

export function createAudioEngine() {
  let ctx = null;
  let started = false;
  let masterGain = null;
  let verbSend = null;

  // Continuous beds
  let windGain = null;
  let windFilterLow = null;
  let windFilterHigh = null;
  let lampHumGain = null;
  let railSingGain = null;
  let railSingFilter = null;
  let trainRumbleGain = null;
  let trainRumbleFilter = null;
  let trainWhooshGain = null;
  let trainPan = null;
  let gateMotorGain = null;
  let gateMotorOsc = null;
  let noiseBuf = null;

  // Discrete event trackers
  let lastBellStep = -1;
  let lastHornCycle = -1;
  let lastThudCycle = -1;
  let lastStarCycle = -1;
  let lastSparkCell = -1;
  let lastBogieKey = "";

  function makeNoiseBuffer(ac, seconds = 4) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      // Pink-ish weighted white noise for natural air/wind texture
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.095;
      }
    }
    return buf;
  }

  // Snowy mountain valley stereo impulse response (soft, cold, wide reflection)
  function makeValleyReverb(ac) {
    const len = Math.floor(ac.sampleRate * 2.4);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 2.7) * (1 - Math.exp(-i / (ac.sampleRate * 0.025)));
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + raw * 0.28; // snow absorbs high frequencies softly
        d[i] = lp * 0.55;
      }
    }
    const conv = ac.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    noiseBuf = makeNoiseBuffer(ctx, 4);

    // Master bus with gentle limiter/compressor so train climax stays lush and clean
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.22;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.82;
    masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Valley reverb send bus
    const verb = makeValleyReverb(ctx);
    verbSend = ctx.createGain();
    verbSend.gain.value = 0.42;
    verbSend.connect(verb);
    verb.connect(masterGain);

    // 1. Cold Mountain Wind Bed (two stereo filtered noise layers)
    const windSrc1 = ctx.createBufferSource();
    windSrc1.buffer = noiseBuf;
    windSrc1.loop = true;
    windFilterLow = ctx.createBiquadFilter();
    windFilterLow.type = "bandpass";
    windFilterLow.frequency.value = 340;
    windFilterLow.Q.value = 1.6;

    const windSrc2 = ctx.createBufferSource();
    windSrc2.buffer = noiseBuf;
    windSrc2.loop = true;
    windSrc2.playbackRate.value = 1.37;
    windFilterHigh = ctx.createBiquadFilter();
    windFilterHigh.type = "bandpass";
    windFilterHigh.frequency.value = 1450;
    windFilterHigh.Q.value = 2.8;

    const windHighGain = ctx.createGain();
    windHighGain.gain.value = 0.16;

    windGain = ctx.createGain();
    windGain.gain.value = 0.18;

    windSrc1.connect(windFilterLow);
    windFilterLow.connect(windGain);
    windSrc2.connect(windFilterHigh);
    windFilterHigh.connect(windHighGain);
    windHighGain.connect(windGain);
    windGain.connect(masterGain);
    windGain.connect(verbSend);
    windSrc1.start();
    windSrc2.start();

    // 2. Subtle Warm Sodium Streetlamp Hum (panned left near the pole)
    const humPan = ctx.createStereoPanner();
    humPan.pan.value = -0.58;
    lampHumGain = ctx.createGain();
    lampHumGain.gain.value = 0.018;
    const hum1 = ctx.createOscillator();
    hum1.type = "sine";
    hum1.frequency.value = 60;
    const hum2 = ctx.createOscillator();
    hum2.type = "triangle";
    hum2.frequency.value = 120;
    const hum2G = ctx.createGain();
    hum2G.gain.value = 0.35;
    hum1.connect(lampHumGain);
    hum2.connect(hum2G);
    hum2G.connect(lampHumGain);
    lampHumGain.connect(humPan);
    humPan.connect(masterGain);
    hum1.start();
    hum2.start();

    // 3. Singing Steel Rails (high metallic shimmer ahead of approaching train)
    const railSrc = ctx.createBufferSource();
    railSrc.buffer = noiseBuf;
    railSrc.loop = true;
    railSingFilter = ctx.createBiquadFilter();
    railSingFilter.type = "bandpass";
    railSingFilter.frequency.value = 1280;
    railSingFilter.Q.value = 18.0;
    railSingGain = ctx.createGain();
    railSingGain.gain.value = 0.0;
    railSrc.connect(railSingFilter);
    railSingFilter.connect(railSingGain);
    railSingGain.connect(masterGain);
    railSingGain.connect(verbSend);
    railSrc.start();

    // 4. Heavy Train Rumble & Air Whoosh (stereo panned along the curved crossing!)
    trainPan = ctx.createStereoPanner();
    trainPan.pan.value = 0;

    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuf;
    rumbleSrc.loop = true;
    rumbleSrc.playbackRate.value = 0.42;
    trainRumbleFilter = ctx.createBiquadFilter();
    trainRumbleFilter.type = "lowpass";
    trainRumbleFilter.frequency.value = 140;
    trainRumbleFilter.Q.value = 2.4;
    trainRumbleGain = ctx.createGain();
    trainRumbleGain.gain.value = 0.0;

    // Deep steel engine drone under the rumble
    const subOsc = ctx.createOscillator();
    subOsc.type = "sawtooth";
    subOsc.frequency.value = 46;
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = "lowpass";
    subFilter.frequency.value = 92;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.24;
    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(trainRumbleGain);

    rumbleSrc.connect(trainRumbleFilter);
    trainRumbleFilter.connect(trainRumbleGain);
    trainRumbleGain.connect(trainPan);

    const whooshSrc = ctx.createBufferSource();
    whooshSrc.buffer = noiseBuf;
    whooshSrc.loop = true;
    const whooshFilt = ctx.createBiquadFilter();
    whooshFilt.type = "bandpass";
    whooshFilt.frequency.value = 540;
    whooshFilt.Q.value = 0.9;
    trainWhooshGain = ctx.createGain();
    trainWhooshGain.gain.value = 0.0;
    whooshSrc.connect(whooshFilt);
    whooshFilt.connect(trainWhooshGain);
    trainWhooshGain.connect(trainPan);

    trainPan.connect(masterGain);
    trainPan.connect(verbSend);
    rumbleSrc.start();
    subOsc.start();
    whooshSrc.start();

    // 5. Gate Mechanical Motor Whir (panned slightly right toward near crossing post)
    const gatePan = ctx.createStereoPanner();
    gatePan.pan.value = 0.42;
    gateMotorOsc = ctx.createOscillator();
    gateMotorOsc.type = "sawtooth";
    gateMotorOsc.frequency.value = 132;
    const gateFilt = ctx.createBiquadFilter();
    gateFilt.type = "bandpass";
    gateFilt.frequency.value = 280;
    gateFilt.Q.value = 2.5;
    gateMotorGain = ctx.createGain();
    gateMotorGain.gain.value = 0.0;
    gateMotorOsc.connect(gateFilt);
    gateFilt.connect(gateMotorGain);
    gateMotorGain.connect(gatePan);
    gatePan.connect(masterGain);
    gateMotorOsc.start();

    started = true;
  }

  // Synthesize one authentic cast-iron railway crossing bell strike (*kang!*)
  function triggerCrossingBell(now, panValue) {
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = panValue;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(0.14, now + 0.004);
    bus.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);

    // Classic Japanese / alpine cast-iron gong bell inharmonic partials
    const base = 715;
    const ratios = [1.0, 2.015, 2.758, 3.842, 5.14];
    const amps   = [0.46, 0.28, 0.16, 0.08, 0.04];
    const decays = [0.56, 0.42, 0.28, 0.16, 0.09];

    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * ratios[i], now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(amps[i], now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + decays[i]);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + decays[i] + 0.03);
    }

    // Crisp metallic clapper strike transient
    const click = ctx.createBufferSource();
    click.buffer = noiseBuf;
    const cf = ctx.createBiquadFilter();
    cf.type = "bandpass";
    cf.frequency.value = 2600;
    cf.Q.value = 3.5;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.16, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    click.connect(cf);
    cf.connect(cg);
    cg.connect(bus);
    click.start(now);
    click.stop(now + 0.025);

    bus.connect(pan);
    pan.connect(masterGain);
    pan.connect(verbSend);
  }

  // Warm distant mountain railway chime horn echoing down the snowy valley
  function triggerTrainHorn(now, dir) {
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = -0.52 * dir;

    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(680, now);
    filt.frequency.linearRampToValueAtTime(920, now + 0.8);
    filt.frequency.linearRampToValueAtTime(520, now + 2.6);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(0.085, now + 0.35);
    bus.gain.setValueAtTime(0.082, now + 1.45);
    bus.gain.exponentialRampToValueAtTime(0.0005, now + 2.8);

    // Classic warm three-chime Japanese mountain sleeper horn (D#4, F#4, B4)
    const freqs = [311.13, 369.99, 493.88];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      // Subtle Doppler pitch glide
      osc.frequency.setValueAtTime(freqs[i] * 1.008, now);
      osc.frequency.linearRampToValueAtTime(freqs[i] * 0.992, now + 2.7);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.42 : 0.29;
      osc.connect(g);
      g.connect(filt);
      osc.start(now);
      osc.stop(now + 2.85);
    }

    filt.connect(bus);
    bus.connect(pan);
    pan.connect(verbSend);
    pan.connect(masterGain);
  }

  // Heavy steel wheel-over-rail-joint double clack-clack!
  function triggerBogieClack(now, panVal) {
    if (!ctx) return;
    for (let axle = 0; axle < 2; axle++) {
      const t0 = now + axle * 0.115;
      const pan = ctx.createStereoPanner();
      pan.pan.value = clamp(panVal, -0.7, 0.7);

      // Low woody/iron impact
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(145, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.065);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.24, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
      osc.connect(og);
      og.connect(pan);
      osc.start(t0);
      osc.stop(t0 + 0.09);

      // Metallic flange ring transient
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuf;
      const nf = ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 980;
      nf.Q.value = 3.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.22, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
      nSrc.connect(nf);
      nf.connect(ng);
      ng.connect(pan);
      nSrc.start(t0, Math.random() * 2.0, 0.07);

      pan.connect(masterGain);
    }
  }

  // Gate arm horizontal settle thud
  function triggerGateThud(now) {
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = 0.38;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(pan);
    pan.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // High-voltage electric cyan pantograph arc snap
  function triggerPantographSpark(now, panVal) {
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(panVal, -0.8, 0.8);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 4200;
    hp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(hp);
    hp.connect(g);
    g.connect(pan);
    pan.connect(masterGain);
    pan.connect(verbSend);
    src.start(now, Math.random() * 2.0, 0.11);
  }

  // Subtle crystalline twilight harmonic shimmer when the shooting star glides past
  function triggerStarShimmer(now) {
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = -0.35;
    const notes = [1174.66, 1567.98, 2093.0]; // D6, G6, C7 whisper
    notes.forEach((f, i) => {
      const t0 = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.024, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0003, t0 + 1.85);
      osc.connect(g);
      g.connect(pan);
      osc.start(t0);
      osc.stop(t0 + 1.9);
    });
    pan.connect(verbSend);
  }

  return {
    start() {
      init();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    },

    update(t, mouseX, mouseY, mouseBoost) {
      if (!started || !ctx || ctx.state !== "running") return;

      const now = ctx.currentTime;
      const cycleIdx = Math.floor(t / CYCLE_LEN);
      const ct = t % CYCLE_LEN;
      const dir = cycleIdx % 2 === 0 ? 1.0 : -1.0;

      // Train kinematics (mirrors scene.glsl identically)
      const trainHeadS = dir * (ct - 13.7) * TRAIN_SPEED;
      const trainTailS = trainHeadS - dir * TRAIN_LEN;
      const sMin = Math.min(trainHeadS, trainTailS);
      const sMax = Math.max(trainHeadS, trainTailS);
      const distToZero = Math.max(0, Math.max(sMin, -sMax));
      const trainNear = Math.exp(-distToZero * distToZero * 0.0085);
      const trainCenterS = 0.5 * (trainHeadS + trainTailS);

      // 1. Dynamic winter wind modulation + passing train wake gust
      const windGust = 0.15 + 0.06 * Math.sin(t * 0.43) + 0.04 * Math.sin(t * 1.11 + 1.2) + 0.22 * trainNear;
      windGain.gain.setTargetAtTime(windGust, now, 0.08);
      windFilterLow.frequency.setTargetAtTime(290 + 160 * Math.sin(t * 0.31) + 280 * trainNear, now, 0.1);
      windFilterHigh.frequency.setTargetAtTime(1250 + 550 * Math.sin(t * 0.57) + 700 * trainNear, now, 0.1);

      // Pointer subtly shifts stereo wind warmth / lantern intimacy
      lampHumGain.gain.setTargetAtTime(0.014 + 0.008 * (1 - mouseX) + 0.005 * mouseBoost, now, 0.1);

      // 2. Singing steel rails as the train curves in from afar
      const approachEnv = smoothstep(7.5, 13.2, ct) * (1 - smoothstep(14.5, 19.5, ct));
      railSingGain.gain.setTargetAtTime(approachEnv * 0.055, now, 0.08);
      railSingFilter.frequency.setTargetAtTime(1180 + 260 * approachEnv, now, 0.1);

      // 3. Heavy stereo-panned train rumble & aerodynamic whoosh
      const trainPresence = Math.exp(-distToZero * distToZero * 0.0014);
      const panTarget = clamp(trainCenterS / 32.0, -0.88, 0.88);
      trainPan.pan.setTargetAtTime(panTarget, now, 0.06);
      trainRumbleGain.gain.setTargetAtTime(trainPresence * 0.58, now, 0.06);
      trainRumbleFilter.frequency.setTargetAtTime(95 + 165 * trainNear, now, 0.08);
      trainWhooshGain.gain.setTargetAtTime(trainNear * 0.34, now, 0.05);

      // 4. Gate servo motor hum while lowering (3.5..7.9) or rising (26.4..29.8)
      const gateMoving =
        (ct > 3.5 && ct < 7.9) ? 1.0 :
        (ct > 26.4 && ct < 29.8) ? 0.85 : 0.0;
      gateMotorGain.gain.setTargetAtTime(gateMoving * 0.032, now, 0.05);
      gateMotorOsc.frequency.setTargetAtTime(ct < 15.0 ? 128 : 146, now, 0.08);

      // 5. Cast-iron crossing bell strikes locked to alternating red flashers (2.5 Hz)
      if (ct >= 2.4 && ct <= 26.7) {
        const bellStep = Math.floor((ct - 2.4) * 2.5) + cycleIdx * 1000;
        if (bellStep !== lastBellStep) {
          lastBellStep = bellStep;
          const altPan = (bellStep % 2 === 0) ? 0.34 : 0.24;
          triggerCrossingBell(now, altPan);
        }
      }

      // 6. Gate settle thud
      if (ct >= 7.82 && ct < 8.4 && lastThudCycle !== cycleIdx) {
        lastThudCycle = cycleIdx;
        triggerGateThud(now);
      }

      // 7. Distant warm valley train horn as headlights sweep around the pine bend
      if (ct >= 9.0 && ct < 9.8 && lastHornCycle !== cycleIdx) {
        lastHornCycle = cycleIdx;
        triggerTrainHorn(now, dir);
      }

      // 8. Rhythmic wheel-over-crossing clack-clack for every passing car bogie!
      const sFromHeadAtCrossing = trainHeadS * dir;
      if (sFromHeadAtCrossing > 0.0 && sFromHeadAtCrossing < TRAIN_LEN) {
        const carIdx = Math.floor(sFromHeadAtCrossing / CAR_PITCH);
        const sc = sFromHeadAtCrossing - carIdx * CAR_PITCH;
        const bogieHalf = sc < 5.6 ? 0 : 1;
        const bogiePos = bogieHalf === 0 ? 2.0 : 9.2;
        if (Math.abs(sc - bogiePos) < 0.75) {
          const key = `${cycleIdx}_${carIdx}_${bogieHalf}`;
          if (key !== lastBogieKey) {
            lastBogieKey = key;
            triggerBogieClack(now, -0.08 * dir);
          }
        }
      }

      // 9. Electric cyan pantograph spark crackle synced to shader's spCell
      const pantoS = trainHeadS - dir * (CAR_PITCH * 1.35);
      if (Math.abs(pantoS) < 22.0) {
        const spCell = Math.floor(t * 7.5);
        if (spCell !== lastSparkCell) {
          lastSparkCell = spCell;
          if (hash11(spCell + cycleIdx * 19.3) > 0.62 || Math.abs(Math.abs(pantoS) - 1.2) < 1.8) {
            triggerPantographSpark(now, clamp(pantoS / 22.0, -0.7, 0.7));
          }
        }
      }

      // 10. Quiet crystalline shooting-star chime at ct = 27.6s
      if (ct >= 27.55 && ct < 28.2 && lastStarCycle !== cycleIdx) {
        lastStarCycle = cycleIdx;
        triggerStarShimmer(now);
      }
    },
  };
}
