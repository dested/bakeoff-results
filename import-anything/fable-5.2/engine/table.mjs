// Text in, records out. Every record remembers the line of the file it starts on.

const DELIMS = [',', ';', '\t', '|', '^', '~', '\u0001', ':'];

// A forgiving reader: quotes only mean something where a quote can mean something.
export function splitRecords(text, d, quote = '"') {
  const recs = []; const n = text.length;
  let i = 0, line = 1;
  let cells = [], start = 1, rawStart = 0;
  const end = stop => { recs.push({ line: start, cells, raw: text.slice(rawStart, stop) }); cells = []; };
  const newline = () => { if (text[i] === '\r' && text[i + 1] === '\n') i += 2; else i++; line++; };
  while (i < n) {
    start = line; rawStart = i;
    for (;;) { // one cell after another
      let v = '', j = i;
      while (d !== ' ' && text[j] === ' ') j++;
      let quoted = null;
      if (quote && text[j] === quote) quoted = readQuoted(text, j, d, quote);
      if (quoted) { v = quoted.value; i = quoted.next; line += quoted.lines; }
      else {
        let k = i;
        while (k < n && text[k] !== d && text[k] !== '\n' && text[k] !== '\r') k++;
        v = text.slice(i, k); i = k;
      }
      cells.push(v);
      if (i >= n) { end(i); break; }
      if (text[i] === d) { i++; if (i >= n) { cells.push(''); end(i); break; } continue; }
      end(i); newline(); break;
    }
  }
  return recs;
}

function readQuoted(text, j, d, q) {
  let i = j + 1, lines = 0, v = ''; const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === q) {
      if (text[i + 1] === q) {
        // "" is one quote mark, unless the cell is simply empty
        v += q; i += 2; continue;
      }
      let k = i + 1; while (d !== ' ' && text[k] === ' ') k++;
      if (k >= n || text[k] === d || text[k] === '\n' || text[k] === '\r') return { value: v, next: k, lines };
      // A quote in the middle. If the cell still closes properly on this line, it is just a quote mark.
      let m = i + 1, closes = false;
      while (m < n && text[m] !== '\n' && text[m] !== '\r') { if (text[m] === q && (text[m + 1] === d || text[m + 1] === '\n' || text[m + 1] === '\r' || m + 1 >= n)) { closes = true; break; } if (text[m] === d && text[m + 1] === q) break; m++; }
      if (!closes) return null;
      v += q; i++; continue;
    }
    if (c === '\r' || c === '\n') {
      lines++; if (lines > 12) return null; // a quote that never closes must not swallow the file
      v += '\n'; i += c === '\r' && text[i + 1] === '\n' ? 2 : 1; continue;
    }
    v += c; i++;
  }
  return null;
}

const blank = r => r.cells.every(c => /^[\s+|=_*~-]*$/.test(c)); // empty, or a line ruled across the page

export function widthOf(recs) {
  const m = new Map();
  for (const r of recs) if (!blank(r)) m.set(r.cells.length, (m.get(r.cells.length) || 0) + 1);
  let w = 1, c = 0, total = 0;
  for (const [k, v] of m) { total += v; if (v > c || (v === c && k > w)) { w = k; c = v; } }
  return { width: w, share: total ? c / total : 0, total };
}

// ="03811" is how some programs stop a spreadsheet from eating a number.
// Websites write Cutter&#039;s Bend and Zo&euml;.
const MARKS = { acute: '\u0301', grave: '\u0300', uml: '\u0308', circ: '\u0302', tilde: '\u0303', cedil: '\u0327', caron: '\u030c', ring: '\u030a' };
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aelig: 'æ', AElig: 'Æ', oslash: 'ø', Oslash: 'Ø', oelig: 'œ', OElig: 'Œ', szlig: 'ß', eth: 'ð', ETH: 'Ð', thorn: 'þ', THORN: 'Þ', lstrok: 'ł', Lstrok: 'Ł', euro: '€', pound: '£', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', deg: '°', middot: '·', frac12: '½' };
const ENTITY = /&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8}\d{0,2});/gi;
export const entities = s => { for (let k = 0; k < 3 && s.includes('&') && s.search(ENTITY) >= 0; k++) s = s.replace(ENTITY, (all, e) => {
  if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : all; }
  if (NAMED[e]) return NAMED[e]; const m = /^([a-z])(acute|grave|uml|circ|tilde|cedil|caron|ring)$/i.exec(e); return m ? (m[1] + MARKS[m[2].toLowerCase()]).normalize('NFC') : all; }); return s; };
const unwrap = c => {
  if (c.includes('&') && c.includes(';')) c = entities(c);
  const t = c.trim(); let m;
  if (t[0] === '=') { if ((m = /^="([^]*)"$/.exec(t))) return m[1].replace(/""/g, '"'); if ((m = /^=HYPERLINK\(\s*"[^"]*"\s*[,;]\s*"([^"]*)"\s*\)$/i.exec(t))) return m[1]; }
  if (/^\d.*\S {2,}\S.* {2,}\S/.test(t) && !/[\n,]/.test(t)) return t.replace(/ {2,}/g, ', '); // an address with its parts held apart by spaces
  return t[0] === "'" && /^'[\d+(]/.test(t) && !t.endsWith("'") ? t.slice(1) : c;
};
export function parseTable(text) { const t = /<t[rd]\b/i.test(text.slice(0, 20000)) ? fromHtml(text) : readTable(text); for (const r of t.records) r.cells = r.cells.map(unwrap); return t; }

// Some programs save a web page and call it .xls.
function fromHtml(text) {
  const un = s => s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').trim();
  const records = [];
  for (const m of text.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tr>|<\/table>|$)/gi)) { const cells = [...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<t[dh]\b|<\/t[dh]>|$)/gi)].map(c => un(c[1])); if (cells.length) records.push({ line: records.length + 1, cells, raw: cells.join('\t') }); }
  return { records, delimiter: 'web page', skipped: 0 };
}

function readTable(text) {
  let skipped = 0, forced = null, quote = '"';
  const sep = /^\s*"?sep=(.)"?[^\r\n]{0,20}(\r\n|\n|\r)/i.exec(text);
  if (sep) { forced = sep[1]; text = text.slice(sep[0].length); skipped = 1; }
  const tryAll = (txt, q) => {
    let best = null;
    const head = txt.length > 400000 ? txt.slice(0, 400000) : txt;
    for (const d of DELIMS) {
      if (!head.includes(d)) continue;
      const recs = splitRecords(head, d, q), { width, share } = widthOf(recs);
      if (width < 2) continue;
      // many columns, the same number on every line; a real separator also yields cells that look like cells
      const body = recs.filter(r => r.cells.length === width).slice(0, 200);
      let typed = 0, cells = 0;
      for (const r of body) for (const c of r.cells) { const t = c.trim(); if (!t) continue; cells++; if (/^(\S+@\S+\.\S+|[\d+()./\s-]{7,20}|-?[\d.,]+|[\p{L}' .-]{2,40})$/u.test(t)) typed++; }
      const s = share * Math.log2(1 + width) * (0.4 + 0.6 * (cells ? typed / cells : 0)) * (d === ':' ? 0.5 : 1);
      if (!best || s > best.s) best = { d, s, width };
    }
    return best;
  };
  let best = forced && text.includes(forced) ? { d: forced } : tryAll(text, quote);
  // Some programs quote with the single mark.
  if ((text.match(/(^|[,;\t|])'[^'\r\n]*'(?=[,;\t|\r\n])/g) || []).length > text.length / 60) { quote = "'"; best = forced ? best : tryAll(text, quote) || best; }
  let recs = best ? splitRecords(text, best.d, quote) : null;

  // Every whole line wrapped in quotes once more: "a,""b"",c"
  const wrapped = splitRecords(text, '\u0000', '"');
  const solo = wrapped.filter(r => r.raw.trim().startsWith('"') && r.raw.trim().endsWith('"') && /""|[,;\t|]/.test(r.cells[0]));
  if (solo.length > wrapped.length * 0.8 && (!best || widthOf(recs).width < 3)) {
    const inner = wrapped.map(r => r.cells[0]).join('\n'), b = tryAll(inner, '"');
    if (b) { best = b; const lines = wrapped.map(r => r.line); recs = splitRecords(inner, b.d, '"'); recs.forEach((r) => { r.line = lines[r.line - 1] ?? r.line; }); }
  }
  // Columns lined up with spaces, the way old tills print them
  const fixed = fixedWidth(text);
  if (fixed && (!best || widthOf(recs).width < 4 || widthOf(recs).share < 0.5)) { recs = fixed; best = { d: 'spaces' }; }
  if (!recs) { recs = splitRecords(text, '\u0000', '"'); best = { d: 'none' }; }
  if (skipped) for (const r of recs) r.line += skipped;
  return { records: recs, delimiter: best.d, skipped };
}

function fixedWidth(text) {
  const lines = text.split(/\r\n|\n|\r/);
  if (text.includes('\t')) return null;
  const RULE = /^[\s+|=_*~-]+$/, segs = l => l.trim().split(/ {2,}/).length;
  // titles, rules and page lines say nothing about where the columns are
  const said = lines.filter(l => l.trim().length > 20 && !RULE.test(l) && !/\b(page|seite|pagina|side|sida|strona|blatt)\s*:?\s*\d+/i.test(l));
  const long = said.filter(l => segs(l) >= 3);
  if (long.length < 3 || long.length < said.length * 0.6) return null;
  const sample = long.slice(0, 800), max = Math.max(...sample.map(l => l.length));
  const used = new Array(max + 2).fill(0);
  for (const l of sample) for (let i = 0; i < l.length; i++) if (l[i] !== ' ') used[i]++;
  const gap = i => i < 0 || (used[i] || 0) <= sample.length * 0.015;
  const starts = []; for (let i = 0; i < max; i++) if (!gap(i) && gap(i - 1)) starts.push(i);
  // One empty place may be the space in a name, two in a row is a gutter. One is enough when a heading starts right there.
  const head = sample.find(l => !/\d/.test(l) && segs(l) >= 3) || '';
  const cols = starts.filter((s, k) => k === 0 || (gap(s - 1) && gap(s - 2)) || (head && head[s] && head[s] !== ' ' && (head[s - 1] || ' ') === ' ') || (!head && sample.length >= 40));
  if (cols.length < 3) return null;
  return lines.map((l, i) => ({ line: i + 1, raw: l, cells: RULE.test(l) && l.trim() ? [l.trim()] : cols.map((s, k) => l.slice(k ? s : 0, cols[k + 1] ?? l.length).trim()) }));
}
