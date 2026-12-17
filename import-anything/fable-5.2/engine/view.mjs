// What the page shows: the same import, said in words and numbers a shopkeeper can hold against the file.
import { FIELDS, FIELD_OF } from './reading.mjs';
import { SCI, oneLine, clean, sayDate, isNothing, dateParts } from './values.mjs';
import { norm } from './words.mjs';

export function currencyOf(file) {
  const c = file.columns.find(c => c.role === 'owes' || c.role === 'credit');
  const text = c ? file.profiles[c.index].values.slice(0, 400).join(' ') + ' ' + c.heading : '';
  const comma = c?.opts.decimal === ',';
  for (const [r, s, after] of [[/\$/, '$'], [/€|\beur/i, '€'], [/£|\bgbp/i, '£'], [/zł|\bpln/i, ' zł', 1], [/kč|\bczk/i, ' Kč', 1], [/\bchf|\bfr\./i, 'CHF '], [/\bkr\b|\bdkk|\bsek|\bnok/i, ' kr', 1]]) if (r.test(text)) return { sign: s, after: !!after, comma };
  if (file.columns.some(c => c.opts.tenDigits)) return { sign: '$', after: false };
  if (comma) return { sign: '€', after: false, comma };
  return { sign: '', after: false };
}

// The same three people on every card, so a name can be held against its own e-mail address.
// Chosen for what could have gone wrong: an accent, money the shop owes, a day and a month that could be swapped.
function witnesses(i) {
  const file = i.file, rows = file.sample.slice(0, 1500).filter(r => i.rows.has(r.line) && !i.rows.get(r.line).problems.length), full = r => r.cells.filter(c => c.trim()).length;
  const most = Math.max(0, ...rows.slice(0, 300).map(full)), good = rows.filter(r => full(r) >= most - 1), out = [];
  const add = f => { const r = good.find(x => !out.includes(x) && f(i.rows.get(x.line).v, x)) || (f.any && rows.find(x => !out.includes(x))); if (r && out.length < 3) out.push(r); };
  add(v => /[^\x00-\x7f’]/.test(v.name || '')); add(v => v.owesCents < 0); const any = () => true; any.any = true; add(any); add(any); add(any);
  return out.sort((a, b) => a.line - b.line);
}
const own = (file, c) => { const seen = new Set(), out = []; for (const r of file.sample) { const raw = clean(r.cells[c.index] ?? ''); if (!raw || isNothing(raw) || seen.has(raw.toLowerCase()) || SCI.test(raw)) continue; seen.add(raw.toLowerCase()); out.push({ r, raw }); if (out.length === 3) break; } return out; };

function say(field, v) { return v === null || v === undefined ? null : field === 'since' ? sayDate(v) : field === 'mayEmail' ? (v ? 'Yes' : 'No') : v; }

export function columnCards(i) {
  const file = i.file, same = witnesses(i);
  return file.columns.map(c => {
    let eyes = same.map(r => ({ r, raw: clean(r.cells[c.index] ?? '') })); if (!eyes.some(e => e.raw)) eyes = own(file, c);
    const samples = eyes.map(({ r, raw }) => {
      const row = i.reader(r);
      let read = null;
      if (!raw) return { raw: '', read: null, line: r.line };
      if (c.role === 'extra') read = null;
      else if (c.role === 'address') read = [row.v.street, row.v.city, row.v.postcode].filter(Boolean);
      else if (c.role === 'citypost') read = [row.v.city, row.v.postcode].filter(Boolean);
      else if (c.role === 'first' || c.role === 'last' || c.role === 'infix' || c.role === 'house' || c.role === 'street2') read = oneLine(raw);
      else if (c.role === 'credit') read = row.v.owesCents;
      else read = say(FIELD_OF[c.role], row.v[FIELD_OF[c.role]]);
      return { raw, read, line: r.line };
    });
    const p = file.profiles[c.index], o = c.opts; let note = '';
    const eg = samples.find(s => s.read && /^(\d{1,2})\D(?!\1\D)\d{1,2}\D/.test(s.raw) && s.raw.split(/\D/).slice(0, 2).every(x => +x <= 12)) || samples.find(s => s.read);
    if (c.role === 'since') {
      if (p.serial > 0.5) note = `A spreadsheet had turned the dates into numbers. ${eg ? `${eg.raw} is ${eg.read}.` : ''}`;
      else if (o.ambiguous && eg) note = `Written ${o.order === 'dmy' ? 'day first' : o.order === 'mdy' ? 'month first' : 'year first'}: ${eg.raw} is ${eg.read}.`;
    }
    if (c.role === 'postcode' && o.pad) note = 'A spreadsheet had dropped the 0 from the front. It’s back.';
    if (c.role === 'name' && o.lastFirst) note = 'Written last name first, so it’s turned round.';
    if (c.role === 'maynot') { const x = [...p.seen.keys()].find(k => k); note = x ? `This one says who does NOT want e-mail, so “${[...p.seen].sort((a, b) => b[1] - a[1])[0][0]}” means no.` : 'This one says who does not want e-mail.'; }
    if (c.note === 'swapped' && (c.role === 'first' || c.role === 'last')) note = 'The headings for first and last name are the wrong way round. The e-mail addresses show it, so we’ve swapped them.';
    if (c.role === 'address') note = 'Street, town and postcode were in one cell. They’ve come apart.';
    if (c.role === 'owes' && p.values.some(v => /^[-−(]|[-)]$|\bcr\b/i.test(v) && /\d/.test(v))) note = 'Where it says ' + (p.values.some(v => /\bcr\b/i.test(v)) ? 'CR' : p.values.some(v => /^\(/.test(v)) ? '( )' : 'minus') + ', you owe them.';
    if (c.role === 'extra') note = c.note === 'date' ? `A date, but not when they first came. Kept with each customer as “${c.heading}”.` : ['name', 'first', 'last'].includes(c.backup) ? `Used as the name where the first and last name are empty. Otherwise it’s kept as “${c.heading}”.` : ['street', 'city', 'postcode'].includes(c.backup) ? `A second address. Used when the first is empty, otherwise kept as “${c.heading}”.` : c.backup ? `A second ${c.backup === 'email' ? 'e-mail address' : 'phone number'}. Used when the first is empty, otherwise kept as “${c.heading}”.` : p.n ? `The book has no place for this, so it’s kept with each customer as “${c.heading}”.` : 'Empty all the way down.';
    return { index: c.index, heading: c.heading, named: c.named || !!c.called, called: !!c.called, role: c.role, order: o.order, sure: c.role !== 'since' || !o.ambiguous || o.sure, samples, note, filled: p.n, of: p.total, dates: p.date > 0.5 && file.sample.some(r => dateParts(r.cells[c.index])?.form === 'num'), lastFirst: !!o.lastFirst, touched: !!c.touched, backup: c.role === 'extra' ? c.backup || null : null };
  });
}

export function tallyOf(book, i) {
  const p = book.foresee(i), parked = [...i.parked].filter(l => i.rows.get(l)?.problems.length).length;
  return { tally: { new: p.newRows, joinedFile: p.joinedFile, joinedBook: p.joinedBook, waiting: p.waiting.length - parked, parked, in: i.in.size, ready: p.ready.length }, parked };
}

export function view(book, i) {
  const p = book.foresee(i), file = i.file;
  const rows = [...i.rows.values()];
  const parked = rows.filter(r => i.parked.has(r.line) && r.problems.length), raw = rows.map(r => r.v.owesCents).filter(x => x !== null);
  const claim = (file.claims || []).filter(c => c.count || c.cents !== undefined).pop() || null;
  const twin = [...book.imports.values()].filter(o => o !== i && o.file.hash === file.hash && o.in.size).pop();
  const byId = new Map(p.after.map(c => [c.id, c]));
  const was = new Map(book.customers().map(c => [c.id, c]));
  const changes = p.changes.slice(0, 200).map(id => {
    const a = was.get(id), b = byId.get(id), fields = FIELDS.filter(f => a[f] !== b[f]).map(f => ({ field: f, from: a[f], to: b[f] }));
    for (const k of Object.keys(b.extra)) if ((a.extra[k] ?? null) !== (b.extra[k] ?? null)) fields.push({ field: k, from: a.extra[k] ?? null, to: b.extra[k] });
    return { name: b.name, fields };
  });
  const mended = file.records.filter(r => r.mended && i.rows.has(r.line)).map(r => ({ line: r.line, how: r.mended }));
  return {
    id: i.id, name: i.name, at: i.at, state: i.state, rows: rows.length, lines: file.lines, currency: currencyOf(file), version: i.version,
    tally: tallyOf(book, i).tally, reused: i.reused || 0, seconds: file.seconds,
    fixed: [...i.edits].filter(([l]) => i.rows.has(l)).map(([line, e]) => { const r = i.rows.get(line); return { line, name: r.v.name, in: i.in.has(line), fields: Object.keys(e).map(f => ({ field: f, from: oneLine(r.raw[f] || ''), to: r.v[f] })) }; }).sort((a, b) => a.line - b.line).slice(0, 500),
    told: [...(i.file.forced || [])].filter(([l, yes]) => yes && i.rows.has(l)).map(([line]) => ({ line, label: i.recs.get(line).cells.map(oneLine).filter(Boolean).join(' · ').slice(0, 120) })),
    people: p.people + p.waiting.length, peopleIn: p.peopleIn, clashes: p.clashes.slice(0, 300), clashCount: p.clashes.length, parked: parked.map(r => ({ line: r.line, name: r.v.name, reason: r.problems[0].reason })),
    plan: { added: p.added, changed: p.changed, same: p.same },
    changes: i.state === 'in' && !p.ready.length ? [] : changes,
    columns: columnCards(i), groups: book.groups(i).map(g => ({ ...g, rows: g.rows.slice(0, 200), more: Math.max(0, g.rows.length - 200), count: g.rows.length })),
    aside: i.aside.filter(a => a.why !== 'blank').map(({ line, why, label }) => ({ line, why, label })), blanks: i.aside.filter(a => a.why === 'blank').length,
    claim: claim && { ...claim, ourCount: rows.length, ourCents: raw.reduce((a, b) => a + b, 0) },
    sums: { owed: raw.filter(x => x > 0).reduce((a, b) => a + b, 0), owedBy: raw.filter(x => x > 0).length, credit: -raw.filter(x => x < 0).reduce((a, b) => a + b, 0), creditBy: raw.filter(x => x < 0).length, net: raw.reduce((a, b) => a + b, 0), twice: p.lost, held: rows.filter(r => r.problems.length).reduce((a, r) => a + (r.v.owesCents || 0), 0), any: raw.length > 0 },
    twin: twin ? { id: twin.id, at: twin.at, name: twin.name } : null, log: i.log, mended, book: book.customers().length, bookAfter: p.after.length,
    file: { encoding: file.encoding, delimiter: file.delimiter, kind: file.kind, sheet: file.sheet, repaired: file.repaired },
  };
}

export function people(book, i, q) {
  const p = book.foresee(i), find = norm(q.get('q') || ''), digits = (q.get('q') || '').replace(/\D/g, ''), only = q.get('only') || '';
  const from = Math.max(0, Number(q.get('from')) || 0), n = Math.min(400, Number(q.get('n')) || 60);
  const out = []; let total = 0;
  for (const r of i.rows.values()) {
    const o = p.out.get(r.line), what = r.problems.length ? (i.parked.has(r.line) ? 'parked' : 'waiting') : o?.what || 'new';
    if (only && (only === 'joined' ? what !== 'file' && what !== 'book' : what !== only)) continue;
    if (find || digits) { const hay = norm([r.v.name, r.v.email, r.v.street, r.v.city, r.v.postcode, ...Object.values(r.v.extra)].filter(Boolean).join(' ')); if (!(find && hay.includes(find)) && !(digits.length >= 3 && (r.v.phone || '').replace(/\D/g, '').includes(digits))) continue; }
    if (total++ < from || out.length >= n) continue;
    out.push({ line: r.line, what, with: o?.with || null, in: i.in.has(r.line), v: r.v, raw: r.raw, problem: r.problems[0] ? { field: r.problems[0].field, reason: r.problems[0].reason, raw: r.problems[0].raw } : null, edited: i.edits.has(r.line) });
  }
  return { total, from, rows: out };
}
export { FIELDS };
