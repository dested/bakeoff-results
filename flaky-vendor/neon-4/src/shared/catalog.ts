export interface KiteProduct {
  id: string
  name: string
  tagline: string
  windRange: string
  wingspan: string
  amountCents: number
  shape: 'delta' | 'diamond' | 'stunt' | 'parafoil' | 'rokkaku' | 'box'
  palette: [string, string, string]
}

export const KITE_CATALOG: KiteProduct[] = [
  {
    id: 'spinnaker-delta',
    name: 'Spinnaker Delta',
    tagline: 'Effortless high-flyer stitched from ultralight sailcloth for steady coastal gusts.',
    windRange: '6–20 mph',
    wingspan: '64 in',
    amountCents: 6800,
    shape: 'delta',
    palette: ['#E05A3A', '#F3B749', '#1D3557'],
  },
  {
    id: 'harbor-diamond',
    name: 'Harbor Diamond',
    tagline: 'Our classic cedar-sparred ripstop diamond with an 18-foot braided cotton tail.',
    windRange: '5–15 mph',
    wingspan: '36 in',
    amountCents: 3400,
    shape: 'diamond',
    palette: ['#1A7F74', '#FAF3E0', '#E05A3A'],
  },
  {
    id: 'gale-force-stunt',
    name: 'Gale Force Stunt',
    tagline: 'Dual-line carbon-sparred sport kite that carves sharp turns across Saturday swells.',
    windRange: '10–28 mph',
    wingspan: '78 in',
    amountCents: 11500,
    shape: 'stunt',
    palette: ['#2A5078', '#E05A3A', '#F4EDE1'],
  },
  {
    id: 'pocket-parafoil',
    name: 'Pocket Parafoil',
    tagline: 'No spars to snap—inflates straight out of a waxed canvas pouch in any breeze.',
    windRange: '8–24 mph',
    wingspan: '48 in',
    amountCents: 4200,
    shape: 'parafoil',
    palette: ['#D97724', '#1A7F74', '#FAF3E0'],
  },
  {
    id: 'sunset-rokkaku',
    name: 'Sunset Rokkaku',
    tagline: 'Six-sided Japanese fighter silhouette in saffron and Atlantic ink. Rock steady aloft.',
    windRange: '4–18 mph',
    wingspan: '56 in',
    amountCents: 8900,
    shape: 'rokkaku',
    palette: ['#C97A10', '#14212B', '#E8D7B9'],
  },
  {
    id: 'zephyr-box',
    name: 'Zephyr Box Kite',
    tagline: 'Twin-cell architectural flyer built to laugh at the wildest November headlands.',
    windRange: '12–30 mph',
    wingspan: '42 in',
    amountCents: 7600,
    shape: 'box',
    palette: ['#C4332B', '#2A5078', '#F7F3EA'],
  },
]

export function formatMoney(cents: number): string {
  const neg = cents < 0
  const abs = Math.abs(cents)
  return `${neg ? '-' : ''}$${(abs / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatDuration(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms))
  if (clamped < 1000) return `${clamped}ms`
  const totalSec = Math.floor(clamped / 1000)
  if (totalSec < 60) {
    const tenths = Math.floor((clamped % 1000) / 100)
    return totalSec < 10 ? `${totalSec}.${tenths}s` : `${totalSec}s`
  }
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function formatElapsedClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}
