// Dates travel as YYYY-MM-DD strings. Day arithmetic is done on UTC day numbers so no time zone can move a day.
export const dayNo = (d: string): number => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
export const fromDayNo = (n: number): string => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (d: string, n: number): string => fromDayNo(dayNo(d) + n);
export const daysBetween = (a: string, b: string): number => dayNo(b) - dayNo(a);
/** 0 = Sunday */
export const weekday = (d: string): number => new Date(dayNo(d) * 864e5).getUTCDay();
export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromDayNo(dayNo(s)) === s;
/** the first Friday after the day itself */
export const nextFriday = (d: string): string => addDays(d, ((5 - weekday(d) + 7) % 7) || 7);
/** the Friday that ends this week, the day itself if it is one */
export const thisFriday = (d: string): string => addDays(d, (5 - weekday(d) + 7) % 7);

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = MON;
/** Nov 13, or Nov 13, 2025 when it is not this year */
export const sayDate = (d: string | null | undefined, today?: string): string => {
  if (!d) return '';
  const s = `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;
  return today && today.slice(0, 4) === d.slice(0, 4) ? s : `${s}, ${d.slice(0, 4)}`;
};
export const sayDay = (d: string): string => `${DAY[weekday(d)]}, ${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;
export const ago = (d: string, today: string): string => {
  const n = daysBetween(d, today);
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 0 ? `${n} days ago` : n === -1 ? 'tomorrow' : `in ${-n} days`;
};
export const days = (n: number): string => `${n} day${n === 1 ? '' : 's'}`;
/** Whether a policy counts today: it may not have started, and one that is to end still counts until it does. */
export const policyState = (p: { start: string; end: string | null }, today: string): 'active' | 'later' | 'ended' => p.end && p.end < today ? 'ended' : p.start > today ? 'later' : 'active';
export const sayPolicy = (p: { start: string; end: string | null }, today: string): string => {
  const s = policyState(p, today);
  return s === 'ended' ? `Ended ${sayDate(p.end, today)}` : s === 'later' ? `Starts ${sayDate(p.start, today)}` : p.end ? `Until ${sayDate(p.end, today)}` : 'Active';
};
