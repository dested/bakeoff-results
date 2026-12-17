/** Used by the server (messages) and the browser (screens). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** $1,234.56 — whole dollars drop the cents unless `always` is set. */
export function money(cents: number | null | undefined, always = false): string {
  if (cents == null) return "—";
  const neg = cents < 0;
  const abs = Math.abs(cents);
  // (toLocaleString is far too slow to call thousands of times per request)
  const dollars = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rest = abs % 100;
  const tail = rest === 0 && !always ? "" : "." + String(rest).padStart(2, "0");
  return `${neg ? "−" : ""}$${dollars}${tail}`;
}

/** 3 Aug 2026 */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** 3 Aug, or 3 Aug 2025 when not this year */
export function fmtDay(iso: string | null | undefined, today: string): string {
  if (!iso) return "—";
  const full = fmtDate(iso);
  return iso.slice(0, 4) === today.slice(0, 4) ? full.slice(0, -5) : full;
}

export function weekday(iso: string): string {
  return DAYS[new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay()]!;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/** A few words for each kind of loss, for places with no room for the whole line. */
const SHORT: Record<string, string> = {
  FIR: "Fire", STM: "Wind and storm", WTR: "Water, inside", FRZ: "Frozen pipes", FLD: "Water, outside", THF: "Theft",
  LIA: "Harm to others", COL: "Collision", GLS: "Glass", ANM: "Animals", WTH: "Hail", SNK: "Sinking", ICE: "Ice and lay-up",
};
export const shortLoss = (code: string) => SHORT[code] ?? code;
