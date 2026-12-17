// A little sound for the film. Everything is made in the browser with the
// Web Audio API, so there is nothing to download and nothing to go wrong.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let started = false;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      const c = new Ctor();
      const g = c.createGain();
      g.gain.value = 0.0001;
      g.connect(c.destination);
      ctx = c;
      master = g;
    } catch {
      return null;
    }
  }
  return ctx;
}

function noiseBuffer(c: AudioContext, seconds = 2) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    d[i] = last * 3.5;
  }
  return buf;
}

export function startSound() {
  if (started) return;
  const c = ac();
  if (!c || !master) return;
  started = true;
  const out = master;

  const resume = () => { if (c.state === 'suspended') c.resume().catch(() => {}); };
  resume();
  // the browser will not let sound start without a touch, so ask a few times
  // and then stop asking
  [400, 1200, 3000, 6000].forEach((ms) => setTimeout(resume, ms));
  ['pointerdown', 'keydown', 'mousemove', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, resume, { passive: true }));

  // a low, slow pad: the sound of a quiet office in the early morning
  const now = c.currentTime;
  out.gain.setValueAtTime(0.0001, now);
  out.gain.exponentialRampToValueAtTime(0.05, now + 4);

  const padGain = c.createGain();
  padGain.gain.value = 0.22;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.6;
  padGain.connect(filter);
  filter.connect(out);

  [98, 147, 196.5].forEach((f, i) => {
    const o = c.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.value = i === 2 ? 0.05 : 0.11;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.017;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    o.connect(g);
    g.connect(padGain);
    o.start(now);
    lfo.start(now);
  });

  // the sound of the room: very soft filtered noise
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 4);
  src.loop = true;
  const nf = c.createBiquadFilter();
  nf.type = 'bandpass';
  nf.frequency.value = 620;
  nf.Q.value = 0.4;
  const ng = c.createGain();
  ng.gain.value = 0.05;
  src.connect(nf); nf.connect(ng); ng.connect(out);
  src.start(now);
}

function blip(freq: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const c = ac();
  if (!c || !master) return;
  if (c.state !== 'running') return;   // the browser has not let sound out yet
  const out = master;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g); g.connect(out);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

export function clickSound() { blip(880, 0.05, 0.05, 'triangle'); }
export function typeSound() { blip(1500, 0.02, 0.02, 'square'); }
export function goodSound() {
  blip(660, 0.12, 0.06, 'sine');
  setTimeout(() => blip(990, 0.18, 0.05, 'sine'), 90);
}
export function badSound() { blip(220, 0.18, 0.06, 'sawtooth'); }

// Browsers only let sound play after the page has been touched, so the film
// asks for it politely and says so if it was refused.
export function soundRunning(): boolean {
  return !!ctx && ctx.state === 'running';
}

export function wakeSound() {
  const c = ac();
  if (!c) return false;
  if (c.state === 'suspended') c.resume().catch(() => {});
  return c.state === 'running';
}
