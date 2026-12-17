import { Platform } from 'react-native';

export type SoundId =
  | 'tap'
  | 'stamp'
  | 'paper'
  | 'card_flip'
  | 'vote_guilty'
  | 'vote_not_guilty'
  | 'shutter'
  | 'gavel_single'
  | 'gavel_double'
  | 'verdict_drumroll'
  | 'verdict_guilty'
  | 'verdict_not_guilty'
  | 'sentence_served'
  | 'appeal_backfire'
  | 'truce';

// Bundled local audio assets (zero runtime network calls)
const SOUND_ASSETS: Record<SoundId, number> = {
  tap: require('../../assets/sounds/tap.mp3'),
  stamp: require('../../assets/sounds/stamp.mp3'),
  paper: require('../../assets/sounds/paper.mp3'),
  card_flip: require('../../assets/sounds/card_flip.mp3'),
  vote_guilty: require('../../assets/sounds/vote_guilty.mp3'),
  vote_not_guilty: require('../../assets/sounds/vote_not_guilty.mp3'),
  shutter: require('../../assets/sounds/shutter.mp3'),
  gavel_single: require('../../assets/sounds/gavel_single.mp3'),
  gavel_double: require('../../assets/sounds/gavel_double.mp3'),
  verdict_drumroll: require('../../assets/sounds/verdict_drumroll.mp3'),
  verdict_guilty: require('../../assets/sounds/verdict_guilty.mp3'),
  verdict_not_guilty: require('../../assets/sounds/verdict_not_guilty.mp3'),
  sentence_served: require('../../assets/sounds/sentence_served.mp3'),
  appeal_backfire: require('../../assets/sounds/appeal_backfire.mp3'),
  truce: require('../../assets/sounds/truce.mp3'),
};

let muted = false;

// --- WEB AUDIO ENGINE ---
let webAudioCtx: AudioContext | null = null;
const webBuffers = new Map<SoundId, AudioBuffer>();
const webLoading = new Map<SoundId, Promise<AudioBuffer | null>>();
let webActiveDrumroll: AudioBufferSourceNode | null = null;

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if (!webAudioCtx) {
    const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      webAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (webAudioCtx && webAudioCtx.state === 'suspended') {
    webAudioCtx.resume().catch(() => {});
  }
  return webAudioCtx;
}

function resolveAssetUri(assetModule: number): string | null {
  if (typeof assetModule === 'string') return assetModule;
  if (typeof assetModule === 'object' && assetModule !== null && 'uri' in (assetModule as Record<string, unknown>)) {
    return String((assetModule as { uri: string }).uri);
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Asset } = require('expo-asset');
    const a = Asset.fromModule(assetModule);
    return a.uri || a.localUri || null;
  } catch {
    return null;
  }
}

async function loadWebBuffer(id: SoundId): Promise<AudioBuffer | null> {
  if (webBuffers.has(id)) return webBuffers.get(id)!;
  if (webLoading.has(id)) return webLoading.get(id)!;

  const p = (async () => {
    const ctx = getWebAudioContext();
    if (!ctx) return null;
    const uri = resolveAssetUri(SOUND_ASSETS[id]);
    if (!uri) return null;
    try {
      const resp = await fetch(uri);
      const arr = await resp.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr.slice(0));
      webBuffers.set(id, buf);
      return buf;
    } catch {
      return null;
    } finally {
      webLoading.delete(id);
    }
  })();

  webLoading.set(id, p);
  return p;
}

// Instant procedural fallback on web if MP3 buffer hasn't finished decoding yet
function playWebFallbackSynth(ctx: AudioContext, id: SoundId, volume: number) {
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.connect(gain);

  if (id === 'gavel_single' || id === 'gavel_double' || id === 'stamp') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
    gain.gain.setValueAtTime(0.45 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now);
    osc.stop(now + 0.19);
    return;
  }

  const freqMap: Partial<Record<SoundId, number>> = {
    tap: 620,
    paper: 340,
    card_flip: 480,
    vote_guilty: 196,
    vote_not_guilty: 660,
    shutter: 1200,
    verdict_guilty: 261,
    verdict_not_guilty: 523,
    sentence_served: 784,
    appeal_backfire: 233,
    truce: 440,
  };
  osc.type = 'sine';
  const f = freqMap[id] ?? 440;
  osc.frequency.setValueAtTime(f, now);
  gain.gain.setValueAtTime(0.22 * volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.start(now);
  osc.stop(now + 0.16);
}

// --- NATIVE (iOS / Android Expo Go) AUDIO ENGINE ---
type NativePlayer = { play: () => void; pause: () => void; seekTo: (s: number) => void; volume: number };
const nativePlayers = new Map<SoundId, NativePlayer>();
let nativeAudioReady = false;

async function ensureNativeAudio() {
  if (Platform.OS === 'web' || nativeAudioReady) return;
  nativeAudioReady = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ExpoAudio = require('expo-audio');
    if (ExpoAudio?.setAudioModeAsync) {
      await ExpoAudio.setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      });
    }
  } catch {
    // Ignore if unavailable
  }
}

function getNativePlayer(id: SoundId): NativePlayer | null {
  if (Platform.OS === 'web') return null;
  if (nativePlayers.has(id)) return nativePlayers.get(id)!;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ExpoAudio = require('expo-audio');
    if (ExpoAudio?.createAudioPlayer) {
      const player = ExpoAudio.createAudioPlayer(SOUND_ASSETS[id]) as NativePlayer;
      nativePlayers.set(id, player);
      return player;
    }
  } catch {
    return null;
  }
  return null;
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
  if (next) stopDrumroll();
}

export function unlockAudio(): void {
  if (Platform.OS === 'web') {
    const ctx = getWebAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } else {
    void ensureNativeAudio();
  }
}

export function preloadAllSounds(): void {
  if (Platform.OS === 'web') {
    const all: SoundId[] = [
      'tap',
      'stamp',
      'paper',
      'card_flip',
      'vote_guilty',
      'vote_not_guilty',
      'shutter',
      'gavel_single',
      'gavel_double',
      'verdict_drumroll',
      'verdict_guilty',
      'verdict_not_guilty',
      'sentence_served',
      'appeal_backfire',
      'truce',
    ];
    all.forEach((id) => {
      void loadWebBuffer(id);
    });
  } else {
    void ensureNativeAudio();
  }
}

export function stopDrumroll(): void {
  if (Platform.OS === 'web') {
    if (webActiveDrumroll) {
      try {
        webActiveDrumroll.stop();
      } catch {
        // already stopped
      }
      webActiveDrumroll = null;
    }
  } else {
    const p = nativePlayers.get('verdict_drumroll');
    if (p) {
      try {
        p.pause();
        p.seekTo(0);
      } catch {
        // ignore
      }
    }
  }
}

export function playSound(id: SoundId, volume = 0.85): void {
  if (muted) return;

  if (Platform.OS === 'web') {
    const ctx = getWebAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const playBuffer = (buf: AudioBuffer) => {
      try {
        if (id === 'verdict_drumroll') stopDrumroll();
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = Math.max(0, Math.min(1.2, volume));
        src.connect(g);
        g.connect(ctx.destination);
        if (id === 'verdict_drumroll') {
          webActiveDrumroll = src;
          src.onended = () => {
            if (webActiveDrumroll === src) webActiveDrumroll = null;
          };
        }
        src.start(0);
      } catch {
        // ignore
      }
    };

    const cached = webBuffers.get(id);
    if (cached) {
      playBuffer(cached);
    } else {
      // Load async; for short UI sounds give instant subtle fallback, for drumroll wait & start!
      void loadWebBuffer(id).then((buf) => {
        if (buf && !muted) {
          if (id === 'verdict_drumroll' || id === 'verdict_guilty' || id === 'verdict_not_guilty' || id === 'appeal_backfire' || id === 'sentence_served') {
            playBuffer(buf);
          }
        }
      });
      if (id !== 'verdict_drumroll') {
        playWebFallbackSynth(ctx, id, volume * 0.7);
      }
    }
    return;
  }

  // Native iOS / Android via Expo Go's expo-audio
  void ensureNativeAudio();
  const player = getNativePlayer(id);
  if (player) {
    try {
      player.volume = Math.max(0, Math.min(1, volume));
      player.seekTo(0);
      player.play();
    } catch {
      // ignore
    }
  }
}
