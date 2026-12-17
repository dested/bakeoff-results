// The customer book.
//
// The book is never edited in place. It is the pile of rows that came in, in order, and a customer is
// what those rows say together. Taking an import back removes its rows and reads the pile again, so
// "as they were" is not a copy that could be wrong: it is the same sum without that file in it.
import { norm } from './words.mjs';
import { phoneKey, oneLine, splitTitle } from './values.mjs';
import { readFile, sortLines, makeReader, setColumn, resetColumns, FIELDS, FIELD_OF } from './reading.mjs';
import { groupProblems } from './problems.mjs';

const nameKey = s => splitTitle(oneLine(s)).name.toLowerCase().replace(/\s+/g, '');
const mailKey = s => oneLine(s).toLowerCase().replace(/\s+/g, '');
const telKey = s => phoneKey(s);
const err = (status, message) => Object.assign(new Error(message), { status });

// Fold a pile of rows into customers. `ids` remembers which customer each row became.
export function fold(pile, ids, mint) {
  const byMail = new Map(), byTel = new Map(), out = [];
  const add = (m, k, c) => { const l = m.get(k); if (!l) m.set(k, [c]); else if (!l.includes(c)) l.push(c); };
  const live = l => (l || []).map(c => { while (c.into) c = c.into; return c; }).filter((c, i, a) => a.indexOf(c) === i);
  for (const row of pile) {
    const n = nameKey(row.v.name), m = row.v.email ? mailKey(row.v.email) : null, t = row.v.phone ? telKey(row.v.phone) : null;
    let same = [];
    if (m) same.push(...live(byMail.get(n + '\u0001' + m)));
    if (t) {
      const near = live(byTel.get(n + '\u0001' + t)).filter(c => !same.includes(c));
      // the phone only counts when one of the two has no e-mail
      if (m) same.push(...near.filter(c => !c.mail)); else if (!same.length && near.length) same.push(near[0]);
    }
    let c;
    if (!same.length) { c = { rows: [], mail: null, order: out.length }; out.push(c); }
    else { same.sort((a, b) => a.order - b.order); c = same[0]; for (const o of same.slice(1)) { c.rows.push(...o.rows); o.into = c; o.rows = []; c.mail ||= o.mail; } if (same.length > 1) c.rows.sort((a, b) => a.seq - b.seq || a.line - b.line); }
    c.rows.push(row); if (m) c.mail = m;
    if (m) add(byMail, n + '\u0001' + m, c);
    if (t) add(byTel, n + '\u0001' + t, c);
  }
  const used = new Set(), list = [];
  for (const c of out) {
    if (c.into) continue;
    let id = null;
    for (const r of c.rows) { const k = ids.get(r.key); if (k && !used.has(k)) { id = k; break; } }
    const own = !!id; if (!id) id = mint();
    used.add(id);
    // A row remembers the first customer it was, also while it is joined to somebody else,
    // so that taking the joining row back gives both their own number again.
    for (const r of c.rows) if (!ids.has(r.key) || !own) ids.set(r.key, id);
    list.push({ id, rows: c.rows, ...together(c.rows) });
  }
  return list;
}

const sameValue = (f, a, b) => f === 'phone' ? phoneKey(a) === phoneKey(b) : typeof a === 'string' ? mailKey(a) === mailKey(b) : a === b;
const shouting = s => /\p{Lu}{2,}/u.test(s) && s.split(/[\s@-]+/).some(w => w.length > 2 && w === w.toUpperCase() && w !== w.toLowerCase());
// Where both say something, the row further down is right. Capitals aren't saying something.
function together(rows) {
  const v = {}; for (const f of FIELDS) v[f] = null; v.extra = {};
  for (const r of rows) {
    for (const f of FIELDS) {
      const x = r.v[f]; if (x === null || x === undefined) continue;
      if ((f === 'name' || f === 'email') && v[f] !== null && mailKey(v[f]) === mailKey(x)) { const plain = v[f] === v[f].toLowerCase(); if (f === 'email' ? plain || x !== x.toLowerCase() : shouting(x) || (!shouting(v[f]) && !plain)) continue; }
      v[f] = x;
    }
    for (const [k, x] of Object.entries(r.v.extra)) if (x !== null || !(k in v.extra)) v.extra[k] = x;
  }
  return v;
}

const shape = c => JSON.stringify([FIELDS.map(f => c[f]), Object.entries(c.extra).filter(([, x]) => x !== null).sort(([a], [b]) => a < b ? -1 : 1)]);
export const publicCustomer = c => { const o = { id: c.id }; for (const f of FIELDS) o[f] = c[f]; o.extra = c.extra; return o; };

export class Book {
  constructor() { this.imports = new Map(); this.ids = new Map(); this.nextId = 1; this.nextImport = 1; this.seq = 0; this.rev = 0; this.cache = null; }

  mint = () => `c${this.nextId++}`;
  pile(extra) {
    const p = [];
    for (const i of this.imports.values()) if (i.seq) for (const line of i.in) { const r = i.rows.get(line); p.push({ key: `${i.id}:${line}`, imp: i.id, line, seq: i.seq, v: r.v }); }
    if (extra) p.push(...extra);
    return p.sort((a, b) => a.seq - b.seq || a.line - b.line);
  }
  customers() {
    if (this.cache?.rev !== this.rev) this.cache = { rev: this.rev, list: fold(this.pile(), this.ids, this.mint) };
    return this.cache.list;
  }
  touch() { this.rev++; }

  // ---------- an import
  add(bytes, name, when = new Date().toISOString()) {
    const file = readFile(bytes, name);
    const i = { id: `i${this.nextImport++}`, name, at: when, file, bytes, edits: new Map(), in: new Set(), parked: new Set(), seq: 0, state: 'reading', log: [] };
    this.imports.set(i.id, i);
    this.read(i); this.touch();
    return i;
  }
  get(id) { const i = this.imports.get(id); if (!i) throw err(404, 'There is no such import.'); return i; }

  read(i) {
    i.file.claims = undefined;
    const { rows, aside } = sortLines(i.file), reader = makeReader(i.file);
    i.aside = aside; i.recs = new Map(rows.map(r => [r.line, r])); i.reader = reader;
    i.rows = new Map(rows.map(r => [r.line, reader(r, i.edits.get(r.line))]));
    for (const l of i.parked) if (!i.rows.has(l)) i.parked.delete(l);
    i.version = (i.version || 0) + 1; i.plan = null;
  }
  waitingRows(i) { return [...i.rows.values()].filter(r => r.problems.length); }

  edit(i, line, fields) {
    const rec = i.recs.get(line);
    if (!rec) throw err(404, `Line ${line} of this file has no customer on it.`);
    if (i.in.has(line)) throw err(409, `Line ${line} is already in the book. Take the import back first.`);
    const e = { ...i.edits.get(line) };
    let any = false;
    for (const [k0, val] of Object.entries(fields)) {
      const k = k0 === 'owes' ? 'owesCents' : k0;
      if (!FIELDS.includes(k)) throw err(400, `The book has no field called “${k0}”.`);
      any = true;
      if (val === undefined) delete e[k]; else e[k] = val === null ? '' : typeof val === 'boolean' ? (val ? 'yes' : 'no') : String(val);
    }
    if (!any) throw err(400, 'Nothing was typed.');
    const row = i.reader(rec, e);
    // what can't be read isn't kept: the row goes on saying what the file says
    const typed = row.problems.find(p => p.typed && Object.keys(fields).some(k => p.field === (k === 'owes' ? 'owesCents' : k)));
    if (typed) return { ...row, problems: [typed, ...row.problems.filter(p => p !== typed)] };
    i.edits.set(line, e); i.rows.set(line, row); i.parked.delete(line);
    i.version++; i.plan = null;
    return row;
  }
  // Typed the wrong number? Back to what the file says, and out of the book if it was in.
  unedit(i, lines, field) {
    for (const line of lines) {
      if (!i.recs.has(line)) throw err(404, `Line ${line} of this file has no customer on it.`);
      const e = { ...i.edits.get(line) }; if (field) delete e[field];
      i.in.delete(line); if (field && Object.keys(e).length) i.edits.set(line, e); else i.edits.delete(line);
      i.rows.set(line, i.reader(i.recs.get(line), i.edits.get(line)));
    }
    i.version++; i.plan = null; this.touch();
  }
  // "Leave this person out": still not in the book, and no longer asking for attention.
  park(i, line, yes) { if (!i.rows.has(line)) throw err(404, 'No such row.'); if (yes) i.parked.add(line); else i.parked.delete(line); i.version++; i.plan = null; }
  // The same file again: what was typed and chosen the first time still holds.
  reuse(i) {
    const twin = [...this.imports.values()].filter(o => o !== i && o.file.hash === i.file.hash && (o.edits.size || o.file.columns.some(c => c.touched) || o.parked.size)).pop();
    if (!twin || i.in.size) return 0;
    i.file.columns = twin.file.columns.map(c => ({ ...c, opts: { ...c.opts } })); i.file.forced = new Map(twin.file.forced || []);
    i.edits = new Map(twin.edits); i.parked = new Set(twin.parked); this.read(i);
    return i.reused = twin.edits.size + twin.parked.size + (i.file.columns.some(c => c.touched) ? 1 : 0);
  }
  // As if nothing had ever been typed or chosen for this file.
  afresh(i) { if (i.in.size) throw err(409, 'These customers are in the book. Take the list back first.'); i.edits.clear(); i.parked.clear(); i.file.forced = undefined; resetColumns(i.file); i.reused = 0; this.read(i); }
  label(i, index, label) {
    if (i.in.size) throw err(409, 'These customers are already in the book. Take the list back first.');
    const c = i.file.columns[index], t = oneLine(label).slice(0, 60); if (!c) throw err(404, 'The file has no such column.'); if (!t) throw err(400, 'Type a name for it.');
    if (i.file.columns.some(o => o !== c && o.heading === t)) throw err(409, `There is already something called “${t}”.`);
    c.heading = t; c.called = true; this.read(i);
  }

  column(i, index, role, opts) {
    if (i.in.size) throw err(409, 'These customers are already in the book. Take the import back first, then change the column.');
    const moved = role === null ? resetColumns(i.file) : setColumn(i.file, index, role, opts); this.read(i); return moved || [];
  }
  isCustomer(i, line, yes) {
    if (i.in.has(line)) throw err(409, 'Already in the book.');
    (i.file.forced ||= new Map()).set(line, yes); this.read(i);
  }

  // What would happen if the good rows went in now. Worked out by doing it, on the side.
  foresee(i) {
    if (i.plan && i.plan.rev === this.rev && i.plan.version === i.version) return i.plan;
    const before = this.customers(), was = new Map(before.map(c => [c.id, shape(c)]));
    const ready = [], waiting = [];
    for (const r of i.rows.values()) if (r.problems.length) waiting.push(r.line); else if (!i.in.has(r.line)) ready.push(r.line);
    const seq = i.seq || this.seq + 1;
    const ids = new Map(this.ids); let k = 0;
    const after = fold(this.pile(ready.map(line => ({ key: `${i.id}:${line}`, imp: i.id, line, seq, v: i.rows.get(line).v }))), ids, () => `new${++k}`);
    const out = new Map(); let added = 0, changed = 0, same = 0, newRows = 0, joinedFile = 0, joinedBook = 0;
    const changes = [], clashes = []; let people = 0, peopleIn = 0, lost = 0;
    for (const c of after) {
      const mine = c.rows.filter(r => r.imp === i.id); if (!mine.length) continue;
      const others = c.rows[0].imp !== i.id, fresh = mine.filter(r => !i.in.has(r.line));
      mine.forEach((r, n) => { const what = others ? 'book' : n === 0 ? 'new' : 'file'; out.set(r.line, { what, id: c.id, with: what === 'file' ? mine[0].line : null }); if (what === 'new') newRows++; else if (what === 'file') joinedFile++; else joinedBook++; });
      people++; if (mine.some(r => i.in.has(r.line))) peopleIn++;
      // the same person twice in one file, and the two rows don't agree: say so, the lower one counts
      if (mine.length > 1) {
        const sum = mine.reduce((a, r) => a + (r.v.owesCents || 0), 0), kept = [...mine].reverse().find(r => r.v.owesCents !== null); lost += sum - (kept?.v.owesCents || 0);
        const diff = FIELDS.filter(f => f !== 'name' && f !== 'email').map(f => { const said = mine.map(r => r.v[f]).filter(x => x !== null && x !== ''), to = said[said.length - 1], was = said.filter((x, k) => !sameValue(f, x, to) && said.findIndex(y => sameValue(f, x, y)) === k); return was.length && { field: f, was, to }; }).filter(Boolean);
        if (diff.length) clashes.push({ name: c.name, lines: mine.map(r => r.line), fields: diff });
      }
      if (!fresh.length) continue;
      const old = was.get(c.id);
      if (old === undefined) added++;
      else if (old !== shape(c)) { changed++; changes.push(c.id); } else same++;
    }
    return i.plan = { rev: this.rev, version: i.version, ready, waiting, out, added, changed, same, newRows, joinedFile, joinedBook, changes, clashes, people, peopleIn, lost, after };
  }

  commit(i) {
    const p = this.foresee(i);
    if (p.ready.length) {
      if (!i.seq) i.seq = ++this.seq;
      for (const line of p.ready) i.in.add(line);
      this.touch(); this.customers();
      i.log.push({ at: new Date().toISOString(), did: 'in', rows: p.ready.length, added: p.added, changed: p.changed });
    }
    i.state = 'in';
    return { added: p.added, changed: p.changed, waiting: p.waiting.length };
  }
  undo(i) {
    const had = i.in.size, all = this.customers(), before = new Map(all.map(c => [c.id, shape(c)])), mine = all.filter(c => c.rows.some(r => r.imp === i.id)).map(c => c.id);
    i.in.clear(); i.seq = 0; this.touch(); i.plan = null;
    let gone = 0, restored = 0; const now = new Map(this.customers().map(c => [c.id, shape(c)]));
    for (const [id, s] of before) if (!now.has(id)) gone++; else if (now.get(id) !== s) restored++;
    if (had) { i.state = 'undone'; i.log.push({ at: new Date().toISOString(), did: 'out', gone, restored, stay: mine.filter(id => now.has(id)).length }); }
    return { gone, restored, stay: mine.filter(id => now.has(id)).length, customers: now.size };
  }
  forget(i) { if (i.in.size) throw err(409, 'These customers are in the book.'); this.imports.delete(i.id); }

  // ---------- what the API and the page ask for
  summary(i) {
    const w = this.waitingRows(i);
    return {
      id: i.id, rows: i.rows.size,
      columns: i.file.columns.map(c => ({ heading: c.heading, field: FIELD_OF[c.role] })),
      waiting: w.map(r => ({ line: r.line, field: r.problems[0].field, reason: r.problems[0].reason, ...(r.problems.length > 1 ? { also: r.problems.slice(1).map(p => ({ field: p.field, reason: p.reason })) } : {}) })),
    };
  }
  groups(i) { return groupProblems(i); }
}
