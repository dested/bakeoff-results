import type {
  Adjuster,
  Bill,
  ClaimDetail,
  ClaimStatus,
  ClaimSummary,
  Contacts,
  Customer,
  Me,
  Payment,
  PaymentMethod,
  Policy,
  Scenario,
} from '../src/types';

/** The whole seeded world. `Me` is this minus `claims` detail (claims are summarised with `claimSummary`). */
export interface Seed {
  customer: Customer;
  policies: Policy[];
  scenarios: Scenario[];
  bill: Bill;
  paymentMethods: PaymentMethod[];
  payments: Payment[];
  contacts: Contacts;
  /** The two seeded claims, as full ClaimDetail objects. */
  claims: ClaimDetail[];
}

/** Pure. Everything is relative to `now` (a Date, epoch ms or ISO string; defaults to the current time). */
export function buildSeed(now?: Date | number | string): Seed;

/** A complete `Me` for the seeded world (what the server would return at start-up). Handy as the app's offline fallback. */
export function buildMe(now?: Date | number | string): Me;

/** ClaimDetail -> ClaimSummary (what `GET /api/me` returns in `claims`). */
export function claimSummary(d: ClaimDetail): ClaimSummary;

/** Fills in derived fields (statusLabel, waitingOn, waitingForCount, messageCount, lastMessage*, adjusterName, paidCents). Mutates and returns `d`. */
export function finalizeClaim(d: ClaimDetail): ClaimDetail;

export const ADJUSTERS: { priya: Adjuster; dale: Adjuster };
export const STATUS_LABELS: Record<ClaimStatus, string>;
export const WAITING_ON: Record<ClaimStatus, 'you' | 'harbor' | null>;

/** 196200 -> "$1,962"; 23965 -> "$239.65" */
export function fmtMoney(cents: number): string;
/** "December 23" (lake time, US Central) */
export function fmtDate(ms: number): string;
/** "Tuesday, December 23" */
export function fmtDateLong(ms: number): string;
/** "October 14, 2025" */
export function fmtDateFull(ms: number): string;
/** The instant that is hh:mm lake time on the lake-time day containing `ms`. */
export function lakeAt(ms: number, hh: number, mm?: number): number;
