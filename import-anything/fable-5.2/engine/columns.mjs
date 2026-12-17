// Which column is what. Headings help, but what is in the column decides.
import { norm, headingRoles, mailSense, FIRSTS } from './words.mjs';
import { fold } from './decode.mjs';
import {
  clean, oneLine, isNothing, goodMail, phoneDigits, SCI, dateParts, placeDate, realDate, moneyShape, decimalOf, yesNo,
  looksPostcode, splitAddress, splitCityPost, thisYear, sheetError, phoneKey, bareLabel,
} from './values.mjs';

const share = (vs, f) => vs.length ? vs.reduce((n, v) => n + (f(v) ? 1 : 0), 0) / vs.length : 0;
const mailish = v => /@/.test(v) || /^\S+\s+at\s+\S+\.\w+$/i.test(v);
const address4 = v => /^\d{1,3}(\.\d{1,3}){3}$/.test(v); // a computer's address, not a person's number
const phoneish = v => !address4(v) && !/^-?\d{1,3}\.\d{4,}$/.test(v) && phoneish1(bareLabel(v));
const phoneish1 = v => (/^[+(]?[\d\s().\/·'–-]{6,24}$/.test(v) && phoneDigits(v).length >= 7 && phoneDigits(v).length <= 15) || (SCI.test(v) && /e\s?\+?\s?0?(\d|1\d)$/i.test(v)) || (/^[+(]?\d[\d\s().\/-]{6,18}\s*(x|ext|\(?\p{L}[^\d]{0,30}$)/iu.test(v) && phoneDigits(v).length >= 7);
const serialish = v => /^\d{5}([.,]\d+)?$/.test(v) && +v.slice(0, 5) >= 25569 && +v.slice(0, 5) <= 47500;
const dateish = v => { const p = dateParts(v); return !!p && p.form !== 'serial'; };
const CURRENCY = /[$€£¥]|\b(kr|zł|zl|kč|chf|eur|usd|gbp|dkk|sek|nok|pln|czk|ft|huf)\b/i;
const moneyish = v => { if (address4(v)) return false; const s = moneyShape(v); return /^[\d.,\s'’]+$/.test(s) && (/[.,]\d{1,2}$/.test(s) || CURRENCY.test(v)) || /^[-–—]$/.test(v.trim()); };
const intish = v => /^-?\d{1,6}$/.test(v);
const alphaish = v => /^\p{L}[\p{L}\p{M}\s.,'’&()/`´-]*$/u.test(v);
const streetish = v => /\d/.test(v) && /\p{L}{3}/u.test(v) && /\s/.test(v) && (/^\d+\S{0,3},?\s+\S*\p{L}/u.test(v) || /\p{L}[^\d]*\s?\d+\s?\p{L}?([-/]\d+\p{L}?)?([,\s].*)?$/u.test(v));
export const ROLES = ['name', 'first', 'infix', 'last', 'email', 'phone', 'address', 'street', 'house', 'street2', 'city', 'postcode', 'citypost', 'since', 'owes', 'credit', 'may', 'maynot', 'extra'];
// What the book calls the place each column goes to.
export const FIELD_OF = { name: 'name', first: 'name', last: 'name', title: 'extra', infix: 'name', house: 'street', email: 'email', phone: 'phone', address: 'street', street: 'street', street2: 'street', city: 'city', postcode: 'postcode', citypost: 'city', since: 'since', owes: 'owesCents', credit: 'owesCents', may: 'mayEmail', maynot: 'mayEmail', extra: 'extra' };

export const dataLike = v => goodMail(v) || /@\S+\./.test(v) || phoneish(v) || dateish(v) || /^[-(]?[$€£]?\s?\d[\d.,'\s]*\)?$/.test(v) || SCI.test(v) || (streetish(v) && /\d{2}/.test(v));

export function findHeader(recs, width) {
  // A line made of words every program uses for its headings is the heading, wherever it stands.
  for (let i = 0, seen = 0; i < recs.length && seen < 30; i++) {
    const f = recs[i].cells.map(oneLine).filter(Boolean); if (!f.length) continue; seen++;
    if (f.some(c => goodMail(c) || phoneish(c))) break;
    if (f.length >= Math.max(3, width * 0.5) && !f.some(dataLike) && f.filter(c => Math.max(0, ...Object.values(headingRoles(c))) >= 8).length >= f.length * 0.6) return i;
  }
  let tried = 0;
  for (let i = 0; i < recs.length && tried < 40; i++) {
    const r = recs[i], filled = r.cells.filter(c => c.trim());
    if (!filled.length) continue;
    tried++;
    if (r.cells.length < Math.max(2, width * 0.5) || filled.length < Math.max(2, width * 0.5)) continue;
    const dl = filled.filter(c => dataLike(oneLine(c))).length;
    const hits = r.cells.filter(c => { const h = headingRoles(c); return Math.max(0, ...Object.values(h)) >= 8; }).length;
    if (hits >= Math.max(2, filled.length * 0.5) && dl <= 1) return i;
    if (dl > 0) return -1;
    if (hits >= 2) return i;
    // Headings nobody would guess: words on top of columns that hold something else
    const below = recs.slice(i + 1, i + 60).filter(b => b.cells.length === r.cells.length);
    let contrast = 0;
    for (let c = 0; c < r.cells.length; c++) {
      const vs = below.map(b => oneLine(b.cells[c])).filter(Boolean);
      if (vs.length && share(vs, dataLike) > 0.6 && r.cells[c].trim()) contrast++;
    }
    if (contrast >= 2 || (contrast >= 1 && width <= 4)) return i;
    if (below.length) return -1;
  }
  return -1;
}

export function profile(col, rows) {
  const raw = rows.map(r => clean(r.cells[col] ?? ''));
  const vs = raw.filter(v => v && !isNothing(v) && !sheetError(v));
  // every value is kept; what they look like is judged on a thousand spread through the file
  const step = Math.max(1, vs.length / 1000), s = vs.length > 1000 ? Array.from({ length: 1000 }, (_, i) => vs[Math.floor(i * step)]) : vs, one = s.map(oneLine);
  const dashes = raw.filter(v => /^[-–—]$/.test(v)).length;
  const seen = new Map(); for (const v of one) seen.set(v.toLowerCase(), (seen.get(v.toLowerCase()) || 0) + 1);
  return {
    col, n: vs.length, total: raw.length, values: vs, dashes, seen,
    mail: share(one, mailish), phone: share(one, v => phoneish(v) && !dateish(v)), dressed: share(one, v => /[\s().\/+-]/.test(v)), nanp: share(one, v => /^(1)?[2-9]\d{2}[2-9]\d{6}$/.test(v)), lead0: share(one, v => /^0[1-9]\d{7,10}$/.test(v)),
    zeroish: raw.length ? raw.filter(v => /^[-–—]$|^[-(]\D*\d|\d\s*[-)]$|\bcr\b|^\D*0([.,]00?)?\D*$/i.test(v)).length / Math.max(1, raw.filter(Boolean).length) : 0, code: share(one, v => /^[A-Z]{2,3}$/.test(v)), cents: share(one, v => /[.,]\d{2}\D*$/.test(v)), phoneRaw: share(one, phoneish), date: share(one, dateish), serial: share(one, serialish),
    year: share(one, v => /^(19|20)\d\d$/.test(v) || (/\b(19|20)\d\d$/.test(v) && !dateish(v) && norm(v).split(' ').length === 2)),
    money: dashes > raw.length * 0.1 ? share(one, v => moneyish(v)) * 0.9 + 0.1 : share(one, moneyish), num: share(one, v => /^[\d.,\s'’]+$/.test(moneyShape(v))), int: share(one, intish), yn: share(one, v => yesNo(v) !== undefined),
    post: share(one, looksPostcode), alpha: share(one, alphaish), letters: share(one, v => /\p{L}{2}/u.test(v)), epoch: share(one, v => /^1\d{9}(\d{3})?$/.test(v)), street: share(one, streetish),
    addr: share(s, v => { const a = splitAddress(v); return a.street && a.city && a.postcode; }),
    addr2: share(s, v => { const a = splitAddress(v); return a.street && a.city && /\d/.test(a.street); }),
    citypost: share(one, v => { const a = splitCityPost(v); return a.city && a.postcode && !/\d/.test(a.city); }),
    comma: share(one, v => /^[^,]+,\s*[^,]+/.test(v)), words: one.length ? one.reduce((n, v) => n + v.split(' ').length, 0) / one.length : 0,
    distinct: one.length ? seen.size / one.length : 0, fill: raw.length ? raw.filter(Boolean).length / raw.length : 0,
    len: one.length ? one.reduce((n, v) => n + v.length, 0) / one.length : 0,
  };
}

const local = m => fold(String(m).split('@')[0]).toLowerCase();
const tokens = v => fold(v).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 1);

// How often the words in this column turn up in the person's own e-mail address.
function mailWitness(col, mailCol, rows) {
  let tried = 0, all = 0, any = 0, firstPos = 0, lastPos = 0;
  for (const r of rows) {
    const m = oneLine(r.cells[mailCol] ?? ''), v = oneLine(r.cells[col] ?? '');
    if (!goodMail(m) || !v) continue;
    const l = local(m).replace(/[^a-z]/g, ''), t = tokens(v);
    if (!t.length || l.length < 3) continue;
    tried++;
    const hit = t.filter(w => w.length > 2 && l.includes(w));
    if (hit.length) any++;
    if (hit.length && hit.length === t.filter(w => w.length > 2).length) all++;
    const j = t.join('');
    if (l.startsWith(j) || l.startsWith(t[0])) firstPos++;
    if (l.endsWith(j) || l.endsWith(t[t.length - 1])) lastPos++;
  }
  return tried < 2 ? null : { any: any / tried, all: all / tried, first: firstPos / tried, last: lastPos / tried, tried };
}

export function chooseColumns(headings, rows, width) {
  const P = Array.from({ length: width }, (_, c) => profile(c, rows));
  const H = Array.from({ length: width }, (_, c) => headings ? headingRoles(headings[c] ?? '') : {});
  const role = new Array(width).fill(null), why = new Array(width).fill('');
  const free = c => role[c] === null;
  const take = (c, r, w = '') => { role[c] = r; why[c] = w; };
  const best = (f, min = 0.0001) => { let b = -1, bs = min; for (let c = 0; c < width; c++) if (free(c)) { const s = f(P[c], H[c], c); if (s > bs) { bs = s; b = c; } } return b; };
  const empty = p => p.n === 0;

  // E-mail: an @ is an @
  const mail = best((p, h) => empty(p) ? (h.email ? h.email / 100 : 0) : p.mail >= 0.5 || (h.email >= 6 && p.mail >= 0.1) ? p.mail * 10 + (h.email || 0) * 0.6 + p.fill * 2 : 0);
  if (mail >= 0) take(mail, 'email');
  const W = P.map((p, c) => mail >= 0 && c !== mail && p.alpha > 0.6 ? mailWitness(c, mail, rows) : null);

  // Yes or no to e-mail. The heading has to say so: a Y under no heading is not a permission.
  const mayScore = (p, h, c) => {
    const words = norm(headings?.[c] ?? '');
    let s = Math.max(h.may || 0, h.maynot || 0), sense = null;
    if (!s && p.yn >= 0.6 && !empty(p) && (sense = mailSense(words))) s = 5;
    if (!s) return 0;
    if (empty(p)) return h.email ? 0 : s / 100;
    if (p.date >= 0.6) return s >= 6 ? s * 0.5 : 0;
    if (p.yn < 0.5 && !(p.seen.size <= 8 && s >= 8 && p.mail < 0.1 && p.yn > 0)) return 0;
    return s + p.yn * 4;
  };
  // "email only", "letters only", "phone and email": says how they want to hear from the shop
  const CHANNEL = /\b(e ?mails?|letters?|post|phone|telephone|texts?|sms|paper|briefe?|telefon|courrier|carta|correo|nothing|never|no contact|nichts|rien|nada)\b/, byMail = v => /\be ?mails?\b/.test(norm(v));
  const channels = c => { const p = P[c], vs = [...p.seen.keys()]; return vs.length >= 2 && vs.length <= 12 && vs.every(v => CHANNEL.test(norm(v))) && vs.some(byMail) && !vs.every(byMail) && !/\b(prefer\w*|best|favou?rite)\b/.test(norm(headings?.[c] ?? '')); };
  const may = best((p, h, c) => channels(c) ? 9 : mayScore(p, h, c), 0);
  if (may >= 0) {
    const h = H[may], words = norm(headings[may]);
    const not = h.maynot ? (h.maynot >= (h.may || 0)) : !h.may && mailSense(words) === 'maynot';
    take(may, not && !channels(may) ? 'maynot' : 'may', channels(may) ? 'channels' : '');
  }

  // Dates. "Since" is the one that began it: not a birthday, not the last visit.
  const dateFit = p => Math.max(p.date, p.serial > 0.6 && p.post < 1.01 ? p.serial : 0, p.date + p.serial);
  const dates = [];
  for (let c = 0; c < width; c++) if (free(c) && !empty(P[c])) {
    const h = H[c], p = P[c];
    const typed = p.date >= 0.6 || (h.since && p.epoch > 0.8) || p.date + p.serial >= 0.6 && (h.since || h.notsince);
    const bare = p.serial >= 0.95 && !h.postcode && !h.id && !h.phone && !h.owes && p.distinct > 0.5 && p.n >= 5;
    if (typed || bare) if (!(h.phone >= 8 && p.phoneRaw > 0.6 && p.date < 0.9)) dates.push(c);
  }
  const early = c => { const ys = P[c].values.slice(0, 500).map(v => { const p = dateParts(v); if (!p) return 0; if (p.form === 'serial') return 1900 + p.n / 365.25; const t = placeDate(p, 'mdy'); return t[0] + (p.form === 'num' ? 0 : t[1] / 12); }).filter(Boolean).sort((a, b) => a - b); return ys[ys.length >> 1] || 0; };
  let since = -1;
  const named = dates.filter(c => H[c].since);
  if (named.length) since = named.sort((a, b) => H[b].since - H[a].since || P[b].fill - P[a].fill || a - b)[0];
  else {
    const open = dates.filter(c => !H[c].notsince && early(c) > 1994);
    if (open.length) since = open.sort((a, b) => early(a) - early(b))[0];
  }
  if (since < 0) since = best((p, h) => empty(p) && h.since ? h.since / 100 : 0);
  if (since >= 0) take(since, 'since');
  for (const c of dates) if (free(c)) take(c, 'extra', 'date');
  for (let c = 0; c < width; c++) if (free(c) && H[c].since && P[c].year > 0.5) take(c, 'extra', 'year');

  // Phone
  const codeLike = p => p.n > 0 && share(p.values, v => /^\d{4}-\d{3}$|^\d{5}-\d{4}$/.test(oneLine(v))) > 0.6;
  const strange = c => !!(headings && headings[c]) && !Object.keys(H[c]).length; // there is a heading, and it isn't one we know
  const IDWORD = /\b(card|number|no|nr|code|licen\w+|passport|order|barcode|sku|ref|member|loyalty|account|ip|id|key|vat|tax|serial|imei|chip|policy)\b/;
  const notPhone = p => !!(headings && headings[p.col]) && !H[p.col].phone && (/\b(ip|order|card|passport|barcode|sku)\b/.test(norm(headings[p.col])) || (p.dressed <= 0.5 && (IDWORD.test(norm(headings[p.col])) || (p.nanp < 0.8 && p.lead0 < 0.8))));
  const phoneScore = (p, h) => !h.phone && (codeLike(p) || notPhone(p)) ? 0 : empty(p) ? (h.phone ? h.phone / 100 : 0) : h.id >= 8 && !h.phone ? 0 : p.phone >= 0.6 || (h.phone >= 6 && p.phone >= 0.25) ? p.phone * 6 + (h.phone || 0) * 0.8 + p.fill * 2 + (p.distinct > 0.5 ? 1 : -2) + (p.dressed > 0.5 ? (headings ? 1.5 : 4) : p.nanp > 0.8 || p.lead0 > 0.8 ? 0.7 : 0) - (p.money > 0.6 ? 6 : 0) : 0;
  const phone = best(phoneScore);
  if (phone >= 0) take(phone, 'phone');
  for (let c = 0; c < width; c++) if (free(c) && !empty(P[c]) && !codeLike(P[c]) && (H[c].phone || !notPhone(P[c])) && (H[c].phone || !(phone >= 0 && P[phone].dressed > 0.5 && P[c].dressed <= 0.5)) && !(/^(number|no|nr|numero|nummer)$/.test(norm(headings?.[c] ?? ''))) && P[c].phone >= 0.6 && (H[c].phone >= 6 || (!H[c].id && !H[c].owes && P[c].money < 0.3 && P[c].post < 0.5 && P[c].len >= 9))) if (headings || P[c].dressed > 0.5) take(c, 'extra', 'phone');
  for (let c = 0; c < width; c++) if (free(c) && P[c].mail >= 0.5) take(c, 'extra', 'email');

  // Money
  const moneyScore = (p, h) => {
    if (empty(p)) return h.owes ? h.owes / 100 : 0;
    if (h.notowes || h.credit || h.id || h.postcode || h.phone) return 0;
    if (h.owes && p.num + p.dashes / Math.max(1, p.n) >= 0.5) return 10 + h.owes + p.money * 3;
    // under a heading we don't know it has to look like a running balance: some at nothing, some below
    if (p.money >= 0.8 && !Object.keys(h).length && (!strange(p.col) || (p.cents > 0.7 && p.zeroish > 0.08 && share(p.values.slice(0, 1000), v => /[1-9]/.test(v)) > 0.03))) return 5 + p.money * 3 + p.zeroish * 3 + share(p.values.slice(0, 500), v => !/00\D*$/.test(v)) * 2;
    return 0;
  };
  const owes = best(moneyScore); if (owes >= 0) take(owes, 'owes');
  const nets = owes >= 0 && !/\b(debit|soll|debe|dare|debet|ma dati|owed|owes)\b/.test(norm(headings?.[owes] ?? '')); // a balance has the credit in it already
  const credit = nets ? -1 : best((p, h) => h.credit && (empty(p) || p.num >= 0.5) && p.money + p.int > 0.5 ? h.credit : 0); if (credit >= 0) take(credit, 'credit');

  // Where they live
  const apart = H.some((x, k) => x.city >= 6 && P[k].n && P[k].addr < 0.5) && H.some((x, k) => x.postcode >= 6 && P[k].n && P[k].addr < 0.5) && H.some((x, k) => x.street >= 6 && P[k].n && P[k].addr < 0.5);
  const addr = apart ? -1 : best((p, h) => empty(p) ? 0 : p.addr >= 0.5 ? p.addr * 8 + (h.street || 0) * 0.5 : p.addr2 >= 0.6 && p.comma > 0.6 && !H.some((x, k) => k !== p.col && x.city >= 8) && (h.street || p.street > 0.6) ? p.addr2 * 6 : 0);
  if (addr >= 0) take(addr, 'address');
  const cp = addr >= 0 ? -1 : best((p, h) => !empty(p) && p.citypost >= 0.6 && p.street < 1.01 && !(p.street > 0.9 && h.street) ? p.citypost * 6 + (h.citypost || 0) + (h.city || 0) * 0.5 + (h.postcode || 0) * 0.5 : 0);
  if (cp >= 0 && !(H[cp].street >= 8 && P[cp].words > 3)) take(cp, 'citypost');
  if (addr < 0) {
    const st = best((p, h) => empty(p) ? (h.street || 0) / 100 : (h.id >= 8 && !h.street) || (apart && p.addr > 0.5) ? 0 : h.street ? (p.street >= 0.2 || (p.alpha > 0.3 && !h.city) ? h.street + p.street * 6 + p.fill * 6 : 0) : p.street >= 0.6 && !h.city && !h.name && !h.postcode && !h.notsince && !h.notowes ? p.street * 6 : 0);
    if (st >= 0) take(st, 'street');
    const bareStreet = st >= 0 && share(P[st].values.slice(0, 500), v => /\d/.test(v)) < 0.2;
    const hn = st >= 0 ? best((p, h, c) => (h.house || (bareStreet && Math.abs(c - st) === 1 && /^(no|nr|num|n|number|numero|nummer|#)$/.test(norm(headings?.[c] ?? '')) && (h.house = 9))) && !empty(p) && p.len < 7 && share(p.values, v => /^\d+\s?\p{L}?([-\/]\d+\p{L}?)?$/u.test(oneLine(v))) > 0.6 ? h.house : 0) : -1; if (hn >= 0) take(hn, 'house');
    const s2 = st >= 0 ? best((p, h) => h.street2 || 0) : -1; if (s2 >= 0) take(s2, 'street2');
  }
  const pc = best((p, h, c) => {
    if (empty(p)) return (h.postcode || 0) / 100;
    if (h.postcode && h.id && p.post < 0.9) return 0;
    if (h.postcode) return (p.post + p.int > 0.4 || p.len <= 10) ? 10 + h.postcode + p.fill * 6 : 0;
    if (Object.keys(h).some(k => !['id', 'city', 'street'].includes(k)) || cp >= 0 || addr >= 0 || (h.id && p.distinct > 0.6)) return 0;
    const near = [c - 1, c + 1, c - 2, c + 2].some(k => role[k] === 'street' || (P[k] && P[k].alpha > 0.9 && P[k].distinct < 0.5));
    return p.post >= 0.9 && near && p.distinct < 0.95 ? 5 + (1 - p.distinct) * 3 : 0;
  });
  if (pc >= 0) take(pc, 'postcode');
  for (let c = 0; c < width; c++) if (free(c) && H[c].infix && P[c].alpha > 0.5) take(c, 'infix');
  for (let c = 0; c < width; c++) if (free(c) && (H[c].region || H[c].country || H[c].title) && !H[c].name && !H[c].city) take(c, 'extra');

  // Who they are
  const nameOk = p => p.alpha >= 0.5 || (p.n && p.alpha >= 0.3 && p.mail < 0.2) || (p.letters > 0.9 && p.mail < 0.1 && p.date < 0.1 && /\b(name|names|navn|namn|naam|nom|nome|nombre)\b/.test(norm(headings?.[p.col] ?? '')));
  const first = best((p, h, c) => h.first ? (empty(p) ? 0.1 : nameOk(p) ? h.first + (W[c]?.any || 0) * 3 + p.fill * 6 : 0) : 0);
  const last = best((p, h, c) => c !== first && h.last ? (empty(p) ? 0.1 : nameOk(p) ? h.last + (W[c]?.any || 0) * 3 + p.fill * 6 : 0) : 0);
  const firms = H.map((h, c) => (h.firm && free(c) && P[c].n && P[c].alpha > 0.3 ? c : -1)).filter(c => c >= 0);
  const name = best((p, h, c) => c !== first && c !== last && h.name && !empty(p) && nameOk(p) ? h.name + (W[c]?.any || 0) * 8 + (p.words >= 1.8 ? 2 : 0) + p.fill * 8 : 0);
  const holds = (a, b) => { let t = 0, k = 0; for (const r of rows.slice(0, 400)) { const x = norm(r.cells[a]), y = norm(r.cells[b]); if (!x || !y) continue; t++; if ((' ' + x + ' ').includes(' ' + y + ' ')) k++; } return t ? k / t : 0; };
  if (first >= 0 && last >= 0) {
    // The headings can be on the wrong way round. Then nearly every e-mail address says so: it starts with the one called "last".
    const a = W[first], b = W[last], wrong = a && b && a.tried >= 10 && b.tried >= 10 && a.first < 0.15 && a.last > 0.6 && b.first > 0.6 && b.last < 0.4;
    take(first, wrong ? 'last' : 'first', wrong ? 'swapped' : ''); take(last, wrong ? 'first' : 'last', wrong ? 'swapped' : '');
  }
  else if (name >= 0 && first >= 0) { if (holds(name, first) > 0.6) take(name, 'name'); else { take(first, 'first'); take(name, 'last'); } }
  else if (name >= 0 && last >= 0) { if (holds(name, last) > 0.6) take(name, 'name'); else { take(last, 'last'); take(name, 'first'); } }
  else if (name >= 0) {
    // "Name" with only one word in it, next to another column of names: the two halves
    const p = P[name];
    const half = p.words < 1.5 ? best((q, h, c) => c !== name && Math.abs(c - name) <= 2 && !Object.keys(h).some(k => k !== 'first' && k !== 'last' && k !== 'name') && (W[c]?.any || 0) > 0.6 && q.words < 1.6 ? W[c].any : 0) : -1;
    if (half >= 0 && W[name]) { const nf = W[name].first >= W[half].first; take(nf ? name : half, 'first'); take(nf ? half : name, 'last'); } else take(name, 'name');
  } else if (last >= 0 || first >= 0) {
    const k = last >= 0 ? last : first;
    const other = best((q, h, c) => c !== k && Math.abs(c - k) <= 2 && !Object.keys(h).length && (W[c]?.any || 0) > 0.6 ? W[c].any : 0);
    if (other >= 0 && holds(k, other) < 0.5) { take(k, last >= 0 ? 'last' : 'first'); take(other, last >= 0 ? 'first' : 'last'); } else take(k, P[k].words >= 1.8 ? 'name' : last >= 0 ? 'last' : 'first');
  }
  if (!role.some(r => r === 'name' || r === 'first' || r === 'last') && !firms.length) {
    // No heading says. The e-mail addresses do: people's addresses are made of their names.
    const cand = []; for (let c = 0; c < width; c++) if (free(c) && P[c].alpha > 0.6 && W[c] && W[c].any > 0.5) cand.push(c);
    cand.sort((a, b) => W[b].any - W[a].any);
    const full = cand.find(c => P[c].words >= 1.8);
    if (full !== undefined) take(full, 'name');
    else if (cand.length >= 2) { const [a, b] = cand; const af = W[a].first - W[a].last >= W[b].first - W[b].last; take(af ? a : b, 'first'); take(af ? b : a, 'last'); }
    else if (cand.length === 1) take(cand[0], 'name');
    else {
      const n = best((p, h, c) => p.alpha > 0.6 && !h.city && !h.owes && p.n ? p.distinct * 4 + (p.words >= 1.8 && p.words < 4 ? 3 : 0) + (c === 0 ? 1 : 0) - c * 0.1 : 0, 2);
      if (n >= 0) {
        // one word each, and a neighbour just like it: the two halves of a name. First names give themselves away.
        const known = c => share(P[c].values.slice(0, 1000), v => FIRSTS.has(fold(oneLine(v)).toLowerCase()));
        const half = P[n].words < 1.5 ? best((q, h, c) => c !== n && Math.abs(c - n) === 1 && q.alpha > 0.8 && q.words < 1.6 && q.distinct > 0.4 && q.code < 0.5 && !Object.keys(h).some(k => !['first', 'last', 'name'].includes(k)) && Math.max(known(c), known(n)) > 0.15 ? 1 + known(c) : 0) : -1;
        if (half >= 0) { const nf = known(n) >= known(half); take(nf ? n : half, 'first'); take(nf ? half : n, 'last'); } else take(n, 'name');
      }
    }
  }
  // Town
  const sc = role.indexOf('street'), pcI = role.indexOf('postcode');
  if (cp < 0 && addr < 0) {
    const city = best((p, h, c) => {
      if (empty(p)) return (h.city || 0) / 100;
      if (h.city) return p.alpha >= 0.4 || p.citypost > 0.2 ? 10 + h.city + p.fill * 6 : 0;
      if (Object.keys(h).length || p.alpha < 0.8 || p.code > 0.7 || p.len < 3.2) return 0;
      const nearPc = pcI >= 0 && Math.abs(c - pcI) === 1, nearSt = sc >= 0 && Math.abs(c - sc) === 1;
      if (!nearPc && !nearSt) return 0;
      return p.words > 3.2 ? 0 : 3 + (nearPc ? 3 : 0) + (nearSt ? 2 : 0) + (p.distinct < 0.7 ? 1 : 0) + p.fill * 2;
    });
    if (city >= 0) take(city, 'city');
  }
  // a business has no first name: where those are empty, the customer or company column says who it is
  if (!role.some(r => r === 'name' || r === 'first' || r === 'last') && firms.length) take(firms[0], 'name');
  for (let k = 0; k < 2; k++) { const firm = best((p, h) => (h.firm || h.name) && p.n && p.alpha > 0.3 && p.words < 6 ? (h.firm || h.name) + p.fill : 0); if (firm >= 0) take(firm, 'extra', 'name'); }
  for (const r of ['first', 'last']) if (role.includes(r)) { const two = best((p, h) => h[r] >= 6 && p.n && p.alpha > 0.5 ? h[r] + p.fill : 0); if (two >= 0) take(two, 'extra', r); }
  // a second address is there for whoever has no first one
  for (const r of ['street', 'city', 'postcode']) if (role.includes(r)) { const two = best((p, h) => h[r] >= 6 && p.n && !h.id ? h[r] + p.fill : 0); if (two >= 0) take(two, 'extra', r); }
  for (let c = 0; c < width; c++) if (free(c)) take(c, 'extra');
  return { roles: role, notes: why, profiles: P, witness: W };
}

// ---------- how this file writes things

export function dayOrder(values, hint = {}) {
  const ps = values.map(dateParts).filter(p => p && p.form === 'num');
  if (!ps.length) return { order: hint.prefer || 'mdy', sure: true, none: true };
  const now = thisYear(), today = new Date().toISOString().slice(0, 10);
  const bad = {}, future = {};
  for (const o of ['dmy', 'mdy', 'ymd']) {
    if (o === 'ymd' && !ps.every(p => p.short)) { bad[o] = Infinity; continue; }
    let b = 0, f = 0;
    for (const p of ps) { const [y, m, d] = placeDate(p, o); if (!realDate(y, m, d)) b++; else if (`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` > today || y > now) f++; }
    bad[o] = b; future[o] = f;
  }
  const order = ['dmy', 'mdy', 'ymd'].sort((a, b) => bad[a] - bad[b]);
  // year first only when nothing else will do
  if (order[0] === 'ymd' && bad.ymd > Math.min(bad.dmy, bad.mdy) - ps.length * 0.2) order.push(order.shift());
  if (bad[order[0]] < bad[order[1]]) return { order: order[0], sure: true };
  const two = order.filter(o => o !== 'ymd');
  if (future[two[0]] !== future[two[1]]) return { order: future[two[0]] < future[two[1]] ? two[0] : two[1], sure: true };
  return { order: hint.prefer || 'mdy', sure: !!hint.sure };
}

export function fileHabits(headings, rows, roles, P, delimiter) {
  const opts = roles.map(() => ({}));
  const at = r => roles.indexOf(r);
  const text = (headings || []).map(h => norm(h)).join(' | ');
  const phoneCol = at('phone'), money = [at('owes'), at('credit')].filter(c => c >= 0);

  // money: is the comma a decimal?
  const dec = decimalOf(money.flatMap(c => P[c].values)) || decimalOf(P.flatMap((p, c) => roles[c] === 'extra' && p.money > 0.6 ? p.values : [])) || (delimiter === ';' ? ',' : '.');
  for (const c of money) { opts[c].decimal = dec; if (/\b(cents?|pence|ct|cts|ore|centimes|centavos|grosze|groszy)\b/.test(norm(headings?.[c] ?? ''))) opts[c].cents = true; }

  // phones: do they all have ten digits?
  let ten = false;
  if (phoneCol >= 0) {
    const ks = P[phoneCol].values.map(oneLine).filter(v => !SCI.test(v) && phoneDigits(v).length >= 6);
    ten = ks.length >= 5 && ks.filter(v => phoneKey(v).length === 10 && !/^\(?0/.test(v.trim())).length > ks.length * 0.9;
    opts[phoneCol].tenDigits = ten;
  }

  // dates: the columns of one file are written by one program, so they vote together
  const dateCols = P.map((p, c) => c).filter(c => roles[c] === 'since' || P[c].date > 0.6);
  const english = !headings || /\b(name|address|phone|town|city|street|balance|email|first|last|date|customer|since)\b/.test(text);
  const uk = (/\b(postcode|post code|favourite|colour)\b/.test(text) || (!ten && /\b(mobile|town|tel|surname)\b/.test(text))) && !/\b(zip|state)\b/.test(text);
  const dots = P.some((p, c) => dateCols.includes(c) && p.values.some(v => /^\d{1,2}\.\d{1,2}\.\d{2,4}/.test(v)));
  const prefer = dots || dec === ',' || (headings && !english) || uk || (phoneCol >= 0 && !ten && P[phoneCol].n >= 5 && !/\bzip\b/.test(text)) ? 'dmy' : 'mdy';
  const votes = dateCols.map(c => [c, dayOrder(P[c].values)]).filter(([, o]) => !o.none);
  const surely = votes.find(([, o]) => o.sure);
  for (const c of dateCols) {
    const own = dayOrder(P[c].values, surely ? { prefer: surely[1].order, sure: true } : { prefer });
    opts[c].order = own.order; opts[c].sure = own.sure || own.none; opts[c].ambiguous = !own.none;
  }

  // ZIP codes that lost the 0 from the front when a spreadsheet took them for numbers
  const pc = at('postcode');
  if (pc >= 0 && P[pc].n) {
    const vs = P[pc].values.map(v => oneLine(v).replace(/\.0+$/, '')), ints = vs.filter(v => /^\d+$/.test(v));
    const five = ints.filter(v => v.length === 5).length, four = ints.filter(v => v.length === 4 || v.length === 3).length;
    const zip = /\bzip\b/.test(norm(headings?.[pc] ?? ''));
    if (ints.length > vs.length * 0.9 && four && five + four > ints.length * 0.97 && ((zip || ten) || (five > ints.length * 0.2))) opts[pc].pad = 5;
  }

  // Names: last name first?
  const sc = at('since'); if (sc >= 0 && P[sc].epoch > 0.8) opts[sc].epoch = true;
  const nm = at('name');
  if (nm >= 0 && P[nm].n) {
    const p = P[nm], notSuffix = share(p.values.slice(0, 2000), v => /,/.test(v) && !/,\s*(jr|sr|ii|iii|phd|md|inc|ltd|llc|gmbh)\.?$/i.test(v));
    if (notSuffix > 0.5) opts[nm].lastFirst = 'comma';
    else {
      const m = at('email'); let rev = 0, fwd = 0;
      if (m >= 0) for (const r of rows) {
        const l = local(oneLine(r.cells[m] ?? '')).replace(/[^a-z]/g, ''), t = tokens(oneLine(r.cells[nm] ?? '').replace(/,/g, ''));
        if (t.length < 2 || !l) continue;
        const a = l.indexOf(t[0]), b = l.lastIndexOf(t[t.length - 1]);
        if (a < 0 || b < 0 || a === b) continue;
        if (a < b) fwd++; else rev++;
      }
      if (rev >= 3 && rev > fwd * 2) opts[nm].lastFirst = 'words';
      else if (!fwd && !rev && /\b(nachname vorname|name vorname|nazwisko i imie|prijmeni a jmeno|nom prenom|nom et prenom|last first|surname first)\b/.test(norm(headings?.[nm] ?? ''))) opts[nm].lastFirst = 'words';
    }
    if (opts[nm].lastFirst !== 'comma' && notSuffix > 0.02) opts[nm].someComma = true;
  }
  const my = at('may') >= 0 ? at('may') : at('maynot');
  if (my >= 0 && P[my].seen.size <= 12 && [...P[my].seen.keys()].some(v => / (only|and|or|ok) |only$/.test(' ' + norm(v))) && [...P[my].seen.keys()].every(v => /\b(e ?mails?|letters?|post|phone|telephone|texts?|sms|paper|nothing|never|no contact|nichts|rien|nada)\b/.test(norm(v)))) opts[my].channels = true;
  if (my >= 0) { opts[my].inverted = roles[my] === 'maynot'; if (P[my].date >= 0.6) opts[my].dates = true; }
  return { opts, decimal: dec, tenDigits: ten };
}
