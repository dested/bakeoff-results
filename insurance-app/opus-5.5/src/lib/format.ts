export function money(n: number, cents = true) {
  const abs = Math.abs(n);
  const s = abs.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  return (n < 0 ? '−$' : '$') + s;
}

export function wholeMoney(n: number) {
  return money(n, n % 1 !== 0);
}

export function time(iso: string | number | Date) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dayName(iso: string | number | Date) {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'long' });
}

export function date(iso: string | number | Date, withYear = false) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });
}

export function shortDate(iso: string | number | Date) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

export function daysUntil(iso: string) {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / 86400000);
}

/** "today at 8:47 PM", "yesterday at 9:10 AM", "Tuesday, December 2" */
export function when(iso: string | undefined | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (diff === 0) return `today at ${time(d)}`;
  if (diff === 1) return `yesterday at ${time(d)}`;
  if (diff > 1 && diff < 7) return `${dayName(d)} at ${time(d)}`;
  return date(d, d.getFullYear() !== new Date().getFullYear());
}

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 50) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return when(iso);
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
