import { Platform } from 'react-native';

export type SfxName =
  | 'tap'
  | 'gavel'
  | 'stamp'
  | 'tick'
  | 'whoosh'
  | 'page'
  | 'message'
  | 'drumroll'
  | 'guilty'
  | 'notguilty'
  | 'fanfare'
  | 'sad'
  | 'confetti'
  | 'served'
  | 'unlock';

const FILES: Record<SfxName, number> = {
  tap: require('../../assets/sfx/tap.wav'),
  gavel: require('../../assets/sfx/gavel.wav'),
  stamp: require('../../assets/sfx/stamp.wav'),
  tick: require('../../assets/sfx/tick.wav'),
  whoosh: require('../../assets/sfx/whoosh.wav'),
  page: require('../../assets/sfx/page.wav'),
  message: require('../../assets/sfx/message.wav'),
  drumroll: require('../../assets/sfx/drumroll.wav'),
  guilty: require('../../assets/sfx/guilty.wav'),
  notguilty: require('../../assets/sfx/notguilty.wav'),
  fanfare: require('../../assets/sfx/fanfare.wav'),
  sad: require('../../assets/sfx/sad.wav'),
  confetti: require('../../assets/sfx/confetti.wav'),
  served: require('../../assets/sfx/served.wav'),
  unlock: require('../../assets/sfx/unlock.wav'),
};

const MUSIC_FILE: number = require('../../assets/sfx/music.wav');
const BASE_VOLUME: Record<SfxName, number> = {
  tap: 0.55,
  gavel: 0.95,
  stamp: 0.9,
  tick: 0.65,
  whoosh: 0.5,
  page: 0.55,
  message: 0.55,
  drumroll: 0.8,
  guilty: 1,
  notguilty: 0.95,
  fanfare: 0.9,
  sad: 0.85,
  confetti: 0.75,
  served: 0.9,
  unlock: 0.7,
};

let enabled = true;
const isWeb = Platform.OS === 'web';

let ctx: any = null;
const buffers = new Map<string, any>();
const pending = new Map<string, Promise<any>>();
let musicWanted = false;
let musicSource: any = null;
let musicGain: any = null;
let musicBaseVol = 0.3;
let musicDuck = 1;
let listenersAttached = false;
let retryTimer: any = null;
let assetMap: Record<string, any> | null = null;

function webWindow(): any {
  return typeof window !== 'undefined' ? window : null;
}

function getAssetUri(mod: number): string {
  try {
    if (!assetMap) {
      assetMap = {};
    }
    const w = webWindow();
    const resolved = w?.ExpoAsset?.fromModule ? w.ExpoAsset.fromModule(mod).uri : null;
    if (resolved) return resolved;
  } catch {}
  if (typeof mod === 'string') return mod;
  const registry = (globalThis as any).__r;
  if (registry && typeof registry.getAssetByID === 'function') {
    try {
      const asset = registry.getAssetByID(mod);
      if (asset) {
        if (asset.httpServerLocation && asset.name) {
          if (asset.type === 'wav') {
            return `${asset.httpServerLocation}/${asset.name}.wav?platform=web&hash=${asset.hash}`;
          }
          return `${asset.httpServerLocation}/${asset.name}.${asset.type}?platform=web&hash=${asset.hash}`;
        }
        if (asset.uri) return asset.uri;
      }
    } catch {}
  }
  return String(mod);
}

function ensureCtx(): any {
  if (!isWeb) return null;
  const w = webWindow();
  if (!w) return null;
  if (!ctx) {
    const AC = w.AudioContext || w.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (!listenersAttached) {
    listenersAttached = true;
    const unlock = () => {
      const c = ensureCtx();
      if (c && c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      if (musicWanted) startWebMusic();
    };
    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach((ev) =>
      w.addEventListener(ev, unlock, { passive: true })
    );
  }
  return ctx;
}

function loadWebBuffer(name: string, mod: number): Promise<any> {
  const existing = buffers.get(name);
  if (existing) return Promise.resolve(existing);
  const inFlight = pending.get(name);
  if (inFlight) return inFlight;
  const p = (async () => {
    const c = ensureCtx();
    if (!c) return null;
    try {
      const uri = getAssetUri(mod);
      const res = await fetch(uri);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await new Promise<any>((resolve, reject) => {
        const maybe = c.decodeAudioData(arr, resolve, reject);
        if (maybe && typeof maybe.then === 'function') maybe.then(resolve, reject);
      });
      buffers.set(name, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      pending.delete(name);
    }
  })();
  pending.set(name, p);
  return p;
}

function startWebMusic() {
  if (!isWeb || !musicWanted) return;
  const c = ensureCtx();
  if (!c) return;
  if (musicSource) return;
  if (c.state === 'suspended') {
    c.resume().catch(() => {});
    return;
  }
  loadWebBuffer('music', MUSIC_FILE).then((buf) => {
    if (!buf || !musicWanted || musicSource) return;
    const cc = ensureCtx();
    if (!cc) return;
    musicGain = cc.createGain();
    musicGain.gain.value = musicBaseVol * musicDuck;
    musicGain.connect(cc.destination);
    musicSource = cc.createBufferSource();
    musicSource.buffer = buf;
    musicSource.loop = true;
    musicSource.connect(musicGain);
    try {
      musicSource.start(0);
    } catch {}
  });
}

function stopWebMusic() {
  if (musicSource) {
    try {
      musicSource.stop();
    } catch {}
    try {
      musicSource.disconnect();
    } catch {}
    musicSource = null;
  }
  if (musicGain) {
    try {
      musicGain.disconnect();
    } catch {}
    musicGain = null;
  }
}

let nativeModeSet = false;
const nativePlayers = new Map<string, any>();
const nativePool: Record<string, any[]> = {};

function nativeAudio() {
  return require('expo-audio') as typeof import('expo-audio');
}

function setupNative() {
  if (nativeModeSet) return;
  nativeModeSet = true;
  try {
    const a = nativeAudio();
    a.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  } catch {}
}

function nativePlayerFor(name: string): any {
  setupNative();
  let p = nativePlayers.get(name);
  if (!p) {
    try {
      const a = nativeAudio();
      p = a.createAudioPlayer(FILES[name as SfxName] ?? MUSIC_FILE);
      p.volume = (name === 'music' ? musicBaseVol : BASE_VOLUME[name as SfxName] ?? 0.7) * (enabled ? 1 : 0);
      nativePlayers.set(name, p);
    } catch {
      return null;
    }
  }
  return p;
}

export function initSfx() {
  if (isWeb) {
    ensureCtx();
  } else {
    setupNative();
  }
}

export function unlockAudio() {
  if (isWeb) {
    const c = ensureCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    if (musicWanted) startWebMusic();
  }
}

export function playSfx(name: SfxName, opts?: { volume?: number; rate?: number }) {
  if (!enabled) return;
  const volume = (opts?.volume ?? 1) * BASE_VOLUME[name];
  if (isWeb) {
    const c = ensureCtx();
    if (!c) return;
    const fire = (buf: any) => {
      if (!buf) return;
      const go = () => {
        try {
          const src = c.createBufferSource();
          src.buffer = buf;
          if (opts?.rate) src.playbackRate.value = opts.rate;
          const g = c.createGain();
          g.gain.value = volume;
          src.connect(g);
          g.connect(c.destination);
          src.start(0);
        } catch {}
      };
      if (c.state === 'suspended') {
        c.resume().then(go).catch(() => {});
      } else {
        go();
      }
    };
    if (buffers.has(name)) {
      fire(buffers.get(name));
    } else {
      loadWebBuffer(name, FILES[name]).then(fire);
    }
    return;
  }
  const p = nativePlayerFor(name);
  if (!p) return;
  try {
    p.volume = Math.max(0, Math.min(1, volume));
    const res = p.seekTo(0);
    if (res && typeof res.then === 'function') {
      res.then(() => p.play()).catch(() => {});
    } else {
      p.play();
    }
  } catch {}
}

export function startMusic(volume = 0.3) {
  musicWanted = true;
  musicBaseVol = volume;
  if (isWeb) {
    const c = ensureCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    startWebMusic();
    if (!retryTimer) {
      retryTimer = setInterval(() => {
        if (!musicWanted) return;
        const cc = ensureCtx();
        if (cc && cc.state === 'running') {
          startWebMusic();
          if (musicSource && retryTimer) {
            clearInterval(retryTimer);
            retryTimer = null;
          }
        } else if (cc) {
          cc.resume().catch(() => {});
        }
      }, 300);
    }
  } else {
    const p = nativePlayerFor('music');
    if (p) {
      try {
        p.loop = true;
        p.volume = volume * musicDuck * (enabled ? 1 : 0);
        p.play();
      } catch {}
    }
  }
}

export function stopMusic() {
  musicWanted = false;
  if (isWeb) {
    stopWebMusic();
    if (retryTimer) {
      clearInterval(retryTimer);
      retryTimer = null;
    }
  } else {
    const p = nativePlayers.get('music');
    try {
      p?.pause();
    } catch {}
  }
}

export function setMusicDuck(duck: number) {
  musicDuck = duck;
  if (isWeb && musicGain && ctx) {
    try {
      musicGain.gain.setTargetAtTime(musicBaseVol * musicDuck, ctx.currentTime, 0.08);
    } catch {}
  } else if (!isWeb) {
    const p = nativePlayers.get('music');
    if (p) {
      try {
        p.volume = musicBaseVol * musicDuck * (enabled ? 1 : 0);
      } catch {}
    }
  }
}

export function setSfxEnabled(v: boolean) {
  enabled = v;
  if (!isWeb) {
    nativePlayers.forEach((p, name) => {
      try {
        p.volume = (name === 'music' ? musicBaseVol : BASE_VOLUME[name as SfxName] ?? 0.7) * (v ? 1 : 0);
      } catch {}
    });
  } else if (ctx && ctx.state === 'running' && !v) {
    // already-playing sounds finish naturally
  }
}

export function isSfxEnabled() {
  return enabled;
}
