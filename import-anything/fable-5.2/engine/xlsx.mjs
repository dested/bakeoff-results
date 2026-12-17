// Enough of .xlsx to read the first sheet that holds a list. A workbook is a zip of XML.
import { inflateRawSync } from 'node:zlib';

const fail = m => { throw Object.assign(new Error(m), { status: 422 }); };
function unzip(buf) {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) fail('This file is damaged, so it can’t be opened.');
  const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16); const out = new Map();
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) break;
    const method = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), full = b.readUInt32LE(p + 24), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42);
    const name = b.toString('utf8', p + 46, p + 46 + nl);
    out.set(name, () => { const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), d = b.subarray(s, s + size); if (full > 120e6) fail('This workbook is too big.'); return (method ? inflateRawSync(d, { maxOutputLength: 120e6 }) : d).toString('utf8'); });
    p += 46 + nl + xl + cl;
  }
  return out;
}
const un = s => s.replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/_x000D_/g, '');
const attr = (t, a) => new RegExp(`(?:^|\\s)${a}="([^"]*)"`).exec(t)?.[1];
const texts = x => [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(m => un(m[1] || '')).join('');
const colOf = ref => { let n = 0; for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };

export function readWorkbook(bytes) {
  const z = unzip(bytes), get = n => z.get(n)?.() || '';
  if (!z.has('xl/workbook.xml')) fail('This is a zip file, not a customer list. Open it first, then drop the list that is inside.');
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => texts(m[1] || ''));
  const styles = get('xl/styles.xml'), custom = new Map([...styles.matchAll(/<numFmt\b([^>]*)\/?>/g)].map(m => [attr(m[1], 'numFmtId'), un(attr(m[1], 'formatCode') || '')]));
  const isDate = id => (+id >= 14 && +id <= 22) || (+id >= 27 && +id <= 36) || (+id >= 45 && +id <= 47) || /[ymd]{1,4}/i.test((custom.get(id) || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));
  const xfs = [...(/<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] || '').matchAll(/<xf\b([^>]*)>/g)].map(m => isDate(attr(m[1], 'numFmtId') || '0'));
  const base1904 = /date1904="(1|true)"/.test(get('xl/workbook.xml')) ? 1462 : 0;
  const rels = new Map([...get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*)\/?>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  let best = null;
  for (const m of get('xl/workbook.xml').matchAll(/<sheet\b([^>]*)\/?>/g)) {
    if (/hidden/i.test(attr(m[1], 'state') || '')) continue;
    const target = rels.get(attr(m[1], 'r:id')) || ''; const xml = get(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    const records = [];
    for (const row of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const c of row[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const i = colOf(attr(c[1], 'r') || ''), t = attr(c[1], 't'), v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(c[2] || '')?.[1];
        let s = t === 's' ? shared[+v] ?? '' : t === 'inlineStr' ? texts(c[2] || '') : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : un(v || '');
        if ((!t || t === 'n') && v !== undefined && v !== '') {
          const n = Number(v);
          if (xfs[+(attr(c[1], 's') || 0)] && n >= 1) s = new Date(Date.UTC(1899, 11, 30) + (Math.floor(n) + base1904) * 864e5).toISOString().slice(0, 10);
          else s = Number.isInteger(n) ? n.toFixed(0) : String(+n.toPrecision(15));
        }
        cells[i >= 0 ? i : cells.length] = s;
      }
      const line = +(attr(row[1], 'r') || records.length + 1);
      const full = Array.from(cells, x => x ?? '');
      records.push({ line, cells: full, raw: full.join('\t') });
    }
    const size = records.reduce((n, r) => n + r.cells.filter(Boolean).length, 0);
    if (!best || size > best.size) best = { size, records, sheet: un(attr(m[1], 'name') || '') };
  }
  if (!best || !best.size) fail('There is nothing in this workbook.');
  const w = Math.max(...best.records.map(r => r.cells.length)); for (const r of best.records) while (r.cells.length < w) r.cells.push('');
  return best;
}
