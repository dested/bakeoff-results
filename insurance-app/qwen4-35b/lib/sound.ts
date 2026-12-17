// Synthesized sound for film mode. No remote assets — everything is generated.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambience: { stop: () => void } | null = null;
let unlocked = false;

type AC = typeof AudioContext;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const W = window as Window & { webkitAudioContext?: AC };
  const Ctor = window.AudioContext || W.webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  return ctx;
}

export async function unlockAudio() {
  const c = getCtx();
  if (!c || !master) return;
  try {
    if (c.state === 'suspended') await c.resume();
    unlocked = c.state === 'running';
  } catch {}
}

export function audioReady(): boolean {
  return !!ctx && ctx.state === 'running';
}

function tone(
  freq: number,
  at: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; attack?: number } = {}
) {
  const c = getCtx();
  if (!c || !master || c.state !== 'running') return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  const peak = opts.gain ?? 0.12;
  const attack = opts.attack ?? 0.012;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function sfxTap() {
  tone(660, 0, 0.07, { type: 'triangle', gain: 0.05 });
}

export function sfxSaved() {
  tone(659.25, 0, 0.28, { gain: 0.1 });
  tone(987.77, 0.14, 0.4, { gain: 0.1 });
}

export function sfxSent() {
  tone(440, 0, 0.22, { gain: 0.09 });
  tone(554.37, 0.12, 0.22, { gain: 0.09 });
  tone(659.25, 0.24, 0.42, { gain: 0.11 });
}

export function sfxMessage() {
  tone(587.33, 0, 0.16, { gain: 0.1 });
  tone(880, 0.1, 0.34, { gain: 0.1 });
}

export function sfxSignalBack() {
  const c = getCtx();
  if (!c || !master || c.state !== 'running') return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(300, t0);
  osc.frequency.exponentialRampToValueAtTime(900, t0 + 0.5);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + 0.7);
}

export function sfxChime() {
  tone(523.25, 0, 0.5, { gain: 0.08 });
  tone(783.99, 0.05, 0.6, { gain: 0.06 });
}

// Soft rainy-evening ambience: filtered noise + two low warm tones.
export function startAmbience() {
  const c = getCtx();
  const m = master;
  if (!c || !m || c.state !== 'running' || ambience) return;
  const stopFns: (() => void)[] = [];

  // rain: looped noise through a lowpass
  const len = c.sampleRate * 2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
  const noise = c.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const ng = c.createGain();
  ng.gain.value = 0.018;
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(m);
  noise.start();
  stopFns.push(() => {
    try {
      noise.stop();
    } catch {}
  });

  // warm low pad
  const pad = [110, 164.81].map((f, i) => {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = i * 4;
    const g = c.createGain();
    g.gain.value = 0.012;
    o.connect(g);
    g.connect(m);
    o.start();
    stopFns.push(() => {
      try {
        o.stop();
      } catch {}
    });
    return o;
  });
  void pad;

  ambience = {
    stop: () => {
      stopFns.forEach((f) => f());
      ambience = null;
    },
  };
}

export function stopAmbience() {
  ambience?.stop();
}

export function isUnlocked() {
  return unlocked;
}