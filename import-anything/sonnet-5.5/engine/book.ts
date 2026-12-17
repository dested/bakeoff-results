// The customer book. A customer is the sum of the lines that say something about them,
// so taking an import back is simply forgetting its lines and adding up again.

import { emptyValues, CUSTOMER_FIELDS, type Row, type Values } from './rows.ts'

export interface Source {
  imp: string
  /** when the line went into the book: a later bringing-in beats an earlier one */
  seq: number
  line: number
  v: Values
  /** the file shouted or whispered this name, so its capitals are our guess */
  recased?: boolean
}

export interface Customer {
  id: number
  /** kept in the order they count: oldest first, later words winning */
  sources: Source[]
  v: Values
  /** the name as it stands has guessed capitals */
  guessed?: boolean
}

export const normName = (s: string) => s.normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, '')
export const normEmail = (s: string) => s.toLowerCase().replace(/\s+/g, '')
export function normPhone(s: string): string {
  const main = s.replace(/\b(ext|x|extn)\.?\s*\d+$/i, '')
  let d = main.replace(/\D/g, '')
  const intl = /^\s*(\+|00)/.test(main)
  if (/^\s*00/.test(main)) d = d.slice(2)
  if (d.length === 11 && d[0] === '1') return d.slice(1)
  // +44 20… and 020… are the same telephone: drop the country code, and the noughts in front
  if (intl) d = d.replace(/^(351|353|358|3[0-469]|4[1345-9]|6[14])/, '')
  return d.replace(/^0+(?=\d)/, '')
}

const cased = (s: string) => (s !== s.toUpperCase() && s !== s.toLowerCase() ? 1 : 0)

const order = (a: Source, b: Source) => a.seq - b.seq || a.line - b.line

/** Let one more line have its say. */
function absorb(out: Values, { v, recased }: Source, state: { guessed?: boolean }) {
    for (const f of CUSTOMER_FIELDS) {
      const next = v[f]
      if (next === null) continue
      const had = out[f]
      if (f === 'name') {
        if (had !== null && normName(had as string) === normName(next as string)) {
          if (recased && !state.guessed) continue
          if (!recased && state.guessed) {
            out.name = next as string
            state.guessed = false
            continue
          }
        }
        state.guessed = !!recased
      }
      // capitals and spaces don't make it a different value: keep the better-written one
      if (typeof next === 'string' && typeof had === 'string' && (f === 'name' || f === 'street' || f === 'city' || f === 'email')) {
        const same = f === 'name' ? normName(had) === normName(next) : had.toLowerCase().replace(/\s+/g, '') === next.toLowerCase().replace(/\s+/g, '')
        if (same && f !== 'email' && cased(had) > cased(next)) continue
        if (same && f === 'email' && had === had.toLowerCase()) continue
      }
      ;(out as any)[f] = next
    }
    Object.assign(out.extra, v.extra)
}

function fold(sources: Source[]): { v: Values; guessed: boolean } {
  const v = emptyValues()
  const state = { guessed: true }
  for (const s of sources) absorb(v, s, state)
  return { v, guessed: state.guessed }
}

export const combine = (sources: Source[]): Values => fold([...sources].sort(order)).v

export interface Change {
  added: number[]
  changed: number[]
  /** per line: which customer it went into, and whether it made them */
  lines: Map<number, { id: number; made: boolean }>
  /** what the changed customers looked like before, and after */
  diffs: { id: number; before: Values; after: Values }[]
}

export class Book {
  customers = new Map<number, Customer>()
  nextId = 1
  private byEmail = new Map<string, Set<number>>()
  private byPhone = new Map<string, Set<number>>()

  constructor(saved?: { nextId: number; customers: Customer[] }) {
    if (!saved) return
    this.nextId = saved.nextId
    for (const c of saved.customers) {
      c.sources.sort(order)
      this.customers.set(c.id, c)
      this.index(c, true)
    }
  }

  save() {
    return { nextId: this.nextId, customers: [...this.customers.values()] }
  }

  private indexLine(id: number, v: Values, on: boolean) {
    if (!v.name) return
    const n = normName(v.name)
    for (const [map, key] of [
      [this.byEmail, v.email && `${n}\n${normEmail(v.email)}`],
      [this.byPhone, v.phone && `${n}\n${normPhone(v.phone)}`],
    ] as const) {
      if (!key) continue
      let set = map.get(key)
      if (on) {
        if (!set) map.set(key, (set = new Set()))
        set.add(id)
      } else set?.delete(id)
    }
  }

  private index(c: Customer, on: boolean) {
    for (const s of c.sources) this.indexLine(c.id, s.v, on)
  }

  private recount(c: Customer) {
    const { v, guessed } = fold(c.sources)
    c.v = v
    c.guessed = guessed
  }

  find(v: Values): Customer | undefined {
    if (!v.name) return
    const n = normName(v.name)
    // newest customer first: the same choice every time, however the index was built
    const get = (map: Map<string, Set<number>>, key: string) => [...(map.get(key) ?? [])].sort((a, b) => b - a).map((id) => this.customers.get(id)!)
    if (v.email) {
      const byEmail = get(this.byEmail, `${n}\n${normEmail(v.email)}`)
      if (byEmail.length) return byEmail[0]
      if (!v.phone) return
      // a line that brings an email to someone we only knew by phone
      return get(this.byPhone, `${n}\n${normPhone(v.phone)}`).find((c) => !c.v.email)
    }
    if (!v.phone) return
    const key = normPhone(v.phone)
    const all = get(this.byPhone, `${n}\n${key}`)
    if (all.length < 2) return all[0]
    return all.find((c) => c.sources.some((s) => !s.v.email && s.v.phone && normPhone(s.v.phone) === key)) ?? all[0]
  }

  /**
   * Put rows in. Rows must already be free of problems. `seq` numbers this bringing-in. `known` says which
   * customer a line of this very file went into before, so that answering a question differently the second
   * time can't make a second person.
   */
  add(rows: Row[], imp: string, seq: number, known?: Map<number, number>): Change {
    const before = new Map<number, string>()
    const added = new Set<number>()
    const lines: Change['lines'] = new Map()
    for (const row of [...rows].sort((a, b) => a.line - b.line)) {
      let c = this.find(row.values)
      if (!c && known?.has(row.line)) {
        const was = this.customers.get(known.get(row.line)!)
        if (was?.v.name && row.values.name && normName(was.v.name) === normName(row.values.name)) c = was
      }
      const made = !c
      if (!c) {
        c = { id: this.nextId++, sources: [], v: emptyValues(), guessed: true }
        this.customers.set(c.id, c)
        added.add(c.id)
      } else if (!before.has(c.id) && !added.has(c.id)) before.set(c.id, JSON.stringify(c.v))
      // within one file the lower line stays the right one, even if a line above it was only put right later
      let at = seq
      for (const s of c.sources) if (s.imp === imp && s.line > row.line && s.seq < at) at = s.seq
      const source: Source = { imp, seq: at, line: row.line, v: row.values, recased: row.notes.includes('name-recased') || undefined }
      const later = c.sources.findIndex((s) => order(s, source) > 0)
      if (later < 0) {
        c.sources.push(source)
        absorb(c.v, source, c)
      } else {
        c.sources.splice(later, 0, source)
        this.recount(c)
      }
      this.indexLine(c.id, row.values, true)
      lines.set(row.line, { id: c.id, made })
    }
    const diffs = [...before]
      .map(([id, was]) => ({ id, before: JSON.parse(was) as Values, after: this.customers.get(id)!.v }))
      .filter((d) => stable(d.after) !== stable(d.before))
    return { added: [...added], changed: diffs.map((d) => d.id), lines, diffs }
  }

  /** Forget the matching lines. Customers nobody speaks of any more are gone. */
  remove(match: (s: Source) => boolean): { removed: number[]; restored: number[] } {
    const removed: number[] = []
    const restored: number[] = []
    for (const c of [...this.customers.values()]) {
      if (!c.sources.some(match)) continue
      this.index(c, false)
      c.sources = c.sources.filter((s) => !match(s))
      if (!c.sources.length) {
        this.customers.delete(c.id)
        removed.push(c.id)
        continue
      }
      const was = stable(c.v)
      this.recount(c)
      this.index(c, true)
      if (stable(c.v) !== was) restored.push(c.id)
    }
    return { removed, restored }
  }

  /** What would happen, without it happening. */
  dryRun(rows: Row[], imp: string, seq: number, known?: Map<number, number>): Change {
    const next = this.nextId
    const change = this.add(rows, imp, seq, known)
    const lines = new Set(rows.map((r) => r.line))
    this.remove((s) => s.imp === imp && lines.has(s.line))
    this.nextId = next
    return change
  }

  /**
   * Is this customer gone once the import is taken back? Yes if only that import spoke of them, or if it
   * brought them in and everything said since only repeated it: a second copy of a list keeps nobody alive.
   */
  private goesWith(c: Customer, imp: string): boolean {
    const mine = c.sources.filter((s) => s.imp === imp)
    if (mine.length === c.sources.length) return true
    return c.sources[0].imp === imp && stable(combine(mine)) === stable(c.v)
  }

  /** Take one import back whole. `dropped` are the lines of other imports that went with their customer. */
  takeBack(imp: string): { removed: number[]; restored: number[]; dropped: Source[] } {
    const gone = [...this.customers.values()].filter((c) => c.sources.some((s) => s.imp === imp) && this.goesWith(c, imp))
    const dropped: Source[] = []
    for (const c of gone) {
      this.index(c, false)
      this.customers.delete(c.id)
      dropped.push(...c.sources.filter((s) => s.imp !== imp))
    }
    const rest = this.remove((s) => s.imp === imp)
    return { removed: [...gone.map((c) => c.id), ...rest.removed], restored: rest.restored, dropped }
  }

  /** What taking the import back would do, without doing it. */
  wouldTakeBack(imp: string): { removed: number; restored: number; kept: number } {
    const out = { removed: 0, restored: 0, kept: 0 }
    for (const c of this.customers.values()) {
      if (!c.sources.some((s) => s.imp === imp)) continue
      if (this.goesWith(c, imp)) out.removed++
      else if (stable(combine(c.sources.filter((s) => s.imp !== imp))) !== stable(c.v)) out.restored++
      else out.kept++
    }
    return out
  }

  list() {
    return [...this.customers.values()].map((c) => ({ id: c.id, ...c.v }))
  }
}

function stable(v: Values): string {
  const extra = Object.keys(v.extra).sort().map((k) => [k, v.extra[k]])
  return JSON.stringify([...CUSTOMER_FIELDS.map((f) => v[f]), extra])
}
