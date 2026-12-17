export const LOSS_NAMES: Record<string, string> = {
  FIR: 'Fire, smoke and lightning',
  STM: 'Wind and storm',
  WTR: 'Water from inside',
  FRZ: 'Frozen pipes',
  FLD: 'Water from outside',
  THF: 'Theft and break-ins',
  LIA: 'Harm to other people',
  COL: 'Collision',
  GLS: 'Glass',
  ANM: 'Animals',
  WTH: 'Hail and weather',
  SNK: 'Sinking and taking on water',
  ICE: 'Ice and winter lay-up',
};

export const PRODUCTS: Record<string, string> = { HOME: 'Home', CAR: 'Car', BOAT: 'Boat' };
export const ROLES: Record<string, string> = {
  INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor',
};

export function lossName(code?: string | null): string {
  if (!code) return '—';
  return LOSS_NAMES[code] ? `${code} · ${LOSS_NAMES[code]}` : code;
}

export function productName(code?: string | null): string {
  if (!code) return '—';
  return PRODUCTS[code] || code;
}

export function money(cents?: number | null, opts: { sign?: boolean } = {}): string {
  if (cents === null || cents === undefined) return '—';
  const v = cents / 100;
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v < 0) return `−$${s}`;
  return `${opts.sign && v > 0 ? '+' : ''}$${s}`;
}

export function moneyShort(cents?: number | null): string {
  if (cents === null || cents === undefined) return '—';
  const v = cents / 100;
  const abs = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (abs >= 1000000) return `${sign}$${(abs / 1000000).toFixed(abs >= 10000000 ? 0 : 1)}m`;
  if (abs >= 1000) return `${sign}$${Math.round(abs / 1000)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return fmtDate(iso);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}, ${m[4]}:${m[5]}`;
}

export function fmtLongDate(iso?: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return `${days[d.getUTCDay()]} ${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

export function daysLabel(days?: number | null): string {
  if (days === null || days === undefined) return '—';
  if (days === 0) return 'today';
  if (days === 1) return '1 day';
  if (days < 45) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} months`;
  return `${(days / 365).toFixed(1)} years`;
}

export function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function statusText(status: string): string {
  return { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' }[status] || status;
}

export function ageText(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return '1 day';
  if (days < 60) return `${days} days`;
  return `${Math.round(days / 30)} mo`;
}
