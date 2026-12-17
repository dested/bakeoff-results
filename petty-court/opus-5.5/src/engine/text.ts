import { PEOPLE } from '@/data/people';
import type { PersonId } from './types';

export interface FillCtx {
  def?: PersonId;
  pla?: PersonId;
  thing?: string;
  crime?: string;
  case?: string;
  jur?: PersonId;
  name?: PersonId;
}

let youName = 'You';
export function setYouName(n: string) {
  youName = n.trim() || 'You';
}

/** Display name for a person (the player is "You"). */
export function nameOf(id: PersonId | 'judge' | 'court'): string {
  if (id === 'judge') return 'Judge Roo';
  if (id === 'court') return 'The Court';
  if (id === 'you') return youName === 'You' ? 'You' : youName;
  return PEOPLE[id].name;
}

function who(id: PersonId | undefined): string {
  if (!id) return 'someone';
  if (id === 'you') return 'you';
  return PEOPLE[id].name;
}
function whose(id: PersonId | undefined): string {
  if (!id) return "someone's";
  if (id === 'you') return 'your';
  return PEOPLE[id].name + "'s";
}

/** Fill a line template. "{def} ate {thing}" -> "Marisol ate the fries" / "You ate the fries". */
export function fill(tpl: string, ctx: FillCtx): string {
  let out = tpl.replace(/\{(defs|plas|def|pla|thing|crime|case|jur|name)\}/g, (_m, k: string) => {
    switch (k) {
      case 'def':
        return who(ctx.def);
      case 'pla':
        return who(ctx.pla);
      case 'defs':
        return whose(ctx.def);
      case 'plas':
        return whose(ctx.pla);
      case 'thing':
        return ctx.thing ?? 'it';
      case 'crime':
        return ctx.crime ?? 'the crime';
      case 'case':
        return ctx.case ?? 'the last case';
      case 'jur':
        return who(ctx.jur);
      case 'name':
        return who(ctx.name);
    }
    return '';
  });
  // capitalise "you" at the start of the line / after sentence punctuation
  out = out.replace(/(^|[.!?]\s+|["“]\s*)(you|your)\b/g, (_m, pre: string, w: string) => pre + w[0].toUpperCase() + w.slice(1));
  return out;
}

export function caseNo(n: number): string {
  return 'No. ' + String(n).padStart(4, '0');
}

const BOOKING: PersonId[] = ['you', 'marisol', 'dev', 'tom', 'kenji', 'bea', 'jules', 'priya', 'nana', 'biscuit'];
/** Everyone's booking number at the lowest court in the land. Stable, so the mugshots agree. */
export function bookingNo(pid: PersonId): string {
  const i = BOOKING.indexOf(pid);
  return '#' + String((i < 0 ? 99 : i) + 1).padStart(3, '0');
}

/** Wrap in curly quotes; quotes already inside become single quotes, so nothing doubles up. */
export function quoted(t: string): string {
  const inner = t
    .trim()
    .replace(/"([^"]*)"/g, '‘$1’')
    .replace(/“([^”]*)”/g, '‘$1’');
  return `“${inner}”`;
}

/** Third-person -s, unless the player is still called "You" ("You plead", "Sam pleads"). */
export function verbS(pid: PersonId): string {
  return pid === 'you' && nameOf('you') === 'You' ? '' : 's';
}
