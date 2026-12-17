import { Platform } from 'react-native'

export type SfxName =
  | 'tap'
  | 'type'
  | 'vote'
  | 'stamp'
  | 'gavel'
  | 'drumroll'
  | 'sting'
  | 'buzzer'
  | 'ding'
  | 'murmur'
  | 'gasp'
  | 'cheer'
  | 'whoosh'
  | 'served'
  | 'appeal'

const FILES: Record<SfxName, number | string> = {
  tap: require('../../assets/sounds/tap.wav'),
  type: require('../../assets/sounds/type.wav'),
  vote: require('../../assets/sounds/vote.wav'),
  stamp: require('../../assets/sounds/stamp.wav'),
  gavel: require('../../assets/sounds/gavel.wav'),
  drumroll: require('../../assets/sounds/drumroll.wav'),
  sting: require('../../assets/sounds/sting.wav'),
  buzzer: require('../../assets/sounds/buzzer.wav'),
  ding: require('../../assets/sounds/ding.wav'),
  murmur: require('../../assets/sounds/murmur.wav'),
  gasp: require('../../assets/sounds/gasp.wav'),
  cheer: require('../../assets/sounds/cheer.wav'),
  whoosh: require('../../assets/sounds/whoosh.wav'),
  served: require('../../assets/sounds/served.wav'),
  appeal: require('../../assets/sounds/appeal.wav'),
}

let ctx: AudioContext | null = null
const buffers = new Map<SfxName, AudioBuffer>()
let ready: Promise<void> | null = null
let master: GainNode | null = null
let muted = false

function getCtx(): AudioContext | null {
  if (Platform.OS !== 'web') return null
  if (ctx) return ctx
  const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext
  if (!AC) return null
  try {
    const created: AudioContext = new AC()
    ctx = created
    const g = created.createGain()
    g.gain.value = 0.85
    g.connect(created.destination)
    master = g
  } catch {
    ctx = null
    master = null
  }
  return ctx
}

async function decodeOne(name: SfxName): Promise<void> {
  const c = getCtx()
  if (!c) return
  const src = FILES[name]
  try {
    let url: string | null = null
    if (typeof src === 'string') url = src
    else if (src && typeof src === 'object') url = (src as any).default ?? null
    if (!url) return
    const res = await fetch(url)
    if (!res.ok) return
    const buf = await res.arrayBuffer()
    const audio = await c.decodeAudioData(buf)
    buffers.set(name, audio)
  } catch {
    // silently skip; the film still works without sound
  }
}

export function initAudio() {
  if (Platform.OS !== 'web') {
    try {
      const { setAudioModeAsync } = require('expo-audio')
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {})
    } catch {}
    return
  }
  if (ready) return ready
  ready = (async () => {
    const c = getCtx()
    if (!c) return
    await Promise.all((Object.keys(FILES) as SfxName[]).map(decodeOne))
    try {
      if (c.state === 'suspended') await c.resume()
    } catch {}
  })()
  return ready
}

// A tiny synthesised blip used as a fallback if a file fails to decode,
// so the app is never silent on web.
function fallbackBlip(c: AudioContext, name: SfxName) {
  if (!master) return
  const now = c.currentTime
  const o = c.createOscillator()
  const g = c.createGain()
  const map: Partial<Record<SfxName, [number, number, OscillatorType]>> = {
    tap: [880, 0.05, 'square'],
    type: [1600, 0.03, 'square'],
    vote: [660, 0.12, 'sine'],
    stamp: [120, 0.16, 'sine'],
    gavel: [180, 0.3, 'sine'],
    drumroll: [200, 0.6, 'sawtooth'],
    sting: [110, 0.9, 'sawtooth'],
    buzzer: [110, 0.35, 'square'],
    ding: [1320, 0.5, 'sine'],
    murmur: [300, 0.5, 'triangle'],
    gasp: [500, 0.4, 'triangle'],
    cheer: [700, 0.6, 'triangle'],
    whoosh: [400, 0.25, 'sawtooth'],
    served: [523, 0.5, 'sine'],
    appeal: [440, 0.35, 'sine'],
  }
  const [freq, dur, type] = map[name] ?? [600, 0.1, 'sine']
  o.type = type
  o.frequency.setValueAtTime(freq, now)
  o.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.6), now + dur)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(0.25, now + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  o.connect(g)
  g.connect(master)
  o.start(now)
  o.stop(now + dur + 0.02)
}

const nativePlayers = new Map<string, any[]>()
let nativeIdx = 0

function playNative(name: SfxName, volume = 1) {
  try {
    const { createAudioPlayer } = require('expo-audio')
    const key = name + ':' + volume
    let pool = nativePlayers.get(key)
    if (!pool) {
      pool = []
      for (let i = 0; i < 3; i++) {
        try {
          pool.push(createAudioPlayer({ assetId: FILES[name] as number }, { shouldCorrectPitch: true }))
        } catch {
          break
        }
      }
      nativePlayers.set(key, pool)
    }
    if (!pool.length) return
    const p = pool[nativeIdx++ % pool.length]
    try {
      p.seek(0)
      p.volume = volume
      p.play()
    } catch {}
  } catch {}
}

export function play(name: SfxName, opts: { volume?: number; rate?: number } = {}) {
  const volume = opts.volume ?? 1
  if (muted) return
  if (Platform.OS !== 'web') {
    playNative(name, volume)
    return
  }
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') {
    c.resume().catch(() => {})
  }
  const buf = buffers.get(name)
  if (!buf) {
    fallbackBlip(c, name)
    return
  }
  try {
    const src = c.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = opts.rate ?? 1
    const g = c.createGain()
    g.gain.value = volume
    src.connect(g)
    g.connect(master!)
    src.start()
  } catch {}
}

export function stopAll() {
  if (Platform.OS === 'web') return
  nativePlayers.forEach((pool) => pool.forEach((p: any) => { try { p.pause() } catch {} }))
}

export function setMuted(m: boolean) {
  muted = m
  if (master) master.gain.value = m ? 0 : 0.85
}

export function isAudioReady() {
  return Platform.OS !== 'web' ? true : !!ready
}