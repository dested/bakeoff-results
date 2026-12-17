export type Kite = { id: string; name: string; blurb: string; cents: number; colors: [string, string, string]; shape: 'diamond' | 'delta' | 'box' | 'sled' | 'roller' | 'parafoil' }

export const CATALOG: Kite[] = [
  { id: 'sky-runner', name: 'Sky Runner', blurb: 'The classic diamond. Steady in light wind, forgiving for first-timers.', cents: 3400, colors: ['#ff6b4a', '#ffd23f', '#1d3557'], shape: 'diamond' },
  { id: 'gale-delta', name: 'Gale Delta', blurb: 'A fast, low-drag delta that likes a proper breeze and loves to climb.', cents: 4800, colors: ['#2ec4b6', '#fdfcdc', '#e71d36'], shape: 'delta' },
  { id: 'cloud-box', name: 'Cloud Box', blurb: 'A box kite that stays up when everything else comes down. Sturdy and calm.', cents: 6200, colors: ['#5b8def', '#f4f1de', '#e07a5f'], shape: 'box' },
  { id: 'puffin-sled', name: 'Puffin Sled', blurb: 'No sticks, no fuss. Folds into a pocket and flies in almost nothing.', cents: 1900, colors: ['#f4a261', '#264653', '#e9c46a'], shape: 'sled' },
  { id: 'ribbon-roller', name: 'Ribbon Roller', blurb: 'Rolls open at the field, all long tails and colour. Made for photos.', cents: 2700, colors: ['#d62ca0', '#ffbe0b', '#3a86ff'], shape: 'roller' },
  { id: 'stratus-foil', name: 'Stratus Foil', blurb: 'A big soft foil with real pull. For windy days at the beach.', cents: 7900, colors: ['#06d6a0', '#118ab2', '#ffd166'], shape: 'parafoil' },
]
