import type {
  AnalyzedImport,
  AutoNote,
  ColumnField,
  ColumnInfo,
  ColumnOverride,
  CustomerEditableField,
  DateFormatKind,
  MoneyLocale,
  ParsedCustomerData,
  ParsedRow,
  ProblemGroup,
  RawCsvRecord,
  RowIssue,
} from './types.ts';
import { decodeBytes } from './decode.ts';
import { detectDelimiter, normalizeLineEndings, parseCsvWithLines } from './csv.ts';
import { cleanTableRecords } from './clean.ts';
import { inferColumns, tryRepairWideRow } from './infer.ts';
import {
  collapseSpaces,
  computeIdentityKey,
  parseCombinedAddress,
  parseDate,
  parseEmail,
  parseMayEmail,
  parseMoney,
  parseName,
  parsePhone,
  parsePostcode,
  parseTextField,
} from './parsers.ts';

export type RowOverridesMap = Record<number, Partial<Record<CustomerEditableField, string>>>;

const DATE_FORMAT_LABELS: Record<DateFormatKind, string> = {
  iso: 'YYYY-MM-DD',
  ymd_slash: 'YYYY/MM/DD',
  ymd_compact: 'YYYYMMDD',
  dmy_dot: 'DD.MM.YYYY (European)',
  dmy_slash: 'DD/MM/YYYY (day first)',
  mdy_slash: 'MM/DD/YYYY (month first)',
  d_mon_y: 'Day Month Year',
  mon_d_y: 'Month Day, Year',
  excel_serial: 'Excel serial dates',
  auto: 'automatic',
};

/**
 * Full end-to-end file analysis pipeline. Deterministic and pure: given raw file bytes,
 * filename, optional column overrides, and optional row cell edits, produces the complete
 * AnalyzedImport (columns, parsed rows, waiting issues, skipped report lines, auto notes).
 */
export function analyzeImportBytes(
  bytes: Uint8Array,
  filename: string,
  columnOverrides: ColumnOverride[] = [],
  rowOverrides: RowOverridesMap = {},
): AnalyzedImport {
  // 1. Decode bytes (auto-detects UTF-16 LE/BE, UTF-8 BOM, UTF-8, Windows-1252, mojibake)
  const decoded = decodeBytes(bytes);
  const normalizedText = normalizeLineEndings(decoded.text);
  const totalPhysicalLines = normalizedText ? normalizedText.split('\n').length : 0;

  // 2. Detect delimiter and parse RFC-4180 records with exact 1-based start line numbers
  const delimiter = detectDelimiter(decoded.text);
  const rawRecords = parseCsvWithLines(decoded.text, delimiter);

  // 3. Clean structure: strip title banners, detect header vs headerless, skip page breaks/totals/footers
  const cleaned = cleanTableRecords(rawRecords);

  // 4. Infer columns using content + correlations + multilingual headings + user overrides
  const columns = inferColumns(
    cleaned.headings,
    cleaned.dataRecords,
    cleaned.width,
    cleaned.hasHeader,
    columnOverrides,
  );

  // Gather city vocabulary & common email domains from valid normal-width rows
  const cityCol = columns.find((c) => c.field === 'city');
  const emailCol = columns.find((c) => c.field === 'email');
  const cityVocab = new Set<string>();
  const domainCounts = new Map<string, number>();

  for (const rec of cleaned.dataRecords) {
    if (rec.cells.length !== cleaned.width) continue;
    if (cityCol) {
      const cv = (rec.cells[cityCol.index] ?? '').trim().toLowerCase();
      if (cv) cityVocab.add(cv);
    }
    if (emailCol) {
      const ev = (rec.cells[emailCol.index] ?? '').trim();
      const pe = parseEmail(ev);
      if (pe.ok && pe.value) {
        const dom = pe.value.slice(pe.value.indexOf('@') + 1);
        domainCounts.set(dom, (domainCounts.get(dom) ?? 0) + 1);
      }
    }
  }

  const commonEmailDomains = [...domainCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([dom]) => dom);

  const sinceCol = columns.find((c) => c.field === 'since');
  const moneyCol = columns.find((c) => c.field === 'owesCents');
  const primaryDateFormat: DateFormatKind = sinceCol?.dateFormat ?? 'auto';
  const primaryMoneyLocale: MoneyLocale = moneyCol?.moneyLocale ?? 'dot_decimal';

  // 5. Parse & validate every customer record (including unquoted-delimiter wide-row repair!)
  const rows: ParsedRow[] = [];
  let repairedCommaCount = 0;

  for (const rec of cleaned.dataRecords) {
    let cells = rec.cells;
    let repairedComma = false;

    if (cells.length > cleaned.width) {
      const repaired = tryRepairWideRow(cells, columns, delimiter, cityVocab);
      if (repaired) {
        cells = repaired;
        repairedComma = true;
        repairedCommaCount++;
      }
    } else if (cells.length < cleaned.width) {
      // Pad short trailing empty cells if row simply omitted trailing delimiters
      cells = [...cells, ...Array(cleaned.width - cells.length).fill('')];
    }

    const rowEdit = rowOverrides[rec.startLine];
    const parsedRow = parseSingleRecord(
      rec.startLine,
      cells,
      cleaned.width,
      columns,
      commonEmailDomains,
      primaryDateFormat,
      primaryMoneyLocale,
      rowEdit,
      repairedComma,
    );
    rows.push(parsedRow);
  }

  // 6. Build reassuring plain-English autoNotes explaining what Foxglove worked out automatically
  const autoNotes = buildAutoNotes(
    decoded.encoding,
    decoded.hadBom,
    decoded.fixedMojibake,
    delimiter,
    cleaned.hasHeader,
    cleaned.skipped,
    columns,
    repairedCommaCount,
    rows,
  );

  return {
    filename,
    encoding: decoded.encoding,
    delimiter,
    hasHeader: cleaned.hasHeader,
    totalPhysicalLines,
    columns,
    rows,
    skipped: cleaned.skipped,
    autoNotes,
    commonEmailDomains,
    primaryDateFormat,
    primaryMoneyLocale,
  };
}

function parseSingleRecord(
  line: number,
  cells: string[],
  expectedWidth: number,
  columns: ColumnInfo[],
  commonEmailDomains: string[],
  primaryDateFormat: DateFormatKind,
  primaryMoneyLocale: MoneyLocale,
  rowEdit?: Partial<Record<CustomerEditableField, string>>,
  repairedComma = false,
): ParsedRow {
  const issues: RowIssue[] = [];
  const rawByField: Partial<Record<CustomerEditableField, string>> = {};

  // If row STILL has unrepairable extra cells, flag it clearly instead of silently dropping!
  if (cells.length > expectedWidth) {
    const truncated = cells.slice(0, expectedWidth);
    issues.push({
      line,
      field: 'street',
      reason: `This line has ${cells.length} columns instead of ${expectedWidth} (probably an unquoted comma) and couldn't be lined up automatically`,
      rawValue: cells.join(', '),
      groupKey: 'row_extra_columns',
      groupTitle: 'Lines with extra columns',
      groupDescription: 'These rows had extra separators that shifted the columns out of alignment.',
    });
    cells = truncated;
  }

  // Extract raw values from columns
  let rawFirst = '';
  let rawLast = '';
  let rawFullName = '';
  let nameLastFirst = false;

  let rawEmail = '';
  let rawPhone = '';
  let rawStreet = '';
  let rawCity = '';
  let rawPostcode = '';
  let rawCombinedAddr = '';
  let padPostcode5 = false;

  let rawSince = '';
  let dateFmt: DateFormatKind = primaryDateFormat;

  let rawMoney = '';
  let moneyLoc: MoneyLocale = primaryMoneyLocale;

  let hasMayEmailCol = false;
  let rawMayEmail = '';
  let mayEmailInverted = false;
  let mayEmailOptOutCheckbox = false;

  const extra: Record<string, string> = {};

  for (const col of columns) {
    const val = cells[col.index] ?? '';
    switch (col.field) {
      case 'name':
        rawFullName = val;
        nameLastFirst = Boolean(col.lastFirst);
        break;
      case 'firstName':
        rawFirst = val;
        break;
      case 'lastName':
        rawLast = val;
        break;
      case 'email':
        rawEmail = val;
        break;
      case 'phone':
        rawPhone = val;
        break;
      case 'street':
        rawStreet = val;
        break;
      case 'city':
        rawCity = val;
        break;
      case 'postcode':
        rawPostcode = val;
        padPostcode5 = Boolean(col.padPostcode5);
        break;
      case 'address':
        rawCombinedAddr = val;
        break;
      case 'since':
        rawSince = val;
        dateFmt = col.dateFormat ?? primaryDateFormat;
        break;
      case 'owesCents':
        rawMoney = val;
        moneyLoc = col.moneyLocale ?? primaryMoneyLocale;
        break;
      case 'mayEmail':
        hasMayEmailCol = true;
        rawMayEmail = val;
        mayEmailInverted = Boolean(col.inverted);
        mayEmailOptOutCheckbox = Boolean(col.optOutCheckbox);
        break;
      case 'extra': {
        const cleanedExtra = val.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
        if (cleanedExtra) {
          extra[col.heading] = cleanedExtra;
        }
        break;
      }
    }
  }

  // Handle combined multi-line address before applying row overrides
  let addrStreetRaw = rawStreet;
  let addrCityRaw = rawCity;
  let addrPostcodeRaw = rawPostcode;
  let combinedAddrIssue: RowIssue | null = null;

  if (rawCombinedAddr.trim()) {
    const parsedAddr = parseCombinedAddress(rawCombinedAddr);
    if (parsedAddr.ok && parsedAddr.value) {
      addrStreetRaw = parsedAddr.value.street ?? '';
      addrCityRaw = parsedAddr.value.city ?? '';
      addrPostcodeRaw = parsedAddr.value.postcode ?? '';
    } else if (parsedAddr.error) {
      combinedAddrIssue = {
        line,
        field: 'street',
        rawValue: rawCombinedAddr.trim(),
        ...parsedAddr.error,
      };
    }
  }

  // Build initial name raw value
  const hasSplitName = columns.some((c) => c.field === 'firstName' || c.field === 'lastName');
  let combinedNameRaw = rawFullName;
  if (hasSplitName) {
    const f = collapseSpaces(rawFirst);
    const l = collapseSpaces(rawLast);
    combinedNameRaw = collapseSpaces(`${f} ${l}`);
  }

  // Apply explicit user edits (PATCH /api/imports/:id/rows/:line)
  const edited = Boolean(rowEdit && Object.keys(rowEdit).length > 0);
  const nameEdited = rowEdit?.name !== undefined;
  const emailEdited = rowEdit?.email !== undefined;
  const phoneEdited = rowEdit?.phone !== undefined;
  const streetEdited = rowEdit?.street !== undefined;
  const cityEdited = rowEdit?.city !== undefined;
  const postcodeEdited = rowEdit?.postcode !== undefined;
  const sinceEdited = rowEdit?.since !== undefined;
  const moneyEdited = rowEdit?.owesCents !== undefined;
  const mayEmailEdited = rowEdit?.mayEmail !== undefined;

  const finalNameRaw = nameEdited ? rowEdit!.name! : combinedNameRaw;
  const finalEmailRaw = emailEdited ? rowEdit!.email! : rawEmail;
  const finalPhoneRaw = phoneEdited ? rowEdit!.phone! : rawPhone;
  const finalStreetRaw = streetEdited ? rowEdit!.street! : addrStreetRaw;
  const finalCityRaw = cityEdited ? rowEdit!.city! : addrCityRaw;
  const finalPostcodeRaw = postcodeEdited ? rowEdit!.postcode! : addrPostcodeRaw;
  const finalSinceRaw = sinceEdited ? rowEdit!.since! : rawSince;
  const finalMoneyRaw = moneyEdited ? rowEdit!.owesCents! : rawMoney;
  const finalMayEmailRaw = mayEmailEdited ? rowEdit!.mayEmail! : rawMayEmail;

  rawByField.name = finalNameRaw.trim();
  rawByField.email = finalEmailRaw.trim();
  rawByField.phone = finalPhoneRaw.trim();
  rawByField.street = finalStreetRaw.trim();
  rawByField.city = finalCityRaw.trim();
  rawByField.postcode = finalPostcodeRaw.trim();
  rawByField.since = finalSinceRaw.trim();
  rawByField.owesCents = finalMoneyRaw.trim();
  rawByField.mayEmail = finalMayEmailRaw.trim();

  // Parse NAME
  const nameRes = parseName(finalNameRaw, !nameEdited && !hasSplitName && nameLastFirst);
  if (!nameRes.ok && nameRes.error) {
    issues.push({ line, field: 'name', rawValue: finalNameRaw.trim(), ...nameRes.error });
  } else if (!nameRes.value) {
    issues.push({
      line,
      field: 'name',
      rawValue: '',
      reason: 'Missing customer name — every customer needs a name',
      groupKey: 'missing_name',
      groupTitle: 'Rows missing a customer name',
      groupDescription: 'These rows have contact details but no customer name. Type their name to bring them in.',
    });
  }

  // Parse EMAIL
  const emailRes = parseEmail(finalEmailRaw, commonEmailDomains);
  if (!emailRes.ok && emailRes.error) {
    issues.push({ line, field: 'email', rawValue: finalEmailRaw.trim(), ...emailRes.error });
  }

  // Parse PHONE
  const phoneRes = parsePhone(finalPhoneRaw);
  if (!phoneRes.ok && phoneRes.error) {
    issues.push({ line, field: 'phone', rawValue: finalPhoneRaw.trim(), ...phoneRes.error });
  }

  // Contact rule: a customer MUST have an email or a phone number
  const hasEmailIssue = !emailRes.ok;
  const hasPhoneIssue = !phoneRes.ok;
  if (!emailRes.value && !phoneRes.value && !hasEmailIssue && !hasPhoneIssue) {
    issues.push({
      line,
      field: 'email',
      rawValue: '',
      reason: 'Needs an email address or a phone number',
      groupKey: 'missing_contact',
      groupTitle: 'Customers missing both email and phone',
      groupDescription: 'Every customer needs at least an email address or a phone number. Type either one to bring them in.',
    });
  }

  // Parse STREET, CITY, POSTCODE
  if (combinedAddrIssue && !streetEdited) {
    issues.push(combinedAddrIssue);
  }
  const streetRes = parseTextField(finalStreetRaw, 'street address', 'street');
  if (!streetRes.ok && streetRes.error) {
    issues.push({ line, field: 'street', rawValue: finalStreetRaw.trim(), ...streetRes.error });
  }
  const cityRes = parseTextField(finalCityRaw, 'city', 'city');
  if (!cityRes.ok && cityRes.error) {
    issues.push({ line, field: 'city', rawValue: finalCityRaw.trim(), ...cityRes.error });
  }
  const postcodeRes = parsePostcode(finalPostcodeRaw, !postcodeEdited && padPostcode5);
  if (!postcodeRes.ok && postcodeRes.error) {
    issues.push({ line, field: 'postcode', rawValue: finalPostcodeRaw.trim(), ...postcodeRes.error });
  }

  // Parse SINCE
  const sinceRes = parseDate(finalSinceRaw, dateFmt, sinceEdited);
  if (!sinceRes.ok && sinceRes.error) {
    issues.push({ line, field: 'since', rawValue: finalSinceRaw.trim(), ...sinceRes.error });
  }

  // Parse OWESCENTS
  const moneyRes = parseMoney(finalMoneyRaw, moneyLoc);
  if (!moneyRes.ok && moneyRes.error) {
    issues.push({ line, field: 'owesCents', rawValue: finalMoneyRaw.trim(), ...moneyRes.error });
  }

  // Parse MAYEMAIL
  let mayEmailVal: boolean | null = null;
  if (hasMayEmailCol || mayEmailEdited) {
    const mayRes = parseMayEmail(finalMayEmailRaw, {
      inverted: !mayEmailEdited && mayEmailInverted,
      optOutCheckbox: !mayEmailEdited && mayEmailOptOutCheckbox,
    });
    if (!mayRes.ok && mayRes.error) {
      issues.push({ line, field: 'mayEmail', rawValue: finalMayEmailRaw.trim(), ...mayRes.error });
    } else {
      mayEmailVal = mayRes.value;
    }
  }

  const data: ParsedCustomerData = {
    name: nameRes.value,
    email: emailRes.value,
    phone: phoneRes.value,
    street: streetRes.value,
    city: cityRes.value,
    postcode: postcodeRes.value,
    since: sinceRes.value,
    owesCents: moneyRes.value,
    mayEmail: mayEmailVal,
    extra,
  };

  const identityKey = issues.length === 0 ? computeIdentityKey(data.name, data.email, data.phone) : null;

  return {
    line,
    rawCells: cells,
    rawByField,
    data,
    issues,
    repairedComma: repairedComma || undefined,
    identityKey,
    edited: edited || undefined,
  };
}

/**
 * Groups waiting row issues by `groupKey` so 40 rows with the same problem
 * become ONE single job with safe, previewable one-click batch actions!
 */
export function buildProblemGroups(
  rows: ParsedRow[],
  commonEmailDomains: string[],
): ProblemGroup[] {
  const byKey = new Map<string, { first: RowIssue; entries: Array<{ row: ParsedRow; issue: RowIssue }> }>();

  for (const row of rows) {
    for (const issue of row.issues) {
      let bucket = byKey.get(issue.groupKey);
      if (!bucket) {
        bucket = { first: issue, entries: [] };
        byKey.set(issue.groupKey, bucket);
      }
      bucket.entries.push({ row, issue });
    }
  }

  const groups: ProblemGroup[] = [];

  for (const [groupKey, { first, entries }] of byKey) {
    const batchActions: ProblemGroup['batchActions'] = [];
    const lines = entries.map((e) => e.row.line);

    const canClearRow = (row: ParsedRow, field: CustomerEditableField): boolean => {
      if (field === 'name') return false;
      if (field === 'email') return Boolean(row.data.phone); // can only clear bad email if customer has valid phone!
      if (field === 'phone') return Boolean(row.data.email); // can only clear bad phone if customer has valid email!
      return true; // street, city, postcode, since, owesCents, mayEmail are all optional!
    };

    const clearableCount = entries.filter((e) => canClearRow(e.row, e.issue.field)).length;

    // Smart group-level batch actions (always explicit user click — never auto-applied!)
    if (groupKey === 'email_double_at') {
      batchActions.push({
        id: 'fix_double_at',
        label: `Replace "@@" with "@" on all ${entries.length} ${entries.length === 1 ? 'row' : 'rows'}`,
        description: 'Turns double @@ typos into a single @.',
        kind: 'replace_substring',
        find: '@@',
        replace: '@',
        eligibleCount: entries.length,
      });
    } else if (groupKey === 'email_word_at') {
      batchActions.push({
        id: 'fix_word_at',
        label: `Replace " at " with "@" on all ${entries.length} ${entries.length === 1 ? 'row' : 'rows'}`,
        description: 'Turns "name at domain" into "name@domain".',
        kind: 'replace_substring',
        find: ' at ',
        replace: '@',
        eligibleCount: entries.length,
      });
    } else if (groupKey === 'email_spaces') {
      batchActions.push({
        id: 'fix_email_spaces',
        label: `Remove spaces on all ${entries.length} ${entries.length === 1 ? 'row' : 'rows'}`,
        description: 'Strips accidental spaces out of these email addresses.',
        kind: 'replace_substring',
        find: ' ',
        replace: '',
        eligibleCount: entries.length,
      });
    } else if (groupKey.startsWith('email_trailing_dot:')) {
      const domPart = groupKey.slice('email_trailing_dot:'.length);
      const matched = commonEmailDomains.find((d) => d.startsWith(domPart));
      if (matched) {
        const suffix = matched.slice(domPart.length);
        batchActions.push({
          id: 'append_tld',
          label: `Complete "@${domPart}" to "@${matched}" on all ${entries.length} ${entries.length === 1 ? 'row' : 'rows'}`,
          description: `Appends "${suffix}" (matching other customers in this file).`,
          kind: 'append_suffix',
          value: suffix,
          eligibleCount: entries.length,
        });
      }
    }

    if (clearableCount > 0 && groupKey !== 'missing_name' && groupKey !== 'missing_contact') {
      const fieldNice: Record<CustomerEditableField, string> = {
        name: 'name',
        email: 'email',
        phone: 'ruined phone',
        street: 'street',
        city: 'city',
        postcode: 'postcode',
        since: 'date',
        owesCents: 'balance',
        mayEmail: 'email setting',
      };
      const clearLabel =
        groupKey === 'phone_sci_notation'
          ? `Clear ruined phone on ${clearableCount === entries.length ? `all ${clearableCount}` : clearableCount} ${clearableCount === 1 ? 'row' : 'rows'} with email`
          : groupKey.includes('excel_error')
            ? `Clear spreadsheet error on all ${clearableCount} ${clearableCount === 1 ? 'row' : 'rows'} (leave blank)`
            : `Clear ${fieldNice[first.field]} on ${clearableCount === entries.length ? `all ${clearableCount}` : clearableCount} ${clearableCount === 1 ? 'row' : 'rows'} (leave blank)`;

      batchActions.push({
        id: 'clear_field',
        label: clearLabel,
        description:
          groupKey === 'phone_sci_notation'
            ? 'Drops the ruined placeholder so these customers can come in right away using their valid email.'
            : 'Leaves this optional field blank so these customers can come in right away.',
        kind: 'clear_field',
        value: '',
        eligibleCount: clearableCount,
      });
    }

    groups.push({
      groupKey,
      field: first.field,
      title: first.groupTitle,
      description: first.groupDescription,
      count: entries.length,
      lines,
      batchActions,
      suggestedDomains:
        first.field === 'email' && (groupKey === 'email_missing_at' || groupKey.startsWith('email_trailing_dot:'))
          ? commonEmailDomains
          : undefined,
      rows: entries.map(({ row, issue }) => ({
        line: row.line,
        customerName: row.data.name || row.rawByField.name || '(no name yet)',
        otherContact:
          issue.field === 'email'
            ? (row.data.phone ? `Phone: ${row.data.phone}` : 'No phone on file')
            : issue.field === 'phone'
              ? (row.data.email ? `Email: ${row.data.email}` : 'No email on file')
              : [row.data.email, row.data.phone].filter(Boolean).join(' · '),
        rawValue: issue.rawValue,
        field: issue.field,
        reason: issue.reason,
        canClear: canClearRow(row, issue.field),
        suggestion: issue.suggestion,
      })),
    });
  }

  // Sort biggest groups first so "40 rows with the same problem" is front and center!
  groups.sort((a, b) => b.count - a.count || a.lines[0] - b.lines[0]);
  return groups;
}

function buildAutoNotes(
  encoding: string,
  hadBom: boolean,
  fixedMojibake: boolean,
  delimiter: string,
  hasHeader: boolean,
  skipped: AnalyzedImport['skipped'],
  columns: ColumnInfo[],
  repairedCommaCount: number,
  rows: ParsedRow[],
): AutoNote[] {
  const notes: AutoNote[] = [];

  if (encoding !== 'UTF-8' || hadBom || fixedMojibake) {
    const desc =
      encoding.includes('1252')
        ? 'Read European accents cleanly from legacy Windows encoding'
        : encoding.startsWith('UTF-16')
          ? 'Read 16-bit Unicode file cleanly'
          : hadBom
            ? 'Stripped invisible file-start marker (BOM)'
            : 'Repaired garbled accent characters';
    notes.push({ id: 'encoding', label: 'Accents & characters read cleanly', detail: desc });
  }

  if (delimiter === ';') {
    notes.push({ id: 'delim', label: 'Semicolon-separated file', detail: 'Detected semicolons separating columns and commas for decimals' });
  } else if (delimiter === '\t') {
    notes.push({ id: 'delim', label: 'Tab-separated file', detail: 'Detected tab-separated columns despite .csv file name' });
  }

  if (!hasHeader) {
    notes.push({ id: 'headerless', label: 'No heading row', detail: 'Kept line 1 as your first customer and worked out each column from its values' });
  }

  const nonBlankSkipped = skipped.filter((s) => s.kind !== 'blank');
  if (nonBlankSkipped.length > 0) {
    notes.push({
      id: 'skipped',
      label: `Skipped ${nonBlankSkipped.length} report/heading ${nonBlankSkipped.length === 1 ? 'line' : 'lines'}`,
      detail: 'Left out titles, page breaks, repeated headings, and totals — only real customers counted',
    });
  }

  if (repairedCommaCount > 0) {
    notes.push({
      id: 'repaired_comma',
      label: `Fixed ${repairedCommaCount} shifted ${repairedCommaCount === 1 ? 'address' : 'addresses'}`,
      detail: 'Rejoined unquoted commas inside addresses (like "Apt 10") so every column lined up',
    });
  }

  const nameCol = columns.find((c) => c.field === 'name');
  if (nameCol?.lastFirst) {
    notes.push({ id: 'last_first', label: 'Flipped "Last, First" names', detail: 'Put first names first (e.g. "Blanchard, Wanda" → "Wanda Blanchard")' });
  }

  const addrCol = columns.find((c) => c.field === 'address');
  if (addrCol) {
    notes.push({ id: 'split_addr', label: 'Split multi-line addresses', detail: 'Separated street, city, and postcode from your combined Address column' });
  }

  const zipCol = columns.find((c) => c.field === 'postcode' && c.padPostcode5);
  if (zipCol) {
    notes.push({ id: 'pad_zip', label: 'Restored leading zeros on ZIPs', detail: 'Put back the leading zero your spreadsheet stripped (e.g. 4188 → 04188)' });
  }

  const sinceCol = columns.find((c) => c.field === 'since');
  if (sinceCol?.dateFormat && sinceCol.dateFormat !== 'iso' && sinceCol.dateFormat !== 'auto') {
    notes.push({
      id: 'dates',
      label: `Dates read as ${DATE_FORMAT_LABELS[sinceCol.dateFormat]}`,
      detail: sinceCol.dateFormat === 'excel_serial'
        ? 'Converted spreadsheet serial numbers (like 40609) back into real calendar dates'
        : 'Normalized every date consistently to YYYY-MM-DD',
    });
  }

  const mayCol = columns.find((c) => c.field === 'mayEmail');
  if (mayCol?.inverted) {
    notes.push({
      id: 'inverted_email',
      label: `"${mayCol.heading}" read as opt-out`,
      detail: 'Marked rows ("x") are set to Do not email; unmarked rows may be emailed',
    });
  }

  const moneyCol = columns.find((c) => c.field === 'owesCents');
  if (moneyCol?.moneyLocale === 'comma_decimal') {
    notes.push({ id: 'money_eu', label: 'European money format', detail: 'Read comma decimals and period thousands cleanly (e.g. 1.656,99)' });
  }

  // Count intra-file duplicates
  const seenKeys = new Set<string>();
  let intraDups = 0;
  for (const r of rows) {
    if (!r.identityKey) continue;
    if (seenKeys.has(r.identityKey)) intraDups++;
    else seenKeys.add(r.identityKey);
  }
  if (intraDups > 0) {
    notes.push({
      id: 'dups',
      label: `${intraDups} duplicate ${intraDups === 1 ? 'row' : 'rows'} joined`,
      detail: 'Same customer listed more than once — combined cleanly, keeping the lower row where both say something',
    });
  }

  return notes;
}
