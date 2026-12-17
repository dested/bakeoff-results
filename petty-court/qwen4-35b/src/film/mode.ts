import { Platform } from 'react-native'

let cached: boolean | null = null

export function isFilmMode(): boolean {
  if (cached !== null) return cached
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    cached = false
    return false
  }
  try {
    const q = new URLSearchParams(window.location.search)
    cached = q.get('film') === '1' || q.get('film') === 'true'
  } catch {
    cached = false
  }
  return cached
}

export const FILM = isFilmMode()