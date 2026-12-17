export interface CoverageEvaluation {
  covered: boolean;
  policyActiveOnLossDate: boolean;
  perilCovered: boolean;
  reasons: string[];
}

export function evaluateCoverage(params: {
  lossDate: string;
  lossCode: string;
  lossLabel?: string;
  policyId: string;
  startDate: string;
  endDate: string | null;
  endedBecause: string | null;
  covers: string;
}): CoverageEvaluation {
  const reasons: string[] = [];
  let policyActiveOnLossDate = true;

  if (params.lossDate < params.startDate) {
    policyActiveOnLossDate = false;
    reasons.push(
      `Loss date ${params.lossDate} is before policy ${params.policyId} started on ${params.startDate}.`
    );
  }
  if (params.endDate && params.lossDate > params.endDate) {
    policyActiveOnLossDate = false;
    const why = params.endedBecause ? ` (${params.endedBecause})` : '';
    reasons.push(
      `Loss date ${params.lossDate} is after policy ${params.policyId} ended on ${params.endDate}${why}.`
    );
  }

  const coverList = params.covers.trim().split(/\s+/).filter(Boolean);
  const perilCovered = coverList.includes(params.lossCode);
  if (!perilCovered) {
    const lbl = params.lossLabel ? `${params.lossLabel} (${params.lossCode})` : params.lossCode;
    reasons.push(`Policy ${params.policyId} does not cover ${lbl}.`);
  }

  return {
    covered: policyActiveOnLossDate && perilCovered,
    policyActiveOnLossDate,
    perilCovered,
    reasons,
  };
}

export function daysBetweenIso(earlierDate: string, laterDate: string): number {
  const [y1, m1, d1] = earlierDate.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = laterDate.slice(0, 10).split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function isClaimOverdue(
  status: string,
  lastActivityDate: string,
  asOfDate: string
): boolean {
  if (status === 'closed') return false;
  return daysBetweenIso(lastActivityDate, asOfDate) > 30;
}

export function mapPaymentStatusToApi(status: string): 'paid' | 'waiting' | 'void' {
  if (status === 'ISSUED') return 'paid';
  if (status === 'HELD') return 'waiting';
  return 'void';
}

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

export function formatPhone(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.length === 10) {
    return `(${clean.slice(0, 3)}) ${clean.slice(3, 6)}-${clean.slice(6)}`;
  }
  return digits;
}

let lastTimestampMs = 0;
export function portalNowIso(portalDate: string): string {
  // Combine simulated portal date (2026-12-02) with monotonically increasing wall-clock time-of-day
  // so audit history entries are strictly oldest-first and stay on the morning of 2026-12-02.
  const now = new Date();
  // Anchor morning start around 08:15 UTC + wall clock seconds offset, strictly monotonic
  const wallMs = Date.now();
  const monoMs = wallMs > lastTimestampMs ? wallMs : lastTimestampMs + 1;
  lastTimestampMs = monoMs;
  const t = new Date(monoMs);
  const hh = String(8 + (t.getUTCHours() % 9)).padStart(2, '0');
  const mm = String(t.getUTCMinutes()).padStart(2, '0');
  const ss = String(t.getUTCSeconds()).padStart(2, '0');
  const ms = String(t.getUTCMilliseconds()).padStart(3, '0');
  return `${portalDate}T${hh}:${mm}:${ss}.${ms}Z`;
}

export function portalNowMinute(portalDate: string): string {
  const now = new Date();
  const hh = String(8 + (now.getUTCHours() % 9)).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  return `${portalDate} ${hh}:${mm}`;
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
