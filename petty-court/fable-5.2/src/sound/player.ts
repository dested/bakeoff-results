// Native playback (iOS / Android, incl. Expo Go): expo-audio players, pooled per sound.
// Written against expo-audio ~58.0 typings: createAudioPlayer(source, options), setAudioModeAsync(mode),
// AudioPlayer { play, pause, seekTo, setPlaybackRate, volume, muted, loop, isLoaded, playing, currentTime,
// shouldCorrectPitch, addListener('playbackStatusUpdate') }.
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';

import { FILES, SOUND_NAMES, clamp, level, num } from './catalog';
import type { LoopOptions, PlayOptions, SoundBackend, SoundName } from './catalog';

// How many overlapping copies of a sound can ring at once. Anything not listed gets 1.
const POOL: Partial<Record<SoundName, number>> = {
  tap: 3,
  pop: 3,
  unpop: 3,
  tick: 3,
  type: 3,
  whoosh: 2,
  gavel: 2,
  stamp: 2,
  voteGuilty: 2,
  voteNot: 2,
  ding: 2,
  scribble: 2,
  nope: 2,
};
const DEFAULT_FADE_MS = 200;
const FADE_STEP_MS = 40;
// How long a requested loop waits for its player to finish loading. Generous: on a first launch in
// Expo Go every WAV is pulled from the dev server (maybe through a tunnel) before it can play.
const LOOP_WAIT_MS = 45_000;
// Players are created in this order first, so the curtain's gavel, the first taps and the docket
// theme are ready as early as possible on a cold start.
const FIRST: SoundName[] = ['gavel', 'tap', 'pop', 'theme', 'whoosh', 'stamp'];

type Pool = { players: AudioPlayer[]; next: number };
type Timer = ReturnType<typeof setInterval>;
type LoopState = { volume: number; current: number; started: boolean; fade: Timer | null; wait: Timer | null };

const pools = new Map<SoundName, Pool>();
const loops = new Map<SoundName, LoopState>();
const delayed = new Set<ReturnType<typeof setTimeout>>();
// Bumped on every start / stop of a player, so a pending "rewind, then play" can tell it is stale.
const starts = new Map<AudioPlayer, number>();
let muted = false;
let loaded = false;
let initPromise: Promise<void> | null = null;

function bump(p: AudioPlayer): number {
  const n = (starts.get(p) ?? 0) + 1;
  starts.set(p, n);
  return n;
}

/** A one-shot that has played to its end goes straight back to 0, so its next play() needs no seek. */
function rewindWhenDone(p: AudioPlayer): void {
  try {
    p.addListener('playbackStatusUpdate', (status) => {
      try {
        if (status.didJustFinish && !p.loop) p.seekTo(0, 0, 0).catch(() => undefined);
      } catch {}
    });
  } catch {}
}

function makePool(name: SoundName): Pool | null {
  const existing = pools.get(name);
  if (existing) return existing;
  try {
    const players: AudioPlayer[] = [];
    const count = POOL[name] ?? 1;
    for (let i = 0; i < count; i++) {
      // downloadFirst: in Expo Go the asset lives on the dev server; pull it to a local file once so
      // replays are instant. keepAudioSessionActive: don't tear the session down after every blip.
      const p = createAudioPlayer(FILES[name], { downloadFirst: true, keepAudioSessionActive: true, updateInterval: 1000 });
      try {
        p.shouldCorrectPitch = false; // rate changes pitch (the vote tick climbs)
        p.muted = muted;
      } catch {}
      rewindWhenDone(p);
      players.push(p);
    }
    const pool: Pool = { players, next: 0 };
    pools.set(name, pool);
    return pool;
  } catch {
    return null;
  }
}

async function doInit(): Promise<void> {
  try {
    // .playback category: audible with the iPhone's silent switch on; mixes politely with other apps.
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    });
  } catch {}
  const order = [...FIRST, ...SOUND_NAMES.filter((name) => !FIRST.includes(name))];
  for (const name of order) {
    makePool(name);
    // each native player costs a few ms on the JS thread and there are ~45 of them:
    // breathe after every sound so the opening animation never waits on a batch
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  loaded = true;
}

function initSound(): Promise<void> {
  if (!initPromise) initPromise = doInit().catch(() => undefined);
  return initPromise;
}

function restart(p: AudioPlayer): void {
  const mine = bump(p);
  let rewind = true;
  try {
    rewind = p.playing || p.currentTime > 0.0005;
  } catch {}
  if (!rewind) {
    p.play(); // the usual case: sitting at 0 (fresh, or rewound when it last finished)
    return;
  }
  // seekTo() is an async native call and play() a synchronous one, so "seek; play" can reach
  // AVPlayer as "play; seek" - and play() on an item that is parked at its end does nothing.
  // Play only once the rewind has landed.
  const go = (): void => {
    if (starts.get(p) !== mine) return; // stopped or restarted in the meantime
    try {
      p.play();
    } catch {}
  };
  try {
    p.seekTo(0, 0, 0).then(go, go);
  } catch {
    go();
  }
}

function fire(name: SoundName, opts: PlayOptions | undefined): void {
  try {
    if (muted) return;
    const pool = pools.get(name) ?? makePool(name);
    if (!pool || pool.players.length === 0) return;
    const p = pool.players[pool.next % pool.players.length];
    pool.next = (pool.next + 1) % pool.players.length;
    if (!p || !p.isLoaded) return; // still loading: skip rather than have it fire late
    p.loop = false;
    p.volume = clamp(level(name, opts?.volume), 0, 1);
    try {
      p.setPlaybackRate(clamp(num(opts?.rate, 1), 0.25, 2));
    } catch {}
    restart(p);
  } catch {}
}

function play(name: SoundName, opts?: PlayOptions): void {
  try {
    if (!(name in FILES)) return;
    if (!initPromise) void initSound();
    const delayMs = Math.max(0, num(opts?.delayMs, 0));
    if (delayMs < 1) {
      fire(name, opts);
      return;
    }
    const id = setTimeout(() => {
      delayed.delete(id);
      fire(name, opts);
    }, delayMs);
    delayed.add(id);
  } catch {}
}

function clearTimers(l: LoopState): void {
  if (l.fade) clearInterval(l.fade);
  if (l.wait) clearInterval(l.wait);
  l.fade = null;
  l.wait = null;
}

function fadeTo(p: AudioPlayer, l: LoopState, target: number, fadeMs: number, done?: () => void): void {
  if (l.fade) clearInterval(l.fade);
  l.fade = null;
  const from = l.current;
  const steps = Math.max(1, Math.round(fadeMs / FADE_STEP_MS));
  if (fadeMs < FADE_STEP_MS) {
    l.current = target;
    try {
      p.volume = target;
    } catch {}
    done?.();
    return;
  }
  let i = 0;
  l.fade = setInterval(() => {
    i++;
    l.current = from + ((target - from) * i) / steps;
    try {
      p.volume = clamp(l.current, 0, 1);
    } catch {}
    if (i >= steps) {
      if (l.fade) clearInterval(l.fade);
      l.fade = null;
      done?.();
    }
  }, FADE_STEP_MS);
}

function loop(name: SoundName, opts?: LoopOptions): void {
  try {
    if (!(name in FILES)) return;
    if (!initPromise) void initSound();
    const pool = pools.get(name) ?? makePool(name);
    const p = pool?.players[0];
    if (!p) return;
    const target = clamp(level(name, opts?.volume), 0, 1);
    const fadeMs = Math.max(0, num(opts?.fadeMs, DEFAULT_FADE_MS));
    let l = loops.get(name);
    if (!l) {
      l = { volume: target, current: 0, started: false, fade: null, wait: null };
      loops.set(name, l);
    }
    l.volume = target;
    const state = l;
    const begin = (): void => {
      try {
        if (!state.started) {
          state.started = true;
          state.current = 0;
          p.loop = true;
          p.volume = 0;
          p.muted = muted;
          try {
            p.setPlaybackRate(1);
          } catch {}
          restart(p);
        }
        fadeTo(p, state, state.volume, fadeMs);
      } catch {}
    };
    if (state.started || p.isLoaded) {
      begin();
      return;
    }
    if (state.wait) return; // already waiting for the player to load; it will pick up the new volume
    const t0 = Date.now();
    state.wait = setInterval(() => {
      let ready = false;
      try {
        ready = p.isLoaded;
      } catch {}
      if (loops.get(name) !== state || Date.now() - t0 > LOOP_WAIT_MS) {
        if (state.wait) clearInterval(state.wait);
        state.wait = null;
      } else if (ready) {
        if (state.wait) clearInterval(state.wait);
        state.wait = null;
        begin();
      }
    }, 150);
  } catch {}
}

function stop(name: SoundName, fadeMs?: number): void {
  try {
    const f = Math.max(0, num(fadeMs, 120));
    const pool = pools.get(name);
    const l = loops.get(name);
    if (l) {
      loops.delete(name);
      const p = pool?.players[0];
      if (l.wait) clearInterval(l.wait);
      l.wait = null;
      if (p) bump(p); // a start that is still waiting on its rewind must not fire after this
      if (p && l.started) {
        fadeTo(p, l, 0, f, () => {
          try {
            if (!loops.has(name)) p.pause(); // unless it was started again mid-fade
          } catch {}
        });
      } else {
        clearTimers(l);
      }
      return;
    }
    if (!pool) return;
    for (const p of pool.players) {
      bump(p);
      try {
        if (p.playing) p.pause();
      } catch {}
    }
  } catch {}
}

function stopAll(fadeMs?: number): void {
  try {
    for (const id of delayed) clearTimeout(id);
    delayed.clear();
    for (const name of SOUND_NAMES) stop(name, fadeMs);
  } catch {}
}

function setMuted(next: boolean): void {
  muted = !!next;
  for (const pool of pools.values()) {
    for (const p of pool.players) {
      try {
        p.muted = muted; // loops keep running silently, so un-muting is instant
      } catch {}
    }
  }
}

export const backend: SoundBackend = {
  initSound,
  unlock: () => undefined,
  play,
  loop,
  stop,
  stopAll,
  setMuted,
  isMuted: () => muted,
  audioReady: () => loaded,
};
