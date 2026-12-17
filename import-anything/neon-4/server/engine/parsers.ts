import type { DateFormatKind, MoneyLocale } from './types.ts';

const EXCEL_ERROR_RE = /^#(?:N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|SPILL!|CALC!|GETTING_DATA|ERROR!)$/i;
const SCI_NOTATION_RE = /^[+-]?\d+(?:[.,]\d+)?[eE][+-]?\d+$/;

export function isExcelError(raw: string): boolean {
  return EXCEL_ERROR_RE.test(raw.trim());
}

export function isScientificNotation(raw: string): boolean {
  return SCI_NOTATION_RE.test(raw.trim());
}

export function collapseSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ø/gi, 'o').replace(/æ/gi, 'ae');
}

// ============================================================================
// NAME
// ============================================================================

const NAME_SUFFIX_RE = /^(?:jr\.?|sr\.?|ii|iii|iv|v|phd|ph\.d\.?|md|m\.d\.?|esq\.?|dds|llc|inc\.?)$/i;

export interface ParseResult<T> {
  ok: boolean;
  value: T | null;
  error?: {
    reason: string;
    groupKey: string;
    groupTitle: string;
    groupDescription: string;
    suggestion?: { label: string; value: string; kind: 'replace' | 'clear' };
  };
}

export function parseName(raw: string, flipLastFirst: boolean): ParseResult<string> {
  const trimmed = collapseSpaces(raw);
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a customer name`,
        groupKey: `name_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in customer name`,
        groupDescription: `Your spreadsheet put ${trimmed} where the customer's name should be.`,
      },
    };
  }
  if (flipLastFirst && trimmed.includes(',')) {
    const commaIdx = trimmed.indexOf(',');
    const left = collapseSpaces(trimmed.slice(0, commaIdx));
    const right = collapseSpaces(trimmed.slice(commaIdx + 1));
    if (left && right && !NAME_SUFFIX_RE.test(right)) {
      return { ok: true, value: collapseSpaces(`${right} ${left}`) };
    }
  }
  return { ok: true, value: trimmed };
}

/**
 * Checks whether a single name column is predominantly formatted as "Last, First".
 */
export function detectLastFirstNameColumn(values: string[]): boolean {
  const nonEmpty = values.map((v) => v.trim()).filter(Boolean);
  if (nonEmpty.length === 0) return false;
  let commaPairs = 0;
  for (const v of nonEmpty) {
    const parts = v.split(',');
    if (parts.length === 2) {
      const left = parts[0].trim();
      const right = parts[1].trim();
      if (left && right && !NAME_SUFFIX_RE.test(right) && !/\d/.test(left) && !/\d/.test(right)) {
        commaPairs++;
      }
    }
  }
  return commaPairs / nonEmpty.length >= 0.5;
}

/**
 * Picks cleaner casing when two matching duplicate rows differ only in capitalization
 * (e.g. existing "Jack Marquardt" vs incoming "JACK Marquardt" -> keep "Jack Marquardt").
 */
export function chooseBetterNameCasing(existing: string, incoming: string): string {
  const eNorm = collapseSpaces(existing);
  const iNorm = collapseSpaces(incoming);
  if (eNorm.toLowerCase() !== iNorm.toLowerCase()) {
    return iNorm; // genuinely different string, lower row wins
  }
  const hasShoutWord = (s: string) =>
    s.split(/\s+/).some((w) => w.length >= 2 && w === w.toUpperCase() && w !== w.toLowerCase());
  const isAllLower = (s: string) => s === s.toLowerCase() && s !== s.toUpperCase();

  const eBad = hasShoutWord(eNorm) || isAllLower(eNorm);
  const iBad = hasShoutWord(iNorm) || isAllLower(iNorm);

  if (!eBad && iBad) return eNorm;
  return iNorm;
}

// ============================================================================
// EMAIL
// ============================================================================

const STRICT_EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function parseEmail(raw: string, commonDomains: string[] = []): ParseResult<string> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of an email address`,
        groupKey: `email_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in email`,
        groupDescription: `Your spreadsheet put ${trimmed} where an email address should be.`,
      },
    };
  }

  // Valid strict email?
  if (STRICT_EMAIL_RE.test(trimmed) && !trimmed.includes('..')) {
    return { ok: true, value: trimmed.toLowerCase() };
  }

  // Classify specific human-readable email error so identical problems group into ONE job!
  if (trimmed.includes('@@')) {
    const fixed = trimmed.replace(/@@+/g, '@').toLowerCase();
    const isFixValid = STRICT_EMAIL_RE.test(fixed);
    return {
      ok: false,
      value: null,
      error: {
        reason: `Has two @ signs ("@@") instead of one`,
        groupKey: 'email_double_at',
        groupTitle: 'Emails with double "@@"',
        groupDescription: 'These email addresses have "@@" where a single "@" should be.',
        suggestion: isFixValid ? { label: `Fix to ${fixed}`, value: fixed, kind: 'replace' } : undefined,
      },
    };
  }

  if (/\s+at\s+/i.test(trimmed)) {
    const fixed = trimmed.replace(/\s+at\s+/i, '@').replace(/\s+/g, '').toLowerCase();
    const isFixValid = STRICT_EMAIL_RE.test(fixed);
    return {
      ok: false,
      value: null,
      error: {
        reason: `Written with " at " instead of "@" (not a valid email yet)`,
        groupKey: 'email_word_at',
        groupTitle: 'Emails written with " at " instead of "@"',
        groupDescription: 'These email addresses spell out " at " where "@" belongs.',
        suggestion: isFixValid ? { label: `Fix to ${fixed}`, value: fixed, kind: 'replace' } : undefined,
      },
    };
  }

  if (trimmed.includes('@') && trimmed.endsWith('.')) {
    const domPart = trimmed.slice(trimmed.indexOf('@') + 1).toLowerCase(); // e.g. "orrinnet."
    // Look for a matching domain in commonDomains from the rest of the file!
    const matchedDomain = commonDomains.find((d) => d.startsWith(domPart));
    const fixed = matchedDomain ? `${trimmed.slice(0, trimmed.indexOf('@') + 1)}${matchedDomain}`.toLowerCase() : null;
    const tldHint = matchedDomain ? matchedDomain.slice(domPart.length) : null;
    return {
      ok: false,
      value: null,
      error: {
        reason: `Missing the ending after "${domPart}" (incomplete domain)`,
        groupKey: `email_trailing_dot:${domPart}`,
        groupTitle: `Emails ending with "@${domPart}" (missing ending)`,
        groupDescription: tldHint
          ? `These emails cut off right after "@${domPart}". Other rows in this file use "@${matchedDomain}".`
          : `These emails cut off right after the dot in "@${domPart}".`,
        suggestion: fixed && STRICT_EMAIL_RE.test(fixed)
          ? { label: `Complete to ${fixed}`, value: fixed, kind: 'replace' }
          : undefined,
      },
    };
  }

  if (!trimmed.includes('@')) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Missing "@" and domain — "${trimmed}" isn't a complete email address`,
        groupKey: 'email_missing_at',
        groupTitle: 'Incomplete emails (missing "@domain")',
        groupDescription: 'These entries have only the first part of an email address, with no "@" or domain.',
      },
    };
  }

  if (/\s/.test(trimmed)) {
    const fixed = trimmed.replace(/\s+/g, '').toLowerCase();
    return {
      ok: false,
      value: null,
      error: {
        reason: `Contains spaces — email addresses can't have spaces`,
        groupKey: 'email_spaces',
        groupTitle: 'Emails containing spaces',
        groupDescription: 'Extra spaces slipped into these email addresses.',
        suggestion: STRICT_EMAIL_RE.test(fixed) ? { label: `Remove spaces (${fixed})`, value: fixed, kind: 'replace' } : undefined,
      },
    };
  }

  return {
    ok: false,
    value: null,
    error: {
      reason: `"${trimmed}" isn't a valid email address`,
      groupKey: 'email_invalid',
      groupTitle: 'Invalid email addresses',
      groupDescription: 'These email addresses are not formatted in a way email systems accept.',
    },
  };
}

// ============================================================================
// PHONE
// ============================================================================

export function parsePhone(raw: string): ParseResult<string> {
  const trimmed = collapseSpaces(raw);
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a phone number`,
        groupKey: `phone_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in phone`,
        groupDescription: `Your spreadsheet put ${trimmed} where a phone number should be.`,
      },
    };
  }
  if (isScientificNotation(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Ruined by spreadsheet scientific notation ("${trimmed}") — the last digits were rounded off`,
        groupKey: 'phone_sci_notation',
        groupTitle: 'Phone numbers ruined by spreadsheet (scientific notation)',
        groupDescription: 'Excel or Google Sheets turned these phone numbers into scientific notation (like 5.55499E+09), losing the last digits. Type the real number, or clear it if the customer already has an email.',
      },
    };
  }

  // Strip optional extension (e.g. "x123", "ext. 45")
  const withoutExt = trimmed.replace(/\s*(?:ext\.?|extension|x)\s*\d+$/i, '');
  if (/[A-Za-zÀ-ÿ]/.test(withoutExt)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Contains letters ("${trimmed}") — doesn't look like a phone number`,
        groupKey: 'phone_letters',
        groupTitle: 'Phone numbers with letters or text',
        groupDescription: 'These phone cells contain text instead of a phone number.',
      },
    };
  }

  const digits = withoutExt.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Only ${digits.length} digits ("${trimmed}") — doesn't look like a complete phone number`,
        groupKey: 'phone_bad_length',
        groupTitle: 'Incomplete or unusual phone numbers',
        groupDescription: 'Phone numbers should have between 7 and 15 digits.',
      },
    };
  }

  return { ok: true, value: trimmed };
}

/**
 * Normalizes a phone string for identity matching ("Capitals and spaces don't count",
 * and different punctuation like +1 555 744 8790 vs 555.744.8790 represent the same number).
 */
export function normalizePhoneForMatch(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
}

// ============================================================================
// STREET / CITY / POSTCODE / COMBINED ADDRESS
// ============================================================================

export function parseTextField(raw: string, fieldLabel: string, fieldKey: string): ParseResult<string> {
  const trimmed = collapseSpaces(raw);
  if (!trimmed) return { ok: true, value: null };
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a ${fieldLabel}`,
        groupKey: `${fieldKey}_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in ${fieldLabel}`,
        groupDescription: `Your spreadsheet put ${trimmed} where the ${fieldLabel} should be. Type the real ${fieldLabel} or clear it to leave blank.`,
      },
    };
  }
  return { ok: true, value: trimmed };
}

export function parsePostcode(raw: string, padTo5Digits: boolean): ParseResult<string> {
  const trimmed = collapseSpaces(raw);
  if (!trimmed) return { ok: true, value: null };
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a postcode`,
        groupKey: `postcode_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in postcode`,
        groupDescription: `Your spreadsheet put ${trimmed} where the postcode should be.`,
      },
    };
  }
  if (isScientificNotation(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Postcode ruined by spreadsheet scientific notation ("${trimmed}")`,
        groupKey: 'postcode_sci_notation',
        groupTitle: 'Postcodes ruined by spreadsheet',
        groupDescription: 'These postcodes were turned into scientific notation.',
      },
    };
  }
  if (padTo5Digits && /^\d{3,4}$/.test(trimmed)) {
    return { ok: true, value: trimmed.padStart(5, '0') };
  }
  return { ok: true, value: trimmed };
}

export interface SplitAddress {
  street: string | null;
  city: string | null;
  postcode: string | null;
}

/**
 * Splits a combined address cell such as:
 * - "256 Creamery Rd\nLittle Sedge 04033"
 * - "256 Creamery Rd\nLittle Sedge, ME 04033"
 * - "Mühlenstraße 51\n22933 Süderbrück"
 * - "256 Creamery Rd\nLittle Sedge\n04033"
 * - "256 Creamery Rd, Little Sedge 04033"
 */
export function parseCombinedAddress(raw: string): ParseResult<SplitAddress> {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) {
    return { ok: true, value: { street: null, city: null, postcode: null } };
  }
  if (isExcelError(normalized)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${normalized}) instead of an address`,
        groupKey: `street_excel_error:${normalized.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${normalized}" in address`,
        groupDescription: `Your spreadsheet put ${normalized} where the address should be.`,
      },
    };
  }

  const lines = normalized.split('\n').map((l) => collapseSpaces(l)).filter(Boolean);
  if (lines.length === 2) {
    const street = lines[0];
    const second = lines[1];
    const parsedCityZip = splitCityAndPostcode(second);
    return {
      ok: true,
      value: {
        street,
        city: parsedCityZip.city,
        postcode: parsedCityZip.postcode,
      },
    };
  }

  if (lines.length >= 3) {
    const last = lines[lines.length - 1];
    if (/^(?:\d{4,5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}|[A-Z]\d[A-Z]\s*\d[A-Z]\d)$/i.test(last)) {
      return {
        ok: true,
        value: {
          street: lines.slice(0, -2).join(', '),
          city: lines[lines.length - 2],
          postcode: last,
        },
      };
    }
    const parsedLast = splitCityAndPostcode(last);
    return {
      ok: true,
      value: {
        street: lines.slice(0, -1).join(', '),
        city: parsedLast.city,
        postcode: parsedLast.postcode,
      },
    };
  }

  // Single line with comma: "256 Creamery Rd, Little Sedge 04033"
  const parts = lines[0].split(',').map((p) => collapseSpaces(p)).filter(Boolean);
  if (parts.length >= 2) {
    const parsedTail = splitCityAndPostcode(parts.slice(1).join(', '));
    return {
      ok: true,
      value: {
        street: parts[0],
        city: parsedTail.city,
        postcode: parsedTail.postcode,
      },
    };
  }

  return { ok: true, value: { street: lines[0], city: null, postcode: null } };
}

function splitCityAndPostcode(line: string): { city: string | null; postcode: string | null } {
  const s = collapseSpaces(line);
  // UK postcode at end: "Bristol BS1 4TR"
  const ukEnd = s.match(/^(.+?)[,\s]+([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})$/i);
  if (ukEnd) {
    return { city: ukEnd[1].replace(/,\s*$/, '').trim(), postcode: ukEnd[2].toUpperCase() };
  }
  // Canadian postcode at end: "Toronto M5V 2T6"
  const caEnd = s.match(/^(.+?)[,\s]+([A-Z]\d[A-Z]\s*\d[A-Z]\d)$/i);
  if (caEnd) {
    return { city: caEnd[1].replace(/,\s*$/, '').trim(), postcode: caEnd[2].toUpperCase() };
  }
  // European postcode at start: "22933 Süderbrück"
  const euStart = s.match(/^(\d{4,5})\s+(.+)$/);
  if (euStart) {
    return { city: euStart[2].trim(), postcode: euStart[1] };
  }
  // US/general postcode at end: "Little Sedge 04033" or "Little Sedge, ME 04033"
  const numEnd = s.match(/^(.+?)[,\s]+(\d{4,5}(?:-\d{4})?)$/);
  if (numEnd) {
    // Strip optional trailing 2-letter US state after comma ("Little Sedge, ME")
    const cityRaw = numEnd[1].replace(/,\s*[A-Z]{2}$/, '').replace(/,\s*$/, '').trim();
    return { city: cityRaw || null, postcode: numEnd[2] };
  }
  return { city: s || null, postcode: null };
}

// ============================================================================
// DATES
// ============================================================================

const MONTH_NAMES: Record<string, number> = {
  // English
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
  // German
  januar: 1, jän: 1, jänner: 1,
  februar: 2,
  mär: 3, maer: 3, märz: 3, maerz: 3,
  mai: 5,
  juni: 6,
  juli: 7,
  okt: 10, oktober: 10,
  dez: 12, dezember: 12,
  // French
  janv: 1, janvier: 1,
  fév: 2, fev: 2, février: 2, fevrier: 2,
  mars: 3,
  avr: 4, avril: 4,
  juin: 6,
  juil: 7, juillet: 7,
  août: 8, aout: 8,
  déc: 12, decembre: 12, décembre: 12,
  // Spanish
  ene: 1, enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  ago: 8, agosto: 8,
  septiembre: 9,
  octubre: 10,
  noviembre: 11,
  dic: 12, diciembre: 12,
};

const MONTH_FULL_EN = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function expandTwoDigitYear(yy: number): number {
  // For shop customer lists: 00..49 -> 2000..2049, 50..99 -> 1950..1999
  return yy < 50 ? 2000 + yy : 1900 + yy;
}

function validateCalendarDate(year: number, month: number, day: number, raw: string): ParseResult<string> {
  if (year < 1900 || year > 2100) {
    return invalidDateResult(raw, `Year ${year} in "${raw}" is out of range`);
  }
  if (month < 1 || month > 12) {
    return invalidDateResult(raw, `Month ${month} in "${raw}" doesn't exist (months are 1 to 12)`);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return invalidDateResult(
      raw,
      `${MONTH_FULL_EN[month]} ${year} only has ${maxDay} days ("${raw}" doesn't exist)`,
    );
  }
  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { ok: true, value: iso };
}

function invalidDateResult(raw: string, reason: string): ParseResult<string> {
  const keyRaw = raw.trim();
  return {
    ok: false,
    value: null,
    error: {
      reason,
      groupKey: `date_invalid:${keyRaw}`,
      groupTitle: `Impossible date "${keyRaw}"`,
      groupDescription: `${reason}. Type a valid date (like YYYY-MM-DD) or clear it if the date isn't known.`,
    },
  };
}

/**
 * Infers the column-wide date format from all non-empty values so ambiguous dates
 * like 05/08/2019 are interpreted with 100% consistency (MM/DD vs DD/MM!).
 */
export function detectDateColumnFormat(values: string[]): { format: DateFormatKind; matchRatio: number } {
  const nonEmpty = values.map((v) => v.trim()).filter(Boolean);
  if (nonEmpty.length === 0) return { format: 'auto', matchRatio: 0 };

  let isoCnt = 0;
  let ymdSlashCnt = 0;
  let ymdCompactCnt = 0;
  let dotCnt = 0;
  let slashCnt = 0;
  let slashFirstGt12 = 0;
  let slashSecondGt12 = 0;
  let dMonYCnt = 0;
  let monDYCnt = 0;
  let excelSerialCnt = 0;

  for (const v of nonEmpty) {
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(v)) {
      isoCnt++;
    } else if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(v)) {
      ymdSlashCnt++;
    } else if (/^(?:19|20)\d{6}$/.test(v)) {
      const m = Number(v.slice(4, 6));
      const d = Number(v.slice(6, 8));
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) ymdCompactCnt++;
    } else if (/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(v)) {
      dotCnt++;
    } else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(v)) {
      slashCnt++;
      const parts = v.split(/[/-]/).map(Number);
      if (parts[0] > 12 && parts[0] <= 31) slashFirstGt12++;
      if (parts[1] > 12 && parts[1] <= 31) slashSecondGt12++;
    } else if (/^\d{1,2}\.?\s+[A-Za-zÀ-ÿ]+\.?\s+\d{2,4}$/.test(v)) {
      const parts = v.replace(/\./g, '').split(/\s+/);
      if (MONTH_NAMES[parts[1].toLowerCase()]) dMonYCnt++;
    } else if (/^[A-Za-zÀ-ÿ]+\.?\s+\d{1,2},?\s+\d{2,4}$/.test(v)) {
      const parts = v.replace(/[.,]/g, '').split(/\s+/);
      if (MONTH_NAMES[parts[0].toLowerCase()]) monDYCnt++;
    } else if (/^\d{5}$/.test(v)) {
      const num = Number(v);
      // Excel serial dates from 1982 (30000) to 2050 (55000)
      if (num >= 30000 && num <= 55000) excelSerialCnt++;
    }
  }

  const candidates: Array<{ format: DateFormatKind; count: number }> = [
    { format: 'iso', count: isoCnt },
    { format: 'ymd_slash', count: ymdSlashCnt },
    { format: 'ymd_compact', count: ymdCompactCnt },
    { format: 'dmy_dot', count: dotCnt },
    { format: slashFirstGt12 >= slashSecondGt12 && slashFirstGt12 > 0 ? 'dmy_slash' : 'mdy_slash', count: slashCnt },
    { format: 'd_mon_y', count: dMonYCnt },
    { format: 'mon_d_y', count: monDYCnt },
    { format: 'excel_serial', count: excelSerialCnt },
  ];

  candidates.sort((a, b) => b.count - a.count);
  const best = candidates[0];
  return { format: best.count > 0 ? best.format : 'auto', matchRatio: best.count / nonEmpty.length };
}

export function parseDate(
  raw: string,
  format: DateFormatKind,
  allowFlexibleFallback = false,
): ParseResult<string> {
  const trimmed = collapseSpaces(raw);
  if (!trimmed) return { ok: true, value: null };
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a date`,
        groupKey: `date_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in date`,
        groupDescription: `Your spreadsheet put ${trimmed} where a date should be.`,
      },
    };
  }

  // ISO YYYY-MM-DD (always unambiguous!)
  const isoM = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoM) {
    return validateCalendarDate(Number(isoM[1]), Number(isoM[2]), Number(isoM[3]), trimmed);
  }

  // YYYY/MM/DD (always unambiguous!)
  const ymdSlashM = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (ymdSlashM) {
    return validateCalendarDate(Number(ymdSlashM[1]), Number(ymdSlashM[2]), Number(ymdSlashM[3]), trimmed);
  }

  // Compact YYYYMMDD
  if (/^\d{8}$/.test(trimmed)) {
    return validateCalendarDate(
      Number(trimmed.slice(0, 4)),
      Number(trimmed.slice(4, 6)),
      Number(trimmed.slice(6, 8)),
      trimmed,
    );
  }

  // Excel serial number (only when format is excel_serial or explicit 5-digit in range during excel import)
  if ((format === 'excel_serial' || format === 'auto') && /^\d{5}(?:\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial >= 25569 && serial <= 60000) {
      // Excel 1900 epoch with Lotus 1-2-3 leap-year bug: day 61+ is 1899-12-30 + serial days
      const ms = Date.UTC(1899, 11, 30) + serial * 86400_000;
      const d = new Date(ms);
      return validateCalendarDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), trimmed);
    }
  }

  // Dot-separated DD.MM.YYYY (European)
  const dotM = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (dotM) {
    let y = Number(dotM[3]);
    if (y < 100) y = expandTwoDigitYear(y);
    return validateCalendarDate(y, Number(dotM[2]), Number(dotM[1]), trimmed);
  }

  // Slash/dash numeric dates: respect detected column order (DD/MM vs MM/DD)!
  const slashM = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashM) {
    const a = Number(slashM[1]);
    const b = Number(slashM[2]);
    let y = Number(slashM[3]);
    if (y < 100) y = expandTwoDigitYear(y);

    if (format === 'dmy_slash') {
      return validateCalendarDate(y, b, a, trimmed);
    }
    if (format === 'mdy_slash') {
      return validateCalendarDate(y, a, b, trimmed);
    }
    // Auto / flexible edit fallback
    if (a > 12 && b <= 12) return validateCalendarDate(y, b, a, trimmed);
    if (b > 12 && a <= 12) return validateCalendarDate(y, a, b, trimmed);
    return validateCalendarDate(y, a, b, trimmed);
  }

  // D Mon YYYY (e.g. "23 May 2012", "4 Nov 2011")
  const dMonM = trimmed.match(/^(\d{1,2})\.?\s+([A-Za-zÀ-ÿ]+)\.?,?\s+(\d{2,4})$/);
  if (dMonM) {
    const month = MONTH_NAMES[dMonM[2].toLowerCase()];
    if (month) {
      let y = Number(dMonM[3]);
      if (y < 100) y = expandTwoDigitYear(y);
      return validateCalendarDate(y, month, Number(dMonM[1]), trimmed);
    }
  }

  // Mon D, YYYY (e.g. "Jul 5, 2022")
  const monDM = trimmed.match(/^([A-Za-zÀ-ÿ]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2,4})$/i);
  if (monDM) {
    const month = MONTH_NAMES[monDM[1].toLowerCase()];
    if (month) {
      let y = Number(monDM[3]);
      if (y < 100) y = expandTwoDigitYear(y);
      return validateCalendarDate(y, month, Number(monDM[2]), trimmed);
    }
  }

  if (allowFlexibleFallback) {
    // Also accept YYYY.MM.DD on manual input
    const ymdDot = trimmed.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})$/);
    if (ymdDot) {
      return validateCalendarDate(Number(ymdDot[1]), Number(ymdDot[2]), Number(ymdDot[3]), trimmed);
    }
  }

  return invalidDateResult(trimmed, `Can't read "${trimmed}" as a calendar date`);
}

// ============================================================================
// MONEY (WHOLE CENTS, EXACT INTEGER ARITHMETIC)
// ============================================================================

export function detectMoneyColumnFormat(values: string[]): MoneyLocale {
  let commaDecEvidence = 0;
  let dotDecEvidence = 0;

  for (const raw of values) {
    const s = raw.trim();
    if (!s) continue;
    // "1.656,99" or "29,85" -> comma decimal
    if (/\d\.\d{3},\d{2}\b/.test(s) || /^-?[$€£]?\s*\d+,\d{2}(?:\s*(?:CR|DR|-))?$/i.test(s)) {
      commaDecEvidence++;
    }
    // "1,054.14" or "37.58" or "171.2" -> dot decimal
    if (/\d,\d{3}\.\d{1,2}\b/.test(s) || /^-?[$€£]?\s*\d+\.\d{1,2}(?:\s*(?:CR|DR|-))?$/i.test(s)) {
      dotDecEvidence++;
    }
  }

  return commaDecEvidence > dotDecEvidence ? 'comma_decimal' : 'dot_decimal';
}

export function parseMoney(raw: string, locale: MoneyLocale): ParseResult<number> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) instead of a balance amount`,
        groupKey: `money_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in balance`,
        groupDescription: `Your spreadsheet put ${trimmed} where a money amount should be.`,
      },
    };
  }
  if (isScientificNotation(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Amount was ruined by spreadsheet scientific notation ("${trimmed}")`,
        groupKey: 'money_sci_notation',
        groupTitle: 'Amounts ruined by spreadsheet',
        groupDescription: 'These balance amounts were turned into scientific notation.',
      },
    };
  }

  // Accounting dash for zero: "-", " - ", "—", "–"
  if (/^[-—–]$/.test(trimmed) || /^[$€£]\s*[-—–]$/.test(trimmed)) {
    return { ok: true, value: 0 };
  }

  let s = trimmed;
  let negative = false;

  // Accounting parentheses: "(48.94)" or "($48.94)"
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  }

  // Credit / Debit suffixes or prefixes: "59.91 CR" -> negative (shop owes customer!), "DR" -> positive
  if (/\bCR$/i.test(s)) {
    negative = !negative;
    s = s.replace(/\s*CR$/i, '').trim();
  } else if (/^CR\b/i.test(s)) {
    negative = !negative;
    s = s.replace(/^CR\s*/i, '').trim();
  } else if (/\bDR$/i.test(s)) {
    s = s.replace(/\s*DR$/i, '').trim();
  }

  // Leading/trailing minus or plus around currency symbols: "-$88.30", "$-88.30", "21.18-"
  if (s.endsWith('-')) {
    negative = !negative;
    s = s.slice(0, -1).trim();
  }
  if (s.startsWith('-')) {
    negative = !negative;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  // Strip currency symbols/codes (including A$, C$, US$, NZ$, HK$, S$)
  s = s.replace(/^(?:(?:US|CA|AU|NZ|HK|SG|A|C|S)?[$€£¥]|USD|EUR|GBP|CAD|AUD|CHF|NZD)\s*/i, '');
  s = s.replace(/\s*(?:(?:US|CA|AU|NZ|HK|SG|A|C|S)?[$€£¥]|USD|EUR|GBP|CAD|AUD|CHF|NZD)$/i, '');

  // Check again for inner leading minus (e.g. "$-88.30")
  if (s.startsWith('-')) {
    negative = !negative;
    s = s.slice(1).trim();
  }

  // Strip narrow/regular spaces used as thousands separators (e.g. "1 234,56")
  s = s.replace(/[\s\u00a0\u202f']/g, '');

  if (!s) {
    return invalidMoneyResult(trimmed);
  }

  // Determine decimal separator for this value (auto-override if unambiguously mixed on manual edit)
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  let effectiveLocale = locale;
  if (hasComma && hasDot) {
    effectiveLocale = s.lastIndexOf(',') > s.lastIndexOf('.') ? 'comma_decimal' : 'dot_decimal';
  } else if (hasComma && !hasDot) {
    // e.g. "29,85" vs "1,000"
    if (/^\d+,\d{1,2}$/.test(s) && !/^\d{1,3},\d{3}$/.test(s)) {
      effectiveLocale = 'comma_decimal';
    } else if (/^\d{1,3}(?:,\d{3})+$/.test(s)) {
      effectiveLocale = 'dot_decimal';
    }
  } else if (hasDot && !hasComma) {
    if (/^\d+\.\d{1,2}$/.test(s) && !/^\d{1,3}\.\d{3}$/.test(s)) {
      effectiveLocale = 'dot_decimal';
    } else if (/^\d{1,3}(?:\.\d{3})+$/.test(s) && locale === 'comma_decimal') {
      effectiveLocale = 'comma_decimal';
    }
  }

  let normalizedNum = s;
  if (effectiveLocale === 'comma_decimal') {
    // Dots are thousands separators, comma is decimal
    if (!/^\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?$|^\d+(?:,\d{1,2})?$/.test(s)) {
      return invalidMoneyResult(trimmed);
    }
    normalizedNum = s.replace(/\./g, '').replace(',', '.');
  } else {
    // Commas are thousands separators, dot is decimal
    if (!/^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$|^\d+(?:\.\d{1,2})?$/.test(s)) {
      return invalidMoneyResult(trimmed);
    }
    normalizedNum = s.replace(/,/g, '');
  }

  const [wholePart, fracPart = ''] = normalizedNum.split('.');
  if (!/^\d+$/.test(wholePart) || (fracPart && !/^\d{1,2}$/.test(fracPart))) {
    return invalidMoneyResult(trimmed);
  }

  const whole = Number(wholePart);
  const cents = Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(whole)) {
    return invalidMoneyResult(trimmed);
  }
  const totalCents = whole * 100 + cents;
  if (totalCents === 0) return { ok: true, value: 0 };
  return { ok: true, value: negative ? -totalCents : totalCents };
}

function invalidMoneyResult(raw: string): ParseResult<number> {
  return {
    ok: false,
    value: null,
    error: {
      reason: `Can't read "${raw}" as a money amount`,
      groupKey: `money_invalid:${raw}`,
      groupTitle: `Unreadable balance "${raw}"`,
      groupDescription: `This balance couldn't be read as a money amount. Type a number like 12.50 (or -12.50 if the shop owes them), or clear it.`,
    },
  };
}

// ============================================================================
// BOOLEAN / MAY EMAIL
// ============================================================================

const POS_BOOL_TOKENS = new Set([
  'true', 't', 'yes', 'y', '1', 'ja', 'j', 'oui', 'sí', 'si',
  'yes please', 'ok', 'okay', 'opt in', 'opt-in', 'optin',
  'subscribed', 'subscribe', 'sure', 'allow', 'allowed', 'active', 'on', '✓', '✔',
]);

const NEG_BOOL_TOKENS = new Set([
  'false', 'f', 'no', 'n', '0', 'nein', 'non',
  'no thanks', 'no thank you', 'opt out', 'opt-out', 'optout',
  'unsubscribed', 'unsubscribe', 'never', 'deny', 'denied', 'off', 'do not email', 'no emails',
]);

const CHECKBOX_MARK_TOKENS = new Set(['x', '✓', '✔', '1', 'yes', 'y', 'true', 'ja', 'oui', 'sí']);

export function parseMayEmail(
  raw: string,
  opts: { inverted?: boolean; optOutCheckbox?: boolean } = {},
): ParseResult<boolean> {
  const trimmed = collapseSpaces(raw);
  const low = trimmed.toLowerCase();

  if (!trimmed) {
    // In a 2-state opt-out checkbox column like Saltbox's "No emails" ('x' vs ''),
    // unchecked blank means NOT opted out -> true!
    // In all normal/opt-in columns, empty cell is only empty -> null (preserves earlier row on merge, resolves to false if unknown).
    if (opts.inverted && opts.optOutCheckbox) {
      return { ok: true, value: true };
    }
    return { ok: true, value: null };
  }

  if (isExcelError(trimmed)) {
    return {
      ok: false,
      value: null,
      error: {
        reason: `Spreadsheet error (${trimmed}) in email permission column`,
        groupKey: `mayEmail_excel_error:${trimmed.toUpperCase()}`,
        groupTitle: `Spreadsheet error "${trimmed}" in email permission`,
        groupDescription: `Your spreadsheet put ${trimmed} where yes/no should be.`,
      },
    };
  }

  if (opts.inverted) {
    if (CHECKBOX_MARK_TOKENS.has(low) || POS_BOOL_TOKENS.has(low)) {
      return { ok: true, value: false };
    }
    if (NEG_BOOL_TOKENS.has(low)) {
      return { ok: true, value: true };
    }
  } else {
    if (POS_BOOL_TOKENS.has(low)) return { ok: true, value: true };
    if (NEG_BOOL_TOKENS.has(low)) return { ok: true, value: false };
    // Positive checkbox column like "Subscribed" with 'x' / blank
    if (low === 'x') return { ok: true, value: true };
  }

  return {
    ok: false,
    value: null,
    error: {
      reason: `Can't tell whether "${trimmed}" means yes or no for emailing`,
      groupKey: `mayEmail_invalid:${low}`,
      groupTitle: `Unclear email permission "${trimmed}"`,
      groupDescription: `Type "yes" or "no", or clear the cell.`,
    },
  };
}

// ============================================================================
// IDENTITY KEY (FOR DEDUPLICATION)
// ============================================================================

/**
 * Computes the canonical customer identity key:
 * "Two rows are the same customer when the name and the email are the same,
 * or the name and the phone number when there is no email. Capitals and spaces don't count."
 */
export function computeIdentityKey(
  name: string | null,
  email: string | null,
  phone: string | null,
): string | null {
  if (!name) return null;
  const normName = collapseSpaces(name).toLowerCase();
  if (!normName) return null;

  if (email) {
    const normEmail = email.trim().toLowerCase();
    if (normEmail) return `e:${normName}|${normEmail}`;
  }
  if (phone) {
    const normPhone = normalizePhoneForMatch(phone);
    if (normPhone) return `p:${normName}|${normPhone}`;
  }
  return null;
}
