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

export interface ParsedCustomerData {
  name: string | null;
  email: string | null;
  phone: string | null;
  street: string | null;
  city: string | null;
  postcode: string | null;
  since: string | null;
  owesCents: number | null;
  mayEmail: boolean | null;
  extra: Record<string, string>;
}

export interface ColumnInfo {
  index: number;
  heading: string;
  originalHeading: string;
  field: ColumnField;
  inverted?: boolean;
  optOutCheckbox?: boolean;
  lastFirst?: boolean;
  dateFormat?: string;
  moneyLocale?: string;
  padPostcode5?: boolean;
  samples: Array<{ raw: string; parsed: string }>;
  confidence: number;
}

export interface RowIssue {
  line: number;
  field: CustomerEditableField;
  reason: string;
  rawValue: string;
  groupKey: string;
  groupTitle: string;
  groupDescription: string;
  suggestion?: { label: string; value: string; kind: 'replace' | 'clear' };
}

export interface ProblemGroup {
  groupKey: string;
  field: CustomerEditableField;
  title: string;
  description: string;
  count: number;
  lines: number[];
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

export type RowOutcome =
  | 'waiting'
  | 'committed'
  | 'will_add'
  | 'will_update'
  | 'will_join_in_file'
  | 'will_unchanged';

export interface PreviewRowItem {
  line: number;
  outcome: RowOutcome;
  data: ParsedCustomerData;
  rawByField: Partial<Record<CustomerEditableField, string>>;
  issues: RowIssue[];
  repairedComma?: boolean;
  edited?: boolean;
  mergedIntoLine?: number;
  matchedCustomerId?: string;
  matchedCustomerName?: string;
  diffs?: Array<{ field: string; before: string | null; after: string | null }>;
}

export interface MergePairDetail {
  customerName: string;
  identityKey: string;
  lines: number[];
  firstRow: ParsedCustomerData;
  laterRow: ParsedCustomerData;
  mergedResult: Customer;
  overrides: Array<{ field: string; from: string; to: string }>;
}

export interface UndoPreview {
  customersRemoved: number;
  customersRestored: number;
  bookBefore: number;
  bookAfter: number;
  sampleRemoved: string[];
  sampleRestored: string[];
}

export interface ImportDetail {
  id: string;
  filename: string;
  status: 'pending' | 'partial' | 'committed' | 'undone';
  encoding: string;
  delimiter: string;
  hasHeader: boolean;
  rows: number;
  columns: ColumnInfo[];
  waiting: Array<{ line: number; field: CustomerEditableField; reason: string }>;
  problemGroups: ProblemGroup[];
  autoNotes: Array<{ id: string; label: string; detail: string }>;
  skipped: Array<{ line: number; preview: string; kind: string; reason: string }>;
  commonEmailDomains: string[];
  reconciliation: {
    totalRows: number;
    alreadyCommitted: number;
    readyToAdd: number;
    readyToUpdate: number;
    joinedInFile: number;
    alreadyUpToDate: number;
    waitingCount: number;
    bookBefore: number;
    bookAfter: number;
    readyRowsCount: number;
  };
  previewRows: PreviewRowItem[];
  mergePairs: MergePairDetail[];
  batches: Array<{
    seq: number;
    committedAt: number;
    added: number;
    changed: number;
    waiting: number;
    joined: number;
    unchanged: number;
  }>;
  undoPreview: UndoPreview | null;
}

export interface HistoryImportItem {
  id: string;
  filename: string;
  status: 'pending' | 'partial' | 'committed' | 'undone';
  createdAt: number;
  undoneAt: number | null;
  totalRows: number;
  committedRows: number;
  waitingRows: number;
  addedTotal: number;
  changedTotal: number;
  joinedTotal: number;
  batches: ImportDetail['batches'];
  undoPreview: UndoPreview | null;
}

export interface SampleFileItem {
  name: string;
  size: number;
}
