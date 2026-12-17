type SoundName = 'tick' | 'gavel' | 'ding' | 'fanfare' | 'trombone' | 'whoosh' | 'tense' | 'slam';

let ctx: AudioContext | null = null;

function getCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { ctx = null; }
  }
  return ctx;
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.12, when?: number) {
  const c = getCtx();
  if (!c) return;
  const t = when ?? c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + duration);
}

function noiseBurst(duration: number, volume = 0.08, when?: number) {
  const c = getCtx();
  if (!c) return;
  const t = when ?? c.currentTime;
  const bufSize = c.sampleRate * duration;
  const buf = c.createBuffer(1, bufSize, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-(i / bufSize) * 6);
  const n = c.createBufferSource();
  n.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(volume, t);
  n.connect(g);
  g.connect(c.destination);
  n.start(t);
  n.stop(t + duration);
}

export async function play(name: SoundName, opts: { loop?: boolean; volume?: number } = {}) {
  const c = getCtx();
  if (!c) return;
  switch (name) {
    case 'tick': tone(1100, 0.08, 'square', 0.15); break;
    case 'gavel': tone(110, 0.25, 'sawtooth', 0.25); noiseBurst(0.03, 0.15); break;
    case 'ding': tone(900, 0.4, 'sine', 0.18); setTimeout(() => tone(1100, 0.4, 'sine', 0.12), 60); break;
    case 'fanfare': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.16, c.currentTime + i * 0.13)); break;
    case 'trombone': {
      const start = c.currentTime;
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(220, start);
      o.frequency.exponentialRampToValueAtTime(70, start + 0.8);
      g.gain.setValueAtTime(0.2, start); g.gain.exponentialRampToValueAtTime(0.001, start + 0.8);
      o.connect(g); g.connect(c.destination);
      o.start(start); o.stop(start + 0.8);
      break;
    }
    case 'whoosh': noiseBurst(0.45, 0.12); break;
    case 'tense':
      if (opts.loop !== false) {
        tone(82.5, 2, 'sine', 0.10);
        setTimeout(() => tone(110, 2, 'sine', 0.08), 2000);
      }
      break;
    case 'slam': tone(55, 0.2, 'sawtooth', 0.3); break;
  }
}

let tenseLoopId: any = null;
export function stopTense() {
  if (tenseLoopId) { clearInterval(tenseLoopId); tenseLoopId = null; }
}
export async function playTense() {
  stopTense();
  const c = getCtx();
  if (!c) return;
  let i = 0;
  tenseLoopId = setInterval(() => {
    tone(82.5 + (i % 2) * 27.5, 1.6, 'sine', 0.09);
    i++;
  }, 1600);
}
export async function gavelSlam() {
  await play('gavel');
  await play('slam');
}
