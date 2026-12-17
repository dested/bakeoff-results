// Picks the set of matches that explains the whole year best, when no line may be used twice.
import type { Candidate } from "./types.ts";

export interface Solved { chosen: number[]; margin: Map<number, number>; total: number }

interface Comp { cands: number[]; items: number[] }

export function components(cands: Candidate[], nb: number): Comp[] {
  const parent = new Map<number, number>();
  const find = (x: number): number => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; while (parent.get(x) !== r) { const n = parent.get(x)!; parent.set(x, r); x = n; } return r; };
  const itemsOf = (c: Candidate) => [...c.bank, ...c.books.map(e => e + nb)];
  for (const c of cands) {
    const it = itemsOf(c);
    for (const i of it) if (!parent.has(i)) parent.set(i, i);
    for (const i of it) parent.set(find(i), find(it[0]));
  }
  const map = new Map<number, Comp>();
  cands.forEach((c, k) => { const r = find(itemsOf(c)[0]); let m = map.get(r); if (!m) map.set(r, m = { cands: [], items: [] }); m.cands.push(k); });
  for (const i of parent.keys()) map.get(find(i))!.items.push(i);
  return [...map.values()];
}

/** Best non-overlapping choice within one group of candidates that touch each other. */
export function best(cands: Candidate[], comp: number[], nb: number, banned = -1, budget = 60000): { value: number; chosen: number[]; exact: boolean } {
  const list = comp.filter(k => k !== banned && cands[k].value > 0);
  const items = new Map<number, number[]>();
  const of = new Map<number, number[]>();
  for (const k of list) {
    const it = [...cands[k].bank, ...cands[k].books.map(e => e + nb)];
    of.set(k, it);
    for (const i of it) { const l = items.get(i); if (l) l.push(k); else items.set(i, [k]); }
  }
  // a quick good answer first: greedy by value per line, then by value
  let bestV = 0, bestC: number[] = [];
  for (const key of [(k: number) => cands[k].value, (k: number) => cands[k].value / of.get(k)!.length]) {
    const used = new Set<number>(); const ch: number[] = []; let v = 0;
    for (const k of [...list].sort((a, b) => key(b) - key(a))) if (of.get(k)!.every(i => !used.has(i))) { of.get(k)!.forEach(i => used.add(i)); ch.push(k); v += cands[k].value; }
    // improve: swap one in, throw out what it blocks, refill
    for (let round = 0; round < 6; round++) {
      let better = false;
      for (const k of list) {
        if (ch.includes(k)) continue;
        const mine = new Set(of.get(k)!);
        const out = ch.filter(c => of.get(c)!.some(i => mine.has(i)));
        const keep = ch.filter(c => !out.includes(c));
        const u = new Set(keep.flatMap(c => of.get(c)!)); mine.forEach(i => u.add(i));
        let nv = cands[k].value - out.reduce((s, c) => s + cands[c].value, 0);
        const add = [k];
        const freed = new Set(out.flatMap(c => of.get(c)!));
        const refill = [...new Set([...freed].flatMap(i => items.get(i) ?? []))].sort((a, b) => cands[b].value - cands[a].value);
        for (const r of refill) if (of.get(r)!.every(i => !u.has(i))) { of.get(r)!.forEach(i => u.add(i)); add.push(r); nv += cands[r].value; }
        if (nv > 1e-9) { ch.splice(0, ch.length, ...keep, ...add); v += nv; better = true; }
      }
      if (!better) break;
    }
    if (v > bestV) { bestV = v; bestC = [...ch]; }
  }
  // then prove it, or beat it
  const share = new Map<number, number>();
  for (const [i, ks] of items) share.set(i, Math.max(...ks.map(k => cands[k].value / of.get(k)!.length)));
  const used = new Set<number>(), dead = new Set<number>();
  const cur: number[] = [];
  let nodes = 0, exact = true;
  const ids = [...items.keys()];
  const go = (v: number) => {
    if (nodes++ > budget) { exact = false; return; }
    let bound = v, pick = -1, fewest = 1e9, live: number[] = [];
    for (const i of ids) {
      if (used.has(i) || dead.has(i)) continue;
      let n = 0, s = 0; const l: number[] = [];
      for (const k of items.get(i)!) if (of.get(k)!.every(x => !used.has(x) && !dead.has(x))) { n++; l.push(k); s = Math.max(s, cands[k].value / of.get(k)!.length); }
      if (!n) continue;
      bound += s;
      if (n < fewest) { fewest = n; pick = i; live = l; }
    }
    if (v > bestV + 1e-9) { bestV = v; bestC = [...cur]; }
    if (pick < 0 || bound <= bestV + 1e-9) return;
    live.sort((a, b) => cands[b].value - cands[a].value);
    for (const k of live) {
      const it = of.get(k)!; it.forEach(i => used.add(i)); cur.push(k);
      go(v + cands[k].value);
      cur.pop(); it.forEach(i => used.delete(i));
    }
    dead.add(pick); go(v); dead.delete(pick);
  };
  if (list.length > 1) go(0);
  return { value: bestV, chosen: bestC, exact };
}

export function solve(cands: Candidate[], nb: number, _final = true): Solved {
  const chosen: number[] = [], margin = new Map<number, number>();
  let total = 0;
  for (const comp of components(cands, nb)) {
    const b = best(cands, comp.cands, nb);
    total += b.value;
    const big = comp.cands.length > 60;
    for (const k of b.chosen) {
      chosen.push(k);
      const without = best(cands, comp.cands, nb, k, big ? 6000 : 30000);
      margin.set(k, b.value - without.value);
    }
  }
  return { chosen, margin, total };
}
