// Web implementation (WebAudio). Chrome is the primary target: one AudioContext, one compressor, pre-rendered AudioBuffers.
import type { Voice } from '@/types';
import type { AudioEngine } from './engine.types';
import {
  SFX_NAMES,
  blipKey,
  blipPattern,
  blipStep,
  renderBlip,
  renderMusicSteps,
  renderRoll,
  renderSfxSteps,
  sfxVariants,
  type MusicTrack,
  type SfxName,
} from './synth';

const W: any = typeof window !== 'undefined' ? window : undefined;

const MUSIC_SR = 32000;
const MUSIC_BASE_GAIN = 0.3;
const MASTER_GAIN = 0.9;
const BLIP_GAIN = 0.85;
const MAX_VOICES = 36;
const MAX_SAME = 6;

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let soundOn = true;
let musicOn = true;
let musicVol = 1;
let inited = false;
let everRunning = false;
let timer: any = null;
let timerStart = 0;

interface Active {
  src: AudioBufferSourceNode;
  g: GainNode;
  name: string;
}
const active = new Set<Active>();

const sfxCache = new Map<string, AudioBuffer>();
const variantCounter: Record<string, number> = {};
const blipCache = new Map<string, AudioBuffer>();
const rollCache = new Map<number, AudioBuffer>();
const musicCache = new Map<MusicTrack, Promise<AudioBuffer>>();

// ------------------------------------------------------------------------------------------------ context & graph

function softClipCurve(): Float32Array {
  const n = 2049;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = a < 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  }
  return c;
}

function createContext(): AudioContext | null {
  if (ctx) return ctx;
  if (!W) return null;
  const AC = W.AudioContext || W.webkitAudioContext;
  if (!AC) return null;
  try {
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      ctx = new AC();
    }
    const c = ctx!;
    sfxBus = c.createGain();
    musicBus = c.createGain();
    musicBus.gain.value = MUSIC_BASE_GAIN * musicVol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    const master = c.createGain();
    master.gain.value = MASTER_GAIN;
    const shaper = c.createWaveShaper();
    shaper.curve = softClipCurve() as any;
    analyser = c.createAnalyser();
    analyser.fftSize = 2048;
    sfxBus.connect(comp);
    musicBus.connect(comp);
    comp.connect(master);
    master.connect(shaper);
    shaper.connect(c.destination);
    shaper.connect(analyser);
    try {
      (c as any).onstatechange = () => {
        if (c.state === 'running') onRunning();
      };
    } catch {}
    installDebug();
    return c;
  } catch {
    ctx = null;
    return null;
  }
}

function running(): boolean {
  return !!ctx && ctx.state === 'running';
}

async function tryResume(): Promise<void> {
  const c = createContext();
  if (!c) return;
  if (c.state !== 'running') {
    try {
      await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 300))]);
    } catch {}
  }
  if (c.state === 'running') onRunning();
}

function silentKick() {
  // iOS Safari wants a sound started inside the gesture
  try {
    if (!ctx) return;
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  } catch {}
}

function onGesture() {
  if (!running()) {
    createContext();
    silentKick();
    void tryResume();
  } else onRunning();
}

let listenersAttached = false;
function attachListeners() {
  if (listenersAttached || !W) return;
  listenersAttached = true;
  const opts: any = { capture: true, passive: true };
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown']) {
    try {
      W.addEventListener(ev, onGesture, opts);
    } catch {}
  }
  try {
    W.document.addEventListener('visibilitychange', () => {
      if (!W.document.hidden && !running()) void tryResume();
    });
  } catch {}
}

function startTimer() {
  if (timer || !W) return;
  timerStart = Date.now();
  timer = setInterval(() => {
    if (running()) {
      clearInterval(timer);
      timer = null;
      return;
    }
    if (Date.now() - timerStart > 60000) {
      clearInterval(timer);
      timer = null;
      return;
    }
    void tryResume();
  }, 250);
}

function onRunning() {
  if (!everRunning) {
    everRunning = true;
    startWarmup();
  }
  reconcileMusic();
}

// ------------------------------------------------------------------------------------------------ rendering helpers

const sr = () => (ctx ? ctx.sampleRate : 44100);

function toBuffer(data: Float32Array, rate: number): AudioBuffer {
  const b = ctx!.createBuffer(1, data.length, rate);
  b.copyToChannel(data as any, 0);
  return b;
}

function sfxBuffer(name: SfxName, variant: number): AudioBuffer {
  const key = `${name}#${variant}`;
  let b = sfxCache.get(key);
  if (!b) {
    const gen = renderSfxSteps(name, sr(), variant);
    let st = gen.next();
    while (!st.done) st = gen.next();
    b = toBuffer(st.value, sr());
    sfxCache.set(key, b);
  }
  return b;
}

const PRIORITY: SfxName[] = ['tap', 'typeClick', 'gavel', 'pop', 'ding', 'whoosh', 'tick', 'success', 'error', 'drumHit', 'cymbal', 'stamp', 'paper', 'cardFlip', 'wheelTick'];
let warmStarted = false;
function startWarmup() {
  if (warmStarted) return;
  warmStarted = true;
  const names: SfxName[] = [...PRIORITY, ...SFX_NAMES.filter((n) => !PRIORITY.includes(n))];
  const jobs: Array<() => Generator<void, void, void>> = [];
  for (const n of names) {
    for (let v = 0; v < sfxVariants(n); v++) {
      jobs.push(function* () {
        if (sfxCache.has(`${n}#${v}`)) return;
        const gen = renderSfxSteps(n, sr(), v);
        let st = gen.next();
        while (!st.done) {
          yield;
          st = gen.next();
        }
        if (!sfxCache.has(`${n}#${v}`)) sfxCache.set(`${n}#${v}`, toBuffer(st.value, sr()));
      });
    }
  }
  let ji = 0;
  let cur: Generator<void, void, void> | null = null;
  let musicIdx = 0;
  const musicOrder: MusicTrack[] = ['lobby', 'trial', 'suspense', 'victory', 'defeat'];
  const pump = () => {
    const t0 = Date.now();
    try {
      while (Date.now() - t0 < 4) {
        if (!cur) {
          if (ji >= jobs.length) {
            // sfx done -> lazily prefetch the music beds one at a time (gently: ~25% duty cycle)
            if (musicIdx < musicOrder.length) void getMusic(musicOrder[musicIdx++], true).then(() => setTimeout(pump, 40), () => setTimeout(pump, 40));
            return;
          }
          cur = jobs[ji++]();
        }
        const st = cur.next();
        if (st.done) cur = null;
      }
    } catch {
      cur = null;
    }
    setTimeout(pump, 14);
  };
  setTimeout(pump, 50);
}

const urgentTracks = new Set<MusicTrack>();
function getMusic(track: MusicTrack, gentle = false): Promise<AudioBuffer> {
  if (!gentle) urgentTracks.add(track);
  let p = musicCache.get(track);
  if (!p) {
    p = new Promise<AudioBuffer>((resolve, reject) => {
      try {
        const gen = renderMusicSteps(track, MUSIC_SR);
        const pump = () => {
          const t0 = Date.now();
          try {
            for (;;) {
              const st = gen.next();
              if (st.done) {
                if (!ctx) return reject(new Error('no ctx'));
                return resolve(toBuffer(st.value, MUSIC_SR));
              }
              if (Date.now() - t0 > (urgentTracks.has(track) ? 10 : 4)) break;
            }
          } catch (e) {
            return reject(e);
          }
          setTimeout(pump, urgentTracks.has(track) ? 2 : 14);
        };
        pump();
      } catch (e) {
        reject(e);
      }
    });
    musicCache.set(track, p);
    p.catch(() => musicCache.delete(track));
  }
  return p;
}

// ------------------------------------------------------------------------------------------------ voices

function startBuffer(buf: AudioBuffer, name: string, gain: number, rate: number, bus: GainNode, opts: { loop?: boolean } = {}): Active | null {
  const c = ctx;
  if (!c) return null;
  try {
    const src = c.createBufferSource();
    src.buffer = buf;
    if (rate !== 1) src.playbackRate.value = rate;
    if (opts.loop) src.loop = true;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(bus);
    const v: Active = { src, g, name };
    active.add(v);
    src.onended = () => {
      active.delete(v);
      try {
        src.disconnect();
        g.disconnect();
      } catch {}
    };
    src.start(0);
    return v;
  } catch {
    return null;
  }
}

function fadeStop(v: Active, sec = 0.03) {
  const c = ctx;
  if (!c) return;
  try {
    const now = c.currentTime;
    v.g.gain.cancelScheduledValues(now);
    v.g.gain.setValueAtTime(v.g.gain.value, now);
    v.g.gain.linearRampToValueAtTime(0, now + sec);
    v.src.stop(now + sec + 0.01);
  } catch {}
}

function trimVoices(name: string) {
  if (active.size < MAX_VOICES) {
    let same = 0;
    let oldest: Active | null = null;
    for (const v of active) {
      if (v.name === name) {
        same++;
        if (!oldest) oldest = v;
      }
    }
    if (same >= MAX_SAME && oldest) {
      fadeStop(oldest, 0.02);
      active.delete(oldest);
    }
    return;
  }
  for (const v of active) {
    if (v.name !== 'music') {
      fadeStop(v, 0.02);
      active.delete(v);
      break;
    }
  }
}

// ------------------------------------------------------------------------------------------------ music

let wanted: MusicTrack | null = null;
let current: { track: MusicTrack; v: Active } | null = null;
let loading: MusicTrack | null = null;

function reconcileMusic() {
  if (!ctx || !running() || !musicBus) return;
  const target = musicOn ? wanted : null;
  if ((current?.track ?? null) === target) return;
  if (!target) {
    if (current) {
      fadeStop(current.v, 0.35);
      current = null;
    }
    return;
  }
  if (loading === target) return;
  loading = target;
  getMusic(target).then(
    (buf) => {
      loading = null;
      const now = musicOn ? wanted : null;
      if (now !== target) {
        reconcileMusic();
        return;
      }
      if (!ctx || !musicBus || !running()) return;
      const prev = current;
      const v = startBuffer(buf, 'music', 0, 1, musicBus, { loop: true });
      if (!v) return;
      const t = ctx.currentTime;
      v.g.gain.setValueAtTime(0, t);
      v.g.gain.linearRampToValueAtTime(1, t + 0.4);
      if (prev) fadeStop(prev.v, 0.4);
      current = { track: target, v };
    },
    () => {
      loading = null;
    },
  );
}

// ------------------------------------------------------------------------------------------------ debug hook

let watch: any = null;
const stats = { maxRms: 0, maxPeak: 0, samples: 0 };
function installDebug() {
  if (!W) return;
  const buf = new Float32Array(1024);
  const sample = () => {
    if (!analyser) return { rms: 0, peak: 0 };
    analyser.getFloatTimeDomainData(buf);
    let s = 0;
    let p = 0;
    for (let i = 0; i < buf.length; i++) {
      s += buf[i] * buf[i];
      p = Math.max(p, Math.abs(buf[i]));
    }
    return { rms: Math.sqrt(s / buf.length), peak: p };
  };
  W.__audioDebug = {
    get ctx() {
      return ctx;
    },
    get state() {
      return ctx ? ctx.state : 'none';
    },
    sample,
    watch(on = true) {
      if (watch) clearInterval(watch);
      watch = null;
      if (on)
        watch = setInterval(() => {
          const s = sample();
          stats.maxRms = Math.max(stats.maxRms, s.rms);
          stats.maxPeak = Math.max(stats.maxPeak, s.peak);
          stats.samples++;
        }, 25);
    },
    resetStats() {
      stats.maxRms = stats.maxPeak = stats.samples = 0;
    },
    stats,
    info: () => ({
      state: ctx?.state,
      sampleRate: ctx?.sampleRate,
      baseLatency: ctx?.baseLatency,
      outputLatency: (ctx as any)?.outputLatency,
      sfxCached: sfxCache.size,
      voices: active.size,
      music: current?.track ?? null,
      wanted,
    }),
  };
}

// ------------------------------------------------------------------------------------------------ the engine

export const engine: AudioEngine = {
  init() {
    if (inited) return;
    inited = true;
    createContext();
    attachListeners();
    startTimer();
    void tryResume();
  },
  async unlock() {
    this.init();
    try {
      silentKick();
      await tryResume();
    } catch {}
  },
  isRunning: running,
  playSfx(name, volume, rate) {
    if (!soundOn) return;
    if (!ctx || !sfxBus) return this.init();
    if (!running()) {
      void tryResume();
      return;
    }
    try {
      const n = sfxVariants(name);
      const vi = n > 1 ? (variantCounter[name] = ((variantCounter[name] ?? -1) + 1) % n) : 0;
      const buf = sfxBuffer(name, vi);
      trimVoices(name);
      startBuffer(buf, name, volume, rate, sfxBus);
    } catch {}
  },
  roll(durationMs, volume) {
    if (!soundOn || !ctx || !sfxBus || !running()) return { stop() {} };
    try {
      const key = Math.max(400, Math.round(durationMs / 50) * 50);
      let buf = rollCache.get(key);
      if (!buf) {
        buf = toBuffer(renderRoll(key, sr()), sr());
        rollCache.set(key, buf);
        if (rollCache.size > 6) rollCache.delete(rollCache.keys().next().value as number);
      }
      const v = startBuffer(buf, 'roll', volume, 1, sfxBus);
      let stopped = false;
      return {
        stop() {
          if (stopped || !v) return;
          stopped = true;
          fadeStop(v, 0.06);
          active.delete(v);
        },
      };
    } catch {
      return { stop() {} };
    }
  },
  stopAll() {
    for (const v of [...active]) {
      if (v.name === 'music') continue;
      fadeStop(v, 0.03);
      active.delete(v);
    }
  },
  blip(voice: Voice, charIndex: number) {
    if (!soundOn || !ctx || !sfxBus || !running()) {
      if (!running()) void tryResume();
      return;
    }
    try {
      const step = blipStep(blipPattern(charIndex));
      const key = blipKey(voice, step);
      let buf = blipCache.get(key);
      if (!buf) {
        buf = toBuffer(renderBlip(voice, step, sr()), sr());
        blipCache.set(key, buf);
      }
      startBuffer(buf, 'blip', BLIP_GAIN, 1, sfxBus);
    } catch {}
  },
  playMusic(track) {
    wanted = track;
    if (!inited) this.init();
    reconcileMusic();
  },
  setMusicVolume(v) {
    musicVol = Math.max(0, Math.min(1, v));
    if (ctx && musicBus) {
      try {
        musicBus.gain.setTargetAtTime(MUSIC_BASE_GAIN * musicVol, ctx.currentTime, 0.05);
      } catch {}
    }
  },
  setSoundEnabled(b) {
    soundOn = b;
    if (!b) this.stopAll();
  },
  setMusicEnabled(b) {
    musicOn = b;
    reconcileMusic();
  },
};
