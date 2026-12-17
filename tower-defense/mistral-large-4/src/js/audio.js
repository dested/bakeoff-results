/* REEFKEEP — tiny WebAudio synth. No audio assets. */
(function (root) {
  'use strict';
  class Audio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.lastPlay = {};   // throttle per kind
      this.started = false;
    }
    ensure() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.startAmbient();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.started = true;
      return true;
    }
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
    now() { return this.ctx ? this.ctx.currentTime : 0; }
    throttle(kind, ms) {
      const t = this.now();
      if (this.lastPlay[kind] && t - this.lastPlay[kind] < ms / 1000) return false;
      this.lastPlay[kind] = t; return true;
    }
    tone(o) {
      if (!this.ensure() || this.muted) return;
      const t0 = this.now() + (o.delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0 || 440, t0);
      if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.dur || 0.1));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.gain || 0.15, t0 + (o.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.1));
      osc.connect(g); g.connect(this.master);
      osc.start(t0); osc.stop(t0 + (o.dur || 0.1) + 0.05);
    }
    noise(o) {
      if (!this.ensure() || this.muted) return;
      const t0 = this.now() + (o.delay || 0);
      const len = Math.ceil(this.ctx.sampleRate * (o.dur || 0.1));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = o.ftype || 'bandpass'; f.frequency.value = o.freq || 1200; f.Q.value = o.q || 1;
      const g = this.ctx.createGain(); g.gain.value = o.gain || 0.12;
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0);
    }
    // ---- named sounds ----
    shoot(kind) {
      if (!this.ensure()) return;
      switch (kind) {
        case 'bubble': if (this.throttle('bubble', 70)) this.tone({ type: 'sine', f0: 700 + Math.random() * 250, f1: 320, dur: 0.07, gain: 0.05 }); break;
        case 'shell': if (this.throttle('shell', 120)) this.noise({ dur: 0.12, freq: 500, gain: 0.10 }); break;
        case 'lance': if (this.throttle('lance', 200)) this.tone({ type: 'triangle', f0: 900, f1: 500, dur: 0.12, gain: 0.08 }); break;
        case 'spike': if (this.throttle('spike', 110)) this.tone({ type: 'square', f0: 500, f1: 240, dur: 0.06, gain: 0.035 }); break;
      }
    }
    zap() { if (!this.ensure()) return; if (this.throttle('zap', 90)) { this.noise({ dur: 0.16, freq: 2400, q: 2.5, gain: 0.14 }); this.tone({ type: 'sawtooth', f0: 1800, f1: 300, dur: 0.14, gain: 0.05 }); } }
    beam() { if (!this.ensure()) return; if (this.throttle('beam', 160)) { this.tone({ type: 'sawtooth', f0: 1200, f1: 2400, dur: 0.22, gain: 0.09 }); this.tone({ type: 'sine', f0: 2400, f1: 3200, dur: 0.2, gain: 0.05 }); } }
    hit() { if (!this.ensure()) return; if (this.throttle('hit', 60)) this.noise({ dur: 0.05, freq: 900, gain: 0.05 }); }
    burst() { if (!this.ensure()) return; if (this.throttle('burst', 110)) { this.noise({ dur: 0.25, freq: 700, gain: 0.16 }); this.tone({ type: 'sine', f0: 220, f1: 60, dur: 0.22, gain: 0.12 }); } }
    die(boss) { if (!this.ensure()) return; if (this.throttle('die', 70)) { this.noise({ dur: 0.14, freq: 1100, gain: 0.09 }); this.tone({ type: 'triangle', f0: boss ? 160 : 420, f1: 70, dur: boss ? 0.4 : 0.12, gain: boss ? 0.16 : 0.07 }); } }
    crit() { if (!this.ensure()) return; if (this.throttle('crit', 90)) this.tone({ type: 'sine', f0: 1500, f1: 2200, dur: 0.09, gain: 0.07 }); }
    root() { if (!this.ensure()) return; if (this.throttle('root', 150)) this.tone({ type: 'sine', f0: 300, f1: 120, dur: 0.18, gain: 0.08 }); }
    stunBlast() { if (!this.ensure()) return; if (this.throttle('stun', 200)) { this.tone({ type: 'square', f0: 90, f1: 60, dur: 0.3, gain: 0.1 }); this.noise({ dur: 0.3, freq: 300, gain: 0.1 }); } }
    build() { if (!this.ensure()) return; this.noise({ dur: 0.12, freq: 400, gain: 0.14 }); this.tone({ type: 'sine', f0: 190, f1: 120, dur: 0.12, gain: 0.12 }); }
    upgrade() { if (!this.ensure()) return; this.tone({ type: 'sine', f0: 520, dur: 0.1, gain: 0.1 }); this.tone({ type: 'sine', f0: 780, dur: 0.16, gain: 0.1, delay: 0.08 }); }
    sell() { if (!this.ensure()) return; this.tone({ type: 'sine', f0: 600, f1: 300, dur: 0.12, gain: 0.09 }); this.tone({ type: 'sine', f0: 300, f1: 150, dur: 0.14, gain: 0.08, delay: 0.07 }); }
    undo() { if (!this.ensure()) return; this.tone({ type: 'sine', f0: 500, f1: 700, dur: 0.09, gain: 0.07 }); }
    ui() { if (!this.ensure()) return; if (this.throttle('ui', 50)) this.tone({ type: 'sine', f0: 800, f1: 600, dur: 0.04, gain: 0.04 }); }
    leak(leakCost) { if (!this.ensure()) return; this.tone({ type: 'sawtooth', f0: 220, f1: 70, dur: 0.5, gain: 0.16 }); this.noise({ dur: 0.4, freq: 250, gain: 0.12 }); if (leakCost >= 5) this.tone({ type: 'square', f0: 110, f1: 55, dur: 0.7, gain: 0.14, delay: 0.05 }); }
    waveStart(boss) {
      if (!this.ensure()) return;
      this.tone({ type: 'square', f0: boss ? 98 : 196, dur: 0.22, gain: 0.1 });
      this.tone({ type: 'square', f0: boss ? 147 : 294, dur: 0.3, gain: 0.09, delay: 0.16 });
      if (boss) this.tone({ type: 'sawtooth', f0: 65, f1: 49, dur: 0.8, gain: 0.12, delay: 0.1 });
    }
    waveClear() { if (!this.ensure()) return; this.tone({ type: 'sine', f0: 660, dur: 0.12, gain: 0.09 }); this.tone({ type: 'sine', f0: 880, dur: 0.2, gain: 0.09, delay: 0.1 }); }
    win() { if (!this.ensure()) return; [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.35, gain: 0.12, delay: i * 0.13 })); }
    lose() { if (!this.ensure()) return; [392, 330, 262, 196].forEach((f, i) => this.tone({ type: 'sawtooth', f0: f, dur: 0.4, gain: 0.1, delay: i * 0.18 })); }
    startAmbient() {
      if (!this.ctx || this.amb) return;
      this.amb = true;
      const pad = () => {
        if (!this.ctx) return;
        if (!this.muted && this.ctx.state === 'running') {
          this.tone({ type: 'sine', f0: 55 + Math.random() * 8, dur: 2.4, gain: 0.018, attack: 0.8 });
          if (Math.random() < 0.5) this.tone({ type: 'sine', f0: 110 + Math.random() * 30, f1: 90, dur: 1.8, gain: 0.012, attack: 0.6 });
          if (Math.random() < 0.6) this.tone({ type: 'sine', f0: 900 + Math.random() * 900, f1: 500, dur: 0.3, gain: 0.012, attack: 0.1 }); // bubble
        }
        setTimeout(pad, 1200 + Math.random() * 2000);
      };
      pad();
    }
  }
  root.TD_AUDIO = new Audio();
})(typeof self !== 'undefined' ? self : this);
