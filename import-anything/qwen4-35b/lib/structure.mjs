import { cleanText, looksLikeEmail, looksLikePhoneValue, looksLikePostcode, looksLikeName, looksLikeMoney, looksLikeDateValue } from './kinds.mjs';

const FOOTER_RE = /^(end of|total|totals|subtotal|sub total|grand total|summary|page\s+\d+|continued|continued on|the end|report end|count:|number of|exported|generated|printed|list of|all customers|end)\b/i;
const TITLE_RE = /^(print|report|client list|customer list|list|sheet|export|data|records|customers|members|contacts|page|of|as of|updated|download|extract|dump|results|query|select)/i;

function foldCells(cells) {
  return cells.map((c) => cleanText(c).toLowerCase().replace(/\s+/g, ' ')).join('\u0001');
}

function cellLooksLikeHeading(cell) {
  const v = cleanText(cell);
  if (!v) return false;
  if (v.length > 44) return false;
  if (/[0-9]/.test(v) && !/^(no\.?|nr|#|id|zip|plz|postcode)\s*\d*$/i.test(v)) {
    const digits = v.replace(/\D/g, '');
    if (digits.length > v.length * 0.4) return false;
  }
  if (looksLikeEmail(v) || looksLikePhoneValue(v) || looksLikeDateValue(v) || looksLikeMoney(v)) return false;
  if (!/[A-Za-zÀ-ÿ]/.test(v)) return false;
  const letters = v.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length < 2) return false;
  return true;
}

function rowHeadingScore(cells) {
  const filled = cells.map(cleanText).filter(Boolean);
  if (!filled.length) return 0;
  const good = filled.filter(cellLooksLikeHeading).length;
  return good / filled.length;
}

function dataLikeScore(cells) {
  const filled = cells.map(cleanText).filter(Boolean);
  if (!filled.length) return 0;
  let good = 0;
  for (const v of filled) {
    if (looksLikeEmail(v) || looksLikePhoneValue(v) || looksLikeDateValue(v) || looksLikeMoney(v) || looksLikeName(v) || /^\d+\s/.test(v)) good++;
  }
  return good / filled.length;
}

export function findHeader(rows) {
  const seen = new Map();
  for (const row of rows) {
    const key = foldCells(row.cells);
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const filled = row.cells.map(cleanText).filter(Boolean);
    if (filled.length < 2) continue;
    const key = foldCells(row.cells);
    const repeated = seen.get(key) > 1;
    const score = rowHeadingScore(row.cells);
    if (score < 0.6) continue;
    const after = rows.slice(i + 1, i + 40);
    const dataRows = after.filter((r) => dataLikeScore(r.cells) > 0.5).length;
    if (after.length && dataRows < Math.max(2, Math.floor(after.length * 0.3))) continue;
    const value = score * 10 + (repeated ? 6 : 0) + Math.min(filled.length, 12) * 0.3 - i * 0.05;
    if (!best || value > best.value) best = { index: i, value, repeated };
  }
  if (!best) return null;
  return { index: best.index, repeated: best.repeated };
}

function classifyRow(row, headerKey, width) {
  const filled = row.cells.map(cleanText).filter(Boolean);
  if (!filled.length) return 'blank';
  if (headerKey && foldCells(row.cells) === headerKey) return 'heading';
  const first = cleanText(filled[0]);
  if (FOOTER_RE.test(first)) return 'footer';
  const nonEmptyRatio = filled.length / Math.max(width, 1);
  const hasContact = filled.some((v) => looksLikeEmail(v) || looksLikePhoneValue(v));
  if (filled.length <= 2 && !hasContact) return 'title';
  if (nonEmptyRatio < 0.34 && !hasContact && filled.length <= 3) return 'title';
  if (filled.length <= 1) return 'title';
  return 'data';
}

export function classify(rows, headerIndex, width) {
  const headerKey = headerIndex != null ? foldCells(rows[headerIndex].cells) : null;
  return rows.map((row, i) => ({
    ...row,
    index: i,
    kind: i === headerIndex ? 'heading' : classifyRow(row, headerKey, width),
  }));
}

function kindOf(profile) {
  if (profile.emailFrac >= 0.5) return 'email';
  if (profile.phoneFrac >= 0.55) return 'phone';
  if (profile.dateFrac >= 0.6 && profile.moneyFrac < 0.4) return 'date';
  if (profile.moneyFrac >= 0.6) return 'money';
  if (profile.postcodeFrac >= 0.75 && profile.avgLen <= 8) return 'postcode';
  if (profile.addressFrac >= 0.55) return 'street';
  if (profile.nameFrac >= 0.55) return 'name';
  return 'text';
}

function matchKind(value, kind) {
  const v = cleanText(value);
  if (!v) return 0.4;
  switch (kind) {
    case 'email':
      return looksLikeEmail(v) ? 1 : 0;
    case 'phone':
      return looksLikePhoneValue(v) ? 1 : 0;
    case 'date':
      return looksLikeDateValue(v) ? 1 : 0;
    case 'money':
      return looksLikeMoney(v) ? 1 : 0.2;
    case 'postcode':
      return looksLikePostcode(v) && v.length <= 8 ? 1 : 0;
    case 'street':
      return /^\d+\s/.test(v) ? 1 : looksLikeName(v) ? 0.1 : 0.4;
    case 'name':
      return looksLikeName(v) ? 1 : 0;
    default:
      return 0.5;
  }
}

export function realign(rows, width, profiles) {
  if (!width) return rows;
  const kinds = profiles.map(kindOf);
  return rows.map((row) => {
    let cells = row.cells.slice();
    if (cells.length > width) {
      let bestScore = -1;
      let bestCells = null;
      for (let j = 0; j < cells.length - 1; j++) {
        const merged = cells.slice();
        merged.splice(j, 2, `${merged[j]} ${merged[j + 1]}`.replace(/\s+/g, ' ').trim());
        let score = 0;
        for (let i = 0; i < width; i++) score += matchKind(merged[i] ?? '', kinds[i]);
        if (score > bestScore) {
          bestScore = score;
          bestCells = merged;
        }
      }
      if (bestCells) {
        let base = 0;
        for (let i = 0; i < width; i++) base += matchKind(cells[i] ?? '', kinds[i]);
        if (bestScore > base + 0.5) cells = bestCells;
      }
    }
    while (cells.length < width) cells.push('');
    return { ...row, cells: cells.slice(0, width) };
  });
}

export function structure(rows) {
  const header = findHeader(rows);
  const width = header ? rows[header.index].cells.length : Math.max(0, ...rows.map((r) => r.cells.length));
  const classified = classify(rows, header ? header.index : null, width);
  const dataRows = classified.filter((r) => r.kind === 'data');
  const profiles = [];
  for (let i = 0; i < width; i++) {
    const values = dataRows.map((r) => r.cells[i] ?? '');
    profiles.push(profileOf(values));
  }
  return { header, width, classified, dataRows, profiles };
}

function profileOf(values) {
  const filled = values.map(cleanText).filter(Boolean);
  const total = filled.length || 1;
  const count = (fn) => filled.filter(fn).length;
  return {
    filled: filled.length,
    emailFrac: count(looksLikeEmail) / total,
    phoneFrac: count(looksLikePhoneValue) / total,
    postcodeFrac: count(looksLikePostcode) / total,
    dateFrac: count(looksLikeDateValue) / total,
    moneyFrac: count(looksLikeMoney) / total,
    nameFrac: count(looksLikeName) / total,
    addressFrac: count((v) => /^\d+\s/.test(v) && !looksLikePostcode(v)) / total,
    avgLen: filled.length ? filled.reduce((a, b) => a + b.length, 0) / filled.length : 0,
    uniqueFrac: new Set(filled.map((v) => v.toLowerCase())).size / total,
  };
}

export { TITLE_RE };
