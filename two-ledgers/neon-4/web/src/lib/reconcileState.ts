import type {
  BankLine,
  BookEntry,
  BridgeLineItem,
  BridgeModel,
  Disposition,
  LedgerDataset,
  MatchGroup,
  ReviewCard,
  ReviewOption,
  WorkspaceState,
} from '../types';
import { formatMoney, formatShortDate } from './format';

export function buildInitialState(dataset: LedgerDataset): WorkspaceState {
  const matches: MatchGroup[] = [];
  let idx = 1;
  for (const m of dataset.matches_rich) {
    if (m.tier === 'auto') {
      matches.push({
        id: `M${String(idx++).padStart(4, '0')}`,
        bank: [...m.bank],
        books: [...m.books],
        difference_cents: m.difference_cents,
        why: m.why,
        category: m.category,
        source: 'auto',
        verified: false,
        typo_type: m.typo_type,
      });
    }
  }

  const bankOnly: Record<string, Disposition> = {};
  for (const item of dataset.only_in_bank_rich) {
    if (item.tier === 'standard') {
      bankOnly[item.id] = {
        id: item.id,
        category: item.category,
        why: item.why,
        source: 'standard',
      };
    }
  }

  const booksOnly: Record<string, Disposition> = {};
  for (const item of dataset.only_in_books_rich) {
    if (item.tier === 'standard') {
      booksOnly[item.id] = {
        id: item.id,
        category: item.category,
        why: item.why,
        source: 'standard',
      };
    }
  }

  return {
    version: 1,
    dataset_hash: dataset.dataset_hash,
    matches,
    bankOnly,
    booksOnly,
  };
}

export function getUsedSets(state: WorkspaceState): {
  matchedBank: Set<string>;
  matchedBooks: Set<string>;
  resolvedBank: Set<string>;
  resolvedBooks: Set<string>;
} {
  const matchedBank = new Set<string>();
  const matchedBooks = new Set<string>();
  for (const m of state.matches) {
    for (const bid of m.bank) matchedBank.add(bid);
    for (const eid of m.books) matchedBooks.add(eid);
  }
  const resolvedBank = new Set<string>(matchedBank);
  for (const bid of Object.keys(state.bankOnly)) resolvedBank.add(bid);

  const resolvedBooks = new Set<string>(matchedBooks);
  for (const eid of Object.keys(state.booksOnly)) resolvedBooks.add(eid);

  return { matchedBank, matchedBooks, resolvedBank, resolvedBooks };
}

export function daysBetween(isoA: string, isoB: string): number {
  const a = new Date(`${isoA}T00:00:00Z`).getTime();
  const b = new Date(`${isoB}T00:00:00Z`).getTime();
  return Math.round((a - b) / 86400000);
}

/**
 * Dynamically builds Orla's short, dollar-prioritized "Needs Thought" queue
 * from whatever lines are currently OPEN (not yet matched or confirmed only-in-bank/books).
 */
export function buildReviewQueue(dataset: LedgerDataset, state: WorkspaceState): ReviewCard[] {
  const bankById = new Map<string, BankLine>(dataset.bank_lines.map((b) => [b.id, b]));
  const bookById = new Map<string, BookEntry>(dataset.book_entries.map((e) => [e.id, e]));
  const { resolvedBank, resolvedBooks } = getUsedSets(state);

  const openBank = dataset.bank_lines.filter((b) => !resolvedBank.has(b.id));
  const openBooks = dataset.book_entries.filter((e) => !resolvedBooks.has(e.id));
  const openBankSet = new Set(openBank.map((b) => b.id));
  const openBookSet = new Set(openBooks.map((e) => e.id));

  const coveredBank = new Set<string>();
  const coveredBook = new Set<string>();
  const cards: ReviewCard[] = [];

  // 1. Engine's review-tier suggested matches where ALL participating lines are still open
  for (const m of dataset.matches_rich) {
    if (m.tier !== 'review') continue;
    if (!m.bank.every((bid) => openBankSet.has(bid))) continue;
    if (!m.books.every((eid) => openBookSet.has(eid))) continue;

    const bs = m.bank.map((bid) => bankById.get(bid)!);
    const es = m.books.map((eid) => bookById.get(eid)!);
    const bSum = bs.reduce((s, b) => s + b.amount_cents, 0);
    const eSum = es.reduce((s, e) => s + e.amount_cents, 0);
    const mag = Math.max(Math.abs(bSum), Math.abs(eSum));
    const who = es[0]?.who || bs[0]?.mapped_who || bs[0]?.entity || 'Unknown';

    let badge = 'Confirm Match';
    let badgeTone: ReviewCard['badgeTone'] = 'match';
    let confLabel = 'Likely match — please confirm';
    let confTone: ReviewOption['confidenceTone'] = 'likely';
    let unsureNote =
      'Held open for your review because the bank line did not list invoice numbers.';

    if (m.category === 'typo') {
      badge = m.typo_type === 'decimal_shift' ? 'Decimal Shift' : 'Digit Typo';
      badgeTone = 'typo';
      confLabel = `Likely typo (${formatMoney(m.difference_cents, { signed: true })}) — verify digits`;
      confTone = 'check';
      unsureNote = `Amounts differ by ${formatMoney(m.difference_cents, { signed: true })}. Held open so you can confirm the entry error before booking the adjustment.`;
    } else if (m.category === 'date_typo') {
      badge = 'Date Gap';
      badgeTone = 'date';
      confLabel = 'Exact amount, 65-day date gap — verify';
      confTone = 'check';
      unsureNote =
        'Exact dollar amount and customer match, but the book date is far earlier than the bank date. Check whether the month was mistyped.';
    } else if (m.category === 'installments') {
      badge = `${bs.length} Installments`;
      badgeTone = 'match';
      confLabel = 'Exact installment sum — confirm';
      confTone = 'likely';
      unsureNote =
        'Multiple unlabeled bank payments add up to this exact invoice. Held open because neither bank line printed the invoice number.';
    } else if (m.category === 'multi_invoice') {
      badge = `${es.length} Invoices`;
      badgeTone = 'match';
      confLabel = 'Exact subset sum ($0.00 diff) — confirm';
      confTone = 'likely';
      unsureNote = `The bank line omitted invoice numbers, but these ${es.length} open invoices for ${who} sum to the exact penny.`;
    }

    const options: ReviewOption[] = [
      {
        id: `opt-match-${m.bank.join('-')}`,
        action: 'match',
        label:
          m.difference_cents === 0
            ? `Match ${m.bank.length} bank ↔ ${m.books.length} book${m.books.length > 1 ? 's' : ''} ($0.00 diff)`
            : `Match & record ${formatMoney(m.difference_cents, { signed: true })} typo adjustment`,
        confidenceLabel: confLabel,
        confidenceTone: confTone,
        why: m.why,
        bankIds: [...m.bank],
        bookIds: [...m.books],
        difference_cents: m.difference_cents,
        category: m.category,
        typo_type: m.typo_type,
      },
    ];

    // Add honest secondary alternative ("if not this match, keep separate")
    if (m.bank.length === 1 && m.books.length === 1 && m.difference_cents !== 0) {
      options.push({
        id: `opt-bankonly-${m.bank[0]}`,
        action: 'bank_only',
        label: `Keep ${m.bank[0]} as Bank-Only instead`,
        confidenceLabel: 'Unlikely — only if these are separate transactions',
        confidenceTone: 'unsure',
        why: `Marks ${m.bank[0]} (${formatMoney(bSum)}) as unrecorded on bank and leaves ${m.books[0]} open.`,
        bankIds: [m.bank[0]],
        bookIds: [],
        difference_cents: bSum,
        category: bSum > 0 ? 'unrecorded_customer_receipt' : 'unrecorded_outflow',
      });
    }

    const subhead =
      bs.length === 1 && es.length === 1
        ? `${bs[0].id} (${formatShortDate(bs[0].date)}) ↔ ${es[0].id} (${formatShortDate(es[0].date)} · ${es[0].reference || es[0].kind})`
        : bs.length === 1
          ? `${bs[0].id} (${formatShortDate(bs[0].date)}) ↔ ${es.length} invoices (${es.map((e) => e.reference || e.id).join(', ')})`
          : `${bs.length} bank lines (${bs.map((b) => b.id).join(' + ')}) ↔ ${es[0].id} (${es[0].reference})`;

    cards.push({
      id: `rev-match-${m.bank.join('_')}-${m.books.join('_')}`,
      sortMoneyCents: mag,
      headline: `${who} — ${formatMoney(bSum)}`,
      subhead,
      badge,
      badgeTone,
      bankIds: [...m.bank],
      bookIds: [...m.books],
      difference_cents: m.difference_cents,
      unsureNote,
      options,
      relatedBankIds: [],
      relatedBookIds: [],
      typo_type: m.typo_type,
    });

    for (const bid of m.bank) coveredBank.add(bid);
    for (const eid of m.books) coveredBook.add(eid);
  }

  // 2. Group recurring unrecorded direct debits (e.g. Pagewright Software x8) into ONE clean card
  const recurringGroups = new Map<string, typeof dataset.only_in_bank_rich>();
  for (const item of dataset.only_in_bank_rich) {
    if (!openBankSet.has(item.id) || coveredBank.has(item.id)) continue;
    if (item.category === 'recurring_unrecorded_debit') {
      const b = bankById.get(item.id)!;
      const list = recurringGroups.get(b.entity) ?? [];
      list.push(item);
      recurringGroups.set(b.entity, list);
    }
  }
  for (const [entity, items] of recurringGroups.entries()) {
    const bs = items.map((it) => bankById.get(it.id)!);
    const total = bs.reduce((s, b) => s + b.amount_cents, 0);
    const ids = bs.map((b) => b.id);
    const firstD = formatShortDate(bs[0].date);
    const lastD = formatShortDate(bs[bs.length - 1].date);
    cards.push({
      id: `rev-recurring-${entity}`,
      sortMoneyCents: Math.abs(total),
      headline: `${entity} — ${formatMoney(total)} (${bs.length}× ${formatMoney(bs[0].amount_cents)}/mo)`,
      subhead: `Recurring direct debit · ${firstD} – ${lastD} · 0 entries in books`,
      badge: `Recurring (${bs.length}×)`,
      badgeTone: 'recurring',
      bankIds: ids,
      bookIds: [],
      difference_cents: total,
      unsureNote: `No book entry exists for ${entity} in any month. Confirm these ${bs.length} charges as unrecorded bank debits and verify who authorized the subscription.`,
      options: [
        {
          id: `opt-rec-all-${entity}`,
          action: 'bank_only',
          label: `Confirm all ${bs.length} debits as Bank-Only (${formatMoney(total)})`,
          confidenceLabel: 'No book entries exist — confirm & check subscription',
          confidenceTone: 'check',
          why: items[0].why,
          bankIds: ids,
          bookIds: [],
          difference_cents: total,
          category: 'recurring_unrecorded_debit',
        },
      ],
      relatedBankIds: [],
      relatedBookIds: [],
    });
    for (const id of ids) coveredBank.add(id);
  }

  // 3. Remaining engine review-tier only_in_bank items (duplicates & unrecorded receipts)
  for (const item of dataset.only_in_bank_rich) {
    if (!openBankSet.has(item.id) || coveredBank.has(item.id)) continue;
    const b = bankById.get(item.id)!;
    const isDup = item.category === 'duplicate_bank_payment' || item.category === 'duplicate_bank_receipt';
    const who = b.mapped_who || b.entity || b.text;

    const relBank = item.related.filter((id) => id.startsWith('B'));
    const relBook = item.related.filter((id) => id.startsWith('E'));

    // Also search open books for any same-entity candidate to be transparent when unsure
    const nearbyOpen = openBooks
      .filter((e) => !coveredBook.has(e.id) && e.who === who && Math.abs(daysBetween(b.date, e.date)) <= 30)
      .slice(0, 2);

    const options: ReviewOption[] = [
      {
        id: `opt-bo-${b.id}`,
        action: 'bank_only',
        label: isDup
          ? `Confirm Bank-Only: Duplicate payment (recover ${formatMoney(Math.abs(b.amount_cents))})`
          : b.amount_cents > 0
            ? `Confirm Bank-Only: Unrecorded customer receipt (${formatMoney(b.amount_cents)})`
            : `Confirm Bank-Only (${formatMoney(b.amount_cents)})`,
        confidenceLabel: isDup
          ? 'Likely duplicate — original already matched'
          : 'No matching book entry found — verify',
        confidenceTone: isDup ? 'likely' : 'unsure',
        why: item.why,
        bankIds: [b.id],
        bookIds: [],
        difference_cents: b.amount_cents,
        category: item.category,
      },
    ];

    for (const cand of nearbyOpen) {
      options.push({
        id: `opt-cand-${b.id}-${cand.id}`,
        action: 'match',
        label: `Match with open ${cand.id} (${formatMoney(cand.amount_cents)})`,
        confidenceLabel: `Uncertain — difference ${formatMoney(b.amount_cents - cand.amount_cents, { signed: true })}`,
        confidenceTone: 'unsure',
        why: `Same counterparty (${who}) within 30 days, though amounts differ.`,
        bankIds: [b.id],
        bookIds: [cand.id],
        difference_cents: b.amount_cents - cand.amount_cents,
        category: 'manual',
      });
    }

    cards.push({
      id: `rev-bank-${b.id}`,
      sortMoneyCents: Math.abs(b.amount_cents),
      headline: `${who} — ${formatMoney(b.amount_cents)}`,
      subhead: `${b.id} · ${formatShortDate(b.date)} · ${b.text}`,
      badge: isDup ? 'Paid Twice' : 'Not in Books',
      badgeTone: isDup ? 'duplicate' : 'missing',
      bankIds: [b.id],
      bookIds: [],
      difference_cents: b.amount_cents,
      unsureNote: isDup
        ? `An identical transfer already cleared days earlier and matched the bill. Confirm this as an overpayment to recover from ${who}.`
        : `No matching entry exists anywhere in the books. Confirm as an unrecorded receipt so the accountant can add it to the books.`,
      options,
      relatedBankIds: relBank,
      relatedBookIds: relBook,
    });
    coveredBank.add(b.id);
  }

  // 4. Engine review-tier only_in_books items (duplicate entries!)
  for (const item of dataset.only_in_books_rich) {
    if (!openBookSet.has(item.id) || coveredBook.has(item.id)) continue;
    const e = bookById.get(item.id)!;
    const isDup = item.category === 'duplicate_book_entry';
    const relBank = item.related.filter((id) => id.startsWith('B'));
    const relBook = item.related.filter((id) => id.startsWith('E'));

    cards.push({
      id: `rev-book-${e.id}`,
      sortMoneyCents: Math.abs(e.amount_cents),
      headline: `${e.who} — ${formatMoney(e.amount_cents)}`,
      subhead: `${e.id} · ${formatShortDate(e.date)} · ${e.reference || e.kind} · entered by ${e.entered_by}`,
      badge: isDup ? 'Entered Twice' : 'Not in Bank',
      badgeTone: isDup ? 'duplicate' : 'missing',
      bankIds: [],
      bookIds: [e.id],
      difference_cents: -e.amount_cents,
      unsureNote: isDup
        ? `The same invoice was recorded twice in the books; the other copy is already matched to the bank statement. Confirm this extra copy for reversal.`
        : `Recorded in books with no matching bank transaction. Confirm as books-only or open in Manual Workbench.`,
      options: [
        {
          id: `opt-eo-${e.id}`,
          action: 'books_only',
          label: isDup
            ? `Confirm Books-Only: Duplicate entry (reverse ${formatMoney(e.amount_cents)})`
            : `Confirm Books-Only (${formatMoney(e.amount_cents)})`,
          confidenceLabel: isDup
            ? 'Likely duplicate — original already matched'
            : 'No matching bank line found',
          confidenceTone: isDup ? 'likely' : 'unsure',
          why: item.why,
          bankIds: [],
          bookIds: [e.id],
          difference_cents: -e.amount_cents,
          category: item.category,
        },
      ],
      relatedBankIds: relBank,
      relatedBookIds: relBook,
    });
    coveredBook.add(e.id);
  }

  // 5. Any lines manually unmatched by Orla that aren't covered above -> surface cleanly with live candidate matching!
  for (const b of openBank) {
    if (coveredBank.has(b.id)) continue;
    const who = b.mapped_who || b.entity || b.text;
    const cands = openBooks
      .filter((e) => !coveredBook.has(e.id) && (e.who === who || e.amount_cents === b.amount_cents))
      .sort((a, c) => {
        const exactA = a.amount_cents === b.amount_cents ? 0 : 1;
        const exactC = c.amount_cents === b.amount_cents ? 0 : 1;
        if (exactA !== exactC) return exactA - exactC;
        return Math.abs(daysBetween(b.date, a.date)) - Math.abs(daysBetween(b.date, c.date));
      })
      .slice(0, 3);

    const options: ReviewOption[] = cands.map((e) => ({
      id: `opt-reopen-${b.id}-${e.id}`,
      action: 'match',
      label: `Match with ${e.id} (${e.who} · ${formatMoney(e.amount_cents)})`,
      confidenceLabel:
        e.amount_cents === b.amount_cents ? 'Exact amount match' : `Difference ${formatMoney(b.amount_cents - e.amount_cents, { signed: true })}`,
      confidenceTone: e.amount_cents === b.amount_cents ? 'likely' : 'check',
      why: `${e.who} ${e.reference || e.kind} on ${e.date} (${Math.abs(daysBetween(b.date, e.date))}d apart).`,
      bankIds: [b.id],
      bookIds: [e.id],
      difference_cents: b.amount_cents - e.amount_cents,
      category: 'manual',
    }));
    options.push({
      id: `opt-reopen-bo-${b.id}`,
      action: 'bank_only',
      label: `Mark ${b.id} as Bank-Only`,
      confidenceLabel: 'No match on books side',
      confidenceTone: 'unsure',
      why: `Manually marked bank-only (${b.text}, ${formatMoney(b.amount_cents)}).`,
      bankIds: [b.id],
      bookIds: [],
      difference_cents: b.amount_cents,
      category: b.amount_cents > 0 ? 'unrecorded_customer_receipt' : 'unrecorded_outflow',
    });

    cards.push({
      id: `rev-open-bank-${b.id}`,
      sortMoneyCents: Math.abs(b.amount_cents),
      headline: `${who} — ${formatMoney(b.amount_cents)}`,
      subhead: `${b.id} · ${formatShortDate(b.date)} · Re-opened bank line`,
      badge: 'Re-opened',
      badgeTone: 'open',
      bankIds: [b.id],
      bookIds: cands.length === 1 && cands[0].amount_cents === b.amount_cents ? [cands[0].id] : [],
      difference_cents:
        cands.length === 1 && cands[0].amount_cents === b.amount_cents ? 0 : b.amount_cents,
      unsureNote: 'Taken apart for manual review. Re-match here or open in Manual Workbench.',
      options,
      relatedBankIds: [],
      relatedBookIds: [],
    });
    coveredBank.add(b.id);
    if (cands.length === 1 && cands[0].amount_cents === b.amount_cents) {
      coveredBook.add(cands[0].id);
    }
  }

  for (const e of openBooks) {
    if (coveredBook.has(e.id)) continue;
    cards.push({
      id: `rev-open-book-${e.id}`,
      sortMoneyCents: Math.abs(e.amount_cents),
      headline: `${e.who} — ${formatMoney(e.amount_cents)}`,
      subhead: `${e.id} · ${formatShortDate(e.date)} · ${e.reference || e.kind} · Re-opened book entry`,
      badge: 'Re-opened',
      badgeTone: 'open',
      bankIds: [],
      bookIds: [e.id],
      difference_cents: -e.amount_cents,
      unsureNote: 'Taken apart for manual review. Open in Manual Workbench or mark Books-Only.',
      options: [
        {
          id: `opt-reopen-eo-${e.id}`,
          action: 'books_only',
          label: `Mark ${e.id} as Books-Only`,
          confidenceLabel: 'No match on bank side',
          confidenceTone: 'unsure',
          why: `Manually marked books-only (${e.who} ${e.reference || e.kind}, ${formatMoney(e.amount_cents)}).`,
          bankIds: [],
          bookIds: [e.id],
          difference_cents: -e.amount_cents,
          category: 'unmatched_book',
        },
      ],
      relatedBankIds: [],
      relatedBookIds: [],
    });
  }

  // Sort largest dollar impact first ("The money she has to think about comes first")
  cards.sort((a, b) => b.sortMoneyCents - a.sortMoneyCents || a.id.localeCompare(b.id));
  return cards;
}

/**
 * Computes the exact Two-Column Bank Reconciliation Proof:
 *   Adjusted Bank = Bank Closing + Year-End Timing (books in transit)
 *   Adjusted Books = Books Closing + Match Differences + Bank-Only (excl. prior-yr) - Books-Only (excl. timing)
 *   Unreconciled Gap = Adjusted Bank - Adjusted Books === sum(Open Bank) - sum(Open Books)
 */
export function computeBridge(dataset: LedgerDataset, state: WorkspaceState): BridgeModel {
  const bankById = new Map<string, BankLine>(dataset.bank_lines.map((b) => [b.id, b]));
  const bookById = new Map<string, BookEntry>(dataset.book_entries.map((e) => [e.id, e]));
  const { resolvedBank, resolvedBooks } = getUsedSets(state);

  const bankOpening = dataset.summary.bank_opening_cents;
  const bankClosing = dataset.summary.bank_closing_cents;

  // Prior-year checks cleared in bank (in bankOnly with category prior_year_check / prior_year_cardpoint)
  const priorCheckIds = Object.values(state.bankOnly)
    .filter((d) => d.category === 'prior_year_check' || d.category === 'prior_year_cardpoint')
    .map((d) => d.id);
  const priorYearChecks = priorCheckIds.reduce((s, id) => s + (bankById.get(id)?.amount_cents ?? 0), 0);

  // Opening books balance matches bank opening less prior-year outstanding checks
  const booksOpening = bankOpening + priorYearChecks;
  const booksClosing = booksOpening + dataset.summary.books_net_cents;

  // Bank-side timing items: year-end books-only entries (in transit into next year)
  const timingCardIds: string[] = [];
  const timingOtherIds: string[] = [];
  for (const d of Object.values(state.booksOnly)) {
    if (d.category === 'year_end_timing') {
      const e = bookById.get(d.id);
      if (e && (e.kind === 'card sales' || e.kind === 'card refund')) {
        timingCardIds.push(d.id);
      } else {
        timingOtherIds.push(d.id);
      }
    }
  }
  const timingItems: BridgeLineItem[] = [];
  if (timingCardIds.length > 0) {
    const amt = timingCardIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
    timingItems.push({
      id: 'timing-card',
      label: 'Year-end card sales in transit',
      sublabel: 'Final week settles in January Cardpoint payout',
      amount_cents: amt,
      count: timingCardIds.length,
      bankIds: [],
      bookIds: timingCardIds,
      tone: 'positive',
    });
  }
  if (timingOtherIds.length > 0) {
    const amt = timingOtherIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
    timingItems.push({
      id: 'timing-other',
      label: 'Year-end receipts & expenses in transit',
      sublabel: 'Recorded Dec 29–31, clearing in January',
      amount_cents: amt,
      count: timingOtherIds.length,
      bankIds: [],
      bookIds: timingOtherIds,
      tone: amt >= 0 ? 'positive' : 'negative',
    });
  }

  const timingSum = timingItems.reduce((s, it) => s + it.amount_cents, 0);
  const adjustedBank = bankClosing + timingSum;

  // Books-side adjustments grouped cleanly by accounting reason
  const bookAdjustments: BridgeLineItem[] = [];

  // Match differences grouped by category
  const cardMatches = state.matches.filter((m) => m.category === 'cardpoint' && m.difference_cents !== 0);
  if (cardMatches.length > 0) {
    const amt = cardMatches.reduce((s, m) => s + m.difference_cents, 0);
    bookAdjustments.push({
      id: 'adj-cardpoint-fees',
      label: 'Cardpoint processing fees',
      sublabel: `${cardMatches.length} weekly payouts (~${(dataset.summary.card_fee_rate * 100).toFixed(1)}% + $0.30/day)`,
      amount_cents: amt,
      count: cardMatches.length,
      bankIds: cardMatches.flatMap((m) => m.bank),
      bookIds: cardMatches.flatMap((m) => m.books),
      tone: 'negative',
    });
  }

  const intlMatches = state.matches.filter((m) => m.category === 'intl_wire' && m.difference_cents !== 0);
  if (intlMatches.length > 0) {
    const amt = intlMatches.reduce((s, m) => s + m.difference_cents, 0);
    bookAdjustments.push({
      id: 'adj-intl-fees',
      label: 'International incoming wire fees',
      sublabel: `${intlMatches.length} foreign wires ($15–$25 bank wire fee)`,
      amount_cents: amt,
      count: intlMatches.length,
      bankIds: intlMatches.flatMap((m) => m.bank),
      bookIds: intlMatches.flatMap((m) => m.books),
      tone: 'negative',
    });
  }

  const typoMatches = state.matches.filter(
    (m) => m.category !== 'cardpoint' && m.category !== 'intl_wire' && m.difference_cents !== 0
  );
  if (typoMatches.length > 0) {
    const amt = typoMatches.reduce((s, m) => s + m.difference_cents, 0);
    bookAdjustments.push({
      id: 'adj-typos',
      label: 'Book entry typo & rounding corrections',
      sublabel: `${typoMatches.length} matched item${typoMatches.length > 1 ? 's' : ''} with entry differences`,
      amount_cents: amt,
      count: typoMatches.length,
      bankIds: typoMatches.flatMap((m) => m.bank),
      bookIds: typoMatches.flatMap((m) => m.books),
      tone: 'warning',
    });
  }

  // Confirmed bankOnly items (excluding prior-year checks, which explain the opening balance)
  const boGroups: {
    id: string;
    label: string;
    sublabel: string;
    cats: string[];
    tone: BridgeLineItem['tone'];
  }[] = [
    {
      id: 'adj-bank-charges',
      label: 'Monthly bank account charges',
      sublabel: 'Bank fees not yet entered in books',
      cats: ['bank_charge'],
      tone: 'negative',
    },
    {
      id: 'adj-interest',
      label: 'Bank interest credits',
      sublabel: 'Quarterly interest earned, not yet in books',
      cats: ['interest'],
      tone: 'positive',
    },
    {
      id: 'adj-recurring-debits',
      label: 'Unrecorded recurring direct debits',
      sublabel: 'Direct debits on bank statement never recorded in books',
      cats: ['recurring_unrecorded_debit', 'unrecorded_debit'],
      tone: 'warning',
    },
    {
      id: 'adj-unrecorded-receipts',
      label: 'Unrecorded customer receipts',
      sublabel: 'Customer payments received at bank, omitted from books',
      cats: ['unrecorded_customer_receipt', 'duplicate_bank_receipt'],
      tone: 'positive',
    },
    {
      id: 'adj-duplicate-payments',
      label: 'Duplicate vendor payments (recoverable)',
      sublabel: 'Bills paid twice at bank — request vendor refund/credit',
      cats: ['duplicate_bank_payment'],
      tone: 'warning',
    },
    {
      id: 'adj-other-bank-only',
      label: 'Other bank-only items',
      sublabel: 'Confirmed on bank statement only',
      cats: ['unrecorded_outflow', 'unrecorded_other'],
      tone: 'neutral',
    },
  ];

  for (const g of boGroups) {
    const ids = Object.values(state.bankOnly)
      .filter((d) => g.cats.includes(d.category))
      .map((d) => d.id);
    if (ids.length > 0) {
      const amt = ids.reduce((s, id) => s + (bankById.get(id)?.amount_cents ?? 0), 0);
      bookAdjustments.push({
        id: g.id,
        label: g.label,
        sublabel: `${ids.length} line${ids.length > 1 ? 's' : ''} · ${g.sublabel}`,
        amount_cents: amt,
        count: ids.length,
        bankIds: ids,
        bookIds: [],
        tone: g.tone,
      });
    }
  }

  // Confirmed booksOnly items (excluding year_end_timing) — subtract from books!
  const dupBookIds = Object.values(state.booksOnly)
    .filter((d) => d.category === 'duplicate_book_entry')
    .map((d) => d.id);
  if (dupBookIds.length > 0) {
    const rawSum = dupBookIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
    bookAdjustments.push({
      id: 'adj-dup-books',
      label: 'Duplicate book entries reversed',
      sublabel: `${dupBookIds.length} invoice${dupBookIds.length > 1 ? 's' : ''} entered twice in books`,
      amount_cents: -rawSum,
      count: dupBookIds.length,
      bankIds: [],
      bookIds: dupBookIds,
      tone: 'warning',
    });
  }

  const otherBookOnlyIds = Object.values(state.booksOnly)
    .filter((d) => d.category !== 'year_end_timing' && d.category !== 'duplicate_book_entry')
    .map((d) => d.id);
  if (otherBookOnlyIds.length > 0) {
    const rawSum = otherBookOnlyIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
    bookAdjustments.push({
      id: 'adj-other-books-only',
      label: 'Other books-only reversals',
      sublabel: `${otherBookOnlyIds.length} entry${otherBookOnlyIds.length > 1 ? 'ies' : ''} not clearing bank`,
      amount_cents: -rawSum,
      count: otherBookOnlyIds.length,
      bankIds: [],
      bookIds: otherBookOnlyIds,
      tone: 'neutral',
    });
  }

  const adjSum = bookAdjustments.reduce((s, it) => s + it.amount_cents, 0);
  const adjustedBooks = booksClosing + adjSum;

  const openBankIds = dataset.bank_lines.filter((b) => !resolvedBank.has(b.id)).map((b) => b.id);
  const openBookIds = dataset.book_entries.filter((e) => !resolvedBooks.has(e.id)).map((e) => e.id);
  const openBankCents = openBankIds.reduce((s, id) => s + (bankById.get(id)?.amount_cents ?? 0), 0);
  const openBooksCents = openBookIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
  const unresolvedGap = adjustedBank - adjustedBooks;

  return {
    bankOpening,
    priorYearChecks,
    priorYearCheckIds: priorCheckIds,
    booksOpening,
    bankClosing,
    booksClosing,
    timingItems,
    adjustedBank,
    bookAdjustments,
    adjustedBooks,
    openBankCents,
    openBooksCents,
    openBankIds,
    openBookIds,
    unresolvedGap,
    isBalanced: openBankIds.length === 0 && openBookIds.length === 0 && unresolvedGap === 0,
  };
}

export function buildLiveStrictExport(dataset: LedgerDataset, state: WorkspaceState) {
  const { resolvedBank, resolvedBooks } = getUsedSets(state);

  const matches = [...state.matches]
    .sort((a, b) => (a.bank[0] || '').localeCompare(b.bank[0] || ''))
    .map((m) => ({
      bank: [...m.bank],
      books: [...m.books],
      difference_cents: m.difference_cents,
      why: m.why,
    }));

  const only_in_bank = dataset.bank_lines
    .filter((b) => !state.matches.some((m) => m.bank.includes(b.id)))
    .map((b) => ({
      id: b.id,
      why: state.bankOnly[b.id]?.why ?? (resolvedBank.has(b.id) ? 'Bank-only item.' : 'Still open in reconciliation queue.'),
    }));

  const only_in_books = dataset.book_entries
    .filter((e) => !state.matches.some((m) => m.books.includes(e.id)))
    .map((e) => ({
      id: e.id,
      why: state.booksOnly[e.id]?.why ?? (resolvedBooks.has(e.id) ? 'Books-only item.' : 'Still open in reconciliation queue.'),
    }));

  const tell_the_owner = dataset.tell_the_owner_rich.map((t) => ({
    bank: [...t.bank],
    books: [...t.books],
    why: t.why,
  }));

  return { matches, only_in_bank, only_in_books, tell_the_owner };
}
