import type { BankLine, BankType, Entry, EntryGroup, Year } from "./types.ts";

/** A small CSV reader: quotes, doubled quotes, CRLF, a byte-order mark. */
export function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(x => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim() !== "")) rows.push(row);
  const head = (rows.shift() ?? []).map(h => h.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

export function toCents(s: string): number {
  const t = s.replace(/[$,\s]/g, "");
  const neg = /^-/.test(t) || /^\(.*\)$/.test(t);
  const [whole, frac = ""] = t.replace(/[^0-9.]/g, "").split(".");
  const v = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  return neg ? -v : v;
}

export const toDay = (iso: string): number => Math.round(Date.parse(iso.slice(0, 10) + "T00:00:00Z") / 864e5);
export const fromDay = (d: number): string => new Date(d * 864e5).toISOString().slice(0, 10);
/** 0 is Monday. */
export const weekday = (d: number): number => (((d + 3) % 7) + 7) % 7;

const PREFIX: [RegExp, BankType][] = [
  [/^STANDING ORDER\b/, "standing"], [/^DIRECT DEBIT\b/, "debit"], [/^TRANSFER\b/, "transfer"],
  [/^REFUND\b/, "refund"], [/^WAGES\b|^PAYROLL\b/, "wages"],
  [/^(ACCOUNT|BANK|SERVICE|MONTHLY)\s+(CHARGE|FEE)S?\b/, "charge"], [/^INTEREST\b/, "interest"],
];

export function parseBankText(text: string, cents: number, day: number): Omit<BankLine, "id" | "idx" | "date" | "day" | "text" | "cents" | "balance"> {
  let t = text.toUpperCase().replace(/\s+/g, " ").trim();
  const out = { type: "other" as BankType, name: "", refs: [] as string[], count: null as number | null, part: null as number | null,
    acct: null as string | null, week: null as number | null, checkNo: null as string | null, foreign: false };
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(?:CHECK|CHEQUE)\s*#?\s*(\d+)$/))) return { ...out, type: "check", checkNo: String(Number(m[1])) };
  if ((m = t.match(/^(.*?)\s*\bPAYOUT\b.*?(\d{1,2})[\/-](\d{1,2})/))) {
    const year = new Date(day * 864e5).getUTCFullYear();
    let week = toDay(`${year}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
    if (week > day + 3) week = toDay(`${year - 1}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
    return { ...out, type: "card", name: m[1], week: Number.isFinite(week) ? week : null };
  }
  if ((m = t.match(/\bPAYOUT\b/))) return { ...out, type: "card", name: t.replace(/\s*PAYOUT.*/, "") };
  if (cents > 0 && (m = t.match(/^DEPOSIT\b\s*(?:(\d+)\s*(?:CHECK|CHEQUE|ITEM)S?)?/)))
    return { ...out, type: "deposit", count: m[1] ? Number(m[1]) : null };
  for (const [re, type] of PREFIX) if (re.test(t)) { out.type = type; t = t.replace(re, "").trim(); break; }
  if (out.type === "wages") { if ((m = t.match(/(\d+)/))) out.count = Number(m[1]); return { ...out, name: "WAGES" }; }
  if (out.type === "charge" || out.type === "interest") return out;
  if (/^INTL\b/.test(t)) { out.foreign = true; t = t.replace(/^INTL\b\s*/, ""); }
  if ((m = t.match(/\s*\.\.\s*(\d{3,})\s*$/))) { out.acct = m[1]; t = t.slice(0, m.index).trim(); }
  if ((m = t.match(/\s*\bPART\s+(\d+)(?:\s*(?:OF|\/)\s*\d+)?/))) { out.part = Number(m[1]); t = t.replace(m[0], " ").trim(); }
  if ((m = t.match(/\s*\b(\d+)\s+INVOICES?\b/))) { out.count = Number(m[1]); t = t.replace(m[0], " ").trim(); }
  if ((m = t.match(/\s*\b(?:INV(?:OICE)?S?\.?\s*#?\s*)?(\d{3,}(?:\s*[\/,&+]\s*\d{2,})*)\s*$/))) {
    const parts = m[1].split(/\s*[\/,&+]\s*/);
    // "2051/19" style shorthand takes its first digits from the number before it
    out.refs = parts.map((p, i) => i && p.length < parts[0].length ? parts[0].slice(0, parts[0].length - p.length) + p : p);
    t = t.slice(0, m.index).trim();
  }
  out.name = t.replace(/\bINV$/, "").trim();
  if (out.type === "other" && cents > 0) out.type = "customer";
  return out;
}

export function groupOf(kind: string, cents: number): EntryGroup {
  const k = kind.toLowerCase();
  if (/card/.test(k)) return "card";
  if (/wage|payroll|salar/.test(k)) return "wages";
  if (/expense/.test(k)) return "expenses";
  if (/refund|credit/.test(k)) return "refund";
  if (/invoice/.test(k) && cents >= 0) return "receipt";
  if (/bill|rent|electric|supplier/.test(k)) return "bill";
  return cents > 0 ? "receipt" : "bill";
}

export function readYear(bankCsv: string, booksCsv: string): Year {
  const bank = readCsv(bankCsv).map((r, idx): BankLine => {
    const cents = toCents(r.amount), day = toDay(r.date);
    return { id: r.line, idx, date: r.date, day, text: r.text, cents, balance: r.balance ? toCents(r.balance) : null, ...parseBankText(r.text, cents, day) };
  });
  const books = readCsv(booksCsv).map((r, idx): Entry => {
    const cents = toCents(r.amount);
    const check = r.reference.match(/^\s*(?:check|cheque)\s*#?\s*(\d+)/i);
    const inv = r.reference.match(/^\s*INV\S*\s*#?\s*(\d+)/i);
    return { id: r.entry, idx, date: r.date, day: toDay(r.date), kind: r.kind, who: r.who, ref: r.reference, cents,
      by: r.entered_by, note: r.note ?? "", group: groupOf(r.kind, cents), refNo: inv ? inv[1] : r.reference, checkNo: check ? String(Number(check[1])) : null };
  });
  const firstDayIn = Math.min(...bank.map(b => b.day), ...books.map(e => e.day));
  const years = new Map<number, number>();
  for (const b of bank) { const y = new Date(b.day * 864e5).getUTCFullYear(); years.set(y, (years.get(y) ?? 0) + 1); }
  const year = [...years].sort((a, b) => b[1] - a[1])[0]?.[0] ?? new Date(firstDayIn * 864e5).getUTCFullYear();
  const first = bank[0], last = bank[bank.length - 1];
  const opening = first?.balance != null ? first.balance - first.cents : 0;
  const closing = last?.balance != null ? last.balance : opening + bank.reduce((s, b) => s + b.cents, 0);
  return { bank, books, year, firstDay: toDay(`${year}-01-01`), lastDay: toDay(`${year}-12-31`), opening, closing };
}

export const money = (c: number, sign = false): string => {
  const a = Math.abs(c);
  const s = Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+$)/g, ",") + "." + String(a % 100).padStart(2, "0");
  return (c < 0 ? "−" : sign ? "+" : "") + s;
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (d: number): string => { const x = new Date(d * 864e5); return `${MONTHS[x.getUTCMonth()]} ${x.getUTCDate()}`; };
export const monthName = (d: number): string => MONTHS[new Date(d * 864e5).getUTCMonth()];
export const shortDate = (d: number): string => { const x = new Date(d * 864e5); return `${MONTHS[x.getUTCMonth()].slice(0, 3)} ${x.getUTCDate()}`; };
