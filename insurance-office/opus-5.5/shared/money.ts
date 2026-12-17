const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
/** $1,234.50, and −$1,234.50 with a real minus */
export const usd = (c: number | null | undefined): string =>
  c == null ? '' : `${c < 0 ? '−' : ''}$${f2.format(Math.abs(c) / 100)}`;
/** Whole dollars drop the cents; odd amounts keep them, so a figure is never rounded without saying so. */
export const usdShort = (c: number | null | undefined): string =>
  c == null ? '' : c % 100 === 0 ? `${c < 0 ? '−' : ''}$${f0.format(Math.abs(c) / 100)}` : usd(c);
/** "1,234.5" / "$1234.50" / "1234" to cents, null when it is not an amount */
export const parseUsd = (s: string): number | null => {
  const t = s.replace(/[$,\s]/g, '');
  const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(t) ?? /^()\.(\d{1,2})$/.exec(t);
  if (!m) return null;
  const c = (+m[1] || 0) * 100 + (m[2] ? +m[2].padEnd(2, '0') : 0);
  return Number.isSafeInteger(c) ? c : null;
};
