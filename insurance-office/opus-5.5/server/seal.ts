import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
/** Each row is sealed with the one before it, so a row that is changed, taken out or slipped in breaks every seal after it. */
export const seal = (before: string, row: readonly unknown[]): string => createHash('sha256').update(before + JSON.stringify(row)).digest('hex');
/** One seal over the payments that were settled in the old program. Nothing here ever touches them again, so it never changes. */
export const settledSeal = (db: DatabaseSync): string => seal('', db.prepare(`SELECT id, claimId, date, payee, amountCents, status, enteredBy, signedBy FROM payments p
  WHERE status <> 'waiting' AND NOT EXISTS (SELECT 1 FROM history WHERE field = 'payment ' || p.id) ORDER BY id`).all().map(r => Object.values(r as object)));
