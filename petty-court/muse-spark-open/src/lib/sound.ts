// WebAudio-based sound synthesis — no remote assets, no native deps
let ctx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function playGavel() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  // Two knocks
  [0, 0.18].forEach((off) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(180, t + off);
    o.frequency.exponentialRampToValueAtTime(60, t + off + 0.12);
    g.gain.setValueAtTime(0.9, t + off);
    g.gain.exponentialRampToValueAtTime(0.01, t + off + 0.25);
    o.connect(g).connect(c.destination);
    o.start(t + off);
    o.stop(t + off + 0.3);
    // click
    const n = c.createOscillator();
    const ng = c.createGain();
    n.type = "square";
    n.frequency.setValueAtTime(800, t + off);
    ng.gain.setValueAtTime(0.15, t + off);
    ng.gain.exponentialRampToValueAtTime(0.01, t + off + 0.05);
    n.connect(ng).connect(c.destination);
    n.start(t + off);
    n.stop(t + off + 0.06);
  });
}

export function playDrumroll() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 14; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(80 + Math.random() * 30, t + i * 0.08);
    g.gain.setValueAtTime(0.25, t + i * 0.08);
    g.gain.exponentialRampToValueAtTime(0.01, t + i * 0.08 + 0.07);
    o.connect(g).connect(c.destination);
    o.start(t + i * 0.08);
    o.stop(t + i * 0.08 + 0.08);
  }
}

export function playFanfare(isGuilty: boolean) {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const notes = isGuilty ? [261, 311, 392, 523] : [392, 440, 523, 659];
  notes.forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(freq, t + i * 0.12);
    g.gain.setValueAtTime(0.4, t + i * 0.12);
    g.gain.exponentialRampToValueAtTime(0.01, t + i * 0.12 + 0.3);
    o.connect(g).connect(c.destination);
    o.start(t + i * 0.12);
    o.stop(t + i * 0.12 + 0.35);
  });
  if (!isGuilty) {
    // extra sparkle
    [659, 784].forEach((freq, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, t + 0.6 + i * 0.08);
      g.gain.setValueAtTime(0.3, t + 0.6 + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.6 + i * 0.08 + 0.4);
      o.connect(g).connect(c.destination);
      o.start(t + 0.6 + i * 0.08);
      o.stop(t + 0.6 + i * 0.08 + 0.5);
    });
  }
}

export function playTap() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(900, t);
  o.frequency.exponentialRampToValueAtTime(400, t + 0.08);
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.01, t + 0.08);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.09);
}

export function playBuzzer() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(120, t);
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.55);
}

export function ensureAudio() {
  getCtx();
}
