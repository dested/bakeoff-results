/**
 * Every sound is made on the spot with Web Audio: nothing to download, works with no signal.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rainNodes: { gain: GainNode; stop: () => void } | null = null;

let quiet = false;
/** Settings can turn the app's sounds off. */
export function setQuiet(on: boolean) {
  quiet = on;
  if (on && rainNodes) sfx.rain(false);
}

function ac(): AudioContext | null {
  if (quiet) return null;
  try {
    if (!ctx) {
      const C: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = 1.2;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

if (typeof window !== 'undefined') {
  // for checking from outside whether the browser let the sound start
  (window as any).__sound = () => (ctx ? ctx.state : 'none');
  // and for recording the mix in a test: returns a MediaStream of everything that is played
  (window as any).__soundTap = () => {
    const a = ac();
    if (!a || !master) return null;
    const dest = a.createMediaStreamDestination();
    master.connect(dest);
    return dest.stream;
  };
  const wake = () => ac();
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake, { passive: true });
}

function note(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine', slideTo?: number) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseBuffer(a: AudioContext, seconds: number) {
  const buf = a.createBuffer(2, Math.floor(a.sampleRate * seconds), a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04; // a little brown, a little white
      d[i] = last * 2.4 + w * 0.22;
    }
  }
  return buf;
}

function burst(at: number, dur: number, gain: number, freq: number, q = 1) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + at;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, dur + 0.05);
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  unlock() {
    ac();
  },
  /** a press: the stand-in for a haptic tick */
  tick() {
    note(1250, 0, 0.045, 0.05, 'triangle', 820);
  },
  tock() {
    note(420, 0, 0.09, 0.09, 'sine', 260);
  },
  /** sent / paid: a small rising pair, like a ship's bell */
  chime() {
    note(659.25, 0, 0.55, 0.16, 'sine');
    note(1318.5, 0, 0.3, 0.03, 'sine');
    note(987.77, 0.16, 0.9, 0.17, 'sine');
    note(1975.5, 0.16, 0.5, 0.03, 'sine');
  },
  /** something needs attention, gently */
  low() {
    note(311, 0, 0.28, 0.12, 'sine');
    note(233, 0.2, 0.4, 0.12, 'sine');
  },
  /** a message arrived */
  ding() {
    note(880, 0, 0.35, 0.13, 'sine');
    note(1174.7, 0.11, 0.5, 0.13, 'sine');
  },
  shutter() {
    burst(0, 0.05, 0.35, 3200, 0.8);
    burst(0.075, 0.07, 0.28, 1800, 0.8);
  },
  /** evening rain, for the film */
  rain(on: boolean, level = 0.16) {
    const a = ac();
    if (!a || !master) return;
    if (!on) {
      if (rainNodes) {
        const r = rainNodes;
        r.gain.gain.cancelScheduledValues(a.currentTime);
        r.gain.gain.setTargetAtTime(0.0001, a.currentTime, 0.8);
        setTimeout(() => r.stop(), 3500);
        rainNodes = null;
      }
      return;
    }
    if (rainNodes) {
      rainNodes.gain.gain.setTargetAtTime(level, a.currentTime, 0.8);
      return;
    }
    const src = a.createBufferSource();
    src.buffer = noiseBuffer(a, 4);
    src.loop = true;
    const hp = a.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 500;
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7200;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.setTargetAtTime(level, a.currentTime, 0.6);
    // a slow swell so it breathes like weather, not like static
    const lfo = a.createOscillator();
    const lfoGain = a.createGain();
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = level * 0.3;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    // low rumble of rain on a car roof
    const roof = a.createBufferSource();
    roof.buffer = noiseBuffer(a, 3);
    roof.loop = true;
    const roofLp = a.createBiquadFilter();
    roofLp.type = 'lowpass';
    roofLp.frequency.value = 260;
    const roofGain = a.createGain();
    roofGain.gain.value = 0.9;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    roof.connect(roofLp);
    roofLp.connect(roofGain);
    roofGain.connect(g);
    g.connect(master);
    src.start();
    roof.start();
    lfo.start();
    rainNodes = {
      gain: g,
      stop: () => {
        try {
          src.stop();
          roof.stop();
          lfo.stop();
        } catch {}
      },
    };
  },
  /** a squelch of police radio */
  radio() {
    burst(0, 0.12, 0.2, 1500, 3);
    note(1040, 0.13, 0.09, 0.05, 'square');
    burst(0.24, 0.3, 0.12, 1900, 5);
  },
  /** a warm chord when things turn out all right */
  swell() {
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      const a = ac();
      if (!a || !master) return;
      const t = a.currentTime + i * 0.05;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.9);
      g.gain.linearRampToValueAtTime(0.0001, t + 4.2);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 4.4);
    });
  },
};
