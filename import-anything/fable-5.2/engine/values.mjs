// Reading one cell. Each reader gives { value } or { problem: { kind, reason, suggestion? } }.
// It never guesses: what can't be read makes the row wait, with the reason in plain words.
import { norm, YES, NO, MONTH } from './words.mjs';

export const clean = s => String(s ?? '').replace(/[\u00a0\u2007\u202f\u2009\u200a]/g, ' ').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
export const oneLine = s => clean(s).replace(/\s*\n\s*/g, ' ');

const NOTHING = /^([-–—_.]{1,4}|n\/a|n\.a\.?|n\.v\.|k\.a\.|s\/o|s\.o\.|null|nil|none|\(none\)|\(null\)|\(blank\)|\(empty\)|blank|empty|unknown|not known|not given|not set|keine?|keine angabe|unbekannt|leer|aucune?|inconnue?|vide|ninguno|ninguna|desconocido|nessuno|nessuna|sconosciuto|geen|onbekend|ingen|ukendt|okänd|brak|nieznany|žádný|nenhum|desconhecido)$/i;
export const isNothing = s => NOTHING.test(s);

const SHEET_ERROR = /^#(n\/?a|ref|value|name|div\/0|null|num|nv|wert|bezug|valeur|valor|verw|verwijzing|waarde|nom|nombre|rif|valore|nome|calc|spill|field|getting_data|error)[!?]?$/i;
export const isHashes = s => /^#{3,}$/.test(s);
export function sheetError(s) {
  if (SHEET_ERROR.test(s)) return { kind: 'sheet-error', reason: `It says ${s}. That is what a spreadsheet writes when it has lost what was there.` };
  if (isHashes(s)) return { kind: 'sheet-error', reason: `It says ${s}. The spreadsheet’s column was too narrow, and the real value was lost when it was saved.` };
  return null;
}
const lostLetter = s => /\ufffd/.test(s) || /\p{L}\?\p{Ll}/u.test(s);
const LOST = s => ({ kind: 'lost-letter', reason: `A letter was lost in “${s.replace(/\ufffd/g, '▯')}” before the file got here.` });

export const SCI = /^[+-]?\d([.,]\d+)?\s?e\s?\+?\s?\d{1,3}$/i;
// 5.557125703E+09 still has every digit; 5.55713E+09 does not.
export function sciWhole(s) {
  const m = /^\+?(\d)(?:[.,](\d+))?\s?e\s?\+?\s?(\d{1,3})$/i.exec(s);
  if (!m) return null;
  const dec = m[2] || '', e = +m[3];
  return dec.length === e ? m[1] + dec : null;
}

// ---------- text

export function readText(raw) {
  const s = clean(raw);
  if (!s || isNothing(s)) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  if (lostLetter(s)) return { problem: LOST(s) };
  return { value: s.replace(/\s*\n\s*/g, ', ') };
}

export function readName(raw) {
  const s = oneLine(raw);
  if (!s || isNothing(s)) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  if (lostLetter(s)) return { problem: LOST(s) };
  if (!/\p{L}/u.test(s)) return { problem: { kind: 'not-a-name', reason: `“${s}” isn’t a name.` } };
  if (/@/.test(s)) return { problem: { kind: 'not-a-name', reason: `“${s}” looks like an e-mail address, not a name.` } };
  return { value: s };
}

const SUFFIX = /^(jr|sr|jnr|snr|ii|iii|iv|phd|md|esq|junior|senior)\.?$/i;
// "Mrs. Karen Weiss" stays written that way, but she is the same person as Karen Weiss.
const TITLE = /^(mr|mrs|ms|miss|mx|dr|prof|rev|sir|herrn?|frau|hr|mme|mlle|m\.|monsieur|madame|sr\.?|sra|srta|señor|señora|sig|sig\.ra|sig\.na|signor|signora|dhr|mevr|mw|meneer|mevrouw|dott|dott\.ssa|dra|senhor|senhora|pan|paní|pani|fru|herre?)\.?$/i;
export function splitTitle(s) {
  const w = s.split(' '), t = []; while (w.length > 2 && TITLE.test(w[0]) || (w.length === 2 && t.length === 0 && TITLE.test(w[0]) && /\.$/.test(w[0]))) t.push(w.shift());
  return { title: t.join(' '), name: w.join(' ') };
}
const FIRM = /^(inc|ltd|llc|llp|plc|co|corp|gmbh|kg|ag|ohg|sa|sas|sarl|srl|spa|bv|nv|as|ab|oy|limited|e\.?\s?k)\.?$/i;
// "Blanchard, Wanda" is turned round wherever it turns up. "Page Ltd, The" too; "Moor, Ltd" isn't.
export const isFlipped = s => { const m = /^([^,]+),\s*([^,\d]+)$/.exec(s); return !!m && !SUFFIX.test(m[2]) && !FIRM.test(m[2]) && m[2].split(' ').length <= 3; };
export function flipComma(s) {
  const parts = s.split(',').map(x => x.trim()).filter(Boolean);
  if (parts.length < 2) return s.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const [last, ...rest] = parts;
  if (SUFFIX.test(rest[0]) && rest.length === 1) return `${last} ${rest[0]}`;
  const suffix = rest.length > 1 && SUFFIX.test(rest[rest.length - 1]) ? ' ' + rest.pop() : '';
  return `${rest.join(' ')} ${last}${suffix}`;
}
// "Blanchard Wanda", when the file writes everybody that way round
export function flipWords(s, mailLocal) {
  const w = s.split(' ');
  if (w.length < 2) return s;
  if (w.length === 2) return `${w[1]} ${w[0]}`;
  // more than two words: the e-mail address may say which are the first names
  if (mailLocal) {
    for (let k = 1; k < w.length; k++) {
      const first = norm(w.slice(k).join('')).replace(/ /g, ''), last = norm(w.slice(0, k).join('')).replace(/ /g, '');
      if (first && last && mailLocal.replace(/[^a-z]/g, '').startsWith(first + last)) return `${w.slice(k).join(' ')} ${w.slice(0, k).join(' ')}`;
    }
  }
  return `${w[w.length - 1]} ${w.slice(0, -1).join(' ')}`;
}

// ---------- e-mail

const MAIL = /^[\p{L}\p{N}!#$%&'*+/=?^_`{|}~-]+(\.[\p{L}\p{N}!#$%&'*+/=?^_`{|}~-]+)*@([\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}[\p{L}\p{N}-]*\p{L}$/u;
export const goodMail = s => MAIL.test(s) && s.length < 255;

export function readEmail(raw, ctx = {}) {
  let s = oneLine(raw);
  if (!s || isNothing(s)) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  s = s.replace(/^mailto:\s*/i, '').replace(/[;,]+$/, '').trim();
  const angled = /<([^<>\s]+@[^<>\s]+)>$/.exec(s); if (angled) s = angled[1];
  s = s.replace(/^["'<]+|["'>]+$/g, '');
  if (goodMail(s)) return { value: s };
  const many = s.split(/\s*[;,/|]\s*|\s+/).filter(Boolean);
  if (many.length > 1 && many.every(goodMail)) return { value: many[0], more: many.slice(1) };

  const domains = ctx.domains || [];
  const try_ = t => goodMail(t) ? t : undefined;
  const P = (kind, reason, suggestion) => ({ problem: { kind, reason, suggestion } });
  if (isNo(s)) return P('email-words', `“${s}” isn’t an e-mail address.`);
  const at = /^(\S+)\s*[\s([{]\s*(?:at|bei|chez|arroba|chiocciola|snabel-?a|snabela|zavinac|malpa)\s*[\s)\]}]\s*(\S+)$/i.exec(s);
  if (at) return P('email-at', `“${s}” has the word “at” where the @ should be.`, try_(`${at[1]}@${at[2]}`.replace(/\s*[([{]\s*(dot|punkt|point|punto)\s*[)\]}]\s*/gi, '.')));
  if (/@\s*@/.test(s)) return P('email-two-ats', `“${s}” has two @ signs.`, try_(s.replace(/(@\s*)+/g, '@')));
  if (/@/.test(s)) {
    if ((s.match(/@/g) || []).length > 1) return P('email-two-ats', `“${s}” has more than one @ sign.`);
    const [local, dom = ''] = s.split('@');
    if (/\s/.test(s)) return P('email-space', `“${s}” has a space in it.`, try_(s.replace(/\s+/g, '')));
    if (!local) return P('email-broken', `“${s}” has nothing in front of the @.`);
    if (!dom) return P('email-cut', `“${s}” stops after the @.`);
    if (/,/.test(dom)) return P('email-comma', `“${s}” has a comma where a dot should be.`, try_(s.replace(/,+/g, '.')));
    if (/\.\./.test(s)) return P('email-dots', `“${s}” has two dots in a row.`, try_(s.replace(/\.{2,}/g, '.')));
    const stem = dom.replace(/\.+$/, '').toLowerCase();
    const whole = domains.filter(d => d === stem || (stem.length >= 3 && d.startsWith(stem + '.')) || (stem.includes('.') && d.startsWith(stem)));
    if (!/\.\p{L}{2,}$/u.test(dom)) return P('email-cut', `“${s}” is cut off at the end.`, whole.length === 1 ? try_(`${local}@${whole[0]}`) : undefined);
    if (/\.$/.test(local) || /^\./.test(local)) return P('email-broken', `“${s}” has a dot right next to the @ or at the start.`);
    return P('email-broken', `“${s}” isn’t written the way an e-mail address is.`);
  }
  if (phoneDigits(s).length >= 7 && !/\p{L}/u.test(s)) return P('email-words', `“${s}” looks like a phone number, not an e-mail address.`);
  if (/^(www\.|https?:)/i.test(s)) return P('email-words', `“${s}” is a web page, not an e-mail address.`);
  if (/\s/.test(s)) return P('email-words', `“${s}” isn’t an e-mail address.`);
  const glued = domains.find(d => s.toLowerCase().endsWith(d) && s.length > d.length + 1);
  return P('email-no-at', `“${s}” has no @ in it${glued ? '' : ', and nothing after the name'}.`, glued ? try_(s.slice(0, -glued.length).replace(/[.\s]$/, '') + '@' + glued) : undefined);
}
const isNo = s => NO.has(norm(s));

// ---------- phone

export const phoneDigits = s => String(s).replace(/\D/g, '');
const CC = ['1', '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '351', '352', '353', '354', '358', '359', '370', '371', '372', '385', '386', '420', '421', '60', '61', '64', '81', '86', '90', '91', '52', '55', '7'];
// The same number, however it was typed.
export function phoneKey(s) {
  let t = String(s).replace(/,?\s*\b(ext|extn|extension|x|poste|dw|durchwahl|int|toestel)\.?\s*:?\s*\d{1,6}$/i, '').trim();
  const plus = /^\(?\s*(\+|00)/.test(t);
  t = t.replace(/\(0\)/, '');
  let d = phoneDigits(t);
  if (plus) {
    if (/^\(?\s*00/.test(t)) d = d.replace(/^00/, '');
    const cc = CC.filter(c => d.startsWith(c)).sort((a, b) => b.length - a.length)[0];
    if (cc) d = d.slice(cc.length);
  } else if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d.replace(/^0+/, '');
}

const LABEL = /^(?:(?:tel(?:ephone|efon|efono)?|phone|ph|mob(?:ile|il)?|cell(?:phone)?|handy|tél|home|work|main|office|fax|privat|geschäftlich|[tmphw])\s*[.:]+\s*|(?:tel(?:ephone|efon)?|phone|mobile|cell|home|work|handy)\s+)(?=[\d+(])/i;
export const bareLabel = s => s.replace(LABEL, '');
export function readPhone(raw, ctx = {}) {
  let s = oneLine(raw);
  if (!s || isNothing(s)) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  const P = (kind, reason, suggestion) => ({ problem: { kind, reason, suggestion } });
  if (SCI.test(s)) {
    const whole = sciWhole(s);
    if (whole && whole.length >= 7) return { value: whole };
    return P('phone-ruined', `The spreadsheet turned this number into ${s}. The last digits are gone.`);
  }
  s = bareLabel(s).replace(/^'/, '');
  if (/^\d{7,15}\.0+$/.test(s)) s = s.replace(/\.0+$/, '');
  if (/@/.test(s)) return P('phone-words', `“${s}” is an e-mail address, not a phone number.`);
  const main = s.replace(/\s*(,?\s*\b(ext|extn|extension|x|poste|dw|durchwahl|int|toestel)\.?\s*:?\s*\d{1,6})$/i, '').replace(/\s*\((home|work|mobile|cell|mob|office|shop|privat|mobil|h|w|m)\)$/i, '');
  // two numbers in one cell
  const two = main.split(/\s*(?:[;,&|]|\bor\b|\boder\b|\bou\b|\band\b|\s\/\s|\/(?=\s*[(+]))\s*/i).filter(Boolean);
  if (two.length > 1 && two.every(t => phoneDigits(t).length >= 7 && /^[+(]?[\d\s().\/+-]+$/.test(t))) return { value: two[0].trim(), more: two.slice(1) };
  if (!/^[+(]?[\d\s().,/·+'–-]+$/.test(main)) {
    // "(555) 606-4455, ask for Jo": one whole number and some words. All of it is kept.
    const nums = main.match(/[+(]?\d[\d\s().\/-]{5,}\d/g) || [];
    if (nums.length === 1 && phoneDigits(nums[0]).length >= 7 && phoneDigits(nums[0]).length <= 15 && phoneDigits(main).length === phoneDigits(nums[0]).length && main.length < 60) return { value: s };
    if (nums.length > 1 && nums.every(n => phoneDigits(n).length >= 7)) return { value: nums[0].trim(), more: nums.slice(1).map(x => x.trim()) };
    return P('phone-words', `“${s}” isn’t a phone number.`);
  }
  const d = phoneDigits(main);
  if (!d || /^0+$/.test(d)) return P('phone-short', `“${s}” isn’t a phone number.`);
  if (d.length < 6) return P('phone-short', `“${s}” is too short to be a phone number.`);
  if (d.length > 15) return P('phone-long', `“${s}” has too many digits to be a phone number.`);
  if (ctx.tenDigits && !/^\s*(\+(?!1)|00)/.test(main)) {
    const n = d.length === 11 && d[0] === '1' ? 10 : d.length;
    if (n !== 10 && n !== 7) return P(n < 10 ? 'phone-short' : 'phone-long', n < 10 ? `“${s}” is missing ${n < 7 ? 'digits' : 10 - n === 1 ? 'a digit' : 10 - n + ' digits'}. The others here have ten.` : `“${s}” has ${n} digits. The others here have ten.`);
  }
  return { value: s };
}

// ---------- dates

const iso = (y, m, d) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export const realDate = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(2000, m, 0)).getUTCDate() && d <= new Date(Date.UTC(y, m, 0)).getUTCDate() && y >= 1900 && y <= 2100;
export const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const sayDate = v => { const [y, m, d] = v.split('-').map(Number); return `${d} ${MONTH_NAMES[m]} ${y}`; };
export const thisYear = () => Math.max(new Date().getFullYear(), 2026);
const century = yy => yy + (2000 + yy > thisYear() + 1 ? 1900 : 2000);
export const fromSerial = n => { const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };

const stripTime = s => s.replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s+(GMT|UTC)\s*[+-]\d{2}:?\d{2}(\s*\(.*\))?$/i, '').replace(/[T\s,]+(um\s+|à\s+|at\s+)?\d{1,2}[:.h]\d{2}([:.]\d{2}([.,]\d+)?)?\s*(am|pm|a\.m\.|p\.m\.|uhr)?\s*(z|[+-]\d{2}:?\d{2}|\(?[a-z]{3,5}\)?)?\s*$/i, '').trim();

// What a cell looks like, before deciding which number is the day.
export function dateParts(raw) {
  let s = oneLine(raw);
  if (!s) return null;
  if (/^\d{8}\d{6}$/.test(s)) s = s.slice(0, 8);
  s = stripTime(s);
  let m;
  if ((m = /^(\d{4})\s?[-/. ]\s?(\d{1,2})\s?[-/. ]\s?(\d{1,2})\.?$/.exec(s))) return { form: 'ymd', a: +m[1], b: +m[2], c: +m[3] };
  if ((m = /^(\d{1,2})\s?([-/. ])\s?(\d{1,2})\s?[-/. ]\s?(\d{4}|'?\d{2})\.?$/.exec(s))) return { form: 'num', sep: m[2], a: +m[1], b: +m[3], c: m[4].length === 4 ? +m[4] : +m[4].replace("'", ''), short: m[4].length !== 4, w: m[1].length };
  if (/^(19|20)\d{6}$/.test(s)) return { form: 'ymd', a: +s.slice(0, 4), b: +s.slice(4, 6), c: +s.slice(6), solid: true };
  if (/^\d{5}([.,]\d+)?$/.test(s)) { const n = parseFloat(s.replace(',', '.')); return { form: 'serial', n }; }
  // words: 23 May 2012, May 23rd, 2012, 23-mai-12, 2012 May 23
  const t = norm(s).split(' ').filter(w => !/^(de|del|den|of|the|di|le|el|er|am|d)$/.test(w));
  if (t.length >= 3 && t.length <= 5) {
    const mi = t.findIndex(w => MONTH.has(w));
    if (mi >= 0) {
      const nums = t.filter((_, i) => i !== mi).map(w => w.replace(/^(\d+)(st|nd|rd|th|er|e|o|a)$/, '$1')).filter(w => /^\d+$/.test(w));
      if (nums.length === 2) {
        const mo = MONTH.get(t[mi]);
        if (nums[0].length === 4) return { form: 'word', y: +nums[0], m: mo, d: +nums[1] };
        if (nums[1].length === 4) return { form: 'word', y: +nums[1], m: mo, d: +nums[0] };
        if (nums[1].length === 2) return { form: 'word', y: century(+nums[1]), m: mo, d: +nums[0] };
      }
    }
  }
  return null;
}

const ORDER = { dmy: p => [p.c, p.b, p.a], mdy: p => [p.c, p.a, p.b], ymd: p => [p.a, p.b, p.c] };
export function placeDate(p, order) {
  if (p.form === 'ymd') return [p.a, p.b, p.c];
  if (p.form === 'word') return [p.y, p.m, p.d];
  if (p.form === 'num') { let [y, m, d] = ORDER[order || 'mdy'](p); if (p.short || y < 100) y = century(y); return [y, m, d]; }
  return null;
}

export function readDate(raw, ctx = {}) {
  const r = readDateAs(raw, ctx);
  // typed by hand, 23/04 can only be the 23rd of April
  if (ctx.typed && r.problem?.kind === 'date-impossible') { const o = readDateAs(raw, { ...ctx, order: ctx.order === 'dmy' ? 'mdy' : 'dmy' }); if (!o.problem) return o; }
  return r;
}
function readDateAs(raw, ctx) {
  const s = oneLine(raw);
  if (!s || isNothing(s)) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  const P = (kind, reason) => ({ problem: { kind, reason } });
  if (ctx.epoch && /^1\d{9}(\d{3})?$/.test(s)) return { value: new Date(+s.slice(0, 10) * 1000).toISOString().slice(0, 10) }; // seconds since 1970, the way some shops' websites count
  const p = dateParts(s);
  if (!p) {
    if (SCI.test(s)) return P('date-unreadable', `The spreadsheet turned this date into ${s}.`);
    if (/^(19|20)\d{2}$/.test(s)) return P('date-part', `“${s}” is only a year. Which day?`);
    if (/\d{4}/.test(s) && norm(s).split(' ').some(w => MONTH.has(w))) return P('date-part', `“${s}” has no day in it.`);
    return P('date-unreadable', `“${s}” isn’t a date.`);
  }
  if (p.form === 'serial') {
    if (ctx.serial === false || p.n < 14000 || p.n > 62000) return P('date-unreadable', `“${s}” isn’t a date.`);
    return { value: fromSerial(p.n) };
  }
  const [y, m, d] = placeDate(p, ctx.order);
  if (realDate(y, m, d)) return { value: iso(y, m, d) };
  let why = `“${s}” is a day that doesn’t exist.`;
  if (m >= 1 && m <= 12 && d > 28 && d <= 31) why = `There is no ${d} ${MONTH_NAMES[m]}${m === 2 && d === 29 ? ' in ' + y : ''}.`;
  else if (!m || !d) why = `“${s}” has no real day in it.`;
  else if (m > 12 && p.form === 'num') why = `“${s}” would be month ${m}.${ctx.typed ? '' : ` The other dates here are written ${ctx.order === 'dmy' ? 'day first' : ctx.order === 'ymd' ? 'year first' : 'month first'}.`}`;
  else if (m > 12) why = `“${s}” would be month ${m}.`;
  return P('date-impossible', why);
}

// ---------- money

const CUR = /(us\$|ca\$|a\$|nz\$|r\$|\$|€|£|¥|₺|zł|zl|kč|kc|ft|kr\.?|sfr\.?|fr\.|chf|eur|euro|euros|usd|gbp|cad|aud|nzd|dkk|sek|nok|pln|czk|huf|isk|,-|\.-|,–)/gi;
// "we owe 12.50", "owes 8.00", "credit 5.00": words in front that say whose money it is
const IN_FRONT = /^(we owe( them| him| her)?|you owe|in credit|credit|kredit|guthaben|avoir|haben|cr)\s*:?\s*(?=[\d$€£(-])/i, OWED = /^(they owe( us)?|owes( us)?|owed|owing|due|debit|soll|dr)\s*:?\s*(?=[\d$€£(-])/i;
export function moneyShape(raw) {
  let s = oneLine(raw).replace(IN_FRONT, '').replace(OWED, '').replace(CUR, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[-+−–(]+\s*|[-+−–)]+\s*$/g, '').replace(/\s*(cr|dr|db|h|s|c|d)\.?$/i, '').trim();
  return s;
}
export function decimalOf(values) {
  let comma = 0, dot = 0;
  for (const v of values) {
    const s = moneyShape(v);
    if (/^\d{1,3}([.\s'’]\d{3})+,\d{1,2}$/.test(s) || /^\d+,\d{1,2}$/.test(s)) comma++;
    else if (/^\d{1,3}([,\s'’]\d{3})+\.\d{1,2}$/.test(s) || /^\d+\.\d{1,2}$/.test(s)) dot++;
    else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s)) comma++;
    else if (/^\d{1,3}(,\d{3}){2,}$/.test(s)) dot++;
  }
  return comma > dot ? ',' : dot || comma ? '.' : null;
}

export function readMoney(raw, ctx = {}) {
  const orig = oneLine(raw);
  if (!orig) return { value: null };
  if (/^[$€£]?\s*[-–—]{1,3}\s*[$€£]?$/.test(orig)) return { value: 0 }; // the way ledgers write nothing owed
  const e = sheetError(orig); if (e) return { problem: e };
  if (isNothing(orig) && !/^(nil|none|keine?|geen|ingen|aucune?)$/i.test(orig)) return { value: null };
  if (/^(nil|none|nothing|zero|paid|paid up|settled|square|all paid|keine?|bezahlt|beglichen|payé|soldé|pagado|pagato|betaald|betalt|geen|ingen|aucune?|zapłacone)$/i.test(orig)) return { value: 0 };
  const P = (kind, reason) => ({ problem: { kind, reason } });
  if (SCI.test(orig)) return P('money-ruined', `The spreadsheet turned this amount into ${orig}.`);
  let s = orig, neg = false;
  if (IN_FRONT.test(s)) { neg = true; s = s.replace(IN_FRONT, ''); } else s = s.replace(OWED, '');
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(CUR, ' ').trim();
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
  const side = /\s*(?<![\p{L}])(cr|credit|kredit|haben|avoir|guthaben|in credit|dr|debit|soll|owed|owing|owes|db|[hscd])\.?$/iu.exec(s);
  if (side) { if (/^(cr|credit|kredit|haben|avoir|guthaben|in credit|h|c)$/i.test(side[1])) neg = !neg; s = s.slice(0, side.index).trim(); }
  if (/^[-−–]/.test(s)) { neg = !neg; s = s.slice(1).trim(); } else if (/[-−–]$/.test(s)) { neg = !neg; s = s.slice(0, -1).trim(); }
  s = s.replace(/^\+|\+$/g, '').trim();
  if (!/^[\d.,\s'’]+$/.test(s) || !/\d/.test(s)) return P('money-unreadable', `“${orig}” isn’t an amount of money.`);
  let t = s.replace(/[\s'’]/g, '');
  const dec = ctx.decimal || '.';
  const lastDot = t.lastIndexOf('.'), lastComma = t.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) { // both: the last one is the decimal
    const [th, de] = lastDot > lastComma ? [',', '.'] : ['.', ','];
    t = t.split(th).join('').replace(de, '.');
  } else if (lastDot >= 0 || lastComma >= 0) {
    const c = lastDot >= 0 ? '.' : ',', parts = t.split(c);
    const thousands = parts.length > 2 ? parts.slice(1).every(x => x.length === 3) : (c !== dec && parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0' && parts[0] !== '');
    if (thousands) t = parts.join('');
    else if (parts.length > 2) return P('money-unreadable', `“${orig}” isn’t an amount of money.`);
    else t = parts.join('.');
  }
  const n = Number(t);
  if (!Number.isFinite(n)) return P('money-unreadable', `“${orig}” isn’t an amount of money.`);
  const cents = ctx.cents ? n : n * 100;
  const r = Math.round(cents);
  if (Math.abs(cents - r) > 0.02 && String(t).split('.')[1]?.length > 2 && String(t).length < 12) return P('money-unreadable', `“${orig}” has parts of a cent in it.`);
  return { value: r === 0 ? 0 : neg ? -r : r };
}

// ---------- yes and no

export function yesNo(raw) {
  const s = oneLine(raw);
  if (!s || isNothing(s)) return null;
  if (/^[✓✔☑✅√●■*+•]$/.test(s)) return true;
  if (/^[✗✘☒❌☐○×]$/.test(s)) return false;
  if (/^[01]([.,]0+)?$/.test(s)) return s[0] === '1';
  const n = norm(s);
  if (YES.has(n)) return true;
  if (NO.has(n)) return false;
  const first = n.split(' ')[0], more = n.split(' ').length;
  if (more > 1 && more <= 5) {
    if (/\b(not|nicht|niet|non|ikke|inte|nao|never|nie)\b/.test(n)) return /\b(sure|asked|yet|known|stated|given|said|sicher|gefragt|bekannt|zeker|gevraagd|sais|savoir)\b/.test(n) ? undefined : false;
    if (/^(yes|ja|oui|si|sim|tak|ano)$/.test(first)) return true;
    if (/^(no|nein|non|nee|nej|nao|nie|not|never|don|please)$/.test(first) && !/^please do$/.test(n)) return first === 'please' ? (/\bno|not|don\b/.test(n) ? false : undefined) : false;
  }
  return undefined;
}
// Words that carry their own meaning, whatever the heading is
const SELF = { yes: /^(opted in|subscribed|yes please|happy to|ok to email|signed up|on the list)$/, no: /^(opted out|unsubscribed|no thanks|no thank you|do not (email|mail|contact)|no emails?|abgemeldet|desinscrit|afgemeld)$/ };

export function readMay(raw, ctx = {}) {
  const s = oneLine(raw);
  if (!s) return { value: null };
  const e = sheetError(s); if (e) return { problem: e };
  if (isNothing(s) && !/^(keine?|geen|ingen|none)$/i.test(s)) return { value: null };
  const n = norm(s);
  if (SELF.no.test(n)) return { value: false };
  if (SELF.yes.test(n)) return { value: true };
  if (ctx.channels) return { value: /\be ?mails?\b/.test(n) && !/\bno e ?mails?\b/.test(n) };
  if (ctx.dates && dateParts(s)) return { value: !ctx.inverted }; // "Newsletter since 4 March", "Unsubscribed on 2 May"
  if (ctx.map && ctx.map[n] !== undefined) return { value: ctx.map[n] };
  const v = yesNo(s);
  if (v === undefined || v === null) return { problem: { kind: 'yesno', reason: `“${s}” is neither yes nor no.` } };
  return { value: ctx.inverted ? !v : v };
}

// ---------- one cell with the whole address in it

const PC = [
  /\b([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})\b/, // UK
  /\b([A-Z]\d[A-Z] ?\d[A-Z]\d)\b/, // Canada
  /\b(\d{4} ?[A-Z]{2})\b(?= |$|,)/, // Netherlands
  /\b(\d{2}-\d{3})\b/, /\b(\d{4}-\d{3})\b/, /\b(\d{5}-\d{4})\b/, /\b(\d{3} \d{2})\b/, /\b(\d{5})\b/, /\b(\d{4})\b/,
];
export const looksPostcode = s => PC.some(r => { const m = r.exec(s); return m && m[0].length === s.trim().length; }) || /^\d{4,5}$/.test(s.trim());

const PCG = PC.map(r => new RegExp(r.source, 'g'));
function cityAndCode(seg) {
  if (!/\d/.test(seg)) return null;
  for (const r of PCG) {
    const all = [...seg.matchAll(r)]; if (!all.length) continue;
    const m = all[all.length - 1], before = seg.slice(0, m.index).trim(), after = seg.slice(m.index + m[0].length).trim();
    if (before && after) continue; // in the middle: not a postcode
    let city = (before || after).replace(/^[,\s-]+|[,\s-]+$/g, '').replace(/^(D|A|CH|F|I|NL|DK|S|PL|E|B)-?$/, '');
    let region = null;
    const st = before && /^(.*?)[,\s]+([A-Z]{2})$/.exec(city);
    if (st && st[1]) { city = st[1].replace(/,$/, '').trim(); region = st[2]; }
    else if (/^[A-Z]{2}$/.test(city)) { region = city; city = ''; }
    return { city, postcode: m[1], region };
  }
  return null;
}
export function splitAddress(raw) {
  const s = clean(raw).replace(/\s*\n\s*/g, '\n');
  if (!s) return {};
  let segs = s.split(/\n|\s*[;|]\s*/).map(x => x.trim().replace(/,$/, '')).filter(Boolean);
  if (segs.length === 1) segs = s.split(/\s*,\s*/).filter(Boolean);
  else if (segs.length > 1) { // "Street, Town\n04033"
    segs = segs.flatMap((x, i) => i === segs.length - 1 ? x.split(/\s*,\s*/) : [x]);
  }
  if (segs.length === 1 && /^\d+\S*\s+\p{L}/u.test(segs[0]) && !/\d$|\d[A-Z]{2}$/.test(segs[0])) return { street: segs[0] };
  const COUNTRY = /^(us|gb|usa|u\.s\.a\.|united states|uk|united kingdom|england|scotland|wales|deutschland|germany|france|españa|spain|italia|italy|nederland|danmark|sverige|polska|portugal|canada|ireland|österreich|schweiz)$/i;
  let country = null;
  if (segs.length > 1 && COUNTRY.test(segs[segs.length - 1])) country = segs.pop();
  for (let i = segs.length - 1; i >= Math.max(0, segs.length - 2); i--) {
    if (i === 0 && segs.length > 1 && segs.length - 1 - i > 1) break;
    const cc = cityAndCode(segs[i]);
    if (!cc || (i === 0 && /^\d/.test(segs[0]) && !cc.city)) continue;
    if (i === 0 && segs.length > 1 && !cc.city) continue;
    let rest = segs.filter((_, k) => k !== i);
    let city = cc.city;
    if (!city && rest.length) city = rest.pop();
    if (/^[A-Z]{2}$/.test(city || '') && !cc.region && rest.length > 1) { cc.region = city; city = rest.pop(); }
    if (i === 0 && segs.length === 1) { // "12 High St 04033 Town" all in one
      const m = /^(.*\d\S*)\s+(\p{Lu}.*)$/u.exec(city || '');
      if (m && /\p{L}/u.test(m[1])) return { street: m[1], city: m[2], postcode: cc.postcode, region: cc.region, country };
      if (/\d/.test(city || '')) return { street: city, postcode: cc.postcode, region: cc.region, country };
    }
    return { street: rest.join(', ') || null, city: city || null, postcode: cc.postcode, region: cc.region, country };
  }
  if (segs.length > 1 && !/\d/.test(segs[segs.length - 1])) return { city: segs.pop(), street: segs.join(', '), country };
  return { street: segs.join(', '), country };
}
export const splitCityPost = raw => { const s = oneLine(raw); if (!s) return {}; const r = cityAndCode(s.replace(/\s*,\s*/g, ' ').trim()); return r || { city: s }; };
