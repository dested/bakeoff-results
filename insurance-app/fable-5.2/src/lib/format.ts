const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function money(n: number, cents: boolean | 'auto' = 'auto'): string {
  const neg = n < 0;
  const abs = Math.abs(n);
  const showCents = cents === 'auto' ? Math.round(abs * 100) % 100 !== 0 : cents;
  const whole = Math.floor(showCents ? abs : Math.round(abs));
  const withCommas = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const c = showCents ? '.' + String(Math.round((abs - Math.floor(abs)) * 100)).padStart(2, '0') : '';
  return (neg ? '-' : '') + '$' + withCommas + c;
}

/** Accepts an ISO time or a plain yyyy-mm-dd date (read as local, not UTC). */
export function toDate(iso: string | number | Date | undefined | null): Date | null {
  if (iso == null) return null;
  if (iso instanceof Date) return isNaN(iso.getTime()) ? null : iso;
  if (typeof iso === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    // only trust strings that look like real timestamps; anything else is kept as words
    if (!/^\d{4}-\d{2}-\d{2}T/.test(iso)) return null;
  }
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

export function timeOf(iso: string | Date): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  // a non-breaking space, so "9:41 pm" never splits across two lines
  return `${h}:${String(m).padStart(2, '0')}\u00A0${ap}`;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** whole days from today: 0 today, -1 yesterday, 6 in six days */
export function daysFromToday(iso: string | Date, now = new Date()): number {
  const d = toDate(iso);
  if (!d) return 0;
  return Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
}

export function dateLong(iso: string | Date, withYear: boolean | 'auto' = 'auto'): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  const year = withYear === 'auto' ? d.getFullYear() !== new Date().getFullYear() : withYear;
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}${year ? ', ' + d.getFullYear() : ''}`;
}

export function dateMedium(iso: string | Date, withYear: boolean | 'auto' = 'auto'): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  const year = withYear === 'auto' ? d.getFullYear() !== new Date().getFullYear() : withYear;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${year ? ', ' + d.getFullYear() : ''}`;
}

export function dateNumeric(iso: string | Date): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
}

export function weekday(iso: string | Date): string {
  const d = toDate(iso);
  return d ? DAYS[d.getDay()] : '';
}

/** "Today", "Yesterday", "Monday, December 8" */
export function dayWords(iso: string | Date): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  const n = daysFromToday(d);
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  if (n === 1) return 'Tomorrow';
  return dateLong(d);
}

/** "Today at 9:42 pm". If it isn't a date we can read, the words are shown as they are. */
export function whenWords(iso: string | Date): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  return `${dayWords(d)} at ${timeOf(d)}`;
}

/** "in 6 days", "tomorrow", "today", "3 days ago" */
export function inDays(iso: string | Date): string {
  const n = daysFromToday(iso);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n > 1) return `in ${n} days`;
  return `${-n} days ago`;
}

/** "just now", "5 minutes ago", "today at 9:42 pm" */
export function ago(iso: string | Date, now = Date.now()): string {
  const d = toDate(iso);
  if (!d) return String(iso);
  const s = Math.round((now - d.getTime()) / 1000);
  if (s < 50) return 'just now';
  if (s < 3600) {
    const m = Math.max(1, Math.round(s / 60));
    return `${m} minute${m === 1 ? '' : 's'} ago`;
  }
  return whenWords(d).replace(/^T/, 't').replace(/^Y/, 'y');
}

export function telHref(phone: string) {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}
