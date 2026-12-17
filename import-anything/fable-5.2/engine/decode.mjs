// Bytes in, text out. Works out how the file was written, and says so in words a person can ignore.
// There is nobody to ask: the person in front of it has never heard of an encoding.

const CP850 = '\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00f8\u00a3\u00d8\u00d7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u00ae\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u00c1\u00c2\u00c0\u00a9\u2563\u2551\u2557\u255d\u00a2\u00a5\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u00e3\u00c3\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u00a4\u00f0\u00d0\u00ca\u00cb\u00c8\u0131\u00cd\u00ce\u00cf\u2518\u250c\u2588\u2584\u00a6\u00cc\u2580\u00d3\u00df\u00d4\u00d2\u00f5\u00d5\u00b5\u00fe\u00de\u00da\u00db\u00d9\u00fd\u00dd\u00af\u00b4\u00ad\u00b1\u2017\u00be\u00b6\u00a7\u00f7\u00b8\u00b0\u00a8\u00b7\u00b9\u00b3\u00b2\u25a0\u00a0';
const CP437 = '\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00a2\u00a3\u00a5\u20a7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u2310\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u2561\u2562\u2556\u2555\u2563\u2551\u2557\u255d\u255c\u255b\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u255e\u255f\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u2567\u2568\u2564\u2565\u2559\u2558\u2552\u2553\u256b\u256a\u2518\u250c\u2588\u2584\u258c\u2590\u2580\u03b1\u00df\u0393\u03c0\u03a3\u03c3\u00b5\u03c4\u03a6\u0398\u03a9\u03b4\u221e\u03c6\u03b5\u2229\u2261\u00b1\u2265\u2264\u2320\u2321\u00f7\u2248\u00b0\u2219\u00b7\u221a\u207f\u00b2\u25a0\u00a0';

const CP852 = '\u00c7\u00fc\u00e9\u00e2\u00e4\u016f\u0107\u00e7\u0142\u00eb\u0150\u0151\u00ee\u0179\u00c4\u0106\u00c9\u0139\u013a\u00f4\u00f6\u013d\u013e\u015a\u015b\u00d6\u00dc\u0164\u0165\u0141\u00d7\u010d\u00e1\u00ed\u00f3\u00fa\u0104\u0105\u017d\u017e\u0118\u0119\u00ac\u017a\u010c\u015f\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u00c1\u00c2\u011a\u015e\u2563\u2551\u2557\u255d\u017b\u017c\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u0102\u0103\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u00a4\u0111\u0110\u010e\u00cb\u010f\u0147\u00cd\u00ce\u011b\u2518\u250c\u2588\u2584\u0162\u016e\u2580\u00d3\u00df\u00d4\u0143\u0144\u0148\u0160\u0161\u0154\u00da\u0155\u0170\u00fd\u00dd\u0163\u00b4\u00ad\u02dd\u02db\u02c7\u02d8\u00a7\u00f7\u00b8\u00b0\u00a8\u02d9\u0171\u0158\u0159\u25a0\u00a0';
const MACCE = '\u00c4\u0100\u0101\u00c9\u0104\u00d6\u00dc\u00e1\u0105\u010c\u00e4\u010d\u0106\u0107\u00e9\u0179\u017a\u010e\u00ed\u010f\u0112\u0113\u0116\u00f3\u0117\u00f4\u00f6\u00f5\u00fa\u011a\u011b\u00fc\u2020\u00b0\u0118\u00a3\u00a7\u2022\u00b6\u00df\u00ae\u00a9\u2122\u0119\u00a8\u2260\u0123\u012e\u012f\u012a\u2264\u2265\u012b\u0136\u2202\u2211\u0142\u013b\u013c\u013d\u013e\u0139\u013a\u0145\u0146\u0143\u00ac\u221a\u0144\u0147\u2206\u00ab\u00bb\u2026\u00a0\u0148\u0150\u00d5\u0151\u014c\u2013\u2014\u201c\u201d\u2018\u2019\u00f7\u25ca\u014d\u0154\u0155\u0158\u2039\u203a\u0159\u0156\u0157\u0160\u201a\u201e\u0161\u015a\u015b\u00c1\u0164\u0165\u00cd\u017d\u017e\u016a\u00d3\u00d4\u016b\u016e\u00da\u016f\u0170\u0171\u0172\u0173\u00dd\u00fd\u0137\u017b\u0141\u017c\u0122\u02c7';

const tableDecoder = high => bytes => {
  const out = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] < 128 ? String.fromCharCode(bytes[i]) : high[bytes[i] - 128];
  return out.join('');
};
const icu = label => bytes => new TextDecoder(label).decode(bytes);

// The letters each language actually uses beyond a–z.
const ALPHABETS = {
  german: 'äöüßÄÖÜẞ', french: 'éèêëàâçîïôûùüœÿæÉÈÊËÀÂÇÎÏÔÛÙŒ', spanish: 'áéíóúñüÁÉÍÓÚÑÜ', portuguese: 'ãõáâàçéêíóôúüÃÕÁÂÀÇÉÊÍÓÔÚ',
  italian: 'àèéìòùîÀÈÉÌÒÙ', nordic: 'åäöæøéüÅÄÖÆØÉ', icelandic: 'áéíóúýþæöðÁÉÍÓÚÝÞÆÖÐ', dutch: 'éëïöüèáóÉËÏÖÜ',
  polish: 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ', czech: 'áčďéěíňóřšťúůýžľĺŕôäÁČĎÉĚÍŇÓŘŠŤÚŮÝŽĽÔ', hungarian: 'áéíóöőúüűÁÉÍÓÖŐÚÜŰ',
  croatian: 'čćđšžČĆĐŠŽ', romanian: 'ăâîșşțţĂÂÎȘŞȚŢ', turkish: 'çğıöşüÇĞİÖŞÜâ',
};
const WEST = new Set([...'äöüßÄÖÜ' + ALPHABETS.french + ALPHABETS.spanish + ALPHABETS.portuguese + ALPHABETS.italian + ALPHABETS.nordic + ALPHABETS.icelandic]);
const LANGS = Object.entries(ALPHABETS).map(([name, s]) => [name, new Set([...s])]);
const PUNCT = new Set([...'’‘“”„–—…€£¥°§ªº¿¡«»\u00a0·•´¨®©™²³½¼¾×÷±µ']);

export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[œŒ]/g, 'oe').replace(/[łŁ]/g, 'l')
  .replace(/[đĐðÐ]/g, 'd').replace(/[þÞ]/g, 'th').replace(/ı/g, 'i');
const foldGerman = s => fold(s.replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/å/gi, 'aa').replace(/ø/gi, 'oe'));

const HINT_WORDS = /\b(prijmeni|jmeno|nazwisko|imie|miejscowosc|mesto|ulice|telefonni|strasse|prenom|telephone|compania|poblacion|codigo|direccion|endereco|gadenavn|fornamn|efternamn|fodelsedag|kunde|plz|cp|calle|adresse|znam|utca|varos|iranyitoszam|nev)\b/g;

function scoreText(text) {
  // Look only at lines that hold something beyond a–z.
  let high = 0, bad = 0, west = 0, mail = 0, mailTried = 0;
  const perLang = new Map(LANGS.map(([n]) => [n, 0]));
  const isLetter = c => /\p{L}/u.test(c);
  const lines = text.split(/\r\n|\n|\r/);
  let seen = 0;
  for (const line of lines) {
    if (!/[^\x00-\x7f]/.test(line)) continue;
    if (++seen > 4000) break;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c < '\x80') continue;
      const prev = line[i - 1] || ' ', next = line[i + 1] || ' ';
      const inWord = isLetter(prev) || isLetter(next);
      if (isLetter(c)) {
        high++;
        // a capital in the middle of small letters, or a small one among capitals, is a misreading
        if (c !== c.toLowerCase() && /\p{Ll}/u.test(prev)) bad += 1.5;
        if (c === c.toLowerCase() && c !== c.toUpperCase() && /\p{Lu}/u.test(prev) && /\p{Lu}/u.test(next)) bad += 0.7;
        if (WEST.has(c)) west++;
        for (const [n, set] of LANGS) if (set.has(c)) perLang.set(n, perLang.get(n) + 1);
      } else if (c >= '\x80' && c <= '\x9f') { high++; bad += 3; }
      else if (PUNCT.has(c)) { if (inWord && isLetter(prev) && isLetter(next) && c !== '’' && c !== '´' && c !== '·') { high++; bad += 2; } }
      else { high++; bad += 2; }
    }
    // The e-mail address is often the same name with its accents taken off: a witness.
    if (line.includes('@')) {
      const bare = line.toLowerCase().replace(/[^\x00-\x7f]/g, '\u0001');
      const locals = (bare.match(/[a-z0-9._+-]+@/g) || []).join(' ').replace(/[._+-]/g, '');
      if (locals) for (const w of line.match(/[\p{L}'’-]*[^\x00-\x7f\s,;|]+[\p{L}'’-]*/gu) || []) {
        if (!/\p{L}/u.test(w)) continue;
        const a = fold(w).toLowerCase().replace(/[^a-z]/g, ''), b = foldGerman(w).toLowerCase().replace(/[^a-z]/g, '');
        if (a.length < 3) continue;
        mailTried++;
        if (locals.includes(a) || locals.includes(b)) mail++;
      }
    }
  }
  if (!high) return { score: 1, high: 0 };
  const bestLang = Math.max(...perLang.values()) / high;
  const hints = (fold(text.slice(0, 3000)).toLowerCase().match(HINT_WORDS) || []).length;
  const score = Math.max(bestLang, 0.97 * west / high) - bad / high + (mailTried ? 1.5 * mail / Math.max(mailTried, 4) : 0) + Math.min(hints, 6) * 0.03;
  return { score, high };
}

// Text that was UTF-8, was read as Windows-1252 by some older program, and saved again: "ZoÃ«".
const C1252 = new Map([...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 128 }, (_, i) => i + 128))].map((c, i) => [c, i + 128]));
const MOJIBAKE = /[\u00c2-\u00f4][\u0080-\u00bf\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]{1,3}/g;
export function repairDoubleEncoding(text) {
  let n = 0;
  const strict = new TextDecoder('utf-8', { fatal: true });
  const out = text.replace(MOJIBAKE, m => {
    for (let len = m.length; len >= 2; len--) {
      const bytes = [...m.slice(0, len)].map(c => C1252.get(c) ?? c.charCodeAt(0));
      try { const s = strict.decode(Uint8Array.from(bytes)); n++; return s + m.slice(len); } catch { /* not a sequence */ }
    }
    return m;
  });
  return { text: out, repaired: n };
}

export function decode(bytes) {
  const b = bytes;
  const at = (...xs) => xs.every((x, i) => b[i] === x);
  let text, encoding;
  if (at(0xff, 0xfe, 0, 0) || at(0, 0, 0xfe, 0xff)) {
    const le = b[0] === 0xff, dv = new DataView(b.buffer, b.byteOffset, b.byteLength - b.byteLength % 4), cs = [];
    for (let i = 4; i + 3 < dv.byteLength; i += 4) cs.push(String.fromCodePoint(Math.min(dv.getUint32(i, le), 0x10ffff)));
    text = cs.join(''); encoding = 'UTF-32';
  } else if (at(0xff, 0xfe)) { text = icu('utf-16le')(b.subarray(2)); encoding = 'UTF-16'; }
  else if (at(0xfe, 0xff)) { text = icu('utf-16be')(b.subarray(2)); encoding = 'UTF-16 (big-endian)'; }
  else {
    // no mark, but every other byte is nothing: two bytes a letter
    const n = Math.min(b.length, 4000); let even = 0, odd = 0;
    for (let i = 0; i < n; i++) if (b[i] === 0) (i % 2 ? odd++ : even++);
    if (odd > n * 0.2 && odd > even * 4) { text = icu('utf-16le')(b); encoding = 'UTF-16'; }
    else if (even > n * 0.2 && even > odd * 4) { text = icu('utf-16be')(b); encoding = 'UTF-16 (big-endian)'; }
  }
  if (text === undefined) {
    let start = at(0xef, 0xbb, 0xbf) ? 3 : 0;
    const body = b.subarray(start);
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(body); encoding = 'UTF-8'; }
    catch {
      // Mostly UTF-8 with a few foreign bytes pasted in? Count what each reading explains.
      const loose = new TextDecoder('utf-8').decode(body);
      const good = (loose.match(/[\u0080-\ufffc]/g) || []).length, lost = (loose.match(/\ufffd/g) || []).length;
      if (start || good > lost * 4) {
        encoding = 'UTF-8, damaged in places';
        text = mixedUtf8(body);
      } else {
        const candidates = [
          ['Windows-1252', icu('windows-1252'), 0.02], ['Windows-1250', icu('windows-1250'), 0], ['Mac Roman', icu('macintosh'), 0],
          ['DOS 850', tableDecoder(CP850), 0.005], ['DOS 437', tableDecoder(CP437), 0], ['ISO 8859-2', icu('iso-8859-2'), -0.01], ['DOS 852', tableDecoder(CP852), -0.01], ['Mac Central European', tableDecoder(MACCE), -0.01],
          ['Windows-1254', icu('windows-1254'), -0.02],
        ];
        let best = null;
        for (const [name, dec, prior] of candidates) {
          const t = dec(body), s = scoreText(t).score + prior;
          if (!best || s > best.s) best = { s, t, name };
        }
        text = best.t; encoding = best.name;
      }
    }
  }
  text = text.replace(/^\ufeff/, '').replace(/[\0\x1a]/g, '');
  const odd = (text.slice(0, 200000).match(/[\u0001-\u0008\u000e-\u001f\u0080-\u009f]/g) || []).length;
  if (odd > Math.min(text.length, 200000) * 0.02 + 3) throw Object.assign(new Error('This isn’t a list we can read. It looks like a picture, a program or a damaged file.'), { status: 422 });
  const fixed = repairDoubleEncoding(text);
  // Letters written as a letter plus a loose accent are the same letters.
  return { text: fixed.text.normalize('NFC'), encoding, repaired: fixed.repaired };
}

function mixedUtf8(b) {
  const out = []; const one = icu('windows-1252');
  for (let i = 0; i < b.length;) {
    const c = b[i];
    const len = c < 0x80 ? 1 : c >= 0xc2 && c < 0xe0 ? 2 : c >= 0xe0 && c < 0xf0 ? 3 : c >= 0xf0 && c < 0xf5 ? 4 : 0;
    let ok = len > 0 && i + len <= b.length;
    for (let k = 1; ok && k < len; k++) if ((b[i + k] & 0xc0) !== 0x80) ok = false;
    if (ok) { out.push(new TextDecoder().decode(b.subarray(i, i + len))); i += len; } else { out.push(one(b.subarray(i, i + 1))); i++; }
  }
  return out.join('');
}
