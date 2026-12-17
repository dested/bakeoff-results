import { decodeBuffer, stripBom } from './text.mjs';
import { detectStructure, parseAll } from './csv.mjs';
import { structure, realign } from './structure.mjs';
import { mapColumns, detectNameOrder, columnKindLabel } from './map.mjs';
import {
  cleanText,
  normalizeEmail,
  emailProblem,
  phoneDigits,
  phoneProblem,
  makeDateParser,
  makeMoneyParser,
  parseConsent,
  buildNameVocabulary,
  normalizeName,
  swapLastFirst,
} from './kinds.mjs';

let nextId = 1;

function nameKey(name) {
  return cleanText(name)
    .toLowerCase()
    .replace(/[^a-z0-9'’\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function customerKey(customer) {
  const n = nameKey(customer.name);
  if (!n) return null;
  if (customer.email) return `e|${n}|${String(customer.email).toLowerCase()}`;
  if (customer.phone) return `p|${n}|${phoneDigits(customer.phone)}`;
  return null;
}

function emptyCustomer() {
  return { name: '', email: null, phone: null, street: null, city: null, postcode: null, since: null, owesCents: null, mayEmail: null, extra: {} };
}

function splitAddressBlob(raw, customer) {
  if (!raw.includes('\n')) return { street: raw, city: null, postcode: null };
  const lines = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (lines.length < 2) return { street: lines.join(' '), city: null, postcode: null };
  const last = lines[lines.length - 1];
  const m = /^(.*?)\s+(\d{4,6})$/.exec(last);
  if (m && !customer.city && !customer.postcode) {
    return { street: lines.slice(0, -1).join(' '), city: cleanText(m[1]), postcode: cleanText(m[2]) };
  }
  return { street: lines.join(' '), city: null, postcode: null };
}

function extraKey(col) {
  return `extra:${col.heading || `Column ${col.index + 1}`}`;
}

function validate(imp, record) {
  const raw = record.raw;
  const customer = emptyCustomer();
  const problems = [];
  const line = record.line;

  customer.name = normalizeName(raw.name || '', imp.nameVocab);
  if (!customer.name) problems.push({ line, field: 'name', kind: 'name', reason: 'there is no name on this row, so there is nobody to put it under' });

  if (raw.email) {
    const problem = emailProblem(raw.email);
    if (problem) problems.push({ line, field: 'email', kind: 'email', reason: problem });
    else customer.email = normalizeEmail(raw.email);
  }

  if (raw.phone) {
    const problem = phoneProblem(raw.phone);
    if (problem) problems.push({ line, field: 'phone', kind: 'phone', reason: problem });
    else customer.phone = cleanText(raw.phone);
  }

  if (!customer.email && !customer.phone) {
    problems.push({ line, field: 'contact', kind: 'contact', reason: 'there is no email and no phone number, so there is nobody to put this under' });
  }

  if (raw.street) {
    const split = splitAddressBlob(raw.street, customer);
    customer.street = split.street;
    if (split.city) customer.city = split.city;
    if (split.postcode) customer.postcode = split.postcode;
  }
  if (raw.city) customer.city = cleanText(raw.city);
  if (raw.postcode) {
    if (/\.\d/.test(raw.postcode) || raw.postcode.length > 12) {
      problems.push({ line, field: 'postcode', kind: 'postcode', reason: `the spreadsheet has spoiled this postcode — it reads ${raw.postcode}` });
    } else {
      customer.postcode = cleanText(raw.postcode);
    }
  }

  if (raw.since) {
    const res = imp.dateParser ? imp.dateParser(raw.since) : { value: null, bad: 'that is not a date we can read' };
    if (res.value) customer.since = res.value;
    else problems.push({ line, field: 'since', kind: 'date', reason: res.bad || 'that date does not exist' });
  }

  if (raw.owesCents) {
    const res = imp.moneyParser ? imp.moneyParser(raw.owesCents) : { value: null, bad: 'that amount cannot be read' };
    if (res.value != null) customer.owesCents = res.value;
    else problems.push({ line, field: 'owesCents', kind: 'money', reason: res.bad || 'that amount cannot be read' });
  }

  if (raw.mayEmail) {
    const res = parseConsent(raw.mayEmail, imp.consentNegative);
    if (res.value != null) customer.mayEmail = res.value;
  }

  for (const [key, value] of Object.entries(raw)) {
    if (!key.startsWith('extra:')) continue;
    if (value) customer.extra[key.slice(6)] = cleanText(value);
  }

  record.customer = customer;
  record.problems = problems;
  record.ready = problems.length === 0;
  return record;
}

function buildRaw(imp, row) {
  const raw = {};
  const nameBits = {};
  for (const col of imp.columns) {
    const value = row.cells[col.index] ?? '';
    if (col.field === 'name') {
      if (col.sub) nameBits[col.sub] = cleanText(value);
      else nameBits.single = cleanText(value);
      continue;
    }
    if (col.field === 'extra') raw[extraKey(col)] = value;
    else raw[col.field] = value;
  }
  let nameRaw = '';
  if (nameBits.first || nameBits.last) nameRaw = [nameBits.first, nameBits.last].filter(Boolean).join(' ');
  else if (nameBits.single) {
    const nameCol = imp.columns.find((c) => c.field === 'name' && !c.sub);
    nameRaw = nameCol && nameCol.swap ? swapLastFirst(nameBits.single) : nameBits.single;
  }
  raw.name = nameRaw;
  return raw;
}

function buildRecords(imp) {
  const previous = new Map(imp.records.map((r) => [r.line, r]));
  imp.records = imp.dataRows.map((row) => {
    const old = previous.get(row.line);
    const raw = buildRaw(imp, row);
    const overrides = old ? old.overrides : {};
    for (const [field, value] of Object.entries(overrides)) raw[field] = value;
    const record = {
      line: row.line,
      cells: row.cells.slice(),
      raw,
      overrides,
      customer: null,
      problems: [],
      ready: false,
      committed: old ? old.committed : false,
    };
    return validate(imp, record);
  });
  refreshWaiting(imp);
  return imp;
}

function refreshWaiting(imp) {
  imp.waiting = [];
  for (const record of imp.records) {
    for (const p of record.problems) imp.waiting.push({ line: p.line, field: p.field, reason: p.reason });
  }
  imp.counts.waiting = imp.waiting.length;
  imp.counts.ready = imp.records.filter((r) => r.ready).length;
  imp.counts.newCustomers = imp.records.filter((r) => r.ready && !r.committed).length;
  return imp;
}

function refreshParsers(imp) {
  const sinceCol = imp.columns.find((c) => c.field === 'since');
  const owesCol = imp.columns.find((c) => c.field === 'owesCents');
  const consentCol = imp.columns.find((c) => c.field === 'mayEmail');
  imp.dateParser = makeDateParser(imp.dataRows.map((r) => (sinceCol ? r.cells[sinceCol.index] ?? '' : '')));
  imp.moneyParser = makeMoneyParser(imp.dataRows.map((r) => (owesCol ? r.cells[owesCol.index] ?? '' : '')));
  imp.consentNegative = !!(consentCol && consentCol.negative);
  imp.nameVocab = buildNameVocabulary(
    imp.columns
      .filter((c) => c.field === 'name' || c.sub === 'first' || c.sub === 'last')
      .flatMap((c) => imp.dataRows.map((r) => r.cells[c.index] ?? ''))
  );
}

export function analyse(buffer, fileName) {
  const { text: rawText, encoding } = decodeBuffer(buffer);
  const text = stripBom(rawText);
  const detected = detectStructure(text);
  const rows = parseAll(text, detected.delimiter, detected.quote);
  const st = structure(rows);
  const hasHeadings = st.header != null;
  const dataRows = realign(st.dataRows, st.width, st.profiles);
  const headings = hasHeadings ? rows[st.header.index].cells : [];
  const columns = detectNameOrder(mapColumns(dataRows, headings, hasHeadings), dataRows);
  for (const col of columns) col.kind = columnKindLabel(col);

  const counts = {
    lines: rows.length,
    blank: st.classified.filter((r) => r.kind === 'blank').length,
    heading: st.classified.filter((r) => r.kind === 'heading').length,
    title: st.classified.filter((r) => r.kind === 'title').length,
    footer: st.classified.filter((r) => r.kind === 'footer').length,
    data: dataRows.length,
    ready: 0,
    waiting: 0,
    newCustomers: 0,
    committed: 0,
    pending: 0,
  };

  const imp = {
    id: `imp_${nextId++}`,
    fileName: fileName || 'file',
    encoding,
    delimiter:
      detected.delimiter === '\t' ? 'tab' : detected.delimiter === ';' ? 'semicolon' : detected.delimiter === '|' ? 'pipe' : detected.delimiter === ',' ? 'comma' : 'none',
    quoteChar: detected.quote,
    hasHeadings,
    headerLine: hasHeadings ? rows[st.header.index].line : null,
    width: st.width,
    columns,
    dataRows,
    records: [],
    waiting: [],
    counts,
    undoStack: [],
    dateParser: null,
    moneyParser: null,
    consentNegative: false,
    nameVocab: new Map(),
  };
  refreshParsers(imp);
  buildRecords(imp);
  return imp;
}

const BOOK_FIELDS = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail'];

function fieldKey(imp, field) {
  if (BOOK_FIELDS.includes(field)) return field;
  const col = imp.columns.find((c) => (c.heading && c.heading === field) || `Column ${c.index + 1}` === field);
  if (col && col.field === 'extra') return extraKey(col);
  if (col) return col.field;
  return null;
}

function applyFix(imp, record, key, value) {
  record.overrides[key] = value;
  record.raw[key] = value;
  validate(imp, record);
  refreshWaiting(imp);
}

export function patchRecord(imp, line, field, typed) {
  const record = imp.records.find((r) => r.line === line);
  if (!record) return { ok: false, reason: 'that line is not in this file' };
  const key = fieldKey(imp, field);
  if (!key) return { ok: false, reason: 'we do not have a column like that' };
  applyFix(imp, record, key, cleanText(typed));
  return { ok: true, problems: record.problems, ready: record.ready };
}

function needsAtSign(value) {
  const v = cleanText(value);
  return /@@/.test(v) || /\s+at\s+/i.test(v);
}

function putAtSignBack(value) {
  return cleanText(value).replace(/\s+at\s+/gi, '@').replace(/@{2,}/g, '@');
}

export function repairRow(imp, line, field, repair) {
  const record = imp.records.find((r) => r.line === line);
  if (!record) return { ok: false, reason: 'that line is not in this file' };
  const key = fieldKey(imp, field);
  if (!key) return { ok: false, reason: 'we do not have a column like that' };
  const current = record.raw[key] ?? '';
  let value;
  if (repair === 'clear') value = '';
  else if (repair === 'at') {
    if (!needsAtSign(current)) return { ok: false, reason: 'there is no @ missing from that one' };
    value = putAtSignBack(current);
  } else return { ok: false, reason: 'we do not know how to do that' };
  applyFix(imp, record, key, value);
  return { ok: true, value };
}

export function repairGroup(imp, field, lines, repair) {
  const fixed = [];
  const failed = [];
  for (const line of lines) {
    const out = repairRow(imp, line, field, repair);
    if (out.ok) fixed.push(line);
    else failed.push({ line, reason: out.reason });
  }
  return { ok: fixed.length > 0, fixed: fixed.length, failed };
}

export function remapColumn(imp, index, field, negative) {
  const col = imp.columns.find((c) => c.index === index);
  if (!col) return { ok: false, reason: 'no such column' };
  if (field !== 'name') {
    for (const other of imp.columns) {
      if (other.sub && other.field === 'name') other.sub = null;
    }
  }
  col.field = field;
  col.sub = null;
  col.negative = !!negative;
  if (field === 'name') {
    const firstIdx = imp.columns.findIndex((c) => /first/i.test(c.heading || ''));
    const lastIdx = imp.columns.findIndex((c) => /last|nachname|surname/i.test(c.heading || ''));
    if (firstIdx >= 0 && lastIdx >= 0 && firstIdx !== lastIdx && imp.columns[firstIdx].index === index) {
      imp.columns[firstIdx].sub = 'first';
      imp.columns[lastIdx].sub = 'last';
      imp.columns[lastIdx].field = 'name';
    }
  }
  refreshParsers(imp);
  buildRecords(imp);
  return { ok: true };
}

export function setSwap(imp, index, swap) {
  const col = imp.columns.find((c) => c.index === index);
  if (!col) return { ok: false };
  col.swap = !!swap;
  buildRecords(imp);
  return { ok: true };
}

export { validate, refreshWaiting, buildRecords };
