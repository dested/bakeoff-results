// Audio engine: mixing graph, sfx voice management, music/ambience crossfades, low-health heartbeat.
// Works with any BaseAudioContext so sounds can be rendered offline for testing.
import { impulseResponse, clamp } from './dsp.js';
import { voice, tone, noise, kRate } from './synth.js';
import { SFX } from './sfx.js';
import { Track, TRACKS } from './music.js';
import { Bed, BEDS } from './ambience.js';
import { SFX_LEVELS } from './levels.js';

export const MAX_VOICES = 48;
const HEAR_RANGE = 30; // game units
// sounds that are musical (pitched chords) — no random pitch variation so they stay in tune
const NO_VARY = new Set(['levelup', 'death', 'quest', 'party_join', 'revive', 'trade_done', 'drop_1', 'drop_2', 'drop_3', 'drop_4', 'ui_open', 'ui_close', 'mend', 'gold_sell', 'boss_phase', 'chat', 'waypoint']);
const SFX_BASE = 0.9;
const MUSIC_BASE = 0.55;
const AMB_BASE = 0.7;

let SOFT_CLIP = null;
function softClipCurve() {
  if (SOFT_CLIP) return SOFT_CLIP;
  const n = 4096;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = ((i / (n - 1)) * 2 - 1) * 2; // the curve spans input -2..2 (signal is pre-scaled by 0.5)
    const a = Math.abs(u);
    const y = a < 0.9 ? a : 0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1);
    c[i] = Math.sign(u) * y;
  }
  SOFT_CLIP = c;
  return c;
}

export class Engine {
  constructor(ctx, { offline = false, limiter = true } = {}) {
    this.ctx = ctx;
    this.offline = offline;
    this.useLimiter = limiter;
    this.voices = [];
    this.recent = new Map();
    this.lx = 0;
    this.ly = 0;
    this.track = null;
    this.musicName = 'none';
    this.oldTracks = [];
    this.bed = null;
    this.bedName = 'none';
    this.oldBeds = [];
    this.lowHealth = 0;
    this.nextBeat = 0;
    this.notes = []; // end times of scheduled music/ambience notes (for stats)
    this.dead = []; // { end, nodes } terminal nodes to detach once their voice has finished
    this.stats = { nodes: 0, sfx: 0, merged: 0, stolen: 0 };
    this.vol = { master: 1, music: 1, sfx: 1, muted: false };
    this._build();
  }

  _g(v = 1) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  _build() {
    const ctx = this.ctx;
    // master chain: master -> limiter -> destination
    this.master = this._g(1);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -5;
    lim.knee.value = 4;
    lim.ratio.value = 16;
    lim.attack.value = 0.002;
    lim.release.value = 0.2;
    this.limiter = lim;
    if (this.useLimiter) {
      // compressor, then a transparent-until-0.9 soft clipper so overshoots never hard-clip
      const pre = this._g(0.5);
      const clip = ctx.createWaveShaper();
      clip.curve = softClipCurve();
      this.master.connect(lim);
      lim.connect(pre);
      pre.connect(clip);
      clip.connect(ctx.destination);
    } else this.master.connect(ctx.destination);
    // shared reverb
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulseResponse(ctx, 2.2, 2.3);
    this.reverbOut = this._g(0.55);
    this.reverb.connect(this.reverbOut);
    this.reverbOut.connect(this.master);
    // music: in -> lowpass (low health) -> duck -> volume -> master ; wet in -> lowpass -> volume -> reverb
    this.musicIn = this._g(1);
    this.musicLP = this._lp();
    this.musicDuck = this._g(1);
    this.musicVol = this._g(MUSIC_BASE);
    this.musicIn.connect(this.musicLP);
    this.musicLP.connect(this.musicDuck);
    this.musicDuck.connect(this.musicVol);
    this.musicVol.connect(this.master);
    this.musicWetIn = this._g(1);
    this.musicWetLP = this._lp();
    this.musicWetVol = this._g(MUSIC_BASE);
    this.musicWetIn.connect(this.musicWetLP);
    this.musicWetLP.connect(this.musicWetVol);
    this.musicWetVol.connect(this.reverb);
    // sfx
    this.sfxIn = this._g(1);
    this.sfxVol = this._g(SFX_BASE);
    this.sfxIn.connect(this.sfxVol);
    this.sfxVol.connect(this.master);
    this.sfxWetIn = this._g(1);
    this.sfxWetVol = this._g(SFX_BASE);
    this.sfxWetIn.connect(this.sfxWetVol);
    this.sfxWetVol.connect(this.reverb);
    // ambience rides on the sfx volume
    this.ambIn = this._g(AMB_BASE);
    this.ambIn.connect(this.sfxIn);
    this.ambWetIn = this._g(AMB_BASE);
    this.ambWetIn.connect(this.sfxWetIn);
    // heartbeat
    this.hbOut = this._g(1);
    this.hbOut.connect(this.sfxIn);
  }

  _lp() {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    kRate(f.frequency, f.Q, f.gain, f.detune);
    f.frequency.value = 20000;
    f.Q.value = 0.5;
    return f;
  }

  now() { return this.ctx.currentTime; }

  /** Create a voice whose terminal gain nodes feed `outBus`/`wetBus`; see done()/retire(). */
  voiceOn(outBus, wetBus, t, p = 1, vol = 1, pan = 0) {
    const ctx = this.ctx;
    const o = ctx.createGain();
    o.gain.value = vol;
    let term = o;
    if (pan) {
      const pn = ctx.createStereoPanner();
      pn.pan.value = pan;
      o.connect(pn);
      term = pn;
    }
    term.connect(outBus);
    let w = null;
    if (wetBus) {
      w = ctx.createGain();
      w.gain.value = vol;
      w.connect(wetBus);
    }
    const v = voice(ctx, o, w, t, p);
    v.term = w ? [term, w] : [term];
    return v;
  }
  /** register a finished-building voice: its nodes are detached from the graph after it ends */
  done(v) { this.retire(v.end + 0.05, v.term, v.n); }
  /**
   * Schedule terminal nodes to be disconnected at `end`. Chrome keeps processing finished subgraphs that
   * are still connected until they are garbage collected, so explicit detaching keeps CPU flat over time.
   */
  retire(end, nodes, n = 0) {
    this.notes.push(end);
    this.stats.nodes += n;
    this.dead.push({ end, nodes });
  }
  _cleanup(now) {
    if (!this.dead.length) return;
    let keep = null;
    for (let i = 0; i < this.dead.length; i++) {
      const d = this.dead[i];
      if (d.end < now) {
        for (const nd of d.nodes) {
          try { nd.disconnect(); } catch (e) { /* ignore */ }
        }
        if (!keep) keep = this.dead.slice(0, i);
      } else if (keep) keep.push(d);
    }
    if (keep) this.dead = keep;
  }
  noteReg(end, n = 1) {
    this.notes.push(end);
    this.stats.nodes += n;
  }

  // ------------------------------------------------------------ volumes
  _applyMaster() {
    const t = this.now();
    const v = this.vol.muted ? 0 : clamp(this.vol.master, 0, 1);
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(v, t, 0.03);
  }
  setMaster(v) { this.vol.master = +v || 0; this._applyMaster(); }
  setMuted(b) { this.vol.muted = !!b; this._applyMaster(); }
  setMusicVolume(v) {
    this.vol.music = clamp(+v || 0, 0, 1);
    const t = this.now();
    for (const g of [this.musicVol.gain, this.musicWetVol.gain]) g.setTargetAtTime(this.vol.music * MUSIC_BASE, t, 0.05);
  }
  setSfxVolume(v) {
    this.vol.sfx = clamp(+v || 0, 0, 1);
    const t = this.now();
    for (const g of [this.sfxVol.gain, this.sfxWetVol.gain]) g.setTargetAtTime(this.vol.sfx * SFX_BASE, t, 0.05);
  }

  setListener(x, y) {
    if (Number.isFinite(x)) this.lx = x;
    if (Number.isFinite(y)) this.ly = y;
  }

  // ------------------------------------------------------------ sfx
  play(name, opts = {}) {
    const fn = SFX[name];
    if (!fn) return null;
    const ctx = this.ctx;
    if (!this.offline && ctx.state !== 'running') return null;
    if (this.vol.muted || this.vol.master <= 0 || this.vol.sfx <= 0) return null;
    let vol = opts.vol == null ? 1 : +opts.vol;
    if (!(vol > 0)) return null;
    const now = opts.at != null ? opts.at : this.now();
    // positional attenuation + pan
    let pan = 0, dist = 0;
    if (opts.x != null && opts.y != null && Number.isFinite(+opts.x) && Number.isFinite(+opts.y)) {
      const dx = opts.x - this.lx, dy = opts.y - this.ly;
      dist = Math.hypot(dx, dy);
      if (dist >= HEAR_RANGE) return null;
      const k = dist <= 4 ? 1 : 1 - (dist - 4) / (HEAR_RANGE - 4);
      vol *= Math.pow(k, 1.6);
      pan = clamp(dx / 14, -0.85, 0.85);
    }
    if (vol < 0.005) return null;
    vol = Math.min(vol, 1.5) * (SFX_LEVELS[name] ?? 1);
    // rate limiting: identical sounds within 50 ms merge into a few louder voices
    const clock = this.offline ? now * 1000 : (typeof performance !== 'undefined' ? performance.now() : Date.now());
    let r = this.recent.get(name);
    if (r && clock - r.t < 50) {
      if (r.n >= 3) {
        if (r.voice && !r.voice.stolen && r.boost < 1.9) {
          r.boost = Math.min(1.9, r.boost + 0.15);
          r.voice.g.gain.setTargetAtTime(r.voice.base * r.boost, now, 0.005);
        }
        this.stats.merged++;
        return null;
      }
      r.n++;
    } else {
      r = { t: clock, n: 1, boost: 1, voice: null };
      this.recent.set(name, r);
    }
    if (this.recent.size > 200) {
      for (const [k, e] of this.recent) if (clock - e.t > 1000) this.recent.delete(k);
    }
    // voice cap: drop finished, steal the oldest if needed
    this._prune(now);
    if (this.dead.length > 64) this._cleanup(this.now());
    if (this.voices.length >= MAX_VOICES) this._steal(now);
    // per-voice chain: gain -> [lowpass if far] -> [pan] -> sfx bus
    const g = ctx.createGain();
    g.gain.value = vol;
    let last = g;
    let n = 1;
    if (dist > 9) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 18000 * Math.pow(2500 / 18000, (dist - 9) / (HEAR_RANGE - 9));
      last.connect(lp);
      last = lp;
      n++;
    }
    if (pan) {
      const pn = ctx.createStereoPanner();
      pn.pan.value = pan;
      last.connect(pn);
      last = pn;
      n++;
    }
    last.connect(this.sfxIn);
    const wg = ctx.createGain();
    wg.gain.value = vol * (1 + (dist / HEAR_RANGE) * 1.5);
    wg.connect(this.sfxWetIn);
    let p = opts.pitch == null ? 1 : +opts.pitch || 1;
    if (!NO_VARY.has(name) && opts.pitch == null) p *= 1 + (Math.random() * 2 - 1) * 0.045;
    const v = voice(ctx, g, wg, now + (this.offline ? 0 : 0.004), p);
    try {
      fn(v);
    } catch (e) {
      if (!this._warned) { this._warned = true; console.warn('[audio] sfx error', name, e); }
    }
    const rec = { end: v.end + 0.05, g, base: vol, srcs: v.srcs, name };
    rec.dead = { end: rec.end + 0.05, nodes: [last, wg] };
    this.dead.push(rec.dead);
    this.voices.push(rec);
    r.voice = rec;
    this.stats.sfx++;
    this.stats.nodes += v.n + n + 1;
    return rec;
  }

  _prune(now) {
    if (this.voices.length && this.voices[0].end <= now) this.voices = this.voices.filter((v) => v.end > now);
    else if (this.voices.length > MAX_VOICES / 2) this.voices = this.voices.filter((v) => v.end > now);
  }

  _steal(now) {
    // prefer stealing the voice closest to finishing
    let bi = 0;
    for (let i = 1; i < this.voices.length; i++) if (this.voices[i].end < this.voices[bi].end) bi = i;
    const v = this.voices.splice(bi, 1)[0];
    v.stolen = true;
    try {
      v.g.gain.cancelScheduledValues(now);
      v.g.gain.setTargetAtTime(0, now, 0.008);
    } catch (e) { /* ignore */ }
    for (const s of v.srcs) {
      try { s.stop(now + 0.05); } catch (e) { /* already stopped */ }
    }
    if (v.dead) v.dead.end = Math.min(v.dead.end, now + 0.08);
    this.stats.stolen++;
  }

  // ------------------------------------------------------------ music & ambience
  music(name, at) {
    if (name == null || name === '') name = 'none';
    if (name !== 'none' && !TRACKS[name]) return; // unknown track: keep playing what we have
    if (name === this.musicName) return;
    this.musicName = name;
    const t = at != null ? at : this.now();
    if (this.track) {
      this.track.stop(t, 2);
      this.oldTracks.push(this.track);
      this.track = null;
    }
    if (name !== 'none') {
      this.track = new Track(this, name);
      this.track.start(t, this.oldTracks.length ? 2 : 1.2);
    }
  }

  ambience(name, at) {
    if (name == null || name === '') name = 'none';
    if (name !== 'none' && !BEDS[name]) return;
    if (name === this.bedName) return;
    this.bedName = name;
    const t = at != null ? at : this.now();
    if (this.bed) {
      this.bed.stop(t, 2.5);
      this.oldBeds.push(this.bed);
      this.bed = null;
    }
    if (name !== 'none') {
      this.bed = new Bed(this, name);
      this.bed.start(t, 2.5);
    }
  }

  setLowHealth(v) {
    v = clamp(+v || 0, 0, 1);
    if (Math.abs(v - this.lowHealth) < 0.005) return;
    this.lowHealth = v;
    const k = clamp((v - 0.3) / 0.7, 0, 1);
    const f = 20000 * Math.pow(900 / 20000, Math.pow(k, 0.8));
    const t = this.now();
    this.musicLP.frequency.setTargetAtTime(f, t, 0.25);
    this.musicWetLP.frequency.setTargetAtTime(f, t, 0.25);
    this.musicDuck.gain.setTargetAtTime(1 - 0.35 * k, t, 0.3);
    this.ambIn.gain.setTargetAtTime(AMB_BASE * (1 - 0.4 * k), t, 0.3);
  }

  _heartbeat(t, k) {
    const v = this.voiceOn(this.hbOut, null, t);
    const V = 0.2 + 0.3 * k;
    for (const [dt, s, fk] of [[0, 1, 1], [0.19, 0.7, 1.08]]) {
      tone(v, { t: dt, f: 78 * fk, f2: 45 * fk, glide: 0.09, a: 0.004, d: 0.24, vol: V * s });
      tone(v, { t: dt, type: 'triangle', f: 160 * fk, f2: 90 * fk, glide: 0.06, a: 0.003, d: 0.1, vol: V * s * 0.35, flt: 'lowpass', ff: 420 });
      noise(v, { t: dt, color: 'brown', flt: 'lowpass', ff: 220, a: 0.004, d: 0.1, vol: V * s * 0.45 });
    }
    this.done(v);
  }

  /** Lookahead scheduler: call regularly with the time up to which events should be scheduled. */
  tick(until) {
    const now = this.now();
    this._cleanup(now);
    if (this.track) this.track.schedule(until, now);
    for (let i = this.oldTracks.length - 1; i >= 0; i--) {
      const tr = this.oldTracks[i];
      if (!tr.schedule(until, now) && now > tr.stopAt + 0.3) {
        tr.dispose();
        this.oldTracks.splice(i, 1);
      }
    }
    if (this.bed) this.bed.tick(now, until);
    for (let i = this.oldBeds.length - 1; i >= 0; i--) {
      const b = this.oldBeds[i];
      if (!b.tick(now, until)) {
        b.dispose();
        this.oldBeds.splice(i, 1);
      }
    }
    // heartbeat
    if (this.lowHealth > 0.3) {
      const k = clamp((this.lowHealth - 0.3) / 0.7, 0, 1);
      if (this.nextBeat < now) this.nextBeat = now + 0.05;
      let guard = 0;
      while (this.nextBeat < until && guard++ < 4) {
        this._heartbeat(this.nextBeat, k);
        this.nextBeat += 1.05 - 0.6 * k; // ~57 bpm -> ~133 bpm
      }
    }
    // stats bookkeeping
    if (this.notes.length > 256) this.notes = this.notes.filter((e) => e > now);
  }

  activeNotes() {
    const now = this.now();
    this.notes = this.notes.filter((e) => e > now);
    return this.notes.length;
  }
  activeVoices() {
    this._prune(this.now());
    return this.voices.length;
  }
}

export { SFX, TRACKS, BEDS };
