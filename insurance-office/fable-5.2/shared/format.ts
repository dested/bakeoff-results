const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Whole cents to "$1,234.56"; drops ".00" when short is asked for. */
export function usd(cents: number | null | undefined, short = false): string {
  if (cents === null || cents === undefined) return '';
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rest = (abs % 100).toString().padStart(2, '0');
  return (neg ? '−$' : '$') + whole + (short && rest === '00' ? '' : '.' + rest);
}

/** "$1.24M", "$86.4k", "$740" for tiles and axes. */
export function usdTight(cents: number): string {
  return tight(cents).replace(/\.0(?=[kM])/, '');
}
function tight(cents: number): string {
  const d = Math.abs(cents) / 100;
  const s = cents < 0 ? '−$' : '$';
  if (d >= 999_950) return s + (d / 1e6).toFixed(d >= 9_995_000 ? 1 : 2) + 'M';
  if (d >= 9_995) return s + (d / 1e3).toFixed(d >= 99_950 ? 0 : 1) + 'k';
  return s + Math.round(d).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** What somebody typed ("1,250", "$1250.5", "1.2k") to cents, or null when it isn't money. */
export function toCents(text: string): number | null {
  let t = text.trim().replace(/[$\s]/g, '').toLowerCase();
  // A comma only counts between thousands. "1,50" is somebody's slip, not 150 dollars.
  if (t.includes(',')) { if (!/^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(t)) return null; t = t.replace(/,/g, ''); }
  let mul = 1;
  if (t.endsWith('k')) { mul = 1000; t = t.slice(0, -1); }
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(t)) return null;
  const [w, f = ''] = t.split('.');
  const cents = Number(w || '0') * 100 + Number((f + '00').slice(0, 2));
  return Number.isSafeInteger(cents * mul) ? cents * mul : null;
}

export function day(iso: string | null | undefined, today?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const base = `${MON[m - 1]} ${d}`;
  return today && iso.slice(0, 4) === today.slice(0, 4) ? base : `${base}, ${y}`;
}
export function dayLong(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${DAYS[weekday(iso)]}, ${MONTHS[m - 1]} ${d}, ${y}`;
}
export function time(at: string): string {
  return at.slice(11, 16);
}
export function weekday(iso: string): number {
  return new Date(iso.slice(0, 10) + 'T00:00:00Z').getUTCDay();
}
export function weekdayName(iso: string): string {
  return DAYS[weekday(iso)];
}
export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10) + 'T00:00:00Z') - Date.parse(a.slice(0, 10) + 'T00:00:00Z')) / 86400000);
}
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}
export function plural(n: number, one: string, many = one + 's'): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}
export function firstName(name: string): string {
  return name.split(' ')[0];
}
const UNSEEN = /[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;
export const visible = (s: string) => s.replace(UNSEEN, '').replace(/\s+/g, ' ').trim();
/** "Dell Hutchins", "Hutchins, Dell", "D. Hutchins" and "dell hutchins." are one person. */
export function isNamed(written: string, name: string): boolean {
  const a = fold(visible(written)).split(' ').filter(Boolean); const b = fold(name).split(' ').filter(Boolean); if (a.length < 2) return false;
  const left = [...a]; for (const w of b) { let i = left.indexOf(w); if (i < 0) i = left.findIndex((x) => x[0] === w[0] && (x.length === 1 || w.length === 1)); if (i < 0) return false; left.splice(i, 1); }
  return left.length === 0 && a.some((w) => w.length > 1 && b.includes(w));
}
/** Lower case, no accents, only letters, digits and single spaces: what search compares. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/Ø/g, 'O').toLowerCase()
    .replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
