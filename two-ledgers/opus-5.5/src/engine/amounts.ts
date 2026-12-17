import type { DiffKind } from "./types.ts";

/** Says what kind of slip turns one amount into the other. */
export function slip(bank: number, books: number): DiffKind {
  if (bank === books) return "none";
  if (Math.sign(bank) !== Math.sign(books)) return "unknown";
  const a = String(Math.abs(bank)), b = String(Math.abs(books));
  const x = Math.abs(bank), y = Math.abs(books);
  // 313.95 typed as 31.40: the cents are rounded on the way
  for (const [u, v] of [[x, y], [y, x]]) if (u >= 100 && (Math.round(u / 10) === v || (u >= 10000 && Math.round(u / 100) === v) || Math.floor(u / 10) === v)) return "decimal";
  if (a.length === b.length) {
    const off = [...a].map((c, i) => (c === b[i] ? -1 : i)).filter(i => i >= 0);
    if (off.length === 2 && a[off[0]] === b[off[1]] && a[off[1]] === b[off[0]]) return off[1] - off[0] === 1 ? "swapped" : "unknown";
    if (off.length === 1) return "digit";
  }
  // 52.40 typed as 5.24, when the last digit was lost on the way
  if (Math.abs(a.length - b.length) === 1) {
    const [long, short] = a.length > b.length ? [a, b] : [b, a];
    for (let i = 0; i < long.length; i++) if (long.slice(0, i) + long.slice(i + 1) === short) return "missing";
  }
  return "unknown";
}

export const slipWords: Record<DiffKind, string> = {
  none: "", "card-fee": "the card company's fee", "bank-fee": "the bank's fee for money from abroad",
  swapped: "two digits were swapped when it was written down", digit: "one digit was typed wrong when it was written down",
  decimal: "the decimal point was put in the wrong place", missing: "a digit was dropped or added when it was written down",
  unpaid: "part of it has not been paid", unknown: "no reason found for the difference",
};

/** Every way to pick between lo and hi of these so they add up to the target exactly. Stops after `cap`. */
export function sums(items: { i: number; c: number }[], target: number, lo: number, hi: number, cap = 400): number[][] {
  const xs = items.filter(x => x.c > 0 && x.c <= target).sort((a, b) => b.c - a.c);
  const n = xs.length, out: number[][] = [];
  const rest = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) rest[i] = rest[i + 1] + xs[i].c;
  // the last two are found by lookup, which keeps four checks out of eighty quick
  const at = new Map<number, number[]>();
  xs.forEach((x, i) => { const l = at.get(x.c); if (l) l.push(i); else at.set(x.c, [i]); });
  const pick: number[] = [];
  let steps = 0;
  const go = (from: number, left: number) => {
    if (out.length >= cap || steps++ > 4e6) return;
    if (pick.length + 1 >= lo && pick.length + 1 <= hi)
      for (const j of at.get(left) ?? []) if (j >= from) { out.push([...pick, xs[j].i]); if (out.length >= cap) return; }
    if (pick.length + 2 > hi) return;
    for (let i = from; i < n; i++) {
      if (xs[i].c >= left) continue;
      const slots = hi - pick.length;
      if (xs[i].c * slots < left) break;
      if (rest[i] < left) break;
      pick.push(xs[i].i); go(i + 1, left - xs[i].c); pick.pop();
    }
  };
  if (target > 0) go(0, target);
  return out;
}
export const lnChoose = (n: number, k: number): number => { let s = 0; for (let i = 0; i < k; i++) s += Math.log((n - i) / (i + 1)); return Math.max(0, s); };
