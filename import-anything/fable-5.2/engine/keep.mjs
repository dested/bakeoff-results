// The book on disk: the files as they arrived, the columns, what was typed, and which rows are in.
// Reading it back goes through the same reader, so there is only one way a customer can come about.
import { Book } from './book.mjs';

export function save(book) {
  return JSON.stringify({
    foxglove: 1, nextId: book.nextId, nextImport: book.nextImport, seq: book.seq, ids: [...book.ids],
    imports: [...book.imports.values()].map(i => ({
      id: i.id, name: i.name, at: i.at, seq: i.seq, state: i.state, log: i.log, bytes: Buffer.from(i.bytes).toString('base64'), in: [...i.in], edits: [...i.edits], parked: [...i.parked],
      forced: [...(i.file.forced || [])], columns: i.file.columns.map(({ role, opts, forced, backup, touched, gaveWay, heading, called }) => ({ heading, called, role, opts, forced, backup, touched, gaveWay })),
    })),
  });
}
export function load(text) {
  const d = JSON.parse(text), b = new Book();
  for (const s of d.imports) {
    const i = b.add(new Uint8Array(Buffer.from(s.bytes, 'base64')), s.name, s.at);
    b.imports.delete(i.id); i.id = s.id; b.imports.set(s.id, i);
    s.columns.forEach((c, k) => Object.assign(i.file.columns[k], { backup: undefined, forced: undefined, touched: undefined }, c));
    if (s.forced.length) i.file.forced = new Map(s.forced);
    i.edits = new Map(s.edits); i.parked = new Set(s.parked || []); b.read(i); i.in = new Set(s.in); i.seq = s.seq; i.state = s.state; i.log = s.log;
  }
  b.ids = new Map(d.ids); b.nextId = d.nextId; b.nextImport = d.nextImport; b.seq = d.seq; b.touch();
  return b;
}
