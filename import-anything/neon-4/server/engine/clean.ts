import type { RawCsvRecord, SkippedLine } from './types.ts';

export interface CleanedTable {
  width: number;
  hasHeader: boolean;
  headerLine: number | null;
  headings: string[];
  dataRecords: RawCsvRecord[];
  skipped: SkippedLine[];
}

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const PHONE_LIKE = /^(?:\+?\d[\d\s\-./()]{6,}\d|\(\d{3}\)\s*\d{3}[\s\-.]\d{4}|\d{7,15}|\d\.\d+[eE][+-]\d+)$/;
const DATE_LIKE = /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{8}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})$/i;
const MONEY_LIKE = /^(?:[-+$€£]?\s*[$€£]?\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?-?|\(\s*[$€£]?\s*\d[\d.,]*\s*\)|\d[\d.,]*\s*CR)$/i;
const POSTCODE_LIKE = /^(?:\d{4,5}|[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}|[A-Z]\d[A-Z]\s*\d[A-Z]\d)$/i;
const STREET_LIKE = /^(?:\d+\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s.'-]+|[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s.-]+(?:straße|strasse|weg|gasse|platz|allee|ring|damm|ufer|stieg|grund)\s+\d+[a-z]?)$/i;

const KNOWN_HEADER_WORDS = new Set([
  'name', 'first', 'last', 'first name', 'last name', 'firstname', 'lastname', 'full name',
  'vorname', 'nachname', 'kunde', 'client', 'customer', 'guest', 'reader', 'member', 'account name',
  'email', 'e-mail', 'mail', 'email address', 'write to', 'courriel', 'correo',
  'phone', 'mobile', 'telephone', 'telefon', 'tel', 'tel.', 'ring', 'cell',
  'address', 'street', 'addr', 'addr1', 'straße', 'strasse', 'lives at', 'deliver to',
  'city', 'town', 'ort', 'stadt', 'ville',
  'zip', 'zip code', 'zipcode', 'postcode', 'post code', 'postal code', 'plz',
  'since', 'joined', 'customer since', 'customer from', 'reader since', 'first visit', 'first dinner', 'kunde seit', 'cust_since', 'date',
  'balance', 'balance due', 'owes', 'owes us', 'on the tab', 'outstanding', 'bal', 'account', 'offener betrag', 'saldo',
  'subscribed', 'newsletter', 'ok to email?', 'ok to email', 'email_opt_in', 'no emails', 'may we write', 'opt in', 'opt out',
  'notes', 'notes', 'dept', 'type', 'kd-nr', 'boot', 'class', 'careful with', 'piece', 'usual', 'last in', 'last order', 'wood', 'table', 'eats',
]);

/**
 * Strips leading title banners, detects header vs headerless tables, and removes
 * blank rows, mid-file page breaks, repeated headers, summary/TOTAL rows, and footers.
 */
export function cleanTableRecords(records: RawCsvRecord[]): CleanedTable {
  const skipped: SkippedLine[] = [];

  if (records.length === 0) {
    return { width: 0, hasHeader: false, headerLine: null, headings: [], dataRecords: [], skipped };
  }

  // 1. Determine dominant table width W (mode of non-empty record lengths >= 2)
  const lenCounts = new Map<number, number>();
  for (const r of records) {
    const nonEmpty = r.cells.some((c) => c.trim() !== '');
    if (!nonEmpty) continue;
    if (r.cells.length >= 2) {
      lenCounts.set(r.cells.length, (lenCounts.get(r.cells.length) ?? 0) + 1);
    }
  }

  let width = 0;
  let maxFreq = 0;
  for (const [len, freq] of lenCounts) {
    if (freq > maxFreq || (freq === maxFreq && len > width)) {
      width = len;
      maxFreq = freq;
    }
  }
  if (width === 0) {
    width = records[0].cells.length;
  }

  // 2. Strip leading title banner / blank lines before the table starts
  const titleTokens = new Set<string>();
  let tableStartIdx = 0;
  while (tableStartIdx < records.length) {
    const r = records[tableStartIdx];
    const nonEmptyCells = r.cells.map((c) => c.trim()).filter(Boolean);

    if (nonEmptyCells.length === 0) {
      skipped.push({
        line: r.startLine,
        preview: '(blank line)',
        kind: 'blank',
        reason: 'Empty line',
      });
      tableStartIdx++;
      continue;
    }

    // Narrow preamble row (e.g., 1-2 cells in a 9-column file, or title/printed banner)
    if (r.cells.length < width || (width >= 4 && nonEmptyCells.length <= 2 && isBannerLike(nonEmptyCells))) {
      for (const tok of nonEmptyCells) {
        if (tok.length >= 4) titleTokens.add(tok.toLowerCase());
      }
      skipped.push({
        line: r.startLine,
        preview: nonEmptyCells.join(' · ').slice(0, 100),
        kind: 'title',
        reason: 'Report title or preamble line',
      });
      tableStartIdx++;
      continue;
    }

    break;
  }

  if (tableStartIdx >= records.length) {
    return { width, hasHeader: false, headerLine: null, headings: [], dataRecords: [], skipped };
  }

  // 3. Determine whether records[tableStartIdx] is a header row or already customer data
  const firstRec = records[tableStartIdx];
  const sampleAfter = records
    .slice(tableStartIdx + 1, tableStartIdx + 35)
    .filter((r) => r.cells.length === width && r.cells.some((c) => c.trim() !== ''));

  const hasHeader = detectHasHeader(firstRec.cells, sampleAfter.map((r) => r.cells));

  let headings: string[];
  let headerLine: number | null = null;
  let dataStartIdx = tableStartIdx;

  if (hasHeader) {
    headerLine = firstRec.startLine;
    headings = firstRec.cells.map((c, idx) => {
      const trimmed = c.trim();
      return trimmed || `Column ${idx + 1}`;
    });
    dataStartIdx = tableStartIdx + 1;
  } else {
    headings = Array.from({ length: width }, (_, idx) => `Column ${idx + 1}`);
    dataStartIdx = tableStartIdx;
  }

  const normalizedHeaderSet = hasHeader
    ? headings.map((h) => h.trim().toLowerCase())
    : [];

  // 4. Filter remaining records: skip blank lines, page breaks, repeated headers, totals, footers
  const dataRecords: RawCsvRecord[] = [];

  for (let i = dataStartIdx; i < records.length; i++) {
    const r = records[i];
    const trimmed = r.cells.map((c) => c.trim());
    const nonEmpty = trimmed.filter(Boolean);

    // Blank row
    if (nonEmpty.length === 0) {
      skipped.push({
        line: r.startLine,
        preview: '(blank line)',
        kind: 'blank',
        reason: 'Empty line',
      });
      continue;
    }

    // Repeated header row mid-file (e.g. after page breaks in copperleaf)
    if (hasHeader && r.cells.length === width) {
      let exactMatches = 0;
      let comparable = 0;
      for (let c = 0; c < width; c++) {
        if (normalizedHeaderSet[c]) {
          comparable++;
          if (trimmed[c].toLowerCase() === normalizedHeaderSet[c]) {
            exactMatches++;
          }
        }
      }
      if (comparable >= 3 && exactMatches / comparable >= 0.65) {
        skipped.push({
          line: r.startLine,
          preview: nonEmpty.slice(0, 5).join(', '),
          kind: 'repeated_header',
          reason: 'Repeated column heading row in middle of file',
        });
        continue;
      }
    }

    // Page break / repeated title banner row (e.g. "Copperleaf Clock Repair", ..., "Page 2")
    if (isPageBreakRow(trimmed, nonEmpty, width, titleTokens)) {
      skipped.push({
        line: r.startLine,
        preview: nonEmpty.join(' · ').slice(0, 100),
        kind: 'page_break',
        reason: 'Page break or running report header',
      });
      continue;
    }

    // End-of-report / footer row (e.g. "End of report", "---")
    if (isFooterRow(trimmed, nonEmpty, width)) {
      skipped.push({
        line: r.startLine,
        preview: nonEmpty.join(' · ').slice(0, 100),
        kind: 'footer',
        reason: 'Report footer line',
      });
      continue;
    }

    // Totals / summary row (e.g. "TOTAL\t412 customers\t...\t30,991.56")
    if (isTotalRow(trimmed, nonEmpty, width)) {
      skipped.push({
        line: r.startLine,
        preview: nonEmpty.join(' · ').slice(0, 100),
        kind: 'total',
        reason: 'Summary or totals row',
      });
      continue;
    }

    // Decorative separator row (e.g. "---,---,---" or "========")
    if (nonEmpty.every((v) => /^[-=_*~.#]{3,}$/.test(v))) {
      skipped.push({
        line: r.startLine,
        preview: nonEmpty[0].slice(0, 40),
        kind: 'footer',
        reason: 'Divider line',
      });
      continue;
    }

    // Single-cell section title in a wide table (no email, no phone, no address digits)
    if (width >= 4 && nonEmpty.length === 1 && !EMAIL_LIKE.test(nonEmpty[0]) && !PHONE_LIKE.test(nonEmpty[0])) {
      skipped.push({
        line: r.startLine,
        preview: nonEmpty[0].slice(0, 100),
        kind: 'title',
        reason: 'Section heading or note line',
      });
      continue;
    }

    dataRecords.push(r);
  }

  return { width, hasHeader, headerLine, headings, dataRecords, skipped };
}

function isBannerLike(nonEmpty: string[]): boolean {
  const joined = nonEmpty.join(' ').trim();
  if (/^(printed|generated|exported|report|page\s+\d+|as of|created|date:|run date)/i.test(joined)) return true;
  if (nonEmpty.length === 1) return true;
  if (nonEmpty.some((v) => /^page\s+\d+(\s+of\s+\d+)?$/i.test(v))) return true;
  return false;
}

function isPageBreakRow(trimmed: string[], nonEmpty: string[], width: number, titleTokens: Set<string>): boolean {
  // Explicitly contains "Page N" or "Page N of M" and sparse cells
  const hasPageMarker = nonEmpty.some((v) => /^(page|seite|página|p\.)\s*\d+(\s*(of|\/|von)\s*\d+)?$/i.test(v));
  if (hasPageMarker && nonEmpty.length <= Math.max(3, Math.floor(width / 2))) {
    return true;
  }
  // Matches title banner text from top of file with very few cells
  if (width >= 4 && nonEmpty.length <= 2) {
    if (nonEmpty.some((v) => titleTokens.has(v.toLowerCase()))) {
      return true;
    }
  }
  return false;
}

function isFooterRow(trimmed: string[], nonEmpty: string[], width: number): boolean {
  if (nonEmpty.length > Math.max(2, Math.floor(width / 2))) return false;
  const first = nonEmpty[0];
  if (/^(end of report|end of file|end of list|report complete|printed\s+\d|generated\s+|confidential|\*{3,}|-{3,}|={3,}|continued)/i.test(first)) {
    return true;
  }
  return false;
}

function isTotalRow(trimmed: string[], nonEmpty: string[], width: number): boolean {
  // Never treat a row with an email address as a TOTAL row
  if (nonEmpty.some((v) => EMAIL_LIKE.test(v))) return false;

  const first = nonEmpty[0] ?? '';
  const startsWithTotal = /^(grand\s+total|sub[-\s]?total|total|totals|summary|gesamt|summe|totaux|totale|count|average|avg)\b[:\s]*$/i.test(first) ||
    /^(grand\s+total|sub[-\s]?total|total|totals|summary|gesamt|summe)\b/i.test(first) && nonEmpty.length <= Math.ceil(width * 0.5);

  if (!startsWithTotal) return false;

  // Confirm it's a summary row: either sparse cells, or contains a count like "412 customers", or ends with a number
  const hasCountPhrase = nonEmpty.some((v) => /^\d[\d,.\s]*\s*(customers?|clients?|records?|rows?|members?|guests?|accounts?|entries|items?|kunden)$/i.test(v));
  if (hasCountPhrase || nonEmpty.length <= Math.max(3, Math.ceil(width * 0.45))) {
    return true;
  }
  return false;
}

/**
 * Decides whether `firstRow` is a column header row or already data (headerless CSV like members.csv).
 */
function detectHasHeader(firstRow: string[], sampleRows: string[][]): boolean {
  const cells = firstRow.map((c) => c.trim());
  let dataSignalCount = 0;
  let headerWordHits = 0;

  for (let i = 0; i < cells.length; i++) {
    const val = cells[i];
    if (!val) continue;
    const low = val.toLowerCase();

    if (KNOWN_HEADER_WORDS.has(low)) {
      headerWordHits++;
      continue;
    }

    // Strong data-value signals that NEVER appear in real column headers
    if (EMAIL_LIKE.test(val)) dataSignalCount += 3;
    else if (PHONE_LIKE.test(val)) dataSignalCount += 2.5;
    else if (DATE_LIKE.test(val)) dataSignalCount += 2.5;
    else if (MONEY_LIKE.test(val)) dataSignalCount += 2;
    else if (POSTCODE_LIKE.test(val)) dataSignalCount += 2;
    else if (STREET_LIKE.test(val)) dataSignalCount += 2;
    else if (/^[A-Z]\d{3,}$/.test(val)) {
      // Looks like an ID like M91322 — check if subsequent rows in this col follow the same pattern
      const samePat = sampleRows.filter((r) => /^[A-Z]\d{3,}$/.test((r[i] ?? '').trim())).length;
      if (sampleRows.length > 0 && samePat / sampleRows.length > 0.6) {
        dataSignalCount += 2;
      }
    } else if (/^[A-Z]\d{1,3}$/.test(val)) {
      // Locker/slot code like B9 — check if subsequent rows follow same pattern
      const samePat = sampleRows.filter((r) => /^[A-Z]\d{1,3}$/.test((r[i] ?? '').trim())).length;
      if (sampleRows.length > 0 && samePat / sampleRows.length > 0.6) {
        dataSignalCount += 1.5;
      }
    }
  }

  if (dataSignalCount >= 3) return false;
  if (headerWordHits >= 2) return true;

  // Compare type shape of firstRow vs sampleRows:
  // If sampleRows have numeric/email/date/phone columns where firstRow has pure text, firstRow is a header!
  if (sampleRows.length >= 2) {
    let typeMismatchCount = 0;
    for (let c = 0; c < cells.length; c++) {
      const fVal = cells[c];
      if (!fVal) continue;
      const colVals = sampleRows.map((r) => (r[c] ?? '').trim()).filter(Boolean);
      if (colVals.length === 0) continue;

      const colHasTypedData =
        colVals.filter((v) => EMAIL_LIKE.test(v) || PHONE_LIKE.test(v) || DATE_LIKE.test(v) || MONEY_LIKE.test(v) || /^\d+$/.test(v)).length / colVals.length > 0.6;

      const firstIsTypedData =
        EMAIL_LIKE.test(fVal) || PHONE_LIKE.test(fVal) || DATE_LIKE.test(fVal) || MONEY_LIKE.test(fVal) || /^\d+$/.test(fVal);

      if (colHasTypedData && !firstIsTypedData) {
        typeMismatchCount++;
      }
    }
    if (typeMismatchCount >= 2) return true;
    if (typeMismatchCount === 0 && dataSignalCount >= 1.5) return false;
  }

  return dataSignalCount < 2;
}
