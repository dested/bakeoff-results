// Web stand-in for haptics: tiny synthesized sounds (Web Audio), no audio files, works offline.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let rainNodes: { stop: () => void } | null = null;

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx!.createGain();
      master!.gain.value = 0.9;
      master!.connect(ctx!.destination);
      // a meter, so the sound can be checked without ears (window.__hpLevel())
      const an = ctx!.createAnalyser();
      an.fftSize = 1024;
      master!.connect(an);
      const buf = new Float32Array(an.fftSize);
      (window as any).__hpLevel = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        return Math.sqrt(sum / buf.length);
      };
    } catch {
      return null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function unlock() {
  ensure();
}
if (typeof window !== 'undefined') {
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) =>
    window.addEventListener(ev, unlock, { capture: true, passive: true } as any)
  );
  // Try straight away too: some browsers/recorders allow it.
  setTimeout(unlock, 0);
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(freq: number, at: number, dur: number, peak: number, type: OscillatorType = 'sine', glideTo?: number) {
  const c = ensure();
  if (!c || !master || !enabled) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  env(g, t, peak, 0.012, dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function bell(freq: number, at: number, peak: number, dur = 0.9) {
  tone(freq, at, dur, peak, 'sine');
  tone(freq * 2.01, at, dur * 0.5, peak * 0.35, 'sine');
  tone(freq * 3.97, at, dur * 0.25, peak * 0.12, 'sine');
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.04 * w) / 1.04; // brown-ish
    d[i] = w * 0.5 + last * 6;
  }
  return buf;
}

export const sound = {
  setEnabled(on: boolean) {
    enabled = on;
    if (!on) this.rain(false);
  },
  tick() {
    tone(1650, 0, 0.05, 0.05, 'triangle', 1100);
  },
  card() {
    tone(520, 0, 0.18, 0.06, 'sine');
    tone(780, 0.07, 0.25, 0.05, 'sine');
  },
  success() {
    bell(659.25, 0, 0.11, 0.8);
    bell(830.6, 0.13, 0.11, 0.8);
    bell(987.8, 0.26, 0.12, 1.2);
  },
  sent() {
    const c = ensure();
    if (!c || !master || !enabled) return;
    // soft whoosh then chime
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.7);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
    const g = c.createGain();
    env(g, t, 0.07, 0.15, 0.4);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.7);
    bell(783.99, 0.35, 0.1, 0.9);
    bell(1174.66, 0.5, 0.1, 1.4);
  },
  message() {
    bell(880, 0, 0.12, 0.9);
    bell(659.25, 0.18, 0.12, 1.2);
  },
  offline() {
    tone(440, 0, 0.35, 0.08, 'sine', 330);
    tone(330, 0.22, 0.5, 0.08, 'sine', 247);
  },
  online() {
    tone(392, 0, 0.3, 0.08, 'sine');
    tone(587.33, 0.16, 0.5, 0.09, 'sine');
  },
  warn() {
    tone(300, 0, 0.35, 0.09, 'triangle', 240);
  },
  rain(on: boolean) {
    if (!on) {
      rainNodes?.stop();
      rainNodes = null;
      return;
    }
    const c = ensure();
    if (!c || !master || !enabled || rainNodes) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 4);
    src.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.085, c.currentTime + 2.5);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start();
    rainNodes = {
      stop() {
        try {
          g.gain.cancelScheduledValues(c.currentTime);
          g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.6);
          src.stop(c.currentTime + 1.7);
        } catch {}
      },
    };
  },
  /** a soft warm chord that swells and fades: the "relief" when signal returns */
  pad(freqs: number[], seconds = 6, level = 0.022) {
    const c = ensure();
    if (!c || !master || !enabled) return;
    const t = c.currentTime;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + seconds * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    lp.connect(g);
    g.connect(master);
    for (const f of freqs) {
      for (const detune of [-5, 5]) {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.detune.value = detune;
        o.connect(lp);
        o.start(t);
        o.stop(t + seconds + 0.1);
      }
    }
  },
  state(): string {
    return ctx ? ctx.state : 'none';
  },
};
