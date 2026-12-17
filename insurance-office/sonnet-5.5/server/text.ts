/** Lower-case, accent-free form used for matching names and places. */
export function fold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function digits(s: string): string {
  return s.replace(/\D/g, "");
}

const STREET: Record<string, string> = { road: "rd", street: "st", lane: "ln", drive: "dr", avenue: "ave", court: "ct" };

export function addressKey(address: string, town: string): string {
  const a = fold(address)
    .split(" ")
    .map((w) => STREET[w] ?? w)
    .join(" ");
  return `${a}|${fold(town)}`;
}

/** "ESCOBAR, RUTH" -> "Ruth Escobar". Names already in mixed case are left alone. */
export function tidyName(raw: string): string {
  let s = raw.trim().replace(/\s+/g, " ");
  const comma = s.indexOf(",");
  if (comma > 0 && !/^(jr|sr)\.?$/i.test(s.slice(comma + 1).trim())) {
    s = `${s.slice(comma + 1).trim()} ${s.slice(0, comma).trim()}`;
  }
  if (s === s.toUpperCase()) {
    s = s
      .toLowerCase()
      .replace(/(^|[\s\-'’.])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
      .replace(/\bMc(\p{L})/gu, (_, a) => "Mc" + a.toUpperCase());
  }
  return s;
}

export function tidyPhone(raw: string): string {
  const d = digits(raw);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : raw;
}

/** Edits (insert, delete, change, swap) between two short words, giving up past `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2]! + 1);
      row.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length]!;
}

/** Is `typed` a likely misspelling of `word`, or of its first letters? */
export function soundsLike(typed: string, word: string): boolean {
  if (word.startsWith(typed)) return true;
  if (typed.length < 4 || typed[0] !== word[0]) return false;
  const max = typed.length >= 8 ? 2 : 1;
  return [word, word.slice(0, typed.length), word.slice(0, typed.length + 1)].some((w) => distance(typed, w, max) <= max);
}
