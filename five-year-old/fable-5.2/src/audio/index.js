// The game's whole sound. Everything is synthesised; see fart.js (the star), toots.js (who
// farts how), voice.js + sfx.js (everything else) and music.js (the toy band).

import { clamp, dice, drain, makeRng, snapPenta } from './dsp.js';
import { FART_SR, TootRender, renderToot, tootLevel } from './fart.js';
import { planToot, planNote, VOICES, FOODS } from './toots.js';
import { RENDER, SFX_SR, SOUNDS, TAKES, gurgleLoop, impulse, strainLoop, stretchLoop, windLoop } from './sfx.js';
import { Music, MOOD_NAMES } from './music.js';
import { BEAT, SCORE, TUNES } from './tunes.js';

export { planToot, tootLevel, VOICES, FOODS, SOUNDS, TUNES };

const MAX_SHOTS = 24, MAX_TOOTS = 8, MAX_INFLATE = 4;
const SFX_CACHE_BYTES = 14e6;
const MUSIC = 0.56; // the band sits well behind the farts

// reverb send and throttling per sound (defaults: 0.16, 45 ms)
const WET = { chime: 0.4, twinkle: 0.45, sparkle: 0.4, arrive: 0.35, rainbowUp: 0.35, fanfare: 0.25, firework: 0.45, owl: 0.6, cricket: 0.4, magic: 0.4, snow: 0.45, cheer: 0.3, pop: 0.1, click: 0.08, clack: 0.08, touch: 0.05, clipclop: 0.12, thud: 0.1, tweet: 0.4, whinny: 0.25 };
const GAP = { touch: 60, clipclop: 45, rustle: 120, giggle1: 120, giggle2: 120, giggle3: 120, giggle4: 120, cheer: 500, arrive: 400, fanfare: 400, rainbowUp: 250, rumble: 200, cricket: 250, owl: 800, snore: 700, whoosh: 90, firework: 80, gasp: 150, ooh: 150, aww: 300, drumroll: 500 };
const POP_STEPS = [0, 2, 4, 7, 9, 12, 14, 16];

// pitch of the "holding it in" strain per voice, relative to its 220 Hz loop
const STRAIN = { tuba: 0.62, hill: 0.5, cloud: 0.6, pickle: 0.8, rocket: 0.85, poppy: 1.1, duchess: 1.35, squeak: 1.9, butterfly: 2, snail: 1.7, flower: 1.6, moon: 0.75, sleepy: 0.8, sun: 0.9, frog: 1, duck: 1.3, tree: 0.8, castle: 0.9, button: 0.9 };

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.vol = 1;
    this.musicVol = 1;
    this.muted = false;
    this.mood = 'day';
    this.wind = 0;
    this.shots = [];        // playing one-shots, oldest first
    this.last = new Map();  // per-name throttle
    this.sfx = new Map();   // name -> [AudioBuffer]
    this.sfxBytes = 0;
    this.lru = [];
    this.blown = new Map(); // inflate id -> nodes
    this.plans = new WeakMap();
    this.jobs = [];
    this.loops = {};
    this.unlocks = 0;
    this.rng = makeRng((Math.random() * 1e9) | 0);
    this.popStep = 2;
  }

  // ------------------------------------------------------------------------- life cycle

  unlock() {
    try {
      this.unlocks++;
      this.unlockAt = Date.now();
      if (!this.ctx && !this.#boot()) return;
      // before the first touch a browser would only refuse (and grumble in the console)
      const ua = globalThis.navigator && navigator.userActivation;
      if (ua && !ua.hasBeenActive && this.ctx.state === 'suspended') return;
      const { ctx } = this;
      if (ctx.state !== 'running' && !(typeof document !== 'undefined' && document.hidden)) {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
        // iOS wants an actual source started inside the gesture
        const s = ctx.createBufferSource();
        s.buffer = this.silence;
        s.connect(ctx.destination);
        s.start(0);
      } else if (ctx.state === 'running') {
        // iPadOS sometimes claims to run after an interruption while its clock stands still
        const now = Date.now();
        if (!this.clock || ctx.currentTime !== this.clock[0]) this.clock = [ctx.currentTime, now];
        else if (now - this.clock[1] > 1200) { this.clock = null; ctx.suspend().then(() => ctx.resume()).catch(() => {}); }
      }
    } catch { /* sound is never worth a crash */ }
  }

  get running() { return !!this.ctx && this.ctx.state === 'running' && !this.muted; }

  /** may we schedule right now? (also while a resume from this very gesture is in flight) */
  get #on() {
    if (!this.ctx || this.muted) return false;
    if (this.ctx.state === 'running') return true;
    return this.unlocks > 1 && Date.now() - this.unlockAt < 400;
  }

  #boot() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    // play even with the iPad's mute switch on, like any game or video
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* old Safari */ }
    let ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }
    this.ctx = ctx;
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    // buses -> glue compressor -> limiter -> safety curve -> out
    this.out = G(this.muted ? 0 : this.vol, ctx.destination);
    const clip = ctx.createWaveShaper();
    const N = 2048, cv = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const x = (i / N) * 2 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.15 * Math.tanh((a - 0.8) / 0.15)); }
    clip.curve = cv;
    clip.connect(this.out);
    const lim = ctx.createDynamicsCompressor();
    set(lim, { threshold: -5, knee: 2, ratio: 20, attack: 0.002, release: 0.12 });
    lim.connect(clip);
    const glue = ctx.createDynamicsCompressor();
    set(glue, { threshold: -17, knee: 14, ratio: 2.5, attack: 0.012, release: 0.22 });
    glue.connect(lim);
    this.master = G(0.68, glue); // compressors add make-up gain of their own (about +9 dB on quiet things)

    const room = ctx.createConvolver();
    room.normalize = false;
    const ch = [];
    for (const c of [0, 1]) this.#later(() => {
      ch[c] = impulse(ctx.sampleRate, c);
      if (!c) return;
      const ir = ctx.createBuffer(2, ch[0].length, ctx.sampleRate);
      ir.getChannelData(0).set(ch[0]); ir.getChannelData(1).set(ch[1]);
      room.buffer = ir;
    });
    room.connect(G(0.55, this.master));
    this.room = room;

    this.tootBus = G(1, this.master);
    this.sfxBus = G(1, this.master);
    this.musicGain = G(MUSIC * this.musicVol, this.master);
    this.duck = G(1, this.musicGain);
    this.musicGain.connect(G(0.3, room));
    this.silence = ctx.createBuffer(1, 64, ctx.sampleRate);

    this.music = new Music(ctx, this.duck, (b, rate) => this.#buffer(b, rate), (f) => this.#later(f));
    this.music.mood = this.mood;
    // first things first: a warm fart engine, then just enough instruments for the band to start
    for (const v of ['poppy', 'sun', 'pickle']) this.#later(() => { renderToot(planToot(v, 0.15, { rng: this.rng })); });
    this.music.queue(this.mood, 2);
    this.#prerender();
    this.timer = setInterval(() => { try { if (this.running) this.#tick(); } catch { /* next time */ } }, 90);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        try {
          if (document.hidden) { for (const id of [...this.blown.keys()]) this.inflateStop(id); ctx.suspend().catch(() => {}); }
          else ctx.resume().catch(() => {});
        } catch { /* not allowed right now; the next touch resumes */ }
      });
    }
    return true;
  }

  #tick() {
    this.music.tick();
    const now = performance.now();
    for (const [id, b] of this.blown) if (now - b.seen > 15000) this.inflateStop(id); // lost finger
    if (this.wind > 0.01 && !this.windNodes && this.loops.wind) this.setWind(this.wind);
  }

  /** queue a small job for idle slices */
  #later(f) {
    this.jobs.push(f);
    if (this.jobTimer) return;
    const run = () => {
      this.jobTimer = 0;
      const t = performance.now(), budget = this.music && this.music.band ? 4 : 8; // hurry until there is music
      while (this.jobs.length && performance.now() - t < budget) {
        try { // a job is a function, or a generator to be nudged along
          const j = this.jobs[0], q = j.next ? j.next() : j();
          if (j.next && !q.done) continue;
          this.jobs.shift();
          if (!j.next && q && q.next) this.jobs.unshift(q);
        } catch { this.jobs.shift(); }
      }
      if (this.jobs.length) this.jobTimer = setTimeout(run, 12);
    };
    this.jobTimer = setTimeout(run, 12);
  }

  #prerender() {
    const R = dice(this.rng);
    const self = this;
    const loop = (k, fn) => this.#later(function* () { const b = fn(R); self.loops[k] = self.#buffer(b.next ? yield* b : b, SFX_SR); });
    // warm the fart engine's JIT on short ones
    for (const v of VOICES) this.#later(() => { renderToot(planToot(v, 0.1, { rng: this.rng })); });
    loop('strain', strainLoop); loop('stretch', stretchLoop); loop('gurgle', gurgleLoop);
    for (const n of ['touch', 'pop', 'thud', 'boing', 'giggle1', 'giggle2', 'click', 'clack', 'sparkle', 'whoosh', 'arrive', 'fanfare', 'cheer']) this.#later(() => this.#takeSlowly(n, 0));
    this.#later(() => this.music.queue(this.mood));
    loop('wind', windLoop);
    for (const n of SOUNDS) this.#later(() => this.#takeSlowly(n, 0));
    this.#later(() => this.music.queueAll());
  }

  #buffer(data, rate) {
    const b = this.ctx.createBuffer(1, data.length, rate);
    if (b.copyToChannel) b.copyToChannel(data, 0); else b.getChannelData(0).set(data);
    return b;
  }

  // ------------------------------------------------------------------------------ levels

  setVolume(v) { this.vol = clamp(+v || 0, 0, 1); this.#ramp(this.out, this.muted ? 0 : this.vol); }
  setMusicVolume(v) { this.musicVol = clamp(+v || 0, 0, 1); this.#ramp(this.musicGain, MUSIC * this.musicVol); }
  #ramp(node, v, tau = 0.03) {
    try { if (node) { const t = this.ctx.currentTime; node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(v, t, tau); } } catch { /* ignore */ }
  }

  suspendAll(on) {
    on = !!on;
    if (on === this.muted) return;
    if (on) {
      for (const id of [...this.blown.keys()]) this.inflateStop(id);
      for (const s of [...this.shots]) this.#fade(s, 0.02);
    }
    this.muted = on;
    this.#ramp(this.out, on ? 0 : this.vol);
  }

  /** dip the music to (1-depth) for `len` seconds */
  #dip(depth, len) {
    const t = this.ctx.currentTime, g = this.duck.gain, end = t + len;
    if (this.dipEnd > t && this.dipDepth >= depth && this.dipEnd >= end) return;
    if (this.dipEnd > t) depth = Math.max(depth, this.dipDepth);
    this.dipDepth = depth;
    this.dipEnd = Math.max(end, this.dipEnd || 0);
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.05);
    g.setTargetAtTime(1, this.dipEnd, 0.4);
  }

  // --------------------------------------------------------------------------- one-shots

  /** one playing thing: gain -> pan -> bus, plus reverb send. Holds one or more sources. */
  #strip({ x = 0, gain = 1, wet = 0.16, bus, kind = 'sfx' }) {
    const { ctx } = this, g = ctx.createGain(), nodes = [g];
    g.gain.value = clamp(Number.isFinite(gain) ? gain : 1, 0, 2);
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(+x || 0, -1, 1) * 0.65; g.connect(p); out = p; nodes.push(p); }
    out.connect(bus);
    if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet; out.connect(w); w.connect(this.room); nodes.push(w); }
    const shot = { g, nodes, kind, srcs: new Set(), open: false };
    this.shots.push(shot);
    const same = this.shots.filter((q) => q.kind === kind && !q.dying);
    if (kind === 'toot' && same.length > MAX_TOOTS) this.#fade(same[0], 0.06);
    const alive = this.shots.filter((q) => !q.dying);
    if (alive.length > MAX_SHOTS) this.#fade(alive[0], 0.04);
    return shot;
  }
  #source(shot, to, buffer, t, rate = 1) {
    const s = this.ctx.createBufferSource(), now = this.ctx.currentTime;
    s.buffer = buffer;
    s.playbackRate.value = rate;
    s.connect(to);
    shot.srcs.add(s);
    s.onended = () => {
      shot.srcs.delete(s);
      if (to !== shot.g) to.disconnect();
      if (shot.srcs.size || shot.open) return;
      this.#drop(shot);
    };
    const late = now - t;
    if (late > 0.004) s.start(now, late); else s.start(t);
  }
  #drop(shot) {
    const i = this.shots.indexOf(shot);
    if (i >= 0) this.shots.splice(i, 1);
    for (const n of shot.nodes) n.disconnect();
  }
  #shot(buffer, o) {
    const shot = this.#strip(o);
    this.#source(shot, shot.g, buffer, this.ctx.currentTime + Math.max(0, +o.delay || 0) + 0.002, o.rate);
  }
  #fade(shot, tau) {
    if (shot.dying) return;
    shot.dying = true;
    shot.open = false;
    const t = this.ctx.currentTime;
    shot.g.gain.cancelScheduledValues(t);
    shot.g.gain.setTargetAtTime(0, t, tau);
    for (const s of shot.srcs) { try { s.stop(t + tau * 7); } catch { /* not started */ } }
    if (!shot.srcs.size) this.#drop(shot);
  }

  /**
   * Farts are computed while they play: the first third of a second right away, the rest in
   * slices of a few ms, stitched together with short crossfades.
   */
  #stream(r, shot, t0) {
    const { ctx } = this, sr = r.sr, X = Math.floor(0.004 * sr), fx = X / sr;
    let from = 0;
    const piece = (to) => {
      const end = Math.min(r.length, to + X), last = end >= r.length;
      r.upTo(end / sr);
      const buf = this.#buffer(r.out.subarray(from, end), sr), t = t0 + from / sr, g = ctx.createGain();
      const T = Math.max(t, ctx.currentTime), stop = t0 + (end - X) / sr;
      if (from > 0) { g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + fx); }
      if (!last && stop > T + fx) { g.gain.setValueAtTime(1, stop); g.gain.linearRampToValueAtTime(0, stop + fx); }
      g.connect(shot.g);
      shot.open = !last;
      this.#source(shot, g, buf, t);
      from = end - X;
      return last;
    };
    const step = Math.max(0.16, Math.min(0.6, 0.5 / Math.max(1, r.cost / (r.length / sr))));
    const next = () => {
      try {
        if (shot.dying) return;
        if (!piece(from + Math.floor(step * sr))) setTimeout(next, 4);
      } catch { this.#fade(shot, 0.02); }
    };
    try {
      if (r.cost < 1 || r.length < 0.5 * sr) piece(r.length);
      else if (!piece(Math.floor(0.34 * sr))) setTimeout(next, 8);
    } catch { this.#fade(shot, 0.02); }
  }

  /** quieter when many farts overlap, so a frenzy stays a texture instead of a wall */
  #crowd() {
    const n = this.shots.reduce((a, q) => a + (q.kind === 'toot' && !q.dying ? 1 : 0), 0);
    return 1 / Math.sqrt(1 + 0.4 * n);
  }

  /** optional: compute the beginning ahead of time (e.g. while the finger is still down) */
  prepare(plan) {
    if (!this.ctx || this.muted || !plan || this.plans.has(plan)) return;
    try { const r = new TootRender(plan); r.upTo(0.3); this.plans.set(plan, r); } catch { /* ignore */ }
  }

  toot(plan, { x = 0, gain = 1, delay = 0 } = {}) {
    if (!this.#on || !plan || !plan.parts) return;
    try {
      // a prepared render may be half done and is used up by playing it once
      const r = this.plans.get(plan) || new TootRender(plan);
      this.plans.delete(plan);
      const shot = this.#strip({ x, gain: gain * this.#crowd(), wet: 0.14 + 0.1 * plan.size, bus: this.tootBus, kind: 'toot' });
      this.#stream(r, shot, this.ctx.currentTime + Math.max(0, +delay || 0) + 0.004);
      if (plan.size > 0.3) this.#dip(0.15 + 0.4 * plan.size, plan.dur * 0.9 + delay);
    } catch { /* ignore */ }
  }

  tootNote(voice, midi, { x = 0, dur = 0.4, gain = 1, delay = 0 } = {}) {
    if (!this.#on) return;
    try {
      const plan = planNote(voice, +midi || 60, { dur: clamp(dur, 0.08, 3), rng: this.rng });
      this.#shot(this.#buffer(renderToot(plan), FART_SR), { x, gain: gain * this.#crowd(), delay, wet: 0.2, bus: this.tootBus, kind: 'toot' });
    } catch { /* ignore */ }
  }

  /** buffer of take i of a sound, rendered on demand, least recently used thrown away */
  #take(name, i) { return drain(this.#takeSlowly(name, i)); }
  *#takeSlowly(name, i) {
    const k = name + '/' + i, had = this.sfx.get(k);
    if (had) { this.sfx.delete(k); this.sfx.set(k, had); return had; }
    const g = RENDER[name](dice(this.rng)), b = this.#buffer(g.next ? yield* g : g, SFX_SR);
    if (this.sfx.has(k)) return this.sfx.get(k);
    this.sfx.set(k, b);
    this.sfxBytes += b.length * 4;
    for (const [old, ob] of this.sfx) {
      if (this.sfxBytes < SFX_CACHE_BYTES || old === k) break;
      this.sfx.delete(old);
      this.sfxBytes -= ob.length * 4;
    }
    return b;
  }

  play(name, { x = 0, gain = 1, pitch, delay = 0 } = {}) {
    if (!this.#on || !RENDER[name]) return;
    try {
      const now = performance.now() + delay * 1000, prev = this.last.get(name) ?? -1e9;
      if (Math.abs(now - prev) < (GAP[name] || 35)) return;
      this.last.set(name, now);
      const n = TAKES[name] || 2;
      // prefer takes that exist; make a new one in the background until we have them all
      let have = 0;
      while (have < n && this.sfx.has(name + '/' + have)) have++;
      const buf = this.#take(name, have ? Math.floor(this.rng() * have) : 0);
      if (have < n) this.#later(() => this.#takeSlowly(name, Math.max(have, 1)));
      let semi = Number.isFinite(pitch) ? pitch : 0;
      if (name === 'pop') {
        if (Number.isFinite(pitch)) semi = snapPenta(60 + pitch) - 60;
        else { // a little random melody, never the same note twice
          let s = this.popStep;
          while (s === this.popStep) s = clamp(this.popStep + Math.round((this.rng() - 0.5) * 6), 0, 7);
          this.popStep = s; semi = POP_STEPS[s];
        }
      } else if (!Number.isFinite(pitch) && name !== 'chime' && name !== 'fanfare' && name !== 'arrive' && name !== 'rainbowUp') semi = (this.rng() - 0.5) * 0.8;
      this.#shot(buf, { x, gain, delay, rate: Math.pow(2, clamp(semi, -30, 30) / 12), wet: WET[name] ?? 0.16, bus: this.sfxBus });
      if (name === 'arrive' || name === 'fanfare' || name === 'rainbowUp') this.#dip(0.5, buf.duration * 0.7);
    } catch { /* ignore */ }
  }

  // ------------------------------------------------------------------------ holding it in

  inflateStart(id, voice, x = 0) {
    if (!this.#on) return;
    try {
      if (this.blown.has(id)) this.inflateStop(id);
      if (this.blown.size >= MAX_INFLATE) this.inflateStop(this.blown.keys().next().value);
      const { ctx } = this, t = ctx.currentTime, all = [], base = STRAIN[voice] || 1;
      const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; all.push(g); return g; };
      const out = gain(0);
      let end = out;
      if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); all.push(end); out.connect(end); end.pan.value = clamp(x, -1, 1) * 0.65; }
      end.connect(this.sfxBus);
      const w = gain(0.12); end.connect(w); w.connect(this.room);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.6; lp.connect(out); all.push(lp);
      const srcs = [];
      const loop = (k, rate, v, to) => {
        const buf = this.loops[k];
        if (!buf) return null;
        const s = ctx.createBufferSource(), g = gain(v);
        s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
        s.connect(g); g.connect(to);
        s.start(t, this.rng() * buf.duration);
        srcs.push(s);
        return { s, g };
      };
      const n = { base, out, pan: end, lp, all, srcs, amt: 0, seen: performance.now() };
      n.strain = loop('strain', base * 0.8, 0.05, lp);
      n.stretch = loop('stretch', Math.sqrt(base) * 0.6, 0.12, lp);
      n.gurgle = loop('gurgle', Math.pow(base, 0.3) * 0.8, 0.3, out);
      // the tremble
      const lfo = ctx.createOscillator(), lg = gain(0), ag = gain(0);
      lfo.frequency.value = 10;
      lfo.connect(lg); lfo.connect(ag);
      if (n.strain) lg.connect(n.strain.s.playbackRate);
      if (n.stretch) lg.connect(n.stretch.s.playbackRate);
      ag.connect(out.gain);
      lfo.start(t); srcs.push(lfo);
      Object.assign(n, { lfo, lg, ag });
      out.gain.setTargetAtTime(0.55, t, 0.05);
      this.blown.set(id, n);
    } catch { /* ignore */ }
  }

  inflateSet(id, amount, x) {
    const n = this.blown.get(id);
    if (!n) return;
    try {
      const t = this.ctx.currentTime, a = clamp(+amount || 0, 0, 1), now = performance.now();
      const dt = Math.max(0.008, (now - n.seen) / 1000);
      n.speed = clamp((a - n.amt) / dt, 0, 1.5) * 0.3 + (n.speed || 0) * 0.7; // how fast the rubber is moving
      n.amt = a; n.seen = now;
      const to = (p, v, tau = 0.05) => p.setTargetAtTime(v, t, tau);
      const hot = Math.max(0, (a - 0.8) / 0.2);
      if (n.strain) { to(n.strain.s.playbackRate, n.base * (0.8 + 1.15 * Math.pow(a, 1.3))); to(n.strain.g.gain, 0.04 + 0.4 * a * a); }
      if (n.stretch) { to(n.stretch.s.playbackRate, Math.sqrt(n.base) * (0.6 + 0.85 * a)); to(n.stretch.g.gain, 0.06 + 0.22 * a + 0.3 * n.speed); }
      if (n.gurgle) { to(n.gurgle.g.gain, 0.3 + 0.2 * Math.sin(Math.PI * a)); to(n.gurgle.s.playbackRate, Math.pow(n.base, 0.3) * (0.8 + 0.5 * a)); }
      to(n.lp.frequency, 700 + 2500 * a);
      to(n.lfo.frequency, 9 + 6 * hot);
      to(n.lg.gain, 0.012 + 0.075 * hot);
      to(n.ag.gain, 0.16 * hot);
      to(n.out.gain, 0.5 + 0.3 * a);
      if (Number.isFinite(x) && n.pan.pan) to(n.pan.pan, clamp(x, -1, 1) * 0.65);
    } catch { /* ignore */ }
  }

  inflateStop(id) {
    const n = this.blown.get(id);
    if (!n) return;
    this.blown.delete(id);
    try {
      const t = this.ctx.currentTime;
      n.ag.gain.setTargetAtTime(0, t, 0.008);
      n.out.gain.cancelScheduledValues(t);
      n.out.gain.setTargetAtTime(0, t, 0.014);
      for (const s of n.srcs) s.stop(t + 0.15);
      n.lfo.onended = () => { for (const q of n.all) q.disconnect(); };
    } catch { /* ignore */ }
  }

  // ------------------------------------------------------------------------------- music

  setMood(mood) {
    if (!MOOD_NAMES.includes(mood)) return;
    this.mood = mood;
    try { if (this.music) this.music.setMood(mood); } catch { /* ignore */ }
  }

  melodyLength(tune) { return (TUNES[tune] || TUNES.ode).length; }

  melodyNote(tune, i, { voice = 'poppy', x = 0 } = {}) {
    const name = SCORE[tune] ? tune : 'ode', S = SCORE[name], k = ((Math.floor(i) % S.length) + S.length) % S.length || 0;
    const n = S[k], dur = n.beats * BEAT[name], res = { dur, last: k === S.length - 1 };
    if (!this.#on) return res;
    try {
      const M = this.music, t = this.ctx.currentTime + 0.004, bus = this.tuneBus || (this.tuneBus = this.#tuneBus());
      this.#dip(0.82, Math.max(1.8, dur + 1.2));
      if (name === 'ode') {
        this.tootNote(voice, n.midi, { x, dur: Math.max(0.3, dur * 0.95) });
        const down = n.beat === 0 || n.beat === 2;
        if (n.beat % 1 === 0) {
          if (down) this.#tone(bus, 'tub', n.chord.bass > 47 ? n.chord.bass - 12 : n.chord.bass, t, 0.8);
          n.chord.notes.forEach((m, j) => this.#tone(bus, 'uke', m, t + 0.012 + j * 0.011, down ? 0.34 : 0.55, -0.2));
        }
        this.#tone(bus, 'glock', n.midi + 12, t, 0.5, 0.2);
        this.#tone(bus, 'glock', n.midi + 24, t, 0.22, 0.2);
        if (res.last) [0, 4, 7, 12].forEach((s, j) => this.#tone(bus, 'glock', 84 + s, t + 0.1 + j * 0.07, 0.6, 0.2));
      } else {
        this.#tone(bus, 'box', n.midi, t, 0.95, x * 0.4);
        this.#tone(bus, 'box', n.midi + 12, t + 0.006, 0.25, x * 0.4);
        if (n.beat % 2 === 0) {
          const c = n.chord;
          this.#tone(bus, 'bass', c.bass > 47 ? c.bass - 12 : c.bass, t, 0.45);
          if (this.lastPad !== c || t > this.padEnd - 0.3) {
            c.notes.forEach((m, j) => M.sustain(bus, 'pad', m, t, 1.9, 0.36, (j - 1) * 0.3));
            this.lastPad = c; this.padEnd = t + 1.9;
          }
        } else this.#tone(bus, 'box', n.chord.notes[1], t + 0.01, 0.35, -0.2);
        if (res.last) [0, 4, 7, 12].forEach((s, j) => this.#tone(bus, 'box', 72 + s, t + 0.35 + j * 0.22, 0.5));
      }
    } catch { /* ignore */ }
    return res;
  }
  #tuneBus() { const g = this.ctx.createGain(); g.connect(this.sfxBus); const w = this.ctx.createGain(); w.gain.value = 0.35; g.connect(w); w.connect(this.room); return g; }
  #tone(bus, inst, midi, t, v, pan) {
    const M = this.music, [k, root] = M.key(inst, midi);
    if (!M.bank.has(k)) M.render(inst, root);
    M.note(bus, inst, midi, t, v, pan);
  }

  setWind(v) {
    this.wind = clamp(+v || 0, 0, 1);
    if (!this.ctx || !this.loops.wind) return;
    try {
      if (!this.windNodes) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.loops.wind; s.loop = true; g.gain.value = 0;
        s.connect(g); g.connect(this.sfxBus); s.start();
        this.windNodes = { s, g };
      }
      this.windNodes.g.gain.setTargetAtTime(this.wind * 0.6, this.ctx.currentTime, 0.5);
      this.windNodes.s.playbackRate.setTargetAtTime(0.8 + 0.5 * this.wind, this.ctx.currentTime, 0.8);
    } catch { /* ignore */ }
  }
}

function set(node, o) { for (const k in o) if (node[k]) node[k].value = o[k]; }
