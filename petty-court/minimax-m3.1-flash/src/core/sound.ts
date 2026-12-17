import { Platform } from 'react-native';
import { Asset } from 'expo-asset';

export type SoundName =
  | 'tap'
  | 'press'
  | 'whoosh'
  | 'paper'
  | 'stamp'
  | 'gavel'
  | 'drumroll'
  | 'crowd'
  | 'boo'
  | 'cheer'
  | 'type'
  | 'blip'
  | 'sent'
  | 'bell'
  | 'coin'
  | 'reveal';

const MODULES: Record<SoundName, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  press: require('../../assets/sounds/press.wav'),
  whoosh: require('../../assets/sounds/whoosh.wav'),
  paper: require('../../assets/sounds/paper.wav'),
  stamp: require('../../assets/sounds/stamp.wav'),
  gavel: require('../../assets/sounds/gavel.wav'),
  drumroll: require('../../assets/sounds/drumroll.wav'),
  crowd: require('../../assets/sounds/crowd.wav'),
  boo: require('../../assets/sounds/boo.wav'),
  cheer: require('../../assets/sounds/cheer.wav'),
  type: require('../../assets/sounds/type.wav'),
  blip: require('../../assets/sounds/blip.wav'),
  sent: require('../../assets/sounds/sent.wav'),
  bell: require('../../assets/sounds/bell.wav'),
  coin: require('../../assets/sounds/coin.wav'),
  reveal: require('../../assets/sounds/reveal.wav'),
};

type Options = { volume?: number; rate?: number };

let enabled = true;
const webCache = new Map<SoundName, HTMLAudioElement[]>();
const webUris = new Map<SoundName, string>();
let blocked = false;
let unlocked = false;

export function setEnabled(v: boolean) {
  enabled = v;
}

function isEnabled() {
  return enabled;
}

function webElement(name: SoundName): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  let pool = webCache.get(name);
  if (!pool) {
    pool = [];
    webCache.set(name, pool);
  }
  const reuse = pool.find((el) => el.paused || el.ended);
  if (reuse) return reuse;
  if (pool.length >= 6) return pool[0];
  const el = new Audio();
  el.preload = 'auto';
  el.src = webUris.get(name) ?? '';
  pool.push(el);
  return el;
}

let resolved = false;

async function resolveWebUris() {
  if (resolved || Platform.OS !== 'web') return;
  resolved = true;
  await Promise.all(
    (Object.keys(MODULES) as SoundName[]).map(async (name) => {
      try {
        const asset = Asset.fromModule(MODULES[name]);
        await asset.downloadAsync();
        webUris.set(name, asset.localUri ?? asset.uri);
      } catch {
        webUris.set(name, '');
      }
    })
  );
}

export async function primeAudio() {
  if (Platform.OS !== 'web') return;
  await resolveWebUris();
}

function webPlay(name: SoundName, opts: Options) {
  const el = webElement(name);
  if (!el) return;
  if (!el.src && webUris.get(name)) el.src = webUris.get(name)!;
  el.currentTime = 0;
  el.volume = Math.max(0, Math.min(1, opts.volume ?? 1));
  el.playbackRate = opts.rate ?? 1;
  const p = el.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      blocked = true;
    });
  }
}

type NativePlayer = { play: () => void; seekTo: (s: number) => Promise<void> | void; volume: number; setPlaybackRate: (r: number) => void; release?: () => void };
const nativePool = new Map<SoundName, NativePlayer[]>();

async function nativePlay(name: SoundName, opts: Options) {
  try {
    const { createAudioPlayer } = await import('expo-audio');
    let pool = nativePool.get(name);
    if (!pool) {
      pool = [];
      nativePool.set(name, pool);
    }
    let player = pool.find((p) => (p as any).__busy !== true);
    if (!player) {
      if (pool.length >= 5) {
        player = pool[0];
      } else {
        player = createAudioPlayer(MODULES[name]) as unknown as NativePlayer;
        pool.push(player);
      }
    }
    (player as any).__busy = true;
    player.volume = Math.max(0, Math.min(1, opts.volume ?? 1));
    if (opts.rate) player.setPlaybackRate(opts.rate);
    try {
      await player.seekTo(0);
    } catch {
      /* ignore */
    }
    player.play();
    setTimeout(() => {
      (player as any).__busy = false;
    }, 220);
  } catch {
    /* ignore */
  }
}

export function playSound(name: SoundName, opts: Options = {}) {
  if (!enabled) return;
  if (Platform.OS === 'web') {
    webPlay(name, opts);
  } else {
    void nativePlay(name, opts);
  }
}

/**
 * Browsers block audio until the user interacts with the page. We try on
 * every gesture so the court is never silent once anyone has touched it.
 */
export function installAudioUnlock() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (unlocked) return;
  unlocked = true;
  const unlock = () => {
    void resolveWebUris();
    webCache.forEach((pool) => {
      pool.forEach((el) => {
        if (!el.src) return;
        const v = el.volume;
        try {
          el.muted = true;
          const p = el.play();
          if (p && typeof p.then === 'function') p.then(() => el.pause()).catch(() => {});
          el.muted = false;
          el.volume = v;
        } catch {
          /* ignore */
        }
      });
    });
    blocked = false;
  };
  const events = ['pointerdown', 'touchstart', 'click', 'keydown'];
  events.forEach((e) => document.addEventListener(e, unlock, { passive: true }));
}

export function audioIsBlocked() {
  return blocked;
}
