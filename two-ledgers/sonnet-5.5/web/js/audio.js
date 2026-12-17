// Sound, all made in the browser. Off unless asked for (the film asks for it).
let ctx = null, master = null, wet = null, on = false, music = null;

export function isOn() { return on; }
export function state() { return ctx ? ctx.state : 'none'; }

function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain(); master.gain.value = 1.05;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  // a small echo for air
  const d = ctx.createDelay(1); d.delayTime.value = 0.31;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  wet = ctx.createGain(); wet.gain.value = 0.35;
  wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(master);
  master.connect(comp); comp.connect(ctx.destination);
}

export async function enable() {
  init();
  on = true;
  if (!ctx) return 'none';
  try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 250))]); } catch (e) { }
  return ctx.state;
}
export function disable() { on = false; stopMusic(); }
export async function tryResume() { if (ctx && ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 250))]); } catch (e) { } } return ctx ? ctx.state : 'none'; }

function now() { return ctx.currentTime; }

function tone(freq, t, dur, { type = 'sine', vol = 0.12, a = 0.005, send = 0.4, detune = 0, glide = 0 } = {}) {
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(wet); }
  o.start(t); o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function burst(t, dur, { freq = 3000, q = 1.2, vol = 0.08, type = 'bandpass', sweepTo = 0 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise();
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5, dur + 0.02);
}

const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.7, E6: 1318.5 };

export function cue(name) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = now() + 0.005;
  switch (name) {
    case 'move': burst(t, 0.03, { freq: 2600, q: 2, vol: 0.05 }); break;
    case 'key': burst(t, 0.05, { freq: 1500, q: 0.9, vol: 0.12 }); tone(180, t, 0.07, { type: 'sine', vol: 0.06, send: 0 }); break;
    case 'screen': burst(t, 0.28, { freq: 500, sweepTo: 2600, q: 0.7, vol: 0.07 }); break;
    case 'select': tone(N.A5, t, 0.09, { type: 'triangle', vol: 0.06, send: 0.2 }); break;
    case 'accept': tone(N.E5, t, 0.5, { type: 'triangle', vol: 0.12 }); tone(N.B5, t + 0.085, 0.7, { type: 'triangle', vol: 0.1 }); tone(N.E6, t + 0.17, 0.8, { type: 'sine', vol: 0.05 }); break;
    case 'match': tone(N.G5, t, 0.45, { type: 'triangle', vol: 0.11 }); tone(N.C6, t + 0.08, 0.7, { type: 'triangle', vol: 0.1 }); break;
    case 'reject': tone(N.D4, t, 0.2, { type: 'sine', vol: 0.1, send: 0.1 }); break;
    case 'undo': tone(N.E5, t, 0.22, { type: 'triangle', vol: 0.09 }); tone(N.A4, t + 0.09, 0.35, { type: 'triangle', vol: 0.09 }); break;
    case 'open': tone(N.C4, t, 1.2, { type: 'sine', vol: 0.09 }); tone(N.G4, t + 0.1, 1.2, { type: 'sine', vol: 0.07 }); tone(N.E5, t + 0.2, 1.4, { type: 'triangle', vol: 0.06 }); break;
    case 'adds': [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, t + i * 0.11, 1.6, { type: 'triangle', vol: 0.1, send: 0.5 })); tone(130.8, t, 2.4, { type: 'sine', vol: 0.12, send: 0.2 }); break;
    case 'alert': tone(110, t, 1.4, { type: 'sine', vol: 0.2, send: 0.3 }); tone(164.8, t + 0.18, 1.3, { type: 'sine', vol: 0.12, send: 0.3 }); tone(233, t + 0.55, 1.2, { type: 'triangle', vol: 0.05 }); break;
    case 'page': burst(t, 0.18, { freq: 1200, sweepTo: 5200, q: 0.6, vol: 0.05 }); break;
  }
}

// ---------- a quiet bed of music for the film ----------
const CHORDS = [
  [174.61, 261.63, 329.63, 440.0, 523.25],     // Fmaj7-ish
  [220.0, 261.63, 329.63, 392.0, 523.25],      // Am7
  [146.83, 261.63, 349.23, 440.0, 523.25],     // Dm7
  [233.08, 293.66, 349.23, 440.0, 587.33],     // Bbmaj7
];
export function startMusic(opts = {}) {
  if (!on || !ctx || music) return;
  const out = ctx.createGain(); out.gain.value = 0.0001; out.gain.exponentialRampToValueAtTime(opts.vol || 0.5, now() + 3);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.4;
  lp.connect(out); out.connect(master);
  const s = ctx.createGain(); s.gain.value = 0.5; out.connect(s); s.connect(wet);
  const bpm = opts.bpm || 84; const beat = 60 / bpm;
  let step = 0, alive = true;
  const t0 = now() + 0.1;
  const pads = [];
  const playChord = (idx, t, len) => {
    const ch = CHORDS[idx % CHORDS.length];
    ch.forEach((f, k) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = k === 0 ? 'sine' : 'triangle'; o.frequency.value = f * (k === 0 ? 0.5 : 1); o.detune.value = (k - 2) * 4;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(k === 0 ? 0.11 : 0.035, t + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.8);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + len + 1);
    });
  };
  const scale = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const timer = setInterval(() => {
    if (!alive || !ctx) return;
    // schedule 2 seconds ahead
    while (t0 + step * beat < now() + 2.0) {
      const t = t0 + step * beat;
      if (step % 8 === 0) playChord(step / 8, t, 8 * beat);
      if (step % 2 === 0 || rnd() < 0.3) {
        const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
        const pick = rnd() < 0.7 ? chord[1 + Math.floor(rnd() * 4)] * 2 : scale[Math.floor(rnd() * scale.length)];
        if (rnd() < 0.78) tone(pick, t, 0.9, { type: 'sine', vol: 0.045 + rnd() * 0.02, send: 0.6 });
      }
      step++;
    }
  }, 250);
  music = { stop() { alive = false; clearInterval(timer); try { out.gain.exponentialRampToValueAtTime(0.0001, now() + 1.5); } catch (e) { } } };
}
export function stopMusic() { if (music) { music.stop(); music = null; } }
