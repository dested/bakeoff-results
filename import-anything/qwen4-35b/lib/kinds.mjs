const MONTHS = {
  jan: 1, january: 1, enero: 1, janvier: 1, januar: 1,
  feb: 2, february: 2, febrero: 2, februar: 2, fev: 2, février: 2,
  mar: 3, march: 3, marzo: 3, märz: 3, maerz: 3, mars: 3,
  apr: 4, april: 4, abril: 4,
  may: 5, mai: 5, moyen: 5,
  jun: 6, june: 6, junio: 6, juni: 6, juin: 6,
  jul: 7, july: 7, julio: 7, juli: 7,
  aug: 8, august: 8, agosto: 8,
  sep: 9, sept: 9, september: 9, septembre: 9, septembr: 9, setembro: 9,
  oct: 10, october: 10, octubre: 10, oktober: 10, outubro: 10,
  nov: 11, november: 11, noviembre: 11, novembro: 11,
  dec: 12, december: 12, diciembre: 12, dezember: 12, dezembro: 12,
};

const EMAIL_RE = /^[^\s@<>()\[\];,]+@[^\s@<>()\[\];,]+\.[^\s@<>()\[\];,]{2,}$/;
const PHONE_ALLOWED = /[\d\s().\-+x/]/;

export function cleanText(value) {
  if (value == null) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

export function looksLikeEmail(value) {
  const v = cleanText(value).replace(/^<+|>+$/g, '');
  return EMAIL_RE.test(v);
}

export function normalizeEmail(value) {
  return cleanText(value).replace(/^<+|>+$/g, '').toLowerCase();
}

export function emailProblem(value) {
  const v = cleanText(value);
  if (!v) return null;
  if (EMAIL_RE.test(v.replace(/^<+|>+$/g, ''))) return null;
  if (!v.includes('@')) return 'that is not an email address — there is no @ in it';
  if (v.includes('@@')) return 'that is not an email address — there are two @ signs';
  if (!/\.[^\s@]*$/.test(v.replace(/@[^@]*$/, '')) && !/@[^@]+\.[^@]+/.test(v)) {
    return 'that is not an email address — the part after the dot is missing';
  }
  if (/\s/.test(v)) return 'that is not an email address — it has a space in it';
  return 'that is not an email address we can read';
}

export function phoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

export function phoneProblem(value) {
  const v = cleanText(value);
  if (!v) return null;
  if (/\d\s*[eE]\s*[+-]?\d/.test(v)) return `the spreadsheet turned this phone number into ${v}`;
  const digits = phoneDigits(v);
  if (!digits) return 'that is not a phone number — there are no digits in it';
  if (digits.length < 7) return 'that is not a phone number — it is too short to be one';
  if (digits.length > 15) return 'that is not a phone number — it is too long to be one';
  if (!/^[+\d(][\d\s().+\-x/]*$/i.test(v)) return 'that is not a phone number';
  return null;
}

function daysInMonth(year, month) {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

export function isoDate(year, month, day) {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  if (year < 1800 || year > 2200) return null;
  return `${pad(year)}-${pad(month)}-${pad(day)}`;
}

function expandYear(y) {
  if (y >= 100) return y;
  return y <= 69 ? 2000 + y : 1900 + y;
}

function excelSerialToIso(n) {
  if (!Number.isFinite(n) || n < 1 || n > 80000) return null;
  const ms = Date.UTC(1899, 11, 30) + n * 86400000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const RE_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const RE_COMPACT = /^(\d{4})(\d{2})(\d{2})$/;
const RE_SERIAL = /^(\d{4,5})$/;
const RE_PARTS = /^(\d{1,4})([./\-])(\d{1,2})\2(\d{1,4})$/;
const RE_DMY_TEXT = /^(\d{1,2})\s+([A-Za-zÄÖÜäöüß]{3,})\.?,?\s+(\d{4})$/;
const RE_MDY_TEXT = /^([A-Za-zÄÖÜäöüß]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})$/;
const RE_TEXT_FIRST = /^(\d{1,2})\s+([A-Za-zÄÖÜäöüß]{3,})\.?,?\s+(\d{4})$/;

export function makeDateParser(values) {
  const filled = values.map(cleanText).filter(Boolean);
  let order = null;
  let firstBig = 0;
  let secondBig = 0;
  for (const raw of filled) {
    const v = cleanText(raw);
    const m = RE_PARTS.exec(v);
    if (!m) continue;
    if (m[1].length === 4) continue;
    const a = parseInt(m[1], 10);
    const b = parseInt(m[3], 10);
    if (a > 12) firstBig++;
    if (b > 12) secondBig++;
  }
  if (firstBig > secondBig) order = 'dmy';
  else if (secondBig > firstBig) order = 'mdy';

  return function parseDate(raw) {
    const v = cleanText(raw);
    if (!v) return { value: null };
    let m;
    if ((m = RE_ISO.exec(v))) {
      const iso = isoDate(+m[1], +m[2], +m[3]);
      return iso ? { value: iso } : { value: null, bad: 'that date does not exist' };
    }
    if ((m = RE_COMPACT.exec(v))) {
      const iso = isoDate(+m[1], +m[2], +m[3]);
      return iso ? { value: iso } : { value: null, bad: 'that date does not exist' };
    }
    if ((m = RE_PARTS.exec(v))) {
      let y;
      let a;
      let b;
      if (m[1].length === 4) {
        y = +m[1];
        a = +m[3];
        b = +m[4];
        const iso = isoDate(y, a, b);
        return iso ? { value: iso } : { value: null, bad: 'that date does not exist' };
      }
      if (m[4].length === 4 || m[4].length === 2) {
        y = expandYear(+m[4]);
        a = +m[1];
        b = +m[3];
        const resolved = order || (m[4].length === 2 ? 'mdy' : 'dmy');
        const iso = resolved === 'dmy' ? isoDate(y, b, a) : isoDate(y, a, b);
        if (iso) return { value: iso };
        return { value: null, bad: 'that date does not exist' };
      }
      return { value: null, bad: 'that is not a date we can read' };
    }
    if ((m = RE_DMY_TEXT.exec(v)) || (m = RE_TEXT_FIRST.exec(v))) {
      const month = MONTHS[m[2].toLowerCase().slice(0, 5)] || MONTHS[m[2].toLowerCase()];
      if (!month) return { value: null, bad: 'that is not a date we can read' };
      const iso = isoDate(+m[3], month, +m[1]);
      return iso ? { value: iso } : { value: null, bad: 'that date does not exist' };
    }
    if ((m = RE_MDY_TEXT.exec(v))) {
      const month = MONTHS[m[1].toLowerCase().slice(0, 5)] || MONTHS[m[1].toLowerCase()];
      if (!month) return { value: null, bad: 'that is not a date we can read' };
      const iso = isoDate(+m[3], month, +m[2]);
      return iso ? { value: iso } : { value: null, bad: 'that date does not exist' };
    }
    if (RE_SERIAL.test(v)) {
      const n = parseInt(v, 10);
      if (n >= 20000 && n <= 60000) {
        const iso = excelSerialToIso(n);
        if (iso) return { value: iso };
      }
      return { value: null, bad: 'that is not a date we can read' };
    }
    return { value: null, bad: 'that is not a date we can read' };
  };
}

export function makeMoneyParser(values) {
  const filled = values.map((v) => cleanText(String(v ?? ''))).filter(Boolean);
  let commaDecimal = false;
  let commaCount = 0;
  let dotCount = 0;
  for (const v of filled) {
    if (/[.,]\d{2}(?!\d)/.test(v)) {
      const tail = /([.,])(\d{2})$/.exec(v.replace(/[-\s()]/g, ''));
      if (tail && tail[1] === ',') commaCount++;
      else if (tail && tail[1] === '.') dotCount++;
    }
  }
  commaDecimal = commaCount > dotCount;

  return function parseMoney(raw) {
    const original = cleanText(String(raw ?? ''));
    if (!original) return { value: null };
    let v = original.replace(/["']/g, '').trim();
    if (!v) return { value: null };
    if (/^[-–—]$/.test(v)) return { value: 0 };
    let negative = false;
    if (/^\(.*\)$/.test(v)) {
      negative = true;
      v = v.slice(1, -1);
    }
    if (/[-–—]\s*$/.test(v)) {
      negative = !negative;
      v = v.replace(/[-–—]\s*$/, '');
    }
    if (/^\s*[-–—]/.test(v)) {
      negative = !negative;
      v = v.replace(/^\s*[-–—]/, '');
    }
    let credit = false;
    if (/(\d)\s*(CR|DR)\s*$/i.test(v)) {
      credit = /CR$/i.test(v);
      v = v.replace(/\s*(CR|DR)\s*$/i, '');
    }
    v = v.replace(/[$€£¥°]|USD|EUR|GBP|cents?/gi, '').replace(/[\s ']/g, '');
    if (!v) return { value: null };
    const lastComma = v.lastIndexOf(',');
    const lastDot = v.lastIndexOf('.');
    if (commaDecimal) {
      v = v.replace(/\./g, '').replace(',', '.');
    } else {
      if (lastComma > lastDot) {
        const afterComma = v.length - lastComma - 1;
        if (afterComma === 3) v = v.replace(/,/g, '');
        else v = v.replace(/\.(?=\d{3}\D)/g, '').replace(',', '.');
      } else {
        v = v.replace(/,/g, '');
      }
    }
    if (!/^-?\d*\.?\d+$/.test(v)) return { value: null, bad: 'that amount cannot be read' };
    const num = Number(v);
    if (!Number.isFinite(num)) return { value: null, bad: 'that amount cannot be read' };
    const cents = Math.round(num * 100);
    return { value: negative !== credit ? -Math.abs(cents) : cents };
  };
}

const TRUE_WORDS = /^(y|yes|t|true|1|ja|j|ok|okay|sure|on|enabled|want|please|yes please|definitely|absolutely|affirmative|sim|si|oui|correct|confirmed)$/i;
const FALSE_WORDS = /^(n|no|f|false|0|nein|nil|off|disabled|never|don't|dont|nope|no thanks|no thank you|negative|non|nono)$/i;

export function parseConsent(raw, negativeColumn) {
  const v = cleanText(raw);
  if (!v) return { value: null };
  if (negativeColumn) {
    if (FALSE_WORDS.test(v)) return { value: true };
    return { value: false };
  }
  if (TRUE_WORDS.test(v)) return { value: true };
  if (FALSE_WORDS.test(v)) return { value: false };
  if (/^[xX✓✔]$/.test(v)) return { value: true };
  return { value: null };
}

export function looksLikePostcode(value) {
  const v = cleanText(value);
  if (!v) return false;
  return /^\d{4,6}(\s?[A-Z]{2,4})?$/.test(v) || /^[A-Z]{1,2}\d[\dA-Z]?\s?\d[A-Z]{2}$/i.test(v);
}

export function looksLikeName(value) {
  const v = cleanText(value);
  if (!v) return false;
  if (/[0-9]/.test(v)) return false;
  if (!/^[A-Za-zÀ-ÿ'’.\- ]+$/.test(v)) return false;
  const words = v.split(' ').filter(Boolean);
  return words.length >= 1 && words.length <= 5 && words.every((w) => w.length >= 2);
}

export function looksLikePhoneValue(value) {
  const v = cleanText(value);
  if (!v) return false;
  if (looksLikeDateValue(v)) return false;
  const digits = phoneDigits(v);
  return digits.length >= 7 && digits.length <= 15 && /^[+\d(][\d\s().+\-x/]*$/i.test(v);
}

const MONEY_RE = /^[-–—(]?\s*[$€£]?\s*[-–—]?\s*\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{1,2})?\s*(?:CR|DR)?\s*[-–—)]?$/i;

export function looksLikeMoney(value) {
  const v = cleanText(value);
  if (!v) return false;
  if (/^[-–—]$/.test(v)) return true;
  return v.length <= 18 && MONEY_RE.test(v);
}

export function looksLikeDateValue(value) {
  const v = cleanText(value);
  if (!v) return false;
  if (
    RE_ISO.test(v) ||
    RE_PARTS.test(v) ||
    RE_COMPACT.test(v) ||
    RE_DMY_TEXT.test(v) ||
    RE_MDY_TEXT.test(v)
  ) {
    return true;
  }
  if (/^\d{5}$/.test(v)) {
    const n = parseInt(v, 10);
    return n >= 20000 && n <= 60000;
  }
  return false;
}

const SMALL_WORDS = new Set(['van', 'von', 'de', 'del', 'della', 'di', 'la', 'le', 'du', 'ter', 'ten', 'af', 'op', 'und']);

function capWord(word) {
  if (!word) return word;
  const lower = word.toLowerCase();
  if (SMALL_WORDS.has(lower) && word !== word.toUpperCase()) return lower;
  const parts = word.split(/([-’ ' ])/);
  return parts
    .map((p, i) => {
      if (/^[-’ ' ]$/.test(p)) return p;
      const l = p.toLowerCase();
      if (!l) return p;
      return l[0].toUpperCase() + l.slice(1);
    })
    .join('');
}

export function fixCasing(value, vocabulary) {
  const v = cleanText(value);
  if (!v) return '';
  const words = v.split(' ');
  let changed = false;
  const out = words.map((word) => {
    const bare = word.replace(/[^A-Za-zÀ-ÿ']/g, '');
    if (!bare || bare.length < 2) return word;
    if (word === word.toUpperCase() && /[A-Z]/.test(word)) {
      changed = true;
      const known = vocabulary ? vocabulary.get(bare.toLowerCase()) : null;
      if (known) {
        const suffix = word.slice(bare.length);
        const knownBare = known.replace(/[^A-Za-zÀ-ÿ']/g, '');
        if (knownBare.toLowerCase() === bare.toLowerCase()) return known + suffix;
      }
      return capWord(word);
    }
    return word;
  });
  return changed ? out.join(' ') : v;
}

export function buildNameVocabulary(values) {
  const vocab = new Map();
  for (const raw of values) {
    const v = cleanText(raw);
    if (!v || /[0-9]/.test(v)) continue;
    for (const word of v.split(' ')) {
      const bare = word.replace(/[^A-Za-zÀ-ÿ']/g, '');
      if (!bare || bare.length < 3) continue;
      if (bare === bare.toUpperCase() || bare === bare.toLowerCase()) continue;
      const key = bare.toLowerCase();
      if (!vocab.has(key)) vocab.set(key, bare);
    }
  }
  return vocab;
}

export function normalizeName(value, vocabulary) {
  return fixCasing(value, vocabulary);
}

export function swapLastFirst(value) {
  const v = cleanText(value);
  const m = /^([^,]+),\s*(.+)$/.exec(v);
  if (!m) return v;
  const last = cleanText(m[1]);
  const first = cleanText(m[2]);
  if (!last || !first) return v;
  return `${first} ${last}`;
}
