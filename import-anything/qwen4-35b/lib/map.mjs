import { cleanText, looksLikeEmail, looksLikePhoneValue, looksLikePostcode, looksLikeName, looksLikeMoney, looksLikeDateValue } from './kinds.mjs';

export const FIELDS = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail', 'extra'];

export const FIELD_LABELS = {
  name: 'Name',
  email: 'Email',
  phone: 'Phone',
  street: 'Street',
  city: 'City',
  postcode: 'Postcode',
  since: 'Since',
  owesCents: 'What they owe',
  mayEmail: 'May we email',
  extra: 'Kept aside',
};

export const FIELD_ORDER = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail', 'extra'];

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/ł/g, 'l')
    .replace(/þ/g, 'th')
    .replace(/ð/g, 'd')
    .replace(/_/g, ' ')
    .replace(/[^a-z0-9 ?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STRONG = [
  ['name', ['full name', 'customer name', 'account name', 'member name', 'customer full name', 'name on account', 'name', 'customer', 'client', 'reader', 'guest', 'member', 'contact', 'person', 'kundenname', 'kunde', 'attendee', 'patron', 'who']],
  ['email', ['email address', 'mail address', 'e mail', 'email', 'write to', 'email us', 'mail', 'their email', 'work email']],
  ['phone', ['phone number', 'telephone number', 'contact number', 'phone', 'telephone', 'tel', 'mobile', 'cell', 'mob', 'ring', 'telefon', 'handy']],
  ['street', ['street address', 'shipping address', 'home address', 'postal address', 'street', 'address', 'addr1', 'address1', 'add1', 'lives at', 'deliver to', 'strasse', 'where they live']],
  ['city', ['living town', 'city', 'town', 'ort', 'place', 'suburb', 'township', 'stadt']],
  ['postcode', ['zip code', 'zipcode', 'postcode', 'post code', 'plz', 'postal code', 'postpin', 'pin code', 'zip']],
  ['since', ['customer since', 'customer from', 'reader since', 'kunde seit', 'first dinner', 'first visit', 'member since', 'cust since', 'start date', 'joined on', 'date joined', 'first order', 'when they joined', 'member from', 'since date', 'since', 'joined']],
  ['owesCents', ['balance due', 'amount owed', 'offener betrag', 'on the tab', 'what they owe', 'what is owed', 'amount due', 'total due', 'money owing', 'owes us', 'owes', 'balance', 'outstanding', 'account', 'bal', 'debt', 'owed']],
  ['mayEmail', ['email opt in', 'ok to email', 'opt in to email', 'opt in', 'may we write', 'email marketing', 'email permission', 'ok to write', 'may we email', 'wants email', 'email ok', 'send email', 'newsletter', 'subscribed', 'consent', 'marketing']],
];

const NEGATIVE_CONSENT = ['no emails', 'no email', 'do not email', 'dont email', 'unsubscribe', 'opt out', 'no marketing', 'suppress'];

const EXACT = [
  ['name', ['first', 'last', 'first name', 'last name', 'surname', 'forename', 'given name', 'nachname', 'vorname', 'family', 'lastname', 'firstname', 'fname', 'lname', 'familyname', 'givenname']],
  ['email', ['mail']],
  ['phone', ['number', 'call']],
  ['street', ['road', 'avenue', 'lane', 'addr']],
  ['city', ['county', 'state', 'region', 'province']],
  ['postcode', ['code', 'pin']],
  ['since', ['date', 'from', 'started']],
  ['owesCents', ['amount', 'total', 'money', 'price', 'cost', 'charge', 'betrag']],
  ['mayEmail', ['write', 'emails']],
];

function headingScore(heading) {
  const h = fold(heading);
  if (!h) return { field: null, score: 0, negative: false };
  for (const phrase of NEGATIVE_CONSENT) {
    if (h === phrase || h.includes(phrase)) return { field: 'mayEmail', score: 12, negative: true };
  }
  let best = { field: null, score: 0, negative: false };
  const consider = (field, phrase, base) => {
    let score = 0;
    if (h === phrase) score = base;
    else if (h.includes(phrase)) score = base - 3 + Math.min(phrase.length, 14) * 0.15;
    if (score > best.score) best = { field, score, negative: false };
  };
  for (const [field, phrases] of STRONG) for (const p of phrases) consider(field, p, 10);
  for (const [field, phrases] of EXACT) for (const p of phrases) consider(field, p, 5);
  return best;
}

export function profileColumn(values) {
  const filled = values.map(cleanText).filter(Boolean);
  const total = filled.length || 1;
  const count = (fn) => filled.filter(fn).length;
  const dateFrac = count(looksLikeDateValue) / total;
  return {
    filled: filled.length,
    emailFrac: count(looksLikeEmail) / total,
    phoneFrac: count((v) => looksLikePhoneValue(v) && !looksLikeDateValue(v)) / total,
    postcodeFrac: count(looksLikePostcode) / total,
    dateFrac,
    moneyFrac: count(looksLikeMoney) / total,
    nameFrac: count(looksLikeName) / total,
    addressFrac: count((v) => /^\d+\s/.test(v) && !looksLikePostcode(v)) / total,
    avgLen: filled.length ? filled.reduce((a, b) => a + b.length, 0) / filled.length : 0,
    uniqueFrac: new Set(filled.map((v) => v.toLowerCase())).size / total,
    unique: new Set(filled.map((v) => v.toLowerCase())).size,
  };
}

function contentField(profile, hasHeadings) {
  if (profile.filled === 0) return { field: 'extra', score: 0, level: 'none' };
  if (profile.emailFrac >= 0.55) return { field: 'email', score: profile.emailFrac * 10, level: 'strong' };
  if (profile.dateFrac >= 0.7 && profile.moneyFrac < 0.4) return { field: 'since', score: profile.dateFrac * 10, level: 'strong' };
  if (profile.phoneFrac >= 0.6 && profile.emailFrac < 0.3) return { field: 'phone', score: profile.phoneFrac * 10, level: 'strong' };
  if (profile.moneyFrac >= 0.7 && profile.dateFrac < 0.4) return { field: 'owesCents', score: profile.moneyFrac * 10, level: 'strong' };
  if (profile.postcodeFrac >= 0.8 && profile.avgLen <= 8) return { field: 'postcode', score: profile.postcodeFrac * 10, level: 'strong' };
  if (profile.addressFrac >= 0.6) return { field: 'street', score: profile.addressFrac * 9, level: 'medium' };
  if (profile.nameFrac >= 0.7 && profile.avgLen <= 32 && profile.uniqueFrac > 0.5) return { field: 'name', score: profile.nameFrac * 9, level: 'medium' };
  if (!hasHeadings && profile.avgLen <= 26 && profile.nameFrac >= 0.6 && profile.unique <= 40) return { field: 'city', score: 5, level: 'weak' };
  return { field: 'extra', score: 1, level: 'none' };
}

export function mapColumns(rows, headings, hasHeadings) {
  const width = Math.max(0, ...rows.map((r) => r.cells.length));
  const columns = [];
  for (let i = 0; i < width; i++) {
    const values = rows.map((r) => (r.cells[i] ?? ''));
    const heading = hasHeadings ? cleanText(headings[i] ?? '') : '';
    const profile = profileColumn(values);
    const fromHeading = headingScore(heading);
    const fromContent = contentField(profile, hasHeadings);
    let field;
    let score;
    let basis;
    let negative = fromHeading.negative;
    if (fromHeading.field && fromHeading.score >= 5) {
      field = fromHeading.field;
      score = fromHeading.score;
      basis = 'heading';
    } else if (!hasHeadings) {
      field = fromContent.field;
      score = fromContent.score;
      basis = 'values';
    } else if (fromContent.level === 'strong' || fromContent.level === 'medium') {
      field = fromContent.field;
      score = fromContent.score;
      basis = 'values';
    } else {
      field = 'extra';
      score = 0;
      basis = 'kept';
    }
    const samples = values.map(cleanText).filter(Boolean).slice(0, 3);
    columns.push({ index: i, heading: heading || (hasHeadings ? '' : `Column ${i + 1}`), field, sub: null, negative, basis, score, samples, profile });
  }

  const firstIdx = columns.findIndex((c) => ['first', 'first name', 'firstname', 'vorname', 'fname', 'given name', 'givenname'].includes(fold(c.heading)));
  const lastIdx = columns.findIndex((c) => ['last', 'last name', 'lastname', 'nachname', 'lname', 'surname', 'family name', 'familyname'].includes(fold(c.heading)));
  if (firstIdx >= 0 && lastIdx >= 0 && firstIdx !== lastIdx) {
    columns[firstIdx].field = 'name';
    columns[firstIdx].sub = 'first';
    columns[lastIdx].field = 'name';
    columns[lastIdx].sub = 'last';
  }

  const byField = new Map();
  for (const col of columns) {
    if (col.field === 'extra') continue;
    const key = col.sub ? `name.${col.sub}` : col.field;
    if (!byField.has(key)) byField.set(key, []);
    byField.get(key).push(col);
  }
  for (const [, group] of byField) {
    if (group.length < 2) continue;
    group.sort((a, b) => {
      const aw = a.basis === 'heading' ? 100 : a.basis === 'values' ? 50 : 0;
      const bw = b.basis === 'heading' ? 100 : b.basis === 'values' ? 50 : 0;
      return bw + b.score - (aw + a.score);
    });
    for (let i = 1; i < group.length; i++) {
      group[i].field = 'extra';
      group[i].sub = null;
      group[i].basis = 'kept';
      group[i].score = 0;
    }
  }

  const hasStreet = columns.some((c) => c.field === 'street');
  const hasCity = columns.some((c) => c.field === 'city');
  if (hasStreet && !hasCity) {
    const candidate = columns.find(
      (c) => c.field === 'extra' && c.profile.avgLen <= 26 && c.profile.nameFrac >= 0.6 && c.profile.unique <= 40 && c.profile.filled > 0
    );
    if (candidate) {
      candidate.field = 'city';
      candidate.basis = 'values';
      candidate.score = 5;
    }
  }

  return columns;
}

export function detectNameOrder(columns, rows) {
  for (const col of columns) {
    if (col.field !== 'name' || col.sub) continue;
    const values = rows.map((r) => cleanText(r.cells[col.index] ?? '')).filter(Boolean);
    if (!values.length) continue;
    const withComma = values.filter((v) => /^[^,]+,\s*[^,]+$/.test(v)).length;
    if (withComma / values.length > 0.6) col.swap = true;
  }
  return columns;
}

export function columnKindLabel(col) {
  if (col.field === 'name') return col.sub === 'first' ? 'first names' : col.sub === 'last' ? 'last names' : 'names';
  if (col.field === 'email') return 'email addresses';
  if (col.field === 'phone') return 'phone numbers';
  if (col.field === 'street') return 'streets and addresses';
  if (col.field === 'city') return 'towns';
  if (col.field === 'postcode') return 'postcodes';
  if (col.field === 'since') return 'dates';
  if (col.field === 'owesCents') return 'amounts of money';
  if (col.field === 'mayEmail') return col.negative ? 'a do-not-email mark' : 'may we email';
  return 'columns we keep aside';
}
