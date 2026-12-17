// One shop: its customer book and every file that was brought to it.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { Book, FIELDS, type Field, type Customer } from '../engine/book.ts'
import { Importer, PlainError, FIELD_OF, type Role, type Row } from '../engine/importer.ts'
import { jobs, likeIt } from '../engine/jobs.ts'
import { tidy, numericDate } from '../engine/read.ts'

type Op =
  | { op: 'bring'; name: string; at: string; file: string }
  | { op: 'type'; id: string; fixes: { line: number; typed: Record<string, unknown> }[] }
  | { op: 'untype'; id: string; line: number }
  | { op: 'skip'; id: string; line: number; skipped: boolean }
  | { op: 'column'; id: string; change: Record<string, unknown> }
  | { op: 'commit' | 'undo'; id: string; at: string }
  | { op: 'forget'; id: string }

export class Shop {
  book = new Book()
  imports = new Map<string, Importer>()
  private n = 0
  private keep?: string

  /** `keep` is a file to remember everything in, so that the book outlives the server. */
  constructor(keep?: string) {
    if (keep && existsSync(keep)) {
      for (const l of readFileSync(keep, 'utf8').split('\n')) {
        if (!l.trim()) continue
        const o = JSON.parse(l) as Op
        if (o.op === 'bring') this.bring(o.name, Buffer.from(o.file, 'base64'), o.at)
        else if (o.op === 'type') this.type(o.id, o.fixes)
        else if (o.op === 'untype') this.untype(o.id, o.line)
        else if (o.op === 'skip') this.skip(o.id, o.line, o.skipped)
        else if (o.op === 'column') this.column(o.id, o.change)
        else if (o.op === 'commit') this.commit(o.id, o.at)
        else if (o.op === 'undo') this.undo(o.id, o.at)
        else if (o.op === 'forget') this.forget(o.id)
      }
    }
    this.keep = keep
  }
  private note(o: Op) { if (this.keep) appendFileSync(this.keep, JSON.stringify(o) + '\n') }

  get(id: string): Importer {
    const i = this.imports.get(id)
    if (!i) throw new PlainError(404, 'There is no such import.')
    return i
  }
  bring(name: string, bytes: Buffer, at = new Date().toISOString()): string {
    const id = `i${++this.n}`
    const imp = new Importer(id, name, bytes, at)
    this.imports.set(id, imp)
    this.note({ op: 'bring', name, at, file: bytes.toString('base64') })
    return id
  }
  type(id: string, fixes: { line: number; typed: Record<string, unknown> }[]) {
    const i = this.get(id)
    for (const f of fixes) i.type(Number(f.line), f.typed)
    this.note({ op: 'type', id, fixes })
  }
  untype(id: string, line: number) { this.get(id).untype(line); this.note({ op: 'untype', id, line }) }
  skip(id: string, line: number, skipped: boolean) { this.get(id).skip(line, skipped); this.note({ op: 'skip', id, line, skipped }) }
  column(id: string, change: Record<string, unknown>) {
    const i = this.get(id)
    if (typeof change.flip === 'string') i.flip(change.flip as never)
    else {
      if (!(String(change.role) in FIELD_OF)) throw new PlainError(400, 'The book has no such column.')
      i.setColumn(Number(change.index), change.role as Role)
    }
    this.note({ op: 'column', id, change })
  }
  commit(id: string, at = new Date().toISOString()) {
    const c = this.get(id).commit(this.book, at)
    this.note({ op: 'commit', id, at })
    return { added: c.added, changed: c.changed, waiting: c.waiting }
  }
  undo(id: string, at = new Date().toISOString()) {
    const u = this.get(id).undo(this.book, at)
    this.note({ op: 'undo', id, at })
    return { removed: u.removed, restored: u.restored, customers: this.book.size }
  }
  /** Put a file aside that never went in. */
  forget(id: string) {
    const i = this.get(id)
    if (i.locked) throw new PlainError(409, 'This one is in the book. Take it back first.')
    this.imports.delete(id)
    this.note({ op: 'forget', id })
  }
  like(id: string, line: number, field: Field, raw: string, typed: string) { return likeIt(this.get(id), line, field, raw, typed) }

  rowState(id: string, line: number) {
    const r = this.get(id).row(line)!
    const p = r.problems[0]
    return { line, waiting: !!p, ...(p ? { field: p.field, reason: p.reason } : {}), row: r.values }
  }

  history() {
    return [...this.imports.values()].filter((i) => i.commits.length || i.undone).map((i) => ({
      id: i.id, name: i.name, at: i.commits[0]?.at ?? i.undone?.at, rows: i.rows.length, inBook: i.rows.filter((r) => r.inBook).length, money: i.moneyLook(),
      added: i.commits.reduce((n, c) => n + c.added, 0), changed: i.commits.reduce((n, c) => n + c.changed, 0), waiting: i.waiting().length, undone: i.undone,
    })).reverse()
  }

  // ------------------------------------------------------------ everything the page needs

  view(id: string) {
    const imp = this.get(id)
    const cols = imp.layout.columns
    const how = imp.layout.how

    // Try it on a copy of the book, so what it says will happen is what would.
    const ready = imp.ready()
    const trial = this.book.copy()
    const had = new Map(trial.customers().map((c) => [c.id, c]))
    const d = trial.add(imp.id, ready.map((r) => ({ line: r.line, v: r.values })))
    const first = new Map<string, number>()
    const joins = new Map<number, { line?: number; name?: string | null }>()
    for (const r of ready) {
      const f = d.fate.get(r.line)!
      if (!f.joined) first.set(f.id, r.line)
      else joins.set(r.line, first.has(f.id) ? { line: first.get(f.id) } : { name: had.get(f.id)?.name })
    }
    const joined = [...d.fate.values()].filter((f) => f.joined).length

    const twin = [...this.imports.values()].find((i) => i !== imp && i.hash === imp.hash && i.commits.length)
    const why: Record<string, { n: number; lines: { line: number; text: string }[] }> = {}
    for (const j of imp.layout.junk) {
      const w = (why[j.why] ??= { n: 0, lines: [] })
      w.n++
      w.lines.push({ line: j.line, text: j.text })
    }
    const rawOf = (r: Row) => {
      const out: Record<string, string> = {}
      for (const c of cols) {
        if (c.role === 'extra' || (c.role === 'email' && !r.problems.some((p) => p.field === 'email'))) continue
        const f = FIELD_OF[c.role]
        const t = tidy(r.cells[c.index])
        if (t) out[f] = out[f] ? `${out[f]} ${t}` : t
      }
      const v = r.values
      if (out.name === v.name || cols.some((c) => c.role === 'first' || c.role === 'last')) { if (!r.problems.some((p) => p.field === 'name')) delete out.name }
      for (const k of ['phone', 'postcode', 'street', 'city'] as const) if (out[k] === v[k]) delete out[k]
      return out
    }
    const inBook = imp.rows.filter((r) => r.inBook)
    const since = cols.find((c) => c.role === 'since')
    return {
      id: imp.id, name: imp.name, at: imp.at, locked: imp.locked, book: this.book.size,
      how: {
        written: imp.how, between: imp.delim, repaired: imp.repaired, lines: imp.lines, headed: imp.layout.headingLine !== null,
        order: how.order, serials: how.serials, lastFirst: how.lastFirst, negated: how.negated, invert: !!how.money.invert, pad: how.pad,
        numericDates: !!since && !how.serials && imp.rows.some((r) => { const n = numericDate(r.cells[since.index] ?? ''); return !!n && n.a.length <= 2 }),
        mended: imp.rows.filter((r) => r.mended).length,
      },
      columns: cols.map((c) => {
        const seen = new Set<string>()
        for (const r of imp.rows) { const t = tidy(r.cells[c.index]); if (t) seen.add(t); if (seen.size >= 5) break }
        return { index: c.index, heading: c.heading, named: c.named, role: c.role, key: c.key, empty: !!c.empty, moved: imp.moved.includes(c.index), samples: [...seen] }
      }),
      rows: imp.rows.map((r) => ({
        line: r.line, v: r.values, raw: rawOf(r), state: r.inBook ? 'in' : r.skipped ? 'out' : r.problems.length ? 'waiting' : 'ready',
        bad: r.problems.map((p) => p.field), typed: Object.keys(r.typed), joins: joins.get(r.line) ?? (r.inBook ? imp.fate.get(r.line) : undefined), mended: r.mended,
      })),
      jobs: jobs(imp),
      skipped: imp.rows.filter((r) => r.skipped).map((r) => ({ line: r.line, name: r.values.name })),
      plan: { rows: imp.rows.length, ready: ready.length, added: d.added, changed: d.changed, joined, joinedFile: [...joins.values()].filter((j) => j.line).length, joinedBook: [...joins.values()].filter((j) => !j.line).length, waiting: imp.waiting().length, skipped: imp.rows.filter((r) => r.skipped).length, inBook: inBook.length, bookAfter: trial.size },
      done: { commits: imp.commits, added: imp.commits.reduce((n, c) => n + c.added, 0), changed: imp.commits.reduce((n, c) => n + c.changed, 0), joined: inBook.length - imp.commits.reduce((n, c) => n + c.added, 0), undone: imp.undone },
      money: imp.moneyLook(),
      junk: why,
      claims: imp.claims(),
      owed: imp.owed(),
      twin: twin ? { id: twin.id, name: twin.name, at: twin.commits[0].at } : null,
    }
  }
}
export type View = ReturnType<Shop['view']>
export type { Customer }
export { FIELDS }
