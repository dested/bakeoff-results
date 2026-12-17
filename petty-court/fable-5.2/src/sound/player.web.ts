// Web playback: one AudioContext, decoded AudioBuffers, BufferSource -> Gain -> master bus.
import { Asset } from 'expo-asset';

import { FILES, SOUND_NAMES, clamp, level, num } from './catalog';
import type { LoopOptions, PlayOptions, SoundBackend, SoundName } from './catalog';

const LATE_MS = 300; // a one-shot that had to wait longer than this for its buffer is dropped
const RESUME_POLL_MS = 250;
const RESUME_POLL_FOR_MS = 3 * 60_000;
const HEADROOM = 3; // the bus takes sums up to 3x full scale before the soft clipper flattens out
const DEFAULT_FADE_MS = 200;

type Voice = { name: SoundName; src: AudioBufferSourceNode; gain: GainNode };
type LoopState = { volume: number; fadeMs: number; voice: Voice | null };
type Queued = { due: number; opts: PlayOptions | undefined };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let initPromise: Promise<void> | null = null;
let listening = false;

const buffers = new Map<SoundName, AudioBuffer>();
const failed = new Set<SoundName>();
const queued = new Map<SoundName, Queued[]>();
const wantedLoops = new Map<SoundName, LoopState>();
const voices = new Set<Voice>();

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';
const running = (): boolean => !!ctx && ctx.state === 'running';

/* ------------------------------------------------------------ context + bus */

// Linear up to 0.75, then eases into 1.0: overlapping big sounds (drumroll tail + slam + sting)
// round off instead of hard-clipping at the output.
function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const curve = new Float32Array(n);
  const knee = 0.75;
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * HEADROOM;
    const a = Math.abs(x);
    curve[i] = a <= knee ? x : Math.sign(x) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)));
  }
  return curve;
}

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  try {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    let c: AudioContext;
    try {
      c = new Ctor({ latencyHint: 'interactive' });
    } catch {
      c = new Ctor();
    }
    // voices -> master (mute) -> 1/HEADROOM -> soft clip -> speakers
    const m = c.createGain();
    m.gain.value = muted ? 0 : 1;
    const pre = c.createGain();
    pre.gain.value = 1 / HEADROOM;
    m.connect(pre);
    try {
      const shaper = c.createWaveShaper();
      shaper.curve = softClipCurve();
      pre.connect(shaper);
      shaper.connect(c.destination);
    } catch {
      pre.gain.value = 1;
      pre.connect(c.destination);
    }
    ctx = c;
    master = m;
    c.addEventListener('statechange', onStateChange);
    installListeners();
    tryResume();
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

function tryResume(): void {
  const c = ctx;
  if (!c || c.state === 'running' || c.state === 'closed') return;
  try {
    const p = c.resume();
    if (p && typeof p.catch === 'function') p.catch(() => undefined);
  } catch {}
}

function onStateChange(): void {
  if (running()) onRunning();
  else if (!hidden()) tryResume();
}

// The context just became audible: start the beds that were asked for while it was locked.
// (One-shots asked for while locked were dropped on purpose, so nothing piles up.)
function onRunning(): void {
  try {
    for (const [name, l] of wantedLoops) if (!l.voice && buffers.has(name)) startLoop(name, l);
  } catch {}
}

function installListeners(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  try {
    // Autoplay: keep asking. Works straight away where the browser allows it (kiosk / recording
    // flags, installed PWAs, sites with media engagement) and otherwise on the first gesture.
    const started = now();
    const poll = setInterval(() => {
      if (now() - started > RESUME_POLL_FOR_MS) clearInterval(poll);
      else if (!hidden()) tryResume();
    }, RESUME_POLL_MS);
    const gesture = (): void => unlock();
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click']) {
      window.addEventListener(ev, gesture, { capture: true, passive: true });
    }
    // Backgrounded tabs: we never suspend the context ourselves (scheduling is on the audio clock,
    // so throttled timers don't matter). If the browser suspended / interrupted it, pick it up
    // again when the tab comes back, and forget stale queued one-shots.
    const back = (): void => {
      if (hidden()) return;
      queued.clear();
      tryResume();
      if (running()) onRunning();
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', back);
    window.addEventListener('focus', back);
  } catch {}
}

/* ------------------------------------------------------------------ loading */

function uriFor(mod: unknown): string | null {
  try {
    if (typeof mod === 'string') return mod;
    if (mod && typeof mod === 'object') {
      const m = mod as { uri?: unknown; default?: unknown };
      if (typeof m.uri === 'string') return m.uri;
      if (m.default != null) return uriFor(m.default);
      return null;
    }
    if (typeof mod === 'number') return Asset.fromModule(mod).uri || null;
  } catch {}
  return null;
}

function decode(c: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    try {
      // callback form for old Safari, promise form everywhere else
      const p = c.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

async function loadOne(name: SoundName): Promise<void> {
  if (buffers.has(name)) return;
  const c = ctx;
  if (!c) return;
  try {
    const uri = uriFor(FILES[name]);
    if (!uri) throw new Error('no uri');
    const res = await fetch(uri);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await decode(c, await res.arrayBuffer());
    buffers.set(name, buf);
    failed.delete(name);
    onLoaded(name);
  } catch {
    failed.add(name);
    queued.delete(name);
  }
}

function onLoaded(name: SoundName): void {
  try {
    const q = queued.get(name);
    queued.delete(name);
    if (!running()) return;
    if (q && !muted) {
      const t = now();
      for (const item of q) {
        const late = t - item.due; // negative = its delay has not elapsed yet
        if (late < LATE_MS) startVoice(name, item.opts, Math.max(0, -late));
      }
    }
    const l = wantedLoops.get(name);
    if (l && !l.voice) startLoop(name, l);
  } catch {}
}

function initSound(): Promise<void> {
  if (!initPromise) {
    const p: Promise<void> = (async () => {
      try {
        if (!ensureContext()) return;
        await Promise.all(SOUND_NAMES.map(loadOne));
      } catch {}
    })().then(() => {
      // something failed to load (offline blip?): let a later initSound() call retry it
      if (failed.size > 0 && initPromise === p) initPromise = null;
    });
    initPromise = p;
  }
  return initPromise;
}

/* ----------------------------------------------------------------- playback */

function ramp(param: AudioParam, target: number, seconds: number): void {
  const c = ctx;
  if (!c) return;
  const t = c.currentTime;
  try {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(target, t + Math.max(0.005, seconds));
  } catch {
    param.value = target;
  }
}

function release(v: Voice): void {
  voices.delete(v);
  try {
    v.src.onended = null;
    v.src.disconnect();
    v.gain.disconnect();
  } catch {}
}

function startVoice(name: SoundName, opts: PlayOptions | undefined, delayMs: number): void {
  const c = ctx;
  const m = master;
  const buf = buffers.get(name);
  if (!c || !m || !buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = clamp(num(opts?.rate, 1), 0.25, 4);
  const gain = c.createGain();
  gain.gain.value = level(name, opts?.volume);
  src.connect(gain);
  gain.connect(m);
  const v: Voice = { name, src, gain };
  voices.add(v);
  src.onended = () => release(v);
  src.start(c.currentTime + Math.max(0, delayMs) / 1000);
}

function startLoop(name: SoundName, l: LoopState): void {
  const c = ctx;
  const m = master;
  const buf = buffers.get(name);
  if (!c || !m || !buf) return;
  const target = level(name, l.volume);
  const fade = Math.max(0.015, l.fadeMs / 1000);
  if (l.voice) {
    ramp(l.voice.gain.gain, target, fade);
    return;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const gain = c.createGain();
  const t = c.currentTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(target, t + fade);
  src.connect(gain);
  gain.connect(m);
  src.start();
  l.voice = { name, src, gain };
}

function fadeOutAndStop(v: Voice, fadeMs: number): void {
  const c = ctx;
  if (!c) return;
  const s = Math.max(0.012, fadeMs / 1000);
  ramp(v.gain.gain, 0, s);
  try {
    v.src.onended = () => release(v);
    v.src.stop(c.currentTime + s + 0.02);
  } catch {}
  setTimeout(() => release(v), s * 1000 + 250);
}

function play(name: SoundName, opts?: PlayOptions): void {
  try {
    if (!(name in FILES)) return;
    if (!initPromise) void initSound();
    if (muted) return;
    const c = ctx;
    if (!c) return;
    if (c.state !== 'running') {
      tryResume(); // locked: drop the one-shot rather than let them all fire at once on unlock
      return;
    }
    const delayMs = Math.max(0, num(opts?.delayMs, 0));
    if (!buffers.has(name)) {
      if (failed.has(name)) return;
      const q = queued.get(name) ?? [];
      if (q.length < 8) q.push({ due: now() + delayMs, opts });
      queued.set(name, q);
      return;
    }
    startVoice(name, opts, delayMs);
  } catch {}
}

function loop(name: SoundName, opts?: LoopOptions): void {
  try {
    if (!(name in FILES)) return;
    const volume = clamp(num(opts?.volume, 1), 0, 2);
    const fadeMs = Math.max(0, num(opts?.fadeMs, DEFAULT_FADE_MS));
    let l = wantedLoops.get(name);
    if (l) {
      l.volume = volume;
      l.fadeMs = fadeMs;
    } else {
      l = { volume, fadeMs, voice: null };
      wantedLoops.set(name, l); // remembered: starts on unlock / when its buffer arrives
    }
    if (!initPromise) void initSound();
    if (!running()) {
      tryResume();
      return;
    }
    startLoop(name, l);
  } catch {}
}

function stop(name: SoundName, fadeMs?: number): void {
  try {
    const f = Math.max(0, num(fadeMs, 120));
    queued.delete(name);
    const l = wantedLoops.get(name);
    if (l) {
      wantedLoops.delete(name);
      if (l.voice) fadeOutAndStop(l.voice, f);
    }
    for (const v of Array.from(voices)) if (v.name === name) fadeOutAndStop(v, f);
  } catch {}
}

function stopAll(fadeMs?: number): void {
  try {
    const f = Math.max(0, num(fadeMs, 120));
    queued.clear();
    for (const l of wantedLoops.values()) if (l.voice) fadeOutAndStop(l.voice, f);
    wantedLoops.clear();
    for (const v of Array.from(voices)) fadeOutAndStop(v, f);
  } catch {}
}

function unlock(): void {
  try {
    if (!initPromise) void initSound();
    else ensureContext();
    tryResume();
  } catch {}
}

function setMuted(next: boolean): void {
  muted = !!next;
  try {
    if (master) ramp(master.gain, muted ? 0 : 1, 0.04); // beds keep running silently, so un-muting is instant
  } catch {}
}

export const backend: SoundBackend = {
  initSound,
  unlock,
  play,
  loop,
  stop,
  stopAll,
  setMuted,
  isMuted: () => muted,
  audioReady: () => running(),
};
