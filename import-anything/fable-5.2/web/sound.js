// The till's noises, made here out of nothing. Off unless you switch them on; the film has them on.
let ctx = null, out = null;
const store = { get: () => { try { return localStorage.getItem('sound') === '1'; } catch { return false; } }, set: v => { try { localStorage.setItem('sound', v ? '1' : '0'); } catch { /* private window */ } } };
function ready() {
  if (!ctx) {
    ctx = new AudioContext(); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.002; lim.release.value = 0.12; out = ctx.createGain(); out.gain.value = 0.8; out.connect(lim); lim.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
let noiseBuf;
const noise = () => { if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
export function tone(f, at, len, vol, { type = 'sine', attack = 0.004, to } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.05);
}
export function hiss(at, len, vol, freq, q = 1, to) {
  const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, at); if (to) f.frequency.exponentialRampToValueAtTime(to, at + len); f.Q.value = q;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(0.01, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 0.9); s.stop(at + len + 0.02);
}
const play = f => (...a) => { if (!sound.on) return; try { ready(); f(ctx.currentTime + 0.01, ...a); } catch { /* no sound device */ } };
export const sound = {
  on: store.get(),
  set(v) { this.on = v; store.set(v); if (v) { ready(); this.tick(); } },
  context: () => ready(), bus: () => out, loud(g) { ready(); out.gain.value = g; },
  tick: play(t => { hiss(t, 0.03, 0.25, 2600, 2); tone(1250, t, 0.04, 0.05, { type: 'triangle' }); }),
  key: play(t => { hiss(t, 0.028, 0.16 + Math.random() * 0.07, 1700 + Math.random() * 900, 1.4); tone(190 + Math.random() * 40, t, 0.04, 0.05, { type: 'triangle' }); }),
  swallow: play(t => { hiss(t, 0.34, 0.2, 500, 0.9, 2600); tone(392, t + 0.12, 0.5, 0.1); tone(587, t + 0.2, 0.6, 0.09); }),
  print: play(t => { for (let i = 0; i < 16; i++) { hiss(t + i * 0.056, 0.034, 0.13, 3300 + (i % 2) * 700, 3); tone(142, t + i * 0.056, 0.03, 0.045, { type: 'square' }); } hiss(t + 0.95, 0.07, 0.26, 4200, 0.8); }),
  ding: play(t => { hiss(t, 0.05, 0.3, 900, 1); tone(110, t, 0.12, 0.2, { type: 'triangle' }); for (const [f, v, l] of [[2093, 0.26, 1.6], [4186, 0.1, 1.1], [5274, 0.06, 0.7], [3136, 0.09, 1.2]]) tone(f, t + 0.07, l, v, { attack: 0.002 }); hiss(t + 0.16, 0.22, 0.12, 700, 0.7, 260); }),
  good: play(t => { tone(784, t, 0.22, 0.13, { type: 'triangle' }); tone(1175, t + 0.07, 0.4, 0.13, { type: 'triangle' }); }),
  many: play((t, n) => { const s = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349]; for (let i = 0; i < n; i++) tone(s[i % 12], t + i * 0.05, 0.3, 0.07, { type: 'triangle' }); }),
  void: play(t => { tone(150, t, 0.2, 0.34, { type: 'triangle', to: 62 }); hiss(t, 0.1, 0.4, 620, 0.8); for (let i = 0; i < 9; i++) tone([1047, 880, 784, 659, 587, 523, 440, 392, 330][i], t + 0.18 + i * 0.065, 0.3, 0.065, { type: 'triangle' }); }),
};
