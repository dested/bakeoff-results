import type { Vars } from './types';

/**
 * Replace {P} {D} {thing} ... in a template. Unknown keys are left untouched.
 * The player's default name is "You": mid-sentence it reads "you" ("Text you a photo"), at the start of a sentence "You".
 */
export function fill(tpl: string, vars: Vars = {}): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string, offset: number) => {
    const v = (vars as Record<string, unknown>)[k];
    if (v === undefined || v === null) return m;
    const s = String(v);
    if (s === 'You' && (k === 'P' || k === 'D' || k === 'who')) {
      const prev = tpl.slice(0, offset).trimEnd();
      const atStart = prev === '' || /[.!?:\u201c"]$/.test(prev) || /\bv\.?$/i.test(prev);
      if (!atStart) return 'you';
    }
    return s;
  });
}
