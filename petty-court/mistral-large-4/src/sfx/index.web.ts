// All sound is synthesized in code with Web Audio — no audio files on web.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const live = new Map<string, () => void>();

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function unlock() {
  ac();
}

function noiseBuffer(c: AudioContext, dur: number) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function env(g: GainNode, t0: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

function osc(type: OscillatorType, freq: number, t0: number, dur: number, peak: number, freqEnd?: number) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  env(g, t0, peak, 0.005, dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(t0: number, dur: number, peak: number, filterFreq: number, type: BiquadFilterType = "lowpass", q = 1) {
  const c = ac();
  if (!c || !master) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur + 0.1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterFreq;
  f.Q.value = q;
  const g = c.createGain();
  env(g, t0, peak, 0.004, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.1);
}

const builders: Record<string, (c: AudioContext, t0: number) => (() => void) | void> = {
  gavel: (c, t) => {
    [0, 0.3, 0.62].forEach((dt) => {
      noise(t + dt, 0.09, 0.9, 1800, "bandpass", 2);
      osc("sine", 160, t + dt, 0.12, 0.7, 70);
    });
  },
  pop: (c, t) => {
    osc("square", 520, t, 0.07, 0.25, 240);
    noise(t, 0.05, 0.2, 3000, "highpass");
  },
  tick: (c, t) => {
    osc("sine", 1150, t, 0.05, 0.4, 900);
  },
  stamp: (c, t) => {
    osc("sine", 120, t, 0.22, 1.0, 45);
    noise(t, 0.16, 0.7, 900, "lowpass");
  },
  fanfare: (c, t) => {
    const notes: [number, number][] = [
      [523, 0], [659, 0.12], [784, 0.24], [1047, 0.38],
      [784, 0.55], [1047, 0.68], [1319, 0.85],
    ];
    notes.forEach(([f, dt]) => {
      osc("triangle", f, t + dt, 0.22, 0.32);
      osc("square", f / 2, t + dt, 0.22, 0.12);
    });
    noise(t + 0.85, 0.5, 0.12, 6000, "highpass");
  },
  boo: (c, t) => {
    osc("sawtooth", 300, t, 1.3, 0.3, 140);
    osc("sawtooth", 302, t, 1.3, 0.2, 138);
    for (let i = 0; i < 14; i++) noise(t + Math.random() * 1.2, 0.12, 0.06, 500 + Math.random() * 800);
  },
  trombone: (c, t) => {
    const o = c.createOscillator();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 700;
    o.type = "sawtooth";
    o.frequency.setValueAtTime(233, t);
    o.frequency.linearRampToValueAtTime(196, t + 0.5);
    o.frequency.linearRampToValueAtTime(208, t + 1.0);
    o.frequency.linearRampToValueAtTime(180, t + 1.6);
    env(g, t, 0.35, 0.08, 1.7);
    o.connect(f).connect(g).connect(master!);
    o.start(t);
    o.stop(t + 1.8);
  },
  applause: (c, t) => {
    for (let i = 0; i < 40; i++) {
      noise(t + Math.random() * 1.4, 0.07, 0.12, 2500 + Math.random() * 3000, "bandpass", 1.5);
    }
  },
  drumroll: (c, t) => {
    // returns stop handle
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 4);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.15);
    // roll: amplitude tremolo
    const lfo = c.createOscillator();
    const lfoG = c.createGain();
    lfo.frequency.value = 28;
    lfoG.gain.value = 0.28;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(f).connect(g).connect(master!);
    src.start(t);
    lfo.start(t);
    return () => {
      try { src.stop(); lfo.stop(); } catch {}
    };
  },
};

export async function play(name: string, opts: { loop?: boolean } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + 0.02;
  if (name === "drumroll") {
    const stop = builders.drumroll(c, t);
    if (stop) live.set("drumroll", stop);
    return;
  }
  builders[name]?.(c, t);
  if (name === "gavel") pop0();
}
function pop0() {}

export async function stop(name: string) {
  const s = live.get(name);
  if (s) {
    s();
    live.delete(name);
  }
}

export async function setMuted(_m: boolean) {}
