// Synthesized deep-sea audio. No samples, no CDN.
let ctx = null;
let master = null;
let musicGain = null;
let started = false;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.22;
  musicGain.connect(master);
  return ctx;
}

export function initAudio() {
  ensure();
  if (!ctx) return;
  const kick = () => {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!started) startAmbient();
  };
  kick();
  // Autoplay attempts (recorded Chrome may allow these)
  setInterval(kick, 2000);
  window.addEventListener('pointerdown', kick, { once: true });
  window.addEventListener('keydown', kick, { once: true });
  // Some browsers resume after a silent buffer is played
  try {
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');
    a.volume = 0;
    a.play().catch(() => {});
    a.onended = kick;
  } catch (_) { /* ignore */ }
}

export function isAudioRunning() {
  return ctx && ctx.state === 'running';
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.55;
}
export function toggleMute() {
  setMuted(!muted);
  return muted;
}

function tone({ freq = 220, dur = 0.12, type = 'sine', gain = 0.2, slide = 0, delay = 0, dest = null }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(dest || master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.15, gain = 0.12, freq = 800, q = 1, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  shoot(kind) {
    if (kind === 'harpoon') {
      tone({ freq: 180, dur: 0.09, type: 'square', gain: 0.12, slide: -90 });
      noise({ dur: 0.08, gain: 0.1, freq: 400 });
    } else if (kind === 'jelly') {
      tone({ freq: 520, dur: 0.07, type: 'triangle', gain: 0.1, slide: 180 });
    } else if (kind === 'sonar') {
      tone({ freq: 880, dur: 0.06, type: 'sine', gain: 0.08, slide: -220 });
    } else if (kind === 'anemone') {
      tone({ freq: 240, dur: 0.05, type: 'triangle', gain: 0.07, slide: -40 });
    } else if (kind === 'lure') {
      tone({ freq: 140, dur: 0.1, type: 'sawtooth', gain: 0.09, slide: 60 });
    } else {
      tone({ freq: 320, dur: 0.05, type: 'sawtooth', gain: 0.08, slide: -80 });
    }
  },
  hit() {
    noise({ dur: 0.05, gain: 0.07, freq: 1200, q: 2 });
  },
  die() {
    tone({ freq: 300, dur: 0.18, type: 'triangle', gain: 0.1, slide: -220 });
    noise({ dur: 0.16, gain: 0.08, freq: 700 });
  },
  build() {
    tone({ freq: 180, dur: 0.16, type: 'triangle', gain: 0.16, slide: 160 });
    tone({ freq: 360, dur: 0.12, type: 'sine', gain: 0.1, slide: 80, delay: 0.05 });
  },
  upgrade() {
    [330, 440, 550, 660].forEach((f, i) => tone({ freq: f, dur: 0.12, type: 'triangle', gain: 0.12, delay: i * 0.06 }));
  },
  sell() {
    tone({ freq: 400, dur: 0.14, type: 'triangle', gain: 0.12, slide: -200 });
  },
  leak() {
    tone({ freq: 90, dur: 0.35, type: 'sawtooth', gain: 0.18, slide: -40 });
    noise({ dur: 0.3, gain: 0.12, freq: 200 });
  },
  wave() {
    tone({ freq: 110, dur: 0.5, type: 'sine', gain: 0.14, slide: 40 });
    tone({ freq: 165, dur: 0.4, type: 'triangle', gain: 0.1, slide: 30, delay: 0.12 });
  },
  win() {
    [262, 330, 392, 523, 659].forEach((f, i) => tone({ freq: f, dur: 0.35, type: 'triangle', gain: 0.14, delay: i * 0.12 }));
  },
  lose() {
    [220, 196, 165, 130].forEach((f, i) => tone({ freq: f, dur: 0.45, type: 'sawtooth', gain: 0.12, delay: i * 0.18 }));
  },
  ui() {
    tone({ freq: 660, dur: 0.05, type: 'sine', gain: 0.08 });
  },
  error() {
    tone({ freq: 140, dur: 0.12, type: 'square', gain: 0.1, slide: -40 });
  },
};

// Slow drifting ambient bed
function startAmbient() {
  if (started || !ctx) return;
  started = true;
  const drone = (freq, g) => {
    const o = ctx.createOscillator();
    const gg = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    gg.gain.value = g;
    lfo.frequency.value = 0.05 + Math.random() * 0.04;
    lg.gain.value = freq * 0.004;
    lfo.connect(lg); lg.connect(o.frequency);
    o.connect(gg); gg.connect(musicGain);
    o.start(); lfo.start();
  };
  drone(55, 0.12);
  drone(82.5, 0.07);
  drone(110, 0.05);

  // occasional sonar ping
  const ping = () => {
    if (!muted && ctx.state === 'running') {
      tone({ freq: 620 + Math.random() * 180, dur: 0.5, type: 'sine', gain: 0.045, slide: -300, dest: musicGain });
    }
    setTimeout(ping, 4000 + Math.random() * 7000);
  };
  setTimeout(ping, 2500);
}

// Very short percussive tick used by the film for wave marks
export function tick(high = false) {
  tone({ freq: high ? 900 : 220, dur: 0.05, type: 'triangle', gain: 0.08 });
}
