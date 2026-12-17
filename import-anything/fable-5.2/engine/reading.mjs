// One file, read. Holds the rows as they were written, what each column was taken for,
// and what was typed to put things right. Everything else is worked out from those three.
import { createHash } from 'node:crypto';
import { decode } from './decode.mjs';
import { parseTable, widthOf } from './table.mjs';
import { norm, FURNITURE, REPORT, SECTION, FIRSTS, headingRoles } from './words.mjs';
import { chooseColumns, fileHabits, findHeader, profile, dayOrder, FIELD_OF, ROLES } from './columns.mjs';
import * as V from './values.mjs';
import { readWorkbook } from './xlsx.mjs';

const filledOf = cells => cells.filter(c => c.trim()).length;
const lower = s => V.oneLine(s).toLowerCase();

// ---------- rows that came apart

function fitter(width, rows) {
  // What each place in a row usually looks like, so a row with one cell too many can be put back together.
  const shapes = [], words = [], totals = [];
  const shape = v => v.replace(/\p{Lu}+/gu, 'A').replace(/\p{Ll}+/gu, 'a').replace(/\d/g, '9').replace(/9{3,}/g, '9+').replace(/[aA]+/g, 'a');
  for (let c = 0; c < width; c++) {
    const s = new Map(), w = new Map(); let n = 0;
    for (const r of rows) { const v = V.oneLine(r.cells[c] ?? ''); n++; s.set(shape(v), (s.get(shape(v)) || 0) + 1); w.set(v.toLowerCase(), (w.get(v.toLowerCase()) || 0) + 1); }
    shapes.push(s); words.push(w); totals.push(Math.max(1, n));
  }
  const P = rows.length ? Array.from({ length: width }, (_, c) => profile(c, rows.slice(0, 1500))) : [];
  return cells => {
    let score = 0;
    for (let c = 0; c < width; c++) {
      const v = V.oneLine(cells[c] ?? ''), p = P[c];
      const seen = (shapes[c].get(shape(v)) || 0) / totals[c], again = (words[c].get(v.toLowerCase()) || 0) / totals[c];
      let s = Math.min(1, seen * 4) + Math.min(1, again * 12);
      if (!v) { score += Math.min(0.6, seen * 2); continue; }
      if (p) {
        if (p.mail > 0.6) s += /@/.test(v) ? 2 : -3;
        else if (p.phone > 0.6) s += V.phoneDigits(v).length >= 7 && !/\p{L}/u.test(v) ? 2 : -3;
        else if (p.date > 0.6) s += V.dateParts(v) ? 2 : -3;
        else if (p.money > 0.6) s += /^[\d.,\s'’]+$/.test(V.moneyShape(v)) && /[.,]\d\d\D*$/.test(v) ? 1.5 : /^[-–]$/.test(v) ? 0 : -3;
        else if (p.yn > 0.8 && p.distinct < 0.2) s += V.yesNo(v) !== undefined ? 1 : -2;
        else if (p.post > 0.9) s += V.looksPostcode(v) ? 2 : -2;
        else if (p.alpha > 0.95) s += /\d/.test(v) ? -2 : 0.3;
        else if (p.street > 0.8) s += /^\d/.test(v) || /\d/.test(v) ? 1 : -1;
      }
      score += s;
    }
    return score;
  };
}

function* foldings(n, width) { // every way to make `width` cells out of n neighbours
  const extra = n - width;
  const sizes = new Array(width).fill(1);
  function* go(c, left) {
    if (c === width - 1) { sizes[c] = 1 + left; yield sizes; sizes[c] = 1; return; }
    for (let k = 0; k <= left; k++) { sizes[c] = 1 + k; yield* go(c + 1, left - k); }
    sizes[c] = 1;
  }
  yield* go(0, extra);
}

function mend(recs, width, delim, firstData) {
  const good = recs.filter((r, i) => i >= firstData && r.cells.length === width && filledOf(r.cells) >= width * 0.4);
  if (good.length < 3 || width < 3) return { recs, mended: 0 };
  let fit = null, mended = 0;
  const score = cells => (fit ||= fitter(width, good.slice(0, 2500)))(cells);
  const out = [];
  const glue = delim === 'spaces' ? ' ' : delim;
  for (let i = 0; i < recs.length; i++) {
    const r = recs[i];
    let cells = r.cells;
    let spare = cells.length; while (spare > width && !cells[spare - 1].trim()) spare--;
    if (i < firstData) cells = cells.slice(0, spare);
    if (cells.length > width && cells.length - width > 4) cells = cells.slice(0, spare);
    if (cells.length > width && cells.length - width <= 4) {
      // either the file puts an empty cell too many at the end, or a separator inside a cell split it in two
      let best = spare === width ? { sc: score(cells.slice(0, width)) + 1, t: cells.slice(0, width), tail: true } : null;
      for (const sizes of foldings(cells.length, width)) {
        const t = []; let k = 0, natural = 0;
        for (const s of sizes) { const part = cells.slice(k, k + s), some = part.filter(x => x.trim()); t.push(some.length < part.length && some.length < 2 ? some.join('') : part.join(glue)); for (const x of part.slice(1)) if (/^\s/.test(x)) natural += 0.4; k += s; }
        const sc = score(t) + natural;
        if (!best || sc > best.sc) best = { sc, t };
      }
      if (best.tail) { out.push({ ...r, cells: best.t }); continue; }
      out.push({ ...r, cells: best.t, mended: 'split', was: cells.length }); mended++; continue;
    }
    if (i >= firstData && cells.length < width && cells.length > 1 && recs[i + 1] && recs[i + 1].cells.length > 1 && recs[i + 1].cells.length < width) {
      // a line break typed into a cell, with nothing around it to say so
      const next = recs[i + 1], joined = [...cells.slice(0, -1), `${cells[cells.length - 1]}\n${next.cells[0]}`, ...next.cells.slice(1)];
      if (joined.length === width) {
        const pad = c => [...c, ...new Array(width - c.length).fill('')];
        if (score(joined) > score(pad(cells)) + 0.5 && score(joined) > score(pad(next.cells)) + 0.5) { out.push({ ...r, cells: joined, mended: 'broken' }); mended++; i++; continue; }
      }
    }
    out.push(cells === r.cells ? r : { ...r, cells });
  }
  return { recs: out, mended };
}

// ---------- the file

export function readFile(bytes, name = 'customers.csv') {
  let table, encoding = '', repaired = 0, kind = 'text', sheet = null;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) { const wb = readWorkbook(bytes); table = { records: wb.records, delimiter: 'sheet', skipped: 0 }; kind = 'workbook'; sheet = wb.sheet; }
  else if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11) throw Object.assign(new Error('This is an old Excel file (.xls), and this page can’t open those. In Excel, choose “Save as” and pick “CSV” or “Excel workbook (.xlsx)”, then drop that one here.'), { status: 422 });
  else if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) throw Object.assign(new Error('This is a PDF, a picture of a list rather than the list. Look for “Export” or “Save as CSV” in your old program.'), { status: 422 });
  else { const d = decode(bytes); encoding = d.encoding; repaired = d.repaired; table = parseTable(d.text); }
  let recs = table.records.map(r => ({ line: r.line, cells: r.cells, raw: r.raw }));
  if (!recs.some(r => filledOf(r.cells))) throw Object.assign(new Error('There is nothing in this file.'), { status: 422 });

  // Two lists put under each other, each with its own headings in its own order: the second is laid out like the first.
  const parts = stacked(recs);
  const seconds = parts ? parts.slice(1).map(p => p.recs[p.head].line) : [];
  if (parts) recs = relay(parts, table.delimiter);

  let { width } = widthOf(recs);
  // a heading with more columns than the rows below it (the last cells left off) sets the width
  const head0 = findHeader(recs, width);
  if (head0 >= 0) { const hc = recs[head0].cells; let n = hc.length; while (n && !hc[n - 1].trim()) n--; if (n > width) width = n; else if (n < width && recs.slice(head0 + 1).every(r => r.cells.slice(n).every(c => !c.trim()))) width = Math.max(2, n); }
  const m = mend(recs, width, table.delimiter, head0 + 1);
  recs = m.recs;
  const headerAt = findHeader(recs, width);
  const headings = headerAt >= 0 ? Array.from({ length: width }, (_, c) => V.oneLine(recs[headerAt].cells[c] ?? '')) : null;
  for (const r of recs) if (r.cells.length < width) r.cells = [...r.cells, ...new Array(width - r.cells.length).fill('')];

  const file = {
    name, size: bytes.length, hash: createHash('sha256').update(bytes).digest('hex'), kind, sheet, encoding, repaired, delimiter: table.delimiter, skipped: table.skipped, width, headerAt, headings,
    labels: labelsOf(headings, width), records: recs, lines: recs.length ? recs[recs.length - 1].line : 0, mended: m.mended, seconds,
  };
  const same = headings && headings.map(lower).join('\u0001');
  file.isHeading = r => !!same && r.cells.slice(0, width).map(lower).join('\u0001') === same;
  const sample = recs.filter((r, i) => i > headerAt && !file.isHeading(r) && filledOf(r.cells) >= Math.max(2, Math.min(width * 0.4, 5)) && !isReport(r.cells, table.delimiter === 'spaces' ? r.raw : null));
  file.sample = sample.length ? sample : recs.slice(headerAt + 1);
  const { roles, notes, profiles } = chooseColumns(headings, file.sample, width);
  const { opts } = fileHabits(headings, file.sample, roles, profiles, table.delimiter);
  file.profiles = profiles;
  file.columns = roles.map((role, c) => ({ index: c, heading: file.labels[c], named: !!(headings && headings[c]), role, opts: opts[c], note: notes[c] || '' }));
  for (const c of file.columns) if (c.role === 'extra' && ['phone', 'email', 'name', 'first', 'last', 'street', 'city', 'postcode'].includes(c.note)) c.backup = c.note;
  file.first = file.columns.map(c => ({ ...c, opts: { ...c.opts } }));
  return file;
}

const HEADWORD = c => Math.max(0, ...Object.values(headingRoles(c)));
const roleOf = c => Object.entries(headingRoles(c)).sort((a, b) => b[1] - a[1])[0];
function stacked(recs) {
  const heads = [];
  recs.forEach((r, i) => {
    const f = r.cells.map(V.oneLine).filter(Boolean);
    if (f.length < 3 || f.some(c => /@|\d{3}/.test(c)) || f.filter(c => HEADWORD(c) >= 8).length < f.length * 0.6) return;
    heads.push({ i, key: r.cells.map(norm).join('|').replace(/\|+$/, '') });
  });
  if (heads.length < 2 || heads.every(h => h.key === heads[0].key)) return null;
  const cut = heads.filter((h, k) => k === 0 || h.key !== heads[k - 1].key);
  // both parts have to hold something, or it is only a heading in two lines
  if (cut.some((h, k) => (cut[k + 1]?.i ?? recs.length) - h.i < 3)) return null;
  return cut.map((h, k) => ({ head: h.i - (k ? h.i : 0), recs: recs.slice(k ? h.i : 0, cut[k + 1]?.i ?? recs.length) }));
}
function relay(parts, delimiter) {
  const tidy = parts.map(({ head, recs }) => { const n = recs[head].cells.length; let w = n; while (w && !recs[head].cells[w - 1].trim()) w--; const m = mend(recs, Math.max(w, Math.min(n, widthOf(recs).width)), delimiter, head + 1); return { head: m.recs[head].cells.map(V.oneLine), recs: m.recs, at: head }; });
  const cols = [...tidy[0].head];
  const maps = tidy.map(({ head }, k) => {
    if (!k) return head.map((_, c) => c);
    const taken = new Set(), map = head.map(() => -1), claim = (c, j) => { map[c] = j; taken.add(j); };
    head.forEach((h, c) => { const j = cols.findIndex((x, n) => !taken.has(n) && norm(x) === norm(h) && norm(h)); if (j >= 0) claim(c, j); });
    head.forEach((h, c) => { const r = roleOf(h); if (map[c] >= 0 || !r || r[1] < 8 || r[0] === 'id') return; const j = cols.findIndex((x, n) => { const q = roleOf(x); return !taken.has(n) && q && q[1] >= 8 && q[0] === r[0]; }); if (j >= 0) claim(c, j); });
    head.forEach((h, c) => { if (map[c] < 0) { cols.push(h); claim(c, cols.length - 1); } });
    return map;
  });
  return tidy.flatMap(({ recs, at }, k) => recs.map((r, n) => {
    if (!r.cells.some(c => c.trim())) return { ...r, cells: new Array(cols.length).fill('') };
    if (k && n === at) return { ...r, cells: [...cols] }; // the second heading now reads like the first
    if (r.cells.filter(c => c.trim()).length < 2) return { ...r, cells: [...r.cells, ...new Array(Math.max(0, cols.length - r.cells.length)).fill('')] };
    const out = new Array(cols.length).fill(''); r.cells.forEach((v, c) => { const j = maps[k][c] ?? -1; if (j >= 0) out[j] = v; else if (v.trim()) out.push(v); });
    if (!k && n === at) return { ...r, cells: [...cols] };
    return { ...r, cells: out };
  }));
}

function labelsOf(headings, width) {
  const seen = new Map();
  return Array.from({ length: width }, (_, c) => {
    let h = headings?.[c] || `Column ${c + 1}`;
    const n = (seen.get(h) || 0) + 1; seen.set(h, n);
    return n > 1 ? `${h} (${n})` : h;
  });
}

// a title or a page line of a print-out, cut up by columns it doesn't belong to
const pageLine = raw => /\b(page|seite|pagina|side|sida|strona|blatt|pag)\s*:?\s*\d+$/.test(norm(raw)) || /^run\b.{0,30}\d/.test(norm(raw)) || REPORT.test(norm(raw));
const isReport = (cells, raw) => { const f = cells.map(V.oneLine).filter(Boolean); if (raw && pageLine(raw)) return true; return f.some(c => REPORT.test(norm(c))) || (f.length <= 4 && FURNITURE.test(norm(f[0] || ''))); };

// The person says what a column really is. One move.
export function setColumn(file, index, role, opts = {}) {
  if (!ROLES.includes(role)) throw Object.assign(new Error('The book has no such place.'), { status: 400 });
  const col = file.columns[index];
  if (!col) throw Object.assign(new Error('The file has no such column.'), { status: 404 });
  const only = ['name', 'first', 'infix', 'last', 'email', 'phone', 'address', 'street', 'street2', 'city', 'postcode', 'citypost', 'since', 'owes', 'credit'];
  const clash = { name: ['name', 'first', 'infix', 'last'], first: ['name', 'first'], last: ['name', 'last'], address: ['address', 'street', 'house', 'street2', 'city', 'postcode', 'citypost'], street: ['street', 'address'], city: ['city', 'address', 'citypost'], postcode: ['postcode', 'address', 'citypost'], citypost: ['city', 'postcode', 'citypost', 'address'], may: ['may', 'maynot'], maynot: ['may', 'maynot'] };
  const was = col.role, moved = [];
  // a column that had to make way for this one gets its place back when this one lets go of it
  const back = role === was ? [] : file.columns.filter(c => c.gaveWay?.to === index && c.role === 'extra');
  for (const c of file.columns) if (c.index !== index && (clash[role] || (only.includes(role) ? [role] : [])).includes(c.role)) {
    // swapping two columns is one move, not two
    const simple = ['email', 'phone', 'street', 'city', 'postcode', 'since', 'owes', 'first', 'last'];
    const before = c.role; c.role = c.role === role && simple.includes(was) && simple.includes(role) ? was : 'extra';
    c.gaveWay = c.role === 'extra' ? { to: index, role: before, opts: c.forced } : undefined; c.touched = true; moved.push({ index: c.index, heading: c.heading, role: c.role });
  }
  col.role = role; col.touched = true; col.gaveWay = undefined;
  for (const c of back) { const r = c.gaveWay.role; if (!file.columns.some(o => o !== c && (clash[r] || (only.includes(r) ? [r] : [])).includes(o.role))) { c.role = r; c.forced = c.gaveWay.opts; moved.push({ index: c.index, heading: c.heading, role: r }); } c.gaveWay = undefined; }
  const { opts: habits } = fileHabits(file.headings, file.sample, file.columns.map(c => c.role), file.profiles, file.delimiter);
  for (const c of file.columns) c.opts = { ...habits[c.index], ...(c.index === index ? {} : c.forced || {}) };
  if (Object.keys(opts).length) { col.forced = opts; Object.assign(col.opts, opts); } else delete col.forced;
  for (const c of file.columns) c.backup = c.role === 'extra' ? c.backup : undefined;
  file.version = (file.version || 0) + 1;
  return moved;
}
// ...or back to how we read it to begin with.
export function resetColumns(file) { file.first.forEach((c, k) => { file.columns[k] = { ...c, opts: { ...c.opts } }; }); }

// ---------- which lines are customers

export function sortLines(file) {
  const at = r => file.columns.findIndex(c => c.role === r);
  const nameCols = file.columns.filter(c => ['name', 'first', 'infix', 'last'].includes(c.role)).map(c => c.index);
  const contactCols = file.columns.filter(c => ['email', 'phone'].includes(c.role) || c.backup === 'email' || c.backup === 'phone').map(c => c.index);
  const moneyCols = file.columns.filter(c => ['owes', 'credit'].includes(c.role) || file.profiles[c.index]?.money > 0.6).map(c => c.index);
  const cityCol = at('city');
  const firsts = new Set(), lasts = new Set(), common = new Map();
  for (const r of file.sample) {
    const n = nameCols.map(c => lower(r.cells[c])).join(' ').replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    if (n.length) { firsts.add(n[0]); lasts.add(n[n.length - 1]); }
    r.cells.forEach((v, c) => { if (!nameCols.includes(c)) { const k = lower(v); if (k) common.set(k, (common.get(k) || 0) + 1); } });
  }
  const contactish = v => /@/.test(v) || V.SCI.test(v) || V.phoneDigits(v).length >= 6 || V.sheetError(v);
  const rows = [], aside = [];
  for (let i = 0; i < file.records.length; i++) {
    const r = file.records[i];
    const cells = r.cells.map(V.oneLine), filled = cells.map((v, c) => [v, c]).filter(([v]) => v);
    const put = (why, label) => aside.push({ line: r.line, why, label: label ?? filled.map(([v]) => v).join(' · ').slice(0, 160), at: i });
    if (file.forced?.has(r.line)) { if (file.forced.get(r.line)) rows.push(r); else put('told', undefined); continue; }
    if (!filled.length) { put('blank', ''); continue; }
    if (i === file.headerAt) { put('heading'); continue; }
    if (i < file.headerAt) { put('title'); continue; }
    if (file.isHeading(r)) { put('heading-again'); continue; }
    if (filled.every(([v]) => /^[-=_*~.+|\s]+$/.test(v))) { if (filled.length > 1 || filled[0][0].length > 1) { put('rule'); continue; } }
    const name = nameCols.map(c => cells[c]).filter(Boolean).join(' ');
    const contact = contactCols.some(c => contactish(cells[c]));
    const words = filled.filter(([v]) => /\p{L}/u.test(v));
    const anyMail = filled.some(([v]) => /\S@\S/.test(v));
    if (file.delimiter === 'spaces' && !anyMail && pageLine(r.raw)) { put(/\bpage\b/.test(norm(r.raw)) ? 'page' : 'report', r.raw.trim().replace(/ {2,}/g, ' · ')); readClaim(file, r, [[r.raw, -1]], moneyCols); continue; }
    if (!contact && !anyMail) {
      const said = filled.map(([v]) => norm(v));
      const stranger = filled.length <= 3 && /^total\s+[a-z]+$/.test(norm(name)) && !/^total (due|owed|owing|balance|amount|customers|clients|records|members|accounts|outstanding|sales|all|general|geral|for|of)\b/.test(norm(name)) && !filled.some(([v, c]) => moneyCols.includes(c) || /^\d+$/.test(v)); // "Total stranger"
      if (!stranger && said.some(s => FURNITURE.test(s)) && filled.length <= Math.max(4, file.width * 0.5)) { put('total'); readClaim(file, r, filled, moneyCols); continue; }
      if (said.some(s => REPORT.test(s)) && filled.length <= 4) { put(said.some(s => /^(page|seite|pagina|side|sida|strona|strana|blatt|pag|pg)\b/.test(s)) ? 'page' : 'report'); readClaim(file, r, filled, moneyCols); continue; }
      if (!words.length) { if (filled.every(([v, c]) => moneyCols.includes(c) || /^[\d.,$€£\s()-]+$/.test(v)) && filled.length <= Math.max(2, file.width * 0.35)) { put('total'); readClaim(file, r, filled, moneyCols); continue; } }
      if (filled.length === 1 && file.width >= 3) {
        const [v, c] = filled[0], n = lower(v).replace(/,/g, ' ').split(/\s+/), k = norm(v);
        const person = nameCols.includes(c) && n.length >= 2 && n.length <= 4 && !/\d/.test(v) && !SECTION.test(k) && !common.has(lower(v)) && (FIRSTS.has(k.split(' ')[0]) || firsts.has(n[0]) || lasts.has(n[n.length - 1]) || lasts.has(n[0]) || firsts.has(n[n.length - 1]));
        const person1 = nameCols.length === 2 && false;
        if (!person && !person1) { put('section'); continue; }
      }
      if (filled.length === 2 && file.width >= 5 && SECTION.test(norm(name || filled[0][0])) && !cells.some((v, c) => c !== cityCol && file.columns[c].role === 'street' && v)) { put('section'); continue; }
      if (headingLike(filled, file)) { put('heading-again'); continue; }
    }
    rows.push(r);
  }
  return { rows, aside };
}
const headingLike = (filled, file) => filled.length >= 3 && filled.filter(([v]) => Math.max(0, ...Object.values(headingRoles(v))) >= 9).length >= filled.length * 0.7 && !filled.some(([v]) => /\d{3}/.test(v));

// "TOTAL  412 customers  30,991.56": the file's own count, to hold ours against.
function readClaim(file, r, filled, moneyCols) {
  const label = norm(filled.map(([v]) => v).join(' '));
  if (/\b(sub|zwischen|sous)/.test(label) || /subtot/.test(label)) return;
  const claim = { line: r.line };
  for (const [v] of filled) { const m = /(\d[\d.,]*)\s*(customers?|clients?|records?|members?|accounts?|rows?|entries|kunden|datens|eintr|client|clienti|klanten|kunder|klient|z[aá]kazn|guests?|readers?)/i.exec(v) || /(?:customers?|clients?|records?|members?|accounts?|kunden|clientes|clienti|klanten|kunder|klient\w*|anzahl|count)\D{0,12}(\d[\d.,]*)/i.exec(v); if (m) { const n = +m[1].replace(/[.,]/g, ''); if (n) claim.count = n; } }
  const owes = file.columns.find(c => c.role === 'owes');
  for (const [v, c] of filled) if (owes && (c === owes.index) && /\d/.test(v)) { const x = V.readMoney(v, owes.opts); if (!x.problem) claim.cents = x.value; }
  if (claim.count || claim.cents !== undefined) (file.claims ||= []).push(claim);
}

// ---------- one row, read

export const FIELDS = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail'];
export const FIELD_WORD = { name: 'name', email: 'e-mail', phone: 'phone', street: 'street', city: 'town', postcode: 'postcode', since: 'customer since', owesCents: 'what they owe', mayEmail: 'may we e-mail' };

export function makeReader(file) {
  const cols = {}; for (const c of file.columns) (cols[c.role] ||= []).push(c);
  const one = r => cols[r]?.[0];
  const domains = topDomains(file, one('email'));
  const ctx = {
    email: { domains }, phone: one('phone')?.opts || {}, since: one('since')?.opts || { order: 'mdy' }, owes: one('owes')?.opts || one('credit')?.opts || { decimal: '.' },
    may: { channels: !!one('may')?.opts.channels, dates: !!(one('may') || one('maynot'))?.opts.dates, inverted: !!(one('maynot')), map: (one('may') || one('maynot'))?.opts.map },
  };
  const extras = file.columns.filter(c => c.role === 'extra');

  return function readRow(r, edits) {
    const cell = c => c ? r.cells[c.index] ?? '' : '';
    const v = {}, raw = {}, problems = [], extra = {};
    const set = (field, res, rawText) => { raw[field] = V.clean(rawText); if (res.problem) { problems.push({ field, raw: V.oneLine(rawText), ...res.problem }); v[field] = null; } else v[field] = res.value ?? null; };
    for (const c of extras) { const t = V.clean(cell(c)); extra[c.heading] = t || null; }

    // another column of the same kind, for a row where the first one is empty. Used, it is no longer a note.
    const standIn = kind => { for (const c of extras) if (c.backup === kind) { const t = V.readName(cell(c)); if (t.value) { extra[c.heading] = null; return t.value; } } return null; };

    // name
    if (one('name')) {
      const c = one('name'), res = V.readName(cell(c));
      if (res.value && (c.opts.lastFirst === 'comma' || V.isFlipped(res.value))) res.value = V.flipComma(res.value);
      else if (res.value && c.opts.lastFirst === 'words') res.value = V.flipWords(res.value, (V.oneLine(cell(one('email'))).split('@')[0] || '').toLowerCase());
      if (!res.value && !res.problem) res.value = standIn('name');
      set('name', res, cell(c));
    } else {
      const f = V.readName(cell(one('first'))), l = V.readName(cell(one('last'))), mid = V.readName(cell(one('infix')));
      const rawText = [cell(one('first')), cell(one('infix')), cell(one('last'))].map(V.oneLine).filter(Boolean).join(' ');
      const p = f.problem || l.problem;
      const spareName = !p && !f.value && !l.value ? [standIn('first'), standIn('last')].filter(Boolean).join(' ') || standIn('name') : null;
      set('name', p ? { problem: p } : spareName ? { value: spareName } : { value: [f.value, f.value || l.value ? mid.value : null, l.value].filter(Boolean).join(' ') || null }, rawText);
    }
    // e-mail and phone, with the second column of either as a stand-in
    const spare = kind => extras.filter(c => c.backup === kind);
    const contact = (field, read, c, cx, kind) => {
      const res = read(cell(c), cx); set(field, res, cell(c));
      if (res.more?.length) extra[`${c.heading} (2)`] = res.more.join(', ');
      if (!v[field] && !res.problem) for (const s of spare(kind)) { const t = read(cell(s), cx); if (t.value) { v[field] = t.value; raw[field] = V.clean(cell(s)); extra[s.heading] = null; break; } }
    };
    contact('email', V.readEmail, one('email'), ctx.email, 'email');
    contact('phone', V.readPhone, one('phone'), ctx.phone, 'phone');

    // where they live
    if (one('address')) {
      const text = V.clean(cell(one('address')));
      const bad = text && !V.isNothing(text) ? V.readText(text).problem : null;
      if (bad) set('street', { problem: bad }, text);
      else {
        const a = text && !V.isNothing(text) ? V.splitAddress(text) : {};
        raw.street = text; v.street = a.street || null; v.city = a.city || null; v.postcode = a.postcode || null;
        if (a.region) extra.State ??= a.region; if (a.country) extra.Country ??= a.country;
      }
    } else {
      const s = V.readText(cell(one('street'))), s2 = V.readText(cell(one('street2'))), no = V.oneLine(cell(one('house')));
      if (no && s.value) s.value = one('house').index < one('street').index ? `${no} ${s.value}` : `${s.value} ${no}`; // the way round the file has them
      const p = s.problem || s2.problem;
      set('street', p ? { problem: p } : { value: [s.value, s2.value].filter(Boolean).join(', ') || null }, [cell(one('street')), cell(one('street2'))].filter(x => x.trim()).join(', '));
      if (one('citypost')) {
        const t = cell(one('citypost')), bad = V.readText(t).problem;
        if (bad) set('city', { problem: bad }, t); else { const a = V.readText(t).value ? V.splitCityPost(t) : {}; raw.city = V.clean(t); v.city = a.city || null; v.postcode = a.postcode || null; if (a.region) extra.State ??= a.region; }
      }
      if (one('city')) set('city', V.readText(cell(one('city'))), cell(one('city')));
      if (one('postcode')) set('postcode', postcode(cell(one('postcode')), one('postcode').opts), cell(one('postcode')));
    }
    if (!v.street && !v.city && !v.postcode && !problems.some(p => p.field === 'street' || p.field === 'city' || p.field === 'postcode')) for (const c of extras) if (['street', 'city', 'postcode'].includes(c.backup)) { const t = c.backup === 'postcode' ? postcode(cell(c), one('postcode')?.opts || {}) : V.readText(cell(c)); if (t.value && !v[c.backup]) { v[c.backup] = t.value; extra[c.heading] = null; } }
    if (one('since')) set('since', V.readDate(cell(one('since')), ctx.since), cell(one('since')));
    if (one('owes') || one('credit')) {
      const a = one('owes') ? V.readMoney(cell(one('owes')), one('owes').opts) : {}, b = one('credit') ? V.readMoney(cell(one('credit')), one('credit').opts) : {};
      const p = a.problem || b.problem, have = [a.value, b.value].some(x => x !== null && x !== undefined);
      set('owesCents', p ? { problem: p } : { value: have ? (a.value || 0) - Math.abs(b.value || 0) * (b.value < 0 ? -1 : 1) || 0 : null }, [cell(one('owes')), cell(one('credit'))].filter(x => x.trim()).join(' / '));
    }
    const my = one('may') || one('maynot');
    if (my) set('mayEmail', V.readMay(cell(my), ctx.may), cell(my));

    // what was typed on the page wins over what the file says
    if (edits) for (const [field, typed] of Object.entries(edits)) {
      for (let i = problems.length - 1; i >= 0; i--) if (problems[i].field === field) problems.splice(i, 1);
      if (field === 'street' && one('address') && !('city' in edits) && /[,\n]/.test(typed)) { const a = V.splitAddress(typed); if (a.city) { v.street = a.street || null; v.city = a.city; v.postcode = a.postcode || v.postcode; continue; } }
      const res = readTyped(field, typed, ctx);
      if (res.problem) { problems.push({ field, raw: V.oneLine(typed), typed: true, ...res.problem }); v[field] = null; } else v[field] = res.value ?? null;
    }
    for (const f of FIELDS) v[f] ??= null;
    const hasP = f => problems.some(p => p.field === f);
    if (!v.name && !hasP('name')) problems.push({ field: 'name', raw: '', kind: 'no-name', reason: 'There is no name in this row.' });
    if (!v.email && !v.phone && !hasP('email') && !hasP('phone')) problems.push({ field: 'email', raw: '', kind: 'no-contact', reason: 'No e-mail address and no phone number. One of the two is enough.' });
    problems.sort((a, b) => FIELDS.indexOf(a.field) - FIELDS.indexOf(b.field));
    return { line: r.line, v: { ...v, extra }, raw, problems };
  };
}

function postcode(text, opts) {
  const r = V.readText(text);
  if (r.value) {
    if (V.SCI.test(r.value)) return { problem: { kind: 'sheet-error', reason: `The spreadsheet turned this postcode into ${r.value}.` } };
    r.value = r.value.replace(/^(\d+)\.0+$/, '$1');
    if (opts.pad && /^\d{3,4}$/.test(r.value)) r.value = r.value.padStart(opts.pad, '0');
  }
  return r;
}

export function readTyped(field, typed, ctx) {
  const t = String(typed ?? '');
  switch (field) {
    case 'name': { const r = V.readName(t); if (r.value && /,/.test(r.value)) r.value = V.flipComma(r.value); return r; }
    case 'email': return V.readEmail(t, ctx.email);
    case 'phone': return V.readPhone(t, ctx.phone);
    case 'since': return V.readDate(t, { ...ctx.since, serial: false, typed: true });
    case 'owesCents': return V.readMoney(t, { ...ctx.owes, cents: false });
    case 'mayEmail': return V.readMay(t, {});
    default: return V.readText(t);
  }
}

function topDomains(file, col) {
  if (!col) return [];
  const m = new Map();
  for (const r of file.sample) { const v = V.oneLine(r.cells[col.index]); if (V.goodMail(v)) { const d = v.split('@')[1].toLowerCase(); m.set(d, (m.get(d) || 0) + 1); } }
  return [...m].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([d]) => d);
}
export { FIELD_OF, dayOrder };
