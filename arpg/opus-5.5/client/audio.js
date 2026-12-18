// Wickhollow audio: all sound and music synthesised with the Web Audio API (no files, no network).
// Public singleton `audio` — see API notes below. Implementation lives in client/audio/.
import { Engine } from './audio/engine.js';
import { SFX_NAMES } from './audio/sfx.js';
import { TRACK_NAMES } from './audio/music.js';
import { BED_NAMES } from './audio/ambience.js';

const LOOKAHEAD = 0.3; // seconds of music/ambience scheduled ahead
const LOOKAHEAD_HIDDEN = 1.6; // background tabs throttle timers to ~1 Hz

function safe(fn) {
  try { return fn(); } catch (e) { if (!safe.warned) { safe.warned = true; console.warn('[audio]', e); } return undefined; }
}

export const audio = {
  unlocked: false,
  ctx: null,
  engine: null,
  sfxNames: SFX_NAMES,
  trackNames: ['title', 'town', 'fields', 'mire', 'vaults', 'cathedral', 'boss', 'none'].filter((n) => n === 'none' || TRACK_NAMES.includes(n)),
  ambienceNames: [...BED_NAMES, 'none'],
  _timer: 0,
  _resumeTimer: 0,
  _pending: { master: 1, muted: false, music: 1, sfx: 1, low: 0, track: 'none', amb: 'none', lx: 0, ly: 0 },

  /** Create the AudioContext immediately and keep trying to resume it until it runs. Never throws. */
  init() {
    if (this.ctx) return;
    safe(() => {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      let ctx;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
      this.ctx = ctx;
      const eng = new Engine(ctx);
      this.engine = eng;
      const P = this._pending;
      eng.setMaster(P.master);
      eng.setMuted(P.muted);
      eng.setMusicVolume(P.music);
      eng.setSfxVolume(P.sfx);
      eng.setListener(P.lx, P.ly);
      eng.music(P.track);
      eng.ambience(P.amb);
      eng.setLowHealth(P.low);
      const check = () => {
        const running = ctx.state === 'running';
        if (running && !this.unlocked) this.unlocked = true;
        if (running && this._resumeTimer) { clearInterval(this._resumeTimer); this._resumeTimer = 0; }
        if (!running && !this._resumeTimer && ctx.state !== 'closed') this._resumeTimer = setInterval(tryResume, 500);
      };
      const tryResume = () => {
        if (ctx.state === 'running') { check(); return; }
        if (ctx.state === 'closed') return;
        try {
          const p = ctx.resume();
          if (p && p.then) p.then(check, () => {});
        } catch (e) { /* ignore */ }
        check();
      };
      ctx.onstatechange = check;
      const onGesture = () => tryResume();
      for (const ev of ['pointerdown', 'keydown', 'touchstart', 'mousedown']) {
        window.addEventListener(ev, onGesture, { capture: true, passive: true });
      }
      tryResume();
      this._resumeTimer = this._resumeTimer || setInterval(tryResume, 500);
      // lookahead scheduler for music, ambience and heartbeat
      this._timer = setInterval(() => {
        if (ctx.state !== 'running') return;
        const hidden = typeof document !== 'undefined' && document.hidden;
        safe(() => eng.tick(ctx.currentTime + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD)));
      }, 40);
    });
  },

  setListener(x, y) {
    this._pending.lx = x;
    this._pending.ly = y;
    if (this.engine) this.engine.setListener(x, y);
  },

  /** One-shot sfx. opts: { x, y, vol, pitch } */
  play(name, opts) {
    if (!this.engine || !this.unlocked) return;
    safe(() => this.engine.play(name, opts || {}));
  },

  /** Crossfade (~2 s) to a generative track: title, town, fields, mire, vaults, cathedral, boss, none */
  music(track) {
    this._pending.track = track || 'none';
    if (this.engine) safe(() => this.engine.music(track || 'none'));
  },

  /** Looped ambient bed: town, fields, mire, vaults, cathedral, none */
  ambience(theme) {
    this._pending.amb = theme || 'none';
    if (this.engine) safe(() => this.engine.ambience(theme || 'none'));
  },

  /** 0..1 danger level; above ~0.3 a heartbeat fades in and the music gets muffled. */
  setLowHealth(v) {
    this._pending.low = v;
    if (this.engine) safe(() => this.engine.setLowHealth(v));
  },

  setMaster(v) { this._pending.master = v; if (this.engine) safe(() => this.engine.setMaster(v)); },
  setMuted(b) { this._pending.muted = !!b; if (this.engine) safe(() => this.engine.setMuted(b)); },
  setMusicVolume(v) { this._pending.music = v; if (this.engine) safe(() => this.engine.setMusicVolume(v)); },
  setSfxVolume(v) { this._pending.sfx = v; if (this.engine) safe(() => this.engine.setSfxVolume(v)); },
};

export default audio;
