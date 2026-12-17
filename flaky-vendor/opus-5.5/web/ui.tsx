import { useEffect, useRef, useState } from 'preact/hooks'

export const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const moneyShort = (cents: number) => (cents >= 1_000_000 ? `$${(cents / 100_000).toFixed(1)}K` : `$${Math.round(cents / 100).toLocaleString('en-US')}`)

export function dur(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, '0')} s`
  const h = Math.floor(m / 60)
  return `${h} h ${String(m % 60).padStart(2, '0')} min`
}
export function durShort(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/** The film shows a Saturday morning; everything else shows the real clock. */
export const clockShift = { ms: 0 }
export function clock(ms: number, secs = true): string {
  const d = new Date(ms + clockShift.ms)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return secs ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`
}

export async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw new Error(`${r.status}`)
  return (await r.json()) as T
}

/** Poll a URL every `ms`; keeps the last good answer when a poll fails. */
export function usePoll<T>(url: string | null, ms: number): { data: T | null; error: boolean; at: number; missing?: boolean } {
  const [state, set] = useState<{ data: T | null; error: boolean; at: number; missing?: boolean }>({ data: null, error: false, at: 0 })
  useEffect(() => {
    if (!url) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      try {
        const data = await getJSON<T>(url)
        if (alive) set({ data, error: false, at: Date.now() })
      } catch (e) {
        if (alive) set((s) => ({ ...s, error: true, missing: (e as Error).message === '404' }))
      }
      if (alive) timer = setTimeout(tick, ms)
    }
    void tick()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [url, ms])
  return state
}

export function useNow(ms = 1000) {
  const [now, set] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => set(Date.now()), ms)
    return () => clearInterval(i)
  }, [ms])
  return now
}

export function Pinwheel({ size = 28, spin = false, speed = 4 }: { size?: number; spin?: boolean; speed?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" class="pinwheel" aria-hidden="true">
      <g style={spin ? { animation: `spin ${speed}s linear infinite`, transformOrigin: '16px 16px' } : undefined}>
        <path d="M16 16 16 2a7 7 0 0 1 0 14z" fill="#257de0" />
        <path d="M16 16h14a7 7 0 0 1-14 0z" fill="#f47230" />
        <path d="M16 16v14a7 7 0 0 1 0-14z" fill="#f2a600" />
        <path d="M16 16H2a7 7 0 0 1 14 0z" fill="#00b894" />
      </g>
      <circle cx="16" cy="16" r="1.8" fill="#fff" stroke="#191919" stroke-width=".6" />
    </svg>
  )
}

export type Kite = { slug: string; name: string; cents: number; blurb: string; wind: string; colors: [string, string, string]; shape: 'diamond' | 'delta' | 'box' | 'crane' | 'stunt' | 'sled' }
export const KITES: Kite[] = [
  { slug: 'sky-ribbon', name: 'Sky Ribbon', cents: 2400, blurb: 'A classic diamond with a ten-foot ribbon tail. Flies itself in a steady breeze.', wind: 'Light to fresh', colors: ['#257de0', '#9dc8f7', '#f47230'], shape: 'diamond' },
  { slug: 'red-comet', name: 'Red Comet', cents: 3800, blurb: 'A swept delta that climbs fast and holds still at the top of the line.', wind: 'Moderate', colors: ['#dc3c3d', '#f7b4a8', '#191919'], shape: 'delta' },
  { slug: 'box-lantern', name: 'Box Lantern', cents: 5600, blurb: 'Two cells of ripstop on cedar spars. Steady as a lighthouse in a gale.', wind: 'Fresh to strong', colors: ['#f2a600', '#fde3a0', '#6a4ce2'], shape: 'box' },
  { slug: 'delta-swift', name: 'Delta Swift', cents: 4500, blurb: 'A wide, calm glider for long afternoons. Our most forgiving kite.', wind: 'Light', colors: ['#00a888', '#a8eadb', '#257de0'], shape: 'stunt' },
  { slug: 'paper-crane', name: 'Paper Crane', cents: 1900, blurb: 'Folded-look sled for small hands. Packs into a pocket, opens on the beach.', wind: 'Light to moderate', colors: ['#ee7fac', '#fde0eb', '#6a4ce2'], shape: 'sled' },
  { slug: 'storm-rider', name: 'Storm Rider', cents: 8900, blurb: 'Dual-line stunt kite with carbon frame. Loops, dives, and lands on a word.', wind: 'Strong', colors: ['#191919', '#f47230', '#f2a600'], shape: 'delta' },
]
export const kiteFor = (item: string) => KITES.find((k) => item.startsWith(k.name)) ?? KITES[0]!

export function KiteArt({ kite, size = 120, fly = false }: { kite: Kite; size?: number; fly?: boolean }) {
  const [a, b, c] = kite.colors
  const tail = (
    <path d="M60 104 C 52 118, 70 126, 58 140 S 66 160, 56 176" fill="none" stroke={c} stroke-width="2.5" stroke-linecap="round" class={fly ? 'tail' : ''} />
  )
  let body
  switch (kite.shape) {
    case 'diamond':
      body = (
        <g>
          <path d="M60 8 L100 52 L60 104 L20 52 Z" fill={a} />
          <path d="M60 8 L100 52 L60 52 Z" fill={b} />
          <path d="M60 52 L20 52 L60 104 Z" fill={b} opacity=".55" />
          <path d="M60 8 V104 M20 52 H100" stroke="#191919" stroke-opacity=".35" stroke-width="1.2" />
          {[0, 1, 2].map((i) => (
            <path d={`M${52 + i * 3} ${120 + i * 18} l8 4 l-8 4 z`} fill={c} />
          ))}
        </g>
      )
      break
    case 'delta':
      body = (
        <g>
          <path d="M60 10 L108 92 Q60 80 12 92 Z" fill={a} />
          <path d="M60 10 L84 88 Q60 82 36 88 Z" fill={b} />
          <path d="M60 10 V96" stroke="#191919" stroke-opacity=".4" stroke-width="1.2" />
          <path d="M60 60 L60 100" stroke={c} stroke-width="3" />
        </g>
      )
      break
    case 'box':
      body = (
        <g>
          <path d="M34 14 L86 14 L86 44 L34 44 Z" fill={a} />
          <path d="M86 14 L98 22 L98 52 L86 44 Z" fill={c} opacity=".85" />
          <path d="M34 66 L86 66 L86 96 L34 96 Z" fill={a} />
          <path d="M86 66 L98 74 L98 104 L86 96 Z" fill={c} opacity=".85" />
          <path d="M40 44 V66 M80 44 V66 M92 52 V74" stroke="#191919" stroke-opacity=".5" stroke-width="2" />
          <path d="M34 26 H86 M34 78 H86" stroke={b} stroke-width="4" />
        </g>
      )
      break
    case 'stunt':
      body = (
        <g>
          <path d="M60 22 L114 70 Q88 66 60 82 Q32 66 6 70 Z" fill={a} />
          <path d="M60 22 L84 66 Q72 70 60 82 Q48 70 36 66 Z" fill={b} />
          <path d="M6 70 L114 70" stroke="#191919" stroke-opacity=".3" stroke-width="1.2" />
        </g>
      )
      break
    case 'sled':
    case 'crane':
      body = (
        <g>
          <path d="M36 12 L84 12 L98 92 L60 100 L22 92 Z" fill={a} />
          <path d="M48 12 L60 100 L72 12 Z" fill={b} />
          <circle cx="44" cy="40" r="7" fill={b} />
          <circle cx="76" cy="40" r="7" fill={b} />
          <circle cx="44" cy="40" r="3" fill={c} />
          <circle cx="76" cy="40" r="3" fill={c} />
        </g>
      )
      break
  }
  return (
    <svg width={size} height={(size * 180) / 120} viewBox="0 0 120 180" class={fly ? 'kite-art fly' : 'kite-art'} aria-hidden="true">
      {tail}
      {body}
    </svg>
  )
}

export function useInterval(fn: () => void, ms: number) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    const i = setInterval(() => ref.current(), ms)
    return () => clearInterval(i)
  }, [ms])
}

export function navigate(path: string) {
  history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}
