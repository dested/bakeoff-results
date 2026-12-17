// WebAudio synth SFX. No files, no network. Context is created on first user
// gesture (browser autoplay policy); if the browser refuses, the game runs silent.

let ctx = null;
let master = null;
let muted = false;
let noiseBuf = null;
const lastAt = Object.create(null); // throttle per sound name

export function initAudio() {
  if (ctx) { resumeAudio(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.28;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 0.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.28;
}

export function isMuted() { return muted; }

function ok(name, minGap) {
  if (!ctx || muted || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  if (lastAt[name] && now - lastAt[name] < minGap) return false;
  lastAt[name] = now;
  return true;
}

function tone({ f = 440, f2 = null, dur = 0.12, type = 'sine', vol = 0.5, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.18, vol = 0.4, freq = 900, q = 1, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(bp); bp.connect(g); g.connect(master);
  s.start(t0); s.stop(t0 + dur + 0.02);
}

export const sfx = {
  shoot(type) {
    if (!ok('shoot', 0.05)) return;
    const f = { thorn: 520, frost: 760, hive: 640, arc: 880 }[type] || 600;
    tone({ f, f2: f * 0.6, dur: 0.06, type: 'triangle', vol: 0.16 });
  },
  lob() {
    if (!ok('lob', 0.07)) return;
    tone({ f: 220, f2: 120, dur: 0.1, type: 'sine', vol: 0.2 });
  },
  hit() {
    if (!ok('hit', 0.045)) return;
    noise({ dur: 0.05, vol: 0.12, freq: 2400, q: 2 });
  },
  death() {
    if (!ok('death', 0.05)) return;
    noise({ dur: 0.12, vol: 0.22, freq: 500, q: 0.8 });
    tone({ f: 300, f2: 90, dur: 0.12, type: 'square', vol: 0.1 });
  },
  bossDeath() {
    if (!ok('bossDeath', 0.3)) return;
    noise({ dur: 0.7, vol: 0.5, freq: 220, q: 0.5 });
    tone({ f: 140, f2: 40, dur: 0.8, type: 'sawtooth', vol: 0.3 });
    tone({ f: 90, f2: 30, dur: 0.9, type: 'sine', vol: 0.35, delay: 0.05 });
  },
  boom() {
    if (!ok('boom', 0.06)) return;
    noise({ dur: 0.22, vol: 0.3, freq: 320, q: 0.7 });
  },
  chain() {
    if (!ok('chain', 0.06)) return;
    tone({ f: 1400, f2: 500, dur: 0.09, type: 'sawtooth', vol: 0.1 });
    noise({ dur: 0.07, vol: 0.1, freq: 5200, q: 3 });
  },
  frost() {
    if (!ok('frost', 0.08)) return;
    tone({ f: 1900, f2: 2600, dur: 0.1, type: 'sine', vol: 0.08 });
  },
  stun() {
    if (!ok('stun', 0.1)) return;
    tone({ f: 700, f2: 1200, dur: 0.15, type: 'square', vol: 0.08 });
  },
  mine() {
    if (!ok('mine', 0.08)) return;
    noise({ dur: 0.14, vol: 0.26, freq: 700, q: 1 });
  },
  sunwell() {
    if (!ok('sunwell', 0.12)) return;
    tone({ f: 660, f2: 990, dur: 0.18, type: 'sine', vol: 0.07 });
  },
  build() {
    if (!ok('build', 0.05)) return;
    tone({ f: 330, dur: 0.09, type: 'triangle', vol: 0.3 });
    tone({ f: 495, dur: 0.12, type: 'triangle', vol: 0.25, delay: 0.06 });
  },
  upgrade() {
    if (!ok('upgrade', 0.05)) return;
    tone({ f: 440, dur: 0.08, type: 'sine', vol: 0.25 });
    tone({ f: 660, dur: 0.1, type: 'sine', vol: 0.25, delay: 0.07 });
    tone({ f: 880, dur: 0.14, type: 'sine', vol: 0.22, delay: 0.14 });
  },
  sell() {
    if (!ok('sell', 0.05)) return;
    tone({ f: 500, f2: 220, dur: 0.16, type: 'triangle', vol: 0.25 });
  },
  waveStart(boss) {
    if (!ok('wave', 0.2)) return;
    if (boss) {
      tone({ f: 110, dur: 0.5, type: 'sawtooth', vol: 0.3 });
      tone({ f: 165, dur: 0.5, type: 'sawtooth', vol: 0.22, delay: 0.12 });
      tone({ f: 82, dur: 0.7, type: 'sine', vol: 0.35, delay: 0.2 });
    } else {
      tone({ f: 196, dur: 0.16, type: 'triangle', vol: 0.28 });
      tone({ f: 294, dur: 0.22, type: 'triangle', vol: 0.28, delay: 0.13 });
    }
  },
  waveWon() {
    if (!ok('waveWon', 0.2)) return;
    tone({ f: 587, dur: 0.1, type: 'sine', vol: 0.2 });
    tone({ f: 880, dur: 0.16, type: 'sine', vol: 0.2, delay: 0.09 });
  },
  leak() {
    if (!ok('leak', 0.15)) return;
    tone({ f: 180, f2: 70, dur: 0.35, type: 'sawtooth', vol: 0.35 });
    noise({ dur: 0.25, vol: 0.25, freq: 260, q: 0.6 });
  },
  enrage() {
    if (!ok('enrage', 0.3)) return;
    tone({ f: 90, f2: 160, dur: 0.4, type: 'sawtooth', vol: 0.3 });
    noise({ dur: 0.3, vol: 0.2, freq: 400, q: 0.8 });
  },
  split() {
    if (!ok('split', 0.06)) return;
    tone({ f: 420, f2: 700, dur: 0.08, type: 'sine', vol: 0.12 });
  },
  toast() {
    if (!ok('toast', 0.1)) return;
    tone({ f: 1046, dur: 0.09, type: 'sine', vol: 0.14 });
  },
  early() {
    if (!ok('early', 0.1)) return;
    tone({ f: 784, dur: 0.07, type: 'square', vol: 0.1 });
    tone({ f: 1175, dur: 0.1, type: 'square', vol: 0.1, delay: 0.06 });
  },
  won() {
    if (!ok('end', 1)) return;
    [523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.3, type: 'triangle', vol: 0.25, delay: i * 0.16 }));
  },
  lost() {
    if (!ok('end', 1)) return;
    [392, 330, 262, 196].forEach((f, i) => tone({ f, dur: 0.4, type: 'sawtooth', vol: 0.2, delay: i * 0.22 }));
  },
};

// Map sim events to sounds (called once per drained event batch).
export function playEvents(events) {
  for (const e of events) {
    switch (e.kind) {
      case 'shoot': (e.type === 'mortar' || e.type === 'acid') ? sfx.lob() : sfx.shoot(e.type); break;
      case 'hit': sfx.hit(); break;
      case 'death': e.boss ? sfx.bossDeath() : sfx.death(); break;
      case 'boom': sfx.boom(); break;
      case 'chain': sfx.chain(); break;
      case 'frost': sfx.frost(); break;
      case 'stun': sfx.stun(); break;
      case 'mine': sfx.mine(); break;
      case 'sunwell': sfx.sunwell(); break;
      case 'build': sfx.build(); break;
      case 'upgrade': sfx.upgrade(); break;
      case 'sell': sfx.sell(); break;
      case 'wavestart': sfx.waveStart(e.boss); break;
      case 'wavewon': sfx.waveWon(); break;
      case 'leak': sfx.leak(); break;
      case 'enrage': sfx.enrage(); break;
      case 'won': sfx.won(); break;
      case 'lost': sfx.lost(); break;
    }
  }
}