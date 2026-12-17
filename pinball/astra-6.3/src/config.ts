import { type Table, sample, sizes } from './table'

// Shape checks keep malformed edits out of both the renderer and the simulation.
// Playability and clearance are design constraints and still need playtesting.
export function readTable(raw: string): Table {
  if (raw.length > 150000) throw Error('This table is too large')
  const t: Table = JSON.parse(raw)
  const expect = (yes: unknown, key: string) => {
    if (!yes) throw Error('Check ' + key)
  }
  const num = (v: number, min = 0, max = 1000000) => Number.isFinite(v) && v >= min && v <= max
  const xy = (p: number[]) => Array.isArray(p) && p.length === 2 && num(p[0], 0, 720) && num(p[1], 0, 1140)
  const text = (v: string) => typeof v === 'string' && v.length > 0 && v.length <= 32
  const hue = (v: string) => ['pink', 'cyan', 'gold'].includes(v)
  expect(t && text(t.name) && text(t.id), 'table name and id')
  expect(num(t.balls, 1, 9) && Number.isInteger(t.balls), 'balls (1–9)')
  expect(num(t.multiballAt, 5, 500) && Number.isInteger(t.multiballAt), 'multiballAt (5–500)')
  const r = t.rules
  expect(
    r &&
      num(r.saveSeconds, 0, 30) &&
      num(r.jackpot) &&
      num(r.skillShot) &&
      num(r.bankBonus) &&
      num(r.sling) &&
      Number.isInteger(r.extraBalls) &&
      num(r.extraBalls, 1, 3),
    'scoring rules',
  )
  const p = t.physics,
    f = t.flippers
  expect(
    p &&
      num(p.gravity, 500, 1800) &&
      num(p.drag, 0, 0.5) &&
      num(p.launch, 1500, 2300) &&
      num(p.rubber, 0.2, 0.97) &&
      num(p.bumperPower, 300, 1800) &&
      num(p.flipperTime, 0.032, 0.12),
    'physics values',
  )
  expect(
    f &&
      num(f.x, 160, 260) &&
      num(f.y, 880, 975) &&
      num(f.length, 60, 148) &&
      num(f.rest, 14, 40) &&
      num(f.raised, -50, -10),
    'flippers',
  )
  expect(Array.isArray(t.gate) && xy(t.gate.slice(0, 2)) && xy(t.gate.slice(2)), 'gate')
  for (const group of [
    'rails',
    'bumpers',
    'targets',
    'posts',
    'lanes',
    'switches',
    'ramps',
    'scoops',
  ] as const) {
    expect(Array.isArray(t[group]) && t[group].length <= 100, group)
  }
  expect(
    t.rails.some((r) => r.kind === 'outer'),
    'outer wall',
  )
  for (const [i, r] of t.rails.entries()) {
    expect(Object.hasOwn(sizes, r.kind) && typeof r.path === 'string' && r.path.length < 1200, 'rail ' + i)
    sample(r.path)
  }
  t.posts.forEach((v, i) => expect(xy(v), 'post ' + i))
  t.bumpers.forEach((v, i) =>
    expect(xy([v.x, v.y]) && num(v.points) && num(v.radius, 18, 74) && hue(v.color), 'bumper ' + i),
  )
  t.targets.forEach((v, i) => expect(xy(v.a) && xy(v.b) && num(v.points) && hue(v.color), 'target ' + i))
  for (const group of ['lanes', 'scoops', 'switches'] as const)
    t[group].forEach((v, i) => expect(xy([v.x, v.y]) && num(v.points) && text(v.label), group + ' ' + i))
  t.scoops.forEach((v, i) => expect(num(v.vx, -2100, 2100) && num(v.vy, -2100, 2100), 'scoop ' + i))
  t.ramps.forEach((r, i) => {
    expect(typeof r.path === 'string' && r.path.length < 1000 && num(r.points) && text(r.label), 'ramp ' + i)
    sample(r.path)
  })
  return t
}
export function load(key: string, fallback = '') {
  try {
    return localStorage.getItem('drive:' + key) ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, v: string) {
  try {
    localStorage.setItem('drive:' + key, v)
  } catch {
    /* some offline sandboxes disable storage */
  }
}

export async function loadTables(): Promise<Table[]> {
  const files: string[] = await (await fetch('/tables/index.json')).json()
  const tables = await Promise.all(
    files.map(async (file) => {
      const req = await fetch('/tables/' + file)
      if (!req.ok) throw new Error('Cannot load ' + file)
      return readTable(await req.text())
    }),
  )
  if (!tables.length) throw Error('No tables in tables/index.json')
  return tables
}
