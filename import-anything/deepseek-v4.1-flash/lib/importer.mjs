import crypto from 'node:crypto';

const FIELD_ALIASES = {
  name: ['name','full name','fullname','customer','customer name','client','client name','account name','guest','reader','kunde','kundenname','member','member name','nom','naam','contact name','party'],
  firstName: ['first name','firstname','first','given name','forename','fname','vorname','voornaam','prenom','prénom','first_name','givenname'],
  lastName: ['last name','lastname','last','surname','family name','familyname','lname','nachname','achternaam','nom de famille','last_name'],
  email: ['email','e mail','email address','e mail address','mail','e mail adresse','emailadresse','courriel','correo','write to','mail address','emailaddress','e-mail','e-mail address'],
  phone: ['phone','phone number','telephone','tel','tel.','mobile','mobile phone','cell','cell phone','ring','telefon','telefonnummer','handy','phonenumber','portable','gsm'],
  street: ['street','street address','address','address line 1','address 1','addr1','addr 1','deliver to','lives at','strasse','straße','anschrift','adresse','wohnadresse','lieferadresse','house and street'],
  city: ['city','town','ort','stadt','wohnort','ville','stad','suburb','locality'],
  postcode: ['zip','zip code','zipcode','postcode','post code','postal code','plz','postleitzahl','post code','pin','postalcode'],
  since: ['since','joined','joined date','date joined','customer since','reader since','member since','customer from','kunde seit','first visit','first dinner','first order','first purchase','member from','customer date','date became customer','became customer','start date','customer start','since date','subscription start','first seen','first appointment'],
  owesCents: ['balance','balance due','balance owed','owes','owes us','amount owed','amount due','account','account balance','account credit','on the tab','outstanding','outstanding balance','offener betrag','saldo','solde','bal','debt','owing','total owing','tab','store credit','credit balance','outstanding amount'],
  mayEmail: ['subscribed','ok to email','ok to email?','ok to email ?','newsletter','email opt in','email optin','email_opt_in','may we write','no emails','no email','opt in','optin','email opt','email allowed','allow email','permission to email','mailing list','marketing','send emails','email permission','can email'],
};
const FIELD_LOOKUP = new Map();
for (const [field, words] of Object.entries(FIELD_ALIASES)) {
  for (const w of words) FIELD_LOOKUP.set(normHeading(w), field);
}
const NEGATIVE_OPTIN_WORDS = [
  'no email','no emails','no mail','do not email','dont email','do not mail','opt out','optout','unsubscribe','unsubscribed','no newsletter','no marketing','do not send','no thanks to email','no e mail','email opt out'
];

export function normHeading(s) {
  return String(s ?? '')
    .replace(/^\uFEFF/, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/[?!:;,()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function decodeBuffer(buf) {
  if (!buf || buf.length === 0) return { text: '', encoding: 'utf-8', encodingLabel: 'UTF-8 (empty)' };
  const b = buf;
  if (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) {
    return { text: new TextDecoder('utf-8').decode(b.subarray(3)), encoding: 'utf-8', encodingLabel: 'UTF-8 with BOM' };
  }
  if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) {
    return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), encoding: 'utf-16le', encodingLabel: 'UTF-16 LE' };
  }
  if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) {
    return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), encoding: 'utf-16be', encodingLabel: 'UTF-16 BE' };
  }
  // NUL-byte heuristic for BOM-less UTF-16
  const sampleLen = Math.min(b.length, 4096);
  let evenNul = 0, oddNul = 0;
  for (let i = 0; i < sampleLen; i++) {
    if (b[i] === 0) { if (i % 2 === 0) evenNul++; else oddNul++; }
  }
  if (sampleLen > 16 && (evenNul + oddNul) / sampleLen > 0.15) {
    if (oddNul > evenNul) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'utf-16le', encodingLabel: 'UTF-16 LE' };
    if (evenNul > oddNul) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'utf-16be', encodingLabel: 'UTF-16 BE' };
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(b);
    if (!text.includes('\uFFFD')) return { text, encoding: 'utf-8', encodingLabel: 'UTF-8' };
  } catch {}
  try {
    const text = new TextDecoder('windows-1252').decode(b);
    return { text, encoding: 'windows-1252', encodingLabel: 'Windows-1252 (ISO-8859-1 family)' };
  } catch {}
  const text = new TextDecoder('latin1').decode(b);
  return { text, encoding: 'latin1', encodingLabel: 'Latin-1' };
}

export function parseDelimited(text, delimiter) {
  const records = [];
  let field = '';
  let fields = [];
  let inQuotes = false;
  let line = 1;
  let recLine = 1;
  let fieldStarted = false;
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        field += '\n';
        line++;
      } else if (ch === '\n') {
        field += '\n';
        line++;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
      fieldStarted = true;
    } else if (ch === delimiter) {
      fields.push(field);
      field = '';
      fieldStarted = true;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      fields.push(field);
      field = '';
      records.push({ line: recLine, fields });
      fields = [];
      fieldStarted = false;
      line++;
      recLine = line;
    } else {
      field += ch;
      fieldStarted = true;
    }
  }
  if (field !== '' || fields.length > 0 || fieldStarted) {
    fields.push(field);
    records.push({ line: recLine, fields });
  }
  return records;
}

function nonEmptyCount(fields) {
  let c = 0;
  for (const f of fields) if (String(f).trim() !== '') c++;
  return c;
}

export function detectDelimiter(text) {
  const candidates = [',', ';', '\t', '|'];
  let best = null;
  for (const delim of candidates) {
    const records = parseDelimited(text, delim);
    const nonEmpty = records.filter(r => nonEmptyCount(r.fields) > 0);
    if (nonEmpty.length === 0) continue;
    const counts = new Map();
    for (const r of nonEmpty) {
      const len = r.fields.length;
      counts.set(len, (counts.get(len) || 0) + 1);
    }
    // ignore trivial single-column records when scoring if multi-col exists
    let mode = 1, modeCount = 0;
    for (const [len, c] of counts) {
      if (c > modeCount || (c === modeCount && len > mode)) { mode = len; modeCount = c; }
    }
    const multi = nonEmpty.filter(r => r.fields.length >= 2);
    const consistency = modeCount / nonEmpty.length;
    const rawFreq = (text.split(delim).length - 1) / Math.max(1, nonEmpty.length);
    const score = (mode - 1) * (0.4 + consistency) * (1 + Math.log10(1 + nonEmpty.length)) + (mode > 1 ? Math.min(rawFreq, 40) * 0.02 : 0);
    if (!best || score > best.score) best = { delimiter: delim, score, records, mode, modeCount, consistency, nonEmpty: nonEmpty.length };
  }
  if (!best) {
    return { delimiter: ',', records: parseDelimited(text, ','), mode: 1, score: 0 };
  }
  return best;
}

function delimiterLabel(d) {
  if (d === ',') return 'Comma-separated';
  if (d === ';') return 'Semicolon-separated';
  if (d === '\t') return 'Tab-separated';
  if (d === '|') return 'Pipe-separated';
  return 'Delimited';
}

// ---------- Value patterns / parsers ----------

const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function isValidEmail(raw) {
  const s = String(raw ?? '').trim();
  if (!s || /\s/.test(s)) return false;
  if ((s.match(/@/g) || []).length !== 1) return false;
  const [local, domain] = s.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  if (!EMAIL_RE.test(s)) return false;
  const tld = domain.split('.').pop();
  if (!tld || !/^[A-Za-z]{2,}$/.test(tld)) return false;
  return true;
}

export function normalizeEmail(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function parsePhone(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return { status: 'empty', value: null };
  if (/^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(s.replace(/,/g, ''))) {
    return { status: 'sci', value: null, reason: 'This phone number was shortened by the spreadsheet' };
  }
  let t = s.replace(/^'+/, '').trim();
  if (/^#|^###+$/.test(t)) return { status: 'invalid', value: null, reason: 'The spreadsheet could not show this phone number' };
  if (!/^[0-9+().\-\s\/]+$/.test(t)) {
    return { status: 'invalid', value: null, reason: 'This does not look like a phone number' };
  }
  let digits = t.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { status: 'invalid', value: null, reason: digits.length ? 'This phone number has the wrong number of digits' : 'This does not look like a phone number' };
  }
  if (/^0+$/.test(digits)) return { status: 'invalid', value: null, reason: 'This does not look like a phone number' };
  if (digits.length === 11 && digits[0] === '1') digits = digits.slice(1);
  return { status: 'ok', value: digits };
}

export function normNameKey(name) {
  return String(name ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, '');
}

export function normPhoneKey(phone) {
  if (!phone) return '';
  let d = String(phone).replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d;
}

function moneyInvalid(reason) { return { status: 'invalid', value: null, reason }; }

export function parseMoney(raw) {
  let s = String(raw ?? '').trim();
  if (!s) return { status: 'empty', value: null };
  if (/^[-–—]$/.test(s) || /^--$/.test(s)) return { status: 'ok', value: 0, dash: true };
  if (/^#|^###+$/i.test(s) || /^n\/?a$/i.test(s)) {
    return moneyInvalid('This amount cannot be read');
  }
  if (/^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(s.replace(/[$€£\s]/g, '').replace(/,/g, ''))) {
    return moneyInvalid('This amount was shortened by the spreadsheet');
  }
  s = s.replace(/^\s+|\s+$/g, '');
  let negative = false;
  // parentheses accounting negative
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1).trim(); }
  // trailing or leading CR / DR
  const crMatch = s.match(/\s*(CR|DR|cr|dr)\.?\s*$/);
  if (crMatch) {
    if (crMatch[1].toUpperCase() === 'CR') negative = !negative;
    s = s.slice(0, crMatch.index).trim();
  }
  // trailing minus (accounting style)
  if (/-\s*$/.test(s) && !/^[-+]/.test(s)) { negative = !negative; s = s.replace(/-\s*$/, '').trim(); }
  // currency symbols / codes
  s = s.replace(/^(?:USD|EUR|GBP|CAD|AUD)\s*/i, '').replace(/\s*(?:USD|EUR|GBP|CAD|AUD)$/i, '');
  s = s.replace(/[$€£¥]/g, '').trim();
  if (/^\(.*\)$/.test(s)) { negative = !negative; s = s.slice(1, -1).trim(); }
  if (/^[-+]/.test(s)) {
    if (s[0] === '-') negative = !negative;
    s = s.slice(1).trim();
  }
  // trailing minus after currency
  if (/-\s*$/.test(s)) { negative = !negative; s = s.replace(/-\s*$/, '').trim(); }
  s = s.replace(/\s+/g, '');
  if (!s) return moneyInvalid('This amount cannot be read');
  if (!/^[0-9.,]+$/.test(s)) return moneyInvalid('This amount cannot be read');
  let normalized = s;
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot > lastComma) {
      normalized = s.replace(/,/g, '');
    } else {
      normalized = s.replace(/\./g, '').replace(/,/g, '.');
    }
  } else if (hasComma) {
    if (/^\d{1,3}(?:,\d{3})+$/.test(s)) normalized = s.replace(/,/g, '');
    else if (/,\d{1,2}$/.test(s) && (s.match(/,/g) || []).length === 1) normalized = s.replace(',', '.');
    else if (/^\d{1,3}(?:,\d{3})+\.\d+$/.test(s)) normalized = s.replace(/,/g, '');
    else normalized = s.replace(/,/g, '');
  } else if (hasDot) {
    if ((s.match(/\./g) || []).length > 1) {
      // 1.234.567 -> thousands
      normalized = s.replace(/\./g, '');
    } else if (/^\d{1,3}\.\d{3}$/.test(s)) {
      normalized = s.replace('.', '');
    }
  }
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return moneyInvalid('This amount cannot be read');
  const parts = normalized.split('.');
  const whole = parts[0] || '0';
  let frac = parts[1] || '';
  if (frac.length > 2) {
    // more than 2 decimals: reject unless trailing zeros? treat as invalid to avoid guessing
    if (/^0+$/.test(frac.slice(2))) frac = frac.slice(0, 2);
    else return moneyInvalid('This amount has too many decimal places to be money');
  }
  frac = (frac + '00').slice(0, 2);
  const wholeNum = Number(whole);
  if (!Number.isFinite(wholeNum)) return moneyInvalid('This amount cannot be read');
  let cents = wholeNum * 100 + Number(frac);
  if (negative) cents = -cents;
  return { status: 'ok', value: cents };
}

const MONTHS = {
  jan: 1, january: 1, januar: 1, janv: 1, january: 1, ene: 1,
  feb: 2, february: 2, februar: 2, fev: 2, fevrier: 2,
  mar: 3, march: 3, marz: 3, märz: 3, mars: 3, marzo: 3,
  apr: 4, april: 4, avril: 4, abril: 4,
  may: 5, mai: 5, mayo: 5,
  jun: 6, june: 6, juni: 6, juin: 6, junio: 6,
  jul: 7, july: 7, juli: 7, juillet: 7, julio: 7,
  aug: 8, august: 8, aout: 8, août: 8, agosto: 8,
  sep: 9, sept: 9, september: 9, septembre: 9, septiembre: 9,
  oct: 10, october: 10, oktober: 10, octobre: 10, octubre: 10,
  nov: 11, november: 11, novembre: 11, noviembre: 11,
  dec: 12, december: 12, dezember: 12, decembre: 12, décembre: 12, diciembre: 12,
};

function validYMD(y, m, d) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1900 || y > 2100) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dim = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return d <= dim;
}

function pad2(n) { return String(n).padStart(2, '0'); }
function fmtYMD(y, m, d) { return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`; }

function expandYear(y) {
  if (y >= 100) return y;
  return y <= 40 ? 2000 + y : 1900 + y;
}

function excelSerialToDate(serial) {
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return null;
  return fmtYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function inferDateContext(values) {
  const ctx = { order: null, kind: null, serial: false };
  let slashFirstBig = false, slashSecondBig = false;
  let slashCount = 0, dotCount = 0, dashCount = 0, compactCount = 0, monthNameCount = 0, serialCount = 0, isoCount = 0;
  for (const raw of values) {
    const s = String(raw ?? '').trim();
    if (!s) continue;
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(s)) { isoCount++; continue; }
    if (/^\d{8}$/.test(s)) { compactCount++; continue; }
    if (/^\d{4,6}(?:\.0+)?$/.test(s)) {
      const num = Number(s);
      if (num >= 20000 && num <= 60000) serialCount++;
      continue;
    }
    let m = s.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{2,4})$/);
    if (m) {
      const a = Number(m[1]), b = Number(m[3]);
      if (a > 12) slashFirstBig = true;
      if (b > 12) slashSecondBig = true;
      if (m[2] === '/') slashCount++;
      else if (m[2] === '.') dotCount++;
      else dashCount++;
      continue;
    }
    if (/^[A-Za-zÀ-ÿ]{3,10}\.?\s+\d{1,2},?\s+\d{4}$/.test(s) || /^\d{1,2}\s+[A-Za-zÀ-ÿ]{3,10}\.?\s+\d{4}$/.test(s)) monthNameCount++;
  }
  if (slashFirstBig && !slashSecondBig) ctx.order = 'DMY';
  else if (slashSecondBig && !slashFirstBig) ctx.order = 'MDY';
  else if (dotCount > 0 && slashCount === 0 && dashCount === 0) ctx.order = 'DMY';
  else if (slashCount + dashCount > 0) ctx.order = 'MDY';
  if (isoCount >= compactCount && isoCount >= monthNameCount && isoCount > 0) ctx.kind = 'iso';
  else if (compactCount > 0 && compactCount >= isoCount) ctx.kind = 'compact';
  else if (monthNameCount > 0) ctx.kind = 'monthname';
  else if (serialCount > 0 && serialCount >= isoCount + compactCount + slashCount + dotCount + dashCount) ctx.kind = 'serial';
  return ctx;
}

export function parseDateValue(raw, ctx = {}) {
  const s = String(raw ?? '').trim();
  if (!s) return { status: 'empty', value: null };
  // ISO-ish datetime / date
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (validYMD(y, mo, d)) return { status: 'ok', value: fmtYMD(y, mo, d) };
    return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
  }
  // compact YYYYMMDD
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (validYMD(y, mo, d)) return { status: 'ok', value: fmtYMD(y, mo, d) };
    return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
  }
  // Excel serial
  if (/^\d{4,6}(?:\.0+)?$/.test(s)) {
    const num = Number(s);
    if (num >= 20000 && num <= 60000) {
      const val = excelSerialToDate(num);
      if (val) return { status: 'ok', value: val };
    }
  }
  // numeric day/month
  m = s.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{2,4})$/);
  if (m) {
    let a = Number(m[1]), b = Number(m[3]), y = Number(m[4]);
    y = expandYear(y);
    const sep = m[2];
    let order = ctx.order;
    if (a > 12 && b <= 12) order = 'DMY';
    else if (b > 12 && a <= 12) order = 'MDY';
    else if (a > 12 && b > 12) return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
    if (!order) order = sep === '.' ? 'DMY' : 'MDY';
    const d = order === 'DMY' ? a : b;
    const mo = order === 'DMY' ? b : a;
    if (validYMD(y, mo, d)) return { status: 'ok', value: fmtYMD(y, mo, d) };
    return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
  }
  // textual months
  m = s.match(/^(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,12})\.?,?\s+(\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTHS[m[2].toLowerCase()];
    const y = Number(m[3]);
    if (mo && validYMD(y, mo, d)) return { status: 'ok', value: fmtYMD(y, mo, d) };
    return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
  }
  m = s.match(/^([A-Za-zÀ-ÿ]{3,12})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = Number(m[2]);
    const y = Number(m[3]);
    if (mo && validYMD(y, mo, d)) return { status: 'ok', value: fmtYMD(y, mo, d) };
    return { status: 'invalid', value: null, reason: `"${s}" is not a real date` };
  }
  // year-only or other formats not used
  return { status: 'invalid', value: null, reason: `"${s}" is not a date we recognise` };
}

const TRUE_TOKENS = new Set(['true','yes','y','ja','1','x','✓','v','si','sí','oui','yes please','accept','accepted','subscribed','opt in','optin','ok','okay']);
const FALSE_TOKENS = new Set(['false','no','n','nein','0','no thanks','no thank you','no, thanks','decline','declined','not subscribed','opt out','optout','unsubscribe','unsubscribed','do not email','none']);
export function parseBoolToken(raw) {
  const s = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return { status: 'empty', value: null };
  if (TRUE_TOKENS.has(s)) return { status: 'ok', value: true };
  if (FALSE_TOKENS.has(s)) return { status: 'ok', value: false };
  if (/^(yes|true|ja|si|oui)\b/.test(s)) return { status: 'ok', value: true };
  if (/^(no|false|nein|non)\b/.test(s)) return { status: 'ok', value: false };
  return { status: 'invalid', value: null };
}

// ---------- Structure detection ----------

const HEADER_WORDS = [
  'name','first','last','email','e mail','mail','phone','tel','telephone','mobile','street','address','addr','city','town','zip','postcode','post code','plz','since','joined','date','balance','owes','owes us','account','tab','outstanding','subscribed','newsletter','opt','notes','dept','type','piece','wood','table','eats','class','boot','usual','last','reader','lives','write','ring','customer','client','guest','kunde','vorname','nachname','straße','ort','telefon','kunde seit','offener betrag','no emails','may we write','favourite','favorite','careful','contact','comment','comments','status','id','nr','no','number','member','loyalty','points','birthday','birth','ref','reference','price','amount','due','paid','order','first dinner','first visit','customer from','last order','last in','notes','note',
];

function isHeaderLikeRow(fields, C) {
  const cells = fields.map(f => String(f ?? '').trim());
  const nonempty = cells.filter(c => c !== '');
  if (nonempty.length < 2) return false;
  let dataHits = 0, wordHits = 0, labelish = 0;
  for (const c of nonempty) {
    const low = c.toLowerCase();
    const hasAt = c.includes('@');
    const digits = (c.match(/\d/g) || []).length;
    const isDate = parseDateValue(c, {}).status === 'ok';
    const isMoney = /^[$€£]?\s*-?[\d.,]+\s*(?:CR|DR)?-?$/i.test(c) && /\d[.,]\d{2}/.test(c);
    const isPhone = /^[\d+().\-\s\/]{7,}$/.test(c) && (c.match(/\d/g) || []).length >= 7;
    const isZip = /^\d{4,6}$/.test(c);
    const isSci = /^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(c);
    const isStreet = /\d/.test(c) && /\b(rd|st|ln|dr|ct|way|ave|blvd|street|road|lane|drive|court|gasse|straße|strasse|weg|platz|allee)\b/i.test(c);
    if (hasAt || isDate || isMoney || isPhone || isZip || isSci || isStreet) dataHits++;
    else if (/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .'’&()\/#?_-]*$/.test(c) && c.length <= 40 && digits <= 2) labelish++;
    const n = normHeading(c);
    if (HEADER_WORDS.some(w => n === w || n.includes(w))) wordHits++;
    else if (FIELD_LOOKUP.has(n)) wordHits++;
  }
  const dataFrac = dataHits / nonempty.length;
  const wordFrac = wordHits / nonempty.length;
  if (dataFrac > 0.25) return false;
  if (wordHits >= 1 && labelish >= 1) return true;
  // Unknown headings: lots of clean label-like cells with zero data patterns
  if (dataHits === 0 && labelish >= Math.max(2, Math.ceil(nonempty.length * 0.7)) && nonempty.length >= 2) return true;
  return false;
}

function rowMatchesHeader(fields, headerCells) {
  if (!headerCells || headerCells.length < 2) return false;
  const C = headerCells.length;
  if (fields.length < Math.max(2, C - 2)) return false;
  let matches = 0, nonempty = 0;
  for (let i = 0; i < Math.min(C, fields.length); i++) {
    const a = normHeading(fields[i]);
    const b = normHeading(headerCells[i]);
    if (String(fields[i]).trim() !== '') nonempty++;
    if (a && b && a === b) matches++;
  }
  const headerNonempty = headerCells.filter(h => normHeading(h) !== '').length;
  return nonempty >= 2 && matches >= Math.max(2, Math.ceil(headerNonempty * 0.6));
}

function isFurnitureRow(fields, preambleTexts, C) {
  const cells = fields.map(f => String(f ?? '').trim());
  const nonempty = cells.filter(c => c !== '');
  if (nonempty.length === 0) return { skip: true, why: 'blank' };
  const joined = nonempty.join(' | ');
  const first = nonempty[0] || '';
  const lowJoined = joined.toLowerCase();
  if (/^page\s+\d+(\s+of\s+\d+)?$/i.test(first) || nonempty.some(c => /^page\s+\d+(\s+of\s+\d+)?$/i.test(c))) return { skip: true, why: 'page' };
  if (/^(end of report|end of list|end|total|totals|subtotal|sub total|grand total|sum|summe|gesamt|report total)\b/i.test(first)) return { skip: true, why: 'footer' };
  if (/^(printed|generated|exported|export date|report date|as of)\b/i.test(first) && nonempty.length <= 2) return { skip: true, why: 'furniture' };
  if (nonempty.some(c => /^\d+\s+(customers?|clients?|rows?|records?|entries|members?|people|kunden)\b/i.test(c))) return { skip: true, why: 'footer' };
  if (nonempty.length <= 2 && C >= 5) {
    const titleMatch = preambleTexts.some(t => t && (lowJoined.includes(t.toLowerCase())));
    if (titleMatch) return { skip: true, why: 'page-title' };
    if (nonempty.length === 1 && /\b(continued|section|list|report|customers|clients|kunden|page)\b/i.test(first) && !/@/.test(first)) return { skip: true, why: 'heading' };
  }
  return { skip: false };
}

function valueFingerprint(s) {
  const t = String(s ?? '').trim();
  if (!t) return 'empty';
  if (t.includes('@')) return 'email';
  if (/^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(t)) return 'sci';
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(t)) return 'date';
  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(t)) return 'date';
  if (/^\d{8}$/.test(t)) return t.startsWith('19') || t.startsWith('20') ? 'date' : 'digits';
  if (/^[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}$/.test(t) || /^\d{1,2}\s+[A-Za-z]{3,9}\.?\s+\d{4}$/.test(t)) return 'date';
  if (/^[$€£]?\s*-?[\d.,]+\s*(?:CR|DR)?-?$/i.test(t) && /\d[.,]\d{2}/.test(t)) return 'money';
  if (/^[\d+().\-\s\/]{7,}$/.test(t) && (t.match(/\d/g) || []).length >= 7) return 'phone';
  if (/^\d{4,6}$/.test(t)) return 'zip';
  if (/\d/.test(t) && /\b(rd|st|ln|dr|ct|way|ave|blvd|street|road|lane|drive|court|gasse|straße|strasse|weg|platz|allee|green|hill)\b/i.test(t)) return 'street';
  if (/^(true|false|yes|no|y|n|ja|nein|0|1|x)$/i.test(t)) return 'bool';
  if (/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.\- ]+$/.test(t)) return 'text';
  return 'other';
}

function isStreetLike(v) {
  const s = String(v ?? '').trim();
  if (!s) return false;
  if (/\d/.test(s) && /(?:^|\s|\d)(?:rd|st|ln|dr|ct|way|ave|blvd|street|road|lane|drive|court|place|pl|ter|terrace|circle|cir|highway|hwy|green|hill|gasse|straße|strasse|weg|platz|allee|ring|damm|ufer)\.?\s*$/i.test(s)) return true;
  if (/\d/.test(s) && /\b(rd|st|ln|dr|ct|way|ave|blvd|street|road|lane|drive|court|gasse|straße|strasse|weg|platz|allee|apt|apartment|suite|unit|floor)\b/i.test(s)) return true;
  if (/^\d+[a-z]?\s+[A-Za-zÀ-ÿ]/.test(s)) return true;
  return false;
}

function isCityLike(v) {
  const s = String(v ?? '').trim();
  if (!s) return false;
  if (/\d/.test(s) || s.includes('@')) return false;
  if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.\- ]+$/.test(s)) return false;
  const words = s.split(/\s+/);
  if (words.length > 4) return false;
  return true;
}

function columnSamples(records, idx, limit = 4) {
  const out = [];
  const seen = new Set();
  for (const r of records) {
    const v = String(r.fields[idx] ?? '').trim();
    if (!v) continue;
    if (seen.has(v)) continue;
    seen.add(v);
    out.push(v.replace(/\s+/g, ' ').slice(0, 60));
    if (out.length >= limit) break;
  }
  return out;
}

function inferFieldFromHeading(heading) {
  const n = normHeading(heading);
  if (!n) return { field: 'extra', confidence: 0 };
  if (FIELD_LOOKUP.has(n)) return { field: FIELD_LOOKUP.get(n), confidence: 1 };
  // special composite headings
  if (/\baccount\b.*\bname\b/.test(n)) return { field: 'name', confidence: 1 };
  if (/(first|given|vorname|voornaam|prenom)\b/.test(n) && /(name|nom|naam)/.test(n)) return { field: 'firstName', confidence: 1 };
  if (/(last|sur|family|nach|achter|nom de famille)\w*/.test(n) && /(name|nom|naam)/.test(n)) return { field: 'lastName', confidence: 1 };
  if (/\b(surname|nachname|vorname|achternaam|voornaam)\b/.test(n)) return { field: /vorname|voornaam/.test(n) ? 'firstName' : 'lastName', confidence: 1 };
  if (/\bfirst\b/.test(n) && /\bname\b/.test(n)) return { field: 'firstName', confidence: 0.9 };
  if (/\blast\b/.test(n) && /\bname\b/.test(n)) return { field: 'lastName', confidence: 0.9 };
  if (/\b(e ?mail|mail|courriel|correo)\b/.test(n) || n.includes('email')) {
    if (/no\s*e ?mail|do not|opt out|unsubscribe/.test(n)) return { field: 'mayEmail', confidence: 0.9, negativeOptin: true };
    return { field: 'email', confidence: 0.9 };
  }
  if (/\b(phone|telephone|tel|mobile|telefon|handy|gsm|portable)\b/.test(n) || /phone/.test(n)) return { field: 'phone', confidence: 0.9 };
  if (/\b(street|address|addr|straße|strasse|adresse|anschrift)\b/.test(n)) return { field: 'street', confidence: 0.9 };
  if (/\b(city|town|ort|stadt|ville|locality|suburb)\b/.test(n)) return { field: 'city', confidence: 0.9 };
  if (/\b(zip|postcode|post code|postal|plz|postleitzahl)\b/.test(n)) return { field: 'postcode', confidence: 0.9 };
  if (/\b(since|joined|first visit|first dinner|customer from|kunde seit|first order|first purchase)\b/.test(n)) return { field: 'since', confidence: 0.85 };
  if (/\b(balance|owes|outstanding|offener betrag|amount due|amount owed|account balance|tab|saldo|solde|debt|owing)\b/.test(n)) return { field: 'owesCents', confidence: 0.85 };
  if (/\b(subscribed|newsletter|opt in|optin|opt_in|marketing|may we write|no emails|permission)\b/.test(n) || /opt.?in/.test(n)) {
    const negativeOptin = /no\s*e ?mail|do not|opt out|optout|unsubscribe/.test(n);
    return { field: 'mayEmail', confidence: 0.85, negativeOptin };
  }
  if (/\bname\b/.test(n)) return { field: 'name', confidence: 0.8 };
  return { field: 'extra', confidence: 0 };
}

function inferColumnsFromHeader(records, headerRecord, headerIndex) {
  const headers = headerRecord.fields.map((h, i) => {
    const t = String(h ?? '').replace(/^\uFEFF/, '').trim();
    return t || `Column ${i + 1}`;
  });
  const C = headers.length;
  const dataRecords = records.filter((r, i) => i > headerIndex && r.fields.length >= 2 && nonEmptyCount(r.fields) > 0);
  const columns = headers.map((heading, index) => {
    const inf = inferFieldFromHeading(heading);
    let field = inf.field;
    const headingNorm = normHeading(heading);
    let negativeOptin = !!inf.negativeOptin || NEGATIVE_OPTIN_WORDS.some(w => headingNorm === normHeading(w) || headingNorm.includes(normHeading(w)));
    if (field === 'extra' && negativeOptin) field = 'mayEmail';
    return {
      index,
      heading,
      field,
      role: field === 'firstName' ? 'first' : field === 'lastName' ? 'last' : null,
      inverted: field === 'mayEmail' ? negativeOptin : false,
      samples: columnSamples(dataRecords, index, 4),
    };
  });
  // Resolve duplicate single fields: keep first mapped, extras become extra
  const used = new Map();
  for (const col of columns) {
    if (col.field === 'extra') continue;
    if (col.field === 'firstName' || col.field === 'lastName') continue;
    if (col.field === 'name') {
      // multiple name columns: if both full name and split? treat additional as extra unless first role?
      if (used.has('name')) { col.field = 'extra'; col.role = null; }
      else used.set('name', col.index);
    } else {
      if (used.has(col.field)) { col.field = 'extra'; col.role = null; }
      else used.set(col.field, col.index);
    }
  }
  // If we have firstName/lastName columns, that's fine. If only one of them, still part of name.
  // If we have a full `name` and also firstName/lastName, drop the split ones to extra? uncommon.
  if (used.has('name') && columns.some(c => c.field === 'firstName' || c.field === 'lastName')) {
    for (const col of columns) if (col.field === 'firstName' || col.field === 'lastName') { col.field = 'extra'; col.role = null; }
  }
  return { columns, headerless: false };
}

function inferColumnsHeaderless(records, C) {
  const rows = records.slice(0, Math.min(records.length, 120));
  const nonEmptyRows = rows.filter(r => nonEmptyCount(r.fields) > 0);
  const n = Math.max(1, nonEmptyRows.length);
  const stats = [];
  for (let i = 0; i < C; i++) {
    let email = 0, phone = 0, date = 0, zip = 0, money = 0, street = 0, city = 0, text = 0, bool = 0, nonempty = 0, alphaName = 0, idlike = 0;
    for (const r of nonEmptyRows) {
      const v = String(r.fields[i] ?? '').trim();
      if (!v) continue;
      nonempty++;
      const fp = valueFingerprint(v);
      if (v.includes('@') && isValidEmail(v)) email++;
      else if (v.includes('@')) email += 0.5;
      if (isValidEmail(v)) { /* counted */ }
      if (/^[\d+().\-\s\/]{7,}$/.test(v) && (v.match(/\d/g) || []).length >= 7 && parseDateValue(v, {}).status !== 'ok') phone++;
      if (parseDateValue(v, {}).status === 'ok' || /^\d{4}\/\d{2}\/\d{2}$/.test(v)) date++;
      else if (/^\d{4,6}$/.test(v)) zip++;
      if (fp === 'money') money++;
      if (isStreetLike(v)) street++;
      if (isCityLike(v)) city++;
      if (fp === 'bool') bool++;
      if (fp === 'text') text++;
      if (fp === 'text' && /[A-Za-zÀ-ÿ]/.test(v)) alphaName++;
      if (/^[A-Za-z]+\d{2,}$/.test(v)) idlike++;
    }
    stats.push({ index: i, email: email / n, phone: phone / n, date: date / n, zip: zip / n, money: money / n, street: street / n, city: city / n, text: text / n, bool: bool / n, alpha: alphaName / n, idlike: idlike / n, nonempty: nonempty / n, samples: columnSamples(rows, i, 4) });
  }
  const assigned = new Map(); // index -> field/role
  const usedFields = new Set();
  const pickBest = (pred, scoreFn) => {
    let best = null, bestScore = 0;
    for (const s of stats) {
      if (assigned.has(s.index)) continue;
      if (!pred(s)) continue;
      const sc = scoreFn(s);
      if (sc > bestScore) { bestScore = sc; best = s; }
    }
    return best;
  };
  // email
  let s = pickBest(x => x.email >= 0.45, x => x.email);
  if (s) { assigned.set(s.index, { field: 'email' }); usedFields.add('email'); }
  // phone
  s = pickBest(x => x.phone >= 0.45, x => x.phone + x.text * 0.05);
  if (s) { assigned.set(s.index, { field: 'phone' }); usedFields.add('phone'); }
  // date / since
  s = pickBest(x => x.date >= 0.45, x => x.date + x.zip * 0.2);
  if (s) { assigned.set(s.index, { field: 'since' }); usedFields.add('since'); }
  // postcode
  s = pickBest(x => x.zip >= 0.45, x => x.zip);
  if (s) { assigned.set(s.index, { field: 'postcode' }); usedFields.add('postcode'); }
  // money
  s = pickBest(x => x.money >= 0.4, x => x.money);
  if (s) { assigned.set(s.index, { field: 'owesCents' }); usedFields.add('owesCents'); }
  // street
  s = pickBest(x => x.street >= 0.35, x => x.street);
  if (s) { assigned.set(s.index, { field: 'street' }); usedFields.add('street'); }
  // name: alpha-ish column near email/phone
  const emailIdx = stats.find(x => assigned.get(x.index)?.field === 'email')?.index;
  const phoneIdx = stats.find(x => assigned.get(x.index)?.field === 'phone')?.index;
  s = pickBest(x => x.alpha >= 0.5 && x.nonempty >= 0.6 && !(x.city >= 0.85 && Math.abs(x.index - (stats.find(y => assigned.get(y.index)?.field === 'postcode')?.index ?? -99)) <= 2),
    x => {
      let sc = x.alpha;
      if (phoneIdx != null && Math.abs(x.index - phoneIdx) === 1) sc += 0.4;
      if (emailIdx != null && Math.abs(x.index - emailIdx) === 1) sc += 0.5;
      if (x.idlike > 0.5) sc -= 0.5;
      return sc;
    });
  if (s) { assigned.set(s.index, { field: 'name' }); usedFields.add('name'); }
  // city: alpha column adjacent to postcode, not street
  const zipIdx = stats.find(x => assigned.get(x.index)?.field === 'postcode')?.index;
  s = pickBest(x => x.alpha >= 0.5 && x.nonempty >= 0.6 && x.city >= 0.6 && !(zipIdx != null && Math.abs(x.index - zipIdx) > 2),
    x => x.city + (zipIdx != null && Math.abs(x.index - zipIdx) <= 1 ? 0.5 : 0));
  if (s) { assigned.set(s.index, { field: 'city' }); usedFields.add('city'); }
  // mayEmail boolean column
  if (!usedFields.has('mayEmail')) {
    s = pickBest(x => x.bool >= 0.45, x => x.bool);
    if (s) { assigned.set(s.index, { field: 'mayEmail' }); usedFields.add('mayEmail'); }
  }
  // optional: if name and another adjacent alpha person-like col before it, split? skip unless strongly adjacent to email/phone
  const columns = [];
  for (let i = 0; i < C; i++) {
    const a = assigned.get(i);
    const field = a ? a.field : 'extra';
    columns.push({
      index: i,
      heading: `Column ${i + 1}`,
      field,
      role: field === 'firstName' ? 'first' : field === 'lastName' ? 'last' : null,
      inverted: false,
      samples: stats[i].samples,
    });
  }
  return { columns, headerless: true };
}

function inferColumnMetadata(records, columns) {
  // detect inverted name columns (e.g. "Last, First") and date contexts
  for (const col of columns) {
    if (col.field === 'name') {
      let commaCount = 0, checked = 0;
      for (const r of records) {
        const v = String(r.fields[col.index] ?? '').trim();
        if (!v) continue;
        checked++;
        if (v.includes(',')) commaCount++;
        if (checked >= 80) break;
      }
      col.invertedName = checked > 0 && commaCount / checked >= 0.5;
      col.dateCtx = null;
    } else if (col.field === 'since') {
      const vals = records.slice(0, 300).map(r => r.fields[col.index]);
      col.dateCtx = inferDateContext(vals);
    }
  }
}

export function parseImportFile(buffer, filename = 'customers.csv') {
  const { text, encoding, encodingLabel } = decodeBuffer(buffer);
  const delimInfo = detectDelimiter(text);
  const delimiter = delimInfo.delimiter;
  const allRecords = delimInfo.records;

  // Determine C (mode of field counts among non-empty multi-cell rows)
  const counts = new Map();
  for (const r of allRecords) {
    if (nonEmptyCount(r.fields) === 0) continue;
    if (r.fields.length < 2) continue;
    counts.set(r.fields.length, (counts.get(r.fields.length) || 0) + 1);
  }
  let C = 1, Ccount = 0;
  for (const [len, c] of counts) {
    if (c > Ccount || (c === Ccount && len > C)) { C = len; Ccount = c; }
  }
  if (!Ccount) {
    // possibly single-column file
    const fc = new Map();
    for (const r of allRecords) {
      if (nonEmptyCount(r.fields) === 0) continue;
      fc.set(r.fields.length, (fc.get(r.fields.length) || 0) + 1);
    }
    for (const [len, c] of fc) if (c > Ccount) { C = len; Ccount = c; }
  }

  // Header detection: search among first non-empty records with length == C
  let headerIndex = -1;
  let headerRecord = null;
  let scan = 0;
  for (let i = 0; i < allRecords.length && scan < 60; i++) {
    const r = allRecords[i];
    if (nonEmptyCount(r.fields) === 0) continue;
    scan++;
    if (r.fields.length !== C && r.fields.length !== C + 1) continue;
    // look ahead to next non-empty multi-cell row
    let nextData = null;
    for (let j = i + 1; j < Math.min(allRecords.length, i + 12); j++) {
      if (nonEmptyCount(allRecords[j].fields) === 0 || allRecords[j].fields.length < 2) continue;
      nextData = allRecords[j];
      break;
    }
    const headerLike = isHeaderLikeRow(r.fields, C);
    if (!headerLike) continue;
    if (r.fields.length !== C) continue;
    // Ensure it isn't actually a preamble title row with length C (rare); require nextData data-like if no words matched strongly
    let nextLooksData = false;
    if (nextData) {
      const fpCounts = nextData.fields.map(valueFingerprint);
      const dataCount = fpCounts.filter(fp => ['email','date','money','phone','zip','street','sci'].includes(fp)).length;
      nextLooksData = dataCount >= 1;
    }
    const cells = r.fields.map(x => String(x ?? '').trim());
    const wordHits = cells.filter(c => {
      const n = normHeading(c);
      return FIELD_LOOKUP.has(n) || HEADER_WORDS.some(w => n === w || n.includes(w));
    }).length;
    if (wordHits >= 1 || nextLooksData) { headerIndex = i; headerRecord = r; break; }
  }

  let columns, headerless, headerCells = null;
  if (headerIndex >= 0) {
    headerCells = headerRecord.fields.map(h => String(h ?? '').replace(/^\uFEFF/, '').trim());
    const inf = inferColumnsFromHeader(allRecords, headerRecord, headerIndex);
    columns = inf.columns;
    headerless = false;
  } else {
    // Headerless: use all non-empty multi-cell data records (excluding obvious furniture later)
    const dataLike = allRecords.filter(r => nonEmptyCount(r.fields) >= 2);
    const cols = inferColumnsHeaderless(dataLike.length ? dataLike : allRecords, C);
    columns = cols.columns;
    headerless = true;
  }

  // Collect preamble texts (single-cell lines before header or first data) for skipping page titles
  const preambleTexts = [];
  for (let i = 0; i < allRecords.length; i++) {
    if (headerIndex >= 0 && i >= headerIndex) break;
    if (headerless && i > 5) break;
    const r = allRecords[i];
    if (r.fields.length === 1 && String(r.fields[0]).trim()) preambleTexts.push(String(r.fields[0]).trim());
  }

  // Filter data records
  const kept = [];
  for (let i = 0; i < allRecords.length; i++) {
    if (i === headerIndex) continue;
    const r = allRecords[i];
    const fields = r.fields;
    const ne = nonEmptyCount(fields);
    if (ne === 0) continue;
    if (headerCells && rowMatchesHeader(fields, headerCells)) continue;
    const furn = isFurnitureRow(fields, preambleTexts, C);
    if (furn.skip) continue;
    if (fields.length === 1 && C > 1) {
      // isolated title / note line outside table
      continue;
    }
    // Before header: ignore preamble records
    if (headerIndex >= 0 && i < headerIndex) continue;
    kept.push({ line: r.line, fields: fields.slice() });
  }

  // Build initial columns api/internal
  inferColumnMetadata(kept, columns);

  const imp = {
    id: null,
    name: filename || 'customers.csv',
    encoding,
    encodingLabel,
    delimiter,
    delimiterLabel: delimiterLabel(delimiter),
    headerless,
    expectedColumns: C,
    columns,
    records: kept,
    edits: new Map(),
    createdAt: Date.now(),
  };
  return imp;
}

// ---------- Align overflow records ----------

function scoreAligned(fields, columns) {
  let score = 0;
  for (const col of columns) {
    const v = String(fields[col.index] ?? '').trim();
    const f = col.field;
    if (!v) { score += 0.15; continue; }
    if (f === 'email') score += (v.includes('@') ? 1 : 0);
    else if (f === 'phone') score += (parsePhone(v).status === 'ok' ? 1 : 0);
    else if (f === 'since') score += (parseDateValue(v, col.dateCtx || {}).status === 'ok' ? 1 : 0);
    else if (f === 'owesCents') score += (parseMoney(v).status !== 'invalid' ? 1 : 0);
    else if (f === 'postcode') score += (/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(v) ? 1 : 0);
    else if (f === 'mayEmail') score += (parseBoolToken(v).status !== 'invalid' ? 1 : 0);
    else if (f === 'street') score += (isStreetLike(v) ? 1 : (/[A-Za-zÀ-ÿ]/.test(v) ? 0.4 : 0));
    else if (f === 'city') score += (isCityLike(v) ? 1 : 0.2);
    else if (f === 'name' || f === 'firstName' || f === 'lastName') score += (/[A-Za-zÀ-ÿ]/.test(v) && !v.includes('@') ? 0.8 : 0);
    else score += 0.5;
  }
  return score;
}

function alignRecordFields(fields, columns, expectedCount) {
  if (fields.length === expectedCount) return fields.slice();
  if (fields.length < expectedCount) {
    const out = fields.slice();
    while (out.length < expectedCount) out.push('');
    return out;
  }
  const extra = fields.length - expectedCount;
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < expectedCount; k++) {
    const merged = fields.slice(k, k + extra + 1).join(',');
    const cand = fields.slice(0, k).concat([merged], fields.slice(k + extra + 1));
    let sc = scoreAligned(cand, columns);
    // slight preference for merging in street/name columns
    const col = columns.find(c => c.index === k);
    if (col && ['street', 'name', 'firstName', 'lastName', 'city'].includes(col.field)) sc += 0.25;
    if (!best || sc > bestScore) { best = cand; bestScore = sc; }
  }
  return best || fields.slice(0, expectedCount);
}

// ---------- Row parsing / validation ----------

function invertNameIfNeeded(raw, col) {
  let s = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  if (col && col.invertedName && s.includes(',')) {
    const idx = s.indexOf(',');
    const last = s.slice(0, idx).trim();
    const rest = s.slice(idx + 1).trim();
    if (rest) s = `${rest} ${last}`.trim();
  }
  return s || null;
}

function cleanText(raw) {
  const s = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return s || null;
}

function parseCombinedAddress(raw) {
  const s = String(raw ?? '');
  if (!s.includes('\n') && !s.includes('\r')) return null;
  const lines = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const last = lines[lines.length - 1];
  let postcode = null, city = null;
  let m = last.match(/^(.*?)[\s,]+([A-Za-z0-9][A-Za-z0-9 -]{2,9})$/);
  if (m) {
    const candidate = m[2].trim();
    if (/^\d{4,6}$/.test(candidate) || /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i.test(candidate)) {
      postcode = candidate;
      city = m[1].trim() || null;
    }
  }
  if (!postcode) {
    m = last.match(/^(.*?)[,\s]+(\d{4,6})$/);
    if (m) { postcode = m[2]; city = m[1].trim() || null; }
  }
  if (!postcode && lines.length >= 2) {
    // last line might just be city, with postcode at end of previous
    return null;
  }
  if (!postcode) return null;
  const street = lines.slice(0, -1).join(', ').trim();
  return { street: street || null, city, postcode };
}

export function buildParsedImport(imp) {
  const columns = imp.columns;
  const outRows = [];
  const extraCols = columns.filter(c => c.field === 'extra');
  for (const rec of imp.records) {
    const aligned = alignRecordFields(rec.fields, columns, imp.expectedColumns);
    // gather raw per semantic
    let nameParts = { first: null, last: null, full: null };
    let fullNameCol = null;
    const rawByField = {};
    const extraRaw = {};
    const colValueByKey = {};
    for (const col of columns) {
      const raw = String(aligned[col.index] ?? '');
      colValueByKey[col.index] = raw;
      if (col.field === 'firstName') nameParts.first = cleanText(raw);
      else if (col.field === 'lastName') nameParts.last = cleanText(raw);
      else if (col.field === 'name') {
        fullNameCol = col;
        nameParts.full = invertNameIfNeeded(raw, col);
      } else if (col.field === 'extra') {
        const heading = col.heading;
        extraRaw[heading] = cleanText(raw);
      } else {
        if (!(col.field in rawByField)) rawByField[col.field] = raw;
        else if (String(raw).trim() && !String(rawByField[col.field]).trim()) rawByField[col.field] = raw;
      }
    }
    // overlays from PATCH edits
    const edit = imp.edits.get(rec.line) || null;
    const edited = {};
    if (edit) {
      for (const [key, val] of edit.entries()) {
        let targetField = key;
        let targetExtra = null;
        if (!['name','email','phone','street','city','postcode','since','owesCents','mayEmail','firstName','lastName','contact'].includes(key)) {
          const col = columns.find(c => c.heading === key || normHeading(c.heading) === normHeading(key));
          if (col) {
            if (col.field === 'extra') targetExtra = col.heading;
            else if (col.field === 'firstName' || col.field === 'lastName') targetField = col.field;
            else targetField = col.field;
          } else {
            // might be extra heading
            if (columns.some(c => c.field === 'extra' && (c.heading === key || normHeading(c.heading) === normHeading(key)))) targetExtra = key;
            else targetExtra = key;
          }
        }
        if (targetExtra) extraRaw[targetExtra] = cleanText(val);
        else {
          if (targetField === 'firstName') { nameParts.first = cleanText(val); edited.firstName = true; }
          else if (targetField === 'lastName') { nameParts.last = cleanText(val); edited.lastName = true; }
          else if (targetField === 'name') { nameParts.full = cleanText(val); edited.name = true; }
          else if (targetField === 'contact') {
            const v = String(val ?? '').trim();
            if (v.includes('@')) { rawByField.email = v; edited.email = true; }
            else { rawByField.phone = v; edited.phone = true; }
          } else {
            rawByField[targetField] = String(val ?? '');
            edited[targetField] = true;
          }
        }
      }
    }
    // combine name
    let name = null;
    if (nameParts.full) name = nameParts.full;
    else {
      const comb = [nameParts.first, nameParts.last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (comb) name = comb;
    }
    if (edited.name && nameParts.full) name = nameParts.full;
    // parse fields
    const editedStreet = !!edited.street;
    const rawStreetVal = rawByField.street != null ? String(rawByField.street) : '';
    const combinedAddr = (!editedStreet && rawByField.city == null && rawByField.postcode == null) ? parseCombinedAddress(rawStreetVal) : null;
    const streetVal = combinedAddr ? combinedAddr.street : cleanText(rawStreetVal);
    const cityVal = cleanText(rawByField.city) || (combinedAddr ? combinedAddr.city : null);
    const postcodeVal = cleanText(rawByField.postcode) || (combinedAddr ? combinedAddr.postcode : null);
    const values = {
      name: name || null,
      email: null, phone: null, street: streetVal,
      city: cityVal, postcode: postcodeVal,
      since: null, owesCents: null, mayEmailKnown: false, mayEmailValue: false,
      extra: {},
    };
    for (const col of extraCols) {
      const h = col.heading;
      values.extra[h] = extraRaw[h] != null ? extraRaw[h] : null;
    }
    // Any edited extra keys not in columns
    for (const [k, v] of Object.entries(extraRaw)) if (!(k in values.extra)) values.extra[k] = v;
    const issues = [];
    let emailRaw = rawByField.email != null ? String(rawByField.email) : '';
    let phoneRaw = rawByField.phone != null ? String(rawByField.phone) : '';
    let sinceRaw = rawByField.since != null ? String(rawByField.since) : '';
    let owesRaw = rawByField.owesCents != null ? String(rawByField.owesCents) : '';
    let mayRaw = rawByField.mayEmail != null ? String(rawByField.mayEmail) : '';
    const mayCol = columns.find(c => c.field === 'mayEmail');
    const mayColExists = !!mayCol;
    const mayInverted = !!(mayCol && mayCol.inverted);

    if (!name) {
      issues.push({ field: 'name', reason: 'This row has no name — type one in', raw: '' });
    }
    // email
    const emailTrim = emailRaw.trim();
    if (emailTrim) {
      if (isValidEmail(emailTrim)) values.email = normalizeEmail(emailTrim);
      else issues.push({ field: 'email', reason: `"${emailTrim}" doesn't look like an email address`, raw: emailTrim });
    }
    // phone
    const phoneParsed = parsePhone(phoneRaw);
    if (phoneParsed.status === 'ok') values.phone = phoneParsed.value;
    else if (phoneParsed.status === 'sci') issues.push({ field: 'phone', reason: `"${phoneRaw.trim()}" was shortened by the spreadsheet — type the full number`, raw: phoneRaw.trim() });
    else if (phoneParsed.status === 'invalid') issues.push({ field: 'phone', reason: phoneParsed.reason || `"${phoneRaw.trim()}" doesn't look like a phone number`, raw: phoneRaw.trim() });
    // missing contact only if neither cell had any content (if invalid cell exists, its issue already blocks)
    if (!emailTrim && !phoneRaw.trim() && !edited.contact) {
      issues.push({ field: 'email', reason: 'Needs an email address or phone number — add one', raw: '' });
    }
    // since
    const sinceTrim = sinceRaw.trim();
    if (sinceTrim) {
      const d = parseDateValue(sinceTrim, (columns.find(c => c.field === 'since')?.dateCtx) || {});
      if (d.status === 'ok') values.since = d.value;
      else issues.push({ field: 'since', reason: d.reason || `"${sinceTrim}" isn't a real date`, raw: sinceTrim });
    }
    // owesCents
    const owesTrim = owesRaw.trim();
    if (owesTrim) {
      const m = parseMoney(owesTrim);
      if (m.status === 'ok') values.owesCents = m.value;
      else if (m.status === 'empty') values.owesCents = null;
      else issues.push({ field: 'owesCents', reason: m.reason || `"${owesTrim}" isn't an amount we can read`, raw: owesTrim });
    }
    // mayEmail
    if (mayColExists || edited.mayEmail) {
      if (edited.mayEmail) {
        const b = parseBoolToken(mayRaw);
        if (b.status === 'ok') { values.mayEmailKnown = true; values.mayEmailValue = b.value; }
        else if (b.status === 'empty') { /* empty says nothing */ }
        else issues.push({ field: 'mayEmail', reason: `"${mayRaw.trim()}" isn't a clear yes or no`, raw: mayRaw.trim() });
      } else {
        const token = parseBoolToken(mayRaw);
        if (token.status === 'empty') {
          if (mayInverted) { values.mayEmailKnown = true; values.mayEmailValue = true; }
          else { values.mayEmailKnown = false; values.mayEmailValue = false; }
        } else if (token.status === 'ok') {
          values.mayEmailKnown = true;
          values.mayEmailValue = mayInverted ? !token.value : token.value;
        } else {
          issues.push({ field: 'mayEmail', reason: `"${mayRaw.trim()}" isn't a clear yes or no`, raw: mayRaw.trim() });
        }
      }
    }
    // dedupe issues by field, sort by priority
    const priority = { name: 0, contact: 1, email: 2, phone: 3, since: 4, owesCents: 5, mayEmail: 6 };
    issues.sort((a, b) => (priority[a.field] ?? 9) - (priority[b.field] ?? 9));
    const seenFields = new Set();
    const uniqIssues = [];
    for (const iss of issues) {
      if (seenFields.has(iss.field)) continue;
      seenFields.add(iss.field);
      uniqIssues.push(iss);
    }
    const waiting = uniqIssues.length > 0;
    outRows.push({
      line: rec.line,
      rawFields: aligned,
      values,
      issues: uniqIssues,
      waiting,
      hadMayColumn: mayColExists,
    });
  }
  return outRows;
}

// ---------- Book / merge / simulation ----------

export function makeCustomerFromRow(row, id) {
  return {
    id,
    name: row.values.name,
    email: row.values.email,
    phone: row.values.phone,
    street: row.values.street,
    city: row.values.city,
    postcode: row.values.postcode,
    since: row.values.since,
    owesCents: row.values.owesCents,
    mayEmailKnown: row.values.mayEmailKnown,
    mayEmailValue: row.values.mayEmailValue,
    extra: { ...row.values.extra },
  };
}

export function outputCustomer(c) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    street: c.street,
    city: c.city,
    postcode: c.postcode,
    since: c.since,
    owesCents: c.owesCents,
    mayEmail: !!(c.mayEmailKnown && c.mayEmailValue),
    extra: c.extra ? { ...c.extra } : {},
  };
}

export function cloneCustomer(c) {
  return { ...c, extra: c.extra ? { ...c.extra } : {} };
}

function customerOutputComparable(c) {
  return JSON.stringify(outputCustomer(c));
}

export function makeLookups(book) {
  const mapE = new Map(); // name|email -> Set(ids)
  const mapP = new Map(); // name|phone -> Set(ids)
  const add = (map, key, id) => {
    if (!key) return;
    let set = map.get(key);
    if (!set) { set = new Set(); map.set(key, set); }
    set.add(id);
  };
  const remove = (map, key, id) => {
    if (!key) return;
    const set = map.get(key);
    if (set) { set.delete(id); if (set.size === 0) map.delete(key); }
  };
  for (const c of book.values()) {
    const nk = normNameKey(c.name);
    if (c.email) add(mapE, nk + '|' + c.email, c.id);
    if (c.phone) add(mapP, nk + '|' + c.phone, c.id);
  }
  return { mapE, mapP, add, remove };
}

export function lookupIndex(book, lookups, row) {
  const nk = normNameKey(row.values.name);
  if (row.values.email) {
    const kE = nk + '|' + row.values.email;
    const sE = lookups.mapE.get(kE);
    if (sE && sE.size) {
      for (const id of sE) { if (book.has(id)) return id; }
    }
    // fall back to an existing phone match only if that customer has no email (or row no email)
    if (row.values.phone) {
      const kP = nk + '|' + row.values.phone;
      const sP = lookups.mapP.get(kP);
      if (sP && sP.size) {
        for (const id of sP) {
          const c = book.get(id);
          if (c && !c.email) return id;
        }
      }
    }
    return null;
  }
  if (row.values.phone) {
    const kP = nk + '|' + row.values.phone;
    const sP = lookups.mapP.get(kP);
    if (sP && sP.size) {
      for (const id of sP) if (book.has(id)) return id;
    }
  }
  return null;
}

export function updateLookupForChange(book, lookups, oldC, newC) {
  if (!oldC) {
    const nk = normNameKey(newC.name);
    if (newC.email) lookups.add(lookups.mapE, nk + '|' + newC.email, newC.id);
    if (newC.phone) lookups.add(lookups.mapP, nk + '|' + newC.phone, newC.id);
    return;
  }
  const oldNk = normNameKey(oldC.name);
  const newNk = normNameKey(newC.name);
  if (oldNk !== newNk || oldC.email !== newC.email) {
    if (oldC.email) lookups.remove(lookups.mapE, oldNk + '|' + oldC.email, oldC.id);
    if (newC.email) lookups.add(lookups.mapE, newNk + '|' + newC.email, newC.id);
  }
  if (oldNk !== newNk || oldC.phone !== newC.phone) {
    if (oldC.phone) lookups.remove(lookups.mapP, oldNk + '|' + oldC.phone, oldC.id);
    if (newC.phone) lookups.add(lookups.mapP, newNk + '|' + newC.phone, newC.id);
  }
}

export function mergeRowIntoCustomer(customer, row) {
  const v = row.values;
  if (v.name != null) customer.name = v.name;
  if (v.email != null) customer.email = v.email;
  if (v.phone != null) customer.phone = v.phone;
  if (v.street != null) customer.street = v.street;
  if (v.city != null) customer.city = v.city;
  if (v.postcode != null) customer.postcode = v.postcode;
  if (v.since != null) customer.since = v.since;
  if (v.owesCents != null) customer.owesCents = v.owesCents;
  if (v.mayEmailKnown) {
    customer.mayEmailKnown = true;
    customer.mayEmailValue = v.mayEmailValue;
  }
  if (!customer.extra) customer.extra = {};
  for (const [k, val] of Object.entries(v.extra || {})) {
    if (val != null) customer.extra[k] = val;
  }
}

export function simulateImport(imp, book, opts = {}) {
  const parsedRows = opts.parsedRows || buildParsedImport(imp);
  const draft = new Map();
  for (const [id, c] of book.entries()) draft.set(id, cloneCustomer(c));
  const lookups = makeLookups(draft);
  const originalBook = book;
  const touchedIds = new Set();
  const newIds = new Set();
  const freshIds = []; // ids created in order
  let tempCounter = 0;
  const allocateId = (row) => {
    if (opts.realIds) {
      return opts.allocateId ? opts.allocateId(row) : null;
    }
    tempCounter++;
    return `new:${tempCounter}`;
  };
  let rowNew = 0, rowJoinedExisting = 0, rowJoinedNew = 0, rowWaiting = 0;
  for (const row of parsedRows) {
    if (row.waiting) { rowWaiting++; continue; }
    const matchId = lookupIndex(draft, lookups, row);
    if (matchId != null) {
      const before = cloneCustomer(draft.get(matchId));
      const isNewHere = newIds.has(matchId);
      mergeRowIntoCustomer(draft.get(matchId), row);
      updateLookupForChange(draft, lookups, before, draft.get(matchId));
      touchedIds.add(matchId);
      if (isNewHere) rowJoinedNew++;
      else rowJoinedExisting++;
      row._matchId = matchId;
      row._createdNew = false;
    } else {
      const id = allocateId(row);
      const cust = makeCustomerFromRow(row, id);
      draft.set(id, cust);
      newIds.add(id);
      freshIds.push(id);
      updateLookupForChange(draft, lookups, null, cust);
      touchedIds.add(id);
      rowNew++;
      row._matchId = id;
      row._createdNew = true;
    }
  }
  // compute changed pre-existing
  const changedIds = [];
  for (const id of touchedIds) {
    if (newIds.has(id) || !originalBook.has(id)) continue;
    const before = originalBook.get(id);
    const after = draft.get(id);
    if (customerOutputComparable(before) !== customerOutputComparable(after)) changedIds.push(id);
  }
  const waitingRows = parsedRows.filter(r => r.waiting);
  const waitingList = waitingRows.map(r => {
    const iss = r.issues[0] || { field: 'name', reason: 'Needs attention' };
    return { line: r.line, field: iss.field, reason: iss.reason };
  });
  const stats = {
    totalRows: parsedRows.length,
    added: freshIds.length,
    changed: changedIds.length,
    waiting: waitingRows.length,
    rowNew,
    rowJoined: rowJoinedExisting + rowJoinedNew,
    rowJoinedExisting,
    rowJoinedNew,
    rowWaiting,
  };
  return { parsedRows, draft, lookups, touchedIds, newIds, freshIds, changedIds, waitingList, waitingRows, stats };
}

export function commitImportToBook(imp, bookStore, parsedRows, allocateId) {
  // mutate bookStore.book directly by applying good rows in order, using real ids
  const book = bookStore.book;
  const lookups = makeLookups(book);
  const originalBookSnapshots = new Map(); // id -> original customer before this event (for reporting only)
  const beforeIds = new Set(book.keys());
  let added = 0, changedRows = 0;
  const touchedExisting = new Set();
  let waiting = 0;
  const createdIds = [];
  for (const row of parsedRows) {
    if (row.waiting) { waiting++; continue; }
    const matchId = lookupIndex(book, lookups, row);
    if (matchId != null) {
      const existing = book.get(matchId);
      if (!beforeIds.has(matchId)) {
        // created earlier in this same event: just merge
      } else {
        touchedExisting.add(matchId);
        if (!originalBookSnapshots.has(matchId)) originalBookSnapshots.set(matchId, customerOutputComparable(existing));
      }
      const before = cloneCustomer(existing);
      mergeRowIntoCustomer(existing, row);
      updateLookupForChange(book, lookups, before, existing);
    } else {
      const id = allocateId(row);
      const cust = makeCustomerFromRow(row, id);
      book.set(id, cust);
      updateLookupForChange(book, lookups, null, cust);
      added++;
      createdIds.push(id);
    }
  }
  for (const id of touchedExisting) {
    const beforeStr = originalBookSnapshots.get(id);
    const afterStr = customerOutputComparable(book.get(id));
    if (beforeStr !== afterStr) changedRows++;
  }
  return { added, changed: changedRows, waiting, createdIds, touchedExisting: [...touchedExisting] };
}
