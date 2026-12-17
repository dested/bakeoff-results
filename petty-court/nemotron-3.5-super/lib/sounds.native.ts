import { Audio } from 'expo-av';

type SoundName = 'tick' | 'gavel' | 'ding' | 'fanfare' | 'trombone' | 'whoosh' | 'tense' | 'slam';

const SOUND_MODULES: Record<SoundName, () => Promise<Audio.Sound>> = {
  tick: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/tick.wav')); return sound; },
  gavel: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/gavel.wav')); return sound; },
  ding: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/ding.wav')); return sound; },
  fanfare: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/fanfare.wav')); return sound; },
  trombone: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/trombone.wav')); return sound; },
  whoosh: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/whoosh.wav')); return sound; },
  tense: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/tense.wav')); return sound; },
  slam: async () => { const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/slam.wav')); return sound; },
};

let tenseLoop: Audio.Sound | null = null;

async function playOne(name: SoundName, volume?: number) {
  try {
    const sound = await SOUND_MODULES[name]();
    if (volume !== undefined) await sound.setVolumeAsync(volume);
    await sound.playAsync();
    setTimeout(() => { try { sound.stopAsync(); sound.unloadAsync(); } catch {} }, 6000);
  } catch {}
}

export async function play(name: SoundName, opts: { loop?: boolean; volume?: number } = {}) {
  if (opts.loop) {
    stopTense();
    try {
      const sound = await SOUND_MODULES[name]();
      await sound.setIsLoopingAsync(true);
      if (opts.volume !== undefined) await sound.setVolumeAsync(opts.volume);
      await sound.playAsync();
      tenseLoop = sound;
    } catch {}
    return;
  }
  await playOne(name, opts.volume);
}

export function stopTense() {
  if (tenseLoop) {
    try { tenseLoop.stopAsync(); tenseLoop.unloadAsync(); } catch {}
    tenseLoop = null;
  }
}
export async function playTense() {
  stopTense();
  await play('tense', { loop: true, volume: 0.35 });
}
export async function gavelSlam() {
  await play('gavel');
  await play('slam');
}
