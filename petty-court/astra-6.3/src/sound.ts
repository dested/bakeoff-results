import { Asset } from 'expo-asset'
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio'
import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'
const sounds: Record<string, number> = {
  summons: require('../assets/summons.wav'),
  print: require('../assets/print.wav'),
  tap: require('../assets/tap.wav'),
  bang: require('../assets/bang.wav'),
  pop: require('../assets/pop.wav'),
  theme: require('../assets/theme.wav'),
  win: require('../assets/win.wav'),
  coin: require('../assets/coin.wav'),
  roll: require('../assets/roll.wav'),
  vote0: require('../assets/vote0.wav'),
  vote1: require('../assets/vote1.wav'),
  vote2: require('../assets/vote2.wav'),
  vote3: require('../assets/vote3.wav'),
  vote4: require('../assets/vote4.wav'),
  note0: require('../assets/note0.wav'),
  note1: require('../assets/note1.wav'),
  note2: require('../assets/note2.wav'),
  note3: require('../assets/note3.wav'),
  note4: require('../assets/note4.wav'),
}
const players: Record<string, AudioPlayer> = {}
const browser: Record<string, HTMLAudioElement> = {}
let off = false
let ready = false
export function silence(flag: boolean) {
  off = flag
  if (off) {
    Object.values(players).forEach((p) => p.pause())
    Object.values(browser).forEach((p) => p.pause())
  }
}
export function buzz(key = 'tap') {
  if (off) return
  if (Platform.OS === 'web') {
    if (key === 'heavy') navigator.vibrate?.(40)
    return
  }
  if (key === 'win') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  else
    Haptics.impactAsync(
      key === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {})
}
export function fx(key = 'tap') {
  if (off || !sounds[key]) return
  try {
    if (Platform.OS === 'web') {
      const audio = (browser[key] ??= new Audio(Asset.fromModule(sounds[key]).uri))
      audio.currentTime = 0
      audio.play().catch(() => {})
    } else {
      if (!ready) {
        ready = true
        setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {})
      }
      const player = (players[key] ??= createAudioPlayer(sounds[key]))
      if (player.currentTime > 0)
        player
          .seekTo(0)
          .then(() => player.play())
          .catch(() => {})
      else player.play()
    }
  } catch {}
}
