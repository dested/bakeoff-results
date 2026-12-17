export type ColumnField =
  | 'name'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'street'
  | 'city'
  | 'postcode'
  | 'address'
  | 'since'
  | 'owesCents'
  | 'mayEmail'
  | 'extra';

export type CustomerEditableField =
  | 'name'
  | 'email'
  | 'phone'
  | 'street'
  | 'city'
  | 'postcode'
  | 'since'
  | 'owesCents'
  | 'mayEmail';

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  street: string | null;
  city: string | null;
  postcode: string | null;
  since: string | null;
  owesCents: number | null;
  mayEmail: boolean;
  extra: Record<string, string>;
}

/** Internal row-level parsed customer before resolving null mayEmail -> false */
export interface ParsedCustomerData {
  name: string | null;
  email: string | null;
  phone: string | null;
  street: string | null;
  city: string | null;
  postcode: string | null;
  since: string | null;
  owesCents: number | null;
  /** null means empty cell (did not state yes or no — preserves earlier row on merge) */
  mayEmail: boolean | null;
  extra: Record<string, string>;
}

export type DateFormatKind =
  | 'iso'          // YYYY-MM-DD
  | 'ymd_slash'    // YYYY/MM/DD
  | 'ymd_compact'  // YYYYMMDD
  | 'dmy_dot'      // DD.MM.YYYY
  | 'dmy_slash'    // DD/MM/YYYY or D/M/YY
  | 'mdy_slash'    // MM/DD/YYYY or M/D/YY
  | 'd_mon_y'      // 23 May 2012
  | 'mon_d_y'      // Jul 5, 2022
  | 'excel_serial' // 40609
  | 'auto';

export type MoneyLocale = 'dot_decimal' | 'comma_decimal';

export interface ColumnInfo {
  index: number;
  heading: string;
  originalHeading: string;
  field: ColumnField;
  /** For mayEmail columns like "No emails" */
  inverted?: boolean;
  /** True when opt-out column uses mark vs blank (e.g. 'x' / '') */
  optOutCheckbox?: boolean;
  /** True when a single name column is formatted "Last, First" */
  lastFirst?: boolean;
  /** Detected date format for date columns */
  dateFormat?: DateFormatKind;
  /** Detected money decimal format */
  moneyLocale?: MoneyLocale;
  /** True when leading zeros were restored on 3-4 digit US ZIP / PLZ */
  padPostcode5?: boolean;
  /** Sample raw -> interpreted pairs for UI display */
  samples: Array<{ raw: string; parsed: string }>;
  confidence: number;
}

export interface RowIssue {
  line: number;
  field: CustomerEditableField;
  reason: string;
  rawValue: string;
  /** Machine key for grouping identical/similar issues into one batch job */
  groupKey: string;
  groupTitle: string;
  groupDescription: string;
  /** Suggested quick-fix action if applicable (never applied automatically!) */
  suggestion?: {
    label: string;
    value: string;
    kind: 'replace' | 'clear';
  };
}

export interface ParsedRow {
  line: number;
  rawCells: string[];
  /** Raw text values keyed by semantic field (after user edits if any) */
  rawByField: Partial<Record<CustomerEditableField, string>>;
  data: ParsedCustomerData;
  issues: RowIssue[];
  /** True if the row had unquoted delimiter repaired */
  repairedComma?: boolean;
  /** Identity key if row is currently valid (has name + email or phone) */
  identityKey: string | null;
  /** True if user has edited this row */
  edited?: boolean;
}

export interface SkippedLine {
  line: number;
  preview: string;
  kind: 'blank' | 'title' | 'page_break' | 'repeated_header' | 'total' | 'footer';
  reason: string;
}

export interface AutoNote {
  id: string;
  label: string;
  detail: string;
}

export interface ProblemGroup {
  groupKey: string;
  field: CustomerEditableField;
  title: string;
  description: string;
  count: number;
  lines: number[];
  /** Batch action presets available for this group */
  batchActions: Array<{
    id: string;
    label: string;
    description: string;
    kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
    find?: string;
    replace?: string;
    value?: string;
    eligibleCount: number;
  }>;
  /** Common email domains observed in this file for quick-pick suggestions */
  suggestedDomains?: string[];
  rows: Array<{
    line: number;
    customerName: string;
    otherContact: string;
    rawValue: string;
    field: CustomerEditableField;
    reason: string;
    canClear: boolean;
    suggestion?: { label: string; value: string; kind: 'replace' | 'clear' };
  }>;
}

export interface ColumnOverride {
  index: number;
  field?: ColumnField;
  heading?: string;
  inverted?: boolean;
}

export interface DecodedFile {
  text: string;
  encoding: string;
  hadBom: boolean;
  fixedMojibake: boolean;
}

export interface RawCsvRecord {
  startLine: number;
  cells: string[];
}

export interface AnalyzedImport {
  filename: string;
  encoding: string;
  delimiter: string;
  hasHeader: boolean;
  totalPhysicalLines: number;
  columns: ColumnInfo[];
  rows: ParsedRow[];
  skipped: SkippedLine[];
  autoNotes: AutoNote[];
  /** Top email domains observed in valid rows of this file */
  commonEmailDomains: string[];
  /** Detected date format of the primary `since` column, if any */
  primaryDateFormat: DateFormatKind;
  /** Detected money locale of the primary `owesCents` column, if any */
  primaryMoneyLocale: MoneyLocale;
}
