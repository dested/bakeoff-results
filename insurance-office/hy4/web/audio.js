export class Sound {
  constructor() {
    this.ctx = null;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { }
    this.on = true;
    this.ambientStarted = false;
  }
  wake() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  tone(freq, dur = 0.12, vol = 0.05, type = 'sine', delay = 0) {
    if (!this.ctx || !this.on) return;
    this.wake();
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  tick() { this.tone(880, 0.045, 0.018, 'sine'); }
  chime() { this.tone(660, 0.22, 0.045); this.tone(990, 0.28, 0.03, 'sine', 0.06); }
  pay() { this.tone(523.25, 0.18, 0.05); this.tone(783.99, 0.24, 0.045, 'sine', 0.08); this.tone(1046.5, 0.3, 0.035, 'sine', 0.16); }
  err() { this.tone(220, 0.16, 0.035, 'triangle'); }
  startAmbient() {
    if (this.ambientStarted) return;
    this.ambientStarted = true;
    if (!this.ctx) return this.wavFallback();
    this.wake();
    setTimeout(() => { if (this.ctx.state === 'suspended') this.wavFallback(); }, 600);
    const t = this.ctx.currentTime;
    for (const [f, v] of [[110, 0.012], [164.81, 0.008], [220, 0.005]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), l = this.ctx.createOscillator(), lg = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.value = v;
      l.type = 'sine'; l.frequency.value = 0.07; lg.gain.value = v * 0.6;
      l.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(this.ctx.destination); o.start(t); l.start(t);
    }
    this.chime();
  }
  wavFallback() {
    if (this.wav) return;
    const rate = 8000, secs = 4, n = rate * secs, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const t = i / rate, env = Math.min(1, t * 2, (secs - t) * 2);
      const s = (Math.sin(2 * Math.PI * 110 * t) * 0.5 + Math.sin(2 * Math.PI * 164.81 * t) * 0.3 + Math.sin(2 * Math.PI * 220 * t) * 0.16) * 0.07 * env;
      v.setInt16(44 + i * 2, Math.round(s * 32767), true);
    }
    const bytes = new Uint8Array(buf);
    let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const a = document.createElement('audio');
    a.src = 'data:audio/wav;base64,' + btoa(bin); a.loop = true; a.volume = 0.7;
    document.body.appendChild(a); a.play().catch(() => {});
    this.wav = a;
  }
}
