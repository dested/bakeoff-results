// The game's whole sound system. Everything is synthesised in code; no files, no libraries.
// Importing and constructing are safe without a DOM. Nothing touches WebAudio until start().
import { SOUNDS, SOUND_NAMES, GROUP_MAX, SFX_RATE, renderSound, variantCount } from './sounds.js';
import { MusicPlayer } from './music.js';
import { clamp } from './dsp.js';

export { SOUND_NAMES };

const SFX_LEVEL = 0.82;
const MUSIC_LEVEL = 0.3;
const OUTPUT_TRIM = 0.84;          // takes back some of the compressors' automatic make-up gain
const GLOBAL_MAX = 18;             // simultaneous effects
const QUEUE_MAX = 48;              // including ones scheduled for later
const QUIET_LENGTH = 0.65;
const TUNED = new Set(['fartnote', 'chime', 'rainbow', 'fanfare', 'gift', 'magic', 'tap', 'hum', 'twinkle']);

function softClipCurve() {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = a <= 0.8 ? x : Math.sign(x) * (0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
  }
  return curve;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this._muted = false;
    this._volume = 0.85;
    this._musicOn = true;
    this._quietFarts = false;
    this._track = null;
    this._energy = 1;
    this._voices = [];
    this._pending = [];
    this._buffers = new Map();
    this._lastVariant = new Map();
    this._player = null;
    this._timer = null;
    this._warmTimer = null;
    this._duckEnd = 0;
    this._duckAmount = 0;
  }

  // ---- lifecycle -------------------------------------------------------------

  start() {
    if (typeof window === 'undefined') return;
    try {
      // lets iPad Safari play even with the ring/silent switch off
      if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch { /* not supported */ }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      let ctx;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch {
        try { ctx = new AC(); } catch { return; }
      }
      this._build(ctx);
      this._listen();
      this._applyMusic();
      this._timer = setInterval(() => this._tick(), 60);
      this._scheduleWarm(350);
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running' && ctx.state !== 'closed') {
      try {
        // iOS unlock: start something inside the gesture
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        src.connect(ctx.destination);
        src.start(0);
        const p = ctx.resume();
        if (p && p.then) p.then(() => this._flush(), () => {});
      } catch { /* try again on the next gesture */ }
    }
  }

  get running() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  _build(ctx) {
    this.ctx = ctx;
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const comp = (threshold, knee, ratio, attack, release) => {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = threshold;
      c.knee.value = knee;
      c.ratio.value = ratio;
      c.attack.value = attack;
      c.release.value = release;
      return c;
    };
    this._sfxBus = gain(SFX_LEVEL);
    this._musicBus = gain(MUSIC_LEVEL);
    this._duck = gain(1);
    this._master = gain(this._muted ? 0 : this._volume);
    const glue = comp(-14, 10, 3, 0.005, 0.2);
    const limiter = comp(-4, 0, 20, 0.001, 0.09);
    const trim = gain(OUTPUT_TRIM);
    const clip = ctx.createWaveShaper();
    clip.curve = softClipCurve();
    this._sfxBus.connect(glue);
    this._musicBus.connect(this._duck);
    this._duck.connect(glue);
    glue.connect(limiter);
    limiter.connect(trim);
    trim.connect(clip);
    clip.connect(this._master);
    this._master.connect(ctx.destination);

    // one shared echo for the music
    const send = gain(1);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.31;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2400;
    const feedback = gain(0.34);
    send.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(this._musicBus);
    this._player = new MusicPlayer(ctx, this._musicBus, send);

    ctx.onstatechange = () => this._flush();
  }

  _listen() {
    if (typeof document === 'undefined') return;
    // touch browsers only count pointerup / touchend as a gesture, so watch them ourselves
    const unlock = () => { if (this.ctx && this.ctx.state !== 'running') this.start(); };
    for (const type of ['pointerup', 'touchend', 'mousedown', 'click', 'keydown']) {
      document.addEventListener(type, unlock, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });
  }

  // ---- settings ----------------------------------------------------------------

  get muted() { return this._muted; }

  set muted(value) {
    const m = !!value;
    if (m === this._muted) return;
    this._muted = m;
    this._pending.length = 0;
    if (!this.ctx) return;
    this._setMaster(m ? 0 : this._volume);
    if (m) {
      const now = this.ctx.currentTime;
      for (const v of this._voices) { try { v.src.stop(now + 0.03); } catch { /* done */ } }
      this._voices.length = 0;
    } else {
      this._scheduleWarm(100);
    }
    this._applyMusic();
  }

  setVolume(v) {
    this._volume = clamp(Number(v) || 0, 0, 1);
    if (this.ctx && !this._muted) this._setMaster(this._volume);
  }

  _setMaster(v) {
    const p = this._master.gain;
    const now = this.ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(v, now + 0.05);
  }

  setMusicOn(on) {
    this._musicOn = !!on;
    this._applyMusic();
  }

  setQuietFarts(on) {
    this._quietFarts = !!on;
  }

  music(track) {
    const next = track || null;
    if (next === this._track) return;
    this._track = next;
    this._applyMusic();
  }

  _applyMusic() {
    if (!this._player) return;
    this._player.set(this._muted || !this._musicOn ? null : this._track);
    this._tick();
  }

  setEnergy(x) {
    this._energy = clamp(Number.isFinite(x) ? x : 1, 0, 1);
  }

  duck(amount = 0.5, seconds = 1) {
    if (!this.ctx || this._muted) return;
    const now = this.ctx.currentTime;
    const active = now < this._duckEnd;
    this._duckAmount = Math.max(clamp(amount, 0, 1), active ? this._duckAmount : 0);
    this._duckEnd = Math.max(now + Math.max(0, seconds), active ? this._duckEnd : 0);
    const p = this._duck.gain;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(1 - this._duckAmount, now, 0.04);
    p.setTargetAtTime(1, Math.max(this._duckEnd, now + 0.15), 0.3);
  }

  update() {
    this._tick();
  }

  _tick() {
    if (!this.ctx || this._muted || this.ctx.state !== 'running') return;
    const hidden = typeof document !== 'undefined' && document.hidden;
    // background tabs only get one timer call a second, so look further ahead there
    this._player.tick(this.ctx.currentTime + (hidden ? 1.6 : 0.35), this._energy);
  }

  // ---- effects -------------------------------------------------------------------

  play(name, { pitch = 1, vol = 1, pan = 0, delay = 0, note } = {}) {
    const sound = Object.prototype.hasOwnProperty.call(SOUNDS, name) ? SOUNDS[name] : null;
    if (!sound) return 0;
    const n = sound.notes ? clamp(Math.round(Number(note) || 0), 0, sound.notes - 1) : 0;
    const count = variantCount(name);
    let variant = 0;
    if (count > 1) {
      const last = this._lastVariant.get(name);
      if (this._muted) variant = ((last ?? -1) + 1) % count;
      else if (last === undefined) variant = Math.floor(Math.random() * count);
      else variant = (last + 1 + Math.floor(Math.random() * (count - 1))) % count; // never twice running
      this._lastVariant.set(name, variant);
    }
    let rate = clamp(Number(pitch) || 1, 0.25, 4);
    const quiet = this._quietFarts && sound.group === 'fart';
    const length = sound.dur[sound.notes ? 0 : variant] * (quiet ? QUIET_LENGTH : 1);
    if (this._muted) return length / rate;
    if (!TUNED.has(name)) rate *= 1 + (Math.random() - 0.5) * 0.06;
    const duration = length / rate;
    if (!this.ctx) return duration;

    const request = { name, variant, n, rate, vol: Number.isFinite(vol) ? clamp(vol, 0, 1.5) : 1, pan: clamp(Number(pan) || 0, -1, 1), delay: Math.max(0, Number(delay) || 0), quiet, duration };
    if (this.ctx.state !== 'running') {
      // the context may still be waking up from this very tap: hold it very briefly
      this._pending.push({ request, at: Date.now() });
      if (this._pending.length > 3) this._pending.shift();
      return duration;
    }
    this._trigger(request);
    return duration;
  }

  _flush() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = Date.now();
    for (const { request, at } of this._pending.splice(0)) {
      if (now - at < 400 && !this._muted) this._trigger(request);
    }
    this._tick();
  }

  _trigger({ name, variant, n, rate, vol, pan, delay, quiet, duration }) {
    const ctx = this.ctx;
    const sound = SOUNDS[name];
    const now = ctx.currentTime;
    const when = now + delay;
    const key = sound.notes ? `${name}:${n}` : name;
    const voices = this._voices;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);

    for (const v of voices) if (v.key === key && Math.abs(v.start - when) < sound.gap) return;
    if (voices.length >= QUEUE_MAX) return;

    // voice stealing: the newest tap always wins, the oldest bows out
    const live = voices.filter((v) => v.start <= when + 0.001 && v.end > when);
    live.sort((a, b) => a.start - b.start);
    const steal = (list, max) => {
      let excess = list.filter((v) => v.end > when).length - (max - 1);
      for (const v of list) {
        if (excess <= 0) break;
        if (v.end <= when) continue;
        this._fadeVoice(v, when);
        excess--;
      }
    };
    steal(live.filter((v) => v.key === key), sound.max);
    steal(live.filter((v) => v.group === sound.group), GROUP_MAX[sound.group]);
    steal(live, GLOBAL_MAX);

    const crowd = live.filter((v) => v.end > when).length;
    let level = vol / Math.sqrt(1 + 0.16 * crowd);
    if (quiet) level *= 0.45;

    const src = ctx.createBufferSource();
    src.buffer = this._buffer(name, variant, n);
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = level;
    const nodes = [src, g];
    let head = src;
    if (quiet) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1200;
      head.connect(lp);
      head = lp;
      nodes.push(lp);
      g.gain.setValueAtTime(level, when + duration * 0.7);
      g.gain.linearRampToValueAtTime(0, when + duration);
    }
    head.connect(g);
    let tail = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      tail.connect(p);
      tail = p;
      nodes.push(p);
    }
    tail.connect(this._sfxBus);
    src.onended = () => { for (const node of nodes) node.disconnect(); };
    src.start(when);
    if (quiet) src.stop(when + duration + 0.02);
    voices.push({ key, group: sound.group, src, gain: g, level, start: when, end: when + duration });
  }

  _fadeVoice(v, when) {
    const p = v.gain.gain;
    p.cancelScheduledValues(when);
    p.setValueAtTime(v.level, when);
    p.linearRampToValueAtTime(0, when + 0.04);
    try { v.src.stop(when + 0.05); } catch { /* already stopped */ }
    v.end = when;
  }

  // ---- buffers -------------------------------------------------------------------

  _buffer(name, variant, note) {
    const key = `${name}/${variant}/${note}`;
    let buf = this._buffers.get(key);
    if (!buf) {
      const data = renderSound(name, { variant, note, sr: SFX_RATE });
      buf = this.ctx.createBuffer(1, data.length, SFX_RATE);
      buf.getChannelData(0).set(data);
      this._buffers.set(key, buf);
    }
    return buf;
  }

  /** Synthesise everything ahead of time in small slices, favourites first. */
  _scheduleWarm(wait) {
    if (this._warmTimer !== null) return;
    if (!this._warmList) {
      const first = ['fart_small', 'fart_med', 'pop', 'tap', 'fart_squeak', 'fart_wet', 'fartnote', 'munch', 'yum', 'giggle', 'fart_big', 'fart_mega'];
      const order = [...new Set([...first, ...SOUND_NAMES])];
      this._warmList = [];
      for (const name of order) {
        const s = SOUNDS[name];
        for (let i = 0; i < (s.notes || s.dur.length); i++) this._warmList.push(s.notes ? [name, 0, i] : [name, i, 0]);
      }
      this._warmList.reverse();
    }
    const step = () => {
      this._warmTimer = null;
      if (this._muted || !this.ctx) return;
      const began = Date.now();
      while (this._warmList.length && Date.now() - began < 7) this._buffer(...this._warmList.pop());
      if (this._warmList.length) this._warmTimer = setTimeout(step, 45);
    };
    this._warmTimer = setTimeout(step, wait);
  }
}
