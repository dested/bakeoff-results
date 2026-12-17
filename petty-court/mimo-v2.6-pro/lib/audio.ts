import { Audio } from 'expo-av';
import { Platform } from 'react-native';

export type SfxName =
  | 'gavel'
  | 'gavel_double'
  | 'drumroll'
  | 'fanfare'
  | 'wahwah'
  | 'stamp'
  | 'pop'
  | 'whoosh'
  | 'chime'
  | 'sting'
  | 'scribble'
  | 'cheer';

const sources: Record<SfxName, number> = {
  gavel: require('../assets/audio/gavel.wav'),
  gavel_double: require('../assets/audio/gavel_double.wav'),
  drumroll: require('../assets/audio/drumroll.wav'),
  fanfare: require('../assets/audio/fanfare.wav'),
  wahwah: require('../assets/audio/wahwah.wav'),
  stamp: require('../assets/audio/stamp.wav'),
  pop: require('../assets/audio/pop.wav'),
  whoosh: require('../assets/audio/whoosh.wav'),
  chime: require('../assets/audio/chime.wav'),
  sting: require('../assets/audio/sting.wav'),
  scribble: require('../assets/audio/scribble.wav'),
  cheer: require('../assets/audio/cheer.wav'),
};

type WebBuf = AudioBuffer | null;

const webCtx = (): AudioContext | null => {
  if (Platform.OS !== 'web') return null;
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = g.AudioContext || g.webkitAudioContext;
  if (!Ctor) return null;
  if (!webAudioState.ctx) webAudioState.ctx = new Ctor();
  return webAudioState.ctx;
};

const webAudioState: {
  ctx: AudioContext | null;
  buffers: Partial<Record<SfxName, WebBuf>>;
  loading: Partial<Record<SfxName, Promise<WebBuf>>>;
  master: GainNode | null;
  unlocked: boolean;
} = {
  ctx: null,
  buffers: {},
  loading: {},
  master: null,
  unlocked: false,
};

async function loadWeb(name: SfxName): Promise<WebBuf> {
  const cached = webAudioState.buffers[name];
  if (cached) return cached;
  const existing = webAudioState.loading[name];
  if (existing) return existing;
  const promise = (async () => {
    const ctx = webCtx();
    if (!ctx) return null;
    const res = await fetch(sources[name] as unknown as string);
    const raw = await res.arrayBuffer();
    const buf = await ctx.decodeAudioData(raw);
    webAudioState.buffers[name] = buf;
    return buf;
  })();
  webAudioState.loading[name] = promise;
  return promise;
}

export function unlockAudio() {
  if (Platform.OS !== 'web') return;
  const ctx = webCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  webAudioState.unlocked = ctx.state === 'running';
}

export function isAudioUnlocked() {
  if (Platform.OS !== 'web') return true;
  const ctx = webCtx();
  return !!ctx && ctx.state === 'running';
}

const nativeSounds = new Map<string, Audio.Sound>();

async function playNative(name: SfxName, volume: number) {
  const key = name + ':' + volume.toFixed(2);
  let sound = nativeSounds.get(key);
  if (!sound) {
    const created = await Audio.Sound.createAsync(sources[name], {
      volume,
      shouldPlay: false,
    });
    sound = created.sound;
    nativeSounds.set(key, sound);
  }
  await sound.replayAsync();
}

export async function playSound(name: SfxName, opts?: { volume?: number }) {
  const volume = opts?.volume ?? 1;
  try {
    if (Platform.OS === 'web') {
      unlockAudio();
      const ctx = webCtx();
      if (!ctx) return;
      const buf = await loadWeb(name);
      if (!buf) return;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return;
    }
    await playNative(name, volume);
  } catch {
    // silent: audio is a nicety, never a crash
  }
}

export async function warmAudio() {
  if (Platform.OS !== 'web') {
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
    } catch {}
    return;
  }
  unlockAudio();
  const names = Object.keys(sources) as SfxName[];
  await Promise.all(
    names.map(async (n) => {
      try {
        await loadWeb(n);
      } catch {}
    })
  );
}

export function unlockAudioOnGesture() {
  if (Platform.OS !== 'web') return;
  const handler = () => {
    unlockAudio();
    if (isAudioUnlocked()) {
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('keydown', handler);
      window.removeEventListener('touchstart', handler);
    }
  };
  window.addEventListener('pointerdown', handler, { passive: true });
  window.addEventListener('keydown', handler);
  window.addEventListener('touchstart', handler, { passive: true });
}
