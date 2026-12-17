export function formatMoney(cents: number, opts?: { signed?: boolean; abs?: boolean }): string {
  const val = opts?.abs ? Math.abs(cents) : cents;
  const neg = val < 0;
  const abs = Math.abs(val);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  const rem = String(abs % 100).padStart(2, '0');
  const core = `$${dollars}.${rem}`;
  if (neg) return `−${core}`;
  if (opts?.signed && val > 0) return `+${core}`;
  return core;
}

export function formatMoneyPlain(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}${dollars}.${rem}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  return `${MONTHS[m - 1] ?? parts[1]} ${d}`;
}

export function formatCategoryLabel(category: string): string {
  const map: Record<string, string> = {
    exact_invoice: 'Invoice # Match',
    exact_customer: 'Exact Match',
    vendor_transfer: 'Vendor Transfer',
    cardpoint: 'Cardpoint Batch',
    multi_invoice: 'Combined Invoices',
    multi_bill: 'Combined Bills',
    check_deposit: 'Check Deposit',
    installments: 'Installments',
    expense: 'Expense Reimb.',
    check: 'Check #',
    rent: 'Rent Standing Order',
    direct_debit: 'Direct Debit',
    wages: 'Payroll',
    refund: 'Customer Refund',
    intl_wire: 'Intl Wire + Fee',
    typo: 'Amount Typo',
    date_typo: 'Date Typo',
    partial_open: 'Partial Payment',
    manual: 'Matched by Hand',
    prior_year_check: 'Prior-Year Check',
    prior_year_cardpoint: 'Prior-Year Card',
    bank_charge: 'Bank Fee',
    interest: 'Bank Interest',
    recurring_unrecorded_debit: 'Recurring Debit',
    unrecorded_customer_receipt: 'Unrecorded Receipt',
    duplicate_bank_payment: 'Duplicate Payment',
    duplicate_book_entry: 'Duplicate Entry',
    year_end_timing: 'Year-End In Transit',
  };
  return map[category] ?? category.replace(/_/g, ' ');
}

export interface DigitDiffPart {
  text: string;
  changed: boolean;
}

/**
 * Highlights differing digits between two dollar figures (e.g. 504.12 vs 540.12)
 * so Orla immediately sees a transposition or decimal shift.
 */
export function computeAmountDiffParts(aCents: number, bCents: number): {
  aParts: DigitDiffPart[];
  bParts: DigitDiffPart[];
} {
  const aStr = formatMoney(Math.abs(aCents));
  const bStr = formatMoney(Math.abs(bCents));
  if (aStr.length === bStr.length) {
    const aParts: DigitDiffPart[] = [];
    const bParts: DigitDiffPart[] = [];
    for (let i = 0; i < aStr.length; i++) {
      const diff = aStr[i] !== bStr[i];
      aParts.push({ text: aStr[i], changed: diff });
      bParts.push({ text: bStr[i], changed: diff });
    }
    return { aParts, bParts };
  }
  // Decimal shift highlight: highlight decimal point & trailing/leading shift
  return {
    aParts: [{ text: aStr, changed: true }],
    bParts: [{ text: bStr, changed: true }],
  };
}
