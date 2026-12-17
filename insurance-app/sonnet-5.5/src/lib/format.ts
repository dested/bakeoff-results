const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function money(cents: number, opts: { cents?: boolean } = {}): string {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const d = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const showCents = opts.cents ?? rest !== 0;
  return `${neg ? '−' : ''}$${d}${showCents ? '.' + String(rest).padStart(2, '0') : ''}`;
}

export function moneyExact(cents: number): string {
  return money(cents, { cents: true });
}

function pd(iso: string | Date): Date {
  const d = iso instanceof Date ? iso : new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function dayDiff(iso: string | Date, now = new Date()): number {
  const a = pd(iso);
  const s = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((s - t) / 86400000);
}

export function time12(iso: string | Date): string {
  const d = pd(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}

/** 'Dec 23' */
export function dateShort(iso: string | Date): string {
  const d = pd(iso);
  return `${MONTHS[d.getMonth()]}\u00A0${d.getDate()}`;
}
/** 'Wednesday, December 23' */
export function dateLong(iso: string | Date): string {
  const d = pd(iso);
  return `${DAYS[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]}\u00A0${d.getDate()}`;
}
/** 'December 23, 2026' */
export function dateFull(iso: string | Date): string {
  const d = pd(iso);
  return `${MONTHS_LONG[d.getMonth()]}\u00A0${d.getDate()}, ${d.getFullYear()}`;
}
export function monthName(iso: string | Date): string {
  return MONTHS_LONG[pd(iso).getMonth()];
}

/** 'today', 'yesterday', 'Mon, Dec 14' — for lists */
export function dayLabel(iso: string | Date, now = new Date()): string {
  const diff = dayDiff(iso, now);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  const d = pd(iso);
  return `${DAYS[d.getDay()].slice(0, 3)}, ${dateShort(d)}`;
}

export function dayTime(iso: string | Date, now = new Date()): string {
  return `${dayLabel(iso, now)}, ${time12(iso)}`;
}

/** 'in 6 days', 'tomorrow', 'today', '3 days ago' */
export function inDays(iso: string | Date, now = new Date()): string {
  const n = dayDiff(iso, now);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n > 1) return `in ${n} days`;
  return `${-n} days ago`;
}

/** 'just now', '5 min ago', '2 hours ago', 'yesterday', '9 days ago' */
export function ago(iso: string | Date, now = new Date()): string {
  const d = pd(iso);
  const sec = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  if (sec < 45) return 'just now';
  if (sec < 3600) {
    const m = Math.max(1, Math.round(sec / 60));
    return `${m} min ago`;
  }
  if (sec < 86400 && sameDay(d, now)) {
    const h = Math.round(sec / 3600);
    return `${h} hour${h === 1 ? '' : 's'} ago`;
  }
  const n = -dayDiff(d, now);
  if (n === 1) return 'yesterday';
  if (n < 45) return `${n} days ago`;
  const months = Math.round(n / 30);
  return `${months} months ago`;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Hello';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function uid(prefix = 'c'): string {
  const r = () => Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${r()}${r()}`.slice(0, 40);
}

export function telUrl(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}
