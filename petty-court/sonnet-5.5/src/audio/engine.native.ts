// iOS / Android implementation (expo-audio). Metro picks this file instead of engine.ts on native.
//
// Strategy: render each sound once with the pure-TS synth (time-sliced so the JS thread stays responsive), encode it as a
// 16-bit mono WAV, write it to the cache directory (expo-file-system class API: File / Directory / Paths) and play it
// through small pools of expo-audio players (createAudioPlayer; seekTo(0) then play()). Files are versioned and reused on
// the next launch, so the render cost is paid once per install.
//
// NOTE: written against the installed .d.ts files; not testable in the browser sandbox.
import { AppState } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import type { Voice } from '@/types';
import type { AudioEngine } from './engine.types';
import {
  SFX_NAMES,
  blipKey,
  blipPattern,
  blipStep,
  renderBlip,
  renderMusicSteps,
  renderRollSteps,
  renderSfxSteps,
  sfxVariants,
  type MusicTrack,
  type SfxName,
} from './synth';
import { encodeWav } from './wav';

const CACHE_VERSION = 'v1'; // bump whenever a recipe changes so stale WAVs are not reused
const SR = 22050; // mono 16-bit: ~44 KB per second
const MUSIC_GAIN = 0.32;
const BLIP_GAIN = 0.85;
const POOL_SIZE = 2;
const BLIP_POOL_SIZE = 2;
const MAX_SFX_POOLS = 5;
const MAX_BLIP_POOLS = 3;
const SLICE_MS = 8;

let soundOn = true;
let musicOn = true;
let musicVol = 1;
let inited = false;

const noop = () => {};

// ------------------------------------------------------------------------------------------------ files

let dir: Directory | null = null;
function ensureDir(): Directory | null {
  if (dir) return dir;
  try {
    const d = new Directory(Paths.cache, `pettifog-audio-${CACHE_VERSION}`);
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    dir = d;
  } catch {
    dir = null;
  }
  return dir;
}

function existingUri(name: string): string | null {
  try {
    const d = ensureDir();
    if (!d) return null;
    const f = new File(d, name);
    return f.exists && f.size > 44 ? f.uri : null;
  } catch {
    return null;
  }
}

/** Atomic-ish write: temp file then move into place, so a killed app never leaves a half-written WAV behind. */
function writeWav(name: string, data: Float32Array): string | null {
  const d = ensureDir();
  if (!d) return null;
  const bytes = encodeWav(data, SR);
  try {
    const tmp = new File(d, `${name}.tmp`);
    if (tmp.exists) tmp.delete();
    tmp.create({ overwrite: true });
    tmp.writeSync(bytes);
    const fin = new File(d, name);
    if (fin.exists) fin.delete();
    tmp.moveSync(fin);
    return new File(d, name).uri;
  } catch {
    try {
      const f = new File(d, name);
      f.create({ overwrite: true });
      f.writeSync(bytes);
      return f.uri;
    } catch {
      return null;
    }
  }
}

// ------------------------------------------------------------------------------------------------ time-sliced work queue

interface Job {
  make: () => Generator<void, any, void>;
  resolve: (v: any) => void;
  reject: (e: unknown) => void;
}
const jobs: Job[] = [];
let busy = false;
let curJob: { job: Job; gen: Generator<void, any, void> } | null = null;

function enqueue<T>(make: () => Generator<void, T, void>, urgent = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const job: Job = { make, resolve, reject };
    if (urgent) jobs.unshift(job);
    else jobs.push(job);
    if (!busy) {
      busy = true;
      setTimeout(pump, 0);
    }
  });
}

function pump() {
  const t0 = Date.now();
  try {
    while (Date.now() - t0 < SLICE_MS) {
      if (!curJob) {
        const job = jobs.shift();
        if (!job) {
          busy = false;
          return;
        }
        curJob = { job, gen: job.make() };
      }
      const st = curJob.gen.next();
      if (st.done) {
        const j = curJob.job;
        curJob = null;
        j.resolve(st.value);
      }
    }
  } catch (e) {
    const j = curJob?.job;
    curJob = null;
    j?.reject(e);
  }
  setTimeout(pump, 10); // give the UI thread a breather between slices
}

// ------------------------------------------------------------------------------------------------ player pools

interface Pool {
  players: AudioPlayer[];
  used: boolean[];
  rates: number[];
  next: number;
}

function makePool(uri: string, size: number): Pool | null {
  try {
    const players: AudioPlayer[] = [];
    for (let i = 0; i < size; i++) players.push(createAudioPlayer({ uri }, { updateInterval: 5000, keepAudioSessionActive: true }));
    return { players, used: players.map(() => false), rates: players.map(() => 1), next: 0 };
  } catch {
    return null;
  }
}

function disposePool(p: Pool) {
  for (const pl of p.players) {
    try {
      pl.pause();
    } catch {}
    try {
      pl.remove();
    } catch {}
  }
}

function firePool(pool: Pool, volume: number, rate = 1) {
  const i = pool.next;
  pool.next = (i + 1) % pool.players.length;
  const p = pool.players[i];
  try {
    p.volume = Math.max(0, Math.min(1, volume));
    const wantRate = Math.abs(rate - 1) < 0.02 ? 1 : rate;
    if (wantRate !== pool.rates[i]) {
      pool.rates[i] = wantRate;
      try {
        p.shouldCorrectPitch = false;
        p.setPlaybackRate(Math.max(0.5, Math.min(2, wantRate)));
      } catch {}
    }
    if (pool.used[i]) {
      // restart from the top; fall back to a plain play() if the seek is rejected
      p.seekTo(0).then(
        () => p.play(),
        () => p.play(),
      );
    } else {
      pool.used[i] = true;
      p.play();
    }
  } catch {}
}

function touch<K, V>(m: Map<K, V>, k: K, max: number, dispose: (v: V) => void, v?: V) {
  const cur = m.get(k) ?? v;
  if (cur === undefined) return;
  m.delete(k);
  m.set(k, cur);
  while (m.size > max) {
    const oldest = m.keys().next().value as K;
    const ov = m.get(oldest) as V;
    m.delete(oldest);
    dispose(ov);
  }
}

// ------------------------------------------------------------------------------------------------ sfx

const sfxPools = new Map<string, Pool>();
const sfxUris = new Map<string, string>();
const sfxPending = new Map<string, Promise<string | null>>();
const variantCounter: Record<string, number> = {};

function ensureSfx(name: SfxName, v: number, urgent: boolean): Promise<string | null> {
  const key = `${name}#${v}`;
  const have = sfxUris.get(key);
  if (have) return Promise.resolve(have);
  let p = sfxPending.get(key);
  if (!p) {
    p = enqueue<string | null>(function* () {
      const fname = `sfx-${name}-${v}.wav`;
      let uri = existingUri(fname);
      if (!uri) {
        const buf = yield* renderSfxSteps(name, SR, v);
        uri = writeWav(fname, buf);
      }
      if (uri) sfxUris.set(key, uri);
      return uri;
    }, urgent).finally(() => sfxPending.delete(key));
    sfxPending.set(key, p);
  }
  return p;
}

function sfxPool(key: string, uri: string): Pool | null {
  let pool = sfxPools.get(key);
  if (!pool) {
    pool = makePool(uri, POOL_SIZE) ?? undefined;
    if (!pool) return null;
    touch(sfxPools, key, MAX_SFX_POOLS, disposePool, pool);
  } else touch(sfxPools, key, MAX_SFX_POOLS, disposePool);
  return pool;
}

const PRIORITY: SfxName[] = ['tap', 'typeClick', 'gavel', 'pop', 'ding', 'whoosh', 'tick', 'success', 'error', 'drumHit', 'stamp', 'paper', 'cardFlip', 'wheelTick'];
let warmStarted = false;
function startWarmup() {
  if (warmStarted) return;
  warmStarted = true;
  const names: SfxName[] = [...PRIORITY, ...SFX_NAMES.filter((n) => !PRIORITY.includes(n))];
  let i = 0;
  const step = () => {
    if (i >= names.length) {
      // then the lobby bed, then the rest, one at a time
      void ensureMusic('lobby', false).then(() => ['trial', 'suspense', 'victory', 'defeat'].reduce((p, t) => p.then(() => ensureMusic(t as MusicTrack, false).then(noop, noop)), Promise.resolve()));
      return;
    }
    const n = names[i++];
    const nv = sfxVariants(n);
    let k = 0;
    const next = () => {
      if (k >= nv) return step();
      void ensureSfx(n, k++, false).then(next, next);
    };
    next();
  };
  setTimeout(step, 1200); // let the first screen settle
  // pre-create players for the sounds the UI fires constantly
  setTimeout(() => {
    for (const n of ['tap', 'typeClick', 'gavel'] as SfxName[]) {
      void ensureSfx(n, 0, false).then((uri) => {
        if (uri) sfxPool(`${n}#0`, uri);
      }, noop);
    }
  }, 2500);
}

// ------------------------------------------------------------------------------------------------ blips

const blipPools = new Map<string, Pool>();
const blipUris = new Map<string, string>();
const blipVoicesSeen = new Set<string>();

function blipFile(voice: Voice, step: number): { key: string; uri: string | null } {
  const key = blipKey(voice, step);
  let uri = blipUris.get(key) ?? null;
  if (!uri) {
    const fname = `blip-${key.replace(/[^a-zA-Z0-9]/g, '_')}.wav`;
    uri = existingUri(fname);
    if (!uri) uri = writeWav(fname, renderBlip(voice, step, SR));
    if (uri) blipUris.set(key, uri);
  }
  return { key, uri };
}

// ------------------------------------------------------------------------------------------------ roll

const rollUris = new Map<number, string>();

// ------------------------------------------------------------------------------------------------ music

const musicPending = new Map<MusicTrack, Promise<string | null>>();
const musicUris = new Map<MusicTrack, string>();
let wanted: MusicTrack | null = null;
let current: { track: MusicTrack; player: AudioPlayer } | null = null;
let loading: MusicTrack | null = null;

function ensureMusic(track: MusicTrack, urgent: boolean): Promise<string | null> {
  const have = musicUris.get(track);
  if (have) return Promise.resolve(have);
  let p = musicPending.get(track);
  if (!p) {
    p = enqueue<string | null>(function* () {
      const fname = `music-${track}.wav`;
      let uri = existingUri(fname);
      if (!uri) {
        const buf = yield* renderMusicSteps(track, SR);
        uri = writeWav(fname, buf);
      }
      if (uri) musicUris.set(track, uri);
      return uri;
    }, urgent).finally(() => musicPending.delete(track));
    musicPending.set(track, p);
  }
  return p;
}

function fade(player: AudioPlayer, from: number, to: number, ms: number, done?: () => void) {
  const steps = Math.max(1, Math.round(ms / 40));
  let i = 0;
  const iv = setInterval(() => {
    i++;
    try {
      player.volume = from + (to - from) * Math.min(1, i / steps);
    } catch {}
    if (i >= steps) {
      clearInterval(iv);
      done?.();
    }
  }, 40);
}

function killPlayer(p: AudioPlayer) {
  try {
    p.pause();
  } catch {}
  try {
    p.remove();
  } catch {}
}

function reconcileMusic() {
  const target = musicOn ? wanted : null;
  if ((current?.track ?? null) === target) return;
  if (!target) {
    if (current) {
      const old = current.player;
      current = null;
      fade(old, MUSIC_GAIN * musicVol, 0, 300, () => killPlayer(old));
    }
    return;
  }
  if (loading === target) return;
  loading = target;
  ensureMusic(target, true).then(
    (uri) => {
      loading = null;
      const now = musicOn ? wanted : null;
      if (now !== target) {
        reconcileMusic();
        return;
      }
      if (!uri) return;
      try {
        const player = createAudioPlayer({ uri }, { updateInterval: 5000, keepAudioSessionActive: true });
        player.loop = true;
        player.volume = 0;
        player.play();
        const old = current;
        current = { track: target, player };
        fade(player, 0, MUSIC_GAIN * musicVol, 400);
        if (old) fade(old.player, MUSIC_GAIN * musicVol, 0, 400, () => killPlayer(old.player));
      } catch {}
    },
    () => {
      loading = null;
    },
  );
}

// ------------------------------------------------------------------------------------------------ the engine

export const engine: AudioEngine = {
  init() {
    if (inited) return;
    inited = true;
    ensureDir();
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    }).catch(noop);
    try {
      AppState.addEventListener('change', (st) => {
        if (st === 'active') {
          try {
            current?.player.play();
          } catch {}
        } else {
          try {
            current?.player.pause();
          } catch {}
        }
      });
    } catch {}
    startWarmup();
    reconcileMusic();
  },
  async unlock() {
    this.init();
  },
  isRunning() {
    return inited;
  },
  playSfx(name, volume, rate) {
    if (!soundOn) return;
    if (!inited) this.init();
    try {
      const n = sfxVariants(name);
      const v = n > 1 ? (variantCounter[name] = ((variantCounter[name] ?? -1) + 1) % n) : 0;
      const key = `${name}#${v}`;
      const pool = sfxPools.get(key);
      if (pool) {
        touch(sfxPools, key, MAX_SFX_POOLS, disposePool);
        firePool(pool, volume, rate);
        return;
      }
      const uri = sfxUris.get(key);
      if (uri) {
        const p = sfxPool(key, uri);
        if (p) firePool(p, volume, rate);
        return;
      }
      const asked = Date.now();
      void ensureSfx(name, v, true).then((u) => {
        if (!u || !soundOn) return;
        const p = sfxPool(key, u);
        // a sound that arrives far too late is worse than silence for short UI sounds
        if (p && Date.now() - asked < 1500) firePool(p, volume, rate);
      }, noop);
    } catch {}
  },
  roll(durationMs, volume) {
    if (!soundOn) return { stop() {} };
    if (!inited) this.init();
    let stopped = false;
    let player: AudioPlayer | null = null;
    const asked = Date.now();
    const key = Math.max(500, Math.round(durationMs / 250) * 250);
    const start = (uri: string) => {
      if (stopped) return;
      try {
        player = createAudioPlayer({ uri }, { updateInterval: 5000, keepAudioSessionActive: true });
        player.volume = Math.max(0, Math.min(1, volume));
        const late = (Date.now() - asked) / 1000;
        if (late > 0.06 && late < key / 1000) {
          const pl = player;
          pl.seekTo(late).then(() => pl.play(), () => pl.play());
        } else player.play();
        // clean up when it should have finished
        setTimeout(() => {
          if (player) killPlayer(player);
          player = null;
        }, key + 1500);
      } catch {}
    };
    const have = rollUris.get(key);
    if (have) start(have);
    else
      void enqueue<string | null>(function* () {
        const fname = `roll-${key}.wav`;
        let uri = existingUri(fname);
        if (!uri) uri = writeWav(fname, yield* renderRollSteps(key, SR));
        if (uri) rollUris.set(key, uri);
        return uri;
      }, true).then((u) => u && start(u), noop);
    return {
      stop() {
        if (stopped) return;
        stopped = true;
        const p = player;
        if (p) {
          player = null;
          fade(p, Math.max(0, Math.min(1, volume)), 0, 80, () => killPlayer(p));
        }
      },
    };
  },
  stopAll() {
    for (const pool of sfxPools.values())
      for (const p of pool.players) {
        try {
          p.pause();
        } catch {}
      }
    for (const pool of blipPools.values())
      for (const p of pool.players) {
        try {
          p.pause();
        } catch {}
      }
  },
  blip(voice: Voice, charIndex: number) {
    if (!soundOn) return;
    if (!inited) this.init();
    try {
      const step = blipStep(blipPattern(charIndex));
      const vk = blipKey(voice, 0).split('|').slice(0, 4).join('|');
      const { key, uri } = blipFile(voice, step);
      if (!uri) return;
      let pool = blipPools.get(key);
      if (!pool) {
        pool = makePool(uri, BLIP_POOL_SIZE) ?? undefined;
        if (!pool) return;
        touch(blipPools, key, MAX_BLIP_POOLS, disposePool, pool);
      } else touch(blipPools, key, MAX_BLIP_POOLS, disposePool);
      firePool(pool, BLIP_GAIN);
      if (!blipVoicesSeen.has(vk)) {
        blipVoicesSeen.add(vk);
        // render the other pitch steps in the background so later characters never hitch
        for (const s of [-1, -0.5, 0, 0.5, 1]) if (s !== step) enqueue(function* () { blipFile(voice, s); }, false).then(noop, noop);
      }
    } catch {}
  },
  playMusic(track) {
    wanted = track;
    if (!inited) this.init();
    reconcileMusic();
  },
  setMusicVolume(v) {
    musicVol = Math.max(0, Math.min(1, v));
    try {
      if (current) current.player.volume = MUSIC_GAIN * musicVol;
    } catch {}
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
