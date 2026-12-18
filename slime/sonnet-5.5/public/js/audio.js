// Generative sound. Each species is a voice whose loudness and position follow that
// species in the dish; gestures have their own instruments. All synthesised here.

const CHORDS = [
  // D dorian-ish drift: one note per species (gold low ... violet high)
  [38, 57, 64, 77],   // Dm add9
  [34, 58, 62, 76],   // Bbmaj7#11
  [41, 57, 64, 79],   // Fmaj9
  [36, 55, 62, 76],   // C6/9
  [43, 58, 65, 74],   // Gm7
  [38, 57, 66, 76],   // Dmaj9 (the light comes through)
];
const PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.live = new Map();   // gesture id -> state
    this.chord = 0;
    this.nextChord = 0;
    this.nextBeat = 0;
    this.nextBubble = 0;
  }

  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    this.born = performance.now();
    c.resume().catch(() => {});
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.008; comp.release.value = 0.3;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, c.currentTime, 0.5);
    this.master.connect(comp);
    comp.connect(c.destination);
    this.out = comp;

    // a large soft room, made of decaying noise
    const len = Math.floor(c.sampleRate * 3.8);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        lp += ((Math.random() * 2 - 1) - lp) * (0.7 - 0.55 * k);
        d[i] = lp * Math.pow(1 - k, 2.6);
      }
    }
    const verb = c.createConvolver();
    verb.buffer = ir;
    this.send = c.createGain();
    this.send.gain.value = 0.55;
    this.send.connect(verb);
    verb.connect(this.master);

    const nl = c.sampleRate * 3;
    this.noise = c.createBuffer(1, nl, c.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;

    this.voices = [
      this.voice('sawtooth', 2, 7, 260, 0.14),
      this.voice('triangle', 3, 9, 1500, 0.075),
      this.voice('sawtooth', 2, 11, 700, 0.042),
      this.voice('sine', 3, 6, 4000, 0.05),
    ];
    // water: a quiet band of noise for the streams
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true;
    this.water = c.createBiquadFilter(); this.water.type = 'bandpass'; this.water.frequency.value = 900; this.water.Q.value = 1.4;
    this.waterGain = c.createGain(); this.waterGain.gain.value = 0.0;
    w.connect(this.water); this.water.connect(this.waterGain);
    this.waterGain.connect(this.master); this.waterGain.connect(this.send);
    w.start();
    this.nextChord = c.currentTime;
    this.nextBeat = c.currentTime + 0.3;
    this.nextBubble = c.currentTime + 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1);
  }

  voice(type, n, detune, cutoff, level) {
    const c = this.ctx;
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff; filter.Q.value = 0.8;
    const gain = c.createGain(); gain.gain.value = 0;
    const pan = c.createStereoPanner();
    const oscs = [];
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(); o.type = type;
      o.detune.value = (i - (n - 1) / 2) * detune;
      o.connect(filter); o.start(); oscs.push(o);
    }
    const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.12;
    const depth = c.createGain(); depth.gain.value = cutoff * 0.35;
    lfo.connect(depth); depth.connect(filter.frequency); lfo.start();
    filter.connect(gain); gain.connect(pan); pan.connect(this.master); pan.connect(this.send);
    return { oscs, filter, gain, pan, level, cutoff };
  }

  // short enveloped tone
  tone(freq, { type = 'sine', vol = 0.1, attack = 0.005, decay = 0.6, pan = 0, glide = 0, wet = 0.8, at = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + decay * 0.6);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    o.connect(g); g.connect(p); p.connect(this.master);
    if (wet) { const s = c.createGain(); s.gain.value = wet; p.connect(s); s.connect(this.send); }
    o.start(t); o.stop(t + attack + decay + 0.05);
  }

  swish(from, to, dur, vol, pan, q = 2.5) {
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner(); p.pan.value = pan;
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.master); p.connect(this.send);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // while the browser is still blocking audio, do not queue notes up to burst out later
  get blocked() { return !this.ctx || (this.ctx.state !== 'running' && performance.now() - this.born > 600); }

  // gestures --------------------------------------------------------------
  begin(id, tool, x, species) {
    if (this.blocked) return;
    const pan = (x - 0.5) * 1.4;
    const st = { tool, step: 0, next: 0, species, last: this.ctx.currentTime };
    this.live.set(id, st);
    if (tool === 1) {
      this.swish(7000, 250, 0.45, 0.5, pan);
      this.tone(110, { vol: 0.35, decay: 0.5, glide: 0.35, pan, wet: 0.3 });
    } else if (tool === 2) {
      const root = 62 + species * 3;
      [0, 7, 12, 16, 23].forEach((iv, i) => this.tone(hz(root + iv), { type: 'sine', vol: 0.09, attack: 0.02, decay: 1.8, pan, at: i * 0.065 }));
      this.tone(hz(root - 24), { vol: 0.3, attack: 0.04, decay: 1.1, glide: 2.0, pan, wet: 0.4 });
    } else if (tool === 3) {
      const c = this.ctx;
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.value = 400;
      const g = c.createGain(); g.gain.value = 0;
      g.gain.setTargetAtTime(0.32, c.currentTime, 0.15);
      const p = c.createStereoPanner(); p.pan.value = pan;
      s.connect(f); f.connect(g); g.connect(p); p.connect(this.master); p.connect(this.send);
      s.start(0, Math.random());
      Object.assign(st, { src: s, filter: f, gain: g, panner: p });
    }
  }

  move(id, x, y, speed) {
    const st = this.live.get(id);
    if (!st || this.blocked) return;
    const now = this.ctx.currentTime;
    const pan = (x - 0.5) * 1.4;
    if (st.tool === 3) {
      st.filter.frequency.setTargetAtTime(280 + y * 500 + Math.min(speed, 4) * 500 + 140 * Math.sin(now * 9), now, 0.05);
      st.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.05);
      return;
    }
    if (now < st.next) return;
    if (st.tool === 0) {
      const i = (st.step % 7) + Math.floor(y * 5);
      this.tone(hz(PENTA[i % PENTA.length]), { vol: 0.085, decay: 0.9, pan });
      this.tone(hz(PENTA[i % PENTA.length] + 19), { vol: 0.022, decay: 0.4, pan });
      st.next = now + 0.11;
    } else if (st.tool === 1) {
      if (speed > 0.4) this.swish(5000 - y * 2000, 500, 0.22, Math.min(0.3, speed * 0.14), pan, 4);
      st.next = now + 0.14;
    } else if (st.tool === 2) {
      const n = PENTA[(Math.random() * PENTA.length) | 0];
      this.tone(hz(n), { vol: 0.055, decay: 0.25, glide: 1.5, pan });
      st.next = now + 0.085;
    } else if (st.tool === 4) {
      this.tone(hz(50 + [0, 3, 5, 7, 10][st.step % 5]), { type: 'triangle', vol: 0.2, attack: 0.001, decay: 0.13, pan, wet: 0.5 });
      st.next = now + 0.095;
    }
    st.step++;
  }

  end(id) {
    const st = this.live.get(id);
    this.live.delete(id);
    if (st && st.src) {
      const t = this.ctx.currentTime;
      st.gain.gain.setTargetAtTime(0, t, 0.15);
      st.src.stop(t + 1);
    }
  }

  // the dish itself ---------------------------------------------------------
  update(stats, energy) {
    const c = this.ctx;
    if (!c) return;
    if (c.state !== 'running') { c.resume().catch(() => {}); return; }
    const now = c.currentTime;
    if (now >= this.nextChord) {
      const ch = CHORDS[this.chord++ % CHORDS.length];
      this.voices.forEach((v, i) => v.oscs.forEach(o => o.frequency.setTargetAtTime(hz(ch[i]), now, i === 0 ? 0.25 : 0.9)));
      this.root = ch[0];
      this.nextChord = now + 9.5;
    }
    this.voices.forEach((v, i) => {
      const share = stats.ready ? Math.min(1.6, stats.mean[i] / [0.42, 0.3, 0.32, 0.28][i]) : 1;
      const swell = 0.75 + 0.25 * Math.sin(now * (0.23 + i * 0.07) + i * 2);
      v.gain.gain.setTargetAtTime(v.level * (0.35 + 0.65 * share) * swell * (now < 2 ? now / 2 : 1), now, 0.4);
      v.pan.pan.setTargetAtTime(stats.ready ? Math.max(-0.8, Math.min(0.8, (stats.cx[i] - 0.5) * 5)) : 0, now, 0.5);
      v.filter.frequency.setTargetAtTime(v.cutoff * (1 + energy * 1.3), now, 0.25);
    });
    this.waterGain.gain.setTargetAtTime(0.035 + energy * 0.07, now, 0.6);
    this.water.frequency.setTargetAtTime(700 + 500 * Math.sin(now * 0.17) + energy * 900, now, 0.4);

    // heartbeat, like the pulses in the veins
    if (now >= this.nextBeat) {
      const r = (this.root || 38);
      this.tone(hz(r - 12), { vol: 0.24, attack: 0.012, decay: 0.45, glide: 0.7, wet: 0.2 });
      this.tone(hz(r - 12), { vol: 0.12, attack: 0.012, decay: 0.35, glide: 0.7, wet: 0.2, at: 0.21 });
      this.nextBeat = now + 1.9 - Math.min(0.7, energy);
    }
    if (now >= this.nextBubble) {
      const n = PENTA[(Math.random() * PENTA.length) | 0];
      this.tone(hz(n + 12), { vol: 0.028, decay: 0.35, glide: 1.25, pan: Math.random() * 1.6 - 0.8, wet: 1 });
      this.nextBubble = now + 0.15 + Math.random() * (1.4 - Math.min(1.1, energy * 1.4));
    }
  }
}
