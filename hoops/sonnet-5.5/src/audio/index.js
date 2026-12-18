// RIM RIOT audio: everything is synthesised with WebAudio at runtime (no sample files, no network).
// Public entry: createAudio(). See README.md for the full API and the suggested event -> sound mapping.
import { createEngine, DEFAULT_VOLUMES } from './core/engine.js';
import { createSfx, SFX_NAMES } from './sfx/index.js';
import { createLoops } from './sfx/loops.js';
import { createCrowd, CROWD_KINDS } from './crowd/index.js';
import { createVoice, LINE_KEYS } from './voice/index.js';
import { createMusic, TRACK_NAMES } from './music/index.js';

export { SFX_NAMES, LINE_KEYS, TRACK_NAMES, CROWD_KINDS };
export const LOOP_NAMES = ['fireLoop', 'tick', 'heartbeat', 'turbo', 'replay'];

/** Inert stand-in used when WebAudio is unavailable (same shape, does nothing). */
function createNullAudio() {
  const noop = () => {};
  return {
    ctx: null, master: null, running: false, unlock: () => Promise.resolve(false), update: noop, sfx: noop, say: () => false, loop: noop,
    crowd: { setLevel: noop, react: noop, level: 0 }, music: { start: noop, stop: noop, setIntensity: noop, current: null },
    setVolumes: noop, duck: noop, dispose: noop, isSpeaking: false, volumes: { ...DEFAULT_VOLUMES },
  };
}

/**
 * @param {{ctx?: BaseAudioContext}} [opts] pass an OfflineAudioContext to render a mix to a buffer (dev/test tools).
 */
export function createAudio(opts = {}) {
  const T0 = performance.now(), marks = {};
  const mark = (k) => { marks[k] = +(performance.now() - T0).toFixed(1); };
  let engine = null;
  try { engine = createEngine({ ctx: opts.ctx }); } catch (e) { console.warn('[audio] WebAudio unavailable', e); }
  if (!engine) return createNullAudio();

  // Audio must never take the game down: every public call is wrapped so that an unexpected WebAudio error is logged once and swallowed.
  const warned = new Set();
  const safe = (name, fn, fallback) => (...a) => {
    try { return fn(...a); } catch (e) {
      if (!warned.has(name)) { warned.add(name); console.warn(`[audio] ${name} failed:`, e); }
      return fallback;
    }
  };

  mark('engine');
  const sfx = createSfx(engine);
  const loops = createLoops(engine);
  mark('sfx');
  const crowd = createCrowd(engine);
  const voice = createVoice(engine);
  const music = createMusic(engine);
  mark('total');

  let lastUpdate = performance.now();
  const housekeeping = safe('tick', () => { music.tick(); voice.tick(); });
  engine.ticks.push(housekeeping);

  const audio = {
    /** The AudioContext (OfflineAudioContext when created with opts.ctx). */
    ctx: engine.ctx,
    /** Output GainNode (after compressor/limiter) - connect it to a MediaStreamDestination to record. */
    master: engine.master,
    /** true when the context is running (sound is actually being produced). */
    get running() { return engine.running; },
    /** Resume the AudioContext. Call on any user gesture and keep retrying; harmless when already running. Resolves to `running`. */
    unlock() { return engine.unlock(); },
    /** Per-frame housekeeping (crowd smoothing, music/voice scheduling). dt in seconds; optional (an internal 25 ms timer also runs). */
    update: safe('update', (dt) => {
      if (dt === undefined) { const n = performance.now(); dt = (n - lastUpdate) / 1000; lastUpdate = n; }
      crowd.update(Math.min(dt, 0.25));
      engine.tick();
    }),
    /** Fire-and-forget sound effect. opts: { vol=1, pitch=1 (alias rate), pan=-1..1, delay=secs, at=ctxTime, force }. Returns true if played. */
    sfx: safe('sfx', (name, o) => sfx.play(name, o), false),
    /** Announcer line. opts: { vol=1, priority, interrupt=false, pitch=1, delay=secs }. Returns true when played or queued. */
    say: safe('say', (key, o) => voice.say(key, o), false),
    /** Sustained effects: 'fireLoop' | 'tick' ({rate}) | 'heartbeat' ({rate}) | 'turbo' | 'replay'. Idempotent. */
    loop: safe('loop', (name, on, o) => loops.loop(name, on, o)),
    crowd: {
      /** Baseline excitement 0..1: murmur -> roar (smoothed). */
      setLevel: safe('crowd.setLevel', (l) => crowd.setLevel(l)),
      /** One-shot reaction: 'cheer' | 'roar' | 'gasp' | 'groan' | 'boo' | 'oooh' | 'clap' | 'chant'. */
      react: safe('crowd.react', (kind, intensity = 1) => crowd.react(kind, intensity)),
      get level() { return crowd.level; },
    },
    music: {
      /** 'menu' | 'game' | 'break' | 'fire' | 'final'. Crossfades from whatever is playing; idempotent for the same track. */
      start: safe('music.start', (track, o) => music.start(track, o)),
      /** Fade out and stop (default 1 s). */
      stop: safe('music.stop', (fadeSecs = 1) => music.stop(fadeSecs)),
      /** 0..1: layers and tempo of the 'game' track (other tracks react a little too). */
      setIntensity: safe('music.setIntensity', (x) => music.setIntensity(x)),
      get current() { return music.current; },
    },
    /** Any subset of { master, music, sfx, crowd, voice }, each 0..1. */
    setVolumes: safe('setVolumes', (v) => engine.setVolumes(v)),
    get volumes() { return { ...engine.volumes }; },
    /** Duck music + crowd by `amount` (0..1) for `secs`. say() already does this. */
    duck: safe('duck', (amount, secs) => engine.duck(amount, secs)),
    /** true while an announcer line is playing. */
    get isSpeaking() { return voice.speaking; },
    names: { sfx: SFX_NAMES, lines: LINE_KEYS, tracks: TRACK_NAMES, loops: LOOP_NAMES, crowd: CROWD_KINDS },
    /** Stop timers/listeners and close the context. */
    dispose() { music.stop(0); engine.dispose(); },
    // internals exposed for dev tools
    /** ms spent synchronously in createAudio() (cumulative marks) */
    _startup: marks,
    _engine: engine, _sfx: sfx, _voice: voice, _music: music, _crowd: crowd,
  };
  return audio;
}
