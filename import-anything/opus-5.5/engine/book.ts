// The customer book. It keeps every row that ever went in, in order, and what the book
// says is worked out from those rows. Taking an import back means taking its rows out
// and working it out again, so nothing can be left behind.
import { phoneKey } from './read.ts'

export type Values = {
  name: string | null; email: string | null; phone: string | null
  street: string | null; city: string | null; postcode: string | null
  since: string | null; owesCents: number | null; mayEmail: boolean | null
  extra: Record<string, string | null>
}
export type Customer = { id: string } & Values
export type Entry = { imp: string; line: number; v: Values; cid: string; seq: number }
export type Field = Exclude<keyof Values, 'extra'>
export const FIELDS: Field[] = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail']

export const nameKey = (s: string | null) => (s ?? '').normalize('NFC').toLowerCase().replace(/ß/g, 'ss').replace(/[’‘`´]/g, "'").replace(/\s+/g, '')
export const emailKey = (s: string | null) => (s ?? '').toLowerCase().replace(/\s+/g, '')

type Src = { imp: string; line: number }
type Live = { c: Customer; src: Record<string, Src>; entries: Entry[]; born: number }

// SHOUTING or not: between two spellings of one name, keep the one a person would write.
const shouts = (s: string, email: boolean) => (email ? (s === s.toLowerCase() ? 0 : 1) : s.split(/[\s-]+/).filter((w) => w.length > 1 && w !== w.toLowerCase() && w === w.toUpperCase() && /\p{L}{2}/u.test(w)).length + (s === s.toLowerCase() ? 1 : 0))

const same = (a: Values, b: Values) =>
  a.email && b.email ? emailKey(a.email) === emailKey(b.email) : !!a.phone && !!b.phone && phoneKey(a.phone) === phoneKey(b.phone)

export class Book {
  private entries: Entry[] = []
  private live = new Map<string, Live>()
  private byName = new Map<string, string[]>()
  private nextId = 1
  private seq = 0

  get size() { return this.live.size }
  customers(): Customer[] { return [...this.live.values()].sort((a, b) => a.born - b.born).map((l) => l.c) }
  snapshot(): Map<string, string> { return new Map([...this.live].map(([id, l]) => [id, JSON.stringify(l.c)])) }
  get(id: string) { return this.live.get(id)?.c }

  /** A copy to try things out on. */
  copy(): Book {
    const b = new Book()
    b.entries = this.entries.map((e) => ({ ...e }))
    b.nextId = this.nextId
    b.seq = this.seq
    b.replay()
    return b
  }

  private setFields(l: Live, e: Entry) {
    const put = (slot: string, now: unknown, next: unknown, write: () => void) => {
      if (next === null || next === undefined) return
      const s = l.src[slot]
      // Within one file the row further down is right, even when an earlier row was put right later.
      const older = s && s.imp === e.imp && s.line > e.line
      if (now !== null && now !== undefined) {
        if (slot === 'name' || slot === 'email') {
          const k = slot === 'name' ? nameKey : emailKey
          if (k(now as string) === k(next as string)) {
            const a = shouts(now as string, slot === 'email'), b = shouts(next as string, slot === 'email')
            if (b > a || (b === a && older)) return
          } else if (older) return
        } else if (older) return
      }
      write()
      l.src[slot] = { imp: e.imp, line: e.line }
    }
    for (const f of FIELDS) put(f, l.c[f], e.v[f], () => { (l.c as Record<string, unknown>)[f] = e.v[f] })
    for (const [h, v] of Object.entries(e.v.extra)) {
      if (!(h in l.c.extra)) l.c.extra[h] = null
      put('x:' + h, l.c.extra[h], v, () => { l.c.extra[h] = v })
    }
  }

  private fresh(id: string, born: number): Live {
    return { c: { id, name: null, email: null, phone: null, street: null, city: null, postcode: null, since: null, owesCents: null, mayEmail: null, extra: {} }, src: {}, entries: [], born }
  }

  private apply(e: Entry): { id: string; joined: boolean } {
    const k = nameKey(e.v.name)
    let ids = (this.byName.get(k) ?? []).filter((id) => same(this.live.get(id)!.c, e.v))
    // Two people of one name who share a phone but have an email each stay two. A row without an email joins the later one.
    if (ids.length > 1 && new Set(ids.map((id) => emailKey(this.live.get(id)!.c.email)).filter(Boolean)).size > 1) ids = ids.slice(-1)
    let l: Live
    const joined = ids.length > 0
    if (!joined) {
      let id = e.cid
      if (!id || this.live.has(id)) id = `c${this.nextId++}`
      l = this.fresh(id, e.seq)
      this.live.set(id, l)
      this.byName.set(k, [...(this.byName.get(k) ?? []), id])
    } else if (ids.length === 1) l = this.live.get(ids[0])!
    else {
      // This row shows that two customers were one all along.
      const all = ids.map((id) => this.live.get(id)!).sort((a, b) => a.born - b.born)
      l = this.fresh(all[0].c.id, all[0].born)
      for (const old of all.flatMap((x) => x.entries).sort((a, b) => a.seq - b.seq)) { this.setFields(l, old); l.entries.push(old) }
      for (const x of all) this.live.delete(x.c.id)
      this.live.set(l.c.id, l)
      this.byName.set(k, [...(this.byName.get(k) ?? []).filter((id) => !ids.includes(id)), l.c.id])
    }
    this.setFields(l, e)
    l.entries.push(e)
    e.cid = e.cid || l.c.id
    return { id: l.c.id, joined }
  }

  private replay() {
    this.live.clear()
    this.byName.clear()
    for (const e of this.entries) this.apply(e)
  }

  /** Put rows in. Says what that did, row by row and in all. */
  add(imp: string, rows: { line: number; v: Values }[]) {
    const before = this.snapshot()
    const fate = new Map<number, { id: string; joined: boolean }>()
    for (const r of [...rows].sort((a, b) => a.line - b.line)) {
      const e: Entry = { imp, line: r.line, v: r.v, cid: '', seq: this.seq++ }
      this.entries.push(e)
      fate.set(r.line, this.apply(e))
    }
    return { ...this.compare(before), fate }
  }

  remove(imp: string) {
    const before = this.snapshot()
    this.entries = this.entries.filter((e) => e.imp !== imp)
    this.replay()
    const d = this.compare(before)
    return { removed: d.removed, restored: d.changed, kept: this.size }
  }

  private compare(before: Map<string, string>) {
    let added = 0, changed = 0, removed = 0
    const addedIds: string[] = [], changedIds: string[] = []
    const after = this.snapshot()
    for (const [id, s] of after) {
      const b = before.get(id)
      if (b === undefined) { added++; addedIds.push(id) } else if (b !== s) { changed++; changedIds.push(id) }
    }
    for (const id of before.keys()) if (!after.has(id)) removed++
    return { added, changed, removed, addedIds, changedIds }
  }
}
