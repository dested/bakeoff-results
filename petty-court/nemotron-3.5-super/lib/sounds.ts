import { Platform } from 'react-native';

type SoundName = 'tick' | 'gavel' | 'ding' | 'fanfare' | 'trombone' | 'whoosh' | 'tense' | 'slam';

const native = Platform.OS !== 'web' ? require('./sounds.native') : require('./sounds.web');

export async function play(name: SoundName, opts: { loop?: boolean; volume?: number } = {}) {
  return native.play(name, opts);
}
export function stopTense() {
  return native.stopTense?.();
}
export async function playTense() {
  return native.playTense?.();
}
export async function gavelSlam() {
  return native.gavelSlam?.();
}
