import type { HistoryRow } from '../../shared/types.ts';
import { sayDate } from '../../shared/dates.ts';
import { usdShort } from '../../shared/money.ts';
import { LOSS_SHORT } from '../../shared/rules.ts';
import { nameOf, today } from './store.ts';

export const FIELD: Record<string, string> = {
  status: 'Status', asked: 'Customer waiting since', refused: 'Refused', adjusterId: 'Adjuster', reserveCents: 'Set aside', estimateCents: 'Estimate', decision: 'Decision', decisionWhy: 'Reason', followUp: 'Diary', followWhy: 'Diary, because',
  loss: 'Kind of loss', lossDate: 'Day of the loss', place: 'Place', what: 'What happened', finding: 'Old data', file: 'File', person: 'On the claim', customer: 'Customer', mergedInto: 'Same person as', name: 'Name', phone: 'Phone', email: 'Email', address: 'Address', town: 'Town',
};
export const fieldName = (f: string) => FIELD[f] ?? (f.endsWith(' signature') ? `First signature, ${f.slice(8, -10)}` : f.startsWith('payment ') ? `Payment ${f.slice(8)}` : f.startsWith('policy ') ? `Policy ${f.slice(7)}` : f);
const STATUS: Record<string, string> = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed', paid: 'paid', waiting: 'waiting for a signature', void: 'did not go out' };
export function sayValue(field: string, v: unknown): string {
  if (v == null || v === '') return field === 'adjusterId' ? 'nobody' : field === 'followUp' ? 'no day' : 'nothing';
  if (field.endsWith('Cents')) return usdShort(v as number);
  if (field === 'adjusterId' || field.endsWith(' signature')) return nameOf(v as string);
  if (field === 'decision') return v === 'pay' ? 'We pay' : 'We do not pay';
  if (field === 'loss') return LOSS_SHORT[v as string] ?? String(v);
  if (field === 'lossDate' || field === 'followUp' || field === 'asked') return sayDate(v as string, today.value);
  if (field === 'status' || field.startsWith('payment ')) return STATUS[v as string] ?? String(v);
  return String(v);
}
/** "Set aside: $4,000 → $6,500" */
export const sayChange = (h: Pick<HistoryRow, 'field' | 'from' | 'to'>) => `${fieldName(h.field)}: ${sayValue(h.field, h.from)} → ${sayValue(h.field, h.to)}`;
/** Refused, Stopped or Taken back, from how the reason starts */
export const voidWord = (why: string) => /^(Refused|Taken back)/.exec(why)?.[0] ?? 'Stopped';
export const sayAt = (at: string) => `${sayDate(at.slice(0, 10), today.value)}, ${at.slice(11, 16)}`;
