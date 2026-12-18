export const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date | string, days: number): Date {
  const d = new Date(date);
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

export function addMonths(date: Date | string, months: number): Date {
  const d = new Date(date);
  const out = new Date(d);
  out.setMonth(out.getMonth() + months);
  return out;
}

export function startOfDay(date: Date | string): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(iso: string, from: Date = new Date()): number {
  const a = startOfDay(iso).getTime();
  const b = startOfDay(from).getTime();
  return Math.round((a - b) / DAY_MS);
}

export function usd(n: number): string {
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function usdWhole(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

export function usdSigned(n: number): string {
  const sign = n < 0 ? '−' : '+';
  return `${sign}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function longDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function shortDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function monthDayYear(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function shortMonthDayYear(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function timeStamp(date: Date | string): string {
  return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dateTimeLabel(date: Date | string): string {
  return `${shortDate(date)}, ${timeStamp(date)}`;
}

export function smartTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const today = startOfDay(now).getTime();
  const day = startOfDay(d).getTime();
  if (day === today) return `Today, ${timeStamp(d)}`;
  if (day === today - DAY_MS) return `Yesterday, ${timeStamp(d)}`;
  if (d.getFullYear() === now.getFullYear()) return `${shortDate(d)}, ${timeStamp(d)}`;
  return `${shortMonthDayYear(d)}, ${timeStamp(d)}`;
}

export function dueInLabel(n: number): string {
  if (n < 0) return `${Math.abs(n)} day${Math.abs(n) === 1 ? '' : 's'} past due`;
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return `Due in ${n} days`;
}

export function greetingForNow(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function makeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}-${rand}`;
}

export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : many ?? `${one}s`}`;
}

export function durationLabel(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.max(0, Math.floor(seconds % 60));
  return `${m}:${s.toString().padStart(2, '0')}`;
}
