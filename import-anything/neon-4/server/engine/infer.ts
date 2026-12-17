import type {
  ColumnField,
  ColumnInfo,
  ColumnOverride,
  DateFormatKind,
  MoneyLocale,
  RawCsvRecord,
} from './types.ts';
import {
  collapseSpaces,
  detectDateColumnFormat,
  detectLastFirstNameColumn,
  detectMoneyColumnFormat,
  isExcelError,
  isScientificNotation,
  parseCombinedAddress,
  parseDate,
  parseEmail,
  parseMayEmail,
  parseMoney,
  parseName,
  parsePhone,
  parsePostcode,
  stripAccents,
} from './parsers.ts';

interface HeadingHints {
  field: ColumnField;
  score: number;
  inverted?: boolean;
  isNonSinceDate?: boolean;
}

const INVERTED_EMAIL_RE = /\b(no\s*e?-?mails?|do\s*not\s*e?-?mail|don'?t\s*e?-?mail|opt[\s_-]*out|unsub(?:scribed)?|suppress|block\s*e?-?mail|keine\s*e?-?mail|no\s*marketing|no\s*contact)\b/i;

function matchHeadingHint(rawHeading: string): HeadingHints | null {
  const h = rawHeading.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!h || /^column \d+$/.test(h)) return null;

  // Check inverted email opt-out FIRST (before email!)
  if (INVERTED_EMAIL_RE.test(h)) {
    return { field: 'mayEmail', score: 0.98, inverted: true };
  }

  // Positive email opt-in / newsletter (must check BEFORE plain "email"!)
  if (/^(subscribed|newsletter|ok to email\??|may email\??|may we write\??|email opt in|opt in|can email\??|email ok\??|marketing|mailing list|werbung|infolettre|bolet[ií]n|nieuwsbrief)$/.test(h) ||
      /\b(opt[\s_-]*in|newsletter|subscrib|ok to email|may email|may we write|can email|email permission|email consent|marketing)\b/.test(h)) {
    return { field: 'mayEmail', score: 0.96, inverted: false };
  }

  // Non-since dates (Last in, Last order, Last visit, Birthday, etc.) -> explicitly extra!
  if (/^(last in|last order|last visit|last seen|last purchase|last active|updated|modified|dob|birth\s*date|birthday|expires?|expiry|due date)$/.test(h) ||
      /\b(last\s+(in|order|visit|seen|purchase|bought|active|login)|birth|dob|expir)\b/.test(h)) {
    return { field: 'extra', score: 0.95, isNonSinceDate: true };
  }

  // Since / Joined / Customer from / First visit / First dinner
  if (/^(since|joined|join date|customer since|customer from|cust since|reader since|member since|client since|first visit|first dinner|first order|kunde seit|client depuis|cliente desde|klant sinds|start date|created|registered|member from|enrolled|date joined)$/.test(h) ||
      /\b(since|joined|kunde seit|first visit|first dinner|customer from|member from|client depuis|cliente desde)\b/.test(h)) {
    return { field: 'since', score: 0.96 };
  }

  // First name / Last name
  if (/^(first|first name|firstname|given|given name|forename|vorname|pr[eé]nom|voornaam)$/.test(h)) {
    return { field: 'firstName', score: 0.97 };
  }
  if (/^(last|last name|lastname|surname|family|family name|nachname|familienname|nom|apellido|achternaam)$/.test(h)) {
    return { field: 'lastName', score: 0.97 };
  }

  // Full name
  if (/^(name|full name|fullname|customer|customer name|client|client name|guest|reader|member|member name|account name|contact|contact name|person|patron|buyer|kunde|kundenname|klant|nombre)$/.test(h)) {
    return { field: 'name', score: 0.92 };
  }

  // Email
  if (/^(email|e mail|email address|e mail address|mail|write to|courriel|correo|correo electr[oó]nico)$/.test(h) ||
      /\b(e[\s-]?mail|courriel|correo)\b/.test(h)) {
    return { field: 'email', score: 0.96 };
  }

  // Phone
  if (/^(phone|phone number|mobile|mobile number|cell|cell phone|telephone|telefon|tel\.?|ring|call|t[eé]l[eé]phone|tel[eé]fono|handy|telefoon)$/.test(h) ||
      /\b(phone|mobile|telefon|telephone|\btel\b|handy|ring)\b/.test(h)) {
    return { field: 'phone', score: 0.95 };
  }

  // Street vs Combined Address
  if (/^(street|street address|addr|addr1|address 1|address line 1|lives at|deliver to|stra[sß]e|rue|calle|straat)$/.test(h)) {
    return { field: 'street', score: 0.92 };
  }
  if (/^(address|full address|mailing address|postal address|adresse|direcci[oó]n)$/.test(h)) {
    return { field: 'street', score: 0.85 }; // may upgrade to 'address' if multiline content!
  }

  // City / Town
  if (/^(city|town|ort|stadt|ville|ciudad|plaats|suburb|locality|municipality)$/.test(h)) {
    return { field: 'city', score: 0.95 };
  }

  // Postcode / ZIP / PLZ
  if (/^(zip|zipcode|zip code|postcode|post code|postal|postal code|plz|postleitzahl|cp|code postal|c[oó]digo postal)$/.test(h)) {
    return { field: 'postcode', score: 0.96 };
  }

  // Balance / Money owed
  if (/^(balance|balance due|owes|owes us|owed|on the tab|tab|outstanding|bal|account|account balance|offener betrag|betrag|saldo|solde|due|amount due|credit|debt|ar)$/.test(h) ||
      /\b(balance|owes|outstanding|on the tab|offener betrag|saldo|solde|amount due)\b/.test(h)) {
    return { field: 'owesCents', score: 0.93 };
  }

  // Known extra hints (IDs, notes, preferences)
  if (/^(id|kd nr|kundennummer|customer id|member id|dept|department|type|notes?|comments?|class|careful with|boot|boat|piece|usual|wood|table|eats|favourite shelf|favorite shelf)$/.test(h)) {
    return { field: 'extra', score: 0.90 };
  }

  return null;
}

interface ColumnFeatures {
  index: number;
  heading: string;
  nonEmpty: string[];
  uniqueCount: number;
  uniqueRatio: number;
  emailScore: number;
  phoneScore: number;
  dateScore: number;
  dateFormat: DateFormatKind;
  moneyScore: number;
  moneyLocale: MoneyLocale;
  boolScore: number;
  boolIsCheckboxOnly: boolean;
  postcodeScore: number;
  streetScore: number;
  combinedAddressScore: number;
  cityScore: number;
  fullNameScore: number;
  singleWordNameScore: number;
  idLikeScore: number;
  hasUsSignals: boolean;
  hasExcelSignals: boolean;
}

/**
 * Computes rich content features for every column (works even with ZERO headings!).
 */
function extractColumnFeatures(
  index: number,
  heading: string,
  values: string[],
  hasHeader: boolean,
): ColumnFeatures {
  const nonEmpty = values.map((v) => v.trim()).filter(Boolean);
  const n = nonEmpty.length;
  const uniqueSet = new Set(nonEmpty);
  const uniqueCount = uniqueSet.size;
  const uniqueRatio = n > 0 ? uniqueCount / n : 0;

  if (n === 0) {
    return {
      index, heading, nonEmpty, uniqueCount: 0, uniqueRatio: 0,
      emailScore: 0, phoneScore: 0, dateScore: 0, dateFormat: 'auto',
      moneyScore: 0, moneyLocale: 'dot_decimal', boolScore: 0, boolIsCheckboxOnly: false,
      postcodeScore: 0, streetScore: 0, combinedAddressScore: 0, cityScore: 0,
      fullNameScore: 0, singleWordNameScore: 0, idLikeScore: 0,
      hasUsSignals: false, hasExcelSignals: false,
    };
  }

  // Sample up to 300 values evenly across column for fast, accurate inference on huge files
  const sample: string[] = [];
  if (n <= 300) {
    sample.push(...nonEmpty);
  } else {
    const step = n / 300;
    for (let i = 0; i < 300; i++) sample.push(nonEmpty[Math.floor(i * step)]);
  }
  const sn = sample.length;

  // 1. Email score
  let emailHits = 0;
  for (const v of sample) {
    if (parseEmail(v).ok && v.includes('@')) emailHits++;
    else if (v.includes('@') || /\s+at\s+\S+\.\S+/i.test(v)) emailHits += 0.7;
  }
  const emailScore = emailHits / sn;

  // 2. Date score
  const dateInfo = detectDateColumnFormat(sample);
  let dateScore = dateInfo.matchRatio;
  // Don't confuse 5-digit postcodes (like 22933 or 04021) with Excel serial dates!
  // Excel serial dates are 5 digits in 30000..55000 WITHOUT leading zeros.
  if (dateInfo.format === 'excel_serial') {
    const hasLeadingZero = sample.some((v) => v.startsWith('0'));
    const hLow = heading.toLowerCase();
    if (hasLeadingZero || /\b(zip|plz|post|id|nr|code|phone)\b/.test(hLow)) {
      dateScore = 0;
    } else if (!/\b(date|join|since|from|visit|order|created|start)\b/.test(hLow) && uniqueCount <= 20) {
      dateScore *= 0.2; // low-cardinality 5-digit codes are probably postcodes, not dates!
    }
  }

  // 3. Phone score
  let phoneHits = 0;
  let phoneFormattedHits = 0;
  let hasUsSignals = false;
  let hasExcelSignals = false;
  for (const v of sample) {
    if (isScientificNotation(v)) {
      const sciNum = Number(v);
      if (sciNum >= 1e9 && sciNum < 1e13) {
        phoneHits += 0.9;
        hasExcelSignals = true;
      }
      continue;
    }
    // Exclude valid compact dates like 20161217!
    if (/^(?:19|20)\d{6}$/.test(v)) {
      const m = Number(v.slice(4, 6));
      const d = Number(v.slice(6, 8));
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) continue;
    }
    const digits = v.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15 && !/[A-Za-zÀ-ÿ]/.test(v) && !/[€$£]/.test(v) && !/,\d{2}$/.test(v)) {
      // Avoid confusing pure numeric balances with decimals like 1234.56 (only 6 digits) or dates 03.08.2015
      if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(v) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(v)) continue;
      if (/^\d+\.\d{1,2}$/.test(v)) continue;
      phoneHits++;
      if (/[\s\-/()+]/.test(v) || digits.length === 10) phoneFormattedHits++;
      if (/^(?:\+1\s*|\(?555\)?[\s.-]?)/.test(v) || digits.length === 10) hasUsSignals = true;
    }
  }
  const phoneScore = dateScore > 0.7 && dateInfo.format === 'ymd_compact' ? 0 : (phoneHits / sn) * (0.5 + 0.5 * (phoneFormattedHits / sn));

  // 4. Money score
  const moneyLocale = detectMoneyColumnFormat(sample);
  let moneyHits = 0;
  let currencyOrDecimalHits = 0;
  let zeroHits = 0;
  for (const v of sample) {
    if (/^[-—–]$/.test(v)) {
      moneyHits++;
      currencyOrDecimalHits++;
      zeroHits++;
      continue;
    }
    if (/[$€£¥]|CR$|DR$|\(\d|\d-$/.test(v)) {
      currencyOrDecimalHits++;
      if (/(?:^|\s)\$/.test(v) && !/^[ACNSH]\$/i.test(v)) hasUsSignals = true;
    }
    if (/[.,]\d{1,2}(?:\s*(?:CR|DR|-|\))?)?$/i.test(v)) {
      currencyOrDecimalHits++;
    }
    const pm = parseMoney(v, moneyLocale);
    if (pm.ok && pm.value !== null) {
      moneyHits++;
      if (pm.value === 0) zeroHits++;
    }
  }
  // Crucial: plain integers like Kd-Nr (5218) or Zip (4188) or Excel dates (40609) have ZERO decimals, ZERO currency symbols, ZERO zeros!
  let moneyScore = 0;
  if (moneyHits / sn > 0.75) {
    const decimalFrac = currencyOrDecimalHits / sn;
    const zeroFrac = zeroHits / sn;
    if (decimalFrac > 0.15 || zeroFrac > 0.15) {
      moneyScore = (moneyHits / sn) * (0.6 + 0.4 * Math.min(1, decimalFrac + zeroFrac));
    }
  }
  if (dateScore > 0.75) moneyScore = 0;
  if (phoneScore > 0.75) moneyScore = 0;

  // 5. Boolean / mayEmail score
  const distinctLow = new Set(nonEmpty.map((v) => collapseSpaces(v).toLowerCase()));
  let boolHits = 0;
  let hasPosToken = false;
  let hasNegToken = false;
  let hasCheckboxX = false;
  for (const v of sample) {
    const low = collapseSpaces(v).toLowerCase();
    if (v === 'TRUE' || v === 'FALSE') hasExcelSignals = true;
    if (['true', 't', 'yes', 'y', '1', 'ja', 'oui', 'sí', 'si', 'yes please', 'ok', 'opt in', 'subscribed'].includes(low)) {
      boolHits++; hasPosToken = true;
    } else if (['false', 'f', 'no', 'n', '0', 'nein', 'non', 'no thanks', 'opt out', 'unsubscribed'].includes(low)) {
      boolHits++; hasNegToken = true;
    } else if (['x', '✓', '✔'].includes(low)) {
      boolHits++; hasCheckboxX = true;
    }
  }
  const boolIsCheckboxOnly = distinctLow.size === 1 && (hasCheckboxX || hasPosToken) && !hasNegToken && nonEmpty.length < values.length;
  let boolScore = 0;
  if (distinctLow.size <= 3 && boolHits / sn > 0.85) {
    if (hasPosToken && hasNegToken) {
      boolScore = 0.96;
    } else if (boolIsCheckboxOnly && hasCheckboxX) {
      boolScore = 0.7; // needs heading support to be sure it's mayEmail (e.g. "No emails")
    } else if (distinctLow.size === 1 && (hasPosToken || hasNegToken)) {
      boolScore = 0.65;
    }
  }

  // 6. Combined multi-line address score (like bramble: "256 Creamery Rd\nLittle Sedge 04033")
  let multilineAddrHits = 0;
  for (const v of sample) {
    if (v.includes('\n')) {
      const parsed = parseCombinedAddress(v);
      if (parsed.ok && parsed.value && parsed.value.street && parsed.value.city && parsed.value.postcode) {
        multilineAddrHits++;
      }
    }
  }
  const combinedAddressScore = multilineAddrHits / sn;

  // 7. Postcode score
  let postcodeHits = 0;
  let leadingZeroZipHits = 0;
  for (const v of sample) {
    if (/^\d{5}(?:-\d{4})?$/.test(v)) {
      // Avoid 5-digit Excel serial dates in 35000..50000 if column has high uniqueness and date heading
      postcodeHits++;
      if (v.startsWith('0')) leadingZeroZipHits++;
    } else if (/^\d{4}$/.test(v)) {
      postcodeHits += 0.7;
    } else if (/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v) || /^[A-Z]\d[A-Z]\s*\d[A-Z]\d$/i.test(v)) {
      postcodeHits++;
    }
  }
  let postcodeScore = postcodeHits / sn;
  if (leadingZeroZipHits > 0) postcodeScore = Math.min(1, postcodeScore + 0.15);
  // Don't confuse 4-digit high-uniqueness customer IDs (Kd-Nr: 5218) with postcodes!
  const all4Digit = sample.every((v) => /^\d{4}$/.test(v));
  if (all4Digit && uniqueRatio > 0.7 && !/\b(zip|post|plz)\b/i.test(heading)) {
    postcodeScore *= 0.25;
  }
  if (dateScore > 0.75) postcodeScore = 0;

  // 8. Street score
  let streetHits = 0;
  const streetWordRe = /\b(st|street|rd|road|ln|lane|ave|avenue|dr|drive|ct|court|way|pl|place|blvd|cir|circle|ter|terrace|pkwy|hwy|green|hollow|hill|cove|county road|straße|strasse|weg|gasse|platz|allee|ring|damm|ufer|bootshaus|anleger|grund|rue|calle|straat)\b/i;
  for (const v of sample) {
    if (isExcelError(v)) {
      hasExcelSignals = true;
      continue;
    }
    const hasDigit = /\d/.test(v);
    const hasLetters = /[A-Za-zÀ-ÿ]{2,}/.test(v);
    if (hasDigit && hasLetters && /\s/.test(v)) {
      if (streetWordRe.test(v)) streetHits += 1.0;
      else if (/^\d+\s+[A-Za-zÀ-ÿ]/.test(v) || /[A-Za-zÀ-ÿ]\s+\d+[a-z]?$/i.test(v)) streetHits += 0.75;
    }
  }
  const streetScore = combinedAddressScore > 0.5 ? 0 : (streetHits / sn) * (uniqueRatio > 0.3 ? 1 : 0.4);

  // 9. ID-like score (e.g. M91322, B9, K18, Kd-Nr 5218)
  let idHits = 0;
  for (const v of sample) {
    if (/^[A-Z]{1,3}[-]?\d{1,7}$/.test(v) || /^\d{3,6}$/.test(v) && uniqueRatio > 0.75) {
      idHits++;
    }
  }
  const idLikeScore = idHits / sn;

  // 10. Name & City text features (pure alphabetic text, no digits, no @)
  let alphaHits = 0;
  let twoWordCapHits = 0;
  let oneWordCapHits = 0;
  let lastCommaFirstHits = 0;
  for (const v of sample) {
    if (/\d/.test(v) || v.includes('@') || v.includes('\n')) continue;
    if (/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s'.,-]+$/.test(v)) {
      alphaHits++;
      const words = v.split(/\s+/).filter(Boolean);
      if (words.length >= 2 && words.length <= 4) {
        twoWordCapHits++;
      } else if (words.length === 1) {
        oneWordCapHits++;
      }
      if (/^[^,]+,\s*[^,]+$/.test(v)) lastCommaFirstHits++;
    }
  }
  const alphaRatio = alphaHits / sn;
  const fullNameScore =
    alphaRatio > 0.8 && (twoWordCapHits / sn > 0.7 || lastCommaFirstHits / sn > 0.5) && uniqueRatio > 0.35
      ? alphaRatio * Math.min(1, 0.5 + uniqueRatio * 0.6)
      : 0;

  const singleWordNameScore =
    alphaRatio > 0.85 && oneWordCapHits / sn > 0.7 && uniqueCount >= 10
      ? alphaRatio * (0.5 + Math.min(0.5, uniqueCount / 80))
      : 0;

  // City: alphabetic, low-to-moderate cardinality (typically <= 40% unique, >= 2 unique), not boolean!
  const cityScore =
    alphaRatio > 0.85 && boolScore < 0.5 && uniqueCount >= 2 && uniqueRatio < 0.45
      ? alphaRatio * (1 - uniqueRatio)
      : 0;

  return {
    index,
    heading,
    nonEmpty,
    uniqueCount,
    uniqueRatio,
    emailScore,
    phoneScore,
    dateScore,
    dateFormat: dateInfo.format,
    moneyScore,
    moneyLocale,
    boolScore,
    boolIsCheckboxOnly,
    postcodeScore,
    streetScore,
    combinedAddressScore,
    cityScore,
    fullNameScore,
    singleWordNameScore,
    idLikeScore,
    hasUsSignals,
    hasExcelSignals,
  };
}

/**
 * Measures how often tokens in column `colIdx` appear inside the row's email local-part!
 * Powerful language-agnostic signal for identifying `name`, `firstName`, and `lastName`
 * even in completely headerless files (members.csv) or eccentric-heading files (Reader, guest).
 */
function measureEmailNameCorrelation(
  records: RawCsvRecord[],
  width: number,
  colIdx: number,
  emailColIdx: number,
): { hitRate: number; avgPosition: number } {
  let tested = 0;
  let hits = 0;
  let posSum = 0;

  const step = Math.max(1, Math.floor(records.length / 200));
  for (let i = 0; i < records.length; i += step) {
    const r = records[i];
    if (r.cells.length !== width) continue;
    const rawVal = (r.cells[colIdx] ?? '').trim();
    const rawEmail = (r.cells[emailColIdx] ?? '').trim().toLowerCase();
    if (!rawVal || !rawEmail || !rawEmail.includes('@')) continue;

    const local = stripAccents(rawEmail.slice(0, rawEmail.indexOf('@'))).replace(/[^a-z]/g, '');
    if (local.length < 3) continue;
    tested++;

    const words = stripAccents(rawVal.toLowerCase())
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    if (words.length === 0) continue;

    let matchedWords = 0;
    let firstPos = -1;
    for (const w of words) {
      const idx = local.indexOf(w);
      if (idx !== -1) {
        matchedWords++;
        if (firstPos === -1 || idx < firstPos) firstPos = idx;
      }
    }
    if (matchedWords > 0) {
      hits += matchedWords / words.length;
      posSum += firstPos / local.length;
    }
  }

  return {
    hitRate: tested > 0 ? hits / tested : 0,
    avgPosition: hits > 0 ? posSum / hits : 0.5,
  };
}

/**
 * Measures functional dependency purity: for every distinct value of `keyCol` (e.g. postcode),
 * how often does `valCol` (e.g. city) have a single consistent value?
 * In headerless files like members.csv, postcode -> city has purity 1.00!
 */
function measureFunctionalDependency(
  records: RawCsvRecord[],
  width: number,
  keyCol: number,
  valCol: number,
): number {
  const map = new Map<string, Map<string, number>>();
  for (const r of records) {
    if (r.cells.length !== width) continue;
    const k = (r.cells[keyCol] ?? '').trim();
    const v = (r.cells[valCol] ?? '').trim();
    if (!k || !v) continue;
    let counts = map.get(k);
    if (!counts) {
      counts = new Map();
      map.set(k, counts);
    }
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  if (map.size < 2) return 0;

  let consistentRows = 0;
  let totalRows = 0;
  for (const counts of map.values()) {
    let maxC = 0;
    let sumC = 0;
    for (const c of counts.values()) {
      if (c > maxC) maxC = c;
      sumC += c;
    }
    consistentRows += maxC;
    totalRows += sumC;
  }
  return totalRows > 0 ? consistentRows / totalRows : 0;
}

/**
 * Infers semantic fields for all columns in the table using a hybrid of
 * content analysis, cross-column correlations (email-to-name, postcode-to-city, date ordering),
 * and multilingual heading intelligence.
 */
export function inferColumns(
  headings: string[],
  records: RawCsvRecord[],
  width: number,
  hasHeader: boolean,
  overrides: ColumnOverride[] = [],
): ColumnInfo[] {
  const normalRecs = records.filter((r) => r.cells.length === width);
  const colValues: string[][] = Array.from({ length: width }, (_, c) =>
    normalRecs.map((r) => r.cells[c] ?? ''),
  );

  const features = colValues.map((vals, idx) =>
    extractColumnFeatures(idx, headings[idx] ?? `Column ${idx + 1}`, vals, hasHeader),
  );
  const hints = headings.map((h) => (hasHeader ? matchHeadingHint(h) : null));

  const fileHasUsSignals = features.some((f) => f.hasUsSignals) || headings.some((h) => /\bzip\b/i.test(h));
  const fileHasExcelSignals = features.some((f) => f.hasExcelSignals || f.dateFormat === 'excel_serial');

  const assigned: Array<{ field: ColumnField; confidence: number; inverted?: boolean; optOutCheckbox?: boolean }> =
    Array.from({ length: width }, () => ({ field: 'extra' as ColumnField, confidence: 0.5 }));
  const takenCols = new Set<number>();

  const claimBest = (
    field: ColumnField,
    scorer: (c: number) => number,
    minThreshold = 0.55,
  ): number | null => {
    let bestCol = -1;
    let bestScore = minThreshold;
    for (let c = 0; c < width; c++) {
      if (takenCols.has(c)) continue;
      const sc = scorer(c);
      if (sc > bestScore) {
        bestScore = sc;
        bestCol = c;
      }
    }
    if (bestCol !== -1) {
      assigned[bestCol] = { field, confidence: Math.min(0.99, bestScore) };
      takenCols.add(bestCol);
      return bestCol;
    }
    return null;
  };

  // 1. EMAIL (strongest unambiguous content signature!)
  const emailCol = claimBest('email', (c) => {
    const f = features[c];
    const h = hints[c];
    if (f.emailScore > 0.6) return Math.min(0.99, f.emailScore + (h?.field === 'email' ? 0.15 : 0));
    if (h?.field === 'email' && f.emailScore > 0.25) return 0.85;
    return 0;
  }, 0.55);

  // 2. COMBINED MULTI-LINE ADDRESS (e.g. bramble nursery "Address")
  const combinedAddrCol = claimBest('address', (c) => {
    const f = features[c];
    const h = hints[c];
    if (f.combinedAddressScore > 0.6) {
      return Math.min(0.99, f.combinedAddressScore + (h?.field === 'street' ? 0.1 : 0));
    }
    return 0;
  }, 0.65);

  // 3. DATE / SINCE (handle multiple date columns like "Since" vs "Last in" and "Customer from" vs "Last order"!)
  const dateCandidates: Array<{ col: number; score: number; hint: HeadingHints | null }> = [];
  for (let c = 0; c < width; c++) {
    if (takenCols.has(c)) continue;
    const f = features[c];
    const h = hints[c];
    if (f.dateScore > 0.65 || (h?.field === 'since' && f.dateScore > 0.3)) {
      let sc = f.dateScore;
      if (h?.field === 'since') sc += 0.45;
      else if (h?.isNonSinceDate) sc -= 0.7;
      else if (h?.field === 'extra') sc -= 0.4;
      dateCandidates.push({ col: c, score: sc, hint: h });
    }
  }
  if (dateCandidates.length >= 2) {
    // Compare chronological order if scores are close: the earlier date column is `since`!
    dateCandidates.sort((a, b) => b.score - a.score);
    const top = dateCandidates[0];
    const second = dateCandidates[1];
    if (Math.abs(top.score - second.score) < 0.25 && !top.hint?.isNonSinceDate && !second.hint?.isNonSinceDate) {
      // Check which column has systematically earlier dates
      let aEarlier = 0;
      let bEarlier = 0;
      for (let i = 0; i < Math.min(normalRecs.length, 100); i++) {
        const da = parseDate(colValues[top.col][i], features[top.col].dateFormat);
        const db = parseDate(colValues[second.col][i], features[second.col].dateFormat);
        if (da.ok && da.value && db.ok && db.value) {
          if (da.value < db.value) aEarlier++;
          else if (db.value < da.value) bEarlier++;
        }
      }
      if (bEarlier > aEarlier * 2) {
        second.score += 0.3;
      }
    }
    dateCandidates.sort((a, b) => b.score - a.score);
  }
  if (dateCandidates.length > 0 && dateCandidates[0].score > 0.55) {
    const win = dateCandidates[0];
    assigned[win.col] = { field: 'since', confidence: Math.min(0.99, win.score) };
    takenCols.add(win.col);
  }

  // 4. PHONE
  claimBest('phone', (c) => {
    const f = features[c];
    const h = hints[c];
    if (h?.field === 'postcode' || h?.field === 'owesCents' || h?.field === 'extra') return f.phoneScore > 0.9 ? 0.4 : 0;
    if (f.phoneScore > 0.55) return Math.min(0.99, f.phoneScore + (h?.field === 'phone' ? 0.2 : 0));
    if (h?.field === 'phone' && f.phoneScore > 0.2) return 0.85;
    return 0;
  }, 0.55);

  // 5. MONEY / OWESCENTS
  claimBest('owesCents', (c) => {
    const f = features[c];
    const h = hints[c];
    if (h?.field === 'postcode' || h?.field === 'extra') return 0;
    if (f.moneyScore > 0.55) return Math.min(0.99, f.moneyScore + (h?.field === 'owesCents' ? 0.2 : 0));
    if (h?.field === 'owesCents' && f.moneyScore > 0.25) return 0.88;
    return 0;
  }, 0.55);

  // 6. MAY EMAIL (positive opt-in OR inverted opt-out like "No emails"!)
  const mayEmailCol = claimBest('mayEmail', (c) => {
    const f = features[c];
    const h = hints[c];
    if (h?.field === 'mayEmail') {
      if (f.boolScore > 0.4 || f.boolIsCheckboxOnly) return 0.98;
      return 0.75;
    }
    // Without heading, only accept a crystal-clear 2-valued true/false or yes/no boolean column
    if (!hasHeader && f.boolScore > 0.9) return 0.85;
    return 0;
  }, 0.70);

  if (mayEmailCol !== null) {
    const h = hints[mayEmailCol];
    const f = features[mayEmailCol];
    const inverted = Boolean(h?.inverted);
    const optOutCheckbox = inverted && f.boolIsCheckboxOnly;
    assigned[mayEmailCol].inverted = inverted;
    assigned[mayEmailCol].optOutCheckbox = optOutCheckbox;
  }

  // 7. STREET, POSTCODE, CITY (skip if combinedAddressCol already provides all three!)
  let postcodeCol: number | null = null;
  if (combinedAddrCol === null) {
    claimBest('street', (c) => {
      const f = features[c];
      const h = hints[c];
      if (h && h.field !== 'street' && h.field !== 'address') return 0;
      if (f.streetScore > 0.55) return Math.min(0.99, f.streetScore + (h?.field === 'street' ? 0.2 : 0));
      if (h?.field === 'street' && f.streetScore > 0.2) return 0.88;
      return 0;
    }, 0.55);

    postcodeCol = claimBest('postcode', (c) => {
      const f = features[c];
      const h = hints[c];
      if (h?.field === 'extra') return 0;
      if (h?.field === 'postcode') return Math.min(0.99, 0.75 + f.postcodeScore * 0.25);
      if (f.postcodeScore > 0.7 && f.idLikeScore < 0.9) return f.postcodeScore;
      // In headerless files (members.csv), 5-digit leading-zero codes (04021) have low uniqueRatio!
      if (!hasHeader && f.postcodeScore > 0.8 && f.uniqueRatio < 0.35) return 0.92;
      return 0;
    }, 0.60);

    claimBest('city', (c) => {
      const f = features[c];
      const h = hints[c];
      if (h?.field === 'extra' || h?.field === 'name' || h?.field === 'firstName' || h?.field === 'lastName') return 0;
      let sc = 0;
      if (h?.field === 'city') {
        sc = 0.95;
      } else if (f.cityScore > 0.45) {
        sc = f.cityScore * 0.7;
        // HUGE boost if functionally determined by postcode (e.g. members.csv col 5 -> col 6!)
        if (postcodeCol !== null) {
          const dep = measureFunctionalDependency(normalRecs, width, postcodeCol, c);
          if (dep > 0.92) sc += 0.45;
          // Adjacency to postcode or street
          if (Math.abs(c - postcodeCol) === 1) sc += 0.1;
        }
        // Penalize if tokens appear inside email (that's a name, not a city!)
        if (emailCol !== null) {
          const corr = measureEmailNameCorrelation(normalRecs, width, c, emailCol);
          if (corr.hitRate > 0.35) sc -= 0.6;
        }
      }
      return sc;
    }, 0.65);
  }

  // 8. NAME (either split firstName + lastName, OR single full name!)
  const hintFirstCol = hints.findIndex((h, c) => !takenCols.has(c) && h?.field === 'firstName');
  const hintLastCol = hints.findIndex((h, c) => !takenCols.has(c) && h?.field === 'lastName');

  if (hintFirstCol !== -1 && hintLastCol !== -1) {
    assigned[hintFirstCol] = { field: 'firstName', confidence: 0.98 };
    assigned[hintLastCol] = { field: 'lastName', confidence: 0.98 };
    takenCols.add(hintFirstCol);
    takenCols.add(hintLastCol);
  } else {
    // Score single full-name candidates (using heading + content + email correlation!)
    const nameCol = claimBest('name', (c) => {
      const f = features[c];
      const h = hints[c];
      if (h?.field === 'extra') return 0;
      let sc = 0;
      if (h?.field === 'name') sc = 0.85 + f.fullNameScore * 0.14;
      else if (f.fullNameScore > 0.5) sc = f.fullNameScore * 0.8;

      if (emailCol !== null && f.idLikeScore < 0.5 && f.dateScore < 0.5) {
        const corr = measureEmailNameCorrelation(normalRecs, width, c, emailCol);
        if (corr.hitRate > 0.55 && f.fullNameScore > 0.4) {
          sc = Math.max(sc, 0.95);
        }
      }
      return sc;
    }, 0.60);

    // If no single full-name column found, look for a pair of single-word name columns using email correlation!
    if (nameCol === null && emailCol !== null) {
      const singleCands: Array<{ col: number; hitRate: number; avgPos: number }> = [];
      for (let c = 0; c < width; c++) {
        if (takenCols.has(c)) continue;
        const f = features[c];
        if (f.singleWordNameScore > 0.4) {
          const corr = measureEmailNameCorrelation(normalRecs, width, c, emailCol);
          if (corr.hitRate > 0.45) {
            singleCands.push({ col: c, hitRate: corr.hitRate, avgPos: corr.avgPosition });
          }
        }
      }
      if (singleCands.length >= 2) {
        singleCands.sort((a, b) => b.hitRate - a.hitRate);
        const [a, b] = singleCands.slice(0, 2);
        const first = a.avgPos <= b.avgPos ? a.col : b.col;
        const last = first === a.col ? b.col : a.col;
        assigned[first] = { field: 'firstName', confidence: 0.92 };
        assigned[last] = { field: 'lastName', confidence: 0.92 };
        takenCols.add(first);
        takenCols.add(last);
      }
    }
  }

  // Apply explicit user column overrides (from UI "Columns" one-move dropdown!)
  const customHeadings = [...headings];
  for (const ov of overrides) {
    if (ov.index < 0 || ov.index >= width) continue;
    if (ov.heading !== undefined && ov.heading.trim()) {
      customHeadings[ov.index] = ov.heading.trim();
    }
    if (ov.field !== undefined) {
      // If user reassigns a singular field to another column, demote previous owner to extra
      if (ov.field !== 'extra') {
        for (let c = 0; c < width; c++) {
          if (c !== ov.index && assigned[c].field === ov.field) {
            assigned[c] = { field: 'extra', confidence: 0.9 };
          }
        }
      }
      const prevInv = ov.inverted ?? assigned[ov.index].inverted;
      assigned[ov.index] = {
        field: ov.field,
        confidence: 1.0,
        inverted: ov.field === 'mayEmail' ? prevInv : undefined,
        optOutCheckbox: ov.field === 'mayEmail' && prevInv ? features[ov.index].boolIsCheckboxOnly : undefined,
      };
    } else if (ov.inverted !== undefined && assigned[ov.index].field === 'mayEmail') {
      assigned[ov.index].inverted = ov.inverted;
      assigned[ov.index].optOutCheckbox = ov.inverted && features[ov.index].boolIsCheckboxOnly;
    }
  }

  // Build final ColumnInfo with format metadata & real sample previews!
  return Array.from({ length: width }, (_, c) => {
    const a = assigned[c];
    const f = features[c];
    const heading = customHeadings[c] ?? `Column ${c + 1}`;
    const originalHeading = headings[c] ?? `Column ${c + 1}`;

    let lastFirst = false;
    if (a.field === 'name') {
      lastFirst = detectLastFirstNameColumn(f.nonEmpty);
    }

    let padPostcode5 = false;
    if (a.field === 'postcode') {
      const hLow = originalHeading.toLowerCase();
      const isZipHeading = /\b(zip|zipcode|zip code)\b/.test(hLow);
      const isPlzHeading = /\b(plz|postleitzahl)\b/.test(hLow);
      const has3or4Digit = f.nonEmpty.some((v) => /^\d{3,4}$/.test(v));
      const has5Digit = f.nonEmpty.some((v) => /^\d{5}$/.test(v));
      const allNumericMax5 = f.nonEmpty.length > 0 && f.nonEmpty.every((v) => /^\d{3,5}$/.test(v));
      if (has3or4Digit && allNumericMax5) {
        if (isZipHeading || (isPlzHeading && (has5Digit || fileHasExcelSignals)) || (has5Digit && fileHasUsSignals) || (fileHasUsSignals && fileHasExcelSignals)) {
          padPostcode5 = true;
        }
      }
    }

    const colInfo: ColumnInfo = {
      index: c,
      heading,
      originalHeading,
      field: a.field,
      inverted: a.inverted,
      optOutCheckbox: a.optOutCheckbox,
      lastFirst: lastFirst || undefined,
      dateFormat: a.field === 'since' ? f.dateFormat : undefined,
      moneyLocale: a.field === 'owesCents' ? f.moneyLocale : undefined,
      padPostcode5: padPostcode5 || undefined,
      samples: [],
      confidence: a.confidence,
    };

    colInfo.samples = buildColumnSamples(colInfo, colValues[c]);
    return colInfo;
  });
}

function buildColumnSamples(col: ColumnInfo, values: string[]): Array<{ raw: string; parsed: string }> {
  const seen = new Set<string>();
  const out: Array<{ raw: string; parsed: string }> = [];

  for (const rawCell of values) {
    const raw = rawCell.trim();
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);

    let parsed = raw;
    if (col.field === 'name') {
      const p = parseName(raw, Boolean(col.lastFirst));
      parsed = p.ok && p.value ? p.value : raw;
    } else if (col.field === 'email') {
      const p = parseEmail(raw);
      parsed = p.ok && p.value ? p.value : raw;
    } else if (col.field === 'phone') {
      const p = parsePhone(raw);
      parsed = p.ok && p.value ? p.value : raw;
    } else if (col.field === 'since') {
      const p = parseDate(raw, col.dateFormat ?? 'auto');
      parsed = p.ok && p.value ? p.value : raw;
    } else if (col.field === 'owesCents') {
      const p = parseMoney(raw, col.moneyLocale ?? 'dot_decimal');
      if (p.ok && p.value !== null) {
        parsed = formatCentsPreview(p.value);
      }
    } else if (col.field === 'mayEmail') {
      const p = parseMayEmail(raw, { inverted: col.inverted, optOutCheckbox: col.optOutCheckbox });
      if (p.ok && p.value !== null) {
        parsed = p.value ? 'Yes (may email)' : 'No (do not email)';
      }
    } else if (col.field === 'postcode') {
      const p = parsePostcode(raw, Boolean(col.padPostcode5));
      parsed = p.ok && p.value ? p.value : raw;
    } else if (col.field === 'address') {
      const p = parseCombinedAddress(raw);
      if (p.ok && p.value) {
        parsed = [p.value.street, p.value.city, p.value.postcode].filter(Boolean).join(' · ');
      }
    }

    out.push({ raw: raw.replace(/\r?\n/g, ' ↵ '), parsed });
    if (out.length >= 4) break;
  }

  return out;
}

function formatCentsPreview(cents: number): string {
  const abs = Math.abs(cents);
  const str = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  if (cents < 0) return `Credit ${str}`;
  if (cents === 0) return '0.00';
  return str;
}

/**
 * Repairs rows that have extra columns caused by an unquoted delimiter inside a text field
 * (e.g. pocket_twine's "161 Cove View Dr, Apt 10" -> 13 columns instead of 12).
 * Evaluates every possible merge of adjacent cells against the inferred column schemas
 * and only accepts a merge when it clearly aligns all typed columns.
 */
export function tryRepairWideRow(
  cells: string[],
  columns: ColumnInfo[],
  delimiter: string,
  cityVocab: Set<string>,
): string[] | null {
  const targetWidth = columns.length;
  const excess = cells.length - targetWidth;
  if (excess <= 0 || excess > 3) return null;

  // Score a single cell against a target ColumnInfo
  const scoreCell = (val: string, col: ColumnInfo): number => {
    const s = val.trim();
    if (!s) return 0.1; // blank is neutral
    switch (col.field) {
      case 'email':
        return parseEmail(s).ok ? 4 : (s.includes('@') ? 2 : -4);
      case 'phone':
        return parsePhone(s).ok ? 3.5 : -3.5;
      case 'since':
        return parseDate(s, col.dateFormat ?? 'auto').ok ? 3.5 : -3.5;
      case 'owesCents':
        return parseMoney(s, col.moneyLocale ?? 'dot_decimal').ok ? 3 : -3;
      case 'mayEmail':
        return parseMayEmail(s, { inverted: col.inverted, optOutCheckbox: col.optOutCheckbox }).ok ? 2.5 : -3;
      case 'postcode':
        return /^\d{4,5}(?:-\d{4})?$|^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(s) ? 3.5 : -3.5;
      case 'city':
        if (cityVocab.size > 0 && cityVocab.has(s.toLowerCase())) return 3.5;
        return /^[A-Za-zÀ-ÿ\s'.-]+$/.test(s) && !/\d/.test(s) ? 1 : -3;
      case 'street':
        return /\d/.test(s) && /[A-Za-zÀ-ÿ]/.test(s) ? 2.5 : 0;
      case 'name':
      case 'firstName':
      case 'lastName':
        return !/\d/.test(s) && !s.includes('@') ? 1.5 : -2;
      default:
        return 0.5;
    }
  };

  // Recursive search for `excess` merges (fast: for W=12, excess=1 -> only 12 candidates!)
  let bestCells: string[] | null = null;
  let bestScore = -Infinity;
  let secondBestScore = -Infinity;

  const search = (current: string[], remaining: number, minIdx: number) => {
    if (remaining === 0) {
      let total = 0;
      for (let i = 0; i < targetWidth; i++) {
        total += scoreCell(current[i], columns[i]);
      }
      if (total > bestScore) {
        secondBestScore = bestScore;
        bestScore = total;
        bestCells = current;
      } else if (total > secondBestScore) {
        secondBestScore = total;
      }
      return;
    }

    for (let i = minIdx; i < current.length - 1; i++) {
      // Only consider merging at text-capable positions (street, name, address, extra, city)
      const colField = columns[Math.min(i, targetWidth - 1)].field;
      if (colField === 'email' || colField === 'postcode' || colField === 'since' || colField === 'mayEmail') {
        continue;
      }
      const merged = [
        ...current.slice(0, i),
        `${current[i]}${delimiter}${current[i + 1]}`,
        ...current.slice(i + 2),
      ];
      search(merged, remaining - 1, i);
    }
  };

  search(cells, excess, 0);

  // Require high absolute alignment score AND clear margin over runner-up
  if (bestCells && bestScore >= 6 && bestScore - secondBestScore >= 2) {
    return bestCells;
  }
  return null;
}
